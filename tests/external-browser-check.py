# Simulates blocked native schemes. Actual app launching requires physical devices.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BIO_TEST_BASE','http://localhost:8088');OUT=Path(os.environ.get('BIO_TEST_OUTPUT',str(Path(__file__).resolve().parent.parent/'test-results'/'handoff')));OUT.mkdir(parents=True,exist_ok=True)
UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0.0'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=browser.new_context(user_agent=UA,viewport={'width':390,'height':900},permissions=['clipboard-read','clipboard-write'],reduced_motion='reduce');ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false});window.__schemes=[]")
 page=ctx.new_page()
 def fixture(route):
  response=route.fetch();source=response.text().replace('win.location.href = plan.url;', 'win.__schemes.push(plan.url);').replace('win.location.href = plan.fallbackUrl;', 'win.__schemes.push(plan.fallbackUrl);');route.fulfill(response=response,body=source)
 page.route('**/assets/external-browser.js*',fixture);page.goto(BASE,wait_until='networkidle')
 assert page.locator('#age-gate,#confirm-age').count()==0
 page.locator('[data-destination=main]').click();page.locator('#ios-browser-help:not([hidden])').wait_for(state='visible',timeout=3000)
 schemes=page.evaluate('window.__schemes');assert len(schemes)==2 and schemes[0].startswith('x-safari-https://') and schemes[1].startswith('com-apple-mobilesafari-tab://')
 assert page.locator('#ios-browser-help').evaluate('el=>el.tagName')=='ASIDE';assert not page.locator('dialog[open]').count()
 page.screenshot(path=str(OUT/'ios-banner.png'))
 page.locator('#browser-copy').click();page.get_by_role('button',name='Link copiado!',exact=True).wait_for();copied=page.evaluate('navigator.clipboard.readText()');assert copied.startswith('https://hotfans.me/melissamello?')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.get_by_role('button',name='Fechar orientação',exact=True).click();assert page.locator('#ios-browser-help').is_hidden()
 page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}})")
 page.locator('[data-destination=main]').click();page.locator('#ios-browser-help:not([hidden])').wait_for(state='visible');page.locator('#browser-copy').click();page.locator('#browser-link-manual').wait_for(state='visible');assert page.locator('#browser-link-manual').input_value()==copied
 assert page.locator('#browser-copy').inner_text()=='Copiar link';browser.close()
print('PASS: um clique inicia ambos esquemas iOS simulados, banner não modal, cópia real e seleção manual quando bloqueada.')
