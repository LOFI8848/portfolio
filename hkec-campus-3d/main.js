import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ============================================================
   海口经济学院 · 三维总平沙盘
   依据总平面图布局还原：北教学核心 / 中行政图书 / 南生活宿舍 / 西村落湖面
   坐标：图面像素(body) -> 世界米，1px ≈ 0.56m
   ============================================================ */

const S = 0.56;
const wx = px => (px - 805) * S;
const wz = py => (py - 435) * S;

/* ---------- 基础 ---------- */
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd7e3ee, 620, 1600);

const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 1, 6000);
camera.position.set(430, 360, 560);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(60, 0, -30);
controls.minDistance = 70;
controls.maxDistance = 2300;
controls.maxPolarAngle = Math.PI * 0.485;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

/* ---------- 随机数（可复现） ---------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20260829);

/* ---------- 图层 ---------- */
const L = {
  ground: new THREE.Group(), buildings: new THREE.Group(), roads: new THREE.Group(),
  trees: new THREE.Group(), water: new THREE.Group(), fields: new THREE.Group()
};
Object.values(L).forEach(g => scene.add(g));

/* ---------- 天空 ---------- */
const skyUniforms = {
  top: { value: new THREE.Color(0x2d6fb8) },
  bottom: { value: new THREE.Color(0xd6e7f4) },
  off: { value: 0.12 }, exp: { value: 0.85 }
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(3200, 32, 18),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float off; uniform float exp; varying vec3 vP;
      void main(){ float h=normalize(vP).y; float f=pow(max(h+off,0.)/(1.+off),exp); gl_FragColor=vec4(mix(bottom,top,f),1.); }`
  })
);
scene.add(sky);

/* ---------- 光照 ---------- */
const sun = new THREE.DirectionalLight(0xfff4e0, 2.5);
sun.position.set(520, 780, 420);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -750; sun.shadow.camera.right = 750;
sun.shadow.camera.top = 750; sun.shadow.camera.bottom = -750;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 2200;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xcfe2f7, 0x6d7a52, 1.05);
scene.add(hemi);
const fill = new THREE.AmbientLight(0xffffff, 0.25);
scene.add(fill);

/* ---------- 程序化贴图 ---------- */
function canvasTex(cv, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const grassCv = document.createElement('canvas'); grassCv.width = grassCv.height = 256;
{
  const g = grassCv.getContext('2d');
  g.fillStyle = '#6d8b4e'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * 256, y = rnd() * 256, l = 2 + rnd() * 4;
    g.strokeStyle = `rgba(${40 + rnd() * 45 | 0},${95 + rnd() * 55 | 0},${35 + rnd() * 35 | 0},${.18 + rnd() * .3})`;
    g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 2, y - l); g.stroke();
  }
}
const grassMat = new THREE.MeshStandardMaterial({ map: canvasTex(grassCv, 90, 90), color: 0xffffff, roughness: 1 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), grassMat);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.position.y = -0.02;
L.ground.add(ground);

const roadCv = document.createElement('canvas'); roadCv.width = roadCv.height = 128;
{
  const g = roadCv.getContext('2d');
  g.fillStyle = '#52565b'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5000; i++) {
    const v = 70 + rnd() * 60 | 0;
    g.fillStyle = `rgba(${v},${v},${v},${.08 + rnd() * .12})`;
    g.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}
const roadMat = new THREE.MeshStandardMaterial({ map: canvasTex(roadCv, 1, 1), color: 0xffffff, roughness: .95 });
const curbMat = new THREE.MeshStandardMaterial({ color: 0xc9c9c2, roughness: 1 });
const walkMat = new THREE.MeshStandardMaterial({ color: 0xbdbcb2, roughness: 1 });

/* 建筑立面贴图（含夜景窗光 / 壁柱 / 空调外机 / 阳台 / 底层入口） */
const facCache = new Map();
function facade(cols, rows, wall, glass, seed, opts = {}) {
  const key = [cols, rows, wall, glass, seed, opts.dorm ? 1 : 0, opts.base ? 1 : 0].join('|');
  if (facCache.has(key)) return facCache.get(key);
  const cw = 46, ch = 46;
  const cv = document.createElement('canvas'); cv.width = cols * cw; cv.height = rows * ch;
  const g = cv.getContext('2d');
  g.fillStyle = wall; g.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < cv.width * cv.height / 260; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * .035})`;
    g.fillRect(rnd() * cv.width, rnd() * cv.height, 2, 2);
  }
  const nv = document.createElement('canvas'); nv.width = cv.width; nv.height = cv.height;
  const ng = nv.getContext('2d'); ng.fillStyle = '#000'; ng.fillRect(0, 0, nv.width, nv.height);
  const rr = mulberry32(seed * 977 + 13);
  // 底层基座：更深、带大玻璃门厅
  const baseRow = opts.base && rows > 2;
  if (baseRow) {
    g.fillStyle = shade(wall, -22); g.fillRect(0, 0, cv.width, ch);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, ch - 3, cv.width, 3);
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * cw + 7, y = r * ch + 8, w = cw - 14, h = ch - 19;
    const isBase = baseRow && r === 0;
    const entry = isBase && Math.abs(c - (cols - 1) / 2) < .6;
    if (entry) {
      // 主入口：玻璃门厅 + 门框 + 亮灯
      g.fillStyle = '#33465c'; g.fillRect(x - 3, y - 4, w + 6, h + 8);
      g.fillStyle = '#54708c'; g.fillRect(x - 1, y - 2, w + 2, h + 4);
      g.fillStyle = shade(glass, 34); g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x + w / 2 - 1, y, 2, h);
      ng.fillStyle = 'rgba(255,214,150,.95)'; ng.fillRect(x - 2, y - 2, w + 4, h + 4);
      continue;
    }
    g.fillStyle = '#e2e1da'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, glass); gr.addColorStop(.5, shade(glass, 18)); gr.addColorStop(1, shade(glass, -14));
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * .55, y); g.lineTo(x + w * .8, y); g.lineTo(x + w * .18, y + h); g.fill();
    g.fillStyle = 'rgba(20,30,45,.35)'; g.fillRect(x + w / 2 - 1, y, 2, h);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, y + h + 1, w, 2);
    // 宿舍阳台：窗下栏杆
    if (opts.dorm && !isBase) {
      g.fillStyle = '#cfc9b8'; g.fillRect(x - 2, y + h + 2, w + 4, 6);
      g.fillStyle = 'rgba(60,70,80,.55)';
      for (let k = 0; k <= 5; k++) g.fillRect(x - 2 + (w + 4) * k / 5, y + h - 2, 1.5, 10);
      g.fillStyle = 'rgba(150,160,170,.6)'; g.fillRect(x - 2, y + h - 2, w + 4, 1.5);
      if (rr() < .3) { g.fillStyle = 'rgba(200,90,70,.7)'; g.fillRect(x + 2, y + h - 1, 7, 9); }
    }
    // 空调外机：窗间墙小格栅
    if (!isBase && r > 0 && rr() < .55) {
      const ax = x + w - 9, ay = y + h - 1;
      g.fillStyle = '#d9d9d2'; g.fillRect(ax, ay, 8, 7);
      g.fillStyle = 'rgba(70,80,90,.6)';
      for (let k = 0; k < 4; k++) g.fillRect(ax + 1 + k * 1.8, ay + 1, 1, 5);
    }
    if (rr() < .62) {
      const warm = rr() < .78;
      ng.fillStyle = warm ? `rgba(255,${200 + rr() * 45 | 0},${130 + rr() * 60 | 0},1)` : 'rgba(205,230,255,1)';
      ng.globalAlpha = .55 + rr() * .45; ng.fillRect(x + 1, y + 1, w - 2, h - 2); ng.globalAlpha = 1;
    }
  }
  // 竖向壁柱：结构分缝
  g.fillStyle = 'rgba(255,255,255,.10)';
  for (let c = 0; c <= cols; c++) g.fillRect(c * cw - 1, 0, 2.5, cv.height);
  g.fillStyle = 'rgba(0,0,0,.07)';
  for (let c = 0; c <= cols; c++) g.fillRect(c * cw + 1, 0, 1, cv.height);
  // 楼层水平腰线
  g.fillStyle = 'rgba(255,255,255,.07)';
  for (let r = 1; r < rows; r++) g.fillRect(0, r * ch - 2, cv.width, 2.5);
  const day = canvasTex(cv), night = canvasTex(nv);
  facCache.set(key, { day, night });
  return { day, night };
}
function shade(hex, amt) {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, (n >> 8 & 255) + amt)), b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

const roofMat = new THREE.MeshStandardMaterial({ color: 0x8b8f8a, roughness: .95 });
const sideDetailMat = new THREE.MeshStandardMaterial({ color: 0x9a9e98, roughness: .9 });
const FLOOR_H = 4.6; // 沙盘适度夸张层高，增强立体感
const TYPE = {
  teach: { wall: '#71809a', glass: '#1e2c42', minD: 13 },
  dorm: { wall: '#a39473', glass: '#2b3742', minD: 12 },
  admin: { wall: '#5f6f88', glass: '#1c2a3d', minD: 14 },
  food: { wall: '#b07f42', glass: '#33383f', minD: 12 },
  public: { wall: '#6b7f97', glass: '#22314a', minD: 14 }
};
const buildingMeshes = [];
const canopyMat = new THREE.MeshStandardMaterial({ color: 0x9aa7b4, roughness: .7, metalness: .15 });
function addBuilding(o) {
  const t = TYPE[o.t] || TYPE.teach;
  const W = Math.max(o.w * S, 17), D = Math.max(o.h * S, t.minD), H = o.f * FLOOR_H;
  const bx = wx(o.x), bz = wz(o.y);
  const colsF = Math.max(2, Math.round(W / 4.4)), colsS = Math.max(2, Math.round(D / 4.4));
  const seed = Math.round(o.x + o.y) | 0;
  const isDorm = o.t === 'dorm', baseOK = (o.t === 'teach' || o.t === 'admin' || o.t === 'public') && o.f >= 4;
  const fOpts = { dorm: isDorm, base: baseOK }, sOpts = { dorm: false, base: false };
  const fF = facade(colsF, o.f, t.wall, t.glass, seed, fOpts);
  const fS = facade(colsS, o.f, t.wall, t.glass, seed + 7, sOpts);
  const matF = new THREE.MeshStandardMaterial({ map: fF.day, emissiveMap: fF.night, emissive: 0xffffff, emissiveIntensity: 0, roughness: .82, metalness: .05 });
  const matS = new THREE.MeshStandardMaterial({ map: fS.day, emissiveMap: fS.night, emissive: 0xffffff, emissiveIntensity: 0, roughness: .82, metalness: .05 });
  const mats = [matS, matS, roofMat, roofMat, matF, matF];
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), mats);
  body.position.set(bx, H / 2, bz);
  body.castShadow = body.receiveShadow = true;
  body.userData = { name: o.n, f: o.f, mats: [matF, matS] };
  L.buildings.add(body); buildingMeshes.push(body);

  // 底层裙房（公共/教学楼）：外扩一圈的深基座
  if (baseOK) {
    const bw = W + 2.4, bd = D + 2.4, bh = FLOOR_H * .92;
    const bMat = new THREE.MeshStandardMaterial({ color: shade(t.wall, -30), roughness: .85 });
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
    skirt.position.set(bx, bh / 2, bz); skirt.castShadow = skirt.receiveShadow = true;
    L.buildings.add(skirt);
    // 入口雨棚（朝南 +Z）
    const cw = Math.min(W * .34, 16), cd = 3.4;
    const can = new THREE.Mesh(new THREE.BoxGeometry(cw, .35, cd), canopyMat);
    can.position.set(bx, bh + .1, bz + D / 2 + cd / 2 - .3); can.castShadow = true;
    L.buildings.add(can);
    // 雨棚支柱
    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(.35, bh, .35), canopyMat);
      col.position.set(bx + sx * (cw / 2 - 1), bh / 2, bz + D / 2 + cd - .6);
      L.buildings.add(col);
    }
  }

  // 女儿墙
  const p = 0.55;
  const parap = new THREE.Group();
  const mk = (w, d, x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, p, d), sideDetailMat); m.position.set(x, H + p / 2, z); m.castShadow = true; parap.add(m); };
  mk(W, .35, 0, D / 2); mk(W, .35, 0, -D / 2); mk(.35, D, W / 2, 0); mk(.35, D, -W / 2, 0);
  parap.position.set(bx, 0, bz); L.buildings.add(parap);

  // 屋顶：楼梯间 + 水箱 + 设备
  if (H > 8) {
    // 楼梯间（屋顶小屋）
    const sw = Math.min(W * .28, 9), sd = Math.min(D * .5, 7), sh = 2.6 + rnd();
    const stair = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), new THREE.MeshStandardMaterial({ color: shade(t.wall, -12), roughness: .9 }));
    stair.position.set(bx - W / 4, H + sh / 2, bz); stair.castShadow = true; L.buildings.add(stair);
    // 楼梯间顶女儿压顶
    const cap = new THREE.Mesh(new THREE.BoxGeometry(sw + .5, .25, sd + .5), sideDetailMat);
    cap.position.set(bx - W / 4, H + sh + .12, bz); L.buildings.add(cap);
    // 圆柱水箱（部分建筑）
    if (W > 30 && rnd() < .7) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 10), sideDetailMat);
      tank.position.set(bx + W / 4, H + 1.2, bz - D / 5); tank.castShadow = true; L.buildings.add(tank);
    }
    // 空调机组
    const cnt = W > 45 ? 3 : 2;
    for (let i = 0; i < cnt; i++) {
      const aw = 2.4 + rnd() * 2.6, ad = 2 + rnd() * 2, ah = 1.1 + rnd();
      const m = new THREE.Mesh(new THREE.BoxGeometry(aw, ah, ad), sideDetailMat);
      m.position.set(bx + (rnd() - .5) * (W - aw - 4), H + ah / 2 + .05, bz + (rnd() - .5) * (D - ad - 4));
      m.castShadow = true; L.buildings.add(m);
    }
  }
  return body;
}

/* 建筑数据：图面像素中心(x,y)、图面宽高(w,h)、层数(f)、类型(t)、名称(n) */
const B = [
  [1048,62,110,34,5,'teach','就业指导中心'],
  [1205,42,152,13,6,'teach','北院教学楼①'],
  [1205,65,152,13,6,'teach','北院教学楼②'],
  [1220,90,112,32,7,'teach','电子信息大楼'],
  [1205,130,152,16,2,'food','北院食堂'],
  [832,186,105,42,5,'public','图书馆'],
  [935,163,95,38,8,'admin','行政大楼'],
  [1200,165,170,30,6,'teach','第一教学楼'],
  [1352,168,75,28,2,'public','游泳馆'],
  [935,226,90,36,5,'teach','艺术大楼'],
  [1050,226,70,36,5,'teach','国际教育学院'],
  [1215,229,120,42,3,'public','体育馆'],
  [1352,228,75,36,3,'public','大会堂'],
  [937,482,100,30,2,'food','美食广场'],
  [990,523,90,28,6,'teach','仲英大楼'],
  [1256,543,64,24,2,'food','东苑食堂'],
  [1256,586,64,38,6,'teach','工程大楼'],
  [1425,482,70,30,5,'admin','创业创新大楼'],
  [730,477,76,18,3,'admin','后勤服务中心'],
  [652,556,40,86,8,'dorm','学生公寓（南院）'],
  [690,470,52,16,3,'food','南苑餐厅']
];
// 南院宿舍（西）3列×4行
for (let c = 0; c < 3; c++) for (let r = 0; r < 4; r++)
  B.push([548 + c * 68, 500 + r * 36, 55, 25, 6, 'dorm', `南院学生宿舍 ${c * 4 + r + 1} 号`]);
// 东院宿舍（东）2列×4行
for (let c = 0; c < 2; c++) for (let r = 0; r < 4; r++)
  B.push([1322 + c * 70, 474 + r * 39, 56, 26, 6, 'dorm', `东院学生宿舍 ${c * 4 + r + 1} 号`]);
// 东苑公寓
for (let c = 0; c < 3; c++) B.push([1135 + c * 62, 624, 58, 20, 6, 'dorm', `东苑学生公寓 ${c + 1} 号`]);
// 村落低层民居（保留地，稀疏）
for (let i = 0; i < 14; i++) {
  const px = 545 + rnd() * 190, py = 38 + rnd() * 52;
  B.push([px, py, 16 + rnd() * 14, 11 + rnd() * 8, 2, 'dorm', '上园村民居']);
}
for (let i = 0; i < 10; i++) {
  const px = 355 + rnd() * 165, py = 185 + rnd() * 105;
  B.push([px, py, 15 + rnd() * 12, 10 + rnd() * 7, 2, 'dorm', '东矿村民居']);
}
// 附属小学低层校舍
for (let i = 0; i < 8; i++) B.push([180 + (i % 4) * 78, 500 + Math.floor(i / 4) * 70, 46, 20, 3, 'teach', '附属第四小学']);
B.forEach(a=>addBuilding({x:a[0],y:a[1],w:a[2],h:a[3],f:a[4],t:a[5],n:a[6]}));

/* ---------- 道路 ---------- */
const roadExclude = [];
function strip(len, w, mat, cx, cz, ang, y) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat);
  m.position.set(cx, y, cz);
  m.rotation.x = -Math.PI / 2;
  m.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), ang);
  return m;
}
function road(ax, ay, bx, by, wp, color = roadMat, walk = true) {
  const x1 = wx(ax), z1 = wz(ay), x2 = wx(bx), z2 = wz(by);
  const len = Math.hypot(x2 - x1, z2 - z1), w = wp * S;
  const ang = -Math.atan2(z2 - z1, x2 - x1);
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  // 路缘基底
  const curb = new THREE.Mesh(new THREE.PlaneGeometry(len + 1.6, w + 1.6), curbMat);
  curb.position.set(cx, .015, cz); curb.rotation.x = -Math.PI / 2; curb.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), ang);
  L.roads.add(curb);
  // 两侧人行道（宽 2.6m）
  if (walk) {
    const nx = -Math.sin(ang), nz = -Math.cos(ang); // 路侧法向
    for (const s of [1, -1]) {
      const off = w / 2 + 1.5;
      L.roads.add(strip(len, 2.6, walkMat, cx + nx * off * s, cz + nz * off * s, ang, .022));
    }
  }
  const m = strip(len, w, color, cx, cz, ang, .03);
  L.roads.add(m);
  roadExclude.push({ x1, z1, x2, z2, w });
  return m;
}
// 横向
road(360,115,1555,115,18); road(790,188,1310,188,16); road(790,252,1560,252,18);
road(790,492,1560,492,18); road(520,632,1560,632,18); road(360,470,790,470,14);
road(95,97,430,97,14);
// 纵向
road(800,100,800,640,16); road(1110,100,1110,640,14); road(1300,100,1300,640,14);
road(1555,0,1555,700,22); road(935,430,935,640,12);
// 西侧城市主干道（斜）
road(280,0,150,450,26); road(150,450,40,700,26);

/* 道路中线（主路虚线） */
{
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xe8e2c8, transparent: true, opacity: .7 });
  const segs = [[280,0,150,450],[150,450,40,700],[1555,0,1555,700],[790,492,1560,492]];
  for (const [ax,ay,bx,by] of segs) {
    const x1=wx(ax),z1=wz(ay),x2=wx(bx),z2=wz(by),len=Math.hypot(x2-x1,z2-z1),ang=-Math.atan2(z2-z1,x2-x1);
    for (let d = 8; d < len - 8; d += 15) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7, .5), dashMat);
      const t = d / len;
      m.position.set(x1 + (x2-x1)*t, .045, z1 + (z2-z1)*t);
      m.rotateOnWorldAxis(new THREE.Vector3(0,1,0), ang);
      m.rotation.order='YXZ';
      m.rotation.x = -Math.PI/2;
      L.roads.add(m);
    }
  }
}

/* 斑马线（路口） */
{
  const zm = new THREE.MeshBasicMaterial({ color: 0xf2f2ea, transparent: true, opacity: .85 });
  // [中心像素x, y, 走向 'h'|'v', 条数]
  const crosses = [
    [800,252,'v'],[1110,252,'v'],[1300,252,'v'],
    [800,492,'v'],[1110,492,'v'],[1300,492,'v'],
    [800,632,'v'],[1110,632,'v'],[1300,632,'v'],
    [1110,188,'h'],[1300,188,'h']
  ];
  for (const [px,py,dir] of crosses) {
    const cxp = wx(px), czp = wz(py);
    for (let i = 0; i < 6; i++) {
      const t = (i - 2.5) * 1.35;
      const wBar = dir === 'v' ? 3.6 : 1.0, dBar = dir === 'v' ? 1.0 : 3.6;
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(wBar, dBar), zm);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(cxp + (dir === 'h' ? t : 0), .05, czp + (dir === 'v' ? t : 0));
      L.roads.add(bar);
    }
  }
}

/* 路灯（实例化） */
let lampHeads = null;
{
  const lampData = [];
  const lampRoads = [
    [360,115,1555,115],[790,252,1560,252],[790,492,1560,492],[520,632,1560,632],
    [800,100,800,640],[1110,100,1110,640],[1300,100,1300,640],[1555,0,1555,700]
  ];
  for (const [ax,ay,bx,by] of lampRoads) {
    const steps = Math.floor(Math.hypot(bx-ax,by-ay) / 78);
    for (let i = 1; i < steps; i++) {
      const t = i/steps, px = ax+(bx-ax)*t, py = ay+(by-ay)*t;
      lampData.push([wx(px), wz(py)]);
    }
  }
  const poleGeo = new THREE.CylinderGeometry(.18,.28,8,6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6d757d, roughness: .7, metalness: .35 });
  const armGeo = new THREE.BoxGeometry(2.4,.18,.18);
  const headGeo = new THREE.BoxGeometry(1.5,.22,.6);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xf5f0d8, emissive: 0xffe9a8, emissiveIntensity: .15, roughness: .5 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampData.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, lampData.length);
  const heads = new THREE.InstancedMesh(headGeo, headMat, lampData.length);
  const d = new THREE.Object3D();
  lampData.forEach(([x,z],i)=>{
    d.position.set(x,4,z); d.rotation.set(0,0,0); d.scale.set(1,1,1); d.updateMatrix(); poles.setMatrixAt(i,d.matrix);
    d.position.set(x+1.1,7.9,z); d.updateMatrix(); arms.setMatrixAt(i,d.matrix);
    d.position.set(x+2.2,7.7,z); d.updateMatrix(); heads.setMatrixAt(i,d.matrix);
  });
  [poles,arms,heads].forEach(m=>{m.castShadow=true;L.roads.add(m);});
  lampHeads = heads;
}

/* ---------- 硬质铺装 / 开放地 ---------- */
function flatRect(x1,y1,x2,y2,color,y=.02){
  const w=Math.abs(x2-x1)*S, d=Math.abs(y2-y1)*S;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshStandardMaterial({color,roughness:1}));
  m.rotation.x=-Math.PI/2; m.position.set(wx((x1+x2)/2),y,wz((y1+y2)/2)); m.receiveShadow=true;
  L.ground.add(m); return m;
}
// 保留村落 / 待建地（沙土色）
flatRect(525,35,742,97,0xdcc4a8,.008);
flatRect(345,175,520,298,0xe0cbb0,.008);
flatRect(105,430,520,705,0xe3cdb2,.008);
flatRect(742,35,802,115,0xdcc4a8,.008);
// 中央广场、风雨广场
const plazaMat = new THREE.MeshStandardMaterial({ color: 0xc8c6bb, roughness: 1 });
function plaza(x1,y1,x2,y2){ const m=flatRect(x1,y1,x2,y2,0xc8c6bb,.05); m.material=plazaMat; return m; }
plaza(1000,176,1240,206); plaza(1045,74,1110,122);
// 广场铺装分格
{
  const lineMat = new THREE.MeshBasicMaterial({color:0x9c9c92});
  for(let gx=1000;gx<=1240;gx+=20){ const m=new THREE.Mesh(new THREE.PlaneGeometry(.35,30*S),lineMat);
    m.rotation.x=-Math.PI/2;m.position.set(wx(gx),.055,wz(191));L.ground.add(m);}
}

/* ---------- 湖面 ---------- */
const lakePts = [[545,447],[560,410],[590,385],[625,362],[660,338],[698,312],[738,285],[772,258],[788,236],[778,222],[752,228],[726,250],[700,276],[670,298],[638,316],[608,340],[582,368],[560,400],[540,425]];
function polyMesh(pts, color, y, group, matExtra={}) {
  const sh = new THREE.Shape();
  pts.forEach(([px,py],i)=>{ const X=wx(px),Z=-wz(py); i?sh.lineTo(X,Z):sh.moveTo(X,Z); });
  sh.closePath();
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI/2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({color,roughness:.35,metalness:.05,...matExtra}));
  m.position.y = y; m.receiveShadow = true; group.add(m); return m;
}
polyMesh(lakePts, 0xd9cfae, .035, L.ground);
const rippleCv = document.createElement('canvas'); rippleCv.width = rippleCv.height = 128;
{
  const g = rippleCv.getContext('2d'); g.fillStyle='#808080'; g.fillRect(0,0,128,128);
  for(let i=0;i<26;i++){ g.strokeStyle=`rgba(${rnd()<.5?255:0},${rnd()<.5?255:0},255,.22)`; g.lineWidth=1+rnd()*2;
    g.beginPath(); const cx=rnd()*128,cy=rnd()*128,r=6+rnd()*22; g.arc(cx,cy,r,rnd()*6,rnd()*6+2.2); g.stroke(); }
}
const ripple = canvasTex(rippleCv, 5, 5);
const waterMat = new THREE.MeshStandardMaterial({ color:0x1f6f9f, transparent:true, opacity:.92, roughness:.12, metalness:.15, normalMap:ripple, normalScale:new THREE.Vector2(.5,.5) });
const water = polyMesh(lakePts, 0xffffff, .075, L.water); water.material = waterMat;
// 东部小水面
polyMesh([[1310,150],[1340,143],[1362,150],[1342,158]],0x2f84bd,.075,L.water,{transparent:true,opacity:.88,roughness:.12,metalness:.15,normalMap:ripple});

/* ---------- 田径场 ---------- */
{
  const cx=wx(890), cz=wz(62), a=66, b=39;
  const ring = (ao,bo,ai,bi,color,y)=>{
    const sh=new THREE.Shape();
    for(let i=0;i<=64;i++){const t=i/64*Math.PI*2,iX=cx+Math.cos(t)*ao,iZ=cz+Math.sin(t)*bo;i?sh.lineTo(iX,-iZ):sh.moveTo(iX,-iZ);}
    if(ai>0&&bi>0){
      const hole=new THREE.Path();
      for(let i=0;i<=64;i++){const t=i/64*Math.PI*2,iX=cx+Math.cos(t)*ai,iZ=cz+Math.sin(t)*bi;i?hole.lineTo(iX,-iZ):hole.moveTo(iX,-iZ);}
      sh.holes.push(hole);
    }
    const g=new THREE.ShapeGeometry(sh,64); g.rotateX(-Math.PI/2);
    const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color,roughness:1})); m.position.y=y; m.receiveShadow=true; L.fields.add(m);
  };
  const infield=new THREE.Mesh(new THREE.CircleGeometry(1,64),new THREE.MeshStandardMaterial({color:0x5e9450,roughness:1}));
  infield.rotation.x=-Math.PI/2; infield.scale.set(a-14,b-14,1); infield.position.set(cx,.07,cz); infield.receiveShadow=true; L.fields.add(infield);
  ring(a,b,0,0,0xb4543c,.06);
  for(let k=1;k<=5;k++) ring(a-k*2.4,b-k*2.4,a-k*2.4-.45,b-k*2.4-.45,0xf2efe6,.085);
  // 足球场线
  const lm=new THREE.LineBasicMaterial({color:0xffffff});
  const pts=[new THREE.Vector3(cx-26,.095,cz-15),new THREE.Vector3(cx+26,.095,cz-15),new THREE.Vector3(cx+26,.095,cz+15),new THREE.Vector3(cx-26,.095,cz+15),new THREE.Vector3(cx-26,.095,cz-15)];
  L.fields.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),lm));
  const circle=new THREE.Mesh(new THREE.RingGeometry(7.4,7.7,40),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
  circle.rotation.x=-Math.PI/2; circle.position.set(cx,.095,cz); L.fields.add(circle);
}

/* ---------- 球类场地 ---------- */
function court(x1,y1,x2,y2,color){
  const m=flatRect(x1,y1,x2,y2,color,.07); L.fields.add(m); L.ground.remove(m);
  const lm=new THREE.LineBasicMaterial({color:0xffffff});
  const a=wx(x1),b=wz(y1),c=wx(x2),d=wz(y2);
  const pts=[new THREE.Vector3(a,.09,b),new THREE.Vector3(c,.09,b),new THREE.Vector3(c,.09,d),new THREE.Vector3(a,.09,d),new THREE.Vector3(a,.09,b)];
  L.fields.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),lm));
  const mid=new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(c-a),.4),new THREE.MeshBasicMaterial({color:0xffffff}));
  mid.rotation.x=-Math.PI/2;mid.position.set((a+c)/2,.091,(b+d)/2);L.fields.add(mid);
}
court(1072,458,1140,500,0x4d86a8);
court(1148,458,1216,500,0x4f946f);
court(1224,458,1286,500,0x9a8f5c);

/* ---------- 树木（实例化） ---------- */
const treeData = [];
function validTree(px,py,margin=0){
  const X=wx(px),Z=wz(py);
  for(const b of buildingMeshes){ const p=b.position; const w=b.geometry.parameters.width/2+3+margin,d=b.geometry.parameters.depth/2+3+margin;
    if(Math.abs(X-p.x)<w&&Math.abs(Z-p.z)<d) return false; }
  for(const r of roadExclude){
    const dx=r.x2-r.x1,dz=r.z2-r.z1,l2=dx*dx+dz*dz;
    let t=((X-r.x1)*dx+(Z-r.z1)*dz)/l2; t=Math.max(0,Math.min(1,t));
    const ddx=X-(r.x1+t*dx),ddz=Z-(r.z1+t*dz);
    if(Math.hypot(ddx,ddz)<r.w/2+3.5+margin) return false;
  }
  // 湖（粗略）
  if(px>530&&px<800&&py>210&&py<455){ const ry=330-(px-620)*.6; if(Math.abs(py-ry)<26+margin) return false; }
  // 田径场
  if(((X-wx(890))/70)**2+((Z-wz(62))/43)**2<1) return false;
  // 球场
  if(px>1065&&px<1290&&py>452&&py<506) return false;
  // 广场
  if(px>995&&px<1245&&py>172&&py<210) return false;
  return true;
}
function pushTree(px,py,sc){
  if(!validTree(px,py))return;
  if(wx(px)<-470||wx(px)>460||wz(py)<-250||wz(py)>170)return;
  treeData.push({x:wx(px),z:wz(py),s:sc||(.75+rnd()*.7),h:rnd()*6.28});
}
// 道路行道树
for(const [ax,ay,bx,by,wp] of [[360,115,1555,115,18],[790,252,1560,252,18],[790,492,1560,492,18],[520,632,1560,632,18],[800,100,800,640,16],[1110,100,1110,640,14],[1300,100,1300,640,14],[1555,0,1555,700,22],[280,0,150,450,26]]){
  const steps=Math.floor(Math.hypot(bx-ax,by-ay)/46);
  for(let i=1;i<steps;i++){
    const t=i/steps, px=ax+(bx-ax)*t, py=ay+(by-ay)*t;
    const nx=-(by-ay)/steps, ny=(bx-ax)/steps, nl=Math.hypot(nx,ny);
    const off=(wp*S/2+4.6)/S;
    pushTree(px+nx/nl*off,py+ny/nl*off,.9); pushTree(px-nx/nl*off,py-ny/nl*off,.9);
  }
}
// 绿地散植
for(let i=0;i<300;i++){ const px=120+rnd()*1430, py=90+rnd()*580; pushTree(px,py,.55+rnd()*.8); }

const CL = 5; // 每棵树冠簇数
const trunkGeo=new THREE.CylinderGeometry(.26,.42,3.1,6);
const trunkMat=new THREE.MeshStandardMaterial({color:0x6a4d36,roughness:1});
const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,treeData.length);
const crownGeo=new THREE.IcosahedronGeometry(1,1);
const crownMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1});
const crowns=new THREE.InstancedMesh(crownGeo,crownMat,treeData.length*CL);
trunks.castShadow=true; crowns.castShadow=true; crowns.receiveShadow=true;
const dummy=new THREE.Object3D(); const col=new THREE.Color();
treeData.forEach((t,i)=>{
  const th=2.6*t.s;
  dummy.position.set(t.x,th/2,t.z); dummy.rotation.set(0,t.h,0); dummy.scale.set(t.s,t.s,t.s); dummy.updateMatrix();
  trunks.setMatrixAt(i,dummy.matrix);
  const base=(2.0+rnd()*1.0)*t.s;
  const hue=.25+rnd()*.05, sat=.40+rnd()*.14, lig=.17+rnd()*.07;
  // 中央主冠
  dummy.position.set(t.x,th+base*.62,t.z); dummy.rotation.set(rnd()*2,t.h,rnd()*2);
  dummy.scale.set(base,base*.88,base); dummy.updateMatrix(); crowns.setMatrixAt(i*CL,dummy.matrix);
  col.setHSL(hue,sat,lig); crowns.setColorAt(i*CL,col);
  // 周边 4 簇，高低错落
  for(let k=1;k<CL;k++){
    const ang=(k/CL)*Math.PI*2+rnd()*.7, dist=base*(.42+rnd()*.4);
    const rr=base*(.5+rnd()*.32);
    dummy.position.set(t.x+Math.cos(ang)*dist, th+base*(.55+rnd()*.55), t.z+Math.sin(ang)*dist);
    dummy.rotation.set(rnd()*2,rnd()*2,rnd()*2);
    dummy.scale.set(rr,rr*(.8+rnd()*.25),rr); dummy.updateMatrix(); crowns.setMatrixAt(i*CL+k,dummy.matrix);
    col.setHSL(hue+(rnd()-.5)*.02, sat*(.9+rnd()*.2), lig+(rnd()-.5)*.08); crowns.setColorAt(i*CL+k,col);
  }
});
trunks.instanceMatrix.needsUpdate=true; crowns.instanceMatrix.needsUpdate=true;
if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;
L.trees.add(trunks,crowns);

/* 灌木绿篱：沿主干道与广场边缘成带 */
{
  const hedgeMat=new THREE.MeshStandardMaterial({color:0x4a7a3e,roughness:1});
  const hedgeGeo=new THREE.BoxGeometry(1,1,1);
  const hedgeData=[];
  const rows=[[360,118,1555,118],[360,475,790,475],[795,110,795,635],[1560,258,1560,490]];
  for(const [ax,ay,bx,by] of rows){
    const n=Math.floor(Math.hypot(bx-ax,by-ay)/2.6);
    for(let i=0;i<n;i++){
      if(rnd()<.12)continue;
      const t=i/n,px=ax+(bx-ax)*t,py=ay+(by-ay)*t;
      hedgeData.push([wx(px),wz(py),1.9+rnd()*.7,1.0+rnd()*.5]);
    }
  }
  const hedges=new THREE.InstancedMesh(hedgeGeo,hedgeMat,hedgeData.length);
  const d=new THREE.Object3D(),c=new THREE.Color();
  hedgeData.forEach(([x,z,w,h],i)=>{
    d.position.set(x,h/2,z);d.rotation.set(0,rnd()*.3,0);d.scale.set(w,h,w*.8);d.updateMatrix();hedges.setMatrixAt(i,d.matrix);
    c.setHSL(.27+rnd()*.03,.38+rnd()*.1,.20+rnd()*.06);hedges.setColorAt(i,c);
  });
  hedges.castShadow=true;hedges.receiveShadow=true;L.trees.add(hedges);
}
/* 草坪色块：绿地内深浅变化 */
{
  const toneMats=[0x6f8f50,0x78975a,0x668648].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));
  for(let i=0;i<26;i++){
    const px=150+rnd()*1350, py=120+rnd()*520;
    if(!validTree(px,py,6))continue;
    const w=(8+rnd()*22)*S,d=(6+rnd()*16)*S;
    const p=new THREE.Mesh(new THREE.PlaneGeometry(w,d),toneMats[i%3]);
    p.rotation.x=-Math.PI/2;p.rotation.z=rnd()*.6;
    p.position.set(wx(px),.012,wz(py));p.receiveShadow=true;L.ground.add(p);
  }
}

/* ---------- 标注 ---------- */
const labelHost=document.getElementById('labels');
const landmark=[
  {n:'田径运动场',x:890,y:62,h:4},
  {n:'行政大楼',x:935,y:163,h:31},
  {n:'图书馆',x:832,y:186,h:21},
  {n:'第一教学楼',x:1200,y:165,h:25},
  {n:'电子信息大楼',x:1220,y:90,h:28},
  {n:'体育馆',x:1215,y:229,h:14},
  {n:'景观湖',x:665,y:330,h:5},
  {n:'南院学生宿舍区',x:610,y:560,h:24},
  {n:'东院学生宿舍区',x:1365,y:540,h:24},
  {n:'中央广场',x:1120,y:191,h:2}
].map(o=>{
  const el=document.createElement('div');el.className='label';el.textContent=o.n;labelHost.appendChild(el);
  const v=new THREE.Vector3(wx(o.x),o.h,wz(o.y)); return {el,v};
});
let showLabels=true;
function updateLabels(){
  for(const l of landmark){
    if(!showLabels){l.el.style.display='none';continue;}
    const p=l.v.clone().project(camera);
    if(p.z>1){l.el.style.display='none';continue;}
    l.el.style.display='block';
    l.el.style.left=((p.x*.5+.5)*innerWidth)+'px';
    l.el.style.top=((-p.y*.5+.5)*innerHeight)+'px';
  }
}

/* ---------- 悬停提示 ---------- */
const ray=new THREE.Raycaster(), pointer=new THREE.Vector2();
const tip=document.getElementById('tooltip');
renderer.domElement.addEventListener('pointermove',e=>{
  pointer.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObjects(buildingMeshes,false)[0];
  if(hit){
    const d=hit.object.userData;
    tip.style.display='block'; tip.style.left=(e.clientX+14)+'px'; tip.style.top=(e.clientY+14)+'px';
    tip.innerHTML=`${d.name}<br><small>${d.f} 层 · 约 ${(d.f*FLOOR_H).toFixed(0)} m</small>`;
  } else tip.style.display='none';
});
renderer.domElement.addEventListener('pointerleave',()=>tip.style.display='none');

/* ---------- 交互：视角 / 图层 / 时段 ---------- */
const VIEWS={
  overview:{p:[430,360,560],t:[40,0,-25]},
  north:{p:[210,235,250],t:[130,0,-175]},
  south:{p:[235,250,470],t:[140,0,80]},
  lake:{p:[-230,190,190],t:[-95,0,-40]},
  top:{p:[70,1000,5],t:[70,0,-25]}
};
let camAnim=null;
document.getElementById('views').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  document.querySelectorAll('#views button').forEach(x=>x.classList.toggle('on',x===b));
  const v=VIEWS[b.dataset.v];
  camAnim={p0:camera.position.clone(),t0:controls.target.clone(),p1:new THREE.Vector3(...v.p),t1:new THREE.Vector3(...v.t),k:0};
});
document.querySelectorAll('.toggle').forEach(t=>t.addEventListener('click',()=>{
  t.classList.toggle('on');
  const on=t.classList.contains('on'), k=t.dataset.l;
  if(k==='labels'){showLabels=on;return;}
  L[k].visible=on;
}));
const TIMES={
  day:{top:0x2d6fb8,bot:0xd6e7f4,fog:0xd7e3ee,sun:0xfff4e0,si:2.5,hi:1.05,em:0,ex:1.05,gc:0xffffff,sp:[520,780,420]},
  dusk:{top:0x243566,bot:0xe08a4e,fog:0xc98f6e,sun:0xff9a4a,si:1.9,hi:.42,em:.5,ex:.92,gc:0x9a8f76,sp:[900,120,-260]},
  night:{top:0x050c1c,bot:0x101a30,fog:0x0c1424,sun:0x7f9ad0,si:.22,hi:.14,em:1.4,ex:.78,gc:0x3a4a58,sp:[300,600,-200]}
};
document.getElementById('time').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  document.querySelectorAll('#time button').forEach(x=>x.classList.toggle('on',x===b));
  const c=TIMES[b.dataset.t];
  skyUniforms.top.value.setHex(c.top); skyUniforms.bottom.value.setHex(c.bot);
  scene.fog.color.setHex(c.fog); sun.color.setHex(c.sun); sun.position.set(...c.sp);
  sun.intensity=c.si; hemi.intensity=c.hi; renderer.toneMappingExposure=c.ex;
  buildingMeshes.forEach(m=>m.userData.mats.forEach(mat=>mat.emissiveIntensity=c.em));
  if (lampHeads) lampHeads.material.emissiveIntensity = c.em * 1.6;
  grassMat.color.setHex(c.gc);
});

/* ---------- 循环 ---------- */
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
});
const clock=new THREE.Clock();
function tick(){
  requestAnimationFrame(tick);
  const dt=Math.min(clock.getDelta(),.05);
  if(camAnim){
    camAnim.k=Math.min(1,camAnim.k+dt*1.5);
    const e=camAnim.k<.5?2*camAnim.k*camAnim.k:1-Math.pow(-2*camAnim.k+2,2)/2;
    camera.position.lerpVectors(camAnim.p0,camAnim.p1,e);
    controls.target.lerpVectors(camAnim.t0,camAnim.t1,e);
    if(camAnim.k>=1)camAnim=null;
  }
  ripple.offset.x+=dt*.006; ripple.offset.y+=dt*.004;
  controls.update();
  updateLabels();
  renderer.render(scene,camera);
}
tick();
setTimeout(()=>{const l=document.getElementById('loading');l.style.opacity='0';setTimeout(()=>l.remove(),650);},420);
