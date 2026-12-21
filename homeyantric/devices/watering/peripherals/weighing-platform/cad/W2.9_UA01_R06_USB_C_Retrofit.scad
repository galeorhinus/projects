// W2.9 UA01 R06 | stepped recessed USB-C retrofit fit trial | mm
// Print trial: 3 mm front wall; 2 mm overmold recess; 1 mm close-fit throat.
// W2.7/W2.8 +Y screw at (0,87), underside Z=-11, counterbore D6.2 x3.
// local origin = joining screw axis, print bottom Z0. Installed translate([0,87,-15.5]).
// Open top tray; no electrical pinout, do not power during fit test.
pose="assembly"; // [tray,lid,plate,assembly,section,board_check,lid_check,plug_check,insertion_check,lid_board_check]
show_board=true;
// R3.5 exposed front vertical corners; 0.8 mm x 45 degree exterior horizontal chamfers.
// Rear brace, mounting strap and internal fittings remain R01 geometry.
corner_r=3.5; edge_chamfer=.8;
$fn=48; e=.02;
pcb_w=21.76; pcb_d=13; pcb_t=1.6; pcb_h=5;
hole_pitch=16.3; hole_offset=2.5; hole_d=3.5;
pcb_x=17; pcb_z=4.7;
body_w=34; body_y=9.25; body_end=32.25; wall=2;
floor_t=2.5; wall_top=11.5; lid_t=1.8;
mount_t=4.5; mount_d=3.4; head_d=6.2; head_h=3.3;
loc_d=5.95; loc_h=2.7;
/* [USB-C stepped opening] */
front_wall=3;
inset_depth=2;
shell_w=8.95; shell_h=3.1; shell_r=1.55; // measured W/H; nominal capsule radius
shell_projection=1; // nominal board-edge to metal face; measure actual
fit_per_side=.15;
plug_w=15; plug_h=8; plug_r=2; // provisional plastic overmold envelope
mouth_chamfer=.25;
wire_w=10;
pcb_front=body_end-inset_depth-shell_projection;
port_z=pcb_z+pcb_t+shell_h/2;
assert(front_wall>inset_depth && inset_depth>mouth_chamfer);
assert(pcb_front<=body_end-front_wall+e, "PCB edge must clear inner wall; adjust shell projection or wall thickness");
// Profile in X/Z; extrusion runs toward -Y.
module rr(w,h,r) { hull() for(x=[-w/2+r,w/2-r], z=[-h/2+r,h/2-r]) translate([x,z]) circle(r=r); }
module port_prism(w,h,r,y0,y1) {
 translate([pcb_x,y1,port_z]) rotate([90,0,0])
 linear_extrude(height=y1-y0) rr(w,h,r);
}
module port_cut(){
 // small rounded through throat at recessed plane
 port_prism(shell_w+2*fit_per_side,shell_h+2*fit_per_side,shell_r+fit_per_side,
 body_end-front_wall-e,body_end-inset_depth+e);
 // larger plastic overmold pocket; mating face at body_end-inset_depth
 port_prism(plug_w,plug_h,plug_r,body_end-inset_depth,body_end+e);
 // optional entry bevel, not a taper at the connector plane
 if(mouth_chamfer>0) hull(){
 port_prism(plug_w,plug_h,plug_r,body_end-mouth_chamfer-e,body_end-mouth_chamfer);
 port_prism(plug_w+2*mouth_chamfer,plug_h+2*mouth_chamfer,plug_r+mouth_chamfer,body_end,body_end+e);
 }
}
module plug_preview(){port_prism(plug_w-.4,plug_h-.4,plug_r-.2,body_end-inset_depth,body_end+6);}
// PCB retains M2.5 socket-head screws and M3 chassis joining screw.
// Screw-free lid: two integrated tapered pins on original lid sites.
/* [Lid friction fit] */
lid_pin_d=3.5;       // nominal line-to-line shaft fit; tune after print
lid_socket_d=3.5;
lid_pin_h=2.5;
lid_pin_root_h=.4;   // 45-degree strengthening flare at lid underside
lid_pin_root_d=4.3;
lid_pin_tip_h=.4;
lid_pin_tip_d=2.9;
lid_socket_h=3;
lid_socket_mouth_h=.45;
lid_socket_mouth_d=4.4; // 0.05 radial clearance at root
pcb_pilot=2.1;
assert(lid_pin_h>lid_pin_root_h+lid_pin_tip_h && lid_socket_h>lid_pin_h);
assert(lid_socket_d<=5.4-1.8 && lid_socket_mouth_d<=5.4-1);
module lid_pins(){
 lid_sites() {
  // Tip lead-in and short straight retention land.
  translate([0,0,wall_top-lid_pin_h]) cylinder(d1=lid_pin_tip_d,d2=lid_pin_d,h=lid_pin_tip_h+e);
  translate([0,0,wall_top-lid_pin_h+lid_pin_tip_h]) cylinder(d=lid_pin_d,h=lid_pin_h-lid_pin_tip_h-lid_pin_root_h+e);
  // Flared root joins the whole underside, reducing stress at layer junction.
  translate([0,0,wall_top-lid_pin_root_h]) cylinder(d1=lid_pin_d,d2=lid_pin_root_d,h=lid_pin_root_h);
  translate([0,0,wall_top-e]) cylinder(d=lid_pin_root_d,h=2*e);
 }
}
module lid_sockets(){
 lid_sites(){
  translate([0,0,wall_top-lid_socket_h])cylinder(d=lid_socket_d,h=lid_socket_h+e);
  translate([0,0,wall_top-lid_socket_mouth_h])cylinder(d1=lid_socket_d,d2=lid_socket_mouth_d,h=lid_socket_mouth_h);
  translate([0,0,wall_top-e])cylinder(d=lid_socket_mouth_d,h=2*e);
 }
}
module box(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module pcb_sites(){for(x=[pcb_x-hole_pitch/2,pcb_x+hole_pitch/2])translate([x,pcb_front-hole_offset,0])children();}
module lid_sites(){for(x=[pcb_x-14.3,pcb_x+14.3])translate([x,22.5,0])children();}
module tongue(){linear_extrude(height=mount_t)hull(){circle(r=6);translate([-12,8])square([46,3]);}}
module tray_blank(){union(){
 tongue();
 translate([0,0,mount_t-e])cylinder(d=loc_d,h=loc_h+e);
 box(0,body_w,body_y,body_end,0,floor_t);
 // anti-rotation contact shelf/wall both sides of central screw
 box(-12,body_w,body_y,body_y+wall,0,wall_top);
 box(0,wall,body_y,body_end,0,wall_top);
 box(body_w-wall,body_w,body_y,body_end,0,wall_top);
 box(0,body_w,body_end-front_wall,body_end,0,wall_top);
 pcb_sites()translate([0,0,floor_t-e])cylinder(d=6.2,h=pcb_z-floor_t+e);
 // sparse side locators, 22.2 clear width
 for(x=[pcb_x-11.1-1.2,pcb_x+11.1])box(x,x+1.2,19,23,floor_t-e,pcb_z+1);
 lid_sites()translate([0,0,floor_t-e])cylinder(d=5.4,h=wall_top-floor_t+e);
}}
// Rounded front corners, square rear edge to match the chassis brace.
module body_profile(){
 union(){
  translate([0,body_y])square([body_w,body_end-body_y-corner_r]);
  hull()for(x=[corner_r,body_w-corner_r])translate([x,body_end-corner_r])circle(r=corner_r);
 }
}
// Straight 45-degree edge break, limited to the exterior profile.
// Bottom section goes from 0.8 inset to full profile over 0.8 rise.
// Reverse for upper exterior of lid, retaining its full mating face.
module chamfer_slab(z0,reverse=false){
 hull(){
  translate([0,0,reverse?z0+edge_chamfer-e:z0])
   linear_extrude(height=e)offset(delta=-edge_chamfer)body_profile();
  translate([0,0,reverse?z0:z0+edge_chamfer-e])
   linear_extrude(height=e)body_profile();
 }
}
module body_mask(){
 union(){
  // Preserve all hardware and flat rear chassis-mating area.
  box(-30,body_w+10,-20,body_y+wall,0,wall_top+loc_h+mount_t);
  chamfer_slab(0);
  translate([0,0,edge_chamfer-e])linear_extrude(height=wall_top-edge_chamfer+e)body_profile();
 }
}
module tray(){difference(){
 intersection(){tray_blank();body_mask();}
 translate([0,0,-e])cylinder(d=mount_d,h=mount_t+loc_h+2*e);
 translate([0,0,-e])cylinder(d=head_d,h=head_h+e);
 pcb_sites()translate([0,0,pcb_z-3.5])cylinder(d=pcb_pilot,h=3.5+e);
 lid_sockets();
 port_cut();
 box(pcb_x-wire_w/2,pcb_x+wire_w/2,body_y-e,body_y+wall+e,6,wall_top+e);
}}
module lid_installed(){difference(){
 union(){
  translate([0,0,wall_top])linear_extrude(height=lid_t-edge_chamfer+e)body_profile();
  chamfer_slab(wall_top+lid_t-edge_chamfer,true);
  lid_pins();
 }
 port_cut(); // pocket continues across the tray/lid seam
 box(pcb_x-wire_w/2,pcb_x+wire_w/2,body_y-e,16.0,wall_top-e,wall_top+lid_t+e);
}}
// Real 180-degree rotation: finished exterior down; inner port relief faces up.
module lid_print(){translate([0,body_end,wall_top+lid_t])rotate([180,0,0])lid_installed();}
module board_preview(){union(){
 difference(){box(pcb_x-pcb_w/2,pcb_x+pcb_w/2,pcb_front-pcb_d,pcb_front,pcb_z,pcb_z+pcb_t);
 pcb_sites()translate([0,0,pcb_z-e])cylinder(d=hole_d,h=pcb_t+2*e);}
 port_prism(shell_w,shell_h,shell_r,pcb_front+shell_projection-8,pcb_front+shell_projection);
}}
if(pose=="tray")tray();
else if(pose=="lid")lid_print();
else if(pose=="plate"){tray();translate([0,39,0])lid_print();}
else if(pose=="board_check") intersection(){tray();board_preview();}
else if(pose=="lid_check")intersection(){tray();lid_installed();}
else if(pose=="lid_board_check")intersection(){lid_installed();board_preview();}
else if(pose=="plug_check")intersection(){union(){tray();lid_installed();}plug_preview();}
else if(pose=="insertion_check")intersection(){tray();union(){
 box(pcb_x-pcb_w/2,pcb_x+pcb_w/2,pcb_front-pcb_d-1.2,pcb_front,pcb_z,pcb_z+pcb_t);
 port_prism(shell_w,shell_h,shell_r,pcb_front+shell_projection-8-1.2,pcb_front+shell_projection);
}}
else if(pose=="section")intersection(){
 union(){color("tan")tray();color("steelblue")lid_installed();if(show_board)color("silver")board_preview();}
 box(pcb_x,body_w+5,-10,body_end+5,0,wall_top+lid_t+1);
}
else {color("tan")tray();color("steelblue",.65)lid_installed();if(show_board)color("silver")board_preview();}




