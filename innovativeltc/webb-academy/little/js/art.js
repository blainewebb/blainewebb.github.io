// Original pictures for the preschool section: monster trucks, heroes, cars, scenes. All SVG, no image files.
(function () {
  const A = window.ART = {};
  const INK = '#231911';
  // shape: which body to draw (pickup unless it says otherwise). deco: paint on a pickup. need: bolts to open it, in rising order.
  A.TRUCKS = [
    { body: '#e23b2e', trim: '#ffc61a', deco: 'flames', need: 0 }, { body: '#2f6fe0', trim: '#ffe14d', deco: 'bolt', need: 2 },
    { shape: 'fire', body: '#d92b21', trim: '#ffffff', need: 4 }, { shape: 'croc', body: '#4caf3f', trim: '#d9f27a', need: 7 },
    { body: '#ff8a1f', trim: '#231911', deco: 'stripes', need: 10 }, { shape: 'dump', body: '#ffc61a', trim: '#3a3f47', need: 14 },
    { shape: 'tiger', body: '#ff9a2e', trim: '#fff3dc', need: 18 }, { body: '#13a08a', trim: '#ffffff', deco: 'teeth', need: 22 },
    { shape: 'police', body: '#20304f', trim: '#ffffff', need: 27 }, { body: '#8a4fd8', trim: '#8ef0ff', deco: 'stars', need: 32 },
    { shape: 'robot', body: '#9fb0c3', trim: '#23c4d8', need: 38 }, { shape: 'rocket', body: '#f4f6fa', trim: '#e23b2e', need: 45 }];
  A.HEROES = [
    { suit: '#2f6fe0', cape: '#e23b2e', mask: '#e23b2e', skin: '#f2c29b', hair: '#5b3a1e', em: 'bolt', need: 0 }, { suit: '#34a853', cape: '#ffc61a', mask: '#1f7a34', skin: '#8d5a3a', hair: '#1b1410', em: 'star', need: 5 },
    { suit: '#8a4fd8', cape: '#23c4d8', mask: '#4b2a86', skin: '#f6d3b3', hair: '#e07a2c', em: 'moon', long: 1, need: 11 }, { suit: '#e23b2e', cape: '#231911', mask: '#ffc61a', skin: '#c68642', hair: '#231911', em: 'flame', need: 19 },
    { suit: '#1a2b4c', cape: '#8ef0ff', mask: '#8ef0ff', skin: '#5c3a24', hair: '#10131a', em: 'bolt', long: 1, need: 29 }];
  const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); } return d + 'Z'; };
  A.tire = (x, y, r, cls) => `<g class="tire ${cls || ''}" transform="translate(${x} ${y})"><g class="spin"><circle r="${r}" fill="#1e1b18" stroke="${INK}" stroke-width="${r * 0.1}"/>
    <circle r="${r * 0.94}" fill="none" stroke="#5a524b" stroke-width="${r * 0.2}" stroke-dasharray="${r * 0.28} ${r * 0.21}"/><circle r="${r * 0.48}" fill="#c3c9d2" stroke="${INK}" stroke-width="${r * 0.08}"/>
    ${[0, 1, 2, 3, 4].map(i => `<circle cx="${(Math.cos(i * 1.257) * r * 0.28).toFixed(1)}" cy="${(Math.sin(i * 1.257) * r * 0.28).toFixed(1)}" r="${r * 0.075}" fill="#4b525c"/>`).join('')}</g></g>`;
  const BODY = 'M-84-58L-86-84Q-86-88-80-88L-30-88L-28-114Q-27-118-22-118L16-118Q22-118 25-113L40-90L80-86Q88-85 88-78L88-62Q88-58 84-58Z';
  // Other truck bodies. Each draws everything above the axle. c(color) turns gray while the truck is locked.
  const o = (w = 3) => `stroke="${INK}" stroke-width="${w}"`, eye = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${o(2)}/><circle cx="${x + r * 0.3}" cy="${y}" r="${r * 0.5}" fill="${INK}"/>`;
  const SHAPES = {
    fire: (c, t) => `<path d="M-88-58V-96H30V-116H64Q74-116 78-104L86-84V-58Z" fill="${c(t.body)}" ${o(3.5)}/><path d="M40-108H62Q68-108 71-98L74-88H40Z" fill="${c('#bdebff')}" ${o(2.5)}/>
      <rect x="-86" y="-74" width="170" height="6" fill="${c(t.trim)}"/><g ${o(2)} fill="${c('#c9ced6')}"><rect x="-80" y="-92" width="28" height="15"/><rect x="-46" y="-92" width="28" height="15"/><rect x="-12" y="-92" width="28" height="15"/></g>
      <path d="M-92-102L36-120M-90-110L38-128${[0, 1, 2, 3, 4, 5, 6].map(i => `M${-82 + i * 18}-${103.5 + i * 2.5}l2-8`).join('')}" stroke="${c('#e8ebf0')}" stroke-width="4" fill="none"/><rect x="44" y="-125" width="18" height="9" rx="4" fill="${c('#2f9bff')}" ${o(2.5)}/>
      <circle cx="80" cy="-72" r="5" fill="${c('#fff3a8')}" ${o(2)}/>`,
    croc: (c, t) => `<path d="M-94-74L-70-88${[0, 1, 2, 3, 4, 5].map(i => `L${-62 + i * 14}-${100 + (i > 1 ? 8 : i * 4)}L${-55 + i * 14}-90`).join('')}L22-94Q28-116 42-114Q54-112 54-94L88-88Q96-86 94-78L50-76L94-70Q94-58 84-57H-64Q-78-60-94-74Z" fill="${c(t.body)}" ${o(3.5)}/>
      <path d="M-60-60H40L46-68H-56Z" fill="${c(t.trim)}"/><path d="M52-77${[0, 1, 2, 3].map(i => `l5 7l5-7`).join('')}" fill="#fff" ${o(1.8)}/>${eye(41, -102, 8)}<circle cx="87" cy="-83" r="2" fill="${INK}"/>
      <path d="M-20-88H12L16-76H-20Z" fill="${c('#bdebff')}" ${o(2.5)}/>${[[-50, -76], [-36, -70], [26, -80]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${c('#2f7d2a')}"/>`).join('')}`,
    dump: (c, t) => `<g fill="${c('#8c7a68')}" ${o(2.5)}><circle cx="-60" cy="-108" r="12"/><circle cx="-36" cy="-113" r="14"/><circle cx="-10" cy="-108" r="12"/></g><path d="M-94-108H24L14-66H-76Z" fill="${c(t.body)}" ${o(3.5)}/><path d="M-66-106L-58-68M-42-106L-38-68M-16-106L-18-68" ${o(3)}/><path d="M12-118H34" ${o(6)}/>
      <path d="M26-58V-116H60L68-88H88V-58Z" fill="${c(t.body)}" ${o(3.5)}/><path d="M34-108H54L60-88H34Z" fill="${c('#bdebff')}" ${o(2.5)}/><path d="M-80-64H30V-57H-80Z" fill="${c(t.trim)}"/><path d="M72-82V-64M79-82V-64" ${o(3)}/><circle cx="84" cy="-62" r="4" fill="${c('#fff3a8')}" ${o(2)}/>`,
    tiger: (c, t) => `<path d="M-80-76Q-98-88-88-108Q-82-116-78-106Q-84-92-68-84" fill="${c(t.body)}" ${o(3)}/><path d="M-84-58V-78Q-80-88-64-88H-22L-10-108H22L30-98L36-122L50-108H66L78-122L84-98Q94-86 90-72Q88-58 76-57Z" fill="${c(t.body)}" ${o(3.5)}/>
      <path d="M-70-88l6 16l6-16ZM-50-88l6 16l6-16ZM-66-58l6-10l6 10ZM-40-58l6-10l6 10ZM-14-58l6-10l6 10ZM54-108l4 10l4-10Z" fill="${INK}"/><path d="M-14-90L-6-102H20V-90Z" fill="${c('#bdebff')}" ${o(2.5)}/>
      ${eye(50, -90, 6.5)}${eye(74, -90, 6.5)}<path d="M46-74Q62-86 84-74Q82-60 64-60Q48-60 46-74Z" fill="${c(t.trim)}" ${o(2)}/><path d="M59-79H71L65-72Z" fill="${INK}"/><path d="M52-68l3 6l3-6ZM72-68l3 6l3-6Z" fill="#fff" ${o(1.3)}/>`,
    police: (c, t) => `<path d="M-88-58L-88-82L-62-86L-44-110Q-42-113-38-113H14Q18-113 21-110L42-88L80-84Q90-82 90-74V-58Z" fill="${c(t.body)}" ${o(3.5)}/><path d="M-50-86H42L36-59H-44Z" fill="${c(t.trim)}" ${o(2)}/>
      <path d="M-52-88L-37-106H-14V-88ZM-6-88V-106H14L30-88Z" fill="${c('#bdebff')}" ${o(2.5)}/><rect x="-34" y="-124" width="22" height="11" rx="4" fill="${c('#e23b2e')}" ${o(2.5)}/><rect x="-10" y="-124" width="22" height="11" rx="4" fill="${c('#2f9bff')}" ${o(2.5)}/>
      <path d="${star(-4, -72, 12)}" fill="${c('#ffc61a')}" ${o(2)}/><circle cx="85" cy="-74" r="5" fill="${c('#fff3a8')}" ${o(2)}/>`,
    robot: (c, t) => `<rect x="-88" y="-84" width="176" height="27" rx="6" fill="${c(t.body)}" ${o(3.5)}/><rect x="-26" y="-118" width="60" height="36" rx="8" fill="${c(t.body)}" ${o(3.5)}/><path d="M4-118V-125" ${o(4)}/><circle cx="4" cy="-125" r="4" fill="${c('#e23b2e')}" ${o(2)}/>
      <rect x="-18" y="-110" width="46" height="15" rx="7" fill="${INK}"/><circle cx="-4" cy="-102.5" r="5" fill="${c(t.trim)}"/><circle cx="15" cy="-102.5" r="5" fill="${c(t.trim)}"/><path d="M-10-88H20" stroke="${INK}" stroke-width="3" stroke-dasharray="4 3"/>
      <path d="M-40-80L-62-104L-84-96M-84-96l-8-10M-84-96l-10 6" fill="none" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M-40-80L-62-104L-84-96" fill="none" stroke="${c('#c9ced6')}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="-4" cy="-70" r="8" fill="${c('#ffc61a')}" ${o(2.5)}/><path d="M16-76H40M16-70H34M16-64H40" stroke="${c(t.trim)}" stroke-width="4"/>${[-78, -56, 54, 78].map(x => `<circle cx="${x}" cy="-71" r="3" fill="${INK}"/>`).join('')}<rect x="80" y="-82" width="12" height="12" rx="3" fill="${c('#fff3a8')}" ${o(2)}/>`,
    rocket: (c, t) => `<path d="M-68-84L-96-92L-86-79L-97-73L-86-67L-94-56L-68-62Z" fill="${c('#ffb703')}" ${o(2.5)}/><path d="M-66-88L-84-122L-44-122L-18-92Z" fill="${c(t.trim)}" ${o(3.5)}/><rect x="-74" y="-90" width="14" height="33" fill="${c('#5a6473')}" ${o(3)}/>
      <path d="M-62-94H34Q74-92 93-73Q80-58 40-57H-62Z" fill="${c(t.body)}" ${o(3.5)}/><path d="M48-91Q76-86 93-73Q80-60 48-57.500Q56-74 48-91Z" fill="${c(t.trim)}" ${o(3)}/><path d="M-20-94Q-12-116 10-114Q30-112 34-94Z" fill="${c('#bdebff')}" ${o(3)}/><path d="M12-108Q22-106 25-98" stroke="#fff" stroke-width="3" fill="none"/>
      ${[-40, -14, 12].map(x => `<circle cx="${x}" cy="-76" r="7.500" fill="${c('#2f6fe0')}" ${o(2.5)}/>`).join('')}<path d="M-40-58L-58-44H-12L-4-58Z" fill="${c(t.trim)}" ${o(3)}/>`
  };
  let uid = 0;
  // A monster truck, wheels on y=0, about 190 wide and 128 tall, facing right.
  A.truckG = function (t, locked) {
    const id = 'tb' + (++uid), body = locked ? '#5d6470' : t.body, trim = locked ? '#7c8592' : t.trim; let d = '';
    if (t.deco === 'flames') d = `<path d="M90-82Q50-86 26-80Q44-77 12-72Q34-69-6-64Q40-60 90-61Z" fill="${trim}" stroke="${INK}" stroke-width="2"/>`;
    if (t.deco === 'bolt') d = `<path d="M-36-86L-6-86L-20-75L4-75L-46-59L-28-71L-50-71ZM44-84L66-84L56-76L72-76L40-60L52-71L36-71Z" fill="${trim}" stroke="${INK}" stroke-width="2"/>`;
    if (t.deco === 'teeth') { for (let x = 34; x < 88; x += 11) d += `<path d="M${x}-58l5.5-10l5.5 10Z" fill="${trim}" stroke="${INK}" stroke-width="1.8"/>`; d += `<circle cx="64" cy="-77" r="6.5" fill="#fff" stroke="${INK}" stroke-width="2"/><circle cx="66" cy="-77" r="3" fill="${INK}"/>`; }
    if (t.deco === 'stripes') for (let x = -80; x < 100; x += 26) d += `<path d="M${x}-90h10l-18 34h-10Z" fill="${trim}"/>`;
    if (t.deco === 'stars') [[-60, -73, 8], [-20, -68, 6], [52, -74, 7], [74, -66, 5], [16, -70, 5]].forEach(s => d += `<path d="${star(...s)}" fill="${trim}" stroke="${INK}" stroke-width="1.5"/>`);
    const spring = x => `<path d="M${x - 7}-30l14-5l-14-5l14-5l-14-5l14-5l-14-5" fill="none" stroke="#aeb5bf" stroke-width="4" stroke-linejoin="round"/>`;
    const top = t.shape ? SHAPES[t.shape](v => locked ? (v === INK ? INK : /^#(f|bde|d9)/.test(v) ? '#8d96a3' : '#5d6470') : v, t, id) : `<rect x="-44" y="-124" width="7" height="38" fill="#c9ced6" stroke="${INK}" stroke-width="2.5"/><rect x="-34" y="-120" width="7" height="34" fill="#c9ced6" stroke="${INK}" stroke-width="2.5"/>
      <clipPath id="${id}"><path d="${BODY}"/></clipPath><path d="${BODY}" fill="${body}"/><g clip-path="url(#${id})"><rect x="-90" y="-88" width="180" height="7" fill="#fff" opacity=".2"/>${d}</g>
      <path d="${BODY}" fill="none" stroke="${INK}" stroke-width="3.5"/><path d="M-21-110L13-111L27-92L-21-92Z" fill="${locked ? '#9aa3b0' : '#bdebff'}" stroke="${INK}" stroke-width="2.5"/>
      <path d="M6-108l10 13" stroke="#fff" stroke-width="3" opacity=".8"/><rect x="-18" y="-125" width="34" height="7" fill="#2e3238"/>${[-11, -1, 9].map(x => `<circle cx="${x}" cy="-121.5" r="2.6" fill="#ffe066"/>`).join('')}
      <circle cx="84" cy="-76" r="5" fill="#fff3a8" stroke="${INK}" stroke-width="2"/><rect x="82" y="-66" width="12" height="8" fill="#3a3f47"/><rect x="-94" y="-66" width="12" height="8" fill="#3a3f47"/>`;
    return `<g class="truck" stroke-linejoin="round">${spring(-55)}${spring(55)}<rect x="-64" y="-36" width="128" height="8" fill="#3a3f47"/>
      <g class="sus">${top}</g>
      ${A.tire(-55, -30, 30)}${A.tire(55, -30, 30)}</g>`;
  };
  A.truck = (t, locked, cls) => `<svg class="${cls || ''}" viewBox="-98 -130 196 132" aria-hidden="true">${A.truckG(t, locked)}</svg>`;
  const EM = { bolt: 'M4-13L-9 3H-1L-4 14L9-3H1Z', star: star(0, 0, 13), moon: 'M5-12A12 12 0 1 0 5 12A9.5 12 0 0 1 5-12Z', flame: 'M0-14C9-5 11 2 8 8A9 9 0 0 1-8 8C-11 1-3-2 0-14Z' };
  A.hero = function (h, locked, cls) {
    const c = (v, g) => locked ? g : v, suit = c(h.suit, '#5d6470'), cape = c(h.cape, '#7c8592'), skin = c(h.skin, '#aab2bd'), hair = c(h.hair, '#4b525c'), mask = c(h.mask, '#6b7480');
    return `<svg class="hero ${cls || ''}" viewBox="0 0 160 200" aria-hidden="true"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
      <path class="cape" d="M52 98Q18 140 14 184Q46 172 80 184Q114 172 146 184Q142 140 108 98Z" fill="${cape}"/>
      <path d="M62 150L58 184H74L80 158L86 184H102L98 150Z" fill="${suit}"/><path d="M56 180h20v13H50q-1-9 6-13ZM104 180H84v13h26q1-9-6-13Z" fill="${cape}"/>
      <path d="M54 104Q34 112 26 132L40 140L58 124ZM106 104Q126 112 134 132L120 140L102 124Z" fill="${suit}"/><circle cx="32" cy="139" r="10" fill="${cape}"/><circle cx="128" cy="139" r="10" fill="${cape}"/>
      <path d="M54 100Q80 90 106 100L102 154Q80 162 58 154Z" fill="${suit}"/><path d="M58 142Q80 150 102 142L102 153Q80 161 58 153Z" fill="#ffc61a"/>
      ${h.long ? `<path d="M38 56Q30 100 46 108L114 108Q130 100 122 56Z" fill="${hair}"/>` : ''}
      <circle cx="80" cy="58" r="42" fill="${skin}"/><path d="M39 52Q38 14 80 12Q122 14 121 52Q108 34 92 36Q70 42 58 34Q46 38 39 52Z" fill="${hair}"/>
      <path d="M38 58Q58 46 80 56Q102 46 122 58Q120 78 100 76Q88 76 80 68Q72 76 60 76Q40 78 38 58Z" fill="${mask}"/></g>
      <ellipse cx="62" cy="63" rx="8" ry="9" fill="#fff"/><ellipse cx="98" cy="63" rx="8" ry="9" fill="#fff"/><circle cx="64" cy="64" r="4.5" fill="${INK}"/><circle cx="100" cy="64" r="4.5" fill="${INK}"/>
      <path d="M68 84Q80 95 92 84" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="80" cy="121" r="17" fill="#fff" stroke="${INK}" stroke-width="3"/><path transform="translate(80 121)" d="${EM[h.em]}" fill="${cape === '#231911' ? '#e23b2e' : cape}" stroke="${INK}" stroke-width="2"/></svg>`;
  };
  A.car = color => `<svg class="carsvg" viewBox="0 0 150 104" aria-hidden="true"><g stroke="${INK}" stroke-width="4" stroke-linejoin="round"><path d="M34 30Q38 8 56 8H94Q112 8 116 30Z" fill="#bdebff"/><path d="M75 8V30" fill="none"/>
    <path d="M10 82V46Q10 30 26 30H124Q140 30 140 46V82Q140 88 132 88H18Q10 88 10 82Z" fill="${color}"/><circle cx="38" cy="88" r="13" fill="#1e1b18"/><circle cx="112" cy="88" r="13" fill="#1e1b18"/></g><circle cx="38" cy="88" r="5" fill="#c3c9d2"/><circle cx="112" cy="88" r="5" fill="#c3c9d2"/>
    <rect x="13" y="44" width="8" height="12" rx="3" fill="#fff3a8"/><rect x="129" y="44" width="8" height="12" rx="3" fill="#fff3a8"/></svg>`;
  A.bolt = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M24 2L7 23H18L14 38L33 16H22Z" fill="#ffc61a" stroke="#231911" stroke-width="3" stroke-linejoin="round"/></svg>';
  const IGLOO = '<svg class="pic" viewBox="0 0 100 100" aria-hidden="true"><g stroke="#2b5a86" stroke-width="4" stroke-linejoin="round"><path d="M8 78A42 46 0 0 1 92 78Z" fill="#e6f6ff"/><path d="M14 56H86M26 40H74M50 32V40M36 40V56M64 40V56M24 56V78M76 56V78" fill="none"/><path d="M34 80V68A16 16 0 0 1 66 68V80Z" fill="#2b5a86"/></g></svg>';
  A.pic = (w, e) => w === 'igloo' ? IGLOO : `<span class="pic">${e}</span>`;
  // Background scenes: dirt arena, city at night, workshop.
  A.scene = function (k) {
    const hills = (c, y, a) => `<path d="M0 ${y}Q100 ${y - a} 200 ${y}T400 ${y}T600 ${y}T800 ${y}V600H0Z" fill="${c}"/>`;
    let s = '';
    if (k === 'city') { s = '<rect width="800" height="600" fill="#1c2f63"/><circle cx="660" cy="100" r="52" fill="#ffeeb0"/>'; [[0, 300, 90], [100, 230, 80], [190, 330, 100], [300, 260, 70], [380, 200, 90], [480, 310, 110], [600, 240, 80], [690, 290, 110]].forEach(([x, y, w], i) => { s += `<rect x="${x}" y="${y}" width="${w}" height="400" fill="${i % 2 ? '#2b437f' : '#34508f'}"/>`; for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) s += `<rect x="${x + 14 + q * (w - 46)}" y="${y + 18 + r * 42}" width="16" height="22" fill="${(i + r + q) % 3 ? '#ffd866' : '#24386d'}"/>`; }); s += '<rect y="520" width="800" height="80" fill="#142349"/>'; }
    else if (k === 'shop') s = '<rect width="800" height="600" fill="#ffd98a"/><g fill="#f8c765">' + [0, 160, 320, 480, 640].map(x => `<rect x="${x}" width="80" height="600"/>`).join('') + '</g><rect y="470" width="800" height="130" fill="#8c98a8"/><rect y="470" width="800" height="12" fill="#6c7888"/>';
    else s = '<rect width="800" height="600" fill="#7fd0f5"/><g fill="#fff" opacity=".9"><ellipse cx="150" cy="90" rx="70" ry="24"/><ellipse cx="190" cy="70" rx="46" ry="26"/><ellipse cx="600" cy="130" rx="80" ry="24"/><ellipse cx="570" cy="110" rx="44" ry="26"/></g>' + hills('#9bd67d', 360, 60) + hills('#6dbb57', 420, 40) + '<rect y="470" width="800" height="130" fill="#b9773c"/><rect y="470" width="800" height="14" fill="#8f5526"/>';
    return `<svg class="scene" viewBox="0 0 800 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${s}</svg>`;
  };
  // Letter strokes, in the order and direction taught in school. Box is 100 x 130.
  A.STROKES = {
    A: ['M50 15L22 95', 'M50 15L78 95', 'M33 66L67 66'], B: ['M28 15L28 95', 'M28 15L50 15A19 19 0 0 1 50 53L28 53', 'M28 53L54 53A21 21 0 0 1 54 95L28 95'], C: ['M76 30A32 40 0 1 0 76 80'],
    D: ['M28 15L28 95', 'M28 15L40 15A38 40 0 0 1 40 95L28 95'], E: ['M28 15L28 95', 'M28 15L74 15', 'M28 55L66 55', 'M28 95L74 95'], F: ['M30 15L30 95', 'M30 15L74 15', 'M30 55L66 55'], G: ['M76 30A32 40 0 1 0 78 74L78 58L56 58'],
    H: ['M26 15L26 95', 'M74 15L74 95', 'M26 55L74 55'], I: ['M50 15L50 95', 'M32 15L68 15', 'M32 95L68 95'], J: ['M62 15L62 74A19 21 0 0 1 24 74'], K: ['M28 15L28 95', 'M74 15L28 58', 'M42 45L76 95'], L: ['M30 15L30 95L74 95'],
    M: ['M22 15L22 95', 'M22 15L50 65L78 15L78 95'], N: ['M26 15L26 95', 'M26 15L74 95L74 15'], O: ['M50 15A30 40 0 1 0 50.1 15'], P: ['M28 15L28 95', 'M28 15L52 15A20 20 0 0 1 52 55L28 55'], Q: ['M50 15A30 40 0 1 0 50.1 15', 'M58 74L80 98'],
    R: ['M28 15L28 95', 'M28 15L52 15A20 20 0 0 1 52 55L28 55', 'M48 55L76 95'], S: ['M73 29C68 10 28 10 28 34C28 56 75 52 75 75C75 101 30 101 25 79'], T: ['M50 15L50 95', 'M22 15L78 15'], U: ['M26 15L26 66A24 29 0 0 0 74 66L74 15'],
    V: ['M22 15L50 95L78 15'], W: ['M14 15L32 95L50 35L68 95L86 15'], X: ['M24 15L76 95', 'M76 15L24 95'], Y: ['M24 15L50 55', 'M76 15L50 55L50 95'], Z: ['M26 15L74 15L26 95L74 95'],
    a: ['M70 58A22 24 0 1 0 70 84', 'M72 48L72 95'], b: ['M30 15L30 95', 'M30 60A22 24 0 1 1 30 83'], c: ['M70 57A23 24 0 1 0 70 86'], d: ['M70 58A22 24 0 1 0 70 84', 'M72 15L72 95'], e: ['M28 71L72 71A22 24 0 1 0 67 87'],
    f: ['M70 24C62 10 46 14 46 34L46 95', 'M30 50L64 50'], g: ['M70 58A22 24 0 1 0 70 84', 'M72 48L72 104A21 18 0 0 1 32 108'], h: ['M30 15L30 95', 'M30 64C36 44 70 42 70 66L70 95'], i: ['M50 48L50 95', 'M50 27L50 29'], j: ['M56 48L56 106A14 15 0 0 1 30 108', 'M56 27L56 29'],
    k: ['M32 15L32 95', 'M68 48L32 76', 'M44 67L70 95'], l: ['M50 15L50 95'], m: ['M20 48L20 95', 'M20 62C24 44 50 44 50 62L50 95', 'M50 62C54 44 80 44 80 62L80 95'], n: ['M30 48L30 95', 'M30 64C36 44 70 42 70 66L70 95'], o: ['M50 47A22 24 0 1 0 50.1 47'],
    p: ['M30 48L30 125', 'M30 60A22 24 0 1 1 30 83'], q: ['M70 58A22 24 0 1 0 70 84', 'M72 48L72 125'], r: ['M36 48L36 95', 'M36 66C40 48 54 44 66 52'], s: ['M68 56C62 42 32 44 34 60C36 74 70 68 68 83C66 100 34 98 30 86'], t: ['M48 24L48 84C48 96 60 97 68 91', 'M32 48L66 48'],
    u: ['M30 48L30 76C30 100 64 98 70 78', 'M70 48L70 95'], v: ['M28 48L50 95L72 48'], w: ['M18 48L34 95L50 58L66 95L82 48'], x: ['M30 48L70 95', 'M70 48L30 95'], y: ['M30 48L51 92', 'M72 48L40 124'], z: ['M30 48L70 48L30 95L70 95'],
    0: ['M50 15A28 40 0 1 0 50.1 15'], 1: ['M36 30L50 15L50 95'], 2: ['M28 34C30 8 72 8 72 36C72 56 40 74 26 95L76 95'], 3: ['M28 24C40 8 72 12 70 34C69 50 52 53 46 53C58 53 75 57 74 74C73 98 36 102 25 82'], 4: ['M56 15L24 68L78 68', 'M62 42L62 95'],
    5: ['M32 15L32 50C48 40 76 46 75 70C74 98 38 102 25 84', 'M32 15L72 15'], 6: ['M66 16C40 30 27 50 27 70A23 25 0 1 0 73 70A23 23 0 0 0 28 66'], 7: ['M26 15L76 15L42 95'], 8: ['M70 30C66 8 30 10 31 33C32 54 73 52 73 75C73 100 27 100 27 75C27 54 68 54 70 30'], 9: ['M72 36A22 22 0 1 0 72 42L70 95']
  };
})();
