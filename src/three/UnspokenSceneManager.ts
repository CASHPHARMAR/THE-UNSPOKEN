import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { POEMS, type PoemItem } from "../data/poems";
import { createStoneFloorTexture } from "./proceduralTextures";
import { createUnspokenMaterials } from "./materials";
import { createHeroBook } from "./models/HeroBook";
import { createPoemFolio, type PoemFolioHandle } from "./models/PoemFolio";
import { createSanctuaryEnvironment } from "./models/SanctuaryEnvironment";

export interface SceneCallbacks {
  onProgressChange: (progress: number) => void;
  onPoemSelect: (poem: PoemItem | null) => void;
  onPoemHover: (poem: PoemItem | null, screenPos?: { x: number; y: number }) => void;
  onContextLostChange: (lost: boolean) => void;
  onReady: () => void;
}

// Module-scope reusable math helpers (zero GC in render loop)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _bgColor = new THREE.Color("#0b080a");
const _projVec = new THREE.Vector3();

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

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private targetProgress = 0;
  private smoothProgress = 0;
  private autoOrbit = false;
  private reducedMotion = false;

  private focusedPoemId: string | null = null;
  private hoveredPoemId: string | null = null;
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

    // Scene & Fog (single unified midnight velvet matching logo backdrop)
    this.scene = new THREE.Scene();
    this.scene.background = _bgColor.clone();
    this.fog = new THREE.FogExp2(_bgColor.getHex(), 0.025);
    this.scene.fog = this.fog;

    // Studio Environment Reflection
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    this.camera.position.set(0.35, 1.55, 4.1);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.enableZoom = false;
    this.controls.minDistance = 1.8;
    this.controls.maxDistance = 18;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.target.set(0, 1.25, 0);

    // Unified Logo Rose-Champagne Lighting Rig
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

    // Unified Rose-Champagne Sanctuary Point Lights
    const heroGlow = new THREE.PointLight(0xebc6ba, 3.2, 10, 1.5);
    heroGlow.position.set(1.2, 3.2, 2.2);
    this.scene.add(heroGlow);

    const galleryGlow = new THREE.PointLight(0xdca09a, 4.5, 16, 1.4);
    galleryGlow.position.set(0, 3.6, -5.6);
    this.scene.add(galleryGlow);

    const deskGlow = new THREE.PointLight(0xebc6ba, 3.5, 10, 1.5);
    deskGlow.position.set(0.5, 2.8, -10.8);
    this.scene.add(deskGlow);

    // Studio Softboxes (skip on software WebGL)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xf3d4c7, 2.4, 5, 3);
      softbox.position.set(3.5, 4.5, 4.0);
      softbox.lookAt(0, 1.2, 0);
      this.scene.add(softbox);
    }

    // Materials & Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.floorTex = createStoneFloorTexture(maxAniso);
    this.mats = createUnspokenMaterials(this.isSoftwareGl, this.floorTex);

    // Build Composite 3D World
    this.sanctuary = createSanctuaryEnvironment(maxAniso, this.mats);
    this.scene.add(this.sanctuary.group);

    this.heroBook = createHeroBook(maxAniso, this.mats);
    this.heroBook.group.position.set(0, 0.24, 0);
    this.scene.add(this.heroBook.group);

    // Arrange 6 Interactive Poem Folios in a graceful gallery crescent behind the hero book
    const arcPositions: { pos: THREE.Vector3; yaw: number }[] = [
      { pos: new THREE.Vector3(-4.6, 0, -3.2), yaw: 0.56 },
      { pos: new THREE.Vector3(-2.7, 0, -5.6), yaw: 0.34 },
      { pos: new THREE.Vector3(-0.9, 0, -7.2), yaw: 0.14 },
      { pos: new THREE.Vector3(0.9, 0, -7.2), yaw: -0.14 },
      { pos: new THREE.Vector3(2.7, 0, -5.6), yaw: -0.34 },
      { pos: new THREE.Vector3(4.6, 0, -3.2), yaw: -0.56 },
    ];

    POEMS.forEach((poem, idx) => {
      const slot = arcPositions[idx];
      const folio = createPoemFolio(
        poem,
        idx,
        slot.pos,
        slot.yaw,
        maxAniso,
        this.mats
      );
      this.folios.push(folio);
      this.scene.add(folio.group);
    });

    // Raycaster configured strictly for Layer 1 proxy meshes
    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();

    // Start at hero spread if reduced motion is requested
    if (this.reducedMotion) {
      this.targetProgress = 0.34;
      this.smoothProgress = 0.34;
      this.heroBook.setOpenProgress(1, 0);
    }

    this.callbacks.onReady();
    this.startLoop();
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
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
  };

  private updatePointer(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getHitFolio(): PoemFolioHandle | null {
    this.raycaster.setFromCamera(_pointer, this.camera);
    const proxies = this.folios.map((f) => f.hitProxy);
    const hits = this.raycaster.intersectObjects(proxies, false);
    if (hits.length === 0) return null;
    const poemId = hits[0].object.userData.poemId as string | undefined;
    return this.folios.find((f) => f.poem.id === poemId) ?? null;
  }

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastRaycastTime < 45) return;
    this.lastRaycastTime = now;

    this.updatePointer(e);
    const hit = this.getHitFolio();
    const newHoverId = hit ? hit.poem.id : null;

    if (newHoverId !== this.hoveredPoemId) {
      this.hoveredPoemId = newHoverId;
      this.renderer.domElement.style.cursor = hit ? "pointer" : "grab";
    }

    if (hit) {
      _projVec.copy(hit.focusPosition).project(this.camera);
      const rect = this.renderer.domElement.getBoundingClientRect();
      const sx = ((_projVec.x + 1) / 2) * rect.width;
      const sy = (-(_projVec.y - 1) / 2) * rect.height;
      this.callbacks.onPoemHover(hit.poem, { x: sx, y: sy });
    } else {
      this.callbacks.onPoemHover(null);
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    if (!this.hoveredPoemId) {
      this.renderer.domElement.style.cursor = "grabbing";
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    this.renderer.domElement.style.cursor = this.hoveredPoemId ? "pointer" : "grab";
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 8) return; // Was an orbit drag, not a click

    this.updatePointer(e);
    const hit = this.getHitFolio();
    if (hit) {
      this.focusPoem(hit.poem.id);
      this.callbacks.onPoemSelect(hit.poem);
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
      // Ensure journey progress sits in the Poems Sanctuary chapter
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
      const targetFolio = this.folios.find((f) => f.poem.id === this.focusedPoemId);
      if (targetFolio) {
        _targetCamPos.copy(targetFolio.cameraPosition);
        if (isNarrow) _targetCamPos.z += 0.6;
        _targetLookAt.copy(targetFolio.focusPosition);
        return;
      }
    }

    // 4-Act Guided Camera Choreography
    if (progress < 0.16) {
      // Act 0 -> 1a: Prologue close-up on embossed leather cover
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
      // Act 1b: Hero spread — book framed right (on desktop) leaving left 42% clear for Hero text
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
      // Act 2: Sweeping aerial glide into the 3D Poetry Library Crescent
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
      // Act 3: Glide forward to the Author's Writing Desk & Colophon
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

      // Smooth progress damping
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

      // Hero book opening maps to progress [0.06 .. 0.36]
      const bookOpenT = THREE.MathUtils.clamp(
        (this.smoothProgress - 0.06) / 0.28,
        0,
        1
      );
      this.heroBook.setOpenProgress(bookOpenT, this.reducedMotion ? 0 : elapsed);

      // Update floating sanctuary motes & drifting pages
      if (!this.reducedMotion) {
        this.sanctuary.update(elapsed);
      }

      // Update poem folio hover / selection lifts
      for (const f of this.folios) {
        f.setHoverState(
          this.hoveredPoemId === f.poem.id,
          this.focusedPoemId === f.poem.id,
          this.reducedMotion ? 0 : elapsed
        );
      }

      // Guided camera damping (yields cleanly when user drags or auto-orbits)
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
