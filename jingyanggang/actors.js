// 角色占位骨架：武松（1.82 m）与吊睛白额大虫（身长 2.6 m，肩高 0.95 m）。
// 全部由代码几何体搭成，动作是程序化的（走、饮、抡棒、扑、吼、倒）。
// 之后换成 AI 生成的真模型时，只需替换 root 里的网格，动作接口不变。
import * as THREE from 'three';
import { canvasTex, lathe, rng } from './kit.js';

const mat = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
function mesh(geo, material) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (w, h, d, material) => mesh(new THREE.BoxGeometry(w, h, d), material);
const tube = (r0, r1, len, material, seg = 12) => mesh(new THREE.CylinderGeometry(r0, r1, len, seg), material);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

// ---------------------------------------------------------------- 武松
export function buildWusong() {
  const cloth = mat('#6d5a45'), pants = mat('#4d4239'), belt = mat('#7c2e22'), skin = mat('#c08a62');
  const cap = mat('#33261c'), straw = mat('#b7a070'), hat = mat('#7b6646'), staffMat = mat('#6b5236', 0.7), beard = mat('#1e1814');
  const bowlMat = mat('#d8d0bd', 0.35);

  const root = new THREE.Group(); root.name = 'wusong';
  const body = new THREE.Group(); body.position.y = 0.93; root.add(body);          // 髋高

  const torso = box(0.44, 0.60, 0.25, cloth); torso.position.y = 0.32; body.add(torso);
  const sash = box(0.47, 0.09, 0.27, belt); sash.position.y = 0.08; body.add(sash);
  const collar = box(0.3, 0.06, 0.26, mat('#d9cfbc')); collar.position.set(0, 0.6, 0.01); body.add(collar);   // 交领
  const felt = mesh(new THREE.ConeGeometry(0.27, 0.1, 18), hat);                    // 毡笠儿背在脊梁上
  felt.rotation.x = -Math.PI / 2; felt.position.set(0, 0.42, -0.19); body.add(felt);

  const head = new THREE.Group(); head.position.y = 0.66; body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.115, 20, 14), skin); skull.position.y = 0.11; head.add(skull);
  const hood = mesh(lathe([[0.001, 0.1], [0.125, 0.1], [0.132, 0.17], [0.112, 0.24], [0.06, 0.3], [0.001, 0.31]], 18), cap);
  head.add(hood);
  for (const sx of [-1, 1]) { const tail = box(0.035, 0.16, 0.03, cap); tail.position.set(sx * 0.07, 0.05, -0.12); tail.rotation.z = sx * 0.25; head.add(tail); }
  const chin = box(0.17, 0.1, 0.07, beard); chin.position.set(0, 0.015, 0.085); head.add(chin);   // 络腮胡

  const limb = (x, y, w, h, d, m, hand) => {
    const g = new THREE.Group(); g.position.set(x, y, 0);
    const upper = box(w, h, d, m); upper.position.y = -h / 2; g.add(upper);
    if (hand) { const hnd = box(0.09, 0.1, 0.1, skin); hnd.position.y = -h - 0.03; g.add(hnd); }
    body.add(g); return g;
  };
  const armR = limb(-0.27, 0.56, 0.11, 0.56, 0.12, cloth, true);     // 面朝 +Z 时右手在 -X
  const armL = limb(0.27, 0.56, 0.11, 0.56, 0.12, cloth, true);
  const legR = limb(-0.11, 0, 0.15, 0.88, 0.17, pants, false);
  const legL = limb(0.11, 0, 0.15, 0.88, 0.17, pants, false);
  for (const leg of [legR, legL]) { const shoe = box(0.14, 0.07, 0.27, straw); shoe.position.set(0, -0.9, 0.04); leg.add(shoe); }

  // 梢棒：挂在 body 上由姿态驱动（走时横拖，抡时举过头顶）
  const staff = tube(0.022, 0.026, 1.7, staffMat, 8); body.add(staff);
  // 酒碗：只在饮酒时出现在右手
  const bowl = mesh(lathe([[0.001, 0.012], [0.05, 0.012], [0.085, 0.04], [0.1, 0.075], [0.092, 0.075], [0.075, 0.045], [0.04, 0.022], [0.001, 0.022]], 16), bowlMat);
  bowl.position.set(0, -0.66, 0.06); bowl.visible = false; armR.add(bowl);

  const STAFF = {
    carry: { p: [-0.36, 0.14, 0.08], r: [1.22, 0, 0.08] },     // 横拖着梢棒
    up:    { p: [0, 0.86, 0.1],     r: [-0.55, 0, 0] },        // 双手抡起
    down:  { p: [0, 0.34, 0.6],     r: [1.5, 0, 0] },          // 劈下
  };
  const _p = new THREE.Vector3(), _e = new THREE.Euler();

  return {
    root, body, head, armR, armL, legR, legL, staff, bowl,
    /** 折断哨棒：只剩半截棒橛。 */
    setBroken(b) { staff.scale.y = b ? 0.48 : 1; },
    /**
     * 姿态参数（都是 0..1，除 walk 是相位弧度）：
     * walk+amp 行走；drink 举碗仰头；raise/swing 抡棒；lie 躺倒；punch 挥拳相位；kneel 揪虎时的前倾。
     */
    pose({ walk = 0, amp = 0, drink = 0, raise = 0, swing = 0, lie = 0, punch = 0, kneel = 0 }) {
      const s = Math.sin(walk), c = Math.cos(walk);
      const moving = amp * (1 - lie) * (1 - kneel);
      legL.rotation.x = s * 0.55 * moving; legR.rotation.x = -s * 0.55 * moving;
      armL.rotation.x = -s * 0.42 * moving; armR.rotation.x = s * 0.2 * moving;
      armL.rotation.z = armR.rotation.z = 0;
      body.position.y = 0.93 + Math.abs(c) * 0.028 * moving - 0.16 * kneel - 0.62 * lie;
      body.rotation.set(0.34 * kneel, 0, s * 0.03 * moving);

      // 饮酒：右手举碗至嘴边，仰头一饮而尽
      if (drink > 0) { armR.rotation.x = lerp(armR.rotation.x, -1.95, drink); armR.rotation.z = -0.25 * drink; head.rotation.x = -0.42 * drink; }
      else head.rotation.x = 0;

      // 抡棒：先举过头顶，再劈下
      if (raise > 0 || swing > 0) {
        armR.rotation.x = lerp(lerp(armR.rotation.x, -2.75, raise), -0.95, swing);
        armL.rotation.x = lerp(lerp(armL.rotation.x, -2.6, raise), -0.9, swing);
        armR.rotation.z = lerp(0.2 * raise, 0, swing); armL.rotation.z = lerp(-0.2 * raise, 0, swing);
        body.rotation.x += lerp(-0.18 * raise, 0.42, swing);
      }
      // 揪住顶花皮挥拳：左臂前伸揪住，右拳一下一下往下打
      if (kneel > 0) {
        armL.rotation.x = lerp(armL.rotation.x, -1.15, kneel);
        armR.rotation.x = lerp(armR.rotation.x, -0.75 + Math.sin(punch) * 0.55, kneel);
        body.rotation.x += 0.12 * Math.sin(punch) * kneel;
      }
      if (lie > 0) { body.rotation.x = lerp(body.rotation.x, -1.42, lie); armL.rotation.x = armR.rotation.x = lerp(armL.rotation.x, 0.25, lie); }

      // 梢棒
      const A = STAFF.carry, B = STAFF.up, C = STAFF.down;
      const k1 = clamp01(raise), k2 = clamp01(swing);
      _p.set(lerp(lerp(A.p[0], B.p[0], k1), C.p[0], k2), lerp(lerp(A.p[1], B.p[1], k1), C.p[1], k2), lerp(lerp(A.p[2], B.p[2], k1), C.p[2], k2));
      _e.set(lerp(lerp(A.r[0], B.r[0], k1), C.r[0], k2), lerp(lerp(A.r[1], B.r[1], k1), C.r[1], k2), lerp(lerp(A.r[2], B.r[2], k1), C.r[2], k2));
      staff.position.copy(_p); staff.rotation.copy(_e);
      staff.visible = drink < 0.05 && kneel < 0.05;
      bowl.visible = drink > 0.05;
    },
  };
}

// ---------------------------------------------------------------- 吊睛白额大虫
const tigerTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d8762b'; g.fillRect(0, 0, w, h);
  const r = rng(77);
  for (let y = 10; y < h; y += 20 + r() * 12) {                 // 横向条纹：绕身一周
    g.strokeStyle = '#17110c'; g.lineWidth = 5 + r() * 6;
    g.beginPath();
    for (let x = 0; x <= w; x += 16) { const yy = y + Math.sin(x * 0.06 + r() * 0.6) * 6; x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy); }
    g.stroke();
  }
}, { repeat: [1, 1] });

export function buildTiger() {
  const fur = new THREE.MeshStandardMaterial({ map: tigerTex, roughness: 0.85 });
  const white = mat('#efe6d6', 0.85), dark = mat('#17110c', 0.8);
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#e8b21c', emissive: '#ffb400', emissiveIntensity: 0.6, roughness: 0.4 });

  const root = new THREE.Group(); root.name = 'tiger';
  const body = new THREE.Group(); body.position.y = 0.8; root.add(body);

  const along = (geo) => { geo.rotateX(Math.PI / 2); return geo; };   // 圆柱轴线转到 Z（身长方向）
  const torso = mesh(along(new THREE.CylinderGeometry(0.27, 0.25, 1.15, 20)), fur); torso.scale.set(1.0, 1.06, 1); torso.position.z = -0.1; body.add(torso);
  const chest = mesh(new THREE.SphereGeometry(0.33, 22, 16), fur); chest.scale.set(1, 1.08, 1.05); chest.position.set(0, 0.03, 0.48); body.add(chest);
  const haunch = mesh(new THREE.SphereGeometry(0.3, 22, 16), fur); haunch.scale.set(1, 1.05, 1.1); haunch.position.set(0, 0.02, -0.62); body.add(haunch);
  const neck = mesh(along(new THREE.CylinderGeometry(0.2, 0.26, 0.46, 16)), fur); neck.rotation.x = -0.35; neck.position.set(0, 0.19, 0.78); body.add(neck);
  const belly = mesh(new THREE.SphereGeometry(1, 16, 10), white); belly.scale.set(0.24, 0.13, 0.62); belly.position.set(0, -0.22, -0.05); body.add(belly);   // 腹部白

  const head = new THREE.Group(); head.position.set(0, 0.3, 1.02); body.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.23, 22, 16), fur); skull.scale.set(1.06, 0.95, 1.0); skull.position.z = 0.05; head.add(skull);
  const snout = box(0.24, 0.17, 0.22, white); snout.position.set(0, -0.06, 0.24); head.add(snout);
  const nose = box(0.1, 0.06, 0.04, dark); nose.position.set(0, 0.0, 0.355); head.add(nose);
  const brow = box(0.27, 0.07, 0.09, white); brow.position.set(0, 0.135, 0.17); brow.rotation.x = -0.3; head.add(brow);   // 白额
  for (const sx of [-1, 1]) {
    const eye = box(0.075, 0.035, 0.03, eyeMat); eye.position.set(sx * 0.115, 0.06, 0.205); eye.rotation.z = sx * 0.42; head.add(eye);   // 吊睛
    const ear = mesh(new THREE.ConeGeometry(0.075, 0.12, 10), fur); ear.position.set(sx * 0.15, 0.23, -0.02); head.add(ear);
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.14, 0.12); head.add(jaw);
  const jawMesh = box(0.2, 0.06, 0.25, white); jawMesh.position.set(0, -0.03, 0.11); jaw.add(jawMesh);

  const legAt = (x, z) => {
    const g = new THREE.Group(); g.position.set(x, -0.12, z);
    const upper = tube(0.085, 0.1, 0.38, fur, 10); upper.position.y = -0.19; g.add(upper);
    const lower = tube(0.07, 0.075, 0.34, fur, 10); lower.position.y = -0.5; g.add(lower);
    const paw = box(0.17, 0.08, 0.24, white); paw.position.set(0, -0.64, 0.04); g.add(paw);
    body.add(g); return g;
  };
  const FL = legAt(0.17, 0.5), FR = legAt(-0.17, 0.5), HL = legAt(0.17, -0.6), HR = legAt(-0.17, -0.6);

  const tail = []; let parent = body;
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.position.set(0, i ? 0 : 0.12, i ? -0.36 : -0.9);
    const seg = mesh(along(new THREE.CylinderGeometry(0.05 - i * 0.006, 0.05 - (i - 1) * 0.006, 0.36, 8)), fur);
    seg.position.z = -0.18; g.add(seg);
    if (i === 3) { const tip = mesh(new THREE.SphereGeometry(0.05, 8, 6), dark); tip.position.z = -0.36; g.add(tip); }
    parent.add(g); parent = g; tail.push(g);
  }

  return {
    root, body, head, jaw, legs: { FL, FR, HL, HR }, tail,
    /**
     * 姿态参数：walk 相位 + amp 行走；roar 昂首；jaw 张口；leap 腾扑；fall 被击倒；tailUp 铁棒也似虎尾倒竖。
     */
    pose({ walk = 0, amp = 0, roar = 0, jawOpen = 0, leap = 0, fall = 0, tailUp = 0 }) {
      const s = Math.sin(walk), moving = amp * (1 - leap) * (1 - fall);
      FL.rotation.x = s * 0.5 * moving - 1.05 * leap; HR.rotation.x = s * 0.5 * moving + 0.85 * leap;
      FR.rotation.x = -s * 0.5 * moving - 1.05 * leap; HL.rotation.x = -s * 0.5 * moving + 0.85 * leap;
      const splay = fall * 0.55;
      FL.rotation.z = splay; FR.rotation.z = -splay; HL.rotation.z = splay; HR.rotation.z = -splay;
      body.position.y = 0.8 + Math.abs(Math.cos(walk)) * 0.03 * moving + 0.1 * leap - 0.46 * fall;
      body.rotation.set(-0.12 * roar - 0.34 * leap + 0.5 * fall, 0, 1.48 * fall);
      head.rotation.x = -0.42 * roar + 0.25 * leap;
      jaw.rotation.x = 0.78 * jawOpen + 0.3 * fall;
      tail.forEach((g, i) => {
        g.rotation.x = 0.12 + 0.42 * tailUp + (i === 0 ? 0.25 * leap : 0) - 0.1 * fall;
        g.rotation.y = Math.sin(walk * 0.5 - i * 0.7) * 0.26 * (1 - fall);
      });
    },
  };
}
