import * as THREE from "three";
import type { MoodEffect, StudyArtifact } from "../../data/poems";
import {
  createColophonTexture,
  createContactShadowTexture,
} from "../proceduralTextures";
import type { UnspokenMaterials } from "../materials";

export interface SanctuaryEnvironmentHandle {
  group: THREE.Group;
  deskFocusPosition: THREE.Vector3;
  deskCameraPosition: THREE.Vector3;
  studyProxies: THREE.Mesh[];
  update: (elapsed: number, mood: MoodEffect, candleWarmth?: number) => void;
  dispose: () => void;
}

export function createSanctuaryEnvironment(
  maxAniso: number,
  mats: UnspokenMaterials
): SanctuaryEnvironmentHandle {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const localMaterials: THREE.Material[] = [];
  const localTextures: THREE.Texture[] = [];
  const studyProxies: THREE.Mesh[] = [];

  const shadowTex = createContactShadowTexture();
  localTextures.push(shadowTex);

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  localMaterials.push(contactShadowMat);

  // 1. Main Sanctuary Stone Floor (y = 0)
  const floorGeo = new THREE.CircleGeometry(36, 64);
  floorGeo.rotateX(-Math.PI / 2);
  geometries.push(floorGeo);
  const floorMesh = new THREE.Mesh(floorGeo, mats.obsidianStone);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Subtle inlaid brass sanctuary compass rings on floor
  for (const r of [3.1, 7.6, 12.2]) {
    const ringGeo = new THREE.RingGeometry(r, r + 0.035, 96);
    ringGeo.rotateX(-Math.PI / 2);
    geometries.push(ringGeo);
    const ringMesh = new THREE.Mesh(ringGeo, mats.roseBronze);
    ringMesh.position.y = 0.015;
    ringMesh.receiveShadow = true;
    group.add(ringMesh);
  }

  // 2. Hero Book Dais at (0, 0, 0)
  const daisPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(2.35, 0),
    new THREE.Vector2(2.35, 0.08),
    new THREE.Vector2(2.05, 0.14),
    new THREE.Vector2(1.85, 0.24),
    new THREE.Vector2(0, 0.24),
  ];
  const daisGeo = new THREE.LatheGeometry(daisPoints, 48);
  geometries.push(daisGeo);
  const daisMesh = new THREE.Mesh(daisGeo, mats.travertineAccent);
  daisMesh.receiveShadow = true;
  daisMesh.castShadow = true;
  group.add(daisMesh);

  const heroShadowGeo = new THREE.PlaneGeometry(2.6, 2.2);
  heroShadowGeo.rotateX(-Math.PI / 2);
  geometries.push(heroShadowGeo);
  const heroShadow = new THREE.Mesh(heroShadowGeo, contactShadowMat);
  heroShadow.position.set(0, 0.252, 0);
  group.add(heroShadow);

  // 3. Architectural Colonnade Pillars
  const pillarCount = 10;
  const colonnadeRadius = 15.5;
  const colBaseGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.45, 16);
  const colShaftGeo = new THREE.CylinderGeometry(0.32, 0.38, 7.2, 16);
  const colCapGeo = new THREE.BoxGeometry(1.05, 0.36, 1.05);
  const archSpanGeo = new THREE.TorusGeometry(2.4, 0.24, 10, 28, Math.PI);
  geometries.push(colBaseGeo, colShaftGeo, colCapGeo, archSpanGeo);

  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2;
    const pillarGroup = new THREE.Group();
    pillarGroup.position.set(
      Math.cos(angle) * colonnadeRadius,
      0,
      Math.sin(angle) * colonnadeRadius
    );
    pillarGroup.rotation.y = -angle;

    const base = new THREE.Mesh(colBaseGeo, mats.archStone);
    base.position.y = 0.225;
    base.receiveShadow = true;
    pillarGroup.add(base);

    const shaft = new THREE.Mesh(colShaftGeo, mats.archStone);
    shaft.position.y = 4.05;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pillarGroup.add(shaft);

    const cap = new THREE.Mesh(colCapGeo, mats.travertineAccent);
    cap.position.y = 7.82;
    pillarGroup.add(cap);

    group.add(pillarGroup);

    if (i % 2 === 0) {
      const nextAngle = ((i + 1) / pillarCount) * Math.PI * 2;
      const midAngle = (angle + nextAngle) / 2;
      const arch = new THREE.Mesh(archSpanGeo, mats.archStone);
      arch.position.set(
        Math.cos(midAngle) * colonnadeRadius,
        7.8,
        Math.sin(midAngle) * colonnadeRadius
      );
      arch.rotation.y = -midAngle + Math.PI / 2;
      group.add(arch);
    }
  }

  // 4. Author's Writing Desk & Interactive Colophon Objects (Act III at z = -11.4)
  const deskGroup = new THREE.Group();
  const deskPos = new THREE.Vector3(0, 0, -11.4);
  deskGroup.position.copy(deskPos);
  group.add(deskGroup);

  const deskShadowGeo = new THREE.PlaneGeometry(4.4, 2.8);
  deskShadowGeo.rotateX(-Math.PI / 2);
  geometries.push(deskShadowGeo);
  const deskShadow = new THREE.Mesh(deskShadowGeo, contactShadowMat);
  deskShadow.position.y = 0.015;
  deskGroup.add(deskShadow);

  const tabletopGeo = new THREE.BoxGeometry(3.2, 0.1, 1.55);
  geometries.push(tabletopGeo);
  const tabletop = new THREE.Mesh(tabletopGeo, mats.travertineAccent);
  tabletop.position.y = 1.05;
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  deskGroup.add(tabletop);

  const trimGeo = new THREE.BoxGeometry(3.24, 0.03, 1.59);
  geometries.push(trimGeo);
  const trim = new THREE.Mesh(trimGeo, mats.roseBronze);
  trim.position.y = 1.02;
  deskGroup.add(trim);

  const legGeo = new THREE.CylinderGeometry(0.055, 0.032, 1.0, 12);
  geometries.push(legGeo);
  const legOffsets: [number, number][] = [
    [-1.4, -0.62],
    [1.4, -0.62],
    [-1.4, 0.62],
    [1.4, 0.62],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, mats.obsidianStone);
    leg.position.set(lx, 0.5, lz);
    leg.castShadow = true;
    deskGroup.add(leg);
  }

  // Colophon Manuscript Sheet
  const colophonTex = createColophonTexture(maxAniso);
  localTextures.push(colophonTex);
  const colophonMat = new THREE.MeshStandardMaterial({
    map: colophonTex,
    roughness: 0.86,
    metalness: 0.0,
  });
  localMaterials.push(colophonMat);

  const sheetGeo = new THREE.PlaneGeometry(1.38, 0.92);
  sheetGeo.rotateX(-Math.PI / 2);
  geometries.push(sheetGeo);
  const colophonSheet = new THREE.Mesh(sheetGeo, colophonMat);
  colophonSheet.position.set(-0.22, 1.106, 0.05);
  colophonSheet.rotation.y = 0.04;
  colophonSheet.receiveShadow = true;
  deskGroup.add(colophonSheet);

  // Faceted Glass Inkwell + Ink Pool
  const inkwellPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.14, 0),
    new THREE.Vector2(0.16, 0.08),
    new THREE.Vector2(0.13, 0.16),
    new THREE.Vector2(0.06, 0.2),
    new THREE.Vector2(0.07, 0.24),
    new THREE.Vector2(0.045, 0.24),
  ];
  const inkwellGeo = new THREE.LatheGeometry(inkwellPoints, 8);
  geometries.push(inkwellGeo);
  const inkwell = new THREE.Mesh(inkwellGeo, mats.inkGlass);
  inkwell.position.set(0.85, 1.1, -0.22);
  inkwell.renderOrder = 2;
  deskGroup.add(inkwell);

  const inkPoolGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.1, 12);
  geometries.push(inkPoolGeo);
  const inkPool = new THREE.Mesh(inkPoolGeo, mats.darkInk);
  inkPool.position.set(0.85, 1.16, -0.22);
  deskGroup.add(inkPool);

  // Brass-nib Fountain Pen
  const penGroup = new THREE.Group();
  penGroup.position.set(0.68, 1.13, 0.18);
  penGroup.rotation.y = -0.62;
  deskGroup.add(penGroup);

  const barrelGeo = new THREE.CylinderGeometry(0.016, 0.012, 0.62, 12);
  barrelGeo.rotateZ(Math.PI / 2);
  geometries.push(barrelGeo);
  const penBarrel = new THREE.Mesh(barrelGeo, mats.obsidianStone);
  penBarrel.castShadow = true;
  penGroup.add(penBarrel);

  const nibGeo = new THREE.ConeGeometry(0.015, 0.09, 8);
  nibGeo.rotateZ(-Math.PI / 2);
  geometries.push(nibGeo);
  const penNib = new THREE.Mesh(nibGeo, mats.roseBronze);
  penNib.position.x = 0.35;
  penGroup.add(penNib);

  // Sealed Wax Letter Envelope
  const envGeo = new THREE.BoxGeometry(0.54, 0.016, 0.36);
  geometries.push(envGeo);
  const envelope = new THREE.Mesh(envGeo, colophonMat);
  envelope.position.set(-1.05, 1.11, 0.16);
  envelope.rotation.y = -0.22;
  envelope.castShadow = true;
  deskGroup.add(envelope);

  const sealGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.014, 16);
  geometries.push(sealGeo);
  const waxSeal = new THREE.Mesh(sealGeo, mats.waxSeal);
  waxSeal.position.set(-1.05, 1.124, 0.16);
  deskGroup.add(waxSeal);

  // Brass Candle Holder + Ivory Candle + Glowing Flame on Desk
  const candleHolderGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.04, 20);
  const candleStickGeo = new THREE.CylinderGeometry(0.045, 0.048, 0.24, 16);
  const flameGeo = new THREE.ConeGeometry(0.022, 0.075, 10);
  geometries.push(candleHolderGeo, candleStickGeo, flameGeo);

  const candleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#f0e6da"),
    roughness: 0.78,
    metalness: 0.02,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffb56b"),
  });
  localMaterials.push(candleMat, flameMat);

  const candleHolder = new THREE.Mesh(candleHolderGeo, mats.antiqueBrass);
  candleHolder.position.set(1.18, 1.12, -0.42);
  deskGroup.add(candleHolder);

  const candleStick = new THREE.Mesh(candleStickGeo, candleMat);
  candleStick.position.set(1.18, 1.24, -0.42);
  candleStick.castShadow = true;
  deskGroup.add(candleStick);

  const flameMesh = new THREE.Mesh(flameGeo, flameMat);
  flameMesh.position.set(1.18, 1.4, -0.42);
  deskGroup.add(flameMesh);

  // Interactive Layer 1 Proxy Meshes on Desk Objects
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  localMaterials.push(proxyMat);

  const addStudyProxy = (
    artifactId: StudyArtifact["id"] | "candle",
    size: [number, number, number],
    pos: [number, number, number]
  ) => {
    const pGeo = new THREE.BoxGeometry(...size);
    geometries.push(pGeo);
    const proxy = new THREE.Mesh(pGeo, proxyMat);
    proxy.position.set(...pos);
    proxy.layers.set(1);
    proxy.userData.studyArtifactId = artifactId;
    deskGroup.add(proxy);
    studyProxies.push(proxy);
  };

  addStudyProxy("pen", [0.8, 0.45, 0.7], [0.75, 1.24, 0.02]);
  addStudyProxy("envelope", [0.7, 0.35, 0.55], [-1.05, 1.22, 0.16]);
  addStudyProxy("colophon", [1.45, 0.32, 1.0], [-0.22, 1.22, 0.05]);
  addStudyProxy("candle", [0.42, 0.55, 0.42], [1.18, 1.32, -0.42]);

  // 5. Instanced Floating Dust / Ember / Dawn Motes (160 particles, zero GC)
  const dustCount = 160;
  const dustGeo = new THREE.OctahedronGeometry(0.032, 0);
  geometries.push(dustGeo);
  const dustMesh = new THREE.InstancedMesh(dustGeo, mats.dustParticle, dustCount);
  dustMesh.frustumCulled = false;

  interface ParticleSeed {
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
    scale: number;
  }

  const dustSeeds: ParticleSeed[] = [];
  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  for (let i = 0; i < dustCount; i++) {
    const r = 1.5 + Math.random() * 14.5;
    const theta = Math.random() * Math.PI * 2;
    const seed: ParticleSeed = {
      baseX: Math.cos(theta) * r,
      baseY: 0.5 + Math.random() * 6.5,
      baseZ: Math.sin(theta) * r - 3.5,
      speed: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      scale: 0.55 + Math.random() * 0.9,
    };
    dustSeeds.push(seed);
    dummy.position.set(seed.baseX, seed.baseY, seed.baseZ);
    dummy.scale.setScalar(seed.scale);
    dummy.updateMatrix();
    dustMesh.setMatrixAt(i, dummy.matrix);

    tintColor.setHSL(
      0.97 + (Math.random() - 0.5) * 0.04,
      0.24,
      0.72 + Math.random() * 0.16
    );
    dustMesh.setColorAt(i, tintColor);
  }
  dustMesh.instanceMatrix.needsUpdate = true;
  if (dustMesh.instanceColor) dustMesh.instanceColor.needsUpdate = true;
  dustMesh.computeBoundingSphere();
  group.add(dustMesh);

  // 6. Instanced Mood Rain Streaks (140 subtle silver-rose streaks shown on 'rain' mood)
  const rainCount = 140;
  const rainGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.42, 4);
  geometries.push(rainGeo);
  const rainMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#c9b5bb"),
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  localMaterials.push(rainMat);
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;

  const rainSeeds: ParticleSeed[] = [];
  for (let i = 0; i < rainCount; i++) {
    const r = 1.4 + Math.random() * 12.0;
    const theta = Math.random() * Math.PI * 2;
    rainSeeds.push({
      baseX: Math.cos(theta) * r,
      baseY: Math.random() * 9.0,
      baseZ: Math.sin(theta) * r - 4.0,
      speed: 4.5 + Math.random() * 2.5,
      phase: Math.random() * 10,
      scale: 0.7 + Math.random() * 0.6,
    });
  }
  group.add(rainMesh);

  // 7. Instanced Drifting Manuscript Sheets (22 curved floating papers)
  const sheetCount = 22;
  const driftSheetGeo = new THREE.PlaneGeometry(0.42, 0.56, 6, 2);
  const dPos = driftSheetGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    const x = dPos.getX(i);
    dPos.setZ(i, Math.sin((x / 0.21) * Math.PI * 0.5) * 0.05);
  }
  driftSheetGeo.computeVertexNormals();
  geometries.push(driftSheetGeo);

  const driftSheetMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#ece2d7"),
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.86,
  });
  localMaterials.push(driftSheetMat);

  const driftMesh = new THREE.InstancedMesh(
    driftSheetGeo,
    driftSheetMat,
    sheetCount
  );
  driftMesh.frustumCulled = false;

  const sheetSeeds: ParticleSeed[] = [];
  for (let i = 0; i < sheetCount; i++) {
    const r = 3.5 + Math.random() * 9.5;
    const theta = (i / sheetCount) * Math.PI * 2;
    sheetSeeds.push({
      baseX: Math.cos(theta) * r,
      baseY: 2.6 + Math.random() * 4.2,
      baseZ: Math.sin(theta) * r - 4.0,
      speed: 0.18 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      scale: 0.85 + Math.random() * 0.35,
    });
  }
  group.add(driftMesh);

  let rainAlpha = 0;

  const update = (elapsed: number, mood: MoodEffect, candleWarmth = 1) => {
    const emberLift = mood === "embers" ? 0.55 : mood === "dawn" ? 0.35 : 0;
    flameMesh.scale.set(
      0.85 + candleWarmth * 0.25,
      (0.75 + candleWarmth * 0.45) * (0.94 + Math.sin(elapsed * 9.3) * 0.08),
      0.85 + candleWarmth * 0.25
    );
    flameMesh.visible = candleWarmth > 0.08;

    for (let i = 0; i < dustCount; i++) {
      const s = dustSeeds[i];
      const yCycle =
        mood === "embers"
          ? ((s.baseY + elapsed * s.speed * 0.9) % 7.2) + 0.3
          : s.baseY + Math.cos(elapsed * s.speed * 0.8 + s.phase) * 0.35;
      dummy.position.set(
        s.baseX + Math.sin(elapsed * s.speed + s.phase) * 0.28,
        yCycle,
        s.baseZ + Math.cos(elapsed * s.speed * 0.6 + s.phase) * 0.25
      );
      dummy.rotation.set(elapsed * 0.3 + s.phase, elapsed * 0.4, 0);
      dummy.scale.setScalar(s.scale * (1 + emberLift * 0.22));
      dummy.updateMatrix();
      dustMesh.setMatrixAt(i, dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;

    // Smoothly fade rain in/out when poem mood is 'rain'
    const targetRain = mood === "rain" ? 0.34 : 0;
    rainAlpha = THREE.MathUtils.lerp(rainAlpha, targetRain, 0.06);
    rainMat.opacity = rainAlpha;
    rainMesh.visible = rainAlpha > 0.01;
    if (rainMesh.visible) {
      for (let i = 0; i < rainCount; i++) {
        const s = rainSeeds[i];
        const y = 8.5 - ((s.baseY + elapsed * s.speed + s.phase) % 8.5);
        dummy.position.set(s.baseX, y, s.baseZ);
        dummy.rotation.set(0, 0, 0.08);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    for (let i = 0; i < sheetCount; i++) {
      const s = sheetSeeds[i];
      dummy.position.set(
        s.baseX + Math.sin(elapsed * s.speed + s.phase) * 0.45,
        s.baseY + Math.sin(elapsed * s.speed * 1.1 + s.phase) * 0.32,
        s.baseZ + Math.cos(elapsed * s.speed + s.phase) * 0.45
      );
      dummy.rotation.set(
        0.4 + Math.sin(elapsed * 0.4 + s.phase) * 0.22,
        elapsed * 0.12 + s.phase,
        Math.cos(elapsed * 0.35 + s.phase) * 0.18
      );
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      driftMesh.setMatrixAt(i, dummy.matrix);
    }
    driftMesh.instanceMatrix.needsUpdate = true;
  };

  update(0, "motes");
  driftMesh.computeBoundingSphere();

  const deskFocusPosition = new THREE.Vector3(0, 1.35, -11.4);
  const deskCameraPosition = new THREE.Vector3(0.4, 2.45, -7.85);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    localMaterials.forEach((m) => m.dispose());
    localTextures.forEach((t) => t.dispose());
  };

  return {
    group,
    deskFocusPosition,
    deskCameraPosition,
    studyProxies,
    update,
    dispose,
  };
}
