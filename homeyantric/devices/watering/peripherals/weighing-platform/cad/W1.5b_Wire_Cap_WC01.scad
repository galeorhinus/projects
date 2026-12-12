// WC01 | Optional two-socket wire cap for W1.5b | mm | CAD review
// Parent Git blob 080279efd2000851d122d8c8169a28dde98013f2
// Print top face down. Fit is provisional; no STL until owner approval.
/* [View] */
pose="print"; // [print,installed,section]
/* [Parent interface] */
pocket_w=28; pocket_l=17; pocket_depth=8;
post_pitch=12; post_flange_d=9; post_top_recess=2.5;
/* [Cap] */
cap_w=26; cap_l=15; cap_r=2.5; cap_t=1.5;
axial_clear=.1;
/* [Split sockets] */
socket_od=11; socket_id=9.4; snap_throat_d=8.6;
socket_h=2.3; chamber_h=1.3; throat_h=.45;
lead_id=9.5; split_w=.9;
pry_r=1.75;
$fn=64; e=.02;
installed_top=pocket_depth-post_top_recess+axial_clear+cap_t;
assert(cap_w<pocket_w && cap_l<pocket_l);
assert(installed_top<pocket_depth);
assert(socket_od<post_pitch && post_pitch+socket_od<cap_w && socket_od<cap_l);
assert(socket_id>post_flange_d && snap_throat_d<post_flange_d);
assert(socket_h>chamber_h+throat_h && lead_id<socket_od);
module rounded2(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y]) circle(r=r);}
// In print coordinates the sockets grow upwards from the cap's flat outer face.
module split_socket(){
 difference(){
  translate([0,0,cap_t-e]) cylinder(d=socket_od,h=socket_h+e);
  translate([0,0,cap_t]) cylinder(d=socket_id,h=chamber_h+e);
  translate([0,0,cap_t+chamber_h]) cylinder(d1=socket_id,d2=snap_throat_d,h=throat_h);
  translate([0,0,cap_t+chamber_h+throat_h]) cylinder(d1=snap_throat_d,d2=lead_id,h=socket_h-chamber_h-throat_h+e);
  // Four independent spring petals, joined only at the lid.
  translate([-socket_od/2-e,-split_w/2,cap_t]) cube([socket_od+2*e,split_w,socket_h+e]);
  translate([-split_w/2,-socket_od/2-e,cap_t]) cube([split_w,socket_od+2*e,socket_h+e]);
 }
}
module wire_cap(){union(){
 linear_extrude(height=cap_t) difference(){rounded2(cap_w,cap_l,cap_r);translate([0,cap_l/2]) circle(r=pry_r);}
 for(x=[-post_pitch/2,post_pitch/2]) translate([x,0,0]) split_socket();
}}
// Installed coordinates relative to pocket floor, +Z toward jug.
module installed_cap(){translate([0,0,installed_top]) rotate([180,0,0]) wire_cap();}
if(pose=="installed") installed_cap();
else if(pose=="section") intersection(){wire_cap();translate([-cap_w/2,-.5,-e]) cube([cap_w,1,cap_t+socket_h+2*e]);}
else wire_cap();
