import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface AssetLoadResult {
  object: THREE.Object3D;
  sourceType: 'glb-model' | 'procedural-anatomical';
}

const loader = new GLTFLoader();

/**
 * Attempts to load an optional GLB/glTF model when an explicit URL is configured,
 * otherwise invokes the high-detail procedural fallback immediately with zero 404 network errors.
 */
export async function loadModelWithFallback(
  optionalGlbUrl: string | undefined,
  buildProceduralFallback: () => THREE.Object3D,
): Promise<AssetLoadResult> {
  if (!optionalGlbUrl) {
    return {
      object: buildProceduralFallback(),
      sourceType: 'procedural-anatomical',
    };
  }

  try {
    const gltf = await loader.loadAsync(optionalGlbUrl);
    return {
      object: gltf.scene,
      sourceType: 'glb-model',
    };
  } catch {
    return {
      object: buildProceduralFallback(),
      sourceType: 'procedural-anatomical',
    };
  }
}
