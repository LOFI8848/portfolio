/* 高山村 · 实景三维
   数据：高德卫星影像（地表）+ AWS Terrarium DEM（地形）+ 影像解译建筑体块
*/
import * as THREE from 'three';
import { OrbitControls } from './lib/controls/OrbitControls.js';

const S = window.SCENE;
const W = S.meta.width, H = S.meta.height;
const DEM_MIN = S.meta.dem[0], DEM_MAX = S.meta.dem[1];
const GW = 640, GH = 542;

const $ = (id) => document.getElementById(id);
const setProgress = (p, msg) => {
  $('bar').firstElementChild.style.width = (p * 100).toFixed(0) + '%';
  if (msg) $('loadMsg').textContent = msg;
};

/* ---------------- 渲染器 / 场景 ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.10;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const FOG_COLOR = new THREE.Color('#c2d2df');
scene.fog = new THREE.Fog(FOG_COLOR, W * 0.42, W * 2.3);

const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 1, 24000);
camera.position.set(0, W * 0.42, W * 0.52);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 30;
controls.maxDistance = W * 2.4;

/* ---------------- 天空 ---------------- */
const skyGeo = new THREE.SphereGeometry(11000, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    top: { value: new THREE.Color('#2a6db8') },
    mid: { value: new THREE.Color('#8cbcd9') },
    bot: { value: new THREE.Color('#e7e3d8') }
  },
  vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 top,mid,bot; varying vec3 vP;
    void main(){ float h = normalize(vP).y;
      vec3 c = h > 0.06 ? mix(mid, top, pow(smoothstep(0.06,0.75,h),0.85))
                        : mix(bot, mid, smoothstep(-0.16,0.06,h));
      gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
    }`
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

/* 由天空生成环境贴图，供水面等反射使用 */
let ENV_TEX = null;
function bakeSkyEnv() {
  if (ENV_TEX) return ENV_TEX;
  const pm = new THREE.PMREMGenerator(renderer);
  pm.compileEquirectangularShader();
  const tmp = new THREE.Scene();
  tmp.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat.clone()));
  const rt = pm.fromScene(tmp, 0, 1, 500);
  ENV_TEX = rt.texture;
  pm.dispose();
  return ENV_TEX;
}

/* ---------------- 光照 ---------------- */
const sun = new THREE.DirectionalLight(0xfff2dd, 2.35);
const hemi = new THREE.HemisphereLight(0xbfd8f0, 0x6b6455, 0.72);
scene.add(sun, hemi, new THREE.AmbientLight(0xffffff, 0.14));

sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
const R = W * 0.62;
sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = W * 3;
sun.shadow.bias = -0.0009;
sun.shadow.normalBias = 1.2;

function setSun(elevDeg, azimDeg) {
  const e = THREE.MathUtils.degToRad(elevDeg), a = THREE.MathUtils.degToRad(azimDeg);
  const d = W * 1.1;
  sun.position.set(Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d, -Math.cos(a) * Math.cos(e) * d);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
  const warm = THREE.MathUtils.clamp(elevDeg / 70, 0, 1);
  sun.color.setRGB(1, 0.9 + 0.07 * warm, 0.72 + 0.24 * warm);
  sun.intensity = 1.1 + 1.5 * warm;
  hemi.intensity = 0.42 + 0.36 * warm;
  scene.fog.color.setRGB(
    0.70 + 0.03 * warm, 0.79 + 0.02 * warm, 0.84 + 0.01 * warm);
}

/* ---------------- 载入高程图 ---------------- */
function loadImage(url) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('load fail ' + url));
    im.src = url;
  });
}

/* 直接走 fetch + ImageBitmap：比 ImageLoader 可靠，且无 CORS 变数 */
async function loadTexture(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
  const blob = await r.blob();
  let bmp;
  try {
    bmp = await createImageBitmap(blob, { imageOrientation: 'flipY' });
  } catch (e) {
    bmp = await createImageBitmap(blob);
  }
  const tex = new THREE.Texture(bmp);
  tex.needsUpdate = true;
  return tex;
}

let hm = null;
async function loadHeights() {
  const im = await loadImage('./data/heightmap.png');
  const c = document.createElement('canvas');
  c.width = GW; c.height = GH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(im, 0, 0, GW, GH);
  const d = ctx.getImageData(0, 0, GW, GH).data;
  hm = new Float32Array(GW * GH);
  for (let i = 0; i < GW * GH; i++) hm[i] = d[i * 4] / 255;
}

/* 局部米制坐标 -> 高程（真实米） */
function sampleH(x, z) {
  const u = (x + W / 2) / W, v = (z + H / 2) / H;
  const i = Math.min(GW - 1, Math.max(0, Math.round(u * (GW - 1))));
  const j = Math.min(GH - 1, Math.max(0, Math.round(v * (GH - 1))));
  return DEM_MIN + hm[j * GW + i] * (DEM_MAX - DEM_MIN);
}

/* ---------------- 地形 ---------------- */
let terrain = null, terrainGeo = null;
const basePos = new WeakMap();
let exaggeration = 2.6;

function buildTerrain(tex) {
  terrainGeo = new THREE.PlaneGeometry(W, H, GW - 1, GH - 1);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const base = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = sampleH(x, z);
    base[i] = h;
    pos.setY(i, h * exaggeration);
  }
  pos.needsUpdate = true;
  terrainGeo.setAttribute('__base', new THREE.BufferAttribute(base, 1));
  terrainGeo.computeVertexNormals();

  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, color: new THREE.Color(1.14, 1.13, 1.08), roughness: 0.94, metalness: 0.0
  });
  terrain = new THREE.Mesh(terrainGeo, mat);
  terrain.receiveShadow = true;
  scene.add(terrain);
}

function applyExaggeration(v) {
  exaggeration = v;
  const pos = terrainGeo.attributes.position;
  const base = terrainGeo.attributes.__base.array;
  for (let i = 0; i < pos.count; i++) pos.setY(i, base[i] * v);
  pos.needsUpdate = true;
  terrainGeo.computeVertexNormals();
  remapVertical();
}

/* ---------------- 建筑 ---------------- */
let bldMesh = null;
const verticalGroups = [];   // {mesh, baseH}

/* 颜色一律按 sRGB 语义定义，交由 ColorManagement 转到线性工作空间 */
const S8 = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);

/* 屋顶原始色（0-255 数组），兼容历史 '#rrggbb' 写法 */
function imgRoofColor(b) {
  const c = b.c;
  if (Array.isArray(c)) return S8(c[0] / 255, c[1] / 255, c[2] / 255);
  if (typeof c === 'string' && c[0] === '#' && c.length === 7) {
    return S8(parseInt(c.substr(1, 2), 16) / 255, parseInt(c.substr(3, 2), 16) / 255, parseInt(c.substr(5, 2), 16) / 255);
  }
  return S8(0.5, 0.5, 0.5);
}

/* 建筑：墙面 + 坡屋顶（四坡/歇山式）+ 出檐
   顶面取影像屋顶色、墙面为灰白民居色；全部手工生成三角面，避免 ExtrudeGeometry 的平顶"方块感" */
function buildBuildings() {
  const P = [], C = [];
  const tri = (a, b, c, col) => {
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) C.push(col.r, col.g, col.b);
  };
  let count = 0;

  for (const b of S.buildings) {
    const pts = b.p;
    if (!pts || pts.length < 3) continue;
    const n = pts.length;
    const h = Math.max(2.4, b.h);

    let cx = 0, cz = 0;
    for (const p of pts) { cx += p[0]; cz += p[1]; }
    cx /= n; cz /= n;
    const gy = sampleH(cx, cz) * exaggeration - 0.9;

    // 逐栋扰动，避免成片同色
    const seed = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1;
    const wall = S8(0.660 + seed * 0.06, 0.645 + seed * 0.06, 0.610 + seed * 0.06);
    const wallLow = wall.clone().multiplyScalar(0.64);

    // 屋面：石板灰瓦为主调，混入卫星影像的实际屋顶色相；大面积设施用浅灰金属顶
    let roof;
    if (b.a > 1500) {
      roof = S8(0.70 + seed * 0.05, 0.715 + seed * 0.05, 0.705 + seed * 0.05);
    } else {
      const img = imgRoofColor(b);
      const slate = S8(0.400 + seed * 0.115, 0.412 + seed * 0.115, 0.425 + seed * 0.115);
      roof = slate.lerp(img, 0.22);
    }
    const cap = roof.clone().multiplyScalar(1.06);
    const soffit = wallLow.clone().multiplyScalar(0.40);   // 檐下暗面

    // 平均半径 -> 出檐量（海南民居出檐明显，是写实的关键线索）
    let rr = 0;
    for (const p of pts) rr += Math.hypot(p[0] - cx, p[1] - cz);
    rr /= n;
    const eo = 1 + 0.42 / Math.max(rr, 0.8);

    const k = 0.62;                                   // 屋脊收分
    const rh = Math.min(1.5, Math.max(0.5, 0.135 * Math.sqrt(Math.max(b.a, 24))));
    const y0 = gy + h, y1 = y0 + rh;

    for (let i = 0; i < n; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % n];
      const ax = p0[0], az = p0[1], bx = p1[0], bz = p1[1];
      // 墙体（下暗上亮，模拟环境遮蔽）
      tri([ax, gy, az], [bx, gy, bz], [bx, y0, bz], wallLow);
      tri([ax, gy, az], [bx, y0, bz], [ax, y0, az], wall);
      // 出檐外沿
      const eax = cx + (ax - cx) * eo, eaz = cz + (az - cz) * eo;
      const ebx = cx + (bx - cx) * eo, ebz = cz + (bz - cz) * eo;
      // 檐下底板
      tri([ax, y0, az], [eax, y0, eaz], [ebx, y0, ebz], soffit);
      tri([ax, y0, az], [ebx, y0, ebz], [bx, y0, bz], soffit);
      // 屋面：檐口外沿 -> 屋脊
      const q0x = cx + (ax - cx) * k, q0z = cz + (az - cz) * k;
      const q1x = cx + (bx - cx) * k, q1z = cz + (bz - cz) * k;
      tri([eax, y0, eaz], [q0x, y1, q0z], [q1x, y1, q1z], roof);
      tri([eax, y0, eaz], [q1x, y1, q1z], [ebx, y0, ebz], roof);
      // 屋脊顶盖
      tri([cx, y1, cz], [q0x, y1, q0z], [q1x, y1, q1z], cap);
    }
    count++;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.80, metalness: 0.03,
    flatShading: true, side: THREE.DoubleSide
  });
  bldMesh = new THREE.Mesh(g, mat);
  bldMesh.castShadow = true;
  bldMesh.receiveShadow = true;
  scene.add(bldMesh);
  return count;
}

/* ---------------- 水面 ---------------- */
let waterMesh = null;
function buildWater() {
  const geos = [];
  for (const w of S.waters) {
    if (w.a < 900) continue;
    const sp = new THREE.Shape();
    sp.moveTo(w.p[0][0], -w.p[0][1]);
    for (let i = 1; i < w.p.length; i++) sp.lineTo(w.p[i][0], -w.p[i][1]);
    sp.closePath();
    const g = new THREE.ShapeGeometry(sp, 1);
    g.rotateX(-Math.PI / 2);
    // 水面取该区块地形最低点略上
    let lo = Infinity;
    for (const p of w.p) lo = Math.min(lo, sampleH(p[0], p[1]));
    g.translate(0, lo * exaggeration + 0.35, 0);
    geos.push(g);
  }
  if (!geos.length) return 0;
  let vc = 0, ic = 0;
  for (const g of geos) { vc += g.attributes.position.count; ic += g.index ? g.index.count : 0; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3);
  const idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    vo += n; io += gi.length;
    g.dispose();
  }
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  mg.setIndex(new THREE.BufferAttribute(idx, 1));

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x40584f, roughness: 0.10, metalness: 0.0,
    envMap: bakeSkyEnv(), envMapIntensity: 1.35,
    clearcoat: 0.85, clearcoatRoughness: 0.06,
    transparent: true, opacity: 0.74, side: THREE.DoubleSide
  });
  waterMesh = new THREE.Mesh(mg, mat);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  return geos.length;
}

/* ---------------- 树木 ---------------- */
let treeMesh = null;
function buildTrees() {
  // 低多边形圆冠 + 树干；统一转非索引，避免"索引几何按顶点序拼接"导致的破面
  const nz = (g) => (g.index ? g.toNonIndexed() : g);
  const crownG = nz(new THREE.IcosahedronGeometry(1.0, 1));
  crownG.scale(1.0, 0.92, 1.0);
  crownG.translate(0, 3.05, 0);
  const trunkG = nz(new THREE.CylinderGeometry(0.14, 0.24, 2.6, 5, 1, false));
  trunkG.translate(0, 1.3, 0);

  const cP = crownG.attributes.position.array, tP = trunkG.attributes.position.array;
  const cv = cP.length / 3, tv = tP.length / 3;
  const n = S.trees.length;
  const pos = new Float32Array((n * (cv + tv)) * 3);
  const col = new Float32Array((n * (cv + tv)) * 3);
  const GREENS = [
    [0.075, 0.150, 0.045], [0.098, 0.184, 0.060], [0.058, 0.122, 0.036],
    [0.116, 0.208, 0.074], [0.086, 0.166, 0.052]
  ];
  const trunkC = new THREE.Color(0.052, 0.034, 0.022);
  let o = 0;
  for (let i = 0; i < n; i++) {
    const [tx, tz, sc] = S.trees[i];
    const ty = sampleH(tx, tz) * exaggeration - 0.15;
    const gr = GREENS[(i * 7 + ((sc * 100) | 0)) % GREENS.length];
    const sh = 0.78 + ((i * 37) % 11) / 11 * 0.42;
    for (let k = 0; k < cv; k++) {
      pos[o * 3] = tx + cP[k * 3] * sc * 1.55;
      pos[o * 3 + 1] = ty + cP[k * 3 + 1] * sc;
      pos[o * 3 + 2] = tz + cP[k * 3 + 2] * sc * 1.55;
      col[o * 3] = gr[0] * sh; col[o * 3 + 1] = gr[1] * sh; col[o * 3 + 2] = gr[2] * sh;
      o++;
    }
    for (let k = 0; k < tv; k++) {
      pos[o * 3] = tx + tP[k * 3] * sc;
      pos[o * 3 + 1] = ty + tP[k * 3 + 1] * sc;
      pos[o * 3 + 2] = tz + tP[k * 3 + 2] * sc;
      col[o * 3] = trunkC.r; col[o * 3 + 1] = trunkC.g; col[o * 3 + 2] = trunkC.b;
      o++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, flatShading: true });
  treeMesh = new THREE.Mesh(g, mat);
  treeMesh.castShadow = true;
  scene.add(treeMesh);
  return n;
}

/* ---------------- 道路（OSM 实测路网） ---------------- */
let roadMesh = null;
function buildRoads() {
  const list = S.roads || [];
  if (!list.length) return 0;
  const P = [], C = [];
  const tri = (a, b, c, col) => {
    P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) C.push(col.r, col.g, col.b);
  };
  const lift = 0.09;                                  // 抬离地形避免 z-fighting
  const asphalt = S8(0.148, 0.148, 0.152);
  const asphalt2 = S8(0.196, 0.194, 0.198);
  const shoulder = S8(0.298, 0.292, 0.286);
  let segs = 0;

  for (const r of list) {
    const pts = r.p;
    const hw = r.w / 2;
    const major = hw >= 6;
    const road = major ? asphalt2 : asphalt;
    // 沿中心线左右放样
    const L = [], R = [];
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0], z = pts[i][1];
      const pv = pts[Math.max(0, i - 1)], nx = pts[Math.min(pts.length - 1, i + 1)];
      let dx = nx[0] - pv[0], dz = nx[1] - pv[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len; dz /= len;
      const nxv = -dz, nzv = dx;                      // 左法线
      L.push([x + nxv * hw, z + nzv * hw]);
      R.push([x - nxv * hw, z - nzv * hw]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = [(L[i][0] + R[i][0]) / 2, 0, (L[i][1] + R[i][1]) / 2];
      const y0 = sampleH(p0[0], p0[2]) * exaggeration + lift;
      const j = i + 1;
      const p1 = [(L[j][0] + R[j][0]) / 2, 0, (L[j][1] + R[j][1]) / 2];
      const y1 = sampleH(p1[0], p1[2]) * exaggeration + lift;
      const a0 = [L[i][0], y0, L[i][1]], b0 = [R[i][0], y0, R[i][1]];
      const a1 = [L[j][0], y1, L[j][1]], b1 = [R[j][0], y1, R[j][1]];
      tri(a0, b0, b1, road);
      tri(a0, b1, a1, road);
      // 两侧路肩土带，软化硬边
      const sh0 = [(L[i][0] + p0[0]) / 2, y0 - 0.02, (L[i][1] + p0[2]) / 2];
      const sh1 = [(R[i][0] + p0[0]) / 2, y0 - 0.02, (R[i][1] + p0[2]) / 2];
      const sh2 = [(L[j][0] + p1[0]) / 2, y1 - 0.02, (L[j][1] + p1[2]) / 2];
      tri(a0, sh0, sh2, shoulder);
      tri(sh2, a1, a0, shoulder);
      segs++;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.86, metalness: 0.0,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2
  });
  roadMesh = new THREE.Mesh(g, mat);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);
  return segs;
}

/* ---------------- 道路名标注 ---------------- */
let labelGroup = null;
function buildRoadLabels() {
  const list = (S.roads || []).filter(r => r.n && r.w >= 6);
  if (!list.length) return 0;
  labelGroup = new THREE.Group();
  const seen = new Set();
  for (const r of list) {
    if (seen.has(r.n)) continue;
    seen.add(r.n);
    const m = r.p[Math.floor(r.p.length / 2)];
    const cv = document.createElement('canvas');
    const ctx = cv.getContext('2d');
    const fs = 64;
    ctx.font = `600 ${fs}px "Microsoft YaHei", sans-serif`;
    const tw = ctx.measureText(r.n).width;
    cv.width = Math.ceil(tw + fs * 1.1);
    cv.height = Math.ceil(fs * 1.7);
    const c2 = cv.getContext('2d');
    c2.font = `600 ${fs}px "Microsoft YaHei", sans-serif`;
    c2.textAlign = 'center';
    c2.textBaseline = 'middle';
    c2.lineWidth = 9;
    c2.strokeStyle = 'rgba(255,255,255,0.92)';
    c2.strokeText(r.n, cv.width / 2, cv.height / 2);
    c2.fillStyle = '#28405c';
    c2.fillText(r.n, cv.width / 2, cv.height / 2);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false
    }));
    const hgt = Math.max(18, W * 0.017);
    sp.scale.set(hgt * cv.width / cv.height, hgt, 1);
    sp.position.set(m[0], sampleH(m[0], m[1]) * exaggeration + 11, m[1]);
    sp.renderOrder = 20;
    labelGroup.add(sp);
  }
  scene.add(labelGroup);
  return labelGroup.children.length;
}

/* 地形夸张变化时，把建筑/树/水重新贴合 */
function remapVertical() {
  if (bldMesh) { scene.remove(bldMesh); bldMesh.geometry.dispose(); }
  if (treeMesh) { scene.remove(treeMesh); treeMesh.geometry.dispose(); }
  if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); }
  if (roadMesh) { scene.remove(roadMesh); roadMesh.geometry.dispose(); }
  if (labelGroup) { scene.remove(labelGroup); labelGroup.traverse(o => { if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); }
  buildRoads(); buildBuildings(); buildTrees(); buildWater(); buildRoadLabels();
  applyToggles();
}

/* ---------------- 视图预设 ---------------- */
const VIEWS = {
  overview: () => ({ p: [W * 0.30, W * 0.26, W * 0.42], t: [0, 15, 0] }),
  village: () => ({ p: [70, 105, 285], t: [-15, 5, 15] }),
  lake: () => ({ p: [-70, 92, 320], t: [-190, 2, -50] }),
  aerial: () => ({ p: [0, Math.max(W, H) * 1.06, 0.001], t: [0, 0, 0] })
};
let flying = null;
function goView(name) {
  const v = VIEWS[name]();
  flying = {
    t0: performance.now(), dur: 1250,
    p0: camera.position.clone(), p1: new THREE.Vector3(...v.p),
    t0v: controls.target.clone(), t1v: new THREE.Vector3(...v.t)
  };
  document.querySelectorAll('[data-view]').forEach(b =>
    b.classList.toggle('on', b.dataset.view === name));
}

/* ---------------- 图层开关 ---------------- */
function applyToggles() {
  if (bldMesh) bldMesh.visible = $('tBld').checked;
  if (roadMesh) roadMesh.visible = $('tRoad').checked;
  if (treeMesh) treeMesh.visible = $('tTree').checked;
  if (waterMesh) waterMesh.visible = $('tWater').checked;
  const sh = $('tShadow').checked;
  renderer.shadowMap.enabled = sh;
  sun.castShadow = sh;
  if (bldMesh) bldMesh.castShadow = sh;
  if (treeMesh) treeMesh.castShadow = sh;
  if (roadMesh) roadMesh.receiveShadow = sh;
  scene.traverse(o => { if (o.isMesh && o.material) o.material.needsUpdate = true; });
}

/* ---------------- 高德地图对照 ---------------- */
/* 凭据已从公开仓库移除。填入你自己的高德 Web 端（JS API）Key 与安全密钥即可启用「高德地图对照」面板。
   申请地址：https://lbs.amap.com/  （注意选「Web端(JS API)」类型，不是 Web服务） */
const AMAP_KEY = 'YOUR_AMAP_JS_API_KEY';
const AMAP_SEC = 'YOUR_AMAP_SECURITY_JSCODE';
let amapReady = false;

function openAmap() {
  $('amap').classList.add('on');
  const cLon = (S.meta.lon[0] + S.meta.lon[1]) / 2;
  const cLat = (S.meta.lat[0] + S.meta.lat[1]) / 2;
  $('amapInfo').innerHTML = `
    <div class="kv"><span>中心经度</span><span>${cLon.toFixed(5)}°E</span></div>
    <div class="kv"><span>中心纬度</span><span>${cLat.toFixed(5)}°N</span></div>
    <div class="kv"><span>建模范围</span><span>${W.toFixed(0)} × ${H.toFixed(0)} m</span></div>
    <div class="kv"><span>影像层级</span><span>高德卫星 z${S.meta.zoom}</span></div>
    <div class="kv"><span>地形来源</span><span>AWS Terrarium DEM</span></div>
    <div class="kv"><span>路网来源</span><span>OpenStreetMap</span></div>
    <div class="kv"><span>建筑体块</span><span>${S.buildings.length} 个</span></div>
    <div class="kv"><span>道路段数</span><span>${(S.roads || []).length} 段</span></div>
    <div class="kv"><span>植被点位</span><span>${S.trees.length} 处</span></div>
    <div class="kv"><span>高程范围</span><span>${DEM_MIN.toFixed(1)} ~ ${DEM_MAX.toFixed(1)} m</span></div>`;

  if (amapReady) return;
  window._AMapSecurityConfig = { securityJsCode: AMAP_SEC };
  const s = document.createElement('script');
  s.src = `https://webapi.amap.com/maps?v=2.0&key=${AMAP_KEY}&plugin=AMap.Scale,AMap.ToolBar`;
  s.onload = () => {
    amapReady = true;
    const map = new AMap.Map('amapBox', {
      zoom: 15, center: [cLon, cLat], viewMode: '2D',
      layers: [new AMap.TileLayer.Satellite(), new AMap.TileLayer.RoadNet()]
    });
    map.addControl(new AMap.Scale());
    const pts = [];
    for (const b of S.buildings) {
      if (b.a < 220) continue;
      let sx = 0, sz = 0;
      for (const p of b.p) { sx += p[0]; sz += p[1]; }
      sx /= b.p.length; sz /= b.p.length;
      const lon = cLon + sx / (111320 * Math.cos(cLat * Math.PI / 180));
      const lat = cLat - sz / 110540;
      pts.push({ lon, lat });
    }
    const grid = [[S.meta.lon[0], S.meta.lat[0]], [S.meta.lon[1], S.meta.lat[0]],
                  [S.meta.lon[1], S.meta.lat[1]], [S.meta.lon[0], S.meta.lat[1]]];
    new AMap.Polygon({ path: grid, strokeColor: '#00e0a4', strokeWeight: 2,
      fillOpacity: 0, map });
    new AMap.Marker({ position: [cLon, cLat], map,
      label: { content: '高山村三维建模范围', direction: 'top' } });
  };
  s.onerror = () => {
    $('amapInfo').innerHTML = '<div style="color:#a33;font-size:13px">高德 JS API 加载失败，请检查网络连接。</div>';
  };
  document.head.appendChild(s);
}
$('amapClose').onclick = () => $('amap').classList.remove('on');
$('btnMap').onclick = openAmap;

/* ---------------- 交互绑定 ---------------- */
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => goView(b.dataset.view));
['tBld', 'tRoad', 'tTree', 'tWater', 'tShadow'].forEach(id => $(id).onchange = applyToggles);

$('sExag').oninput = (e) => {
  const v = +e.target.value;
  $('vExag').textContent = v.toFixed(1) + '×';
  applyExaggeration(v);
};
$('sElev').oninput = (e) => { $('vElev').textContent = e.target.value + '°'; refreshSun(); };
$('sAzim').oninput = (e) => { $('vAzim').textContent = e.target.value + '°'; refreshSun(); };
function refreshSun() { setSun(+$('sElev').value, +$('sAzim').value); }

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
addEventListener('keydown', (e) => {
  const m = { '1': 'overview', '2': 'village', '3': 'lake', '4': 'aerial' };
  if (m[e.key]) goView(m[e.key]);
  if (e.key === 'Escape') $('amap').classList.remove('on');
});

/* ---------------- 调试/自动化接口 ---------------- */
window.__api = {
  goView, setSun,
  setExag(v) { $('sExag').value = v; $('vExag').textContent = (+v).toFixed(1) + '×'; applyExaggeration(+v); },
  setSunUI(e, a) { $('sElev').value = e; $('vElev').textContent = e + '°'; $('sAzim').value = a; $('vAzim').textContent = a + '°'; setSun(+e, +a); },
  toggles: applyToggles,
  info() { return { W, H, dem: [DEM_MIN, DEM_MAX], bld: S.buildings.length, water: S.waters.length, road: (S.roads || []).length, tree: S.trees.length, cam: camera.position.toArray().map(v => +v.toFixed(1)) }; }
};

/* ---------------- 主流程 ---------------- */
async function main() {
  setProgress(0.1, '读取高程数据…');
  await loadHeights();
  setProgress(0.35, '加载卫星影像…');
  const tex = await loadTexture('./data/sat.jpg');
  setProgress(0.62, '构建地形网格…');
  buildTerrain(tex);
  await new Promise(r => setTimeout(r, 30));
  setProgress(0.74, '铺设道路路网…');
  const nr = buildRoads();
  const nl = buildRoadLabels();
  await new Promise(r => setTimeout(r, 30));
  setProgress(0.80, '生成建筑体块…');
  const nb = buildBuildings();
  await new Promise(r => setTimeout(r, 30));
  setProgress(0.88, '种植植被…');
  const nt = buildTrees();
  buildWater();
  setProgress(0.96, '校准光照…');
  refreshSun();
  scene.updateMatrixWorld(true);
  renderer.shadowMap.needsUpdate = true;

  $('stats').innerHTML =
    `建筑 <b>${nb}</b> 个体块 · 道路 <b>${nr}</b> 段 · 植被 <b>${nt}</b> 株 · 水面 <b>${S.waters.length}</b> 处 · 范围 <b>${W.toFixed(0)}×${H.toFixed(0)} m</b>`;
  setProgress(1, '完成');
  setTimeout(() => $('load').classList.add('gone'), 380);
  window.__sceneReady = true;

  const clock = new THREE.Clock();
  let shadowsBaked = 0;
  (function loop() {
    requestAnimationFrame(loop);
    const dt = clock.getDelta();
    if (flying) {
      const k = Math.min(1, (performance.now() - flying.t0) / flying.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(flying.p0, flying.p1, e);
      controls.target.lerpVectors(flying.t0v, flying.t1v, e);
      if (k >= 1) flying = null;
    }
    if (waterMesh) {
      waterMesh.material.roughness = 0.09 + 0.02 * Math.sin(performance.now() * 0.0011);
    }
    if (shadowsBaked < 3) { renderer.shadowMap.needsUpdate = true; shadowsBaked++; }
    controls.update();
    renderer.render(scene, camera);
  })();
}

goView('overview');
main().catch(e => {
  console.error(e);
  $('loadMsg').textContent = '加载失败：' + e.message;
});
