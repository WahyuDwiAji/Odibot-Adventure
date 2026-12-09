import * as THREE from 'three';
import { SectorBiomePalette } from '../utils/sectorBiomes';

export type VisorMood =
  | 'idle'
  | 'happy'
  | 'excited'
  | 'shocked'
  | 'sleepy'
  | 'thinking'
  | 'moving'
  | 'jumping'
  | 'celebrating';

export function createSkyDomeTexture(biome: SectorBiomePalette, isNeon: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (isNeon) {
      grad.addColorStop(0.0, '#061138');
      grad.addColorStop(0.32, '#0E2468');
      grad.addColorStop(0.56, '#1D4ED8');
      grad.addColorStop(0.76, '#3B82F6');
      grad.addColorStop(0.92, '#7DD3FC');
      grad.addColorStop(1.0, '#1E3A8A');
    } else {
      grad.addColorStop(0.0, '#071B4A');
      grad.addColorStop(0.35, '#133B8A');
      grad.addColorStop(0.62, '#2563EB');
      grad.addColorStop(0.84, '#60A5FA');
      grad.addColorStop(1.0, '#1D4ED8');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle cosmic nebula wash tinted gently by sector accent
    const nebula = ctx.createRadialGradient(360, 175, 16, 360, 175, 220);
    nebula.addColorStop(0, biome.primaryGlowRgba);
    nebula.addColorStop(0.55, biome.secondaryGlowRgba);
    nebula.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, 512, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createPlanetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep sunlit ocean gradient
    const ocean = ctx.createLinearGradient(0, 0, 0, 256);
    ocean.addColorStop(0, '#38BDF8');
    ocean.addColorStop(0.5, '#0284C7');
    ocean.addColorStop(1, '#0F172A');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, 512, 256);

    // Continents / glowing turquoise landmasses
    ctx.fillStyle = '#22D3EE';
    ctx.globalAlpha = 0.45;
    const blobs = [
      [110, 96, 62, 34, 0.3],
      [165, 118, 45, 24, -0.2],
      [280, 82, 74, 38, 0.15],
      [345, 134, 54, 42, -0.4],
      [420, 92, 46, 28, 0.25],
      [60, 148, 40, 26, 0.5],
    ];
    for (const [bx, by, rx, ry, rot] of blobs) {
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft swirling atmosphere cloud bands
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = '#E0F2FE';
    for (let i = 0; i < 16; i++) {
      const cx = (i * 87 + 30) % 512;
      const cy = 26 + ((i * 43) % 204);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 38 + (i % 4) * 14, 7 + (i % 3) * 3, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createPlatformDeckTexture(
  baseHex: string,
  panelHex: string,
  rimHex: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // Subtle metallic bevel gradient
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.12)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
    g.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);

    // Center recessed panel
    ctx.fillStyle = panelHex;
    ctx.beginPath();
    ctx.roundRect(26, 26, 204, 204, 18);
    ctx.fill();

    // Glowing perimeter frame stripe (signature amber/cyan glow from reference)
    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 216, 20);
    ctx.stroke();

    // Inner tech seam detail
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(42, 42, 172, 172, 12);
    ctx.stroke();

    // Corner metallic bolts
    ctx.fillStyle = 'rgba(226, 232, 240, 0.38)';
    const corners = [
      [34, 34],
      [222, 34],
      [34, 222],
      [222, 222],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createHazardStripeTexture(active: boolean, maxAniso = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = active ? '#2A0A14' : '#1E293B';
    ctx.fillRect(0, 0, 256, 256);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(18, 18, 220, 220, 18);
    ctx.clip();

    ctx.fillStyle = active ? '#E11D48' : '#475569';
    for (let x = -256; x < 512; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x - 232, 256);
      ctx.lineTo(x - 256, 256);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = active ? '#FB7185' : '#64748B';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 216, 20);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createVisorShellTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);

    // Sleek dark slate outer bezel frame (rounded capsule pill silhouette)
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(12, 12, 488, 232, 108);
    ctx.fill();

    // Inner obsidian glass gradient
    const bg = ctx.createLinearGradient(0, 20, 0, 236);
    bg.addColorStop(0.0, '#020617');
    bg.addColorStop(0.45, '#091124');
    bg.addColorStop(1.0, '#020617');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(22, 22, 468, 212, 98);
    ctx.fill();

    // Subtle crisp inner bezel sheen line
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(22, 22, 468, 212, 98);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function drawVisorFaceCanvas(
  canvas: HTMLCanvasElement,
  mood: VisorMood,
  visorColor: string,
  isBlinking: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  // Keep all emissive eye glow cleanly inside the capsule visor silhouette
  ctx.beginPath();
  ctx.roundRect(w * 0.055, h * 0.1, w * 0.89, h * 0.8, h * 0.36);
  ctx.clip();

  // Subtle curved top visor glass sheen
  const sheen = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.38);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(w * 0.44, h * 0.21, w * 0.3, h * 0.085, -0.04, 0, Math.PI * 2);
  ctx.fill();

  const sx = w / 512;
  const sy = h / 256;
  ctx.scale(sx, sy);

  const lx = 178;
  const rx = 334;
  const cy = 132;

  const strokeNeon = (drawPaths: () => void, width: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = visorColor;
    ctx.shadowBlur = 22;
    ctx.strokeStyle = visorColor;
    ctx.lineWidth = width;
    drawPaths();
    ctx.stroke();

    // Bright luminous inner core so arcs read vividly even at a distance
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(4, width * 0.32);
    drawPaths();
    ctx.stroke();
    ctx.restore();
  };

  const fillNeon = (drawPaths: () => void) => {
    ctx.save();
    ctx.shadowColor = visorColor;
    ctx.shadowBlur = 22;
    ctx.fillStyle = visorColor;
    drawPaths();
    ctx.fill();
    ctx.restore();
  };

  if (isBlinking || mood === 'sleepy') {
    // Calm downward crescent sleep / blink eyes (u u)
    strokeNeon(() => {
      ctx.beginPath();
      ctx.arc(lx, cy + 4, 34, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.moveTo(rx + 34 * Math.cos(0.14 * Math.PI), cy + 4 + 34 * Math.sin(0.14 * Math.PI));
      ctx.arc(rx, cy + 4, 34, 0.14 * Math.PI, 0.86 * Math.PI);
    }, 15);
  } else if (mood === 'happy' || mood === 'celebrating') {
    // Rosy digital blush under eyes
    ctx.fillStyle =
      mood === 'celebrating' ? 'rgba(244, 114, 182, 0.42)' : 'rgba(244, 114, 182, 0.25)';
    ctx.beginPath();
    ctx.ellipse(lx - 26, cy + 36, 20, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 26, cy + 36, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute upturned happy crescent eyes (^ ^)
    strokeNeon(() => {
      ctx.beginPath();
      ctx.arc(lx, cy + 20, 38, Math.PI * 1.14, Math.PI * 1.86);
      ctx.moveTo(rx + 38 * Math.cos(Math.PI * 1.14), cy + 20 + 38 * Math.sin(Math.PI * 1.14));
      ctx.arc(rx, cy + 20, 38, Math.PI * 1.14, Math.PI * 1.86);
    }, 18);

    if (mood === 'celebrating') {
      strokeNeon(() => {
        ctx.beginPath();
        ctx.arc(256, cy + 32, 16, 0.15 * Math.PI, 0.85 * Math.PI);
      }, 9);
    }
  } else if (mood === 'excited') {
    // Expressive glowing chevron eyes (> <)
    strokeNeon(() => {
      ctx.beginPath();
      ctx.moveTo(lx - 28, cy - 26);
      ctx.lineTo(lx + 24, cy);
      ctx.lineTo(lx - 28, cy + 26);

      ctx.moveTo(rx + 28, cy - 26);
      ctx.lineTo(rx - 24, cy);
      ctx.lineTo(rx + 28, cy + 26);
    }, 17);
  } else if (mood === 'shocked') {
    // Wide glowing oval eyes + tiny surprised open mouth
    fillNeon(() => {
      ctx.beginPath();
      ctx.ellipse(lx, cy - 6, 30, 38, 0, 0, Math.PI * 2);
      ctx.ellipse(rx, cy - 6, 30, 38, 0, 0, Math.PI * 2);
    });
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(lx - 10, cy - 20, 8, 0, Math.PI * 2);
    ctx.arc(rx - 10, cy - 20, 8, 0, Math.PI * 2);
    ctx.fill();

    strokeNeon(() => {
      ctx.beginPath();
      ctx.ellipse(256, cy + 44, 14, 16, 0, 0, Math.PI * 2);
    }, 9);
  } else if (mood === 'thinking') {
    // Expressive curious eyes looking slightly up-left + playful raised brow + thinking wave mouth
    fillNeon(() => {
      ctx.beginPath();
      ctx.ellipse(lx, cy - 12, 24, 30, 0, 0, Math.PI * 2);
      ctx.ellipse(rx, cy - 10, 24, 24, 0, 0, Math.PI * 2);
    });
    // Looking up-left specular pupils
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(lx - 8, cy - 22, 7.5, 0, Math.PI * 2);
    ctx.arc(rx - 8, cy - 20, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Raised curious brow over right eye & tilted brow over left eye
    strokeNeon(() => {
      ctx.beginPath();
      ctx.arc(rx, cy - 34, 26, Math.PI * 1.15, Math.PI * 1.85);
      ctx.moveTo(lx - 22, cy - 46);
      ctx.lineTo(lx + 18, cy - 52);
    }, 8);

    // Cute thoughtful wavy mouth
    strokeNeon(() => {
      ctx.beginPath();
      ctx.moveTo(234, cy + 38);
      ctx.quadraticCurveTo(246, cy + 32, 256, cy + 38);
      ctx.quadraticCurveTo(266, cy + 44, 278, cy + 36);
    }, 8);
  } else {
    // Sleek glowing rounded pill eyes (normal / moving / jumping)
    fillNeon(() => {
      ctx.beginPath();
      ctx.roundRect(lx - 26, cy - 34, 52, 66, 26);
      ctx.roundRect(rx - 26, cy - 34, 52, 66, 26);
    });

    // Crisp specular eye catchlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.beginPath();
    ctx.arc(lx - 9, cy - 15, 8.5, 0, Math.PI * 2);
    ctx.arc(rx - 9, cy - 15, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.arc(lx + 9, cy + 14, 4.5, 0, Math.PI * 2);
    ctx.arc(rx + 9, cy + 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Translucent futuristic AR hologram ribbon texture (white-tinted alpha mask).
 * Edges feature soft side rails while inner core softly pulses with chevrons.
 */
export function createHoloRibbonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  // Horizontal alpha profile: crisp translucent glass fill + luminous side rails
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.1, 'rgba(255,255,255,0.95)');
  hGrad.addColorStop(0.2, 'rgba(255,255,255,0.42)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,0.52)');
  hGrad.addColorStop(0.8, 'rgba(255,255,255,0.42)');
  hGrad.addColorStop(0.9, 'rgba(255,255,255,0.95)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 128);

  // Sleek animated scanline chevrons along V so hologram motion reads unmistakably
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [32, 96]) {
    ctx.beginPath();
    ctx.moveTo(30, cy - 16);
    ctx.lineTo(64, cy + 12);
    ctx.lineTo(98, cy - 16);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp futuristic directional hologram chevron texture pointing along +Z (bottom of canvas).
 */
export function createHoloChevronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(255,255,255,1)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Double nested chevron pointing toward +Y in canvas (corresponds to +Z in rotated floor plane)
  ctx.beginPath();
  ctx.moveTo(26, 32);
  ctx.lineTo(64, 70);
  ctx.lineTo(102, 32);
  ctx.stroke();

  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(34, 66);
  ctx.lineTo(64, 98);
  ctx.lineTo(94, 66);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

