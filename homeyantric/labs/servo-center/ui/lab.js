'use strict';
const customKey='designD.stators.v1', resultPrefix='designD.alignment.v1/';
let customs=[],stator,overrides=Hydraulic.empty(),port=1;
function profiles(){
  return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).flatMap(k=>{
    try{return [C.importProfile(JSON.parse(localStorage.getItem(k)))];}catch{return [];}
  });
}
function results(){
  return Object.keys(localStorage).filter(k=>k.startsWith(resultPrefix))
    .map(k=>JSON.parse(localStorage.getItem(k))).sort((a,b)=>a.timestamp.localeCompare(b.timestamp));
}
function initLab(){
  const seed=Object.assign(C.blank(),{assembly_id:'Servo 1',measured_us:[691,1096,1536,1956,2393],
    reverse_us:[691,1096,1531,1956,2393],pulse_direction:1,notes:'Supplied five-point jig measurements.'});
  if(localStorage.getItem(key(seed.assembly_id))===null)localStorage.setItem(key(seed.assembly_id),JSON.stringify(seed));
  customs=JSON.parse(localStorage.getItem(customKey)||'[]').map(Stators.validate);
  const all=[...Stators.presets,...customs];
  $('stator').replaceChildren(...all.map(s=>new Option(s.id+' · '+s.status,s.id)));
  const s=all.find(s=>s.id===localStorage.getItem('designD.stator'))||all[0];
  const n=Number(localStorage.getItem('designD.count'));
  setStator(s.id==='Universal' && Number.isInteger(n) && n>=1 && n<=6?{...s,count:n}:s);
}
function setStator(s){
  clearWindow();stator=structuredClone(s); overrides=Hydraulic.empty();port=1;
  $('stator').value=s.id;$('outlets').value=s.count;$('statorEdit').value=JSON.stringify(s,null,2);
  $('port').replaceChildren(...Stators.rows(s).map(t=>new Option(t.k?'Outlet '+t.k:'Idle',t.k)));
  $('port').value=port;syncOverrides();
}
function syncOverrides(){
  for(const [id,v] of [['expPhase',overrides.phase],['expDir',overrides.direction],['expReserve',overrides.reserve],['expAngle',overrides.angles[port]]])
    $(id).value=v??'';
}
function clearWindow(){for(const id of ['windowFirst','windowLast'])$(id).value='';}
function pickPort(k){clearWindow();port=k;$('port').value=k;syncOverrides();render();}
$('port').onchange=()=>pickPort(Number($('port').value));
$('stator').onchange=()=>{
  const s=[...Stators.presets,...customs].find(x=>x.id===$('stator').value);
  setStator(s);localStorage.setItem('designD.stator',s.id);render();
};
$('saveStator').onclick=()=>{
  try{
    const s=Stators.validate(JSON.parse($('statorEdit').value));
    if(Stators.presets.some(x=>x.id===s.id))throw Error('Give your custom stator a new ID; supplied revisions are read-only.');
    const saved=JSON.parse(localStorage.getItem(customKey)||'[]');
    if(saved.some(x=>x.id===s.id)&&!$('replaceStator').checked)return notify('Enable stator overwrite first.');
    $('replaceStator').checked=false;
    customs=saved.filter(x=>x.id!==s.id).concat(s);localStorage.setItem(customKey,JSON.stringify(customs));
    localStorage.setItem('designD.stator',s.id);initLab();render();
  }catch(e){notify(e.message);}
};
$('outlets').onchange=()=>{const n=Number($('outlets').value);localStorage.setItem('designD.count',n);setStator({...Stators.presets[0],count:n});render();};
$('applyExp').onclick=()=>{
  try{
    const n=(id,lo,hi)=>{
      const e=$(id);if(e.validity.badInput)throw Error('Invalid number.');
      if(e.value==='')return null;
      const v=Number(e.value);if(!Number.isFinite(v)||v<lo||v>hi)throw Error('Override outside range.');return v;
    };
    const o={phase:n('expPhase',-360,360),direction:n('expDir',-1,1),reserve:n('expReserve',0,240),angles:{...overrides.angles}};
    const a=n('expAngle',0,240);if(a===null)delete o.angles[port];else o.angles[port]=a;
    overrides=o;render();
  }catch(e){notify(e.message);}
};
$('clearExp').onclick=()=>{overrides=Hydraulic.empty();syncOverrides();render();};
$('saveProfile').onclick=()=>{persist();render();};
$('duplicate').onclick=()=>{
  const id=$('copyId').value.trim();
  if(!id)return notify('Enter a new copy ID first.');if(localStorage.getItem(key(id))!==null)return notify('ID already exists.');
  profile={...structuredClone(profile),assembly_id:id,calibrated_at:null};storedText=null;persist();fill();
};
$('reset').onclick=()=>{
  if(!$('permitClear').checked)return notify('Select Permit clearing readings first.');
  $('permitClear').checked=false;
  edit(()=>Object.assign(profile,{schema_version:2,measured_us:Array(5).fill(null),reverse_us:Array(5).fill(null),pulse_direction:null,approach:'untracked'}));
};
function withinTest(p){
  if(!C.safe(profile,p) || invalid())return false;
  const a=C.logicalAt(profile,p);
  return a!==null && a<=240-(overrides.reserve??stator.reserve??0);
}
$('alignMove').onclick=()=>{
  const t=Hydraulic.target(stator,port,overrides);
  if(t.allowed && !invalid())move(C.interpolate(profile,t.angle));
};
for(const [id,sign] of [['jogDown',-1],['jogUp',1]]){
  $(id).onclick=()=>{
    const v=state?.target+sign*Number($('jogStep').value);
    if(state?.on && withinTest(v))move(v);
  };
}
$('jogStep').onchange=()=>render();
$('observe').onclick=()=>{
  if(captureBlocker()||!withinTest(state.pulse))return;
  task(async()=>{
    const before=state.pulse;await request('STATUS');
    if(state.pulse!==before||!state.on||!synced())throw Error('State changed; verify alignment again.');
    const r=Hydraulic.observation(profile,stator,port,overrides,state,$('approached').value,$('observations').value);
    const windowValue=id=>{
      const el=$(id);
      if(el.value==='' && !el.validity.badInput)return null;
      if(!withinTest(el.valueAsNumber))throw Error('Visibility-window readings must be within calibrated travel.');
      return el.valueAsNumber;
    };
    r.first_visible_us=windowValue('windowFirst');r.last_visible_us=windowValue('windowLast');
    r.window_center_us=r.first_visible_us!==null && r.last_visible_us!==null?(r.first_visible_us+r.last_visible_us)/2:null;
    localStorage.setItem(resultPrefix+crypto.randomUUID(),JSON.stringify(r));notify('Saved visual alignment. Servo calibration unchanged.');
  });
};
function renderLab(valid){
  const t=Hydraulic.target(stator,port,overrides),calc=valid && t.allowed?C.interpolate(profile,t.angle):null;
  const exp=JSON.stringify(overrides)!==JSON.stringify(Hydraulic.empty());
  $('outlets').disabled=busy || stator.id!=='Universal';
  for(const id of ['stator','saveStator','applyExp','clearExp','port','approached'])$(id).disabled=busy;
  $('statorInfo').textContent=stator.revision+' · '+stator.status+' · '+stator.notes;
  $('alignmentInfo').textContent=(exp?'EXPERIMENTAL OVERRIDE · ':'Nominal · ')+t.nominal+'° nominal / '+t.angle+'° target · '+
    (t.allowed?(calc??'—')+' µs calculated':'outside travel reserve or calibrated span')+' · '+(state?.on?state.pulse+' µs applied':'output not active');
  $('alignMove').disabled=calc===null || !canMove();
  for(const [id,sign] of [['jogDown',-1],['jogUp',1]])$(id).disabled=!canMove()||!state?.on||!withinTest(state.target+sign*Number($('jogStep').value));
  $('observe').disabled=!!captureBlocker()||!t.allowed||!withinTest(state?.pulse);
  const rs=results(),last=rs.filter(r=>r.assembly===profile.assembly_id&&r.stator===stator.id&&r.revision===stator.revision&&r.outlet===port).pop();
  $('lastObservation').textContent=last?'Last visual alignment: '+last.aligned_us+' µs · estimated '+last.estimated_deg.toFixed(2)+'° · deviation '+signed(+last.deviation_deg.toFixed(2))+'° / '+signed(last.deviation_us)+' µs · '+last.approach+' PWM.':'No visual alignments recorded for this combination.';
  const body=$('compare');body.replaceChildren();
  for(const p of profiles()){
    const row=body.insertRow();
    for(const v of [p.name?p.assembly_id+' · '+p.name:p.assembly_id,C.angles.map((_,i)=>C.knot(p,i)??'—').join(' / '),
      C.angles.map((_,i)=>C.difference(p,i)).map(d=>d?Math.abs(d.us):'—').join(' / '),
      [0,1,2,3].map(i=>C.slope(p,i)?.toFixed(2)??'—').join(' / ')])cell(row,v);
  }
  const groups=$('groups');groups.replaceChildren();
  for(const g of Hydraulic.groups(rs)){
    const r=g.first,row=groups.insertRow();
    for(const v of [r.assembly+' / '+r.stator+' '+r.revision+' / '+r.outlet,r.approach+' / '+(JSON.stringify(r.overrides)===JSON.stringify(Hydraulic.empty())?'nominal':JSON.stringify(r.overrides)),
      g.n,g.mean.toFixed(1),g.error.toFixed(2),g.spread,g.margin])cell(row,String(v));
  }
}
$('resultsJson').onclick=()=>download('.bench.json',JSON.stringify({assemblies:profiles(),stators:[...Stators.presets,...customs],observations:results()},null,2),'application/json');
$('resultsCsv').onclick=()=>{
  const rs=results();if(!rs.length)return notify('No alignment records to export.');
  const fields=Object.keys(rs[0]),quote=x=>'"'+String(typeof x==='object'?JSON.stringify(x):x).replaceAll('"','""')+'"';
  download('.observations.csv',[fields,...rs.map(r=>fields.map(k=>r[k]))].map(row=>row.map(quote).join(',')).join('\n'),'text/csv');
};

// Firmware cuts power independently at the requested deadline. No run is
// possible on a servo-only controller; old firmware rejects PCHECK.
let pumpCap=false,prepared=null,runToken=0,stopping=false,activeRun=false;
const waitMs=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function prepKey(){return JSON.stringify([profile,stator,port,overrides,state?.target,state?.pulse]);}
function pumpControls(valid){
  const t=Hydraulic.target(stator,port,overrides);
  $('pumpCheck').disabled=!serial || busy || stopping;
  $('pumpPrepare').disabled=!pumpCap || !valid || !canMove() || !t.allowed || !port || stopping;
  $('pumpRun').disabled=$('pumpPrepare').disabled || prepared!==prepKey();
  $('pumpStop').disabled=!serial || !pumpCap || stopping;
  $('pumpState').textContent=activeRun?'Timed run in progress.':stopping?'Stopping…':
    !pumpCap?'Unavailable until configured firmware reports a pump driver.':
    prepared===prepKey()?'Settled. Inspect alignment through the barb before running.':'Pump available · prepare the selected outlet first.';
}
$('pumpCheck').onclick=()=>task(async()=>{
  try{await serial.request('PCHECK');pumpCap=true;notify('Timed pump driver enabled by firmware.');}
  catch(e){pumpCap=false;notify('Pump unavailable: '+e.message);}
});
$('pumpPrepare').onclick=()=>task(async()=>{
  const t=Hydraulic.target(stator,port,overrides);
  if(!pumpCap || !port || !t.allowed || !synced())throw Error('Choose a valid hydraulic target.');
  const targetKey=JSON.stringify([profile,stator,port,overrides]);
  const token=++runToken,pwm=C.interpolate(profile,t.angle);
  await request('PSTOP'); if(token!==runToken)return;
  await request('PWM '+pwm);preview(state.target);
  await waitMs(600);
  if(token===runToken && targetKey===JSON.stringify([profile,stator,port,overrides]) && state?.on && state.target===pwm)prepared=prepKey();
});
$('pumpRun').onclick=()=>task(async()=>{
  const ms=$('duration').valueAsNumber,token=++runToken;
  if(!pumpCap || !prepared || prepared!==prepKey() || !Number.isInteger(ms)||ms<100||ms>3000)
    throw Error('Prepare the outlet and choose 100–3000 ms.');
  prepared=null;
  try{
    await request('PRUN '+ms);if(token!==runToken)return;
    activeRun=true;render();
    const end=performance.now()+ms;
    while(token===runToken && performance.now()<end)await waitMs(25);
  }finally{
    if(token===runToken && serial)await request('PSTOP');
    activeRun=false;
  }
});
$('pumpStop').onclick=async()=>{
  ++runToken;prepared=null;activeRun=false;stopping=true;render();
  try{
    const link=serial;
    while(link && link===serial && link.pending)await waitMs(5);
    if(!link || link!==serial)throw Error('No link: use hardware cutoff.');
    await request('PSTOP');notify('Pump stop acknowledged.');
  }catch(e){notify(e.message+' Use hardware cutoff if needed.');}
  finally{stopping=false;render();}
};

initLab();
const current=localStorage.getItem('designD.current');
if(current && localStorage.getItem(key(current))) load(current);else fill();
if(!navigator.serial) notify('Use desktop Chrome or Edge on localhost to connect over USB.');
