import * as THREE from 'three';

export interface ProceduralTextureSet {
  sandAlbedo: THREE.CanvasTexture;
  sandNormal: THREE.CanvasTexture;
  rockAlbedo: THREE.CanvasTexture;
  rockNormal: THREE.CanvasTexture;
  hullSteelAlbedo: THREE.CanvasTexture;
  coralBrainAlbedo: THREE.CanvasTexture;
  particleSoftSprite: THREE.CanvasTexture;
  causticPattern: THREE.CanvasTexture;
  sharedSet: Set<THREE.Texture>;
  dispose: () => void;
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function makeNormalFromHeightBuffer(heights: Float32Array, size: number, strength = 2.0): THREE.CanvasTexture {
  const [outCanvas, outCtx] = createCanvas(size);
  const outImg = outCtx.createImageData(size, size);
  const out = outImg.data;
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1) & mask;
    const yp = (y + 1) & mask;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const idx = (y * size + x) * 4;
      out[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function createProceduralTextureSet(maxAnisotropy: number): ProceduralTextureSet {
  const anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  const TEX_SIZE = 128; // Fast generation, crisp tiled detail with anisotropy
  const tauOverSize = (Math.PI * 2) / TEX_SIZE;

  // 1. Seabed Sand Ripples
  const [sandCanvas, sandCtx] = createCanvas(TEX_SIZE);
  const sandImg = sandCtx.createImageData(TEX_SIZE, TEX_SIZE);
  const sandHeights = new Float32Array(TEX_SIZE * TEX_SIZE);

  for (let y = 0; y < TEX_SIZE; y++) {
    const v = y * tauOverSize;
    for (let x = 0; x < TEX_SIZE; x++) {
      const u = x * tauOverSize;
      const ripple =
        Math.sin(v * 6 + Math.sin(u * 2) * 0.9) * 0.5 +
        Math.sin(v * 12 + u * 3) * 0.18;
      const h = Math.max(0, Math.min(1, 0.5 + ripple * 0.35));
      sandHeights[y * TEX_SIZE + x] = h;
      const idx = (y * TEX_SIZE + x) * 4;
      sandImg.data[idx] = Math.round(182 + h * 36);
      sandImg.data[idx + 1] = Math.round(176 + h * 32);
      sandImg.data[idx + 2] = Math.round(152 + h * 26);
      sandImg.data[idx + 3] = 255;
    }
  }
  sandCtx.putImageData(sandImg, 0, 0);

  const sandAlbedo = new THREE.CanvasTexture(sandCanvas);
  sandAlbedo.wrapS = THREE.RepeatWrapping;
  sandAlbedo.wrapT = THREE.RepeatWrapping;
  sandAlbedo.repeat.set(14, 14);
  sandAlbedo.colorSpace = THREE.SRGBColorSpace;
  sandAlbedo.anisotropy = anisotropy;

  const sandNormal = makeNormalFromHeightBuffer(sandHeights, TEX_SIZE, 1.8);
  sandNormal.repeat.set(14, 14);
  sandNormal.anisotropy = anisotropy;

  // 2. Rock & Limestone Albedo + Normal
  const [rockCanvas, rockCtx] = createCanvas(TEX_SIZE);
  const rockImg = rockCtx.createImageData(TEX_SIZE, TEX_SIZE);
  const rockHeights = new Float32Array(TEX_SIZE * TEX_SIZE);

  for (let y = 0; y < TEX_SIZE; y++) {
    const v = y * tauOverSize;
    for (let x = 0; x < TEX_SIZE; x++) {
      const u = x * tauOverSize;
      const strata =
        Math.sin(v * 4 + Math.cos(u * 2) * 1.4) * 0.3 +
        Math.cos(u * 5 - v * 3) * 0.25 +
        Math.sin(u * 11 + v * 9) * 0.14;
      const h = Math.max(0, Math.min(1, 0.5 + strata * 0.48));
      rockHeights[y * TEX_SIZE + x] = h;
      const idx = (y * TEX_SIZE + x) * 4;
      rockImg.data[idx] = Math.round(78 + h * 48);
      rockImg.data[idx + 1] = Math.round(86 + h * 46);
      rockImg.data[idx + 2] = Math.round(92 + h * 42);
      rockImg.data[idx + 3] = 255;
    }
  }
  rockCtx.putImageData(rockImg, 0, 0);

  const rockAlbedo = new THREE.CanvasTexture(rockCanvas);
  rockAlbedo.wrapS = THREE.RepeatWrapping;
  rockAlbedo.wrapT = THREE.RepeatWrapping;
  rockAlbedo.repeat.set(4, 4);
  rockAlbedo.colorSpace = THREE.SRGBColorSpace;
  rockAlbedo.anisotropy = anisotropy;

  const rockNormal = makeNormalFromHeightBuffer(rockHeights, TEX_SIZE, 2.4);
  rockNormal.repeat.set(4, 4);
  rockNormal.anisotropy = anisotropy;

  // 3. Corroded Marine Hull Steel Texture
  const [hullCanvas, hullCtx] = createCanvas(128);
  hullCtx.fillStyle = '#33414d';
  hullCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    const px = ((i * 53) % 128);
    const py = ((i * 89) % 128);
    const r = 2 + (i % 7);
    hullCtx.fillStyle =
      i % 3 === 0
        ? 'rgba(110, 62, 42, 0.28)'
        : i % 3 === 1
          ? 'rgba(42, 74, 68, 0.25)'
          : 'rgba(30, 40, 48, 0.22)';
    hullCtx.beginPath();
    hullCtx.arc(px, py, r, 0, Math.PI * 2);
    hullCtx.fill();
  }
  hullCtx.strokeStyle = 'rgba(15, 23, 30, 0.45)';
  hullCtx.lineWidth = 1.5;
  for (let y = 16; y < 128; y += 32) {
    hullCtx.beginPath();
    hullCtx.moveTo(0, y);
    hullCtx.lineTo(128, y);
    hullCtx.stroke();
  }
  const hullSteelAlbedo = new THREE.CanvasTexture(hullCanvas);
  hullSteelAlbedo.wrapS = THREE.RepeatWrapping;
  hullSteelAlbedo.wrapT = THREE.RepeatWrapping;
  hullSteelAlbedo.repeat.set(3, 2);
  hullSteelAlbedo.colorSpace = THREE.SRGBColorSpace;
  hullSteelAlbedo.anisotropy = anisotropy;

  // 4. Brain Coral Grooves
  const [coralCanvas, coralCtx] = createCanvas(128);
  coralCtx.fillStyle = '#a8925a';
  coralCtx.fillRect(0, 0, 128, 128);
  coralCtx.strokeStyle = '#5c4b28';
  coralCtx.lineWidth = 3;
  coralCtx.lineCap = 'round';
  for (let row = 0; row < 12; row++) {
    coralCtx.beginPath();
    for (let x = 0; x <= 128; x += 8) {
      const y = row * 11 + Math.sin(x * 0.16 + row * 1.3) * 3.5;
      if (x === 0) coralCtx.moveTo(x, y);
      else coralCtx.lineTo(x, y);
    }
    coralCtx.stroke();
  }
  const coralBrainAlbedo = new THREE.CanvasTexture(coralCanvas);
  coralBrainAlbedo.wrapS = THREE.RepeatWrapping;
  coralBrainAlbedo.wrapT = THREE.RepeatWrapping;
  coralBrainAlbedo.colorSpace = THREE.SRGBColorSpace;
  coralBrainAlbedo.anisotropy = anisotropy;

  // 5. Soft Particle Sprite
  const [spriteCanvas, spriteCtx] = createCanvas(48);
  const grad = spriteCtx.createRadialGradient(24, 24, 0, 24, 24, 22);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.35, 'rgba(235, 248, 255, 0.55)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  spriteCtx.fillStyle = grad;
  spriteCtx.fillRect(0, 0, 48, 48);
  const particleSoftSprite = new THREE.CanvasTexture(spriteCanvas);
  particleSoftSprite.colorSpace = THREE.SRGBColorSpace;

  // 6. Caustic Wave Pattern
  const [causticCanvas, causticCtx] = createCanvas(TEX_SIZE);
  const cImg = causticCtx.createImageData(TEX_SIZE, TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y++) {
    const v = y * tauOverSize;
    for (let x = 0; x < TEX_SIZE; x++) {
      const u = x * tauOverSize;
      const w1 = Math.sin(u * 3 + Math.cos(v * 2) * 1.5);
      const w2 = Math.cos(v * 3 - Math.sin(u * 3) * 1.3);
      const val = Math.max(0, 1 - Math.abs(w1 + w2) * 0.65);
      const c = Math.min(255, Math.round(val * val * val * 255));
      const idx = (y * TEX_SIZE + x) * 4;
      cImg.data[idx] = c;
      cImg.data[idx + 1] = Math.round(c * 0.98);
      cImg.data[idx + 2] = Math.round(c * 0.92);
      cImg.data[idx + 3] = 255;
    }
  }
  causticCtx.putImageData(cImg, 0, 0);
  const causticPattern = new THREE.CanvasTexture(causticCanvas);
  causticPattern.wrapS = THREE.RepeatWrapping;
  causticPattern.wrapT = THREE.RepeatWrapping;
  causticPattern.colorSpace = THREE.SRGBColorSpace;

  const sharedSet = new Set<THREE.Texture>([
    sandAlbedo,
    sandNormal,
    rockAlbedo,
    rockNormal,
    hullSteelAlbedo,
    coralBrainAlbedo,
    particleSoftSprite,
    causticPattern,
  ]);

  return {
    sandAlbedo,
    sandNormal,
    rockAlbedo,
    rockNormal,
    hullSteelAlbedo,
    coralBrainAlbedo,
    particleSoftSprite,
    causticPattern,
    sharedSet,
    dispose: () => {
      sharedSet.forEach((tex) => tex.dispose());
    },
  };
}
