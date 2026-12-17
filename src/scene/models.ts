import * as THREE from 'three';
import { BuildingInfo, FacilityId } from '../types/game';
import { VillageMaterials } from './materials';
import { VillageTextures } from './textures';

export interface CharacterRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  plumbob?: THREE.Mesh;
  selectionRing: THREE.Mesh;
  wishBadge?: THREE.Mesh;
}

export interface CharacterOptions {
  isPlayer?: boolean;
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  hatType: 'none' | 'caping' | 'peci' | 'hijab' | 'topi';
}

export function createCharacterGroup(
  opts: CharacterOptions,
  materials: VillageMaterials,
): CharacterRig {
  const group = new THREE.Group();

  // Contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    materials.contactShadow,
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  group.add(shadowPlane);

  // Selection ring on ground
  const ringMat = new THREE.MeshBasicMaterial({
    color: opts.isPlayer ? 0x22c55e : 0xfacc15,
    transparent: true,
    opacity: opts.isPlayer ? 0.65 : 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 28), ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  group.add(selectionRing);

  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinColor, roughness: 0.72 });
  const shirtMat = opts.isPlayer
    ? materials.batik
    : new THREE.MeshStandardMaterial({ color: opts.shirtColor, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsColor, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairColor, roughness: 0.8 });

  // Legs (pivot at hip y = 0.58)
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.58, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.2), pantsMat);
    legMesh.position.y = -0.24;
    legMesh.castShadow = true;
    legPivot.add(legMesh);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.27), shoeMat);
    shoe.position.set(0, -0.52, 0.03);
    shoe.castShadow = true;
    legPivot.add(shoe);
    return legPivot;
  };

  const leftLeg = makeLeg(-0.12);
  const rightLeg = makeLeg(0.12);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.56, 0.28), shirtMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Collar accent
  const collar = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.07, 0.29),
    new THREE.MeshStandardMaterial({ color: opts.isPlayer ? 0xfbbf24 : 0xffffff, roughness: 0.7 }),
  );
  collar.position.y = 1.13;
  bodyPivot.add(collar);

  // Arms (pivot at shoulder y = 1.08)
  const makeArm = (xOffset: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.08, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.28, 0.17), shirtMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;
    armPivot.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.14), skinMat);
    forearm.position.y = -0.37;
    forearm.castShadow = true;
    armPivot.add(forearm);
    return armPivot;
  };

  const leftArm = makeArm(-0.33);
  const rightArm = makeArm(0.33);
  bodyPivot.add(leftArm, rightArm);

  // Head group (pivot at neck y = 1.18)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.18, 0);
  bodyPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.34), skinMat);
  head.position.y = 0.2;
  head.castShadow = true;
  headGroup.add(head);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.03), eyeMat);
  leftEye.position.set(-0.08, 0.22, 0.175);
  const rightEye = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.03), eyeMat);
  rightEye.position.set(0.08, 0.22, 0.175);
  headGroup.add(leftEye, rightEye);

  // Hat / Hair
  if (opts.hatType === 'peci') {
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.16, 0.2), hairMat);
    hairBack.position.set(0, 0.26, -0.09);
    headGroup.add(hairBack);

    const peci = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.16, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.9 }),
    );
    peci.position.set(0, 0.41, 0);
    peci.castShadow = true;
    headGroup.add(peci);
  } else if (opts.hatType === 'caping') {
    const caping = new THREE.Mesh(
      new THREE.ConeGeometry(0.42, 0.24, 12),
      materials.woodLight,
    );
    caping.position.set(0, 0.44, 0);
    caping.castShadow = true;
    headGroup.add(caping);
  } else if (opts.hatType === 'hijab') {
    const hijabMat = new THREE.MeshStandardMaterial({
      color: opts.shirtColor === 0xd97706 ? 0xfef3c7 : 0xa7f3d0,
      roughness: 0.78,
    });
    const hijabTop = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.38), hijabMat);
    hijabTop.position.set(0, 0.32, -0.01);
    const hijabBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.22), hijabMat);
    hijabBack.position.set(0, 0.16, -0.09);
    headGroup.add(hijabTop, hijabBack);
  } else if (opts.hatType === 'topi') {
    const capCrown = new THREE.Mesh(
      new THREE.BoxGeometry(0.37, 0.14, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 }),
    );
    capCrown.position.set(0, 0.39, 0);
    const capVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.04, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.65 }),
    );
    capVisor.position.set(0, 0.34, 0.22);
    headGroup.add(capCrown, capVisor);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.37), hairMat);
    hair.position.set(0, 0.38, -0.01);
    headGroup.add(hair);
  }

  let plumbob: THREE.Mesh | undefined;
  let wishBadge: THREE.Mesh | undefined;

  if (opts.isPlayer) {
    plumbob = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      materials.plumbob,
    );
    plumbob.scale.set(0.82, 1.38, 0.82);
    plumbob.position.set(0, 2.2, 0);
    group.add(plumbob);
  } else {
    // Floating aspiration indicator above villager when they have an unfulfilled wish
    wishBadge = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.6,
        roughness: 0.25,
      }),
    );
    wishBadge.position.set(0, 2.05, 0);
    group.add(wishBadge);
  }

  return {
    group,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    plumbob,
    selectionRing,
    wishBadge,
  };
}

export interface BuildingVisual {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  flagMesh?: THREE.Mesh;
  nightLights: THREE.PointLight[];
  windowMeshes: THREE.Mesh[];
}

export function createBuildingGroup(
  info: BuildingInfo,
  materials: VillageMaterials,
  textures: VillageTextures,
): BuildingVisual {
  const group = new THREE.Group();
  group.position.set(info.position[0], 0, info.position[1]);
  group.rotation.y = info.rotationY;

  const nightLights: THREE.PointLight[] = [];
  const windowMeshes: THREE.Mesh[] = [];

  if (info.type === 'balai_rt') {
    // Stone stepped base
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 5.8), materials.stonePlinth);
    plinth.position.y = 0.225;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    group.add(plinth);

    const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.14, 5.2), materials.plasterCream);
    floorDeck.position.y = 0.52;
    floorDeck.receiveShadow = true;
    group.add(floorDeck);

    // 6 teak pendopo pillars
    const pillarGeo = new THREE.BoxGeometry(0.24, 2.4, 0.24);
    const pillarCoords: [number, number][] = [
      [-2.8, -2.1],
      [0, -2.1],
      [2.8, -2.1],
      [-2.8, 2.1],
      [0, 2.1],
      [2.8, 2.1],
    ];
    pillarCoords.forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(pillarGeo, materials.woodDark);
      pillar.position.set(px, 1.75, pz);
      pillar.castShadow = true;
      group.add(pillar);
    });

    // Back office wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.2, 0.28), materials.plasterWhite);
    backWall.position.set(0, 1.65, -2.15);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    // Meeting table inside pendopo
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.2), materials.woodLight);
    table.position.set(0, 1.15, 0.1);
    table.castShadow = true;
    group.add(table);
    const tableLeg = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.8), materials.woodDark);
    tableLeg.position.set(0, 0.85, 0.1);
    group.add(tableLeg);

    // Lower Joglo roof skirt
    const roofLower = new THREE.Mesh(new THREE.ConeGeometry(5.2, 1.35, 4), materials.roofTile);
    roofLower.position.y = 3.55;
    roofLower.rotation.y = Math.PI / 4;
    roofLower.castShadow = true;
    roofLower.receiveShadow = true;
    group.add(roofLower);

    // Upper Joglo crown
    const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.55, 4), materials.roofTile);
    roofUpper.position.y = 4.65;
    roofUpper.rotation.y = Math.PI / 4;
    roofUpper.castShadow = true;
    group.add(roofUpper);

    // Brass mustaka finial
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 8), materials.metalBrass);
    finial.position.y = 5.6;
    group.add(finial);

    // Signboard BALAI RT 04
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.8, 0.1),
      new THREE.MeshStandardMaterial({ map: textures.signBalai, roughness: 0.5 }),
    );
    signBoard.position.set(0, 2.75, 2.55);
    group.add(signBoard);

    // Flagpole + Indonesian Flag (Merah Putih)
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 5.2, 8), materials.metalSteel);
    pole.position.set(-3.8, 2.6, 2.6);
    pole.castShadow = true;
    group.add(pole);

    const flagGroup = new THREE.Group();
    flagGroup.position.set(-3.8, 4.75, 2.6);
    const flagRed = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 }),
    );
    flagRed.position.set(0.56, 0.17, 0);
    const flagWhite = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.34, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
    );
    flagWhite.position.set(0.56, -0.17, 0);
    flagGroup.add(flagRed, flagWhite);
    group.add(flagGroup);

    const pLight = new THREE.PointLight(0xffd28a, 0, 14, 1.8);
    pLight.position.set(0, 2.6, 0.5);
    group.add(pLight);
    nightLights.push(pLight);

    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 5.5, 6.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitProxy.position.y = 2.75;
    group.add(hitProxy);

    return { group, hitProxy, flagMesh: flagRed, nightLights, windowMeshes };
  }

  if (info.type === 'pos_ronda') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 2.8), materials.woodDark);
    base.position.y = 0.175;
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 2.6), materials.woodLight);
    deck.position.y = 0.4;
    group.add(deck);

    // 4 bamboo posts
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.1, 8);
    [
      [-1.1, -1.1],
      [1.1, -1.1],
      [-1.1, 1.1],
      [1.1, 1.1],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, materials.bambooWall);
      post.position.set(px, 1.45, pz);
      post.castShadow = true;
      group.add(post);
    });

    // Guard bench & back railing
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.65, 0.12), materials.bambooWall);
    rail.position.set(0, 0.8, -1.1);
    group.add(rail);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.6), materials.woodLight);
    bench.position.set(0, 0.72, -0.6);
    group.add(bench);

    // Roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.2, 4), materials.roofTile);
    roof.position.y = 3.05;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // Hanging Kentongan
    const kentongan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.75, 10), materials.woodDark);
    kentongan.position.set(1.22, 1.8, 0.85);
    kentongan.castShadow = true;
    group.add(kentongan);

    // Signboard
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ map: textures.signPosRonda, roughness: 0.5 }),
    );
    sign.position.set(0, 2.32, 1.25);
    group.add(sign);

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 10),
      materials.windowGlow,
    );
    lamp.position.set(0, 2.35, 0);
    group.add(lamp);
    windowMeshes.push(lamp);

    const pLight = new THREE.PointLight(0xffb85c, 0, 10, 1.8);
    pLight.position.set(0, 2.2, 0.4);
    group.add(pLight);
    nightLights.push(pLight);

    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.8, 3.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitProxy.position.y = 1.9;
    group.add(hitProxy);

    return { group, hitProxy, nightLights, windowMeshes };
  }

  if (info.type === 'warung') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 3.8), materials.stonePlinth);
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    group.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.2, 2.6), materials.bambooWall);
    body.position.set(0, 1.4, -0.35);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Serving counter in front
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.7), materials.woodDark);
    counter.position.set(0, 0.75, 1.15);
    counter.castShadow = true;
    group.add(counter);

    // Snack jars (toples kerupuk)
    const jarMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef3c7,
      roughness: 0.15,
      metalness: 0.05,
      transparent: true,
      opacity: 0.85,
    });
    [-0.9, -0.35, 0.35].forEach((jx) => {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10), jarMat);
      jar.position.set(jx, 1.37, 1.15);
      group.add(jar);
    });

    // Patron wooden bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 0.5), materials.woodLight);
    bench.position.set(0, 0.45, 2.05);
    bench.castShadow = true;
    group.add(bench);

    // Awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 0.1, 1.45),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.75 }),
    );
    awning.position.set(0, 2.38, 1.4);
    awning.rotation.x = 0.25;
    awning.castShadow = true;
    group.add(awning);

    // Main roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 4), materials.roofTile);
    roof.position.set(0, 3.2, -0.2);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);

    // Signboard
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.7, 0.08),
      new THREE.MeshStandardMaterial({ map: textures.signWarung, roughness: 0.48 }),
    );
    sign.position.set(0, 2.7, 1.9);
    group.add(sign);

    const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.7, 0.1), materials.windowGlow);
    win.position.set(1.2, 1.5, 0.96);
    group.add(win);
    windowMeshes.push(win);

    const pLight = new THREE.PointLight(0xffca6b, 0, 11, 1.8);
    pLight.position.set(0, 2.1, 1.6);
    group.add(pLight);
    nightLights.push(pLight);

    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(5.0, 4.0, 4.6),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitProxy.position.y = 2.0;
    group.add(hitProxy);

    return { group, hitProxy, nightLights, windowMeshes };
  }

  // Rumah Pak RT & Rumah Warga (Joglo / Limasan Village Home)
  const isRT = info.type === 'rumah_rt';
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(isRT ? 5.6 : 4.8, 0.35, isRT ? 5.2 : 4.4),
    materials.stonePlinth,
  );
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const wallMat = isRT ? materials.plasterCream : materials.plasterWhite;
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(isRT ? 4.8 : 4.2, 2.2, isRT ? 3.8 : 3.4),
    wallMat,
  );
  walls.position.set(0, 1.45, -0.35);
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Wooden door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.75, 0.12), materials.woodDark);
  door.position.set(0, 1.22, (isRT ? 3.8 : 3.4) / 2 - 0.35 + 0.04);
  group.add(door);

  // Glowing windows
  const winZ = (isRT ? 3.8 : 3.4) / 2 - 0.35 + 0.04;
  [-1.35, 1.35].forEach((wx) => {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.1), materials.woodDark);
    winFrame.position.set(wx, 1.55, winZ);
    group.add(winFrame);

    const winPane = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.12), materials.windowGlow);
    winPane.position.set(wx, 1.55, winZ);
    group.add(winPane);
    windowMeshes.push(winPane);
  });

  // Front Teras pillars
  const terasZ = (isRT ? 5.2 : 4.4) / 2 - 0.25;
  [-1.9, 1.9].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), materials.woodDark);
    pillar.position.set(px, 1.45, terasZ);
    pillar.castShadow = true;
    group.add(pillar);
  });

  // Front wooden bench on teras
  const terasBench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.38, 0.48), materials.woodLight);
  terasBench.position.set(-1.1, 0.54, terasZ - 0.35);
  group.add(terasBench);

  // Roof
  const roofMain = new THREE.Mesh(
    new THREE.ConeGeometry(isRT ? 4.3 : 3.7, 1.65, 4),
    materials.roofTile,
  );
  roofMain.position.set(0, 3.35, 0);
  roofMain.rotation.y = Math.PI / 4;
  roofMain.castShadow = true;
  roofMain.receiveShadow = true;
  group.add(roofMain);

  if (isRT) {
    const roofTop = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.1, 4), materials.roofTile);
    roofTop.position.set(0, 4.25, 0);
    roofTop.rotation.y = Math.PI / 4;
    roofTop.castShadow = true;
    group.add(roofTop);

    // Papan RT 04 at Rumah Pak RT
    const rtBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.48, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }),
    );
    rtBoard.position.set(1.2, 2.2, terasZ + 0.05);
    group.add(rtBoard);
  }

  const pLight = new THREE.PointLight(0xffcb77, 0, 10, 1.8);
  pLight.position.set(0, 2.1, terasZ + 0.2);
  group.add(pLight);
  nightLights.push(pLight);

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 4.8, 5.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 2.4;
  group.add(hitProxy);

  return { group, hitProxy, nightLights, windowMeshes };
}

export interface FacilityVisual {
  id: FacilityId;
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  nightLights: THREE.PointLight[];
  animatedPart?: THREE.Object3D;
  rebuild: (level: number) => void;
}

export function createFacilityVisual(
  id: FacilityId,
  pos: [number, number],
  rotY: number,
  initialLevel: number,
  materials: VillageMaterials,
  textures: VillageTextures,
): FacilityVisual {
  const root = new THREE.Group();
  root.position.set(pos[0], 0, pos[1]);
  root.rotation.y = rotY;

  const contentGroup = new THREE.Group();
  root.add(contentGroup);

  const nightLights: THREE.PointLight[] = [];
  let animatedPart: THREE.Object3D | undefined;

  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 3.6, 4.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 1.8;
  root.add(hitProxy);

  const clearContent = () => {
    nightLights.length = 0;
    animatedPart = undefined;
    while (contentGroup.children.length > 0) {
      contentGroup.remove(contentGroup.children[0]);
    }
  };

  const buildPlotMarker = () => {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 3.6),
      new THREE.MeshStandardMaterial({ color: 0x8f754f, roughness: 0.95 }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.025;
    contentGroup.add(pad);

    const stakeGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.85, 6);
    [
      [-1.7, -1.7],
      [1.7, -1.7],
      [-1.7, 1.7],
      [1.7, 1.7],
    ].forEach(([sx, sz]) => {
      const stake = new THREE.Mesh(stakeGeo, materials.woodLight);
      stake.position.set(sx, 0.42, sz);
      stake.castShadow = true;
      contentGroup.add(stake);
    });

    // Small project sign post
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), materials.woodDark);
    post.position.set(0, 0.5, 0);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.65, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 }),
    );
    board.position.set(0, 1.05, 0);
    contentGroup.add(post, board);
  };

  const rebuild = (level: number) => {
    clearContent();
    if (level <= 0) {
      buildPlotMarker();
      return;
    }

    if (id === 'lampu_jalan') {
      const offsets: [number, number][] =
        level >= 2
          ? [
              [0, 0],
              [6.5, -6.5],
              [-5.5, -13.5],
              [5.5, -16.0],
            ]
          : [
              [0, 0],
              [6.5, -6.5],
            ];
      offsets.forEach(([ox, oz]) => {
        const lampUnit = new THREE.Group();
        lampUnit.position.set(ox, 0, oz);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.4, 8), materials.stonePlinth);
        base.position.y = 0.2;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), materials.metalSteel);
        pole.position.y = 2.0;
        pole.castShadow = true;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), materials.metalSteel);
        arm.position.set(0.4, 3.7, 0);
        const solarPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.06, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.25, metalness: 0.6 }),
        );
        solarPanel.position.set(0, 3.92, 0);
        solarPanel.rotation.x = 0.3;
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 10),
          new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xfde047,
            emissiveIntensity: 0.85,
            roughness: 0.2,
          }),
        );
        bulb.position.set(0.78, 3.55, 0);
        lampUnit.add(base, pole, arm, solarPanel, bulb);

        const pLight = new THREE.PointLight(0xfde68a, 0, 15, 1.6);
        pLight.position.set(0.78, 3.3, 0);
        lampUnit.add(pLight);
        nightLights.push(pLight);

        contentGroup.add(lampUnit);
      });
      return;
    }

    if (id === 'bank_sampah') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.2, 3.6), materials.stonePlinth);
      slab.position.y = 0.1;
      slab.receiveShadow = true;
      contentGroup.add(slab);

      // 4 pillars + roof
      [
        [-1.9, -1.5],
        [1.9, -1.5],
        [-1.9, 1.5],
        [1.9, 1.5],
      ].forEach(([px, pz]) => {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), materials.woodDark);
        p.position.set(px, 1.2, pz);
        p.castShadow = true;
        contentGroup.add(p);
      });

      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 0.15, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 }),
      );
      roof.position.y = 2.4;
      roof.rotation.x = 0.12;
      roof.castShadow = true;
      contentGroup.add(roof);

      // 3 sorting bins (Organik, Anorganik, B3)
      const binColors = [0x16a34a, 0xeab308, 0xdc2626];
      binColors.forEach((col, i) => {
        const bin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.28, 0.9, 12),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }),
        );
        bin.position.set(-1.1 + i * 1.1, 0.65, 0.4);
        bin.castShadow = true;
        contentGroup.add(bin);
      });

      // Compost drum
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 1.0, 12),
        new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.4 }),
      );
      drum.rotation.z = Math.PI / 2;
      drum.position.set(0, 0.75, -0.9);
      contentGroup.add(drum);
      if (level >= 2) {
        const solar = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.08, 1.2),
          new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.7, roughness: 0.2 }),
        );
        solar.position.set(0, 2.55, 0);
        solar.rotation.x = 0.12;
        contentGroup.add(solar);
      }
      return;
    }

    if (id === 'pos_posyandu') {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 4.2), materials.plasterCream);
      floor.position.y = 0.125;
      floor.receiveShadow = true;
      contentGroup.add(floor);

      const postGeo = new THREE.BoxGeometry(0.18, 2.3, 0.18);
      [
        [-2.0, -1.8],
        [2.0, -1.8],
        [-2.0, 1.8],
        [2.0, 1.8],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(postGeo, materials.woodLight);
        post.position.set(px, 1.35, pz);
        post.castShadow = true;
        contentGroup.add(post);
      });

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(3.5, 1.4, 4),
        new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.55 }),
      );
      roof.position.y = 3.15;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      contentGroup.add(roof);

      // Bookshelf + colorful books
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.4), materials.woodDark);
      shelf.position.set(-1.1, 0.9, -1.4);
      contentGroup.add(shelf);
      [0xef4444, 0xfbbf24, 0x3b82f6].forEach((c, i) => {
        const books = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.25, 0.3),
          new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }),
        );
        books.position.set(-1.45 + i * 0.38, 1.12, -1.35);
        contentGroup.add(books);
      });

      // Medical cross emblem on front
      const crossMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.54, 0.08), crossMat);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.08), crossMat);
      crossV.position.set(0, 2.35, 1.9);
      crossH.position.set(0, 2.35, 1.9);
      contentGroup.add(crossV, crossH);

      const pLight = new THREE.PointLight(0xa7f3d0, 0, 10, 1.8);
      pLight.position.set(0, 2.1, 0);
      contentGroup.add(pLight);
      nightLights.push(pLight);
      return;
    }

    if (id === 'kebun_gizi') {
      // 3 raised garden beds with lush veggies
      [-1.35, 0, 1.35].forEach((gx) => {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 3.2), materials.woodDark);
        bed.position.set(gx, 0.175, 0);
        bed.castShadow = true;
        contentGroup.add(bed);

        const soil = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.38, 3.05), materials.paddySoil);
        soil.position.set(gx, 0.19, 0);
        contentGroup.add(soil);

        for (let z = -1.1; z <= 1.1; z += 0.55) {
          const leaf = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.24, 0),
            new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }),
          );
          leaf.position.set(gx, 0.48, z);
          leaf.castShadow = true;
          contentGroup.add(leaf);
        }
      });

      // Bamboo irrigation trough
      const trough = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.25, 0.45), materials.bambooWall);
      trough.position.set(0, 0.32, -2.0);
      const waterStrip = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.06, 0.32), materials.water);
      waterStrip.position.set(0, 0.43, -2.0);
      contentGroup.add(trough, waterStrip);

      if (level >= 2) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.07, 6, 16, Math.PI), materials.bambooWall);
        arch.position.set(0, 0.3, 0);
        contentGroup.add(arch);
      }
      return;
    }

    if (id === 'lapangan_voli') {
      const court = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 0.08, 7.6),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.88 }),
      );
      court.position.y = 0.04;
      court.receiveShadow = true;
      contentGroup.add(court);

      const border = new THREE.Mesh(
        new THREE.BoxGeometry(6.1, 0.06, 7.9),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }),
      );
      border.position.y = 0.03;
      contentGroup.add(border);

      // Net poles
      [-2.8, 2.8].forEach((px) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.3, 8), materials.metalSteel);
        pole.position.set(px, 1.15, 0);
        pole.castShadow = true;
        contentGroup.add(pole);
      });

      const net = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 0.75, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.75, roughness: 0.6 }),
      );
      net.position.set(0, 1.8, 0);
      contentGroup.add(net);

      // Bouncing volleyball!
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
      );
      ball.position.set(1.1, 0.55, 1.5);
      ball.castShadow = true;
      contentGroup.add(ball);
      animatedPart = ball;

      // Spectator bench
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.4, 0.55), materials.woodLight);
      bench.position.set(0, 0.25, 4.3);
      contentGroup.add(bench);
      return;
    }

    if (id === 'gapura_paving') {
      // Twin brick & white-trim pillars spanning the main south road
      [-3.2, 3.2].forEach((px) => {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), materials.stonePlinth);
        base.position.set(px, 0.3, 0);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.4, 0.85), materials.brickRed);
        pillar.position.set(px, 2.2, 0);
        pillar.castShadow = true;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.6, 4), materials.roofTile);
        cap.position.set(px, 4.2, 0);
        cap.rotation.y = Math.PI / 4;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), materials.windowGlow);
        lamp.position.set(px, 3.7, 0.5);
        contentGroup.add(base, pillar, cap, lamp);

        const pLight = new THREE.PointLight(0xfde047, 0, 12, 1.6);
        pLight.position.set(px, 3.7, 0.6);
        contentGroup.add(pLight);
        nightLights.push(pLight);
      });

      // Overhead arch beam + welcome banner
      const beam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 0.55), materials.woodDark);
      beam.position.set(0, 3.85, 0);
      beam.castShadow = true;
      contentGroup.add(beam);

      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 1.05, 0.14),
        new THREE.MeshStandardMaterial({ map: textures.signGapura, roughness: 0.45 }),
      );
      banner.position.set(0, 3.9, 0.25);
      contentGroup.add(banner);

      if (level >= 2) {
        const upperArch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.12, 8, 24, Math.PI), materials.metalBrass);
        upperArch.position.set(0, 4.0, 0);
        contentGroup.add(upperArch);
      }
    }
  };

  rebuild(initialLevel);

  return {
    id,
    group: root,
    hitProxy,
    nightLights,
    animatedPart,
    rebuild,
  };
}

export interface VillageEnvironment {
  mainRoadNS: THREE.Mesh;
  mainRoadEW: THREE.Mesh;
  waterMesh: THREE.Mesh;
  updateRoadUpgrade: (upgraded: boolean) => void;
}

export function createVillageEnvironment(
  scene: THREE.Scene,
  materials: VillageMaterials,
  textures: VillageTextures,
): VillageEnvironment {
  // 1. Extended lush terrain (no boxed walls!)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), materials.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // 2. Village Crossroads (offset Y = 0.015 to avoid z-fighting)
  const mainRoadNS = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 54), materials.road);
  mainRoadNS.rotation.x = -Math.PI / 2;
  mainRoadNS.position.set(0, 0.016, 4);
  mainRoadNS.receiveShadow = true;
  scene.add(mainRoadNS);

  const mainRoadEW = new THREE.Mesh(new THREE.PlaneGeometry(36, 3.6), materials.road);
  mainRoadEW.rotation.x = -Math.PI / 2;
  mainRoadEW.position.set(0, 0.018, 0.5);
  mainRoadEW.receiveShadow = true;
  scene.add(mainRoadEW);

  // Central Alun-Alun / Village Plaza circle
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.8, 28), materials.stonePlinth);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.02, 0.5);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // 3. Winding River / Kali on the East side + Bamboo Footbridge
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 180), materials.water);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(27, 0.012, 0);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // River banks
  [22.6, 31.4].forEach((bx) => {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 180), materials.paddySoil);
    bank.position.set(bx, 0.1, 0);
    bank.receiveShadow = true;
    scene.add(bank);
  });

  // Wooden bridge over river
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 3.0), materials.woodDark);
  bridgeDeck.position.set(27, 0.45, 0.5);
  bridgeDeck.castShadow = true;
  bridgeDeck.receiveShadow = true;
  scene.add(bridgeDeck);

  // 4. Rice Paddies (Sawah Terasering) on West & North perimeter
  const sawahCoords: [number, number, number, number][] = [
    [-34, -22, 18, 12],
    [-34, -7, 18, 12],
    [-34, 8, 18, 12],
    [-22, -32, 16, 10],
    [0, -32, 18, 10],
    [19, -32, 14, 10],
  ];
  sawahCoords.forEach(([sx, sz, sw, sd]) => {
    const bund = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.9, 0.28, sd + 0.9), materials.paddySoil);
    bund.position.set(sx, 0.12, sz);
    bund.receiveShadow = true;
    scene.add(bund);

    const paddyWater = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), materials.water);
    paddyWater.rotation.x = -Math.PI / 2;
    paddyWater.position.set(sx, 0.27, sz);
    scene.add(paddyWater);
  });

  // 5. Rolling distant hills around horizon
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3a6b35, roughness: 0.95 });
  const hillSpecs: [number, number, number, number][] = [
    [-58, -55, 28, 12],
    [0, -68, 36, 16],
    [56, -52, 30, 14],
    [-68, 18, 26, 10],
    [66, 22, 28, 11],
  ];
  hillSpecs.forEach(([hx, hz, hr, hh]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 10), hillMat);
    hill.position.set(hx, hh * 0.4, hz);
    scene.add(hill);
  });

  // 6. InstancedMesh Coconut Palms & Shade Trees (> 40 trees with tint & ±15% scale variation)
  const treeCount = 46;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.8, 7);
  trunkGeo.translate(0, 1.9, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, materials.woodDark, treeCount);
  trunkInst.castShadow = true;

  const crownGeo = new THREE.DodecahedronGeometry(1.55, 1);
  crownGeo.translate(0, 4.3, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  crownInst.castShadow = true;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const treePositions: [number, number][] = [];

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2 + (i % 3) * 0.14;
    const radius = 21 + ((i * 17) % 24);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    // Keep away from main south entrance road & river water
    if (Math.abs(tx) < 4.5 && tz > 15) continue;
    if (tx > 21 && tx < 33) continue;
    treePositions.push([tx, tz]);
  }

  // Fill exact count cleanly
  while (treePositions.length < treeCount) {
    const idx = treePositions.length;
    treePositions.push([-45 + (idx % 5) * 4, 24 + Math.floor(idx / 5) * 5]);
  }

  for (let i = 0; i < treeCount; i++) {
    const [tx, tz] = treePositions[i];
    const s = 0.85 + ((i * 37) % 30) / 100; // ±15% scale variation
    dummy.position.set(tx, 0, tz);
    dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    dummy.scale.set(s, s * (0.9 + (i % 4) * 0.08), s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    crownInst.setMatrixAt(i, dummy.matrix);

    const hueShift = 0.28 + ((i * 13) % 8) * 0.008;
    color.setHSL(hueShift, 0.52, 0.34 + (i % 3) * 0.04);
    crownInst.setColorAt(i, color);
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  scene.add(trunkInst, crownInst);

  // 7. InstancedMesh Rice Tufts in Sawah + Village Bushes
  const tuftCount = 60;
  const tuftGeo = new THREE.ConeGeometry(0.24, 0.55, 5);
  tuftGeo.translate(0, 0.28, 0);
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);

  for (let i = 0; i < tuftCount; i++) {
    const sawah = sawahCoords[i % sawahCoords.length];
    const ox = (((i * 29) % 100) / 100 - 0.5) * (sawah[2] - 2);
    const oz = (((i * 53) % 100) / 100 - 0.5) * (sawah[3] - 2);
    dummy.position.set(sawah[0] + ox, 0.25, sawah[1] + oz);
    dummy.rotation.set(0, i * 0.6, 0);
    dummy.scale.setScalar(0.85 + (i % 5) * 0.08);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);

    color.setHSL(0.24 + (i % 3) * 0.02, 0.65, 0.42);
    tuftInst.setColorAt(i, color);
  }
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  tuftInst.computeBoundingSphere();
  scene.add(tuftInst);

  const updateRoadUpgrade = (upgraded: boolean) => {
    materials.road.map = upgraded ? textures.paving : textures.dirtPath;
    materials.road.needsUpdate = true;
  };

  return {
    mainRoadNS,
    mainRoadEW,
    waterMesh,
    updateRoadUpgrade,
  };
}
