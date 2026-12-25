import { rng, TAU } from './core.js';

// Palette constants (Midnight Docks cel-shaded palette)
const PI = Math.PI;
const NAVY0 = 0x141C46, NAVY1 = 0x1D2A63, NAVY2 = 0x2A3B80;
const STEEL0 = 0x3B4A86, STEEL1 = 0x56689F;
const ICE = 0xECFAFF, INK = 0x060818, CYAN = 0x2AEAFA, PINK = 0xFF286E, LIME = 0xCEFF40;
const RUST = 0xB5532E, AMBER = 0xF2A72E;
const CCOLS = [0xE2375B, 0x19B7C4, AMBER, 0x7B4BE0, 0x2F6BE8, 0xE9EEF7, 0x8FD43A];

const pick = (r, a) => a[(r() * a.length) | 0];
const rand = (r, a, b) => a + r() * (b - a);

export const COUNT = {};

// 1. Shipping container (2.44 x 2.6 x L along Z, base at y 0) [<= 60]
export function container(k, c = 0xE2375B, L = 12, o = {}) {
  // Dark corner-post frame + corrugated shell + door bars + ice logo plate
  k.box(2.44, 2.6, L, NAVY0, { p: [0, 1.3, 0] });
  k.box(2.45, 2.48, L - 0.28, c, { k: 1, p: [0, 1.3, 0] });
  if (o.lite) return;
  const zf = L / 2 + 0.03;
  k.box(0.08, 2.26, 0.06, STEEL1, { p: [-0.36, 1.3, zf] });
  k.box(0.08, 2.26, 0.06, STEEL1, { p: [0.36, 1.3, zf] });
  k.box(0.44, 0.32, 0.05, ICE, { e: 0.25, p: [0.76, 1.98, zf - 0.01] });
}

// 2. Irregular container stack centred at origin [<= 40 per container]
export function containerStack(k, r = rng(1), nx = 3, ny = 3, nz = 2) {
  const dx = 2.74, dz = 12.4, dy = 2.6;
  const ox = ((nx - 1) * dx) / 2, oz = ((nz - 1) * dz) / 2;
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const ch = 1 + ((r() * ny) | 0);
      for (let iy = 0; iy < ch; iy++) {
        const col = pick(r, CCOLS);
        const outer = ix === 0 || ix === nx - 1 || iz === 0 || iz === nz - 1 || iy === ch - 1;
        const yaw = (iy === ch - 1 && r() < 0.35) ? (r() - 0.5) * 0.14 : (r() < 0.15 ? (r() - 0.5) * 0.05 : 0);
        k.push([ix * dx - ox, iy * dy, iz * dz - oz], [0, yaw, 0]);
        if (outer) {
          k.box(2.44, 2.6, 12, NAVY0, { p: [0, 1.3, 0] });
          k.box(2.45, 2.48, 11.72, col, { k: 1, p: [0, 1.3, 0] });
          if (r() < 0.6) k.box(0.55, 0.36, 0.06, ICE, { e: 0.25, p: [0.7, 1.95, 6.02] });
        } else {
          k.box(2.44, 2.6, 12, col, { k: 1, p: [0, 1.3, 0] });
        }
        k.pop();
      }
    }
  }
}

// 3. Giant ship-to-shore gantry crane (~58m tall, 26m Z x 18m X legs, 90m X boom) [<= 420]
export function gantryCrane(k, r = rng(1), o = {}) {
  const bandCol = pick(r, [PINK, CYAN, AMBER, LIME]);
  const contCol = pick(r, CCOLS);
  const tx = rand(r, 20, 44);
  const sy = rand(r, 12, 24);
  // Four portal legs (18m apart in X, 26m in Z) + sills + portal crossbeams
  for (const sx of [-9, 9]) {
    k.box(1.5, 1.8, 26, STEEL0, { p: [sx, 14, 0] });
    for (const sz of [-13, 13]) k.box(1.9, 38, 1.9, NAVY2, { p: [sx, 19, sz] });
  }
  for (const sz of [-13, 13]) {
    k.box(22, 1.6, 2.3, STEEL0, { p: [0, 0.8, sz] });
    k.box(23, 2.2, 1.8, NAVY2, { p: [0, 36, sz] });
  }
  // A-frame top up to y 58 + apex crossbeam
  for (const sz of [-12.6, 12.6]) {
    k.rod([-9, 37, sz], [0, 58, sz], 0.8, NAVY2, { sq: 1 });
    k.rod([9, 37, sz], [0, 58, sz], 0.8, NAVY2, { sq: 1 });
  }
  k.box(1.8, 1.8, 27, STEEL0, { p: [0, 58, 0] });
  // 90m horizontal truss boom along X (-26 .. +64)
  for (const sz of [-6.5, 6.5]) k.box(90, 3.8, 1.1, STEEL1, { k: 4, p: [19, 38, sz] });
  k.box(90, 0.9, 12.6, NAVY1, { k: 4, p: [19, 35.8, 0] });
  // Forestay & backstay tie rods
  for (const sz of [-6.5, 6.5]) {
    k.rod([0, 58, sz], [56, 40, sz], 0.28, STEEL1, { sq: 1 });
    k.rod([0, 58, sz], [-23, 40, sz], 0.28, STEEL1, { sq: 1 });
  }
  // Machine house with lit windows and bold painted band
  k.box(14, 6.4, 11, NAVY2, { p: [-15, 42.6, 0] });
  k.box(14.2, 1.9, 11.2, CYAN, { k: 2, e: 0.8, p: [-15, 43.4, 0] });
  k.wedge(5.6, 6.6, 11.3, 0.78, 1, 0, bandCol, { p: [-13, 42.6, 0] });
  // Trolley, hoist cables, spreader and container
  k.box(5.4, 1.4, 13.4, STEEL0, { p: [tx, 35.1, 0] });
  for (const sz of [-4.5, 4.5]) k.rod([tx, sy + 0.4, sz], [tx, 34.8, sz], 0.14, ICE, { sq: 1 });
  k.box(2.9, 0.9, 12.6, AMBER, { k: 3, p: [tx, sy, 0] });
  k.box(2.44, 2.6, 12, contCol, { k: 1, p: [tx, sy - 1.85, 0] });
  // Red blinking lamps (apex + boom tip) and walkway light strip
  k.box(0.8, 0.9, 0.8, PINK, { k: 5, e: 0.95, p: [0, 59.4, -12.6] });
  k.box(0.8, 0.9, 0.8, PINK, { k: 5, e: 0.95, p: [0, 59.4, 12.6] });
  k.box(0.8, 0.9, 0.8, PINK, { k: 5, e: 0.95, p: [63.5, 40.4, 0] });
  k.box(80, 0.32, 0.32, ICE, { e: 0.85, p: [18, 36.2, 7.3] });
}

// 4. Slim 48m tower jib crane with 45m slewing jib [<= 260]
export function jibCrane(k, r = rng(1)) {
  const yaw = r() * TAU;
  const jz = -rand(r, 8, 29);
  const hl = rand(r, 10, 24);
  // Base plinth, hazard collar, 46m slim truss mast, turntable
  k.box(4.6, 1.4, 4.6, STEEL0, { p: [0, 0.7, 0] });
  k.box(3.3, 2.2, 3.3, AMBER, { k: 3, p: [0, 2.3, 0] });
  k.box(2.2, 46, 2.2, STEEL1, { k: 4, p: [0, 25, 0] });
  k.box(2.6, 0.9, 2.6, NAVY2, { p: [0, 48.2, 0] });
  // Slewing upper assembly (33m jib + 12m counter-jib = 45m)
  k.push([0, 48.6, 0], [0, yaw, 0]);
  k.rod([0, 0.4, -1.2], [0, 6.6, 0], 0.35, AMBER, { sq: 1 });
  k.rod([0, 0.4, 1.2], [0, 6.6, 0], 0.35, AMBER, { sq: 1 });
  k.box(1.5, 1.8, 33, AMBER, { k: 4, p: [0, 1.0, -16] });
  k.box(1.6, 1.5, 12, NAVY2, { k: 4, p: [0, 0.8, 6] });
  k.box(2.4, 2.5, 3.2, STEEL0, { p: [0, 0.2, 10.2] });
  k.box(2.5, 0.7, 3.3, AMBER, { k: 3, p: [0, -0.6, 10.2] });
  k.rod([0, 1.8, -26], [0, 6.6, 0], 0.14, STEEL1, { sq: 1 });
  k.rod([0, 1.5, 11], [0, 6.6, 0], 0.14, STEEL1, { sq: 1 });
  // Operator cab with lit window
  k.box(1.8, 2.3, 2.2, NAVY2, { p: [1.9, -1.4, -1.6] });
  k.box(1.9, 1.3, 1.6, CYAN, { e: 0.85, p: [1.9, -1.2, -1.9] });
  // Trolley, hoist cable, hook, work light, apex beacon
  k.box(1.6, 0.7, 1.8, STEEL0, { p: [0, -0.1, jz] });
  k.rod([0, -hl, jz], [0, -0.3, jz], 0.1, ICE, { sq: 1 });
  k.box(0.85, 1.1, 0.85, AMBER, { k: 3, p: [0, -hl, jz] });
  k.box(0.6, 0.6, 0.6, PINK, { k: 5, e: 0.95, p: [0, 7.0, 0] });
  k.box(0.7, 0.3, 1.2, ICE, { e: 0.9, p: [0, 0, -18] });
  k.pop();
}

// 5. Road-spanning straddle frame [<= 300]
export function straddle(k, W = 18, H = 18, r = rng(1)) {
  const neon = r() < 0.5 ? CYAN : PINK;
  const hx = W / 2;
  const cabX = (r() - 0.5) * Math.max(0, W - 8);
  for (const sx of [-hx, hx]) {
    k.box(2.0, H + 14, 2.0, STEEL1, { k: 4, p: [sx, (H - 14) / 2, 0] });
    k.box(2.3, 2.4, 2.3, AMBER, { k: 3, p: [sx, 1.2, 0] });
    k.box(2.6, 1.0, 2.6, NAVY1, { p: [sx, -0.52, 0] });
    k.box(0.7, 0.8, 0.7, PINK, { k: 5, e: 0.95, p: [sx, H + 3.3, 0] });
  }
  // Top beam and knee braces kept strictly above y = H - 3
  k.box(W + 4.4, 2.2, 2.4, NAVY2, { p: [0, H, 0] });
  k.box(W + 4.0, 1.8, 2.0, STEEL1, { k: 4, p: [0, H + 2.0, 0] });
  k.box(W, 0.36, 2.5, neon, { e: 0.85, p: [0, H, 0] });
  k.rod([-hx + 2.4, H - 0.6, 0], [-hx + 0.5, H - 2.4, 0], 0.3, STEEL0, { sq: 1 });
  k.rod([hx - 2.4, H - 0.6, 0], [hx - 0.5, H - 2.4, 0], 0.3, STEEL0, { sq: 1 });
  // Hoist cab atop top beam
  k.box(3.4, 2.0, 2.6, NAVY1, { p: [cabX, H + 3.8, 0] });
  k.box(3.5, 0.8, 2.0, CYAN, { e: 0.8, p: [cabX, H + 3.9, 0] });
  // Two hanging floodlights (bottom at H - 2.15, safely >= H - 3)
  for (const lx of [-W * 0.24, W * 0.24]) {
    k.box(1.4, 0.5, 1.0, NAVY0, { p: [lx, H - 1.5, 0] });
    k.box(1.2, 0.35, 0.85, ICE, { e: 0.95, p: [lx, H - 1.9, 0] });
  }
}

// 6. Dock warehouse with saw/arched roof, glowing door and neon tube sign [<= 260]
export function warehouse(k, r = rng(1), w = 26, d = 40, h = 12) {
  const neon = pick(r, [CYAN, PINK, LIME]);
  const doorCol = r() < 0.5 ? CYAN : AMBER;
  const dw = w * 0.36, dh = h * 0.55;
  k.box(w, h, d, NAVY1, { k: 1, p: [0, h / 2, 0] });
  k.box(w + 0.3, 0.8, d + 0.3, NAVY0, { p: [0, 0.4, 0] });
  k.box(w + 0.16, Math.min(1.6, h * 0.17), d + 0.16, CYAN, { k: 2, e: 0.78, p: [0, h * 0.77, 0] });
  // Big glowing front door (+Z)
  k.box(dw + 0.8, dh + 0.4, 0.4, STEEL0, { p: [0, (dh + 0.4) / 2, d / 2 + 0.14] });
  k.box(dw, dh, 0.3, doorCol, { e: 0.75, p: [0, dh / 2, d / 2 + 0.24] });
  k.box(dw + 1.0, 0.55, 0.5, AMBER, { k: 3, p: [0, dh + 0.3, d / 2 + 0.2] });
  // Saw-tooth or arched roof + vents
  const saw = r() < 0.5;
  if (saw) {
    const seg = d / 3, rh = h * 0.26;
    for (let i = -1; i <= 1; i++) k.wedge(w + 0.4, rh, seg, 1, 0.08, -seg * 0.45, NAVY2, { p: [0, h + rh / 2, i * seg] });
  } else {
    k.wedge(w + 0.4, h * 0.22, d + 0.4, 0.62, 1, 0, NAVY2, { p: [0, h + h * 0.11, 0] });
    k.box(w * 0.6, h * 0.1, d + 0.4, STEEL0, { p: [0, h + h * 0.26, 0] });
  }
  for (const vz of [-d * 0.22, d * 0.22]) k.box(2.2, 1.1, 2.2, STEEL0, { p: [w * 0.22, h + h * 0.28, vz] });
  // Abstract neon tube sign outline on +Z wall (hook, gear or arrow; no letters)
  const kind = (r() * 3) | 0;
  const sc = Math.min(w * 0.12, h * 0.16);
  k.push([w * 0.32, h * 0.48, d / 2 + 0.3], [0, 0, 0], sc);
  if (kind === 0) { // Arrow
    k.rod([0, -1.2, 0], [0, 1.2, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([-0.9, 0.2, 0], [0, 1.2, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([0.9, 0.2, 0], [0, 1.2, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([-0.5, -1.2, 0], [0.5, -1.2, 0], 0.11, neon, { sq: 1, e: 0.95 });
  } else if (kind === 1) { // Hook
    k.rod([0, 0.1, 0], [0, 1.3, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([-0.45, 1.3, 0], [0.45, 1.3, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([0, 0.1, 0], [-0.65, -0.5, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([-0.65, -0.5, 0], [0, -1.2, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([0, -1.2, 0], [0.75, -0.55, 0], 0.11, neon, { sq: 1, e: 0.95 });
    k.rod([0.75, -0.55, 0], [0.55, 0.1, 0], 0.11, neon, { sq: 1, e: 0.95 });
  } else { // Gear
    const pts = [];
    for (let i = 0; i < 6; i++) pts.push([Math.cos(i * TAU / 6) * 1.15, Math.sin(i * TAU / 6) * 1.15, 0]);
    for (let i = 0; i < 6; i++) k.rod(pts[i], pts[(i + 1) % 6], 0.1, neon, { sq: 1, e: 0.95 });
    k.rod([-0.6, 0, 0], [0.6, 0, 0], 0.09, neon, { sq: 1, e: 0.95 });
  }
  k.pop();
}

// 7. Port control tower or silo cluster with lit crown and antenna lamp [<= 200]
export function tower(k, r = rng(1), h = 28) {
  const accent = r() < 0.5 ? CYAN : LIME;
  if (r() < 0.5) { // Control tower
    k.box(7.2, h * 0.16, 7.2, NAVY0, { p: [0, h * 0.08, 0] });
    k.wedge(5.4, h * 0.62, 5.4, 0.72, 0.72, 0, NAVY1, { p: [0, h * 0.47, 0] });
    k.box(0.5, h * 0.56, 4.9, accent, { e: 0.85, p: [0, h * 0.46, 0] });
    k.wedge(4.2, h * 0.12, 4.2, 2.2, 2.2, 0, NAVY2, { p: [0, h * 0.84, 0] });
    k.box(9.4, h * 0.1, 9.4, accent, { k: 2, e: 0.9, p: [0, h * 0.94, 0] });
    k.box(9.8, 0.7, 9.8, STEEL0, { p: [0, h + 0.2, 0] });
    k.box(0.5, 4.2, 0.5, STEEL1, { p: [0, h + 2.5, 0] });
    k.box(2.8, 0.35, 0.35, STEEL1, { p: [0, h + 3.4, 0] });
    k.box(0.6, 0.7, 0.6, PINK, { k: 5, e: 0.95, p: [0, h + 4.9, 0] });
  } else { // Silo cluster
    const sh = h * 0.82;
    k.box(10.8, 1.4, 10.8, NAVY0, { p: [0, 0.7, 0] });
    for (const sx of [-2.6, 2.6]) for (const sz of [-2.6, 2.6]) k.cyl(2.2, 2.2, sh, 6, STEEL0, { p: [sx, sh / 2 + 1.2, sz] });
    k.box(9.4, 1.2, 9.4, NAVY2, { p: [0, sh + 1.4, 0] });
    k.box(9.6, 0.55, 9.6, accent, { e: 0.88, p: [0, sh + 1.8, 0] });
    k.box(4.4, 2.0, 3.2, STEEL1, { p: [0, sh + 2.9, 0] });
    k.box(0.45, 3.4, 0.45, STEEL1, { p: [0, sh + 5.4, 0] });
    k.box(0.6, 0.7, 0.6, PINK, { k: 5, e: 0.95, p: [0, sh + 7.3, 0] });
  }
}

// 8. Moored freighter along Z at waterline y 0 [<= 520]
export function ship(k, r = rng(1), L = 120) {
  const s = L / 120, W = 19.2 * s;
  const lowCol = r() < 0.5 ? RUST : 0xE2375B;
  const funCol = pick(r, [PINK, CYAN, AMBER]);
  // Lower hull band straddling y 0 + tapered bow (centered in Z)
  k.box(W, 6.2 * s, L * 0.72, lowCol, { p: [0, -0.4 * s, L * 0.14] });
  k.wedge(W, L * 0.28, 6.2 * s, 0.12, 0.78, 0.8 * s, lowCol, { r: [-PI / 2, 0, 0], p: [0, -0.4 * s, -L * 0.36] });
  // Upper hull + stepped bow + cargo deck
  k.box(W * 1.04, 6.6 * s, L * 0.72, NAVY1, { p: [0, 5.9 * s, L * 0.14] });
  k.wedge(W * 1.04, L * 0.28, 6.6 * s, 0.12, 0.78, 0.9 * s, NAVY1, { r: [-PI / 2, 0, 0], p: [0, 5.9 * s, -L * 0.36] });
  k.wedge(W * 0.92, L * 0.18, 2.8 * s, 0.14, 0.85, 0.3 * s, NAVY2, { r: [-PI / 2, 0, 0], p: [0, 10.6 * s, -L * 0.39] });
  k.box(W * 0.94, 0.6 * s, L * 0.68, STEEL0, { p: [0, 9.4 * s, L * 0.14] });
  // Aft bridge superstructure with k:2 windows and lit bridge strip
  const bz = L * 0.38;
  k.box(W * 0.88, 5.0 * s, 14 * s, ICE, { p: [0, 12.1 * s, bz] });
  k.box(W * 0.78, 4.4 * s, 11 * s, STEEL1, { p: [0, 16.8 * s, bz + s] });
  k.box(W * 0.9, 1.8 * s, 11.2 * s, CYAN, { k: 2, e: 0.8, p: [0, 12.5 * s, bz] });
  k.box(W * 0.8, 1.6 * s, 11.2 * s, CYAN, { k: 2, e: 0.8, p: [0, 17.0 * s, bz + s] });
  k.box(W * 1.12, 2.4 * s, 4.6 * s, NAVY2, { p: [0, 20.2 * s, bz - 1.4 * s] });
  k.box(W * 1.14, 0.85 * s, 4.8 * s, CYAN, { e: 0.9, p: [0, 20.4 * s, bz - 1.4 * s] });
  // Funnel with stripes
  const fz = L * 0.45;
  k.wedge(4.8 * s, 7.6 * s, 7.0 * s, 0.75, 0.78, 0, NAVY2, { p: [0, 18.4 * s, fz] });
  k.box(4.7 * s, 1.4 * s, 6.7 * s, funCol, { p: [0, 19.2 * s, fz] });
  k.box(4.3 * s, 1.0 * s, 6.2 * s, ICE, { p: [0, 20.6 * s, fz] });
  k.box(3.9 * s, 1.1 * s, 5.8 * s, INK, { p: [0, 22.3 * s, fz] });
  // Deck containers (up to 16 chunky blocks)
  for (let i = 0; i < 4; i++) {
    const cz = (-0.19 + i * 0.13) * L;
    for (let j = -1; j <= 1; j++) {
      if (i === 0 && j !== 0) continue;
      const tiers = 1 + ((r() * 2) | 0);
      for (let t = 0; t < tiers; t++) {
        if (i > 2 && t > 0) continue;
        k.box(2.8 * s, 2.6 * s, 12.2 * s, pick(r, CCOLS), { k: 1, p: [j * 3.8 * s, (11.0 + t * 2.6) * s, cz] });
      }
    }
  }
  // Foremast + bridge radar mast with blinking lamps
  k.box(0.7 * s, 12 * s, 0.7 * s, STEEL1, { p: [0, 17.5 * s, -L * 0.4] });
  k.box(4.8 * s, 0.45 * s, 0.45 * s, STEEL1, { p: [0, 21.5 * s, -L * 0.4] });
  k.box(0.8 * s, 0.9 * s, 0.8 * s, PINK, { k: 5, e: 0.95, p: [0, 23.9 * s, -L * 0.4] });
  k.box(0.7 * s, 6.5 * s, 0.7 * s, STEEL1, { p: [0, 24.4 * s, bz - 1.4 * s] });
  k.box(5.4 * s, 0.5 * s, 0.5 * s, STEEL1, { p: [0, 26.2 * s, bz - 1.4 * s] });
  k.box(0.8 * s, 0.9 * s, 0.8 * s, CYAN, { k: 5, e: 0.95, p: [0, 28.0 * s, bz - 1.4 * s] });
}

// 9. Tapered road support pylon (TOP at y 0, goes down to -H) [<= 90]
export function pylon(k, H = 20) {
  const ch = Math.min(2.0, H * 0.25);
  const fh = Math.min(1.2, H * 0.2);
  const colH = Math.max(0.5, H - ch - fh);
  k.box(11.0, ch, 3.8, STEEL0, { p: [0, -ch / 2, 0] });
  k.wedge(4.2, colH, 4.2, 0.72, 0.72, 0, NAVY1, { p: [0, -ch - colH / 2, 0] });
  k.box(5.0, fh, 5.0, NAVY0, { p: [0, -H + fh / 2, 0] });
  const by = Math.max(-H + fh + 0.5, -Math.min(5.6, H * 0.45));
  k.rod([-1.3, by, 0], [-4.5, -ch + 0.2, 0], 0.35, STEEL1, { sq: 1 });
  k.rod([1.3, by, 0], [4.5, -ch + 0.2, 0], 0.35, STEEL1, { sq: 1 });
  k.box(3.6, 0.45, 3.6, CYAN, { e: 0.9, p: [0, -ch - 1.0, 0] });
}

// 10. Suspension bridge tower around road of width W (-30 .. H) [<= 220]
export function suspTower(k, H = 60, W = 20) {
  const hx = W / 2;
  const y1 = Math.max(17.5, H * 0.42);
  const y2 = Math.max(y1 + 4, H - 2.4);
  for (const sx of [-hx, hx]) {
    k.box(3.8, 30, 4.6, NAVY0, { p: [sx, -15, 0] });
    k.wedge(3.4, H, 4.0, 0.7, 0.75, 0, NAVY2, { p: [sx, H / 2, 0] });
    const lc = sx < 0 ? CYAN : PINK;
    k.rod([sx, 1, 2.05], [sx, H - 1, 1.55], 0.22, lc, { sq: 1, e: 0.9 });
    k.rod([sx, 1, -2.05], [sx, H - 1, -1.55], 0.22, lc, { sq: 1, e: 0.9 });
    k.box(3.0, 1.4, 3.6, STEEL1, { p: [sx, H + 0.7, 0] });
    k.box(0.85, 1.1, 0.85, PINK, { k: 5, e: 0.95, p: [sx, H + 1.9, 0] });
  }
  k.box(W, 2.4, 2.6, STEEL0, { p: [0, y1, 0] });
  k.box(W - 2, 1.0, 2.8, NAVY1, { k: 4, p: [0, y1 + 1.5, 0] });
  k.box(W, 2.6, 2.6, STEEL0, { p: [0, y2, 0] });
  k.rod([-hx + 1.2, y1 + 1, 0], [hx - 1.2, y2 - 1, 0], 0.35, STEEL1, { sq: 1 });
  k.rod([hx - 1.2, y1 + 1, 0], [-hx + 1.2, y2 - 1, 0], 0.35, STEEL1, { sq: 1 });
}

// 11. Giant 9m drum winch [<= 420]
export function winch(k) {
  k.box(9.0, 1.0, 6.4, AMBER, { k: 3, p: [0, 0.5, 0] });
  k.wedge(0.9, 3.2, 4.4, 0.65, 0.65, 0, STEEL0, { p: [-2.8, 2.6, 0] });
  k.wedge(0.9, 3.2, 4.4, 0.65, 0.65, 0, STEEL0, { p: [2.2, 2.6, 0] });
  // Drum core, flanges, and 4 chain coils along X
  k.cyl(1.55, 1.55, 4.4, 8, NAVY2, { r: [0, 0, PI / 2], p: [-0.3, 3.5, 0] });
  k.cyl(2.25, 2.25, 0.36, 8, STEEL1, { r: [0, 0, PI / 2], p: [-2.3, 3.5, 0] });
  k.cyl(2.25, 2.25, 0.36, 8, STEEL1, { r: [0, 0, PI / 2], p: [1.7, 3.5, 0] });
  for (let i = 0; i < 4; i++) {
    k.cyl(1.86, 1.86, 0.55, 8, i % 2 ? RUST : STEEL1, { r: [0, 0, PI / 2], p: [-1.5 + i * 0.8, 3.5, 0] });
  }
  // Spoked wheel at x = -3.6
  k.tor(2.1, 0.22, AMBER, { r: [0, PI / 2, 0], p: [-3.6, 3.5, 0] }, 4, 8);
  for (let i = 0; i < 3; i++) {
    const a = (i * PI) / 3, dy = Math.sin(a) * 2.0, dz = Math.cos(a) * 2.0;
    k.rod([-3.6, 3.5 - dy, -dz], [-3.6, 3.5 + dy, dz], 0.14, STEEL0, { sq: 1 });
  }
  // Motor block and glowing gauge
  k.box(2.2, 2.4, 3.0, NAVY2, { p: [3.2, 2.2, 0] });
  k.box(1.2, 1.5, 2.2, STEEL0, { p: [3.9, 2.4, 0] });
  k.box(1.0, 1.0, 0.45, NAVY0, { p: [3.2, 3.0, 1.75] });
  k.box(0.75, 0.75, 0.2, LIME, { e: 0.9, p: [3.2, 3.0, 1.92] });
}

// 12. Floating light buoy [<= 70]
export function buoy(k) {
  k.cyl(1.45, 1.15, 1.3, 6, 0xE2375B, { p: [0, 0.1, 0] });
  k.box(0.95, 2.4, 0.95, STEEL1, { k: 4, p: [0, 1.9, 0] });
  k.box(0.75, 0.35, 0.75, NAVY0, { p: [0, 3.25, 0] });
  k.box(0.55, 0.65, 0.55, CYAN, { k: 5, e: 0.95, p: [0, 3.7, 0] });
}

// 13. Concrete dock platform (w x d, TOP at y 0, 12m thick) [<= 220]
export function quay(k, r = rng(1), w = 40, d = 24) {
  k.box(w, 12, d, NAVY1, { p: [0, -6, 0] });
  k.box(w + 0.3, 3.4, d + 0.3, NAVY0, { p: [0, -10.3, 0] });
  for (const sz of [-1, 1]) {
    k.box(w, 0.7, 0.7, AMBER, { k: 3, p: [0, -0.35, sz * (d / 2 - 0.32)] });
    k.box(w - 1, 0.28, 0.28, CYAN, { e: 0.85, p: [0, -0.95, sz * (d / 2 + 0.08)] });
  }
  // Bollards on top edge
  for (const bx of [-w * 0.3, w * 0.3]) k.box(0.48, 0.75, 0.48, STEEL1, { p: [bx, 0.37, d / 2 - 1.1] });
  // Fender tyres on +Z water face
  for (let i = -1; i <= 1; i++) k.cyl(0.8, 0.8, 0.5, 5, INK, { r: [PI / 2, 0, 0], p: [i * w * 0.28, -2.2, d / 2 + 0.28] });
  // Quay ladder on +Z face
  const lx = (r() < 0.5 ? 1 : -1) * w * 0.14;
  k.rod([lx - 0.35, -9, d / 2 + 0.22], [lx - 0.35, 0.5, d / 2 + 0.22], 0.07, AMBER, { sq: 1 });
  k.rod([lx + 0.35, -9, d / 2 + 0.22], [lx + 0.35, 0.5, d / 2 + 0.22], 0.07, AMBER, { sq: 1 });
  for (let i = 0; i < 3; i++) k.rod([lx - 0.35, -7.5 + i * 3, d / 2 + 0.22], [lx + 0.35, -7.5 + i * 3, d / 2 + 0.22], 0.06, AMBER, { sq: 1 });
}

// 14. Roadside neon billboard facing +Z [<= 80]
export function billboard(k, r = rng(1), w = 8, h = 4.5) {
  const neon = pick(r, [CYAN, PINK, LIME]);
  const py = h * 0.95;
  k.box(0.45, py, 0.45, STEEL0, { p: [-w * 0.32, py / 2, -0.05] });
  k.box(0.45, py, 0.45, STEEL0, { p: [w * 0.32, py / 2, -0.05] });
  k.box(w, h, 0.22, neon, { e: 0.9, p: [0, py, -0.02] });
  k.box(w - 0.36, h - 0.36, 0.26, NAVY0, { p: [0, py, 0.02] });
  // Abstract glowing pictogram: chain link, tusked skull, saw blade or arrow
  const pic = (r() * 4) | 0;
  const sc = Math.min(w, h) * 0.28;
  k.push([0, py, 0.22], [0, 0, 0], sc);
  if (pic === 0) { // Chain link
    k.tor(0.8, 0.22, neon, { e: 0.95, s: [1.5, 0.8, 1] }, 3, 5);
  } else if (pic === 1) { // Tusked skull
    k.wedge(0.95, 1.0, 0.16, 1.35, 1, 0, ICE, { e: 0.9, p: [0, 0.2, 0] });
    k.tor(0.82, 0.18, neon, { e: 0.95, r: [0, 0, PI], p: [0, 0.15, 0.02] }, 3, 3, PI);
  } else if (pic === 2) { // Saw blade
    k.box(1.7, 1.7, 0.16, neon, { e: 0.95 });
    k.box(1.7, 1.7, 0.16, neon, { e: 0.95, r: [0, 0, PI / 4] });
  } else { // Arrow
    k.box(1.6, 0.42, 0.16, neon, { e: 0.95, p: [-0.35, 0, 0] });
    k.wedge(1.15, 1.0, 0.16, 0.08, 1, 0, neon, { e: 0.95, r: [0, 0, -PI / 2], p: [0.65, 0, 0] });
  }
  k.pop();
}

// 15. Race winch ring centred at origin, facing Z, outer radius 3.2 [<= 700]
export function ring(k) {
  k.tor(2.84, 0.36, CYAN, { e: 0.8 }, 7, 22);
  k.tor(2.46, 0.14, NAVY0, {}, 5, 20);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * (TAU / 4);
    k.box(0.55, 0.95, 0.92, STEEL0, { p: [Math.cos(a) * 2.84, Math.sin(a) * 2.84, 0], r: [0, 0, a - PI / 2] });
  }
  k.box(1.5, 0.36, 0.86, STEEL1, { p: [0, 3.05, 0] });
  k.box(1.2, 0.72, 1.0, NAVY2, { p: [0, 3.35, 0] });
  k.box(0.7, 0.38, 1.08, PINK, { e: 0.75, p: [0, 3.45, 0] });
}

// 16. Start and finish gantry over road of width W (free space below y 11) [<= 420]
export function startGate(k, W = 20) {
  const tx = W / 2 + 1.5;
  for (const sx of [-tx, tx]) {
    k.box(2.4, 16, 2.8, STEEL1, { k: 4, p: [sx, 8, 0] });
    k.box(2.9, 1.4, 3.4, NAVY0, { p: [sx, 0.7, 0] });
    // Orc-tusk ornaments made of wedges
    const sg = sx < 0 ? 1 : -1;
    k.wedge(1.1, 2.4, 1.1, 0.65, 0.65, 0, ICE, { p: [sx + sg * 0.3, 16.8, 0], r: [0, 0, -sg * 0.25] });
    k.wedge(0.72, 2.2, 0.72, 0.14, 0.14, 0, ICE, { p: [sx + sg * 1.1, 18.8, 0], r: [0, 0, -sg * 0.55] });
  }
  // Wide beam at y 13 + upper truss rail
  k.box(W + 5.2, 2.4, 2.6, NAVY2, { p: [0, 13, 0] });
  k.box(W + 4.8, 1.2, 2.2, STEEL1, { k: 4, p: [0, 14.8, 0] });
  // Checker blocks (ice and ink boxes) along beam
  const cw = Math.min(2.0, (W - 2) / 8);
  for (let i = 0; i < 8; i++) {
    k.box(cw, 1.1, 0.32, i % 2 ? INK : ICE, { p: [(i - 3.5) * cw, 13.4, 1.38] });
  }
  // Row of five separate start lamps (glow .15, bottom >= 11.45)
  k.box(7.8, 1.1, 0.4, NAVY0, { p: [0, 12.0, 1.38] });
  for (let i = 0; i < 5; i++) {
    k.box(0.85, 0.85, 0.3, PINK, { e: 0.15, p: [(i - 2) * 1.5, 12.0, 1.56] });
  }
  // Four hanging/flying pennants along top (above y 15)
  for (let i = 0; i < 4; i++) {
    const px = (i - 1.5) * (W * 0.22);
    k.wedge(0.8, 1.6, 0.14, 0.08, 1, 0, i % 2 ? CYAN : PINK, { p: [px, 16.2, 1.0], r: [PI, 0, 0] });
  }
}
