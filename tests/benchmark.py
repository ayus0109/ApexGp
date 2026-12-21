from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,channel="chrome")
    page=browser.new_page(viewport={'width':1280,'height':720})
    errors=[]
    page.on("pageerror",lambda e: (print(e,flush=True),errors.append(str(e))))
    page.on("console",lambda m: (print(m.text[:750],flush=True),errors.append(m.text[:120])) if m.type=='error' else None)
    page.on("request",lambda req: errors.append(req.url[:100]) if req.url.startswith('http') else None)
    page.goto(Path('dist/index.html').resolve().as_uri())
    page.click('#configure')
    page.locator('#quality button').nth(2).click()
    page.locator('#weather button').nth(int(sys.argv[1]) if len(sys.argv)>1 else 0).click()
    page.click('#content .primary')
    page.click('#start')
    page.wait_for_selector('#hud:visible',timeout=60000)
    page.keyboard.down('w')
    page.wait_for_function("Number(document.querySelector('#speed').textContent)>45")
    print(page.evaluate("""async()=>{
    let samples=[],start=performance.now(),last=start
    const c=document.querySelector('#game'),gl=c.getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    while(performance.now()-start<8000){
      const now=await new Promise(requestAnimationFrame)
      if(now>last)samples.push(now-last)
      last=now
    }
    samples.sort((a,b)=>a-b)
    return {device:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),fps:1000*samples.length/(last-start),median:samples[Math.floor(samples.length*.5)],p95:samples[Math.floor(samples.length*.95)],width:c.width,height:c.height,glerror:gl.getError()}
    }"""),flush=True)
    page.screenshot(path='tests/bench.png')
    assert not errors,errors
    browser.close()
