// Fachada de la boutique con el portón de cristal de dos hojas y el logo en vinilo.
// Todo mide metros. La fachada está en z = zFront (cara interior) y se extiende hacia fuera (+z).
import * as THREE from 'three';

export const DOOR = { width: 4.6, height: 3.9, wall: 0.3, logoWidth: 3.9, logoY: 1.95 };

export function buildEntrance({ scene, zFront, roomWidth, roomHeight, interiorWall, maxAniso = 8 }) {
  const { width: OW, height: OH, wall: T } = DOOR;
  const facade = new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.32, metalness: 0.15 });

  /* --- fachada: dos pilares y dintel, gruesa; dentro blanca, fuera lacada en negro --- */
  const piece = (w, h, x, y) => {
    // orden de caras: +x, -x, +y, -y, +z (fuera), -z (dentro)
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, T), [facade, facade, facade, facade, facade, interiorWall]);
    m.position.set(x, y, zFront + T / 2);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  };
  const side = (roomWidth - OW) / 2;
  piece(side, roomHeight, -(OW / 2 + side / 2), roomHeight / 2);
  piece(side, roomHeight, OW / 2 + side / 2, roomHeight / 2);
  piece(OW, roomHeight - OH, 0, OH + (roomHeight - OH) / 2);

  // suelo exterior y umbral
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 60),
    new THREE.MeshStandardMaterial({ color: 0x8f8f94, roughness: 0.72, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.004, zFront + T + 30);
  ground.receiveShadow = true;
  scene.add(ground);
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(OW, 0.025, T + 0.02),
    new THREE.MeshStandardMaterial({ color: 0x1b1b1d, metalness: 0.8, roughness: 0.35 }),
  );
  sill.position.set(0, 0.012, zFront + T / 2);
  scene.add(sill);

  /* --- materiales del portón --- */
  // Cristal: sólo suma el reflejo del entorno (mezcla aditiva), así se ve todo lo de dentro.
  const glass = new THREE.MeshStandardMaterial({
    color: 0x000000, roughness: 0.05, metalness: 0, envMapIntensity: 5,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const frame = new THREE.MeshStandardMaterial({ color: 0x151517, metalness: 0.85, roughness: 0.32 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdcdce2, metalness: 1, roughness: 0.16 });

  const LW = OW / 2 - 0.004, LH = OH - 0.03;
  const doorZ = zFront + T / 2; // a mitad del grosor del muro

  const logoMat = (map) =>
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
  const logoPieces = [];

  function leaf(sign) {
    // sign = -1 hoja izquierda (bisagra en -x), +1 hoja derecha (bisagra en +x)
    const g = new THREE.Group();
    g.position.set(sign * (OW / 2), 0, doorZ);
    const dir = -sign; // la hoja se extiende hacia el centro
    const cx = dir * LW / 2;

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(LW, LH), glass);
    pane.position.set(cx, 0.015 + LH / 2, 0);
    pane.renderOrder = 1;
    g.add(pane);

    const bar = (w, h, x, y, d = 0.055) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frame);
      m.position.set(x, y, 0);
      m.castShadow = true;
      g.add(m);
    };
    bar(LW, 0.07, cx, LH - 0.02); // larguero superior
    bar(LW, 0.3, cx, 0.17); // zócalo
    bar(0.07, LH, dir * 0.035, 0.015 + LH / 2); // montante de la bisagra
    bar(0.07, LH, dir * (LW - 0.035), 0.015 + LH / 2); // montante central

    // tirador: barra cromada vertical a cada lado del cristal, junto al centro
    for (const zz of [-0.075, 0.075]) {
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 1.3, 20), chrome);
      h.position.set(dir * (LW - 0.1), 1.05, zz);
      h.castShadow = true;
      g.add(h);
      for (const y of [0.5, 1.6]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.075, 10), chrome);
        st.rotation.x = Math.PI / 2;
        st.position.set(dir * (LW - 0.1), y, zz / 2);
        g.add(st);
      }
    }

    // mitad del logo en vinilo sobre la cara exterior
    const half = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), logoMat(null));
    half.position.set(0, DOOR.logoY, 0.016); // la x se fija abajo
    half.renderOrder = 2;
    g.add(half);
    logoPieces.push({ mesh: half, sign });
    scene.add(g);
    return g;
  }

  const left = leaf(-1);
  const right = leaf(1);

  // posición local de cada mitad: el logo está centrado en x = 0 del mundo y cada mitad cae a ±logoWidth/4;
  // la coordenada local es la del mundo menos la de la bisagra (sign · OW/2)
  for (const { mesh, sign } of logoPieces) {
    mesh.position.x = sign * (DOOR.logoWidth / 4) - sign * (OW / 2);
  }

  /* --- logos --- */
  const loader = new THREE.ImageLoader();
  const cache = {};
  async function setLogo(name) {
    if (!cache[name]) {
      const img = await loader.loadAsync(`./logos/deltell-${name}.png`);
      const make = (offset) => {
        const t = new THREE.Texture(img);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        t.repeat.set(0.5, 1);
        t.offset.set(offset, 0);
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.needsUpdate = true;
        return t;
      };
      cache[name] = { left: make(0), right: make(0.5), ratio: img.width / img.height };
    }
    const c = cache[name];
    const h = DOOR.logoWidth / c.ratio;
    for (const { mesh, sign } of logoPieces) {
      mesh.material.map = sign === -1 ? c.left : c.right;
      mesh.material.needsUpdate = true;
      mesh.scale.set(DOOR.logoWidth / 2, h, 1);
    }
  }

  /** Ángulo de apertura en radianes (0 cerrada, ~1,85 abierta hacia fuera). */
  function setOpen(angle) {
    left.rotation.y = -angle;
    right.rotation.y = angle;
  }

  return { setLogo, setOpen, glass };
}
