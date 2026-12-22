// Maniquíes y el look (estola de pelo + falda de cuero), reutilizables en el visor y en el showroom.
// Todo mide metros y mira hacia +z; los pies están en y = 0.
import * as THREE from 'three';
import { surface, profile } from './common.js';
import { crocMaps, makeFur } from './look-materials.js';

const TILE = 0.2;

export const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3ddd4, roughness: 0.92 });
export const blackMat = new THREE.MeshPhysicalMaterial({ color: 0x0c0b0d, roughness: 0.38, clearcoat: 0.9, clearcoatRoughness: 0.2 });
const smoothMat = new THREE.MeshPhysicalMaterial({ color: 0x0f0e11, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
const hardwareMat = new THREE.MeshStandardMaterial({ color: 0xc9c9cf, metalness: 1, roughness: 0.22 });

const FORM_PTS = [
  [1.0, 0.108, 1], [1.05, 0.112, 1], [1.2, 0.128, 1], [1.32, 0.136, 1], [1.4, 0.138, 1],
  [1.45, 0.128, 1.2], [1.5, 0.108, 1.45], [1.54, 0.075, 1.35], [1.575, 0.046, 1.1],
  [1.61, 0.04, 1], [1.64, 0.03, 1], [1.655, 0.0, 1],
];
const PELVIS_PTS = [[0.8, 0.0, 1], [0.84, 0.095, 1], [0.92, 0.132, 1], [1.0, 0.108, 1]];

/** Tubo de radio variable a lo largo de una curva. */
function limb(points, r0, r1, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const n = 25, radial = 14;
  const g = new THREE.TubeGeometry(curve, n - 1, 1, radial, false);
  const pos = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const c = curve.getPointAt(i / (n - 1));
    const r = r0 + (r1 - r0) * (i / (n - 1));
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * r, c.y + (pos.getY(k) - c.y) * r, c.z + (pos.getZ(k) - c.z) * r);
    }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}

function lathe(pts, y0, y1, rings = 60) {
  return surface(rings, 96, (t, s) => {
    const psi = -Math.PI + s * Math.PI * 2;
    const [y, r, xs] = profile(pts, y0 + t * (y1 - y0));
    return [r * xs * Math.sin(psi), y, r * Math.cos(psi), s, t];
  });
}

/** Cuerpo de maniquí abstracto. `arms`: 'hips' | 'down'. `legs`: piernas y pies visibles. */
export function buildBody({ arms = 'down', legs = true, gloves = false } = {}) {
  const g = new THREE.Group();
  const add = (m) => { m.castShadow = true; g.add(m); return m; };
  add(new THREE.Mesh(lathe(FORM_PTS, 1.0, 1.655, 80), skinMat));
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.16, 24), skinMat)).position.y = 1.66;
  const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 24), skinMat));
  head.scale.set(0.9, 1.22, 1);
  head.position.set(0, 1.78, 0.01);

  for (const sd of [-1, 1]) {
    if (arms === 'hips') {
      g.add(limb([[sd * 0.15, 1.44, 0], [sd * 0.275, 1.27, -0.02], [sd * 0.25, 1.08, 0.05]], 0.038, 0.027, skinMat));
      g.add(limb([[sd * 0.25, 1.08, 0.05], [sd * 0.2, 1.02, 0.09], [sd * 0.155, 0.97, 0.115]], 0.032, 0.03, gloves ? blackMat : skinMat));
    } else {
      g.add(limb([[sd * 0.15, 1.44, 0], [sd * 0.25, 1.3, 0.0], [sd * 0.27, 1.05, 0.02], [sd * 0.27, 0.8, 0.03]], 0.038, 0.024, skinMat));
    }
  }

  if (legs) {
    add(new THREE.Mesh(lathe(PELVIS_PTS, 0.8, 1.0, 30), skinMat));
    for (const sd of [-1, 1]) {
      g.add(limb([[sd * 0.075, 0.9, 0], [sd * 0.08, 0.5, 0.0], [sd * 0.07, 0.1, -0.005]], 0.078, 0.034, skinMat));
      const foot = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 6, 14), skinMat));
      foot.rotation.x = Math.PI / 2;
      foot.scale.set(1, 1, 0.6);
      foot.position.set(sd * 0.07, 0.03, 0.05);
    }
  }
  return g;
}

/** Maniquí desnudo para el showroom. */
export function buildNudeMannequin(pose = 'down') {
  const g = buildBody({ arms: pose, legs: true });
  g.userData.kind = 'nude';
  return g;
}

/** El look completo: maniquí con guantes y botas, falda de cuero y estola de pelo. */
export function buildLook({ maxAniso = 8, texSize = 2048 } = {}) {
  const root = new THREE.Group();
  root.add(buildBody({ arms: 'hips', legs: false, gloves: true }));

  // botas
  for (const sd of [-1, 1]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.5, 28), blackMat);
    shaft.position.set(sd * 0.075, 0.27, -0.01);
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.1, 6, 16), blackMat);
    foot.rotation.x = Math.PI / 2;
    foot.scale.set(1, 1, 0.75);
    foot.position.set(sd * 0.075, 0.055, 0.05);
    for (const m of [shaft, foot]) { m.castShadow = true; root.add(m); }
  }

  // falda de cuero con relieve de cocodrilo
  const crocTex = crocMaps(texSize, maxAniso);
  const leather = new THREE.MeshPhysicalMaterial({
    color: 0x19181c, side: THREE.DoubleSide,
    map: crocTex.map, normalMap: crocTex.normalMap, roughnessMap: crocTex.roughnessMap,
    roughness: 0.95, normalScale: new THREE.Vector2(1.3, 1.3),
    clearcoat: 0.85, clearcoatRoughness: 0.14, envMapIntensity: 1.3,
  });
  const skirtPts = [[0.3, 0.186], [0.55, 0.176], [0.75, 0.172], [0.9, 0.164], [1.0, 0.139], [1.04, 0.128]];
  const skirtR = (y) => profile(skirtPts, y)[1];
  const skirt = new THREE.Mesh(
    surface(120, 300, (t, s) => {
      const psi = -Math.PI + s * Math.PI * 2;
      const y = 1.04 - t * 0.74;
      const r = skirtR(y) + 0.004 * Math.sin(5 * psi + 2 * t) * t;
      return [r * Math.sin(psi), y, r * Math.cos(psi), ((psi + Math.PI) / (Math.PI * 2)) * 5, -y / TILE];
    }),
    leather,
  );
  skirt.castShadow = skirt.receiveShadow = true;

  const trims = new THREE.Group();
  for (const sd of [-1, 1]) {
    const c = (sd * Math.PI) / 2;
    trims.add(new THREE.Mesh(
      surface(40, 8, (t, s) => {
        const y = 0.31 + t * 0.62, psi = c - 0.045 + s * 0.09, r = skirtR(y) + 0.0035;
        return [r * Math.sin(psi), y, r * Math.cos(psi), s, t];
      }),
      smoothMat,
    ));
    const studs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0075, 12, 8), hardwareMat, 14);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 14; i++) {
      const y = 0.36 + i * 0.043, r = skirtR(y) + 0.006;
      m4.makeTranslation(sd * r, y, 0);
      studs.setMatrixAt(i, m4);
    }
    studs.castShadow = true;
    trims.add(studs);
  }
  const belt = new THREE.Mesh(
    surface(10, 120, (t, s) => {
      const psi = -Math.PI + s * Math.PI * 2, y = 0.985 + t * 0.05;
      const r = skirtR(Math.min(1.04, y)) + 0.0045;
      return [r * Math.sin(psi), y, r * Math.cos(psi), s * 6, t];
    }),
    smoothMat,
  );
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.008), hardwareMat);
  buckle.position.set(-0.03, 1.01, skirtR(1.01) + 0.01);
  trims.add(belt, buckle);
  const skirtGroup = new THREE.Group();
  skirtGroup.add(skirt, trims);
  root.add(skirtGroup);

  // estola de pelo
  const stolePts = [[1.2, 0.165, 1.55], [1.27, 0.19, 1.55], [1.38, 0.205, 1.6], [1.47, 0.19, 1.62], [1.54, 0.15, 1.5], [1.58, 0.105, 1.3]];
  const stoleGeo = surface(70, 160, (t, s) => {
    const psi = -Math.PI + s * Math.PI * 2;
    const [y, r, xs] = profile(stolePts, 1.2 + t * 0.38);
    const bump = 1 + 0.025 * Math.sin(7 * psi + 3 * t) + 0.015 * Math.sin(13 * psi);
    const front = 1 + 0.08 * Math.exp(-(psi * psi) / 0.8) * (1 - t);
    return [r * xs * bump * Math.sin(psi), y, r * bump * front * Math.cos(psi), (psi * 1.5) / Math.PI, y * 3];
  });
  const fur = makeFur(stoleGeo, { layers: 36 });
  root.add(fur.group);

  return { root, fur, leather, crocTex, stole: fur.group, skirtGroup };
}
