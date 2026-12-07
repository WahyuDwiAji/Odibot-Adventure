import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CommunityLevelRecord,
  Direction,
  LevelDefinition,
  SandboxSavedMap,
  TileData,
  UserProgress,
} from '../types/game';
import { sounds } from '../utils/audio';
import {
  buildLevelFromSandbox,
  decodeSandboxMapShareCode,
  deleteSandboxMap,
  encodeSandboxMapShareCode,
  isSandboxSignatureVerified,
  loadSavedSandboxMaps,
  saveSandboxMap,
  validateSandboxSolvability,
} from '../utils/sandboxStorage';
import {
  checkUserLikedLevel,
  communityRecordToLevelDefinition,
  deleteCommunityLevel,
  fetchCommunityLevels,
  publishCommunityLevel,
  recordCommunityLevelPlay,
  toggleCommunityLevelLike,
} from '../services/communityService';
import { auth } from '../firebase';
import { OdibotModeIcon, SandboxBrushId, SandboxTileIcon } from './OdibotIcons';
import {
  AlertTriangle,
  BookOpen,
  Check,
  FolderOpen,
  Globe,
  Heart,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';

interface SandboxEditorProps {
  userProgress?: UserProgress;
  colorblindMode?: boolean;
  onPlayCustomLevel: (level: LevelDefinition) => void;
  onClose: () => void;
  onOpenTutorial?: () => void;
}

type BrushTool =
  | 'PATH'
  | 'ELEVATED_1'
  | 'ELEVATED_2'
  | 'GOAL'
  | 'CRYSTAL'
  | 'CRATE'
  | 'PORTAL'
  | 'CHARGER'
  | 'SWITCH'
  | 'HAZARD'
  | 'BLUE_SENSOR'
  | 'YELLOW_SENSOR'
  | 'START_ROBOT'
  | 'LINK_SWITCH'
  | 'ERASE';

export const SandboxEditor: React.FC<SandboxEditorProps> = ({
  userProgress,
  colorblindMode = false,
  onPlayCustomLevel,
  onClose,
  onOpenTutorial,
}) => {
  const [editorTab, setEditorTab] = useState<'EDITOR' | 'COMMUNITY'>('EDITOR');
  const [mapId, setMapId] = useState<string>(() => `map-${Date.now()}`);
  const [mapName, setMapName] = useState<string>('Misi Labirin Kustom');
  const [maxBlocksFor3Stars, setMaxBlocksFor3Stars] = useState<number>(10);
  const [gridSize, setGridSize] = useState<number>(5);
  const [activeBrush, setActiveBrush] = useState<BrushTool>('PATH');
  const [startPos, setStartPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [startDir, setStartDir] = useState<Direction>('EAST');

  // Switch -> Laser pairing state
  const [selectedSwitchCoord, setSelectedSwitchCoord] = useState<{ x: number; y: number } | null>(
    null
  );

  // Saved maps & share code drawer
  const [savedMaps, setSavedMaps] = useState<SandboxSavedMap[]>(() => loadSavedSandboxMaps());
  const [showManageDrawer, setShowManageDrawer] = useState(false);
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  // Community Hub state
  const [showPublishBar, setShowPublishBar] = useState(false);
  const [publishDifficulty, setPublishDifficulty] = useState<'MUDAH' | 'SEDANG' | 'SULIT'>('SEDANG');
  const [publishFase, setPublishFase] = useState<'FASE_C' | 'FASE_D' | 'FASE_E'>('FASE_D');
  const [isPublishing, setIsPublishing] = useState(false);
  const [communityLevels, setCommunityLevels] = useState<CommunityLevelRecord[]>([]);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [communityLoading, setCommunityLoading] = useState(false);
  const [communityError, setCommunityError] = useState<string | null>(null);
  const [filterFase, setFilterFase] = useState<'ALL' | 'FASE_C' | 'FASE_D' | 'FASE_E'>('ALL');
  const [filterDiff, setFilterDiff] = useState<'ALL' | 'MUDAH' | 'SEDANG' | 'SULIT'>('ALL');
  const [busyCommunityId, setBusyCommunityId] = useState<string | null>(null);

  const createEmptyGrid = (size: number): TileData[][] => {
    return Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => {
        if (x === 0 && y === 0) return { type: 'PATH', height: 0 };
        if (x === size - 1 && y === size - 1) return { type: 'GOAL', height: 0 };
        return { type: 'PATH', height: 0 };
      })
    );
  };

  const [tiles, setTiles] = useState<TileData[][]>(() => createEmptyGrid(5));

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3200);
  };

  const loadCommunityGallery = useCallback(async () => {
    setCommunityLoading(true);
    setCommunityError(null);
    try {
      const list = await fetchCommunityLevels(30);
      setCommunityLevels(list);
      if (auth.currentUser) {
        const entries = await Promise.all(
          list.slice(0, 20).map(async (lvl) => [lvl.id, await checkUserLikedLevel(lvl.id).catch(() => false)] as const)
        );
        setLikedIds(Object.fromEntries(entries));
      }
    } catch (err) {
      setCommunityError(
        err instanceof Error ? err.message : 'Gagal memuat Galeri Komunitas dari Firebase.'
      );
    } finally {
      setCommunityLoading(false);
    }
  }, []);

  useEffect(() => {
    if (editorTab === 'COMMUNITY' && communityLevels.length === 0 && !communityLoading) {
      void loadCommunityGallery();
    }
  }, [editorTab, communityLevels.length, communityLoading, loadCommunityGallery]);

  const filteredCommunityLevels = useMemo(() => {
    return communityLevels.filter((lvl) => {
      if (filterFase !== 'ALL' && lvl.fase !== filterFase) return false;
      if (filterDiff !== 'ALL' && lvl.difficulty !== filterDiff) return false;
      return true;
    });
  }, [communityLevels, filterFase, filterDiff]);

  // Index switches & which hazards they link to for clear tile badges
  const switchLinkIndex = useMemo(() => {
    const switchNumByKey = new Map<string, number>();
    const linkedByHazardKey = new Map<string, number[]>();
    let counter = 1;

    tiles.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell.type === 'SWITCH') {
          const num = counter++;
          switchNumByKey.set(`${x},${y}`, num);
          (cell.switchTargetCoords || []).forEach((t) => {
            const hKey = `${t.x},${t.y}`;
            const arr = linkedByHazardKey.get(hKey) || [];
            arr.push(num);
            linkedByHazardKey.set(hKey, arr);
          });
        }
      });
    });
    return { switchNumByKey, linkedByHazardKey };
  }, [tiles]);

  const handleSizeChange = (newSize: number) => {
    sounds.playClick();
    setGridSize(newSize);
    setTiles(createEmptyGrid(newSize));
    setStartPos({ x: 0, y: 0 });
    setSelectedSwitchCoord(null);
  };

  const handleCellClick = (x: number, y: number) => {
    sounds.playClick();

    if (activeBrush === 'LINK_SWITCH') {
      const clicked = tiles[y]?.[x];
      if (!clicked) return;

      if (clicked.type === 'SWITCH') {
        setSelectedSwitchCoord({ x, y });
        showToast(`Saklar (${x},${y}) dipilih — klik Laser Merah untuk menghubungkan.`);
        return;
      }

      if (clicked.type === 'HAZARD' && selectedSwitchCoord) {
        setTiles((prev) => {
          const copy = prev.map((row) =>
            row.map((t) => ({
              ...t,
              switchTargetCoords: t.switchTargetCoords
                ? t.switchTargetCoords.map((c) => ({ ...c }))
                : undefined,
            }))
          );
          const sw = copy[selectedSwitchCoord.y]?.[selectedSwitchCoord.x];
          if (!sw || sw.type !== 'SWITCH') return prev;
          const targets = sw.switchTargetCoords || [];
          const exists = targets.some((c) => c.x === x && c.y === y);
          sw.switchTargetCoords = exists
            ? targets.filter((c) => !(c.x === x && c.y === y))
            : [...targets, { x, y }];
          return copy;
        });
        showToast('Hubungan Saklar ↔ Laser diperbarui.');
        return;
      }

      showToast('Pilih ubin Saklar Hijau dulu, lalu klik Laser Merah targetnya.');
      return;
    }

    if (activeBrush === 'START_ROBOT') {
      setStartPos({ x, y });
      setTiles((prev) => {
        const copy = prev.map((row) => row.map((t) => ({ ...t })));
        if (copy[y][x].type === 'EMPTY') {
          copy[y][x] = { type: 'PATH', height: 0 };
        }
        return copy;
      });
      return;
    }

    setTiles((prev) => {
      const copy: TileData[][] = prev.map((row) =>
        row.map((t) => ({
          ...t,
          portalTarget: t.portalTarget ? { ...t.portalTarget } : undefined,
          switchTargetCoords: t.switchTargetCoords
            ? t.switchTargetCoords.map((c) => ({ ...c }))
            : undefined,
        }))
      );
      const cell = copy[y][x];

      switch (activeBrush) {
        case 'PATH':
          copy[y][x] = { type: 'PATH', height: 0 };
          break;
        case 'ELEVATED_1':
          copy[y][x] = { type: 'ELEVATED', height: 1 };
          break;
        case 'ELEVATED_2':
          copy[y][x] = { type: 'ELEVATED', height: 2 };
          break;
        case 'GOAL':
          copy[y][x] = { type: 'GOAL', height: cell.height };
          break;
        case 'CRYSTAL':
          copy[y][x] = { ...cell, hasCrystal: !cell.hasCrystal };
          break;
        case 'CRATE':
          if (cell.type === 'EMPTY') {
            copy[y][x] = { type: 'PATH', height: 0, hasCrate: true };
          } else {
            copy[y][x] = { ...cell, hasCrate: !cell.hasCrate };
          }
          break;
        case 'PORTAL': {
          if (cell.type === 'PORTAL') {
            if ((cell.portalPairId ?? 1) === 1) {
              copy[y][x] = { type: 'PORTAL', height: cell.height, portalPairId: 2 };
            } else {
              copy[y][x] = { type: 'PATH', height: cell.height };
            }
          } else {
            let pair1Count = 0;
            copy.forEach((r) =>
              r.forEach((c) => {
                if (c.type === 'PORTAL' && (c.portalPairId ?? 1) === 1) pair1Count++;
              })
            );
            copy[y][x] = {
              type: 'PORTAL',
              height: cell.height,
              portalPairId: pair1Count < 2 ? 1 : 2,
            };
          }
          break;
        }
        case 'CHARGER':
          copy[y][x] = { type: 'CHARGER', height: cell.height, isChargerUsed: false };
          break;
        case 'SWITCH':
          copy[y][x] = {
            type: 'SWITCH',
            height: cell.height,
            isSwitchActive: false,
            switchTargetCoords: cell.switchTargetCoords || [],
          };
          setSelectedSwitchCoord({ x, y });
          break;
        case 'HAZARD':
          copy[y][x] = { type: 'HAZARD', height: cell.height, isHazardActive: true };
          break;
        case 'BLUE_SENSOR':
          copy[y][x] = { type: 'COLOR_BLUE', height: cell.height };
          break;
        case 'YELLOW_SENSOR':
          copy[y][x] = { type: 'COLOR_YELLOW', height: cell.height };
          break;
        case 'ERASE':
          if (startPos.x === x && startPos.y === y) {
            copy[y][x] = { type: 'PATH', height: 0 };
          } else {
            copy[y][x] = { type: 'EMPTY', height: 0 };
          }
          break;
      }
      return copy;
    });
  };

  const handleSaveCurrentMap = () => {
    sounds.playCollect();
    const record: SandboxSavedMap = {
      id: mapId,
      name: mapName.trim() || 'Peta Kustom',
      gridSize,
      startPos,
      startDir,
      tiles,
      maxBlocksFor3Stars,
      updatedAt: new Date().toLocaleDateString('id-ID'),
    };
    const next = saveSandboxMap(record);
    setSavedMaps(next);
    showToast(`Peta "${record.name}" tersimpan!`);
  };

  const handleLoadSavedMap = (m: SandboxSavedMap) => {
    sounds.playClick();
    setMapId(m.id);
    setMapName(m.name);
    setGridSize(m.gridSize);
    setStartPos(m.startPos);
    setStartDir(m.startDir);
    setTiles(m.tiles);
    setMaxBlocksFor3Stars(m.maxBlocksFor3Stars || 10);
    setSelectedSwitchCoord(null);
    setShowManageDrawer(false);
    showToast(`Peta "${m.name}" dimuat ke kanvas.`);
  };

  const handleCopyShareCode = () => {
    sounds.playClick();
    const code = encodeSandboxMapShareCode({
      name: mapName.trim() || 'Peta Kustom',
      gridSize,
      startPos,
      startDir,
      tiles,
      maxBlocksFor3Stars,
    });
    try {
      navigator.clipboard?.writeText(code)?.catch(() => {});
    } catch {}
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
    showToast('Kode berbagi peta disalin ke clipboard!');
  };

  const handleImportCode = () => {
    sounds.playClick();
    const decoded = decodeSandboxMapShareCode(shareCodeInput);
    if (!decoded) {
      showToast('Kode peta tidak valid. Pastikan kode ODIBOT-MAP-v1 disalin utuh.');
      return;
    }
    setMapId(`map-${Date.now()}`);
    setMapName(decoded.name);
    setGridSize(decoded.gridSize);
    setStartPos(decoded.startPos);
    setStartDir(decoded.startDir);
    setTiles(decoded.tiles);
    setMaxBlocksFor3Stars(decoded.maxBlocksFor3Stars);
    setSelectedSwitchCoord(null);
    setShareCodeInput('');
    setShowManageDrawer(false);
    showToast(`Peta impor "${decoded.name}" siap dimainkan!`);
  };

  const solvability = useMemo(
    () =>
      validateSandboxSolvability({
        gridSize,
        startPos,
        startDir,
        tiles,
      }),
    [gridSize, startPos, startDir, tiles]
  );

  const isPlaytestVerified = useMemo(
    () => isSandboxSignatureVerified(solvability.signature),
    [solvability.signature]
  );

  const canPublishArena =
    solvability.solvable && (!solvability.hasDynamicObstacles || isPlaytestVerified);

  const handlePublishToCommunity = async () => {
    sounds.playClick();
    if (!auth.currentUser) {
      showToast('Masuk dengan akun Google terlebih dahulu untuk mempublikasikan arena.');
      return;
    }
    if (!solvability.solvable) {
      showToast(`Tidak bisa publikasi: ${solvability.reason}`);
      return;
    }
    if (solvability.hasDynamicObstacles && !isPlaytestVerified) {
      showToast(
        'Arena memiliki Peti Dorong / Laser! Klik "Uji & Mainkan" dan selesaikan 1× untuk memverifikasi kelayakan.'
      );
      return;
    }
    const cleanTitle = (mapName.trim() || 'Arena Kustom Odibot').trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 60) {
      showToast('Judul arena harus terdiri dari 3 hingga 60 karakter.');
      return;
    }
    setIsPublishing(true);
    try {
      const created = await publishCommunityLevel({
        title: cleanTitle,
        difficulty: publishDifficulty,
        fase: publishFase,
        gridSize,
        startPos,
        startDir,
        maxBlocksFor3Stars,
        tiles,
      });
      setCommunityLevels((prev) => [created, ...prev]);
      setShowPublishBar(false);
      showToast(`"${created.title}" berhasil dipublikasikan ke Galeri Komunitas!`);
      setEditorTab('COMMUNITY');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mempublikasikan arena ke Komunitas.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleToggleLikeCommunity = async (record: CommunityLevelRecord) => {
    sounds.playClick();
    if (busyCommunityId) return;
    setBusyCommunityId(record.id);
    try {
      const isLiked = Boolean(likedIds[record.id]);
      const res = await toggleCommunityLevelLike(record.id, record.likesCount, isLiked);
      setLikedIds((prev) => ({ ...prev, [record.id]: res.liked }));
      setCommunityLevels((prev) =>
        prev.map((c) => (c.id === record.id ? { ...c, likesCount: res.likesCount } : c))
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Silakan masuk Google untuk Like.');
    } finally {
      setBusyCommunityId(null);
    }
  };

  const handleDeleteCommunity = async (record: CommunityLevelRecord) => {
    sounds.playClick();
    if (busyCommunityId) return;
    setBusyCommunityId(record.id);
    try {
      await deleteCommunityLevel(record.id);
      setCommunityLevels((prev) => prev.filter((c) => c.id !== record.id));
      showToast(`Peta "${record.title}" dihapus dari Galeri.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus peta.');
    } finally {
      setBusyCommunityId(null);
    }
  };

  const handlePlayCommunity = (record: CommunityLevelRecord) => {
    sounds.playVictory();
    void recordCommunityLevelPlay(record.id, record.playsCount);
    onPlayCustomLevel(communityRecordToLevelDefinition(record));
  };

  const handleStartPlay = () => {
    sounds.playVictory();
    const customLevel = buildLevelFromSandbox({
      name: mapName,
      gridSize,
      startPos,
      startDir,
      tiles,
      maxBlocksFor3Stars,
    });
    onPlayCustomLevel(customLevel);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="game-panel relative w-full max-w-4xl rounded-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-800 bg-slate-950/75 gap-2 shrink-0">
          <div className="flex items-center gap-2.5 text-amber-400 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
              <OdibotModeIcon name="SANDBOX" className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold font-display text-white truncate">
                Studio Kreatif Sandbox
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Gambar rute, peti dorong, portal, charger, &amp; jelajahi Galeri Komunitas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <div className="flex items-center p-0.5 rounded-xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setEditorTab('EDITOR');
                }}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors ${
                  editorTab === 'EDITOR'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Editor Arena
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setEditorTab('COMMUNITY');
                }}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-bold flex items-center gap-1 transition-colors ${
                  editorTab === 'COMMUNITY'
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Galeri Komunitas</span>
              </button>
            </div>

            {editorTab === 'EDITOR' && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowManageDrawer((v) => !v);
                }}
                className={`min-h-[38px] px-2.5 sm:px-3 flex items-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  showManageDrawer
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-200'
                }`}
                title="Kelola Peta Tersimpan & Kode Bagikan"
              >
                <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Koleksi ({savedMaps.length})</span>
              </button>
            )}

            {onOpenTutorial && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onOpenTutorial();
                }}
                className="min-h-[38px] px-2.5 sm:px-3 flex items-center gap-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 text-xs font-semibold transition-colors"
                title="Buka Tutorial Koding Interaktif"
              >
                <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="hidden sm:inline">Tutorial</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {editorTab === 'COMMUNITY' ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-950">
            <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <select
                  value={filterFase}
                  onChange={(e) => setFilterFase(e.target.value as 'ALL' | 'FASE_C' | 'FASE_D' | 'FASE_E')}
                  className="min-h-[34px] px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-semibold"
                >
                  <option value="ALL">Semua Fase</option>
                  <option value="FASE_C">Fase C (SD)</option>
                  <option value="FASE_D">Fase D (SMP)</option>
                  <option value="FASE_E">Fase E (SMA)</option>
                </select>
                <select
                  value={filterDiff}
                  onChange={(e) => setFilterDiff(e.target.value as 'ALL' | 'MUDAH' | 'SEDANG' | 'SULIT')}
                  className="min-h-[34px] px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-semibold"
                >
                  <option value="ALL">Semua Tingkat</option>
                  <option value="MUDAH">Mudah</option>
                  <option value="SEDANG">Sedang</option>
                  <option value="SULIT">Sulit</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                {statusNotice && (
                  <span className="text-[11px] text-emerald-300 font-semibold">{statusNotice}</span>
                )}
                <button
                  type="button"
                  onClick={() => void loadCommunityGallery()}
                  disabled={communityLoading}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${communityLoading ? 'animate-spin' : ''}`} />
                  <span>Muat Ulang</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {communityLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-cyan-300 text-xs font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat arena kreasi komunitas...</span>
                </div>
              ) : communityError ? (
                <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                  {communityError}
                </div>
              ) : filteredCommunityLevels.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs space-y-2 border border-dashed border-slate-800 rounded-2xl">
                  <Globe className="w-8 h-8 text-cyan-400/60 mx-auto" />
                  <p>Belum ada arena komunitas yang cocok dengan filter ini.</p>
                  <p className="text-slate-500">
                    Jadilah yang pertama! Rancang peta di Editor Arena lalu klik <strong>Publikasikan</strong>.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredCommunityLevels.map((rec) => {
                    const isOwner = auth.currentUser?.uid === rec.authorUid;
                    const isLiked = Boolean(likedIds[rec.id]);
                    return (
                      <div
                        key={rec.id}
                        className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 transition-colors flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold text-white leading-snug">{rec.title}</h3>
                            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono text-amber-300 shrink-0">
                              {rec.gridSize}×{rec.gridSize}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span>Oleh <strong className="text-cyan-300">{rec.authorName}</strong></span>
                            <span>·</span>
                            <span className="px-1.5 py-0.2 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/30 font-mono text-[10px]">
                              {rec.fase.replace('_', ' ')}
                            </span>
                            <span className="px-1.5 py-0.2 rounded bg-amber-950/80 text-amber-300 border border-amber-500/30 font-mono text-[10px]">
                              {rec.difficulty}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                          <div className="flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleToggleLikeCommunity(rec)}
                              disabled={busyCommunityId === rec.id}
                              className={`min-h-[34px] px-2.5 py-1 rounded-lg border flex items-center gap-1 text-xs font-semibold transition-colors ${
                                isLiked
                                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-rose-300'
                              }`}
                              title="Beri Suka"
                            >
                              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
                              <span className="font-mono">{rec.likesCount}</span>
                            </button>
                            <span className="text-[11px] font-mono text-slate-400">
                              ▶ {rec.playsCount}x
                            </span>
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteCommunity(rec)}
                                disabled={busyCommunityId === rec.id}
                                className="min-h-[34px] min-w-[34px] p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 flex items-center justify-center"
                                title="Hapus arena milikmu"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handlePlayCommunity(rec)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Mainkan</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Save / Share Drawer */}
            {showManageDrawer && (
              <div className="p-3 sm:p-4 bg-slate-950 border-b border-slate-800 space-y-3 shrink-0 max-h-56 overflow-y-auto">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={shareCodeInput}
                    onChange={(e) => setShareCodeInput(e.target.value)}
                    placeholder="Tempel kode peta ODIBOT-MAP-v1:... untuk impor"
                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={handleImportCode}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs whitespace-nowrap"
                  >
                    Impor Kode Peta
                  </button>
                </div>

                {savedMaps.length === 0 ? (
                  <div className="text-xs text-slate-400 py-1">
                    Belum ada peta tersimpan. Klik <strong>Simpan</strong> di bagian bawah untuk menyimpan desainmu.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {savedMaps.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{m.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {m.gridSize}×{m.gridSize} · Maks {m.maxBlocksFor3Stars} balok · {m.updatedAt}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadSavedMap(m)}
                            className="px-2.5 py-1 min-h-[32px] rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-[11px]"
                          >
                            Muat
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setSavedMaps(deleteSandboxMap(m.id));
                            }}
                            className="p-1.5 min-h-[32px] min-w-[32px] rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 flex items-center justify-center"
                            title="Hapus peta"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Publish to Community Bar */}
            {showPublishBar && (
              <div className="p-3 sm:p-4 bg-indigo-950/60 border-b border-indigo-500/40 space-y-2.5 text-xs shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-indigo-200">Publikasikan &ldquo;{mapName}&rdquo;:</span>
                    <select
                      value={publishFase}
                      onChange={(e) => setPublishFase(e.target.value as 'FASE_C' | 'FASE_D' | 'FASE_E')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    >
                      <option value="FASE_C">Fase C (SD)</option>
                      <option value="FASE_D">Fase D (SMP)</option>
                      <option value="FASE_E">Fase E (SMA)</option>
                    </select>
                    <select
                      value={publishDifficulty}
                      onChange={(e) => setPublishDifficulty(e.target.value as 'MUDAH' | 'SEDANG' | 'SULIT')}
                      className="min-h-[34px] px-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                    >
                      <option value="MUDAH">Mudah</option>
                      <option value="SEDANG">Sedang</option>
                      <option value="SULIT">Sulit</option>
                    </select>
                    {!userProgress?.userProfile && (
                      <span className="text-[11px] text-amber-300">
                        (Perlu masuk akun Google di menu Profil)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePublishToCommunity()}
                      disabled={isPublishing || !canPublishArena}
                      className="min-h-[34px] px-3.5 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {isPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                      <span>Kirim ke Galeri</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPublishBar(false)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                    >
                      Batal
                    </button>
                  </div>
                </div>

                {/* Live Solvability Check Banner */}
                <div
                  className={`px-3 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                    !solvability.solvable
                      ? 'bg-rose-950/75 border-rose-500/45 text-rose-200'
                      : isPlaytestVerified
                      ? 'bg-emerald-950/70 border-emerald-500/45 text-emerald-200'
                      : solvability.hasDynamicObstacles
                      ? 'bg-amber-950/70 border-amber-500/45 text-amber-200'
                      : 'bg-cyan-950/70 border-cyan-500/45 text-cyan-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {!solvability.solvable || (solvability.hasDynamicObstacles && !isPlaytestVerified) ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {!solvability.solvable
                        ? solvability.reason
                        : isPlaytestVerified
                        ? 'Terverifikasi Menang & Siap Publikasi!'
                        : solvability.hasDynamicObstacles
                        ? 'Peta memiliki Peti/Laser — klik "Uji & Mainkan" dan menangkan 1× sebelum publikasi.'
                        : `${solvability.reason} (${solvability.reachableCrystals} kristal terhubung)`}
                    </span>
                  </div>
                  {solvability.solvable && !isPlaytestVerified && (
                    <button
                      type="button"
                      onClick={handleStartPlay}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[10px] shrink-0"
                    >
                      Uji Sekarang →
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Map Name + Grid Size + Direction + Target Stars */}
            <div className="p-3 sm:p-4 bg-slate-950/40 border-b border-slate-800 space-y-2.5 shrink-0">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                <input
                  type="text"
                  value={mapName}
                  onChange={(e) => setMapName(e.target.value)}
                  placeholder="Nama Peta Sandbox"
                  className="sm:col-span-6 min-h-[36px] px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-semibold focus:outline-none focus:border-cyan-500"
                />
                <div className="sm:col-span-6 flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">Ukuran:</span>
                    {[4, 5, 6].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleSizeChange(s)}
                        className={`px-2 py-1 min-h-[32px] rounded-lg font-mono font-bold transition-colors ${
                          gridSize === s
                            ? 'bg-cyan-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {s}x{s}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-1.5 text-slate-400">
                    <span>3★ Maks:</span>
                    <input
                      type="number"
                      min={3}
                      max={40}
                      value={maxBlocksFor3Stars}
                      onChange={(e) =>
                        setMaxBlocksFor3Stars(Math.max(3, Math.min(40, Number(e.target.value) || 10)))
                      }
                      className="w-14 min-h-[32px] px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-center"
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-400">Arah Awal:</span>
                  {(['EAST', 'SOUTH', 'WEST', 'NORTH'] as Direction[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setStartDir(d);
                      }}
                      className={`px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-mono transition-colors ${
                        startDir === d
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {d === 'EAST' ? 'Timur' : d === 'SOUTH' ? 'Selatan' : d === 'WEST' ? 'Barat' : 'Utara'}
                    </button>
                  ))}
                </div>

                {statusNotice && (
                  <span className="text-[11px] font-semibold text-emerald-300 truncate">
                    {statusNotice}
                  </span>
                )}
              </div>

              {/* Brush Selector Buttons */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-[11px] sm:text-xs">
                {[
                  { id: 'START_ROBOT', label: 'Robot Mulai', color: 'bg-cyan-600 text-white' },
                  { id: 'PATH', label: 'Ubin Biasa', color: 'bg-slate-700 text-white' },
                  { id: 'ELEVATED_1', label: 'Tebing (+1m)', color: 'bg-blue-700 text-white' },
                  { id: 'ELEVATED_2', label: 'Tebing (+2m)', color: 'bg-indigo-700 text-white' },
                  { id: 'CRYSTAL', label: 'Kristal Energi', color: 'bg-amber-600 text-white' },
                  { id: 'CRATE', label: 'Peti Dorong', color: 'bg-orange-700 text-white' },
                  { id: 'PORTAL', label: 'Portal P1/P2', color: 'bg-violet-600 text-white' },
                  { id: 'CHARGER', label: 'Charger (+4)', color: 'bg-lime-600 text-slate-950 font-bold' },
                  { id: 'GOAL', label: 'Terminal Emas', color: 'bg-yellow-500 text-slate-950 font-bold' },
                  { id: 'SWITCH', label: 'Tombol Saklar', color: 'bg-emerald-600 text-white' },
                  { id: 'HAZARD', label: 'Laser Merah', color: 'bg-rose-600 text-white' },
                  { id: 'LINK_SWITCH', label: 'Kait Saklar', color: 'bg-teal-600 text-white' },
                  { id: 'BLUE_SENSOR', label: 'Sensor Biru', color: 'bg-sky-600 text-white' },
                  { id: 'YELLOW_SENSOR', label: 'Sensor Kuning', color: 'bg-amber-500 text-slate-950 font-bold' },
                  { id: 'ERASE', label: 'Hapus (Jurang)', color: 'bg-slate-900 border border-slate-700 text-slate-400' },
                ].map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setActiveBrush(tool.id as BrushTool);
                    }}
                    className={`min-h-[36px] py-1 px-2 rounded-lg font-medium text-left transition-all flex items-center justify-start gap-1.5 ${tool.color} ${
                      activeBrush === tool.id ? 'ring-2 ring-white shadow-md scale-[1.01]' : 'opacity-88 hover:opacity-100'
                    }`}
                  >
                    <SandboxTileIcon kind={tool.id as SandboxBrushId} className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tool.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2D Interactive Grid Canvas */}
            <div className="flex-1 p-3 sm:p-5 flex items-center justify-center bg-slate-950 overflow-auto">
              <div
                className="grid gap-1.5 sm:gap-2 p-2.5 sm:p-3 bg-slate-900 border border-slate-800 rounded-xl shadow-inner"
                style={{
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                }}
              >
                {tiles.map((row, y) =>
                  row.map((cell, x) => {
                    const isStart = startPos.x === x && startPos.y === y;
                    const switchNum = switchLinkIndex.switchNumByKey.get(`${x},${y}`);
                    const linkedSwitches = switchLinkIndex.linkedByHazardKey.get(`${x},${y}`);
                    const isSelectedSwitch =
                      selectedSwitchCoord?.x === x && selectedSwitchCoord?.y === y;

                    return (
                      <button
                        key={`${x}-${y}`}
                        type="button"
                        onClick={() => handleCellClick(x, y)}
                        className={`w-12 h-12 sm:w-16 sm:h-16 rounded-lg border flex flex-col items-center justify-center relative text-[9px] sm:text-[10px] font-mono transition-transform active:scale-95 ${
                          isSelectedSwitch ? 'ring-2 ring-emerald-300' : ''
                        } ${
                          cell.type === 'EMPTY'
                            ? 'bg-slate-950 border-slate-800 text-slate-600'
                            : cell.type === 'GOAL'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-md shadow-amber-500/10'
                            : cell.type === 'ELEVATED'
                            ? cell.height === 2
                              ? 'bg-indigo-900/60 border-indigo-500 text-indigo-300'
                              : 'bg-blue-900/60 border-blue-500 text-blue-300'
                            : cell.type === 'SWITCH'
                            ? 'bg-emerald-900/60 border-emerald-500 text-emerald-300'
                            : cell.type === 'HAZARD'
                            ? 'bg-rose-900/60 border-rose-500 text-rose-300'
                            : cell.type === 'COLOR_BLUE'
                            ? 'bg-sky-900/60 border-sky-400 text-sky-300'
                            : cell.type === 'COLOR_YELLOW'
                            ? 'bg-amber-900/60 border-amber-400 text-amber-300'
                            : cell.type === 'PORTAL'
                            ? 'bg-violet-900/60 border-violet-400 text-violet-200'
                            : cell.type === 'CHARGER'
                            ? 'bg-lime-900/60 border-lime-400 text-lime-200'
                            : 'bg-slate-800/80 border-slate-700 text-slate-300'
                        }`}
                      >
                        {isStart && (
                          <span className="absolute -top-2 px-1 bg-cyan-500 text-slate-950 font-bold rounded text-[8px] sm:text-[9px]">
                            ROBOT
                          </span>
                        )}
                        {switchNum && (
                          <span className="absolute -bottom-1.5 right-0.5 px-1 bg-emerald-400 text-slate-950 font-bold rounded text-[8px]">
                            S{switchNum}
                          </span>
                        )}
                        {linkedSwitches && linkedSwitches.length > 0 && (
                          <span className="absolute -bottom-1.5 left-0.5 px-1 bg-rose-400 text-slate-950 font-bold rounded text-[8px]">
                            ←S{linkedSwitches.join(',')}
                          </span>
                        )}
                        {cell.hasCrystal && (
                          <SandboxTileIcon kind="CRYSTAL" className="w-4 h-4 text-amber-300" />
                        )}
                        {cell.hasCrate && (
                          <span className="inline-flex items-center gap-0.5 text-orange-300 font-bold text-[9px]">
                            <SandboxTileIcon kind="CRATE" className="w-3.5 h-3.5" />
                            {colorblindMode && '[PETI]'}
                          </span>
                        )}
                        {!cell.hasCrystal && !cell.hasCrate && cell.type === 'GOAL' && (
                          <SandboxTileIcon kind="GOAL" className="w-4 h-4 text-amber-300" />
                        )}
                        {!cell.hasCrystal && !cell.hasCrate && cell.type === 'CHARGER' && (
                          <SandboxTileIcon kind="CHARGER" className="w-4 h-4 text-lime-300" />
                        )}
                        {!cell.hasCrystal && !cell.hasCrate && cell.type === 'HAZARD' && (
                          <SandboxTileIcon kind="HAZARD" className="w-4 h-4 text-rose-300" />
                        )}
                        {!cell.hasCrystal && !cell.hasCrate && cell.type === 'SWITCH' && (
                          <SandboxTileIcon kind="SWITCH" className="w-4 h-4 text-emerald-300" />
                        )}
                        {!cell.hasCrystal && !cell.hasCrate && cell.type === 'PORTAL' && (
                          <SandboxTileIcon kind="PORTAL" className="w-4 h-4 text-violet-300" />
                        )}
                        <span className="truncate max-w-full px-0.5 leading-tight">
                          {cell.type === 'EMPTY'
                            ? 'Jurang'
                            : cell.type === 'PORTAL'
                            ? `P${cell.portalPairId || 1}`
                            : cell.type === 'CHARGER'
                            ? 'CHG'
                            : colorblindMode && cell.type === 'COLOR_BLUE'
                            ? 'BIRU [B]'
                            : colorblindMode && cell.type === 'COLOR_YELLOW'
                            ? 'KUNING [K]'
                            : cell.type}
                        </span>
                        {cell.height > 0 && (
                          <span className="text-[8px] text-slate-400">{cell.height}m</span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Footer CTAs */}
            <div className="flex flex-wrap items-center justify-between px-4 sm:px-5 py-3 border-t border-slate-800 bg-slate-950/75 gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setTiles(createEmptyGrid(gridSize));
                    setSelectedSwitchCoord(null);
                  }}
                  className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 text-xs text-slate-400 hover:text-white rounded-xl hover:bg-slate-800/70 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveCurrentMap}
                  className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-300 bg-emerald-950/70 hover:bg-emerald-900/80 border border-emerald-500/40 rounded-xl transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyShareCode}
                  className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-cyan-300 bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-500/40 rounded-xl transition-colors"
                  title="Salin kode peta untuk dibagikan ke teman atau guru"
                >
                  {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copiedShare ? 'Kode Tersalin!' : 'Bagikan Kode'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowPublishBar((v) => !v);
                  }}
                  className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-200 bg-indigo-950/80 hover:bg-indigo-900/80 border border-indigo-500/40 rounded-xl transition-colors"
                  title="Bagikan ke Galeri Komunitas Odibot (Firebase)"
                >
                  <UploadCloud className="w-3.5 h-3.5 text-indigo-300" />
                  <span>Publikasikan</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleStartPlay}
                className="min-h-[42px] flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold font-display text-xs sm:text-sm rounded-xl shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Uji &amp; Mainkan</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
