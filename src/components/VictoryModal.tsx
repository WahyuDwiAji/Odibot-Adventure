import React, { useState, useEffect, useMemo } from 'react';
import { BlockCommand, LevelDefinition, RobotSkinId } from '../types/game';
import { sounds } from '../utils/audio';
import { getLevelThresholds } from '../utils/codeConverter';
import {
  BonusObjectiveDefinition,
  getBonusObjectiveText,
} from '../utils/bonusObjectives';
import { renderVictoryShareCardToCanvas } from '../utils/victoryCardGenerator';
import { UiLanguage } from '../utils/settings';
import { getUiText } from '../utils/i18n';
import {
  Star,
  ArrowRight,
  RotateCcw,
  ListFilter,
  Code2,
  Award,
  CheckCircle,
  Sparkles,
  Lightbulb,
  Swords,
  Download,
  Target,
  Flame,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { PeerChallengePayload } from '../utils/challengeShare';

import { AchievementBadgeStatus } from '../data/badges';
import { BADGE_THEME_STYLES, BadgeIcon } from './BadgeIcon';
import { getPilotLevelInfo, VictoryXpGain } from '../utils/gamification';

interface VictoryModalProps {
  level: LevelDefinition;
  starsEarned: number;
  totalBlocksUsed: number;
  crystalsCollected: number;
  totalCrystals: number;
  pythonCode: string;
  mainBlocks?: BlockCommand[];
  f1Blocks?: BlockCommand[];
  f2Blocks?: BlockCommand[];
  newlyUnlockedBadges?: AchievementBadgeStatus[];
  activePeerChallenge?: PeerChallengePayload | null;
  skinId?: RobotSkinId;
  playerName?: string;
  bonusObjective?: BonusObjectiveDefinition | null;
  bonusAchieved?: boolean;
  xpGain?: VictoryXpGain | null;
  prevXp?: number;
  newXp?: number;
  winStreak?: number;
  uiLanguage?: UiLanguage;
  onOpenChallenge?: () => void;
  onOpenCertificate?: () => void;
  onNextLevel: () => void;
  onReplay: () => void;
  onOpenLevelSelect: () => void;
  hasNextLevel?: boolean;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  level,
  starsEarned,
  totalBlocksUsed,
  crystalsCollected,
  totalCrystals,
  pythonCode,
  mainBlocks = [],
  f1Blocks = [],
  f2Blocks = [],
  newlyUnlockedBadges = [],
  activePeerChallenge = null,
  skinId = 'CYAN',
  playerName = 'Odibot Coder',
  bonusObjective = null,
  bonusAchieved = false,
  xpGain = null,
  prevXp = 0,
  newXp = 0,
  winStreak = 0,
  uiLanguage = 'id',
  onOpenChallenge,
  onOpenCertificate,
  onNextLevel,
  onReplay,
  onOpenLevelSelect,
  hasNextLevel = true,
}) => {
  const isEn = uiLanguage === 'en';
  const uiText = useMemo(() => getUiText(uiLanguage), [uiLanguage]);
  const [showPython, setShowPython] = useState(false);
  const [isDownloadingCard, setIsDownloadingCard] = useState(false);
  const [revealedStars, setRevealedStars] = useState(0);
  const [starSequenceDone, setStarSequenceDone] = useState(false);
  const [displayCrystals, setDisplayCrystals] = useState(0);
  const [displayBlocks, setDisplayBlocks] = useState(0);
  const [animateXpBar, setAnimateXpBar] = useState(false);
  const [threeStarLimit, twoStarLimit] = getLevelThresholds(level);

  const prevLevelInfo = useMemo(() => getPilotLevelInfo(prevXp), [prevXp]);
  const newLevelInfo = useMemo(() => getPilotLevelInfo(newXp), [newXp]);
  const didLevelUp = Boolean(xpGain) && newLevelInfo.level > prevLevelInfo.level;

  // Sequential star-filling progress & audio chimes
  useEffect(() => {
    setRevealedStars(0);
    setStarSequenceDone(false);
    setAnimateXpBar(false);

    const timers: ReturnType<typeof setTimeout>[] = [];
    const targetStars = Math.max(0, Math.min(3, starsEarned));
    const baseDelay = 260;
    const stepGap = 440;

    for (let i = 1; i <= targetStars; i++) {
      const starIdx = i as 1 | 2 | 3;
      timers.push(
        setTimeout(() => {
          setRevealedStars(starIdx);
          sounds.playStarEarned(starIdx);
        }, baseDelay + (i - 1) * stepGap)
      );
    }

    const completeDelay = baseDelay + Math.max(1, targetStars) * stepGap + 180;
    timers.push(
      setTimeout(() => {
        setStarSequenceDone(true);
        setAnimateXpBar(true);
        if (targetStars === 3 || didLevelUp) {
          sounds.playAllStarsComplete();
        }
      }, completeDelay)
    );

    return () => {
      timers.forEach((t) => clearTimeout(t));
    };
  }, [starsEarned, level.id, didLevelUp]);

  // Smooth number count-up for stats
  useEffect(() => {
    let frameId: number;
    const duration = 450;
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayCrystals(Math.round(crystalsCollected * eased));
      setDisplayBlocks(Math.round(totalBlocksUsed * eased));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [crystalsCollected, totalBlocksUsed]);

  const progressPercent = Math.round((revealedStars / 3) * 100);

  const bonusText = useMemo(
    () => (bonusObjective ? getBonusObjectiveText(bonusObjective, uiLanguage) : null),
    [bonusObjective, uiLanguage]
  );

  const handleDownloadShareCard = () => {
    if (isDownloadingCard) return;
    sounds.playClick();
    setIsDownloadingCard(true);
    try {
      const canvas = document.createElement('canvas');
      renderVictoryShareCardToCanvas(canvas, {
        level,
        playerName,
        skinId,
        starsEarned,
        totalBlocksUsed,
        threeStarLimit,
        crystalsCollected,
        totalCrystals,
        bonusTitle: bonusText?.title,
        bonusAchieved,
        pythonCode,
        lang: uiLanguage,
      });
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `odibot-victory-${level.id}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        setIsDownloadingCard(false);
      }, 'image/png');
    } catch {
      setIsDownloadingCard(false);
    }
  };

  const motivationMessage = isEn
    ? starsEarned === 3
      ? 'Perfect! Optimal algorithm efficiency!'
      : starsEarned === 2
      ? `Great job! Trim to ≤ ${threeStarLimit} blocks for 3★.`
      : 'Mission clear! Simplify your blocks to earn more stars.'
    : starsEarned === 3
    ? 'Sempurna! Algoritma paling optimal!'
    : starsEarned === 2
    ? `Bagus sekali! Kurangi hingga ${threeStarLimit} balok untuk 3★.`
    : `Misi tuntas! Coba sederhanakan kodemu untuk meraih lebih banyak bintang.`;

  const reflectionInsight = useMemo(() => {
    let hasLoop = false;
    let hasFunction = false;
    let hasLogic = false;

    const estimateActions = (blocks: BlockCommand[], depth = 0): number => {
      if (depth > 4) return 0;
      let total = 0;
      for (const b of blocks) {
        if (b.type === 'REPEAT') {
          hasLoop = true;
          const reps = b.repeatCount || 3;
          total += reps * Math.max(1, estimateActions(b.children || [], depth + 1));
        } else if (b.type === 'WHILE_VAR') {
          hasLoop = true;
          total += 2 * Math.max(1, estimateActions(b.children || [], depth + 1));
        } else if (b.type === 'IF_VAR' || b.type === 'IF_COLOR' || b.type === 'IF_OBSTACLE') {
          hasLogic = true;
          total +=
            1 +
            estimateActions(b.children || [], depth + 1) +
            estimateActions(b.elseChildren || [], depth + 1);
        } else if (b.type === 'CALL_F1') {
          hasFunction = true;
          total += Math.max(1, estimateActions(f1Blocks, depth + 1));
        } else if (b.type === 'CALL_F2') {
          hasFunction = true;
          total += Math.max(1, estimateActions(f2Blocks, depth + 1));
        } else {
          total += 1;
        }
      }
      return total;
    };

    const expandedActions = estimateActions(mainBlocks);
    const savedBlocks = Math.max(0, expandedActions - totalBlocksUsed);

    if (isEn) {
      if (hasLoop && savedBlocks >= 2) {
        return `Loop Efficiency: You compressed ${expandedActions} robot actions into just ${totalBlocksUsed} blocks (saved ${savedBlocks} blocks!).`;
      }
      if (hasFunction && f1Blocks.length + f2Blocks.length > 0) {
        return 'Function Abstraction: You extracted repeated steps into F1/F2 subroutines for cleaner code.';
      }
      if (hasLogic) {
        return 'Adaptive Logic: Odibot sensed tile conditions automatically before choosing each move.';
      }
      if (starsEarned === 3) {
        return `Optimal Algorithm: Your solution meets the 3★ threshold (≤ ${threeStarLimit} blocks).`;
      }
      return `Optimization Tip: Look for repeated patterns to compress your code under ${threeStarLimit} blocks.`;
    }

    if (hasLoop && savedBlocks >= 2) {
      return `Efisiensi Loop: Kamu meringkas ${expandedActions} aksi robot menjadi hanya ${totalBlocksUsed} balok (hemat ${savedBlocks} balok!).`;
    }
    if (hasFunction && f1Blocks.length + f2Blocks.length > 0) {
      return `Abstraksi Fungsi: Kamu memecah pola langkah ke subrutin F1/F2 sehingga kodemu lebih rapi dan mudah dibaca.`;
    }
    if (hasLogic) {
      return `Logika Adaptif: Odibot berhasil membaca sensor/kondisi lingkungan sebelum bertindak secara otomatis.`;
    }
    if (starsEarned === 3) {
      return `Algoritma Optimal: Solusimu memenuhi batas efisiensi tertinggi (≤ ${threeStarLimit} balok).`;
    }
    return `Tips Optimalisasi: Cari pola langkah berulang agar jumlah balok bisa ditekan hingga ≤ ${threeStarLimit} balok.`;
  }, [mainBlocks, f1Blocks, f2Blocks, totalBlocksUsed, starsEarned, threeStarLimit, isEn]);

  const pythonLines = useMemo(
    () => pythonCode.split('\n').filter((line) => line.trim().length > 0),
    [pythonCode]
  );

  return (
    <>
      <div className="fixed inset-0 z-40 bg-slate-950/88 backdrop-blur-sm animate-in fade-in duration-200" />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 pointer-events-none">
        <div className="game-panel-neon pointer-events-auto relative w-full max-w-lg max-h-[92dvh] overflow-y-auto border border-cyan-400/40 rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.75)] p-4 sm:p-6 text-slate-100 flex flex-col [&>*]:shrink-0 animate-in zoom-in-95 slide-in-from-bottom-4 duration-300">
        {/* Glow backdrop behind stars */}
        <div
          className={`absolute top-0 left-1/2 -translate-x-1/2 w-80 h-36 blur-3xl pointer-events-none transition-all duration-500 ${
            revealedStars === 3
              ? 'bg-amber-400/25'
              : revealedStars >= 1
              ? 'bg-amber-500/15'
              : 'bg-cyan-500/10'
          }`}
        />

        {/* Celebration Title */}
        <div className="text-center mb-3 sm:mb-4 relative">
          <div className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-400 mb-1.5">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>{uiText.victoryEyebrow}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold font-display text-white">{level.title}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{level.subtitle}</p>
        </div>

        {/* Sequential Star Progress Bar */}
        <div className="mb-2.5 px-1">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="font-semibold text-slate-300 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>{isEn ? 'Mission Star Progress' : 'Progres Bintang Misi'}</span>
            </span>
            <span className="font-mono font-bold text-amber-300 tabular-nums">
              {revealedStars} / 3 ★
            </span>
          </div>
          <div className="relative h-2.5 w-full bg-slate-950 border border-slate-800 rounded-full overflow-hidden">
            <div
              className="relative h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 rounded-full transition-all duration-500 ease-out overflow-hidden"
              style={{ width: `${progressPercent}%` }}
            >
              {revealedStars > 0 && (
                <div className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/50 to-transparent animate-shimmer-slide" />
              )}
            </div>
          </div>
        </div>

        {/* 3-Star Badges (fill one by one) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 my-1.5 sm:my-2">
          {[1, 2, 3].map((starIdx) => {
            const isRevealed = starIdx <= revealedStars;
            return (
              <div
                key={starIdx}
                className={`game-card-interactive relative flex flex-col items-center p-2.5 rounded-xl border transition-all duration-300 ${
                  isRevealed
                    ? 'bg-gradient-to-b from-amber-500/20 to-amber-950/50 border-amber-400/70 scale-[1.03] shadow-lg shadow-amber-500/20'
                    : 'bg-slate-950/60 border-slate-800/90 opacity-50'
                }`}
              >
                <div className="relative flex items-center justify-center w-9 h-9">
                  {isRevealed && (
                    <span
                      className="absolute inset-0 rounded-full border-2 border-amber-300/80 animate-star-ring pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                  <Star
                    className={`w-7 h-7 sm:w-8 sm:h-8 transition-colors duration-200 ${
                      isRevealed
                        ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.65)] animate-star-pop'
                        : 'text-slate-700'
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] font-medium mt-1 text-center leading-tight transition-colors ${
                    isRevealed ? 'text-amber-100' : 'text-slate-500'
                  }`}
                >
                  {starIdx === 1
                    ? isEn
                      ? 'Goal & Crystals'
                      : 'Misi & Kristal'
                    : starIdx === 2
                    ? isEn
                      ? `Efficient (≤ ${twoStarLimit})`
                      : `Efisien (≤ ${twoStarLimit})`
                    : `Optimal (≤ ${threeStarLimit})`}
                </span>
              </div>
            );
          })}
        </div>

        {/* Motivational Feedback Banner after star sequence */}
        <div
          className={`text-center text-xs font-semibold px-3 py-1.5 rounded-xl border my-1.5 transition-all duration-300 ${
            starSequenceDone
              ? starsEarned === 3
                ? 'opacity-100 bg-amber-500/15 border-amber-400/40 text-amber-200 translate-y-0'
                : 'opacity-100 bg-cyan-500/10 border-cyan-500/30 text-cyan-200 translate-y-0'
              : 'opacity-0 translate-y-1 pointer-events-none bg-slate-950/40 border-transparent text-transparent'
          }`}
        >
          {motivationMessage}
        </div>

        {/* Stats Summary */}
        <div className="game-card-interactive grid grid-cols-2 gap-2 my-1.5 p-3 bg-slate-950/75 border border-slate-800 rounded-xl text-xs">
          <div>
            <span className="text-slate-400">
              {isEn ? 'Crystals Collected:' : 'Kristal Terkumpul:'}
            </span>
            <div className="font-mono font-bold text-amber-400 text-sm tabular-nums">
              {displayCrystals} / {totalCrystals}
            </div>
          </div>
          <div>
            <span className="text-slate-400">
              {isEn ? 'Blocks Used:' : 'Penggunaan Balok:'}
            </span>
            <div className="font-mono font-bold text-cyan-400 text-sm tabular-nums">
              {displayBlocks} {uiText.blocksCountUnit}{' '}
              <span className="text-[11px] font-normal text-slate-500">
                ({isEn ? `max ${threeStarLimit} for 3★` : `maks. ${threeStarLimit} untuk 3★`})
              </span>
            </div>
          </div>
        </div>

        {/* Pilot Level, Win Streak & XP Gain Breakdown */}
        {xpGain && xpGain.totalGained > 0 && (
          <div className="my-1.5 p-3 rounded-xl border border-cyan-500/35 bg-gradient-to-br from-slate-950/90 via-slate-900/90 to-cyan-950/35 text-left space-y-2">
            {didLevelUp && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-500/20 via-cyan-500/15 to-emerald-500/20 border border-amber-400/50 text-xs">
                <div className="flex items-center gap-1.5 font-extrabold text-amber-200 tracking-wide">
                  <TrendingUp className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    {isEn
                      ? `LEVEL UP! Lv.${prevLevelInfo.level} → Lv.${newLevelInfo.level}`
                      : `NAIK LEVEL! Lv.${prevLevelInfo.level} → Lv.${newLevelInfo.level}`}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-cyan-200 truncate">
                  {isEn ? newLevelInfo.rankEn : newLevelInfo.rankId}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <Zap className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                <span className="font-bold text-white truncate">
                  Lv.{newLevelInfo.level} · {isEn ? newLevelInfo.rankEn : newLevelInfo.rankId}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                {winStreak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-300">
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>{winStreak}×</span>
                  </span>
                )}
                <span className="text-xs font-extrabold text-emerald-300">
                  +{xpGain.totalGained} XP
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 transition-all duration-700 ease-out"
                  style={{
                    width: `${
                      animateXpBar
                        ? newLevelInfo.progressPercent
                        : didLevelUp
                        ? 8
                        : prevLevelInfo.progressPercent
                    }%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums">
                <span>
                  {xpGain.items
                    .map((item) => `+${item.xp} ${isEn ? item.labelEn : item.labelId}`)
                    .join(' · ')}
                </span>
                <span className="shrink-0 text-cyan-300/90 ml-2">
                  {newLevelInfo.xpIntoLevel}/{newLevelInfo.xpNeededForNext} XP
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Secondary Bonus Objective Status Card */}
        {bonusText && (
          <div
            className={`my-1.5 p-3 rounded-xl border flex items-start gap-2.5 text-left transition-all ${
              bonusAchieved
                ? 'bg-emerald-950/55 border-emerald-400/60 text-emerald-100 shadow-lg shadow-emerald-500/10'
                : 'bg-slate-950/65 border-slate-800 text-slate-300'
            }`}
          >
            <Target
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                bonusAchieved ? 'text-emerald-300' : 'text-slate-500'
              }`}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">
                  {bonusText.title}
                </span>
                <span
                  className={`text-[10px] font-mono font-bold uppercase tracking-wider shrink-0 ${
                    bonusAchieved ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {bonusAchieved
                    ? isEn
                      ? 'Bonus Cleared!'
                      : 'Bonus Tercapai!'
                    : isEn
                    ? 'Optional Target'
                    : 'Target Opsional'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300/90 mt-0.5 leading-snug">
                {bonusText.description}
              </p>
            </div>
          </div>
        )}

        {/* Newly Unlocked Achievement Badges */}
        {newlyUnlockedBadges.length > 0 && (
          <div className="my-1.5 p-3 bg-gradient-to-r from-amber-950/60 via-slate-900 to-cyan-950/50 border border-amber-400/60 rounded-xl shadow-lg shadow-amber-500/10 animate-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  {isEn ? 'New Achievement Badge Unlocked!' : 'Lencana Prestasi Baru Terbuka!'}
                </span>
              </div>
              <span className="text-[11px] font-mono font-bold text-amber-300 tabular-nums shrink-0">
                +{newlyUnlockedBadges.length} {isEn ? 'Badges' : 'Lencana'}
              </span>
            </div>
            <div className="space-y-2">
              {newlyUnlockedBadges.map((badge) => {
                const style = BADGE_THEME_STYLES[badge.theme];
                return (
                  <div
                    key={badge.id}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border ${style.unlockedCard}`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 shadow-md ${style.iconBg}`}
                    >
                      <BadgeIcon name={badge.icon} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-white truncate">
                          {badge.title}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-amber-200/90">
                          {badge.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        {badge.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Educational Takeaway & Pedagogical Reflection */}
        <div className="p-3.5 my-1.5 bg-gradient-to-r from-blue-950/45 to-slate-950/70 border border-blue-800/45 rounded-xl text-left space-y-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-300 mb-1">
              <Award className="w-4 h-4 text-blue-400 shrink-0" />
              <span>
                {isEn ? 'Coding Concept' : 'Konsep Koding'}: {level.conceptTitle}
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {level.conceptExplanation}
            </p>
          </div>
          <div className="pt-2 border-t border-blue-800/35 flex items-start gap-2 text-[11px] text-emerald-200 leading-snug">
            <Lightbulb className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
            <span>{reflectionInsight}</span>
          </div>
        </div>

        {/* Python Code Comparison Card */}
        <div className="my-1 rounded-xl border border-slate-800 bg-slate-950/90 overflow-hidden text-left">
          <button
            onClick={() => {
              sounds.playClick();
              setShowPython(!showPython);
            }}
            className="w-full min-h-[40px] flex items-center justify-between px-3 py-2 text-xs text-slate-200 hover:bg-slate-900/80 transition-colors"
          >
            <span className="flex items-center gap-1.5 text-amber-300 font-mono font-semibold">
              <Code2 className="w-4 h-4 shrink-0" />
              <span>
                {isEn
                  ? `Python Equivalent (${pythonLines.length} lines)`
                  : `Padanan Python (${pythonLines.length} baris)`}
              </span>
            </span>
            <span className="text-[11px] text-cyan-300 font-semibold">
              {showPython ? uiText.hidePython : uiText.viewPython}
            </span>
          </button>

          {!showPython && pythonLines.length > 0 && (
            <pre className="px-3 pb-2.5 pt-0.5 font-mono text-[11px] text-cyan-200/80 leading-snug truncate">
              {pythonLines.slice(0, 2).join('  |  ')}
            </pre>
          )}

          {showPython && (
            <pre className="px-3 pb-3 pt-1 border-t border-slate-800/80 font-mono text-[11px] text-cyan-200 max-h-36 overflow-auto leading-relaxed select-text">
              {pythonCode}
            </pre>
          )}
        </div>

        {/* Peer Challenge Duel Outcome Banner */}
        {activePeerChallenge && activePeerChallenge.levelId === level.id && (
          <div
            className={`my-1.5 p-3 rounded-xl border text-xs flex items-center justify-between gap-2 tabular-nums ${
              totalBlocksUsed <= activePeerChallenge.targetBlocks
                ? 'bg-emerald-950/45 border-emerald-400/60 text-emerald-100'
                : 'bg-amber-950/40 border-amber-400/50 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Swords className="w-4 h-4 shrink-0 text-cyan-300" />
              <div className="min-w-0">
                <div className="font-bold truncate">
                  {totalBlocksUsed < activePeerChallenge.targetBlocks
                    ? isEn
                      ? `Beat ${activePeerChallenge.challengerName}'s Record!`
                      : `Rekor ${activePeerChallenge.challengerName} Terlampaui!`
                    : totalBlocksUsed === activePeerChallenge.targetBlocks
                    ? isEn
                      ? `Tied with ${activePeerChallenge.challengerName}!`
                      : `Skor Imbang dengan ${activePeerChallenge.challengerName}!`
                    : isEn
                    ? `Duel Target from ${activePeerChallenge.challengerName}`
                    : `Target Duel dari ${activePeerChallenge.challengerName}`}
                </div>
                <div className="text-[11px] opacity-85">
                  {isEn
                    ? `You: ${totalBlocksUsed} blocks · Target: ${activePeerChallenge.targetBlocks} blocks`
                    : `Kamu: ${totalBlocksUsed} balok · Target: ${activePeerChallenge.targetBlocks} balok`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Share Card, Challenge & Certificate Actions */}
        <div className="flex items-center justify-center gap-2 mt-2 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadShareCard}
            disabled={isDownloadingCard}
            className="game-btn-secondary flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-emerald-500/40 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50"
            title={
              isEn
                ? 'Download 1200x675 PNG achievement card'
                : 'Unduh kartu pencapaian PNG 1200x675 siap bagikan'
            }
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isDownloadingCard ? uiText.downloadingCard : uiText.shareCardBtn}</span>
          </button>

          {onOpenChallenge && !level.id.startsWith('sandbox-') && !level.id.startsWith('daily-') && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenChallenge();
              }}
              className="game-btn-secondary flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/35 text-xs font-semibold text-cyan-300 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>{uiText.challengeFriendBtn}</span>
            </button>
          )}
          {onOpenCertificate && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenCertificate();
              }}
              className="game-btn-secondary flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-amber-500/35 text-xs font-semibold text-amber-300 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Award className="w-3.5 h-3.5" />
              <span>{uiText.certificateBtn}</span>
            </button>
          )}
        </div>

        {/* Action CTAs */}
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-800/90">
          <button
            onClick={() => {
              sounds.playClick();
              onReplay();
            }}
            className="game-btn-secondary min-h-[44px] min-w-[44px] flex items-center justify-center bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-300 hover:text-white rounded-xl transition-all active:scale-95 cursor-pointer"
            title={uiText.replayMission}
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              onOpenLevelSelect();
            }}
            className="game-btn-secondary flex-1 min-h-[44px] py-2.5 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-200 text-xs font-semibold rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ListFilter className="w-4 h-4 text-cyan-400" />
            <span>{uiText.allMissions}</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              onNextLevel();
            }}
            className="game-btn-primary flex-1 min-h-[44px] py-2.5 px-4 bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold font-display text-xs rounded-xl transition-all active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>
              {hasNextLevel
                ? uiText.nextMission
                : isEn
                ? 'Choose Other Mission'
                : 'Pilih Misi Lain'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
    </>
  );
};
