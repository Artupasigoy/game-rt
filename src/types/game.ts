export type GamePhase = 'title' | 'playing' | 'paused' | 'victory';

export type SimSpeed = 0 | 1 | 2 | 3;

export interface PlayerNeeds {
  energi: number; // 0..100
  lapar: number; // 0..100
  sosial: number; // 0..100
  semangat: number; // 0..100
}

export type FacilityId =
  | 'lampu_jalan'
  | 'pos_posyandu'
  | 'bank_sampah'
  | 'lapangan_voli'
  | 'gapura_paving'
  | 'kebun_gizi';

export interface FacilityConfig {
  id: FacilityId;
  name: string;
  shortDesc: string;
  cost: number;
  upgradeCost: number;
  xpReward: number;
  harmonyBonus: number;
  dailyIncome: number;
  energyCost: number;
  position: [number, number]; // [x, z]
  rotationY: number;
  category: 'infrastruktur' | 'sosial' | 'ekonomi';
}

export type BuildingType = 'rumah_rt' | 'balai_rt' | 'pos_ronda' | 'warung' | 'rumah_warga';

export interface ActionOption {
  id: string;
  label: string;
  sublabel: string;
  durationSec: number; // in real-time at 1x speed
  energyDelta: number;
  laparDelta: number;
  sosialDelta: number;
  semangatDelta: number;
  kasDelta: number;
  xpDelta: number;
  harmonyDelta: number;
  sound: 'chime' | 'kentongan' | 'eat' | 'work' | 'social' | 'build';
  particleColor: number;
  animationType: 'work' | 'eat' | 'sleep' | 'social' | 'patrol' | 'build';
  minHour?: number;
  maxHour?: number;
}

export interface BuildingInfo {
  id: string;
  type: BuildingType;
  name: string;
  subtitle: string;
  position: [number, number];
  interactionPoint: [number, number];
  rotationY: number;
  actions: ActionOption[];
}

export interface VillagerConfig {
  id: string;
  name: string;
  role: string;
  shirtColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  hatType: 'none' | 'caping' | 'peci' | 'hijab' | 'topi';
  homeBuildingId: string;
  spawnPos: [number, number];
  aspirations: string[];
  preferredFacility: FacilityId;
}

export interface VillagerRuntime {
  id: string;
  name: string;
  role: string;
  friendship: number; // 0..100
  mood: string;
  currentWish: string;
  wishFulfilled: boolean;
  talkedToday: boolean;
  x: number;
  z: number;
}

export interface ActiveTask {
  label: string;
  targetType: 'move' | 'building' | 'villager' | 'facility';
  targetId: string;
  progress: number; // 0..1
  duration: number;
  action?: ActionOption;
  facilityBuildId?: FacilityId;
}

export type SelectedEntity =
  | { kind: 'building'; id: string }
  | { kind: 'villager'; id: string }
  | { kind: 'facility'; id: FacilityId }
  | null;

export interface VillageStats {
  day: number;
  minuteOfDay: number; // 0..1439 (e.g., 420 = 07:00)
  kasRT: number;
  xp: number;
  level: number;
  harmony: number; // 0..100
  cleanliness: number; // 0..100
  safety: number; // 0..100
  totalActionsDone: number;
  kerjaBaktiCount: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  speed: SimSpeed;
  needs: PlayerNeeds;
  stats: VillageStats;
  facilities: Record<FacilityId, number>; // 0 = unbuilt, 1 = built, 2 = upgraded
  villagers: VillagerRuntime[];
  selected: SelectedEntity;
  activeTask: ActiveTask | null;
  activeMissionText: string;
  lastToast: { id: number; text: string; tone: 'good' | 'info' | 'warn' } | null;
}

export interface SaveDataV1 {
  version: 1;
  savedAt: number;
  needs: PlayerNeeds;
  stats: VillageStats;
  facilities: Record<FacilityId, number>;
  villagerFriendships: Record<string, number>;
  victoryAcknowledged: boolean;
}
