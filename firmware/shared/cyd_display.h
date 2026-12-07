#pragma once
#include <stdint.h>
#include <stddef.h>
/* Logical calibrated landscape pixels. Full mode uses external input. */
typedef struct {uint16_t x,y,w,h;} s3_lcd_rect;
typedef enum {S3_TOUCH=0,S3_FULL=1} s3_display_mode;
typedef enum {S3_NONE=0,S3_UP=1,S3_DOWN,S3_LEFT,S3_RIGHT,S3_A,S3_B,S3_L,S3_R,S3_SELECT,S3_START} s3_input;
static const s3_lcd_rect s3_touch_buttons[10]={{33,164,24,24},{33,212,24,24},{9,188,24,24},{57,188,24,24},{266,164,40,40},{220,196,40,40},{4,8,32,24},{284,8,32,24},{90,190,62,23},{158,190,50,23}};
static inline s3_lcd_rect s3_display_view(s3_display_mode mode){return mode==S3_FULL?(s3_lcd_rect){0,0,320,240}:(s3_lcd_rect){40,0,240,160};}
static inline s3_input s3_touch_code(s3_display_mode mode,int x,int y){if(mode!=S3_TOUCH||x<0||x>=320||y<0||y>=240)return S3_NONE;for(size_t i=0;i<10;i++){s3_lcd_rect b=s3_touch_buttons[i];if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)return (s3_input)(i+1);}return S3_NONE;}
