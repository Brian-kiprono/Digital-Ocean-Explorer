import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DISCOVERY_MAP } from '../data/discoveries/discoveriesData';
import { ZONE_MAP } from '../data/environments/zones';
import type { OceanZone, QualityPreset, UserSettings, ZoneId } from '../types/ocean';
import {
  buildZoneEnvironment,
  type BuiltZoneEnvironment,
} from './builders/environmentBuilders';
import {
  animateFishSchool,
  animateMarineCreature,
  buildResearchSubmersible,
} from './builders/marineLifeBuilder';
import { PlayerController } from './PlayerController';
import { createProceduralTextureSet, type ProceduralTextureSet } from './textures/proceduralTextures';
import { disposeObject3D } from './utils/disposeScene';

export interface GuidanceTelemetry {
  distanceMeters: number;
  directionLabel: string;
}

export interface EngineCallbacks {
  onTelemetry: (
    depthMeters: number,
    pos: [number, number, number],
    guidance: GuidanceTelemetry | null,
  ) => void;
  onTargetChange: (
    target: { discoveryId: string; title: string; speciesId?: string; distanceMeters: number } | null,
  ) => void;
  onSelectDiscovery: (discoveryId: string) => void;
  onZoneLoadingChange: (loading: boolean, progress: number) => void;
  onPointerLockChange: (locked: boolean) => void;
  onContextLost: (message: string) => void;
  onContextRestored: () => void;
}

// Reusable scratchpads
const _centerNdc = new THREE.Vector2(0, 0);
const _pointerNdc = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class OceanEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private diveSpotLight: THREE.SpotLight;
  private diveLightTarget: THREE.Object3D;
  private submersibleGroup: THREE.Group;

  private activeZone: OceanZone;
  private activeEnv: BuiltZoneEnvironment | null = null;
  private player: PlayerController;
  private raycaster: THREE.Raycaster;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private inputEnabled = true;
  private quality: QualityPreset = 'balanced';
  private reducedMotion = false;
  private guidedMarkersEnabled = true;
  private guidanceTargetPos: [number, number, number] | null = null;
  private lastTelemetryTime = 0;
  private lastRaycastTime = 0;
  private activeTargetId: string | null = null;

  // Rolling frame-time budget monitor for automatic lag prevention
  private slowFrameAccumulator = 0;
  private frameSampleCount = 0;
  private adaptiveDownscaled = false;

  constructor(
    container: HTMLElement,
    initialZoneId: ZoneId,
    initialSettings: UserSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.quality = initialSettings.quality;
    this.reducedMotion = initialSettings.reducedMotion;
    this.guidedMarkersEnabled = initialSettings.guidedMarkersEnabled;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(width, height);
    this.applyQualityPixelRatio();

    const enableShadows = !this.isSoftwareGl && this.quality === 'high';
    this.renderer.shadowMap.enabled = enableShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(65, width / height, 0.2, 220);

    // Mandatory studio environment reflection via RoomEnvironment (zero external HDR 404s)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createProceduralTextureSet(this.renderer.capabilities.getMaxAnisotropy());

    // Lighting rig: Key sunlight + cool/deep hemisphere fill + submersible dive lamp
    this.keyLight = new THREE.DirectionalLight(0xfff5dc, 2.2);
    this.keyLight.position.set(18, 42, 16);
    this.keyLight.castShadow = enableShadows;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 95;
    const d = 32;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.hemiLight = new THREE.HemisphereLight(0x7ad7f0, 0x1b4958, 0.9);
    this.scene.add(this.hemiLight);

    this.diveSpotLight = new THREE.SpotLight(0xdff4ff, 0, 44, Math.PI / 4.8, 0.55, 1.3);
    this.diveLightTarget = new THREE.Object3D();
    this.diveSpotLight.target = this.diveLightTarget;
    this.scene.add(this.diveSpotLight, this.diveLightTarget);

    this.submersibleGroup = buildResearchSubmersible();
    this.submersibleGroup.visible = false;
    this.scene.add(this.submersibleGroup);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);
    this.raycaster.far = 36;

    this.activeZone = ZONE_MAP[initialZoneId] ?? ZONE_MAP['coral-reef'];
    this.player = new PlayerController(this.activeZone);
    this.applySettings(initialSettings);

    this.loadZone(this.activeZone.id);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private applyQualityPixelRatio(): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const baseMaxPr = this.quality === 'high' ? 1.75 : this.quality === 'balanced' ? 1.4 : 1;
    const maxPr = this.adaptiveDownscaled ? Math.min(baseMaxPr, 1.15) : baseMaxPr;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
  }

  applySettings(settings: UserSettings): void {
    const qualityChanged = settings.quality !== this.quality;
    this.quality = settings.quality;
    this.reducedMotion = settings.reducedMotion;
    this.guidedMarkersEnabled = settings.guidedMarkersEnabled;

    if (qualityChanged) {
      this.adaptiveDownscaled = false;
    }

    this.applyQualityPixelRatio();
    const enableShadows = !this.isSoftwareGl && this.quality === 'high' && !this.adaptiveDownscaled;
    this.renderer.shadowMap.enabled = enableShadows;
    this.keyLight.castShadow = enableShadows;

    this.player.updateConfig(settings.mouseSensitivity, settings.invertY, settings.cameraMode);
    const lightOn = settings.diveLightEnabled || this.activeZone.requiresDiveLight;
    this.diveSpotLight.intensity = lightOn ? 42 : 0;

    if (this.activeEnv) {
      this.activeEnv.beaconGroup.visible = this.guidedMarkersEnabled;
    }

    if (qualityChanged) {
      this.loadZone(this.activeZone.id);
    }
  }

  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) {
      this.player.clearKeys();
      if (document.pointerLockElement === this.renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // Ignore pointer lock exit failure inside restricted contexts
        }
      }
    }
  }

  setGuidanceTarget(pos: [number, number, number] | null): void {
    this.guidanceTargetPos = pos;
  }

  togglePointerLock(): void {
    const dom = this.renderer.domElement;
    try {
      if (document.pointerLockElement === dom) {
        document.exitPointerLock?.();
      } else {
        const res = dom.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Pointer lock may be blocked in sandboxed iframes; drag-look remains active
          });
        }
      }
    } catch {
      // Fallback safely to drag-look
    }
  }

  resetPlayerAnchor(): void {
    this.player.resetToZone(this.activeZone);
  }

  setTouchMove(x: number, y: number): void {
    this.player.setTouchMove(x, y);
  }

  setTouchVertical(val: number): void {
    this.player.setTouchVertical(val);
  }

  triggerActiveTarget(): void {
    if (this.activeTargetId) {
      this.callbacks.onSelectDiscovery(this.activeTargetId);
    }
  }

  loadZone(zoneId: ZoneId): void {
    const zone = ZONE_MAP[zoneId];
    if (!zone) return;
    this.callbacks.onZoneLoadingChange(true, 25);

    if (this.activeEnv) {
      this.scene.remove(this.activeEnv.root);
      disposeObject3D(this.activeEnv.root, this.textures.sharedSet);
      this.activeEnv = null;
    }

    this.activeZone = zone;
    this.scene.background = new THREE.Color(zone.water.backgroundColor);
    this.scene.fog = new THREE.FogExp2(zone.water.fogColor, zone.water.fogDensity);

    this.keyLight.color.set(zone.water.sunColor);
    this.keyLight.intensity = zone.water.sunIntensity;
    this.hemiLight.color.set(zone.water.ambientSkyColor);
    this.hemiLight.groundColor.set(zone.water.ambientGroundColor);
    this.hemiLight.intensity = zone.id === 'deep-sea' || zone.id === 'ocean-trench' ? 0.45 : 0.95;

    this.callbacks.onZoneLoadingChange(true, 65);
    const built = buildZoneEnvironment(zone, this.textures, this.quality);
    built.beaconGroup.visible = this.guidedMarkersEnabled;
    this.activeEnv = built;
    this.scene.add(built.root);

    this.player.setZone(zone);
    if (zone.requiresDiveLight) {
      this.diveSpotLight.intensity = 44;
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.callbacks.onZoneLoadingChange(false, 100);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (!this.inputEnabled) return;
    this.player.onKeyDown(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.player.onKeyUp(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!this.inputEnabled) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      if (this.activeTargetId) {
        this.callbacks.onSelectDiscovery(this.activeTargetId);
      }
      return;
    }
    this.player.onPointerDown(e.clientX, e.clientY);
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.inputEnabled) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.player.onLockedMouseMove(e.movementX, e.movementY);
    } else {
      this.player.onPointerMove(e.clientX, e.clientY);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.inputEnabled || !this.activeEnv) return;
    if (document.pointerLockElement === this.renderer.domElement) return;
    const wasClick = this.player.onPointerUp();
    if (wasClick) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      _pointerNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.raycaster.setFromCamera(_pointerNdc, this.camera);
      // Flat non-recursive raycast against only discovery proxy spheres
      const hits = this.raycaster.intersectObjects(this.activeEnv.raycastTargets, false);
      const hitWithDisc = hits.find((h) => h.object.userData.discoveryId);
      if (hitWithDisc) {
        this.callbacks.onSelectDiscovery(String(hitWithDisc.object.userData.discoveryId));
      } else if (this.activeTargetId) {
        this.callbacks.onSelectDiscovery(this.activeTargetId);
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (!this.inputEnabled) return;
    this.player.onWheel(e.deltaY);
  };

  private handlePointerLockChange = (): void => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(locked);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost('WebGL graphics context was interrupted. Attempting recovery...');
  };

  private handleContextRestored = (): void => {
    this.callbacks.onContextRestored();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private updateSceneKinematics(elapsed: number): void {
    if (!this.activeEnv) return;
    const motionScale = this.reducedMotion ? 0.25 : 1;
    const t = elapsed * motionScale;

    for (let i = 0; i < this.activeEnv.creatures.length; i++) {
      animateMarineCreature(this.activeEnv.creatures[i], t);
    }

    for (let i = 0; i < this.activeEnv.schools.length; i++) {
      animateFishSchool(this.activeEnv.schools[i], t);
    }

    // All caustics, kelp sway, marine snow, and vent plumes animate purely on GPU via uTime uniform
    for (let i = 0; i < this.activeEnv.shaderTimeUniforms.length; i++) {
      this.activeEnv.shaderTimeUniforms[i].value = t;
    }
  }

  private evaluateTargets(nowMs: number): void {
    if (nowMs - this.lastRaycastTime < 90 || !this.activeEnv) return;
    this.lastRaycastTime = nowMs;

    // 1. Flat non-recursive center-screen raycast against discovery proxy spheres (~100x faster)
    this.raycaster.setFromCamera(_centerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.activeEnv.raycastTargets, false);
    const hit = hits.find((h) => h.object.userData.discoveryId);

    if (hit) {
      const discId = String(hit.object.userData.discoveryId);
      const disc = DISCOVERY_MAP[discId];
      if (disc) {
        this.activeTargetId = discId;
        this.callbacks.onTargetChange({
          discoveryId: discId,
          title: disc.title,
          speciesId: disc.speciesId,
          distanceMeters: Math.round(hit.distance * 10) / 10,
        });
        return;
      }
    }

    // 2. Gentle proximity check (within 7.5m of any discovery in the zone)
    let closestId: string | null = null;
    let closestDist = 7.5;
    for (const c of this.activeEnv.creatures) {
      if (!c.discoveryId) continue;
      const dist = c.group.position.distanceTo(this.player.position);
      if (dist < closestDist) {
        closestDist = dist;
        closestId = c.discoveryId;
      }
    }
    if (!closestId) {
      for (const child of this.activeEnv.beaconGroup.children) {
        const discId = child.userData.discoveryId as string | undefined;
        if (!discId) continue;
        const dist = child.position.distanceTo(this.player.position);
        if (dist < closestDist) {
          closestDist = dist;
          closestId = discId;
        }
      }
    }

    if (closestId && DISCOVERY_MAP[closestId]) {
      this.activeTargetId = closestId;
      const disc = DISCOVERY_MAP[closestId];
      this.callbacks.onTargetChange({
        discoveryId: closestId,
        title: disc.title,
        speciesId: disc.speciesId,
        distanceMeters: Math.round(closestDist * 10) / 10,
      });
    } else if (this.activeTargetId !== null) {
      this.activeTargetId = null;
      this.callbacks.onTargetChange(null);
    }
  }

  private monitorAdaptivePerformance(delta: number): void {
    if (this.isSoftwareGl || this.adaptiveDownscaled || delta > 0.25) return;
    this.slowFrameAccumulator += delta;
    this.frameSampleCount += 1;
    if (this.frameSampleCount >= 45) {
      const avgDelta = this.slowFrameAccumulator / this.frameSampleCount;
      this.slowFrameAccumulator = 0;
      this.frameSampleCount = 0;
      if (avgDelta > 0.036) {
        // Frame time consistently slower than ~28 FPS: step down heavy shadows & DPI silently
        this.adaptiveDownscaled = true;
        this.applyQualityPixelRatio();
        this.renderer.shadowMap.enabled = false;
        this.keyLight.castShadow = false;
      }
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const delta = this.clock.getDelta();
      const elapsed = this.clock.getElapsedTime();

      this.monitorAdaptivePerformance(delta);

      this.player.update(
        delta,
        this.camera,
        this.submersibleGroup,
        this.diveSpotLight,
        this.diveLightTarget,
        this.inputEnabled,
      );

      this.updateSceneKinematics(elapsed);

      const nowMs = performance.now();
      this.evaluateTargets(nowMs);

      if (nowMs - this.lastTelemetryTime > 180) {
        this.lastTelemetryTime = nowMs;
        const guidance = this.guidanceTargetPos
          ? this.player.getBearingTo(this.guidanceTargetPos)
          : null;
        this.callbacks.onTelemetry(
          this.player.getSimulatedDepthMeters(),
          [
            Math.round(this.player.position.x * 10) / 10,
            Math.round(this.player.position.y * 10) / 10,
            Math.round(this.player.position.z * 10) / 10,
          ],
          guidance,
        );
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();

    if (this.activeEnv) {
      disposeObject3D(this.activeEnv.root, this.textures.sharedSet);
    }
    disposeObject3D(this.submersibleGroup, this.textures.sharedSet);
    this.textures.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
