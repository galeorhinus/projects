// C02k three-outlet C02j-based dry-fit trial; unpowered fit only. mm; original H021 hydraulic datum.
/* [Output] */
part="assembly"; // [assembly,service,adapter_detail,carrier_detail,gear_insert,base,carrier,rotor,adapter,driven,axle,insert,stator,frame,cover,washer,check_base,check_carrier,check_gear,check_adapter,check_pcb,check_servo]
show_encoder_pcb=true;
gear_slide=0; // [0:1:24]
logical_angle=120;
retract=0; // [0:0.5:4]
servo_lift=0;
show_hardware=true;
show_selector=true;
/* [Axle fit] */
axle_journal_d=4.1; // [4.0:0.1:4.1]
axle_pilot_d=2.4; // [2.2:0.1:2.4]
/* [Hidden] */
$fn=96; e=.03;
use <../../studies/Compact_Axial_Separation/Compact_Axial_Study.scad>
use <../../lib/Design_D_v7_1z_Keyed_Selector_Assembly.scad>
use <Selector_3_Outlet.scad>
use <../../lib/Design_D_v7_2a_Remaining_Parts.scad>
use <../../lib/Design_D_v7_2d_Encoder_Hardware.scad>
sa=42; ea=100; c=23; rail_angle=90;
enc=[c*cos(ea),c*sin(ea)];
pts=[[-11.5,-22],[23.5,-8],[5,24]];
function rr(p,a)=[p[0]*cos(a)-p[1]*sin(a),p[0]*sin(a)+p[1]*cos(a)];
function ep(p)=enc+rr(p,rail_angle);
function sp(p)=rr(p,sa);
mp=rr(pts[2]-enc,-rail_angle);
servo_local=rr(-enc,-rail_angle);
module eb(s=0){translate(enc)rotate([0,0,rail_angle])translate([s,0,0])children();}
module bb(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module cc(p,d,z0,z1){translate([p[0],p[1],z0])cylinder(d=d,h=z1-z0);}
module hex(p,af,z0,z1){translate([p[0],p[1],z0])cylinder(d=af/cos(30),h=z1-z0,$fn=6);}
module ln(p,q,r=3.5,r2=3.5){hull(){translate(p)circle(r=r);translate(q)circle(r=r2);}}
// Separate encoder slide channel; flat third selector pad for standard M3 socket head.
// C02f: +15.5 local tangential is global left.
function clamp_x(y)=y>0?4:-3;
module base(){difference(){union(){
 translate([0,0,29])linear_extrude(5)difference(){union(){
 for(i=[0:1])translate(pts[i])circle(r=5);
 ln(pts[0],pts[1],5,5);ln(pts[0],sp([-24,-5]),5,5);ln(pts[0],sp([-24,5]),5,5);
 for(y=[-5,5])ln(pts[1],sp([34.75,y]),5,4.5);
 for(s=[-1,1]){ln(pts[s<0?1:0],ep([-5,s*15.5]),5,4.5);ln(ep([-5,s*15.5]),ep([7,s*15.5]),4.5,4.5);}
 ln(pts[1],[34,-12],5,4);ln(ep([-5,-15.5]),[34,12],4,4);
 // Continuous curved load path on selector left, full base thickness.
 for(a=[140:5:220])ln([21.5*cos(a),21.5*sin(a)],[21.5*cos(a+5),21.5*sin(a+5)],3.8,3.8);
 ln([21.5*cos(225),21.5*sin(225)],sp([-24,5]),3.8,4.5);
 ln([21.5*cos(140),21.5*sin(140)],ep([-5,15.5]),3.8,4.5);
 // Bed-reaching support ear and rounded clamp pad.
 ln(ep([4,15.5]),ep([-8,15.5]),5.5,4.5);
 ln(ep([-5,15.5]),[-12,11],4.5,3.5);
 ln(ep([-5,-15.5]),[12,11],4.5,3.5);
 ln([12,11],[0,13.5],3.5,3.5);
 ln([0,13.5],[-12,11],3.5,3.5);
 } eb()translate([-8,-12.3])square([20,24.6]);circle(d=25);}
 // Mount 3: reduced flat pad, M3 socket head sits above Z31.5.
 cc(pts[2],10,29,31.5);
 translate([0,0,29])linear_extrude(2.5)ln(pts[2],ep([2,-15.5]),5,4);
 // Existing pump collar and side pilot lugs, exact original dimensions.
 cc([44,0],33.2,29,44.5);
 // C02e: R1.5 on the two outboard XY corners of each enclosure lug.
 for(y=[-14.5,14.5]){hull(){bb(58.01258,62.51258,y-4,y+4,29,37);for(s=[-1,1])cc([62.51258,y+s*2.5],3,29,37);}translate([0,0,29])linear_extrude(5)ln([51,y*12/14.5],[61.01258,y],3.25,3);}
 // Integrated near ear: 45 degree underside gusset; preserve seat.
 rotate([0,0,sa]){bb(-29,-18,-10,10,29,66.25);hull(){bb(-29,-18,-10,10,51.75,51.78);bb(-29,-10.5,-10,10,59.25,66.25);}for(y=[-5,5])cc([34.75,y],9,29,66.25);bb(31,38,-5,5,29,66.25);}
 // Rail stops (nominal gear centre23) and two M3 nut-backed clamps.
 eb()for(y=[-15.5,15.5])bb(-10,-7.5,y-3.5,y+3.5,34-e,36.5);
 }
 cc([0,0],14.5,28.8,34.2);
 for(a=[45:90:315])cc(rr([28,0],a),3.4,28.8,34.3);
 cc(rr([0,10],42),3,28.8,34.3);
 for(i=[0:1])cc(pts[i],3.3,28.8,34.2);
 cc(pts[2],3.3,28.8,31.7);
 // Flat bearing seat: no countersink.
 cc([44,0],29.2,28.8,42.5);cc([44,0],27.8,42.47,44.7);
 for(y=[-14.5,14.5])translate([64.21258,y,33])rotate([0,-90,0])cylinder(d=2.6,h=5.45);
 rotate([0,0,sa])for(y=[-5,5]){cc([-14.75,y],2.7,56.25,66.45);cc([34.75,y],2.7,56.25,66.45);}
 // Restore rib slots, open toward servo body; 1.6 wide, 4 mm deep candidate.
 rotate([0,0,sa]){bb(-16.15,-10.15,-.8,.8,62.25,66.45);bb(30.15,36.15,-.8,.8,62.25,66.45);}
 eb()for(y=[-15.5,15.5]){cc([clamp_x(y),y],3.4,28.8,34.2);hex([clamp_x(y),y],5.7,28.8,31.8);}
 // Servo flange extraction relief R12.5.
 cc([0,0],26.5,47,66.45);
 // C02e: global shell-parallel trim, preserve all mount axes.
 bb(-100,-26,-100,100,28,70);
 // Reserve driver access over original two ordinary screws.
 for(i=[0:1])cc(pts[i],7.2,34,70);
 cc(pts[2],7.2,31.5,70);
 }}
// Integrated side-printed carrier, outer radial face x=11 down.
module carrier(){difference(){union(){
 bb(-7.5,11,-10.9,10.9,29.3,33.5);
 // Solid sloping flange transition fits existing 24.6 mm channel.
 hull(){bb(-7.5,11,-10.9,10.9,31.7,33.5);bb(-7.5,11,-12.2,12.2,34,35.8);}
 for(s=[-1,1]){
 bb(-7.5,11,s<0?-18.8:10.6,s<0?-10.6:18.8,34,35.8);
 // Rectangular columns clear gear insertion and clamp driver.
 bb(4,11,s<0?-18.8:13.1,s<0?-13.1:18.8,35.5,40.73);
 bb(-11.3,11,s<0?-11.5:4.5,s<0?-4.5:11.5,40.7,43.2);
 bb(4,11,s<0?-18.8:10,s<0?-10:18.8,40.7,43.2);
 }
 bb(8,11,-11.5,11.5,40.7,43.2);
 }
 // C02a: 45-degree inner flange relief; preserve Z33.5 hub seat.
 // At |y|=11, wall top <=35.0, giving >=1.0 vertical tooth clearance.
 translate([-7.6,0,0])rotate([90,0,90])linear_extrude(18.7)
 polygon([[-11,33.5],[11,33.5],[13.6,36.1],[-13.6,36.1]]);
 hull()for(dx=[-4,0])cc([mp[0]+dx,mp[1]],10.6,29.1,32.0);
 // Sweep the fixed mount-3 socket head relative to the sliding carrier.
 hull()for(dx=[-4,0])cc([mp[0]+dx,mp[1]],6.2,31.5-e,34.8);
 for(y=[-15.5,15.5])hull()for(x=[clamp_x(y)-4.2,clamp_x(y)+.2])cc([x,y],3.5,33.8,36.0);
 // Swept washer/driver clearance above seating plane; preserve outer column web.
 hull()for(x=[-.2,4.2])cc([x,15.5],7.2,35.8,43.4);
 cc([0,0],2.7,29.1,33.7);
 // M2.5 cap head nominal Ø4.5 x 2.5; flat-bottom pocket 2.6 deep.
 cc([0,0],5,29.1,31.9);
 // Concave relief concentric with servo shaft at engagement.
 cc(servo_local,26,40.65,43.25);
 for(x=[-8,8],y=[-8,8])cc([x,y],2.2,40.5,43.4);
 }}
// C02d axial fastening dry-fit trial. 23T, Ø19 neck, no powered operation.
// Ø14 PCD and 2 mm disc thickness are provisional. M3x20 SHCS head <=5.5 x3.
module c02d_adapter(){difference(){union(){
 // Lower conical hub supports the recessed heads; extend downward 2 mm to Z30, retain 1 mm cover gap.
 cz(22,30,33.2+e);
 translate([0,0,33.2])cylinder(r1=11,r2=10.25,h=2.8+e);
 translate([0,0,36])linear_extrude(4)polygon(cg(23));
 translate([0,0,40-e])cylinder(r1=12.5,r2=9.5,h=3.2+e);
 cz(19,43.2-e,44.7+e);
 translate([0,0,44.7])cylinder(r1=9.5,r2=12,h=4+e);
 cz(24,48.7,51);
 }
 translate([0,0,30-e])rotate([0,0,-45])linear_extrude(.5+e,scale=8.15/9.15)polygon([for(p=ck(8.15))p*(9.15/8.15)]);
 ckey(8.15,30.5-e,51.2);
 for(a=[45:90:315])rotate([0,0,a]){
 // Ø3.3 axial clearance, enclosed in Ø19 neck.
 cc([7,0],3.3,29.9,51.2);
 // Head recessed by 0.2; pocket intersects key lead-in locally.
 cc([7,0],6,29.9,33.2);
 }
 }}
module c02d_screws(){for(a=[45:90:315])rotate([0,0,a]){
 color("silver")cc([7,0],5.5,30.2,33.2);
 color("silver")cc([7,0],3,33.2,53.2);
 }}
module c02d_disc(){difference(){cc([0,0],19.89,51,53);for(a=[45:90:315])cc([7*cos(a),7*sin(a)],3,50.9,53.1);cc([0,0],5,50.9,53.1);}}
module raised_insert(){difference(){cc([0,0],7.55,0,3.1);cc([0,0],4.1,1.1,3.2);}}
module c02d_driven(){difference(){union(){cz(8,33.7,36.1);translate([0,0,36])linear_extrude(3.5)polygon(cg(23));}
 cz(4.3,33.5,36.65);cz(5.8,36.6,37.5+e);cz(7.7,37.5,39.7);
 }}
function driven_phase(theta)=2*ea+180+180/23-theta-rail_angle;
// C02j: wider 1.3 mm slot, 0.6 mm deep; ends within journal footprint.
module c02j_axle(){difference(){union(){cz(axle_journal_d,33.5,36.63);cz(5.5,36.6,37.3);}cz(axle_pilot_d,33.3,36.2);bb(-1.8,1.8,-.65,.65,36.7,37.4);}}
module c02g_axle_screw(){color("silver"){cc([0,0],4.5,29.4,31.9);cc([0,0],2.5,31.9,35.9);}}
module c02g_pcb_screws(){for(x=[-8,8],y=[-8,8])color("silver"){cc([x,y],4.5,44.7,47.2);cc([x,y],2.5,40.7,44.7);}}
module c02g_fixed_screws(){color("silver"){
 cc(pts[2],5.5,31.5,34.5);cc(pts[2],3,21.5,31.5);
 eb()for(y=[-15.5,15.5]){cc([clamp_x(y),y],5.5,35.8,38.8);cc([clamp_x(y),y],3,29.8,35.8);}
 }}
module encoder_gear(theta=42,slide=0){translate([-slide,0,0]){color("orange")rotate([0,0,driven_phase(theta)])c02d_driven();color("tan")c02j_axle();}}
module encoder_detail(theta=42,slide=0){
 color("seagreen")carrier();encoder_gear(theta,slide);
 if(slide==0){if(show_hardware)c02g_axle_screw();color("purple")translate([0,0,37.5])raised_insert();color("silver")cc([0,0],3.99,38.6,40.58);if(show_hardware&&show_encoder_pcb){color("green",.65)translate([0,0,.5])pcb();c02g_pcb_screws();}}
}
module servo_envelope(){rotate([0,0,sa]){bb(-10,30,-10,10,56.75,97.15);bb(-17.5,-10,-10,10,66.25,69);bb(30,37.5,-10,10,66.25,69);}}
module assy(service=false){
 s=service?4:retract;l=service?22:servo_lift;theta=162-logical_angle;
 if(show_selector){color("steelblue",.5)study_frame();color("steelblue",.6)study_cover_3();color("steelblue",.6)stator_full_3();color("khaki")washer_assembly(60);}
 color("royalblue")base();
 if(show_hardware)c02g_fixed_screws();
 color("mediumpurple")rotate([0,0,theta])extended_rotor();
 translate([0,0,l]){color("orange")rotate([0,0,theta])c02d_adapter();if(show_hardware){color("gray",.65)servo_envelope();color("silver")rotate([0,0,theta]){c02d_disc();c02d_screws();}}}
 eb(s)encoder_detail(theta);
 if(show_hardware)color("gray",.4)cc([44,0],33.2,-6.1,88);
}
if(part=="base")translate([0,0,-29])base();
else if(part=="carrier")translate([-29.3,0,11])rotate([0,90,0])carrier();
else if(part=="adapter_detail")translate([0,0,-30]){color("orange")c02d_adapter();if(show_hardware){c02d_screws();color("silver",.65)c02d_disc();}}
else if(part=="carrier_detail")translate([0,0,-29.3])encoder_detail();
else if(part=="gear_insert")translate([0,0,-29.3]){color("seagreen")carrier();encoder_gear(162-logical_angle,gear_slide);}
else if(part=="rotor")extended_rotor();
else if(part=="adapter")translate([0,0,51])rotate([180,0,0])c02d_adapter();
else if(part=="driven")translate([0,0,39.5])rotate([180,0,0])c02d_driven();
else if(part=="axle")translate([0,0,37.3])rotate([180,0,0])c02j_axle();
else if(part=="insert")raised_insert();
else if(part=="stator")rotate([180,0,0])stator_full_3();
else if(part=="frame")translate([0,0,25])rotate([180,0,0])study_frame();
else if(part=="cover")translate([0,0,29])rotate([180,0,0])study_cover_3();
else if(part=="washer")washer_local(60);
else if(part=="check_base")base();
else if(part=="check_carrier")carrier();
else if(part=="check_gear")rotate([0,0,driven_phase(162-logical_angle)])c02d_driven();
else if(part=="check_adapter")rotate([0,0,162-logical_angle])c02d_adapter();
else if(part=="check_pcb")translate([0,0,.5])pcb();
else if(part=="check_servo")servo_envelope();
else if(part=="assembly"||part=="service")assy(part=="service");
else assert(false,"Unknown part");
