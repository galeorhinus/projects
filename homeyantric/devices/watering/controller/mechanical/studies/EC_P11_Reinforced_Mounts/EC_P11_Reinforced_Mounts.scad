// EC P11 — stop-free pump collars and reinforced four-point core mounting, mm. REVIEW ONLY.
// Keep C02k nominal front/rear bores Ø34.9/29.2; remove axial stops.
// Two core legs, widened front web and tapered rear web; four lid fasteners.
// Uniform pump envelope is NOT a fit model.
// Standalone reference geometry for mobile review; use detailed companion in repo.
// Native +x down, +z dryward. Reservoir +X right,+Y back,+Z upper.
/* [View] */
view_mode="assembly"; // [assembly,native,pump_front,pump_rear,pcb_rail,front_foot,rear_foot,lid,board_check,leg_pump_check,mount_overlap]
show_core=true;
show_board=true;
show_mounts=true;
show_lid=true;
show_limit_box=false;
/* [Mounting] */
core_X=-57.4;
core_Y=-22.75;
floor_x=79.5;
front_z=-47;
back_z=100;
left_y=36.6;
right_y=-49;
roof_x=-29.5;
wall=1.5;
pump_x=54;
pump_y=16;
pump_R=16.6;
// Original C02k mating profiles, not adjustable fit allowances.
front_bore_R=17.45;
front_outer_R=19.45;
rear_outer_R=16.6;
rear_bore_R=14.6;
pump_mount_y=-8;
rail_y=-32;
board_x=24;
board_z=23;
board_w=50.2;
board_l=70;
board_t=1.6;
slot_gap=2;
lip=3;
root_t=2.4;
/* [Fasteners — provisional] */
clear_d=3.4;
head_d=6;
pilot_d=2.6;
boss_d=9;
boss_depth=9;
pilot_depth=6;
/* [Hidden] */
$fn=64;
// Embedded P08 proxy geometry. Mobile file has no external dependencies.
R=28;
tube_od=9.525;
lead=3;
pump_shift=8;
pump_clock=0;
pump_d=33.2;
barb_len=10;
upper_angle=222;
show_upper_bend=false;
k=[0,0,1];
pfront=-6.1+pump_shift;
pback=88+pump_shift;
pin=[pump_x-11.88*cos(pump_clock),pump_y-11.88*sin(pump_clock),pfront-barb_len];
pout=[pump_x+6.10*cos(pump_clock),pump_y+6.10*sin(pump_clock),pfront-barb_len];
dip_z=pin[2]-lead-R;
dip_x=pin[0]+R;
collar_xy=[core_X-pin[1],core_Y+dip_z];
function da(a)=[pin[0]+R*(1-cos(a)),pin[1],pin[2]-lead-R*sin(a)];
dip_pts=concat([pin],[for(a=[0:3:90])da(a)],[[floor_x+38,pin[1],dip_z]]);
d=[cos(upper_angle),sin(upper_angle),0];
function va(a)=d*R*(1-cos(a))+k*(-18-lead-R*sin(a));
upper_pts=concat([-18*k],[for(a=[0:3:90])va(a)],[va(90)+lead*d]);
module p09_hose(ps,diam=tube_od){for(i=[0:len(ps)-2])hull()for(j=[i,i+1])translate(ps[j])sphere(d=diam,$fn=24);}
module p09_bb(a,b){translate(a)cube(b-a);}
module p09_rr(w,h,r){offset(r=r)square([w-2*r,h-2*r],center=true);}
module p08_install(){multmatrix([[0,-1,0,core_X],[0,0,1,core_Y],[-1,0,0,floor_x],[0,0,0,1]])children();}
module p08_core_proxy(){
 color("slategray",.6)translate([0,0,-8])cylinder(d=52,h=42);
 color("royalblue")for(a=[0,42,162,282])translate(a==0?[0,0,-18]:[14*cos(a),14*sin(a),-18])cylinder(d=7.8,h=10);
 color("gray",.6)rotate([0,0,42])p09_bb([-10,-10,56.75],[30,10,97.15]);
 color("gray",.4)translate([0,0,34])cylinder(d=48,h=23);
}
module p09_board(){
 // P05 component-level estimates, not measured component CAD. USB faces back.
 translate([board_x,rail_y,board_z]){
  color("seagreen")p09_box3([0,-board_t,0],[board_w,0,board_l]);
  color("darkslategray")p09_box3([10,0,5],[40.2,15,68]);
  color("silver")for(u=[17,32])p09_box3([u-4.5,9,64],[u+4.5,13,68]);
  color("dimgray")p09_box3([37,0,26],[50.2,25,43]);
  color("black")p09_box3([42,0,40],[50.2,20,52]);
  color("ivory")p09_box3([0,0,1],[9,12,37]);
  color("ivory")p09_box3([42,0,5],[50.2,12,66]);
  color("orange",.2)p09_box3([0,-board_t-12.5,4.8],[board_w,-board_t,board_l-4.8]);
 }
}
module p08_plumbing(){
 color("gray",.35)translate([pump_x,pump_y,pfront])cylinder(d=pump_d,h=pback-pfront);
 color("silver")for(p=[pin,pout])translate(p)cylinder(d=7.8,h=barb_len);
 color("deepskyblue")p09_hose(dip_pts);
 // Straight reference plant tubes end at proposed front panel.
 color("steelblue")for(a=[42,162,282])translate([14*cos(a),14*sin(a),front_z])cylinder(d=tube_od,h=-18-front_z);
 if(show_upper_bend)color("orchid")p09_hose(upper_pts);
}
module p08_deck(proxy=true){
 color("tan")difference(){
  translate([0,0,-3])linear_extrude(3)p09_rr(proxy?226:211,proxy?161:146,proxy?28:20.8);
  translate([52,0,-3.1])linear_extrude(3.2)p09_rr(90,135,15);
  translate([collar_xy[0],collar_xy[1],-3.1])cylinder(d=10.5,h=3.2);
 }
 color("tan")translate([collar_xy[0],collar_xy[1],-23])difference(){cylinder(d=15,h=23);translate([0,0,-.1])cylinder(d=10.5,h=23.2);}
 color("sandybrown",.5)translate([52,0,0])linear_extrude(2)p09_rr(94,139,17);
}
module p08_limit(){color("gray",.15)difference(){p09_bb([roof_x,right_y,front_z],[floor_x,left_y,back_z]);p09_bb([roof_x+wall,right_y+wall,front_z+wall],[floor_x+1,left_y-wall,back_z-wall]);}}

core_sites=[[-9.5,-5],[9.5,-5],[-13,31.5],[5,31.5]]; // native y,z; four-point core
pump_front_sites=[[pump_mount_y,6],[pump_mount_y,17]];
pump_rear_sites=[[pump_mount_y,40],[pump_mount_y,51]];
pump_sites=concat(pump_front_sites,pump_rear_sites);
rail_sites=[[-41,21],[-41,85]];
mount_sites=concat(core_sites,pump_sites,rail_sites);
function lid_xy(p)=[core_X-p[0],core_Y+p[1]];
function rim_margin(p)=min(105-abs(lid_xy(p)[0]),72.6-abs(lid_xy(p)[1]))-boss_d/2;
module p09_box3(a,b){translate(a)cube(b-a);}
module p09_rb(a,b,r=2){hull(){translate(a)circle(r=r);translate(b)circle(r=r);}}
module p09_xhole(x0,x1,y,z,d){translate([x0,y,z])rotate([0,90,0])cylinder(d=d,h=x1-x0);}
module p09_screw_cut(y,z,x0=74.5){
 p09_xhole(x0-.1,floor_x+.1,y,z,clear_d);
 p09_xhole(x0-.1,x0+2.5,y,z,head_d);
}
// Reinforcement stays outside the hydraulic sealing face and shaft/gear clearances.
// The front leg has a 10 mm web and broad foot with two fasteners.
// Rear web stays 4 mm laterally in the motor/PCB gap, thickening axially away from core.
module p09_front_foot(){
 difference(){union(){
  p09_box3([23,-5,-8],[75,5,-.5]);
  // Axial triangular gusset: height grows toward lid, away from hydraulic interface.
  hull(){p09_box3([30,-4,-8],[32,4,-.5]);p09_box3([72,-4,-11],[74.6,4,-.5]);}
  // Flared lateral web transfers torsion into the two fastening pads.
  hull(){p09_box3([61,-5,-8],[63,5,-.5]);p09_box3([74,-14,-11],[75,14,-.5]);}
  p09_box3([74.5,-14,-11],[floor_x,14,-.5]);
 }for(y=[-9.5,9.5]){
  p09_screw_cut(y,-5);
  p09_xhole(60,74.51,y,-5,6.4);
 }}
}
module p09_rear_foot(){
 difference(){union(){
  // Existing root geometry (5 mm axial) retained; avoid refilling cradle cuts.
  translate([0,0,29])linear_extrude(5)p09_rb([23.5,-4],[75,-4],2);
  // Axial taper to 7.5 mm, with no widening in the pump/PCB corridor.
  hull(){p09_box3([31,-6,29],[33,-2,34]);p09_box3([70,-6,29],[72,-2,36.5]);}
  p09_box3([70,-6,29],[75,-2,36.5]);
  // Lateral gusset begins beyond nominal pump body (x<=70.6).
  hull(){p09_box3([71.5,-6,29],[72.5,-2,36.5]);p09_box3([74.5,-17.5,27],[75,9.5,36.5]);}
  p09_box3([74.5,-17.5,27],[floor_x,9.5,36.5]);
 }for(y=[-13,5]){
  p09_screw_cut(y,31.5);
  p09_xhole(70.7,74.51,y,31.5,6.4);
 }}
}
// Mounts are bolted to lid after sliding original-fit collars onto pump.
// Holes moved to y=-8, outside nominal motor/ring projection; assemble before core and PCB.
module p10_mount_holes(sites){for(p=sites)p09_xhole(74.4,floor_x+.1,p[0],p[1],clear_d);}
module p10_pump_front(){
 difference(){union(){
  difference(){union(){
   translate([pump_x,pump_y,0])cylinder(r=front_outer_R,h=8,$fn=96);
   p09_box3([68,pump_y-9,0],[floor_x,pump_y+9,8]);
  }translate([pump_x,pump_y,-.1])cylinder(r=front_bore_R,h=8.2,$fn=96);}
  // Full-thickness foot, axially extended for two accessible fasteners.
  p09_box3([74.5,-12.5,0],[floor_x,pump_y+9,21]);
 }p10_mount_holes(pump_front_sites);}
}
module p10_pump_rear(){
 difference(){union(){
  translate([pump_x,pump_y,37])cylinder(r=rear_outer_R,h=15.5,$fn=96);
  p09_box3([65,pump_y-8,37],[floor_x,pump_y+8,52.5]);
  p09_box3([74.5,-12.5,37],[floor_x,pump_y+8,56]);
 }
 // Original main Ø29.2 bore continued through the entire collar; stop removed.
 translate([pump_x,pump_y,36.8])cylinder(r=rear_bore_R,h=15.9,$fn=96);
 p10_mount_holes(pump_rear_sites);
 }
}
module p09_rail_local(dry=false){
 // Local z positive inward from slot root. Short-edge clear band 4.8 mm.
 // Continuous rear spine, two 7.5/8 mm clip segments; open from upper end.
 p09_box3([board_x,rail_y-3.8,-root_t],[74.5,rail_y-1.8,0]);
 for(seg=[dry?[24,31.5]:[34,41.5],[66.5,74.5]]){
  p09_box3([seg[0],rail_y-3.8,-root_t],[seg[1],rail_y+2.2,0]);
  p09_box3([seg[0],rail_y-3.8,0],[seg[1],rail_y-1.8,lip]);
  p09_box3([seg[0],rail_y+.2,0],[seg[1],rail_y+2.2,lip]);
 }
}
module p09_pcb_rail(dry=false){
 root=board_z+(dry?board_l+.3:-.3);
 site=dry?rail_sites[1]:rail_sites[0];
 difference(){union(){
  translate([0,0,root])scale([1,1,dry?-1:1])p09_rail_local(dry);
  p09_box3([74.5,-45.5,dry?81:17.5],[floor_x,-29.8,dry?95.7:25.7]);
 }p09_screw_cut(site[0],site[1]);}
}
module p09_independent_mounts(){
 color("slategray"){p10_pump_front();p10_pump_rear();}
 color("seagreen")for(dry=[false,true])p09_pcb_rail(dry);
}
module p09_mounts(){
 color("royalblue"){p09_front_foot();p09_rear_foot();}
 p09_independent_mounts();
}
module p09_blind_bosses(){
 for(p=mount_sites)let(q=lid_xy(p))translate([q[0],q[1],-boss_depth])cylinder(d=boss_d,h=boss_depth);
}
module p09_blind_pilots(){
 for(p=mount_sites)let(q=lid_xy(p))translate([q[0],q[1],-pilot_depth])cylinder(d=pilot_d,h=pilot_depth+.1);
}
module p09_lid(proxy=true){
 difference(){union(){p08_deck(proxy);color("tan")p09_blind_bosses();}p09_blind_pilots();}
}
module p09_pump_body(){translate([pump_x,pump_y,1.9])cylinder(r=pump_R,h=94.1);}
module p09_checks(){
 color("red")intersection(){p09_mounts();p09_pump_body();}
}
module p09_layout(){
 if(show_core)p08_core_proxy();
 if(show_board)p09_board();
 p08_plumbing();
 if(show_mounts)p09_mounts();
 if(show_limit_box)p08_limit();
}
assert(back_z-front_z<161);
assert(abs(slot_gap-2)<.001,"2 mm slot geometry fixed in this review");
assert(front_bore_R==17.45 && rear_bore_R==14.6);
echo("P11 reference envelope Y X Z",back_z-front_z,left_y-right_y,floor_x-roof_x);
echo("Mount sites fixed reservoir XY",[for(p=mount_sites)lid_xy(p)]);
echo("Minimum straight rim margin at bosses",min([for(p=mount_sites)rim_margin(p)]));
echo("Rail root spacing",board_l+.6,"slot gap",slot_gap,"nominal engagement",lip-.3);
echo("Original main bores retained; stops removed; translucent pump is only a packaging envelope, not fit geometry");
echo("Review: no flow sensor or pressure lines; no full assembly fit or physical qualification");
// Set camera manually in viewer; avoid CLI camera warning.
if(view_mode=="pump_front")p10_pump_front();
else if(view_mode=="pump_rear")p10_pump_rear();
else if(view_mode=="pcb_rail")p09_pcb_rail(true);
else if(view_mode=="front_foot")p09_front_foot();
else if(view_mode=="rear_foot")p09_rear_foot();
else if(view_mode=="lid")p09_lid();
else if(view_mode=="leg_pump_check")color("red")intersection(){union(){p09_front_foot();p09_rear_foot();}p09_pump_body();}
else if(view_mode=="mount_overlap")color("red")intersection(){union(){p09_front_foot();p09_rear_foot();}p09_independent_mounts();}
else if(view_mode=="board_check")color("red")intersection(){p09_mounts();p09_board();}
else if(view_mode=="native")p09_layout();
else{if(show_lid)p09_lid();p08_install()p09_layout();}
