import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FABRICS, makeFabric, fabricFromImage } from './fabrics.js';

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const TEX = coarse ? 1024 : 2048;
const TILE = 0.2; // metros que cubre una repetición de la textura

/* ---------- escena ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping; // conserva el color de la tela
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const maxAniso = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
camera.position.set(0.9, 1.15, 3.3);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.85, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 0.3;
controls.maxDistance = 5;
controls.minPolarAngle = 0.35;
controls.maxPolarAngle = Math.PI * 0.53;
controls.autoRotate = !reduceMotion;
controls.autoRotateSpeed = 0.7;
controls.update();

/* Entorno de estudio: tres softboxes sobre una habitación gris, convertido en luz ambiental. */
function studioEnvironment() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(14, 9, 14),
    new THREE.MeshBasicMaterial({ color: 0x77716b, side: THREE.BackSide }),
  );
  room.position.y = 3.5;
  s.add(room);
  const panel = (w, h, pos, power, color = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.lookAt(0, 1, 0);
    s.add(m);
  };
  panel(3.2, 4.2, [-4.2, 3, 3.6], 7); // luz principal
  panel(0.9, 5.5, [5.2, 2.6, -3.2], 12); // tira de contraluz: marca los bordes
  panel(5, 3.2, [0, 6.6, 0.5], 4); // cenital suave
  panel(4, 3, [4.6, 1.4, 4.2], 1.6, 0xffe9d6); // relleno cálido
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return tex;
}
scene.environment = studioEnvironment();

const key = new THREE.DirectionalLight(0xfff4ea, 1.1);
key.position.set(-2.2, 3.4, 2.6);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 2, bottom: -0.5, near: 0.5, far: 10 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.012;
key.shadow.radius = 5;
scene.add(key);

const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.ShadowMaterial({ opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

/* ---------- geometría del vestido ---------- */
function surface(rings, segs, f) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j <= segs; j++) {
      const p = f(i / rings, j / segs);
      pos.push(p[0], p[1], p[2]);
      uv.push(p[3], p[4]);
    }
  }
  const w = segs + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // costura: unifica las normales de la primera y la última columna
  const n = g.attributes.normal;
  for (let i = 0; i <= rings; i++) {
    const a = i * w, b = i * w + segs;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  // normales hacia fuera: si el primer vértice apunta hacia dentro, invertimos el orden
  const v = new THREE.Vector3(g.attributes.position.getX(w * Math.floor(rings / 2)), 0, g.attributes.position.getZ(w * Math.floor(rings / 2)));
  const nn = new THREE.Vector3(n.getX(w * Math.floor(rings / 2)), 0, n.getZ(w * Math.floor(rings / 2)));
  if (v.dot(nn) < 0) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g.setIndex(idx);
    g.computeVertexNormals();
    const n2 = g.attributes.normal;
    for (let i = 0; i <= rings; i++) {
      const a = i * w, b = i * w + segs;
      const x = n2.getX(a) + n2.getX(b), y = n2.getY(a) + n2.getY(b), z = n2.getZ(a) + n2.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      n2.setXYZ(a, x / l, y / l, z / l);
      n2.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}

const YW = 1.05; // cintura
const YH = 0.42; // bajo de la falda
const RW = 0.121;
const RH = 0.5;
const SLOPE = (RH - RW) / (YW - YH);
const YA = YW + RW / SLOPE; // vértice del cono
const K = Math.hypot(1, SLOPE);
const SIN_A = SLOPE / K;

/** Falda: un cono desarrollado (el tejido se "desenrolla" como en un patrón de falda de vuelo) con pliegues. */
function skirtGeometry() {
  return surface(140, 420, (t, s) => {
    const psi = -Math.PI + s * Math.PI * 2; // 0 = centro delantero (+z)
    const y = YW - t * (YW - YH);
    const grow = Math.pow(sstep01(t), 1.15);
    const fold =
      0.05 * grow * (0.7 * Math.sin(14 * psi + 0.6 * Math.sin(3 * psi)) + 0.3 * Math.sin(9 * psi + 1.3));
    const r = (YA - y) * SLOPE + fold;
    const rho = (YA - y) * K;
    const phi = psi * SIN_A;
    return [r * Math.sin(psi), y, r * Math.cos(psi), (rho * Math.sin(phi)) / TILE, (-rho * Math.cos(phi)) / TILE];
  });
}

/** Corpiño palabra de honor con escote corazón. */
function bodiceGeometry() {
  return surface(60, 240, (t, s) => {
    const psi = -Math.PI + s * Math.PI * 2;
    const yTop = 1.345 - 0.035 * Math.exp(-(psi * psi) / 0.08);
    const y = YW - 0.003 + t * (yTop - YW + 0.003);
    const u = (y - YW) / 0.3;
    const r = RW + 0.002 + 0.048 * u - 0.022 * u * u;
    return [r * Math.sin(psi), y, r * Math.cos(psi), ((psi + Math.PI) / (Math.PI * 2)) * 4, -y / TILE];
  });
}

function sstep01(t) { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); }

/** Maniquí: torso de tela neutra. */
function dressFormGeometry() {
  const pts = [
    [1.0, 0.108, 1], [1.05, 0.112, 1], [1.2, 0.128, 1], [1.32, 0.136, 1], [1.4, 0.138, 1],
    [1.45, 0.128, 1.2], [1.5, 0.108, 1.45], [1.54, 0.075, 1.35], [1.575, 0.046, 1.1],
    [1.61, 0.04, 1], [1.64, 0.03, 1], [1.655, 0.0, 1],
  ];
  const at = (t) => {
    const y = pts[0][0] + t * (pts[pts.length - 1][0] - pts[0][0]);
    let i = 0;
    while (i < pts.length - 2 && y > pts[i + 1][0]) i++;
    const a = pts[i], b = pts[i + 1];
    const q = sstep01((y - a[0]) / (b[0] - a[0]));
    return [y, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
  };
  return surface(80, 96, (t, s) => {
    const psi = -Math.PI + s * Math.PI * 2;
    const [y, r, xs] = at(t);
    return [r * xs * Math.sin(psi), y, r * Math.cos(psi), s, t];
  });
}

/* ---------- material de la tela ---------- */
const cloth = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, color: 0xffffff });
const dress = new THREE.Group();
const skirt = new THREE.Mesh(skirtGeometry(), cloth);
const bodice = new THREE.Mesh(bodiceGeometry(), cloth);
for (const m of [skirt, bodice]) { m.castShadow = true; m.receiveShadow = true; dress.add(m); }
scene.add(dress);

const form = new THREE.Mesh(
  dressFormGeometry(),
  new THREE.MeshStandardMaterial({ color: 0xd9d0c3, roughness: 0.95, metalness: 0 }),
);
form.castShadow = true;
scene.add(form);
const metal = new THREE.MeshStandardMaterial({ color: 0x2b2926, metalness: 0.9, roughness: 0.35 });
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.05, 16), metal);
pole.position.y = 0.52;
const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 48), metal);
base.position.y = 0.01;
base.castShadow = true;
scene.add(pole, base);

/* ---------- estado e interfaz ---------- */
const state = { fabric: null, color: 0, scale: 1, custom: null };

function applyLook(def, tex) {
  const L = def.look;
  cloth.map = tex.map;
  cloth.normalMap = tex.normalMap;
  cloth.normalScale.set(L.normalScale, L.normalScale);
  cloth.roughness = L.roughness;
  cloth.sheen = L.sheen;
  cloth.sheenRoughness = L.sheenRoughness;
  cloth.anisotropy = L.anisotropy;
  cloth.anisotropyRotation = Math.PI / 2; // el brillo se estira a lo largo del hilo
  cloth.envMapIntensity = L.envMapIntensity;
  setScale(state.scale);
  cloth.needsUpdate = true;
}

function setColor(hex, white = false) {
  cloth.color.set(white ? '#ffffff' : hex);
  cloth.sheenColor.copy(cloth.color).lerp(new THREE.Color(1, 1, 1), 0.55);
}

function setScale(s) {
  state.scale = s;
  for (const t of [cloth.map, cloth.normalMap]) if (t) t.repeat.set(1 / s, 1 / s);
}

function showThumbs(tex) {
  const box = $('#maps');
  box.replaceChildren();
  for (const [label, key] of [['Color', 'albedo'], ['Relieve', 'normal']]) {
    const fig = document.createElement('figure');
    fig.append(tex.thumbs[key]);
    const cap = document.createElement('figcaption');
    cap.textContent = label;
    fig.append(cap);
    tex.thumbs[key].setAttribute('role', 'img');
    tex.thumbs[key].setAttribute('aria-label', `Mapa de ${label.toLowerCase()} del tejido`);
    box.append(fig);
  }
}

const loading = $('#loading');
function withLoading(fn) {
  loading.hidden = false;
  return new Promise((res) =>
    requestAnimationFrame(() => setTimeout(() => { fn(); loading.hidden = true; res(); }, 30)),
  );
}

async function selectFabric(id) {
  const def = FABRICS.find((f) => f.id === id);
  state.fabric = def;
  state.custom = null;
  state.color = 0;
  document.querySelectorAll('[data-fabric]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fabric === id)));
  $('#note').textContent = def.note;
  renderSwatches(def);
  await withLoading(() => {
    const tex = makeFabric(def, TEX, maxAniso);
    applyLook(def, tex);
    setColor(def.colors[0].hex);
    showThumbs(tex);
  });
  syncSwatch();
}

function renderSwatches(def) {
  const box = $('#swatches');
  box.replaceChildren();
  def.colors.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.setProperty('--c', c.hex);
    b.title = c.name;
    b.setAttribute('aria-label', c.name);
    b.dataset.i = i;
    b.addEventListener('click', () => { state.color = i; setColor(c.hex, !!state.custom); syncSwatch(); $('#colorname').textContent = c.name; });
    box.append(b);
  });
}
function syncSwatch() {
  document.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === state.color)));
  $('#colorname').textContent = state.fabric.colors[state.color].name;
}

// botones de tejido
const fabBox = $('#fabrics');
for (const f of FABRICS) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.dataset.fabric = f.id;
  b.textContent = f.name;
  b.addEventListener('click', () => selectFabric(f.id));
  fabBox.append(b);
}

// escala del tejido
$('#scale').addEventListener('input', (e) => {
  setScale(Number(e.target.value));
  $('#scaleval').textContent = `×${Number(e.target.value).toFixed(1)}`;
});

// foto propia
$('#upload').addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = async () => {
    await withLoading(() => {
      const tex = fabricFromImage(img, TEX, maxAniso);
      state.custom = tex;
      document.querySelectorAll('[data-fabric]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
      const base = FABRICS.find((f) => f.id === 'sarga');
      applyLook({ ...base, look: { ...base.look, normalScale: 0.8, sheen: 0.2, roughness: 0.8 } }, tex);
      setColor('#ffffff', true);
      showThumbs(tex);
      $('#swatches').replaceChildren();
      $('#colorname').textContent = 'Tu foto';
      $('#note').textContent = 'Foto tuya aplicada como tela. El relieve se deduce de la luminosidad: con un tejido escaneado de verdad sería mucho más fiel.';
    });
    URL.revokeObjectURL(url);
  };
  img.src = url;
  e.target.value = '';
});

// giro y zoom
const spin = $('#spin');
spin.checked = controls.autoRotate;
spin.addEventListener('change', () => { controls.autoRotate = spin.checked; });
controls.addEventListener('start', () => { controls.autoRotate = false; spin.checked = false; cancelTween(); });

let tween = null;
function cancelTween() { tween = null; }
function flyTo(pos, target, ms = 1100) {
  if (reduceMotion) { camera.position.copy(pos); controls.target.copy(target); return; }
  tween = { t0: performance.now(), ms, p0: camera.position.clone(), p1: pos, g0: controls.target.clone(), g1: target };
}
const FAR = { pos: new THREE.Vector3(0.9, 1.15, 3.3), target: new THREE.Vector3(0, 0.85, 0) };
const NEAR = { pos: new THREE.Vector3(0.28, 0.82, 0.92), target: new THREE.Vector3(0.1, 0.78, 0.38) };
let zoomed = false;
const zoomBtn = $('#zoom');
zoomBtn.addEventListener('click', () => {
  zoomed = !zoomed;
  zoomBtn.textContent = zoomed ? 'Alejar' : 'Acercar a la tela';
  zoomBtn.setAttribute('aria-pressed', String(zoomed));
  controls.autoRotate = false; spin.checked = false;
  const d = zoomed ? NEAR : FAR;
  flyTo(d.pos.clone(), d.target.clone());
});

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
  renderer.render(scene, camera);
});

selectFabric('saten');
window.__deltell = { selectFabric, camera, controls, cloth, renderer };
