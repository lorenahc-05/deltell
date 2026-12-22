import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { studioEnvironment } from './common.js';
import { buildLook } from './garments.js';

const $ = (s) => document.querySelector(s);
if (new URLSearchParams(location.search).has('embed')) document.documentElement.classList.add('embed');
const stage = $('#stage');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const TEX = coarse ? 1024 : 2048;

/* ---------- escena ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
const FAR = { pos: new THREE.Vector3(1.0, 1.3, 4.2), target: new THREE.Vector3(0, 0.93, 0) };
camera.position.copy(FAR.pos);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(FAR.target);
Object.assign(controls, {
  enableDamping: true, enablePan: false, minDistance: 0.3, maxDistance: 5,
  minPolarAngle: 0.35, maxPolarAngle: Math.PI * 0.53, autoRotate: !reduceMotion, autoRotateSpeed: 0.7,
});
controls.update();
scene.environment = studioEnvironment(renderer);

const LIGHT_POS = new THREE.Vector3(-2.2, 3.4, 2.6);
const key = new THREE.DirectionalLight(0xfff4ea, 1.1);
key.position.copy(LIGHT_POS);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 2, bottom: -0.5, near: 0.5, far: 10 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 5;
scene.add(key);
const lightDir = LIGHT_POS.clone().normalize();

const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.ShadowMaterial({ opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

/* ---------- maniquí con el look ---------- */
const look = buildLook({ maxAniso, texSize: TEX });
scene.add(look.root);
const { fur, leather, crocTex, stole, skirtGroup } = look;
const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(0.42, 0.44, 0.02, 64),
  new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: 0.5, metalness: 0.4 }),
);
plinth.position.y = -0.01;
plinth.receiveShadow = true;
scene.add(plinth);

/* ---------- interfaz ---------- */
const FUR_COLORS = {
  burdeos: { name: 'Burdeos y negro', root: '#0e0307', tip: '#5a1326', dark: '#0e0608', darkMix: 0.95 },
  negro: { name: 'Negro', root: '#050405', tip: '#2a2630', dark: '#050405', darkMix: 0.5 },
  camel: { name: 'Camel', root: '#2a1a0f', tip: '#c49a68', dark: '#6b4a2a', darkMix: 0.6 },
  humo: { name: 'Gris humo', root: '#16151a', tip: '#9a98a3', dark: '#3a3841', darkMix: 0.6 },
};
const LEATHER_COLORS = {
  negro: { name: 'Negro', hex: '#19181c' },
  burdeos: { name: 'Burdeos', hex: '#4a0f22' },
  chocolate: { name: 'Chocolate', hex: '#3a2218' },
};

function chips(box, items, onPick, first) {
  for (const [id, it] of Object.entries(items)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = it.name; b.dataset.id = id;
    b.setAttribute('aria-pressed', String(id === first));
    b.addEventListener('click', () => {
      box.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      onPick(id, it);
    });
    box.append(b);
  }
}
chips($('#furcolor'), FUR_COLORS, (_, c) => fur.setColors(c), 'burdeos');
chips($('#leathercolor'), LEATHER_COLORS, (_, c) => leather.color.set(c.hex), 'negro');
fur.setColors(FUR_COLORS.burdeos);

const FUR_LEN = 0.03;
$('#furlen').addEventListener('input', (e) => { fur.uniforms.uLen.value = FUR_LEN * Number(e.target.value); });
$('#gloss').addEventListener('input', (e) => { leather.clearcoat = Number(e.target.value); });
$('#scales').addEventListener('input', (e) => {
  const k = Number(e.target.value);
  for (const t of [crocTex.map, crocTex.normalMap, crocTex.roughnessMap]) t.repeat.set(1 / k, 1 / k);
});
$('#show-stole').addEventListener('change', (e) => { stole.visible = e.target.checked; });
$('#show-skirt').addEventListener('change', (e) => { skirtGroup.visible = e.target.checked; });

const spin = $('#spin');
spin.checked = controls.autoRotate;
spin.addEventListener('change', () => { controls.autoRotate = spin.checked; });
controls.addEventListener('start', () => { controls.autoRotate = false; spin.checked = false; tween = null; });

let tween = null;
function flyTo(v) {
  controls.autoRotate = false; spin.checked = false;
  if (reduceMotion) { camera.position.copy(v.pos); controls.target.copy(v.target); return; }
  tween = { t0: performance.now(), ms: 1100, p0: camera.position.clone(), p1: v.pos.clone(), g0: controls.target.clone(), g1: v.target.clone() };
}
const VIEWS = {
  general: FAR,
  estola: { pos: new THREE.Vector3(0.38, 1.58, 0.92), target: new THREE.Vector3(0, 1.4, 0.05) },
  falda: { pos: new THREE.Vector3(0.42, 0.72, 0.85), target: new THREE.Vector3(0, 0.66, 0.1) },
};
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => flyTo(VIEWS[b.dataset.view])));

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

renderer.setAnimationLoop(() => {
  if (tween) {
    const k = Math.min(1, (performance.now() - tween.t0) / tween.ms);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, e);
    controls.target.lerpVectors(tween.g0, tween.g1, e);
    if (k >= 1) tween = null;
  }
  controls.update();
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  fur.updateLight(camera, lightDir);
  renderer.render(scene, camera);
});
$('#loading').hidden = true;
window.__look = { camera, controls, fur, leather, flyTo, VIEWS };

if (document.documentElement.classList.contains('embed')) addEventListener('keydown', (e) => { if (e.key === 'Escape') parent.postMessage('close-look', '*'); });
