'use strict';
const $=id=>document.getElementById(id);
const C=Calibration, prefix='homeyantric.designD.v1/';
let profile=C.blank(), serial=null, state=null, busy=false, selected=2;
let estimateSign=1;
let storedText=null, storageOK=true;
const notify=text=>{ $('status').textContent=text; };
const key=id=>prefix+encodeURIComponent(id);
const invalid=()=>{ try { C.validate(profile); return ''; } catch(e) { return e.message; } };
const synced=()=>state && state.lo===profile.safe_min_us && state.hi===profile.safe_max_us;
const canMove=()=>!!serial && !busy && !stopping && synced();
const signed=n=>(n>0?'+':'')+n;
function persist() {
  if (!profile.assembly_id) return;
  const k=key(profile.assembly_id);
  try {
    if (localStorage.getItem(k)!==storedText) throw Error('Another tab changed this ID. Back up this draft before reloading.');
    const text=JSON.stringify(profile);
    localStorage.setItem(k,text);
    storedText=text;
    localStorage.setItem('designD.current',profile.assembly_id);
    storageOK=true;
    $('saved').textContent='Saved on this Mac · '+profile.assembly_id;
  } catch(e) {
    storageOK=false;
    $('saved').textContent='Local save failed. Back up this draft. '+e.message;
  }
}
function edit(change) {
  change(); profile.calibrated_at=null; persist(); render();
}
function library() {
  const ids=[];
  for (let i=0;i<localStorage.length;i++) {
    const k=localStorage.key(i);
    if (k.startsWith(prefix)) ids.push(decodeURIComponent(k.slice(prefix.length)));
  }
  $('profiles').replaceChildren(new Option('Choose assembly',''),...ids.sort().map(id=>new Option(id,id)));
  $('profiles').value=profile.assembly_id;
}
function fill() {
  selected=2; estimateSign=1;
  $('identity').value=profile.assembly_id;$('displayName').value=profile.name||'';
  $('model').value=profile.servo_model; $('notes').value=profile.notes;
  $('min').value=profile.safe_min_us; $('max').value=profile.safe_max_us;
  $('saved').textContent=profile.assembly_id ? 'Loaded · '+profile.assembly_id : 'Create an assembly to record measurements.';
  library(); render();
}
function load(id) {
  if (!id) return library();
  try {
    const text=localStorage.getItem(key(id)), data=JSON.parse(text);
    C.shape(data); if (data.calibrated_at) C.production(data);
    if (data.assembly_id!==id) throw Error('Assembly ID mismatch.');
    profile=data; storedText=text; storageOK=true;
    localStorage.setItem('designD.current',id); fill();
  } catch(e) { notify(e.message); }
}
$('create').onclick=()=>{
  const id=$('identity').value.trim();
  if (!id) return notify('Enter the sticker ID.');
  if (localStorage.getItem(key(id))!==null) return notify('That ID already exists. Choose it under Saved assemblies.');
  profile=C.blank(); profile.assembly_id=id; storedText=null; fill(); persist(); library(); render();
};
$('profiles').onchange=()=>load($('profiles').value);
for (const [field,id] of [['servo_model','model'],['notes','notes'],['name','displayName']]) {
  $(id).oninput=()=>edit(()=>{profile[field]=$(id).value;});
}

async function release(message) {
  pumpCap=false;prepared=null;++runToken;activeRun=false;
  const old=serial; serial=null; state=null;
  if (old) await old.close();
  render(); notify(message);
}
async function task(action) {
  if (busy || stopping) return;
  busy=true; render();
  try { await action(); } catch(e) { notify(e.message); }
  finally { busy=false; render(); }
}
async function request(cmd) {
  if(cmd!=='STATUS')prepared=null;
  try {
    const next=await serial.request(cmd);
    state=next; return next;
  } catch(e) {
    await release(e.message); throw e;
  }
}
$('connect').onclick=()=>task(async()=>{
  if (serial) return release('Disconnected. A powered servo may continue holding the last pulse.');
  serial=new BenchSerial(()=>{release('USB connection lost. Capture is disabled.');});
  try {
    await serial.open();
    try { state=await serial.request('STATUS'); } catch (_) { state=await serial.request('STATUS'); }
    if (!synced() && !state.on) await request('LIMITS '+profile.safe_min_us+' '+profile.safe_max_us);
    preview(state.on?state.target:1500);
    notify(synced()?'Connected to Design D bench.':'Review the profile limits and press Apply limits.');
  } catch(e) { await release(e.message); }
});
function preview(value) {
  $('raw').value=value; $('slider').value=value;
}
$('slider').oninput=()=>preview(Number($('slider').value));
$('raw').oninput=()=>{if ($('raw').value!=='') $('slider').value=$('raw').value;};
async function move(pulse,op) {
  if (!canMove() || !C.safe(profile,pulse)) return notify('Target outside safe limits or limits not synchronized.');
  await task(async()=>{
    await request(op || 'PWM '+pulse);
    preview(state.target);
    notify('Applied '+state.pulse+' µs. Check physical alignment on the jig.');
  });
}
$('move').onclick=()=>move($('raw').valueAsNumber);
$('center').onclick=()=>move(1500);
$('off').onclick=()=>task(async()=>{await request('OFF'); notify('GPIO4 PWM disabled.');});
$('diagnostic').onclick=()=>{
  const a=$('angle').valueAsNumber;
  if (!$('angle').validity.valid || !Number.isFinite(a)) return notify('Enter a valid nominal angle.');
  const tenths=Math.round(10*a);
  move(500+Math.round((tenths+1350)*2000/2700),'ANGLE '+tenths);
};
for (const step of [-50,-10,-5,-1,1,5,10,50]) {
  const b=document.createElement('button'); b.textContent=signed(step)+' µs'; b.dataset.step=step;
  b.onclick=()=>move(state.target+step); $('fine').append(b);
}
$('limits').onclick=()=>task(async()=>{
  const lo=$('min').valueAsNumber,hi=$('max').valueAsNumber;
  if (!C.limits(lo,hi)) throw Error('Use whole µs within 500–2500 and a span of at least 2 µs.');
  if (profile.measured_us.concat(profile.reverse_us).some(n=>n!==null && (n<lo || n>hi)))
    throw Error('The new limits exclude a recording. Recalibrate that row first.');
  if (state && state.on && [state.target,state.pulse].some(v=>v<lo || v>hi)) throw Error('Disable PWM before narrowing limits past the held command.');
  if (serial) await request('LIMITS '+lo+' '+hi);
  if (profile.safe_min_us!==lo || profile.safe_max_us!==hi) edit(()=>{profile.safe_min_us=lo;profile.safe_max_us=hi;});
  notify('Safe limits applied.');
});

function button(label,handler,disabled) {
  const b=document.createElement('button'); b.textContent=label; b.onclick=handler; b.disabled=!!disabled;
  return b;
}
function cell(row,content) {
  const td=row.insertCell();
  if (content instanceof Node) td.append(content); else td.textContent=content;
  return td;
}
function captureBlocker(reverse) {
  if (!serial || !state) return 'Connect to the bench.';
  if (busy) return 'Wait for the current command.';
  if (!profile.assembly_id) return 'Create or load an assembly.';
  if (!synced()) return 'Review and apply the profile limits.';
  if (!state.on) return 'Move to a safe pulse to enable PWM.';
  return '';
}
function capture(i,reverse) {
  if (captureBlocker(reverse)) return;
  task(async()=>{
    const previous=state.pulse;
    await request('STATUS');
    if (!state.on || !synced() || state.pulse!==previous)
      throw Error('Command changed. Realign and approach the mark again.');
    selected=i;
    edit(()=>{
      profile[reverse?'reverse_us':'measured_us'][i]=state.pulse;
      if (!reverse) {
        if(profile.schema_version===1)profile.reverse_us[i]=null;
        profile.approach='untracked';
        const points=profile.measured_us.filter(Number.isInteger);
        const signs=points.slice(1).map((v,j)=>Math.sign(v-points[j]));
        profile.pulse_direction=signs.length && signs.every(s=>s===signs[0]) ? signs[0] || null : null;
      }
    });
    notify('Captured '+state.pulse+' µs at logical '+C.angles[i]+'° ('+(reverse?'reverse':'primary')+').');
  });
}
function markTarget(index=selected) {
  const known=C.angles.map((a,i)=>({a,p:profile.measured_us[i]})).filter(v=>v.p!==null)
    .sort((x,y)=>Math.abs(x.a-C.angles[index])-Math.abs(y.a-C.angles[index]));
  const a=C.angles[index], first=known[0] || {a:120,p:1500};
  if (profile.measured_us[index]!==null) return profile.measured_us[index];
  const inside=C.estimate(profile,index);
  if (inside!==null && known.some(k=>k.a<a) && known.some(k=>k.a>a)) return inside;
  const slope=known.length>=2 && profile.pulse_direction ?
    (known[1].p-first.p)/(known[1].a-first.a) : estimateSign*2000/240;
  return Math.round(first.p+(a-first.a)*slope);
}
$('mark').onchange=()=>{selected=C.angles.indexOf(Number($('mark').value));render();};
$('flip').onclick=()=>{estimateSign=-estimateSign;render();};
$('goto').onclick=()=>move(markTarget());
$('record').onclick=()=>capture(selected,false);
$('reverseRecord').onclick=()=>capture(selected,true);
function calibrationRows() {
  const body=$('measurements'); body.replaceChildren();
  C.angles.forEach((a,i)=>{
    const row=body.insertRow(), p=profile.measured_us[i], r=profile.reverse_us[i];
    for (const v of [a+'° / '+C.cad[i]+'°',p,r,C.knot(profile,i),p!==null && r!==null?Math.abs(r-p):null])
      cell(row,v===null?'—':String(v));
    row.classList.toggle('selected',selected===i);
  });
  const a=C.angles[selected], target=markTarget(), saved=profile.measured_us[selected]!==null;
  const legacy=profile.schema_version===1;
  $('record').textContent=legacy?'Record primary':'Record · increasing PWM';
  $('reverseRecord').textContent=legacy?'Record reverse':'Record · decreasing PWM';
  $('forwardLabel').textContent=legacy?'Primary µs':'Increasing µs';
  $('reverseLabel').textContent=legacy?'Reverse µs':'Decreasing µs';
  $('marks').replaceChildren(...C.angles.map((v,i)=>button(v+'°',()=>{selected=i;render();move(markTarget());},
    busy || !canMove() || !C.safe(profile,markTarget(i)))));
  $('mark').value=a;$('mark').disabled=busy;
  $('goto').textContent='Move to '+a+'°';
  $('goto').disabled=!canMove() || !C.safe(profile,target);
  $('flip').hidden=saved || !!profile.pulse_direction || a===120 && !profile.measured_us.some(Number.isInteger);
  $('flip').disabled=busy;
  $('record').disabled=!!captureBlocker(false);
  $('reverseRecord').disabled=(legacy && !saved) || !!captureBlocker(true);
  $('guide').textContent=(saved?'Recorded: ':'Estimated: ')+target+' µs. '+
    (!serial?'Connect USB.':!synced()?'Review and apply the assembly limits.':!C.safe(profile,target)?'Outside safe limits; use trims within verified travel.':
    !saved && !$('flip').hidden?'Direction not yet measured. If the estimate points the wrong way, flip it.':'Tweak until the pointer aligns.')+
    (state && state.on?' Applied: '+state.pulse+' µs.':'');
}
function chart() {
  const lo=profile.safe_min_us,hi=profile.safe_max_us,x=a=>72+a*2.4,y=v=>194-(v-lo)*165/(hi-lo);
  const parts=['<path d="M72 25V194H650" fill="none" stroke="#546f65"/>',
    '<text x="10" y="17">PWM (µs)</text><text x="255" y="240">Logical selector angle (°)</text>'];
  for(const v of [lo,Math.round((hi+lo)/2),hi]) parts.push('<text x="12" y="'+(y(v)+4)+'">'+v+'</text>');
  if ($('nominal').checked && profile.measured_us[2]!==null && profile.pulse_direction) {
    const origin=profile.measured_us[2], gradient=profile.pulse_direction*2000/270;
    const ends=[120+(lo-origin)/gradient,120+(hi-origin)/gradient].sort((a,b)=>a-b);
    const a=Math.max(0,ends[0]), b=Math.min(240,ends[1]);
    parts.push('<line x1="'+x(a)+'" y1="'+y(origin+(a-120)*gradient)+'" x2="'+x(b)+'" y2="'+y(origin+(b-120)*gradient)+'" stroke="#888" stroke-dasharray="6 4"/>');
  }
  const seg=$('slopes');seg.replaceChildren();
  C.angles.forEach((a,i)=>{
    const v=C.knot(profile,i);
    parts.push('<text text-anchor="middle" x="'+x(a)+'" y="215">'+a+'</text>');
    if(v!==null) parts.push('<circle cx="'+x(a)+'" cy="'+y(v)+'" r="5" fill="#b44829"/>');
    if(i<4) {
      const s=C.slope(profile,i);
      if(s!==null) parts.push('<line x1="'+x(a)+'" y1="'+y(v)+'" x2="'+x(a+60)+'" y2="'+y(C.knot(profile,i+1))+'" stroke="#365f4c" stroke-width="2"/>');
      const label=document.createElement('span'); label.textContent=a+'–'+(a+60)+'°: '+(s===null?'—':signed(+s.toFixed(2))+' µs/°');seg.append(label);
    }
  });
  $('chart').innerHTML=parts.join('');
}
function testRows(valid) {
  const body=$('targets');body.replaceChildren();
  for(const row of Stators.rows(stator)){
    const t=Hydraulic.target(stator,row.k,overrides),p=valid && t.allowed?C.interpolate(profile,t.angle):null;
    const r=body.insertRow();
    for(const v of [t.k?'Outlet '+t.k:'Idle',t.angle+'°',t.predicted??'Unknown',t.hole??'Unknown',p??'—'])cell(r,String(v));
    cell(r,button('Move',()=>{pickPort(t.k);move(p);},p===null || !canMove()));
  }
}
$('nominal').onchange=chart;
$('test').onclick=()=>{try{move(C.interpolate(profile,$('logical').valueAsNumber));}catch(e){notify(e.message);}};
function render() {
  const reason=invalid(), valid=!reason, complete=valid && !!profile.calibrated_at;
  $('nominal').disabled=profile.measured_us[2]===null || !profile.pulse_direction;
  $('held').textContent=state?(state.on?state.pulse+' µs':'Off'):'—';
  $('pulse').textContent='GPIO4 · 50 Hz'+(state && state.on?' · target '+state.target+' µs':'');
  $('needle').hidden=!state || !state.on;
  if(state && state.on) $('dial').style.setProperty('--angle',((state.pulse-1500)*.135)+'deg');
  $('slider').min=$('raw').min=profile.safe_min_us; $('slider').max=$('raw').max=profile.safe_max_us;
  $('loLegend').textContent=profile.safe_min_us; $('hiLegend').textContent=profile.safe_max_us;
  $('connect').textContent=serial?'Disconnect':'Connect USB';$('connect').disabled=busy || !navigator.serial;
  document.querySelectorAll('[data-motion]').forEach(b=>b.disabled=!canMove());
  $('center').disabled=!canMove() || !C.safe(profile,1500);
  $('off').disabled=!serial || busy;
  for(const b of $('fine').children) b.disabled=!canMove() || !state.on || !C.safe(profile,state.target+Number(b.dataset.step));
  for(const id of ['create','profiles','import','limits']) $(id).disabled=busy;
  for(const id of ['model','notes','displayName']) $(id).disabled=busy || !profile.assembly_id;
  $('test').disabled=!valid || !canMove(); $('complete').disabled=!valid || complete || busy || !storageOK;
  for(const id of ['json','csv','c']) $(id).disabled=!complete || busy || !storageOK;
  $('draft').disabled=!profile.assembly_id || busy;
  $('validation').textContent=reason || (complete?'Validated · '+profile.calibrated_at:'Calibration curve validated. Review the curve and backlash before completing.');
  $('handoff').hidden=!complete;$('sticker').textContent=profile.assembly_id;
  for(const id of ['saveProfile','reset','duplicate'])$(id).disabled=busy || !profile.assembly_id;
  const angle=valid && state?.on?C.logicalAt(profile,state.pulse):null;
  if(angle!==null)$('pulse').textContent+=' · estimated logical '+angle.toFixed(1)+'°';
  calibrationRows();chart();testRows(valid);renderLab(valid);pumpControls(valid);
}
$('complete').onclick=()=>{
  try {
    C.validate(profile);
    if (profile.measured_us.some((v,i)=>profile.reverse_us[i]!==null && Math.abs(profile.reverse_us[i]-v)>=10) &&
        !$('reviewed').checked) return notify('Review the backlash and select Accept flagged backlash.');
    $('reviewed').checked=false;
    profile.calibrated_at=new Date().toISOString();persist();render();
  } catch(e){notify(e.message);}
};
function download(ext,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type}));
  const a=document.createElement('a');a.href=url;a.download=profile.assembly_id.replace(/[^a-z0-9_-]/gi,'_')+ext;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
for(const [id,ext,type] of [['json','.json','application/json'],['csv','.csv','text/csv'],['c','.h','text/plain'],['draft','.draft.json','application/json']]) {
  $(id).onclick=()=>{try{
    if(id!=='draft') C.production(profile);
    const data=id==='draft'?{...profile,calibrated_at:null}:profile;
    download(ext,id==='csv'?C.csv(profile):id==='c'?C.header(profile):JSON.stringify(data,null,2)+'\n',type);
  }catch(e){notify(e.message);}};
}
$('import').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  await task(async()=>{
    const incoming=C.importProfile(JSON.parse(await file.text()));
    if(incoming.calibrated_at!==null) C.production(incoming);
    const old=localStorage.getItem(key(incoming.assembly_id));
    if(old!==null && !$('replaceProfile').checked) return notify('Enable profile overwrite before importing this ID.');
    $('replaceProfile').checked=false;
    profile=incoming;storedText=old;persist();fill();notify('Imported assembly '+profile.assembly_id+'.');
  });
};
