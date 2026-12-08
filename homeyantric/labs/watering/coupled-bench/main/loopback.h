#pragma once
#include <stdbool.h>
void loopback_init(void);
void loopback_status(void);
bool loopback_ready(void);
void loopback_report(unsigned pulse);
