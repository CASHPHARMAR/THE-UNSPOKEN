import * as THREE from "three";

export interface UnspokenMaterials {
  roseBronze: THREE.MeshPhysicalMaterial;
  antiqueBrass: THREE.MeshStandardMaterial;
  satinRibbon: THREE.MeshPhysicalMaterial;
  obsidianStone: THREE.MeshStandardMaterial;
  travertineAccent: THREE.MeshStandardMaterial;
  archStone: THREE.MeshStandardMaterial;
  inkGlass: THREE.MeshPhysicalMaterial;
  darkInk: THREE.MeshStandardMaterial;
  waxSeal: THREE.MeshPhysicalMaterial;
  dustParticle: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createUnspokenMaterials(
  isSoftwareGl: boolean,
  floorTex: THREE.CanvasTexture
): UnspokenMaterials {
  // Unified signature logo rose-champagne metallic finish
  const roseBronze = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#dfa69e"),
    metalness: 0.9,
    roughness: 0.2,
    anisotropy: 0.75,
    clearcoat: 0.35,
    clearcoatRoughness: 0.24,
    emissive: new THREE.Color("#3b1d1d"),
    emissiveIntensity: 0.2,
  });

  const antiqueBrass = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e6bdb3"),
    metalness: 0.88,
    roughness: 0.24,
    emissive: new THREE.Color("#331b1a"),
    emissiveIntensity: 0.16,
  });

  const satinRibbon = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#b97b79"),
    roughness: 0.42,
    metalness: 0.05,
    sheen: 0.95,
    sheenRoughness: 0.3,
    sheenColor: new THREE.Color("#f3d7ce"),
    side: THREE.DoubleSide,
  });

  const obsidianStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#181113"),
    map: floorTex,
    roughness: 0.5,
    metalness: 0.08,
  });

  const travertineAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#25191c"),
    roughness: 0.72,
    metalness: 0.05,
  });

  const archStone = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#1c1316"),
    roughness: 0.78,
    metalness: 0.04,
  });

  const inkGlass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#ead2cc"),
    metalness: 0.0,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.9,
    transparent: true,
    opacity: isSoftwareGl ? 0.45 : 1.0,
    ior: 1.54,
    thickness: 0.8,
    attenuationColor: new THREE.Color("#2f1a1c"),
    attenuationDistance: 1.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const darkInk = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#120a0d"),
    roughness: 0.12,
    metalness: 0.18,
  });

  const waxSeal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#b87574"),
    roughness: 0.34,
    metalness: 0.05,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  });

  const dustParticle = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#e8c1b6"),
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });

  const dispose = () => {
    roseBronze.dispose();
    antiqueBrass.dispose();
    satinRibbon.dispose();
    obsidianStone.dispose();
    travertineAccent.dispose();
    archStone.dispose();
    inkGlass.dispose();
    darkInk.dispose();
    waxSeal.dispose();
    dustParticle.dispose();
  };

  return {
    roseBronze,
    antiqueBrass,
    satinRibbon,
    obsidianStone,
    travertineAccent,
    archStone,
    inkGlass,
    darkInk,
    waxSeal,
    dustParticle,
    dispose,
  };
}
