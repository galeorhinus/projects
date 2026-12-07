// E002 | 2026-12-06 | conceptual layout, NOT a verified carrier pinout.
// Units mm. Visual model only: holes/contacts are markers, not printable geometry.
/* [View] */
view = "both"; // [both,layout,schematic]
show_contacts = false;
/* [Breadboard] */
pitch = 2.54;
rows = 30;
inner_gap = 15.24; // nearest facing terminal-hole center distance, provisional
header_spacing = 25.40;
header_first_row = 4; // 0-based row; USB at row 25 end
header_pins = 22;
pcb_width = 28; // estimated, not measured
pcb_length = 60; // estimated, not measured
/* [Verified carrier map ONLY] */
// [side,row] = [-1 or +1, 0..21], top view, row 0 at antenna end.
// [0,-1] means UNMAPPED. Never substitute a DevKitC pinout.
map_3v3 = [0,-1];
map_gnd = [0,-1];
map_sda = [0,-1]; // candidate IO1
map_scl = [0,-1]; // candidate IO47
/* [Hidden] */
$fn=12;
base_h=7;
ymax=(rows-1)*pitch;
edge=inner_gap/2;
rail_x=edge+13*pitch;
header_col=(header_spacing/2-edge)/pitch;
colors=["#d33c39","#333b49","#e5a12a","#287cc1"];
names=["3V3","GND","IO1 SDA*","IO47 SCL*"];
sensor_names=["VCC","GND","SDA","SCL"];
maps=[map_3v3,map_gnd,map_sda,map_scl];
assert(rows>=header_first_row+header_pins && header_first_row>=0,"Header does not fit board length");
assert(abs(header_col-round(header_col))<0.0001 && header_col>=0 && header_col<=3,"Header must align to facing bank grid with outward access");
function valid(m)=(abs(m[0])==1 && m[1]>=0 && m[1]<header_pins && m[1]==floor(m[1]));
function mapped(m)=m!=[0,-1];
assert(len([for(m=maps) if(mapped(m)&&!valid(m)) 1])==0,"Invalid carrier map");
assert(len([for(i=[0:3],j=[0:3]) if(i<j && valid(maps[i]) && maps[i]==maps[j]) 1])==0,"Duplicate header assignment");
function endpoint(m)=[m[0]*(header_spacing/2+(4-round(header_col))*pitch), (header_first_row+m[1])*pitch,base_h+.2];
function sensor_p(i)=[(i-1.5)*pitch,-15,base_h+.2];
module label(t,x,y,z=base_h+.3,s=2,c="#25354b",a="center") { color(c) translate([x,y,z]) linear_extrude(.12) text(t,size=s,halign=a,valign="center"); }
module slab(x0,x1,y0,y1,z,h,c) {color(c) translate([x0,y0,z]) cube([x1-x0,y1-y0,h]);}
module marker(x,y) {slab(x-.48,x+.48,y-.48,y+.48,base_h,.12,"#65707a");}
module wire(points,c,d=.9) {color(c) for(i=[0:len(points)-2]) hull() {translate(points[i]) sphere(d=d);translate(points[i+1]) sphere(d=d);}}
module rail(x,w=3.6) {
  slab(x-w,x+w,-3,ymax+3,0,base_h,"#f2f3f0");
  for(i=[0:1]) {
    xx=x+(i-.5)*pitch;
    slab(xx-.15,xx+.15,-2,ymax+2,base_h,.05,i==0?"#d33c39":"#287cc1");
    for(r=[0:rows-1]) marker(xx,r*pitch);
  }
}
module breadboard(side) {
  x0=edge-2; x1=edge+11*pitch+2;
  slab(min(side*x0,side*x1),max(side*x0,side*x1),-3,ymax+3,0,base_h,"#faf9f3");
  slab(min(side*(edge+4.7*pitch),side*(edge+6.3*pitch)),max(side*(edge+4.7*pitch),side*(edge+6.3*pitch)),-2,ymax+2,base_h-.5,.55,"#c9ced1");
  for(r=[0:rows-1],b=[0,7],k=[0:4]) marker(side*(edge+(b+k)*pitch),r*pitch);
  if(show_contacts) for(r=[0:rows-1],b=[0,7]) wire([[side*(edge+b*pitch),r*pitch,base_h+.16],[side*(edge+(b+4)*pitch),r*pitch,base_h+.16]],"#b6a26c",.35);
  rail(side*rail_x);
}
module devkit() {
  cy=(header_first_row+(header_pins-1)/2)*pitch;
  slab(-pcb_width/2,pcb_width/2,cy-pcb_length/2,cy+pcb_length/2,base_h+3,1.6,"#26394a");
  for(s=[-1,1],r=[0:header_pins-1]) {
    y=(header_first_row+r)*pitch;
    slab(s*header_spacing/2-.35,s*header_spacing/2+.35,y-.35,y+.35,base_h,5.1,"#bca052");
    label(str(s==-1?"L":"R",r),s*(edge+5.5*pitch),y,base_h+.4,1.1);
  }
  slab(-8,8,cy-24,cy-5,base_h+4.6,1.6,"#b9c4c8");
  label("ANTENNA",0,cy-21,base_h+6.3,2);
  label("ESP32-S3",0,cy-10,base_h+6.3,2.1);
  label("N16R8 / 44 pins",0,cy+2,base_h+4.8,1.8,"white");
  for(x=[-5,5]) slab(x-3,x+3,cy+22,cy+pcb_length/2,base_h+4.6,2,"#b9c4c8");
}
module layout() {
  breadboard(-1);breadboard(1);rail(0,edge-2);devkit();
  label("A",-29,ymax+6,0,3);label("B",29,ymax+6,0,3);
  label("ONE INNER RAIL RETAINED",0,ymax+12,0,2.3);
  label("RAILS UNPOWERED",0,ymax+16,0,2);
  slab(-11,11,-28,-13,base_h-1,1,"#587e70");
  label("AS5600",0,-23,base_h+.3,2.5,"white");
  for(i=[0:3]) {
    p=sensor_p(i);marker(p[0],p[1]);
    if(valid(maps[i])) {
      q=endpoint(maps[i]); h=base_h+8+i*2;
      wire([q,[q[0],q[1],h],[q[0],-10,h],[p[0],-10,h],[p[0],p[1],h],p],colors[i]);
    }
  }
  label("Generic 4-wire harness; verify connector order",0,-33,0,2);
  label(str("Mapped nets: ",len([for(m=maps) if(valid(m)) 1])," / 4"),0,-38,0,2.2);
  label("DO NOT WIRE FROM UNMAPPED MODEL",0,-43,0,2.2,"#ad342e");
}
module schematic() {
  // Separate logical diagram, NOT a physical pin map.
  label("H024 / ENCODER ONLY",0,75,0,3);
  slab(-43,-15,38,68,0,.5,"#26394a");slab(15,43,38,68,0,.5,"#587e70");
  label("ESP32-S3",-29,65,.6,2.5,"white");label("AS5600",29,65,.6,2.5,"white");
  for(i=[0:3]) {y=59-i*5;label(names[i],-29,y,.6,2,"white");label(sensor_names[i],29,y,.6,2,"white");wire([[-15,y,.6],[15,y,.6]],colors[i],.65);}
  label("* GPIO candidates; confirm actual carrier",0,33,0,2.1);
  label("3.3 V pull-ups only; verify existing pull-ups and DIR",0,29,0,1.8);
  label("USB power only; both actuators disconnected",0,25,0,2.1,"#ad342e");
  label("FUTURE / NOT WIRED",0,15,0,2.8);
  for(i=[0:4]) {
    t=["12 V pump + protected MOSFET driver","Servo + rated external supply (bench IO4 only)","Flow sensor + verified logic levels","Optional HX711 + load cell","Optional buzzer / I2S audio"];
    slab(-43,43,7-i*7,12-i*7,0,.3,"#dce1e3");label(t[i],0,9.5-i*7,.4,2);
  }
  label("No high-current pump or servo through breadboard",0,-28,0,2.1,"#ad342e");
}
if(view=="layout"||view=="both") layout();
if(view=="schematic"||view=="both") translate([view=="both"?99:0,0,0]) schematic();
