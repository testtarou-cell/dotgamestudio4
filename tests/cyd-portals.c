#include <assert.h>
#include <stdio.h>
#include "../firmware/shared/cyd_portal.h"
static int file_read(void*ctx,uint32_t off,uint8_t*dst,size_t len){FILE*f=ctx;return fseek(f,(long)off,SEEK_SET)==0&&fread(dst,1,len,f)==len;}
static int flag_on(void*ctx,uint16_t flag){(void)ctx;return flag==0;}
static void at(s3_portal_scene*s,unsigned x,unsigned y){s->pos.x=(uint8_t)x;s->pos.y=(uint8_t)y;s->pos.px=(uint16_t)(16*x+8);s->pos.py=(uint16_t)(16*y+14);}
static int rows(void*ctx,uint16_t y,const uint16_t*p,uint16_t n){unsigned*k=ctx;(void)p;assert(y==(*k)++&&n==320);return 1;}
int main(int argc,char**argv){
 assert(argc==2);FILE*f=fopen(argv[1],"rb");assert(f&&fseek(f,0,SEEK_END)==0);long n=ftell(f);s3_package p;
 assert(n>0&&s3_pkg_open(&p,file_read,f,(uint32_t)n)&&s3_pkg_verify(&p,file_read,f));
 s3_portal_scene active={0},next={0},saved;
 assert(s3_pkg_start(&p,file_read,f,&active.pos)&&s3_pkg_initial_actors_ex(&p,file_read,f,0,active.actors,S3_ACTOR_MAX,&active.count,&active.omitted,&active.leader)==1);
 assert(active.count==1&&active.leader==0);
 saved=active;assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&next)==S3_PORTAL_OPEN);
 assert(active.pos.map==saved.pos.map&&active.actors[0].x==saved.actors[0].x);
 assert(next.pos.map==1&&next.pos.px==88&&next.pos.py==110&&next.pos.mode==1&&next.count==2&&next.leader==1);
 assert(next.actors[0].x==128&&next.actors[1].x==79&&next.actors[1].y==87&&next.actors[1].depth==112);
 s3_render_buffer buf;unsigned count=0;assert(s3_actor_frame(&p,file_read,f,&next.pos,S3_TOUCH,next.actors,next.count,&buf,rows,&count)&&count==240);
 active=next;assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&next)==S3_PORTAL_OPEN&&next.pos.map==0&&next.count==1&&next.leader==0);
 active=next;at(&active,1,1);assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&next)==S3_PORTAL_LOCKED&&active.pos.map==0);
 assert(s3_portal_plan(&p,file_read,f,&active,flag_on,NULL,&next)==S3_PORTAL_OPEN&&next.pos.map==1);
 at(&active,2,1);assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&next)==S3_PORTAL_BLOCKED&&active.pos.map==0);
 at(&active,3,1);assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&next)==S3_PORTAL_ATLAS);
 at(&active,4,1);assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&next)==S3_PORTAL_NONE);
 assert(s3_portal_plan(&p,file_read,f,&active,NULL,NULL,&active)==S3_PORTAL_ERROR);
 fclose(f);puts("CYD portal plan: two-way walking maps, flags, blocked destinations, atlas refusal, next scene rendering");return 0;
}
