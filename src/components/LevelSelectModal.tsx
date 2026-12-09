import React, { useEffect, useMemo, useState } from 'react';
import { ALL_LEVELS, ZONES } from '../data/levels';
import {
  CP_ATP_ITEMS,
  CURRICULUM_FASE_META,
  CurriculumFase,
  EDUCATION_STAGE_META,
  EDUCATION_STAGES,
  getLevelCurriculumInfo,
  getLevelsForStage,
  getStageForLevelId,
  getStageProgressStats,
} from '../data/curriculumCpAtp';
import {
  DifficultyLevel,
  EducationStage,
  LevelDefinition,
  UserProgress,
} from '../types/game';
import { sounds } from '../utils/audio';
import { OdibotModeIcon } from './OdibotIcons';
import { getSectorBiome } from '../utils/sectorBiomes';
import { getLevelBonusObjective } from '../utils/bonusObjectives';
import {
  X,
  Star,
  CheckCircle,
  Filter,
  Calendar,
  Target,
  Sparkles,
  GraduationCap,
  BookOpen,
} from 'lucide-react';

interface LevelSelectModalProps {
  currentLevelId: string;
  progress: UserProgress;
  activeStage?: EducationStage;
  onSelectStage?: (stage: EducationStage) => void;
  onSelectLevel: (level: LevelDefinition) => void;
  onStartDailyChallenge?: () => void;
  onOpenZoneQuiz?: (quizId: string) => void;
  onClose: () => void;
}

const DIFFICULTY_CONFIG: Record<
  DifficultyLevel,
  { label: string; textClass: string; activeBtnClass: string }
> = {
  MUDAH: {
    label: 'Mudah',
    textClass: 'text-emerald-300',
    activeBtnClass: 'bg-emerald-600 text-white border-emerald-500 shadow-sm',
  },
  SEDANG: {
    label: 'Sedang',
    textClass: 'text-amber-300',
    activeBtnClass: 'bg-amber-600 text-white border-amber-500 shadow-sm',
  },
  SULIT: {
    label: 'Sulit',
    textClass: 'text-orange-300',
    activeBtnClass: 'bg-orange-600 text-white border-orange-500 shadow-sm',
  },
  MASTER: {
    label: 'Master',
    textClass: 'text-purple-300',
    activeBtnClass: 'bg-purple-600 text-white border-purple-500 shadow-sm',
  },
};

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  currentLevelId,
  progress,
  activeStage,
  onSelectStage,
  onSelectLevel,
  onStartDailyChallenge,
  onOpenZoneQuiz,
  onClose,
}) => {
  const initialStage = activeStage || getStageForLevelId(currentLevelId);
  const [selectedStage, setSelectedStage] = useState<EducationStage>(initialStage);
  const [selectedAtpFilter, setSelectedAtpFilter] = useState<string>('ALL');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'ALL'>('ALL');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const stageMeta = EDUCATION_STAGE_META[selectedStage];

  const stageAtpItems = useMemo(
    () => CP_ATP_ITEMS.filter((item) => item.stage === selectedStage),
    [selectedStage]
  );

  const stageLevels = useMemo(
    () => getLevelsForStage(selectedStage),
    [selectedStage]
  );

  const activeAtpItem = useMemo(() => {
    if (selectedAtpFilter === 'ALL') return null;
    if (selectedAtpFilter.startsWith('FASE_')) return null;
    return stageAtpItems.find((item) => item.code === selectedAtpFilter) || null;
  }, [stageAtpItems, selectedAtpFilter]);

  const activeFaseMeta = useMemo(() => {
    if (selectedAtpFilter.startsWith('FASE_')) {
      return CURRICULUM_FASE_META[selectedAtpFilter as CurriculumFase] || null;
    }
    if (activeAtpItem) {
      return CURRICULUM_FASE_META[activeAtpItem.fase];
    }
    return CURRICULUM_FASE_META[stageMeta.phases[0]];
  }, [selectedAtpFilter, activeAtpItem, stageMeta.phases]);

  const levelsAfterAtpFilter = useMemo(() => {
    if (selectedAtpFilter === 'ALL') return stageLevels;
    if (selectedAtpFilter.startsWith('FASE_')) {
      return stageLevels.filter(
        (l) => getLevelCurriculumInfo(l.id).fase === selectedAtpFilter
      );
    }
    if (activeAtpItem) {
      const idSet = new Set(activeAtpItem.mappedLevelIds);
      return stageLevels.filter((l) => idSet.has(l.id));
    }
    return stageLevels;
  }, [stageLevels, selectedAtpFilter, activeAtpItem]);

  const filteredLevels = useMemo(
    () =>
      levelsAfterAtpFilter.filter(
        (l) => selectedDifficulty === 'ALL' || (l.difficulty || 'MUDAH') === selectedDifficulty
      ),
    [levelsAfterAtpFilter, selectedDifficulty]
  );

  const stageStatsMap = useMemo(() => {
    const map: Record<
      EducationStage,
      { completed: number; total: number; stars: number; maxStars: number; percent: number }
    > = {
      SD: getStageProgressStats(progress, 'SD'),
      SMP: getStageProgressStats(progress, 'SMP'),
      SMA: getStageProgressStats(progress, 'SMA'),
    };
    return map;
  }, [progress]);

  const difficultyCounts = useMemo(() => {
    const counts: Record<DifficultyLevel, number> = {
      MUDAH: 0,
      SEDANG: 0,
      SULIT: 0,
      MASTER: 0,
    };
    for (const l of levelsAfterAtpFilter) {
      const diff = l.difficulty || 'MUDAH';
      counts[diff] += 1;
    }
    return counts;
  }, [levelsAfterAtpFilter]);

  const totalCompleted = useMemo(
    () => Object.keys(progress.completedLevels).length,
    [progress.completedLevels]
  );

  const handleSwitchStage = (stage: EducationStage) => {
    sounds.playClick();
    setSelectedStage(stage);
    setSelectedAtpFilter('ALL');
    setSelectedDifficulty('ALL');
    onSelectStage?.(stage);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Peta Misi SD SMP SMA"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div className="game-panel relative w-full max-w-5xl border border-slate-700/85 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[93dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-800/90 bg-slate-950/85 gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-lg font-extrabold font-display text-white flex flex-wrap items-center gap-2">
              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 shrink-0" />
              <span className="truncate">Peta Misi SD · SMP · SMA</span>
              <span className="text-slate-600 font-normal" aria-hidden="true">·</span>
              <span className="text-xs font-mono font-semibold text-cyan-300 tabular-nums shrink-0">
                {totalCompleted}/{ALL_LEVELS.length} Selesai
              </span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate mt-0.5">
              Dipisahkan per jenjang pendidikan &amp; disesuaikan dengan CP–ATP Kurikulum Merdeka tiap fase
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onStartDailyChallenge && (
              <button
                onClick={() => {
                  sounds.playClick();
                  onStartDailyChallenge();
                  onClose();
                }}
                className="game-btn-secondary flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl bg-amber-950/90 hover:bg-amber-900 border border-amber-500/50 text-xs font-bold text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Mainkan Tantangan Harian Hari Ini"
              >
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Tantangan Harian</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup peta misi"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="game-btn-secondary min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 1. Primary 3-Stage Education Switcher: SD vs SMP vs SMA */}
        <div className="grid grid-cols-3 gap-2 px-3 sm:px-6 py-2.5 bg-slate-950/75 border-b border-slate-800 shrink-0">
          {EDUCATION_STAGES.map((stage) => {
            const meta = EDUCATION_STAGE_META[stage];
            const stats = stageStatsMap[stage];
            const isSelected = selectedStage === stage;

            return (
              <button
                key={stage}
                type="button"
                onClick={() => handleSwitchStage(stage)}
                style={
                  isSelected
                    ? {
                        borderColor: `${meta.accentHex}aa`,
                        boxShadow: `0 8px 24px -10px ${meta.accentHex}66`,
                      }
                    : undefined
                }
                className={`relative rounded-xl border p-2.5 sm:p-3 text-left transition-all cursor-pointer overflow-hidden ${
                  isSelected
                    ? 'bg-slate-800/95 text-white'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[3px] transition-opacity ${
                    isSelected ? 'opacity-100' : 'opacity-35'
                  }`}
                  style={{ backgroundColor: meta.accentHex }}
                />
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.accentHex }}
                    />
                    <span className="font-display font-extrabold text-xs sm:text-sm text-white truncate">
                      Anak {meta.shortLabel}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-slate-300 tabular-nums shrink-0">
                    {stats.completed}/{stats.total}
                  </span>
                </div>
                <div className="text-[10px] sm:text-[11px] font-semibold mt-0.5 truncate" style={{ color: meta.accentHex }}>
                  {meta.faseLabel} · {meta.gradeRange}
                </div>
                <div className="hidden sm:block text-[10px] text-slate-400 truncate mt-0.5">
                  {meta.tagline}
                </div>
              </button>
            );
          })}
        </div>

        {/* 2. Fase & ATP Filter Bar inside active Jenjang */}
        <div className="flex items-center gap-1.5 px-3 sm:px-6 py-2 bg-slate-950/50 border-b border-slate-800 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setSelectedAtpFilter('ALL');
            }}
            className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
              selectedAtpFilter === 'ALL'
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            Semua {stageMeta.shortLabel} ({stageLevels.length})
          </button>

          {stageMeta.phases.length > 1 &&
            stageMeta.phases.map((fase) => {
              const fMeta = CURRICULUM_FASE_META[fase];
              const count = stageLevels.filter(
                (l) => getLevelCurriculumInfo(l.id).fase === fase
              ).length;
              const isActive = selectedAtpFilter === fase;
              return (
                <button
                  key={fase}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSelectedAtpFilter(fase);
                  }}
                  className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-slate-800 text-white border-cyan-400/50'
                      : 'bg-slate-900/50 text-slate-300 border-slate-800 hover:text-white'
                  }`}
                >
                  {fMeta.shortLabel} ({count})
                </button>
              );
            })}

          <div className="h-4 w-px bg-slate-800 mx-1 shrink-0" />

          {stageAtpItems.map((item) => {
            const doneCount = item.mappedLevelIds.filter((id) =>
              Boolean(progress.completedLevels[id])
            ).length;
            const isActive = selectedAtpFilter === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedAtpFilter(item.code);
                }}
                title={`${item.code}: ${item.elemen}`}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-xl text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {item.code} ({doneCount}/{item.mappedLevelIds.length})
              </button>
            );
          })}
        </div>

        {/* 3. Active CP & ATP Info Banner + Difficulty Filter */}
        <div
          className="px-4 sm:px-6 py-2.5 sm:py-3 border-b border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-2.5 text-xs shrink-0 transition-colors"
          style={{
            background: `linear-gradient(90deg, ${stageMeta.accentHex}22 0%, rgba(15,23,42,0.5) 70%)`,
          }}
        >
          <div className="min-w-0 w-full lg:w-auto flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: stageMeta.accentHex }} />
              <span className="font-extrabold font-display text-white">
                {activeAtpItem
                  ? `${activeAtpItem.code} · ${activeAtpItem.elemen}`
                  : `${stageMeta.label} · ${activeFaseMeta?.shortLabel || stageMeta.faseLabel}`}
              </span>
              <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                · {levelsAfterAtpFilter.length} Misi
              </span>
              {onOpenZoneQuiz && (() => {
                const quizId =
                  activeAtpItem?.quizId || stageAtpItems[0]?.quizId;
                const rec = quizId ? progress.quizScores?.[quizId] : undefined;
                if (!quizId) return null;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onClose();
                      onOpenZoneQuiz(quizId);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[11px] font-bold text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <OdibotModeIcon name="CURRICULUM" className="w-3.5 h-3.5" />
                    <span>Kuis ATP{rec ? ` (${rec.bestPercent}%)` : ''}</span>
                  </button>
                );
              })()}
            </div>
            <p className="text-slate-300/95 text-[11px] mt-1 line-clamp-2">
              {activeAtpItem
                ? `${activeAtpItem.tujuanPembelajaran} (${activeAtpItem.konsepKunci.join(' · ')})`
                : activeFaseMeta?.cpUmum || stageMeta.description}
            </p>
          </div>

          {/* Difficulty Filter Tabs */}
          <div className="flex items-center gap-1 bg-slate-900/95 border border-slate-800 p-1 rounded-xl w-full lg:w-auto overflow-x-auto no-scrollbar shrink-0">
            <span className="text-[11px] text-slate-500 px-1.5 flex items-center gap-1 shrink-0">
              <Filter className="w-3 h-3" />
            </span>
            <button
              onClick={() => {
                sounds.playClick();
                setSelectedDifficulty('ALL');
              }}
              className={`px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedDifficulty === 'ALL'
                  ? 'bg-cyan-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Semua ({levelsAfterAtpFilter.length})
            </button>
            {(['MUDAH', 'SEDANG', 'SULIT', 'MASTER'] as const).map((diff) => {
              const conf = DIFFICULTY_CONFIG[diff];
              const countInDiff = difficultyCounts[diff];
              if (countInDiff === 0) return null;
              const isActive = selectedDifficulty === diff;

              return (
                <button
                  key={diff}
                  onClick={() => {
                    sounds.playClick();
                    setSelectedDifficulty(diff);
                  }}
                  className={`px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? conf.activeBtnClass : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {conf.label} ({countInDiff})
                </button>
              );
            })}
          </div>
        </div>

        {/* Levels Grid */}
        <div className="flex-1 p-3 sm:p-5 overflow-y-auto bg-slate-950/45">
          {filteredLevels.length === 0 ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-6 rounded-2xl border border-slate-800 bg-slate-900/50">
              <p className="text-sm font-bold text-white font-display">
                Belum ada misi dengan filter tersebut
              </p>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setSelectedDifficulty('ALL');
                }}
                className="mt-3 game-btn-secondary px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-xs font-bold text-cyan-300 cursor-pointer"
              >
                Tampilkan Semua ({levelsAfterAtpFilter.length})
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
              {filteredLevels.map((lvl, idx) => {
                const levelProgress = progress.completedLevels[lvl.id];
                const isCompleted = !!levelProgress;
                const isCurrent = lvl.id === currentLevelId;
                const stars = levelProgress ? levelProgress.stars : 0;
                const diff = lvl.difficulty || 'MUDAH';
                const diffConf = DIFFICULTY_CONFIG[diff];
                const currInfo = getLevelCurriculumInfo(lvl.id);
                const faseMeta = CURRICULUM_FASE_META[currInfo.fase];
                const biome = getSectorBiome(lvl.zoneId);
                const zoneObj = ZONES.find((z) => z.id === lvl.zoneId);
                const hasVisibleSurprise = lvl.tiles.some((row) =>
                  row.some((t) => t.surprise && !t.surprise.hidden)
                );
                const hasBonus = Boolean(getLevelBonusObjective(lvl));
                const isBonusDone = Boolean(progress.completedBonusLevels?.[lvl.id]);

                return (
                  <button
                    key={lvl.id}
                    onClick={() => {
                      sounds.playClick();
                      onSelectStage?.(selectedStage);
                      onSelectLevel(lvl);
                      onClose();
                    }}
                    className={`game-panel game-card-interactive relative p-4 rounded-xl border text-left transition-all duration-150 group flex flex-col justify-between min-h-[154px] hover:-translate-y-0.5 cursor-pointer ${
                      isCurrent
                        ? 'border-cyan-400/80 shadow-[0_0_26px_-6px_rgba(34,211,238,0.42)]'
                        : isCompleted
                        ? 'border-emerald-500/40 hover:border-cyan-400/55'
                        : 'border-slate-700/75 hover:border-cyan-500/50'
                    }`}
                  >
                    {/* Top Accent Bar colored by Jenjang/Current */}
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-4 top-0 h-[2px] rounded-b-full opacity-80 group-hover:opacity-100 transition-opacity"
                      style={{ backgroundColor: isCurrent ? '#22d3ee' : stageMeta.accentHex }}
                    />

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums min-w-0 truncate">
                          <span className="font-bold text-white">#{idx + 1}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="font-bold text-cyan-300">{faseMeta.label}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-300">{currInfo.atpCode}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className={`font-sans font-bold ${diffConf.textClass}`}>
                            {diffConf.label}
                          </span>
                          {hasVisibleSurprise && (
                            <span
                              className="inline-flex items-center gap-0.5 font-sans font-semibold text-fuchsia-300"
                              title="Misi ini memiliki event kejutan!"
                            >
                              <Sparkles className="w-3 h-3" />
                            </span>
                          )}
                        </div>

                        {/* Star Rating */}
                        <div className="flex items-center gap-0.5 shrink-0">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <h3 className="text-sm font-bold font-display text-white group-hover:text-cyan-300 transition-colors leading-snug">
                        {lvl.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{lvl.subtitle}</p>

                      <div className="text-[10px] mt-1.5 flex items-center gap-1.5 truncate">
                        <span
                          className="inline-block w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: biome.accentHex }}
                        />
                        <span className="text-slate-300 truncate">
                          {zoneObj ? zoneObj.title.split(':')[0] : lvl.zoneName} · {currInfo.elemen}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-slate-400 font-mono tabular-nums truncate">
                          Maks {lvl.maxBlocksFor3Stars} balok
                        </span>
                        {hasBonus && (
                          <span
                            className={`inline-flex items-center gap-0.5 font-semibold shrink-0 ${
                              isBonusDone ? 'text-emerald-300' : 'text-amber-300/85'
                            }`}
                          >
                            <Target className="w-3 h-3" />
                            <span className="text-[10px]">{isBonusDone ? 'Bonus ✓' : 'Bonus'}</span>
                          </span>
                        )}
                      </div>

                      {isCompleted ? (
                        <span className="flex items-center gap-1 text-emerald-400 font-semibold shrink-0">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Selesai
                        </span>
                      ) : (
                        <span className="text-cyan-400 font-semibold group-hover:translate-x-0.5 transition-transform shrink-0">
                          Mainkan →
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
