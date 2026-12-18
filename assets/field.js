/* The sample field in the page header.

   A toy generator with seven modes. Each dot is one sample. The slider sets a
   pressure beta toward reward: mode k is delivered with probability
   proportional to prior_k * exp(beta * reward_k). Every dot keeps the same
   random number for the whole visit, so as beta rises dots only ever move
   toward higher-reward modes, and the low-reward modes empty out.

   Nothing moves until the visitor moves the slider. */

(() => {
  const canvas = document.getElementById('field');
  const slider = document.getElementById('pressure');
  const outReward = document.getElementById('out-reward');
  const outModes = document.getElementById('out-modes');
  if (!canvas || !slider || !canvas.getContext) return;

  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Sorted by reward, lowest first. x, y are fractions of the canvas;
  // s is the spread as a fraction of the canvas height.
  const MODES = [
    { x: 0.90, y: 0.68, s: 0.050, prior: 0.10, reward: 0.10 },
    { x: 0.66, y: 0.15, s: 0.060, prior: 0.16, reward: 0.22 },
    { x: 0.14, y: 0.24, s: 0.055, prior: 0.12, reward: 0.35 },
    { x: 0.42, y: 0.34, s: 0.075, prior: 0.20, reward: 0.48 },
    { x: 0.86, y: 0.36, s: 0.060, prior: 0.14, reward: 0.62 },
    { x: 0.24, y: 0.66, s: 0.070, prior: 0.18, reward: 0.78 },
    { x: 0.60, y: 0.78, s: 0.065, prior: 0.10, reward: 0.95 },
  ];
  const K = MODES.length;
  const BETA_MAX = 16;
  const RING = 2.3;          // circle radius, in spreads
  const N = window.innerWidth < 640 ? 160 : 240;
  const GLIDE_MS = 260;      // time constant of a dot's move to its new mode

  // Seeded generator, so the field looks the same on every visit.
  let seed = 20270426;
  const rand = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // A point from a 2-D Gaussian, kept inside the circle.
  const gauss2 = () => {
    for (;;) {
      const r = Math.sqrt(-2 * Math.log(1 - rand()));
      if (r > RING - 0.25) continue;
      const a = 2 * Math.PI * rand();
      return [r * Math.cos(a), r * Math.sin(a)];
    }
  };

  const dots = [];
  for (let i = 0; i < N; i++) {
    const [zx, zy] = gauss2();
    dots.push({
      u: (i + rand()) / N,           // stratified, so mode counts follow the weights
      zx, zy,
      x: 0, y: 0, tx: 0, ty: 0, k: 0,
    });
  }

  let W = 0, H = 0, dpr = 1;
  let counts = new Array(K).fill(0);
  let frame = 0, lastTime = 0;

  function assign(p) {
    const beta = BETA_MAX * p;
    const w = MODES.map(m => m.prior * Math.exp(beta * (m.reward - 1)));
    const total = w.reduce((a, b) => a + b, 0);
    const cdf = [];
    let acc = 0;
    for (const v of w) { acc += v / total; cdf.push(acc); }
    cdf[K - 1] = 1;

    counts = new Array(K).fill(0);
    let rewardSum = 0;
    for (const d of dots) {
      let k = 0;
      while (d.u >= cdf[k]) k++;
      d.k = k;
      counts[k]++;
      rewardSum += MODES[k].reward;
    }
    return rewardSum / N;
  }

  function retarget() {
    for (const d of dots) {
      const m = MODES[d.k];
      d.tx = m.x * W + m.s * H * d.zx;
      d.ty = m.y * H + m.s * H * d.zy;
    }
  }

  function snap() {
    for (const d of dots) { d.x = d.tx; d.y = d.ty; }
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // One circle per mode: a brighter fill for a mode that earns more reward,
    // and a dashed outline once the mode has no samples left.
    ctx.lineWidth = 1;
    MODES.forEach((m, k) => {
      const empty = counts[k] === 0;
      ctx.beginPath();
      ctx.arc(m.x * W, m.y * H, RING * m.s * H, 0, 2 * Math.PI);
      ctx.fillStyle = `rgba(255, 244, 222, ${(0.08 + 0.5 * m.reward).toFixed(3)})`;
      ctx.fill();
      ctx.setLineDash(empty ? [2, 5] : []);
      ctx.strokeStyle = empty ? 'rgba(53, 23, 43, 0.7)' : 'rgba(53, 23, 43, 0.28)';
      ctx.stroke();
    });
    ctx.setLineDash([]);

    const r = W < 420 ? 1.5 : 1.8;
    ctx.fillStyle = 'rgba(53, 23, 43, 0.9)';
    ctx.beginPath();
    for (const d of dots) {
      ctx.moveTo(d.x + r, d.y);
      ctx.arc(d.x, d.y, r, 0, 2 * Math.PI);
    }
    ctx.fill();
  }

  function setPressure(p) {
    const meanReward = assign(Math.min(1, Math.max(0, p)));
    retarget();
    outReward.textContent = meanReward.toFixed(2);
    outModes.textContent = `${counts.filter(c => c > 0).length} of ${K}`;
    if (reduceMotion.matches) { snap(); draw(); } else { wake(); }
  }

  function tick(now) {
    const dt = Math.min(48, now - lastTime || 16);
    lastTime = now;
    const step = 1 - Math.exp(-dt / GLIDE_MS);

    let moving = false;
    for (const d of dots) {
      const dx = d.tx - d.x, dy = d.ty - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.2) {
        d.x += dx * step;
        d.y += dy * step;
        moving = true;
      } else {
        d.x = d.tx;
        d.y = d.ty;
      }
    }
    draw();
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (!frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    retarget();
    snap();
    draw();
  }

  slider.addEventListener('input', () => setPressure(parseFloat(slider.value)));

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  resize();
  setPressure(parseFloat(slider.value) || 0);
  snap();
  draw();
})();
