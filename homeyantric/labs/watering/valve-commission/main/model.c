#include <math.h>
#include <stdlib.h>
#include <stdio.h>
#include <string.h>
#include <errno.h>
#include <limits.h>
#include "model.h"

// Five equally spaced ports. Accept current 1:1 and 28:20 drives, with
// commissioning margin; reject a near-zero or incorrectly wrapped sweep.
bool vc_span(mark_t a, mark_t b)
{
    double travel = fabs((double)(b.counts-a.counts))*360/4096;
    return a.us>=500 && a.us<=2500 && b.us>=500 && b.us<=2500 &&
        abs(b.us-a.us)>=100 && ((travel>=220 && travel<=260) || (travel>=316 && travel<=356));
}
mark_t vc_target(mark_t a, mark_t b, int outlet)
{
    if (!vc_span(a,b) || outlet<1 || outlet>5) return (mark_t){0};
    double f=(outlet-1)/4.0;
    return (mark_t){a.us+(int)lround(f*(b.us-a.us)),a.counts+llround(f*(b.counts-a.counts))};
}
bool vc_width_ok(int us) { return us>=500 && us<=2500; }
bool vc_rate_ok(int ms) { return ms==0 || (ms>=20 && ms<=1000); }
int vc_hold_refill(bool holding, uint32_t queued, uint32_t done)
{
    uint32_t outstanding=queued-done;   // wraps correctly
    return holding && outstanding<VC_HOLD_DEPTH ? (int)(VC_HOLD_DEPTH-outstanding) : 0;
}
bool vc_lease_expired(int64_t now, int64_t seen, int limit_ms) { return now-seen>limit_ms; }

uint32_t vc_crc32(const void *data, size_t len)
{
    const uint8_t *p=data; uint32_t c=0xFFFFFFFFu;
    while (len--) { c^=*p++; for (int k=0;k<8;++k) c=(c>>1)^(0xEDB88320u&-(c&1u)); }
    return ~c;
}
bool vc_cal_parse(const char *text, vc_cal_t *out)
{
    long long v[VC_CAL_FIELDS]; const char *p=text;
    for (int i=0;i<VC_CAL_FIELDS;++i) {
        while (*p==' ') ++p;
        if (!*p || !(*p=='-' || (*p>='0' && *p<='9'))) return false;
        char *end; errno=0; v[i]=strtoll(p,&end,10);
        if (errno || end==p || (*end && *end!=' ')) return false;
        p=end;
    }
    while (*p==' ') ++p;
    if (*p) return false;
    for (int i=0;i<VC_CAL_FIELDS-1;++i) if (v[i]<INT32_MIN || v[i]>INT32_MAX) return false;
    if (v[16]<0 || v[16]>UINT32_MAX) return false;
    vc_cal_t c={(int32_t)v[0],(int32_t)v[1],(int32_t)v[2],(int32_t)v[3],(int32_t)v[4],(int32_t)v[5],(int32_t)v[6],
        (int32_t)v[7],(int32_t)v[8],(int32_t)v[9],(int32_t)v[10],
        {(int32_t)v[11],(int32_t)v[12],(int32_t)v[13],(int32_t)v[14],(int32_t)v[15]},(uint32_t)v[16]};
    *out=c;
    return true;
}
bool vc_cal_valid(const vc_cal_t *c)
{
    if (c->version!=VC_CAL_VERSION || c->status<0 || c->status>3) return false;
    if (!vc_width_ok(c->ep1_us) || !vc_width_ok(c->ep5_us)) return false;
    if (c->ep1_raw<0 || c->ep1_raw>4095 || c->ep5_raw<0 || c->ep5_raw>4095) return false;
    if (c->ep1_appr<0 || c->ep1_appr>2 || c->ep5_appr<0 || c->ep5_appr>2) return false;
    if (!vc_span((mark_t){c->ep1_us,0},(mark_t){c->ep5_us,c->span_counts})) return false;
    // Both endpoints were read in one continuous session.
    if ((((c->ep1_raw+c->span_counts)%4096)+4096)%4096!=c->ep5_raw) return false;
    int lo=c->ep1_us<c->ep5_us?c->ep1_us:c->ep5_us, hi=c->ep1_us<c->ep5_us?c->ep5_us:c->ep1_us;
    if (!vc_width_ok(c->travel_min) || !vc_width_ok(c->travel_max) || c->travel_min>lo || c->travel_max<hi) return false;
    for (int i=0;i<5;++i) if (c->verified[i] && (c->verified[i]<c->travel_min || c->verified[i]>c->travel_max)) return false;
    return true;
}
int vc_cal_format(const vc_cal_t *c, char *dst, size_t n)
{
    return snprintf(dst,n,"%ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %ld %lu",
        (long)c->version,(long)c->status,(long)c->ep1_us,(long)c->ep1_raw,(long)c->ep1_appr,(long)c->ep5_us,
        (long)c->ep5_raw,(long)c->ep5_appr,(long)c->span_counts,(long)c->travel_min,(long)c->travel_max,
        (long)c->verified[0],(long)c->verified[1],(long)c->verified[2],(long)c->verified[3],(long)c->verified[4],
        (unsigned long)c->saved_unix);
}
void vc_cal_seal(vc_cal_record_t *r) { r->crc=vc_crc32(&r->cal,sizeof r->cal); }
bool vc_cal_intact(const vc_cal_record_t *r) { return r->crc==vc_crc32(&r->cal,sizeof r->cal) && vc_cal_valid(&r->cal); }

const char *vc_pump_start(vc_pump_t *p, int mode, int hz, int ms, int64_t now, bool servo_active)
{
    if (mode!=VC_PUMP_STEADY && mode!=VC_PUMP_TONE) return "INVALID_MODE";
    if (ms<VC_PUMP_MIN_MS || ms>VC_PUMP_MAX_MS) return "INVALID_DURATION";
    if (mode==VC_PUMP_TONE && (hz<VC_TONE_MIN_HZ || hz>VC_TONE_MAX_HZ)) return "INVALID_TONE";
    if (servo_active) return "SERVO_ACTIVE";
    if (p->mode) return "PUMP_ACTIVE";
    p->mode=mode; p->hz=mode==VC_PUMP_TONE?hz:0; p->ms=ms; p->started=now; p->runs++;
    return NULL;
}
bool vc_pump_stop(vc_pump_t *p, int reason)
{
    if (!p->mode) return false;
    p->mode=VC_PUMP_OFF; p->hz=0; p->stop=reason;
    return true;
}
int vc_pump_due(const vc_pump_t *p, int64_t now, int64_t host_seen)
{
    if (!p->mode) return VC_STOP_NONE;
    if (now-p->started>=p->ms) return VC_STOP_DONE;
    if (vc_lease_expired(now,host_seen,VC_LEASE_MS)) return VC_STOP_LEASE;
    return VC_STOP_NONE;
}
int vc_pump_left(const vc_pump_t *p, int64_t now)
{
    if (!p->mode) return 0;
    int64_t left=p->ms-(now-p->started);
    return left>0?(int)left:0;
}
const char *vc_stop_name(int reason)
{
    static const char *const names[VC_STOP_COUNT]={"NONE","DONE","CMD","LEASE","MOTION","RESET"};
    return reason>=0 && reason<VC_STOP_COUNT ? names[reason] : "NONE";
}
