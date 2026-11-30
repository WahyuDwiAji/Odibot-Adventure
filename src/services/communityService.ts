import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  CommunityLevelFlatTile,
  CommunityLevelRecord,
  Direction,
  LevelDefinition,
  TileData,
  TileType,
} from '../types/game';

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

const VALID_TILES: readonly TileType[] = [
  'EMPTY',
  'PATH',
  'ELEVATED',
  'GOAL',
  'SWITCH',
  'HAZARD',
  'COLOR_BLUE',
  'COLOR_YELLOW',
  'PORTAL',
  'CHARGER',
];

function sanitizeTileType(t: unknown): TileType {
  return VALID_TILES.includes(t as TileType) ? (t as TileType) : 'EMPTY';
}

export function flattenGridTiles(tiles: TileData[][]): CommunityLevelFlatTile[] {
  const flat: CommunityLevelFlatTile[] = [];
  for (let y = 0; y < tiles.length; y++) {
    const row = tiles[y] || [];
    for (let x = 0; x < row.length; x++) {
      const cell = row[x];
      const item: CommunityLevelFlatTile = {
        x,
        y,
        type: sanitizeTileType(cell?.type),
        height: typeof cell?.height === 'number' ? Math.max(0, Math.min(2, cell.height)) : 0,
      };
      if (cell?.hasCrystal) item.hasCrystal = true;
      if (cell?.hasCrate) item.hasCrate = true;
      if (typeof cell?.portalPairId === 'number') item.portalPairId = cell.portalPairId;
      if (cell?.portalTarget) item.portalTarget = { x: cell.portalTarget.x, y: cell.portalTarget.y };
      if (cell?.switchTargetCoords && cell.switchTargetCoords.length > 0) {
        item.switchTargetCoords = cell.switchTargetCoords.map((c) => ({ x: c.x, y: c.y }));
      }
      flat.push(item);
    }
  }
  return flat;
}

export function unflattenGridTiles(
  gridSize: number,
  flat: CommunityLevelFlatTile[]
): TileData[][] {
  const grid: TileData[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => ({ type: 'EMPTY' as TileType, height: 0 }))
  );

  for (const t of flat) {
    if (t.y >= 0 && t.y < gridSize && t.x >= 0 && t.x < gridSize) {
      grid[t.y][t.x] = {
        type: sanitizeTileType(t.type),
        height: typeof t.height === 'number' ? t.height : 0,
        hasCrystal: Boolean(t.hasCrystal),
        hasCrate: Boolean(t.hasCrate),
        isHazardActive: t.type === 'HAZARD',
        portalPairId: t.portalPairId,
        portalTarget: t.portalTarget ? { ...t.portalTarget } : undefined,
        switchTargetCoords: t.switchTargetCoords
          ? t.switchTargetCoords.map((c) => ({ ...c }))
          : undefined,
      };
    }
  }
  return grid;
}

export function communityRecordToLevelDefinition(record: CommunityLevelRecord): LevelDefinition {
  return {
    id: `community-${record.id}`,
    zoneId: 'zone-community',
    zoneName: 'Galeri Komunitas Odibot',
    levelNumber: 1,
    difficulty: record.difficulty,
    title: record.title,
    subtitle: `Karya ${record.authorName} · ${record.fase.replace('_', ' ')}`,
    storyIntro: `Tantangan komunitas rancangan ${record.authorName}. Gunakan algoritma terbaikmu untuk mengumpulkan kristal dan mencapai Terminal Emas!`,
    conceptTitle: 'Kreasi Arena Komunitas',
    conceptExplanation:
      'Misi ini dirancang oleh sesama kreator di Galeri Komunitas Odibot Sandbox Hub.',
    hint: `Target efisiensi optimal: <= ${record.maxBlocksFor3Stars} balok instruksi.`,
    gridWidth: record.gridSize,
    gridHeight: record.gridSize,
    tiles: unflattenGridTiles(record.gridSize, record.tilesFlat),
    startPos: { ...record.startPos },
    startDir: record.startDir,
    maxBlocksFor3Stars: record.maxBlocksFor3Stars,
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

function mapDocToCommunityLevel(data: Record<string, unknown>): CommunityLevelRecord {
  const startRaw = (data.startPos as Record<string, unknown>) || { x: 0, y: 0 };
  const dirRaw = String(data.startDir || 'EAST');
  const startDir: Direction =
    dirRaw === 'NORTH' || dirRaw === 'SOUTH' || dirRaw === 'WEST' ? dirRaw : 'EAST';

  return {
    id: String(data.id || ''),
    authorUid: String(data.authorUid || ''),
    authorName: String(data.authorName || 'Kreator Odibot'),
    title: String(data.title || 'Arena Tanpa Judul'),
    difficulty:
      data.difficulty === 'MUDAH' || data.difficulty === 'SULIT' ? data.difficulty : 'SEDANG',
    fase:
      data.fase === 'FASE_C' || data.fase === 'FASE_E' ? data.fase : 'FASE_D',
    gridSize: typeof data.gridSize === 'number' ? data.gridSize : 5,
    startPos: {
      x: typeof startRaw.x === 'number' ? startRaw.x : 0,
      y: typeof startRaw.y === 'number' ? startRaw.y : 0,
    },
    startDir,
    maxBlocksFor3Stars:
      typeof data.maxBlocksFor3Stars === 'number' ? data.maxBlocksFor3Stars : 10,
    tilesFlat: Array.isArray(data.tilesFlat)
      ? (data.tilesFlat as CommunityLevelFlatTile[])
      : [],
    likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0,
    playsCount: typeof data.playsCount === 'number' ? data.playsCount : 0,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function publishCommunityLevel(params: {
  title: string;
  difficulty: 'MUDAH' | 'SEDANG' | 'SULIT';
  fase: 'FASE_C' | 'FASE_D' | 'FASE_E';
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  maxBlocksFor3Stars: number;
  tiles: TileData[][];
}): Promise<CommunityLevelRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk mempublikasikan arena ke Galeri Komunitas.');
  }

  const levelId = `lvl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const tilesFlat = flattenGridTiles(params.tiles);
  const path = `community_levels/${levelId}`;

  const payload = {
    id: levelId,
    authorUid: user.uid,
    authorName: (user.displayName || user.email?.split('@')[0] || 'Kreator Odibot').slice(0, 40),
    title: params.title.trim().slice(0, 60),
    difficulty: params.difficulty,
    fase: params.fase,
    gridSize: params.gridSize,
    startPos: { x: params.startPos.x, y: params.startPos.y },
    startDir: params.startDir,
    maxBlocksFor3Stars: Math.max(1, Math.min(60, Math.round(params.maxBlocksFor3Stars))),
    tilesFlat,
    likesCount: 0,
    playsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'community_levels', levelId), payload);
    await batch.commit();
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCommunityLevels(maxRows = 30): Promise<CommunityLevelRecord[]> {
  try {
    const q = query(
      collection(db, 'community_levels'),
      orderBy('likesCount', 'desc'),
      limit(maxRows)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToCommunityLevel(d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'community_levels');
  }
}

export async function checkUserLikedLevel(levelId: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) return false;
  const path = `community_levels/${levelId}/likes/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'community_levels', levelId, 'likes', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function toggleCommunityLevelLike(
  levelId: string,
  currentLikesCount: number,
  currentlyLiked: boolean
): Promise<{ liked: boolean; likesCount: number }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan masuk dengan akun Google untuk memberi suka (Like) pada karya komunitas.');
  }

  const levelRef = doc(db, 'community_levels', levelId);
  const likeRef = doc(db, 'community_levels', levelId, 'likes', user.uid);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    const nextCount = Math.max(0, currentLikesCount - 1);
    batch.delete(likeRef);
    batch.update(levelRef, {
      likesCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return { liked: false, likesCount: nextCount };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `community_levels/${levelId}/likes/${user.uid}`);
    }
  } else {
    const nextCount = currentLikesCount + 1;
    batch.set(likeRef, {
      uid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(levelRef, {
      likesCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return { liked: true, likesCount: nextCount };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `community_levels/${levelId}/likes/${user.uid}`);
    }
  }
}

export async function recordCommunityLevelPlay(
  levelId: string,
  currentPlaysCount: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  try {
    await updateDoc(doc(db, 'community_levels', levelId), {
      playsCount: currentPlaysCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Silent non-blocking play metric increment
  }
}

export async function deleteCommunityLevel(levelId: string): Promise<void> {
  const path = `community_levels/${levelId}`;
  try {
    await deleteDoc(doc(db, 'community_levels', levelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
