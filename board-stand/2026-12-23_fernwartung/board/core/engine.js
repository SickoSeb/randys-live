/* RANDY'S PIZZA – Digital Menu Board Engine
   Alle Bewegungen sind eine Funktion der Zeit -> alle Bildschirme laufen synchron
   über die Uhrzeit und können 1:1 als Video gerendert werden. */
(function () {
'use strict';
let R = window.RANDY, I = R.info;
const CFG = window.RANDY_CONFIG || {};
const Q = new URLSearchParams(location.search);
const SCREEN = (Q.get('screen') || document.body.dataset.screen || 'mitte').toLowerCase();
const RENDER = Q.has('render');
/* Leicht-Modus: ohne bewegte Unschärfen und Schatten, für schwache Rechner. Ein über ?leicht=1 oder config.js (leicht: true). */
const LEICHT = (Q.has('leicht') || CFG.leicht === true) && !RENDER;
const W = 1920, H = 1080;
let LITE = false;

/* ---------------- Mathe ---------------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const E = {
  lin: t => t,
  out: t => 1 - Math.pow(1 - t, 3),
  out5: t => 1 - Math.pow(1 - t, 5),
  in: t => t * t * t,
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  back: t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  expo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  sine: t => .5 - Math.cos(Math.PI * t) / 2
};
const prog = (t, a, len, e = 'out') => E[e](clamp((t - a) / len));
const mix = (a, b, k) => a + (b - a) * k;
function rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
const eu = v => v.toFixed(2).replace('.', ',');
const IMG = p => /^(https?:|data:)/.test(p) ? p : 'img/' + p + (/^[pc]\//.test(p) ? '.webp' : '.jpg');
const CUT = p => { const m = /^x\/(\d+)$/.exec(p || ''); return m && +m[1] >= 29 && +m[1] <= 71 ? 'c/' + m[1] : null; };
/* Pizza sauber rund: je Foto Mittelpunkt und Radius der echten Pizza (Anteil der Bildbreite).
   Damit wird nur die Pizza gezeigt, kein Schieferrand, nichts abgeschnitten. */
const PZFIT = {"p/01":[0.5003,0.5033,0.4767],"p/02":[0.5,0.49,0.452],"p/08":[0.4997,0.5063,0.4731],"p/09":[0.505,0.5157,0.4646],"p/10":[0.5073,0.5057,0.4748],"p/11":[0.5063,0.509,0.4705],"p/12":[0.503,0.5003,0.4771],"p/13":[0.5113,0.514,0.4675],"p/14":[0.503,0.509,0.4705],"p/15":[0.5047,0.5137,0.4639],"p/16":[0.504,0.5167,0.4616],"p/17":[0.4993,0.509,0.4744],"p/18":[0.5053,0.5053,0.4735],"p/19":[0.504,0.517,0.4626],"p/20":[0.4997,0.5147,0.4649],"p/21":[0.506,0.5023,0.4741],"p/22":[0.5047,0.5157,0.4666],"p/23":[0.5107,0.5013,0.4695],"p/24":[0.506,0.5017,0.4735],"p/25":[0.5007,0.5003,0.4758],"p/26":[0.4997,0.494,0.4748],"p/27":[0.501,0.486,0.4682],"p/28":[0.5003,0.4997,0.481],"p/73":[0.5003,0.502,0.4715]};
const pzFit = src => PZFIT[src] || null;
/* Hintergrund fuer ein rundes Element der Groesse S (px) */
function pzBg(src, S) {
  const f = pzFit(src); if (!f) return `url(${IMG(src)}) center/cover no-repeat`;
  const D = S / (2 * f[2]);
  return `url(${IMG(src)}) ${(S / 2 - f[0] * D).toFixed(1)}px ${(S / 2 - f[1] * D).toFixed(1)}px/${D.toFixed(1)}px ${D.toFixed(1)}px no-repeat`;
}
/* <img> in einem runden Rahmen (overflow:hidden) passend setzen, Groesse in % */
function pzImg(im, src) {
  const f = pzFit(src); if (!f) return;
  const D = 100 / (2 * f[2]);
  im.style.position = 'absolute'; im.style.maxWidth = 'none'; im.style.objectFit = 'fill';
  im.style.width = D.toFixed(2) + '%'; im.style.height = D.toFixed(2) + '%';
  im.style.left = (50 - f[0] * D).toFixed(2) + '%'; im.style.top = (50 - f[1] * D).toFixed(2) + '%';
}

/* ---------------- DOM ---------------- */
function el(tag, cls, parent, html, style) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (style) Object.assign(e.style, style);
  if (parent) parent.appendChild(e);
  return e;
}
function A(e, a, d = 0, l = .8, extra) { e.dataset.a = a; e.dataset.d = d; e.dataset.l = l; if (extra) Object.assign(e.dataset, extra); return e; }
function pos(e, x, y, w, h) { const s = e.style; s.left = x + 'px'; s.top = y + 'px'; if (w != null) s.width = w + 'px'; if (h != null) s.height = h + 'px'; return e; }
function words(parent, text, anim, d0, step, cls) {
  const out = [];
  text.split(' ').forEach((w, i) => {
    const s = el('span', cls || '', parent, w);
    s.style.display = 'inline-block'; s.style.marginRight = '.22em';
    A(s, anim, d0 + i * step, .7); out.push(s);
  });
  return out;
}
const ODER = s => String(s).replace(/ oder /g, ' <span style="display:inline-block;background:#E41951;color:#F3E7D1;border-radius:6px;padding:0 .35em;margin:0 .15em;font-size:.82em;letter-spacing:.06em;text-transform:uppercase;line-height:1.35">oder</span> ');
function twoTone(parent, text, d0) { const w = String(text).split(' '); if (w.length < 2) return words(parent, text, 'up', d0, .1); words(parent, w.slice(0, -1).join(' '), 'up', d0, .1); return words(parent, w[w.length - 1], 'up', d0 + .1 * (w.length - 1), .1, 'red'); }
const ICON = {
  check: '<svg viewBox="0 0 24 24" class="ico"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  phone: '<svg viewBox="0 0 24 24" class="ico"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2"/></svg>',
  bag: '<svg viewBox="0 0 24 24" class="ico"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
  scooter: '<svg viewBox="0 0 24 24" class="ico"><circle cx="6" cy="17" r="2.5"/><circle cx="18" cy="17" r="2.5"/><path d="M8.5 17h7M14 17l-2-7h-3M12 10h4l2.5 7M16 6h3v4"/></svg>',
  clock: '<svg viewBox="0 0 24 24" class="ico"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  cam: '<svg viewBox="0 0 24 24" class="ico"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".6"/></svg>',
  flame: '<svg viewBox="0 0 24 24" class="ico"><path d="M12 3c1 4 5 5.5 5 10a5 5 0 01-10 0c0-2.5 1.5-3.5 2-5 1 1.5 1.5 2 2 2 0-3-1-5 1-7z"/></svg>'
};
function star(fill = 1, size = 64) {
  const id = 'g' + Math.round(fill * 100) + '_' + Math.floor(Math.random() * 1e6);
  return `<svg viewBox="0 0 24 24" style="width:${size}px;height:${size}px"><defs><linearGradient id="${id}"><stop offset="${fill * 100}%" stop-color="#FBBC04"/><stop offset="${fill * 100}%" stop-color="rgba(255,255,255,.18)"/></linearGradient></defs><path fill="url(#${id})" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6-4.9-4.5 6.6-.8z"/></svg>`;
}

/* ---------------- Generischer Animator ---------------- */
function animate(root, t, dur, exitLen) {
  const list = root._anims || (root._anims = Array.from(root.querySelectorAll('[data-a]')).map(e => ({
    e, a: e.dataset.a, d: +e.dataset.d || 0, l: +e.dataset.l || .8, base: e.dataset.t || '',
    ease: e.dataset.e || (e.dataset.a === 'pop' ? 'back' : e.dataset.a === 'slam' ? 'expo' : 'out'),
    x: e.dataset.x != null ? +e.dataset.x : null, noexit: e.dataset.n === '1'
  })));
  for (const o of list) {
    const k = prog(t, o.d, o.l, o.ease);
    const xo = o.noexit ? 0 : prog(t, dur - (o.x != null ? o.x : exitLen), .55, 'in');
    let tr = '', op = k * (1 - xo), f = '', cp = '';
    switch (o.a) {
      case 'up': tr = `translateY(${(1 - k) * 80 - xo * 50}px)`; break;
      case 'down': tr = `translateY(${-(1 - k) * 80 + xo * 50}px)`; break;
      case 'left': tr = `translateX(${-(1 - k) * 140 - xo * 90}px)`; break;
      case 'right': tr = `translateX(${(1 - k) * 140 + xo * 90}px)`; break;
      case 'zoom': tr = `scale(${mix(.72, 1, k) * (1 + xo * .12)})`; break;
      case 'pop': tr = `scale(${Math.max(0, k) * (1 - xo * .3)})`; op = clamp(k * 3) * (1 - xo); break;
      case 'slam': tr = `scale(${mix(2.6, 1, k)})`; op = clamp(k * 1.6) * (1 - xo); break;
      case 'blur': tr = `scale(${1.1 - .1 * k})`; f = `blur(${(1 - k) * 18 + xo * 14}px)`; break;
      case 'flipY': tr = `perspective(1600px) rotateY(${(1 - k) * 78 - xo * 78}deg)`; op = clamp(k * 2.5) * (1 - clamp(xo * 1.4)); break;
      case 'flipX': tr = `perspective(1400px) rotateX(${-(1 - k) * 80 + xo * 80}deg)`; op = clamp(k * 2.5) * (1 - clamp(xo * 1.4)); break;
      case 'mask': cp = `inset(-10% ${(1 - k) * 100}% -10% ${xo * 100}%)`; op = 1; break;
      case 'fade': break;
    }
    const s = o.e.style;
    // eigene Grafikebene nur, solange sich das Element wirklich bewegt
    const wc = t > o.d - .3 && t < o.d + o.l + .1 || t > dur - (o.x != null ? o.x : exitLen) - .3;
    if (wc !== o._w) s.willChange = (o._w = wc) ? 'transform,opacity' : 'auto';
    const so = op.toFixed(3), st = (o.base + ' ' + tr).trim();
    if (so !== o._o) s.opacity = o._o = so;
    if (st !== o._t) s.transform = o._t = st;
    if (!LEICHT && (f || o.a === 'blur')) s.filter = f;
    if (cp && cp !== o._c) s.clipPath = o._c = cp;
  }
}


/* ---------------- Produktbild (Freisteller mit Schatten) ---------------- */
function prodImg(parent, src, x, y, w, h, opt = {}) {
  const c = CUT(src);
  if (!c && pzFit(src) && !opt.poster) {
    const S = Math.min(w, h), rd = el('div', '', parent);
    rd.style.cssText = `position:absolute;left:${x + (w - S) / 2}px;top:${y + (h - S) / 2}px;width:${S}px;height:${S}px;border-radius:50%;overflow:hidden;box-shadow:0 18px 36px rgba(0,0,0,.55)`;
    const im = el('img', '', rd); im.src = IMG(src); pzImg(im, src);
    return rd;
  }
  if (!c || opt.poster) {
    const im = el('img', opt.poster ? '' : 'softsq', parent); im.src = IMG(src);
    im.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;object-fit:cover;border-radius:${opt.poster ? 16 : 0}px`;
    return im;
  }
  const g = el('div', '', parent); g.style.cssText = `position:absolute;left:${x + w * .08}px;top:${y + h * .1}px;width:${w * .84}px;height:${h * .8}px;border-radius:50%;background:radial-gradient(circle,rgba(228,25,81,.30),rgba(228,25,81,0) 66%)`;
  const sh = el('div', '', parent); sh.style.cssText = `position:absolute;left:${x + w * .18}px;top:${y + h * .86}px;width:${w * .64}px;height:${h * .09}px;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.75),rgba(0,0,0,0) 70%)`;
  const im = el('img', '', parent); im.src = IMG(c);
  im.style.cssText = `position:absolute;left:${x + w * .06}px;top:${y + h * .04}px;width:${w * .88}px;height:${h * .86}px;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 18px 22px rgba(0,0,0,.55))`;
  return im;
}

/* ---------------- Menü-Kompositionen (eigene Produktbilder statt Plakat) ---------------- */
const COMBO = {
  kids: [{ i: 'p/19', pz: 1, x: 44, y: 60, w: 62 }, { i: 'c/53', x: 82, y: 70, w: 30 }, { gift: 1, x: 18, y: 80, w: 24 }],
  sweetsingle: [{ i: 'p/12', pz: 1, x: 42, y: 56, w: 66 }, { i: 'c/46', x: 84, y: 70, w: 20 }, { i: 'c/63', x: 18, y: 84, w: 30 }],
  single: [{ i: 'p/16', pz: 1, x: 44, y: 50, w: 62 }, { i: 'c/48', x: 86, y: 66, w: 18 }, { i: 'c/30', x: 22, y: 84, w: 34 }, { i: 'c/58', x: 66, y: 88, w: 32 }, { oder: 1, x: 44, y: 90, w: 13 }],
  netflix: [{ i: 'p/15', pz: 1, x: 32, y: 44, w: 54 }, { i: 'p/10', pz: 1, x: 64, y: 54, w: 54 }, { i: 'c/46', x: 84, y: 74, w: 16 }, { i: 'c/49', x: 95, y: 78, w: 16 }, { i: 'c/64', x: 14, y: 84, w: 24 }, { i: 'c/68', x: 42, y: 90, w: 30 }],
  maedels: [{ i: 'p/17', pz: 1, x: 32, y: 44, w: 54 }, { i: 'p/28', pz: 1, x: 64, y: 54, w: 54 }, { i: 'c/56', x: 84, y: 74, w: 15 }, { i: 'c/57', x: 95, y: 78, w: 15 }, { i: 'c/31', x: 18, y: 86, w: 32 }, { i: 'c/58', x: 52, y: 90, w: 30 }, { oder: 1, x: 35, y: 93, w: 12 }],
  maenner: [{ i: 'p/16', pz: 1, x: 30, y: 44, w: 56 }, { i: 'p/22', pz: 1, x: 62, y: 54, w: 56 }, { i: 'c/55', x: 74, y: 76, w: 14 }, { i: 'c/55', x: 83, y: 79, w: 14 }, { i: 'c/55', x: 92, y: 76, w: 14 }, { i: 'c/55', x: 88, y: 88, w: 14 }, { i: 'c/33', x: 16, y: 86, w: 30 }, { i: 'c/58', x: 46, y: 92, w: 28 }, { oder: 1, x: 31, y: 94, w: 12 }],
  lunch: [{ i: 'p/19', pz: 1, x: 42, y: 54, w: 70 }, { i: 'c/46', x: 86, y: 72, w: 22 }]
};
function comboFor(m) { const k = (m && (m.id || '')).toLowerCase(); return COMBO[k] || (/kid/.test(k) ? COMBO.kids : null); }
function combo(parent, spec, Wb, Hb, anim, d0 = 0) {
  const box = el('div', 'abs', parent); pos(box, 0, 0, Wb, Hb);
  const items = spec.slice().sort((a, b) => a.y - b.y);
  const out = [];
  items.forEach((it, n) => {
    const w = it.w / 100 * Wb;
    const wrap = el('div', 'abs', box);
    if (it.pz) {
      pos(wrap, it.x / 100 * Wb - w / 2, it.y / 100 * Hb - w / 2, w, w);
      const sh = el('div', '', wrap); sh.style.cssText = 'position:absolute;left:-2%;right:-2%;top:52%;height:56%;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.8),rgba(0,0,0,0) 70%)';
      const tl = pizzaCanvas(wrap, it.i, w, [], it.i + '|combo|' + Math.round(w));
      wrap.style.zIndex = 20;
      wrap._spin = tl;
    } else if (it.oder) {
      pos(wrap, it.x / 100 * Wb - w / 2, it.y / 100 * Hb - w * .3, w, w * .6); wrap.style.zIndex = 50;
      wrap.innerHTML = `<div class="osw" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#E41951;color:#F3E7D1;border-radius:999px;font-weight:600;letter-spacing:.12em;font-size:${(w * .26).toFixed(0)}px;box-shadow:0 10px 24px rgba(0,0,0,.6),0 0 0 3px #F3E7D1">ODER</div>`;
    } else if (it.gift) {
      pos(wrap, it.x / 100 * Wb - w / 2, it.y / 100 * Hb - w, w, w); wrap.style.zIndex = 30;
      wrap.innerHTML = `<div style="position:absolute;left:8%;right:8%;top:30%;bottom:0;background:linear-gradient(160deg,#ff2d63,#a50c38);border-radius:8px;box-shadow:0 14px 24px rgba(0,0,0,.5)"></div>
        <div style="position:absolute;left:2%;right:2%;top:22%;height:16%;background:linear-gradient(160deg,#ff4f7f,#c4103f);border-radius:6px"></div>
        <div style="position:absolute;left:44%;width:12%;top:22%;bottom:0;background:#F3E7D1"></div>
        <div style="position:absolute;left:28%;width:20%;top:6%;height:18%;border:5px solid #F3E7D1;border-radius:50% 50% 0 50%;transform:rotate(20deg)"></div>
        <div style="position:absolute;left:52%;width:20%;top:6%;height:18%;border:5px solid #F3E7D1;border-radius:50% 50% 50% 0;transform:rotate(-20deg)"></div>`;
    } else {
      pos(wrap, it.x / 100 * Wb - w / 2, it.y / 100 * Hb - w * 1.25, w, w * 1.25);
      const sh = el('div', '', wrap); sh.style.cssText = 'position:absolute;left:10%;right:10%;bottom:-4%;height:12%;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.8),rgba(0,0,0,0) 70%)';
      const im = el('img', '', wrap); im.src = IMG(it.i); im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 12px 16px rgba(0,0,0,.6))';
    }
    if (anim) A(wrap, it.pz ? 'zoom' : 'down', d0 + n * .12, .7);
    out.push(wrap);
  });
  return { box, update(t) { out.forEach((w, i) => { if (w._spin) w._spin.style.transform = `rotate(${(t * (8 + i * 3)).toFixed(3)}deg)`; }); } };
}

/* ---------------- Pizza (Draufsicht) ----------------
   23.12.2026: Pizza wird EINMAL fertig gemalt (Boden, Zutaten, Schatten) und danach nur noch als ein Bild gedreht.
   Vorher drehten sich bis zu 60 einzelne Ebenen, die in jedem Bild neu sortiert wurden: das hat geruckelt. */
const BACK = new Map();
function schaerfe() { return Math.max(1, Math.min(innerWidth / W, innerHeight / H) || 1) * 1.15; }
function maleBoden(g, src, N) {
  const im = pizzaBild(src), f = pzFit(src) || [.5, .5, .5], bw = im.naturalWidth; if (!bw) return false;
  g.save(); g.beginPath(); g.arc(N / 2, N / 2, N / 2 - .5, 0, 6.2832); g.clip();
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, (f[0] - f[2]) * bw, (f[1] - f[2]) * bw, 2 * f[2] * bw, 2 * f[2] * bw, 0, 0, N, N);
  g.restore(); return true;
}
const PBILD = {};
function pizzaBild(src) { if (!PBILD[src]) { const im = PBILD[src] = new Image(); im.src = IMG(src); } return PBILD[src]; }
const fertig = im => im.complete ? Promise.resolve() : new Promise(r => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); });
function pizzaCanvas(parent, src, size, bills, key) {
  const N = Math.min(1500, Math.round(size * schaerfe()));
  const cv = el('canvas', 'spin', parent); cv.width = cv.height = N;
  const id = key + '|' + N, da = BACK.get(id), g = cv.getContext('2d');
  if (da) { g.drawImage(da, 0, 0); BACK.delete(id); BACK.set(id, da); return cv; }
  const male = () => {
    const c = document.createElement('canvas'); c.width = c.height = N; const h = c.getContext('2d'), q = N / size;
    if (!maleBoden(h, src, N)) return;
    h.setTransform(q, 0, 0, q, 0, 0); h.imageSmoothingQuality = 'high';
    bills.slice().sort((m, n) => m.v - n.v).forEach(B => {
      const im = B.im, iw = im.naturalWidth, ih = im.naturalHeight; if (!iw) return;
      const X = size / 2 + B.u, Y = size / 2 + B.v, z = Math.min(B.s / iw, B.s / ih), w = iw * z, hh = ih * z;
      h.globalAlpha = .7; h.drawImage(SHADOW, X - B.s * .55, Y - B.s * .4, B.s * 1.1, B.s * .8); h.globalAlpha = 1;
      h.save(); h.translate(X, Y + B.s * .1); h.scale(B.flip, B.sy); h.rotate(B.rot * Math.PI / 180); h.drawImage(im, -w / 2, -hh, w, hh); h.restore();
    });
    BACK.set(id, c); if (BACK.size > 14) { const alt = BACK.keys().next().value; BACK.get(alt).width = 0; BACK.delete(alt); }
    g.clearRect(0, 0, N, N); g.drawImage(c, 0, 0);
  };
  const alle = [pizzaBild(src)].concat(bills.map(B => B.im));
  if (alle.every(i => i.complete)) male(); else { const p = Promise.all(alle.map(fertig)).then(male); if (RENDER) pending.push(p); }
  return cv;
}
function pizza3d(parent, src, size, cx, cy, opt = {}) {
  const w = el('div', 'pz', parent); pos(w, cx - size / 2, cy - size / 2, size, size);
  const glow = opt.glow !== false ? el('div', 'glow', w) : null;
  const sh = el('div', 'shadow', w);
  const tilt = el('div', 'tilt', w);
  if (opt.plate !== false) el('div', 'ptop', el('div', 'plate', tilt));
  const rec3d = opt.ing && typeof RECIPE !== 'undefined' && RECIPE[opt.ing] && !/^(capo|cheese)$/.test(opt.ing) && window.ING ? RECIPE[opt.ing] : null;
  if (rec3d) src = 'p/18';
  const bills = [];
  if (rec3d) {
    const r = rng(size * 7 + (opt.seed || 1) * 131), P = [];
    Object.entries(rec3d).forEach(([cat, n]) => { const L = ingImgs(cat); for (let i = 0; i < n && L.length; i++) P.push({ cat, im: L[Math.floor(r() * L.length)] }); });
    const N = P.length, GA = Math.PI * (3 - Math.sqrt(5));
    for (let i = P.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
    P.forEach((p, i) => {
      const rr = Math.sqrt((i + .5) / N) * .80 * size / 2, a = i * GA + r() * .5, u = Math.cos(a) * rr, v = Math.sin(a) * rr;
      const s = (ING_CM[p.cat] || 3) / 32 * size * (.78 + r() * .25);
      bills.push({ im: p.im, u, v, s, sy: ING_FLAT[p.cat] || .86, flip: r() < .5 ? -1 : 1, rot: (r() - .5) * 6 });
    });
  }
  const spinEl = pizzaCanvas(tilt, src, size, bills, [src, opt.ing || '', size, opt.seed || 1].join('|'));
  el('div', 'shine', tilt);
  const steam = [], sw = size * .5;
  if (opt.steam) for (let i = 0; i < 3; i++) { const s = el('div', 'steam', w); pos(s, size / 2 - sw / 2 + (i - 1) * size * .16, size * .25, sw, sw * .7); steam.push(s); }
  const spin = opt.spin != null ? opt.spin : 9; // Draufsicht (Sebastian 12.11.2026): nie kippen
  const seed = opt.seed || 1;
  return {
    el: w, tilt,
    update(t, extra = {}) {
      spinEl.style.transform = `rotate(${((opt.rot0 || 0) + t * spin + (extra.spinAdd || 0)).toFixed(3)}deg)`;
      const li = extra.lift || 0;
      sh.style.transform = `translateY(${(li * 40).toFixed(2)}px) scale(${(1 - li * .25).toFixed(4)})`;
      sh.style.opacity = (1 - li * .5).toFixed(3);
      if (glow) glow.style.opacity = ((.75 + Math.sin(t * 1.6 + seed) * .25) * (extra.glow != null ? extra.glow : 1)).toFixed(3);
      steam.forEach((s, i) => {
        const P = 4.2, a = ((t + i * 1.4) % P) / P;
        s.style.transform = `translate(${(Math.sin(t * .9 + i * 2) * size * .12).toFixed(2)}px,${(-a * size * .55).toFixed(2)}px)`;
        s.style.opacity = (Math.sin(Math.PI * a) * .55 * (extra.steam != null ? extra.steam : 1)).toFixed(3);
      });
    }
  };
}

/* ---------------- Hintergrund-Effekte (Glut-Funken) ---------------- */
const fx = { canvas: null, ctx: null, sprite: null, parts: [] };
function initFx(stage) {
  const c = el('canvas', 'layer', null); c.id = 'fx'; c.width = W / 2; c.height = H / 2; c.style.width = W + 'px'; c.style.height = H + 'px';
  stage.appendChild(c); fx.canvas = c; fx.ctx = c.getContext('2d'); fx.ctx.setTransform(.5, 0, 0, .5, 0, 0);
  const sp = document.createElement('canvas'); sp.width = sp.height = 64; const g = sp.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(.18, 'rgba(255,170,60,.95)'); gr.addColorStop(.45, 'rgba(228,60,30,.35)'); gr.addColorStop(1, 'rgba(228,25,81,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); fx.sprite = sp;
  const r = rng(4242);
  for (let i = 0; i < 170; i++) fx.parts.push({ x: r() * W, sp: 35 + r() * 110, s: 4 + r() * 12, ph: r(), amp: 10 + r() * 40, f: .3 + r() * .9, dr: (r() - .5) * 30, fl: r() * 20 });
}
function drawFx(T, amount, x0 = 0, x1 = W, shift = 0) {
  const c = fx.ctx; c.clearRect(0, 0, W, H);
  if (amount <= 0) return;
  c.globalCompositeOperation = 'lighter';
  const n = Math.round(((x1 - x0) > W ? 170 : 110) * Math.min(1, amount) * (LITE ? .35 : 1));
  for (let i = 0; i < n; i++) {
    const p = fx.parts[i];
    const P = (H + 160) / p.sp, age = ((T + p.ph * P) % P);
    const y = H + 60 - age * p.sp;
    let x = x0 + ((p.x / W * (x1 - x0) + p.dr * age) % (x1 - x0) + (x1 - x0)) % (x1 - x0) + Math.sin(T * p.f + p.ph * 6.28) * p.amp;
    const life = Math.sin(Math.PI * age / P);
    const fl = .55 + .45 * Math.sin(T * 9 + p.fl);
    c.globalAlpha = clamp(life * fl * Math.min(1, amount) * .9);
    const s = p.s * (.6 + .4 * life);
    x -= shift; if (x < -40 || x > W + 40) continue;
    c.drawImage(fx.sprite, x - s, y - s, s * 2, s * 2);
  }
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
}

/* =====================================================================
   SZENEN – MITTE (16:9, 15 Minuten Programm)
   ===================================================================== */
const S = {};
const shared = { tickerOn: true };

function bigOutline(root, text, y, size, speed, dir) {
  const o = el('div', 'outline abs', root, (text + '   ').repeat(6));
  o.style.fontSize = size + 'px'; o.style.top = y + 'px';
  return { update(t) { o.style.transform = `translateX(${(dir > 0 ? -1400 : -200) + dir * t * speed}px)`; } };
}

function priceTiles(parent, prices, d0) {
  const box = el('div', 'prices', parent);
  const rs = [44, 56, 68];
  prices.forEach((p, i) => {
    const tl = el('div', 'ptile', box);
    el('div', 'sz', tl, I.sizes[i]);
    const bar = el('div', '', tl); bar.style.cssText = `width:${rs[i]}px;height:4px;border-radius:2px;background:#E41951;margin:8px 0 4px`;
    const [a, b] = eu(p).split(',');
    el('div', 'pr', tl, `${a},${b}<small>€</small>`);
    A(tl, 'flipX', d0 + i * .12, .8);
  });
  return box;
}

function chips(parent, desc, d0) {
  const parts = desc.split(/,\s*|\s&\s/).map(s => s.trim()).filter(Boolean).slice(0, 7);
  const box = el('div', '', parent); box.style.maxWidth = '820px';
  parts.forEach((p, i) => A(el('span', 'chip', box, p), 'pop', d0 + i * .09, .6));
  return box;
}

/* ---- Winterzauber: Schnee, Kaminlicht, Frost (alles über die Zeit t, also auch als Video renderbar) ---- */
function winterFx(root) {
  const fire = el('div', 'abs', root); pos(fire, 0, 0, W, H);
  fire.style.cssText += ';pointer-events:none;z-index:1;background:radial-gradient(ellipse 62% 58% at 74% 108%, rgba(255,150,50,.42), rgba(255,95,25,.14) 46%, rgba(0,0,0,0) 72%),radial-gradient(ellipse 40% 35% at 8% 100%, rgba(255,120,40,.22), rgba(0,0,0,0) 70%)';
  const frost = el('div', 'abs', root); pos(frost, 0, 0, W, H);
  frost.style.cssText += ';pointer-events:none;z-index:30;box-shadow:inset 0 0 180px 50px rgba(205,228,255,.20)';
  const cv = el('canvas', 'abs', root); cv.width = W / 2; cv.height = H / 2; pos(cv, 0, 0, W, H); cv.style.zIndex = 31; cv.style.pointerEvents = 'none';
  const g = cv.getContext('2d'), r = rng(77), F = []; g.setTransform(.5, 0, 0, .5, 0, 0);
  for (let i = 0; i < 190; i++) F.push({ x: r() * W, y: r() * H, s: 1.4 + r() * 4.8, v: 28 + r() * 74, w: r() * 6.283, a: .4 + r() * .55 });
  return {
    update(t, out = 0) {
      fire.style.opacity = ((.78 + .22 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1)) * (1 - out)).toFixed(3);
      g.clearRect(0, 0, W, H); g.fillStyle = '#ffffff';
      for (const f of F) {
        const y = (f.y + t * f.v) % (H + 20) - 10, x = f.x + Math.sin(t * .8 + f.w) * 28;
        g.globalAlpha = f.a * (1 - out * .6); g.beginPath(); g.arc(x, y, f.s, 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
    }
  };
}

/* ---- Produkt-Held ---- */
S.hero = (o) => {
  const it = o.item, dur = o.dur || 14;
  return {
    dur, embers: .9, glow: [1330, 560, .9], ticker: true,
    build(root) {
      this.o1 = bigOutline(root, it.name, 70, 300, 22, 1);
      this.o2 = bigOutline(root, o.kickerShort || 'Randy’s', 610, 300, 18, -1);
      this.pz = pizza3d(root, it.img, 780, 1420, 560, { steam: true, tilt: 58, spin: 8, seed: it.name.length });
      const col = el('div', 'abs', root); pos(col, 110, 120, 880);
      col.style.display = 'flex'; col.style.flexDirection = 'column'; col.style.gap = '22px';
      A(el('div', 'kicker', col, o.kicker), 'left', .25, .7);
      const nm = el('div', 'anton', col); nm.style.fontSize = (it.name.length > 13 ? 128 : 156) + 'px';
      words(nm, it.name, 'up', .35, .1);
      const tagRow = el('div', '', col); tagRow.style.display = 'flex'; tagRow.style.gap = '14px';
      if (o.tag || it.tag) A(el('span', 'pill red', tagRow, o.tag || it.tag), 'pop', .8, .6);
      if (o.tag2) A(el('span', 'pill line', tagRow, o.tag2), 'pop', .95, .6);
      if (it.desc) chips(col, it.desc, 1.0);
      if (o.line) A(el('div', 'osw', col, o.line), 'up', 1.0, .7).style.cssText += ';font-size:44px;font-weight:500;color:#F3E7D1;line-height:1.25';
      const pr = el('div', '', col); pr.style.marginTop = '18px';
      if (it.prices && it.prices.length) priceTiles(pr, it.prices, 1.6);
      if (o.winter) this.wi = winterFx(root);
      if (isWiesn(it)) this.wz = wiesn(root, 1920, .3, { sx: 1600, sy: 110 });
      if (o.seal && !isWiesn(it)) {
        const seal = el('div', 'abs', root); pos(seal, 1590, 150, 240, 240);
        seal.innerHTML = `<svg viewBox="0 0 200 200" style="width:100%;height:100%"><defs><path id="cp" d="M100,100 m-78,0 a78,78 0 1,1 156,0 a78,78 0 1,1 -156,0"/></defs>
          <circle cx="100" cy="100" r="98" fill="#E41951"/><circle cx="100" cy="100" r="60" fill="#0b0b0b"/>
          <text font-family="Oswald" font-weight="600" font-size="17" letter-spacing="3.2" fill="#F3E7D1"><textPath href="#cp">${o.seal} • ${o.seal} • </textPath></text>
          <text x="100" y="111" text-anchor="middle" font-family="Anton" font-size="30" fill="#F3E7D1">${o.sealBig || 'NEU'}</text>
          </svg>`;
        A(seal, 'pop', 1.3, .8); this.seal = seal.querySelector('.rot');
      }
    },
    update(t) {
      this.o1.update(t); this.o2.update(t);
      const k = prog(t, .1, 1.3, 'back');
      const out = prog(t, dur - .9, .8, 'in');
      this.pz.el.style.transform = `translate(${(1 - k) * 700 + out * 400}px,${-(1 - k) * 300}px) scale(${mix(.4, 1, k) * (1 - out * .3)})`;
      this.pz.el.style.opacity = clamp(k * 2) * (1 - out);
      this.pz.update(t, { spinAdd: (1 - k) * -200 + out * 160, lift: (1 - k) });
      if (this.seal) this.seal.style.transform = `rotate(${t * 14}deg)`;
      if (this.wz) this.wz.update(t, out);
      if (this.wi) this.wi.update(t, out);
    }
  };
};

/* ---- Menü-Deal ---- */
S.deal = (o) => {
  const m = o.menu, dur = o.dur || 13;
  return {
    dur, embers: .6, glow: [520, 540, .9], ticker: true,
    build(root) {
      this.o1 = bigOutline(root, m.name, 760, 320, 20, 1);
      const card = el('div', 'abs', root); pos(card, 150, 120, 760, 760);
      card.style.perspective = '1800px';
      const cs = comboFor(m);
      const inner = el('div', 'abs' + (cs ? '' : ' sweep'), card); pos(inner, 0, 0, 760, 760);
      if (cs) {
        const pl = el('div', 'abs', inner); pos(pl, 40, 470, 680, 260); pl.style.cssText += ';border-radius:50%;background:radial-gradient(ellipse,rgba(228,25,81,.35),rgba(0,0,0,0) 70%)';
        this.cb = combo(inner, cs, 760, 760, true, .3); A(card, 'fade', .05, .6);
      } else {
        inner.style.borderRadius = '34px'; inner.style.overflow = 'hidden'; inner.style.boxShadow = '0 50px 90px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.08)';
        const im = el('img', '', inner); im.src = IMG(m.img); im.style.width = '100%'; im.style.display = 'block';
        A(card, 'zoom', .1, 1.0);
      }
      this.inner = inner; this.isCombo = !!cs;
      const col = el('div', 'abs', root); pos(col, 1010, 150, 820);
      col.style.display = 'flex'; col.style.flexDirection = 'column'; col.style.gap = '20px';
      A(el('div', 'kicker', col, o.kicker || 'Randy’s Menü'), 'right', .3, .7);
      const nm = el('div', 'anton', col); nm.style.fontSize = Math.min(150, Math.floor(800 / (Math.max(...m.name.split(' ').map(w => w.length)) * .6))) + 'px';
      words(nm, m.name, 'up', .4, .1);
      const ul = el('div', '', col); ul.style.marginTop = '10px';
      m.items.forEach((s, i) => {
        const r = el('div', '', ul); r.style.cssText = 'display:flex;align-items:center;gap:18px;margin:12px 0;font-size:36px;font-weight:600;color:#F3E7D1';
        r.innerHTML = `<span style="width:52px;height:52px;border-radius:50%;background:#E41951;display:flex;align-items:center;justify-content:center;flex:none"><span style="width:32px;height:32px;display:block">${ICON.check.replace('class="ico"', 'class="ico" style="stroke:#fff;stroke-width:3"')}</span></span><span>${ODER(s)}</span>`;
        A(r, 'left', 1.0 + i * .15, .7);
      });
      const pr = el('div', '', col); pr.style.cssText = 'display:flex;align-items:flex-end;gap:22px;margin-top:26px';
      A(el('div', 'osw', pr, 'nur'), 'up', 1.6, .6).style.cssText += ';font-size:44px;font-weight:600;color:#a9a39a;padding-bottom:26px;letter-spacing:3px;text-transform:uppercase';
      const pv = el('div', 'anton', pr, eu(m.price) + '<span style="font-size:.45em;margin-left:8px">€</span>');
      pv.style.cssText += ';font-size:150px;line-height:1.1;background:#E41951;color:#F3E7D1;border-radius:22px;padding:6px 34px 2px;box-shadow:0 18px 40px rgba(228,25,81,.35)';
      A(pv, 'slam', 1.7, .7);
      if (m.badge) { const bd = el('div', 'abs', pr); bd.style.cssText = 'position:relative;margin-left:26px;width:190px;height:190px;border-radius:50%;border:4px solid #E41951;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;transform:rotate(-10deg)'; bd.innerHTML = `<div class="osw" style="font-weight:700;font-size:22px;letter-spacing:2px;text-transform:uppercase;color:#E41951;line-height:1.1">${m.badge[0]}</div><div class="osw" style="font-weight:700;font-size:26px;color:#F3E7D1;margin-top:6px">${m.badge[1]}</div>`; A(bd, 'pop', 2.1, .6); }
      const nt = el('div', '', col, 'Getränke frei wählbar – Angaben sind Serviervorschläge.'); nt.style.cssText = 'font-size:22px;color:#8f877c;margin-top:14px'; A(nt, 'fade', 2.2, .6);
    },
    update(t) {
      this.o1.update(t);
      if (this.cb) { this.cb.update(t); this.inner.style.transform = `translateY(${Math.sin(t * .9) * 8}px)`; }
      else this.inner.style.transform = `rotateY(${16 + Math.sin(t * .5) * 5}deg) rotateX(${4 + Math.sin(t * .7) * 3}deg) translateY(${Math.sin(t * .9) * 12}px)`;
      this.inner.style.setProperty('--sw', (mix(-40, 140, ((t * .25) % 1))) + '%');
    }
  };
};

/* ---- Google-Bewertung ---- */
S.review = (o) => {
  const rv = o.review, dur = o.dur || 12;
  return {
    dur, embers: .35, glow: [380, 500, .6], ticker: true,
    build(root) {
      const l = el('div', 'abs', root); pos(l, 110, 170, 620);
      A(el('div', 'kicker', l, 'Google-Bewertungen'), 'left', .2, .7);
      const big = el('div', 'anton cream', l, I.googleRating); big.style.fontSize = '330px'; big.style.lineHeight = '1'; big.style.marginTop = '10px';
      A(big, 'slam', .3, .7);
      const st = el('div', 'stars', l); st.style.marginTop = '6px';
      [1, 1, 1, 1, .8].forEach((f, i) => { const s = el('div', '', st, star(f, 78)); A(s, 'pop', .8 + i * .1, .5); });
      const c = el('div', 'osw', l, `<b style="font-family:Anton;font-size:64px;color:#F3E7D1;font-weight:400">${I.googleCount}</b>&nbsp; zufriedene Bewertungen`);
      c.style.cssText += ';font-size:34px;color:#a9a39a;margin-top:24px;letter-spacing:1px'; A(c, 'up', 1.3, .7);
      const q = el('div', 'qcard', root); pos(q, 800, 170, 1010, 640); A(q, 'zoom', .4, .9);
      const qm = el('div', 'anton red', q, '“'); qm.style.cssText = 'position:absolute;left:46px;top:-40px;font-size:300px;line-height:1';
      const tx = el('div', '', q); tx.style.cssText = 'position:absolute;left:70px;right:70px;top:150px;font-size:' + (rv.text.length > 140 ? 44 : 50) + 'px;font-weight:700;line-height:1.32;color:#F3E7D1';
      words(tx, rv.text, 'up', 1.0, Math.min(.08, 5.5 / rv.text.split(' ').length));
      const nm = el('div', '', q); nm.style.cssText = 'position:absolute;left:70px;bottom:50px;display:flex;align-items:center;gap:24px';
      nm.innerHTML = `<span style="font-family:Oswald;font-weight:600;font-size:36px;letter-spacing:2px">— ${rv.name}</span><span class="stars">${star(1, 36) + star(1, 36) + star(1, 36) + star(1, 36) + star(1, 36)}</span>`;
      A(nm, 'left', 3.2, .7);
      this.pz = pizza3d(root, o.pz || 'p/15', 420, 1640, 860, { tilt: 55, spin: 6, glow: false });
      this.pz.el.style.filter = LEICHT ? 'brightness(.6)' : 'blur(3px) brightness(.7)'; this.pz.el.style.zIndex = '-1';
    },
    update(t) { this.pz.update(t); this.pz.el.style.opacity = prog(t, .5, 1) * (1 - prog(t, dur - .8, .6)); }
  };
};

/* ---- Raster (Getränke, Dips, Minis, Salate, Snacks) ---- */
S.grid = (o) => {
  const dur = o.dur || 15, items = o.items, cols = o.cols, rows = Math.ceil(items.length / cols);
  return {
    dur, embers: .4, glow: [960, 640, .55], ticker: true,
    build(root) {
      const hd = el('div', 'abs', root); pos(hd, 110, 80, 1100);
      A(el('div', 'kicker', hd, o.kicker), 'left', .15, .7);
      const tt = el('div', 'anton', hd); tt.style.fontSize = '120px'; tt.style.marginTop = '8px'; twoTone(tt, o.title, .25);
      if (o.badge) {
        const b = el('div', 'abs', root); pos(b, 1380, 90, 430, 170);
        b.style.cssText += ';background:#E41951;border-radius:28px;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 30px 60px rgba(228,25,81,.3);transform:rotate(-3deg)';
        b.innerHTML = `<div class="osw" style="font-weight:600;font-size:28px;letter-spacing:4px;text-transform:uppercase">${o.badge[0]}</div><div class="anton" style="font-size:84px">${o.badge[1]}</div>`;
        b.dataset.t = 'rotate(-3deg)'; A(b, 'pop', .7, .7);
      }
      const gx = 110, gy = 300, gw = 1700, gh = 690, gap = 26;
      const cw = (gw - gap * (cols - 1)) / cols;
      const ch = Math.min((gh - gap * (rows - 1)) / rows, cw + (o.compact ? 70 : 110));
      const oy = gy + (gh - (ch * rows + gap * (rows - 1))) / 2;
      this.cards = items.map((it, i) => {
        const c = el('div', 'card', root); pos(c, gx + (i % cols) * (cw + gap), oy + Math.floor(i / cols) * (ch + gap), cw, ch);
        const fs = cw < 260 ? 23 : 28, lines = it.name.length * fs * .5 > cw - 28 ? 2 : 1;
        const txt = lines * fs * 1.1 + (o.compact ? 34 : 40) * 1.1 + 22;
        const isz = Math.max(60, Math.min(cw - 10, ch - txt - 10));
        c._img = prodImg(c, it.img, (cw - isz) / 2, 6, isz, isz, { poster: o.poster });
        const st = el('div', '', c); st.style.cssText = 'position:absolute;left:14px;right:14px;bottom:12px;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;z-index:3';
        el('div', '', st, it.name).style.cssText = `font-family:Oswald;font-weight:600;font-size:${fs}px;line-height:1.1;text-transform:uppercase`;
        if (it.flag) { const fl = el('div', 'ctag', c, it.flag); fl.style.cssText += ';position:absolute;left:12px;top:12px;z-index:4'; }
        el('div', '', st, (it.size ? `<span style="color:#8f8a83;font-family:Oswald;font-size:22px;margin-right:10px">${it.size}</span>` : '') + (it.price != null ? eu(it.price) + ' €' : (o.each || ''))).style.cssText = `font-family:Anton;font-size:${o.compact ? 34 : 40}px;line-height:1.1;color:#ff2d63`;
        A(c, 'flipX', .5 + i * .07, .8);
        return c;
      });
    },
    update(t) {
      const n = this.cards.length, step = (dur - 3.2) / n;
      this.cards.forEach((c, i) => {
        const a = 2 + i * step, k = Math.max(0, 1 - Math.abs(t - a - step / 2) / (step * .9));
        const s = E.sine(k);
        c.style.borderColor = `rgba(228,25,81,${.07 + s * .9})`;
        c.style.boxShadow = `0 30px 60px rgba(0,0,0,.6), 0 0 ${s * 50}px rgba(228,25,81,${s * .55})`;
        if (c._img) c._img.style.transform = `scale(${1 + s * .07}) translateY(${-s * 8}px)`;
      });
    }
  };
};

/* ---- Menü-Wand ---- */
S.menuwall = (o) => {
  const dur = o.dur || 14;
  return {
    dur, embers: .4, glow: [960, 640, .55], ticker: true,
    build(root) {
      const hd = el('div', 'abs', root); pos(hd, 110, 70, 1300);
      A(el('div', 'kicker', hd, 'Pizza, Drink & Snack im Paket'), 'left', .15, .7);
      const tt = el('div', 'anton', hd); tt.style.fontSize = '120px'; tt.style.marginTop = '8px'; words(tt, 'Alle Randy’s Menüs', 'up', .25, .1);
      const cw = 549, ch = 318, gap = 26;
      this.cards = R.menus.map((m, i) => {
        const c = el('div', 'card', root); pos(c, 110 + (i % 3) * (cw + gap), 300 + Math.floor(i / 3) * (ch + gap), cw, ch);
        const cs = comboFor(m);
        c.innerHTML = (cs ? '' : `<img src="${IMG(m.img)}" style="position:absolute;left:14px;top:14px;width:290px;height:290px;border-radius:16px;object-fit:cover">`) + `
          <div style="position:absolute;left:324px;right:18px;top:22px;display:flex;flex-direction:column;gap:10px">
            <div class="anton" style="font-size:${Math.min(46, Math.floor(196 / (Math.max(...m.name.split(' ').map(w => w.length)) * .56)))}px;line-height:1.05;overflow-wrap:anywhere">${m.name}</div>
            <div style="font-size:18px;line-height:1.35;color:#c9c2b7;font-weight:600">${m.items.map(ODER).join('<br>')}</div></div>
          <div class="anton" style="position:absolute;left:324px;bottom:18px;font-size:58px;color:#ff2d63">${eu(m.price)} €</div>`;
        if (cs) { const h = el('div', 'abs', c); pos(h, 6, 6, 306, 306); c._cb = combo(h, cs, 306, 306, false); }
        A(c, 'flipX', .5 + i * .1, .8);
        return c;
      });
    },
    update(t) {
      const n = this.cards.length, step = (dur - 3.2) / n;
      this.cards.forEach((c, i) => {
        if (c._cb) c._cb.update(t + i);
        const k = E.sine(Math.max(0, 1 - Math.abs(t - 2 - i * step - step / 2) / (step * .9)));
        c.style.borderColor = `rgba(228,25,81,${.07 + k * .9})`;
        c.style.boxShadow = `0 30px 60px rgba(0,0,0,.6), 0 0 ${k * 50}px rgba(228,25,81,${k * .55})`;
      });
    }
  };
};

/* ---- Pizza-Bau (realistisch): echte Käse-Pizza liegt schräg, echte Zutaten fallen von oben drauf ---- */
/* ---- Pizza-Bau: echte Zutaten fallen in 3D auf die Pizza (Kamera flach wie im Food-Spot) ---- */
const ING_CM = { pepperoni: 4.2, salami: 4.4, zwiebel: 4.2, jalapeno: 2.6, feta: 1.9, ananas: 2.4, schinken: 3.2, mais: 1.25, brokkoli: 3.2, haehnchen: 3.2, kaese: 4.2, champignon: 3.6, paprika: 4.2, tomate: 3.0, rucola: 5.2, spinat: 4.4, lachs: 4.4, gyros: 3.6, hack: 2.2, bacon: 5.0, hotdog: 2.6, gurke: 3.0, roestzwiebel: 3.2, leberkaese: 2.4, sauerkraut: 3.8, apfel: 4.2, thunfisch: 2.6, parmesan: 3.2 };
const RECIPE = {
  oktoberfest: { leberkaese: 16, sauerkraut: 10, zwiebel: 12, apfel: 14 },
  hawaii: { schinken: 20, ananas: 22 }, hotdog: { hotdog: 20, gurke: 15, roestzwiebel: 14 },
  diablo: { salami: 22, zwiebel: 12, jalapeno: 16 }, fajita: { haehnchen: 20, zwiebel: 12, paprika: 18 },
  mexico: { haehnchen: 21, zwiebel: 14, spinat: 8 }, gyros: { gyros: 22, zwiebel: 12, feta: 15 },
  yukon: { lachs: 16, tomate: 15, spinat: 14 }, peperoni: { pepperoni: 39 },
  meatlover: { schinken: 12, salami: 15, bacon: 12, zwiebel: 10 }, popeye: { feta: 20, tomate: 15, spinat: 15 },
  capo: { kaese: 24 }, salami: { salami: 26 }, hogwild: { schinken: 26 }, shroom: { champignon: 26 },
  outlaw: { hack: 22, bacon: 12, zwiebel: 9, mais: 24 }, corny: { haehnchen: 20, brokkoli: 15, mais: 27 },
  seafarer: { thunfisch: 20, zwiebel: 12, feta: 15 }, cheese: { kaese: 27, feta: 14 },
  seasons: { salami: 12, schinken: 12, champignon: 12, paprika: 12 }, ranch: { brokkoli: 14, tomate: 12, paprika: 12, mais: 21, spinat: 9 },
  tomato: { tomate: 20, rucola: 15, parmesan: 9 }
};
const ING_IMG = {};
const ING_FLAT = { pepperoni: .55, salami: .55, tomate: .62, gurke: .55, hotdog: .7, apfel: .62, zwiebel: .7, champignon: .66, lachs: .6, kaese: .55, sauerkraut: .6, rucola: .5, spinat: .5, paprika: .6, bacon: .6, schinken: .7, jalapeno: .6 };
const SHADOW = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })();
function shadow(ctx, x, y, rx, ry, a) { ctx.globalAlpha = a; ctx.drawImage(SHADOW, x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = 1; }
function ingImgs(cat) {
  if (!ING_IMG[cat]) { const n = (window.ING && ING[cat]) || 0; ING_IMG[cat] = Array.from({ length: n }, (_, i) => { const im = new Image(); im.src = `img/ing/${cat}_${String(i).padStart(2, '0')}.webp`; return im; }); }
  return ING_IMG[cat];
}
function recipeFor(it) {
  if (RECIPE[it.id]) return RECIPE[it.id];
  // unbekannte Sorte: aus der Zutatenliste ableiten
  const d = (it.desc || '').toLowerCase(), r = {};
  [['salami', 'salami'], ['schinken', 'schinken'], ['zwiebel', 'zwiebel'], ['jalape', 'jalapeno'], ['feta', 'feta'], ['ananas', 'ananas'], ['mais', 'mais'], ['brokkoli', 'brokkoli'], ['hähnchen', 'haehnchen'], ['champignon', 'champignon'], ['paprika', 'paprika'], ['tomate', 'tomate'], ['rucola', 'rucola'], ['spinat', 'spinat'], ['lachs', 'lachs'], ['gyros', 'gyros'], ['hack', 'hack'], ['bacon', 'bacon'], ['würstchen', 'hotdog'], ['gurke', 'gurke'], ['röstzwiebel', 'roestzwiebel'], ['leberkäse', 'leberkaese'], ['sauerkraut', 'sauerkraut'], ['apfel', 'apfel'], ['thunfisch', 'thunfisch'], ['parmesan', 'parmesan']].forEach(([k, c]) => { if (d.includes(k)) r[c] = 15; }); if (!Object.keys(r).length) r.kaese = 20;
  return r;
}

S.build = (o) => {
  const it = o.item, dur = o.dur || 17;
  const D = 1180, TH = 0, PER = 2300, K = 1800 / 900;
  return {
    dur, embers: .3, glow: [1300, 700, .9], ticker: true,
    build(root) {
      this.o1 = bigOutline(root, it.name, 40, 300, 20, 1);
      this.cx = 1290; this.cy = 640;
      const cont = el('div', 'abs', root); pos(cont, this.cx - D / 2, this.cy - D / 2, D, D); cont.style.perspective = PER + 'px';
      const sh = el('div', 'abs', cont); pos(sh, -D * .02, D * .58, D * 1.04, D * .36); sh.style.cssText += ';border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.9),rgba(0,0,0,0) 70%);filter:blur(18px)';
      const tilt = el('div', 'abs', cont); pos(tilt, 0, 0, D, D); tilt.style.transformStyle = 'preserve-3d';
      const plate = el('div', 'abs', tilt); pos(plate, -D * .055, -D * .055, D * 1.11, D * 1.11); plate.style.transformStyle = 'preserve-3d';
      for (let i = 4; i >= 0; i--) { const d = el('div', 'abs', plate); pos(d, 0, 0, D * 1.11, D * 1.11); d.style.cssText += `;border-radius:50%;background:#1d1a19 url(img/brand/stone.jpg) center/cover;transform:translateZ(${-D * .03 - i * 3.5}px);filter:brightness(${i ? .25 + (4 - i) * .07 : 1});${i ? '' : 'box-shadow:inset 0 0 0 3px rgba(255,255,255,.07),inset 0 0 70px rgba(0,0,0,.75)'}`; }
      for (let i = 9; i >= 1; i--) { const d = el('div', 'abs', tilt), q = i / 9; pos(d, 0, 0, D, D); d.style.cssText += `;border-radius:50%;background:${pzBg('p/18', D)};transform:translateZ(${-i * 3.4}px) scale(${1 - q * q * .03});filter:brightness(${(.66 - q * .4).toFixed(2)}) saturate(1.15)`; }
      const cv = el('canvas', 'abs', tilt); cv.width = cv.height = 1800; pos(cv, 0, 0, D, D); cv.style.borderRadius = '50%'; cv.style.transform = 'translateZ(1px)';
      const shine = el('div', 'abs', tilt); pos(shine, 0, 0, D, D); shine.style.cssText += ';border-radius:50%;transform:translateZ(2px);mix-blend-mode:screen;background:radial-gradient(ellipse at 34% 24%,rgba(255,240,220,.20),rgba(255,255,255,0) 46%)';
      const ov = el('canvas', 'abs', root); ov.width = 1920; ov.height = 1080; pos(ov, 0, 0, 1920, 1080); ov.style.pointerEvents = 'none';
      this.cont = cont; this.tilt = tilt; this.sh = sh; this.g = cv.getContext('2d'); this.og = ov.getContext('2d');
      this.steam = [0, 1, 2, 3].map(() => el('div', 'steam', root));
      this.base = new Image(); this.base.src = IMG('p/18');
      const r = rng(([...it.name].reduce((a, c) => a + c.charCodeAt(0), 7)) * 977);
      // Zutaten verteilen: Käse zuerst, dann die Beläge gemischt; Positionen gleichmäßig (Sonnenblumen-Muster + Zufall)
      const rec = recipeFor(it), P = [];
      Object.entries(rec).forEach(([cat, n]) => { const L = ingImgs(cat); if (!L.length) return; for (let i = 0; i < n; i++) P.push({ cat, im: L[Math.floor(r() * L.length)], cheese: cat === 'kaese' }); });
      const ch = P.filter(p => p.cheese), tp = P.filter(p => !p.cheese);
      for (let i = tp.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [tp[i], tp[j]] = [tp[j], tp[i]]; }
      const all = ch.concat(tp), N = all.length, GA = Math.PI * (3 - Math.sqrt(5));
      const slots = Array.from({ length: N }, (_, i) => { const rr = Math.sqrt((i + .5) / N) * .80, a = i * GA + r() * .5; return [Math.cos(a) * rr, Math.sin(a) * rr]; });
      for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
      const T0 = 1.2, T1 = 6.0;
      all.forEach((p, i) => {
        const [u, v] = slots[i]; p.u = u * D / 2; p.v = v * D / 2;
        p.t = p.cheese ? T0 + i * .09 : T0 + .6 + ((i - ch.length) / Math.max(1, tp.length - 1)) * (T1 - T0 - .9) + r() * .2;
        p.fall = .62 + r() * .2; p.drop = 900 + r() * 400; p.dx = (r() - .5) * 220;
        p.rot = (r() - .5) * .9; p.spin = (r() - .5) * 9; p.flip = 1.5 + r() * 2.5; p.sz = (ING_CM[p.cat] || 3) / 32 * D * (.95 + r() * .3);
        p.mir = r() < .5 ? -1 : 1;
      });
      this.P = all;
      // Vordergrund: unscharfe, große Stücke rauschen an der Kamera vorbei (Tiefenschärfe)
      const cats = Object.keys(rec).filter(c => c !== 'kaese');
      this.FG = Array.from({ length: cats.length ? 3 : 0 }, (_, i) => ({ im: ingImgs(cats[i % cats.length])[i % 3] || null, x: 820 + r() * 1000, t: 2.2 + i * 1.3 + r() * .3, sz: 200 + r() * 90, rot: (r() - .5) * 2, sp: (r() - .5) * 4 }));
      // Gewürz-/Mehlstaub
      this.dust = Array.from({ length: 140 }, () => ({ x: 650 + r() * 1250, y: r() * 1080, s: .6 + r() * 2.2, v: 40 + r() * 120, w: r() * 6.28, c: r() < .7 ? '255,170,80' : '255,235,200' }));
      // Text links
      const col = el('div', 'abs', root); pos(col, 110, 120, 640);
      col.style.display = 'flex'; col.style.flexDirection = 'column'; col.style.gap = '20px';
      A(el('div', 'kicker', col, o.kicker || 'Randy’s Pizza'), 'left', .3, .6);
      const nm = el('div', 'anton', col); nm.style.fontSize = (it.name.length > 13 ? 112 : it.name.length > 10 ? 124 : 140) + 'px'; nm.style.lineHeight = '1'; words(nm, it.name, 'up', .45, .1);
      if (it.tag) { const tr = el('div', '', col); A(el('span', 'pill red', tr, it.tag), 'pop', .9, .6); }
      chips(col, it.desc, 6.6);
      col.querySelectorAll('.chip').forEach((c, i) => { c.dataset.d = String(6.7 + i * .14); c.dataset.l = '.5'; });
      const pr = el('div', '', col); pr.style.marginTop = '12px'; priceTiles(pr, it.prices, 7.9);
      if (isWiesn(it)) this.wz = wiesn(root, 1920, .2, { sx: 1600, sy: 120 });
    },
    proj(u, v) {
      const c = Math.cos(this.phi), s = Math.sin(this.phi), k = this.k;
      const uu = u * c - v * s, vv = u * s + v * c;
      const y = vv * Math.cos(this.th), z = vv * Math.sin(this.th);
      const f = PER / (PER - z);
      return [this.sx + uu * f * k, this.sy + y * f * k, f];
    },
    update(t) {
      this.o1.update(t); if (this.wz) this.wz.update(t, prog(t, dur - .9, .6, 'in'));
      const inK = prog(t, 0, 1.2, 'out5'), z = prog(t, 6.2, 1.9, 'io'), out = prog(t, dur - .9, .8, 'in');
      // Kamera: erst ganz nah dran (Food-Spot), dann aufziehen und nach rechts für Name & Preise
      const drift = prog(t, 0, 6.2, 'sine');
      const slideX = mix(-330, 0, z) + (1 - inK) * 900 + out * 400, k = mix(mix(1.36, 1.46, drift), .9, z) * (1 - out * .15);
      const camY = mix(40, -10, z);
      this.th = 0; this.k = k * .58;
      this.phi = (t * 3 - 20) * Math.PI / 180;
      this.cont.style.transform = `translate(${slideX}px,${camY}px) scale(${this.k})`;
      this.cont.style.opacity = clamp(inK * 3) * (1 - out);
      this.tilt.style.transform = `rotateX(${this.th * 180 / Math.PI}deg) rotate(${this.phi * 180 / Math.PI}deg)`;
      this.sx = this.cx + slideX; this.sy = this.cy + camY;
      // Teller-Mitte im Bild: der Container skaliert um seine Mitte → Projektion passt (cx, cy)
      const g = this.g; g.setTransform(K, 0, 0, K, 0, 0); g.clearRect(0, 0, 900, 900);
      if (this.base.complete) { const f = pzFit('p/18'), bw = this.base.naturalWidth || 1500; if (f) g.drawImage(this.base, (f[0] - f[2]) * bw, (f[1] - f[2]) * bw, 2 * f[2] * bw, 2 * f[2] * bw, 0, 0, 900, 900); else g.drawImage(this.base, 0, 0, 900, 900); }
      // Kontakt-Schatten der gelandeten Stücke auf die Pizza (wirkt plastisch)
      const og = this.og; og.clearRect(0, 0, 1920, 1080);
      const live = [];
      for (const p of this.P) {
        const q = (t - p.t + p.fall) / p.fall; if (q <= 0) continue;
        const [X, Y, f] = this.proj(p.u, p.v);
        if (q >= 1) {
          // auf die Pizza schreiben: weicher Schatten in die Pizza-Textur
          const lx = 450 + p.u * 900 / D, ly = 450 + p.v * 900 / D;
          shadow(g, lx + 3, ly + 5, p.sz * .55 * 900 / D, p.sz * .45 * 900 / D, .35);
        }
        live.push({ p, q, X, Y, f });
      }
      live.sort((a, b) => a.Y - b.Y);
      for (const L of live) {
        const { p, q, X, Y, f } = L, im = p.im; if (!im || !im.complete || !im.naturalWidth) continue;
        const s = p.sz * f * k / Math.max(im.naturalWidth, im.naturalHeight);
        let w = im.naturalWidth * s, h = im.naturalHeight * s, x = X, y = Y, rot = p.rot, sx = p.mir, sy = 1, a = 1, blur = 0;
        if (q < 1) {
          const e = q * q; // Schwerkraft
          y = Y - (1 - e) * p.drop; x = X + (1 - e) * p.dx;
          rot = p.rot + (1 - q) * p.spin; sx = p.mir * Math.cos((1 - q) * p.flip * Math.PI); sy = .9 + .1 * Math.cos((1 - q) * p.flip * 2.1);
          a = clamp(q * 4); blur = (1 - q) * 2.4;
          // Schatten wächst/schärft sich beim Annähern
          shadow(og, X + 6, Y + h * .2, w * .6 * (1.6 - .6 * q), h * .25 * (1.6 - .6 * q), .5 * q * q);
        } else {
          const b = Math.max(0, 1 - (t - p.t) / .22); // Aufprall: kurz stauchen und nachfedern
          const fl = ING_FLAT[p.cat] || .86; sy = fl - b * .14 + Math.sin(b * 9) * b * .06; y = Y - h * fl * .22;
          // Kontaktschatten direkt darunter
          shadow(og, X + 4, Y + h * .06, w * .62, h * .26, .72); shadow(og, X + 2, Y + h * .02, w * .36, h * .12, .55);
          if (b > 0 && !p.cheese) { og.save(); og.globalAlpha = b * .8; og.fillStyle = 'rgba(255,214,150,.9)'; for (let j = 0; j < 7; j++) { const aa = j / 7 * 6.28 + p.rot, d = (1 - b) * w * .7; og.beginPath(); og.arc(X + Math.cos(aa) * d, Y + Math.sin(aa) * d * .35, 2.2 * b + .6, 0, 7); og.fill(); } og.restore(); }
        }
        og.save(); og.globalAlpha = a; og.translate(x, y); og.rotate(rot); og.scale(sx, sy);
        if (!LEICHT && blur > .3) og.filter = `blur(${blur.toFixed(1)}px)`;
        og.drawImage(im, -w / 2, -h / 2, w, h); og.restore();
      }
      // Gewürzstaub, warm angeleuchtet
      const dk = prog(t, 1.2, 1) * (1 - prog(t, 7.5, 1.5));
      if (dk > 0) { og.save(); for (const d of this.dust) { const yy = (d.y + t * d.v) % 1080, xx = d.x + Math.sin(t * 1.3 + d.w) * 14; og.globalAlpha = dk * (.35 + .5 * Math.sin(t * 3 + d.w) ** 2); og.fillStyle = `rgba(${d.c},1)`; og.beginPath(); og.arc(xx, yy, d.s, 0, 7); og.fill(); } og.restore(); }
      // Vordergrund-Stücke (unscharf, groß, schnell)
      for (const F of this.FG) {
        const u = (t - F.t) / .9; if (u < 0 || u > 1 || !F.im || !F.im.complete) continue;
        const s = F.sz / Math.max(F.im.naturalWidth, F.im.naturalHeight), w = F.im.naturalWidth * s, h = F.im.naturalHeight * s;
        og.save(); og.globalAlpha = .85; og.filter = LEICHT ? 'none' : 'blur(7px) brightness(.85)'; og.translate(F.x, -200 + u * 1500); og.rotate(F.rot + u * F.sp); og.drawImage(F.im, -w / 2, -h / 2, w, h); og.restore();
      }
      og.filter = 'none';
      this.sh.style.opacity = .9;
      // Dampf steigt auf, sobald die Pizza fertig ist
      this.steam.forEach((s, i) => {
        const P2 = 4.4, a = ((t + i * 1.1) % P2) / P2, sw = 520 * k;
        s.style.width = sw + 'px'; s.style.height = sw * .8 + 'px';
        s.style.left = (this.sx - sw / 2 + Math.sin(t * .8 + i * 2) * 120 + (i - 1.5) * 170 * k) + 'px';
        s.style.top = (this.sy - 260 * k - a * 420) + 'px';
        s.style.opacity = (Math.sin(Math.PI * a) * .42 * prog(t, 6.4, 1.2) * (1 - out)).toFixed(3);
      });
    }
  };
};

/* ---- Oktoberfest-Deko (Wimpelkette, Rautenband, Stempel) ---- */
function isWiesn(it) { return !!(it && /oktoberfest|wiesn/i.test(it.name || '')); }
const RAUTE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='26'%3E%3Crect width='44' height='26' fill='%23f4f7fb'/%3E%3Cpath d='M22 0L44 13L22 26L0 13Z' fill='%232f78d0'/%3E%3C/svg%3E")`;
function wiesn(root, W = 1920, d0 = .4, opt = {}) {
  const box = el('div', 'abs', root); pos(box, 0, 0, W, 200); box.style.pointerEvents = 'none'; box.style.zIndex = 6;
  const n = Math.ceil(W / 64), flags = [], per = Math.ceil(n / Math.max(1, Math.round(W / 960)));
  const pts = []; for (let i = 0; i <= n; i++) pts.push([i * 64, 20 + 34 * Math.sin((i % per) / per * Math.PI)]);
  const line = el('div', 'abs', box); pos(line, 0, 0, W, 140);
  line.innerHTML = `<svg width="${W}" height="140" style="position:absolute;inset:0"><path d="M${pts.map(p => p[0] + ' ' + p[1].toFixed(1)).join('L')}" fill="none" stroke="rgba(243,231,209,.55)" stroke-width="2"/></svg>`;
  for (let i = 0; i < n; i++) {
    const x = i * 64 + 32, y = (pts[i][1] + pts[i + 1][1]) / 2;
    const f = el('div', 'abs', box); pos(f, x - 26, y - 2, 52, 60);
    f.style.cssText += `;clip-path:polygon(0 0,100% 0,50% 100%);transform-origin:50% 0;background:${i % 2 ? RAUTE + ' 0 0/22px 13px' : '#f4f7fb'}`;
    flags.push(f);
  }
  let stamp = null;
  if (opt.stamp !== false) {
    stamp = el('div', 'abs', root); pos(stamp, opt.sx != null ? opt.sx : W - 330, opt.sy != null ? opt.sy : 150, 250, 250); stamp.style.zIndex = 7;
    stamp.innerHTML = `<svg viewBox="0 0 200 200" style="width:100%;height:100%;filter:drop-shadow(0 14px 24px rgba(0,0,0,.6))"><defs><path id="wz" d="M100,100 m-79,0 a79,79 0 1,1 158,0 a79,79 0 1,1 -158,0"/><pattern id="rt" width="22" height="13" patternUnits="userSpaceOnUse"><rect width="22" height="13" fill="#f4f7fb"/><path d="M11 0L22 6.5L11 13L0 6.5Z" fill="#2f78d0"/></pattern></defs>
      <circle cx="100" cy="100" r="99" fill="url(#rt)"/><circle cx="100" cy="100" r="66" fill="#E41951"/><circle cx="100" cy="100" r="60" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 5"/>
      <g class="ring"><circle cx="100" cy="100" r="88" fill="none" stroke="rgba(10,30,70,.0)"/><text font-family="Oswald" font-weight="600" font-size="15" letter-spacing="3" fill="#0b2a55"><textPath href="#wz">O’ZAPFT IS! • NUR IM OKTOBER • O’ZAPFT IS! • NUR IM OKTOBER •</textPath></text></g>
      <text x="100" y="94" text-anchor="middle" font-family="Anton" font-size="31" fill="#F3E7D1">O’ZAPFT</text><text x="100" y="128" text-anchor="middle" font-family="Anton" font-size="31" fill="#F3E7D1">IS!</text></svg>`;
  }
  const ring = stamp && stamp.querySelector('.ring');
  return {
    update(t, out = 0) {
      const k = prog(t, d0, 1.1, 'out5');
      box.style.transform = `translateY(${-(1 - k) * 160}px)`; box.style.opacity = 1 - out;
      flags.forEach((f, i) => { f.style.transform = `rotate(${Math.sin(t * 2.1 + i * .7) * 7 * (1 - k * .6)}deg)`; });
      if (stamp) {
        const s = prog(t, d0 + 1.3, .7, 'back');
        stamp.style.transform = `scale(${Math.max(0, s) * (1 + Math.sin(t * 3) * .02)}) rotate(${-14 + (1 - Math.min(1, s)) * -60}deg)`; stamp.style.opacity = clamp(s * 3) * (1 - out);
        ring.setAttribute('transform', `rotate(${t * 18} 100 100)`);
      }
    }
  };
}

/* ---- Liefergebiet-Karte (1:1 aus dem Flyer, Kontur nachgezeichnet) ---- */
function flyerMap(parent, x, y, h, d0 = .3) {
  const G = window.MAPGEO || { w: 810, h: 950, pin: [408, 452], poly: [], dots: [] };
  const s = h / G.h, w = G.w * s;
  const box = el('div', 'abs', parent); pos(box, x, y, w, h);
  const fm = 'linear-gradient(90deg,transparent,#000 9%,#000 91%,transparent),linear-gradient(180deg,transparent,#000 7%,#000 93%,transparent)';
  box.style.webkitMaskImage = fm; box.style.maskImage = fm; box.style.webkitMaskComposite = 'source-in'; box.style.maskComposite = 'intersect';
  const dim = el('img', 'abs', box); dim.src = 'img/brand/map.webp'; pos(dim, 0, 0, w, h); dim.style.filter = 'brightness(.32) saturate(.4)';
  const lit = el('img', 'abs', box); lit.src = 'img/brand/map.webp'; pos(lit, 0, 0, w, h);
  const d = 'M' + G.poly.map(p => (p[0] * s).toFixed(1) + ' ' + (p[1] * s).toFixed(1)).join('L') + 'Z';
  let len = 0; for (let i = 0; i < G.poly.length; i++) { const a = G.poly[i], b = G.poly[(i + 1) % G.poly.length]; len += Math.hypot(a[0] - b[0], a[1] - b[1]) * s; }
  const px = G.pin[0] * s, py = G.pin[1] * s;
  const svg = el('div', 'abs', box); pos(svg, 0, 0, w, h);
  svg.innerHTML = `<svg width="${w}" height="${h}" style="position:absolute;inset:0;overflow:visible">
    <defs><filter id="mg" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6"/></filter></defs>
    <path class="fill" d="${d}" fill="rgba(228,25,81,.16)"/>
    <path class="glow" d="${d}" fill="none" stroke="#ff2d63" stroke-width="10" filter="url(#mg)" stroke-dasharray="${len}" stroke-dashoffset="${len}"/>
    <path class="line" d="${d}" fill="none" stroke="#ff4f7f" stroke-width="4" stroke-linejoin="round" stroke-dasharray="${len}" stroke-dashoffset="${len}"/>
    <g class="routes"></g><g class="pops"></g>
    <circle class="r1" cx="${px}" cy="${py}" r="30" fill="none" stroke="#ff2d63" stroke-width="3"/>
    <circle class="r2" cx="${px}" cy="${py}" r="30" fill="none" stroke="#ff2d63" stroke-width="3"/>
  </svg>`;
  const q = c => svg.querySelector(c);
  const line = q('.line'), glow = q('.glow'), fill = q('.fill'), r1 = q('.r1'), r2 = q('.r2'), pops = q('.pops'), routes = q('.routes');
  const NS = 'http://www.w3.org/2000/svg';
  const dots = G.dots.map(dd => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', dd[0] * s); c.setAttribute('cy', dd[1] * s); c.setAttribute('fill', 'none'); c.setAttribute('stroke', '#ffd2df'); c.setAttribute('stroke-width', 2.5); pops.appendChild(c); return { c, dist: Math.hypot(dd[0] - G.pin[0], dd[1] - G.pin[1]) * s, x: dd[0] * s, y: dd[1] * s }; });
  const far = Math.max(...G.poly.map(p => Math.hypot(p[0] - G.pin[0], p[1] - G.pin[1]))) * s;
  // „Fahrer“: alle 1,6 s fährt ein Punkt vom Laden zu einem Ort
  const r = rng(91), big = dots.filter(o => o.dist > 60), order = big.map(o => [r(), o]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  const car = document.createElementNS(NS, 'path'); car.setAttribute('fill', 'none'); car.setAttribute('stroke', '#F3E7D1'); car.setAttribute('stroke-width', 3); car.setAttribute('stroke-linecap', 'round'); routes.appendChild(car);
  const head = document.createElementNS(NS, 'circle'); head.setAttribute('r', 7); head.setAttribute('fill', '#fff'); head.setAttribute('style', 'filter:drop-shadow(0 0 8px #ff2d63)'); routes.appendChild(head);
  return {
    el: box, w, h,
    update(t) {
      const k = prog(t, d0, .8);
      box.style.opacity = k; box.style.transform = `scale(${mix(.94, 1, k)})`;
      const wave = far * 1.15 * prog(t, d0 + .4, 2.4, 'out');
      lit.style.clipPath = `circle(${wave.toFixed(1)}px at ${px.toFixed(1)}px ${py.toFixed(1)}px)`;
      const dk = prog(t, d0 + 1.0, 2.6, 'io');
      line.setAttribute('stroke-dashoffset', (len * (1 - dk)).toFixed(1)); glow.setAttribute('stroke-dashoffset', (len * (1 - dk)).toFixed(1));
      glow.setAttribute('opacity', (.55 + Math.sin(t * 2.4) * .25).toFixed(2));
      fill.setAttribute('opacity', (prog(t, d0 + 2.6, 1) * (.75 + Math.sin(t * 1.6) * .25)).toFixed(2));
      [r1, r2].forEach((c, i) => { const p = ((t + i * 1.1) % 2.2) / 2.2; c.setAttribute('r', (14 + p * 90).toFixed(1)); c.setAttribute('opacity', ((1 - p) * clamp(t - d0)).toFixed(2)); });
      dots.forEach(o => { const p = clamp((wave - o.dist) / 60); const b = p > 0 && p < 1 ? p : 0; o.c.setAttribute('r', (6 + b * 22).toFixed(1)); o.c.setAttribute('opacity', (b ? (1 - b) : 0).toFixed(2)); });
      const T0 = d0 + 3.4;
      if (t > T0 && order.length) {
        const P = 1.7, i = Math.floor((t - T0) / P), u = ((t - T0) % P) / P, o = order[i % order.length];
        const mx = (px + o.x) / 2 + (o.y - py) * .25, my = (py + o.y) / 2 - (o.x - px) * .25;
        const e = E.io(clamp(u / .7));
        const bx = (a, b, c) => (1 - e) * (1 - e) * a + 2 * (1 - e) * e * b + e * e * c;
        car.setAttribute('d', `M${px} ${py} Q${mx} ${my} ${o.x} ${o.y}`);
        const L2 = Math.hypot(o.x - px, o.y - py) * 1.15; car.setAttribute('stroke-dasharray', `${L2} ${L2}`); car.setAttribute('stroke-dashoffset', (L2 * (1 - e)).toFixed(1));
        car.setAttribute('opacity', (1 - clamp((u - .82) / .18)).toFixed(2));
        head.setAttribute('cx', bx(px, mx, o.x).toFixed(1)); head.setAttribute('cy', bx(py, my, o.y).toFixed(1)); head.setAttribute('opacity', (1 - clamp((u - .82) / .18)).toFixed(2));
      } else { car.setAttribute('opacity', 0); head.setAttribute('opacity', 0); }
    }
  };
}
function infoTiles(parent, DL, d0) {
  const row = el('div', '', parent); row.style.cssText = 'display:flex;gap:16px';
  [[`ab ${eu(DL.min)} €`, 'Frei Haus'], [`${DL.km} km`, 'Liefergebiet'], [`bis ${fmtH(I.openTo)} Uhr`, 'Täglich']].forEach(([a, b], i) => {
    const tl = el('div', '', row); tl.style.cssText = 'flex:1;background:linear-gradient(160deg,#ff2d63,#c20f42);border-radius:14px;padding:18px 16px 14px;text-align:center;box-shadow:0 18px 40px rgba(228,25,81,.3)';
    tl.innerHTML = `<div class="anton" style="font-size:52px;line-height:1.05;color:#F3E7D1;white-space:nowrap">${a}</div><div class="osw" style="font-size:22px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:#ffe3ea;margin-top:6px">${b}</div>`;
    A(tl, 'pop', d0 + i * .14, .6);
  });
  return row;
}

/* ---- Liefergebiet ---- */
S.delivery = (o) => {
  const dur = o.dur || 16, DL = R.delivery;
  return {
    dur, embers: .3, glow: [1460, 520, .8], ticker: true,
    build(root) {
      const col = el('div', 'abs', root); pos(col, 110, 80, 860);
      A(el('div', 'kicker', col, 'Wir kommen zu dir'), 'left', .2, .6);
      const t1 = el('div', 'anton', col); t1.style.cssText += ';font-size:128px;line-height:1.02;margin-top:10px'; words(t1, 'Unser', 'up', .3, .08); words(t1, 'Liefergebiet', 'up', .4, .08, 'red');
      const sb = el('div', 'osw', col, 'Unser Liefergebiet rund um Randy’s Pizza Lindwedel.');
      sb.style.cssText += ';font-size:32px;font-weight:500;color:#F3E7D1;margin:14px 0 26px;letter-spacing:.5px;line-height:1.3'; A(sb, 'up', .8, .6);
      infoTiles(col, DL, 1.0);
      const box = el('div', 'abs', root); pos(box, 110, 610, 860, 230); box.style.cssText += ';overflow:hidden;-webkit-mask-image:linear-gradient(180deg,transparent,#000 10%,#000 86%,transparent);mask-image:linear-gradient(180deg,transparent,#000 10%,#000 86%,transparent)';
      const lst = el('div', 'abs', box); pos(lst, 0, 0, 860); this.lst = lst;
      const html = DL.groups.map(([gname, vs]) => `<div style="margin-bottom:20px"><span class="osw" style="font-size:27px;font-weight:600;color:#ff2d63;letter-spacing:3px;text-transform:uppercase">${gname}:</span> <span style="font-size:27px;font-weight:600;line-height:1.5;color:#F3E7D1">${vs.join(' · ')}</span></div>`).join('');
      lst.innerHTML = html + html; A(box, 'fade', 1.6, .8);
      this.map = flyerMap(root, 1000, 60, 940, .3);
      const st = el('div', 'abs', root); pos(st, 1010, 800, 420); st.style.cssText += ';border-left:6px solid #E41951;padding-left:22px';
      st.innerHTML = `<div class="anton" style="font-size:76px;line-height:1">${DL.people || ''}</div><div style="font-size:26px;color:#cfc6b8;line-height:1.35;margin-top:6px">Menschen in ${DL.places || ''} Orten<br>beliefern wir frei Haus</div>`; A(st, 'up', 3.0, .7);
      const pk = el('div', 'abs', root); pos(pk, 110, 860, 860); pk.style.cssText += ';background:#F3E7D1;color:#111;border-radius:12px;padding:16px 24px';
      pk.innerHTML = `<div class="anton" style="font-size:34px;line-height:1;color:#E41951">Nicht im Liefergebiet? Hol sie dir ab!</div><div style="font-size:22px;margin-top:6px;color:#222">Im Nettelfelde 1, Lindwedel – online vorbestellen und ohne Wartezeit mitnehmen.</div>`; A(pk, 'up', 2.0, .7);
    },
    update(t) {
      this.map.update(t);
      const h = this.lst.scrollHeight / 2; if (h) this.lst.style.transform = `translateY(${-((Math.max(0, t - 3) * 30) % h)}px)`;
    }
  };
};

/* ---- Mittagsmenü: günstiger als ein Döner + ehrliche Nährwerte ---- */
let LUNCH_N = 0;
S.lunch = (o) => {
  const dur = o.dur || 18, L = R.lunch, pairs = (L.pairs || []).filter(p => p.kcal);
  const pr = pairs.length ? pairs[(o.n != null ? o.n : LUNCH_N++) % pairs.length] : null;
  const pz = pr && (R.bestof.concat(R.classics).find(x => x.id === pr.pizza));
  const spec = pz ? [{ i: pz.img, pz: 1, x: 42, y: 56, w: 70 }, { i: pr.dimg || 'c/47', x: 87, y: 72, w: 21 }] : COMBO.lunch;
  const TB = 9.2;
  return {
    dur, embers: .6, glow: [1390, 560, 1], ticker: true,
    build(root) {
      // Teil A – Preis
      const a = el('div', 'abs', root); pos(a, 110, 110, 860); a.style.cssText += ';display:flex;flex-direction:column;gap:14px'; this.a = a;
      A(el('div', 'kicker', a, (L.time || '').replace(/^Täglich /, 'Täglich · ').replace('Montag bis Sonntag', 'Mo – So ·')), 'left', .2, .6);
      const t1 = el('div', 'anton', a); t1.style.cssText += ';font-size:118px;line-height:1.02'; words(t1, 'Das perfekte', 'up', .3, .08); el('br', '', t1); words(t1, 'Mittagsmenü', 'up', .5, .08, 'red');
      const s = el('div', 'osw', a, `${L.text}${L.drink && !/\d,\d/.test(L.text) ? ' ' + L.drink : ''}`); s.style.cssText += ';font-size:48px;font-weight:600;color:#F3E7D1;letter-spacing:2px;text-transform:uppercase'; A(s, 'up', .9, .6);
      const prr = el('div', '', a); prr.style.cssText = 'display:flex;align-items:flex-end;gap:22px;margin-top:6px';
      A(el('div', 'osw', prr, 'nur'), 'up', 1.3, .5).style.cssText += ';font-size:44px;font-weight:600;color:#a9a39a;padding-bottom:30px;letter-spacing:3px;text-transform:uppercase';
      const pv = el('div', 'anton', prr, eu(L.price) + '<span style="font-size:.45em;margin-left:8px">€</span>');
      pv.style.cssText += ';font-size:160px;line-height:1.1;background:#E41951;color:#F3E7D1;border-radius:22px;padding:6px 34px 2px;box-shadow:0 18px 40px rgba(228,25,81,.35)';
      A(pv, 'slam', 1.4, .7);
      const cl = el('div', 'osw', a, 'Günstiger als ein Döner. Billiger geht’s nicht.<div style="font-family:Open Sans;font-size:22px;color:#8f877c;margin-top:8px;font-weight:400">Nur alkoholfreie Getränke · Bier, Hugo Bianco & Hugo Rosato ausgenommen.</div>'); cl.style.cssText += ';font-size:38px;font-weight:600;color:#F3E7D1;letter-spacing:1px'; A(cl, 'mask', 2.6, .8);
      // Teil B – Wohlfühlen & Kalorien
      const b = el('div', 'abs', root); pos(b, 110, 110, 860); b.style.cssText += ';display:flex;flex-direction:column;gap:16px'; this.b = b;
      el('div', 'kicker', b, 'Satt durch den Tag');
      const bt = el('div', 'anton', b, 'Schnell. Heiß. <span class="red">Satt.</span>'); bt.style.cssText += ';font-size:112px;line-height:1.02';
      el('div', 'osw', b, 'Perfekt für die Mittagspause – auch geliefert.').style.cssText += ';font-size:36px;font-weight:500;color:#F3E7D1';
      if (pr) {
        const card = el('div', '', b); card.style.cssText = 'margin-top:18px;border:2px solid rgba(243,231,209,.18);background:rgba(16,14,15,.72);border-radius:22px;padding:26px 30px;backdrop-filter:blur(8px)';
        card.innerHTML = `<div class="osw" style="font-size:24px;letter-spacing:5px;text-transform:uppercase;color:#ff2d63;font-weight:600">Beispiel-Mittagsmenü</div>
          <div class="anton" style="font-size:50px;line-height:1.1;margin-top:6px">${pz ? pz.name : ''} 20 cm<br><span style="color:#a9a39a">+</span> ${pr.drink}</div>
          <div style="display:flex;gap:36px;align-items:flex-end;margin-top:16px">
            <div><div class="anton kc" style="font-size:118px;line-height:1">0</div><div class="osw" style="font-size:24px;letter-spacing:4px;color:#a9a39a;text-transform:uppercase">kcal gesamt</div></div>
            ${pr.protein ? `<div><div class="anton" style="font-size:64px;line-height:1;color:#F3E7D1">${String(pr.protein).replace('.', ',')} g</div><div class="osw" style="font-size:24px;letter-spacing:4px;color:#a9a39a;text-transform:uppercase">Eiweiß</div></div>` : ''}
          </div>
          ${pr.save ? `<div class="osw" style="margin-top:16px;font-size:28px;font-weight:600;color:#7be0a0">${pr.save}</div>` : ''}`;
        this.kc = card.querySelector('.kc'); this.kcal = pr.kcal; this.card = card;
        const fn = el('div', 'osw', b, 'Nährwerte laut Randy’s Nährwerttabelle'); fn.style.cssText += ';font-size:20px;color:#7d766e;letter-spacing:1px';
      }
      // Bühne rechts
      const st = el('div', 'abs', root); pos(st, 980, 150, 820, 800);
      const pl = el('div', 'abs', st); pos(pl, 40, 500, 740, 280); pl.style.cssText += ';border-radius:50%;background:radial-gradient(ellipse,rgba(228,25,81,.35),rgba(0,0,0,0) 70%)';
      this.cb = combo(st, spec, 820, 800, true, .4);
      // Stempel „Günstiger als ein Döner“
      const stp = el('div', 'abs', root); pos(stp, 1560, 100, 300, 300); stp.style.zIndex = 5; this.stp = stp;
      stp.innerHTML = `<svg viewBox="0 0 200 200" style="width:100%;height:100%;filter:drop-shadow(0 16px 26px rgba(0,0,0,.55))"><circle cx="100" cy="100" r="96" fill="#F3E7D1"/><circle cx="100" cy="100" r="86" fill="#E41951"/><circle cx="100" cy="100" r="78" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 5"/>
        <text x="100" y="74" text-anchor="middle" font-family="Oswald" font-weight="600" font-size="17" letter-spacing="3" fill="#ffe3ea">GÜNSTIGER</text>
        <text x="100" y="98" text-anchor="middle" font-family="Oswald" font-weight="600" font-size="17" letter-spacing="3" fill="#ffe3ea">ALS EIN</text>
        <text x="100" y="140" text-anchor="middle" font-family="Anton" font-size="44" fill="#F3E7D1">DÖNER!</text></svg>`;
    },
    update(t) {
      this.cb.update(t);
      const sk = prog(t, 2.2, .7, 'back'), so = prog(t, dur - .9, .5, 'in');
      this.stp.style.transform = `scale(${Math.max(0, sk) * (1 + Math.sin(t * 3.2) * .025)}) rotate(${12 + (1 - Math.min(1, sk)) * 50}deg)`; this.stp.style.opacity = clamp(sk * 3) * (1 - so);
      const ao = prog(t, TB - .6, .6, 'in'), bi = prog(t, TB, .8);
      this.a.style.opacity = 1 - ao; this.a.style.transform = `translateX(${-ao * 120}px)`;
      const bo = prog(t, dur - .9, .6, 'in');
      this.b.style.opacity = bi * (1 - bo); this.b.style.transform = `translateX(${(1 - bi) * 120}px)`;
      if (this.kc) { const c = prog(t, TB + .5, 1.6, 'out'); this.kc.textContent = Math.round(this.kcal * c).toLocaleString('de-DE'); }
    }
  };
};

/* ---- Produkt-Spotlight: einzelne Produkte groß in Szene ---- */
S.spot = (o) => {
  const items = (o.items || []).filter(Boolean), per = o.per || 5, dur = o.dur || Math.max(8, items.length * per + .6);
  return {
    dur, embers: .7, glow: [1330, 560, 1], ticker: true,
    build(root) {
      this.o1 = bigOutline(root, o.title || 'Randy’s', 610, 300, 18, -1);
      // Lichtkegel
      const beam = el('div', 'abs', root); pos(beam, 860, -80, 940, 1100); beam.style.cssText += ';background:conic-gradient(from 160deg at 50% 0%,rgba(255,240,220,0) 0deg,rgba(255,240,220,.16) 12deg,rgba(255,240,220,.22) 20deg,rgba(255,240,220,.16) 28deg,rgba(255,240,220,0) 40deg);filter:blur(10px)'; A(beam, 'fade', .1, 1.2); this.beam = beam;
      // Sockel aus Schiefer
      const ped = el('div', 'abs', root); pos(ped, 1030, 770, 600, 150); ped.style.cssText += ';border-radius:50%;background:#1d1a19 url(img/brand/stone.jpg) center/cover;box-shadow:0 26px 50px rgba(0,0,0,.8),inset 0 4px 0 rgba(255,255,255,.08),0 0 80px rgba(228,25,81,.25)'; A(ped, 'zoom', .2, .8);
      const pedS = el('div', 'abs', root); pos(pedS, 1030, 790, 600, 150); pedS.style.cssText += ';border-radius:50%;background:#0b0a0a;z-index:-1';
      const col = el('div', 'abs', root); pos(col, 110, 150, 820); A(el('div', 'kicker', col, o.kicker || ''), 'left', .2, .6);
      this.slides = items.map((it, i) => {
        const g = el('div', 'abs', root); pos(g, 0, 0, 1920, 1080); g.style.pointerEvents = 'none';
        const tx = el('div', 'abs', g); pos(tx, 110, 210, 820); tx.style.cssText += ';display:flex;flex-direction:column;gap:18px;z-index:5';
        const nm = el('div', 'anton', tx, it.name); nm.style.cssText += `;font-size:${it.name.length > 12 ? 118 : 150}px;line-height:1`;
        if (it.desc) { const d = el('div', 'osw', tx, it.desc); d.style.cssText += ';font-size:36px;font-weight:500;color:#F3E7D1;line-height:1.3'; }
        const row = el('div', '', tx); row.style.cssText = 'display:flex;align-items:center;gap:20px;margin-top:10px';
        if (it.price != null) { const p = el('div', 'anton', row, eu(it.price) + ' €'); p.style.cssText += ';font-size:96px;line-height:1.1;color:#ff2d63'; }
        if (it.size) el('span', 'pill line', row, it.size);
        if (it.note) { const n = el('div', 'osw', tx, it.note); n.style.cssText += ';font-size:28px;font-weight:600;color:#F3E7D1;letter-spacing:2px;text-transform:uppercase;margin-top:6px'; }
        const im = el('img', 'abs', g); im.src = IMG(CUT(it.img) || it.img); pos(im, 950, 170, 760, 650); im.style.cssText += ';z-index:1;object-fit:contain;object-position:50% 100%;filter:drop-shadow(0 30px 30px rgba(0,0,0,.65))';
        const rf = el('img', 'abs', g); rf.src = im.src; pos(rf, 950, 820, 760, 650); rf.style.cssText += ';z-index:0;object-fit:contain;object-position:50% 0%;transform:scaleY(-1);opacity:.14;-webkit-mask-image:linear-gradient(0deg,transparent 70%,#000);mask-image:linear-gradient(0deg,transparent 70%,#000)';
        return { g, tx, im, rf, t0: .3 + i * per };
      });
      // Punkte unten
      if (items.length > 1) { const dots = el('div', 'abs', root); pos(dots, 110, 930, 400); dots.style.cssText += ';display:flex;gap:12px'; this.dots = items.map(() => { const d = el('div', '', dots); d.style.cssText = 'width:44px;height:8px;border-radius:4px;background:rgba(243,231,209,.25)'; return d; }); }
    },
    update(t) {
      this.o1.update(t);
      this.beam.style.transform = `rotate(${Math.sin(t * .7) * 3}deg)`;
      this.slides.forEach((s, i) => {
        const last = i === this.slides.length - 1;
        const k = prog(t, s.t0, .9, 'out5'), x = last ? prog(t, dur - .8, .6, 'in') : prog(t, s.t0 + per - .55, .55, 'in');
        const on = t > s.t0 - .05 && (last ? t < dur : t < s.t0 + per);
        s.g.style.visibility = on ? 'visible' : 'hidden';
        if (!on) return;
        s.tx.style.opacity = k * (1 - x); s.tx.style.transform = `translateY(${(1 - k) * 60 - x * 40}px)`;
        s.tx.style.clipPath = `inset(-10% ${(1 - k) * 100}% -10% 0)`;
        const bob = Math.sin(t * 1.4 + i) * 10, rot = Math.sin(t * .9 + i) * 2;
        const mx = (1 - k) * 700 + x * 900;
        s.im.style.transform = `translate(${mx}px,${bob - (1 - k) * 60}px) rotate(${rot + (1 - k) * 18 + x * 14}deg) scale(${mix(.7, 1, k)})`;
        s.im.style.opacity = clamp(k * 2) * (1 - x); s.im.style.filter = `drop-shadow(0 30px 30px rgba(0,0,0,.65)) blur(${((1 - k) + x) * 10}px)`;
        s.rf.style.transform = `translate(${mx}px,${-bob}px) scaleY(-1)`; s.rf.style.opacity = .14 * k * (1 - x);
        if (this.dots) this.dots.forEach((d, j) => { d.style.background = j === i ? '#E41951' : 'rgba(243,231,209,.25)'; });
      });
    }
  };
};

/* ---- Pizza-Tag fürs Team (Team-Abo aus dem Flyer) ---- */
S.team = (o) => {
  const dur = o.dur || 16, TA = R.teamabo;
  return {
    dur, embers: .4, glow: [1300, 600, .8], ticker: true,
    build(root) {
      const col = el('div', 'abs', root); pos(col, 110, 70, 1700);
      A(el('div', 'kicker', col, 'Für Unternehmer & ihre Teams'), 'left', .2, .6);
      const t1 = el('div', 'anton', col); t1.style.cssText += ';font-size:118px;line-height:1.02;margin-top:8px'; twoTone(t1, 'Pizza-Tag fürs Team.', .3);
      const s = el('div', '', col, TA.text); s.style.cssText += ';font-size:28px;color:#b9b0a4;max-width:1180px;line-height:1.35;margin-top:10px'; A(s, 'up', .8, .6);
      (TA.abos || []).forEach((ab, r) => {
        const y = 360 + r * 280;
        const lb = el('div', 'abs', root); pos(lb, 110, y + 40, 400);
        lb.innerHTML = `<div class="anton" style="font-size:58px;line-height:1">${ab.name}</div><div style="font-size:24px;color:#b9b0a4;margin-top:10px">${ab.sub}</div>`; A(lb, 'left', 1.0 + r * .3, .6);
        ab.packs.forEach((p, i) => {
          const c = el('div', 'abs', root); const hot = !!p.hot; pos(c, 560 + i * 420, y + (hot ? 0 : 20), 390, hot ? 250 : 210);
          c.style.cssText += `;border-radius:20px;text-align:center;${hot ? 'background:linear-gradient(160deg,#ff2d63,#b80d3e);box-shadow:0 26px 50px rgba(228,25,81,.35)' : 'background:rgba(22,19,20,.88);border:2px solid rgba(243,231,209,.14)'}`;
          c.innerHTML = `${hot ? '<div class="osw" style="position:absolute;left:50%;top:-20px;transform:translateX(-50%);background:#F3E7D1;color:#111;font-weight:700;font-size:20px;letter-spacing:4px;padding:5px 16px;border-radius:8px;white-space:nowrap">BESTER DEAL</div>' : ''}
            <div class="osw" style="font-size:22px;letter-spacing:4px;font-weight:700;color:${hot ? '#ffe3ea' : '#b9b0a4'};margin-top:${hot ? 34 : 24}px">PAKET ${i + 1} · ${p.n} MENÜS / WOCHE</div>
            <div class="anton" style="font-size:${hot ? 104 : 88}px;line-height:1.05;margin-top:8px">${eu(p.price)}<span style="font-size:.4em"> €</span></div>
            <div class="osw" style="font-size:21px;letter-spacing:2px;color:${hot ? '#ffe3ea' : '#b9b0a4'}">PRO WOCHE · <s>${eu(p.was)} €</s></div>${p.save ? `<div class="osw" style="display:inline-block;margin-top:8px;background:#F3E7D1;color:#E41951;font-weight:700;font-size:20px;letter-spacing:2px;padding:4px 12px;border-radius:6px">DU SPARST ${eu(p.save)} €</div>` : ''}`;
          A(c, 'up', 1.2 + r * .3 + i * .12, .7);
        });
      });
      const ft = el('div', 'abs', root); pos(ft, 110, 955, 1700); ft.style.cssText += ';display:flex;flex-wrap:nowrap;gap:26px;align-items:center';
      ft.innerHTML = TA.bullets.map(b => `<span style="font-size:21px;font-weight:600;color:#F3E7D1;white-space:nowrap"><span style="color:#E41951">●</span> ${b}</span>`).join('');
      A(ft, 'up', 2.0, .7);
      const cta = el('div', 'abs anton', root, `Abo starten: ${I.phone}`); pos(cta, 1370, 40); cta.style.cssText += ';font-size:38px;background:#E41951;padding:10px 26px;border-radius:12px;white-space:nowrap'; A(cta, 'pop', 2.2, .6, { t: 'rotate(-3deg)' });
    },
    update(t) {}
  };
};

/* ---- Video-Clip ---- */
S.clip = (o) => {
  const rate = o.rate || 1, dur = o.len / rate;
  return {
    dur, embers: 0, glow: null, ticker: false, clip: o,
    build(root) {
      this.media = attachClip(root, o.src, rate);
      const mv = root.querySelector('.layer'); if (!LEICHT && mv && o.grade !== false) mv.style.filter = o.grade || 'contrast(1.06) saturate(1.1)';
      const v = el('div', 'layer', root); v.style.background = 'linear-gradient(180deg,rgba(0,0,0,.35) 0%,rgba(0,0,0,0) 22%,rgba(0,0,0,0) 55%,rgba(0,0,0,.75) 100%)';
      if (o.bug !== false) { const b = el('img', 'bug', root); b.src = 'img/brand/logo2.png'; A(b, 'fade', .2, .6); }
      if (o.panel) {
        const P = o.panel, pn = el('div', 'layer', root); pn.style.background = 'linear-gradient(90deg,#0b0a0a 0%,#0b0a0a 30%,rgba(11,10,10,.85) 40%,rgba(11,10,10,0) 58%)';
        A(pn, 'fade', 0, .01, { n: '1' });
        const tx = el('div', 'abs', root); pos(tx, 110, 250, 720); tx.style.cssText += ';display:flex;flex-direction:column;gap:16px';
        A(el('div', 'kicker', tx, P.kicker || ''), 'left', .2, .6);
        const h = el('div', 'anton', tx); h.style.cssText += ';font-size:150px;line-height:1'; words(h, P.title, 'up', .35, .1);
        if (P.sub) A(el('div', 'osw', tx, P.sub), 'up', .8, .6).style.cssText += ';font-size:40px;font-weight:500;color:#F3E7D1;line-height:1.3';
        if (P.price) A(el('div', 'anton', tx, P.price), 'slam', 1.2, .6).style.cssText += ';font-size:110px;color:#ff2d63;line-height:1.1';
      }
      if (o.title) {
        const lw = el('div', 'lower', root);
        if (o.lowerRight) { lw.style.left = 'auto'; lw.style.right = '90px'; lw.style.alignItems = 'flex-end'; }
        if (o.lowerTop) { lw.style.bottom = 'auto'; lw.style.top = '230px'; } // Titel oben, wenn unten das Motiv steht
        A(el('div', 'lt', lw, o.title), 'mask', .35, .7);
        if (o.sub) A(el('div', 'ls', lw, o.sub), 'mask', .6, .7);
      }
    },
    update(t) { this.media.update(t); }
  };
};

/* ---- Intro / Logo-Sting ---- */
S.intro = (o) => {
  const dur = o.dur || 9;
  return {
    dur, embers: 1, glow: [960, 470, 1.2], ticker: false,
    build(root) {
      const ring = el('div', 'abs', root); pos(ring, 960 - 400, 450 - 400, 800, 800);
      ring.style.cssText += ';border-radius:50%;border:3px solid rgba(228,25,81,.9);box-shadow:0 0 60px rgba(228,25,81,.6), inset 0 0 60px rgba(228,25,81,.4)';
      this.ring = ring;
      const fig = el('img', 'abs', root); fig.src = 'img/brand/logo3.png'; pos(fig, 960 - 330, 110, 660); this.fig = fig;
      this.flash = el('div', 'layer', root); this.flash.style.background = 'radial-gradient(circle at 50% 42%,rgba(255,255,255,.9),rgba(228,25,81,.4) 30%,rgba(0,0,0,0) 60%)';
      const tg = el('div', 'abs anton', root); pos(tg, 0, 780, 1920); tg.style.textAlign = 'center'; tg.style.fontSize = '96px';
      words(tg, o.line1 || 'Deine Pizza.', 'up', 2.4, .12);
      words(tg, o.line2 || 'Deine Regeln.', 'up', 2.75, .12, 'red');
      const sb = el('div', 'abs kicker', root, o.sub || 'Im Nettelfelde 1 · Lindwedel · Abholung & Lieferung'); pos(sb, 0, 905, 1920);
      sb.style.textAlign = 'center'; sb.style.color = '#F3E7D1'; A(sb, 'up', 3.3, .8);
    },
    update(t) {
      const k = prog(t, .6, 1.1, 'expo');
      this.fig.style.transform = `scale(${mix(2.2, 1, k)}) translateY(${(1 - k) * -40}px)`;
      this.fig.style.opacity = clamp((t - .5) * 2) * (1 - prog(t, dur - .8, .6, 'in'));
      if (!LEICHT) this.fig.style.filter = `drop-shadow(0 0 ${30 + Math.sin(t * 3) * 10}px rgba(228,25,81,.45)) blur(${(1 - k) * 12}px)`;
      const rk = prog(t, 1.3, 1.6, 'out');
      this.ring.style.transform = `scale(${mix(.2, 1.6, rk)})`; this.ring.style.opacity = (1 - rk) * (t > 1.3 ? 1 : 0);
      const fk = prog(t, 1.25, .12, 'out') * (1 - prog(t, 1.4, .7, 'out'));
      this.flash.style.opacity = fk;
    }
  };
};

/* ---- Bestellen / QR ---- */
S.cta = (o) => {
  const dur = o.dur || 13;
  return {
    dur, embers: .7, glow: [1450, 520, 1], ticker: true,
    build(root) {
      this.pz = pizza3d(root, o.pz || 'p/16', 820, 1430, 590, { tilt: 56, spin: 7, steam: true });
      const col = el('div', 'abs', root); pos(col, 110, 100, 1000);
      A(el('div', 'kicker', col, o.kicker || 'Hunger? Wir sind bereit.'), 'left', .2, .7);
      const t1 = el('div', 'anton', col); t1.style.fontSize = '190px'; t1.style.marginTop = '6px';
      words(t1, o.title || 'Jetzt bestellen', 'up', .3, .14);
      const opts = el('div', '', col); opts.style.cssText = 'display:flex;gap:26px;margin-top:30px';
      [['bag', 'Abholen', 'Fertig in Minuten'], ['scooter', 'Liefern lassen', 'Heiß an deine Tür']].forEach((a, i) => {
        const b = el('div', '', opts); b.style.cssText = 'display:flex;align-items:center;gap:20px;background:rgba(20,20,20,.8);border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:22px 30px';
        b.innerHTML = `<span style="width:66px;height:66px;display:block">${ICON[a[0]]}</span><span><span class="anton" style="font-size:46px;display:block">${a[1]}</span><span style="color:#a9a39a;font-size:24px">${a[2]}</span></span>`;
        A(b, 'flipX', .9 + i * .15, .8);
      });
      const ph = el('div', '', col); ph.style.cssText = 'display:flex;align-items:center;gap:22px;margin-top:40px';
      ph.innerHTML = `<span style="width:84px;height:84px;display:block;background:#E41951;border-radius:50%;padding:18px">${ICON.phone.replace('class="ico"', 'class="ico" style="stroke:#fff"')}</span><span class="anton" style="font-size:118px;line-height:1">${I.phone}</span>`;
      A(ph, 'left', 1.4, .8);
      const hr = el('div', 'osw', col, `<span style="width:40px;height:40px;display:inline-block;vertical-align:middle;margin-right:14px">${ICON.clock}</span>${I.hours} &nbsp;·&nbsp; ${I.address}`);
      hr.style.cssText += ';font-size:32px;color:#F3E7D1;margin-top:26px;letter-spacing:1px'; A(hr, 'up', 1.7, .7);
      const qr = el('div', 'abs qr', root); pos(qr, 1460, 230, 360);
      qr.innerHTML = `<img src="img/brand/qr-shop.png"><div style="text-align:center;color:#0b0b0b;margin-top:10px;font-family:Oswald;font-weight:700;font-size:26px;letter-spacing:2px">ONLINE BESTELLEN</div><div style="text-align:center;color:#E41951;font-family:Oswald;font-weight:600;font-size:22px">${I.web}</div>`;
      qr.dataset.t = 'rotate(4deg)'; A(qr, 'pop', 1.1, .8); this.qr = qr;
    },
    update(t) {
      this.pz.update(t, { lift: 1 - prog(t, .1, 1.2, 'back') });
      this.pz.el.style.opacity = prog(t, 0, .8) * (1 - prog(t, dur - .8, .6, 'in'));
      this.pz.el.style.filter = LEICHT ? 'brightness(.5)' : 'brightness(.55) blur(1.5px)';
    }
  };
};

/* ---- Instagram ---- */
S.insta = (o) => {
  const dur = o.dur || 13;
  return {
    dur, embers: .5, glow: [1420, 520, .9], ticker: true,
    build(root) {
      const col = el('div', 'abs', root); pos(col, 110, 140, 1000);
      A(el('div', 'kicker', col, 'Folge uns auf Instagram'), 'left', .2, .7);
      const h = el('div', 'anton', col, I.insta); h.style.cssText += ';font-size:150px;margin-top:10px;text-transform:lowercase'; A(h, 'mask', .35, .9);
      const cnt = el('div', '', col); cnt.style.cssText = 'display:flex;align-items:baseline;gap:20px;margin-top:20px';
      this.num = el('span', 'anton red', cnt); this.num.style.fontSize = '130px';
      el('span', 'osw', cnt, 'Follower').style.cssText = 'font-size:46px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:#F3E7D1';
      A(cnt, 'up', .7, .7);
      const tx = el('div', '', col, 'Neue Sorten, Ehrenpizza des Monats und Aktionen siehst du dort zuerst.');
      tx.style.cssText = 'font-size:38px;font-weight:600;line-height:1.35;color:#d8d1c5;max-width:860px;margin-top:20px'; A(tx, 'up', 1.1, .7);
      const qr = el('div', 'abs qr', root); pos(qr, 110, 700, 230); qr.style.padding = '12px'; qr.style.borderRadius = '20px';
      qr.innerHTML = '<img src="img/brand/qr-insta.png">'; A(qr, 'pop', 1.5, .7);
      const sc = el('div', 'abs osw', root, 'Scannen &amp; folgen'); pos(sc, 370, 790, 500); sc.style.cssText += ';font-size:40px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#F3E7D1'; A(sc, 'left', 1.7, .7);
      // Handy
      const ph = el('div', 'abs', root); pos(ph, 1250, 70, 470, 900); ph.style.perspective = '2000px';
      const body = el('div', 'abs', ph); pos(body, 0, 0, 470, 900);
      body.style.cssText += ';border-radius:64px;background:#111;border:14px solid #1e1e1e;box-shadow:0 60px 120px rgba(0,0,0,.8),0 0 0 2px rgba(255,255,255,.08);overflow:hidden';
      this.body = body; A(ph, 'right', .3, 1.0);
      const top = el('div', 'abs', body); pos(top, 0, 0, 442, 150); top.style.cssText += ';background:#0b0b0b;z-index:2;display:flex;align-items:center;gap:16px;padding:40px 26px 0';
      top.innerHTML = `<img src="img/brand/logo3.png" style="width:74px;height:74px;border-radius:50%;background:#F3E7D1;object-fit:contain;padding:6px"><div><div style="font-weight:700;font-size:24px">randys.pizza</div><div style="color:#8f8a83;font-size:18px">Randy‘s Pizza Lindwedel</div></div>`;
      const feed = el('div', 'abs', body); pos(feed, 0, 150, 442); this.feed = feed;
      const pics = ['p/01', 'x/03', 'p/15', 'x/30', 'p/17', 'x/05', 'p/11', 'x/59', 'p/22', 'x/06', 'p/09', 'x/36', 'p/13', 'x/70', 'p/25', 'x/07', 'p/14', 'x/04', 'p/26', 'x/33', 'p/10'];
      pics.forEach((p, i) => { const im = el('img', '', feed); im.src = IMG(p); im.style.cssText = `position:absolute;left:${(i % 3) * 148}px;top:${Math.floor(i / 3) * 148}px;width:146px;height:146px;object-fit:cover;background:#151515`; });
    },
    update(t) {
      const n = Math.round(1787 * prog(t, .7, 2.2, 'out'));
      this.num.textContent = n.toLocaleString('de-DE');
      this.feed.style.transform = `translateY(${-((t * 38) % 444)}px)`;
      this.body.style.transform = `rotateY(${-14 + Math.sin(t * .5) * 4}deg) rotateX(${3 + Math.sin(t * .7) * 2}deg)`;
    }
  };
};

/* ---- Größen ---- */
S.sizes = (o) => {
  const dur = o.dur || 12;
  return {
    dur, embers: .6, glow: [960, 600, .8], ticker: true,
    build(root) {
      const hd = el('div', 'abs', root); pos(hd, 0, 70, 1920); hd.style.textAlign = 'center';
      A(el('div', 'kicker', hd, 'Für jeden Hunger'), 'up', .2, .7);
      const t1 = el('div', 'anton', hd); t1.style.fontSize = '120px'; t1.style.marginTop = '6px'; words(t1, 'Drei Größen. Ein Geschmack.', 'up', .3, .1);
      const it = o.item || R.bestof[7];
      const sz = [330, 430, 530], xs = [360, 900, 1530], labels = ['Für den kleinen Hunger', 'Der Allrounder', 'Zum Teilen'];
      this.pz = sz.map((s, i) => pizza3d(root, it.img, s, xs[i], 560, { tilt: 0, spin: 10, seed: i * 2, steam: i === 2 }));
      sz.forEach((s, i) => {
        const lb = el('div', 'abs', root); pos(lb, xs[i] - 260, 860, 520); lb.style.textAlign = 'center';
        lb.innerHTML = `<div class="anton" style="font-size:84px">${I.sizes[i]}</div><div class="osw" style="font-size:28px;color:#a9a39a;letter-spacing:2px;text-transform:uppercase">${labels[i]}</div>`;
        A(lb, 'up', 1.2 + i * .25, .7);
      });
    },
    update(t) {
      this.pz.forEach((p, i) => {
        const k = prog(t, .5 + i * .25, 1, 'back'), out = prog(t, dur - .9, .7, 'in');
        p.el.style.transform = `translateY(${(1 - k) * -500 + out * 60}px) scale(${k * (1 - out * .2)})`;
        p.el.style.opacity = clamp(k * 2) * (1 - out);
        p.update(t);
      });
    }
  };
};

/* ---- Half & Half ---- */
S.halfhalf = (o) => {
  const dur = o.dur || 14;
  return {
    dur, embers: .8, glow: [1320, 540, 1], ticker: true,
    build(root) {
      const a = o.a || R.bestof[0], b = o.b || R.bestof[2];
      const wrap = el('div', 'abs', root); pos(wrap, 1320 - 400, 540 - 400, 800, 800); wrap.style.perspective = '1800px';
      this.L = pizza3d(wrap, a.img, 760, 400, 400, { tilt: 46, spin: 0, glow: true, thick: 6, plate: false });
      this.Rr = pizza3d(wrap, b.img, 760, 400, 400, { tilt: 46, spin: 0, glow: false, thick: 6, plate: false });
      this.L.el.querySelector('.spin').style.clipPath = 'inset(0 50% 0 0)';
      this.Rr.el.querySelector('.spin').style.clipPath = 'inset(0 0 0 50%)';
      this.L.el.querySelectorAll('.disc').forEach(d => d.style.clipPath = 'inset(0 50% 0 0)');
      this.Rr.el.querySelectorAll('.disc').forEach(d => d.style.clipPath = 'inset(0 0 0 50%)');
      this.wrap = wrap;
      const col = el('div', 'abs', root); pos(col, 110, 130, 820);
      A(el('div', 'kicker', col, 'Randy’s Half & Half'), 'left', .2, .7);
      ['Zwei Sorten.', 'Zwei halbe Preise.', 'Eine Pizza.'].forEach((s, i) => {
        const l = el('div', 'anton' + (i === 2 ? ' red' : ''), col, s); l.style.fontSize = '112px'; l.style.marginTop = i ? '4px' : '14px';
        A(l, 'mask', 1.2 + i * .7, .7);
      });
      const n = el('div', '', col); n.style.cssText = 'display:flex;gap:16px;margin-top:40px;flex-wrap:wrap';
      ['210 Varianten', 'Alle 21 Pizzen', '20 · 26 · 32 cm'].forEach((s, i) => A(el('span', 'pill line', n, s), 'pop', 3.4 + i * .12, .6));
      const nm = el('div', 'abs osw', root); pos(nm, 940, 930, 760); nm.style.cssText += ';text-align:center;font-size:34px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:#F3E7D1';
      nm.innerHTML = `${a.name} <span style="color:#E41951">+</span> ${b.name}`; A(nm, 'up', 2.4, .7);
    },
    update(t) {
      const k = prog(t, .3, 1.4, 'out5');
      const out = prog(t, dur - .9, .7, 'in');
      this.L.el.style.transform = `translateX(${-(1 - k) * 900}px) rotate(${-(1 - k) * 40}deg)`;
      this.Rr.el.style.transform = `translateX(${(1 - k) * 900}px) rotate(${(1 - k) * 40}deg)`;
      const rot = t > 1.7 ? (t - 1.7) * 9 : 0;
      this.L.update(t, { spinAdd: rot }); this.Rr.update(t, { spinAdd: rot });
      this.wrap.style.opacity = 1 - out; this.wrap.style.transform = `scale(${1 - out * .2})`;
    }
  };
};

/* ---- Make your Own ---- */
S.myo = (o) => {
  const dur = o.dur || 16, m = R.makeyourown, sc = m.sauce || 1, base = m.prices.map(p => p - sc);
  const tri = (a, plus) => `<div style="display:flex;gap:8px;margin-top:12px">${a.map((p, i) => `<div style="flex:1;background:#F3E7D1;color:#111;border-radius:8px;text-align:center;padding:5px 0 3px"><div style="font-size:15px;color:#6b645b">${['20', '26', '32'][i]} cm</div><div class="anton" style="font-size:30px;line-height:1.1">${plus ? '+' : ''}${eu(p)}${plus ? '' : ' €'}</div></div>`).join('')}</div>`;
  const tag = s => `|<div class="anton" style="display:inline-block;margin-top:12px;background:#F3E7D1;color:#111;border-radius:7px;padding:4px 14px 2px;font-size:28px">${s}</div>`;
  return {
    dur, embers: .5, glow: [1600, 300, .7], ticker: true,
    build(root) {
      this.pz = pizza3d(root, 'p/18', 440, 1660, 210, { tilt: 50, spin: 6, steam: true });
      const hd = el('div', 'abs', root); pos(hd, 110, 60, 1300);
      A(el('div', 'kicker', hd, 'Build it your way'), 'left', .2, .7);
      const t1 = el('div', 'anton', hd); t1.style.fontSize = '120px'; t1.style.marginTop = '6px'; twoTone(t1, 'Make your Own', .3);
      const sb = el('div', '', hd, 'In sieben Schritten zu deiner Lieblingspizza.'); sb.style.cssText = 'font-size:30px;color:#b9b0a4;margin-top:8px'; A(sb, 'up', .7, .6);
      const steps = [
        ['Größe wählen', tri(base) + '<div class="sm">Randy’s Classic Teig</div>'],
        ['Grundsauce wählen' + tag('+' + eu(sc) + ' €'), '<div class="sm">Pflicht · alle Größen</div><div class="sm">Tomate, Tzatziki, American, BBQ, Chili Cheese, Chili-Mayo, Hollandaise, Hot Dog, Petersilien-Pesto, Sour Cream</div>'],
        ['Zweite Sauce dazu' + tag('+' + eu(sc) + ' €'), '<div class="sm">optional · gleiche Auswahl</div>'],
        ['Grundkäse wählen' + tag('Inklusive'), '<div class="sm">mit Käse oder ohne Käse</div>'],
        ['Zutaten', tri(m.veg || [1.3, 1.6, 1.8], 1) + '<div class="sm">Käse, Ananas, Brokkoli, Mais, Tasty-Tomaten, Spinat, Jalapeños, Paprika, Champignons, Gurken …</div>'],
        ['Fleisch & Fisch', tri(m.meat || [1.9, 2.2, 2.4], 1) + '<div class="sm">Schinken, Bacon, Salami, Thunfisch, Lachs, Gyros, Hähnchenstreifen, Rinderhack …</div>'],
        ['Extra Käse obendrauf' + tag('+' + eu(m.extraCheese || 1.5) + ' €'), '<div class="sm">Käse, Gouda, Cheddar oder Feta</div><div class="sm" style="color:#7ed957;margin-top:14px">Gratis on top: Röstzwiebeln & Pizzagewürz</div>']
      ];
      steps.forEach((s, i) => {
        const r = i < 4 ? 0 : 1, k = r ? i - 4 : i, w = r ? 560 : 410, x = 110 + k * (w + 20), y = r ? 690 : 360;
        const c = el('div', 'card', root); pos(c, x, y, w, r ? 310 : 310);
        const [ttl, tg = ''] = s[0].split('|');
        c.innerHTML = `<div style="position:absolute;left:24px;right:22px;top:22px"><div style="display:flex;align-items:center;gap:14px"><div class="anton" style="flex:none;width:46px;height:46px;border-radius:50%;background:#E41951;display:flex;align-items:center;justify-content:center;font-size:30px;line-height:1">${i + 1}</div><div class="anton" style="flex:1;font-size:34px;line-height:1">${ttl}</div></div>${tg}${s[1]}</div>`;
        A(c, 'up', .9 + i * .18, .7);
      });
    },
    update(t) { this.pz.update(t); this.pz.el.style.opacity = prog(t, 0, 1) * (1 - prog(t, dur - .8, .6, 'in')); }
  };
};

/* ---- Verkaufsschlager (3D-Karussell) ---- */
S.top5 = (o) => {
  const dur = o.dur || 15;
  const mp = id => { const m = R.menus.find(x => x.id === id); return m ? eu(m.price) + ' €' : ''; };
  const EPn = R.ehrenpizza;
  const list = [['Sweet Single Menü', 'x/03', mp('sweetsingle'), 'sweetsingle'], ['Randy’s Caesar', 'x/59', R.salads[1] ? eu(R.salads[1].price) + ' €' : ''], ['Netflix & Chill', 'x/05', mp('netflix'), 'netflix'], [EPn ? EPn.name + ' Pizza' : 'Peperoni Love', EPn ? EPn.img : 'p/15', EPn ? 'ab ' + eu(EPn.prices[0]) + ' €' : ''], ['Single Menü', 'x/04', mp('single'), 'single']];
  return {
    dur, embers: .7, glow: [960, 560, 1], ticker: false,
    build(root) {
      const hd = el('div', 'abs', root); pos(hd, 0, 60, 1920); hd.style.textAlign = 'center';
      A(el('div', 'kicker', hd, 'Was Lindwedel gerade bestellt'), 'up', .2, .7);
      const t1 = el('div', 'anton', hd); t1.style.fontSize = '120px'; t1.style.marginTop = '6px'; twoTone(t1, 'Unsere Verkaufsschlager', .3);
      const sc = el('div', 'abs', root); pos(sc, 0, 300, 1920, 700); sc.style.perspective = '2200px';
      const ring = el('div', 'abs', sc); pos(ring, 960, 330, 0, 0); ring.style.transformStyle = 'preserve-3d'; this.ring = ring;
      this.cards = list.concat(list).map((it, i) => {
        const c = el('div', 'card', ring); pos(c, -210, -300, 420, 600);
        const cs = it[3] ? COMBO[it[3]] : null;
        c.innerHTML = (cs ? '' : `<img src="${IMG(CUT(it[1]) || it[1])}" style="position:absolute;left:20px;top:20px;width:380px;height:380px;object-fit:${CUT(it[1]) ? 'contain' : 'cover'};border-radius:${it[1].startsWith('p/') ? '50%' : '20px'}">`) + `
          <div class="anton" style="position:absolute;left:0;right:0;top:430px;text-align:center;font-size:46px">${it[0]}</div>
          <div class="anton" style="position:absolute;left:0;right:0;top:505px;text-align:center;font-size:52px;color:#ff2d63">${it[2]}</div>`;
        c.style.backfaceVisibility = 'hidden';
        if (cs) { const h = el('div', 'abs', c); pos(h, 10, 10, 400, 400); c._cb = combo(h, cs, 400, 400, false); }
        return c;
      });
      A(sc, 'zoom', .5, 1.2);
    },
    update(t) {
      const a = t * 22 + 0;
      this.ring.style.transform = `translateZ(-820px) rotateX(-5deg) rotateY(${-a}deg)`;
      this.cards.forEach((c, i) => {
        const ang = i * 36;
        c.style.transform = `rotateY(${ang}deg) translateZ(820px)`;
        const rel = ((ang - a) % 360 + 540) % 360 - 180;
        if (LEICHT) c.style.opacity = mix(1, .45, Math.min(1, Math.abs(rel) / 120)).toFixed(3); else c.style.filter = `brightness(${mix(1.05, .35, Math.min(1, Math.abs(rel) / 120))})`;
        if (c._cb) c._cb.update(t);
      });
    }
  };
};

/* ---- Statement (Typo) ---- */
S.statement = (o) => {
  const dur = o.dur || 8;
  return {
    dur, embers: 1, glow: [960, 820, .9], ticker: false,
    build(root) {
      this.pz = pizza3d(root, o.pz || 'p/19', 680, 960, 850, { tilt: 62, spin: 12, steam: true });
      const box = el('div', 'abs', root); pos(box, 0, 170, 1920); box.style.textAlign = 'center';
      o.lines.forEach((l, i) => {
        const d = el('div', 'anton' + (i === o.lines.length - 1 ? ' red' : ''), box, l);
        d.style.fontSize = (o.size || 170) + 'px'; d.style.textShadow = '0 20px 60px rgba(0,0,0,.8)';
        A(d, i % 2 ? 'right' : 'left', .3 + i * .55, .8);
      });
    },
    update(t) { this.pz.update(t, { lift: 1 - prog(t, 0, 1.4, 'out') }); }
  };
};

/* ---- Bewertungs-Übersicht ---- */
S.revsum = (o) => {
  const dur = o.dur || 13;
  return {
    dur, embers: .5, glow: [960, 420, .9], ticker: true,
    build(root) {
      const hd = el('div', 'abs', root); pos(hd, 0, 80, 1920); hd.style.textAlign = 'center';
      A(el('div', 'kicker', hd, 'Das sagen unsere Gäste'), 'up', .2, .7);
      const row = el('div', '', hd); row.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:40px;margin-top:10px';
      const n = el('div', 'anton', row, I.googleRating); n.style.fontSize = '230px'; A(n, 'slam', .3, .7);
      const r = el('div', '', row); r.style.textAlign = 'left';
      const st = el('div', 'stars', r); [1, 1, 1, 1, .8].forEach((f, i) => A(el('div', '', st, star(f, 90)), 'pop', .7 + i * .1, .5));
      const c = el('div', 'osw', r, `${I.googleCount} Bewertungen bei Google`); c.style.cssText += ';font-size:44px;font-weight:600;color:#F3E7D1;letter-spacing:2px;margin-top:10px'; A(c, 'up', 1.2, .7);
      const tr = el('div', 'abs', root); pos(tr, 0, 610, 1920, 360); this.tr = tr;
      const rv = R.reviews.concat(R.reviews);
      this.cards = rv.map((v, i) => {
        const q = el('div', 'qcard', tr); pos(q, i * 640, 0, 600, 330);
        q.innerHTML = `<div class="stars" style="position:absolute;left:36px;top:30px">${star(1, 34).repeat(5)}</div>
          <div style="position:absolute;left:36px;right:36px;top:84px;font-size:25px;font-weight:600;line-height:1.38;color:#F3E7D1">„${v.text.length > 150 ? v.text.slice(0, v.text.lastIndexOf(' ', 146)) + ' …' : v.text}“</div>
          <div style="position:absolute;left:36px;bottom:26px;font-family:Oswald;font-weight:600;font-size:26px;color:#E41951;letter-spacing:2px">${v.name}</div>`;
        return q;
      });
      A(tr, 'up', 1.4, .9);
    },
    update(t) { this.tr.style.transform = `translateX(${200 - t * 120}px)`; }
  };
};

/* =====================================================================
   SEITENBILDSCHIRME (Menü links / rechts)
   ===================================================================== */
let SIDE = null;
function buildSide(stage, side) {
  const s = el('div', '', stage); s.id = 'side';
  const L = side === 'left';
  s.style[L ? 'left' : 'right'] = '0';
  const bar = el('div', 'bar', s); bar.style[L ? 'left' : 'right'] = '0';
  const px = 72, al = L ? 'left' : 'right';
  const P = (e, top) => { e.style.top = top + 'px'; e.style[al] = px + 'px'; if (!L) e.style.textAlign = 'right'; return e; };
  const logo = el('img', 'logo', s); logo.src = 'img/brand/logo3.png'; logo.style.width = '340px'; P(logo, 34);
  const sk = P(el('div', 'kicker sk', s), 396);
  const st = P(el('div', 'st', s), 436); st.style.width = '420px';
  const ss = P(el('div', 'ss', s), 636);
  const prog = P(el('div', 'prog', s), 700); if (!L) prog.style.flexDirection = 'row-reverse';
  const sl = P(el('div', 'sl', s), 724); sl.style.width = '430px';
  const sizes = P(el('div', 'sizes', s), 826); if (!L) sizes.style.flexDirection = 'row-reverse';
  const hrs = P(el('div', 'hrs', s, `<span style="width:30px;height:30px;display:inline-block;vertical-align:-5px;margin-${L ? 'right' : 'right'}:10px">${ICON.clock}</span>${I.hours}`), 880);
  hrs.style.whiteSpace = 'nowrap'; for (let fs = 28; fs >= 18 && hrs.scrollWidth > 440; fs -= 1) hrs.style.fontSize = fs + 'px';
  const ph = P(el('div', 'ph', s, I.phone), 922);
  const web = P(el('div', 'web', s, I.web), 1004);
  SIDE = { s, sk, st, ss, sl, sizes, prog, L, cur: null };
  return SIDE;
}
function sideSet(o, idx, n) {
  const S2 = SIDE;
  S2.sk.textContent = o.k || ''; S2.st.innerHTML = (o.t || '').replace(/(<br>)([^<]*)$/, '$1<span style="color:#E41951">$2</span>'); S2.ss.textContent = o.s || '';
  S2.st.style.fontSize = ''; for (let fs = 94; fs >= 60 && S2.st.scrollHeight > 196; fs -= 4) S2.st.style.fontSize = fs + 'px';
  S2.sl.style.fontSize = ''; for (let fs = 34; fs >= 24 && S2.sl.scrollHeight > 96; fs -= 2) S2.sl.style.fontSize = fs + 'px'; S2.sl.innerHTML = o.l || '';
  S2.sizes.innerHTML = o.sizes ? I.sizes.map(z => `<span>${z}</span>`).join('') : '';
  S2.prog.innerHTML = Array.from({ length: n }, (_, i) => `<i><b style="width:${i < idx ? 100 : 0}%"></b></i>`).join('');
  S2.bar = S2.prog.children[idx] ? S2.prog.children[idx].firstElementChild : null;
  S2.same = o._same;
}
function sideUpdate(t, dur) {
  const S2 = SIDE;
  const els = [S2.sk, S2.st, S2.ss, S2.sl, S2.sizes];
  els.forEach((e, i) => {
    const k = S2.same ? 1 : prog(t, .05 + i * .08, .6), o = S2.nextSame ? 0 : prog(t, dur - .55 + i * .03, .4, 'in');
    e.style.opacity = k * (1 - o);
    e.style.transform = `translateX(${(S2.L ? -1 : 1) * ((1 - k) * 50 + o * 30)}px)`;
  });
  if (S2.bar) { S2.bar.style.width = '100%'; S2.bar.style.transformOrigin = '0 0'; S2.bar.style.transform = `scaleX(${clamp(t / dur).toFixed(4)})`; }
}

/* Karten mit 3 Produkten */
S.sideCards = (o) => {
  const dur = o.dur || 11, L = SCREEN === 'links';
  return {
    dur, embers: .35, side: o.side, glow: null,
    build(root) {
      const x0 = L ? 600 : 40, cw = 400, gap = 40, top = 50, chh = 980;
      this.items = o.items.map((it, i) => {
        const c = el('div', 'card', root); pos(c, x0 + i * (cw + gap), top, cw, chh);
        A(c, 'flipY', .15 + i * .13, .9, { x: (.9 - i * .1).toString() });
        const r = {};
        if (it.kind === 'pizza') {
          r.pz = pizza3d(c, it.img, 330, cw / 2, 205, { tilt: 30, spin: 10 + i * 2, glow: true, seed: i * 3, thick: 6 });
        } else if (it.kind === 'myo') {
          r.pz = pizza3d(c, 'p/18', 330, cw / 2, 205, { tilt: 30, spin: 10, glow: true, thick: 6 });
        } else {
          const cs = it.combo || null;
          if (cs) { const holder = el('div', 'abs', c); pos(holder, 0, 0, cw, 400); r.cb = combo(holder, cs, cw, 380, false); }
          else r.im = prodImg(c, it.img, 10, 10, cw - 20, 360, { poster: it.poster });
        }
        if (it.tag) { const tg = el('div', 'ctag', c, it.tag); tg.style.right = '22px'; tg.style.top = '372px'; }
        const tb = el('div', '', c); tb.style.cssText = 'position:absolute;left:32px;right:28px;top:430px;display:flex;flex-direction:column;gap:14px';
        const nm = el('div', 'cname', tb, it.name); nm.style.fontSize = Math.min(62, Math.floor(330 / (Math.max(...it.name.split(' ').map(w => w.length)) * .6))) + 'px';
        const ds = el('div', 'cdesc', tb, it.desc || '');
        if (it.items) ds.innerHTML = it.items.map(s => `<div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px"><span style="width:26px;height:26px;flex:none;margin-top:3px">${ICON.check.replace('class="ico"', 'class="ico" style="stroke:#E41951;stroke-width:3"')}</span><span style="color:#F3E7D1;font-weight:600">${ODER(s)}</span></div>`).join('');
        if (it.prices) {
          const pr = el('div', 'cprices', c); pr.style.cssText += ';position:absolute;left:30px;right:30px;bottom:44px';
          it.prices.forEach((p, j) => { el('div', 'cp', pr, `<div class="s">${I.sizes[j].toUpperCase()}</div><div class="v">${eu(p)}</div>`); });
          el('div', '', c).style.cssText = 'position:absolute;left:30px;right:30px;bottom:150px;height:1px;background:rgba(255,255,255,.1)';
        } else {
          const pr = el('div', '', c, `${it.from ? '<span style="font-size:.5em;margin-right:8px;color:#ccc">ab</span>' : ''}${eu(it.price)} €`);
          pr.style.cssText = 'position:absolute;left:30px;bottom:40px;font-family:Anton;font-size:76px;line-height:1;color:#F3E7D1;background:#E41951;padding:14px 26px 10px;border-radius:18px';
          if (it.extra) { const ex = el('div', '', c, it.extra); ex.style.cssText = 'position:absolute;left:34px;bottom:150px;font-family:Oswald;font-weight:600;font-size:25px;letter-spacing:1px;color:#F3E7D1;text-transform:uppercase'; }
        }
        return r;
      });
    },
    update(t) {
      this.items.forEach((r, i) => {
        if (r.pz) r.pz.update(t + i * 3);
        if (r.im) r.im.style.transform = `translateY(${Math.sin(t * 1.1 + i) * 6}px) scale(${1.02 + Math.sin(t * .6 + i) * .02})`;
        if (r.cb) r.cb.update(t + i);
      });
    }
  };
};

/* Großer Einzel-Auftritt auf Seitenbildschirm */
S.sideHero = (o) => {
  const dur = o.dur || 12, L = SCREEN === 'links', it = o.item;
  return {
    dur, embers: .8, side: o.side, glow: null,
    build(root) {
      const x0 = L ? 560 : 0, w = 1360;
      const gl = el('div', 'abs', root); pos(gl, x0, 0, w, 1080); gl.style.background = 'radial-gradient(circle at 62% 46%,rgba(228,25,81,.35),rgba(0,0,0,0) 55%)';
      A(gl, 'fade', 0, 1);
      this.pz = pizza3d(root, it.img, 640, x0 + 940, 390, { tilt: 46, spin: 9, steam: true });
      const col = el('div', 'abs', root); pos(col, x0 + 60, 640, 760);
      A(el('div', 'kicker', col, o.kicker), 'left', .4, .7);
      const nm = el('div', 'anton', col); nm.style.fontSize = Math.min(120, Math.floor(600 / (Math.max(...it.name.split(' ').map(w => w.length)) * .56))) + 'px'; nm.style.marginTop = '6px'; words(nm, it.name, 'up', .5, .1);
      const ds = el('div', '', col, it.desc); ds.style.cssText = 'font-size:28px;color:#c9c2b7;font-weight:600;line-height:1.35;margin-top:12px;max-width:620px'; A(ds, 'up', .9, .7);
      if (it.prices) {
        const pr = el('div', 'abs', root); pos(pr, x0 + 700, 760); pr.style.width = '640px';
        priceTiles(pr, it.prices, 1.2);
        pr.firstElementChild.style.justifyContent = 'flex-end';
      }
      if (o.badge) { const b = el('div', 'pill red abs', root, o.badge); pos(b, x0 + 60, 560); A(b, 'pop', .8, .6); }
      if (o.lines) {
        const ln = el('div', 'abs', root); pos(ln, x0 + 60, 70, 600);
        o.lines.forEach((l, i) => { const d = el('div', 'anton' + (i === o.lines.length - 1 ? ' red' : ''), ln, l); d.style.fontSize = '76px'; A(d, 'mask', .6 + i * .4, .7); });
      }
    },
    update(t) {
      const k = prog(t, .1, 1.2, 'back'), out = prog(t, dur - .8, .7, 'in');
      this.pz.el.style.transform = `scale(${mix(.5, 1, k) * (1 - out * .4)}) translateY(${(1 - k) * -200}px)`;
      this.pz.el.style.opacity = clamp(k * 2) * (1 - out);
      this.pz.update(t, { spinAdd: (1 - k) * -180 });
    }
  };
};

/* Raster auf Seitenbildschirm */
S.sideGrid = (o) => {
  const dur = o.dur || 13, L = SCREEN === 'links';
  return {
    dur, embers: .3, side: o.side, glow: null,
    build(root) {
      const x0 = L ? 600 : 40, gw = 1280, gy = 50, gh = 980, gap = 22, cols = o.cols, rows = Math.ceil(o.items.length / cols);
      const cw = (gw - gap * (cols - 1)) / cols, ch = (gh - gap * (rows - 1)) / rows;
      this.cards = o.items.map((it, i) => {
        const c = el('div', 'card', root); pos(c, x0 + (i % cols) * (cw + gap), gy + Math.floor(i / cols) * (ch + gap), cw, ch);
        if (it.promo) {
          c.style.background = 'linear-gradient(160deg,#ff2d63,#a50c38)';
          c.innerHTML = `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px">${it.promo}</div>`;
        } else {
          const fs = cw < 300 ? 24 : 28, lines = it.name.length * fs * .5 > cw - 24 ? 2 : 1;
          const dl = it.desc ? Math.ceil(it.desc.length * 17 * .5 / (cw * .9)) : 0;
          const txt = lines * fs * 1.1 + dl * 21 + 40 + 12 + 8 * (1 + !!it.desc);
          const isz = Math.max(60, Math.min(cw, ch - txt - 10));
          prodImg(c, it.img, (cw - isz) / 2, 4, isz, isz);
          if (it.flag) { const fl = el('div', 'ctag', c, it.flag); fl.style.cssText += ';position:absolute;left:12px;top:12px;z-index:4'; }
          const st = el('div', '', c); st.style.cssText = 'position:absolute;left:12px;right:12px;bottom:12px;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;z-index:3';
          el('div', '', st, it.name).style.cssText = `font-family:Oswald;font-weight:600;font-size:${cw < 300 ? 24 : 28}px;line-height:1.1;text-transform:uppercase`;
          if (it.desc) el('div', '', st, it.desc).style.cssText = 'font-size:17px;line-height:1.25;color:#a39d94;max-width:94%';
          el('div', '', st, (it.size ? `<span style="color:#8f8a83;font-family:Oswald;font-size:20px;margin-right:8px">${it.size}</span>` : '') + (it.price != null ? eu(it.price) + ' €' : '')).style.cssText = 'font-family:Anton;font-size:36px;line-height:1.1;color:#ff2d63';
        }
        A(c, 'flipX', .15 + i * .05, .7, { x: (.9 - (i % cols) * .05).toString() });
        return c;
      });
    },
    update(t) {
      const n = this.cards.length, step = (dur - 2.4) / n;
      this.cards.forEach((c, i) => {
        const a = 1.4 + i * step, k = E.sine(Math.max(0, 1 - Math.abs(t - a - step / 2) / (step * 1.1)));
        c.style.borderColor = `rgba(228,25,81,${.07 + k * .9})`;
        c.style.boxShadow = `0 30px 60px rgba(0,0,0,.6), 0 0 ${k * 40}px rgba(228,25,81,${k * .5})`;
      });
    }
  };
};


/* =====================================================================
   PROGRAMME (bauen sich aus den Daten – neue/entfernte Produkte laufen automatisch mit)
   ===================================================================== */
const pz = (it) => Object.assign({ kind: 'pizza' }, it);
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
const firstIngredients = (d, n) => d.split(/,\s*/).slice(1, 1 + n).join(', ');

function winterAktiv() {
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][new Date().getMonth()];
  return !!(R.winter && R.winter.length && (!R.winterMonth || R.winterMonth === MON || Q.has('winter')));
}
function playlistMitte() {
  const P = [], B = R.bestof, C = R.classics, M = R.menus, RV = R.reviews || [];
  const ok = x => x && !((x.type === 'hero' || x.type === 'build') && !x.item) && !(x.type === 'deal' && !x.menu) && !(x.type === 'review' && !x.review) && !(x.type === 'grid' && !(x.items && x.items.length));
  const add = (...a) => a.flat(3).forEach(x => { if (ok(x)) P.push(x); });
  const Rn = id => B.find(x => x.id === id) || C.find(x => x.id === id);
  const EP = R.ehrenpizza, mon = I.ehrenMonth || '';
  const ehren = () => EP && ({ type: 'hero', item: EP, kicker: 'Ehrenpizza des Monats', kickerShort: 'Ehrenpizza', tag: EP.tag || ('Nur im ' + mon), tag2: 'Limitiert', seal: 'Ehrenpizza des Monats', sealBig: mon.toUpperCase().slice(0, 9) || 'NEU', sealSmall: 'NUR KURZE ZEIT', dur: 18 });
  const kick = it => B.includes(it) ? `Randy’s Best of · ${String(B.indexOf(it) + 1).padStart(2, '0')} / ${B.length}` : C.includes(it) ? `Randy’s Classics · ${String(C.indexOf(it) + 1).padStart(2, '0')} / ${C.length}` : 'Randy’s Pizza';
  const hero = it => it && { type: 'hero', item: it, kicker: kick(it), kickerShort: B.includes(it) ? 'Best of' : 'Classics', dur: B.includes(it) ? 15 : 14 };
  // Echte Pizza-Videos (z. B. aus Kling): Eintrag in data.js → pizzaClips. Ohne Video zeigt das Board die Pizza mit Foto.
  const KC = R.pizzaClips || {};
  const build = (it, k) => it && (KC[it.id] ? [{ type: 'clip', src: KC[it.id].src, len: KC[it.id].len, rate: 1, title: it.name, sub: 'ab ' + eu(it.prices[0]) + ' €' }, hero(it)] : hero(it));
  const hb = id => hero(Rn(id)), hc = id => hero(Rn(id));
  const clip = (src, len, title, sub, rate) => ({ type: 'clip', src, len, title, sub, rate: rate || .85 });
  const dl = (id, k) => ({ type: 'deal', menu: M.find(x => x.id === id), kicker: k, dur: 14 });
  const rv = (i, p) => ({ type: 'review', review: RV[i % Math.max(1, RV.length)], pz: p, dur: 13 });
  const ab = arr => arr.length ? 'ab ' + eu(Math.min(...arr)) + ' €' : '';
  const n = B.length + C.length, variants = n * (n - 1) / 2;
  const grid = {
    minis: { type: 'grid', kicker: 'Handgemacht · frisch gebacken', title: 'Randy’s Minis', cols: 3, compact: true, items: R.minis, badge: ['Mit Dip nach Wahl', '+ ' + eu(R.dipPrice) + ' €'], dur: 15 },
    dips: { type: 'grid', kicker: 'Der passende Dip zu Pizza & Minis', title: 'Randy’s Dips', cols: 6, compact: true, items: R.dips.map(d => ({ name: d.name, img: d.img, price: R.dipPrice })), badge: ['Jeder Dip', eu(R.dipPrice) + ' €'], dur: 15 },
    drinks: { type: 'grid', kicker: 'Eiskalt dazu', title: 'Randy’s Drinks', cols: 6, compact: true, items: R.drinks, dur: 15 },
    salads: { type: 'grid', kicker: 'Frisch · knackig · satt', title: 'Randy’s Salate', cols: 5, compact: true, items: R.salads.map(x => /garden/i.test(x.name) ? Object.assign({}, x, { flag: 'Auch im Menü' }) : x), badge: ['Im Menü nur', 'Garden'], dur: 14 },
    snacks: { type: 'grid', kicker: 'Für den Abend dazu', title: 'Snacks & Hot Sauce', cols: 5, compact: true, items: R.snacks.slice(0, 3).concat(R.hotsauce, R.snacks.slice(3)).slice(0, 10), dur: 15 }
  };
  const ST = [['Frisch aus', 'dem Ofen.', 'Heiß zu dir.'], ['Echte Zutaten.', 'Echter Geschmack.', 'Randy’s.'], ['Handgemacht.', 'Frisch gebacken.', 'Randy’s Minis.'], ['Hunger?', 'Wir sind', 'bereit.'], ['Zwei Sorten.', 'Eine Pizza.', 'Half & Half.'], ['Deine Pizza.', 'Deine Regeln.', 'Randy’s.']];
  const PZ = ['p/19', 'p/26', 'p/09', 'p/16', 'p/11', 'p/15'];
  const stmt = i => ({ type: 'statement', lines: ST[i % ST.length], pz: PZ[i % PZ.length], dur: 8 });
  let lunchN = 0; const lunch = () => ({ type: 'lunch', n: lunchN++, dur: 18 });
  const dipName = n => R.dips.find(d => d.name === n);
  const spot = (kicker, title, items, per = 4.6) => { items = items.filter(Boolean); return items.length ? { type: 'spot', kicker, title, items, per, dur: items.length * per + .6 } : null; };
  const SP = {
    dips: () => spot('Dip nach Wahl · je ' + eu(R.dipPrice) + ' €', 'Dips', ['Knoblauch', 'Chili Cheese', 'Hollandaise'].map(dipName).filter(Boolean).map(d => ({ name: d.name, img: d.img, price: R.dipPrice, desc: 'Perfekt zu Minis, Pizza & Rand', note: R.dips.length + ' Sorten zur Wahl' }))),
    minis: () => spot('Handgemacht · frisch gebacken', 'Minis', R.minis.slice(0, 3).map(m => ({ name: m.name, img: m.img, price: m.price, desc: m.desc || 'Pizza-Brötchen, frisch aus dem Ofen', note: 'Mit Dip nach Wahl: ' + eu(m.price + R.dipPrice) + ' €' }))),
    salads: () => spot('Frisch · knackig · satt', 'Salate', R.salads.slice(0, 3).map(s => ({ name: s.name, img: s.img, price: s.price, desc: s.desc, note: /garden/i.test(s.name) ? 'Auch im Menü wählbar' : 'Nur einzeln, nicht im Menü' }))),
    hot: () => spot('Randy’s Hot Sauce', 'Hot Sauce', R.hotsauce.map(h => ({ name: h.name, img: h.img, price: h.price, size: h.size, desc: h.desc })), 5),
    drinks: () => spot('Eiskalt dazu', 'Drinks', R.drinks.filter(d => /Cola Zero|Spezi|Red Bull/.test(d.name)).slice(0, 3).map(d => ({ name: d.name, img: d.img, price: d.price, size: d.size })))
  };

  /* ---------- Runde 1 (Viertelstunde mit allen Highlights) ---------- */
  const WZ = winterAktiv() ? R.winter.map(w => ({ type: 'hero', item: w, winter: true, kicker: 'Ehrenpizza Dezember · Winterzauber ' + w.figur, kickerShort: 'Winterzauber', tag: w.tag || 'Nur im Dezember', tag2: 'Randy & Sandy', line: w.desc ? '' : 'Unsere Winterpizza. ' + w.figur + 's Wahl.', seal: 'Winterzauber', sealBig: 'DEZ', dur: 15 })) : [];
  add({ type: 'intro', dur: 9, sub: `${I.address} · Abholung & Lieferung` }, WZ.length ? WZ : ehren());
  add(clip('kueche', 13.5, 'Handgemacht in Lindwedel', 'Frisch belegt · heiß aus dem Ofen', 1));
  add(clip('cheese', 3.77, 'Frisch aus dem Ofen', I.hours, .75), hb('peperoni'), hb('hawaii'), rv(0, 'p/15'));
  add({ type: 'clip', src: 'van', len: 6.35, rate: .85, title: null }, { type: 'delivery' });
  add(dl('netflix', 'Randy’s Menü für zwei'), clip('netflix', 4.8, null, null, .9), hb('hotdog'), hb('diablo'));
  add(stmt(2), grid.minis, { type: 'clip', src: 'garlic', len: 4.8, rate: .8, panel: { kicker: 'Randy’s Dips', title: 'Pur Knoblauch.', sub: 'Cremig & würzig. Zu Minis, Pizza und Rand.', price: eu(R.dipPrice) + ' €' } }, SP.dips(), grid.dips);
  add(lunch(), { type: 'sizes', dur: 12, item: Rn('peperoni') || B[0] }, hb('fajita'), hb('mexico'), { type: 'cta', dur: 13 });
  add(clip('ingredients', 4.8, 'Frisch belegt', `${n} Sorten · Best of & Classics`), { type: 'halfhalf', dur: 14, a: Rn('hawaii') || B[0], b: Rn('diablo') || B[1] });
  add(clip('halfhalf', 14.8, 'Half & Half', `${variants} Varianten · 20 · 26 · 32 cm`, 1), rv(1, 'p/13'), hb('gyros'), hb('yukon'));
  add(dl('kids', 'Für die Kleinen'), dl('sweetsingle', 'Randy’s Menü für einen'), clip('drinks', 6.47, null, null, .9), grid.drinks, { type: 'clip', src: 'instalogo', len: 7.7, rate: 1, title: null, bug: false }, { type: 'insta', dur: 13 });

  /* ---------- Weitere Runden: Pizza-Bau, Helden, Menüs, Liefergebiet ---------- */
  const OTH = [
    () => [dl('netflix', 'Randy’s Menü für zwei'), clip('netflix', 4.8, null, null, .9)],
    () => clip('fresh', 4.8, 'Get Fresh', Rn('corny') ? 'Corny Chicken · ab ' + eu(Rn('corny').prices[0]) + ' €' : null),
    () => grid.minis, () => rv(2, 'p/09'), () => lunch(), () => SP.minis(), () => ({ type: 'team', dur: 15 }),
    () => [clip('girls', 4.77, 'Mädelsabend', '2 Pizzen · 2 Hugo · 2 Minis'), dl('maedels', 'Randy’s Menü für zwei'), clip('maedels', 4.77, null, null, .9)],
    () => ({ type: 'delivery' }), () => SP.hot(), () => grid.salads, () => SP.salads(), () => clip('salad', 6.47, 'Randy’s Salate', ab(R.salads.map(x => x.price))),
    () => ({ type: 'top5', dur: 15 }), () => ({ type: 'cta', dur: 13, pz: 'p/22', title: 'Online bestellen', kicker: 'Abholen oder liefern lassen' }),
    () => [clip('football', 4.77, 'Männerabend', '2 Pizzen 32 cm · 4 Bier · 2 Minis'), dl('maenner', 'Randy’s Menü für die Jungs'), clip('maenner', 4.77, null, null, .9)],
    () => rv(3, 'p/26'), () => ({ type: 'myo', dur: 14 }), () => clip('halfingr', 4.8, 'Dein Mix', 'Make your own · ab ' + eu(R.makeyourown.prices[0] - (R.makeyourown.sauce || 1)) + ' €'),
    () => [clip('pringles', 4.77, 'Snacks dazu?', ab(R.snacks.map(x => x.price))), grid.snacks],
    () => R.hotsauce.length ? clip('hotsauce', 4.77, 'Randy’s Hot Sauce', R.hotsauce.map(h => h.name).join(' · ') + ' · ' + eu(R.hotsauce[0].price) + ' €') : null,
    () => ({ type: 'menuwall', dur: 14 }), () => rv(4, 'p/28'), () => dl('single', 'Randy’s Menü für einen'),
    () => SP.dips(), () => SP.drinks(),
    () => clip('drinks2', 4.77, 'Eiskalt dazu', 'Getränke ' + ab(R.drinks.map(x => x.price))), () => grid.drinks,
    () => ({ type: 'revsum', dur: 14 }), () => [{ type: 'clip', src: 'instalogo', len: 7.7, rate: 1, title: null, bug: false }, { type: 'insta', dur: 13 }], () => grid.dips,
    () => clip('kueche', 13.5, 'Handgemacht in Lindwedel', 'Frisch belegt · heiß aus dem Ofen', 1),
    () => (Rn('fajita') && Rn('popeye')) ? clip('fajitapopeye', 10, 'Half & Half', 'Chicken Fajita · Popeye', 1) : null,
    () => clip('vonoben', 8, 'Randy’s Pizza', `${n} Sorten · 20 · 26 · 32 cm`, 1),
    () => ({ type: 'halfhalf', dur: 13, a: Rn('meatlover') || B[0], b: Rn('popeye') || B[1] }),
    () => dl('kids', 'Für die Kleinen'), () => ({ type: 'sizes', dur: 12, item: Rn('hawaii') || B[0] }),
    () => clip('cheese', 3.77, 'Käse, der Fäden zieht', 'Cheese Overload · Mozzarella · Gouda · Cheddar · Feta', .7),
    () => dl('sweetsingle', 'Randy’s Menü für einen'), () => rv(0, 'p/11'),
    () => EP ? { type: 'sizes', dur: 12, item: EP } : null
  ];
  let oi = 0; const other = () => OTH[(oi++) % OTH.length]();
  const shuffle = (arr, seed) => { const r = rng(seed), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const all = B.concat(C);
  const rounds = [
    { feat: build, list: B, open: [{ type: 'intro', dur: 9, line1: 'Frisch belegt.', line2: 'Heiß gebacken.', sub: `${I.address} · Abholung & Lieferung` }, EP && (KC[EP.id] ? build(EP) : ehren())] },
    { feat: build, list: C, open: [stmt(0), ehren()] },
    { feat: hero, list: shuffle(all, 11), open: [{ type: 'intro', dur: 9, line1: 'Echt Lindwedel.', line2: 'Echt Randy’s.', sub: `${I.address} · Abholung & Lieferung` }, stmt(1)] },
    { feat: build, list: shuffle(all, 23).slice(0, 11), open: [stmt(3), EP && (KC[EP.id] ? build(EP) : ehren())] },
    { feat: build, list: shuffle(all, 23).slice(11), open: [stmt(5), ehren()] }
  ];
  oi = 0;
  rounds.forEach((rd, ri) => {
    add(rd.open);
    rd.list.forEach((it, i) => { add(rd.feat(it)); add(other()); add(other()); if (EP && i % 6 === 5) add(ehren()); });
  });
  add({ type: 'cta', dur: 13, pz: EP ? EP.img : 'p/16' });
  return P;
}

function playlistLinks() {
  const L = [], B = R.bestof, C = R.classics;
  const sd = (k, t, s, l, sz) => ({ k, t, s, l, sizes: sz !== false });
  const EP = R.ehrenpizza, mon = I.ehrenMonth || '';
  const wzSeiten = () => winterAktiv() ? R.winter.map(w => ({ type: 'sideHero', item: w, kicker: 'Ehrenpizza Dezember', badge: 'Winterzauber', lines: ['Nur im', 'Dezember.'], side: sd('Ehrenpizza Dezember', 'Winter-<br>zauber', w.figur, firstIngredients(w.desc.replace(/^Bratensoße, Käse, /, ''), 2).replace(/, ([^,]*)$/, '<br>& $1')), dur: 16 })) : [];
  const epSeite = () => EP && ({ type: 'sideHero', item: EP, kicker: 'Ehrenpizza des Monats', badge: EP.tag || 'Nur im ' + mon, lines: ['Nur für', 'kurze Zeit.'], side: sd('Limitiert', 'Ehren-<br>pizza', mon, firstIngredients(EP.desc.replace(/^Tomatensoße & Käse, /, ''), 2).replace(/, ([^,]*)$/, '<br>& $1')), dur: 16 });
  if (EP) L.push(epSeite()); else wzSeiten().forEach(x => L.push(x));
  const sB = sd('Unsere Kunden lieben sie', 'Best of<br>Randy’s', B.length + ' Sorten', 'Für wirklich jeden<br>Geschmack');
  chunk(B, 3).forEach((g, i) => {
    if (g.length === 1) L.push({ type: 'sideHero', item: g[0], kicker: 'Best of · ' + (g[0].tag || 'Randy’s'), badge: g[0].tag || 'Best of', side: sB, same: i > 0, dur: 11 });
    else L.push({ type: 'sideCards', items: g.map(pz), side: sB, same: i > 0 });
  });
  const sC = sd('Die Klassiker', 'Randy’s<br>Classics', C.length + ' Sorten', 'Ehrlich. Klassisch.<br>Richtig gut.');
  const MY = R.makeyourown, myo = { kind: 'myo', name: 'Make your Own', tag: 'Dein Mix', desc: 'Größe wählen, Grundsauce +' + eu(MY.sauce || 1) + ' €, dann Zutaten ganz nach deinem Geschmack.', prices: MY.prices.map(p => +(p - (MY.sauce || 1)).toFixed(2)) };
  if (EP) L.push(epSeite()); else wzSeiten().forEach(x => L.push(x));
  const cg = chunk(C.map(pz), 3); if (cg.length && cg[cg.length - 1].length < 3) cg[cg.length - 1].push(myo); else cg.push([myo]);
  cg.forEach((g, i) => L.push({ type: 'sideCards', items: g, side: i === cg.length - 1 ? sd('Die Klassiker', 'Randy’s<br>Classics', C.length + ' Sorten', 'Oder bau dir<br>deine eigene.') : sC, same: i > 0 }));
  const n = B.length + C.length, v = n * (n - 1) / 2;
  L.push({ type: 'sideHero', item: { name: 'Half & Half', img: R.halfhalf.img, desc: `Zwei Sorten. Zwei halbe Preise. Eine Pizza. Aus allen ${n} Pizzen frei kombinierbar.` }, kicker: 'Randy’s Half & Half', badge: v + ' Varianten', lines: ['Zwei Sorten.', 'Eine Pizza.'], side: sd('Kann mich nicht entscheiden?', 'Half &<br>Half', v + ' Varianten', 'Zwei halbe Preise.<br>Eine Pizza.'), dur: 12 });
  return L.map(s => { s.side._same = !!s.same; return s; });
}
function playlistRechts() {
  const L = [], sd = (k, t, s, l) => ({ k, t, s, l });
  const mk = m => ({ kind: 'img', poster: true, combo: comboFor(m), name: m.name, img: m.img, items: m.items, price: m.price, tag: /kid/i.test(m.id + m.name) ? 'Für Kids' : m.price >= 24 ? 'Für zwei' : 'Für einen' });
  const mn = m => ({ kind: 'img', name: m.name, img: m.img, desc: m.desc, price: m.price, extra: 'Mit Dip nach Wahl: ' + eu(m.price + R.dipPrice) + ' €', tag: /natur/i.test(m.name) ? 'Natur pur' : 'Gefüllt' });
  chunk(R.minis, 3).forEach((g, i) => L.push({ type: 'sideCards', items: g.map(mn), side: sd('Handgefertigt', 'Randy’s<br>Minis', R.minis.length + ' Sorten', 'Frisch gebackene<br>Pizza-Brötchen'), same: i > 0 }));
  chunk(R.menus, 3).forEach((g, i) => L.push({ type: 'sideCards', items: g.map(mk), side: sd('Gemeinsam günstiger', 'Randy’s<br>Menüs', R.menus.length + ' Menüs', i ? 'Für den Abend<br>zu zweit' : 'Pizza, Drink & Snack<br>im Paket'), same: i > 0 }));
  if (R.dips.length) L.push({ type: 'sideGrid', cols: 4, items: R.dips.slice(0, 11).map(d => ({ name: d.name, img: d.img, price: R.dipPrice })).concat([{ promo: `<div class="osw" style="font-weight:600;font-size:26px;letter-spacing:3px;text-transform:uppercase">Jeder Dip</div><div class="anton" style="font-size:96px;line-height:1">${eu(R.dipPrice)} €</div><div class="osw" style="font-size:22px;letter-spacing:2px;text-transform:uppercase;margin-top:6px">zu Pizza & Minis</div>` }]), side: sd('Der passende Dip', 'Randy’s<br>Dips', R.dips.length + ' Sorten', 'Cremig, würzig<br>oder richtig scharf'), dur: 13 });
  if (R.salads.length) L.push({ type: 'sideGrid', cols: 3, items: R.salads.slice(0, 5).map(x => /garden/i.test(x.name) ? Object.assign({}, x, { flag: 'Auch im Menü' }) : x).concat([{ promo: `<div class="osw" style="font-weight:600;font-size:24px;letter-spacing:3px;text-transform:uppercase">Im Menü wählbar</div><div class="anton" style="font-size:96px;line-height:1">nur</div><div class="anton" style="font-size:46px;line-height:1.05;margin-top:6px">Randy’s Garden</div><div class="osw" style="font-size:20px;letter-spacing:1px;margin-top:10px;opacity:.85">Alle anderen Salate einzeln</div>` }]), side: sd('Frisch & knackig', 'Randy’s<br>Salate', R.salads.length + ' Sorten', 'Frisch. Saftig.<br>Lecker.'), dur: 12 });
  if (R.drinks.length) L.push({ type: 'sideGrid', cols: 4, items: R.drinks.slice(0, 12), side: sd('Eiskalt dazu', 'Randy’s<br>Drinks', R.drinks.length + ' Sorten', 'Der perfekte<br>Begleiter'), dur: 13 });
  const sn = R.snacks.slice(0, 4).concat(R.hotsauce, R.snacks.slice(4)).slice(0, 9);
  if (sn.length) L.push({ type: 'sideGrid', cols: 3, items: sn, side: sd('Für den Abend', 'Snacks &<br>Hot Sauce', 'Ab ' + eu(Math.min(...sn.map(x => x.price))) + ' €', 'Mehr Geschmack.<br>Mehr Schärfe.'), dur: 13 });
  return L.map(s => { s.side._same = !!s.same; return s; });
}

/* =====================================================================
   VIDEO-WAND – ein Film über alle 3 Bildschirme (5760 x 1080)
   ===================================================================== */
const SIDX = { links: 0, mitte: 1, rechts: 2 }[SCREEN] || 0;
const WW = 5760;
const WALL = [];
function wallFrame(root, D) {
  // rote Blende rein (0-0.6s) und raus (D-0.7 .. D) über die ganze Wand
  const bg = el('div', 'abs', root); pos(bg, 0, 0, WW, H); bg.style.background = '#070707 url(img/brand/stone.jpg) 0 0/1920px 1080px repeat';
  const gl = el('div', 'abs', root); pos(gl, 0, 0, WW, H); gl.style.background = 'radial-gradient(ellipse 1300px 700px at 960px 540px,rgba(228,25,81,.28),transparent 70%),radial-gradient(ellipse 1300px 700px at 2880px 540px,rgba(228,25,81,.36),transparent 70%),radial-gradient(ellipse 1300px 700px at 4800px 540px,rgba(228,25,81,.28),transparent 70%)';
  const slab = el('div', 'abs', root); pos(slab, 0, -300, 7000, H + 600); slab.style.background = 'linear-gradient(90deg,#a50c38,#E41951 20%,#E41951 80%,#a50c38)'; slab.style.zIndex = 50;
  const edge = el('div', 'abs', root); pos(edge, 0, -300, 90, H + 600); edge.style.background = '#F3E7D1'; edge.style.zIndex = 51;
  return {
    update(t) {
      const inK = E.io(clamp(t / .75)), outK = E.io(clamp((t - (D - .8)) / .8));
      let x;
      if (t < .75) x = mix(-7300, -100, inK); else if (t > D - .8) x = mix(-100, 6000, outK); else x = 99999;
      slab.style.transform = `translateX(${x}px) skewX(-14deg)`;
      edge.style.transform = `translateX(${x + 7000}px) skewX(-14deg)`;
      const covered = t > .55 && t < D - .45;
      bg.style.opacity = gl.style.opacity = covered ? 1 : 0;
      root._content.style.visibility = covered ? 'visible' : 'hidden';
    }
  };
}
/* Wand 1 – Marke & Slogan */
WALL.push((root, D) => {
  const c = root._content;
  const streaks = [0, 1920, 3840].map(x => { const bx = el('div', 'abs', c); pos(bx, x, 480, 1920, 120); bx.style.overflow = 'hidden'; const s = el('div', 'abs', bx); pos(s, 0, 56, 900, 8); s.style.cssText += ';background:linear-gradient(90deg,transparent,#F3E7D1,#E41951);box-shadow:0 0 40px #E41951,0 0 90px #E41951;border-radius:4px'; return s; });
  const letters = [];
  [['RANDY’S', 0, '#F3E7D1'], ['PIZZA', 3840, '#E41951']].forEach(([w, x, col]) => {
    const wd = el('div', 'abs anton', c); pos(wd, x, 250, 1920); wd.style.cssText += `;text-align:center;font-size:${w.length > 5 ? 430 : 470}px;line-height:1;white-space:nowrap;color:${col};text-shadow:0 30px 90px rgba(0,0,0,.6)`;
    Array.from(w).forEach(ch => { const s = el('span', '', wd, ch); s.style.display = 'inline-block'; letters.push(s); });
  });
  const l1 = el('div', 'abs', c); pos(l1, 0, 230, 1920); l1.style.textAlign = 'center';
  l1.innerHTML = '<div class="anton" style="font-size:250px;line-height:.95">Deine</div><div class="anton" style="font-size:250px;line-height:.95">Pizza.</div>';
  const lg = el('img', 'abs', c); lg.src = 'img/brand/logo3.png'; pos(lg, 1920 + 960 - 400, 70, 800);
  const ring = el('div', 'abs', c); pos(ring, 2880 - 470, 520 - 470, 940, 940); ring.style.cssText += ';border-radius:50%;border:4px solid #E41951;box-shadow:0 0 60px rgba(228,25,81,.6)';
  const r1 = el('div', 'abs', c); pos(r1, 3840, 230, 1920); r1.style.textAlign = 'center';
  r1.innerHTML = '<div class="anton" style="font-size:250px;line-height:.95">Deine</div><div class="anton red" style="font-size:250px;line-height:.95">Regeln.</div>';
  const inf = [[0, I.hours], [1920, I.address], [3840, I.phone]].map(([x, s]) => { const d = el('div', 'abs kicker', c, s); pos(d, x, 900, 1920); d.style.cssText += ';text-align:center;color:#F3E7D1;font-size:44px;letter-spacing:8px'; return d; });
  return {
    update(t) {
      const sk = prog(t, .7, .9, 'io'); streaks.forEach(s => { s.style.transform = `translateX(${mix(-950, 1950, sk)}px)`; s.style.opacity = t < 1.7 ? 1 : 0; });
      letters.forEach((s, i) => {
        const k = prog(t, 1.0 + i * .09, .6, 'back'), o = prog(t, 5.3 + i * .04, .5, 'in');
        s.style.transform = `translateY(${(1 - k) * 260 - o * 420}px) scale(${mix(.4, 1, Math.max(0, k))})`;
        s.style.opacity = clamp(k * 2) * (1 - o);
      });
      const p2 = prog(t, 6.0, .8, 'out5'), o2 = prog(t, D - 1.4, .6, 'in');
      l1.style.transform = `translateX(${-(1 - p2) * 500}px)`; l1.style.opacity = p2 * (1 - o2);
      r1.style.transform = `translateX(${(1 - p2) * 500}px)`; r1.style.opacity = p2 * (1 - o2);
      const lk = prog(t, 6.2, 1, 'expo');
      const lk0 = prog(t, 1.4, 1, 'expo'); lg.style.transform = `scale(${mix(1.5, 1, lk0) * (1 + Math.sin(t * 2) * .015)})`; lg.style.opacity = clamp((t - 1.4) * 3) * (1 - o2);
      if (!LEICHT) lg.style.filter = `drop-shadow(0 0 ${30 + Math.sin(t * 3) * 12}px rgba(228,25,81,.5))`;
      const rk = ((t - 6.6) % 2) / 2; ring.style.transform = `scale(${mix(.4, 1.25, rk)})`; ring.style.opacity = t > 6.6 ? (1 - rk) * (1 - o2) : 0;
      inf.forEach((d, i) => { const k = prog(t, 7.4 + i * .25, .7); d.style.opacity = k * (1 - o2); d.style.transform = `translateY(${(1 - k) * 40}px)`; });
    }, embers: 1
  };
});
/* Wand 2 – Ehrenpizza rollt über alle Bildschirme */
const WALL_EHREN = (wi = 0) => (root, D) => {
  const c = root._content, WI = winterAktiv() ? (R.winter[wi] || R.winter[0]) : null, EP = R.ehrenpizza || WI || R.bestof[0];
  const big = el('div', 'abs outline', c, (EP.name + ' · ').repeat(8)); big.style.cssText += ';font-size:420px;top:300px;-webkit-text-stroke:3px rgba(243,231,209,.12)';
  const p = pizza3d(c, EP.img, 980, 0, 560, { tilt: 54, spin: 0, steam: true, seed: 3 });
  const L = el('div', 'abs', c); pos(L, 160, 170, 1600);
  L.innerHTML = `<div class="kicker" style="font-size:44px">${WI && EP === WI ? 'Ehrenpizza Dezember' : 'Ehrenpizza des Monats'}</div><div class="anton" style="font-size:${EP.name.length > 15 ? 170 : EP.name.length > 11 ? 210 : 260}px;line-height:1;margin-top:14px">${EP.name}</div>`;
  const ch = el('div', '', L); ch.style.marginTop = '30px';
  (EP.desc || '').split(/,\s*/).filter(Boolean).slice(0, 6).forEach(s => { const x = el('span', 'chip', ch, s); x.style.fontSize = '34px'; });
  const Rt = el('div', 'abs', c); pos(Rt, 3840 + 160, 200, 1600);
  Rt.innerHTML = `<div class="kicker" style="font-size:44px">${R.ehrenpizza ? (R.ehrenpizza.tag || 'Nur für kurze Zeit') : WI ? 'Winterzauber · Randy & Sandy' : 'Best of'}</div><div class="anton" style="font-size:150px;line-height:1;margin:14px 0 50px">Jetzt probieren</div>`;
  const pr = el('div', '', Rt); if (EP.prices && EP.prices.length) priceTiles(pr, EP.prices, 0); else { pr.innerHTML = '<div class="anton" style="font-size:110px;color:#E41951">Nur im Dezember</div>'; } pr.querySelectorAll('.ptile').forEach(tl => { tl.style.width = '320px'; tl.style.height = '240px'; tl.style.opacity = 1; tl.querySelector('.pr').style.fontSize = '96px'; tl.querySelector('.sz').style.fontSize = '34px'; tl.removeAttribute('data-a'); });
  if (pr.firstElementChild) pr.firstElementChild.style.gap = '40px';
  const wz = isWiesn(EP) ? wiesn(c, WW, .7, { sx: 3840 + 1920 - 420, sy: 560 }) : null;
  return {
    update(t) {
      if (wz) wz.update(t, prog(t, D - 1.4, .6, 'in'));
      big.style.transform = `translateX(${-t * 160}px)`;
      const a = prog(t, .6, 3.6, 'out5'), b = prog(t, D - 3, 2.2, 'in');
      const x = mix(-600, 2880, a) + mix(0, 3600, b);
      p.el.style.transform = `translateX(${x.toFixed(2)}px)`;
      const rollAngle = (x / (Math.PI * 980)) * 360;
      p.update(t, { spinAdd: rollAngle + t * 6 });
      const k = prog(t, 3.2, .9), o = prog(t, D - 3.2, .6, 'in');
      L.style.opacity = k * (1 - o); L.style.transform = `translateX(${-(1 - k) * 200}px)`;
      const k2 = prog(t, 3.6, .9); Rt.style.opacity = k2 * (1 - o); Rt.style.transform = `translateX(${(1 - k2) * 200}px)`;
    }, embers: 1
  };
};
WALL.push(WALL_EHREN(0));
/* Wand 3 – Google-Sterne & Danke */
WALL.push((root, D) => {
  const c = root._content;
  const SX = [480, 1440, 2880, 4320, 5280];
  const stars = SX.map((x, i) => { const s = el('div', 'abs', c, star(i === 4 ? .8 : 1, 440)); pos(s, x - 220, 320, 440, 440); return s; });
  const row = el('div', 'abs', c); pos(row, 1920, 120, 1920, 180); row.style.cssText += ';display:flex;justify-content:center;gap:24px';
  const mini = [0, 1, 2, 3, 4].map(i => { const s = el('div', '', row, star(i === 4 ? .8 : 1, 150)); s.style.cssText = 'width:150px;height:150px'; return s; });
  const L = el('div', 'abs', c); pos(L, 0, 360, 1920); L.style.textAlign = 'center';
  L.innerHTML = `<div class="anton" style="font-size:330px;line-height:1">${I.googleCount}</div><div class="kicker" style="font-size:52px;color:#F3E7D1">Bewertungen bei Google</div>`;
  const M = el('div', 'abs', c); pos(M, 1920, 350, 1920); M.style.textAlign = 'center';
  M.innerHTML = `<div class="anton" style="font-size:520px;line-height:1;color:#F3E7D1">${I.googleRating}</div>`;
  const Rr = el('div', 'abs', c); pos(Rr, 3840, 360, 1920); Rr.style.textAlign = 'center';
  Rr.innerHTML = `<div class="anton" style="font-size:230px;line-height:1">Danke,</div><div class="anton red" style="font-size:200px;line-height:1">Lindwedel!</div>`;
  return {
    update(t) {
      const up = prog(t, 4.6, 1, 'io');
      stars.forEach((s, i) => {
        const k = prog(t, .8 + i * .28, .6, 'back'), o = prog(t, D - 1.4, .6, 'in');
        s.style.transform = `scale(${Math.max(0, k) * mix(1, .2, up)}) rotate(${(1 - Math.min(1, k)) * -90}deg)`;
        s.style.opacity = clamp(k * 3) * (1 - o) * (1 - up);
        const mk = prog(t, 4.9 + i * .1, .5, 'back'); mini[i].style.transform = `scale(${Math.max(0, mk)})`; mini[i].style.opacity = clamp(mk * 3) * (1 - o);
      });
      [L, M, Rr].forEach((e, i) => { const k = prog(t, 5.3 + i * .3, .8), o = prog(t, D - 1.4, .6, 'in'); e.style.opacity = k * (1 - o); e.style.transform = `translateY(${(1 - k) * 80}px) scale(${mix(.9, 1, k)})`; });
    }, embers: .8
  };
});

/* Wand 4 – Liefergebiet über alle Bildschirme */
WALL.push((root, D) => {
  const c = root._content, DL = R.delivery;
  const L = el('div', 'abs', c); pos(L, 0, 200, 1920); L.style.textAlign = 'center';
  L.innerHTML = `<div class="anton" style="font-size:260px;line-height:.95">Wir</div><div class="anton red" style="font-size:260px;line-height:.95">liefern.</div><div class="kicker" style="font-size:46px;color:#F3E7D1;margin-top:30px">Frei Haus ab ${eu(DL.min)} €</div><div class="kicker" style="font-size:40px;color:#a9a39a;margin-top:14px">${DL.people} Menschen · ${DL.places} Orte</div>`;
  const MG = window.MAPGEO || { w: 810, h: 950 }, map = flyerMap(c, 2880 - MG.w * 1060 / MG.h / 2, 10, 1060, .9);
  const Rr = el('div', 'abs', c); pos(Rr, 3840 + 150, 120, 1640);
  Rr.innerHTML = `<div class="kicker" style="font-size:40px;margin-bottom:18px">Unser Liefergebiet</div>` + DL.groups.map(g => `<div style="break-inside:avoid;margin-bottom:16px"><div class="anton" style="font-size:60px;line-height:1.05">${g[0]}</div><div class="osw" style="font-size:30px;font-weight:500;color:#cfc6b8;line-height:1.35">${g[1].filter(v => v !== g[0]).join(' · ')}</div></div>`).join('');
  Rr.style.columns = '2'; Rr.style.columnGap = '60px';
  return {
    update(t) {
      map.update(t);
      const o = prog(t, D - 1.4, .6, 'in');
      map.el.style.opacity = Math.min(+map.el.style.opacity, 1 - o);
      [[L, 1], [Rr, 2.2]].forEach(([e, d]) => { const k = prog(t, d, .8); e.style.opacity = k * (1 - o); e.style.transform = `translateY(${(1 - k) * 60}px)`; });
    }, embers: .5
  };
});

/* Wand Herbst – Herbstliebe-Special über alle 3 Bildschirme (nur solange die Herbstliebe Ehrenpizza ist)
   Fallendes Laub, Kerzenlicht, warme Töne: draußen kalt, drinnen gemütlich. */
const LEAF = ['M50 3 L59 29 L86 20 L73 45 L97 57 L67 63 L71 93 L50 77 L29 93 L33 63 L3 57 L27 45 L14 20 L41 29 Z',
  'M50 4 C82 22 86 70 50 97 C14 70 18 22 50 4 Z', 'M50 5 C70 18 92 30 80 62 C72 84 56 92 50 97 C44 92 28 84 20 62 C8 30 30 18 50 5 Z'];
const LEAFCOL = ['#c8611d', '#e0892a', '#a8371c', '#d9a133', '#8d2a14', '#e4572e', '#b9771f'];
function candle(parent, x, y, h, seed) {
  const g = el('div', 'abs', parent); pos(g, x - 170, y - h - 230, 340, 340);
  g.style.cssText += ';border-radius:50%;background:radial-gradient(circle,rgba(255,176,80,.45),rgba(255,120,40,.12) 45%,rgba(0,0,0,0) 70%)';
  const b = el('div', 'abs', parent); pos(b, x - 38, y - h, 76, h);
  b.style.cssText += ';border-radius:10px 10px 6px 6px;background:linear-gradient(90deg,#d8c3a2,#f6ead2 40%,#e9d6b6 70%,#bfa27c);box-shadow:inset 0 10px 14px rgba(255,190,110,.35),0 20px 40px rgba(0,0,0,.6)';
  const wk = el('div', 'abs', parent); pos(wk, x - 2, y - h - 16, 4, 18); wk.style.background = '#2a1a10';
  const f = el('div', 'abs', parent); pos(f, x - 15, y - h - 70, 30, 60);
  f.style.cssText += ';border-radius:50% 50% 45% 45% / 62% 62% 38% 38%;background:radial-gradient(ellipse at 50% 72%,#fff7d6 0%,#ffd36b 32%,#ff8a1f 64%,rgba(255,90,20,0) 78%);transform-origin:50% 100%';
  return { update(t) { const n = Math.sin(t * 9 + seed) * .5 + Math.sin(t * 13.7 + seed * 2) * .3 + Math.sin(t * 4.1 + seed) * .2;
    f.style.transform = `scale(${1 + n * .06},${1 + n * .12}) rotate(${n * 4}deg)`; g.style.opacity = (.8 + n * .15).toFixed(3); } };
}
const WALL_HERBST = (root, D) => {
  const c = root._content, EP = R.ehrenpizza;
  const warm = el('div', 'abs', c); pos(warm, 0, 0, WW, H);
  warm.style.background = 'radial-gradient(ellipse 1500px 900px at 960px 760px,rgba(214,110,30,.38),rgba(0,0,0,0) 70%),radial-gradient(ellipse 1300px 820px at 2880px 520px,rgba(228,120,40,.40),rgba(0,0,0,0) 70%),radial-gradient(ellipse 1500px 900px at 4800px 760px,rgba(214,110,30,.38),rgba(0,0,0,0) 70%),linear-gradient(180deg,rgba(40,16,6,.55),rgba(20,8,4,.75))';
  // Bokeh-Lichter wie Lichterkette im Hintergrund
  const r0 = rng(77), bokeh = [];
  for (let i = 0; i < 26; i++) { const d = el('div', 'abs', c), sz = 30 + r0() * 90; pos(d, r0() * WW, 40 + r0() * 360, sz, sz);
    d.style.cssText += `;border-radius:50%;background:radial-gradient(circle,rgba(255,196,120,.55),rgba(255,150,60,0) 70%)`; bokeh.push([d, r0() * 6.28]); }
  // Links: Botschaft + Kerzen
  const L = el('div', 'abs', c); pos(L, 150, 150, 1700);
  L.innerHTML = '<div class="kicker" style="font-size:42px;color:#f0b35a">Herbst bei Randy’s</div><div class="anton" style="font-size:190px;line-height:.95;margin-top:16px;color:#F3E7D1">Draußen kalt.</div><div class="anton" style="font-size:190px;line-height:.95;color:#e0892a">Drinnen warm.</div>';
  const cL = [candle(c, 1250, 1010, 220, 1), candle(c, 1430, 1010, 300, 2.3), candle(c, 1600, 1010, 170, 3.9)];
  // Mitte: Herbstliebe
  const p = pizza3d(c, EP.img, 640, 2880, 520, { spin: 7, steam: true, seed: 5 });
  const dip = prodImg(c, 'x/45', 3240, 640, 260, 260);
  if (dip) dip.style.zIndex = 5;
  const M = el('div', 'abs', c); pos(M, 1920, 70, 1920); M.style.textAlign = 'center';
  M.innerHTML = `<div class="kicker" style="font-size:40px;color:#f0b35a">Ehrenpizza des Monats</div>`;
  const M2 = el('div', 'abs', c); pos(M2, 1920, 860, 1920); M2.style.textAlign = 'center';
  M2.innerHTML = `<div class="anton" style="font-size:150px;line-height:1;color:#F3E7D1">${EP.name}</div>`;
  // Rechts: Einkuscheln + Preise
  const Rt = el('div', 'abs', c); pos(Rt, 3840 + 150, 150, 1650);
  Rt.innerHTML = `<div class="anton" style="font-size:150px;line-height:.95;color:#F3E7D1">Einkuscheln.</div><div class="anton" style="font-size:150px;line-height:.95;color:#e0892a">Bestellen.</div><div class="anton red" style="font-size:150px;line-height:.95">Genießen.</div><div class="osw" style="font-size:38px;font-weight:500;color:#e8d8bd;margin-top:30px;max-width:1450px">Bacon, Birnenmus, Brie und Preiselbeeren. Mit einem Birnenmus-Dip gratis.</div>`;
  const pr = el('div', 'abs', c); pos(pr, 3840 + 150, 740, 1100); priceTiles(pr, EP.prices, 0);
  pr.querySelectorAll('.ptile').forEach(tl => { tl.style.opacity = 1; tl.removeAttribute('data-a'); });
  const cR = [candle(c, 3840 + 1480, 1010, 260, 4.4), candle(c, 3840 + 1660, 1010, 190, 5.7)];
  // Fallendes Laub über alle drei Bildschirme
  const r = rng(2026), leaves = [];
  for (let i = 0; i < 46; i++) {
    const sz = 46 + r() * 70, col = LEAFCOL[Math.floor(r() * LEAFCOL.length)], shp = LEAF[Math.floor(r() * LEAF.length)];
    const d = el('div', 'abs', c, `<svg viewBox="0 0 100 100" width="${sz}" height="${sz}"><path d="${shp}" fill="${col}"/><path d="M50 18 L50 96" stroke="rgba(60,20,5,.55)" stroke-width="3" fill="none"/></svg>`);
    d.style.zIndex = 20;
    leaves.push({ d, x: r() * WW, y0: -150 - r() * 700, sp: 70 + r() * 90, sw: 40 + r() * 90, f: .5 + r() * .9, ph: r() * 6.28, rot: (r() - .5) * 200, sz });
  }
  return {
    update(t) {
      const o = prog(t, D - 1.4, .6, 'in');
      bokeh.forEach(([d, ph]) => { d.style.opacity = ((.55 + Math.sin(t * 1.3 + ph) * .35) * (1 - o)).toFixed(3); });
      const k1 = prog(t, .9, .9); L.style.opacity = k1 * (1 - o); L.style.transform = `translateY(${(1 - k1) * 60}px)`;
      const k2 = prog(t, 1.3, 1.0, 'back'); p.el.style.transform = `scale(${mix(.6, 1, Math.max(0, k2))})`; p.el.style.opacity = clamp(k2 * 2) * (1 - o); p.update(t);
      if (dip) { const kd = prog(t, 2.2, .8, 'back'); dip.style.opacity = clamp(kd * 2) * (1 - o); dip.style.transform = `scale(${Math.max(0, kd)})`; }
      const k3 = prog(t, 1.8, .8); M.style.opacity = k3 * (1 - o); M2.style.opacity = k3 * (1 - o); M2.style.transform = `translateY(${(1 - k3) * 50}px)`;
      const k4 = prog(t, 2.6, .9); Rt.style.opacity = k4 * (1 - o); Rt.style.transform = `translateX(${(1 - k4) * 120}px)`;
      const k5 = prog(t, 3.4, .8); pr.style.opacity = k5 * (1 - o);
      cL.concat(cR).forEach(cd => cd.update(t));
      leaves.forEach(l => {
        const y = l.y0 + t * l.sp * 1.6, x = l.x + Math.sin(t * l.f + l.ph) * l.sw;
        l.d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(l.rot * t * .25 + Math.sin(t * l.f * 1.7 + l.ph) * 35).toFixed(1)}deg) scaleX(${Math.cos(t * l.f + l.ph).toFixed(3)})`;
        l.d.style.opacity = (1 - o).toFixed(3);
      });
    }, embers: .25
  };
};

/* =====================================================================
   WEITERE WÄNDE – mehr Aktion über alle 3 Bildschirme
   ===================================================================== */
/* Wand 5 – Best-of-Parade: die beliebtesten Pizzen rollen als Band über alle drei Bildschirme */
const WALL_PARADE = (root, D) => {
  const c = root._content, list = R.bestof.slice(0, 6);
  const hd = el('div', 'abs', c); pos(hd, 0, 60, WW); hd.style.textAlign = 'center';
  hd.innerHTML = `<div class="kicker" style="font-size:44px">Unsere Kunden lieben sie</div><div class="anton" style="font-size:150px;line-height:1;margin-top:10px">Best of <span class="red">Randy’s</span></div>`;
  const band = el('div', 'abs', c); pos(band, 0, 940, WW, 6); band.style.background = 'linear-gradient(90deg,transparent,#E41951 15%,#E41951 85%,transparent)';
  const gap = WW / list.length, cards = list.map((it, i) => {
    const g = el('div', 'abs', c); pos(g, i * gap, 270, gap, 660);
    const p = pizza3d(g, it.img, 470, gap / 2, 250, { spin: 5 + i, steam: i % 2 === 0, seed: 10 + i, plate: false, thick: 5 });
    const n = el('div', 'abs', g); pos(n, 0, 520, gap); n.style.textAlign = 'center';
    n.innerHTML = `<div class="anton" style="font-size:${it.name.length > 12 ? 62 : 76}px;line-height:1;white-space:nowrap">${it.name}</div><div class="osw" style="font-size:40px;font-weight:600;color:#F3E7D1;margin-top:8px">ab <span class="red">${eu(it.prices[0])} €</span></div>`;
    return { g, p, n };
  });
  const ft = el('div', 'abs kicker', c, `${R.bestof.length + R.classics.length} Pizzen · 20 · 26 · 32 cm · Abholung & Lieferung`); pos(ft, 0, 985, WW); ft.style.cssText += ';text-align:center;color:#F3E7D1;font-size:40px;letter-spacing:6px';
  return {
    update(t) {
      const o = prog(t, D - 1.4, .6, 'in');
      const k0 = prog(t, .8, .8); hd.style.opacity = k0 * (1 - o); hd.style.transform = `translateY(${(1 - k0) * 60}px)`;
      cards.forEach((cd, i) => {
        const k = prog(t, 1.4 + i * .35, 1.0, 'out5');
        cd.g.style.transform = `translateX(${(1 - k) * (WW + 600)}px)`;
        cd.g.style.opacity = 1 - o;
        cd.p.update(t);
        cd.p.el.style.transform = `scale(${1 + Math.sin(t * 1.6 + i) * .025})`;
        const kn = prog(t, 2.2 + i * .35, .6); cd.n.style.opacity = kn; cd.n.style.transform = `translateY(${(1 - kn) * 30}px)`;
      });
      const kb = prog(t, 1.2, 1.4, 'io'); band.style.transform = `scaleX(${kb})`; band.style.opacity = 1 - o;
      const kf = prog(t, 4.2, .8); ft.style.opacity = kf * (1 - o);
    }, embers: .9
  };
};
/* Wand 6 – Half & Half: zwei Hälften fliegen von links und rechts in die Mitte */
const WALL_HALF = (root, D) => {
  const c = root._content, B = R.bestof, Cc = R.classics;
  const a = B.find(x => /hawaii/i.test(x.id)) || B[0], b = Cc.find(x => /diablo|salami/i.test(x.id)) || B[1] || B[0];
  const n = B.length + Cc.length, v = n * (n - 1) / 2;
  const wrap = el('div', 'abs', c); pos(wrap, 2880 - 460, 540 - 460, 920, 920);
  const L = pizza3d(wrap, a.img, 880, 460, 460, { spin: 0, glow: true, thick: 6, plate: false, seed: 21 });
  const Rr = pizza3d(wrap, b.img, 880, 460, 460, { spin: 0, glow: false, thick: 6, plate: false, seed: 22 });
  L.el.querySelector('.spin').style.clipPath = 'inset(0 50% 0 0)'; Rr.el.querySelector('.spin').style.clipPath = 'inset(0 0 0 50%)';
  L.el.querySelectorAll('.disc').forEach(d => d.style.clipPath = 'inset(0 50% 0 0)'); Rr.el.querySelectorAll('.disc').forEach(d => d.style.clipPath = 'inset(0 0 0 50%)');
  const Lt = el('div', 'abs', c); pos(Lt, 150, 200, 1650);
  Lt.innerHTML = `<div class="kicker" style="font-size:44px">Randy’s Half & Half</div><div class="anton" style="font-size:190px;line-height:.95;margin-top:14px">Zwei Sorten.</div><div class="anton" style="font-size:190px;line-height:.95">Eine <span class="red">Pizza.</span></div><div class="osw" style="font-size:46px;font-weight:600;color:#F3E7D1;margin-top:30px;letter-spacing:3px">Zwei halbe Preise.</div>`;
  const nm = el('div', 'abs osw', c); pos(nm, 1920, 970, 1920); nm.style.cssText += ';text-align:center;font-size:44px;font-weight:600;letter-spacing:4px;text-transform:uppercase;color:#F3E7D1';
  nm.innerHTML = `${a.name} <span class="red">+</span> ${b.name}`;
  const Rt = el('div', 'abs', c); pos(Rt, 3840 + 150, 200, 1650);
  Rt.innerHTML = `<div class="anton" style="font-size:300px;line-height:1" class="red">${v}</div><div class="anton" style="font-size:120px;line-height:1">Varianten</div><div class="kicker" style="font-size:44px;color:#F3E7D1;margin-top:30px">Aus allen ${n} Pizzen frei kombinierbar</div><div class="kicker" style="font-size:44px;margin-top:14px">20 · 26 · 32 cm</div>`;
  Rt.firstElementChild.style.color = '#E41951';
  return {
    update(t) {
      const o = prog(t, D - 1.4, .6, 'in');
      const k = prog(t, .7, 1.8, 'out5');
      L.el.style.transform = `translateX(${-(1 - k) * 3200}px) rotate(${-(1 - k) * 160}deg)`;
      Rr.el.style.transform = `translateX(${(1 - k) * 3200}px) rotate(${(1 - k) * 160}deg)`;
      wrap.style.opacity = 1 - o;
      const rot = t > 2.6 ? (t - 2.6) * 8 : 0; L.update(t, { spinAdd: rot }); Rr.update(t, { spinAdd: rot });
      const k1 = prog(t, 2.4, .9); Lt.style.opacity = k1 * (1 - o); Lt.style.transform = `translateX(${-(1 - k1) * 160}px)`;
      const k2 = prog(t, 2.8, .9); Rt.style.opacity = k2 * (1 - o); Rt.style.transform = `translateX(${(1 - k2) * 160}px)`;
      const k3 = prog(t, 3.2, .7); nm.style.opacity = k3 * (1 - o);
    }, embers: .9
  };
};
/* Wand 7 – Dein Abend: drei Filme gleichzeitig (Mädelsabend · Netflix & Chill · Männerabend), jeder Bildschirm lädt nur seinen eigenen Film */
const WALL_ABEND = (root, D) => {
  const c = root._content, M = R.menus;
  const mn = id => M.find(x => x.id === id);
  const slots = [['girls', 'maedels', 'Mädelsabend', '2 Pizzen · 2 Hugo · 2 Minis'], ['netflix', 'netflix', 'Netflix & Chill', 'Randy’s Menü für zwei'], ['football', 'maenner', 'Männerabend', '2 Pizzen 32 cm · 4 Bier · 2 Minis']];
  const parts = slots.map(([src, id, title, sub], i) => {
    const g = el('div', 'abs', c); pos(g, i * 1920, 0, 1920, H); g.style.overflow = 'hidden';
    const m = mn(id);
    let media = null;
    if (i === SIDX) { media = attachClip(g, src, 1); const v = g.querySelector('.layer'); if (v) v.style.filter = 'contrast(1.06) saturate(1.1)'; }
    const sh = el('div', 'layer', g); sh.style.background = 'linear-gradient(180deg,rgba(0,0,0,.25) 0%,rgba(0,0,0,0) 30%,rgba(0,0,0,0) 50%,rgba(0,0,0,.85) 100%)';
    const tx = el('div', 'abs', g); pos(tx, 120, 640, 1680);
    tx.innerHTML = `<div class="kicker" style="font-size:40px">${sub}</div><div class="anton" style="font-size:${title.length > 12 ? 130 : 150}px;line-height:1;margin-top:8px">${title}</div>` + (m ? `<div style="display:flex;align-items:center;gap:30px;margin-top:18px"><span class="osw" style="font-size:40px;font-weight:600;color:#F3E7D1;letter-spacing:3px">${m.name}</span><span class="anton red" style="font-size:96px;line-height:1">${eu(m.price)} €</span></div>` : '');
    const line = el('div', 'abs', g); pos(line, i ? 0 : -10, 0, 8, H); line.style.background = 'rgba(243,231,209,.25)';
    return { g, media, tx };
  });
  const hd = el('div', 'abs', c); pos(hd, 0, 70, WW); hd.style.textAlign = 'center';
  hd.innerHTML = `<div class="anton" style="font-size:150px;line-height:1">Dein Abend. <span class="red">Dein Menü.</span></div>`;
  return {
    update(t) {
      const o = prog(t, D - 1.4, .6, 'in');
      parts.forEach((p, i) => {
        if (p.media) p.media.update(Math.max(0, t - .6));
        const k = prog(t, .6 + i * .25, .8); p.g.style.opacity = k * (1 - o);
        const kt = prog(t, 1.6 + i * .3, .8); p.tx.style.opacity = kt; p.tx.style.transform = `translateY(${(1 - kt) * 50}px)`;
      });
      const kh = prog(t, 1.0, .8); hd.style.opacity = kh * (1 - o); hd.style.transform = `translateY(${(1 - kh) * -40}px)`;
    }, embers: 0
  };
};

/* =====================================================================
   LAUFZEIT
   ===================================================================== */
const VID = {}; let pending = [];
function attachClip(root, name, rate) {
  if (RENDER) {
    const im = el('img', 'layer', root); im.style.cssText += ';width:100%;height:100%;object-fit:cover';
    let last = -1;
    return { update(t) { const f = Math.min(Math.floor(t * rate * 30), 999) + 1; if (f !== last) { last = f; im.src = `clips/_frames/${name}/f_${String(f).padStart(4, '0')}.jpg`; pending.push(im.decode().catch(() => {})); } } };
  }
  let v = VID[name];
  if (!v) { v = VID[name] = document.createElement('video'); v.src = `clips/${name}.mp4`; v.muted = true; v.playsInline = true; v.preload = 'auto'; v.className = 'layer'; v.style.cssText = 'width:100%;height:100%;object-fit:cover'; }
  root.appendChild(v);
  return {
    started: false,
    update(t) {
      if (!this.started) { this.started = true; if (Math.abs(v.currentTime - t * rate) > .12) { try { v.currentTime = t * rate; } catch (e) {} } v.playbackRate = rate; const p = v.play(); if (p) p.catch(() => {}); }
      else if (Math.abs(v.currentTime - t * rate) > .7) { try { v.currentTime = t * rate; } catch (e) {} }
    }
  };
}

let stage, sceneRoot, bgGlow, ticker, tickW = 0, wipe, wallRoot, wallCur = -1, wallScene = null, blackout;
let PL = [], starts = [], total = 0, cur = -1, curScene = null;
const PERIOD = CFG.wandAlleSekunden || 315, WD = CFG.wandDauer || 15;

const glatt = l => { l.forEach(d => { if (d.type === 'clip') d.rate = 1; }); return l; };
function makeScene(def) { return S[def.type](def); }
/* Leicht-Modus: nach dem Aufbau einer Szene teure, statische Effekte entfernen.
   Schatten unter Pizzen und Produkten bleiben als einfache Verläufe erhalten. */
function leichtMachen(root) {
  if (!LEICHT || !root) return;
  root.querySelectorAll('*').forEach(e => {
    const st = e.style; if (!st) return;
    if (st.filter && /drop-shadow|blur/.test(st.filter)) st.filter = st.filter.replace(/drop-shadow\([^)]*\)\)?|blur\([^)]*\)/g, '').trim() || '';
    if (st.backdropFilter || st.webkitBackdropFilter) { st.backdropFilter = ''; st.webkitBackdropFilter = ''; }
    if (st.mixBlendMode) st.mixBlendMode = '';
  });
  /* Pizzarand aus vielen 3D-Schichten: jede zweite ausblenden */
  let n = 0;
  root.querySelectorAll('div').forEach(e => {
    const st = e.style;
    if (!(e.classList.contains('pedge') || (/^translateZ\(-/.test(st.transform || '') && /brightness/.test(st.filter || '')))) return;
    if (n++ % 2) st.display = 'none';
  });
}
function durOf(d) { if (d.type === 'clip') return d.len / (d.rate || .85); return d.dur || ({ hero: 14, build: 17, delivery: 16, lunch: 18, spot: 10, team: 15, deal: 14, review: 13, grid: 15, intro: 9, cta: 13, insta: 13, sizes: 12, halfhalf: 14, myo: 14, menuwall: 14, top5: 15, statement: 8, revsum: 14, sideCards: 11, sideHero: 12, sideGrid: 13 })[d.type] || 12; }

function setup() {
  document.body.innerHTML = '';
  stage = el('div', '', document.body); stage.id = 'stage';
  el('div', 'layer', stage).id = 'bg';
  bgGlow = el('div', 'layer', stage); bgGlow.id = 'bgGlow';
  el('div', 'layer', stage).id = 'vignette';
  initFx(stage);
  sceneRoot = el('div', 'layer', stage); sceneRoot.id = 'scene';
  if (SCREEN === 'links' || SCREEN === 'rechts') buildSide(stage, SCREEN === 'links' ? 'left' : 'right');
  if (SCREEN === 'mitte') {
    ticker = el('div', '', stage); ticker.id = 'ticker';
    const tx = ['Abholen oder liefern lassen', I.phone, I.web, I.googleRating + ' Sterne · ' + I.googleCount + ' Google-Bewertungen', winterAktiv() ? 'Ehrenpizzen Dezember: Randy’s Winterzauber mit Rinderhackfleisch und Sandy’s Winterzauber mit Hähnchen, nur im Dezember' : null, R.ehrenpizza ? 'Ehrenpizza des Monats: ' + R.ehrenpizza.name : null, `Mittagsmenü ${R.lunch.time.replace('Täglich ', '').replace('Montag bis Sonntag ', '')}: ${R.lunch.text} ${eu(R.lunch.price)} €`, `Lieferung ab ${eu(R.delivery.min)} € · ${R.delivery.km} km rund um Lindwedel`, I.hours, I.address, I.insta].filter(Boolean).join('<em></em>') + '<em></em>';
    ticker._tk = el('div', 'tk', ticker, tx + tx + tx);
    ticker._open = el('div', 'open', ticker);
    wipe = el('div', 'layer', stage); wipe.id = 'wipe';
    const cols = ['#0b0b0b', '#E41951', '#F3E7D1'];
    wipe._w = [3200, 2900, 120].map((w, i) => { const d = el('div', 'w', wipe); d.style.width = w + 'px'; d.style.background = cols[i]; return d; });
    const lg = el('img', '', wipe); lg.src = 'img/brand/logo2-white.png'; lg.style.cssText = 'position:absolute;left:710px;top:420px;width:500px;opacity:0'; wipe._logo = lg;
  }
  wallRoot = el('div', 'layer', stage); wallRoot.style.cssText = 'z-index:80;overflow:hidden;display:none';
  blackout = el('div', 'layer', document.body); blackout.style.cssText = 'position:fixed;inset:0;background:#000;z-index:999;display:none';
  PL = glatt(SCREEN === 'links' ? playlistLinks() : SCREEN === 'rechts' ? playlistRechts() : playlistMitte());
  starts = []; total = 0; PL.forEach(d => { starts.push(total); total += durOf(d); });
  window.__pruef = { pl: () => PL, starts: () => starts, total: () => total, durOf, dedupe, defImgs, mitteImgsAt };
  window.__info = { screen: SCREEN, total, scenes: PL.length, source: window.RandyData ? RandyData.source : 'data.js', list: PL.map((d, i) => [Math.round(starts[i] * 100) / 100, d.type, (d.item && d.item.name) || (d.menu && d.menu.name) || d.src || d.title || ''].join(' ')) };
  fit(); window.addEventListener('resize', fit);
  if (LEICHT) {
    const st = document.createElement('style');
    st.textContent = '[style*="drop-shadow"]{filter:none!important}[style*="backdrop-filter"]{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}.pz .shine{mix-blend-mode:normal!important;opacity:.55}';
    document.head.appendChild(st);
  }
}
function fit() {
  if (RENDER) { stage.style.transform = 'none'; return; }
  const s = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(${(innerWidth - W * s) / 2}px,${(innerHeight - H * s) / 2}px) scale(${s})`;
}
/* Keine doppelte Pizza: zeigt die Mitte gerade eine Pizza, nimmt der Seitenbildschirm im selben Zeitfenster eine andere.
   Alle Bildschirme laufen auf derselben Uhr, deshalb kann der Seitenbildschirm die Mitte-Playlist exakt mitrechnen. */
let MPL = null, MST = [], MTOT = 0, curCt = 0;
function defImgs(d) {
  const out = new Set(), add = x => { if (!x) return; if (typeof x === 'string') { if (/^p\//.test(x)) out.add(x); } else if (x.img) out.add(x.img); };
  if (!d) return out;
  if (d.type === 'ehren' && R.ehrenpizza) add(R.ehrenpizza);
  add(d.item); add(d.a); add(d.b); add(d.pz); if (d.menu) add(d.menu); if (Array.isArray(d.items)) d.items.forEach(add);
  return out;
}
function mitteImgsAt(ct, dur) {
  if (SCREEN === 'mitte') return new Set();
  if (!MPL) { try { MPL = glatt(playlistMitte()); } catch (e) { MPL = []; } MST = []; MTOT = 0; MPL.forEach(d => { MST.push(MTOT); MTOT += durOf(d); }); }
  const out = new Set(); if (!MTOT) return out;
  const a = ((ct % MTOT) + MTOT) % MTOT, b = a + dur;
  MPL.forEach((d, j) => { const s0 = MST[j], s1 = s0 + durOf(d); if ((s1 > a && s0 < b) || (s1 + MTOT > a && s0 + MTOT < b)) defImgs(d).forEach(x => out.add(x)); });
  return out;
}
function dedupe(def, ct) {
  if (SCREEN === 'mitte' || !def) return def;
  const dur = durOf(def), busy = mitteImgsAt(ct, dur);
  if (!busy.size) return def;
  const all = R.bestof.concat(R.classics);
  if (def.type === 'sideCards' && Array.isArray(def.items)) {
    const shown = new Set(def.items.map(x => x.img));
    const pool = all.filter(x => !busy.has(x.img) && !shown.has(x.img));
    let changed = false;
    const items = def.items.map(it => {
      if (it.kind !== 'pizza' || !busy.has(it.img) || !pool.length) return it;
      const same = pool.findIndex(x => x.tag === it.tag), rep = pool.splice(same >= 0 ? same : 0, 1)[0];
      changed = true; return Object.assign({ kind: 'pizza' }, rep);
    });
    return changed ? Object.assign({}, def, { items }) : def;
  }
  if (def.type === 'sideHero' && def.item && busy.has(def.item.img) && def.item === R.ehrenpizza) {
    const pool = R.bestof.filter(x => !busy.has(x.img));
    if (!pool.length) return def;
    const g = pool[Math.floor(((ct / 7) % pool.length + pool.length) % pool.length)];
    return { type: 'sideHero', item: g, kicker: 'Best of · ' + (g.tag || 'Randy’s'), badge: g.tag || 'Best of', side: { k: 'Unsere Kunden lieben sie', t: 'Best of<br>Randy’s', s: R.bestof.length + ' Sorten', l: 'Für wirklich jeden<br>Geschmack', sizes: true, _same: false }, dur };
  }
  if (def.type === 'sideHero' && def.item && def.item.prices && busy.has(def.item.img)) {
    const pool = all.filter(x => !busy.has(x.img) && x.tag === def.item.tag);
    if (!pool.length) return def;
    const g = pool[Math.floor(((ct / 7) % pool.length + pool.length) % pool.length)];
    return Object.assign({}, def, { item: g, kicker: 'Best of · ' + (g.tag || 'Randy’s'), badge: g.tag || 'Best of' });
  }
  return def;
}
function enter(i) {
  if (curScene && curScene._root) { curScene._root.remove(); curScene._root.querySelectorAll('canvas').forEach(c => { c.width = 0; }); }
  const def = dedupe(PL[i], curCt);
  const sc = makeScene(def);
  const root = el('div', 'layer', sceneRoot);
  sc._root = root; sc._dur = durOf(def); sc.dur = sc._dur;
  sc.build(root);
  leichtMachen(root);
  if (sc.glow) bgGlow.style.background = `radial-gradient(circle at ${sc.glow[0]}px ${sc.glow[1]}px, rgba(228,25,81,${.32 * sc.glow[2]}) 0%, rgba(140,10,46,${.14 * sc.glow[2]}) 28%, rgba(0,0,0,0) 58%)`;
  else bgGlow.style.background = SCREEN === 'mitte' ? 'none' : `radial-gradient(circle at ${SCREEN === 'links' ? 1240 : 680}px 540px, rgba(228,25,81,.16), rgba(0,0,0,0) 60%)`;
  if (ticker) ticker.style.display = sc.ticker ? 'flex' : 'none';
  if (SIDE) { sideSet(def.side, idxInGroup(i), groupLen(i)); SIDE.nextSame = !!(PL[(i + 1) % PL.length].same); }
  curScene = sc; cur = i;
  const nx = PL[(i + 1) % PL.length], v = nx.type === 'clip' && nx.src !== def.src && VID[nx.src];
  if (v && !v.isConnected) { v.pause(); if (v.currentTime > .01) v.currentTime = 0; }
}
function groupStart(i) { while (i > 0 && PL[i].same) i--; return i; }
function idxInGroup(i) { return i - groupStart(i); }
function groupLen(i) { let s = groupStart(i), n = 1; while (s + n < PL.length && PL[s + n].same) n++; return n; }

/* Inhalt (ohne Wand) zur Inhaltszeit ct, T = echte Zeit für Funken/Laufband */
function frameContent(ct, T) {
  const lt = ((ct % total) + total) % total;
  let i = 0; while (i < starts.length - 1 && lt >= starts[i + 1]) i++;
  if (i !== cur) { curCt = ct - (lt - starts[i]); enter(i); }
  const t = lt - starts[i], dur = curScene._dur;
  curScene.update(t);
  animate(curScene._root, t, dur, SCREEN === 'mitte' ? .75 : .7);
  if (SIDE) sideUpdate(t, dur);
  if (SCREEN === 'mitte') drawFx(T, curScene.embers);
  else drawFx(T, curScene.embers * .8, SCREEN === 'links' ? 560 : 0, SCREEN === 'links' ? W : W - 560);
  bgGlow.style.opacity = .85 + Math.sin(T * .9) * .15;
  if (ticker && ticker.style.display !== 'none') {
    if (!tickW) tickW = ticker._tk.scrollWidth / 3;
    if (tickW) ticker._tk.style.transform = `translateX(${-((T * 95) % tickW)}px)`;
    const op = ticker._open;
    if (RENDER) op.innerHTML = `<i></i>${I.hours}`;
    else { const d = new Date(), h = d.getHours() + d.getMinutes() / 60, on = h >= openFromAt(d) && h < I.openTo; op.innerHTML = on ? `<i></i>Jetzt geöffnet bis ${fmtH(I.openTo)} Uhr` : `<i class="closed"></i>Heute ab ${fmtH(openFromAt(d))} Uhr`; }
  }
  if (wipe) doWipe(lt);
}
const fmtH = h => { const m = Math.round((h % 1) * 60); return Math.floor(h) + (m ? ':' + String(m).padStart(2, '0') : ''); };
function frameWall(k, t, T) {
  const v = ((k % WALL.length) + WALL.length) % WALL.length;
  if (wallCur !== k) {
    wallRoot.innerHTML = '';
    const r = el('div', 'abs', wallRoot); pos(r, -SIDX * W, 0, WW, H); r.style.overflow = 'hidden';
    const content = el('div', 'abs', r); pos(content, 0, 0, WW, H); content.style.zIndex = 10; r._content = content;
    const fr = wallFrame(r, WD); const sc = WALL[v](r, WD);
    leichtMachen(r);
    wallScene = { fr, sc }; wallCur = k;
  }
  wallRoot.style.display = 'block';
  wallScene.sc.update(t); wallScene.fr.update(t);
  drawFx(T, (t > .55 && t < WD - .45) ? (wallScene.sc.embers || 1) : 0, 0, WW, SIDX * W);
  fx.canvas.style.zIndex = (t > .55 && t < WD - .45) ? 85 : '';
}
function hideWall() { if (wallRoot.style.display !== 'none') { wallRoot.style.display = 'none'; wallRoot.innerHTML = ''; wallCur = -1; fx.canvas.style.zIndex = ''; } }
function split(T) { const k = Math.floor(T / PERIOD), r = T - k * PERIOD; return r < WD ? { wall: true, k, t: r, ct: k * (PERIOD - WD) } : { wall: false, k, ct: k * (PERIOD - WD) + r - WD }; }
function frame(T) {
  const s = split(T);
  if (s.wall) {
    // während der Blende läuft der Inhalt darunter weiter sichtbar, bis die Wand deckt
    if (s.t < .6) frameContent(s.ct, T); else if (s.t > WD - .6) frameContent(s.ct + .001, T);
    frameWall(s.k, s.t, T);
  } else { hideWall(); frameContent(s.ct, T); }
}
function doWipe(lt) {
  let best = 1e9;
  for (const s of starts.concat([total])) { const d = lt - s; if (Math.abs(d) < Math.abs(best)) best = d; }
  const L = .55;
  if (Math.abs(best) > L) { wipe.style.display = 'none'; return; }
  wipe.style.display = 'block';
  const q = (best + L) / (2 * L);
  wipe._w.forEach((d, i) => {
    const k = E.io(clamp((q - [0, .07, -.05][i]) / .9));
    d.style.transform = `translateX(${mix(W + 900, -900 - [3200, 2900, 120][i], k) + (i === 2 ? -60 : 0)}px) skewX(-18deg)`;
  });
  wipe._logo.style.opacity = clamp(1 - Math.abs(best) / .13);
  wipe._logo.style.transform = `scale(${1 + best * .3})`;
}

/* Zeitplan: 10:50 an, 21:30 aus, Ruhetage aus */
function weekend(d) { const w = d.getDay(); return w === 0 || w === 6; }
function openFromAt(d) { return weekend(d) && I.openFromWe != null ? I.openFromWe : I.openFrom; }
function boardOnAt(d) { return weekend(d) && I.boardOnWe != null ? I.boardOnWe : I.boardOn; }
function boardIsOn(d) {
  const dm = String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0');
  const closed = String(I.closedDays || '').split(/[,;\s]+/).map(x => x.replace(/\.$/, '')).filter(Boolean).map(x => { const m = x.match(/(\d{1,2})\.(\d{1,2})/); return m ? m[1].padStart(2, '0') + '.' + m[2].padStart(2, '0') : ''; });
  if (closed.includes(dm)) return false;
  const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  const on = boardOnAt(d);
  return h >= (on != null ? on : 0) && h < (I.boardOff != null ? I.boardOff : 24);
}

/* ---------------- Start ---------------- */
function preload() {
  const set = new Set(['img/brand/logo2.png', 'img/brand/logo2-white.png', 'img/brand/logo3.png', 'img/brand/qr-shop.png', 'img/brand/qr-insta.png', 'img/brand/stone.jpg']);
  const add = p => p && set.add(IMG(p));
  const all = [R.ehrenpizza].filter(Boolean).concat(R.bestof, R.classics, R.menus, R.minis, R.dips, R.drinks, R.salads, R.snacks, R.hotsauce);
  all.forEach(x => { add(x.img); const c = CUT(x.img); if (c) add(c); }); add(R.halfhalf.img); add('p/18');
  (R.winter || []).forEach(w => add(w.img));
  Object.values(COMBO).forEach(l => l.forEach(it => it.i && add(it.i)));
  return Promise.all(Array.from(set).map(src => new Promise(res => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(res); im.onerror = res; im.src = src; (window.__keep = window.__keep || []).push(im); })));
}
async function settle() {
  const imgs = Array.from(stage.querySelectorAll('img')).filter(i => !i.complete);
  await Promise.all(pending.concat(imgs.map(i => i.decode().catch(() => {})))); pending = [];
}
window.__seek = async function (T) { pending = []; frame(T); await settle(); };
window.__seekContent = async function (ct) { pending = []; hideWall(); frameContent(ct, ct); await settle(); };
window.__seekWall = async function (k, t) { pending = []; frameWall(k, t, k * PERIOD + t); await settle(); };

(async function boot() {
  if (window.RandyData) { R = await RandyData.load(!RENDER && !Q.has('lokal')); I = R.info; }
  // Saisonware: Ehrenpizza und Monats-Dips nur im eingetragenen Monat zeigen
  { const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][new Date().getMonth()];
    const off = I.ehrenMonth && I.ehrenMonth !== MON, epName = R.ehrenpizza && R.ehrenpizza.name;
    if (off) R.ehrenpizza = null;
    ['dips', 'minis', 'drinks', 'salads', 'snacks'].forEach(k => { if (R[k]) R[k] = R[k].filter(x => !(x.month && x.month !== MON) && !(off && epName && x.name === epName)); }); }
  // Reihenfolge der Wände: Marke · Herbst · Parade · Ehrenpizza · Half&Half · Sterne · Abend · Herbst · Liefergebiet
  WALL.splice(1, 0, WALL_PARADE); WALL.splice(3, 0, WALL_HALF); WALL.splice(5, 0, WALL_ABEND);
  // Dezember: zweite Ehrenpizza-Wand fuer Sandy's Winterzauber, damit beide Pizzen in jeder Runde ueber alle 3 Bildschirme laufen
  if (winterAktiv() && !R.ehrenpizza && R.winter.length > 1) WALL.splice(6, 0, WALL_EHREN(1));
  if (R.ehrenpizza && /herbst/i.test(R.ehrenpizza.name)) { WALL.splice(1, 0, WALL_HERBST); WALL.splice(7, 0, WALL_HERBST); }
  await Promise.all([Promise.all(['400 40px Anton', '600 40px Oswald', '500 40px Oswald', '700 40px Oswald', '400 40px "Open Sans"', '600 40px "Open Sans"', '700 40px "Open Sans"', '400 40px Elite'].map(f => document.fonts.load(f))).catch(() => {}), preload()]);
  setup();
  if (RENDER) { window.__ready = true; return; }
  if (window.RandyData) RandyData.watch(R);
  const offset = +(Q.get('t') || 0), force = Q.has('immer');
  let on = true, lastCheck = 0;
  // Leichtmodus: 'ja' immer, 'nein' nie, sonst automatisch nach gemessener Bildrate
  const liteSet = String(I.lite || 'auto').toLowerCase();
  const setLite = v => { LITE = v; document.body.classList.toggle('lite', v); };
  if (/^(ja|yes|1|an|true)$/.test(liteSet)) setLite(true);
  const autoLite = !/^(ja|yes|1|an|true|nein|no|0|aus|false)$/.test(liteSet);
  const bootAt = Date.now();
  /* Bildtakt (23.12.2026): volle Bildrate des Fernsehers. Schafft der Rechner sie dauerhaft nicht, exakt jedes
     zweite Bild (gleichmaessige 30 statt schwankender 40). Die Uhr laeuft im Takt des Bildschirms und wird nur
     sanft an die Systemzeit gezogen, damit alle drei Bildschirme gleich bleiben. */
  let fLast = 0, clk = 0, teiler = Q.get('fps') === '30' ? 2 : 1, nr = 0, dts = [], slow = 0;
  const loop = (ts) => {
    requestAnimationFrame(loop);
    const now = Date.now();
    if (now - lastCheck > 1000) {
      lastCheck = now; on = force || boardIsOn(new Date()); blackout.style.display = on ? 'none' : 'block';
      if (!on) Object.values(VID).forEach(v => v.pause());
      // Board aus und Seite läuft schon über 6 Stunden: frisch neu laden (Speicher frei, neue Daten)
      if (!on && !force && now - bootAt > 6 * 3600e3) { location.reload(); return; }
    }
    const dt = fLast ? ts - fLast : 0; fLast = ts;
    if (!on) { clk = 0; dts = []; return; }
    const ziel = now / 1000 + offset;
    clk += dt / 1000; const err = ziel - clk;
    if (Math.abs(err) > .25) clk = ziel; else clk += err * .02;
    if (dt > 0 && dt < 1000) dts.push(dt);
    if (dts.length >= 480) {
      const o = dts.slice().sort((a, b) => a - b), takt = o[Math.floor(o.length * .1)], mittel = o.reduce((a, b) => a + b, 0) / o.length;
      window.__takt = { hz: Math.round(1000 / takt), fps: Math.round(1000 / mittel), teiler, lite: LITE };
      // Messwert alle 10 Minuten an den Board-Dienst (nur Technik: Seite, Bildrate, Aufloesung), damit Ruckeln aus der Ferne sichtbar ist
      if (location.protocol === 'file:' && Date.now() - (window.__gemeldet || 0) > 600e3) {
        window.__gemeldet = Date.now();
        fetch(`https://iylqztdxybyegqlnvegp.supabase.co/functions/v1/board/puls?seite=${SCREEN}&hz=${window.__takt.hz}&fps=${window.__takt.fps}&teiler=${teiler}&lite=${LITE ? 1 : 0}&bild=${innerWidth}x${innerHeight}`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
      }
      slow = mittel > takt * 1.2 ? slow + 1 : 0; dts = [];
      if (slow >= 2 && !Q.has('fps')) { slow = 0; if (autoLite && !LITE) setLite(true); else if (teiler === 1 && takt < 21) teiler = 2; }
    }
    if (nr++ % teiler) return;
    frame(clk);
  };
  requestAnimationFrame(loop);
  window.__lite = setLite;
})();
})();
