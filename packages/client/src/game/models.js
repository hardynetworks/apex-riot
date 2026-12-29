// Every kart, driver, item and prop is built from code: no outside models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRIVERS, BODIES, TIRES, GLIDERS } from '@apexriot/rules';

const V = (x, y, z) => new THREE.Vector3(x, y, z), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export const MAT = {
  paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }),
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.75, envMapIntensity: 0.7 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.24, envMapIntensity: 1.3 }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
// collects shapes and merges them into one mesh per material
export class Kit {
  constructor() { this.b = {}; }
  add(mat, g, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, glow = 1) {
    g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    const c = new THREE.Color(color).multiplyScalar(glow), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const s = Array.isArray(scale) ? V(...scale) : V(scale, scale, scale);
    g.applyMatrix4(_m.compose(V(...pos), _q.setFromEuler(_e.set(...rot)), s)); (this.b[mat] ||= []).push(g); return this;
  }
  both(mat, g, color, pos, rot = [0, 0, 0], scale = 1, glow = 1) { this.add(mat, g.clone(), color, pos, rot, scale, glow); return this.add(mat, g, color, [-pos[0], pos[1], pos[2]], [rot[0], -rot[1], -rot[2]], scale, glow); }
  build(shadow = true) { const o = new THREE.Group(); for (const [m, gs] of Object.entries(this.b)) { const x = new THREE.Mesh(mergeGeometries(gs), MAT[m]); x.castShadow = shadow && m !== 'glow'; x.receiveShadow = shadow && m !== 'glow'; o.add(x); } return o; }
  geo(m) { return mergeGeometries(this.b[m]); }
}
export const box = (x, y, z, r = 0.05) => new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2, y / 2, z / 2));
export const cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
export const sph = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
export const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 5, 14);
export const tor = (r, t, a = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 10, a, arc);
// side profile [z, y] pulled out to a width, with soft edges. Front of the kart is -z.
const slab = (pts, w, bev = 0.07) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, steps: 1 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return g; };
const plan = (pts, h, bev = 0.05) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }); g.rotateX(Math.PI / 2); return g; };

/* ------------------------------------------------------------------ karts */
function chassis(shape, main, trim) {
  const k = new Kit(), D = '#14171b', M = '#b9c0c8';
  k.add('matte', plan([[-0.55, -1.1], [0.55, -1.1], [0.72, -0.3], [0.72, 0.85], [-0.72, 0.85], [-0.72, -0.3]], 0.1), D, [0, 0.27, 0]);
  if (shape === 'gt') {
    k.add('paint', slab([[-1.5, 0.24], [-1.46, 0.34], [-0.5, 0.62], [-0.32, 0.6], [-0.3, 0.3], [-0.3, 0.24]], 0.66, 0.09), main);
    k.add('paint', plan([[-0.92, -1.42], [0.92, -1.42], [0.8, -1.16], [-0.8, -1.16]], 0.05, 0.03), trim, [0, 0.27, 0]);
    k.both('paint', slab([[-0.32, 0.22], [-0.36, 0.46], [0.1, 0.6], [0.75, 0.62], [0.85, 0.3], [0.8, 0.22]], 0.32, 0.08), main, [0.68, 0, 0]);
    k.both('matte', box(0.2, 0.16, 0.06), D, [0.68, 0.45, -0.37], [0.2, 0, 0]);
    k.add('paint', slab([[0.62, 0.3], [0.5, 0.86], [0.7, 0.98], [1.15, 0.62], [1.2, 0.34]], 0.6, 0.1), main);
    k.add('paint', box(1.62, 0.06, 0.36, 0.03), trim, [0, 1.12, 1.16], [-0.18, 0, 0]); k.both('paint', box(0.05, 0.3, 0.42, 0.02), main, [0.82, 1.1, 1.16]); k.both('metal', box(0.05, 0.42, 0.1, 0.02), M, [0.3, 0.9, 1.12], [-0.2, 0, 0]);
    k.add('paint', box(0.16, 0.012, 1.1, 0.005), trim, [0, 0.515, -0.98], [0.255, 0, 0]);
  } else if (shape === 'buggy') {
    k.add('paint', slab([[-1.36, 0.3], [-1.4, 0.62], [-0.55, 0.78], [-0.4, 0.7], [-0.36, 0.3]], 0.94, 0.1), main);
    k.both('paint', slab([[-0.3, 0.24], [-0.3, 0.56], [0.7, 0.66], [0.9, 0.3]], 0.36, 0.09), main, [0.68, 0, 0]);
    k.add('paint', box(1.0, 0.5, 0.6, 0.12), main, [0, 0.62, 0.98]); k.add('metal', box(0.7, 0.24, 0.4, 0.04), M, [0, 0.98, 0.98]);
    k.both('metal', cyl(0.045, 0.045, 1.05, 10), M, [0.52, 1.12, 0.62], [0.12, 0, 0.08]); k.add('metal', cyl(0.045, 0.045, 1.0, 10), M, [0, 1.62, 0.68], [0, 0, Math.PI / 2]);
    k.add('metal', cyl(0.06, 0.06, 1.5, 10), M, [0, 0.42, -1.5], [0, 0, Math.PI / 2]); k.both('metal', cyl(0.05, 0.05, 0.36, 8), M, [0.35, 0.42, -1.38], [Math.PI / 2, 0, 0]);
    for (const x of [-0.36, -0.12, 0.12, 0.36]) { k.add('matte', cyl(0.1, 0.1, 0.08, 14), D, [x, 1.72, 0.64], [Math.PI / 2, 0, 0]); k.add('glow', cyl(0.075, 0.075, 0.02, 14), '#fff3c4', [x, 1.72, 0.59], [Math.PI / 2, 0, 0], 1, 1.5); }
    k.add('paint', box(0.3, 0.02, 0.8, 0.01), trim, [0, 0.8, -0.95], [0.16, 0, 0]);
  } else if (shape === 'needle') {
    k.add('paint', slab([[-1.72, 0.26], [-1.7, 0.32], [-0.6, 0.56], [-0.34, 0.54], [-0.3, 0.24]], 0.36, 0.09), main);
    k.both('paint', plan([[0.1, -1.5], [0.95, -1.28], [0.95, -1.1], [0.1, -1.2]], 0.04, 0.02), trim, [0, 0.28, 0]); k.both('paint', box(0.04, 0.22, 0.34, 0.02), main, [0.97, 0.34, -1.2]);
    k.both('paint', slab([[-0.1, 0.22], [-0.05, 0.4], [0.9, 0.5], [1.1, 0.24]], 0.26, 0.07), main, [0.62, 0, 0]);
    k.add('paint', slab([[0.55, 0.3], [0.48, 1.0], [0.6, 1.08], [1.4, 0.5], [1.4, 0.34]], 0.28, 0.09), main);
    k.add('paint', box(1.5, 0.05, 0.3, 0.02), trim, [0, 0.8, 1.38], [-0.2, 0, 0]); k.both('paint', box(0.04, 0.42, 0.4, 0.02), main, [0.76, 0.72, 1.36]);
  } else {
    k.add('paint', slab([[-1.3, 0.26], [-1.34, 0.4], [-1.1, 0.56], [-0.4, 0.6], [-0.36, 0.26]], 0.78, 0.12), main);
    k.both('paint', slab([[-0.3, 0.24], [-0.28, 0.44], [0.75, 0.5], [0.8, 0.26]], 0.28, 0.09), trim, [0.66, 0, 0]);
    k.add('metal', box(0.56, 0.44, 0.44, 0.06), M, [0, 0.6, 0.92]); for (let i = 0; i < 4; i++) k.add('matte', box(0.62, 0.03, 0.48, 0.01), D, [0, 0.48 + i * 0.09, 0.92]);
    k.add('paint', box(0.7, 0.3, 0.12, 0.06), main, [0, 0.45, -1.4]);
  }
  // seat, steering wheel, exhausts, lights and number plate
  k.add('matte', slab([[0.02, 0.3], [0.02, 0.4], [0.4, 0.42], [0.62, 1.05], [0.74, 1.05], [0.6, 0.3]], 0.62, 0.05), D);
  k.add('matte', cyl(0.025, 0.025, 0.5, 8), D, [0, 0.68, -0.34], [-0.95, 0, 0]); k.add('matte', tor(0.19, 0.035), D, [0, 0.84, -0.16], [-0.6, 0, 0]);
  const ex = shape === 'classic' ? [[0.3, 0.72, 1.24, 0.1, 0.62], [0.52, 0.62, 1.18, 0.08, 0.5]] : [[0.24, 0.5, 1.3, 0.095, 0.5]];
  for (const [x, y, z, r, l] of ex) { k.both('metal', new THREE.CylinderGeometry(r * 1.25, r, l, 16, 1, true), '#d6dbe0', [x, y, z], [Math.PI / 2 - 0.2, 0, 0]); k.both('metal', tor(r * 1.2, 0.02, 16), '#ffffff', [x, y + 0.05, z + l / 2], [-0.2, 0, 0]); k.both('glow', cyl(r, r, 0.02, 14), '#ff5a1f', [x, y + 0.045, z + l / 2 - 0.08], [Math.PI / 2 - 0.2, 0, 0], 1, 0.9); }
  k.add('matte', box(1.1, 0.2, 0.1, 0.04), D, [0, 0.3, 1.24]); for (let i = -2; i <= 2; i++) k.add('matte', box(0.03, 0.16, 0.24, 0.01), '#30353c', [i * 0.2, 0.24, 1.26]); k.add('paint', box(0.44, 0.26, 0.04, 0.03), '#ffffff', [0, shape === 'classic' ? 0.98 : 0.72, shape === 'classic' ? 1.0 : 1.18], [shape === 'classic' ? 0 : -0.5, 0, 0]);
  if (shape !== 'buggy') k.both('glow', box(shape === 'needle' ? 0.1 : 0.24, 0.05, 0.05, 0.02), '#eaf6ff', [shape === 'needle' ? 0.12 : 0.24, shape === 'classic' ? 0.52 : 0.375, shape === 'needle' ? -1.55 : shape === 'classic' ? -1.46 : -1.42], [0.3, 0.15, 0], 1, 1.7);
  k.both('glow', box(0.2, 0.05, 0.04, 0.02), '#ff2a1a', [0.34, shape === 'buggy' ? 0.72 : 0.42, shape === 'buggy' ? 1.3 : 1.02], [0, 0, 0], 1, 1.6);
  k.both('glow', box(0.03, 0.03, 0.9, 0.01), trim, [0.86, 0.23, 0.2], [0, 0, 0], 1, 1.2);
  return k;
}
export const EXHAUST = { gt: [0.24, 0.55, 1.58], buggy: [0.24, 0.55, 1.58], needle: [0.24, 0.55, 1.58], classic: [0.3, 0.77, 1.58] };

function wheel(t) {
  const k = new Kit(), r = t.r, w = t.w, prof = [[r * 0.6, -w / 2], [r * 0.9, -w / 2], [r, -w * 0.36], [r * 1.02, 0], [r, w * 0.36], [r * 0.9, w / 2], [r * 0.6, w / 2]].map(p => new THREE.Vector2(p[0], p[1]));
  const lathe = new THREE.LatheGeometry(prof, 28); lathe.rotateZ(Math.PI / 2); k.add('matte', lathe, '#17191c');
  if (t.id === 'monster') for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; k.add('matte', box(w * 0.9, 0.07, 0.1, 0.02), '#0d0e10', [0, Math.cos(a) * r, Math.sin(a) * r], [a, 0, 0]); }
  const h = cyl(r * 0.62, r * 0.62, w * 0.8, 20); h.rotateZ(Math.PI / 2); k.add('matte', h, '#2a2e33');
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; k.add('matte', box(w * 0.92, r * 0.5, r * 0.16, 0.02), t.hub, [0, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32], [a, 0, 0]); }
  const c = cyl(r * 0.16, r * 0.16, w * 1.0, 12); c.rotateZ(Math.PI / 2); k.add('matte', c, '#ffffff');
  return k.geo('matte');
}
function glider(g) {
  const k = new Kit(), c = g.color, W = '#f4f5f6';
  if (g.shape === 'wing') { for (const s of [1, -1]) { k.add('paint', plan([[0, -0.5], [s * 0.6, -0.62], [s * 1.9, 0.1], [s * 1.75, 0.3], [s * 0.7, 0.2], [0, 0.45]], 0.05, 0.03), c, [0, 2.15, 0.2], [0, 0, s * 0.14]); k.add('paint', plan([[s * 0.5, -0.4], [s * 1.5, 0.05], [s * 1.4, 0.15], [s * 0.6, 0]], 0.02, 0.01), W, [0, 2.23, 0.2], [0, 0, s * 0.14]); } }
  else if (g.shape === 'foil') for (let i = -3; i <= 3; i++) { const a = i * 0.24; k.add('paint', box(0.62, 0.16, 0.95, 0.07), i % 2 ? W : c, [Math.sin(a) * 2.4, 0.3 + Math.cos(a) * 2.4, 0.2], [0.08, 0, -a]); if (i % 3 === 0) k.add('matte', cyl(0.012, 0.012, 1.7, 5), '#222222', [Math.sin(a) * 1.35, 1.55, 0.3], [0, 0, -a * 1.05]); }
  else if (g.shape === 'kite') for (const s of [1, -1]) { k.add('paint', plan([[0, -1.1], [s * 1.6, 0.1], [0, 0.3]], 0.03, 0.02), c, [0, 2.2, 0.1], [0, 0, s * 0.1]); k.add('paint', plan([[0, 0.3], [s * 1.6, 0.1], [0, 1.0]], 0.03, 0.02), W, [0, 2.2, 0.1], [0, 0, s * 0.1]); }
  else { k.add('paint', box(3.0, 0.1, 0.7, 0.05), c, [0, 2.1, 0.3]); k.both('metal', cyl(0.18, 0.14, 0.8, 16), '#c4cbd2', [1.0, 1.95, 0.4], [Math.PI / 2, 0, 0]); k.both('glow', cyl(0.12, 0.12, 0.03, 14), '#35c8ff', [1.0, 1.95, 0.8], [Math.PI / 2, 0, 0], 1, 1.8); k.both('paint', box(0.08, 0.5, 0.5, 0.03), '#ff3d1f', [1.45, 2.3, 0.4]); }
  k.both('metal', cyl(0.025, 0.025, 1.3, 6), '#cfd5da', [0.35, 1.6, 0.55], [0.25, 0, -0.25]);
  return k.build();
}

/* ---------------------------------------------------------------- drivers */
// seated at the wheel; the head is its own group so it can turn and lean
export function driver(d) {
  const g = new THREE.Group(), b = new Kit(), big = d.cls === 'Heavy' ? 1.2 : d.cls === 'Light' ? 0.86 : 1;
  b.add('matte', cap(0.27 * big, 0.26), d.suit, [0, 0.72, 0.24], [-0.12, 0, 0]); b.add('matte', box(0.12, 0.44, 0.06, 0.02), d.trim, [0, 0.76, -0.045 + 0.24 - 0.27 * big + 0.03], [-0.12, 0, 0]);
  b.add('matte', tor(0.17 * big, 0.05, 18), d.trim, [0, 1.0, 0.2], [Math.PI / 2 - 0.12, 0, 0]);
  b.both('matte', cap(0.085 * big, 0.3), d.suit, [0.29 * big, 0.84, 0.02], [1.15, 0, 0.25]); b.both('matte', sph(0.105, 12, 10), d.trim, [0.18, 0.86, -0.18]);
  b.both('matte', cap(0.1 * big, 0.36), d.suit, [0.17, 0.52, -0.12], [Math.PI / 2 - 0.15, 0, 0]); b.both('matte', box(0.15, 0.2, 0.24, 0.06), d.trim, [0.17, 0.5, -0.42]);
  if (d.tail) { b.add('matte', cap(0.09, 0.5), d.fur, [0.2, 0.8, 0.86], [0.7, 0, -0.5]); b.add('matte', sph(0.12, 12, 10), d.alt, [0.36, 1.08, 1.06]); }
  g.add(b.build());
  const h = new Kit(), r = 0.4 * (0.94 + 0.06 * big), F = d.fur, A = d.alt, dark = '#15171a', eye = (x, y, z, s = 1, white = '#ffffff') => { h.both('matte', sph(0.1 * s, 16, 12), white, [x, y, z], [0, 0, 0], [0.9, 1.2, 0.55]); h.both('matte', sph(0.055 * s, 12, 10), dark, [x * 0.92, y - 0.005, z - 0.045 * s], [0, 0, 0], [0.9, 1.15, 0.6]); h.both('glow', sph(0.017 * s, 8, 6), '#ffffff', [x * 0.92 - 0.018, y + 0.032, z - 0.078 * s]); };
  if (d.nose === 'visor') { h.add('paint', box(0.74, 0.62, 0.64, 0.2), F, [0, 0.36, 0]); h.add('matte', box(0.62, 0.34, 0.1, 0.05), A, [0, 0.38, -0.3]); h.both('glow', box(0.12, 0.15, 0.03, 0.03), d.trim, [0.14, 0.4, -0.355], [0, 0, 0], 1, 1.5); h.add('glow', box(0.18, 0.025, 0.02, 0.01), d.trim, [0, 0.27, -0.355], [0, 0, 0], 1, 1.3); h.both('metal', cyl(0.13, 0.13, 0.1, 16), '#b9c0c8', [0.39, 0.36, 0], [0, 0, Math.PI / 2]); h.add('metal', cyl(0.02, 0.02, 0.26, 8), '#b9c0c8', [0.18, 0.78, 0]); h.add('glow', sph(0.06, 12, 10), '#ff3d1f', [0.18, 0.93, 0], [0, 0, 0], 1, 1.6); }
  else {
    h.add('matte', sph(r, 28, 20), F, [0, 0.36, 0], [0, 0, 0], [1.02, 0.94, 0.96]);
    if (d.nose === 'snout') { h.add('matte', sph(0.21, 18, 14), A, [0, 0.24, -0.33], [0, 0, 0], [1, 0.72, 1.1]); h.add('matte', sph(0.06, 12, 10), dark, [0, 0.31, -0.55]); h.both('matte', sph(0.2, 14, 10), A, [0.24, 0.25, -0.17], [0, 0, 0], [0.8, 0.9, 0.8]); eye(0.15, 0.45, -0.33); }
    if (d.nose === 'horn') { h.add('matte', sph(0.27, 18, 14), A, [0, 0.22, -0.3], [0, 0, 0], [1.05, 0.78, 1]); h.add('matte', cone(0.11, 0.4, 14), '#f3ead6', [0, 0.45, -0.55], [-0.5, 0, 0]); h.add('matte', cone(0.07, 0.2, 12), '#f3ead6', [0, 0.53, -0.36], [-0.3, 0, 0]); h.both('matte', sph(0.03, 8, 8), dark, [0.09, 0.26, -0.56]); eye(0.2, 0.46, -0.28, 0.85); h.both('matte', box(0.2, 0.05, 0.08, 0.02), F, [0.2, 0.57, -0.33], [0, 0, 0.35]); }
    if (d.nose === 'tiny') { h.add('matte', sph(0.15, 16, 12), A, [0, 0.24, -0.32], [0, 0, 0], [1.2, 0.8, 0.7]); h.add('matte', sph(0.04, 10, 8), d.id === 'duchess' ? '#ff9db8' : d.id === 'hopper' ? '#f07f97' : dark, [0, 0.3, -0.43]); eye(0.15, 0.42, -0.34, 1.12, d.id === 'duchess' ? '#c9f26a' : '#ffffff'); if (d.id !== 'duchess') h.add('matte', box(0.09, 0.09, 0.03, 0.01), '#ffffff', [0, 0.17, -0.42]); for (const y of [0.24, 0.28]) h.both('matte', cyl(0.006, 0.006, 0.26, 4), '#ddd6cc', [0.25, y, -0.36], [0, 0.4, Math.PI / 2 + (y - 0.26) * 4]); }
    if (d.nose === 'wide') { h.add('matte', sph(0.32, 20, 14), A, [0, 0.22, -0.1], [0, 0, 0], [1.1, 0.62, 1]); h.add('matte', tor(0.24, 0.018, 18, Math.PI), '#2f6b20', [0, 0.27, -0.33], [0.25, 0, Math.PI]); }
    if (d.nose === 'tusks') { h.both('matte', sph(0.17, 16, 12), A, [0.12, 0.24, -0.33], [0, 0, 0], [1.05, 0.85, 0.8]); h.both('matte', cone(0.05, 0.34, 12), '#fff8e8', [0.12, 0.04, -0.38], [Math.PI + 0.12, 0, 0]); h.add('matte', sph(0.07, 12, 10), dark, [0, 0.35, -0.43]); eye(0.16, 0.46, -0.32, 0.85); h.add('matte', cyl(0.3, 0.34, 0.16, 24), '#ffffff', [0, 0.72, 0.02], [0.06, 0, 0]); h.add('matte', cyl(0.36, 0.3, 0.1, 24), d.suit, [0, 0.84, 0.03], [0.06, 0, 0]); h.add('matte', box(0.44, 0.03, 0.22, 0.02), dark, [0, 0.65, -0.32], [0.2, 0, 0]); h.add('metal', sph(0.06, 12, 8), '#ffc93a', [0, 0.74, -0.31]); }
    if (d.nose === 'patch') { h.both('matte', sph(0.14, 14, 12), A, [0.17, 0.41, -0.29], [0, 0, 0.35], [0.85, 1.15, 0.5]); h.add('matte', sph(0.16, 16, 12), '#ffffff', [0, 0.25, -0.32], [0, 0, 0], [1.1, 0.8, 0.8]); h.add('matte', sph(0.055, 10, 8), dark, [0, 0.31, -0.45]); eye(0.15, 0.42, -0.345, 0.78); }
    if (d.nose === 'beak') { h.both('matte', cyl(0.17, 0.17, 0.05, 22), A, [0.16, 0.42, -0.33], [Math.PI / 2, 0, -0.3]); eye(0.15, 0.42, -0.37, 1.15); h.both('metal', tor(0.15, 0.02, 24), '#d9a441', [0.16, 0.42, -0.39], [0, 0.3, 0]); h.add('matte', cone(0.07, 0.2, 10), '#f2a72c', [0, 0.3, -0.42], [Math.PI + 0.5, 0, 0]); }
    if (d.nose === 'helmet') { h.add('paint', sph(0.445, 28, 20), '#ffffff', [0, 0.38, 0.03]); h.add('paint', box(0.13, 0.5, 0.92, 0.05), d.trim, [0, 0.62, 0.03]); h.add('matte', sph(0.36, 22, 16), F, [0, 0.35, -0.13]); eye(0.13, 0.38, -0.45, 0.95); h.add('matte', sph(0.04, 8, 8), '#a5673f', [0, 0.28, -0.49]); h.add('matte', tor(0.07, 0.014, 12, Math.PI), '#7a3324', [0, 0.22, -0.46], [0, 0, Math.PI]); h.add('paint', box(0.62, 0.05, 0.22, 0.02), '#1c2026', [0, 0.62, -0.36], [0.25, 0, 0]); h.both('matte', box(0.18, 0.05, 0.05, 0.02), A, [0.13, 0.52, -0.44], [0, 0, -0.12]); }
    if (d.ears === 'point') { h.both('matte', cone(0.15, 0.34, 4), F, [0.24, 0.76, 0.02], [0, 0.6, -0.28]); h.both('matte', cone(0.085, 0.22, 4), A, [0.235, 0.74, -0.055], [0, 0.6, -0.28]); }
    if (d.ears === 'round') { const s = d.id === 'sprocket' ? 1.35 : 0.85; h.both('matte', sph(0.17 * s, 16, 12), d.id === 'bamboo' ? A : F, [0.32 * (s > 1 ? 1.12 : 0.9), 0.7, 0.02], [0, 0, 0], [1, 1, 0.45]); if (s > 1) h.both('matte', sph(0.12 * s, 14, 10), A, [0.36, 0.7, -0.05], [0, 0, 0], [1, 1, 0.4]); }
    if (d.ears === 'small') h.both('matte', cone(0.1, 0.2, 10), F, [0.3, 0.68, 0.08], [0, 0, -0.5]);
    if (d.ears === 'long') { h.both('matte', cap(0.085, 0.42), F, [0.15, 0.98, 0.06], [0.2, 0, -0.16]); h.both('matte', cap(0.045, 0.36), A, [0.15, 0.97, -0.005], [0.2, 0, -0.16]); }
    if (d.ears === 'eyes') { h.both('matte', sph(0.155, 16, 12), F, [0.2, 0.68, -0.08]); eye(0.2, 0.7, -0.19, 1.25); }
    if (d.ears === 'horns') { h.both('matte', cone(0.07, 0.34, 12), '#fff0cf', [0.2, 0.78, 0.1], [0.5, 0, -0.35]); for (let i = 0; i < 4; i++) h.add('matte', cone(0.07, 0.16, 4), A, [0, 0.76 - i * 0.12, 0.1 + i * 0.13], [0.4 + i * 0.35, 0, 0]); }
    if (d.ears === 'tuft') h.both('matte', cone(0.09, 0.3, 8), F, [0.24, 0.75, -0.02], [-0.1, 0, -0.55]);
    if (['vix', 'cinder', 'bamboo', 'sprocket', 'croak'].includes(d.id)) { /* racing goggles pushed up */ const y = d.ears === 'eyes' ? 0.5 : 0.62, z = d.ears === 'eyes' ? 0 : -0.26; if (d.ears !== 'eyes') { h.both('metal', tor(0.095, 0.028, 18), d.trim, [0.115, y, z - 0.03], [-0.65, 0, 0]); h.both('paint', cyl(0.09, 0.09, 0.02, 18), '#22303a', [0.115, y, z - 0.03], [Math.PI / 2 - 0.65, 0, 0]); h.add('matte', tor(r * 0.97, 0.03, 28), dark, [0, 0.52, 0.01], [Math.PI / 2 + 0.32, 0, 0], [1, 1, 1.4]); } }
  }
  const head = h.build(); head.position.set(0, 0.98, 0.16); head.scale.setScalar(d.cls === 'Light' ? 0.92 : 1.02); g.add(head); g.userData.head = head; return g;
}

export function buildKart(l) {
  const d = DRIVERS.find(x => x.id === l.driver), b = BODIES.find(x => x.id === l.body), t = TIRES.find(x => x.id === l.tires), gl = GLIDERS.find(x => x.id === l.glider);
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const main = { '#ffffff': '#ff3d1f', '#1f2530': '#1560ff', '#22262e': '#d5342a' }[d.suit] || d.suit, trim = d.trim === main || (d.id === 'nova') ? '#ffffff' : d.id === 'vix' ? '#ffd21f' : d.trim;
  body.add(chassis(b.shape, main, trim).build()); const dr = driver(d); body.add(dr);
  const wg = wheel(t), wheels = [], z = b.shape === 'needle' ? 1.12 : 0.98;
  for (const [x, zz] of [[-0.8, -z], [0.8, -z], [-0.84, z * 0.86], [0.84, z * 0.86]]) { const p = new THREE.Group(), tilt = new THREE.Group(), m = new THREE.Mesh(wg, MAT.matte); m.castShadow = true; const ring = new THREE.Mesh(ringGeo, ringMat); ring.scale.setScalar(t.r * 1.04); ring.visible = false; tilt.add(m, ring); p.add(tilt); p.position.set(x, t.r, zz); p.userData = { m, tilt, ring, front: zz < 0, x, y: t.r }; g.add(p); wheels.push(p); }
  const wing = glider(gl); wing.visible = false; body.add(wing);
  const fl = new THREE.Group(), ex = EXHAUST[b.shape]; for (const s of [1, -1]) { const f = new THREE.Mesh(flameGeo, flameMat); f.position.set(ex[0] * s, ex[1], ex[2]); fl.add(f); const c = new THREE.Mesh(flameGeo, flameCore); c.scale.set(0.55, 0.55, 0.6); f.add(c); } fl.visible = false; body.add(fl);
  g.userData = { body, driver: dr, head: dr.userData.head, wheels, wing, flames: fl, color: main, trim, ex }; return g;
}
const ringGeo = new THREE.TorusGeometry(1, 0.09, 8, 28); ringGeo.rotateY(Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#35c8ff').multiplyScalar(2.2), toneMapped: false });
const flameGeo = new THREE.ConeGeometry(0.17, 1.2, 12, 1, true); flameGeo.rotateX(Math.PI / 2); flameGeo.translate(0, 0, 0.6);
const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a14').multiplyScalar(2), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
const flameCore = flameMat.clone(); flameCore.color.set('#ffe9a8').multiplyScalar(2);

/* ------------------------------------------------------------------ items */
export function item(id) {
  const k = new Kit(), b = id.replace(/3$/, ''), D = '#17191c', M = '#c6cdd4';
  const oil = (p = [0, 0, 0]) => { k.add('paint', cyl(0.36, 0.36, 0.86, 22), '#ffb81c', [p[0], p[1] + 0.45, p[2]]); k.add('matte', cyl(0.375, 0.375, 0.26, 22), D, [p[0], p[1] + 0.45, p[2]]); for (const y of [0.05, 0.87]) k.add('metal', tor(0.36, 0.035, 24), M, [p[0], p[1] + y, p[2]], [Math.PI / 2, 0, 0]); k.add('matte', sph(0.12, 12, 10), D, [p[0] + 0.12, p[1] + 0.93, p[2]]); };
  const puck = (c, p = [0, 0, 0]) => { k.add('matte', cyl(0.5, 0.56, 0.26, 28), D, [p[0], p[1] + 0.2, p[2]]); k.add('paint', cyl(0.4, 0.5, 0.2, 28), c, [p[0], p[1] + 0.4, p[2]]); k.add('glow', tor(0.55, 0.05, 28), c, [p[0], p[1] + 0.22, p[2]], [Math.PI / 2, 0, 0], 1, 1.7); k.add('glow', cyl(0.14, 0.14, 0.03, 16), '#ffffff', [p[0], p[1] + 0.51, p[2]], [0, 0, 0], 1, 1.3); };
  const seek = (p = [0, 0, 0]) => { k.add('paint', sph(0.42, 22, 16), '#e8261c', [p[0], p[1] + 0.45, p[2]], [0, 0, 0], [1, 0.8, 1.25]); k.add('glow', sph(0.15, 14, 10), '#ffffff', [p[0], p[1] + 0.47, p[2] - 0.44], [0, 0, 0], 1, 1.5); k.add('metal', tor(0.2, 0.05, 18), M, [p[0], p[1] + 0.47, p[2] - 0.4]); for (const s of [1, -1]) k.add('paint', box(0.5, 0.06, 0.34, 0.03), D, [p[0] + s * 0.5, p[1] + 0.5, p[2] + 0.2], [0, s * 0.4, s * 0.35]); k.add('paint', box(0.06, 0.34, 0.3, 0.03), D, [p[0], p[1] + 0.82, p[2] + 0.28]); };
  const nitro = (c, p = [0, 0, 0]) => { k.add('paint', cap(0.3, 0.6), c, [p[0], p[1] + 0.62, p[2]]); k.add('metal', cyl(0.13, 0.17, 0.2, 14), M, [p[0], p[1] + 1.26, p[2]]); k.add('matte', cyl(0.22, 0.22, 0.05, 6), D, [p[0], p[1] + 1.38, p[2]]); k.add('glow', cyl(0.312, 0.312, 0.12, 22), '#ffffff', [p[0], p[1] + 0.62, p[2]], [0, 0, 0], 1, 1.1); };
  const tri = (f, r = 0.62) => { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; f([Math.sin(a) * r, 0, Math.cos(a) * r]); } };
  const three = id !== b;
  if (b === 'oil') three ? tri(oil, 0.5) : oil(); else if (b === 'puck') three ? tri(p => puck('#2fd05a', p), 0.68) : puck('#2fd05a'); else if (b === 'seek') three ? tri(seek, 0.66) : seek(); else if (b === 'nitro') three ? tri(p => nitro('#1f7bff', p), 0.4) : nitro('#1f7bff');
  else if (b === 'gold') { nitro('#ffb400'); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.add('glow', new THREE.OctahedronGeometry(0.09), '#ffe27a', [Math.sin(a) * 0.6, 0.4 + (i % 3) * 0.35, Math.cos(a) * 0.6], [0, 0, 0], 1, 1.8); } }
  else if (b === 'coin') { for (const [x, y] of [[-0.24, 0.55], [0.3, 0.75]]) { const c = cyl(0.42, 0.42, 0.1, 28); c.rotateX(Math.PI / 2); k.add('metal', c, '#ffc21f', [x, y, x]); k.add('metal', tor(0.4, 0.05, 28), '#ffdf70', [x, y, x]); k.add('metal', cone(0.16, 0.4, 3), '#ffe9a0', [x, y, x - 0.05]); } }
  else if (b === 'crown') { k.add('paint', sph(0.46, 24, 16), '#1b49ff', [0, 0.5, 0], [0, 0, 0], [1, 0.8, 1.15]); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; k.add('metal', cone(0.09, 0.3, 8), '#ffd23a', [Math.sin(a) * 0.36, 0.9, Math.cos(a) * 0.36], [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3]); } k.add('metal', tor(0.36, 0.06, 24), '#ffd23a', [0, 0.78, 0], [Math.PI / 2, 0, 0]); for (const s of [1, -1]) k.add('paint', plan([[0, -0.3], [s * 0.9, 0.1], [s * 0.8, 0.35], [0, 0.2]], 0.05, 0.02), '#eef3ff', [s * 0.3, 0.6, 0.1], [0, 0, s * 0.4]); k.both('glow', box(0.14, 0.07, 0.04, 0.02), '#ff3d1f', [0.14, 0.52, -0.52], [0, 0, -0.3], 1, 1.8); }
  else if (b === 'bomb') { k.add('paint', sph(0.48, 26, 18), '#1c2026', [0, 0.5, 0]); k.add('metal', cyl(0.16, 0.2, 0.18, 14), M, [0, 1.0, 0]); k.add('matte', cyl(0.03, 0.03, 0.3, 6), '#d8b27a', [0.05, 1.2, 0], [0, 0, -0.4]); k.add('glow', sph(0.09, 10, 8), '#ffb01f', [0.12, 1.36, 0], [0, 0, 0], 1, 2.2); k.add('glow', box(0.5, 0.22, 0.06, 0.04), '#ff2a1a', [0, 0.52, -0.46], [0, 0, 0], 1, 1.3); k.both('metal', cap(0.08, 0.12), '#ffb81c', [0.2, 0.05, -0.08], [Math.PI / 2, 0, 0]); }
  else if (b === 'star') { k.add('paint', new THREE.OctahedronGeometry(0.6), '#ffffff', [0, 0.75, 0], [0, 0.4, 0], [0.8, 1.15, 0.8]); k.add('glow', tor(0.72, 0.04, 40), '#ff4fd0', [0, 0.75, 0], [1.2, 0.3, 0], 1, 1.6); k.add('glow', tor(0.72, 0.04, 40), '#35e0ff', [0, 0.75, 0], [1.9, -0.4, 0], 1, 1.6); k.add('glow', tor(0.72, 0.04, 40), '#ffe14d', [0, 0.75, 0], [0.4, 0.9, 0], 1, 1.6); }
  else if (b === 'rail') { const g = new THREE.LatheGeometry([[0, -1], [0.16, -0.94], [0.36, -0.66], [0.46, -0.2], [0.46, 0.7], [0.36, 0.8], [0, 0.8]].map(p => new THREE.Vector2(p[0], p[1])).reverse(), 28); g.rotateX(Math.PI / 2); k.add('paint', g, '#23272e', [0, 0.55, 0]); k.add('metal', tor(0.46, 0.05, 28), '#ff3d1f', [0, 0.55, 0.1]); k.both('glow', box(0.16, 0.1, 0.1, 0.03), '#ffffff', [0.17, 0.72, -0.6], [0.4, 0, 0.25], 1, 1.4); for (let i = 0; i < 4; i++) k.add('paint', box(0.06, 0.4, 0.4, 0.02), '#ff3d1f', [Math.sin(i * Math.PI / 2 + 0.78) * 0.52, 0.55 + Math.cos(i * Math.PI / 2 + 0.78) * 0.52, 0.62], [0, 0, -(i * Math.PI / 2 + 0.78)]); }
  else if (b === 'ink') { k.add('matte', sph(0.42, 22, 16), '#7a4b28', [0, 0.72, 0], [0, 0, 0], [1, 1.05, 1]); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; k.add('matte', cap(0.1, 0.2 + (i % 2) * 0.16), '#7a4b28', [Math.sin(a) * 0.26, 0.28 - (i % 2) * 0.06, Math.cos(a) * 0.26]); } k.both('matte', sph(0.12, 12, 10), '#ffffff', [0.15, 0.82, -0.34]); k.both('matte', sph(0.06, 10, 8), D, [0.14, 0.82, -0.44]); k.add('metal', box(0.5, 0.1, 0.5, 0.04), M, [0, 1.2, 0]); k.both('matte', box(0.5, 0.03, 0.12, 0.01), D, [0.36, 1.3, 0], [0, 0.5, 0]); }
  else if (b === 'bolt') { const s = new THREE.Shape([[0.1, 1.5], [-0.42, 0.62], [-0.06, 0.62], [-0.22, 0], [0.42, 0.9], [0.06, 0.9], [0.34, 1.5]].map(p => new THREE.Vector2(...p))); k.add('glow', new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), '#ffd400', [0, 0, -0.1], [0, 0, 0], 1, 1.25); k.add('matte', tor(0.74, 0.05, 30), D, [0, 0.75, 0]); }
  else if (b === 'flare') { k.add('paint', box(0.26, 0.3, 0.95, 0.06), '#ff5a1f', [0, 0.85, -0.05]); const c = cyl(0.2, 0.2, 0.34, 18); c.rotateX(Math.PI / 2); k.add('metal', c, M, [0, 0.88, -0.62]); k.add('glow', sph(0.17, 14, 10), '#ffcf4a', [0, 0.88, -0.78], [0, 0, 0], 1, 2); k.add('matte', box(0.22, 0.6, 0.28, 0.07), D, [0, 0.48, 0.3], [0.25, 0, 0]); k.add('metal', tor(0.13, 0.03, 16), M, [0, 0.62, 0.02], [0, Math.PI / 2, 0]); }
  else if (b === 'rang') { for (const s of [1, -1]) { k.add('paint', box(0.32, 0.14, 1.15, 0.07), '#20c4b0', [s * 0.4, 0.6, 0.12], [0, s * -0.75, 0]); k.add('glow', box(0.1, 0.03, 0.8, 0.01), '#ffffff', [s * 0.44, 0.68, 0.16], [0, s * -0.75, 0], 1, 1.2); } }
  else if (b === 'chomp') { k.add('paint', new THREE.SphereGeometry(0.52, 24, 12, 0, 6.29, 0, Math.PI / 2), '#8a2be2', [0, 0.72, 0], [0.5, 0, 0]); k.add('paint', new THREE.SphereGeometry(0.52, 24, 12, 0, 6.29, 0, Math.PI / 2), '#8a2be2', [0, 0.62, 0], [Math.PI - 0.35, 0, 0]); k.add('matte', sph(0.44, 18, 12), '#ff4f6b', [0, 0.66, 0.02]); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; k.add('matte', cone(0.07, 0.2, 6), '#ffffff', [Math.sin(a) * 0.46, 0.86 - Math.abs(a) * 0.08, -Math.cos(a) * 0.42], [Math.PI, 0, 0]); k.add('matte', cone(0.07, 0.2, 6), '#ffffff', [Math.sin(a) * 0.46, 0.5, -Math.cos(a) * 0.42]); } k.both('matte', sph(0.12, 12, 10), '#ffffff', [0.2, 1.12, -0.14]); k.both('matte', sph(0.06, 10, 8), D, [0.2, 1.14, -0.24]); k.add('metal', cyl(0.1, 0.16, 0.3, 12), M, [0, 0.12, 0.1]); }
  else if (b === 'horn') { const c = new THREE.CylinderGeometry(0.62, 0.14, 0.8, 26, 1, true); c.rotateX(-Math.PI / 2); k.add('metal', c, '#e2473a', [0, 0.7, -0.2]); k.add('metal', tor(0.62, 0.05, 28), '#ffffff', [0, 0.7, -0.6]); k.add('matte', sph(0.12, 12, 10), D, [0, 0.7, -0.3]); k.add('paint', box(0.36, 0.36, 0.44, 0.1), D, [0, 0.7, 0.4]); for (const r of [0.3, 0.46]) k.add('glow', tor(r, 0.02, 24), '#35e0ff', [0, 0.7, -0.6 - r * 0.6], [0, 0, 0], 1, 1.6); }
  else if (b === 'rack8') { k.add('glow', tor(0.3, 0.09, 24), '#ffe14d', [0, 1.05, 0], [0, 0, 0], 1, 1.2); k.add('glow', tor(0.36, 0.09, 24), '#ffe14d', [0, 0.42, 0], [0, 0, 0], 1, 1.2); const c = ['#2fd05a', '#e8261c', '#1f7bff', '#ff4fd0', '#35e0ff', '#ffb81c', '#8a2be2', '#ffffff']; c.forEach((x, i) => { const a = i / 8 * 6.28; k.add('paint', sph(0.13, 12, 10), x, [Math.sin(a) * 0.85, 0.72 + Math.cos(a) * 0.75, 0]); }); }
  else if (b === 'ghost') { k.add('paint', sph(0.46, 24, 16, 0, 6.29, 0, 1.6), '#eef6ff', [0, 0.85, 0]); k.add('paint', cyl(0.46, 0.5, 0.5, 24), '#eef6ff', [0, 0.6, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; k.add('paint', sph(0.15, 12, 8), '#eef6ff', [Math.sin(a) * 0.36, 0.34, Math.cos(a) * 0.36]); } k.both('matte', sph(0.09, 12, 10), D, [0.16, 0.92, -0.42], [0, 0, 0], [1, 1.4, 0.6]); k.add('matte', sph(0.08, 10, 8), D, [0, 0.7, -0.47], [0, 0, 0], [1.3, 0.8, 0.5]); for (const r of [0.2, 0.34]) k.add('glow', tor(r, 0.025, 18, Math.PI), '#35e0ff', [0, 1.36, 0], [0, 0, 0], 1, 1.6); }
  return k.build();
}
export function drone() { const k = new Kit(); k.add('paint', box(0.9, 0.4, 0.9, 0.16), '#ffffff', [0, 0, 0]); k.add('glow', box(0.6, 0.12, 0.05, 0.03), '#ff3d1f', [0, 0.02, -0.46], [0, 0, 0], 1, 1.6); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.add('matte', cyl(0.05, 0.05, 1, 8), '#23272e', [x * 0.6, 0.1, z * 0.6], [0, 0, Math.PI / 2]); k.add('metal', tor(0.42, 0.035, 22), '#c6cdd4', [x * 0.95, 0.2, z * 0.7], [Math.PI / 2, 0, 0]); k.add('matte', cyl(0.38, 0.38, 0.01, 22), '#9aa3ac', [x * 0.95, 0.2, z * 0.7]); } k.both('metal', cyl(0.03, 0.03, 1.3, 6), '#c6cdd4', [0.3, -0.8, 0]); return k.build(); }
export function trophy() { const k = new Kit(), g = new THREE.LatheGeometry([[0, 0.5], [0.12, 0.5], [0.1, 0.8], [0.28, 0.95], [0.52, 1.3], [0.6, 1.8], [0.54, 1.8], [0.46, 1.35], [0, 1.05]].map(p => new THREE.Vector2(...p)), 36); k.add('metal', g, '#ffc21f'); k.both('metal', tor(0.28, 0.05, 20, Math.PI), '#ffc21f', [0.6, 1.5, 0], [0, 0, -Math.PI / 2]); k.add('matte', cyl(0.4, 0.5, 0.5, 28), '#17191c', [0, 0.25, 0]); k.add('metal', cyl(0.42, 0.42, 0.12, 28), '#ffdf70', [0, 0.28, 0]); return k.build(); }
