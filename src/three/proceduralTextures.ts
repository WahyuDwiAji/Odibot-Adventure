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

  // Obsidian visor base
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.55, '#0F172A');
  bg.addColorStop(1, '#020617');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(4, 4, w - 8, h - 8, 38);
  ctx.fill();

  // Subtle top glossy highlight inside visor
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.ellipse(w * 0.42, h * 0.2, w * 0.28, h * 0.08, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = visorColor;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = visorColor;
  ctx.fillStyle = visorColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const lx = w * 0.34;
  const rx = w * 0.66;
  const cy = h * 0.52;

  if (isBlinking || mood === 'sleepy') {
    ctx.lineWidth = 10;
    // Calm downward sleep/blink curves
    ctx.beginPath();
    ctx.arc(lx, cy + 4, 22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, cy + 4, 22, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (mood === 'happy' || mood === 'celebrating') {
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(lx, cy + 12, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, cy + 12, 24, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (mood === 'excited') {
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(lx - 18, cy - 16);
    ctx.lineTo(lx + 16, cy);
    ctx.lineTo(lx - 18, cy + 16);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(rx + 18, cy - 16);
    ctx.lineTo(rx - 16, cy);
    ctx.lineTo(rx + 18, cy + 16);
    ctx.stroke();
  } else if (mood === 'shocked') {
    ctx.beginPath();
    ctx.ellipse(lx, cy - 2, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rx, cy - 2, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(w * 0.5, cy + 22, 10, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (mood === 'thinking') {
    // Asymmetric curious eyes + mini mouth
    ctx.beginPath();
    ctx.roundRect(lx - 14, cy - 16, 28, 32, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(rx - 14, cy - 6, 28, 16, 8);
    ctx.fill();
    // Bright white pupil glints
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(lx - 4, cy - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sleek glowing rounded pill eyes (default / moving / jumping)
    ctx.beginPath();
    ctx.roundRect(lx - 16, cy - 19, 32, 38, 16);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(rx - 16, cy - 19, 32, 38, 16);
    ctx.fill();

    // Specular eye catchlights
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.arc(lx - 5, cy - 8, 5, 0, Math.PI * 2);
    ctx.arc(rx - 5, cy - 8, 5, 0, Math.PI * 2);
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

  // Horizontal alpha profile: thin glowing side rails + soft translucent center
  const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.12, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.22, 'rgba(255,255,255,0.22)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  hGrad.addColorStop(0.78, 'rgba(255,255,255,0.22)');
  hGrad.addColorStop(0.88, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 128, 128);

  // Subtle holographic scanline chevrons scrolling along V
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const cy of [32, 96]) {
    ctx.beginPath();
    ctx.moveTo(32, cy - 16);
    ctx.lineTo(64, cy + 12);
    ctx.lineTo(96, cy - 16);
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
  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Double nested chevron pointing toward +Y in canvas (corresponds to +Z in rotated floor plane)
  ctx.beginPath();
  ctx.moveTo(28, 36);
  ctx.lineTo(64, 72);
  ctx.lineTo(100, 36);
  ctx.stroke();

  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(36, 68);
  ctx.lineTo(64, 96);
  ctx.lineTo(92, 68);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

