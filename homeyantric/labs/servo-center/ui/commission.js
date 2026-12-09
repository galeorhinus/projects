'use strict';
const el = id => document.getElementById(id);
let port, reader, writer, stream, state, lastSeen=0, pending=false, sent=0, connecting=false;
let indexRequested=false;
let results=[], trial=null, waitingAck='', previousPair='';
const angles=[0,60,120,180,240];
const displayDeg=c=>(c*360/4096).toFixed(2)+'°';
const freshSession=()=>!!writer && !!state && performance.now()-lastSeen<900;
const notify=text=>{el('message').textContent=text;};
for (const [i,a] of angles.entries()) {
  const b=document.createElement('button'); b.dataset.test=i+1;b.textContent='Outlet '+(i+1)+' · '+a+'°';el('outlets').append(b);
}
function render() {
  const online=freshSession(), ready=online && state.valid && !state.on && !pending;
  el('usb').textContent=port?'Disconnect':'Connect USB'; el('usb').disabled=connecting;
  el('drive').textContent=!online?'Awaiting valve controller':state.on?'PWM active':'PWM off';
  el('angle').textContent=online && state.valid?displayDeg(state.raw):'—';
  el('field').textContent=online?'Magnet '+(state.status&32?'detected':'not detected')+' · '+(state.status&16?'too weak':state.status&8?'too strong':'no strength flags')+' · AGC '+state.agc:'Waiting for VC1 telemetry';
  el('reading').textContent=online?'Last commanded pulse: '+(state.pulse?state.pulse+' µs':'none')+' · Tracking '+(state.valid?'valid':'invalid'):'Use valve-commission firmware on native USB.';
  const taughtFirst=online && !!state.a, taughtLast=online && !!state.b;
  el('step').textContent=taughtLast?'Both endpoints saved':taughtFirst?'Align outlet 5':'Align outlet 1';
  el('hint').textContent=taughtLast?'Use the outlet buttons below to verify the valve. Clear the session to reteach.':
    'Look through outlet '+(taughtFirst?'5':'1')+'. Move near it, trim until the rotor hole is centered, then save.';
  document.querySelector('[data-action="first"]').hidden=!!taughtFirst;
  document.querySelector('[data-action="last"]').hidden=!taughtFirst || taughtLast;
  el('off').disabled=!writer;
  for (const b of document.querySelectorAll('[data-action],[data-step],[data-test]')) {
    b.disabled=!ready || (b.dataset.step && !state?.pulse) ||
      (['first','last'].includes(b.dataset.action) && !state?.settled) ||
      (b.dataset.action==='last' && !state?.a) || (b.dataset.test && !state?.b);
  }
  el('first').textContent=online && state.a?state.a+' µs · '+state.ac+' counts':'Not taught';
  el('last').textContent=online && state.b?state.b+' µs · '+state.bc+' counts':'Not taught';
  el('reset').disabled=!online || pending;el('export').disabled=!online || !state.b;
  el('result').textContent=online && state.g?'Encoder target '+displayDeg(state.gc)+' · measured '+displayDeg(state.pos)+' (unwrapped) · error '+displayDeg(state.pos-state.gc)+' · '+(state.settled?'settled':'not settled'):
    'Outlet positions are calculated from the two assembled-valve endpoints.';
}
function ingest(line) {
  if(line.startsWith('VC1 ACK ')) {
    const ack=line.slice(8); if(ack==='TEST' && waitingAck.startsWith('TEST '))trial=Number(waitingAck.slice(5));
    if(ack==='MOVE' || ack==='OFF') trial=null;
    notify(({MOVE:'Pulse sent. Check physical alignment.',TEST:'Testing outlet. Observe alignment.',SAVED:'Endpoint recorded.',OFF:'PWM disabled.',INVALID_SPAN:'Sweep rejected. Check direction, gear pair and endpoint alignment.',NOT_SETTLED:'Wait for the encoder to settle before saving.'})[ack] || ack);
    if(ack==='MOVE' && indexRequested){
      el('orientation').open=true;
      notify('Midpoint commanded. When PWM is off, cut servo power. Fit the adapter with its large chamfer pointing toward the far end of the case, as shown.');
    }
    indexRequested=false;
    // Wait for the state report that follows the ACK before enabling buttons.
    waitingAck='';return;
  }
  if(line.startsWith('VC1 EVENT ')){notify('Stopped: '+line.slice(10)+'. Inspect the mechanism; do not push harder.');trial=null;return;}
  if(!line.startsWith('VC1 STATE '))return;
  const v=line.slice(10).split(' ').map(Number);if(v.length!==14 || !v.every(Number.isSafeInteger))return;
  const [valid,on,settled,pulse,raw,pos,status,agc,a,ac,b,bc,g,gc]=v;
  state={valid,on,settled,pulse,raw,pos,status,agc,a,ac,b,bc,g,gc};lastSeen=performance.now();
  const pair=[a,ac,b,bc].join('/');if(pair!==previousPair){results=[];trial=null;previousPair=pair;}
  if(trial && g && settled){results.push({outlet:trial,targetCounts:gc,actualCounts:pos,errorCounts:pos-gc,at:new Date().toISOString()});trial=null;}
  if(!waitingAck)pending=false;render();
}
async function listen(r) {
  let buffer='';const decoder=new TextDecoder();
  try { for (;;) {
    const {value,done}=await r.read();if(done)break;
    const lines=(buffer+decoder.decode(value,{stream:true})).split('\n');buffer=lines.pop().slice(-512);
    lines.forEach(l=>ingest(l.trim()));
  }} catch(e){notify('Connection lost: '+e.message);}
  finally {r.releaseLock();state=null;render();}
}
async function closeUSB(){
  try {await reader?.cancel();await stream;writer?.releaseLock();await port?.close();}
  finally {reader=writer=port=state=null;pending=false;waitingAck='';results=[];trial=null;previousPair='';render();}
}
el('usb').onclick=async()=>{
  connecting=true;render();
  try {
    if(port){await closeUSB();return;}
    if(!navigator.serial)throw Error('Use a Web Serial browser on localhost.');
    port=await navigator.serial.requestPort();await port.open({baudRate:115200});
    reader=port.readable.getReader();writer=port.writable.getWriter();stream=listen(reader);
    notify('Waiting for VC1 telemetry. Connecting does not command motion.');
  }catch(e){notify(e.message);try{await closeUSB();}catch(_){}}
  finally{connecting=false;render();}
};
async function send(cmd,index=false){
  if(!writer || (cmd!=='OFF' && (!freshSession() || pending)))return;
  indexRequested=index;pending=true;sent=performance.now();waitingAck=cmd;render();
  try{await writer.write(new TextEncoder().encode('VC1 '+cmd+'\n'));}
  catch(e){notify(e.message);state=null;render();}
}
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b || b.disabled)return;
  const a=b.dataset.action;
  if(b.id==='off')return send('OFF');
  if(b.id==='reset' && confirm('Clear both live endpoints and test results?'))return send('RESET');
  if(a==='first' || a==='last'){
    if(confirm('Rotor hole visibly centered at outlet '+(a==='first'?1:5)+'?'))send(a.toUpperCase());
    return;
  }
  if(b.dataset.test){
    if(confirm('Move to outlet '+b.dataset.test+' with the pump disconnected?'))send('TEST '+b.dataset.test);
    return;
  }
  if(!['index','move'].includes(a) && !b.dataset.step)return;
  const us=b.dataset.step?state.pulse+Number(b.dataset.step):a==='index'?1500:el('width').valueAsNumber;
  if(!Number.isInteger(us)||us<500||us>2500){notify('Enter an integer pulse within 500–2500 µs and verified mechanical travel.');return;}
  if(a==='index'){
    if(!confirm('Move to nominal 120° (1500 µs)? Keep the shaft clear and pump disconnected. This will not clear calibration.'))return;
  }else if(!b.dataset.step && !confirm('Command '+us+' µs? Keep the horn clear and pump disconnected.'))return;
  el('width').value=us;send('MOVE '+us,a==='index');
});
el('export').onclick=()=>{
  const assembly=el('identity').value.trim();if(!assembly){notify('Enter an assembly ID for the report.');return;}
  const data={schema:'VC1',assembly,at:new Date().toISOString(),angles,first:{us:state.a,counts:state.ac},last:{us:state.b,counts:state.bc},results};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='valve-commission.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
setInterval(()=>{if(pending && performance.now()-sent>2000 && waitingAck){notify('No acknowledgement. Disconnect and verify firmware before retrying.');}render();},250);
render();
