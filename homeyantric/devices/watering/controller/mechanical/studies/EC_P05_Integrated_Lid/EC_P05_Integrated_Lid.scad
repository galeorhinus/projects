// EC P05 integrated controller / reservoir packaging, mm. REVIEW ONLY.
// Exact P04 core; nominal pump / populated PCB / sensor / tubing envelopes.
// Reservoir fixed +X right, +Y back, +Z up; lid upper plane Z=0.
use <../EC_P04_Raised_Board/EC_P04_Raised_Board.scad>
/* [View] */
view_mode="assembly"; // [assembly,top,core,native,rim_collision]
show_hood=true;
show_lid=true;
show_board=true;
show_hoses=true;
show_checks=false;
/* [Installation] */
core_X=-57.4;
core_Y=-25.5;
floor_native_x=79.5;
front_z=-52;
back_z=103;
left_native_y_max=36.6;
right_native_y_min=-49;
roof_native_x=-29.5;
wall=1.5;
/* [Board] */
board_x=24;
board_y=-32;
board_z=23;
board_w=50.2;
board_l=70;
board_t=1.6;
front_depth=25;
rear_depth=12.5;
/* [Pump] */
pump_x=54;
pump_y=16;
pump_d=33.2;
pump_body_front=-6.1;
pump_body_back=88;
// Historical measured relative port centers. Clocking 0 differs from older 180 degree installation.
pump_clock=0;
pump_barb_len=10;
pump_barb_d=7.8;
/* [Hydraulics: provisional] */
tube_od=9.525;
dip_R=25;
lead=3;
valve_R=12; // BELOW provisional 25 mm target: unresolved, not accepted
sensor_d=20;
sensor_len=45; // entire notional sensor envelope, not verified fittings
sensor_t0=17;
collar_d=15;
collar_h=20;
collar_bore=10.5;
/* [Lid] */
hatch_x=52;
hatch_w=90;
hatch_l=135;
deck_t=3;
/* [Hidden] */
$fn=64;
piport=[pump_x-11.88*cos(pump_clock),pump_y-11.88*sin(pump_clock),pump_body_front-pump_barb_len];
poport=[pump_x+6.10*cos(pump_clock),pump_y+6.10*sin(pump_clock),pump_body_front-pump_barb_len];
dir=[cos(342),sin(342),0]; // between existing 282/42 degree outlet axes
sz=-18-lead-valve_R;
function radial(t,z)= [t*dir[0],t*dir[1],z];
sensor_a=radial(sensor_t0,sz);
sensor_b=radial(sensor_t0+sensor_len,sz);
dip_z=piport[2]-lead-dip_R;
dip_x=piport[0]+dip_R;
collar_xy=[core_X-piport[1],core_Y+dip_z];
function res(p)=[core_X-p[1],core_Y+p[2],floor_native_x-p[0]];
function arc_dip(a)=[piport[0]+dip_R*(1-cos(a)),piport[1],piport[2]-lead-dip_R*sin(a)];
function arc_valve(a)=radial(valve_R*(1-cos(a)),-18-lead-valve_R*sin(a));
dip_pts=concat([piport,[piport[0],piport[1],piport[2]-lead]],[for(a=[3:3:90])arc_dip(a)],[[floor_native_x+deck_t+collar_h+15,piport[1],dip_z]]);
valve_pts=concat([[0,0,-18],[0,0,-18-lead]],[for(a=[3:3:90])arc_valve(a)],[sensor_a]);
// Explicit waypoint routing is NOT a bend-radius-qualified hose. Last 5 mm axial sensor approach.
// The pump discharge route deliberately remains a visible candidate until fittings are measured.
pressure_pts=[poport,[poport[0],poport[1],poport[2]-lead],[poport[0],poport[1],sz],
 [68,8,sz],[68,-12,sz],radial(sensor_t0+sensor_len+5,sz),sensor_b];
outlet_angles=[42,162,282];
axial_span=back_z-front_z;
function rr2(w,h,r)=0; // rounded shapes use module below
module rectround(w,h,r){offset(r=r)square([w-2*r,h-2*r],center=true);}
module bb(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module install(){multmatrix([[0,-1,0,core_X],[0,0,1,core_Y],[-1,0,0,floor_native_x],[0,0,0,1]])children();}
module path(pts,d=tube_od){for(i=[0:len(pts)-2])hull(){translate(pts[i])sphere(d=d,$fn=24);translate(pts[i+1])sphere(d=d,$fn=24);}}
module pump_ports(){for(p=[piport,poport])translate(p)cylinder(d=pump_barb_d,h=pump_barb_len);}
module pump_model(){color("gray",.8)translate([pump_x,pump_y,pump_body_front])cylinder(d=pump_d,h=pump_body_back-pump_body_front);color("silver")pump_ports();}
module board_pose(){translate([board_x,board_y,board_z])children();}
module board(){
 board_pose(){
 color("seagreen")bb(0,board_w,-board_t,0,0,board_l);
 // Conservative P04 component boxes, unchanged individual depth estimates.
 color("darkslategray")bb(10,40.2,0,15,5,68);
 color("silver")for(u=[17,32])bb(u-4.5,u+4.5,9,13,64,68);
 color("dimgray")bb(37,50.2,0,front_depth,26,43);
 color("black")bb(42,50.2,0,20,40,52);
 color("ivory")bb(0,9,0,12,1,37);
 color("ivory")bb(42,50.2,0,12,5,66);
 color("orange",.2)bb(0,board_w,-board_t-rear_depth,-board_t,4.8,board_l-4.8);
 // Short-edge retention reference only; segmented around connectors / USB.
 // Roots 70.6 apart; 3 mm lip engagement. No support design or fit claimed.
 color("slategray")for(s=[0,1],u=[1,43])translate([u,0,s?70.3:-.3])scale([1,1,s?-1:1]){
 bb(0,6,-3.8,-1.8,0,3);
 bb(0,6,.2,2.2,0,3);
 bb(0,6,-3.8,2.2,-2.4,0);
 }
 }
}
module sensor(){color("gold",.8)translate(sensor_a)rotate([0,90,342])cylinder(d=sensor_d,h=sensor_len);}
module plant_lines(){color("steelblue")for(a=outlet_angles)path([[14*cos(a),14*sin(a),-18],[14*cos(a),14*sin(a),front_z]]);}
module lines(){color("deepskyblue")path(dip_pts);color("royalblue")path(valve_pts);color("orange")path(pressure_pts);plant_lines();}
module hood(){
 color("lightgray",.20)difference(){
 bb(roof_native_x,floor_native_x,right_native_y_min,left_native_y_max,front_z,back_z);
 bb(roof_native_x+wall,floor_native_x+1,right_native_y_min+wall,left_native_y_max-wall,front_z+wall,back_z-wall);
 // three plant-tube pass-throughs; valve barbs themselves remain recessed.
 for(a=outlet_angles)translate([14*cos(a),14*sin(a),front_z-.1])cylinder(d=11,h=wall+.2);
 // provisional USB access cut at dry end; plug insertion corridor not qualified
 board_pose()bb(9,41,4,20,68,back_z-board_z+1);
 }
}
module rim_local(){
 include <../../../../peripherals/reservoir-adapter/studies/Integrated_Lid_L01/L02-T04_R25_Snug_Rim_Fit_Coupon.scad>
}
module rim(){rotate([0,0,-90])mirror([0,0,1])rim_local();}
module collar(){
 translate([collar_xy[0],collar_xy[1],-deck_t-collar_h])
 difference(){cylinder(d=collar_d,h=collar_h+.2);translate([0,0,-.1])cylinder(d=collar_bore,h=collar_h+.4);}
}
module lid(){
 color("tan")difference(){
 union(){rim();translate([0,0,-deck_t])linear_extrude(deck_t)rectround(211,146,20.8);collar();}
 translate([hatch_x,0,-deck_t-.1])linear_extrude(deck_t+.2)rectround(hatch_w,hatch_l,15);
 translate([collar_xy[0],collar_xy[1],-deck_t-collar_h-.1])cylinder(d=collar_bore,h=deck_t+collar_h+.3);
 }
 // reference hatch cover only, no funnel, hinges or seal.
 color("sandybrown",.55)translate([hatch_x,0,0])linear_extrude(2)rectround(hatch_w+4,hatch_l+4,17);
}
module native_model(){
 p04_core();
 pump_model();
 if(show_board)board();
 sensor();
 if(show_hoses)lines();
 if(show_hood&&view_mode!="core")hood();
}
module collar_check(){color("red")intersection(){collar();rim();}}
assert(axial_span<161,"Axial span must be strictly below lid Y length");
assert(dip_x<floor_native_x,"Dip arc extends below lid; revise clocking or route");
echo("Hood nominal axial / width / height",axial_span,left_native_y_max-right_native_y_min,floor_native_x-roof_native_x);
echo("Reservoir hood XY limits",[core_X-left_native_y_max,core_X-right_native_y_min],[core_Y+front_z,core_Y+back_z]);
echo("Pump inlet/outlet native",piport,poport);
echo("Dip collar reservoir XY",collar_xy);
echo("Dip collar nominal inner skirt Y margin",72.6-abs(collar_xy[1])-collar_d/2);
echo("Dip R / valve R (provisional target 25)",dip_R,valve_R);
echo("WARNING: pressure waypoints, sensor fittings, rail and all collisions NOT qualified");
if(view_mode=="native")native_model();
else if(view_mode=="rim_collision")collar_check();
else {
 if(view_mode=="top"){$vpr=[0,0,0];$vpt=[0,0,0];$vpd=420;}
 if(show_lid)lid();
 install()native_model();
 if(show_checks)collar_check();
}
