// C01 dry-fit mount trial; unpowered fit only. mm; original H021 hydraulic datum.
/* [Output] */
part="assembly"; // [assembly,service,base,ear_bridge,cartridge,pcb_bridge,rotor,adapter,driven,axle,insert]
logical_angle=120;
retract=0; // [0:0.5:4]
servo_lift=0;
show_hardware=true;
show_selector=true;
/* [Hidden] */
$fn=96; e=.03;
use <../../studies/Compact_Axial_Separation/Compact_Axial_Study.scad>
use <../../lib/Design_D_v7_1z_Keyed_Selector_Assembly.scad>
use <../../lib/Design_D_v7_2d_Encoder_Hardware.scad>
sa=42; ea=105; c=20;
pts=[[-11.5,-22],[23.5,-8],[5,24]];
function rr(p,a)=[p[0]*cos(a)-p[1]*sin(a),p[0]*sin(a)+p[1]*cos(a)];
function ep(p)=rr([c+p[0],p[1]],ea);
function sp(p)=rr(p,sa);
mp=let(p=rr(pts[2],-ea))[p[0]-c,p[1]];
module eb(s=0){rotate([0,0,ea])translate([c+s,0,0])children();}
module bb(x0,x1,y0,y1,z0,z1){translate([x0,y0,z0])cube([x1-x0,y1-y0,z1-z0]);}
module cc(p,d,z0,z1){translate([p[0],p[1],z0])cylinder(d=d,h=z1-z0);}
module hex(p,af,z0,z1){translate([p[0],p[1],z0])cylinder(d=af/cos(30),h=z1-z0,$fn=6);}
module ln(p,q,r=3.5,r2=3.5){hull(){translate(p)circle(r=r);translate(q)circle(r=r2);}}
// Separate encoder slide channel; low countersunk third selector pad is retained.
module base(){difference(){union(){
 translate([0,0,29])linear_extrude(5)difference(){union(){
 for(i=[0:1])translate(pts[i])circle(r=5);
 ln(pts[0],pts[1],5,5);ln(pts[0],sp([-24,-5]),5,5);ln(pts[0],sp([-24,5]),5,5);
 for(y=[-5,5])ln(pts[1],sp([34.75,y]),5,4.5);
 for(s=[-1,1]){ln(pts[s<0?1:0],ep([-5,s*15.5]),5,4.5);ln(ep([-5,s*15.5]),ep([10,s*15.5]),4.5,4.5);}
 ln(pts[1],[34,-12],5,4);ln(ep([-5,-15.5]),[34,12],4,4);
 } eb()translate([-8,-12.3])square([23,24.6]);circle(d=25);}
 // Mount 3: reduced pad top for flush countersunk screw.
 cc(pts[2],10,29,31.5);
 translate([0,0,29])linear_extrude(2.5)ln(pts[2],ep([2,-15.5]),5,4);
 // Existing pump collar and side pilot lugs, exact original dimensions.
 cc([44,0],33.2,29,44.5);
 for(y=[-14.5,14.5]){bb(58.01258,64.01258,y-4,y+4,29,37);translate([0,0,29])linear_extrude(5)ln([51,y*12/14.5],[61.01258,y],3.25,3);}
 // Removable near-ear bridge; fixed far support avoids servo body.
 rotate([0,0,sa]){bb(-29,-18,-10,10,29,59.25);for(y=[-5,5])cc([34.75,y],9,29,66.25);bb(31,38,-5,5,29,66.25);}
 // Rail stops (nominal gear centre20) and two M3 nut-backed clamps.
 eb()for(y=[-15.5,15.5])bb(-10,-7.5,y-3.5,y+3.5,34-e,36.5);
 }
 cc([0,0],14.5,28.8,34.2);
 for(a=[45:90:315])cc(rr([28,0],a),6.5,28.8,34.3);
 cc(rr([0,10],42),3,28.8,34.3);
 for(i=[0:1])cc(pts[i],3.3,28.8,34.2);
 cc(pts[2],3.3,28.8,31.7);
 translate([pts[2][0],pts[2][1],29.9])cylinder(d1=3.3,d2=6.5,h=1.65);
 cc([44,0],29.2,28.8,42.5);cc([44,0],27.8,42.47,44.7);
 for(y=[-14.5,14.5])translate([64.21258,y,33])rotate([0,-90,0])cylinder(d=2.6,h=5.45);
 rotate([0,0,sa])for(y=[-5,5]){cc([-23.5,y],2.7,49.25,59.45);cc([34.75,y],2.7,56.25,66.45);}
 eb()for(y=[-15.5,15.5]){cc([-3,y],3.4,28.8,34.2);hex([-3,y],5.7,28.8,31.8);}
 // Reserve driver access over original two ordinary screws.
 for(i=[0:1])cc(pts[i],7.2,34,70);
 cc(pts[2],7.2,31.55,70);
 }}
module ear_bridge(){difference(){bb(-29,-10.5,-10,10,59.25,66.25);
 for(y=[-5,5]){cc([-23.5,y],3.4,59.1,66.4);cc([-14.75,y],3.4,59.1,66.4);hex([-14.75,y],5.7,59.1,62.25);}
 }}
// Cartridge: separate PCB bridge, underside captive screw to axle. Support under flanges.
module cartridge(){difference(){union(){
 bb(-7.5,11,-10.9,10.9,29.3,33.5);
 for(s=[-1,1]){bb(-7.5,11,s<0?-18.8:10.6,s<0?-10.6:18.8,34,35.8);bb(-7.5,11,s<0?-12:10.5,s<0?-10.5:12,33.2,35.8);
 // Towers outward of gear/PCB, located away from the clamp screw.
 cc([7,s*15.5],6,35.5,40.7);}
 }
 // Relief over reduced-height selector pad, swept for 4 mm slide.
 hull()for(dx=[-4,0])cc([mp[0]+dx,mp[1]],10.6,29.1,32.0);
 // Clamp slot, 4 mm retreat; head/washer is outside gear radius.
 for(y=[-15.5,15.5])hull()for(x=[-7.2,-2.8])cc([x,y],3.5,33.8,36);
 cc([0,0],2.7,29.1,33.7);
 translate([0,0,29.25])cylinder(d1=5.2,d2=2.7,h=1.35);
 for(y=[-15.5,15.5])cc([7,y],2.2,36.2,40.9);
 }}
module pcb_bridge(){difference(){union(){
 // Two strips connected at outer edge, no central bar over magnet.
 for(s=[-1,1]){bb(-11.3,10,s<0?-11.5:4.5,s<0?-4.5:11.5,40.7,42.7);bb(4,10,s<0?-18.5:10,s<0?-10:18.5,40.7,42.7);}
 bb(8.0,10,-11.5,11.5,40.7,42.7);
 }
 for(y=[-15.5,15.5])cc([7,y],2.7,40.5,42.9);
 for(x=[-8,8],y=[-8,8])cc([x,y],2.2,40.5,42.9);
 }}
module assy(service=false){
 s=service?4:retract;l=service?22:servo_lift;theta=162-logical_angle;
 if(show_selector){color("steelblue",.5)study_frame();color("steelblue",.6)study_cover();color("steelblue",.6)stator_full();}
 color("royalblue")base();
 if(!service)color("royalblue")rotate([0,0,sa])ear_bridge();
 color("mediumpurple")rotate([0,0,theta])extended_rotor();
 translate([0,0,l]){color("orange")rotate([0,0,theta])compact_adapter();if(show_hardware){color("gray",.65)rotate([0,0,sa]){bb(-10,30,-10,10,56.75,97.15);bb(-17.5,-10,-10,10,66.25,69);bb(30,37.5,-10,10,66.25,69);}color("silver")cc([0,0],19.89,51,53);}}
 eb(s){color("seagreen")cartridge();color("darkgreen")pcb_bridge();color("orange")rotate([0,0,189+ea-theta])compact_driven();color("tan")compact_axle();color("purple")magnet_insert_ref();if(show_hardware)color("green",.5)pcb();}
 if(show_hardware)color("gray",.4)cc([44,0],33.2,-6.1,88);
}
if(part=="base")translate([0,0,-29])base();
else if(part=="ear_bridge")translate([0,0,-59.25])ear_bridge();
else if(part=="cartridge")translate([0,0,-29.3])cartridge();
else if(part=="pcb_bridge")translate([0,0,-40.7])pcb_bridge();
else if(part=="rotor")extended_rotor();
else if(part=="adapter")translate([0,0,51])rotate([180,0,0])compact_adapter();
else if(part=="driven")translate([0,0,39.5])rotate([180,0,0])compact_driven();
else if(part=="axle")translate([0,0,37.3])rotate([180,0,0])compact_axle();
else if(part=="insert")insert();
else if(part=="assembly"||part=="service")assy(part=="service");
else assert(false,"Unknown part");
