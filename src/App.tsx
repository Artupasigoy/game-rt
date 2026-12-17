import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { HudOverlay } from './components/HudOverlay';
import { Modals } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { hasSavedGame, VillageEngine } from './scene/VillageEngine';
import { ActionOption, FacilityId, GameSnapshot, SimSpeed } from './types/game';

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  speed: 1,
  needs: { energi: 88, lapar: 82, sosial: 70, semangat: 84 },
  stats: {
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
  },
  facilities: {
    lampu_jalan: 0,
    pos_posyandu: 0,
    bank_sampah: 0,
    lapangan_voli: 0,
    gapura_paving: 0,
    kebun_gizi: 0,
  },
  villagers: [],
  selected: null,
  activeTask: null,
  activeMissionText: '',
  lastToast: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VillageEngine | null>(null);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [hasSave, setHasSave] = useState<boolean>(() => hasSavedGame());
  const [muted, setMuted] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new VillageEngine(container, (nextSnap) => {
      setSnapshot(nextSnap);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  }, [muted]);

  const handleStartNew = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  const handleContinue = useCallback(() => {
    engineRef.current?.loadSavedGame();
  }, []);

  const handleSave = useCallback(() => {
    engineRef.current?.saveGame();
    setHasSave(true);
  }, []);

  const handleSetSpeed = useCallback((s: SimSpeed) => {
    engineRef.current?.setSpeed(s);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPhase('playing');
  }, []);

  const handleBackToTitle = useCallback(() => {
    setHasSave(hasSavedGame());
    engineRef.current?.setPhase('title');
  }, []);

  const handleSelectBuilding = useCallback((id: string) => {
    engineRef.current?.selectEntity({ kind: 'building', id });
  }, []);

  const handleSelectVillager = useCallback((id: string) => {
    engineRef.current?.selectEntity({ kind: 'villager', id });
  }, []);

  const handleSelectFacility = useCallback((id: FacilityId) => {
    engineRef.current?.selectEntity({ kind: 'facility', id });
  }, []);

  const handleBuildingAction = useCallback((buildingId: string, action: ActionOption) => {
    engineRef.current?.triggerBuildingAction(buildingId, action);
  }, []);

  const handleVillagerAction = useCallback((villagerId: string, mode: 'sapa' | 'bantu' | 'aspirasi') => {
    engineRef.current?.interactWithVillager(villagerId, mode);
  }, []);

  const handleBuildFacility = useCallback((facilityId: FacilityId) => {
    engineRef.current?.buildOrUpgradeFacility(facilityId);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#162419]">
      {/* Isolated WebGL Canvas Mount */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {snapshot.phase === 'title' && (
        <TitleScreen
          hasSave={hasSave}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {snapshot.phase !== 'title' && (
        <HudOverlay
          snapshot={snapshot}
          muted={muted}
          onToggleMute={handleToggleMute}
          onSetSpeed={handleSetSpeed}
          onPause={handlePause}
          onOpenHelp={() => setShowHelp(true)}
          onSave={handleSave}
          onSelectBuilding={handleSelectBuilding}
          onSelectVillager={handleSelectVillager}
          onSelectFacility={handleSelectFacility}
          onBuildingAction={handleBuildingAction}
          onVillagerAction={handleVillagerAction}
          onBuildFacility={handleBuildFacility}
        />
      )}

      <Modals
        snapshot={snapshot}
        showHelp={showHelp}
        onCloseHelp={() => setShowHelp(false)}
        onResume={handleResume}
        onRestart={handleStartNew}
        onBackToTitle={handleBackToTitle}
        onSave={handleSave}
      />
    </div>
  );
}
