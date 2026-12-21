// W2.3 | double-length modular caps and integrated HX711 lid | CAD REVIEW ONLY | mm
// Lower layer and cartridges imported unchanged from W2.1/W1.5b.
// No STL until owner approval. Physical load and snap fit unqualified.
use <Weighing_Platform_W2.1.scad>
use <Weighing_Platform_W1.5b.scad>
/* [View] */
pose="assembly"; // [assembly,open,exploded,upper_print,lower_print,cap_print,hx_cover_print,dowel_print,cartridge_print,section,cover_check,dowel_check,layer_check,rear_path_check,cable_check,bearing_check]
show_hardware=false;
/* [Reservoir / structure] */
base_w=122; base_l=178; base_r=20; side_clear=1;
lip_t=2.5; lip_h=4; bearing_w=5;
upper_h=8.5; lower_h=16; rail_w=10.5; wall=1.6; floor_t=1.6;
/* [Wire channels and standard cap] */
bay_x=48.8; end_y=77.5; bay_w=8.9; cap_l=44; cap_w=8.5; cap_t=1;
post_pitch=32; post_d=3.5; flange_d=5; post_h=4; flange_t=.8; root_flare=.5;
socket_od=7; socket_id=5.4; throat_d=4.6; lead_id=5.5;
socket_h=1.9; chamber_h=1.05; throat_h=.35; split_w=.7; axial_clear=.1;
/* [HX711 / cable] */
hx_y=72.5; hx_w=44; hx_l=22; hx_post_h=4.8;
cable_x=17; cable_z=4.0; cable_od=3.1; cable_bore=3.5; sleeve_od=4.7; sleeve_seat=5.1;
/* [Unchanged joint axes] */
dowel_x=57; dowel_y=30; dowel_d=6; dowel_clear=.2; dowel_depth=4.2;
screw_y=87; sensor_y=60; stop_x=22; stop_y=48;
$fn=48; e=.02;
W=base_w+2*(side_clear+lip_t); L=base_l+2*(side_clear+lip_t); R=base_r+side_clear+lip_t;
lid_bottom=floor_t+post_h+axial_clear; lid_top=lid_bottom+cap_t;
hx_bottom=floor_t+hx_post_h+axial_clear; hx_top=hx_bottom+cap_t;
assert(lid_top<upper_h && hx_top<upper_h && dowel_depth+(dowel_d+dowel_clear)/2<upper_h);
assert(cap_w>socket_od && bay_w>cap_w && cap_l>post_pitch+socket_od);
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
module hx_sites(){for(x=[-17,17]) translate([x,hx_y-7,0]) children();front_sites() children();}
// Narrow continuous raceway; short exposed seams at module joins and bends.
module wire2(){union(){
 // 5 mm routes between modules; only the cap locations widen to 8.9 mm.
 for(s=[-1,1]) scale([s,1]) line2([[36,-end_y],[42,-end_y],[bay_x,-66],[bay_x,66],[42,end_y],[20,end_y]],5);
 line2([[-36,-end_y],[36,-end_y]],5);
 cap_sites() rrect(cap_l+.4,bay_w,1.6);
 front_wings(.2);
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
// Cable bore along +Y, 45-degree teardrop roof, only the small cable bore crosses bearing rail.
module cable_profile(d){r=d/2;union(){circle(r=r);polygon([[-r/sqrt(2),r/sqrt(2)],[r/sqrt(2),r/sqrt(2)],[0,r*sqrt(2)]]);}}
module cable_cut(){translate([cable_x,L/2+e,cable_z]) rotate([90,0,0]) linear_extrude(height=L/2-82+2*e) cable_profile(cable_bore);}
module upper_entries(){for(s=[-1,1],t=[-1,1]) scale([s,t,1]) translate([bay_x-8,sensor_y-2,-e+floor_t]) cube([8.5,4,upper_h-floor_t+e]);}
module upper(){union(){difference(){upper_blank();
 translate([0,0,floor_t]) linear_extrude(height=upper_h-floor_t+e) wire2();
 translate([0,0,floor_t]) linear_extrude(height=upper_h-floor_t+e) hx2();
 upper_entries();cable_cut();
 joint_dowels() registration_socket();joint_screws() translate([0,0,-e]) cylinder(d=2.5,h=6.5+e);
 for(s=[-1,1],t=[-1,1]) translate([s*stop_x,t*stop_y,-e]) cylinder(d=16.5,h=upper_h+2*e);
 }
 post_sites() translate([0,0,floor_t-e]) post(post_h+e);
 hx_sites() translate([0,0,floor_t-e]) post(hx_post_h+e);
 // Board and sleeve locator ribs: provisional PCB 23.8 x 15.5, sleeve seat 5.1.
 for(x=[-14.5,11.5]) translate([x-.6,70,floor_t-e]) cube([1.2,9,1.5+e]);
 for(s=[-1,1]) translate([cable_x+s*(sleeve_seat/2+.5)-.5,71,floor_t-e]) cube([1,10,1.3+e]);
 // Positive axial sleeve shoulder; small cable only passes through it.
 difference(){translate([cable_x-3,82,floor_t-e]) cube([6,1.6,hx_bottom-floor_t-.2+e]);cable_cut();}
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
module hx_lid(){union(){translate([0,hx_y,hx_bottom]) linear_extrude(height=cap_t) union(){rrect(hx_w-.4,hx_l-.4,2.8);translate([0,-hx_y]) front_wings();}hx_sites() translate([0,0,hx_top]) rotate([180,0,0]) socket_print();}}
module all_covers(){modular_caps();hx_lid();}
module board_preview(){translate([-12.9,67.25,floor_t]) cube([23.8,15.5,4.1]);}
module cable_preview(){translate([cable_x,82,cable_z]) rotate([90,0,0]) cylinder(d=sleeve_od,h=11);translate([cable_x,L/2+8,cable_z]) rotate([90,0,0]) cylinder(d=cable_od,h=L/2+8-71);}
module assembly(open=false,explode=0){color("#9b9c9e") lower();color("seagreen") translate([0,0,-explode*.65]) carts();color("silver") translate([0,0,explode*.5]) dowels();color("#c4a67e") translate([0,0,explode]) upper();if(!open) color("steelblue") translate([0,0,explode*2]) all_covers();if(show_hardware) { %color("green") translate([0,0,explode]) board_preview(); %color("#444444") translate([0,0,explode]) cable_preview();}}
if(pose=="upper_print") upper();
else if(pose=="lower_print") rotate([180,0,0]) lower();
else if(pose=="cap_print") cap_print();
else if(pose=="hx_cover_print") translate([0,hx_y,hx_top]) rotate([180,0,0]) hx_lid();
else if(pose=="dowel_print") dowel();
else if(pose=="cartridge_print") cart_print();
else if(pose=="open") assembly(true);
else if(pose=="exploded") assembly(false,24);
else if(pose=="section") intersection(){assembly();translate([-W,-sensor_y-1,-lower_h-5]) cube([2*W,2,upper_h+lower_h+lip_h+10]);}
else if(pose=="cover_check") intersection(){upper();all_covers();}
else if(pose=="dowel_check") intersection(){upper();dowels();}
else if(pose=="layer_check") intersection(){upper();lower();}
else if(pose=="bearing_check") difference(){translate([0,0,upper_h-.1]) linear_extrude(height=.05) bearing2();upper();}
else if(pose=="cable_check") intersection(){upper();cable_preview();}
else if(pose=="rear_path_check") intersection(){upper();translate([0,0,2.2]) linear_extrude(height=1) line2([[-44,-end_y+2.8],[44,-end_y+2.8]],1);}
else assembly();
