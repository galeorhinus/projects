// C02d PLAN STUDY ONLY. Existing C02c mount at nominal datum; no solid redesign.
use <../../trials/C02c_Dry_Fit/C02c_Dry_Fit.scad>
/* [Study] */
align_pcb=true;
wall_clearance=1;
rail_shortening=3;
teeth=23;
$fn=96;
az=105;
module in_encoder_frame(){rotate(az)children();}
module rail2(y,end){in_encoder_frame()hull(){translate([15,y])circle(r=4.5);translate([end,y])circle(r=4.5);}}
module rail_cut(){difference(){offset(delta=.02)rail2(-15.5,30);rail2(-15.5,30-rail_shortening);}}
module clip_y(y){translate([-100,-100])square([200,y+100]);}
module centre(){rotate(az)translate([teeth,0])children();}
module board(){centre()rotate(align_pcb?-az:0)difference(){square([23,23],center=true);for(x=[-8,8],y=[-8,8])translate([x,y])circle(d=3.65);}}
module gear_envelope(){circle(d=teeth+2);}
module horn(){difference(){circle(d=19.89);for(a=[87:90:357])rotate(a)translate([7,0])circle(d=3.3);}}
trim_y=align_pcb?35:36.3;
wall_y=trim_y+wall_clearance;
color("steelblue")difference(){projection(cut=false)base();rail_cut();}
color("tomato",.4)difference(){rail2(-15.5,30);rail2(-15.5,30-rail_shortening);}
color("seagreen",.35)intersection(){rotate(az)translate([teeth,0])projection(cut=false)carrier();clip_y(trim_y);}
color("orange",.55){gear_envelope();centre()gear_envelope();}
color("silver",.7)horn();
color("green",.35)board();
color("black")translate([-32,wall_y])square([72,.2]);
echo(encoder_centre=[teeth*cos(az),teeth*sin(az)],right_rail_y=(30-rail_shortening)*sin(az)-15.5*cos(az)+4.5,left_rail_y=30*sin(az)+15.5*cos(az)+4.5,gear_y=teeth*sin(az)+(teeth+2)/2,pcb_y=teeth*sin(az)+11.5*(align_pcb?1:abs(sin(az))+abs(cos(az))),wall_y=wall_y);
