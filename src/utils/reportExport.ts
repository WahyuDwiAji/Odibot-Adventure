import { jsPDF } from 'jspdf';
import { UserProgress } from '../types/game';
import { computeLearningStats } from './learningStats';
import { computeCpAtpProgress, CurriculumFase, CURRICULUM_FASE_META } from '../data/curriculumCpAtp';
import { TOTAL_LEVELS_COUNT } from '../data/constants';
import { CONCEPT_QUIZZES } from '../data/quizzes';
import { getBadgeStatuses } from '../data/badges';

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

export function exportStudentReportPdf(params: {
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
  const badgeStatuses = getBadgeStatuses(progress);
  const unlockedBadges = badgeStatuses.filter((b) => b.unlocked).length;
  const displayStudent =
    studentName.trim() || progress.userProfile?.displayName || 'Siswa Odibot';
  const dateLabel = new Date().toLocaleDateString('id-ID', { dateStyle: 'long' });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const marginX = 16;
  const usableWidth = pageWidth - marginX * 2;
  let y = 16;

  const ensureSpace = (needed: number) => {
    if (y + needed > 276) {
      doc.addPage();
      y = 18;
    }
  };

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(marginX, y, usableWidth, 26, 3, 3, 'F');
  doc.setFillColor(6, 182, 212);
  doc.rect(marginX, y, 4, 26, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text('RAPOR CAPAIAN PEMBELAJARAN KODING & KA', marginX + 9, y + 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(165, 243, 252);
  doc.text(
    `Platform Odibot Adventure  ·  ${faseMeta.label} (${faseMeta.jenjang})`,
    marginX + 9,
    y + 16.5
  );
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Tanggal Ekspor: ${dateLabel}`, marginX + 9, y + 22);

  y += 32;

  // Student Metadata Grid
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(marginX, y, usableWidth, 26, 2.5, 2.5, 'FD');

  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  const col2X = marginX + usableWidth * 0.52;

  doc.setFont('helvetica', 'bold');
  doc.text('Peserta Didik:', marginX + 4, y + 7);
  doc.text('Kelas / Fase:', marginX + 4, y + 14);
  doc.text('Sekolah:', marginX + 4, y + 21);

  doc.text('Misi Selesai:', col2X, y + 7);
  doc.text('Bintang & Lencana:', col2X, y + 14);
  doc.text('Rata-rata ATP:', col2X, y + 21);

  doc.setFont('helvetica', 'normal');
  doc.text(displayStudent.slice(0, 32), marginX + 31, y + 7);
  doc.text(`${className || '-'} · ${faseMeta.label}`, marginX + 31, y + 14);
  doc.text((schoolName || '-').slice(0, 34), marginX + 31, y + 21);

  doc.text(`${totalCompleted} / ${TOTAL_LEVELS_COUNT} Misi`, col2X + 34, y + 7);
  doc.text(`${totalStars} Bintang · ${unlockedBadges}/${badgeStatuses.length} Lencana`, col2X + 34, y + 14);
  doc.text(`${avgAtp}% Tuntas`, col2X + 34, y + 21);

  y += 33;

  // Section 1: Penguasaan Konsep
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(14, 116, 144);
  doc.text('1. Penguasaan Konsep Berpikir Komputasional', marginX, y);
  y += 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, y, usableWidth, 7, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Topik Konsep', marginX + 3, y + 4.8);
  doc.text('Misi Selesai', marginX + 115, y + 4.8);
  doc.text('Penguasaan', marginX + 150, y + 4.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  stats.concepts.forEach((c, idx) => {
    ensureSpace(8);
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, usableWidth, 6.5, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 6.5, marginX + usableWidth, y + 6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(c.label.slice(0, 56), marginX + 3, y + 4.5);
    doc.text(`${c.completedCount} / ${c.totalCount}`, marginX + 115, y + 4.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(c.masteryPercent >= 80 ? 5 : 14, c.masteryPercent >= 80 ? 150 : 116, c.masteryPercent >= 80 ? 105 : 144);
    doc.text(`${c.masteryPercent}%`, marginX + 150, y + 4.5);
    doc.setFont('helvetica', 'normal');
    y += 6.5;
  });

  y += 7;

  // Section 2: Asesmen Formatif (Kuis Konsep)
  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(14, 116, 144);
  doc.text('2. Asesmen Formatif (Kuis Konsep)', marginX, y);
  y += 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, y, usableWidth, 7, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Judul Kuis', marginX + 3, y + 4.8);
  doc.text('Skor', marginX + 110, y + 4.8);
  doc.text('Nilai (%)', marginX + 132, y + 4.8);
  doc.text('Status', marginX + 154, y + 4.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  CONCEPT_QUIZZES.forEach((q, idx) => {
    ensureSpace(8);
    const rec = quizScores[q.id];
    const status = !rec
      ? 'Belum Mulai'
      : rec.bestPercent >= 70
      ? 'Tuntas'
      : 'Perlu Pengayaan';
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, usableWidth, 6.5, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + 6.5, marginX + usableWidth, y + 6.5);
    doc.setTextColor(15, 23, 42);
    doc.text(q.title.slice(0, 52), marginX + 3, y + 4.5);
    doc.text(rec ? `${rec.score}/${rec.total}` : '-', marginX + 110, y + 4.5);
    doc.text(rec ? `${rec.bestPercent}%` : '0%', marginX + 132, y + 4.5);
    doc.setTextColor(rec && rec.bestPercent >= 70 ? 5 : 100, rec && rec.bestPercent >= 70 ? 150 : 116, rec && rec.bestPercent >= 70 ? 105 : 139);
    doc.text(status, marginX + 154, y + 4.5);
    y += 6.5;
  });

  y += 7;

  // Section 3: ATP Kurikulum Merdeka
  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(14, 116, 144);
  doc.text(`3. Capaian Alur Tujuan Pembelajaran (${faseMeta.label})`, marginX, y);
  y += 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, y, usableWidth, 7, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Kode / Elemen', marginX + 3, y + 4.8);
  doc.text('Tujuan Pembelajaran', marginX + 42, y + 4.8);
  doc.text('Capaian', marginX + 148, y + 4.8);
  y += 7;

  doc.setFont('helvetica', 'normal');
  atpList.forEach((a, idx) => {
    const tpLines = doc.splitTextToSize(a.item.tujuanPembelajaran, 100) as string[];
    const rowH = Math.max(8, tpLines.length * 4 + 3.5);
    ensureSpace(rowH + 2);

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(marginX, y, usableWidth, rowH, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, y + rowH, marginX + usableWidth, y + rowH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(14, 116, 144);
    doc.text(a.item.code, marginX + 3, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(a.item.elemen.slice(0, 22), marginX + 3, y + 8);

    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(tpLines, marginX + 42, y + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(a.statusLabel === 'Tercapai' ? 5 : 71, a.statusLabel === 'Tercapai' ? 150 : 85, a.statusLabel === 'Tercapai' ? 105 : 105);
    doc.text(`${a.completedCount}/${a.totalCount} (${a.percent}%)`, marginX + 148, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(a.statusLabel, marginX + 148, y + 8);

    y += rowH;
  });

  // Signature Footer
  ensureSpace(28);
  y += 10;
  doc.setDrawColor(203, 213, 225);
  doc.line(marginX, y, marginX + usableWidth, y);
  y += 7;
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Dicetak otomatis dari Platform Odibot Adventure', marginX, y);
  doc.text(
    `Guru Pengampu: ${teacherName.trim() || '___________________________'}`,
    marginX + usableWidth - 75,
    y
  );

  const safeName = displayStudent.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`rapor-odibot-${safeName}.pdf`);
}

export function exportCompletionCertificatePdf(params: {
  progress: UserProgress;
  studentName: string;
  className?: string;
  schoolName?: string;
  teacherName?: string;
  certificateTitle: string;
  achievementSubtitle: string;
}) {
  const {
    progress,
    studentName,
    className,
    schoolName,
    teacherName,
    certificateTitle,
    achievementSubtitle,
  } = params;

  const displayStudent =
    studentName.trim() || progress.userProfile?.displayName || 'Siswa Penjelajah Odibot';
  const totalCompleted = Object.keys(progress.completedLevels).length;
  const totalStars = Object.values(progress.completedLevels).reduce(
    (s, l) => s + (l?.stars || 0),
    0
  );
  const badgeStatuses = getBadgeStatuses(progress);
  const unlockedBadges = badgeStatuses.filter((b) => b.unlocked).length;
  const dateLabel = new Date().toLocaleDateString('id-ID', { dateStyle: 'long' });

  // A4 Landscape (297 x 210 mm)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297;
  const H = 210;

  // Crisp parchment & dark-tech double border frame
  doc.setFillColor(250, 252, 255);
  doc.rect(0, 0, W, H, 'F');

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, W, 30, 'F');

  // Outer Neon Cyan & Inner Gold frames
  doc.setDrawColor(6, 182, 212);
  doc.setLineWidth(1.4);
  doc.rect(8, 8, W - 16, H - 16);

  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.7);
  doc.rect(12, 12, W - 24, H - 24);

  // Corner gold accents
  const corners = [
    [12, 12],
    [W - 12, 12],
    [12, H - 12],
    [W - 12, H - 12],
  ];
  doc.setFillColor(245, 158, 11);
  corners.forEach(([cx, cy]) => {
    doc.circle(cx, cy, 2.2, 'F');
  });

  // Top Header Text + Geometric Odibot Vector Emblem
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(34, 211, 238);
  doc.text('ODIBOT ADVENTURE  ·  DASAR KODING & KECERDASAN ARTIFISIAL', W / 2, 21, {
    align: 'center',
  });

  // Small Odibot vector badge centered under top band
  const emblemX = W / 2;
  const emblemY = 42;
  doc.setFillColor(15, 23, 42);
  doc.setDrawColor(6, 182, 212);
  doc.setLineWidth(0.8);
  doc.circle(emblemX, emblemY, 10, 'FD');
  // Robot visor
  doc.setFillColor(34, 211, 238);
  doc.roundedRect(emblemX - 5.5, emblemY - 3, 11, 5.5, 1.5, 1.5, 'F');
  doc.setFillColor(15, 23, 42);
  doc.circle(emblemX - 2.3, emblemY - 0.3, 1, 'F');
  doc.circle(emblemX + 2.3, emblemY - 0.3, 1, 'F');

  // Main Certificate Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(15, 23, 42);
  doc.text('SERTIFIKAT PENYELESAIAN', W / 2, 65, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(100, 116, 139);
  doc.text('CERTIFICATE OF COMPLETION  ·  DIBERIKAN DENGAN BANGGA KEPADA:', W / 2, 74, {
    align: 'center',
  });

  // Student Name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(14, 116, 144);
  doc.text(displayStudent, W / 2, 91, { align: 'center' });

  // Underline rule under student name
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.6);
  doc.line(W / 2 - 75, 95, W / 2 + 75, 95);

  // Class & School sub-line if provided
  const affiliation = [className?.trim(), schoolName?.trim()].filter(Boolean).join(' · ');
  if (affiliation) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.text(affiliation, W / 2, 102, { align: 'center' });
  }

  // Achievement Highlight Box
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(186, 230, 253);
  doc.roundedRect(36, 109, W - 72, 27, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(certificateTitle, W / 2, 119.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  const subLines = doc.splitTextToSize(achievementSubtitle, W - 90) as string[];
  doc.text(subLines.slice(0, 2), W / 2, 127.5, { align: 'center' });

  // Metric Pills Row
  const metrics = [
    { label: 'MISI SELESAI', val: `${totalCompleted} / ${TOTAL_LEVELS_COUNT}` },
    { label: 'TOTAL BINTANG', val: `${totalStars} Bintang` },
    { label: 'LENCANA', val: `${unlockedBadges} / ${badgeStatuses.length}` },
    { label: 'TANGGAL', val: dateLabel },
  ];
  const boxW = 52;
  const gap = 6;
  const totalMetricW = metrics.length * boxW + (metrics.length - 1) * gap;
  let mx = (W - totalMetricW) / 2;
  metrics.forEach((m) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(mx, 143, boxW, 16, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, mx + boxW / 2, 148.5, { align: 'center' });
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(m.val, mx + boxW / 2, 155, { align: 'center' });
    mx += boxW + gap;
  });

  // Signatures
  doc.setDrawColor(148, 163, 184);
  doc.line(36, 183, 108, 183);
  doc.line(W - 108, 183, W - 36, 183);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(teacherName?.trim() || 'Guru / Pembimbing Koding', 72, 189, { align: 'center' });
  doc.text('Wahyu Dwi Aji, S.Pd., M.Pd.', W - 72, 189, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Pendidik Satuan Pendidikan', 72, 194, { align: 'center' });
  doc.text('Pengembang Platform Odibot Adventure', W - 72, 194, { align: 'center' });

  const safeName = displayStudent.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`sertifikat-odibot-${safeName}.pdf`);
}
