"""Walks Boom Lab lessons from the quest board. Usage: test_lab.py SITE_DIR SHOT_DIR [lesson ids...]  (default: all ten)"""
import sys, json, subprocess, os, time, socket
from playwright.sync_api import sync_playwright
APP, SHOTS, only = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(SHOTS, exist_ok=True)
J = json.load(open(os.path.join(APP, 'lab/data/labs.json')))
labs = [l for l in J['labs'] if not only or l['id'] in only]
s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1', '-d', APP], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
fails, errs, n = [], [], 0
def ok(name, c, info=''):
    global n; n += 1
    if not c: fails.append(f'{name} {info}'); print('FAIL', name, info)
HOOK = "window.__a=[];window.__tts=0;const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const e={s:this.src.split('/').pop().split('?')[0]};__a.push(e);this.addEventListener('playing',()=>{e.ok=1},{once:true});return P.call(this)};if(window.speechSynthesis)speechSynthesis.speak=()=>{__tts++}"
try:
    for l in J['labs']:
        for i in range(1, 5): ok(f"{l['id']}-{i} file and list", f"{l['id']}-{i}" in J['audio'] and os.path.getsize(os.path.join(APP, f"lab/audio/{l['id']}-{i}.mp3")) > 20000)
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--mute-audio']); c = b.new_context(viewport={'width': 820, 'height': 1100}); c.add_init_script(HOOK); p = c.new_page()
        p.on('pageerror', lambda e: errs.append(str(e))); p.on('response', lambda r: r.status >= 400 and str(port) in r.url and 'favicon' not in r.url and errs.append(f'{r.status} {r.url}'))
        U = f'http://127.0.0.1:{port}/'
        def add(nick):
            p.click('#add'); p.fill('#nick', nick); p.click('[data-g="4"]'); p.click('#make'); p.wait_for_selector('#boomlab')
        me = lambda: p.evaluate("(()=>{const d=JSON.parse(localStorage['webbAcademy.v2']);return d.profiles[d.current]})()")
        p.goto(U + 'lab/'); p.wait_for_selector('#add'); ok('no player goes to the player screen', '/lab' not in p.url)
        add('Test A'); p.screenshot(path=SHOTS + '/home.png', full_page=True); m0 = me()['medals']
        p.click('#boomlab'); p.wait_for_selector('.lab-grid button'); ok('ten lessons listed', p.locator('.lab-grid button').count() == 10)
        p.wait_for_timeout(800); p.screenshot(path=SHOTS + '/labs.png', full_page=True)
        nx = '[data-labact=next]:not([disabled])'
        def heard(w):
            for _ in range(40):
                a = p.evaluate('__a[__a.length-1]||null')
                if a and a['s'] == w and a.get('ok'): break
                p.wait_for_timeout(100)
            ok('plays ' + w, bool(a and a['s'] == w and a.get('ok')), a)
        for k, l in enumerate(labs):
            i = l['id']; p.locator(f'.lab-grid [data-lab={i}]').click(); heard(i + '-1.mp3'); p.click(nx); heard(i + '-2.mp3')
            if k == 0: p.screenshot(path=SHOTS + '/how.png', full_page=True)
            p.click(nx); p.click(f"[data-labpick='{l['predict']['a']}']"); p.click(nx); heard(i + '-3.mp3')
            if i == 'melon':
                for _ in range(40):
                    if p.locator(nx).count(): break
                    q = p.locator("[data-labopt='1']:not([disabled])")
                    if q.count(): q.click()
                    p.wait_for_timeout(400)
            else:
                for o in (len(l['opts']) - 1, 1): p.click(f"[data-labopt='{o}']:not([disabled])", timeout=40000); p.click('[data-labact=run]:not([disabled])')
            p.click(nx, timeout=40000); heard(i + '-4.mp3')
            for j, q in enumerate(l['quiz']): p.click(f"[data-labq='{j}'][data-k='{q['a']}']")
            if k == 0: p.screenshot(path=SHOTS + '/why.png', full_page=True)
            p.click(nx); p.wait_for_selector('text=Experiment complete!'); 
            if k == 0: p.screenshot(path=SHOTS + '/done.png')
            ok(i + ' pays 3 medals', me()['medals'] == m0 + 3 * (k + 1), me()['medals'])
            p.click('.modal [data-labact=all]'); ok(i + ' marked done', p.locator(f'.lab-grid [data-lab={i}] i').count() == 1)
        ok('built-in voice never used', p.evaluate('__tts') == 0)
        cnt = p.evaluate('__a.length'); p.click('[data-act=mute]'); p.locator('.lab-grid button').first.click(); p.wait_for_timeout(500); ok('voice off is respected', p.evaluate('__a.length') == cnt)
        p.set_viewport_size({'width': 375, 'height': 760}); p.wait_for_timeout(300); p.screenshot(path=SHOTS + '/phone.png'); ok('fits a phone', p.evaluate('document.documentElement.scrollWidth') <= 375)
        p.set_viewport_size({'width': 820, 'height': 1100}); p.click('[data-labact=all]'); p.click('main [data-act=home]'); p.wait_for_selector('#boomlab'); ok('comes back to the same player', me()['nick'] == 'Test A')
        p.click('[data-go=pick]'); add('Test B'); ok('second player starts fresh', not me().get('labs') and me()['medals'] == 0)
        p.click('#boomlab'); p.wait_for_selector('.lab-grid button'); ok('second player has no Done marks', p.locator('.lab-grid i').count() == 0)
        b.close()
finally: srv.terminate()
ok('no page errors', not errs, errs)
print(f'{n - len(fails)} of {n} checks passed'); sys.exit(bool(fails))
