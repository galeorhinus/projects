#include <math.h>
#include <stdlib.h>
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
