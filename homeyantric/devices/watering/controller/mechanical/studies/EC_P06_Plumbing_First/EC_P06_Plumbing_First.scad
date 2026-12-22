// EC P06 - plumbing-first open packaging study. mm. REVIEW ONLY.
// Native controller +x down, +z dryward; fixed reservoir +X right,+Y back,+Z upper.
// P04 solid core and P05 board/rim references are unchanged; old supports are not qualified.
use <../EC_P04_Raised_Board/EC_P04_Raised_Board.scad>
use <../EC_P05_Integrated_Lid/EC_P05_Integrated_Lid.scad>
/* [View] */
view_mode="assembly"; // [assembly,top,front,left,right,native,plumbing]
show_core=true;
show_lid=true;
show_board=true;
show_sensor_envelope=false;
show_limit_box=false;
/* [Installation candidate] */
core_X=-64;
floor_x=105;
front_z=-58.5;
back_z=100;
left_y=36.6;
right_y=-70;
roof_x=-29.5;
wall=1.5;
/* [Tubing and pump] */
tube_od=9.525;
R=28;
lead=3;
pump_shift=8;
pump_x=54;
pump_y=16;
pump_d=33.2;
pump_clock=0;
barb_len=10;
pump_barb_d=7.8;
/* [Sensor photo measurements and estimates] */
sensor_len=62.62;
sensor_t=27.77;
sensor_d=41;
sensor_offset=11;
sensor_outlet_to_center=28.62;
sensor_barb_d=7;
sensor_port_front=6; // estimated port axis distance from nearer face, not measured
sensor_angle=330; // native radial direction from valve toward sensor
sensor_roll=0; // roll around port line; 0 puts broad face in native xy plane
/* [Hidden] */
$fn=64;
core_Y=-(front_z+back_z)/2;
pfront=-6.1+pump_shift;
pback=88+pump_shift;
pin=[pump_x-11.88*cos(pump_clock),pump_y-11.88*sin(pump_clock),pfront-barb_len];
pout=[pump_x+6.10*cos(pump_clock),pump_y+6.10*sin(pump_clock),pfront-barb_len];
dip_z=pin[2]-lead-R;
dip_x=pin[0]+R;
collar_xy=[core_X-pin[1],core_Y+dip_z];
d=[cos(sensor_angle),sin(sensor_angle),0];
n=[-sin(sensor_angle),cos(sensor_angle),0];
sz=-18-lead-R;
function rad(t,z)=d*t+[0,0,z];
outlet_tip=rad(R+lead,sz);
inlet_tip=rad(R+lead+sensor_len,sz);
sensor_origin=rad(R+lead+sensor_outlet_to_center,sz);
function da(a)=[pin[0]+R*(1-cos(a)),pin[1],pin[2]-lead-R*sin(a)];
function va(a)=rad(R*(1-cos(a)),-18-lead-R*sin(a));
dip_pts=concat([pin,[pin[0],pin[1],pin[2]-lead]],[for(a=[3:3:90])da(a)],[[floor_x+38,pin[1],dip_z]]);
valve_pts=concat([[0,0,-18],[0,0,-18-lead]],[for(a=[3:3:90])va(a)],[outlet_tip]);
pump_stub=[pout,pout+[0,0,-lead]];
sensor_stub=[inlet_tip,inlet_tip+d*lead];
function angular_gap(a,b)=abs(((a-b+540)%360)-180);
gap_angle=min([for(a=[42,162,282])angular_gap(sensor_angle,a)]);
outlet_gap=gap_angle<90?14*sin(gap_angle)-tube_od:14-tube_od;
// Necessary local floor bound: minimum extra x travel to turn away from lid
// at R, after outward tangent. Does not certify a complete hose trajectory.
dx=max(0,d[0]);
min_floor=inlet_tip[0]+lead*dx+R*(1-sqrt(1-dx*dx))+tube_od/2;
module rr(w,h,r){offset(r=r)square([w-2*r,h-2*r],center=true);}
module bx(a,b){translate(a)cube(b-a);}
module install(){multmatrix([[0,-1,0,core_X],[0,0,1,core_Y],[-1,0,0,floor_x],[0,0,0,1]])children();}
module hose(pts,diam=tube_od){for(i=[0:len(pts)-2])hull()for(j=[i,i+1])translate(pts[j])sphere(d=diam,$fn=24);}
module p06_pump(){
 color("gray",.8)translate([pump_x,pump_y,pfront])cylinder(d=pump_d,h=pback-pfront);
 color("silver")for(p=[pin,pout])translate(p)cylinder(d=pump_barb_d,h=barb_len);
}
module sensor_frame(){
 translate(sensor_origin)multmatrix([[d[0],n[0],0,0],[d[1],n[1],0,0],[0,0,1,0],[0,0,0,1]])rotate([sensor_roll,0,0])children();
}
module flow_sensor(){
 // local u along ports (negative outlet, positive inlet); v=-11 body centre;
 // w axial thickness, port centre 0. Body and screw positions photo estimates.
 sensor_frame(){
 color("ivory")translate([0,-sensor_offset,-sensor_port_front])cylinder(d=sensor_d,h=sensor_t);
 color("ivory")for(s=[-1,1]){
  tip=s<0?-sensor_outlet_to_center:sensor_len-sensor_outlet_to_center;
  // continuous reference barb solid intersects body, no internal passages modeled
  translate([s<0?tip:0,0,0])rotate([0,90,0])cylinder(d=sensor_barb_d,h=abs(tip));
 }
 color("silver")for(u=[-15,15],v=[-16.5,16.5])
 translate([u,v-sensor_offset,-sensor_port_front+sensor_t-2])cylinder(d=7,h=2);
 color("orange")hose([[0,-sensor_offset-sensor_d/2,12],[0,-sensor_offset-sensor_d/2-8,12]],3);
 if(show_sensor_envelope)color("gold",.18)translate([0,-sensor_offset,-sensor_port_front-1])cylinder(d=43,h=30);
 }
}
module plumbing(){
 color("deepskyblue")hose(dip_pts);
 color("royalblue")hose(valve_pts);
 // Orange stubs intentionally disconnected: pressure route not solved.
 color("orange") {hose(pump_stub);hose(sensor_stub);}
 color("steelblue")for(a=[42,162,282])hose([[14*cos(a),14*sin(a),-18],[14*cos(a),14*sin(a),front_z]]);
}
module deck(){
 color("tan")difference(){
 union(){
 rim();
 translate([0,0,-3])linear_extrude(3)rr(211,146,20.8);
 translate([collar_xy[0],collar_xy[1],-23])cylinder(d=15,h=20.2);
 }
 translate([52,0,-3.1])linear_extrude(3.2)rr(90,135,15);
 translate([collar_xy[0],collar_xy[1],-23.1])cylinder(d=10.5,h=23.2);
 }
 color("sandybrown",.5)translate([52,0,0])linear_extrude(2)rr(94,139,17);
}
module layout(){
 if(show_core&&view_mode!="plumbing")p04_core();
 if(show_board&&view_mode!="plumbing")board();
 p06_pump();flow_sensor();plumbing();
 if(show_limit_box)color("gray",.10)bx([roof_x,right_y,front_z],[floor_x,left_y,back_z]);
}
assert(back_z-front_z<161);
assert(dip_x<floor_x);
assert(R>=28);
echo("P06 nominal limit box Y X Z",back_z-front_z,left_y-right_y,floor_x-roof_x);
echo("dip collar XY",collar_xy,"nominal straight skirt margin",72.6-abs(collar_xy[1])-7.5);
echo("sensor inlet native",inlet_tip,"outlet native",outlet_tip);
echo("valve tube ideal projected outlet clearance",outlet_gap);
echo("necessary local floor bound",min_floor,"candidate margin",floor_x-min_floor);
echo("UNRESOLVED: pump discharge to sensor inlet, full collisions, support height and hood footprint");
$vpr=view_mode=="top"?[0,0,0]:view_mode=="front"?[90,0,0]:view_mode=="left"?[90,0,270]:view_mode=="right"?[90,0,90]:[60,0,35];
if(view_mode=="native")layout();
else {if(show_lid&&view_mode!="plumbing")deck();install()layout();}
