import React, { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { ALL_LEVELS } from '../data/levels';
import {
  AchievementBadgeStatus,
  getBadgeStatuses,
  syncUnlockedBadges,
} from '../data/badges';
import { getSectorBiome } from '../utils/sectorBiomes';
import {
  BlockCommand,
  CommandType,
  Direction,
  EducationStage,
  ExecutionStep,
  LevelDefinition,
  TileData,
  UserProgress,
} from '../types/game';
import {
  CURRICULUM_FASE_META,
  EDUCATION_STAGE_META,
  getLevelCurriculumInfo,
  getLevelsForStage,
  getStageForLevelId,
} from '../data/curriculumCpAtp';
import { computeGhostPath, runSimulation, SimulationResult } from '../utils/simulation';
import { countTotalBlocks, blocksToPython, getLevelThresholds } from '../utils/codeConverter';
import { sounds } from '../utils/audio';
import { UiLanguage, UiThemeMode } from '../utils/settings';
import { getLevelBonusObjective, evaluateBonusObjective } from '../utils/bonusObjectives';
import { getUiText } from '../utils/i18n';
import {
  loadAiLabModal,
  loadCertificateModal,
  loadChallengeModal,
  loadConceptModal,
  loadConceptQuizModal,
  loadCurriculumModal,
  loadGoogleCloudSyncModal,
  loadGuideModal,
  loadHintModal,
  loadInteractiveCodingTutorialModal,
  loadLeaderboardModal,
  loadLevelSelectModal,
  loadMissionBriefingModal,
  loadSandboxEditor,
  loadSettingsModal,
  loadSkinSelectorModal,
  prefetchPlayingModals,
  safePrefetch,
} from '../utils/preload';
import type { PeerChallengePayload } from '../utils/challengeShare';
import {
  generateDailyChallengeLevel,
  getTodayDateKey,
  recordDailyCompletion,
} from '../utils/dailyChallenge';
import { syncProgressIfSignedIn } from '../services/cloudSyncLoader';
import { syncStudentProgressToRoom } from '../services/classroomService';
import { getQuizForZone } from '../data/quizzes';
import {
  getSandboxMapSignature,
  markSandboxSignatureVerified,
} from '../utils/sandboxStorage';
import {
  calculateVictoryXpGain,
  computePilotXp,
  recordQuestProgressFromVictory,
  VictoryXpGain,
} from '../utils/gamification';

import { IsometricCanvas } from './IsometricCanvas';
import { BlockWorkspace } from './BlockWorkspace';
import { ConceptBar } from './ConceptBar';
import { CyberTerminalInspector } from './CyberTerminalInspector';
import { MissionWalkthrough } from './MissionWalkthrough';
import { FeatureGuideOverlay } from './FeatureGuideOverlay';
import type { TutorialEntryContext } from './InteractiveCodingTutorialModal';
import { VictoryParticlesCanvas } from './VictoryParticlesCanvas';
import {
  FeatureGuideDefinition,
  FeatureGuideId,
  getLevelFeatureGuides,
} from '../data/featureGuides';

const VictoryModal = lazy(loadVictoryModalFromPreload);
const LevelSelectModal = lazy(loadLevelSelectModal);
const HintModal = lazy(loadHintModal);
const SandboxEditor = lazy(loadSandboxEditor);
const InteractiveCodingTutorialModal = lazy(loadInteractiveCodingTutorialModal);
const LevelTipsModal = lazy(() =>
  import('./LevelTipsModal').then((m) => ({ default: m.LevelTipsModal }))
);
const MissionBriefingModal = lazy(loadMissionBriefingModal);

function loadVictoryModalFromPreload() {
  return import('./VictoryModal').then((m) => ({ default: m.VictoryModal }));
}

import { OdibotModeIcon } from './OdibotIcons';
import {
  Award,
  Play,
  RotateCcw,
  StepForward,
  StepBack,
  Pause,
  Lightbulb,
  ArrowLeft,
  Volume2,
  VolumeX,
  Gauge,
  Sparkles,
  AlertTriangle,
  Battery,
  ListOrdered,
  Variable,
  HelpCircle,
  Cloud,
  CheckCircle2,
  Menu,
  X,
  Bot,
  Radio,
  Swords,
  Languages,
} from 'lucide-react';

export type GameLaunchMode =
  | 'DEFAULT'
  | 'LEVEL_SELECT'
  | 'DEBUG'
  | 'SANDBOX'
  | 'DAILY'
  | 'LEVEL_ID';

interface ProgramSnapshot {
  main: BlockCommand[];
  f1: BlockCommand[];
  f2: BlockCommand[];
}

const DRAFT_STORAGE_KEY = 'kodibot_drafts_v1';

interface StoredDraftEntry {
  main: BlockCommand[];
  f1: BlockCommand[];
  f2: BlockCommand[];
  updatedAt: number;
}

function cloneBlockList(list: BlockCommand[]): BlockCommand[] {
  return list.map((b) => ({
    ...b,
    children: b.children ? cloneBlockList(b.children) : undefined,
    elseChildren: b.elseChildren ? cloneBlockList(b.elseChildren) : undefined,
  }));
}

function cloneLevelTiles(grid: TileData[][]): TileData[][] {
  return grid.map((row) =>
    row.map((t) => ({
      ...t,
      portalTarget: t.portalTarget ? { ...t.portalTarget } : undefined,
      switchTargetCoords: t.switchTargetCoords
        ? t.switchTargetCoords.map((c) => ({ ...c }))
        : undefined,
      surprise: t.surprise
        ? {
            ...t.surprise,
            targetCoords: t.surprise.targetCoords
              ? t.surprise.targetCoords.map((c) => ({ ...c }))
              : undefined,
            portalDest: t.surprise.portalDest ? { ...t.surprise.portalDest } : undefined,
          }
        : undefined,
    }))
  );
}

function cloneProgramSnapshot(
  main: BlockCommand[],
  f1: BlockCommand[],
  f2: BlockCommand[]
): ProgramSnapshot {
  return {
    main: cloneBlockList(main),
    f1: cloneBlockList(f1),
    f2: cloneBlockList(f2),
  };
}

function loadLevelDraft(levelId: string): ProgramSnapshot | null {
  if (levelId.startsWith('sandbox-')) return null;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StoredDraftEntry>;
    const entry = parsed?.[levelId];
    if (!entry || !Array.isArray(entry.main)) return null;
    return {
      main: cloneBlockList(entry.main),
      f1: Array.isArray(entry.f1) ? cloneBlockList(entry.f1) : [],
      f2: Array.isArray(entry.f2) ? cloneBlockList(entry.f2) : [],
    };
  } catch {
    return null;
  }
}

function saveLevelDraft(levelId: string, prog: ProgramSnapshot): void {
  if (levelId.startsWith('sandbox-')) return;
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    const parsed: Record<string, StoredDraftEntry> = raw ? JSON.parse(raw) : {};
    const total = prog.main.length + prog.f1.length + prog.f2.length;
    if (total === 0) {
      delete parsed[levelId];
    } else {
      parsed[levelId] = {
        main: prog.main,
        f1: prog.f1,
        f2: prog.f2,
        updatedAt: Date.now(),
      };
    }
    const keys = Object.keys(parsed);
    if (keys.length > 35) {
      keys
        .sort((a, b) => (parsed[a]?.updatedAt || 0) - (parsed[b]?.updatedAt || 0))
        .slice(0, keys.length - 35)
        .forEach((k) => {
          delete parsed[k];
        });
    }
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

interface GameSessionProps {
  progress: UserProgress;
  setProgress: React.Dispatch<React.SetStateAction<UserProgress>>;
  activeStage?: EducationStage;
  onSelectStage?: (stage: EducationStage) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onBackToTitle: () => void;
  onOpenConceptModal: (topic?: string) => void;
  onOpenCurriculum?: () => void;
  onOpenSettings?: () => void;
  onOpenAiLab?: () => void;
  onOpenQuiz?: (quizId?: string) => void;
  colorblindMode?: boolean;
  ttsEnabled?: boolean;
  uiTheme?: UiThemeMode;
  uiLanguage?: UiLanguage;
  onToggleUiLanguage?: () => void;
  onDailyChallengeCompleted?: () => void;
  onOpenGuide: () => void;
  onOpenGoogleSync: () => void;
  onOpenLeaderboard: () => void;
  onOpenSkinSelector: () => void;
  onOpenCertificate?: () => void;
  onOpenChallenge?: () => void;
  onOpenCreateChallenge?: (level: LevelDefinition, blocksUsed: number, starsEarned: number) => void;
  activePeerChallenge?: PeerChallengePayload | null;
  onClearPeerChallenge?: () => void;
  externalModalOpen: boolean;
  launchMode: GameLaunchMode;
  launchNonce: number;
  launchTargetLevelId?: string;
  walkthroughReplayNonce: number;
}

const ModalFallback = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85">
    <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-2 shadow-xl">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
      <span>Membuka menu...</span>
    </div>
  </div>
);

export const GameSession: React.FC<GameSessionProps> = ({
  progress,
  setProgress,
  activeStage = 'SD',
  onSelectStage,
  isMuted,
  onToggleMute,
  onBackToTitle,
  onOpenConceptModal,
  onOpenCurriculum,
  onOpenSettings,
  onOpenAiLab,
  onOpenQuiz,
  colorblindMode = false,
  ttsEnabled = false,
  uiTheme = 'neon',
  uiLanguage = 'id',
  onToggleUiLanguage,
  onDailyChallengeCompleted,
  onOpenGuide,
  onOpenGoogleSync,
  onOpenLeaderboard,
  onOpenSkinSelector,
  onOpenCertificate,
  onOpenChallenge,
  onOpenCreateChallenge,
  activePeerChallenge = null,
  onClearPeerChallenge,
  externalModalOpen,
  launchMode,
  launchNonce,
  launchTargetLevelId,
  walkthroughReplayNonce,
}) => {
  const isEn = uiLanguage === 'en';
  const uiText = useMemo(() => getUiText(uiLanguage), [uiLanguage]);
  const [currentLevel, setCurrentLevel] = useState<LevelDefinition>(ALL_LEVELS[0]);
  const currentBonusObjective = useMemo(
    () => getLevelBonusObjective(currentLevel),
    [currentLevel]
  );
  const [bonusAchievedThisRun, setBonusAchievedThisRun] = useState(false);

  // Level runtime state (pre-populated from initial level so Frame 1 renders cleanly)
  const [tiles, setTiles] = useState<TileData[][]>(() => cloneLevelTiles(ALL_LEVELS[0].tiles));
  const [robotState, setRobotState] = useState<{
    x: number;
    y: number;
    height: number;
    dir: Direction;
  }>(() => ({
    x: ALL_LEVELS[0].startPos.x,
    y: ALL_LEVELS[0].startPos.y,
    height:
      ALL_LEVELS[0].tiles[ALL_LEVELS[0].startPos.y]?.[ALL_LEVELS[0].startPos.x]?.height || 0,
    dir: ALL_LEVELS[0].startDir,
  }));
  const [crystalsCollected, setCrystalsCollected] = useState(0);
  const [crystalAnimTick, setCrystalAnimTick] = useState(0);
  const prevCrystalsRef = useRef(0);

  // Live computer memory variables & lists state
  const [currentVariables, setCurrentVariables] = useState<Record<string, number>>({});
  const [currentLists, setCurrentLists] = useState<Record<string, string[]>>({});

  // Coding blocks + Undo/Redo History + Draft Auto-Save refs
  const [mainBlocks, setMainBlocks] = useState<BlockCommand[]>([]);
  const [f1Blocks, setF1Blocks] = useState<BlockCommand[]>([]);
  const [f2Blocks, setF2Blocks] = useState<BlockCommand[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const historyRef = useRef<ProgramSnapshot[]>([{ main: [], f1: [], f2: [] }]);
  const historyIndexRef = useRef<number>(0);
  const lastSerializedHistoryRef = useRef<string>(
    JSON.stringify({ main: [], f1: [], f2: [] })
  );
  const skipHistoryRecordRef = useRef<boolean>(false);
  const hydratedLevelIdRef = useRef<string | null>(null);
  const lastRunBlockCountRef = useRef<number | null>(null);

  const resetHistoryWith = useCallback(
    (main: BlockCommand[], f1: BlockCommand[], f2: BlockCommand[]) => {
      const snap = cloneProgramSnapshot(main, f1, f2);
      historyRef.current = [snap];
      historyIndexRef.current = 0;
      lastSerializedHistoryRef.current = JSON.stringify(snap);
      skipHistoryRecordRef.current = true;
      setCanUndo(false);
      setCanRedo(false);
    },
    []
  );

  // Track edits in Undo/Redo stack & auto-save level drafts
  useEffect(() => {
    const snap = cloneProgramSnapshot(mainBlocks, f1Blocks, f2Blocks);
    const serialized = JSON.stringify(snap);

    if (skipHistoryRecordRef.current) {
      skipHistoryRecordRef.current = false;
    } else if (serialized !== lastSerializedHistoryRef.current) {
      const sliced = historyRef.current.slice(0, historyIndexRef.current + 1);
      sliced.push(snap);
      if (sliced.length > 40) {
        sliced.shift();
      }
      historyRef.current = sliced;
      historyIndexRef.current = sliced.length - 1;
      lastSerializedHistoryRef.current = serialized;
      setCanUndo(historyIndexRef.current > 0);
      setCanRedo(false);
    }

    if (hydratedLevelIdRef.current !== currentLevel.id) return;
    const timer = setTimeout(() => {
      saveLevelDraft(currentLevel.id, snap);
    }, 400);
    return () => clearTimeout(timer);
  }, [currentLevel.id, mainBlocks, f1Blocks, f2Blocks]);

  // Simulation & Step Debugger state
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationSpeed, setSimulationSpeed] = useState<0.5 | 1 | 2>(1);
  const [activeExecutingBlockId, setActiveExecutingBlockId] = useState<string | undefined>(undefined);
  const [activeAction, setActiveAction] = useState<string | undefined>(undefined);
  const [simulationErrorMessage, setSimulationErrorMessage] = useState<string | null>(null);
  const [errorTileCoord, setErrorTileCoord] = useState<{ x: number; y: number } | null>(null);
  const [errorBlockId, setErrorBlockId] = useState<string | null>(null);
  const [errorBlockScope, setErrorBlockScope] = useState<'MAIN' | 'F1' | 'F2' | null>(null);
  const [focusBlockNonce, setFocusBlockNonce] = useState(0);
  const [breakpoints, setBreakpoints] = useState<Set<string>>(() => new Set());
  const [pausedAtBreakpoint, setPausedAtBreakpoint] = useState(false);
  const [pausedBreakpointBlockId, setPausedBreakpointBlockId] = useState<string | null>(null);
  const [currentStepIdxState, setCurrentStepIdxState] = useState(0);
  const [activeSurpriseBanner, setActiveSurpriseBanner] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [surpriseEventTick, setSurpriseEventTick] = useState<{
    id: string;
    x: number;
    y: number;
    tick: number;
  } | null>(null);
  const surpriseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerSurpriseBanner = useCallback(
    (title: string, message: string, id: string, x: number, y: number) => {
      sounds.playSurprise();
      setActiveSurpriseBanner({ title, message });
      setSurpriseEventTick((prev) => ({ id, x, y, tick: (prev?.tick || 0) + 1 }));
      if (surpriseTimerRef.current) clearTimeout(surpriseTimerRef.current);
      surpriseTimerRef.current = setTimeout(() => {
        setActiveSurpriseBanner(null);
        surpriseTimerRef.current = null;
      }, 4800);
    },
    []
  );

  const ghostPath = useMemo(() => {
    if (mainBlocks.length === 0) return null;
    return computeGhostPath(currentLevel, mainBlocks, f1Blocks, f2Blocks);
  }, [currentLevel, mainBlocks, f1Blocks, f2Blocks]);

  // Clear old diagnostic error markers when student edits blocks
  useEffect(() => {
    if (!isSimulating) {
      setErrorTileCoord(null);
      setErrorBlockId(null);
      setErrorBlockScope(null);
    }
  }, [mainBlocks, f1Blocks, f2Blocks, isSimulating]);

  // Victory celebration state
  const [isVictory, setIsVictory] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [starsEarned, setStarsEarned] = useState(0);
  const [newlyUnlockedBadges, setNewlyUnlockedBadges] = useState<AchievementBadgeStatus[]>([]);
  const [lastVictoryXpGain, setLastVictoryXpGain] = useState<VictoryXpGain | null>(null);
  const [lastVictoryPrevXp, setLastVictoryPrevXp] = useState(0);
  const [lastVictoryNewXp, setLastVictoryNewXp] = useState(0);
  const [lastVictoryWinStreak, setLastVictoryWinStreak] = useState(0);

  // In-session Modals
  const [showLevelSelect, setShowLevelSelect] = useState(() => launchMode === 'LEVEL_SELECT');
  const [showHintModal, setShowHintModal] = useState(false);
  const [showSandbox, setShowSandbox] = useState(() => launchMode === 'SANDBOX');
  const [showLevelTips, setShowLevelTips] = useState(false);
  const [showMissionBriefing, setShowMissionBriefing] = useState(false);
  const [levelFailureCount, setLevelFailureCount] = useState(0);
  const [lastFailureReason, setLastFailureReason] = useState<string | null>(null);

  // Auto-Run (Jalan Otomatis) State & Countdown
  const [autoRunEnabled, setAutoRunEnabled] = useState<boolean>(() => {
    try {
      localStorage.removeItem('odibot_autorun');
      const saved = localStorage.getItem('odibot_autorun_v2');
      return saved === 'true';
    } catch {
      return false;
    }
  });
  const [autoRunCountdown, setAutoRunCountdown] = useState<number | null>(null);
  const [mobileTab, setMobileTab] = useState<'ARENA' | 'CODE'>('ARENA');
  const [showMobileMoreMenu, setShowMobileMoreMenu] = useState(false);
  const studioMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showMobileMoreMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (studioMenuRef.current && !studioMenuRef.current.contains(e.target as Node)) {
        setShowMobileMoreMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMobileMoreMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showMobileMoreMenu]);

  // Interactive First-Time Mission Walkthrough
  const [walkthroughDone, setWalkthroughDone] = useState<boolean>(() => {
    try {
      return localStorage.getItem('odibot_walkthrough_done_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const walkthroughArenaRef = useRef<HTMLDivElement | null>(null);
  const walkthroughWorkspaceRef = useRef<HTMLDivElement | null>(null);
  const walkthroughDesktopPlaybackRef = useRef<HTMLDivElement | null>(null);
  const walkthroughMobileDockRef = useRef<HTMLDivElement | null>(null);

  // Per-feature onboarding guides (auto-shown once when entering a level with new mechanics like F1)
  const [seenFeatures, setSeenFeatures] = useState<FeatureGuideId[]>(() => {
    try {
      const raw = localStorage.getItem('odibot_seen_features_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as FeatureGuideId[]) : [];
    } catch {
      return [];
    }
  });
  const [activeFeatureGuides, setActiveFeatureGuides] = useState<FeatureGuideDefinition[]>([]);

  // Interactive Coding Tutorial (auto-triggered on first Sandbox open or via Tutorial menu)
  const [sandboxTutorialDone, setSandboxTutorialDone] = useState<boolean>(() => {
    try {
      return localStorage.getItem('odibot_interactive_tutorial_sandbox_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [interactiveTutorialContext, setInteractiveTutorialContext] =
    useState<TutorialEntryContext | null>(null);

  // Cyber Terminal Execution History
  const [executionHistory, setExecutionHistory] = useState<ExecutionStep[]>([]);

  // Step simulation queue and runner ref
  const simulationStepsRef = useRef<ExecutionStep[]>([]);
  const currentSimResultRef = useRef<SimulationResult | null>(null);
  const currentStepIndexRef = useRef<number>(0);
  const simulationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const victoryModalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const simulationRunIdRef = useRef<number>(0);
  const lastAutoRunSignatureRef = useRef<string>('');
  const processNextStepRef = useRef<(simResult: SimulationResult, runId: number) => void>(() => {});
  const handleRunCodeRef = useRef<() => void>(() => {});
  const isSimulatingRef = useRef<boolean>(false);
  const breakpointsRef = useRef<Set<string>>(breakpoints);
  breakpointsRef.current = breakpoints;
  const skipNextBreakpointCheckRef = useRef<boolean>(false);
  const levelStartTimeRef = useRef<number>(Date.now());
  const levelAttemptsRef = useRef<number>(0);
  const levelFailureCountRef = useRef<number>(0);
  const runFailureRecordedRef = useRef<boolean>(false);
  const tipsAutoOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressRef = useRef<UserProgress>(progress);
  progressRef.current = progress;

  useEffect(() => {
    prefetchPlayingModals();
  }, []);

  useEffect(() => {
    sounds.setBgmScene(currentLevel.isDebuggingChallenge ? 'DEBUG' : 'MISSION');
  }, [currentLevel.id, currentLevel.isDebuggingChallenge]);

  const recordLevelFailure = useCallback((reason?: string) => {
    if (runFailureRecordedRef.current) return;
    runFailureRecordedRef.current = true;

    const next = levelFailureCountRef.current + 1;
    levelFailureCountRef.current = next;
    setLevelFailureCount(next);
    if (reason) {
      setLastFailureReason(reason);
    }

    if (
      !currentLevel.id.startsWith('sandbox-') &&
      !currentLevel.id.startsWith('community-') &&
      (progressRef.current.stats?.winStreak || 0) > 0
    ) {
      const prev = progressRef.current;
      const updated: UserProgress = {
        ...prev,
        stats: {
          ...(prev.stats || {}),
          winStreak: 0,
        },
      };
      progressRef.current = updated;
      setProgress(updated);
      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}
    }

    if (next === 3) {
      if (tipsAutoOpenTimerRef.current) {
        clearTimeout(tipsAutoOpenTimerRef.current);
      }
      tipsAutoOpenTimerRef.current = setTimeout(() => {
        setShowLevelTips(true);
        tipsAutoOpenTimerRef.current = null;
      }, 480);
    }
  }, [currentLevel.id, setProgress]);

  const triggerVictorySequence = useCallback(() => {
    if (victoryModalTimerRef.current) {
      clearTimeout(victoryModalTimerRef.current);
      victoryModalTimerRef.current = null;
    }
    if (tipsAutoOpenTimerRef.current) {
      clearTimeout(tipsAutoOpenTimerRef.current);
      tipsAutoOpenTimerRef.current = null;
    }
    levelFailureCountRef.current = 0;
    setLevelFailureCount(0);
    setLastFailureReason(null);
    setShowLevelTips(false);
    sounds.playLevelClear();
    setIsVictory(true);
    setShowVictoryModal(false);
    victoryModalTimerRef.current = setTimeout(() => {
      setShowVictoryModal(true);
      victoryModalTimerRef.current = null;
    }, 950);
  }, []);

  useEffect(() => {
    return () => {
      if (victoryModalTimerRef.current) {
        clearTimeout(victoryModalTimerRef.current);
      }
      if (simulationTimerRef.current) {
        clearTimeout(simulationTimerRef.current);
      }
      if (tipsAutoOpenTimerRef.current) {
        clearTimeout(tipsAutoOpenTimerRef.current);
      }
      if (surpriseTimerRef.current) {
        clearTimeout(surpriseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (crystalsCollected > prevCrystalsRef.current) {
      setCrystalAnimTick((t) => t + 1);
    }
    prevCrystalsRef.current = crystalsCollected;
  }, [crystalsCollected]);

  useEffect(() => {
    if (crystalAnimTick === 0) return;
    const timer = setTimeout(() => setCrystalAnimTick(0), 900);
    return () => clearTimeout(timer);
  }, [crystalAnimTick]);

  // Load a level and configure initial state
  const loadLevel = useCallback((level: LevelDefinition) => {
    simulationRunIdRef.current += 1;
    lastAutoRunSignatureRef.current = '';
    levelStartTimeRef.current = Date.now();
    levelAttemptsRef.current = 0;
    levelFailureCountRef.current = 0;
    runFailureRecordedRef.current = false;
    if (tipsAutoOpenTimerRef.current) {
      clearTimeout(tipsAutoOpenTimerRef.current);
      tipsAutoOpenTimerRef.current = null;
    }
    setLevelFailureCount(0);
    setLastFailureReason(null);
    setShowLevelTips(false);
    setAutoRunCountdown(null);
    setCurrentLevel(level);
    setIsSimulating(false);
    setPausedAtBreakpoint(false);
    setPausedBreakpointBlockId(null);
    skipNextBreakpointCheckRef.current = false;
    setBreakpoints(new Set());
    simulationStepsRef.current = [];
    currentSimResultRef.current = null;
    currentStepIndexRef.current = 0;
    setCurrentStepIdxState(0);
    setIsVictory(false);
    setShowVictoryModal(false);
    setBonusAchievedThisRun(false);

    // Auto-show Mission Briefing when entering a new Sector (Sector 2+) or Surprise mission for the first time
    if (!level.id.startsWith('sandbox-') && !level.id.startsWith('daily-')) {
      const hasSurpriseTile = level.tiles.some((r) => r.some((t) => Boolean(t.surprise)));
      const isSectorIntro =
        level.zoneId !== 'zone-1' &&
        (level.id.endsWith('-1') || level.id === 'dbg-1' || hasSurpriseTile);
      if (isSectorIntro) {
        try {
          const seenRaw = localStorage.getItem('odibot_seen_briefings_v1');
          const seenList: string[] = seenRaw ? JSON.parse(seenRaw) : [];
          const seenKey = hasSurpriseTile ? level.id : level.zoneId;
          if (Array.isArray(seenList) && !seenList.includes(seenKey)) {
            const nextSeen = [seenKey, ...seenList].slice(0, 40);
            localStorage.setItem('odibot_seen_briefings_v1', JSON.stringify(nextSeen));
            setShowMissionBriefing(true);
          }
        } catch {}
      }
    }
    setNewlyUnlockedBadges([]);
    setLastVictoryXpGain(null);
    setLastVictoryPrevXp(0);
    setLastVictoryNewXp(0);
    setLastVictoryWinStreak(0);
    setSimulationErrorMessage(null);
    setErrorTileCoord(null);
    setErrorBlockId(null);
    setErrorBlockScope(null);
    setActiveSurpriseBanner(null);
    setSurpriseEventTick(null);
    setActiveExecutingBlockId(undefined);
    setActiveAction('RESET');
    setExecutionHistory([]);

    if (victoryModalTimerRef.current) {
      clearTimeout(victoryModalTimerRef.current);
      victoryModalTimerRef.current = null;
    }
    if (simulationTimerRef.current) {
      clearTimeout(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }
    if (surpriseTimerRef.current) {
      clearTimeout(surpriseTimerRef.current);
      surpriseTimerRef.current = null;
    }

    const clonedTiles = cloneLevelTiles(level.tiles);
    setTiles(clonedTiles);

    const initialHeight = clonedTiles[level.startPos.y]?.[level.startPos.x]?.height ?? 0;
    setRobotState({
      x: level.startPos.x,
      y: level.startPos.y,
      height: initialHeight,
      dir: level.startDir,
    });
    setCrystalsCollected(0);
    setCurrentVariables({ ...(level.initialVariables || {}) });
    setCurrentLists({ ...(level.initialLists || {}) });

    const savedDraft = loadLevelDraft(level.id);
    hydratedLevelIdRef.current = level.id;
    lastRunBlockCountRef.current = null;

    if (
      savedDraft &&
      (savedDraft.main.length > 0 || savedDraft.f1.length > 0 || savedDraft.f2.length > 0)
    ) {
      resetHistoryWith(savedDraft.main, savedDraft.f1, savedDraft.f2);
      setMainBlocks(savedDraft.main);
      setF1Blocks(savedDraft.f1);
      setF2Blocks(savedDraft.f2);
      lastAutoRunSignatureRef.current = JSON.stringify({
        levelId: level.id,
        mainBlocks: savedDraft.main,
        f1Blocks: savedDraft.f1,
        f2Blocks: savedDraft.f2,
      });
    } else if (level.isDebuggingChallenge && level.buggySolution) {
      const cloneWithIds = (list: BlockCommand[], prefix: string): BlockCommand[] =>
        list.map((b) => ({
          ...b,
          id: `${prefix}-${Math.random().toString(36).substring(2, 8)}`,
          children: b.children ? cloneWithIds(b.children, prefix) : undefined,
          elseChildren: b.elseChildren ? cloneWithIds(b.elseChildren, prefix) : undefined,
        }));
      const buggyMain = cloneWithIds(level.buggySolution.main, 'dbg');
      const buggyF1 = level.buggySolution.f1
        ? cloneWithIds(level.buggySolution.f1, 'dbg')
        : [];
      const buggyF2 = level.buggySolution.f2
        ? cloneWithIds(level.buggySolution.f2, 'dbg')
        : [];
      resetHistoryWith(buggyMain, buggyF1, buggyF2);
      setMainBlocks(buggyMain);
      setF1Blocks(buggyF1);
      setF2Blocks(buggyF2);
      lastAutoRunSignatureRef.current = JSON.stringify({
        levelId: level.id,
        mainBlocks: buggyMain,
        f1Blocks: buggyF1,
        f2Blocks: buggyF2,
      });
    } else {
      resetHistoryWith([], [], []);
      setMainBlocks([]);
      setF1Blocks([]);
      setF2Blocks([]);
    }
  }, [resetHistoryWith]);

  const handleUndo = useCallback(() => {
    if (isSimulating || historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    const snap = cloneProgramSnapshot(
      historyRef.current[historyIndexRef.current].main,
      historyRef.current[historyIndexRef.current].f1,
      historyRef.current[historyIndexRef.current].f2
    );
    skipHistoryRecordRef.current = true;
    lastSerializedHistoryRef.current = JSON.stringify(snap);
    setMainBlocks(snap.main);
    setF1Blocks(snap.f1);
    setF2Blocks(snap.f2);
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, [isSimulating]);

  const handleRedo = useCallback(() => {
    if (isSimulating || historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    const snap = cloneProgramSnapshot(
      historyRef.current[historyIndexRef.current].main,
      historyRef.current[historyIndexRef.current].f1,
      historyRef.current[historyIndexRef.current].f2
    );
    skipHistoryRecordRef.current = true;
    lastSerializedHistoryRef.current = JSON.stringify(snap);
    setMainBlocks(snap.main);
    setF1Blocks(snap.f1);
    setF2Blocks(snap.f2);
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, [isSimulating]);

  // Handle launch intents from TitleScreen / CurriculumModal
  const lastHandledLaunchNonceRef = useRef<number>(-1);
  useEffect(() => {
    if (lastHandledLaunchNonceRef.current === launchNonce) return;
    lastHandledLaunchNonceRef.current = launchNonce;

    if (launchMode === 'DEBUG') {
      const firstDebugLevel = ALL_LEVELS.find((l) => l.isDebuggingChallenge) || ALL_LEVELS[0];
      loadLevel(firstDebugLevel);
      setShowLevelSelect(false);
      setShowSandbox(false);
    } else if (launchMode === 'DAILY') {
      loadLevel(generateDailyChallengeLevel());
      setShowLevelSelect(false);
      setShowSandbox(false);
    } else if (launchMode === 'LEVEL_ID') {
      const targetLevel =
        (launchTargetLevelId && ALL_LEVELS.find((l) => l.id === launchTargetLevelId)) ||
        ALL_LEVELS[0];
      loadLevel(targetLevel);
      setShowLevelSelect(false);
      setShowSandbox(false);
    } else if (launchMode === 'LEVEL_SELECT') {
      if (tiles.length === 0) {
        loadLevel(ALL_LEVELS[0]);
      }
      setShowLevelSelect(true);
      setShowSandbox(false);
    } else if (launchMode === 'SANDBOX') {
      if (tiles.length === 0) {
        loadLevel(ALL_LEVELS[0]);
      }
      setShowSandbox(true);
      setShowLevelSelect(false);
    } else {
      const completed = progressRef.current.completedLevels || {};
      const stagePool = getLevelsForStage(activeStage);
      const resumeLevel =
        stagePool.find((l) => !completed[l.id]) ||
        stagePool[0] ||
        ALL_LEVELS.find((l) => !completed[l.id]) ||
        ALL_LEVELS[0];
      const alreadyCleanOnTarget =
        currentLevel.id === resumeLevel.id &&
        tiles.length > 0 &&
        executionHistory.length === 0 &&
        crystalsCollected === 0 &&
        !isVictory &&
        robotState.x === resumeLevel.startPos.x &&
        robotState.y === resumeLevel.startPos.y &&
        robotState.dir === resumeLevel.startDir;

      if (!alreadyCleanOnTarget) {
        loadLevel(resumeLevel);
      }
      setShowLevelSelect(false);
      setShowSandbox(false);
    }
  }, [
    launchMode,
    launchNonce,
    launchTargetLevelId,
    activeStage,
    loadLevel,
    currentLevel.id,
    tiles.length,
    executionHistory.length,
    crystalsCollected,
    isVictory,
    robotState,
  ]);

  // Trigger walkthrough replay when requested from GuideModal
  const lastWalkthroughNonceRef = useRef(0);
  useEffect(() => {
    if (walkthroughReplayNonce > lastWalkthroughNonceRef.current) {
      lastWalkthroughNonceRef.current = walkthroughReplayNonce;
      const t = setTimeout(() => setShowWalkthrough(true), 120);
      return () => clearTimeout(t);
    }
  }, [walkthroughReplayNonce]);

  const handleLoadStarterCode = useCallback(() => {
    const cloneWithIds = (list: BlockCommand[], prefix: string): BlockCommand[] =>
      list.map((b) => ({
        ...b,
        id: `${prefix}-${Math.random().toString(36).substring(2, 8)}`,
        children: b.children ? cloneWithIds(b.children, prefix) : undefined,
        elseChildren: b.elseChildren ? cloneWithIds(b.elseChildren, prefix) : undefined,
      }));

    if (currentLevel.starterBlocks) {
      setMainBlocks(cloneWithIds(currentLevel.starterBlocks.main, 'st'));
      setF1Blocks(
        currentLevel.starterBlocks.f1
          ? cloneWithIds(currentLevel.starterBlocks.f1, 'st')
          : []
      );
      setF2Blocks(
        currentLevel.starterBlocks.f2
          ? cloneWithIds(currentLevel.starterBlocks.f2, 'st')
          : []
      );
      sounds.playClick();
    } else if (currentLevel.isDebuggingChallenge && currentLevel.buggySolution) {
      setMainBlocks(cloneWithIds(currentLevel.buggySolution.main, 'dbg'));
      setF1Blocks(
        currentLevel.buggySolution.f1
          ? cloneWithIds(currentLevel.buggySolution.f1, 'dbg')
          : []
      );
      setF2Blocks(
        currentLevel.buggySolution.f2
          ? cloneWithIds(currentLevel.buggySolution.f2, 'dbg')
          : []
      );
      sounds.playClick();
    }
  }, [currentLevel]);

  const handleToggleBreakpoint = useCallback((id: string) => {
    sounds.playClick();
    setBreakpoints((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const resetLevelState = useCallback(() => {
    simulationRunIdRef.current += 1;
    setAutoRunCountdown(null);
    setIsSimulating(false);
    setPausedAtBreakpoint(false);
    setPausedBreakpointBlockId(null);
    skipNextBreakpointCheckRef.current = false;
    simulationStepsRef.current = [];
    currentSimResultRef.current = null;
    currentStepIndexRef.current = 0;
    setCurrentStepIdxState(0);
    setIsVictory(false);
    setShowVictoryModal(false);
    setBonusAchievedThisRun(false);
    setNewlyUnlockedBadges([]);
    setLastVictoryXpGain(null);
    setLastVictoryPrevXp(0);
    setLastVictoryNewXp(0);
    setLastVictoryWinStreak(0);
    setSimulationErrorMessage(null);
    setErrorTileCoord(null);
    setErrorBlockId(null);
    setErrorBlockScope(null);
    setActiveSurpriseBanner(null);
    setSurpriseEventTick(null);
    setActiveExecutingBlockId(undefined);
    setActiveAction('RESET');

    if (victoryModalTimerRef.current) {
      clearTimeout(victoryModalTimerRef.current);
      victoryModalTimerRef.current = null;
    }
    if (simulationTimerRef.current) {
      clearTimeout(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }
    if (surpriseTimerRef.current) {
      clearTimeout(surpriseTimerRef.current);
      surpriseTimerRef.current = null;
    }

    const clonedTiles = cloneLevelTiles(currentLevel.tiles);
    setTiles(clonedTiles);

    const initialHeight = clonedTiles[currentLevel.startPos.y]?.[currentLevel.startPos.x]?.height ?? 0;
    setRobotState({
      x: currentLevel.startPos.x,
      y: currentLevel.startPos.y,
      height: initialHeight,
      dir: currentLevel.startDir,
    });
    setCrystalsCollected(0);
    setCurrentVariables({ ...(currentLevel.initialVariables || {}) });
    setCurrentLists(
      Object.fromEntries(
        Object.entries(currentLevel.initialLists || {}).map(([k, arr]) => [k, [...arr]])
      )
    );
    setExecutionHistory([]);
  }, [currentLevel]);

  const executeStep = useCallback((step: ExecutionStep) => {
    setActiveExecutingBlockId(step.blockId);
    setActiveAction(step.action);
    setExecutionHistory((prev) => [...prev, step]);

    switch (step.action) {
      case 'MOVE_FORWARD':
        sounds.playStep();
        break;
      case 'TURN_LEFT':
      case 'TURN_RIGHT':
        sounds.playTurn();
        break;
      case 'JUMP':
        sounds.playJump();
        break;
      case 'COLLECT':
        if (step.status === 'SUCCESS') {
          sounds.playCollect();
        }
        break;
      case 'TOGGLE_SWITCH':
        sounds.playSwitch();
        break;
      case 'SET_VAR':
      case 'CHANGE_VAR':
        sounds.playRobotProcess('var');
        break;
      case 'CALL_F1':
      case 'CALL_F2':
        sounds.playRobotProcess('func');
        break;
      case 'REPEAT':
      case 'WHILE_VAR':
      case 'IF_VAR':
      case 'IF_COLOR':
      case 'IF_OBSTACLE':
      case 'READ_LIST':
        if (step.status === 'SUCCESS') {
          sounds.playThink();
        }
        break;
    }

    setRobotState(step.robotState);
    setCrystalsCollected(step.crystalsCollected);

    if (step.variablesSnapshot) {
      setCurrentVariables(step.variablesSnapshot);
    }
    if (step.listsSnapshot) {
      setCurrentLists(step.listsSnapshot);
    }

    if (step.tileStateChanges && step.tileStateChanges.length > 0) {
      setTiles((prev) => {
        const copy = cloneLevelTiles(prev);
        step.tileStateChanges?.forEach((chg) => {
          if (copy[chg.y]?.[chg.x]) {
            if (chg.type !== undefined) copy[chg.y][chg.x].type = chg.type;
            if (chg.height !== undefined) copy[chg.y][chg.x].height = chg.height;
            if (chg.hasCrystal !== undefined) copy[chg.y][chg.x].hasCrystal = chg.hasCrystal;
            if (chg.hasCrate !== undefined) copy[chg.y][chg.x].hasCrate = chg.hasCrate;
            if (chg.isSwitchActive !== undefined) copy[chg.y][chg.x].isSwitchActive = chg.isSwitchActive;
            if (chg.isHazardActive !== undefined) copy[chg.y][chg.x].isHazardActive = chg.isHazardActive;
            if (chg.isChargerUsed !== undefined) copy[chg.y][chg.x].isChargerUsed = chg.isChargerUsed;
            if (chg.portalPairId !== undefined) copy[chg.y][chg.x].portalPairId = chg.portalPairId;
            if (chg.portalTarget !== undefined) copy[chg.y][chg.x].portalTarget = { ...chg.portalTarget };
            if (chg.surpriseTriggered && copy[chg.y][chg.x].surprise) {
              copy[chg.y][chg.x].surprise = {
                ...copy[chg.y][chg.x].surprise!,
                triggered: true,
              };
            }
          }
        });
        return copy;
      });
    }

    if (step.surpriseTriggered) {
      triggerSurpriseBanner(
        step.surpriseTriggered.title,
        step.surpriseTriggered.message,
        step.surpriseTriggered.id,
        step.surpriseTriggered.x,
        step.surpriseTriggered.y
      );
    }

    if (
      step.status === 'FALLEN' ||
      step.status === 'BLOCKED' ||
      step.status === 'ZAPPED' ||
      step.status === 'OUT_OF_ENERGY'
    ) {
      sounds.playBump();
      setSimulationErrorMessage(step.message || 'Pergerakan robot terhenti!');
      const simRes = currentSimResultRef.current;
      setErrorTileCoord(simRes?.failureCoord || { x: step.robotState.x, y: step.robotState.y });
      setErrorBlockId((simRes?.failureBlockId || step.blockId).replace(/-(mv|tl|tr|jp|cl|sw)$/, ''));
      setErrorBlockScope(simRes?.failureScope || step.scope);
    }
  }, [triggerSurpriseBanner]);

  const recordLevelVictory = useCallback(
    (stars: number, blockCountUsed: number, bonusAchieved = false) => {
      if (currentLevel.id.startsWith('sandbox-')) {
        const sig = getSandboxMapSignature({
          gridSize: currentLevel.gridWidth,
          startPos: currentLevel.startPos,
          startDir: currentLevel.startDir,
          tiles: currentLevel.tiles,
        });
        markSandboxSignatureVerified(sig);
        return;
      }
      if (currentLevel.id.startsWith('community-')) {
        return;
      }

      const prev = progressRef.current;
      const prevXp = computePilotXp(prev);
      const isFirstTry = levelAttemptsRef.current <= 1;
      const nextWinStreak = (prev.stats?.winStreak || 0) + 1;
      const nextBestWinStreak = Math.max(prev.stats?.bestWinStreak || 0, nextWinStreak);

      if (currentLevel.id.startsWith('daily-')) {
        recordDailyCompletion(getTodayDateKey(), stars);
        recordQuestProgressFromVictory({ stars, bonusAchieved });

        const xpGain = calculateVictoryXpGain({
          isDaily: true,
          isFirstClear: true,
          newStarsDelta: 0,
          bonusAchievedNew: bonusAchieved,
          isFirstTry,
          winStreak: nextWinStreak,
        });

        const candidate: UserProgress = {
          ...prev,
          stats: {
            ...(prev.stats || {}),
            bonusXp: Math.min(200000, (prev.stats?.bonusXp || 0) + xpGain.bonusXpToPersist),
            bonusObjectivesCleared:
              (prev.stats?.bonusObjectivesCleared || 0) + (bonusAchieved ? 1 : 0),
            winStreak: nextWinStreak,
            bestWinStreak: nextBestWinStreak,
            firstTrySolves: (prev.stats?.firstTrySolves || 0) + (isFirstTry ? 1 : 0),
          },
        };
        const { unlockedBadges, newlyUnlocked } = syncUnlockedBadges(candidate);
        const updated: UserProgress = { ...candidate, unlockedBadges };
        const newXp = computePilotXp(updated);

        progressRef.current = updated;
        setProgress(updated);
        setNewlyUnlockedBadges(newlyUnlocked);
        setLastVictoryXpGain(xpGain);
        setLastVictoryPrevXp(prevXp);
        setLastVictoryNewXp(newXp);
        setLastVictoryWinStreak(nextWinStreak);

        try {
          localStorage.setItem('kodibot_progress', JSON.stringify(updated));
        } catch {}
        void syncProgressIfSignedIn(updated);
        onDailyChallengeCompleted?.();
        return;
      }

      const elapsedMs = Math.max(
        500,
        Math.min(3600000, Math.round(Date.now() - levelStartTimeRef.current))
      );
      const isFastDebug =
        Boolean(currentLevel.isDebuggingChallenge) &&
        (elapsedMs <= 30000 || levelAttemptsRef.current <= 2 || stars === 3);

      const isFirstClear = !prev.completedLevels[currentLevel.id];
      const prevStars = prev.completedLevels[currentLevel.id]?.stars || 0;
      const newStarsDelta = Math.max(0, stars - prevStars);
      const bestBlocks = prev.completedLevels[currentLevel.id]?.bestBlockCount || 999;
      const bonusAlreadyCleared = Boolean(prev.completedBonusLevels?.[currentLevel.id]);
      const bonusAchievedNew = bonusAchieved && !bonusAlreadyCleared;

      recordQuestProgressFromVictory({ stars, bonusAchieved });

      const xpGain = calculateVictoryXpGain({
        isDaily: false,
        isFirstClear,
        newStarsDelta,
        bonusAchievedNew,
        isFirstTry,
        winStreak: nextWinStreak,
      });

      const prevFastest = prev.stats?.fastestMissionMs;
      const isNewPersonalBest =
        !prevFastest || prevFastest <= 0 || elapsedMs < prevFastest;

      const candidate: UserProgress = {
        ...prev,
        completedLevels: {
          ...prev.completedLevels,
          [currentLevel.id]: {
            stars: Math.max(prevStars, stars),
            bestBlockCount: Math.min(bestBlocks, blockCountUsed),
          },
        },
        completedBonusLevels: bonusAchieved
          ? { ...(prev.completedBonusLevels || {}), [currentLevel.id]: true }
          : prev.completedBonusLevels,
        stats: {
          ...(prev.stats || {}),
          fastDebugSolves:
            (prev.stats?.fastDebugSolves || 0) + (isFastDebug ? 1 : 0),
          totalPerfectRuns:
            (prev.stats?.totalPerfectRuns || 0) + (stars === 3 ? 1 : 0),
          fastestMissionMs: isNewPersonalBest ? elapsedMs : prevFastest,
          fastestLevelTitle: isNewPersonalBest
            ? currentLevel.title
            : prev.stats?.fastestLevelTitle,
          bonusXp: Math.min(200000, (prev.stats?.bonusXp || 0) + xpGain.bonusXpToPersist),
          bonusStars: prev.stats?.bonusStars || 0,
          bonusObjectivesCleared:
            (prev.stats?.bonusObjectivesCleared || 0) + (bonusAchievedNew ? 1 : 0),
          winStreak: nextWinStreak,
          bestWinStreak: nextBestWinStreak,
          firstTrySolves:
            (prev.stats?.firstTrySolves || 0) + (isFirstTry && isFirstClear ? 1 : 0),
        },
      };

      const { unlockedBadges, newlyUnlocked } = syncUnlockedBadges(candidate);
      const updated: UserProgress = {
        ...candidate,
        unlockedBadges,
      };
      const newXp = computePilotXp(updated);

      progressRef.current = updated;
      setProgress(updated);
      setNewlyUnlockedBadges(newlyUnlocked);
      setLastVictoryXpGain(xpGain);
      setLastVictoryPrevXp(prevXp);
      setLastVictoryNewXp(newXp);
      setLastVictoryWinStreak(nextWinStreak);

      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}

      void syncProgressIfSignedIn(updated);
      if (updated.joinedRoomCode) {
        void syncStudentProgressToRoom(
          updated.joinedRoomCode,
          { ...updated, currentLevelId: currentLevel.id },
          updated.userProfile?.displayName
        );
      }
    },
    [currentLevel, setProgress, onDailyChallengeCompleted]
  );

  const finalizeSimulationResult = useCallback(
    (simResult: SimulationResult) => {
      setIsSimulating(false);
      setPausedAtBreakpoint(false);
      setPausedBreakpointBlockId(null);
      setActiveExecutingBlockId(undefined);
      setActiveAction(undefined);

      if (simResult.success) {
        triggerVictorySequence();

        const usedBlocks =
          lastRunBlockCountRef.current ?? countTotalBlocks(mainBlocks, f1Blocks, f2Blocks);
        const [threeStarLimit, twoStarLimit] = getLevelThresholds(currentLevel);
        let stars = 1;
        if (simResult.totalCrystalsCollected >= simResult.totalCrystalsInLevel) {
          if (usedBlocks <= threeStarLimit) {
            stars = 3;
          } else if (usedBlocks <= twoStarLimit) {
            stars = 2;
          } else {
            stars = 1;
          }
        }
        const lastStep = simResult.steps[simResult.steps.length - 1];
        const remainingBattery =
          typeof lastStep?.variablesSnapshot?.baterai === 'number'
            ? lastStep.variablesSnapshot.baterai
            : typeof currentLevel.initialVariables?.baterai === 'number'
            ? currentLevel.initialVariables.baterai
            : null;
        const bonusAchieved = evaluateBonusObjective(currentBonusObjective, {
          starsEarned: stars,
          totalBlocksUsed: usedBlocks,
          mainBlocks,
          f1Blocks,
          f2Blocks,
          remainingBattery,
          stepsCount: simResult.steps.length,
        });
        setBonusAchievedThisRun(bonusAchieved);
        setStarsEarned(stars);
        recordLevelVictory(stars, usedBlocks, bonusAchieved);
      } else {
        const failReason =
          simResult.failureReason || 'Misi belum berhasil. Periksa kembali logika kodingmu!';
        sounds.playError();
        setSimulationErrorMessage(failReason);
        setErrorTileCoord(simResult.failureCoord || null);
        setErrorBlockId(simResult.failureBlockId || null);
        setErrorBlockScope(simResult.failureScope || null);
        recordLevelFailure(failReason);
      }
    },
    [
      mainBlocks,
      f1Blocks,
      f2Blocks,
      currentLevel,
      currentBonusObjective,
      triggerVictorySequence,
      recordLevelVictory,
      recordLevelFailure,
    ]
  );

  const processNextStep = useCallback((simResult: SimulationResult, runId: number) => {
    if (runId !== simulationRunIdRef.current) return;

    const steps = simulationStepsRef.current;
    const idx = currentStepIndexRef.current;

    if (idx >= steps.length) {
      finalizeSimulationResult(simResult);
      return;
    }

    const currentStep = steps[idx];

    if (!skipNextBreakpointCheckRef.current && breakpointsRef.current.has(currentStep.blockId)) {
      setPausedAtBreakpoint(true);
      setPausedBreakpointBlockId(currentStep.blockId);
      setActiveExecutingBlockId(currentStep.blockId);
      setActiveAction(undefined);
      sounds.playClick();
      return;
    }
    skipNextBreakpointCheckRef.current = false;
    setPausedAtBreakpoint(false);
    setPausedBreakpointBlockId(null);

    executeStep(currentStep);
    currentStepIndexRef.current = idx + 1;
    setCurrentStepIdxState(idx + 1);

    if (
      currentStep.status === 'FALLEN' ||
      currentStep.status === 'BLOCKED' ||
      currentStep.status === 'ZAPPED' ||
      currentStep.status === 'OUT_OF_ENERGY'
    ) {
      setIsSimulating(false);
      setPausedAtBreakpoint(false);
      setPausedBreakpointBlockId(null);
      setActiveAction(undefined);
      recordLevelFailure(currentStep.message || 'Pergerakan robot terhenti!');
      return;
    }

    const isLogicStep =
      currentStep.action === 'REPEAT' ||
      currentStep.action === 'WHILE_VAR' ||
      currentStep.action === 'IF_VAR' ||
      currentStep.action === 'IF_COLOR' ||
      currentStep.action === 'IF_OBSTACLE' ||
      currentStep.action === 'READ_LIST';
    const delay = isLogicStep
      ? simulationSpeed === 2
        ? 210
        : simulationSpeed === 0.5
        ? 760
        : 420
      : simulationSpeed === 2
      ? 250
      : simulationSpeed === 0.5
      ? 940
      : 520;
    simulationTimerRef.current = setTimeout(() => {
      processNextStepRef.current(simResult, runId);
    }, delay);
  }, [simulationSpeed, executeStep, finalizeSimulationResult, recordLevelFailure]);

  useEffect(() => {
    processNextStepRef.current = processNextStep;
  }, [processNextStep]);

  const checkManualVictory = useCallback((rx: number, ry: number, currentTiles: TileData[][]) => {
    const tile = currentTiles[ry]?.[rx];
    if (tile && tile.type === 'GOAL') {
      let remaining = 0;
      currentTiles.forEach((row) => {
        row.forEach((t) => {
          if (t.hasCrystal) remaining++;
        });
      });

      if (remaining === 0) {
        triggerVictorySequence();
        const remainingBattery =
          typeof currentVariables['baterai'] === 'number' ? currentVariables['baterai'] : null;
        const bonusAchieved = evaluateBonusObjective(currentBonusObjective, {
          starsEarned: 3,
          totalBlocksUsed: 1,
          mainBlocks,
          f1Blocks,
          f2Blocks,
          remainingBattery,
          stepsCount: executionHistory.length + 1,
        });
        setBonusAchievedThisRun(bonusAchieved);
        setStarsEarned(3);
        recordLevelVictory(3, 1, bonusAchieved);
      }
    }
  }, [triggerVictorySequence, recordLevelVictory, currentVariables, currentBonusObjective, mainBlocks, f1Blocks, f2Blocks, executionHistory.length]);

  const handleManualAction = useCallback((action: CommandType) => {
    if (isSimulating || isVictory) return;
    setSimulationErrorMessage(null);

    const DIR_VECTORS: Record<Direction, { dx: number; dy: number }> = {
      NORTH: { dx: 0, dy: -1 },
      EAST: { dx: 1, dy: 0 },
      SOUTH: { dx: 0, dy: 1 },
      WEST: { dx: -1, dy: 0 },
    };

    const ROTATE_LEFT: Record<Direction, Direction> = {
      NORTH: 'WEST',
      WEST: 'SOUTH',
      SOUTH: 'EAST',
      EAST: 'NORTH',
    };

    const ROTATE_RIGHT: Record<Direction, Direction> = {
      NORTH: 'EAST',
      EAST: 'SOUTH',
      SOUTH: 'WEST',
      WEST: 'NORTH',
    };

    if (action === 'TURN_LEFT') {
      sounds.playTurn();
      setActiveAction('TURN_LEFT');
      setRobotState((prev) => ({
        ...prev,
        dir: ROTATE_LEFT[prev.dir],
      }));
      return;
    }

    if (action === 'TURN_RIGHT') {
      sounds.playTurn();
      setActiveAction('TURN_RIGHT');
      setRobotState((prev) => ({
        ...prev,
        dir: ROTATE_RIGHT[prev.dir],
      }));
      return;
    }

    if (action === 'MOVE_FORWARD' || action === 'JUMP') {
      const vec = DIR_VECTORS[robotState.dir];
      const nx = robotState.x + vec.dx;
      const ny = robotState.y + vec.dy;

      if (
        nx < 0 ||
        nx >= currentLevel.gridWidth ||
        ny < 0 ||
        ny >= currentLevel.gridHeight ||
        !tiles[ny]?.[nx] ||
        tiles[ny][nx].type === 'EMPTY'
      ) {
        sounds.playBump();
        setSimulationErrorMessage('Kodi tidak bisa melangkah ke sana, itu jurang ruang hampa!');
        return;
      }

      const targetTile = tiles[ny][nx];

      if (action === 'MOVE_FORWARD') {
        if (targetTile.height > robotState.height) {
          sounds.playBump();
          setSimulationErrorMessage('Tebing terlalu tinggi! Gunakan tombol "Lompat" untuk mendaki.');
          return;
        }
        if (targetTile.height < robotState.height) {
          sounds.playBump();
          setSimulationErrorMessage('Tebing curam! Gunakan tombol "Lompat" untuk turun aman.');
          return;
        }
      } else {
        if (targetTile.height > robotState.height + 1) {
          sounds.playBump();
          setSimulationErrorMessage('Dinding terlalu tinggi (+2 tingkat)! Lompatan hanya menjangkau selisih 1 tingkat.');
          return;
        }
      }

      if (targetTile.type === 'HAZARD' && targetTile.isHazardActive) {
        sounds.playBump();
        setSimulationErrorMessage('Awas! Laser merah menyengat Kodi! Aktifkan saklar terlebih dahulu.');
        return;
      }

      if (action === 'JUMP' && targetTile.hasCrate) {
        sounds.playBump();
        setSimulationErrorMessage('Ada peti di depan! Gunakan "Maju" untuk mendorongnya.');
        return;
      }

      let updatedTiles: TileData[][] = cloneLevelTiles(tiles);
      let tilesChanged = false;

      if (action === 'MOVE_FORWARD' && updatedTiles[ny][nx].hasCrate) {
        const cx = nx + vec.dx;
        const cy = ny + vec.dy;
        if (
          cx < 0 ||
          cx >= currentLevel.gridWidth ||
          cy < 0 ||
          cy >= currentLevel.gridHeight ||
          !updatedTiles[cy]?.[cx]
        ) {
          sounds.playBump();
          setSimulationErrorMessage('Peti tidak bisa didorong keluar dari batas arena.');
          return;
        }
        const destTile = updatedTiles[cy][cx];
        if (destTile.hasCrate) {
          sounds.playBump();
          setSimulationErrorMessage('Dua peti tidak dapat didorong bersamaan!');
          return;
        }
        if (destTile.type !== 'EMPTY') {
          if (destTile.height !== targetTile.height) {
            sounds.playBump();
            setSimulationErrorMessage('Peti terhalang perbedaan ketinggian tebing!');
            return;
          }
          if (destTile.type === 'HAZARD' && destTile.isHazardActive) {
            sounds.playBump();
            setSimulationErrorMessage('Peti tidak bisa didorong menembus laser aktif!');
            return;
          }
        }
        updatedTiles[ny][nx].hasCrate = false;
        if (destTile.type === 'EMPTY') {
          destTile.type = 'PATH';
          destTile.height = targetTile.height;
          destTile.hasCrate = false;
        } else {
          destTile.hasCrate = true;
          if (destTile.type === 'SWITCH') {
            destTile.isSwitchActive = true;
            if (destTile.switchTargetCoords && destTile.switchTargetCoords.length > 0) {
              destTile.switchTargetCoords.forEach((coord) => {
                const ht = updatedTiles[coord.y]?.[coord.x];
                if (ht && ht.type === 'HAZARD') ht.isHazardActive = false;
              });
            } else {
              updatedTiles.forEach((row) => {
                row.forEach((t) => {
                  if (t.type === 'HAZARD') t.isHazardActive = false;
                });
              });
            }
          }
        }
        tilesChanged = true;
      }

      let chargerBonus = 0;
      const landed = updatedTiles[ny][nx];
      if (landed.type === 'CHARGER' && !landed.isChargerUsed) {
        landed.isChargerUsed = true;
        chargerBonus = 4;
        tilesChanged = true;
      }

      if (landed.surprise && !landed.surprise.triggered) {
        const s = landed.surprise;
        s.triggered = true;
        tilesChanged = true;

        if (s.kind === 'BRIDGE_SPAWN') {
          (s.targetCoords || []).forEach((coord) => {
            const bt = updatedTiles[coord.y]?.[coord.x];
            if (bt) {
              bt.type = 'PATH';
              bt.height = landed.height;
            }
          });
        } else if (s.kind === 'DISABLE_LASERS') {
          if (s.targetCoords && s.targetCoords.length > 0) {
            s.targetCoords.forEach((coord) => {
              const ht = updatedTiles[coord.y]?.[coord.x];
              if (ht && ht.type === 'HAZARD') ht.isHazardActive = false;
            });
          } else {
            updatedTiles.forEach((row) => {
              row.forEach((t) => {
                if (t.type === 'HAZARD') t.isHazardActive = false;
              });
            });
          }
        } else if (s.kind === 'ENERGY_SURGE') {
          chargerBonus += s.energyBonus ?? 6;
        } else if (s.kind === 'SHORTCUT_PORTAL') {
          const entryCoord = s.targetCoords?.[0] || { x: nx, y: ny };
          const destCoord = s.portalDest;
          const et = updatedTiles[entryCoord.y]?.[entryCoord.x];
          const dtTile = destCoord ? updatedTiles[destCoord.y]?.[destCoord.x] : undefined;
          if (et && dtTile && destCoord) {
            et.type = 'PORTAL';
            et.portalPairId = 2;
            et.portalTarget = { x: destCoord.x, y: destCoord.y };
            dtTile.type = 'PORTAL';
            dtTile.portalPairId = 2;
            dtTile.portalTarget = { x: entryCoord.x, y: entryCoord.y };
          }
        }

        triggerSurpriseBanner(s.title, s.message, s.id, nx, ny);
      }

      let finalX = nx;
      let finalY = ny;
      let finalHeight = landed.height;

      if (landed.type === 'PORTAL') {
        let dest: { x: number; y: number } | null = null;
        if (landed.portalTarget) {
          const pt = updatedTiles[landed.portalTarget.y]?.[landed.portalTarget.x];
          if (pt && pt.type !== 'EMPTY') dest = { ...landed.portalTarget };
        }
        if (!dest) {
          const pid = landed.portalPairId ?? 1;
          for (let py = 0; py < currentLevel.gridHeight && !dest; py++) {
            for (let px = 0; px < currentLevel.gridWidth; px++) {
              if (px === nx && py === ny) continue;
              const cand = updatedTiles[py]?.[px];
              if (cand?.type === 'PORTAL' && (cand.portalPairId ?? 1) === pid) {
                dest = { x: px, y: py };
                break;
              }
            }
          }
        }
        if (dest) {
          finalX = dest.x;
          finalY = dest.y;
          finalHeight = updatedTiles[dest.y]?.[dest.x]?.height ?? finalHeight;
        }
      }

      if (action === 'MOVE_FORWARD' && currentVariables['baterai'] !== undefined) {
        if (currentVariables['baterai'] <= 0) {
          sounds.playBump();
          setSimulationErrorMessage('Baterai Kodi habis (0)! Silakan atur ulang level (R).');
          return;
        }
        setCurrentVariables((prev) => ({
          ...prev,
          baterai: Math.max(0, (prev.baterai || 0) - 1) + chargerBonus,
          ...(prev.langkah !== undefined ? { langkah: (prev.langkah || 0) + 1 } : {}),
        }));
      } else if (chargerBonus > 0 || currentVariables['langkah'] !== undefined) {
        setCurrentVariables((prev) => ({
          ...prev,
          ...(chargerBonus > 0 ? { baterai: (prev.baterai || 0) + chargerBonus } : {}),
          ...(prev.langkah !== undefined ? { langkah: (prev.langkah || 0) + 1 } : {}),
        }));
      }

      if (action === 'MOVE_FORWARD') {
        sounds.playStep();
        setActiveAction('MOVE_FORWARD');
      } else {
        sounds.playJump();
        setActiveAction('JUMP');
      }

      setRobotState({
        x: finalX,
        y: finalY,
        height: finalHeight,
        dir: robotState.dir,
      });

      const finalTile = updatedTiles[finalY]?.[finalX];
      if (finalTile && finalTile.type === 'SWITCH' && !finalTile.isSwitchActive) {
        sounds.playSwitch();
        finalTile.isSwitchActive = true;
        tilesChanged = true;

        if (finalTile.switchTargetCoords && finalTile.switchTargetCoords.length > 0) {
          finalTile.switchTargetCoords.forEach((coord) => {
            const ht = updatedTiles[coord.y]?.[coord.x];
            if (ht && ht.type === 'HAZARD') {
              ht.isHazardActive = false;
            }
          });
        } else {
          updatedTiles.forEach((row) => {
            row.forEach((t) => {
              if (t.type === 'HAZARD') {
                t.isHazardActive = false;
              }
            });
          });
        }
        setCurrentVariables((prev) => ({
          ...prev,
          ...(prev.saklar_aktif !== undefined ? { saklar_aktif: 1 } : {}),
          ...(prev.saklar1 !== undefined && finalX <= 2 ? { saklar1: 1 } : {}),
          ...(prev.saklar2 !== undefined && finalX > 2 ? { saklar2: 1 } : {}),
        }));
      }

      if (tilesChanged) {
        setTiles(updatedTiles);
      } else {
        updatedTiles = tiles;
      }

      checkManualVictory(finalX, finalY, updatedTiles);
      return;
    }

    if (action === 'TOGGLE_SWITCH') {
      const curTile = tiles[robotState.y]?.[robotState.x];
      if (curTile && curTile.type === 'SWITCH') {
        if (curTile.isSwitchActive) {
          sounds.playClick();
          setSimulationErrorMessage('Saklar ini sudah aktif dan gerbang laser sudah terbuka!');
          return;
        }
        sounds.playSwitch();
        setActiveAction('TOGGLE_SWITCH');
        const updatedTiles = cloneLevelTiles(tiles);
        const sw = updatedTiles[robotState.y][robotState.x];
        sw.isSwitchActive = true;

        if (sw.switchTargetCoords && sw.switchTargetCoords.length > 0) {
          sw.switchTargetCoords.forEach((coord) => {
            const ht = updatedTiles[coord.y]?.[coord.x];
            if (ht && ht.type === 'HAZARD') {
              ht.isHazardActive = false;
            }
          });
        } else {
          updatedTiles.forEach((row) => {
            row.forEach((t) => {
              if (t.type === 'HAZARD') {
                t.isHazardActive = false;
              }
            });
          });
        }
        setTiles(updatedTiles);
        setCurrentVariables((prev) => ({
          ...prev,
          ...(prev.saklar_aktif !== undefined ? { saklar_aktif: 1 } : {}),
          ...(prev.saklar1 !== undefined && robotState.x <= 2 ? { saklar1: 1 } : {}),
          ...(prev.saklar2 !== undefined && robotState.x > 2 ? { saklar2: 1 } : {}),
        }));
      } else {
        sounds.playBump();
        setSimulationErrorMessage('Tidak ada saklar laser di ubin ini!');
      }
      return;
    }

    if (action === 'COLLECT') {
      const curTile = tiles[robotState.y]?.[robotState.x];
      if (curTile && curTile.hasCrystal) {
        sounds.playCollect();
        setActiveAction('COLLECT');
        const updatedTiles = cloneLevelTiles(tiles);
        if (updatedTiles[robotState.y]?.[robotState.x]) {
          updatedTiles[robotState.y][robotState.x].hasCrystal = false;
        }
        setTiles(updatedTiles);
        setCrystalsCollected((prev) => prev + 1);
        setCurrentVariables((vars) => {
          if (vars['kristal'] !== undefined) {
            return { ...vars, kristal: (vars.kristal || 0) + 1 };
          }
          return vars;
        });
        checkManualVictory(robotState.x, robotState.y, updatedTiles);
      } else {
        sounds.playBump();
        setSimulationErrorMessage('Tidak ada kristal di ubin ini!');
      }
    }
  }, [
    isSimulating,
    isVictory,
    robotState,
    currentLevel,
    tiles,
    currentVariables,
    checkManualVictory,
  ]);

  const handleRunCode = useCallback(() => {
    if (isSimulating) {
      simulationRunIdRef.current += 1;
      setIsSimulating(false);
      setActiveExecutingBlockId(undefined);
      setActiveAction(undefined);
      if (simulationTimerRef.current) {
        clearTimeout(simulationTimerRef.current);
        simulationTimerRef.current = null;
      }
      return;
    }

    resetLevelState();
    sounds.playClick();

    if (mainBlocks.length === 0) {
      setSimulationErrorMessage('Susun minimal 1 balok perintah di Program Utama sebelum menjalankan Odibot!');
      return;
    }

    lastAutoRunSignatureRef.current = JSON.stringify({
      levelId: currentLevel.id,
      mainBlocks,
      f1Blocks,
      f2Blocks,
    });
    setAutoRunCountdown(null);

    levelAttemptsRef.current += 1;
    runFailureRecordedRef.current = false;
    lastRunBlockCountRef.current = countTotalBlocks(mainBlocks, f1Blocks, f2Blocks);
    const simResult = runSimulation(currentLevel, mainBlocks, f1Blocks, f2Blocks);
    const runId = ++simulationRunIdRef.current;
    currentSimResultRef.current = simResult;
    simulationStepsRef.current = simResult.steps;
    currentStepIndexRef.current = 0;
    setIsSimulating(true);
    setMobileTab('ARENA');
    sounds.playRobotGreet();

    simulationTimerRef.current = setTimeout(() => {
      processNextStep(simResult, runId);
    }, 180);
  }, [
    isSimulating,
    mainBlocks,
    f1Blocks,
    f2Blocks,
    currentLevel,
    resetLevelState,
    processNextStep,
  ]);

  const handleApplyPythonProgram = useCallback((prog: ProgramSnapshot) => {
    setMainBlocks(prog.main);
    setF1Blocks(prog.f1);
    setF2Blocks(prog.f2);
  }, []);

  const handleRunPythonProgram = useCallback(
    (prog: ProgramSnapshot) => {
      if (isSimulating) return;
      lastAutoRunSignatureRef.current = JSON.stringify({
        levelId: currentLevel.id,
        mainBlocks: prog.main,
        f1Blocks: prog.f1,
        f2Blocks: prog.f2,
      });
      setMainBlocks(prog.main);
      setF1Blocks(prog.f1);
      setF2Blocks(prog.f2);
      resetLevelState();
      setAutoRunCountdown(null);

      if (prog.main.length === 0) {
        setSimulationErrorMessage('Tambahkan minimal 1 perintah di def main(): atau di luar fungsi sebelum menjalankan.');
        return;
      }

      levelAttemptsRef.current += 1;
      runFailureRecordedRef.current = false;
      lastRunBlockCountRef.current = countTotalBlocks(prog.main, prog.f1, prog.f2);
      const simResult = runSimulation(currentLevel, prog.main, prog.f1, prog.f2);
      const runId = ++simulationRunIdRef.current;
      currentSimResultRef.current = simResult;
      simulationStepsRef.current = simResult.steps;
      currentStepIndexRef.current = 0;
      setIsSimulating(true);
      setMobileTab('ARENA');
      sounds.playRobotGreet();

      simulationTimerRef.current = setTimeout(() => {
        processNextStep(simResult, runId);
      }, 180);
    },
    [isSimulating, currentLevel, resetLevelState, processNextStep]
  );

  const handleStepOnce = useCallback(() => {
    sounds.playClick();
    setPausedAtBreakpoint(false);
    setPausedBreakpointBlockId(null);
    skipNextBreakpointCheckRef.current = false;

    if (!isSimulating) {
      if (mainBlocks.length === 0) {
        setSimulationErrorMessage('Susun minimal 1 balok perintah terlebih dahulu!');
        return;
      }
      resetLevelState();
      lastAutoRunSignatureRef.current = JSON.stringify({
        levelId: currentLevel.id,
        mainBlocks,
        f1Blocks,
        f2Blocks,
      });
      setAutoRunCountdown(null);
      levelAttemptsRef.current += 1;
      runFailureRecordedRef.current = false;
      lastRunBlockCountRef.current = countTotalBlocks(mainBlocks, f1Blocks, f2Blocks);
      const simResult = runSimulation(currentLevel, mainBlocks, f1Blocks, f2Blocks);
      const runId = ++simulationRunIdRef.current;
      currentSimResultRef.current = simResult;
      simulationStepsRef.current = simResult.steps;
      currentStepIndexRef.current = 0;
      setCurrentStepIdxState(0);
      setIsSimulating(true);
      setMobileTab('ARENA');

      simulationTimerRef.current = setTimeout(() => {
        if (runId !== simulationRunIdRef.current) return;
        if (simResult.steps.length > 0) {
          const step0 = simResult.steps[0];
          executeStep(step0);
          currentStepIndexRef.current = 1;
          setCurrentStepIdxState(1);
          if (
            step0.status === 'FALLEN' ||
            step0.status === 'BLOCKED' ||
            step0.status === 'ZAPPED' ||
            step0.status === 'OUT_OF_ENERGY'
          ) {
            setIsSimulating(false);
            recordLevelFailure(step0.message || 'Pergerakan robot terhenti!');
          } else if (simResult.steps.length === 1) {
            finalizeSimulationResult(simResult);
          }
        } else {
          finalizeSimulationResult(simResult);
        }
      }, 150);
      return;
    }

    if (simulationTimerRef.current) {
      clearTimeout(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }

    const steps = simulationStepsRef.current;
    const idx = currentStepIndexRef.current;
    const simResult = currentSimResultRef.current;

    if (idx < steps.length) {
      const step = steps[idx];
      executeStep(step);
      currentStepIndexRef.current = idx + 1;
      setCurrentStepIdxState(idx + 1);
      if (
        step.status === 'FALLEN' ||
        step.status === 'BLOCKED' ||
        step.status === 'ZAPPED' ||
        step.status === 'OUT_OF_ENERGY'
      ) {
        setIsSimulating(false);
        recordLevelFailure(step.message || 'Pergerakan robot terhenti!');
      } else if (idx + 1 >= steps.length && simResult) {
        finalizeSimulationResult(simResult);
      }
    } else if (simResult) {
      finalizeSimulationResult(simResult);
    } else {
      setIsSimulating(false);
      setActiveExecutingBlockId(undefined);
    }
  }, [
    isSimulating,
    mainBlocks,
    f1Blocks,
    f2Blocks,
    currentLevel,
    resetLevelState,
    executeStep,
    finalizeSimulationResult,
    recordLevelFailure,
  ]);

  const handleStepBack = useCallback(() => {
    if (isVictory || currentStepIndexRef.current <= 0) return;
    sounds.playClick();
    if (simulationTimerRef.current) {
      clearTimeout(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }
    simulationRunIdRef.current += 1;
    setPausedAtBreakpoint(false);
    setPausedBreakpointBlockId(null);
    skipNextBreakpointCheckRef.current = false;

    const targetIdx = currentStepIndexRef.current - 1;
    currentStepIndexRef.current = targetIdx;
    setCurrentStepIdxState(targetIdx);
    setSimulationErrorMessage(null);
    setErrorTileCoord(null);
    setErrorBlockId(null);
    setErrorBlockScope(null);
    setActiveSurpriseBanner(null);
    setSurpriseEventTick(null);
    if (surpriseTimerRef.current) {
      clearTimeout(surpriseTimerRef.current);
      surpriseTimerRef.current = null;
    }

    if (targetIdx <= 0) {
      const initialTiles: TileData[][] = cloneLevelTiles(currentLevel.tiles);
      setTiles(initialTiles);
      const initialHeight = initialTiles[currentLevel.startPos.y]?.[currentLevel.startPos.x]?.height ?? 0;
      setRobotState({
        x: currentLevel.startPos.x,
        y: currentLevel.startPos.y,
        height: initialHeight,
        dir: currentLevel.startDir,
      });
      setCrystalsCollected(0);
      setCurrentVariables({ ...(currentLevel.initialVariables || {}) });
      setCurrentLists(
        Object.fromEntries(
          Object.entries(currentLevel.initialLists || {}).map(([k, arr]) => [k, [...arr]])
        )
      );
      setExecutionHistory([]);
      setActiveExecutingBlockId(undefined);
      setActiveAction('RESET');
      setIsSimulating(false);
      return;
    }

    const prevStep = simulationStepsRef.current[targetIdx - 1];
    if (prevStep?.tilesSnapshot) {
      setTiles(cloneLevelTiles(prevStep.tilesSnapshot));
    }
    if (prevStep) {
      setRobotState({ ...prevStep.robotState });
      setCrystalsCollected(prevStep.crystalsCollected);
      if (prevStep.variablesSnapshot) {
        setCurrentVariables({ ...prevStep.variablesSnapshot });
      }
      if (prevStep.listsSnapshot) {
        setCurrentLists(
          Object.fromEntries(
            Object.entries(prevStep.listsSnapshot).map(([k, arr]) => [k, [...arr]])
          )
        );
      }
      setActiveExecutingBlockId(prevStep.blockId);
      setActiveAction(prevStep.action);
    }
    setExecutionHistory(simulationStepsRef.current.slice(0, targetIdx));
    setIsSimulating(true);
  }, [isVictory, currentLevel]);

  const handleResumeFromBreakpoint = useCallback(() => {
    if (!currentSimResultRef.current || isVictory) return;
    sounds.playClick();
    setPausedAtBreakpoint(false);
    setPausedBreakpointBlockId(null);
    skipNextBreakpointCheckRef.current = true;
    const runId = simulationRunIdRef.current;
    processNextStepRef.current(currentSimResultRef.current, runId);
  }, [isVictory]);

  const currentStageLevels = useMemo(() => {
    if (currentLevel.id.startsWith('sandbox-') || currentLevel.id.startsWith('daily-') || currentLevel.id.startsWith('community-')) {
      return ALL_LEVELS;
    }
    return getLevelsForStage(getStageForLevelId(currentLevel.id));
  }, [currentLevel.id]);

  const hasNextLevel = useMemo(() => {
    const currentIdx = currentStageLevels.findIndex((l) => l.id === currentLevel.id);
    return currentIdx !== -1 && currentIdx + 1 < currentStageLevels.length;
  }, [currentLevel.id, currentStageLevels]);

  const handleNextLevel = () => {
    const currentIdx = currentStageLevels.findIndex((l) => l.id === currentLevel.id);
    if (currentIdx !== -1 && currentIdx + 1 < currentStageLevels.length) {
      loadLevel(currentStageLevels[currentIdx + 1]);
    } else {
      setIsVictory(false);
      setShowVictoryModal(false);
      setShowLevelSelect(true);
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('odibot_autorun_v2', String(autoRunEnabled));
    } catch {}
    if (!autoRunEnabled) {
      setAutoRunCountdown(null);
    }
  }, [autoRunEnabled]);

  useEffect(() => {
    handleRunCodeRef.current = handleRunCode;
  }, [handleRunCode]);

  useEffect(() => {
    isSimulatingRef.current = isSimulating;
  }, [isSimulating]);

  const codeSignature = useMemo(() => {
    if (!autoRunEnabled || isVictory || mainBlocks.length === 0) {
      return '';
    }
    return JSON.stringify({
      levelId: currentLevel.id,
      mainBlocks,
      f1Blocks,
      f2Blocks,
    });
  }, [autoRunEnabled, isVictory, currentLevel.id, mainBlocks, f1Blocks, f2Blocks]);

  useEffect(() => {
    if (!autoRunEnabled || isVictory) {
      setAutoRunCountdown(null);
      return;
    }
    if (mainBlocks.length === 0) {
      lastAutoRunSignatureRef.current = '';
      setAutoRunCountdown(null);
      return;
    }
    if (codeSignature === lastAutoRunSignatureRef.current) {
      return;
    }

    setAutoRunCountdown(2);
    const countTimer = setTimeout(() => setAutoRunCountdown(1), 800);
    const timer = setTimeout(() => {
      setAutoRunCountdown(null);
      lastAutoRunSignatureRef.current = codeSignature;
      if (!isSimulatingRef.current) {
        handleRunCodeRef.current();
      }
    }, 1600);

    return () => {
      clearTimeout(countTimer);
      clearTimeout(timer);
    };
  }, [codeSignature, mainBlocks.length, autoRunEnabled, isVictory]);

  const levelFeatureGuides = useMemo(
    () => getLevelFeatureGuides(currentLevel),
    [currentLevel]
  );

  const anyBlockingModal =
    Boolean(interactiveTutorialContext) ||
    showLevelTips ||
    showLevelSelect ||
    showHintModal ||
    showSandbox ||
    showMissionBriefing ||
    externalModalOpen ||
    isVictory;

  const anyModalOpen =
    showWalkthrough ||
    activeFeatureGuides.length > 0 ||
    anyBlockingModal;

  const anyModalOpenRef = useRef(anyModalOpen);
  anyModalOpenRef.current = anyModalOpen;

  // Launch interactive walkthrough automatically on first mission entry
  useEffect(() => {
    if (walkthroughDone || anyModalOpen) {
      return;
    }
    const timer = setTimeout(() => {
      if (!anyModalOpenRef.current) {
        setShowWalkthrough(true);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [walkthroughDone, anyModalOpen]);

  // Launch Interactive Coding Tutorial automatically on first Sandbox menu open
  useEffect(() => {
    if (!showSandbox || sandboxTutorialDone || interactiveTutorialContext || externalModalOpen) {
      return;
    }
    const timer = setTimeout(() => {
      safePrefetch(loadInteractiveCodingTutorialModal);
      setInteractiveTutorialContext('SANDBOX');
    }, 160);
    return () => clearTimeout(timer);
  }, [showSandbox, sandboxTutorialDone, interactiveTutorialContext, externalModalOpen]);

  // Auto-show feature guide whenever the player enters a level with an unseen feature (e.g. F1, F2, Jump, Repeat, Debug)
  useEffect(() => {
    if (!walkthroughDone || anyModalOpen || levelFeatureGuides.length === 0) {
      return;
    }
    const unseen = levelFeatureGuides.filter((g) => !seenFeatures.includes(g.id));
    if (unseen.length === 0) return;

    const timer = setTimeout(() => {
      if (!anyModalOpenRef.current) {
        setActiveFeatureGuides(unseen);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [walkthroughDone, anyModalOpen, levelFeatureGuides, seenFeatures]);

  const handleCompleteWalkthrough = useCallback(() => {
    setShowWalkthrough(false);
    setWalkthroughDone(true);
    try {
      localStorage.setItem('odibot_walkthrough_done_v1', 'true');
    } catch {}
  }, []);

  const handleCloseInteractiveTutorial = useCallback(() => {
    setInteractiveTutorialContext((currentCtx) => {
      if (currentCtx === 'SANDBOX') {
        setSandboxTutorialDone(true);
        try {
          localStorage.setItem('odibot_interactive_tutorial_sandbox_v1', 'true');
        } catch {}
      } else if (currentCtx === 'MISSION') {
        try {
          localStorage.setItem('odibot_interactive_tutorial_mission_v1', 'true');
        } catch {}
      }
      return null;
    });
  }, []);

  const handleCloseFeatureGuide = useCallback(() => {
    setSeenFeatures((prev) => {
      const newIds = activeFeatureGuides
        .map((g) => g.id)
        .filter((id) => !prev.includes(id));
      if (newIds.length === 0) return prev;
      const updated = [...prev, ...newIds];
      try {
        localStorage.setItem('odibot_seen_features_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    setActiveFeatureGuides([]);
  }, [activeFeatureGuides]);

  const handleOpenCurrentFeatureGuides = useCallback(() => {
    if (levelFeatureGuides.length === 0) return;
    setActiveFeatureGuides(levelFeatureGuides);
  }, [levelFeatureGuides]);

  const featureGuideLabel = useMemo(() => {
    if (levelFeatureGuides.length === 0) return undefined;
    if (currentLevel.allowF1) {
      return currentLevel.allowF2 ? 'Panduan F1/F2' : 'Panduan F1';
    }
    return 'Cara Pakai Fitur';
  }, [levelFeatureGuides.length, currentLevel.allowF1, currentLevel.allowF2]);

  // Keyboard controls for gameplay & in-session modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !anyModalOpen && !isSimulating) {
          e.preventDefault();
          if (e.shiftKey) handleRedo();
          else handleUndo();
          return;
        }
        if (key === 'y' && !anyModalOpen && !isSimulating) {
          e.preventDefault();
          handleRedo();
          return;
        }
        return;
      }

      if (e.altKey) return;

      if (e.code === 'Escape') {
        if (interactiveTutorialContext) handleCloseInteractiveTutorial();
        else if (showMissionBriefing) setShowMissionBriefing(false);
        else if (showLevelTips) setShowLevelTips(false);
        else if (showLevelSelect) setShowLevelSelect(false);
        else if (showHintModal) setShowHintModal(false);
        else if (showSandbox) setShowSandbox(false);
        return;
      }

      if (anyModalOpen) return;

      if (e.code === 'Space') {
        if (e.repeat) return;
        e.preventDefault();
        handleRunCode();
      } else if (e.code === 'KeyR') {
        if (e.repeat) return;
        e.preventDefault();
        resetLevelState();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        handleManualAction('MOVE_FORWARD');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        handleManualAction('TURN_LEFT');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        handleManualAction('TURN_RIGHT');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        handleManualAction('TURN_RIGHT');
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        handleManualAction('JUMP');
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        handleManualAction('COLLECT');
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        handleManualAction('TOGGLE_SWITCH');
      } else if (e.key === '.') {
        e.preventDefault();
        if (!isVictory) handleStepOnce();
      } else if (e.key === ',') {
        e.preventDefault();
        if (!isVictory && currentStepIndexRef.current > 0) handleStepBack();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    anyModalOpen,
    isSimulating,
    isVictory,
    handleUndo,
    handleRedo,
    handleRunCode,
    handleStepOnce,
    handleStepBack,
    resetLevelState,
    handleManualAction,
    interactiveTutorialContext,
    handleCloseInteractiveTutorial,
    showMissionBriefing,
    showLevelTips,
    showLevelSelect,
    showHintModal,
    showSandbox,
  ]);

  const totalCrystalsInLevel = useMemo(() => {
    let count = 0;
    currentLevel.tiles.forEach((row) =>
      row.forEach((t) => {
        if (t.hasCrystal) count++;
      })
    );
    return count;
  }, [currentLevel]);

  const totalBlocksUsed = useMemo(
    () => countTotalBlocks(mainBlocks, f1Blocks, f2Blocks),
    [mainBlocks, f1Blocks, f2Blocks]
  );

  const badgeStatuses = useMemo(() => getBadgeStatuses(progress), [progress]);
  const unlockedBadgesCount = useMemo(
    () => badgeStatuses.filter((b) => b.unlocked).length,
    [badgeStatuses]
  );

  const handleOpenConceptForTopic = useCallback(
    (topic?: string) => {
      onOpenConceptModal(topic);
    },
    [onOpenConceptModal]
  );

  const handleToggleAutoRun = useCallback(() => {
    setAutoRunEnabled((prev) => !prev);
  }, []);

  const starterCodeHandler = useMemo(
    () =>
      currentLevel.starterBlocks || currentLevel.isDebuggingChallenge
        ? handleLoadStarterCode
        : undefined,
    [currentLevel, handleLoadStarterCode]
  );

  // Pause background 60fps canvas animation while a modal covers it (keeps UI & menus snappy!)
  const isCanvasPaused =
    showLevelSelect ||
    showHintModal ||
    showSandbox ||
    showLevelTips ||
    showMissionBriefing ||
    externalModalOpen ||
    showWalkthrough ||
    Boolean(interactiveTutorialContext) ||
    activeFeatureGuides.length > 0;

  const isNeonTheme = uiTheme === 'neon';
  const activeBiome = getSectorBiome(currentLevel.zoneId);
  const currentCurriculumInfo = useMemo(
    () => getLevelCurriculumInfo(currentLevel.id),
    [currentLevel.id]
  );
  const isOfficialMission =
    !currentLevel.id.startsWith('sandbox-') &&
    !currentLevel.id.startsWith('daily-') &&
    !currentLevel.id.startsWith('community-');

  return (
    <div
      className={`flex-1 flex flex-col h-full min-h-0 overflow-hidden ${
        isNeonTheme ? 'bg-[#03050C]' : ''
      }`}
    >
      {/* Header Zone: Streamlined Studio Game Top HUD */}
      <header
        className={`flex items-center justify-between px-3 sm:px-4 py-1.5 sm:py-2 border-b shrink-0 gap-2 sm:gap-3 transition-colors ${
          isNeonTheme
            ? 'bg-[#040814]/95 border-cyan-500/25'
            : 'bg-slate-900/95 border-slate-800'
        }`}
        style={
          isNeonTheme
            ? {
                borderBottomColor: `${activeBiome.accentHex}45`,
                boxShadow: `inset 0 2px 0 ${activeBiome.accentHex}80, 0 4px 24px ${activeBiome.accentHex}18`,
              }
            : { boxShadow: `inset 0 2px 0 ${activeBiome.accentHex}66` }
        }
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <button
            onClick={() => {
              sounds.playClick();
              onBackToTitle();
            }}
            className="game-btn-secondary min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-slate-300 hover:text-white transition-colors shrink-0"
            title="Kembali ke Layar Judul"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs min-w-0">
              {isOfficialMission && (
                <>
                  <span
                    className="font-bold shrink-0"
                    style={{ color: EDUCATION_STAGE_META[currentCurriculumInfo.stage].accentHex }}
                  >
                    {currentCurriculumInfo.stage} · {CURRICULUM_FASE_META[currentCurriculumInfo.fase].label}
                  </span>
                  <span className="text-slate-600 shrink-0" aria-hidden="true">·</span>
                  <span className="hidden md:inline font-mono text-slate-300 shrink-0">
                    {currentCurriculumInfo.atpCode}
                  </span>
                  <span className="hidden md:inline text-slate-600 shrink-0" aria-hidden="true">·</span>
                </>
              )}
              <span className="font-semibold text-cyan-400 truncate">{currentLevel.zoneName}</span>
              <span className="text-slate-600 shrink-0" aria-hidden="true">·</span>
              <span className="text-slate-300 font-mono tabular-nums shrink-0">Lv {currentLevel.levelNumber}</span>
              {currentLevel.isDebuggingChallenge && (
                <span className="text-[11px] font-semibold text-rose-300 hidden sm:inline-flex items-center gap-1 shrink-0">
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <OdibotModeIcon name="DEBUG" className="w-3 h-3" />
                  <span>Cari Bug</span>
                </span>
              )}
            </div>
            <h1 className="text-xs sm:text-base font-extrabold text-white truncate font-display tracking-tight">
              {currentLevel.title}
            </h1>
          </div>
        </div>

        {/* Streamlined Action Controls in Header */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => {
              sounds.playClick();
              setShowLevelSelect(true);
            }}
            onMouseEnter={() => safePrefetch(loadLevelSelectModal)}
            onTouchStart={() => safePrefetch(loadLevelSelectModal)}
            className="game-btn-secondary flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/45 text-cyan-200 rounded-xl text-xs font-bold transition-colors min-h-[40px] min-w-[40px] whitespace-nowrap"
            title={`Peta ${ALL_LEVELS.length} Misi Tantangan`}
          >
            <OdibotModeIcon name="MISSIONS" className="w-4 h-4 text-cyan-300" />
            <span className="hidden sm:inline">{ALL_LEVELS.length} Misi</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              setShowHintModal(true);
            }}
            onMouseEnter={() => safePrefetch(loadHintModal)}
            onTouchStart={() => safePrefetch(loadHintModal)}
            className="game-btn-secondary flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 bg-slate-800/95 hover:bg-slate-700 border border-slate-700 rounded-xl text-xs font-semibold text-amber-300 transition-colors min-h-[40px] min-w-[40px] whitespace-nowrap"
            title="Buka Petunjuk Misi"
          >
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span className="hidden md:inline">Petunjuk</span>
          </button>

          {/* Desktop Quick Essentials (clean, uncrowded) */}
          <div className="hidden lg:flex items-center gap-1.5">
            <button
              onClick={() => {
                sounds.playClick();
                onOpenConceptModal();
              }}
              onMouseEnter={() => safePrefetch(loadConceptModal)}
              className="game-btn-secondary flex items-center gap-1.5 px-3 py-1.5 bg-amber-950/55 hover:bg-amber-900/60 border border-amber-500/45 rounded-xl text-xs font-bold text-amber-200 transition-all min-h-[40px] whitespace-nowrap"
              title="Buka Pusat Teori Dasar Koding &amp; KA"
            >
              <OdibotModeIcon name="CONCEPT" className="w-4 h-4 text-amber-400" />
              <span>Konsep</span>
            </button>

            <button
              onClick={() => {
                sounds.playClick();
                onOpenGoogleSync();
              }}
              onMouseEnter={() => safePrefetch(loadGoogleCloudSyncModal)}
              className={`game-btn-secondary flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all min-h-[40px] whitespace-nowrap ${
                progress.userProfile
                  ? 'bg-slate-800/95 border-emerald-500/45 text-emerald-300 hover:border-emerald-400'
                  : 'bg-slate-800/95 hover:bg-slate-700 text-amber-200 border-amber-500/40'
              }`}
              title="Profil Pengguna, Lencana Prestasi & Google Cloud"
            >
              {progress.userProfile ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <OdibotModeIcon name="MEDAL" className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{progress.userProfile ? 'Profil' : 'Lencana'}</span>
              <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                {unlockedBadgesCount}/{badgeStatuses.length}
              </span>
              {progress.userProfile && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>

            {onOpenSettings && (
              <button
                onClick={() => {
                  sounds.playClick();
                  onOpenSettings();
                }}
                onMouseEnter={() => safePrefetch(loadSettingsModal)}
                className="game-btn-secondary min-h-[40px] min-w-[40px] p-2 bg-slate-800/95 hover:bg-slate-700 border border-slate-700 rounded-xl text-slate-300 hover:text-white transition-colors flex items-center justify-center"
                title="Pengaturan Audio, BGM & Aksesibilitas"
              >
                <OdibotModeIcon name="SETTINGS" className="w-4 h-4 text-cyan-400" />
              </button>
            )}
          </div>

          {/* Unified Studio Tools Menu Popover (Desktop + Mobile) */}
          <div ref={studioMenuRef} className="relative">
            <button
              onClick={() => {
                sounds.playClick();
                setShowMobileMoreMenu((prev) => !prev);
              }}
              aria-expanded={showMobileMoreMenu}
              className={`game-btn-secondary flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors min-h-[40px] min-w-[40px] justify-center whitespace-nowrap ${
                showMobileMoreMenu
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-slate-800/95 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              title="Menu Studio (Sandbox, Lab KA, Kuis, Kostum, Panduan & Mode Guru)"
            >
              {showMobileMoreMenu ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4 text-cyan-400" />
              )}
              <span className="hidden sm:inline">Menu</span>
            </button>

            {showMobileMoreMenu && (
              <div className="absolute right-0 top-full mt-2 w-64 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-2xl shadow-2xl p-1.5 z-50 flex flex-col gap-1 max-h-[75dvh] overflow-y-auto">
                <button
                  onClick={() => {
                    sounds.playClick();
                    setShowMobileMoreMenu(false);
                    onOpenGuide();
                  }}
                  onMouseEnter={() => safePrefetch(loadGuideModal)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-300 transition-colors text-left"
                >
                  <OdibotModeIcon name="GUIDE" className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Panduan Menggunakan Odibot</span>
                </button>

                <button
                  onClick={() => {
                    sounds.playClick();
                    setShowMobileMoreMenu(false);
                    setInteractiveTutorialContext('MISSION');
                  }}
                  onMouseEnter={() => safePrefetch(loadInteractiveCodingTutorialModal)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-200 transition-colors text-left"
                >
                  <OdibotModeIcon name="CODE" className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Tutorial Koding Interaktif</span>
                </button>

                <button
                  onClick={() => {
                    sounds.playClick();
                    setShowMobileMoreMenu(false);
                    onOpenSkinSelector();
                  }}
                  onMouseEnter={() => safePrefetch(loadSkinSelectorModal)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-pink-300 transition-colors text-left"
                >
                  <OdibotModeIcon name="PALETTE" className="w-4 h-4 text-pink-400 shrink-0" />
                  <span>Bengkel Kostum Robot</span>
                </button>

                <button
                  onClick={() => {
                    sounds.playClick();
                    setShowMobileMoreMenu(false);
                    onOpenLeaderboard();
                  }}
                  onMouseEnter={() => safePrefetch(loadLeaderboardModal)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-amber-300 transition-colors text-left"
                >
                  <OdibotModeIcon name="TROPHY" className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Papan Peringkat</span>
                </button>

                <button
                  onClick={() => {
                    sounds.playClick();
                    setShowMobileMoreMenu(false);
                    setShowSandbox(true);
                  }}
                  onMouseEnter={() => safePrefetch(loadSandboxEditor)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-purple-300 transition-colors text-left"
                >
                  <OdibotModeIcon name="SANDBOX" className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>Studio Kreatif Sandbox</span>
                </button>

                {onOpenQuiz && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      const zQuiz = getQuizForZone(currentLevel.zoneId);
                      onOpenQuiz(zQuiz?.id);
                    }}
                    onMouseEnter={() => safePrefetch(loadConceptQuizModal)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-teal-300 transition-colors text-left"
                  >
                    <OdibotModeIcon name="QUIZ" className="w-4 h-4 text-teal-400 shrink-0" />
                    <span>Kuis Konsep Formatif</span>
                  </button>
                )}

                {onOpenAiLab && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      onOpenAiLab();
                    }}
                    onMouseEnter={() => safePrefetch(loadAiLabModal)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-fuchsia-300 transition-colors text-left"
                  >
                    <OdibotModeIcon name="AI_LAB" className="w-4 h-4 text-fuchsia-400 shrink-0" />
                    <span>Lab Mini KA (BFS &amp; A*)</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    sounds.playClick();
                    setShowMobileMoreMenu(false);
                    setShowMissionBriefing(true);
                  }}
                  onMouseEnter={() => safePrefetch(loadMissionBriefingModal)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-200 transition-colors text-left"
                >
                  <Radio className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Briefing Misi Ini</span>
                </button>

                {onOpenChallenge && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      onOpenChallenge();
                    }}
                    onMouseEnter={() => safePrefetch(loadChallengeModal)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-300 transition-colors text-left"
                  >
                    <Swords className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>Duel Kode Teman</span>
                  </button>
                )}

                {onOpenCertificate && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      onOpenCertificate();
                    }}
                    onMouseEnter={() => safePrefetch(loadCertificateModal)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-amber-200 transition-colors text-left"
                  >
                    <Award className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Sertifikat &amp; Rapor Belajar</span>
                  </button>
                )}

                {onOpenCurriculum && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      onOpenCurriculum();
                    }}
                    onMouseEnter={() => safePrefetch(loadCurriculumModal)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-emerald-300 transition-colors text-left border-t border-slate-800 mt-0.5 pt-2"
                  >
                    <OdibotModeIcon name="CURRICULUM" className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>CP &amp; ATP + Mode Guru</span>
                  </button>
                )}

                {onToggleUiLanguage && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      onToggleUiLanguage();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-sky-300 transition-colors text-left border-t border-slate-800 mt-0.5 pt-2"
                  >
                    <span className="flex items-center gap-2.5">
                      <Languages className="w-4 h-4 text-sky-400 shrink-0" />
                      <span>{isEn ? 'Language' : 'Bahasa Antarmuka'}</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-white bg-slate-800 border border-slate-700 px-1.5 py-0.5 rounded">
                      {isEn ? 'EN' : 'ID'}
                    </span>
                  </button>
                )}

                {/* Mobile/Tablet extras hidden from top bar (< lg) */}
                <div className="lg:hidden border-t border-slate-800 pt-1 mt-0.5 flex flex-col gap-1">
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      onOpenGoogleSync();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-amber-200 transition-colors text-left"
                  >
                    <span className="flex items-center gap-2.5">
                      {progress.userProfile ? (
                        <Cloud className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <OdibotModeIcon name="MEDAL" className="w-4 h-4 text-amber-400" />
                      )}
                      <span>{progress.userProfile ? 'Profil & Cloud' : 'Profil & Lencana'}</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                      {unlockedBadgesCount}/{badgeStatuses.length}
                    </span>
                  </button>

                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowMobileMoreMenu(false);
                      onOpenConceptModal();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-amber-300 transition-colors text-left"
                  >
                    <OdibotModeIcon name="CONCEPT" className="w-4 h-4 text-amber-400" />
                    <span>Pusat Teori Konsep Koding</span>
                  </button>

                  {onOpenSettings && (
                    <button
                      onClick={() => {
                        sounds.playClick();
                        setShowMobileMoreMenu(false);
                        onOpenSettings();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-300 transition-colors text-left"
                    >
                      <OdibotModeIcon name="SETTINGS" className="w-4 h-4 text-cyan-400" />
                      <span>Pengaturan &amp; Aksesibilitas</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={onToggleMute}
            className="game-btn-secondary p-2 rounded-xl bg-slate-800/95 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            title={isMuted ? 'Nyalakan Suara' : 'Matikan Suara'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>
        </div>
      </header>

      {/* Active Learning Concept Bar */}
      <ConceptBar
        level={currentLevel}
        crystalsCollected={crystalsCollected}
        totalCrystalsInLevel={totalCrystalsInLevel}
        totalBlocksUsed={totalBlocksUsed}
        bonusObjective={currentBonusObjective}
        bonusCompleted={
          bonusAchievedThisRun || Boolean(progress.completedBonusLevels?.[currentLevel.id])
        }
        onOpenConceptModal={handleOpenConceptForTopic}
        onOpenFeatureGuide={
          levelFeatureGuides.length > 0 ? handleOpenCurrentFeatureGuides : undefined
        }
        featureGuideLabel={featureGuideLabel}
        onOpenLevelTips={
          levelFailureCount >= 3 ? () => setShowLevelTips(true) : undefined
        }
        onLoadStarterCode={starterCodeHandler}
        isSimulating={isSimulating}
        ttsEnabled={ttsEnabled}
        uiTheme={uiTheme}
        uiLanguage={uiLanguage}
      />

      {/* Active Peer Challenge Duel Target Strip */}
      {activePeerChallenge && activePeerChallenge.levelId === currentLevel.id && (
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 bg-cyan-950/75 border-b border-cyan-500/40 text-xs text-cyan-100 shrink-0 tabular-nums">
          <div className="flex items-center gap-2 min-w-0">
            <Swords className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="truncate">
              Duel Aktif dari <strong className="text-white">{activePeerChallenge.challengerName}</strong> · Target kalahkan:{' '}
              <strong className="font-mono text-amber-300">≤ {activePeerChallenge.targetBlocks} balok</strong> ({activePeerChallenge.targetStars}★)
            </span>
          </div>
          {onClearPeerChallenge && (
            <button
              type="button"
              onClick={onClearPeerChallenge}
              className="text-[11px] font-semibold text-cyan-300 hover:text-white shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Error Banner */}
      {simulationErrorMessage && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-rose-950/90 border-b border-rose-800/80 text-rose-200 text-xs shrink-0 animate-in slide-in-from-top-1">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="leading-snug">{simulationErrorMessage}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto flex-wrap">
            {errorBlockId && (
              <button
                onClick={() => {
                  sounds.playClick();
                  setMobileTab('CODE');
                  setFocusBlockNonce((n) => n + 1);
                }}
                className="px-2.5 py-1.5 min-h-[34px] bg-rose-500 hover:bg-rose-400 text-white rounded-lg font-bold text-xs transition-colors flex items-center gap-1 whitespace-nowrap"
                title="Langsung sorot balok kode yang perlu diperbaiki"
              >
                <OdibotModeIcon name="DEBUG" className="w-3.5 h-3.5" />
                <span>Sorot Baris Salah</span>
              </button>
            )}
            {levelFailureCount >= 3 && (
              <button
                onClick={() => {
                  sounds.playClick();
                  setShowLevelTips(true);
                }}
                className="px-2.5 py-1.5 min-h-[34px] bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg font-bold text-xs transition-colors flex items-center gap-1"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Tips Level</span>
              </button>
            )}
            {currentLevel.starterBlocks && (
              <button
                onClick={handleLoadStarterCode}
                className="px-2.5 py-1.5 min-h-[34px] bg-rose-900/60 hover:bg-rose-800 text-white rounded-lg font-medium text-xs transition-colors flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Pakai Contoh</span>
              </button>
            )}
            <button
              onClick={resetLevelState}
              className="px-3 py-1.5 min-h-[34px] bg-rose-800 hover:bg-rose-700 text-white rounded-lg font-medium text-xs transition-colors"
            >
              Atur Ulang
            </button>
          </div>
        </div>
      )}

      {/* Mobile View Switcher */}
      <div className="md:hidden flex items-center bg-slate-950 px-2 py-1.5 border-b border-slate-800 gap-1.5 shrink-0">
        <button
          onClick={() => {
            sounds.playClick();
            setMobileTab('ARENA');
          }}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] ${
            mobileTab === 'ARENA'
              ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md ring-1 ring-cyan-400/40'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>{isEn ? 'Robot Arena' : 'Arena Robot'}</span>
        </button>
        <button
          onClick={() => {
            sounds.playClick();
            setMobileTab('CODE');
          }}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 min-h-[44px] ${
            mobileTab === 'CODE'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md ring-1 ring-emerald-400/40'
              : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
          }`}
        >
          <OdibotModeIcon name="CODE" className="w-4 h-4" />
          <span>
            {isEn ? `Build Code (${totalBlocksUsed})` : `Susun Kode (${totalBlocksUsed})`}
          </span>
        </button>
      </div>

      {/* Main Playfield Grid */}
      <div className="flex-1 flex flex-col md:grid md:grid-cols-12 gap-1.5 sm:gap-3 p-1.5 sm:p-3 min-h-0 overflow-hidden">
        {/* Left Playfield */}
        <div className={`${mobileTab === 'ARENA' ? 'flex' : 'hidden md:flex'} md:col-span-5 flex flex-col h-full min-h-0 overflow-hidden relative`}>
          {/* Computer Memory HUD */}
          <div className="flex items-center justify-between mb-1.5 sm:mb-2 px-0.5 text-xs text-slate-300 shrink-0 gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <div
                key={crystalAnimTick > 0 ? `chip-${crystalAnimTick}` : 'chip-idle'}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 border transition-colors ${
                  crystalAnimTick > 0
                    ? 'animate-crystal-chip bg-cyan-950/90 border-cyan-400/80'
                    : crystalsCollected >= totalCrystalsInLevel && totalCrystalsInLevel > 0
                    ? 'bg-emerald-950/50 border-emerald-500/50'
                    : 'bg-slate-900 border-slate-800'
                }`}
              >
                <span className="text-amber-400 font-bold">
                  💎 {isEn ? 'Crystals:' : 'Kristal:'}
                </span>
                <span className="font-mono font-bold text-white tabular-nums flex items-center gap-0.5">
                  <span
                    key={`num-${crystalsCollected}-${crystalAnimTick}`}
                    className={crystalAnimTick > 0 ? 'animate-crystal-digit text-cyan-300' : ''}
                  >
                    {crystalsCollected}
                  </span>
                  <span className="text-slate-400">/</span>
                  <span>{totalCrystalsInLevel}</span>
                </span>
                {crystalAnimTick > 0 && (
                  <span
                    key={`plus-${crystalAnimTick}`}
                    className="animate-crystal-plus px-1.5 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[10px] font-black leading-tight shadow-sm shadow-cyan-400/40"
                  >
                    +1
                  </span>
                )}
              </div>

              {Object.keys(currentVariables).length > 0 && (() => {
                const isBatteryLow =
                  currentVariables['baterai'] !== undefined &&
                  currentVariables['baterai'] < 2;
                return (
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 border transition-colors ${
                      isBatteryLow
                        ? 'animate-battery-shake bg-rose-950/90 border-rose-500/90 text-rose-200 shadow-sm shadow-rose-500/25'
                        : 'bg-slate-900 border-teal-800/80 text-teal-300'
                    }`}
                    title={
                      isBatteryLow
                        ? 'Peringatan: Sisa energi baterai robot hampir habis!'
                        : undefined
                    }
                  >
                    <Variable
                      className={`w-3.5 h-3.5 ${
                        isBatteryLow ? 'text-rose-400' : 'text-teal-400'
                      }`}
                    />
                    {Object.entries(currentVariables).map(([k, v]) => {
                      const isThisBatteryLow = k === 'baterai' && v < 2;
                      return (
                        <span
                          key={k}
                          className={`font-mono font-bold ${
                            isThisBatteryLow ? 'text-rose-200' : 'text-white'
                          }`}
                        >
                          {k}={v}
                          {k === 'baterai' && (
                            <Battery
                              className={`w-3.5 h-3.5 inline ml-1 ${
                                isThisBatteryLow
                                  ? 'text-rose-400 animate-pulse'
                                  : 'text-cyan-400'
                              }`}
                            />
                          )}
                        </span>
                      );
                    })}
                  </div>
                );
              })()}

              {Object.keys(currentLists).length > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-900 border border-blue-800/80 rounded-lg text-blue-300 max-w-[220px] sm:max-w-[280px] whitespace-nowrap shrink-0">
                  <ListOrdered className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  {Object.entries(currentLists).map(([k, l]) => (
                    <span key={k} className="font-mono font-bold text-white truncate text-[11px]">
                      {k}=[{l.slice(0, 3).join(', ')}{l.length > 3 ? '...' : ''}]
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-900 border border-slate-800 rounded-lg shrink-0">
              <span className="text-[11px] text-slate-400 px-1 flex items-center gap-1" title="Kecepatan Simulasi">
                <Gauge className="w-3 h-3" />
              </span>
              {([0.5, 1, 2] as const).map((spd) => (
                <button
                  key={spd}
                  onClick={() => {
                    sounds.playClick();
                    setSimulationSpeed(spd);
                  }}
                  title={
                    spd === 0.5
                      ? 'Kecepatan 0.5x (Pelan — cocok untuk melacak langkah)'
                      : spd === 1
                      ? 'Kecepatan 1x (Normal)'
                      : 'Kecepatan 2x (Cepat)'
                  }
                  className={`px-2 py-1 min-h-[28px] rounded text-[11px] font-mono font-bold transition-colors whitespace-nowrap ${
                    simulationSpeed === spd
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* Isolated Isometric Canvas Viewport */}
          <div ref={walkthroughArenaRef} className="flex-1 relative min-h-[200px] sm:min-h-[300px]">
            <IsometricCanvas
              level={currentLevel}
              tiles={tiles}
              robotState={robotState}
              isSimulating={isSimulating}
              activeAction={activeAction}
              executionStepCount={executionHistory.length}
              isVictory={isVictory}
              celebratingVictory={isVictory}
              onManualAction={handleManualAction}
              skinId={progress.customSkin || 'CYAN'}
              equippedItems={progress.equippedItems}
              autoRunCountdown={autoRunCountdown}
              autoRunEnabled={autoRunEnabled}
              isPaused={isCanvasPaused}
              colorblindMode={colorblindMode}
              uiTheme={uiTheme}
              uiLanguage={uiLanguage}
              ghostPath={ghostPath}
              errorTile={errorTileCoord}
              simulationSpeed={simulationSpeed}
              surpriseEventTick={surpriseEventTick}
              batteryLevel={typeof currentVariables['baterai'] === 'number' ? currentVariables['baterai'] : null}
            />

            {activeSurpriseBanner && !isVictory && (
              <div className="pointer-events-none absolute inset-x-3 bottom-14 sm:bottom-16 flex justify-center z-20 animate-in zoom-in-95 fade-in duration-200">
                <div className="max-w-md px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-fuchsia-950/95 via-slate-950/95 to-amber-950/95 border border-fuchsia-400/75 shadow-2xl shadow-fuchsia-500/25 flex items-start gap-2.5">
                  <Sparkles className="w-5 h-5 text-amber-300 shrink-0 mt-0.5 animate-pulse" />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-amber-300 tracking-wide">
                      {activeSurpriseBanner.title}
                    </div>
                    <div className="text-[11px] text-fuchsia-100 leading-snug mt-0.5">
                      {activeSurpriseBanner.message}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {isVictory && !showVictoryModal && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center px-4 z-20 animate-in zoom-in-90 fade-in duration-300">
                <div className="px-5 py-2.5 rounded-2xl bg-slate-950/90 border border-amber-400/70 shadow-2xl shadow-amber-500/25 flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-amber-400 animate-spin" style={{ animationDuration: '2.5s' }} />
                  <div className="text-left">
                    <div className="text-sm sm:text-base font-black font-display text-amber-300 tracking-wide">
                      {isEn ? 'MISSION COMPLETE!' : 'MISI SELESAI!'}
                    </div>
                    <div className="text-[11px] text-cyan-200 font-medium">
                      {isEn ? 'Calculating star rating...' : 'Menghitung perolehan bintang...'}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Bottom Playback Bar */}
          <div
            ref={walkthroughDesktopPlaybackRef}
            className={`hidden md:flex items-center justify-between mt-2 p-1.5 rounded-2xl border gap-2 shrink-0 ${
              isNeonTheme
                ? 'game-panel-neon border-cyan-500/25'
                : 'bg-slate-900/75 border-slate-800'
            }`}
          >
            <button
              onClick={resetLevelState}
              className="game-btn-secondary flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 hover:text-white rounded-xl text-xs font-semibold transition-all active:translate-y-0.5 whitespace-nowrap"
              title={`${uiText.resetBtn} (R)`}
            >
              <RotateCcw className="w-4 h-4" />
              <span className="hidden sm:inline">{uiText.resetBtn}</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleStepBack}
                disabled={isVictory || currentStepIdxState <= 0}
                className="game-btn-secondary flex items-center gap-1 px-2.5 py-2 bg-slate-800/95 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-xl text-xs font-semibold transition-all disabled:opacity-40 whitespace-nowrap"
                title={`${uiText.stepBackBtn} (,)`}
              >
                <StepBack className="w-4 h-4" />
                <span className="hidden xl:inline">{uiText.stepBackBtn}</span>
              </button>

              <button
                onClick={handleStepOnce}
                disabled={isVictory}
                className="game-btn-secondary flex items-center gap-1.5 px-3 py-2 bg-slate-800/95 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded-xl text-xs font-semibold transition-all disabled:opacity-40 whitespace-nowrap"
                title={`${uiText.stepOnceBtn} (.)`}
              >
                <StepForward className="w-4 h-4" />
                <span>{uiText.stepOnceBtn}</span>
              </button>

              {pausedAtBreakpoint ? (
                <button
                  onClick={handleResumeFromBreakpoint}
                  className="game-btn-primary flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold font-display bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 transition-all whitespace-nowrap"
                  title={isEn ? 'Resume past Breakpoint' : 'Lanjutkan eksekusi melewati Breakpoint'}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{uiText.resumeBtn}</span>
                </button>
              ) : (
                <button
                  onClick={handleRunCode}
                  className={`game-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold font-display transition-all hover:-translate-y-0.5 active:translate-y-0.5 whitespace-nowrap ${
                    isSimulating
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950'
                      : 'bg-gradient-to-r from-cyan-400 via-emerald-300 to-cyan-400 hover:from-cyan-300 hover:to-emerald-200 text-slate-950'
                  }`}
                >
                  {isSimulating ? (
                    <Pause className="w-4 h-4 fill-current animate-pulse" />
                  ) : (
                    <Play className="w-4 h-4 fill-current" />
                  )}
                  <span>{isSimulating ? uiText.stopBtn : `${uiText.runBtn} (Space)`}</span>
                </button>
              )}
            </div>
          </div>

          {/* Cyber Terminal Inspector */}
          <div className="mt-1.5 sm:mt-2 shrink-0">
            <CyberTerminalInspector
              level={currentLevel}
              robotState={robotState}
              variables={currentVariables}
              lists={currentLists}
              crystalsCollected={crystalsCollected}
              totalCrystals={totalCrystalsInLevel}
              activeAction={activeAction}
              isSimulating={isSimulating}
              historySteps={executionHistory}
            />
          </div>
        </div>

        {/* Right Panel: Block Workspace */}
        <div
          ref={walkthroughWorkspaceRef}
          className={`${mobileTab === 'CODE' ? 'flex' : 'hidden md:flex'} md:col-span-7 flex flex-col h-full min-h-0 overflow-hidden`}
        >
          <BlockWorkspace
            level={currentLevel}
            mainBlocks={mainBlocks}
            f1Blocks={f1Blocks}
            f2Blocks={f2Blocks}
            setMainBlocks={setMainBlocks}
            setF1Blocks={setF1Blocks}
            setF2Blocks={setF2Blocks}
            activeExecutingBlockId={activeExecutingBlockId}
            isSimulating={isSimulating}
            onLoadStarterCode={starterCodeHandler}
            autoRunEnabled={autoRunEnabled}
            onToggleAutoRun={handleToggleAutoRun}
            autoRunCountdown={autoRunCountdown}
            onRunCode={handleRunCode}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onApplyPythonProgram={handleApplyPythonProgram}
            onRunPythonProgram={handleRunPythonProgram}
            breakpoints={breakpoints}
            onToggleBreakpoint={handleToggleBreakpoint}
            pausedBreakpointBlockId={pausedBreakpointBlockId}
            errorBlockId={errorBlockId}
            errorBlockScope={errorBlockScope}
            focusBlockNonce={focusBlockNonce}
            uiLanguage={uiLanguage}
          />
        </div>
      </div>

      {/* Unified Mobile Thumb-Zone Bottom Dock */}
      <div
        ref={walkthroughMobileDockRef}
        className={`md:hidden px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] border-t flex items-center gap-1.5 shrink-0 ${
          isNeonTheme
            ? 'game-panel-neon border-cyan-500/30'
            : 'bg-slate-900/95 border-slate-800'
        }`}
      >
        <button
          onClick={resetLevelState}
          className="game-btn-secondary min-h-[44px] min-w-[44px] px-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all shrink-0"
          title={uiText.resetBtn}
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={handleStepBack}
          disabled={isVictory || currentStepIdxState <= 0}
          className="game-btn-secondary min-h-[44px] min-w-[44px] px-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-amber-300 border border-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center transition-all disabled:opacity-40 shrink-0"
          title={uiText.stepBackBtn}
        >
          <StepBack className="w-4 h-4" />
        </button>

        <button
          onClick={handleStepOnce}
          disabled={isVictory}
          className="game-btn-secondary min-h-[44px] px-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-cyan-300 border border-slate-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all disabled:opacity-40 shrink-0 whitespace-nowrap"
          title={uiText.stepOnceBtn}
        >
          <StepForward className="w-4 h-4" />
          <span className="hidden min-[380px]:inline">{uiText.stepOnceBtn}</span>
        </button>

        {pausedAtBreakpoint ? (
          <button
            onClick={handleResumeFromBreakpoint}
            className="game-btn-primary flex-1 min-h-[44px] px-3 rounded-xl text-xs font-black tracking-wide font-display flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all bg-gradient-to-r from-emerald-400 to-teal-500 text-slate-950 whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{uiText.resumeBtn.toUpperCase()}</span>
          </button>
        ) : (
          <button
            onClick={handleRunCode}
            className={`game-btn-primary flex-1 min-h-[44px] px-3 rounded-xl text-xs font-black tracking-wide font-display flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap ${
              isSimulating
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950'
                : 'bg-gradient-to-r from-cyan-400 via-emerald-300 to-cyan-400 text-slate-950'
            }`}
          >
            <Play className={`w-4 h-4 fill-current ${isSimulating ? 'animate-pulse' : ''}`} />
            <span>{isSimulating ? uiText.stopBtn.toUpperCase() : uiText.runBtn.toUpperCase()}</span>
          </button>
        )}
      </div>

      {/* Subtle Developer Attribution Bar */}
      <footer className="hidden md:flex px-4 py-1 bg-slate-950/90 border-t border-slate-900 items-center justify-between text-[11px] text-slate-500 shrink-0">
        <span className="truncate">Odibot Adventure · Dasar Pelajaran Koding dan Kecerdasan Artifisial (KA)</span>
        <span className="text-slate-400 font-medium truncate">
          Pengembang: <span className="text-cyan-400 font-semibold">Wahyu Dwi Aji, S.Pd., M.Pd.</span>
        </span>
      </footer>

      <Suspense fallback={<ModalFallback />}>
        {isVictory && showVictoryModal && (
          <VictoryModal
            level={currentLevel}
            starsEarned={starsEarned}
            totalBlocksUsed={totalBlocksUsed}
            crystalsCollected={crystalsCollected}
            totalCrystals={totalCrystalsInLevel}
            newlyUnlockedBadges={newlyUnlockedBadges}
            pythonCode={blocksToPython(
              mainBlocks,
              f1Blocks,
              f2Blocks,
              currentLevel.initialVariables,
              currentLevel.initialLists
            )}
            mainBlocks={mainBlocks}
            f1Blocks={f1Blocks}
            f2Blocks={f2Blocks}
            activePeerChallenge={activePeerChallenge}
            skinId={progress.customSkin || 'CYAN'}
            playerName={progress.userProfile?.displayName || 'Odibot Coder'}
            bonusObjective={currentBonusObjective}
            bonusAchieved={bonusAchievedThisRun}
            xpGain={lastVictoryXpGain}
            prevXp={lastVictoryPrevXp}
            newXp={lastVictoryNewXp}
            winStreak={lastVictoryWinStreak}
            uiLanguage={uiLanguage}
            onOpenChallenge={
              onOpenCreateChallenge
                ? () => onOpenCreateChallenge(currentLevel, totalBlocksUsed, starsEarned)
                : undefined
            }
            onOpenCertificate={onOpenCertificate}
            onNextLevel={handleNextLevel}
            onReplay={resetLevelState}
            hasNextLevel={hasNextLevel}
            onOpenLevelSelect={() => {
              setIsVictory(false);
              setShowVictoryModal(false);
              setShowLevelSelect(true);
            }}
          />
        )}

        {showLevelSelect && (
          <LevelSelectModal
            currentLevelId={currentLevel.id}
            progress={progress}
            activeStage={activeStage}
            onSelectStage={onSelectStage}
            onSelectLevel={(lvl) => {
              onSelectStage?.(getStageForLevelId(lvl.id));
              loadLevel(lvl);
            }}
            onStartDailyChallenge={() => loadLevel(generateDailyChallengeLevel())}
            onOpenZoneQuiz={(quizId) => {
              setShowLevelSelect(false);
              onOpenQuiz?.(quizId);
            }}
            onClose={() => setShowLevelSelect(false)}
          />
        )}

        {showHintModal && (
          <HintModal
            level={currentLevel}
            failureCount={levelFailureCount}
            onLoadStarterCode={starterCodeHandler}
            onClose={() => setShowHintModal(false)}
          />
        )}

        {showSandbox && (
          <SandboxEditor
            userProgress={progress}
            colorblindMode={colorblindMode}
            onPlayCustomLevel={(lvl) => {
              setShowSandbox(false);
              loadLevel(lvl);
            }}
            onOpenTutorial={() => {
              safePrefetch(loadInteractiveCodingTutorialModal);
              setInteractiveTutorialContext('SANDBOX');
            }}
            onClose={() => setShowSandbox(false)}
          />
        )}

        {showLevelTips && (
          <LevelTipsModal
            level={currentLevel}
            failureCount={Math.max(3, levelFailureCount)}
            lastFailureReason={lastFailureReason}
            onLoadStarterCode={starterCodeHandler}
            onClose={() => setShowLevelTips(false)}
          />
        )}

        {interactiveTutorialContext && (
          <InteractiveCodingTutorialModal
            context={interactiveTutorialContext}
            skinId={progress.customSkin || 'CYAN'}
            onClose={handleCloseInteractiveTutorial}
          />
        )}

        {showMissionBriefing && (
          <MissionBriefingModal
            level={currentLevel}
            skinId={progress.customSkin || 'CYAN'}
            equippedItems={progress.equippedItems}
            uiLanguage={uiLanguage}
            bonusObjective={currentBonusObjective}
            onStartMission={() => setShowMissionBriefing(false)}
          />
        )}
      </Suspense>

      {isVictory && <VictoryParticlesCanvas isActive={isVictory} />}

      {showWalkthrough && !anyBlockingModal && (
        <MissionWalkthrough
          targets={{
            arenaRef: walkthroughArenaRef,
            workspaceRef: walkthroughWorkspaceRef,
            desktopPlaybackRef: walkthroughDesktopPlaybackRef,
            mobileDockRef: walkthroughMobileDockRef,
          }}
          onEnsureMobileTab={(tab) => setMobileTab(tab)}
          onComplete={handleCompleteWalkthrough}
        />
      )}

      {activeFeatureGuides.length > 0 && !anyBlockingModal && (
        <FeatureGuideOverlay
          guides={activeFeatureGuides}
          targets={{
            arenaRef: walkthroughArenaRef,
            workspaceRef: walkthroughWorkspaceRef,
            desktopPlaybackRef: walkthroughDesktopPlaybackRef,
            mobileDockRef: walkthroughMobileDockRef,
          }}
          onEnsureMobileTab={(tab) => setMobileTab(tab)}
          onClose={handleCloseFeatureGuide}
        />
      )}
    </div>
  );
};
