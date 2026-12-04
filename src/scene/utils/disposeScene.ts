import * as THREE from 'three';

/**
 * Recursively disposes geometries, materials, and textures attached to an Object3D
 * when unloading an exploration zone during progressive environment loading.
 */
export function disposeObject3D(root: THREE.Object3D, sharedTextures?: Set<THREE.Texture>): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints || (obj as THREE.Line).isLine) {
      const renderable = obj as THREE.Mesh | THREE.Points | THREE.Line;
      if (renderable.geometry) {
        renderable.geometry.dispose();
      }
      const mat = renderable.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => disposeMaterial(m, sharedTextures));
      } else if (mat) {
        disposeMaterial(mat, sharedTextures);
      }
    }
  });
}

function disposeMaterial(material: THREE.Material, sharedTextures?: Set<THREE.Texture>): void {
  const matRecord = material as unknown as Record<string, unknown>;
  for (const value of Object.values(matRecord)) {
    if (value instanceof THREE.Texture) {
      if (!sharedTextures || !sharedTextures.has(value)) {
        value.dispose();
      }
    }
  }
  material.dispose();
}
