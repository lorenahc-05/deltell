// Utilidades compartidas por los prototipos 3D.
import * as THREE from 'three';

export const sstep01 = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** Superficie paramétrica f(t, s) -> [x, y, z, u, v], con la costura de la espalda unificada y normales hacia fuera. */
export function surface(rings, segs, f) {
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
  const fixSeam = () => {
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i <= rings; i++) {
      const a = i * w, b = i * w + segs;
      const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l);
      n.setXYZ(b, x / l, y / l, z / l);
    }
  };
  fixSeam();
  const m = w * Math.floor(rings / 2);
  const px = g.attributes.position, nn = g.attributes.normal;
  if (px.getX(m) * nn.getX(m) + px.getZ(m) * nn.getZ(m) < 0) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
    g.setIndex(idx);
    fixSeam();
  }
  return g;
}

/** Interpolación cúbica (Catmull-Rom) entre puntos [y, a, b, ...]: sin costillas entre tramos. */
export function profile(pts, y) {
  const n = pts.length;
  let i = 0;
  while (i < n - 2 && y > pts[i + 1][0]) i++;
  const p1 = pts[i], p2 = pts[i + 1];
  const p0 = pts[Math.max(0, i - 1)], p3 = pts[Math.min(n - 1, i + 2)];
  const h = p2[0] - p1[0];
  const t = Math.min(1, Math.max(0, (y - p1[0]) / h));
  const t2 = t * t, t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  return p1.map((v, k) => {
    if (k === 0) return y;
    const m1 = (p2[k] - p0[k]) / Math.max(1e-6, p2[0] - p0[0]);
    const m2 = (p3[k] - p1[k]) / Math.max(1e-6, p3[0] - p1[0]);
    return h00 * v + h10 * h * m1 + h01 * p2[k] + h11 * h * m2;
  });
}

/** Entorno de estudio: softboxes sobre una habitación gris, convertido en luz ambiental reflejada. */
export function studioEnvironment(renderer) {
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
  panel(3.2, 4.2, [-4.2, 3, 3.6], 7);
  panel(0.9, 5.5, [5.2, 2.6, -3.2], 12);
  panel(5, 3.2, [0, 6.6, 0.5], 4);
  panel(4, 3, [4.6, 1.4, 4.2], 1.6, 0xffe9d6);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  return tex;
}
