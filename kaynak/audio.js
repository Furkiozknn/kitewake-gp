import { save } from './core.js';

// Self-contained PCM synth for Blob Web Worker (or sliced main-thread fallback)
function synth(opts) {
  let seed = 0x9E3779B9, cur, sr0;
  const { sin: S, cos: CS, pow: P, tanh: TH, max: MX, min: MN, round: RD, abs: AB, floor: FL, tan: TN, PI } = Math, TAU = PI * 2;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const nz = () => rnd() * 2 - 1;

  // Cytomic SVF (stable under fast frequency sweeps)
  const svf = (f, q) => {
    let i1 = 0, i2 = 0, a1 = 0, a2 = 0, a3 = 0, k = 1;
    const set = (fq, qq) => { const g = TN(PI * MN(fq, sr0 * .45) / sr0); k = 1 / MX(.5, qq); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
    set(f, q);
    return { set, step(x, m) { const v3 = x - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; return m === 0 ? v2 : m === 1 ? v1 : x - k * v1 - v2; } };
  };

  // Waveforms: 0 sine, 1 tri, 2 saw, 3 square
  const osc = (ph, w) => { const p = ph - FL(ph); return w === 0 ? S(p * TAU) : w === 1 ? 1 - 4 * AB(p - .5) : w === 2 ? 2 * p - 1 : p < .5 ? 1 : -1; };

  const fin = (out, pk, lp) => {
    if (!lp) { const fn = MN(out.length >> 1, MX(1, RD(sr0 * .005))); for (let i = 0; i < fn; i++) out[out.length - 1 - i] *= .5 - .5 * CS((PI * i) / fn); }
    let m = 0, mx = 1e-6;
    for (let i = 0; i < out.length; i++) m += out[i];
    m /= out.length;
    for (let i = 0; i < out.length; i++) { const v = out[i] - m; out[i] = v; const a = AB(v); if (a > mx) mx = a; }
    for (let i = 0, g = pk / mx; i < out.length; i++) out[i] *= g;
    return out;
  };

  const rng = (t0, d, atk) => {
    const i0 = MX(0, RD(t0 * sr0)), n = MX(1, RD(d * sr0));
    return [i0, n, MN(cur.length, i0 + n), MX(1, RD(atk * sr0))];
  };

  // Layered synthesis primitives operating on active buffer `cur`
  const T = (t0, d, f0, f1, w, amp, atk = .002, pwr = 1.6, ex = 1) => {
    const [i0, n, i1, aN] = rng(t0, d, atk); let ph = 0;
    for (let i = i0; i < i1; i++) { const m = i - i0, u = m / n; ph += (ex ? f0 * P(f1 / MX(1, f0), u) : f0 + (f1 - f0) * u) / sr0; cur[i] += osc(ph, w) * (m < aN ? m / aN : 1) * P(1 - u, pwr) * amp; }
  };
  const F = (t0, d, f0, f1, r, x0, x1, amp, atk = .002, pwr = 1.5) => {
    const [i0, n, i1, aN] = rng(t0, d, atk); let pc = 0, pm = 0;
    for (let i = i0; i < i1; i++) { const m = i - i0, u = m / n, fc = f0 * P(f1 / MX(1, f0), u); pc += fc / sr0; pm += (fc * r) / sr0; cur[i] += S(pc * TAU + S(pm * TAU) * (x0 + (x1 - x0) * u)) * (m < aN ? m / aN : 1) * P(1 - u, pwr) * amp; }
  };
  const N = (t0, d, f0, f1, q, md, amp, atk = .002, pwr = 1.4) => {
    const [i0, n, i1, aN] = rng(t0, d, atk), s = svf(f0, q);
    for (let i = i0; i < i1; i++) { const m = i - i0, u = m / n; if ((m & 7) === 0) s.set(f0 * P(f1 / MX(20, f0), u), q); cur[i] += s.step(nz(), md) * (m < aN ? m / aN : 1) * P(1 - u, pwr) * amp; }
  };
  const C = (t0, d, b, rs, am, pwr = 2.2) => {
    for (let i = 0; i < rs.length; i++) T(t0, d * (1 - i * .08), b * rs[i], b * rs[i] * .992, 0, am[i], .001, pwr, 0);
    N(t0, MN(.035, d * .35), b * 2.2, b * 1.4, 1.8, 1, am[0] * .85, .001, 2.5);
  };

  // Engine loop builder: firing order pulses + exhaust resonance + seamless crossfade
  const mkEng = c => {
    const [cyc, pat, pa, pD, pf0, pf1, pP, sw, nw, r1f, r1q, r1g, r2f, r2q, r2g, dry, drv, lpF, wh, whF, pk] = c;
    const fd = RD(sr0 * .09), cN = RD(cyc * sr0), cycs = MX(4, RD((1.12 * sr0) / cN)), len = cycs * cN, tot = len + fd;
    const raw = new Float32Array(tot), pN = RD(pD * sr0), r1 = svf(r1f, r1q), r2 = svf(r2f, r2q), lp = svf(lpF, .7);
    for (let cy = -1; cy <= cycs + 1; cy++) for (let p = 0; p < pat.length; p++) {
      const st = RD((cy + pat[p]) * cN), pg = (pa ? pa[p] : 1) * (.94 + rnd() * .12); let ph = 0;
      for (let k = 0; k < pN; k++) {
        const ix = st + k; if (ix < 0 || ix >= tot) continue;
        const u = k / pN; ph += (pf0 * P(pf1 / pf0, u)) / sr0;
        raw[ix] += (S(ph * TAU) * sw + nz() * nw * P(1 - u, .8)) * (k < 18 ? k / 18 : 1) * P(1 - u, pP) * pg;
      }
    }
    let w1 = 0, w2 = 0;
    for (let i = 0; i < tot; i++) {
      let x = raw[i];
      if (wh) { w1 += whF / sr0; w2 += (whF * 2.01) / sr0; x += (S(w1 * TAU) * .65 + S(w2 * TAU) * .35 + nz() * .12) * wh; }
      raw[i] = lp.step(TH((x * dry + r1.step(x, 1) * r1g + r2.step(x, 1) * r2g) * drv), 0);
    }
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) out[i] = i < fd ? raw[i] * S((i / fd) * PI * .5) + raw[len + i] * CS((i / fd) * PI * .5) : raw[i];
    return fin(out, pk, 1);
  };

  const makeJobs = sr => {
    sr0 = sr;
    const J = [], E = (k, c) => J.push({ k, fn: () => mkEng(c) });
    // A(name, dur, peak, fn, isLoop) — normalized to peak table
    const A = (k, d, pk, fn, lp) => J.push({ k, fn: () => { cur = new Float32Array(MX(16, RD(d * sr0))); fn(); return fin(cur, pk, lp); } });

    // 6 bike engines: Redsnap V-twin, Mako I4, Bolt single, Howler V8, Needle turbine, Brutus diesel
    E('e0',[.145,[0,.36],[1,.86],.048,112,48,1.7,.95,.35,125,2.6,.9,290,1.8,.35,.75,1.5,1650,0,0,.72]);
    E('e1',[.088,[0,.25,.5,.75],0,.024,210,115,1.4,.85,.25,320,2.2,.8,680,2,.45,.7,1.25,3600,.22,760,.68]);
    E('e2',[.068,[0],0,.036,165,62,2.2,1,.48,155,2.1,.85,440,1.5,.4,.9,1.65,2200,0,0,.74]);
    E('e3',[.16,[0,.11,.25,.35,.5,.62,.75,.88],[1,.85,.95,.8,1,.82,.95,.88],.032,138,64,1.5,.9,.42,175,2.4,.95,420,2.1,.55,.8,1.9,2600,0,0,.72]);
    E('e4',[.06,[0,.2,.4,.6,.8],0,.012,360,220,1.8,.45,.22,920,3.2,.7,1840,2.6,.55,.45,1.2,5200,.55,520,.65]);
    E('e5',[.086,[0],0,.056,105,38,1.9,1.05,.55,88,2.8,1,240,1.7,.45,.85,1.85,1350,0,0,.76]);

    // Music drums & decorrelated stereo wind noise
    A('_kick',.28,.9,()=>{T(0,.26,165,44,0,1,.001,1.8);N(0,.016,2600,900,1.2,1,.35,.001,2);for(let i=0;i<cur.length;i++)cur[i]=TH(cur[i]*1.45);});
    A('_clap',.24,.82,()=>{N(0,.025,1900,1400,1.2,1,.7,.001,2);N(.011,.028,2100,1500,1.1,1,.75,.001,2);N(.022,.21,1700,950,.9,1,.9,.001,2.2);T(.018,.09,210,130,0,.45,.001,2.4);});
    A('_ch',.065,.65,()=>{N(0,.06,7200,5800,1.2,2,.9,.001,2.8);C(0,.05,1850,[1,1.48,2.1,2.75],[.25,.22,.2,.18],2.8);});
    A('_oh',.24,.68,()=>{N(0,.23,6800,5200,1,2,.9,.002,1.8);C(0,.2,1720,[1,1.47,2.09,2.83],[.22,.2,.18,.15],2);});
    for (const nk of ['_n0', '_n1']) A(nk, 1.5, .55, () => { for (let i = 0; i < cur.length; i++) cur[i] = nz(); }, 1);

    // 52 One-shots (loudest: player guns, h_latch, h_perfect, wreck, win; quietest: far, ui)
    A('ui',.06,.22,()=>{T(0,.05,880,520,0,.7,.002,2.4);N(0,.014,2800,1800,1.5,1,.25,.001,2.5);});
    A('sel',.08,.45,()=>{T(0,.065,1320,960,1,.6,.001,2.2);T(.005,.06,2100,1850,0,.35,.001,2.5);});
    A('count',.2,.62,()=>{T(0,.18,523.25,520,1,.65,.003,1.5,0);T(0,.15,1046.5,1040,0,.28,.002,2,0);N(0,.015,3200,2000,1.6,1,.2,.001,2.5);});
    A('go',.9,.85,()=>{for(const f of[293.66,440,587.33,739.99])T(0,.85,f,f*1.004,2,.24,.006,1.3,0);T(0,.35,146.8,55,0,.65,.002,1.8);N(0,.65,420,3200,.9,1,.45,.01,1.6);});
    A('g_pistols',.16,.94,()=>{N(0,.025,3800,1400,1,1,.9,.001,2.2);T(0,.09,320,75,0,.95,.001,2.4);N(.01,.14,1400,320,.8,0,.48,.002,1.8);});
    A('g_scrap',.55,.95,()=>{T(0,.16,175,42,0,1,.001,2);N(0,.21,2800,260,.7,0,.95,.001,1.6);C(.22,.08,1180,[1,1.62,2.45],[.45,.35,.22],2.5);C(.34,.09,1340,[1,1.54,2.32],[.5,.38,.25],2.4);});
    A('g_burst',.1,.92,()=>{N(0,.018,4400,1800,1.1,1,.9,.001,2.4);T(0,.06,410,95,2,.75,.001,2.5);N(.008,.085,1600,420,.8,0,.45,.001,1.9);});
    A('g_minigun',.07,.9,()=>{T(0,.045,540,130,2,.7,.001,2.2);N(0,.06,3200,900,1.3,1,.75,.001,2);});
    A('g_rail',.4,.95,()=>{N(0,.03,5200,2200,1.2,2,.85,.001,2.5);F(0,.36,3100,140,1.5,3.2,.4,.8,.001,1.6);T(0,.14,240,52,0,.7,.001,2);});
    A('g_cannons',.5,.95,()=>{for(const dt of[0,.048]){T(dt,.24,145,36,0,.95,.001,1.9);N(dt,.22,1600,180,.8,0,.7,.001,1.7);}});
    A('reload',.35,.68,()=>{C(0,.09,1050,[1,1.72,2.6],[.5,.35,.22],2.5);C(.17,.12,780,[1,1.58,2.35],[.65,.42,.28]);T(.17,.07,190,85,0,.55,.001,2.4);});
    A('loaded',.08,.48,()=>{C(0,.06,2100,[1,1.65],[.5,.35],2.6);T(.015,.055,1180,1480,0,.4);});
    A('empty',.06,.45,()=>{T(0,.035,420,170,1,.7,.001,2.5);N(0,.025,1200,600,1.8,1,.4,.001,2.6);});
    A('far',.2,.24,()=>{T(0,.09,155,58,0,.65,.003,1.8);N(0,.18,950,220,.7,0,.6,.004,1.5);});
    A('hit',.2,.74,()=>{C(0,.16,1320,[1,1.68,2.52,3.4],[.55,.45,.32,.2]);N(.01,.16,5400,2400,1.5,2,.42,.002,1.9);});
    A('hurt',.3,.84,()=>{T(0,.22,155,46,0,.95,.002,1.9);F(0,.26,260,110,1.4,2.5,.5,.5,.002,1.8);N(0,.14,900,220,.9,0,.55,.002,1.9);});
    A('shield',.5,.72,()=>{T(0,.45,440,880,0,.45,.02,1.3);T(.05,.42,659,1318,0,.38,.02,1.4);T(.1,.38,880,1760,1,.28,.02,1.5);N(0,.45,1200,4800,1.6,1,.25,.04,1.3);});
    A('h_fire',.45,.86,()=>{T(0,.12,340,72,2,.85,.001,2.1);N(0,.09,3200,800,1,1,.75,.001,2);for(let i=0;i<7;i++)C(.06+i*.046,.045,1950+(i&1)*320,[1,1.65,2.4],[.24,.18,.12],2.5);});
    A('h_latch',.4,.96,()=>{T(0,.18,195,52,0,.95,.001,2);C(0,.35,920,[1,1.52,2.28,3.15],[.7,.52,.38,.24],1.9);C(.085,.12,1680,[1,1.7],[.4,.25],2.3);});
    A('h_tick',.04,.46,()=>C(0,.032,2400,[1,1.75],[.6,.4],2.8));
    A('h_window',.3,.66,()=>{T(0,.28,1046.5,1046.5,0,.65,.002,1.8,0);T(.015,.26,1567.98,1567.98,0,.45,.002,2,0);});
    A('h_perfect',.8,.96,()=>{N(0,.48,450,4200,1.2,1,.45,.01);const ns=[523.25,659.25,783.99,1046.5,1567.98];for(let i=0;i<5;i++)T(i*.055,.55-i*.05,ns[i],ns[i]*1.005,i>2?0:1,.34,.004,1.3,0);});
    A('h_release',.4,.7,()=>{for(let i=0;i<5;i++)C(i*.065,.08,1550-i*160,[1,1.62,2.3],[.42,.28,.16]);T(.22,.14,140,70,0,.35,.004,2);});
    A('h_miss',.4,.68,()=>{C(0,.16,1100,[1,1.48,2.1],[.4,.25,.15],2);C(.13,.18,720,[1,1.55],[.35,.2],2);T(.05,.28,240,90,1,.45,.005,1.7);});
    A('hooked',.4,.82,()=>{for(const t of[0,.19]){T(t,.14,880,860,3,.45,.003,1.3,0);T(t,.14,1320,1290,2,.35,.003,1.4,0);}});
    A('saw_out',.3,.76,()=>{C(0,.06,1480,[1,1.68],[.45,.3],2.5);C(.055,.07,1850,[1,1.55],[.48,.32],2.5);T(.06,.23,190,680,2,.55,.02,.8);N(.06,.23,900,3200,1.5,1,.35,.02,.9);});
    A('saw_cut',.35,.88,()=>{F(0,.33,440,360,2.3,3.8,2.5,.75,.003,1.2);N(0,.33,2800,1900,1.6,1,.7,.003,1.3);C(0,.18,1620,[1,1.41,2.18],[.4,.3,.22],1.8);});
    A('chain_cut',.7,.88,()=>{N(0,.05,4200,1400,1.2,1,.9,.001,2.2);T(0,.25,980,210,2,.65,.001,1.9);for(let i=0;i<8;i++)C(.07+i*.068,.12,2200-i*140+(i&1)*260,[1,1.62,2.48],[.36,.25,.15],2.1);});
    A('pad',.7,.84,()=>{N(0,.65,320,3400,1.3,1,.75,.03,1.2);T(0,.65,220,960,2,.52,.02,1.3);T(.04,.6,440,1440,0,.38,.02,1.4);});
    A('boost',.6,.86,()=>{T(0,.26,135,42,0,.9,.004,1.8);N(0,.56,240,2200,.9,0,.85,.015,1.3);T(.03,.5,180,520,2,.35,.02,1.4);});
    A('brake',.3,.68,()=>{T(0,.04,340,120,0,.45,.001,2.5);N(.005,.28,3600,1700,1.3,1,.85,.004,1.6);});
    A('hot',.5,.74,()=>{N(0,.48,2800,2100,1.5,1,.55,.02,1.3);for(const t of[0,.22])T(t,.16,980,880,3,.42,.005,1.4,0);});
    A('pop',.18,.68,()=>{T(0,.12,230,55,0,.95,.001,2.2);N(0,.14,1600,380,.9,0,.65,.001,2);});
    A('shift',.12,.56,()=>{T(0,.09,250,95,1,.75,.001,2.2);C(0,.055,920,[1,1.65],[.45,.28],2.5);});
    A('cell_get',.45,.74,()=>{const ns=[659.25,987.77,1318.51];for(let i=0;i<3;i++)T(i*.065,.34-i*.04,ns[i],ns[i]*1.01,0,.55,.003,1.6,0);N(0,.3,2400,5400,1.8,1,.25,.01,1.5);});
    A('cell_hit',.4,.82,()=>{F(0,.36,2200,260,1.7,4,.8,.8,.001,1.6);N(0,.3,4600,1400,1.4,1,.55,.001,1.8);});
    A('magnet',.4,.8,()=>{T(0,.2,140,40,0,.9,.001,2);T(.02,.36,65,62,2,.45,.008,1.4,0);C(0,.16,760,[1,1.58,2.3],[.55,.35,.2]);});
    A('crane',1.1,.8,()=>{T(0,.85,92,138,2,.42,.04,.9);T(0,.85,276,414,1,.28,.04,1);N(0,.82,520,980,1.4,1,.28,.04,1);C(.78,.28,640,[1,1.49,2.24,3.1],[.75,.52,.35,.22],1.9);T(.78,.24,130,44,0,.8,.002,1.8);});
    A('lock',.3,.74,()=>{C(0,.2,1280,[1,1.62,2.45],[.65,.45,.3],2.1);C(.08,.14,1740,[1,1.55],[.45,.3]);T(0,.18,280,90,1,.5,.001,2);});
    A('scrape',.25,.68,()=>{N(0,.24,2400,1400,2.2,1,.75,.004);F(0,.22,1420,980,1.37,2.8,1.4,.45,.004);});
    A('bump',.2,.76,()=>{T(0,.15,185,58,0,.95,.001,2.1);C(0,.1,580,[1,1.65],[.4,.25],2.4);});
    A('jump',.4,.74,()=>{T(0,.35,85,250,0,.8,.01,1.5);N(0,.36,320,1500,1,1,.55,.015);});
    A('land',.4,.84,()=>{T(0,.28,150,38,0,1,.001,1.9);C(.01,.14,460,[1,1.58],[.35,.22]);N(.05,.24,2400,900,1.1,1,.42,.008,1.7);});
    A('splash',.9,.82,()=>{T(0,.22,180,48,0,.8,.003,1.8);N(0,.85,2600,380,.8,0,.85,.008,1.3);N(.04,.78,4200,1400,1.5,1,.5,.015,1.5);});
    A('boom',1.3,.92,()=>{T(0,.75,145,28,0,1);N(0,1.25,1800,110,.7,0,.95,.002,1.3);N(0,.35,3200,600,1,1,.55,.001,1.9);});
    A('wreck',1.6,.97,()=>{T(0,.8,155,30,0,.95,.001,1.5);N(0,1.45,2400,140,.7,0,.9,.002,1.3);F(.04,.55,860,260,1.45,3.2,1.2,.5,.005,1.4);for(let i=0;i<9;i++)C(.08+i*.145,.18,1850-i*110+(i&1)*320,[1,1.56,2.34],[.42,.28,.16],1.9);});
    A('back',.6,.74,()=>{T(0,.56,150,580,1,.65,.02,1.2);T(.04,.52,300,1160,0,.4,.03,1.3);N(0,.5,600,2800,1.4,1,.3,.03,1.3);});
    A('pass',.25,.54,()=>{T(0,.11,880,885,0,.7,.004,1.5,0);T(.085,.15,1318.5,1325,0,.75,.004,1.5,0);});
    A('lost',.25,.5,()=>{T(0,.11,659.25,650,1,.65,.004,1.5,0);T(.085,.15,440,428,1,.7,.004,1.5,0);});
    A('lap',.7,.82,()=>C(0,.66,1046.5,[1,2,2.76,4.07],[.65,.45,.28,.16],1.6));
    A('win',2.2,.96,()=>{for(const[t,d,f]of[[0,.24,587.33],[.16,.24,739.99],[.32,.26,880],[.5,1.6,1174.66]]){T(t,d,f,f*1.003,2,.42,.008,1.15,0);T(t,d,f*.5,f*.5,1,.35,.008,1.2,0);}T(.5,1.55,146.83,146.83,2,.3,.02,1.2,0);N(.5,1.2,3200,1200,1,1,.25,.01,1.6);});
    A('lose',1.3,.76,()=>{for(const[t,d,f]of[[0,.34,440],[.28,.34,349.23],[.56,.7,293.66]]){T(t,d,f,f*.96,2,.4,.01,1.3);T(t,d,f*.5,f*.48,1,.38,.01,1.3);}});
    return J;
  };

  if (opts && opts.onBuf) {
    const jobs = makeJobs(opts.sr); let idx = 0;
    const step = () => { const end = performance.now() + 8; while (idx < jobs.length && performance.now() < end) { const j = jobs[idx++]; opts.onBuf(j.k, j.fn()); } if (idx < jobs.length) setTimeout(step, 0); else opts.onDone(); };
    setTimeout(step, 0);
  } else {
    self.onmessage = e => { const jobs = makeJobs(e.data.sr); for (let i = 0; i < jobs.length; i++) { const b = jobs[i].fn(); self.postMessage({ k: jobs[i].k, b }, [b.buffer]); } self.postMessage({ done: 1 }); };
  }
}

let ctx, ready = false, started = false, master, sfxBus, engBus, ambBus, musBus;
let muted = null, loaded = 0, engSlots, turb, amb, revS, musLv = 0, musSt = 0, nextT = 0;
const bufs = Object.create(null), voices = [];
const JIT = new Set(['g_pistols', 'g_scrap', 'g_burst', 'g_minigun', 'g_rail', 'g_cannons', 'far', 'h_tick', 'hit', 'pop', 'scrape']);
const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
const st = (p, v, tc = .04) => p.setTargetAtTime(v, ctx.currentTime, tc);
const panN = v => { if (typeof ctx.createStereoPanner !== 'function') return null; const p = ctx.createStereoPanner(); p.pan.value = cl(v, -1, 1); return p; };
const gn = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const flt = (tp, f, q = 1) => { const x = ctx.createBiquadFilter(); x.type = tp; x.frequency.value = f; x.Q.value = q; return x; };
const oscN = (tp, f) => { const o = ctx.createOscillator(); o.type = tp; o.frequency.value = f; return o; };
const vis = () => typeof document === 'undefined' || document.visibilityState === 'visible';
const sv = (p, v, t) => p.setValueAtTime(v, t), lr = (p, v, t) => p.linearRampToValueAtTime(v, t), er = (p, v, t) => p.exponentialRampToValueAtTime(v, t);

function buildGraph() {
  master = gn((muted === null ? save.mute : muted) ? 0 : .85);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = .003; comp.release.value = .16;
  // Transparent soft-clipper above 0.92 so peaks never clip
  const sh = ctx.createWaveShaper(), cv = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) { const x = (i / 1024) * 2 - 1, ax = Math.abs(x); cv[i] = ax <= .92 ? x : Math.sign(x) * (.92 + .075 * Math.tanh((ax - .92) / .075)); }
  sh.curve = cv;
  sfxBus = gn(); engBus = gn(); ambBus = gn(); musBus = gn(musLv ? (musLv === 2 ? .27 : .22) : 0);
  sfxBus.connect(master); engBus.connect(master); ambBus.connect(master); musBus.connect(master);
  master.connect(comp); comp.connect(sh); sh.connect(ctx.destination);
}

const onBuf = (k, arr) => { if (!ctx || bufs[k]) return; const ab = ctx.createBuffer(1, arr.length, ctx.sampleRate); ab.getChannelData(0).set(arr); bufs[k] = ab; loaded++; };
const onDone = () => { if (loaded >= 64) ready = true; };

function startSynth() {
  if (started) return; started = true;
  let fb = false;
  const fallback = () => { if (!fb && !ready) { fb = true; synth({ sr: ctx.sampleRate, onBuf, onDone }); } };
  try {
    const url = URL.createObjectURL(new Blob(['(' + synth.toString() + ')()'], { type: 'application/javascript' }));
    const w = new Worker(url);
    w.onmessage = e => { if (e.data.done) { onDone(); URL.revokeObjectURL(url); w.terminate(); } else onBuf(e.data.k, e.data.b); };
    w.onerror = () => { URL.revokeObjectURL(url); w.terminate(); fallback(); };
    w.postMessage({ sr: ctx.sampleRate });
  } catch { fallback(); }
}

// The game holds the sound while it is paused or hidden; a click or key press must not bring it back.
let hold = false;
const wake = () => { if (hold) ctx.suspend().catch(() => {}); else if (vis()) ctx.resume().catch(() => {}); };
export function unlock() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    ctx = new AC(); if (muted === null) muted = !!save.mute;
    buildGraph(); startSynth();
  }
  if (hold || ctx.state !== 'running') wake();
}
export function audioReady() { return ready; }
export function setMute(m) { muted = m === undefined ? !!save.mute : !!m; if (ctx && master) st(master.gain, muted ? 0 : .85, .01); }
// Always asks, because ctx.state is still the old one right after a quick pause and resume.
export function suspend(on) { hold = !!on; if (ctx) wake(); }

export function sfx(name, vol = 1, pan = 0, rate = 1) {
  if (!ready || !ctx || hold || name[0] === '_') return; // held sounds would all play at once on resume
  const ab = bufs[name]; if (!ab || vol <= .001) return;
  const now = ctx.currentTime;
  for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end <= now) voices.splice(i, 1);
  const vc = cl(vol, 0, 1.5);
  if (voices.length >= 26) {
    let mi = 0; for (let i = 1; i < voices.length; i++) if (voices[i].vol < voices[mi].vol) mi = i;
    if (vc < voices[mi].vol) return;
    const old = voices.splice(mi, 1)[0];
    try { old.src.stop(); old.src.disconnect(); old.gain.disconnect(); } catch {}
  }
  let r = cl(rate, .25, 4);
  if (JIT.has(name)) r *= .96 + Math.random() * .08;
  const src = ctx.createBufferSource(); src.buffer = ab; src.playbackRate.value = r;
  const g = gn(vc), p = panN(pan);
  if (p) { src.connect(g); g.connect(p); p.connect(sfxBus); } else { src.connect(g); g.connect(sfxBus); }
  const vo = { src, gain: g, vol: vc, end: now + ab.duration / r + .02 }; voices.push(vo);
  src.onended = () => { const ix = voices.indexOf(vo); if (ix >= 0) voices.splice(ix, 1); try { src.disconnect(); g.disconnect(); if (p) p.disconnect(); } catch {} };
  src.start(now);
}

export function rev(i) {
  if (!ready || !ctx) return;
  const ab = bufs['e' + cl(i | 0, 0, 5)]; if (!ab) return;
  const now = ctx.currentTime;
  if (revS) try { revS.g.gain.setTargetAtTime(0, now, .012); revS.s.stop(now + .05); } catch {}
  const s = ctx.createBufferSource(); s.buffer = ab; s.loop = true;
  const f = flt('lowpass', 850), g = gn(.001);
  sv(s.playbackRate, .7, now); lr(s.playbackRate, 1.58, now + .22); er(s.playbackRate, .72, now + .9);
  sv(f.frequency, 850, now); lr(f.frequency, 4200, now + .22); er(f.frequency, 700, now + .9);
  sv(g.gain, .001, now); lr(g.gain, .72, now + .05); sv(g.gain, .62, now + .32); er(g.gain, .001, now + .9);
  s.connect(f); f.connect(g); g.connect(engBus); s.start(now); s.stop(now + .92); revS = { s, g };
}

function initEngines() {
  engSlots = [0, 1, 2].map(() => {
    const f = flt('lowpass', 1200), g = gn(0), p = panN(0);
    if (p) { f.connect(p); p.connect(g); } else f.connect(g);
    g.connect(engBus); return { bike: -1, src: null, f, p, g };
  });
  const o1 = oscN('sawtooth', 250), o2 = oscN('triangle', 375), f = flt('bandpass', 600, 1.6), g = gn(0);
  o1.connect(f); o2.connect(f); f.connect(g); g.connect(engBus); o1.start(); o2.start();
  turb = { o1, o2, f, g };
}

export function engines(list, dt = .016) {
  if (!ready || !ctx) return;
  if (!engSlots) initEngines();
  const now = ctx.currentTime, tc = cl((dt || .016) * .6, .015, .05), sr = ctx.sampleRate;
  for (let k = 0; k < 3; k++) {
    const sl = engSlots[k], it = list && list[k];
    if (!it || (it.vol ?? 1) <= .001) { st(sl.g.gain, 0, tc); continue; }
    const bi = cl(it.i | 0, 0, 5);
    if (sl.bike !== bi || !sl.src) {
      if (sl.src) try { sl.src.stop(now + .02); } catch {}
      const ab = bufs['e' + bi], s = ctx.createBufferSource();
      s.buffer = ab; s.loop = true; s.connect(sl.f); s.start(now, Math.random() * ab.duration); sl.src = s; sl.bike = bi;
    }
    const rpm = cl(it.rpm || 0, 0, 1.25), load = cl(it.load || 0, 0, 1), boost = cl(it.boost || 0, 0, 1), vol = cl(it.vol ?? 1, 0, 1), dop = cl(it.dop || 1, .4, 2.2);
    st(sl.src.playbackRate, cl((.55 + rpm) * dop, .25, 3.5), tc);
    st(sl.f.frequency, cl(550 + load * 3400 + rpm * 1300 + boost * 1400, 180, sr * .44), tc);
    st(sl.f.Q, 1.1 + load * 1.4, tc);
    st(sl.g.gain, vol * (k === 0 ? .66 : .5) * (.75 + .25 * load), tc);
    if (sl.p) st(sl.p.pan, cl(it.pan || 0, -1, 1), tc);
  }
  const p0 = list && list[0];
  if (p0 && (p0.vol ?? 1) > .001) {
    const rpm = cl(p0.rpm || 0, 0, 1.25), boost = cl(p0.boost || 0, 0, 1), vol = cl(p0.vol ?? 1, 0, 1), f1 = 230 + rpm * 820 + boost * 380;
    st(turb.o1.frequency, f1, tc); st(turb.o2.frequency, f1 * 1.498, tc);
    st(turb.f.frequency, cl(f1 * 1.9, 300, sr * .44), tc);
    st(turb.g.gain, vol * (.02 + boost * .14) * (.25 + .75 * rpm), tc);
  } else st(turb.g.gain, 0, tc);
}

function initAmbience() {
  const mkN = (ab, tp, fr, q, pv) => {
    const s = ctx.createBufferSource(); s.buffer = ab; s.loop = true;
    const f = flt(tp, fr, q), g = gn(0), p = pv !== undefined ? panN(pv) : null;
    s.connect(f); f.connect(g); if (p) { g.connect(p); p.connect(ambBus); } else g.connect(ambBus);
    s.start(); return { f, g };
  };
  const mkO = (tp, f0, ft, ff, fq) => {
    const o = oscN(tp, f0), f = flt(ft, ff, fq), g = gn(0);
    o.connect(f); f.connect(g); g.connect(ambBus); o.start(); return { o, f, g };
  };
  const wL = mkN(bufs._n0, 'bandpass', 420, .75, -.78), wR = mkN(bufs._n1, 'bandpass', 510, .75, .78);
  const rd = mkN(bufs._n0, 'lowpass', 220, .9), htN = mkN(bufs._n0, 'bandpass', 2350, 1.5);
  const slN = mkN(bufs._n1, 'bandpass', 1200, 3.2), swN = mkN(bufs._n1, 'bandpass', 1500, 2);

  // Short metallic feedback comb/delay pair for tunnel reflections
  const tI = gn(0), tO = gn(.65); sfxBus.connect(tI); engBus.connect(tI);
  for (const [dt, fbG, lpF, pv] of [[.017, .46, 3200, -.35], [.029, .41, 2500, .35]]) {
    const d = ctx.createDelay(.1), fb = gn(fbG), lp = flt('lowpass', lpF), p = panN(pv); d.delayTime.value = dt;
    tI.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d);
    if (p) { lp.connect(p); p.connect(tO); } else lp.connect(tO);
  }
  tO.connect(ambBus);

  const tw = mkO('sawtooth', 120, 'bandpass', 300, 2.2), tw2 = oscN('sine', 240); tw2.connect(tw.f); tw2.start();
  const swO = mkO('sawtooth', 260, 'bandpass', 950, 1.8), mg = mkO('sawtooth', 58, 'lowpass', 340, .9);
  const mg2 = oscN('sine', 116); mg2.connect(mg.f); mg2.start();
  const htO = mkO('sine', 760, 'bandpass', 900, 2), slO = mkO('triangle', 840, 'bandpass', 1200, 2.4);
  amb = { wL, wR, rd, tI, tO, tw, tw2, swO, swN, mg, htN, htO, slN, slO };
}

export function ambience(o) {
  if (!ready || !ctx) return;
  if (!amb) initAmbience();
  const [w, rd, tn, tw, sw, mg, ht, sl] = ['wind', 'road', 'tunnel', 'tow', 'saw', 'magnet', 'hot', 'slide'].map(k => cl((o && o[k]) || 0, 0, 1));
  const twF = 115 + tw * 420 + tw * tw * 240;
  st(amb.wL.f.frequency, 260 + w * 700); st(amb.wR.f.frequency, 320 + w * 780); st(amb.wL.g.gain, w * .2); st(amb.wR.g.gain, w * .2);
  st(amb.rd.f.frequency, 140 + rd * 280); st(amb.rd.g.gain, rd * .22); st(amb.tI.gain, tn * .45); st(amb.tO.gain, .65);
  st(amb.tw.o.frequency, twF); st(amb.tw2.frequency, twF * 2); st(amb.tw.f.frequency, twF * 1.5); st(amb.tw.g.gain, tw > .005 ? .03 + tw * .13 : 0);
  st(amb.swO.o.frequency, 250 + sw * 140); st(amb.swN.f.frequency, 1400 + sw * 650); st(amb.swO.g.gain, sw * .08); st(amb.swN.g.gain, sw * .12);
  st(amb.mg.g.gain, mg * .16); st(amb.htN.g.gain, ht * .15); st(amb.htO.g.gain, ht * .04);
  st(amb.slN.f.frequency, 950 + sl * 850); st(amb.slO.o.frequency, 820 + sl * 320); st(amb.slN.g.gain, sl * .16); st(amb.slO.g.gain, sl * .05);
}

export function music(level) {
  const lv = level === 2 ? 2 : level === 1 ? 1 : 0;
  if (lv === musLv && lv !== 0) return;
  const prev = musLv; musLv = lv; if (!ctx || !musBus) return;
  if (lv === 0) st(musBus.gain, 0, .04);
  else { if (prev === 0) { nextT = ctx.currentTime + .03; musSt = 0; } st(musBus.gain, lv === 2 ? .27 : .22, .05); }
}

const ROOTS = [73.42, 73.42, 58.27, 65.41, 73.42, 87.31, 49, 55];
const STABS = [[293.66, 349.23, 440], [233.08, 293.66, 349.23], [261.63, 329.63, 392], [220, 261.63, 329.63]];

export function musicTick() {
  if (!ready || !ctx || !musLv || ctx.state !== 'running') return;
  const now = ctx.currentTime; if (nextT < now - .1) nextT = now + .02;
  const sd = 60 / (musLv === 2 ? 146 : 138) / 4;
  const drum = (k, t, v) => { const ab = bufs[k]; if (!ab) return; const s = ctx.createBufferSource(), g = gn(v); s.buffer = ab; s.connect(g); g.connect(musBus); s.start(t); };
  const tone = (fqs, t, d, f0, f1, q, pk, atk) => {
    const f = flt('lowpass', f0, q), g = gn(.001);
    sv(f.frequency, f0, t); er(f.frequency, f1, t + d); sv(g.gain, .001, t); lr(g.gain, pk, t + atk); er(g.gain, .001, t + d);
    f.connect(g); g.connect(musBus);
    for (const fq of fqs) { const o = oscN('sawtooth', fq); o.connect(f); o.start(t); o.stop(t + d + .01); }
  };
  while (nextT < now + .25) {
    const s = musSt, bar = s >> 4, step = s & 15, t = nextT, isB = bar >= 4, fill = bar === 7 && step >= 12;
    if ((step & 3) === 0 || (bar === 3 && step === 14) || (isB && step === 10) || (fill && (step & 1) === 0)) drum('_kick', t, .78);
    if (step === 4 || step === 12 || (fill && step === 15)) drum('_clap', t, .56);
    if ((step & 1) === 0 || musLv === 2 || isB) {
      if (step === 2 || step === 6 || step === 10 || step === 14) drum('_oh', t, musLv === 2 ? .28 : .22);
      else if ((step & 1) === 1 || isB) drum('_ch', t, .24);
    }
    const r = ROOTS[bar], oct = (step === 2 || step === 6 || step === 11 || step === 14 || (isB && step === 8)) ? 2 : 1;
    const br = (musLv === 2 ? 980 : 720) + (isB ? 240 : 0) + ((step & 3) === 0 ? 180 : 0);
    if (!fill || (step & 1) === 0) tone([r * oct], t, sd * .88, br, 160, 3.2, .42, .004);
    if ((bar === 0 && step === 0) || (bar === 2 && step === 10) || (bar === 4 && step === 0) || (bar === 6 && step === 10)) tone(STABS[bar >> 1], t, .44, 1650, 260, 1.8, .16, .012);
    nextT += sd; musSt = (musSt + 1) & 127;
  }
}

export function quiet() {
  if (!ctx) return;
  if (engSlots) for (const sl of engSlots) st(sl.g.gain, 0, .03);
  if (turb) st(turb.g.gain, 0, .03);
  if (amb) {
    for (const n of [amb.wL, amb.wR, amb.rd, amb.tw, amb.swO, amb.swN, amb.mg, amb.htN, amb.htO, amb.slN, amb.slO]) st(n.g.gain, 0, .03);
    st(amb.tI.gain, 0, .03); st(amb.tO.gain, 0, .03);
  }
  musLv = 0;
  if (musBus) st(musBus.gain, 0, .03);
}
