import { ALL_LEVELS, ZONES } from '../data/levels';
import { getBadgeStatuses } from '../data/badges';
import { UserProgress } from '../types/game';

export interface CertificateRenderData {
  studentName: string;
  progress: UserProgress;
  issuedDateLabel: string;
}

export function computeLearningReportSummary(progress: UserProgress) {
  const completedCount = Object.keys(progress.completedLevels || {}).length;
  const totalLevels = ALL_LEVELS.length;
  const totalStars = Object.values(progress.completedLevels || {}).reduce(
    (sum, item) => sum + (item?.stars || 0),
    0
  );
  const maxStars = totalLevels * 3;
  const badgeStatuses = getBadgeStatuses(progress);
  const unlockedBadges = badgeStatuses.filter((b) => b.unlocked);

  const sectorProgress = ZONES.map((zone) => {
    const levelsInZone = zone.levelIds;
    const done = levelsInZone.filter((id) => Boolean(progress.completedLevels[id])).length;
    const stars = levelsInZone.reduce(
      (sum, id) => sum + (progress.completedLevels[id]?.stars || 0),
      0
    );
    return {
      id: zone.id,
      shortTitle: zone.title.split(':')[0],
      conceptTitle: zone.title.split(':')[1]?.trim() || zone.title,
      color: zone.color,
      completed: done,
      total: levelsInZone.length,
      stars,
      maxStars: levelsInZone.length * 3,
      mastered: levelsInZone.length > 0 && done === levelsInZone.length,
    };
  });

  const masteredSectors = sectorProgress.filter((s) => s.mastered).length;
  const rankTitle =
    completedCount >= totalLevels
      ? 'Grandmaster Arsitek Koding'
      : masteredSectors >= 4
      ? 'Insinyur Robotika Senior'
      : completedCount >= 15
      ? 'Programmer Muda Andal'
      : completedCount >= 5
      ? 'Kadet Logika Odibot'
      : 'Penjelajah Pemula';

  return {
    completedCount,
    totalLevels,
    totalStars,
    maxStars,
    unlockedBadgesCount: unlockedBadges.length,
    totalBadgesCount: badgeStatuses.length,
    masteredSectors,
    totalSectors: ZONES.length,
    sectorProgress,
    rankTitle,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderCertificateToCanvas(
  canvas: HTMLCanvasElement,
  data: CertificateRenderData
): void {
  const width = 1400;
  const height = 980;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const summary = computeLearningReportSummary(data.progress);

  // Background deep obsidian gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#040917');
  bg.addColorStop(0.5, '#071127');
  bg.addColorStop(1, '#030712');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle corner radial accents
  const glowLeft = ctx.createRadialGradient(180, 160, 20, 180, 160, 520);
  glowLeft.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
  glowLeft.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = glowLeft;
  ctx.fillRect(0, 0, width, height);

  const glowRight = ctx.createRadialGradient(1220, 840, 20, 1220, 840, 540);
  glowRight.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
  glowRight.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = glowRight;
  ctx.fillRect(0, 0, width, height);

  // Outer ceremonial frame
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 32, 32, width - 64, height - 64, 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 20);
  ctx.stroke();

  // Header brand + kicker
  ctx.textAlign = 'center';
  ctx.fillStyle = '#22D3EE';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('AKADEMI ROBOTIKA & PEMROGRAMAN VISUAL · ODIBOT ADVENTURE', width / 2, 110);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 50px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SERTIFIKAT & RAPOR PENCAPAIAN BELAJAR', width / 2, 174);

  // Recipient block
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Diberikan dengan bangga kepada:', width / 2, 232);

  ctx.fillStyle = '#FDE68A';
  ctx.font = '800 48px "Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
  const safeName = (data.studentName || 'Penjelajah Odibot').trim().slice(0, 36);
  ctx.fillText(safeName, width / 2, 294);

  // Divider line under name
  const lineGrad = ctx.createLinearGradient(width / 2 - 260, 0, width / 2 + 260, 0);
  lineGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
  lineGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.7)');
  lineGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 260, 314);
  ctx.lineTo(width / 2 + 260, 314);
  ctx.stroke();

  ctx.fillStyle = '#67E8F9';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Predikat Kompetensi: ${summary.rankTitle}`, width / 2, 352);

  // 4 KPI Summary Cards
  const kpis = [
    {
      label: 'MISI DITUNTASKAN',
      value: `${summary.completedCount} / ${summary.totalLevels}`,
      color: '#22D3EE',
    },
    {
      label: 'TOTAL BINTANG',
      value: `${summary.totalStars} / ${summary.maxStars} ★`,
      color: '#FBBF24',
    },
    {
      label: 'LENCANA PRESTASI',
      value: `${summary.unlockedBadgesCount} / ${summary.totalBadgesCount}`,
      color: '#34D399',
    },
    {
      label: 'SEKTOR DIKUASAI',
      value: `${summary.masteredSectors} / ${summary.totalSectors}`,
      color: '#C084FC',
    },
  ];

  const cardW = 286;
  const cardH = 104;
  const cardGap = 24;
  const totalCardsW = kpis.length * cardW + (kpis.length - 1) * cardGap;
  const startX = (width - totalCardsW) / 2;

  kpis.forEach((kpi, idx) => {
    const cx = startX + idx * (cardW + cardGap);
    const cy = 388;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    drawRoundedRect(ctx, cx, cy, cardW, cardH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(kpi.label, cx + cardW / 2, cy + 36);

    ctx.fillStyle = kpi.color;
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.fillText(kpi.value, cx + cardW / 2, cy + 78);
  });

  // Sector Mastery Breakdown (2 columns x 4 rows)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Rincian Penguasaan Kompetensi Per Sektor Kurikulum', 96, 540);

  const colW = 590;
  const rowH = 68;
  const colGap = 28;
  const gridStartX = 96;
  const gridStartY = 562;

  summary.sectorProgress.forEach((sec, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = gridStartX + col * (colW + colGap);
    const y = gridStartY + row * (rowH + 14);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    drawRoundedRect(ctx, x, y, colW, rowH, 14);
    ctx.fill();
    ctx.strokeStyle = sec.mastered ? 'rgba(52, 211, 153, 0.45)' : 'rgba(51, 65, 85, 0.75)';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${sec.shortTitle}: ${sec.conceptTitle}`.slice(0, 46), x + 18, y + 28);

    ctx.textAlign = 'right';
    ctx.fillStyle = sec.mastered ? '#34D399' : '#38BDF8';
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillText(`${sec.completed}/${sec.total} Misi (${sec.stars}★)`, x + colW - 18, y + 28);

    // Progress bar inside card
    const barX = x + 18;
    const barY = y + 44;
    const barW = colW - 36;
    const barH = 10;
    ctx.fillStyle = '#0F172A';
    drawRoundedRect(ctx, barX, barY, barW, barH, 5);
    ctx.fill();

    const pct = sec.total > 0 ? sec.completed / sec.total : 0;
    if (pct > 0) {
      ctx.fillStyle = sec.mastered ? '#10B981' : sec.color || '#06B6D4';
      drawRoundedRect(ctx, barX, barY, Math.max(12, barW * pct), barH, 5);
      ctx.fill();
    }
  });

  // Footer verification & date
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`Tanggal Penerbitan: ${data.issuedDateLabel}`, 96, 904);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Odibot Adventure · Kurikulum Informatika & Logika Komputasional', width - 96, 904);
}
