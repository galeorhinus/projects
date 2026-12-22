// EC P11-T01 — temporary installation base, mm; dry-fit only.
// Standalone source. P11 baseline blob 812db727c145503340c810bb3c555a5243aadbd9.
// Reservoir +X right, +Y back, +Z up; mounting top Z=0 in installed mode.
// Print top face down; flip the printed part before installing components.
/* [View] */
pose="print"; // [print,installed]
include_dip_collar=false; // optional full P11 collar; use bench blocks if enabled
/* [Test base] */
deck_t=3;
corner_r=3;
bench_pad_d=10;
bench_pads=true;
/* [Hidden] */
$fn=96;
e=.02;
// Exact P11 controller footprint and fixed installation transform.
core_X=-57.4;
core_Y=-22.75;
left_y=36.6;
right_y=-49;
front_z=-47;
back_z=100;
xmin=core_X-left_y;
xmax=core_X-right_y;
ymin=core_Y+front_z;
ymax=core_Y+back_z;
base_w=xmax-xmin;
base_l=ymax-ymin;
center_xy=[(xmin+xmax)/2,(ymin+ymax)/2];
// Exact P11 mounting sites in native (y,z). Do not change for T01.
core_sites=[[-9.5,-5],[9.5,-5],[-13,31.5],[5,31.5]];
pump_sites=[[-8,6],[-8,17],[-8,40],[-8,51]];
rail_sites=[[-41,21],[-41,85]];
mount_sites=concat(core_sites,pump_sites,rail_sites);
function lid_xy(p)=[core_X-p[0],core_Y+p[1]];
boss_d=9;
boss_depth=9;
pilot_d=2.6;
pilot_depth=6;
// P11 dip tube location: pump inlet at y16,z-8.1; lead3 and R28.
collar_xy=[core_X-16,core_Y-8.1-3-28];
collar_d=15;
collar_depth=23;
dip_bore=10.5;
bench_sites=[for(x=[xmin+7,xmax-7],y=[ymin+7,ymax-7])[x,y]];
module rounded_rect(w,l,r){offset(r=r)square([w-2*r,l-2*r],center=true);}
module installation_base(){
 difference(){
  union(){
   translate([center_xy[0],center_xy[1],-deck_t])linear_extrude(deck_t)rounded_rect(base_w,base_l,corner_r);
   for(p=mount_sites)let(q=lid_xy(p))translate([q[0],q[1],-boss_depth])cylinder(d=boss_d,h=boss_depth-deck_t+e);
   if(bench_pads)for(q=bench_sites)translate([q[0],q[1],-boss_depth])cylinder(d=bench_pad_d,h=boss_depth-deck_t+e);
   if(include_dip_collar)translate([collar_xy[0],collar_xy[1],-collar_depth])cylinder(d=collar_d,h=collar_depth-deck_t+e);
  }
  // Blind pilots replicate actual P11 lid: 6 deep from mounting face.
  for(p=mount_sites)let(q=lid_xy(p))translate([q[0],q[1],-pilot_depth])cylinder(d=pilot_d,h=pilot_depth+e);
  translate([collar_xy[0],collar_xy[1],-(include_dip_collar?collar_depth:deck_t)-e])cylinder(d=dip_bore,h=(include_dip_collar?collar_depth:deck_t)+2*e);
 }
}
assert(deck_t>0 && deck_t<boss_depth);
assert(pilot_depth<boss_depth);
assert(len(mount_sites)==10);
echo("P11-T01 installed footprint X,Y",base_w,base_l);
echo("P11-T01 pilot XY",[for(p=mount_sites)lid_xy(p)]);
echo("P11-T01 dip XY",collar_xy);
echo("Dry-fit fixture only; no water or powered operation; use blocks for dip tube clearance");
if(pose=="installed")installation_base();
else translate([-center_xy[0],center_xy[1],0])rotate([180,0,0])installation_base();
