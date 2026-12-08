// Design D compact axial study C01 — candidate geometry, not a release.
// mm. Keep H021 hydraulic datum; gear sleeve and flange one piece.
/* [Output] */
part="assembly"; // [assembly,section,service,packaging,rotor,adapter,driven,axle,insert]
/* [Layout] */
servo_angle=42;
packaging_layout=6; // [0:Standard lower horizontal,1:Standard upper horizontal,2:Standard portrait,3:Standard landscape,4:Compact lower horizontal,5:Compact upper horizontal,6:Compact portrait,7:Compact landscape]
view="iso"; // [iso,plan,front,right]
encoder_angle=90;
retraction=0; // [0:0.5:4]
servo_lift=0; // [0:1:40]
logical_angle=120; // [0:1:240]
rotor_lift=0; // [0:0.1:1]
show_selector=true;
show_mount_envelopes=true;
show_original_shell=true;
show_pump=true;
/* [Hidden] */
$fn=96; eps=.03;
use <../../lib/Design_D_v7_1o_Rotor_Horn_Adapter.scad>
use <../../lib/Design_D_v7_2d_Encoder_Hardware.scad>
use <../../lib/Design_D_v7_1z_Keyed_Selector_Assembly.scad>
// Sampled rectangular envelope presets: servo, encoder, pump, board centre, dimensions,
// bottom Z, power centre, dimensions, bottom Z, shell XY min/max. Z shell -41..104.
layouts=[
 [42,90,[44,0],[20,50],[92,45,25],-35,[0,50],[45,30,20],5,[-28,-28.5],[68,74.5]],
 [90,0,[-5,-45],[40,-15],[45,92,25],48,[40,-45],[45,30,20],-35,[-28,-66.6],[66.0126,40.25]],
 [42,90,[44,0],[-45,5],[25,45,92],-36,[-35,20],[45,30,20],65,[-59.5,-28.5],[66.0126,38]],
 [42,90,[44,0],[20,45],[92,25,45],-36,[45,40],[45,30,20],78,[-28,-28.5],[69.5,59.5]],
 [42,90,[44,0],[20,45],[78,36,20],-35,[35,45],[45,30,20],5,[-28,-28.5],[66.0126,65]],
 [42,90,[44,0],[15,-40],[78,36,20],48,[35,-40],[45,30,20],-35,[-28,-60],[66.0126,34.523846]],
 [42,90,[44,0],[-40,-5],[20,36,78],-36,[-35,0],[30,45,20],78,[-52,-28.5],[66.0126,34.523846]],
 [42,90,[44,0],[15,45],[78,20,36],0,[35,40],[45,30,20],-35,[-28,-28.5],[66.0126,57]]
];
pack=part=="packaging"; r=layouts[packaging_layout];
sa=pack?r[0]:servo_angle; ea=pack?r[1]:encoder_angle; pump_pos=pack?r[2]:[44,0];
carrier_out=pack&&packaging_layout<4?16:12;
$vpr=view=="plan"?[0,0,0]:view=="front"?[90,0,0]:view=="right"?[90,0,90]:[62,0,35];
// use explicit local helpers to avoid library module name collisions.
function cp(r,a)=[r*cos(a),r*sin(a)];
function ci(a)=180/PI*tan(a)-a;
function cf(r,rb,hp)=hp+ci(20)-ci(acos(min(1,rb/r)));
function cg(n=20,m=1,thin=.10)=let(rp=m*n/2,rb=rp*cos(20),ra=rp+m,rf=rp-1.25*m,r0=max(rb,rf),p=360/n,hp=90/n-180/PI*thin/(2*rp),hb=cf(r0,rb,hp),ht=cf(ra,rb,hp)) [for(k=[0:n-1])each concat([for(j=[0:3])cp(rf,k*p-p/2+(p/2-hb)*j/3)],[for(j=[0:6])let(r=r0+(ra-r0)*j/6)cp(r,k*p-cf(r,rb,hp))],[for(j=[1:3])cp(ra,k*p-ht+2*ht*j/3)],[for(j=[1:6])let(r=ra-(ra-r0)*j/6)cp(r,k*p+cf(r,rb,hp))],[for(j=[0:2])cp(rf,k*p+hb+(p/2-hb)*j/3)])];
function ck(w)=let(h=w/2)[[h,h-2.8],[h-2.8,h],[-h+1,h],[-h,h-1],[-h,-h+1],[-h+1,-h],[h-1,-h],[h,-h+1]];
module cz(d,z0,z1){translate([0,0,z0])cylinder(d=d,h=z1-z0);}
module cb(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module ckey(w,z0,z1){translate([0,0,z0])rotate([0,0,-45])linear_extrude(z1-z0)polygon(ck(w));}
// Unchanged R09 rotor except +5 mm indexed key, top Z49.4.
module extended_rotor(){union(){rotor();ckey(8,44.4-eps,49.4);}}
// Upper flange top-entry M3 pilot concept; verify disc and servo head clearance.
// Full torque path remains continuous keyed neck, no holes through gear.
module compact_adapter(){difference(){union(){
 cz(13,32,47+eps);cz(24,47,51);
 translate([0,0,36])linear_extrude(4)polygon(cg());
 translate([0,0,40-eps])cylinder(r1=11,r2=6.5,h=4.5/tan(60)+eps);
 }
 translate([0,0,32-eps])rotate([0,0,-45])linear_extrude(.5+eps,scale=8.15/9.15)polygon([for(p=ck(8.15))p*(9.15/8.15)]);
 ckey(8.15,32.5-eps,51.2);
 for(a=[45:90:315])translate([7*cos(a),7*sin(a),0])cz(2.7,47.5,51.2);
 }}
// 3.5 mm driven face, 0.5 mm clearance to drive taper. H021 insert retained.
module compact_driven(){difference(){union(){cz(8,33.7,36.1);translate([0,0,36])linear_extrude(3.5)polygon(cg());}
 cz(4.3,33.5,36.65);cz(5.8,36.6,37.5+eps);cz(7.7,37.5,39.7);
 }}
// Axle reference candidate, seated at Z33.5; retention pilot from below.
module compact_axle(){difference(){union(){cz(4,33.5,36.63);cz(5.5,36.6,37.3);}cz(2.2,33.3,36.0);}}
module magnet_insert_ref(){translate([0,0,37.5])insert();}
module pcb(){difference(){cb(-11.5,11.5,-11.5,11.5,42.7,44.2);for(x=[-8,8],y=[-8,8])translate([x,y,0])cz(3.65,42.6,44.3);}cb(-2,2,-2,2,41.2,42.7);}
// Mount reservations only: no printable bracket asserted.
module cservo(){rotate([0,0,sa]){cb(-10,30,-10,10,56.75,97.15);cb(-17.5,-10,-10,10,66.25,69);cb(30,37.5,-10,10,66.25,69);}cz(19.89,51,53);}
module cassembly(service=false){
 shift=service?4:retraction; lift=service?20:servo_lift; theta=162-logical_angle;
 if(show_selector){color("steelblue",.6)study_frame();color("steelblue",.8)study_cover();color("steelblue",.8)stator_full();}
 color("mediumpurple")translate([0,0,rotor_lift])rotate([0,0,theta])extended_rotor();
 translate([0,0,lift]){color("orange")rotate([0,0,theta])compact_adapter();color("gray",.65)cservo();
 // Heads assumed Ø5.5 × 2.5 above disc, not measured hardware.
 color("silver")rotate([0,0,theta])for(a=[45:90:315])translate([7*cos(a),7*sin(a),0])cz(5.5,53,55.5);}
 rotate([0,0,ea])translate([20+shift,0,0]){
 color("orange")rotate([0,0,180+9+ea-theta])compact_driven();
 color("tan")compact_axle();color("purple")magnet_insert_ref();color("silver")cz(3.99,38.1,40.08);color("seagreen",.75)pcb();
 if(show_mount_envelopes){color([.2,.65,.35,.25]){cb(-8,carrier_out,-16.5,16.5,29,33.5);for(y=[-14,14])translate([0,y,0])cz(5,33.5,42.7);for(y=[-8,8])cb(-8,8,y-2.5,y+2.5,40.7,42.7);}}
 }
 if(show_mount_envelopes)color([.15,.4,.8,.25])rotate([0,0,sa])for(x=[-14.75,34.75],y=[-5,5])translate([x,y,0])cz(7,29,66.25);
 if(show_pump)color("gray",.4)translate([pump_pos[0],pump_pos[1],0])cz(33.2,-6.1,88);
 if(show_original_shell&&!pack)color([.5,.5,.5,.2])translate([18.6625809,2.5905571,-48])difference(){translate([-46.5,-31,0])cube([93,62,149]);translate([-45.5,-30,0])cube([91,60,149]);}
}
module reserve(xy,d,z){translate([xy[0]-d[0]/2,xy[1]-d[1]/2,z])cube(d);}
module package(){
 cassembly();
 color([.15,.6,.35,.45])reserve(r[3],r[4],r[5]);
 color([.6,.4,.8,.45])reserve(r[6],r[7],r[8]);
 color([.4,.4,.4,.12])translate([pump_pos[0],pump_pos[1],0])cz(39.2,-28,88);
 color([.25,.45,.8,.12])cz(50,-38,-8);
 if(show_original_shell)color([.5,.5,.5,.2])difference(){cb(r[9][0],r[10][0],r[9][1],r[10][1],-41,104);cb(r[9][0]+1,r[10][0]-1,r[9][1]+1,r[10][1]-1,-41,104);}
 echo(packaging_layout=packaging_layout,shell=[r[10][0]-r[9][0],r[10][1]-r[9][1],145]);
}
if(part=="packaging")package();
else if(part=="assembly"||part=="service")cassembly(part=="service");
else if(part=="section")intersection(){cassembly();rotate([0,0,ea])cb(-100,100,-100,0,-100,150);}
else if(part=="rotor")extended_rotor();
else if(part=="adapter")translate([0,0,51])rotate([180,0,0])compact_adapter();
else if(part=="driven")translate([0,0,39.5])rotate([180,0,0])compact_driven();
else if(part=="axle")translate([0,0,37.3])rotate([180,0,0])compact_axle();
else if(part=="insert")insert();
else assert(false,"unknown part");
echo(gear_od=22,centres=20,neck=13,flange=24,gear_band=[36,40],driven_band=[36,39.5],pcb=[42.7,44.2],shaft_top=49.4,servo_top=97.15,straight_engagement=16.9,axial_gap=1.6-rotor_lift);
