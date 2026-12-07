import React, { useMemo, useState } from 'react';
import { ALL_LEVELS } from '../data/levels';
import { LevelDefinition, UserProgress } from '../types/game';
import {
  buildChallengeShareUrl,
  decodePeerChallenge,
  encodePeerChallenge,
  getChallengerDisplayName,
  PeerChallengePayload,
} from '../utils/challengeShare';
import { sounds } from '../utils/audio';
import { Check, Copy, Link2, Play, Swords, X } from 'lucide-react';

interface ChallengeModalProps {
  mode: 'CREATE' | 'IMPORT';
  progress: UserProgress;
  level?: LevelDefinition;
  blocksUsed?: number;
  starsEarned?: number;
  onAcceptChallenge: (challenge: PeerChallengePayload) => void;
  onClose: () => void;
}

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  mode: initialMode,
  progress,
  level,
  blocksUsed = 0,
  starsEarned = 3,
  onAcceptChallenge,
  onClose,
}) => {
  const canCreate = Boolean(level && blocksUsed > 0);
  const [tab, setTab] = useState<'CREATE' | 'IMPORT'>(canCreate ? initialMode : 'IMPORT');
  const [challengerName, setChallengerName] = useState(() => getChallengerDisplayName(progress));
  const [copiedType, setCopiedType] = useState<'CODE' | 'URL' | null>(null);
  const [importInput, setImportInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const challengePayload = useMemo<PeerChallengePayload | null>(() => {
    if (!level || blocksUsed <= 0) return null;
    return {
      levelId: level.id,
      challengerName: challengerName.trim() || 'Penjelajah Odibot',
      targetBlocks: blocksUsed,
      targetStars: starsEarned,
      createdAt: Date.now(),
    };
  }, [level, blocksUsed, starsEarned, challengerName]);

  const challengeCode = useMemo(
    () => (challengePayload ? encodePeerChallenge(challengePayload) : ''),
    [challengePayload]
  );

  const challengeUrl = useMemo(
    () => (challengePayload ? buildChallengeShareUrl(challengePayload) : ''),
    [challengePayload]
  );

  const decodedPreview = useMemo(() => {
    const trimmed = importInput.trim();
    if (!trimmed) return null;
    const parsed = decodePeerChallenge(trimmed);
    if (!parsed) return null;
    const targetLevel = ALL_LEVELS.find((l) => l.id === parsed.levelId);
    if (!targetLevel) return null;
    return { parsed, targetLevel };
  }, [importInput]);

  const copyText = async (text: string, kind: 'CODE' | 'URL') => {
    try {
      await navigator.clipboard.writeText(text);
      sounds.playClick();
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2200);
    } catch {}
  };

  const handleStartImportedChallenge = () => {
    if (!decodedPreview) {
      setImportError('Kode atau tautan tantangan tidak valid. Pastikan salinan lengkap.');
      return;
    }
    sounds.playClick();
    onAcceptChallenge(decodedPreview.parsed);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-modal-title"
    >
      <div className="game-panel relative w-full max-w-lg border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800/90 bg-slate-950/75 gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="challenge-modal-title"
              className="text-base sm:text-lg font-bold font-display text-white flex items-center gap-2 truncate"
            >
              <Swords className="w-5 h-5 text-cyan-400 shrink-0" />
              <span className="truncate">Duel & Tantangan Kode Teman</span>
            </h2>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              Adu efisiensi jumlah balok di misi yang sama bersama teman sekelas
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            aria-label="Tutup tantangan teman"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs when both available */}
        {canCreate && (
          <div className="flex items-center gap-1.5 px-5 pt-3.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setTab('CREATE');
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'CREATE'
                  ? 'bg-cyan-500/20 border border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Kirim Tantangan Saya
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setTab('IMPORT');
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === 'IMPORT'
                  ? 'bg-cyan-500/20 border border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Terima Kode Teman
            </button>
          </div>
        )}

        <div className="p-5 overflow-y-auto space-y-4">
          {tab === 'CREATE' && challengePayload && level ? (
            <>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-1 tabular-nums">
                <div className="text-xs text-slate-400">
                  Misi Tantangan · Level {level.levelNumber}
                </div>
                <div className="text-sm font-bold font-display text-white">{level.title}</div>
                <div className="text-xs text-cyan-300 font-mono font-semibold">
                  Rekormu: {blocksUsed} balok · {starsEarned}★
                </div>
              </div>

              <div>
                <label
                  htmlFor="challenger-name-input"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Nama Penantang
                </label>
                <input
                  id="challenger-name-input"
                  type="text"
                  maxLength={28}
                  value={challengerName}
                  onChange={(e) => setChallengerName(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-950/85 border border-slate-700/80 focus:border-cyan-400 focus:outline-none text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">Kode Tantangan Ringkas</div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={challengeCode}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-cyan-300 select-all"
                  />
                  <button
                    type="button"
                    onClick={() => copyText(challengeCode, 'CODE')}
                    className="game-btn-secondary min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {copiedType === 'CODE' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Disalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Salin Kode</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => copyText(challengeUrl, 'URL')}
                className="game-btn-primary w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold font-display text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                {copiedType === 'URL' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Tautan Tantangan Berhasil Disalin!</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    <span>Salin Tautan Duel Untuk Teman</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <div>
                <label
                  htmlFor="import-challenge-input"
                  className="block text-xs font-semibold text-slate-300 mb-1.5"
                >
                  Tempel Kode Tantangan atau Tautan Duel dari Teman
                </label>
                <textarea
                  id="import-challenge-input"
                  rows={3}
                  value={importInput}
                  onChange={(e) => {
                    setImportInput(e.target.value);
                    setImportError(null);
                  }}
                  placeholder="Contoh: ODICHAL1:eyJsIjoibHZsLTEtMSIsIm4iOiJC..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700/80 focus:border-cyan-400 focus:outline-none text-xs font-mono text-cyan-200 resize-none"
                />
              </div>

              {importError && (
                <div className="text-xs text-rose-300 font-medium">{importError}</div>
              )}

              {decodedPreview && (
                <div className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/45 space-y-1 tabular-nums">
                  <div className="text-xs font-semibold text-emerald-300">
                    Tantangan Terbaca · Dari {decodedPreview.parsed.challengerName}
                  </div>
                  <div className="text-sm font-bold font-display text-white">
                    Level {decodedPreview.targetLevel.levelNumber}: {decodedPreview.targetLevel.title}
                  </div>
                  <div className="text-xs text-slate-200 font-mono">
                    Target yang harus dikalahkan: ≤ {decodedPreview.parsed.targetBlocks} balok (
                    {decodedPreview.parsed.targetStars}★)
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleStartImportedChallenge}
                disabled={!decodedPreview}
                className="game-btn-primary w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 disabled:opacity-45 text-slate-950 font-bold font-display text-xs flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Terima & Mulai Duel Sekarang</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
