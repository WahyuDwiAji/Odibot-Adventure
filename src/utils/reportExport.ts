import { UserProgress } from '../types/game';
import { computeLearningStats } from './learningStats';
import { computeCpAtpProgress, CurriculumFase, CURRICULUM_FASE_META } from '../data/curriculumCpAtp';
import { TOTAL_LEVELS_COUNT } from '../data/constants';
import { CONCEPT_QUIZZES } from '../data/quizzes';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsv(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportStudentReportCsv(params: {
  progress: UserProgress;
  studentName: string;
  className: string;
  schoolName: string;
  fase: CurriculumFase;
}) {
  const { progress, studentName, className, schoolName, fase } = params;
  const stats = computeLearningStats(progress);
  const atpList = computeCpAtpProgress(progress, fase);
  const totalCompleted = Object.keys(progress.completedLevels).length;
  const totalStars = Object.values(progress.completedLevels).reduce(
    (s, l) => s + (l?.stars || 0),
    0
  );
  const quizScores = progress.quizScores || {};

  const rows: string[] = [
    ['RAPOR CAPAIAN PEMBELAJARAN KODING & KA - ODIBOT ADVENTURE'].map(escapeCsv).join(','),
    ['Nama Peserta Didik', studentName || progress.userProfile?.displayName || 'Siswa Odibot']
      .map(escapeCsv)
      .join(','),
    ['Kelas / Rombel', className || '-'].map(escapeCsv).join(','),
    ['Satuan Pendidikan', schoolName || '-'].map(escapeCsv).join(','),
    ['Fase Kurikulum', `${CURRICULUM_FASE_META[fase].label} (${CURRICULUM_FASE_META[fase].jenjang})`]
      .map(escapeCsv)
      .join(','),
    ['Tanggal Ekspor', new Date().toLocaleDateString('id-ID')].map(escapeCsv).join(','),
    ['Misi Diselesaikan', `${totalCompleted}/${TOTAL_LEVELS_COUNT}`].map(escapeCsv).join(','),
    ['Total Bintang', totalStars].map(escapeCsv).join(','),
    '',
    ['RINGKASAN PENGUASAAN KONSEP', 'Selesai', 'Total Misi', 'Persentase (%)'].map(escapeCsv).join(','),
    ...stats.concepts.map((c) =>
      [c.label, c.completedCount, c.totalCount, `${c.masteryPercent}%`].map(escapeCsv).join(',')
    ),
    '',
    ['ASESMEN FORMATIF (KUIS KONSEP)', 'Skor Terbaik', 'Persentase', 'Status'].map(escapeCsv).join(','),
    ...CONCEPT_QUIZZES.map((q) => {
      const rec = quizScores[q.id];
      return [
        q.title,
        rec ? `${rec.score}/${rec.total}` : 'Belum Dikerjakan',
        rec ? `${rec.bestPercent}%` : '0%',
        rec ? (rec.bestPercent >= 70 ? 'Lulus' : 'Perlu Latihan') : 'Belum Mulai',
      ]
        .map(escapeCsv)
        .join(',');
    }),
    '',
    ['CAPAIAN ATP KURIKULUM MERDEKA', 'Elemen CP', 'Tujuan Pembelajaran', 'Capaian', 'Status']
      .map(escapeCsv)
      .join(','),
    ...atpList.map((a) =>
      [
        a.item.code,
        a.item.elemen,
        a.item.tujuanPembelajaran,
        `${a.completedCount}/${a.totalCount} (${a.percent}%)`,
        a.statusLabel,
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const bom = '\uFEFF';
  const safeName = (studentName || 'odibot').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(`rapor-odibot-${safeName}.csv`, bom + rows.join('\n'), 'text/csv;charset=utf-8;');
}

export function exportStudentReportHtml(params: {
  progress: UserProgress;
  studentName: string;
  className: string;
  schoolName: string;
  teacherName: string;
  fase: CurriculumFase;
}) {
  const { progress, studentName, className, schoolName, teacherName, fase } = params;
  const stats = computeLearningStats(progress);
  const atpList = computeCpAtpProgress(progress, fase);
  const faseMeta = CURRICULUM_FASE_META[fase];
  const totalCompleted = Object.keys(progress.completedLevels).length;
  const totalStars = Object.values(progress.completedLevels).reduce(
    (s, l) => s + (l?.stars || 0),
    0
  );
  const avgAtp = atpList.length
    ? Math.round(atpList.reduce((acc, a) => acc + a.percent, 0) / atpList.length)
    : 0;
  const quizScores = progress.quizScores || {};

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Rapor Koding &amp; KA - ${studentName || 'Siswa'}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
  h1 { margin: 0 0 4px; font-size: 22px; color: #0e7490; }
  .sub { color: #475569; font-size: 13px; margin-bottom: 20px; }
  .meta { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; font-size: 13px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 24px; font-size: 13px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 6px; font-weight: 600; font-size: 11px; }
  .done { background: #dcfce7; color: #166534; }
  .prog { background: #fef3c7; color: #92400e; }
  .todo { background: #f1f5f9; color: #475569; }
  .footer { margin-top: 32px; display: flex; justify-content: space-between; font-size: 13px; color: #334155; }
  @media print { body { margin: 16px; } }
</style>
</head>
<body>
  <h1>Laporan Capaian Pembelajaran Koding &amp; Kecerdasan Artifisial (KA)</h1>
  <div class="sub">Platform Praktik: Odibot Adventure · ${faseMeta.label} (${faseMeta.jenjang})</div>
  <div class="meta">
    <div><strong>Peserta Didik:</strong> ${studentName || progress.userProfile?.displayName || 'Siswa Odibot'}</div>
    <div><strong>Kelas / Fase:</strong> ${className || '-'} · ${faseMeta.label}</div>
    <div><strong>Sekolah:</strong> ${schoolName || '-'}</div>
    <div><strong>Tanggal:</strong> ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}</div>
    <div><strong>Misi Selesai:</strong> ${totalCompleted} / ${TOTAL_LEVELS_COUNT} Misi</div>
    <div><strong>Total Bintang &amp; Rata-rata ATP:</strong> ★ ${totalStars} · ${avgAtp}%</div>
  </div>
  <h3>1. Penguasaan Konsep Berpikir Komputasional</h3>
  <table>
    <thead><tr><th>Topik Konsep</th><th>Misi Selesai</th><th>Penguasaan</th></tr></thead>
    <tbody>
      ${stats.concepts
        .map(
          (c) =>
            `<tr><td>${c.label}</td><td>${c.completedCount} / ${c.totalCount}</td><td>${c.masteryPercent}%</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  <h3>2. Asesmen Formatif (Kuis Konsep)</h3>
  <table>
    <thead><tr><th>Judul Kuis</th><th>Skor Terbaik</th><th>Persentase</th><th>Status</th></tr></thead>
    <tbody>
      ${CONCEPT_QUIZZES.map((q) => {
        const rec = quizScores[q.id];
        const cls = !rec ? 'todo' : rec.bestPercent >= 70 ? 'done' : 'prog';
        const status = !rec ? 'Belum Dikerjakan' : rec.bestPercent >= 70 ? 'Tuntas' : 'Perlu Pengayaan';
        return `<tr><td>${q.title}</td><td>${rec ? `${rec.score}/${rec.total}` : '-'}</td><td>${rec ? `${rec.bestPercent}%` : '0%'}</td><td><span class="badge ${cls}">${status}</span></td></tr>`;
      }).join('')}
    </tbody>
  </table>
  <h3>3. Capaian Alur Tujuan Pembelajaran (${faseMeta.label})</h3>
  <table>
    <thead><tr><th>Kode</th><th>Elemen CP</th><th>Tujuan Pembelajaran</th><th>Progres</th><th>Status</th></tr></thead>
    <tbody>
      ${atpList
        .map((a) => {
          const cls =
            a.statusLabel === 'Tercapai' ? 'done' : a.statusLabel === 'Sedang Berproses' ? 'prog' : 'todo';
          return `<tr><td><strong>${a.item.code}</strong></td><td>${a.item.elemen}</td><td>${a.item.tujuanPembelajaran}</td><td>${a.completedCount}/${a.totalCount} (${a.percent}%)</td><td><span class="badge ${cls}">${a.statusLabel}</span></td></tr>`;
        })
        .join('')}
    </tbody>
  </table>
  <div class="footer">
    <div>Dicetak otomatis dari Odibot Adventure</div>
    <div>Guru Pengampu: <strong>${teacherName || '_______________________'}</strong></div>
  </div>
  <script>window.onload = () => { try { window.print(); } catch(e) {} };</script>
</body>
</html>`;

  const safeName = (studentName || 'odibot').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(`rapor-cetak-odibot-${safeName}.html`, html, 'text/html;charset=utf-8;');
}

export function exportFullClassReportCsv(params: {
  roomTitle: string;
  className: string;
  roomCode: string;
  students: Array<{
    studentName: string;
    completedCount: number;
    totalAssigned: number;
    totalStars: number;
    quizScoreAvg: number;
    currentLevelId: string;
    updatedAt?: string;
  }>;
}) {
  const { roomTitle, className, roomCode, students } = params;
  const rows: string[] = [
    ['LAPORAN REKAPITULASI KELAS LIVE - ODIBOT ADVENTURE'].map(escapeCsv).join(','),
    ['Kode Ruang', roomCode].map(escapeCsv).join(','),
    ['Judul Penugasan', roomTitle].map(escapeCsv).join(','),
    ['Kelas / Rombel', className].map(escapeCsv).join(','),
    ['Tanggal Ekspor', new Date().toLocaleDateString('id-ID')].map(escapeCsv).join(','),
    '',
    ['No', 'Nama Siswa', 'Misi Selesai', 'Target Misi', 'Persentase Tugas', 'Total Bintang', 'Rata-rata Kuis (%)', 'Level Aktif', 'Pembaruan Terakhir']
      .map(escapeCsv)
      .join(','),
    ...students.map((s, idx) => {
      const pct = s.totalAssigned > 0 ? Math.round((s.completedCount / s.totalAssigned) * 100) : 0;
      return [
        idx + 1,
        s.studentName,
        s.completedCount,
        s.totalAssigned,
        `${pct}%`,
        s.totalStars,
        `${s.quizScoreAvg}%`,
        s.currentLevelId,
        s.updatedAt ? new Date(s.updatedAt).toLocaleString('id-ID') : '-',
      ]
        .map(escapeCsv)
        .join(',');
    }),
  ];

  const bom = '\uFEFF';
  const safeCode = (roomCode || 'kelas').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(`rekap-kelas-${safeCode}.csv`, bom + rows.join('\n'), 'text/csv;charset=utf-8;');
}

export function exportLiveQuizReportCsv(params: {
  pin: string;
  title: string;
  hostName: string;
  totalQuestions: number;
  participants: Array<{
    displayName: string;
    score: number;
    correctCount: number;
    streak: number;
  }>;
}) {
  const { pin, title, hostName, totalQuestions, participants } = params;
  const rows: string[] = [
    ['HASIL KUIS LIVE (ARENA REAL-TIME) - ODIBOT ADVENTURE'].map(escapeCsv).join(','),
    ['PIN Game', pin].map(escapeCsv).join(','),
    ['Judul Kuis', title].map(escapeCsv).join(','),
    ['Host / Guru', hostName].map(escapeCsv).join(','),
    ['Jumlah Soal', totalQuestions].map(escapeCsv).join(','),
    ['Tanggal', new Date().toLocaleString('id-ID')].map(escapeCsv).join(','),
    '',
    ['Peringkat', 'Nama Peserta', 'Skor Total', 'Jawaban Benar', 'Akurasi (%)', 'Streak Akhir']
      .map(escapeCsv)
      .join(','),
    ...participants.map((p, idx) => {
      const acc = totalQuestions > 0 ? Math.round((p.correctCount / totalQuestions) * 100) : 0;
      return [
        idx + 1,
        p.displayName,
        p.score,
        `${p.correctCount}/${totalQuestions}`,
        `${acc}%`,
        p.streak,
      ]
        .map(escapeCsv)
        .join(',');
    }),
  ];

  const bom = '\uFEFF';
  const safePin = (pin || 'quiz').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(`hasil-kuis-live-${safePin}.csv`, bom + rows.join('\n'), 'text/csv;charset=utf-8;');
}
