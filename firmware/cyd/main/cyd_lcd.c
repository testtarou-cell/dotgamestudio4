#include "cyd_lcd.h"
#include "driver/gpio.h"
#include "driver/spi_master.h"
#include "esp_attr.h"
#include "esp_rom_crc.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
/* Original CYD ILI9341 wiring. Different controller/revision is not supported. */
#define LCD_DC GPIO_NUM_2
#define LCD_BL GPIO_NUM_21
#define LCD_ROW_BYTES 640
#define LCD_BATCH_ROWS 3
static spi_device_handle_t lcd;
static int bus_ready;
static uint32_t row_crc[240];
static bool row_valid[240];
static uint8_t wire[LCD_ROW_BYTES];
static DMA_ATTR uint8_t batch[LCD_BATCH_ROWS][LCD_ROW_BYTES];
static uint32_t batch_crc[LCD_BATCH_ROWS];
static uint16_t batch_first, batch_count;
static int tx(int dc,const uint8_t *data,size_t n){
 if(!n||n>sizeof(batch)||!lcd)return 0;
 if(gpio_set_level(LCD_DC,dc)!=ESP_OK)return 0;
 spi_transaction_t t={.length=n*8};
 if(n<=4){t.flags=SPI_TRANS_USE_TXDATA;memcpy(t.tx_data,data,n);}else t.tx_buffer=data;
 return spi_device_polling_transmit(lcd,&t)==ESP_OK;
}
static int cmd(uint8_t command,const uint8_t*data,size_t n){return tx(0,&command,1)&&(!n||tx(1,data,n));}
static int byte_cmd(uint8_t command,uint8_t data){return cmd(command,&data,1);}
void cyd_lcd_close(void){
 batch_count=0;
 if(bus_ready)gpio_set_level(LCD_BL,0);
 if(lcd){spi_bus_remove_device(lcd);lcd=NULL;}
 if(bus_ready){spi_bus_free(SPI2_HOST);bus_ready=0;}
}
int cyd_lcd_open(void){
 if(lcd)return 1;
 memset(row_valid,0,sizeof(row_valid));
 if(gpio_set_direction(LCD_DC,GPIO_MODE_OUTPUT)!=ESP_OK||gpio_set_direction(LCD_BL,GPIO_MODE_OUTPUT)!=ESP_OK||gpio_set_level(LCD_BL,0)!=ESP_OK)return 0;
 spi_bus_config_t bus={.mosi_io_num=13,.miso_io_num=-1,.sclk_io_num=14,.quadwp_io_num=-1,.quadhd_io_num=-1,.max_transfer_sz=sizeof(batch)};
 if(spi_bus_initialize(SPI2_HOST,&bus,SPI_DMA_CH_AUTO)!=ESP_OK)return 0;
 bus_ready=1;
 spi_device_interface_config_t dev={.clock_speed_hz=20000000,.mode=0,.spics_io_num=15,.queue_size=1};
 if(spi_bus_add_device(SPI2_HOST,&dev,&lcd)!=ESP_OK)goto fail;
 if(!cmd(0x01,NULL,0))goto fail;
 vTaskDelay(pdMS_TO_TICKS(150));
 if(!cmd(0x28,NULL,0)||!byte_cmd(0x3a,0x55)||!byte_cmd(0x36,0x28)||!cmd(0x11,NULL,0))goto fail;
 vTaskDelay(pdMS_TO_TICKS(150));
 if(!cmd(0x29,NULL,0)||gpio_set_level(LCD_BL,1)!=ESP_OK)goto fail;
 return 1;
 fail:cyd_lcd_close();return 0;
}
int cyd_lcd_flush(void)
{
    if (!batch_count) return 1;
    const uint8_t first = (uint8_t)(240 - batch_first - batch_count);
    const uint8_t last = (uint8_t)(239 - batch_first);
    const uint8_t cols[] = {0,0,1,63}, rows[] = {0,first,0,last};
    bool ok = cmd(0x2a,cols,sizeof(cols)) && cmd(0x2b,rows,sizeof(rows)) &&
              cmd(0x2c,NULL,0) &&
              tx(1,batch[LCD_BATCH_ROWS-batch_count],batch_count*LCD_ROW_BYTES);
    if (ok) {
        for (uint16_t i=0;i<batch_count;++i) {
            uint16_t y=batch_first+i;
            row_valid[y]=true;
            row_crc[y]=batch_crc[i];
        }
    } else {
        // A failed transfer may partially change a row.
        memset(row_valid,0,sizeof(row_valid));
    }
    batch_count=0;
    return ok;
}

int cyd_lcd_row(void *ctx,uint16_t y,const uint16_t *pixels,uint16_t count)
{
    (void)ctx;
    if (y>=240 || count!=320 || !s3_rgb565_wire(pixels,count,wire,sizeof(wire))) return 0;
    uint32_t crc=esp_rom_crc32_le(0,wire,sizeof(wire));
    if (row_valid[y] && row_crc[y]==crc) return 1;
    if (batch_count && y!=batch_first+batch_count && !cyd_lcd_flush()) return 0;
    if (!batch_count) batch_first=y;
    // Display RAM addresses run in the opposite order to logical screen rows.
    memcpy(batch[LCD_BATCH_ROWS-1-batch_count],wire,sizeof(wire));
    batch_crc[batch_count++]=crc;
    return batch_count<LCD_BATCH_ROWS || cyd_lcd_flush();
}
