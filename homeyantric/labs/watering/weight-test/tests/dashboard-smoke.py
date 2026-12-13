"""Drive the WT1 dashboard in headless Chrome with entirely synthetic telemetry.

No serial port is opened. A fake writer records commands; a timer injects
WT1 sample/health lines whose counts depend on a simulated load. Chrome's
virtual time runs the timed captures quickly.
"""
import os, re, shutil, subprocess, tempfile
from pathlib import Path

ui = Path(__file__).resolve().parents[1] / "ui"
chrome = os.environ.get("CHROME") or shutil.which("chromium") or "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
script = r"""
addEventListener('load',async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 try {
  const check=(x,msg)=>{if(!x)throw Error(msg)};
  const btn=s=>document.querySelector(s);
  window.confirm=window.alert=window.prompt=()=>{throw Error('Unexpected popup')};
  check(btn('[data-cmd=tare]').disabled && el('calBadge').textContent==='Not connected','offline');
  const cmds=[];writer={write:async d=>cmds.push(new TextDecoder().decode(d).trim())};
  // Synthetic platform: base counts, -43 counts per gram, a press on sensor 4 is reversed.
  const BASE=-81234,K=-43;let load=0,seq=0,t=0,timeouts=0,sat=false,feeding=true;
  const press=()=>capture && capture.phase && capture.phase.label.startsWith('PRESS')?(capture.title==='Sensor 4'?900:-900):0;
  const nonlin=g=>g>800?0.002*g:0;
  setInterval(()=>{ if(!feeding)return; seq++;t+=100;
    const raw=sat?8388607:Math.round(BASE+K*(load+nonlin(load))+press()+((seq%5)-2));
    ingest('WT1 S '+seq+' '+t+' '+raw+' '+raw+' 10 '+(sat?1:0));
    if(seq%5===0)ingest('WT1 H '+t+' OK 10000 20 '+seq+' '+timeouts+' 0 '+(sat?1:0)+' 10 500');
  },100);
  ingest('WT1 INFO 1 5 6 10 500');await sleep(1200);
  check(el('calBadge').textContent.includes('UNCALIBRATED') && el('weightSub').textContent.includes('not a weight'),'uncalibrated shown as counts: '+el('calBadge').textContent+' | '+el('weightSub').textContent+' | '+JSON.stringify(health)+' '+JSON.stringify(info));
  check(el('rate').textContent==='10.00 Hz' && !btn('[data-cmd=tare]').disabled && btn('[data-cmd=zero]').disabled,'ready, zero check needs calibration');
  el('avg').value='4';el('avg').onchange();check(cmds.pop()==='WT1 AVG 4','averaging command');
  // Stage A
  btn('[data-cmd=snapshot]').click();await sleep(10600);
  check(session.electrical.length===1 && Math.abs(session.electrical[0].mean-BASE)<3 && session.electrical[0].n>=90,'snapshot');
  // Stage B
  for(const n of [1,2,3]){btn('[data-press="'+n+'"]').click();await sleep(13600);}
  check(session.press.length===3 && session.press.every(r=>r.direction===-1 && r.distinct && Math.abs(r.residual)<2),'press tests');
  check(el('agreement').textContent.includes('all decrease'),'agreement');
  btn('[data-press="4"]').click();await sleep(13600);
  check(el('agreement').textContent.includes('MISMATCH'),'reversed sensor detected');
  // Stage C: capture aborted by timeout changes nothing
  btn('[data-cmd=tare]').click();await sleep(1000);ingest('WT1 EVENT TIMEOUT');await sleep(0);
  check(!capture && cal.tare===null && el('message').textContent.includes('Nothing was changed'),'timeout aborts capture');
  await sleep(300);
  btn('[data-cmd=tare]').click();await sleep(5600);
  check(Math.abs(cal.tare-BASE)<2,'tare');
  el('known').value=500;btn('[data-cmd=point]').click();await sleep(300);load=500;await sleep(5600);
  check(cal.factor===null && el('message').textContent.includes('moved'),'capture while placing weight rejected');
  btn('[data-cmd=point]').click();await sleep(5600);
  check(Math.abs(cal.factor-K)<0.01,'negative factor '+cal.factor);
  await sleep(400);
  check(el('calBadge').textContent==='Calibrated weight' && Math.abs(parseFloat(el('weight').textContent)-500)<0.5,'weight display '+el('weight').textContent);
  check(el('weightSub').textContent.startsWith('0.500 kg'),'kg');
  load=0;btn('[data-cmd=zero]').click();await sleep(5600);
  check(Math.abs(session.calibration.at(-1).grams)<0.1,'return to zero');
  el('known').value=1000;load=1000;await sleep(300);btn('[data-cmd=point]').click();await sleep(5600);
  check(cal.points.length===2 && Math.abs(cal.factor-K)<0.01 && lin && el('linearity').textContent.includes('Least-squares'),'linearity point keeps factor');
  check(!el('useFit').disabled,'fit available');
  // Persistence: device restart and reconnect never change calibration
  const stored=localStorage.getItem('wt1.calibration');check(JSON.parse(stored).factor===cal.factor,'stored');
  feeding=false;const before=JSON.stringify(cal);writer=null;await sleep(2000);
  check(el('calBadge').textContent==='Not connected' && el('weight').textContent==='—','disconnected shows no weight');
  writer={write:async d=>cmds.push(new TextDecoder().decode(d).trim())};seq=0;t=0;feeding=true;
  ingest('WT1 INFO 1 5 6 10 500');await sleep(800);
  check(JSON.stringify(cal)===before && localStorage.getItem('wt1.calibration')===stored,'restart preserves calibration');
  // Stage D
  load=500;el('cornerKnown').value=500;
  for(const c of ['center','s1','center']){btn('[data-corner='+c+']').click();await sleep(5600);}
  check(document.querySelectorAll('#cornerRows tr').length===2 && el('cornerSummary').textContent.includes('Spread'),'corners');
  // Recording and CSV
  el('record').click();await sleep(2100);el('record').click();
  check(lastRecording.length>=20 && !el('csv').disabled,'recording kept after stop');
  const csv=WT.csv(lastRecording).split('\n');
  check(csv[0].startsWith('host_time,device_ms,seq,raw') && csv.some(l=>/,500\.\d+,$/.test(l)) && csv.some(l=>l.endsWith('Recording stopped')),'csv rows and notes');
  // Stage E
  load=0;el('stabDur').value='0';el('stabStart').click();await sleep(15000);el('stabStop').click();
  const st=session.stability.at(-1);check(st.counts.durationS>=14 && Math.abs(st.grams.change)<0.2,'stability');
  // Saturation display and the weight graph mode
  sat=true;await sleep(600);check(el('raw').textContent.includes('SATURATED') && el('calBadge').textContent.startsWith('SATURATED') && el('weight').textContent==='—','saturation hides weight');
  sat=false;
  // Clear and restore
  el('clearCal').click();check(!WT.calibrated(cal) && cal.tare===null,'cleared');
  await sleep(300);check(el('calBadge').textContent.includes('UNCALIBRATED'),'uncal after clear');
  el('restorePrev').click();check(cal.factor===JSON.parse(before).factor,'restore previous');
  document.body.dataset.test='PASS';
 }catch(e){document.body.dataset.test='FAIL '+e.message}
});
"""
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for name in ('model.js', 'weight.js', 'style.css'):
        shutil.copy(ui / name, root / name)
    (root / 'index.html').write_text((ui / 'index.html').read_text().replace('</body>', '<script>' + script + '</script></body>'))
    run = subprocess.run([chrome, '--headless', '--disable-gpu', '--disable-background-networking',
        '--user-data-dir=' + str(root / 'chrome'), '--virtual-time-budget=220000', '--dump-dom', (root / 'index.html').as_uri()],
        capture_output=True, text=True, timeout=180)
    result = re.search(r'<body[^>]*data-test="([^"]+)"', run.stdout)
    if not result or result[1] != 'PASS':
        raise SystemExit(result[1] if result else 'no result: ' + run.stderr[-600:])
    print('PASS simulated WT1 dashboard: offline gate, uncalibrated display, averaging, stage A-E captures, reversed-sensor detection, '
          'timeout abort, signed calibration, linearity, persistence across reconnect/restart, CSV, saturation, clear/restore')
