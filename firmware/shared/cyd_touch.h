#pragma once
#include "cyd_display.h"
/* XPT2046-class 12-bit samples; no GPIO or controller assumptions here.
 * Endpoints are raw coordinates at the logical left/right and top/bottom edges,
 * after optional axis exchange. Reverse endpoints support inverted axes.
 * Calibration acquisition, pressure threshold, SPI and persistence are HAL tasks. */
typedef struct {uint16_t x0,x1,y0,y1; uint8_t swap;} s3_touch_cal;
static inline int s3_touch_axis_valid(uint16_t a,uint16_t b){
 return a<=4095u&&b<=4095u&&(a>b?a-b:b-a)>=256;
}
static inline int s3_touch_cal_valid(const s3_touch_cal*c){
 return c&&c->swap<=1&&s3_touch_axis_valid(c->x0,c->x1)&&s3_touch_axis_valid(c->y0,c->y1);
}
static inline int s3_touch_axis(uint16_t raw,uint16_t a,uint16_t b,int last){
 int span=(int)b-(int)a,delta=(int)raw-(int)a;
 if(span<0){span=-span;delta=-delta;}
 if(delta<=0)return 0;
 if(delta>=span)return last;
 return (delta*last+span/2)/span;
}
static inline int s3_touch_pixel(const s3_touch_cal*c,uint16_t raw_x,uint16_t raw_y,int*x,int*y){
 if(!s3_touch_cal_valid(c)||raw_x>4095u||raw_y>4095u||!x||!y||x==y)return 0;
 *x=s3_touch_axis(c->swap?raw_y:raw_x,c->x0,c->x1,319);
 *y=s3_touch_axis(c->swap?raw_x:raw_y,c->y0,c->y1,239);
 return 1;
}
static inline s3_input s3_touch_sample(const s3_touch_cal*c,s3_display_mode mode,int pressed,uint16_t rx,uint16_t ry){
 int x,y;
 if(!pressed||!s3_touch_pixel(c,rx,ry,&x,&y))return S3_NONE;
 return s3_touch_code(mode,x,y);
}
/* Two consecutive logical samples establish an input/release. Caller supplies
 * a fixed sampling period; events are edges only, no autorepeat. */
typedef struct {s3_input held,candidate;uint8_t count;} s3_touch_filter;
typedef struct {s3_input pressed,released;} s3_touch_edges;
static inline s3_touch_edges s3_touch_filter_step(s3_touch_filter*f,s3_input sample){
 s3_touch_edges e={S3_NONE,S3_NONE};
 if(!f)return e;
 if(sample<S3_NONE||sample>S3_START)sample=S3_NONE;
 if(sample!=f->candidate){f->candidate=sample;f->count=1;}
 else if(f->count<2)f->count++;
 if(f->count>=2&&f->held!=sample){e.released=f->held;e.pressed=sample;f->held=sample;}
 return e;
}

/* Optional fixed-period input repeat: direction only. Caller chooses timing in
 * sample ticks. No repeated confirmation, menu, or shoulder actions. A raw
 * mismatch cancels repeats immediately, even before debounced release. */
typedef struct {s3_touch_filter filter;uint16_t remaining;} s3_touch_repeat;
typedef struct {s3_touch_edges edges;s3_input repeated;} s3_touch_tick;
static inline s3_touch_tick s3_touch_repeat_step(s3_touch_repeat*s,s3_input sample,uint16_t delay,uint16_t interval){
 s3_touch_tick out={{S3_NONE,S3_NONE},S3_NONE};
 if(!s)return out;
 out.edges=s3_touch_filter_step(&s->filter,sample);
 s3_input held=s->filter.held;
 if(!delay||!interval||held<S3_UP||held>S3_RIGHT||sample!=held){s->remaining=0;return out;}
 if(out.edges.pressed||!s->remaining){s->remaining=delay;return out;}
 if(--s->remaining==0){out.repeated=held;s->remaining=interval;}
 return out;
}
