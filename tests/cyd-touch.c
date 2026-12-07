#include <assert.h>
#include <stdio.h>
#include "../firmware/shared/cyd_touch.h"
int main(void){
 s3_touch_cal c={100,3290,200,2590,0};
 int x=-1,y=-1;
 assert(s3_touch_pixel(&c,100,200,&x,&y)&&x==0&&y==0);
 assert(s3_touch_pixel(&c,3290,2590,&x,&y)&&x==319&&y==239);
 assert(s3_touch_pixel(&c,0,4095,&x,&y)&&x==0&&y==239);
 for(int yy=0;yy<240;yy++)for(int xx=0;xx<320;xx++){
  uint16_t rx=(uint16_t)(100+xx*10),ry=(uint16_t)(200+yy*10);
  assert(s3_touch_pixel(&c,rx,ry,&x,&y)&&x==xx&&y==yy);
  assert(s3_touch_sample(&c,S3_TOUCH,1,rx,ry)==s3_touch_code(S3_TOUCH,xx,yy));
  assert(s3_touch_sample(&c,S3_FULL,1,rx,ry)==S3_NONE);
 }
 s3_touch_cal reversed={3290,100,2590,200,1};
 assert(s3_touch_pixel(&reversed,2590,3290,&x,&y)&&x==0&&y==0);
 assert(s3_touch_pixel(&reversed,200,100,&x,&y)&&x==319&&y==239);
 assert(s3_touch_pixel(&reversed,1590,1690,&x,&y)&&x==160&&y==100);
 s3_touch_cal bad={100,101,200,2590,0};
 assert(!s3_touch_pixel(&bad,100,200,&x,&y));
 bad=c;bad.swap=2;assert(!s3_touch_cal_valid(&bad));
 bad=c;bad.x1=4096;assert(!s3_touch_cal_valid(&bad));
 assert(!s3_touch_pixel(&c,4096,200,&x,&y));
 assert(s3_touch_sample(&c,S3_TOUCH,0,2800,1900)==S3_NONE);
 s3_touch_filter f={0};s3_touch_edges e;
 e=s3_touch_filter_step(&f,S3_A);assert(!e.pressed);
 e=s3_touch_filter_step(&f,S3_NONE);assert(!e.pressed&&!e.released);
 e=s3_touch_filter_step(&f,S3_A);assert(!e.pressed);
 e=s3_touch_filter_step(&f,S3_A);assert(e.pressed==S3_A&&!e.released);
 e=s3_touch_filter_step(&f,S3_A);assert(!e.pressed&&!e.released);
 e=s3_touch_filter_step(&f,S3_B);assert(!e.pressed&&!e.released);
 e=s3_touch_filter_step(&f,S3_B);assert(e.pressed==S3_B&&e.released==S3_A);
 e=s3_touch_filter_step(&f,S3_NONE);assert(!e.released);
 e=s3_touch_filter_step(&f,S3_NONE);assert(e.released==S3_B&&!e.pressed);
 s3_touch_repeat rep={0};s3_touch_tick tick;
 tick=s3_touch_repeat_step(&rep,S3_UP,3,2);assert(!tick.edges.pressed&&!tick.repeated);
 tick=s3_touch_repeat_step(&rep,S3_UP,3,2);assert(tick.edges.pressed==S3_UP&&!tick.repeated);
 for(int i=0;i<2;i++){tick=s3_touch_repeat_step(&rep,S3_UP,3,2);assert(!tick.repeated);}
 tick=s3_touch_repeat_step(&rep,S3_UP,3,2);assert(tick.repeated==S3_UP);
 tick=s3_touch_repeat_step(&rep,S3_UP,3,2);assert(!tick.repeated);
 tick=s3_touch_repeat_step(&rep,S3_UP,3,2);assert(tick.repeated==S3_UP);
 tick=s3_touch_repeat_step(&rep,S3_NONE,3,2);assert(!tick.repeated&&!tick.edges.released);
 tick=s3_touch_repeat_step(&rep,S3_NONE,3,2);assert(tick.edges.released==S3_UP&&!tick.repeated);
 for(int code=S3_A;code<=S3_START;code++){for(int i=0;i<12;i++){tick=s3_touch_repeat_step(&rep,(s3_input)code,3,2);assert(!tick.repeated);}}
 tick=s3_touch_repeat_step(&rep,S3_LEFT,3,2);assert(!tick.repeated);
 tick=s3_touch_repeat_step(&rep,S3_LEFT,3,2);assert(tick.edges.pressed==S3_LEFT);
 tick=s3_touch_repeat_step(&rep,S3_NONE,3,2);assert(!tick.repeated);
 tick=s3_touch_repeat_step(&rep,S3_LEFT,3,2);assert(!tick.repeated);
 for(int i=0;i<8;i++){tick=s3_touch_repeat_step(&rep,S3_LEFT,0,2);assert(!tick.repeated);}
 puts("CYD touch calibration, input edges and direction repeat OK");return 0;
}
