#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "poller.h"

typedef struct {
    unsigned raw, flags, probes, reads;
    int probe_err, fail_reg;
} fake_t;

static int probe(void *ctx)
{
    fake_t *f = ctx;
    ++f->probes;
    return f->probe_err;
}

static int read_reg(void *ctx, uint8_t reg, uint8_t *buf, size_t n)
{
    fake_t *f = ctx;
    ++f->reads;
    assert(n == 3);
    if (reg == f->fail_reg) return -27;
    if (reg == 0x0b) {
        buf[0] = f->flags;
        buf[1] = 0xf0 | (f->raw >> 8); // Upper nibble must not leak.
        buf[2] = (uint8_t)f->raw;
    } else {
        assert(reg == 0x1a);
        buf[0] = 215; buf[1] = 0xe7; buf[2] = 0x01;
    }
    return 0;
}

static void decoding(void)
{
    fake_t f = {0};
    for (unsigned i=0; i<8; ++i) {
        f.flags = i << 3;
        for (unsigned raw=0; raw<4096; ++raw) {
            f.raw = raw;
            as5600_sample_t s;
            assert(!as5600_read(read_reg,&f,&s));
            assert(s.raw==raw && s.magnitude==0x701 && s.agc==215 && s.status==f.flags);
            assert(s.detected==!!(i&4) && s.weak==!!(i&2) && s.strong==!!(i&1));
            assert(as5600_degrees(s.raw)==raw*(360.0/4096));
        }
    }
    for (int reg=0x0b; reg<=0x1a; reg+=0x0f) {
        as5600_sample_t s = {.raw=12,.detected=true};
        f.fail_reg=reg;
        assert(as5600_read(read_reg,&f,&s)==-27);
        assert(!s.detected && !s.raw && !s.magnitude);
    }
}

static void poll_sequence(void)
{
    fake_t f={.flags=32,.raw=4095,.probe_err=-1};
    poller_t p={0};
    int64_t ms=0;
#define SAMPLE(event_name) do { \
    reading_t r=poll_once(&p,ms,probe,read_reg,&f); \
    assert(!strcmp(r.event,event_name)); ms+=p.delay_ms; \
} while(0)
    for(int i=0;i<7;i++) SAMPLE("probe_error");
    assert(p.errors==7 && p.delay_ms==1000 && f.probes==7 && !f.reads);
    f.probe_err=0;
    SAMPLE("detected_reference");
    assert(p.track.unwrapped==4095 && p.segment==1 && p.delay_ms==50);
    f.raw=0; SAMPLE("step");
    assert(p.track.delta==1 && p.track.unwrapped==4096);
    f.raw=4095; SAMPLE("step");
    assert(p.track.delta==-1 && p.track.unwrapped==4095 && f.probes==8);
    f.fail_reg=0x1a; SAMPLE("read_error");
    assert(!p.track.continuous && !p.online && p.delay_ms==100 && p.errors==8);
    f.fail_reg=0;f.raw=0;SAMPLE("detected_reference");
    assert(p.segment==2 && p.track.unwrapped==0 && f.probes==9);
    f.raw=4095; SAMPLE("step");assert(p.track.unwrapped==-1);
    f.raw=2047; SAMPLE("half_turn");assert(!p.track.continuous);
    SAMPLE("reference");f.raw=4095; SAMPLE("half_turn");
    for(unsigned i=0;i<8;i++) {
        if(i==4)continue;
        f.flags=i<<3; SAMPLE("bad_field");assert(!p.track.continuous);
    }
    f.flags=32;f.raw=2048;SAMPLE("reference");
    assert(p.track.delta==0 && as5600_degrees(p.track.unwrapped)==180.0);
    ms+=500;f.raw=12;SAMPLE("gap_reference");assert(p.track.unwrapped==12 && p.track.delta==0);
#undef SAMPLE
}

int main(void)
{
    decoding();poll_sequence();
    puts("PASS: decode, flags, units, probe/read faults, backoff/recovery, gaps and signed wraps");
    return 0;
}
