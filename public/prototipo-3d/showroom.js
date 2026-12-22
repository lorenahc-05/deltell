// Showroom DELTELL en primera persona. De momento solo el look 01 está vestido.
import * as THREE from 'three';
import { studioEnvironment } from './common.js';
import { buildLook, buildNudeMannequin } from './garments.js';
import { buildEntrance, DOOR } from './entrance.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const coarse = matchMedia('(pointer: coarse)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- renderer y cámara ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 1.75));
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xebebec);
scene.fog = new THREE.Fog(0xebebec, 24, 60);
scene.environment = studioEnvironment(renderer);
scene.environmentIntensity = 0.55;

const EYE = 1.62;
const camera = new THREE.PerspectiveCamera(66, 1, 0.05, 60);
camera.rotation.order = 'YXZ';
const player = { pos: new THREE.Vector3(0, EYE, 3.6), yaw: 0, pitch: -0.02 };

/* ---------- la sala ---------- */
const W = 14, L = 16, H = 4.6; // ancho, largo y alto
const Z_BACK = -11, Z_FRONT = Z_BACK + L;
const WALL = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.92 });

// Sala original (suelo, techo, paredes, zócalo, tiras y acentos). Se oculta cuando el kit de entorno está activo.
const KIT = { enabled: true };
const legacy = new THREE.Group();
legacy.name = 'sala_original';
scene.add(legacy);

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#cdcdcf'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 190 + Math.random() * 40;
    g.fillStyle = `rgba(${v},${v - 2},${v - 6},0.16)`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  g.strokeStyle = 'rgba(70,66,60,0.35)'; g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 509, 509);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 2, L / 2);
  t.anisotropy = maxAniso;
  return t;
}
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(W, L),
  new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.38, metalness: 0, envMapIntensity: 0.9 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, 0, Z_BACK + L / 2);
floor.receiveShadow = true;
legacy.add(floor);

const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshBasicMaterial({ color: 0xf2f2f2 }));
ceiling.rotation.x = Math.PI / 2;
ceiling.position.set(0, H, Z_BACK + L / 2);
legacy.add(ceiling);

function wall(w, h, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), WALL);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.receiveShadow = true;
  legacy.add(m);
  return m;
}
wall(W, H, 0, H / 2, Z_BACK, 0); // fondo
wall(L, H, -W / 2, H / 2, Z_BACK + L / 2, Math.PI / 2);
wall(L, H, W / 2, H / 2, Z_BACK + L / 2, -Math.PI / 2);

// zócalo
const baseboard = new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: 0.6 });
for (const [w, x, z, ry] of [[W, 0, Z_BACK + 0.01, 0], [L, -W / 2 + 0.01, Z_BACK + L / 2, Math.PI / 2], [L, W / 2 - 0.01, Z_BACK + L / 2, -Math.PI / 2]]) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.02), baseboard);
  b.position.set(x, 0.06, z);
  b.rotation.y = ry;
  legacy.add(b);
}

// tiras de luz en el techo
const strip = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.97, 0.92).multiplyScalar(2.2) });
for (const x of [-4.5, 0, 4.5]) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, L - 2), strip);
  s.position.set(x, H - 0.02, Z_BACK + L / 2);
  legacy.add(s);
}
// acento rosa a cada lado del fondo
const pink = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9347b').multiplyScalar(1.4) });
for (const x of [-4.6, 4.6]) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.4, 0.03), pink);
  s.position.set(x, 2.1, Z_BACK + 0.03);
  legacy.add(s);
}

/* ---------- fachada y portón de cristal ---------- */
const entrance = buildEntrance({ scene, zFront: Z_FRONT, roomWidth: W, roomHeight: H, interiorWall: WALL, maxAniso });
entrance.setLogo('rosa');

/* ---------- luz ---------- */
scene.add(new THREE.HemisphereLight(0xfffaf3, 0xbdb7ad, 0.85));

function spot(x, z, { shadow = false, power = 55 } = {}) {
  const s = new THREE.SpotLight(0xfff1de, power, 0, 0.5, 0.65, 2);
  s.position.set(x * 0.9, H - 0.4, z + 1.1);
  s.target.position.set(x, 1.0, z);
  scene.add(s, s.target);
  if (shadow) {
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 4;
    s.shadow.camera.near = 1; s.shadow.camera.far = 9;
  }
  return s;
}

/* ---------- peana con sombra falsa ---------- */
function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(0,0,0,0.5)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const blob = blobTexture();
const plinthMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.5 });
const colliders = []; // {x, z, r}

function plinth(x, z, r, h) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, h, 64), plinthMat);
  m.position.set(x, h / 2, z);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  colliders.push({ x, z, r: r + 0.35 });
  return m;
}
function blobShadow(x, y, z, size) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  scene.add(m);
}

/* ---------- maniquíes desnudos ---------- */
const protoDown = buildNudeMannequin('down');
const protoHips = buildNudeMannequin('hips');
const NUDES = [
  [-4.3, 1.4, 'down'], [4.3, 1.4, 'hips'],
  [-4.3, -2.0, 'hips'], [4.3, -2.0, 'down'],
  [-4.3, -5.4, 'down'], [4.3, -5.4, 'hips'],
  [-2.1, -4.8, 'hips'], [2.1, -4.8, 'down'],
];
for (const [x, z, pose] of NUDES) {
  const h = 0.08;
  plinth(x, z, 0.5, h);
  const m = (pose === 'down' ? protoDown : protoHips).clone();
  m.position.set(x, h, z);
  m.rotation.y = Math.atan2(-x, -z + 2.5) + (Math.random() - 0.5) * 0.35; // miran hacia el pasillo
  scene.add(m);
  blobShadow(x, h + 0.003, z, 1.5);
  spot(x, z);
}

/* ---------- el look 01 en el fondo ---------- */
const LOOK_POS = new THREE.Vector3(0, 0, -8.2);
const PLINTH_H = 0.16;
plinth(LOOK_POS.x, LOOK_POS.z, 0.75, PLINTH_H);
const featuredSpot = spot(LOOK_POS.x, LOOK_POS.z, { shadow: true, power: 120 });
featuredSpot.position.set(0.8, H - 0.3, LOOK_POS.z + 2.6);
featuredSpot.target.position.set(0, 1.0, LOOK_POS.z);

const look = buildLook({ maxAniso, texSize: coarse ? 1024 : 1536 });
look.root.position.set(LOOK_POS.x, PLINTH_H, LOOK_POS.z);
scene.add(look.root);
look.fur.uniforms.uLen.value = 0.03;
look.fur.setColors({ root: '#0e0307', tip: '#5a1326', dark: '#0e0608', darkMix: 0.95 });
const lightDir = new THREE.Vector3(0.25, 1, 0.55).normalize();

// zona de clic
const hit = new THREE.Mesh(
  new THREE.CylinderGeometry(0.5, 0.5, 2.0, 12),
  new THREE.MeshBasicMaterial({ visible: false }),
);
hit.position.set(LOOK_POS.x, PLINTH_H + 0.95, LOOK_POS.z);
scene.add(hit);

/* ---------- kit de entorno DELTELL (8 GLB modulares) ---------- */
// Kit en metros: 18 x 14 x 6,2 m, suelo en Y=0, pared trasera en Z=-6,9, frente abierto hacia +Z.
// Las piezas "de cascarón" (suelo, paredes, techo, incrustaciones) se estiran para encajar en la sala;
// las decorativas (nichos, paneles, pantallas, pedestales) conservan su proporción y solo se recolocan.
// Cada pieza es un grupo con nombre en `kitGroups` (visible, mover, sustituir). No toca maniquíes ni peanas.
const kitGroups = {};
(async () => {
  if (!KIT.enabled) return;
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const KW = 18, KD = 13.8, KH = 6.2, KBACK = -6.9, KWALL = 8.79, KWALL_Z = -6.79;
    const sx = W / KW, sy = H / KH, sz = L / KD, u = 0.75;
    const zMap = (z) => Z_BACK + (z - KBACK) * sz;
    const SHELL = [['01_suelo', 'suelo'], ['02_paredes_base', 'paredes_base'], ['05_incrustaciones_suelo', 'incrustaciones_suelo'], ['06_techo_iluminacion', 'techo_iluminacion']];
    const DECOR = [['03_paneles_fondo', 'paneles_fondo'], ['04_nichos_laterales', 'nichos_laterales'], ['07_pantallas_metalicas', 'pantallas_metalicas'], ['08_mobiliario_escenico', 'mobiliario_escenico']];
    const load = (f) => loader.loadAsync(`./models/kit/${f}.glb`);
    const [shell, decor] = await Promise.all([Promise.all(SHELL.map(([f]) => load(f))), Promise.all(DECOR.map(([f]) => load(f)))]);

    const prep = (root) => root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = true;
      for (const m of [].concat(o.material)) if (m.map) m.map.anisotropy = maxAniso;
    });

    SHELL.forEach(([, name], i) => {
      const g = new THREE.Group();
      g.name = `kit_${name}`;
      g.add(shell[i].scene);
      g.scale.set(sx, sy, sz);
      g.position.set(0, 0, Z_BACK - KBACK * sz);
      prep(g);
      scene.add(g);
      kitGroups[name] = g;
    });

    DECOR.forEach(([, name], i) => {
      const g = new THREE.Group();
      g.name = `kit_${name}`;
      g.add(decor[i].scene);
      const meshes = [];
      decor[i].scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
      meshes.forEach((mesh, k) => {
        const geo = mesh.geometry.clone();
        geo.computeBoundingBox();
        const b = geo.boundingBox.clone(), c = b.getCenter(new THREE.Vector3()), h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
        geo.translate(-c.x, -c.y, -c.z);
        mesh.geometry = geo;
        let px = c.x * sx, py = c.y * sy, pz = zMap(c.z);
        if (Math.abs(c.x) > 6.5) { // pegado a la pared lateral: conserva la holgura con el muro
          const sg = Math.sign(c.x), far = sg < 0 ? -b.min.x : b.max.x;
          px = sg * (KWALL * sx - (KWALL - far) * u - h.x * u);
        }
        if (c.z < -6 && Math.abs(c.x) < 8) { // pegado a la pared trasera
          pz = zMap(KWALL_Z) + (b.min.z - KWALL_Z) * u + h.z * u;
        }
        if (b.min.y < 0.3) py = b.min.y * sy + h.y * u; // apoyado en el suelo
        mesh.position.set(px, py, pz);
        mesh.scale.setScalar(u);
        if (name === 'mobiliario_escenico' && k < 4) colliders.push({ x: px, z: pz, r: h.x * u + 0.3 });
      });
      prep(g);
      scene.add(g);
      kitGroups[name] = g;
    });

    // el kit sustituye la sala original (no se duplican suelo ni paredes)
    legacy.visible = false;
    WALL.color.set(0xd9cdb9); // cara interior de la fachada, a juego con la piedra caliza

    // luz cálida discreta equivalente a los emisores LED del techo
    const ledLights = new THREE.Group();
    ledLights.name = 'kit_luces_led';
    for (const z of [3.5, -0.5, -4.5, -8.5]) {
      const p = new THREE.PointLight(0xffe2bd, 7, 9, 2);
      p.position.set(0, H - 0.5, z);
      ledLights.add(p);
    }
    scene.add(ledLights);
    kitGroups.luces_led = ledLights;
    scene.environmentIntensity = 0.7;
    window.__kit = { groups: kitGroups, legacy, toggle: (on) => { for (const g of Object.values(kitGroups)) g.visible = on; legacy.visible = !on; } };
  } catch (err) {
    console.warn('No se pudo cargar el kit de entorno', err);
    legacy.visible = true;
  }
})();

/* ---------- escaparate (GLB) contra la pared izquierda ---------- */
// El modelo viene con Z arriba (trimesh): se endereza y se escala para que quepa bajo el techo.
const SHOP = { enabled: false, scale: 0.74, z: -1.8, flip: false }; // desactivado: el kit de entorno ocupa esa pared
(async () => {
  if (!SHOP.enabled) return;
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync('./models/escaparate-prada.glb');
    const model = gltf.scene;
    model.rotation.x = -Math.PI / 2;
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name === 'Rotulo_PRADA') { // los UV del cartel no caen en la cara frontal: proyección plana (x, z)
        const g = o.geometry, p = g.attributes.position, uv = g.attributes.uv;
        g.computeBoundingBox();
        const { min, max } = g.boundingBox;
        for (let i = 0; i < p.count; i++) {
          uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), 1 - (p.getZ(i) - min.z) / (max.z - min.z));
        }
        uv.needsUpdate = true;
      }
      o.castShadow = o.receiveShadow = true;
      for (const m of [].concat(o.material)) if (m.map) m.map.anisotropy = maxAniso;
    });
    const shop = new THREE.Group();
    shop.add(model);
    shop.scale.setScalar(SHOP.scale);
    const half = 0.675 * SHOP.scale; // medio fondo del modelo
    shop.position.set(-W / 2 + half + 0.02, 0, SHOP.z);
    shop.rotation.y = Math.PI / 2 + (SHOP.flip ? Math.PI : 0); // la fachada mira al interior de la sala
    scene.add(shop);
    // luz propia para que el interior del escaparate no quede apagado
    const glow = new THREE.PointLight(0xfff1de, 6, 5, 2);
    glow.position.set(-W / 2 + 0.7, 2.6, SHOP.z);
    scene.add(glow);
    // colisiones: se camina por delante, no a través
    for (let dz = -1.2; dz <= 1.2; dz += 0.8) colliders.push({ x: -W / 2 + half * 2, z: SHOP.z + dz, r: 0.85 });
    window.__shop = shop;
  } catch (err) {
    console.warn('No se pudo cargar el escaparate', err);
  }
})();

/* ---------- textos en 3D: marca y cartela ---------- */
async function textPlane({ text, w, h, px, font, color, bg = null, letter = 0, align = 'center' }) {
  await document.fonts.load(`${px}px "Instrument Serif"`);
  const c = document.createElement('canvas');
  c.width = 2048; c.height = Math.round(2048 * (h / w));
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.fillStyle = color; g.textBaseline = 'middle'; g.textAlign = align;
  g.font = font;
  if ('letterSpacing' in g) g.letterSpacing = `${letter}px`;
  g.fillText(text, align === 'left' ? 0 : c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
}
(async () => {
  const plaque = await textPlane({ text: 'Look 01 · Estola de pelo y falda de cuero', w: 1.8, h: 0.2, px: 74, font: 'italic 400 74px "Instrument Serif"', color: '#3a3733' });
  plaque.rotation.x = -Math.PI / 2;
  plaque.position.set(0, 0.004, LOOK_POS.z + 1.25);
  scene.add(plaque);
})();

/* ---------- control en primera persona ---------- */
const keys = new Set();
function lockPointer() {
  try { const p = renderer.domElement.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* sin bloqueo: se mira arrastrando */ }
}
const joy = { x: 0, y: 0 };
let locked = false;
let paused = true; // hasta que se entra
let aimHit = false;

addEventListener('keydown', (e) => {
  if (paused) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
  if ((k === 'e' || k === 'enter') && nearLook()) openLook();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  document.body.classList.toggle('is-locked', locked);
});

function look_(dx, dy, k) {
  player.yaw -= dx * k;
  player.pitch = Math.max(-1.3, Math.min(1.3, player.pitch - dy * k));
}

const pointers = new Map(); // arrastre para mirar (sin bloqueo de ratón o en táctil)
let lastNdc = new THREE.Vector2(0, 0);
renderer.domElement.addEventListener('pointerdown', (e) => {
  const r0 = renderer.domElement.getBoundingClientRect();
  lastNdc.set(((e.clientX - r0.left) / r0.width) * 2 - 1, -((e.clientY - r0.top) / r0.height) * 2 + 1);
  if (paused) return;
  renderer.domElement.setPointerCapture?.(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, t: performance.now(), touch: e.pointerType === 'touch' });
});
renderer.domElement.addEventListener('pointermove', (e) => {
  const r = renderer.domElement.getBoundingClientRect();
  lastNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  if (paused) return;
  if (locked) { look_(e.movementX, e.movementY, 0.0022); return; }
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.moved += Math.abs(dx) + Math.abs(dy);
  p.x = e.clientX; p.y = e.clientY;
  look_(dx, dy, p.touch ? 0.0055 : 0.0034);
});
function endPointer(e) {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (paused) return;
  if (locked) { if (aimAt(new THREE.Vector2(0, 0))) openLook(); return; }
  const tap = p && p.moved < 8 && performance.now() - p.t < 450;
  if (!tap) return;
  if (aimAt(lastNdc)) openLook();
  else if (!coarse) lockPointer();
}
renderer.domElement.addEventListener('pointerup', endPointer);
renderer.domElement.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));

// joystick táctil
const joyEl = $('#joy'), knob = $('#joy-knob');
let joyId = null, joyC = null;
joyEl.addEventListener('pointerdown', (e) => {
  joyId = e.pointerId; joyEl.setPointerCapture(e.pointerId);
  const r = joyEl.getBoundingClientRect();
  joyC = { x: r.left + r.width / 2, y: r.top + r.height / 2, R: r.width / 2 };
  e.preventDefault();
});
joyEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyId) return;
  let dx = (e.clientX - joyC.x) / joyC.R, dy = (e.clientY - joyC.y) / joyC.R;
  const l = Math.hypot(dx, dy);
  if (l > 1) { dx /= l; dy /= l; }
  joy.x = dx; joy.y = dy;
  knob.style.transform = `translate(${dx * joyC.R * 0.6}px, ${dy * joyC.R * 0.6}px)`;
});
const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);

/* ---------- apuntar al look y abrir el visor ---------- */
const ray = new THREE.Raycaster();
ray.far = 7;
function aimAt(ndc) {
  ray.setFromCamera(ndc, camera);
  return ray.intersectObject(hit).length > 0;
}
function nearLook() {
  return Math.hypot(player.pos.x - LOOK_POS.x, player.pos.z - LOOK_POS.z) < 3.4;
}
const label = $('#label');
const overlay = $('#overlay'), frame = $('#frame');
function openLook() {
  if (overlay.classList.contains('open')) return;
  document.exitPointerLock?.();
  keys.clear(); joy.x = joy.y = 0;
  if (!frame.src) frame.src = 'look.html?embed';
  overlay.classList.add('open');
  overlay.removeAttribute('aria-hidden');
  paused = true;
  $('#close-look').focus();
}
function closeLook() {
  overlay.classList.remove('open');
  overlay.setAttribute('aria-hidden', 'true');
  paused = false;
  stage.focus?.();
}
$('#close-look').addEventListener('click', closeLook);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) closeLook(); });
addEventListener('message', (e) => { if (e.data === 'close-look') closeLook(); });

/* ---------- entrada: portón, apertura y travesía ---------- */
const intro = { phase: 'idle', t0: 0, startZ: 0 };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const DOOR_OPEN = 1.85;
const START_Y = 1.55;
const frontZ = () => Z_FRONT + DOOR.wall + (camera.aspect < 1 ? 9.2 : 5.3);

$('#enter').addEventListener('click', () => {
  if (intro.phase !== 'idle') return;
  $('#intro').classList.add('gone');
  intro.phase = 'anim';
  intro.t0 = performance.now();
  intro.startZ = frontZ();
  if (!coarse) lockPointer();
  renderer.domElement.focus?.();
});
function updateIntro(now) {
  if (intro.phase === 'idle') {
    const t = now * 0.00025;
    const sway = reduceMotion ? 0 : 1;
    camera.position.set(Math.sin(t) * 0.35 * sway, START_Y, frontZ());
    camera.rotation.set(-0.07, -Math.sin(t) * 0.035 * sway, 0);
    entrance.setOpen(0);
    return;
  }
  const t = (now - intro.t0) / 1000;
  const door = ease(clamp01((t - 0.3) / 2.6));
  const move = ease(clamp01((t - 1.3) / 4.4));
  entrance.setOpen(DOOR_OPEN * door);
  const x0 = camera.position.x;
  camera.position.set(x0 * (1 - move), START_Y + (EYE - START_Y) * move, intro.startZ + (3.6 - intro.startZ) * move);
  camera.rotation.set(-0.07 + (-0.02 + 0.07) * move, camera.rotation.y * (1 - move), 0);
  if (door >= 1 && move >= 1) {
    intro.phase = 'done';
    player.pos.set(0, EYE, 3.6);
    player.yaw = 0;
    player.pitch = -0.02;
    paused = false;
    document.body.classList.remove('intro');
  }
}

/* ---------- bucle ---------- */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

const vel = new THREE.Vector3();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (intro.phase !== 'done') updateIntro(performance.now());
  if (!paused) {
    // dirección de movimiento
    let f = 0, s = 0;
    if (keys.has('w') || keys.has('arrowup') || keys.has('z')) f += 1;
    if (keys.has('s') || keys.has('arrowdown')) f -= 1;
    if (keys.has('d') || keys.has('arrowright')) s += 1;
    if (keys.has('a') || keys.has('arrowleft') || keys.has('q')) s -= 1;
    f += -joy.y; s += joy.x;
    const l = Math.hypot(f, s);
    if (l > 1) { f /= l; s /= l; }
    const speed = (keys.has('shift') ? 3.6 : 2.0);
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const target = new THREE.Vector3((-sin * f + cos * s) * speed, 0, (-cos * f - sin * s) * speed);
    vel.lerp(target, 1 - Math.exp(-dt * 10));
    player.pos.x += vel.x * dt;
    player.pos.z += vel.z * dt;

    // colisiones: paredes y peanas
    const m = 0.35;
    player.pos.x = Math.max(-W / 2 + m, Math.min(W / 2 - m, player.pos.x));
    player.pos.z = Math.max(Z_BACK + m, Math.min(Z_FRONT - m, player.pos.z));
    for (const c of colliders) {
      const dx = player.pos.x - c.x, dz = player.pos.z - c.z, d = Math.hypot(dx, dz);
      if (d < c.r) { const k = c.r / (d || 1e-3); player.pos.x = c.x + dx * k; player.pos.z = c.z + dz * k; }
    }
    // leve balanceo al caminar
    const bob = reduceMotion ? 0 : Math.sin(performance.now() * 0.009) * 0.012 * Math.min(1, vel.length() / 2);
    camera.position.set(player.pos.x, EYE + bob, player.pos.z);
    camera.rotation.set(player.pitch, player.yaw, 0);

    // ¿apunta al look?
    aimHit = aimAt(locked ? new THREE.Vector2(0, 0) : lastNdc);
  }
  document.body.classList.toggle('aiming', aimHit && !paused);
  label.textContent = coarse ? 'Toca para ver el look' : 'Clic para ver el look';
  featuredSpot.intensity = aimHit && !paused ? 150 : 120;
  camera.updateMatrixWorld();
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  look.fur.updateLight(camera, lightDir);
  renderer.render(scene, camera);
});

$('#loading').hidden = true;
$('#enter').disabled = false;
window.__showroom = { player, camera, scene, openLook, closeLook, look };
