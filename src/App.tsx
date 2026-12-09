import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from 'react';
import { TOTAL_LEVELS_COUNT } from './data/constants';
import { getBadgeStatuses, syncUnlockedBadges } from './data/badges';
import {
  SHOP_CATEGORY_LABELS,
  getAvailableStars,
  getShopItemById,
  getTotalStarsFromProgress,
} from './data/shopItems';
import { subscribeCloudAuthSync, syncProgressIfSignedIn } from './services/cloudSyncLoader';
import { syncStudentProgressToRoom } from './services/classroomService';
import {
  EducationStage,
  LevelDefinition,
  QuizScoreRecord,
  RobotSkinId,
  ShopItemId,
  UserProgress,
} from './types/game';
import { getStageForLevelId, getStageProgressStats } from './data/curriculumCpAtp';
import { sounds } from './utils/audio';
import { getChallengeFromCurrentUrl, PeerChallengePayload } from './utils/challengeShare';
import {
  loadAiLabModal,
  loadCertificateModal,
  loadChallengeModal,
  loadConceptModal,
  loadConceptQuizModal,
  loadCurriculumModal,
  loadGameSession,
  loadGoogleCloudSyncModal,
  loadGuideModal,
  loadLeaderboardModal,
  loadLiveQuizModal,
  loadSettingsModal,
  loadSkinSelectorModal,
} from './utils/preload';
import {
  AppSettings,
  applyDomAccessibilitySettings,
  loadAppSettings,
  saveAppSettings,
} from './utils/settings';
import {
  getDailyStreak,
  getTodayDateKey,
  loadDailyRecord,
} from './utils/dailyChallenge';
import {
  computePilotXp,
  getDailyQuestStatuses,
  getPilotLevelInfo,
  recordQuestProgressFromQuiz,
} from './utils/gamification';
import { TitleScreen } from './components/TitleScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { GameLaunchMode } from './components/GameSession';

const GameSession = lazy(loadGameSession);
const ConceptModal = lazy(loadConceptModal);
const CurriculumModal = lazy(loadCurriculumModal);
const GoogleCloudSyncModal = lazy(loadGoogleCloudSyncModal);
const SkinSelectorModal = lazy(loadSkinSelectorModal);
const GuideModal = lazy(loadGuideModal);
const LeaderboardModal = lazy(loadLeaderboardModal);
const SettingsModal = lazy(loadSettingsModal);
const AiLabModal = lazy(loadAiLabModal);
const ConceptQuizModal = lazy(loadConceptQuizModal);
const LiveQuizModal = lazy(loadLiveQuizModal);
const CertificateModal = lazy(loadCertificateModal);
const ChallengeModal = lazy(loadChallengeModal);

type GameScreen = 'TITLE' | 'PLAYING';

const ModalFallback = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85">
    <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-2 shadow-xl">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
      <span>Membuka menu...</span>
    </div>
  </div>
);

const SessionFallback = () => (
  <div className="flex-1 flex flex-col items-center justify-center bg-[#070B14] text-slate-200 gap-3">
    <div className="w-8 h-8 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
    <div className="text-xs font-semibold text-cyan-300 tracking-wide">
      Menyiapkan Arena &amp; Workspace Odibot...
    </div>
  </div>
);

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [launchMode, setLaunchMode] = useState<GameLaunchMode>('DEFAULT');
  const [launchTargetLevelId, setLaunchTargetLevelId] = useState<string | undefined>(undefined);
  const [launchNonce, setLaunchNonce] = useState(0);
  const [walkthroughReplayNonce, setWalkthroughReplayNonce] = useState(0);
  const [appSettings, setAppSettings] = useState<AppSettings>(() => loadAppSettings());
  const [dailyRecord, setDailyRecord] = useState(() => loadDailyRecord());

  useEffect(() => {
    applyDomAccessibilitySettings(appSettings);
  }, [appSettings]);

  // Saved progress (sanitized so old/corrupt localStorage never crashes)
  const [progress, setProgress] = useState<UserProgress>(() => {
    const defaultProgress: UserProgress = {
      completedLevels: {},
      currentLevelId: 'lvl-1-1',
      unlockedZones: ['zone-1'],
    };
    try {
      const saved = localStorage.getItem('kodibot_progress');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const sanitized: UserProgress = {
            ...defaultProgress,
            ...parsed,
            completedLevels:
              parsed.completedLevels && typeof parsed.completedLevels === 'object'
                ? parsed.completedLevels
                : {},
            unlockedZones: Array.isArray(parsed.unlockedZones)
              ? parsed.unlockedZones
              : ['zone-1'],
          };
          const { unlockedBadges, newlyUnlocked } = syncUnlockedBadges(sanitized);
          if (newlyUnlocked.length > 0) {
            const hydrated: UserProgress = { ...sanitized, unlockedBadges };
            try {
              localStorage.setItem('kodibot_progress', JSON.stringify(hydrated));
            } catch {}
            return hydrated;
          }
          return sanitized;
        }
      }
    } catch {}
    return defaultProgress;
  });

  const [selectedStage, setSelectedStage] = useState<EducationStage>(() => {
    try {
      const saved = localStorage.getItem('odibot_stage_v1');
      if (saved === 'SD' || saved === 'SMP' || saved === 'SMA') return saved;
    } catch {}
    return getStageForLevelId(progress.currentLevelId || 'lvl-1-1');
  });

  const handleSelectStage = useCallback((stage: EducationStage) => {
    setSelectedStage(stage);
    try {
      localStorage.setItem('odibot_stage_v1', stage);
    } catch {}
  }, []);

  // Shared Modals (accessible from both TitleScreen and GameSession)
  const [showConceptModal, setShowConceptModal] = useState(false);
  const [showCurriculumModal, setShowCurriculumModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showGoogleSyncModal, setShowGoogleSyncModal] = useState(false);
  const [showSkinSelectorModal, setShowSkinSelectorModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [showAiLabModal, setShowAiLabModal] = useState(false);
  const [showConceptQuizModal, setShowConceptQuizModal] = useState(false);
  const [showLiveQuizModal, setShowLiveQuizModal] = useState(false);
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [challengeModalConfig, setChallengeModalConfig] = useState<{
    mode: 'CREATE' | 'IMPORT';
    level?: LevelDefinition;
    blocksUsed?: number;
    starsEarned?: number;
  } | null>(null);
  const [activePeerChallenge, setActivePeerChallenge] = useState<PeerChallengePayload | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | undefined>(undefined);
  const [activeConceptTopic, setActiveConceptTopic] = useState<string | undefined>(undefined);
  const [isMuted, setIsMuted] = useState(() => sounds.getMuted());

  // Defer Firebase Auth SDK loading until after first paint so startup never stalls
  useEffect(() => {
    let cleanupAuth: (() => void) | null = null;
    let cancelled = false;

    const startSync = () => {
      if (cancelled) return;
      cleanupAuth = subscribeCloudAuthSync(setProgress);
    };

    const win = window as unknown as {
      requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(startSync, { timeout: 1400 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
        cleanupAuth?.();
      };
    }

    const timerId = window.setTimeout(startSync, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      cleanupAuth?.();
    };
  }, []);

  const totalStars = useMemo(
    () => getTotalStarsFromProgress(progress),
    [progress]
  );

  const completedCount = useMemo(
    () => Object.keys(progress.completedLevels).length,
    [progress.completedLevels]
  );

  const badgeStatuses = useMemo(() => getBadgeStatuses(progress), [progress]);
  const unlockedBadgesCount = useMemo(
    () => badgeStatuses.filter((b) => b.unlocked).length,
    [badgeStatuses]
  );

  const pilotXp = useMemo(
    () => computePilotXp(progress, dailyRecord.completedDates.length),
    [progress, dailyRecord.completedDates.length]
  );
  const pilotLevelInfo = useMemo(() => getPilotLevelInfo(pilotXp), [pilotXp]);
  const claimableQuestsCount = useMemo(() => {
    void progress;
    void dailyRecord;
    void showGoogleSyncModal;
    void screen;
    return getDailyQuestStatuses().filter((q) => q.completed && !q.claimed).length;
  }, [progress, dailyRecord, showGoogleSyncModal, screen]);

  const stageProgressMap = useMemo(
    () => ({
      SD: getStageProgressStats(progress, 'SD'),
      SMP: getStageProgressStats(progress, 'SMP'),
      SMA: getStageProgressStats(progress, 'SMA'),
    }),
    [progress]
  );

  const launchGame = useCallback((mode: GameLaunchMode, targetLevelId?: string) => {
    setLaunchMode(mode);
    setLaunchTargetLevelId(targetLevelId);
    setLaunchNonce((n) => n + 1);
    setScreen('PLAYING');
  }, []);

  const handleStartCodingMission = useCallback(() => {
    launchGame('DEFAULT');
  }, [launchGame]);

  const handleOpenLevelSelect = useCallback(() => {
    launchGame('LEVEL_SELECT');
  }, [launchGame]);

  const handleOpenDebugMode = useCallback(() => {
    launchGame('DEBUG');
  }, [launchGame]);

  const handleOpenSandbox = useCallback(() => {
    launchGame('SANDBOX');
  }, [launchGame]);

  const handleOpenDailyChallenge = useCallback(() => {
    launchGame('DAILY');
  }, [launchGame]);

  const handleStartLevelById = useCallback(
    (levelId: string) => {
      setShowCurriculumModal(false);
      handleSelectStage(getStageForLevelId(levelId));
      launchGame('LEVEL_ID', levelId);
    },
    [launchGame, handleSelectStage]
  );

  const handleOpenConceptGuide = useCallback((topic?: string) => {
    setActiveConceptTopic(topic);
    setShowConceptModal(true);
  }, []);

  const handleOpenCurriculum = useCallback(() => {
    setShowCurriculumModal(true);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setShowSettingsModal(true);
  }, []);

  const handleOpenGuide = useCallback(() => {
    setShowGuideModal(true);
  }, []);

  const handleOpenGoogleLogin = useCallback(() => {
    setShowGoogleSyncModal(true);
  }, []);

  const handleOpenLeaderboard = useCallback(() => {
    setShowLeaderboardModal(true);
  }, []);

  const handleOpenSkinSelector = useCallback(() => {
    setShowSkinSelectorModal(true);
  }, []);

  const handleOpenAiLab = useCallback(() => {
    setShowAiLabModal(true);
  }, []);

  const handleOpenQuiz = useCallback((quizId?: string) => {
    setActiveQuizId(quizId);
    setShowConceptQuizModal(true);
  }, []);

  const handleOpenLiveQuiz = useCallback(() => {
    setShowLiveQuizModal(true);
  }, []);

  const handleOpenCertificate = useCallback(() => {
    setShowCertificateModal(true);
  }, []);

  const handleOpenImportChallenge = useCallback(() => {
    setChallengeModalConfig({ mode: 'IMPORT' });
  }, []);

  const handleOpenCreateChallenge = useCallback(
    (level: LevelDefinition, blocksUsed: number, starsEarned: number) => {
      setChallengeModalConfig({
        mode: 'CREATE',
        level,
        blocksUsed,
        starsEarned,
      });
    },
    []
  );

  const handleAcceptPeerChallenge = useCallback(
    (challenge: PeerChallengePayload) => {
      setActivePeerChallenge(challenge);
      setChallengeModalConfig(null);
      handleSelectStage(getStageForLevelId(challenge.levelId));
      launchGame('LEVEL_ID', challenge.levelId);
    },
    [launchGame, handleSelectStage]
  );

  useEffect(() => {
    const challenge = getChallengeFromCurrentUrl();
    if (!challenge) return;
    setActivePeerChallenge(challenge);
    launchGame('LEVEL_ID', challenge.levelId);
    try {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('challenge');
      window.history.replaceState({}, '', cleanUrl.toString());
    } catch {}
  }, [launchGame]);

  const handleUpdateProgress = useCallback((nextProgress: UserProgress) => {
    setProgress(nextProgress);
    try {
      localStorage.setItem('kodibot_progress', JSON.stringify(nextProgress));
    } catch {}
    void syncProgressIfSignedIn(nextProgress);
  }, []);

  const handleSaveQuizScore = useCallback((quizId: string, record: QuizScoreRecord) => {
    recordQuestProgressFromQuiz(record.bestPercent >= 60);
    setProgress((prev) => {
      const existing = prev.quizScores?.[quizId];
      const bestRecord =
        existing && existing.bestPercent > record.bestPercent ? existing : record;
      const candidate: UserProgress = {
        ...prev,
        quizScores: {
          ...(prev.quizScores || {}),
          [quizId]: bestRecord,
        },
      };
      const { unlockedBadges } = syncUnlockedBadges(candidate);
      const updated: UserProgress = {
        ...candidate,
        unlockedBadges,
      };
      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}
      void syncProgressIfSignedIn(updated);
      if (updated.joinedRoomCode) {
        void syncStudentProgressToRoom(
          updated.joinedRoomCode,
          updated,
          updated.userProfile?.displayName
        );
      }
      return updated;
    });
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted(sounds.toggleMute());
  }, []);

  const handleToggleUiTheme = useCallback(() => {
    setAppSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        uiTheme: prev.uiTheme === 'neon' ? 'classic' : 'neon',
      };
      saveAppSettings(next);
      return next;
    });
  }, []);

  const handleToggleUiLanguage = useCallback(() => {
    setAppSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        uiLanguage: prev.uiLanguage === 'en' ? 'id' : 'en',
      };
      saveAppSettings(next);
      return next;
    });
  }, []);

  const handleBackToTitle = useCallback(() => {
    setScreen('TITLE');
    setDailyRecord(loadDailyRecord());
    sounds.setBgmScene('TITLE');
  }, []);

  const refreshDailyRecord = useCallback(() => {
    setDailyRecord(loadDailyRecord());
  }, []);

  const dailyTodayKey = getTodayDateKey();
  const dailyCompletedToday = dailyRecord.completedDates.includes(dailyTodayKey);
  const dailyStreak = useMemo(
    () => getDailyStreak(dailyRecord, dailyTodayKey),
    [dailyRecord, dailyTodayKey]
  );

  const handleSelectSkin = useCallback((skinId: RobotSkinId) => {
    setProgress((prev) => {
      const updated: UserProgress = {
        ...prev,
        customSkin: skinId,
      };
      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}
      void syncProgressIfSignedIn(updated);
      return updated;
    });
  }, []);

  const handlePurchaseShopItem = useCallback((itemId: ShopItemId) => {
    const item = getShopItemById(itemId);
    if (!item) return;

    setProgress((prev) => {
      const owned = new Set(prev.unlockedShopItems || []);
      if (owned.has(itemId)) return prev;

      const earnedTotal = getTotalStarsFromProgress(prev);
      const currentSpent = prev.spentStars || 0;
      const balance = getAvailableStars(earnedTotal, currentSpent);
      if (balance < item.starCost) return prev;

      const slotKey = SHOP_CATEGORY_LABELS[item.category].slotKey;
      const updated: UserProgress = {
        ...prev,
        spentStars: currentSpent + item.starCost,
        unlockedShopItems: [...owned, itemId],
        equippedItems: {
          ...(prev.equippedItems || {}),
          [slotKey]: itemId,
        },
      };
      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}
      void syncProgressIfSignedIn(updated);
      return updated;
    });
  }, []);

  const handleToggleEquipShopItem = useCallback((itemId: ShopItemId) => {
    const item = getShopItemById(itemId);
    if (!item) return;

    setProgress((prev) => {
      if (!(prev.unlockedShopItems || []).includes(itemId)) return prev;
      const slotKey = SHOP_CATEGORY_LABELS[item.category].slotKey;
      const currentEquipped = { ...(prev.equippedItems || {}) };
      if (currentEquipped[slotKey] === itemId) {
        delete currentEquipped[slotKey];
      } else {
        currentEquipped[slotKey] = itemId;
      }
      const updated: UserProgress = {
        ...prev,
        equippedItems: currentEquipped,
      };
      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}
      void syncProgressIfSignedIn(updated);
      return updated;
    });
  }, []);

  const externalModalOpen =
    showConceptModal ||
    showCurriculumModal ||
    showSettingsModal ||
    showGoogleSyncModal ||
    showSkinSelectorModal ||
    showGuideModal ||
    showLeaderboardModal ||
    showAiLabModal ||
    showConceptQuizModal ||
    showLiveQuizModal ||
    showCertificateModal ||
    Boolean(challengeModalConfig);

  // Global delegated gentle hover & click audio for all TitleScreen & in-game menu buttons
  useEffect(() => {
    let lastHoveredEl: HTMLElement | null = null;

    const getInteractiveButton = (target: EventTarget | null): HTMLElement | null => {
      if (!(target instanceof Element)) return null;
      return target.closest('button, [role="button"]') as HTMLElement | null;
    };

    const isInteractiveDisabled = (el: HTMLElement): boolean =>
      (el instanceof HTMLButtonElement && el.disabled) ||
      el.getAttribute('aria-disabled') === 'true';

    const handlePointerOver = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      const btn = getInteractiveButton(e.target);
      if (!btn) {
        lastHoveredEl = null;
        return;
      }
      if (btn === lastHoveredEl) return;
      lastHoveredEl = btn;
      if (isInteractiveDisabled(btn) || btn.hasAttribute('data-no-hover-sound')) return;
      sounds.playHover();
    };

    const handleDocumentMouseLeave = () => {
      lastHoveredEl = null;
    };

    const handleClick = (e: MouseEvent) => {
      const btn = getInteractiveButton(e.target);
      if (!btn || isInteractiveDisabled(btn) || btn.hasAttribute('data-no-click-sound')) return;
      sounds.playClick();
    };

    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('mouseleave', handleDocumentMouseLeave, { passive: true });
    document.addEventListener('click', handleClick, { passive: true });

    return () => {
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('mouseleave', handleDocumentMouseLeave);
      document.removeEventListener('click', handleClick);
    };
  }, []);

  // Global keyboard shortcuts for Title screen & shared modals Escape handling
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
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Escape') {
        if (challengeModalConfig) setChallengeModalConfig(null);
        else if (showCertificateModal) setShowCertificateModal(false);
        else if (showLiveQuizModal) setShowLiveQuizModal(false);
        else if (showConceptQuizModal) setShowConceptQuizModal(false);
        else if (showAiLabModal) setShowAiLabModal(false);
        else if (showSettingsModal) setShowSettingsModal(false);
        else if (showCurriculumModal) setShowCurriculumModal(false);
        else if (showLeaderboardModal) setShowLeaderboardModal(false);
        else if (showGoogleSyncModal) setShowGoogleSyncModal(false);
        else if (showSkinSelectorModal) setShowSkinSelectorModal(false);
        else if (showGuideModal) setShowGuideModal(false);
        else if (showConceptModal) setShowConceptModal(false);
        return;
      }

      if (screen === 'TITLE' && !externalModalOpen && (e.code === 'Space' || e.code === 'Enter')) {
        if (e.repeat) return;
        e.preventDefault();
        launchGame('DEFAULT');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    screen,
    externalModalOpen,
    launchGame,
    challengeModalConfig,
    showCertificateModal,
    showLiveQuizModal,
    showConceptQuizModal,
    showAiLabModal,
    showSettingsModal,
    showCurriculumModal,
    showLeaderboardModal,
    showGoogleSyncModal,
    showSkinSelectorModal,
    showGuideModal,
    showConceptModal,
  ]);

  return (
    <div className="w-full h-[100dvh] bg-slate-950 text-slate-100 flex flex-col overflow-hidden font-sans">
      {screen === 'TITLE' ? (
        <TitleScreen
          onStartGame={handleStartCodingMission}
          onOpenLevelSelect={handleOpenLevelSelect}
          onOpenDebugMode={handleOpenDebugMode}
          onOpenSandbox={handleOpenSandbox}
          onOpenConceptGuide={() => handleOpenConceptGuide()}
          onOpenCurriculum={handleOpenCurriculum}
          onOpenDailyChallenge={handleOpenDailyChallenge}
          onOpenSettings={handleOpenSettings}
          onOpenAiLab={handleOpenAiLab}
          onOpenQuiz={() => handleOpenQuiz()}
          onOpenLiveQuiz={handleOpenLiveQuiz}
          onOpenGuide={handleOpenGuide}
          onOpenGoogleLogin={handleOpenGoogleLogin}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOpenSkinSelector={handleOpenSkinSelector}
          onOpenCertificate={handleOpenCertificate}
          onOpenChallenge={handleOpenImportChallenge}
          userProfile={progress.userProfile}
          currentSkin={progress.customSkin || 'CYAN'}
          equippedItems={progress.equippedItems}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
          completedCount={completedCount}
          totalLevels={TOTAL_LEVELS_COUNT}
          totalStars={totalStars}
          unlockedBadgesCount={unlockedBadgesCount}
          totalBadgesCount={badgeStatuses.length}
          pilotLevel={pilotLevelInfo.level}
          pilotRank={appSettings.uiLanguage === 'en' ? pilotLevelInfo.rankEn : pilotLevelInfo.rankId}
          pilotXp={pilotXp}
          pilotXpPercent={pilotLevelInfo.progressPercent}
          winStreak={progress.stats?.winStreak || 0}
          claimableQuestsCount={claimableQuestsCount}
          dailyCompletedToday={dailyCompletedToday}
          dailyStreak={dailyStreak}
          selectedStage={selectedStage}
          onSelectStage={handleSelectStage}
          stageProgressMap={stageProgressMap}
          uiLanguage={appSettings.uiLanguage}
          uiTheme={appSettings.uiTheme}
          onToggleUiTheme={handleToggleUiTheme}
        />
      ) : (
        <Suspense fallback={<SessionFallback />}>
          <GameSession
            progress={progress}
            setProgress={setProgress}
            activeStage={selectedStage}
            onSelectStage={handleSelectStage}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onBackToTitle={handleBackToTitle}
            onOpenConceptModal={handleOpenConceptGuide}
            onOpenCurriculum={handleOpenCurriculum}
            onOpenSettings={handleOpenSettings}
            onOpenAiLab={handleOpenAiLab}
            onOpenQuiz={handleOpenQuiz}
            colorblindMode={appSettings.colorblindMode}
            ttsEnabled={appSettings.ttsEnabled}
            uiTheme={appSettings.uiTheme}
            uiLanguage={appSettings.uiLanguage}
            onToggleUiLanguage={handleToggleUiLanguage}
            onDailyChallengeCompleted={refreshDailyRecord}
            onOpenGuide={handleOpenGuide}
            onOpenGoogleSync={handleOpenGoogleLogin}
            onOpenLeaderboard={handleOpenLeaderboard}
            onOpenSkinSelector={handleOpenSkinSelector}
            onOpenCertificate={handleOpenCertificate}
            onOpenChallenge={handleOpenImportChallenge}
            onOpenCreateChallenge={handleOpenCreateChallenge}
            activePeerChallenge={activePeerChallenge}
            onClearPeerChallenge={() => setActivePeerChallenge(null)}
            externalModalOpen={externalModalOpen}
            launchMode={launchMode}
            launchNonce={launchNonce}
            launchTargetLevelId={launchTargetLevelId}
            walkthroughReplayNonce={walkthroughReplayNonce}
          />
        </Suspense>
      )}

      <OfflineIndicator />

      <Suspense fallback={<ModalFallback />}>
        {showConceptModal && (
          <ConceptModal
            activeConceptZoneId={activeConceptTopic}
            onClose={() => setShowConceptModal(false)}
          />
        )}

        {showCurriculumModal && (
          <CurriculumModal
            progress={progress}
            initialStage={selectedStage}
            onStartLevelId={handleStartLevelById}
            onUpdateProgress={handleUpdateProgress}
            onOpenQuiz={handleOpenQuiz}
            onOpenLiveQuiz={handleOpenLiveQuiz}
            onOpenAiLab={handleOpenAiLab}
            onClose={() => setShowCurriculumModal(false)}
          />
        )}

        {showAiLabModal && (
          <AiLabModal
            ttsEnabled={appSettings.ttsEnabled}
            onClose={() => setShowAiLabModal(false)}
          />
        )}

        {showConceptQuizModal && (
          <ConceptQuizModal
            initialQuizId={activeQuizId}
            progress={progress}
            ttsEnabled={appSettings.ttsEnabled}
            onSaveQuizScore={handleSaveQuizScore}
            onClose={() => setShowConceptQuizModal(false)}
          />
        )}

        {showLiveQuizModal && (
          <LiveQuizModal
            progress={progress}
            ttsEnabled={appSettings.ttsEnabled}
            onUpdateProgress={handleUpdateProgress}
            onClose={() => setShowLiveQuizModal(false)}
          />
        )}

        {showSettingsModal && (
          <SettingsModal
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onSettingsChanged={setAppSettings}
            onClose={() => setShowSettingsModal(false)}
          />
        )}

        {showGoogleSyncModal && (
          <GoogleCloudSyncModal
            progress={progress}
            onUpdateProgress={(newProgress) => {
              setProgress(newProgress);
              try {
                localStorage.setItem('kodibot_progress', JSON.stringify(newProgress));
              } catch {}
            }}
            onOpenLeaderboard={handleOpenLeaderboard}
            onClose={() => setShowGoogleSyncModal(false)}
          />
        )}

        {showLeaderboardModal && (
          <LeaderboardModal
            progress={progress}
            onUpdateProgress={(newProgress) => {
              setProgress(newProgress);
              try {
                localStorage.setItem('kodibot_progress', JSON.stringify(newProgress));
              } catch {}
            }}
            onClose={() => setShowLeaderboardModal(false)}
          />
        )}

        {showSkinSelectorModal && (
          <SkinSelectorModal
            currentSkin={progress.customSkin || 'CYAN'}
            totalStars={totalStars}
            spentStars={progress.spentStars || 0}
            unlockedShopItems={progress.unlockedShopItems || []}
            equippedItems={progress.equippedItems}
            uiLanguage={appSettings.uiLanguage}
            onSelectSkin={handleSelectSkin}
            onPurchaseShopItem={handlePurchaseShopItem}
            onToggleEquipShopItem={handleToggleEquipShopItem}
            onClose={() => setShowSkinSelectorModal(false)}
          />
        )}

        {showGuideModal && (
          <GuideModal
            onClose={() => setShowGuideModal(false)}
            onStartFirstMission={screen === 'TITLE' ? handleStartCodingMission : undefined}
            onReplayWalkthrough={() => {
              setShowGuideModal(false);
              if (screen !== 'PLAYING') {
                launchGame('DEFAULT');
              }
              setWalkthroughReplayNonce((n) => n + 1);
            }}
          />
        )}

        {showCertificateModal && (
          <CertificateModal
            progress={progress}
            onClose={() => setShowCertificateModal(false)}
          />
        )}

        {challengeModalConfig && (
          <ChallengeModal
            mode={challengeModalConfig.mode}
            progress={progress}
            level={challengeModalConfig.level}
            blocksUsed={challengeModalConfig.blocksUsed}
            starsEarned={challengeModalConfig.starsEarned}
            onAcceptChallenge={handleAcceptPeerChallenge}
            onClose={() => setChallengeModalConfig(null)}
          />
        )}
      </Suspense>
    </div>
  );
}
