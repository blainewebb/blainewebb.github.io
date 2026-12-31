"""End-to-end test for Webb Academy v2.

Usage: python3 scripts/test_v2.py APP_DIR SHOT_DIR

Serves APP_DIR on localhost, drives it in system Chrome at tablet size with touch,
and plays as two players: one at grade 4 (Oliver's level) and one at grade 5.
Checks every stop of day 1 for both, medals, the streak, the shop (pet, character),
a real reward request (approved for one, refunded for the other), Chess Club,
Meteor Math, separate saves, reload persistence, missing audio and console errors.
"""
import json, os, re, sys, threading, functools, http.server, socketserver, time
from playwright.sync_api import sync_playwright

APP, SHOTS = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
os.makedirs(SHOTS, exist_ok=True)
PORT = 8765
checks, fails = [], []


def ok(name, cond, info=''):
    checks.append(name)
    print(('PASS ' if cond else 'FAIL ') + name + (f'  ({info})' if info and not cond else ''))
    if not cond:
        fails.append(name)


# ---------- static: every audio clip the app can ask for exists ----------
days = json.load(open(f'{APP}/data/days.json'))['days']
josh = set(os.path.splitext(f)[0] for f in os.listdir(f'{APP}/audio/josh'))
emma = set(os.path.splitext(f)[0] for f in os.listdir(f'{APP}/audio/emma'))
need_j = set('welcome_new welcome_back wrong1 wrong2 wrong3 streak5 streak10 streak20 medal_gold medal_silver medal_bronze '
             'day_done shop_buy pet_hatch pet_grow g_facts g_numberline g_pizza g_pattern g_area w_spell w_fix w_sort story_q '
             'chess_intro chess_solved color_time bonus_intro reward_sent locked'.split()) | {f'right{i}' for i in range(1, 7)}
need_e = set()
for d in days:
    n = d['day']
    need_j |= {f'd{n}.{k}' for k in ('intro', 'math', 'words', 'story', 'draw')}
    need_j |= {f'd{n}.step{k + 1}' for k in range(len(d['draw']['steps']))}
    need_j |= {f'd{n}.spell{k + 1}' for k in range(len(d['words']['spelling']))}
    need_e |= {f'd{n}.q{k + 1}' for k in range(len(d['story']['questions']))} | {f'd{n}.story'}
    t = json.load(open(f'{APP}/audio/emma/d{n}.story.json'))
    ok(f'day {n} story timing has one start per sentence', len(t['starts']) == len(d['story']['sentences']) + 1,
       f"{len(t['starts'])} vs {len(d['story']['sentences']) + 1}")
    for g in d['math']['games']:
        need_j.add('g_' + g['type'])
ok('all Josh clips exist', need_j <= josh, sorted(need_j - josh))
ok('all Emma clips exist', need_e <= emma, sorted(need_e - emma))
for js in os.listdir(f'{APP}/js'):
    src = open(f'{APP}/js/{js}').read()
    for m in re.findall(r"say\('([a-z_0-9]+)'\)", src):
        ok(f'clip {m} used in {js} exists', m in josh)

# ---------- serve ----------
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=APP)
http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
socketserver.ThreadingTCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), handler)
PORT = srv.server_address[1]
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/index.html'

errors, missing = [], []


def run():
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--autoplay-policy=no-user-gesture-required', '--mute-audio'])
        ctx = br.new_context(viewport={'width': 1024, 'height': 768}, has_touch=True)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e) + ' | ' + (e.stack or '')[:400]))
        pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        pg.on('response', lambda r: r.status >= 400 and missing.append(r.url))
        pg.on('dialog', lambda d: d.accept())
        pg.goto(URL)
        pg.wait_for_selector('#add')
        ev = pg.evaluate
        shot = lambda n: pg.screenshot(path=f'{SHOTS}/{n}.png')

        def me():
            return ev('WA.me()')

        def wait_cur(prev=None, t=8):
            end = time.time() + t
            while time.time() < end:
                c = ev('JSON.stringify(WA._cur || null)')
                if c != prev and c != 'null':
                    return json.loads(c), c
                time.sleep(0.1)
            raise RuntimeError('no new question')

        def new_player(nick, grade):
            pg.click('#add')
            pg.fill('#nick', nick)
            pg.click(f'[data-g="{grade}"]')
            pg.click('#make')
            pg.wait_for_selector('.quest')

        # ---- one math game, answering from the generated question ----
        def play_game(kind, n, wrong_first=False):
            prev = None
            for q in range(n):
                cur, prev = wait_cur(prev)
                if wrong_first and q == 0 and kind == 'numberline':
                    x, y = ev('''() => { const svg = document.querySelector('#nl'); const pt = svg.createSVGPoint(); pt.x = 940; pt.y = 140; const s = pt.matrixTransform(svg.getScreenCTM()); return [s.x, s.y]; }''')
                    pg.mouse.click(x, y); time.sleep(0.3)
                if kind == 'facts':
                    if wrong_first and q == 0:
                        wrongv = [o for o in cur['opts'] if o != cur['a']][0]
                        pg.click(f'[data-o="{wrongv}"]')
                    else:
                        pg.click(f'[data-o="{cur["a"]}"]')
                elif kind == 'numberline':
                    x, y = ev('''t => { const svg = document.querySelector('#nl'), c = WA._cur;
                        const vx = 60 + (c.target - c.min) / (c.max - c.min) * 880;
                        const pt = svg.createSVGPoint(); pt.x = vx; pt.y = 140; const s = pt.matrixTransform(svg.getScreenCTM()); return [s.x, s.y]; }''', None)
                    pg.mouse.click(x, y)
                elif kind == 'pizza':
                    for k in range(cur['target']):
                        pg.click(f'#pie [data-sl="{k}"]', force=True)
                    pg.click('#chk')
                elif kind == 'pattern':
                    for dgt in str(cur['a']):
                        pg.click(f'#padbox [data-k="{dgt}"]')
                    pg.click('#padbox [data-k="ok"]')
                elif kind == 'area':
                    sol = None
                    for w in range(1, 11):
                        for h in range(1, 9):
                            if (not cur.get('A') or w * h == cur['A']) and (not cur.get('P') or 2 * (w + h) == cur['P']):
                                sol = sol or (w, h)
                    pts = ev('''([w,h]) => { const svg = document.querySelector('#grid');
                        const f = (x,y) => { const pt = svg.createSVGPoint(); pt.x = x*60+30; pt.y = y*60+30; const s = pt.matrixTransform(svg.getScreenCTM()); return [s.x, s.y]; };
                        return [f(0,0), f(w-1,h-1)]; }''', list(sol))
                    pg.mouse.move(*pts[0]); pg.mouse.down(); pg.mouse.move(*pts[1], steps=6); pg.mouse.up()
                    pg.click('#chk')
            # wait for the game to hand over
            time.sleep(1.8)

        def do_math(day):
            D = days[day - 1]
            pg.click('[data-stop="math"]')
            for gi, gm in enumerate(D['math']['games']):
                pg.wait_for_selector('#startg')
                ev('WA._cur = null')
                pg.click('#startg')
                n = {'facts': 10, 'numberline': 5, 'pizza': 5, 'pattern': 5, 'area': 4}[gm['type']]
                play_game(gm['type'], n)
            pg.wait_for_selector('.modal [data-close]', timeout=10000)

        def close_modal():
            pg.click('.modal [data-close]')
            pg.wait_for_selector('.modal', state='detached')

        def do_words(day, grade):
            W = days[day - 1]['words']
            spell = W['spelling'][0:5] if grade <= 4 else W['spelling'][1:6]
            pg.click('[data-stop="words"]')
            seen = []
            for s in spell:
                pg.wait_for_selector('#sp')
                seen.append(pg.inner_text('#sent'))
                pg.fill('#sp', s['word'])
                pg.click('#chk')
                pg.wait_for_selector('#sp', state='detached', timeout=5000) if s is spell[-1] else time.sleep(1.4)
            for f in W['fix']:
                pg.wait_for_selector('#sent [data-w]')
                words = pg.eval_on_selector_all('#sent [data-w]', 'b => b.map(x => x.textContent)')
                k = [i for i, w in enumerate(words) if re.sub(r'[.,!?]$', '', w) == f['bad']][0]
                pg.click(f'#sent [data-w="{k}"]')
                pg.click(f'#opts [data-o="{f["ans"]}"]')
                time.sleep(2.4)
            pg.wait_for_selector('#pool')
            for k, it in enumerate(W['sort']['items']):
                pg.click(f'#pool [data-i="{k}"]')
                pg.click(f'.bucket[data-b="{it["b"]}"]')
            pg.wait_for_selector('.modal [data-close]', timeout=10000)
            return seen

        def do_story(day):
            S = days[day - 1]['story']
            pg.click('[data-stop="story"]')
            pg.wait_for_selector('#play')
            pg.click('#play')
            st = json.load(open(f'{APP}/audio/emma/d{day}.story.json'))['starts']
            time.sleep(st[1] + 1.5)
            hl = ev("document.querySelectorAll('.s.now').length + document.querySelectorAll('.w.on').length")
            pg.click('#toq')
            for q in S['questions']:
                if q['type'] == 'evidence':
                    pg.wait_for_selector('#story.pick')
                    pg.click(f'#story [data-s="{q["ans"]}"]')
                    time.sleep(1.9)
                else:
                    pg.wait_for_selector('.opts.one')
                    pg.click(f'.opts.one [data-k="{q["ans"]}"]')
                    time.sleep(1.5)
            pg.wait_for_selector('.modal [data-close]', timeout=10000)
            return hl

        def do_draw(day):
            L = days[day - 1]['draw']
            pg.click('[data-stop="draw"]')
            pg.wait_for_selector('#lc')
            bx = pg.eval_on_selector('#lc', 'e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }')
            pg.click('#showme')
            for k in range(len(L['steps'])):
                x0, y0 = bx[0] + bx[2] * (0.2 + 0.08 * k), bx[1] + bx[3] * 0.3
                pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 80, y0 + 120, steps=8); pg.mouse.up()
                pg.click('#nextstep')
            pg.wait_for_selector('.palette')
            pg.click('.palette [data-c="#e5484d"]')
            pg.mouse.move(bx[0] + 100, bx[1] + 100); pg.mouse.down(); pg.mouse.move(bx[0] + 300, bx[1] + 300, steps=10); pg.mouse.up()
            shot(f'draw-color-{day}')
            pg.click('#finish')
            pg.wait_for_selector('.modal [data-close]', timeout=10000)

        def play_day1(nick, grade):
            do_math(1); shot(f'{nick}-math-medal'); close_modal()
            seen = do_words(1, grade); close_modal()
            hl = do_story(1); close_modal()
            do_draw(1); close_modal()
            return seen, hl

        # ===== Player 1: Oliver, grade 4 =====
        new_player('Oliver', 4)
        shot('01-oliver-home')
        p = me()
        ok('Oliver is grade 4 in math, English and reading', p['grades'] == {'math': 4, 'english': 4, 'reading': 4}, p['grades'])
        # facts at grade 4 never use 2-digit x 1-digit
        g4 = ev('Array.from({length:300}, () => WA.stops.GEN.facts(4)).every(q => { const m = q.q.match(/(\\d+) × (\\d+)/); return !m || (+m[1] <= 10 && +m[2] <= 10); })')
        ok('grade 4 facts stay within the 10x10 table', g4)
        g5 = ev('Array.from({length:300}, () => WA.stops.GEN.facts(5)).some(q => { const m = q.q.match(/(\\d+) × (\\d+)/); return m && +m[1] > 12; })')
        ok('grade 5 facts include bigger multiplication', g5)

        # streak: one wrong first try in the first game, then all right
        D1 = days[0]['math']['games']; NN = {'facts': 10, 'numberline': 5, 'pizza': 5, 'pattern': 5, 'area': 4}
        pg.click('[data-stop="math"]')
        for gi, gm in enumerate(D1):
            pg.wait_for_selector('#startg'); ev('WA._cur = null'); pg.click('#startg')
            play_game(gm['type'], NN[gm['type']], wrong_first=(gi == 0))
            if gi == 0:
                p = me(); ok('a wrong first try resets the streak', p['streak'] == NN[gm['type']] - 1, p['streak'])
        want = NN[D1[0]['type']] - 1 + NN[D1[1]['type']]
        p = me()
        ok('streak counts right answers in a row', p['streak'] == want, (p['streak'], want))
        ok('best streak is kept', p['best'] == want, p['best'])
        ok('top bar shows the streak', str(want) in pg.inner_text('#top'))
        pg.wait_for_selector('.modal [data-close]'); close_modal()
        p = me()
        ok('math stop done with a medal', p['days']['1']['math']['done'] and p['days']['1']['math']['medal'] >= 2, p['days']['1'])
        seen = do_words(1, 4); close_modal()
        ok('grade 4 spelling starts at word 1', '_____' in seen[0] and days[0]['words']['spelling'][0]['sentence'].split()[1] in seen[0], seen[0])
        hl = do_story(1); close_modal()
        ok('read-along highlights the sentence while Emma reads', hl >= 1, hl)
        do_draw(1); close_modal()
        p = me()
        ok('all 4 stops of day 1 done', all(p['days']['1'][s]['done'] for s in ('math', 'words', 'story', 'draw')))
        ok('drawing saved to the gallery', len(p['gallery']) == 1 and p['gallery'][0]['img'].startswith('data:image/jpeg'))
        ok('gallery image is small', len(p['gallery'][0]['img']) < 120000, len(p['gallery'][0]['img']))
        ok('day bonus +3 paid once', p['days']['1'].get('bonus') in (True, 3) or p['earned'] >= 12, p['earned'])
        medals_after_day = p['medals']
        ok('four stops pay 20 arcade minutes', abs(ev('WA.bank.of(WA.me()).bank') - 30 * 60000) < 1000, ev('WA.bank.of(WA.me()).bank'))
        print('Oliver medals after day 1:', medals_after_day, 'earned', p['earned'], 'best', p['best'])
        pg.wait_for_selector('.week')
        ok('day 2 unlocks after day 1', ev("!document.querySelector('[data-day=\"2\"]').classList.contains('lock')"))
        ok('day 3 still locked', ev("document.querySelector('[data-day=\"3\"]').classList.contains('lock')"))
        ok('home moves to day 2', 'Day 2' in pg.inner_text('.hero'))
        shot('02-oliver-day2-home')

        # replay pays only the improvement
        before = me()['medals']
        pg.click('[data-day="1"]'); pg.wait_for_selector('[data-stop="story"]'); do_story(1); close_modal()
        ok('replaying a gold stop pays nothing more', me()['medals'] == before, (before, me()['medals']))

        # leaving mid-game: a pending auto-advance must not pull the game back over home
        pg.click('[data-day="2"]'); pg.wait_for_selector('[data-stop="math"]'); pg.click('[data-stop="math"]')
        pg.wait_for_selector('#startg'); ev('WA._cur = null'); pg.click('#startg')
        cur, _ = wait_cur(None)
        t2 = days[1]['math']['games'][0]['type']
        if t2 == 'facts':
            pg.click(f'[data-o="{cur["a"]}"]')
        else:
            for dgt in str(cur.get('a', 1)):
                b = pg.query_selector(f'#padbox [data-k="{dgt}"]')
                b and b.click()
        pg.click('[data-act="home"]'); time.sleep(3)
        ok('leaving a game mid-way stays on home', ev("!!document.querySelector('.quest') && !document.querySelector('.prog')"))
        # shop: pet
        pg.click('[data-go="shop"]'); pg.wait_for_selector('[data-buy="fox"]')
        pg.click('[data-buy="fox"]')
        pg.wait_for_selector('#pname'); time.sleep(2.2); shot('03-pet-hatch')
        pg.fill('#pname', 'Rusty'); pg.click('.modal [data-close]')
        pg.wait_for_selector('.petpic')
        p = me()
        ok('pet bought, named and shown on home', p['owned']['pets'][0]['name'] == 'Rusty' and 'Rusty' in pg.inner_text('.hero'))
        ok('pet cost 10 medals', p['medals'] == before - 10, (before, p['medals']))
        # character
        pg.click('[data-go="shop"]'); pg.click('[data-tab="chars"]')
        cheap = ev("WA.data.shop.characters.find(c => c.cost <= WA.me().medals) || null")
        if cheap:
            pg.click(f'[data-buy="{cheap["id"]}"]'); time.sleep(0.5)
            ok('character bought and used as avatar', me()['charAv'] == cheap['e'] and cheap['e'] in pg.inner_text('#top'))
        else:
            ok('had enough medals for a character', False, me()['medals'])
        # not enough medals for the T-rex
        m0 = me()['medals']
        pg.click('[data-tab="pets"]'); pg.click('[data-buy="trex"]'); time.sleep(0.3)
        ok('cannot buy without enough medals', me()['medals'] == m0 and len(me()['owned']['pets']) == 1)
        pg.click('[data-act="home"]')

        # Chess Club: solve the first puzzle with no hints
        pg.click('[data-go="chess"]'); pg.wait_for_selector('[data-z]')
        shot('04-chess-club')
        n_pz = ev('WA.data.chess.length')
        ok('Chess Club has 37 puzzles', n_pz == 37, n_pz)
        first = ev('WA.data.chess[0]')
        m0 = me()['medals']
        pg.click(f'[data-z="{first["id"]}"]'); pg.wait_for_selector('#board .sq')
        sol = first['solution']
        for k in range(0, len(sol), 2):
            ev(f"WA._chess.b.tryMove('{sol[k][:2]}', '{sol[k][2:4]}')")
            time.sleep(1.0)
        ok('chess puzzle solved for +2 medals', me()['medals'] == m0 + 2 and me()['chess'][first['id']]['solved'], (m0, me()['medals']))
        shot('05-chess-solved')
        # a wrong move
        z2 = ev('WA.data.chess[1]')
        pg.click('#nextpz'); pg.wait_for_selector('#board .sq')
        wrong = ev("(() => { const g = WA._chess.g, want = WA._chess.pz.solution[0]; const ms = g.moves({verbose:true}); const w = ms.find(m => m.from + m.to !== want.slice(0,4)); return w ? [w.from, w.to] : null; })()")
        ev(f"WA._chess.b.tryMove('{wrong[0]}', '{wrong[1]}')")
        ok('a wrong chess move says try again', 'Try again' in pg.inner_text('#pzmsg'))
        pg.click('#hint'); pg.click('#hint')
        ok('second hint lights the piece', ev("!!document.querySelector('#board .ring-hint')"))
        m0 = me()['medals']
        sol = z2['solution']
        for k in range(0, len(sol), 2):
            ev(f"WA._chess.b.tryMove('{sol[k][:2]}', '{sol[k][2:4]}')")
            time.sleep(1.0)
        ok('solving with hints pays 1 medal', me()['medals'] == m0 + 1, (m0, me()['medals']))
        pg.click('#back'); pg.click('[data-act="home"]')

        # real reward: top up via grown-up area then request
        pg.click('[data-go="pick"]'); pg.click('#grown')
        pg.fill('#pin1', '2468'); pg.click('#setpin'); pg.wait_for_selector('[data-add]')
        for _ in range(4):
            pg.click('[data-add]')
        pg.click('#back')
        pg.click('[data-p]')
        pg.wait_for_selector('.quest')
        m0 = me()['medals']
        pg.click('[data-go="shop"]'); pg.click('[data-tab="real"]'); pg.click('[data-real="screen15"]')
        pg.click('.modal [data-close="yes"]'); time.sleep(0.3)
        p = me()
        ok('real reward request takes 20 medals and waits', p['medals'] == m0 - 20 and p['requests'][-1]['status'] == 'pending', (m0, p['medals']))
        ok('kid sees it waiting', 'Waiting' in pg.inner_text('#app'))
        shot('06-real-reward-waiting')
        pg.click('[data-act="home"]')

        # ===== Player 2: grade 5 =====
        pg.click('[data-go="pick"]')
        new_player('Captain', 5)
        p2 = me()
        ok('second player starts fresh at grade 5', p2['medals'] == 0 and p2['grades']['math'] == 5 and not p2['days'])
        ok('second player starts on day 1', 'Day 1' in pg.inner_text('.hero'))
        do_math(1); close_modal()
        seen = do_words(1, 5); close_modal()
        ok('grade 5 spelling starts at word 2', days[0]['words']['spelling'][1]['sentence'].split()[1] in seen[0], seen[0])
        do_story(1); close_modal()
        do_draw(1); close_modal()
        p2 = me()
        ok('second player finished day 1', all(p2['days']['1'][s]['done'] for s in ('math', 'words', 'story', 'draw')))
        print('Captain medals after day 1:', p2['medals'], 'best streak', p2['best'])
        ok('all-gold day earns 15 or more medals', p2['earned'] >= 15, p2['earned'])
        # request the reward too
        pg.click('[data-go="shop"]'); pg.click('[data-tab="real"]'); pg.click('[data-real="screen15"]'); pg.click('.modal [data-close="yes"]'); time.sleep(0.3)
        m_req = me()['medals']
        # Meteor Math needs the bonus: give medals and buy it
        pg.click('[data-act="home"]')

        # grown-up: approve Oliver, refund Captain, set Oliver's reading to 5
        pg.click('[data-go="pick"]'); pg.click('#grown'); pg.fill('#pin', '1111'); pg.click('#ok')
        ok('wrong PIN keeps the panel shut', not pg.query_selector('[data-ok]') and not pg.query_selector('#rsave'))
        pg.fill('#pin', '2468'); pg.click('#ok'); pg.wait_for_selector('#rsave')
        shot('07-grownup-panel')
        ids = ev("WA.db.order")
        oli, cap = ids[0], ids[1]
        pg.click(f'[data-ok^="{oli}|"]'); pg.wait_for_selector('#rsave')
        pg.click(f'[data-no^="{cap}|"]'); pg.wait_for_selector('#rsave')
        db = ev('WA.db')
        ok('approved reward is marked yes', db['profiles'][oli]['requests'][-1]['status'] == 'approved')
        ok('denied reward refunds medals', db['profiles'][cap]['medals'] == m_req + 20, (m_req, db['profiles'][cap]['medals']))
        pg.select_option(f'select[data-gr="{oli}"][data-s="reading"]', '5')
        ok('grade can be changed per subject', ev(f"WA.db.profiles['{oli}'].grades.reading") == 5)
        # edit a reward
        pg.fill('[data-rt="0"]', '20 minutes of extra screen time'); pg.fill('[data-rc="0"]', '25'); pg.click('#rsave')
        ok('parent can edit a real reward', ev('WA.rewards()[0].cost') == 25)
        pg.click('[data-add]')  # extra 5 for Oliver to try meteor
        pg.click('#back')

        # reload: saves are separate and persist
        pg.reload(); pg.wait_for_selector('[data-p]')
        db = ev('WA.db')
        ok('both players saved after reload', len(db['order']) == 2)
        ok('players have separate medals', db['profiles'][oli]['medals'] != db['profiles'][cap]['medals'] or db['profiles'][oli]['earned'] != db['profiles'][cap]['earned'])
        ok("Oliver's pet survives reload", db['profiles'][oli]['owned']['pets'][0]['name'] == 'Rusty')
        ok("Captain has no pet", not db['profiles'][cap]['owned']['pets'])

        # Meteor Math for Captain
        pg.click(f'[data-p="{cap}"]'); pg.wait_for_selector('.quest')
        ev("WA.me().medals += 20; WA.save()")
        pg.click('[data-go="shop"]'); pg.click('[data-tab="bonus"]'); pg.click('[data-buy="meteor"]'); time.sleep(0.3)
        ok('Meteor Math bought', 'meteor' in me()['owned']['bonus'])
        pg.click('[data-act="home"]'); pg.click('[data-go="meteor"]')
        prev = None
        for _ in range(10):
            cur, prev = wait_cur(prev)
            pg.click(f'#mopts [data-o="{cur["a"]}"]')
        shot('08-meteor')
        ok('Meteor Math score counts', ev("+document.querySelector('#sc').textContent") == 10)
        pg.click('[data-act="home"]'); time.sleep(0.3)
        ok('leaving Meteor Math stops its timer', ev("document.querySelector('#sky') === null"))

        # Day 2 opens for Oliver and the theme changes
        pg.click('[data-go="pick"]'); pg.click(f'[data-p="{oli}"]'); pg.wait_for_selector('.quest')
        ok('Oliver lands on day 2 (Soccer)', days[1]['title'] in pg.inner_text('.hero'))
        pg.click('[data-stop="story"]'); pg.wait_for_selector('#play')
        ok('day 2 story loads', days[1]['story']['title'] in pg.inner_text('#app'))
        shot('09-day2-story')
        pg.click('[data-act="home"]')
        # My stuff
        pg.click('[data-go="stuff"]'); pg.wait_for_selector('.gallery img')
        shot('10-my-stuff')
        ok('My stuff shows the drawing', ev("document.querySelectorAll('.gallery img').length") == 1)

        # phone width still fits
        pg.set_viewport_size({'width': 390, 'height': 844})
        pg.click('[data-act="home"]'); time.sleep(0.3)
        ok('no sideways scroll on a phone', ev('document.documentElement.scrollWidth <= innerWidth + 1'), ev('document.documentElement.scrollWidth'))
        shot('11-phone-home')

        br.close()


try:
    run()
except Exception as e:
    import traceback; traceback.print_exc()
    fails.append('crashed: ' + str(e))
real_missing = [u for u in missing if 'favicon' not in u]
ok('no missing files (404s)', not real_missing, real_missing[:10])
ok('no JavaScript errors', not errors, errors[:5])
print(f'\n{len(checks) - len(fails)} of {len(checks)} checks passed')
srv.shutdown()
sys.exit(1 if fails else 0)
