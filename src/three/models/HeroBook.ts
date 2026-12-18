import * as THREE from "three";
import type { PoemItem } from "../../data/poems";
import {
  createGildedEdgeTexture,
  createHeroSpreadPageTexture,
  createLeatherCoverTextures,
  paintHeroSpreadPageCanvas,
} from "../proceduralTextures";
import type { UnspokenMaterials } from "../materials";

export interface HeroBookController {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  setOpenProgress: (progress: number, elapsed: number, delta?: number) => void;
  setFeaturedPoem: (poem: PoemItem, animateFlip?: boolean) => void;
  setManualFlipProgress: (t: number | null, completeFlip?: boolean) => void;
  dispose: () => void;
}

function createBeveledBoardGeometry(
  width: number,
  height: number,
  depth: number,
  bevel: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const r = 0.03;
  shape.moveTo(0, r);
  shape.lineTo(0, height - r);
  shape.quadraticCurveTo(0, height, r, height);
  shape.lineTo(width - r, height);
  shape.quadraticCurveTo(width, height, width, height - r);
  shape.lineTo(width, r);
  shape.quadraticCurveTo(width, 0, width - r, 0);
  shape.lineTo(r, 0);
  shape.quadraticCurveTo(0, 0, 0, r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    steps: 1,
  });

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(
      i,
      THREE.MathUtils.clamp(x / width, 0, 1),
      THREE.MathUtils.clamp(y / height, 0, 1)
    );
  }
  uv.needsUpdate = true;
  return geo;
}

function createCurvedPageGeometry(
  width: number,
  height: number,
  segX = 24,
  segY = 4
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  geo.translate(width / 2, 0, 0);
  return geo;
}

export function createHeroBook(
  maxAniso: number,
  mats: UnspokenMaterials
): HeroBookController {
  const group = new THREE.Group();
  const bookPivot = new THREE.Group();
  group.add(bookPivot);

  const bookW = 1.48;
  const bookH = 2.02;
  const coverThick = 0.045;
  const blockThick = 0.24;

  const leather = createLeatherCoverTextures(maxAniso);
  const gildedTex = createGildedEdgeTexture(maxAniso);
  const leftSpreadTex = createHeroSpreadPageTexture("left", maxAniso);
  const rightSpreadTex = createHeroSpreadPageTexture("right", maxAniso);

  const frontCoverMat = new THREE.MeshStandardMaterial({
    map: leather.coverMap,
    bumpMap: leather.bumpMap,
    bumpScale: 0.012,
    roughness: 0.68,
    metalness: 0.08,
  });

  const backCoverMat = new THREE.MeshStandardMaterial({
    map: leather.backMap,
    bumpMap: leather.bumpMap,
    bumpScale: 0.012,
    roughness: 0.7,
    metalness: 0.06,
  });

  const endpaperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2b2123"),
    roughness: 0.88,
    metalness: 0.02,
  });

  const gildedBlockMat = new THREE.MeshStandardMaterial({
    map: gildedTex,
    roughness: 0.76,
    metalness: 0.14,
  });

  const leftPageMat = new THREE.MeshStandardMaterial({
    map: leftSpreadTex,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const rightPageMat = new THREE.MeshStandardMaterial({
    map: rightSpreadTex,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const turningPageMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#f2ebe2"),
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const geometries: THREE.BufferGeometry[] = [];

  // 1. Back cover board
  const boardGeo = createBeveledBoardGeometry(bookW, bookH, coverThick, 0.008);
  boardGeo.translate(0, -bookH / 2, 0);
  geometries.push(boardGeo);

  const backCover = new THREE.Mesh(boardGeo, backCoverMat);
  backCover.position.z = -blockThick / 2 - coverThick;
  backCover.castShadow = true;
  backCover.receiveShadow = true;
  bookPivot.add(backCover);

  // 2. Spine cylinder & 4 raised binding ribs
  const spineRadius = blockThick / 2 + coverThick * 0.9;
  const spineGeo = new THREE.CylinderGeometry(
    spineRadius,
    spineRadius,
    bookH + 0.02,
    24,
    1,
    false,
    Math.PI * 0.5,
    Math.PI
  );
  geometries.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, backCoverMat);
  spineMesh.position.set(0.01, 0, 0);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  bookPivot.add(spineMesh);

  const ribGeo = new THREE.TorusGeometry(
    spineRadius + 0.008,
    0.016,
    10,
    20,
    Math.PI
  );
  geometries.push(ribGeo);
  for (const ry of [-0.68, -0.24, 0.24, 0.68]) {
    const rib = new THREE.Mesh(ribGeo, mats.roseBronze);
    rib.position.set(0.01, ry, 0);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = Math.PI / 2;
    bookPivot.add(rib);
  }

  // 3. Right gilded page block
  const blockW = bookW - 0.06;
  const blockH = bookH - 0.08;
  const rightBlockGeo = new THREE.BoxGeometry(blockW, blockH, blockThick * 0.52);
  rightBlockGeo.translate(blockW / 2 + 0.02, 0, 0);
  geometries.push(rightBlockGeo);

  const rightBlock = new THREE.Mesh(rightBlockGeo, gildedBlockMat);
  rightBlock.position.z = -blockThick * 0.24;
  rightBlock.castShadow = true;
  rightBlock.receiveShadow = true;
  bookPivot.add(rightBlock);

  // 4. Right opened page sheet
  const pageW = blockW - 0.01;
  const pageH = blockH - 0.01;
  const rightPageGeo = createCurvedPageGeometry(pageW, pageH, 20, 4);
  const rPos = rightPageGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const t = x / pageW;
    rPos.setZ(i, Math.sin(t * Math.PI) * 0.045);
  }
  rightPageGeo.computeVertexNormals();
  geometries.push(rightPageGeo);

  const rightPage = new THREE.Mesh(rightPageGeo, rightPageMat);
  rightPage.position.set(0.02, 0, 0.032);
  rightPage.receiveShadow = true;
  bookPivot.add(rightPage);

  // 5. Front cover hinge group
  const frontHinge = new THREE.Group();
  frontHinge.position.set(0, 0, 0);
  bookPivot.add(frontHinge);

  const frontCover = new THREE.Mesh(boardGeo, frontCoverMat);
  frontCover.position.z = blockThick / 2 + 0.008;
  frontCover.castShadow = true;
  frontCover.receiveShadow = true;
  frontHinge.add(frontCover);

  const endpaperGeo = new THREE.PlaneGeometry(blockW, blockH);
  geometries.push(endpaperGeo);
  const frontEndpaper = new THREE.Mesh(endpaperGeo, endpaperMat);
  frontEndpaper.position.set(bookW / 2, 0, blockThick / 2 + 0.002);
  frontEndpaper.rotation.y = Math.PI;
  frontHinge.add(frontEndpaper);

  const cornerGeo = new THREE.BoxGeometry(0.11, 0.11, coverThick + 0.022);
  geometries.push(cornerGeo);
  const topCorner = new THREE.Mesh(cornerGeo, mats.roseBronze);
  topCorner.position.set(
    bookW - 0.04,
    bookH / 2 - 0.04,
    blockThick / 2 + coverThick * 0.6
  );
  frontHinge.add(topCorner);

  const botCorner = new THREE.Mesh(cornerGeo, mats.roseBronze);
  botCorner.position.set(
    bookW - 0.04,
    -bookH / 2 + 0.04,
    blockThick / 2 + coverThick * 0.6
  );
  frontHinge.add(botCorner);

  const leftBlockGeo = new THREE.BoxGeometry(blockW, blockH, blockThick * 0.42);
  leftBlockGeo.translate(blockW / 2 + 0.02, 0, 0);
  geometries.push(leftBlockGeo);
  const leftBlock = new THREE.Mesh(leftBlockGeo, gildedBlockMat);
  leftBlock.position.z = blockThick * 0.22;
  leftBlock.castShadow = true;
  leftBlock.receiveShadow = true;
  frontHinge.add(leftBlock);

  const leftPageGeo = createCurvedPageGeometry(pageW, pageH, 20, 4);
  const lPos = leftPageGeo.attributes.position;
  for (let i = 0; i < lPos.count; i++) {
    const x = lPos.getX(i);
    const t = x / pageW;
    lPos.setZ(i, -Math.sin(t * Math.PI) * 0.045);
  }
  leftPageGeo.computeVertexNormals();
  geometries.push(leftPageGeo);

  const leftPage = new THREE.Mesh(leftPageGeo, leftPageMat);
  leftPage.rotation.y = Math.PI;
  leftPage.position.set(0.02 + pageW, 0, -0.005);
  leftPage.receiveShadow = true;
  frontHinge.add(leftPage);

  // 6. Animated turning parchment sheets (3 scroll-driven + 1 interactive flip sheet)
  const turningSheets: {
    pivot: THREE.Group;
    geo: THREE.PlaneGeometry;
    basePositions: Float32Array;
  }[] = [];

  for (let s = 0; s < 3; s++) {
    const sheetPivot = new THREE.Group();
    sheetPivot.position.set(0.02, 0, 0.02 + s * 0.006);
    bookPivot.add(sheetPivot);

    const sheetGeo = createCurvedPageGeometry(pageW, pageH, 24, 4);
    geometries.push(sheetGeo);
    const basePositions = new Float32Array(
      sheetGeo.attributes.position.array as Float32Array
    );

    const sheetMesh = new THREE.Mesh(sheetGeo, turningPageMat);
    sheetMesh.castShadow = true;
    sheetPivot.add(sheetMesh);

    turningSheets.push({ pivot: sheetPivot, geo: sheetGeo, basePositions });
  }

  // Dedicated interactive page-turn sheet
  const interactivePivot = new THREE.Group();
  interactivePivot.position.set(0.02, 0, 0.042);
  interactivePivot.visible = false;
  bookPivot.add(interactivePivot);
  const interactiveGeo = createCurvedPageGeometry(pageW, pageH, 24, 4);
  geometries.push(interactiveGeo);
  const interactiveBase = new Float32Array(
    interactiveGeo.attributes.position.array as Float32Array
  );
  const interactiveMesh = new THREE.Mesh(interactiveGeo, turningPageMat);
  interactiveMesh.castShadow = true;
  interactivePivot.add(interactiveMesh);

  let interactiveFlipT = -1; // -1 inactive, 0..1 active
  let manualDragFlipT: number | null = null;

  // Interactive Layer 1 proxy covering the Hero Book spreads for drag-to-flip
  const heroProxyGeo = new THREE.BoxGeometry(3.1, 2.25, 0.7);
  geometries.push(heroProxyGeo);
  const heroProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(heroProxyGeo, heroProxyMat);
  hitProxy.position.set(0, 1.32, 0.08);
  hitProxy.layers.set(1);
  hitProxy.userData.isHeroBook = true;
  group.add(hitProxy);

  // 7. Satin ribbon bookmark
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, -0.2, 0.03),
    new THREE.Vector3(0.18, -0.95, 0.09),
    new THREE.Vector3(0.24, -1.24, 0.16),
    new THREE.Vector3(0.32, -1.42, 0.22),
  ]);
  const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 24, 0.022, 6, false);
  ribbonGeo.scale(1.6, 1, 0.25);
  geometries.push(ribbonGeo);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, mats.satinRibbon);
  ribbonMesh.castShadow = true;
  bookPivot.add(ribbonMesh);

  const setFeaturedPoem = (poem: PoemItem, animateFlip = true) => {
    paintHeroSpreadPageCanvas(
      leftSpreadTex.image as HTMLCanvasElement,
      "left",
      poem
    );
    leftSpreadTex.needsUpdate = true;

    paintHeroSpreadPageCanvas(
      rightSpreadTex.image as HTMLCanvasElement,
      "right",
      poem
    );
    rightSpreadTex.needsUpdate = true;

    if (animateFlip) {
      manualDragFlipT = null;
      interactiveFlipT = 0;
    }
  };

  const setManualFlipProgress = (t: number | null, completeFlip = false) => {
    if (t === null) {
      if (completeFlip && manualDragFlipT !== null && manualDragFlipT > 0.25) {
        interactiveFlipT = manualDragFlipT;
      }
      manualDragFlipT = null;
      return;
    }
    manualDragFlipT = THREE.MathUtils.clamp(t, 0.01, 0.99);
    interactiveFlipT = -1;
  };

  const setOpenProgress = (progress: number, elapsed: number, delta = 0.016) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const openEase = THREE.MathUtils.smoothstep(p, 0.08, 0.85);

    frontHinge.rotation.y = -openEase * Math.PI * 0.91;
    bookPivot.position.x = THREE.MathUtils.lerp(-bookW * 0.5, 0.0, openEase);

    const hoverBob = Math.sin(elapsed * 1.15) * 0.045;
    bookPivot.position.y = 1.32 + hoverBob;
    bookPivot.rotation.x = THREE.MathUtils.lerp(-0.18, -0.34, openEase);
    bookPivot.rotation.y =
      THREE.MathUtils.lerp(-0.28, 0.06, openEase) +
      Math.sin(elapsed * 0.55) * 0.035;
    bookPivot.rotation.z = THREE.MathUtils.lerp(0.04, 0.0, openEase);

    turningSheets.forEach((sheet, idx) => {
      const start = 0.22 + idx * 0.16;
      const end = start + 0.34;
      const localT = THREE.MathUtils.clamp((p - start) / (end - start), 0, 1);
      const smoothT = THREE.MathUtils.smoothstep(localT, 0, 1);

      sheet.pivot.rotation.y = -smoothT * Math.PI * 0.9;
      sheet.pivot.visible = localT > 0.005 && localT < 0.995;

      const curlAmp = Math.sin(smoothT * Math.PI) * 0.26;
      const pos = sheet.geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = sheet.basePositions[i * 3];
        const bz = sheet.basePositions[i * 3 + 2];
        const normX = bx / pageW;
        const bend = Math.sin(normX * Math.PI * 1.1) * curlAmp;
        pos.setZ(i, bz + bend);
      }
      pos.needsUpdate = true;
      sheet.geo.computeVertexNormals();
    });

    // Interactive page-turn animation (manual drag or triggered flip)
    if (manualDragFlipT !== null) {
      const smoothT = THREE.MathUtils.smoothstep(manualDragFlipT, 0, 1);
      interactivePivot.visible = true;
      interactivePivot.rotation.y = -smoothT * Math.PI * 0.9;
      const curlAmp = Math.sin(smoothT * Math.PI) * 0.28;
      const pos = interactiveGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = interactiveBase[i * 3];
        const bz = interactiveBase[i * 3 + 2];
        pos.setZ(i, bz + Math.sin((bx / pageW) * Math.PI * 1.1) * curlAmp);
      }
      pos.needsUpdate = true;
      interactiveGeo.computeVertexNormals();
    } else if (interactiveFlipT >= 0) {
      interactiveFlipT += delta * 1.45;
      if (interactiveFlipT >= 1) {
        interactiveFlipT = -1;
        interactivePivot.visible = false;
      } else {
        const smoothT = THREE.MathUtils.smoothstep(interactiveFlipT, 0, 1);
        interactivePivot.visible = true;
        interactivePivot.rotation.y = -smoothT * Math.PI * 0.9;
        const curlAmp = Math.sin(smoothT * Math.PI) * 0.28;
        const pos = interactiveGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const bx = interactiveBase[i * 3];
          const bz = interactiveBase[i * 3 + 2];
          pos.setZ(i, bz + Math.sin((bx / pageW) * Math.PI * 1.1) * curlAmp);
        }
        pos.needsUpdate = true;
        interactiveGeo.computeVertexNormals();
      }
    } else {
      interactivePivot.visible = false;
    }
  };

  setOpenProgress(0, 0);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    frontCoverMat.dispose();
    backCoverMat.dispose();
    endpaperMat.dispose();
    gildedBlockMat.dispose();
    leftPageMat.dispose();
    rightPageMat.dispose();
    turningPageMat.dispose();
    heroProxyMat.dispose();
    leather.dispose();
    gildedTex.dispose();
    leftSpreadTex.dispose();
    rightSpreadTex.dispose();
  };

  return {
    group,
    hitProxy,
    setOpenProgress,
    setFeaturedPoem,
    setManualFlipProgress,
    dispose,
  };
}
