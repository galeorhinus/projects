// W1.2 integrated unloaded fit prototype. mm. Z=0 jug-contact face, Z=16 underside in print pose.
pose="assembly"; // [assembly,half,print,cover,print_cover,fit]
width=100; cross_depth=40; corner=10; span=180; spine=28; height=16;
handle_width=20; handle_depth=5; joint_l=16; joint_clear=0.3;
slot_w=26.4; slot_l=26.3; slot_h=1.3; lip=1.2; lip_h=2; roof_angle=30;
mount_h=height+3.5; seat=mount_h-slot_h-lip_h; cavity_w=22; cavity_depth=4; mouth=45;
retainer_x=12.5; retainer_y=-2.5; retainer_pilot=2.1; retainer_len=8;
stop_x=25; stop_y=-66; stop_bore=5.5; stop_len=16; nut_af=8.3; nut_depth=4.3; access_d=16; access_depth=6;
pocket_w=17; pocket_l=38; pocket_h=8; pocket_y=-47;
cable_od=3.1; cable_exit_d=3.4; sleeve_od=4.7; sleeve_pocket_d=5; sleeve_pocket_l=16;
cover_z=13; cover_t=4.5; cover_top=cover_z+cover_t; cover_w=26.5; cover_l=40; cable_y=-43; cable_end=30; pod_half=8; sleeve_start=10; sleeve_end=sleeve_start+sleeve_pocket_l;
$fn=48; e=0.02;
module rounded(w,l,r,h){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y,0]) cylinder(r=r,h=h);}
module sensor_transform(s){scale([s,1,1]) translate([mouth,-span/2,0]) rotate([0,0,90]) children();}
// Open middle above the inclined roofs; same profile as T03 at each side.
module slot_void(){
 translate([0,slot_l,0]) rotate([90,0,0]) linear_extrude(height=slot_l+6) polygon([[-slot_w/2,seat],[slot_w/2,seat],[slot_w/2,seat+slot_h],[slot_w/2-lip,seat+slot_h+lip*tan(roof_angle)],[slot_w/2-lip,mount_h+1],[-slot_w/2+lip,mount_h+1],[-slot_w/2+lip,seat+slot_h+lip*tan(roof_angle)],[-slot_w/2,seat+slot_h]]);
 translate([-cavity_w/2,-6,seat-cavity_depth]) cube([cavity_w,slot_l-3+6,cavity_depth+e]);
 // Wires from rear ledge to transverse central groove.
 translate([-2.5,slot_l-3,seat-cavity_depth]) cube([5,16,mount_h-seat+cavity_depth+1]);
 // Pin crosses the slot; head recessed to avoid becoming a foot.
 translate([retainer_x,retainer_y,mount_h-2.6-retainer_len]) cylinder(d=retainer_pilot,h=retainer_len+2.7);
 translate([retainer_x,retainer_y,mount_h-2.6]) cylinder(d=4.8,h=2.7);
}
module stop_cut(){for(s=[-1,1]) translate([s*stop_x,stop_y,0]){
 translate([0,0,-e]) cylinder(d=stop_bore,h=height+2*e);
 translate([0,0,-e]) cylinder(d=access_d,h=access_depth+e);
 translate([0,0,height-nut_depth]) rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=nut_depth+e,$fn=6);
}}
module cover_outline(clear=0){union(){translate([-cover_w/2-clear,pocket_y-cover_l/2-clear]) square([cover_w+2*clear,cover_l+2*clear]);translate([8-clear,cable_y-pod_half-clear]) square([cable_end-8+clear+e,2*pod_half+2*clear]);}}
module axial_bore(x0,x1,d){translate([x0,cable_y,cover_z]) rotate([0,90,0]) cylinder(d=d,h=x1-x0);}
module cable_void(){axial_bore(7,sleeve_start+e,cable_exit_d); axial_bore(sleeve_start,sleeve_end,sleeve_pocket_d); axial_bore(sleeve_end-e,cable_end+1,cable_exit_d); translate([cable_end-0.5,cable_y,cover_z]) rotate([0,90,0]) cylinder(d1=cable_exit_d,d2=cable_exit_d+2,h=1);}
module cover_fasteners(pilot=true){for(p=concat([for(x=[-10.5,10.5]) for(y=[pocket_y-14,pocket_y+15]) [x,y]],[[22,cable_y-5.4],[22,cable_y+5.4]])) translate([p[0],p[1],0]){
 if(pilot) translate([0,0,cover_z-5]) cylinder(d=2.1,h=5.1);
 else {translate([0,0,cover_z-e]) cylinder(d=2.8,h=cover_t+2*e);translate([0,0,cover_top-2.5]) cylinder(d=4.8,h=2.6);}
}}
module frame(){difference(){union(){
 translate([0,-span/2,0]) rounded(width,cross_depth,corner,height);
 translate([-spine/2,-span/2,0]) cube([spine,span/2-joint_l/2,height]);
 translate([-spine/2,-joint_l/2-0.1,0]) cube([spine/2-joint_clear/2,joint_l+0.1-joint_clear,height]);
 // Local stop ears on inner side, retain original footprint.
 for(s=[-1,1]) hull() for(y=[-78,stop_y]) translate([s*stop_x,y,0]) cylinder(r=10,h=height);
 // Cable side pod and continuous slot-column material, both inside original envelope.
 translate([8,cable_y-pod_half,0]) cube([cable_end-8,2*pod_half,height]);
 for(s=[-1,1]) sensor_transform(s) {
 translate([-16.2,-5,0]) cube([32.4,35.3,mount_h]);
 translate([11.3,-5,0]) cube([8.8,5.3,mount_h]);
 }
 }
 // Handle registration unchanged (print orientation inverted from W1.1).
 translate([-handle_width/2,-111,-e]) cube([handle_width,120,handle_depth+e]);
 for(s=[-1,1]) sensor_transform(s) slot_void();
 stop_cut();
 // Transverse and main wiring channels, open on underside.
 translate([-22,-92.5,height-4]) cube([44,5,4+e]);
 translate([-4,-90,height-5]) cube([8,83,5+e]);
 translate([-pocket_w/2,pocket_y-pocket_l/2,height-pocket_h]) cube([pocket_w,pocket_l,pocket_h+e]);
 translate([0,0,cover_z]) linear_extrude(height=cover_t+e) cover_outline(0.2);
 cable_void(); cover_fasteners();
 for(y=[-4,4]) translate([-spine/2-1,y,height-7]) rotate([0,90,0]) cylinder(d=3.4,h=spine+2);
 translate([-spine/2-1,-joint_l/2-1,height-5]) cube([spine+2,joint_l+2,5+e]);
}}
module cover(){difference(){translate([0,0,cover_z]) linear_extrude(height=cover_t) cover_outline(); cable_void();cover_fasteners(false);
 // Wire passage at both longitudinal ends, matching main channel.
 for(y=[pocket_y-cover_l/2-e,pocket_y+cover_l/2-2]) translate([-4,y,cover_z-e]) cube([8,2+2*e,cover_t+2*e]);
}}
module sensor_preview(){color("silver") translate([0,0.2,seat]) difference(){translate([-25.97/2,0,0]) cube([25.97,25.89,0.97]);translate([-21.46/2,-0.1,-e]) cube([21.46,20.53,1.1]);}color("gray") translate([-18.07/2,0.2,seat]) cube([18.07,20,0.97]);color("gray") translate([0,13,seat+0.97]) cylinder(d=20,h=4.5);color("silver") translate([retainer_x,retainer_y,mount_h-2.6-retainer_len]) union(){cylinder(d=2.5,h=retainer_len);translate([0,0,retainer_len]) cylinder(d=4.5,h=2.5);}}
module hardware(){
 for(s=[-1,1]) sensor_transform(s) sensor_preview();
 for(s=[-1,1]) translate([s*stop_x,stop_y,0]) {
  color("silver") translate([0,0,height+0.3-stop_len]) cylinder(d=5,h=stop_len);
  color("silver") translate([0,0,height+0.3]) cylinder(d=8.5,h=5);
  for(z=[access_depth-4,height-4]) color("gray") translate([0,0,z]) difference(){rotate([0,0,30]) cylinder(r=8/sqrt(3),h=4,$fn=6);translate([0,0,-e]) cylinder(d=5,h=4+2*e);}
 }
}
module assembly_half(populated=true){
 frame();
 if($preview){
  %hardware();
  if(populated){
   %color("green") translate([-7.75,pocket_y-11.9,height-pocket_h]) cube([15.5,23.8,4.1]);
   %color("#444444") axial_bore(7,cable_end+20,cable_od);
   %color("#222222") axial_bore(sleeve_start,sleeve_end,sleeve_od);
  }
  %color("gray") cover();
 }
}
if(pose=="print"||pose=="half") frame();
else if(pose=="cover") cover();
else if(pose=="print_cover") translate([0,0,cover_top]) rotate([180,0,0]) cover();
else if(pose=="fit") assembly_half();
else {color("orange") assembly_half();color("wheat") rotate([0,0,180]) assembly_half(false);}
