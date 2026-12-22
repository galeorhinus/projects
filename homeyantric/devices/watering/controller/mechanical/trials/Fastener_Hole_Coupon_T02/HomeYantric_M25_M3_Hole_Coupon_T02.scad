// HomeYantric — M2.5 / M3 PETG hole calibration T02, compact. All dimensions mm.
// Entry face down in print pose; flip after printing. Nominal CAD diameters.
// T01 hole sizes, 6 mm blind pilot depth, and 9 mm boss OD retained.
/* [View] */
pose="print"; // [print,test]
/* [Hole ranges] */
m25_pilot=[2.0,2.1,2.2,2.3,2.4];
m25_clear=[2.5,2.6,2.7,2.8,2.9,3.0,3.1];
m3_pilot=[2.5,2.6,2.7,2.8,2.9];
m3_clear=[3.0,3.1,3.2,3.3,3.4,3.5,3.6];
/* [Hidden] */
$fn=64;
W=78; L=40; deck=2.4; boss_d=9; pilot_depth=6; floor_t=0.8;
boss_depth=pilot_depth+floor_t; engrave=.4;
font_name="Liberation Sans:style=Bold";
rows=[[35,m25_pilot,true,"M2.5"],[25,m25_clear,false,"M2.5"],
      [15,m3_pilot,true,"M3"],[5,m3_clear,false,"M3"]];
function hx(i)=15.5+9.5*i;
function lab(v)=str(round(v*10)/10,abs(v-round(v))<.001?".0":"");
module plate2d(){translate([W/2,L/2])offset(r=1.2)square([W-2.4,L-2.4],center=true);}
module label(t,x,y,s=2.45){translate([x,y])text(t,size=s,font=font_name,halign="center",valign="center");}
module holes(blind_only=false){
  for(row=rows)if(!blind_only||row[2])
    for(i=[0:len(row[1])-1])translate([hx(i),row[0]])circle(d=row[1][i]);
}
module labels(){
  for(row=rows){
    y=row[0]; ds=row[1];
    for(i=[0:len(ds)-1])label(lab(ds[i]),hx(i),y-3.55);
    label(row[3],6.2,y+1.4,2.5);
    label(row[2]?"TAP":"CLR",6.2,y-2.1,2.2);
  }
}
module boss2d(){
  for(row=rows)if(row[2])
    for(i=[0:len(row[1])-1])translate([hx(i),row[0]])circle(d=boss_d);
}
// Exact cross-sections. Thin deck carries all 24 holes; only pilots need bosses.
module coupon(){
  union(){
    translate([0,0,-engrave])linear_extrude(engrave)
      difference(){plate2d();holes();labels();}
    translate([0,0,-deck])linear_extrude(deck-engrave)
      difference(){plate2d();holes();}
    translate([0,0,-pilot_depth])linear_extrude(pilot_depth-deck)
      difference(){boss2d();holes(true);}
    translate([0,0,-boss_depth])linear_extrude(floor_t)boss2d();
  }
}
assert(len(m25_pilot)==5 && len(m3_pilot)==5);
assert(len(m25_clear)==7 && len(m3_clear)==7);
assert(engrave<deck && deck<pilot_depth && floor_t>0);
echo("TAP: blind pilots 6 mm deep; CLR: 2.4 mm through holes.");
if(pose=="test")coupon();else translate([-W/2,L/2,0])rotate([180,0,0])coupon();
