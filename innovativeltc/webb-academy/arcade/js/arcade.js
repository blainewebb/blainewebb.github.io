// Webb Academy arcade: Cocoa Camp Defense (multiplication tower defense), fact practice, prize critters.
// All state lives in profile.arcade, so the parent backup carries it too. Minutes come from ../js/bank.js.
(function () {
  const WA = window.WA, B = WA.bank, CRATE = 20;

  // ---------- questions ----------
  const LEVELS = [
    { name: 'Base camp', what: '2s, 3s, 4s, 5s and 10s', gems: 3 },
    { name: 'The ridge', what: 'facts to 10 × 10, plus division', gems: 4 },
    { name: 'The summit', what: 'facts to 12 × 12, missing numbers, and problems like 14 × 6', gems: 5 }
  ];
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  function fresh(level) {
    if (level === 0) { const a = [2, 3, 4, 5, 10][ri(0, 4)], b = ri(2, 10); return Math.random() < .5 ? `m:${a}:${b}` : `m:${b}:${a}`; }
    if (level === 1) { const a = ri(2, 10), b = ri(3, 10); return Math.random() < .3 ? `d:${a * b}:${b}` : `m:${a}:${b}`; }
    const r = Math.random();
    if (r < .3) return `m:${ri(13, 25)}:${ri(3, 9)}`;
    const a = ri(3, 12), b = ri(3, 12);
    return r < .5 ? `d:${a * b}:${b}` : r < .7 ? `f:${a}:${a * b}` : `m:${a}:${b}`;
  }
  function fits(key, level) { // is a missed fact right for this level?
    const [k, x, y] = key.split(':'), a = +x, b = +y;
    if (level === 0) return k === 'm' && a <= 10 && b <= 10 && [2, 3, 4, 5, 10].some(n => n === a || n === b);
    if (level === 1) return k !== 'f' && (k === 'd' ? b <= 10 && a / b <= 10 : a <= 10 && b <= 10);
    return true;
  }
  function make(key) {
    const [k, x, y] = key.split(':'), a = +x, b = +y;
    if (k === 'm') return { key, text: `${a} × ${b} = ?`, ans: a * b, full: `${a} × ${b} = ${a * b}`, help: splitHelp(a, b) };
    if (k === 'd') return { key, text: `${a} ÷ ${b} = ?`, ans: a / b, full: `${a} ÷ ${b} = ${a / b}`, help: `Think: ${b} times what makes ${a}? ${b} × ${a / b} = ${a}.` };
    return { key, text: `${a} × ? = ${b}`, ans: b / a, full: `${a} × ${b / a} = ${b}`, help: `Turn it around: ${b} ÷ ${a} = ${b / a}.` };
  }
  function splitHelp(a, b) {
    if (a === 10 || b === 10) { const o = a === 10 ? b : a; return `${o} tens is ${o * 10}.`; }
    if (b > a && a <= 5) [a, b] = [b, a];
    const base = a > 20 ? 20 : a > 10 ? 10 : a > 5 ? 5 : a > 2 ? 2 : 1, rest = a - base;
    if (!rest || base === 1) return `Double ${b} is ${2 * b}.`;
    return `Break it up: ${base} × ${b} = ${base * b}, and ${rest} × ${b} = ${rest * b}. Together, ${base * b} + ${rest * b} = ${a * b}.`;
  }
  class Quiz {
    constructor(arc) { this.arc = arc; this.again = []; this.n = 0; this.last = ''; this.next(); }
    next() {
      this.n++; this.miss = 0;
      const lv = this.arc.level; let key = null;
      const due = this.again.findIndex(q => q.at <= this.n);
      if (due >= 0) key = this.again.splice(due, 1)[0].key;
      else if (Math.random() < .3) {
        const weak = Object.keys(this.arc.facts).filter(k => this.arc.facts[k][1] > 0 && this.arc.facts[k][0] < this.arc.facts[k][1] * 2 + 1 && fits(k, lv) && k !== this.last);
        if (weak.length) key = weak[ri(0, weak.length - 1)];
      }
      if (!key) do key = fresh(lv); while (key === this.last);
      this.last = key; this.q = make(key); return this.q;
    }
    answer(v) { // 'right' | 'retry' | 'show'
      const f = this.arc.facts[this.q.key] = this.arc.facts[this.q.key] || [0, 0];
      if (v === this.q.ans) { if (!this.miss) { f[0]++; this.arc.right++; } return 'right'; }
      if (!this.miss) { f[1]++; this.arc.wrong++; }
      if (++this.miss < 2) return 'retry';
      this.again.push({ key: this.q.key, at: this.n + 4 }); return 'show';
    }
  }

  // ---------- tower defense engine (no DOM in here, so it can be tested on its own) ----------
  const PATH = [[-30, 90], [330, 90], [330, 230], [120, 230], [120, 400], [520, 400], [520, 150], [720, 150], [720, 380], [835, 380]];
  const PADS = [[225, 160], [425, 165], [225, 315], [420, 310], [620, 250], [620, 445], [800, 275], [48, 165], [620, 80]];
  const SEG = []; let LEN = 0;
  for (let i = 1; i < PATH.length; i++) { const [x1, y1] = PATH[i - 1], [x2, y2] = PATH[i], l = Math.hypot(x2 - x1, y2 - y1); SEG.push({ x1, y1, x2, y2, l, s: LEN }); LEN += l; }
  const at = d => { const s = SEG.find(q => d <= q.s + q.l) || SEG[SEG.length - 1], t = Math.min(1, (d - s.s) / s.l); return [s.x1 + (s.x2 - s.x1) * t, s.y1 + (s.y2 - s.y1) * t]; };
  const TOWERS = {
    sling: { name: 'Snowball slinger', about: 'Fast shots, one at a time', cost: 30, range: 140, rate: .65, dmg: [10, 19, 32] },
    lamp: { name: 'Warm lantern', about: 'Melts and slows everything close by', cost: 40, range: 112, dps: [6, 12, 21], slow: [.6, .5, .4] },
    cata: { name: 'Snow catapult', about: 'Slow, but splashes a whole group', cost: 50, range: 175, rate: 1.9, dmg: [24, 44, 74], splash: 62 }
  };
  const UP = [30, 50];
  const FOES = { mite: { hp: 24, v: 76, r: 13, hurt: 1 }, puff: { hp: 62, v: 50, r: 18, hurt: 1 }, hog: { hp: 190, v: 36, r: 24, hurt: 2 }, boss: { hp: 1050, v: 25, r: 38, hurt: 5 } };
  const WAVES = [
    [['mite', 6, 1]], [['mite', 10, .8]], [['puff', 6, 1.2], ['mite', 6, .6]], [['mite', 18, .45]], [['puff', 6, 1], ['hog', 3, 2]],
    [['hog', 4, 1.8], ['mite', 14, .4]], [['puff', 16, .7]], [['hog', 8, 1.5]], [['puff', 14, .6], ['hog', 6, 1.4]], [['mite', 14, .4], ['hog', 5, 1.3], ['boss', 1, 1]]
  ];
  class Sim {
    constructor(run) {
      Object.assign(this, { wave: 0, hearts: 10, coins: 30, charges: 0 }, run);
      this.towers = (run && run.towers || []).map(t => ({ ...t, cd: 0, aim: 0 }));
      this.foes = []; this.shots = []; this.fx = []; this.queue = []; this.on = false; this.t = 0;
    }
    save() { return { wave: this.wave, hearts: this.hearts, coins: this.coins, charges: this.charges, towers: this.towers.map(({ p, k, l }) => ({ p, k, l })) }; }
    towerAt(p) { return this.towers.find(t => t.p === p); }
    build(p, k) { const c = TOWERS[k].cost; if (this.coins < c || this.towerAt(p)) return false; this.coins -= c; this.towers.push({ p, k, l: 0, cd: 0, aim: 0 }); return true; }
    upgrade(p) { const t = this.towerAt(p); if (!t || t.l > 1 || this.coins < UP[t.l]) return false; this.coins -= UP[t.l]; t.l++; return true; }
    sell(p) { const t = this.towerAt(p); if (!t) return; this.coins += Math.round((TOWERS[t.k].cost + (t.l > 0 ? UP[0] : 0) + (t.l > 1 ? UP[1] : 0)) * .7); this.towers = this.towers.filter(x => x !== t); }
    start() { if (this.on || this.wave >= WAVES.length) return; this.on = true; let at = .3; for (const [k, n, gap] of WAVES[this.wave]) { for (let i = 0; i < n; i++) { this.queue.push({ k, at: this.t + at }); at += gap; } at += 1; } }
    hit(f, d) { f.hp -= d; f.flash = .1; if (f.hp <= 0 && !f.dead) { f.dead = true; const [x, y] = at(f.d); this.fx.push({ k: 'poof', x, y, r: FOES[f.k].r, t: 0, life: .5 }); } }
    avalanche() { if (!this.charges || !this.foes.length) return false; this.charges--; this.foes.forEach(f => { this.hit(f, 55); f.freeze = 2.2; }); this.foes = this.foes.filter(f => !f.dead); this.fx.push({ k: 'slide', t: 0, life: .9 }); return true; }
    step(dt) { // returns 'clear' | 'lost' | null
      this.t += dt;
      this.fx = this.fx.filter(f => (f.t += dt) < f.life);
      if (!this.on) return null;
      while (this.queue.length && this.queue[0].at <= this.t) { const q = this.queue.shift(), hp = Math.round(FOES[q.k].hp * (1 + this.wave * .28)); this.foes.push({ k: q.k, d: 0, hp, max: hp, w: Math.random() * 6 }); }
      for (const f of this.foes) { f.slow = 1; f.flash = Math.max(0, (f.flash || 0) - dt); [f.x, f.y] = at(f.d); }
      for (const t of this.towers) {
        const T = TOWERS[t.k], [x, y] = PADS[t.p], R = T.range + t.l * 12;
        const near = this.foes.filter(f => !f.dead && Math.hypot(f.x - x, f.y - y) < R);
        if (t.k === 'lamp') { near.forEach(f => { f.slow = Math.min(f.slow, f.k === 'boss' ? .75 : T.slow[t.l]); f.hp -= T.dps[t.l] * dt; if (f.hp <= 0) this.hit(f, 0); }); continue; }
        t.cd -= dt; if (t.cd > 0 || !near.length) continue;
        const f = near.reduce((a, b) => b.d > a.d ? b : a);
        t.cd = T.rate; t.aim = Math.atan2(f.y - y, f.x - x);
        this.shots.push({ k: t.k, x, y, sx: x, sy: y, f, tx: f.x, ty: f.y, t: 0, life: t.k === 'cata' ? .55 : Math.hypot(f.x - x, f.y - y) / 520, dmg: T.dmg[t.l], splash: T.splash });
      }
      for (const s of this.shots) {
        s.t += dt; if (!s.f.dead) { s.tx = s.f.x; s.ty = s.f.y; }
        const q = Math.min(1, s.t / s.life); s.x = s.sx + (s.tx - s.sx) * q; s.y = s.sy + (s.ty - s.sy) * q - (s.k === 'cata' ? Math.sin(q * Math.PI) * 70 : 0);
        if (q >= 1) {
          s.done = true;
          if (s.splash) { this.fx.push({ k: 'splash', x: s.tx, y: s.ty, r: s.splash, t: 0, life: .4 }); this.foes.forEach(f => { if (!f.dead && Math.hypot(f.x - s.tx, f.y - s.ty) < s.splash) this.hit(f, s.dmg); }); }
          else if (!s.f.dead) this.hit(s.f, s.dmg);
        }
      }
      this.shots = this.shots.filter(s => !s.done);
      for (const f of this.foes) {
        if (f.freeze > 0) { f.freeze -= dt; continue; }
        f.d += FOES[f.k].v * f.slow * dt;
        if (f.d >= LEN && !f.dead) { f.dead = true; this.hearts = Math.max(0, this.hearts - FOES[f.k].hurt); this.fx.push({ k: 'ouch', t: 0, life: .5 }); }
      }
      this.foes = this.foes.filter(f => !f.dead);
      if (this.hearts <= 0) { this.on = false; this.queue = []; this.foes = []; this.shots = []; return 'lost'; }
      if (!this.queue.length && !this.foes.length) { this.on = false; this.shots = []; this.wave++; return 'clear'; }
      return null;
    }
  }

  // ---------- prize critters: Alaska animals, original drawings ----------
  const RAR = { common: ['Common', '#5d7f8f', 55], uncommon: ['Uncommon', '#1d7f62', 28], rare: ['Rare', '#2a6fdb', 13], legend: ['Legendary', '#d9820b', 4] };
  const CRITTERS = [
    ['hare', 'Skitter', 'Snowshoe hare', 'common', { c: '#e9eef1', m: '#fff', ear: 'long', in: '#f3b7b7' }, 'Its coat turns from brown to white for winter.'],
    ['marmot', 'Biscuit', 'Hoary marmot', 'common', { c: '#9a8f86', m: '#e8ddd0', ear: 'small', teeth: 1 }, 'It whistles loudly to warn other marmots of danger.'],
    ['chick', 'Pip', 'Black-capped chickadee', 'common', { c: '#d9d3c7', m: '#fff', ear: 'none', beak: '#2b2b30', cap: '#23262e' }, 'It hides seeds and can remember where it put them weeks later.'],
    ['squirrel', 'Acorn Annie', 'Red squirrel', 'common', { c: '#b8552b', m: '#f6e3d0', ear: 'tuft', teeth: 1 }, 'It stores spruce cones in big piles called middens.'],
    ['fox', 'Ember', 'Red fox', 'common', { c: '#e0662a', m: '#fff', ear: 'point', tip: '#2b2320', cheeks: '#fff' }, 'It listens for mice under the snow, then pounces.'],
    ['beaver', 'Timber', 'Beaver', 'common', { c: '#7a4a2a', m: '#b98556', ear: 'small', teeth: 2 }, 'Its front teeth never stop growing.'],
    ['ptarm', 'Flurry', 'Willow ptarmigan', 'common', { c: '#f4f6f7', m: '#fff', ear: 'none', beak: '#3b3b42', brow: '#d23b32' }, 'It is the state bird of Alaska, and it has feathers on its feet.'],
    ['lemming', 'Button', 'Collared lemming', 'common', { c: '#c9b79d', m: '#f4ead9', ear: 'none', stripe: '#6b543c' }, 'It grows extra-big claws in winter for digging in snow.'],
    ['rotter', 'Slider', 'River otter', 'uncommon', { c: '#6b4a35', m: '#d9c1a5', ear: 'small', whisk: 1 }, 'It slides on its belly across snow and ice.'],
    ['porc', 'Prickles', 'Porcupine', 'uncommon', { c: '#5b4a3f', m: '#8d7767', ear: 'none', quill: '#efe3c8' }, 'It has about 30,000 quills, and it cannot shoot them.'],
    ['lynx', 'Tufts', 'Canada lynx', 'uncommon', { c: '#c3ab8c', m: '#fff', ear: 'tuft', tip: '#2b2320', cheeks: '#efe6d8', whisk: 1 }, 'Its big furry paws work like snowshoes.'],
    ['puffin', 'Captain Beaks', 'Horned puffin', 'uncommon', { c: '#1f242d', m: '#fff', ear: 'none', beak: '#f08a24', face: '#fff' }, 'It can carry a whole row of little fish in its beak.'],
    ['seal', 'Pebble', 'Harbor seal', 'uncommon', { c: '#9fb0ba', m: '#dfe8ec', ear: 'none', spots: '#6b7f8b', whisk: 1 }, 'Every harbor seal has its own pattern of spots.'],
    ['afox', 'Frost', 'Arctic fox', 'uncommon', { c: '#eef4f8', m: '#fff', ear: 'point', in: '#c7d9e4', cheeks: '#dce9f1' }, 'It has fur on the bottoms of its paws.'],
    ['moose', 'Big Morris', 'Moose', 'rare', { c: '#5e4030', m: '#8a6248', ear: 'side', antler: 'moose' }, 'It is the biggest kind of deer in the world.'],
    ['caribou', 'Juniper', 'Caribou', 'rare', { c: '#8a6a52', m: '#eadccb', ear: 'side', antler: 'branch' }, 'Females grow antlers too. No other deer does that.'],
    ['sotter', 'Clam', 'Sea otter', 'rare', { c: '#6a4b3a', m: '#efe2d2', ear: 'small', face: '#d8c3ae', whisk: 1 }, 'It has the thickest fur of any animal.'],
    ['eagle', 'Liberty', 'Bald eagle', 'rare', { c: '#fbfbf8', m: '#fff', ear: 'none', beak: '#f2b21b', brow: '#8b8f94', body: '#4a3222' }, 'Its head feathers turn white when it is about five years old.'],
    ['orca', 'Midnight', 'Orca', 'legend', { c: '#12161d', m: '#fff', ear: 'none', fin: 1, patch: '#fff' }, 'It is the biggest member of the dolphin family.'],
    ['bear', 'Old Kodiak', 'Kodiak bear', 'legend', { c: '#7b4f2c', m: '#c79a6b', ear: 'round', crown: 1 }, 'These giant bears live only on the Kodiak islands of Alaska.']
  ].map(([id, name, kind, rar, a, fact]) => ({ id, name, kind, rar, a, fact }));
  const BG = { common: ['#cfe3ea', '#a9c8d4'], uncommon: ['#c4ecd9', '#86cfb0'], rare: ['#c5dcff', '#86b1f5'], legend: ['#ffe6a8', '#ffb74a'] };
  function critter(c, size = 120, bg = true) {
    const a = c.a, dk = 'rgba(0,0,0,.16)', E = [];
    const both = f => f(1) + f(-1), X = (s, x) => 60 + s * x;
    if (bg) E.push(`<rect width="120" height="120" rx="20" fill="${BG[c.rar][0]}"/><path d="M0 84Q34 62 66 78T120 70V100Q120 120 100 120H20Q0 120 0 100Z" fill="${BG[c.rar][1]}"/>`);
    if (a.quill) E.push(Array.from({ length: 15 }, (_, i) => { const t = Math.PI * (1.02 + i * .0686), q = 52 - (i % 2) * 6; return `<path d="M${60 + Math.cos(t - .07) * 28} ${64 + Math.sin(t - .07) * 28}L${60 + Math.cos(t) * q} ${64 + Math.sin(t) * q}L${60 + Math.cos(t + .07) * 28} ${64 + Math.sin(t + .07) * 28}Z" fill="${a.quill}"/>`; }).join(''));
    E.push(`<path d="M24 120Q26 88 60 88T96 120Z" fill="${a.body || a.c}"/><path d="M24 120Q26 88 60 88T96 120Z" fill="${dk}"/>`);
    if (a.antler === 'moose') E.push(both(s => `<path d="M${X(s, 16)} 40Q${X(s, 24)} 34 ${X(s, 30)} 30Q${X(s, 26)} 10 ${X(s, 36)} 12Q${X(s, 38)} 4 ${X(s, 45)} 12Q${X(s, 52)} 8 ${X(s, 53)} 18Q${X(s, 60)} 22 ${X(s, 53)} 32Q${X(s, 42)} 44 ${X(s, 18)} 46Z" fill="#d8b98a"/>`));
    if (a.antler === 'branch') E.push(both(s => `<path d="M${X(s, 12)} 42Q${X(s, 34)} 30 ${X(s, 28)} 6M${X(s, 27)} 26L${X(s, 42)} 12M${X(s, 22)} 34L${X(s, 40)} 28" fill="none" stroke="#c9a877" stroke-width="5" stroke-linecap="round"/>`));
    if (a.fin) E.push(`<path d="M50 40Q54 12 74 6Q70 24 76 42Z" fill="${a.c}"/>`);
    const tip = a.tip || a.c, inn = a.in || 'rgba(255,255,255,.35)';
    if (a.ear === 'long') E.push(both(s => `<g transform="rotate(${s * 9} ${X(s, 14)} 40)"><ellipse cx="${X(s, 14)}" cy="24" rx="9" ry="23" fill="${a.c}"/><ellipse cx="${X(s, 14)}" cy="26" rx="4.5" ry="16" fill="${inn}"/></g>`));
    if (a.ear === 'round') E.push(both(s => `<circle cx="${X(s, 25)}" cy="36" r="12" fill="${a.c}"/><circle cx="${X(s, 25)}" cy="37" r="6.5" fill="${a.m}"/>`));
    if (a.ear === 'small') E.push(both(s => `<circle cx="${X(s, 27)}" cy="42" r="8" fill="${a.c}"/><circle cx="${X(s, 27)}" cy="42" r="4" fill="${dk}"/>`));
    if (a.ear === 'point' || a.ear === 'tuft') E.push(both(s => `<path d="M${X(s, 9)} 40L${X(s, 27)} 12L${X(s, 34)} 52Z" fill="${a.c}" stroke="${a.c}" stroke-width="4" stroke-linejoin="round"/><path d="M${X(s, 16)} 38L${X(s, 26)} 22L${X(s, 30)} 44Z" fill="${inn}"/><path d="M${X(s, 21)} 21L${X(s, 27)} ${a.ear === 'tuft' ? 1 : 10}L${X(s, 30)} 24Z" fill="${tip}"/>`));
    if (a.ear === 'side') E.push(both(s => `<ellipse cx="${X(s, 36)}" cy="50" rx="13" ry="6.5" transform="rotate(${s * 14} ${X(s, 36)} 50)" fill="${a.c}"/><ellipse cx="${X(s, 36)}" cy="50" rx="8" ry="3" transform="rotate(${s * 14} ${X(s, 36)} 50)" fill="${dk}"/>`));
    E.push(`<circle cx="60" cy="64" r="34" fill="${a.c}"/>`);
    if (a.stripe) E.push(`<path d="M54 30.500Q60 29 66 30.500L63 52H57Z" fill="${a.stripe}"/>`);
    if (a.spots) E.push([[42, 42, 4], [58, 37, 3], [76, 44, 4.5], [33, 62, 3], [88, 62, 3.500], [66, 45, 2.500]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${a.spots}"/>`).join(''));
    if (a.cap) E.push(`<path d="M27.500 54A34 34 0 0 1 92.500 54Q60 62 27.500 54Z" fill="${a.cap}"/><path d="M46 90Q60 80 74 90L70 97H50Z" fill="${a.cap}"/>`);
    if (a.cheeks) E.push(both(s => `<path d="M${X(s, 34)} 62Q${X(s, 30)} 92 60 97Q${X(s, 10)} 74 ${X(s, 34)} 62Z" fill="${a.cheeks}"/>`));
    if (a.face) E.push(both(s => `<ellipse cx="${X(s, 13)}" cy="64" rx="17" ry="21" fill="${a.face}"/>`));
    if (a.patch) E.push(both(s => `<ellipse cx="${X(s, 21)}" cy="50" rx="9" ry="5.500" transform="rotate(${s * 22} ${X(s, 21)} 50)" fill="${a.patch}"/>`) + `<path d="M34 78Q60 96 86 78Q78 98 60 98T34 78Z" fill="#fff"/>`);
    const eye = a.patch ? 61 : 60, big = a.beak ? 14 : 14;
    E.push(both(s => `<circle cx="${X(s, big)}" cy="${eye}" r="6.500" fill="#14181f"${a.c === '#12161d' ? ' stroke="#5d6b7c" stroke-width="1.500"' : ''}/><circle cx="${X(s, big) + 2.200}" cy="${eye - 2.300}" r="2.300" fill="#fff"/>`));
    if (a.brow) E.push(both(s => `<path d="M${X(s, 5)} 52L${X(s, 23)} 48" stroke="${a.brow}" stroke-width="5" stroke-linecap="round"/>`));
    if (a.beak) E.push(c.id === 'puffin' ? `<path d="M48 66Q60 58 72 66Q72 86 60 94Q48 86 48 66Z" fill="${a.beak}"/><path d="M48.500 71Q60 64 71.500 71L71 76Q60 69 49 76Z" fill="#ffd75c"/><path d="M50 79Q60 84 70 79" stroke="#8a3d08" stroke-width="2" fill="none"/>` : c.id === 'eagle' ? `<path d="M50 67Q60 60 70 67Q70 80 62 91Q57 88 58 80Q50 78 50 67Z" fill="${a.beak}"/><path d="M52 76Q60 80 68 76" stroke="#a86f05" stroke-width="2" fill="none"/>` : `<path d="M53 68H67L60 80Z" fill="${a.beak}" stroke="${a.beak}" stroke-width="2" stroke-linejoin="round"/>`);
    else if (!a.patch) {
      const my = a.antler ? 82 : 78, mr = a.antler ? 19 : 15;
      E.push(`<ellipse cx="60" cy="${my}" rx="${mr}" ry="${a.antler ? 15 : 12}" fill="${a.m}"/>`);
      E.push(a.antler ? both(s => `<ellipse cx="${X(s, 7)}" cy="80" rx="2.800" ry="3.600" fill="#2b1c14"/>`) + `<path d="M52 90Q60 94 68 90" stroke="#2b1c14" stroke-width="2.200" fill="none" stroke-linecap="round"/>` : `<ellipse cx="60" cy="72.500" rx="5" ry="3.700" fill="#23191a"/><path d="M60 76V80M53 80Q56.500 84.500 60 80Q63.500 84.500 67 80" stroke="#23191a" stroke-width="2.200" fill="none" stroke-linecap="round"/>`);
      if (a.teeth) E.push(`<rect x="${a.teeth > 1 ? 54.500 : 56}" y="82" width="${a.teeth > 1 ? 11 : 8}" height="${a.teeth > 1 ? 10 : 7}" rx="1.500" fill="#fff" stroke="#c9b9a4"/><path d="M60 82v${a.teeth > 1 ? 10 : 7}" stroke="#c9b9a4"/>`);
      if (a.whisk) E.push(both(s => `<path d="M${X(s, 14)} 77L${X(s, 33)} 73M${X(s, 14)} 81L${X(s, 33)} 83" stroke="rgba(20,20,25,.45)" stroke-width="1.600" stroke-linecap="round"/>`));
    } else E.push(`<path d="M42 78Q60 90 78 78" stroke="#12161d" stroke-width="2.500" fill="none" stroke-linecap="round"/>`);
    if (a.crown) E.push(`<path d="M42 32L40 13L51 22L60 8L69 22L80 13L78 32Q60 26 42 32Z" fill="#ffc93c" stroke="#c98a06" stroke-width="2" stroke-linejoin="round"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120">${E.join('')}</svg>`;
  }
  function openCrate(arc) {
    const left = CRITTERS.filter(c => !arc.got.includes(c.id));
    if (!left.length || arc.gems < CRATE) return null;
    const order = ['common', 'uncommon', 'rare', 'legend'];
    let r = Math.random() * 100, i = 0; while (i < 3 && (r -= RAR[order[i]][2]) >= 0) i++;
    // Never a repeat: if that kind is all collected, take the closest kind that still has one.
    const pick = order.map((k, j) => [k, Math.abs(j - i)]).sort((x, y) => x[1] - y[1]).map(([k]) => left.filter(c => c.rar === k)).find(x => x.length);
    const c = pick[ri(0, pick.length - 1)];
    arc.gems -= CRATE; arc.got.push(c.id); if (!arc.buddy) arc.buddy = c.id;
    return c;
  }

  // ---------- time bank ----------
  let api = null;
  const arcOf = B.of, left = B.left, clock = B.clock;
  const capped = a => a.bank > 0 && left(a) <= 0;
  const capNote = a => capped(a) ? `You've played your ${B.cap()} minutes today. Your saved time will be here tomorrow.` : B.cap() && a.bank > left(a) ? `You can play ${clock(left(a))} more today. The rest stays saved.` : '';
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'arc-toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.remove(), 5000);
  }

  // ---------- views ----------
  const GEM = '<svg class="gem" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2h10l4 6-9 10L1 8z" fill="#2fb4d9"/><path d="M5 2l5 6 5-6zM1 8h9v10z" fill="#8fe3f5"/></svg>';
  const pracText = a => { const n = B.FACTS - a.prac; return `${n} more right ${n === 1 ? 'answer' : 'answers'} earns ${B.PAY.facts} arcade minutes`; };
  const meter = a => `<div class="arc-meter"><div class="arc-bar"><i id="pracbar" style="width:${a.prac / B.FACTS * 100}%"></i></div><span class="small" id="practext">${pracText(a)}</span></div>`;
  const EARN = `<div class="card"><h2>How to earn arcade time</h2><ul class="arc-earn"><li><b>+${B.PAY.stop} min</b> Finish a stop on the quest board</li><li><b>+${B.PAY.lab} min</b> Finish a new Boom Lab lesson</li><li><b>+${B.PAY.trip} min</b> Finish a new trip in Red Cell Express or Planet Hopper</li><li><b>+${B.PAY.chess} min</b> Solve a new chess puzzle</li><li><b>+${B.PAY.facts} min</b> Get ${B.FACTS} right answers in fact practice</li></ul></div>`;
  const buddyOf = a => CRITTERS.find(c => c.id === a.buddy);
  function viewLobby(p) {
    const a = arcOf(p), r = a.run;
    return api.top() + `<div class="row"><button class="btn quiet" data-act="home">← Quest board</button></div>
      <h1 class="arc-title">Arcade</h1><p><b class="arc-bank">${clock(a.bank)}</b> of arcade time saved${capNote(a) ? `. ${capNote(a)}` : ''}</p>
      <section class="arc-hero"><div class="arc-hero-in"><h2>Cocoa Camp Defense</h2><p>The frost critters want your cocoa. Solve math to build towers and stop them.</p>
        ${left(a) > 0 ? `<button class="btn primary big" data-arc="play">${r ? 'Keep playing, wave ' + (r.wave + 1) : 'Play'}</button>` : `<button class="btn primary big" data-arc="practice">${capped(a) ? 'Practice facts' : 'Earn some time'}</button>`}</div><div class="arc-foes" aria-hidden="true"><canvas id="lobbyart" width="640" height="260"></canvas></div></section>
      ${window.Games.lobbyCard(p)}
      ${EARN}
      <div class="card"><h2>Fact practice</h2>${meter(a)}<p><button class="btn" data-arc="practice">Practice facts</button></p></div>
      <div class="card"><h2>Pick your math</h2><p class="muted small">Harder math pays more gems.${r ? ' You can switch without losing your camp.' : ''}</p><div class="opts">${LEVELS.map((l, i) => `<button class="opt ${a.level === i ? 'picked' : ''}" data-arc="level" data-v="${i}" aria-pressed="${a.level === i}">${l.name}<small>${l.what}. ${l.gems} gems a wave.</small></button>`).join('')}</div>
        ${r ? `<button class="btn quiet small" data-arc="newrun">Start over with a new camp</button>` : ''}</div>
      ${prizes(a)}`;
  }
  function prizes(a) {
    const all = a.got.length === CRITTERS.length;
    return `<div class="card"><div class="row" style="justify-content:space-between"><h2>Critter collection</h2><b class="arc-gems">${GEM} ${a.gems} gems</b></div>
      <p>${a.got.length} of ${CRITTERS.length} found. ${all ? 'You found every one!' : 'Every crate has one you don’t have yet.'}</p>
      ${all ? '' : `<button class="btn ${a.gems >= CRATE ? 'primary' : ''}" data-arc="crate" ${a.gems >= CRATE ? '' : 'disabled'}>Open a crate (${CRATE} gems)</button>
      <p class="muted small">Out of 100 crates, about ${Object.values(RAR).map(r => `${r[2]} are ${r[0].toLowerCase()}`).join(', ')}.</p>`}
      <div class="arc-grid">${CRITTERS.map(c => a.got.includes(c.id) ? `<button data-arc="critter" data-v="${c.id}" class="${a.buddy === c.id ? 'on' : ''}">${critter(c, 96)}<b>${c.name}</b><small style="color:${RAR[c.rar][1]}">${RAR[c.rar][0]}</small></button>` : `<div class="arc-lock"><span>?</span><small>${RAR[c.rar][0]}</small></div>`).join('')}</div></div>`;
  }
  function showCritter(c, isNew) {
    const a = arcOf(api.prof());
    api.modal(`<div class="arc-reveal ${isNew ? 'new' : ''}">${critter(c, 190)}<span class="badge" style="background:${RAR[c.rar][1]};color:#fff">${RAR[c.rar][0]}</span><h2>${c.name}</h2><p class="muted">${c.kind}</p><p>${c.fact}</p>
      <div class="row" style="justify-content:center">${a.buddy === c.id ? '<span class="muted">Guarding your camp</span>' : `<button class="btn" data-arc="buddy" data-v="${c.id}">Guard my camp</button>`}<button class="btn primary" data-arc="closecrit">${isNew ? 'Awesome' : 'Close'}</button></div></div>`);
  }
  const keypad = () => `<div class="arc-q" id="arcq" aria-live="polite"></div><div class="arc-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => `<button data-key="${k}">${k}</button>`).join('')}<button data-key="x" aria-label="Erase">⌫</button><button data-key="0">0</button><button data-key="go" class="go">Go</button></div>`;
  function viewPractice(p) {
    const a = arcOf(p);
    return api.top() + `<div class="row" style="justify-content:space-between"><button class="btn quiet" data-arc="lobby">← Arcade</button></div><h1>Fact practice</h1>
      <div class="card">${meter(a)}<p class="muted small">Take your time. There's no rush.</p></div>
      <div class="card arc-practice"><p class="muted" id="ptally">${LEVELS[a.level].name}: ${LEVELS[a.level].what}</p>${keypad()}</div>
      <div class="opts arc-lv">${LEVELS.map((l, i) => `<button class="opt ${a.level === i ? 'picked' : ''}" data-arc="level" data-v="${i}" aria-pressed="${a.level === i}">${l.name}<small>${l.what}</small></button>`).join('')}</div>`;
  }
  function viewPlay() {
    return `<div class="arc-game"><div class="arc-head"><button class="btn" data-arc="leave">Leave</button><b id="hwave"></b><span id="hheart"></span><b class="arc-clock" id="hclock"></b><button class="btn" data-arc="pause" id="hpause">Pause</button></div>
      <div class="arc-stage"><canvas id="field" aria-label="Game board. Tap a round spot to build a tower."></canvas><div id="overlay" class="arc-over" hidden></div></div>
      <div class="arc-side"><div class="arc-coins"><b id="hcoins"></b><span id="hstreak"></span></div><div id="shop" class="arc-shop"></div>${keypad()}
        <div class="arc-go"><button class="btn" data-arc="slide" id="hslide"></button><button class="btn primary" data-arc="wave" id="hgo">Start wave</button></div></div></div>`;
  }
  // ---------- question panel (shared by the game and practice) ----------
  let quiz = null, typed = '', state = 'ask', G = null, tally = [0, 0], busyUntil = 0;
  const $ = id => document.getElementById(id);
  function paintQ() {
    const el = $('arcq'); if (!el || !quiz) return; const q = quiz.q;
    if (state === 'show') el.innerHTML = `<b class="full">${q.full}</b><p>${q.help}</p><button class="btn" data-key="go">Got it</button>`;
    else { const shown = typed || '?'; el.innerHTML = `<b class="ask">${q.text.replace('?', `<span class="${typed ? 'has' : ''}">${shown}</span>`)}</b><p>${state === 'retry' ? 'Not quite. Try once more.' : state === 'yes' ? 'Yes!' : '&nbsp;'}</p>`; }
    el.className = 'arc-q ' + state;
  }
  function practiced() {
    const p = api.prof(), m = B.practiced(p), a = arcOf(p); if (m) toast(`You earned ${m} arcade minutes!`);
    $('pracbar').style.width = a.prac / B.FACTS * 100 + '%'; $('practext').textContent = pracText(a);
  }
  function key(k) {
    if (!quiz || (G && G.paused) || !$('arcq')) return;
    if (state === 'show') { if (k === 'go') { quiz.next(); typed = ''; state = 'ask'; paintQ(); } return; }
    if (state === 'yes') { if (Date.now() < busyUntil) return; state = 'ask'; }
    if (k === 'x') typed = typed.slice(0, -1);
    else if (k !== 'go') { if (typed.length < 3) typed += k; if (state === 'retry') state = 'ask'; }
    else {
      if (!typed) return;
      const res = quiz.answer(+typed), clean = !quiz.miss;
      if (res === 'right') { tally[0]++; if (!G) practiced(); busyUntil = Date.now() + 120; state = 'yes'; typed = ''; if (G) G.reward(clean); quiz.next(); if (!G) $('ptally').textContent = `${tally[0]} right so far`; }
      else { typed = ''; state = res; if (G) G.streak = 0; }
      api.save(); if (G) G.hud();
    }
    paintQ();
  }

  // ---------- drawing ----------
  const PINES = [[30, 30, 1], [90, 40, .7], [430, 40, 1], [480, 70, .8], [520, 40, 1.1], [760, 60, 1.1], [820, 90, .9], [870, 50, 1.2], [860, 170, .9], [40, 300, 1.1], [60, 350, .8], [35, 470, 1.2], [110, 480, .9], [230, 470, 1], [300, 490, .8], [400, 480, 1.1], [470, 492, .8], [700, 480, 1], [770, 495, 1.2], [585, 365, .7], [668, 385, .8], [420, 235, .8], [250, 30, .6], [560, 490, .9]];
  function scene(x) {
    const g = x.createLinearGradient(0, 0, 900, 520); g.addColorStop(0, '#f7fcfe'); g.addColorStop(1, '#c9e3ee'); x.fillStyle = g; x.fillRect(0, 0, 900, 520);
    x.fillStyle = 'rgba(140,185,205,.28)'; [[180, 25, 150, 20], [700, 40, 120, 20], [250, 345, 120, 16], [760, 440, 160, 26], [430, 120, 70, 14], [40, 260, 60, 14]].forEach(([a, b, c, d]) => { x.beginPath(); x.ellipse(a, b, c, d, 0, 0, 7); x.fill(); });
    x.fillStyle = '#8fcfe4'; x.beginPath(); x.ellipse(640, 330, 62, 24, 0, 0, 7); x.fill(); x.fillStyle = '#b9e6f3'; x.beginPath(); x.ellipse(630, 325, 44, 14, 0, 0, 7); x.fill();
    const road = (w, c) => { x.strokeStyle = c; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; x.beginPath(); PATH.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); };
    x.save(); x.translate(0, 5); road(56, '#8fb3c4'); x.restore(); road(54, '#a9c6d3'); road(44, '#d3b48c'); road(36, '#dfc49f');
    x.setLineDash([3, 26]); road(5, 'rgba(120,85,50,.35)'); x.setLineDash([]);
    PINES.slice().sort((a, b) => a[1] - b[1]).forEach(([a, b, s]) => pine(x, a, b, s));
    tent(x, 850, 350);
  }
  function pine(x, a, b, s) {
    x.save(); x.translate(a, b); x.scale(s, s);
    x.fillStyle = 'rgba(60,105,130,.28)'; x.beginPath(); x.ellipse(12, 20, 24, 7, 0, 0, 7); x.fill();
    x.fillStyle = '#6b4630'; x.fillRect(-4, 10, 8, 12);
    [[0, 12, 22, 24], [0, 0, 18, 22], [0, -12, 13, 20]].forEach(([cx, y, w, h]) => {
      x.fillStyle = '#1f6b58'; x.beginPath(); x.moveTo(cx, y - h); x.lineTo(cx + w, y); x.quadraticCurveTo(cx, y + 6, cx - w, y); x.fill();
      x.fillStyle = '#134a40'; x.beginPath(); x.moveTo(cx, y - h); x.lineTo(cx + w, y); x.quadraticCurveTo(cx + w / 2, y + 4, cx + 2, y + 3); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(cx, y - h); x.lineTo(cx + w * .42, y - h * .55); x.lineTo(cx, y - h * .4); x.lineTo(cx - w * .48, y - h * .48); x.fill();
    }); x.restore();
  }
  function tent(x, a, b) {
    x.save(); x.translate(a, b);
    x.fillStyle = 'rgba(60,105,130,.3)'; x.beginPath(); x.ellipse(4, 50, 54, 11, 0, 0, 7); x.fill();
    x.fillStyle = '#ff6a2b'; x.beginPath(); x.moveTo(0, -34); x.lineTo(46, 50); x.lineTo(-46, 50); x.fill();
    x.fillStyle = '#c94712'; x.beginPath(); x.moveTo(0, -34); x.lineTo(46, 50); x.lineTo(14, 50); x.fill();
    x.fillStyle = '#5a2208'; x.beginPath(); x.moveTo(-3, 0); x.quadraticCurveTo(14, 28, 14, 50); x.lineTo(-20, 50); x.quadraticCurveTo(-14, 24, -3, 0); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -37); x.lineTo(11, -14); x.quadraticCurveTo(4, -20, 0, -12); x.quadraticCurveTo(-6, -20, -12, -13); x.fill();
    x.restore();
  }
  function foe(x, k, px, py, t, o = {}) {
    const r = FOES[k].r, bob = Math.sin(t * 7) * r * .1;
    x.save(); x.translate(px, py); x.fillStyle = 'rgba(70,55,40,.28)'; x.beginPath(); x.ellipse(2, r * .85, r * .95, r * .28, 0, 0, 7); x.fill(); x.translate(0, -bob - 2);
    const col = o.flash ? '#fff' : k === 'mite' ? '#6fc7ee' : k === 'puff' ? '#a88be6' : k === 'hog' ? '#3f7fc4' : '#4b56b8', dk = k === 'mite' ? '#3c97c4' : k === 'puff' ? '#7a5cc0' : k === 'hog' ? '#2a5c96' : '#2f3785';
    x.fillStyle = dk; if (k === 'mite') { x.beginPath(); x.moveTo(-r * .9, -r * .3); x.lineTo(-r * .5, -r * 1.6); x.lineTo(0, -r * .7); x.lineTo(r * .5, -r * 1.6); x.lineTo(r * .9, -r * .3); x.fill(); }
    if (k === 'hog' || k === 'boss') { x.fillStyle = '#d9f4ff'; for (let i = -2; i <= 2; i++) { x.beginPath(); x.moveTo(i * r * .38 - r * .2, -r * .55); x.lineTo(i * r * .46, -r * (1.55 - Math.abs(i) * .18)); x.lineTo(i * r * .38 + r * .2, -r * .55); x.fill(); } }
    x.fillStyle = col; x.beginPath();
    if (k === 'puff') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.moveTo(Math.cos(a) * r * .6 + r * .45, Math.sin(a) * r * .6); x.arc(Math.cos(a) * r * .6, Math.sin(a) * r * .6, r * .45, 0, 7); } x.moveTo(r * .7, 0); x.arc(0, 0, r * .7, 0, 7); } else x.ellipse(0, 0, r * (k === 'mite' ? .95 : 1.08), r, 0, 0, 7);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,.3)'; x.beginPath(); x.ellipse(-r * .3, -r * .45, r * .38, r * .2, -.5, 0, 7); x.fill();
    x.fillStyle = '#fff'; [-1, 1].forEach(s => { x.beginPath(); x.arc(s * r * .36, -r * .08, r * .27, 0, 7); x.fill(); }); x.fillStyle = '#17202e'; [-1, 1].forEach(s => { x.beginPath(); x.arc(s * r * .36 + r * .07, -r * .04, r * .14, 0, 7); x.fill(); });
    if (k === 'hog' || k === 'boss') { x.strokeStyle = '#17202e'; x.lineWidth = r * .11; x.lineCap = 'round'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * r * .15, -r * .32); x.lineTo(s * r * .62, -r * .5); x.stroke(); }); x.fillStyle = '#fff'; [-1, 1].forEach(s => { x.beginPath(); x.moveTo(s * r * .3, r * .38); x.lineTo(s * r * .22, r * .68); x.lineTo(s * r * .1, r * .4); x.fill(); }); }
    x.strokeStyle = '#17202e'; x.lineWidth = Math.max(1.5, r * .09); x.beginPath(); x.arc(0, r * .2, r * .26, .25, Math.PI - .25); x.stroke();
    if (o.freeze > 0) { x.fillStyle = 'rgba(200,240,255,.6)'; x.fillRect(-r * 1.15, -r * 1.15, r * 2.3, r * 2.2); x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(-r * 1.15, -r * 1.15, r * 2.3, r * 2.2); }
    x.restore();
    if (o.max && o.hp < o.max) { const w = r * 2; x.fillStyle = 'rgba(16,48,63,.55)'; x.fillRect(px - r, py - r * 1.9 - 4, w, 5); x.fillStyle = '#ff6a2b'; x.fillRect(px - r, py - r * 1.9 - 4, w * Math.max(0, o.hp / o.max), 5); }
  }
  function tower(x, t, time) {
    const [a, b] = PADS[t.p]; x.save(); x.translate(a, b);
    x.fillStyle = '#6f8b99'; x.beginPath(); x.ellipse(0, 12, 31, 15, 0, 0, 7); x.fill(); x.fillStyle = '#a7bfca'; x.beginPath(); x.ellipse(0, 8, 31, 15, 0, 0, 7); x.fill();
    if (t.k === 'sling') {
      x.fillStyle = '#7b4c2c'; x.fillRect(-8, -18, 16, 28); x.fillStyle = '#5c3720'; x.fillRect(2, -18, 6, 28);
      x.save(); x.translate(0, -22); x.rotate(t.aim); x.fillStyle = '#2a6fdb'; x.fillRect(-8, -8, 32, 16); x.fillStyle = '#174a9c'; x.fillRect(-8, 2, 32, 6); x.fillStyle = '#fff'; x.beginPath(); x.arc(24, 0, 7.5, 0, 7); x.fill(); x.restore();
      x.fillStyle = '#174a9c'; x.beginPath(); x.arc(0, -22, 7, 0, 7); x.fill();
    } else if (t.k === 'lamp') {
      const p = .5 + Math.sin(time * 4) * .12; x.fillStyle = `rgba(255,176,60,${.13 + p * .1})`; x.beginPath(); x.arc(0, -14, TOWERS.lamp.range + t.l * 12, 0, 7); x.fill();
      x.fillStyle = '#4b5a66'; x.fillRect(-4, -4, 8, 14); x.fillStyle = '#2c3a45'; x.fillRect(-16, -8, 32, 6); x.fillStyle = '#ffcf57'; x.fillRect(-13, -38, 26, 30); x.fillStyle = '#ff8a2b'; x.beginPath(); x.moveTo(0, -36 - p * 4); x.quadraticCurveTo(12, -18, 0, -10); x.quadraticCurveTo(-12, -18, 0, -36 - p * 4); x.fill();
      x.fillStyle = '#2c3a45'; x.beginPath(); x.moveTo(-18, -38); x.lineTo(0, -52); x.lineTo(18, -38); x.fill();
    } else {
      x.fillStyle = '#8a5530'; x.fillRect(-24, -10, 48, 14); x.fillStyle = '#613a1f'; x.fillRect(-24, -2, 48, 6); [-16, 16].forEach(q => { x.fillStyle = '#4a2c17'; x.beginPath(); x.arc(q, 6, 9, 0, 7); x.fill(); x.fillStyle = '#c79a6b'; x.beginPath(); x.arc(q, 6, 4, 0, 7); x.fill(); });
      const k = t.cd > 1.5 ? -.2 : .75; x.save(); x.translate(4, -8); x.rotate(-k); x.fillStyle = '#b97a45'; x.fillRect(-4, -40, 8, 42); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -42, 10, 0, 7); x.fill(); x.fillStyle = '#c6dfe9'; x.beginPath(); x.arc(2, -39, 6, 0, 7); x.fill(); x.restore();
    }
    x.fillStyle = '#ff6a2b'; for (let i = 0; i <= t.l; i++) { x.beginPath(); x.arc((i - t.l / 2) * 12, 19, 4.5, 0, 7); x.fill(); }
    x.restore();
  }
  function icon(k) { const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); x.scale(1.3, 1.3); x.translate(36 - PADS[0][0], 46 - PADS[0][1]); x.beginPath(); tower(x, { p: 0, k, l: 0, aim: -.5, cd: 0 }, 0); return c.toDataURL(); }
  let ICONS = null;

  // ---------- the running game ----------
  function startGame() {
    const p = api.prof(), a = arcOf(p), cv = $('field'), ctx = cv.getContext('2d');
    ICONS = ICONS || { sling: icon('sling'), lamp: icon('lamp'), cata: icon('cata') };
    quiz = new Quiz(a); typed = ''; state = 'ask';
    const bg = document.createElement('canvas');
    let scale = 1, raf = 0, last = 0, saveT = 0;
    const buddy = buddyOf(a); let bimg = null;
    if (buddy) { bimg = new Image(); bimg.src = 'data:image/svg+xml,' + encodeURIComponent(critter(buddy, 120, false)); }
    const g = G = {
      sim: new Sim(a.run), streak: 0, sel: null, paused: false, over: false, a,
      reward(clean) { let c = 10; this.streak = clean ? this.streak + 1 : 0; if (this.streak && this.streak % 5 === 0) { this.sim.charges = Math.min(3, this.sim.charges + 1); c += 10; } this.sim.coins += c; keep(); },
      hud, shop, pause, stop
    };
    function keep() { a.run = g.sim.save(); }
    function size() { const w = cv.clientWidth || 700, d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(w * d * 520 / 900); scale = cv.width / 900; bg.width = cv.width; bg.height = cv.height; const b = bg.getContext('2d'); b.scale(scale, scale); scene(b); draw(); }
    function hud() {
      const s = g.sim; if (!$('hwave')) return;
      $('hwave').textContent = `Wave ${Math.min(s.wave + 1, WAVES.length)} of ${WAVES.length}`; $('hheart').textContent = `Cocoa ${s.hearts}`; $('hcoins').textContent = `${s.coins} snow bucks`;
      $('hstreak').textContent = g.streak ? `${g.streak} in a row` : '5 in a row = avalanche'; $('hclock').textContent = clock(left(a));
      $('hslide').textContent = `Avalanche (${s.charges})`; $('hslide').disabled = !s.charges || !s.on; $('hgo').disabled = s.on || g.over; $('hgo').textContent = s.on ? 'Here they come' : 'Start wave ' + Math.min(s.wave + 1, WAVES.length);
      shop();
    }
    let shopKey = '';
    function shop() {
      const s = g.sim, el = $('shop'), t = g.sel != null && s.towerAt(g.sel); let h;
      if (g.sel == null) h = `<p>${s.towers.length ? 'Tap a tower to make it stronger, or an open spot to build.' : 'Tap an orange spot on the board to build your first tower.'}</p>`;
      else if (t) { const T = TOWERS[t.k]; h = `<p><b>${T.name}</b>, level ${t.l + 1} of 3</p><div class="row">${t.l < 2 ? `<button class="btn primary" data-arc="up" ${s.coins < UP[t.l] ? 'disabled' : ''}>Power up (${UP[t.l]})</button>` : '<span>Full power</span>'}<button class="btn quiet" data-arc="sell">Sell</button></div>`; }
      else h = `<div class="arc-buy">${Object.entries(TOWERS).map(([k, T]) => `<button data-arc="buy" data-v="${k}" ${s.coins < T.cost ? 'disabled' : ''}><img src="${ICONS[k]}" alt="" width="48" height="48"><b>${T.name}</b><small>${T.about}</small><i>${T.cost}</i></button>`).join('')}</div>`;
      if (h !== shopKey || !el.firstChild) { shopKey = h; el.innerHTML = h; }
    }
    function over(html) { const o = $('overlay'); o.innerHTML = html ? `<div>${html}</div>` : ''; o.hidden = !html; }
    function pause(on) { if (g.over) return; g.paused = on; $('hpause').textContent = on ? 'Resume' : 'Pause'; over(on ? '<h2>Paused</h2><p>Your arcade clock is stopped too.</p><button class="btn primary" data-arc="pause">Keep playing</button>' : ''); }
    function timeUp() { g.over = true; keep(); api.save(); hud(); over(`<h2>Time's up!</h2><p>Your camp is saved right where you left it. ${a.bank > 0 ? `That's your ${B.cap()} minutes for today, and your saved time will be here tomorrow.` : 'Finish a stop or a lesson to earn more.'}</p><button class="btn primary" data-arc="lobby">See my critters</button>`); }
    function result(r) {
      const s = g.sim;
      if (r === 'clear') {
        const boss = s.wave === 5 || s.wave === 10, win = s.wave >= WAVES.length, gems = LEVELS[a.level].gems + (boss ? 5 : 0) + (win ? 15 : 0); a.gems += gems;
        if (win) { a.wins++; a.run = null; g.over = true; over(`<h2>You saved the cocoa!</h2><p>All 10 waves stopped. You earned ${gems} gems.</p><button class="btn primary" data-arc="lobby">Open crates</button>`); }
        else { keep(); toast(`Wave stopped! +${gems} gems`); }
      } else { s.hearts = 10; keep(); g.over = true; over(`<h2>They got the cocoa!</h2><p>Your towers are still here and the cocoa is refilled. Answer some more math, build up, and try wave ${s.wave + 1} again.</p><button class="btn primary" data-arc="retry">Try again</button>`); }
      api.save(); hud(); if (!g.over && left(a) <= 0) timeUp();
    }
    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0); ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const s = g.sim, t = s.t;
      if (bimg && bimg.complete && bimg.naturalWidth) ctx.drawImage(bimg, 768, 392, 74, 74);
      PADS.forEach(([x, y], i) => { if (s.towerAt(i)) return; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(x, y + 6, 31, 19, 0, 0, 7); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#ff6a2b'; ctx.stroke(); ctx.fillStyle = '#ff6a2b'; ctx.fillRect(x - 9, y + 4, 18, 4); ctx.fillRect(x - 2, y - 3, 4, 18); });
      if (g.sel != null) { const [x, y] = PADS[g.sel], w = s.towerAt(g.sel); ctx.strokeStyle = '#10303f'; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.beginPath(); ctx.arc(x, y, w ? TOWERS[w.k].range + w.l * 12 : 42, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      s.towers.slice().sort((p1, p2) => PADS[p1.p][1] - PADS[p2.p][1]).forEach(w => tower(ctx, w, t));
      s.foes.slice().sort((f1, f2) => f1.y - f2.y).forEach(f => f.x != null && foe(ctx, f.k, f.x, f.y, t + f.w, f));
      s.shots.forEach(q => { const r = q.k === 'cata' ? 12 : 7; ctx.fillStyle = '#7fb4cc'; ctx.beginPath(); ctx.arc(q.x, q.y + 1.5, r + 1, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x - 1, q.y - 1, r - 1, 0, 7); ctx.fill(); });
      s.fx.forEach(f => {
        const q = f.t / f.life; ctx.globalAlpha = 1 - q;
        if (f.k === 'poof') { ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { const an = i * .9; ctx.beginPath(); ctx.arc(f.x + Math.cos(an) * f.r * (.4 + q * 1.4), f.y + Math.sin(an) * f.r * (.4 + q * 1.4), f.r * .42 * (1 - q * .6), 0, 7); ctx.fill(); } }
        if (f.k === 'splash') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 9 * (1 - q) + 1; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * q, 0, 7); ctx.stroke(); }
        if (f.k === 'slide') { ctx.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc((i * 137) % 900, -80 + q * 760 - (i * 53) % 220, 20 + (i * 7) % 26, 0, 7); ctx.fill(); } }
        if (f.k === 'ouch') { ctx.fillStyle = 'rgba(224,48,42,.4)'; ctx.fillRect(0, 0, 900, 520); } ctx.globalAlpha = 1;
      });
    }
    function frame(now) {
      if (G !== g) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (g.paused || g.over || document.hidden) return;
      B.spend(p, dt * 1000);
      const h0 = g.sim.hearts, r = g.sim.step(dt);
      if ((saveT += dt) > .5) { saveT = 0; $('hclock').textContent = clock(left(a)); g.n = (g.n || 0) + 1; if (g.n % 6 === 0) api.save(); }
      if (g.sim.hearts !== h0) $('hheart').textContent = `Cocoa ${g.sim.hearts}`;
      if (r) result(r); else if (left(a) <= 0 && !g.sim.on) timeUp();
      draw();
    }
    function tap(e) {
      if (g.paused || g.over) return; const b = cv.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 900, y = (e.clientY - b.top) / b.height * 520;
      const i = PADS.map((q, k) => [k, Math.hypot(q[0] - x, q[1] - y)]).sort((m, k) => m[1] - k[1])[0];
      g.sel = i[1] < 58 && i[0] !== g.sel ? i[0] : null; shop(); draw();
    }
    function stop() { cancelAnimationFrame(raf); window.removeEventListener('resize', size); if (G === g) G = null; quiz = null; api.save(); }
    g.keep = keep; g.over_ = over;
    cv.addEventListener('click', tap); window.addEventListener('resize', size);
    size(); hud(); paintQ(); raf = requestAnimationFrame(t => { last = t; frame(t); });
  }

  // ---------- events ----------
  function onClick(e) {
    const k = e.target.closest('[data-key]'); if (k) return key(k.dataset.key);
    const t = e.target.closest('[data-arc]'); if (!t) return;
    const p = api.prof(), a = p && arcOf(p), v = t.dataset.v;
    switch (t.dataset.arc) {
      case 'lobby': return api.go({ name: 'arcade' });
      case 'practice': return api.go({ name: 'practice' });
      case 'play': if (left(a) > 0) api.go({ name: 'play' }); return;
      case 'leave': return api.go({ name: 'arcade' });
      case 'level': a.level = +v; api.save(); if (api.view().name === 'practice') { api.go({ name: 'practice' }); } else api.render(); return;
      case 'newrun': return api.modal(`<h3>Start a new camp?</h3><p>Your towers go away and you begin at wave 1. You keep your gems and critters.</p><div class="row"><button class="btn primary" data-arc="newrunok">Start over</button><button class="btn" data-arc="closecrit">Keep my camp</button></div>`);
      case 'newrunok': a.run = null; api.save(); api.modal(''); return api.render();
      case 'crate': { const c = openCrate(a); if (!c) return; api.save(); api.render(); return showCritter(c, true); }
      case 'critter': return showCritter(CRITTERS.find(c => c.id === v), false);
      case 'buddy': a.buddy = v; api.save(); api.modal(''); return api.render();
      case 'closecrit': return api.modal('');
    }
    if (!G) return; const s = G.sim;
    switch (t.dataset.arc) {
      case 'pause': return G.pause(!G.paused);
      case 'retry': G.over = false; G.over_(''); return G.hud();
      case 'wave': if (G.over || G.paused) return; s.start(); return G.hud();
      case 'slide': if (!G.paused) s.avalanche(); return G.hud();
      case 'buy': if (s.build(G.sel, v)) { G.sel = null; if (!s.on) G.keep(); } return G.hud();
      case 'up': if (s.upgrade(G.sel) && !s.on) G.keep(); return G.hud();
      case 'sell': s.sell(G.sel); G.sel = null; if (!s.on) G.keep(); return G.hud();
    }
  }
  function onKey(e) {
    if (!quiz || e.metaKey || e.ctrlKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'x' : e.key === 'Enter' ? 'go' : null;
    if (k) { e.preventDefault(); key(k); }
  }
  function mount(v) {
    quiz = null;
    if (v.name === 'play') return startGame();
    if (v.name === 'practice') { quiz = new Quiz(arcOf(api.prof())); typed = ''; state = 'ask'; tally = [0, 0]; paintQ(); }
    if (v.name === 'arcade') { const c = $('lobbyart'); if (c) { const x = c.getContext('2d'); x.scale(2, 2); [['puff', 58, 82, 1.4], ['mite', 104, 100, 1.5], ['hog', 254, 82, 1.6], ['mite', 298, 102, 1.3], ["boss", 178, 84, 1.2]].forEach(([k, a, b, z]) => { x.save(); x.translate(a, b); x.scale(z, z); foe(x, k, 0, 0, a); x.restore(); }); } }
  }
  function init(o) {
    api = o; document.addEventListener('click', onClick); document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', () => { if (document.hidden && api) api.save(); });
  }
  window.Arcade = { init, mount, unmount() { if (G) G.stop(); quiz = null; }, toast, viewLobby, viewPractice, viewPlay, get _G() { return G; }, _: { Sim, Quiz, make, fresh, fits, openCrate, CRITTERS, WAVES, PADS, critter, LEVELS } };
})();
