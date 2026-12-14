// 景阳冈地形：一条从冈下酒馆上到冈顶青石的黄土山道，全部由代码生成。
// 约定：+Z 是来路（南，冈下），-Z 是冈顶（北）。高度函数是唯一的地形来源，
// 所有地物、角色的落脚高度都从 terrainH(x, z) 取，保证不悬空不陷地。
import * as THREE from 'three';

const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

export const ROAD_HALF = 1.5;      // 山道半宽
const ROAD_BLEND = 3.4;            // 路肩到自然坡面的过渡带宽

// ---------------------------------------------------------------- 地物位置
export const SPOT = {
  tavern:    { x: 15, z: 36, rot: -Math.PI / 2 },   // 酒馆：正面朝西，面向山道
  shrine:    { x: 12, z: -18, rot: -Math.PI / 2 },  // 败落山神庙：正面朝西
  stone:     { x: -11.5, z: -49 },                  // 光挞挞大青石
  deadTree:  { x: -5.7, z: -52.4 },                 // 打折哨棒的那棵枯树
};

// 山道中线控制点 [x, z]：冈下平路 → 酒馆门前 → 盘山上冈 → 山神庙 → 乱树林 → 青石
const CTRL = [[0, 92], [0, 74], [1.5, 58], [5, 45], [7, 34], [5, 23], [-1, 14], [-8, 5],
  [-9.5, -5], [-4, -13], [4, -19], [8, -27], [5, -36], [-1, -43], [-3, -52], [-2.5, -62]];

// ---------------------------------------------------------------- 高度
function baseH(x, z) {
  let h = 11.5 * smooth(62, -44, z);                                   // 上冈：约 90 m 路升 11.5 m
  h += 1.5 * Math.sin(x * 0.05 + 1.3) * Math.sin(z * 0.045 + 0.4);     // 大起伏
  h += 0.7 * Math.sin(x * 0.13 + z * 0.09 + 2.0);
  h += 0.22 * Math.sin(x * 0.31 - z * 0.27);                           // 小土包
  h += 13 * smooth(34, 130, Math.abs(x));                              // 两侧山壁夹出谷道
  h += 10 * smooth(-62, -150, z);                                      // 冈后继续起山
  return h;
}

// 地物脚下要压平，否则房子一半悬空一半埋土
const PADS = [['tavern', 9.5, 5], ['shrine', 4.6, 3], ['stone', 5, 3.5]]
  .map(([k, r, b]) => ({ ...SPOT[k], r, b, y: baseH(SPOT[k].x, SPOT[k].z) }));

function padH(x, z) {
  let h = baseH(x, z);
  for (const p of PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + p.b) h = lerp(p.y, h, smooth(p.r, p.r + p.b, d));
  }
  return h;
}

// ---------------------------------------------------------------- 山道中线
const curve = new THREE.CatmullRomCurve3(CTRL.map(([x, z]) => new THREE.Vector3(x, 0, z)));
export const PATH_LEN = curve.getLength();
const N = 480;
const spaced = curve.getSpacedPoints(N);
const PX = new Float32Array(N + 1), PZ = new Float32Array(N + 1), PY = new Float32Array(N + 1);
for (let i = 0; i <= N; i++) { PX[i] = spaced[i].x; PZ[i] = spaced[i].z; PY[i] = padH(PX[i], PZ[i]); }

const _near = { d: 0, y: 0, i: 0 };
/** 到山道中线的距离、该处路面高度、最近采样下标。 */
export function nearestPath(x, z) {
  let best = 1e12, bi = 0;
  for (let i = 0; i <= N; i++) { const dx = PX[i] - x, dz = PZ[i] - z, d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; bi = i; } }
  // 投影到相邻两段上，取真正的点到线段距离（否则路缘会有采样间距的锯齿）
  let bd = Math.sqrt(best), by = PY[bi];
  for (const i of [bi - 1, bi]) {
    if (i < 0 || i >= N) continue;
    const ax = PX[i], az = PZ[i], bx = PX[i + 1], bz = PZ[i + 1];
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
    const k = Math.min(Math.max(((x - ax) * ex + (z - az) * ez) / l2, 0), 1);
    const d = Math.hypot(x - (ax + ex * k), z - (az + ez * k));
    if (d < bd) { bd = d; by = lerp(PY[i], PY[i + 1], k); }
  }
  _near.d = bd; _near.y = by; _near.i = bi;
  return _near;
}

/** 地形高度。路面上等于路面高度，路肩外过渡到自然坡面。 */
export function terrainH(x, z) {
  const b = padH(x, z);
  const n = nearestPath(x, z);
  return lerp(n.y, b, smooth(ROAD_HALF, ROAD_HALF + ROAD_BLEND, n.d));
}
export const roadDist = (x, z) => nearestPath(x, z).d;

/** 沿山道走 s 米处的位置与切向（tx, tz 已归一化）。 */
export function pathAt(s, out = {}) {
  const u = Math.min(Math.max(s / PATH_LEN, 0), 1) * N;
  const i = Math.min(Math.floor(u), N - 1), k = u - i;
  const dx = PX[i + 1] - PX[i], dz = PZ[i + 1] - PZ[i], l = Math.hypot(dx, dz) || 1;
  out.x = lerp(PX[i], PX[i + 1], k); out.z = lerp(PZ[i], PZ[i + 1], k);
  out.y = lerp(PY[i], PY[i + 1], k);
  out.tx = dx / l; out.tz = dz / l;
  return out;
}
/** 离 (x, z) 最近的山道里程（米）。 */
export function sNear(x, z) { return nearestPath(x, z).i / N * PATH_LEN; }

// ---------------------------------------------------------------- 地表网格
/**
 * 黄土台地：顶点色承担色相（枯黄草 / 黄土 / 乱石），贴图只提供灰度细节。
 * 《水浒传》原诗：「焰焰满川枫叶赤，纷纷遍地草芽黄」——十月深秋，草是黄的。
 */
export function buildGround(detailMap) {
  const SIZE = 340, SEG = 220;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -10);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const cDry = new THREE.Color('#a8924f'), cDry2 = new THREE.Color('#85733d');
  const cEarth = new THREE.Color('#8f7350'), cRock = new THREE.Color('#7b776c');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, terrainH(x, z));
    const d = roadDist(x, z);
    const dirt = 1 - smooth(ROAD_HALF * 0.8, ROAD_HALF + 2.6, d);
    const n = 0.5 + 0.5 * Math.sin(x * 0.41 + z * 0.37) * Math.sin(x * 0.19 - z * 0.23);
    c.copy(cDry).lerp(cDry2, n);
    c.lerp(cRock, smooth(0.72, 0.95, 0.5 + 0.5 * Math.sin(x * 0.07 + 1.0) * Math.sin(z * 0.06 - 0.5)) * 0.6);
    c.lerp(cEarth, dirt * 0.92);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detailMap, roughness: 0.96 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true; mesh.name = 'ground';
  return mesh;
}

/** 山道路面：沿中线铺的一条带子，贴图两端透明渐隐，接缝看不出硬边。 */
export function buildRoad(roadMap) {
  const half = ROAD_HALF + 0.75, pos = [], uv = [], idx = [];
  const p = {};
  for (let i = 0; i <= N; i++) {
    const a = Math.max(i - 1, 0), b = Math.min(i + 1, N);
    const tx = PX[b] - PX[a], tz = PZ[b] - PZ[a], l = Math.hypot(tx, tz) || 1;
    const nx = -tz / l, nz = tx / l, y = PY[i] + 0.05;
    pos.push(PX[i] + nx * half, y, PZ[i] + nz * half, PX[i] - nx * half, y, PZ[i] - nz * half);
    const v = (i / N) * PATH_LEN / 3.2;
    uv.push(0, v, 1, v);
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: roadMap, transparent: true, depthWrite: false, roughness: 1,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'road';
  return mesh;
}
