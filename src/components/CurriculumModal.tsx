import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  Play,
  Printer,
  Radio,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_CURRICULUM_FASES,
  computeCpAtpProgress,
  CP_ATP_ITEMS,
  CURRICULUM_FASE_META,
  CurriculumFase,
  toCloudFase,
} from '../data/curriculumCpAtp';
import { ALL_LEVELS, ZONES } from '../data/levels';
import { TOTAL_LEVELS_COUNT } from '../data/constants';
import {
  ClassAssignmentPackage,
  EducationStage,
  LiveClassroomRoom,
  LiveClassroomStudent,
  UserProgress,
} from '../types/game';
import { sounds } from '../utils/audio';
import {
  exportCompletionCertificatePdf,
  exportFullClassReportCsv,
  exportStudentReportCsv,
  exportStudentReportHtml,
  exportStudentReportPdf,
} from '../utils/reportExport';
import {
  createLiveClassroom,
  fetchClassroomByCode,
  fetchTeacherClassrooms,
  subscribeClassroomStudents,
  syncStudentProgressToRoom,
  toggleClassroomStatus,
} from '../services/classroomService';
import { auth } from '../firebase';

interface CurriculumModalProps {
  progress: UserProgress;
  initialStage?: EducationStage;
  onStartLevelId: (levelId: string) => void;
  onUpdateProgress?: (next: UserProgress) => void;
  onOpenQuiz?: (quizId?: string) => void;
  onOpenLiveQuiz?: () => void;
  onOpenAiLab?: () => void;
  onClose: () => void;
}

type ModalTab = 'CP_ATP' | 'CLASSROOM';

const CLASS_STORAGE_KEY = 'odibot_class_packages_v1';
const CLASS_CODE_PREFIX = 'ODIBOT-KELAS-v1:';

function loadClassPackages(): ClassAssignmentPackage[] {
  try {
    const raw = localStorage.getItem(CLASS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ClassAssignmentPackage[]) : [];
  } catch {
    return [];
  }
}

function saveClassPackages(list: ClassAssignmentPackage[]) {
  try {
    localStorage.setItem(CLASS_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

function stageToDefaultFase(stage?: EducationStage): CurriculumFase {
  if (stage === 'SMP') return 'FASE_D';
  if (stage === 'SMA') return 'FASE_E';
  return 'FASE_C';
}

export const CurriculumModal: React.FC<CurriculumModalProps> = ({
  progress,
  initialStage,
  onStartLevelId,
  onUpdateProgress,
  onOpenQuiz,
  onOpenLiveQuiz,
  onOpenAiLab,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('CP_ATP');
  const [selectedFase, setSelectedFase] = useState<CurriculumFase>(() =>
    stageToDefaultFase(initialStage)
  );

  // Classroom & Report fields
  const [studentName, setStudentName] = useState(
    progress.userProfile?.displayName || ''
  );
  const [teacherName, setTeacherName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [className, setClassName] = useState('Kelas 6A');
  const [pkgTitle, setPkgTitle] = useState('Latihan Pekan 1: Sekuensial & Loop');
  const [selectedAtpCode, setSelectedAtpCode] = useState<string>(CP_ATP_ITEMS[0].code);
  const [packages, setPackages] = useState<ClassAssignmentPackage[]>(() =>
    loadClassPackages()
  );
  const [importCode, setImportCode] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [copiedPkgId, setCopiedPkgId] = useState<string | null>(null);

  // Firebase Live Classroom state
  const [liveRooms, setLiveRooms] = useState<LiveClassroomRoom[]>([]);
  const [activeTeacherRoom, setActiveTeacherRoom] = useState<LiveClassroomRoom | null>(null);
  const [liveStudents, setLiveStudents] = useState<LiveClassroomStudent[]>([]);
  const [roomCodeInput, setRoomCodeInput] = useState(progress.joinedRoomCode || '');
  const [joinedRoomInfo, setJoinedRoomInfo] = useState<LiveClassroomRoom | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const [copiedRoomCode, setCopiedRoomCode] = useState(false);

  const faseMeta = CURRICULUM_FASE_META[selectedFase];
  const atpProgressList = useMemo(
    () => computeCpAtpProgress(progress, selectedFase),
    [progress, selectedFase]
  );

  const overallFasePercent = useMemo(() => {
    if (atpProgressList.length === 0) return 0;
    return Math.round(
      atpProgressList.reduce((acc, item) => acc + item.percent, 0) / atpProgressList.length
    );
  }, [atpProgressList]);

  const completedSectors = useMemo(
    () =>
      ZONES.filter(
        (z) =>
          z.levelIds.length > 0 &&
          z.levelIds.every((id) => Boolean(progress.completedLevels[id]))
      ),
    [progress.completedLevels]
  );

  const totalCompletedLevels = Object.keys(progress.completedLevels).length;
  const isAllMasterCompleted = totalCompletedLevels >= TOTAL_LEVELS_COUNT;
  const isFaseCompleted = overallFasePercent === 100;

  const faseRemainingCount = useMemo(() => {
    const uniqueIds = new Set<string>();
    atpProgressList.forEach(({ item }) => {
      item.mappedLevelIds.forEach((id) => {
        if (!progress.completedLevels[id]) uniqueIds.add(id);
      });
    });
    return uniqueIds.size;
  }, [atpProgressList, progress.completedLevels]);

  const levelLookup = useMemo(() => {
    const map = new Map<string, { title: string; levelNumber: number }>();
    for (const lvl of ALL_LEVELS) {
      map.set(lvl.id, { title: lvl.title, levelNumber: lvl.levelNumber });
    }
    return map;
  }, []);

  const handleCreateClassPackage = () => {
    sounds.playClick();
    const chosenAtp =
      CP_ATP_ITEMS.find((i) => i.code === selectedAtpCode) || CP_ATP_ITEMS[0];
    const newPkg: ClassAssignmentPackage = {
      id: `cls-${Date.now()}`,
      className: className.trim() || 'Kelas Koding',
      teacherName: teacherName.trim() || 'Guru Pengampu',
      schoolName: schoolName.trim() || undefined,
      fase: toCloudFase(chosenAtp.fase),
      title: pkgTitle.trim() || `${chosenAtp.code}: ${chosenAtp.elemen}`,
      levelIds: chosenAtp.mappedLevelIds,
      createdAt: new Date().toLocaleDateString('id-ID'),
    };
    const next = [newPkg, ...packages].slice(0, 12);
    setPackages(next);
    saveClassPackages(next);
    setImportMsg('Paket tugas kelas berhasil dibuat & disimpan.');
    setTimeout(() => setImportMsg(null), 2600);
  };

  const handleCopyClassCode = (pkg: ClassAssignmentPackage) => {
    sounds.playClick();
    const payload = JSON.stringify(pkg);
    const code = `${CLASS_CODE_PREFIX}${btoa(unescape(encodeURIComponent(payload)))}`;
    try {
      navigator.clipboard?.writeText(code)?.catch(() => {});
    } catch {}
    setCopiedPkgId(pkg.id);
    setTimeout(() => setCopiedPkgId(null), 2000);
  };

  const handleImportClassCode = () => {
    sounds.playClick();
    try {
      const trimmed = importCode.trim();
      const b64 = trimmed.startsWith(CLASS_CODE_PREFIX)
        ? trimmed.slice(CLASS_CODE_PREFIX.length)
        : trimmed;
      const json = decodeURIComponent(escape(atob(b64)));
      const parsed = JSON.parse(json) as ClassAssignmentPackage;
      if (!parsed || !Array.isArray(parsed.levelIds) || parsed.levelIds.length === 0) {
        setImportMsg('Kode kelas tidak valid. Periksa kembali kode dari guru.');
        return;
      }
      const imported: ClassAssignmentPackage = {
        ...parsed,
        id: `cls-${Date.now()}`,
      };
      const next = [imported, ...packages].slice(0, 12);
      setPackages(next);
      saveClassPackages(next);
      setImportCode('');
      setImportMsg(`Paket "${imported.title}" berhasil dimuat.`);
      setTimeout(() => setImportMsg(null), 3000);
    } catch {
      setImportMsg('Gagal membaca kode kelas. Pastikan seluruh kode tersalin utuh.');
    }
  };

  const handleDeletePackage = (id: string) => {
    sounds.playClick();
    const next = packages.filter((p) => p.id !== id);
    setPackages(next);
    saveClassPackages(next);
  };

  const loadTeacherRooms = useCallback(async () => {
    if (!auth.currentUser) return;
    setLiveBusy(true);
    try {
      const rooms = await fetchTeacherClassrooms();
      setLiveRooms(rooms);
      if (rooms.length > 0 && !activeTeacherRoom) {
        setActiveTeacherRoom(rooms[0]);
      }
    } catch (err) {
      setLiveNotice(err instanceof Error ? err.message : 'Gagal memuat daftar Ruang Kelas.');
    } finally {
      setLiveBusy(false);
    }
  }, [activeTeacherRoom]);

  useEffect(() => {
    if (activeTab !== 'CLASSROOM') return;
    if (auth.currentUser) {
      void loadTeacherRooms();
    }
    if (progress.joinedRoomCode) {
      void fetchClassroomByCode(progress.joinedRoomCode)
        .then((r) => {
          if (r) setJoinedRoomInfo(r);
        })
        .catch(() => {});
    }
  }, [activeTab, progress.joinedRoomCode, loadTeacherRooms]);

  useEffect(() => {
    if (!activeTeacherRoom || activeTab !== 'CLASSROOM') {
      setLiveStudents([]);
      return;
    }
    const unsub = subscribeClassroomStudents(
      activeTeacherRoom.roomCode,
      (list) => setLiveStudents(list),
      (err) => setLiveNotice(err.message)
    );
    return () => unsub();
  }, [activeTeacherRoom, activeTab]);

  const handleCreateLiveRoom = async () => {
    sounds.playClick();
    setLiveBusy(true);
    setLiveNotice(null);
    try {
      const chosenAtp =
        CP_ATP_ITEMS.find((i) => i.code === selectedAtpCode) || CP_ATP_ITEMS[0];
      const room = await createLiveClassroom({
        teacherName: teacherName.trim() || progress.userProfile?.displayName || 'Guru Pengampu',
        className: className.trim() || 'Kelas Koding',
        schoolName: schoolName.trim(),
        title: pkgTitle.trim() || `${chosenAtp.code}: ${chosenAtp.elemen}`,
        fase: toCloudFase(chosenAtp.fase),
        levelIds: chosenAtp.mappedLevelIds,
      });
      setLiveRooms((prev) => [room, ...prev]);
      setActiveTeacherRoom(room);
      setLiveNotice(`Ruang Kelas Live "${room.roomCode}" aktif! Bagikan kode ke siswa.`);
    } catch (err) {
      setLiveNotice(err instanceof Error ? err.message : 'Gagal membuat Ruang Kelas Live.');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleToggleRoomStatus = async (room: LiveClassroomRoom) => {
    sounds.playClick();
    const nextStatus = room.status === 'ACTIVE' ? 'CLOSED' : 'ACTIVE';
    try {
      await toggleClassroomStatus(room.roomCode, nextStatus);
      setLiveRooms((prev) =>
        prev.map((r) => (r.roomCode === room.roomCode ? { ...r, status: nextStatus } : r))
      );
      if (activeTeacherRoom?.roomCode === room.roomCode) {
        setActiveTeacherRoom({ ...room, status: nextStatus });
      }
    } catch (err) {
      setLiveNotice(err instanceof Error ? err.message : 'Gagal mengubah status ruang kelas.');
    }
  };

  const handleJoinAndSyncLiveRoom = async (codeOverride?: string) => {
    sounds.playClick();
    const code = (codeOverride ?? roomCodeInput).trim().toUpperCase();
    if (!code) {
      setLiveNotice('Masukkan kode ruang kelas 6 karakter dari guru.');
      return;
    }
    setLiveBusy(true);
    setLiveNotice(null);
    try {
      const room = await syncStudentProgressToRoom(
        code,
        progress,
        studentName.trim() || progress.userProfile?.displayName
      );
      if (!room) {
        setLiveNotice(`Kode ruang "${code}" tidak ditemukan atau Anda belum masuk akun Google.`);
        return;
      }
      setJoinedRoomInfo(room);
      setRoomCodeInput(room.roomCode);
      onUpdateProgress?.({ ...progress, joinedRoomCode: room.roomCode });
      setLiveNotice(`Tersambung & tersinkronisasi ke ruang ${room.roomCode} (${room.className})!`);
    } catch (err) {
      setLiveNotice(err instanceof Error ? err.message : 'Gagal bergabung ke Ruang Kelas Live.');
    } finally {
      setLiveBusy(false);
    }
  };

  const handleLeaveLiveRoom = () => {
    sounds.playClick();
    setJoinedRoomInfo(null);
    setRoomCodeInput('');
    const next: UserProgress = { ...progress };
    delete next.joinedRoomCode;
    onUpdateProgress?.(next);
    setLiveNotice('Keluar dari ruang kelas live.');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-5 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="game-panel relative w-full max-w-5xl max-h-[92dvh] rounded-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/85 gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-400 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold font-display text-white truncate">
                Kurikulum CP &amp; ATP Koding · Mode Kelas
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                Pemetaan Capaian Pembelajaran Kurikulum Merdeka &amp; Rapor Peserta Didik
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main View Switcher */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 bg-slate-950/50 border-b border-slate-800 shrink-0 flex-wrap">
          <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('CP_ATP');
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'CP_ATP'
                  ? 'bg-cyan-600 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>CP &amp; ATP Koding</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setActiveTab('CLASSROOM');
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'CLASSROOM'
                  ? 'bg-cyan-600 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Mode Guru, Kelas &amp; Rapor</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <span>Capaian {faseMeta.label}:</span>
            <span className="font-bold text-cyan-300">{overallFasePercent}%</span>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-900">
          {activeTab === 'CP_ATP' ? (
            <>
              {/* Fase Filter (SD Fase C · SMP Fase D · SMA Fase E–F) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl overflow-x-auto no-scrollbar max-w-full">
                  {ALL_CURRICULUM_FASES.map((fase) => {
                    const meta = CURRICULUM_FASE_META[fase];
                    const active = selectedFase === fase;
                    return (
                      <button
                        key={fase}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setSelectedFase(fase);
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {meta.stage} · {meta.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onOpenQuiz && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onClose();
                        onOpenQuiz();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-teal-950/80 hover:bg-teal-900 border border-teal-500/40 text-xs font-semibold text-teal-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5 text-teal-400" />
                      <span>Kuis Konsep</span>
                    </button>
                  )}

                  {onOpenAiLab && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onClose();
                        onOpenAiLab();
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-fuchsia-950/80 hover:bg-fuchsia-900 border border-fuchsia-500/40 text-xs font-semibold text-fuchsia-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Brain className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>Lab KA</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      exportStudentReportPdf({
                        progress,
                        studentName,
                        className,
                        schoolName,
                        teacherName,
                        fase: selectedFase,
                      });
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Unduh Rapor PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      exportStudentReportCsv({
                        progress,
                        studentName,
                        className,
                        schoolName,
                        fase: selectedFase,
                      });
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Rekap ATP (.CSV)</span>
                  </button>
                </div>
              </div>

              {/* Capaian Pembelajaran Umum Card */}
              <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-semibold text-cyan-300">
                    Capaian Pembelajaran Umum {faseMeta.label} ({faseMeta.jenjang})
                  </span>
                  <span>{faseMeta.fokus}</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {faseMeta.cpUmum}
                </p>
              </div>

              {/* ATP List */}
              <div className="space-y-3">
                {atpProgressList.map(({ item, completedCount, totalCount, percent, statusLabel }) => {
                  const nextUnfinishedId =
                    item.mappedLevelIds.find((id) => !progress.completedLevels[id]) ||
                    item.mappedLevelIds[0];

                  return (
                    <div
                      key={item.code}
                      className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            <span className="font-mono font-bold text-cyan-300">
                              {item.code}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-300 font-medium">{item.elemen}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                statusLabel === 'Tercapai'
                                  ? 'text-emerald-400 font-semibold'
                                  : statusLabel === 'Sedang Berproses'
                                  ? 'text-amber-300 font-semibold'
                                  : 'text-slate-400'
                              }
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-white font-display">
                            {item.tujuanPembelajaran}
                          </h3>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {item.cpSummary}
                          </p>
                        </div>

                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                          <div className="text-right font-mono tabular-nums">
                            <div className="text-sm font-bold text-white">
                              {completedCount}/{totalCount} Misi
                            </div>
                            <div className="text-xs text-cyan-400">{percent}%</div>
                          </div>
                          <div className="flex flex-wrap sm:flex-col items-end gap-1.5">
                            {nextUnfinishedId && (
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  onClose();
                                  onStartLevelId(nextUnfinishedId);
                                }}
                                className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Latih Misi</span>
                              </button>
                            )}
                            {item.quizId && onOpenQuiz && (
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  onClose();
                                  onOpenQuiz(item.quizId);
                                }}
                                className="min-h-[34px] px-3 py-1 rounded-xl bg-teal-950/90 hover:bg-teal-900 border border-teal-500/40 text-teal-200 font-semibold text-[11px] flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <ClipboardCheck className="w-3.5 h-3.5 text-teal-400" />
                                <span>
                                  {progress.quizScores?.[item.quizId]
                                    ? `Kuis: ${progress.quizScores[item.quizId].bestPercent}%`
                                    : 'Uji Kuis'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            statusLabel === 'Tercapai'
                              ? 'bg-emerald-500'
                              : 'bg-cyan-500'
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-800/80">
                        <div>
                          <div className="text-slate-400 font-semibold mb-1">
                            Indikator Ketercapaian:
                          </div>
                          <ul className="space-y-1 text-slate-300">
                            {item.indikatorKetercapaian.map((ind, idx) => (
                              <li key={idx} className="flex items-start gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{ind}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <div className="text-slate-400 font-semibold mb-1">
                            Misi Odibot Terkait ({item.konsepKunci.join(' · ')}):
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {item.mappedLevelIds.map((lvlId) => {
                              const done = Boolean(progress.completedLevels[lvlId]);
                              const meta = levelLookup.get(lvlId);
                              return (
                                <button
                                  key={lvlId}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    onClose();
                                    onStartLevelId(lvlId);
                                  }}
                                  className={`px-2.5 py-1 min-h-[32px] rounded-lg border text-[11px] font-mono transition-colors ${
                                    done
                                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'
                                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-white'
                                  }`}
                                  title={meta?.title || lvlId}
                                >
                                  {done ? '✓ ' : ''}
                                  {meta ? `Misi ${meta.levelNumber}` : lvlId}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Export Rapor & Teacher Info */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-white font-display">
                    Identitas &amp; Ekspor Rapor Belajar
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <label className="block">
                      <span className="text-slate-400 block mb-1">Nama Peserta Didik</span>
                      <input
                        type="text"
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="Misal: Budi Santoso"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-slate-400 block mb-1">Kelas</span>
                        <input
                          type="text"
                          value={className}
                          onChange={(e) => setClassName(e.target.value)}
                          placeholder="Kelas 6A"
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-400 block mb-1">Fase Kurikulum</span>
                        <select
                          value={selectedFase}
                          onChange={(e) => setSelectedFase(e.target.value as CurriculumFase)}
                          className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                        >
                          <option value="FASE_C">SD Fase C (Kelas 5–6)</option>
                          <option value="FASE_D">SMP Fase D (Kelas 7–9)</option>
                          <option value="FASE_E">SMA/SMK Fase E (Kelas 10)</option>
                          <option value="FASE_F">SMA/SMK Fase F (Kelas 11–12)</option>
                        </select>
                      </label>
                    </div>
                    <label className="block">
                      <span className="text-slate-400 block mb-1">Nama Sekolah</span>
                      <input
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="SDN / SMPN / SMAN..."
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-400 block mb-1">Nama Guru Pengampu</span>
                      <input
                        type="text"
                        value={teacherName}
                        onChange={(e) => setTeacherName(e.target.value)}
                        placeholder="Nama Guru (opsional)"
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        exportStudentReportPdf({
                          progress,
                          studentName,
                          className,
                          schoolName,
                          teacherName,
                          fase: selectedFase,
                        });
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Rapor PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        exportStudentReportCsv({
                          progress,
                          studentName,
                          className,
                          schoolName,
                          fase: selectedFase,
                        });
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Rapor CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        exportStudentReportHtml({
                          progress,
                          studentName,
                          className,
                          schoolName,
                          teacherName,
                          fase: selectedFase,
                        });
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Cetak HTML</span>
                    </button>
                  </div>
                </div>

                {/* Digital Completion Certificates */}
                <div className="p-4 rounded-xl bg-slate-950/75 border border-amber-500/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-amber-300">
                      <Award className="w-4 h-4 shrink-0" />
                      <h3 className="text-sm font-bold text-white font-display">
                        Sertifikat Penyelesaian Digital (PDF)
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {completedSectors.length}/{ZONES.length} Sektor
                    </span>
                  </div>

                  {/* Active Fase Certificate */}
                  <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-cyan-200">
                        Sertifikat {faseMeta.label} ({faseMeta.jenjang})
                      </span>
                      <span className="font-mono font-bold text-amber-300">
                        {overallFasePercent}%
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={!isFaseCompleted}
                      onClick={() => {
                        sounds.playVictory();
                        exportCompletionCertificatePdf({
                          progress,
                          studentName,
                          className,
                          schoolName,
                          teacherName,
                          certificateTitle: `Penuntasan Kurikulum ${faseMeta.label} (${faseMeta.jenjang})`,
                          achievementSubtitle: `Telah menyelesaikan seluruh misi Alur Tujuan Pembelajaran Koding & Kecerdasan Artifisial ${faseMeta.label} pada platform Odibot Adventure.`,
                        });
                      }}
                      className="w-full min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Award className="w-4 h-4" />
                      <span>
                        {isFaseCompleted
                          ? `Unduh Sertifikat ${faseMeta.label} (PDF)`
                          : `Selesaikan ${faseRemainingCount} Misi Lagi untuk Membuka`}
                      </span>
                    </button>
                  </div>

                  {/* Completed Sector Certificates & Master 8-Sector Certificate */}
                  {(completedSectors.length > 0 || isAllMasterCompleted) && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-semibold text-emerald-300">
                        Sertifikat Sektor Terbuka ({completedSectors.length}):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {isAllMasterCompleted && (
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playVictory();
                              exportCompletionCertificatePdf({
                                progress,
                                studentName,
                                className,
                                schoolName,
                                teacherName,
                                certificateTitle: `Grand Master 8 Sektor Koding & KA (${TOTAL_LEVELS_COUNT} Misi)`,
                                achievementSubtitle:
                                  'Telah menuntaskan seluruh 8 Sektor Kurikulum Koding, Struktur Data, Modularitas, Debugging Forensik, dan Logika KA.',
                              });
                            }}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 font-bold text-[11px] flex items-center gap-1"
                          >
                            <Award className="w-3.5 h-3.5 text-amber-400" />
                            <span>Master 8 Sektor (PDF)</span>
                          </button>
                        )}
                        {completedSectors.map((zone) => (
                          <button
                            key={zone.id}
                            type="button"
                            onClick={() => {
                              sounds.playVictory();
                              exportCompletionCertificatePdf({
                                progress,
                                studentName,
                                className,
                                schoolName,
                                teacherName,
                                certificateTitle: `Kelulusan ${zone.title}`,
                                achievementSubtitle: zone.description,
                              });
                            }}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-200 font-semibold text-[11px] flex items-center gap-1"
                          >
                            <Download className="w-3 h-3 text-emerald-400" />
                            <span>{zone.title.split(':')[0]} (PDF)</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Live Classroom + Offline Class Package */}
              <div className="lg:col-span-7 space-y-4">
                {/* Firebase Live Classroom */}
                <div className="p-4 rounded-xl bg-slate-950/85 border border-cyan-500/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                      <h3 className="text-sm font-bold text-white font-display">
                        Ruang Kelas Live (Firebase Real-Time)
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      {onOpenLiveQuiz && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            onClose();
                            onOpenLiveQuiz();
                          }}
                          className="min-h-[32px] px-3 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs flex items-center gap-1.5"
                        >
                          <Radio className="w-3.5 h-3.5" />
                          <span>Arena Kuis Live</span>
                        </button>
                      )}
                      {!progress.userProfile && (
                        <span className="text-[11px] text-amber-300">
                          Masuk akun Google untuk fitur Live
                        </span>
                      )}
                    </div>
                  </div>

                  {liveNotice && (
                    <div className="px-3 py-2 rounded-lg bg-slate-900 border border-cyan-500/30 text-xs text-cyan-200">
                      {liveNotice}
                    </div>
                  )}

                  {/* Student Join Live Room */}
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-slate-300">
                      Siswa: Gabung Kode Ruang Guru
                    </div>
                    {progress.joinedRoomCode ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="text-slate-400">Terhubung ke ruang: </span>
                          <span className="font-mono font-bold text-emerald-300 px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40">
                            {progress.joinedRoomCode}
                          </span>
                          {joinedRoomInfo && (
                            <span className="text-slate-300 ml-2">
                              {joinedRoomInfo.className} · {joinedRoomInfo.title}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleJoinAndSyncLiveRoom(progress.joinedRoomCode)}
                            disabled={liveBusy}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold flex items-center gap-1"
                          >
                            <RefreshCw className={`w-3 h-3 ${liveBusy ? 'animate-spin' : ''}`} />
                            <span>Sinkronkan</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleLeaveLiveRoom}
                            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-200"
                          >
                            Keluar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={10}
                          value={roomCodeInput}
                          onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                          placeholder="Kode 6 karakter (misal: AB12CD)"
                          className="flex-1 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs font-mono text-white uppercase tracking-wider focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          type="button"
                          onClick={() => void handleJoinAndSyncLiveRoom()}
                          disabled={liveBusy}
                          className="min-h-[38px] px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {liveBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Gabung &amp; Sinkronkan</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Teacher Live Classroom Console */}
                  <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-amber-200">
                        Guru: Buat &amp; Pantau Ruang Live
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCreateLiveRoom()}
                        disabled={liveBusy}
                        className="min-h-[34px] px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {liveBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radio className="w-3.5 h-3.5" />}
                        <span>Buat Ruang Live Baru</span>
                      </button>
                    </div>

                    {liveRooms.length > 0 && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {liveRooms.slice(0, 5).map((r) => (
                            <button
                              key={r.roomCode}
                              type="button"
                              onClick={() => setActiveTeacherRoom(r)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                                activeTeacherRoom?.roomCode === r.roomCode
                                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              {r.roomCode} · {r.className} ({r.status === 'ACTIVE' ? 'Aktif' : 'Tutup'})
                            </button>
                          ))}
                        </div>

                        {activeTeacherRoom && (
                          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-black text-base text-cyan-300 tracking-widest">
                                  {activeTeacherRoom.roomCode}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    try {
                                      navigator.clipboard?.writeText(activeTeacherRoom.roomCode)?.catch(() => {});
                                    } catch {}
                                    setCopiedRoomCode(true);
                                    setTimeout(() => setCopiedRoomCode(false), 1800);
                                  }}
                                  className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] flex items-center gap-1"
                                >
                                  {copiedRoomCode ? <Check className="w-3 h-3 text-emerald-400" /> : <ClipboardCopy className="w-3 h-3" />}
                                  <span>{copiedRoomCode ? 'Disalin' : 'Salin Kode'}</span>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleToggleRoomStatus(activeTeacherRoom)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                    activeTeacherRoom.status === 'ACTIVE'
                                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                                      : 'bg-slate-800 border-slate-700 text-slate-400'
                                  }`}
                                >
                                  {activeTeacherRoom.status === 'ACTIVE' ? 'Status: Aktif' : 'Status: Ditutup'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    exportFullClassReportCsv({
                                      roomTitle: activeTeacherRoom.title,
                                      className: activeTeacherRoom.className,
                                      roomCode: activeTeacherRoom.roomCode,
                                      students: liveStudents,
                                    });
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-[11px] flex items-center gap-1"
                                >
                                  <FileSpreadsheet className="w-3.5 h-3.5" />
                                  <span>Ekspor CSV Kelas</span>
                                </button>
                              </div>
                            </div>

                            {liveStudents.length === 0 ? (
                              <div className="text-[11px] text-slate-400 py-1">
                                Belum ada siswa yang bergabung ke kode <strong>{activeTeacherRoom.roomCode}</strong>.
                              </div>
                            ) : (
                              <div className="max-h-40 overflow-y-auto divide-y divide-slate-800/80 text-xs">
                                {liveStudents.map((st) => (
                                  <div
                                    key={st.studentUid}
                                    className="py-1.5 flex items-center justify-between gap-2"
                                  >
                                    <span className="font-semibold text-white truncate">
                                      {st.studentName}
                                    </span>
                                    <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
                                      <span className="text-emerald-300">
                                        {st.completedCount}/{st.totalAssigned} misi
                                      </span>
                                      <span className="text-amber-300">★{st.totalStars}</span>
                                      <span className="text-cyan-300">Kuis {st.quizScoreAvg}%</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-white font-display">
                    Buat Paket Tugas Kelas Offline (Kode Berbagi)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="block">
                      <span className="text-slate-400 block mb-1">Judul Tugas Kelas</span>
                      <input
                        type="text"
                        value={pkgTitle}
                        onChange={(e) => setPkgTitle(e.target.value)}
                        className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                      />
                    </label>
                    <label className="block">
                      <span className="text-slate-400 block mb-1">Pilih ATP Target</span>
                      <select
                        value={selectedAtpCode}
                        onChange={(e) => setSelectedAtpCode(e.target.value)}
                        className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-500"
                      >
                        {CP_ATP_ITEMS.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.code} · {item.elemen} ({item.mappedLevelIds.length} Misi)
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCreateClassPackage}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap"
                    >
                      Buat &amp; Simpan Paket Kelas
                    </button>
                    {importMsg && (
                      <span className="text-xs text-emerald-300 font-medium">{importMsg}</span>
                    )}
                  </div>
                </div>

                {/* Import Class Code (For Students) */}
                <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2.5">
                  <h3 className="text-sm font-bold text-white font-display">
                    Gabung Paket Kelas Offline (Masukkan Kode Guru)
                  </h3>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={importCode}
                      onChange={(e) => setImportCode(e.target.value)}
                      placeholder="Tempel kode ODIBOT-KELAS-v1:... di sini"
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                    />
                    <button
                      type="button"
                      onClick={handleImportClassCode}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 whitespace-nowrap shrink-0"
                    >
                      Muat Kode Kelas
                    </button>
                  </div>
                </div>

                {/* Saved / Active Class Packages */}
                {packages.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-slate-400">
                      Daftar Paket Tugas Kelas ({packages.length})
                    </div>
                    {packages.map((pkg) => {
                      const doneCount = pkg.levelIds.filter(
                        (id) => Boolean(progress.completedLevels[id])
                      ).length;
                      const firstTodo =
                        pkg.levelIds.find((id) => !progress.completedLevels[id]) ||
                        pkg.levelIds[0];

                      return (
                        <div
                          key={pkg.id}
                          className="p-3.5 rounded-xl bg-slate-950/65 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-cyan-300">{pkg.className}</span>
                              <span aria-hidden="true">·</span>
                              <span>{pkg.teacherName}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums text-emerald-300">
                                {doneCount}/{pkg.levelIds.length} Misi Selesai
                              </span>
                            </div>
                            <div className="text-sm font-bold text-white truncate">
                              {pkg.title}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopyClassCode(pkg)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
                            >
                              {copiedPkgId === pkg.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <ClipboardCopy className="w-3.5 h-3.5 text-cyan-400" />
                              )}
                              <span>{copiedPkgId === pkg.id ? 'Tersalin' : 'Salin Kode'}</span>
                            </button>
                            {firstTodo && (
                              <button
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  onClose();
                                  onStartLevelId(firstTodo);
                                }}
                                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                              >
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Kerjakan</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeletePackage(pkg.id)}
                              className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 flex items-center justify-center"
                              title="Hapus paket"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
