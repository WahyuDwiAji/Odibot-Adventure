import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  RotateCcw,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { CONCEPT_QUIZZES } from '../data/quizzes';
import { QuizScoreRecord, UserProgress } from '../types/game';
import { sounds } from '../utils/audio';
import { speakText } from '../utils/tts';

interface ConceptQuizModalProps {
  initialQuizId?: string;
  progress: UserProgress;
  ttsEnabled?: boolean;
  onSaveQuizScore: (quizId: string, record: QuizScoreRecord) => void;
  onClose: () => void;
}

export const ConceptQuizModal: React.FC<ConceptQuizModalProps> = ({
  initialQuizId,
  progress,
  ttsEnabled,
  onSaveQuizScore,
  onClose,
}) => {
  const defaultQuiz =
    CONCEPT_QUIZZES.find((q) => q.id === initialQuizId) || CONCEPT_QUIZZES[0];
  const [selectedQuizId, setSelectedQuizId] = useState<string>(defaultQuiz.id);
  const [questionIdx, setQuestionIdx] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState<boolean>(false);

  const activeQuiz = useMemo(
    () => CONCEPT_QUIZZES.find((q) => q.id === selectedQuizId) || CONCEPT_QUIZZES[0],
    [selectedQuizId]
  );

  const currentQuestion = activeQuiz.questions[questionIdx];
  const existingRecord = progress.quizScores?.[activeQuiz.id];

  const resetQuizState = (nextQuizId: string) => {
    setSelectedQuizId(nextQuizId);
    setQuestionIdx(0);
    setSelectedOption(null);
    setAnswers({});
    setFinished(false);
  };

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    const isCorrect = idx === currentQuestion.correctIndex;
    if (isCorrect) {
      sounds.playCollect();
    } else {
      sounds.playError();
    }
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: idx }));
  };

  const handleNextQuestion = () => {
    sounds.playClick();
    if (questionIdx + 1 < activeQuiz.questions.length) {
      setQuestionIdx((i) => i + 1);
      setSelectedOption(null);
    } else {
      const finalAnswers = { ...answers };
      const score = activeQuiz.questions.reduce(
        (acc, q) => (finalAnswers[q.id] === q.correctIndex ? acc + 1 : acc),
        0
      );
      const total = activeQuiz.questions.length;
      const pct = Math.round((score / total) * 100);
      const bestPercent = Math.max(pct, existingRecord?.bestPercent || 0);
      onSaveQuizScore(activeQuiz.id, {
        score: pct >= (existingRecord?.bestPercent || 0) ? score : existingRecord?.score || score,
        total,
        bestPercent,
        completedAt: new Date().toISOString(),
      });
      if (pct >= 70) sounds.playVictory();
      setFinished(true);
    }
  };

  const currentRunScore = activeQuiz.questions.reduce(
    (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
    0
  );
  const currentRunPercent = Math.round(
    (currentRunScore / Math.max(1, activeQuiz.questions.length)) * 100
  );

  return (
    <div className="fixed inset-0 z-[74] flex items-center justify-center p-2 sm:p-5 bg-slate-950/92 animate-in fade-in duration-150">
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/85 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white font-display truncate">
                Asesmen Formatif: Kuis Konsep Koding &amp; KA
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Uji pemahaman konsep sebelum atau sesudah menyelesaikan misi tiap sektor
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {ttsEnabled && !finished && currentQuestion && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  speakText(currentQuestion.prompt);
                }}
                className="min-h-[38px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 flex items-center gap-1.5 text-xs font-semibold"
                title="Bacakan soal kuis"
              >
                <Volume2 className="w-4 h-4" />
                <span className="hidden sm:inline">Baca Soal</span>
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

        {/* Quiz Selector Strip */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-950/50 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {CONCEPT_QUIZZES.map((quiz, idx) => {
            const rec = progress.quizScores?.[quiz.id];
            const isActive = quiz.id === activeQuiz.id;
            return (
              <button
                key={quiz.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  resetQuizState(quiz.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                  isActive
                    ? 'bg-cyan-600 text-slate-950 font-bold'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>Kuis Sektor {idx + 1}</span>
                {rec && (
                  <span
                    className={`font-mono text-[10px] ${
                      isActive ? 'text-slate-950/80' : 'text-emerald-300'
                    }`}
                  >
                    · {rec.bestPercent}%
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!finished && currentQuestion ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-cyan-300">{activeQuiz.title}</span>
                <span className="font-mono tabular-nums">
                  Soal {questionIdx + 1} / {activeQuiz.questions.length}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                <p className="text-sm sm:text-base font-semibold text-white leading-relaxed">
                  {currentQuestion.prompt}
                </p>

                {currentQuestion.codeSnippet && (
                  <pre className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300 overflow-x-auto">
                    {currentQuestion.codeSnippet}
                  </pre>
                )}
              </div>

              <div className="space-y-2">
                {currentQuestion.options.map((opt, idx) => {
                  const isPicked = selectedOption === idx;
                  const isCorrect = idx === currentQuestion.correctIndex;
                  const revealed = selectedOption !== null;

                  let btnClass =
                    'bg-slate-950/70 border-slate-800 hover:border-cyan-500/60 text-slate-200';
                  if (revealed) {
                    if (isCorrect) {
                      btnClass = 'bg-emerald-950/50 border-emerald-500 text-emerald-200';
                    } else if (isPicked) {
                      btnClass = 'bg-rose-950/50 border-rose-500 text-rose-200';
                    } else {
                      btnClass = 'bg-slate-950/40 border-slate-800/70 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={revealed}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full p-3.5 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition-colors ${btnClass}`}
                    >
                      <span>
                        <span className="font-mono font-bold mr-2 opacity-70">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        {opt}
                      </span>
                      {revealed && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      )}
                      {revealed && isPicked && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/35 text-xs text-cyan-100 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <strong className="text-cyan-300">Pembahasan: </strong>
                    {currentQuestion.explanation}
                  </div>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <span>
                      {questionIdx + 1 < activeQuiz.questions.length
                        ? 'Soal Berikutnya'
                        : 'Lihat Hasil'}
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-300">
                <Award className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white font-display">
                  Kuis Selesai! Skor: {currentRunScore}/{activeQuiz.questions.length} ({currentRunPercent}%)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {currentRunPercent >= 70
                    ? 'Luar biasa! Pemahaman konsep Koding & KA kamu pada sektor ini sudah sangat kuat.'
                    : 'Bagus! Coba ulangi kuis atau praktikkan kembali misi di arena untuk memperdalam konsep.'}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    resetQuizState(activeQuiz.id);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi Kuis</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onClose();
                  }}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-bold"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
