import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Boxes,
  Check,
  CheckCircle2,
  Code2,
  Minus,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { OdibotMascot, OdibotMood } from './OdibotMascot';
import { RobotSkinId } from '../types/game';
import { sounds } from '../utils/audio';

export type TutorialEntryContext = 'MISSION' | 'SANDBOX';

interface InteractiveCodingTutorialModalProps {
  context: TutorialEntryContext;
  skinId?: RobotSkinId;
  onClose: () => void;
}

type MiniBlockType = 'MOVE' | 'COLLECT' | 'TURN';

const MINI_BLOCK_LABELS: Record<MiniBlockType, string> = {
  MOVE: 'Maju 1 Petak',
  COLLECT: 'Ambil Kristal',
  TURN: 'Putar Kanan',
};

const MINI_BLOCK_STYLES: Record<MiniBlockType, string> = {
  MOVE: 'bg-blue-600/25 border-blue-400/50 text-blue-200',
  COLLECT: 'bg-amber-600/25 border-amber-400/50 text-amber-200',
  TURN: 'bg-slate-700/60 border-slate-500/60 text-slate-200',
};

export const InteractiveCodingTutorialModal: React.FC<InteractiveCodingTutorialModalProps> = ({
  context,
  skinId = 'CYAN',
  onClose,
}) => {
  const isSandbox = context === 'SANDBOX';
  const [step, setStep] = useState(0); // 0..3

  // --- Step 1: Interactive Sequence Practice (Target: MOVE, MOVE, COLLECT) ---
  const [seqBlocks, setSeqBlocks] = useState<MiniBlockType[]>(['MOVE']);
  const [seqPos, setSeqPos] = useState(0); // 0..2
  const [seqCrystalTaken, setSeqCrystalTaken] = useState(false);
  const [seqRunning, setSeqRunning] = useState(false);
  const [seqActiveIdx, setSeqActiveIdx] = useState<number | null>(null);
  const [seqFeedback, setSeqFeedback] = useState<string | null>(null);
  const [seqSolved, setSeqSolved] = useState(false);

  // --- Step 2: Interactive Loop Practice (Target: Ulangi 3x { MOVE } + COLLECT) ---
  const [loopCount, setLoopCount] = useState(2);
  const [loopChildren, setLoopChildren] = useState<MiniBlockType[]>(['MOVE']);
  const [loopAfterBlocks, setLoopAfterBlocks] = useState<MiniBlockType[]>([]);
  const [editingInsideLoop, setEditingInsideLoop] = useState(true);
  const [loopPos, setLoopPos] = useState(0); // 0..3
  const [loopCrystalTaken, setLoopCrystalTaken] = useState(false);
  const [loopRunning, setLoopRunning] = useState(false);
  const [loopIterLabel, setLoopIterLabel] = useState<string | null>(null);
  const [loopFeedback, setLoopFeedback] = useState<string | null>(null);
  const [loopSolved, setLoopSolved] = useState(false);

  // --- Step 3: Interactive Sandbox / F1 Preview ---
  const [demoF1Packed, setDemoF1Packed] = useState(false);
  const [sandboxPreviewTiles, setSandboxPreviewTiles] = useState<('PATH' | 'CRYSTAL' | 'GOAL')[]>([
    'PATH',
    'CRYSTAL',
    'GOAL',
  ]);

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  // Reset running demos cleanly when changing step
  useEffect(() => {
    clearAllTimers();
    setSeqRunning(false);
    setSeqActiveIdx(null);
    setLoopRunning(false);
    setLoopIterLabel(null);
  }, [step]);

  // --- Step 1 Runners ---
  const resetSeqDemo = () => {
    clearAllTimers();
    setSeqRunning(false);
    setSeqPos(0);
    setSeqCrystalTaken(false);
    setSeqActiveIdx(null);
    setSeqFeedback(null);
  };

  const runSeqDemo = () => {
    if (seqRunning) return;
    resetSeqDemo();
    if (seqBlocks.length === 0) {
      sounds.playBump();
      setSeqFeedback('Tambahkan minimal 1 balok perintah terlebih dahulu.');
      return;
    }

    setSeqRunning(true);
    let pos = 0;
    let crystal = false;

    seqBlocks.forEach((blk, idx) => {
      const tId = window.setTimeout(() => {
        setSeqActiveIdx(idx);
        if (blk === 'MOVE') {
          if (pos < 2) {
            pos += 1;
            setSeqPos(pos);
            sounds.playStep();
          } else {
            sounds.playBump();
            setSeqFeedback('Odibot sudah di ujung jalur (petak 3)! Gunakan Ambil Kristal.');
          }
        } else if (blk === 'TURN') {
          sounds.playTurn();
        } else if (blk === 'COLLECT') {
          if (pos === 2 && !crystal) {
            crystal = true;
            setSeqCrystalTaken(true);
            sounds.playCollect();
          } else {
            sounds.playBump();
            setSeqFeedback('Belum sampai di petak 3 tempat kristal berada!');
          }
        }

        if (idx === seqBlocks.length - 1) {
          const endTimer = window.setTimeout(() => {
            setSeqRunning(false);
            setSeqActiveIdx(null);
            if (crystal) {
              setSeqSolved(true);
              sounds.playRobotCheer();
              setSeqFeedback('Berhasil! Odibot menjalankan balok berurutan dari atas ke bawah.');
            } else if (pos < 2) {
              sounds.playRobotOops();
              setSeqFeedback('Hampir! Pastikan Odibot maju 2 petak lalu Ambil Kristal.');
            }
          }, 360);
          timersRef.current.push(endTimer);
        }
      }, idx * 450);
      timersRef.current.push(tId);
    });
  };

  // --- Step 2 Runners ---
  const resetLoopDemo = () => {
    clearAllTimers();
    setLoopRunning(false);
    setLoopPos(0);
    setLoopCrystalTaken(false);
    setLoopIterLabel(null);
    setLoopFeedback(null);
  };

  const runLoopDemo = () => {
    if (loopRunning) return;
    resetLoopDemo();

    if (loopChildren.length === 0) {
      sounds.playBump();
      setLoopFeedback('Masukkan balok Maju 1 Petak ke dalam kotak Loop ungu.');
      return;
    }

    setLoopRunning(true);
    const expanded: { type: MiniBlockType; label: string }[] = [];
    for (let iter = 1; iter <= loopCount; iter++) {
      for (const child of loopChildren) {
        expanded.push({ type: child, label: `Ulangi ${iter}/${loopCount}` });
      }
    }
    for (const after of loopAfterBlocks) {
      expanded.push({ type: after, label: 'Setelah Loop' });
    }

    let pos = 0;
    let crystal = false;

    expanded.forEach((item, idx) => {
      const tId = window.setTimeout(() => {
        setLoopIterLabel(item.label);
        if (item.type === 'MOVE') {
          if (pos < 3) {
            pos += 1;
            setLoopPos(pos);
            sounds.playStep();
          } else {
            sounds.playBump();
          }
        } else if (item.type === 'TURN') {
          sounds.playTurn();
        } else if (item.type === 'COLLECT') {
          if (pos === 3 && !crystal) {
            crystal = true;
            setLoopCrystalTaken(true);
            sounds.playCollect();
          } else {
            sounds.playBump();
          }
        }

        if (idx === expanded.length - 1) {
          const endTimer = window.setTimeout(() => {
            setLoopRunning(false);
            setLoopIterLabel(null);
            if (crystal) {
              setLoopSolved(true);
              sounds.playRobotCheer();
              setLoopFeedback(
                'Sempurna! Satu blok Ulangi (3x) menggantikan 3 balok Maju sekaligus.'
              );
            } else {
              sounds.playRobotOops();
              setLoopFeedback(
                'Atur jumlah Ulangi menjadi 3x berisi Maju 1 Petak, lalu tambah Ambil Kristal di luar loop.'
              );
            }
          }, 380);
          timersRef.current.push(endTimer);
        }
      }, idx * 420);
      timersRef.current.push(tId);
    });
  };

  const loopPythonPreview = useMemo(() => {
    const inner =
      loopChildren.length > 0
        ? loopChildren
            .map((b) =>
              b === 'MOVE'
                ? '  odibot.maju()'
                : b === 'COLLECT'
                ? '  odibot.ambil_kristal()'
                : '  odibot.putar_kanan()'
            )
            .join('\n')
        : '  pass  # isi balok di sini';
    const after = loopAfterBlocks
      .map((b) =>
        b === 'MOVE'
          ? 'odibot.maju()'
          : b === 'COLLECT'
          ? 'odibot.ambil_kristal()'
          : 'odibot.putar_kanan()'
      )
      .join('\n');
    return `for i in range(${loopCount}):\n${inner}${after ? `\n${after}` : ''}`;
  }, [loopCount, loopChildren, loopAfterBlocks]);

  const mascotMood: OdibotMood =
    (step === 0 && seqSolved) || (step === 1 && loopSolved) || step === 3
      ? 'happy'
      : seqRunning || loopRunning
      ? 'processing'
      : step === 1
      ? 'thinking'
      : 'idle';

  const totalSteps = 4;

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/92 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Tutorial Koding Interaktif"
    >
      <div className="relative w-full max-w-2xl max-h-[92dvh] bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <OdibotMascot
              size="sm"
              skinId={skinId}
              mood={mascotMood}
              animated={seqRunning || loopRunning}
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-cyan-400 truncate">
                {isSandbox ? 'Panduan Pemula Studio Sandbox' : 'Latihan Dasar Sebelum Misi'} · Langkah {step + 1}/{totalSteps}
              </div>
              <h2 className="text-sm sm:text-lg font-bold font-display text-white truncate">
                Tutorial Koding Interaktif
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            aria-label="Tutup tutorial koding"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Bar */}
        <div className="grid grid-cols-4 gap-1.5 px-4 sm:px-6 py-2.5 bg-slate-950/50 border-b border-slate-800/80 shrink-0">
          {[
            '1. Susun Blok',
            '2. Fungsi Loop',
            isSandbox ? '3. Peta Sandbox' : '3. Fungsi F1 & If',
            '4. Siap Mulai',
          ].map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors truncate ${
                step === idx
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                  : idx < step
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Interactive Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold font-display text-white">
                  Langkah 1: Susun Blok Perintah Secara Berurutan
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  Odibot membaca kode dari atas ke bawah. Coba susun blok agar Odibot berjalan dari petak <strong>1</strong> ke petak <strong>3</strong> lalu mengambil kristal!
                </p>
              </div>

              {/* Mini 3-Tile Arena */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Arena Latihan Mini</span>
                  <span className="font-mono text-cyan-300">
                    Target: Maju ➔ Maju ➔ Ambil Kristal
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((idx) => {
                    const hasBot = seqPos === idx;
                    const hasCrystal = idx === 2 && !seqCrystalTaken;
                    return (
                      <div
                        key={idx}
                        className={`h-14 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                          hasBot
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : idx === 2 && seqCrystalTaken
                            ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        <span className="text-[10px] font-mono">Petak {idx + 1}</span>
                        <div className="text-xs font-bold mt-0.5 flex items-center gap-1">
                          {hasBot && <span>🤖 Odibot</span>}
                          {hasCrystal && <span className="text-amber-300">💎 Kristal</span>}
                          {!hasBot && !hasCrystal && idx === 2 && seqCrystalTaken && (
                            <span>✓ Terambil</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Mini Palette + Sequence */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-200">
                    1. Klik Balok untuk Menambah:
                  </div>
                  <div className="flex flex-col gap-2">
                    {(['MOVE', 'COLLECT', 'TURN'] as MiniBlockType[]).map((type) => (
                      <button
                        key={type}
                        type="button"
                        disabled={seqRunning || seqBlocks.length >= 6}
                        onClick={() => setSeqBlocks((prev) => [...prev, type])}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-between transition-colors disabled:opacity-50 ${MINI_BLOCK_STYLES[type]}`}
                      >
                        <span>+ {MINI_BLOCK_LABELS[type]}</span>
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={seqRunning}
                    onClick={() => {
                      resetSeqDemo();
                      setSeqBlocks(['MOVE', 'MOVE', 'COLLECT']);
                    }}
                    className="w-full min-h-[34px] text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 bg-slate-900 border border-slate-800 rounded-lg transition-colors"
                  >
                    Pasang Susunan Contoh Otomatis
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-200 mb-2">
                      <span>2. Susunan Kode Kamu:</span>
                      <button
                        type="button"
                        disabled={seqRunning}
                        onClick={() => {
                          resetSeqDemo();
                          setSeqBlocks([]);
                        }}
                        className="text-[11px] text-rose-400 hover:text-rose-300 font-medium"
                      >
                        Kosongkan
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {seqBlocks.length === 0 ? (
                        <div className="text-[11px] text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-lg">
                          Klik balok di sebelah kiri untuk mulai menyusun.
                        </div>
                      ) : (
                        seqBlocks.map((blk, i) => (
                          <div
                            key={`${blk}-${i}`}
                            className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs ${
                              seqActiveIdx === i
                                ? 'bg-cyan-500/30 border-cyan-300 text-white ring-2 ring-cyan-400/40'
                                : MINI_BLOCK_STYLES[blk]
                            }`}
                          >
                            <span className="font-medium">
                              {i + 1}. {MINI_BLOCK_LABELS[blk]}
                            </span>
                            <button
                              type="button"
                              disabled={seqRunning}
                              onClick={() =>
                                setSeqBlocks((prev) => prev.filter((_, idx) => idx !== i))
                              }
                              aria-label="Hapus balok"
                              className="text-slate-400 hover:text-rose-300 p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={seqRunning}
                      onClick={runSeqDemo}
                      className="flex-1 min-h-[38px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{seqRunning ? 'Berjalan...' : 'Uji Program'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={resetSeqDemo}
                      title="Reset simulasi"
                      className="min-h-[38px] min-w-[38px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg flex items-center justify-center transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {seqFeedback && (
                <div
                  className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                    seqSolved
                      ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                      : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{seqFeedback}</span>
                </div>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-purple-400" />
                  <span>Langkah 2: Mengulang Perintah dengan Fungsi Loop</span>
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  Daripada memasang 3 balok <strong>Maju</strong> secara terpisah, bungkus di dalam satu blok <strong>Ulangi (Loop)</strong>! Coba ubah angka ulangan menjadi <strong>3×</strong>, isi dengan Maju, lalu tambah Ambil Kristal di luar loop.
                </p>
              </div>

              {/* Mini 4-Tile Loop Track */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Lintasan Uji Loop (4 Petak)</span>
                  {loopIterLabel && (
                    <span className="font-mono text-purple-300 font-semibold">
                      {loopIterLabel}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 1, 2, 3].map((idx) => {
                    const hasBot = loopPos === idx;
                    const hasCrystal = idx === 3 && !loopCrystalTaken;
                    return (
                      <div
                        key={idx}
                        className={`h-12 rounded-xl border flex flex-col items-center justify-center text-xs transition-colors ${
                          hasBot
                            ? 'bg-purple-500/20 border-purple-400 text-purple-100'
                            : idx === 3 && loopCrystalTaken
                            ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        <span className="text-[10px] font-mono">{idx + 1}</span>
                        {hasBot && <span className="font-bold">🤖</span>}
                        {!hasBot && hasCrystal && <span>💎</span>}
                        {!hasBot && !hasCrystal && idx === 3 && loopCrystalTaken && (
                          <span>✓</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Loop Container Builder + Python Live View */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                  {/* Loop Box */}
                  <div
                    className={`p-2.5 rounded-xl border transition-colors ${
                      editingInsideLoop
                        ? 'bg-purple-950/40 border-amber-400/70'
                        : 'bg-purple-950/25 border-purple-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
                        <Repeat className="w-3.5 h-3.5 text-purple-400" />
                        Ulangi ({loopCount}×)
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={loopRunning || loopCount <= 1}
                          onClick={() => setLoopCount((c) => Math.max(1, c - 1))}
                          className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center disabled:opacity-40"
                          aria-label="Kurangi ulangan"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={loopRunning || loopCount >= 5}
                          onClick={() => setLoopCount((c) => Math.min(5, c + 1))}
                          className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center disabled:opacity-40"
                          aria-label="Tambah ulangan"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1 pl-2 border-l-2 border-purple-500/40">
                      {loopChildren.map((child, idx) => (
                        <div
                          key={`${child}-${idx}`}
                          className={`px-2 py-1 rounded-md border text-[11px] flex items-center justify-between ${MINI_BLOCK_STYLES[child]}`}
                        >
                          <span>{MINI_BLOCK_LABELS[child]}</span>
                          <button
                            type="button"
                            disabled={loopRunning}
                            onClick={() =>
                              setLoopChildren((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-rose-300"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={loopRunning}
                        onClick={() => setEditingInsideLoop((v) => !v)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          editingInsideLoop
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {editingInsideLoop ? '✓ Selesai Isi Loop' : 'Isi Dalam Loop'}
                      </button>
                    </div>
                  </div>

                  {/* Outside Loop Blocks */}
                  {loopAfterBlocks.length > 0 && (
                    <div className="space-y-1">
                      {loopAfterBlocks.map((blk, idx) => (
                        <div
                          key={`${blk}-${idx}`}
                          className={`px-2.5 py-1 rounded-md border text-[11px] flex items-center justify-between ${MINI_BLOCK_STYLES[blk]}`}
                        >
                          <span>{MINI_BLOCK_LABELS[blk]}</span>
                          <button
                            type="button"
                            disabled={loopRunning}
                            onClick={() =>
                              setLoopAfterBlocks((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-rose-300"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Add Buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={loopRunning}
                      onClick={() =>
                        editingInsideLoop
                          ? setLoopChildren((prev) =>
                              prev.length < 3 ? [...prev, 'MOVE'] : prev
                            )
                          : setLoopAfterBlocks((prev) =>
                              prev.length < 3 ? [...prev, 'MOVE'] : prev
                            )
                      }
                      className="flex-1 min-h-[34px] px-2 py-1 rounded-lg bg-blue-600/25 border border-blue-400/50 text-blue-200 text-[11px] font-semibold"
                    >
                      + Maju
                    </button>
                    <button
                      type="button"
                      disabled={loopRunning}
                      onClick={() =>
                        editingInsideLoop
                          ? setLoopChildren((prev) =>
                              prev.length < 3 ? [...prev, 'COLLECT'] : prev
                            )
                          : setLoopAfterBlocks((prev) =>
                              prev.length < 3 ? [...prev, 'COLLECT'] : prev
                            )
                      }
                      className="flex-1 min-h-[34px] px-2 py-1 rounded-lg bg-amber-600/25 border border-amber-400/50 text-amber-200 text-[11px] font-semibold"
                    >
                      + Kristal
                    </button>
                  </div>
                </div>

                {/* Live Python Code + Test Button */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col justify-between space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-cyan-300 flex items-center gap-1.5 mb-1.5">
                      <Code2 className="w-3.5 h-3.5" />
                      <span>Hasil Kode Python 3:</span>
                    </div>
                    <pre className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-cyan-200 overflow-x-auto leading-relaxed">
                      {loopPythonPreview}
                    </pre>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={loopRunning}
                      onClick={() => {
                        resetLoopDemo();
                        setLoopCount(3);
                        setLoopChildren(['MOVE']);
                        setLoopAfterBlocks(['COLLECT']);
                        setEditingInsideLoop(false);
                      }}
                      className="w-full min-h-[32px] text-[11px] font-semibold text-purple-300 hover:text-purple-200 bg-slate-900 border border-slate-800 rounded-lg"
                    >
                      Pasang Contoh Loop 3× + Kristal
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={loopRunning}
                        onClick={runLoopDemo}
                        className="flex-1 min-h-[38px] px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{loopRunning ? 'Mengulang...' : 'Uji Loop Odibot'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={resetLoopDemo}
                        title="Reset simulasi loop"
                        className="min-h-[38px] min-w-[38px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg flex items-center justify-center"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {loopFeedback && (
                <div
                  className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                    loopSolved
                      ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                      : 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{loopFeedback}</span>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {isSandbox ? (
                <>
                  <div>
                    <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>Langkah 3: Merancang Labirin & Menguji Kode di Sandbox</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                      Di Studio Sandbox kamu bebas menentukan ukuran grid, rintangan, kristal, dan tujuan akhir sebelum menuliskannya dalam blok kode!
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="font-bold text-cyan-300">1. Pasang Start &amp; Goal</div>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        Pilih kuas <strong>Robot Mulai</strong> dan <strong>Goal Portal ★</strong> lalu ketuk petak untuk menentukan titik awal &amp; tujuan.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="font-bold text-amber-300">2. Tambah Tantangan</div>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        Tambahkan <strong>Kristal 💎</strong>, <strong>Tebing (+1m)</strong>, atau <strong>Saklar &amp; Laser</strong> agar teka-teki makin seru.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                      <div className="font-bold text-emerald-300">3. Uji Dengan Loop / F1</div>
                      <p className="text-slate-400 text-[11px] leading-relaxed">
                        Klik <strong>Mainkan Level Kustom</strong>, lalu pecahkan petamu dengan Loop atau fungsi modular F1().
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        Coba Ketuk Ubin Mini untuk Mengubah Jenisnya:
                      </span>
                      <span className="text-[11px] text-amber-300">Simulasi Kuas</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {sandboxPreviewTiles.map((tileType, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            setSandboxPreviewTiles((prev) =>
                              prev.map((t, i) =>
                                i !== idx
                                  ? t
                                  : t === 'PATH'
                                  ? 'CRYSTAL'
                                  : t === 'CRYSTAL'
                                  ? 'GOAL'
                                  : 'PATH'
                              )
                            )
                          }
                          className={`h-14 rounded-xl border text-xs font-bold flex flex-col items-center justify-center transition-colors ${
                            tileType === 'GOAL'
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : tileType === 'CRYSTAL'
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span>
                            {tileType === 'GOAL'
                              ? '★ Goal Portal'
                              : tileType === 'CRYSTAL'
                              ? '💎 Kristal'
                              : '▢ Jalan Datar'}
                          </span>
                          <span className="text-[10px] font-normal text-slate-400">
                            Ketuk untuk ubah
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
                      <Boxes className="w-4 h-4 text-emerald-400" />
                      <span>Langkah 3: Mengenal Fungsi Modular F1() &amp; Logika If</span>
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                      Saat misi semakin panjang, kamu bisa mengemas pola langkah ke dalam tab fungsi <strong>F1()</strong> atau memakai kondisi <strong>Jika (If)</strong> agar Odibot mengambil keputusan cerdas!
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">
                        Bandingkan Kode Biasa vs Paket Fungsi F1():
                      </span>
                      <button
                        type="button"
                        onClick={() => setDemoF1Packed((v) => !v)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          demoF1Packed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-cyan-300'
                        }`}
                      >
                        {demoF1Packed ? 'Lihat Mode Biasa' : 'Kemas Jadi Fungsi F1()'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                      <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                        <div className="text-[11px] font-sans font-bold text-cyan-300 mb-1.5">
                          Program Utama
                        </div>
                        {demoF1Packed ? (
                          <div className="space-y-1 text-emerald-300">
                            <div>Panggil F1()</div>
                            <div>Maju 1 Petak</div>
                            <div>Panggil F1()</div>
                            <div className="text-[11px] font-sans text-emerald-400 pt-1">
                              ✓ Lebih ringkas — 3 balok!
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1 text-slate-300">
                            <div>Lompat Tebing</div>
                            <div>Ambil Kristal</div>
                            <div>Maju 1 Petak</div>
                            <div>Lompat Tebing</div>
                            <div>Ambil Kristal</div>
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/30">
                        <div className="text-[11px] font-sans font-bold text-emerald-300 mb-1.5">
                          Resep Tab F1()
                        </div>
                        <div className="space-y-1 text-slate-200">
                          <div>def F1():</div>
                          <div className="pl-3 text-indigo-300">Lompat Tebing</div>
                          <div className="pl-3 text-amber-300">Ambil Kristal</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
                <OdibotMascot size="md" skinId={skinId} mood="happy" animated className="shrink-0" />
                <div className="text-center sm:text-left">
                  <h3 className="text-base sm:text-lg font-bold font-display text-white">
                    Kamu Siap Berpetualang Bersama Odibot!
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                    {isSandbox
                      ? 'Sekarang kamu sudah paham cara menyusun balok, memakai Loop, dan merancang rintangan di Studio Sandbox.'
                      : 'Sekarang kamu siap menyusun algoritma pertamamu dan meraih 3 Bintang di setiap misi!'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                  <div className="font-bold text-cyan-300 flex items-center gap-1.5">
                    <Check className="w-4 h-4" /> Susunan Runtut
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Klik balok di palet untuk menyusun langkah dari atas ke bawah.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                  <div className="font-bold text-purple-300 flex items-center gap-1.5">
                    <Repeat className="w-4 h-4" /> Loop Hemat Balok
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Bungkus pola berulang ke dalam blok Ulangi agar kode tetap ringkas.
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" /> Bantuan Otomatis
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Gunakan tombol Petunjuk atau Tips Level kapan saja jika menemui kendala.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-800 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onClose();
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 text-xs font-medium transition-colors"
              >
                Lewati Tutorial
              </button>
            )}
          </div>

          {step < totalSteps - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(totalSteps - 1, s + 1))}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md transition-colors"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sounds.playRobotCheer();
                onClose();
              }}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-md transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSandbox ? 'Mulai Rancang Peta Sandbox' : 'Mulai Susun Kode Misi'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
