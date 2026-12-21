// L02-T04 | R25 snug chamfered full-perimeter rim fit test | mm
// T03 physical fit: size perfect, slight play. Narrow channel 0.4 mm only.
// Preserve T03 exterior and inner free surfaces, taper bases and chamfers.
// 220 x 155 exterior datum assumed; wall 2.4; R25 photo-supported; taper provisional.
// Print web face down. Open center, no retention or functional lid surface.
/* [Reservoir rim] */
rim_w=155;
rim_l=220;
rim_r=25;
rim_wall=2.4;
rim_taper_x=.066;
rim_taper_y=.080;
/* [Fit allowances] */
rim_clear=.3; // nominal clearance per wall face
reference_clear=.5; // T03 reference; fixes all non-channel surfaces
lip_t=2;
lip_depth=10;
top_t=2;
outer_extra=.5;
/* [Chamfers] */
lead=.75;
top_chamfer=1;
lower_chamfer=.5;
/* [Hidden] */
quarter_steps=24;
e=.02;
outer_of_outer=reference_clear+lip_t;
inner_of_outer=rim_clear;
outer_of_inner=-rim_wall-rim_clear;
inner_of_inner=-rim_wall-reference_clear-lip_t;
web_out=outer_of_outer+outer_extra;
web_in=inner_of_inner-.3;
tip_z=top_t+lip_depth;
assert(rim_r>rim_wall+reference_clear+lip_t);
assert(rim_clear<=reference_clear);
assert(lead+lower_chamfer<lip_t);
assert(top_chamfer+lower_chamfer<top_t);
assert(lower_chamfer<=outer_extra);
assert(lip_depth>lead && rim_clear>=0);
function w(d,z)=rim_w+2*d-2*rim_taper_x*z;
function l(d,z)=rim_l+2*d-2*rim_taper_y*z;
// Ring sweep: each section [kind, offset, print_z, normal offset].
// kind=0 web; 1 outer lip; 2 inner lip. Lip profiles exactly use T01 scale.
function kouter(k)=k==1?outer_of_outer:-rim_wall-reference_clear;
function scl(k,z)=k==0?[1,1]:
 let(a=kouter(k),t=(z-top_t+e)/(lip_depth+e))
 [1+t*(w(a,lip_depth)/w(a,-e)-1),1+t*(l(a,lip_depth)/l(a,-e)-1)];
function base(d,k,q,a)=
 let(z=k==0?0:-e, r=rim_r+d,
     sx=(q==0||q==3)?1:-1, sy=q<2?1:-1)
 [sx*(w(d,z)/2-r)+r*cos(a),sy*(l(d,z)/2-r)+r*sin(a)];
function vtx(s,q,i)=
 let(k=s[0], d=s[1], z=s[2], ch=s[3], a=90*q+90*i/quarter_steps,
     b=base(d,k,q,a), m=scl(k,z), n=[cos(a)/m[0],sin(a)/m[1]],
     nn=norm(n))
 [b[0]*m[0]+ch*n[0]/nn,b[1]*m[1]+ch*n[1]/nn,z];
// Closed U cross-section. Web top outside and underside shoulder chamfered;
// outer skirt exposed tip also softened. Both channel-facing tips lead in.
// Seat remains at print Z=2; only the two channel-facing faces move.
profile=[
 [0,web_out,0,-top_chamfer],
 [0,web_out,top_chamfer,0],
 [0,web_out,top_t-lower_chamfer,0],
 [1,outer_of_outer,top_t,0],
 [1,outer_of_outer,tip_z-lower_chamfer,0],
 [1,outer_of_outer,tip_z,-lower_chamfer],
 [1,inner_of_outer,tip_z,lead],
 [1,inner_of_outer,tip_z-lead,0],
 [1,inner_of_outer,top_t,0],
 [2,outer_of_inner,top_t,0],
 [2,outer_of_inner,tip_z-lead,0],
 [2,outer_of_inner,tip_z,-lead],
 [2,inner_of_inner,tip_z,0],
 [2,inner_of_inner,top_t,0],
 [0,web_in,top_t,0],
 [0,web_in,0,0]
];
N=4*(quarter_steps+1);
M=len(profile);
function id(j,i)= (j%M)*N+i%N;
pts=[for(s=profile,q=[0:3],i=[0:quarter_steps]) vtx(s,q,i)];
// Explicit triangles (OpenSCAD clockwise convention); avoids nonplanar quads.
faces=[for(j=[0:M-1],i=[0:N-1]) each [
 [id(j,i),id(j+1,i+1),id(j,i+1)],
 [id(j,i),id(j+1,i),id(j+1,i+1)]
]];
polyhedron(points=pts,faces=faces,convexity=12);
