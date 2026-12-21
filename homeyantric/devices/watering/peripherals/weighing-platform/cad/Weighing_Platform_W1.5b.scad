// W1.5b | CAD REVIEW ONLY | sculpted sensor pods with retained W1.5a interfaces; no STL.
// Z0 bridge underside; Z-5 sensor crossbar underside; Z16 jug bearing plane. B shortened.
/* [View] */
pose="assembly"; // [assembly,assembly_no_cover,exploded,half_A,half_B,fit,insertion,section,print_45,print_45_B,cover,cover_underside,clearance_check,joint_check,tool_check,cover_check,cable_check,pcb_check,sensor_coupon_45,stop_section,cartridge,cartridge_print,cartridge_section,cartridge_check,cartridge_check_B,cover_check_B,sensor_insertion,wire_section]
show_hardware=true;
show_cover=true;
insertion_offset=22;
check_offset=0;
loaded_preview=false;
/* [Frame] */
width=100; cross_depth=48; corner=10; span=180; spine=28; height=16;
shorten_b=25; cross_drop=5; transition_run=5;
$half_shift=0; // internal local shift for short half
chamfer=8; joint_xs=[-22,35]; joint_z=4.5; joint_half_length=6;
lug_h=9; lug_w=10; lug_root_r=4; lug_corner=1.5; lug_chamfer=.5; joint_nut_af=5.8; joint_nut_depth=2.7; joint_bolt_len=12;
register_w_bottom=8; register_w_top=18.3; register_h=20;
register_root_r=6.5; register_max_z=6.5; register_max_w=18;
register_neck_z=13.5; register_neck_w=15;
register_root_outer=16; register_root_drop=6; register_wall_top=4;
register_top_chamfer=.75; // 45-degree inside and outside lead-in edges
register_span=86.5; register_cover_gap=1.5;
// Print-leading gussets: extend gradually from the spine to the side features.
lead_run=24; lead_floor=.4; lead_r=1.5;
// Lower retaining rails are non-load-bearing in operation; keep the upper bearing lands exact.
stop_transition=1.2;
/* [Sensor] */
sensor_x=32; sensor_y=-span/2; slot_w=26.4; slot_l=26.4; slot_h=1.15;
plate_w=25.97; plate_l=25.89; plate_t=.97; bearing_z=2.8; seat=bearing_z-slot_h;
relief_w=22.4; relief_h=2.3; // single relief, clearance candidate
closed_end_shelf_trim=.25; // upper closed-end relief only
foot_open_w=22; foot_d=20; foot_h=4.5;
gauge_h=7.63-plate_t-foot_h; // illustrative, not separately measured
mouth=sensor_x+13;
/* [Cartridge] */
cart_h=10; cart_bottom_w=31.6; cart_angle=5; cart_clear=.15;
cart_front=-4.1; cart_rear=26.4; cart_end_clear=.2;
cart_top_w=cart_bottom_w+2*cart_h*tan(cart_angle);
sensor_front=.0; // closed outer wall, rear-open slot
/* [Stops] */
stop_x=25; stop_y=-66; stop_bore=5.5; nut_af=8.3; nut_depth=4.3;
access_d=16; access_depth=5; stop_head_recess=3.5; stop_len=18; // preview candidate; verify stop adjustment and hardware
/* [Electronics] */
pocket_w=17; pocket_l=38; pocket_h=8;
cover_w=26.5; cover_l=40; cover_z=11; cover_t=4.5;
cover_skin=2; skirt_wall=1.5; boss_r=3.2; wire_entry_w=8; cable_relief_d=4.5;
cable_od=3.1; sleeve_od=4.7; cable_exit_d=3.4; sleeve_pocket_d=5;
sleeve_pocket_l=16; sleeve_start=10; sleeve_end=sleeve_start+sleeve_pocket_l;
cable_end=30; pod_half=9; channel_depth=5; bend_r=6;
wire_od=.67; wire_throat=.60; wire_gate_l=3; wire_flare=.35; wire_gate_floor=.8;
$fn=48; e=.02;
wind_w=28; wind_l=17; wind_depth=8; wind_post_r=3.5; wind_post_pitch=12; wind_post_recess=2.5;
wind_flange_r=4.5; wind_flange_t=1; wind_flange_ramp=1; wind_root_ramp=.5; wind_feed_run=6;
function sy()=sensor_y+$half_shift;
function oy()=sy()-cross_depth/2;
function sty()=stop_y+$half_shift;
function gate_y(f)=sy()+bend_r+(-pocket_l/2+1-sy()-bend_r)*f;
register_side_l=register_span/2-cover_l/2-register_cover_gap;
outer_y=sensor_y-cross_depth/2;
entry=width/2-mouth+1;
assert(relief_w<slot_w && slot_h>plate_t);
assert(cart_front<sensor_front && cart_rear>=slot_l);
assert(closed_end_shelf_trim>=0 && closed_end_shelf_trim<sensor_front-cart_front);
assert(chamfer<height && -outer_y+sensor_y-slot_w/2-chamfer>0,"Chamfer approaches sensor rail");
assert(stop_head_recess+nut_depth+access_depth<height+cross_drop,"Stop web vanished");
assert(shorten_b>=0 && span/2-shorten_b>cross_depth/2+cover_l/2);
assert(wind_w/2<mouth-cart_rear-cart_end_clear && wind_l+3<=cross_depth/2);
assert(wind_depth<height+cross_drop-cart_h);
assert(wind_depth-wind_post_recess>wind_flange_t+wind_flange_ramp+wind_root_ramp);
assert(wind_post_pitch>2*wind_flange_r && wind_w>wind_post_pitch+2*wind_flange_r);
module rounded2(w,l,r){hull() for(x=[-w/2+r,w/2-r]) for(y=[-l/2+r,l/2-r]) translate([x,y]) circle(r=r);}
module rounded(w,l,r,h){linear_extrude(height=h) rounded2(w,l,r);}
module at_sensor(s){scale([s,1,1]) translate([mouth,sy(),-cross_drop]) rotate([0,0,90]) children();}
// Reversed vertical taper: wider TOP, narrower bottom; constant along V.
// Cartridge slides horizontally along V; no axial wedge is implied.
module cart_profile(c=0,z0=0,z1=cart_h){polygon([
 [-cart_bottom_w/2-c-z0*tan(cart_angle),z0],
 [ cart_bottom_w/2+c+z0*tan(cart_angle),z0],
 [ cart_bottom_w/2+c+z1*tan(cart_angle),z1],
 [-cart_bottom_w/2-c-z1*tan(cart_angle),z1]]);}
module cart_prism(v0,v1,c=0,z0=0,z1=cart_h){translate([0,v1,0]) rotate([90,0,0]) linear_extrude(height=v1-v0) cart_profile(c,z0,z1);}
// Open-bottom receiving channel, roof is the positive load-bearing stop.
module cartridge_pocket(){
 cart_prism(-entry,cart_rear+cart_end_clear,cart_clear,-e,cart_h);
 // Rear wire riser connects to the existing top wiring trench.
 translate([0,cart_rear+1,seat+slot_h-e]) linear_extrude(height=height+cross_drop-seat-slot_h+2*e) rounded2(5,8,2.4);
}
module sensor_cut(){
 // Rear insertion (+V side). Closed outer end and chassis rear wall capture plate.
 translate([-slot_w/2,sensor_front,seat]) cube([slot_w,cart_rear-sensor_front+e,slot_h]);
 translate([-relief_w/2,sensor_front-closed_end_shelf_trim,bearing_z-e]) cube([relief_w,cart_rear-sensor_front+closed_end_shelf_trim+e,relief_h+e]);
 // Foot opening extends through rear so the intact sensor can slide in.
 translate([-foot_open_w/2,sensor_front,-e]) cube([foot_open_w,cart_rear-sensor_front+e,seat+e]);
}
module cartridge(){difference(){cart_prism(cart_front,cart_rear);sensor_cut();}}
// Closed outer face on bed, all sensor channels grow upward along V.
module cart_print(){translate([0,0,-cart_front]) rotate([90,0,0]) cartridge();}
module at_cart(s,b=false){translate([s*mouth,b?-(sensor_y+shorten_b):sensor_y,-cross_drop]) rotate([0,0,s*90]) children();}
module cart_at(s,offset=0,b=false){at_cart(s,b) translate([0,-offset,0]) cartridge();}
module sensor_nominal(offset=0,loaded=false){translate([0,offset,loaded?slot_h-plate_t:0]){
 translate([0,.2,seat]) difference(){translate([-plate_w/2,0,0]) cube([plate_w,plate_l,plate_t]);translate([-21.46/2,-e,-e]) cube([21.46,20.43+e,plate_t+2*e]);}
 translate([-18.07/2,.2,seat]) cube([18.07,20,plate_t]);
 translate([0,13,seat-foot_h]) cylinder(d=foot_d,h=foot_h);
 translate([-8,6,seat+plate_t]) cube([16,14,gauge_h]);
}}
module stop_cut(){for(s=[-1,1]) translate([s*stop_x,sty(),-cross_drop]){
 translate([0,0,-e]) cylinder(d=stop_bore,h=height+cross_drop+2*e);
 translate([0,0,-e]) cylinder(d=10.2,h=stop_head_recess-stop_transition+e);
 // Taper the head entry into the captive hex; leave nut bearing roof and fit unchanged.
 hull(){translate([0,0,stop_head_recess-stop_transition-e]) cylinder(d=10.2,h=e);
 translate([0,0,stop_head_recess-e]) union(){rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=e,$fn=6);cylinder(d=8.8,h=e);}}
 translate([0,0,stop_head_recess-e]) rotate([0,0,30]) cylinder(r=nut_af/sqrt(3),h=nut_depth+e,$fn=6);
 translate([0,0,height+cross_drop-access_depth]) cylinder(d=access_d,h=access_depth+e);
}}
module cover_outline(c=0){offset(delta=c) union(){rounded2(cover_w,cover_l,2);translate([(cable_end+7)/2,0]) rounded2(cable_end-7,2*pod_half,2); // flat cable exit at X30
}}
module axial(x0,x1,d){translate([x0,0,cover_z]) rotate([0,90,0]) cylinder(d=d,h=x1-x0);}
module cable_cut(flare=true){axial(7,sleeve_start+e,cable_exit_d);axial(sleeve_start,sleeve_end,sleeve_pocket_d);axial(sleeve_end-e,cable_end+1,cable_exit_d);if(flare) translate([cable_end-1,0,cover_z]) rotate([0,90,0]) cylinder(d1=cable_exit_d,d2=cable_exit_d+1.5,h=1.1);}
// Mirrored cover pilots: two per half, right pair close to cable collar.
cover_points=[[-10.5,-14],[-10.5,14],[22,-5],[22,5]];
module cover_screws(pilot=true){
 for(p=cover_points) if(!pilot || p[1]<0) translate([p[0],p[1],0]){
  if(pilot) translate([0,0,cover_z-5]) cylinder(d=2.1,h=5+e);
  else {translate([0,0,cover_z-e]) cylinder(d=2.8,h=cover_t+2*e);translate([0,0,cover_z+cover_t-2.6]) cylinder(d=4.8,h=2.7);}
 }
}
// Hollow underside: preserve screw bosses and the full-depth collar rib.
module cover_hollow(){translate([0,0,cover_z-e]) linear_extrude(height=cover_t-cover_skin+e) difference(){
 intersection(){rounded2(cover_w-2*skirt_wall,cover_l-2*skirt_wall,.5);translate([-cover_w,-cover_l]) square([cover_w+9.5,2*cover_l]);}
 for(p=cover_points) translate(p) circle(r=boss_r);
}}
// Open-ended radiused wire entries through the full skirt height.
module cover_entries(){for(s=[-1,1]) scale([1,s,1]) translate([0,0,cover_z-e]) linear_extrude(height=cover_t-cover_skin+e) hull(){
 translate([0,-cover_l/2-3]) circle(d=wire_entry_w);
 translate([0,-cover_l/2+5]) circle(d=wire_entry_w);
}}
module cover(){difference(){
 translate([0,0,cover_z]) linear_extrude(height=cover_t) cover_outline();
 cover_hollow();cover_entries();cable_cut();cover_screws(false);
}}
// W1.4i: HC02 snap-fit profile with R6.5 lower arc clipped at 8 mm trench.
// Z is relative to the bearing floor. Arc tangent fixed at X=9, Z=6.5.
// Keep lower exterior envelope; thicken upper wall outward and chamfer both top edges.
register_arc_cx=register_max_w/2-register_root_r;
register_arc_cz=register_max_z;
register_arc_clip_a=asin((register_w_bottom/2-register_arc_cx)/register_root_r);
register_outer_shoulder=14.65; // unchanged exterior half-width at Z+6.5
register_throat_z=register_h-register_top_chamfer;
assert(register_w_bottom>0 && register_w_top>0 && register_neck_w>0 && register_neck_w<min(register_max_w,register_w_top));
assert(register_max_z<register_neck_z && register_neck_z<register_throat_z);
assert(register_root_r>0 && register_root_r<=register_max_z && register_max_z<register_h);
assert(register_arc_cx<register_w_bottom/2 && register_w_bottom/2<register_max_w/2);
assert(register_arc_cz-register_root_r*cos(register_arc_clip_a)>=0);
assert(register_root_outer>=spine/2 && register_root_outer>=register_outer_shoulder);
assert(register_outer_shoulder>=register_max_w/2+register_wall_top);
assert(register_root_drop>0 && register_root_drop<height);
assert(register_cover_gap>.2 && register_side_l>0);
assert(register_top_chamfer>0 && 2*register_top_chamfer<register_wall_top);
assert(register_throat_z>register_max_z);
assert(register_w_top+2*register_wall_top<=spine);
function register_smooth(t)=t*t*(3-2*t);
function register_inner_neck(t)=register_max_w/2+(register_neck_w-register_max_w)/2*register_smooth(t);
function register_inner_entry(t)=register_neck_w/2+(register_w_top-register_neck_w)/2*register_smooth(t);
function register_outer_lower(t)=register_root_outer+(register_outer_shoulder-register_root_outer)*register_smooth(t);
function register_outer_upper(t)=register_outer_shoulder+(register_w_top/2+register_wall_top-register_outer_shoulder)*register_smooth(t);
module register_profile(){
 x0=register_w_bottom/2; r=register_root_r;
 polygon(concat(
  [[x0,-e],[register_root_outer,-e]],
  [for(i=[0:24]) let(t=i/24) [register_outer_lower(t),register_max_z*t]],
  [for(i=[1:32]) let(t=i/32) [register_outer_upper(t),register_max_z+(register_throat_z-register_max_z)*t]],
  [[register_w_top/2+register_wall_top-register_top_chamfer,register_h],
   [register_w_top/2+register_top_chamfer,register_h]],
  [for(i=[32:-1:0]) let(t=i/32) [register_inner_entry(t),register_neck_z+(register_throat_z-register_neck_z)*t]],
  [for(i=[31:-1:0]) let(t=i/32) [register_inner_neck(t),register_max_z+(register_neck_z-register_max_z)*t]],
  [for(i=[31:-1:1]) let(a=register_arc_clip_a+(90-register_arc_clip_a)*i/32)
   [register_arc_cx+r*sin(a),register_arc_cz-r*cos(a)]],
  [ [x0,register_arc_cz-r*cos(register_arc_clip_a)], [x0,0] ]
 ));
}
module register(){
 y0=-register_span/2;
 for(s=[-1,1]) scale([s,1,1]) union(){
  translate([0,y0+register_side_l,height]) rotate([90,0,0]) linear_extrude(height=register_side_l) register_profile();
  hull(){
   translate([spine/2-1,y0,height-register_root_drop]) cube([1,register_side_l,e]);
   translate([spine/2-1,y0,height-e]) cube([register_root_outer-spine/2+1,register_side_l,2*e]);
  }
 }
}
// Sweep circular channel with tangent quarter-circle bends, rounded junctions and ends.
module path2(p,d){for(i=[0:len(p)-2]) hull(){translate(p[i]) circle(d=d);translate(p[i+1]) circle(d=d);}}
// Short retention gates; open channel elsewhere for access and printability.
module wire_path(){translate([0,0,height-channel_depth]) linear_extrude(height=channel_depth+e) union(){
 for(s=[-1,1]) scale([s,1]) path2(concat([[mouth-cart_rear-1,sy()]], [for(a=[-90:10:0]) [bend_r-bend_r*sin(a+90),sy()+bend_r-bend_r*cos(a+90)]]),5);
 path2([[0,sy()+bend_r],[0,-pocket_l/2+1]],8);
}}
module gate_profile(w,asym=false){
 z0=height-channel_depth-e; z1=z0+wire_gate_floor; z2=height-wire_flare;
 lo=asym?w/2-wire_throat:-wire_throat/2;
 hi=asym?w/2:wire_throat/2;
 polygon([[-w/2,z0],[w/2,z0],[w/2,z1],[hi,z2],[min(w/2,hi+wire_flare),height+e],
 [lo-wire_flare,height+e],[lo,z2],[-w/2,z1]]);
}
module gate_windows(){
 for(s=[-1,1]) translate([s*11-wire_gate_l/2,sy()-3,height-channel_depth-e]) cube([wire_gate_l,6,channel_depth+2*e]);
 for(y=[gate_y(16/66),gate_y(40/66)]) translate([-5,y-wire_gate_l/2,height-channel_depth-e]) cube([10,wire_gate_l,channel_depth+2*e]);
}
module gate_voids(){
 // Across the crossbar, only the print-leading (-Y) wall narrows the throat.
 for(s=[-1,1]) translate([s*11-wire_gate_l/2,sy(),0]) rotate([90,0,90]) linear_extrude(height=wire_gate_l) gate_profile(5,true);
 // Along the spine, both side walls narrow symmetrically.
 for(y=[gate_y(16/66),gate_y(40/66)]) translate([0,y+wire_gate_l/2,0]) rotate([90,0,0]) linear_extrude(height=wire_gate_l) gate_profile(8);
}
// Jug-facing storage pocket with two recessed winding posts and a feeder to the trunk.
module winding_post(){
 ph=wind_depth-wind_post_recess;
 union(){
  translate([0,0,-e]) cylinder(r=wind_post_r,h=ph+e);
  cylinder(r1=wind_post_r+wind_root_ramp,r2=wind_post_r,h=wind_root_ramp);
  translate([0,0,ph-wind_flange_t-wind_flange_ramp]) cylinder(r1=wind_post_r,r2=wind_flange_r,h=wind_flange_ramp+e);
  translate([0,0,ph-wind_flange_t]) cylinder(r=wind_flange_r,h=wind_flange_t);
 }
}
module winding_cut(){
 wy=oy()+3+wind_l/2;
 difference(){
  translate([0,wy,height-wind_depth]) rounded(wind_w,wind_l,2,wind_depth+e);
  for(x=[-wind_post_pitch/2,wind_post_pitch/2])
   translate([x,wy,height-wind_depth]) winding_post();
 }
 // Slope from the deep pocket to the existing 5 mm trunk; retain its floor elsewhere.
 y0=wy+wind_l/2-1;
 hull(){
  translate([0,y0,height-wind_depth]) cylinder(d=5,h=wind_depth+e);
  translate([0,y0+wind_feed_run,height-channel_depth]) cylinder(d=5,h=channel_depth+e);
 }
 translate([0,0,height-channel_depth]) linear_extrude(height=channel_depth+e)
  path2([[0,y0+wind_feed_run],[0,sy()+bend_r]],5);
}
module wire_cut(){union(){difference(){wire_path();gate_windows();}intersection(){wire_path();gate_voids();}winding_cut();}}
// Exposed lugs, mirrored across Y=0. Right bolt clears the cable pod.
// Rounded plan profile with a small top chamfer. Keep the axial seating face flat.
module lug_outline(i){hull(){
 translate([joint_xs[i],0]) rounded2(lug_w,2*joint_half_length,lug_corner);
 translate([i==0?-12:cable_end-4,-2]) circle(r=lug_root_r);
}}
module joint_lugs(){for(i=[0:1]) intersection(){
 union(){linear_extrude(height=lug_h-lug_chamfer) lug_outline(i);
 hull(){translate([0,0,lug_h-lug_chamfer-e]) linear_extrude(height=e) lug_outline(i);
 translate([0,0,lug_h-e]) linear_extrude(height=e) offset(delta=-lug_chamfer) lug_outline(i);}}
 translate([-width/2,-joint_half_length,0]) cube([width,joint_half_length,lug_h+e]);
}}
// Continue the outlet past the lug. With the lower lug, this is a shallow open saddle.
module outlet_relief(){axial(cable_end-1,max(joint_xs)+lug_w/2+2,cable_relief_d);}
module joint_cut(){for(x=joint_xs) translate([x,-joint_half_length,joint_z]) rotate([-90,0,0]){
 translate([0,0,-e]) cylinder(d=3.4,h=joint_half_length+2*e);
 translate([0,0,-e]) rotate([0,0,30]) cylinder(r=joint_nut_af/sqrt(3),h=joint_nut_depth+e,$fn=6);
}}
// Axial tool envelope outside the exposed face, not part of printed geometry.
module joint_tool(){for(x=joint_xs) translate([x,-joint_half_length-e,joint_z]) rotate([90,0,0]) cylinder(d=8,h=20);}
module joint_hardware(){for(x=joint_xs) translate([x,-joint_half_length+joint_nut_depth,joint_z]) rotate([-90,0,0]){
 color("silver") translate([0,0,-3]) cylinder(d=5.5,h=3);
 color("silver") cylinder(d=3,h=joint_bolt_len);
 color("gray") translate([0,0,2*(joint_half_length-joint_nut_depth)]) difference(){rotate([0,0,30]) cylinder(r=5.5/sqrt(3),h=2.4,$fn=6);translate([0,0,-e]) cylinder(d=3,h=2.4+2*e);}
}}
// Long outer crossbar chamfer; axis X. Printing slope about X, not through sensor mouths.
module print_chamfer(){translate([-width/2-1,0,-cross_drop]) rotate([0,90,0]) linear_extrude(height=width+2) polygon([[e,oy()-e],[-chamfer-e,oy()-e],[e,oy()+chamfer+e]]);}
// Low planar lead-ins give side projections a gradual start in the 45-degree build.
// The tool cylinder starts at Z0.5, so the lug ramps stay below Z0.4.
module print_leads(){
 for(i=[0:1]) hull(){
  translate([i==0?-spine/2+lead_r:spine/2-lead_r,-joint_half_length-lead_run,0]) cylinder(r=lead_r,h=lead_floor);
  translate([joint_xs[i],-joint_half_length+lead_r,0]) cylinder(r=lug_w/2-1,h=lead_floor);
  translate([i==0?-spine/2+lead_r:spine/2-lead_r,-joint_half_length+lead_r,0]) cylinder(r=lead_r,h=lead_floor);
 }
 // Cable pod lead-in: tapered plan transition, below the cable and cover recess.
 hull(){
  translate([spine/2-lead_r,-pod_half-lead_run,0]) cylinder(r=lead_r,h=height-cover_t);
  translate([cable_end-2,-pod_half+2,0]) cylinder(r=2,h=height-cover_t);
  translate([spine/2-lead_r,-pod_half+2,0]) cylinder(r=lead_r,h=height-cover_t);
 }
}
// Sculpted crossbar plan: full-height sensor pods, tapered arms and separate winding pod.
// Intersect with the proven envelope; preserve its central print-leading edge.
pod_wall=3.5; pod_r=5; arm_r=9; winding_pod_wall=3;
module crossbar_outline(){
 intersection(){
  rounded2(width,cross_depth,corner);
  union(){
   translate([0,-cross_depth/2+15.5]) rounded2(wind_w+2*winding_pod_wall,31,3);
   // Pod reaches beyond original outboard edge; final intersection retains original mouth.
   for(s=[-1,1]) scale([s,1]) hull(){
    translate([34.5,0]) rounded2(35,cart_top_w+2*(cart_clear+pod_wall),pod_r);
    translate([0,0]) circle(r=arm_r);
   }
  }
 }
}
module base(){union(){
 translate([0,sy(),-cross_drop]) linear_extrude(height=height+cross_drop) crossbar_outline();
 translate([-spine/2,sy(),0]) cube([spine,-sy(),height]);
 // Continuous floorward taper into unchanged bridge, 45-degree nominal ramp.
 hull(){
  translate([-spine/2,sty()-1,-cross_drop]) cube([spine,1+e,cross_drop+e]);
  translate([-spine/2,sty()+transition_run,0]) cube([spine,e,e]);
 }
 // Keep the 28 mm spine; only local external lugs carry joint fasteners.
 joint_lugs();
 print_leads();
 for(s=[-1,1]) hull() for(y=[sty()-12,sty()]) translate([s*stop_x,y,-cross_drop]) cylinder(r=10,h=height+cross_drop);
 // Shared cable pod. Mirrored body has half the collar pocket on each side.
 translate([0,0,0]) linear_extrude(height=height) intersection(){translate([(cable_end+7)/2,0]) rounded2(cable_end-7,2*pod_half,2);translate([0,-pod_half]) square([cable_end,pod_half]);}
 register();
}}
module frame(b=false){let($half_shift=b?shorten_b:0) difference(){base();
 for(s=[-1,1]) at_sensor(s) cartridge_pocket();
 stop_cut();wire_cut();joint_cut();print_chamfer();
 translate([0,0,height-pocket_h]) linear_extrude(height=pocket_h+e) rounded2(pocket_w,pocket_l,1);
 translate([0,0,cover_z]) linear_extrude(height=height-cover_z+e) cover_outline(.2);
 cable_cut(false);outlet_relief();cover_screws();
}}
module stop_preview(b=false){let($half_shift=b?shorten_b:0) for(s=[-1,1]) translate([s*stop_x,sty(),-cross_drop]){
 // illustrative adjustment: head underside Z=-2.2, below frame but above loaded foot Z=-2.67.
 color("silver") translate([0,0,-2.2]) cylinder(d=8.5,h=5);
 color("silver") translate([0,0,2.8]) cylinder(d=5,h=stop_len);
 for(z=[stop_head_recess,height+cross_drop-access_depth]) color("gray") translate([0,0,z]) difference(){rotate([0,0,30]) cylinder(r=8/sqrt(3),h=4,$fn=6);translate([0,0,-e]) cylinder(d=5,h=4+2*e);}
}}
module half(offset=0,b=false){if(b) mirror([0,1,0]) frame(true);else frame();for(s=[-1,1]){
 color("seagreen") cart_at(s,offset,b);
 if(show_hardware) at_cart(s,b) translate([0,-offset,0]){%color("silver") sensor_nominal(0,loaded_preview);}
 }if(show_hardware) {if(b) mirror([0,1,0]) %stop_preview(true);else %stop_preview();}}
module electronics(lid=true){if(show_cover && lid) color("wheat") cover();if(show_hardware){%color("green") translate([-7.75,-11.9,height-pocket_h]) cube([15.5,23.8,4.1]);%color("#444444") axial(7,cable_end+20,cable_od);%color("#222222") axial(sleeve_start,sleeve_end,sleeve_od);}}
module assembly(offset=0,lid=true){color("orange") half(offset);color("wheat") half(offset,true);electronics(lid);if(show_hardware) %joint_hardware();}
// Each half rotates toward its own outer crossbar edge and accounts for the dropped feet.
module print45(b=false){translate([0,0,(-outer_y-(b?shorten_b:0)+cross_drop-chamfer)/sqrt(2)]) rotate([b?-45:45,0,0]) if(b) mirror([0,1,0]) frame(true);else frame();}
if(pose=="half_A") frame();
else if(pose=="half_B") mirror([0,1,0]) frame(true);
else if(pose=="fit") half();
else if(pose=="insertion") assembly(insertion_offset);
else if(pose=="section") {color("orange") intersection(){frame();translate([sensor_x-1,sensor_y-24,-5]) cube([2,48,height+10]);}color("seagreen") intersection(){cart_at(1);translate([sensor_x-1,sensor_y-24,-5]) cube([2,48,height+10]);}}
else if(pose=="cartridge") cartridge();
else if(pose=="sensor_insertion") {color("seagreen") cartridge();color("silver") sensor_nominal(insertion_offset,loaded_preview);}
else if(pose=="wire_section") {color("orange") intersection(){frame();translate([-16,-45,10]) cube([32,2,7]);}color("orange") intersection(){frame();translate([10,-94,10]) cube([2,10,7]);}}
else if(pose=="cartridge_print") cart_print();
else if(pose=="cartridge_section") intersection(){cartridge();translate([-20,12,-1]) cube([40,2,cart_h+2]);}
else if(pose=="cartridge_check") intersection(){frame();for(s=[-1,1]) cart_at(s,check_offset);}
else if(pose=="cartridge_check_B") intersection(){mirror([0,1,0]) frame(true);for(s=[-1,1]) cart_at(s,check_offset,true);}
else if(pose=="cover_check_B") intersection(){mirror([0,1,0]) frame(true);cover();}
else if(pose=="print_45") print45();
else if(pose=="print_45_B") print45(true);
else if(pose=="sensor_coupon_45") translate([0,0,(-outer_y+cross_drop-chamfer)/sqrt(2)]) rotate([45,0,0]) intersection(){frame();translate([mouth-slot_l-5,outer_y,-cross_drop-e]) cube([width/2-mouth+slot_l+5, cross_depth,height+cross_drop+e]);}
else if(pose=="stop_section") intersection(){frame();translate([stop_x-1,stop_y-10,-cross_drop-e]) cube([2,20,height+cross_drop+e]);}
else if(pose=="cover") cover();
else if(pose=="cover_underside") translate([0,0,cover_z+cover_t]) rotate([180,0,0]) cover();
else if(pose=="assembly_no_cover") assembly(0,false);
else if(pose=="exploded") {color("orange") translate([0,-8,0]) frame();color("wheat") translate([0,8,0]) mirror([0,1,0]) frame(true);color("gray") translate([0,0,25]) cover();for(s=[-1,1]){color("seagreen") translate([0,-8,0]) cart_at(s,22);color("seagreen") translate([0,8,0]) cart_at(s,22,true);}}
else if(pose=="clearance_check") intersection(){cartridge();sensor_nominal(check_offset,loaded_preview);}
else if(pose=="joint_check") intersection(){frame();mirror([0,1,0]) frame(true);}
else if(pose=="tool_check") intersection(){frame();joint_tool();}
else if(pose=="cover_check") intersection(){frame();cover();}
else if(pose=="cable_check") intersection(){union(){frame();mirror([0,1,0]) frame(true);cover();} axial(sleeve_end+.1,max(joint_xs)+lug_w/2+3,cable_od);}
else if(pose=="pcb_check") intersection(){cover();translate([-7.75,-11.9,height-pocket_h]) cube([15.5,23.8,4.1]);}
else assembly();
