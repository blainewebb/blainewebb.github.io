"""Plays the preschool section with real pointer input and checks it.

Usage: python3 scripts/test_little.py REPO_DIR SHOT_DIR [part ...]     parts: static ramps flow quiet:tablet|phone|sideways games:tablet|phone|sideways|desktop[:sounds,load,ramp,blend,trace,help]
Needs Playwright for Python and Chrome at /usr/bin/google-chrome.
"""
import sys, os, re, json, threading, functools, http.server, socketserver, time
from playwright.sync_api import sync_playwright
REPO, SHOTS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); PARTS = sys.argv[3:] or ['static', 'ramps', 'games:tablet', 'games:phone', 'games:sideways', 'games:desktop', 'flow', 'quiet:tablet', 'quiet:phone', 'quiet:sideways']
APP = f'{REPO}/webb-academy/little'; os.makedirs(SHOTS, exist_ok=True); fails, n = [], 0
def ok(name, cond, info=''):
    global n; n += 1; print(('PASS ' if cond else 'FAIL ') + name + (f'  ({info})' if info != '' and not cond else '')); cond or fails.append(name)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=REPO)); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{srv.server_address[1]}/webb-academy/'
errors, missing = [], []
def page(br, size, fast=True):
    ctx = br.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)[:300])); pg.on('response', lambda r: r.status >= 400 and missing.append(r.url)); pg.on('dialog', lambda d: d.accept())
    if fast:  # clips and waits run fast so a whole round takes seconds; every clip is still fetched
        ctx.add_init_script("HTMLMediaElement.prototype.play=function(){const e=this;setTimeout(()=>e.onended&&e.onended(),15);return Promise.resolve()};const st=window.setTimeout;window.setTimeout=(f,ms,...a)=>st(f,ms>=14000?ms:(ms||0)/8,...a);")
    return pg
def new_kid(pg, nick='Zed'):
    pg.goto(BASE + 'little/'); pg.wait_for_selector('#nick'); pg.fill('#nick', nick); pg.click('#nf button'); pg.wait_for_selector('#start')
tap = lambda pg, sel: pg.locator(sel).first.click(force=True, timeout=5000)
def drag(pg, pts):
    pg.mouse.move(*pts[0]); pg.mouse.down()
    for p in pts[1:]: pg.mouse.move(*p)
    pg.mouse.up()
def answer(pg, q, wrong=False):
    """Answer the question on screen. wrong=True makes one mistake first. Returns when it is solved."""
    t = q['type']
    def miss(sel):
        pg.evaluate("document.querySelectorAll('.x').length"); b = pg.evaluate('LH._api.misses'); tap(pg, sel); pg.wait_for_function(f'LH._api.misses>{b}'); 
        if t in ('load', 'make', 'off', 'teen', 'cmp', 'hide'): pg.wait_for_function('!LH.speaking', timeout=15000); pg.wait_for_timeout(60)
    if t in ('letter', 'start', 'end'):
        if wrong: miss(f'[data-o="{next(o for o in q["opts"] if o != q["answer"])}"]')
        tap(pg, f'[data-o="{q["answer"]}"]')
    elif t in ('load', 'make', 'off', 'teen'):
        if wrong: miss('#go')
        want = q['n'] - 10 if t == 'teen' else q['n']
        for _ in range(abs(want - q['have'])): tap(pg, '#bed .tr' if q['have'] > want else '#pile .tr')
        tap(pg, '#go')
    elif t == 'cmp':
        if wrong: miss(f'[data-i="{1 - q["answer"]}"]')
        tap(pg, f'[data-i="{q["answer"]}"]')
    elif t == 'hide':
        pg.wait_for_function("!document.querySelector('.nums').classList.contains('wait')")
        if wrong: miss(f'[data-n="{next(o for o in q["opts"] if o != q["n"])}"]')
        tap(pg, f'[data-n="{q["n"]}"]')
    elif t == 'ramp':
        box = pg.locator('#rs').bounding_box()
        if wrong:
            for _ in range(3): p = pg.evaluate("(()=>{const s=LH.G.ramp.state,p=s.ps[0],g=s.place(),h=s.home(p);return [h[0]+g.c*.5,h[1]+g.c*.5,g.ox-g.c*.9,g.oy-g.c*.65,LH.PIECE.size(p.t,p.r)]})()"); c = pg.evaluate("(()=>{const r=document.querySelector('.pcs[data-p=\"0\"]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()"); drag(pg, [c, (c[0], c[1] - 40), (box['x'] + p[2] + 20, box['y'] + p[3] + 20)])
        for k, (ty, r, x, y) in enumerate(pg.evaluate('LH.G.ramp.state.sol')):
            i = pg.evaluate(f"LH.G.ramp.state.ps.find(p=>!p.on&&p.t==='{ty}'" + (f"&&(!{json.dumps(q['turn'])}?p.r==={r}:true))" if not q['turn'] else ')') + '.i')
            mid = lambda: pg.evaluate(f"""(()=>{{const s=LH.G.ramp.state,p=s.ps[{i}],h=s.home(p),z=LH.PIECE.points(p.t,p.r),c=s.place().c,m=[0,1].map(k=>z.reduce((a,b)=>a+b[k],0)/z.length);return [h[0]+m[0]*c,h[1]+m[1]*c]}})()""")
            for _ in range(4):
                if pg.evaluate(f'LH.G.ramp.state.ps[{i}].r') == r: break
                m = mid(); pg.mouse.click(box['x'] + m[0], box['y'] + m[1])
            m = mid(); d = pg.evaluate(f"(()=>{{const s=LH.G.ramp.state,g=s.place(),h=s.home(s.ps[{i}]);return [g.ox+{x}*g.c-h[0],g.oy+{y}*g.c-h[1]]}})()")
            a = (box['x'] + m[0], box['y'] + m[1]); drag(pg, [a, (a[0] + d[0] / 2, a[1] + d[1] / 2), (a[0] + d[0] + 5, a[1] + d[1] - 4)])
    elif t in ('slow', 'hear', 'tap', 'read'):
        if wrong: miss(f'[data-o="{next(o for o in q["opts"] if o != q["answer"])}"]')
        tap(pg, f'[data-o="{q["answer"]}"]')
    elif t == 'build':
        if wrong: miss(f'.tile:not([data-k="{q["answer"][0]}"])')
        for k in q['answer']: tap(pg, f'.tile[data-k="{k}"]:not(.used)')
    elif t == 'trace':
        pts = pg.evaluate("(()=>{const s=LH.G.trace.state,m=s.svg.getScreenCTM();return s.paths.map(p=>({tap:p.tap,pts:p.pts.filter((_,i)=>i%2===0||i===p.pts.length-1).map(z=>{const q=new DOMPoint(z[0],z[1]).matrixTransform(m);return [q.x,q.y]})}))})()")
        if wrong:
            for _ in range(2): a = pts[0]['pts'][0]; drag(pg, [a, (a[0] - 90, a[1] - 5), (a[0] - 200, a[1])])
        for s in pts: pg.mouse.click(*s['pts'][0]) if s['tap'] else drag(pg, s['pts'])
    elif t in ('face', 'story', 'act'):
        opts = [o if isinstance(o, str) else o['n'] for o in q['opts']]
        if wrong: miss(f'.pickcard[data-n="{next(o for o in opts if o != q["answer"])}"]')
        tap(pg, f'.pickcard[data-n="{q["answer"]}"]')
    elif t == 'order':
        if wrong: miss('.pickcard[data-n="2"]')
        tap(pg, '.pickcard[data-n="0"]'); tap(pg, '.pickcard[data-n="1"]')
    pg.wait_for_function('LH._api.over', timeout=6000)
def play_round(pg, wrong_on=(), check=None):
    k = 0
    while True:
        q = pg.evaluate('LH._q'); pg.evaluate("document.querySelector('#play').dataset.seen=1"); check and check(q); answer(pg, q, k in wrong_on); k += 1
        pg.wait_for_function("document.querySelector('#nx')||(document.querySelector('#play')&&!document.querySelector('#play').dataset.seen)", timeout=20000)
        if pg.query_selector('#nx'): return k

def static():
    lines = json.load(open(f'{APP}/data/lines.json')); c = json.load(open(f'{APP}/data/content.json')); have = {f[:-4] for f in os.listdir(f'{APP}/audio')}
    ok('every spoken line has a clip', set(lines) <= have, sorted(set(lines) - have)); ok('3 recordings of every letter sound', all(f's_{k}_{i}' in have for k in 'abcdefghijklmnopqrstuvwxyz' for i in (2, 3)))
    ok('every word has a slow version', all('v_' + w in have for w in c['words']) and set(json.load(open(f'{APP}/data/slow.json'))) == set(c['words']))
    ok('no leftover clips', not {h for h in have if h not in lines and h not in ('w_hen', 'w_hut') and h[:2] != 'v_' and not re.match(r's_[a-z]_[23]$', h)}, have - set(lines))
    src = ''.join(open(f'{APP}/js/{f}').read() for f in ('games.js', 'app.js')); lit = set(re.findall(r"'((?:bl|tr|or|cmp|ramp|hp|too|round|day|unlock|level)_[a-z]+|hello2?|count|hide|glow|smash|listen|starts|ends|garage|locked|pick_game)'", src))
    ok('every clip named in the code exists', all(x in have for x in lit), [x for x in lit if x not in have]); ok('each letter is taught once', sorted(''.join(c['groups'])) == list('abcdefghijklmnopqrstuvwxyz'))
    ok('every word is three letters with a picture', all(len(w) == 3 and w in c['pictures'] for w in c['words']))
    ok('stories: right feeling is not among the wrong ones', all(s['answer'] not in s['wrong'] for s in c['stories'])); ok('hero choices: exactly one right', all(sum(o['right'] for o in h['options']) == 1 for h in c['help']))
def ramps(br):
    pg = page(br, (1024, 768)); new_kid(pg)
    ok('ramp pieces never overlap', pg.evaluate("LH.RAMPS.every(r=>{const c=r.flatMap(([t,a,x,y])=>LH.PIECE.cover(t,a,x,y));return new Set(c).size===c.length})"))
    ok('every letter and number has strokes', pg.evaluate("[...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].every(k=>ART.STROKES[k])"))
    bad = pg.evaluate("""(()=>{const bad=[],G=LH.G;for(const g in G)for(let l=1;l<=G[g].max;l++)for(let i=0;i<150;i++){const q=G[g].make(l,i),o=q.opts;
      if(o&&(new Set(o.map(x=>x.n||x)).size!==o.length||o.length<3))bad.push([g,l,o]);if(o&&q.answer!=null&&!o.map(x=>String(x.n||x)).includes(String(q.answer)))bad.push([g,l,'no answer']);
      if(q.type==='cmp'&&(q.nums[0]===q.nums[1]||Math.min(...q.nums)<1))bad.push(q);if(q.type==='hide'&&(q.a+q.b!==q.n||q.n>10))bad.push(q);if(q.type==='make'&&q.have>=q.n)bad.push(q);if(q.type==='off'&&(q.have<=q.n||q.have>10))bad.push(q);}return bad.slice(0,5)})()""")
    ok('150 random questions per level all make sense', not bad, bad)
    r = pg.evaluate("""(()=>{const s=LH.st();s.games={};const g='load',o=[];for(let i=0;i<4;i++)LH.record(g,true,7);o.push(LH.game(g).lv);for(let i=0;i<4;i++)LH.record(g,false,7);o.push(LH.game(g).lv);[1,0,1,1,0,1].forEach(x=>LH.record(g,x,7));o.push(LH.game(g).lv);s.games={};s.letters={s:{run:1}};o.push(LH.G.sounds.ready(1));return o})()""")
    ok('ladder: 4 right moves up, 4 wrong moves down, 4 of 6 stays; sounds wait for every letter', r == [2, 1, 1, False], r)
def games(br, kind, only=None):
    size = {'tablet': (1024, 768), 'phone': (390, 740), 'sideways': (844, 390), 'desktop': (1920, 1080)}[kind]; pg = page(br, size); new_kid(pg)
    for g, top in pg.evaluate('Object.keys(LH.G).map(g=>[g,LH.G[g].max])'):
        if only and g not in only.split(','): continue
        for lv in range(1, top + 1):
            pg.evaluate(f"(()=>{{const s=LH.game('{g}');s.lv={lv};s.hist=[];s.log=[];LH.ui.play('{g}',false)}})()"); off = []
            def fits(q):
                pg.wait_for_timeout(30); off.extend(pg.evaluate("""[...document.querySelectorAll('.play button,.pcs,.bar button')].filter(b=>{const r=b.getBoundingClientRect();return getComputedStyle(b).visibility!=='hidden'&&(r.left<-3||r.top<-3||r.right>innerWidth+3||r.bottom>innerHeight+3||Math.max(r.width,r.height)<40)}).map(b=>b.className.baseVal||b.className)"""))
            try: k = play_round(pg, wrong_on=(1,), check=fits); ok(f'{kind}: {g} level {lv} plays through with a mistake and recovers', k >= 3)
            except Exception as e: pg.screenshot(path=f'{SHOTS}/fail-{kind}-{g}{lv}.png'); ok(f'{kind}: {g} level {lv} plays through', False, str(e)[:200] + ' page errors: ' + str(errors[-3:]))
            ok(f'{kind}: {g} level {lv} buttons are on screen and big enough', not off, off[:4])
def quiet(br, kind):
    """Silent mode: nothing may play, only games that work by sight are open, and each of those can be finished."""
    pg = page(br, {'tablet': (1024, 768), 'phone': (390, 740), 'sideways': (844, 390)}[kind]); new_kid(pg); pg.wait_for_function('!LH.speaking', timeout=15000)
    pg.evaluate("window.played=0;const p=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.played++;return p.call(this)};const c=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){window.played++;return c.call(this)};0")
    tap(pg, '#quiet'); pg.wait_for_selector('.g.off'); ok(f'silent {kind}: letter sounds and word games are closed', pg.locator('.g.off').evaluate_all('a=>a.map(x=>x.dataset.g)') == ['sounds', 'blend']); pg.screenshot(path=f'{SHOTS}/quiet-home-{kind}.png')
    tap(pg, '[data-g="sounds"]'); ok(f'silent {kind}: a closed game does not open', not pg.query_selector('#play'))
    for g, lv in [('load', i) for i in range(1, 8)] + [('ramp', 1), ('ramp', 2), ('ramp', 5), ('trace', 1), ('trace', 7), ('blend', 6), ('help', 1)]:
        pg.evaluate(f"(()=>{{const s=LH.game('{g}');s.lv={lv};s.hist=[];LH.ui.play('{g}',false)}})()"); seen = []
        try:
            def look(q, g=g, lv=lv):
                if seen: return
                seen.append(q['type']); pg.wait_for_timeout(120)
                if kind == 'tablet' or lv == 2: pg.screenshot(path=f'{SHOTS}/quiet-{kind}-{g}{lv}.png')
            play_round(pg, wrong_on=(1,), check=look); ok(f'silent {kind}: {g} level {lv} can be finished', g != 'help' or (seen[0] == 'order' and pg.evaluate("LH.game('help').lv") == 1), seen)
        except Exception as e: pg.screenshot(path=f'{SHOTS}/fail-quiet-{kind}-{g}{lv}.png'); ok(f'silent {kind}: {g} level {lv} can be finished', False, str(e)[:200] + str(errors[-3:]))
    pg.evaluate("LH.game('blend').lv=1;LH.ui.home()"); done = []
    for _ in range(4): tap(pg, '#start') if not done else None; done.append(pg.evaluate("document.querySelector('#play').classList[1]")); play_round(pg); tap(pg, '#nx') if len(done) < 4 else None
    ok(f'silent {kind}: a whole day of missions uses only sight games', not {'sounds', 'blend'} & set(done), done); ok(f'silent {kind}: nothing played', pg.evaluate('window.played') == 0, pg.evaluate('window.played'))
    tap(pg, '#nx'); pg.wait_for_selector('#quiet'); tap(pg, '#quiet'); pg.wait_for_function('window.played>0', timeout=5000); ok(f'silent {kind}: sound comes back', not pg.query_selector('.g.off'))
def flow(br):
    pg = page(br, (1024, 768)); pg.goto(BASE); pg.wait_for_selector('#add'); pg.click('#add'); pg.fill('#nick', 'Big'); pg.click('[data-g="4"]'); pg.click('#make'); pg.wait_for_selector('.quest'); ok('a big kid player still works', True)
    pg.click('[data-go="pick"]'); pg.click('#add'); pg.fill('#nick', 'Zed'); pg.click('[data-g="0"]'); pg.click('#make'); pg.wait_for_selector('#start'); ok('picking Preschool opens the preschool page', '/little/' in pg.url)
    tap(pg, '#start'); rounds = 0
    while True:
        play_round(pg); rounds += 1; lab = pg.get_attribute('#nx', 'aria-label'); 
        if lab == 'Home': break
        tap(pg, '#nx')
    ok("today's missions: 4 rounds, then done", rounds == 4, rounds); st = pg.evaluate('LH.st()'); kinds = pg.evaluate("LH.st().plan.list.map(g=>LH.G[g].kind)"); ok('a day has reading and math', 'read' in kinds and 'math' in kinds, kinds)
    ok('4 bolts, the third truck is open', st['bolts'] == 4 and st['truck'] == 2, (st['bolts'], st['truck'])); tap(pg, '#nx'); pg.wait_for_selector('#start.done'); pg.screenshot(path=f'{SHOTS}/home-done.png')
    pg.reload(); pg.wait_for_selector('#start.done'); ok('progress is there after a reload', pg.evaluate('LH.st().bolts') == 4)
    tap(pg, '#gar'); tap(pg, '[data-t="4"]'); ok('locked truck stays locked', pg.evaluate('LH.st().truck') == 2); tap(pg, '[data-t="0"]'); ok('garage changes the truck', pg.evaluate('LH.st().truck') == 0); tap(pg, '#hm')
    b = pg.locator('#grown').bounding_box(); pg.mouse.click(b['x'] + 20, b['y'] + 20); pg.wait_for_timeout(400); ok('a quick tap does not open the grown-up page', not pg.query_selector('.sheet'))
    pg.mouse.move(b['x'] + 20, b['y'] + 20); pg.mouse.down(); pg.wait_for_selector('.sheet'); pg.mouse.up(); ok('press and hold does', True)
    pg.select_option('[data-lv="blend"]', '3'); ok('a grown-up can set a level', pg.evaluate("LH.game('blend').lv") == 3); pg.click('[data-l="s"]'); 
    with pg.expect_response(lambda r: 's_s_2' in r.url, timeout=8000): pg.click('[data-n="2"]')
    ok('picking another recording changes the sound', pg.evaluate("LH.db.soundPick.s") == 2)
    pg.evaluate("LH.G.trace.make=()=>({type:'trace',ch:'c'});LH.game('trace').lv=5;LH.ui.play('trace',false)"); pg.wait_for_timeout(300)
    xy = pg.evaluate("(()=>{const s=LH.G.trace.state,m=s.svg.getScreenCTM();return s.paths[0].pts.map(z=>{const q=new DOMPoint(z[0],z[1]).matrixTransform(m);return [q.x,q.y]})})()")
    drag(pg, xy[:len(xy) // 2]); part = pg.evaluate('LH.G.trace.state.at()'); drag(pg, xy); ok('a letter can be restarted after lifting the finger halfway', part[1] > 5 and pg.evaluate('LH._api.over'), part)
    pg.goto(BASE); pg.wait_for_selector('[data-little]'); ok('both players show on the main page', pg.locator('[data-p]').count() == 1); pg.click('[data-p]'); pg.wait_for_selector('.quest'); big = pg.evaluate('WA.me()'); ok("the big kid's medals and days are untouched", big['nick'] == 'Big' and big['medals'] == 0 and 'little' not in big)
    pg.click('[data-go="pick"]'); pg.click('#grown'); pg.fill('#pin1', '1234'); pg.click('#setpin'); pg.wait_for_selector('text=Preschool'); pg.screenshot(path=f'{SHOTS}/main-grownups.png'); pg.click('text=See progress and levels'); pg.wait_for_selector('#pin'); pg.fill('#pin', '0000'); pg.click('text=Open'); pg.wait_for_timeout(100); ok('wrong PIN is refused', not pg.query_selector('.sheet')); pg.fill('#pin', '1234'); pg.click('text=Open'); pg.wait_for_selector('.sheet'); ok('the PIN opens his report', True); pg.screenshot(path=f'{SHOTS}/report.png', full_page=True)
    slow = page(br, (1024, 768), fast=False); new_kid(slow, 'Real'); slow.evaluate("LH.game('sounds').lv=1;LH.ui.play('sounds',false)"); slow.wait_for_function("LH.said.some(x=>/^as_/.test(x))", timeout=20000); q = slow.evaluate('LH._q'); said = slow.evaluate('LH.said'); i = said.index('smash'); ok('at real speed the prompt plays in order', said[i:i + 4] == ['smash', 's_' + q['answer'], 's_' + q['answer'], 'as_' + q['answer']], said)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--mute-audio', '--autoplay-policy=no-user-gesture-required'])
    for p in PARTS: static() if p == 'static' else ramps(br) if p == 'ramps' else flow(br) if p == 'flow' else quiet(br, p.split(':')[1]) if p[:5] == 'quiet' else games(br, *p.split(':')[1:])
ok('no script errors', not errors, errors[:5]); ok('no missing files', not [m for m in missing if 'favicon' not in m], missing[:5])
print(f'\n{n - len(fails)} of {n} checks passed'); sys.exit(1 if fails else 0)
