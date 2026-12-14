"""Exercise the assembled-valve page in Chrome with entirely synthetic telemetry."""
import os, re, shutil, subprocess, tempfile
from pathlib import Path

ui = Path(__file__).resolve().parents[1] / "ui"
chrome = os.environ.get("CHROME") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
script = """
addEventListener('DOMContentLoaded',async()=>{
 try {
  const check=(x,msg)=>{if(!x)throw Error(msg)};
  const button=s=>document.querySelector(s);
  const first=button('[data-action=first]'),last=button('[data-action=last]');
  check(first.disabled && last.hidden && button('[data-test]').disabled,'offline');
  let picker;
  Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async options=>{picker=options;throw new DOMException('not selected','NotFoundError')}}});
  await el('usb').onclick();
  check(picker.filters.length===1 && picker.filters[0].usbVendorId===0x303a && picker.filters[0].usbProductId===0x1001 && el('message').textContent.includes('not UART'),'native USB picker and empty selection guidance');
  check(el('usbStatus').textContent.includes('no port was selected'),'cancel visible beside USB');
  navigator.serial.requestPort=async()=>({open:async()=>{throw new DOMException('Failed to open serial port','NetworkError')},close:async()=>{}});
  await el('usb').onclick();render();
  check(el('usb').textContent==='Connect USB' && el('usbStatus').textContent.includes('Cannot connect') && el('usbStatus').textContent.includes('Failed to open serial port'),'persistent open failure and browser reason');
  const cmds=[]; writer={write:async data=>cmds.push(new TextDecoder().decode(data).trim())};
  window.confirm=window.alert=window.prompt=()=>{throw Error('Unexpected popup')};
  ingest('ACK ca13 0 0 1500 500 2500');check(first.disabled,'reject old firmware');
  ingest('VC1 STATE 1 0 0 0 500 500 32 72 0 0 0 0 0 0');
  check(first.disabled && !button('[data-action=index]').disabled,'ready');
  button('[data-action=index]').click();check(cmds.pop()==='VC1 MOVE 1500','reset commands midpoint');
  ingest('VC1 ACK MOVE');check(el('orientation').open && el('message').textContent.includes('far end'),'orientation reminder');
  ingest('VC1 STATE 1 0 1 690 500 500 32 72 0 0 0 0 0 0');
  button('nav [data-view=calibrate]').click();check(!cmds.length && !el('calibrate').hidden,'Calibrate navigation only');
  first.click();check(cmds.pop()==='VC1 FIRST','save first');
  sent=performance.now()-3000;render();check(button('[data-action=move]').disabled && !el('motionLock').hidden && el('motionLock').textContent.includes('no reply to FIRST'),'missing ACK explains lock beside Move');
  ingest('VC1 ACK SAVED');ingest('VC1 STATE 1 0 1 690 500 500 32 72 690 500 0 0 0 0');
  check(first.hidden && !last.hidden && !last.disabled,'second endpoint');
  ingest('VC1 STATE 1 0 1 2300 3231 3231 32 72 690 500 0 0 0 0');last.click();
  check(cmds.pop()==='VC1 LAST','save last');
  ingest('VC1 ACK SAVED');ingest('VC1 STATE 1 0 1 2300 3231 3231 32 72 690 500 2300 3231 0 0');
  for(const name of ['verify','initialize','calibrate','verify']){
    button('nav [data-view='+name+']').click();check(!el(name).hidden && !cmds.length && state.a===690 && state.b===2300,'navigation preserves endpoints');
  }
  check(!el('analysisTools').open && el('analysisTools').contains(el('candidate')) && !el('outlets').hidden,'outlets first, pulses optional');
  button('[data-test="3"]').click();check(cmds.pop()==='VC1 TEST 3','outlet 3');
  ingest('VC1 ACK TEST');ingest('VC1 STATE 1 0 1 1495 1869 1869 32 70 690 500 2300 3231 1495 1866');
  check(!el('visualCheck').hidden,'visual inspection ready');button('[data-visual=aligned]').click();
  check(snapshot.results[0].visual==='aligned' && !cmds.length,'inspection saved without motion');el('analysisTools').open=true;
  check(results.length===1 && results[0].errorCounts===3,'settled error');
  check(el('width').value==='1495','TEST telemetry synchronizes editable target');
  el('width').value=1499;
  ingest('VC1 STATE 1 0 1 1495 1869 1869 32 70 690 500 2300 3231 1495 1866');
  check(el('width').value==='1499','idle frames preserve manual edits');
  function testOutlet(k,us,goal,actual){
    button('[data-test="'+k+'"]').click();check(cmds.pop()==='VC1 TEST '+k,'one test command');
    ingest('VC1 ACK TEST');
    ingest('VC1 STATE 1 0 1 '+us+' '+actual+' '+actual+' 32 70 690 500 2300 3231 '+us+' '+goal);
    check(el('width').value===String(us),'pulse synced');
  }
  for(const [via,step,center] of [[1,20,1860],[5,-50,1850]]){
    testOutlet(via,via===1?690:2300,via===1?500:3231,via===1?500:3231);
    testOutlet(3,1495,1866,via===1?1762:1860);
    button('[data-step="'+step+'"]').click();check(cmds.pop()==='VC1 MOVE '+(1495+step),'trim from acknowledged pulse');
    ingest('VC1 ACK MOVE');
    ingest('VC1 STATE 1 1 0 '+(1495+step)+' '+center+' '+center+' 32 70 690 500 2300 3231 0 0');
    check(el('captureCenter').disabled,'no capture in motion');
    ingest('VC1 STATE 1 0 1 '+(1495+step)+' '+center+' '+center+' 32 70 690 500 2300 3231 0 0');
    el('captureCenter').click();
    check(!cmds.length && results.at(-1).from===via && results.at(-1).center.counts===center,'capture route without sending command');
    check(results.at(-1).errorCounts===(via===1?-104:-6),'preserve initial error');
  }
  check(el('comparison').textContent.includes('0.88°'),'directional comparison');
  check([...document.querySelectorAll('[data-step]')].map(b=>b.dataset.step).join(',')==='-50,-20,-10,10,20,50','trim sizes');
  const lower=button('[data-approach=lower]'),higher=button('[data-approach=higher]');
  el('approachOutlet').value=5;el('candidate').value=2300;el('approachMax').value=2400;render();
  function leg(us,pos){
    check(cmds.shift()==='VC1 MOVE '+us && !cmds.length,'only expected move '+us);
    ingest('VC1 ACK MOVE');
    const frame=' '+us+' '+pos+' '+pos+' 32 70 690 500 2300 3231 0 0';
    ingest('VC1 STATE 1 1 0'+frame);check(!cmds.length,'no next move while active');
    ingest('VC1 STATE 1 0 1'+frame);
  }
  lower.click();leg(2300,3231);leg(2100,2900);leg(2300,3227);
  check(!cmds.length && snapshot.directionalTests.at(-1).positions[2]===3227,'record lower approach');
  el('candidate').value=2320;render();higher.click();leg(2320,3240);leg(2400,3350);leg(2320,3250);
  check(!cmds.length && snapshot.directionalTests.at(-1).outlet===5 && el('candidate').value==='2320','repeat with edited pulse');
  lower.click();leg(2320,3250);leg(2120,3251);check(!cmds.length && !run && directionalTests.length===2,'blocked excursion stops');
  lower.click();check(cmds.pop()==='VC1 MOVE 2320','started');el('off').click();
  check(!run && cmds.pop()==='VC1 OFF','cancel');ingest('VC1 ACK OFF');
  el('candidate').value=2400;render();check(higher.disabled,'cannot approach from equal maximum');
  ingest('VC1 STATE 0 0 0 0 0 0 0 0 0 0 0 0 0 0');
  check(first.disabled && button('[data-test="3"]').disabled,'field loss');
  check(!el('verify').hidden && el('export').disabled===false && snapshot.results.length>0,'loss retains view and offline record');
  ingest('VC1 STATE 1 0 0 0 500 500 32 72 0 0 0 0 0 0');
  check(!el('verify').hidden && el('sessionStatus').textContent.includes('lost'),'tracking recovery does not navigate');
  lastSeen=-2000;render();check(el('sessionStatus').textContent.includes('unknown') && !el('verify').hidden,'stale telemetry is not loss');
  let opens=0;
  const device={open:async()=>opens++,close:async()=>{},readable:{getReader:()=>({read:()=>new Promise(()=>{})})},writable:{getWriter:()=>({write:()=>{throw Error('unexpected recovery command')}})}};
  port=device; writer={releaseLock(){}};
  pending=true;waitingAck='MOVE 601';sent=performance.now()-3000;render();
  check(!el('recovery').hidden,'show recovery');
  await el('recoverUSB').onclick();
  check(opens===1 && !pending && !cmds.length && el('recovery').hidden && button('[data-test]').disabled,'reopen without replay; wait for live state');
  document.body.dataset.test='PASS';
 }catch(e){document.body.dataset.test='FAIL '+e.message}
});
"""
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for name in ('commission.js', 'style.css'):
        shutil.copy(ui/name, root/name)
    (root/'index.html').write_text((ui/'index.html').read_text().replace('</body>', '<script>'+script+'</script></body>'))
    run = subprocess.run([chrome, '--headless', '--disable-gpu', '--disable-background-networking',
        '--user-data-dir='+str(root/'chrome'), '--virtual-time-budget=1800', '--dump-dom', (root/'index.html').as_uri()],
        capture_output=True, text=True, timeout=30)
    result = re.search(r'<body[^>]*data-test="([^"]+)"', run.stdout)
    if not result or result[1]!='PASS':
        raise SystemExit(result[1] if result else run.stderr[-600:])
    print('PASS simulated commissioning: offline gate, teach both ends, midpoint test, settled error, field loss')
