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

const VERIFIED_SIGNATURES_KEY = 'odibot_verified_sandboxes_v1';

export function getSandboxMapSignature(params: {
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  tiles: TileData[][];
}): string {
  const { gridSize, startPos, startDir, tiles } = params;
  const compactTiles = tiles.map((row) =>
    row.map((t) => ({
      t: t.type,
      h: t.height,
      c: t.hasCrystal ? 1 : 0,
      k: t.hasCrate ? 1 : 0,
      p: t.portalPairId ?? 0,
      s: t.switchTargetCoords || undefined,
    }))
  );
  const raw = JSON.stringify({ gridSize, startPos, startDir, compactTiles });
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `sbx-${gridSize}-${(hash >>> 0).toString(36)}`;
}

export function isSandboxSignatureVerified(signature: string): boolean {
  try {
    const raw = localStorage.getItem(VERIFIED_SIGNATURES_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.includes(signature);
  } catch {
    return false;
  }
}

export function markSandboxSignatureVerified(signature: string): void {
  if (!signature) return;
  try {
    const raw = localStorage.getItem(VERIFIED_SIGNATURES_KEY);
    const prev = raw ? (JSON.parse(raw) as unknown[]) : [];
    const list = Array.isArray(prev)
      ? prev.filter((x): x is string => typeof x === 'string' && x !== signature)
      : [];
    list.unshift(signature);
    localStorage.setItem(VERIFIED_SIGNATURES_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {}
}

export interface SandboxSolvabilityResult {
  solvable: boolean;
  hasGoal: boolean;
  reachableGoal: boolean;
  totalCrystals: number;
  reachableCrystals: number;
  hasDynamicObstacles: boolean;
  reason: string;
  signature: string;
}

export function validateSandboxSolvability(params: {
  gridSize: number;
  startPos: { x: number; y: number };
  startDir?: Direction;
  tiles: TileData[][];
}): SandboxSolvabilityResult {
  const { gridSize, startPos, startDir = 'EAST', tiles } = params;
  const signature = getSandboxMapSignature({ gridSize, startPos, startDir, tiles });

  const startTile = tiles[startPos.y]?.[startPos.x];
  let hasGoal = false;
  let totalCrystals = 0;
  let hasDynamicObstacles = false;
  const goalCoords: Array<{ x: number; y: number }> = [];
  const crystalCoords: Array<{ x: number; y: number }> = [];

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const t = tiles[y]?.[x];
      if (!t) continue;
      if (t.type === 'GOAL') {
        hasGoal = true;
        goalCoords.push({ x, y });
      }
      if (t.hasCrystal) {
        totalCrystals++;
        crystalCoords.push({ x, y });
      }
      if (t.hasCrate || (t.type === 'HAZARD' && t.isHazardActive !== false)) {
        hasDynamicObstacles = true;
      }
    }
  }

  if (!startTile || startTile.type === 'EMPTY') {
    return {
      solvable: false,
      hasGoal,
      reachableGoal: false,
      totalCrystals,
      reachableCrystals: 0,
      hasDynamicObstacles,
      reason: 'Posisi awal Robot berdiri di atas jurang kosong. Letakkan ubin di posisi mulai.',
      signature,
    };
  }

  if (!hasGoal) {
    return {
      solvable: false,
      hasGoal: false,
      reachableGoal: false,
      totalCrystals,
      reachableCrystals: 0,
      hasDynamicObstacles,
      reason: 'Belum ada Terminal Emas (GOAL) di arena. Tambahkan minimal 1 Terminal Emas.',
      signature,
    };
  }

  // Multi-wave BFS: switches deactivate linked hazards (or all hazards if unlinked)
  const unlockedHazards = new Set<string>();
  const activatedSwitches = new Set<string>();
  let visited = new Set<string>();

  for (let pass = 0; pass < 6; pass++) {
    const queue: Array<{ x: number; y: number }> = [{ x: startPos.x, y: startPos.y }];
    visited = new Set<string>([`${startPos.x},${startPos.y}`]);
    let unlockedNewHazard = false;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      const curTile = tiles[cur.y]?.[cur.x];
      if (!curTile) continue;

      if (curTile.type === 'SWITCH') {
        const swKey = `${cur.x},${cur.y}`;
        if (!activatedSwitches.has(swKey)) {
          activatedSwitches.add(swKey);
          if (curTile.switchTargetCoords && curTile.switchTargetCoords.length > 0) {
            curTile.switchTargetCoords.forEach((tc) => {
              const hk = `${tc.x},${tc.y}`;
              if (!unlockedHazards.has(hk)) {
                unlockedHazards.add(hk);
                unlockedNewHazard = true;
              }
            });
          } else {
            for (let hy = 0; hy < gridSize; hy++) {
              for (let hx = 0; hx < gridSize; hx++) {
                if (tiles[hy]?.[hx]?.type === 'HAZARD') {
                  const hk = `${hx},${hy}`;
                  if (!unlockedHazards.has(hk)) {
                    unlockedHazards.add(hk);
                    unlockedNewHazard = true;
                  }
                }
              }
            }
          }
        }
      }

      // Portal jump edge
      if (curTile.type === 'PORTAL') {
        if (curTile.portalTarget) {
          const pk = `${curTile.portalTarget.x},${curTile.portalTarget.y}`;
          const pt = tiles[curTile.portalTarget.y]?.[curTile.portalTarget.x];
          if (pt && pt.type !== 'EMPTY' && !visited.has(pk)) {
            visited.add(pk);
            queue.push({ ...curTile.portalTarget });
          }
        } else {
          const pid = curTile.portalPairId ?? 1;
          for (let py = 0; py < gridSize; py++) {
            for (let px = 0; px < gridSize; px++) {
              if (px === cur.x && py === cur.y) continue;
              const cand = tiles[py]?.[px];
              if (cand?.type === 'PORTAL' && (cand.portalPairId ?? 1) === pid) {
                const pk = `${px},${py}`;
                if (!visited.has(pk)) {
                  visited.add(pk);
                  queue.push({ x: px, y: py });
                }
              }
            }
          }
        }
      }

      // 4-neighbor steps (including ±1 elevation jump)
      const dirs = [
        { dx: 1, dy: 0 },
        { dx: -1, dy: 0 },
        { dx: 0, dy: 1 },
        { dx: 0, dy: -1 },
      ];
      for (const d of dirs) {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        if (nx < 0 || nx >= gridSize || ny < 0 || ny >= gridSize) continue;
        const nk = `${nx},${ny}`;
        if (visited.has(nk)) continue;
        const nt = tiles[ny]?.[nx];
        if (!nt || nt.type === 'EMPTY') continue;
        if (Math.abs(nt.height - curTile.height) > 1) continue;
        if (nt.type === 'HAZARD' && nt.isHazardActive !== false && !unlockedHazards.has(nk)) {
          continue;
        }
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }

    if (!unlockedNewHazard) break;
  }

  const reachableGoal = goalCoords.some((g) => visited.has(`${g.x},${g.y}`));
  const reachableCrystals = crystalCoords.filter((c) => visited.has(`${c.x},${c.y}`)).length;

  if (!reachableGoal) {
    return {
      solvable: false,
      hasGoal: true,
      reachableGoal: false,
      totalCrystals,
      reachableCrystals,
      hasDynamicObstacles,
      reason:
        'Terminal Emas tidak dapat dijangkau dari posisi awal (terhalang jurang, tebing >1m, atau laser tanpa saklar aktif).',
      signature,
    };
  }

  if (reachableCrystals < totalCrystals) {
    return {
      solvable: false,
      hasGoal: true,
      reachableGoal: true,
      totalCrystals,
      reachableCrystals,
      hasDynamicObstacles,
      reason: `${totalCrystals - reachableCrystals} Kristal Energi terputus dari jalur robot dan tidak dapat diambil.`,
      signature,
    };
  }

  return {
    solvable: true,
    hasGoal: true,
    reachableGoal: true,
    totalCrystals,
    reachableCrystals,
    hasDynamicObstacles,
    reason: 'Jalur menuju semua kristal & Terminal Emas terhubung dan valid!',
    signature,
  };
}
