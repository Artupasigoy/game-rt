import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  FACILITY_CONFIGS,
  FACILITY_MAP,
  RT_LEVEL_THRESHOLDS,
  VILLAGE_BUILDINGS,
  VILLAGER_CONFIGS,
} from '../data/villageConfig';
import {
  ActionOption,
  ActiveTask,
  FacilityId,
  GamePhase,
  GameSnapshot,
  PlayerNeeds,
  SaveDataV1,
  SelectedEntity,
  SimSpeed,
  VillageStats,
  VillagerRuntime,
} from '../types/game';
import { createVillageMaterials, VillageMaterials } from './materials';
import {
  BuildingVisual,
  CharacterRig,
  createBuildingGroup,
  createCharacterGroup,
  createFacilityVisual,
  createVillageEnvironment,
  FacilityVisual,
  VillageEnvironment,
} from './models';
import { createVillageTextures, VillageTextures } from './textures';

const SAVE_KEY = 'pak_rt_desa_sukamaju_save_v1';

// Module-scope reusable math objects (zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _skyDay = new THREE.Color(0x87ceeb);
const _skyDusk = new THREE.Color(0xf4976c);
const _skyNight = new THREE.Color(0x131d36);
const _skyTarget = new THREE.Color();
const _sunColorDay = new THREE.Color(0xfff4d6);
const _sunColorDusk = new THREE.Color(0xff9f5a);
const _sunColorNight = new THREE.Color(0x6b8cff);

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface VillagerEntity {
  config: (typeof VILLAGER_CONFIGS)[number];
  rig: CharacterRig;
  hitProxy: THREE.Mesh;
  x: number;
  z: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  friendship: number;
  talkedToday: boolean;
  walkPhase: number;
}

export function hasSavedGame(): boolean {
  try {
    return Boolean(localStorage.getItem(SAVE_KEY));
  } catch {
    return false;
  }
}

export class VillageEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameSnapshot) => void;

  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;

  private textures!: VillageTextures;
  private materials!: VillageMaterials;
  private environment!: VillageEnvironment;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private playerRig!: CharacterRig;
  private playerX = -4.5;
  private playerZ = 1.5;
  private playerTargetX = -4.5;
  private playerTargetZ = 1.5;
  private playerWalkPhase = 0;

  private walkMarker!: THREE.Mesh;
  private walkMarkerAlpha = 0;

  private buildingVisuals = new Map<string, BuildingVisual>();
  private facilityVisuals = new Map<FacilityId, FacilityVisual>();
  private villagers: VillagerEntity[] = [];
  private clickableObjects: THREE.Object3D[] = [];
  private particles: Particle[] = [];

  // Game state
  private phase: GamePhase = 'title';
  private speed: SimSpeed = 1;
  private needs: PlayerNeeds = { energi: 88, lapar: 82, sosial: 70, semangat: 84 };
  private stats: VillageStats = {
    day: 1,
    minuteOfDay: 450, // 07:30 pagi
    kasRT: 320,
    xp: 0,
    level: 1,
    harmony: 68,
    cleanliness: 70,
    safety: 65,
    totalActionsDone: 0,
    kerjaBaktiCount: 0,
  };
  private facilities: Record<FacilityId, number> = {
    lampu_jalan: 0,
    pos_posyandu: 0,
    bank_sampah: 0,
    lapangan_voli: 0,
    gapura_paving: 0,
    kebun_gizi: 0,
  };

  private selected: SelectedEntity = null;
  private activeTask: ActiveTask | null = null;
  private pendingArrivalCallback: (() => void) | null = null;
  private victoryAcknowledged = false;

  private toastCounter = 0;
  private lastToast: GameSnapshot['lastToast'] = null;

  // Input & Loop
  private heldKeys = new Set<string>();
  private pointerDownPos = { x: 0, y: 0 };
  private frameId = 0;
  private lastTimeMs = performance.now();
  private elapsedSec = 0;
  private lastHudEmit = 0;
  private disposed = false;

  constructor(container: HTMLElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.initScene();
    this.bindEvents();
    this.emitSnapshot(true);
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initScene() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.0085);

    // Mandatory studio environment map
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 220);
    this.camera.position.set(18, 17, 22);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2.25;
    this.controls.minPolarAngle = Math.PI / 7;
    this.controls.minDistance = 9;
    this.controls.maxDistance = 42;
    this.controls.target.set(0, 0.8, 2);
    this.controls.update();

    // Lighting rig (<= 3 shadow casters: 1 Key Sun + Hemisphere + Rim)
    this.hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x3b5c34, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 1.55);
    this.sunLight.position.set(24, 34, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.4);
    this.rimLight.position.set(-20, 14, -22);
    this.scene.add(this.rimLight);

    // Textures & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createVillageTextures(maxAniso);
    this.materials = createVillageMaterials(this.textures, this.isSoftwareGl);

    // Environment
    this.environment = createVillageEnvironment(this.scene, this.materials, this.textures);

    // Buildings
    VILLAGE_BUILDINGS.forEach((b) => {
      const vis = createBuildingGroup(b, this.materials, this.textures);
      vis.hitProxy.userData = { entityKind: 'building', entityId: b.id };
      this.clickableObjects.push(vis.hitProxy);
      this.buildingVisuals.set(b.id, vis);
      this.scene.add(vis.group);
    });

    // Facilities (Plots / Built)
    FACILITY_CONFIGS.forEach((f) => {
      const vis = createFacilityVisual(
        f.id,
        f.position,
        f.rotationY,
        this.facilities[f.id],
        this.materials,
        this.textures,
      );
      vis.hitProxy.userData = { entityKind: 'facility', entityId: f.id };
      this.clickableObjects.push(vis.hitProxy);
      this.facilityVisuals.set(f.id, vis);
      this.scene.add(vis.group);
    });

    // Player (Pak RT)
    this.playerRig = createCharacterGroup(
      {
        isPlayer: true,
        shirtColor: 0x92400e,
        pantsColor: 0x1e293b,
        skinColor: 0xdba882,
        hairColor: 0x18181b,
        hatType: 'peci',
      },
      this.materials,
    );
    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.scene.add(this.playerRig.group);

    // Ground walk marker ring
    this.walkMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.52, 24),
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.walkMarker.rotation.x = -Math.PI / 2;
    this.walkMarker.position.y = 0.04;
    this.scene.add(this.walkMarker);

    // Villagers
    VILLAGER_CONFIGS.forEach((vc) => {
      const rig = createCharacterGroup(
        {
          isPlayer: false,
          shirtColor: vc.shirtColor,
          pantsColor: vc.pantsColor,
          skinColor: vc.skinColor,
          hairColor: vc.hairColor,
          hatType: vc.hatType,
        },
        this.materials,
      );
      rig.group.position.set(vc.spawnPos[0], 0, vc.spawnPos[1]);

      const hitProxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 2.2, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitProxy.position.y = 1.1;
      hitProxy.userData = { entityKind: 'villager', entityId: vc.id };
      rig.group.add(hitProxy);
      this.clickableObjects.push(hitProxy);

      this.scene.add(rig.group);
      this.villagers.push({
        config: vc,
        rig,
        hitProxy,
        x: vc.spawnPos[0],
        z: vc.spawnPos[1],
        targetX: vc.spawnPos[0],
        targetZ: vc.spawnPos[1],
        waitTimer: 1 + Math.random() * 3,
        friendship: 35,
        talkedToday: false,
        walkPhase: Math.random() * Math.PI * 2,
      });
    });

    // Pooled celebration particles
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 24; i++) {
      const pMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.heldKeys.add(e.code);
    if (this.phase === 'playing') {
      if (e.code === 'Space') {
        e.preventDefault();
        this.setSpeed(this.speed === 0 ? 1 : 0);
      } else if (e.code === 'Digit1') {
        this.setSpeed(1);
      } else if (e.code === 'Digit2') {
        this.setSpeed(2);
      } else if (e.code === 'Digit3') {
        this.setSpeed(3);
      } else if (e.code === 'Escape') {
        this.setPhase('paused');
      }
    } else if (this.phase === 'paused' && e.code === 'Escape') {
      this.setPhase('playing');
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = () => {
    this.heldKeys.clear();
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    if (e.button !== 0) return;

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Was a camera orbit drag

    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_pointer, this.camera);
    const hits = _raycaster.intersectObjects(this.clickableObjects, false);

    if (hits.length > 0) {
      const data = hits[0].object.userData as { entityKind: string; entityId: string };
      soundEngine.playClick();
      if (data.entityKind === 'building') {
        this.selectEntity({ kind: 'building', id: data.entityId });
      } else if (data.entityKind === 'villager') {
        this.selectEntity({ kind: 'villager', id: data.entityId });
      } else if (data.entityKind === 'facility') {
        this.selectEntity({ kind: 'facility', id: data.entityId as FacilityId });
      }
      return;
    }

    // Otherwise raycast against ground plane to walk Pak RT there!
    if (_raycaster.ray.intersectPlane(_groundPlane, _vec3)) {
      const clampedX = THREE.MathUtils.clamp(_vec3.x, -19, 19);
      const clampedZ = THREE.MathUtils.clamp(_vec3.z, -18, 20);
      this.walkPlayerTo(clampedX, clampedZ, null);
      this.selected = null;
      this.emitSnapshot(true);
    }
  };

  // --- Public API for React UI ---

  public startNewGame() {
    soundEngine.playChime();
    this.phase = 'playing';
    this.speed = 1;
    this.needs = { energi: 88, lapar: 82, sosial: 70, semangat: 84 };
    this.stats = {
      day: 1,
      minuteOfDay: 450,
      kasRT: 320,
      xp: 0,
      level: 1,
      harmony: 68,
      cleanliness: 70,
      safety: 65,
      totalActionsDone: 0,
      kerjaBaktiCount: 0,
    };
    (Object.keys(this.facilities) as FacilityId[]).forEach((fid) => {
      this.facilities[fid] = 0;
      this.facilityVisuals.get(fid)?.rebuild(0);
    });
    this.environment.updateRoadUpgrade(false);
    this.villagers.forEach((v) => {
      v.friendship = 35;
      v.talkedToday = false;
    });
    this.playerX = -4.5;
    this.playerZ = 1.5;
    this.playerTargetX = -4.5;
    this.playerTargetZ = 1.5;
    this.playerRig.group.position.set(this.playerX, 0, this.playerZ);
    this.selected = null;
    this.activeTask = null;
    this.victoryAcknowledged = false;
    this.focusCameraOn(0, 1.5);
    this.pushToast('Selamat menjabat, Pak RT! Klik warga atau bangunan untuk mulai.', 'good');
    this.emitSnapshot(true);
  }

  public loadSavedGame(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const save = JSON.parse(raw) as SaveDataV1;
      if (save.version !== 1) return false;

      this.needs = { ...save.needs };
      this.stats = { ...save.stats };
      (Object.keys(this.facilities) as FacilityId[]).forEach((fid) => {
        const lvl = save.facilities[fid] ?? 0;
        this.facilities[fid] = lvl;
        this.facilityVisuals.get(fid)?.rebuild(lvl);
      });
      this.environment.updateRoadUpgrade((this.facilities.gapura_paving ?? 0) >= 1);
      this.villagers.forEach((v) => {
        v.friendship = save.villagerFriendships[v.config.id] ?? 35;
      });
      this.victoryAcknowledged = Boolean(save.victoryAcknowledged);
      this.phase = 'playing';
      this.speed = 1;
      this.selected = null;
      this.activeTask = null;
      this.focusCameraOn(this.playerX, this.playerZ);
      soundEngine.playChime();
      this.pushToast(`Melanjutkan Hari ke-${this.stats.day} di RT 04 Sukamaju.`, 'info');
      this.emitSnapshot(true);
      return true;
    } catch {
      return false;
    }
  }

  public saveGame() {
    try {
      const villagerFriendships: Record<string, number> = {};
      this.villagers.forEach((v) => {
        villagerFriendships[v.config.id] = Math.round(v.friendship);
      });
      const payload: SaveDataV1 = {
        version: 1,
        savedAt: Date.now(),
        needs: { ...this.needs },
        stats: { ...this.stats },
        facilities: { ...this.facilities },
        villagerFriendships,
        victoryAcknowledged: this.victoryAcknowledged,
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      soundEngine.playClick();
      this.pushToast('Progres RT 04 berhasil disimpan!', 'good');
      this.emitSnapshot(true);
    } catch {
      this.pushToast('Gagal menyimpan data lokal.', 'warn');
    }
  }

  public setPhase(next: GamePhase) {
    this.phase = next;
    this.emitSnapshot(true);
  }

  public setSpeed(next: SimSpeed) {
    this.speed = next;
    soundEngine.playClick();
    this.emitSnapshot(true);
  }

  public selectEntity(entity: SelectedEntity) {
    this.selected = entity;
    // Update villager selection ring highlights
    this.villagers.forEach((v) => {
      const active = entity?.kind === 'villager' && entity.id === v.config.id;
      (v.rig.selectionRing.material as THREE.MeshBasicMaterial).opacity = active ? 0.8 : 0;
    });
    if (entity?.kind === 'villager') {
      const v = this.villagers.find((item) => item.config.id === entity.id);
      if (v) this.focusCameraOn(v.x, v.z);
    } else if (entity?.kind === 'building') {
      const b = VILLAGE_BUILDINGS.find((item) => item.id === entity.id);
      if (b) this.focusCameraOn(b.position[0], b.position[1]);
    } else if (entity?.kind === 'facility') {
      const f = FACILITY_MAP[entity.id];
      this.focusCameraOn(f.position[0], f.position[1]);
    }
    this.emitSnapshot(true);
  }

  public focusCameraOn(x: number, z: number) {
    const dx = this.camera.position.x - this.controls.target.x;
    const dy = this.camera.position.y - this.controls.target.y;
    const dz = this.camera.position.z - this.controls.target.z;
    this.controls.target.set(x, 0.8, z);
    this.camera.position.set(x + dx, Math.max(8, dy), z + dz);
  }

  public triggerBuildingAction(buildingId: string, action: ActionOption) {
    const building = VILLAGE_BUILDINGS.find((b) => b.id === buildingId);
    if (!building) return;
    if (action.kasDelta < 0 && this.stats.kasRT < Math.abs(action.kasDelta)) {
      this.pushToast('Kas RT tidak mencukupi untuk kegiatan ini!', 'warn');
      return;
    }
    if (action.energyDelta < 0 && this.needs.energi < 10) {
      this.pushToast('Pak RT kelelahan! Istirahat dulu di Rumah Dinas.', 'warn');
      return;
    }

    const [tx, tz] = building.interactionPoint;
    this.walkPlayerTo(tx, tz, () => {
      this.activeTask = {
        label: action.label,
        targetType: 'building',
        targetId: buildingId,
        progress: 0,
        duration: action.durationSec,
        action,
      };
      this.emitSnapshot(true);
    });
  }

  public interactWithVillager(villagerId: string, mode: 'sapa' | 'bantu' | 'aspirasi') {
    const villager = this.villagers.find((v) => v.config.id === villagerId);
    if (!villager) return;

    const angle = Math.atan2(this.playerZ - villager.z, this.playerX - villager.x);
    const tx = THREE.MathUtils.clamp(villager.x + Math.cos(angle) * 1.4, -19, 19);
    const tz = THREE.MathUtils.clamp(villager.z + Math.sin(angle) * 1.4, -18, 20);

    // Pause villager briefly while Pak RT approaches
    villager.targetX = villager.x;
    villager.targetZ = villager.z;
    villager.waitTimer = 6;

    const actionMap: Record<typeof mode, ActionOption> = {
      sapa: {
        id: 'sapa',
        label: `Ngobrol Santai dengan ${villager.config.name}`,
        sublabel: 'Silaturahmi',
        durationSec: 2.5,
        energyDelta: -5,
        laparDelta: -2,
        sosialDelta: 24,
        semangatDelta: 12,
        kasDelta: 0,
        xpDelta: 14,
        harmonyDelta: 4,
        sound: 'social',
        particleColor: 0xf472b6,
        animationType: 'social',
      },
      bantu: {
        id: 'bantu',
        label: `Teken Surat & Bantu ${villager.config.name}`,
        sublabel: 'Pelayanan Warga',
        durationSec: 3.2,
        energyDelta: -12,
        laparDelta: -4,
        sosialDelta: 16,
        semangatDelta: 8,
        kasDelta: 35,
        xpDelta: 24,
        harmonyDelta: 6,
        sound: 'chime',
        particleColor: 0x4ade80,
        animationType: 'work',
      },
      aspirasi: {
        id: 'aspirasi',
        label: `Dengar Aspirasi ${villager.config.name}`,
        sublabel: 'Catat Masukan',
        durationSec: 2.4,
        energyDelta: -6,
        laparDelta: -2,
        sosialDelta: 18,
        semangatDelta: 10,
        kasDelta: 15,
        xpDelta: 18,
        harmonyDelta: 5,
        sound: 'social',
        particleColor: 0xfde047,
        animationType: 'social',
      },
    };

    const chosen = actionMap[mode];
    this.walkPlayerTo(tx, tz, () => {
      // Face villager
      this.playerRig.group.rotation.y = Math.atan2(villager.x - this.playerX, villager.z - this.playerZ);
      villager.rig.group.rotation.y = Math.atan2(this.playerX - villager.x, this.playerZ - villager.z);

      this.activeTask = {
        label: chosen.label,
        targetType: 'villager',
        targetId: villagerId,
        progress: 0,
        duration: chosen.durationSec,
        action: chosen,
      };
      this.emitSnapshot(true);
    });
  }

  public buildOrUpgradeFacility(facilityId: FacilityId) {
    const cfg = FACILITY_MAP[facilityId];
    const currentLevel = this.facilities[facilityId];
    if (currentLevel >= 2) {
      this.pushToast(`${cfg.name} sudah mencapai level maksimal!`, 'info');
      return;
    }

    const cost = currentLevel === 0 ? cfg.cost : cfg.upgradeCost;
    if (this.stats.kasRT < cost) {
      this.pushToast(`Kas RT kurang! Butuh Rp ${cost} untuk ${cfg.name}.`, 'warn');
      return;
    }
    if (this.needs.energi < cfg.energyCost) {
      this.pushToast('Energi Pak RT kurang untuk mengawal pembangunan. Istirahat dulu!', 'warn');
      return;
    }

    // Walk near plot
    const approachX = THREE.MathUtils.clamp(cfg.position[0] + (cfg.position[0] > 0 ? -2.8 : 2.8), -19, 19);
    const approachZ = THREE.MathUtils.clamp(cfg.position[1] + (cfg.position[1] > 15 ? -3.0 : 2.6), -18, 20);

    this.walkPlayerTo(approachX, approachZ, () => {
      this.activeTask = {
        label: currentLevel === 0 ? `Bangun ${cfg.name}` : `Upgrade ${cfg.name} Lv.2`,
        targetType: 'facility',
        targetId: facilityId,
        progress: 0,
        duration: 4.2,
        facilityBuildId: facilityId,
      };
      this.emitSnapshot(true);
    });
  }

  private walkPlayerTo(x: number, z: number, onArrive: (() => void) | null) {
    this.playerTargetX = x;
    this.playerTargetZ = z;
    this.pendingArrivalCallback = onArrive;
    this.activeTask = null;
    this.walkMarker.position.set(x, 0.04, z);
    this.walkMarkerAlpha = 1;
  }

  private spawnParticles(x: number, y: number, z: number, colorHex: number, count = 12) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.life <= 0) {
        p.life = 1.0;
        p.maxLife = 0.8 + Math.random() * 0.45;
        p.mesh.position.set(x, y, z);
        p.vx = (Math.random() - 0.5) * 3.4;
        p.vy = 2.6 + Math.random() * 2.4;
        p.vz = (Math.random() - 0.5) * 3.4;
        const mat = p.mesh.material as THREE.MeshBasicMaterial;
        mat.color.setHex(colorHex);
        mat.opacity = 1;
        p.mesh.visible = true;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private completeActiveTask() {
    const task = this.activeTask;
    if (!task) return;
    this.activeTask = null;

    if (task.targetType === 'facility' && task.facilityBuildId) {
      const fid = task.facilityBuildId;
      const cfg = FACILITY_MAP[fid];
      const curLvl = this.facilities[fid];
      const cost = curLvl === 0 ? cfg.cost : cfg.upgradeCost;
      if (this.stats.kasRT >= cost && curLvl < 2) {
        this.stats.kasRT -= cost;
        this.facilities[fid] = curLvl + 1;
        this.needs.energi = Math.max(0, this.needs.energi - cfg.energyCost);
        this.needs.semangat = Math.min(100, this.needs.semangat + 18);
        this.stats.harmony = Math.min(100, this.stats.harmony + cfg.harmonyBonus);
        this.stats.totalActionsDone += 1;
        if (fid === 'lampu_jalan') this.stats.safety = Math.min(100, this.stats.safety + 25);
        if (fid === 'bank_sampah') this.stats.cleanliness = Math.min(100, this.stats.cleanliness + 25);

        this.facilityVisuals.get(fid)?.rebuild(this.facilities[fid]);
        if (fid === 'gapura_paving') {
          this.environment.updateRoadUpgrade(true);
        }

        soundEngine.playBuild();
        this.spawnParticles(cfg.position[0], 1.8, cfg.position[1], 0xfacc15, 18);
        this.gainXp(curLvl === 0 ? cfg.xpReward : Math.round(cfg.xpReward * 0.85));
        this.pushToast(
          curLvl === 0
            ? `${cfg.name} selesai dibangun! Warga sangat senang.`
            : `${cfg.name} berhasil di-upgrade ke Level 2!`,
          'good',
        );
      }
      this.emitSnapshot(true);
      return;
    }

    if (task.action) {
      const act = task.action;
      this.needs.energi = THREE.MathUtils.clamp(this.needs.energi + act.energyDelta, 0, 100);
      this.needs.lapar = THREE.MathUtils.clamp(this.needs.lapar + act.laparDelta, 0, 100);
      this.needs.sosial = THREE.MathUtils.clamp(this.needs.sosial + act.sosialDelta, 0, 100);
      this.needs.semangat = THREE.MathUtils.clamp(this.needs.semangat + act.semangatDelta, 0, 100);
      this.stats.kasRT = Math.max(0, this.stats.kasRT + act.kasDelta);
      this.stats.harmony = THREE.MathUtils.clamp(this.stats.harmony + act.harmonyDelta, 0, 100);
      this.stats.totalActionsDone += 1;

      if (act.id === 'kerja_bakti') {
        this.stats.kerjaBaktiCount += 1;
        this.stats.cleanliness = Math.min(100, this.stats.cleanliness + 18);
      } else if (act.id === 'kentongan') {
        this.stats.safety = Math.min(100, this.stats.safety + 15);
      }

      if (task.targetType === 'villager') {
        const v = this.villagers.find((item) => item.config.id === task.targetId);
        if (v) {
          v.friendship = Math.min(100, v.friendship + (v.talkedToday ? 6 : 14));
          v.talkedToday = true;
          if (act.id === 'aspirasi') {
            const fulfilled = this.facilities[v.config.preferredFacility] > 0;
            this.pushToast(
              `${v.config.name}: "${fulfilled ? v.config.aspirations[1] : v.config.aspirations[0]}"`,
              'info',
            );
          } else {
            this.pushToast(`${act.label} selesai! (+${act.xpDelta} Kemajuan)`, 'good');
          }
        }
      } else {
        this.pushToast(`${act.label} selesai!`, 'good');
      }

      if (act.sound === 'kentongan') soundEngine.playKentongan();
      else if (act.sound === 'eat') soundEngine.playEat();
      else if (act.sound === 'build') soundEngine.playBuild();
      else if (act.sound === 'social') soundEngine.playSocial();
      else soundEngine.playChime();

      this.spawnParticles(this.playerX, 1.8, this.playerZ, act.particleColor, 14);
      this.gainXp(act.xpDelta);
    }

    this.emitSnapshot(true);
  }

  private gainXp(amount: number) {
    this.stats.xp += amount;
    let newLevel = 1;
    for (let i = RT_LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
      if (this.stats.xp >= RT_LEVEL_THRESHOLDS[i]) {
        newLevel = i + 1;
        break;
      }
    }
    if (newLevel > this.stats.level) {
      this.stats.level = newLevel;
      this.stats.kasRT += 150;
      soundEngine.playLevelUp();
      this.spawnParticles(this.playerX, 2.3, this.playerZ, 0x22c55e, 24);
      this.pushToast(`NAIK LEVEL! RT 04 naik ke Level ${newLevel} (+Rp 150 Bonus Kas)!`, 'good');
      if (newLevel >= 5 && !this.victoryAcknowledged) {
        this.victoryAcknowledged = true;
        this.phase = 'victory';
      }
    }
  }

  private pushToast(text: string, tone: 'good' | 'info' | 'warn') {
    this.toastCounter += 1;
    this.lastToast = { id: this.toastCounter, text, tone };
  }

  // --- Loop & Simulation ---

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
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

  private startLoop() {
    this.lastTimeMs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(rawDt, 0.05);

      this.update(dt, now);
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

  private update(dt: number, nowMs: number) {
    this.elapsedSec += dt;

    if (this.phase === 'title') {
      // Atmospheric camera pan over Desa Sukamaju
      const angle = this.elapsedSec * 0.12;
      this.controls.target.set(0, 1.4, 1.5);
      this.camera.position.set(Math.cos(angle) * 26, 15.5, Math.sin(angle) * 26);
      this.controls.update();
      this.updateVillagers(dt * 0.7);
      this.updateEnvironmentAnimations(dt);
      this.updateDayNightLighting();
      return;
    }

    // Camera WASD / Arrow smooth panning
    this.updateCameraPan(dt);
    this.controls.update();

    if (this.phase === 'playing' && this.speed > 0) {
      const simDt = dt * this.speed;
      this.updateClockAndNeeds(simDt);
      this.updatePlayer(simDt);
      this.updateVillagers(simDt);
    }

    this.updateEnvironmentAnimations(dt);
    this.updateParticles(dt);
    this.updateDayNightLighting();

    if (nowMs - this.lastHudEmit > 160) {
      this.emitSnapshot(false);
    }
  }

  private updateCameraPan(dt: number) {
    if (this.phase !== 'playing') return;
    let moveX = 0;
    let moveZ = 0;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveZ += 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveZ -= 1;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;

    if (moveX === 0 && moveZ === 0) return;

    this.camera.getWorldDirection(_camForward);
    _camForward.y = 0;
    _camForward.normalize();
    _camRight.crossVectors(_camForward, _vec3.set(0, 1, 0)).normalize();

    const panSpeed = 16 * dt;
    _vec3B.set(0, 0, 0).addScaledVector(_camForward, moveZ * panSpeed).addScaledVector(_camRight, moveX * panSpeed);

    const nextTargetX = THREE.MathUtils.clamp(this.controls.target.x + _vec3B.x, -22, 22);
    const nextTargetZ = THREE.MathUtils.clamp(this.controls.target.z + _vec3B.z, -20, 24);
    const actualDx = nextTargetX - this.controls.target.x;
    const actualDz = nextTargetZ - this.controls.target.z;

    this.controls.target.x = nextTargetX;
    this.controls.target.z = nextTargetZ;
    this.camera.position.x += actualDx;
    this.camera.position.z += actualDz;
  }

  private updateClockAndNeeds(simDt: number) {
    const prevMinute = this.stats.minuteOfDay;
    // 1x = 2.4 game minutes per second (~10 min per full 24h day)
    this.stats.minuteOfDay += simDt * 2.4;
    if (this.stats.minuteOfDay >= 1440) {
      this.stats.minuteOfDay -= 1440;
      this.stats.day += 1;
    }

    // Morning daily income & village refresh at 06:00 (360)
    if (prevMinute < 360 && this.stats.minuteOfDay >= 360) {
      let facilityIncome = 0;
      FACILITY_CONFIGS.forEach((f) => {
        const lvl = this.facilities[f.id];
        if (lvl > 0) facilityIncome += f.dailyIncome * lvl;
      });
      const iuranWarga = Math.round(45 + this.stats.harmony * 0.6 + this.stats.level * 15);
      const total = facilityIncome + iuranWarga;
      this.stats.kasRT += total;
      this.villagers.forEach((v) => {
        v.talkedToday = false;
      });
      soundEngine.playChime();
      this.pushToast(`Pagi Hari ke-${this.stats.day}! Pemasukan Iuran & Fasilitas: +Rp ${total}`, 'good');
    }

    // Gentle Sims need decay
    this.needs.energi = Math.max(0, this.needs.energi - simDt * 0.28);
    this.needs.lapar = Math.max(0, this.needs.lapar - simDt * 0.34);
    this.needs.sosial = Math.max(0, this.needs.sosial - simDt * 0.22);
    this.needs.semangat = Math.max(0, this.needs.semangat - simDt * 0.2);

    // Update Plumbob color based on average needs!
    const avgNeeds = (this.needs.energi + this.needs.lapar + this.needs.sosial + this.needs.semangat) / 4;
    if (avgNeeds >= 65) {
      this.materials.plumbob.color.setHex(0x22c55e);
      this.materials.plumbob.emissive.setHex(0x16a34a);
    } else if (avgNeeds >= 35) {
      this.materials.plumbob.color.setHex(0xfacc15);
      this.materials.plumbob.emissive.setHex(0xca8a04);
    } else {
      this.materials.plumbob.color.setHex(0xef4444);
      this.materials.plumbob.emissive.setHex(0xb91c1c);
    }
  }

  private updatePlayer(simDt: number) {
    const dx = this.playerTargetX - this.playerX;
    const dz = this.playerTargetZ - this.playerZ;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.14) {
      const moveSpeed = this.needs.energi < 15 ? 3.2 : 4.8;
      const step = Math.min(dist, moveSpeed * simDt);
      this.playerX += (dx / dist) * step;
      this.playerZ += (dz / dist) * step;
      this.playerRig.group.position.set(this.playerX, 0, this.playerZ);

      const targetYaw = Math.atan2(dx, dz);
      this.playerRig.group.rotation.y = targetYaw;

      this.playerWalkPhase += simDt * 11;
      const swing = Math.sin(this.playerWalkPhase) * 0.55;
      this.playerRig.leftLeg.rotation.x = swing;
      this.playerRig.rightLeg.rotation.x = -swing;
      this.playerRig.leftArm.rotation.x = -swing * 0.7;
      this.playerRig.rightArm.rotation.x = swing * 0.7;
      this.playerRig.bodyPivot.position.y = Math.abs(Math.sin(this.playerWalkPhase)) * 0.05;
    } else {
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, simDt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, simDt);
      this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.position.y, 0, 12, simDt);

      if (this.pendingArrivalCallback) {
        const cb = this.pendingArrivalCallback;
        this.pendingArrivalCallback = null;
        cb();
      } else if (this.activeTask) {
        this.activeTask.progress += simDt / this.activeTask.duration;
        // Task animation
        const anim = this.activeTask.action?.animationType ?? 'build';
        if (anim === 'build' || anim === 'work') {
          this.playerRig.rightArm.rotation.x = -0.8 + Math.sin(this.elapsedSec * 10) * 0.45;
          this.playerRig.leftArm.rotation.x = -0.35;
        } else if (anim === 'social') {
          this.playerRig.rightArm.rotation.x = -0.5 + Math.sin(this.elapsedSec * 6) * 0.3;
          this.playerRig.headGroup.rotation.y = Math.sin(this.elapsedSec * 4) * 0.18;
        } else if (anim === 'eat') {
          this.playerRig.rightArm.rotation.x = -1.1 + Math.sin(this.elapsedSec * 8) * 0.35;
        } else {
          this.playerRig.bodyPivot.position.y = Math.sin(this.elapsedSec * 3) * 0.03;
        }

        if (this.activeTask.progress >= 1) {
          this.playerRig.leftArm.rotation.x = 0;
          this.playerRig.rightArm.rotation.x = 0;
          this.playerRig.headGroup.rotation.y = 0;
          this.completeActiveTask();
        }
      } else {
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, simDt);
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, simDt);
      }
    }

    // Rotate & bob Plumbob
    if (this.playerRig.plumbob) {
      this.playerRig.plumbob.rotation.y += simDt * 2.1;
      this.playerRig.plumbob.position.y = 2.22 + Math.sin(this.elapsedSec * 3.2) * 0.08;
    }

    // Fade walk marker
    if (this.walkMarkerAlpha > 0) {
      this.walkMarkerAlpha = Math.max(0, this.walkMarkerAlpha - simDt * 1.4);
      (this.walkMarker.material as THREE.MeshBasicMaterial).opacity = this.walkMarkerAlpha * 0.8;
      const s = 1 + (1 - this.walkMarkerAlpha) * 0.45;
      this.walkMarker.scale.set(s, s, 1);
    }
  }

  private updateVillagers(simDt: number) {
    const waypoints: [number, number][] = [
      [-1.5, 0.5],
      [1.8, 1.2],
      [6.8, 1.2], // Warung
      [0, -4.5], // Balai RT
      [2.0, 9.5], // Pos Ronda
      [-7.5, 9.0],
      [8.0, 10.5],
      [-5.5, -2.5],
    ];
    if (this.facilities.lapangan_voli > 0) waypoints.push([-12.5, -9.5]);
    if (this.facilities.pos_posyandu > 0) waypoints.push([-11.5, 7.5]);
    if (this.facilities.kebun_gizi > 0) waypoints.push([13.5, -5.5]);

    for (const v of this.villagers) {
      const dx = v.targetX - v.x;
      const dz = v.targetZ - v.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.15) {
        const step = Math.min(dist, 2.2 * simDt);
        v.x += (dx / dist) * step;
        v.z += (dz / dist) * step;
        v.rig.group.position.set(v.x, 0, v.z);
        v.rig.group.rotation.y = Math.atan2(dx, dz);

        v.walkPhase += simDt * 7.5;
        const swing = Math.sin(v.walkPhase) * 0.45;
        v.rig.leftLeg.rotation.x = swing;
        v.rig.rightLeg.rotation.x = -swing;
        v.rig.leftArm.rotation.x = -swing * 0.6;
        v.rig.rightArm.rotation.x = swing * 0.6;
      } else {
        v.rig.leftLeg.rotation.x = THREE.MathUtils.damp(v.rig.leftLeg.rotation.x, 0, 10, simDt);
        v.rig.rightLeg.rotation.x = THREE.MathUtils.damp(v.rig.rightLeg.rotation.x, 0, 10, simDt);
        v.rig.leftArm.rotation.x = THREE.MathUtils.damp(v.rig.leftArm.rotation.x, 0, 10, simDt);
        v.rig.rightArm.rotation.x = THREE.MathUtils.damp(v.rig.rightArm.rotation.x, 0, 10, simDt);

        v.waitTimer -= simDt;
        if (v.waitTimer <= 0) {
          const wp = waypoints[Math.floor(Math.random() * waypoints.length)];
          v.targetX = wp[0] + (Math.random() - 0.5) * 2.2;
          v.targetZ = wp[1] + (Math.random() - 0.5) * 2.2;
          v.waitTimer = 2.5 + Math.random() * 4.5;
        }
      }

      if (v.rig.wishBadge) {
        const wishDone = this.facilities[v.config.preferredFacility] > 0;
        v.rig.wishBadge.visible = !wishDone;
        if (!wishDone) {
          v.rig.wishBadge.rotation.y += simDt * 2;
          v.rig.wishBadge.position.y = 2.02 + Math.sin(this.elapsedSec * 3 + v.x) * 0.06;
        }
      }
    }
  }

  private updateEnvironmentAnimations(dt: number) {
    // Flag wave
    const balai = this.buildingVisuals.get('balai_rt');
    if (balai?.flagMesh) {
      balai.flagMesh.rotation.y = Math.sin(this.elapsedSec * 4.5) * 0.14;
    }
    // Volleyball bounce if built
    const voli = this.facilityVisuals.get('lapangan_voli');
    if (voli?.animatedPart && this.facilities.lapangan_voli > 0) {
      voli.animatedPart.position.y = 0.42 + Math.abs(Math.sin(this.elapsedSec * 3.2)) * 1.35;
      voli.animatedPart.position.x = Math.sin(this.elapsedSec * 1.6) * 1.5;
    }
    void dt;
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (p.life > 0) {
        p.life -= dt / p.maxLife;
        p.vy -= 5.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.y += dt * 5;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life);
        if (p.life <= 0) p.mesh.visible = false;
      }
    }
  }

  private updateDayNightLighting() {
    const hour = this.stats.minuteOfDay / 60;
    // Normalized daylight factor: 0 = deep night, 1 = bright day
    let dayFactor = 1;
    if (hour < 5.5 || hour >= 19.5) {
      dayFactor = 0.08;
    } else if (hour >= 5.5 && hour < 7.5) {
      dayFactor = THREE.MathUtils.lerp(0.08, 1.0, (hour - 5.5) / 2.0);
    } else if (hour >= 17.0 && hour < 19.5) {
      dayFactor = THREE.MathUtils.lerp(1.0, 0.08, (hour - 17.0) / 2.5);
    }

    const duskFactor =
      (hour >= 5.5 && hour < 7.5 ? Math.sin(((hour - 5.5) / 2.0) * Math.PI) : 0) +
      (hour >= 17.0 && hour < 19.5 ? Math.sin(((hour - 17.0) / 2.5) * Math.PI) : 0);

    _skyTarget.copy(_skyNight).lerp(_skyDay, dayFactor).lerp(_skyDusk, duskFactor * 0.65);
    (this.scene.background as THREE.Color).copy(_skyTarget);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyTarget);
    }

    // Sun arc
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const sunY = Math.max(6, Math.sin(sunAngle) * 34);
    const sunX = Math.cos(sunAngle) * 30;
    this.sunLight.position.set(sunX, sunY, 18);
    this.sunLight.intensity = 0.25 + dayFactor * 1.4;
    this.sunLight.color.copy(_sunColorNight).lerp(_sunColorDay, dayFactor).lerp(_sunColorDusk, duskFactor * 0.7);
    this.hemiLight.intensity = 0.28 + dayFactor * 0.5;

    // Night lanterns & window glow
    const nightGlow = THREE.MathUtils.clamp(1 - dayFactor * 1.15, 0, 1);
    this.materials.windowGlow.emissiveIntensity = 0.06 + nightGlow * 1.35;

    this.buildingVisuals.forEach((bv) => {
      bv.nightLights.forEach((pl) => {
        pl.intensity = nightGlow * 2.2;
      });
    });
    this.facilityVisuals.forEach((fv) => {
      const lampBonus = fv.id === 'lampu_jalan' ? 3.2 : 1.8;
      fv.nightLights.forEach((pl) => {
        pl.intensity = nightGlow * lampBonus;
      });
    });
  }

  private getCurrentMissionText(): string {
    const builtCount = Object.values(this.facilities).filter((lvl) => lvl > 0).length;
    if (builtCount === 0) {
      return 'Misi: Kumpulkan Kas RT atau klik Lahan Kosong untuk bangun Lampu Jalan Surya pertama!';
    }
    if (this.stats.level < 3) {
      return `Misi: Bangun ${3 - builtCount > 0 ? `${3 - builtCount} fasilitas lagi` : 'lebih banyak fasilitas'} & layani warga menuju RT Mandiri!`;
    }
    if (this.stats.level < 5) {
      return 'Misi Utama: Wujudkan RT 04 Teladan Nusantara (Level 5) dengan fasilitas & kerukunan tinggi!';
    }
    return 'Luar biasa! RT 04 sudah menjadi RT Teladan Nusantara. Lanjutkan pengelolaan desa!';
  }

  private emitSnapshot(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 140) return;
    this.lastHudEmit = now;

    const villagerList: VillagerRuntime[] = this.villagers.map((v) => {
      const wishFulfilled = this.facilities[v.config.preferredFacility] > 0;
      return {
        id: v.config.id,
        name: v.config.name,
        role: v.config.role,
        friendship: Math.round(v.friendship),
        mood: wishFulfilled ? 'Senang' : v.friendship > 60 ? 'Ramah' : 'Menunggu',
        currentWish: wishFulfilled ? v.config.aspirations[1] : v.config.aspirations[0],
        wishFulfilled,
        talkedToday: v.talkedToday,
        x: v.x,
        z: v.z,
      };
    });

    this.onSnapshot({
      phase: this.phase,
      speed: this.speed,
      needs: {
        energi: Math.round(this.needs.energi),
        lapar: Math.round(this.needs.lapar),
        sosial: Math.round(this.needs.sosial),
        semangat: Math.round(this.needs.semangat),
      },
      stats: { ...this.stats },
      facilities: { ...this.facilities },
      villagers: villagerList,
      selected: this.selected,
      activeTask: this.activeTask ? { ...this.activeTask } : null,
      activeMissionText: this.getCurrentMissionText(),
      lastToast: this.lastToast,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);

    this.controls.dispose();
    this.textures.dispose();
    this.materials.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
