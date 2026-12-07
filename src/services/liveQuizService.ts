import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  LiveQuizLeaderboardEntry,
  LiveQuizParticipant,
  LiveQuizQuestionItem,
  LiveQuizSession,
  LiveQuizStatus,
  RobotSkinId,
} from '../types/game';

const VALID_SKINS: readonly RobotSkinId[] = [
  'CYAN',
  'NEON_VOLT',
  'CYBER_PINK',
  'EMERALD',
  'GOLDEN',
  'NEKO_MOCHI',
  'DINO_CUB',
  'COSMIC_BUNNY',
];

function sanitizeSkin(raw: unknown): RobotSkinId {
  return VALID_SKINS.includes(raw as RobotSkinId) ? (raw as RobotSkinId) : 'CYAN';
}

function generateNumericPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

function toMillis(val: unknown): number | undefined {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
}

function sanitizeQuestion(q: LiveQuizQuestionItem, index: number): Record<string, unknown> {
  const cleanOptions = (q.options || ['A', 'B', 'C', 'D'])
    .slice(0, 4)
    .map((o) => String(o || '-').trim().slice(0, 180) || '-');
  while (cleanOptions.length < 4) {
    cleanOptions.push('-');
  }

  const out: Record<string, unknown> = {
    id: String(q.id || `lq-${index + 1}`).slice(0, 32),
    prompt: String(q.prompt || 'Pertanyaan Koding').trim().slice(0, 320),
    options: cleanOptions,
    correctIndex: Math.max(0, Math.min(3, Math.round(Number(q.correctIndex) || 0))),
    explanation: String(q.explanation || 'Periksa kembali alur logika pada kode.').trim().slice(0, 320),
  };
  if (q.codeSnippet && q.codeSnippet.trim()) {
    out.codeSnippet = q.codeSnippet.trim().slice(0, 400);
  }
  return out;
}

function mapDocToSession(data: Record<string, unknown>): LiveQuizSession {
  const rawStatus = String(data.status || 'LOBBY');
  const status: LiveQuizStatus =
    rawStatus === 'QUESTION' || rawStatus === 'REVEAL' || rawStatus === 'PODIUM'
      ? rawStatus
      : 'LOBBY';

  const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
  const questions: LiveQuizQuestionItem[] = rawQuestions.map((item, idx) => {
    const rec = (item as Record<string, unknown>) || {};
    return {
      id: String(rec.id || `q-${idx + 1}`),
      prompt: String(rec.prompt || ''),
      codeSnippet: typeof rec.codeSnippet === 'string' ? rec.codeSnippet : undefined,
      options: Array.isArray(rec.options) ? rec.options.map(String) : ['-', '-', '-', '-'],
      correctIndex: typeof rec.correctIndex === 'number' ? rec.correctIndex : 0,
      explanation: String(rec.explanation || ''),
    };
  });

  const rawCounts = Array.isArray(data.answerCounts) ? data.answerCounts : [0, 0, 0, 0];
  const answerCounts = [0, 1, 2, 3].map((i) =>
    typeof rawCounts[i] === 'number' ? (rawCounts[i] as number) : 0
  );

  const rawTop = Array.isArray(data.leaderboardTop) ? data.leaderboardTop : [];
  const leaderboardTop: LiveQuizLeaderboardEntry[] = rawTop.map((item) => {
    const rec = (item as Record<string, unknown>) || {};
    return {
      uid: String(rec.uid || ''),
      displayName: String(rec.displayName || 'Pemain'),
      skinId: sanitizeSkin(rec.skinId),
      score: typeof rec.score === 'number' ? rec.score : 0,
      streak: typeof rec.streak === 'number' ? rec.streak : 0,
      correctCount: typeof rec.correctCount === 'number' ? rec.correctCount : 0,
    };
  });

  return {
    pin: String(data.pin || ''),
    hostUid: String(data.hostUid || ''),
    hostName: String(data.hostName || 'Guru Host'),
    title: String(data.title || 'Kuis Live Odibot'),
    quizPackId: String(data.quizPackId || 'quiz-mix'),
    status,
    currentQuestionIndex:
      typeof data.currentQuestionIndex === 'number' ? data.currentQuestionIndex : 0,
    timeLimitSec: typeof data.timeLimitSec === 'number' ? data.timeLimitSec : 20,
    questions,
    answerCounts,
    leaderboardTop,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapDocToParticipant(data: Record<string, unknown>): LiveQuizParticipant {
  return {
    uid: String(data.uid || ''),
    pin: String(data.pin || ''),
    hostUid: String(data.hostUid || ''),
    displayName: String(data.displayName || 'Pemain'),
    skinId: sanitizeSkin(data.skinId),
    score: typeof data.score === 'number' ? data.score : 0,
    streak: typeof data.streak === 'number' ? data.streak : 0,
    correctCount: typeof data.correctCount === 'number' ? data.correctCount : 0,
    lastAnsweredIndex:
      typeof data.lastAnsweredIndex === 'number' ? data.lastAnsweredIndex : -1,
    lastAnswerChoice: typeof data.lastAnswerChoice === 'number' ? data.lastAnswerChoice : -1,
    lastPointsEarned: typeof data.lastPointsEarned === 'number' ? data.lastPointsEarned : 0,
    joinedAt: toIsoString(data.joinedAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function createLiveQuizSession(params: {
  hostName: string;
  title: string;
  quizPackId: string;
  timeLimitSec: number;
  questions: LiveQuizQuestionItem[];
}): Promise<LiveQuizSession> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk membuat Kuis Live.');
  }

  let pin = generateNumericPin();
  for (let i = 0; i < 3; i++) {
    try {
      const existing = await getDoc(doc(db, 'live_quiz_sessions', pin));
      if (!existing.exists()) break;
      pin = generateNumericPin();
    } catch {
      break;
    }
  }

  const boundedQuestions = params.questions.slice(0, 20);
  if (boundedQuestions.length === 0) {
    throw new Error('Minimal harus ada 1 soal untuk membuat Kuis Live.');
  }

  const sanitizedQuestions = boundedQuestions.map((q, idx) => sanitizeQuestion(q, idx));
  const clampedTime = Math.max(10, Math.min(60, Math.round(params.timeLimitSec || 20)));
  const path = `live_quiz_sessions/${pin}`;

  const payload = {
    pin,
    hostUid: user.uid,
    hostName:
      (params.hostName || user.displayName || 'Guru Host').trim().slice(0, 50) || 'Guru Host',
    title: (params.title || 'Kuis Live Odibot').trim().slice(0, 100) || 'Kuis Live Odibot',
    quizPackId: (params.quizPackId || 'quiz-mix').slice(0, 40),
    status: 'LOBBY' as const,
    currentQuestionIndex: 0,
    timeLimitSec: clampedTime,
    questions: sanitizedQuestions,
    answerCounts: [0, 0, 0, 0],
    leaderboardTop: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'live_quiz_sessions', pin), payload);
    return {
      ...payload,
      questions: boundedQuestions,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchLiveQuizSession(pin: string): Promise<LiveQuizSession | null> {
  const cleanPin = pin.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanPin) return null;
  const path = `live_quiz_sessions/${cleanPin}`;
  try {
    const snap = await getDoc(doc(db, 'live_quiz_sessions', cleanPin));
    if (!snap.exists()) return null;
    return mapDocToSession(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function joinLiveQuizSession(params: {
  pin: string;
  displayName: string;
  skinId: RobotSkinId;
}): Promise<LiveQuizSession> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk bergabung ke Kuis Live.');
  }

  const cleanPin = params.pin.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanPin.length < 4) {
    throw new Error('Masukkan PIN game 6 digit yang valid dari Host.');
  }

  const session = await fetchLiveQuizSession(cleanPin);
  if (!session) {
    throw new Error(`PIN "${cleanPin}" tidak ditemukan. Periksa kembali PIN di layar Host.`);
  }
  if (session.status === 'PODIUM') {
    throw new Error('Sesi Kuis Live ini sudah berakhir dan menampilkan Podium Juara.');
  }

  const cleanName =
    (params.displayName || user.displayName || 'Pemain Odibot').trim().slice(0, 30) ||
    'Pemain Odibot';
  const cleanSkin = sanitizeSkin(params.skinId);
  const partRef = doc(db, 'live_quiz_sessions', cleanPin, 'participants', user.uid);
  const partPath = `live_quiz_sessions/${cleanPin}/participants/${user.uid}`;

  try {
    const existingSnap = await getDoc(partRef);
    if (existingSnap.exists()) {
      const existingData = mapDocToParticipant(existingSnap.data() as Record<string, unknown>);
      if (existingData.lastAnsweredIndex === -1) {
        await updateDoc(partRef, {
          displayName: cleanName,
          skinId: cleanSkin,
          updatedAt: serverTimestamp(),
        });
      }
      return session;
    }

    await setDoc(partRef, {
      uid: user.uid,
      pin: cleanPin,
      hostUid: session.hostUid,
      displayName: cleanName,
      skinId: cleanSkin,
      score: 0,
      streak: 0,
      correctCount: 0,
      lastAnsweredIndex: -1,
      lastAnswerChoice: -1,
      lastPointsEarned: 0,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return session;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, partPath);
  }
}

export function subscribeLiveQuizSession(
  pin: string,
  onData: (session: LiveQuizSession | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const cleanPin = pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}`;
  return onSnapshot(
    doc(db, 'live_quiz_sessions', cleanPin),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapDocToSession(snapshot.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeMyLiveParticipant(
  pin: string,
  onData: (participant: LiveQuizParticipant | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const user = auth.currentUser;
  if (!user) {
    onData(null);
    return () => {};
  }
  const cleanPin = pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}/participants/${user.uid}`;
  return onSnapshot(
    doc(db, 'live_quiz_sessions', cleanPin, 'participants', user.uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapDocToParticipant(snapshot.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeLiveQuizParticipants(
  pin: string,
  onData: (participants: LiveQuizParticipant[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const user = auth.currentUser;
  if (!user) {
    onData([]);
    return () => {};
  }
  const cleanPin = pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}/participants`;
  const q = query(
    collection(db, 'live_quiz_sessions', cleanPin, 'participants'),
    where('hostUid', '==', user.uid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapDocToParticipant(d.data() as Record<string, unknown>))
        .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function buildTopLeaderboard(participants: LiveQuizParticipant[]): LiveQuizLeaderboardEntry[] {
  return [...participants]
    .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount)
    .slice(0, 10)
    .map((p) => ({
      uid: p.uid,
      displayName: p.displayName.slice(0, 30),
      skinId: sanitizeSkin(p.skinId),
      score: Math.max(0, Math.min(50000, p.score)),
      streak: Math.max(0, Math.min(20, p.streak)),
      correctCount: Math.max(0, Math.min(20, p.correctCount)),
    }));
}

export async function hostAdvanceToQuestion(
  pin: string,
  questionIndex: number
): Promise<void> {
  const cleanPin = pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}`;
  try {
    await updateDoc(doc(db, 'live_quiz_sessions', cleanPin), {
      status: 'QUESTION',
      currentQuestionIndex: Math.max(0, Math.min(19, questionIndex)),
      answerCounts: [0, 0, 0, 0],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hostRevealAnswer(
  pin: string,
  questionIndex: number,
  participants: LiveQuizParticipant[]
): Promise<void> {
  const cleanPin = pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}`;
  const counts = [0, 0, 0, 0];
  for (const p of participants) {
    if (
      p.lastAnsweredIndex === questionIndex &&
      p.lastAnswerChoice >= 0 &&
      p.lastAnswerChoice <= 3
    ) {
      counts[p.lastAnswerChoice] += 1;
    }
  }
  const leaderboardTop = buildTopLeaderboard(participants);
  try {
    await updateDoc(doc(db, 'live_quiz_sessions', cleanPin), {
      status: 'REVEAL',
      answerCounts: counts,
      leaderboardTop,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function hostShowPodium(
  pin: string,
  participants: LiveQuizParticipant[]
): Promise<void> {
  const cleanPin = pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}`;
  const leaderboardTop = buildTopLeaderboard(participants);
  try {
    await updateDoc(doc(db, 'live_quiz_sessions', cleanPin), {
      status: 'PODIUM',
      leaderboardTop,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitLiveQuizAnswer(params: {
  pin: string;
  questionIndex: number;
  choiceIndex: number;
  correctIndex: number;
  remainingRatio: number;
  currentParticipant: LiveQuizParticipant;
}): Promise<{ isCorrect: boolean; pointsEarned: number; nextStreak: number }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Autentikasi Google diperlukan untuk mengirim jawaban.');
  }

  const cleanPin = params.pin.trim().toUpperCase();
  const path = `live_quiz_sessions/${cleanPin}/participants/${user.uid}`;
  const isCorrect = params.choiceIndex === params.correctIndex;
  const clampedRatio = Math.max(0, Math.min(1, params.remainingRatio));
  const nextStreak = isCorrect ? Math.min(20, params.currentParticipant.streak + 1) : 0;

  let pointsEarned = 0;
  if (isCorrect) {
    const speedBonus = Math.round(500 * clampedRatio);
    const streakBonus = Math.min(params.currentParticipant.streak, 5) * 100;
    pointsEarned = Math.min(1500, 500 + speedBonus + streakBonus);
  }

  const nextScore = Math.min(50000, params.currentParticipant.score + pointsEarned);
  const nextCorrect = Math.min(
    20,
    params.currentParticipant.correctCount + (isCorrect ? 1 : 0)
  );

  try {
    await updateDoc(doc(db, 'live_quiz_sessions', cleanPin, 'participants', user.uid), {
      score: nextScore,
      streak: nextStreak,
      correctCount: nextCorrect,
      lastAnsweredIndex: params.questionIndex,
      lastAnswerChoice: Math.max(0, Math.min(3, params.choiceIndex)),
      lastPointsEarned: pointsEarned,
      updatedAt: serverTimestamp(),
    });
    return { isCorrect, pointsEarned, nextStreak };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLiveQuizSession(pin: string): Promise<void> {
  const cleanPin = pin.trim().toUpperCase();
  if (!cleanPin) return;
  const path = `live_quiz_sessions/${cleanPin}`;
  try {
    await deleteDoc(doc(db, 'live_quiz_sessions', cleanPin));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
