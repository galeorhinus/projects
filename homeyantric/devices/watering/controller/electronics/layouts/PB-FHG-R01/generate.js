// Node.js generator; run from any directory: node generate.js
const fs=require('fs'),path=require('path');
const dir=__dirname;
const read=p=>JSON.parse(fs.readFileSync(path.join(dir,p),'utf8'));
function make(board,layout,circuit){
 const L=layout, B=board, key=p=>p.join(","), eq=(a,b)=>key(a)===key(b), H=L.header, cut=L.cut;
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 const cols=cut.columns,rows=cut.rows, all=Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>[c+1,r+1])).flat();
 const pad=p=>{const c=p[0]+cut.stock_columns[0]-1,r=p[1]+cut.stock_rows[0]-1;if(B.bus_columns.includes(c))return "bus:"+c;const i=B.bank_columns.findIndex(([a,b])=>a<=c&&c<=b);assert(i>=0,"Unknown pad "+p);return "bank:"+i+":"+r};
 const used=new Map(),term=new Map(),labels=new Map(), parent=new Map(), reserve=new Set();
 const find=x=>{if(!parent.has(x))parent.set(x,x);let p=parent.get(x);if(p!==x){p=find(p);parent.set(x,p)}return p};
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent.set(a,b)};
 function claim(p,who){assert(p[0]>=1&&p[0]<=cols&&p[1]>=1&&p[1]<=rows,"outside: "+who);assert(!used.has(key(p)),"occupied "+p+" "+who+" / "+used.get(key(p)));used.set(key(p),who)}
 function label(p,net,who){const g=pad(p);if(!labels.has(g))labels.set(g,[]);labels.get(g).push([net,who])}
 const umap=new Map(circuit.components.U1.pins.map(p=>[p.pin,p.net]));
 for(const side of ["L","R"]){const list=side==="L"?H.left:H.right,col=side==="L"?H.left_col:H.right_col;for(let i=0;i<22;i++){const id=side+(i+1),p=[col,H.first_row+i];assert(!pad(p).startsWith("bus"),"header on bus");assert(!H.omitted_contacts.includes(id)||!umap.has(id),"omitted active pin");claim(p,"U1."+id); if(H.omitted_contacts.includes(id))continue;const net=umap.get(id)||(id==="L2"?"3V3":"NC_"+id);label(p,net,"U1."+id);if(net.startsWith("NC_"))reserve.add(pad(p));else term.set("U1."+id,{p,net})}}
 for(const [ref,component] of Object.entries(circuit.components)){if(ref==="U1")continue;const positions=L.placement[ref];assert(positions&&positions.length===component.pins.length,"missing "+ref);component.pins.forEach((pin,i)=>{const p=positions[i],id=ref+"."+pin.pin;claim(p,id);label(p,pin.net,id);term.set(id,{p,net:pin.net})})}
 assert(Object.keys(L.placement).length===Object.keys(circuit.components).length-1,"extra placement");
 for(const [net,c] of Object.entries(L.rails))label([c,1],net,"rail");
 function audit(){const roots=new Map();for(const [g,v] of labels){const root=find(g);if(!roots.has(root))roots.set(root,new Set());for(const [n] of v)roots.get(root).add(n)}for(const [g,n] of roots)assert(n.size===1,"short at "+g+" "+[...n].join("/"));return roots}
 audit();
 const wires=[];
 for(const [a,b] of L.heavy){const x=term.get(a),y=term.get(b);assert(x&&y&&x.net===y.net,"invalid heavy "+a+" "+b);join(pad(x.p),pad(y.p));wires.push({a:x.p,b:y.p,net:x.net,type:"heavy_direct_lead",from:a,to:b})}
 audit();
 const groups=new Map();for(const p of all){const g=pad(p);if(!groups.has(g))groups.set(g,[]);groups.get(g).push(p)}
 const nets=[...new Set([...term.values()].map(x=>x.net))].sort();
 const distance=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
 // Connect via insulated point-to-point jumpers. Select unused holes in existing copper groups.
 for(const net of nets){const gs=[...labels].filter(([g,v])=>v.some(([n])=>n===net)).map(([g])=>g);
 const rail=L.rails[net]?pad([L.rails[net],1]):null;
 while(new Set(gs.map(find)).size>1){let best=null;for(let i=0;i<gs.length;i++)for(let j=i+1;j<gs.length;j++){const g=gs[i],k=gs[j];if(find(g)===find(k))continue;if(rail&&g!==rail&&k!==rail)continue;
 for(const a of groups.get(g))for(const b of groups.get(k)){if(used.has(key(a))||used.has(key(b)))continue;const score=distance(a,b);if(!best||score<best.score)best={a,b,g,k,score}}}
 assert(best,"no spare hole route for "+net);
 claim(best.a,"wire "+net);claim(best.b,"wire "+net);join(best.g,best.k);wires.push({a:best.a,b:best.b,net,type:"insulated_jumper"})
 }}
 audit();for(const net of nets){const gs=[...labels].filter(([g,v])=>v.some(([n])=>n===net)).map(([g])=>g);assert(new Set(gs.map(find)).size===1,"split "+net)}
 assert((H.right_col-H.left_col)*B.pitch_mm===25.4,"wrong header spacing");
 const expected=Object.values(circuit.components).reduce((n,c)=>n+c.pins.length,0);assert([...term.keys()].filter(x=>x!=="U1.L2").length===expected,"terminal mismatch");
 const result={logical_components:Object.keys(circuit.components).length,logical_terminals:expected,logical_nets:nets.length,occupied_holes:used.size,omitted_socket_contacts:H.omitted_contacts.length,heavy_direct_links:wires.filter(w=>w.type==="heavy_direct_lead").length,insulated_jumpers:wires.filter(w=>w.type==="insulated_jumper").length,shorts:0,split_nets:0,scope:"Nominal connectivity and hole occupancy only; no actual board, physical component collision, clearance, current or thermal qualification."};
 const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
 const colors={V5:"#dc3154",GND:"#2d3440","3V3":"#e57e24",IO4:"#c67d00",IO5:"#139b77",IO6:"#607d9b",IO7:"#286bd5",IO9:"#007c90",IO1:"#2b8b43",IO47:"#ba9a00",IO15:"#8852b7",IO16:"#a34d8e",IO17:"#7543b2",IO18:"#74922f",FLOW5:"#8d6546",GATE:"#2763a6",DRAIN:"#a54b22",BUZB:"#79902c",BUZC:"#8d5b87"};
 const svg=(W,H,title,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Arial,sans-serif"><rect width="100%" height="100%" fill="#f7f9fc"/><text x="24" y="31" font-size="21" font-weight="bold" fill="#172b44">${esc(title)}</text><text x="24" y="51" font-size="12" fill="#8f3b24">PHOTO-DERIVED PROPOSAL — NOT A BUILD DRAWING</text>${body}</svg>`;
 const text=(x,y,s,opts="")=>`<text x="${x}" y="${y}" font-size="12" fill="#23364d" ${opts}>${esc(s)}</text>`;
 let b="";const scale=5, bx=40,by=78, sx=c=>bx+(B.core_origin_mm[0]+(c-1)*B.pitch_mm)*scale,sy=r=>by+(B.core_origin_mm[1]+(r-1)*B.pitch_mm)*scale;
 b+=`<rect x="${bx}" y="${by}" width="${B.stock_mm[0]*scale}" height="${B.stock_mm[1]*scale}" rx="5" fill="#245ca7"/>`;
 for(const [a,z] of B.bank_columns)for(let r=1;r<=B.core_rows;r++)b+=`<rect x="${sx(a)-4}" y="${sy(r)-4}" width="${sx(z)-sx(a)+8}" height="8" rx="4" fill="#e2e4e4"/>`;
 for(const c of B.bus_columns)b+=`<rect x="${sx(c)-4}" y="${sy(1)-4}" width="8" height="${sy(B.core_rows)-sy(1)+8}" rx="4" fill="#e2e4e4"/>`;
 for(let c=1;c<=B.core_columns;c++)for(let r=1;r<=B.core_rows;r++)b+=`<circle cx="${sx(c)}" cy="${sy(r)}" r="2.2" fill="#34455a"/>`;
 const [x0,y0,x1,y1]=cut.stock_cut_edges_mm;b+=`<rect x="${bx+x0*scale}" y="${by+y0*scale}" width="${(x1-x0)*scale}" height="${(y1-y0)*scale}" fill="#ffe66d" fill-opacity=".10" stroke="#ffdc49" stroke-width="3" stroke-dasharray="8 4"/>`;
 b+=text(560,105,"100 × 150 mm stock")+text(560,129,"35 core columns × 55 rows")+text(560,153,"6 banks of five holes")+text(560,177,"5 longitudinal buses")+text(560,201,"2.54 mm assumed pitch")+text(560,243,"Yellow: candidate cut")+text(560,267,"48.26 × 68.58 mm")+text(560,291,"Core columns 3–21")+text(560,315,"Core rows 2–28")+text(560,357,"Edge pads not modeled")+text(560,381,"Do not cut from photo offsets.");
 const boardSvg=svg(840,855,"B002 R01 — stock copper model",b);
 function view(mirror){const P=21,ox=235,oy=110,X=c=>ox+((mirror?cols-c:c-1)+.5)*P,Y=r=>oy+(r-.5)*P;let s=`<rect x="${ox}" y="${oy}" width="${cols*P}" height="${rows*P}" rx="3" fill="#edf4ff" stroke="#7296c3" stroke-width="2"/>`;
 for(const [g,ps] of groups){const xx=ps.map(p=>X(p[0])),yy=ps.map(p=>Y(p[1]));const a=Math.min(...xx),z=Math.max(...xx),u=Math.min(...yy),v=Math.max(...yy);s+=`<rect x="${a-6}" y="${u-6}" width="${z-a+12}" height="${v-u+12}" rx="6" fill="${g.startsWith("bus")?"#d6e2ef":"#f4e5c4"}" stroke="#b4bfca" stroke-width=".6"/>`}
 for(let c=1;c<=cols;c++)s+=text(X(c),oy-9,c,'text-anchor="middle" font-size="10"');
 for(let r=1;r<=rows;r++)s+=text(ox-9,Y(r)+4,r,'text-anchor="end" font-size="10"');
 for(const p of all)s+=`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="2.4" fill="#91a1b2"/>`;
 for(const [n,c] of Object.entries(L.rails))s+=text(X(c),oy+rows*P+19,n,`text-anchor="middle" font-weight="bold" fill="${colors[n]}"`);
 if(!mirror){const xA=X(H.left_col)-11,xB=X(H.right_col)+11,yA=Y(H.first_row)-14,yB=Y(H.first_row+21)+14;s+=`<rect x="${xA}" y="${yA}" width="${xB-xA}" height="${yB-yA}" rx="4" fill="#23415f" fill-opacity=".07" stroke="#3a6286" stroke-dasharray="6 4"/>`;
 s+=text((xA+xB)/2,yA+16,"U1 / ESP32-S3",'text-anchor="middle" font-weight="bold"');}
 for(const side of ["L","R"]){const c=side==="L"?H.left_col:H.right_col;const a=side==="L"?H.left:H.right;for(let i=0;i<22;i++){const id=side+(i+1),r=H.first_row+i,omit=H.omitted_contacts.includes(id),active=term.has("U1."+id),x=X(c),y=Y(r);s+=`<rect x="${x-6}" y="${y-6}" width="12" height="12" rx="2" fill="${omit?"#fff":active?"#294e72":"#b6c2cf"}" stroke="${omit?"#b53d31":"#53677a"}"/>`;if(omit)s+=`<path d="M${x-4} ${y-4}l8 8m0 -8l-8 8" stroke="#b53d31" stroke-width="1.5"/>`; if(!mirror)s+=text(x+(side==="L"?12:-12),y+4,a[i],`text-anchor="${side==="L"?"start":"end"}" font-size="8" fill="#48617a"`)}}
 if(mirror){wires.forEach((q,i)=>{const x1=X(q.a[0]),y1=Y(q.a[1]),x2=X(q.b[0]),y2=Y(q.b[1]),offset=((i%5)-2)*2.0,ym=y1+(y2===y1?7:Math.sign(y2-y1)*7)+offset; s+=`<path d="M${x1} ${y1} V${ym} H${x2} V${y2}" fill="none" stroke="${colors[q.net]||"#4c6b85"}" stroke-width="${q.type==="heavy_direct_lead"?3.6:1.6}" stroke-linecap="round" stroke-linejoin="round" opacity=".86"/>`;for(const p of [q.a,q.b])s+=`<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.4" fill="${colors[q.net]||"#4c6b85"}" stroke="white" stroke-width=".6"/>`})}
 for(const [ref,ps] of Object.entries(L.placement)){const xs=ps.map(p=>X(p[0])),ys=ps.map(p=>Y(p[1]));const mnx=Math.min(...xs),mxx=Math.max(...xs),mny=Math.min(...ys),mxy=Math.max(...ys);if(!mirror){s+=`<rect x="${mnx-8}" y="${mny-8}" width="${mxx-mnx+16}" height="${mxy-mny+16}" rx="4" fill="${ref.startsWith("J")?"#d9e4f4":"#fff5df"}" fill-opacity=".94" stroke="#647b91"/>`;const edge=ref.startsWith("J")||["Q1","C1"].includes(ref);let lx=(mnx+mxx)/2,ly=(mny+mxy)/2-2;let anchor="middle";if(edge){const leftside=ps[0][0]<10;lx=leftside?ox-32:ox+cols*P+30;ly=(mny+mxy)/2;anchor=leftside?"end":"start";s+=`<path d="M${lx+(leftside?5:-5)} ${ly}H${(mnx+mxx)/2}" stroke="#637f9b" stroke-width=".8"/>`}else{lx=mxx+10;ly=(mny+mxy)/2;anchor="start"}s+=text(lx,ly+4,ref,`text-anchor="${anchor}" font-weight="bold" font-size="11"`)}
 const comp=circuit.components[ref];ps.forEach((p,i)=>{const x=X(p[0]),y=Y(p[1]);s+=`<circle cx="${x}" cy="${y}" r="4" fill="${colors[comp.pins[i].net]||"#34455a"}" stroke="#fff" stroke-width="1"/>`;if(!mirror&&i===0)s+=text(x-7,y-6,"1",'font-size="8"')})}
 s+=text(24,oy+rows*P+53,"Cut: 48.26 × 68.58 mm • 19 × 27 holes • local coordinates")+text(24,oy+rows*P+74,mirror?"Heavy links are thicker; paths are illustrative insulated underside wires.":"Red X: physically omit socket contact. Body rectangles show pin spans only.")+text(24,oy+rows*P+95,"Actual fit, insulation, edge copper, wire capacity and power qualification pending.");
 if(mirror){let i=0;for(const n of nets){const x=26+(i%5)*165,y=oy+rows*P+126+Math.floor(i/5)*22;s+=`<path d="M${x} ${y-4}h18" stroke="${colors[n]||"#4c6b85"}" stroke-width="3"/>`+text(x+24,y,n);i++}}
 return svg(875,mirror?895:805,mirror?"L002 R01 — underside (mirrored left/right)":"L002 R01 — component side / hole placement",s)}
 const desc=Object.entries(L.placement).map(([ref,ps])=>`| ${ref} | ${ps.map((p,i)=>`${circuit.components[ref].pins[i].pin}:${circuit.components[ref].pins[i].label||circuit.components[ref].pins[i].net} @ ${p.join(",")}`).join("; ")} |`).join("\n");
 const wireCsv="id,type,net,from_col,from_row,to_col,to_row,from_terminal,to_terminal\n"+wires.map((q,i)=>[i+1,q.type,q.net,...q.a,...q.b,q.from||"",q.to||""].join(",")).join("\n")+"\n";
 return {wires,result,boardSvg,frontSvg:view(false),backSvg:view(true),desc,wireCsv};
}
const out=make(read('../../boards/B-FHG-R01/model.json'),read('placement.json'),read('../../circuits/C-WTR-R01/netlist.json'));
for(const [name,data] of Object.entries({'../../boards/B-FHG-R01/stock.svg':out.boardSvg,'front.svg':out.frontSvg,'back.svg':out.backSvg,'wires.csv':out.wireCsv,'validation.json':JSON.stringify(out.result,null,2)+'\n'}))fs.writeFileSync(path.join(dir,name),data);
console.log(out.result);
