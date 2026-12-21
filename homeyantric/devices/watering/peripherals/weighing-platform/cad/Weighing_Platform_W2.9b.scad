// W2.9b | integrated recessed USB-C bay and internal HX711 wiring | CAD REVIEW ONLY | mm
// Lower geometry derived from W2.1 with corrected perimeter; sensor, stop and joint axes retained.
// No STL until owner approval. Physical load and snap fit unqualified.
use <Weighing_Platform_W2.1.scad>
use <Weighing_Platform_W1.5b.scad>
/* [View] */
pose="assembly"; // [assembly,open,exploded,upper_print,lower_print,cap_print,hx_cover_print,dowel_print,cartridge_print,section,cover_check,dowel_check,layer_check,rear_path_check,bearing_check,sensor_slot_check,lower_slot_check,mouth_detail,usb_lid_print,usb_detail,usb_board_check,usb_cover_check,usb_pod_check,usb_feed_check,usb_sweep_check,usb_lid_board_check,usb_face_detail]
show_hardware=true;
// W2.9: provisional USB-C board, upside down on roof standoffs.
usb_x=24; usb_front=93.95; usb_board_w=21.76; usb_board_d=13; usb_pcb_t=1.6; usb_board_h=5;
usb_pitch=16.3; usb_hole_y=2.5; usb_hole_d=3.5;
usb_roof=2; usb_board_z=-4.2; usb_bottom=-12; usb_lid_t=1.8;
// Connector aperture: 0.4 mm clearance per face around nominal 9.1 x 3.4 metal shell.
usb_port_w=9.9; usb_port_h=4.2; usb_port_r=.8; usb_port_bevel=.35;
usb_port_z=usb_board_z-(usb_pcb_t+usb_board_h)/2;
usb_feed_x=19; usb_feed_y=77.5; usb_feed_w=4; usb_feed_edge=.35;
usb_feed_upper_y=61; usb_feed_lower_y=69;
// Socket-head screw revision; connector aperture stays W2.9a until R04 trial verified.
// M2.5 PCB/lid, M3 chassis joint. Flat lid bearing surface; head stays above lowest pods.
usb_pcb_pilot=2.1; usb_lid_pilot=2.1; usb_lid_hole=2.8;
joint_clear=3.4; joint_pilot=2.5; joint_head_d=6.2; joint_head_depth=3.3;
/* [Reservoir / structure] */
base_w=122; base_l=185; base_r=20; side_clear=1;
lip_t=2.5; lip_h=4; bearing_w=5;
upper_h=8.5; lower_h=16; rail_w=10.5; wall=1.6; floor_t=1.6;
/* [Wire channels and standard cap] */
bay_x=48.8; end_y=81; bay_w=9; cap_l=44; cap_w=8.5; cap_t=1.25;
post_pitch=32; post_d=3.5; flange_d=5; post_h=4; flange_t=.8; root_flare=.5;
socket_od=7; socket_id=5.5; throat_d=4.7; lead_id=5.6;
socket_h=1.9; chamber_h=1.05; throat_h=.35; split_w=.7; axial_clear=.1;
/* [HX711 / cable] */
hx_y=76; hx_w=44; hx_l=22; hx_post_h=4.8;
sensor_slot_w=1.5; sensor_slot_edge=.35; sensor_mouth_r=.75;
/* [Unchanged joint axes] */
dowel_x=57; dowel_y=30; dowel_d=6; dowel_clear=.2; dowel_depth=4.2;
screw_y=87; sensor_y=60; stop_x=22; stop_y=48; sensor_slot_y=sensor_y-.5;
$fn=48; e=.02;
W=base_w+2*(side_clear+lip_t); L=base_l+2*(side_clear+lip_t); R=base_r+side_clear+lip_t;
lid_bottom=floor_t+post_h+axial_clear; lid_top=lid_bottom+cap_t;
hx_bottom=floor_t+hx_post_h+axial_clear; hx_top=hx_bottom+cap_t;
assert(lid_top<upper_h && hx_top<upper_h && dowel_depth+(dowel_d+dowel_clear)/2<upper_h);
assert(cap_w>socket_od && bay_w>cap_w && cap_l>post_pitch+socket_od);
// W2.1 lower definitions with corrected outer perimeter; local pod and socket axes retained.
lower_drop=5; lower_rail=7; pod_wall=3.5; pod_r=5;
cart_h=10; cart_bottom_w=31.6; cart_angle=5; cart_clear=.15;
cart_front=-4.1; cart_rear=26.4; cart_end_clear=.2;
// M5 socket-cap adjustable stop: existing Ø10.2 recess fits the head laterally;
// preserve depth and nut position (stop projection/clearance requires unloaded physical check).
stop_bore=5.5; nut_af=8.3; nut_depth=4.3; stop_head_recess=3.5;
mouth=W/2-4.5; cart_top=cart_bottom_w+2*cart_h*tan(cart_angle);
rail_bottom=-lower_h+lower_drop;
module low_rr(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y]) circle(r=r);}
module outline(){low_rr(W,L,R);}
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
  translate([mouth-13,sensor_y]) low_rr(35,cart_top+2*(cart_clear+pod_wall),pod_r);
  disk([stop_x,stop_y],10);
  disk([mouth-4,sensor_y-25],4);
 }
}}}
module lower_footprint(){intersection(){outline();union(){ring(lower_rail);pod2();at_dowel() circle(r=6.5);at_screw() circle(r=6);}}}
// At the bed plane the complete web exists; deeper pods do not expand beyond it.
module lower_solid(){union(){translate([0,0,rail_bottom]) linear_extrude(height=-rail_bottom) lower_rounded_profile() lower_footprint();translate([0,0,-lower_h]) linear_extrude(height=lower_drop+e) lower_rounded_profile() offset(delta=-.05) pod2();}}
// Exact parent socket cross section (local Z referenced to lower pod bottom).
module socket_profile(c=0,z0=-e,z1=cart_h){polygon([[-cart_bottom_w/2-c-z0*tan(cart_angle),z0],[cart_bottom_w/2+c+z0*tan(cart_angle),z0],[cart_bottom_w/2+c+z1*tan(cart_angle),z1],[-cart_bottom_w/2-c-z1*tan(cart_angle),z1]]);}
module socket_prism(){translate([0,cart_rear+cart_end_clear,0]) rotate([90,0,0]) linear_extrude(height=cart_rear+cart_end_clear+5) socket_profile(cart_clear);}
// Rear wire path opens into the center; only the central rear edge of socket is relieved.
// Common rounded wire passage. Nominal width remains constant through the bulk.
// Small 45-degree edge breaks at exposed faces, not a full 3D fillet.
module sensor_slot2(x0,x1,c=0){hull(){for(x=[x0+sensor_slot_w/2,x1-sensor_slot_w/2]) translate([x,sensor_slot_y]) circle(d=sensor_slot_w+2*c);}}
module slot_chamfer(x0,x1,z,up=true){hull(){translate([0,0,z-e])linear_extrude(height=e) sensor_slot2(x0,x1,up?0:sensor_slot_edge);translate([0,0,z+sensor_slot_edge-e])linear_extrude(height=e) sensor_slot2(x0,x1,up?sensor_slot_edge:0);}}
// Localized XY fillet of convex vertical corners at the slot mouths.
module mouth_profile(x0,x1){difference(){children();for(s=[-1,1],t=[-1,1]) scale([s,t]) sensor_slot2(x0,x1);}}
module mouth_round_cut(x0,x1,m0,m1){intersection(){
 union(){for(s=[-1,1],t=[-1,1]) scale([s,t]) translate([m0,sensor_slot_y-sensor_slot_w/2-2*sensor_mouth_r]) square([m1-m0,sensor_slot_w+4*sensor_mouth_r]);}
 difference(){mouth_profile(x0,x1) children();offset(r=sensor_mouth_r) offset(delta=-sensor_mouth_r) mouth_profile(x0,x1) children();}
}}
// Construct the rounded lower profile directly in 2D, avoiding extruded sliver cutters.
module lower_round_mask(){for(s=[-1,1],t=[-1,1]) scale([s,t]) translate([10,sensor_slot_y-sensor_slot_w/2-2*sensor_mouth_r]) square([22,sensor_slot_w+4*sensor_mouth_r]);}
module lower_rounded_profile(){union(){
 difference(){mouth_profile(0,mouth-cart_rear+1.2) children();lower_round_mask();}
 intersection(){lower_round_mask();offset(r=sensor_mouth_r) offset(delta=-sensor_mouth_r) mouth_profile(0,mouth-cart_rear+1.2) children();}
}}
module lower_wire_exit(){for(s=[-1,1],t=[-1,1]) scale([s,t,1]) union(){
 translate([0,0,-lower_h-e]) linear_extrude(height=lower_h+2*e) sensor_slot2(0,mouth-cart_rear+1.2);
 slot_chamfer(0,mouth-cart_rear+1.2,-lower_h,false);
 slot_chamfer(0,mouth-cart_rear+1.2,-sensor_slot_edge,true);
 }}
module stop_cut(){at_stop(){
 translate([0,0,-e]) cylinder(d=stop_bore,h=lower_h+2*e);
 translate([0,0,-e]) cylinder(d=10.2,h=stop_head_recess+e);
 translate([0,0,stop_head_recess-e]) rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=nut_depth+e,$fn=6);
 // Bore expands toward the free underside during inverted printing; no captive roof over head recess.
}}
module dowel_socket(){rotate_extrude() polygon([[0,-e],[(dowel_d+dowel_clear)/2,-e],[(dowel_d+dowel_clear)/2,dowel_depth],[0,dowel_depth+(dowel_d+dowel_clear)/2]]);}
// Bottom-access bay. Rectangular forward compartment and narrow inboard wiring alcove.
// Outer profile rounded at exposed inboard transitions; existing outer perimeter remains exact.
module usb_cavity2(){union(){
 translate([24,87.3]) rrect(30,13.4,1);
 translate([16.5,78]) rrect(15,9,1);
 // overlap bridge between two cavities
 translate([9,80.4]) square([15,2]);
}}
module usb_outer2(){intersection(){outline();offset(r=2) usb_cavity2();}}
// Open-sided rounded slits to the center void. Board pair can be pre-soldered.
// Cut lower rear wall as well as roof so harness can be side-loaded.
module usb_feed2(y0,c=0){hull()for(y=[y0,usb_feed_y])translate([usb_feed_x,y])circle(d=usb_feed_w+2*c);}
module usb_feed_roll(y0,z,up=true){hull(){
 translate([0,0,z-e])linear_extrude(height=e)usb_feed2(y0,up?usb_feed_edge:0);
 translate([0,0,z+usb_feed_edge-e])linear_extrude(height=e)usb_feed2(y0,up?0:usb_feed_edge);
}}
module usb_feed_upper(){union(){
 translate([0,0,-e])linear_extrude(height=upper_h+2*e)usb_feed2(usb_feed_upper_y);
 usb_feed_roll(usb_feed_upper_y,0,true);
 usb_feed_roll(usb_feed_upper_y,floor_t-usb_feed_edge,false);
}}
module usb_feed_lower(){union(){
 translate([0,0,usb_bottom-e])linear_extrude(height=-usb_bottom+2*e)usb_feed2(usb_feed_lower_y);
 usb_feed_roll(usb_feed_lower_y,-usb_feed_edge,false);
 usb_feed_roll(usb_feed_lower_y,-usb_roof,true);
}}

module usb_cavity(){translate([0,0,usb_bottom-e])linear_extrude(height=-usb_roof-usb_bottom+e)usb_cavity2();}
// Close shell-shaped aperture with a shallow exterior lead-in. Port faces +Y.
module usb_port_section(y,c=0){translate([usb_x,y,usb_port_z])rotate([90,0,0])linear_extrude(height=e)rrect(usb_port_w+2*c,usb_port_h+2*c,usb_port_r+c);}
module usb_port_aperture(){union(){
 hull(){usb_port_section(93.3);usb_port_section(L/2+e);}
 hull(){usb_port_section(L/2-usb_port_bevel);usb_port_section(L/2+e,usb_port_bevel);}
}}
// Lower part of the port is open until the service cover is fitted.
// Matching sill on that cover closes the aperture without blocking PCB insertion.
module usb_port(){union(){usb_port_aperture();
 translate([usb_x-usb_port_w/2,93.7,usb_bottom-e])cube([usb_port_w,4,usb_port_z-usb_bottom+e]);}}
module usb_port_sill(){
 difference(){
  translate([usb_x-(usb_port_w-.4)/2,93.5,usb_bottom])cube([usb_port_w-.4,L/2-.1-93.5,usb_port_z-usb_bottom]);
  usb_port_aperture();
 }
}

module usb_pcb_sites(){for(x=[usb_x-usb_pitch/2,usb_x+usb_pitch/2])translate([x,usb_front-usb_hole_y,0])children();}
module usb_lid_sites(){translate([12.5,76.3,0])children();translate([36.5,85.5,0])children();}
module usb_bosses(){union(){
 usb_pcb_sites()translate([0,0,usb_board_z])cylinder(d=6.2,h=-usb_roof-usb_board_z+e);
 // left boss joins roof and rear wall; right boss joins side wall below PCB.
 translate([12.5,76.3,usb_bottom+usb_lid_t])cylinder(d=5.4,h=-usb_roof-usb_bottom-usb_lid_t+e);
 translate([36.5,85.5,usb_bottom+usb_lid_t])cylinder(d=5.4,h=-7.1-usb_bottom-usb_lid_t+e);
 translate([36.5,85.5,-7.1])cylinder(d1=5.4,d2=3,h=1.2+e);
 translate([36.5,85.5,-5.9])cylinder(d=3,h=-usb_roof+5.9+e);
}}
module usb_pilots(){
 usb_pcb_sites()translate([0,0,usb_board_z-e])cylinder(d=usb_pcb_pilot,h=3.5+e);
 usb_lid_sites()translate([0,0,usb_bottom+usb_lid_t-e])cylinder(d=usb_lid_pilot,h=4.2+e);
}
module usb_bay_blank(){translate([0,0,usb_bottom])linear_extrude(height=-usb_bottom)usb_outer2();}
module lower(){difference(){union(){difference(){union(){lower_solid();usb_bay_blank();}usb_cavity();usb_port();usb_feed_lower();}usb_bosses();}
 usb_pilots();usb_port();usb_feed_lower();at_sensor() socket_prism();lower_wire_exit();stop_cut();at_dowel() mirror([0,0,1]) dowel_socket();at_screw(){translate([0,0,rail_bottom-e]) cylinder(d=joint_clear,h=-rail_bottom+2*e);translate([0,0,rail_bottom-e]) cylinder(d=joint_head_d,h=joint_head_depth+e);}}}

module rrect(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y]) circle(r=r);}
module outer2(){rrect(W,L,R);}
module inner2(){rrect(base_w+2*side_clear,base_l+2*side_clear,base_r+side_clear);}
module ring2(t){difference(){outer2();offset(delta=-t) outer2();}}
module bearing2(){difference(){inner2();offset(delta=-(side_clear+bearing_w)) inner2();}}
module lip2(){difference(){outer2();inner2();}}
module line2(p,d){for(i=[0:len(p)-2]) hull(){translate(p[i]) circle(d=d);translate(p[i+1]) circle(d=d);}}
module joint_dowels(){for(s=[-1,1],t=[-1,1]) translate([s*dowel_x,t*dowel_y,0]) children();}
module joint_screws(){for(t=[-1,1]) translate([0,t*screw_y,0]) children();}
// Six longitudinal and two rear caps, all identical. Front wings belong to HX lid.
module cap_sites(){for(s=[-1,1],y=[-48,0,48]) translate([s*bay_x,y,0]) rotate([0,0,90]) children();
 for(x=[-24,24]) translate([x,-end_y,0]) children();}
module front_sites(){for(s=[-1,1]) translate([s*35.5,end_y,0]) children();}
// Connect the two former front caps to the HX lid at its unchanged height.
module front_wings(c=0){for(s=[-1,1]) scale([s,1]) translate([32.75,end_y]) rrect(27.5+2*c,cap_w+2*c,1.4); }
module post_sites(){cap_sites() for(x=[-post_pitch/2,post_pitch/2]) translate([x,0,0]) children();}
// W2.8: omit +X inner post and matching lid socket; keep three non-collinear latches.
module hx_sites(){translate([-17,hx_y-7,0]) children();front_sites() children();}
// Narrow continuous raceway; short exposed seams at module joins and bends.
module wire2(){union(){
 // 5 mm routes between modules; only the cap locations widen to 8.9 mm.
 for(s=[-1,1]) scale([s,1]) line2([[36,-end_y],[42,-end_y],[bay_x,-66],[bay_x,66],[42,end_y],[20,end_y]],5);
 line2([[-36,-end_y],[36,-end_y]],5);
 cap_sites() rrect(cap_l+.4,bay_w,1.6);
 front_wings(.25);
}}
module hx2(){translate([0,hx_y]) rrect(hx_w,hx_l,3);}
// Connect troughs at their bases to the structural outer ring; no upper sensor-pod bulk.
module trough_outer(){intersection(){outer2();union(){offset(delta=wall) wire2();offset(delta=wall) hx2();}}}
module upper_blank(){union(){linear_extrude(height=upper_h) ring2(rail_w);linear_extrude(height=upper_h+lip_h) lip2();
 linear_extrude(height=lid_top) trough_outer();linear_extrude(height=hx_top) offset(delta=wall) hx2();
 joint_dowels() cylinder(r=6.5,h=upper_h);joint_screws() cylinder(r=5.5,h=upper_h);
}}
module post(h=post_h){rotate_extrude($fn=24) polygon([[0,0],[post_d/2+root_flare,0],[post_d/2,root_flare],[post_d/2,h-flange_t-(flange_d-post_d)/2],[flange_d/2,h-flange_t],[flange_d/2,h],[0,h]]);}
module registration_socket(){rotate_extrude() polygon([[0,-e],[(dowel_d+dowel_clear)/2,-e],[(dowel_d+dowel_clear)/2,dowel_depth],[0,dowel_depth+(dowel_d+dowel_clear)/2]]);}
// Through floor AND open toward central void; aligned with lower slots.
module upper_entries(){for(s=[-1,1],t=[-1,1]) scale([s,t,1]) union(){
 translate([0,0,-e]) linear_extrude(height=upper_h+2*e) sensor_slot2(20,bay_x+.5);
 slot_chamfer(20,bay_x+.5,0,false);
 slot_chamfer(20,bay_x+.5,floor_t-sensor_slot_edge,true);
 slot_chamfer(20,bay_x+.5,upper_h-sensor_slot_edge,true);
 }}
module upper_mouth_round(){
 translate([0,0,-e]) linear_extrude(height=floor_t+e) mouth_round_cut(20,bay_x+.5,40,46) trough_outer();
 translate([0,0,floor_t]) linear_extrude(height=lid_top-floor_t+e) mouth_round_cut(20,bay_x+.5,40,46) difference(){trough_outer();wire2();}
}
module upper(){union(){difference(){upper_blank();
 translate([0,0,floor_t]) linear_extrude(height=upper_h-floor_t+e) wire2();
 translate([0,0,floor_t]) linear_extrude(height=upper_h-floor_t+e) hx2();
 upper_entries();upper_mouth_round();usb_feed_upper();
 joint_dowels() registration_socket();joint_screws() translate([0,0,-e]) cylinder(d=joint_pilot,h=6.5+e);
 for(s=[-1,1],t=[-1,1]) translate([s*stop_x,t*stop_y,-e]) cylinder(d=16.5,h=upper_h+2*e);
 }
 post_sites() translate([0,0,floor_t-e]) post(post_h+e);
 hx_sites() translate([0,0,floor_t-e]) post(hx_post_h+e);
 // Board locator ribs: provisional PCB 23.8 x 15.5.
 for(x=[-14.5,11.5]) translate([x-.6,hx_y-2.5,floor_t-e]) cube([1.2,9,1.5+e]);
 // W2.9: cable saddle omitted; internal passage only.
}}
// Miniature WC01-style split socket; flat cap face on bed, petals grow upward.
module socket_print(){let($fn=32) difference(){translate([0,0,cap_t-e]) cylinder(d=socket_od,h=socket_h+e);
 translate([0,0,cap_t]) cylinder(d=socket_id,h=chamber_h+e);
 translate([0,0,cap_t+chamber_h]) cylinder(d1=socket_id,d2=throat_d,h=throat_h+e);
 translate([0,0,cap_t+chamber_h+throat_h]) cylinder(d1=throat_d,d2=lead_id,h=socket_h-chamber_h-throat_h+e);
 for(a=[0,90]) rotate([0,0,a]) translate([-socket_od/2-e,-split_w/2,cap_t]) cube([socket_od+2*e,split_w,socket_h+e]);}}
module cap_print(){union(){linear_extrude(height=cap_t) rrect(cap_l,cap_w,1.4);for(x=[-post_pitch/2,post_pitch/2]) translate([x,0,0]) socket_print();}}
module cap_installed(){translate([0,0,lid_top]) rotate([180,0,0]) cap_print();}
module modular_caps(){cap_sites() cap_installed();}
module hx_lid(){union(){translate([0,hx_y,hx_bottom]) linear_extrude(height=cap_t) union(){rrect(hx_w-.5,hx_l-.5,2.75);translate([0,-hx_y]) front_wings();}hx_sites() translate([0,0,hx_top]) rotate([180,0,0]) socket_print();}}
module all_covers(){modular_caps();hx_lid();}
module board_preview(){translate([-12.9,hx_y-5.25,floor_t]) cube([23.8,15.5,4.1]);}
module usb_board_preview(){union(){
 difference(){translate([usb_x-usb_board_w/2,usb_front-usb_board_d,usb_board_z-usb_pcb_t])cube([usb_board_w,usb_board_d,usb_pcb_t]);
 usb_pcb_sites()translate([0,0,usb_board_z-usb_pcb_t-e])cylinder(d=usb_hole_d,h=usb_pcb_t+2*e);}
 translate([usb_x-9.1/2,usb_front+1-8,usb_board_z-usb_board_h])cube([9.1,8,usb_board_h-usb_pcb_t]);
}}
module usb_lid(){difference(){
 union(){translate([0,0,usb_bottom])linear_extrude(height=usb_lid_t)offset(delta=-.2)usb_cavity2();usb_port_sill();}
 usb_lid_sites()translate([0,0,usb_bottom-e])cylinder(d=usb_lid_hole,h=usb_lid_t+2*e);
}}
module usb_lid_print(){translate([0,0,-usb_bottom])usb_lid();}
module assembly(open=false,explode=0){color("#9b9c9e") lower();color("seagreen") translate([0,0,-explode*.65]) carts();color("silver") translate([0,0,explode*.5]) dowels();color("#c4a67e") translate([0,0,explode]) upper();if(!open) {color("steelblue") translate([0,0,explode*2]) all_covers(); color("steelblue") translate([0,0,-explode]) usb_lid();}if(show_hardware) { %color("green") translate([0,0,explode]) board_preview(); %color("red") usb_board_preview();}}
if(pose=="upper_print") upper();
else if(pose=="lower_print") rotate([180,0,0]) lower();
else if(pose=="usb_lid_print") usb_lid_print();
else if(pose=="usb_board_check") intersection(){lower();usb_board_preview();}
else if(pose=="usb_cover_check") intersection(){lower();usb_lid();}
else if(pose=="usb_pod_check") intersection(){union(){usb_cavity();usb_feed_lower();}translate([0,0,-lower_h])linear_extrude(height=lower_h)pod2();}
else if(pose=="usb_feed_check") union(){intersection(){lower();usb_feed_lower();}intersection(){upper();usb_feed_upper();}}
else if(pose=="usb_lid_board_check") intersection(){usb_lid();usb_board_preview();}
else if(pose=="usb_sweep_check") intersection(){lower();hull(){translate([usb_x-9.1/2,usb_front,usb_board_z-usb_board_h])cube([9.1,1,usb_board_h-usb_pcb_t]);translate([usb_x-9.1/2,usb_front,usb_bottom-3])cube([9.1,1,usb_board_h-usb_pcb_t]);}}
else if(pose=="usb_face_detail") {color("#9b9c9e") intersection(){lower();translate([5,70,-17])cube([40,26,17]);}color("red")usb_board_preview();color("#9b9c9e")usb_lid();}
else if(pose=="usb_detail") {color("#9b9c9e") intersection(){lower();translate([5,70,-17])cube([40,26,17]);}color("red")usb_board_preview();color("steelblue",.45)usb_lid();}
else if(pose=="cap_print") cap_print();
else if(pose=="hx_cover_print") translate([0,hx_y,hx_top]) rotate([180,0,0]) hx_lid();
else if(pose=="dowel_print") dowel();
else if(pose=="cartridge_print") cart_print();
else if(pose=="open") assembly(true);
else if(pose=="exploded") assembly(false,24);
else if(pose=="mouth_detail") {color("#c4a67e") intersection(){upper();translate([36,55,-1])cube([17,10,16]);} color("#9b9c9e") intersection(){lower();translate([12,55,-17])cube([39,10,17]);}}
else if(pose=="section") intersection(){assembly();translate([-W,-sensor_y-1,-lower_h-5]) cube([2*W,2,upper_h+lower_h+lip_h+10]);}
else if(pose=="cover_check") intersection(){upper();all_covers();}
else if(pose=="dowel_check") intersection(){upper();dowels();}
else if(pose=="layer_check") intersection(){upper();lower();}
else if(pose=="bearing_check") difference(){translate([0,0,upper_h-.1]) linear_extrude(height=.05) bearing2();upper();}
else if(pose=="sensor_slot_check") intersection(){upper();upper_entries();}
else if(pose=="lower_slot_check") intersection(){lower();lower_wire_exit();}
else if(pose=="rear_path_check") intersection(){upper();translate([0,0,2.2]) linear_extrude(height=1) line2([[-44,-end_y+2.8],[44,-end_y+2.8]],1);}
else assembly();

