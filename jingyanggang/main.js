// 渲染器、相机、后期、画质档、镜头飞行、跟拍与帧循环。
//   ?view=tavern|road|shrine|stone|aerial   ?light=noon|afternoon|dusk|night
//   ?quality=high|balanced|fast   ?story=0（不跑叙事，只看场景）  ?record=1（隐藏界面）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createEnvironment, U } from './env.js';
import { buildScene } from './scene.js';
import { terrainH, SPOT } from './terrain.js';

const params = new URLSearchParams(location.search);
const RECORD = params.has('record');
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORY = params.get('story') !== '0';

// 具名机位：位置 + 注视点。高度都从地形取，机位不会埋进土里。
const at = (x, z, h) => [x, terrainH(x, z) + h, z];
export const VANTAGE = {
  tavern: { pos: at(SPOT.tavern.x - 9, SPOT.tavern.z + 8.5, 2.6), tgt: at(SPOT.tavern.x - 1, SPOT.tavern.z, 2.2) },
  road:   { pos: at(-4.5, 20, 2.2), tgt: at(3, -6, 3.0) },
  shrine: { pos: at(SPOT.shrine.x - 7.5, SPOT.shrine.z + 5.5, 2.2), tgt: at(SPOT.shrine.x, SPOT.shrine.z, 1.8) },
  stone:  { pos: at(SPOT.stone.x + 11.5, SPOT.stone.z - 2.5, 3.0), tgt: at(SPOT.stone.x, SPOT.stone.z, 0.8) },
  aerial: { pos: [46, 52, 62], tgt: [0, 6, -14] },
};

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: RECORD, stencil: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
let pixelRatio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight, false);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.3, 6000);   // 长焦：竖线不畸变，模型不像玩具
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.07;
controls.maxPolarAngle = 1.52; controls.minDistance = 3; controls.maxDistance = 220;
camera.fov = fitFov(camera.aspect); camera.updateProjectionMatrix();

const env = createEnvironment(renderer, scene, { preset: params.get('light') || 'noon', scale: 120 });

// ---- HUD
const $ = (id) => document.getElementById(id);
const hud = {
  caption(title, quote, bowls) {
    $('capT').textContent = title; $('capQ').textContent = quote;
    $('bowls').textContent = bowls > 0 ? `已吃 ${bowls} 碗` : '';
    $('bowls').hidden = !bowls;
  },
};
const world = buildScene({ env, hud });
scene.add(world.group);
scene.traverse((o) => { if (o.isPoints || o.renderOrder < 0) o.userData.noAO = true; });
// ?step=drink1 直接跳到某一环；?t=5 再往后快进 5 秒（两个可以同时用）
if (params.get('step')) world.story.seekStep(params.get('step'));
if (params.has('t')) world.story.advance(Number(params.get('t')));

const startView = VANTAGE[params.get('view')];
let follow = STORY && !startView && !RECORD;
if (startView) { camera.position.set(...startView.pos); controls.target.set(...startView.tgt); }
else { const h = world.story.cameraHint(); camera.position.copy(h.pos); controls.target.copy(h.tgt); }
controls.update();
if (!STORY) world.story.state.paused = true;

// ---- 后期：MSAA 半浮点目标 → 环境光遮蔽 → 泛光 → 色调映射 + sRGB
class SelectiveGTAO extends GTAOPass {
  overrideVisibility() {
    super.overrideVisibility();
    this.scene.traverse((o) => { if (o.userData.noAO) o.visible = false; });
  }
}
const size = renderer.getDrawingBufferSize(new THREE.Vector2());
const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const gtao = new SelectiveGTAO(scene, camera, size.x, size.y);
gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 16 });
gtao.updatePdMaterial({ radius: 6, rings: 2, samples: 16 });
gtao.blendIntensity = 0.8;
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.15, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function fitFov(aspect, base = 38, baseAspect = 16 / 9) {
  if (aspect >= baseAspect) return base;
  const h = Math.tan(THREE.MathUtils.degToRad(base) / 2) * baseAspect;
  return Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(h / aspect)), 75);
}
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.fov = fitFov(camera.aspect); camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight, false);
  composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

// ---- 画质档：连续慢帧自动降一档（录屏时不降）
const TIERS = ['high', 'balanced', 'fast'];
let quality = TIERS.includes(params.get('quality')) ? params.get('quality') : 'high';
function setQuality(q) {
  quality = q;
  pixelRatio = q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'balanced' ? Math.min(devicePixelRatio, 1.5) : 1;
  gtao.enabled = q === 'high';
  const ms = q === 'fast' ? 2048 : 4096;
  if (env.sun.shadow.mapSize.x !== ms) { env.sun.shadow.mapSize.set(ms, ms); env.sun.shadow.map?.dispose(); env.sun.shadow.map = null; }
  resize();
}
setQuality(quality);
const perf = { sum: 0, n: 0, since: 0 };
function watchFrameTime(dt, now) {
  if (RECORD || params.has('quality') || dt > 0.25) return;
  perf.sum += dt; perf.n++;
  if (now - perf.since > 3 && perf.n > 60) {
    if (perf.sum / perf.n > 1 / 40 && quality !== 'fast') setQuality(TIERS[TIERS.indexOf(quality) + 1]);
    perf.sum = 0; perf.n = 0; perf.since = now;
  }
}

// ---- 镜头飞行：越过中点、缓入缓出
let flight = null;
function flyTo(name, secs = 2.8) {
  const v = VANTAGE[name];
  if (!v) return;
  setFollow(false);
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = new THREE.Vector3(...v.pos), t1 = new THREE.Vector3(...v.tgt);
  const mid = p0.clone().lerp(p1, 0.5);
  mid.y = Math.max(mid.y, Math.max(p0.y, p1.y) + Math.min(p0.distanceTo(p1) * 0.22, 40) * 0.6);
  flight = { p0, t0, p1, t1, mid, start: performance.now() / 1000, secs: REDUCED ? 0.001 : secs };
  controls.enabled = false;
}
function stepFlight(now) {
  if (!flight) return;
  const k = Math.min((now - flight.start) / flight.secs, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const a = flight.p0.clone().lerp(flight.mid, e), b = flight.mid.clone().lerp(flight.p1, e);
  camera.position.copy(a.lerp(b, e));
  controls.target.copy(flight.t0).lerp(flight.t1, e);
  camera.lookAt(controls.target);
  if (k >= 1) { flight = null; controls.enabled = true; controls.update(); }
}

// ---- 跟拍：机位跟着叙事走；用户一拖就放手
function setFollow(on) {
  follow = on;
  $('follow').setAttribute('aria-pressed', String(on));
  if (on) for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', 'false');
}
controls.addEventListener('start', () => { if (follow) setFollow(false); });

// ---- 界面
const press = (attr, val) => document.querySelectorAll(`[${attr}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));
for (const b of document.querySelectorAll('[data-light]')) {
  b.addEventListener('click', () => { env.set(b.dataset.light); press('data-light', b.dataset.light); });
}
for (const b of document.querySelectorAll('[data-view]')) {
  b.addEventListener('click', () => { flyTo(b.dataset.view); press('data-view', b.dataset.view); });
}
$('play').addEventListener('click', () => {
  const p = !world.story.state.paused;
  world.story.state.paused = p; $('play').textContent = p ? '继续' : '暂停';
});
$('follow').addEventListener('click', () => setFollow(!follow));
$('speed').addEventListener('click', () => {
  const next = { 1: 2, 2: 4, 4: 1 }[world.story.state.speed];
  world.story.state.speed = next; $('speed').textContent = `×${next}`;
});
addEventListener('keydown', (e) => {
  const i = ['1', '2', '3', '4', '5'].indexOf(e.key);
  if (i >= 0) { const name = Object.keys(VANTAGE)[i]; flyTo(name); press('data-view', name); }
  if (e.key === ' ') { e.preventDefault(); $('play').click(); }
});
setFollow(follow);

if (RECORD) {
  controls.enabled = false;
  for (const el of document.querySelectorAll('.bar, .title, .cap, .note')) el.style.display = 'none';
  window.__recordFrame = () => {};
}
window.__app = { scene, camera, controls, renderer, env, flyTo, setQuality, VANTAGE, U, world };

let frames = 0, last = performance.now() / 1000;
function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(now - last, 0.1); last = now;
  U.uTime.value = now;
  world.update(now, dt);
  stepFlight(now);
  if (follow && !flight) {
    const h = world.story.cameraHint();
    camera.position.lerp(h.pos, 1 - Math.exp(-dt * 2.4));
    controls.target.lerp(h.tgt, 1 - Math.exp(-dt * 3.2));
  }
  if (!flight) controls.update();
  env.update(camera, controls.target);
  const night = U.uNight.value;
  bloom.strength = 0.12 + 0.5 * night;
  bloom.threshold = 0.9 - 0.15 * night;
  $('fade').style.opacity = world.story.state.fade || 0;
  $('phase').textContent = world.story.state.id;
  composer.render();
  watchFrameTime(dt, now);
  if (++frames === 3) { $('loader').classList.add('done'); window.__ready = true; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
