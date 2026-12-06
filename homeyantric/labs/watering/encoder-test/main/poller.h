#pragma once
#include "as5600.h"

// Zero-initialized session. No bus or timing functions below depend on RTOS.
typedef struct {
    as5600_track_t track;
    int64_t last_ms;
    unsigned errors, segment, delay_ms;
    bool online;
} poller_t;

typedef struct {
    as5600_sample_t sample;
    const char *event;
    int err;
} reading_t;

reading_t poll_once(poller_t *p, int64_t ms, int (*probe)(void *),
                    as5600_read_fn read_reg, void *context);
