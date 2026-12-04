import * as THREE from 'three';
import type { CreatureArchetype, SpeciesRecord } from '../../types/ocean';

export interface AnimatedCreatureHandle {
  group: THREE.Group;
  raycastProxy: THREE.Mesh;
  speciesId: string;
  discoveryId?: string;
  archetype: CreatureArchetype;
  swimCenter: THREE.Vector3;
  swimRadius: number;
  swimSpeed: number;
  phaseOffset: number;
  verticalAmp: number;
  baseY: number;
  // Articulated sub-parts
  tailPivot?: THREE.Object3D;
  bodyMidPivot?: THREE.Object3D;
  leftPectoral?: THREE.Object3D;
  rightPectoral?: THREE.Object3D;
  leftRear?: THREE.Object3D;
  rightRear?: THREE.Object3D;
  bellMesh?: THREE.Object3D;
  wingLeft?: THREE.Object3D;
  wingRight?: THREE.Object3D;
  lurePivot?: THREE.Object3D;
}

export interface InstancedSchoolHandle {
  mesh: THREE.InstancedMesh;
  count: number;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  phases: Float32Array;
  heights: Float32Array;
  radii: Float32Array;
}

// Reusable zero-GC math scratchpads
const _dummy = new THREE.Object3D();
const _targetPos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _dir = new THREE.Vector3();

function createFishStripeTexture(
  primary: string,
  secondary: string,
  accent: string,
  pattern: 'clown' | 'stripes' | 'spots' | 'gradient',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, primary);
  grad.addColorStop(0.7, primary);
  grad.addColorStop(1, secondary);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  if (pattern === 'clown') {
    ctx.fillStyle = accent;
    [52, 128, 198].forEach((x) => {
      ctx.fillRect(x - 16, 0, 32, 128);
    });
    ctx.fillStyle = secondary;
    [52, 128, 198].forEach((x) => {
      ctx.fillRect(x - 12, 0, 24, 128);
    });
  } else if (pattern === 'stripes') {
    ctx.fillStyle = secondary;
    for (let y = 14; y < 115; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(90, y - 8, 170, y + 8, 256, y);
      ctx.lineTo(256, y + 6);
      ctx.bezierCurveTo(170, y + 14, 90, y - 2, 0, y + 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'spots') {
    ctx.fillStyle = accent;
    for (let i = 0; i < 28; i++) {
      const sx = (i * 47) % 240 + 8;
      const sy = ((i * 29) % 70) + 12;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 9, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTurtleCarapaceTexture(baseColor: string, scuteRim: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Scute tessellation
  ctx.strokeStyle = scuteRim;
  ctx.lineWidth = 4;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = col * 64 + (row % 2 === 0 ? 32 : 0);
      const cy = row * 52 + 26;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
      g.addColorStop(0, '#c2a66b');
      g.addColorStop(0.55, baseColor);
      g.addColorStop(1, '#2c3520');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let a = 0; a < 6; a++) {
        const ang = (a / 6) * Math.PI * 2;
        const px = cx + Math.cos(ang) * 32;
        const py = cy + Math.sin(ang) * 28;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildEyePair(offsetX: number, offsetY: number, offsetZ: number, radius: number): THREE.Group {
  const eyes = new THREE.Group();
  const scleraGeo = new THREE.SphereGeometry(radius, 12, 10);
  const irisGeo = new THREE.SphereGeometry(radius * 0.68, 10, 8);
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.05 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.05, metalness: 0.2 });

  [-1, 1].forEach((side) => {
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.position.set(side * offsetX, offsetY, offsetZ);
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(side * (offsetX + radius * 0.42), offsetY, offsetZ + radius * 0.22);
    eyes.add(sclera, iris);
  });
  return eyes;
}

function buildFusiformLathe(length: number, maxRadius: number, flatteningX = 0.55): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = nose (+Z), 1 = peduncle (-Z)
    // Hydrofoil thickness profile
    const r = Math.sin(Math.pow(t, 0.72) * Math.PI) * maxRadius * (1 - 0.35 * t);
    const y = (0.5 - t) * length;
    pts.push(new THREE.Vector2(Math.max(0.002, r), y));
  }
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.rotateX(Math.PI / 2); // Align along Z (+Z forward)
  geo.scale(flatteningX, 1, 1);
  geo.computeVertexNormals();
  return geo;
}

function createTailFinGeometry(height: number, length: number, forked = true): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, height * 0.12);
  shape.quadraticCurveTo(-length * 0.4, height * 0.45, -length, height * 0.55);
  if (forked) {
    shape.lineTo(-length * 0.62, 0);
  } else {
    shape.quadraticCurveTo(-length * 1.15, 0, -length, -height * 0.55);
  }
  shape.lineTo(-length, -height * 0.52);
  shape.quadraticCurveTo(-length * 0.4, -height * 0.42, 0, -height * 0.12);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.0125, 0, 0);
  return geo;
}

function createDorsalFinGeometry(height: number, baseLength: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-baseLength * 0.25, height * 0.95, -baseLength * 0.85, height * 0.75);
  shape.lineTo(-baseLength, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.01, 0, 0);
  return geo;
}

function buildFishCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const isDeepDisk = species.archetype === 'angelfish';
  const isElongated = species.archetype === 'barracuda' || species.archetype === 'viperfish';
  const isLion = species.archetype === 'lionfish';

  const bodyLen = isElongated ? 1.5 : isDeepDisk ? 0.85 : 0.95;
  const bodyRad = isElongated ? 0.14 : isDeepDisk ? 0.36 : 0.24;
  const flatX = isDeepDisk ? 0.36 : isElongated ? 0.72 : 0.58;

  const pattern =
    species.id === 'sp-clownfish'
      ? 'clown'
      : species.archetype === 'angelfish' || isLion
        ? 'stripes'
        : 'gradient';
  const skinTex = createFishStripeTexture(
    species.primaryColor,
    species.secondaryColor,
    species.accentColor,
    pattern,
  );

  const bodyMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    roughness: 0.28,
    metalness: species.archetype === 'barracuda' ? 0.45 : 0.08,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.42,
    metalness: 0.05,
    transparent: true,
    opacity: 0.88,
  });

  // 1. Primary fusiform body
  const bodyMesh = new THREE.Mesh(buildFusiformLathe(bodyLen, bodyRad, flatX), bodyMat);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // 2. Dorsal fin
  const dorsalGeo = createDorsalFinGeometry(bodyRad * 0.85, bodyLen * 0.45);
  const dorsal = new THREE.Mesh(dorsalGeo, finMat);
  dorsal.position.set(0, bodyRad * 0.72, bodyLen * 0.08);
  group.add(dorsal);

  // 3. Articulated Tail Fin Pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -bodyLen * 0.45);
  const tailMesh = new THREE.Mesh(
    createTailFinGeometry(bodyRad * 1.45, bodyLen * 0.36, species.id !== 'sp-clownfish'),
    finMat,
  );
  tailPivot.add(tailMesh);
  group.add(tailPivot);

  // 4 & 5. Paired Pectoral Fins
  const pecGeo = createDorsalFinGeometry(bodyRad * 0.55, bodyLen * 0.22);
  pecGeo.rotateZ(Math.PI / 2);
  const leftPec = new THREE.Mesh(pecGeo, finMat);
  leftPec.position.set(-bodyRad * flatX * 0.88, -bodyRad * 0.15, bodyLen * 0.14);
  leftPec.rotation.y = 0.35;

  const rightPec = new THREE.Mesh(pecGeo, finMat);
  rightPec.position.set(bodyRad * flatX * 0.88, -bodyRad * 0.15, bodyLen * 0.14);
  rightPec.scale.x = -1;
  rightPec.rotation.y = -0.35;
  group.add(leftPec, rightPec);

  // Lionfish venomous spines
  if (isLion) {
    const spineGeo = new THREE.ConeGeometry(0.012, 0.42, 6);
    const spineMat = new THREE.MeshStandardMaterial({ color: species.secondaryColor, roughness: 0.4 });
    for (let i = 0; i < 8; i++) {
      const spine = new THREE.Mesh(spineGeo, spineMat);
      spine.position.set(0, bodyRad * 0.8, bodyLen * 0.25 - i * 0.08);
      spine.rotation.x = -0.25 - i * 0.06;
      group.add(spine);
    }
  }

  // Viperfish photophores + fang jaw
  if (species.archetype === 'viperfish') {
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const dotGeo = new THREE.SphereGeometry(0.016, 6, 6);
    for (let i = 0; i < 8; i++) {
      [-1, 1].forEach((side) => {
        const organ = new THREE.Mesh(dotGeo, glowMat);
        organ.position.set(side * bodyRad * 0.62, -bodyRad * 0.48, bodyLen * 0.25 - i * 0.12);
        group.add(organ);
      });
    }
  }

  // 6. Eyes
  group.add(buildEyePair(bodyRad * flatX * 0.72, bodyRad * 0.22, bodyLen * 0.31, bodyRad * 0.16));

  const s = Math.max(0.42, species.scaleMeters * 1.15);
  group.scale.setScalar(s);

  return { group, tailPivot, leftPectoral: leftPec, rightPectoral: rightPec };
}

function buildSeaTurtleCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const carapaceTex = createTurtleCarapaceTexture(species.primaryColor, species.accentColor);
  const shellMat = new THREE.MeshStandardMaterial({
    map: carapaceTex,
    roughness: 0.42,
    metalness: 0.05,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.55,
    metalness: 0.04,
  });
  const flipperMat = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: 0.48,
  });

  // 1. Sculpted Carapace
  const carapaceGeo = new THREE.SphereGeometry(0.55, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
  carapaceGeo.scale(0.86, 0.48, 1.18);
  const carapace = new THREE.Mesh(carapaceGeo, shellMat);
  carapace.castShadow = true;
  group.add(carapace);

  // 2. Plastron (belly)
  const plastronGeo = new THREE.SphereGeometry(0.5, 16, 10);
  plastronGeo.scale(0.8, 0.14, 1.08);
  const plastron = new THREE.Mesh(plastronGeo, skinMat);
  plastron.position.y = -0.02;
  group.add(plastron);

  // 3. Neck & Head
  const headGroup = new THREE.Group();
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.28, 12), skinMat);
  neck.rotation.x = Math.PI / 2.2;
  neck.position.set(0, 0.05, 0.62);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), flipperMat);
  head.scale.set(0.85, 0.8, 1.18);
  head.position.set(0, 0.07, 0.78);
  headGroup.add(neck, head, buildEyePair(0.09, 0.09, 0.82, 0.028));
  group.add(headGroup);

  // 4 & 5. Foreflippers (paddle-shaped ExtrudeGeometry)
  const paddleShape = new THREE.Shape();
  paddleShape.moveTo(0, 0);
  paddleShape.quadraticCurveTo(0.32, 0.14, 0.72, -0.06);
  paddleShape.quadraticCurveTo(0.42, -0.18, 0, -0.12);
  paddleShape.closePath();
  const paddleGeo = new THREE.ExtrudeGeometry(paddleShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 2,
  });
  paddleGeo.rotateX(Math.PI / 2);

  const leftFlipper = new THREE.Group();
  leftFlipper.position.set(-0.38, 0.02, 0.34);
  const leftMesh = new THREE.Mesh(paddleGeo, flipperMat);
  leftMesh.scale.x = -1;
  leftMesh.rotation.y = 0.25;
  leftFlipper.add(leftMesh);

  const rightFlipper = new THREE.Group();
  rightFlipper.position.set(0.38, 0.02, 0.34);
  const rightMesh = new THREE.Mesh(paddleGeo, flipperMat);
  rightMesh.rotation.y = -0.25;
  rightFlipper.add(rightMesh);
  group.add(leftFlipper, rightFlipper);

  // 6 & 7. Hind Flippers
  const hindGeo = new THREE.BoxGeometry(0.24, 0.03, 0.32);
  const leftRear = new THREE.Mesh(hindGeo, flipperMat);
  leftRear.position.set(-0.24, -0.02, -0.58);
  leftRear.rotation.y = -0.3;
  const rightRear = new THREE.Mesh(hindGeo, flipperMat);
  rightRear.position.set(0.24, -0.02, -0.58);
  rightRear.rotation.y = 0.3;
  group.add(leftRear, rightRear);

  group.scale.setScalar(species.scaleMeters * 1.1);
  return { group, leftPectoral: leftFlipper, rightPectoral: rightFlipper, leftRear, rightRear };
}

function buildSharkCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const skinTex = createFishStripeTexture(
    species.primaryColor,
    species.secondaryColor,
    species.accentColor,
    species.id === 'sp-leopard-shark' ? 'spots' : 'gradient',
  );
  const bodyMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    roughness: 0.35,
    metalness: 0.06,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: species.accentColor,
    roughness: 0.4,
  });

  // 1. Fusiform torso
  const torso = new THREE.Mesh(buildFusiformLathe(2.1, 0.28, 0.85), bodyMat);
  torso.castShadow = true;
  group.add(torso);

  // 2. Tall swept dorsal fin
  const dorsal = new THREE.Mesh(createDorsalFinGeometry(0.42, 0.36), bodyMat);
  dorsal.position.set(0, 0.22, 0.16);
  const dorsalTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 8), tipMat);
  dorsalTip.position.set(0, 0.56, -0.02);
  group.add(dorsal, dorsalTip);

  // 3. Articulated Tail Pivot with heterocercal caudal fin
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.85);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0.08);
  tailShape.lineTo(-0.52, 0.48);
  tailShape.lineTo(-0.36, 0.04);
  tailShape.lineTo(-0.42, -0.26);
  tailShape.lineTo(0, -0.07);
  tailShape.closePath();
  const caudalGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
    bevelSegments: 2,
  });
  caudalGeo.rotateY(-Math.PI / 2);
  const caudal = new THREE.Mesh(caudalGeo, bodyMat);
  tailPivot.add(caudal);
  group.add(tailPivot);

  // 4 & 5. Swept Pectoral Fins
  const pecShape = new THREE.Shape();
  pecShape.moveTo(0, 0);
  pecShape.quadraticCurveTo(0.32, 0.05, 0.52, -0.24);
  pecShape.lineTo(0.14, -0.22);
  pecShape.closePath();
  const pecGeo = new THREE.ExtrudeGeometry(pecShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  pecGeo.rotateX(Math.PI / 2);

  const leftPec = new THREE.Mesh(pecGeo, bodyMat);
  leftPec.position.set(-0.18, -0.1, 0.25);
  leftPec.scale.x = -1;
  leftPec.rotation.z = 0.18;

  const rightPec = new THREE.Mesh(pecGeo, bodyMat);
  rightPec.position.set(0.18, -0.1, 0.25);
  rightPec.rotation.z = -0.18;
  group.add(leftPec, rightPec);

  // 6. Eyes
  group.add(buildEyePair(0.14, 0.04, 0.72, 0.028));

  group.scale.setScalar(species.scaleMeters * 0.75);
  return { group, tailPivot };
}

function buildRayCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const isManta = species.id === 'sp-manta-ray';
  const topMat = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: 0.38,
    metalness: 0.05,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.45,
  });

  // 1. Central body disc
  const centerBody = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 12), topMat);
  centerBody.scale.set(1.1, 0.28, 1.35);
  group.add(centerBody);

  // 2 & 3. Articulated Left & Right Triangular Wings
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.35);
  wingShape.quadraticCurveTo(0.75, 0.25, 1.35, -0.15);
  wingShape.quadraticCurveTo(0.65, -0.35, 0, -0.45);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);

  const wingRight = new THREE.Group();
  wingRight.position.set(0.2, 0, 0);
  const rightWingMesh = new THREE.Mesh(wingGeo, topMat);
  wingRight.add(rightWingMesh);

  const wingLeft = new THREE.Group();
  wingLeft.position.set(-0.2, 0, 0);
  const leftWingMesh = new THREE.Mesh(wingGeo, topMat);
  leftWingMesh.scale.x = -1;
  wingLeft.add(leftWingMesh);

  group.add(wingLeft, wingRight);

  // 4. Cephalic lobes for Manta
  if (isManta) {
    const lobeGeo = new THREE.CylinderGeometry(0.03, 0.05, 0.26, 8);
    lobeGeo.rotateX(Math.PI / 2);
    [-0.18, 0.18].forEach((lx) => {
      const lobe = new THREE.Mesh(lobeGeo, bellyMat);
      lobe.position.set(lx, -0.02, 0.56);
      group.add(lobe);
    });
  }

  // 5. Whip tail
  const tailGeo = new THREE.ConeGeometry(0.025, 1.25, 8);
  tailGeo.rotateX(-Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, topMat);
  tail.position.set(0, -0.01, -0.95);
  group.add(tail);

  group.scale.setScalar(isManta ? 1.5 : 0.72);
  return { group, wingLeft, wingRight };
}

function buildCetaceanCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const isWhale = species.archetype === 'humpback-whale';
  const bodyLen = isWhale ? 6.8 : 2.2;
  const bodyRad = isWhale ? 0.92 : 0.26;

  const skinMat = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: 0.34,
    metalness: 0.06,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.4,
  });

  // 1. Primary hydrofoil body
  const body = new THREE.Mesh(buildFusiformLathe(bodyLen, bodyRad, 0.85), skinMat);
  body.castShadow = true;
  group.add(body);

  // 2. Ventral throat pleats / pale belly
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(bodyRad * 0.86, 16, 12),
    bellyMat,
  );
  belly.scale.set(0.75, 0.45, (bodyLen * 0.38) / bodyRad);
  belly.position.set(0, -bodyRad * 0.42, bodyLen * 0.08);
  group.add(belly);

  // 3. Dorsal fin / hump
  const dorsal = new THREE.Mesh(
    createDorsalFinGeometry(isWhale ? 0.36 : 0.26, isWhale ? 0.55 : 0.28),
    skinMat,
  );
  dorsal.position.set(0, bodyRad * 0.72, -bodyLen * 0.14);
  group.add(dorsal);

  // 4 & 5. Long Pectoral Flippers (extra-long for Humpback Whale!)
  const pecLen = isWhale ? 2.45 : 0.48;
  const pecShape = new THREE.Shape();
  pecShape.moveTo(0, 0);
  pecShape.quadraticCurveTo(pecLen * 0.45, 0.14, pecLen, -0.22);
  pecShape.quadraticCurveTo(pecLen * 0.5, -0.28, 0, -0.18);
  pecShape.closePath();
  const pecGeo = new THREE.ExtrudeGeometry(pecShape, {
    depth: isWhale ? 0.08 : 0.03,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
  });
  pecGeo.rotateX(Math.PI / 2);

  const leftPec = new THREE.Mesh(pecGeo, bellyMat);
  leftPec.position.set(-bodyRad * 0.72, -bodyRad * 0.22, bodyLen * 0.15);
  leftPec.scale.x = -1;
  leftPec.rotation.z = 0.22;

  const rightPec = new THREE.Mesh(pecGeo, bellyMat);
  rightPec.position.set(bodyRad * 0.72, -bodyRad * 0.22, bodyLen * 0.15);
  rightPec.rotation.z = -0.22;
  group.add(leftPec, rightPec);

  // 6. Horizontal Tail Flukes (cetaceans beat vertically!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -bodyLen * 0.46);
  const flukeShape = new THREE.Shape();
  const fSpan = isWhale ? 1.55 : 0.42;
  flukeShape.moveTo(0, 0.1);
  flukeShape.quadraticCurveTo(fSpan * 0.55, 0.05, fSpan, -0.28);
  flukeShape.lineTo(0, -0.14);
  flukeShape.lineTo(-fSpan, -0.28);
  flukeShape.quadraticCurveTo(-fSpan * 0.55, 0.05, 0, 0.1);
  flukeShape.closePath();
  const flukeGeo = new THREE.ExtrudeGeometry(flukeShape, {
    depth: isWhale ? 0.06 : 0.025,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  });
  flukeGeo.rotateX(Math.PI / 2);
  const flukes = new THREE.Mesh(flukeGeo, skinMat);
  tailPivot.add(flukes);
  group.add(tailPivot);

  // Dolphin slender rostrum
  if (!isWhale) {
    const rostrum = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 12), skinMat);
    rostrum.rotation.x = Math.PI / 2;
    rostrum.position.set(0, -0.02, bodyLen * 0.52);
    group.add(rostrum);
  }

  group.add(buildEyePair(bodyRad * 0.75, 0.05, bodyLen * 0.34, isWhale ? 0.07 : 0.025));

  return { group, tailPivot, leftPectoral: leftPec, rightPectoral: rightPec };
}

function buildJellyfishCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const bellMat = new THREE.MeshPhysicalMaterial({
    color: species.primaryColor,
    emissive: species.accentColor,
    emissiveIntensity: 0.38,
    roughness: 0.18,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const bioRingMat = new THREE.MeshStandardMaterial({
    color: species.accentColor,
    emissive: species.accentColor,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  // 1. Bell dome
  const bellGroup = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    bellMat,
  );
  bellGroup.add(dome);

  // 2. Bioluminescent coronal ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.022, 8, 28), bioRingMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.05;
  bellGroup.add(ring);
  group.add(bellGroup);

  // 3..10. Trailing oral arms & hypertrophied tentacle
  const tentacleMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    emissive: species.accentColor,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.65,
    roughness: 0.3,
  });

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const len = i === 0 ? 1.85 : 0.95 + (i % 3) * 0.22;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(angle) * 0.28, 0.02, Math.sin(angle) * 0.28),
      new THREE.Vector3(Math.cos(angle) * 0.34, -len * 0.45, Math.sin(angle) * 0.34),
      new THREE.Vector3(Math.cos(angle) * 0.22, -len, Math.sin(angle) * 0.22),
    ]);
    const tentacle = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.015, 6, false), tentacleMat);
    group.add(tentacle);
  }

  group.scale.setScalar(1.35);
  return { group, bellMesh: bellGroup };
}

function buildAnglerfishCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const darkSkin = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: 0.62,
    metalness: 0.05,
  });
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    transparent: true,
    opacity: 0.85,
  });

  // 1. Globular body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 16), darkSkin);
  body.scale.set(0.86, 0.92, 1.15);
  group.add(body);

  // 2. Lower jutting jaw + fangs
  const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 10, 18, Math.PI), darkSkin);
  jaw.rotation.x = Math.PI / 2.6;
  jaw.position.set(0, -0.14, 0.35);
  group.add(jaw);

  const toothGeo = new THREE.ConeGeometry(0.014, 0.09, 5);
  for (let i = -3; i <= 3; i++) {
    const tooth = new THREE.Mesh(toothGeo, toothMat);
    tooth.position.set(i * 0.06, -0.06, 0.53 - Math.abs(i) * 0.025);
    tooth.rotation.x = -0.3;
    group.add(tooth);
  }

  // 3. Illicium stalk + bioluminescent Esca lure
  const lurePivot = new THREE.Group();
  lurePivot.position.set(0, 0.36, 0.22);
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.34, 0.26),
    new THREE.Vector3(0, 0.22, 0.62),
  ]);
  const stalk = new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 12, 0.014, 6, false), darkSkin);
  const escaMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });
  const esca = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 12), escaMat);
  esca.position.set(0, 0.2, 0.62);

  const lureLight = new THREE.PointLight(0x38bdf8, 2.2, 6, 2);
  lureLight.position.copy(esca.position);

  lurePivot.add(stalk, esca, lureLight);
  group.add(lurePivot);

  // 4. Tail & Pectoral fins
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.46);
  tailPivot.add(new THREE.Mesh(createTailFinGeometry(0.45, 0.32, false), darkSkin));
  group.add(tailPivot);

  group.add(buildEyePair(0.22, 0.15, 0.32, 0.032));
  group.scale.setScalar(1.45);
  return { group, tailPivot, lurePivot };
}

function buildDumboOctopusCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: species.primaryColor,
    roughness: 0.38,
    metalness: 0.02,
    transmission: 0,
    clearcoat: 0.35,
  });

  // 1. Mantle dome
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), mat);
  mantle.scale.set(0.9, 1.15, 0.95);
  mantle.position.y = 0.18;
  group.add(mantle);

  // 2. Webbed skirt arms
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 16, 1, true), mat);
  skirt.position.y = -0.02;
  group.add(skirt);

  // 3 & 4. Ear-like lateral fins
  const earGeo = createDorsalFinGeometry(0.22, 0.24);
  earGeo.rotateZ(Math.PI / 2);
  const wingLeft = new THREE.Mesh(earGeo, mat);
  wingLeft.position.set(-0.26, 0.24, 0.02);
  wingLeft.scale.x = -1;
  const wingRight = new THREE.Mesh(earGeo, mat);
  wingRight.position.set(0.26, 0.24, 0.02);
  group.add(wingLeft, wingRight);

  group.add(buildEyePair(0.18, 0.08, 0.24, 0.038));
  group.scale.setScalar(1.2);
  return { group, wingLeft, wingRight };
}

function buildGiantIsopodCreature(species: SpeciesRecord): Partial<AnimatedCreatureHandle> {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: species.primaryColor,
    roughness: 0.45,
    metalness: 0.08,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: species.secondaryColor,
    roughness: 0.55,
  });

  // Articulated dorsal pereonite plates
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const widthScale = Math.sin(0.3 + t * 2.4) * 0.28 + 0.16;
    const plate = new THREE.Mesh(new THREE.SphereGeometry(widthScale, 14, 10), shellMat);
    plate.scale.set(1.15, 0.48, 0.58);
    plate.position.set(0, 0.08, 0.36 - i * 0.12);
    group.add(plate);

    // Paired benthic legs
    [-1, 1].forEach((side) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.22, 6), legMat);
      leg.position.set(side * (widthScale * 0.9), 0.02, 0.36 - i * 0.12);
      leg.rotation.z = side * 0.8;
      group.add(leg);
    });
  }

  group.scale.setScalar(1.35);
  return { group };
}

export function buildSpeciesCreature(
  species: SpeciesRecord,
  options: {
    swimCenter: THREE.Vector3;
    swimRadius: number;
    swimSpeed: number;
    phaseOffset?: number;
    discoveryId?: string;
  },
): AnimatedCreatureHandle {
  let built: Partial<AnimatedCreatureHandle>;

  switch (species.archetype) {
    case 'sea-turtle':
      built = buildSeaTurtleCreature(species);
      break;
    case 'shark':
      built = buildSharkCreature(species);
      break;
    case 'ray':
      built = buildRayCreature(species);
      break;
    case 'dolphin':
    case 'humpback-whale':
      built = buildCetaceanCreature(species);
      break;
    case 'jellyfish':
      built = buildJellyfishCreature(species);
      break;
    case 'anglerfish':
      built = buildAnglerfishCreature(species);
      break;
    case 'dumbo-octopus':
      built = buildDumboOctopusCreature(species);
      break;
    case 'giant-isopod':
      built = buildGiantIsopodCreature(species);
      break;
    default:
      built = buildFishCreature(species);
      break;
  }

  const group = built.group!;
  group.name = `creature_${species.id}`;
  group.userData.speciesId = species.id;
  if (options.discoveryId) {
    group.userData.discoveryId = options.discoveryId;
    group.userData.discoveryTitle = species.commonName;
  }

  // Add simplified invisible proxy sphere on layer 1 for smooth raycast targeting
  const proxyGeo = new THREE.SphereGeometry(
    species.archetype === 'humpback-whale' ? 3.5 : 1.15,
    8,
    8,
  );
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxy = new THREE.Mesh(proxyGeo, proxyMat);
  proxy.layers.enable(1);
  proxy.userData.speciesId = species.id;
  proxy.userData.discoveryId = options.discoveryId;
  proxy.userData.discoveryTitle = species.commonName;
  group.add(proxy);

  return {
    group,
    raycastProxy: proxy,
    speciesId: species.id,
    discoveryId: options.discoveryId,
    archetype: species.archetype,
    swimCenter: options.swimCenter.clone(),
    swimRadius: options.swimRadius,
    swimSpeed: options.swimSpeed,
    phaseOffset: options.phaseOffset ?? Math.random() * Math.PI * 2,
    verticalAmp: species.archetype === 'giant-isopod' ? 0 : species.archetype === 'jellyfish' ? 1.4 : 0.65,
    baseY: options.swimCenter.y,
    tailPivot: built.tailPivot,
    leftPectoral: built.leftPectoral,
    rightPectoral: built.rightPectoral,
    leftRear: built.leftRear,
    rightRear: built.rightRear,
    bellMesh: built.bellMesh,
    wingLeft: built.wingLeft,
    wingRight: built.wingRight,
    lurePivot: built.lurePivot,
  };
}

export function animateMarineCreature(handle: AnimatedCreatureHandle, elapsed: number): void {
  const t = elapsed * handle.swimSpeed + handle.phaseOffset;

  if (handle.archetype === 'jellyfish') {
    const driftY = Math.sin(t * 0.7) * handle.verticalAmp;
    handle.group.position.set(
      handle.swimCenter.x + Math.cos(t * 0.3) * handle.swimRadius,
      handle.baseY + driftY,
      handle.swimCenter.z + Math.sin(t * 0.3) * handle.swimRadius,
    );
    if (handle.bellMesh) {
      const pulse = 1 + Math.sin(elapsed * 2.4 + handle.phaseOffset) * 0.14;
      handle.bellMesh.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
    }
    return;
  }

  if (handle.archetype === 'anglerfish' || handle.archetype === 'dumbo-octopus') {
    // Slow hover / benthic patrol
    const angle = t * 0.35;
    _targetPos.set(
      handle.swimCenter.x + Math.cos(angle) * handle.swimRadius,
      handle.baseY + Math.sin(t * 0.8) * 0.4,
      handle.swimCenter.z + Math.sin(angle) * handle.swimRadius,
    );
    _prevPos.set(
      handle.swimCenter.x + Math.cos(angle - 0.05) * handle.swimRadius,
      handle.baseY + Math.sin((t - 0.05) * 0.8) * 0.4,
      handle.swimCenter.z + Math.sin(angle - 0.05) * handle.swimRadius,
    );
    handle.group.position.copy(_targetPos);
    _dir.subVectors(_targetPos, _prevPos).normalize();
    handle.group.lookAt(_targetPos.x + _dir.x, _targetPos.y + _dir.y, _targetPos.z + _dir.z);

    if (handle.lurePivot) {
      handle.lurePivot.rotation.z = Math.sin(elapsed * 2.2) * 0.15;
      handle.lurePivot.rotation.x = Math.cos(elapsed * 1.7) * 0.1;
    }
    if (handle.wingLeft && handle.wingRight) {
      const flap = Math.sin(elapsed * 3.1 + handle.phaseOffset) * 0.42;
      handle.wingLeft.rotation.z = flap;
      handle.wingRight.rotation.z = -flap;
    }
    if (handle.tailPivot) {
      handle.tailPivot.rotation.y = Math.sin(elapsed * 3.5 + handle.phaseOffset) * 0.25;
    }
    return;
  }

  if (handle.archetype === 'giant-isopod') {
    const angle = t * 0.22;
    _targetPos.set(
      handle.swimCenter.x + Math.cos(angle) * handle.swimRadius,
      handle.baseY,
      handle.swimCenter.z + Math.sin(angle) * handle.swimRadius,
    );
    _prevPos.set(
      handle.swimCenter.x + Math.cos(angle - 0.05) * handle.swimRadius,
      handle.baseY,
      handle.swimCenter.z + Math.sin(angle - 0.05) * handle.swimRadius,
    );
    handle.group.position.copy(_targetPos);
    handle.group.lookAt(_targetPos.x * 2 - _prevPos.x, _targetPos.y, _targetPos.z * 2 - _prevPos.z);
    return;
  }

  // Smooth figure-8 / elliptical natural cruising path
  const ang = t * 0.5;
  const nextAng = ang + 0.04;
  _targetPos.set(
    handle.swimCenter.x + Math.cos(ang) * handle.swimRadius,
    handle.baseY + Math.sin(ang * 2) * handle.verticalAmp,
    handle.swimCenter.z + Math.sin(ang) * handle.swimRadius * 0.78,
  );
  _prevPos.set(
    handle.swimCenter.x + Math.cos(nextAng) * handle.swimRadius,
    handle.baseY + Math.sin(nextAng * 2) * handle.verticalAmp,
    handle.swimCenter.z + Math.sin(nextAng) * handle.swimRadius * 0.78,
  );
  handle.group.position.copy(_targetPos);
  handle.group.lookAt(_prevPos);

  const swimCycle = elapsed * (handle.archetype === 'humpback-whale' ? 1.8 : 5.4) + handle.phaseOffset;

  if (handle.archetype === 'humpback-whale' || handle.archetype === 'dolphin') {
    if (handle.tailPivot) {
      handle.tailPivot.rotation.x = Math.sin(swimCycle) * 0.34;
    }
    if (handle.leftPectoral && handle.rightPectoral) {
      const bank = Math.sin(swimCycle * 0.5) * 0.08;
      handle.leftPectoral.rotation.z = 0.22 + bank;
      handle.rightPectoral.rotation.z = -0.22 - bank;
    }
  } else if (handle.archetype === 'sea-turtle') {
    const stroke = Math.sin(elapsed * 2.2 + handle.phaseOffset);
    if (handle.leftPectoral && handle.rightPectoral) {
      handle.leftPectoral.rotation.z = stroke * 0.45;
      handle.leftPectoral.rotation.y = Math.cos(elapsed * 2.2 + handle.phaseOffset) * 0.22;
      handle.rightPectoral.rotation.z = -stroke * 0.45;
      handle.rightPectoral.rotation.y = -Math.cos(elapsed * 2.2 + handle.phaseOffset) * 0.22;
    }
  } else if (handle.archetype === 'ray') {
    const wave = Math.sin(elapsed * 2.8 + handle.phaseOffset) * 0.28;
    if (handle.wingLeft && handle.wingRight) {
      handle.wingLeft.rotation.z = wave;
      handle.wingRight.rotation.z = -wave;
    }
  } else {
    // Fish & Sharks lateral tail beat
    if (handle.tailPivot) {
      const amp = handle.archetype === 'shark' ? 0.24 : 0.38;
      handle.tailPivot.rotation.y = Math.sin(swimCycle) * amp;
    }
    if (handle.leftPectoral && handle.rightPectoral) {
      const flutter = Math.sin(swimCycle * 1.4) * 0.2;
      handle.leftPectoral.rotation.y = 0.35 + flutter;
      handle.rightPectoral.rotation.y = -0.35 - flutter;
    }
  }
}

export function buildFishSchool(
  count: number,
  colorA: number,
  colorB: number,
  center: THREE.Vector3,
  radius: number,
  speed = 0.85,
): InstancedSchoolHandle {
  // Compact fusiform fish geometry for InstancedMesh
  const geo = buildFusiformLathe(0.42, 0.09, 0.55);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.35,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;

  const cA = new THREE.Color(colorA);
  const cB = new THREE.Color(colorB);
  const tint = new THREE.Color();

  const phases = new Float32Array(count);
  const heights = new Float32Array(count);
  const radii = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    phases[i] = Math.random() * Math.PI * 2;
    heights[i] = (Math.random() - 0.5) * 3.8;
    radii[i] = radius * (0.55 + Math.random() * 0.55);

    tint.copy(cA).lerp(cB, Math.random());
    mesh.setColorAt(i, tint);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return { mesh, count, center: center.clone(), radius, speed, phases, heights, radii };
}

export function animateFishSchool(school: InstancedSchoolHandle, elapsed: number): void {
  const { mesh, count, center, speed, phases, heights, radii } = school;
  const cx = center.x;
  const cy = center.y;
  const cz = center.z;
  const tSpeed = elapsed * speed;
  const swim9 = elapsed * 9;
  _dummy.rotation.order = 'YXZ';

  for (let i = 0; i < count; i++) {
    const ph = phases[i];
    const ang = tSpeed + ph;
    const r = radii[i];
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const px = cx + cosA * r;
    const py = cy + heights[i] + Math.sin(ang * 2.0 + ph) * 0.45;
    const pz = cz + sinA * r;

    // Analytical tangent vector avoids redundant lookAt matrix allocation
    const dx = -sinA * r;
    const dy = Math.cos(ang * 2.0 + ph) * 0.9;
    const dz = cosA * r;

    const yaw = Math.atan2(dx, dz) + Math.sin(swim9 + ph) * 0.08;
    const pitch = -Math.atan2(dy, r);

    _dummy.position.set(px, py, pz);
    _dummy.rotation.set(pitch, yaw, 0);
    _dummy.scale.setScalar(0.85 + (i % 5) * 0.07);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/**
 * 8-part composite research submersible shown in Third-Person Submersible camera mode.
 */
export function buildResearchSubmersible(): THREE.Group {
  const sub = new THREE.Group();
  sub.name = 'player_research_submersible';

  const yellowHull = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.32,
    metalness: 0.45,
  });
  const darkFrame = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.72,
  });
  const glassDome = new THREE.MeshPhysicalMaterial({
    color: 0xbbe8ff,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.48,
    clearcoat: 1.0,
  });

  // 1. Pressure hull core
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 1.35, 10, 18), yellowHull);
  hull.rotation.x = Math.PI / 2;
  hull.castShadow = true;
  sub.add(hull);

  // 2. Forward acrylic viewport dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    glassDome,
  );
  dome.rotation.x = Math.PI / 2;
  dome.position.set(0, 0, 0.85);
  sub.add(dome);

  // 3. Upper conning hatch
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.3, 14), darkFrame);
  hatch.position.set(0, 0.68, 0.05);
  sub.add(hatch);

  // 4 & 5. Side thruster pods
  [-0.82, 0.82].forEach((sx) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.62, 12), darkFrame);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 0, -0.2);
    sub.add(pod);
  });

  // 6 & 7. Landing skids
  [-0.52, 0.52].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 1.9), darkFrame);
    skid.position.set(sx, -0.74, 0);
    sub.add(skid);
  });

  // 8. Twin front LED housings
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0xbae6fd,
    emissiveIntensity: 1.4,
  });
  [-0.38, 0.38].forEach((lx) => {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 10), ledMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 0.38, 0.86);
    sub.add(lamp);
  });

  return sub;
}
