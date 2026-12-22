// Generador de tejidos procedurales: color (albedo) + relieve (normal map).
// Cada tejido se calcula como un campo de alturas que se repite sin costuras
// y de él se derivan los dos mapas. Es la versión de prueba de lo que
// sería un tejido escaneado (p. ej. con un escáner de tejidos que da mapas PBR).
import * as THREE from 'three';

/* ---------- ruido repetible ---------- */
function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const sstep = (t) => t * t * (3 - 2 * t);

function vnoise(x, y, px, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = sstep(x - x0), fy = sstep(y - y0);
  const xa = ((x0 % px) + px) % px, xb = (xa + 1) % px;
  const ya = ((y0 % py) + py) % py, yb = (ya + 1) % py;
  const a = hash2(xa, ya, seed), b = hash2(xb, ya, seed);
  const c = hash2(xa, yb, seed), d = hash2(xb, yb, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Ruido fractal repetible: `cells` celdas en el lado de la textura en la 1.ª octava. */
function fbm(x, y, N, cells, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0, c = cells;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise((x / N) * c, (y / N) * c, c, c, seed + o * 17);
    norm += amp; amp *= 0.5; c *= 2;
  }
  return sum / norm;
}

/* ---------- tejidos de ligamento (trama y urdimbre) ---------- */
function weave(N, o) {
  const { threads, over, warpLum, weftLum, along, slub, bump, seed } = o;
  const cell = N / threads;
  const h = new Float32Array(N * N);
  const lum = new Float32Array(N * N);
  const tw = new Float32Array(threads), tf = new Float32Array(threads);
  for (let i = 0; i < threads; i++) { tw[i] = hash2(i, 1, seed); tf[i] = hash2(i, 2, seed); }
  const slubPer = Math.max(1, Math.round(threads / 8));

  for (let y = 0; y < N; y++) {
    const gy = y / cell, cy = Math.floor(gy), fy = gy - cy;
    for (let x = 0; x < N; x++) {
      const gx = x / cell, cx = Math.floor(gx), fx = gx - cx;
      const isWarp = over(cx % threads, cy % threads);
      let hh, ll;
      // grosor irregular de cada hilo (el lino tiene "nudos")
      const sw = 1 + slub * (vnoise(gy / 8, cx % threads, slubPer, threads, seed + 3) - 0.5) * 2;
      const sf = 1 + slub * (vnoise(gx / 8, cy % threads, slubPer, threads, seed + 5) - 0.5) * 2;
      if (isWarp) {
        const prof = Math.pow(Math.sin(Math.PI * fx), 0.6) * sw;
        hh = 0.45 + 0.5 * prof * (1 - along + along * Math.sin(Math.PI * fy));
        ll = warpLum * (0.9 + 0.2 * tw[cx % threads]);
      } else {
        const prof = Math.pow(Math.sin(Math.PI * fy), 0.6) * sf;
        hh = 0.1 + 0.5 * prof * (1 - along + along * Math.sin(Math.PI * fx));
        ll = weftLum * (0.9 + 0.2 * tf[cy % threads]);
      }
      // sombra en los huecos entre hilos + pelusa fina
      ll *= 0.62 + 0.38 * Math.min(1, hh * 1.25);
      ll *= 1 + 0.07 * (hash2(x, y, seed + 9) - 0.5);
      const idx = y * N + x;
      h[idx] = hh; lum[idx] = ll;
    }
  }
  return { h, lum, bump, cell };
}

/* ---------- terciopelo: pelo corto con zonas aplastadas ---------- */
function velvet(N, seed) {
  const h = new Float32Array(N * N);
  const lum = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const fine = vnoise(x / 3, y / 3, Math.floor(N / 3), Math.floor(N / 3), seed);
      const crush = fbm(x, y, N, 6, 4, seed + 11);
      const idx = y * N + x;
      h[idx] = 0.5 + 0.35 * (fine - 0.5);
      lum[idx] = (0.62 + 0.55 * crush) * (0.93 + 0.14 * fine);
    }
  }
  return { h, lum, bump: 0.25, cell: 4 };
}

/* ---------- de campo de alturas a mapas ---------- */
export function toMaps(N, { h, lum, bump, cell }) {
  const albedo = new Uint8Array(N * N * 4);
  const normal = new Uint8Array(N * N * 4);
  const k = bump * cell;
  for (let y = 0; y < N; y++) {
    const ym = ((y - 1 + N) % N) * N, yp = ((y + 1) % N) * N, yy = y * N;
    for (let x = 0; x < N; x++) {
      const xm = (x - 1 + N) % N, xp = (x + 1) % N;
      const dx = (h[yy + xp] - h[yy + xm]) * 0.5 * k;
      const dy = (h[yp + x] - h[ym + x]) * 0.5 * k;
      let nx = -dx, ny = -dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i4 = (yy + x) * 4;
      normal[i4] = (nx * 0.5 + 0.5) * 255;
      normal[i4 + 1] = (ny * 0.5 + 0.5) * 255;
      normal[i4 + 2] = (nz * 0.5 + 0.5) * 255;
      normal[i4 + 3] = 255;
      const g = Math.max(0, Math.min(1, lum[yy + x])) * 255;
      albedo[i4] = albedo[i4 + 1] = albedo[i4 + 2] = g;
      albedo[i4 + 3] = 255;
    }
  }
  return { albedo, normal };
}

export function dataTexture(data, N, srgb, maxAniso, wrap = THREE.RepeatWrapping) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

/** Miniatura 2D de una zona de 512 px del mapa, para enseñar los mapas en el panel. */
function thumb(data, N, size = 132) {
  const crop = Math.min(512, N);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = crop;
  const img = new ImageData(crop, crop);
  for (let y = 0; y < crop; y++) {
    // las filas de la textura van de abajo a arriba (flipY = false)
    const src = ((crop - 1 - y) * N) * 4;
    img.data.set(data.subarray(src, src + crop * 4), y * crop * 4);
  }
  tmp.getContext('2d').putImageData(img, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tmp, 0, 0, size, size);
  return c;
}

/* ---------- catálogo ---------- */
// `look` son los parámetros del material físico (brillo, rugosidad, "sheen" de fibra…).
export const FABRICS = [
  {
    id: 'saten',
    name: 'Satén',
    note: 'Seda satinada: brillo alargado que sigue la dirección del hilo.',
    colors: [
      { name: 'Rosa DELTELL', hex: '#c04a7c' },
      { name: 'Champán', hex: '#d9c3a5' },
      { name: 'Negro', hex: '#26242a' },
      { name: 'Burdeos', hex: '#6d1e33' },
    ],
    look: { roughness: 0.3, sheen: 0.5, sheenRoughness: 0.35, anisotropy: 0.65, normalScale: 0.45, envMapIntensity: 1.25 },
    build: (N) =>
      weave(N, {
        threads: 260, seed: 21, slub: 0.05, bump: 0.2, along: 0.1,
        over: (cx, cy) => (((cx * 2 + cy) % 5) + 5) % 5 !== 0, // raso de 5: casi todo urdimbre en superficie
        warpLum: 0.98, weftLum: 0.86,
      }),
  },
  {
    id: 'terciopelo',
    name: 'Terciopelo',
    note: 'El brillo de las fibras del pelo aparece en los bordes: lo que da profundidad.',
    colors: [
      { name: 'Verde botella', hex: '#1f5a46' },
      { name: 'Vino', hex: '#5a1230' },
      { name: 'Azul noche', hex: '#14234f' },
      { name: 'Negro', hex: '#1a191d' },
    ],
    look: { roughness: 0.88, sheen: 1, sheenRoughness: 0.42, anisotropy: 0, normalScale: 0.25, envMapIntensity: 0.9 },
    build: (N) => velvet(N, 33),
  },
  {
    id: 'lino',
    name: 'Lino',
    note: 'Hilo irregular con nudos y ligamento visible; mate y fresco.',
    colors: [
      { name: 'Natural', hex: '#cdbd9f' },
      { name: 'Crudo', hex: '#e8e1d2' },
      { name: 'Terracota', hex: '#b5654a' },
      { name: 'Salvia', hex: '#8d9a80' },
    ],
    look: { roughness: 0.93, sheen: 0.3, sheenRoughness: 0.6, anisotropy: 0, normalScale: 1.0, envMapIntensity: 0.85 },
    build: (N) =>
      weave(N, {
        threads: 96, seed: 47, slub: 0.55, bump: 0.75, along: 0.35,
        over: (cx, cy) => (cx + cy) % 2 === 0,
        warpLum: 0.95, weftLum: 0.9,
      }),
  },
  {
    id: 'sarga',
    name: 'Sarga de lana',
    note: 'Espiga en tono sobre tono: dos hilos de distinto valor con diagonal que cambia de sentido.',
    colors: [
      { name: 'Carbón', hex: '#4a4d57' },
      { name: 'Camel', hex: '#b08a5c' },
      { name: 'Azul marino', hex: '#2a3a63' },
      { name: 'Rosa empolvado', hex: '#d1a3ad' },
    ],
    look: { roughness: 0.9, sheen: 0.35, sheenRoughness: 0.55, anisotropy: 0, normalScale: 1.1, envMapIntensity: 0.85 },
    build: (N) =>
      weave(N, {
        threads: 128, seed: 59, slub: 0.18, bump: 0.8, along: 0.3,
        over: (cx, cy) => {
          const dir = Math.floor(cx / 16) % 2 === 0 ? 1 : -1; // espiga
          return ((((cx - dir * cy) % 4) + 4) % 4) < 2;
        },
        warpLum: 0.62, weftLum: 1.0,
      }),
  },
];

/** Genera (o recupera) los mapas de un tejido. */
const cache = new Map();
export function makeFabric(def, N, maxAniso) {
  const key = def.id + N;
  if (cache.has(key)) return cache.get(key);
  const field = def.build(N);
  const { albedo, normal } = toMaps(N, field);
  const out = {
    map: dataTexture(albedo, N, true, maxAniso),
    normalMap: dataTexture(normal, N, false, maxAniso),
    thumbs: { albedo: thumb(albedo, N), normal: thumb(normal, N) },
  };
  cache.set(key, out);
  return out;
}

/** Tejido a partir de una foto del usuario: color tal cual y relieve sacado de la luminosidad. */
export function fabricFromImage(img, N, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const s = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = ((img.naturalWidth || img.width) - s) / 2, sy = ((img.naturalHeight || img.height) - s) / 2;
  ctx.drawImage(img, sx, sy, s, s, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data;
  const albedo = new Uint8Array(N * N * 4);
  const h = new Float32Array(N * N);
  const lum = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    const dst = (N - 1 - y) * N; // filas invertidas: flipY = false
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4, j = (dst + x) * 4;
      albedo[j] = px[i]; albedo[j + 1] = px[i + 1]; albedo[j + 2] = px[i + 2]; albedo[j + 3] = 255;
      h[dst + x] = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    }
  }
  const { normal } = toMaps(N, { h, lum, bump: 0.6, cell: Math.max(2, N / 128) });
  return {
    map: dataTexture(albedo, N, true, maxAniso, THREE.MirroredRepeatWrapping),
    normalMap: dataTexture(normal, N, false, maxAniso, THREE.MirroredRepeatWrapping),
    thumbs: { albedo: thumb(albedo, N), normal: thumb(normal, N) },
  };
}
