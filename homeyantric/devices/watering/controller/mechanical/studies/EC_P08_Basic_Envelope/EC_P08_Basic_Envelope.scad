// EC P08 — core-first envelope, mm. REVIEW ONLY; standalone reference.
// Reservoir +X right, +Y back, +Z up. Native +x down, +z dryward.
/* [View] */
view_mode="assembly"; // [assembly,top,front,left,right,native]
show_core=true;
show_board=true;
show_lid=true;
show_limit_box=true;
show_upper_bend=false; // deferred valve route, NOT included in sizing
/* [Installation] */
core_X=-57.4;
core_Y=-22.75;
floor_x=79.5;
roof_x=-29.5;
left_y=36.6;
right_y=-49;
wall=1.5;
clearance=1;
/* [Dip tube / pump] */
R=28;
tube_od=9.525;
lead=3;
pump_x=54;
pump_y=16;
pump_shift=8;
pump_clock=0;
pump_d=33.2;
barb_len=10;
/* [Deferred valve route] */
upper_angle=222; // upward (-native x), between 162/282 degree outlets
/* [Hidden] */
$fn=64;
k=[0,0,1];
pfront=-6.1+pump_shift;
pback=88+pump_shift;
pin=[pump_x-11.88*cos(pump_clock),pump_y-11.88*sin(pump_clock),pfront-barb_len];
pout=[pump_x+6.10*cos(pump_clock),pump_y+6.10*sin(pump_clock),pfront-barb_len];
dip_z=pin[2]-lead-R;
dip_x=pin[0]+R;
front_z=floor(dip_z-tube_od/2-wall-clearance);
back_z=ceil(max(97.15,pback,93,95.7)+wall+clearance);
collar_xy=[core_X-pin[1],core_Y+dip_z];
function da(a)=[pin[0]+R*(1-cos(a)),pin[1],pin[2]-lead-R*sin(a)];
dip_pts=concat([pin],[for(a=[0:3:90])da(a)],[[floor_x+38,pin[1],dip_z]]);
d=[cos(upper_angle),sin(upper_angle),0];
function va(a)=d*R*(1-cos(a))+k*(-18-lead-R*sin(a));
upper_pts=concat([-18*k],[for(a=[0:3:90])va(a)],[va(90)+lead*d]);
module hose(ps,diam=tube_od){for(i=[0:len(ps)-2])hull()for(j=[i,i+1])translate(ps[j])sphere(d=diam,$fn=24);}
module bb(a,b){translate(a)cube(b-a);}
module rr(w,h,r){offset(r=r)square([w-2*r,h-2*r],center=true);}
module p08_install(){multmatrix([[0,-1,0,core_X],[0,0,1,core_Y],[-1,0,0,floor_x],[0,0,0,1]])children();}
module p08_core_proxy(){
 color("slategray",.6)translate([0,0,-8])cylinder(d=52,h=42);
 color("royalblue")for(a=[0,42,162,282])translate(a==0?[0,0,-18]:[14*cos(a),14*sin(a),-18])cylinder(d=7.8,h=10);
 color("gray",.6)rotate([0,0,42])bb([-10,-10,56.75],[30,10,97.15]);
 color("gray",.4)translate([0,0,34])cylinder(d=48,h=23);
}
module p08_board_proxy(){
 color("seagreen")bb([24,-33.6,23],[74.2,-32,93]);
 color("darkslategray",.4)bb([24,-32,23],[74.2,-7,93]);
 color("orange",.18)bb([24,-46.1,27.8],[74.2,-33.6,88.2]);
}
module p08_plumbing(){
 color("gray")translate([pump_x,pump_y,pfront])cylinder(d=pump_d,h=pback-pfront);
 color("silver")for(p=[pin,pout])translate(p)cylinder(d=7.8,h=barb_len);
 color("deepskyblue")hose(dip_pts);
 // Straight reference plant tubes end at proposed front panel.
 color("steelblue")for(a=[42,162,282])translate([14*cos(a),14*sin(a),front_z])cylinder(d=tube_od,h=-18-front_z);
 if(show_upper_bend)color("orchid")hose(upper_pts);
}
module p08_deck(proxy=true){
 color("tan")difference(){
  translate([0,0,-3])linear_extrude(3)rr(proxy?226:211,proxy?161:146,proxy?28:20.8);
  translate([52,0,-3.1])linear_extrude(3.2)rr(90,135,15);
  translate([collar_xy[0],collar_xy[1],-3.1])cylinder(d=10.5,h=3.2);
 }
 color("tan")translate([collar_xy[0],collar_xy[1],-23])difference(){cylinder(d=15,h=23);translate([0,0,-.1])cylinder(d=10.5,h=23.2);}
 color("sandybrown",.5)translate([52,0,0])linear_extrude(2)rr(94,139,17);
}
module p08_limit(){color("gray",.15)difference(){bb([roof_x,right_y,front_z],[floor_x,left_y,back_z]);bb([roof_x+wall,right_y+wall,front_z+wall],[floor_x+1,left_y-wall,back_z-wall]);}}
module p08_layout(){if(show_core)p08_core_proxy();if(show_board)p08_board_proxy();p08_plumbing();if(show_limit_box)p08_limit();}
assert(back_z-front_z<161);
assert(dip_x+tube_od/2<floor_x);
echo("P08 reference envelope Y X Z",back_z-front_z,left_y-right_y,floor_x-roof_x);
echo("Installed Y bounds",[core_Y+front_z,core_Y+back_z]);
echo("Dip collar XY, nominal skirt margin",collar_xy,72.6-abs(collar_xy[1])-7.5);
echo("Deferred upper bend front envelope native z",-18-lead-R-tube_od/2,"front inner wall",front_z+wall);
echo("Sensor and pressure tubes excluded; no full fit or enclosure qualification");
$vpr=view_mode=="top"?[0,0,0]:view_mode=="front"?[90,0,0]:view_mode=="left"?[90,0,270]:view_mode=="right"?[90,0,90]:[60,0,35];
if(view_mode=="native")p08_layout();else{if(show_lid)p08_deck();p08_install()p08_layout();}
