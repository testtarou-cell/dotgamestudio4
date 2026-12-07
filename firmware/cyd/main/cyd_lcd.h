#pragma once
#include "cyd_render.h"
int cyd_lcd_open(void);
int cyd_lcd_row(void *ctx,uint16_t y,const uint16_t *pixels,uint16_t count);
int cyd_lcd_flush(void);
void cyd_lcd_close(void);
