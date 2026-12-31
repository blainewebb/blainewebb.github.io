/* Fireworks in 3D, drawn on a plain canvas so they need no library and work
   offline. Every shell is a sphere of sparks with a real position in space;
   a slowly turning camera projects them with perspective, so near sparks are
   bigger and brighter and a burst has a front and a back.

   fireworks(host, { shells, gap, colors }) adds a canvas over the whole
   screen that ignores touches. It clears itself up when the show ends or
   when the screen it belongs to is replaced. */

const COLORS = ['#ffd34d', '#ff5f6d', '#5fb0ff', '#6cf29a', '#c58bff', '#ff9d3c', '#ffffff'];
const CAMERA = 620;          // distance from the eye to the middle of the show
const GRAVITY = 95;          // px per second squared
const DRAG = 0.985;          // per 60th of a second
const MAX_DPR = 1.5;         // enough to look sharp, light enough for a tablet

/** Points spread evenly over a sphere. */
function sphere(n) {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: n }, (_, i) => {
    const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), a = golden * i;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  });
}

export function fireworks(host, { shells = 4, gap = 260, colors = COLORS, sparks = 64 } = {}) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext && canvas.getContext('2d');
  if (!host || !g) return () => {};
  canvas.className = 'fireworks';
  host.appendChild(canvas);
  const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  const W = window.innerWidth, H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  g.scale(dpr, dpr);

  const dirs = sphere(sparks);
  const pick = () => colors[Math.floor(Math.random() * colors.length)];
  const rockets = Array.from({ length: shells }, (_, i) => ({
    at: i * gap + Math.random() * 120,
    x: (Math.random() - 0.5) * W * 0.8,
    y: -H * (0.05 + Math.random() * 0.3),
    z: (Math.random() - 0.5) * 360,
    color: pick(), color2: pick(), power: Math.min(W, H) * (0.5 + Math.random() * 0.35),
  }));
  let live = [], running = true, start = null, last = null;

  const burst = r => {
    for (const [dx, dy, dz] of dirs) {
      const v = r.power * (0.85 + Math.random() * 0.3);
      live.push({ x: r.x, y: r.y, z: r.z, vx: dx * v, vy: dy * v, vz: dz * v,
                  life: 1.1 + Math.random() * 0.6, age: 0, color: Math.random() < 0.75 ? r.color : r.color2 });
    }
  };

  const stop = () => { running = false; canvas.remove(); };
  const RISE = 420; // ms from launch to burst

  const frame = now => {
    if (!running) return;
    if (!canvas.isConnected) { running = false; return; }
    if (start === null) { start = now; last = now; }
    const t = now - start, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const turn = Math.sin(t / 1600) * 0.5, c = Math.cos(turn), s = Math.sin(turn);
    const project = (x, y, z) => {
      const X = x * c - z * s, Z = x * s + z * c, k = CAMERA / (CAMERA + Z);
      return { x: W / 2 + X * k, y: H * 0.45 + y * k, k };
    };

    for (const r of rockets) {
      if (r.done || t < r.at) continue;
      const p = (t - r.at) / RISE;
      if (p >= 1) { r.done = true; burst(r); continue; }
      const y0 = H * 0.55, ease = 1 - (1 - p) * (1 - p);
      const a = project(r.x, y0 + (r.y - y0) * ease, r.z), b = project(r.x, y0 + (r.y - y0) * Math.max(0, ease - 0.08), r.z);
      g.globalAlpha = 0.9; g.strokeStyle = r.color; g.lineWidth = 2.5 * a.k;
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }

    const slow = Math.pow(DRAG, dt * 60);
    live = live.filter(q => q.age < q.life);
    for (const q of live) {
      q.age += dt;
      q.vx *= slow; q.vy = q.vy * slow + GRAVITY * dt; q.vz *= slow;
      const from = project(q.x, q.y, q.z);
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const to = project(q.x, q.y, q.z);
      const fade = Math.max(0, 1 - q.age / q.life);
      g.globalAlpha = Math.min(1, fade * (0.45 + 0.55 * to.k)); g.fillStyle = q.color; g.strokeStyle = q.color;
      g.lineWidth = Math.max(0.8, 2.4 * to.k * fade);
      g.beginPath(); g.moveTo(from.x - (to.x - from.x) * 2, from.y - (to.y - from.y) * 2); g.lineTo(to.x, to.y); g.stroke();
      g.beginPath(); g.arc(to.x, to.y, Math.max(0.7, 2.7 * to.k * fade), 0, Math.PI * 2); g.fill();
    }
    if (!live.length && rockets.every(r => r.done)) return stop();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return stop;
}
