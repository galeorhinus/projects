// EC P07 — connected plumbing / floating flow sensor. mm. REVIEW ONLY.
// Standalone mobile preview: valve/drive/PCB/lid are labelled reference envelopes.
// Repository companion Integrated_Assembly uses actual P04/P05 source geometry.
// Native +x down, +z dryward. Reservoir +X right, +Y back, +Z upper.
/* [View] */
view_mode="assembly"; // [assembly,top,front,left,right,native,plumbing]
show_core=true;
show_board=true;
show_lid=true;
show_limit_box=false;
/* [Route] */
R=28;
tube_od=9.525;
lead=3;
valve_angle=332;
loop_tilt=13.4;
return_straight=13.1;
pump_clock=-13.4;
sensor_roll=0;
/* [Installation] */
core_X=-60;
front_z=-58.5;
back_z=100.6;
floor_x=132.5;
roof_x=-31;
left_y=44;
right_y=-63;
/* [Hidden] */
$fn=64;
k=[0,0,1]; ex=[1,0,0];
d=[cos(valve_angle),sin(valve_angle),0]; n=[-d[1],d[0],0];
b=n*cos(loop_tilt)+k*sin(loop_tilt);
core_Y=-(front_z+back_z)/2;
// Exact circular arcs; orthogonal unit bases, no near-antiparallel division.
function pt(p,u,v,r,a)=p+r*(sin(a)*u+(1-cos(a))*v);
function arc(p,u,v,r,a)=[for(i=[0:1:ceil(a/2)])pt(p,u,v,r,a*i/ceil(a/2))];
valve_start=-21*k;
valve_end=pt(valve_start,-k,d,R,90);
sensor_out=valve_end+lead*d;
sensor_in=sensor_out+62.62*d;
sensor_origin=sensor_out+28.62*d;
A=sensor_in+lead*d;
B=pt(A,d,b,R,180);
C=B-return_straight*d;
D=pt(C,-d,k,R,90);
pout=D+lead*k;
pump_xy=[pout[0]-6.1*cos(pump_clock),pout[1]-6.1*sin(pump_clock)];
pin=[pump_xy[0]-11.88*cos(pump_clock),pump_xy[1]-11.88*sin(pump_clock),pout[2]];
pump_front=pout[2]+10;
pump_back=pump_front+94.1;
dip_start=pin-lead*k;
dip_end=pt(dip_start,-k,ex,R,90);
collar_xy=[core_X-pin[1],core_Y+dip_end[2]];
valve_path=concat([-18*k],arc(valve_start,-k,d,R,90),[sensor_out]);
pressure_path=concat([sensor_in],arc(A,d,b,R,180),arc(C,-d,k,R,90),[pout]);
dip_path=concat([pin],arc(dip_start,-k,ex,R,90),[[floor_x+38,pin[1],dip_end[2]]]);
module hose(ps,diam=tube_od){for(i=[0:len(ps)-2])hull()for(j=[i,i+1])translate(ps[j])sphere(d=diam,$fn=24);}
module bb(a,b){translate(a)cube(b-a);}
module p07_install(){multmatrix([[0,-1,0,core_X],[0,0,1,core_Y],[-1,0,0,floor_x],[0,0,0,1]])children();}
module p07_sensor(){
 translate(sensor_origin)multmatrix([[d[0],n[0],0,0],[d[1],n[1],0,0],[0,0,1,0],[0,0,0,1]])rotate([sensor_roll,0,0]){
  color("ivory")translate([0,-11,-6])cylinder(d=41,h=27.77);
  color("ivory")translate([-28.62,0,0])rotate([0,90,0])cylinder(d=7,h=62.62);
  color("silver")for(u=[-15,15],v=[-16.5,16.5])translate([u,v-11,19.77])cylinder(d=7,h=2);
 }
}
module p07_hydraulics(){
 color("gray")translate([pump_xy[0],pump_xy[1],pump_front])cylinder(d=33.2,h=94.1);
 color("silver")for(p=[pin,pout])translate(p)cylinder(d=7.8,h=10);
 p07_sensor();
 color("deepskyblue")hose(dip_path);
 color("orchid")hose(valve_path);
 color("gold")hose(pressure_path);
 color("steelblue")for(a=[42,162,282])hose([[14*cos(a),14*sin(a),-18],[14*cos(a),14*sin(a),front_z]]);
}
module p07_proxy_core(){
 // Reference only; not printable selector or drive geometry.
 color("slategray",.6)translate([0,0,-8])cylinder(d=52,h=42);
 color("royalblue")for(a=[0,42,162,282])translate(a==0?[0,0,-18]:[14*cos(a),14*sin(a),-18])cylinder(d=7.8,h=10);
 color("gray",.6)rotate([0,0,42])bb([-10,-10,56.75],[30,10,97.15]);
 color("gray",.4)translate([0,0,34])cylinder(d=48,h=23);
}
module p07_proxy_board(){
 color("seagreen")bb([24,-33.6,23],[74.2,-32,93]);
 color("darkslategray",.4)bb([24,-32,23],[74.2,-7,93]);
 color("orange",.18)bb([24,-46.1,27.8],[74.2,-33.6,88.2]);
}
module rr(w,h,r){offset(r=r)square([w-2*r,h-2*r],center=true);}
module p07_collar(){translate([collar_xy[0],collar_xy[1],-23])difference(){cylinder(d=15,h=23);translate([0,0,-.1])cylinder(d=10.5,h=23.2);}}
module p07_deck(proxy=true){
 color("tan")difference(){
  translate([0,0,-3])linear_extrude(3)rr(proxy?226:211,proxy?161:146,proxy?28:20.8);
  translate([52,0,-3.1])linear_extrude(3.2)rr(90,135,15);
  translate([collar_xy[0],collar_xy[1],-3.1])cylinder(d=10.5,h=3.2);
 }
 color("tan")p07_collar();
 color("sandybrown",.5)translate([52,0,0])linear_extrude(2)rr(94,139,17);
}
module p07_limit(){color("gray",.1)bb([roof_x,right_y,front_z],[floor_x,left_y,back_z]);}
module p07_view(){
 if(show_core&&view_mode!="plumbing")p07_proxy_core();
 if(show_board&&view_mode!="plumbing")p07_proxy_board();
 p07_hydraulics();if(show_limit_box)p07_limit();
}
assert(R>=28);
assert(back_z-front_z<161);
assert(dip_end[0]<floor_x);
echo("P07 reference box Y X Z",back_z-front_z,left_y-right_y,floor_x-roof_x);
echo("Pump center XY, axial body",pump_xy,[pump_front,pump_back]);
echo("Pump outlet/inlet",pout,pin);
echo("Sensor outlet/inlet",sensor_out,sensor_in);
echo("Dip collar XY, nominal straight skirt margin",collar_xy,72.6-abs(collar_xy[1])-7.5);
echo("Discharge free hose centerline length",2*lead+1.5*PI*R+return_straight);
echo("Review only; clearance sample, no certified full assembly fit");
$vpr=view_mode=="top"?[0,0,0]:view_mode=="front"?[90,0,0]:view_mode=="left"?[90,0,270]:view_mode=="right"?[90,0,90]:[60,0,35];
if(view_mode=="native")p07_view();else{if(show_lid&&view_mode!="plumbing")p07_deck();p07_install()p07_view();}
