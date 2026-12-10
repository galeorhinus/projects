// W1.1 unloaded fit study ONLY; adjustable overload stop provisions. Two identical halves, rotate second 180 degrees.
// mm; X transverse, Y longitudinal, Z up from underside. Sensor mounting TBD.
pose="assembly"; // [assembly,half,print]
width=100; cross_depth=40; corner=10; sensor_pitch=76;
span=180; // provisional longitudinal sensor spacing
spine=28; height=16; handle_width=20; handle_depth=5;
pocket_w=17; pocket_l=38; pocket_h=8;
wire_w=5; wire_h=4; main_wire_w=8; main_wire_h=5;
joint_l=16; joint_clear=0.3; screw_d=3.4;
// M4 stop hardware: nominal recesses, not qualified load protection.
stop_x=30; stop_y_offset=-10; stop_bore=4.5;
stop_nut_af=7.3; stop_nut_depth=3.5; stop_access_d=12; stop_access_depth=5;
$fn=64;
module stop_cut(){
 for(x=[-stop_x,stop_x]) translate([x,-span/2+stop_y_offset,0]){
  translate([0,0,-0.1]) cylinder(d=stop_bore,h=height+0.2);
  translate([0,0,height-stop_access_depth-stop_nut_depth]) cylinder(r=stop_nut_af/sqrt(3),h=stop_nut_depth+0.1,$fn=6);
  translate([0,0,height-stop_access_depth]) cylinder(d=stop_access_d,h=stop_access_depth+0.1);
 }
}
module rounded(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y,0]) cylinder(r=r,h=height);}
module half(){
 difference(){
 union(){
 translate([0,-span/2,0]) rounded(width,cross_depth,corner);
 translate([-spine/2,-span/2,0]) cube([spine,span/2-joint_l/2,height]);
 // Self-mating side-by-side fingers. Each half occupies opposite X side at joint.
 translate([-spine/2,-joint_l/2-0.1,0]) cube([spine/2-joint_clear/2,joint_l+0.1-joint_clear,height]);
 }
 stop_cut();
 // Handle registration from above, along spine and crossbar; no assumption that handle bears weight.
 translate([-handle_width/2,-span/2-cross_depth/2-1,height-handle_depth]) cube([handle_width,span/2+cross_depth/2+joint_l/2+2,handle_depth+1]);
 // Open underside transverse wire groove; sensor interfaces deliberately not cut.
 translate([-sensor_pitch/2,-span/2-wire_w/2,-0.1]) cube([sensor_pitch,wire_w,wire_h+0.1]);
 translate([-main_wire_w/2,-span/2,-0.1]) cube([main_wire_w,span/2-joint_l/2+1,main_wire_h+0.1]);
 // HX711 pocket, open underside, on either identical half. No cover in this study.
 translate([-pocket_w/2,-span/2+cross_depth/2+4,-0.1]) cube([pocket_w,pocket_l,pocket_h+0.1]);
 // Side cable exits from pocket to both sides.
 translate([-spine/2-1,-span/2+cross_depth/2+8,-0.1]) cube([spine+2,5,5.1]);
 // Crosswise joint screw holes: two M3 through bolts with nuts (hardware length TBD).
 for(y=[-4,4]) translate([-spine/2-1,y,7]) rotate([0,90,0]) cylinder(d=screw_d,h=spine+2);
 // Wire crosses joint via underside transverse slot, above floor once sensors installed.
 translate([-spine/2-1,-joint_l/2-1,-0.1]) cube([spine+2,joint_l+2,main_wire_h+0.1]);
 }
}
module stop_markers(){for(x=[-stop_x,stop_x]) translate([x,-span/2+stop_y_offset,-2]) color("silver") cylinder(d=7,h=2);}
module markers(){for(x=[-sensor_pitch/2,sensor_pitch/2]) translate([x,-span/2,-2.5]) color("green") cube([18,18,5],center=true);}
if(pose=="assembly"){color("orange") half(); color("wheat") rotate([0,0,180]) half(); if($preview){%markers(); %rotate([0,0,180]) markers(); %stop_markers(); %rotate([0,0,180]) stop_markers();}}
else if(pose=="print") translate([0,0,height]) rotate([180,0,0]) half();
else half();
