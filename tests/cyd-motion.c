#include <assert.h>
#include <stdio.h>
#include "../firmware/shared/cyd_motion.h"
int main(void){
 s3_start from={0,15,10,0,0,248,174},to=from,view;
 s3_actor a={0,1,240,160,176,16,16},b=a,actor;
 s3_walk_anim anim={.rows={0,3,1,2},.enabled=1};s3_motion motion={0};
 to.px+=16;to.x++;b.x+=16;
 assert(s3_motion_begin(&motion,&from,&to,&a,&b,&anim,S3_RIGHT,100,160));
 assert(s3_motion_sample(&motion,100,&view,&actor)==1&&view.px==248&&actor.x==240&&actor.frame==4);
 assert(s3_motion_sample(&motion,140,&view,&actor)==1&&view.px==252&&actor.x==244&&actor.frame==3);
 assert(s3_motion_sample(&motion,180,&view,&actor)==1&&view.px==256&&view.x==16&&actor.x==248&&actor.frame==4);
 assert(s3_motion_sample(&motion,220,&view,&actor)==1&&view.px==260&&actor.frame==5);
 assert(s3_motion_sample(&motion,260,&view,&actor)==0&&view.px==264&&actor.x==256&&actor.frame==4&&!motion.enabled);
 assert(s3_motion_sample(&motion,270,&view,&actor)==-1);
 assert(to.px==264&&b.x==256&&from.px==248&&a.x==240);
 to=from;b=a;to.py-=4;b.y-=4;b.depth-=4;
 assert(s3_motion_begin(&motion,&from,&to,&a,&b,&anim,S3_UP,UINT32_MAX-19u,40));
 assert(s3_motion_sample(&motion,0,&view,&actor)==1&&view.py==172&&actor.y==158&&actor.depth==174);
 assert(s3_motion_sample(&motion,20,&view,&actor)==0&&view.py==170&&actor.y==156&&actor.depth==172&&actor.frame==7);
 assert(!s3_motion_begin(&motion,&from,&to,&a,&b,&anim,S3_RIGHT,0,40));
 assert(!s3_motion_begin(&motion,&from,&to,&a,&b,&anim,S3_UP,0,0));
 to.map=1;assert(!s3_motion_begin(&motion,&from,&to,&a,&b,&anim,S3_UP,0,40));
 puts("CYD motion interpolation: 16px/4px, direction, camera/depth, wrap, endpoint and invalid inputs");return 0;
}
