# Test fixtures simulate a non-automated environment only in this app-owned test.
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BIO_TEST_BASE','http://localhost:8088')
OUT=Path(os.environ.get('BIO_TEST_OUTPUT',str(Path(__file__).resolve().parent.parent/'test-results')));OUT.mkdir(parents=True,exist_ok=True)
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 ctx=browser.new_context(user_agent=UA,viewport={'width':390,'height':900});page=ctx.new_page();page.goto(BASE,wait_until='networkidle');assert page.evaluate('navigator.webdriver') is True
 page.locator('[data-destination=main]').click();page.wait_for_url('**/rotina/');ctx.close()
 for width in [320,390,768,1440]:
  ctx=browser.new_context(user_agent=UA,viewport={'width':width,'height':900},reduced_motion='reduce');ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(BASE,wait_until='networkidle');assert page.locator('#age-gate,#confirm-age').count()==0
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert page.locator('.portrait').evaluate('el=>el.complete&&el.naturalWidth>0')
  assert page.locator('[data-destination]').count()==1
  page.screenshot(path=str(OUT/f'page-{width}.png'),full_page=True)
  page.locator('#privacy-button').click();assert page.locator('#privacy-dialog').evaluate('el=>el.open');page.keyboard.press('Escape')
  destination=[]
  def external(route):destination.append(route.request);route.fulfill(status=200,content_type='text/html',body='<title>Navigation fixture</title>')
  page.route('https://hotfans.me/**',external)
  page.locator('[data-destination=main]').click();page.wait_for_url('https://hotfans.me/**')
  assert len(destination)==1 and not destination[0].headers.get('referer')
  assert not errors,errors
  ctx.close()
 ctx=browser.new_context(user_agent=UA);ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})");page=ctx.new_page();page.goto(BASE,wait_until='networkidle');page.evaluate("document.querySelector('[data-destination=main]').click()");page.wait_for_url('**/rotina/');ctx.close()
 ctx=browser.new_context(user_agent=UA);ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})");page=ctx.new_page();page.goto(BASE,wait_until='networkidle');page.route('https://hotfans.me/**',lambda route:route.fulfill(status=200,body='fixture'));page.keyboard.press('Tab');page.keyboard.press('Enter');page.wait_for_url('https://hotfans.me/**');ctx.close()
 browser.close()
print('PASS: um clique para o destino, sem confirmação, layout responsivo, teclado, referrer ausente e bloqueio de automação/clique sintético.')
