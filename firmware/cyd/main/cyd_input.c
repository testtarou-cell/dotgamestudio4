#include <stdbool.h>
#include <stdlib.h>
#include "cyd_input.h"
#include "cyd_lcd.h"
#include "driver/gpio.h"
#include "esp_rom_sys.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "nvs_flash.h"

#define TCLK GPIO_NUM_25
#define TIN GPIO_NUM_32
#define TOUT GPIO_NUM_39
#define TCS GPIO_NUM_33
#define TIRQ GPIO_NUM_36

static int32_t points[6];
static bool ready;

static uint16_t touch_adc(uint8_t command)
{
    gpio_set_level(TCS, 0);
    for (int bit = 7; bit >= 0; --bit) {
        gpio_set_level(TIN, (command >> bit) & 1);
        gpio_set_level(TCLK, 1);
        esp_rom_delay_us(2);
        gpio_set_level(TCLK, 0);
        esp_rom_delay_us(2);
    }
    uint16_t result = 0;
    for (int bit = 0; bit < 16; ++bit) {
        gpio_set_level(TCLK, 1);
        esp_rom_delay_us(2);
        result = (result << 1) | gpio_get_level(TOUT);
        gpio_set_level(TCLK, 0);
        esp_rom_delay_us(2);
    }
    gpio_set_level(TCS, 1);
    return (result >> 3) & 4095;
}

static bool touch_raw(int32_t *x, int32_t *y)
{
    if (gpio_get_level(TIRQ)) {
        int z1 = touch_adc(0xb0), z2 = touch_adc(0xc0);
        if (z1 < 180 || z2 <= z1 || z2 >= 3900)
            return false;
    }

    touch_adc(0xd0);
    touch_adc(0x90);
    *x = *y = 0;
    for (int i = 0; i < 3; ++i) {
        *x += touch_adc(0xd0);
        *y += touch_adc(0x90);
    }
    *x /= 3;
    *y /= 3;
    return *x > 100 && *x < 3995 && *y > 100 && *y < 3995;
}

static int32_t determinant(const int32_t *p)
{
    return (p[2] - p[0]) * (p[5] - p[1]) - (p[3] - p[1]) * (p[4] - p[0]);
}

static bool valid_points(const int32_t *p)
{
    for (int i = 0; i < 6; ++i)
        if (p[i] < 0 || p[i] > 4095)
            return false;
    return labs(determinant(p)) > 100000;
}

void cyd_input_init(void)
{
    gpio_set_direction(TCLK, GPIO_MODE_OUTPUT);
    gpio_set_direction(TIN, GPIO_MODE_OUTPUT);
    gpio_set_direction(TCS, GPIO_MODE_OUTPUT);
    gpio_set_direction(TOUT, GPIO_MODE_INPUT);
    gpio_set_direction(TIRQ, GPIO_MODE_INPUT);
    gpio_set_level(TCLK, 0);
    gpio_set_level(TCS, 1);
    if (nvs_flash_init() != ESP_OK)
        return;
    nvs_handle_t handle;
    if (nvs_open("drawcal", NVS_READONLY, &handle) == ESP_OK) {
        size_t bytes = sizeof(points);
        ready = nvs_get_blob(handle, "points", points, &bytes) == ESP_OK &&
                bytes == sizeof(points) && valid_points(points);
        nvs_close(handle);
    }
}

bool cyd_input_ready(void) { return ready; }

static bool sample_target(int px, int py, int32_t *x, int32_t *y)
{
    uint16_t row[320];
    for (int line = 0; line < 240; ++line) {
        for (int col = 0; col < 320; ++col) {
            bool cross = (abs(col - px) <= 12 && abs(line - py) <= 1) ||
                         (abs(col - px) <= 1 && abs(line - py) <= 12);
            row[col] = cross ? 0xffe0 : 0x0841;
        }
        if (!cyd_lcd_row(NULL, line, row, 320))
            return false;
    }
    if (!cyd_lcd_flush()) return false;
    int32_t discard_x, discard_y;
    for (unsigned i = 0; i < 500; ++i) {
        if (!touch_raw(&discard_x, &discard_y))
            break;
        vTaskDelay(pdMS_TO_TICKS(20));
    }
    for (unsigned i = 0; i < 500; ++i) {
        if (touch_raw(x, y)) {
            vTaskDelay(pdMS_TO_TICKS(50));
            if (touch_raw(x, y)) return true;
        }
        vTaskDelay(pdMS_TO_TICKS(20));
    }
    return false;
}

bool cyd_input_calibrate(void)
{
    int32_t candidate[6];
    if (!sample_target(20, 199, &candidate[0], &candidate[1]) ||
        !sample_target(299, 199, &candidate[2], &candidate[3]) ||
        !sample_target(20, 20, &candidate[4], &candidate[5]) ||
        !valid_points(candidate))
        return false;

    for (int i = 0; i < 6; ++i) points[i] = candidate[i];
    ready = true;
    nvs_handle_t handle;
    if (nvs_open("drawcal", NVS_READWRITE, &handle) == ESP_OK) {
        if (nvs_set_blob(handle, "points", points, sizeof(points)) == ESP_OK)
            nvs_commit(handle);
        nvs_close(handle);
    }
    return true;
}

s3_input cyd_input_read(void)
{
    int32_t x, y;
    if (!ready || !touch_raw(&x, &y)) return S3_NONE;
    int32_t ax = points[0], ay = points[1], bx = points[2], by = points[3];
    int32_t cx = points[4], cy = points[5], d = determinant(points);
    int px = 20 + 279 * ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / d;
    int py = 199 - 179 * ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / d;
    return s3_touch_code(S3_TOUCH, px, py);
}
