"""Time actual RAF callbacks in Chrome. No clock overrides or synthetic frames."""
import argparse
import json
from pathlib import Path
import subprocess
import tempfile

from playwright.sync_api import sync_playwright

cli = argparse.ArgumentParser(description=__doc__)
cli.add_argument('weather', nargs='?', type=int, choices=range(4), default=2)
cli.add_argument('--width', type=int, default=1280)
cli.add_argument('--height', type=int, default=720)
cli.add_argument('--seconds', type=int, default=8)
cli.add_argument('--rtx', action='store_true', help='Use the Windows launcher GPU flags')
cli.add_argument('--lap', action='store_true', help='Test build with reference driver for a full lap')
cli.add_argument('--name', default='bench')
args = cli.parse_args()
flags = ['--force_high_performance_gpu', '--use-angle=d3d11'] if args.rtx else []
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
    site = Path('dist/index.html')
    if args.lap:
        subprocess.run(['node','tools/benchmark.js',tmp],check=True)
        site = Path(tmp) / 'index.html'
    browser = p.chromium.launch(headless=True,channel='chrome',args=flags)
    page = browser.new_page(viewport={'width':args.width,'height':args.height})
    errors = []
    page.on('pageerror',lambda e: (print(e,flush=True),errors.append(str(e))))
    page.on('console',lambda m: errors.append(m.text[:750]) if m.type=='error' else None)
    page.on('request',lambda req: errors.append(req.url[:100]) if req.url.startswith('http') else None)
    page.goto(site.resolve().as_uri())
    page.click('#configure')
    page.locator('#laps button').first.click()
    page.locator('#quality button').nth(2).click()
    page.locator('#weather button').nth(args.weather).click()
    page.click('#content .primary')
    page.click('#start')
    page.wait_for_selector('#hud:visible',timeout=90000)
    assert '20' in page.inner_text('#gridSize')
    if not args.lap:
        page.keyboard.down('w')
    page.wait_for_function("Number(document.querySelector('#speed').textContent)>45",timeout=60000)
    result = page.evaluate("""async ({seconds,lap})=>{
      const c=document.querySelector('#game'), gl=c.getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const device=ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      const frame=()=>new Promise(requestAnimationFrame)
      const samples=[],resolutions={}
      const start=await frame()
      let last=start
      while(last-start < (lap ? 240 : seconds)*1000) {
        const now=await frame()
        if(now>last)samples.push(now-last)
        last=now
        const key=c.width+'x'+c.height
        resolutions[key]=(resolutions[key]||0)+1
        if(lap && (testRace.player.finished || testRace.player.dnf)) break
      }
      const n=samples.length
      samples.sort((a,b)=>a-b)
      const q=f=>+samples[Math.ceil(n*f)-1].toFixed(2)
      return {device,frames:n,wallSeconds:+((last-start)*.001).toFixed(2),worst:q(1),
        fps:+(1000*n/(last-start)).toFixed(2),median:q(.5),p95:q(.95),p99:q(.99),
        over20ms:samples.filter(t=>t>20).length,resolutions,glerror:gl.getError(),
        lapTime:window.testRace?.player.finished,cars:window.testRace?.cars.length}
    }""",{'lap':args.lap,'seconds':args.seconds})
    print(json.dumps(result),flush=True)
    if not args.lap:
        page.screenshot(path='tests/'+args.name+'.png')
    assert not errors and result['glerror']==0, errors
    if args.lap:
        assert result['cars']==20 and result['lapTime'], result
    browser.close()
