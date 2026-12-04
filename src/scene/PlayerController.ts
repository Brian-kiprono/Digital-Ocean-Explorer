import * as THREE from 'three';
import { oceanAudioEngine } from '../services/audio/oceanAudioEngine';
import type { CameraMode, OceanZone } from '../types/ocean';
import { groundHeightAt } from './builders/environmentBuilders';

// Module-scope zero-GC scratch vectors
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

export class PlayerController {
  readonly position = new THREE.Vector3(0, 7.5, 22);
  readonly velocity = new THREE.Vector3();
  yaw = 0;
  pitch = -0.1;

  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchVertical = 0;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragMovedPixels = 0;

  private currentZone: OceanZone;
  private sensitivity = 1.0;
  private invertY = false;
  private cameraMode: CameraMode = 'diver-fp';
  private swimThrottle = 1.0;

  constructor(initialZone: OceanZone) {
    this.currentZone = initialZone;
    this.resetToZone(initialZone);
  }

  setZone(zone: OceanZone): void {
    this.currentZone = zone;
    this.resetToZone(zone);
  }

  resetToZone(zone: OceanZone): void {
    this.currentZone = zone;
    this.position.set(...zone.spawnPosition);
    this.velocity.set(0, 0, 0);

    const dx = zone.spawnLookAt[0] - zone.spawnPosition[0];
    const dy = zone.spawnLookAt[1] - zone.spawnPosition[1];
    const dz = zone.spawnLookAt[2] - zone.spawnPosition[2];
    const horiz = Math.sqrt(dx * dx + dz * dz) || 1;
    this.yaw = Math.atan2(-dx, -dz);
    this.pitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.15, 1.15);
  }

  updateConfig(sensitivity: number, invertY: boolean, cameraMode: CameraMode): void {
    this.sensitivity = sensitivity;
    this.invertY = invertY;
    this.cameraMode = cameraMode;
  }

  onKeyDown(code: string): void {
    this.keys.add(code);
  }

  onKeyUp(code: string): void {
    this.keys.delete(code);
  }

  clearKeys(): void {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchVertical = 0;
  }

  setTouchMove(x: number, y: number): void {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  setTouchVertical(val: number): void {
    this.touchVertical = THREE.MathUtils.clamp(val, -1, 1);
  }

  onWheel(deltaY: number): void {
    const step = deltaY > 0 ? -0.1 : 0.1;
    this.swimThrottle = THREE.MathUtils.clamp(this.swimThrottle + step, 0.65, 1.85);
  }

  onPointerDown(clientX: number, clientY: number): void {
    this.isDraggingLook = true;
    this.lastPointerX = clientX;
    this.lastPointerY = clientY;
    this.dragMovedPixels = 0;
  }

  onLockedMouseMove(movementX: number, movementY: number): void {
    const factor = 0.0024 * this.sensitivity;
    this.yaw -= movementX * factor;
    const ySign = this.invertY ? -1 : 1;
    this.pitch = THREE.MathUtils.clamp(this.pitch - movementY * factor * ySign, -1.25, 1.25);
  }

  onPointerMove(clientX: number, clientY: number): void {
    if (!this.isDraggingLook) return;
    const dx = clientX - this.lastPointerX;
    const dy = clientY - this.lastPointerY;
    this.lastPointerX = clientX;
    this.lastPointerY = clientY;
    this.dragMovedPixels += Math.abs(dx) + Math.abs(dy);

    const factor = 0.0032 * this.sensitivity;
    this.yaw -= dx * factor;
    const ySign = this.invertY ? -1 : 1;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * factor * ySign, -1.25, 1.25);
  }

  onPointerUp(): boolean {
    const wasClick = this.isDraggingLook && this.dragMovedPixels < 8;
    this.isDraggingLook = false;
    return wasClick;
  }

  getBearingTo(targetPos: [number, number, number]): { distanceMeters: number; directionLabel: string } {
    const dx = targetPos[0] - this.position.x;
    const dy = targetPos[1] - this.position.y;
    const dz = targetPos[2] - this.position.z;
    const distanceMeters = Math.round(Math.hypot(dx, dy, dz));

    // Forward horizontal vector based on yaw (camera looks toward -Z when yaw=0)
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const horizLen = Math.hypot(dx, dz) || 1;
    const tx = dx / horizLen;
    const tz = dz / horizLen;

    const dot = fx * tx + fz * tz;
    const crossY = fx * tz - fz * tx;

    let directionLabel = 'Ahead';
    if (dot > 0.78) {
      directionLabel = 'Ahead';
    } else if (dot < -0.65) {
      directionLabel = 'Behind';
    } else if (crossY > 0) {
      directionLabel = dot > 0.15 ? 'Ahead Right' : 'Right';
    } else {
      directionLabel = dot > 0.15 ? 'Ahead Left' : 'Left';
    }

    return { distanceMeters, directionLabel };
  }

  update(
    delta: number,
    camera: THREE.PerspectiveCamera,
    submersibleGroup: THREE.Group,
    diveSpotLight: THREE.SpotLight,
    diveLightTarget: THREE.Object3D,
    inputEnabled: boolean,
  ): void {
    const dt = Math.min(delta, 0.05);

    let forwardInput = 0;
    let strafeInput = 0;
    let verticalInput = 0;

    if (inputEnabled) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafeInput += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafeInput -= 1;
      if (this.keys.has('Space')) verticalInput += 1;
      if (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyC')) {
        verticalInput -= 1;
      }

      forwardInput = THREE.MathUtils.clamp(forwardInput + this.touchMoveY, -1, 1);
      strafeInput = THREE.MathUtils.clamp(strafeInput + this.touchMoveX, -1, 1);
      verticalInput = THREE.MathUtils.clamp(verticalInput + this.touchVertical, -1, 1);
    }

    _euler.set(this.pitch, this.yaw, 0, 'YXZ');
    _forward.set(0, 0, -1).applyEuler(_euler).normalize();
    _right.set(1, 0, 0).applyEuler(_euler).normalize();

    const baseSpeed = this.cameraMode === 'sub-3p' ? 12.0 : 9.0;
    const swimSpeed = baseSpeed * this.swimThrottle;
    _desiredVel
      .set(0, 0, 0)
      .addScaledVector(_forward, forwardInput * swimSpeed)
      .addScaledVector(_right, strafeInput * swimSpeed);
    _desiredVel.y += verticalInput * (swimSpeed * 0.72);

    // Smooth underwater inertia & drag damping
    const accelLambda = _desiredVel.lengthSq() > 0.01 ? 5.6 : 3.6;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _desiredVel.x, accelLambda, dt);
    this.velocity.y = THREE.MathUtils.damp(this.velocity.y, _desiredVel.y, accelLambda, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _desiredVel.z, accelLambda, dt);

    if (verticalInput > 0.2 || this.velocity.lengthSq() > 14) {
      oceanAudioEngine.playBubbleBurst();
    }

    this.position.addScaledVector(this.velocity, dt);

    // Seabed collision clearance + ceiling clamp
    const seabedY = groundHeightAt(this.currentZone.id, this.position.x, this.position.z);
    const minAllowedY = Math.max(this.currentZone.minY, seabedY + 1.45);
    if (this.position.y < minAllowedY) {
      this.position.y = minAllowedY;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }
    if (this.position.y > this.currentZone.maxY) {
      this.position.y = this.currentZone.maxY;
      if (this.velocity.y > 0) this.velocity.y = 0;
    }

    // Soft radial exploration boundary so the explorer never gets stuck or enters void
    const horizDist = Math.hypot(this.position.x, this.position.z);
    if (horizDist > this.currentZone.boundsRadius) {
      const pull = this.currentZone.boundsRadius / horizDist;
      this.position.x *= pull;
      this.position.z *= pull;
    }

    // Update Submersible mesh & Camera transform
    if (this.cameraMode === 'sub-3p') {
      submersibleGroup.visible = true;
      submersibleGroup.position.copy(this.position);
      submersibleGroup.rotation.set(this.pitch * 0.45, this.yaw + Math.PI, 0, 'YXZ');

      _camTargetPos.copy(this.position).addScaledVector(_forward, -5.8);
      _camTargetPos.y += 1.65;

      const camGround = groundHeightAt(this.currentZone.id, _camTargetPos.x, _camTargetPos.z) + 0.9;
      if (_camTargetPos.y < camGround) _camTargetPos.y = camGround;

      camera.position.lerp(_camTargetPos, 1 - Math.exp(-10 * dt));
      _lookTarget.copy(this.position).addScaledVector(_forward, 6);
      camera.lookAt(_lookTarget);
    } else {
      submersibleGroup.visible = false;
      camera.position.copy(this.position);
      camera.quaternion.setFromEuler(_euler);
    }

    // Position dive spotlight along view direction
    diveSpotLight.position.copy(this.position);
    diveLightTarget.position.copy(this.position).addScaledVector(_forward, 12);
    diveLightTarget.updateMatrixWorld();
  }

  getSimulatedDepthMeters(): number {
    const span = this.currentZone.maxDepthMeters - this.currentZone.minDepthMeters;
    const t = 1 - THREE.MathUtils.clamp(
      (this.position.y - this.currentZone.minY) / Math.max(1, this.currentZone.maxY - this.currentZone.minY),
      0,
      1,
    );
    return this.currentZone.minDepthMeters + t * span;
  }
}
