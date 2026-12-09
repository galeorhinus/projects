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
