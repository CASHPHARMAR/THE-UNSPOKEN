import * as THREE from "three";
import type { PoemItem } from "../../data/poems";
import {
  createContactShadowTexture,
  createPoemSpreadTexture,
} from "../proceduralTextures";
import type { UnspokenMaterials } from "../materials";

export interface PoemFolioHandle {
  poem: PoemItem;
  group: THREE.Group;
  folioFloatingGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  focusPosition: THREE.Vector3;
  cameraPosition: THREE.Vector3;
  setHoverState: (hovered: boolean, selected: boolean, elapsed: number) => void;
  dispose: () => void;
}

export function createPoemFolio(
  poem: PoemItem,
  index: number,
  worldPos: THREE.Vector3,
  yawRotation: number,
  maxAniso: number,
  mats: UnspokenMaterials
): PoemFolioHandle {
  const group = new THREE.Group();
  group.position.copy(worldPos);
  group.rotation.y = yawRotation;

  const geometries: THREE.BufferGeometry[] = [];
  const leftTex = createPoemSpreadTexture(poem, "left", maxAniso);
  const rightTex = createPoemSpreadTexture(poem, "right", maxAniso);
  const shadowTex = createContactShadowTexture();

  const coverMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#1a1518"),
    roughness: 0.72,
    metalness: 0.08,
  });

  const leftMat = new THREE.MeshStandardMaterial({
    map: leftTex,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const rightMat = new THREE.MeshStandardMaterial({
    map: rightTex,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#c99ea3"),
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  // 1. Soft contact shadow flush on floor
  const shadowGeo = new THREE.PlaneGeometry(1.75, 1.75);
  shadowGeo.rotateX(-Math.PI / 2);
  geometries.push(shadowGeo);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.012;
  group.add(shadowMesh);

  // 2. Sculpted stone pedestal base (bottom-center grounded at y = 0)
  const plinthPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.46, 0.08),
    new THREE.Vector2(0.36, 0.12),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0.24, 0.82),
    new THREE.Vector2(0.31, 0.92),
    new THREE.Vector2(0.31, 0.98),
    new THREE.Vector2(0.0, 0.98),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPoints, 24);
  geometries.push(plinthGeo);
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.obsidianStone);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // 3. Rose-bronze collar ring on pedestal top
  const collarGeo = new THREE.TorusGeometry(0.31, 0.016, 12, 32);
  collarGeo.rotateX(Math.PI / 2);
  geometries.push(collarGeo);
  const collarMesh = new THREE.Mesh(collarGeo, mats.roseBronze);
  collarMesh.position.y = 0.98;
  group.add(collarMesh);

  // 4. Subtle hover halo ring around folio cradle
  const haloGeo = new THREE.RingGeometry(0.42, 0.48, 36);
  haloGeo.rotateX(-Math.PI / 2);
  geometries.push(haloGeo);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.y = 1.005;
  group.add(haloMesh);

  // 5. Floating Folio Cradle Group (gently levitates above pedestal)
  const folioFloatingGroup = new THREE.Group();
  folioFloatingGroup.position.set(0, 1.48, 0);
  folioFloatingGroup.rotation.x = -0.34;
  group.add(folioFloatingGroup);

  // Brass cradle bar & spine pin
  const cradleBarGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.56, 12);
  cradleBarGeo.rotateZ(Math.PI / 2);
  geometries.push(cradleBarGeo);
  const cradleBar = new THREE.Mesh(cradleBarGeo, mats.antiqueBrass);
  cradleBar.position.set(0, -0.45, -0.02);
  folioFloatingGroup.add(cradleBar);

  // Leather folio backing wings
  const wingW = 0.82;
  const wingH = 1.08;
  const wingGeo = new THREE.BoxGeometry(wingW, wingH, 0.024);
  geometries.push(wingGeo);

  const leftWing = new THREE.Mesh(wingGeo, coverMat);
  leftWing.position.set(-wingW / 2 - 0.01, 0, -0.03);
  leftWing.rotation.y = 0.14;
  leftWing.castShadow = true;
  folioFloatingGroup.add(leftWing);

  const rightWing = new THREE.Mesh(wingGeo, coverMat);
  rightWing.position.set(wingW / 2 + 0.01, 0, -0.03);
  rightWing.rotation.y = -0.14;
  rightWing.castShadow = true;
  folioFloatingGroup.add(rightWing);

  // Curved Left & Right Parchment Spreads
  const pageW = 0.76;
  const pageH = 1.02;

  const makeCurvedWing = (isLeft: boolean) => {
    const pGeo = new THREE.PlaneGeometry(pageW, pageH, 16, 4);
    const pos = pGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const norm = (x + pageW / 2) / pageW; // 0..1
      const arch = Math.sin(norm * Math.PI) * 0.035;
      pos.setZ(i, arch);
    }
    pGeo.computeVertexNormals();
    geometries.push(pGeo);
    const mesh = new THREE.Mesh(pGeo, isLeft ? leftMat : rightMat);
    mesh.position.set(isLeft ? -pageW / 2 - 0.015 : pageW / 2 + 0.015, 0, 0.01);
    mesh.rotation.y = isLeft ? 0.14 : -0.14;
    mesh.receiveShadow = true;
    return mesh;
  };

  folioFloatingGroup.add(makeCurvedWing(true));
  folioFloatingGroup.add(makeCurvedWing(false));

  // Spine brass medallion at center
  const pinGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.06, 12);
  geometries.push(pinGeo);
  const spinePin = new THREE.Mesh(pinGeo, mats.roseBronze);
  spinePin.position.set(0, 0, 0.015);
  folioFloatingGroup.add(spinePin);

  // 6. Invisible simplified raycast proxy on Layer 1
  const proxyGeo = new THREE.BoxGeometry(1.75, 1.35, 0.75);
  geometries.push(proxyGeo);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.set(0, 1.48, 0);
  hitProxy.layers.set(1);
  hitProxy.userData.poemId = poem.id;
  group.add(hitProxy);

  // Compute world-space camera focus & ideal camera vantage point
  group.updateMatrixWorld(true);
  const focusPosition = new THREE.Vector3(0, 1.5, 0).applyMatrix4(group.matrixWorld);
  const forward = new THREE.Vector3(0, 0.35, 2.25).applyQuaternion(group.quaternion);
  const cameraPosition = focusPosition.clone().add(forward);

  let currentLift = 0;

  const setHoverState = (hovered: boolean, selected: boolean, elapsed: number) => {
    const targetLift = selected ? 0.14 : hovered ? 0.09 : 0.0;
    currentLift = THREE.MathUtils.lerp(currentLift, targetLift, 0.1);

    const idleBob = Math.sin(elapsed * 1.1 + index * 1.05) * 0.032;
    folioFloatingGroup.position.y = 1.48 + idleBob + currentLift;
    folioFloatingGroup.rotation.z = Math.sin(elapsed * 0.65 + index) * 0.015;

    const targetOpacity = selected ? 0.72 : hovered ? 0.48 : 0.16;
    haloMat.opacity = THREE.MathUtils.lerp(haloMat.opacity, targetOpacity, 0.12);
    const scale = selected ? 1.12 : hovered ? 1.06 : 1.0;
    haloMesh.scale.setScalar(THREE.MathUtils.lerp(haloMesh.scale.x, scale, 0.12));
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    coverMat.dispose();
    leftMat.dispose();
    rightMat.dispose();
    haloMat.dispose();
    shadowMat.dispose();
    proxyMat.dispose();
    leftTex.dispose();
    rightTex.dispose();
    shadowTex.dispose();
  };

  return {
    poem,
    group,
    folioFloatingGroup,
    hitProxy,
    focusPosition,
    cameraPosition,
    setHoverState,
    dispose,
  };
}
