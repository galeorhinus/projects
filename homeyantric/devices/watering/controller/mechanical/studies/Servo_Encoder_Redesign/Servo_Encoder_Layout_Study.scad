// Design D serviceable servo/encoder layout study, 2026-12-07.
// ENVELOPES ONLY: not printable parts, no validated mount, no release increment.
// Dimensions in mm; original selector/servo elevations are references from H021.
/* [View] */
configuration="proposed"; // [proposed,existing]
encoder_retraction=0; // [0:0.5:10]
servo_lift=0; // [0:1:40]
show_pcb=true;
show_bridge=true;
show_old_shell=true;
show_references=true;
/* [Proposed gear pair] */
new_module=1.25;
new_teeth=26;
new_encoder_axis=132;
/* [Hidden] */
$fn=96;
old=configuration=="existing";
m=old?0.8:new_module;
nd=old?28:new_teeth;
ne=old?20:new_teeth;
a=old?120:new_encoder_axis;
c=m*(nd+ne)/2;
rd=m*(nd+2)/2;
re=m*(ne+2)/2;
shift=old?0:encoder_retraction;
// H021 involute sampling; used for visual tooth envelopes, not mesh qualification.
function polar(r,t)=[r*cos(t),r*sin(t)];
function inv(t)=180/PI*tan(t)-t;
function flank(r,rb,hp)=hp+inv(20)-inv(acos(min(1,rb/r)));
function gear_points(n,m,thin=.10)=let(rp=m*n/2,rb=rp*cos(20),ra=rp+m,rf=rp-1.25*m,r0=max(rb,rf),pitch=360/n,hp=90/n-180/PI*thin/(2*rp),hb=flank(r0,rb,hp),ht=flank(ra,rb,hp))
 [for(k=[0:n-1]) each concat(
 [for(j=[0:3]) polar(rf,k*pitch-pitch/2+(pitch/2-hb)*j/3)],
 [for(j=[0:6]) let(r=r0+(ra-r0)*j/6) polar(r,k*pitch-flank(r,rb,hp))],
 [for(j=[1:3]) polar(ra,k*pitch-ht+2*ht*j/3)],
 [for(j=[1:6]) let(r=ra-(ra-r0)*j/6) polar(r,k*pitch+flank(r,rb,hp))],
 [for(j=[0:2]) polar(rf,k*pitch+hb+(pitch/2-hb)*j/3)])];
module gear(n,z,h,phase){translate([0,0,z])rotate([0,0,phase])linear_extrude(h)polygon(gear_points(n,m));}
module encframe(){rotate([0,0,a])translate([c+shift,0,0])children();}
module box(x,y,z,dx,dy,dz){translate([x,y,z])cube([dx,dy,dz]);}
module pcb(){color("forestgreen")difference(){box(-11.5,-11.5,46.7,23,23,1.5);for(x=[-8,8],y=[-8,8])translate([x,y,46.6])cylinder(d=3.65,h=1.7);}color("black")box(-2,-2,45.2,4,4,1.5);}
module servo(){translate([0,0,servo_lift]){
 color("slategray")rotate([0,0,42])box(-10,-10,51.75,40,20,40.4);
 color("silver")translate([0,0,46])cylinder(d=19.89,h=2); // disc elevation illustrative
 color("salmon")translate([0,0,32])cylinder(d=24,h=8);
 color("orange")gear(nd,40,4,42);
 color("salmon")translate([0,0,44])cylinder(d=21,h=2);
}}
module encoder(){encframe(){
 color("orange")gear(ne,old?40.5:39.5,old?3:4,180-(180-nd*(a-42))/ne);
 color("tan")translate([0,0,34])cylinder(d=8,h=5.5);
 color("silver")translate([0,0,41.5])cylinder(d=3.99,h=2.58); // magnet envelope, not actual shape
 if(show_pcb)pcb();
 if(!old && show_bridge){
  // Envelope for outboard-supported removable PCB bridge. Not manufacturing CAD.
  color("seagreen",.65)box(-12,-22,29,41,44,5);
  color("seagreen",.65)for(y=[-14,14]){
   box(20,y-3,34,6,6,10.7);
   hull(){box(20,y-3,44.7,6,6,2);box(-11,y<0?-11:5,44.7,22,6,2);}
  }
 }
}}
if(show_references){
 color("steelblue",.35)translate([0,0,25])cylinder(d=58,h=4); // selector cover envelope only
 color("gray",.35)translate([44,0,-6.1])cylinder(r=16.6,h=94.1); // pump envelope
 color("royalblue",.45)rotate([0,0,42]){
  if(old)for(x=[-14.75,34.75],y=[-5,5])translate([x,y,34])cylinder(d=7,h=27.25);
  else for(y=[-5,5]){
   // Near servo screw axes are inside the larger gear sweep: bridge over it.
   box(-29,y-3.5,34,7,7,27.25);
   box(-29,y-3.5,48.5,17.75,7,12.75);
   translate([34.75,y,34])cylinder(d=7,h=27.25);
  }
 } // saddle envelopes only; short fasteners above gear, no through-bolts
}
if(show_old_shell)color("red",.15)translate([18.6625809,2.5905571,29])difference(){translate([-46.5,-31,0])cube([93,62,1]);translate([-45.5,-30,-.1])cube([91,60,1.2]);}
servo();encoder();
echo(configuration=configuration,gear_module=m,drive_teeth=nd,encoder_teeth=ne,centre=c,drive_od=2*rd,encoder_od=2*re);
echo(pcb_to_disc_radial=c-11.5-19.89/2,pcb_to_drive_tip=c-11.5-rd,tip_envelope_gap_retracted=c+shift-rd-re);
