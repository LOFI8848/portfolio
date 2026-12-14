// 景阳冈的地物：酒馆、败落山神庙、大青石、枯树、松与枫、枯草、乱石、远山。
// 尺寸全部来自宋代小型民居的常见做法（面阔三间约 9.6 m，檐高 2.9 m），写在常量里。
import * as THREE from 'three';
import { Kit, Batch, place, lathe, canvasTex, rng } from './kit.js';
import { U } from './env.js';
import { terrainH, roadDist, SPOT, ROAD_HALF } from './terrain.js';

const FONT = '"KaiTi", "STKaiti", "Kaiti SC", "SimSun", serif';
const UPV = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------- 贴图
const detailTex = canvasTex(512, 512, (g, w, h) => {
  const r = rng(5);
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h);
  // 贴图要能无缝平铺：靠近边缘的斑点在对侧再画一次
  const wrapped = (x, y, m, draw) => {
    for (const ox of [0, x < m ? w : x > w - m ? -w : null]) {
      if (ox === null) continue;
      for (const oy of [0, y < m ? h : y > h - m ? -h : null]) {
        if (oy === null) continue;
        draw(x + ox, y + oy);
      }
    }
  };
  for (let i = 0; i < 9000; i++) {
    const v = (150 + r() * 120) | 0, rad = 0.6 + r() * 3.2;
    g.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.12})`;
    wrapped(r() * w, r() * h, rad, (x, y) => { g.beginPath(); g.arc(x, y, rad, 0, 6.283); g.fill(); });
  }
  for (let i = 0; i < 14000; i++) {                       // 草茎
    g.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(90,90,90,.22)';
    const x = r() * w, y = r() * h, dx = (r() - 0.5) * 4, dy = -3 - r() * 7;
    wrapped(x, y, 8, (px, py) => { g.beginPath(); g.moveTo(px, py); g.lineTo(px + dx, py + dy); g.stroke(); });
  }
}, { repeat: [70, 70] });

const roadTex = canvasTex(256, 512, (g, w, h) => {
  const r = rng(9);
  for (let x = 0; x < w; x++) {                           // 两端透明渐隐，路缘不露硬边
    const u = x / (w - 1), a = Math.min(1, Math.min(u, 1 - u) / 0.24);
    g.fillStyle = `rgba(146,117,80,${a})`; g.fillRect(x, 0, 1, h);
  }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 7000; i++) {
    const v = (120 + r() * 110) | 0;
    g.fillStyle = `rgba(${v},${(v * 0.88) | 0},${(v * 0.7) | 0},${0.06 + r() * 0.14})`;
    g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 3, 0, 6.283); g.fill();
  }
  g.fillStyle = 'rgba(66,48,30,.32)'; g.fillRect(w * 0.27, 0, w * 0.07, h); g.fillRect(w * 0.66, 0, w * 0.07, h);   // 车辙
  for (let i = 0; i < 500; i++) {                         // 路心没被踩死的枯草
    g.strokeStyle = `rgba(${150 + (r() * 40) | 0},${130 + (r() * 30) | 0},70,.4)`;
    const x = w * (0.42 + r() * 0.16), y = r() * h;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 8); g.stroke();
  }
}, { repeat: [1, 1] });

const tileTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4b5559'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {                       // 筒瓦垄
    const gr = g.createLinearGradient(x, 0, x + 32, 0);
    gr.addColorStop(0, '#2a3134'); gr.addColorStop(0.35, '#6b777b'); gr.addColorStop(0.62, '#525d61'); gr.addColorStop(1, '#272e31');
    g.fillStyle = gr; g.fillRect(x, 0, 32, h);
  }
  for (let y = 0; y < h; y += 21) { g.fillStyle = 'rgba(18,22,24,.5)'; g.fillRect(0, y, w, 3); }   // 瓦片叠压
  const r = rng(21);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${70 + (r() * 40) | 0},${85 + (r() * 40) | 0},60,.18)`; g.fillRect(r() * w, r() * h, 3 + r() * 9, 2 + r() * 6); }
}, { repeat: [1, 1] });

const woodTex = canvasTex(256, 256, (g, w, h) => {
  const r = rng(13);
  g.fillStyle = '#5d4634'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) {
    const v = (60 + r() * 60) | 0;
    g.strokeStyle = `rgba(${v + 30},${v},${v - 20},${0.15 + r() * 0.25})`;
    const x = r() * w;
    g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + (r() - 0.5) * 14, h * 0.33, x + (r() - 0.5) * 14, h * 0.66, x + (r() - 0.5) * 8, h); g.stroke();
  }
}, { repeat: [2, 2] });

const earthTex = canvasTex(256, 256, (g, w, h) => {
  const r = rng(17);
  g.fillStyle = '#b39a70'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 26) {                       // 版筑夯土的分层
    g.fillStyle = `rgba(70,50,25,${0.1 + r() * 0.12})`; g.fillRect(0, y, w, 2 + r() * 2);
    g.fillStyle = `rgba(255,240,200,${0.04 + r() * 0.06})`; g.fillRect(0, y + 4, w, 10);
  }
  for (let i = 0; i < 5000; i++) {
    const v = (120 + r() * 90) | 0;
    g.fillStyle = `rgba(${v},${(v * 0.85) | 0},${(v * 0.6) | 0},${0.05 + r() * 0.1})`;
    g.beginPath(); g.arc(r() * w, r() * h, 0.6 + r() * 2.4, 0, 6.283); g.fill();
  }
}, { repeat: [2, 1] });

const flagTex = canvasTex(256, 640, (g, w, h) => {
  g.fillStyle = '#2c5a69'; g.fillRect(0, 0, w, h);
  const r = rng(31);
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * w, r() * h, 2, 6); }
  g.fillStyle = '#1c3d48'; g.fillRect(0, 0, w, 16); g.fillRect(0, h - 16, w, 16); g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  g.fillStyle = '#ece2c8'; g.font = `700 96px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['三', '碗', '不', '过', '冈'].forEach((ch, i) => g.fillText(ch, w / 2, 104 + i * 108));
});

const noticeTex = canvasTex(512, 680, (g, w, h) => {
  const r = rng(41);
  g.fillStyle = '#d6c7a0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(120,95,55,${0.03 + r() * 0.06})`; g.fillRect(r() * w, r() * h, 2 + r() * 8, 2 + r() * 8); }
  g.strokeStyle = 'rgba(60,45,25,.5)'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
  const text = '阳谷县示为这景阳冈上新有一只大虫近来伤害人命见今杖限各乡里正并猎户人等打捕未获如有过往客商人等可于巳午未三个时辰结伴过冈其余时分及单身客人白日不许过冈恐被伤害性命不便各宜知悉';
  g.fillStyle = '#231a12'; g.font = `500 27px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const cols = 11, rows = 21, x0 = w - 44, y0 = 52;
  for (let i = 0; i < text.length; i++) {
    const c = (i / rows) | 0, rw = i % rows;
    if (c >= cols) break;
    g.fillText(text[i], x0 - c * 40, y0 + rw * 29);
  }
  g.fillStyle = 'rgba(170,40,30,.72)'; g.fillRect(40, h - 130, 92, 92);            // 县印
  g.fillStyle = '#d6c7a0'; g.font = `700 22px ${FONT}`;
  ['阳', '谷', '县', '印'].forEach((ch, i) => g.fillText(ch, 63 + (i % 2) * 46, h - 107 + ((i / 2) | 0) * 46));
});

const stoneTex = canvasTex(512, 512, (g, w, h) => {
  const r = rng(61);
  g.fillStyle = '#8c8b82'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const v = (95 + r() * 95) | 0;
    g.fillStyle = `rgba(${v + 4},${v + 3},${v - 6},${0.05 + r() * 0.15})`;
    g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 16, 0, 6.283); g.fill();
  }
  for (let i = 0; i < 260; i++) {                        // 苔痕
    g.fillStyle = `rgba(${(120 + r() * 40) | 0},${(132 + r() * 40) | 0},${(88 + r() * 30) | 0},${0.06 + r() * 0.1})`;
    g.fillRect(r() * w, r() * h, 4 + r() * 20, 3 + r() * 14);
  }
}, { repeat: [3, 2] });

// ---------------------------------------------------------------- 材质
const stone = new THREE.MeshStandardMaterial({ color: '#8c8a82', roughness: 0.9 });
const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 });
const woodDark = new THREE.MeshStandardMaterial({ map: woodTex, color: '#8a7566', roughness: 0.9 });
const earthWall = new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.97 });
const tile = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.82 });
const jar = new THREE.MeshStandardMaterial({ color: '#3a2c24', roughness: 0.35 });
const cloth = new THREE.MeshStandardMaterial({ color: '#7a2f24', roughness: 0.9 });
const ceramic = new THREE.MeshStandardMaterial({ color: '#d8d0bd', roughness: 0.35 });
const bronze = new THREE.MeshStandardMaterial({ color: '#3b3128', metalness: 0.7, roughness: 0.5 });
const lanternMat = new THREE.MeshStandardMaterial({ color: '#a8362a', roughness: 0.7, emissive: '#ff9a4a', emissiveIntensity: 0 });
const idol = new THREE.MeshStandardMaterial({ color: '#77756c', roughness: 0.92 });
const blueStone = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });
const deadWood = new THREE.MeshStandardMaterial({ color: '#5c5248', roughness: 0.95 });

// ---------------------------------------------------------------- 局部 → 世界
function localFrame(spot) {
  const c = Math.cos(spot.rot), s = Math.sin(spot.rot), y0 = terrainH(spot.x, spot.z);
  const toWorld = (lx, lz) => ({ x: spot.x + lx * c + lz * s, z: spot.z - lx * s + lz * c });
  const m4 = (lx, ly, lz, ry = 0) => new THREE.Matrix4().compose(
    new THREE.Vector3(spot.x + lx * c + lz * s, y0 + ly, spot.z - lx * s + lz * c),
    new THREE.Quaternion().setFromAxisAngle(UPV, spot.rot + ry), new THREE.Vector3(1, 1, 1));
  return { toWorld, m4, y0 };
}

// ---------------------------------------------------------------- 酒馆
export const TAVERN = { W: 9.6, D: 5.4, CH: 2.9, RH: 4.75, PL: 0.22, counterX: 1.6, counterZ: 1.9 };
/** 酒馆局部坐标（正面朝 +Z）→ 世界坐标。叙事层用它定位武松站位。 */
export const tavernToWorld = (lx, lz) => localFrame(SPOT.tavern).toWorld(lx, lz);
/** 任意地物（酒馆、山神庙）的局部坐标 → 世界坐标。 */
export const spotToWorld = (spot, lx, lz) => localFrame(spot).toWorld(lx, lz);

function buildTavern(group) {
  const { W, D, CH, RH, PL } = TAVERN;
  const f = localFrame(SPOT.tavern);
  const b = new Batch();
  const run = D / 2 + 0.95, eaveY = PL + CH - 0.14, rise = RH - eaveY;
  const slope = Math.hypot(run, rise), ang = Math.atan2(rise, run);
  tile.map.repeat.set((W + 1.4) / 1.3, slope / 1.3);

  // 台基、墙、柱、额枋
  b.add(new THREE.BoxGeometry(W + 1.2, PL + 0.5, D + 1.2), stone, f.m4(0, PL / 2 - 0.25, 0));
  b.add(new THREE.BoxGeometry(W, CH, 0.24), earthWall, f.m4(0, PL + CH / 2, -D / 2 + 0.12));
  for (const sx of [-1, 1]) b.add(new THREE.BoxGeometry(0.24, CH, D), earthWall, f.m4(sx * (W / 2 - 0.12), PL + CH / 2, 0));
  const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rise - 0.02); tri.closePath();
  for (const sx of [-1, 1]) {
    const g = new THREE.ExtrudeGeometry(tri, { depth: 0.24, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);                                   // 剖面 x → 世界 z，厚度 → 世界 x
    b.add(g, earthWall, f.m4(sx * (W / 2 - 0.12) + 0.12, eaveY, 0));
  }
  for (const x of [-W / 2 + 0.13, -W / 6, W / 6, W / 2 - 0.13]) {
    for (const z of [D / 2 - 0.13, -D / 2 + 0.13]) b.add(new THREE.CylinderGeometry(0.13, 0.14, CH, 14), wood, f.m4(x, PL + CH / 2, z));
  }
  b.add(new THREE.BoxGeometry(W + 0.3, 0.26, 0.2), wood, f.m4(0, PL + CH - 0.13, D / 2 - 0.13));

  // 柜台：靠右次间，台面挑出
  b.add(new THREE.BoxGeometry(2.7, 0.95, 0.55), woodDark, f.m4(TAVERN.counterX, PL + 0.475, D / 2 - 0.8));
  b.add(new THREE.BoxGeometry(2.95, 0.07, 0.74), wood, f.m4(TAVERN.counterX, PL + 0.985, D / 2 - 0.8));

  // 屋顶：悬山两坡 + 正脊 + 博风板 + 檐口 + 露椽
  for (const s of [1, -1]) {
    const slab = new THREE.BoxGeometry(W + 1.4, 0.16, slope); slab.rotateX(ang); if (s < 0) slab.rotateY(Math.PI);
    b.add(slab, tile, f.m4(0, eaveY + rise / 2, s * run / 2));
    for (const sx of [-1, 1]) {
      const bb = new THREE.BoxGeometry(0.08, 0.34, slope + 0.1); bb.rotateX(ang); if (s < 0) bb.rotateY(Math.PI);
      b.add(bb, woodDark, f.m4(sx * (W / 2 + 0.7), eaveY + rise / 2 - 0.12, s * run / 2));
    }
    b.add(new THREE.BoxGeometry(W + 1.4, 0.09, 0.09), woodDark, f.m4(0, eaveY + 0.01, s * run));
  }
  b.add(new THREE.BoxGeometry(W + 1.5, 0.3, 0.34), tile, f.m4(0, RH + 0.07, 0));
  for (let x = -W / 2 - 0.3; x <= W / 2 + 0.31; x += 0.72) {     // 前檐露椽
    const rf = new THREE.BoxGeometry(0.07, 0.09, 1.1); rf.rotateX(ang);
    b.add(rf, wood, f.m4(x, eaveY + 0.55 * Math.sin(ang) - 0.13, run - 0.55 * Math.cos(ang)));
  }

  // 酒坛：左次间垛着，门边再放两只
  const jarGeo = lathe([[0.001, 0], [0.17, 0], [0.27, 0.15], [0.31, 0.4], [0.25, 0.62], [0.13, 0.7], [0.15, 0.76], [0.001, 0.76]], 20);
  const lidGeo = lathe([[0.001, 0.75], [0.19, 0.75], [0.2, 0.8], [0.001, 0.81]], 16);
  const jars = [[-W / 6 - 0.55, PL, D / 2 - 1.1, 1], [-W / 6 + 0.35, PL, D / 2 - 1.1, 0.92], [-W / 6 - 0.1, PL, D / 2 - 1.75, 0.96],
    [-W / 6 - 0.3, PL + 0.76, D / 2 - 1.4, 0.8], [-W / 2 - 0.55, 0, D / 2 + 0.7, 1], [-W / 2 - 0.5, 0, D / 2 + 1.45, 0.9]];
  for (const [x, y, z, s] of jars) {
    b.add(jarGeo.clone().scale(s, s, s), jar, f.m4(x, y, z));
    b.add(lidGeo.clone().scale(s, s, s), cloth, f.m4(x, y, z));
  }

  // 门前两桌四凳，桌上三只碗、一壶、一盘熟牛肉
  const bowl = lathe([[0.001, 0.012], [0.05, 0.012], [0.085, 0.04], [0.1, 0.075], [0.092, 0.075], [0.075, 0.045], [0.04, 0.022], [0.001, 0.022]], 18);
  const tableAt = (tx, tz, ry) => {
    const top = new THREE.BoxGeometry(0.95, 0.06, 0.95);
    b.add(top, wood, f.m4(tx, 0.75, tz, ry));
    for (const [lx, lz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
      b.add(new THREE.BoxGeometry(0.07, 0.72, 0.07), woodDark, f.m4(tx + lx * Math.cos(ry) + lz * Math.sin(ry), 0.36, tz - lx * Math.sin(ry) + lz * Math.cos(ry), ry));
    }
  };
  const benchAt = (bx, bz, ry) => {
    b.add(new THREE.BoxGeometry(1.5, 0.06, 0.3), wood, f.m4(bx, 0.45, bz, ry));
    for (const lx of [-0.6, 0.6]) b.add(new THREE.BoxGeometry(0.06, 0.42, 0.26), woodDark, f.m4(bx + lx * Math.cos(ry), 0.21, bz - lx * Math.sin(ry), ry));
  };
  tableAt(-2.5, D / 2 + 2.1, 0); benchAt(-2.5, D / 2 + 1.35, 0); benchAt(-2.5, D / 2 + 2.85, 0);
  tableAt(-4.6, D / 2 + 1.4, 0.5);
  for (const [bx, bz] of [[-2.75, D / 2 + 2.0], [-2.5, D / 2 + 2.22], [-2.28, D / 2 + 2.02]]) b.add(bowl.clone(), ceramic, f.m4(bx, 0.78, bz));
  b.add(lathe([[0.001, 0], [0.06, 0], [0.09, 0.06], [0.07, 0.16], [0.035, 0.2], [0.05, 0.24], [0.001, 0.24]], 16), jar, f.m4(-2.42, 0.78, D / 2 + 2.42));
  b.add(lathe([[0.001, 0], [0.13, 0], [0.15, 0.02], [0.001, 0.03]], 20), ceramic, f.m4(-2.6, 0.78, D / 2 + 2.35));

  b.build(group);

  // 酒旗：竿 + 横臂 + 一幅青布，正反两面各一片（各画各的字，不镜像）
  const pole = f.toWorld(-W / 2 - 1.0, D / 2 + 1.3), poleY = terrainH(pole.x, pole.z);
  const fb = new Batch();
  fb.add(new THREE.CylinderGeometry(0.05, 0.065, 6.1, 10), wood, place(pole.x, poleY + 3.05, pole.z));
  const arm = new THREE.CylinderGeometry(0.03, 0.03, 1.15, 8); arm.rotateZ(Math.PI / 2);
  fb.add(arm, wood, new THREE.Matrix4().compose(new THREE.Vector3(pole.x - 0.45, poleY + 5.7, pole.z),
    new THREE.Quaternion().setFromAxisAngle(UPV, SPOT.tavern.rot), new THREE.Vector3(1, 1, 1)));
  fb.build(group);
  const flagGeo = new THREE.PlaneGeometry(0.9, 2.25, 6, 14); flagGeo.translate(0, -1.125, 0);
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.9, side: THREE.FrontSide });
  const sway = `
    float k = clamp(-position.y / 2.25, 0.0, 1.0);
    transformed.z += sin(uTime * 2.3 + position.y * 2.2) * 0.17 * k * uWind;
    transformed.x += sin(uTime * 1.6 + position.y * 1.4) * 0.05 * k * uWind;`;
  const patch = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uWind: U.uWind });
    sh.vertexShader = 'uniform float uTime, uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + sway);
  };
  flagMat.onBeforeCompile = patch; flagMat.customProgramCacheKey = () => 'flag';
  const flagDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); flagDepth.onBeforeCompile = patch;
  const fx = pole.x - 0.5 * Math.cos(SPOT.tavern.rot), fz = pole.z + 0.5 * Math.sin(SPOT.tavern.rot);
  for (const flip of [0, Math.PI]) {
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(fx, poleY + 5.66, fz); flag.rotation.y = SPOT.tavern.rot + flip;
    flag.castShadow = true; flag.customDepthMaterial = flagDepth;
    group.add(flag);
  }

  // 檐下灯笼：夜里自发光 + 一盏真实点光
  const lp = f.toWorld(W / 6 - 1.6, D / 2 + 0.32);
  const lantern = new THREE.Mesh(lathe([[0.001, 0], [0.1, 0.02], [0.17, 0.12], [0.19, 0.24], [0.17, 0.36], [0.1, 0.46], [0.001, 0.48]], 16), lanternMat);
  lantern.position.set(lp.x, f.y0 + PL + CH - 0.82, lp.z); lantern.castShadow = true; group.add(lantern);
  const light = new THREE.PointLight('#ffb070', 0, 18, 2);
  light.position.set(lp.x, f.y0 + PL + CH - 0.6, lp.z); light.userData.candela = 55; group.add(light);
  return { light };
}

// ---------------------------------------------------------------- 山神庙
function buildShrine(group, rand) {
  const f = localFrame(SPOT.shrine);
  const SW = 3.4, SD = 3.0, SH = 2.5, TH = 0.32, FL = 0.18;
  const b = new Batch();
  b.add(new THREE.BoxGeometry(SW + 0.7, FL + 0.5, SD + 0.7), stone, f.m4(0, FL / 2 - 0.25, 0));
  b.add(new THREE.BoxGeometry(SW, SH, TH), earthWall, f.m4(0, FL + SH / 2, -SD / 2 + TH / 2));
  b.add(new THREE.BoxGeometry(TH, SH * 0.96, SD), earthWall, f.m4(-SW / 2 + TH / 2, FL + SH * 0.48, 0));
  b.add(new THREE.BoxGeometry(TH, SH * 0.66, SD), earthWall, f.m4(SW / 2 - TH / 2, FL + SH * 0.33, 0));       // 右墙塌了一截
  const seg = (SW - 1.25) / 2;
  b.add(new THREE.BoxGeometry(seg, SH, TH), earthWall, f.m4(-(1.25 + seg) / 2, FL + SH / 2, SD / 2 - TH / 2));
  b.add(new THREE.BoxGeometry(seg, SH * 0.82, TH), earthWall, f.m4((1.25 + seg) / 2, FL + SH * 0.41, SD / 2 - TH / 2));
  b.add(new THREE.BoxGeometry(1.5, 0.26, TH), woodDark, f.m4(0, FL + SH - 0.13, SD / 2 - TH / 2));           // 门楣
  // 参差的残顶
  for (let i = 0; i < 7; i++) {
    const h = 0.1 + rand() * 0.42, x = -SW / 2 + 0.3 + i * 0.45;
    b.add(new THREE.BoxGeometry(0.4, h, TH), earthWall, f.m4(x, FL + SH + h / 2, -SD / 2 + TH / 2));
  }
  for (let i = 0; i < 5; i++) {
    const h = 0.08 + rand() * 0.3;
    b.add(new THREE.BoxGeometry(TH, h, 0.42), earthWall, f.m4(-SW / 2 + TH / 2, FL + SH * 0.96 + h / 2, -SD / 2 + 0.4 + i * 0.55));
  }
  // 屋顶：后坡完好，前坡只剩左半，右半露着椽子
  const run = SD / 2 + 0.55, eaveY = FL + SH - 0.05, rise = 1.25;
  const slope = Math.hypot(run, rise), ang = Math.atan2(rise, run);
  const back = new THREE.BoxGeometry(SW + 0.6, 0.14, slope); back.rotateX(ang); back.rotateY(Math.PI);
  b.add(back, tile, f.m4(0, eaveY + rise / 2, -run / 2));
  const half = new THREE.BoxGeometry(SW * 0.6, 0.14, slope); half.rotateX(ang);
  b.add(half, tile, f.m4(-SW * 0.2, eaveY + rise / 2, run / 2));
  b.add(new THREE.BoxGeometry(SW + 0.7, 0.22, 0.26), tile, f.m4(0, FL + SH + rise + 0.02, 0));
  for (let i = 0; i < 4; i++) {
    const rf = new THREE.BoxGeometry(0.08, 0.09, slope + 0.2); rf.rotateX(ang);
    b.add(rf, deadWood, f.m4(SW * 0.16 + i * 0.34, eaveY + rise / 2 - 0.08, run / 2));
  }
  // 殿内神像与门前香炉
  b.add(new THREE.BoxGeometry(1.1, 0.5, 0.8), stone, f.m4(0, FL + 0.25, -SD / 2 + 0.75));
  b.add(lathe([[0.001, 0], [0.3, 0], [0.27, 0.45], [0.2, 0.82], [0.24, 1.0], [0.13, 1.18], [0.001, 1.22]], 16), idol, f.m4(0, FL + 0.5, -SD / 2 + 0.75));
  b.add(lathe([[0.001, 0], [0.2, 0], [0.16, 0.08], [0.12, 0.3], [0.26, 0.42], [0.28, 0.56], [0.2, 0.58], [0.001, 0.5]], 18), bronze, f.m4(0, 0, SD / 2 + 1.1));
  for (let i = 0; i < 9; i++) {                                 // 乱石瓦砾
    const s = 0.12 + rand() * 0.24, lx = SW / 2 + 0.3 + rand() * 1.6, lz = -1.2 + rand() * 3.4;
    b.add(new THREE.IcosahedronGeometry(s, 0), stone, f.m4(lx, s * 0.45, lz, rand() * 6.28));
  }
  b.build(group);

  // 印信榜文：贴在庙门右扇墙上（引擎里加字，不让 AI 生成乱码）
  const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.26), new THREE.MeshStandardMaterial({ map: noticeTex, roughness: 0.95 }));
  const np = f.toWorld((1.25 + seg) / 2, SD / 2 + 0.012);
  notice.position.set(np.x, f.y0 + FL + 1.42, np.z); notice.rotation.y = SPOT.shrine.rot; notice.receiveShadow = true;
  group.add(notice);
  return { noticePos: notice.position.clone() };
}

// ---------------------------------------------------------------- 大青石与枯树
function buildStone(group) {
  const g = new THREE.SphereGeometry(1, 56, 36);
  const p = g.attributes.position, v = new THREE.Vector3();
  let top = -9;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.11 * Math.sin(v.x * 4.1 + v.z * 3.3) * Math.sin(v.y * 4.0 + v.z * 2.7) + 0.04 * Math.sin(v.x * 9.0 - v.z * 7.0);
    v.multiplyScalar(n); v.x *= 2.35; v.z *= 1.65; v.y *= 1.5;
    if (v.y > 0.58) v.y = 0.58 + (v.y - 0.58) * 0.1;               // 顶面压平，躺得下人
    p.setXYZ(i, v.x, v.y, v.z); top = Math.max(top, v.y);
  }
  g.computeVertexNormals();
  const y0 = terrainH(SPOT.stone.x, SPOT.stone.z);
  const mesh = new THREE.Mesh(g, blueStone);
  mesh.position.set(SPOT.stone.x, y0 - 0.18, SPOT.stone.z); mesh.rotation.y = 0.35;
  mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  return { top: y0 - 0.18 + top };
}

function buildDeadTree(group, rand) {
  const b = new Batch(), y0 = terrainH(SPOT.deadTree.x, SPOT.deadTree.z);
  b.add(lathe([[0.001, -0.3], [0.26, -0.3], [0.19, 0.7], [0.15, 1.9], [0.1, 3.2], [0.04, 4.0], [0.001, 4.1]], 12), deadWood, place(SPOT.deadTree.x, y0, SPOT.deadTree.z));
  const limb = (x, y, z, len, r, ry, rz, depth) => {
    const g = new THREE.CylinderGeometry(r * 0.5, r, len, 7); g.translate(0, len / 2, 0);
    b.add(g, deadWood, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rz * 0.5, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const ex = x + Math.sin(rz) * Math.cos(ry) * len, ey = y + Math.cos(rz) * len, ez = z - Math.sin(rz) * Math.sin(ry) * len;
    if (depth > 0) for (let k = 0; k < 2; k++) limb(ex, ey, ez, len * (0.55 + rand() * 0.2), r * 0.55, ry + (rand() - 0.5) * 2.6, rz + (rand() - 0.5) * 1.1, depth - 1);
  };
  for (let i = 0; i < 7; i++) limb(SPOT.deadTree.x, y0 + 1.5 + i * 0.34, SPOT.deadTree.z, 1.1 + rand() * 0.9, 0.055, rand() * 6.28, 0.6 + rand() * 0.7, 2);
  b.build(group);
}

// ---------------------------------------------------------------- 林木
function windDepth(mat, amp, key) {
  const sway = `
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    float ph = dot(wp.xz, vec2(0.13, 0.17));
    transformed.x += sin(uTime * 1.7 + ph) * ${amp.toFixed(3)} * uWind * (position.y + 1.0);
    transformed.z += cos(uTime * 1.3 + ph * 1.3) * ${(amp * 0.8).toFixed(3)} * uWind * (position.y + 1.0);`;
  const patch = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uWind: U.uWind });
    sh.vertexShader = 'uniform float uTime, uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + sway);
  };
  mat.onBeforeCompile = patch; mat.customProgramCacheKey = () => key;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = patch;
  return depth;
}

function buildTrees(group, rand, clear) {
  const pineLeaf = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, flatShading: true });
  const mapleLeaf = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const pineDepth = windDepth(pineLeaf, 0.035, 'pine');
  const mapleDepth = windDepth(mapleLeaf, 0.06, 'maple');
  const trunkGeo = lathe([[0.001, -0.3], [0.22, -0.3], [0.16, 1.3], [0.11, 3.0], [0.001, 3.2]], 8);
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  const kit = new Kit()
    .def('trunk', trunkGeo, new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.95 }))
    .def('pine', blobGeo, pineLeaf, { depth: pineDepth })
    .def('maple', blobGeo, mapleLeaf, { depth: mapleDepth });

  const pines = ['#2a4428', '#314d2d', '#243a22', '#385631'].map((c) => new THREE.Color(c));
  const maples = ['#9c2414', '#b23a14', '#c4551a', '#8c1e12', '#b0621c'].map((c) => new THREE.Color(c));   // 枫叶赤
  const blocked = (x, z, margin) => roadDist(x, z) < ROAD_HALF + margin
    || clear.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr)
    || Math.hypot(x - SPOT.stone.x, z - SPOT.stone.z) < 5.2;

  const pine = (x, z, s) => {
    const rot = rand() * 6.28, c = pines[(rand() * 4) | 0], y0 = terrainH(x, z);
    kit.add('trunk', place(x, y0, z, rot, s, s, s));
    // 五层压扁的球叠成松树的塔形（比正圆锥自然得多）
    [[1.85, 1.5, 0.72], [2.65, 1.2, 0.68], [3.35, 0.9, 0.64], [4.0, 0.6, 0.58], [4.5, 0.32, 0.5]].forEach(([y, r, hh], i) =>
      kit.add('pine', place(x + (rand() - 0.5) * 0.3 * s, y0 + y * s, z + (rand() - 0.5) * 0.3 * s, rot + i * 1.3, r * s, hh * s, r * s), c));
  };
  const maple = (x, z, s) => {
    const rot = rand() * 6.28, c = maples[(rand() * 5) | 0], y0 = terrainH(x, z);
    kit.add('trunk', place(x, y0, z, rot, s * 0.9, s * 0.8, s * 0.9));
    for (let k = 0; k < 5; k++) {
      const ls = (0.95 + rand() * 0.8) * s;
      kit.add('maple', place(x + (rand() - 0.5) * 2.2 * s, y0 + (2.5 + rand() * 1.7) * s, z + (rand() - 0.5) * 2.2 * s, rand() * 6.28, ls, ls * 0.82, ls), c);
    }
  };

  // 乱树林：青石西、北两侧最密（虎从「乱树背后」跳出来），但给打虎的空场留出天光
  for (let i = 0; i < 90; i++) {
    const a = rand() * 6.28, d = 6 + rand() * 11, x = SPOT.stone.x - 10 + Math.cos(a) * d, z = SPOT.stone.z - 3 + Math.sin(a) * d * 0.9;
    if (blocked(x, z, 2.4)) continue;
    (rand() < 0.72 ? pine : maple)(x, z, 0.85 + rand() * 0.6);
  }
  // 满山遍野：离山道越远越密；路边留出 6 m 的通道，跟拍镜头才不会被树冠挡住
  for (let i = 0; i < 1500; i++) {
    const x = (rand() - 0.5) * 300, z = 120 - rand() * 280;
    if (blocked(x, z, 4.6)) continue;
    if (rand() > Math.min(1, roadDist(x, z) / 22 + 0.3)) continue;
    (rand() < 0.68 ? pine : maple)(x, z, 0.8 + rand() * 0.75);
  }
  kit.build(group);
}

// ---------------------------------------------------------------- 枯草与乱石
function buildScatter(group, rand) {
  // 枯草丛：四片细长叶片呈扇形，比圆锥自然得多
  const pos = [], uv = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.3, cx = Math.sin(a) * 0.05, cz = Math.cos(a) * 0.05;
    const px = Math.cos(a) * 0.035, pz = -Math.sin(a) * 0.035, h = 0.22 + (k % 2) * 0.1;
    pos.push(cx - px, 0, cz - pz, cx + px, 0, cz + pz, cx * 2.4, h, cz * 2.4);
    uv.push(0, 0, 1, 0, 0.5, 1);
  }
  const tuft = new THREE.BufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tuft.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tuft.computeVertexNormals();
  const grass = new Kit().def('tuft', tuft, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide }), { cast: false });
  const cols = ['#b39d55', '#a08a48', '#c0aa62', '#8f7b40', '#9c9a52'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 26000; i++) {
    const x = (rand() - 0.5) * 240, z = 110 - rand() * 230;
    const d = roadDist(x, z);
    if (d < ROAD_HALF * 0.8) continue;
    if (Math.hypot(x - SPOT.tavern.x, z - SPOT.tavern.z) < 7 || Math.hypot(x - SPOT.shrine.x, z - SPOT.shrine.z) < 3.4) continue;
    if (Math.hypot(x - SPOT.stone.x, z - SPOT.stone.z) < 2.6) continue;
    const s = 0.6 + rand() * 1.0;
    grass.add('tuft', place(x, terrainH(x, z) - 0.02, z, rand() * 6.28, s, s * (0.7 + rand() * 0.9), s), cols[(rand() * 5) | 0]);
  }
  grass.build(group);

  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rocks = new Kit().def('rock', rockGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.93, flatShading: true }));
  const rc = ['#7d7b74', '#8a8880', '#6e6c66', '#7a8078'].map((c) => new THREE.Color(c));
  for (let i = 0; i < 380; i++) {
    const x = (rand() - 0.5) * 240, z = 110 - rand() * 230;
    if (roadDist(x, z) < ROAD_HALF + 0.5) continue;
    if (Math.hypot(x - SPOT.tavern.x, z - SPOT.tavern.z) < 8 || Math.hypot(x - SPOT.shrine.x, z - SPOT.shrine.z) < 3.6) continue;
    const s = 0.18 + rand() * rand() * 1.5;
    rocks.add('rock', place(x, terrainH(x, z) + s * 0.22, z, rand() * 6.28, s, s * (0.5 + rand() * 0.5), s * (0.7 + rand() * 0.6)), rc[(rand() * 4) | 0]);
  }
  rocks.build(group);
}

// ---------------------------------------------------------------- 远山
function buildRidges(group) {
  const mats = [];
  [[300, 26, 60, 71, '#5f6b6c'], [430, 40, 95, 72, '#6c7779'], [580, 60, 140, 73, '#7a8588']].forEach(([radius, h0, h1, seed, color]) => {
    const r = rng(seed), seg = 120, pos = [], idx = [];
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const h = h0 + (h1 - h0) * (0.5 + 0.3 * Math.sin(a * 3 + ph[0]) + 0.2 * Math.sin(a * 7 + ph[1]) + 0.1 * Math.sin(a * 13 + ph[2]));
      const x = Math.sin(a) * radius, z = Math.cos(a) * radius - 10;
      pos.push(x, -10, z, x, h, z);
      if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true });
    m.userData.base = new THREE.Color(color);
    const mesh = new THREE.Mesh(g, m); mesh.userData.noAO = true; mesh.frustumCulled = false;
    group.add(mesh); mats.push(m);
  });
  return mats;
}

// ---------------------------------------------------------------- 落叶（起风时飞舞）
function buildLeaves(group, rand) {
  const N = 700, pos = new Float32Array(N * 3), seed = new Float32Array(N), col = new Float32Array(N * 3);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    pos[i * 3] = SPOT.stone.x + (rand() - 0.5) * 46; pos[i * 3 + 1] = rand() * 7; pos[i * 3 + 2] = SPOT.stone.z + (rand() - 0.5) * 40;
    seed[i] = rand();
    c.set(['#c9481f', '#d96a26', '#b3321f', '#c9a23a'][i % 4]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexColors: true, fog: false,
    uniforms: { uTime: U.uTime, uWind: U.uWind, uGust: { value: 0 }, uScale: { value: innerHeight / 2 } },
    vertexShader: `
      attribute float aSeed; uniform float uTime, uWind, uGust, uScale; varying vec3 vC; varying float vA; varying float vR;
      void main(){
        vec3 p = position;
        float t = uTime * (0.35 + aSeed * 0.5) + aSeed * 40.0;
        p.x += mod(t * (1.2 + uGust * 5.0) + aSeed * 30.0, 46.0) - 23.0;
        p.x += sin(t * 2.1 + aSeed * 9.0) * (0.5 + uGust * 1.6);
        p.y = mod(p.y + sin(t * 1.7 + aSeed * 5.0) * (0.6 + uGust * 1.8) - t * 0.25 * uGust, 7.0);
        p.z += cos(t * 1.3 + aSeed * 7.0) * (0.8 + uGust * 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.07 + aSeed * 0.06) * uScale / max(-mv.z, 0.5);
        vC = color; vA = mix(0.22, 1.0, uGust) * smoothstep(0.0, 1.0, aSeed + uGust * 0.6);
        vR = t * 3.0 + aSeed * 6.28;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA; varying float vR;
      void main(){
        vec2 q = gl_PointCoord - 0.5; float s = sin(vR), c = cos(vR);
        q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        if (length(q * vec2(1.0, 2.1)) > 0.48) discard;      // 椭圆形叶片
        gl_FragColor = vec4(vC * (0.55 + 0.45 * (0.5 - q.y)), vA);
      }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.userData.noAO = true; pts.renderOrder = 2;
  group.add(pts);
  return m;
}

// ---------------------------------------------------------------- 汇总
export const groundDetail = () => detailTex;
export const roadMap = () => roadTex;

export function buildProps(group, { clear = [] } = {}) {
  const rand = rng(2026);
  const tavern = buildTavern(group);
  const shrine = buildShrine(group, rand);
  const stoneInfo = buildStone(group);
  buildDeadTree(group, rand);
  buildTrees(group, rand, clear);
  buildScatter(group, rand);
  const ridgeMats = buildRidges(group);
  const leafMat = buildLeaves(group, rand);
  return {
    stoneTop: stoneInfo.top,
    noticePos: shrine.noticePos,
    leafMat,
    /** 夜里灯笼亮起；远山随夜色压暗；落叶随狂风变多。 */
    update(now, gust) {
      const night = U.uNight.value;
      lanternMat.emissiveIntensity = night * 3.2;
      tavern.light.intensity = night * tavern.light.userData.candela;
      tavern.light.visible = night > 0.01;
      for (const m of ridgeMats) m.color.copy(m.userData.base).multiplyScalar(1 - 0.88 * night);
      leafMat.uniforms.uGust.value = gust;
    },
  };
}
