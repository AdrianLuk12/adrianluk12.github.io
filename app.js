const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const supported = typeof ctx.drawElementImage === "function" && typeof canvas.requestPaint === "function";

const TAU = Math.PI * 2;
const INTERACTIVE = "button, a, input, textarea, select, label";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

document.querySelectorAll("img[data-logo]").forEach((img) => {
  const src = window.LOGOS?.[img.dataset.logo];
  if (src) img.src = src;
});

function createJungle(getPlatforms) {
  const layer = document.querySelector(".jungle");
  const mosaic = layer.querySelector(".jungle__mosaic");
  const mctx = mosaic.getContext("2d", { alpha: false });
  const scenery = document.createElement("canvas");
  const sctx = scenery.getContext("2d", { alpha: false });
  const still = reduceMotion;
  const G = 1500;
  const FURS = [["#8b5a3c", "#6a4029"], ["#b9783f", "#8f5a2c"], ["#5e3c2a", "#432a1d"]];
  const FACE = "#f0cfa8";
  const monkeys = [];
  const rings = [];
  let W = 0, H = 0, tile = 6, floor = 0;
  let last = performance.now();
  let lastDraw = 0;
  const rand = (a, b) => a + Math.random() * (b - a);

  function spawn() {
    return {
      x: rand(60, Math.max(80, W - 60)), y: floor, vx: 0, vy: 0,
      dir: Math.random() < 0.5 ? -1 : 1, size: W < 760 ? rand(1.2, 1.5) : rand(1.45, 1.85),
      fur: FURS[(Math.random() * FURS.length) | 0],
      state: "idle", timer: rand(0.3, 2.6), phase: Math.random() * TAU,
      squash: 0, platform: null, aim: null,
    };
  }

  function paintScenery() {
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.fillStyle = "#10322b";
    sctx.fillRect(0, 0, scenery.width, scenery.height);
    sctx.setTransform(1 / tile, 0, 0, 1 / tile, 0, 0);

    sctx.fillStyle = "rgba(0,0,0,0.13)";
    for (let i = 0; i < Math.round((W * H) / 70000); i++) {
      sctx.beginPath();
      sctx.arc(rand(0, W), rand(0, H * 0.85), rand(14, 54), 0, TAU);
      sctx.fill();
    }

    const vines = Math.max(3, Math.round(W / 210));
    for (let i = 0; i < vines; i++) {
      const x0 = ((i + rand(0.15, 0.85)) / vines) * W;
      const len = rand(0.2, 0.5) * H;
      const sway = rand(-40, 40);
      sctx.strokeStyle = "#1f5a3a";
      sctx.lineWidth = 5;
      sctx.lineCap = "round";
      sctx.beginPath();
      sctx.moveTo(x0, -10);
      sctx.quadraticCurveTo(x0 + sway, len * 0.5, x0 - sway * 0.3, len);
      sctx.stroke();
      for (let t = 0.12; t < 1; t += rand(0.1, 0.16)) {
        const lx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + sway) + t * t * (x0 - sway * 0.3);
        const ly = 2 * (1 - t) * t * (len * 0.5) + t * t * len - (1 - t) * (1 - t) * 10;
        const side = Math.round(t * 20) % 2 ? 1 : -1;
        sctx.fillStyle = side > 0 ? "#2f7d4f" : "#3f9a5f";
        sctx.beginPath();
        sctx.ellipse(lx + side * 9, ly, 11, 5.5, side * 0.5, 0, TAU);
        sctx.fill();
      }
    }

    const leaves = [[0.02, 0.62, 70], [0.97, 0.22, 64], [0.9, 0.9, 58], [0.12, 0.08, 52]];
    for (const [fx, fy, r] of leaves) {
      const x = fx * W, y = fy * H, a = rand(0, TAU);
      sctx.fillStyle = "rgba(0,0,0,0.3)";
      sctx.beginPath();
      sctx.arc(x + 7, y + 9, r, 0, TAU);
      sctx.fill();
      sctx.fillStyle = "#3f9a5f";
      sctx.beginPath();
      sctx.moveTo(x, y);
      sctx.arc(x, y, r, a + 0.32, a + TAU - 0.32);
      sctx.closePath();
      sctx.fill();
      sctx.strokeStyle = "#4fae6e";
      sctx.lineWidth = 2;
      for (let k = 1; k < 12; k++) {
        const va = a + 0.32 + ((TAU - 0.64) * k) / 12;
        sctx.beginPath();
        sctx.moveTo(x, y);
        sctx.lineTo(x + Math.cos(va) * r * 0.92, y + Math.sin(va) * r * 0.92);
        sctx.stroke();
      }
    }

    sctx.fillStyle = "#0c2721";
    sctx.beginPath();
    sctx.moveTo(0, H);
    for (let x = 0; x <= W + 40; x += 40) sctx.lineTo(x, floor - 4 - Math.abs(Math.sin(x * 0.011)) * 14);
    sctx.lineTo(W, H);
    sctx.closePath();
    sctx.fill();
    sctx.fillStyle = "#1f5a3a";
    for (let x = rand(0, 30); x < W; x += rand(26, 70)) {
      const gy = floor - 2 - Math.abs(Math.sin(x * 0.011)) * 14;
      sctx.beginPath();
      sctx.moveTo(x - 6, gy + 4);
      sctx.lineTo(x, gy - rand(8, 16));
      sctx.lineTo(x + 6, gy + 4);
      sctx.fill();
    }
  }

  function resize() {
    W = innerWidth;
    H = innerHeight;
    tile = W < 760 ? 5 : 6;
    const cols = Math.ceil(W / tile), rows = Math.ceil(H / tile);
    mosaic.width = scenery.width = cols;
    mosaic.height = scenery.height = rows;
    mosaic.style.width = `${cols * tile}px`;
    mosaic.style.height = `${rows * tile}px`;
    layer.style.setProperty("--tile", `${tile}px`);
    floor = H - Math.min(44, H * 0.06);
    paintScenery();
    const count = W < 760 ? 3 : W < 1300 ? 5 : 7;
    while (monkeys.length < count) monkeys.push(spawn());
    monkeys.length = count;
    for (const m of monkeys) {
      m.x = clamp(m.x, 40, W - 40);
      if (!m.platform && m.state !== "air") m.y = floor;
    }
    draw();
  }

  function visibleSpot(p, u) {
    const x = lerp(p.p0.x, p.p1.x, u), y = lerp(p.p0.y, p.p1.y, u);
    return x > 40 && x < W - 40 && y > 90 && y < floor - 70 && !p.blocked(x, y - 14) ? { x, y } : null;
  }

  function pickTarget(m, plats) {
    if (Math.random() < 0.6) {
      const options = plats.filter((p) => Math.abs((p.p0.x + p.p1.x) / 2 - m.x) < 560 && p.key !== m.platform?.key);
      for (let tries = 0; tries < 6 && options.length; tries++) {
        const spot = visibleSpot(options[(Math.random() * options.length) | 0], rand(0.15, 0.85));
        if (spot) return spot;
      }
    }
    const dx = rand(90, 380) * (Math.random() < 0.5 ? -1 : 1);
    return { x: clamp(m.x + dx, 50, W - 50), y: floor };
  }

  function launch(m) {
    let vx, vy;
    if (m.aim?.apex) {
      const rise = Math.max(90, m.y - m.aim.y + 30);
      vy = -Math.sqrt(2 * G * rise);
      vx = (m.aim.x - m.x) / (-vy / G);
    } else {
      const t = m.aim;
      const rise = Math.max(70, m.y - t.y + rand(60, 140));
      vy = -Math.sqrt(2 * G * rise);
      const t1 = -vy / G;
      const t2 = Math.sqrt((2 * Math.max(0, t.y - (m.y - rise))) / G);
      vx = (t.x - m.x) / (t1 + t2);
    }
    m.vx = clamp(vx, -950, 950);
    m.vy = vy;
    if (Math.abs(m.vx) > 4) m.dir = Math.sign(m.vx);
    m.state = "air";
    m.platform = null;
    m.aim = null;
    m.squash = -0.16;
  }

  function land(m, platform) {
    m.state = "idle";
    m.platform = platform;
    m.vx = m.vy = 0;
    m.squash = 0.24;
    m.timer = Math.random() < 0.2 ? rand(4, 7) : rand(0.6, 2.8);
  }

  function update(dt, plats) {
    for (const m of monkeys) {
      m.phase += dt;
      m.squash += (0 - m.squash) * Math.min(1, dt * 10);
      if (m.state === "air") {
        const prevY = m.y;
        m.vy += G * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x < 30) {
          m.x = 30;
          m.vx = Math.abs(m.vx) * 0.6;
          m.dir = 1;
        } else if (m.x > W - 30) {
          m.x = W - 30;
          m.vx = -Math.abs(m.vx) * 0.6;
          m.dir = -1;
        }
        if (m.vy > 0) {
          let landed = false;
          for (const p of plats) {
            const x0 = p.p0.x, x1 = p.p1.x;
            if (m.x < Math.min(x0, x1) || m.x > Math.max(x0, x1)) continue;
            const u = (m.x - x0) / (x1 - x0);
            const ey = lerp(p.p0.y, p.p1.y, u);
            if (prevY <= ey + 2 && m.y >= ey && !p.blocked(m.x, ey - 14)) {
              m.y = ey;
              land(m, { key: p.key, u });
              landed = true;
              break;
            }
          }
          if (!landed && m.y >= floor) {
            m.y = floor;
            land(m, null);
          }
        }
        if (m.y > H + 300) Object.assign(m, spawn());
        continue;
      }
      if (m.platform) {
        const p = plats.find((q) => q.key === m.platform.key);
        const slope = p ? Math.abs((p.p1.y - p.p0.y) / (p.p1.x - p.p0.x || 1)) : 0;
        if (!p || slope > 0.8 || m.platform.u < 0 || m.platform.u > 1) {
          m.state = "air";
          m.platform = null;
          m.vy = 0;
          continue;
        }
        m.x = lerp(p.p0.x, p.p1.x, m.platform.u);
        m.y = lerp(p.p0.y, p.p1.y, m.platform.u);
      }
      m.timer -= dt;
      if (m.state === "crouch") {
        m.squash = Math.max(m.squash, 0.2);
        if (m.timer <= 0) launch(m);
      } else if (m.timer <= 0) {
        m.aim = pickTarget(m, plats);
        m.state = "crouch";
        m.timer = 0.14;
      }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].t += dt;
      if (rings[i].t > 0.9) rings.splice(i, 1);
    }
  }

  function line(x0, y0, x1, y1) {
    mctx.beginPath();
    mctx.moveTo(x0, y0);
    mctx.lineTo(x1, y1);
    mctx.stroke();
  }

  function drawMonkey(m) {
    const [fur, dark] = m.fur;
    const air = m.state === "air";
    const rising = air && m.vy < 0;
    const crouch = m.state === "crouch";
    const breathe = air ? 0 : Math.sin(m.phase * 3) * 0.7;
    const swish = Math.sin(m.phase * 2.2) * 6 + (air ? (rising ? 8 : -6) : 0);
    mctx.save();
    mctx.translate(m.x, m.y);
    mctx.scale(m.dir * m.size * (1 + m.squash * 0.6), m.size * (1 - m.squash));
    mctx.lineCap = "round";
    mctx.strokeStyle = dark;
    mctx.lineWidth = 4.5;
    mctx.beginPath();
    mctx.moveTo(-9, -14);
    mctx.bezierCurveTo(-30, -10, -36, -34 - swish, -24, -43 - swish);
    mctx.quadraticCurveTo(-15, -47 - swish, -18, -38 - swish);
    mctx.stroke();
    mctx.lineWidth = 6;
    if (!air) {
      line(-5, -12, -7, 0);
      line(6, -12, 8, 0);
    } else if (rising) {
      line(-5, -12, -14, -4);
      line(6, -12, 2, -1);
    } else {
      line(-5, -12, -11, 2);
      line(6, -12, 13, 0);
    }
    mctx.fillStyle = fur;
    mctx.beginPath();
    mctx.ellipse(0, -21 + breathe, 12, 14, 0, 0, TAU);
    mctx.fill();
    mctx.fillStyle = FACE;
    mctx.beginPath();
    mctx.ellipse(4, -19 + breathe, 7, 9, 0, 0, TAU);
    mctx.fill();
    const hand = crouch ? [12, -9] : !air ? [11, -14] : rising ? [14, -48] : [20, -33];
    mctx.strokeStyle = fur;
    mctx.lineWidth = 5;
    line(6, -28 + breathe, hand[0], hand[1]);
    mctx.fillStyle = FACE;
    mctx.beginPath();
    mctx.arc(hand[0], hand[1], 2.6, 0, TAU);
    mctx.fill();
    mctx.fillStyle = fur;
    mctx.beginPath();
    mctx.arc(5, -40 + breathe, 12.5, 0, TAU);
    mctx.fill();
    mctx.beginPath();
    mctx.arc(-6, -42 + breathe, 5.5, 0, TAU);
    mctx.fill();
    mctx.fillStyle = FACE;
    mctx.beginPath();
    mctx.arc(-6, -42 + breathe, 3, 0, TAU);
    mctx.fill();
    mctx.beginPath();
    mctx.ellipse(10.5, -38 + breathe, 8, 7, 0, 0, TAU);
    mctx.fill();
    mctx.fillStyle = "#1a120c";
    mctx.beginPath();
    mctx.arc(12, -42 + breathe, 2.3, 0, TAU);
    mctx.fill();
    mctx.beginPath();
    mctx.arc(17, -37 + breathe, 1.2, 0, TAU);
    mctx.fill();
    mctx.restore();
  }

  function draw() {
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.drawImage(scenery, 0, 0);
    mctx.setTransform(1 / tile, 0, 0, 1 / tile, 0, 0);
    for (const r of rings) {
      const p = r.t / 0.9;
      mctx.strokeStyle = `rgba(233,246,239,${(1 - p) * 0.7})`;
      mctx.lineWidth = tile;
      mctx.beginPath();
      mctx.arc(r.x, r.y, 10 + (1 - Math.pow(1 - p, 3)) * 110, 0, TAU);
      mctx.stroke();
    }
    mctx.fillStyle = "rgba(0,0,0,0.28)";
    for (const m of monkeys) {
      if (m.platform) continue;
      const k = Math.max(0.25, 1 - (floor - m.y) / 420);
      mctx.beginPath();
      mctx.ellipse(m.x, floor + 3, 17 * m.size * k, 4 * m.size * k, 0, 0, TAU);
      mctx.fill();
    }
    for (const m of monkeys) drawMonkey(m);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(1 / 30, Math.max(0, now - last) / 1000);
    last = now;
    update(dt, getPlatforms());
    const busy = rings.length > 0 || monkeys.some((m) => m.state !== "idle");
    if (!busy && now - lastDraw < 1000 / 24 - 1) return;
    lastDraw = now;
    draw();
  }

  function leapTo(x, y) {
    if (still) return;
    rings.push({ x, y, t: 0 });
    monkeys
      .filter((m) => m.state !== "air")
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
      .slice(0, 3)
      .forEach((m, i) => {
        m.aim = { apex: true, x, y };
        m.state = "crouch";
        m.timer = 0.08 + i * 0.09;
      });
  }

  addEventListener("resize", resize);
  resize();
  if (!still) requestAnimationFrame(frame);
  return { leapTo };
}

if (supported) {
  start();
} else {
  fallback();
}

function fallback() {
  document.body.classList.add("no-hic");
  const grid = document.getElementById("fallbackGrid");
  const scroller = document.getElementById("fallback");
  canvas.querySelectorAll(".card").forEach((card) => grid.append(card));
  scroller.hidden = false;
  const jungle = createJungle(() =>
    [...grid.children].map((el) => {
      const r = el.getBoundingClientRect();
      return { key: el, p0: { x: r.left + 18, y: r.top }, p1: { x: r.right - 18, y: r.top }, blocked: () => false };
    }));
  scroller.addEventListener("click", (event) => {
    if (!event.target.closest(".card")) jungle.leapTo(event.clientX, event.clientY);
  });
}

function start() {
  const view = { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, S: 1, narrow: false };
  const cam = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, px: 0, py: 0, inside: false };
  const focus = { card: null, leaving: null, a: 0, va: 0, returnTo: null };
  let drag = null;
  let pan = null;
  let orderCounter = 0;
  let time = 0;

  const SCATTER = {
    hero: { x: -170, y: -40, z: 1, r: -1.5 },
    experience: { x: 350, y: 10, z: 0.95, r: 2 },
    codeml: { x: -650, y: -215, z: 0.86, r: -4 },
    qlabs: { x: -640, y: 250, z: 0.88, r: 3.5 },
    echoguessr: { x: 735, y: -10, z: 0.8, r: 4 },
    education: { x: -150, y: 330, z: 0.92, r: 2 },
  };
  const COLUMN = ["hero", "experience", "codeml", "qlabs", "echoguessr", "education"];

  const cards = [...canvas.querySelectorAll(".card")].map((el, i) => ({
    el,
    id: el.dataset.id,
    x: 0, y: 60, vx: 0, vy: 0, tx: 0, ty: 0,
    r: 0, vr: 0, tr: 0,
    z: 0.7, vz: 0, tz: 1,
    s: 0.6, vs: 0, ts: 1,
    alpha: 0,
    hover: 0,
    hoverTarget: 0,
    delay: 0.15 + i * 0.07,
    order: 0,
    w: el.offsetWidth,
    h: el.offsetHeight,
    t: { cx: 0, cy: 0, scale: 1, rot: 0 },
    matrix: new DOMMatrix(),
    inverse: new DOMMatrix(),
  }));
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  [...cards].sort((a, b) => SCATTER[a.id].z - SCATTER[b.id].z).forEach((c) => (c.order = ++orderCounter));
  byId.hero.order = ++orderCounter;

  function resize(pxW, pxH) {
    view.w = canvas.clientWidth;
    view.h = canvas.clientHeight;
    view.dpr = pxW / view.w;
    canvas.width = pxW;
    canvas.height = pxH;
    const wasNarrow = view.narrow;
    view.narrow = view.w < 760;
    view.S = view.narrow ? clamp((view.w - 28) / 480, 0.5, 1) : clamp(Math.min(view.w / 1820, view.h / 1040), 0.5, 1.15);
    applyLayout(wasNarrow !== view.narrow);
    wake();
  }

  new ResizeObserver(([entry]) => {
    const box = entry.devicePixelContentBoxSize?.[0];
    const pxW = box ? box.inlineSize : Math.round(entry.contentRect.width * devicePixelRatio);
    const pxH = box ? box.blockSize : Math.round(entry.contentRect.height * devicePixelRatio);
    resize(pxW, pxH);
  }).observe(canvas, { box: "device-pixel-content-box" });

  function measure() {
    for (const c of cards) {
      c.w = c.el.offsetWidth;
      c.h = c.el.offsetHeight;
    }
  }

  const cardObserver = new ResizeObserver(() => {
    applyLayout(false);
    wake();
  });
  cards.forEach((c) => cardObserver.observe(c.el));

  function applyLayout(recenter) {
    measure();
    if (!view.narrow) {
      for (const c of cards) {
        const p = SCATTER[c.id];
        Object.assign(c, { tx: p.x, ty: p.y, tz: p.z, tr: p.r });
      }
      if (recenter) cam.tx = cam.ty = 0;
      return;
    }
    let cursor = 0;
    COLUMN.forEach((id, i) => {
      const c = byId[id];
      c.tx = (i % 2 ? 1 : -1) * 10;
      c.ty = cursor + c.h / 2;
      c.tr = (i % 2 ? 1 : -1) * 1.6;
      c.tz = 1;
      cursor += c.h + 34;
    });
    if (recenter) {
      const hero = byId.hero;
      cam.tx = 0;
      cam.ty = hero.ty - hero.h / 2 - 84 / view.S + view.h / view.S / 2;
    }
  }

  function spring(o, key, vkey, target, k, d, dt) {
    const a = k * (target - o[key]) - d * o[vkey];
    o[vkey] += a * dt;
    o[key] += o[vkey] * dt;
  }

  function screenOf(c) {
    const S = view.S;
    const depth = c.z - 0.7;
    const lx = view.w / 2 + (c.x - cam.x) * S + pointer.px * depth * 70;
    const ly = view.h / 2 + (c.y - cam.y) * S + pointer.py * depth * 50;
    const ls = S * c.z * c.s;
    const isFocus = focus.card === c || focus.leaving === c;
    if (!isFocus || focus.a <= 0.001) return { cx: lx, cy: ly, scale: ls, rot: (c.r * Math.PI) / 180 };
    const fit = Math.min(1.45, (view.w * 0.92) / c.w, (view.h - 130) / c.h);
    const f = focus.a;
    return {
      cx: lerp(lx, view.w / 2, f),
      cy: lerp(ly, view.h / 2 + 8, f),
      scale: lerp(ls, fit, f),
      rot: (lerp(c.r, 0, Math.min(1, f)) * Math.PI) / 180,
    };
  }

  function drawOrder() {
    return [...cards].sort((a, b) => {
      const ta = a === focus.card || a === focus.leaving, tb = b === focus.card || b === focus.leaving;
      if (ta !== tb) return ta ? 1 : -1;
      return a.order - b.order;
    });
  }

  function hitTest(x, y) {
    const sorted = drawOrder().reverse();
    for (const c of sorted) {
      if (c.alpha < 0.5) continue;
      const p = c.inverse.transformPoint(new DOMPoint(x, y));
      if (Math.abs(p.x) <= c.w / 2 && Math.abs(p.y) <= c.h / 2) return c;
    }
    return null;
  }

  function bringToFront(c) {
    c.order = ++orderCounter;
  }

  function openCard(c, trigger) {
    if (!c || focus.card === c) return;
    closeFocus(false);
    focus.card = c;
    focus.leaving = null;
    focus.returnTo = trigger || null;
    c.el.classList.add("is-open");
    bringToFront(c);
    requestAnimationFrame(() => c.el.querySelector(".card__close")?.focus({ preventScroll: true }));
    wake();
  }

  function closeFocus(restore = true) {
    const c = focus.card;
    if (!c) return;
    c.el.classList.remove("is-open");
    const selection = getSelection();
    if (selection && c.el.contains(selection.anchorNode)) selection.removeAllRanges();
    focus.card = null;
    focus.leaving = c;
    if (restore && focus.returnTo?.isConnected) focus.returnTo.focus({ preventScroll: true });
    focus.returnTo = null;
    wake();
  }

  function update(dt) {
    time += dt;
    for (const c of cards) {
      if (time < c.delay) continue;
      if (drag?.card !== c) {
        spring(c, "x", "vx", c.tx, 120, 17, dt);
        spring(c, "y", "vy", c.ty, 120, 17, dt);
      }
      const tilt = drag?.card === c ? clamp(drag.vx * 0.012, -14, 14) : 0;
      spring(c, "r", "vr", c.tr + tilt, 160, 16, dt);
      spring(c, "z", "vz", c.tz, 90, 15, dt);
      c.ts = drag?.card === c ? 1.06 : 1 + c.hover * 0.04;
      spring(c, "s", "vs", c.ts, 260, 18, dt);
      c.alpha = Math.min(1, c.alpha + dt * 2.2);
    }

    spring(focus, "a", "va", focus.card ? 1 : 0, 170, 19, dt);
    if (focus.leaving && focus.a < 0.002) focus.leaving = null;

    const xs = cards.map((c) => c.tx), ys = cards.map((c) => c.ty);
    cam.tx = clamp(cam.tx, Math.min(...xs), Math.max(...xs));
    cam.ty = clamp(cam.ty, Math.min(...ys), Math.max(...ys));
    if (!pan) {
      spring(cam, "x", "vx", cam.tx, 90, 19, dt);
      spring(cam, "y", "vy", cam.ty, 90, 19, dt);
    }

    const ease = 1 - Math.exp(-dt * 4);
    pointer.px = reduceMotion ? 0 : lerp(pointer.px, pointer.nx, ease);
    pointer.py = reduceMotion ? 0 : lerp(pointer.py, pointer.ny, ease);

    for (const c of cards) {
      c.t = screenOf(c);
      c.matrix = new DOMMatrix().translate(c.t.cx, c.t.cy).rotate((c.t.rot * 180) / Math.PI).scale(c.t.scale);
      c.inverse = c.matrix.inverse();
    }

    const hovered = drag?.card || (pointer.inside && !pan ? hitTest(pointer.x, pointer.y) : null);
    for (const c of cards) {
      c.hoverTarget = c === hovered && (!focus.card || focus.card === c) ? 1 : 0;
      c.hover = lerp(c.hover, c.hoverTarget, 1 - Math.exp(-dt * 10));
    }
  }

  function drawCard(c) {
    if (c.alpha <= 0.01) return;
    const { cx, cy, scale, rot } = c.t;
    const { w, h } = c;
    const dpr = view.dpr;
    const isFocus = focus.card === c || focus.leaving === c;
    const dimmed = (focus.card || focus.leaving) && !isFocus ? clamp(focus.a, 0, 1) : 0;
    const lift = c.hover + (drag?.card === c ? 1 : 0) + (isFocus ? clamp(focus.a, 0, 1) : 0);
    ctx.save();
    ctx.globalAlpha = c.alpha * (1 - dimmed * 0.25);
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.shadowColor = `rgba(4,18,14,${0.3 + lift * 0.12})`;
    ctx.shadowBlur = (16 + lift * 22) * scale * dpr;
    ctx.shadowOffsetY = (8 + lift * 14) * scale * dpr;
    ctx.fillStyle = "#e9f6ef";
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 18);
    ctx.fill();
    ctx.shadowColor = "transparent";
    const cached = snapshots.get(c);
    if (cached) ctx.drawImage(cached.canvas, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // Chrome drops whole text lines from an element snapshot drawn at a transform
  // that differs from the previous frame's. So each card is drawn once at a fixed
  // scale into its own bitmap, and only the bitmaps are animated.
  const snapshots = new Map();
  const staleCards = new Set(cards);

  function snapshotScale(c) {
    return Math.min(view.dpr * 1.5, canvas.width / c.w, canvas.height / c.h);
  }

  function refreshSnapshots() {
    for (const c of cards) {
      const k = snapshotScale(c);
      const cached = snapshots.get(c);
      if (cached && cached.k === k && cached.w === c.w && cached.h === c.h && !staleCards.has(c)) continue;
      const sw = Math.ceil(c.w * k), sh = Math.ceil(c.h * k);
      ctx.reset();
      ctx.setTransform(k, 0, 0, k, 0, 0);
      try {
        ctx.drawElementImage(c.el, 0, 0, c.w, c.h, { preserveElementGeometry: true });
      } catch {
        continue;
      }
      const bitmap = cached?.canvas ?? document.createElement("canvas");
      bitmap.width = sw;
      bitmap.height = sh;
      bitmap.getContext("2d").drawImage(canvas, 0, 0, sw, sh, 0, 0, sw, sh);
      snapshots.set(c, { canvas: bitmap, k, w: c.w, h: c.h });
      staleCards.delete(c);
    }
  }

  function syncGeometry(order) {
    for (const c of order) {
      const m = c.matrix.translate(-c.w / 2, -c.h / 2);
      canvas.updateElementGeometry(c.el, { canvasTransform: m });
    }
  }

  function render(event) {
    for (const el of event?.changedElements ?? []) {
      const c = byId[el.closest(".card")?.dataset.id];
      if (c) staleCards.add(c);
    }
    refreshSnapshots();
    ctx.reset();
    ctx.imageSmoothingQuality = "high";
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    const top = focus.card || focus.leaving;
    const order = drawOrder();
    syncGeometry(order);
    for (const c of order) {
      if (c === top) continue;
      drawCard(c);
    }
    if (top) {
      ctx.fillStyle = `rgba(5,20,16,${0.55 * clamp(focus.a, 0, 1)})`;
      ctx.fillRect(0, 0, view.w, view.h);
      drawCard(top);
    }
  }

  canvas.addEventListener("paint", render);

  const jungle = createJungle(() =>
    cards
      .filter((c) => c.alpha > 0.9 && c !== focus.card && c !== focus.leaving)
      .map((c) => ({
        key: c,
        p0: c.matrix.transformPoint({ x: -c.w / 2 + 18, y: -c.h / 2 }),
        p1: c.matrix.transformPoint({ x: c.w / 2 - 18, y: -c.h / 2 }),
        blocked: (x, y) => {
          const over = hitTest(x, y);
          return over !== null && over !== c;
        },
      })));

  const near = (a, b, eps) => Math.abs(a - b) <= eps;

  function isActive() {
    if (drag || pan || focus.leaving) return true;
    if (cards.some((c) => time < c.delay || c.alpha < 1)) return true;
    if (!near(pointer.px, reduceMotion ? 0 : pointer.nx, 0.0008) || !near(pointer.py, reduceMotion ? 0 : pointer.ny, 0.0008)) return true;
    if (!near(cam.x, cam.tx, 0.05) || !near(cam.y, cam.ty, 0.05) || !near(cam.vx, 0, 0.05) || !near(cam.vy, 0, 0.05)) return true;
    if (!near(focus.a, focus.card ? 1 : 0, 0.001) || !near(focus.va, 0, 0.01)) return true;
    return cards.some((c) =>
      !near(c.x, c.tx, 0.05) || !near(c.y, c.ty, 0.05) || !near(c.vx, 0, 0.05) || !near(c.vy, 0, 0.05) ||
      !near(c.r, c.tr, 0.005) || !near(c.vr, 0, 0.01) || !near(c.z, c.tz, 0.0005) || !near(c.vz, 0, 0.001) ||
      !near(c.s, c.ts, 0.0005) || !near(c.vs, 0, 0.001) || !near(c.hover, c.hoverTarget, 0.002));
  }

  let running = false;
  let last = 0;

  function wake() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(1 / 30, Math.max(0, now - last) / 1000);
    last = now;
    update(dt);
    canvas.requestPaint();
    if (isActive()) requestAnimationFrame(frame);
    else running = false;
  }

  function toWorld(x, y) {
    return { x: (x - view.w / 2) / view.S + cam.x, y: (y - view.h / 2) / view.S + cam.y };
  }

  function updatePointer(event) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.nx = (event.clientX / view.w) * 2 - 1;
    pointer.ny = (event.clientY / view.h) * 2 - 1;
    pointer.inside = true;
    wake();
  }

  canvas.addEventListener("pointerdown", (event) => {
    updatePointer(event);
    if (event.button !== 0) return;
    if (event.target.closest(INTERACTIVE)) return;
    const card = hitTest(event.clientX, event.clientY);
    if (focus.card) {
      if (card !== focus.card) closeFocus();
      return;
    }
    if (card && !(event.pointerType === "touch" && view.narrow)) {
      const w = toWorld(event.clientX, event.clientY);
      drag = { card, ox: w.x - card.x, oy: w.y - card.y, sx: event.clientX, sy: event.clientY, lt: performance.now(), vx: 0, vy: 0, moved: false };
      bringToFront(card);
      document.body.style.cursor = "grabbing";
    } else {
      pan = { sx: event.clientX, sy: event.clientY, cx: cam.x, cy: cam.y, moved: false, card };
      canvas.style.cursor = "grabbing";
    }
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", (event) => {
    updatePointer(event);
    if (drag) {
      const now = performance.now();
      const dtp = Math.max(1, now - drag.lt) / 1000;
      const w = toWorld(event.clientX, event.clientY);
      const nx = w.x - drag.ox, ny = w.y - drag.oy;
      drag.vx = lerp(drag.vx, (nx - drag.card.x) / dtp, 0.4);
      drag.vy = lerp(drag.vy, (ny - drag.card.y) / dtp, 0.4);
      drag.card.x = nx;
      drag.card.y = ny;
      drag.lt = now;
      if (Math.hypot(event.clientX - drag.sx, event.clientY - drag.sy) > 4) drag.moved = true;
    } else if (pan) {
      cam.x = pan.cx - (event.clientX - pan.sx) / view.S;
      cam.y = pan.cy - (event.clientY - pan.sy) / view.S;
      cam.tx = cam.x;
      cam.ty = cam.y;
      if (Math.hypot(event.clientX - pan.sx, event.clientY - pan.sy) > 4) pan.moved = true;
    }
  });

  function endPointer() {
    if (drag) {
      const c = drag.card;
      if (drag.moved) {
        c.tx = c.x + clamp(drag.vx, -1800, 1800) * 0.08;
        c.ty = c.y + clamp(drag.vy, -1800, 1800) * 0.08;
        c.vx = 0;
        c.vy = 0;
      } else {
        openCard(c);
      }
      drag = null;
      document.body.style.cursor = "";
    }
    if (pan) {
      if (!pan.moved && pan.card) openCard(pan.card);
      else if (!pan.moved) jungle.leapTo(pan.sx, pan.sy);
      pan = null;
      canvas.style.cursor = "";
    }
  }

  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  document.addEventListener("pointerleave", () => {
    pointer.inside = false;
    wake();
  });
  document.addEventListener("mouseout", (event) => {
    if (!event.relatedTarget) {
      pointer.inside = false;
      wake();
    }
  });

  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    if (focus.card) return;
    cam.tx += event.deltaX / view.S;
    cam.ty += event.deltaY / view.S;
    wake();
  }, { passive: false });

  canvas.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='close']")) closeFocus();
  });

  canvas.addEventListener("focusin", (event) => {
    const el = event.target.closest(".card");
    if (!el) return;
    const c = byId[el.dataset.id];
    bringToFront(c);
    if (!focus.card && (c.t.cx < 0 || c.t.cx > view.w || c.t.cy < 0 || c.t.cy > view.h)) {
      cam.tx = c.tx;
      cam.ty = c.ty;
    }
    wake();
  });

  addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeFocus();
  });

  setTimeout(() => {
    const hero = byId.hero;
    if (!hero.el.contains(document.elementFromPoint(hero.t.cx, hero.t.cy)))
      console.warn("HTML-in-Canvas paints but clicks don't reach the cards. Also enable chrome://flags/#enable-experimental-web-platform-features");
  }, 2500);

  resize(Math.round(canvas.clientWidth * view.dpr), Math.round(canvas.clientHeight * view.dpr));
  applyLayout(true);
  wake();
}
