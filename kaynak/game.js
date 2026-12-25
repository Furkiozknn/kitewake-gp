import { G, BIKES, GUNS, DIFF, clamp, lerp, damp, smooth, rnd, R, save } from './core.js';
import { L, mod, halfW, curl, kh, kv, upY, inGap, nextGap, TUBE_R, FEAT, GAPS, gapTo } from './track.js';
import { think } from './ai.js';

// The race itself, without any drawing, so the checks can run it in Node.
// b.d is the distance covered since the start line (it grows over laps), b.x and b.h are road space.
export const CIRC = TAUR(); function TAUR() { return Math.PI * 2 * TUBE_R; }
export const isTube = s => curl(s) > .97 / TUBE_R;
export const dxw = (s, dx) => { if (!isTube(s)) return dx; dx %= CIRC; return dx > CIRC / 2 ? dx - CIRC : dx < -CIRC / 2 ? dx + CIRC : dx; };
const F = n => FEAT[n];

// ---------- things on the road ----------
export const PADS = [[430, -5], [745, 5], [1420, 3], [2030, 5], [2330, -4], [2700, 0], [2860, 18], [2980, -29], [3900, 5], [4480, 5], [4740, 3], [5500, -5], [6010, 0]].map(([s, x]) => ({ s, x, w: 2.7, l: 15 }));
export const RINGS = [130, 520, 860, 1330, 1840, 2170, 2440, 3190, 3830, 4060, 4330, 4600, 5110, 5470, 5690, 5980].map((s, i) => ({ s, x: i % 2 ? 4.5 : -4.5, h: 8.5, ring: true, i }));
export const CARGO = [[835, 0], [945, 2.4], [4290, 1], [4390, 3.6], [4530, 5]].map(([s, f], i) => ({ s, f, i, hw: 6.1, cx: 0, lift: 0, up: 0, hp: 14 }));
export const CHAINS = [[2115, 1], [2560, -1], [5760, 1], [5885, -1]].map(([s, side], i) => ({ s, side, i, cut: 0, reach: 14.5 })); // covers from its side across 14.5 m
export const MAGNETS = [[1880, 1975], [4015, 4100]].map(([a, b], i) => ({ a, b, i }));
export const CELLS = [[280, 4], [300, -4], [640, 2], [690, -6], [1060, 5], [1500, -5], [1600, 5], [2060, -4], [2390, 4], [2780, -12], [2830, 26], [2930, 10], [3040, -20], [3560, 3], [3700, -3], [3960, 0], [4180, 5], [4450, -7], [4680, -5], [4850, 5], [5060, 0], [5440, 5], [5600, -3], [5830, 6], [5940, -6]].map(([s, x], i) => ({ s, x, h: 1.5, i, off: 0 }));
export const SHOTS = [], MAXV = 172;
export const ev = (n, o = {}) => { G.ev.push({ n, ...o }); }; G.ev = [];

const input = () => ({ steer: 0, boost: false, fire: false, brake: 0, abL: false, abR: false, hook: false, saw: false });
export function mkBike(type, i, me) {
  const def = BIKES[type];
  return { type, def, i, me, d: 0, s: 0, x: 0, h: 0, v: 0, vx: 0, vh: 0, air: false, airT: 0, steer: 0, in: input(), heat: 0, hot: 0, shield: def.shield, max: def.shield, wipe: 0, fall: 0, prot: 0, kick: 0, slip: 0, boost: false, mag: 0,
    ammo: GUNS[def.gun].mag, rel: 0, gunT: 0, seq: 0, spin: 0, flash: 0, firing: false, saw: 0, sawCd: 0, sawHit: null, hk: { st: 'idle', t: 0, p: 0, tgt: null }, hkCd: 0, by: null, byT: 0,
    lap: 0, lapT: 0, laps: [], fin: 0, rank: i + 1, hooks: 0, kos: 0, perfect: 0, cutN: 0, delay: 0, bumpT: 0, railT: 0, lastHit: null, ai: null, top: def.top, rpm: 0 };
}
export function setup(type, diff, n = 6) {
  const order = [0, 1, 2, 3, 4, 5].filter(k => k !== type); for (let i = order.length - 1; i > 0; i--) { const j = (R.f() * (i + 1)) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  G.bikes = []; for (let i = 0; i < n - 1; i++) G.bikes.push(mkBike(order[i], i, false)); const P = mkBike(type, n - 1, true); G.bikes.push(P); G.player = P; G.diff = DIFF[diff]; G.time = 0; G.ev.length = 0; SHOTS.length = 0; G.lead = 0; G.finN = 0; G.st = { over: 0, leadCh: 0, near: 0, t: 0 };
  const pref = ['inside', 'pads', 'roof', 'wide', 'steady']; G.bikes.forEach((b, i) => { b.d = -9 - i * 8.5; b.s = mod(b.d); b.x = i % 2 ? 4.4 : -4.4; b.lap = -1; if (!b.me) { b.base = 127 + rnd(5); b.ai = { pref: pref[i], lane: rnd(-6, 6), x: b.x, t: rnd(.1), commit: 0, side: 0, slow: 0, skill: rnd(.35, .8), hookT: rnd(3, 7), rt: 0, wob: rnd(6), boostOn: false, est: 128, fireT: 0, cutT: 0 }; b.delay = .06 + rnd(.42); } });
  for (const c of CARGO) { c.lift = c.up = 0; c.hp = 14; } for (const c of CHAINS) c.cut = 0; for (const c of CELLS) c.off = 0; moveCargo(0); rank();
}
const moveCargo = dt => { for (const c of CARGO) { c.cx = 8.2 * Math.sin(G.time * .95 + c.f); c.up = Math.max(0, c.up - dt); c.lift = damp(c.lift, c.up > 0 ? 1 : 0, c.up > 0 ? 9 : 2.2, dt); if (c.up <= 0) c.hp = c.hp <= 0 ? 14 : c.hp; } };
export const cargoAt = (c, t) => 8.2 * Math.sin((G.time + t) * .95 + c.f);

// ---------- damage ----------
export function hurt(b, dmg, by, kind) {
  if (b.prot > 0 || b.wipe > 0 || b.fin) return false; if (by && by !== b) { b.lastHit = by; dmg *= by.me ? 1 : b.me ? G.diff.dmg : .55; } else if (!b.me) dmg *= .6; else dmg *= .55 + G.diff.dmg * .6;
  b.shield -= dmg; ev('hurt', { b, by, dmg, kind }); if (b.shield <= 0) wreck(b, by && by !== b ? by : null); return true;
}
function wreck(b, by, fall) { b.shield = 0; b.wipe = fall ? 1.35 : 1.5; b.fall = fall ? 1 : 0; b.spinDir = R.f() < .5 ? -1 : 1; b.kick = 0; dropHook(b, 'lost'); if (b.by) dropHook(b.by, 'lost'); if (by) by.kos++; ev(fall ? 'splash' : 'wreck', { b, by }); }
const heal = (b, n) => { b.shield = Math.min(b.max, b.shield + n); };

// ---------- harpoon ----------
export function hookTarget(b) {
  let best = null, bs = 1e9; for (const o of G.bikes) { if (o === b || o.wipe > 0 || o.fin || o.by) continue; const g = o.d - b.d; if (g < 7 || g > 149) continue; const sc = g * .5 + Math.abs(dxw(b.s, o.x - b.x)) * 2.2; if (sc < bs) { bs = sc; best = o; } } if (best) return best;
  let rg = 1e9; for (const r of RINGS) { const g = mod(r.s - b.s); if (g >= 56 && g <= 193 && g < rg) { rg = g; best = r; } } return best;
}
const hgap = (b, t) => (t.ring ? gapTo(b.s, t.s) : t.d - b.d);
function castHook(b) {
  const k = b.hk; if (k.st !== 'idle') return release(b); if (b.hkCd > 0 || b.wipe > 0 || b.air && b.h > 9) return; const t = hookTarget(b); if (!t) { ev('nohook', { b }); return; }
  k.st = 'fly'; k.t = 0; k.p = 0; k.tgt = t; k.tip = 0; k.open = false; ev('cast', { b, t });
}
function dropHook(b, why) { const k = b.hk; if (k.st === 'idle') return; if (k.tgt && k.tgt.by === b) { k.tgt.by = null; } k.st = 'idle'; b.hkCd = why === 'cut' ? 5 : 4; ev('drop', { b, why, t: k.tgt }); k.tgt = null; }
function release(b, auto) {
  const k = b.hk; if (k.st !== 'tow') return; const good = !auto && k.p >= .48 && k.p <= .91; b.kick = Math.max(b.kick, good ? 32 : auto || k.p > .91 ? 12 : 4); if (good) { heal(b, 12); b.perfect++; b.heat = Math.max(0, b.heat - .12); } ev('release', { b, good, auto, t: k.tgt }); dropHook(b, 'done');
}
function stepHook(b, dt) {
  const k = b.hk; if (b.hkCd > 0) b.hkCd -= dt; if (k.st === 'idle') return; const t = k.tgt, g = hgap(b, t); k.t += dt;
  if (!t.ring && (t.wipe > 0 || t.fin)) return dropHook(b, 'lost');
  if (k.st === 'fly') { k.tip += 430 * dt; if (g < 2 || k.t > 1) return dropHook(b, 'miss'); if (k.tip >= g) { if (!t.ring && t.prot > 0) return dropHook(b, 'miss'); k.st = 'tow'; k.t = 0; k.g0 = g; k.T = t.ring ? 0 : clamp(g / 62, 1.2, 1.9); if (!t.ring) { t.by = b; t.byT = 0; } b.hooks++; ev('latch', { b, t }); } return; }
  if (t.ring) k.p = clamp(1 - (g - 5) / Math.max(20, k.g0 - 5)); else k.p = clamp(k.t / k.T);
  if (!k.open && k.p >= .48) { k.open = true; ev('window', { b }); } if (k.open && k.p > .91 && !k.shut) { k.shut = true; ev('shut', { b }); }
  if (k.p >= 1 || (t.ring && g < 5)) { k.shut = false; release(b, true); } else if (k.p < .48) k.shut = false;
}

// ---------- guns ----------
export function gunTarget(b) {
  const g = GUNS[b.def.gun], far = g.range || 165; let best = null, bs = 1; const s = b.s;
  const tryT = (o, d, x, h, w) => { if (d < 3 || d > far) return; const c = Math.abs(dxw(s, x - b.x)) / (1.9 + d * (b.me ? .085 : .05)) * w; if (c < bs) { bs = c; best = { o, d, x, h }; } };
  for (const o of G.bikes) if (o !== b && !(o.wipe > 0) && !o.fin) tryT(o, o.d - b.d, o.x, o.h + .9, 1); for (const c of CELLS) if (!(c.off > 0) && b.me) tryT(c, mod(c.s - s), c.x, c.h, 1.5); for (const c of CARGO) if (!(c.up > 0)) tryT(c, mod(c.s - s), c.cx, 3.3, 1.15); return best;
}
function shoot(b, side) {
  const g = GUNS[b.def.gun], t = gunTarget(b), n = g.pellets || 1; for (let i = 0; i < n; i++) {
    const time = (t ? t.d : 100) / g.v; const sp = g.spread / 100 * (t ? t.d : 100) * (1 + (b.me ? 0 : 2.2 * (1 - G.diff.aim))); let ax = 0, ah = 0; if (t) { const lead = t.o.def ? t.o.vx * (b.me ? .9 : .5) : 0; ax = dxw(b.s, t.x - b.x - side * .45) / time + lead; ah = (t.h - b.h - .9) / time; if (t.o.def) ah += clamp(t.o.vh, -20, 20) * .8; }
    SHOTS.push({ b, d: b.d + 2.2, x: b.x + side * .45, h: b.h + .9, v: b.v + g.v, rv: g.v, vx: ax + rnd(-sp, sp) / time, vh: ah + rnd(-sp, sp) * .35 / time, dmg: g.dmg, life: far(g) / g.v * 1.15, g, hit: null, px: b.x, old: b.d + 2.2 });
  } b.flash = 1; b.recoil = 1; b.shots = (b.shots || 0) + 1; ev('shot', { b, side });
}
const far = g => g.range || 190;
function stepGun(b, dt) {
  const g = GUNS[b.def.gun]; b.flash = Math.max(0, b.flash - dt * 14); b.recoil = Math.max(0, (b.recoil || 0) - dt * 9); b.gunT -= dt; const on = b.in.fire && !(b.wipe > 0) && !b.fin && b.ammo > 0 && !(b.rel > 0);
  if (b.q) for (let i = b.q.length - 1; i >= 0; i--) if ((b.q[i].t -= dt) <= 0) { const e = b.q[i]; b.q.splice(i, 1); if (!(b.wipe > 0)) shoot(b, e.side); }
  b.spin = g.spin ? damp(b.spin, on ? 1 : 0, on ? 1.6 : 2.4, dt) : 0; if (b.rel > 0) { b.rel -= dt; if (b.rel <= 0) { b.ammo = g.mag; ev('loaded', { b }); } }
  if (on && b.gunT <= 0) { const sd = b.seq++ % 2 ? 1 : -1;
    if (g.twin) { shoot(b, -1); (b.q || (b.q = [])).push({ t: g.twin, side: 1 }); b.ammo -= 1; b.gunT = g.gap; } else if (g.burst) { shoot(b, 0); b.ammo--; b.bn = ((b.bn || 0) + 1) % g.burst; b.gunT = b.bn ? g.gap : g.rest; } else { shoot(b, g.pellets || g.pierce ? 0 : sd); b.ammo--; b.gunT = g.spin ? lerp(g.gap, g.spin, b.spin) : g.gap; }
    if (b.ammo <= 0) { b.rel = g.reload; b.bn = 0; ev('reload', { b }); } } b.firing = on;
}
function stepShots(dt) {
  for (let i = SHOTS.length - 1; i >= 0; i--) {
    const q = SHOTS[i]; q.life -= dt; q.old = q.d; q.d += q.v * dt; q.x += q.vx * dt; q.h = Math.max(.25, q.h + q.vh * dt); let dead = q.life <= 0; const s = mod(q.d);
    if (!dead) for (const o of G.bikes) { if (o === q.b || o === q.hit || o.wipe > 0 || o.fin) continue; if (o.d + 1.8 < q.old || o.d - 1.8 > q.d) continue; if (Math.abs(dxw(s, o.x - q.x)) < (q.g.blast ? 2 : 1.45) && Math.abs(o.h + .9 - q.h) < 1.9) { hurt(o, q.dmg, q.b, 'gun'); ev('spark', { d: o.d - 1, x: q.x, h: q.h, c: q.g.col, big: q.g.dmg > 12, b: o, by: q.b }); if (o.ai) o.ai.dodge = .7; if (q.g.pierce) q.hit = o; else { dead = true; break; } } }
    if (!dead) { for (const c of CARGO) if (!(c.up > 0) && crossed(q, c.s) && Math.abs(q.x - c.cx) < 6.4 && q.h < 4.6) { c.hp -= Math.max(4, q.dmg); ev('spark', { d: q.d, x: q.x, h: q.h, c: 0xffe14a }); if (c.hp <= 0) { c.up = 7; ev('lift', { c, b: q.b }); } dead = !q.g.pierce; break; } if (q.b.me || R.f() < .1) for (const c of CELLS) if (!(c.off > 0) && crossed(q, c.s) && Math.abs(dxw(s, q.x - c.x)) < 1.7) { c.off = 14; heal(q.b, 16); q.b.heat = Math.max(0, q.b.heat - .4); if (q.b.hot > 0) q.b.hot = 0; ev('cell', { b: q.b, c }); dead = !q.g.pierce; break; } }
    if (dead) SHOTS.splice(i, 1);
  }
}
const crossed = (q, s) => { const g = mod(s - mod(q.old)); return g < q.d - q.old + .5; };

// ---------- one bike ----------
function drive(b, dt) {
  const c = b.in, d = b.def, s0 = b.s; b.prot = Math.max(0, b.prot - dt); b.bumpT -= dt; b.railT -= dt; if (b.sawCd > 0) b.sawCd -= dt;
  if (b.wipe > 0) { // tumbling: slows down, then comes back with temporary protection
    b.wipe -= dt; b.v = damp(b.v, b.fall ? 62 : 40, b.fall ? 3 : 2.2, dt); b.vx = damp(b.vx, 0, 3, dt); b.boost = false; b.steer = 0; b.mag = 0; if (!b.fall) { b.h = damp(b.h, 0, 7, dt); b.air = false; if (inGap(b.s)) { const g = GAPS.find(q => q.a <= b.s && q.b > b.s); b.d += g.b + 4 - b.s; } } else b.h -= 26 * dt * smooth(1.35, .9, b.wipe) + 9 * dt;
    if (b.wipe <= 0) { if (b.fall) { const g = GAPS.find(q => b.s > q.a - 40 && b.s < q.b + 160); if (g && b.s < g.b + 8) b.d += g.b + 8 - b.s; } b.fall = 0; b.h = 0; b.vh = 0; b.air = false; b.wipe = 0; b.shield = b.max * .62; b.prot = 2.4; b.heat = 0; b.hot = 0; b.v = Math.max(b.v, 78); const w = halfW(b.d) - 3; b.x = clamp(b.x, -w, w); ev('back', { b }); }
  } else {
    const st = clamp(c.steer, -1, 1); b.steer = damp(b.steer, st, st ? (Math.sign(st) !== Math.sign(b.steer) ? 16 : 7.5) : 14, dt);
    let vt = b.top; const tow = b.hk.st === 'tow', ab = c.abL || c.abR; b.boost = c.boost && !(b.hot > 0) && !c.brake; if (b.boost) { vt += 38; b.heat += .37 * dt; if (b.heat >= 1) { b.heat = 1; b.hot = 2.1; ev('hot', { b }); } } else b.heat = Math.max(0, b.heat - (b.hot > 0 ? .3 : .12) * dt);
    if (b.hot > 0) { b.hot -= dt; vt = Math.min(vt, 101); } if (b.slip > .4) vt += 5.5 * b.slip; if (ab) vt -= 26; if (c.brake) vt = lerp(vt, 48, c.brake);
    const m = MAGNETS.find(q => b.s > q.a && b.s < q.b); if (m && !b.air && !b.boost && !tow) { if (!b.mag) ev('magnet', { b }); b.mag = 1; vt = Math.min(vt, 84); } else b.mag = 0;
    b.kick = Math.max(0, b.kick - (b.kick > 20 ? 24 : 15) * dt); vt += b.kick;
    if (tow) { const t = b.hk.tgt, g = hgap(b, t); if (t.ring) vt = Math.max(vt, b.top + 21); else { const left = Math.max(.12, b.hk.T - b.hk.t + .1); vt = t.v + clamp((g + 1.5) / left, -6, 95); b.v = damp(b.v, Math.min(vt, MAXV + 40), 9, dt); const dx = dxw(b.s, t.x - b.x); if (Math.abs(st) < .2 && Math.abs(dx) > 5) b.vx += Math.sign(dx) * 9 * dt; else if (Math.abs(st) < .2 && Math.abs(dx) < 2.4 && g < 26) b.vx += (dx > 0 ? -1 : 1) * 40 * dt; } }
    if (b.by) vt -= 5; const dv = vt - b.v; if (dv > 0) b.v += Math.min(dv, (b.v < 70 ? 52 : d.acc * (b.boost || b.kick > 4 ? 1.7 : 1) * clamp(dv / 9, .25, 1)) * dt); else if (!tow) b.v += Math.max(dv, -(c.brake ? 62 : b.mag ? 48 : b.hot > 0 ? 30 : ab ? 34 : 17) * dt);
    b.v = clamp(b.v, 0, tow ? MAXV + 25 : MAXV);
    // sideways: steering, airbrakes, the pull of the bend and of gravity in the tube
    const cu = curl(b.s), k = kh(b.s), bank = 1 - Math.min(1, Math.abs(upY(b.s))), roll = b.air ? .55 : 1; let tx = b.steer * d.turn * roll * clamp(b.v / 60, .15, 1.12) * (c.brake ? .8 : 1); if (c.abL) tx -= 17 * roll; if (c.abR) tx += 17 * roll; if (!b.air) tx -= k * b.v * b.v * .085 * (1 - bank * .75) * (cu > .02 ? .4 : 1); if (cu > .02 && !b.air) tx -= Math.sin(b.x * cu) * 4.5; b.vx = damp(b.vx, tx, d.grip * (ab ? 1.35 : 1) * (b.air ? .5 : 1), dt);
  }
  b.d += b.v * dt; b.s = mod(b.d); b.x += b.vx * dt;
  // rails, or wrapping round the tube
  if (isTube(b.s)) { if (b.x > CIRC / 2) { b.x -= CIRC; b.wrapped = (b.wrapped || 0) - CIRC; } else if (b.x < -CIRC / 2) { b.x += CIRC; b.wrapped = (b.wrapped || 0) + CIRC; } } else { const w = halfW(b.s) - 1.15; if (Math.abs(b.x) > w) { const sg = Math.sign(b.x), hit = b.vx * sg; b.x = sg * w; if (curl(b.s) < .02 && hit > 4 && !b.air) { b.vx = -sg * Math.min(9, hit * .42); if (b.railT <= 0) { b.railT = .35; b.v *= 1 - clamp(hit / 400, 0, .06); ev('rail', { b, sg, hit }); if (hit > 21) hurt(b, 4, null, 'rail'); } } else if (hit > 0) b.vx *= .3; } }
  // up and down: the bike sticks to the road everywhere except over the three gaps
  if (!b.fall) { const g = inGap(b.s); if (!b.air) { b.h = 0; b.vh = 0; if (g && !(b.wipe > 0)) { b.air = true; b.airT = 0; b.vh = .5; ev('jump', { b }); } } else { b.airT += dt; b.vh += (-52 - b.v * b.v * kv(b.s) - (g ? 0 : clamp(b.h * 3, 0, 26))) * dt; b.h += b.vh * dt; if (b.h <= 0) { if (g) { if (b.h < -4) wreck(b, null, true); } else { const hard = -b.vh; if (b.h < -2.6) { b.h = 0; b.v *= .72; b.shield = Math.max(1, b.shield - 10); ev('hurt', { b, dmg: 10, kind: 'edge' }); } b.h = 0; b.vh = 0; b.air = false; ev('land', { b, hard, t: b.airT }); } } } }
  // pads, cells, moving loads, chains
  if (b.wipe > 0 || b.fin) return; const s1 = b.s, moved = mod(s1 - s0) + 1e-6, past = s => { let g = s - s0; if (g < 0) g += L; return g > 0 && g <= moved; };
  if (!b.air) for (const p of PADS) { const g = mod(s1 - p.s + 1); if (g < p.l && Math.abs(dxw(s1, b.x - p.x)) < p.w + .7 && b.padS !== p) { b.padS = p; b.padT = .5; b.kick = Math.max(b.kick, 19); b.v += 4; b.heat = Math.max(0, b.heat - .45); b.hot = 0; heal(b, 28); ev('pad', { b, p }); } } if (b.padT > 0 && (b.padT -= dt) <= 0) b.padS = null;
  for (const c of CELLS) if (!(c.off > 0) && past(c.s) && Math.abs(dxw(s1, b.x - c.x)) < 1.75 && b.h < 3) { c.off = 14; b.heat = Math.min(.98, b.heat + .22); b.v *= .95; hurt(b, 13, null, 'cell'); ev('zap', { b, c }); }
  for (const c of CARGO) if (c.lift < .55 && past(c.s) && Math.abs(b.x - c.cx) < c.hw + .7 && b.h < 3.6) { hurt(b, 34, null, 'cargo'); b.v *= .6; b.kick = 0; b.vx = (b.x > c.cx ? 1 : -1) * 20; ev('slam', { b, c }); }
  for (const c of CHAINS) if (!(c.cut > 0) && past(c.s) && b.h < 3 && (c.side > 0 ? b.x > halfW(c.s) - c.reach : b.x < -halfW(c.s) + c.reach)) { c.cut = 6; if (b.saw > 0) { b.cutN++; b.kick = Math.max(b.kick, 9); ev('snap', { b, c, good: true }); } else { hurt(b, 24, null, 'chain'); b.v *= .7; b.kick = 0; ev('snap', { b, c, good: false }); } }
}
function stepSaw(b, dt) {
  if (b.in.saw && b.saw <= 0 && b.sawCd <= 0 && !(b.wipe > 0) && !b.fin) { b.saw = .8; b.sawCd = 3.8; b.sawHit = new Set(); ev('saw', { b }); }
  if (b.saw > 0) { b.saw -= dt; if (b.by) { const a = b.by; a.v = Math.max(60, a.v - 9); a.kick = 0; b.cutN++; ev('cutline', { b, by: a }); dropHook(a, 'cut'); } for (const o of G.bikes) if (o !== b && !b.sawHit.has(o) && !(o.wipe > 0) && Math.abs(o.d - b.d) < 5 && Math.abs(dxw(b.s, o.x - b.x)) < 4.7 && Math.abs(o.h - b.h) < 2) { b.sawHit.add(o); o.vx += Math.sign(dxw(b.s, o.x - b.x) || 1) * 9; hurt(o, 30, b, 'saw'); ev('grind', { b, o }); } }
}
function bumps() {
  const B = G.bikes; for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (a.wipe > 0 || b.wipe > 0) continue; const dd = b.d - a.d; if (Math.abs(dd) > 3.1) continue; const dx = dxw(a.s, b.x - a.x), lim = 1.75; if (Math.abs(dx) > lim || Math.abs(a.h - b.h) > 1.6) continue; const sg = dx > 0 ? 1 : dx < 0 ? -1 : (i % 2 ? 1 : -1), pen = lim - Math.abs(dx), ma = b.def.mass / (a.def.mass + b.def.mass); a.x -= sg * pen * ma; b.x += sg * pen * (1 - ma); const rel = (a.vx - b.vx) * sg; if (rel > 0) { a.vx -= sg * rel * ma * 1.25; b.vx += sg * rel * (1 - ma) * 1.25; } if (Math.abs(dx) < 1 && Math.abs(dd) > 1.6) { const r = dd > 0 ? a : b, f = dd > 0 ? b : a; if (r.v > f.v && r.hk.st !== 'tow') { const q = (r.v - f.v) * .3; r.v -= q; f.v += q * .6; } } if (rel > 3 && a.bumpT <= 0 && b.bumpT <= 0) { a.bumpT = b.bumpT = .3; ev('bump', { a, b, rel }); } }
}
function slip(b, dt) { let q = 0; for (const o of G.bikes) if (o !== b) { const g = o.d - b.d; if (g > 5 && g < 46 && Math.abs(dxw(b.s, o.x - b.x)) < 2.5) q = 1; } b.slip = damp(b.slip, q, q ? 3 : 5, dt); }
export function rank() {
  const o = G.bikes.slice().sort((a, b) => (a.fin && b.fin ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.d - a.d)), P = G.player, was = P.rank; o.forEach((b, i) => { b.rank = i + 1; }); G.order = o;
  if (G.phase === 'play' && was !== P.rank && !P.fin) { if (P.rank < was) { G.st.over += was - P.rank; ev('pass', { r: P.rank }); } else ev('lost', { r: P.rank }); } if (o[0] !== G.lead) { if (G.lead && G.phase === 'play') G.st.leadCh++; G.lead = o[0]; }
}
let tick = 0; export const ctrl = { read: null }; // main.js puts the player's controls here
export function step(dt) {
  const run = G.phase === 'play' || G.phase === 'done'; if (run) G.time += dt; moveCargo(dt); for (const c of CHAINS) if (c.cut > 0) c.cut -= dt; for (const c of CELLS) if (c.off > 0) c.off -= dt;
  for (const b of G.bikes) {
    b.in.hook = b.in.saw = false; if (b.me && !b.fin && ctrl.read && !G.auto) ctrl.read(b); else think(b, dt); if (!run || G.time < b.delay) { b.rpm = damp(b.rpm, .25 + (b.in.boost || G.phase === 'count' ? .35 + .3 * Math.sin(G.t * 9 + b.i * 2) : 0), 6, dt); if (G.phase === 'count') { stepGun({ ...b, in: input() }, 0); } continue; }
    if (b.by) b.byT += dt; if (b.in.hook) castHook(b); stepHook(b, dt); slip(b, dt); drive(b, dt); stepSaw(b, dt); stepGun(b, dt);
    const g = clamp(b.v / 166), gear = Math.min(5, (g * 6) | 0), frac = g * 6 - gear; if (gear !== b.gear) { if (gear > (b.gear || 0) && b.me) ev('shift', { b }); b.gear = gear; } b.rpm = damp(b.rpm, .42 + frac * .28 + g * .3 + (b.boost ? .2 : 0) + (b.air ? .15 : 0), 9, dt);
    const lap = Math.floor(b.d / L); if (lap > b.lap) { const tc = G.time - (b.d - lap * L) / Math.max(1, b.v); if (b.lap >= 0) { b.laps.push(tc - b.lapT); } b.lapT = tc; b.lap = lap; if (lap >= G.laps && !b.fin) { b.fin = tc; b.finN = ++G.finN; dropHook(b, 'done'); if (b.by) dropHook(b.by, 'lost'); ev('finish', { b }); } else if (lap > 0) ev('lap', { b, lap }); }
  }
  if (run) { bumps(); stepShots(dt); if (!(++tick & 3)) rank(); const P = G.player; if (!P.fin) { G.st.t += dt; if (G.bikes.some(b => b !== P && Math.abs(b.d - P.d) < 70)) G.st.near += dt; } }
}
export const bestLap = b => (b.laps.length ? Math.min(...b.laps) : 0);
