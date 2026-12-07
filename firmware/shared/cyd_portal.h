#pragma once
#include "cyd_render.h"
/* Explicit portal activation, no implicit trigger or event execution.
 * Plan into caller-owned scratch; active map stays unchanged until success.
 * Existing flags are read via callback; NULL means all required flags locked. */
typedef enum {S3_PORTAL_ERROR=-1,S3_PORTAL_NONE=0,S3_PORTAL_OPEN=1,S3_PORTAL_LOCKED=2,S3_PORTAL_BLOCKED=3,S3_PORTAL_ATLAS=4} s3_portal_result;
typedef struct {s3_start pos;s3_actor actors[S3_ACTOR_MAX];size_t count,leader;uint16_t omitted;} s3_portal_scene;
static inline s3_portal_result s3_portal_plan(const s3_package*p,s3_read_at read,void*ctx,const s3_portal_scene*active,s3_flag_on on,void*flags,s3_portal_scene*next){
 if(!p||!read||!active||!next||active==next||active->pos.atlas||active->count>S3_ACTOR_MAX||active->leader>=active->count||active->pos.px>=480||active->pos.py>=320)return S3_PORTAL_ERROR;
 s3_portal q;int status=s3_pkg_portal(p,read,ctx,active->pos.map,(uint8_t)(active->pos.px/16),(uint8_t)(active->pos.py/16),on,flags,&q);
 if(status!=1)return status==0?S3_PORTAL_NONE:status==2?S3_PORTAL_LOCKED:S3_PORTAL_ERROR;
 uint32_t off;uint8_t mh[4],pixel[3];if(!s3_pkg_map_offset(p,read,ctx,q.to,&off)||!read(ctx,off,mh,4)||mh[0]>1||mh[1]>15||mh[2]||mh[3])return S3_PORTAL_ERROR;
 if(mh[0])return S3_PORTAL_ATLAS;
 uint16_t px=(uint16_t)(q.tx*16+8),py=(uint16_t)(q.ty*16+14);
 for(int y=py-2;y<=py;y++)for(int x=px-3;x<px+3;x++)if(s3_pkg_blocked(read,ctx,off,x,y))return S3_PORTAL_BLOCKED;
 if(!s3_pkg_static_span(p,read,ctx,q.to,0,0,0,1,pixel,sizeof(pixel))||!s3_pkg_static_span(p,read,ctx,q.to,1,479,319,1,pixel,sizeof(pixel)))return S3_PORTAL_ERROR;
 if(s3_pkg_initial_actors_ex(p,read,ctx,q.to,next->actors,S3_ACTOR_MAX,&next->count,&next->omitted,&next->leader)!=1)return S3_PORTAL_ERROR;
 s3_actor leader=active->actors[active->leader];
 if(!leader.dw||leader.dw>48||!leader.dh||leader.dh>64)return S3_PORTAL_ERROR;
 if(next->leader==SIZE_MAX){if(next->count>=S3_ACTOR_MAX)return S3_PORTAL_ERROR;next->leader=next->count++;}
 else{leader.dw=next->actors[next->leader].dw;leader.dh=next->actors[next->leader].dh;}
 /* Preserve current sprite frame; tile center and bottom match mapChar.
  * Other maps currently lack per-map hero size metadata. */
 int diff=16-(int)leader.dw;
 leader.x=(int16_t)(q.tx*16+(diff>=0?diff/2:(diff-1)/2));
 leader.y=(int16_t)(q.ty*16+16-leader.dh);leader.depth=(int16_t)((q.ty+1)*16);
 next->actors[next->leader]=leader;
 next->pos=(s3_start){q.to,q.tx,q.ty,0,mh[1],px,py};
 return S3_PORTAL_OPEN;
}
