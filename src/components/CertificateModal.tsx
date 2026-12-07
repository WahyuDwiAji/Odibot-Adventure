import React, { useEffect, useMemo, useRef, useState } from 'react';
import { UserProgress } from '../types/game';
import {
  computeLearningReportSummary,
  renderCertificateToCanvas,
} from '../utils/certificateGenerator';
import { sounds } from '../utils/audio';
import { Award, CheckCircle2, Download, Printer, Sparkles, User, X } from 'lucide-react';

interface CertificateModalProps {
  progress: UserProgress;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  progress,
  onClose,
}) => {
  const defaultName =
    progress.userProfile?.displayName?.trim() ||
    'Penjelajah Odibot';
  const [studentName, setStudentName] = useState(defaultName);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const summary = useMemo(() => computeLearningReportSummary(progress), [progress]);
  const issuedDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderCertificateToCanvas(canvas, {
      studentName,
      progress,
      issuedDateLabel,
    });
  }, [studentName, progress, issuedDateLabel]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    sounds.playClick();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = (studentName || 'odibot').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      link.href = url;
      link.download = `sertifikat-odibot-${slug || 'siswa'}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setDownloadNotice('Sertifikat PNG berhasil diunduh!');
      setTimeout(() => setDownloadNotice(null), 2600);
    }, 'image/png');
  };

  const handlePrint = () => {
    sounds.playClick();
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
    >
      <div className="game-panel relative w-full max-w-4xl max-h-[93dvh] border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800/90 bg-slate-950/75 gap-3 shrink-0">
          <div className="min-w-0">
            <h2
              id="cert-modal-title"
              className="text-base sm:text-lg font-bold font-display text-white flex items-center gap-2 truncate"
            >
              <Award className="w-5 h-5 text-amber-400 shrink-0" />
              <span className="truncate">Sertifikat & Rapor Pencapaian Siswa</span>
            </h2>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              Unduh gambar sertifikat atau cetak rapor kompetensi untuk guru dan orang tua
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            aria-label="Tutup sertifikat"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Student Name Input + Quick KPI Strip */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label
                htmlFor="certificate-student-name"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5"
              >
                <User className="w-3.5 h-3.5 text-cyan-400" />
                <span>Nama Lengkap di Sertifikat</span>
              </label>
              <input
                id="certificate-student-name"
                type="text"
                maxLength={36}
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Masukkan nama siswa..."
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-950/85 border border-slate-700/80 focus:border-cyan-400 focus:outline-none text-sm font-semibold text-white"
              />
            </div>

            <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-slate-950/65 border border-slate-800/80 text-xs tabular-nums">
              <div>
                <div className="text-slate-400">Predikat Saat Ini</div>
                <div className="font-bold font-display text-cyan-300 text-sm">
                  {summary.rankTitle}
                </div>
              </div>
              <div className="text-right">
                <div className="text-slate-400">Progres Kurikulum</div>
                <div className="font-mono font-bold text-amber-300">
                  {summary.completedCount}/{summary.totalLevels} Misi · {summary.totalStars}★
                </div>
              </div>
            </div>
          </div>

          {/* Live High-Res Certificate Canvas Preview */}
          <div className="rounded-2xl border border-cyan-500/30 bg-slate-950 p-2 sm:p-3 shadow-inner">
            <canvas
              ref={canvasRef}
              className="w-full h-auto rounded-xl block"
              aria-label={`Pratinjau sertifikat belajar untuk ${studentName}`}
            />
          </div>

          {/* Sector Progress Summary Pills-Free List */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs tabular-nums">
            {summary.sectorProgress.map((sec) => (
              <div
                key={sec.id}
                className={`p-2.5 rounded-xl border ${
                  sec.mastered
                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-950/55 border-slate-800/80 text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-bold">
                  <span className="truncate">{sec.shortTitle}</span>
                  {sec.mastered && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                </div>
                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                  {sec.completed}/{sec.total} Misi · {sec.stars}★
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-800/90 bg-slate-950/75 shrink-0">
          <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5 min-h-[20px]">
            {downloadNotice ? (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{downloadNotice}</span>
              </>
            ) : (
              <span className="text-slate-400 font-normal">
                Terbit {issuedDateLabel} · Resolusi siap cetak 1400×980px
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="game-btn-secondary flex-1 sm:flex-none min-h-[42px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4 text-cyan-400" />
              <span>Cetak Rapor</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="game-btn-primary flex-1 sm:flex-none min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold font-display text-xs flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Sertifikat (PNG)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
