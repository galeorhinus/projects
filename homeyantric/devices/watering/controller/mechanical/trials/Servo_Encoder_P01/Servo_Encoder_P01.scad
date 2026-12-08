// Design D servo/encoder P01: dry-fit prototype, not H021 release.
// mm; local x follows servo body, +y points toward encoder; assembly rotated 42 deg.
/* [Output] */
part="assembly"; // [assembly,service,base,ear_bridge,cartridge,pcb_bridge,drive,driven,axle,insert]
/* [Assembly] */
logical_angle=120; // [0:1:240]
mesh_adjust=0; // [0:0.05:0.5]
retract=0; // [0:0.5:5]
servo_lift=0; // [0:1:40]
show_servo=true;
show_pcb=true;
show_ear_bridge=true;
show_selector_reference=true;
/* [Hidden] */
$fn=96; eps=.03;
module_mm=1.25; teeth=26; pitch=360/teeth; c=32.5;
mounts=[[-11.5,-22],[23.5,-8],[5,24]];
function rot(p,a)=[p[0]*cos(a)-p[1]*sin(a),p[0]*sin(a)+p[1]*cos(a)];
mp=[for(p=mounts)rot(p,-42)];
clamps=[for(a=[45:90:315])rot([28*cos(a),28*sin(a)],-42)];
function polar(r,a)=[r*cos(a),r*sin(a)];
function inv(a)=180/PI*tan(a)-a;
function flank(r,rb,hp)=hp+inv(20)-inv(acos(min(1,rb/r)));
function gp(n,m,thin=.10)=let(rp=m*n/2,rb=rp*cos(20),ra=rp+m,rf=rp-1.25*m,r0=max(rb,rf),p=360/n,hp=90/n-180/PI*thin/(2*rp),hb=flank(r0,rb,hp),ht=flank(ra,rb,hp))
 [for(k=[0:n-1]) each concat([for(j=[0:3])polar(rf,k*p-p/2+(p/2-hb)*j/3)], [for(j=[0:6])let(r=r0+(ra-r0)*j/6)polar(r,k*p-flank(r,rb,hp))],[for(j=[1:3])polar(ra,k*p-ht+2*ht*j/3)],[for(j=[1:6])let(r=ra-(ra-r0)*j/6)polar(r,k*p+flank(r,rb,hp))],[for(j=[0:2])polar(rf,k*p+hb+(p/2-hb)*j/3)])];
function kp(w)=let(h=w/2)[[h,h-2.8],[h-2.8,h],[-h+1,h],[-h,h-1],[-h,-h+1],[-h+1,-h],[h-1,-h],[h,-h+1]];
module tube(d,z0,z1){translate([0,0,z0])cylinder(d=d,h=z1-z0);}
module at(p){translate([p[0],p[1],0])children();}
module bx(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module link(p,q,r1=5,r2=5){hull(){at(p)circle(r=r1);at(q)circle(r=r2);}}
module hex(af,z0,z1){translate([0,0,z0])cylinder(d=af/cos(30),h=z1-z0,$fn=6);}
module slot(x,y,z0,z1){hull()for(d=[-5.7,.4])at([x,y+d])tube(3.5,z0,z1);}
// D007 candidate. A ribbed base supports the servo saddle AND encoder cartridge.
// The near servo ear uses a removable bridge; no permanent structure in drive lift cylinder.
module base_outline(){union(){
 for(p=mp)at(p)circle(r=5.5);
 link(mp[0],mp[1],5.5,5.5); link(mp[1],mp[2],5.5,5.5);link(mp[2],mp[0],5.5,5.5);
 for(y=[-5,5]){link(mp[0],[-36,y],5.5,6);link(mp[1],[34.75,y],5.5,5.5);link(mp[2],[34.75,y],5.5,5.5);}
 for(s=[-1,1]){translate([s<0?-34:15.4,18])square([18.6,47]);link(s<0?mp[0]:mp[2],[s*27,21],5.5,7);}
 }}
module base(){difference(){union(){
 translate([0,0,29])linear_extrude(5)base_outline();
 bx(-42,-30,-10,10,33.8,54.25);
 for(y=[-5,5])at([34.75,y])tube(11,33.8,61.25);
 // tie the two far posts and keep the servo body side open
 bx(30.5,39,-5,5,33.8,61.25);
 } 
 tube(26,28.8,34.3);
 bx(-15.4,15.4,18,66,28.8,34.3);
 for(p=mp)at(p)tube(3.3,28.8,34.3);
 for(p=clamps)at(p)tube(6.5,28.8,34.3);
 at(rot([44,0],-42))tube(34.4,28.8,34.3); // reference pump keepout, no pump mount in P01
 for(y=[-5,5]){at([-36,y])tube(2.7,45.5,54.4);at([34.75,y])tube(2.7,52.3,61.4);}
 for(x=[-30,30],y=[c-6,c+16])at([x,y]){tube(3.4,28.8,34.2);hex(5.7,28.8,31.7);}
 }}
// Detachable near-ear bridge, M3 screws into tower and captive M3 nuts for servo ear.
module ear_bridge(){difference(){bx(-42,-10.5,-10,10,54.25,61.25);
 for(y=[-5,5]){at([-36,y])tube(3.4,54.1,61.4);at([-14.75,y]){tube(3.4,54.1,61.4);hex(5.7,54.1,57.25);}}
 }}
// Encoder cartridge, its centre is local (0,0). Lower tongue slides between base rails.
// Flanges sit at Z34; screw slots allow +5 mm retraction and +0.5 mm mesh adjustment.
module cartridge(){difference(){union(){
 bx(-15,15,-14,24,30.5,35.2);
 for(s=[-1,1]){bx(s<0?-34:14.5,s<0?-14.5:34,-14,24,34,38.5);
 for(y=[-8,8])at([s*23,y])tube(8,38.3,44.7);}
 }
 // Captive axle foot: bottom shoulder Z32, M3 countersunk fastener below.
 tube(6.25,32,35.4);tube(3.3,30.3,32.1);
 translate([0,0,30.48])cylinder(d1=6.5,d2=3.3,h=1.6);
 for(x=[-30,30],y=[-6,16])slot(x,y,33.8,38.7);
 for(x=[-23,23],y=[-8,8])at([x,y])tube(2.7,38.7,44.9);
 }}
// PCB support bridge: independent from the gear and axle, central sensor opening.
module pcb_bridge(){difference(){union(){
 for(y=[-8,8])bx(-27,27,y-3.5,y+3.5,44.7,46.7);
 for(x=[-23,23])bx(x-4,x+4,-11.5,11.5,44.7,46.7);
 for(x=[-8,8],y=[-8,8])at([x,y])tube(7,44.25,46.7);
 }
 for(x=[-23,23],y=[-8,8])at([x,y])tube(3.4,44.5,46.9);
 for(x=[-8,8],y=[-8,8])at([x,y])tube(2.2,44.1,46.9);
 }}
// Drive gear: bearing face Z35.2 unchanged; barrel-down print. 60 deg overhang from vertical.
module drive(){difference(){union(){
 h=(17.5-12)/tan(60);
 tube(24,35.2,40-h+eps);
 translate([0,0,40-h])cylinder(r1=12,r2=17.5,h=h);
 translate([0,0,40-eps])linear_extrude(4+eps)polygon(gp(teeth,module_mm));
 tube(21,44-eps,46);
 }
 // original indexed AF8.15 socket and 0.5 mm entry lead-in, original screw-hole PCD14
 translate([0,0,35.2-eps])rotate([0,0,-45])linear_extrude(.5+eps,scale=8.15/9.15)polygon([for(p=kp(8.15))p*(9.15/8.15)]);
 translate([0,0,35.7-eps])rotate([0,0,-45])linear_extrude(10.4)polygon(kp(8.15));
 for(a=[45:90:315])at(polar(7,a))tube(3.2,35.1,46.2);
 bx(10.8,18,-.75,.75,35.1,36.4);
 }}
// Driven gear: same tooth band Z40..44, enlarged journal, retaining head and insert seat.
module driven(){difference(){union(){tube(10,35.4,40.1);translate([0,0,40])linear_extrude(4)polygon(gp(teeth,module_mm));}
 tube(6.3,35.2,40.7);tube(9.4,40.5,41.5+eps);tube(11.4,41.5,44.2);
 }}
module axle(){difference(){union(){tube(6,32,40.63);tube(9,40.6,41.3);}tube(2.7,31.8,38);}}
module insert(){difference(){tube(11.2,41.5,44.1);tube(4.1,42.1,44.3);}}
module pcb_ref(){difference(){bx(-11.5,11.5,-11.5,11.5,46.7,48.2);for(x=[-8,8],y=[-8,8])at([x,y])tube(3.65,46.6,48.4);}bx(-2,2,-2,2,45.2,46.7);}
module servo_ref(){bx(-10,30,-10,10,51.75,92.15);bx(-17.5,-10,-10,10,61.25,64);bx(30,37.5,-10,10,61.25,64);tube(19.89,46,48);}
module selector_ref(){color("steelblue",.28)tube(58,25,29);color("gray",.5)tube(12,28.3,44.4);}
module assembly(service=false){
 shift=service?5:retract+mesh_adjust;lift=service?20:servo_lift; theta=120-logical_angle;
 if(show_selector_reference)selector_ref();
 color("steelblue")base();
 if(show_ear_bridge&&!service)color("royalblue")ear_bridge();
 if(show_ear_bridge&&service)translate([-12,0,13])color("royalblue")ear_bridge();
 translate([0,0,lift]){color("orange")rotate([0,0,theta])drive();if(show_servo)color("gray",.65)servo_ref();}
 translate([0,c+shift,0]){color("seagreen")cartridge();color("orange")rotate([0,0,pitch/2-theta])driven();color("tan")axle();color("purple")insert();color("silver")tube(3.99,42.1,44.08);color("green")pcb_bridge();if(show_pcb)color("forestgreen",.75)pcb_ref();}
 }
assert(retract+mesh_adjust<=5.5);
if(part=="assembly" || part=="service")rotate([0,0,42])assembly(part=="service");
else if(part=="base")translate([0,0,-29])base();
else if(part=="ear_bridge")translate([0,0,-54.25])ear_bridge();
else if(part=="cartridge")translate([0,0,-30.5])cartridge();
else if(part=="pcb_bridge")translate([0,0,46.7])rotate([180,0,0])pcb_bridge();
else if(part=="drive")translate([0,0,-35.2])drive();
else if(part=="driven")translate([0,0,44])rotate([180,0,0])driven();
else if(part=="axle")translate([0,0,41.3])rotate([180,0,0])axle();
else if(part=="insert")translate([0,0,-41.5])insert();
else assert(false,"unknown part");
