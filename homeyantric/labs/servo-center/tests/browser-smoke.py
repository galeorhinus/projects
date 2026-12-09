"""Run the production UI in headless Chrome with a simulated Web Serial controller."""
from pathlib import Path
import os, shutil, subprocess, tempfile

ui = Path(__file__).resolve().parents[1] / "ui"
chrome = os.environ.get("CHROME") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
mock = """
let ctrl, on=0, pwm=1500, requested=1500, lo=1000, hi=2000, moves=0, ops=[],pumpSupported=false;
Object.defineProperty(navigator,'serial',{value:{requestPort:async()=>({
  async open(){},async close(){},
  readable:new ReadableStream({start(c){ctrl=c}}),
  writable:new WritableStream({write(data){
    const [id,cmd,a,b]=new TextDecoder().decode(data).trim().split(' ');
    ops.push(cmd);
    if(cmd==='PCHECK' && !pumpSupported){ctrl.enqueue(new TextEncoder().encode('ACK '+id.slice(1)+' ERROR\\n'));return;}
    if(cmd==='PWM') { on=1;requested=+a;pwm=requested===1501?1502:requested;moves++; }
    if(cmd==='LIMITS') {lo=+a;hi=+b;}
    if(cmd==='OFF')on=0;
    const encode=s=>new TextEncoder().encode(s+'\\n');
    ctrl.enqueue(encode('ACK deadbee 1 1999 1999 1000 2000'));
    ctrl.enqueue(encode('ACK '+id.slice(1)+' '+[on,on?pwm:0,requested,lo,hi].join(' ')));
  }})
})}});
"""
test = """
(async()=>{
 const pause=()=>new Promise(r=>setTimeout(r,10));
 const done=async()=>{for(let i=0;i<150 && busy;i++)await pause();if(busy)throw Error('busy');};
 const ok=(v,msg)=>{if(!v)throw Error(msg);};
 const click=async id=>{document.getElementById(id).click();await done();};
 const set=(id,v)=>document.getElementById(id).value=v;
 const go=async v=>{set('raw',v);await click('move');};
 const captureAt=async(i,r=false)=>{
   set('mark',C.angles[i]);$('mark').onchange();let b=$(r?'reverseRecord':'record');
   ok(!b.disabled,'capture disabled at '+i);b.click();await done();
 };
 set('identity','design-d-test');await click('create');await click('connect');
 ok(moves===0 && !state.on,'connect moved');

 await click('center');await go(1501);await captureAt(2);
 ok(profile.measured_us[2]===1502,'capture must use actual acknowledged pulse');
 set('mark',60);$('mark').onchange();await click('goto');ok(state.target===1002,'angle-specific move');
 await click('flip');await click('goto');ok(state.target===2002,'flip estimate');
 for(const [i,v] of [[0,1050],[1,1260],[3,1695],[4,1900]]){
   await go(v-5);await go(v);await captureAt(i);
 }
 ok(profile.pulse_direction===1,'direction inferred');
 await go(1520);await go(1516);await captureAt(2,true);
 ok(profile.reverse_us[2]===1516,'reverse');
 ok($('test').disabled,'missing decreasing measurements');
 for(const [i,v] of [[0,1050],[1,1260],[3,1695],[4,1900]]){
   await go(v+5); await go(v);await captureAt(i,true);
 }
 ok(!document.getElementById('test').disabled,'valid table');
 ok(document.getElementById('json').disabled,'export before completion');
 window.confirm=window.alert=window.prompt=()=>{throw Error('Unexpected popup')};$('reviewed').checked=true;await click('complete');ok(!document.getElementById('json').disabled,'export after completion');
 ok(document.querySelectorAll('#targets tr').length===4,'outlet count');
 set('stator','D-001 R11');$('stator').onchange();
 ok(Hydraulic.target(stator,1,overrides).angle===70,'R11 logical convention');
 await click('alignMove');await click('jogUp');await click('observe');
 ok(results().length===1 && results()[0].revision==='v7.0r','hydraulic observation');
 set('expAngle','240');await click('applyExp');ok($('alignMove').disabled,'reserve');
 await click('clearExp');ok(!$('alignMove').disabled && profile.calibrated_at,'reset bypassed nominal or changed calibration');
 await click('pumpCheck');ok($('pumpPrepare').disabled && serial,'servo-only firmware compatibility');
 pumpSupported=true;await click('pumpCheck');await click('pumpPrepare');ok(!$('pumpRun').disabled,'prepare');
 set('duration',100);await click('pumpRun');ok(ops.slice(-4).join(',')==='PSTOP,PWM,PRUN,PSTOP','pump order');
 await click('pumpPrepare');set('duration',1000);$('pumpRun').click();await pause();await click('pumpStop');
 ok(!activeRun && ops.at(-1)==='PSTOP' && $('pumpRun').disabled,'emergency stop');
 const saved=JSON.parse(localStorage.getItem(key(profile.assembly_id)));C.production(saved);
 await click('off');ok(!state.on && $('record').disabled,'capture after OFF');
 await click('connect');ok(!serial,'disconnect');
 load('design-d-test');ok(profile.measured_us[2]===1502 && profile.calibrated_at,'restore');
 document.body.dataset.test='PASS';
})().catch(e=>document.body.dataset.test='FAIL '+e.message);
"""
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    html = (ui/"jig.html").read_text()
    html = html.replace('<script defer src="profile.js">', '<script>'+mock+'</script><script defer src="profile.js">')
    # Run after all deferred application scripts have executed.
    html = html.replace('</body>', '<script>addEventListener("DOMContentLoaded",()=>{'+test+'});</script></body>')
    for name in ('profile.js','serial.js','hydraulic.js','stators.js','app.js','lab.js','style.css'):
        shutil.copy(ui/name,root/name)
    (root/'index.html').write_text(html)
    result=subprocess.run([chrome,'--headless','--disable-gpu','--disable-background-networking',
        '--user-data-dir='+str(root/'chrome'),'--virtual-time-budget=8000','--dump-dom',
        (root/'index.html').as_uri()],capture_output=True,text=True,timeout=30)
    import re
    match=re.search(r'<body[^>]*data-test="([^"]+)"',result.stdout)
    if not match or match[1]!='PASS':
        raise SystemExit(match[1] if match else 'Browser workflow did not finish: '+result.stderr[-400:])
    print('PASS Chrome: connect, stale replies, capture/readback, reverse, completion, persistence, disable')
