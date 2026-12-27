"""Run from the repository root with Playwright and Chrome installed.

Inject hooks in the local test browser only. All storage belongs to a fresh
temporary browser context on a random loopback port.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading
class Serve(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory='docs',**kw)
    def log_message(self,*a):pass

with ThreadingHTTPServer(('127.0.0.1',0),Serve) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-gpu'])
    page=browser.new_page(viewport={'width':670,'height':320},is_mobile=True,has_touch=True)
    errors=[]
    page.set_default_timeout(60000)
    page.on('pageerror',lambda e: errors.append(str(e)))

    page.route("**/game.js?*",lambda r:r.fulfill(content_type="text/javascript",body=Path('docs/game.js').read_text('utf8')+"""
 globalThis.inspectGarage=()=>[ready,course,model,prefs.mode,prefs.simulation,prefs.manual,prefs.paint,prefs.rim];
 globalThis.customize=p=>{Object.assign(prefs,p);savePrefs()};
 """))
    page.goto('http://127.0.0.1:'+str(server.server_port)+'/')
    def check(t,c,values):
        page.wait_for_function('globalThis.inspectGarage && inspectGarage()[0]')
        found=page.evaluate("inspectGarage()")
        assert found==[True,t,c,*values],found
    check(0,0,['drive',True,False,0,0])
    page.evaluate("customize({mode:'cup',manual:true,paint:2,rim:2})")
    first=['cup',True,True,2,2]
    page.locator('.track').nth(5).tap()
    check(5,0,first)
    # Landscape cutouts reserve space on both sides in Android WebView.
    for width,height,inset in [(568,320,15),(670,320,38),(812,375,44),(844,390,68),(932,430,64)]:
        page.set_viewport_size({'width':width,'height':height})
        gap,clipped=page.evaluate('''async inset=>{
          document.documentElement.style.setProperty('--safe',inset+'px');
          await document.fonts.ready;
          const board=document.querySelector('#garageCup').getBoundingClientRect();
          const arrows=document.querySelector('#models .arrows').getBoundingClientRect();
          const clipped=[...document.querySelectorAll('#garageCup span')].some(cell=>
            cell.getBoundingClientRect().right>board.right||cell.scrollWidth>cell.clientWidth+1);
          return [board.left-arrows.right,clipped];
        }''',inset)
        assert gap>=8 and not clipped,(width,height,gap,clipped)
    page.evaluate("document.documentElement.style.removeProperty('--safe')")
    page.set_viewport_size({'width':670,'height':320})
    page.tap('#next')
    check(5,1,['cup',True,True,0,0])
    page.evaluate("customize({paint:4})")
    page.reload()
    check(5,1,['cup',True,True,4,0])
    page.tap('#prev')
    check(5,0,first)
    page.evaluate("document.getElementById('nextEvent').click()")
    check(0,0,first)
    page.reload()
    check(0,0,first)
    page.evaluate("""()=>{localStorage.clear(); localStorage.setItem('kestrel-last','[5,0]');
 localStorage.setItem('kestrel-setup-marina-berlinetta',JSON.stringify({mode:'cup',manual:true,paint:2,rim:2,simulation:false}));}""")
    page.reload()
    check(5,0,['cup',False,True,2,2])
    page.locator('.track').nth(1).tap()
    check(1,0,['cup',False,True,2,2])
    page.reload()
    check(1,0,['cup',False,True,2,2])
    # One corrupt profile must not erase the surviving backup or legacy data.
    page.evaluate("""()=>{const profiles=[0,1].map(i=>JSON.parse(localStorage.getItem('kestrel-driver-'+i)));
 const recent=profiles[0].serial>profiles[1].serial?0:1;
 localStorage.setItem('kestrel-driver-'+recent,'corrupt');}""")
    page.reload()
    page.wait_for_function("globalThis.inspectGarage && inspectGarage()[0]")
    assert page.evaluate("inspectGarage().slice(3)") == ['cup',False,True,2,2]
    assert page.evaluate("!!localStorage.getItem('kestrel-setup-marina-berlinetta')")
    assert not errors,errors
    print("Fresh Simulation, migration from Arcade, per-car style, paint-only edits, track change, Cup progression and restarts passed")
    browser.close()
    server.shutdown()
