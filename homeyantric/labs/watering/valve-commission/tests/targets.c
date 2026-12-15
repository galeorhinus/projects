#include <assert.h>
#include <math.h>
#include <string.h>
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
    // Held-pulse helpers.
    assert(vc_width_ok(500) && vc_width_ok(2500) && !vc_width_ok(499) && !vc_width_ok(2501));
    assert(vc_rate_ok(0) && vc_rate_ok(20) && vc_rate_ok(1000) && !vc_rate_ok(19) && !vc_rate_ok(1001) && !vc_rate_ok(-1));
    assert(vc_hold_refill(true,0,0)==2 && vc_hold_refill(true,5,4)==1 && vc_hold_refill(true,6,4)==0);
    assert(vc_hold_refill(false,0,0)==0 && vc_hold_refill(true,1,UINT32_MAX)==0 && vc_hold_refill(true,0,UINT32_MAX)==1);
    assert(!vc_lease_expired(2000,1000,1000) && vc_lease_expired(2001,1000,1000));
    // Calibration record.
    assert(vc_crc32("123456789",9)==0xCBF43926u);
    const char *txt="1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 1765700000";
    vc_cal_t cal; char buf[200];
    assert(vc_cal_parse(txt,&cal) && vc_cal_valid(&cal));
    assert(cal.span_counts==2751 && cal.verified[2]==1527 && cal.saved_unix==1765700000u);
    vc_cal_format(&cal,buf,sizeof buf); assert(!strcmp(buf,txt));
    vc_cal_record_t rec={cal,0}; vc_cal_seal(&rec); assert(vc_cal_intact(&rec));
    rec.cal.ep1_us++; assert(!vc_cal_intact(&rec));
    vc_cal_t neg=cal; neg.span_counts=-2751; neg.ep5_raw=(3588-2751); assert(vc_cal_valid(&neg));
    const char *bad[]={"","1 1 650","1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 1765700000 9",
        "1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 x","1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 -1",
        "1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 99999999999"};
    for (size_t i=0;i<sizeof bad/sizeof *bad;++i) assert(!vc_cal_parse(bad[i],&cal));
    vc_cal_t w; assert(vc_cal_parse(txt,&w));
    w.ep5_raw=2244; assert(!vc_cal_valid(&w));                         // endpoints not one session
    assert(vc_cal_parse(txt,&w)); w.span_counts=1000; w.ep5_raw=(3588+1000)%4096; assert(!vc_cal_valid(&w));  // implausible span
    assert(vc_cal_parse(txt,&w)); w.travel_min=700; assert(!vc_cal_valid(&w));   // travel excludes an endpoint
    assert(vc_cal_parse(txt,&w)); w.verified[0]=2600; assert(!vc_cal_valid(&w));
    assert(vc_cal_parse(txt,&w)); w.version=2; assert(!vc_cal_valid(&w));
    assert(vc_cal_parse(txt,&w)); w.ep1_appr=3; assert(!vc_cal_valid(&w));
    // A record exactly as the workbench writes it (encoder runs opposite to PWM).
    assert(vc_cal_parse("1 1 650 2347 2 2400 3701 1 -2742 550 2500 650 1088 1520 1959 2400 1797283345",&w) && vc_cal_valid(&w));

    // Pump channel: limits, interlock with the servo, one run at a time, stops.
    vc_pump_t p={0};
    assert(!strcmp(vc_pump_start(&p,0,0,1000,0,false),"INVALID_MODE"));
    assert(!strcmp(vc_pump_start(&p,VC_PUMP_STEADY,0,49,0,false),"INVALID_DURATION"));
    assert(!strcmp(vc_pump_start(&p,VC_PUMP_STEADY,0,30001,0,false),"INVALID_DURATION"));
    assert(!strcmp(vc_pump_start(&p,VC_PUMP_TONE,99,1000,0,false),"INVALID_TONE"));
    assert(!strcmp(vc_pump_start(&p,VC_PUMP_TONE,5001,1000,0,false),"INVALID_TONE"));
    assert(!strcmp(vc_pump_start(&p,VC_PUMP_TONE,2000,1000,0,true),"SERVO_ACTIVE"));
    assert(p.mode==VC_PUMP_OFF && p.runs==0);
    assert(!vc_pump_stop(&p,VC_STOP_CMD) && p.stop==VC_STOP_NONE);
    assert(vc_pump_start(&p,VC_PUMP_TONE,2000,1000,5000,false)==NULL && p.mode==VC_PUMP_TONE && p.hz==2000 && p.runs==1);
    assert(!strcmp(vc_pump_start(&p,VC_PUMP_STEADY,0,1000,5100,false),"PUMP_ACTIVE"));
    assert(vc_pump_left(&p,5400)==600 && vc_pump_due(&p,5999,5900)==VC_STOP_NONE);
    assert(vc_pump_due(&p,6000,5900)==VC_STOP_DONE && vc_pump_left(&p,6100)==0);
    assert(vc_pump_due(&p,5500,4400)==VC_STOP_LEASE && vc_pump_due(&p,5500,4500)==VC_STOP_NONE);
    assert(vc_pump_stop(&p,VC_STOP_MOTION) && p.mode==VC_PUMP_OFF && p.stop==VC_STOP_MOTION);
    assert(!vc_pump_stop(&p,VC_STOP_CMD) && p.stop==VC_STOP_MOTION && vc_pump_due(&p,99999,0)==VC_STOP_NONE);
    assert(vc_pump_start(&p,VC_PUMP_STEADY,1234,30000,0,false)==NULL && p.hz==0 && p.runs==2);
    assert(!strcmp(vc_stop_name(VC_STOP_LEASE),"LEASE") && !strcmp(vc_stop_name(99),"NONE"));
}

