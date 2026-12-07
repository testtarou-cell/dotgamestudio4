#include <stdio.h>
#include <inttypes.h>
#include "../firmware/shared/cyd_display.h"
int main(void){for(int mode=0;mode<2;mode++){s3_lcd_rect v=s3_display_view((s3_display_mode)mode);uint32_t h=2166136261u;for(int y=0;y<240;y++)for(int x=0;x<320;x++)h=(h^(uint32_t)s3_touch_code((s3_display_mode)mode,x,y))*16777619u;printf("%u %u %u %u %" PRIu32 "\n",(unsigned)v.x,(unsigned)v.y,(unsigned)v.w,(unsigned)v.h,h);}return 0;}
