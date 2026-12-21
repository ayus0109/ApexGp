from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: (print(msg.text[:2000],flush=True),errors.append(msg.text[:400])) if msg.type == 'error' else None)
    page.goto(Path('dist/index.html').resolve().as_uri())
    page.wait_for_load_state('networkidle')
    for quality, cam in [('Performance','Far'),('Ultra','Onboard'),('Adaptive','Chase'),('Rain','Onboard'),('Night rain','Chase')]:
        page.click('#configure')
        preset=quality
        weather=quality if 'rain' in quality.lower() else 'Clear'
        if weather!='Clear': quality='Adaptive'
        page.get_by_role('button',name=quality,exact=True).click()
        page.locator('#weather').get_by_role('button',name=weather,exact=True).click()
        page.get_by_role('button',name=cam,exact=True).click()
        page.locator('#blur button').nth(1 if cam=='Far' else 0).click()
        page.locator('#line button').nth(0 if cam=='Far' else 1).click()
        assert page.locator('#camera [aria-pressed=true]').inner_text()==cam
        assert page.locator('#quality [aria-pressed=true]').inner_text()==quality
        assert page.locator('#blur [aria-pressed=true]').inner_text()==('Off' if cam=='Far' else 'On')
        assert page.locator('#panel .option [aria-pressed=true]').count()==8
        if quality=='Ultra': page.screenshot(path='tests/setup.png')
        page.click('#content .primary')
        assert page.inner_text('#forecast')==weather
        page.click('#start')
        page.wait_for_selector('#hud:visible',timeout=60000)
        page.keyboard.down('w')
        page.wait_for_function("Number(document.querySelector('#speed').innerText)>84",timeout=45000)
        page.keyboard.down('a')
        page.wait_for_timeout(190)
        page.keyboard.up('a')
        fps = page.evaluate("""async ()=>{
            let t=performance.now();
            for(let i=0;i<75;i++) await new Promise(requestAnimationFrame);
            const canvas=document.getElementById('game')
            const gl=canvas.getContext('webgl2')
            return [Math.round(75000/(performance.now()-t)),canvas.width,canvas.height,gl.getError()]
        }""")
        print(preset,cam,fps,flush=True)
        assert fps[-1]==0
        page.screenshot(path='tests/'+preset+'.png')
        page.keyboard.up('w')
        page.keyboard.press('p')
        page.get_by_text('Main menu').click()
    assert not errors,errors[:3]
    browser.close()
