import {
  collection,
  doc,
  getDoc,
  getDocs,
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
import { TOTAL_LEVELS_COUNT } from '../data/constants';
import { LiveClassroomRoom, LiveClassroomStudent, UserProgress } from '../types/game';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

function computeQuizAvg(progress: UserProgress): number {
  const recs = Object.values(progress.quizScores || {});
  if (recs.length === 0) return 0;
  const sum = recs.reduce((acc, r) => acc + Math.max(0, Math.min(100, r.bestPercent || 0)), 0);
  return Math.round(sum / recs.length);
}

function mapDocToRoom(data: Record<string, unknown>): LiveClassroomRoom {
  return {
    roomCode: String(data.roomCode || ''),
    teacherUid: String(data.teacherUid || ''),
    teacherName: String(data.teacherName || 'Guru Pengampu'),
    className: String(data.className || ''),
    schoolName: String(data.schoolName || ''),
    title: String(data.title || 'Tugas Kelas'),
    fase: (data.fase === 'FASE_C' || data.fase === 'FASE_D' || data.fase === 'FASE_E'
      ? data.fase
      : 'FASE_D'),
    levelIds: Array.isArray(data.levelIds) ? data.levelIds.map(String) : ['lvl-1-1'],
    status: data.status === 'CLOSED' ? 'CLOSED' : 'ACTIVE',
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

function mapDocToStudent(data: Record<string, unknown>): LiveClassroomStudent {
  return {
    studentUid: String(data.studentUid || ''),
    roomCode: String(data.roomCode || ''),
    teacherUid: String(data.teacherUid || ''),
    studentName: String(data.studentName || 'Siswa'),
    completedCount: typeof data.completedCount === 'number' ? data.completedCount : 0,
    totalAssigned: typeof data.totalAssigned === 'number' ? data.totalAssigned : 1,
    totalStars: typeof data.totalStars === 'number' ? data.totalStars : 0,
    quizScoreAvg: typeof data.quizScoreAvg === 'number' ? data.quizScoreAvg : 0,
    currentLevelId: String(data.currentLevelId || 'lvl-1-1'),
    completedLevelIds: Array.isArray(data.completedLevelIds)
      ? data.completedLevelIds.map(String)
      : [],
    updatedAt: toIsoString(data.updatedAt),
  };
}

export async function createLiveClassroom(params: {
  teacherName: string;
  className: string;
  schoolName: string;
  title: string;
  fase: 'FASE_C' | 'FASE_D' | 'FASE_E';
  levelIds: string[];
}): Promise<LiveClassroomRoom> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Silakan masuk dengan akun Google terlebih dahulu untuk membuat Ruang Kelas Live.');
  }

  let roomCode = generateRoomCode();
  // Ensure uniqueness with up to 3 tries
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const existing = await getDoc(doc(db, 'classrooms', roomCode));
      if (!existing.exists()) break;
      roomCode = generateRoomCode();
    } catch {
      break;
    }
  }

  const safeLevelIds = params.levelIds.slice(0, 60).map((id) => id.slice(0, 32));
  const path = `classrooms/${roomCode}`;

  const payload = {
    roomCode,
    teacherUid: user.uid,
    teacherName: (params.teacherName || user.displayName || 'Guru Pengampu').trim().slice(0, 60) || 'Guru Pengampu',
    className: (params.className || 'Kelas Coding').trim().slice(0, 40) || 'Kelas Coding',
    schoolName: (params.schoolName || '').trim().slice(0, 80),
    title: (params.title || 'Misi Koding Kelas').trim().slice(0, 100) || 'Misi Koding Kelas',
    fase: params.fase,
    levelIds: safeLevelIds.length > 0 ? safeLevelIds : ['lvl-1-1'],
    status: 'ACTIVE' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'classrooms', roomCode), payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchTeacherClassrooms(): Promise<LiveClassroomRoom[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return [];
  try {
    const q = query(collection(db, 'classrooms'), where('teacherUid', '==', user.uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToRoom(d.data() as Record<string, unknown>))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classrooms');
  }
}

export async function fetchClassroomByCode(roomCode: string): Promise<LiveClassroomRoom | null> {
  const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) return null;
  const path = `classrooms/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'classrooms', cleanCode));
    if (!snap.exists()) return null;
    return mapDocToRoom(snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function toggleClassroomStatus(
  roomCode: string,
  nextStatus: 'ACTIVE' | 'CLOSED'
): Promise<void> {
  const path = `classrooms/${roomCode}`;
  try {
    await updateDoc(doc(db, 'classrooms', roomCode), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncStudentProgressToRoom(
  roomCode: string,
  progress: UserProgress,
  studentNameOverride?: string
): Promise<LiveClassroomRoom | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;

  const cleanCode = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!cleanCode) return null;

  const room = await fetchClassroomByCode(cleanCode);
  if (!room) return null;

  const assignedSet = new Set(room.levelIds);
  const completedAssigned = Object.keys(progress.completedLevels || {}).filter((id) =>
    assignedSet.has(id)
  );
  const totalStars = Object.values(progress.completedLevels || {}).reduce(
    (sum, item) => sum + (item?.stars || 0),
    0
  );

  const path = `classrooms/${cleanCode}/students/${user.uid}`;
  const payload = {
    studentUid: user.uid,
    roomCode: cleanCode,
    teacherUid: room.teacherUid,
    studentName:
      (studentNameOverride || progress.userProfile?.displayName || user.displayName || 'Siswa Odibot')
        .trim()
        .slice(0, 40) || 'Siswa Odibot',
    completedCount: Math.min(TOTAL_LEVELS_COUNT, completedAssigned.length),
    totalAssigned: Math.max(1, Math.min(TOTAL_LEVELS_COUNT, room.levelIds.length)),
    totalStars: Math.min(TOTAL_LEVELS_COUNT * 3, totalStars),
    quizScoreAvg: computeQuizAvg(progress),
    currentLevelId: (progress.currentLevelId || 'lvl-1-1').slice(0, 32),
    completedLevelIds: completedAssigned.slice(0, TOTAL_LEVELS_COUNT),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'classrooms', cleanCode, 'students', user.uid), payload);
    return room;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeClassroomStudents(
  roomCode: string,
  onData: (students: LiveClassroomStudent[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const user = auth.currentUser;
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `classrooms/${cleanCode}/students`;
  const q = user
    ? query(collection(db, 'classrooms', cleanCode, 'students'), where('teacherUid', '==', user.uid))
    : collection(db, 'classrooms', cleanCode, 'students');

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapDocToStudent(d.data() as Record<string, unknown>))
        .sort((a, b) => b.completedCount - a.completedCount || b.totalStars - a.totalStars);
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
