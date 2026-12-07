idf_component_register(SRCS "main.c" "cyd_lcd.c" "cyd_input.c" INCLUDE_DIRS "../../shared" REQUIRES fatfs sdmmc esp_driver_spi esp_driver_sdspi esp_driver_gpio nvs_flash esp_rom esp_timer)
