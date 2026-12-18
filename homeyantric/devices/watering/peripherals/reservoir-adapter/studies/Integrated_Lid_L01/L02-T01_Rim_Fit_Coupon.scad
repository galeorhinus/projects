// L02-T01 | temporary full-perimeter rim fit test | mm
// Owner-reported top 220 x 155; wall 2.4. Exterior datum assumed.
// R20 and taper are inherited provisional L01 profile, NOT measurements.
// Passive double-lip test only; no lid surface, funnel, retention or equipment.
// Print top seating face down; do not use as a functional lid.
/* [Reservoir rim] */
rim_w=155;
rim_l=220;
rim_r=20;
rim_wall=2.4;
rim_taper_x=.066;
rim_taper_y=.080;
/* [Fit allowances] */
rim_clear=.5; // per side of each surface
lip_t=2;
lip_depth=10;
top_t=2;
outer_extra=.5;
/* [Hidden] */
$fn=96;
e=.02;
assert(rim_r>rim_wall+rim_clear+lip_t);
assert(lip_depth>0 && rim_clear>=0 && lip_t>0 && top_t>0);
function w(d,z)=rim_w+2*d-2*rim_taper_x*z;
function l(d,z)=rim_l+2*d-2*rim_taper_y*z;
// Provisional R20 rounded profile, scaled through the short taper.
module rr(w,l,r){
 hull() for(x=[-w/2+r,w/2-r],y=[-l/2+r,l/2-r])
  translate([x,y]) circle(r=r);
}
module outline(d=0,z=0) { rr(w(d,z),l(d,z),rim_r+d); }
module lip(outer,inner){
 // Scale each ring together to avoid Boolean slivers; 2 mm top wall,
 // slightly reduced wall thickness at the free end.
 translate([0,0,top_t-e])
 linear_extrude(height=lip_depth+e,slices=1,
  scale=[w(outer,lip_depth)/w(outer,-e),l(outer,lip_depth)/l(outer,-e)])
 difference(){outline(outer,-e);outline(inner,-e);}
}
outer_of_outer=rim_clear+lip_t;
inner_of_outer=rim_clear;
outer_of_inner=-rim_wall-rim_clear;
inner_of_inner=outer_of_inner-lip_t;
module coupon(){
 union(){
  // Minimal annular bridge spans the tank wall; center fully open.
  linear_extrude(height=top_t) difference(){
   outline(outer_of_outer+outer_extra);
   outline(inner_of_inner-.3); // slight inward web overlap for robust union
  }
  lip(outer_of_outer,inner_of_outer);
  lip(outer_of_inner,inner_of_inner);
 }
}
coupon();
