import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Race randomness; the automated checks seed it.
export const R = { f: Math.random };
export const rnd = (a = 1, b) => (b === undefined ? R.f() * a : a + R.f() * (b - a));

export const PAL = { navy: 0x0B1130, ice: 0xECFAFF, cyan: 0x2AEAFA, pink: 0xFF286E, lime: 0xCEFF40, ink: 0x060818 };

// Shared state. Everything more than one module needs lives here.
export const G = {
  mode: 'garage',   // garage | race
  phase: '',        // intro | count | play | done
  t: 0, time: 0, paused: false, reduced: false, low: false,
  bikes: [], player: null, shake: 0, laps: 3,
};

// Weapon: v muzzle speed over the bike's own, dmg, spread (m at 100 m), mag, reload s, gap s between shots
export const GUNS = {
  pistols: { v: 330, dmg: 7, spread: 1.1, mag: 18, reload: 1.25, gap: .11, size: .5, col: 0xffb347 },
  scrap: { v: 260, dmg: 5, spread: 6.5, mag: 7, reload: 1.7, gap: .52, pellets: 7, range: 75, size: .42, col: 0x7dfcff },
  burst: { v: 390, dmg: 8, spread: .9, mag: 18, reload: 1.4, gap: .07, burst: 3, rest: .3, size: .5, col: 0xffe14a },
  minigun: { v: 360, dmg: 4.2, spread: 2, mag: 27, reload: 1.6, gap: .2, spin: .05, size: .4, col: 0xd08bff },
  rail: { v: 720, dmg: 19, spread: .25, mag: 10, reload: 1.8, gap: .46, pierce: true, size: .7, col: 0x6fb4ff },
  cannons: { v: 240, dmg: 17, spread: 1.4, mag: 6, reload: 2, gap: .62, twin: .048, blast: 5, size: .95, col: 0xb6ff3a },
};

// top m/s, acc, turn (lateral m/s), grip, mass, shield; bars for the garage card
export const BIKES = [
  { id: 'redsnap', no: '07', name: 'REDSNAP', top: 128.5, acc: 34, turn: 31, grip: 8.5, mass: 1, shield: 100, gun: 'pistols', col: 0xe8262e, col2: 0xffc23a, bars: [.72, .7, .62] },
  { id: 'mako', no: '12', name: 'MAKO', top: 128.3, acc: 36, turn: 35, grip: 6.4, mass: .95, shield: 95, gun: 'scrap', col: 0x18c9c4, col2: 0xff7a3c, bars: [.64, .95, .55] },
  { id: 'bolt', no: '33', name: 'BOLT', top: 128, acc: 38, turn: 33, grip: 9.5, mass: .92, shield: 92, gun: 'burst', col: 0xffcf1f, col2: 0x232a4d, bars: [.68, .84, .5] },
  { id: 'howler', no: '89', name: 'HOWLER', top: 131, acc: 40, turn: 27.5, grip: 8, mass: 1.08, shield: 104, gun: 'minigun', col: 0x8f3df0, col2: 0x7dffea, bars: [.92, .48, .68] },
  { id: 'needle', no: '05', name: 'NEEDLE', top: 130.7, acc: 35, turn: 31.5, grip: 9.8, mass: .86, shield: 84, gun: 'rail', col: 0x2f6bff, col2: 0xecfaff, bars: [1, .74, .36] },
  { id: 'brutus', no: '66', name: 'BRUTUS', top: 126.5, acc: 32, turn: 28, grip: 9, mass: 1.35, shield: 132, gun: 'cannons', col: 0x9be321, col2: 0x3a4460, bars: [.52, .52, 1] },
];

export const DIFF = [
  { id: 'easy', pace: -3.6, aim: .3, dmg: .32, chase: .55, err: 1.6 },
  { id: 'medium', pace: -.9, aim: .5, dmg: .5, chase: .85, err: 1 },
  { id: 'hard', pace: 1.4, aim: .72, dmg: .68, chase: 1.1, err: .55 },
];

const KEY = 'kitewake1.v1';
export const save = { bike: 0, diff: 0, mute: false, lang: '', seen: 0, best: {} };
export function loadSave() {
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') Object.assign(save, o); } catch (e) { /* storage blocked: defaults */ }
  if (!save.best || typeof save.best !== 'object') save.best = {};
  const ok = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0); save.bike = ok(save.bike, BIKES.length); save.diff = ok(save.diff, 3);
  if (save.lang !== 'tr' && save.lang !== 'en') save.lang = /^tr/i.test(navigator.language || '') ? 'tr' : 'en';
}
export function writeSave() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
export const bkey = (b, d) => BIKES[b].id + '-' + d;
