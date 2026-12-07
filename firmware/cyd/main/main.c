/* CYD physical board SD read-only diagnostic. Original ESP32, not S3.
 * Common ESP32-2432S028 microSD wiring, confirm board revision before flashing.
 * Studio 4 map and touch preview. Full RPG events remain in the web player. */
#include <stdio.h>
#include <string.h>
#include <strings.h>
#include <sys/stat.h>
#include <dirent.h>
#include "driver/spi_master.h"
#include "driver/sdspi_host.h"
#include "esp_vfs_fat.h"
#include "sdmmc_cmd.h"
#include "esp_log.h"
#include "dotgp_reader.h"
#include "cyd_lcd.h"
#include "cyd_input.h"
#include "esp_timer.h"
#include "cyd_walk.h"
#include "cyd_motion.h"
#include "cyd_portal.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
static s3_render_buffer render_buffer;
static s3_portal_scene scene_a,scene_b;
static const char *TAG="studio3_cyd";
static int file_read(void*ctx,uint32_t off,uint8_t*dst,size_t len){FILE*f=ctx;return fseek(f,(long)off,SEEK_SET)==0&&fread(dst,1,len,f)==len;}
static int choose_game(char *path,size_t cap){
 DIR*d=opendir("/sdcard/games");if(!d){ESP_LOGE(TAG,"Create /games folder and copy one .dotgp");return 0;}
 struct dirent*e;int count=0;while((e=readdir(d))!=NULL){size_t n=strlen(e->d_name);if(n<=6||strcasecmp(e->d_name+n-6,".dotgp"))continue;char candidate[320];int k=snprintf(candidate,sizeof(candidate),"/sdcard/games/%s",e->d_name);if(k<0||(size_t)k>=sizeof(candidate))continue;struct stat st;if(stat(candidate,&st)!=0||!S_ISREG(st.st_mode))continue;count++;if(count==1){if((size_t)k>=cap){closedir(d);return 0;}memcpy(path,candidate,(size_t)k+1);}}
 closedir(d);if(count!=1){ESP_LOGE(TAG,"Expected exactly one .dotgp in /games; found %d",count);return 0;}return 1;
}
/* Synchronous diagnostic: never apply a second input or portal during a
 * validated movement. Slow transfers skip intermediate frames, not collision. */
static uint32_t motion_ms(void){return (uint32_t)(esp_timer_get_time()/1000);}
static int draw_motion(const s3_package*p,FILE*f,s3_portal_scene*scene,s3_display_mode mode,const s3_start*from,const s3_actor*before,s3_walk_anim*anim,s3_input input,unsigned moved){
 s3_actor *leader=&scene->actors[scene->leader],dest=*leader,frame;
 s3_start view;s3_motion motion={0};
 if(!s3_motion_begin(&motion,from,&scene->pos,before,&dest,anim,input,motion_ms(),(uint16_t)(moved*10u)))return 0;
 for(;;){
  int pending=s3_motion_sample(&motion,motion_ms(),&view,&frame);if(pending<0)return 0;
  *leader=frame;
  int ok=s3_actor_frame(p,file_read,f,&view,mode,scene->actors,scene->count,&render_buffer,cyd_lcd_row,NULL)&&cyd_lcd_flush();
  *leader=dest;
  if(!ok)return 0;
  if(!pending)break;
  vTaskDelay(1);
 }
 s3_walk_anim_frame(anim,leader,input,0);
 return 1;
}
void app_main(void){
 sdmmc_host_t host=SDSPI_HOST_DEFAULT();host.slot=SPI3_HOST;host.max_freq_khz=10000;
 spi_bus_config_t bus={.mosi_io_num=23,.miso_io_num=19,.sclk_io_num=18,.quadwp_io_num=-1,.quadhd_io_num=-1,.max_transfer_sz=4096};
 esp_err_t err=spi_bus_initialize(host.slot,&bus,SDSPI_DEFAULT_DMA);
 if(err!=ESP_OK){ESP_LOGE(TAG,"SPI init: %s",esp_err_to_name(err));return;}
 sdspi_device_config_t slot=SDSPI_DEVICE_CONFIG_DEFAULT();slot.host_id=host.slot;slot.gpio_cs=5;
 esp_vfs_fat_sdmmc_mount_config_t cfg={.format_if_mount_failed=false,.max_files=2,.allocation_unit_size=0};
 sdmmc_card_t*card=NULL;err=esp_vfs_fat_sdspi_mount("/sdcard",&host,&slot,&cfg,&card);
 if(err!=ESP_OK){ESP_LOGE(TAG,"SD mount failed: %s (no format attempted)",esp_err_to_name(err));spi_bus_free(host.slot);return;}
 puts("STUDIO3_CYD_SD_READY");
 char path[320];FILE*f=NULL;
 if(!choose_game(path,sizeof(path)))goto done;
 f=fopen(path,"rb");if(!f||fseek(f,0,SEEK_END)!=0){puts("STUDIO3_DOTGP_OPEN_FAILED");goto done;}
 long size=ftell(f);s3_package pkg;s3_portal_scene *scene=&scene_a,*next=&scene_b;
 if(size<0||size>S3_DOTGP_MAX||!s3_pkg_open(&pkg,file_read,f,(uint32_t)size)||!s3_pkg_verify(&pkg,file_read,f)||!s3_pkg_start(&pkg,file_read,f,&scene->pos)){puts("STUDIO3_DOTGP_INVALID");goto done;}
 printf("STUDIO3_DOTGP_READY %ld bytes, map %u, x %u, y %u, modes %u\n",size,(unsigned)scene->pos.map,(unsigned)scene->pos.x,(unsigned)scene->pos.y,(unsigned)scene->pos.mode);
 int actor_status=s3_pkg_initial_actors_ex(&pkg,file_read,f,scene->pos.map,scene->actors,S3_ACTOR_MAX,&scene->count,&scene->omitted,&scene->leader);
 if(actor_status<0){puts("STUDIO3_ACTR_INVALID");goto done;}
 s3_walk_anim anim={0};if(scene->leader<scene->count&&s3_walk_anim_init(&pkg,file_read,f,scene->actors[scene->leader].image,&anim)<0){puts("STUDIO3_WALK_INVALID");goto done;}
 printf("STUDIO3_ACTR_READY %u actors, %u omitted\n",(unsigned)scene->count,(unsigned)scene->omitted);
 puts("STUDIO3_CYD_READ_TEST_OK (SD read only; no RPG runtime)");
 if(s3_pkg_find(&pkg,"LAYR")&&!scene->pos.atlas){
  puts("STUDIO4_CYD_MAP_PREVIEW");
  s3_display_mode mode=S3_TOUCH;
  if(!cyd_lcd_open()){puts("STUDIO3_LCD_INIT_FAILED");goto done;}
  cyd_input_init();
  s3_touch_repeat repeat={0};
  if(!cyd_input_ready())cyd_input_calibrate();
  int active=1, redraw=1;
  for(;;){
   int key=0;
   if(redraw){key='i';redraw=0;}
   else {
    if(mode==S3_TOUCH) {
     s3_touch_tick sample=s3_touch_repeat_step(&repeat,cyd_input_read(),10,3);
     s3_input input=sample.edges.pressed?sample.edges.pressed:sample.repeated;
     switch(input){
      case S3_UP:key='w';break;
      case S3_DOWN:key='s';break;
      case S3_LEFT:key='a';break;
      case S3_RIGHT:key='d';break;
      case S3_A:key='e';break;
      case S3_SELECT:key='c';break;
      default:break;
     }
    }
    if(!key){key=getchar();if(key==EOF){clearerr(stdin);key=0;}}
   }
   if(!key){vTaskDelay(pdMS_TO_TICKS(20));continue;}
   if(key=='q')break;
   if(key=='c'){if(cyd_input_calibrate())puts("STUDIO4_TOUCH_CALIBRATED");redraw=1;continue;}
   if(key=='t'||key=='f'){if(!cyd_lcd_open()){puts("STUDIO3_LCD_INIT_FAILED");break;}mode=key=='t'?S3_TOUCH:S3_FULL;active=1;}
   else if(key=='e'){
    if(!active||scene->leader>=scene->count)continue;
    s3_portal_result result=s3_portal_plan(&pkg,file_read,f,scene,NULL,NULL,next);
    printf("STUDIO3_PORTAL_STATUS %d\n",(int)result);
    if(result!=S3_PORTAL_OPEN)continue;
    /* No gameplay flag changes: all conditional exits stay locked. */
    s3_walk_anim_frame(&anim,&next->actors[next->leader],S3_NONE,0);
    s3_portal_scene *old=scene;scene=next;next=old;
    printf("STUDIO3_MAP_READY %u %u %u actors=%u omitted=%u\n",(unsigned)scene->pos.map,(unsigned)scene->pos.x,(unsigned)scene->pos.y,(unsigned)scene->count,(unsigned)scene->omitted);
   }
   else{if(!active||scene->leader>=scene->count)continue;s3_input input=key=='w'?S3_UP:key=='s'?S3_DOWN:key=='a'?S3_LEFT:key=='d'?S3_RIGHT:S3_NONE;if(input==S3_NONE&&key!='i')continue;
    s3_start from=scene->pos;s3_actor before=scene->actors[scene->leader];
    unsigned moved=s3_map_walk_step(&pkg,file_read,f,&scene->pos,&scene->actors[scene->leader],input);
    printf("STUDIO3_WALK %u %u moved=%u\n",(unsigned)scene->pos.px,(unsigned)scene->pos.py,moved);if(moved){if(!draw_motion(&pkg,f,scene,mode,&from,&before,&anim,input,moved)){puts("STUDIO3_LCD_DRAW_FAILED");break;}puts("STUDIO3_MOTION_TRANSFER_OK (physical visibility not verified)");continue;}int changed=s3_walk_anim_frame(&anim,&scene->actors[scene->leader],input,0);if(!changed)continue;
   }
   if(!s3_actor_frame(&pkg,file_read,f,&scene->pos,mode,scene->actors,scene->count,&render_buffer,cyd_lcd_row,NULL)||!cyd_lcd_flush()){puts("STUDIO3_LCD_DRAW_FAILED");break;}
   puts("STUDIO3_LCD_TRANSFER_OK (physical visibility not verified)");
  }
  cyd_lcd_close();
 }else{puts("Static LCD test requires LAYR and a walking start map");}
 done: if(f)fclose(f);esp_vfs_fat_sdcard_unmount("/sdcard",card);spi_bus_free(host.slot);
}
