// W1.3 inverted architecture - unloaded fit prototype. mm.
// Z0 operating bottom / print bed; Z16 jug support plane. Feet project below Z0.
pose="assembly"; // [assembly,half,print,cover,print_cover,sensor_cap,fit]
width=100; cross_depth=40; corner=10; span=180; spine=28; height=16;
joint_l=16; joint_clear=0.3; register_w=19.5; register_h=4; register_wall=2.5;
sensor_x=32; sensor_y=-90; slot_w=26.4; slot_l=26.4; plate_t=.97;
seat=1.5; slot_h=1.3; foot_open_w=22; foot_open_l=23.4; roof_angle=30;
cap_w=35; cap_l=34; cap_top=15.5; cap_floor=seat+slot_h; gauge_clear=4;
stop_x=25; stop_y=-66; stop_bore=5.5; nut_af=8.3; nut_depth=4.3; access_d=16; access_depth=6; stop_head_recess=1.5;
pocket_w=17; pocket_l=38; pocket_h=8; pocket_y=-47;
cable_od=3.1; sleeve_od=4.7; cable_exit_d=3.4; sleeve_pocket_d=5; sleeve_pocket_l=16;
cover_z=11; cover_t=4.5; cover_w=26.5; cover_l=40; cable_y=-43; cable_end=30; pod_half=8; sleeve_start=10; sleeve_end=sleeve_start+sleeve_pocket_l;
$fn=48; e=.02;
module rounded(w,l,r,h){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y,0]) cylinder(r=r,h=h);}
module at_sensor(s){translate([s*sensor_x,sensor_y,0]) children();}
module cap_screws(){for(x=[-15.5,15.5]) for(y=[-13,13]) translate([x,y,0]) children();}
// Top drop-in pocket. Lower ledges retain outer frame unloaded; separate cap bears downward on outer U-frame.
module sensor_cut(){
 translate([-cap_w/2-.15,-cap_l/2-.15,seat]) cube([cap_w+.3,cap_l+.3,height-seat+e]);
 // Through opening for foot/tongue; rear bearing ledge retained (3 mm).
 translate([-foot_open_w/2,-slot_l/2-e,-e]) cube([foot_open_w,foot_open_l+e,seat+e]);
 // Through opening is vertical; no roof required for this top-entry design.
 // Cap screws anchor into four isolated full-height bosses restored below.
}
module cap_bosses(){
 for(s=[-1,1]) for(y=[-13,13]) scale([s,1,1]) translate([13.3,y-3.5,0]) cube([4.7,7,12]);
 // Two low side guides and four corner end stops locate the 26.4 mm plate.
 for(s=[-1,1]) scale([s,1,1]) translate([slot_w/2,-cap_l/2-.3,0]) cube([cap_w/2+.3-slot_w/2,cap_l+.6,cap_floor]);
 for(s=[-1,1]) for(t=[-1,1]) scale([s,t,1]) translate([11,slot_l/2,0]) cube([cap_w/2+.3-11,cap_l/2+.3-slot_l/2,cap_floor]);
}
module cap_pilots(){cap_screws() translate([0,0,6]) cylinder(d=2.1,h=6.1);}
// Cap is printed bearing face down, with open gauge cavity through top; two side bearing rails and rear ledge.
module sensor_cap(){difference(){
 union(){
 translate([-cap_w/2,-cap_l/2,cap_floor]) cube([cap_w,cap_l,cap_top-cap_floor]);
 }
 // Clearance for screw heads, gauge, wiring. Inner tongue never contacts cap.
 translate([-foot_open_w/2,-slot_l/2-1,cap_floor-e]) cube([foot_open_w,foot_open_l+1,cap_top-cap_floor+2*e]);
 // Through gauge cavity, leaving rear and side rails; wire channel toward center of frame.
 translate([-10,-10,cap_floor-e]) cube([20,20,cap_top-cap_floor+2*e]);
 translate([-cap_w/2-e,-2.5,cap_top-5]) cube([cap_w/2+1,5,5+e]);
 translate([cap_w/2-11,-2.5,cap_top-5]) cube([11+e,5,5+e]);
 cap_screws(){translate([0,0,cap_floor-e]) cylinder(d=2.8,h=cap_top-cap_floor+2*e);translate([0,0,cap_top-2.7]) cylinder(d=4.8,h=2.8);}
 // Relief around integral body pillars; upper cap seats at Z12, bearing plane Z2.8.
 for(s=[-1,1]) for(y=[-13,13]) scale([s,1,1]) translate([13.15,y-3.65,cap_floor-e]) cube([5.05,7.3,12-cap_floor+e]);
}
}
// Cap seats on pillars at Z12; bearing plane Z2.8, nominal plate slack 0.33 mm.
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
 difference(){union(){
 translate([0,-span/2,0]) rounded(width,cross_depth,corner,height);
 translate([-spine/2,-span/2,0]) cube([spine,span/2-joint_l/2,height]);
 translate([-spine/2,-joint_l/2-.1,0]) cube([spine/2-joint_clear/2,joint_l+.1-joint_clear,height]);
 for(s=[-1,1]) hull() for(y=[-78,stop_y]) translate([s*stop_x,y,0]) cylinder(r=10,h=height);
 translate([8,cable_y-pod_half,0]) cube([cable_end-8,2*pod_half,height]);
 // Local square extensions ensure cap and fastener support at rounded corners.
 for(s=[-1,1]) at_sensor(s) translate([-cap_w/2-.5,-cap_l/2-.5,0]) cube([cap_w+1,cap_l+1,height]);
 }
 for(s=[-1,1]) at_sensor(s) sensor_cut();
 }
 // Local screw support pillars, end at Z12; full bottom contact.
 for(s=[-1,1]) at_sensor(s) cap_bosses();
 register();
 }
 for(s=[-1,1]) at_sensor(s) cap_pilots();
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
module sensor_preview(){color("silver") translate([0,-slot_l/2+.2,seat]) difference(){translate([-25.97/2,0,0]) cube([25.97,25.89,plate_t]);translate([-21.46/2,-e,-e]) cube([21.46,20.53,1.1]);}color("gray") translate([-18.07/2,-slot_l/2+.2,seat]) cube([18.07,20,plate_t]);color("gray") translate([0,-.2,seat-5.5]) cylinder(d=20,h=5.5);}
module half(show=true){frame();if(show){color("wheat") cover();for(s=[-1,1]) at_sensor(s) color("tan") sensor_cap();if($preview){for(s=[-1,1]) at_sensor(s) %sensor_preview();%color("green") translate([-7.75,pocket_y-11.9,height-pocket_h]) cube([15.5,23.8,4.1]);}}}
if(pose=="print"||pose=="half") frame();else if(pose=="cover") cover();else if(pose=="print_cover") translate([0,0,cover_z+cover_t]) rotate([180,0,0]) cover();else if(pose=="sensor_cap") translate([0,0,-cap_floor]) sensor_cap();else if(pose=="fit") half();else {color("orange") half();rotate([0,0,180]) color("wheat") half();}
