#pragma once
#include "cyd_render.h"
/* Read-only movement diagnostic: 4px request, 1px swept 6x3 foot mask.
 * No portal/NPC/event handling or detours yet. */
static inline int s3_walk_foot_clear(s3_read_at read,void*ctx,uint32_t offset,int x,int y){
 if(!read||x<3||x>477||y<2||y>=320)return 0;
 /* Read the 16-bit mask row per touched tile, instead of seeking for every pixel. */
 for(int yy=y-2;yy<=y;yy++){
  for(int xx=x-3;xx<x+3;){
   unsigned tile=(unsigned)(yy/16*30+xx/16),lo=(unsigned)(xx%16);
   unsigned count=16-lo,remaining=(unsigned)(x+3-xx);if(count>remaining)count=remaining;
   uint8_t row[2];if(!read(ctx,offset+604+tile*32+(unsigned)(yy%16)*2,row,2))return 0;
   unsigned bits=(unsigned)row[0]|(unsigned)row[1]<<8;
   if(bits&(((1u<<count)-1u)<<lo))return 0;
   xx+=(int)count;
  }
 }
 return 1;
}
static inline unsigned s3_walk_distance(const s3_package*p,s3_read_at read,void*ctx,s3_start*pos,s3_actor*leader,s3_input input,unsigned distance,int atomic){
 if(!p||!read||!pos||!leader||pos->atlas||pos->px>=480||pos->py>=320||!distance||distance>16)return 0;
 int dx=0,dy=0;
 switch(input){case S3_UP:dy=-1;break;case S3_DOWN:dy=1;break;case S3_LEFT:dx=-1;break;case S3_RIGHT:dx=1;break;default:return 0;}
 uint32_t offset;if(!s3_pkg_map_offset(p,read,ctx,pos->map,&offset)||!s3_walk_foot_clear(read,ctx,offset,pos->px,pos->py))return 0;
 int x=pos->px,y=pos->py;unsigned moved=0;
 for(unsigned i=0;i<distance;i++){if(!s3_walk_foot_clear(read,ctx,offset,x+dx,y+dy))break;x+=dx;y+=dy;moved++;}
 if(!moved||(atomic&&moved!=distance))return 0;
 int ax=(int)leader->x+x-pos->px,ay=(int)leader->y+y-pos->py,depth=(int)leader->depth+y-pos->py;
 if(ax<INT16_MIN||ax>INT16_MAX||ay<INT16_MIN||ay>INT16_MAX||depth<INT16_MIN||depth>INT16_MAX)return 0;
 leader->x=(int16_t)ax;leader->y=(int16_t)ay;leader->depth=(int16_t)depth;
 pos->px=(uint16_t)x;pos->py=(uint16_t)y;pos->x=(uint8_t)(x/16);pos->y=(uint8_t)(y/16);
 return moved;
}

/* Legacy 4px diagnostic primitive; game mode dispatch uses MAPS bit 0. */
static inline unsigned s3_walk_step(const s3_package*p,s3_read_at read,void*ctx,s3_start*pos,s3_actor*leader,s3_input input){return s3_walk_distance(p,read,ctx,pos,leader,input,4,0);}
static inline unsigned s3_map_walk_step(const s3_package*p,s3_read_at read,void*ctx,s3_start*pos,s3_actor*leader,s3_input input){
 if(!pos)return 0;
 if(pos->mode&1u)return s3_walk_step(p,read,ctx,pos,leader,input);
 /* Tile maps must remain centered on a cell, and commit the entire move or none.
  * Always sweep 1px even for legacy flags; no detour or dynamic occupancy yet. */
 if(pos->px%16!=8||pos->py%16!=14)return 0;
 return s3_walk_distance(p,read,ctx,pos,leader,input,16,1);
}

/* WALK is optional for older packs. Return 1 walking, 0 static/missing, -1 malformed. */
typedef struct {uint8_t rows[4],direction,phase,enabled;unsigned distance;} s3_walk_anim;
static inline int s3_walk_anim_init(const s3_package*p,s3_read_at read,void*ctx,uint16_t image,s3_walk_anim*out){
 if(!p||!read||!out)return -1;
 *out=(s3_walk_anim){0};const uint8_t*d=s3_pkg_find(p,"WALK"),*a=s3_pkg_find(p,"AIDX");if(!d)return 0;
 uint8_t h[4],ah[4],rows[4];uint32_t pos=s3_pkg_u32(d+4),len=s3_pkg_u32(d+8);
 if(!a||len<4||s3_pkg_u32(a+8)<4||!read(ctx,pos,h,4)||!read(ctx,s3_pkg_u32(a+4),ah,4))return -1;
 uint32_t n=s3_pkg_u32(h);if(n>4096||n!=s3_pkg_u32(ah)||len!=4+4*n||image>=n||!read(ctx,pos+4+4*image,rows,4))return -1;
 if(rows[0]==255&&rows[1]==255&&rows[2]==255&&rows[3]==255)return 0;
 unsigned seen=0;for(unsigned i=0;i<4;i++){if(rows[i]>3||(seen&(1u<<rows[i])))return -1;seen|=1u<<rows[i];out->rows[i]=rows[i];}
 s3_image im;if(s3_pkg_image(p,read,ctx,image,&im)!=1||im.cols!=3||im.rows!=4||im.w%3||im.h%4)return -1;
 out->enabled=1;return 1;
}
static inline int s3_walk_anim_frame(s3_walk_anim*a,s3_actor*leader,s3_input input,unsigned moved){
 if(!a||!leader||!a->enabled)return 0;
 uint8_t dir=a->direction;switch(input){case S3_DOWN:dir=0;break;case S3_LEFT:dir=1;break;case S3_RIGHT:dir=2;break;case S3_UP:dir=3;break;case S3_NONE:break;default:return 0;}
 if(dir!=a->direction){a->direction=dir;a->phase=0;a->distance=0;}
 if(!moved){a->phase=0;a->distance=0;}else{a->distance+=moved;a->phase=(uint8_t)((a->distance/4)%4);a->distance%=16;}
 const uint8_t cols[4]={1,0,1,2};uint16_t frame=(uint16_t)(a->rows[dir]*3+cols[a->phase]);int changed=leader->frame!=frame;leader->frame=frame;return changed;
}
