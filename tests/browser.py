"""Run an offline smoke test against a built index.html and a fresh profile."""

import json
import os
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


def prepare_lap(page):
    """Send a race's worth of stick and pedal inputs without altering game state."""
    recording = subprocess.check_output(["node", "tests/record-lap.js"], text=True)
    page.add_init_script("""
        const {frameMs, frames} = """ + recording + """;
        const raf = window.requestAnimationFrame.bind(window);
        let last, now = 1000000;
        // Use a fixed frame interval so the simulation consumes each input
        // for the same number of 120 Hz steps on fast and slow GPUs.
        window.requestAnimationFrame = fn => raf(t => {
            if (t !== last) {
                last = t;
                now += frameMs;
            }
            fn(now);
        });
        const buttons = Array.from({length: 17}, () => ({pressed: false, value: 0}));
        const pad = {mapping: 'standard', buttons, axes: [0]};
        let index = 0;
        navigator.getGamepads = () => {
            if (document.querySelector('#lights')?.hidden && index < frames.length) {
                [pad.axes[0], buttons[7].value, buttons[6].value] = frames[index++];
            }
            return [pad];
        };
    """)
    return json.loads(recording)["lapTime"]


with sync_playwright() as p:
    opts={'channel':'chrome'} if os.path.exists('C:/Program Files/Google/Chrome/Application/chrome.exe') else {}
    if os.name=='nt' and not opts:
        paths=list((Path(os.environ['LOCALAPPDATA'])/'ms-playwright').glob('chromium_headless_shell-*/**/chrome-headless-shell.exe'))
        if paths: opts['executable_path']=str(paths[-1])
    b=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--ignore-gpu-blocklist'],**opts)
    page=b.new_page(viewport={'width':1366,'height':768})
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print(str(e),flush=True) if len(errors)<3 else None))
    page.on('console',lambda m: print(m.type,m.text[:500],flush=True))
    page.goto(Path(sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html').resolve().as_uri())
    page.wait_for_load_state('networkidle')
    def snap(name):
        page.screenshot(path='tests/'+name+'.png')
    snap('menu')
    page.click('#configure')
    page.click('#laps button:first-child')
    page.click('#content .primary')
    assert page.inner_text('#lapCount')=='1'
    page.click('#start')
    page.wait_for_selector('#hud:visible',timeout=45000)
    snap('grid')
    page.keyboard.down('w')
    page.wait_for_function("Number(document.querySelector('#speed').innerText)>40",timeout=60000)
    snap('onboard')
    page.keyboard.press('c')
    page.wait_for_timeout(250)
    page.keyboard.press('c')
    page.wait_for_timeout(400)
    snap('racing')
    page.keyboard.up('w')
    page.keyboard.press('Escape')
    page.wait_for_selector('#panel[open]')
    page.get_by_text('Sound on').click()
    page.get_by_text('Sound off').click()
    page.get_by_text('Resume').click()
    page.keyboard.press('p')
    page.get_by_text('Restart race').click()
    page.wait_for_selector('#lights:visible')
    page.keyboard.press('p')
    page.get_by_text('Main menu').click()
    page.set_viewport_size({'width':390,'height':844})
    snap('mobile')
    page.click('#controls')
    page.get_by_text('Got it').click()
    page.set_viewport_size({'width':1080,'height':608})
    lap_time = prepare_lap(page)
    page.reload()
    page.wait_for_load_state('networkidle')
    page.click('#start')
    page.wait_for_selector('#hud:visible')
    page.wait_for_selector('#panel[open]',timeout=150000)
    assert page.get_by_text('Race again').is_visible()
    result = page.inner_text('#panel')
    assert 'Retired' not in result and 'Finished P0' not in result, result
    assert page.locator('#panel .you').count()==1
    snap('finish')
    assert page.locator('#panel').evaluate('(el)=>el.scrollHeight <= el.clientHeight')
    page.get_by_text('TV replay').click()
    page.wait_for_timeout(600)
    snap('replay')
    page.click('#endReplay')
    page.get_by_text('Main menu').click()
    record=page.inner_text('#record')
    minutes, seconds = record.split(':')
    actual = int(minutes) * 60 + float(seconds)
    assert abs(actual - lap_time) < 0.01, (actual, lap_time)
    page.reload()
    page.wait_for_load_state('networkidle')
    assert page.inner_text('#record')==record
    assert not errors,errors[:2]
    print('Browser smoke test passed')
    b.close()
