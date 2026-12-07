#pragma once
#include "cyd_walk.h"
/* Visual-only interpolation of a collision-validated movement. Logical position
 * remains the committed destination. Caller must reject new movement/portal
 * while active, and sample with a monotonic millisecond clock. No HAL here. */
typedef struct {s3_start from,to;s3_actor a,b;s3_walk_anim anim;uint32_t started;uint16_t duration;uint8_t enabled; s3_input direction;} s3_motion;
static inline int s3_motion_begin(s3_motion*m,const s3_start*from,const s3_start*to,const s3_actor*a,const s3_actor*b,const s3_walk_anim*anim,s3_input direction,uint32_t now,uint16_t duration){
 if(!m||!from||!to||!a||!b||!anim||!duration||duration>1000||from->atlas||to->atlas||from->map!=to->map||from->mode!=to->mode||from->px>=480||to->px>=480||from->py>=320||to->py>=320||a->image!=b->image||a->dw!=b->dw||a->dh!=b->dh)return 0;
 int dx=(int)to->px-from->px,dy=(int)to->py-from->py;
 if((dx&&dy)||(!dx&&!dy)||dx>16||dx< -16||dy>16||dy< -16||b->x-a->x!=dx||b->y-a->y!=dy||b->depth-a->depth!=dy)return 0;
 if((dx>0&&direction!=S3_RIGHT)||(dx<0&&direction!=S3_LEFT)||(dy>0&&direction!=S3_DOWN)||(dy<0&&direction!=S3_UP))return 0;
 *m=(s3_motion){.from=*from,.to=*to,.a=*a,.b=*b,.anim=*anim,.started=now,.duration=duration,.enabled=1,.direction=direction};return 1;
}
static inline int s3_motion_lerp(int a,int b,uint32_t t,uint32_t d){return a+(int)(((int32_t)(b-a)*(int32_t)t)/(int32_t)d);}
static inline int s3_motion_sample(s3_motion*m,uint32_t now,s3_start*view,s3_actor*actor){
 if(!m||!view||!actor||!m->enabled)return -1;
 uint32_t t=now-m->started;if(t>=m->duration)t=m->duration;
 *view=m->to;*actor=m->b;
 view->px=(uint16_t)s3_motion_lerp(m->from.px,m->to.px,t,m->duration);
 view->py=(uint16_t)s3_motion_lerp(m->from.py,m->to.py,t,m->duration);
 view->x=(uint8_t)(view->px/16);view->y=(uint8_t)(view->py/16);
 actor->x=(int16_t)(m->a.x+(int)view->px-m->from.px);
 actor->y=(int16_t)(m->a.y+(int)view->py-m->from.py);
 actor->depth=(int16_t)(m->a.depth+(int)view->py-m->from.py);
 unsigned dx=view->px>m->from.px?view->px-m->from.px:m->from.px-view->px,dy=view->py>m->from.py?view->py-m->from.py:m->from.py-view->py;
 s3_walk_anim anim=m->anim;s3_walk_anim_frame(&anim,actor,m->direction,t==m->duration?0:dx+dy);
 if(t==m->duration){m->enabled=0;return 0;}return 1;
}
