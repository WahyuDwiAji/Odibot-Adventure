import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  ChevronRight,
  ClipboardCopy,
  Clock,
  Crown,
  FileSpreadsheet,
  Flame,
  Loader2,
  LogOut,
  Play,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { CONCEPT_QUIZZES } from '../data/quizzes';
import { auth } from '../firebase';
import { signInWithGoogleAndSync } from '../services/leaderboardService';
import {
  createLiveQuizSession,
  hostAdvanceToQuestion,
  hostRevealAnswer,
  hostShowPodium,
  joinLiveQuizSession,
  submitLiveQuizAnswer,
  subscribeLiveQuizParticipants,
  subscribeLiveQuizSession,
  subscribeMyLiveParticipant,
} from '../services/liveQuizService';
import {
  LiveQuizLeaderboardEntry,
  LiveQuizParticipant,
  LiveQuizQuestionItem,
  LiveQuizSession,
  UserProgress,
} from '../types/game';
import { sounds } from '../utils/audio';
import { exportLiveQuizReportCsv } from '../utils/reportExport';
import { speakText } from '../utils/tts';
import { OdibotMascot } from './OdibotMascot';

interface LiveQuizModalProps {
  progress: UserProgress;
  ttsEnabled?: boolean;
  onUpdateProgress: (next: UserProgress) => void;
  onClose: () => void;
}

type EntryMode = 'JOIN' | 'HOST';

interface PackOption {
  id: string;
  label: string;
  questions: LiveQuizQuestionItem[];
}

const OPTION_STYLES = [
  {
    letter: 'A',
    shape: '▲',
    bg: 'bg-rose-600 hover:bg-rose-500 border-rose-400/60 text-white',
    bar: 'bg-rose-500',
    mutedBg: 'bg-rose-950/50 border-rose-700/50 text-rose-200',
  },
  {
    letter: 'B',
    shape: '◆',
    bg: 'bg-sky-600 hover:bg-sky-500 border-sky-400/60 text-white',
    bar: 'bg-sky-500',
    mutedBg: 'bg-sky-950/50 border-sky-700/50 text-sky-200',
  },
  {
    letter: 'C',
    shape: '●',
    bg: 'bg-amber-500 hover:bg-amber-400 border-amber-300/70 text-slate-950',
    bar: 'bg-amber-400',
    mutedBg: 'bg-amber-950/50 border-amber-700/50 text-amber-200',
  },
  {
    letter: 'D',
    shape: '■',
    bg: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/60 text-white',
    bar: 'bg-emerald-500',
    mutedBg: 'bg-emerald-950/50 border-emerald-700/50 text-emerald-200',
  },
] as const;

export const LiveQuizModal: React.FC<LiveQuizModalProps> = ({
  progress,
  ttsEnabled,
  onUpdateProgress,
  onClose,
}) => {
  const [entryMode, setEntryMode] = useState<EntryMode>('JOIN');
  const [isSignedIn, setIsSignedIn] = useState<boolean>(() =>
    Boolean(auth.currentUser && auth.currentUser.emailVerified)
  );
  const [authBusy, setAuthBusy] = useState(false);

  // Join inputs
  const [pinInput, setPinInput] = useState('');
  const [nicknameInput, setNicknameInput] = useState(
    progress.userProfile?.displayName || auth.currentUser?.displayName || ''
  );

  // Host setup inputs
  const [hostTitle, setHostTitle] = useState('Turnamen Kuis Koding & KA Odibot');
  const [selectedPackId, setSelectedPackId] = useState('pack-mix-10');
  const [timeLimitSec, setTimeLimitSec] = useState<number>(20);
  const [customQuestions, setCustomQuestions] = useState<LiveQuizQuestionItem[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [customOpts, setCustomOpts] = useState<[string, string, string, string]>([
    '',
    '',
    '',
    '',
  ]);
  const [customCorrect, setCustomCorrect] = useState<number>(0);
  const [customExplain, setCustomExplain] = useState('');

  // Active live room state
  const [activePin, setActivePin] = useState<string | null>(null);
  const [role, setRole] = useState<'HOST' | 'PLAYER' | null>(null);
  const [session, setSession] = useState<LiveQuizSession | null>(null);
  const [participants, setParticipants] = useState<LiveQuizParticipant[]>([]);
  const [myParticipant, setMyParticipant] = useState<LiveQuizParticipant | null>(null);

  // Interaction & feedback state
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [localAnsweredIdx, setLocalAnsweredIdx] = useState<number>(-1);
  const [localChoice, setLocalChoice] = useState<number>(-1);

  const localPhaseStartRef = useRef<number>(Date.now());
  const lastBeepSecRef = useRef<number>(-1);
  const autoRevealLockRef = useRef<number>(-1);
  const podiumChimedRef = useRef<boolean>(false);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((user) => {
      setIsSignedIn(Boolean(user && user.emailVerified));
      if (user?.displayName && !nicknameInput) {
        setNicknameInput(user.displayName.slice(0, 30));
      }
    });
    return () => unsub();
  }, [nicknameInput]);

  const packOptions: PackOption[] = useMemo(() => {
    const allQuestions: LiveQuizQuestionItem[] = CONCEPT_QUIZZES.flatMap((q) => q.questions);
    const mixQuestions: LiveQuizQuestionItem[] = [
      CONCEPT_QUIZZES[0]?.questions[0],
      CONCEPT_QUIZZES[0]?.questions[1],
      CONCEPT_QUIZZES[1]?.questions[0],
      CONCEPT_QUIZZES[1]?.questions[2],
      CONCEPT_QUIZZES[2]?.questions[0],
      CONCEPT_QUIZZES[3]?.questions[0],
      CONCEPT_QUIZZES[3]?.questions[2],
      CONCEPT_QUIZZES[4]?.questions[0],
      CONCEPT_QUIZZES[4]?.questions[2],
      CONCEPT_QUIZZES[5]?.questions[0],
    ].filter(Boolean) as LiveQuizQuestionItem[];

    return [
      {
        id: 'pack-mix-10',
        label: `Paket Campuran Sektor 1–7 (${mixQuestions.length} Soal)`,
        questions: mixQuestions,
      },
      {
        id: 'pack-all-18',
        label: `Paket Lengkap Semua Sektor (${allQuestions.length} Soal)`,
        questions: allQuestions,
      },
      ...CONCEPT_QUIZZES.map((q) => ({
        id: q.id,
        label: `${q.title} (${q.questions.length} Soal)`,
        questions: q.questions,
      })),
    ];
  }, []);

  // Subscribe to session document when activePin is set
  useEffect(() => {
    if (!activePin) return;
    const unsubSession = subscribeLiveQuizSession(
      activePin,
      (next) => {
        setSession((prev) => {
          if (
            next &&
            (!prev ||
              prev.status !== next.status ||
              prev.currentQuestionIndex !== next.currentQuestionIndex)
          ) {
            localPhaseStartRef.current = next.updatedAtMs || Date.now();
            lastBeepSecRef.current = -1;
            if (next.status === 'QUESTION') {
              autoRevealLockRef.current = -1;
            }
            if (next.status === 'PODIUM' && !podiumChimedRef.current) {
              podiumChimedRef.current = true;
              sounds.playVictory();
            }
          }
          return next;
        });
      },
      (err) => setErrorMsg(err.message)
    );

    if (role === 'HOST') {
      const unsubParts = subscribeLiveQuizParticipants(
        activePin,
        (list) => setParticipants(list),
        (err) => setErrorMsg(err.message)
      );
      return () => {
        unsubSession();
        unsubParts();
      };
    }

    const unsubMe = subscribeMyLiveParticipant(
      activePin,
      (me) => setMyParticipant(me),
      (err) => setErrorMsg(err.message)
    );
    return () => {
      unsubSession();
      unsubMe();
    };
  }, [activePin, role]);

  // Countdown tick while QUESTION is active
  useEffect(() => {
    if (!session || session.status !== 'QUESTION') return;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);
    return () => window.clearInterval(id);
  }, [session?.status, session?.currentQuestionIndex]);

  const currentQuestion = useMemo(() => {
    if (!session) return undefined;
    return session.questions[session.currentQuestionIndex];
  }, [session]);

  const phaseStartMs = session?.updatedAtMs || localPhaseStartRef.current;
  const elapsedSec = Math.max(0, (nowMs - phaseStartMs) / 1000);
  const remainingSec = session ? Math.max(0, session.timeLimitSec - elapsedSec) : 0;
  const remainingCeil = Math.ceil(remainingSec);
  const timerPercent = session
    ? Math.max(0, Math.min(100, (remainingSec / Math.max(1, session.timeLimitSec)) * 100))
    : 0;

  // Countdown audio cue on final 5 seconds
  useEffect(() => {
    if (!session || session.status !== 'QUESTION') return;
    if (remainingCeil > 0 && remainingCeil <= 5 && remainingCeil !== lastBeepSecRef.current) {
      lastBeepSecRef.current = remainingCeil;
      sounds.playCountdownBeep(remainingCeil <= 2);
    }
  }, [session?.status, remainingCeil]);

  const answeredCountForCurrent = useMemo(() => {
    if (!session) return 0;
    return participants.filter((p) => p.lastAnsweredIndex === session.currentQuestionIndex).length;
  }, [participants, session]);

  const handleHostReveal = useCallback(async () => {
    if (!session || role !== 'HOST') return;
    try {
      await hostRevealAnswer(session.pin, session.currentQuestionIndex, participants);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menampilkan hasil soal.');
    }
  }, [session, role, participants]);

  // Auto-reveal when countdown ends OR all connected players answered
  useEffect(() => {
    if (role !== 'HOST' || !session || session.status !== 'QUESTION') return;
    const allAnswered =
      participants.length > 0 && answeredCountForCurrent >= participants.length;
    const timeUp = remainingSec <= 0;
    if ((timeUp || allAnswered) && autoRevealLockRef.current !== session.currentQuestionIndex) {
      autoRevealLockRef.current = session.currentQuestionIndex;
      const delay = allAnswered && !timeUp ? 500 : 150;
      const t = window.setTimeout(() => {
        void handleHostReveal();
      }, delay);
      return () => window.clearTimeout(t);
    }
  }, [
    role,
    session,
    participants.length,
    answeredCountForCurrent,
    remainingSec,
    handleHostReveal,
  ]);

  const handleGoogleSignIn = async () => {
    sounds.playClick();
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      const updated = await signInWithGoogleAndSync(progress);
      onUpdateProgress(updated);
      try {
        localStorage.setItem('kodibot_progress', JSON.stringify(updated));
      } catch {}
      setIsSignedIn(true);
      if (updated.userProfile?.displayName) {
        setNicknameInput(updated.userProfile.displayName.slice(0, 30));
      }
      sounds.playCollect();
    } catch {
      setErrorMsg('Masuk Google dibatalkan atau gagal. Silakan coba lagi.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddCustomQuestion = () => {
    sounds.playClick();
    if (!customPrompt.trim() || customOpts.some((o) => !o.trim())) {
      setErrorMsg('Lengkapi teks pertanyaan dan keempat opsi jawaban A/B/C/D.');
      return;
    }
    if (customQuestions.length >= 10) {
      setErrorMsg('Maksimal 10 soal kustom tambahan per sesi.');
      return;
    }
    const nextQ: LiveQuizQuestionItem = {
      id: `custom-${Date.now().toString(36)}`,
      prompt: customPrompt.trim(),
      options: [
        customOpts[0].trim(),
        customOpts[1].trim(),
        customOpts[2].trim(),
        customOpts[3].trim(),
      ],
      correctIndex: customCorrect,
      explanation:
        customExplain.trim() ||
        `Jawaban benar adalah opsi ${OPTION_STYLES[customCorrect].letter}.`,
    };
    setCustomQuestions((prev) => [...prev, nextQ]);
    setCustomPrompt('');
    setCustomOpts(['', '', '', '']);
    setCustomCorrect(0);
    setCustomExplain('');
    setShowCustomForm(false);
    setErrorMsg(null);
  };

  const handleCreateLiveQuiz = async () => {
    sounds.playClick();
    setBusy(true);
    setErrorMsg(null);
    try {
      const chosenPack =
        packOptions.find((p) => p.id === selectedPackId) || packOptions[0];
      const mergedQuestions = [...chosenPack.questions, ...customQuestions].slice(0, 20);
      const created = await createLiveQuizSession({
        hostName: nicknameInput.trim() || progress.userProfile?.displayName || 'Guru Host',
        title: hostTitle.trim() || 'Kuis Live Odibot',
        quizPackId: chosenPack.id,
        timeLimitSec,
        questions: mergedQuestions,
      });
      podiumChimedRef.current = false;
      setRole('HOST');
      setActivePin(created.pin);
      setSession(created);
      setParticipants([]);
      sounds.playCollect();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat Kuis Live.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinLiveQuiz = async () => {
    sounds.playClick();
    setBusy(true);
    setErrorMsg(null);
    try {
      const joined = await joinLiveQuizSession({
        pin: pinInput,
        displayName:
          nicknameInput.trim() || progress.userProfile?.displayName || 'Pemain Odibot',
        skinId: progress.customSkin || 'CYAN',
      });
      podiumChimedRef.current = false;
      setRole('PLAYER');
      setActivePin(joined.pin);
      setSession(joined);
      setLocalAnsweredIdx(-1);
      setLocalChoice(-1);
      sounds.playCollect();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal bergabung ke Kuis Live.');
    } finally {
      setBusy(false);
    }
  };

  const handleHostStartOrNext = async () => {
    if (!session || role !== 'HOST') return;
    sounds.playClick();
    setBusy(true);
    setErrorMsg(null);
    try {
      if (session.status === 'LOBBY') {
        await hostAdvanceToQuestion(session.pin, 0);
      } else if (session.status === 'REVEAL') {
        const nextIdx = session.currentQuestionIndex + 1;
        if (nextIdx < session.questions.length) {
          await hostAdvanceToQuestion(session.pin, nextIdx);
        } else {
          await hostShowPodium(session.pin, participants);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal melanjutkan sesi.');
    } finally {
      setBusy(false);
    }
  };

  const handlePlayerAnswer = async (choiceIndex: number) => {
    if (!session || !currentQuestion || !myParticipant) return;
    const qIdx = session.currentQuestionIndex;
    if (
      session.status !== 'QUESTION' ||
      myParticipant.lastAnsweredIndex >= qIdx ||
      localAnsweredIdx >= qIdx
    ) {
      return;
    }

    setLocalAnsweredIdx(qIdx);
    setLocalChoice(choiceIndex);
    sounds.playClick();

    const ratio = Math.max(0, Math.min(1, remainingSec / Math.max(1, session.timeLimitSec)));
    try {
      const res = await submitLiveQuizAnswer({
        pin: session.pin,
        questionIndex: qIdx,
        choiceIndex,
        correctIndex: currentQuestion.correctIndex,
        remainingRatio: ratio,
        currentParticipant: myParticipant,
      });
      if (res.isCorrect) {
        sounds.playCollect();
      } else {
        sounds.playBump();
      }
    } catch (err) {
      setLocalAnsweredIdx(-1);
      setLocalChoice(-1);
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim jawaban.');
    }
  };

  const handleLeaveSession = () => {
    sounds.playClick();
    setActivePin(null);
    setRole(null);
    setSession(null);
    setParticipants([]);
    setMyParticipant(null);
    setLocalAnsweredIdx(-1);
    setLocalChoice(-1);
    setErrorMsg(null);
  };

  const handleCopyPin = () => {
    if (!session) return;
    sounds.playClick();
    try {
      navigator.clipboard?.writeText(session.pin)?.catch(() => {});
    } catch {}
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 1800);
  };

  const podiumList: LiveQuizLeaderboardEntry[] = useMemo(() => {
    if (role === 'HOST' && participants.length > 0) {
      return participants.map((p) => ({
        uid: p.uid,
        displayName: p.displayName,
        skinId: p.skinId,
        score: p.score,
        streak: p.streak,
        correctCount: p.correctCount,
      }));
    }
    return session?.leaderboardTop || [];
  }, [role, participants, session?.leaderboardTop]);

  const myRank = useMemo(() => {
    if (!myParticipant) return -1;
    const idx = podiumList.findIndex((entry) => entry.uid === myParticipant.uid);
    return idx >= 0 ? idx + 1 : -1;
  }, [podiumList, myParticipant]);

  const playerAnsweredCurrent = Boolean(
    session &&
      (localAnsweredIdx === session.currentQuestionIndex ||
        (myParticipant && myParticipant.lastAnsweredIndex === session.currentQuestionIndex))
  );

  const playerChoiceForCurrent =
    session && localAnsweredIdx === session.currentQuestionIndex
      ? localChoice
      : session && myParticipant && myParticipant.lastAnsweredIndex === session.currentQuestionIndex
      ? myParticipant.lastAnswerChoice
      : -1;

  return (
    <div className="fixed inset-0 z-[76] flex items-center justify-center p-2 sm:p-5 bg-slate-950/92 animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/90 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/40 flex items-center justify-center text-fuchsia-300 shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white font-display truncate">
                Kuis Live Odibot (Arena Real-Time)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {session
                  ? `PIN ${session.pin} · ${session.title}`
                  : 'Kompetisi kuis serentak dengan PIN Game, timer cepat, streak, & podium juara'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {ttsEnabled && session?.status === 'QUESTION' && currentQuestion && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  speakText(currentQuestion.prompt);
                }}
                className="min-h-[38px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 flex items-center gap-1.5 text-xs font-semibold"
                title="Bacakan soal"
              >
                <Volume2 className="w-4 h-4" />
                <span className="hidden sm:inline">Baca Soal</span>
              </button>
            )}
            {session && (
              <button
                type="button"
                onClick={handleLeaveSession}
                className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-rose-950/70 text-slate-300 hover:text-rose-200 text-xs font-semibold flex items-center gap-1.5"
                title="Keluar dari arena kuis"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Keluar Arena</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
              title="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/45 text-xs text-rose-200 flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-rose-300 hover:text-white font-bold shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Auth Prompt if not signed in */}
          {!isSignedIn && !session && (
            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-amber-200 font-display">
                  Masuk dengan Google untuk Bermain Live Multi-Perangkat
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Kuis Live menyinkronkan PIN room, jawaban cepat, dan podium skor secara real-time melalui Firebase Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
              >
                {authBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-blue-600" />}
                <span>{authBusy ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
              </button>
            </div>
          )}

          {/* ENTRY SETUP SCREEN */}
          {!session && (
            <div className="space-y-5">
              <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setEntryMode('JOIN');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    entryMode === 'JOIN'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Gabung PIN (Pemain / Siswa)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setEntryMode('HOST');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    entryMode === 'HOST'
                      ? 'bg-fuchsia-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Buat Kuis Live (Host / Guru)
                </button>
              </div>

              {entryMode === 'JOIN' ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                  <div className="md:col-span-7 p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4">
                    <div>
                      <h3 className="text-base font-bold text-white font-display">
                        Masukkan PIN Game dari Guru / Host
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Jawab cepat untuk mendapatkan hingga 1.500 poin per soal termasuk bonus streak!
                      </p>
                    </div>

                    <div className="space-y-3">
                      <label className="block">
                        <span className="text-xs font-semibold text-slate-300 block mb-1">
                          PIN Game (6 Digit)
                        </span>
                        <input
                          type="text"
                          maxLength={10}
                          value={pinInput}
                          onChange={(e) =>
                            setPinInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                          }
                          placeholder="Contoh: 482915"
                          className="w-full min-h-[48px] px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xl font-mono font-black tracking-[0.25em] text-center text-cyan-300 placeholder:tracking-normal placeholder:text-sm placeholder:font-sans placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-semibold text-slate-300 block mb-1">
                          Nama Panggilan di Panggung
                        </span>
                        <input
                          type="text"
                          maxLength={30}
                          value={nicknameInput}
                          onChange={(e) => setNicknameInput(e.target.value)}
                          placeholder="Misal: Raka Coder"
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-400"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleJoinLiveQuiz()}
                      disabled={busy || !isSignedIn}
                      className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-cyan-500/20"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                      <span>Gabung Arena Live</span>
                    </button>
                  </div>

                  <div className="md:col-span-5 p-5 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col items-center justify-center text-center space-y-3">
                    <OdibotMascot
                      size="md"
                      skinId={progress.customSkin || 'CYAN'}
                      mood="happy"
                    />
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-white">
                        Aturan Skor Kuis Live
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Jawaban benar bernilai <span className="text-cyan-300 font-mono">500</span> poin dasar + bonus kecepatan hingga <span className="text-amber-300 font-mono">+500</span> + bonus beruntun hingga <span className="text-rose-300 font-mono">+500</span>.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 p-5 rounded-2xl bg-slate-950/80 border border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs font-semibold text-slate-300 block mb-1">
                        Judul Sesi Kuis Live
                      </span>
                      <input
                        type="text"
                        maxLength={100}
                        value={hostTitle}
                        onChange={(e) => setHostTitle(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-fuchsia-400"
                      />
                    </label>

                    <label className="block">
                      <span className="text-xs font-semibold text-slate-300 block mb-1">
                        Nama Host / Guru
                      </span>
                      <input
                        type="text"
                        maxLength={50}
                        value={nicknameInput}
                        onChange={(e) => setNicknameInput(e.target.value)}
                        placeholder="Guru Pengampu"
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-fuchsia-400"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <label className="block sm:col-span-8">
                      <span className="text-xs font-semibold text-slate-300 block mb-1">
                        Pilih Paket Soal Koding &amp; KA
                      </span>
                      <select
                        value={selectedPackId}
                        onChange={(e) => setSelectedPackId(e.target.value)}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-fuchsia-400"
                      >
                        {packOptions.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="sm:col-span-4">
                      <span className="text-xs font-semibold text-slate-300 block mb-1">
                        Durasi per Soal
                      </span>
                      <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-700 rounded-xl">
                        {[15, 20, 30].map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setTimeLimitSec(sec);
                            }}
                            className={`flex-1 min-h-[32px] rounded-lg text-xs font-mono font-bold transition-colors ${
                              timeLimitSec === sec
                                ? 'bg-fuchsia-500 text-slate-950'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {sec}d
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Optional Custom Question Builder */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-300">
                        Soal Kustom Tambahan Guru ({customQuestions.length}/10)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowCustomForm((v) => !v);
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showCustomForm ? 'Tutup Form' : 'Tambah Soal Kustom'}</span>
                      </button>
                    </div>

                    {customQuestions.length > 0 && (
                      <div className="space-y-1.5">
                        {customQuestions.map((cq, idx) => (
                          <div
                            key={cq.id}
                            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-slate-200">
                              +{idx + 1}. {cq.prompt} (Kunci: {OPTION_STYLES[cq.correctIndex].letter})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCustomQuestions((prev) => prev.filter((item) => item.id !== cq.id))
                              }
                              className="text-slate-400 hover:text-rose-400 p-1 shrink-0"
                              title="Hapus soal"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {showCustomForm && (
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-700 space-y-2.5">
                        <input
                          type="text"
                          maxLength={320}
                          value={customPrompt}
                          onChange={(e) => setCustomPrompt(e.target.value)}
                          placeholder="Tulis pertanyaan kustom..."
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {([0, 1, 2, 3] as const).map((optIdx) => (
                            <div key={optIdx} className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCustomCorrect(optIdx)}
                                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-bold shrink-0 border ${
                                  customCorrect === optIdx
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                                    : 'bg-slate-800 text-slate-300 border-slate-700'
                                }`}
                                title="Jadikan jawaban benar"
                              >
                                {OPTION_STYLES[optIdx].letter}
                                {customCorrect === optIdx ? ' ✓' : ''}
                              </button>
                              <input
                                type="text"
                                maxLength={160}
                                value={customOpts[optIdx]}
                                onChange={(e) => {
                                  const next: [string, string, string, string] = [...customOpts] as [
                                    string,
                                    string,
                                    string,
                                    string,
                                  ];
                                  next[optIdx] = e.target.value;
                                  setCustomOpts(next);
                                }}
                                placeholder={`Opsi ${OPTION_STYLES[optIdx].letter}`}
                                className="flex-1 min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                              />
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            maxLength={240}
                            value={customExplain}
                            onChange={(e) => setCustomExplain(e.target.value)}
                            placeholder="Pembahasan singkat (opsional)"
                            className="flex-1 min-h-[36px] px-3 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomQuestion}
                            className="min-h-[36px] px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs shrink-0"
                          >
                            Simpan Soal
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCreateLiveQuiz()}
                    disabled={busy || !isSignedIn}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 hover:from-fuchsia-400 hover:to-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radio className="w-4 h-4" />}
                    <span>Buka Lobby &amp; Buat PIN Game</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ACTIVE SESSION: LOBBY */}
          {session && session.status === 'LOBBY' && (
            <div className="space-y-5">
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-950 border border-cyan-500/40 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-cyan-300">
                    PIN Game Kuis Live · {session.questions.length} Soal · {session.timeLimitSec} detik/soal
                  </div>
                  <div className="text-3xl sm:text-5xl font-black font-mono tabular-nums tracking-[0.22em] text-white mt-1">
                    {session.pin}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyPin}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    {copiedPin ? <Check className="w-4 h-4 text-emerald-400" /> : <ClipboardCopy className="w-4 h-4" />}
                    <span>{copiedPin ? 'PIN Disalin' : 'Salin PIN'}</span>
                  </button>

                  {role === 'HOST' && (
                    <button
                      type="button"
                      onClick={() => void handleHostStartOrNext()}
                      disabled={busy}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center gap-2 shadow-lg"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
                      <span>Mulai Kuis Sekarang!</span>
                    </button>
                  )}
                </div>
              </div>

              {role === 'HOST' ? (
                <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-cyan-400" />
                      <span>Peserta di Lobby ({participants.length})</span>
                    </span>
                    <span className="text-slate-400">
                      Menunggu siswa memasukkan PIN di perangkat mereka
                    </span>
                  </div>
                  {participants.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Belum ada pemain yang masuk. Bagikan PIN <strong className="font-mono text-cyan-300">{session.pin}</strong> kepada kelas.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {participants.map((p) => (
                        <div
                          key={p.uid}
                          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2.5"
                        >
                          <OdibotMascot size="sm" skinId={p.skinId} />
                          <span className="text-xs font-bold text-white truncate">
                            {p.displayName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-8 px-4 rounded-2xl bg-slate-950/75 border border-slate-800 text-center space-y-3">
                  <div className="flex justify-center">
                    <OdibotMascot
                      size="md"
                      skinId={myParticipant?.skinId || progress.customSkin || 'CYAN'}
                      mood="happy"
                    />
                  </div>
                  <h3 className="text-lg font-bold text-white font-display">
                    Kamu Sudah Masuk sebagai {myParticipant?.displayName || nicknameInput}!
                  </h3>
                  <p className="text-xs text-slate-400">
                    Lihat namamu di layar Host/Guru. Pertanyaan pertama akan muncul otomatis saat kuis dimulai.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ACTIVE SESSION: QUESTION */}
          {session && session.status === 'QUESTION' && currentQuestion && (
            <div className="space-y-4">
              {/* Top telemetry strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="font-bold text-cyan-300 font-mono tabular-nums">
                  Soal {session.currentQuestionIndex + 1} / {session.questions.length}
                </span>

                <div className="flex items-center gap-4">
                  {role === 'HOST' && (
                    <span className="font-mono tabular-nums text-emerald-300 font-semibold">
                      {answeredCountForCurrent}/{participants.length} Menjawab
                    </span>
                  )}
                  <span
                    className={`flex items-center gap-1.5 font-mono tabular-nums text-base font-black ${
                      remainingCeil <= 5 ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{remainingCeil}d</span>
                  </span>
                </div>
              </div>

              {/* Smooth Timer Bar */}
              <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    remainingCeil <= 5 ? 'bg-rose-500' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${timerPercent}%` }}
                />
              </div>

              {/* Prompt Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <p className="text-base sm:text-xl font-bold text-white leading-snug">
                  {currentQuestion.prompt}
                </p>
                {currentQuestion.codeSnippet && (
                  <pre className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs sm:text-sm font-mono text-cyan-300 overflow-x-auto">
                    {currentQuestion.codeSnippet}
                  </pre>
                )}
              </div>

              {/* 4 Kahoot Dual-Coded Answer Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuestion.options.map((opt, idx) => {
                  const style = OPTION_STYLES[idx] || OPTION_STYLES[0];
                  const isChosen = playerChoiceForCurrent === idx;
                  const locked = role === 'HOST' || Boolean(playerAnsweredCurrent);

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={locked}
                      onClick={() => void handlePlayerAnswer(idx)}
                      className={`min-h-[72px] p-4 rounded-2xl border-2 text-left flex items-center gap-3.5 transition-transform active:scale-[0.98] ${
                        role === 'PLAYER' && playerAnsweredCurrent
                          ? isChosen
                            ? `${style.bg} ring-4 ring-white/80`
                            : `${style.mutedBg} opacity-55`
                          : style.bg
                      }`}
                    >
                      <span className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center text-lg font-black shrink-0">
                        {style.shape}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-mono font-bold opacity-85">
                          Pilihan {style.letter}
                        </div>
                        <div className="text-sm sm:text-base font-bold leading-snug break-words">
                          {opt}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {role === 'PLAYER' && playerAnsweredCurrent && (
                <div className="p-3.5 rounded-xl bg-cyan-950/50 border border-cyan-500/40 text-center text-xs sm:text-sm font-semibold text-cyan-200">
                  Jawaban terkunci! Menunggu waktu habis &amp; Host membuka pembahasan...
                </div>
              )}

              {role === 'HOST' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleHostReveal()}
                    className="min-h-[42px] px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <span>Tampilkan Jawaban &amp; Klasemen</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ACTIVE SESSION: REVEAL */}
          {session && session.status === 'REVEAL' && currentQuestion && (
            <div className="space-y-4">
              {role === 'PLAYER' && myParticipant && (
                <div
                  className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                    myParticipant.lastAnsweredIndex === session.currentQuestionIndex &&
                    myParticipant.lastPointsEarned > 0
                      ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-100'
                      : 'bg-rose-950/50 border-rose-500/50 text-rose-100'
                  }`}
                >
                  <div>
                    <div className="text-sm sm:text-base font-bold font-display">
                      {myParticipant.lastAnsweredIndex !== session.currentQuestionIndex
                        ? 'Waktu Habis! Kamu belum memilih jawaban.'
                        : myParticipant.lastPointsEarned > 0
                        ? `Benar! +${myParticipant.lastPointsEarned} Poin`
                        : 'Belum Tepat · Tetap semangat di soal berikutnya!'}
                    </div>
                    <div className="text-xs opacity-85 mt-0.5 font-mono tabular-nums">
                      Total Skor: {myParticipant.score} · Streak: {myParticipant.streak}
                    </div>
                  </div>
                  {myParticipant.streak >= 2 && (
                    <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold">
                      <Flame className="w-4 h-4 text-amber-400" />
                      <span>Streak {myParticipant.streak}x</span>
                    </div>
                  )}
                </div>
              )}

              {/* Distribution Bar Chart & Correct Explanation */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="text-xs font-bold text-white">
                  Distribusi Jawaban &amp; Kunci Benar: {OPTION_STYLES[currentQuestion.correctIndex]?.letter}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const style = OPTION_STYLES[idx] || OPTION_STYLES[0];
                    const count = session.answerCounts[idx] || 0;
                    const maxCount = Math.max(1, ...session.answerCounts);
                    const pctHeight = Math.round((count / maxCount) * 100);
                    const isCorrect = idx === currentQuestion.correctIndex;
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border space-y-2 ${
                          isCorrect
                            ? 'bg-emerald-950/45 border-emerald-500'
                            : 'bg-slate-900 border-slate-800 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-mono font-bold">
                          <span>
                            {style.shape} {style.letter} {isCorrect ? '✓' : ''}
                          </span>
                          <span className="tabular-nums">{count}</span>
                        </div>
                        <div className="h-14 w-full bg-slate-950 rounded-lg flex items-end p-1">
                          <div
                            className={`w-full rounded ${style.bar} transition-all duration-300`}
                            style={{ height: `${Math.max(count > 0 ? 18 : 4, pctHeight)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-300 line-clamp-2">{opt}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-500/35 text-xs text-cyan-100 leading-relaxed">
                  <strong className="text-cyan-300">Pembahasan: </strong>
                  {currentQuestion.explanation}
                </div>
              </div>

              {/* Top 5 Leaderboard */}
              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Trophy className="w-4 h-4" />
                    <span>Klasemen Top 5 Sementara</span>
                  </span>
                  {role === 'HOST' && (
                    <button
                      type="button"
                      onClick={() => void handleHostStartOrNext()}
                      disabled={busy}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <span>
                        {session.currentQuestionIndex + 1 < session.questions.length
                          ? `Soal Berikutnya (${session.currentQuestionIndex + 2}/${session.questions.length})`
                          : 'Lihat Podium Juara'}
                      </span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="divide-y divide-slate-800/80">
                  {podiumList.slice(0, 5).map((entry, idx) => (
                    <div
                      key={entry.uid}
                      className="py-2 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-mono font-bold text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <OdibotMascot size="sm" skinId={entry.skinId} />
                        <span className="font-bold text-white truncate">
                          {entry.displayName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        {entry.streak >= 2 && (
                          <span className="text-amber-300">🔥{entry.streak}</span>
                        )}
                        <span className="font-bold text-cyan-300">{entry.score}</span>
                      </div>
                    </div>
                  ))}
                  {podiumList.length === 0 && (
                    <div className="py-3 text-xs text-slate-500 text-center">
                      Belum ada poin tercatat pada ronde ini.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACTIVE SESSION: PODIUM */}
          {session && session.status === 'PODIUM' && (
            <div className="space-y-5">
              <div className="text-center space-y-1">
                <h3 className="text-xl sm:text-2xl font-black text-white font-display">
                  Podium Juara Kuis Live!
                </h3>
                {role === 'PLAYER' && myParticipant && (
                  <p className="text-xs sm:text-sm text-cyan-300 font-semibold">
                    Peringkat Kamu: #{myRank > 0 ? myRank : '-'} · Skor {myParticipant.score} ({myParticipant.correctCount}/{session.questions.length} Benar)
                  </p>
                )}
              </div>

              {/* Top 3 Kahoot Podium */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-4 items-end max-w-2xl mx-auto pt-2">
                {/* 2nd Place */}
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-600/70 text-center space-y-2 min-h-[148px] flex flex-col justify-end">
                  {podiumList[1] ? (
                    <>
                      <div className="flex justify-center">
                        <OdibotMascot size="sm" skinId={podiumList[1].skinId} />
                      </div>
                      <div className="text-xs font-bold text-slate-200 truncate">
                        {podiumList[1].displayName}
                      </div>
                      <div className="text-xs font-mono font-bold text-slate-300 tabular-nums">
                        {podiumList[1].score}
                      </div>
                      <div className="py-1.5 rounded-lg bg-slate-700/70 text-xs font-black text-white">
                        Juara 2
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-600 pb-6">-</div>
                  )}
                </div>

                {/* 1st Place */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-b from-amber-950/70 to-slate-950 border-2 border-amber-400/80 text-center space-y-2 min-h-[184px] flex flex-col justify-end shadow-xl">
                  {podiumList[0] ? (
                    <>
                      <div className="flex justify-center">
                        <Crown className="w-6 h-6 text-amber-400" />
                      </div>
                      <div className="flex justify-center">
                        <OdibotMascot size="sm" skinId={podiumList[0].skinId} mood="happy" />
                      </div>
                      <div className="text-sm font-black text-white truncate">
                        {podiumList[0].displayName}
                      </div>
                      <div className="text-sm font-mono font-black text-amber-300 tabular-nums">
                        {podiumList[0].score}
                      </div>
                      <div className="py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-black">
                        Juara 1
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-600 pb-8">-</div>
                  )}
                </div>

                {/* 3rd Place */}
                <div className="p-3 rounded-2xl bg-slate-950 border border-orange-700/60 text-center space-y-2 min-h-[132px] flex flex-col justify-end">
                  {podiumList[2] ? (
                    <>
                      <div className="flex justify-center">
                        <OdibotMascot size="sm" skinId={podiumList[2].skinId} />
                      </div>
                      <div className="text-xs font-bold text-orange-200 truncate">
                        {podiumList[2].displayName}
                      </div>
                      <div className="text-xs font-mono font-bold text-orange-300 tabular-nums">
                        {podiumList[2].score}
                      </div>
                      <div className="py-1 rounded-lg bg-orange-900/70 text-xs font-black text-orange-100">
                        Juara 3
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-slate-600 pb-4">-</div>
                  )}
                </div>
              </div>

              {/* Full Ranking + Host Export */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-cyan-400" />
                    <span>Rekap Skor Akhir ({podiumList.length} Peserta)</span>
                  </span>
                  {role === 'HOST' && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        exportLiveQuizReportCsv({
                          pin: session.pin,
                          title: session.title,
                          hostName: session.hostName,
                          totalQuestions: session.questions.length,
                          participants: podiumList,
                        });
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Ekspor Hasil CSV</span>
                    </button>
                  )}
                </div>

                <div className="max-h-48 overflow-y-auto divide-y divide-slate-800/80 text-xs">
                  {podiumList.map((entry, idx) => (
                    <div
                      key={entry.uid}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-6 font-mono font-bold text-slate-400 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-white truncate">
                          {entry.displayName}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                        <span className="text-emerald-300">
                          {entry.correctCount}/{session.questions.length} benar
                        </span>
                        <span className="font-bold text-amber-300">{entry.score} pt</span>
                      </div>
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
