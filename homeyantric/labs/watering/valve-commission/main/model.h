#pragma once
#include <stdbool.h>
#include <stdint.h>
typedef struct { int us; int64_t counts; } mark_t;
bool vc_span(mark_t first, mark_t last);
mark_t vc_target(mark_t first, mark_t last, int outlet);
