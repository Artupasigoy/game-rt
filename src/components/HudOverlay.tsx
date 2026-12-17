import React, { useEffect, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Coins,
  Hammer,
  HeartHandshake,
  HelpCircle,
  Pause,
  Play,
  FastForward,
  Save,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
  Utensils,
  Smile,
  MessageCircle,
  CheckCircle2,
} from 'lucide-react';
import {
  FACILITY_CONFIGS,
  FACILITY_MAP,
  RT_LEVEL_THRESHOLDS,
  RT_LEVEL_TITLES,
  VILLAGE_BUILDINGS,
} from '../data/villageConfig';
import { ActionOption, FacilityId, GameSnapshot, SimSpeed } from '../types/game';

interface HudOverlayProps {
  snapshot: GameSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onSetSpeed: (speed: SimSpeed) => void;
  onPause: () => void;
  onOpenHelp: () => void;
  onSave: () => void;
  onSelectBuilding: (id: string) => void;
  onSelectVillager: (id: string) => void;
  onSelectFacility: (id: FacilityId) => void;
  onBuildingAction: (buildingId: string, action: ActionOption) => void;
  onVillagerAction: (villagerId: string, mode: 'sapa' | 'bantu' | 'aspirasi') => void;
  onBuildFacility: (facilityId: FacilityId) => void;
}

type DockTab = 'aksi' | 'bangun' | 'warga';

function formatClock(minuteOfDay: number): string {
  const total = Math.floor(minuteOfDay) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getTimeLabel(minuteOfDay: number): string {
  const h = Math.floor(minuteOfDay / 60);
  if (h >= 5 && h < 11) return 'Pagi';
  if (h >= 11 && h < 15) return 'Siang';
  if (h >= 15 && h < 18) return 'Sore';
  return 'Malam';
}

function getBarColor(value: number): string {
  if (value >= 60) return 'bg-emerald-500';
  if (value >= 30) return 'bg-amber-400';
  return 'bg-rose-500';
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  snapshot,
  muted,
  onToggleMute,
  onSetSpeed,
  onPause,
  onOpenHelp,
  onSave,
  onSelectBuilding,
  onSelectVillager,
  onSelectFacility,
  onBuildingAction,
  onVillagerAction,
  onBuildFacility,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<DockTab>('aksi');

  // Auto-switch to Aksi tab when selecting an entity in the 3D world
  useEffect(() => {
    if (snapshot.selected) {
      setActiveTab('aksi');
      setDockCollapsed(false);
    }
  }, [snapshot.selected]);

  // Keyboard shortcut H to collapse/expand HUD
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const { stats, needs, selected, activeTask, facilities, villagers } = snapshot;
  const currentThreshold = RT_LEVEL_THRESHOLDS[stats.level - 1] ?? 0;
  const nextThreshold = RT_LEVEL_THRESHOLDS[stats.level] ?? RT_LEVEL_THRESHOLDS[RT_LEVEL_THRESHOLDS.length - 1];
  const xpProgress =
    stats.level >= 5
      ? 100
      : Math.min(100, Math.max(0, Math.round(((stats.xp - currentThreshold) / (nextThreshold - currentThreshold)) * 100)));

  const selectedBuilding =
    selected?.kind === 'building'
      ? VILLAGE_BUILDINGS.find((b) => b.id === selected.id)
      : null;
  const selectedVillager =
    selected?.kind === 'villager'
      ? villagers.find((v) => v.id === selected.id)
      : null;
  const selectedFacility =
    selected?.kind === 'facility' ? FACILITY_MAP[selected.id] : null;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-4">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Village Telemetry Card */}
        <div className="pointer-events-auto bg-[#132217]/92 border border-amber-400/35 rounded-xl px-3.5 py-2.5 text-amber-50 shadow-lg max-w-[340px]">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <span>Hari {stats.day}</span>
              <span className="text-emerald-300/60">·</span>
              <span className="tabular-nums text-white">{formatClock(stats.minuteOfDay)}</span>
              <span className="text-emerald-200/75 font-medium">({getTimeLabel(stats.minuteOfDay)})</span>
            </div>
            <div className="h-3.5 w-px bg-emerald-700/70" />
            <div className="flex items-center gap-1 text-xs font-bold text-emerald-300 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>Rp {stats.kasRT}</span>
            </div>
            <div className="flex items-center gap-1 text-xs font-bold text-pink-200 tabular-nums">
              <HeartHandshake className="w-3.5 h-3.5 text-pink-400" />
              <span>{stats.harmony}%</span>
            </div>
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-emerald-200">
              Lv.{stats.level} · {RT_LEVEL_TITLES[stats.level - 1]}
            </span>
            <span className="tabular-nums text-amber-200/80">{stats.xp} XP</span>
          </div>
          <div className="mt-1 h-1.5 w-full bg-emerald-950 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-400 transition-all duration-200"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-emerald-100/85 leading-snug">
            {snapshot.activeMissionText}
          </p>
        </div>

        {/* Top-Right: Minimal Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 bg-[#132217]/92 border border-amber-400/35 rounded-xl p-1.5 shadow-lg">
          <button
            onClick={onSave}
            title="Simpan Progres"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-100 hover:bg-emerald-800/70 transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden sm:inline">Simpan</span>
          </button>
          <button
            onClick={onToggleMute}
            title={muted ? 'Nyalakan Suara' : 'Bisukan Suara'}
            className="p-1.5 rounded-lg text-emerald-100 hover:bg-emerald-800/70 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>
          <button
            onClick={onOpenHelp}
            title="Panduan Ketua RT"
            className="p-1.5 rounded-lg text-emerald-100 hover:bg-emerald-800/70 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-amber-300" />
          </button>
          <button
            onClick={onPause}
            title="Jeda (Esc)"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/30 transition-colors cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Jeda</span>
          </button>
        </div>
      </div>

      {/* Collapsible Bottom Sims Dock */}
      <div className="flex flex-col items-center w-full">
        <button
          onClick={() => setDockCollapsed((p) => !p)}
          className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 rounded-t-lg bg-[#132217]/95 border border-b-0 border-amber-400/35 text-[11px] font-bold text-amber-200 hover:text-white transition-colors cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Tampilkan Panel RT (H)' : 'Sembunyikan HUD (H)'}
        </button>

        {!dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[940px] bg-[#132217]/94 border border-amber-400/40 rounded-2xl p-3 shadow-2xl text-amber-50">
            <div className="flex flex-col md:flex-row gap-3 items-stretch">
              {/* Left: Pak RT Status & 4 Needs */}
              <div className="md:w-[250px] shrink-0 bg-[#0d1911] rounded-xl p-2.5 border border-emerald-800/60 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-emerald-700 border border-amber-400/50 flex items-center justify-center text-xs font-extrabold text-amber-200">
                      RT
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white leading-tight">Pak Budi (Ketua RT)</div>
                      <div className="text-[10px] text-emerald-300/85 leading-tight">
                        {activeTask ? activeTask.label : 'Siap Mengabdi'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Active Task Progress Bar if running */}
                {activeTask && (
                  <div className="mt-2">
                    <div className="h-1.5 w-full bg-emerald-950 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-100"
                        style={{ width: `${Math.min(100, Math.round(activeTask.progress * 100))}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* 4 Sims Needs Grid */}
                <div className="mt-2 grid grid-cols-2 gap-x-2.5 gap-y-1.5">
                  {[
                    { key: 'energi', label: 'Energi', val: needs.energi, icon: Zap },
                    { key: 'lapar', label: 'Kenyang', val: needs.lapar, icon: Utensils },
                    { key: 'sosial', label: 'Sosial', val: needs.sosial, icon: MessageCircle },
                    { key: 'semangat', label: 'Semangat', val: needs.semangat, icon: Smile },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.key}>
                        <div className="flex items-center justify-between text-[10px] text-emerald-100/85">
                          <span className="flex items-center gap-1">
                            <Icon className="w-2.5 h-2.5 text-amber-300" />
                            {item.label}
                          </span>
                          <span className="tabular-nums font-semibold">{item.val}%</span>
                        </div>
                        <div className="mt-0.5 h-1.5 w-full bg-emerald-950 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${getBarColor(item.val)} transition-all duration-200`}
                            style={{ width: `${item.val}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Center: Tabbed Action / Build / Warga Panel */}
              <div className="flex-1 flex flex-col min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1 bg-[#0d1911] p-1 rounded-lg border border-emerald-800/60">
                    <button
                      onClick={() => setActiveTab('aksi')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === 'aksi' ? 'bg-emerald-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Aksi
                    </button>
                    <button
                      onClick={() => setActiveTab('bangun')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === 'bangun' ? 'bg-amber-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      <Hammer className="w-3.5 h-3.5" />
                      Bangun RT
                    </button>
                    <button
                      onClick={() => setActiveTab('warga')}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                        activeTab === 'warga' ? 'bg-sky-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      Warga
                    </button>
                  </div>

                  {/* Sims Speed Controls */}
                  <div className="flex items-center gap-1 bg-[#0d1911] p-1 rounded-lg border border-emerald-800/60">
                    <button
                      onClick={() => onSetSpeed(0)}
                      title="Jeda Waktu (Spasi)"
                      className={`p-1.5 rounded text-xs font-bold cursor-pointer ${
                        snapshot.speed === 0 ? 'bg-rose-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      <Pause className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onSetSpeed(1)}
                      title="Kecepatan 1x"
                      className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                        snapshot.speed === 1 ? 'bg-emerald-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onSetSpeed(2)}
                      title="Kecepatan 2x"
                      className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                        snapshot.speed === 2 ? 'bg-emerald-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      2x
                    </button>
                    <button
                      onClick={() => onSetSpeed(3)}
                      title="Kecepatan 3x"
                      className={`flex items-center gap-0.5 px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                        snapshot.speed === 3 ? 'bg-amber-600 text-white' : 'text-emerald-200/75 hover:text-white'
                      }`}
                    >
                      <FastForward className="w-3 h-3" />
                      3x
                    </button>
                  </div>
                </div>

                {/* Tab Content */}
                <div className="flex-1 bg-[#0d1911] rounded-xl p-2.5 border border-emerald-800/60 min-h-[96px] flex flex-col justify-center">
                  {activeTab === 'aksi' && (
                    <>
                      {selectedBuilding && (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <div>
                              <span className="text-xs font-bold text-amber-300">{selectedBuilding.name}</span>
                              <span className="ml-2 text-[11px] text-emerald-200/75">{selectedBuilding.subtitle}</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {selectedBuilding.actions.map((act) => (
                              <button
                                key={act.id}
                                onClick={() => onBuildingAction(selectedBuilding.id, act)}
                                className="text-left px-2.5 py-2 rounded-lg bg-[#193020] hover:bg-[#23432c] border border-emerald-600/40 transition-colors cursor-pointer"
                              >
                                <div className="text-xs font-bold text-white truncate">{act.label}</div>
                                <div className="text-[10px] text-amber-200/85 truncate">{act.sublabel}</div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedVillager && (
                        <div>
                          <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                            <div>
                              <span className="text-xs font-bold text-amber-300">{selectedVillager.name}</span>
                              <span className="ml-2 text-[11px] text-emerald-200/80">
                                {selectedVillager.role} · Akrab {selectedVillager.friendship}%
                              </span>
                            </div>
                            <span className="text-[11px] italic text-sky-200/90 truncate max-w-full">
                              &ldquo;{selectedVillager.currentWish}&rdquo;
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              onClick={() => onVillagerAction(selectedVillager.id, 'sapa')}
                              className="text-left px-2.5 py-2 rounded-lg bg-[#193020] hover:bg-[#23432c] border border-emerald-600/40 cursor-pointer"
                            >
                              <div className="text-xs font-bold text-white">Sapa &amp; Ngobrol</div>
                              <div className="text-[10px] text-pink-200">+24 Sosial, +14 XP</div>
                            </button>
                            <button
                              onClick={() => onVillagerAction(selectedVillager.id, 'bantu')}
                              className="text-left px-2.5 py-2 rounded-lg bg-[#193020] hover:bg-[#23432c] border border-emerald-600/40 cursor-pointer"
                            >
                              <div className="text-xs font-bold text-white">Teken Surat Warga</div>
                              <div className="text-[10px] text-emerald-300">+Rp 35 Kas, +24 XP</div>
                            </button>
                            <button
                              onClick={() => onVillagerAction(selectedVillager.id, 'aspirasi')}
                              className="text-left px-2.5 py-2 rounded-lg bg-[#193020] hover:bg-[#23432c] border border-emerald-600/40 cursor-pointer"
                            >
                              <div className="text-xs font-bold text-white">Tanya Aspirasi</div>
                              <div className="text-[10px] text-amber-200">+Rp 15 Kas, +18 XP</div>
                            </button>
                          </div>
                        </div>
                      )}

                      {selectedFacility && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-amber-300">{selectedFacility.name}</span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-800 text-emerald-200 font-bold">
                                {facilities[selectedFacility.id] === 0
                                  ? 'Lahan Kosong'
                                  : `Level ${facilities[selectedFacility.id]}`}
                              </span>
                            </div>
                            <p className="text-[11px] text-emerald-100/80 mt-0.5">{selectedFacility.shortDesc}</p>
                            <p className="text-[10px] text-amber-200/85 mt-0.5">
                              Pendapatan Harian: +Rp {selectedFacility.dailyIncome}/hari · Bonus Kemajuan: +{selectedFacility.xpReward} XP
                            </p>
                          </div>
                          {facilities[selectedFacility.id] < 2 ? (
                            <button
                              onClick={() => onBuildFacility(selectedFacility.id)}
                              className="shrink-0 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow cursor-pointer"
                            >
                              {facilities[selectedFacility.id] === 0
                                ? `Bangun (Rp ${selectedFacility.cost})`
                                : `Upgrade Lv.2 (Rp ${selectedFacility.upgradeCost})`}
                            </button>
                          ) : (
                            <span className="shrink-0 flex items-center gap-1 text-xs font-bold text-emerald-400">
                              <CheckCircle2 className="w-4 h-4" />
                              Maksimal
                            </span>
                          )}
                        </div>
                      )}

                      {!selectedBuilding && !selectedVillager && !selectedFacility && (
                        <div>
                          <div className="text-[11px] text-emerald-200/80 mb-1.5">
                            Klik bangunan/warga di desa 3D, atau lompat cepat ke lokasi penting RT 04:
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {VILLAGE_BUILDINGS.slice(0, 4).map((b) => (
                              <button
                                key={b.id}
                                onClick={() => onSelectBuilding(b.id)}
                                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#193020] hover:bg-[#23432c] border border-emerald-600/35 text-xs font-semibold text-amber-100 cursor-pointer"
                              >
                                <Building2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                                <span className="truncate">{b.name}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {activeTab === 'bangun' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[124px] overflow-y-auto pr-1">
                      {FACILITY_CONFIGS.map((f) => {
                        const lvl = facilities[f.id];
                        const nextCost = lvl === 0 ? f.cost : f.upgradeCost;
                        const canAfford = stats.kasRT >= nextCost;
                        return (
                          <div
                            key={f.id}
                            className="flex flex-col justify-between p-2 rounded-lg bg-[#16291c] border border-emerald-700/40"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <button
                                onClick={() => onSelectFacility(f.id)}
                                className="text-left text-[11px] font-bold text-amber-200 hover:underline truncate cursor-pointer"
                              >
                                {f.name}
                              </button>
                              <span className="text-[10px] font-bold text-emerald-300 shrink-0">
                                {lvl === 0 ? 'Baru' : `Lv.${lvl}`}
                              </span>
                            </div>
                            <div className="text-[10px] text-emerald-100/70 mt-0.5 truncate">
                              +Rp {f.dailyIncome}/hr · +{f.xpReward} XP
                            </div>
                            <div className="mt-1.5">
                              {lvl >= 2 ? (
                                <div className="text-[10px] font-bold text-emerald-400">Sudah Maksimal</div>
                              ) : (
                                <button
                                  onClick={() => onBuildFacility(f.id)}
                                  className={`w-full py-1 rounded text-[10px] font-bold cursor-pointer ${
                                    canAfford
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {lvl === 0 ? `Bangun Rp ${nextCost}` : `Upgrade Rp ${nextCost}`}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {activeTab === 'warga' && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {villagers.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => onSelectVillager(v.id)}
                          className="text-left p-2 rounded-lg bg-[#16291c] hover:bg-[#1f3b28] border border-emerald-700/45 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-amber-200 truncate">{v.name}</span>
                            {!v.wishFulfilled && (
                              <span className="text-[10px] font-extrabold text-amber-400" title="Ada Aspirasi">
                                ★
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-emerald-200/75 truncate">{v.role}</div>
                          <div className="mt-1 text-[10px] text-emerald-300 tabular-nums font-semibold">
                            Akrab {v.friendship}%
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
