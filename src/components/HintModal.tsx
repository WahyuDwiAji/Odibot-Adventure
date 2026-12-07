import React, { useMemo, useState } from 'react';
import { BlockCommand, CommandType, LevelDefinition } from '../types/game';
import { sounds } from '../utils/audio';
import {
  Lightbulb,
  X,
  HelpCircle,
  CheckCircle2,
  ChevronRight,
  Layers,
  Sparkles,
  Lock,
} from 'lucide-react';
import { OdibotMascot } from './OdibotMascot';

interface HintModalProps {
  level: LevelDefinition;
  failureCount?: number;
  onLoadStarterCode?: () => void;
  onClose: () => void;
}

const COMMAND_LABEL_MAP: Partial<Record<CommandType, string>> = {
  MOVE_FORWARD: 'Maju',
  TURN_LEFT: 'Putar Kiri',
  TURN_RIGHT: 'Putar Kanan',
  JUMP: 'Lompat Tebing',
  COLLECT: 'Ambil Kristal',
  TOGGLE_SWITCH: 'Saklar Laser',
  REPEAT: 'Loop Ulangi',
  WHILE_VAR: 'Loop Selama',
  IF_VAR: 'Jika Variabel',
  IF_COLOR: 'Cek Warna',
  IF_OBSTACLE: 'Cek Halangan',
  CALL_F1: 'Fungsi F1()',
  CALL_F2: 'Fungsi F2()',
  SET_VAR: 'Atur Variabel',
  CHANGE_VAR: 'Ubah Variabel',
  READ_LIST: 'Baca List Rute',
};

function summarizeStarterStructure(blocks?: BlockCommand[]): string[] {
  if (!blocks || blocks.length === 0) return [];
  const summary: string[] = [];
  blocks.forEach((b, idx) => {
    const label = COMMAND_LABEL_MAP[b.type] || b.type;
    if (b.type === 'REPEAT') {
      summary.push(`${idx + 1}. Ulangi ${b.repeatCount || 2}× (${b.children?.length || 0} perintah di dalamnya)`);
    } else if (b.type === 'WHILE_VAR') {
      summary.push(`${idx + 1}. Selama ${b.varName || 'variabel'} ${b.varOperator || '>'} ${b.varValue ?? 0}`);
    } else if (b.type === 'IF_COLOR' || b.type === 'IF_OBSTACLE' || b.type === 'IF_VAR') {
      summary.push(
        `${idx + 1}. Percabangan ${label} (${b.children?.length || 0} aksi Ya${
          b.elseChildren?.length ? `, ${b.elseChildren.length} aksi Lainnya` : ''
        })`
      );
    } else {
      summary.push(`${idx + 1}. ${label}`);
    }
  });
  return summary.slice(0, 6);
}

export const HintModal: React.FC<HintModalProps> = ({
  level,
  failureCount = 0,
  onLoadStarterCode,
  onClose,
}) => {
  const initialStage: 1 | 2 | 3 = failureCount >= 4 ? 3 : failureCount >= 2 ? 2 : 1;
  const [stage, setStage] = useState<1 | 2 | 3>(initialStage);
  const [maxUnlockedStage, setMaxUnlockedStage] = useState<1 | 2 | 3>(initialStage);

  const totalCrystals = useMemo(
    () =>
      level.tiles.reduce(
        (sum, row) => sum + row.filter((t) => Boolean(t.hasCrystal)).length,
        0
      ),
    [level.tiles]
  );

  const structureOutline = useMemo(() => {
    const mainOutline = summarizeStarterStructure(level.starterBlocks?.main);
    if (level.starterBlocks?.f1?.length) {
      mainOutline.push(`+ Subrutin F1() berisi ${level.starterBlocks.f1.length} perintah`);
    }
    if (level.starterBlocks?.f2?.length) {
      mainOutline.push(`+ Subrutin F2() berisi ${level.starterBlocks.f2.length} perintah`);
    }
    return mainOutline;
  }, [level.starterBlocks]);

  const allowedLabels = useMemo(
    () =>
      level.allowedCommands
        .map((c) => COMMAND_LABEL_MAP[c] || c)
        .filter((v, i, arr) => arr.indexOf(v) === i),
    [level.allowedCommands]
  );

  const handleSelectStage = (target: 1 | 2 | 3) => {
    sounds.playClick();
    setStage(target);
    if (target > maxUnlockedStage) {
      setMaxUnlockedStage(target);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="game-panel relative w-full max-w-lg max-h-[92dvh] overflow-y-auto border border-slate-700/80 rounded-2xl shadow-2xl p-4 sm:p-5 text-slate-100 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800 gap-2">
          <div className="flex items-center gap-2 text-amber-400 min-w-0">
            <Lightbulb className="w-5 h-5 fill-amber-400/20 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold font-display text-white truncate">
                Petunjuk Bertingkat dari Kodi
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                {level.title} · Target optimal {level.maxBlocksFor3Stars} balok
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-Stage Stepper */}
        <div className="grid grid-cols-3 gap-1.5 my-3.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
          {([
            { id: 1 as const, label: '1. Konsep' },
            { id: 2 as const, label: '2. Kerangka' },
            { id: 3 as const, label: '3. Solusi' },
          ]).map((tab) => {
            const isActive = stage === tab.id;
            const isUnlocked = tab.id <= maxUnlockedStage;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectStage(tab.id)}
                className={`min-h-[34px] px-2 py-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : isUnlocked
                    ? 'text-cyan-300 hover:bg-slate-800'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                {!isUnlocked && <Lock className="w-3 h-3 opacity-70" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mascot Speech Bubble */}
        <div className="flex items-start gap-3 mb-3.5">
          <OdibotMascot size="sm" className="shrink-0" mood={stage === 3 ? 'happy' : 'thinking'} />
          <div className="flex-1 p-3 bg-slate-950 border border-slate-800 rounded-xl rounded-tl-none text-xs text-slate-300 leading-relaxed shadow-sm">
            {stage === 1 && (
              <>
                <p className="font-semibold text-cyan-300 mb-1">
                  Tahap 1 — Arah &amp; Strategi Awal:
                </p>
                <p>{level.hint}</p>
              </>
            )}
            {stage === 2 && (
              <>
                <p className="font-semibold text-amber-300 mb-1">
                  Tahap 2 — Kerangka Logika &amp; Perintah Kunci:
                </p>
                <p>
                  {level.isDebuggingChallenge && level.debugExplanation
                    ? level.debugExplanation
                    : `Arena berukuran ${level.gridWidth}×${level.gridHeight} petak${
                        totalCrystals > 0 ? ` dengan ${totalCrystals} kristal wajib diambil` : ''
                      }. Fokuskan susunanmu di sekitar ${level.maxBlocksFor3Stars} balok agar meraih 3 bintang.`}
                </p>
              </>
            )}
            {stage === 3 && (
              <>
                <p className="font-semibold text-emerald-300 mb-1">
                  Tahap 3 — Penjelasan Lengkap &amp; Bantuan Contoh:
                </p>
                <p>{level.conceptExplanation}</p>
              </>
            )}
          </div>
        </div>

        {/* Stage-specific detail card */}
        {stage === 1 && (
          <div className="p-3 bg-blue-950/40 border border-blue-900/50 rounded-xl text-xs space-y-1.5">
            <div className="font-bold text-blue-300 flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>Konsep Utama: {level.conceptTitle}</span>
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              Coba amati jalur menuju Terminal Emas terlebih dahulu menggunakan tombol{' '}
              <strong className="text-white">1 Langkah</strong> atau tampilan{' '}
              <strong className="text-cyan-300">Denah 2D</strong> sebelum meminta kerangka solusi.
            </p>
          </div>
        )}

        {stage === 2 && (
          <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded-xl text-xs space-y-2">
            <div className="font-bold text-amber-300 flex items-center gap-1.5">
              <Layers className="w-4 h-4 shrink-0" />
              <span>Blok Perintah yang Disarankan</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {allowedLabels.map((lbl) => (
                <span
                  key={lbl}
                  className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[11px] font-mono text-cyan-200"
                >
                  {lbl}
                </span>
              ))}
            </div>
            {structureOutline.length > 0 && (
              <div className="pt-2 border-t border-amber-500/20 space-y-1">
                <div className="text-[11px] font-semibold text-slate-300">
                  Pola kerangka langkah ({structureOutline.length} blok utama):
                </div>
                <ul className="space-y-0.5 text-[11px] font-mono text-amber-200/90">
                  {structureOutline.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {stage === 3 && (
          <div className="p-3 bg-emerald-950/35 border border-emerald-500/35 rounded-xl text-xs space-y-2.5">
            <div className="font-bold text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{level.isDebuggingChallenge ? 'Analisis Bug & Solusi' : `Penerapan ${level.conceptTitle}`}</span>
            </div>
            {level.isDebuggingChallenge && level.debugExplanation && (
              <p className="text-[11px] text-rose-200 bg-rose-950/50 border border-rose-500/30 rounded-lg p-2">
                {level.debugExplanation}
              </p>
            )}
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Gunakan kombinasi perintah paling ringkas ({level.allowF1 ? 'manfaatkan fungsi F1(), ' : ''}
              {level.allowedCommands.includes('REPEAT') ? 'bungkus pola berulang dalam Loop, ' : ''}
              lalu verifikasi lintasan dengan garis pratinjau).
            </p>
            {level.starterBlocks && onLoadStarterCode && (
              <button
                type="button"
                onClick={() => {
                  sounds.playStep();
                  onLoadStarterCode();
                  onClose();
                }}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Muat Contoh Kerangka ke Workspace</span>
              </button>
            )}
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-4 flex items-center gap-2">
          {stage < 3 && (
            <button
              type="button"
              onClick={() => handleSelectStage((stage + 1) as 2 | 3)}
              className="flex-1 min-h-[42px] px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 font-semibold text-xs rounded-xl flex items-center justify-center gap-1 transition-colors"
            >
              <span>Buka Tahap {stage + 1}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="flex-1 min-h-[42px] px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl shadow-md transition-colors"
          >
            Siap, Lanjut Coding!
          </button>
        </div>
      </div>
    </div>
  );
};
