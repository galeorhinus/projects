// Design S v0.1a | S001 R01 | provisional packaging / fit study, NOT release
// Design D H021 v7.2d pump interface adapted from native SCAD source.
// Original pump axis (44,0), lower plate Z=-8, translated to (0,0,0).
// Board lies in XZ plane, 90 degrees from Design D D015 YZ plane.
/* [Output] */
part="assembly"; // [assembly,S001,exploded]
show_pump=true;
show_board=true;
show_esp32=true;
show_flow_reserve=true;
/* [Protoboard - UNMEASURED] */
board_w=50;
board_l=75;
board_t=1.6;
board_gap=4; // board edge to nominal pump collar envelope (outer cage may be wider)
board_z=8;
board_hole_edge=3.5;
board_hole_d=3.3;
board_standoff=4;
/* [Pump interface - H021 nominal] */
lower_bore=34.9;
lower_outer=40;
lower_h=8;
upper_z=37; // H021 Z29 relative to lower plate Z-8
upper_h=15.5;
upper_outer=33.2;
upper_bore_low=29.2;
upper_bore_high=27.8;
upper_step=13.5;
retain_tabs=true;
/* [Frame] */
rail_w=9;
rail_depth=6;
cage_r=18.4;
cage_post_r=3.2;
/* [Hidden] */
$fn=96;
eps=.05;
// H021 full pump reference is an envelope, not measured detailed geometry.
pump_ref_d=33.2;
pump_ref_l=94.1;
pump_ref_z=1.9;
board_right=-(max(lower_outer/2,cage_r+cage_post_r)+board_gap);
board_left=board_right-board_w;
rail_x=[board_left+board_hole_edge,board_right-board_hole_edge];
rail_top=board_z+board_l-board_hole_edge+rail_w/2;
board_y=board_standoff;
// H021 lower snap tabs: original 18,138,258 plus packaging 42 degrees.
module lower_tab(a){rotate([0,0,a+42])rotate([90,0,0])linear_extrude(height=5.2,center=true)polygon([[14.95,0],[18.30,0],[18.30,1.9],[16.85,1.9]]);}
module ring(od,id,z,h){translate([0,0,z])difference(){cylinder(d=od,h=h);translate([0,0,-eps])cylinder(d=id,h=h+2*eps);}}
module post(a){rotate([0,0,a])hull(){translate([cage_r,0,0])cylinder(r=cage_post_r,h=lower_h);translate([cage_r-1.3,0,upper_z])cylinder(r=cage_post_r,h=upper_h);}}
module y_cyl(x,y,z,d,h){translate([x,y,z])rotate([-90,0,0])cylinder(d=d,h=h);}
module rails(){for(x=rail_x){translate([x-rail_w/2,-rail_depth,0])cube([rail_w,rail_depth,rail_top]);for(z=[board_z+board_hole_edge,board_z+board_l-board_hole_edge])y_cyl(x,-eps,z,rail_w,board_standoff+eps);}}
// Sloping brace in XZ plane, full-depth rail web. Keep board face unobstructed.
module brace(x0,z0,x1,z1,w=5){hull(){y_cyl(x0,-rail_depth,z0,w,rail_depth);y_cyl(x1,-rail_depth,z1,w,rail_depth);}}
module skeleton(){
 assert(board_w>2*board_hole_edge+rail_w && board_l>2*board_hole_edge+rail_w);
 assert(lower_outer>lower_bore && upper_outer>upper_bore_low && upper_bore_low>upper_bore_high);
 assert(upper_z>lower_h && upper_h>upper_step);
 union(){difference(){union(){
  ring(lower_outer,lower_bore,0,lower_h);
  ring(upper_outer,upper_bore_low,upper_z,upper_h);
  // Upper stepped shoulder added after main bore; H021 bore transition retained.
  ring(upper_outer,upper_bore_high,upper_z+upper_step,upper_h-upper_step);
  for(a=[60,180,300])post(a);
  rails();
  translate([rail_x[0]-rail_w/2,-rail_depth,0])cube([rail_x[1]-rail_x[0]+rail_w,rail_depth,5]);
  brace(rail_x[0],5,rail_x[1],rail_top-3);
  // Join nearest board rail to pump cage at both interfaces. Web is outside bore.
  translate([rail_x[1]-rail_w/2,-rail_depth,0])cube([-rail_x[1]+rail_w/2-18,rail_depth,lower_h]);
  hull(){translate([rail_x[1]-rail_w/2,-rail_depth,upper_z-12])cube([rail_w,rail_depth,4]);translate([-19,-rail_depth,upper_z])cube([4,rail_depth,5]);}
 }
 // Preserve lower aperture and upper bore where added struts/webs intersect.
 // Cut full lower aperture before adding original snap tabs.
 translate([0,0,-eps])cylinder(d=lower_bore,h=lower_h+eps);
 translate([0,0,lower_h])cylinder(d=pump_ref_d+0.4,h=upper_z-lower_h);
 translate([0,0,upper_z])cylinder(d=upper_bore_low,h=upper_step);
 translate([0,0,upper_z+upper_step])cylinder(d=upper_bore_high,h=upper_h-upper_step+eps);
 // Trim all underside geometry to print Z0.
 translate([-200,-200,-200])cube([400,400,200]);
 for(x=rail_x,z=[board_z+board_hole_edge,board_z+board_l-board_hole_edge])y_cyl(x,-rail_depth-eps,z,board_hole_d,rail_depth+board_standoff+2*eps);
 }
 if(retain_tabs)for(a=[18,138,258])lower_tab(a);
 }
}
module board_ref(){color([.65,.48,.22,.85])difference(){translate([board_left,board_y,board_z])cube([board_w,board_t,board_l]);for(x=rail_x,z=[board_z+board_hole_edge,board_z+board_l-board_hole_edge])y_cyl(x,board_y-eps,z,board_hole_d,board_t+2*eps);}}
module esp_ref(){ // E003: 63.79 overall observed, width 28 and body 57 listing only.
 x=board_left+6; z=board_z+board_l-57+1.2; y=board_y+board_t+8;
 color("black")for(i=[0,1])translate([x+1.3+i*25.4-1.2,board_y+board_t,z+2])cube([2.4,8,54]);
 color("seagreen")translate([x,y,z])cube([28,1.6,57]);
 color("silver")for(i=[0,1])translate([x+3+13*i,y+1.6,z-1])cube([9,3,8]);
 color("silver")translate([x+4,y+1.6,z+25])cube([20,3,23]);
 color([.2,.6,.2,.35])translate([x,y,z+57])cube([28,4,5.79]); // antenna envelope approximation only
}
module pump_ref(){ // Full envelope only. Intentionally overlaps stepped collar/tabs; not collision qualification.
 color([.65,.67,.70,.38])translate([0,0,pump_ref_z])cylinder(d=pump_ref_d,h=pump_ref_l);
}
module flow_reserve(){ // placeholder only; no sensor mounting or port placement approved.
 color([.25,.65,.95,.25])translate([board_left,-8,-22])cube([45,24,20]);
}
if(part=="S001")skeleton();
else if(part=="assembly"||part=="exploded"){
 color("slategray")skeleton();
 if(show_pump)translate([part=="exploded"?30:0,0,0])pump_ref();
 if(show_board)translate([0,part=="exploded"?18:0,0])board_ref();
 if(show_esp32)translate([0,part=="exploded"?36:0,0])esp_ref();
 if(show_flow_reserve)flow_reserve();
}else assert(false,"Unknown part");
