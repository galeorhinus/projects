#include "as5600.h"

static uint16_t u12(const uint8_t *p)
{
    return ((p[0] & 15u) << 8) | p[1];
}

int as5600_read(as5600_read_fn read_reg, void *device, as5600_sample_t *out)
{
    uint8_t position[3], field[3];
    *out = (as5600_sample_t){0};
    int err = read_reg(device, 0x0b, position, sizeof(position));
    if (!err) err = read_reg(device, 0x1a, field, sizeof(field));
    if (err) return err;
    *out = (as5600_sample_t){
        .status = position[0], .detected = (position[0] & 32) != 0,
        .weak = (position[0] & 16) != 0, .strong = (position[0] & 8) != 0,
        .raw = u12(position + 1), .agc = field[0], .magnitude = u12(field + 1)
    };
    return 0;
}

double as5600_degrees(int64_t counts)
{
    return counts * (360.0 / AS5600_COUNTS);
}

void as5600_reset(as5600_track_t *track)
{
    *track = (as5600_track_t){0};
}

as5600_step_t as5600_update(as5600_track_t *track, const as5600_sample_t *s)
{
    if (!s->detected || s->weak || s->strong) {
        as5600_reset(track);
        return AS5600_BAD_FIELD;
    }
    if (!track->continuous) {
        track->continuous = true;
        track->previous = s->raw;
        track->delta = 0;
        track->unwrapped = s->raw;
        return AS5600_REFERENCE;
    }
    int delta = (int)s->raw - track->previous;
    if (delta == 2048 || delta == -2048) {
        as5600_reset(track);
        return AS5600_AMBIGUOUS;
    }
    if (delta > 2048) delta -= AS5600_COUNTS;
    if (delta < -2048) delta += AS5600_COUNTS;
    track->previous = s->raw;
    track->delta = delta;
    track->unwrapped += delta;
    return AS5600_STEP;
}
