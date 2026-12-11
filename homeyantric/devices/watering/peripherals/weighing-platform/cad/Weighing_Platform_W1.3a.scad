// W1.3a side-entry sensor revision - CAD review only. mm.
// Z0 operating bottom / print bed; Z16 jug support plane. Feet project below Z0.
pose="assembly"; // [assembly,half,cover,fit,insertion,section,clearance_check]
show_hardware=true;
show_cover=true;
insertion_offset=18; // mm outward in insertion pose
check_offset=0; // mm outward, for nominal hardware interference CSG
width=100; cross_depth=40; corner=10; span=180; spine=28; height=16;
joint_l=16; joint_clear=0.3; register_w=19.5; register_h=4; register_wall=2.5;
sensor_x=32; sensor_y=-90; slot_w=26.4; slot_l=26.4; plate_t=.97;
seat=1.5; slot_h=1.3; foot_open_w=22; foot_open_l=23.4; roof_angle=30;
mouth=45; gauge_clear=4; bearing_land=.8;
retainer_u=12.5; retainer_v=-2.5; retainer_pilot=2.1; retainer_len=12; retainer_head_d=4.8; retainer_head_depth=3;
foot_d=20; foot_h=4.5; gauge_h=7.63-plate_t-foot_h; // illustrative split of measured total height, not measured separately
stop_x=25; stop_y=-66; stop_bore=5.5; nut_af=8.3; nut_depth=4.3; access_d=16; access_depth=6; stop_head_recess=1.5;
pocket_w=17; pocket_l=38; pocket_h=8; pocket_y=-47;
cable_od=3.1; sleeve_od=4.7; cable_exit_d=3.4; sleeve_pocket_d=5; sleeve_pocket_l=16;
cover_z=11; cover_t=4.5; cover_w=26.5; cover_l=40; cable_y=-43; cable_end=30; pod_half=8; sleeve_start=10; sleeve_end=sleeve_start+sleeve_pocket_l;
$fn=48; e=.02;
module rounded(w,l,r,h){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y,0]) cylinder(r=r,h=h);}
// Local U across the slot, V inward from mouth; Z remains operating vertical.
module at_sensor(s){scale([s,1,1]) translate([mouth,sensor_y,0]) rotate([0,0,90]) children();}
// Side channel is continuous to outside edge, including foot opening.
// Upper stationary-frame contact: short flat land, then 30 degree relief.
module sensor_cut(){
 translate([0,slot_l,0]) rotate([90,0,0]) linear_extrude(height=slot_l+6)
 polygon([[-slot_w/2,seat],[slot_w/2,seat],[slot_w/2,seat+slot_h],[slot_w/2-bearing_land,seat+slot_h],[foot_open_w/2,seat+slot_h+(slot_w/2-bearing_land-foot_open_w/2)*tan(roof_angle)],[foot_open_w/2,height+e],[-foot_open_w/2,height+e],[-foot_open_w/2,seat+slot_h+(slot_w/2-bearing_land-foot_open_w/2)*tan(roof_angle)],[-slot_w/2+bearing_land,seat+slot_h],[-slot_w/2,seat+slot_h]]);
 // Foot and sensing tongue can pass beneath metal rails. Rear floor stops short of rear crossbar.
 translate([-foot_open_w/2,-6,-e]) cube([foot_open_w,foot_open_l+6,seat+e]);
 // Open rear cable path into top-facing transverse channel.
 translate([-2.5,slot_l-3,seat+slot_h]) cube([5,15,height-seat-slot_h+e]);
 // Pin crosses plate plane in front of seated plate; top entry, recessed head.
 translate([retainer_u,retainer_v,height-retainer_head_depth-retainer_len]) cylinder(d=retainer_pilot,h=retainer_len+retainer_head_depth+e);
 translate([retainer_u,retainer_v,height-retainer_head_depth]) cylinder(d=retainer_head_d,h=retainer_head_depth+e);
}
// Optional nominal hardware envelope, not manufacturing geometry.
module sensor_nominal(offset=0){translate([0,-offset,0]){
 translate([0,.2,seat]) difference(){translate([-25.97/2,0,0]) cube([25.97,25.89,plate_t]);translate([-21.46/2,-e,-e]) cube([21.46,20.43+e,plate_t+2*e]);}
 translate([-18.07/2,.2,seat]) cube([18.07,20,plate_t]);
 translate([0,13,seat-foot_h]) cylinder(d=foot_d,h=foot_h);
 translate([-8,6,seat+plate_t]) cube([16,14,gauge_h]);
}}
module pin_preview(){translate([retainer_u,retainer_v,height-retainer_head_depth-retainer_len]) cylinder(d=2.5,h=retainer_len);translate([retainer_u,retainer_v,height-retainer_head_depth]) cylinder(d=4.5,h=2.5);}
module stop_cut(){for(s=[-1,1]) translate([s*stop_x,stop_y,0]){
 translate([0,0,-e]) cylinder(d=stop_bore,h=height+2*e);
 translate([0,0,-e]) cylinder(d=10.2,h=stop_head_recess+e);
 translate([0,0,stop_head_recess]) rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=nut_depth,$fn=6);
 // 30-degree conical transition from hex maximum radius to bore; nut insertion remains straight from bottom.
 translate([0,0,stop_head_recess+nut_depth-e]) cylinder(r1=nut_af/sqrt(3),r2=stop_bore/2,h=(nut_af/sqrt(3)-stop_bore/2)*tan(roof_angle)+e);
 translate([0,0,height-access_depth]) cylinder(d=access_d,h=access_depth+e);
}}
module cover_outline(c=0){union(){translate([-cover_w/2-c,pocket_y-cover_l/2-c]) square([cover_w+2*c,cover_l+2*c]);translate([8-c,cable_y-pod_half-c]) square([cable_end-8+c+e,2*pod_half+2*c]);}}
module axial(x0,x1,d){translate([x0,cable_y,cover_z]) rotate([0,90,0]) cylinder(d=d,h=x1-x0);}
module cable_cut(){axial(7,sleeve_start+e,cable_exit_d);axial(sleeve_start,sleeve_end,sleeve_pocket_d);axial(sleeve_end-e,cable_end+1,cable_exit_d);}
module cover_screws(pilot=true){for(p=concat([for(x=[-10.5,10.5]) for(y=[pocket_y-14,pocket_y+15]) [x,y]],[[22,cable_y-5.4],[22,cable_y+5.4]])) translate([p[0],p[1],0]){if(pilot) translate([0,0,cover_z-5]) cylinder(d=2.1,h=5+e);else {translate([0,0,cover_z-e]) cylinder(d=2.8,h=cover_t+2*e);translate([0,0,cover_z+cover_t-2.6]) cylinder(d=4.8,h=2.7);}}}
module cover(){difference(){translate([0,0,cover_z]) linear_extrude(height=cover_t) cover_outline();cable_cut();cover_screws(false);for(y=[pocket_y-cover_l/2-e,pocket_y+cover_l/2-2]) translate([-4,y,cover_z-e]) cube([8,2+2*e,cover_t+2*e]);}}
module register(){for(s=[-1,1]) translate([s*(register_w/2+register_wall/2),-18,height-e]) hull(){translate([-register_wall/2,-8,0]) cube([register_wall,16,register_h-1]);translate([-.75,-7,register_h-1]) cube([1.5,14,1]);}}
module frame(){difference(){union(){
 translate([0,-span/2,0]) rounded(width,cross_depth,corner,height);
 translate([-spine/2,-span/2,0]) cube([spine,span/2-joint_l/2,height]);
 translate([-spine/2,-joint_l/2-.1,0]) cube([spine/2-joint_clear/2,joint_l+.1-joint_clear,height]);
 for(s=[-1,1]) hull() for(y=[-78,stop_y]) translate([s*stop_x,y,0]) cylinder(r=10,h=height);
 translate([8,cable_y-pod_half,0]) cube([cable_end-8,2*pod_half,height]);
 // Square rail ends ensure the sensor mouth reaches the outer edge.
 for(s=[-1,1]) at_sensor(s) translate([-16.2,-5,0]) cube([32.4,slot_l+9,height]);
 register();
 }
 for(s=[-1,1]) at_sensor(s) sensor_cut();
 stop_cut();
 // Wiring open from top, no underside grooves.
 translate([-32,-92.5,height-5]) cube([64,5,5+e]);
 translate([-4,-90,height-5]) cube([8,98,5+e]);
 translate([-pocket_w/2,pocket_y-pocket_l/2,height-pocket_h]) cube([pocket_w,pocket_l,pocket_h+e]);
 translate([0,0,cover_z]) linear_extrude(height=height-cover_z+e) cover_outline(.2);
 cable_cut();cover_screws();
 for(y=[-4,4]) translate([-spine/2-1,y,7]) rotate([0,90,0]) cylinder(d=3.4,h=spine+2);
 translate([-spine/2-1,-joint_l/2-1,height-5]) cube([spine+2,joint_l+2,5+e]);
}}
module half(show=true,offset=0,populated=true){
 color("orange") frame();
 if(show && show_cover) color("wheat") cover();
 if(show && show_hardware){
  for(s=[-1,1]) at_sensor(s){%color("silver") sensor_nominal(offset);if(offset==0) %color("silver") pin_preview();}
  if(populated) %color("green") translate([-7.75,pocket_y-11.9,height-pocket_h]) cube([15.5,23.8,4.1]);
 }
}
if(pose=="half") frame();
else if(pose=="cover") cover();
else if(pose=="fit") half();
else if(pose=="insertion") half(true,insertion_offset);
else if(pose=="section") intersection(){frame();translate([29,sensor_y-18,-1]) cube([2,36,height+2]);}
else if(pose=="clearance_check") intersection(){frame(); for(s=[-1,1]) at_sensor(s) sensor_nominal(check_offset);}
else {half();rotate([0,0,180]) half(true,0,false);}
