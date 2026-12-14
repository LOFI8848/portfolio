// 「三碗不过冈」叙事循环：武松走山道 → 酒店三碗 → 上冈读榜文 → 青石假寐 → 遇虎 → 一扑一掀一剪 →
// 棒打折断 → 揪住顶花皮拳打 → 虎倒。每一环的引文都出自《水浒传》第二十三回。
// 时间用页面时钟推进（不用 setTimeout），录屏时逐帧可复现。
import * as THREE from 'three';
import { pathAt, terrainH, sNear, SPOT } from './terrain.js';
import { tavernToWorld, spotToWorld, TAVERN } from './props.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (k) => k * k * (3 - 2 * k);
const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));       // t 在 [a,b] 内平滑升到 1

export function createNarrative({ group, wusong: ws, tiger: tg, env, hud, stoneTop }) {
  // ---------------------------------------------------------------- 场地坐标
  const S = SPOT.stone, D = SPOT.deadTree;
  const stand = tavernToWorld(TAVERN.counterX, TAVERN.D / 2 - 0.8 + 1.0);      // 柜台前站位
  const sTavern = sNear(stand.x, stand.z);
  const shrineStand = spotToWorld(SPOT.shrine, 0.2, 2.7);
  const sShrine = sNear(shrineStand.x, shrineStand.z);
  const sStone = sNear(S.x + 3, S.z);
  // 打虎的空场在青石东侧（石头与山道之间）：虎从石后跳出、越过青石扑下，枯树立在北侧
  const T_HIDE = { x: S.x - 9.5, z: S.z - 2 }, T_OUT = { x: S.x - 4.6, z: S.z - 0.4 }, T_LAND = { x: S.x + 4.2, z: S.z + 0.4 };
  const W_UP = { x: S.x + 6.0, z: S.z - 1.2 }, W_D1 = { x: S.x + 6.8, z: S.z + 1.6 }, W_D2 = { x: S.x + 6.2, z: S.z - 2.4 };
  const W_D3 = { x: S.x + 7.0, z: S.z + 0.4 }, W_HIT = { x: S.x + 5.0, z: S.z - 1.2 };
  // 揪虎的位置：虎头前方（虎在「棒打」时面朝武松）
  const hl = Math.hypot(W_HIT.x - T_LAND.x, W_HIT.z - T_LAND.z);
  const W_GRAB = { x: T_LAND.x + (W_HIT.x - T_LAND.x) / hl * 1.3, z: T_LAND.z + (W_HIT.z - T_LAND.z) / hl * 1.3 };

  // 靠在柜台边的梢棒（「把哨棒靠在一边」）
  const lean = tavernToWorld(TAVERN.counterX + 1.9, TAVERN.D / 2 - 0.35);
  const leanStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.7, 8), ws.staff.material);
  leanStaff.position.set(lean.x, terrainH(lean.x, lean.z) + 0.82, lean.z); leanStaff.rotation.set(0.16, SPOT.tavern.rot, 0.12);
  leanStaff.castShadow = true; leanStaff.visible = false; group.add(leanStaff);

  // ---------------------------------------------------------------- 状态
  let i = 0, t = 0, s = 0, walkPhase = 0, heading = 0, headingTo = 0, gust = 0, amp = 0, moving = false;
  let bowls = 0, loops = 0;
  const tmp = {};
  const st = { id: 'approach', gust: 0, light: 'noon', paused: false, speed: 1, loops: 0 };
  const P = { walk: 0, amp: 0, drink: 0, raise: 0, swing: 0, lie: 0, punch: 0, kneel: 0 };
  const T = { walk: 0, amp: 0, roar: 0, jaw: 0, leap: 0, fall: 0, tailUp: 0 };

  const put = (o, x, z, y = terrainH(x, z)) => o.root.position.set(x, y, z);
  const face = (a) => { headingTo = a; };
  const faceTo = (o, x, z) => { const r = o.root.position; face(Math.atan2(x - r.x, z - r.z)); };

  /** 沿山道走，返回是否到达 target 里程。 */
  function walkPath(target, speed, dt) {
    moving = true;
    s = Math.min(s + speed * dt, target);
    const p = pathAt(s, tmp);
    ws.root.position.set(p.x, p.y, p.z);
    face(Math.atan2(p.tx, p.tz));
    walkPhase += speed * dt * 3.9;
    return s >= target - 1e-3;
  }
  /** 离开山道直走一点，返回是否到达。 */
  function walkTo(x, z, speed, dt) {
    const r = ws.root.position, dx = x - r.x, dz = z - r.z, d = Math.hypot(dx, dz);
    if (d < 0.06) return true;
    moving = true;
    const k = Math.min(d, speed * dt);
    put(ws, r.x + dx / d * k, r.z + dz / d * k);
    face(Math.atan2(dx, dz)); walkPhase += k * 3.9;
    return d - k < 0.06;
  }
  const moveTiger = (a, b, k, lift = 0) => {
    const x = lerp(a.x, b.x, k), z = lerp(a.z, b.z, k);
    put(tg, x, z, terrainH(x, z) + lift);
  };

  // ---------------------------------------------------------------- 分镜
  const steps = [
    { id: 'approach', light: 'noon', cap: ['冈下 · 晌午', '武松在路上行了几日，来到阳谷县地面。正是晌午时候，走得肚中饥渴，望见前面有一家酒店。'],
      enter() { s = sTavern - 24; const p = pathAt(s, tmp); put(ws, p.x, p.z); face(Math.atan2(p.tx, p.tz)); bowls = 0; },
      tick(dt) { return walkPath(sTavern, 2.4, dt); } },
    { id: 'toCounter', cap: ['酒店', '门前挑着一面旗，上头写着五个字：“三碗不过冈。”'],
      tick(dt) { const done = walkTo(stand.x, stand.z, 1.9, dt); if (done) faceTo(ws, lean.x, lean.z); return done && Math.abs(heading - headingTo) < 0.05; } },
    { id: 'drink1', bowls: 1, cap: ['第一碗', '“这酒好生有气力！”店家道：“我这酒叫做透瓶香，又叫做出门倒。”'],
      enter() { leanStaff.visible = true; },
      tick(dt) { P.drink = ease(t, 0.2, 0.9) * (1 - ease(t, 2.3, 3.0)); return t > 3.2; } },
    { id: 'drink2', bowls: 2, light: 'afternoon', cap: ['第二碗', '恰好吃了三碗酒，店家再也不来筛了。'],
      tick(dt) { P.drink = ease(t, 0.2, 0.9) * (1 - ease(t, 2.3, 3.0)); return t > 3.2; } },
    { id: 'drink3', bowls: 3, cap: ['第三碗', '武松笑道：“原来这样。我吃了三碗，如何不醉？”'],
      tick(dt) { P.drink = ease(t, 0.2, 0.9) * (1 - ease(t, 2.3, 3.0)); return t > 3.2; } },
    { id: 'more', bowls: 3, light: 'dusk', cap: ['再筛三碗来', '武松从身边拿出些银子来：“再筛三碗来！”店家无奈，前后共吃了十八碗。'],
      tick(dt) { P.drink = ease(t, 0.2, 0.8) * (1 - ease(t, 2.6, 3.3)); return t > 3.6; } },
    { id: 'leave', cap: ['提棒上冈', '吃完了，提着哨棒就走。店家赶出来叫道：“前面景阳冈上有只吊睛白额大虫！”'],
      enter() { leanStaff.visible = false; P.drink = 0; bowls = 0; },
      tick(dt) { const p = pathAt(sTavern, tmp); return walkTo(p.x, p.z, 2.2, dt); } },
    { id: 'climb', cap: ['上冈', '武松提了哨棒，大着步自过景阳冈来。约行了四五里路，见一大树，刮去了皮，上写两行字。'],
      tick(dt) { return walkPath(sShrine, 2.8, dt); } },
    { id: 'shrine', cap: ['山神庙 · 印信榜文', '“阳谷县示：为这景阳冈上新有一只大虫……可于巳、午、未三个时辰，结伴过冈。”武松读了，方知端的有虎。'],
      enter() { const p = pathAt(sShrine, tmp); put(ws, p.x, p.z); },
      tick(dt) { const done = walkTo(shrineStand.x, shrineStand.z, 2.0, dt); if (done) faceTo(ws, SPOT.shrine.x, SPOT.shrine.z); return t > 6.5; } },
    { id: 'ridge', cap: ['乱树林', '“怕甚么鸟！且只顾上去，看怎地！”一步步上那冈子来。'],
      enter() { const p = pathAt(sShrine, tmp); put(ws, p.x, p.z); },
      tick(dt) { return walkPath(sStone, 2.8, dt); } },
    { id: 'toStone', cap: ['大青石', '见一块光挞挞大青石，把梢棒倚在一边，放翻身体，却待要睡。'],
      tick(dt) { const done = walkTo(S.x + 0.2, S.z + 0.1, 2.0, dt); if (done) { P.lie = ease(t, 0.2, 1.6); ws.root.position.y = lerp(terrainH(S.x + 0.2, S.z + 0.1), stoneTop, P.lie); face(0.9); } return t > 2.2; } },
    { id: 'sleep', cap: ['大青石', '此时正是十月间天气，日短夜长。那轮红日，厌厌地相傍下山。'],
      tick(dt) { P.lie = 1; ws.root.position.y = stoneTop; return t > 4.2; } },
    { id: 'wind', cap: ['起风', '原来但凡世上云生从龙，风生从虎。那一阵风过处，只听得乱树背后扑地一声响。'],
      tick(dt) { gust = ease(t, 0, 1.6); P.lie = 1 - ease(t, 0.4, 1.6); ws.root.position.y = lerp(terrainH(S.x + 0.2, S.z + 0.1), stoneTop, P.lie); return t > 2.6; } },
    { id: 'tigerOut', cap: ['吊睛白额大虫', '跳出一只吊睛白额大虫来！武松见了，叫声：“呵呀！”从青石上翻将下来，便拿那条梢棒在手里。'],
      enter() { tg.root.visible = true; moveTiger(T_HIDE, T_HIDE, 0); },
      tick(dt) {
        const k = ease(t, 0.1, 1.5);
        moveTiger(T_HIDE, T_OUT, k, Math.sin(k * Math.PI) * 0.9);
        T.leap = Math.sin(k * Math.PI); T.amp = 0; faceTo(tg, W_UP.x, W_UP.z);
        walkTo(W_UP.x, W_UP.z, 4.5, dt); faceTo(ws, tg.root.position.x, tg.root.position.z);   // 从青石上翻下来
        return t > 2.0;
      } },
    { id: 'roar', cap: ['虎啸', '那大虫吼一声，却似半天里起个霹雳，振得那山冈也动。把这铁棒也似虎尾倒竖起来。'],
      tick(dt) { T.roar = ease(t, 0.2, 0.9); T.jaw = ease(t, 0.3, 0.8) * (1 - ease(t, 2.4, 3.0)); T.tailUp = ease(t, 0.4, 1.2); return t > 3.4; } },
    { id: 'pounce', cap: ['一扑', '那大虫又饥又渴，把两只爪在地下略按一按，和身望上一扑，从半空里撺将下来。武松只一闪，闪在大虫背后。'],
      enter() { T.roar = 0; T.jaw = 0; T.tailUp = 0; },
      tick(dt) {
        const k = ease(t, 0.25, 1.25);
        moveTiger(T_OUT, T_LAND, k, Math.sin(k * Math.PI) * 1.5);
        T.leap = Math.sin(k * Math.PI); faceTo(tg, T_LAND.x, T_LAND.z);
        walkTo(lerp(W_UP.x, W_D1.x, k), lerp(W_UP.z, W_D1.z, k), 6, dt); faceTo(ws, tg.root.position.x, tg.root.position.z);
        return t > 1.8;
      } },
    { id: 'kick', cap: ['一掀', '那大虫背后看人最难，便把前爪搭在地下，把腰胯一掀，掀将起来。武松只一躲，躲在一边。'],
      enter() { T.leap = 0; },
      tick(dt) {
        const k = ease(t, 0.2, 1.3);
        tg.root.rotation.y = lerp(Math.atan2(T_LAND.x - T_OUT.x, T_LAND.z - T_OUT.z), Math.atan2(W_D2.x - T_LAND.x, W_D2.z - T_LAND.z), k);
        moveTiger(T_LAND, { x: T_LAND.x + 0.5, z: T_LAND.z - 0.3 }, k, 0);
        T.walk = t * 9; T.amp = 0.5; T.leap = 0.35 * Math.sin(k * Math.PI);
        walkTo(lerp(W_D1.x, W_D2.x, k), lerp(W_D1.z, W_D2.z, k), 6, dt); faceTo(ws, tg.root.position.x, tg.root.position.z);
        return t > 1.9;
      } },
    { id: 'swipe', cap: ['一剪', '把这铁棒也似虎尾倒竖起来，只一剪，武松却又闪在一边。原来那大虫拿人，只是一扑、一掀、一剪。'],
      tick(dt) {
        const k = ease(t, 0.2, 1.2);
        const a0 = tg.root.rotation.y, a1 = Math.atan2(W_D3.x - T_LAND.x, W_D3.z - T_LAND.z);
        tg.root.rotation.y = lerp(a0, a1 + Math.PI * 2, k);
        T.tailUp = Math.sin(k * Math.PI); T.amp = 0.6; T.walk = t * 10;
        walkTo(lerp(W_D2.x, W_D3.x, k), lerp(W_D2.z, W_D3.z, k), 6, dt); faceTo(ws, tg.root.position.x, tg.root.position.z);
        return t > 1.9;
      } },
    { id: 'swing', cap: ['棒打折断', '武松双手抡起梢棒，尽平生气力只一棒——一棒劈不着大虫，正打在枯树上，把那条梢棒折做两截，只拿得一半在手里。'],
      enter() { tg.root.rotation.y = Math.atan2(W_HIT.x - T_LAND.x, W_HIT.z - T_LAND.z); T.tailUp = 0; T.amp = 0; },
      tick(dt) {
        walkTo(W_HIT.x, W_HIT.z, 3.5, dt); faceTo(ws, D.x, D.z);
        P.raise = ease(t, 0.15, 0.75) * (1 - ease(t, 0.95, 1.15)); P.swing = ease(t, 0.95, 1.2);
        if (t > 1.2) ws.setBroken(true);
        T.jaw = 0.5 * ease(t, 1.2, 1.5);
        return t > 2.3;
      } },
    { id: 'grab', cap: ['揪住顶花皮', '武松将半截棒丢在一边，两只手就势把大虫顶花皮揪住，一按按将下来。那大虫急要挣扎，早没有了气力。'],
      enter() { ws.setBroken(false); P.swing = 0; P.raise = 0; },
      tick(dt) {
        const k = ease(t, 0.1, 0.9);
        walkTo(lerp(W_HIT.x, W_GRAB.x, k), lerp(W_HIT.z, W_GRAB.z, k), 5, dt);
        P.kneel = ease(t, 0.5, 1.2); P.punch = t * 11;
        faceTo(ws, tg.root.position.x, tg.root.position.z);
        T.jaw = 0.6; T.fall = ease(t, 2.2, 4.2); T.amp = (1 - T.fall) * 0.7; T.walk = t * 12;
        if (t > 4.2) P.kneel = 1 - ease(t, 4.4, 5.4) * 0.85;
        return t > 6.2;
      } },
    { id: 'won', light: 'night', cap: ['景阳冈上', '武松尽平昔神威，半歇儿把大虫打做一堆，却似倘着一个锦布袋。那大虫动弹不得，口里兀自气喘。'],
      tick(dt) { T.fall = 1; T.amp = 0; T.jaw = 0.35; P.kneel = 1 - ease(t, 0.2, 1.4); gust = 1 - ease(t, 0, 3); return t > 6.5; } },
    { id: 'loop', cap: ['循环', '那大虫气都没了。武松就去那大青石上坐了一会儿，一步步地捱下冈子来。'],
      enter() { st.fade = 0; },
      tick(dt) { st.fade = ease(t, 0.3, 1.6); if (t > 1.7) { loops++; restart(); } return false; } },
  ];

  function enter(n) {
    i = n; t = 0;
    const st0 = steps[i];
    st.id = st0.id;
    for (const k of Object.keys(P)) P[k] = 0;
    for (const k of Object.keys(T)) T[k] = 0;
    if (st0.light) { env.set(st0.light, st0.light === 'dusk' ? 9 : 6); st.light = st0.light; }
    if (st0.bowls !== undefined) bowls = st0.bowls;
    hud?.caption(st0.cap[0], st0.cap[1], bowls);
    st0.enter?.();
  }

  function restart() {
    tg.root.visible = false; leanStaff.visible = false;
    ws.setBroken(false);
    gust = 0; st.fade = 0; bowls = 0; st.loops = loops;
    env.set('noon', 1.2);
    enter(0);
  }

  function update(dt) {
    if (st.paused) return;
    dt *= st.speed;
    t += dt;
    moving = false;
    const done = steps[i].tick(dt);
    amp += ((moving ? 1 : 0) - amp) * Math.min(1, dt * 8);       // 停下时腿收回到站姿
    // 朝向平滑转过去
    let d = headingTo - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    heading += d * Math.min(1, dt * 9);
    ws.root.rotation.y = heading;
    P.walk = walkPhase; P.amp = amp;
    ws.pose(P); tg.pose({ ...T, walk: T.walk || walkPhase });
    st.gust = gust; st.loops = loops; st.bowls = bowls;
    if (done) enter(i + 1);
  }

  // ---------------------------------------------------------------- 镜头提示
  const focus = new THREE.Vector3(), camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
  function cameraHint() {
    const r = ws.root.position;
    focus.copy(r); focus.y += 1.3;
    const id = st.id;
    if (id === 'drink1' || id === 'drink2' || id === 'drink3' || id === 'more' || id === 'toCounter') {
      const c = tavernToWorld(-4.2, TAVERN.D / 2 + 5.2);
      camPos.set(c.x, terrainH(c.x, c.z) + 2.5, c.z); camTgt.set(stand.x, terrainH(stand.x, stand.z) + 1.5, stand.z);
    } else if (id === 'shrine') {
      const c = spotToWorld(SPOT.shrine, -3.6, 6.4);
      camPos.set(c.x, terrainH(c.x, c.z) + 2.4, c.z); camTgt.set(shrineStand.x + 1.5, terrainH(shrineStand.x, shrineStand.z) + 1.8, shrineStand.z);
    } else if (['tigerOut', 'roar', 'pounce', 'kick', 'swipe', 'swing', 'grab', 'won'].includes(id)) {
      // 打虎：机位固定在青石正东略偏北，人在画内、虎从石后跳出来、枯树在右侧
      const c = { x: S.x + 11.5, z: S.z - 2.5 };
      camPos.set(c.x, terrainH(c.x, c.z) + 3.0, c.z);
      camTgt.set((r.x + tg.root.position.x) / 2, (r.y + tg.root.position.y) / 2 + 1.0, (r.z + tg.root.position.z) / 2);
      if (id === 'won' || id === 'grab') { camPos.y += 0.5; }
    } else if (id === 'toStone' || id === 'sleep' || id === 'wind') {
      const c = { x: S.x + 10.5, z: S.z + 1.5 };
      camPos.set(c.x, terrainH(c.x, c.z) + 2.6, c.z); camTgt.set(S.x, stoneTop + 0.4, S.z);
    } else {
      // 走山道：跟在右后方，镜头随路起伏
      const hx = Math.sin(heading), hz = Math.cos(heading);
      const cx = r.x - hx * 6.2 - hz * 3.4, cz = r.z - hz * 6.2 + hx * 3.4;
      camPos.set(cx, Math.max(terrainH(cx, cz) + 1.9, r.y + 2.5), cz);
      camTgt.set(r.x + hx * 2.5, r.y + 1.5, r.z + hz * 2.5);
    }
    return { pos: camPos, tgt: camTgt };
  }

  restart();
  /** 快进若干秒（不渲染，逐帧推进，结果与正常播放一致）。 */
  function advance(seconds) { for (let k = 0; k < seconds * 30; k++) update(1 / 30); }
  /** 直接跳到某个环节：id 见 steps。 */
  function seekStep(id) { for (let k = 0; k < 9000 && st.id !== id; k++) update(1 / 30); }
  return { update, restart, advance, seekStep, cameraHint, state: st, steps: steps.map((x) => x.id), focus, sTavern, sShrine, sStone };
}
