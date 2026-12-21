// L01 integrated reservoir lid and C02k hood | CAD REVIEW ONLY | mm
// Independent study. C02k hydraulic angles and four mounting axes unchanged.
/* [View] */
pose="assembly"; // [assembly,open,exploded,top,section,lid_print,hatch_print,bracket_print,hood_print,wet_panel_print,rim_coupon,hood_check,bracket_check,hatch_check,tube_check]
show_reference=true;
/* [Reservoir - PROVISIONAL measured profile needed] */
rim_w=166; rim_l=231; rim_r=20; rim_wall=1.5; rim_clear=.5;
rim_taper_x=.066; rim_taper_y=.080; lip_depth=20; lip_t=2; lid_t=3;
/* [Refill] */
hatch_w=135; hatch_l=90; hatch_y=60; hatch_r=15; funnel_depth=12.5; collar_drop=8; hatch_cover_t=3;
/* [C02k mounting and tubing] */
core_x=22; core_y=-72; inlet_h=39; bend_r=25; tube_od=9.525; tube_lead=3;
tube_bore=10.5; rib_id=9.5; tube_collar_od=15; tube_collar_h=20;
/* [Hood and display - provisional packaging] */
hood_xmin=-83; hood_xmax=77; hood_ymin=-102; hood_ymax=4; hood_h=73; hood_wall=2; roof_t=2.5;
flange_w=8; flange_t=3; panel_t=3; display_open=true; display_w=24; display_l=13;
/* [Hidden] */
$fn=32; e=.02;
// Native C02k (X,Y,Z) -> lid (x,y,z) = (22-Z,-72+X,39-Y).
module core_transform(){multmatrix([[0,0,-1,core_x],[1,0,0,core_y],[0,-1,0,inlet_h],[0,0,0,1]])children();}
function px(z)=core_x-z;
function py(x)=core_y+x;
function pz(y)=inlet_h-y;
function oy(a)=py(14*cos(a));
function oz(a)=pz(14*sin(a));
barb_tip=px(-18); tube_x=barb_tip+tube_lead+bend_r; tube_y=core_y;
lid_w=rim_w+2*(rim_clear+lip_t+.5); lid_l=rim_l+2*(rim_clear+lip_t+.5); lid_r=rim_r+rim_clear+lip_t+.5;
br_y=py(64.21258); br_t=4; br_x0=px(33)-8; br_x1=px(-4)+8; br_h=inlet_h+14.5+7;
assert(tube_x+tube_collar_od/2 < rim_w/2-rim_wall-rim_clear);
assert(hatch_y-hatch_l/2>hood_ymax+flange_w);
assert(inlet_h>bend_r+3);
module rr(w,l,r){hull()for(x=[-w/2+r,w/2-r])for(y=[-l/2+r,l/2-r])translate([x,y])circle(r=r);}
module rim2(d=0){rr(rim_w+2*d,rim_l+2*d,rim_r+d);}
module ring2(outer,inner){difference(){rim2(outer);rim2(inner);}}
module tapered_ring(outer,inner){translate([0,0,-lid_t+e])rotate([180,0,0])linear_extrude(height=lip_depth+e,scale=[1-2*rim_taper_x*lip_depth/(rim_w+2*outer),1-2*rim_taper_y*lip_depth/(rim_l+2*outer)])ring2(outer,inner);}
module hatch2(d=0){translate([0,hatch_y])rr(hatch_w+2*d,hatch_l+2*d,max(2,hatch_r+d));}
module hatch_taper(d=0){translate([0,hatch_y,-lid_t+e])rotate([180,0,0])linear_extrude(height=funnel_depth+2*e,scale=[(hatch_w+2*d-2*funnel_depth)/(hatch_w+2*d),(hatch_l+2*d-2*funnel_depth)/(hatch_l+2*d)])rr(hatch_w+2*d,hatch_l+2*d,hatch_r+d);}
module hatch_bottom(d=0){translate([0,hatch_y])scale([(hatch_w+2*d-2*funnel_depth)/(hatch_w+2*d),(hatch_l+2*d-2*funnel_depth)/(hatch_l+2*d)])rr(hatch_w+2*d,hatch_l+2*d,hatch_r+d);}
module hatch_funnel(){difference(){union(){hatch_taper(2);translate([0,0,-lid_t-funnel_depth-collar_drop])linear_extrude(collar_drop+2*e)hatch_bottom(2);}hatch_taper();translate([0,0,-lid_t-funnel_depth-collar_drop-e])linear_extrude(collar_drop+3*e)hatch_bottom();}}
module hatch_cut(){translate([0,0,-lid_t-2*e])linear_extrude(lid_t+4*e)hatch2();}
module cover_seat(){translate([0,0,-1.8])linear_extrude(1.8+e)hatch2(2.5);}
module collar(){translate([tube_x,tube_y,-lid_t-tube_collar_h])cylinder(d=tube_collar_od,h=tube_collar_h+e);}
module collar_cut(){translate([tube_x,tube_y,-lid_t-tube_collar_h-e])rotate_extrude()polygon(concat([[0,0],[tube_bore/2+.7,0],[tube_bore/2,1]], [for(c=[5,10,15],p=[[tube_bore/2,c-1.25],[rib_id/2,c-.75],[rib_id/2,c+.75],[tube_bore/2,c+1.25]])p],[[tube_bore/2,tube_collar_h+lid_t-1],[tube_bore/2+.7,tube_collar_h+lid_t+2*e],[0,tube_collar_h+lid_t+2*e]]));}
module flange_sites(){for(x=[-48,48],y=[hood_ymin-flange_w/2,hood_ymax+flange_w/2])translate([x,y,0])children();}
module bracket_sites(){for(x=[br_x0+7,br_x1-7])translate([x,br_y+6.5,0])children();}
module boss(){translate([0,0,-10])cylinder(d=10,h=10-lid_t+e);}
module pilot(){translate([0,0,-8])cylinder(d=2.6,h=8+e);}
module lid(){difference(){union(){translate([0,0,-lid_t])linear_extrude(lid_t)rr(lid_w,lid_l,lid_r);tapered_ring(rim_clear+lip_t,rim_clear);tapered_ring(-rim_wall-rim_clear,-rim_wall-rim_clear-lip_t);hatch_funnel();collar();flange_sites()boss();bracket_sites()boss();
// underside structural ribs under mounting zone; maintain rim and collar clearance
for(x=[-48,48])translate([x-1.5,-100,-9])cube([3,102,6+e]);}
hatch_cut();cover_seat();collar_cut();flange_sites()pilot();bracket_sites()pilot();}}
// Raised removable cover: solid flat cap, short plug skirt, pull recess via side notch.
module hatch_cover(){difference(){union(){translate([0,0,-1.8])linear_extrude(hatch_cover_t)hatch2(2.2);translate([0,0,-4.8])linear_extrude(3.02)difference(){hatch2(-2.5);hatch2(-4.2);}}translate([0,hatch_y+hatch_l/2+3,-1.81])cylinder(d=13,h=hatch_cover_t+e);}}
// Bracket uses stator Z=-4 / chassis Z=33 and Y=+/-14.5 exactly.
module xhole(x,y,z,d,h){translate([x,y,z])rotate([0,90,0])cylinder(d=d,h=h);}
module bracket(){difference(){union(){translate([br_x0,br_y,0])cube([br_x1-br_x0,br_t,br_h]);translate([br_x0,br_y,0])cube([br_x1-br_x0,9,4]);for(x=[br_x0,br_x1-4])translate([x,br_y+br_t,4])rotate([90,0,90])linear_extrude(4)polygon([[0,0],[5,0],[0,18]]);}
for(z=[-4,33],y=[-14.5,14.5])translate([px(z),br_y-e,pz(y)])rotate([-90,0,0])cylinder(d=3.4,h=br_t+2*e);bracket_sites()translate([0,0,-e])cylinder(d=3.4,h=4+2*e);}}
module panel_sites(){for(y=[hood_ymin+5.5,hood_ymax-5.5],z=[7,hood_h-7])translate([0,y,z])children();}
// U-section open bottom, separate room-facing wet panel; dry face and roof integral.
module hood(){difference(){union(){difference(){translate([hood_xmin,hood_ymin,0])cube([hood_xmax-hood_xmin,hood_ymax-hood_ymin,hood_h]);translate([hood_xmin+hood_wall,hood_ymin+hood_wall,-e])cube([hood_xmax-hood_xmin,hood_ymax-hood_ymin-2*hood_wall,hood_h-roof_t+e]);}
for(y=[hood_ymin-flange_w,hood_ymax-e])translate([-59,y,0])cube([118,flange_w+e,flange_t]);
// Four short axial panel screw bosses blend into long walls.
panel_sites()xhole(hood_xmax-8,0,0,10,8+e);}
flange_sites()translate([0,0,-e])cylinder(d=3.4,h=flange_t+2*e);
panel_sites()xhole(hood_xmax-6,0,0,2.6,6+2*e);
if(display_open)translate([-51-display_w/2,-50-display_l/2,hood_h-roof_t-e])cube([display_w,display_l,roof_t+2*e]);}}
module wet_panel(){difference(){translate([hood_xmax,hood_ymin,0])cube([panel_t,hood_ymax-hood_ymin,hood_h]);panel_sites()xhole(hood_xmax-e,0,0,3.4,panel_t+2*e);for(a=[42,162,282])xhole(hood_xmax-e,oy(a),oz(a),11,panel_t+2*e);}}
module tube_path(d=tube_od){hull(){translate([barb_tip-8,tube_y,inlet_h])sphere(d=d);translate([barb_tip+tube_lead,tube_y,inlet_h])sphere(d=d);}for(a=[0:3:87])hull()for(b=[a,a+3])translate([barb_tip+tube_lead+bend_r*sin(b),tube_y,inlet_h-bend_r*(1-cos(b))])sphere(d=d);hull(){translate([tube_x,tube_y,inlet_h-bend_r])sphere(d=d);translate([tube_x,tube_y,-lid_t-tube_collar_h-15])sphere(d=d);}}
module outlet_tubes(d=tube_od){for(a=[42,162,282])xhole(barb_tip-8,oy(a),oz(a),d,hood_xmax+panel_t+25-barb_tip+8);}
// Reference only: actual axis locations, pump/servo reservations, not C02k mesh.
module core_proxy(){core_transform(){color("gray",.65)translate([44,0,-6.1])cylinder(d=33.2,h=94.1);color("steelblue")translate([0,0,-8])cylinder(d=52,h=8);color("royalblue",.6)translate([-26,-26,0])cube([89.8,58,34]);color("gray",.65)rotate([0,0,42])translate([-10,-10,56.75])cube([40,20,40.4]);color("gray",.6)translate([-27,-18,37])cube([37,50,13]);for(a=[0,42,162,282])translate([a==0?0:14*cos(a),a==0?0:14*sin(a),-18])color("steelblue")cylinder(d=7.8,h=10);}}
module model(open=false,explode=0,proxy=true){color("#c9b58e")lid();color("#8ab2c8")translate([0,0,explode*.6])hatch_cover();color("#6098ae")translate([0,0,explode*.3])bracket();if(show_reference&&proxy){core_proxy();color("#36798f")tube_path();color("#619caf")outlet_tubes();}if(!open){color("#8797a5",.88)translate([0,0,explode])hood();color("#8797a5")translate([explode,0,0])wet_panel();}}
if(pose=="lid_print")rotate([180,0,0])lid();
else if(pose=="hatch_print")translate([0,0,hatch_cover_t-1.8])rotate([180,0,0])hatch_cover();
else if(pose=="bracket_print")translate([0,0,-br_y])rotate([90,0,0])bracket();
else if(pose=="hood_print")translate([0,0,hood_h])rotate([180,0,0])hood();
else if(pose=="wet_panel_print")translate([0,0,hood_xmax+panel_t])rotate([0,90,0])wet_panel();
else if(pose=="rim_coupon")intersection(){rotate([180,0,0])lid();translate([rim_w/2-35,rim_l/2-35,-e])cube([45,45,lip_depth+lid_t+2*e]);}
else if(pose=="open")model(true);
else if(pose=="exploded")model(false,36);
else if(pose=="section")intersection(){model();translate([-100,tube_y-1,-30])cube([210,2,120]);}
else if(pose=="hood_check")intersection(){hood();bracket();}
else if(pose=="bracket_check")intersection(){lid();bracket();}
else if(pose=="hatch_check")intersection(){lid();hatch_cover();}
else if(pose=="tube_check")intersection(){tube_path();outlet_tubes();}
else model();
