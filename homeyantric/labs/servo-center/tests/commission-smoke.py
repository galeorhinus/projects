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
  const cmds=[]; writer={write:async data=>cmds.push(new TextDecoder().decode(data).trim())};
  window.confirm=window.alert=window.prompt=()=>{throw Error('Unexpected popup')};
  ingest('ACK ca13 0 0 1500 500 2500');check(first.disabled,'reject old firmware');
  ingest('VC1 STATE 1 0 0 0 500 500 32 72 0 0 0 0 0 0');
  check(first.disabled && !button('[data-action=index]').disabled,'ready');
  button('[data-action=index]').click();check(cmds.pop()==='VC1 MOVE 1500','reset commands midpoint');
  ingest('VC1 ACK MOVE');check(el('orientation').open && el('message').textContent.includes('far end'),'orientation reminder');
  ingest('VC1 STATE 1 0 1 690 500 500 32 72 0 0 0 0 0 0');
  first.click();check(cmds.pop()==='VC1 FIRST','save first');
  ingest('VC1 ACK SAVED');ingest('VC1 STATE 1 0 1 690 500 500 32 72 690 500 0 0 0 0');
  check(first.hidden && !last.hidden && !last.disabled,'second endpoint');
  ingest('VC1 STATE 1 0 1 2300 3231 3231 32 72 690 500 0 0 0 0');last.click();
  check(cmds.pop()==='VC1 LAST','save last');
  ingest('VC1 ACK SAVED');ingest('VC1 STATE 1 0 1 2300 3231 3231 32 72 690 500 2300 3231 0 0');
  button('[data-test="3"]').click();check(cmds.pop()==='VC1 TEST 3','outlet 3');
  ingest('VC1 ACK TEST');ingest('VC1 STATE 1 0 1 1495 1869 1869 32 70 690 500 2300 3231 1495 1866');
  check(results.length===1 && results[0].errorCounts===3,'settled error');
  ingest('VC1 STATE 0 0 0 0 0 0 0 0 0 0 0 0 0 0');
  check(first.disabled && button('[data-test="3"]').disabled,'field loss');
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
