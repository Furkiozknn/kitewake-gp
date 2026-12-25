import { G, clamp, lerp, damp, smooth, rnd, R } from './core.js';
import { L, mod, halfW, curl, kh, inGap } from './track.js';
import { PADS, CARGO, CHAINS, CELLS, MAGNETS, RINGS, CIRC, isTube, dxw, cargoAt, gunTarget } from './game.js';

// One pilot. It fills b.in just like a player would; the only extra it gets is b.top, its cruising speed.
export const pilot = (o = {}) => ({ pref: 'steady', lane: 0, x: 0, t: 0, commit: 0, side: 0, slow: 0, skill: .6, hookT: 2, rt: 0, wob: 1, boostOn: false, est: 128, fireT: 0, cutT: 0, dodge: 0, ...o });
export function think(b, dt) {
  const A = b.ai || (b.ai = pilot()), c = b.in, P = G.player, err = G.diff ? G.diff.err : 1, count = G.phase === 'count' || G.phase === 'intro'; c.brake = 0; c.abL = c.abR = c.fire = false;
  if (count) { c.boost = false; c.steer = 0; return; } if (b.wipe > 0) { c.boost = false; A.commit = 0; return; }
  A.commit -= dt; A.dodge -= dt; A.slow -= dt; A.hookT -= dt; A.fireT -= dt; if (A.shot > 0) A.shot -= dt; const rem = G.laps * L - b.d, s = b.s, v = Math.max(40, b.v);
  // pace: chase the player's recent speed and gap, less and less towards the line
  if (!b.me) { A.est = damp(A.est, P.v, .45, dt); const gap = P.d - b.d, near = smooth(60, 720, G.laps * L - P.d), q = clamp(gap / 80, -1, 1), D = G.diff; b.top = damp(b.top, b.base + D.pace + ((q * (q > 0 ? 7 : 5.5) + clamp(A.est - 134, -8, 16) * .4) * D.chase + clamp((gap - 35 - b.i * 8) / 120) * 19) * near, 1.2, dt); }
  if ((A.t -= dt) <= 0) {
    A.t = .07 + rnd(.05); if (A.slow < -3 && R.f() < .012 * err * (1.3 - A.skill)) { A.slow = rnd(.5, 1.1); A.off = rnd(-5, 5); }
    const w = halfW(s + v * .3) - 1.7, tube = isTube(s), k = kh(s + v * .55), bend = Math.abs(k) > .0011; let x = A.lane + Math.sin(G.time * .55 + A.wob) * 1.1;
    if (A.pref === 'inside' && bend) x = Math.sign(k) * w * .74; else if (A.pref === 'wide' && bend) x = -Math.sign(k) * w * .62; else if (A.pref === 'roof' && curl(s + 40) > .05 && curl(s + 150) > .05) x = CIRC / 2 * (dxw(s, b.x) < 0 ? -1 : 1) * .97;
    let pd = 1e9; const want = A.pref === 'pads' || b.heat > .55 || b.shield < b.max * .5 || A.skill > .8; if (want) for (const p of PADS) { const g = mod(p.s - s); if (g < 175 && g < pd && g > 4) { const dx = Math.abs(dxw(p.s, p.x - b.x)); if (dx < 4 + g * .12) { pd = g; x = p.x; } } }
    // slipstream, then commit to the freer side for about 0.74 s
    let ah = null, ag = 66; for (const o of G.bikes) { if (o === b || o.wipe > 0) continue; const g = o.d - b.d; if (g > 1 && g < ag && Math.abs(dxw(s, o.x - b.x)) < 2.7) { ag = g; ah = o; } }
    if (A.commit > 0) x = A.side; else if (ah) { if (ag < 11 + Math.max(0, b.v - ah.v) * .5) { let best = -1e9; for (const sd of [-1, 1]) { let cx = ah.x + sd * 4.3; if (!tube && Math.abs(cx) > w) continue; let room = tube ? 6 : w - Math.abs(cx); for (const o of G.bikes) if (o !== b && o !== ah) { const g = o.d - b.d; if (g > -7 && g < 34 && Math.abs(dxw(s, o.x - cx)) < 2.4) room -= 7; } room -= Math.abs(cx - x) * .3; if (room > best) { best = room; A.side = cx; } } if (best > -20) { A.commit = .74; x = A.side; } } else if (A.commit < -.4 && ag > 14) x = lerp(x, ah.x, .7); }
    if (A.dodge > 0 && b.lastHit) x = b.x + (dxw(s, b.x - b.lastHit.x) >= 0 ? 4 : -4); if (A.slow > 0) x += A.off || 0;
    // loads, chains and loose cells
    A.cut = false; const miss = A.slow > 0 ? .4 : 0; for (const c1 of CARGO) { const g = mod(c1.s - s); if (g > 190 || c1.up > g / v + .3) continue; const cx = cargoAt(c1, g / v), lo = cx - c1.hw - 1.7 + miss * 4, hi = cx + c1.hw + 1.7 - miss * 4, rl = lo + w, rr = w - hi; if (x > lo && x < hi || g < 90) x = rr > rl ? clamp(Math.max(x, hi), -w, w) : clamp(Math.min(x, lo), -w, w); A.lock = g < 120 ? c1 : null; }
    for (const c1 of CHAINS) { const g = mod(c1.s - s); if (g > 175 || c1.cut > g / v) continue; const edge = c1.side > 0 ? w + 1.7 - c1.reach - 1.4 : -w - 1.7 + c1.reach + 1.4, free = c1.side > 0 ? x < edge : x > edge, there = c1.side > 0 ? b.x < edge : b.x > edge; if (A.skill > .62 && b.sawCd < g / v && A.pref !== 'steady') { if (g / v < .42 && !there) A.cut = true; } else if (!free) x = clamp(edge - c1.side * 1.6, -w, w); }
    for (const c1 of CELLS) { const g = mod(c1.s - s); if (c1.off > 0 || g > 75 || g < 3) continue; const d = dxw(c1.s, x - c1.x); if (Math.abs(d) < 2.5) x = c1.x + (d >= 0 ? 2.8 : -2.8); }
    A.x = tube ? x : clamp(x, -w, w); A.gt = gunTarget(b);
  }
  const dx = dxw(s, A.x - b.x), comp = kh(s) * b.v * b.v * .085 * .5, gain = lerp(1.9, 3.1, A.skill); c.steer = clamp((clamp(dx * gain, -30, 30) + comp) / b.def.turn, -1, 1); if (Math.abs(dx) > 9 && !isTube(s) && A.skill > .5) { c.abL = dx < 0; c.abR = dx > 0; }
  // heat: boost in long pushes, always over a magnet strip, and everything in the last 376 m
  const mg = MAGNETS.some(m => s > m.a - 25 && s < m.b), gapP = P.d - b.d, hi = A.skill > .5 ? .86 : .7; if (A.boostOn) { if (b.heat > hi) A.boostOn = false; } else if (b.heat < (gapP > 40 && !b.me ? .42 : .2 + .1 * A.skill) && b.air === false) A.boostOn = true;
  c.boost = b.hot > 0 ? false : rem < 376 ? b.heat < .97 : (mg && b.heat < .95) || (A.boostOn && !(A.slow > 0) && (b.me ? A.boost !== false : gapP > -70 || G.time < 6)); if (b.me && b.fin) c.boost = false;
  // guns
  const t = A.gt; if (t && t.d < 130 && (!t.o.def || !(t.o.prot > 0))) { if (A.fireT < -.2) { A.fireT = rnd(.35, .95); A.rest = rnd(.7, 2.3) * (t.o === P ? 1.5 - G.diff.aim * .7 : 1); } if (A.fireT > 0) c.fire = true; } if (A.fireT <= 0 && A.rest > 0) { A.rest -= dt; A.fireT = 0; }
  // harpoon: cast, then release inside the window if this pilot is good enough
  const h = b.hk; if (h.st === 'idle') { if (A.hookT <= 0 && b.hkCd <= 0 && !b.air && A.hook !== false) { let o = null; for (const q of G.bikes) { const g = q.d - b.d; if (q !== b && g > 16 && g < 135 && !(q.wipe > 0) && !q.by && !q.fin && (!o || g < o.d - b.d)) o = q; } const ring = b.me && !o && RINGS.some(r => { const g = mod(r.s - s); return g > 60 && g < 185; }); if (o && !(o === P && G.time - (G.lastTow || -99) < 9) || ring) { if (o === P) G.lastTow = G.time; c.hook = true; A.aim = R.f() < A.skill ? rnd(.54, .84) : 2; } A.hookT = b.me ? .4 : rnd(5, 11) * (1.35 - A.skill * .5); } } else if (h.st === 'tow' && h.p >= A.aim) c.hook = true;
  // saws: cut a chain ahead, an incoming line, or a rival alongside
  if (A.cut) c.saw = true; if (b.by && b.byT > lerp(1.3, .5, A.skill) && b.sawCd <= 0) { if (A.tried !== b.by) { A.tried = b.by; if (R.f() < A.skill * .8) c.saw = true; } } else if (!b.by) A.tried = null; if (b.sawCd <= 0 && R.f() < dt * .8) for (const o of G.bikes) if (o !== b && !(o.wipe > 0) && Math.abs(o.d - b.d) < 3.5 && Math.abs(dxw(s, o.x - b.x)) < 4.2) c.saw = true;
}
