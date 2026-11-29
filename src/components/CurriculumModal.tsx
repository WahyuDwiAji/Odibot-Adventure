import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Play,
  Printer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  computeCpAtpProgress,
  CP_ATP_ITEMS,
  CURRICULUM_FASE_META,
  CurriculumFase,
} from '../data/curriculumCpAtp';
import { ALL_LEVELS } from '../data/levels';
import { ClassAssignmentPackage, UserProgress } from '../types/game';
import { sounds } from '../utils/audio';
import { exportStudentReportCsv, exportStudentReportHtml } from '../utils/reportExport';

interface CurriculumModalProps {
  progress: UserProgress;
  onStartLevelId: (levelId: string) => void;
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

export const CurriculumModal: React.FC<CurriculumModalProps> = ({
  progress,
  onStartLevelId,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('CP_ATP');
  const [selectedFase, setSelectedFase] = useState<CurriculumFase>('FASE_C');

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
      fase: chosenAtp.fase,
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

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-5 bg-slate-950/92 animate-in fade-in duration-150">
      <div className="relative w-full max-w-5xl max-h-[92dvh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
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
              {/* Fase Filter */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                  {(['FASE_C', 'FASE_D', 'FASE_E'] as CurriculumFase[]).map((fase) => {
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
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {meta.label} · {meta.jenjang}
                      </button>
                    );
                  })}
                </div>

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
                  <span>Unduh Rekap ATP (.CSV)</span>
                </button>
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
                          {nextUnfinishedId && (
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                onClose();
                                onStartLevelId(nextUnfinishedId);
                              }}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Latih Misi</span>
                            </button>
                          )}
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
                          <option value="FASE_C">Fase C (SD)</option>
                          <option value="FASE_D">Fase D (SMP)</option>
                          <option value="FASE_E">Fase E (SMA/SMK)</option>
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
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
                      <span>Unduh Rapor CSV</span>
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
                      <span>Rapor Siap Cetak</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Create or Join Class Assignment Package */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
                  <h3 className="text-sm font-bold text-white font-display">
                    Buat Paket Tugas Kelas (Untuk Guru)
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
                    Gabung Paket Kelas (Masukkan Kode Guru)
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
