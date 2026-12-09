import React, { useEffect, useMemo, useRef, useState } from 'react';
import { sounds } from '../utils/audio';
import { OdibotMascot, OdibotMood } from './OdibotMascot';
import { TitleCodingWallpaper } from './TitleCodingWallpaper';
import { PWAInstallButton } from './PWAInstallButton';
import { getTitleBackgroundTheme } from '../utils/titleThemes';
import { UiThemeMode } from '../utils/settings';
import { EducationStage, EquippedShopItems, RobotSkinId } from '../types/game';
import { ROBOT_SKINS } from '../data/skins';
import { EDUCATION_STAGES, EDUCATION_STAGE_META } from '../data/curriculumCpAtp';
import showcaseBayImg from '../assets/images/odibot_showcase_bay_1796482648232.jpg';

const SPACE_STATION_PANORAMA_BG =
  '/assets/aistudio/Panorama_Stasiun_Luar_Angkasa_Futuristis_7f1afdc9.png';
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
  loadLevelSelectModal,
  loadLiveQuizModal,
  loadSandboxEditor,
  loadSettingsModal,
  loadSkinSelectorModal,
  prefetchIdleChunks,
  safePrefetch,
} from '../utils/preload';
import { ModeIconBadge, OdibotModeIcon } from './OdibotIcons';
import {
  Award,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Menu,
  X,
  Star,
  ChevronRight,
  Swords,
  Flame,
  Gift,
} from 'lucide-react';

interface TitleScreenProps {
  onStartGame: () => void;
  onOpenLevelSelect: () => void;
  onOpenDebugMode: () => void;
  onOpenSandbox: () => void;
  onOpenConceptGuide: () => void;
  onOpenCurriculum?: () => void;
  onOpenDailyChallenge?: () => void;
  onOpenSettings?: () => void;
  onOpenAiLab?: () => void;
  onOpenQuiz?: () => void;
  onOpenLiveQuiz?: () => void;
  onOpenGuide?: () => void;
  onOpenGoogleLogin?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenSkinSelector?: () => void;
  onOpenCertificate?: () => void;
  onOpenChallenge?: () => void;
  userProfile?: {
    email: string;
    displayName: string;
    avatarUrl?: string;
    lastSynced?: string;
  };
  currentSkin?: RobotSkinId;
  equippedItems?: EquippedShopItems;
  isMuted: boolean;
  onToggleMute: () => void;
  completedCount: number;
  totalLevels: number;
  totalStars?: number;
  unlockedBadgesCount?: number;
  totalBadgesCount?: number;
  pilotLevel?: number;
  pilotRank?: string;
  pilotXp?: number;
  pilotXpPercent?: number;
  winStreak?: number;
  claimableQuestsCount?: number;
  dailyCompletedToday?: boolean;
  dailyStreak?: number;
  selectedStage?: EducationStage;
  onSelectStage?: (stage: EducationStage) => void;
  stageProgressMap?: Record<
    EducationStage,
    { completed: number; total: number; stars: number; maxStars: number; percent: number }
  >;
  uiLanguage?: 'id' | 'en';
  uiTheme?: UiThemeMode;
  onToggleUiTheme?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = React.memo(({
  onStartGame,
  onOpenLevelSelect,
  onOpenDebugMode,
  onOpenSandbox,
  onOpenConceptGuide,
  onOpenCurriculum,
  onOpenDailyChallenge,
  onOpenSettings,
  onOpenAiLab,
  onOpenQuiz,
  onOpenLiveQuiz,
  onOpenGuide,
  onOpenGoogleLogin,
  onOpenLeaderboard,
  onOpenSkinSelector,
  onOpenCertificate,
  onOpenChallenge,
  userProfile,
  currentSkin = 'CYAN',
  equippedItems,
  isMuted,
  onToggleMute,
  completedCount,
  totalLevels,
  totalStars = 0,
  unlockedBadgesCount = 0,
  totalBadgesCount = 20,
  pilotLevel = 1,
  pilotRank: pilotRankProp,
  pilotXp = 0,
  pilotXpPercent = 0,
  winStreak = 0,
  claimableQuestsCount = 0,
  dailyCompletedToday = false,
  dailyStreak = 0,
  selectedStage = 'SD',
  onSelectStage,
  stageProgressMap,
  uiLanguage = 'id',
  uiTheme = 'neon',
  onToggleUiTheme,
}) => {
  const isEn = uiLanguage === 'en';
  const isNeon = uiTheme === 'neon';
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [heroImgOk, setHeroImgOk] = useState(true);
  const [bayImgOk, setBayImgOk] = useState(true);
  const [hangarMood, setHangarMood] = useState<OdibotMood>('happy');
  const menuContainerRef = useRef<HTMLDivElement>(null);

  const cycleHangarMood = () => {
    const order: OdibotMood[] = ['happy', 'excited', 'celebrating', 'moving', 'thinking', 'idle'];
    const nextMood = order[(order.indexOf(hangarMood) + 1) % order.length];
    setHangarMood(nextMood);
    if (nextMood === 'happy' || nextMood === 'celebrating') sounds.playRobotCheer();
    else if (nextMood === 'excited') sounds.playAllStarsComplete();
    else if (nextMood === 'moving') sounds.playJump();
    else if (nextMood === 'thinking') sounds.playThink();
    else sounds.playRobotGreet();
  };

  useEffect(() => {
    prefetchIdleChunks();
  }, []);

  useEffect(() => {
    if (!showHeaderMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setShowHeaderMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHeaderMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [showHeaderMenu]);

  const bgTheme = useMemo(
    () =>
      getTitleBackgroundTheme({
        completedCount,
        totalStars,
        unlockedBadgesCount,
      }),
    [completedCount, totalStars, unlockedBadgesCount]
  );

  const activeSkinInfo = useMemo(
    () => ROBOT_SKINS.find((s) => s.id === currentSkin) || ROBOT_SKINS[0],
    [currentSkin]
  );

  const activeStageMeta = EDUCATION_STAGE_META[selectedStage];
  const activeStageStats = stageProgressMap?.[selectedStage];
  const stageCompleted = activeStageStats?.completed ?? completedCount;
  const stageTotal = activeStageStats?.total ?? totalLevels;
  const stagePct =
    activeStageStats?.percent ??
    Math.min(100, Math.round((completedCount / Math.max(1, totalLevels)) * 100));

  const completionPct = useMemo(
    () => Math.min(100, Math.round((completedCount / Math.max(1, totalLevels)) * 100)),
    [completedCount, totalLevels]
  );

  const pilotRank = useMemo(() => {
    if (pilotRankProp) return pilotRankProp;
    if (completionPct >= 90) return isEn ? 'Grandmaster Architect' : 'Grandmaster KA';
    if (completionPct >= 60) return isEn ? 'Senior Systems Pilot' : 'Arsitek Kode';
    if (completionPct >= 25) return isEn ? 'Circuit Navigator' : 'Pilot Sirkuit';
    return isEn ? 'Logic Cadet' : 'Kadet Logika';
  }, [pilotRankProp, completionPct, isEn]);

  const hasStageProgress = stageCompleted > 0 && stageCompleted < stageTotal;
  const primaryStartLabel = isEn
    ? hasStageProgress
      ? `Continue ${selectedStage} (${stageCompleted}/${stageTotal})`
      : `Start ${selectedStage} (${activeStageMeta.faseLabel})`
    : hasStageProgress
    ? `Lanjut Misi ${selectedStage} (${stageCompleted}/${stageTotal})`
    : `Mulai Misi ${selectedStage} (${activeStageMeta.faseLabel})`;

  return (
    <div
      className="relative w-full h-[100dvh] text-slate-100 flex flex-col justify-between overflow-y-auto overflow-x-hidden lg:overflow-hidden select-none transition-colors duration-700"
      style={{ backgroundColor: isNeon ? '#03050C' : bgTheme.baseBg }}
    >
      {/* Futuristic Space Station Panorama Main Backdrop */}
      {heroImgOk && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <img
            src={SPACE_STATION_PANORAMA_BG}
            alt="Panorama Stasiun Luar Angkasa Futuristis"
            aria-hidden="true"
            onError={() => setHeroImgOk(false)}
            className={`w-full h-full object-cover object-center transition-opacity duration-700 ${
              isNeon ? 'opacity-85 saturate-110' : 'opacity-75 saturate-100'
            }`}
          />
          <div
            className="absolute inset-0"
            style={{
              background: isNeon
                ? 'linear-gradient(180deg, rgba(3,6,18,0.62) 0%, rgba(3,6,18,0.22) 42%, rgba(3,6,18,0.68) 100%)'
                : 'linear-gradient(180deg, rgba(2,6,23,0.68) 0%, rgba(2,6,23,0.32) 44%, rgba(2,6,23,0.74) 100%)',
            }}
          />
        </div>
      )}

      {/* Dynamic progression ambient cosmic glows */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-700"
        style={{
          backgroundImage: isNeon
            ? `radial-gradient(ellipse 84% 55% at 50% -10%, rgba(34, 211, 238, 0.22), transparent), radial-gradient(ellipse 52% 48% at 12% 30%, rgba(192, 132, 252, 0.14), transparent)`
            : `radial-gradient(ellipse 80% 60% at 50% -10%, ${bgTheme.topGlowColor}, transparent)`,
        }}
      />

      {isNeon && (
        <div className="absolute inset-x-0 bottom-0 h-[44%] odibot-neon-horizon-wrap pointer-events-none opacity-25">
          <div className="odibot-neon-horizon" />
          <div className="absolute inset-x-0 top-0 h-[2px] odibot-neon-horizon-line opacity-45" />
        </div>
      )}

      {/* Subtle Animated Coding Rain Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-25">
        <TitleCodingWallpaper theme={bgTheme} uiTheme={uiTheme} />
      </div>

      {/* Balanced Contrast Readability Scrim (focused behind left hero copy) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: isNeon
            ? 'radial-gradient(ellipse 68% 58% at 28% 42%, rgba(3, 6, 18, 0.56) 0%, rgba(3, 6, 18, 0.22) 65%, transparent 100%)'
            : 'radial-gradient(ellipse 68% 58% at 28% 42%, rgba(2, 6, 23, 0.58) 0%, rgba(2, 6, 23, 0.24) 65%, transparent 100%)',
        }}
      />

      {/* Streamlined Top Studio Bar */}
      <header
        className={`relative z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 sm:py-3 border-b shrink-0 transition-colors ${
          isNeon
            ? 'border-cyan-400/25 bg-[#040712]/82 backdrop-blur-md shadow-[0_4px_24px_rgba(6,182,212,0.08)]'
            : 'border-slate-800/80 bg-slate-950/75 backdrop-blur-md'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-no-click-sound="true"
            onClick={() => sounds.playRobotGreet()}
            title="Klik untuk mendengar suara robot Odibot!"
            className="shrink-0 rounded-2xl active:scale-95 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70"
          >
            <OdibotMascot size="sm" skinId={currentSkin} equippedItems={equippedItems} />
          </button>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-extrabold tracking-tight text-white font-display truncate">
              Odibot Adventure
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              Dasar Koding &amp; KA <span aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums text-cyan-400">
                {completedCount}/{totalLevels}
              </span>{' '}
              Misi <span className="hidden md:inline" aria-hidden="true">·</span>{' '}
              <span className="hidden md:inline text-slate-300">Sektor {bgTheme.name}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="hidden sm:block">
            <PWAInstallButton compact />
          </div>

          {onOpenGoogleLogin && (
            <button
              onClick={() => {
                sounds.playClick();
                onOpenGoogleLogin();
              }}
              onMouseEnter={() => safePrefetch(loadGoogleCloudSyncModal)}
              onTouchStart={() => safePrefetch(loadGoogleCloudSyncModal)}
              className={`game-btn-secondary flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                userProfile
                  ? 'bg-slate-900/90 border-emerald-500/50 text-emerald-300 hover:border-emerald-400'
                  : 'bg-slate-900/95 hover:bg-slate-800 text-amber-200 border-amber-500/45'
              }`}
              title="Profil Siswa, Lencana Prestasi & Sinkronisasi Google"
            >
              {userProfile ? (
                <>
                  <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 text-[10px] font-bold">
                    {userProfile.displayName ? userProfile.displayName.charAt(0) : 'G'}
                  </div>
                  <span className="max-w-[90px] truncate hidden lg:inline">{userProfile.displayName}</span>
                  <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                    {unlockedBadgesCount}/{totalBadgesCount}
                  </span>
                  {claimableQuestsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 tabular-nums">
                      <Gift className="w-3.5 h-3.5 text-emerald-300" />
                      +{claimableQuestsCount}
                    </span>
                  )}
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 hidden sm:inline" />
                </>
              ) : (
                <>
                  <OdibotModeIcon name="MEDAL" className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="hidden md:inline">{isEn ? 'Profile' : 'Profil'}</span>
                  <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                    {unlockedBadgesCount}/{totalBadgesCount}
                  </span>
                  {claimableQuestsCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 tabular-nums">
                      <Gift className="w-3.5 h-3.5 text-emerald-300" />
                      +{claimableQuestsCount}
                    </span>
                  )}
                </>
              )}
            </button>
          )}

          {onOpenLeaderboard && (
            <button
              onClick={() => {
                sounds.playClick();
                onOpenLeaderboard();
              }}
              onMouseEnter={() => safePrefetch(loadLeaderboardModal)}
              onTouchStart={() => safePrefetch(loadLeaderboardModal)}
              className="game-btn-secondary flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-1.5 bg-slate-900/95 hover:bg-slate-800 border border-amber-500/45 rounded-xl text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0"
              title="Papan Peringkat Odibot"
            >
              <OdibotModeIcon name="TROPHY" className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="hidden lg:inline">{isEn ? 'Ranking' : 'Peringkat'}</span>
            </button>
          )}

          {onToggleUiTheme && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onToggleUiTheme();
              }}
              className={`game-btn-secondary min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                isNeon
                  ? 'bg-[#071126] hover:bg-[#0B1936] border-cyan-400/65 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.22)]'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
              }`}
              title={isNeon ? 'Aktif: Tema Neon Modern (Klik untuk Space Klasik)' : 'Aktif: Space Klasik (Klik untuk Neon Modern)'}
            >
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isNeon ? 'text-cyan-300' : 'text-slate-400'}`} />
              <span className="hidden md:inline">{isNeon ? 'Neon' : 'Klasik'}</span>
            </button>
          )}

          <button
            onClick={() => {
              sounds.playClick();
              onToggleMute();
            }}
            className={`game-btn-secondary min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border text-slate-300 hover:text-white transition-colors shrink-0 ${
              isNeon
                ? 'bg-[#071022] hover:bg-[#0D1A36] border-cyan-400/35'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800'
            }`}
            title={isMuted ? 'Nyalakan Suara' : 'Matikan Suara'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
          </button>

          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowHeaderMenu((prev) => !prev);
              }}
              aria-expanded={showHeaderMenu}
              className={`game-btn-secondary min-h-[40px] px-2.5 sm:px-3 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                showHeaderMenu
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : isNeon
                  ? 'bg-[#071022] hover:bg-[#0D1A36] border-cyan-400/40 text-cyan-100'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
              }`}
              title="Panduan, Kostum, Pengaturan & Mode Guru"
            >
              {showHeaderMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span className="hidden sm:inline">{isEn ? 'Menu' : 'Menu'}</span>
            </button>

            {showHeaderMenu && (
              <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-slate-900/95 border border-slate-700 shadow-2xl p-1.5 space-y-1 z-50 backdrop-blur-md">
                {onOpenGuide && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowHeaderMenu(false);
                      onOpenGuide();
                    }}
                    onMouseEnter={() => safePrefetch(loadGuideModal)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-200 transition-colors text-left group"
                  >
                    <ModeIconBadge tone="cyan" isNeon={isNeon} size="sm">
                      <OdibotModeIcon name="GUIDE" className="w-4 h-4" />
                    </ModeIconBadge>
                    <span>{isEn ? 'Guide & Feature PDF' : 'Panduan & Unduh PDF Fitur'}</span>
                  </button>
                )}

                {onOpenSkinSelector && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowHeaderMenu(false);
                      onOpenSkinSelector();
                    }}
                    onMouseEnter={() => safePrefetch(loadSkinSelectorModal)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-purple-200 transition-colors text-left group"
                  >
                    <ModeIconBadge tone="pink" isNeon={isNeon} size="sm">
                      <OdibotModeIcon name="PALETTE" className="w-4 h-4" />
                    </ModeIconBadge>
                    <span>{isEn ? 'Odibot Costumes' : 'Bengkel Kostum Odibot'}</span>
                  </button>
                )}

                {onOpenCertificate && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowHeaderMenu(false);
                      onOpenCertificate();
                    }}
                    onMouseEnter={() => safePrefetch(loadCertificateModal)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-amber-200 transition-colors text-left group"
                  >
                    <ModeIconBadge tone="amber" isNeon={isNeon} size="sm">
                      <Award className="w-4 h-4" />
                    </ModeIconBadge>
                    <span>{isEn ? 'Certificate & Report' : 'Sertifikat & Rapor Belajar'}</span>
                  </button>
                )}

                {onOpenChallenge && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowHeaderMenu(false);
                      onOpenChallenge();
                    }}
                    onMouseEnter={() => safePrefetch(loadChallengeModal)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-cyan-200 transition-colors text-left group"
                  >
                    <ModeIconBadge tone="cyan" isNeon={isNeon} size="sm">
                      <Swords className="w-4 h-4" />
                    </ModeIconBadge>
                    <span>{isEn ? 'Friend Code Duel' : 'Duel Kode Teman'}</span>
                  </button>
                )}

                {onOpenSettings && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowHeaderMenu(false);
                      onOpenSettings();
                    }}
                    onMouseEnter={() => safePrefetch(loadSettingsModal)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-slate-200 transition-colors text-left group"
                  >
                    <ModeIconBadge tone="blue" isNeon={isNeon} size="sm">
                      <OdibotModeIcon name="SETTINGS" className="w-4 h-4" />
                    </ModeIconBadge>
                    <span>{isEn ? 'Audio & Accessibility' : 'Pengaturan & Aksesibilitas'}</span>
                  </button>
                )}

                {onOpenCurriculum && (
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setShowHeaderMenu(false);
                      onOpenCurriculum();
                    }}
                    onMouseEnter={() => safePrefetch(loadCurriculumModal)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 min-h-[42px] rounded-xl text-xs font-semibold hover:bg-slate-800 text-emerald-300 transition-colors text-left border-t border-slate-800 pt-2.5 group"
                  >
                    <ModeIconBadge tone="emerald" isNeon={isNeon} size="sm">
                      <OdibotModeIcon name="CURRICULUM" className="w-4 h-4" />
                    </ModeIconBadge>
                    <span>{isEn ? 'Curriculum & Teacher Mode' : 'CP & ATP + Mode Guru'}</span>
                  </button>
                )}

                <div className="sm:hidden pt-1 border-t border-slate-800 px-1">
                  <PWAInstallButton compact />
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Studio Hero & Interactive Mode Deck */}
      <main className="relative z-10 flex-1 flex flex-col justify-start lg:justify-center w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 gap-4 lg:gap-5 shrink-0 lg:shrink lg:min-h-0">
        {/* 2-Column Balanced Studio Hero Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-7 items-stretch">
          {/* Left Hero Column: Title Lockup, Campaign Save Slot & Primary CTAs */}
          <div className="lg:col-span-7 flex flex-col justify-center text-center lg:text-left space-y-3.5">
            <div className="space-y-2">
              <div className="text-xs font-medium text-cyan-300/90 tracking-wide flex items-center justify-center lg:justify-start gap-2">
                <span>{isEn ? 'Interactive Coding & AI Academy' : 'Akademi Koding & Kecerdasan Artifisial'}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-emerald-300 font-semibold">{totalLevels} Misi Bertingkat</span>
              </div>

              <h1 className="font-display font-black tracking-tight leading-[1.06] text-balance text-3xl sm:text-5xl xl:text-[3.35rem]">
                <span
                  className={`bg-clip-text text-transparent ${
                    isNeon
                      ? 'bg-gradient-to-r from-cyan-300 via-emerald-300 to-fuchsia-400 drop-shadow-[0_0_24px_rgba(34,211,238,0.42)]'
                      : 'bg-gradient-to-r from-cyan-300 via-sky-300 to-amber-300'
                  }`}
                >
                  ODIBOT ADVENTURE
                </span>
              </h1>

              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                {isEn ? (
                  <>
                    Curriculum-aligned missions across{' '}
                    <span className="text-emerald-300 font-semibold">SD (Phase C Gr 5–6)</span>,{' '}
                    <span className="text-cyan-300 font-semibold">SMP (Phase D)</span>, and{' '}
                    <span className="text-purple-300 font-semibold">SMA (Phase E–F)</span>.
                  </>
                ) : (
                  <>
                    Misi terpisah per jenjang CP &amp; ATP:{' '}
                    <span className="text-emerald-300 font-semibold">SD (Fase C Kls 5–6)</span>,{' '}
                    <span className="text-cyan-300 font-semibold">SMP (Fase D)</span>, &amp;{' '}
                    <span className="text-purple-300 font-semibold">SMA (Fase E–F)</span>.
                  </>
                )}
              </p>
            </div>

            {/* 3-Stage Curriculum Switcher: SD (Fase C) · SMP (Fase D) · SMA (Fase E–F) */}
            {onSelectStage && (
              <div className="grid grid-cols-3 gap-2">
                {EDUCATION_STAGES.map((stage) => {
                  const sMeta = EDUCATION_STAGE_META[stage];
                  const sStats = stageProgressMap?.[stage];
                  const isActive = selectedStage === stage;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onSelectStage(stage);
                      }}
                      style={
                        isActive
                          ? {
                              borderColor: `${sMeta.accentHex}cc`,
                              boxShadow: `0 6px 20px -10px ${sMeta.accentHex}88`,
                            }
                          : undefined
                      }
                      className={`relative rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer overflow-hidden ${
                        isActive
                          ? 'bg-slate-900/95 text-white'
                          : 'bg-slate-950/70 border-slate-800/90 text-slate-400 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 top-0 h-[2.5px] ${
                          isActive ? 'opacity-100' : 'opacity-35'
                        }`}
                        style={{ backgroundColor: sMeta.accentHex }}
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
                          Anak {sMeta.shortLabel}
                        </span>
                        {sStats && (
                          <span className="font-mono text-[10px] font-bold text-slate-300 tabular-nums shrink-0">
                            {sStats.completed}/{sStats.total}
                          </span>
                        )}
                      </div>
                      <div
                        className="text-[10px] font-semibold truncate mt-0.5"
                        style={{ color: sMeta.accentHex }}
                      >
                        {sMeta.faseLabel} · {stage === 'SD' ? 'Kls 5–6' : stage === 'SMP' ? 'Kls 7–9' : 'Kls 10–12'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Campaign Save-Slot Telemetry Strip */}
            <div
              className={`game-card-interactive rounded-2xl border p-3 sm:p-3.5 backdrop-blur-md transition-colors ${
                isNeon
                  ? 'game-panel-neon border-cyan-500/40'
                  : 'game-panel border-slate-800/95'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                <div className="flex items-center gap-2 sm:gap-3 tabular-nums flex-wrap">
                  <span className="font-display font-bold text-cyan-300 tracking-tight">
                    Lv.{pilotLevel} · {pilotRank}
                  </span>
                  <span className="text-slate-700" aria-hidden="true">·</span>
                  <div>
                    <span className="text-slate-400">{activeStageMeta.shortLabel}: </span>
                    <span className="font-mono font-bold text-white">
                      {stageCompleted}/{stageTotal}
                    </span>
                  </div>
                  <span className="text-slate-700" aria-hidden="true">·</span>
                  <div className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <span className="font-mono font-bold text-amber-300">{totalStars}</span>
                  </div>
                  {winStreak >= 2 && (
                    <>
                      <span className="text-slate-700" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-orange-300">
                        <Flame className="w-3.5 h-3.5 text-orange-400" />
                        {winStreak}×
                      </span>
                    </>
                  )}
                </div>
                <span className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
                  {stagePct}%
                </span>
              </div>
              <div className="relative h-2.5 w-full rounded-full bg-slate-950/95 border border-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    isNeon
                      ? 'bg-gradient-to-r from-cyan-400 via-emerald-400 to-teal-300 shadow-[0_0_14px_rgba(34,211,238,0.68)]'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-500'
                  }`}
                  style={{ width: `${Math.max(4, stagePct)}%` }}
                />
                {/* Subtle campaign milestone tick notches */}
                <div className="absolute inset-0 flex justify-evenly pointer-events-none" aria-hidden="true">
                  <span className="w-px h-full bg-slate-950/60" />
                  <span className="w-px h-full bg-slate-950/60" />
                  <span className="w-px h-full bg-slate-950/60" />
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] tabular-nums">
                <span className="font-mono text-slate-400">
                  {pilotXp} XP ({pilotXpPercent}% → Lv.{pilotLevel + 1})
                </span>
                {onOpenGoogleLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onOpenGoogleLogin();
                    }}
                    className={`font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      claimableQuestsCount > 0
                        ? 'text-emerald-300 hover:text-emerald-200'
                        : 'text-cyan-300/90 hover:text-cyan-200'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {claimableQuestsCount > 0
                        ? isEn
                          ? `${claimableQuestsCount} Daily Quest Reward Ready!`
                          : `${claimableQuestsCount} Target Harian Siap Klaim!`
                        : isEn
                        ? 'Daily Quests & Badges'
                        : 'Target Harian & Lencana'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Primary 3-Action Path */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 justify-center lg:justify-start">
              <button
                onClick={() => {
                  sounds.playClick();
                  onStartGame();
                }}
                onMouseEnter={() => safePrefetch(loadGameSession)}
                onTouchStart={() => safePrefetch(loadGameSession)}
                className={`game-btn-primary overflow-hidden w-full sm:w-auto min-h-[48px] px-7 py-3 text-slate-950 font-extrabold font-display text-sm sm:text-base rounded-xl hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isNeon
                    ? 'bg-gradient-to-r from-cyan-300 via-emerald-300 to-cyan-400 hover:from-cyan-200 hover:to-emerald-200'
                    : 'bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-tactical-sheen"
                />
                <Play className="w-5 h-5 fill-current shrink-0 relative z-10" />
                <span className="relative z-10">{primaryStartLabel}</span>
              </button>

              <button
                onClick={() => {
                  sounds.playClick();
                  onOpenLevelSelect();
                }}
                onMouseEnter={() => {
                  safePrefetch(loadGameSession);
                  safePrefetch(loadLevelSelectModal);
                }}
                onTouchStart={() => {
                  safePrefetch(loadGameSession);
                  safePrefetch(loadLevelSelectModal);
                }}
                className={`game-btn-secondary w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 border cursor-pointer ${
                  isNeon
                    ? 'bg-[#071024]/95 hover:bg-[#0D1A38] text-cyan-100 border-cyan-400/55 hover:border-cyan-300'
                    : 'bg-slate-900/95 hover:bg-slate-800 text-slate-100 border-slate-700'
                }`}
              >
                <OdibotModeIcon name="MISSIONS" className="w-4 h-4 text-cyan-300 shrink-0" />
                <span>
                  {isEn
                    ? `${selectedStage} Missions (${stageTotal})`
                    : `Pilih Misi ${selectedStage} (${stageTotal})`}
                </span>
              </button>

              {onOpenDailyChallenge && (
                <button
                  onClick={() => {
                    sounds.playClick();
                    onOpenDailyChallenge();
                  }}
                  onMouseEnter={() => safePrefetch(loadGameSession)}
                  onTouchStart={() => safePrefetch(loadGameSession)}
                  className={`game-btn-secondary w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm hover:-translate-y-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 border cursor-pointer ${
                    dailyCompletedToday
                      ? 'bg-[#061C16]/95 hover:bg-[#092920] text-emerald-200 border-emerald-400/60'
                      : 'bg-[#1A1105]/95 hover:bg-[#271907] text-amber-200 border-amber-400/60'
                  }`}
                  title="Tantangan harian acak yang selalu bisa diselesaikan"
                >
                  {dailyStreak > 0 ? (
                    <OdibotModeIcon name="DAILY" className="w-4 h-4 text-amber-300 shrink-0" />
                  ) : (
                    <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span>
                    {isEn ? 'Daily Challenge' : 'Tantangan Harian'}
                    {dailyCompletedToday ? ' ✓' : ''}
                    {dailyStreak > 0 ? ` (${dailyStreak}h)` : ''}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Right Hero Column: Interactive Hangar Pedestal Stage */}
          <div className="lg:col-span-5 flex">
            <div
              onClick={onOpenSkinSelector}
              onMouseEnter={() => safePrefetch(loadSkinSelectorModal)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenSkinSelector?.();
                }
              }}
              title="Klik untuk membuka Bengkel Kostum Odibot"
              style={{
                boxShadow: isNeon
                  ? `inset 0 1px 0 rgba(255,255,255,0.14), 0 18px 46px -14px ${activeSkinInfo.glowColor}`
                  : undefined,
              }}
              className={`game-stage-frame game-card-interactive relative w-full rounded-2xl border overflow-hidden flex flex-col justify-between min-h-[210px] sm:min-h-[250px] lg:min-h-[268px] p-3.5 sm:p-4 cursor-pointer group transition-all duration-300 ${
                isNeon
                  ? 'border-cyan-400/50 bg-[#040916] hover:border-cyan-300/85'
                  : 'border-slate-700/85 bg-slate-950 shadow-2xl hover:border-cyan-500/60'
              }`}
            >
              {/* Hangar Pedestal Key Art Backdrop */}
              {bayImgOk ? (
                <img
                  src={showcaseBayImg}
                  alt="Panggung Hanggar Odibot"
                  referrerPolicy="no-referrer"
                  onError={() => setBayImgOk(false)}
                  className="absolute inset-0 w-full h-full object-cover object-bottom opacity-80 group-hover:scale-[1.03] transition-transform duration-500"
                />
              ) : (
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 68%, rgba(34,211,238,0.22), rgba(16,185,129,0.08) 45%, rgba(4,9,22,0.96) 80%)',
                  }}
                />
              )}

              {/* Skin-Matched Rim Illumination */}
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none opacity-85"
                style={{
                  background: `radial-gradient(circle at 50% 42%, rgba(2, 132, 199, 0.28) 0%, ${activeSkinInfo.glowColor}30 42%, transparent 74%)`,
                }}
              />

              {/* Contrast Scrim for Crisp Foreground Telemetry */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(4,12,32,0.82) 0%, rgba(7,25,62,0.14) 44%, rgba(3,8,24,0.92) 100%)',
                }}
              />

              {/* Top Hangar Info Bar */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="text-left min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-cyan-300/90 truncate">
                    {isEn ? 'Active Hangar Unit' : 'Unit Hanggar Aktif'}
                  </div>
                  <div className="text-sm sm:text-base font-extrabold text-white font-display truncate">
                    {activeSkinInfo.name}
                  </div>
                </div>
                <button
                  type="button"
                  data-no-click-sound="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    cycleHangarMood();
                  }}
                  title={isEn ? 'Tap to cycle Odibot expression & voice!' : 'Klik untuk ubah ekspresi & suara Odibot!'}
                  className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center active:scale-90 transition-all border backdrop-blur-sm ${
                    isNeon
                      ? 'bg-[#071329]/90 border-cyan-400/65 text-cyan-200 hover:border-emerald-300 shadow-[0_0_14px_rgba(34,211,238,0.34)]'
                      : 'bg-slate-900/90 border-slate-700 text-cyan-300 hover:border-cyan-400'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Center Mascot Standing Above Pedestal Ring */}
              <div className="relative z-10 flex-1 flex items-center justify-center py-2">
                <div
                  className="absolute w-40 h-12 bottom-3 rounded-full pointer-events-none animate-showcase-ring"
                  style={{
                    background: `radial-gradient(ellipse at center, ${activeSkinInfo.glowColor} 0%, transparent 72%)`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute w-32 h-5 bottom-4 rounded-full border border-cyan-300/45 pointer-events-none opacity-75"
                />
                <OdibotMascot
                  size="hero"
                  skinId={currentSkin}
                  equippedItems={equippedItems}
                  mood={hangarMood}
                  className="group-hover:scale-105 transition-transform duration-300 relative z-10 drop-shadow-[0_16px_22px_rgba(0,0,0,0.72)]"
                  showBadge
                />
              </div>

              {/* Bottom Costume Trigger Strip */}
              <div className="relative z-10 flex items-center justify-between gap-2 pt-2.5 border-t border-white/15 text-xs">
                <span className="text-slate-300 truncate font-medium">
                  {activeSkinInfo.theme}
                </span>
                {onOpenSkinSelector && (
                  <span className="inline-flex items-center gap-1 font-bold text-cyan-300 group-hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0">
                    <span>{isEn ? 'Customize' : 'Ganti Kostum'}</span>
                    <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Studio 3x2 Mode & Learning Deck */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3 w-full">
          <button
            onClick={() => {
              sounds.playClick();
              onOpenConceptGuide();
            }}
            onMouseEnter={() => safePrefetch(loadConceptModal)}
            onTouchStart={() => safePrefetch(loadConceptModal)}
            className={`game-card-interactive flex items-center gap-3 p-3 min-h-[64px] rounded-xl text-left hover:-translate-y-0.5 active:translate-y-0 transition-all group border cursor-pointer ${
              isNeon
                ? 'game-panel-neon border-cyan-400/45 hover:border-cyan-300'
                : 'game-panel border-slate-800 hover:border-cyan-500/55'
            }`}
          >
            <ModeIconBadge tone="cyan" isNeon={isNeon}>
              <OdibotModeIcon name="CONCEPT" className="w-5 h-5" />
            </ModeIconBadge>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-cyan-300 transition-colors truncate font-display">
                {isEn ? 'Coding Concepts' : 'Materi Konsep Koding'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Variabel, Loop, List, &amp; Fungsi
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-300 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              onOpenDebugMode();
            }}
            onMouseEnter={() => safePrefetch(loadGameSession)}
            onTouchStart={() => safePrefetch(loadGameSession)}
            className={`game-card-interactive flex items-center gap-3 p-3 min-h-[64px] rounded-xl text-left hover:-translate-y-0.5 active:translate-y-0 transition-all group border cursor-pointer ${
              isNeon
                ? 'game-panel-neon border-rose-400/45 hover:border-rose-300'
                : 'game-panel border-slate-800 hover:border-rose-500/55'
            }`}
          >
            <ModeIconBadge tone="rose" isNeon={isNeon}>
              <OdibotModeIcon name="DEBUG" className="w-5 h-5" />
            </ModeIconBadge>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-rose-300 transition-colors truncate font-display">
                {isEn ? 'Bug Detective (21 Lv)' : 'Detektif Bug (21 Level)'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {isEn ? 'Fix broken code lines' : 'Perbaiki baris kode yang rusak'}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-rose-300 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>

          {onOpenQuiz && (
            <button
              onClick={() => {
                sounds.playClick();
                onOpenQuiz();
              }}
              onMouseEnter={() => safePrefetch(loadConceptQuizModal)}
              onTouchStart={() => safePrefetch(loadConceptQuizModal)}
              className={`game-card-interactive flex items-center gap-3 p-3 min-h-[64px] rounded-xl text-left hover:-translate-y-0.5 active:translate-y-0 transition-all group border cursor-pointer ${
                isNeon
                  ? 'game-panel-neon border-teal-400/45 hover:border-teal-300'
                  : 'game-panel border-slate-800 hover:border-teal-500/55'
              }`}
            >
              <ModeIconBadge tone="teal" isNeon={isNeon}>
                <OdibotModeIcon name="QUIZ" className="w-5 h-5" />
              </ModeIconBadge>
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-teal-300 transition-colors truncate font-display">
                  {isEn ? 'Concept Quiz' : 'Kuis Konsep'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {isEn ? 'Test knowledge per sector' : 'Latihan soal tiap sektor'}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-teal-300 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          )}

          {onOpenLiveQuiz && (
            <button
              onClick={() => {
                sounds.playClick();
                onOpenLiveQuiz();
              }}
              onMouseEnter={() => safePrefetch(loadLiveQuizModal)}
              onTouchStart={() => safePrefetch(loadLiveQuizModal)}
              className={`game-card-interactive flex items-center gap-3 p-3 min-h-[64px] rounded-xl text-left hover:-translate-y-0.5 active:translate-y-0 transition-all group border cursor-pointer ${
                isNeon
                  ? 'game-panel-neon border-pink-400/45 hover:border-pink-300'
                  : 'game-panel border-slate-800 hover:border-pink-500/55'
              }`}
            >
              <ModeIconBadge tone="pink" isNeon={isNeon}>
                <OdibotModeIcon name="LIVE_QUIZ" className="w-5 h-5" />
              </ModeIconBadge>
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-pink-300 transition-colors truncate font-display">
                  {isEn ? 'Live Quiz Arena' : 'Arena Kuis Live'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {isEn ? 'Real-time classroom quiz PIN' : 'Gabung kuis serentak pakai PIN'}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-pink-300 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          )}

          {onOpenAiLab && (
            <button
              onClick={() => {
                sounds.playClick();
                onOpenAiLab();
              }}
              onMouseEnter={() => safePrefetch(loadAiLabModal)}
              onTouchStart={() => safePrefetch(loadAiLabModal)}
              className={`game-card-interactive flex items-center gap-3 p-3 min-h-[64px] rounded-xl text-left hover:-translate-y-0.5 active:translate-y-0 transition-all group border cursor-pointer ${
                isNeon
                  ? 'game-panel-neon border-fuchsia-400/45 hover:border-fuchsia-300'
                  : 'game-panel border-slate-800 hover:border-fuchsia-500/55'
              }`}
            >
              <ModeIconBadge tone="fuchsia" isNeon={isNeon}>
                <OdibotModeIcon name="AI_LAB" className="w-5 h-5" />
              </ModeIconBadge>
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-fuchsia-300 transition-colors truncate font-display">
                  {isEn ? 'AI Mini-Lab' : 'Lab Mini KA'}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {isEn ? 'BFS vs A* & Decision Tree' : 'Pathfinder BFS vs A* & Pohon KA'}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-fuchsia-300 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          )}

          <button
            onClick={() => {
              sounds.playClick();
              onOpenSandbox();
            }}
            onMouseEnter={() => {
              safePrefetch(loadGameSession);
              safePrefetch(loadSandboxEditor);
            }}
            onTouchStart={() => {
              safePrefetch(loadGameSession);
              safePrefetch(loadSandboxEditor);
            }}
            className={`game-card-interactive flex items-center gap-3 p-3 min-h-[64px] rounded-xl text-left hover:-translate-y-0.5 active:translate-y-0 transition-all group border cursor-pointer ${
              isNeon
                ? 'game-panel-neon border-amber-400/45 hover:border-amber-300'
                : 'game-panel border-slate-800 hover:border-amber-500/55'
            }`}
          >
            <ModeIconBadge tone="amber" isNeon={isNeon}>
              <OdibotModeIcon name="SANDBOX" className="w-5 h-5" />
            </ModeIconBadge>
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-[13px] font-bold text-white group-hover:text-amber-300 transition-colors truncate font-display">
                {isEn ? 'Sandbox Studio' : 'Studio Sandbox'}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {isEn ? 'Design & share custom maps' : 'Rancang & bagikan peta sendiri'}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-amber-300 group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>
        </div>
      </main>

      {/* Clean Studio Footer */}
      <footer
        className={`relative z-10 px-4 sm:px-6 py-2.5 border-t flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-1.5 shrink-0 pb-[max(0.65rem,env(safe-area-inset-bottom))] transition-colors ${
          isNeon
            ? 'border-cyan-500/20 bg-[#040712]/88 backdrop-blur-md'
            : 'border-slate-900 bg-slate-950/90'
        }`}
      >
        <div className="flex items-center gap-2 text-center sm:text-left">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 hidden sm:inline" />
          <span className="text-[11px] sm:text-xs">Dasar Pelajaran Koding dan Kecerdasan Artifisial (KA)</span>
        </div>

        <div className="flex items-center gap-3 text-[11px] flex-wrap justify-center">
          {onOpenCurriculum && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenCurriculum();
              }}
              onMouseEnter={() => safePrefetch(loadCurriculumModal)}
              className="inline-flex items-center gap-1.5 text-emerald-300 hover:text-emerald-200 font-semibold transition-colors"
            >
              <OdibotModeIcon name="CURRICULUM" className="w-4 h-4 text-emerald-400" />
              <span>{isEn ? 'Curriculum & Teacher Mode' : 'Mode Guru · CP & ATP'}</span>
            </button>
          )}
          <span className="hidden md:inline text-slate-700">|</span>
          <span className="text-slate-300 font-medium">
            Pengembang: <span className="text-cyan-400 font-semibold">Wahyu Dwi Aji, S.Pd., M.Pd.</span>
          </span>
        </div>
      </footer>
    </div>
  );
});
