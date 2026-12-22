// Materiales del look: cuero con relieve de cocodrilo y pelo sintético por capas.
import * as THREE from 'three';
import { toMaps, dataTexture } from './fabrics.js';

function rnd(i, j, seed) {
  let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Cuero estampado de cocodrilo: celdas de Voronoi en filas (como escamas), con surco entre ellas.
 * Devuelve color, relieve y rugosidad: la escama es lisa y brillante, el surco es mate.
 */
export function crocMaps(N, aniso) {
  const COLS = 10, ROWS = 14; // escamas por repetición (2 × 1,4 cm aprox.)
  const cw = N / COLS, ch = N / ROWS;
  const px = new Float32Array(COLS * ROWS), py = new Float32Array(COLS * ROWS), tone = new Float32Array(COLS * ROWS);
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i;
      px[k] = (i + 0.5 + (j % 2 ? 0.5 : 0) + (rnd(i, j, 1) - 0.5) * 0.35) * cw;
      py[k] = (j + 0.5 + (rnd(i, j, 2) - 0.5) * 0.35) * ch;
      tone[k] = rnd(i, j, 3);
    }
  }
  const h = new Float32Array(N * N), lum = new Float32Array(N * N);
  const rough = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    const cj = Math.floor(y / ch);
    for (let x = 0; x < N; x++) {
      const ci = Math.floor(x / cw);
      let f1 = 9, f2 = 9, id = 0;
      for (let dj = -2; dj <= 2; dj++) {
        const jj = (cj + dj + ROWS) % ROWS, offY = (cj + dj < 0 ? -N : cj + dj >= ROWS ? N : 0);
        for (let di = -2; di <= 2; di++) {
          const ii = (ci + di + COLS) % COLS, offX = (ci + di < 0 ? -N : ci + di >= COLS ? N : 0);
          const k = jj * COLS + ii;
          const dx = (px[k] + offX - x) / cw, dy = (py[k] + offY - y) / ch;
          const d = Math.hypot(dx, dy);
          if (d < f1) { f2 = f1; f1 = d; id = k; } else if (d < f2) f2 = d;
        }
      }
      const border = f2 - f1;
      const dome = sm(0.0, 0.3, border);
      const e = y * N + x;
      h[e] = Math.pow(dome, 0.8) * (1 - 0.3 * f1);
      lum[e] = (0.5 + 0.5 * dome) * (0.82 + 0.36 * tone[id]) * (0.96 + 0.08 * rnd(x, y, 7));
      const r = 1 - 0.78 * dome; // surco rugoso, escama lisa
      rough[e * 4] = rough[e * 4 + 1] = rough[e * 4 + 2] = r * 255;
      rough[e * 4 + 3] = 255;
    }
  }
  const { albedo, normal } = toMaps(N, { h, lum, bump: 1.1, cell: cw / 2.4 });
  return {
    map: dataTexture(albedo, N, true, aniso),
    normalMap: dataTexture(normal, N, false, aniso),
    roughnessMap: dataTexture(rough, N, false, aniso),
  };
}

/* ---------- pelo por capas ("shells") ---------- */
export const FUR_CELLS = 128;

function furNoise() {
  const S = FUR_CELLS, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    d[i] = (0.62 + 0.38 * Math.pow(rnd(x, y, 11), 0.7)) * 255; // largo del pelo
    d[i + 1] = rnd(x, y, 12) * 255; // desplazamiento del centro
    d[i + 2] = rnd(x, y, 13) * 255;
    d[i + 3] = rnd(x, y, 14) * 255; // mechas más oscuras o más claras
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

const VERT = /* glsl */ `
  uniform float uLayer, uLen, uDroop;
  varying vec2 vUv; varying vec3 vN, vV; varying float vWave;
  void main() {
    vec3 p = position + normal * uLen * uLayer;
    p.y -= uDroop * uLayer * uLayer;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    vUv = uv;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uRoot, uTip, uDark, uLight;
  uniform float uLayer, uStrands, uDarkMix;
  varying vec2 vUv; varying vec3 vN, vV;
  void main() {
    vec2 g = vUv * uStrands;
    vec2 cell = floor(g), f = fract(g);
    vec4 t = texture2D(uTex, (mod(cell, ${FUR_CELLS}.0) + 0.5) / ${FUR_CELLS}.0);
    float len = t.r;
    vec2 c = vec2(0.5) + (t.gb - 0.5) * 0.4;
    float r = length(f - c) * 2.0;
    if (uLayer > 0.001) {
      float taper = clamp(1.0 - uLayer / len, 0.0, 1.0);
      if (r > sqrt(taper) * 0.95 || uLayer > len) discard;
    }
    // mechas: parte del pelo tira a oscuro en la punta (efecto burdeos y negro)
    float streak = smoothstep(0.35, 0.7, t.a) * uDarkMix;
    vec3 tip = mix(uTip, uDark, streak);
    vec3 base = mix(uRoot, tip, pow(uLayer, 0.75));
    vec3 N = normalize(vN), V = normalize(vV);
    vec3 L = normalize(uLight);
    float diff = clamp(dot(N, L) * 0.55 + 0.55, 0.0, 1.2);
    float ao = mix(0.22, 1.0, uLayer);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 18.0) * uLayer * 0.35;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.6) * uLayer * 0.5;
    vec3 col = base * diff * ao + tip * (spec + rim) + base * 0.08;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Crea la pila de capas de pelo sobre una geometría. Devuelve un grupo y los controles. */
export function makeFur(geometry, { layers = 34 } = {}) {
  const shared = {
    uTex: { value: furNoise() },
    uRoot: { value: new THREE.Color('#1a0710') },
    uTip: { value: new THREE.Color('#7a1a2e') },
    uDark: { value: new THREE.Color('#150a0e') },
    uLight: { value: new THREE.Vector3(-0.4, 0.6, 0.7) },
    uLen: { value: 0.03 },
    uDroop: { value: 0.01 },
    uStrands: { value: 120 },
    uDarkMix: { value: 0.85 },
  };
  const group = new THREE.Group();
  for (let k = 0; k < layers; k++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uLayer: { value: k / (layers - 1) } },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    const m = new THREE.Mesh(geometry, mat);
    if (k === 0) { m.castShadow = true; }
    group.add(m);
  }
  return {
    group,
    uniforms: shared,
    setColors({ root, tip, dark, darkMix }) {
      shared.uRoot.value.set(root);
      shared.uTip.value.set(tip);
      shared.uDark.value.set(dark);
      shared.uDarkMix.value = darkMix;
    },
    /** Dirección de la luz principal en espacio de cámara. */
    updateLight(camera, worldDir) {
      shared.uLight.value.copy(worldDir).transformDirection(camera.matrixWorldInverse);
    },
  };
}
