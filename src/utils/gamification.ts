import { UserProgress } from '../types/game';
import { getTodayDateKey, loadDailyRecord } from './dailyChallenge';

export interface PilotRankTier {
  minLevel: number;
  titleId: string;
  titleEn: string;
  accentHex: string;
}

export const PILOT_RANK_TIERS: PilotRankTier[] = [
  { minLevel: 1, titleId: 'Kadet Logika', titleEn: 'Logic Cadet', accentHex: '#38BDF8' },
  { minLevel: 4, titleId: 'Navigator Sirkuit', titleEn: 'Circuit Navigator', accentHex: '#22D3EE' },
  { minLevel: 8, titleId: 'Insinyur Algoritma', titleEn: 'Algorithm Engineer', accentHex: '#34D399' },
  { minLevel: 13, titleId: 'Arsitek Kode', titleEn: 'Code Architect', accentHex: '#A855F7' },
  { minLevel: 19, titleId: 'Komandan KA', titleEn: 'AI Commander', accentHex: '#F472B6' },
  { minLevel: 25, titleId: 'Grandmaster Antariksa', titleEn: 'Cosmic Grandmaster', accentHex: '#FBBF24' },
];

export interface PilotLevelInfo {
  level: number;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelFloorXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPercent: number;
  rankId: string;
  rankEn: string;
  accentHex: string;
}

/**
 * Progressive quadratic curve:
 * Lv 1 = 0 XP, Lv 2 = 110 XP, Lv 3 = 330 XP, Lv 5 = 1,100 XP, Lv 10 = 4,950 XP, Lv 20 = 20,900 XP.
 */
export function getXpForLevel(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return 55 * (safe - 1) * safe;
}

export function getPilotLevelInfo(totalXp: number): PilotLevelInfo {
  const safeXp = Math.max(0, Math.round(totalXp || 0));
  let level = 1;
  while (level < 60 && safeXp >= getXpForLevel(level + 1)) {
    level += 1;
  }

  const currentLevelFloorXp = getXpForLevel(level);
  const nextLevelFloorXp = getXpForLevel(level + 1);
  const xpIntoLevel = Math.max(0, safeXp - currentLevelFloorXp);
  const xpNeededForNext = Math.max(1, nextLevelFloorXp - currentLevelFloorXp);
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / xpNeededForNext) * 100));

  let tier = PILOT_RANK_TIERS[0];
  for (const t of PILOT_RANK_TIERS) {
    if (level >= t.minLevel) tier = t;
  }

  return {
    level,
    totalXp: safeXp,
    currentLevelFloorXp,
    nextLevelFloorXp,
    xpIntoLevel,
    xpNeededForNext,
    progressPercent,
    rankId: tier.titleId,
    rankEn: tier.titleEn,
    accentHex: tier.accentHex,
  };
}

export function computePilotXp(progress: UserProgress, dailyCompletionsOverride?: number): number {
  const completedEntries = Object.values(progress.completedLevels || {});
  const missionBaseXp = completedEntries.length * 80;
  const starXp = completedEntries.reduce((sum, rec) => sum + Math.min(3, rec?.stars || 0) * 25, 0);

  const bonusLevelsCount = Object.values(progress.completedBonusLevels || {}).filter(Boolean).length;
  const bonusObjectivesCount = Math.max(
    bonusLevelsCount,
    progress.stats?.bonusObjectivesCleared || 0
  );
  const bonusObjXp = bonusObjectivesCount * 50;

  const badgeCount = Object.keys(progress.unlockedBadges || {}).length;
  const badgeXp = badgeCount * 120;

  const quizXp = Object.values(progress.quizScores || {}).reduce((sum, q) => {
    const pct = q?.bestPercent || 0;
    if (pct >= 80) return sum + 90;
    if (pct >= 60) return sum + 60;
    return sum + 25;
  }, 0);

  const dailyCount =
    typeof dailyCompletionsOverride === 'number'
      ? dailyCompletionsOverride
      : loadDailyRecord().completedDates.length;
  const dailyXp = dailyCount * 100;

  const extraBonusXp = Math.max(0, progress.stats?.bonusXp || 0);

  return missionBaseXp + starXp + bonusObjXp + badgeXp + quizXp + dailyXp + extraBonusXp;
}

export function estimateLeaderboardPilotLevel(params: {
  completedMissions: number;
  totalStars: number;
  badgeCount: number;
}): PilotLevelInfo {
  const estXp =
    Math.max(0, params.completedMissions) * 80 +
    Math.max(0, params.totalStars) * 25 +
    Math.max(0, params.badgeCount) * 120;
  return getPilotLevelInfo(estXp);
}

export interface XpGainItem {
  key: 'mission' | 'stars' | 'bonus' | 'clean' | 'combo' | 'daily';
  labelId: string;
  labelEn: string;
  xp: number;
}

export interface VictoryXpGain {
  totalGained: number;
  bonusXpToPersist: number;
  items: XpGainItem[];
}

export function calculateVictoryXpGain(params: {
  isDaily: boolean;
  isFirstClear: boolean;
  newStarsDelta: number;
  bonusAchievedNew: boolean;
  isFirstTry: boolean;
  winStreak: number;
}): VictoryXpGain {
  const items: XpGainItem[] = [];
  let bonusXpToPersist = 0;

  if (params.isDaily) {
    items.push({
      key: 'daily',
      labelId: 'Tantangan Harian',
      labelEn: 'Daily Challenge',
      xp: 100,
    });
  } else if (params.isFirstClear) {
    items.push({
      key: 'mission',
      labelId: 'Misi Tuntas',
      labelEn: 'Mission Clear',
      xp: 80,
    });
  } else {
    items.push({
      key: 'mission',
      labelId: 'Latihan Ulang',
      labelEn: 'Replay Mastery',
      xp: 20,
    });
    bonusXpToPersist += 20;
  }

  if (params.newStarsDelta > 0) {
    items.push({
      key: 'stars',
      labelId: `+${params.newStarsDelta} Bintang Baru`,
      labelEn: `+${params.newStarsDelta} New Stars`,
      xp: params.newStarsDelta * 25,
    });
  }

  if (params.bonusAchievedNew) {
    items.push({
      key: 'bonus',
      labelId: 'Target Bonus',
      labelEn: 'Bonus Objective',
      xp: 50,
    });
  }

  if (params.isFirstTry && (params.isFirstClear || params.isDaily)) {
    items.push({
      key: 'clean',
      labelId: '1× Percobaan Murni',
      labelEn: 'First-Try Solve',
      xp: 25,
    });
    bonusXpToPersist += 25;
  }

  if (params.winStreak >= 2) {
    const comboMultiplier = Math.min(5, params.winStreak);
    const comboXp = comboMultiplier * 15;
    items.push({
      key: 'combo',
      labelId: `Kombo ${params.winStreak}×`,
      labelEn: `${params.winStreak}× Win Streak`,
      xp: comboXp,
    });
    bonusXpToPersist += comboXp;
  }

  const totalGained = items.reduce((sum, item) => sum + item.xp, 0);
  return { totalGained, bonusXpToPersist, items };
}

// =========================================================================
// DAILY QUESTS (3 Misi Target Harian)
// =========================================================================

const DAILY_QUESTS_STORAGE_KEY = 'odibot_daily_quests_v1';

export type DailyQuestId = 'daily_clear_2' | 'daily_three_star_1' | 'daily_bonus_or_quiz_1';

export interface DailyQuestProgressRecord {
  dateKey: string;
  missionsToday: number;
  threeStarsToday: number;
  bonusOrQuizToday: number;
  claimedIds: DailyQuestId[];
}

export interface DailyQuestStatus {
  id: DailyQuestId;
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  current: number;
  target: number;
  rewardXp: number;
  rewardStars: number;
  completed: boolean;
  claimed: boolean;
}

export function loadDailyQuestRecord(todayKey = getTodayDateKey()): DailyQuestProgressRecord {
  try {
    const raw = localStorage.getItem(DAILY_QUESTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.dateKey === todayKey) {
        return {
          dateKey: todayKey,
          missionsToday: Math.max(0, Number(parsed.missionsToday) || 0),
          threeStarsToday: Math.max(0, Number(parsed.threeStarsToday) || 0),
          bonusOrQuizToday: Math.max(0, Number(parsed.bonusOrQuizToday) || 0),
          claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : [],
        };
      }
    }
  } catch {}
  return {
    dateKey: todayKey,
    missionsToday: 0,
    threeStarsToday: 0,
    bonusOrQuizToday: 0,
    claimedIds: [],
  };
}

function saveDailyQuestRecord(rec: DailyQuestProgressRecord): void {
  try {
    localStorage.setItem(DAILY_QUESTS_STORAGE_KEY, JSON.stringify(rec));
  } catch {}
}

export function recordQuestProgressFromVictory(params: {
  stars: number;
  bonusAchieved: boolean;
}): DailyQuestProgressRecord {
  const todayKey = getTodayDateKey();
  const prev = loadDailyQuestRecord(todayKey);
  const next: DailyQuestProgressRecord = {
    ...prev,
    missionsToday: prev.missionsToday + 1,
    threeStarsToday: prev.threeStarsToday + (params.stars === 3 ? 1 : 0),
    bonusOrQuizToday: prev.bonusOrQuizToday + (params.bonusAchieved ? 1 : 0),
  };
  saveDailyQuestRecord(next);
  return next;
}

export function recordQuestProgressFromQuiz(passed: boolean): DailyQuestProgressRecord {
  const todayKey = getTodayDateKey();
  const prev = loadDailyQuestRecord(todayKey);
  if (!passed) return prev;
  const next: DailyQuestProgressRecord = {
    ...prev,
    bonusOrQuizToday: prev.bonusOrQuizToday + 1,
  };
  saveDailyQuestRecord(next);
  return next;
}

export function getDailyQuestStatuses(todayKey = getTodayDateKey()): DailyQuestStatus[] {
  const rec = loadDailyQuestRecord(todayKey);
  const claimedSet = new Set(rec.claimedIds);

  const defs: Omit<DailyQuestStatus, 'current' | 'completed' | 'claimed'>[] = [
    {
      id: 'daily_clear_2',
      titleId: 'Penjelajah Harian',
      titleEn: 'Daily Explorer',
      descId: 'Selesaikan 2 misi koding hari ini.',
      descEn: 'Complete 2 coding missions today.',
      target: 2,
      rewardXp: 120,
      rewardStars: 1,
    },
    {
      id: 'daily_three_star_1',
      titleId: 'Algoritma 3 Bintang',
      titleEn: '3-Star Efficiency',
      descId: 'Raih peringkat 3★ pada 1 misi hari ini.',
      descEn: 'Earn 3★ efficiency on 1 mission today.',
      target: 1,
      rewardXp: 150,
      rewardStars: 1,
    },
    {
      id: 'daily_bonus_or_quiz_1',
      titleId: 'Tantangan Bonus & Kuis',
      titleEn: 'Bonus & Quiz Challenger',
      descId: 'Tuntaskan 1 Target Bonus misi atau lulus 1 Kuis Konsep.',
      descEn: 'Clear 1 Mission Bonus Objective or pass 1 Concept Quiz.',
      target: 1,
      rewardXp: 150,
      rewardStars: 2,
    },
  ];

  return defs.map((d) => {
    const rawCurrent =
      d.id === 'daily_clear_2'
        ? rec.missionsToday
        : d.id === 'daily_three_star_1'
        ? rec.threeStarsToday
        : rec.bonusOrQuizToday;
    const current = Math.min(d.target, rawCurrent);
    return {
      ...d,
      current,
      completed: current >= d.target,
      claimed: claimedSet.has(d.id),
    };
  });
}

export function claimDailyQuestReward(
  questId: DailyQuestId,
  progress: UserProgress
): { updatedProgress: UserProgress; quest: DailyQuestStatus } | null {
  const todayKey = getTodayDateKey();
  const statuses = getDailyQuestStatuses(todayKey);
  const targetQuest = statuses.find((q) => q.id === questId);
  if (!targetQuest || !targetQuest.completed || targetQuest.claimed) return null;

  const rec = loadDailyQuestRecord(todayKey);
  const nextRec: DailyQuestProgressRecord = {
    ...rec,
    claimedIds: [...new Set([...rec.claimedIds, questId])],
  };
  saveDailyQuestRecord(nextRec);

  const prevStats = progress.stats || {};
  const updatedProgress: UserProgress = {
    ...progress,
    stats: {
      ...prevStats,
      bonusXp: Math.min(200000, (prevStats.bonusXp || 0) + targetQuest.rewardXp),
      bonusStars: Math.min(150, (prevStats.bonusStars || 0) + targetQuest.rewardStars),
    },
  };

  return {
    updatedProgress,
    quest: { ...targetQuest, claimed: true },
  };
}
