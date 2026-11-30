import React, { useEffect, useRef } from 'react';
import { TitleBackgroundTheme } from '../utils/titleThemes';

const MATRIX_GLYPHS =
  '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン{}[]<>=+-*/#%';

interface MatrixRainColumn {
  x: number;
  y: number;
  speed: number;
  trailLength: number;
  cellSize: number;
  alpha: number;
  chars: string[];
  mutateTimer: number;
  mutateInterval: number;
}

interface CodeStreamColumn {
  x: number;
  y: number;
  speed: number;
  tokenIndex: number;
  color: string;
  alpha: number;
  stepGap: number;
}

interface CircuitPoint {
  x: number;
  y: number;
}

interface CircuitTrace {
  points: CircuitPoint[];
  lengths: number[];
  totalLength: number;
  pulsePos: number; // 0..1
  pulseSpeed: number;
  pulseLength: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
}

interface AuroraOrb {
  xFrac: number;
  yFrac: number;
  radius: number;
  phase: number;
  speed: number;
  colorIdx: number;
}

interface TitleCodingWallpaperProps {
  theme: TitleBackgroundTheme;
}

const randomMatrixGlyph = (): string =>
  MATRIX_GLYPHS[Math.floor(Math.random() * MATRIX_GLYPHS.length)];

export const TitleCodingWallpaper: React.FC<TitleCodingWallpaperProps> = React.memo(({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isReducedMotionActive = () =>
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ||
      document.documentElement.classList.contains('odibot-reduced-motion');

    let width = 0;
    let height = 0;
    let dpr = 1;
    let matrixColumns: MatrixRainColumn[] = [];
    let columns: CodeStreamColumn[] = [];
    let circuits: CircuitTrace[] = [];
    let shootingStars: ShootingStar[] = [];
    let auroraOrbs: AuroraOrb[] = [];
    let shootingSpawnTimer = 0.8;
    let timeElapsed = 0;
    let rafId: number | null = null;
    let bootTimer: number | null = null;
    let lastDraw = 0;

    const buildScenes = (w: number, h: number) => {
      const t = themeRef.current;

      // 0. Classic Green Matrix Digital Rain columns
      const cellSize = w < 640 ? 15 : 16;
      const matrixSpacing = w < 640 ? 20 : 22;
      const matrixCount = Math.max(14, Math.floor(w / matrixSpacing));
      const nextMatrix: MatrixRainColumn[] = [];

      for (let i = 0; i < matrixCount; i++) {
        const trailLength = 10 + (i % 9) + Math.floor(Math.random() * 5);
        const chars: string[] = [];
        for (let c = 0; c < trailLength; c++) {
          chars.push(randomMatrixGlyph());
        }
        nextMatrix.push({
          x: i * matrixSpacing + matrixSpacing * 0.5,
          y: Math.random() * (h + trailLength * cellSize) - trailLength * cellSize * 0.35,
          speed: 78 + (i % 5) * 26 + Math.random() * 54,
          trailLength,
          cellSize,
          alpha: i % 3 === 0 ? 0.78 : i % 2 === 0 ? 0.62 : 0.46,
          chars,
          mutateTimer: Math.random() * 0.2,
          mutateInterval: 0.08 + (i % 4) * 0.035,
        });
      }
      matrixColumns = nextMatrix;

      // 1. Coding stream columns (subtle syntax hints)
      const colSpacing = w < 640 ? 116 : 138;
      const count = Math.max(3, Math.floor(w / colSpacing));
      const nextCols: CodeStreamColumn[] = [];
      for (let i = 0; i < count; i++) {
        const x = (i + 0.45) * colSpacing + ((i % 3) - 1) * 14;
        nextCols.push({
          x,
          y: ((i * 137) % Math.max(240, h)) - 120,
          speed: 22 + (i % 4) * 9 + (t.tier - 1) * 2.5,
          tokenIndex: (i * 3) % t.codingTokens.length,
          color: t.streamColors[i % t.streamColors.length],
          alpha: i % 2 === 0 ? 0.16 : 0.11,
          stepGap: 28,
        });
      }
      columns = nextCols;

      // 2. Orthogonal moving circuit paths along left/right/bottom margins
      const nextCircuits: CircuitTrace[] = [];
      const traceCount = t.circuitCount;
      for (let i = 0; i < traceCount; i++) {
        const isLeft = i % 2 === 0;
        const lane = Math.floor(i / 2);
        const startY = h * (0.14 + ((lane * 0.19) % 0.72));
        const marginX = Math.min(w * 0.26, 260);
        const stepX = 36 + (lane % 3) * 28;
        const stepY = (lane % 2 === 0 ? 1 : -1) * (34 + (i % 3) * 18);

        const pts: CircuitPoint[] = isLeft
          ? [
              { x: 0, y: startY },
              { x: Math.min(marginX * 0.45, 70 + lane * 14), y: startY },
              { x: Math.min(marginX * 0.75, 110 + lane * 14), y: startY + stepY },
              { x: Math.min(marginX, 148 + stepX), y: startY + stepY },
            ]
          : [
              { x: w, y: startY + 22 },
              { x: w - Math.min(marginX * 0.45, 70 + lane * 14), y: startY + 22 },
              { x: w - Math.min(marginX * 0.75, 110 + lane * 14), y: startY + 22 - stepY },
              { x: w - Math.min(marginX, 148 + stepX), y: startY + 22 - stepY },
            ];

        const lengths: number[] = [];
        let total = 0;
        for (let p = 0; p < pts.length - 1; p++) {
          const seg = Math.hypot(pts[p + 1].x - pts[p].x, pts[p + 1].y - pts[p].y);
          lengths.push(seg);
          total += seg;
        }

        nextCircuits.push({
          points: pts,
          lengths,
          totalLength: Math.max(1, total),
          pulsePos: (i * 0.27) % 1,
          pulseSpeed: 0.24 + (i % 3) * 0.08,
          pulseLength: 0.22,
        });
      }
      circuits = nextCircuits;

      // 3. Soft floating aurora/nebula star particles for Tier 2+
      const nextOrbs: AuroraOrb[] = [];
      for (let i = 0; i < t.auroraParticles; i++) {
        nextOrbs.push({
          xFrac: ((i * 73 + 19) % 100) / 100,
          yFrac: ((i * 41 + 11) % 100) / 100,
          radius: 1.2 + (i % 3) * 0.7,
          phase: i * 0.9,
          speed: 0.9 + (i % 4) * 0.35,
          colorIdx: i % t.streamColors.length,
        });
      }
      auroraOrbs = nextOrbs;
    };

    const pointAlongTrace = (trace: CircuitTrace, frac: number): CircuitPoint => {
      const targetDist = Math.max(0, Math.min(1, frac)) * trace.totalLength;
      let acc = 0;
      for (let i = 0; i < trace.lengths.length; i++) {
        const segLen = trace.lengths[i];
        if (acc + segLen >= targetDist || i === trace.lengths.length - 1) {
          const localFrac = segLen > 0 ? (targetDist - acc) / segLen : 0;
          const a = trace.points[i];
          const b = trace.points[i + 1];
          return {
            x: a.x + (b.x - a.x) * localFrac,
            y: a.y + (b.y - a.y) * localFrac,
          };
        }
        acc += segLen;
      }
      return trace.points[trace.points.length - 1];
    };

    const spawnShootingStar = (w: number, h: number) => {
      const fromRight = Math.random() > 0.35;
      const startX = fromRight
        ? w * (0.35 + Math.random() * 0.65)
        : w * (0.05 + Math.random() * 0.5);
      const startY = h * (0.04 + Math.random() * 0.28);
      const speed = 340 + Math.random() * 200;
      const angle = fromRight ? Math.PI * 0.78 : Math.PI * 0.22;
      shootingStars.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        length: 65 + Math.random() * 55,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      buildScenes(width, height);
    };

    const drawFrame = (dt: number) => {
      if (width <= 0 || height <= 0) return;
      const t = themeRef.current;
      timeElapsed += dt;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // 0. Classic Green Matrix Digital Rain (primary ambient backdrop)
      ctx.font = `700 ${width < 640 ? 12 : 13}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';

      for (let i = 0; i < matrixColumns.length; i++) {
        const col = matrixColumns[i];
        if (dt > 0) {
          col.y += col.speed * dt;
          col.mutateTimer += dt;
          if (col.mutateTimer >= col.mutateInterval) {
            col.mutateTimer = 0;
            // Lead glyph morphs rapidly; 1 random tail glyph shimmers
            col.chars[0] = randomMatrixGlyph();
            if (col.trailLength > 2) {
              const randIdx = 1 + Math.floor(Math.random() * (col.trailLength - 1));
              col.chars[randIdx] = randomMatrixGlyph();
            }
          }
          const maxSpan = col.trailLength * col.cellSize;
          if (col.y - maxSpan > height + 24) {
            col.y = -col.cellSize * (1 + Math.random() * 6);
            col.speed = 78 + (i % 5) * 26 + Math.random() * 54;
          }
        }

        // Keep center hero super crisp while letting flanks glow Matrix-green
        const centerNorm = Math.abs(col.x - width / 2) / Math.max(1, width / 2);
        const readabilityAttenuation = 0.34 + 0.66 * Math.min(1, Math.pow(centerNorm * 1.18, 1.15));

        for (let k = 0; k < col.trailLength; k++) {
          const glyphY = col.y - k * col.cellSize;
          if (glyphY < -col.cellSize || glyphY > height + col.cellSize) continue;

          const tailFrac = k / Math.max(1, col.trailLength - 1);
          const fade = Math.pow(1 - tailFrac, 1.45);
          const alpha = col.alpha * fade * readabilityAttenuation;
          if (alpha <= 0.02) continue;

          if (k === 0) {
            // Soft phosphor green halo behind lead character
            ctx.globalAlpha = alpha * 0.42;
            ctx.fillStyle = '#22C55E';
            ctx.beginPath();
            ctx.arc(col.x, glyphY + col.cellSize * 0.46, col.cellSize * 0.56, 0, Math.PI * 2);
            ctx.fill();

            ctx.globalAlpha = Math.min(0.95, alpha * 1.15);
            ctx.fillStyle = '#DCFCE7';
          } else if (k === 1) {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#86EFAC';
          } else if (tailFrac < 0.42) {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#4ADE80';
          } else if (tailFrac < 0.72) {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#22C55E';
          } else {
            ctx.globalAlpha = alpha;
            ctx.fillStyle = '#15803D';
          }

          ctx.fillText(col.chars[k], col.x, glyphY);
        }
      }

      ctx.textAlign = 'left';

      // A. Floating twilight/aurora particles (Tier 2+)
      for (let i = 0; i < auroraOrbs.length; i++) {
        const orb = auroraOrbs[i];
        const pulse = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(timeElapsed * orb.speed + orb.phase));
        const ox = orb.xFrac * width;
        const oy = orb.yFrac * height;
        ctx.globalAlpha = pulse * 0.5;
        ctx.fillStyle = t.streamColors[orb.colorIdx];
        ctx.beginPath();
        ctx.arc(ox, oy, orb.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // B. Moving PCB / Cyber Circuit Traces with Traveling Energy Pulses (Tier 2+)
      for (let i = 0; i < circuits.length; i++) {
        const trace = circuits[i];
        trace.pulsePos = (trace.pulsePos + trace.pulseSpeed * dt) % 1;

        // Base circuit line
        ctx.globalAlpha = 1;
        ctx.strokeStyle = t.circuitColor;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(trace.points[0].x, trace.points[0].y);
        for (let p = 1; p < trace.points.length; p++) {
          ctx.lineTo(trace.points[p].x, trace.points[p].y);
        }
        ctx.stroke();

        // Junction nodes
        ctx.fillStyle = t.circuitColor;
        for (let p = 1; p < trace.points.length; p++) {
          ctx.beginPath();
          ctx.arc(trace.points[p].x, trace.points[p].y, p === trace.points.length - 1 ? 3 : 2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Traveling glowing energy pulse segment
        const tailFrac = Math.max(0, trace.pulsePos - trace.pulseLength);
        const headPt = pointAlongTrace(trace, trace.pulsePos);
        const tailPt = pointAlongTrace(trace, tailFrac);

        const grad = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.7, t.circuitPulseColor);
        grad.addColorStop(1, '#FFFFFF');

        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(tailPt.x, tailPt.y);
        let acc = 0;
        for (let s = 0; s < trace.lengths.length; s++) {
          acc += trace.lengths[s];
          const vertexFrac = acc / trace.totalLength;
          if (vertexFrac > tailFrac && vertexFrac < trace.pulsePos && s + 1 < trace.points.length) {
            ctx.lineTo(trace.points[s + 1].x, trace.points[s + 1].y);
          }
        }
        ctx.lineTo(headPt.x, headPt.y);
        ctx.stroke();

        // Crisp pulse head dot
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(headPt.x, headPt.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // C. Shooting Stars (Tier 2+)
      if (t.shootingStarMaxActive > 0 && dt > 0) {
        shootingSpawnTimer -= dt;
        if (shootingSpawnTimer <= 0) {
          if (shootingStars.length < t.shootingStarMaxActive) {
            spawnShootingStar(width, height);
          }
          shootingSpawnTimer = Math.max(0.85, 3.4 - t.tier * 0.55) + Math.random() * 1.4;
        }
      }

      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const star = shootingStars[i];
        star.life += dt;
        if (star.life >= star.maxLife) {
          shootingStars.splice(i, 1);
          continue;
        }
        star.x += star.vx * dt;
        star.y += star.vy * dt;

        const progress = star.life / star.maxLife;
        const alpha = Math.sin(progress * Math.PI);
        const speedMag = Math.hypot(star.vx, star.vy) || 1;
        const tailX = star.x - (star.vx / speedMag) * star.length;
        const tailY = star.y - (star.vy / speedMag) * star.length;

        const grad = ctx.createLinearGradient(tailX, tailY, star.x, star.y);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.65, t.shootingStarTrailColor);
        grad.addColorStop(1, t.shootingStarColor);

        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(star.x, star.y);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(star.x, star.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // D. Cascading Coding Syntax Streams
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textBaseline = 'top';

      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        col.y += col.speed * dt;
        const streamHeight = 140;
        if (col.y - streamHeight > height + 40) {
          col.y = -40 - ((i * 47) % 120);
          col.tokenIndex = (col.tokenIndex + 1) % t.codingTokens.length;
        }

        ctx.strokeStyle = t.streamColors[i % t.streamColors.length];
        ctx.globalAlpha = col.alpha * 0.2;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(col.x - 8, Math.max(0, col.y - streamHeight));
        ctx.lineTo(col.x - 8, Math.min(height, col.y + 18));
        ctx.stroke();

        for (let k = 0; k < 4; k++) {
          const lineY = col.y - k * col.stepGap;
          if (lineY < -20 || lineY > height + 20) continue;

          const centerNorm = Math.abs(col.x - width / 2) / Math.max(1, width / 2);
          const edgeBoost = 0.55 + 0.45 * Math.min(1, centerNorm * 1.25);
          const fade = (1 - k * 0.22) * col.alpha * edgeBoost;

          ctx.globalAlpha = fade;
          ctx.fillStyle = k === 0 ? '#E2E8F0' : t.streamColors[i % t.streamColors.length];
          const token = t.codingTokens[(col.tokenIndex + k) % t.codingTokens.length];
          ctx.fillText(token, col.x, lineY);
        }
      }

      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      rafId = null;
      if (document.hidden || isReducedMotionActive()) return;

      if (lastDraw === 0) lastDraw = now;
      const elapsed = (now - lastDraw) / 1000;
      if (elapsed >= 0.032) {
        const dt = Math.min(elapsed, 0.08);
        lastDraw = now;
        drawFrame(dt);
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (isReducedMotionActive()) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        drawFrame(0);
        return;
      }
      if (rafId === null && !document.hidden) {
        lastDraw = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    resize();
    drawFrame(0);
    bootTimer = window.setTimeout(startLoop, 180);

    const onVisibility = () => {
      if (!document.hidden && !isReducedMotionActive()) {
        startLoop();
      }
    };

    const classObserver = new MutationObserver(() => {
      startLoop();
    });
    classObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        resize();
        if (isReducedMotionActive()) drawFrame(0);
      });
      observer.observe(canvas);
    } else {
      window.addEventListener('resize', resize);
    }
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (bootTimer !== null) window.clearTimeout(bootTimer);
      if (rafId !== null) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      classObserver.disconnect();
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [theme.id]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
    />
  );
});
