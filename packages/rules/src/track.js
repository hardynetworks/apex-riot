// Track geometry in "track space": every spot on a course is s (metres along the road),
// d (metres right of centre) and h (metres above the road). Walls, corkscrews and jumps
// all work the same way because the road frame carries them.
import * as THREE from 'three';

// point: [x, z, y, halfWidth, rollDeg, leftShoulder, rightShoulder]
// features are placed by control point number (2.5 = halfway between points 2 and 3)
export const TRACKS = [
  {
    id: 'harbor', name: 'Harbor Heights', theme: 'harbor', blurb: 'Seaside city sprint with a glide across the bay',
    pts: [[-150,0,3,9,0,4,4],[-60,0,3,10,0,4,4],[40,0,3,10,0,4,4],[125,-6,3,9,0,9,3],[178,-50,5,8.5,0,10,3],[168,-108,9,8.5,0,3,8],[210,-160,12,8.5,0,3,3],[190,-226,15,8.5,0,9,3],[120,-243,17,9,0,3,3],[45,-222,19,9,0,1,1],[-40,-205,12,10,0,1,1],[-115,-208,6,11,0,3,3],[-175,-245,5,9,0,3,8],[-240,-222,5,8.5,0,9,3],[-245,-155,5,8.5,0,9,3],[-192,-112,5,8.5,0,3,9],[-212,-52,4,8.5,0,3,3],[-205,-14,3,9,0,7,3]],
    boxes: [2.9, 6.5, 11.4, 15.4], coins: [[1.7,-4,5],[4.4,-6,5],[7.6,5,5],[12.5,3,5],[14.5,-5,5]], pads: [[5.6,3],[8.55,-3],[8.55,3],[16.6,0]],
    ramps: [{ at: 8.95, len: 15, h: 3.4, glide: true }, { at: 13.5, len: 7, h: 1.5 }], gap: [9.18, 10.5], antigrav: [], open: [[8.8, 11]],
  },
  {
    id: 'canyon', name: 'Redrock Relay', theme: 'canyon', blurb: 'Desert switchbacks, dirt shortcuts and a rope-bridge ledge',
    pts: [[0,0,8,10,0,4,4],[85,0,8,10,0,4,4],[155,14,8,9,0,3,10],[200,68,10,8.5,0,3,11],[172,126,14,8.5,0,3,9],[108,138,18,8.5,0,9,3],[72,186,20,8.5,0,9,3],[96,244,23,8.5,0,3,9],[34,286,25,9,0,3,3],[-48,268,22,9,0,3,3],[-98,212,17,8.5,0,3,8],[-78,146,12,8.5,0,3,8],[-122,96,10,8.5,0,8,3],[-190,104,10,8.5,0,3,9],[-245,52,10,8.5,0,3,9],[-215,-12,9,9,0,3,8],[-135,-18,8,9.5,0,3,3],[-65,-4,8,10,0,4,4]],
    boxes: [1.4, 5.5, 9.5, 14.5], coins: [[2.5,6,5],[4.4,5,5],[7.3,3,5],[10.6,5,5],[13.5,3,5]], pads: [[3.5,12],[8.4,-3],[8.4,3],[11.5,-4],[15.5,0]],
    ramps: [{ at: 8.62, len: 12, h: 3 }, { at: 12.5, len: 7, h: 1.6 }, { at: 16.4, len: 7, h: 1.6 }], gap: [8.8, 9.02], antigrav: [], open: [[8.5, 9.5], [11.3, 11.9]],
  },
  {
    id: 'midnight', name: 'Midnight Overpass', theme: 'night', blurb: 'Magnet road: ride the wall, then a full corkscrew over downtown',
    pts: [[-60,0,6,10,0,3,3],[40,0,6,10,0,3,3],[130,2,8,9,0,3,3],[205,-32,12,9,0,8,3],[242,-100,18,9,-40,1,1],[208,-166,26,9,-78,1,1],[130,-184,32,9,-40,1,1],[62,-150,34,9,0,1,1],[22,-78,35,9,170,1,1],[2,6,34,9,360,1,1],[-8,86,30,9,360,1,1],[-52,148,24,9,318,1,1],[-134,164,17,9,318,1,1],[-200,122,11,9,350,2,2],[-216,54,8,8.5,360,8,3],[-160,6,6,9.5,360,3,3]],
    boxes: [1.5, 3.6, 7.2, 12.5], coins: [[2.4,4,5],[5.4,-3,5],[8.5,0,6],[11.5,4,5],[14,-4,5]], pads: [[4.3,-3],[7.5,0],[10.4,-3],[10.4,3],[14.8,2]],
    ramps: [{ at: 2.3, len: 7, h: 1.6 }, { at: 13.4, len: 8, h: 1.8 }], gap: null, antigrav: [[3.9, 12.9]], open: [[6.7, 7.3], [9.6, 10.6]],
  },
  {
    id: 'summit', name: 'Summit Freeze', theme: 'snow', blurb: 'Icy climb to the peak, then a long flight back to the lodge',
    pts: [[0,0,30,10,0,4,4],[80,0,30,10,0,4,4],[150,-18,33,9,0,9,3],[196,-78,39,8.5,0,10,3],[166,-144,46,8.5,0,9,3],[98,-152,52,8.5,0,3,9],[52,-206,58,8.5,0,3,3],[-16,-240,62,9,0,3,3],[-98,-236,52,10,0,1,1],[-172,-200,38,11,0,8,3],[-212,-138,32,8.5,0,9,3],[-168,-86,29,8.5,0,3,9],[-200,-28,28,8.5,0,9,3],[-178,34,28,8.5,0,9,3],[-112,54,28,8.5,0,9,3],[-55,14,29,9.5,0,3,8]],
    boxes: [1.4, 5.5, 9.3, 13.5], coins: [[2.6,-5,5],[4.4,-5,5],[10.4,-5,5],[12.5,-4,5],[14.6,3,5]], pads: [[3.5,-13],[6.5,-3],[6.5,3],[11.5,5]],
    ramps: [{ at: 6.9, len: 15, h: 3.4, glide: true }, { at: 11.6, len: 7, h: 1.6 }], gap: [7.14, 8.45], antigrav: [], open: [[6.8, 8.9]], ice: [[10, 12.4], [2.6, 4.2]],
  },
  {
    id: 'arena', name: 'Rooftop Ring', theme: 'harbor', arena: true, blurb: 'Wide balloon battle ring on top of the tower',
    pts: [[-60,0,26,16,0,2,2],[0,0,26,16,0,2,2],[60,0,26,16,0,2,2],[105,-30,26,16,0,2,2],[105,-85,26,16,0,2,2],[60,-115,26,16,0,2,2],[0,-115,26,16,0,2,2],[-60,-115,26,16,0,2,2],[-105,-85,26,16,0,2,2],[-105,-30,26,16,0,2,2]],
    boxes: [0.5, 2.5, 4.5, 6, 7.5, 9.5], coins: [[1.5,-9,5],[6.5,9,5]], pads: [[3.5,0],[8.5,0]], ramps: [{ at: 1.2, len: 7, h: 1.8, d0: -5, d1: 5 }, { at: 6.2, len: 7, h: 1.8, d0: -5, d1: 5 }], gap: null, antigrav: [], open: [],
  },
];

const mod = (a, n) => ((a % n) + n) % n;

export class Track {
  constructor(def) {
    this.def = def;
    const n = def.pts.length;
    const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], p[2], p[1])), true, 'centripetal');
    // fine samples, smoothed so corners are round, then evenly respaced
    const M = n * 60, raw = [], par = [];
    for (let i = 0; i < M; i++) { raw.push(curve.getPoint(i / M)); par.push(i / M * n); }
    let pts = raw;
    for (let pass = 0; pass < 14; pass++) pts = pts.map((p, i) => { const q = new THREE.Vector3(); for (let k = -6; k <= 6; k++) q.add(pts[mod(i + k, M)]); return q.divideScalar(13); });
    const cum = [0]; for (let i = 1; i <= M; i++) cum.push(cum[i - 1] + pts[i % M].distanceTo(pts[i - 1]));
    this.L = cum[M];
    const N = this.N = Math.round(this.L / 1.5); this.ds = this.L / N;
    this.P = []; this.T = []; this.R = []; this.U = []; const cp = this.cp = new Float32Array(N);
    for (let i = 0, j = 0; i < N; i++) {
      const s = i * this.ds; while (cum[j + 1] < s) j++;
      const f = (s - cum[j]) / (cum[j + 1] - cum[j]);
      this.P.push(pts[j].clone().lerp(pts[(j + 1) % M], f)); cp[i] = par[j] + f * n / M;
    }
    const attr = (i, k) => { const a = Math.floor(cp[i]) % n, f = cp[i] - Math.floor(cp[i]), e = f * f * (3 - 2 * f); let p = def.pts[a][k], q = def.pts[(a + 1) % n][k]; if (k === 4 && a === n - 1) q = 360 * Math.round(p / 360); return p + (q - p) * e; };
    this.w = new Float32Array(N); this.sl = new Float32Array(N); this.sr = new Float32Array(N); this.k = new Float32Array(N); this.flag = new Uint8Array(N); this.roll = new Float32Array(N);
    for (let i = 0; i < N; i++) this.T.push(this.P[(i + 1) % N].clone().sub(this.P[mod(i - 1, N)]).normalize());
    const Y = new THREE.Vector3(0, 1, 0), flatR = this.T.map(t => t.clone().cross(Y).normalize());
    let k = this.T.map((t, i) => this.T[mod(i + 2, N)].clone().sub(this.T[mod(i - 2, N)]).divideScalar(4 * this.ds).dot(flatR[i]));
    for (let p = 0; p < 4; p++) k = k.map((_, i) => (k[mod(i - 2, N)] + k[mod(i - 1, N)] + k[i] + k[(i + 1) % N] + k[(i + 2) % N]) / 5);
    for (let i = 0; i < N; i++) {
      this.w[i] = attr(i, 3); this.sl[i] = attr(i, 5); this.sr[i] = attr(i, 6);
      const bank = Math.max(-9, Math.min(9, k[i] * 330));
      const a = this.roll[i] = (attr(i, 4) + bank) * Math.PI / 180, r0 = flatR[i], u0 = r0.clone().cross(this.T[i]);
      const u = u0.clone().multiplyScalar(Math.cos(a)).addScaledVector(r0, Math.sin(a)); this.U.push(u); this.R.push(this.T[i].clone().cross(u).normalize());
    }
    // curvature measured in the plane of the (possibly tilted) road
    let kk = this.T.map((t, i) => this.T[mod(i + 2, N)].clone().sub(this.T[mod(i - 2, N)]).divideScalar(4 * this.ds).dot(this.R[i]));
    for (let p = 0; p < 4; p++) kk = kk.map((_, i) => (kk[mod(i - 2, N)] + kk[mod(i - 1, N)] + kk[i] + kk[(i + 1) % N] + kk[(i + 2) % N]) / 5);
    kk.forEach((v, i) => { this.k[i] = v; });
    const S = c => { c = mod(c, n); let i = 0; while (i < N - 1 && cp[i] < c) i++; return i * this.ds; };
    this.at = S;
    const mark = (spans, bit) => (spans || []).forEach(([a, b]) => { for (let s = S(a), e = S(b); s <= e; s += this.ds / 2) this.flag[Math.floor(s / this.ds) % N] |= bit; });
    mark(def.antigrav, 1); mark(def.open, 2); mark(def.gap ? [def.gap] : [], 4); mark(def.ice, 8);
    this.ramps = def.ramps.map(r => ({ d0: -99, d1: 99, ...r, s: S(r.at) }));
    this.pads = def.pads.map(([c, d]) => ({ s: S(c), d }));
    this.boxes = []; def.boxes.forEach(c => { const s = S(c), w = this.i(this.w, s), m = def.arena ? 6 : 5; for (let j = 0; j < m; j++) this.boxes.push({ s, d: (j - (m - 1) / 2) * (w * 1.5 / (m - 1)), dbl: j === 1 || j === m - 2, off: 0 }); });
    this.coins = []; def.coins.forEach(([c, d, m]) => { const s = S(c); for (let j = 0; j < m; j++) this.coins.push({ s: mod(s + j * 3.2, this.L), d, off: 0 }); });
  }
  idx(s) { return Math.floor(mod(s, this.L) / this.ds) % this.N; }
  i(arr, s) { const x = mod(s, this.L) / this.ds, a = Math.floor(x) % this.N, f = x - Math.floor(x); return arr[a] + (arr[(a + 1) % this.N] - arr[a]) * f; }
  v(arr, s, out) { const x = mod(s, this.L) / this.ds, a = Math.floor(x) % this.N; return out.copy(arr[a]).lerp(arr[(a + 1) % this.N], x - Math.floor(x)); }
  pos(s, d, h, out) { const x = mod(s, this.L) / this.ds, a = Math.floor(x) % this.N, b = (a + 1) % this.N, f = x - Math.floor(x), g = 1 - f;
    const P = this.P, R = this.R, U = this.U;
    for (const c of ['x', 'y', 'z']) out[c] = (P[a][c] + R[a][c] * d + U[a][c] * h) * g + (P[b][c] + R[b][c] * d + U[b][c] * h) * f; return out; }
  has(s, bit) { return (this.flag[this.idx(s)] & bit) !== 0; }
  ground(s, d) { // height of the surface above the flat road; -Infinity over a gap
    for (const r of this.ramps) { const x = mod(s - r.s, this.L); if (x <= r.len && d >= r.d0 && d <= r.d1) return r.h * Math.pow(x / r.len, 1.35); }
    return this.has(s, 4) ? -Infinity : 0;
  }
  onRamp(s, d) { return this.ramps.find(r => mod(s - r.s, this.L) <= r.len && d >= r.d0 && d <= r.d1); }
  delta(a, b) { let x = mod(a - b, this.L); return x > this.L / 2 ? x - this.L : x; } // signed a-b along the loop
}
// The road never changes, so it is worked out once per course; boxes and coins are fresh for every race.
const built = {};
export function freshTrack(id) {
  const def = TRACKS.find(t => t.id === id) || TRACKS[0], base = built[def.id] ||= new Track(def), t = Object.create(base);
  t.boxes = base.boxes.map(b => ({ ...b, off: 0 })); t.coins = base.coins.map(c => ({ ...c, off: 0 })); return t;
}
export { mod };
