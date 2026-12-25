import * as THREE from 'three';

// 小積木雕塑：先用橢球（E）和膠囊（C）捏出外形、用 P 上色，再取樣成一格一格的小方塊。
// 相鄰同色的面會合併成大片（greedy meshing），所以看起來很細，三角形卻不多。
// 座標：x 往前、y 往上、z 往旁邊；造型左右對稱，只要寫 z ≥ 0 的那一邊。
export const E = (x, y, z, rx, ry, rz, c, p = 2.6) => ({ x, y, z, rx, ry, rz, c, p });
export const P = (x, y, z, rx, ry, rz, c, p = 2.6) => ({ x, y, z, rx, ry, rz, c, p, paint: true });
// 膠囊：a 點到 b 點，半徑 r0 → r1；fz 大於 1 會左右壓扁
export const C = (ax, ay, az, bx, by, bz, r0, r1, c, fz = 1) => ({ cap: true, ax, ay, az, bx, by, bz, r0, r1, c, fz });
// 一串點接成的膠囊
export function poly(pts, r0, r1, c, fz = 1) {
  const n = pts.length - 1;
  return pts.slice(1).map((b, i) => C(...pts[i], ...b, r0 + (r1 - r0) * (i / n), r0 + (r1 - r0) * ((i + 1) / n), c, fz));
}
export const scaled = (list, kx, ky = kx, kz = kx) => list.flat(3).filter(Boolean).map((s) => (s.cap
  ? { ...s, ax: s.ax * kx, bx: s.bx * kx, ay: s.ay * ky, by: s.by * ky, az: s.az * kz, bz: s.bz * kz, r0: s.r0 * kx, r1: s.r1 * kx }
  : { ...s, x: s.x * kx, rx: s.rx * kx, y: s.y * ky, ry: s.ry * ky, z: s.z * kz, rz: s.rz * kz }));

function hit(s, x, y, z, m) {
  if (s.cap) {
    const dx = s.bx - s.ax, dy = s.by - s.ay, dz = s.bz - s.az, l2 = dx * dx + dy * dy + dz * dz || 1e-9;
    const k = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy + (z - s.az) * dz) / l2));
    const r = Math.max(m, s.r0 + (s.r1 - s.r0) * k);
    const ex = x - s.ax - dx * k, ey = y - s.ay - dy * k, ez = (z - s.az - dz * k) * s.fz;
    return ex * ex + ey * ey + ez * ez <= r * r;
  }
  const a = Math.abs(x - s.x) / Math.max(m, s.rx), b = Math.abs(y - s.y) / Math.max(m, s.ry), c = Math.abs(z - s.z) / Math.max(m, s.rz);
  if (a > 1 || b > 1 || c > 1) return false;
  return Math.pow(a, s.p) + Math.pow(b, s.p) + Math.pow(c, s.p) <= 1;
}

// 顏色都寫在頂點色裡，整個動物共用這一份材質
export const VOX = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, metalness: 0, flatShading: true, vertexColors: true });
const tmp = new THREE.Color();

// u：一格的大小；fn(x, y, z, 目前顏色)：最後再改一次顏色（條紋、斑點）；sym = false 時不做左右對稱
export function sculpt(u, shapes, fn = null, sym = true) {
  shapes = shapes.flat(3).filter(Boolean);
  const m = u * 0.52, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const s of shapes) if (!s.paint) {
    const r = Math.max(m, s.r0 || 0, s.r1 || 0);
    const box = s.cap
      ? [[Math.min(s.ax, s.bx) - r, Math.max(s.ax, s.bx) + r], [Math.min(s.ay, s.by) - r, Math.max(s.ay, s.by) + r], [Math.min(s.az, s.bz) - r, Math.max(s.az, s.bz) + r]]
      : [[s.x - Math.max(m, s.rx), s.x + Math.max(m, s.rx)], [s.y - Math.max(m, s.ry), s.y + Math.max(m, s.ry)], [s.z - Math.max(m, s.rz), s.z + Math.max(m, s.rz)]];
    box.forEach(([a, b], i) => { lo[i] = Math.min(lo[i], a); hi[i] = Math.max(hi[i], b); });
  }
  if (sym) { hi[2] = Math.max(hi[2], -lo[2]); lo[2] = -hi[2]; }
  const o = lo.map((v) => Math.floor(v / u) - 1), n = hi.map((v, i) => Math.ceil(v / u) + 1 - o[i]);
  const [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k);
  const grid = new Uint16Array(nx * ny * nz), pal = [null], ids = new Map();
  const idOf = (c) => { if (!ids.has(c)) { ids.set(c, pal.length); pal.push(c); } return ids.get(c); };
  const pos = (i, a) => (i + o[a] + 0.5) * u;
  const solid = shapes.filter((s) => !s.paint), paint = shapes.filter((s) => s.paint);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = pos(i, 0), y = pos(j, 1), z = sym ? Math.abs(pos(k, 2)) : pos(k, 2);
    for (let q = solid.length - 1; q >= 0; q--) if (hit(solid[q], x, y, z, m)) { grid[at(i, j, k)] = idOf(solid[q].c); break; }
  }
  const get = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : grid[at(i, j, k)]);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const g = grid[at(i, j, k)];
    if (!g || (get(i - 1, j, k) && get(i + 1, j, k) && get(i, j - 1, k) && get(i, j + 1, k) && get(i, j, k - 1) && get(i, j, k + 1))) continue;
    const x = pos(i, 0), y = pos(j, 1), rz = pos(k, 2), z = sym ? Math.abs(rz) : rz;
    let c = pal[g];
    for (const s of paint) if (hit(s, x, y, z, 0)) c = s.c;
    if (fn) c = fn(x, y, rz, c) || c;
    grid[at(i, j, k)] = idOf(c);
  }
  // 六個方向各掃一遍，把同色的面併成長方形
  const P3 = [], N3 = [], C3 = [], rgb = pal.map((c) => c && tmp.set(c).toArray());
  for (let d = 0; d < 3; d++) {
    const a = (d + 1) % 3, b = (d + 2) % 3, mask = new Uint16Array(n[a] * n[b]), q = [0, 0, 0];
    for (const dir of [1, -1]) for (let s = 0; s < n[d]; s++) {
      for (let v = 0; v < n[b]; v++) for (let w = 0; w < n[a]; w++) {
        q[d] = s; q[a] = w; q[b] = v;
        const g = get(...q);
        q[d] = s + dir;
        mask[w + v * n[a]] = g && !get(...q) ? g : 0;
      }
      for (let v = 0; v < n[b]; v++) for (let w = 0; w < n[a];) {
        const g = mask[w + v * n[a]];
        if (!g) { w++; continue; }
        let W = 1, H = 1;
        while (w + W < n[a] && mask[w + W + v * n[a]] === g) W++;
        grow: while (v + H < n[b]) { for (let k = 0; k < W; k++) if (mask[w + k + (v + H) * n[a]] !== g) break grow; H++; }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[w + x + (v + y) * n[a]] = 0;
        const c = (dw, dv) => { const p = []; p[d] = (s + o[d] + (dir > 0 ? 1 : 0)) * u; p[a] = (w + dw + o[a]) * u; p[b] = (v + dv + o[b]) * u; return p; };
        const p0 = c(0, 0), p1 = c(W, 0), p2 = c(W, H), p3 = c(0, H), nn = [0, 0, 0];
        nn[d] = dir;
        for (const p of dir > 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2]) { P3.push(...p); N3.push(...nn); C3.push(...rgb[g]); }
        w += W;
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3));
  const mesh = new THREE.Mesh(geo, VOX);
  mesh.castShadow = true;
  const ix = (v, a) => Math.floor(v / u) - o[a];
  // 眼睛要貼在表面：從外面往內找第一格
  mesh.userData.sideZ = (x, y) => { for (let k = nz - 1; k >= 0; k--) if (get(ix(x, 0), ix(y, 1), k)) return (k + o[2] + 1) * u; return 0; };
  mesh.userData.frontX = (y, z) => { for (let i = nx - 1; i >= 0; i--) if (get(i, ix(y, 1), ix(z, 2))) return (i + o[0] + 1) * u; return 0; };
  return mesh;
}

// —— 花紋 ——
const hash = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
// 每一格隨機挑一個中心點，回傳最近和第二近的距離（長頸鹿的網紋、豹斑、龜殼都用這個）
export function cells(x, y, z, size) {
  x /= size; y /= size; z /= size;
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  let d1 = 9, d2 = 9, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const a = X + i, b = Y + j, c = Z + k;
    const d = Math.hypot(a + 0.2 + hash(a, b, c) * 0.6 - x, b + 0.2 + hash(b, c, a) * 0.6 - y, c + 0.2 + hash(c, a, b) * 0.6 - z);
    if (d < d1) { d2 = d1; d1 = d; id = hash(a + 5, b, c); } else if (d < d2) d2 = d;
  }
  return [d1, d2, id];
}
