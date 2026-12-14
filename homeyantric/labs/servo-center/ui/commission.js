'use strict';
const el = id => document.getElementById(id);
let port, reader, writer, stream, state, lastSeen=0, pending=false, sent=0, connecting=false;
let indexRequested=false, usbNotice='Not connected.', usbOpened=0, usbReadError='';
function usbFailure(e){
  const why=e.name==='SecurityError' || e.name==='NotAllowedError'
    ? 'Serial access was denied. Open this page directly in Chrome and allow serial access.'
    : e.name==='NetworkError' || e.name==='InvalidStateError'
    ? 'Chrome could not open the port. Close any serial monitor or logger using it and try again.'
    : 'Check the native USB cable and try again in desktop Chrome.';
  return 'Cannot connect. '+why+' Browser: '+e.message;
}
const views=['initialize','calibrate','verify'];
let view=views.includes(sessionStorage.getItem('vc1.view'))?sessionStorage.getItem('vc1.view'):'initialize';
let lostEndpoints=false, savedEndpoint=false, snapshot=null;
try{snapshot=JSON.parse(sessionStorage.getItem('vc1.snapshot'));}catch(_){}
function rememberRun(){
  if(!state?.b)return;
  snapshot={schema:'VC1',assembly:el('identity').value.trim(),at:new Date().toISOString(),angles,
    first:{us:state.a,counts:state.ac},last:{us:state.b,counts:state.bc},results:structuredClone(results),directionalTests:structuredClone(directionalTests)};
  try{sessionStorage.setItem('vc1.snapshot',JSON.stringify(snapshot));}catch(_){}
}
function selectView(next){
  if(!views.includes(next))return;
  view=next;sessionStorage.setItem('vc1.view',next);render();
}
let selected=null, observation=null, syncWidth=false;
let results=[], trial=null, waitingAck='', previousPair='';
let syncCandidate=false, run=null, directionalTests=[], approachMessage='';
// Only an editable trial label and pulse cross over from the simulator.
const query=new URLSearchParams(location.search);
const draftOutlet=Number(query.get('outlet')), draftPulse=Number(query.get('candidate'));
let hasDraft=[1,2,3,4,5].includes(draftOutlet) && Number.isInteger(draftPulse) && draftPulse>=500 && draftPulse<=2500;
if(hasDraft){
  view='verify';el('analysisTools').open=true;
  el('approachOutlet').value=draftOutlet;
  el('candidate').value=draftPulse;
  approachMessage='Draft only. Connect to VC1 and review real travel limits before testing.';
}
function phasePlan(side){
  const target=el('candidate').valueAsNumber, max=el('approachMax').valueAsNumber;
  const low=Math.min(state?.a,state?.b), via=side==='lower'?target-200:max;
  if(![target,max,via].every(Number.isInteger) || max>2500 || low<500 ||
      target<low || target>max || via<low || via===target)return null;
  return [target,via,target];
}
function abortRun(reason){
  if(!run)return;
  run=null;approachMessage='Test stopped: '+reason+'. No further moves scheduled.';
}
function advanceRun(){
  if(!run)return;
  if(!state.valid || !state.b || performance.now()-sent>5000){abortRun('tracking or timeout');return;}
  if(!run.ack)return;
  const i=run.positions.length, pulse=run.pulses[i];
  if(state.pulse!==pulse){abortRun('unexpected pulse');return;}
  if(state.on){run.active=true;return;}
  if(!run.active || !state.settled)return;
  const delta=state.pos-run.positions[i-1];
  const sign=Math.sign((state.bc-state.ac)/(state.b-state.a)) * Math.sign(pulse-run.pulses[i-1]);
  if(i && delta*sign<=3){abortRun('no clear encoder movement in the requested direction');return;}
  run.positions.push(state.pos);
  if(i===2){
    const {outlet,side,pulses,positions}=run;
    directionalTests.push({outlet,side,pulses,positions,raw:state.raw,at:new Date().toISOString()});
    approachMessage='Outlet '+outlet+' from '+side+': '+pulses.join(' → ')+' µs. Final encoder '+displayDeg(state.raw)+'. Check visual alignment.';
    const opposite=directionalTests.slice().reverse().find(t=>t.outlet===outlet && t.pulses[0]===pulses[0] && t.side!==side);
    if(opposite)approachMessage+=' Compared with the last test from '+opposite.side+': '+displayDeg(state.pos-opposite.positions[2])+' difference.';
    run=null;rememberRun();return;
  }
  run.active=run.ack=false;send('MOVE '+run.pulses[i+1]);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)abortRun('bench tab hidden');});
const angles=[0,60,120,180,240];
const displayDeg=c=>(c*360/4096).toFixed(2)+'°';
const freshSession=()=>!!writer && !!state && performance.now()-lastSeen<900;
const notify=text=>{el('message').textContent=text;};
for (const i of angles.keys()) {
  const b=document.createElement('button'); b.dataset.test=i+1;b.textContent='Outlet '+(i+1);el('outlets').append(b);
}
function route(row){return (row.from??'—')+' → '+row.outlet;}
function showHistory(){
  const body=el('approaches');body.replaceChildren();
  for(const row of results.slice(-12).reverse()){
    const tr=body.insertRow();
    for(const value of [route(row),displayDeg(row.errorCounts),
          row.center?row.center.pulse+' µs':'—',row.center?displayDeg(row.center.raw):'—']){
      tr.insertCell().textContent=value;
    }
  }
  const centered=results.filter(r=>r.outlet===3 && r.center);
  const via1=centered.filter(r=>r.from===1).pop(), via5=centered.filter(r=>r.from===5).pop();
  el('comparison').textContent=via1 && via5?
    'At visual center, 1 → 3 minus 5 → 3: '+displayDeg(via1.center.counts-via5.center.counts)+
    ' encoder · '+(via1.center.pulse-via5.center.pulse)+' µs (latest pair).':'';

}
function render() {
  const online=freshSession(), ready=online && state.valid && !state.on && !pending && !run;
  for(const b of document.querySelectorAll('[data-approach]')){
    const steps=phasePlan(b.dataset.approach);
    b.disabled=!ready || !state?.b || view!=='verify' || !steps;
    b.textContent='Test from '+b.dataset.approach+(steps?' · '+steps.join(' → '):' · outside limits');
  }
  for(const id of ['candidate','approachMax','approachOutlet'])el(id).disabled=!!run;
  el('approachStatus').textContent=run?'Outlet '+run.outlet+' · step '+(run.positions.length+1)+'/3 · awaiting settled '+run.pulses[run.positions.length]+' µs.':approachMessage;
  const unconfirmed=pending && waitingAck && performance.now()-sent>2000;
  el('recovery').hidden=!unconfirmed;
  el('recoverUSB').disabled=connecting || !port;
  const lock=unconfirmed?
    'Move locked: no reply to '+waitingAck+'. Do not repeat the move. Use Reconnect this valve above after closing other tools using the board.':
    !writer?'Move locked: connect the valve controller by USB.':
    !online?'Move locked: no current valve readings. Check the native USB connection.':
    !state.valid?'Move locked: the encoder is not tracking.':
    run?'Move locked: a directional test is running.':
    pending?'Move locked: waiting for the controller to confirm the previous command.':
    state.on?'Move locked: the current move is still running.':
    view==='verify' && !state.b?'Move locked: save outlets 1 and 5 in Calibrate first.':'';
  el('motionLock').hidden=!lock;
  if(el('motionLock').textContent!==lock)el('motionLock').textContent=lock;
  const usbText=usbReadError || (writer && !connecting ? online?'Connected · receiving valve readings.':
    performance.now()-usbOpened>2500?'USB open, but no current VC1 valve readings. Check the valve firmware and close other serial tools.':
    'USB open · waiting for the first valve reading.':usbNotice);
  if(el('usbStatus').textContent!==usbText)el('usbStatus').textContent=usbText;
  el('usb').textContent=connecting?'Please wait…':port?'Disconnect':'Connect USB'; el('usb').disabled=connecting;
  el('drive').textContent=!online?'Awaiting valve controller':state.on?'PWM active':'PWM off';
  el('angle').textContent=online && state.valid?displayDeg(state.raw):'—';
  el('field').textContent=online?'Magnet '+(state.status&32?'detected':'not detected')+' · '+(state.status&16?'too weak':state.status&8?'too strong':'no strength flags')+' · AGC '+state.agc:'Waiting for VC1 telemetry';
  el('reading').textContent=online?'Last commanded pulse: '+(state.pulse?state.pulse+' µs':'none')+' · Tracking '+(state.valid?'valid':'invalid'):'Use valve-commission firmware on native USB.';
  const taughtFirst=online && !!state.a, taughtLast=online && !!state.b;
  for(const panel of document.querySelectorAll('[data-panel]'))panel.hidden=panel.id!==view;
  for(const tab of document.querySelectorAll('nav [data-view]'))tab.setAttribute('aria-current',tab.dataset.view===view?'step':'false');
  const slot=el(view==='verify'?'verifyTrims':'calTrims');
  if(el('manualControls').parentNode!==slot)slot.append(el('manualControls'));
  el('sessionStatus').textContent=!online?'No live telemetry · endpoint state unknown.':
    !state.valid?'Encoder tracking interrupted · motion unavailable.':
    taughtLast?'Assembly calibrated · both endpoints live.':
    lostEndpoints?'Live endpoints lost · reteach in Calibrate. Reindexing the horn is not required.':
    taughtFirst?'Calibration in progress · outlet 1 saved.':'Controller reports no taught endpoints.';
  el('step').textContent=!online?'Calibration status unknown':!state.valid?'Waiting for tracking':taughtLast?'Endpoints taught':taughtFirst?'Align outlet 5':'Align outlet 1';
  el('hint').textContent=!online?'Connect to see the current endpoints.':taughtLast?'Switch to Verify to check alignment. Start a new calibration only if you need to replace the endpoints.':
    'Look through outlet '+(taughtFirst?'5':'1')+'. Trim until visually centered, then save.';
  el('verifyHint').textContent=!online?
    (writer?'USB is open, but no current valve readings. Use the native USB JTAG/serial debug port, not the UART port.':'Click Connect USB and select the USB JTAG/serial debug unit to enable the outlet buttons.'):
    !state.valid?'The encoder is not tracking. Check its wiring and magnet before moving the valve.':
    !taughtLast?(taughtFirst?'In Calibrate, save outlet 5 to enable verification.':'In Calibrate, save outlets 1 and 5 to enable verification.'):
    !ready || trial?'Wait for the current command to finish.':'Click an outlet to move the valve there, then check alignment by eye.';
  document.querySelector('[data-action="first"]').hidden=!!taughtFirst;
  document.querySelector('[data-action="last"]').hidden=!taughtFirst || taughtLast;
  el('off').disabled=!writer;
  for (const b of document.querySelectorAll('[data-action],[data-step],[data-test]')) {
    b.disabled=!ready || (b.dataset.action==='index' && (view!=='initialize' || taughtFirst)) ||
      (['first','last'].includes(b.dataset.action) && view!=='calibrate') ||
      (b.dataset.test && view!=='verify') ||
      ((b.dataset.step || b.dataset.action==='move') && (view==='initialize' || (view==='verify' && !taughtLast))) || (b.dataset.step && !state?.pulse) ||
      (['first','last'].includes(b.dataset.action) && !state?.settled) ||
      (b.dataset.action==='last' && !state?.a) || (b.dataset.test && !state?.b);
  }
  el('first').textContent=online && state.a?state.a+' µs · '+state.ac+' counts':(online?'Not taught':'Unknown');
  el('last').textContent=online && state.b?state.b+' µs · '+state.bc+' counts':(online?'Not taught':'Unknown');
  el('reset').disabled=view!=='calibrate' || !ready || !taughtFirst;el('export').disabled=!snapshot && !taughtLast;
  el('export').textContent=taughtLast && (results.length || !snapshot)?'Export measurements':'Export last recorded run';
  const canInspect=!!(view==='verify' && ready && taughtLast && state.settled && state.g && observation);
  el('visualCheck').hidden=!canInspect;
  if(canInspect){
    el('visualPrompt').textContent=observation.visual?'Outlet '+observation.outlet+' recorded: '+observation.visual+'. Choose another outlet or test this one again.':
      'Look through outlet '+observation.outlet+'. Is the rotor hole centered?';
  }
  for(const b of document.querySelectorAll('[data-visual]'))b.disabled=!canInspect || !!observation?.visual;
  for(const b of el('outlets').children){
    b.setAttribute('aria-pressed',String(Number(b.dataset.test)===selected?.outlet));
  }
  const baseline=online && (state.g?state.gc:selected?.targetCounts);
  el('result').textContent=online && selected && Number.isFinite(baseline)?
    'Route '+route(selected)+' · nominal '+selected.nominal+' µs · encoder target '+displayDeg(baseline)+
    ' · measured '+displayDeg(state.pos)+' · error '+displayDeg(state.pos-baseline)+' · '+(state.settled?'settled':'not settled'):
    'Outlet targets come from the two saved endpoints.';
  el('captureCenter').hidden=!taughtLast;
  el('captureCenter').disabled=view!=='verify' || !ready || !state?.settled || !observation || !!observation.center;
  for(const b of document.querySelectorAll('[data-step]')){
    const next=(state?.pulse||0)+Number(b.dataset.step);
    if(next<500 || next>2500 || (trial && !state?.settled)) b.disabled=true;
  }
}
function ingest(line) {
  if(line.startsWith('VC1 ACK ')) {
    const ack=line.slice(8); if(run){
      if(ack==='MOVE' && waitingAck==='MOVE '+run.pulses[run.positions.length])run.ack=true;
      else abortRun('unexpected acknowledgement: '+ack);
    }
    if(ack==='TEST' && waitingAck.startsWith('TEST ')){
      syncCandidate=true;trial=Number(waitingAck.slice(5));el('approachOutlet').value=trial;
      selected={outlet:trial,from:observation?.outlet??null};
      observation=null;
    }
    if(ack==='MOVE' || ack==='TEST')syncWidth=true;
    if(ack==='OFF' || indexRequested){selected=observation=null;}
    if(ack==='MOVE' || ack==='OFF') trial=null;
    notify(({MOVE:'Pulse sent. Check physical alignment.',TEST:'Testing outlet. Observe alignment.',SAVED:'Endpoint recorded.',OFF:'PWM disabled.',INVALID_SPAN:'Sweep rejected. Check direction, gear pair and endpoint alignment.',NOT_SETTLED:'Wait for the encoder to settle before saving.'})[ack] || ack);
    if(ack==='MOVE' && indexRequested){
      el('orientation').open=true;
      notify('Midpoint commanded. When PWM is off, cut servo power. Fit the adapter with its large chamfer pointing toward the far end of the case, as shown.');
    }
    indexRequested=false;
    // Wait for the state report that follows the ACK before enabling buttons.
    if(ack==='SAVED')savedEndpoint=true;
    if(ack==='CLEARED'){state=null;lostEndpoints=false;}
    waitingAck='';return;
  }
  if(line.startsWith('VC1 EVENT ')){abortRun(line.slice(10));notify('Stopped: '+line.slice(10)+'. Inspect the mechanism; do not push harder.');trial=selected=observation=null;return;}
  if(!line.startsWith('VC1 STATE '))return;
  const v=line.slice(10).split(' ').map(Number);if(v.length!==14 || !v.every(Number.isSafeInteger))return;
  const [valid,on,settled,pulse,raw,pos,status,agc,a,ac,b,bc,g,gc]=v;
  if(state?.a && !a)lostEndpoints=true;
  if(a || waitingAck==='RESET')lostEndpoints=false;
  if(run && !freshSession())abortRun('telemetry gap');
  if(el('message').textContent==='Waiting for VC1 telemetry. Connecting does not command motion.')notify('Valve controller connected.');
  const changed=pulse!==state?.pulse;
  state={valid,on,settled,pulse,raw,pos,status,agc,a,ac,b,bc,g,gc};lastSeen=performance.now();
  const pair=[a,ac,b,bc].join('/');if(pair!==previousPair){abortRun('endpoints changed');directionalTests=[];el('approachMax').value=b?Math.max(a,b):'';if(!hasDraft)el('candidate').value=b?Math.round(a+(b-a)*(Number(el('approachOutlet').value)-1)/4):'';if(b)hasDraft=false;results=[];trial=selected=observation=null;previousPair=pair;showHistory();}
  if(savedEndpoint){rememberRun();savedEndpoint=false;}
  if((syncWidth || changed) && pulse)el('width').value=pulse;
  syncWidth=false;
  if(syncCandidate && g){el('candidate').value=g;syncCandidate=false;}
  if(selected && g){selected.nominal=g;selected.targetCounts=gc;}
  if(trial && g && settled){
    observation={...selected,targetCounts:gc,actualCounts:pos,errorCounts:pos-gc,at:new Date().toISOString()};
    results.push(observation);trial=null;rememberRun();showHistory();
  }
  if(!waitingAck)pending=false;advanceRun();render();
}
async function listen(r) {
  let buffer='';const decoder=new TextDecoder();
  try { for (;;) {
    const {value,done}=await r.read();if(done)break;
    const lines=(buffer+decoder.decode(value,{stream:true})).split('\n');buffer=lines.pop().slice(-512);
    lines.forEach(l=>ingest(l.trim()));
  }} catch(e){usbReadError='USB read failed: '+e.message+'. Disconnect and try again.';notify(usbReadError);}
  finally {if(!connecting && !usbReadError)usbReadError='The USB stream ended. Disconnect and try again.';abortRun('USB closed');r.releaseLock();state=null;render();}
}
async function closeUSB(){
  abortRun('disconnected');
  try {await reader?.cancel();await stream;writer?.releaseLock();await port?.close();}
  finally {reader=writer=port=state=null;pending=false;waitingAck='';results=[];trial=null;previousPair='';selected=observation=null;syncWidth=false;showHistory();render();}
}
async function openUSB(device){
  usbReadError='';usbNotice='Opening the selected USB port…';render();
  port=device;await port.open({baudRate:115200});
  usbOpened=performance.now();reader=port.readable.getReader();writer=port.writable.getWriter();stream=listen(reader);
  notify('Waiting for VC1 telemetry. Connecting does not command motion.');
}
el('recoverUSB').onclick=async()=>{
  if(connecting || !port || !pending || !waitingAck)return;
  const device=port;
  connecting=true;render();
  try{
    // Keep completed observations if the controller still reports the same endpoints.
    const retained={results,directionalTests,previousPair};
    await closeUSB();
    ({results,directionalTests,previousPair}=retained);
    indexRequested=syncCandidate=savedEndpoint=false;
    showHistory();await openUSB(device);
  }catch(e){usbNotice=usbFailure(e);notify(usbNotice);try{await closeUSB();}catch(_){}}
  finally{connecting=false;render();}
};
el('usb').onclick=async()=>{
  connecting=true;render();
  try {
    if(port){await closeUSB();usbReadError='';usbNotice='Disconnected.';return;}
    if(!navigator.serial)throw Error('Use a Web Serial browser on localhost.');
    const filters=[{usbVendorId:0x303a,usbProductId:0x1001}];
    usbNotice='In the chooser, click the USB JTAG/serial debug unit row, then click Connect.';render();
    let device;
    try{device=await navigator.serial.requestPort({filters});}
    catch(e){if(e.name!=='NotFoundError')throw e;usbNotice='Not connected: no port was selected. Use the native USB socket (not UART). Click the device row, then Connect.';notify(usbNotice);return;}
    await openUSB(device);
  }catch(e){usbNotice=usbFailure(e);notify(usbNotice);try{await closeUSB();}catch(_){}}
  finally{connecting=false;render();}
};
async function send(cmd,index=false){
  if(!writer || (cmd!=='OFF' && (!freshSession() || pending)))return;
  indexRequested=index;pending=true;sent=performance.now();waitingAck=cmd;render();
  try{await writer.write(new TextEncoder().encode('VC1 '+cmd+'\n'));}
  catch(e){abortRun('serial write failed');notify(e.message);state=null;render();}
}
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b || b.disabled)return;
  if(b.id==='off'){abortRun('PWM disabled');return send('OFF');}
  if(b.dataset.view){abortRun('left test');selectView(b.dataset.view);return;}
  if(run)return;
  if(b.dataset.approach){
    const side=b.dataset.approach,pulses=phasePlan(side);
    if(!pulses || !freshSession() || !state.valid || !state.b || state.on || pending)return;
    run={outlet:Number(el('approachOutlet').value),side,pulses,positions:[],ack:false,active:false};
    trial=observation=selected=null;send('MOVE '+pulses[0]);return;
  }
  const a=b.dataset.action;
  if(b.dataset.visual){
    if(!freshSession() || pending || !state.valid || state.on || !state.settled || !state.g || !observation || observation.visual)return;
    observation.visual=b.dataset.visual;rememberRun();render();return;
  }
  if(b.id==='captureCenter'){
    if(!freshSession() || pending || !state.valid || !state.settled || !observation || observation.center)return;
    observation.center={pulse:state.pulse,raw:state.raw,counts:state.pos,errorCounts:state.pos-observation.targetCounts,at:new Date().toISOString()};
    rememberRun();showHistory();render();notify('Visual center recorded for '+route(observation)+'. Endpoints unchanged.');return;
  }
  if(b.id==='reset')return send('RESET');
  if(a==='first' || a==='last'){
    send(a.toUpperCase());
    return;
  }
  if(b.dataset.test){
    send('TEST '+b.dataset.test);
    return;
  }
  if(!['index','move'].includes(a) && !b.dataset.step)return;
  const us=b.dataset.step?state.pulse+Number(b.dataset.step):a==='index'?1500:el('width').valueAsNumber;
  if(!Number.isInteger(us)||us<500||us>2500){notify('Enter an integer pulse within 500–2500 µs and verified mechanical travel.');return;}
  send('MOVE '+us,a==='index');
});
el('export').onclick=()=>{
  if(freshSession() && state.b && (results.length || !snapshot))rememberRun();
  if(!snapshot)return;
  const assembly=el('identity').value.trim() || snapshot.assembly;if(!assembly){notify('Enter an assembly ID for the report.');return;}
  const data={...snapshot,assembly};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='valve-commission.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
el('identity').addEventListener('change',rememberRun);
for(const id of ['candidate','approachMax','approachOutlet'])el(id).oninput=()=>{
  if(id==='approachOutlet' && state?.b)el('candidate').value=Math.round(state.a+(state.b-state.a)*(Number(el(id).value)-1)/4);
  approachMessage='';render();
};
setInterval(()=>{if(run && (!freshSession() || performance.now()-sent>5000))abortRun('telemetry or settle timeout');if(pending && performance.now()-sent>2000 && waitingAck){notify('Command not confirmed. Follow the USB recovery steps below.');}render();},250);
render();
