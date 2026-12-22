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
    // Version 1 text (five outlets, no outlet field) is upgraded to version 2.
    const char *v1="1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 1765700000";
    const char *txt="2 1 5 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 1765700000";
    vc_cal_t cal; char buf[240];
    assert(vc_cal_parse(v1,&cal) && vc_cal_valid(&cal) && cal.version==2 && cal.outlets==5);
    assert(cal.span_counts==2751 && cal.verified[2]==1527 && cal.verified[5]==0 && cal.saved_unix==1765700000u);
    vc_cal_format(&cal,buf,sizeof buf); assert(!strcmp(buf,txt));
    vc_cal_t c2; assert(vc_cal_parse(txt,&c2) && !memcmp(&c2,&cal,sizeof cal));
    vc_cal_record_t rec={cal,0}; vc_cal_seal(&rec); assert(vc_cal_intact(&rec));
    rec.cal.ep1_us++; assert(!vc_cal_intact(&rec));
    vc_cal_t neg=cal; neg.span_counts=-2751; neg.epn_raw=(3588-2751); assert(vc_cal_valid(&neg));
    // Three outlets (C02k: 0/120/240): same endpoints and span, three verified slots.
    const char *t3="2 1 3 650 3588 2 2400 2243 1 2751 550 2500 650 1527 2400 1765700000";
    vc_cal_t c3; assert(vc_cal_parse(t3,&c3) && vc_cal_valid(&c3) && c3.outlets==3 && c3.verified[1]==1527 && c3.verified[3]==0);
    vc_cal_format(&c3,buf,sizeof buf); assert(!strcmp(buf,t3));
    c3.verified[3]=1600; assert(!vc_cal_valid(&c3));                     // unused slot must stay zero
    const char *bad[]={"","1 1 650","1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 1765700000 9",
        "1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 x","1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 -1",
        "1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1090 1527 1963 2400 99999999999",
        "2 1 3 650 3588 2 2400 2243 1 2751 550 2500 650 1527 1765700000",          // three outlets, two verified values
        "2 1 3 650 3588 2 2400 2243 1 2751 550 2500 650 1527 2400 2400 1765700000",
        "2 1 1 650 3588 2 2400 2243 1 2751 550 2500 650 1765700000",                  // one outlet: no selector to calibrate
        "2 1 9 650 3588 2 2400 2243 1 2751 550 2500 1 2 3 4 5 6 7 8 9 1765700000"};  // above VC_MAX_OUTLETS
    for (size_t i=0;i<sizeof bad/sizeof *bad;++i) assert(!vc_cal_parse(bad[i],&cal));
    vc_cal_t w; assert(vc_cal_parse(txt,&w));
    w.epn_raw=2244; assert(!vc_cal_valid(&w));                         // endpoints not one session
    assert(vc_cal_parse(txt,&w)); w.span_counts=1000; w.epn_raw=(3588+1000)%4096; assert(!vc_cal_valid(&w));  // implausible span
    assert(vc_cal_parse(txt,&w)); w.travel_min=700; assert(!vc_cal_valid(&w));   // travel excludes an endpoint
    assert(vc_cal_parse(txt,&w)); w.verified[0]=2600; assert(!vc_cal_valid(&w));
    assert(vc_cal_parse(txt,&w)); w.version=1; assert(!vc_cal_valid(&w));
    assert(vc_cal_parse(txt,&w)); w.version=3; assert(!vc_cal_valid(&w));
    assert(vc_cal_parse(txt,&w)); w.ep1_appr=3; assert(!vc_cal_valid(&w));
    assert(vc_cal_parse(txt,&w)); w.outlets=9; assert(!vc_cal_valid(&w));
    // A record exactly as the workbench writes it (encoder runs opposite to PWM), both versions.
    assert(vc_cal_parse("1 1 650 2347 2 2400 3701 1 -2742 550 2500 650 1088 1520 1959 2400 1797283345",&w) && vc_cal_valid(&w));
    assert(vc_cal_parse("2 1 3 650 2347 2 2400 3701 1 -2742 550 2500 650 1520 2400 1797283345",&w) && vc_cal_valid(&w));
    // A version 1 blob already in NVS (the bench valve's CRC 496ddcc3 record has this shape) loads as five outlets.
    vc_cal_v1_record_t old={{1,1,650,3588,2,2400,2243,1,2751,550,2500,{650,1090,1527,1963,2400},1765700000u},0};
    old.crc=vc_crc32(&old.cal,sizeof old.cal);
    vc_cal_t up; assert(vc_cal_from_v1(&old,&up) && up.outlets==5 && up.epn_us==2400 && up.verified[4]==2400);
    vc_cal_format(&up,buf,sizeof buf); assert(!strcmp(buf,txt));
    old.crc^=1; assert(!vc_cal_from_v1(&old,&up));
    assert(sizeof(vc_cal_v1_record_t)!=sizeof(vc_cal_record_t));         // bench.c tells the two apart by size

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

