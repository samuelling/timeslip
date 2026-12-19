# Screenshot every style of every era on a page (file path or URL), in a plain browser.
#   python3 styles.py ROOT OUT PAGE [era,era...]
# Prints the kind of site the page was taken for, and which style each era opens with.
import sys, json, os
from playwright.sync_api import sync_playwright
ROOT, OUT, PAGE = sys.argv[1], sys.argv[2], sys.argv[3]
only = sys.argv[4].split(',') if len(sys.argv) > 4 else None
url = PAGE if PAGE.startswith('http') else 'file://' + PAGE
tag = PAGE.rstrip('/').split('/')[-1].split('.')[0] or 'page'
with sync_playwright() as p:
    kw = {'proxy': {'server': os.environ['HTTPS_PROXY']}} if PAGE.startswith('http') and os.environ.get('HTTPS_PROXY') else {}
    VW, VH = (int(x) for x in os.environ.get('VIEWPORT', '1100x760').split('x'))
    b = p.chromium.launch(**kw); pg = b.new_page(viewport={'width': VW, 'height': VH}, is_mobile=VW < 600, has_touch=VW < 600, device_scale_factor=2 if VW < 600 else 1); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in ('error', 'warning') and 'Timeslip' in m.text else None)
    pg.goto(url, wait_until='domcontentloaded', timeout=60000); pg.wait_for_timeout(2500 if PAGE.startswith('http') else 400)
    before = pg.evaluate("document.body.innerText.length")
    pg.evaluate("window.__waybackOptions = {era:'now', splash:false, dialup:false}")
    pg.evaluate(open(ROOT + '/wayback.js').read()); pg.wait_for_timeout(300)
    F = "window.__waybackFilter"
    print('kind:', pg.evaluate(F + ".kind()"))
    picks = {}
    for e in pg.evaluate(F + ".eras"):
        if only and e not in only: continue
        pg.evaluate("e => window.__waybackFilter.setEra(e)", e); pg.wait_for_timeout(250)
        picks[e] = pg.evaluate(F + ".style()")
        for s in pg.evaluate("e => window.__waybackFilter.styles(e)", e):
            pg.evaluate("([e, s]) => window.__waybackFilter.setEra(e, s)", [e, s]); pg.wait_for_timeout(700)
            got = pg.evaluate("[" + F + ".era(), " + F + ".style()]")
            wide = pg.evaluate("document.documentElement.scrollWidth")
            if got != [e, s] or wide > VW + 10: print('  !!', e, s, 'got', got, 'width', wide)
            pg.screenshot(path=f'{OUT}/{tag}-{e}-{s}.png')
    print('opens with:', json.dumps(picks))
    pg.evaluate(F + ".off(); window.__waybackFilter = null"); pg.wait_for_timeout(200)
    left = pg.evaluate("document.querySelectorAll('[class*=wbf-],[data-wbf-hide],[data-wbf-flat],[data-wbf-pic],[data-wbf-nav],[data-wbf-show],[data-wbf-h],[data-wbf-embed],[data-wbf-n],style[data-wbf]').length + document.documentElement.getAttributeNames().filter(a => a.startsWith('data-wbf')).length")
    print('restored: leftover', left, 'text same', pg.evaluate("document.body.innerText.length") == before, 'errors', errs)
    b.close()
