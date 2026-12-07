#include <stdio.h>
#include "esp_partition.h"
#include "driver/uart.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "map_core.h"
static uint8_t game[S3_MAP_BYTES];
static void print_map(int x,int y){for(int j=0;j<20;j++){for(int i=0;i<30;i++){putchar(x/16==i&&y/16==j?'@':".+#~"[game[16+j*30+i]&3]);}putchar('\n');}printf("POS %d %d\n",x,y);}
void app_main(void){
 const esp_partition_t *p=esp_partition_find_first(ESP_PARTITION_TYPE_DATA,0x40,"game");
 if(!p||esp_partition_read(p,0,game,sizeof(game))!=ESP_OK||!s3_valid(game,sizeof(game))){puts("STUDIO3_MAP_INVALID");return;}
 int x=s3_u16(game+8),y=s3_u16(game+10);
 printf("STUDIO3_MAP_READY %d %d\n",x,y);print_map(x,y);
 int tx=x,ty=y;int n=s3_move(game,&tx,&ty,1,0);
 if(n>=0&&n<=4&&s3_foot(game,tx,ty)&&tx==x+n&&ty==y)puts("STUDIO3_SELFTEST_OK");
 if(uart_driver_install(UART_NUM_0,256,0,0,NULL,0)!=ESP_OK){puts("UART_INIT_FAILED");return;}
 puts("w/a/s/d move, m map, r reset");
 for(;;){uint8_t ch;if(uart_read_bytes(UART_NUM_0,&ch,1,pdMS_TO_TICKS(100))<=0)continue;int dx=0,dy=0;
 if(ch=='w')dy=-1;else if(ch=='s')dy=1;else if(ch=='a')dx=-1;else if(ch=='d')dx=1;else if(ch=='r'){x=s3_u16(game+8);y=s3_u16(game+10);}else if(ch!='m')continue;
 if(dx||dy){s3_move(game,&x,&y,dx,dy);}
 print_map(x,y);
 }
}
