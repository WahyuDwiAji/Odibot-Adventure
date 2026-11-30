import { Direction, LevelDefinition, SandboxSavedMap, TileData } from '../types/game';

const STORAGE_KEY = 'odibot_saved_sandboxes_v1';
const SHARE_PREFIX = 'ODIBOT-MAP-v1:';

export function loadSavedSandboxMaps(): SandboxSavedMap[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SandboxSavedMap[]) : [];
  } catch {
    return [];
  }
}

export function saveSandboxMap(map: SandboxSavedMap): SandboxSavedMap[] {
  const existing = loadSavedSandboxMaps();
  const idx = existing.findIndex((m) => m.id === map.id);
  const next =
    idx >= 0
      ? existing.map((m) => (m.id === map.id ? map : m))
      : [map, ...existing].slice(0, 24);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function deleteSandboxMap(id: string): SandboxSavedMap[] {
  const next = loadSavedSandboxMaps().filter((m) => m.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function encodeSandboxMapShareCode(map: {
  name: string;
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  tiles: TileData[][];
  maxBlocksFor3Stars: number;
}): string {
  const payload = JSON.stringify(map);
  const encoded = btoa(unescape(encodeURIComponent(payload)));
  return `${SHARE_PREFIX}${encoded}`;
}

export function decodeSandboxMapShareCode(code: string): {
  name: string;
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  tiles: TileData[][];
  maxBlocksFor3Stars: number;
} | null {
  try {
    const trimmed = code.trim();
    const rawB64 = trimmed.startsWith(SHARE_PREFIX)
      ? trimmed.slice(SHARE_PREFIX.length)
      : trimmed;
    const json = decodeURIComponent(escape(atob(rawB64)));
    const parsed = JSON.parse(json);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.tiles) ||
      typeof parsed.gridSize !== 'number' ||
      !parsed.startPos ||
      !parsed.startDir
    ) {
      return null;
    }
    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Peta Impor',
      gridSize: Math.max(4, Math.min(7, parsed.gridSize)),
      startPos: parsed.startPos,
      startDir: parsed.startDir,
      tiles: parsed.tiles,
      maxBlocksFor3Stars:
        typeof parsed.maxBlocksFor3Stars === 'number'
          ? Math.max(3, Math.min(40, parsed.maxBlocksFor3Stars))
          : 10,
    };
  } catch {
    return null;
  }
}

export function buildLevelFromSandbox(params: {
  name: string;
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  tiles: TileData[][];
  maxBlocksFor3Stars: number;
}): LevelDefinition {
  const { name, gridSize, startPos, startDir, tiles, maxBlocksFor3Stars } = params;
  const customTiles: TileData[][] = tiles.map((row) =>
    row.map((t) => ({
      ...t,
      portalTarget: t.portalTarget ? { ...t.portalTarget } : undefined,
      switchTargetCoords: t.switchTargetCoords
        ? t.switchTargetCoords.map((c) => ({ ...c }))
        : undefined,
    }))
  );

  if (customTiles[startPos.y]?.[startPos.x]?.type === 'EMPTY') {
    customTiles[startPos.y][startPos.x] = { type: 'PATH', height: 0 };
  }

  let hasGoal = false;
  customTiles.forEach((row) => {
    row.forEach((t) => {
      if (t.type === 'GOAL') hasGoal = true;
    });
  });

  if (!hasGoal) {
    const gx = startPos.x === gridSize - 1 && startPos.y === gridSize - 1 ? 0 : gridSize - 1;
    const gy = startPos.x === gridSize - 1 && startPos.y === gridSize - 1 ? 0 : gridSize - 1;
    customTiles[gy][gx] = { type: 'GOAL', height: 0 };
  }

  return {
    id: 'sandbox-' + Date.now(),
    zoneId: 'custom',
    zoneName: 'Studio Kreatif',
    levelNumber: 99,
    title: name.trim() || 'Peta Kustom Buatanmu',
    subtitle: 'Tantangan Koding Desain Sendiri',
    storyIntro:
      'Ini adalah stasiun luar angkasa ciptaanmu sendiri! Tulis program koding (blok atau Python) untuk menyelesaikan tantangan ini.',
    conceptTitle: 'Kreativitas & Desain Game',
    conceptExplanation:
      'Membuat puzzle sendiri melatih pemahaman mendalam tentang batasan algoritma, saklar-sensor, dan kondisi kemenangan program.',
    hint: 'Perhatikan rute, saklar penghubung laser, dan susun balok atau Loop yang paling ringkas.',
    gridWidth: gridSize,
    gridHeight: gridSize,
    tiles: customTiles,
    startPos,
    startDir,
    maxBlocksFor3Stars,
    allowedCommands: [
      'MOVE_FORWARD',
      'TURN_LEFT',
      'TURN_RIGHT',
      'JUMP',
      'COLLECT',
      'TOGGLE_SWITCH',
      'REPEAT',
      'IF_COLOR',
      'IF_OBSTACLE',
      'CALL_F1',
      'CALL_F2',
    ],
    allowF1: true,
    allowF2: true,
  };
}
