#include <assert.h>
#include <stdio.h>
#include "../firmware/shared/cyd_walk.h"
static int file_read(void*ctx,uint32_t off,uint8_t*dst,size_t len){FILE*f=ctx;return fseek(f,(long)off,SEEK_SET)==0&&fread(dst,1,len,f)==len;}
typedef struct {FILE*f;unsigned calls;int fail;} counted;
static int counted_read(void*ctx,uint32_t off,uint8_t*dst,size_t len){counted*c=ctx;c->calls++;return !c->fail&&file_read(c->f,off,dst,len);}
static int reference_clear(FILE*f,uint32_t off,int x,int y){for(int yy=y-2;yy<=y;yy++)for(int xx=x-3;xx<x+3;xx++)if(s3_pkg_blocked(file_read,f,off,xx,yy))return 0;return 1;}
typedef struct {s3_display_mode mode;unsigned rows;int tie;} state;
static int check_row(void*ctx,uint16_t y,const uint16_t*row,uint16_t count){
 state*s=ctx;s3_lcd_rect v=s3_display_view(s->mode);assert(y==s->rows++&&count==320);
 int ox=s3_clamped_origin(248,v.w,480),oy=s3_clamped_origin(174,v.h,320);
 for(int x=0;x<320;x++){
  uint16_t expected=s3_touch_code(s->mode,x,y)?0x4b0e:0x2186;
  if(x>=v.x&&x<v.x+v.w&&y>=v.y&&y<v.y+v.h){
   int wx=x-v.x+ox,wy=y-v.y+oy;expected=0;
   if(s->tie==2){
    if(wx>=128&&wx<132&&wy>=94&&wy<98&&!(wx>=130&&wy>=96))expected=0xf800;
   }else{
    if(wx>=128&&wx<130&&wy>=94&&wy<96)expected=s->tie?0x07e0:((wx==129&&wy==95)?0x07e0:0xf800);
    if(wx>=127&&wx<129&&wy>=96&&wy<98)expected=0x07e0;
   }
   if(wx==128&&wy==94)expected=0x001f;
  }
  if(row[x]!=expected)return 0;
 }
 return 1;
}
int main(int argc,char**argv){
 assert(argc==2);FILE*f=fopen(argv[1],"rb");assert(f&&fseek(f,0,SEEK_END)==0);long n=ftell(f);
 s3_package p;s3_start st;s3_render_buffer b;
 assert(n>0&&s3_pkg_open(&p,file_read,f,(uint32_t)n)&&s3_pkg_verify(&p,file_read,f)&&s3_pkg_start(&p,file_read,f,&st));
 uint32_t mapoff;assert(s3_pkg_map_offset(&p,file_read,f,0,&mapoff));counted rd={f,0,0};
 for(int y=166;y<=180;y++)for(int x=239;x<=260;x++){rd.calls=0;assert(s3_walk_foot_clear(counted_read,&rd,mapoff,x,y)==reference_clear(f,mapoff,x,y));assert(rd.calls<=6);}
 for(int y=-1;y<=320;y+=321)for(int x=-1;x<=480;x+=481)assert(!s3_walk_foot_clear(counted_read,&rd,mapoff,x,y));
 rd.calls=0;assert(s3_walk_foot_clear(counted_read,&rd,mapoff,248,174)&&rd.calls==3);
 rd.calls=0;assert(s3_walk_foot_clear(counted_read,&rd,mapoff,240,174)&&rd.calls==6);
 rd.fail=1;assert(!s3_walk_foot_clear(counted_read,&rd,mapoff,248,174));
 s3_actor initial[64];size_t count=0;uint16_t omitted=0;
 assert(s3_pkg_initial_actors(&p,file_read,f,0,initial,64,&count,&omitted)==1&&count==2&&omitted==1);
 assert(initial[0].image==0&&initial[0].frame==0&&initial[0].x==232&&initial[0].y==144&&initial[0].dw==32&&initial[0].dh==32&&initial[0].depth==176);
 assert(initial[1].x==96&&initial[1].y==80&&initial[1].dw==16&&initial[1].dh==16);
 assert(s3_pkg_initial_actors(&p,file_read,f,0,initial,1,&count,&omitted)==-1);
 size_t leader=SIZE_MAX;assert(s3_pkg_initial_actors_ex(&p,file_read,f,0,initial,64,&count,&omitted,&leader)==1&&leader==0);
 s3_start walk=st;
 assert(walk.mode&1u);
 assert(s3_map_walk_step(&p,file_read,f,&walk,&initial[leader],S3_RIGHT)==3);
 assert(walk.px==251&&walk.py==174&&initial[leader].x==235);
 assert(!s3_walk_step(&p,file_read,f,&walk,&initial[leader],S3_RIGHT));
 assert(s3_walk_step(&p,file_read,f,&walk,&initial[leader],S3_UP)==4&&walk.py==170&&initial[leader].y==140&&initial[leader].depth==172);
 assert(s3_walk_step(&p,file_read,f,&walk,&initial[leader],S3_RIGHT)==4&&walk.px==255);
 assert(!s3_walk_step(&p,file_read,f,&walk,&initial[leader],S3_A));
 assert(initial[1].x==96&&initial[1].y==80);
 walk.atlas=1;assert(!s3_walk_step(&p,file_read,f,&walk,&initial[leader],S3_UP));
 s3_start tile=st;tile.mode=0;s3_actor tile_leader={0,0,232,144,176,32,32};
 assert(!s3_map_walk_step(&p,file_read,f,&tile,&tile_leader,S3_RIGHT)&&tile.px==248&&tile_leader.x==232);
 assert(s3_map_walk_step(&p,file_read,f,&tile,&tile_leader,S3_LEFT)==16&&tile.px==232&&tile.x==14&&tile_leader.x==216);
 assert(s3_map_walk_step(&p,file_read,f,&tile,&tile_leader,S3_UP)==16&&tile.py==158&&tile.y==9&&tile_leader.depth==160);
 tile.px++;assert(!s3_map_walk_step(&p,file_read,f,&tile,&tile_leader,S3_LEFT));
 s3_walk_anim anim;assert(s3_walk_anim_init(&p,file_read,f,0,&anim)==0&&!anim.enabled);
 assert(s3_walk_anim_init(&p,file_read,f,1,&anim)==1&&anim.rows[1]==3&&anim.rows[2]==1);
 s3_actor sprite={1,1,0,0,0,16,25};
 assert(s3_walk_anim_frame(&anim,&sprite,S3_RIGHT,4)&&sprite.frame==3);
 assert(s3_walk_anim_frame(&anim,&sprite,S3_RIGHT,4)&&sprite.frame==4);
 assert(s3_walk_anim_frame(&anim,&sprite,S3_RIGHT,4)&&sprite.frame==5);
 assert(s3_walk_anim_frame(&anim,&sprite,S3_NONE,0)&&sprite.frame==4);
 assert(s3_walk_anim_frame(&anim,&sprite,S3_LEFT,0)&&sprite.frame==10);
 assert(s3_walk_anim_frame(&anim,&sprite,S3_UP,4)&&sprite.frame==6);
 assert(!s3_walk_anim_frame(&anim,&sprite,S3_A,4)&&sprite.frame==6);
 assert(s3_walk_anim_init(&p,file_read,f,2,&anim)==1&&anim.rows[0]==3);
 /* Higher depth red drawn over green; input order deliberately reversed. */
 s3_actor actors[]={{0,0,128,94,10,0,0},{0,1,128,94,5,0,0},{0,1,127,96,12,0,0}};
 for(int mode=0;mode<2;mode++){
  state s={(s3_display_mode)mode,0,0};
  assert(s3_actor_frame(&p,file_read,f,&st,s.mode,actors,3,&b,check_row,&s)&&s.rows==240);
  actors[1].depth=10;s.rows=0;s.tie=1;
  assert(s3_actor_frame(&p,file_read,f,&st,s.mode,actors,3,&b,check_row,&s)&&s.rows==240);
  actors[1].depth=5;
  s3_actor scaled={0,0,128,94,10,4,4};s.rows=0;s.tie=2;
  assert(s3_actor_frame(&p,file_read,f,&st,s.mode,&scaled,1,&b,check_row,&s)&&s.rows==240);
 }
 state s={S3_TOUCH,0,0};actors[0].frame=2;
 assert(!s3_actor_frame(&p,file_read,f,&st,s.mode,actors,3,&b,check_row,&s)&&!s.rows);
 actors[0].frame=0;actors[0].image=999;
 assert(!s3_actor_frame(&p,file_read,f,&st,s.mode,actors,3,&b,check_row,&s)&&!s.rows);
 assert(!s3_actor_frame(&p,file_read,f,&st,s.mode,actors,S3_ACTOR_MAX+1,&b,check_row,&s)&&!s.rows);
 assert(!s3_actor_frame(&p,file_read,f,&st,s.mode,NULL,1,&b,check_row,&s)&&!s.rows);
 fclose(f);puts("CYD actor scanline: both modes, stable depth, transparent pixels, foreground, clipping, invalid inputs");return 0;
}
