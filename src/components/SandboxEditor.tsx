import React, { useMemo, useState } from 'react';
import { Direction, LevelDefinition, SandboxSavedMap, TileData } from '../types/game';
import { sounds } from '../utils/audio';
import {
  buildLevelFromSandbox,
  decodeSandboxMapShareCode,
  deleteSandboxMap,
  encodeSandboxMapShareCode,
  loadSavedSandboxMaps,
  saveSandboxMap,
} from '../utils/sandboxStorage';
import {
  BookOpen,
  Check,
  FolderOpen,
  Link2,
  Play,
  RotateCcw,
  Save,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

interface SandboxEditorProps {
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
  | 'SWITCH'
  | 'HAZARD'
  | 'BLUE_SENSOR'
  | 'YELLOW_SENSOR'
  | 'START_ROBOT'
  | 'LINK_SWITCH'
  | 'ERASE';

export const SandboxEditor: React.FC<SandboxEditorProps> = ({
  onPlayCustomLevel,
  onClose,
  onOpenTutorial,
}) => {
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
    setTimeout(() => setStatusNotice(null), 2800);
  };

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/92 animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-800 bg-slate-950/75 gap-2 shrink-0">
          <div className="flex items-center gap-2 text-amber-400 min-w-0">
            <Sparkles className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold font-display text-white truncate">
                Studio Kreatif Sandbox
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Gambar rute, hubungkan saklar ke laser, simpan, &amp; bagikan kode peta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px] sm:text-xs">
            {[
              { id: 'START_ROBOT', label: 'Robot Mulai', color: 'bg-cyan-600 text-white' },
              { id: 'PATH', label: 'Ubin Biasa', color: 'bg-slate-700 text-white' },
              { id: 'ELEVATED_1', label: 'Tebing (+1m)', color: 'bg-blue-700 text-white' },
              { id: 'ELEVATED_2', label: 'Tebing (+2m)', color: 'bg-indigo-700 text-white' },
              { id: 'CRYSTAL', label: 'Kristal Energi', color: 'bg-amber-600 text-white' },
              { id: 'GOAL', label: 'Terminal Emas', color: 'bg-yellow-500 text-slate-950 font-bold' },
              { id: 'SWITCH', label: 'Tombol Saklar', color: 'bg-emerald-600 text-white' },
              { id: 'HAZARD', label: 'Laser Merah', color: 'bg-rose-600 text-white' },
              { id: 'LINK_SWITCH', label: 'Kait Saklar→Laser', color: 'bg-teal-600 text-white' },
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
                className={`min-h-[36px] py-1 px-2 rounded-lg font-medium text-center transition-all flex items-center justify-center gap-1 ${tool.color} ${
                  activeBrush === tool.id ? 'ring-2 ring-white shadow-md' : 'opacity-85 hover:opacity-100'
                }`}
              >
                {tool.id === 'LINK_SWITCH' && <Link2 className="w-3.5 h-3.5 shrink-0" />}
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
                      <span className="text-amber-400 font-bold text-xs">💎</span>
                    )}
                    <span className="truncate max-w-full px-0.5">
                      {cell.type === 'EMPTY' ? 'Jurang' : cell.type}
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
          <div className="flex items-center gap-1.5">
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
      </div>
    </div>
  );
};
