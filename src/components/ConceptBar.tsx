import React, { useEffect, useRef, useState } from 'react';
import { LevelDefinition } from '../types/game';
import { sounds } from '../utils/audio';
import { getLevelThresholds } from '../utils/codeConverter';
import { getSectorBiome } from '../utils/sectorBiomes';
import {
  CheckCircle2,
  Circle,
  Sparkles,
  HelpCircle,
  Variable,
  Repeat,
  ListOrdered,
  Boxes,
  GitBranch,
  Bug,
  BookOpen,
  Lightbulb,
  Volume2,
  Globe,
  Target,
} from 'lucide-react';
import { speakText } from '../utils/tts';
import { UiLanguage, UiThemeMode } from '../utils/settings';
import { BonusObjectiveDefinition, getBonusObjectiveText } from '../utils/bonusObjectives';
import { getUiText } from '../utils/i18n';

interface ConceptBarProps {
  level: LevelDefinition;
  crystalsCollected: number;
  totalCrystalsInLevel: number;
  totalBlocksUsed: number;
  onOpenConceptModal: (zoneId?: string) => void;
  onOpenFeatureGuide?: () => void;
  featureGuideLabel?: string;
  onOpenLevelTips?: () => void;
  onLoadStarterCode?: () => void;
  isSimulating: boolean;
  ttsEnabled?: boolean;
  uiTheme?: UiThemeMode;
  uiLanguage?: UiLanguage;
  bonusObjective?: BonusObjectiveDefinition | null;
  bonusCompleted?: boolean;
}

export const ConceptBar: React.FC<ConceptBarProps> = React.memo(({
  level,
  crystalsCollected,
  totalCrystalsInLevel,
  totalBlocksUsed,
  onOpenConceptModal,
  onOpenFeatureGuide,
  featureGuideLabel,
  onOpenLevelTips,
  onLoadStarterCode,
  isSimulating,
  ttsEnabled,
  uiTheme = 'neon',
  uiLanguage = 'id',
  bonusObjective = null,
  bonusCompleted = false,
}) => {
  const isEn = uiLanguage === 'en';
  const uiText = getUiText(uiLanguage);
  const biome = getSectorBiome(level.zoneId);

  // Determine concept topic icon & badge
  let ConceptIcon = Variable;
  let topicId = 'variabel';
  let categoryColor = 'text-amber-300 bg-amber-500/15 border-amber-400/40';

  if (level.zoneId === 'zone-2') {
    ConceptIcon = Repeat;
    topicId = 'perulangan';
    categoryColor = 'text-purple-300 bg-purple-500/15 border-purple-400/40';
  } else if (level.zoneId === 'zone-3') {
    ConceptIcon = ListOrdered;
    topicId = 'struktur_data';
    categoryColor = 'text-blue-300 bg-blue-500/15 border-blue-400/40';
  } else if (level.zoneId === 'zone-4') {
    ConceptIcon = Boxes;
    topicId = 'fungsi';
    categoryColor = 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40';
  } else if (level.zoneId === 'zone-5') {
    ConceptIcon = GitBranch;
    topicId = 'logika';
    categoryColor = 'text-amber-300 bg-amber-500/15 border-amber-400/40';
  } else if (level.zoneId === 'zone-debug') {
    ConceptIcon = Bug;
    topicId = 'debugging';
    categoryColor = 'text-rose-300 bg-rose-500/15 border-rose-400/40';
  } else if (level.zoneId === 'zone-ai') {
    ConceptIcon = Sparkles;
    topicId = 'logika';
    categoryColor = 'text-pink-300 bg-pink-500/15 border-pink-400/40';
  } else if (level.zoneId === 'zone-expedition') {
    ConceptIcon = Globe;
    topicId = 'fungsi';
    categoryColor = 'text-cyan-300 bg-cyan-500/15 border-cyan-400/40';
  }

  const [animTick, setAnimTick] = useState(0);
  const prevRef = useRef(crystalsCollected);

  useEffect(() => {
    if (crystalsCollected > prevRef.current) {
      setAnimTick((t) => t + 1);
    }
    prevRef.current = crystalsCollected;
  }, [crystalsCollected]);

  useEffect(() => {
    if (animTick === 0) return;
    const timer = setTimeout(() => setAnimTick(0), 750);
    return () => clearTimeout(timer);
  }, [animTick]);

  const allCrystalsCollected = crystalsCollected >= totalCrystalsInLevel && totalCrystalsInLevel > 0;
  const [threeStarLimit, twoStarLimit] = getLevelThresholds(level);
  const isBlocksEfficient = totalBlocksUsed <= threeStarLimit;
  const isBlocksModerate = totalBlocksUsed <= twoStarLimit;

  const isNeon = uiTheme === 'neon';

  return (
    <div
      style={{
        backgroundImage: isNeon
          ? `linear-gradient(90deg, ${biome.primaryGlowRgba} 0%, rgba(5,10,24,0.94) 38%, rgba(5,10,24,0.97) 100%)`
          : undefined,
      }}
      className={`border-b px-3 sm:px-4 py-1.5 sm:py-2 shrink-0 flex items-center justify-between gap-2 transition-colors ${
        isNeon
          ? 'bg-[#050A18]/95 border-cyan-500/25 shadow-[inset_0_1px_0_rgba(125,211,252,0.1),0_4px_18px_rgba(6,182,212,0.08)]'
          : 'bg-slate-900/95 border-slate-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
      }`}
    >
      {/* Left Zone: Active Learning Concept & Story Briefing */}
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div
          className={`p-1.5 rounded-xl border flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] ${categoryColor}`}
        >
          <ConceptIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold text-white font-display truncate">
              {level.conceptTitle}
            </span>
            <button
              onClick={() => {
                sounds.playClick();
                onOpenConceptModal(topicId);
              }}
              className="game-btn-secondary inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-200 hover:text-white bg-cyan-950/90 hover:bg-cyan-900/90 px-2.5 py-0.5 rounded-lg border border-cyan-600/65 transition-colors shrink-0 min-h-[28px] cursor-pointer"
              title="Baca teori koding, tabel trace & contoh Python untuk topik ini"
            >
              <BookOpen className="w-3 h-3 text-cyan-300" />
              <span className="hidden sm:inline">{uiText.theoryBtn}</span>
              <span className="sm:hidden">{isEn ? 'Theory' : 'Teori'}</span>
            </button>
            {onOpenFeatureGuide && (
              <button
                onClick={() => {
                  sounds.playClick();
                  onOpenFeatureGuide();
                }}
                className="game-btn-secondary inline-flex items-center gap-1 text-[11px] font-bold text-emerald-200 hover:text-white bg-emerald-950/90 hover:bg-emerald-900/90 px-2.5 py-0.5 rounded-lg border border-emerald-600/70 transition-colors shrink-0 min-h-[28px] cursor-pointer"
                title="Buka panduan cara menggunakan fitur di level ini"
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                <span>{featureGuideLabel || (isEn ? 'Guide' : 'Cara Pakai')}</span>
              </button>
            )}
            {onOpenLevelTips && (
              <button
                onClick={() => {
                  sounds.playClick();
                  onOpenLevelTips();
                }}
                className="game-btn-secondary inline-flex items-center gap-1 text-[11px] font-bold text-amber-200 hover:text-white bg-amber-950/90 hover:bg-amber-900/90 px-2.5 py-0.5 rounded-lg border border-amber-600/70 transition-colors shrink-0 min-h-[28px] cursor-pointer"
                title="Buka Tips Level langkah demi langkah untuk konsep misi ini"
              >
                <Lightbulb className="w-3 h-3 text-amber-400" />
                <span>{uiText.tipsBtn}</span>
              </button>
            )}
            {ttsEnabled && (
              <button
                onClick={() => {
                  sounds.playClick();
                  speakText(`${level.title}. ${level.storyIntro} ${level.conceptExplanation || ''}`);
                }}
                className="game-btn-secondary inline-flex items-center gap-1 text-[11px] font-bold text-sky-200 hover:text-white bg-sky-950/90 hover:bg-sky-900/90 px-2.5 py-0.5 rounded-lg border border-sky-600/70 transition-colors shrink-0 min-h-[28px] cursor-pointer"
                title="Bacakan pengantar misi dan konsep dengan suara"
              >
                <Volume2 className="w-3 h-3 text-sky-400" />
                <span className="hidden md:inline">{isEn ? 'Read' : 'Baca'}</span>
              </button>
            )}
            {level.realWorldCS && (
              <span className="text-[11px] font-mono text-emerald-300/90 hidden xl:inline truncate shrink-0">
                <span className="text-slate-600 mr-1" aria-hidden="true">·</span>
                {level.realWorldCS}
              </span>
            )}
          </div>

          <p className="text-[11px] text-slate-300/90 truncate max-w-2xl mt-0.5 hidden sm:block">
            {level.conceptExplanation || level.storyIntro}
          </p>
        </div>
      </div>

      {/* Right Zone: Objectives Checklist & Solution Button */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Clean Tabular Objectives Summary */}
        <div
          className={`flex items-center gap-2 sm:gap-2.5 text-xs px-2.5 sm:px-3 py-1 rounded-xl border tabular-nums ${
            isNeon
              ? 'game-panel-neon border-cyan-500/35'
              : 'game-panel border-slate-800'
          }`}
        >
          <div className="hidden sm:flex items-center gap-1 text-slate-200 font-medium" title="Tujuan Utama">
            <Circle className="w-3 h-3 text-amber-400 fill-amber-400/25" />
            <span>{isEn ? 'Gold Goal' : 'Terminal Emas'}</span>
          </div>

          <span className="hidden sm:inline text-slate-700" aria-hidden="true">·</span>

          <div
            className={`flex items-center gap-1 font-medium transition-colors ${
              allCrystalsCollected ? 'text-emerald-300' : 'text-slate-200'
            }`}
            title="Kumpulkan Semua Kristal Energi"
          >
            {allCrystalsCollected ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400" />
            )}
            <span className="font-mono text-[11px] sm:text-xs flex items-center font-bold">
              <span
                key={`cb-num-${crystalsCollected}-${animTick}`}
                className={animTick > 0 ? 'animate-crystal-digit text-cyan-300' : ''}
              >
                {crystalsCollected}
              </span>
              <span className="text-slate-400">/{totalCrystalsInLevel}</span>
            </span>
          </div>

          <span className="text-slate-700" aria-hidden="true">·</span>

          <div
            className={`flex items-center gap-1 font-bold font-mono transition-colors text-[11px] sm:text-xs ${
              isBlocksEfficient
                ? 'text-emerald-300'
                : isBlocksModerate
                ? 'text-amber-300'
                : 'text-rose-300'
            }`}
            title={`Acuan Bintang — 3★: maks. ${threeStarLimit} balok · 2★: maks. ${twoStarLimit} balok`}
          >
            <span className="text-[10px] text-slate-400 font-sans font-medium hidden sm:inline">
              {isEn ? 'Blocks:' : 'Balok:'}
            </span>
            <span>
              {totalBlocksUsed}/{threeStarLimit}★
            </span>
          </div>

          {bonusObjective && (() => {
            const bt = getBonusObjectiveText(bonusObjective, uiLanguage);
            return (
              <>
                <span className="hidden lg:inline text-slate-700" aria-hidden="true">·</span>
                <div
                  className={`hidden lg:flex items-center gap-1 text-[11px] font-semibold truncate max-w-[190px] ${
                    bonusCompleted ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                  title={`${bt.title} — ${bt.description}`}
                >
                  <Target className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {bonusCompleted ? `✓ ${bt.title}` : bt.title}
                  </span>
                </div>
              </>
            );
          })()}
        </div>

        {/* Load Starter / Solution Helper */}
        {onLoadStarterCode && (
          <button
            onClick={() => {
              sounds.playClick();
              onLoadStarterCode();
            }}
            disabled={isSimulating}
            className={`game-btn-primary flex items-center gap-1 px-2.5 sm:px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] sm:text-xs font-extrabold font-display transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${
              isNeon
                ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950'
                : 'bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950'
            }`}
            title={isEn ? 'Load sample starter or solution blocks' : 'Muat balok bantuan atau solusi awal untuk level ini'}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{uiText.solutionBtn}</span>
            <span className="sm:hidden">{isEn ? 'Fix' : 'Solusi'}</span>
          </button>
        )}
      </div>
    </div>
  );
});

