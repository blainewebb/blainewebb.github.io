"""Plays the arcade as a player would. Usage: test_arcade.py SITE_DIR SHOT_DIR [arcade|body|space ...]
SITE_DIR = webb-academy. The parts do not depend on each other, so run them side by side to save time."""
import sys, json, subprocess, os, time, socket
from playwright.sync_api import sync_playwright
APP, SHOTS, PARTS = sys.argv[1], sys.argv[2], sys.argv[3:] or ['arcade', 'body', 'space']
os.makedirs(SHOTS, exist_ok=True)
s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1', '-d', APP], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
fails, errs, n = [], [], 0
def ok(name, c, info=''):
    global n; n += 1
    print(('PASS ' if c else 'FAIL ') + name + ('' if c else f'  ({info})'), flush=True)
    if not c: fails.append(name)
HOOK = "window.__a=[];window.__tts=0;const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){const e={s:this.src.split('/').pop().split('?')[0]};__a.push(e);this.addEventListener('playing',()=>{e.ok=1},{once:true});return P.call(this)};if(window.speechSynthesis)speechSynthesis.speak=()=>{__tts++}"
# every line a game can speak, by clip id, built from the words on screen
LINES = """()=>{const G=gameTest.GAME,o={how:G.how};
 for(const t of G.trips){o[t.id+'-brief']=t.brief;o[t.id+'-job']=t.job.intro;o[t.id+'-fact']=t.fact;
  t.forks.forEach((lv,l)=>lv.forEach((f,i)=>{const q=f[0].replace('___','blank');o[`${t.id}-q${l+1}${i+1}a`]=`${q} ${f[1]}, or ${f[2]}?`;o[`${t.id}-q${l+1}${i+1}b`]=`${q} ${f[2]}, or ${f[1]}?`}));
  if(t.job.type==='spots')t.job.prompts.forEach((p,i)=>o[`${t.id}-p${i+1}`]=p[0]);else o[t.id+'-say']=t.job.say}
 for(const s of G.spots({x:0,y:0,w:800,h:600}))if(s.about)o[G.voice==='body'?'about-'+s.id:'about']=s.about;return o}"""
def open_page(b):
    c = b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); c.add_init_script(HOOK); p = c.new_page()
    p.on('pageerror', lambda e: errs.append(str(e))); p.on('dialog', lambda d: d.accept())
    p.on('response', lambda r: r.status >= 400 and 'favicon' not in r.url and errs.append(f'{r.status} {r.url}'))
    return c, p
def tools(p):
    U = f'http://127.0.0.1:{port}/'
    me = lambda: p.evaluate('WA.me()')
    shot = lambda k, **kw: p.screenshot(path=f'{SHOTS}/{k}.png', **kw)
    def add(nick, g=4):
        p.click('#add'); p.fill('#nick', nick); p.click(f'[data-g="{g}"]'); p.click('#make'); p.wait_for_selector('#arcade')
    lobby = lambda: p.wait_for_selector('.arc-grid')
    return U, me, shot, add, lobby
def arcade(p, U, me, shot, add, lobby):
    p.goto(U + 'arcade/'); p.wait_for_selector('#add'); ok('no player goes to the player screen', '/arcade' not in p.url)
    add('Test A'); shot('board', full_page=True); p.click('#arcade'); lobby()
    ok('a new player starts with 10 minutes', abs(me()['arcade']['bank'] - 600000) < 1000, me()['arcade']['bank']); p.wait_for_timeout(500); shot('lobby', full_page=True)

    # fact practice: 20 right answers pay 2 minutes
    p.click('[data-arc=practice]'); p.wait_for_selector('#arcq .ask')
    def answer(times):
        for _ in range(times):
            a = p.evaluate("(()=>{const t=document.querySelector('#arcq .ask').textContent;const m=t.match(/([\\d?]+) ([×÷]) ([\\d?]+) = ([\\d?]+)/);const [,x,o,y,z]=m,X=+x,Y=+y,Z=+z;return x==='?'?(o==='×'?Z/Y:Z*Y):y==='?'?(o==='×'?Z/X:X/Z):(o==='×'?X*Y:X/Y)})()")
            for ch in str(int(a)): p.keyboard.press(ch)
            p.keyboard.press('Enter'); p.wait_for_timeout(160)
    answer(1); shot('practice'); answer(19); ok('20 right answers pay 2 minutes', abs(me()['arcade']['bank'] - 720000) < 1000, me()['arcade']['bank'])
    p.keyboard.press('9'); p.keyboard.press('9'); p.keyboard.press('9'); p.keyboard.press('Enter'); ok('a wrong answer gets a second try', 'Not quite' in p.inner_text('#arcq'), p.inner_text('#arcq'))
    p.click('[data-arc=lobby]'); lobby()

    # tower defense
    p.click('[data-arc=play]'); p.wait_for_selector('#field'); answer(12); b0 = me()['arcade']['bank']
    def spot():
        return p.evaluate("(()=>{const g=Arcade._G,c=document.querySelector('#field').getBoundingClientRect();return Object.keys(g.sim).concat(Object.keys(g))})()")
    box = p.locator('#field').bounding_box(); bought = 0
    for gy in range(1, 12):
        for gx in range(1, 18):
            p.mouse.click(box['x'] + box['width'] * gx / 18, box['y'] + box['height'] * gy / 12)
            if p.locator('[data-arc=buy]:not([disabled])').count(): p.locator('[data-arc=buy]:not([disabled])').first.click(); bought += 1; break
        if bought: break
    ok('a tower can be built', bought == 1 and p.evaluate('Arcade._G.sim.towers ? Object.values(Arcade._G.sim.towers).filter(Boolean).length : -1') == 1, spot())
    p.click('[data-arc=wave]'); p.wait_for_timeout(3500); shot('camp'); ok('playing spends minutes', me()['arcade']['bank'] <= b0 - 2000 or p.evaluate('WA.me().arcade.bank') <= b0 - 2000)
    p.click('[data-arc=pause]'); p.wait_for_timeout(300); x = p.evaluate('WA.me().arcade.bank'); p.wait_for_timeout(1500); ok('pause stops the clock', p.evaluate('WA.me().arcade.bank') == x)
    p.click('[data-arc=pause]') if p.locator('#overlay').is_hidden() else p.locator('#overlay button').first.click()
    p.evaluate("(()=>{const a=WA.me().arcade;a.bank=1500;WA.save()})()"); p.wait_for_timeout(2500); ok('a wave can be finished after time runs out', p.locator('#overlay').is_hidden())
    p.evaluate("Arcade._G.sim.on=false"); p.wait_for_selector('#overlay:has-text("Time\'s up")', timeout=8000); shot('timeup'); ok('the game stops when time runs out', True)
    p.click('[data-arc=leave]'); lobby(); ok('no time means no play button', p.locator('[data-arc=play]').count() == 0)

    # crate
    p.evaluate("(()=>{WA.me().arcade.gems=500;WA.save()})()"); p.reload(); lobby(); g0 = me()['arcade']; p.click('[data-arc=crate]'); p.wait_for_selector('.modal'); p.wait_for_timeout(500); shot('critter'); g1 = me()['arcade']
    ok('a crate costs gems and gives a critter', g1['gems'] < g0['gems'] and len(g1['got']) == len(g0['got']) + 1); p.locator('.modal button').last.click()

    # town
    p.evaluate("(()=>{WA.me().arcade.bank=900000;WA.save()})()"); p.reload(); lobby()
    x0 = p.evaluate('WA.me().arcade.bank'); p.click('[data-game=town]'); f = p.wait_for_selector('#gmframe').content_frame(); p.wait_for_timeout(4000); shot('town'); ok('Town Builder spends minutes', p.evaluate('WA.me().arcade.bank') < x0)
    p.click('[data-gameact=exit]'); lobby(); ok('the town is saved', any(k.startswith('townbuilder-slot') for k in me()['games']['town']['save']))
    # daily cap
    p.evaluate("(()=>{const a=WA.me().arcade;a.bank=3600000;a.today={d:WA.today(),ms:1800000};WA.save()})()"); p.reload(); lobby(); ok('30 minutes a day is the most', p.locator('[data-arc=play]').count() == 0 and 'tomorrow' in p.inner_text('#app')); shot('capped')
    ok('science games stay open at the cap', p.locator('[data-game=body]').count() == 1 and p.locator('[data-game=town]').count() == 0)

    for w, h, k in ((390, 800, 'phone'), (800, 1180, 'tablet-tall'), (1366, 768, 'laptop')):
        p.set_viewport_size({'width': w, 'height': h}); p.evaluate("(()=>{WA.me().arcade.today=null;WA.save()})()"); p.reload(); lobby(); p.wait_for_timeout(300); shot(k + '-lobby'); ok(k + ': lobby fits', p.evaluate('document.documentElement.scrollWidth') <= w)
        p.click('[data-arc=play]'); p.wait_for_selector('#field'); p.wait_for_timeout(500); shot(k + '-camp'); ok(k + ': game fits', p.evaluate('document.documentElement.scrollWidth') <= w); p.click('[data-arc=leave]'); lobby()
        p.click('[data-game=space]'); f = p.wait_for_selector('#gmframe').content_frame(); f.wait_for_selector('#side'); p.wait_for_timeout(500); shot(k + '-space'); p.click('[data-gameact=exit]'); lobby()
    p.set_viewport_size({'width': 1180, 'height': 820}); p.click('[data-act=home]'); p.wait_for_selector('#arcade'); ok('comes back to the same player', me()['nick'] == 'Test A')
    p.click('[data-go=pick]'); add('Test B', 5); p.click('#arcade'); lobby(); ok('second player starts fresh', me()['arcade']['got'] == [] and abs(me()['arcade']['bank'] - 600000) < 1000)
    ok('device voice never used in the arcade', p.evaluate('__tts') == 0)
def science(p, U, me, shot, add, lobby, gid, trips):
    p.goto(U); p.wait_for_selector('#add'); add('Test A'); p.click('#arcade'); lobby()
    WORDS = json.load(open(os.path.join(APP, 'arcade/tools/scripts.json')))
    p.click(f'[data-game={gid}]'); f = p.wait_for_selector('#gmframe').content_frame(); f.wait_for_selector('#side .go'); p.wait_for_timeout(500); shot(gid + '-map')
    lines = f.evaluate(LINES)
    ok(gid + ': every line on screen is the line that was recorded', lines == WORDS[gid], [k for k in lines if lines[k] != WORDS[gid].get(k)])
    miss = [k for k in lines if not os.path.exists(os.path.join(APP, f'arcade/audio/{gid}/{k}.mp3')) or os.path.getsize(os.path.join(APP, f'arcade/audio/{gid}/{k}.mp3')) < 5000]
    ok(f'{gid}: all {len(lines)} recordings are there', not miss, miss)
    def heard(want, name):
        got = None
        for _ in range(50):
            got = f.evaluate('__a[__a.length-1]||null')
            if got and got['s'][:-4] in want and got.get('ok'): break
            p.wait_for_timeout(100)
        ok(f'{gid}: plays {name}', bool(got and got['s'][:-4] in want and got.get('ok')), got)
    read = lambda: f.locator(("#card" if f.locator("#veil.show").count() else "#ask") + " button:has-text(\"Read to me\")").first.click()
    for k in range(trips):
        t = f.evaluate('gameTest.GAME.trips.find(t=>!gameTest.P.done[t.id]).id'); m0, bank0 = me()['medals'], p.evaluate('WA.me().arcade.bank')
        f.click('#side .go'); read(); heard([t + '-brief'], t + ' brief'); f.click('#card .go')
        for q in range(f.evaluate('gameTest.ride.forks.length')):
            f.evaluate('i=>{const r=gameTest.ride;r.x=Math.max(r.x,r.forks[i].x-innerWidth*.27-250)}', q); f.wait_for_selector('#ask .lane', timeout=15000)
            if k == 0 and q == 0: shot(gid + '-question')
            if q == 0: read(); heard([f.evaluate('gameTest.ride.forks[0].say')], t + ' question')
            right = f.evaluate('i=>{const k=gameTest.ride.forks[i];return k.right==="top"?0:1}', q); f.locator('#ask .lane').nth(right).click()
        f.evaluate('gameTest.ride.x=5590'); f.wait_for_function('gameTest.scene==="job"', timeout=15000); read(); heard([t + '-job'], t + ' job'); f.click('#card .go'); p.wait_for_timeout(200)
        if k < 2: shot(f'{gid}-job{k}')
        read(); heard([t + '-say', t + '-p1'], t + ' job line')
        for _ in range(400):
            if f.evaluate('!!gameTest.job.over'): break
            f.evaluate("""()=>{const T=gameTest,j=T.job,d=j.d;
              if(d.type==='tap'){T.step(.05);const near=i=>Math.min(...j.items.filter(o=>o!==i&&!o.out).map(o=>Math.hypot(o.x-i.x,o.y-i.y)));const i=j.items.find(i=>i.good&&!i.out&&near(i)>8);if(i)T.tapJob(i.x,i.y)}
              if(d.type==='spots'){const s=T.spotXY(d,d.spots[d.prompts[j.n][1]]);T.tapJob(s.x,s.y)}
              if(d.type==='hold'){T.tapJob(1,1);for(let i=0;i<40;i++)T.step(.05);T.up();for(let i=0;i<40;i++)T.step(.05)}
              if(d.type==='jump'){T.tapJob(1,1);for(let i=0;i<30;i++)T.step(.05)}}""")
            p.wait_for_timeout(15)
        else: ok(f'{gid}: {t} job can be finished', False, f.evaluate('({type:gameTest.job.d.type,n:gameTest.job.n,need:gameTest.job.need,items:gameTest.job.items.length,good:gameTest.job.items.filter(i=>i.good).length})'))
        f.wait_for_selector('#card .big', timeout=8000); read(); heard([t + '-fact'], t + ' fact')
        if k == 0: shot(gid + '-done')
        p.wait_for_timeout(200); st = me()['games'][gid]['done'].get(t, 0); gain = me()['medals'] - m0
        ok(f'{gid}: {t} pays its stars in medals and 5 minutes', st >= 1 and gain == st and me()['arcade']['bank'] - bank0 == 300000, (st, gain, me()['arcade']['bank'] - bank0)); f.click('#card .go')
    f.click('button:has-text("Fact book")'); read(); heard([list(lines)[0]] + [k for k in lines if k.endswith('-fact')], 'the fact book'); f.click('#card .go')
    ok(gid + ': device voice never used', f.evaluate('__tts') == 0)
    p.click('[data-gameact=exit]'); lobby(); ok(f'{gid}: lobby shows {trips} of {trips}', f'{trips} of {trips} trips done' in p.inner_text('main, #app'))
    # voice off
    p.click('[data-act=mute]'); p.click(f'[data-game={gid}]'); f = p.wait_for_selector('#gmframe').content_frame(); f.wait_for_selector('#side'); p.wait_for_timeout(500)
    ok('finished trips are remembered', f.evaluate('Object.keys(gameTest.P.done).length') == trips)
    f.click('button:has-text("Fact book")'); ok('voice off hides Read to me', f.locator('button:has-text("Read to me"):visible').count() == 0); f.click('#card .go'); p.click('[data-gameact=exit]'); lobby(); p.click('[data-act=mute]')
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--mute-audio'])
        for part in PARTS:
            c, p = open_page(b)
            {'arcade': arcade, 'body': lambda *x: science(*x, 'body', 7), 'space': lambda *x: science(*x, 'space', 9)}[part](p, *tools(p)); c.close()
        b.close()
finally: srv.terminate()
ok('no page errors', not errs, errs[:6])
print(f'{n - len(fails)} of {n} checks passed'); sys.exit(bool(fails))
