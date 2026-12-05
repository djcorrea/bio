# Optional local UI checks: pip install playwright, then set CHROMIUM_PATH if needed.
# Only the human-flow fixture mocks navigator.webdriver, in our own application.
import os,re
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE=os.environ.get('BIO_TEST_BASE','http://localhost:8088')
OUT=Path(os.environ.get('BIO_TEST_OUTPUT',str(Path(__file__).resolve().parent.parent/'test-results')));OUT.mkdir(parents=True,exist_ok=True)
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 # An unmodified automated browser is refused on click, even with a regular UA.
 ctx=browser.new_context(user_agent=UA,viewport={'width':390,'height':844});page=ctx.new_page();page.goto(BASE,wait_until='networkidle');assert page.evaluate('navigator.webdriver') is True
 page.locator('[data-destination=main]').click();page.wait_for_url('**/rotina/');ctx.close()
 for width in [320,390,768,1440]:
  ctx=browser.new_context(user_agent=UA,viewport={'width':width,'height':900},reduced_motion='reduce')
  ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
  page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  response=page.goto(BASE,wait_until='networkidle');assert response.status==200
  assert response.headers['referrer-policy']=='no-referrer'
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert page.locator('.portrait').evaluate('el=>el.complete&&el.naturalWidth>0')
  assert page.locator('[data-destination]').count()==1
  assert 'Por aqui, do meu jeito.' not in page.locator('body').inner_text()
  page.screenshot(path=str(OUT/f'page-{width}.png'),full_page=True)
  page.locator('[data-destination=main]').click();assert page.locator('#age-gate').evaluate('el=>el.open')
  page.screenshot(path=str(OUT/f'gate-{width}.png'))
  page.keyboard.press('Escape');assert not page.locator('#age-gate').evaluate('el=>el.open')
  assert page.locator('[data-destination=main]').evaluate('el=>el===document.activeElement')
  page.locator('#privacy-button').click();assert page.locator('#privacy-dialog').evaluate('el=>el.open');page.keyboard.press('Escape')
  destination=[]
  def external(route):
   destination.append(route.request)
   route.fulfill(status=200,content_type='text/html',body='<title>Navigation fixture</title><p>Fixture</p>')
  page.route('https://hotfans.me/**',external)
  page.locator('[data-destination=main]').click();page.locator('#confirm-age').click();page.wait_for_url('https://hotfans.me/**')
  assert destination and not destination[0].headers.get('referer')
  assert not errors,errors
  ctx.close()
 # Synthetic click with an otherwise regular fixture never opens the gate.
 ctx=browser.new_context(user_agent=UA,viewport={'width':390,'height':844});ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})");page=ctx.new_page();page.goto(BASE,wait_until='networkidle')
 page.evaluate("document.querySelector('[data-destination=main]').click()")
 page.wait_for_url('**/rotina/');ctx.close()
 # A small server-like viewport is rejected.
 ctx=browser.new_context(user_agent=UA,viewport={'width':199,'height':600});ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})");page=ctx.new_page();page.goto(BASE,wait_until='networkidle');page.locator('[data-destination=main]').click();page.wait_for_url('**/rotina/');ctx.close()
 # Keyboard-only use works without any fake mouse movement.
 ctx=browser.new_context(user_agent=UA,viewport={'width':390,'height':844});ctx.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})");page=ctx.new_page();page.goto(BASE,wait_until='networkidle');page.keyboard.press('Tab');page.keyboard.press('Enter');assert page.locator('#age-gate').evaluate('el=>el.open');ctx.close()
 browser.close()
print('PASS: mobile/desktop, photo loading, age confirmation/cancel/focus, keyboard, referrer absent, automation/synthetic/small-viewport fallback, and no JS errors.')
