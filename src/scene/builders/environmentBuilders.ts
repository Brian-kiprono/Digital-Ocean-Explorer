import * as THREE from 'three';
import { DISCOVERIES_DATA } from '../../data/discoveries/discoveriesData';
import { SPECIES_MAP } from '../../data/species/speciesDatabase';
import type { OceanZone, QualityPreset, ZoneId } from '../../types/ocean';
import type { ProceduralTextureSet } from '../textures/proceduralTextures';
import {
  buildFishSchool,
  buildSpeciesCreature,
  type AnimatedCreatureHandle,
  type InstancedSchoolHandle,
} from './marineLifeBuilder';

export interface BuiltZoneEnvironment {
  root: THREE.Group;
  creatures: AnimatedCreatureHandle[];
  schools: InstancedSchoolHandle[];
  shaderTimeUniforms: { value: number }[];
  raycastTargets: THREE.Object3D[];
  beaconGroup: THREE.Group;
}

/**
 * Deterministic seabed elevation function used by both terrain mesh generation
 * and prop/player collision grounding so nothing ever floats above or sinks into the seabed.
 */
export function groundHeightAt(zoneId: ZoneId, x: number, z: number): number {
  const r = Math.sqrt(x * x + z * z);

  switch (zoneId) {
    case 'coral-reef': {
      const undulation = Math.sin(x * 0.09) * Math.cos(z * 0.09) * 1.4;
      const shelf = Math.max(0, 1 - r / 38) * 1.6;
      const outerRim = Math.max(0, (r - 44) * 0.35);
      return undulation + shelf + outerRim;
    }
    case 'kelp-forest': {
      const swells = Math.sin(x * 0.07 + 1.2) * 1.6 + Math.cos(z * 0.08) * 1.2;
      const outerRim = Math.max(0, (r - 44) * 0.42);
      return swells + outerRim;
    }
    case 'open-ocean':
      return -22;
    case 'shipwreck': {
      const sandFlat = Math.sin(x * 0.05) * 0.45 + Math.cos(z * 0.05) * 0.45;
      const outerRim = Math.max(0, (r - 46) * 0.32);
      return sandFlat + outerRim;
    }
    case 'underwater-caves': {
      const floor = Math.sin(x * 0.12) * Math.cos(z * 0.12) * 0.9;
      const basin = Math.max(0, (r - 28) * 0.5);
      return floor + basin;
    }
    case 'deep-sea': {
      const ridge = Math.sin(x * 0.08) * 1.8 + Math.cos(z * 0.07) * 1.4;
      const outerRim = Math.max(0, (r - 46) * 0.38);
      return ridge + outerRim;
    }
    case 'ocean-trench': {
      const canyonFloor = Math.sin(z * 0.08) * 1.1;
      const wallRise = Math.pow(Math.max(0, (Math.abs(x) - 14) / 14), 1.65) * 18;
      return canyonFloor + wallRise;
    }
    case 'research-station': {
      const flat = Math.sin(x * 0.06) * 0.65 + Math.cos(z * 0.06) * 0.55;
      const outerRim = Math.max(0, (r - 42) * 0.35);
      return flat + outerRim;
    }
  }
}

function createSeabedTerrain(
  zone: OceanZone,
  textures: ProceduralTextureSet,
  quality: QualityPreset,
  shaderTimeUniforms: { value: number }[],
): THREE.Mesh {
  const segs = quality === 'low' ? 40 : quality === 'balanced' ? 60 : 84;
  const size = zone.boundsRadius * 2.6;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    pos.setY(i, groundHeightAt(zone.id, vx, vz));
  }
  geo.computeVertexNormals();

  const useRock =
    zone.id === 'ocean-trench' || zone.id === 'underwater-caves' || zone.id === 'kelp-forest';

  const baseColor =
    zone.id === 'coral-reef'
      ? 0xd6cbb0
      : zone.id === 'kelp-forest'
        ? 0x4c5e54
        : zone.id === 'shipwreck'
          ? 0x8a959c
          : zone.id === 'underwater-caves'
            ? 0x5c6870
            : zone.id === 'deep-sea'
              ? 0x262d36
              : zone.id === 'ocean-trench'
                ? 0x22272e
                : 0xc8bfa6;

  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    map: useRock ? textures.rockAlbedo : textures.sandAlbedo,
    normalMap: useRock ? textures.rockNormal : textures.sandNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.9,
    metalness: 0.04,
  });

  if (zone.water.causticStrength > 0.05 && quality !== 'low') {
    const timeUniform = { value: 0 };
    shaderTimeUniforms.push(timeUniform);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.uniforms.uCausticTex = { value: textures.causticPattern };
      shader.uniforms.uCausticStrength = { value: zone.water.causticStrength * 0.42 };

      shader.vertexShader =
        `varying vec3 vWorldPos;\n` +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>\nvec4 wp = modelMatrix * vec4(transformed, 1.0);\nvWorldPos = wp.xyz;`,
        );

      shader.fragmentShader =
        `uniform float uTime;\nuniform sampler2D uCausticTex;\nuniform float uCausticStrength;\nvarying vec3 vWorldPos;\n` +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 cUv1 = vWorldPos.xz * 0.065 + vec2(uTime * 0.03, uTime * 0.02);
          vec2 cUv2 = vWorldPos.xz * 0.085 - vec2(uTime * 0.025, -uTime * 0.035);
          float cVal = texture2D(uCausticTex, cUv1).r * texture2D(uCausticTex, cUv2).r;
          diffuseColor.rgb += vec3(0.45, 0.78, 0.9) * cVal * uCausticStrength;`,
        );
    };
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = quality === 'high';
  mesh.name = `terrain_${zone.id}`;
  return mesh;
}

function createVolumetricSunbeams(zone: OceanZone, quality: QualityPreset): THREE.Group {
  const beams = new THREE.Group();
  if (zone.water.sunIntensity < 0.8 || quality === 'low') return beams;

  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(zone.water.surfaceTint) },
      uOpacity: { value: zone.id === 'kelp-forest' ? 0.14 : 0.11 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vec3 viewDir = normalize(-vec3(modelViewMatrix * vec4(position, 1.0)));
        vec3 n = normalize(normalMatrix * normal);
        vFresnel = pow(abs(dot(viewDir, n)), 1.6);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        float verticalFade = smoothstep(0.0, 0.45, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
        gl_FragColor = vec4(uColor, uOpacity * verticalFade * vFresnel);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const count = quality === 'high' ? 6 : 4;
  const sharedGeo = new THREE.CylinderGeometry(1.4, 5.5, 34, 12, 1, true);
  for (let i = 0; i < count; i++) {
    const shaft = new THREE.Mesh(sharedGeo, beamMat);
    const angle = (i / count) * Math.PI * 2;
    const rad = i === 0 ? 0 : 12 + (i % 3) * 8;
    shaft.position.set(Math.cos(angle) * rad, 17, Math.sin(angle) * rad);
    shaft.rotation.z = 0.16;
    shaft.rotation.x = 0.08;
    beams.add(shaft);
  }
  return beams;
}

/**
 * Zero-CPU-update GPU shader particle system for falling marine snow or rising plumes.
 */
function createGpuParticleField(options: {
  count: number;
  positions: Float32Array;
  color: THREE.ColorRepresentation;
  sprite: THREE.Texture;
  pointSize: number;
  opacity: number;
  baseY: number;
  heightSpan: number;
  driftSpeedY: number;
  shaderTimeUniforms: { value: number }[];
  name: string;
}): THREE.Points {
  const { count, positions, color, sprite, pointSize, opacity, baseY, heightSpan, driftSpeedY, shaderTimeUniforms, name } =
    options;

  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    phases[i] = Math.random() * 6.28318;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const timeUniform = { value: 0 };
  shaderTimeUniforms.push(timeUniform);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uColor: { value: new THREE.Color(color) },
      uSprite: { value: sprite },
      uBaseY: { value: baseY },
      uSpanY: { value: heightSpan },
      uSpeedY: { value: driftSpeedY },
      uSize: { value: pointSize },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      uniform float uBaseY;
      uniform float uSpanY;
      uniform float uSpeedY;
      uniform float uSize;
      varying float vFade;
      void main() {
        vec3 p = position;
        float relY = mod((p.y - uBaseY) + uTime * uSpeedY, uSpanY);
        p.y = uBaseY + relY;
        p.x += sin(uTime * 0.45 + aPhase) * 0.35;
        p.z += cos(uTime * 0.4 + aPhase) * 0.35;
        float normY = relY / max(uSpanY, 0.001);
        vFade = smoothstep(0.0, 0.12, normY) * (1.0 - smoothstep(0.85, 1.0, normY));
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (280.0 / max(1.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform sampler2D uSprite;
      uniform float uOpacity;
      varying float vFade;
      void main() {
        vec4 tex = texture2D(uSprite, gl_PointCoord);
        if (tex.a < 0.04) discard;
        gl_FragColor = vec4(uColor, tex.a * uOpacity * vFade);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const pts = new THREE.Points(geo, mat);
  pts.name = name;
  return pts;
}

function createMarineSnowParticles(
  zone: OceanZone,
  textures: ProceduralTextureSet,
  quality: QualityPreset,
  shaderTimeUniforms: { value: number }[],
): THREE.Points {
  const baseCount = quality === 'low' ? 280 : quality === 'balanced' ? 560 : 920;
  const count = Math.round(baseCount * zone.water.particleDensity);
  const positions = new Float32Array(count * 3);
  const span = zone.boundsRadius * 1.9;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * span;
    positions[i * 3 + 1] = 0.5 + Math.random() * 26;
    positions[i * 3 + 2] = (Math.random() - 0.5) * span;
  }

  return createGpuParticleField({
    count,
    positions,
    color: zone.water.particleColor,
    sprite: textures.particleSoftSprite,
    pointSize: zone.id === 'deep-sea' ? 0.24 : 0.17,
    opacity: zone.id === 'deep-sea' ? 0.65 : 0.48,
    baseY: 0.4,
    heightSpan: 26,
    driftSpeedY: -0.24,
    shaderTimeUniforms,
    name: 'marine_snow_particles',
  });
}

function buildCoralReefProps(
  root: THREE.Group,
  textures: ProceduralTextureSet,
  quality: QualityPreset,
): void {
  // Instanced Staghorn Coral Clusters
  const stagGeo = new THREE.CylinderGeometry(0.05, 0.14, 1.35, 7);
  const stagMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
  });
  const count = quality === 'low' ? 60 : quality === 'balanced' ? 105 : 130;
  const stagInstances = new THREE.InstancedMesh(stagGeo, stagMat, count);
  const dummy = new THREE.Object3D();
  const palette = [0xd98a6c, 0xc9a86b, 0x9c82a8, 0x76a89a, 0xd4a373];
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const rad = 4 + Math.sqrt(i / count) * 34;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = groundHeightAt('coral-reef', x, z);

    dummy.position.set(x, y + 0.45, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.7, Math.random() * Math.PI, (Math.random() - 0.5) * 0.7);
    dummy.scale.setScalar(0.7 + Math.random() * 0.9);
    dummy.updateMatrix();
    stagInstances.setMatrixAt(i, dummy.matrix);

    color.setHex(palette[i % palette.length]);
    stagInstances.setColorAt(i, color);
  }
  if (stagInstances.instanceColor) stagInstances.instanceColor.needsUpdate = true;
  stagInstances.computeBoundingSphere();
  root.add(stagInstances);

  // Grooved Brain Corals (grounded flush)
  const brainMat = new THREE.MeshStandardMaterial({
    map: textures.coralBrainAlbedo,
    roughness: 0.85,
  });
  const brainGeo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const brainCoords: [number, number, number][] = [
    [-4, -2, 1.4],
    [5, 3, 1.15],
    [10, -6, 1.6],
    [-11, 7, 1.3],
    [2, 11, 1.25],
    [-7, -12, 1.5],
  ];
  const brainMesh = new THREE.InstancedMesh(brainGeo, brainMat, brainCoords.length);
  brainCoords.forEach(([x, z, scale], i) => {
    const y = groundHeightAt('coral-reef', x, z);
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    brainMesh.setMatrixAt(i, dummy.matrix);
  });
  brainMesh.computeBoundingSphere();
  root.add(brainMesh);

  // Symbiotic Anemone cluster near clownfish discovery (instanced)
  const anemMat = new THREE.MeshStandardMaterial({ color: 0x9f7aea, roughness: 0.65 });
  const tentGeo = new THREE.CapsuleGeometry(0.06, 0.35, 4, 7);
  const ay = groundHeightAt('coral-reef', 11, 5.5);
  const anemMesh = new THREE.InstancedMesh(tentGeo, anemMat, 18);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const r = 0.25 + (i % 3) * 0.2;
    dummy.position.set(11 + Math.cos(a) * r, ay + 0.32, 5.5 + Math.sin(a) * r);
    dummy.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    anemMesh.setMatrixAt(i, dummy.matrix);
  }
  anemMesh.computeBoundingSphere();
  root.add(anemMesh);
}

/**
 * Instanced Kelp Forest: 2 GPU draw calls total (stipes + blades) with GPU vertex sway.
 */
function buildKelpForestProps(
  root: THREE.Group,
  shaderTimeUniforms: { value: number }[],
  quality: QualityPreset,
): void {
  const swayTime = { value: 0 };
  shaderTimeUniforms.push(swayTime);

  const injectSwayShader = (mat: THREE.MeshStandardMaterial) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = swayTime;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec4 kelpBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
            float hFactor = clamp((instanceMatrix * vec4(transformed, 1.0)).y / 16.0, 0.0, 1.5);
            float ph = kelpBase.x * 0.25 + kelpBase.z * 0.25;
            transformed.x += sin(uTime * 1.15 + ph + hFactor * 1.8) * 0.32 * hFactor;
            transformed.z += cos(uTime * 0.95 + ph + hFactor * 1.5) * 0.25 * hFactor;
          #endif`,
        );
    };
  };

  const stipeMat = new THREE.MeshStandardMaterial({ color: 0x5c6632, roughness: 0.68 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x8a7d2b,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  injectSwayShader(stipeMat);
  injectSwayShader(bladeMat);

  const kelpCount = quality === 'low' ? 24 : quality === 'balanced' ? 42 : 62;
  const bladesPerKelp = quality === 'low' ? 5 : 8;

  const stipeGeo = new THREE.CylinderGeometry(0.045, 0.08, 1, 6);
  stipeGeo.translate(0, 0.5, 0);
  const stipeInstances = new THREE.InstancedMesh(stipeGeo, stipeMat, kelpCount);

  const bladeGeo = new THREE.PlaneGeometry(0.45, 1.35, 1, 3);
  bladeGeo.translate(0.22, 0, 0);
  const bladeInstances = new THREE.InstancedMesh(bladeGeo, bladeMat, kelpCount * bladesPerKelp);

  const dummy = new THREE.Object3D();
  let bladeIdx = 0;

  for (let i = 0; i < kelpCount; i++) {
    const angle = i * 2.39996;
    const rad = 3.5 + Math.sqrt(i / kelpCount) * 36;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = groundHeightAt('kelp-forest', x, z);
    const height = 14 + (i % 5) * 2.4;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, height, 1);
    dummy.updateMatrix();
    stipeInstances.setMatrixAt(i, dummy.matrix);

    for (let b = 0; b < bladesPerKelp; b++) {
      const by = y + 2.2 + (b / bladesPerKelp) * (height - 2.5);
      dummy.position.set(x, by, z);
      dummy.rotation.set(0, b * 1.45 + i * 0.4, -0.35);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      bladeInstances.setMatrixAt(bladeIdx++, dummy.matrix);
    }
  }

  stipeInstances.computeBoundingSphere();
  bladeInstances.computeBoundingSphere();
  root.add(stipeInstances, bladeInstances);
}

function buildShipwreckProps(
  root: THREE.Group,
  textures: ProceduralTextureSet,
  quality: QualityPreset,
): void {
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.hullSteelAlbedo,
    roughness: 0.78,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb08d57,
    roughness: 0.35,
    metalness: 0.85,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x425461,
    roughness: 0.72,
    metalness: 0.25,
  });

  const ship = new THREE.Group();
  const baseY = groundHeightAt('shipwreck', 0, 0);
  ship.position.set(0, baseY + 1.8, 0);
  ship.rotation.z = 0.09;

  const keel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 24), hullMat);
  keel.castShadow = quality === 'high';
  keel.receiveShadow = quality === 'high';
  ship.add(keel);

  const bowGeo = new THREE.ConeGeometry(3.4, 8, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateX(Math.PI / 2);
  const bow = new THREE.Mesh(bowGeo, hullMat);
  bow.position.set(0, 0.2, 15.8);
  bow.scale.set(1, 0.55, 1);
  ship.add(bow);

  [-3.15, 3.15].forEach((bx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.6, 22), hullMat);
    wall.position.set(bx, 2.7, 0);
    ship.add(wall);
  });

  const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 5.8), cabinMat);
  wheelhouse.position.set(0, 4.4, -5.8);
  wheelhouse.castShadow = quality === 'high';
  ship.add(wheelhouse);

  const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.0, 2.6), brassMat);
  windowFrame.position.set(0, 5.1, -4.6);
  ship.add(windowFrame);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 11.5, 10), hullMat);
  mast.position.set(0, 8.2, 3.8);
  const yardarm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.2, 8), hullMat);
  yardarm.rotation.z = Math.PI / 2;
  yardarm.position.set(0, 11.4, 3.8);
  ship.add(mast, yardarm);

  const propHub = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), brassMat);
  propHub.position.set(0, -0.4, -12.4);
  ship.add(propHub);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.08), brassMat);
    blade.position.set(0, -0.4, -12.5);
    blade.rotation.z = (b / 4) * Math.PI * 2;
    ship.add(blade);
  }

  // Instanced coral encrustation clusters
  const encrustMat = new THREE.MeshStandardMaterial({ color: 0x7c8f68, roughness: 0.8 });
  const encrustGeo = new THREE.DodecahedronGeometry(0.52, 0);
  const encrustMesh = new THREE.InstancedMesh(encrustGeo, encrustMat, 14);
  const dummy = new THREE.Object3D();
  for (let c = 0; c < 14; c++) {
    dummy.position.set(((c % 5) - 2) * 1.2, 1.85, -8 + c * 1.4);
    dummy.rotation.set(c * 0.4, c * 0.7, 0);
    dummy.scale.setScalar(0.8 + (c % 3) * 0.28);
    dummy.updateMatrix();
    encrustMesh.setMatrixAt(c, dummy.matrix);
  }
  encrustMesh.computeBoundingSphere();
  ship.add(encrustMesh);

  root.add(ship);
}

function buildUnderwaterCavesProps(
  root: THREE.Group,
  textures: ProceduralTextureSet,
  quality: QualityPreset,
): void {
  const limestoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockAlbedo,
    normalMap: textures.rockNormal,
    color: 0x62707a,
    roughness: 0.92,
  });

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const rad = 22 + (i % 2) * 7;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(9 + (i % 3) * 2.5, 2.8, 10, 16, Math.PI),
      limestoneMat,
    );
    arch.position.set(Math.cos(angle) * rad, 0, Math.sin(angle) * rad);
    arch.rotation.y = angle + Math.PI / 2;
    arch.castShadow = quality === 'high';
    arch.receiveShadow = quality === 'high';
    root.add(arch);
  }

  // Instanced Stalactites hanging from karst ledges (1 draw call)
  const stalGeo = new THREE.ConeGeometry(0.42, 3.8, 7);
  stalGeo.rotateX(Math.PI);
  const stalMesh = new THREE.InstancedMesh(stalGeo, limestoneMat, 24);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 24; i++) {
    const a = i * 2.1;
    const r = 9 + (i % 5) * 3.8;
    dummy.position.set(Math.cos(a) * r, 14.5 - (i % 3) * 1.2, Math.sin(a) * r);
    dummy.rotation.set(0, a, 0);
    dummy.scale.setScalar(0.6 + (i % 4) * 0.25);
    dummy.updateMatrix();
    stalMesh.setMatrixAt(i, dummy.matrix);
  }
  stalMesh.computeBoundingSphere();
  root.add(stalMesh);
}

function buildOceanTrenchProps(
  root: THREE.Group,
  shaderTimeUniforms: { value: number }[],
  textures: ProceduralTextureSet,
): void {
  const basaltMat = new THREE.MeshStandardMaterial({
    map: textures.rockAlbedo,
    normalMap: textures.rockNormal,
    color: 0x2a3038,
    roughness: 0.95,
  });

  const ventPositions: [number, number][] = [
    [-5, -7],
    [-2.5, -10.5],
    [-7.2, -5.5],
  ];

  const chimneyGeo = new THREE.CylinderGeometry(0.45, 1.35, 4.2, 10);
  ventPositions.forEach(([vx, vz], idx) => {
    const vy = groundHeightAt('ocean-trench', vx, vz);
    const chimney = new THREE.Mesh(chimneyGeo, basaltMat);
    const scaleY = (4.4 - idx * 0.6) / 4.2;
    chimney.scale.set(1, scaleY, 1);
    chimney.position.set(vx, vy + 1.9, vz);
    root.add(chimney);

    const orificeLight = new THREE.PointLight(0xd96b27, 2.6, 10, 2);
    orificeLight.position.set(vx, vy + 4.3 - idx * 0.6, vz);
    root.add(orificeLight);

    // GPU-animated hydrothermal plume particles
    const pCount = 80;
    const positions = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      positions[i * 3] = vx + (Math.random() - 0.5) * 0.7;
      positions[i * 3 + 1] = vy + 4.1 + Math.random() * 8;
      positions[i * 3 + 2] = vz + (Math.random() - 0.5) * 0.7;
    }
    const plume = createGpuParticleField({
      count: pCount,
      positions,
      color: 0x64748b,
      sprite: textures.particleSoftSprite,
      pointSize: 0.65,
      opacity: 0.42,
      baseY: vy + 4.1,
      heightSpan: 8,
      driftSpeedY: 1.45,
      shaderTimeUniforms,
      name: `vent_plume_${idx}`,
    });
    root.add(plume);
  });
}

function buildResearchStationProps(root: THREE.Group, quality: QualityPreset): void {
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.65,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.75,
  });
  const domeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x99e2ff,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.45,
    clearcoat: 1.0,
  });
  const interiorGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });

  const station = new THREE.Group();
  const baseY = groundHeightAt('research-station', 0, -2);
  station.position.set(0, baseY, -2);

  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 9.2, 20), hullMat);
  cylinder.rotation.z = Math.PI / 2;
  cylinder.position.y = 4.2;
  cylinder.castShadow = quality === 'high';
  station.add(cylinder);

  const legGeo = new THREE.CylinderGeometry(0.24, 0.32, 3.8, 10);
  [
    [-3.4, -1.6],
    [3.4, -1.6],
    [-3.4, 1.6],
    [3.4, 1.6],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, frameMat);
    leg.position.set(lx, 1.9, lz);
    station.add(leg);
  });

  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.15, 20, 14), domeGlassMat);
  dome.position.set(0, 4.2, 2.4);
  station.add(dome);

  const consolePanel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 0.45), interiorGlow);
  consolePanel.position.set(0, 3.9, 2.1);
  station.add(consolePanel);

  const labLight = new THREE.PointLight(0x7dd3fc, 3.5, 16, 2);
  labLight.position.set(0, 4.5, 2.5);
  station.add(labLight);

  const treeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.4 });
  const fragMat = new THREE.MeshStandardMaterial({ color: 0xd98a6c, roughness: 0.75 });
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.05, 2.8, 7);
  const barGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6);
  const fragGeo = new THREE.ConeGeometry(0.09, 0.28, 6);
  const ny = groundHeightAt('research-station', 12, 7);

  for (let t = 0; t < 3; t++) {
    const tree = new THREE.Group();
    tree.position.set(11 + t * 2.2, ny, 6 + (t % 2) * 2.2);
    const pole = new THREE.Mesh(poleGeo, treeMat);
    pole.position.y = 1.4;
    tree.add(pole);
    for (let arm = 0; arm < 3; arm++) {
      const bar = new THREE.Mesh(barGeo, treeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 1.2 + arm * 0.55;
      tree.add(bar);
      [-0.45, 0.45].forEach((fx) => {
        const frag = new THREE.Mesh(fragGeo, fragMat);
        frag.position.set(fx, 1.25 + arm * 0.55, 0);
        tree.add(frag);
      });
    }
    station.add(tree);
  }

  root.add(station);
}

export function buildZoneEnvironment(
  zone: OceanZone,
  textures: ProceduralTextureSet,
  quality: QualityPreset,
): BuiltZoneEnvironment {
  const root = new THREE.Group();
  root.name = `zone_root_${zone.id}`;

  const creatures: AnimatedCreatureHandle[] = [];
  const schools: InstancedSchoolHandle[] = [];
  const shaderTimeUniforms: { value: number }[] = [];
  const raycastTargets: THREE.Object3D[] = [];

  if (zone.id !== 'open-ocean') {
    const terrain = createSeabedTerrain(zone, textures, quality, shaderTimeUniforms);
    root.add(terrain);
  } else {
    const surfGeo = new THREE.PlaneGeometry(180, 180, 10, 10);
    surfGeo.rotateX(Math.PI / 2);
    const surfMat = new THREE.MeshBasicMaterial({
      color: zone.water.surfaceTint,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const surf = new THREE.Mesh(surfGeo, surfMat);
    surf.position.y = 30;
    root.add(surf);
  }

  root.add(createVolumetricSunbeams(zone, quality));
  root.add(createMarineSnowParticles(zone, textures, quality, shaderTimeUniforms));

  switch (zone.id) {
    case 'coral-reef':
      buildCoralReefProps(root, textures, quality);
      break;
    case 'kelp-forest':
      buildKelpForestProps(root, shaderTimeUniforms, quality);
      break;
    case 'shipwreck':
      buildShipwreckProps(root, textures, quality);
      break;
    case 'underwater-caves':
      buildUnderwaterCavesProps(root, textures, quality);
      break;
    case 'ocean-trench':
      buildOceanTrenchProps(root, shaderTimeUniforms, textures);
      break;
    case 'research-station':
      buildResearchStationProps(root, quality);
      break;
    default:
      break;
  }

  const schoolCount = quality === 'low' ? 38 : quality === 'balanced' ? 75 : 135;
  if (zone.id === 'coral-reef' || zone.id === 'research-station') {
    const s1 = buildFishSchool(schoolCount, 0x38bdf8, 0xfacc15, new THREE.Vector3(0, 6.5, -2), 14, 0.65);
    schools.push(s1);
    root.add(s1.mesh);
  } else if (zone.id === 'kelp-forest') {
    const s1 = buildFishSchool(Math.round(schoolCount * 0.7), 0x94a3b8, 0xd97706, new THREE.Vector3(3, 7, 2), 12, 0.55);
    schools.push(s1);
    root.add(s1.mesh);
  } else if (zone.id === 'open-ocean') {
    const baitball = buildFishSchool(schoolCount * 2, 0xcbd5e1, 0x64748b, new THREE.Vector3(8, 10, -4), 9, 1.15);
    schools.push(baitball);
    root.add(baitball.mesh);
  } else if (zone.id === 'shipwreck') {
    const s1 = buildFishSchool(Math.round(schoolCount * 0.75), 0xe2e8f0, 0xf59e0b, new THREE.Vector3(0, 7.5, 2), 11, 0.6);
    schools.push(s1);
    root.add(s1.mesh);
  }

  const zoneDiscoveries = DISCOVERIES_DATA.filter((d) => d.zoneId === zone.id);
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'discovery_beacons';

  const ringGeo = new THREE.TorusGeometry(0.45, 0.025, 8, 22);
  ringGeo.rotateX(Math.PI / 2);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
  });
  const sharedProxyGeo = new THREE.SphereGeometry(1.5, 8, 8);
  const sharedProxyMat = new THREE.MeshBasicMaterial({ visible: false });

  zoneDiscoveries.forEach((disc, idx) => {
    const [dx, dy, dz] = disc.position;
    const groundedY =
      zone.id === 'open-ocean' ? dy : Math.max(groundHeightAt(zone.id, dx, dz) + 0.75, dy);

    if (disc.speciesId && SPECIES_MAP[disc.speciesId]) {
      const sp = SPECIES_MAP[disc.speciesId];
      const radius =
        sp.archetype === 'humpback-whale'
          ? 16
          : sp.archetype === 'giant-isopod'
            ? 2.2
            : sp.archetype === 'anglerfish'
              ? 2.5
              : 5.5;
      const speed =
        sp.archetype === 'humpback-whale'
          ? 0.25
          : sp.archetype === 'sea-turtle'
            ? 0.42
            : sp.archetype === 'jellyfish'
              ? 0.35
              : 0.65;

      const handle = buildSpeciesCreature(sp, {
        swimCenter: new THREE.Vector3(dx, groundedY, dz),
        swimRadius: radius,
        swimSpeed: speed,
        phaseOffset: idx * 1.4,
        discoveryId: disc.id,
      });
      creatures.push(handle);
      raycastTargets.push(handle.raycastProxy);
      root.add(handle.group);
    } else {
      const marker = new THREE.Group();
      marker.position.set(dx, groundedY, dz);
      const proxy = new THREE.Mesh(sharedProxyGeo, sharedProxyMat);
      proxy.layers.enable(1);
      proxy.userData.discoveryId = disc.id;
      proxy.userData.discoveryTitle = disc.title;
      marker.add(proxy);
      raycastTargets.push(proxy);

      const beaconRing = new THREE.Mesh(ringGeo, beaconMat);
      beaconRing.userData.discoveryId = disc.id;
      beaconGroup.add(beaconRing);
      beaconRing.position.set(dx, groundedY - 0.35, dz);

      root.add(marker);
    }
  });

  if (zone.id === 'coral-reef') {
    ['sp-emperor-angelfish', 'sp-threadfin-butterflyfish'].forEach((sid, idx) => {
      const sp = SPECIES_MAP[sid];
      if (sp) {
        const handle = buildSpeciesCreature(sp, {
          swimCenter: new THREE.Vector3(idx === 0 ? -6 : 6, 4.8, idx === 0 ? 7 : -7),
          swimRadius: 6,
          swimSpeed: 0.72,
          phaseOffset: idx * 2.1,
        });
        creatures.push(handle);
        root.add(handle.group);
      }
    });
  }

  root.add(beaconGroup);

  return {
    root,
    creatures,
    schools,
    shaderTimeUniforms,
    raycastTargets,
    beaconGroup,
  };
}
