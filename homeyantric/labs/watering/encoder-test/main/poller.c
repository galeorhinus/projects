#include "poller.h"

reading_t poll_once(poller_t *p, int64_t ms, int (*probe)(void *),
                    as5600_read_fn read_reg, void *context)
{
    const bool probing = !p->online;
    reading_t r = {0};
    if (probing) r.err = probe(context);
    r.event = r.err ? "probe_error" : "read_error";
    if (!r.err) r.err = as5600_read(read_reg, context, &r.sample);
    if (r.err) {
        ++p->errors;
        p->online = false;
        as5600_reset(&p->track);
        p->delay_ms = p->delay_ms < 100 ? 100 :
                      p->delay_ms < 500 ? p->delay_ms*2 : 1000;
        return r;
    }
    bool gap = p->track.continuous && ms - p->last_ms > 150;
    if (gap) as5600_reset(&p->track);
    as5600_step_t step = as5600_update(&p->track, &r.sample);
    if (step == AS5600_REFERENCE) ++p->segment;
    r.event = step == AS5600_BAD_FIELD ? "bad_field" :
              step == AS5600_AMBIGUOUS ? "half_turn" :
              step == AS5600_STEP ? "step" :
              probing ? "detected_reference" : gap ? "gap_reference" : "reference";
    p->delay_ms = 50;
    p->online = true;
    p->last_ms = ms;
    return r;
}
