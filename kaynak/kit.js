import * as THREE from 'three';
import { TAU, V } from './core.js';

// Geometry kit: coloured primitives merged into one buffer.
// Options of every primitive: { p:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz]|n, e:0..1 glow, k:kind }
// Kinds (world shader): 0 plain, 1 corrugated, 2 lit windows, 3 hazard stripes, 4 see-through truss, 5 blinking lamp
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(), _s = V(), _n3 = new THREE.Matrix3(), _a = V(), _b = V();
const cache = {}, geo = (k, f) => cache[k] || (cache[k] = (g => (g.index ? g.toNonIndexed() : g))(f()));
const mul = (s, x, y, z) => { if (s === undefined) return [x, y, z]; const a = Array.isArray(s) ? s : [s, s, s]; return [a[0] * x, a[1] * y, a[2] * z]; };
const NOEDGE = [99, 99, 198, 198];

export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.E = []; this.K = []; this.B = []; this.stack = [new THREE.Matrix4()]; this.b = 0; }
  push(p = [0, 0, 0], r = [0, 0, 0], s = 1) { _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...mul(s, 1, 1, 1))); this.stack.push(this.stack[this.stack.length - 1].clone().multiply(_m)); return this; }
  pushM(m) { this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  bone(i) { this.b = i; return this; }
  add(g, color, o = {}, dims) {
    _m.compose(_p.set(...(o.p || [0, 0, 0])), _q.setFromEuler(_e.set(...(o.r || [0, 0, 0]))), _s.set(...mul(o.s, 1, 1, 1))); _m.premultiply(this.stack[this.stack.length - 1]);
    const flip = _m.determinant() < 0; _n3.getNormalMatrix(_m); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, R = (color >> 16) & 255, Gc = (color >> 8) & 255, Bc = color & 255, em = Math.round((o.e || 0) * 255), kd = o.k || 0;
    for (let i = 0; i < P.count; i += 3) for (let k = 0; k < 3; k++) {
      const j = i + (flip ? 2 - k : k); _a.fromBufferAttribute(P, j).applyMatrix4(_m); _b.fromBufferAttribute(N, j).applyMatrix3(_n3).normalize();
      this.P.push(_a.x, _a.y, _a.z); this.N.push(_b.x, _b.y, _b.z); this.C.push(R, Gc, Bc, em); this.K.push(kd); this.B.push(this.b);
      if (dims) { const f = (j / 6) | 0, w = f < 2 ? dims[2] : dims[0], h = f === 2 || f === 3 ? dims[2] : dims[1]; this.E.push(U.getX(j) * w, U.getY(j) * h, w, h); } else this.E.push(...NOEDGE);
    }
    return this;
  }
  box(w, h, d, c, o = {}) { const D = mul(o.s, w, h, d); return this.add(geo('b', () => new THREE.BoxGeometry(1, 1, 1)), c, { ...o, s: D }, D.map(Math.abs)); }
  // tapered box: top face scaled by tx, tz and shifted by oz
  wedge(w, h, d, tx, tz, oz, c, o = {}) { const g = geo('b', () => new THREE.BoxGeometry(1, 1, 1)).clone(), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * tx); P.setZ(i, P.getZ(i) * tz + oz / d); } for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * w, P.getY(i) * h, P.getZ(i) * d); g.computeVertexNormals(); return this.add(g, c, o, [w, h, d]); }
  // cylinder along Y; rt top radius, rb bottom radius, n sides
  cyl(rt, rb, h, n, c, o = {}) { const g = geo(`c${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(3)}_${n}`, () => new THREE.CylinderGeometry(rt, rb, h, n)); return this.add(g, c, o); }
  sph(r, c, o = {}, d = 2) { return this.add(geo('s' + d, () => { const g = new THREE.IcosahedronGeometry(1, d), P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i).normalize(); N.setXYZ(i, _a.x, _a.y, _a.z); } return g; }), c, { ...o, s: mul(o.s, r, r, r) }); }
  // torus in the XY plane: r ring radius, t tube radius
  tor(r, t, c, o = {}, a = 6, b = 18, arc = TAU) { return this.add(geo(`t${r.toFixed(3)}_${t.toFixed(3)}_${a}_${b}_${arc.toFixed(2)}`, () => new THREE.TorusGeometry(r, t, a, b, arc)), c, o); }
  // flat polygon [[x,y],...] extruded by t along z
  slab(pts, t, c, o = {}) { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); return this.add(g.index ? g.toNonIndexed() : g, c, o); }
  // rod between two points; sq makes it a square beam (which gets ink edges and may be a truss, k:4)
  rod(a, b, r, c, o = {}, n = 6) { const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); this.stack.push(this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, V(1, 1, 1)))); if (o.sq) this.box(r * 2, L, r * 2, c, { e: o.e, k: o.k }); else this.cyl(o.r2 || r, r, L, n, c, { e: o.e, k: o.k }); this.stack.pop(); return this; }
  // smooth body along z. rings: [z, rx, ry, oy, pow, ox]
  loft(rings, n, color, o = {}) {
    const pt = (r, a) => { const p = r[4] || 1, ca = Math.cos(a), sa = Math.sin(a); return V((r[5] || 0) + Math.sign(ca) * Math.abs(ca) ** p * r[1], (r[3] || 0) + Math.sign(sa) * Math.abs(sa) ** p * r[2], r[0]); };
    const P = [], N = [], m = rings.length, tri = (...q) => { for (const [v, nn] of q) { P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z); } };
    const nr = (i, a) => { const e = .02, A = pt(rings[i], a - e), B = pt(rings[i], a + e), C = pt(rings[Math.max(0, i - 1)], a), D = pt(rings[Math.min(m - 1, i + 1)], a), v = B.sub(A).cross(D.sub(C)).normalize(); const c = pt(rings[i], a), mid = V(rings[i][5] || 0, rings[i][3] || 0, rings[i][0]); return v.dot(c.sub(mid)) < 0 ? v.negate() : v; };
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a0 = j / n * TAU, a1 = (j + 1) / n * TAU, A = [pt(rings[i], a0), nr(i, a0)], B = [pt(rings[i], a1), nr(i, a1)], C = [pt(rings[i + 1], a0), nr(i + 1, a0)], D = [pt(rings[i + 1], a1), nr(i + 1, a1)]; tri(A, B, C, B, D, C); }
    for (const end of [0, m - 1]) { const r = rings[end], nz = V(0, 0, end ? 1 : -1), O = V(r[5] || 0, r[3] || 0, r[0]); if (r[1] > .012) for (let j = 0; j < n; j++) { const A = pt(r, j / n * TAU), B = pt(r, (j + 1) / n * TAU); end ? tri([O, nz], [A, nz], [B, nz]) : tri([O, nz], [B, nz], [A, nz]); } }
    if (rings[0][0] > rings[m - 1][0]) for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { let t = P[i + k]; P[i + k] = P[i + 6 + k]; P[i + 6 + k] = t; t = N[i + k]; N[i + k] = N[i + 6 + k]; N[i + 6 + k] = t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return this.add(g, color, o);
  }
  get count() { return this.P.length / 3; }
  // Shares equal corners. ink: adds aS (smoothed outline normal) and aB (bone); otherwise aE and aK for the world shader.
  build(ink = false) {
    const { P, N, C, E, K, B } = this, n = P.length / 3, corners = new Map(), idx = new Uint32Array(n), own = [], p = [], nn = [], c = [], ex = [], kk = [], bb = [], sm = [], owner = [];
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = i * 4, key = Math.round(P[a] * 1000) + '_' + Math.round(P[a + 1] * 1000) + '_' + Math.round(P[a + 2] * 1000) + (ink ? '_' + B[i] : ''); let v = corners.get(key); if (!v) corners.set(key, (v = { x: 0, y: 0, z: 0, L: [] })); v.x += N[a]; v.y += N[a + 1]; v.z += N[a + 2];
      let j = v.L.find(q => Math.abs(nn[q * 3] - N[a]) + Math.abs(nn[q * 3 + 1] - N[a + 1]) + Math.abs(nn[q * 3 + 2] - N[a + 2]) < .01 && c[q * 4] === C[b] && c[q * 4 + 1] === C[b + 1] && c[q * 4 + 2] === C[b + 2] && c[q * 4 + 3] === C[b + 3] && (ink || (kk[q] === K[i] && Math.abs(ex[q * 4] - E[b]) + Math.abs(ex[q * 4 + 1] - E[b + 1]) + Math.abs(ex[q * 4 + 2] - E[b + 2]) < .01)));
      if (j === undefined) { j = owner.length; owner.push(v); v.L.push(j); p.push(P[a], P[a + 1], P[a + 2]); nn.push(N[a], N[a + 1], N[a + 2]); c.push(C[b], C[b + 1], C[b + 2], C[b + 3]); if (ink) bb.push(B[i]); else { ex.push(E[b], E[b + 1], E[b + 2], E[b + 3]); kk.push(K[i]); } } idx[i] = j;
    }
    const g = new THREE.BufferGeometry(), f = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', p, 3);
    const n8 = new Int8Array(owner.length * 4); for (let i = 0; i < owner.length; i++) for (let k = 0; k < 3; k++) n8[i * 4 + k] = Math.round(nn[i * 3 + k] * 127); g.setAttribute('normal', new THREE.BufferAttribute(n8, 4, true)); g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(c), 4, true));
    if (ink) { const S = new Int8Array(owner.length * 4); owner.forEach((v, i) => { const l = Math.hypot(v.x, v.y, v.z) || 1; S[i * 4] = v.x / l * 127; S[i * 4 + 1] = v.y / l * 127; S[i * 4 + 2] = v.z / l * 127; }); g.setAttribute('aS', new THREE.BufferAttribute(S, 4, true)); g.setAttribute('aB', new THREE.BufferAttribute(new Uint8Array(bb), 1)); } else { f('aE', ex, 4); g.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(kk), 1)); }
    let cut = n; if (!ink) { const A = [], Z = []; for (let i = 0; i < n; i += 3) (K[i] === 4 ? Z : A).push(idx[i], idx[i + 1], idx[i + 2]); if (Z.length) { cut = A.length; idx.set(A); idx.set(Z, cut); g.addGroup(0, cut, 0); g.addGroup(cut, n - cut, 1); } } // lattice faces last: they need their own shader
    g.setIndex(new THREE.BufferAttribute(owner.length < 65536 ? new Uint16Array(idx) : idx, 1)); g.computeBoundingSphere(); this.P = this.N = this.C = this.E = this.K = this.B = null; return g;
  }
}
