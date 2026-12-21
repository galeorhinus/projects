// W2.1 | four-sided wiring, two-layer weighing platform | CAD REVIEW ONLY | mm
// Parent cartridge source: W1.5b Git blob 080279efd2000851d122d8c8169a28dde98013f2
// No STL until approval. Empty-reservoir fit and load qualification pending.
use <Weighing_Platform_W1.5b.scad>
/* [View] */
pose="assembly"; // [assembly,open,exploded,upper_print,lower_print,wire_cover_print,wire_cover_print_left,hx_cover_print,rear_cover_print,dowel_print,cartridge_print,section,cartridge_check,cover_check,dowel_check,layer_check,bearing_check,rear_path_check,cover_pair_check,rear_bearing_check]
show_reservoir=false;
/* [Reservoir provisional photo dimensions] */
base_w=122; base_l=178; base_r=20; side_clear=1;
lip_t=2.5; lip_h=4; bearing_w=5; bearing_inset=0;
/* [Layers] */
upper_h=12; lower_h=16; lower_drop=5; lower_rail=7; upper_rail=10;
sensor_y=60; pod_wall=3.5; pod_r=5;
/* [Unchanged W1.5b socket] */
cart_h=10; cart_bottom_w=31.6; cart_angle=5; cart_clear=.15;
cart_front=-4.1; cart_rear=26.4; cart_end_clear=.2;
/* [Wiring] */
bay_x=43; bay_w=16; bay_floor=3; lid_t=1.6; lid_recess=1.5;
cover_clear=.20; ledge=1.5; slack_w=21; slack_l=35;
clip_y=[-43,35]; clip_l=5; clip_t=1.1; clip_h=3.4; barb=.45;
/* [Registration and stops] */
dowel_d=6; dowel_l=8; dowel_clear=.20; dowel_depth=4.2;
dowel_x=57; dowel_y=30; screw_y=87;
stop_x=22; stop_y=48; stop_bore=5.5; nut_af=8.3; nut_depth=4.3;
stop_head_recess=3.5;
$fn=48; e=.02;
W=base_w+2*(side_clear+lip_t); L=base_l+2*(side_clear+lip_t); R=base_r+side_clear+lip_t;
mouth=W/2-4.5; cart_top=cart_bottom_w+2*cart_h*tan(cart_angle);
lid_top=upper_h-lid_recess; lid_bottom=lid_top-lid_t;
rail_bottom=-lower_h+lower_drop;
assert(bearing_inset>=0 && bearing_w>0 && bay_floor<lid_bottom);
assert(lower_h>cart_h+dowel_depth && dowel_depth*2>dowel_l);
module rr(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y]) circle(r=r);}
module outline(){rr(W,L,R);}
module ring(t){difference(){outline();offset(delta=-t) outline();}}
module disk(p,r){translate(p) circle(r=r);}
module path(p,d){for(i=[0:len(p)-2]) hull(){disk(p[i],d/2);disk(p[i+1],d/2);}}
module at_sensor(){for(s=[-1,1],t=[-1,1]) translate([s*mouth,t*sensor_y,-lower_h]) rotate([0,0,s*90]) children();}
module at_dowel(){for(s=[-1,1],t=[-1,1]) translate([s*dowel_x,t*dowel_y,0]) children();}
module at_stop(){for(s=[-1,1],t=[-1,1]) translate([s*stop_x,t*stop_y,-lower_h]) children();}
module at_screw(){for(t=[-1,1]) translate([0,t*screw_y,0]) children();}
// Lower solid: narrow perimeter web, broad local pods, reinforced stop junctions.
module pod2(){intersection(){outline();union(){
 for(s=[-1,1],t=[-1,1]) scale([s,t]) hull(){
  translate([mouth-13,sensor_y]) rr(35,cart_top+2*(cart_clear+pod_wall),pod_r);
  disk([stop_x,stop_y],10);
  disk([mouth-4,sensor_y-25],4);
 }
}}}
module lower_footprint(){intersection(){outline();union(){ring(lower_rail);pod2();at_dowel() circle(r=6.5);at_screw() circle(r=6);}}}
// At the bed plane the complete web exists; deeper pods do not expand beyond it.
module lower_solid(){union(){translate([0,0,rail_bottom]) linear_extrude(height=-rail_bottom) lower_footprint();translate([0,0,-lower_h]) linear_extrude(height=lower_drop+e) offset(delta=-.05) pod2();}}
// Exact parent socket cross section (local Z referenced to lower pod bottom).
module socket_profile(c=0,z0=-e,z1=cart_h){polygon([[-cart_bottom_w/2-c-z0*tan(cart_angle),z0],[cart_bottom_w/2+c+z0*tan(cart_angle),z0],[cart_bottom_w/2+c+z1*tan(cart_angle),z1],[-cart_bottom_w/2-c-z1*tan(cart_angle),z1]]);}
module socket_prism(){translate([0,cart_rear+cart_end_clear,0]) rotate([90,0,0]) linear_extrude(height=cart_rear+cart_end_clear+5) socket_profile(cart_clear);}
// Rear wire path opens into the center; only the central rear edge of socket is relieved.
module lower_wire_exit(){for(s=[-1,1],t=[-1,1]) scale([s,t,1]) translate([mouth-cart_rear-4,sensor_y-2.5,-lower_h-e]) cube([5.2,5,lower_h+2*e]);}
module stop_cut(){at_stop(){
 translate([0,0,-e]) cylinder(d=stop_bore,h=lower_h+2*e);
 translate([0,0,-e]) cylinder(d=10.2,h=stop_head_recess+e);
 translate([0,0,stop_head_recess-e]) rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=nut_depth+e,$fn=6);
 // Bore expands toward the free underside during inverted printing; no captive roof over head recess.
}}
module dowel_socket(){rotate_extrude() polygon([[0,-e],[(dowel_d+dowel_clear)/2,-e],[(dowel_d+dowel_clear)/2,dowel_depth],[0,dowel_depth+(dowel_d+dowel_clear)/2]]);}
module lower(){difference(){lower_solid();at_sensor() socket_prism();lower_wire_exit();stop_cut();at_dowel() mirror([0,0,1]) dowel_socket();at_screw(){translate([0,0,rail_bottom-e]) cylinder(d=3.4,h=-rail_bottom+2*e);translate([0,0,rail_bottom-e]) cylinder(d=6.2,h=3+e);}}}
// Upper bays are top-open, with inward-facing wire entry reliefs. L-shaped mirrored covers.
module bay2(){union(){path([[24,-73],[37,-73],[bay_x,-67],[bay_x,64],[37,73],[24,73]],bay_w);translate([bay_x,-14]) rr(slack_w,slack_l,4);}}
module hx2(){translate([0,73]) rr(44,22,3);}
// Rear crossbay mirrors the HX bay envelope, but is reserved for the S3-S4 splice.
module rear2(){translate([0,-73]) rr(44,22,3);}
module upper_pod2(){intersection(){outline();union(){for(s=[-1,1],t=[-1,1]) scale([s,t]) hull(){translate([mouth-13,sensor_y]) rr(35,cart_top+2*(cart_clear+pod_wall),pod_r);disk([mouth-4,sensor_y-25],4);}}}}
module upper_footprint(){intersection(){outline();union(){ring(upper_rail);upper_pod2();for(s=[-1,1]) scale([s,1]) offset(delta=3) bay2();offset(delta=3) hx2();offset(delta=3) rear2();at_dowel() circle(r=6.5);at_screw() circle(r=6);}}}
module bearing2(){difference(){rr(base_w+2*side_clear,base_l+2*side_clear,base_r+side_clear);offset(delta=-(side_clear+bearing_inset+bearing_w)) rr(base_w+2*side_clear,base_l+2*side_clear,base_r+side_clear);}}
module lip2(){difference(){outline();rr(base_w+2*side_clear,base_l+2*side_clear,base_r+side_clear);}}
// Solid underside, top bearing rail only at full height; all interior surfaces below it.
module upper_solid(){union(){linear_extrude(height=lid_top) upper_footprint();linear_extrude(height=upper_h) bearing2();linear_extrude(height=upper_h+lip_h) lip2();}}
// Each wall clip uses a tiny tapered recess, not a full-length overhang.
module clip_at(){for(y=clip_y,s=[-1,1]) translate([bay_x,y,0]) scale([s,1,1]) children();}
function inner_x()=bay_w/2-ledge;
module clip_notch(){clip_at() hull(){translate([inner_x()-.15,-clip_l/2-.25,lid_bottom-clip_h+.15]) cube([barb+.25,clip_l+.5,e]);translate([inner_x()-.15,-clip_l/2-.25,lid_bottom-clip_h+1.05]) cube([barb+.25,clip_l+.5,e]);translate([inner_x()-.15,-clip_l/2-.25,lid_bottom-clip_h+1.85]) cube([.17,clip_l+.5,e]);}}
module bay_cut(){union(){translate([0,0,lid_bottom]) linear_extrude(height=upper_h-lid_bottom+e) bay2();translate([0,0,bay_floor]) linear_extrude(height=lid_bottom-bay_floor+e) offset(delta=-ledge) bay2();clip_notch();
 // Pry access from the inner edge, away from clips and winding posts.
 translate([bay_x-bay_w/2-2,14,lid_bottom-1]) cylinder(d=5,h=upper_h-lid_bottom+1+e);}}
// Straight posts (no mushroom required beneath full-length cover), printed from bay floor.
module posts(){for(y=[-20,-8]) translate([bay_x,y,bay_floor-e]) cylinder(d=7,h=4.8);}
module upper_wire_entries(){for(s=[-1,1],t=[-1,1]) scale([s,t,1]) translate([mouth-cart_rear-5,sensor_y-2.5,-e]) cube([bay_x-(mouth-cart_rear-5)+1,5,lid_bottom+e]);}
module upper(){union(){difference(){upper_solid();for(s=[-1,1]) scale([s,1]) bay_cut();
 translate([0,0,lid_bottom]) linear_extrude(height=upper_h-lid_bottom+e) hx2();
 translate([0,0,bay_floor]) linear_extrude(height=lid_bottom-bay_floor+e) offset(delta=-ledge) hx2();
 // Connect the bay cavities under cover seams; cable exits toward central opening.
 translate([-26,70,bay_floor]) cube([52,6,lid_bottom-bay_floor+e]);
 // Rear ring path: top-accessible junction bay and continuous sub-lid crossover.
 translate([0,0,lid_bottom]) linear_extrude(height=upper_h-lid_bottom+e) rear2();
 translate([0,0,bay_floor]) linear_extrude(height=lid_bottom-bay_floor+e) offset(delta=-ledge) rear2();
 mirror([0,1,0]) translate([-26,70,bay_floor]) cube([52,6,lid_bottom-bay_floor+e]);
 translate([-2.5,57,bay_floor]) cube([5,9,lid_bottom-bay_floor+e]);
 upper_wire_entries();
 // Leave the stop axis and wrench envelope open toward center.
 for(s=[-1,1],t=[-1,1]) scale([s,t,1]) translate([stop_x,stop_y,-e]) cylinder(d=16.5,h=upper_h+2*e);
 at_dowel() dowel_socket();
 at_screw() translate([0,0,-e]) cylinder(d=2.5,h=6.5+e);
 }for(s=[-1,1]) scale([s,1]) posts();
 // Provisional PCB lateral locator ribs; no board hole pattern assumed.
 for(s=[-1,1]) translate([s*13.4-.7,67,bay_floor-e]) cube([1.4,12,1.5+e]);}}
// Cover shapes terminate short of HX711 cover (nominal gap), all outside the bearing band.
module cover2(){difference(){offset(delta=-cover_clear) bay2();translate([-100,65]) square([122.25,30]);mirror([0,1]) translate([-100,65]) square([122.25,30]);}}
module clip_shape(){// planar spring finger, chamfered insertion tip
 x=inner_x()-cover_clear; z=lid_bottom;
 translate([0,clip_l/2,0]) rotate([90,0,0]) linear_extrude(height=clip_l) polygon([[x-clip_t,z+e],[x,z+e],[x,z-clip_h+1.65],[x+barb+cover_clear,z-clip_h+1.05],[x+barb+cover_clear,z-clip_h+.65],[x-.2,z-clip_h],[x-clip_t,z-clip_h]]);
}
module wire_cover(){union(){translate([0,0,lid_bottom]) linear_extrude(height=lid_t) cover2();clip_at() clip_shape();}}
// HX lid: same snap principle, two axial tabs. Local x axis of clip is across Y.
module hx_clip_at(){for(s=[-1,1]) translate([0,73,0]) rotate([0,0,s*90]) translate([11-ledge-inner_x(),0,0]) children();}
module hx_lid(){union(){translate([0,0,lid_bottom]) linear_extrude(height=lid_t) offset(delta=-cover_clear) hx2();hx_clip_at() clip_shape();}}
// HX notch cuts added separately (avoid duplicate geometry in main body).
module hx_notch(){hx_clip_at() hull(){translate([inner_x()-.15,-clip_l/2-.25,lid_bottom-clip_h+.15]) cube([barb+.25,clip_l+.5,e]);translate([inner_x()-.15,-clip_l/2-.25,lid_bottom-clip_h+1.05]) cube([barb+.25,clip_l+.5,e]);translate([inner_x()-.15,-clip_l/2-.25,lid_bottom-clip_h+1.85]) cube([.17,clip_l+.5,e]);}}
// Same snap geometry as the HX cover, mirrored; rear bay has no PCB ribs.
module rear_lid(){mirror([0,1,0]) hx_lid();}
module upper_final(){difference(){upper();hx_notch();mirror([0,1,0]) hx_notch();
 // Inner-edge pry notch; does not cut the bearing rail or outer lip.
 translate([10,-60,lid_bottom-1]) cylinder(d=5,h=upper_h-lid_bottom+1+e);
}}
module covers(){for(s=[-1,1]) scale([s,1]) wire_cover();hx_lid();rear_lid();}
module dowel(){union(){cylinder(d1=dowel_d-.6,d2=dowel_d,h=.3);translate([0,0,.3]) cylinder(d=dowel_d,h=dowel_l-.6);translate([0,0,dowel_l-.3]) cylinder(d1=dowel_d,d2=dowel_d-.6,h=.3);}}
module dowels(){at_dowel() translate([0,0,-dowel_l/2]) dowel();}
module carts(){at_sensor() cartridge();}
module reservoir_preview(){translate([0,0,upper_h]) linear_extrude(height=25,scale=1.04) difference(){rr(base_w,base_l,base_r);offset(delta=-1.5) rr(base_w,base_l,base_r);}}
module assembly(open=false,explode=0){color("#c4a67e") translate([0,0,explode]) upper_final();color("#9b9c9e") lower();color("seagreen") carts();color("silver") dowels();if(!open) color("steelblue") translate([0,0,explode*2]) covers();if(show_reservoir) %reservoir_preview();}
if(pose=="upper_print") upper_final();
else if(pose=="lower_print") rotate([180,0,0]) lower();
else if(pose=="wire_cover_print") translate([-bay_x,0,lid_top]) rotate([180,0,0]) wire_cover();
else if(pose=="wire_cover_print_left") mirror([1,0,0]) translate([-bay_x,0,lid_top]) rotate([180,0,0]) wire_cover();
else if(pose=="hx_cover_print") translate([0,73,lid_top]) rotate([180,0,0]) hx_lid();
else if(pose=="rear_cover_print") translate([0,-73,lid_top]) rotate([180,0,0]) rear_lid();
else if(pose=="dowel_print") dowel();
else if(pose=="cartridge_print") cart_print();
else if(pose=="open") assembly(true);
else if(pose=="exploded") assembly(false,22);
else if(pose=="section") intersection(){assembly();translate([-W,-sensor_y-1,-lower_h-5]) cube([2*W,2,upper_h+lower_h+lip_h+10]);}
else if(pose=="cartridge_check") intersection(){lower();carts();}
else if(pose=="cover_check") intersection(){upper_final();covers();}
else if(pose=="dowel_check") intersection(){union(){upper_final();lower();}dowels();}
else if(pose=="layer_check") intersection(){upper_final();lower();}
else if(pose=="bearing_check") intersection(){covers();translate([0,0,upper_h-e]) linear_extrude(height=2*e) bearing2();}
// A 3 mm-wide, 2 mm-tall nominal routing corridor, at z=4..6, checks solid obstruction.
else if(pose=="rear_path_check") intersection(){upper_final();translate([0,0,4]) linear_extrude(height=2) path([[-bay_x,-60],[-bay_x,-67],[-37,-73],[-24,-73],[24,-73],[37,-73],[bay_x,-67],[bay_x,-60]],3);}
else if(pose=="cover_pair_check") intersection(){rear_lid();union(){for(s=[-1,1]) scale([s,1]) wire_cover();hx_lid();}}
else if(pose=="rear_bearing_check") difference(){translate([0,0,upper_h-.1]) linear_extrude(height=.05) bearing2();upper_final();}
else assembly();
