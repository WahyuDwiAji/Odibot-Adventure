import { LevelDefinition, RobotSkinId } from '../types/game';
import { ROBOT_SKINS } from '../data/skins';
import { getSectorBiome } from './sectorBiomes';
import { UiLanguage } from './settings';

export interface VictoryShareCardInput {
  level: LevelDefinition;
  playerName: string;
  skinId: RobotSkinId;
  starsEarned: number;
  totalBlocksUsed: number;
  threeStarLimit: number;
  crystalsCollected: number;
  totalCrystals: number;
  bonusTitle?: string;
  bonusAchieved?: boolean;
  pythonCode: string;
  lang?: UiLanguage;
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

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  filled: boolean
) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#FBBF24';
    ctx.fill();
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function renderVictoryShareCardToCanvas(
  canvas: HTMLCanvasElement,
  input: VictoryShareCardInput
): void {
  const W = 1200;
  const H = 675;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isEn = input.lang === 'en';
  const biome = getSectorBiome(input.level.zoneId);
  const skin = ROBOT_SKINS.find((s) => s.id === input.skinId) || ROBOT_SKINS[0];

  // Background
  ctx.fillStyle = biome.bgNeon;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(260, 210, 40, 260, 210, 560);
  glow.addColorStop(0, biome.primaryGlowRgba);
  glow.addColorStop(0.6, biome.secondaryGlowRgba);
  glow.addColorStop(1, 'rgba(3, 7, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 26);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fill();
  ctx.strokeStyle = biome.accentHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Top Header Row
  ctx.fillStyle = biome.accentHex;
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('ODIBOT ADVENTURE · MISSION VICTORY CARD', 62, 56);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(input.level.zoneName.toUpperCase(), W - 62, 58);
  ctx.textAlign = 'left';

  // Left Column: Mission Info, Stars & Metrics
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 42px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleText =
    input.level.title.length > 28
      ? input.level.title.slice(0, 27) + '…'
      : input.level.title;
  ctx.fillText(titleText, 62, 108);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const subText =
    input.level.subtitle.length > 48
      ? input.level.subtitle.slice(0, 47) + '…'
      : input.level.subtitle;
  ctx.fillText(subText, 62, 162);

  // Stars display
  for (let i = 0; i < 3; i++) {
    drawStarShape(ctx, 94 + i * 74, 245, 28, 12, i < input.starsEarned);
  }

  ctx.fillStyle = input.starsEarned === 3 ? '#FDE047' : '#E2E8F0';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    `${input.starsEarned}/3 ${isEn ? 'Stars Earned' : 'Bintang Diraih'}`,
    318,
    233
  );

  // Metric Boxes (Blocks & Crystals)
  const metrics = [
    {
      label: isEn ? 'BLOCKS USED' : 'BALOK TERPAKAI',
      val: `${input.totalBlocksUsed} / ${input.threeStarLimit}★`,
      color: input.totalBlocksUsed <= input.threeStarLimit ? '#34D399' : '#FBBF24',
    },
    {
      label: isEn ? 'CRYSTALS' : 'KRISTAL ENERGI',
      val: `${input.crystalsCollected} / ${input.totalCrystals}`,
      color: '#38BDF8',
    },
  ];

  metrics.forEach((m, idx) => {
    const bx = 62 + idx * 255;
    const by = 304;
    drawRoundedRect(ctx, bx, by, 236, 98, 16);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(m.label, bx + 20, by + 20);

    ctx.fillStyle = m.color;
    ctx.font = '800 30px "JetBrains Mono", monospace';
    ctx.fillText(m.val, bx + 20, by + 48);
  });

  // Bonus Challenge Box if present
  if (input.bonusTitle) {
    drawRoundedRect(ctx, 62, 422, 491, 76, 14);
    ctx.fillStyle = input.bonusAchieved
      ? 'rgba(6, 78, 59, 0.45)'
      : 'rgba(15, 23, 42, 0.65)';
    ctx.fill();
    ctx.strokeStyle = input.bonusAchieved
      ? 'rgba(52, 211, 153, 0.6)'
      : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = input.bonusAchieved ? '#6EE7B7' : '#94A3B8';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.fillText(
      input.bonusAchieved
        ? isEn
          ? 'BONUS OBJECTIVE · COMPLETED'
          : 'TARGET BONUS · TERCAPAI'
        : isEn
        ? 'BONUS OBJECTIVE'
        : 'TARGET BONUS',
      82,
      438
    );

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(input.bonusTitle, 82, 463);
  }

  // Player & Odibot Skin Pill
  drawRoundedRect(ctx, 62, 522, 491, 86, 16);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fill();
  ctx.strokeStyle = skin.visorColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Mini Skin Emblem Circle
  ctx.beginPath();
  ctx.arc(106, 565, 24, 0, Math.PI * 2);
  ctx.fillStyle = skin.primaryColor;
  ctx.fill();
  ctx.strokeStyle = skin.accentColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(100, 562, 3.5, 0, Math.PI * 2);
  ctx.arc(112, 562, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(input.playerName || 'Odibot Coder', 146, 540);

  ctx.fillStyle = skin.visorColor;
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(`Skin: ${skin.name}`, 146, 570);

  // Right Column: Python Code Card
  const codeX = 592;
  const codeY = 108;
  const codeW = 546;
  const codeH = 500;
  drawRoundedRect(ctx, codeX, codeY, codeW, codeH, 18);
  ctx.fillStyle = '#020617';
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Code header bar
  drawRoundedRect(ctx, codeX + 1, codeY + 1, codeW - 2, 44, 17);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.font = '700 14px "JetBrains Mono", monospace';
  ctx.fillText('solution.py · Python Equivalent', codeX + 22, codeY + 15);

  const lines = input.pythonCode
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .slice(0, 14);

  lines.forEach((line, idx) => {
    const ly = codeY + 64 + idx * 29;
    // Line number
    ctx.fillStyle = '#475569';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(String(idx + 1).padStart(2, '0'), codeX + 20, ly);

    // Code line
    const clipped = line.length > 44 ? line.slice(0, 43) + '…' : line;
    ctx.fillStyle = line.trim().startsWith('#')
      ? '#64748B'
      : line.trim().startsWith('for ') || line.trim().startsWith('while ') || line.trim().startsWith('if ') || line.trim().startsWith('def ')
      ? '#F472B6'
      : '#67E8F9';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(clipped, codeX + 54, ly);
  });

  if (input.pythonCode.split('\n').filter((l) => l.trim().length > 0).length > 14) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'italic 14px "JetBrains Mono", monospace';
    ctx.fillText('... (more lines)', codeX + 54, codeY + 64 + 14 * 29);
  }
}
