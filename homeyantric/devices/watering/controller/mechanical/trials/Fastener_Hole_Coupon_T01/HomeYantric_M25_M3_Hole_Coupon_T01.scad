// HomeYantric — M2.5 / M3 PETG hole calibration T01. All dimensions mm.
// Print orientation matches EC P11-T01: screw-entry face on bed; flip after printing.
// Nominal CAD diameters, not guaranteed printed diameters. No modeled threads.
/* [View] */
pose="print"; // [print,test]
/* [Hole ranges] */
m25_pilot=[2.0,2.1,2.2,2.3,2.4];
m25_clear=[2.5,2.6,2.7,2.8,2.9,3.0,3.1];
m3_pilot=[2.5,2.6,2.7,2.8,2.9];
m3_clear=[3.0,3.1,3.2,3.3,3.4,3.5,3.6];
/* [Hidden] */
$fn=64;
e=.02;
W=100; L=63; deck=3; boss_d=9; boss_depth=9; pilot_depth=6; clear_depth=5;
engrave=.6; font_name="Liberation Sans:style=Bold";
rows=[[54,m25_pilot,true,"M2.5"],[39,m25_clear,false,"M2.5"],[24,m3_pilot,true,"M3"],[9,m3_clear,false,"M3"]];
function hx(i)=27+11*i;
function lab(v)=str(floor(v*10+.5)/10,abs(v-round(v))<.001?".0":"");
module plate2d(){translate([W/2,L/2])offset(r=2)square([W-4,L-4],center=true);}
module label(t,x,y,s=3.2){translate([x,y])text(t,size=s,font=font_name,halign="center",valign="center");}
module holes(blind_only=false){for(row=rows)if(!blind_only||row[2])for(i=[0:len(row[1])-1])translate([hx(i),row[0]])circle(d=row[1][i]);}
module labels(){for(row=rows){
 y=row[0]; ds=row[1];
 for(i=[0:len(ds)-1])label(lab(ds[i]),hx(i),y-5.6);
 label(row[3],10.5,y+1.8,3.6);
 label(row[2]?"TAP":"CLR",10.5,y-2.8,3.0);
}}
module boss2d(){for(row=rows)if(row[2])for(i=[0:len(row[1])-1])translate([hx(i),row[0]])circle(d=boss_d);}
module strip2d(){for(row=rows)if(!row[2])translate([22,row[0]-4])square([76,8]);}
// Planar cross-sections reduce CGAL cost and retain exact axial depths.
module coupon(){union(){
 translate([0,0,-engrave])linear_extrude(engrave)difference(){plate2d();holes();labels();}
 translate([0,0,-deck])linear_extrude(deck-engrave)difference(){plate2d();holes();}
 translate([0,0,-clear_depth])linear_extrude(clear_depth-deck)difference(){strip2d();holes();}
 translate([0,0,-pilot_depth])linear_extrude(pilot_depth-deck)difference(){boss2d();holes(true);}
 translate([0,0,-boss_depth])linear_extrude(boss_depth-pilot_depth)boss2d();
}}
assert(len(m25_pilot)==5 && len(m3_pilot)==5);
assert(len(m25_clear)==7 && len(m3_clear)==7);
assert(pilot_depth<boss_depth);
echo("TAP: blind holes 6 mm deep in 9 mm bosses; CLR: 5 mm through holes");
echo("CAD diameters only; record printed screw fit before revising standards");
if(pose=="test")coupon();else translate([-W/2,L/2,0])rotate([180,0,0])coupon();
