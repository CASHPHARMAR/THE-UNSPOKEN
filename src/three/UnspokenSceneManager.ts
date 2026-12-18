import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import {
  POEMS,
  type MoodEffect,
  type PoemItem,
  type StudyArtifact,
} from "../data/poems";
import { createStoneFloorTexture } from "./proceduralTextures";
import { createUnspokenMaterials } from "./materials";
import { createHeroBook } from "./models/HeroBook";
import { createPoemFolio, type PoemFolioHandle } from "./models/PoemFolio";
import { createSanctuaryEnvironment } from "./models/SanctuaryEnvironment";

export type QualityTier = "cinematic" | "balanced";

export interface SceneCallbacks {
  onProgressChange: (progress: number) => void;
  onPoemSelect: (poem: PoemItem | null) => void;
  onPoemHover: (
    poem: PoemItem | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onStudyArtifactHover?: (
    artifactId: StudyArtifact["id"] | "candle" | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onStudyArtifactSelect?: (artifactId: StudyArtifact["id"]) => void;
  onCandleCycle?: (warmth: number, previousWarmth: number) => void;
  onHeroBookFlip?: () => void;
  onSpatialBalanceChange?: (pan: number, nearAlcoveWeight: number) => void;
  onContextLostChange: (lost: boolean) => void;
  onReady: () => void;
}

// Module-scope reusable math helpers (zero GC in render loop)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _projVec = new THREE.Vector3();

const _darkBg = new THREE.Color("#0b080a");
const _lightBg = new THREE.Color("#e8dfd5");
const _targetBg = new THREE.Color("#0b080a");

const _darkStone = new THREE.Color("#181113");
const _lightStone = new THREE.Color("#d8cec2");
const _darkArch = new THREE.Color("#1c1316");
const _lightArch = new THREE.Color("#cfc4b7");
const _darkTrav = new THREE.Color("#25191c");
const _lightTrav = new THREE.Color("#dfd5c8");
const _darkHemiSky = new THREE.Color(0xe2bdb3);
const _lightHemiSky = new THREE.Color(0xfff7ee);
const _darkHemiGround = new THREE.Color(0x160d10);
const _lightHemiGround = new THREE.Color(0xb8a99a);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class UnspokenSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster: THREE.Raycaster;

  private mats: ReturnType<typeof createUnspokenMaterials>;
  private floorTex: THREE.CanvasTexture;
  private heroBook: ReturnType<typeof createHeroBook>;
  private folios: PoemFolioHandle[] = [];
  private sanctuary: ReturnType<typeof createSanctuaryEnvironment>;
  private envTexture: THREE.Texture;
  private maxAniso: number;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private heroGlow: THREE.PointLight;
  private galleryGlow: THREE.PointLight;
  private deskGlow: THREE.PointLight;
  private fog: THREE.FogExp2;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private targetProgress = 0;
  private smoothProgress = 0;
  private autoOrbit = false;
  private reducedMotion = false;
  private theme: "dark" | "light" = "dark";
  private moodEffect: MoodEffect = "motes";
  private qualityTier: QualityTier = "cinematic";
  private activeWing = "All Wings";
  private hourTint: "midnight" | "dawn" | "day" | "dusk" | null = null;

  private focusedPoemId: string | null = null;
  private hoveredPoemId: string | null = null;
  private hoveredArtifactId: StudyArtifact["id"] | "candle" | null = null;
  private candleWarmth = 1.0;
  private presenceCount = 3;
  private whisperCounts: Record<string, number> = {};
  private draggingHeroBook = false;
  private heroDragStartX = 0;
  private lastSpatialPan = 0;
  private lastNearAlcove = 0.5;
  private userControlling = false;
  private manualCameraHold = false;
  private lastRaycastTime = 0;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(
    container: HTMLElement,
    callbacks: SceneCallbacks,
    reducedMotion: boolean
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.reducedMotion = reducedMotion;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _darkBg.clone();
    this.fog = new THREE.FogExp2(_darkBg.getHex(), 0.025);
    this.scene.fog = this.fog;

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(0.35, 1.55, 4.1);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.minDistance = 1.6;
    this.controls.maxDistance = 26;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.target.set(0, 1.25, 0);

    this.hemiLight = new THREE.HemisphereLight(0xe2bdb3, 0x160d10, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xf6dcd0, 2.6);
    this.keyLight.position.set(5.5, 9.5, 6.0);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 32;
    const d = 14;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xd99a96, 1.9);
    this.rimLight.position.set(-6.0, 5.5, -9.0);
    this.scene.add(this.rimLight);

    this.heroGlow = new THREE.PointLight(0xebc6ba, 3.2, 10, 1.5);
    this.heroGlow.position.set(1.2, 3.2, 2.2);
    this.scene.add(this.heroGlow);

    this.galleryGlow = new THREE.PointLight(0xdca09a, 5.2, 26, 1.35);
    this.galleryGlow.position.set(0, 4.2, -6.4);
    this.scene.add(this.galleryGlow);

    this.deskGlow = new THREE.PointLight(0xebc6ba, 3.5, 10, 1.5);
    this.deskGlow.position.set(0.5, 2.8, -10.8);
    this.scene.add(this.deskGlow);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xf3d4c7, 2.4, 5, 3);
      softbox.position.set(3.5, 4.5, 4.0);
      softbox.lookAt(0, 1.2, 0);
      this.scene.add(softbox);
    }

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.floorTex = createStoneFloorTexture(this.maxAniso);
    this.mats = createUnspokenMaterials(this.isSoftwareGl, this.floorTex);

    this.sanctuary = createSanctuaryEnvironment(this.maxAniso, this.mats);
    this.scene.add(this.sanctuary.group);

    this.heroBook = createHeroBook(this.maxAniso, this.mats);
    this.heroBook.group.position.set(0, 0.24, 0);
    this.scene.add(this.heroBook.group);

    this.rebuildFolios(POEMS);

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    if (this.reducedMotion) {
      this.targetProgress = 0.34;
      this.smoothProgress = 0.34;
      this.heroBook.setOpenProgress(1, 0);
    }

    this.callbacks.onReady();
    this.startLoop();
  }

  public setPoems(poems: PoemItem[]) {
    this.rebuildFolios(poems);
  }

  private rebuildFolios(poems: PoemItem[]) {
    for (const f of this.folios) {
      this.scene.remove(f.group);
      f.dispose();
    }
    this.folios = [];

    if (poems.length === 0) return;

    // Distribute all poems across staggered concentric gallery arcs so pedestals never overlap even with dozens of poems
    const arcs: PoemItem[][] = [];
    let cursor = 0;
    let ringIdx = 0;
    while (cursor < poems.length) {
      const cap = 9 + ringIdx * 2;
      arcs.push(poems.slice(cursor, cursor + cap));
      cursor += cap;
      ringIdx++;
    }

    let globalIdx = 0;
    arcs.forEach((ringPoems, tier) => {
      const count = ringPoems.length;
      const baseRadius = 6.0 + tier * 2.55;
      const maxSpread = Math.min(1.24, 1.02 + tier * 0.08);
      const yLift = tier * 0.14;

      ringPoems.forEach((poem, idxInRing) => {
        const t = count === 1 ? 0.5 : idxInRing / (count - 1);
        const stagger = tier % 2 === 1 ? 0.04 : 0;
        const angle = THREE.MathUtils.lerp(-maxSpread, maxSpread, t) + stagger;
        const radius = baseRadius + Math.cos(angle * 0.75) * 0.75;
        const pos = new THREE.Vector3(
          Math.sin(angle) * radius * 0.88,
          yLift,
          -1.2 - Math.cos(angle) * radius * 0.88
        );
        const yaw = -angle * 0.62;

        const folio = createPoemFolio(
          poem,
          globalIdx,
          pos,
          yaw,
          this.maxAniso,
          this.mats
        );
        folio.setWhisperCount(this.whisperCounts[poem.id] ?? 1);
        this.folios.push(folio);
        this.scene.add(folio.group);
        globalIdx++;
      });
    });

    this.sanctuary.setStarsForPoems(poems);
  }

  public setWhisperCounts(counts: Record<string, number>) {
    this.whisperCounts = counts;
    for (const f of this.folios) {
      f.setWhisperCount(counts[f.poem.id] ?? 1);
    }
  }

  public setCandleWarmth(warmth: number) {
    this.candleWarmth = THREE.MathUtils.clamp(warmth, 0.06, 1.0);
  }

  public setPresenceCount(count: number) {
    this.presenceCount = Math.max(0, Math.min(12, count));
  }

  public setTheme(theme: "dark" | "light") {
    this.theme = theme;
  }

  public setMoodEffect(mood: MoodEffect) {
    this.moodEffect = mood;
  }

  public setQualityTier(tier: QualityTier) {
    this.qualityTier = tier;
    if (this.isSoftwareGl) return;
    const dpr = tier === "cinematic" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = tier === "cinematic";
    this.keyLight.castShadow = tier === "cinematic";
  }

  public setFeaturedPoem(poem: PoemItem, animateFlip = true) {
    this.heroBook.setFeaturedPoem(poem, animateFlip);
  }

  public setVolumeWing(wing: string) {
    this.activeWing = wing;
  }

  public setHourTint(tint: "midnight" | "dawn" | "day" | "dusk" | null) {
    this.hourTint = tint;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    this.controls.addEventListener("start", this.handleControlsStart);
    this.controls.addEventListener("end", this.handleControlsEnd);

    window.addEventListener("resize", this.handleResize);
    dom.addEventListener("pointermove", this.handlePointerMove);
    dom.addEventListener("pointerdown", this.handlePointerDown);
    dom.addEventListener("pointerup", this.handlePointerUp);
    dom.addEventListener("webglcontextlost", this.handleContextLost);
    dom.addEventListener("webglcontextrestored", this.handleContextRestored);
  }

  private handleControlsStart = () => {
    this.userControlling = true;
    this.manualCameraHold = true;
  };

  private handleControlsEnd = () => {
    this.userControlling = false;
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLostChange(true);
  };

  private handleContextRestored = () => {
    this.callbacks.onContextLostChange(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    const maxDpr = this.qualityTier === "cinematic" ? 2 : 1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, maxDpr)
    );
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getHitTarget():
    | { type: "folio"; folio: PoemFolioHandle }
    | {
        type: "study";
        artifactId: StudyArtifact["id"] | "candle";
        worldPos: THREE.Vector3;
      }
    | { type: "heroBook" }
    | null {
    this.raycaster.setFromCamera(_pointer, this.camera);
    const targets: THREE.Object3D[] = [
      ...this.folios.map((f) => f.hitProxy),
      ...this.sanctuary.starProxies,
      ...this.sanctuary.studyProxies,
      this.heroBook.hitProxy,
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0) return null;

    const hitObj = hits[0].object;
    const poemId = hitObj.userData.poemId as string | undefined;
    if (poemId) {
      const folio = this.folios.find((f) => f.poem.id === poemId);
      if (folio) return { type: "folio", folio };
    }
    const artifactId = hitObj.userData.studyArtifactId as
      | StudyArtifact["id"]
      | "candle"
      | undefined;
    if (artifactId) {
      const worldPos = new THREE.Vector3();
      hitObj.getWorldPosition(worldPos);
      return { type: "study", artifactId, worldPos };
    }
    if (hitObj.userData.isHeroBook) {
      return { type: "heroBook" };
    }
    return null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.draggingHeroBook) {
      const dx = this.heroDragStartX - e.clientX;
      const t = THREE.MathUtils.clamp(dx / 220, 0.02, 0.98);
      this.heroBook.setManualFlipProgress(t);
      return;
    }

    const now = performance.now();
    if (now - this.lastRaycastTime < 45) return;
    this.lastRaycastTime = now;

    this.updatePointer(e);
    const hit = this.getHitTarget();

    if (hit?.type === "folio") {
      this.hoveredPoemId = hit.folio.poem.id;
      this.hoveredArtifactId = null;
      this.renderer.domElement.style.cursor = "pointer";
      _projVec.copy(hit.folio.focusPosition).project(this.camera);
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.callbacks.onPoemHover(hit.folio.poem, {
        x: ((_projVec.x + 1) / 2) * rect.width,
        y: (-(_projVec.y - 1) / 2) * rect.height,
      });
      this.callbacks.onStudyArtifactHover?.(null);
    } else if (hit?.type === "study") {
      this.hoveredPoemId = null;
      this.hoveredArtifactId = hit.artifactId;
      this.renderer.domElement.style.cursor = "pointer";
      _projVec.copy(hit.worldPos).project(this.camera);
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.callbacks.onPoemHover(null);
      this.callbacks.onStudyArtifactHover?.(hit.artifactId, {
        x: ((_projVec.x + 1) / 2) * rect.width,
        y: (-(_projVec.y - 1) / 2) * rect.height,
      });
    } else {
      if (this.hoveredPoemId || this.hoveredArtifactId) {
        this.hoveredPoemId = null;
        this.hoveredArtifactId = null;
        this.renderer.domElement.style.cursor = "grab";
      }
      this.callbacks.onPoemHover(null);
      this.callbacks.onStudyArtifactHover?.(null);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.updatePointer(e);
    const hit = this.getHitTarget();
    if (hit?.type === "heroBook" && this.smoothProgress >= 0.14 && this.smoothProgress <= 0.48) {
      this.draggingHeroBook = true;
      this.heroDragStartX = e.clientX;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = "ew-resize";
      return;
    }

    if (!this.hoveredPoemId && !this.hoveredArtifactId) {
      this.renderer.domElement.style.cursor = "grabbing";
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.draggingHeroBook) {
      const dx = this.heroDragStartX - e.clientX;
      this.draggingHeroBook = false;
      this.controls.enabled = true;
      const didTurn = dx > 60;
      this.heroBook.setManualFlipProgress(null, didTurn);
      if (didTurn) {
        this.callbacks.onHeroBookFlip?.();
      }
      this.renderer.domElement.style.cursor = "grab";
      return;
    }

    this.renderer.domElement.style.cursor =
      this.hoveredPoemId || this.hoveredArtifactId ? "pointer" : "grab";
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return;

    this.updatePointer(e);
    const hit = this.getHitTarget();
    if (hit?.type === "folio") {
      this.focusPoem(hit.folio.poem.id);
      this.callbacks.onPoemSelect(hit.folio.poem);
    } else if (hit?.type === "study") {
      if (hit.artifactId === "candle") {
        const prev = this.candleWarmth;
        this.candleWarmth =
          prev > 0.8 ? 0.5 : prev > 0.2 ? 0.06 : 1.0;
        this.callbacks.onCandleCycle?.(this.candleWarmth, prev);
      } else {
        this.callbacks.onStudyArtifactSelect?.(hit.artifactId);
      }
    }
  };

  public setProgress(progress: number) {
    this.targetProgress = THREE.MathUtils.clamp(progress, 0, 1);
    this.focusedPoemId = null;
    this.manualCameraHold = false;
    this.callbacks.onProgressChange(this.targetProgress);
  }

  public advanceProgress(deltaProgress: number) {
    this.setProgress(this.targetProgress + deltaProgress);
  }

  public focusPoem(poemId: string | null) {
    this.focusedPoemId = poemId;
    this.manualCameraHold = false;
    if (poemId !== null) {
      if (this.targetProgress < 0.45 || this.targetProgress > 0.78) {
        this.targetProgress = 0.6;
        this.callbacks.onProgressChange(0.6);
      }
    }
  }

  public resetView() {
    this.focusedPoemId = null;
    this.manualCameraHold = false;
  }

  public setAutoOrbit(enabled: boolean) {
    this.autoOrbit = enabled;
    this.controls.autoRotate = this.isSoftwareGl ? false : enabled;
    this.controls.autoRotateSpeed = 0.9;
  }

  private computeGuidedPose(progress: number) {
    const isNarrow = this.camera.aspect < 0.95;

    if (this.focusedPoemId) {
      const targetFolio = this.folios.find(
        (f) => f.poem.id === this.focusedPoemId
      );
      if (targetFolio) {
        _targetCamPos.copy(targetFolio.cameraPosition);
        if (isNarrow) _targetCamPos.z += 0.6;
        _targetLookAt.copy(targetFolio.focusPosition);
        return;
      }
    }

    if (progress < 0.16) {
      const t = THREE.MathUtils.smoothstep(progress, 0, 0.16);
      _targetCamPos.set(
        THREE.MathUtils.lerp(0.25, -0.55, t),
        THREE.MathUtils.lerp(1.55, 1.85, t),
        THREE.MathUtils.lerp(3.85, 3.65, t)
      );
      _targetLookAt.set(
        THREE.MathUtils.lerp(0.0, isNarrow ? 0.0 : -0.45, t),
        1.48,
        0
      );
    } else if (progress < 0.42) {
      const t = THREE.MathUtils.smoothstep(progress, 0.16, 0.42);
      const heroLookX = isNarrow ? 0.0 : -0.78;
      const heroCamX = isNarrow ? 0.0 : -0.95;
      _targetCamPos.set(
        THREE.MathUtils.lerp(-0.55, heroCamX, t),
        THREE.MathUtils.lerp(1.85, isNarrow ? 2.15 : 1.98, t),
        THREE.MathUtils.lerp(3.65, isNarrow ? 4.35 : 3.45, t)
      );
      _targetLookAt.set(
        THREE.MathUtils.lerp(isNarrow ? 0.0 : -0.45, heroLookX, t),
        THREE.MathUtils.lerp(1.48, 1.44, t),
        0
      );
    } else if (progress < 0.78) {
      const t = THREE.MathUtils.smoothstep(progress, 0.42, 0.78);
      const arcAngle = THREE.MathUtils.lerp(-0.45, 0.45, t);
      _targetCamPos.set(
        Math.sin(arcAngle) * 3.4,
        THREE.MathUtils.lerp(2.75, 2.55, Math.sin(t * Math.PI)),
        THREE.MathUtils.lerp(1.5, -0.7, t)
      );
      _targetLookAt.set(
        Math.sin(arcAngle) * 1.4,
        1.45,
        THREE.MathUtils.lerp(-4.2, -6.2, t)
      );
    } else {
      const t = THREE.MathUtils.smoothstep(progress, 0.78, 1.0);
      _targetCamPos.set(
        THREE.MathUtils.lerp(1.4, this.sanctuary.deskCameraPosition.x, t),
        THREE.MathUtils.lerp(2.55, this.sanctuary.deskCameraPosition.y, t),
        THREE.MathUtils.lerp(-0.7, this.sanctuary.deskCameraPosition.z, t)
      );
      _targetLookAt.set(
        THREE.MathUtils.lerp(0.6, this.sanctuary.deskFocusPosition.x, t),
        THREE.MathUtils.lerp(1.45, this.sanctuary.deskFocusPosition.y, t),
        THREE.MathUtils.lerp(-6.2, this.sanctuary.deskFocusPosition.z, t)
      );
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;

      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.elapsedTime;
      const isLight = this.theme === "light";

      // Smooth Midnight <-> Ivory atmosphere transition + Wing & Time-of-day tinting
      const colorAlpha = 1 - Math.exp(-delta * 4.0);
      _targetBg.copy(isLight ? _lightBg : _darkBg);
      if (!isLight && this.hourTint === "dawn") {
        _targetBg.lerp(new THREE.Color("#211419"), 0.55);
      } else if (!isLight && this.hourTint === "dusk") {
        _targetBg.lerp(new THREE.Color("#18101c"), 0.45);
      } else if (this.activeWing.includes("Volume I")) {
        _targetBg.lerp(new THREE.Color(isLight ? "#e6d8cf" : "#12090d"), 0.35);
      } else if (this.activeWing.includes("Volume II")) {
        _targetBg.lerp(new THREE.Color(isLight ? "#ece3d5" : "#120e0b"), 0.35);
      } else if (this.activeWing.includes("Volume III")) {
        _targetBg.lerp(new THREE.Color(isLight ? "#e3dfe5" : "#0b0c12"), 0.35);
      }
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.lerp(_targetBg, colorAlpha);
        this.fog.color.copy(this.scene.background);
      }
      this.fog.density = THREE.MathUtils.damp(
        this.fog.density,
        isLight ? 0.014 : 0.025,
        4.0,
        delta
      );

      this.mats.obsidianStone.color.lerp(
        isLight ? _lightStone : _darkStone,
        colorAlpha
      );
      this.mats.archStone.color.lerp(
        isLight ? _lightArch : _darkArch,
        colorAlpha
      );
      this.mats.travertineAccent.color.lerp(
        isLight ? _lightTrav : _darkTrav,
        colorAlpha
      );
      this.hemiLight.color.lerp(
        isLight ? _lightHemiSky : _darkHemiSky,
        colorAlpha
      );
      this.hemiLight.groundColor.lerp(
        isLight ? _lightHemiGround : _darkHemiGround,
        colorAlpha
      );
      this.hemiLight.intensity = THREE.MathUtils.damp(
        this.hemiLight.intensity,
        isLight ? 1.15 : 0.72,
        4.0,
        delta
      );

      // Organic candle-flicker modulation scaled by interactive desk candle dimmer
      const flicker = this.reducedMotion
        ? 0
        : Math.sin(elapsed * 5.2) * 0.14 + Math.sin(elapsed * 11.7) * 0.08;
      this.heroGlow.intensity = ((isLight ? 2.4 : 3.2) + flicker) * this.candleWarmth;
      this.galleryGlow.intensity =
        ((isLight ? 3.2 : 4.5) + flicker * 1.1) * (0.45 + this.candleWarmth * 0.55);
      this.deskGlow.intensity = ((isLight ? 2.5 : 3.5) + flicker * 0.9) * this.candleWarmth;

      // Highlight folios matching selected Volume Chamber Wing
      for (const f of this.folios) {
        const wingMatch =
          this.activeWing === "All Wings" || f.poem.volume === this.activeWing;
        f.group.scale.setScalar(
          THREE.MathUtils.damp(f.group.scale.x, wingMatch ? 1 : 0.88, 6.0, delta)
        );
      }

      // Update spatial audio panning + rain/hearth distance balance based on camera position
      const nextPan = THREE.MathUtils.clamp(-this.camera.position.x * 0.08, -0.65, 0.65);
      const nearAlcove = THREE.MathUtils.clamp((-this.camera.position.z - 1) / 10, 0, 1);
      if (
        Math.abs(nextPan - this.lastSpatialPan) > 0.04 ||
        Math.abs(nearAlcove - this.lastNearAlcove) > 0.06
      ) {
        this.lastSpatialPan = nextPan;
        this.lastNearAlcove = nearAlcove;
        this.callbacks.onSpatialBalanceChange?.(nextPan, nearAlcove);
      }

      if (this.reducedMotion) {
        this.smoothProgress = this.targetProgress;
      } else {
        this.smoothProgress = THREE.MathUtils.damp(
          this.smoothProgress,
          this.targetProgress,
          4.5,
          delta
        );
      }

      const bookOpenT = THREE.MathUtils.clamp(
        (this.smoothProgress - 0.06) / 0.28,
        0,
        1
      );
      this.heroBook.setOpenProgress(
        bookOpenT,
        this.reducedMotion ? 0 : elapsed,
        delta
      );

      if (!this.reducedMotion) {
        this.sanctuary.update(
          elapsed,
          this.moodEffect,
          this.candleWarmth,
          this.presenceCount
        );
      }

      for (const f of this.folios) {
        f.setHoverState(
          this.hoveredPoemId === f.poem.id,
          this.focusedPoemId === f.poem.id,
          this.reducedMotion ? 0 : elapsed
        );
      }

      if (!this.userControlling && !this.manualCameraHold && !this.autoOrbit) {
        this.computeGuidedPose(this.smoothProgress);
        const dampLambda = this.focusedPoemId ? 4.2 : 3.4;
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          _targetCamPos.x,
          dampLambda,
          delta
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          _targetCamPos.y,
          dampLambda,
          delta
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          _targetCamPos.z,
          dampLambda,
          delta
        );

        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          _targetLookAt.x,
          dampLambda,
          delta
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          _targetLookAt.y,
          dampLambda,
          delta
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          _targetLookAt.z,
          dampLambda,
          delta
        );
      }

      this.controls.update();
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    this.controls.removeEventListener("start", this.handleControlsStart);
    this.controls.removeEventListener("end", this.handleControlsEnd);
    window.removeEventListener("resize", this.handleResize);
    dom.removeEventListener("pointermove", this.handlePointerMove);
    dom.removeEventListener("pointerdown", this.handlePointerDown);
    dom.removeEventListener("pointerup", this.handlePointerUp);
    dom.removeEventListener("webglcontextlost", this.handleContextLost);
    dom.removeEventListener("webglcontextrestored", this.handleContextRestored);

    this.controls.dispose();
    this.heroBook.dispose();
    this.folios.forEach((f) => f.dispose());
    this.sanctuary.dispose();
    this.mats.dispose();
    this.floorTex.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
