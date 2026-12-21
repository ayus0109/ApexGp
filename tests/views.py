from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright
from time import sleep
proc=subprocess.Popen(['node','node_modules/vite/bin/vite.js','--port','5293','--strictPort'],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
try:
    sleep(1)
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True,channel='chrome',args=['--ignore-gpu-blocklist'])
        page=b.new_page(viewport={'width':1200,'height':675})
        page.on('pageerror',lambda e:print(e,flush=True))
        page.on('console',lambda msg:print(msg.text[:1700],flush=True) if msg.type=='error' else None)
        page.goto('http://localhost:5293')
        page.wait_for_load_state('networkidle')
        print(page.evaluate("""async ()=>{
        document.body.innerHTML='<canvas></canvas>'
        const screen=document.querySelector('canvas')
        const {world}=await import('/src/view.js')
        const {Race}=await import('/src/race.js')
        window.race=new Race()
        window.draw=await world(screen,race.cars)
        const ctx=screen.getContext('webgl2')
        return ctx.getParameter(ctx.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
        }"""),flush=True)
        for i,d in enumerate([-64,210,457,849,1490,2300,3260,-48,866,1900]):
            page.evaluate("""([d,i])=>{
            for (const c of race.cars){c.d=d+(7-c.id)*(i===0?8:23); c.v=i===0?0:55}
            draw(race,i===7||i===8?1:i===9?2:0,0)
            }""",[d,i])
            page.screenshot(path='tests/view%d.png'%i)
        print(page.evaluate("""async ()=>{
        race.player.d=3260
        const start=performance.now()
        for(let i=0;i<60;i++){await new Promise(requestAnimationFrame);race.player.d+=1;draw(race,0,.016)}
        return 60000/(performance.now()-start)
        }"""),flush=True)
        b.close()
finally:
    proc.terminate()
