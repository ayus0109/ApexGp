"""Exercise the browser input path with a simulated standard gamepad."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as app:
    browser = app.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1024, 'height': 576})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        const buttons=Array.from({length:17},()=>({value:0,pressed:false}))
        window.pad={buttons,axes:[0],mapping:'standard'}
        navigator.getGamepads=()=>[pad]
    """)
    page.goto(Path("dist/index.html").resolve().as_uri())
    page.click('#start')
    page.wait_for_selector('#hud:visible', timeout=60000)
    page.evaluate('pad.buttons[7].value=.6')
    page.wait_for_function("Number(document.querySelector('#speed').innerText)>30")
    page.evaluate('pad.buttons[3].pressed=true')
    page.wait_for_function("document.querySelector('#message').innerText.toLowerCase()==='far'")
    page.evaluate('pad.buttons[3].pressed=false;pad.buttons[9].pressed=true')
    page.wait_for_selector('#panel[open]')
    page.evaluate('pad.buttons[9].pressed=false')
    page.wait_for_timeout(300)
    page.evaluate('pad.buttons[9].pressed=true')
    page.wait_for_selector('#panel:not([open])', state='attached')
    page.evaluate('pad.buttons[9].pressed=false;pad.buttons[7].value=0;pad.buttons[6].value=1')
    page.wait_for_function("Number(document.querySelector('#speed').innerText)===0")
    assert not errors, errors
    print("Simulated gamepad passed")
    browser.close()
