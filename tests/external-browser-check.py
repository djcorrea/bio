# Browser fixtures test app-owned logic. They cannot prove actual OS app launching.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BIO_TEST_BASE','http://localhost:8088')
OUT=Path(os.environ.get('BIO_TEST_OUTPUT',str(Path(__file__).resolve().parent.parent/'test-results'/'handoff')));OUT.mkdir(parents=True,exist_ok=True)
UA_IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0.0'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=browser.new_context(user_agent=UA_IOS,viewport={'width':390,'height':900},permissions=['clipboard-read','clipboard-write'],reduced_motion='reduce')
 ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
 page=ctx.new_page();
 def scheme_fixture(route):
  response=route.fetch();source=response.text().replace('win.location.href = plan.url;', 'win.__attemptedExternalScheme = plan.url;')
  route.fulfill(response=response,body=source)
 page.route('**/assets/external-browser.js',scheme_fixture)
 errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
 page.goto(BASE,wait_until='networkidle');assert not page.locator('#ios-browser-help').evaluate('el=>el.open')
 page.screenshot(path=str(OUT/'layout-preservado.png'),full_page=True)
 page.locator('[data-destination=main]').click();assert page.locator('#age-gate').evaluate('el=>el.open')
 page.locator('#confirm-age').click();page.locator('#ios-browser-help[open]').wait_for(state='visible',timeout=3000)
 assert page.evaluate('window.__attemptedExternalScheme').startswith('x-safari-https://')
 assert page.url.rstrip('/')==BASE
 assert page.locator('.ios-browser-arrow').is_visible()
 assert page.get_by_text('Toque nos 3 pontinhos (•••) acima e selecione “Abrir no navegador” para continuar.',exact=True).is_visible()
 page.screenshot(path=str(OUT/'ios-instrucoes.png'))
 page.locator('#browser-copy').click();page.get_by_role('button',name='Link copiado!',exact=True).wait_for()
 copied=page.evaluate('navigator.clipboard.readText()');assert copied.startswith('https://hotfans.me/melissamello?')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.get_by_role('button',name='Fechar instruções do navegador',exact=True).click();assert not page.locator('#ios-browser-help').evaluate('el=>el.open')
 # Clipboard denied: show a selected manual field instead of fake success.
 page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('denied'))}})")
 page.locator('[data-destination=main]').click();page.locator('#confirm-age').click();page.locator('#ios-browser-help[open]').wait_for(state='visible')
 page.locator('#browser-copy').click();page.locator('#browser-link-manual').wait_for(state='visible');assert page.locator('#browser-link-manual').input_value()==copied
 assert page.locator('#browser-copy').inner_text()=='Copiar link'
 assert not errors,errors
 ctx.close();browser.close()
print('PASS: layout intacto, idade preservada, instrução iOS após tentativa, seta, cópia verdadeira e seleção manual quando Clipboard é bloqueado. Lançamento nativo depende de teste no aparelho.')
