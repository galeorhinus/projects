// W2.9 UA01 R02 | rounded detachable USB-C mechanical fit trial | mm
// W2.7/W2.8 +Y screw at (0,87), underside Z=-11, counterbore D6.2 x3.
// local origin = joining screw axis, print bottom Z0. Installed translate([0,87,-15.5]).
// Open top tray; no electrical pinout, do not power during fit test.
pose="tray"; // [tray,lid,plate,assembly,board_check,lid_check]
show_board=true;
// R3.5 exposed front vertical corners; R0.65 exterior top/bottom edge rolls.
// Rear brace, mounting strap and internal fittings remain R01 geometry.
corner_r=3.5; edge_r=.65; edge_steps=5;
$fn=48; e=.02;
pcb_w=21.76; pcb_d=13; pcb_t=1.6; pcb_h=5;
hole_pitch=16.3; hole_offset=2.5; hole_d=3.5;
pcb_x=17; pcb_front=30.05; pcb_z=4.7;
body_w=34; body_y=9.25; body_end=32.25; wall=2;
floor_t=2.5; wall_top=11.5; lid_t=1.8;
mount_t=4.5; mount_d=3.4; head_d=6.2; head_h=3.1;
loc_d=5.95; loc_h=2.7;
port_w=16; port_floor=3.5; wire_w=10;
lid_pilot=2.1; lid_screw=2.8; pcb_pilot=2.5;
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
 box(0,body_w,body_end-wall,body_end,0,wall_top);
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
// Five-segment circular roll; lofts are confined to the exterior.
function roll_inset(i)=edge_r*(1-sin(i*90/edge_steps));
function roll_z(i)=edge_r*(1-cos(i*90/edge_steps));
module rolled_slab(z0,reverse=false){
 for(i=[0:edge_steps-1])hull(){
  for(j=[i,i+1])translate([0,0,reverse?z0+edge_r-roll_z(j)-e:z0+roll_z(j)])
   linear_extrude(height=e)offset(delta=-roll_inset(j))body_profile();
 }
}
module body_mask(){
 union(){
  // Preserve all hardware and flat rear chassis-mating area.
  box(-30,body_w+10,-20,body_y+wall,0,wall_top+loc_h+mount_t);
  rolled_slab(0);
  translate([0,0,edge_r-e])linear_extrude(height=wall_top-edge_r+e)body_profile();
 }
}
module tray(){difference(){
 intersection(){tray_blank();body_mask();}
 translate([0,0,-e])cylinder(d=mount_d,h=mount_t+loc_h+2*e);
 translate([0,0,-e])cylinder(d=head_d,h=head_h+e);
 pcb_sites()translate([0,0,pcb_z-3.5])cylinder(d=pcb_pilot,h=3.5+e);
 lid_sites()translate([0,0,wall_top-5])cylinder(d=lid_pilot,h=5+e);
 box(pcb_x-port_w/2,pcb_x+port_w/2,body_end-wall-e,body_end+e,port_floor,wall_top+e);
 box(pcb_x-wire_w/2,pcb_x+wire_w/2,body_y-e,body_y+wall+e,6,wall_top+e);
}}
module lid_installed(){difference(){
 union(){
  translate([0,0,wall_top])linear_extrude(height=lid_t-edge_r+e)body_profile();
  rolled_slab(wall_top+lid_t-edge_r,true);
 }
 lid_sites()translate([0,0,wall_top-e])cylinder(d=lid_screw,h=lid_t+2*e);
 box(pcb_x-wire_w/2,pcb_x+wire_w/2,body_y-e,16.0,wall_top-e,wall_top+lid_t+e);
}}
module lid_print(){translate([0,-body_y,-wall_top])lid_installed();}
module board_preview(){union(){
 difference(){box(pcb_x-pcb_w/2,pcb_x+pcb_w/2,pcb_front-pcb_d,pcb_front,pcb_z,pcb_z+pcb_t);
 pcb_sites()translate([0,0,pcb_z-e])cylinder(d=hole_d,h=pcb_t+2*e);}
 box(pcb_x-9.1/2,pcb_x+9.1/2,pcb_front+1-8,pcb_front+1,pcb_z+pcb_t,pcb_z+pcb_h);
}}
if(pose=="tray")tray();
else if(pose=="lid")lid_print();
else if(pose=="plate"){tray();translate([0,39,0])lid_print();}
else if(pose=="board_check") intersection(){tray();board_preview();}
else if(pose=="lid_check")intersection(){tray();lid_installed();}
else {color("tan")tray();color("steelblue",.4)lid_installed();if(show_board)color("red")board_preview();}
