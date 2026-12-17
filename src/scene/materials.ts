import * as THREE from 'three';
import { VillageTextures } from './textures';

export interface VillageMaterials {
  grass: THREE.MeshStandardMaterial;
  road: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  bambooWall: THREE.MeshStandardMaterial;
  plasterWhite: THREE.MeshStandardMaterial;
  plasterCream: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  stonePlinth: THREE.MeshStandardMaterial;
  brickRed: THREE.MeshStandardMaterial;
  metalBrass: THREE.MeshStandardMaterial;
  metalSteel: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  paddySoil: THREE.MeshStandardMaterial;
  batik: THREE.MeshStandardMaterial;
  plumbob: THREE.MeshPhysicalMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createVillageMaterials(textures: VillageTextures, isSoftwareGl: boolean): VillageMaterials {
  const grass = new THREE.MeshStandardMaterial({
    map: textures.grass,
    roughness: 0.94,
    metalness: 0.0,
  });

  const road = new THREE.MeshStandardMaterial({
    map: textures.dirtPath,
    roughness: 0.9,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roofTile = new THREE.MeshStandardMaterial({
    map: textures.roofTile,
    roughness: 0.56,
    metalness: 0.05,
  });

  const bambooWall = new THREE.MeshStandardMaterial({
    map: textures.bambooWall,
    roughness: 0.85,
    metalness: 0.0,
  });

  const plasterWhite = new THREE.MeshStandardMaterial({
    color: 0xf5f0e1,
    roughness: 0.82,
    metalness: 0.0,
  });

  const plasterCream = new THREE.MeshStandardMaterial({
    color: 0xf3e5c8,
    roughness: 0.84,
    metalness: 0.0,
  });

  const woodDark = new THREE.MeshStandardMaterial({
    map: textures.woodPlank,
    roughness: 0.72,
    metalness: 0.04,
  });

  const woodLight = new THREE.MeshStandardMaterial({
    color: 0xc28f57,
    roughness: 0.76,
    metalness: 0.02,
  });

  const stonePlinth = new THREE.MeshStandardMaterial({
    color: 0x6c7278,
    roughness: 0.88,
    metalness: 0.05,
  });

  const brickRed = new THREE.MeshStandardMaterial({
    color: 0xa4452b,
    roughness: 0.8,
    metalness: 0.04,
  });

  const metalBrass = new THREE.MeshStandardMaterial({
    color: 0xe6b84c,
    roughness: 0.24,
    metalness: 0.88,
  });

  const metalSteel = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.85,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.05,
    roughness: 0.15,
    metalness: 0.2,
  });

  const water = new THREE.MeshStandardMaterial({
    color: 0x2a889e,
    roughness: 0.14,
    metalness: 0.35,
  });

  const paddySoil = new THREE.MeshStandardMaterial({
    color: 0x6a5338,
    roughness: 0.94,
    metalness: 0.0,
  });

  const batik = new THREE.MeshStandardMaterial({
    map: textures.batikShirt,
    roughness: 0.78,
    metalness: 0.0,
  });

  const plumbob = new THREE.MeshPhysicalMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.45,
    transparent: true,
    opacity: isSoftwareGl ? 0.92 : 1.0,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  const all = [
    grass,
    road,
    roofTile,
    bambooWall,
    plasterWhite,
    plasterCream,
    woodDark,
    woodLight,
    stonePlinth,
    brickRed,
    metalBrass,
    metalSteel,
    windowGlow,
    water,
    paddySoil,
    batik,
    plumbob,
    contactShadow,
  ];

  return {
    grass,
    road,
    roofTile,
    bambooWall,
    plasterWhite,
    plasterCream,
    woodDark,
    woodLight,
    stonePlinth,
    brickRed,
    metalBrass,
    metalSteel,
    windowGlow,
    water,
    paddySoil,
    batik,
    plumbob,
    contactShadow,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
