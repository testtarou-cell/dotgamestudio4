#pragma once
#include <stdbool.h>
#include "cyd_touch.h"

void cyd_input_init(void);
bool cyd_input_ready(void);
bool cyd_input_calibrate(void);
s3_input cyd_input_read(void);
