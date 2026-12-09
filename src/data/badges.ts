import { EducationStage, UserProgress } from '../types/game';
import { TOTAL_LEVELS_COUNT } from './constants';
import { ZONES } from './levels';
import { CP_ATP_ITEMS } from './curriculumCpAtp';

export type BadgeColorTheme =
  | 'cyan'
  | 'purple'
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'gold'
  | 'indigo';

export type BadgeIconName =
  | 'Rocket'
  | 'Cpu'
  | 'Repeat'
  | 'ListOrdered'
  | 'Boxes'
  | 'GitBranch'
  | 'Zap'
  | 'Bug'
  | 'Globe'
  | 'Star'
  | 'Crown'
  | 'Flame'
  | 'Target'
  | 'Shield'
  | 'GraduationCap';

export interface AchievementBadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'MISI' | 'KONSEP' | 'DEBUG' | 'BINTANG';
  icon: BadgeIconName;
  theme: BadgeColorTheme;
  target: number;
  evaluateProgress: (progress: UserProgress) => number;
}

export interface AchievementBadgeStatus extends AchievementBadgeDefinition {
  unlocked: boolean;
  unlockedAt?: string;
  current: number;
  percent: number;
}

const getZoneIds = (zoneId: string): string[] =>
  ZONES.find((z) => z.id === zoneId)?.levelIds || [];

const getStageIds = (stage: EducationStage): string[] => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of CP_ATP_ITEMS) {
    if (item.stage !== stage) continue;
    for (const id of item.mappedLevelIds) {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
  }
  return out;
};

const SEKTOR_1_IDS = getZoneIds('zone-1');
const SEKTOR_2_IDS = getZoneIds('zone-2');
const SEKTOR_3_IDS = getZoneIds('zone-3');
const SEKTOR_4_IDS = getZoneIds('zone-4');
const SEKTOR_5_IDS = getZoneIds('zone-5');
const DEBUG_ZONE_IDS = getZoneIds('zone-debug');
const SEKTOR_7_IDS = getZoneIds('zone-ai');
const SEKTOR_8_IDS = getZoneIds('zone-expedition');

const SD_STAGE_IDS = getStageIds('SD');
const SMP_STAGE_IDS = getStageIds('SMP');

const countCompletedIn = (progress: UserProgress, ids: string[]): number =>
  ids.reduce((acc, id) => acc + (progress.completedLevels[id] ? 1 : 0), 0);

const getTotalMissionStars = (progress: UserProgress): number =>
  Object.values(progress.completedLevels).reduce((acc, lvl) => acc + (lvl?.stars || 0), 0);

const getThreeStarCount = (progress: UserProgress): number =>
  Object.values(progress.completedLevels).filter((lvl) => (lvl?.stars || 0) >= 3).length;

const getBonusClearedCount = (progress: UserProgress): number => {
  const mapCount = Object.values(progress.completedBonusLevels || {}).filter(Boolean).length;
  return Math.max(mapCount, progress.stats?.bonusObjectivesCleared || 0);
};

const getPassedQuizzesCount = (progress: UserProgress): number =>
  Object.values(progress.quizScores || {}).filter((q) => (q?.bestPercent || 0) >= 80).length;

const has3StarDebugSolve = (progress: UserProgress): boolean =>
  DEBUG_ZONE_IDS.some((id) => (progress.completedLevels[id]?.stars || 0) >= 3);

export const ACHIEVEMENT_BADGES: AchievementBadgeDefinition[] = [
  {
    id: 'first-mission',
    title: 'Langkah Pertama',
    description: 'Selesaikan misi koding Odibot pertama kamu.',
    category: 'MISI',
    icon: 'Rocket',
    theme: 'cyan',
    target: 1,
    evaluateProgress: (p) => Math.min(1, Object.keys(p.completedLevels).length),
  },
  {
    id: 'streak-3',
    title: 'Kombo Beruntun 3×',
    description: 'Raih kemenangan 3 misi berturut-turut tanpa gagal.',
    category: 'MISI',
    icon: 'Flame',
    theme: 'amber',
    target: 3,
    evaluateProgress: (p) => Math.max(p.stats?.bestWinStreak || 0, p.stats?.winStreak || 0),
  },
  {
    id: 'memory-architect',
    title: 'Arsitek Memori',
    description: `Tuntaskan seluruh ${SEKTOR_1_IDS.length} misi Sektor 1 (Variabel & Memori RAM).`,
    category: 'KONSEP',
    icon: 'Cpu',
    theme: 'indigo',
    target: SEKTOR_1_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_1_IDS),
  },
  {
    id: 'loop-master',
    title: 'Master Perulangan',
    description: `Tuntaskan seluruh ${SEKTOR_2_IDS.length} misi Sektor 2 (Loop For & While).`,
    category: 'KONSEP',
    icon: 'Repeat',
    theme: 'purple',
    target: SEKTOR_2_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_2_IDS),
  },
  {
    id: 'list-navigator',
    title: 'Navigator Array',
    description: `Tuntaskan seluruh ${SEKTOR_3_IDS.length} misi Sektor 3 (Struktur Data List).`,
    category: 'KONSEP',
    icon: 'ListOrdered',
    theme: 'blue',
    target: SEKTOR_3_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_3_IDS),
  },
  {
    id: 'function-engineer',
    title: 'Insinyur Fungsi',
    description: `Tuntaskan seluruh ${SEKTOR_4_IDS.length} misi Sektor 4 (Fungsi Modular F1/F2).`,
    category: 'KONSEP',
    icon: 'Boxes',
    theme: 'emerald',
    target: SEKTOR_4_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_4_IDS),
  },
  {
    id: 'ai-logic-master',
    title: 'Master Logika KA',
    description: `Tuntaskan seluruh ${SEKTOR_5_IDS.length} misi Sektor 5 (Percabangan If-Else & Sensor).`,
    category: 'KONSEP',
    icon: 'GitBranch',
    theme: 'amber',
    target: SEKTOR_5_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_5_IDS),
  },
  {
    id: 'fast-debugger',
    title: 'Debugger Cepat',
    description: 'Selesaikan misi Detektif Bug dalam ≤ 30 detik, ≤ 2 percobaan, atau raih 3★.',
    category: 'DEBUG',
    icon: 'Zap',
    theme: 'rose',
    target: 1,
    evaluateProgress: (p) =>
      (p.stats?.fastDebugSolves || 0) >= 1 || has3StarDebugSolve(p) ? 1 : 0,
  },
  {
    id: 'forensic-detective',
    title: 'Detektif Forensik',
    description: `Tuntaskan seluruh ${DEBUG_ZONE_IDS.length} misi Debugging Siber di Sektor 6.`,
    category: 'DEBUG',
    icon: 'Bug',
    theme: 'rose',
    target: DEBUG_ZONE_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, DEBUG_ZONE_IDS),
  },
  {
    id: 'autonomous-master',
    title: 'Komandan Otonom',
    description: `Tuntaskan seluruh ${SEKTOR_7_IDS.length} misi Sektor 7 (Peti, Portal & Logika Majemuk).`,
    category: 'KONSEP',
    icon: 'Shield',
    theme: 'purple',
    target: SEKTOR_7_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_7_IDS),
  },
  {
    id: 'galaxy-explorer',
    title: 'Penjelajah Galaksi Luas',
    description: `Tuntaskan seluruh ${SEKTOR_8_IDS.length} misi Ekspedisi Luas 12×8 di Sektor 8.`,
    category: 'MISI',
    icon: 'Globe',
    theme: 'cyan',
    target: SEKTOR_8_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SEKTOR_8_IDS),
  },
  {
    id: 'bonus-hunter',
    title: 'Pemburu Target Bonus',
    description: 'Penuhi 10 Target Bonus opsional (hemat daya atau modular) pada misi.',
    category: 'MISI',
    icon: 'Target',
    theme: 'emerald',
    target: 10,
    evaluateProgress: (p) => getBonusClearedCount(p),
  },
  {
    id: 'quiz-scholar',
    title: 'Cendekia Konsep & KA',
    description: 'Lulus 3 paket Kuis Konsep dengan skor ≥ 80%.',
    category: 'KONSEP',
    icon: 'GraduationCap',
    theme: 'blue',
    target: 3,
    evaluateProgress: (p) => getPassedQuizzesCount(p),
  },
  {
    id: 'perfectionist-15',
    title: 'Perfeksionis 3 Bintang',
    description: 'Selesaikan 15 misi berbeda dengan efisiensi maksimal 3★.',
    category: 'BINTANG',
    icon: 'Star',
    theme: 'amber',
    target: 15,
    evaluateProgress: (p) => getThreeStarCount(p),
  },
  {
    id: 'star-collector-30',
    title: 'Kolektor Bintang I',
    description: 'Kumpulkan minimal 30 bintang efisiensi algoritma.',
    category: 'BINTANG',
    icon: 'Star',
    theme: 'gold',
    target: 30,
    evaluateProgress: (p) => Math.min(30, getTotalMissionStars(p)),
  },
  {
    id: 'star-collector-120',
    title: 'Kolektor Bintang II',
    description: 'Kumpulkan minimal 120 bintang efisiensi dari misi.',
    category: 'BINTANG',
    icon: 'Star',
    theme: 'gold',
    target: 120,
    evaluateProgress: (p) => Math.min(120, getTotalMissionStars(p)),
  },
  {
    id: 'star-collector-300',
    title: 'Bintang Legenda 300',
    description: 'Kumpulkan minimal 300 bintang efisiensi di seluruh galaksi.',
    category: 'BINTANG',
    icon: 'Crown',
    theme: 'gold',
    target: 300,
    evaluateProgress: (p) => Math.min(300, getTotalMissionStars(p)),
  },
  {
    id: 'sd-fase-c-graduate',
    title: 'Lulusan SD Fase C',
    description: `Tuntaskan seluruh ${SD_STAGE_IDS.length} misi CP/ATP jenjang SD Fase C (Kls 5–6).`,
    category: 'MISI',
    icon: 'GraduationCap',
    theme: 'emerald',
    target: SD_STAGE_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SD_STAGE_IDS),
  },
  {
    id: 'smp-fase-d-graduate',
    title: 'Master SMP Fase D',
    description: `Tuntaskan seluruh ${SMP_STAGE_IDS.length} misi CP/ATP jenjang SMP Fase D.`,
    category: 'MISI',
    icon: 'GraduationCap',
    theme: 'cyan',
    target: SMP_STAGE_IDS.length,
    evaluateProgress: (p) => countCompletedIn(p, SMP_STAGE_IDS),
  },
  {
    id: 'grand-champion',
    title: 'Grandmaster Koding & KA',
    description: `Tuntaskan seluruh ${TOTAL_LEVELS_COUNT} misi petualangan SD, SMP, & SMA.`,
    category: 'MISI',
    icon: 'Crown',
    theme: 'gold',
    target: TOTAL_LEVELS_COUNT,
    evaluateProgress: (p) => Math.min(TOTAL_LEVELS_COUNT, Object.keys(p.completedLevels).length),
  },
];

/**
 * Evaluates full badge list with unlock status & numeric progress.
 * Automatically treats previously completed milestones as unlocked even before persistence.
 */
export function getBadgeStatuses(progress: UserProgress): AchievementBadgeStatus[] {
  const savedMap = progress.unlockedBadges || {};
  return ACHIEVEMENT_BADGES.map((badge) => {
    const rawCurrent = badge.evaluateProgress(progress);
    const current = Math.min(badge.target, Math.max(0, rawCurrent));
    const unlockedByProgress = current >= badge.target;
    const unlockedAt = savedMap[badge.id];
    const unlocked = unlockedByProgress || Boolean(unlockedAt);
    const percent = Math.round(((unlocked ? badge.target : current) / badge.target) * 100);

    return {
      ...badge,
      unlocked,
      unlockedAt,
      current: unlocked ? badge.target : current,
      percent,
    };
  });
}

/**
 * Computes updated `unlockedBadges` map and returns any newly unlocked badges in this update.
 */
export function syncUnlockedBadges(progress: UserProgress): {
  unlockedBadges: Record<string, string>;
  newlyUnlocked: AchievementBadgeStatus[];
} {
  const prevSaved = progress.unlockedBadges || {};
  const nextSaved: Record<string, string> = { ...prevSaved };
  const nowIso = new Date().toISOString();
  const newlyUnlocked: AchievementBadgeStatus[] = [];

  const statuses = getBadgeStatuses(progress);
  for (const status of statuses) {
    if (status.unlocked && !prevSaved[status.id]) {
      nextSaved[status.id] = nowIso;
      newlyUnlocked.push({ ...status, unlockedAt: nowIso });
    }
  }

  return { unlockedBadges: nextSaved, newlyUnlocked };
}
