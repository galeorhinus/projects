#include <assert.h>
#include <math.h>
#include "model.h"
#include "as5600.h"

int main(void)
{
    // Simulated sweeps that cross raw zero and exceed half a revolution.
    for (int travel=240;travel<=336;travel+=96) for (int sign=-1;sign<=1;sign+=2) {
        as5600_track_t t={0};
        int start=sign>0?3500:200;
        int span=lround(travel*4096.0/360);
        for(int j=0;j<=100;++j){
            int pos=start+sign*(j*span/100);
            as5600_sample_t s={.detected=true,.raw=(pos+4096)%4096};
            assert(as5600_update(&t,&s)==(j?AS5600_STEP:AS5600_REFERENCE));
            assert(t.unwrapped==pos);
        }
        mark_t a={2300,start},b={650,t.unwrapped};
        assert(vc_span(a,b));
        for(int i=1;i<=5;++i){
            mark_t p=vc_target(a,b,i);
            assert(fabs(p.counts-(start+sign*span*(i-1)/4.0))<=.5);
            assert(fabs(p.us-(2300-1650*(i-1)/4.0))<=.5);
        }
        assert(vc_target(a,b,0).us==0 && vc_target(a,b,6).us==0);
    }
    mark_t a={700,3600},b={2300,3300};
    assert(!vc_span(a,b)); b.counts=a.counts;assert(!vc_span(a,b));
    b=(mark_t){701,3600+2731};assert(!vc_span(a,b));
}
