// W1.3c | CAD REVIEW ONLY | mm. No STL until owner approves geometry.
// Z0 operating underside, Z16 jug bearing plane. A/B mirror across Y=0.
pose="assembly"; // [assembly,half_A,half_B,fit,insertion,section,print_45,print_45_B,cover,clearance_check,joint_check]
show_hardware=true;
show_cover=true;
insertion_offset=22;
check_offset=0;
loaded_preview=false;
/* [Frame] */
width=110; cross_depth=48; corner=10; span=180; spine=28; height=16;
chamfer=8; joint_width=48; joint_x=17.5; joint_z=5.5; joint_half_length=9;
register_w=19.5; register_h=4; register_wall=2.5; register_y=-30;
/* [Sensor] */
sensor_x=32; sensor_y=-span/2; slot_w=26.4; slot_l=26.4; slot_h=1.3;
plate_w=25.97; plate_l=25.89; plate_t=.97; seat=1.5;
relief_w=18; relief_h=2; tongue_clear_w=22.4; tongue_clear_h=.6;
foot_open_w=22; foot_open_l=23.4; foot_d=20; foot_h=4.5;
gauge_h=7.63-plate_t-foot_h; // illustrative, not separately measured
mouth=sensor_x+13; retainer_u=12.5; retainer_v=-2.5; retainer_len=12;
/* [Stops] */
stop_x=25; stop_y=-66; stop_bore=5.5; nut_af=8.3; nut_depth=4.3;
access_d=16; access_depth=5; stop_head_recess=3.5; stop_len=12;
/* [Electronics] */
pocket_w=17; pocket_l=38; pocket_h=8;
extra_cover_screw=false; // Optional third screw beside the captive cable collar
cover_w=26.5; cover_l=40; cover_z=11; cover_t=4.5;
cable_od=3.1; sleeve_od=4.7; cable_exit_d=3.4; sleeve_pocket_d=5;
sleeve_pocket_l=16; sleeve_start=10; sleeve_end=sleeve_start+sleeve_pocket_l;
cable_end=30; pod_half=8; channel_depth=5; bend_r=6;
$fn=48; e=.02;
outer_y=sensor_y-cross_depth/2;
entry=width/2-mouth+1;
assert(relief_w<=tongue_clear_w && tongue_clear_w<slot_w);
assert(chamfer<height && -outer_y+sensor_y-slot_w/2-chamfer>0,"Chamfer approaches sensor rail");
assert(stop_head_recess+nut_depth+access_depth<height,"Stop web vanished");
module rounded2(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y]) circle(r=r);}
module rounded(w,l,r,h){linear_extrude(height=h) rounded2(w,l,r);}
module at_sensor(s){scale([s,1,1]) translate([mouth,sensor_y,0]) rotate([0,0,90]) children();}
// Horizontal slot and relief are extruded all the way to the outer mouth.
// Outer rails (2 mm each) contact stationary U frame; relieved shoulders avoid tongue.
module sensor_cut(){
 translate([-slot_w/2,-entry,seat]) cube([slot_w,slot_l+entry,slot_h]);
 translate([-tongue_clear_w/2,-entry,seat+slot_h-e]) cube([tongue_clear_w,slot_l+entry,tongue_clear_h+e]);
 translate([-relief_w/2,-entry,seat+slot_h-e]) cube([relief_w,slot_l+entry,relief_h+e]);
 translate([-foot_open_w/2,-entry,-e]) cube([foot_open_w,foot_open_l+entry,seat+e]);
 // Rounded rear wire riser only, not an open roof over the sensor.
 translate([0,slot_l+1.2,seat+slot_h-e]) linear_extrude(height=height-seat-slot_h+2*e) rounded2(5,8,2.4);
 // Removable M2.5 pin; it crosses the front edge of the plate, not the gauge.
 translate([retainer_u,retainer_v,height-3-retainer_len]) cylinder(d=2.1,h=retainer_len+3+e);
 translate([retainer_u,retainer_v,height-3]) cylinder(d=4.8,h=3+e);
}
module sensor_nominal(offset=0,loaded=false){translate([0,-offset,loaded?slot_h-plate_t:0]){
 translate([0,.2,seat]) difference(){translate([-plate_w/2,0,0]) cube([plate_w,plate_l,plate_t]);translate([-21.46/2,-e,-e]) cube([21.46,20.43+e,plate_t+2*e]);}
 translate([-18.07/2,.2,seat]) cube([18.07,20,plate_t]);
 translate([0,13,seat-foot_h]) cylinder(d=foot_d,h=foot_h);
 translate([-8,6,seat+plate_t]) cube([16,14,gauge_h]);
}}
module pin_preview(){translate([retainer_u,retainer_v,height-3-retainer_len]) cylinder(d=2.5,h=retainer_len);translate([retainer_u,retainer_v,height-3]) cylinder(d=4.5,h=2.5);}
module stop_cut(){for(s=[-1,1]) translate([s*stop_x,stop_y,0]){
 translate([0,0,-e]) cylinder(d=stop_bore,h=height+2*e);
 translate([0,0,-e]) cylinder(d=10.2,h=stop_head_recess+e);
 translate([0,0,stop_head_recess-e]) rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=nut_depth+e,$fn=6);
 translate([0,0,height-access_depth]) cylinder(d=access_d,h=access_depth+e);
}}
module cover_outline(c=0){offset(delta=c) union(){rounded2(cover_w,cover_l,2);translate([(cable_end+7)/2,0]) rounded2(cable_end-7,2*pod_half,2); // flat cable exit at X30
}}
module axial(x0,x1,d){translate([x0,0,cover_z]) rotate([0,90,0]) cylinder(d=d,h=x1-x0);}
module cable_cut(){axial(7,sleeve_start+e,cable_exit_d);axial(sleeve_start,sleeve_end,sleeve_pocket_d);axial(sleeve_end-e,cable_end+1,cable_exit_d);translate([cable_end-1,0,cover_z]) rotate([0,90,0]) cylinder(d1=cable_exit_d,d2=cable_exit_d+1.5,h=1.1);}
// Two diagonal M2.5 screws, one per half; optional third beside cable collar.
// Global assembly coordinates; B pilot holes are reflected back into local A coordinates.
cover_points=concat([[-10.5,-14],[10.5,14]],extra_cover_screw?[[22,-5]]:[]);
module cover_screws(pilot=true,b=false){
 for(p=cover_points) if(!pilot || (b?p[1]>0:p[1]<0))
 translate([p[0],pilot&&b?-p[1]:p[1],0]){
  if(pilot) translate([0,0,cover_z-5]) cylinder(d=2.1,h=5+e);
  else {translate([0,0,cover_z-e]) cylinder(d=2.8,h=cover_t+2*e);translate([0,0,cover_z+cover_t-2.6]) cylinder(d=4.8,h=2.7);}
 }
}
module cover(){difference(){translate([0,0,cover_z]) linear_extrude(height=cover_t) cover_outline();cable_cut();cover_screws(false);for(s=[-1,1]) scale([1,s,1]) translate([-4,-cover_l/2-e,cover_z-e]) cube([8,4,2.5+e]);}}
module register(){for(s=[-1,1]) translate([s*(register_w/2+register_wall/2),register_y,height-e]) hull(){translate([-register_wall/2,-8,0]) cube([register_wall,16,register_h-1]);translate([-.75,-7,register_h-1]) cube([1.5,14,1]);}}
// Sweep circular channel with tangent quarter-circle bends, rounded junctions and ends.
module path2(p,d){for(i=[0:len(p)-2]) hull(){translate(p[i]) circle(d=d);translate(p[i+1]) circle(d=d);}}
module wire_cut(){translate([0,0,height-channel_depth]) linear_extrude(height=channel_depth+e) union(){
 for(s=[-1,1]) scale([s,1]) path2(concat([[mouth-slot_l-1,sensor_y]], [for(a=[-90:10:0]) [bend_r-bend_r*sin(a+90),sensor_y+bend_r-bend_r*cos(a+90)]]),5);
 path2([[0,sensor_y+bend_r],[0,-pocket_l/2+1]],8);
}}
// Central structural wings clamp independently of the electronics cover.
module joint_cut(){for(s=[-1,1]) translate([s*joint_x,0,joint_z]){
 translate([0,-joint_half_length-e,0]) rotate([-90,0,0]) cylinder(d=3.4,h=joint_half_length+2*e);
 translate([-4.5,-joint_half_length-9,1.5-joint_z]) cube([9,9+e,height-1.5+e]);
}}
// Long outer crossbar chamfer; axis X. Printing slope about X, not through sensor mouths.
module print_chamfer(){translate([-width/2-1,0,0]) rotate([0,90,0]) linear_extrude(height=width+2) polygon([[e,outer_y-e],[-chamfer-e,outer_y-e],[e,outer_y+chamfer+e]]);}
module base(){union(){
 translate([0,sensor_y,0]) rounded(width,cross_depth,corner,height);
 translate([-spine/2,sensor_y,0]) cube([spine,-sensor_y,height]);
 // Wider center with gradual transitions; full joint faces on Y=0.
 linear_extrude(height=height) polygon([[-spine/2,-42],[spine/2,-42],[joint_width/2,-22],[joint_width/2,0],[-joint_width/2,0],[-joint_width/2,-22]]);
 for(s=[-1,1]) hull() for(y=[-78,stop_y]) translate([s*stop_x,y,0]) cylinder(r=10,h=height);
 // Shared cable pod. Mirrored body has half the collar pocket on each side.
 translate([0,0,0]) linear_extrude(height=height) intersection(){translate([(cable_end+7)/2,0]) rounded2(cable_end-7,2*pod_half,2);translate([0,-pod_half]) square([cable_end,pod_half]);}
 register();
}}
module frame(b=false){difference(){base();
 for(s=[-1,1]) at_sensor(s) sensor_cut();
 stop_cut();wire_cut();joint_cut();print_chamfer();
 translate([0,0,height-pocket_h]) linear_extrude(height=pocket_h+e) rounded2(pocket_w,pocket_l,1);
 translate([0,0,cover_z]) linear_extrude(height=height-cover_z+e) cover_outline(.2);
 cable_cut();cover_screws(true,b);
}}
module stop_preview(){for(s=[-1,1]) translate([s*stop_x,stop_y,0]){
 // illustrative adjustment: head underside Z=-2.2, below frame but above loaded foot Z=-2.67.
 color("silver") translate([0,0,-2.2]) cylinder(d=8.5,h=5);
 color("silver") translate([0,0,2.8]) cylinder(d=5,h=stop_len);
 for(z=[stop_head_recess,height-access_depth]) color("gray") translate([0,0,z]) difference(){rotate([0,0,30]) cylinder(r=8/sqrt(3),h=4,$fn=6);translate([0,0,-e]) cylinder(d=5,h=4+2*e);}
}}
module half(offset=0,b=false){frame(b);if(show_hardware){for(s=[-1,1]) at_sensor(s){%color("silver") sensor_nominal(offset,loaded_preview);if(offset==0) %color("silver") pin_preview();}%stop_preview();}}
module electronics(){if(show_cover) color("wheat") cover();if(show_hardware){%color("green") translate([-7.75,-11.9,height-pocket_h]) cube([15.5,23.8,4.1]);%color("#444444") axial(7,cable_end+20,cable_od);%color("#222222") axial(sleeve_start,sleeve_end,sleeve_od);}}
module assembly(offset=0){color("orange") half(offset);color("wheat") mirror([0,1,0]) half(offset,true);electronics();}
// Both halves rotate toward the outer crossbar edge; exact same build-plane contact.
module print45(b=false){translate([0,0,(-outer_y-chamfer)/sqrt(2)]) rotate([b?-45:45,0,0]) if(b) mirror([0,1,0]) frame(true);else frame();}
if(pose=="half_A") frame();
else if(pose=="half_B") mirror([0,1,0]) frame(true);
else if(pose=="fit") half();
else if(pose=="insertion") assembly(insertion_offset);
else if(pose=="section") {intersection(){frame();translate([sensor_x-1,sensor_y-20,-5]) cube([2,40,height+10]);}if(show_hardware) at_sensor(1) %sensor_nominal(0,loaded_preview);}
else if(pose=="print_45") print45();
else if(pose=="print_45_B") print45(true);
else if(pose=="cover") cover();
else if(pose=="clearance_check") intersection(){frame();for(s=[-1,1]) at_sensor(s) sensor_nominal(check_offset,loaded_preview);}
else if(pose=="joint_check") intersection(){frame();mirror([0,1,0]) frame(true);}
else assembly();
