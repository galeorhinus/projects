// E003 - dual breadboard visual study; mm. Not an approved wiring plan.
// Carrier labels reconstructed from owner's photos; routing not electrically verified.
/* [View] */
view="both"; // [layout,schematic,both]
breadboard_size=830; // [400,830]
show_labels=true;
show_contacts=false;
show_encoder_wires=true;
/* [Geometry] */
pitch=2.54;
inner_gap=15.24; // facing terminal hole centers, provisional
header_spacing=25.40;
first_row=4; // zero-based, from antenna end
pcb_width=28; // listing only
pcb_length=57; // listing only
overall_length=63.79; // owner caliper; distribution of overhang is estimated
/* [Hidden] */
$fn=12;
rows=breadboard_size==400?30:63;
rail_holes=breadboard_size==400?25:50;
h=7;
edge=inner_gap/2;
last=(rows-1)*pitch;
col=(header_spacing/2-edge)/pitch;
outer=edge+11*pitch+2;
rail_x=outer+3.6;
left=["3V3","3V3","RST","IO4","IO5","IO6","IO7","IO15","IO16","IO17","IO18","IO8","IO3","IO46","IO9","IO10","IO11","IO12","IO13","IO14","5V","GND"];
right=["GND","TX","RX","IO1","IO2","IO42","IO41","IO40","IO39","IO38","IO37","IO36","IO35","IO0","IO45","IO48","IO47","IO21","IO20","IO19","GND","GND"];
nets=[[-1,0,"3V3","VCC","#d33c39"],[1,0,"GND","GND","#333b49"],[1,3,"IO1","SDA","#e5a12a"],[1,16,"IO47","SCL","#287cc1"]];
assert(breadboard_size==400||breadboard_size==830,"Select 400 or 830");
assert(first_row>=0 && first_row==floor(first_row) && first_row+22<=rows,"Header outside board");
assert(abs(col-round(col))<.0001 && col>=0 && col<=3,"Header does not align with usable five-hole bank");
assert(edge+4*pitch>pcb_width/2+.5,"Outermost jumper hole obstructed");
assert(overall_length>=pcb_length && pcb_length>=21*pitch,"Invalid carrier dimensions");
assert(len(left)==22 && len(right)==22,"Carrier map length");
for(n=nets) assert((n[0]==-1?left[n[1]]:right[n[1]])==n[2],"Net/header mismatch");
function yy(r)=-r*pitch; // antenna up in OpenSCAD top view; USB down
function ep(n)=[n[0]*(edge+4*pitch),yy(first_row+n[1]),h+.2];
function terminal(i)=[54,-8-i*7,h+.3]; // separate logical target; NOT breakout pin order
module block(x0,x1,y0,y1,z,t,c){color(c) translate([min(x0,x1),min(y0,y1),z]) cube([abs(x1-x0),abs(y1-y0),t]);}
module label(t,x,y,z=h+.25,s=1.5,c="#28384b"){color(c) translate([x,y,z]) linear_extrude(.1) text(t,size=s,halign="center",valign="center");}
module hole(x,y){block(x-.45,x+.45,y-.45,y+.45,h,.12,"#69727c");}
module wire(p,c,d=.8){color(c) for(i=[0:len(p)-2]) hull(){translate(p[i]) sphere(d=d);translate(p[i+1]) sphere(d=d);}}
module rail(x,w=3.6){
  block(x-w,x+w,-last-3,3,0,h,"#eeefeb");
  for(j=[-1,1]){
    xx=x+j*pitch/2;
    block(xx-.12,xx+.12,-last-2,2,h,.06,j==-1?"#d33c39":"#287cc1");
    // Nominal five-hole groups; actual splits/continuity require meter checks.
    for(k=[0:rail_holes-1]) hole(xx,-(k+floor(k/5)+(rows==63?2:0))*pitch);
  }
}
module board(s){
  block(s*(edge-2),s*outer,-last-3,3,0,h,"#faf9f3");
  block(s*(edge+4.7*pitch),s*(edge+6.3*pitch),-last-2,2,h-.5,.55,"#c9ced1");
  for(r=[0:rows-1]){
    for(b=[0,7],k=[0:4]) hole(s*(edge+(b+k)*pitch),yy(r));
    if(show_contacts) for(b=[0,7]) wire([[s*(edge+b*pitch),yy(r),h+.16],[s*(edge+(b+4)*pitch),yy(r),h+.16]],"#b6a26c",.3);
    if(show_labels && (r%5==0 || r==rows-1)) label(str(r+1),s*(outer-0.65),yy(r),h+.2,1.15);
  }
  rail(s*rail_x);
}
module devkit(){
  cy=yy(first_row+10.5); top=cy+pcb_length/2; bottom=cy-pcb_length/2;
  z=h+3; usb_overhang=1; antenna_overhang=overall_length-pcb_length-usb_overhang;
  assert(antenna_overhang>=0,"Overhang assumption invalid");
  block(-pcb_width/2,pcb_width/2,bottom,top,z,1.6,"#26394a");
  block(-9,9,top-19,top+antenna_overhang,z+1.6,1,"#394942");
  block(-8.5,8.5,top-19,top-.5,z+2.6,1.5,"#bec6c9");
  label("N16R8",0,top-10,z+4.2,2);
  for(s=[-1,1],r=[0:21]){
    x=s*header_spacing/2; y=yy(first_row+r);
    block(x-.35,x+.35,y-.35,y+.35,h,5.1,"#bca052");
    if(show_labels) label((s==-1?left:right)[r],s*(edge+5.5*pitch),y,h+.55,1.4);
  }
  for(x=[-5.9,5.9]) block(x-4,x+4,bottom-usb_overhang,bottom+7,z+1.6,3,"#b9c4c8");
  for(y=[cy+2,cy-4]) block(2,6,y-1.5,y+1.5,z+1.6,1.5,"#a4acb1");
  block(-7,-3,cy-9,cy-5,z+1.6,1.2,"#e9dfc8");
  label("ESP32-S3",0,cy-15,z+1.8,1.7,"white");
}
module layout(){
  board(-1);board(1);rail(0,edge-2);devkit();
  label(str("E003 / 2 x ",breadboard_size),0,12,0,3);
  label("ONE INNER RAIL RETAINED / ALL RAILS UNPOWERED",0,7,0,1.8);
  label("A",-28,-last-7,0,3);label("B",28,-last-7,0,3);
  label("AS5600 logical terminals",65,2,0,2.2);
  label("NOT connector order",65,-2,0,1.7,"#ad342e");
  block(53,77,-34,-5,h-1,1,"#587e70");
  for(i=[0:3]){
    n=nets[i];p=terminal(i);q=ep(n);z=h+10+i*2;
    block(p[0]-.65,p[0]+.65,p[1]-.65,p[1]+.65,h,.2,n[4]);
    label(n[3],66,p[1],h+.3,2,"white");
    if(show_encoder_wires){
      // Elevated illustrative routes, distinct lanes/heights; not actual wire lengths.
      wire([q,[q[0],q[1],z],[q[0],q[1]+1.1,z],[47+i*1.4,q[1]+1.1,z],[47+i*1.4,p[1],z],[p[0],p[1],z],p],n[4]);
    }
  }
  label("CANDIDATE NETS / VERIFY BEFORE POWER",65,-39,0,1.6,"#ad342e");
  label("USB only; actuators disconnected",65,-43,0,1.6);
}
module schematic(){
  label("H024 - ENCODER ONLY",0,9,0,3);
  block(-43,-15,-28,3,0,.5,"#26394a");block(15,43,-28,3,0,.5,"#587e70");
  label("ESP32-S3",-29,0,.6,2.5,"white");label("AS5600",29,0,.6,2.5,"white");
  for(i=[0:3]){n=nets[i];y=-6-i*6;label(str(n[2]," ",n[0]==-1?"L":"R",n[1]+1),-29,y,.6,2,"white");label(n[3],29,y,.6,2,"white");wire([[-15,y,.6],[15,y,.6]],n[4],.65);}
  label("3.3 V pull-ups only; verify DIR and breakout",0,-33,0,2);
  label("No actuator power; all rail continuity unverified",0,-37,0,1.8,"#ad342e");
  label("FUTURE / NOT WIRED",0,-46,0,2.8);
  for(i=[0:4]){t=["12 V pump + protected external driver","Servo + external supply (bench IO4 L4)","Flow sensor + verified logic levels","Optional HX711 + load cell","Optional buzzer / I2S audio"];block(-43,43,-55-i*7,-50-i*7,0,.3,"#dce1e3");label(t[i],0,-52.5-i*7,.4,2);}
}
if(view=="layout"||view=="both") layout();
if(view=="schematic"||view=="both") translate([view=="both"?128:0,0,0]) schematic();
