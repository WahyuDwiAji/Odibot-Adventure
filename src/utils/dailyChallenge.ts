import { Direction, LevelDefinition, TileData } from '../types/game';

export interface DailyChallengeRecord {
  completedDates: string[]; // YYYY-MM-DD
  bestStarsByDate: Record<string, number>;
}

const DAILY_STORAGE_KEY = 'odibot_daily_challenge_v1';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function loadDailyRecord(): DailyChallengeRecord {
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return { completedDates: [], bestStarsByDate: {} };
    const parsed = JSON.parse(raw);
    return {
      completedDates: Array.isArray(parsed?.completedDates) ? parsed.completedDates : [],
      bestStarsByDate:
        parsed?.bestStarsByDate && typeof parsed.bestStarsByDate === 'object'
          ? parsed.bestStarsByDate
          : {},
    };
  } catch {
    return { completedDates: [], bestStarsByDate: {} };
  }
}

export function recordDailyCompletion(dateKey: string, stars: number): DailyChallengeRecord {
  const rec = loadDailyRecord();
  const completedDates = rec.completedDates.includes(dateKey)
    ? rec.completedDates
    : [...rec.completedDates, dateKey].slice(-60);
  const prevStars = rec.bestStarsByDate[dateKey] || 0;
  const next: DailyChallengeRecord = {
    completedDates,
    bestStarsByDate: {
      ...rec.bestStarsByDate,
      [dateKey]: Math.max(prevStars, stars),
    },
  };
  try {
    localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getDailyStreak(rec: DailyChallengeRecord, todayKey = getTodayDateKey()): number {
  const set = new Set(rec.completedDates);
  let streak = 0;
  const cursor = new Date(`${todayKey}T12:00:00`);

  // If not done today yet, check yesterday backwards for active streak
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }

  for (let i = 0; i < 60; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(
      cursor.getDate()
    ).padStart(2, '0')}`;
    if (!set.has(key)) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function createSeededRng(seedStr: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a deterministic, guaranteed-solvable daily mission for a given YYYY-MM-DD date.
 */
export function generateDailyChallengeLevel(dateKey = getTodayDateKey()): LevelDefinition {
  const rng = createSeededRng(`odibot-daily-${dateKey}`);
  const size = 6;
  const tiles: TileData[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ type: 'EMPTY', height: 0 }))
  );

  // Build a guaranteed connected path from (0, yStart) to (5, yEnd) with deterministic turns
  const startY = Math.floor(rng() * 3) + 1;
  let cx = 0;
  let cy = startY;
  const pathCoords: { x: number; y: number }[] = [{ x: cx, y: cy }];
  tiles[cy][cx] = { type: 'PATH', height: 0 };

  while (cx < size - 1) {
    const moveVertical = rng() < 0.45 && pathCoords.length > 1;
    if (moveVertical) {
      const dirY = cy <= 1 ? 1 : cy >= size - 2 ? -1 : rng() < 0.5 ? 1 : -1;
      const stepsY = Math.floor(rng() * 2) + 1;
      for (let s = 0; s < stepsY; s++) {
        const ny = cy + dirY;
        if (ny >= 0 && ny < size && tiles[ny][cx].type === 'EMPTY') {
          cy = ny;
          tiles[cy][cx] = { type: 'PATH', height: 0 };
          pathCoords.push({ x: cx, y: cy });
        }
      }
    }
    cx += 1;
    tiles[cy][cx] = { type: 'PATH', height: 0 };
    pathCoords.push({ x: cx, y: cy });
  }

  // Place elevated ridge + crystal + optional switch/laser safely along path
  const midIdx = Math.floor(pathCoords.length * 0.45);
  const crystalIdxA = Math.max(1, Math.floor(pathCoords.length * 0.3));
  const crystalIdxB = Math.max(crystalIdxA + 1, Math.floor(pathCoords.length * 0.72));

  if (pathCoords[midIdx]) {
    const p = pathCoords[midIdx];
    tiles[p.y][p.x] = { type: 'ELEVATED', height: 1 };
  }
  if (pathCoords[crystalIdxA]) {
    const p = pathCoords[crystalIdxA];
    tiles[p.y][p.x].hasCrystal = true;
  }
  if (pathCoords[crystalIdxB] && crystalIdxB !== pathCoords.length - 1) {
    const p = pathCoords[crystalIdxB];
    tiles[p.y][p.x].hasCrystal = true;
  }

  // Add a blue color sensor marker on one corner/turn tile
  const sensorIdx = Math.max(1, Math.floor(pathCoords.length * 0.55));
  if (pathCoords[sensorIdx] && tiles[pathCoords[sensorIdx].y][pathCoords[sensorIdx].x].height === 0) {
    const p = pathCoords[sensorIdx];
    tiles[p.y][p.x].type = 'COLOR_BLUE';
  }

  // Mark final tile as GOAL
  const goal = pathCoords[pathCoords.length - 1];
  tiles[goal.y][goal.x] = { type: 'GOAL', height: 0 };

  // Compute initial direction facing first step
  const firstStep = pathCoords[1] || { x: 1, y: startY };
  const startDir: Direction =
    firstStep.x > 0 ? 'EAST' : firstStep.y < startY ? 'NORTH' : 'SOUTH';

  return {
    id: `daily-${dateKey}`,
    zoneId: 'daily',
    zoneName: 'Tantangan Harian',
    levelNumber: 0,
    difficulty: 'SEDANG',
    title: `Misi Harian ${dateKey}`,
    subtitle: 'Teka-Teki Prosedural Harian & Optimasi Loop',
    storyIntro: `[SINYAL HARIAN ${dateKey}] Stasiun satelit menghasilkan lintasan kalibrasi baru hari ini. Kumpulkan seluruh kristal energi dan capai Terminal Emas dengan blok sesingkat mungkin!`,
    conceptTitle: 'Efisiensi Algoritma & Optimasi Harian',
    conceptExplanation:
      'Gunakan kombinasi perulangan (Loop) dan subrutin F1 agar jumlah balok kode tetap ringkas di bawah batas 3 bintang.',
    realWorldCS:
      'Penerapan: Generasi peta prosedural (Procedural Level Generation) dan optimasi lintasan robot gudang otomatis.',
    hint: 'Amati pola belokan dan gundukan (+1m) di lintasan. Bungkus pola berulang ke Loop atau Fungsi F1.',
    gridWidth: size,
    gridHeight: size,
    tiles,
    startPos: { x: 0, y: startY },
    startDir,
    maxBlocksFor3Stars: Math.max(6, Math.ceil(pathCoords.length * 0.75)),
    allowedCommands: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'JUMP',
      'COLLECT',
      'REPEAT',
      'IF_COLOR',
      'IF_OBSTACLE',
      'CALL_F1',
    ],
    allowF1: true,
  };
}
