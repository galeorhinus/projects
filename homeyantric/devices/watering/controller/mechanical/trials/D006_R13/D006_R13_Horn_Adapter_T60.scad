// Design D | D-006 R13 T60 trial: insertion clearance and self-supporting collar; D-003 R09 unchanged.
// Source: v7.1f rdMakeRotor, rdMakeKnob, rdKeyProfile, rdTeardrop, rdGearLoop.
// All dimensions mm. No external libraries.
/* [Output] */
part="adapter"; // [print_set,rotor,adapter,assembly]
/* [Fastener and axial fit] */
// Trial: lower barrel only; retains screw bearing plane, removes unused recess skirt.
barrel_r=10.0;
barrel_notch_depth=1.2;
// Angle from vertical (60 degrees = 30 degrees above print bed).
collar_overhang_angle=60; // [45:1:60]
head_recess_depth=3.2;
central_head_intrusion=0.0; // distance BELOW adapter top; default assumes screw head above top
axial_clearance=1.6;
socket_af=8.15;
shaft_af=8.0;
entry_chamfer=0.5; // axial length and increase in half-width at socket entrance
/* [Hidden] */
$fn=96; eps=0.03;
adapter_z=32; adapter_h=14; shaft_shoulder=28.3; rotor_lift=1;
shaft_top=adapter_z+adapter_h-central_head_intrusion-axial_clearance;
engagement=shaft_top-adapter_z;
assert(entry_chamfer>0 && head_recess_depth+entry_chamfer<engagement);
assert(shaft_af/2+5.5/2<7); // nominal screw heads aligned with key flats
assert(socket_af/2+entry_chamfer<7-1.6); // preserve through-hole walls
assert(shaft_shoulder+rotor_lift<adapter_z);
assert(central_head_intrusion>=0 && engagement>head_recess_depth);
assert(axial_clearance>=rotor_lift+0.6-0.00001);
assert(socket_af>shaft_af && socket_af/2<7-1.6);
assert(head_recess_depth>0 && head_recess_depth<8);
echo(shaft_top=shaft_top, socket_insertion=engagement-head_recess_depth, straight_key_engagement=engagement-head_recess_depth-entry_chamfer, axial_clearance=axial_clearance, max_lift_clearance=axial_clearance-rotor_lift);
function polar(r,a)=[r*cos(a),r*sin(a)];
function inv(a)=180/PI*tan(a)-a;
function flank(r,rb,hp)=hp+inv(20)-inv(acos(min(1,rb/r)));
// Exact sampling sequence of v7.1f rdGearLoop, in degrees.
function gear_points(n,m,thin)=let(rp=m*n/2,rb=rp*cos(20),ra=rp+m,rf=rp-1.25*m,r0=max(rb,rf),pitch=360/n,hp=90/n-180/PI*thin/(2*rp),hb=flank(r0,rb,hp),ht=flank(ra,rb,hp))
 [for(k=[0:n-1]) each concat(
 [for(j=[0:3]) polar(rf,k*pitch-pitch/2+(pitch/2-hb)*j/3)],
 [for(j=[0:6]) let(r=r0+(ra-r0)*j/6) polar(r,k*pitch-flank(r,rb,hp))],
 [for(j=[1:3]) polar(ra,k*pitch-ht+2*ht*j/3)],
 [for(j=[1:6]) let(r=ra-(ra-r0)*j/6) polar(r,k*pitch+flank(r,rb,hp))],
 [for(j=[0:2]) polar(rf,k*pitch+hb+(pitch/2-hb)*j/3)])];

// Unique large chamfer faces +X (outlet datum), remaining corners 1 mm.
function key_points(w)=let(h=w/2) [[h,h-2.8],[h-2.8,h],[-h+1,h],[-h,h-1],[-h,-h+1],[-h+1,-h],[h-1,-h],[h,-h+1]];
module key(w,z0,z1){translate([0,0,z0])rotate([0,0,-45])linear_extrude(height=z1-z0)polygon(key_points(w));}
module cyl(d,z0,z1){translate([0,0,z0])cylinder(d=d,h=z1-z0);}
// Three cubic Bezier quarter arcs reproduce original teardrop tunnel.
function bez(p0,p1,p2,p3,t)=p0*pow(1-t,3)+p1*3*t*pow(1-t,2)+p2*3*t*t*(1-t)+p3*t*t*t;
function tear_p(a)=[2.75*cos(a),4.75+2.75*sin(a)];
function tear_t(a)=0.552284749831*2.75*[-sin(a),cos(a)];
function tear_points()=concat([[0,4.75+2.75*sqrt(2)]], [for(k=[0:2],j=[0:24]) let(a=135+90*k,b=a+90,t=j/25) bez(tear_p(a),tear_p(a)+tear_t(a),tear_p(b)-tear_t(b),tear_p(b),t)], [tear_p(405)]);
module tunnel(){multmatrix([[0,0,1,0],[1,0,0,0],[0,1,0,0],[0,0,0,1]])linear_extrude(height=14)polygon(tear_points());}
// Continuous indexed shaft directly from the unchanged seal journal.
module key_entry(){
 translate([0,0,head_recess_depth-eps])rotate([0,0,-45])
 linear_extrude(height=entry_chamfer+eps,scale=socket_af/(socket_af+2*entry_chamfer))
 polygon([for(p=key_points(socket_af)) p*(socket_af+2*entry_chamfer)/socket_af]);
}
module rotor(){difference(){union(){cyl(40,0,12);cyl(12,11.5,shaft_shoulder);key(shaft_af,shaft_shoulder-eps,shaft_top);}
  cyl(5.5,-.5,4.75);
  translate([14,0,0])rotate_extrude()polygon([[0,-.5],[2.25,-.5],[2.25,1],[2.75,2],[2.75,4.75],[0,4.75]]);
  tunnel();
  for(x=[0,14])translate([x,0,4.5])cylinder(r1=2.75,r2=0,h=2.75);
}}
// R13 trial: lower barrel begins at the original head-bearing plane.
// Gear profile retained; upper collar flares toward the gear.
module lower_barrel(){
 assert(barrel_r>=9.75 && barrel_r<=10.4);
 a=asin(.75/barrel_r);
 translate([0,0,head_recess_depth])linear_extrude(height=8.2-head_recess_depth)
 polygon(concat([for(j=[0:96])polar(barrel_r,a+(360-2*a)*j/96)],[[barrel_r-barrel_notch_depth,-.75],[barrel_r-barrel_notch_depth,.75]]));
}
// Operating Z44 corresponds to local Z12, print Z2.
// 0.03 mm overlap at the upper gear face ensures a connected solid.
module tapered_collar(){
 h=(12-10.5)/tan(collar_overhang_angle);
 assert(collar_overhang_angle>=45 && collar_overhang_angle<=60);
 assert(h<2);
 // Continuous revolved profile. Preserve top plane and 21 mm bed diameter.
 rotate_extrude($fn=96) polygon([[0,12-eps],[12,12-eps],[12,12],[10.5,12+h],[10.5,14],[0,14]]);
 echo(collar_taper_height=h, collar_print_bed_d=21, collar_gear_d=24);
}
module adapter(){difference(){union(){lower_barrel();translate([0,0,8])linear_extrude(height=4)polygon(gear_points(28,.8,.10));tapered_collar();}
  key_entry(); // tapered insertion lead-in
  key(socket_af,head_recess_depth,14+.5); // continuous indexed socket
  for(a=[45:90:315])rotate([0,0,a])translate([7,0,0])cyl(3.2,-.5,14.5);
}}
module adapter_print(){translate([0,0,14])rotate([180,0,0])adapter();}
module print_set(){rotor();translate([38,0,0])adapter_print();}
module assembly(){color("seagreen")rotor();color("salmon")translate([0,0,adapter_z])adapter();}
if(part=="print_set")print_set();else if(part=="rotor")rotor();else if(part=="adapter")adapter_print();else if(part=="assembly")assembly();
