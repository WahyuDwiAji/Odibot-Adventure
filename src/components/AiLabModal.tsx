import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Compass,
  Pause,
  Play,
  RotateCcw,
  Route,
  SkipForward,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { sounds } from '../utils/audio';
import { speakText } from '../utils/tts';

interface AiLabModalProps {
  ttsEnabled?: boolean;
  onClose: () => void;
}

type AlgorithmMode = 'ASTAR' | 'BFS';

interface PathNode {
  x: number;
  y: number;
  g: number;
  h: number;
  f: number;
  parentKey: string | null;
}

interface SearchFrame {
  visitedKeys: string[];
  frontierKeys: string[];
  currentKey: string | null;
  pathKeys: string[];
  nodeMetrics: Record<string, { g: number; h: number; f: number }>;
  done: boolean;
}

const GRID_SIZE = 6;
const START = { x: 0, y: 0 };
const GOAL = { x: 5, y: 5 };

const PRESET_WALLS: string[] = [
  '1,0', '1,1', '1,2', '1,3',
  '3,2', '3,3', '3,4', '3,5',
  '4,1',
];

function keyOf(x: number, y: number): string {
  return `${x},${y}`;
}

function manhattan(x: number, y: number): number {
  return Math.abs(GOAL.x - x) + Math.abs(GOAL.y - y);
}

function buildSearchFrames(wallsSet: Set<string>, mode: AlgorithmMode): SearchFrame[] {
  const frames: SearchFrame[] = [];
  const startKey = keyOf(START.x, START.y);
  const goalKey = keyOf(GOAL.x, GOAL.y);

  const open: PathNode[] = [
    {
      x: START.x,
      y: START.y,
      g: 0,
      h: manhattan(START.x, START.y),
      f: mode === 'ASTAR' ? manhattan(START.x, START.y) : 0,
      parentKey: null,
    },
  ];
  const visited = new Set<string>();
  const parentMap: Record<string, string | null> = { [startKey]: null };
  const bestG: Record<string, number> = { [startKey]: 0 };
  const nodeMetrics: Record<string, { g: number; h: number; f: number }> = {
    [startKey]: { g: 0, h: manhattan(START.x, START.y), f: manhattan(START.x, START.y) },
  };

  let guard = 0;
  while (open.length > 0 && guard < 120) {
    guard++;
    if (mode === 'ASTAR') {
      open.sort((a, b) => a.f - b.f || a.h - b.h);
    }
    const current = open.shift()!;
    const cKey = keyOf(current.x, current.y);
    if (visited.has(cKey)) continue;
    visited.add(cKey);

    if (cKey === goalKey) {
      const pathKeys: string[] = [];
      let trace: string | null = goalKey;
      while (trace) {
        pathKeys.unshift(trace);
        trace = parentMap[trace] ?? null;
      }
      frames.push({
        visitedKeys: Array.from(visited),
        frontierKeys: open.map((n) => keyOf(n.x, n.y)),
        currentKey: cKey,
        pathKeys,
        nodeMetrics: { ...nodeMetrics },
        done: true,
      });
      return frames;
    }

    const dirs = [
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: -1 },
    ];

    for (const d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      const nKey = keyOf(nx, ny);
      if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
      if (wallsSet.has(nKey) || visited.has(nKey)) continue;

      const nextG = current.g + 1;
      const nextH = manhattan(nx, ny);
      const nextF = mode === 'ASTAR' ? nextG + nextH : nextG;

      if (bestG[nKey] === undefined || nextG < bestG[nKey]) {
        bestG[nKey] = nextG;
        parentMap[nKey] = cKey;
        nodeMetrics[nKey] = { g: nextG, h: nextH, f: nextG + nextH };
        open.push({
          x: nx,
          y: ny,
          g: nextG,
          h: nextH,
          f: nextF,
          parentKey: cKey,
        });
      }
    }

    frames.push({
      visitedKeys: Array.from(visited),
      frontierKeys: open.map((n) => keyOf(n.x, n.y)),
      currentKey: cKey,
      pathKeys: [],
      nodeMetrics: { ...nodeMetrics },
      done: false,
    });
  }

  frames.push({
    visitedKeys: Array.from(visited),
    frontierKeys: [],
    currentKey: null,
    pathKeys: [],
    nodeMetrics: { ...nodeMetrics },
    done: true,
  });
  return frames;
}

type RobotActionClass = 'MAJU' | 'LOMPAT' | 'BELOK_KANAN' | 'ISI_DAYA';

interface ClassifierScenario {
  id: string;
  title: string;
  tileColor: 'BIASA' | 'BIRU' | 'KUNING';
  obstacleAhead: boolean;
  lowBattery: boolean;
  expected: RobotActionClass;
  rationale: string;
}

const SCENARIOS: ClassifierScenario[] = [
  {
    id: 'sc-1',
    title: 'Baterai Kritis (Sisa 1)',
    tileColor: 'BIASA',
    obstacleAhead: false,
    lowBattery: true,
    expected: 'ISI_DAYA',
    rationale: 'Saat baterai kritis, prioritas utama agen adalah menuju pad pengisi daya.',
  },
  {
    id: 'sc-2',
    title: 'Ubin Pelontar Biru + Aman',
    tileColor: 'BIRU',
    obstacleAhead: false,
    lowBattery: false,
    expected: 'LOMPAT',
    rationale: 'Sensor warna Biru menandai zona pelontar untuk melompati celah.',
  },
  {
    id: 'sc-3',
    title: 'Dinding Tinggi di Ubin Biasa',
    tileColor: 'BIASA',
    obstacleAhead: true,
    lowBattery: false,
    expected: 'BELOK_KANAN',
    rationale: 'Ada halangan di depan pada jalur normal, sehingga robot harus berbelok.',
  },
  {
    id: 'sc-4',
    title: 'Jalur Bersih & Baterai Cukup',
    tileColor: 'BIASA',
    obstacleAhead: false,
    lowBattery: false,
    expected: 'MAJU',
    rationale: 'Tidak ada halangan maupun sinyal khusus: lanjutkan gerak maju.',
  },
  {
    id: 'sc-5',
    title: 'Ubin Biru + Baterai Kritis',
    tileColor: 'BIRU',
    obstacleAhead: false,
    lowBattery: true,
    expected: 'ISI_DAYA',
    rationale: 'Pohon keputusan mengecek keselamatan daya lebih dulu sebelum aksi gerak.',
  },
  {
    id: 'sc-6',
    title: 'Ubin Kuning + Ada Halangan',
    tileColor: 'KUNING',
    obstacleAhead: true,
    lowBattery: false,
    expected: 'BELOK_KANAN',
    rationale: 'Ketika sensor depan mendeteksi tembok, robot memutar arah ke kanan.',
  },
];

const ACTION_LABELS: Record<RobotActionClass, string> = {
  MAJU: 'Maju Lurus',
  LOMPAT: 'Lompat',
  BELOK_KANAN: 'Belok Kanan',
  ISI_DAYA: 'Cari Charger',
};

export const AiLabModal: React.FC<AiLabModalProps> = ({ ttsEnabled, onClose }) => {
  const [activeTab, setActiveTab] = useState<'PATHFINDING' | 'CLASSIFIER'>('PATHFINDING');

  // Pathfinding state
  const [algorithm, setAlgorithm] = useState<AlgorithmMode>('ASTAR');
  const [walls, setWalls] = useState<string[]>(PRESET_WALLS);
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const wallsSet = useMemo(() => new Set(walls), [walls]);
  const astarFrames = useMemo(() => buildSearchFrames(wallsSet, 'ASTAR'), [wallsSet]);
  const bfsFrames = useMemo(() => buildSearchFrames(wallsSet, 'BFS'), [wallsSet]);
  const activeFrames = algorithm === 'ASTAR' ? astarFrames : bfsFrames;
  const currentFrame = activeFrames[Math.min(frameIndex, activeFrames.length - 1)];

  useEffect(() => {
    setFrameIndex(0);
    setIsPlaying(false);
  }, [algorithm, walls]);

  useEffect(() => {
    if (!isPlaying) return;
    if (frameIndex >= activeFrames.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setFrameIndex((prev) => Math.min(activeFrames.length - 1, prev + 1));
    }, 240);
    return () => window.clearTimeout(timer);
  }, [isPlaying, frameIndex, activeFrames.length]);

  const toggleWall = (x: number, y: number) => {
    const k = keyOf(x, y);
    if (k === keyOf(START.x, START.y) || k === keyOf(GOAL.x, GOAL.y)) return;
    sounds.playClick();
    setWalls((prev) => (prev.includes(k) ? prev.filter((item) => item !== k) : [...prev, k]));
  };

  // Classifier tree rules
  const [ruleLowBattery, setRuleLowBattery] = useState<RobotActionClass>('ISI_DAYA');
  const [ruleBlueTile, setRuleBlueTile] = useState<RobotActionClass>('LOMPAT');
  const [ruleObstacle, setRuleObstacle] = useState<RobotActionClass>('BELOK_KANAN');
  const [ruleDefault, setRuleDefault] = useState<RobotActionClass>('MAJU');

  const classifyScenario = (sc: ClassifierScenario): RobotActionClass => {
    if (sc.lowBattery) return ruleLowBattery;
    if (sc.tileColor === 'BIRU') return ruleBlueTile;
    if (sc.obstacleAhead) return ruleObstacle;
    return ruleDefault;
  };

  const classifierResults = SCENARIOS.map((sc) => {
    const predicted = classifyScenario(sc);
    return {
      scenario: sc,
      predicted,
      correct: predicted === sc.expected,
    };
  });
  const correctCount = classifierResults.filter((r) => r.correct).length;
  const accuracyPct = Math.round((correctCount / SCENARIOS.length) * 100);

  return (
    <div className="fixed inset-0 z-[72] flex items-center justify-center p-2 sm:p-5 bg-slate-950/92 animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/85 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/40 flex items-center justify-center text-fuchsia-300 shrink-0">
              <Brain className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white font-display truncate">
                Laboratorium Mini Kecerdasan Artifisial (KA)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Eksperimen algoritma pencarian jalur (BFS vs A*) &amp; pohon keputusan agen cerdas
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {ttsEnabled && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  speakText(
                    activeTab === 'PATHFINDING'
                      ? 'Di tab Pencarian Jalur, bandingkan algoritma BFS dengan A Star yang memakai perkiraan jarak Manhattan agar menemukan tujuan lebih efisien.'
                      : 'Di tab Klasifikasi Aturan, atur pohon keputusan agen cerdas lalu uji akurasinya pada enam skenario lapangan.'
                  );
                }}
                className="min-h-[38px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 flex items-center gap-1.5 text-xs font-semibold"
                title="Bacakan penjelasan Lab KA"
              >
                <Volume2 className="w-4 h-4" />
                <span className="hidden sm:inline">Baca</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/50 border-b border-slate-800 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveTab('PATHFINDING');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === 'PATHFINDING'
                ? 'bg-cyan-600 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>1. Pencarian Jalur (BFS vs A*)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setActiveTab('CLASSIFIER');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
              activeTab === 'CLASSIFIER'
                ? 'bg-fuchsia-600 text-white'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>2. Pohon Keputusan &amp; Klasifikasi</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {activeTab === 'PATHFINDING' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Interactive Grid */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex bg-slate-950 border border-slate-800 p-1 rounded-xl">
                    {(['ASTAR', 'BFS'] as AlgorithmMode[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setAlgorithm(m);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          algorithm === m
                            ? 'bg-cyan-600 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {m === 'ASTAR' ? 'A* (Heuristik)' : 'BFS (Melebar)'}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        if (frameIndex >= activeFrames.length - 1) setFrameIndex(0);
                        setIsPlaying((p) => !p);
                      }}
                      className="min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? 'Jeda' : 'Jalankan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setIsPlaying(false);
                        setFrameIndex((i) => Math.min(activeFrames.length - 1, i + 1));
                      }}
                      className="min-h-[36px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
                      title="Langkah maju 1 iterasi"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Step</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setIsPlaying(false);
                        setFrameIndex(0);
                      }}
                      className="min-h-[36px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1"
                      title="Ulang simulasi"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 6x6 Grid */}
                <div className="grid grid-cols-6 gap-1.5 p-3 rounded-2xl bg-slate-950 border border-slate-800">
                  {Array.from({ length: GRID_SIZE }).map((_, y) =>
                    Array.from({ length: GRID_SIZE }).map((__, x) => {
                      const k = keyOf(x, y);
                      const isStart = x === START.x && y === START.y;
                      const isGoal = x === GOAL.x && y === GOAL.y;
                      const isWall = wallsSet.has(k);
                      const isPath = currentFrame.pathKeys.includes(k);
                      const isCurrent = currentFrame.currentKey === k;
                      const isVisited = currentFrame.visitedKeys.includes(k);
                      const isFrontier = currentFrame.frontierKeys.includes(k);
                      const metrics = currentFrame.nodeMetrics[k];

                      let bgClass = 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-600';
                      if (isWall) {
                        bgClass = 'bg-slate-700 border-slate-600 text-slate-300';
                      } else if (isStart) {
                        bgClass = 'bg-cyan-600/30 border-cyan-400 text-cyan-200';
                      } else if (isGoal) {
                        bgClass = 'bg-amber-500/30 border-amber-400 text-amber-200';
                      } else if (isPath) {
                        bgClass = 'bg-emerald-500/30 border-emerald-400 text-emerald-200';
                      } else if (isCurrent) {
                        bgClass = 'bg-fuchsia-500/35 border-fuchsia-400 text-fuchsia-100';
                      } else if (isVisited) {
                        bgClass = 'bg-cyan-950/80 border-cyan-700/70 text-cyan-300';
                      } else if (isFrontier) {
                        bgClass = 'bg-indigo-950/70 border-indigo-600/60 text-indigo-300';
                      }

                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleWall(x, y)}
                          className={`aspect-square rounded-xl border p-1 flex flex-col items-center justify-center text-[10px] font-mono transition-colors ${bgClass}`}
                          title={
                            isStart
                              ? 'Titik Awal Odibot (0,0)'
                              : isGoal
                              ? 'Target Terminal Emas (5,5)'
                              : 'Klik untuk pasang/lepas tembok rintangan'
                          }
                        >
                          {isStart ? (
                            <span className="font-bold text-xs">START</span>
                          ) : isGoal ? (
                            <span className="font-bold text-xs">GOAL</span>
                          ) : isWall ? (
                            <span className="font-bold">TEMBOK</span>
                          ) : metrics ? (
                            <>
                              <span className="font-bold text-[11px] tabular-nums">
                                {algorithm === 'ASTAR' ? `f=${metrics.f}` : `g=${metrics.g}`}
                              </span>
                              <span className="text-[9px] opacity-80 tabular-nums">
                                {algorithm === 'ASTAR' ? `${metrics.g}+${metrics.h}` : `d=${metrics.g}`}
                              </span>
                            </>
                          ) : (
                            <span className="opacity-30">·</span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Klik petak kosong untuk menambah/menghapus tembok.</span>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setWalls(PRESET_WALLS);
                    }}
                    className="text-cyan-400 hover:text-cyan-300 font-semibold underline"
                  >
                    Reset Peta Default
                  </button>
                </div>
              </div>

              {/* Right: Comparison Stats & Explanation */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                    <Compass className="w-4 h-4" />
                    <span>Perbandingan Kinerja (Peta Saat Ini)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-900 border border-cyan-500/30">
                      <div className="text-[11px] text-slate-400">A* (Manhattan)</div>
                      <div className="text-lg font-bold font-mono text-cyan-300 tabular-nums mt-0.5">
                        {astarFrames[astarFrames.length - 1]?.visitedKeys.length ?? 0} sel
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Panjang rute:{' '}
                        <strong className="text-emerald-300 tabular-nums">
                          {Math.max(0, (astarFrames[astarFrames.length - 1]?.pathKeys.length ?? 1) - 1)}
                        </strong>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-purple-500/30">
                      <div className="text-[11px] text-slate-400">BFS (Melebar)</div>
                      <div className="text-lg font-bold font-mono text-purple-300 tabular-nums mt-0.5">
                        {bfsFrames[bfsFrames.length - 1]?.visitedKeys.length ?? 0} sel
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Panjang rute:{' '}
                        <strong className="text-emerald-300 tabular-nums">
                          {Math.max(0, (bfsFrames[bfsFrames.length - 1]?.pathKeys.length ?? 1) - 1)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 leading-relaxed pt-1 border-t border-slate-800">
                    {algorithm === 'ASTAR' ? (
                      <>
                        <strong className="text-cyan-300">A*</strong> menghitung biaya{' '}
                        <code className="font-mono text-amber-300">f = g + h</code> (jarak ditempuh + estimasi Manhattan ke GOAL), sehingga fokus menuju sasaran tanpa menyebar ke segala arah.
                      </>
                    ) : (
                      <>
                        <strong className="text-purple-300">BFS</strong> memeriksa seluruh tetangga secara berlapis berdasarkan jarak <code className="font-mono text-amber-300">g</code> saja, sehingga lebih banyak sel yang diperiksa sebelum mencapai GOAL.
                      </>
                    )}
                  </div>
                </div>

                {/* Legend */}
                <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                  <div className="font-bold text-slate-200">Legenda Visualisasi</div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-300">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-fuchsia-500/40 border border-fuchsia-400 shrink-0" />
                      <span>Sel Sedang Diperiksa</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-indigo-950 border border-indigo-500 shrink-0" />
                      <span>Antrean Kandidat</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-cyan-950 border border-cyan-600 shrink-0" />
                      <span>Sudah Dievaluasi</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded bg-emerald-500/35 border border-emerald-400 shrink-0" />
                      <span>Rute Terpendek</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left: Rule-Based Decision Tree Builder */}
              <div className="lg:col-span-5 space-y-3">
                <div className="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 space-y-3">
                  <div>
                    <div className="text-xs font-bold text-fuchsia-300">
                      Susun Aturan Pohon Keputusan Agen
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Sesuaikan aksi output untuk tiap kondisi sensor agar akurasi mencapai 100%.
                    </p>
                  </div>

                  {[
                    {
                      label: '1. JIKA baterai <= 1 (Kritis)',
                      value: ruleLowBattery,
                      setter: setRuleLowBattery,
                    },
                    {
                      label: '2. ELSE JIKA sensor ubin == BIRU',
                      value: ruleBlueTile,
                      setter: setRuleBlueTile,
                    },
                    {
                      label: '3. ELSE JIKA depan TERHALANG',
                      value: ruleObstacle,
                      setter: setRuleObstacle,
                    },
                    {
                      label: '4. ELSE (Kondisi Normal)',
                      value: ruleDefault,
                      setter: setRuleDefault,
                    },
                  ].map((row) => (
                    <label key={row.label} className="block space-y-1">
                      <span className="text-[11px] font-semibold text-slate-300 font-mono">
                        {row.label}
                      </span>
                      <select
                        value={row.value}
                        onChange={(e) => {
                          sounds.playClick();
                          row.setter(e.target.value as RobotActionClass);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-fuchsia-400"
                      >
                        {(['MAJU', 'LOMPAT', 'BELOK_KANAN', 'ISI_DAYA'] as RobotActionClass[]).map(
                          (act) => (
                            <option key={act} value={act}>
                              → {ACTION_LABELS[act]}
                            </option>
                          )
                        )}
                      </select>
                    </label>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-400">Akurasi Klasifikasi Model</div>
                    <div className="text-2xl font-bold font-mono text-white tabular-nums">
                      {accuracyPct}%{' '}
                      <span className="text-xs font-normal text-slate-400">
                        ({correctCount}/{SCENARIOS.length} skenario tepat)
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-bold ${
                      accuracyPct === 100
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {accuracyPct === 100 ? 'Optimal' : 'Sesuaikan Aturan'}
                  </span>
                </div>
              </div>

              {/* Right: Test Scenarios Evaluation */}
              <div className="lg:col-span-7 space-y-2.5">
                <div className="text-xs font-bold text-slate-200">
                  Hasil Evaluasi pada 6 Skenario Sensor Lapangan
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {classifierResults.map(({ scenario, predicted, correct }) => (
                    <div
                      key={scenario.id}
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        correct
                          ? 'bg-emerald-950/25 border-emerald-500/40'
                          : 'bg-rose-950/25 border-rose-500/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-white">{scenario.title}</span>
                        {correct ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Ubin: {scenario.tileColor} · Halangan: {scenario.obstacleAhead ? 'Ya' : 'Tidak'} · Baterai Kritis: {scenario.lowBattery ? 'Ya' : 'Tidak'}
                      </div>
                      <div className="text-[11px]">
                        <span className="text-slate-400">Prediksi Aturan: </span>
                        <strong className={correct ? 'text-emerald-300' : 'text-rose-300'}>
                          {ACTION_LABELS[predicted]}
                        </strong>
                        {!correct && (
                          <span className="text-slate-400">
                            {' '}
                            (Seharusnya: <strong className="text-amber-300">{ACTION_LABELS[scenario.expected]}</strong>)
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug">{scenario.rationale}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
