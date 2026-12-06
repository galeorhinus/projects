// Design D v7.2d-SCAD | H021 | physically fit-confirmed stem diameters
// D016 R03, D017 R02, D018 R02, D019 R02; mm.
/* [Output] */
part="print_set"; // [print_set,gear_insert_print_set,gear,axle,insert,pin,pins,assembly]
/* [Gear] */
gear_module=0.8;
gear_teeth=20;
tooth_thinning=0.10;
gear_bore=4.30;
/* [Axle] */
axle_journal=4.0;
axle_stem=3.40;
/* [Magnet insert] */
insert_od=7.55;
insert_recess_d=7.70;
magnet_pocket_d=4.10;
insert_floor=0.60;
magnet_pocket_depth=2.00;
/* [PCB retaining pins] */
pin_stem_d=2.35;
pin_shoulder_d=3.50;
pin_head_d=5.50;
/* [Hidden] */
$fn=96; eps=0.03;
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
module tube_z(d,z0,z1){translate([0,0,z0])cylinder(d=d,h=z1-z0);}
// Local Z=0 at hub bottom (assembly Z35.4).
module gear(){difference(){union(){tube_z(8,0,5.3);translate([0,0,5.1])linear_extrude(height=3)polygon(gear_points(gear_teeth,gear_module,tooth_thinning));}tube_z(gear_bore,-.2,5.3);tube_z(5.8,4.9,6.3);tube_z(insert_recess_d,6.1,8.3);}}
// Print tooth face down; pocket remains accessible after printing.
module gear_print(){translate([0,0,8.1])rotate([180,0,0])gear();}
// Head down; head top at assembly Z41.3, journal ends at Z40.6.
module axle(){union(){tube_z(5.5,0,.9);tube_z(axle_journal,.7,6.1);tube_z(axle_stem,6.0,10.4);}}
module insert(){difference(){cylinder(d=insert_od,h=insert_floor+magnet_pocket_depth);tube_z(magnet_pocket_d,insert_floor,insert_floor+magnet_pocket_depth+eps);}}
module pin(){union(){tube_z(pin_head_d,0,1);tube_z(pin_shoulder_d,1-eps,2.5);tube_z(pin_stem_d,2.5-eps,6.5);}}
module pins(){for(i=[0:3])translate([i*9,0,0])pin();}
module gear_insert_print_set(){gear_print();translate([16,0,0])insert();}
module print_set(){gear_print();translate([15,0,0])axle();translate([24,0,0])insert();translate([-8,15,0])pins();}
module assembly(){color("orange")gear();color("tan")translate([0,0,5.9])rotate([180,0,0])axle();color("purple")translate([0,0,6.1])insert();color("silver")tube_z(3.99,6.1+insert_floor,6.1+insert_floor+1.98);color("gold")for(x=[-8,8],y=[-8,8])translate([x,y,13.8])rotate([180,0,0])pin();}
if(part=="print_set")print_set();else if(part=="gear_insert_print_set")gear_insert_print_set();else if(part=="gear")gear_print();else if(part=="axle")axle();else if(part=="insert")insert();else if(part=="pin")pin();else if(part=="pins")pins();else if(part=="assembly")assembly();
