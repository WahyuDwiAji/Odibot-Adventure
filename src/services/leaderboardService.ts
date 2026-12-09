import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { ACHIEVEMENT_BADGES, getBadgeStatuses, syncUnlockedBadges } from '../data/badges';
import { TOTAL_LEVELS_COUNT } from '../data/constants';
import { isValidShopItemId, sanitizeEquippedItems } from '../data/shopItems';
import {
  LeaderboardEntry,
  LeaderboardSortMode,
  QuizScoreRecord,
  RobotSkinId,
  ShopItemId,
  UserProgress,
} from '../types/game';

const VALID_SKINS: readonly RobotSkinId[] = [
  'CYAN',
  'NEON_VOLT',
  'CYBER_PINK',
  'EMERALD',
  'GOLDEN',
  'NEKO_MOCHI',
  'DINO_CUB',
  'COSMIC_BUNNY',
];

const clampInt = (value: unknown, min: number, max: number): number => {
  const n = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : min;
  return Math.max(min, Math.min(max, n));
};

const normalizeSkin = (skin?: string): RobotSkinId =>
  VALID_SKINS.includes(skin as RobotSkinId) ? (skin as RobotSkinId) : 'CYAN';

const sanitizeDisplayName = (name?: string, email?: string): string => {
  const raw = (name || '').trim() || (email ? email.split('@')[0] : '') || 'Penjelajah Odibot';
  return raw.slice(0, 40);
};

export function getLeaderboardMetrics(progress: UserProgress) {
  const badgeStatuses = getBadgeStatuses(progress);
  const badgeCount = clampInt(
    badgeStatuses.filter((b) => b.unlocked).length,
    0,
    ACHIEVEMENT_BADGES.length
  );
  const completedMissions = clampInt(
    Object.keys(progress.completedLevels || {}).length,
    0,
    TOTAL_LEVELS_COUNT
  );
  const totalStars = clampInt(
    Object.values(progress.completedLevels || {}).reduce(
      (acc, lvl) => acc + (lvl?.stars || 0),
      0
    ),
    0,
    TOTAL_LEVELS_COUNT * 3
  );
  const rawFastest = progress.stats?.fastestMissionMs;
  const fastestMissionMs =
    typeof rawFastest === 'number' && rawFastest > 0
      ? clampInt(rawFastest, 500, 3600000)
      : 0;
  const fastestLevelTitle = (progress.stats?.fastestLevelTitle || '').trim().slice(0, 80);

  return {
    badgeCount,
    completedMissions,
    totalStars,
    fastestMissionMs,
    fastestLevelTitle,
  };
}

export function buildLeaderboardPayload(
  uid: string,
  displayName: string,
  progress: UserProgress
) {
  const metrics = getLeaderboardMetrics(progress);
  return {
    uid,
    displayName: sanitizeDisplayName(displayName, progress.userProfile?.email),
    skinId: normalizeSkin(progress.customSkin),
    badgeCount: metrics.badgeCount,
    fastestMissionMs: metrics.fastestMissionMs,
    fastestLevelTitle: metrics.fastestLevelTitle,
    completedMissions: metrics.completedMissions,
    totalStars: metrics.totalStars,
    updatedAt: serverTimestamp(),
  };
}

export function buildUserProfilePayload(
  uid: string,
  email: string,
  displayName: string,
  progress: UserProgress
) {
  const unlockedZones =
    Array.isArray(progress.unlockedZones) && progress.unlockedZones.length > 0
      ? progress.unlockedZones.slice(0, 10).map((z) => String(z).slice(0, 32))
      : ['zone-1'];

  const safeCompletedLevels: Record<string, { stars: number; bestBlockCount: number }> = {};
  Object.entries(progress.completedLevels || {})
    .slice(0, TOTAL_LEVELS_COUNT + 10)
    .forEach(([levelId, data]) => {
      if (data && typeof data === 'object') {
        safeCompletedLevels[levelId.slice(0, 32)] = {
          stars: clampInt(data.stars, 0, 3),
          bestBlockCount: clampInt(data.bestBlockCount, 0, 999),
        };
      }
    });

  const safeUnlockedBadges: Record<string, string> = {};
  Object.entries(progress.unlockedBadges || {})
    .slice(0, 30)
    .forEach(([badgeId, ts]) => {
      if (typeof ts === 'string') {
        safeUnlockedBadges[badgeId.slice(0, 40)] = ts.slice(0, 40);
      }
    });

  const safeQuizScores: Record<string, QuizScoreRecord> = {};
  Object.entries(progress.quizScores || {})
    .slice(0, 20)
    .forEach(([quizId, rec]) => {
      if (rec && typeof rec === 'object') {
        safeQuizScores[quizId.slice(0, 32)] = {
          score: clampInt(rec.score, 0, 50),
          total: clampInt(rec.total, 1, 50),
          bestPercent: clampInt(rec.bestPercent, 0, 100),
          completedAt: String(rec.completedAt || '').slice(0, 40),
        };
      }
    });

  const safeCompletedBonusLevels: Record<string, boolean> = {};
  Object.entries(progress.completedBonusLevels || {})
    .slice(0, TOTAL_LEVELS_COUNT + 10)
    .forEach(([levelId, cleared]) => {
      if (cleared === true) {
        safeCompletedBonusLevels[levelId.slice(0, 32)] = true;
      }
    });

  const safeStats: {
    fastDebugSolves: number;
    totalPerfectRuns: number;
    fastestMissionMs?: number;
    fastestLevelTitle?: string;
    bonusXp: number;
    bonusStars: number;
    bonusObjectivesCleared: number;
    winStreak: number;
    bestWinStreak: number;
    firstTrySolves: number;
  } = {
    fastDebugSolves: clampInt(progress.stats?.fastDebugSolves || 0, 0, 9999),
    totalPerfectRuns: clampInt(progress.stats?.totalPerfectRuns || 0, 0, 9999),
    bonusXp: clampInt(progress.stats?.bonusXp || 0, 0, 200000),
    bonusStars: clampInt(progress.stats?.bonusStars || 0, 0, 150),
    bonusObjectivesCleared: clampInt(progress.stats?.bonusObjectivesCleared || 0, 0, 999),
    winStreak: clampInt(progress.stats?.winStreak || 0, 0, 999),
    bestWinStreak: clampInt(progress.stats?.bestWinStreak || 0, 0, 999),
    firstTrySolves: clampInt(progress.stats?.firstTrySolves || 0, 0, 999),
  };

  if (typeof progress.stats?.fastestMissionMs === 'number' && progress.stats.fastestMissionMs > 0) {
    safeStats.fastestMissionMs = clampInt(progress.stats.fastestMissionMs, 500, 3600000);
    if (progress.stats?.fastestLevelTitle) {
      safeStats.fastestLevelTitle = progress.stats.fastestLevelTitle.slice(0, 80);
    }
  }

  const safeUnlockedShopItems: ShopItemId[] = Array.from(
    new Set(
      (Array.isArray(progress.unlockedShopItems) ? progress.unlockedShopItems : []).filter(
        isValidShopItemId
      )
    )
  ).slice(0, 15);

  const rawEquipped = sanitizeEquippedItems(progress.equippedItems);
  const safeEquippedItems: Record<string, string> = {};
  if (rawEquipped.headgear && safeUnlockedShopItems.includes(rawEquipped.headgear)) {
    safeEquippedItems.headgear = rawEquipped.headgear;
  }
  if (rawEquipped.trail && safeUnlockedShopItems.includes(rawEquipped.trail)) {
    safeEquippedItems.trail = rawEquipped.trail;
  }
  if (rawEquipped.companion && safeUnlockedShopItems.includes(rawEquipped.companion)) {
    safeEquippedItems.companion = rawEquipped.companion;
  }

  return {
    uid,
    email: email.trim().toLowerCase().slice(0, 120),
    displayName: sanitizeDisplayName(displayName, email),
    customSkin: normalizeSkin(progress.customSkin),
    spentStars: clampInt(progress.spentStars || 0, 0, TOTAL_LEVELS_COUNT * 3 + 150),
    unlockedShopItems: safeUnlockedShopItems,
    equippedItems: safeEquippedItems,
    currentLevelId: (progress.currentLevelId || 'lvl-1-1').slice(0, 32),
    unlockedZones,
    completedLevels: safeCompletedLevels,
    completedBonusLevels: safeCompletedBonusLevels,
    unlockedBadges: safeUnlockedBadges,
    quizScores: safeQuizScores,
    joinedRoomCode: (progress.joinedRoomCode || '').trim().toUpperCase().slice(0, 16),
    stats: safeStats,
    updatedAt: serverTimestamp(),
  };
}

export async function syncUserProgressAndLeaderboard(
  uid: string,
  email: string,
  displayName: string,
  progress: UserProgress
): Promise<void> {
  const userPath = `users/${uid}`;
  const leaderboardPath = `leaderboard/${uid}`;

  try {
    await setDoc(doc(db, 'users', uid), buildUserProfilePayload(uid, email, displayName, progress));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    await setDoc(doc(db, 'leaderboard', uid), buildLeaderboardPayload(uid, displayName, progress));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, leaderboardPath);
  }
}

export async function fetchUserCloudProgress(uid: string): Promise<Partial<UserProgress> | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      completedLevels:
        data.completedLevels && typeof data.completedLevels === 'object'
          ? data.completedLevels
          : {},
      completedBonusLevels:
        data.completedBonusLevels && typeof data.completedBonusLevels === 'object'
          ? data.completedBonusLevels
          : {},
      currentLevelId:
        typeof data.currentLevelId === 'string' ? data.currentLevelId : 'lvl-1-1',
      unlockedZones: Array.isArray(data.unlockedZones) ? data.unlockedZones : ['zone-1'],
      customSkin: normalizeSkin(data.customSkin),
      spentStars:
        typeof data.spentStars === 'number'
          ? clampInt(data.spentStars, 0, TOTAL_LEVELS_COUNT * 3 + 150)
          : 0,
      unlockedShopItems: Array.isArray(data.unlockedShopItems)
        ? data.unlockedShopItems.filter(isValidShopItemId)
        : [],
      equippedItems: sanitizeEquippedItems(data.equippedItems),
      unlockedBadges:
        data.unlockedBadges && typeof data.unlockedBadges === 'object'
          ? data.unlockedBadges
          : {},
      quizScores:
        data.quizScores && typeof data.quizScores === 'object' ? data.quizScores : {},
      joinedRoomCode:
        typeof data.joinedRoomCode === 'string' && data.joinedRoomCode
          ? data.joinedRoomCode
          : undefined,
      stats: data.stats && typeof data.stats === 'object' ? data.stats : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function mergeUserProgress(
  local: UserProgress,
  cloud: Partial<UserProgress> | null
): UserProgress {
  if (!cloud) return local;

  const mergedLevels: Record<string, { stars: number; bestBlockCount: number }> = {
    ...(local.completedLevels || {}),
  };

  Object.entries(cloud.completedLevels || {}).forEach(([lvlId, cloudInfo]) => {
    const localInfo = mergedLevels[lvlId];
    if (!localInfo) {
      mergedLevels[lvlId] = cloudInfo;
    } else {
      mergedLevels[lvlId] = {
        stars: Math.max(localInfo.stars || 0, cloudInfo.stars || 0),
        bestBlockCount: Math.min(
          localInfo.bestBlockCount || 999,
          cloudInfo.bestBlockCount || 999
        ),
      };
    }
  });

  const mergedZones = Array.from(
    new Set([...(local.unlockedZones || ['zone-1']), ...(cloud.unlockedZones || ['zone-1'])])
  );

  const mergedBadges: Record<string, string> = {
    ...(cloud.unlockedBadges || {}),
    ...(local.unlockedBadges || {}),
  };

  const mergedQuizzes: Record<string, QuizScoreRecord> = {
    ...(cloud.quizScores || {}),
  };
  Object.entries(local.quizScores || {}).forEach(([qId, qRec]) => {
    const existing = mergedQuizzes[qId];
    if (!existing || qRec.bestPercent >= existing.bestPercent) {
      mergedQuizzes[qId] = qRec;
    }
  });

  const localFast = local.stats?.fastestMissionMs;
  const cloudFast = cloud.stats?.fastestMissionMs;
  let fastestMissionMs: number | undefined;
  let fastestLevelTitle: string | undefined;

  if (localFast && cloudFast) {
    if (localFast <= cloudFast) {
      fastestMissionMs = localFast;
      fastestLevelTitle = local.stats?.fastestLevelTitle || cloud.stats?.fastestLevelTitle;
    } else {
      fastestMissionMs = cloudFast;
      fastestLevelTitle = cloud.stats?.fastestLevelTitle || local.stats?.fastestLevelTitle;
    }
  } else if (localFast) {
    fastestMissionMs = localFast;
    fastestLevelTitle = local.stats?.fastestLevelTitle;
  } else if (cloudFast) {
    fastestMissionMs = cloudFast;
    fastestLevelTitle = cloud.stats?.fastestLevelTitle;
  }

  const mergedShopItems = Array.from(
    new Set([...(local.unlockedShopItems || []), ...(cloud.unlockedShopItems || [])])
  ).filter(isValidShopItemId);

  const mergedBonusLevels: Record<string, boolean> = {
    ...(cloud.completedBonusLevels || {}),
    ...(local.completedBonusLevels || {}),
  };

  const base: UserProgress = {
    ...local,
    completedLevels: mergedLevels,
    completedBonusLevels: mergedBonusLevels,
    unlockedZones: mergedZones,
    customSkin: local.customSkin || cloud.customSkin || 'CYAN',
    spentStars: Math.max(local.spentStars || 0, cloud.spentStars || 0),
    unlockedShopItems: mergedShopItems,
    equippedItems: sanitizeEquippedItems(
      local.equippedItems && Object.keys(local.equippedItems).length > 0
        ? local.equippedItems
        : cloud.equippedItems
    ),
    unlockedBadges: mergedBadges,
    quizScores: mergedQuizzes,
    joinedRoomCode: local.joinedRoomCode || cloud.joinedRoomCode,
    stats: {
      fastDebugSolves: Math.max(
        local.stats?.fastDebugSolves || 0,
        cloud.stats?.fastDebugSolves || 0
      ),
      totalPerfectRuns: Math.max(
        local.stats?.totalPerfectRuns || 0,
        cloud.stats?.totalPerfectRuns || 0
      ),
      bonusXp: Math.max(local.stats?.bonusXp || 0, cloud.stats?.bonusXp || 0),
      bonusStars: Math.max(local.stats?.bonusStars || 0, cloud.stats?.bonusStars || 0),
      bonusObjectivesCleared: Math.max(
        local.stats?.bonusObjectivesCleared || 0,
        cloud.stats?.bonusObjectivesCleared || 0
      ),
      winStreak:
        typeof local.stats?.winStreak === 'number'
          ? local.stats.winStreak
          : cloud.stats?.winStreak || 0,
      bestWinStreak: Math.max(
        local.stats?.bestWinStreak || 0,
        cloud.stats?.bestWinStreak || 0
      ),
      firstTrySolves: Math.max(
        local.stats?.firstTrySolves || 0,
        cloud.stats?.firstTrySolves || 0
      ),
      ...(fastestMissionMs ? { fastestMissionMs, fastestLevelTitle } : {}),
    },
  };

  const { unlockedBadges } = syncUnlockedBadges(base);
  return {
    ...base,
    unlockedBadges,
  };
}

export async function signInWithGoogleAndSync(localProgress: UserProgress): Promise<UserProgress> {
  const credential = await signInWithPopup(auth, googleProvider);
  const firebaseUser = credential.user;
  const uid = firebaseUser.uid;
  const email = firebaseUser.email || '';
  const displayName = sanitizeDisplayName(firebaseUser.displayName || undefined, email);

  const cloudPartial = await fetchUserCloudProgress(uid);
  const merged = mergeUserProgress(localProgress, cloudPartial);

  const nowStr = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const finalProgress: UserProgress = {
    ...merged,
    userProfile: {
      uid,
      email,
      displayName,
      avatarUrl: firebaseUser.photoURL || undefined,
      lastSynced: nowStr,
    },
  };

  await syncUserProgressAndLeaderboard(uid, email, displayName, finalProgress);
  return finalProgress;
}

export async function signOutFromGoogle(localProgress: UserProgress): Promise<UserProgress> {
  await signOut(auth);
  return {
    ...localProgress,
    userProfile: undefined,
  };
}

function mapDocToLeaderboardEntry(data: Record<string, unknown>): LeaderboardEntry {
  const updatedRaw = data.updatedAt;
  let updatedAt: string | undefined;
  if (updatedRaw instanceof Timestamp) {
    updatedAt = updatedRaw.toDate().toISOString();
  } else if (typeof updatedRaw === 'string') {
    updatedAt = updatedRaw;
  }

  return {
    uid: String(data.uid || ''),
    displayName: String(data.displayName || 'Penjelajah Odibot'),
    skinId: normalizeSkin(typeof data.skinId === 'string' ? data.skinId : undefined),
    badgeCount: clampInt(data.badgeCount, 0, ACHIEVEMENT_BADGES.length),
    fastestMissionMs: clampInt(data.fastestMissionMs, 0, 3600000),
    fastestLevelTitle: String(data.fastestLevelTitle || ''),
    completedMissions: clampInt(data.completedMissions, 0, TOTAL_LEVELS_COUNT),
    totalStars: clampInt(data.totalStars, 0, TOTAL_LEVELS_COUNT * 3),
    updatedAt,
  };
}

function sortLeaderboardEntries(
  entries: LeaderboardEntry[],
  mode: LeaderboardSortMode
): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (mode === 'SPEED') {
      const aTime = a.fastestMissionMs > 0 ? a.fastestMissionMs : Number.MAX_SAFE_INTEGER;
      const bTime = b.fastestMissionMs > 0 ? b.fastestMissionMs : Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
      if (b.badgeCount !== a.badgeCount) return b.badgeCount - a.badgeCount;
      return b.totalStars - a.totalStars;
    }

    if (b.badgeCount !== a.badgeCount) return b.badgeCount - a.badgeCount;
    if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
    if (b.completedMissions !== a.completedMissions) {
      return b.completedMissions - a.completedMissions;
    }
    const aTime = a.fastestMissionMs > 0 ? a.fastestMissionMs : Number.MAX_SAFE_INTEGER;
    const bTime = b.fastestMissionMs > 0 ? b.fastestMissionMs : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}

function buildLeaderboardQuery(mode: LeaderboardSortMode, maxRows = 30) {
  const col = collection(db, 'leaderboard');
  if (mode === 'SPEED') {
    return query(
      col,
      where('fastestMissionMs', '>', 0),
      orderBy('fastestMissionMs', 'asc'),
      limit(maxRows)
    );
  }
  return query(
    col,
    where('badgeCount', '>=', 0),
    orderBy('badgeCount', 'desc'),
    limit(maxRows)
  );
}

export function subscribeLeaderboard(
  mode: LeaderboardSortMode,
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = buildLeaderboardQuery(mode, 30);
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) =>
        mapDocToLeaderboardEntry(d.data() as Record<string, unknown>)
      );
      onData(sortLeaderboardEntries(rows, mode));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'leaderboard');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function fetchLeaderboardOnce(mode: LeaderboardSortMode): Promise<LeaderboardEntry[]> {
  try {
    const snapshot = await getDocs(buildLeaderboardQuery(mode, 30));
    const rows = snapshot.docs.map((d) =>
      mapDocToLeaderboardEntry(d.data() as Record<string, unknown>)
    );
    return sortLeaderboardEntries(rows, mode);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaderboard');
  }
}

export function formatDurationMs(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 60000) {
    const sec = (ms / 1000).toFixed(1).replace('.', ',');
    return `${sec} dtk`;
  }
  const totalSeconds = Math.floor(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${secs}d`;
}
