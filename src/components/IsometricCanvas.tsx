import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CommandType, Direction, EquippedShopItems, LevelDefinition, RobotSkinId, TileData } from '../types/game';
import { GhostPathPoint } from '../utils/simulation';
import { ROBOT_SKINS } from '../data/skins';
import { OdibotMascot } from './OdibotMascot';
import { sounds } from '../utils/audio';
import { UiLanguage, UiThemeMode } from '../utils/settings';
import { getBiomeLabel, getSectorBiome } from '../utils/sectorBiomes';
import { getUiText } from '../utils/i18n';
import { CommandBlockIcon, OdibotModeIcon } from './OdibotIcons';
import { ThreeArenaCanvas, ThreeArenaHandle } from './ThreeArenaCanvas';
import {
  Box,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Gamepad2,
  Layers,
  Volume2,
  LocateFixed,
  Minimize2,
  Route,
  Map as MapIcon,
} from 'lucide-react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  drag?: number;
  shape?: 'star' | 'circle' | 'spark';
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
}

interface FireworkRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
}

interface RobotVisualState {
  gridX: number;
  gridY: number;
  gridH: number;
  dir: Direction;
  animProgress: number; // 0 to 1
  isMoving: boolean;
  isJumping: boolean;
  isTurning: boolean;
  fromX: number;
  fromY: number;
  fromH: number;
  fromAngle: number;
  targetAngle: number;
  currentAngle: number;
  jumpArc: number;
  squashX: number;
  squashY: number;
  leanAngle: number;
  stridePhase: number;
  landingBounce: number;
  actionPulse: number;
  commandPulse: number;
  commandLabel: string;
  lastActionType: string;
  pendingBurst: 'MOVE' | 'JUMP' | 'LAND' | 'COLLECT' | 'SWITCH' | 'COMMAND' | 'PORTAL' | 'CHARGER' | 'CRATE' | null;
  trailCooldown: number;
  blinkTimer: number;
  isBlinking: boolean;
}

interface IsometricCanvasProps {
  level: LevelDefinition;
  tiles: TileData[][];
  robotState: { x: number; y: number; height: number; dir: Direction };
  isSimulating: boolean;
  activeAction?: string;
  executionStepCount?: number;
  onTileClick?: (x: number, y: number) => void;
  isVictory?: boolean;
  celebratingVictory?: boolean;
  onManualAction?: (action: CommandType) => void;
  skinId?: RobotSkinId;
  equippedItems?: EquippedShopItems;
  autoRunCountdown?: number | null;
  autoRunEnabled?: boolean;
  isPaused?: boolean;
  colorblindMode?: boolean;
  uiTheme?: UiThemeMode;
  ghostPath?: {
    points: GhostPathPoint[];
    success: boolean;
    failureCoord?: { x: number; y: number };
  } | null;
  errorTile?: { x: number; y: number } | null;
  simulationSpeed?: number;
  surpriseEventTick?: { id: string; x: number; y: number; tick: number } | null;
  batteryLevel?: number | null;
  uiLanguage?: UiLanguage;
}

const DIR_ANGLES: Record<Direction, number> = {
  EAST: 0,
  SOUTH: Math.PI / 2,
  WEST: Math.PI,
  NORTH: (Math.PI * 3) / 2,
};

const THINKING_ACTIONS = new Set([
  'REPEAT',
  'WHILE_VAR',
  'IF_VAR',
  'IF_COLOR',
  'IF_OBSTACLE',
  'READ_LIST',
]);

// Cross-browser safe rounded rectangle drawing
function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
}

export const IsometricCanvas: React.FC<IsometricCanvasProps> = React.memo(({
  level,
  tiles,
  robotState,
  isSimulating,
  activeAction,
  executionStepCount = 0,
  onTileClick,
  isVictory = false,
  celebratingVictory = false,
  onManualAction,
  skinId = 'CYAN',
  equippedItems,
  autoRunCountdown = null,
  autoRunEnabled = false,
  isPaused = false,
  colorblindMode = false,
  uiTheme = 'neon',
  ghostPath = null,
  errorTile = null,
  simulationSpeed = 1,
  surpriseEventTick = null,
  batteryLevel = null,
  uiLanguage = 'id',
}) => {
  const victoryActive = Boolean(isVictory || celebratingVictory);
  const isThinking = Boolean(
    isSimulating && !victoryActive && activeAction && THINKING_ACTIONS.has(activeAction)
  );
  const activeSkin = ROBOT_SKINS.find((s) => s.id === skinId) || ROBOT_SKINS[0];
  const currentBiome = getSectorBiome(level.zoneId);
  const uiText = getUiText(uiLanguage);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const threeArenaRef = useRef<ThreeArenaHandle | null>(null);

  // Camera & view mode (defaults to interactive Three.js 3D diorama with ISO / TOP_DOWN fallbacks)
  const [webglSupported, setWebglSupported] = useState(true);
  const [perspectiveMode, setPerspectiveMode] = useState<'3D' | 'ISO' | 'TOP_DOWN'>('3D');
  const [zoom, setZoom] = useState(1);
  const panRef = useRef({ x: 0, y: 0 });
  const [rotationAngle, setRotationAngle] = useState(0); // 0, 90, 180, 270
  const [followRobot, setFollowRobot] = useState(false);
  const followRobotRef = useRef(false);
  followRobotRef.current = followRobot;
  const [showDPad, setShowDPad] = useState(false);
  const [showGhostPath, setShowGhostPath] = useState(true);
  const [showMinimap, setShowMinimap] = useState(
    () => level.gridWidth >= 7 || level.gridHeight >= 6
  );
  const [isGreetingVoice, setIsGreetingVoice] = useState(false);
  const greetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevSurpriseTickRef = useRef<number>(0);

  useEffect(() => {
    panRef.current = { x: 0, y: 0 };
    setZoom(1);
    setFollowRobot(false);
    setShowMinimap(level.gridWidth >= 7 || level.gridHeight >= 6);
  }, [level.id, level.gridWidth, level.gridHeight]);

  useEffect(() => {
    return () => {
      if (greetTimerRef.current) clearTimeout(greetTimerRef.current);
    };
  }, []);

  const triggerOdibotVoiceGreet = useCallback(() => {
    sounds.playRobotGreet();
    setIsGreetingVoice(true);
    if (greetTimerRef.current) clearTimeout(greetTimerRef.current);
    greetTimerRef.current = setTimeout(() => {
      setIsGreetingVoice(false);
      greetTimerRef.current = null;
    }, 900);
  }, []);

  // Drag pan & hover tile inspection (ref-backed for 60fps zero-rerender responsiveness)
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const pointerHoverRef = useRef<{ x: number; y: number } | null>(null);

  // Footprint visited tiles
  const visitedTilesRef = useRef<{ x: number; y: number }[]>([]);

  // Visual simulation state
  const visualRobotRef = useRef<RobotVisualState>({
    gridX: robotState.x,
    gridY: robotState.y,
    gridH: robotState.height,
    dir: robotState.dir,
    animProgress: 1,
    isMoving: false,
    isJumping: false,
    isTurning: false,
    fromX: robotState.x,
    fromY: robotState.y,
    fromH: robotState.height,
    fromAngle: DIR_ANGLES[robotState.dir],
    targetAngle: DIR_ANGLES[robotState.dir],
    currentAngle: DIR_ANGLES[robotState.dir],
    jumpArc: 0,
    squashX: 1,
    squashY: 1,
    leanAngle: 0,
    stridePhase: 0,
    landingBounce: 0,
    actionPulse: 0,
    commandPulse: 0,
    commandLabel: '',
    lastActionType: '',
    pendingBurst: null,
    trailCooldown: 0,
    blinkTimer: 2,
    isBlinking: false,
  });

  const particlesRef = useRef<Particle[]>([]);
  const fireworkRocketsRef = useRef<FireworkRocket[]>([]);
  const fireworkRingsRef = useRef<FireworkRing[]>([]);
  const fireworkTimerRef = useRef<number>(0);
  const victoryElapsedRef = useRef<number>(0);
  const animTimeRef = useRef<number>(0);
  const prevRobotStateRef = useRef(robotState);
  const prevTilesRef = useRef(tiles);
  const prevStepCountRef = useRef(executionStepCount);

  // Track footprints
  useEffect(() => {
    if (activeAction === 'RESET') {
      visitedTilesRef.current = [{ x: robotState.x, y: robotState.y }];
    } else {
      const already = visitedTilesRef.current.some(
        (t) => t.x === robotState.x && t.y === robotState.y
      );
      if (!already) {
        visitedTilesRef.current.push({ x: robotState.x, y: robotState.y });
      }
    }
  }, [robotState, activeAction]);

  // Spawn particles (in screen space)
  const spawnParticles = useCallback((
    screenX: number,
    screenY: number,
    count: number,
    colors: string[],
    shape: 'star' | 'circle' | 'spark' = 'circle'
  ) => {
    for (let i = 0; i < count; i++) {
      if (particlesRef.current.length >= 280) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = shape === 'spark' ? 2.2 + Math.random() * 4.5 : 1.4 + Math.random() * 3.8;
      particlesRef.current.push({
        x: screenX,
        y: screenY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (shape === 'spark' ? 0.6 : 1.4),
        color: colors[Math.floor(Math.random() * colors.length)],
        size: shape === 'star' ? 4 + Math.random() * 3.5 : shape === 'spark' ? 2 + Math.random() * 2 : 2.5 + Math.random() * 2.5,
        alpha: 1,
        life: 0,
        maxLife: shape === 'spark' ? 36 + Math.random() * 24 : 32 + Math.random() * 24,
        gravity: shape === 'spark' ? 0.065 : 0.08,
        drag: shape === 'spark' ? 0.975 : 0.985,
        shape,
      });
    }
  }, []);

  const spawnFireworkBurst = useCallback((cx: number, cy: number, primary: string, secondary: string) => {
    const palette = [primary, secondary, '#FFFFFF', '#FDE68A'];
    fireworkRingsRef.current.push({
      x: cx,
      y: cy,
      radius: 4,
      maxRadius: 42 + Math.random() * 26,
      color: primary,
      alpha: 0.9,
    });

    const rays = 24;
    for (let i = 0; i < rays; i++) {
      if (particlesRef.current.length >= 280) break;
      const angle = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const speed = 2.6 + Math.random() * 2.8;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 3 === 0 ? secondary : primary,
        size: 2.5 + Math.random() * 2,
        alpha: 1,
        life: 0,
        maxLife: 38 + Math.random() * 20,
        gravity: 0.06,
        drag: 0.97,
        shape: 'spark',
      });
    }
    spawnParticles(cx, cy, 10, palette, 'star');
  }, [spawnParticles]);

  // Watch for state changes and trigger smooth animation
  useEffect(() => {
    const prev = prevRobotStateRef.current;
    const curr = robotState;
    prevRobotStateRef.current = curr;

    const r = visualRobotRef.current;

    // If reset action or level load: snap robot instantly
    if (activeAction === 'RESET') {
      r.fromX = curr.x;
      r.gridX = curr.x;
      r.fromY = curr.y;
      r.gridY = curr.y;
      r.fromH = curr.height;
      r.gridH = curr.height;
      r.dir = curr.dir;
      r.currentAngle = DIR_ANGLES[curr.dir];
      r.targetAngle = DIR_ANGLES[curr.dir];
      r.animProgress = 1;
      r.isMoving = false;
      r.isTurning = false;
      r.isJumping = false;
      r.jumpArc = 0;
      r.squashX = 1;
      r.squashY = 1;
      r.leanAngle = 0;
      r.landingBounce = 0;
      r.actionPulse = 0;
      r.pendingBurst = null;
      prevTilesRef.current = tiles;
      return;
    }

    // Detect turn
    if (prev.dir !== curr.dir || r.dir !== curr.dir) {
      r.dir = curr.dir;
      r.isTurning = true;
      r.fromAngle = r.currentAngle;

      let diff = DIR_ANGLES[curr.dir] - (r.currentAngle % (Math.PI * 2));
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;

      r.targetAngle = r.currentAngle + diff;
      r.animProgress = 0;
    }

    // Detect movement or jump
    if (
      prev.x !== curr.x ||
      prev.y !== curr.y ||
      prev.height !== curr.height ||
      r.gridX !== curr.x ||
      r.gridY !== curr.y ||
      r.gridH !== curr.height
    ) {
      r.fromX = r.gridX;
      r.fromY = r.gridY;
      r.fromH = r.gridH;
      r.gridX = curr.x;
      r.gridY = curr.y;
      r.gridH = curr.height;

      const movedDist = Math.abs(prev.x - curr.x) + Math.abs(prev.y - curr.y);
      r.isMoving = true;
      r.isJumping = activeAction === 'JUMP';
      r.animProgress = 0;
      r.trailCooldown = 0;
      if (movedDist > 1) {
        r.pendingBurst = 'PORTAL';
        r.actionPulse = 1;
      } else {
        r.pendingBurst = r.isJumping ? 'JUMP' : 'MOVE';
      }
    }
  }, [robotState, activeAction, tiles]);

  // Trigger expressive collect / switch / charger / crate particle animations whenever tiles change
  useEffect(() => {
    const oldTiles = prevTilesRef.current;
    if (oldTiles === tiles) return;
    prevTilesRef.current = tiles;
    const r = visualRobotRef.current;

    let chargerJustUsed = false;
    let crateMoved = false;
    for (let y = 0; y < tiles.length; y++) {
      for (let x = 0; x < (tiles[y]?.length || 0); x++) {
        const oldT = oldTiles[y]?.[x];
        const newT = tiles[y]?.[x];
        if (!oldT || !newT) continue;
        if (newT.type === 'CHARGER' && !oldT.isChargerUsed && newT.isChargerUsed) {
          chargerJustUsed = true;
        }
        if (Boolean(oldT.hasCrate) !== Boolean(newT.hasCrate)) {
          crateMoved = true;
        }
      }
    }

    if (chargerJustUsed) {
      r.actionPulse = 1;
      r.lastActionType = 'CHARGER';
      r.pendingBurst = 'CHARGER';
    } else if (activeAction === 'COLLECT') {
      r.actionPulse = 1;
      r.lastActionType = 'COLLECT';
      r.pendingBurst = 'COLLECT';
    } else if (activeAction === 'TOGGLE_SWITCH') {
      r.actionPulse = 1;
      r.lastActionType = 'TOGGLE_SWITCH';
      r.pendingBurst = 'SWITCH';
    } else if (crateMoved) {
      r.lastActionType = 'CRATE';
      r.pendingBurst = 'CRATE';
    }
  }, [tiles, activeAction]);

  // Trigger command-processing pulse on EVERY executed code step (including REPEAT, IF, SET_VAR, F1/F2, MOVE)
  useEffect(() => {
    if (executionStepCount === prevStepCountRef.current) return;
    prevStepCountRef.current = executionStepCount;
    if (!isSimulating || executionStepCount <= 0) return;

    const r = visualRobotRef.current;
    r.commandPulse = 1;

    if (activeAction === 'CALL_F1') r.commandLabel = 'F1';
    else if (activeAction === 'CALL_F2') r.commandLabel = 'F2';
    else if (activeAction === 'REPEAT' || activeAction === 'WHILE_VAR') r.commandLabel = '↻';
    else if (activeAction === 'IF_VAR' || activeAction === 'IF_COLOR' || activeAction === 'IF_OBSTACLE') r.commandLabel = 'IF';
    else if (activeAction === 'SET_VAR' || activeAction === 'CHANGE_VAR') r.commandLabel = 'X=';
    else if (activeAction === 'READ_LIST') r.commandLabel = '[ ]';
    else r.commandLabel = '▶';

    if (
      activeAction === 'SET_VAR' ||
      activeAction === 'CHANGE_VAR' ||
      activeAction === 'CALL_F1' ||
      activeAction === 'CALL_F2' ||
      THINKING_ACTIONS.has(activeAction || '')
    ) {
      r.actionPulse = Math.max(r.actionPulse, 0.72);
      r.lastActionType = activeAction || 'COMMAND';
      if (!r.pendingBurst) {
        r.pendingBurst = 'COMMAND';
      }
    }
  }, [executionStepCount, isSimulating, activeAction]);

  // Victory celebration fireworks & jump trigger
  useEffect(() => {
    if (victoryActive) {
      victoryElapsedRef.current = 0;
      fireworkTimerRef.current = 0.25;
      const { width, height } = canvasSizeRef.current;
      const w = width || (canvasRef.current ? canvasRef.current.width / (window.devicePixelRatio || 1) : 480);
      const h = height || (canvasRef.current ? canvasRef.current.height / (window.devicePixelRatio || 1) : 360);
      if (w > 0 && h > 0) {
        spawnFireworkBurst(w * 0.28, h * 0.30, '#F59E0B', '#FDE68A');
        spawnFireworkBurst(w * 0.72, h * 0.26, '#06B6D4', '#A5F3FC');
        spawnFireworkBurst(w * 0.50, h * 0.22, '#EC4899', '#C084FC');
      }
    } else {
      victoryElapsedRef.current = 0;
      fireworkRocketsRef.current = [];
      fireworkRingsRef.current = [];
    }
  }, [victoryActive, spawnFireworkBurst]);

  // Surprise celebration particle burst trigger
  useEffect(() => {
    if (!surpriseEventTick || surpriseEventTick.tick === prevSurpriseTickRef.current) return;
    prevSurpriseTickRef.current = surpriseEventTick.tick;
    const { width, height } = canvasSizeRef.current;
    const w = width || 420;
    const h = height || 320;
    spawnFireworkBurst(w * 0.5, h * 0.42, '#EC4899', '#FDE047');
    spawnParticles(w * 0.5, h * 0.48, 22, ['#F472B6', '#FDE047', '#22D3EE', '#FFFFFF'], 'star');
  }, [surpriseEventTick, spawnFireworkBurst, spawnParticles]);

  const canvasSizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const renderStateRef = useRef({
    level,
    tiles,
    robotState,
    isSimulating,
    isThinking,
    activeAction,
    victoryActive,
    zoom,
    rotationAngle,
    perspectiveMode,
    activeSkin,
    equippedItems,
    colorblindMode,
    uiTheme,
    uiLanguage,
    ghostPath,
    showGhostPath,
    errorTile,
    simulationSpeed,
    batteryLevel,
  });
  renderStateRef.current = {
    level,
    tiles,
    robotState,
    isSimulating,
    isThinking,
    activeAction,
    victoryActive,
    zoom,
    rotationAngle,
    perspectiveMode,
    activeSkin,
    equippedItems,
    colorblindMode,
    uiTheme,
    uiLanguage,
    ghostPath,
    showGhostPath,
    errorTile,
    simulationSpeed,
    batteryLevel,
  };

  // Measure canvas container ONLY on actual resize (zero layout thrashing inside rAF!)
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const updateSize = (w?: number, h?: number) => {
      const width = w ?? container.clientWidth;
      const height = h ?? container.clientHeight;
      if (width <= 0 || height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const displayWidth = Math.floor(width * dpr);
      const displayHeight = Math.floor(height * dpr);

      if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
        canvas.width = displayWidth;
        canvas.height = displayHeight;
      }
      canvasSizeRef.current = { width, height, dpr };
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          updateSize(width, height);
        }
      });
      observer.observe(container);
      return () => observer.disconnect();
    }

    const onResize = () => updateSize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const perspectiveModeRef = useRef(perspectiveMode);
  perspectiveModeRef.current = perspectiveMode;
  const resumeCanvasLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!isPaused && perspectiveMode !== '3D') {
      resumeCanvasLoopRef.current?.();
    }
  }, [isPaused, perspectiveMode]);

  // Main 60 FPS Game Render Loop (single mount lifecycle — pauses cleanly when 3D active, modal open, or tab hidden)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let animationFrameId: number | null = null;
    let lastTime = performance.now();

    const is2DPaused = () =>
      isPausedRef.current || perspectiveModeRef.current === '3D' || document.hidden;

    const render = (now: number) => {
      animationFrameId = null;
      if (is2DPaused()) {
        return;
      }

      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05); // Clamp dt for 60fps simulation
      animTimeRef.current += dt;

      const { width, height, dpr } = canvasSizeRef.current;
      if (width <= 0 || height <= 0 || canvas.width <= 0 || canvas.height <= 0) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      const {
        level: curLevel,
        tiles: curTiles,
        robotState: curRobotState,
        isSimulating: curSimulating,
        isThinking: curThinking,
        activeAction: curActiveAction,
        victoryActive: curVictory,
        zoom: curZoom,
        rotationAngle: curRotAngle,
        perspectiveMode: curPerspective,
        activeSkin: curSkin,
        equippedItems: curEquipped,
        colorblindMode: curColorblind,
        uiTheme: curUiTheme,
        uiLanguage: curUiLanguage,
        ghostPath: curGhostPath,
        showGhostPath: curShowGhostPath,
        errorTile: curErrorTile,
        simulationSpeed: curSimSpeed,
        batteryLevel: curBatteryLevel,
      } = renderStateRef.current;
      const curPan = panRef.current;
      const isNeonScene = curUiTheme === 'neon';
      const curBiome = getSectorBiome(curLevel.zoneId);

      if (curVictory) {
        victoryElapsedRef.current += dt;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Draw Vibrant 3D Diorama Sky, Sunlit Clouds, Distant Hills & Biome Glow
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (isNeonScene) {
        skyGrad.addColorStop(0, '#091540');
        skyGrad.addColorStop(0.48, curBiome.bgNeon);
        skyGrad.addColorStop(1, '#12306E');
      } else {
        skyGrad.addColorStop(0, '#0284C7');
        skyGrad.addColorStop(0.5, '#1D4ED8');
        skyGrad.addColorStop(1, curBiome.bgClassic);
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      const biomeGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.48,
        Math.max(width, height) * 0.74
      );
      biomeGlow.addColorStop(0, curBiome.primaryGlowRgba);
      biomeGlow.addColorStop(0.55, curBiome.secondaryGlowRgba);
      biomeGlow.addColorStop(1, 'rgba(3, 6, 18, 0)');
      ctx.fillStyle = biomeGlow;
      ctx.fillRect(0, 0, width, height);

      // Layered stylized rolling Mario-style distant hills along lower sky horizon
      const hillBaseY = height * 0.84;
      ctx.save();
      ctx.globalAlpha = isNeonScene ? 0.18 : 0.28;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, hillBaseY - 12);
      ctx.quadraticCurveTo(width * 0.22, hillBaseY - 56, width * 0.48, hillBaseY - 16);
      ctx.quadraticCurveTo(width * 0.76, hillBaseY + 14, width, hillBaseY - 34);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = curBiome.pathTopClassic;
      ctx.fill();

      ctx.globalAlpha = isNeonScene ? 0.24 : 0.34;
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, hillBaseY + 14);
      ctx.quadraticCurveTo(width * 0.3, hillBaseY - 18, width * 0.62, hillBaseY + 10);
      ctx.quadraticCurveTo(width * 0.85, hillBaseY + 26, width, hillBaseY - 4);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = isNeonScene ? curBiome.wallRightNeon : curBiome.elevatedTopClassic;
      ctx.fill();
      ctx.restore();

      // Soft stylized 3D sunlit drifting clouds in the upper diorama sky
      const cloudCount = 4;
      for (let c = 0; c < cloudCount; c++) {
        const speed = 5 + c * 1.8;
        const cx = ((c * (width / 3.2) + animTimeRef.current * speed) % (width + 160)) - 80;
        const cy = 28 + (c % 2) * 24 + Math.sin(animTimeRef.current * 0.7 + c * 1.9) * 3;
        const cScale = 0.78 + (c % 3) * 0.16;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(cScale, cScale);
        ctx.fillStyle = isNeonScene ? 'rgba(186, 230, 253, 0.16)' : 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.arc(-16, 4, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -1, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(16, 4, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        drawRoundRect(ctx, -22, 2, 44, 13, 6.5);
        ctx.fill();
        ctx.fillStyle = isNeonScene ? 'rgba(224, 242, 254, 0.2)' : 'rgba(255, 255, 255, 0.38)';
        ctx.beginPath();
        ctx.arc(-2, -3, 9, Math.PI * 1.08, Math.PI * 1.92);
        ctx.fill();
        ctx.restore();
      }

      // Ambient biome sparkles & twinkling arcade starlight
      for (let i = 0; i < 36; i++) {
        const speedFactor = 3 + (i % 4) * 1.4;
        const sx = (i * 123.45 + animTimeRef.current * speedFactor) % width;
        const sy = (i * 267.89 + Math.sin(animTimeRef.current * 0.8 + i) * 6 + height) % height;
        const twinkle = 0.55 + 0.45 * Math.sin(animTimeRef.current * 2.8 + i);
        const size = i % 3 === 0 ? 2.1 : 1.3;
        ctx.save();
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = isNeonScene
          ? curBiome.particleColors[i % curBiome.particleColors.length]
          : 'rgba(255, 255, 255, 0.62)';
        ctx.fillRect(sx, sy, size, size);
        ctx.restore();
      }

      // Dynamic auto-fit zoom based on level grid dimensions (responsive for mobile & desktop, including 12x8 wide maps)
      const gridSpanX =
        curPerspective === 'TOP_DOWN'
          ? curLevel.gridWidth * 58
          : (curLevel.gridWidth + curLevel.gridHeight) * 34;
      const gridSpanY =
        curPerspective === 'TOP_DOWN'
          ? curLevel.gridHeight * 58
          : (curLevel.gridWidth + curLevel.gridHeight) * 17 + 96;
      const pad = width < 480 ? 24 : 44;
      const autoFit = Math.min(1.0, (width - pad) / gridSpanX, (height - pad) / gridSpanY);
      const effectiveZoom = curZoom * Math.max(0.24, autoFit);

      // Camera view center (centered with slight upward bias so lower destination tiles are never hidden)
      let centerX = width / 2 + curPan.x;
      let centerY = height / 2 + curPan.y - (curPerspective === 'ISO' ? 18 : 0);

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.scale(effectiveZoom, effectiveZoom);

      // Geometry constants
      const tileW = 68;
      const tileH = 34;
      const heightScale = 26;
      const topDownTileSize = 58;

      const rad = (curRotAngle * Math.PI) / 180;
      const rotCos = Math.round(Math.cos(rad));
      const rotSin = Math.round(Math.sin(rad));
      const midX = (curLevel.gridWidth - 1) / 2;
      const midY = (curLevel.gridHeight - 1) / 2;

      // Projection mapping: ISO vs TOP_DOWN
      const toScreen = (gx: number, gy: number, gh: number) => {
        if (curPerspective === 'TOP_DOWN') {
          const screenX = (gx - midX) * topDownTileSize;
          const screenY = (gy - midY) * topDownTileSize;
          return { x: screenX, y: screenY, depth: gy * 10 + gx + gh * 0.1 };
        }

        const ox = gx - midX;
        const oy = gy - midY;
        const rx = ox * rotCos - oy * rotSin + midX;
        const ry = ox * rotSin + oy * rotCos + midY;

        const screenX = (rx - ry) * (tileW / 2);
        const screenY = (rx + ry) * (tileH / 2) - gh * heightScale;
        return { x: screenX, y: screenY, depth: rx + ry + gh * 0.1 };
      };

      // 2. Collect render items for depth sorting
      interface RenderItem {
        type: 'tile' | 'crate' | 'crystal' | 'robot';
        gx: number;
        gy: number;
        gh: number;
        depth: number;
        data?: TileData;
      }

      const items: RenderItem[] = [];

      // Add tiles
      for (let y = 0; y < curLevel.gridHeight; y++) {
        for (let x = 0; x < curLevel.gridWidth; x++) {
          const t = curTiles[y]?.[x];
          if (!t || t.type === 'EMPTY') continue;
          const screen = toScreen(x, y, t.height);
          items.push({
            type: 'tile',
            gx: x,
            gy: y,
            gh: t.height,
            depth: screen.depth,
            data: t,
          });

          // Add pushable crate
          if (t.hasCrate) {
            items.push({
              type: 'crate',
              gx: x,
              gy: y,
              gh: t.height,
              depth: screen.depth + 0.04,
            });
          }

          // Add crystal
          if (t.hasCrystal) {
            items.push({
              type: 'crystal',
              gx: x,
              gy: y,
              gh: t.height,
              depth: screen.depth + 0.05,
            });
          }
        }
      }

      // Update robot visual state lerp & expressive motion kinematics
      const r = visualRobotRef.current;
      if (r.landingBounce > 0) {
        r.landingBounce = Math.max(0, r.landingBounce - dt * 4.5);
      }
      if (r.actionPulse > 0) {
        r.actionPulse = Math.max(0, r.actionPulse - dt * 2.2);
      }
      if (r.commandPulse > 0) {
        r.commandPulse = Math.max(0, r.commandPulse - dt * 2.5);
      }

      if (r.animProgress < 1) {
        const speedMult = curSimulating ? Math.max(0.55, Math.min(2.1, curSimSpeed || 1)) : 1;
        const animSpeed =
          (r.isJumping ? (curSimulating ? 4.4 : 5.4) : curSimulating ? 5.5 : 7.0) * speedMult;
        r.animProgress = Math.min(1, r.animProgress + dt * animSpeed);

        const t = r.animProgress;
        const ease = 1 - Math.pow(1 - t, 3);

        if (r.isMoving) {
          r.currentAngle = r.targetAngle;
          r.stridePhase += dt * 26;
          if (r.isJumping) {
            r.jumpArc = Math.sin(t * Math.PI) * 35;
            const stretch = Math.sin(t * Math.PI);
            r.squashY = 1 + stretch * 0.24;
            r.squashX = 1 - stretch * 0.11;
            r.leanAngle = Math.cos(t * Math.PI) * 0.16;
          } else {
            r.jumpArc = Math.abs(Math.sin(t * Math.PI * 2)) * 6.5;
            r.squashY = 1 + Math.sin(t * Math.PI * 2) * 0.055;
            r.squashX = 1 - Math.sin(t * Math.PI * 2) * 0.03;
            r.leanAngle = Math.sin(t * Math.PI) * 0.12;
          }
        }

        if (r.isTurning) {
          r.currentAngle = r.fromAngle + (r.targetAngle - r.fromAngle) * ease;
          const turnDelta = r.targetAngle - r.fromAngle;
          r.leanAngle = Math.sin(t * Math.PI) * Math.sign(turnDelta || 1) * 0.15;
          r.squashY = 1 + Math.sin(t * Math.PI) * 0.08;
          r.squashX = 1 - Math.sin(t * Math.PI) * 0.05;
        }

        if (r.animProgress >= 1) {
          if (r.isJumping) {
            r.landingBounce = 1;
            r.pendingBurst = 'LAND';
          } else if (r.isMoving) {
            r.landingBounce = 0.42;
          }
          r.isMoving = false;
          r.isJumping = false;
          r.isTurning = false;
          r.currentAngle = r.targetAngle;
          r.jumpArc = 0;
          r.squashX = 1;
          r.squashY = 1;
          r.leanAngle = 0;
        }
      }

      // Compute final squash-and-stretch including landing cushion bounce
      const bounceSquash = r.landingBounce > 0 ? Math.sin(r.landingBounce * Math.PI) * 0.18 : 0;
      const actionLift = r.actionPulse > 0 ? Math.sin(r.actionPulse * Math.PI) * 7 : 0;
      const finalScaleY = r.squashY - bounceSquash;
      const finalScaleX = r.squashX + bounceSquash * 0.85;

      // Interpolate current robot grid pos
      const t = r.animProgress;
      const ease = 1 - Math.pow(1 - t, 3);
      const curX = r.fromX + (r.gridX - r.fromX) * ease;
      const curY = r.fromY + (r.gridY - r.fromY) * ease;
      const curH = r.fromH + (r.gridH - r.fromH) * ease;

      const robotScreen = toScreen(curX, curY, curH);

      // Smoothly pan camera to follow Odibot when followRobot is toggled on
      if (followRobotRef.current && !isDraggingRef.current) {
        const targetPanX = -robotScreen.x * effectiveZoom;
        const targetPanY = -robotScreen.y * effectiveZoom + (curPerspective === 'ISO' ? 12 : 0);
        curPan.x += (targetPanX - curPan.x) * Math.min(1, dt * 6);
        curPan.y += (targetPanY - curPan.y) * Math.min(1, dt * 6);
        centerX = width / 2 + curPan.x;
        centerY = height / 2 + curPan.y - (curPerspective === 'ISO' ? 12 : 0);
      }

      // Emit world-synced screen-space motion & action particles at Odibot's exact rendered position
      const rxScreen = centerX + robotScreen.x * effectiveZoom;
      const ryScreen = centerY + (robotScreen.y - r.jumpArc - actionLift) * effectiveZoom;

      if (r.pendingBurst) {
        const burst = r.pendingBurst;
        r.pendingBurst = null;
        if (burst === 'MOVE') {
          spawnParticles(rxScreen, ryScreen + 2, 4, [curSkin.visorColor, curSkin.accentColor], 'circle');
        } else if (burst === 'JUMP') {
          spawnParticles(rxScreen, ryScreen + 4, 8, [curSkin.thrusterColor, '#FDE047', curSkin.visorColor], 'spark');
        } else if (burst === 'LAND') {
          spawnParticles(rxScreen, ryScreen + 2, 7, [curSkin.visorColor, curSkin.shellLightColor], 'circle');
        } else if (burst === 'COLLECT') {
          spawnParticles(rxScreen, ryScreen - 16 * effectiveZoom, 14, ['#22D3EE', '#67E8F9', '#FDE047', '#FFFFFF'], 'star');
        } else if (burst === 'SWITCH') {
          spawnParticles(rxScreen, ryScreen - 8 * effectiveZoom, 12, ['#10B981', '#FDE047', '#34D399'], 'spark');
          fireworkRingsRef.current.push({
            x: rxScreen,
            y: ryScreen - 4 * effectiveZoom,
            radius: 6,
            maxRadius: 34 * effectiveZoom,
            color: '#10B981',
            alpha: 0.85,
          });
        } else if (burst === 'PORTAL') {
          spawnParticles(rxScreen, ryScreen - 14 * effectiveZoom, 18, ['#C084FC', '#22D3EE', '#F0ABFC', '#FFFFFF'], 'star');
          fireworkRingsRef.current.push(
            {
              x: rxScreen,
              y: ryScreen - 6 * effectiveZoom,
              radius: 4,
              maxRadius: 42 * effectiveZoom,
              color: '#A855F7',
              alpha: 0.95,
            },
            {
              x: rxScreen,
              y: ryScreen - 6 * effectiveZoom,
              radius: 2,
              maxRadius: 28 * effectiveZoom,
              color: '#22D3EE',
              alpha: 0.85,
            }
          );
        } else if (burst === 'CHARGER') {
          spawnParticles(rxScreen, ryScreen - 12 * effectiveZoom, 16, ['#84CC16', '#22D3EE', '#FDE047', '#FFFFFF'], 'spark');
          fireworkRingsRef.current.push({
            x: rxScreen,
            y: ryScreen - 6 * effectiveZoom,
            radius: 5,
            maxRadius: 36 * effectiveZoom,
            color: '#84CC16',
            alpha: 0.9,
          });
        } else if (burst === 'CRATE') {
          spawnParticles(rxScreen, ryScreen + 2, 10, ['#FB923C', '#CBD5E1', '#FDE68A'], 'circle');
        } else if (burst === 'COMMAND') {
          spawnParticles(rxScreen, ryScreen - 34 * effectiveZoom, 6, [curSkin.accentColor, curSkin.visorColor, '#E879F9'], 'spark');
          fireworkRingsRef.current.push({
            x: rxScreen,
            y: ryScreen - 36 * effectiveZoom,
            radius: 3,
            maxRadius: 20 * effectiveZoom,
            color: curSkin.accentColor,
            alpha: 0.75,
          });
        }
      }

      // Continuous jetpack spark trail while mid-jump (enhanced by equipped Shop Trail)
      const activeTrail = curEquipped?.trail;
      const trailPalette =
        activeTrail === 'TRAIL_RAINBOW'
          ? ['#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#C084FC']
          : activeTrail === 'TRAIL_HEART_BUBBLES'
          ? ['#FB7185', '#F472B6', '#FBCFE8', '#FDE047']
          : activeTrail === 'TRAIL_PLASMA'
          ? ['#38BDF8', '#E0F2FE', '#22D3EE']
          : ['#FBBF24', curSkin.visorColor];

      if (
        (r.isJumping && r.animProgress > 0.08 && r.animProgress < 0.85) ||
        ((activeTrail === 'TRAIL_RAINBOW' ||
          activeTrail === 'TRAIL_PLASMA' ||
          activeTrail === 'TRAIL_HEART_BUBBLES') &&
          r.isMoving)
      ) {
        r.trailCooldown -= dt;
        if (r.trailCooldown <= 0 && particlesRef.current.length < 280) {
          r.trailCooldown = r.isJumping ? 0.04 : 0.07;
          const pColor = trailPalette[Math.floor(Math.random() * trailPalette.length)];
          particlesRef.current.push({
            x: rxScreen + (Math.random() - 0.5) * 11 * effectiveZoom,
            y: ryScreen - 4 * effectiveZoom,
            vx: (Math.random() - 0.5) * 1.1,
            vy:
              activeTrail === 'TRAIL_HEART_BUBBLES'
                ? -0.6 - Math.random() * 0.9
                : (r.isJumping ? 1.2 : 0.4) + Math.random() * 1.2,
            color: pColor,
            size: activeTrail === 'TRAIL_RAINBOW' || activeTrail === 'TRAIL_HEART_BUBBLES' ? 3.1 : 2.3,
            alpha: 0.95,
            life: 0,
            maxLife: activeTrail === 'TRAIL_PLASMA' ? 22 : 20,
            gravity: activeTrail === 'TRAIL_HEART_BUBBLES' ? -0.02 : 0.03,
            drag: 0.96,
            shape: activeTrail === 'TRAIL_RAINBOW' ? 'star' : 'circle',
          });
        }
      }

      items.push({
        type: 'robot',
        gx: curX,
        gy: curY,
        gh: curH,
        depth: robotScreen.depth + 0.1,
      });

      // Sort items back-to-front
      items.sort((a, b) => a.depth - b.depth);

      // Draw skin-tinted, pastel bubble, or rainbow thruster ribbon & energy footprints on visited tiles
      if (visitedTilesRef.current.length > 0) {
        const trailPts = visitedTilesRef.current.map((pos) => {
          const tile = curTiles[pos.y]?.[pos.x];
          const h = tile ? tile.height : 0;
          return toScreen(pos.x, pos.y, h);
        });

        if (trailPts.length > 1) {
          ctx.save();
          if (activeTrail === 'TRAIL_RAINBOW') {
            const rainbowColors = ['#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#C084FC'];
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.lineWidth = curPerspective === 'TOP_DOWN' ? 5.2 : 3.8;
            ctx.globalAlpha = 0.45;
            for (let idx = 1; idx < trailPts.length; idx++) {
              ctx.beginPath();
              ctx.moveTo(trailPts[idx - 1].x, trailPts[idx - 1].y);
              ctx.lineTo(trailPts[idx].x, trailPts[idx].y);
              ctx.strokeStyle = rainbowColors[(idx - 1) % rainbowColors.length];
              ctx.stroke();
            }
          } else {
            ctx.beginPath();
            trailPts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.strokeStyle =
              activeTrail === 'TRAIL_HEART_BUBBLES'
                ? '#F472B6'
                : activeTrail === 'TRAIL_PLASMA'
                ? '#38BDF8'
                : curSkin.thrusterColor;
            ctx.globalAlpha = activeTrail === 'TRAIL_PLASMA' || activeTrail === 'TRAIL_HEART_BUBBLES' ? 0.45 : 0.28;
            ctx.lineWidth = curPerspective === 'TOP_DOWN' ? 4.8 : 3.4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        const rainbowDotColors = ['#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#C084FC'];
        trailPts.forEach((posScreen, idx) => {
          ctx.fillStyle =
            activeTrail === 'TRAIL_RAINBOW'
              ? rainbowDotColors[idx % rainbowDotColors.length]
              : activeTrail === 'TRAIL_HEART_BUBBLES'
              ? idx % 2 === 0
                ? '#FB7185'
                : '#F9A8D4'
              : activeTrail === 'TRAIL_PLASMA'
              ? '#38BDF8'
              : curSkin.thrusterColor;
          ctx.globalAlpha = activeTrail ? 0.72 : 0.52;
          ctx.beginPath();
          ctx.arc(posScreen.x, posScreen.y, curPerspective === 'TOP_DOWN' ? 4.0 : 2.9, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      // Helper to draw modern Mario-style beveled 3D tiles & diorama props
      const drawTile = (
        screenX: number,
        screenY: number,
        h: number,
        tile: TileData,
        gx: number,
        gy: number
      ) => {
        const isCheckerLight = (gx + gy) % 2 === 0;

        if (curPerspective === 'TOP_DOWN') {
          // --- 2D Top-Down Modern Toybox Grid Tile ---
          const size = topDownTileSize - 4;
          const half = size / 2;

          ctx.save();
          // Subtle 3D bottom lip beneath every 2D block
          ctx.beginPath();
          drawRoundRect(ctx, screenX - half, screenY - half + 4, size, size, 9);
          ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
          ctx.fill();

          ctx.beginPath();
          drawRoundRect(ctx, screenX - half, screenY - half, size, size, 9);

          if (tile.type === 'GOAL') {
            ctx.fillStyle = '#F59E0B';
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Checkered finish ring
            ctx.beginPath();
            ctx.arc(screenX, screenY, 15, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFBEB';
            ctx.globalAlpha = 0.25;
            ctx.fill();
            ctx.globalAlpha = 1;

            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 17px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★', screenX, screenY + 0.5);
          } else if (tile.type === 'SWITCH') {
            ctx.fillStyle = tile.isSwitchActive ? '#059669' : '#B45309';
            ctx.fill();
            ctx.strokeStyle = tile.isSwitchActive ? '#6EE7B7' : '#FCD34D';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Chunky P-Switch pad disc
            ctx.beginPath();
            ctx.arc(screenX, screenY, 12, 0, Math.PI * 2);
            ctx.fillStyle = tile.isSwitchActive ? '#10B981' : '#F59E0B';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(screenX - 3, screenY - 3, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fill();
          } else if (tile.type === 'HAZARD') {
            ctx.fillStyle = tile.isHazardActive ? '#DC2626' : '#334155';
            ctx.fill();
            ctx.strokeStyle = tile.isHazardActive ? '#FCA5A5' : '#64748B';
            ctx.lineWidth = 2;
            ctx.stroke();

            if (tile.isHazardActive) {
              ctx.beginPath();
              ctx.moveTo(screenX - 10, screenY - 10);
              ctx.lineTo(screenX + 10, screenY + 10);
              ctx.moveTo(screenX + 10, screenY - 10);
              ctx.lineTo(screenX - 10, screenY + 10);
              ctx.strokeStyle = '#FEE2E2';
              ctx.lineWidth = 2.5;
              ctx.stroke();
            }
          } else if (tile.type === 'COLOR_BLUE') {
            ctx.fillStyle = '#0284C7';
            ctx.fill();
            ctx.strokeStyle = '#7DD3FC';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.beginPath();
            drawRoundRect(ctx, screenX - 11, screenY - 11, 22, 22, 4);
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            if (curColorblind) {
              ctx.fillStyle = '#FFFFFF';
              ctx.font = 'bold 10px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('B', screenX, screenY);
            }
          } else if (tile.type === 'COLOR_YELLOW') {
            ctx.fillStyle = '#D97706';
            ctx.fill();
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.beginPath();
            drawRoundRect(ctx, screenX - 11, screenY - 11, 22, 22, 4);
            ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            if (curColorblind) {
              ctx.fillStyle = '#0F172A';
              ctx.font = 'bold 10px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('K', screenX, screenY);
            }
          } else if (tile.type === 'PORTAL') {
            const pulse = (Math.sin(animTimeRef.current * 4.5) + 1) * 0.5;
            ctx.fillStyle = '#4C1D95';
            ctx.fill();
            ctx.strokeStyle = '#C4B5FD';
            ctx.lineWidth = 2;
            ctx.stroke();
            // Warp Pipe Rim
            ctx.beginPath();
            ctx.arc(screenX, screenY, 15, 0, Math.PI * 2);
            ctx.fillStyle = '#10B981';
            ctx.fill();
            ctx.strokeStyle = '#A7F3D0';
            ctx.lineWidth = 2;
            ctx.stroke();
            // Inner glowing warp core
            ctx.beginPath();
            ctx.arc(screenX, screenY, 9.5 + pulse * 1.2, 0, Math.PI * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fill();
            ctx.strokeStyle = '#22D3EE';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (tile.type === 'CHARGER') {
            const used = Boolean(tile.isChargerUsed);
            ctx.fillStyle = used ? '#334155' : '#047857';
            ctx.fill();
            ctx.strokeStyle = used ? '#64748B' : '#6EE7B7';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = used ? '#94A3B8' : '#FEF08A';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', screenX, screenY);
          } else {
            // Standard PATH & Elevated with Sector Biome palette + subtle checkerboard clarity
            ctx.fillStyle = isNeonScene
              ? h > 0
                ? curBiome.elevatedTopNeon
                : curBiome.pathTopNeon
              : h > 0
              ? curBiome.elevatedTopClassic
              : curBiome.pathTopClassic;
            ctx.fill();
            if (isCheckerLight) {
              ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
              ctx.fill();
            }
            ctx.strokeStyle = isNeonScene
              ? h > 0
                ? curBiome.elevatedStrokeNeon
                : curBiome.pathStrokeNeon
              : h > 0
              ? curBiome.elevatedStrokeClassic
              : curBiome.pathStrokeClassic;
            ctx.lineWidth = isNeonScene ? 1.8 : 1.5;
            ctx.stroke();
          }

          // Top glossy bevel highlight on 2D tiles
          ctx.beginPath();
          ctx.moveTo(screenX - half + 8, screenY - half + 2);
          ctx.lineTo(screenX + half - 8, screenY - half + 2);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.stroke();

          if (curColorblind && tile.type === 'SWITCH') {
            ctx.fillStyle = '#0F172A';
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('S', screenX, screenY);
          }

          // Elevation badge if elevated
          if (h > 0) {
            ctx.fillStyle = '#38BDF8';
            ctx.font = 'bold 9px monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`+${h}m`, screenX + half - 4, screenY - half + 10);
          }

          // Coordinate label in corner
          ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.font = '8px monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`${gx},${gy}`, screenX - half + 4, screenY + half - 4);

          if (tile.surprise && !tile.surprise.triggered && !tile.surprise.hidden) {
            const pulse = (Math.sin(animTimeRef.current * 4.5) + 1) * 0.5;
            ctx.beginPath();
            drawRoundRect(ctx, screenX - 11, screenY - 11 - pulse * 1.5, 22, 22, 5);
            ctx.fillStyle = '#F59E0B';
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', screenX, screenY + 0.5 - pulse * 1.5);
          }

          ctx.restore();
          return;
        }

        // --- 3D Isometric Mario-Style Chunky Beveled Block Tile ---
        const w2 = tileW / 2;
        const h2 = tileH / 2;
        const baseSlab = 17;
        const sideH = baseSlab + h * heightScale;

        // Soft diorama drop-shadow beneath the block slab
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(screenX, screenY + sideH + h2 * 0.52, w2 * 0.76, h2 * 0.54, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
        ctx.fill();
        ctx.restore();

        // Choose colorful side-wall & bevel lip colors for Mario-style 3D block dimensionality
        let leftWallFill = curBiome.wallLeftNeon;
        let rightWallFill = curBiome.wallRightNeon;
        let leftWallStroke = curBiome.wallLeftStrokeNeon;
        let rightWallStroke = curBiome.wallRightStrokeNeon;
        let lipColor = curBiome.accentHex;

        if (tile.type === 'GOAL') {
          leftWallFill = '#B45309';
          rightWallFill = '#D97706';
          leftWallStroke = '#FCD34D';
          rightWallStroke = '#FDE68A';
          lipColor = '#FEF08A';
        } else if (tile.type === 'SWITCH') {
          leftWallFill = tile.isSwitchActive ? '#065F46' : '#92400E';
          rightWallFill = tile.isSwitchActive ? '#047857' : '#B45309';
          lipColor = tile.isSwitchActive ? '#34D399' : '#FBBF24';
        } else if (tile.type === 'HAZARD') {
          leftWallFill = tile.isHazardActive ? '#991B1B' : '#1F2937';
          rightWallFill = tile.isHazardActive ? '#B91C1C' : '#374151';
          lipColor = tile.isHazardActive ? '#FCA5A5' : '#64748B';
        } else if (tile.type === 'COLOR_BLUE') {
          leftWallFill = '#075985';
          rightWallFill = '#0284C7';
          lipColor = '#38BDF8';
        } else if (tile.type === 'COLOR_YELLOW') {
          leftWallFill = '#854D0E';
          rightWallFill = '#CA8A04';
          lipColor = '#FDE047';
        } else if (tile.type === 'PORTAL') {
          leftWallFill = '#3B0764';
          rightWallFill = '#6D28D9';
          lipColor = '#C084FC';
        } else if (tile.type === 'CHARGER') {
          const used = Boolean(tile.isChargerUsed);
          leftWallFill = used ? '#1E293B' : '#064E3B';
          rightWallFill = used ? '#334155' : '#047857';
          lipColor = used ? '#64748B' : '#34D399';
        }

        // Left side wall (shaded 3D face)
        ctx.beginPath();
        ctx.moveTo(screenX - w2, screenY);
        ctx.lineTo(screenX, screenY + h2);
        ctx.lineTo(screenX, screenY + h2 + sideH);
        ctx.lineTo(screenX - w2, screenY + sideH);
        ctx.closePath();
        ctx.fillStyle = leftWallFill;
        ctx.fill();
        ctx.strokeStyle = leftWallStroke;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Right side wall (sunlit 3D face)
        ctx.beginPath();
        ctx.moveTo(screenX, screenY + h2);
        ctx.lineTo(screenX + w2, screenY);
        ctx.lineTo(screenX + w2, screenY + sideH);
        ctx.lineTo(screenX, screenY + h2 + sideH);
        ctx.closePath();
        ctx.fillStyle = rightWallFill;
        ctx.fill();
        ctx.strokeStyle = rightWallStroke;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Stylized Mario brick/panel seam lines on all blocks (even base slabs)
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        if (h === 0) {
          const seamY = 10;
          ctx.beginPath();
          ctx.moveTo(screenX - w2 + 2, screenY + seamY);
          ctx.lineTo(screenX, screenY + h2 + seamY);
          ctx.lineTo(screenX + w2 - 2, screenY + seamY);
          ctx.stroke();
        } else {
          for (let tier = 1; tier <= h; tier++) {
            const tierY = tier * heightScale - 2;
            if (tierY > 4 && tierY < sideH - 3) {
              ctx.beginPath();
              ctx.moveTo(screenX - w2 + 2, screenY + tierY);
              ctx.lineTo(screenX, screenY + h2 + tierY);
              ctx.lineTo(screenX + w2 - 2, screenY + tierY);
              ctx.stroke();

              // Staggered vertical brick joint on sunlit right face
              const bx = screenX + w2 * 0.5;
              const byTop = screenY + h2 * 0.5 + (tier - 1) * heightScale + 4;
              const byBot = screenY + h2 * 0.5 + tierY;
              if (byBot > byTop + 3) {
                ctx.beginPath();
                ctx.moveTo(bx, byTop);
                ctx.lineTo(bx, byBot);
                ctx.stroke();
              }
            }
          }
        }

        // Vertical front bevel specular ridge for sharp 3D cube readability
        ctx.beginPath();
        ctx.moveTo(screenX, screenY + h2 + 2);
        ctx.lineTo(screenX, screenY + h2 + sideH - 1);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Subtle height indicator ('+1m' / '+2m') on right side wall of elevated blocks
        if (h > 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`↑${h}m`, screenX + w2 * 0.52, screenY + h2 * 0.55 + sideH - 9);
        }
        ctx.restore();

        // Chunky overhanging Turf / Cap Rim strip (3.8px thick bevel lip)
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(screenX - w2, screenY);
        ctx.lineTo(screenX, screenY + h2);
        ctx.lineTo(screenX + w2, screenY);
        ctx.lineTo(screenX + w2, screenY + 3.8);
        ctx.lineTo(screenX, screenY + h2 + 3.8);
        ctx.lineTo(screenX - w2, screenY + 3.8);
        ctx.closePath();
        ctx.fillStyle = lipColor;
        ctx.fill();
        ctx.restore();

        // Top Surface Diamond
        ctx.beginPath();
        ctx.moveTo(screenX, screenY - h2);
        ctx.lineTo(screenX + w2, screenY);
        ctx.lineTo(screenX, screenY + h2);
        ctx.lineTo(screenX - w2, screenY);
        ctx.closePath();

        switch (tile.type) {
          case 'GOAL': {
            const pulse = (Math.sin(animTimeRef.current * 4) + 1) * 0.14;
            ctx.fillStyle = `rgba(245, 158, 11, ${0.88 + pulse * 0.7})`;
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Mario-style Finish Pad glowing target rings
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(screenX, screenY, w2 * 0.56, h2 * 0.56, 0, 0, Math.PI * 2);
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.beginPath();
            ctx.ellipse(screenX, screenY, w2 * 0.28, h2 * 0.28, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
            ctx.fill();

            // Cute miniature Checkered Finish Flag on back-right corner (never blocks Odibot!)
            const flagBaseX = screenX + 2;
            const flagBaseY = screenY - h2 + 5;
            const wave = Math.sin(animTimeRef.current * 5) * 1.4;
            ctx.beginPath();
            ctx.moveTo(flagBaseX, flagBaseY);
            ctx.lineTo(flagBaseX, flagBaseY - 20);
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            ctx.stroke();

            // Gold flagpole finial sphere
            ctx.beginPath();
            ctx.arc(flagBaseX, flagBaseY - 21, 2.2, 0, Math.PI * 2);
            ctx.fillStyle = '#FDE047';
            ctx.fill();

            // Waving checkered pennant
            ctx.beginPath();
            ctx.moveTo(flagBaseX + 1, flagBaseY - 19);
            ctx.quadraticCurveTo(flagBaseX + 7, flagBaseY - 20 + wave, flagBaseX + 12, flagBaseY - 16 + wave);
            ctx.lineTo(flagBaseX + 1, flagBaseY - 12);
            ctx.closePath();
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = '#0F172A';
            ctx.lineWidth = 0.8;
            ctx.stroke();

            // Checkered dark squares on pennant
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(flagBaseX + 2, flagBaseY - 18, 3.2, 2.6);
            ctx.fillRect(flagBaseX + 5.5, flagBaseY - 15.5 + wave * 0.4, 3.2, 2.4);
            ctx.restore();
            break;
          }
          case 'SWITCH': {
            ctx.fillStyle = tile.isSwitchActive ? '#059669' : '#B45309';
            ctx.fill();
            ctx.strokeStyle = tile.isSwitchActive ? '#6EE7B7' : '#FCD34D';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // 3D Raised Chunky P-Switch Pedestal
            const swDrop = tile.isSwitchActive ? 2 : 5;
            ctx.beginPath();
            ctx.ellipse(screenX, screenY + 1, w2 * 0.44, h2 * 0.44, 0, 0, Math.PI * 2);
            ctx.fillStyle = tile.isSwitchActive ? '#047857' : '#78350F';
            ctx.fill();

            ctx.beginPath();
            ctx.ellipse(screenX, screenY - swDrop, w2 * 0.4, h2 * 0.4, 0, 0, Math.PI * 2);
            ctx.fillStyle = tile.isSwitchActive ? '#10B981' : '#F59E0B';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            // Specular gleam
            ctx.beginPath();
            ctx.ellipse(screenX - 4, screenY - swDrop - 1.5, 4, 1.8, -0.25, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.fill();

            if (curColorblind) {
              ctx.fillStyle = '#0F172A';
              ctx.font = 'bold 9px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(tile.isSwitchActive ? 'ON' : 'SW', screenX, screenY - swDrop);
            }
            break;
          }
          case 'HAZARD': {
            ctx.fillStyle = tile.isHazardActive ? '#DC2626' : '#374151';
            ctx.fill();
            ctx.strokeStyle = tile.isHazardActive ? '#FCA5A5' : '#4B5563';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            if (tile.isHazardActive) {
              // 4 stylized 3D metallic spikes
              const spikes = [
                { sx: screenX, sy: screenY - 5 },
                { sx: screenX - 10, sy: screenY },
                { sx: screenX + 10, sy: screenY },
                { sx: screenX, sy: screenY + 4.5 },
              ];
              for (const sp of spikes) {
                ctx.beginPath();
                ctx.moveTo(sp.sx, sp.sy - 8);
                ctx.lineTo(sp.sx + 4.5, sp.sy);
                ctx.lineTo(sp.sx, sp.sy + 2);
                ctx.lineTo(sp.sx - 4.5, sp.sy);
                ctx.closePath();
                ctx.fillStyle = '#FEE2E2';
                ctx.fill();
                ctx.strokeStyle = '#991B1B';
                ctx.lineWidth = 0.8;
                ctx.stroke();
              }
            }
            break;
          }
          case 'COLOR_BLUE': {
            ctx.fillStyle = '#0284C7';
            ctx.fill();
            ctx.strokeStyle = '#7DD3FC';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(screenX, screenY - h2 * 0.54);
            ctx.lineTo(screenX + w2 * 0.54, screenY);
            ctx.lineTo(screenX, screenY + h2 * 0.54);
            ctx.lineTo(screenX - w2 * 0.54, screenY);
            ctx.closePath();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
            ctx.lineWidth = 1.3;
            ctx.stroke();

            if (curColorblind) {
              ctx.fillStyle = '#FFFFFF';
              ctx.font = 'bold 9px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('B', screenX, screenY);
            }
            break;
          }
          case 'COLOR_YELLOW': {
            ctx.fillStyle = '#D97706';
            ctx.fill();
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(screenX, screenY - h2 * 0.54);
            ctx.lineTo(screenX + w2 * 0.54, screenY);
            ctx.lineTo(screenX, screenY + h2 * 0.54);
            ctx.lineTo(screenX - w2 * 0.54, screenY);
            ctx.closePath();
            ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(254, 249, 195, 0.9)';
            ctx.lineWidth = 1.3;
            ctx.stroke();

            if (curColorblind) {
              ctx.fillStyle = '#0F172A';
              ctx.font = 'bold 9px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('K', screenX, screenY);
            }
            break;
          }
          case 'PORTAL': {
            const pulse = (Math.sin(animTimeRef.current * 4.5) + 1) * 0.5;
            ctx.fillStyle = '#4C1D95';
            ctx.fill();
            ctx.strokeStyle = '#C4B5FD';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // True 3D Cylindrical Mario Warp Pipe with glossy emerald shine & swirling portal core!
            const pipeLift = 9;
            const pipeRX = w2 * 0.5;
            const pipeRY = h2 * 0.5;
            const shaftRX = pipeRX * 0.78;
            const shaftRY = pipeRY * 0.78;

            // Cylindrical pipe shaft barrel with shaded sides
            const shaftGrad = ctx.createLinearGradient(screenX - shaftRX, 0, screenX + shaftRX, 0);
            shaftGrad.addColorStop(0, '#047857');
            shaftGrad.addColorStop(0.32, '#34D399');
            shaftGrad.addColorStop(0.68, '#10B981');
            shaftGrad.addColorStop(1, '#064E3B');

            ctx.beginPath();
            ctx.ellipse(screenX, screenY + 1, shaftRX, shaftRY, 0, 0, Math.PI);
            ctx.lineTo(screenX - shaftRX, screenY - pipeLift + 2);
            ctx.lineTo(screenX + shaftRX, screenY - pipeLift + 2);
            ctx.closePath();
            ctx.fillStyle = shaftGrad;
            ctx.fill();
            ctx.strokeStyle = '#064E3B';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Collar rim 3D skirt thickness
            ctx.beginPath();
            ctx.ellipse(screenX, screenY - pipeLift + 3.5, pipeRX, pipeRY, 0, 0, Math.PI);
            ctx.lineTo(screenX - pipeRX, screenY - pipeLift);
            ctx.lineTo(screenX + pipeRX, screenY - pipeLift);
            ctx.closePath();
            ctx.fillStyle = '#059669';
            ctx.fill();

            // Pipe top glossy emerald rim
            ctx.beginPath();
            ctx.ellipse(screenX, screenY - pipeLift, pipeRX, pipeRY, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#10B981';
            ctx.fill();
            ctx.strokeStyle = '#A7F3D0';
            ctx.lineWidth = 1.7;
            ctx.stroke();

            // Crisp specular highlight bar along front-left cylinder & rim
            ctx.fillStyle = 'rgba(236, 253, 245, 0.42)';
            ctx.fillRect(screenX - shaftRX * 0.48, screenY - pipeLift + 3, 2.4, pipeLift - 2);

            // Swirling warp vortex core inside pipe opening
            ctx.beginPath();
            ctx.ellipse(screenX, screenY - pipeLift, pipeRX * 0.66, pipeRY * 0.66, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fill();
            ctx.strokeStyle = '#22D3EE';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.ellipse(
              screenX,
              screenY - pipeLift,
              pipeRX * (0.34 + pulse * 0.16),
              pipeRY * (0.34 + pulse * 0.16),
              0,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = '#A855F7';
            ctx.fill();

            if (curColorblind) {
              ctx.fillStyle = '#FFFFFF';
              ctx.font = 'bold 8px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('P', screenX, screenY - pipeLift);
            }
            break;
          }
          case 'CHARGER': {
            const used = Boolean(tile.isChargerUsed);
            const pulse = (Math.sin(animTimeRef.current * 4) + 1) * 0.5;
            ctx.fillStyle = used ? '#334155' : '#047857';
            ctx.fill();
            ctx.strokeStyle = used ? '#64748B' : '#6EE7B7';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Raised 3D emerald power collar
            const padLift = used ? 1.5 : 3.5;
            ctx.beginPath();
            ctx.ellipse(screenX, screenY + 1, w2 * 0.46, h2 * 0.46, 0, 0, Math.PI * 2);
            ctx.fillStyle = used ? '#1E293B' : '#065F46';
            ctx.fill();

            ctx.beginPath();
            ctx.ellipse(screenX, screenY - padLift, w2 * 0.44, h2 * 0.44, 0, 0, Math.PI * 2);
            ctx.fillStyle = used ? 'rgba(100,116,139,0.35)' : `rgba(52,211,153,${0.42 + pulse * 0.2})`;
            ctx.fill();
            ctx.strokeStyle = used ? '#64748B' : '#A7F3D0';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            ctx.fillStyle = used ? '#94A3B8' : '#FEF08A';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', screenX, screenY - padLift);
            break;
          }
          default: {
            ctx.fillStyle = isNeonScene
              ? h > 0
                ? curBiome.elevatedTopNeon
                : curBiome.pathTopNeon
              : h > 0
              ? curBiome.elevatedTopClassic
              : curBiome.pathTopClassic;
            ctx.fill();

            // Subtle alternating checkerboard highlight for playful Mario step counting
            if (isCheckerLight) {
              ctx.fillStyle = isNeonScene ? 'rgba(255, 255, 255, 0.045)' : 'rgba(255, 255, 255, 0.07)';
              ctx.fill();
            }

            // Crisp top specular rim along back two edges for 3D lighting depth
            ctx.strokeStyle = isNeonScene
              ? h > 0
                ? curBiome.elevatedStrokeNeon
                : curBiome.pathStrokeNeon
              : h > 0
              ? curBiome.elevatedStrokeClassic
              : curBiome.pathStrokeClassic;
            ctx.lineWidth = isNeonScene ? 1.5 : 1.2;
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(screenX - w2 + 3, screenY);
            ctx.lineTo(screenX, screenY - h2 + 2);
            ctx.lineTo(screenX + w2 - 3, screenY);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        // Floating 3D Mario-style Golden '?' Mystery Block on surprise tiles (unless hidden: true)
        if (tile.surprise && !tile.surprise.triggered && !tile.surprise.hidden) {
          const pulse = (Math.sin(animTimeRef.current * 4.5) + 1) * 0.5;
          const floatY = screenY - 13 - pulse * 3.5;
          const bw = 9.5;
          const bh = 4.8;
          const bTall = 9.5;

          ctx.save();
          // Shadow ring on pad
          ctx.beginPath();
          ctx.ellipse(screenX, screenY, w2 * (0.4 + pulse * 0.06), h2 * (0.4 + pulse * 0.06), 0, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(245, 158, 11, ${0.22 + pulse * 0.16})`;
          ctx.fill();
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Top golden diamond of '?' cube
          ctx.beginPath();
          ctx.moveTo(screenX, floatY - bh);
          ctx.lineTo(screenX + bw, floatY);
          ctx.lineTo(screenX, floatY + bh);
          ctx.lineTo(screenX - bw, floatY);
          ctx.closePath();
          ctx.fillStyle = '#FDE047';
          ctx.fill();
          ctx.strokeStyle = '#FEF9C3';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Left face
          ctx.beginPath();
          ctx.moveTo(screenX - bw, floatY);
          ctx.lineTo(screenX, floatY + bh);
          ctx.lineTo(screenX, floatY + bh + bTall);
          ctx.lineTo(screenX - bw, floatY + bTall);
          ctx.closePath();
          ctx.fillStyle = '#D97706';
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 0.9;
          ctx.stroke();

          // Right face
          ctx.beginPath();
          ctx.moveTo(screenX, floatY + bh);
          ctx.lineTo(screenX + bw, floatY);
          ctx.lineTo(screenX + bw, floatY + bTall);
          ctx.lineTo(screenX, floatY + bh + bTall);
          ctx.closePath();
          ctx.fillStyle = '#F59E0B';
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 0.9;
          ctx.stroke();

          // Crisp '?' glyph
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 9.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', screenX + 4.5, floatY + bh + 3.8);
          ctx.restore();
        }
      };

      // Helper to draw Mario-style Beveled Toy Crate with metal corner rivets
      const drawCrate = (screenX: number, screenY: number) => {
        if (curPerspective === 'TOP_DOWN') {
          const s = 30;
          ctx.save();
          ctx.beginPath();
          drawRoundRect(ctx, screenX - s / 2, screenY - s / 2 + 2, s, s, 5);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fill();
          ctx.beginPath();
          drawRoundRect(ctx, screenX - s / 2, screenY - s / 2, s, s, 5);
          ctx.fillStyle = '#D97706';
          ctx.fill();
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(screenX - s / 2 + 5, screenY - s / 2 + 5);
          ctx.lineTo(screenX + s / 2 - 5, screenY + s / 2 - 5);
          ctx.moveTo(screenX + s / 2 - 5, screenY - s / 2 + 5);
          ctx.lineTo(screenX - s / 2 + 5, screenY + s / 2 - 5);
          ctx.strokeStyle = '#FEF3C7';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
          return;
        }

        // 3D Isometric Toy Crate (taller, brighter contrast & cross bracing on both faces)
        const cw = 15.5;
        const ch = 7.8;
        const boxH = 17;
        const topY = screenY - boxH - 2;

        ctx.save();
        // Top diamond
        ctx.beginPath();
        ctx.moveTo(screenX, topY - ch);
        ctx.lineTo(screenX + cw, topY);
        ctx.lineTo(screenX, topY + ch);
        ctx.lineTo(screenX - cw, topY);
        ctx.closePath();
        ctx.fillStyle = '#FBBF24';
        ctx.fill();
        ctx.strokeStyle = '#FEF3C7';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Left wall (shaded oak)
        ctx.beginPath();
        ctx.moveTo(screenX - cw, topY);
        ctx.lineTo(screenX, topY + ch);
        ctx.lineTo(screenX, topY + ch + boxH);
        ctx.lineTo(screenX - cw, topY + boxH);
        ctx.closePath();
        ctx.fillStyle = '#92400E';
        ctx.fill();
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Cross brace on left face
        ctx.beginPath();
        ctx.moveTo(screenX - cw + 2.5, topY + 2.2);
        ctx.lineTo(screenX - 2.5, topY + ch + boxH - 2.2);
        ctx.moveTo(screenX - 2.5, topY + ch + 2.2);
        ctx.lineTo(screenX - cw + 2.5, topY + boxH - 2.2);
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.52)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Right wall (warm lit honey-oak)
        ctx.beginPath();
        ctx.moveTo(screenX, topY + ch);
        ctx.lineTo(screenX + cw, topY);
        ctx.lineTo(screenX + cw, topY + boxH);
        ctx.lineTo(screenX, topY + ch + boxH);
        ctx.closePath();
        ctx.fillStyle = '#D97706';
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Cross brace + corner rivets on right face
        ctx.beginPath();
        ctx.moveTo(screenX + 2.5, topY + ch + 2.2);
        ctx.lineTo(screenX + cw - 2.5, topY + boxH - 2.2);
        ctx.moveTo(screenX + cw - 2.5, topY + 2.2);
        ctx.lineTo(screenX + 2.5, topY + ch + boxH - 2.2);
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(screenX + 2.5, topY + ch + 2.2, 1.2, 0, Math.PI * 2);
        ctx.arc(screenX + cw - 2.5, topY + 2.2, 1.2, 0, Math.PI * 2);
        ctx.arc(screenX + 2.5, topY + ch + boxH - 2.2, 1.2, 0, Math.PI * 2);
        ctx.arc(screenX + cw - 2.5, topY + boxH - 2.2, 1.2, 0, Math.PI * 2);
        ctx.fill();

        if (curColorblind) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('PETI', screenX, topY);
        }
        ctx.restore();
      };

      // Helper to draw radiant 4-Facet 3D Power Crystal (Mario Star-Gem shimmer)
      const drawCrystal = (screenX: number, screenY: number) => {
        const floatY = Math.sin(animTimeRef.current * 3.5) * 4;
        const spinPulse = 0.72 + Math.abs(Math.cos(animTimeRef.current * 2.2)) * 0.32;
        const cy = screenY - 15 + floatY;
        const rx = 8.2 * spinPulse;

        // Ground shadow & subtle glow halo
        ctx.beginPath();
        ctx.ellipse(screenX, screenY - 1.5, 9, 4.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(screenX, screenY - 2, 6, 3, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fill();

        // Top-left facet (brightest highlight)
        ctx.beginPath();
        ctx.moveTo(screenX, cy - 11);
        ctx.lineTo(screenX, cy);
        ctx.lineTo(screenX - rx, cy);
        ctx.closePath();
        ctx.fillStyle = '#A5F3FC';
        ctx.fill();

        // Top-right facet
        ctx.beginPath();
        ctx.moveTo(screenX, cy - 11);
        ctx.lineTo(screenX + rx, cy);
        ctx.lineTo(screenX, cy);
        ctx.closePath();
        ctx.fillStyle = '#22D3EE';
        ctx.fill();

        // Bottom-left facet
        ctx.beginPath();
        ctx.moveTo(screenX - rx, cy);
        ctx.lineTo(screenX, cy);
        ctx.lineTo(screenX, cy + 11);
        ctx.closePath();
        ctx.fillStyle = '#0891B2';
        ctx.fill();

        // Bottom-right facet (deepest jewel shadow)
        ctx.beginPath();
        ctx.moveTo(screenX + rx, cy);
        ctx.lineTo(screenX, cy + 11);
        ctx.lineTo(screenX, cy);
        ctx.closePath();
        ctx.fillStyle = '#0E7490';
        ctx.fill();

        // Crisp jewel outer edge & vertical spine ridge
        ctx.beginPath();
        ctx.moveTo(screenX, cy - 11);
        ctx.lineTo(screenX + rx, cy);
        ctx.lineTo(screenX, cy + 11);
        ctx.lineTo(screenX - rx, cy);
        ctx.closePath();
        ctx.strokeStyle = '#ECFEFF';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(screenX, cy - 10);
        ctx.lineTo(screenX, cy + 10);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Twinkling 4-point star glint at upper-left corner
        const glintScale = 0.65 + 0.35 * Math.sin(animTimeRef.current * 5);
        ctx.save();
        ctx.translate(screenX - rx * 0.45, cy - 5.5);
        ctx.scale(glintScale, glintScale);
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(0, -3.5);
        ctx.lineTo(1, -1);
        ctx.lineTo(3.5, 0);
        ctx.lineTo(1, 1);
        ctx.lineTo(0, 3.5);
        ctx.lineTo(-1, 1);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(-1, -1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      // Helper to draw sleek modern 3D Astro-Mecha Odibot + equipped Star Shop items
      const drawRobot = (screenX: number, screenY: number) => {
        const angle = r.currentAngle;
        const shape = curSkin.shape;
        const eqHeadgear = curEquipped?.headgear;
        const eqTrail = curEquipped?.trail;
        const eqCompanion = curEquipped?.companion;

        // Compute true screen-space 3D facing vector (-1..+1 horizontal look, -1..+1 toward camera)
        const worldDX = Math.cos(angle);
        const worldDY = Math.sin(angle);
        const rotDX = worldDX * rotCos - worldDY * rotSin;
        const rotDY = worldDX * rotSin + worldDY * rotCos;
        const screenLookX = (rotDX - rotDY) * 0.7071;
        const screenLookZ = (rotDX + rotDY) * 0.7071;

        // Victory Jump & Cheer Kinematics
        const vPhase = curVictory ? (victoryElapsedRef.current * 2.4) % 1 : 0;
        const vJumpCurve = curVictory ? Math.sin(vPhase * Math.PI) : 0;
        const victoryHopHeight = curVictory ? vJumpCurve * 26 : 0;
        const victoryScaleY = curVictory ? (vJumpCurve < 0.12 ? 0.86 : 1 + vJumpCurve * 0.14) : 1;
        const victoryScaleX = curVictory ? (vJumpCurve < 0.12 ? 1.14 : 1 - vJumpCurve * 0.07) : 1;
        const victoryWobble = curVictory ? Math.sin(victoryElapsedRef.current * 6.5) * 0.14 : 0;
        const isHappyFace = curVictory || (r.actionPulse > 0.25 && r.lastActionType === 'COLLECT');
        const isProcessingCode = curSimulating && !curVictory;

        ctx.save();
        ctx.translate(screenX, screenY - r.jumpArc - actionLift);

        if (curPerspective === 'TOP_DOWN') {
          // --- 3D-Shaded Top-Down Modern Astro-Mecha Odibot ---
          if (eqCompanion === 'AURA_GALAXY') {
            ctx.save();
            ctx.rotate(animTimeRef.current * 1.8);
            ctx.beginPath();
            ctx.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2);
            ctx.strokeStyle = '#818CF8';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          } else if (eqCompanion === 'SHIELD_PRISM') {
            ctx.save();
            ctx.rotate(animTimeRef.current * 1.4);
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI) / 3;
              const px = Math.cos(a) * 23;
              const py = Math.sin(a) * 23;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          if (curVictory) {
            const auraRadius = 20 + Math.sin(victoryElapsedRef.current * 8) * 4;
            ctx.beginPath();
            ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.stroke();
          } else if (isProcessingCode) {
            const procPulse = (Math.sin(animTimeRef.current * 10) + 1) * 0.5;
            ctx.save();
            ctx.rotate(animTimeRef.current * (curThinking ? 5.5 : 3.8));
            ctx.beginPath();
            ctx.arc(0, 0, 21 + r.commandPulse * 2.5, 0, Math.PI * 1.1);
            ctx.strokeStyle = curThinking ? `rgba(192, 132, 252, ${0.7 + procPulse * 0.3})` : curSkin.accentColor;
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 0, 21 + r.commandPulse * 2.5, Math.PI * 1.3, Math.PI * 1.85);
            ctx.strokeStyle = curSkin.visorColor;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }

          const topScale = (curVictory ? 1 + vJumpCurve * 0.22 : 1) * (1 + (finalScaleY - 1) * 0.5);
          ctx.scale(topScale, topScale);
          ctx.rotate(angle + victoryWobble);

          // Headlight scan beam cone
          ctx.beginPath();
          ctx.moveTo(4, 0);
          ctx.lineTo(32, -13);
          ctx.lineTo(32, 13);
          ctx.closePath();
          ctx.fillStyle = curVictory
            ? 'rgba(251, 191, 36, 0.34)'
            : curThinking
            ? 'rgba(192, 132, 252, 0.34)'
            : isProcessingCode
            ? 'rgba(56, 189, 248, 0.3)'
            : 'rgba(34, 211, 238, 0.2)';
          ctx.fill();

          // Cute rear tail (Top-Down) for Neko, Dino, Bunny
          if (shape === 'NEKO_BOT') {
            const tailSway = Math.sin(animTimeRef.current * 5.2) * 3.5;
            ctx.strokeStyle = curSkin.primaryColor;
            ctx.lineWidth = 3.6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(-12, 0);
            ctx.quadraticCurveTo(-18, tailSway, -21, tailSway * 1.4);
            ctx.stroke();
            ctx.fillStyle = '#F472B6';
            ctx.beginPath();
            ctx.arc(-21, tailSway * 1.4, 2.1, 0, Math.PI * 2);
            ctx.fill();
          } else if (shape === 'DINO_MECHA') {
            ctx.fillStyle = curSkin.primaryColor;
            ctx.strokeStyle = curSkin.shellLightColor;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(-10, -4.5);
            ctx.lineTo(-22, 0);
            ctx.lineTo(-10, 4.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#84CC16';
            ctx.beginPath();
            ctx.arc(-16, 0, 2, 0, Math.PI * 2);
            ctx.fill();
          } else if (shape === 'HOLODRONE_JET' || shape === 'GALAXY_BUNNY') {
            ctx.fillStyle = shape === 'GALAXY_BUNNY' ? '#FEF08A' : '#FFFFFF';
            ctx.beginPath();
            ctx.arc(-14.5, 0, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }

          // Twin rear jet exhaust puffs
          const jetActive = r.isMoving || r.isJumping || curVictory || isProcessingCode || eqTrail === 'TRAIL_PLASMA';
          const fLen = (r.isJumping || curVictory || eqTrail === 'TRAIL_PLASMA' ? 10.5 : 5.5) + Math.sin(animTimeRef.current * 38) * 2.2;
          if (jetActive) {
            ctx.fillStyle =
              eqTrail === 'TRAIL_HEART_BUBBLES'
                ? '#F472B6'
                : eqTrail === 'TRAIL_PLASMA'
                ? '#38BDF8'
                : r.isJumping || curVictory
                ? '#FDE047'
                : curSkin.thrusterColor;
            ctx.globalAlpha = 0.88;
            [-4.5, 4.5].forEach((ny) => {
              ctx.beginPath();
              ctx.moveTo(-13, ny - 2);
              ctx.quadraticCurveTo(-16 - fLen, ny, -13, ny + 2);
              ctx.closePath();
              ctx.fill();
            });
            ctx.globalAlpha = 1;
          }

          // Top-down Wings & Capes (Shop Hyper Wings OR Sakura Cloud Wings OR Golden Hero Cape)
          if (eqTrail === 'TRAIL_HYPER_WINGS') {
            ctx.fillStyle = '#1E293B';
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(3, -10);
            ctx.lineTo(-12, -22);
            ctx.lineTo(-14, -10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(3, 10);
            ctx.lineTo(-12, 22);
            ctx.lineTo(-14, 10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (shape === 'HOLODRONE_JET') {
            ctx.fillStyle = '#FDF2F8';
            ctx.strokeStyle = '#F472B6';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(-4, -15, 7, 4.5, -0.4, 0, Math.PI * 2);
            ctx.ellipse(-4, 15, 7, 4.5, 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (shape === 'QUANTUM_PRIME') {
            ctx.fillStyle = '#DC2626';
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-6, -11);
            ctx.lineTo(-19, -8);
            ctx.lineTo(-19, 8);
            ctx.lineTo(-6, 11);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Sleek Tapered Floating Aero-Flipper Arms (Top-Down)
          const armSwingTop = r.isMoving
            ? -2.8 + Math.sin(r.stridePhase) * 1.5
            : isProcessingCode
            ? Math.sin(animTimeRef.current * 14) * 1.8
            : Math.sin(animTimeRef.current * 3) * 0.9;

          ctx.fillStyle = curSkin.shellLightColor;
          ctx.strokeStyle = curSkin.secondaryColor;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(armSwingTop, -14.8, 5.4, 2.5, -0.25, 0, Math.PI * 2);
          ctx.ellipse(-armSwingTop, 14.8, 5.4, 2.5, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Plush Rounded 3D Capsule Dome (Top-Down)
          const topChassisGrad = ctx.createRadialGradient(-3, -3.5, 1.5, 0.5, 0, 14.5);
          topChassisGrad.addColorStop(0, '#FFFFFF');
          topChassisGrad.addColorStop(0.32, curSkin.shellLightColor);
          topChassisGrad.addColorStop(0.74, curSkin.primaryColor);
          topChassisGrad.addColorStop(1, curSkin.secondaryColor);
          ctx.beginPath();
          ctx.ellipse(0.5, 0, 14, 13, 0, 0, Math.PI * 2);
          ctx.fillStyle = topChassisGrad;
          ctx.fill();
          ctx.strokeStyle = curVictory
            ? '#FDE68A'
            : curThinking
            ? '#E879F9'
            : curSkin.shellLightColor;
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Circular Glowing Side Ear Discs (Top-Down)
          if (shape !== 'PULSE_AUDIO') {
            ctx.fillStyle = '#091124';
            ctx.strokeStyle = curSkin.visorColor;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.ellipse(-1, -13.2, 3.2, 1.8, 0, 0, Math.PI * 2);
            ctx.ellipse(-1, 13.2, 3.2, 1.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Top-down Headgear (14 Shop items + 8 Skin Silhouettes)
          if (eqHeadgear === 'HEAD_PROPELLER_CAP') {
            ctx.fillStyle = '#3B82F6';
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(-1, 0, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.save();
            ctx.translate(-1, 0);
            ctx.rotate(animTimeRef.current * 18);
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            drawRoundRect(ctx, -9, -1.6, 18, 3.2, 1.6);
            ctx.fill();
            ctx.restore();
          } else if (eqHeadgear === 'HEAD_WIZARD_HAT') {
            ctx.fillStyle = '#312E81';
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(-1, 0, 11.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#4338CA';
            ctx.beginPath();
            ctx.arc(-2, 0, 6, 0, Math.PI * 2);
            ctx.fill();
          } else if (eqHeadgear === 'HEAD_CROWN_GOLD') {
            ctx.fillStyle = '#FBBF24';
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(-1, 0, 5.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#22D3EE';
            ctx.beginPath();
            ctx.arc(0.5, 0, 2.2, 0, Math.PI * 2);
            ctx.fill();
          } else if (eqHeadgear === 'HEAD_MECHA_HORNS') {
            ctx.fillStyle = '#DC2626';
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(4, 0);
            ctx.lineTo(-7, -12);
            ctx.lineTo(-4, 0);
            ctx.lineTo(-7, 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (eqHeadgear === 'HEAD_NEKO_TECH') {
            ctx.fillStyle = '#0F172A';
            ctx.strokeStyle = '#F472B6';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(0, -10.5);
            ctx.lineTo(-7, -15.5);
            ctx.lineTo(-7, -7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, 10.5);
            ctx.lineTo(-7, 15.5);
            ctx.lineTo(-7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (eqHeadgear === 'HEAD_HALO_QUANTUM') {
            ctx.strokeStyle = '#A855F7';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(-1, 0, 10.5, 0, Math.PI * 2);
            ctx.stroke();
          } else if (shape === 'NEKO_BOT') {
            ctx.fillStyle = curSkin.primaryColor;
            ctx.strokeStyle = '#F472B6';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(1, -10);
            ctx.lineTo(-7, -16);
            ctx.lineTo(-7, -7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(1, 10);
            ctx.lineTo(-7, 16);
            ctx.lineTo(-7, 7);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (shape === 'DINO_MECHA') {
            ctx.fillStyle = '#84CC16';
            ctx.strokeStyle = '#ECFCCB';
            ctx.lineWidth = 1;
            [-5, -0.5, 4].forEach((dx) => {
              ctx.beginPath();
              ctx.arc(dx, 0, 2.3, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            });
          } else if (shape === 'HOLODRONE_JET' || shape === 'GALAXY_BUNNY') {
            ctx.fillStyle = curSkin.primaryColor;
            ctx.strokeStyle = shape === 'GALAXY_BUNNY' ? '#FDE047' : '#F472B6';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(-6, -8.5, 7, 3.2, -0.45, 0, Math.PI * 2);
            ctx.ellipse(-6, 8.5, 7, 3.2, 0.45, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (shape === 'ORBITAL_SAT') {
            ctx.fillStyle = '#A3E635';
            ctx.strokeStyle = '#064E3B';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(2, -7, 3.8, 0, Math.PI * 2);
            ctx.arc(2, 7, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (shape === 'PULSE_AUDIO') {
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.arc(-1, 0, 13.5, Math.PI * 0.55, Math.PI * 1.45);
            ctx.stroke();
          } else if (shape === 'QUANTUM_PRIME') {
            ctx.fillStyle = '#FBBF24';
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(-1, 0, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Panoramic Obsidian Glass Visor
          ctx.beginPath();
          ctx.ellipse(6.5, 0, 5.8, 9.6, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#050914';
          ctx.fill();
          ctx.strokeStyle = isProcessingCode ? curSkin.accentColor : curSkin.visorColor;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.fillStyle = isHappyFace
            ? curSkin.visorColor
            : curThinking
            ? '#E879F9'
            : curSkin.visorColor;
          ctx.beginPath();
          ctx.ellipse(7.7, -3.5, 2.3, 3.2, -0.1, 0, Math.PI * 2);
          ctx.ellipse(7.7, 3.5, 2.3, 3.2, 0.1, 0, Math.PI * 2);
          ctx.fill();

          // Front Pointer Chevron
          ctx.beginPath();
          ctx.moveTo(19, 0);
          ctx.lineTo(13.5, -4);
          ctx.lineTo(13.5, 4);
          ctx.closePath();
          ctx.fillStyle = curThinking ? '#C084FC' : curSkin.accentColor;
          ctx.fill();

          // Companions Orbiting Top-Down (Starbot OR Mochi Mini Robo-Kitty)
          if (eqCompanion === 'PET_STARBOT' || eqCompanion === 'PET_MINI_CAT') {
            const droneOrbit = animTimeRef.current * 2.8;
            const dx = Math.cos(droneOrbit) * 20;
            const dy = Math.sin(droneOrbit) * 20;
            ctx.save();
            ctx.rotate(-angle - victoryWobble);
            ctx.translate(dx, dy);
            ctx.fillStyle = eqCompanion === 'PET_MINI_CAT' ? '#FAF5FF' : '#1E293B';
            ctx.strokeStyle = eqCompanion === 'PET_MINI_CAT' ? '#F472B6' : '#FDE047';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = eqCompanion === 'PET_MINI_CAT' ? '#F472B6' : '#38BDF8';
            ctx.beginPath();
            ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          ctx.restore();
          return;
        }

        // --- TRUE 3D VOLUMETRIC ISOMETRIC ULTRA-CUTE CHIBI ODIBOT ---
        const isRearView = screenLookZ < -0.18;

        // Floor Directional Holoprojector Ring & Chevron
        ctx.save();
        ctx.scale(1, 0.52);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.arc(0, 0, 19, -0.78, 0.78);
        ctx.strokeStyle = curVictory
          ? 'rgba(251, 191, 36, 0.88)'
          : curThinking
          ? 'rgba(192, 132, 252, 0.9)'
          : curSkin.visorColor;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(24, 0);
        ctx.lineTo(16, -5.5);
        ctx.lineTo(18, 0);
        ctx.lineTo(16, 5.5);
        ctx.closePath();
        ctx.fillStyle = curThinking ? '#C084FC' : curSkin.accentColor;
        ctx.fill();
        ctx.restore();

        // Active Code-Processing Rotating Tech Ring on Floor
        if (isProcessingCode) {
          ctx.save();
          ctx.scale(1, 0.52);
          ctx.rotate(animTimeRef.current * (curThinking ? 5.2 : 3.6));
          const ringR = 17.5 + r.commandPulse * 3;
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 0.7);
          ctx.strokeStyle = curThinking ? '#E879F9' : curSkin.accentColor;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, ringR, Math.PI, Math.PI * 1.7);
          ctx.strokeStyle = curSkin.visorColor;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(ringR, 0, 2.2, 0, Math.PI * 2);
          ctx.arc(-ringR, 0, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Equipped Companion: Galaxy Orbit Aura (Floor Rings)
        if (eqCompanion === 'AURA_GALAXY') {
          ctx.save();
          ctx.translate(0, -18);
          ctx.rotate(-0.22 + Math.sin(animTimeRef.current * 1.5) * 0.08);
          ctx.beginPath();
          ctx.ellipse(0, 0, 25, 8.5, 0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(129, 140, 248, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          const starAng = animTimeRef.current * 3.2;
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(Math.cos(starAng) * 25, Math.sin(starAng) * 8.5, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Pulsing Victory Spotlight Ring
        if (curVictory) {
          const ringPulse = (Math.sin(victoryElapsedRef.current * 7) + 1) * 0.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, 17 + ringPulse * 6, 8.5 + ringPulse * 3, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.45 + ringPulse * 0.45})`;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Dynamic Ground Shadow
        const totalAirH = r.jumpArc + victoryHopHeight + actionLift;
        const shadowShrink = Math.max(0.42, 1 - totalAirH / 56);
        ctx.beginPath();
        ctx.ellipse(0, 1.5, 13.5 * shadowShrink, 5.8 * shadowShrink, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
        ctx.fill();

        const processNod = isProcessingCode ? Math.sin(animTimeRef.current * 12) * 1.4 + r.commandPulse * 2.2 : 0;
        const idleBob = curVictory
          ? 0
          : isProcessingCode
          ? processNod
          : Math.sin(animTimeRef.current * 3.8) * 2.3;
        ctx.translate(0, idleBob - victoryHopHeight - 5);
        ctx.scale(finalScaleX * victoryScaleX, finalScaleY * victoryScaleY);
        const directionalLean = r.isMoving ? r.leanAngle * (screenLookX >= 0 ? 1 : -1) : r.leanAngle;
        ctx.rotate(
          (curVictory ? victoryWobble * 0.65 : 0) +
          (isProcessingCode ? Math.sin(animTimeRef.current * 8) * 0.045 : 0) +
          directionalLean
        );

        // Sleek 3D Modern Legless Hover-Pod Proportions (Matches Reference Sheet!)
        const bodyW = 21;
        const bodyH = 15;
        const bodyTopY = -bodyH - 9.5;
        const parallaxX = screenLookX * 3.8;

        // === 3 STACKED LUMINOUS ANTI-GRAVITY LEVITATION RINGS ===
        const levColor =
          eqTrail === 'TRAIL_HEART_BUBBLES'
            ? '#F472B6'
            : eqTrail === 'TRAIL_PLASMA'
            ? '#38BDF8'
            : r.isJumping || curVictory
            ? '#22D3EE'
            : curSkin.thrusterColor;

        if (eqTrail === 'TRAIL_RAINBOW') {
          const rbColors = ['#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#C084FC'];
          for (let ri = 0; ri < 3; ri++) {
            const ry = -7 + ri * 3.2;
            const rrx = (9.5 - ri * 2.2) + Math.sin(animTimeRef.current * 7 - ri) * 0.6;
            ctx.beginPath();
            ctx.ellipse(0, ry, rrx, 2.2 - ri * 0.35, 0, 0, Math.PI * 2);
            ctx.strokeStyle = rbColors[(Math.floor(animTimeRef.current * 8) + ri) % rbColors.length];
            ctx.lineWidth = 1.7;
            ctx.stroke();
          }
        } else {
          for (let ri = 0; ri < 3; ri++) {
            const ringWave = Math.sin(animTimeRef.current * 7.5 - ri * 0.9);
            const ry = -7.2 + ri * 3.1 + ringWave * 0.45;
            const rrx = Math.max(3.5, (9.4 - ri * 2.2) - ringWave * 0.4);
            const rry = Math.max(1, 2.3 - ri * 0.45);
            ctx.beginPath();
            ctx.ellipse(0, ry, rrx, rry, 0, 0, Math.PI * 2);
            ctx.fillStyle = levColor;
            ctx.globalAlpha = 0.14;
            ctx.fill();
            ctx.strokeStyle = ri === 2 ? '#E0F2FE' : levColor;
            ctx.globalAlpha = 0.88 - ri * 0.14;
            ctx.lineWidth = 1.65 - ri * 0.2;
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }

        // Back Tails (Mochi Neko / Dino Cub / Bunny Pom-Pom)
        const tailSide = screenLookX >= 0 ? -1 : 1;
        if (shape === 'NEKO_BOT') {
          const tailWag = Math.sin(animTimeRef.current * 5.2) * 3;
          ctx.strokeStyle = curSkin.primaryColor;
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(tailSide * 8, -8);
          ctx.quadraticCurveTo(tailSide * 18, -7 + tailWag, tailSide * 17, -15 + tailWag);
          ctx.stroke();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(tailSide * 17, -15 + tailWag, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'DINO_MECHA') {
          ctx.fillStyle = curSkin.primaryColor;
          ctx.strokeStyle = curSkin.shellLightColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tailSide * 7, -11);
          ctx.quadraticCurveTo(tailSide * 18, -9, tailSide * 19, -5);
          ctx.quadraticCurveTo(tailSide * 13, -4, tailSide * 7, -7);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#84CC16';
          ctx.beginPath();
          ctx.arc(tailSide * 14, -10.5, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'HOLODRONE_JET' || shape === 'GALAXY_BUNNY') {
          ctx.fillStyle = shape === 'GALAXY_BUNNY' ? '#FEF08A' : '#FFFFFF';
          ctx.beginPath();
          ctx.arc(tailSide * 11.5, -8, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Twin 3D Rear Jetpack Boosters
        const drawJetpackAssembly = (frontDepth: boolean) => {
          const jxOff = -screenLookX * 4.5;
          ctx.save();
          ctx.translate(jxOff, bodyTopY + 7.5);
          const podSpread = frontDepth ? 5.6 : 7.0;

          [-1, 1].forEach((side) => {
            const px = side * podSpread;
            ctx.beginPath();
            drawRoundRect(ctx, px - 2.8, -4.5, 5.6, 9, 2.4);
            ctx.fillStyle = '#1E293B';
            ctx.fill();
            ctx.strokeStyle = eqTrail === 'TRAIL_PLASMA' ? '#38BDF8' : curSkin.accentColor;
            ctx.lineWidth = 1;
            ctx.stroke();

            if (r.isJumping || r.isMoving || curVictory || isProcessingCode || eqTrail === 'TRAIL_PLASMA') {
              const plumeH =
                (eqTrail === 'TRAIL_PLASMA' ? 9.5 : r.isJumping || curVictory ? 8.5 : 4.5) +
                Math.sin(animTimeRef.current * 36 + side) * 1.8;
              ctx.fillStyle =
                eqTrail === 'TRAIL_PLASMA'
                  ? '#38BDF8'
                  : r.isJumping || curVictory
                  ? '#FDE047'
                  : curSkin.thrusterColor;
              ctx.globalAlpha = 0.88;
              ctx.beginPath();
              ctx.moveTo(px - 2.1, 4.5);
              ctx.lineTo(px, 4.5 + plumeH);
              ctx.lineTo(px + 2.1, 4.5);
              ctx.closePath();
              ctx.fill();
              ctx.globalAlpha = 1;
            }
          });
          ctx.restore();
        };

        if (!isRearView && eqTrail === 'TRAIL_PLASMA') {
          drawJetpackAssembly(false);
        }

        // Back-layer Wings & Royal Hero Cape
        if (eqTrail === 'TRAIL_HYPER_WINGS') {
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-bodyW / 2 + 1, bodyTopY + 3);
          ctx.lineTo(-bodyW / 2 - 13, bodyTopY - 5);
          ctx.lineTo(-bodyW / 2 - 10, bodyTopY + 9.5);
          ctx.lineTo(-bodyW / 2 + 1, bodyTopY + 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(bodyW / 2 - 1, bodyTopY + 3);
          ctx.lineTo(bodyW / 2 + 13, bodyTopY - 5);
          ctx.lineTo(bodyW / 2 + 10, bodyTopY + 9.5);
          ctx.lineTo(bodyW / 2 - 1, bodyTopY + 9);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (shape === 'HOLODRONE_JET') {
          ctx.fillStyle = '#FDF2F8';
          ctx.strokeStyle = '#F472B6';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(-bodyW / 2 - 5, bodyTopY + 5, 7, 4.5, -0.35, 0, Math.PI * 2);
          ctx.ellipse(bodyW / 2 + 5, bodyTopY + 5, 7, 4.5, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (shape === 'QUANTUM_PRIME') {
          ctx.fillStyle = '#DC2626';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(-bodyW / 2 + 2, bodyTopY + 2);
          ctx.lineTo(-bodyW / 2 - 5, -4);
          ctx.lineTo(bodyW / 2 + 5, -4);
          ctx.lineTo(bodyW / 2 - 2, bodyTopY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Sleek Tapered Floating Capsule Aero-Arms with Shoulder Sockets
        const armSwing = r.isMoving
          ? Math.sin(r.stridePhase) * 0.25
          : isProcessingCode
          ? Math.sin(animTimeRef.current * 14) * 0.18
          : Math.sin(animTimeRef.current * 3) * 0.08;
        const leftArmAngle = curVictory || r.isJumping
          ? 2.32 + Math.sin(animTimeRef.current * 14) * 0.2
          : r.actionPulse > 0.1
          ? 1.15 + Math.sin(animTimeRef.current * 18) * 0.16
          : r.isMoving
          ? 0.65 + armSwing
          : 0.26 + armSwing;
        const rightArmAngle = curVictory || r.isJumping
          ? -2.32 - Math.sin(animTimeRef.current * 14) * 0.2
          : isProcessingCode
          ? -1.1 + Math.sin(animTimeRef.current * 12) * 0.2
          : r.actionPulse > 0.1
          ? -1.15
          : r.isMoving
          ? -0.65 + armSwing
          : -0.26 + armSwing;

        const drawAeroCapsuleArm = (hoverX: number, hoverY: number, armRot: number, isLeft: boolean) => {
          // Dark Ball-Joint Shoulder Socket
          ctx.beginPath();
          ctx.arc(hoverX + (isLeft ? 1.2 : -1.2), hoverY, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = '#0F172A';
          ctx.fill();

          ctx.save();
          ctx.translate(hoverX, hoverY);
          ctx.rotate(armRot);
          ctx.beginPath();
          ctx.ellipse(0, 5.2, 3.1, 6.2, 0, 0, Math.PI * 2);
          ctx.fillStyle = curSkin.shellLightColor;
          ctx.fill();
          ctx.strokeStyle = curSkin.primaryColor;
          ctx.lineWidth = 1;
          ctx.stroke();

          // Luminous cyan edge accent stripe on flipper
          ctx.beginPath();
          ctx.moveTo(isLeft ? -1.4 : 1.4, 2.6);
          ctx.lineTo(isLeft ? -1.2 : 1.2, 7.6);
          ctx.strokeStyle = curSkin.visorColor;
          ctx.lineWidth = 1.25;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        };

        drawAeroCapsuleArm(-bodyW / 2 - 1.2, bodyTopY + 4.5, leftArmAngle, true);
        drawAeroCapsuleArm(bodyW / 2 + 1.2, bodyTopY + 4.5, rightArmAngle, false);

        // Dark Glossy Thruster Bowl at Bottom Tip of Hover Pod
        ctx.beginPath();
        ctx.ellipse(0, -8.5, 6.6, 2.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#091124';
        ctx.fill();
        ctx.strokeStyle = curSkin.visorColor;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Sleek 3D Glossy Porcelain Tapered Hover-Pod Torso
        const torsoLightX = -bodyW * 0.24 + screenLookX * 3;
        const torsoGrad = ctx.createRadialGradient(torsoLightX, bodyTopY + 4, 2, 0, bodyTopY + 9, 17);
        torsoGrad.addColorStop(0, '#FFFFFF');
        torsoGrad.addColorStop(0.3, curSkin.shellLightColor);
        torsoGrad.addColorStop(0.72, curSkin.primaryColor);
        torsoGrad.addColorStop(1, curSkin.secondaryColor);

        ctx.beginPath();
        ctx.moveTo(-bodyW / 2 + 2.5, bodyTopY + 1);
        ctx.quadraticCurveTo(0, bodyTopY - 1.5, bodyW / 2 - 2.5, bodyTopY + 1);
        ctx.bezierCurveTo(bodyW / 2 + 0.5, bodyTopY + 7.5, bodyW / 2 - 2.5, -8.5, 0, -8.5);
        ctx.bezierCurveTo(-bodyW / 2 + 2.5, -8.5, -bodyW / 2 - 0.5, bodyTopY + 7.5, -bodyW / 2 + 2.5, bodyTopY + 1);
        ctx.closePath();
        ctx.fillStyle = torsoGrad;
        ctx.fill();
        ctx.strokeStyle = curVictory
          ? '#FDE68A'
          : isProcessingCode
          ? curSkin.accentColor
          : curSkin.shellLightColor;
        ctx.lineWidth = 1.35;
        ctx.stroke();

        // Cute Neko Bell Collar OR Standard Collar
        if (shape === 'NEKO_BOT') {
          ctx.fillStyle = '#EC4899';
          ctx.fillRect(-6, bodyTopY - 0.5, 12, 2.6);
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(0, bodyTopY + 2.5, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'DINO_MECHA') {
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.ellipse(0, bodyTopY + 8, 6.5, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Belly Gem / Emblems
        if (isRearView) {
          drawJetpackAssembly(true);
        } else if (shape !== 'DINO_MECHA') {
          const chestX = parallaxX * 0.65;
          ctx.save();
          ctx.translate(chestX, 0);
          if (isProcessingCode) {
            ctx.beginPath();
            drawRoundRect(ctx, -6, bodyTopY + 6, 12, 4.4, 2.2);
            ctx.fillStyle = '#091124';
            ctx.fill();
            ctx.strokeStyle = curSkin.accentColor;
            ctx.lineWidth = 0.9;
            ctx.stroke();
            const activeLed = Math.floor(animTimeRef.current * 9) % 3;
            for (let led = 0; led < 3; led++) {
              ctx.fillStyle = led === activeLed ? curSkin.accentColor : curSkin.visorColor;
              ctx.beginPath();
              ctx.arc(-3 + led * 3, bodyTopY + 8.2, 1.1, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (shape === 'HOLODRONE_JET' || shape === 'NEKO_BOT') {
            ctx.fillStyle = '#EC4899';
            ctx.beginPath();
            ctx.arc(-1.8, bodyTopY + 7.5, 2, 0, Math.PI * 2);
            ctx.arc(1.8, bodyTopY + 7.5, 2, 0, Math.PI * 2);
            ctx.lineTo(0, bodyTopY + 11.2);
            ctx.fill();
          } else if (shape === 'QUANTUM_PRIME' || shape === 'GALAXY_BUNNY') {
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.arc(0, bodyTopY + 8.2, 2.8, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(0, bodyTopY + 8.2, 3.2, 0, Math.PI * 2);
            ctx.fillStyle = '#091124';
            ctx.fill();
            ctx.strokeStyle = curSkin.accentColor;
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, bodyTopY + 8.2, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = isHappyFace ? '#34D399' : curSkin.visorColor;
            ctx.fill();
          }
          ctx.restore();
        }

        // Big Plump Kawaii Marshmallow Chibi Head
        const headBobLag = r.isMoving ? Math.sin(r.stridePhase * 2) * -0.9 : Math.sin(animTimeRef.current * 3.8 - 0.5) * 0.8;
        const curiousTilt = curThinking
          ? Math.sin(animTimeRef.current * 4.5) * 0.1
          : !r.isMoving && !curVictory
          ? Math.sin(animTimeRef.current * 1.7) * 0.045
          : 0;

        const headW = 31.5;
        const headH = 24;
        const headY = bodyTopY - headH - 1.5;

        ctx.save();
        ctx.translate(0, headBobLag);
        ctx.rotate(curiousTilt);

        const helmetLightX = -headW * 0.22 + screenLookX * 4;
        const helmetGrad = ctx.createRadialGradient(helmetLightX, headY + 6, 2.5, 0, headY + 11, 20);
        helmetGrad.addColorStop(0, '#FFFFFF');
        helmetGrad.addColorStop(0.24, curSkin.shellLightColor);
        helmetGrad.addColorStop(0.66, curSkin.primaryColor);
        helmetGrad.addColorStop(1, curSkin.secondaryColor);

        // Back-of-head Character Ears / Spikes / Frog Optics (3D Iso)
        if (shape === 'PULSE_AUDIO') {
          ctx.beginPath();
          ctx.arc(0, headY + 11, headW / 2 + 2.2, Math.PI * 1.02, Math.PI * 1.98);
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 3.6;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.fillStyle = '#1E293B';
          ctx.strokeStyle = curSkin.accentColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-13, headY + 2);
          ctx.lineTo(-14, headY - 7);
          ctx.lineTo(-6, headY - 1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(13, headY + 2);
          ctx.lineTo(14, headY - 7);
          ctx.lineTo(6, headY - 1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (shape === 'NEKO_BOT') {
          ctx.fillStyle = curSkin.primaryColor;
          ctx.strokeStyle = curSkin.shellLightColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-14, headY + 5);
          ctx.lineTo(-15, headY - 7);
          ctx.lineTo(-6, headY + 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(14, headY + 5);
          ctx.lineTo(15, headY - 7);
          ctx.lineTo(6, headY + 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(-11.5, headY - 1.2, 2, 0, Math.PI * 2);
          ctx.arc(11.5, headY - 1.2, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'HOLODRONE_JET') {
          ctx.fillStyle = curSkin.primaryColor;
          ctx.strokeStyle = curSkin.shellLightColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(-11, headY - 4, 4.2, 8.5, -0.35, 0, Math.PI * 2);
          ctx.ellipse(11, headY - 4, 4.2, 8.5, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.ellipse(-11, headY - 3, 2.1, 5.2, -0.35, 0, Math.PI * 2);
          ctx.ellipse(11, headY - 3, 2.1, 5.2, 0.35, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'GALAXY_BUNNY') {
          ctx.fillStyle = curSkin.primaryColor;
          ctx.strokeStyle = '#A5B4FC';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(-7, headY - 6, 3.6, 9, -0.18, 0, Math.PI * 2);
          ctx.ellipse(7, headY - 6, 3.6, 9, 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(-8.5, headY - 13, 2.4, 0, Math.PI * 2);
          ctx.arc(8.5, headY - 13, 2.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === 'DINO_MECHA') {
          ctx.fillStyle = '#84CC16';
          ctx.strokeStyle = '#ECFCCB';
          ctx.lineWidth = 1;
          [
            { x: -6, h: 6 },
            { x: 0, h: 8 },
            { x: 6, h: 6 },
          ].forEach((sp) => {
            ctx.beginPath();
            ctx.moveTo(sp.x - 3, headY + 1);
            ctx.lineTo(sp.x, headY - sp.h);
            ctx.lineTo(sp.x + 3, headY + 1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          });
        } else if (shape === 'ORBITAL_SAT') {
          ctx.fillStyle = curSkin.primaryColor;
          ctx.strokeStyle = curSkin.shellLightColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(-8.5, headY + 1, 5.2, 0, Math.PI * 2);
          ctx.arc(8.5, headY + 1, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#A3E635';
          ctx.beginPath();
          ctx.arc(-8.5, headY + 0.5, 2.5, 0, Math.PI * 2);
          ctx.arc(8.5, headY + 0.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (!eqHeadgear && shape === 'AERO_POD') {
          const antSway = Math.sin(animTimeRef.current * 5.5) * 1.6 - directionalLean * 14;
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, headY - 1);
          ctx.quadraticCurveTo(antSway * 0.5, headY - 5, antSway, headY - 8.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(antSway, headY - 9.2, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = curThinking ? '#E879F9' : curSkin.accentColor;
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }

        // Plush Rounded Marshmallow Helmet Shell (Iso)
        ctx.beginPath();
        drawRoundRect(ctx, -headW / 2, headY, headW, headH, 12);
        ctx.fillStyle = helmetGrad;
        ctx.fill();
        ctx.strokeStyle = curVictory
          ? '#FDE68A'
          : curThinking
          ? '#C084FC'
          : curSkin.shellLightColor;
        ctx.lineWidth = 1.65;
        ctx.stroke();

        // Recessed Circular Glowing Ear Discs / Headphones (Signature Reference Silhouette!)
        if (shape === 'PULSE_AUDIO') {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = curSkin.accentColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          drawRoundRect(ctx, -headW / 2 - 3.4, headY + 7.5, 4.6, 9, 2.3);
          drawRoundRect(ctx, headW / 2 - 1.2, headY + 7.5, 4.6, 9, 2.3);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#091124';
          ctx.strokeStyle = curSkin.shellLightColor;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(-headW / 2 - 0.6, headY + 12, 2.5, 4.6, 0, 0, Math.PI * 2);
          ctx.ellipse(headW / 2 + 0.6, headY + 12, 2.5, 4.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = curSkin.visorColor;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(-headW / 2 - 0.7, headY + 12, 1.3, 3.1, 0, 0, Math.PI * 2);
          ctx.ellipse(headW / 2 + 0.7, headY + 12, 1.3, 3.1, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (shape === 'QUANTUM_PRIME' && !eqHeadgear) {
          ctx.fillStyle = '#FBBF24';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-8, headY);
          ctx.lineTo(-9.5, headY - 7);
          ctx.lineTo(-4.5, headY - 3.5);
          ctx.lineTo(0, headY - 9);
          ctx.lineTo(4.5, headY - 3.5);
          ctx.lineTo(9.5, headY - 7);
          ctx.lineTo(8, headY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // === EQUIPPED SHOP HEADGEAR ITEMS (All 6 in 3D Iso) ===
        if (eqHeadgear === 'HEAD_PROPELLER_CAP') {
          ctx.fillStyle = '#3B82F6';
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(0, headY + 1, 9.5, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          const propScale = Math.cos(animTimeRef.current * 24);
          ctx.beginPath();
          ctx.ellipse(0, headY - 10, Math.max(2, Math.abs(propScale) * 10), 1.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(0, headY - 10, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (eqHeadgear === 'HEAD_WIZARD_HAT') {
          ctx.fillStyle = '#312E81';
          ctx.strokeStyle = '#818CF8';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, headY + 0.5, 13.5, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#4338CA';
          ctx.beginPath();
          ctx.moveTo(-8, headY);
          ctx.lineTo(2, headY - 14);
          ctx.lineTo(8, headY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(2, headY - 14, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (eqHeadgear === 'HEAD_NEKO_TECH') {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = '#F472B6';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-headW / 2 + 2.5, headY + 4);
          ctx.lineTo(-headW / 2 + 1, headY - 8);
          ctx.lineTo(-headW / 2 + 9.5, headY - 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(headW / 2 - 2.5, headY + 4);
          ctx.lineTo(headW / 2 - 1, headY - 8);
          ctx.lineTo(headW / 2 - 9.5, headY - 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#F472B6';
          ctx.beginPath();
          ctx.arc(-headW / 2 + 3.5, headY - 2.5, 1.3, 0, Math.PI * 2);
          ctx.arc(headW / 2 - 3.5, headY - 2.5, 1.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (eqHeadgear === 'HEAD_CROWN_GOLD') {
          ctx.fillStyle = '#FBBF24';
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-8, headY);
          ctx.lineTo(-9.5, headY - 8);
          ctx.lineTo(-4.5, headY - 4);
          ctx.lineTo(0, headY - 10);
          ctx.lineTo(4.5, headY - 4);
          ctx.lineTo(9.5, headY - 8);
          ctx.lineTo(8, headY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#22D3EE';
          ctx.beginPath();
          ctx.arc(0, headY - 3.5, 1.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (eqHeadgear === 'HEAD_MECHA_HORNS') {
          ctx.fillStyle = '#DC2626';
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-1, headY + 0.5);
          ctx.lineTo(-14.5, headY - 10);
          ctx.lineTo(-8, headY - 1.5);
          ctx.lineTo(0, headY + 1.8);
          ctx.lineTo(8, headY - 1.5);
          ctx.lineTo(14.5, headY - 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(0, headY - 0.5, 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (eqHeadgear === 'HEAD_HALO_QUANTUM') {
          const hAng = animTimeRef.current * 2.8;
          ctx.strokeStyle = '#A855F7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, headY - 6.5, 11.5, 3.2, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(Math.cos(hAng) * 11.5, headY - 6.5 + Math.sin(hAng) * 3.2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crown Specular Highlight
        ctx.beginPath();
        ctx.moveTo(-9 + screenLookX * 2, headY + 3.2);
        ctx.quadraticCurveTo(-2 + screenLookX * 2, headY + 0.6, 6 + screenLookX * 2, headY + 1.4);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.stroke();

        if (isRearView) {
          const rearCenterX = -screenLookX * 3.5;
          ctx.beginPath();
          drawRoundRect(ctx, rearCenterX - 7, headY + 4.5, 14, headH - 9, 5);
          ctx.fillStyle = '#0F172A';
          ctx.fill();
          ctx.strokeStyle = curSkin.secondaryColor;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        } else {
          // Wraparound Kawaii Glossy Obsidian Visor
          const visorShiftX = parallaxX * 0.85;
          const visorW = headW - 4.8 - Math.abs(screenLookX) * 2.2;
          ctx.save();
          ctx.translate(visorShiftX, 0);

          ctx.beginPath();
          drawRoundRect(ctx, -visorW / 2, headY + 3.2, visorW, headH - 5.5, 9.5);
          ctx.fillStyle = '#050914';
          ctx.fill();
          ctx.strokeStyle = isProcessingCode ? curSkin.accentColor : curSkin.secondaryColor;
          ctx.lineWidth = 1.15;
          ctx.stroke();

          if (isProcessingCode) {
            const scanRatio = (Math.sin(animTimeRef.current * 8.5) + 1) * 0.5;
            const scanX = -visorW / 2 + 2.5 + scanRatio * (visorW - 9);
            ctx.fillStyle = curThinking ? 'rgba(232, 121, 249, 0.28)' : 'rgba(56, 189, 248, 0.26)';
            ctx.fillRect(scanX, headY + 4.5, 4, headH - 8);
          }

          ctx.beginPath();
          ctx.moveTo(-visorW / 2 + 3.2, headY + 5);
          ctx.lineTo(-visorW / 2 + 7.5, headY + 4.5);
          ctx.lineTo(-visorW / 2 + 4.2, headY + headH - 4.5);
          ctx.lineTo(-visorW / 2 + 1.8, headY + headH - 5.5);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
          ctx.fill();

          const thinkingScanOffset = isProcessingCode ? Math.sin(animTimeRef.current * 10) * 1.4 : 0;
          const eyeXCenter = screenLookX * 1.4 + thinkingScanOffset;

          // Rosy Kawaii Cheeks
          ctx.fillStyle =
            shape === 'HOLODRONE_JET' || shape === 'NEKO_BOT'
              ? 'rgba(244, 114, 182, 0.72)'
              : 'rgba(251, 113, 133, 0.65)';
          ctx.beginPath();
          ctx.ellipse(eyeXCenter - 8.2, headY + 15.6, 2.5, 1.35, 0, 0, Math.PI * 2);
          ctx.ellipse(eyeXCenter + 8.2, headY + 15.6, 2.5, 1.35, 0, 0, Math.PI * 2);
          ctx.fill();

          r.blinkTimer -= dt;
          if (r.blinkTimer <= 0) {
            r.isBlinking = true;
            if (r.blinkTimer <= -0.14) {
              r.isBlinking = false;
              r.blinkTimer = 2.4 + Math.random() * 2.2;
            }
          }

          if (isHappyFace) {
            ctx.strokeStyle = curSkin.visorColor;
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(eyeXCenter - 5.2, headY + 13.5, 3.4, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(eyeXCenter + 5.2, headY + 13.5, 3.4, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(eyeXCenter, headY + 15.2, 2.4, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
          } else if (r.isJumping) {
            // Excited '> <' eyes when leaping!
            ctx.strokeStyle = curSkin.visorColor;
            ctx.lineWidth = 2.1;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(eyeXCenter - 7.5, headY + 9.4);
            ctx.lineTo(eyeXCenter - 3.2, headY + 11.8);
            ctx.lineTo(eyeXCenter - 7.5, headY + 14.2);
            ctx.moveTo(eyeXCenter + 7.5, headY + 9.4);
            ctx.lineTo(eyeXCenter + 3.2, headY + 11.8);
            ctx.lineTo(eyeXCenter + 7.5, headY + 14.2);
            ctx.stroke();
          } else if (curErrorTile || (curBatteryLevel !== null && curBatteryLevel <= 1)) {
            // Shocked wide round eyes!
            ctx.fillStyle = curSkin.visorColor;
            ctx.beginPath();
            ctx.ellipse(eyeXCenter - 5.2, headY + 11.4, 3.5, 3.8, 0, 0, Math.PI * 2);
            ctx.ellipse(eyeXCenter + 5.2, headY + 11.4, 3.5, 3.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = curSkin.visorColor;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(eyeXCenter, headY + 16.5, 1.8, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
          } else if (curThinking) {
            const thinkEyeColor = Math.sin(animTimeRef.current * 12) > 0 ? '#E879F9' : '#38BDF8';
            ctx.fillStyle = thinkEyeColor;
            ctx.beginPath();
            ctx.ellipse(eyeXCenter - 5.1, headY + 11.4, 3.3, 2.5, -0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(eyeXCenter + 5.1, headY + 11.4, 3.3, 3.1, 0.12, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(eyeXCenter - 6.0, headY + 10.3, 1.15, 0, Math.PI * 2);
            ctx.arc(eyeXCenter + 4.2, headY + 10.1, 1.25, 0, Math.PI * 2);
            ctx.fill();
          } else if (r.isBlinking) {
            ctx.strokeStyle = curSkin.visorColor;
            ctx.lineWidth = 1.7;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(eyeXCenter - 7.5, headY + 12);
            ctx.lineTo(eyeXCenter - 2.8, headY + 12);
            ctx.moveTo(eyeXCenter + 2.8, headY + 12);
            ctx.lineTo(eyeXCenter + 7.5, headY + 12);
            ctx.stroke();
          } else {
            const eyeColor = isProcessingCode ? curSkin.accentColor : curSkin.visorColor;
            ctx.fillStyle = eyeColor;
            ctx.beginPath();
            drawRoundRect(ctx, eyeXCenter - 8.4, headY + 8.1, 6.4, 6.8, 3.2);
            drawRoundRect(ctx, eyeXCenter + 2.0, headY + 8.1, 6.4, 6.8, 3.2);
            ctx.fill();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(eyeXCenter - 6.3, headY + 10.0, 1.25, 0, Math.PI * 2);
            ctx.arc(eyeXCenter + 4.1, headY + 10.0, 1.25, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.restore(); // End independent head transform

        // Equipped Companion: Prism Crystal Shield Barrier around Robot
        if (eqCompanion === 'SHIELD_PRISM') {
          const pPulse = 0.25 + Math.sin(animTimeRef.current * 4) * 0.08;
          ctx.save();
          ctx.translate(0, bodyTopY + 2);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i * Math.PI) / 3 + animTimeRef.current * 0.6;
            const px = Math.cos(a) * 24;
            const py = Math.sin(a) * 26;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(45, 212, 191, ${pPulse * 0.3})`;
          ctx.fill();
          ctx.strokeStyle = 'rgba(45, 212, 191, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        }

        // Equipped Companions: Mini-Drone Starbot OR Mochi Mini Robo-Kitty!
        if (eqCompanion === 'PET_STARBOT' || eqCompanion === 'PET_MINI_CAT') {
          const petBob = Math.sin(animTimeRef.current * 4.5) * 3;
          const petX = 21.5;
          const petY = headY + 2 + petBob;
          ctx.save();
          ctx.translate(petX, petY);
          if (eqCompanion === 'PET_MINI_CAT') {
            ctx.fillStyle = '#DDD6FE';
            ctx.strokeStyle = '#F472B6';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(-4, -3);
            ctx.lineTo(-5, -7.5);
            ctx.lineTo(-1, -4.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(4, -3);
            ctx.lineTo(5, -7.5);
            ctx.lineTo(1, -4.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#FAF5FF';
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.8, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            drawRoundRect(ctx, -4.2, -2.5, 8.4, 4.5, 2);
            ctx.fill();

            ctx.fillStyle = '#F472B6';
            ctx.beginPath();
            ctx.arc(-1.8, -0.3, 1, 0, Math.PI * 2);
            ctx.arc(1.8, -0.3, 1, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.moveTo(-2, 4.5);
            ctx.lineTo(0, 8.5);
            ctx.lineTo(2, 4.5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#1E293B';
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#050914';
            ctx.beginPath();
            drawRoundRect(ctx, -3.6, -2, 7.2, 3.6, 1.5);
            ctx.fill();
            ctx.fillStyle = '#38BDF8';
            ctx.beginPath();
            ctx.arc(-1.5, -0.2, 0.9, 0, Math.PI * 2);
            ctx.arc(1.5, -0.2, 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Wireless Command Signal Waves curving above Head when processing
        if (isProcessingCode) {
          const waveProgress = (animTimeRef.current * 2.2) % 1;
          const waveOriginY = shape === 'QUANTUM_PRIME' || shape === 'ORBITAL_SAT' || shape === 'GALAXY_BUNNY' || eqHeadgear ? headY - 9 : headY - 2;
          ctx.save();
          ctx.strokeStyle = curThinking ? '#E879F9' : curSkin.accentColor;
          ctx.globalAlpha = Math.max(0.15, 1 - waveProgress);
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, waveOriginY, 7 + waveProgress * 7, Math.PI * 1.22, Math.PI * 1.78);
          ctx.stroke();

          ctx.strokeStyle = curSkin.visorColor;
          ctx.globalAlpha = Math.max(0.1, (1 - waveProgress) * 0.75);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, waveOriginY, 10 + waveProgress * 9, Math.PI * 1.25, Math.PI * 1.75);
          ctx.stroke();
          ctx.restore();

          if (curThinking) {
            ctx.save();
            ctx.translate(0, waveOriginY - 8);
            ctx.rotate(animTimeRef.current * 6.5);
            ctx.beginPath();
            ctx.arc(0, 0, 5.2, 0, Math.PI * 1.25);
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 1.6;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
          }
        }

        // Floating Micro Command Hologram Badge when a code step triggers
        if (r.commandPulse > 0.12 && r.commandLabel && !curVictory && !curThinking) {
          const popProgress = 1 - r.commandPulse;
          const badgeY = headY - (shape === 'QUANTUM_PRIME' || shape === 'ORBITAL_SAT' || shape === 'GALAXY_BUNNY' ? 21 : 17) - popProgress * 10;
          ctx.save();
          ctx.globalAlpha = Math.min(1, r.commandPulse * 1.4);
          ctx.beginPath();
          drawRoundRect(ctx, -11, badgeY - 7, 22, 13, 5);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.fill();
          ctx.strokeStyle = curSkin.accentColor;
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.fillStyle = curSkin.shellLightColor;
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(r.commandLabel, 0, badgeY - 0.5);
          ctx.restore();
        }

        // Floating Thought Bubble + Loading Indicator above 3D robot when thinking
        if (curThinking) {
          const floatOffset = Math.sin(animTimeRef.current * 6) * 1.5;
          const bubbleY = headY - (shape === 'QUANTUM_PRIME' || shape === 'ORBITAL_SAT' || shape === 'GALAXY_BUNNY' ? 34 : 30) + floatOffset;

          ctx.fillStyle = 'rgba(192, 132, 252, 0.9)';
          ctx.beginPath();
          ctx.arc(5, bubbleY + 13, 1.4, 0, Math.PI * 2);
          ctx.arc(8, bubbleY + 9, 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          drawRoundRect(ctx, -16, bubbleY - 8, 34, 15, 7);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
          ctx.fill();
          ctx.strokeStyle = '#C084FC';
          ctx.lineWidth = 1.4;
          ctx.stroke();

          const isBranchLogic =
            curActiveAction === 'IF_VAR' ||
            curActiveAction === 'IF_COLOR' ||
            curActiveAction === 'IF_OBSTACLE';
          ctx.save();
          ctx.translate(-8.5, bubbleY - 0.5);
          ctx.rotate(animTimeRef.current * 7);
          ctx.beginPath();
          ctx.arc(0, 0, 3.6, 0, Math.PI * 1.35);
          ctx.strokeStyle = isBranchLogic ? '#F59E0B' : '#38BDF8';
          ctx.lineWidth = 1.6;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();

          for (let d = 0; d < 3; d++) {
            const dotWave = Math.sin(animTimeRef.current * 10 - d * 1.1);
            const dotY = bubbleY - 0.5 - Math.max(0, dotWave) * 2.2;
            ctx.beginPath();
            ctx.arc(0 + d * 5, dotY, 1.6, 0, Math.PI * 2);
            ctx.fillStyle = d === 0 ? '#38BDF8' : d === 1 ? '#E879F9' : '#A855F7';
            ctx.fill();
          }
        } else if (!curVictory && (curBatteryLevel !== null && curBatteryLevel <= 1 || curErrorTile || (r.actionPulse > 0.2 && (r.lastActionType === 'COLLECT' || r.lastActionType === 'SWITCH')))) {
          // Micro Expression Reaction Bubble
          const reactY = headY - (shape === 'QUANTUM_PRIME' || shape === 'ORBITAL_SAT' || shape === 'GALAXY_BUNNY' ? 31 : 27) + Math.sin(animTimeRef.current * 7) * 1.5;
          const isAlert = Boolean(curErrorTile) || (curBatteryLevel !== null && curBatteryLevel <= 1);
          const glyph = curErrorTile
            ? '!'
            : curBatteryLevel !== null && curBatteryLevel <= 1
            ? '⚡'
            : r.lastActionType === 'COLLECT'
            ? '★'
            : '✓';
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, reactY, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = isAlert ? 'rgba(127, 29, 29, 0.94)' : 'rgba(15, 23, 42, 0.94)';
          ctx.fill();
          ctx.strokeStyle = curErrorTile ? '#FB7185' : isAlert ? '#FBBF24' : '#34D399';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = curErrorTile ? '#FDA4AF' : isAlert ? '#FDE047' : '#6EE7B7';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(glyph, 0, reactY + 0.5);
          ctx.restore();
        }

        ctx.restore();
      };

      // 3. Render all sorted world items
      for (const item of items) {
        const screen = toScreen(item.gx, item.gy, item.gh);
        if (item.type === 'tile' && item.data) {
          drawTile(screen.x, screen.y, item.gh, item.data, item.gx, item.gy);
        } else if (item.type === 'crate') {
          drawCrate(screen.x, screen.y);
        } else if (item.type === 'crystal') {
          drawCrystal(screen.x, screen.y);
        } else if (item.type === 'robot') {
          drawRobot(screen.x, screen.y);
        }
      }

      // 3b. Live Ghost Path Preview while building blocks (toggleable, hidden during active playback/victory)
      if (curShowGhostPath && !curSimulating && !curVictory && curGhostPath && curGhostPath.points.length > 0) {
        const pts = curGhostPath.points;
        const screenPts = pts.map((pt) => toScreen(pt.x, pt.y, pt.height));
        const hasFailEnd = pts[pts.length - 1]?.status === 'FAIL' || Boolean(curGhostPath.failureCoord);

        ctx.save();
        const portalJumps: Array<{ from: { x: number; y: number }; to: { x: number; y: number } }> = [];
        if (screenPts.length > 1) {
          ctx.beginPath();
          screenPts.forEach((sp, i) => {
            const sy = curPerspective === 'ISO' ? sp.y - 2 : sp.y;
            if (i === 0) {
              ctx.moveTo(sp.x, sy);
            } else {
              const prevPt = pts[i - 1];
              const currPt = pts[i];
              const isTeleportJump =
                Math.abs(currPt.x - prevPt.x) + Math.abs(currPt.y - prevPt.y) > 1;
              if (isTeleportJump) {
                const prevSp = screenPts[i - 1];
                const prevSy = curPerspective === 'ISO' ? prevSp.y - 2 : prevSp.y;
                portalJumps.push({
                  from: { x: prevSp.x, y: prevSy },
                  to: { x: sp.x, y: sy },
                });
                ctx.moveTo(sp.x, sy);
              } else {
                ctx.lineTo(sp.x, sy);
              }
            }
          });
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = -(animTimeRef.current * 18) % 22;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = curGhostPath.success
            ? 'rgba(52, 211, 153, 0.56)'
            : hasFailEnd
            ? 'rgba(251, 113, 133, 0.54)'
            : 'rgba(34, 211, 238, 0.52)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Violet teleport ring markers on portal entry & exit waypoints
        for (const jump of portalJumps) {
          for (const endpt of [jump.from, jump.to]) {
            ctx.beginPath();
            ctx.arc(endpt.x, endpt.y, 6, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
            ctx.fill();
            ctx.strokeStyle = '#C084FC';
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }

        // Waypoint dots
        for (let i = 1; i < screenPts.length - 1; i++) {
          const sp = screenPts[i];
          const sy = curPerspective === 'ISO' ? sp.y - 2 : sp.y;
          ctx.beginPath();
          ctx.arc(sp.x, sy, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = curGhostPath.success
            ? 'rgba(110, 231, 183, 0.85)'
            : 'rgba(103, 232, 249, 0.85)';
          ctx.fill();
        }

        // End-of-preview badge (either checkmark/ring if reaches goal, or directional arrow / mini warning)
        const lastPt = pts[pts.length - 1];
        const lastSp = screenPts[screenPts.length - 1];
        const endY = curPerspective === 'ISO' ? lastSp.y - 2 : lastSp.y;
        const pulseScale = 1 + Math.sin(animTimeRef.current * 4.5) * 0.12;

        if (lastPt.status === 'FAIL') {
          ctx.beginPath();
          ctx.arc(lastSp.x, endY, 7 * pulseScale, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
          ctx.fill();
          ctx.strokeStyle = '#FDA4AF';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(lastSp.x, endY, (curGhostPath.success ? 8.5 : 6.5) * pulseScale, 0, Math.PI * 2);
          ctx.fillStyle = curGhostPath.success
            ? 'rgba(16, 185, 129, 0.28)'
            : 'rgba(34, 211, 238, 0.22)';
          ctx.fill();
          ctx.strokeStyle = curGhostPath.success ? '#6EE7B7' : '#67E8F9';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Small ghost direction chevron inside endpoint circle
          const dirAngle = DIR_ANGLES[lastPt.dir];
          let screenArrowAngle = dirAngle;
          if (curPerspective === 'ISO') {
            const vec =
              lastPt.dir === 'EAST'
                ? { dx: 1, dy: 0 }
                : lastPt.dir === 'WEST'
                ? { dx: -1, dy: 0 }
                : lastPt.dir === 'SOUTH'
                ? { dx: 0, dy: 1 }
                : { dx: 0, dy: -1 };
            const p0 = toScreen(lastPt.x, lastPt.y, lastPt.height);
            const p1 = toScreen(lastPt.x + vec.dx, lastPt.y + vec.dy, lastPt.height);
            screenArrowAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
          }
          ctx.save();
          ctx.translate(lastSp.x, endY);
          ctx.rotate(screenArrowAngle);
          ctx.beginPath();
          ctx.moveTo(4.5, 0);
          ctx.lineTo(-3, -3.5);
          ctx.lineTo(-1.5, 0);
          ctx.lineTo(-3, 3.5);
          ctx.closePath();
          ctx.fillStyle = curGhostPath.success ? '#A7F3D0' : '#E0F2FE';
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 3c. Pulsing Error Tile Highlight on Canvas when a run stops at an obstacle/hazard/void
      if (!curVictory && curErrorTile) {
        const errTile = curTiles[curErrorTile.y]?.[curErrorTile.x];
        const errH = errTile ? errTile.height : 0;
        const errScreen = toScreen(curErrorTile.x, curErrorTile.y, errH);
        const pulse = (Math.sin(animTimeRef.current * 6.5) + 1) * 0.5;

        ctx.save();
        if (curPerspective === 'TOP_DOWN') {
          const half = (topDownTileSize - 4) / 2;
          ctx.beginPath();
          drawRoundRect(ctx, errScreen.x - half, errScreen.y - half, half * 2, half * 2, 8);
          ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + pulse * 0.14})`;
          ctx.fill();
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2.5 + pulse * 1.2;
          ctx.stroke();
        } else {
          const w2 = tileW / 2;
          const h2 = tileH / 2;
          ctx.beginPath();
          ctx.moveTo(errScreen.x, errScreen.y - h2);
          ctx.lineTo(errScreen.x + w2, errScreen.y);
          ctx.lineTo(errScreen.x, errScreen.y + h2);
          ctx.lineTo(errScreen.x - w2, errScreen.y);
          ctx.closePath();
          ctx.fillStyle = `rgba(244, 63, 94, ${0.22 + pulse * 0.16})`;
          ctx.fill();
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 2.5 + pulse * 1.2;
          ctx.stroke();
        }

        // Crisp floating X marker above failing tile
        const markerY = errScreen.y - (curPerspective === 'ISO' ? 14 : 0) - pulse * 3;
        ctx.beginPath();
        ctx.arc(errScreen.x, markerY, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#E11D48';
        ctx.fill();
        ctx.strokeStyle = '#FFE4E6';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(errScreen.x - 3.5, markerY - 3.5);
        ctx.lineTo(errScreen.x + 3.5, markerY + 3.5);
        ctx.moveTo(errScreen.x + 3.5, markerY - 3.5);
        ctx.lineTo(errScreen.x - 3.5, markerY + 3.5);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 3d. Intuitive Next-Step Preview Reticle in front of Odibot (walkable vs Jump vs Blocked)
      if (!curSimulating && !curVictory) {
        const dirVec =
          curRobotState.dir === 'EAST'
            ? { dx: 1, dy: 0 }
            : curRobotState.dir === 'WEST'
            ? { dx: -1, dy: 0 }
            : curRobotState.dir === 'SOUTH'
            ? { dx: 0, dy: 1 }
            : { dx: 0, dy: -1 };
        const nx = curRobotState.x + dirVec.dx;
        const ny = curRobotState.y + dirVec.dy;
        const aheadTile = curTiles[ny]?.[nx];

        if (aheadTile && aheadTile.type !== 'EMPTY') {
          const aheadScreen = toScreen(nx, ny, aheadTile.height);
          const hDiff = aheadTile.height - curRobotState.height;
          const isBlocked =
            aheadTile.hasCrate ||
            (aheadTile.type === 'HAZARD' && aheadTile.isHazardActive) ||
            Math.abs(hDiff) > 1;
          const isJumpStep = !isBlocked && Math.abs(hDiff) === 1;
          const pulse = (Math.sin(animTimeRef.current * 4.2) + 1) * 0.5;

          const reticleColor = isBlocked
            ? '#FB7185'
            : isJumpStep
            ? '#FBBF24'
            : '#34D399';
          const reticleFill = isBlocked
            ? `rgba(244, 63, 94, ${0.12 + pulse * 0.08})`
            : isJumpStep
            ? `rgba(251, 191, 36, ${0.14 + pulse * 0.08})`
            : `rgba(52, 211, 153, ${0.12 + pulse * 0.08})`;

          ctx.save();
          if (curPerspective === 'TOP_DOWN') {
            const half = (topDownTileSize - 10) / 2;
            ctx.beginPath();
            drawRoundRect(ctx, aheadScreen.x - half, aheadScreen.y - half, half * 2, half * 2, 7);
            ctx.fillStyle = reticleFill;
            ctx.fill();
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = reticleColor;
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.setLineDash([]);
          } else {
            const w2 = (tileW / 2) * 0.82;
            const h2 = (tileH / 2) * 0.82;
            ctx.beginPath();
            ctx.moveTo(aheadScreen.x, aheadScreen.y - h2);
            ctx.lineTo(aheadScreen.x + w2, aheadScreen.y);
            ctx.lineTo(aheadScreen.x, aheadScreen.y + h2);
            ctx.lineTo(aheadScreen.x - w2, aheadScreen.y);
            ctx.closePath();
            ctx.fillStyle = reticleFill;
            ctx.fill();
            ctx.setLineDash([4, 3]);
            ctx.strokeStyle = reticleColor;
            ctx.lineWidth = 1.7;
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Mini cue icon on next tile so action choice (Maju / Lompat / Terhalang) is obvious
          const cueLabel = isBlocked ? '✕' : isJumpStep ? (hDiff > 0 ? '↑' : '↓') : '•';
          if (isBlocked || isJumpStep) {
            ctx.fillStyle = reticleColor;
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cueLabel, aheadScreen.x, aheadScreen.y - (curPerspective === 'ISO' ? 1 : 0));
          }
          ctx.restore();
        }
      }

      // 3e. Interactive Hover Tile Highlight (front-to-back exact hit test)
      let hoverTooltip: {
        sx: number;
        sy: number;
        gx: number;
        gy: number;
        tile: TileData;
      } | null = null;

      if (pointerHoverRef.current && !isDraggingRef.current) {
        const wx = (pointerHoverRef.current.x - centerX) / effectiveZoom;
        const wy = (pointerHoverRef.current.y - centerY) / effectiveZoom;
        const w2 = tileW / 2;
        const h2 = tileH / 2;

        // Check tile items front-to-back
        for (let i = items.length - 1; i >= 0; i--) {
          const item = items[i];
          if (item.type !== 'tile' || !item.data) continue;
          const s = toScreen(item.gx, item.gy, item.gh);

          let hit = false;
          if (curPerspective === 'TOP_DOWN') {
            const half = (topDownTileSize - 4) / 2;
            hit = Math.abs(wx - s.x) <= half && Math.abs(wy - s.y) <= half;
          } else {
            const diamondDist = Math.abs(wx - s.x) / w2 + Math.abs(wy - s.y) / h2;
            if (diamondDist <= 1.0) {
              hit = true;
            } else {
              const sideH = 17 + item.gh * heightScale;
              if (
                Math.abs(wx - s.x) <= w2 &&
                wy >= s.y &&
                wy <= s.y + h2 * (1 - Math.abs(wx - s.x) / w2) + sideH
              ) {
                hit = true;
              }
            }
          }

          if (hit) {
            // Draw crisp white/biome hover diamond
            ctx.save();
            if (curPerspective === 'TOP_DOWN') {
              const half = (topDownTileSize - 4) / 2;
              ctx.beginPath();
              drawRoundRect(ctx, s.x - half, s.y - half, half * 2, half * 2, 9);
            } else {
              ctx.beginPath();
              ctx.moveTo(s.x, s.y - h2);
              ctx.lineTo(s.x + w2, s.y);
              ctx.lineTo(s.x, s.y + h2);
              ctx.lineTo(s.x - w2, s.y);
              ctx.closePath();
            }
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.fill();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();

            hoverTooltip = {
              sx: centerX + s.x * effectiveZoom,
              sy: centerY + (s.y - (curPerspective === 'ISO' ? 18 : 26)) * effectiveZoom,
              gx: item.gx,
              gy: item.gy,
              tile: item.data,
            };
            break;
          }
        }
      }

      // Restore world camera transform before drawing screen-space tooltip, fireworks & confetti
      ctx.restore();

      // Draw crisp Canvas Hover Tile Inspector Tooltip in screen-space
      if (hoverTooltip) {
        const isEnglish = curUiLanguage === 'en';
        const ht = hoverTooltip.tile;
        let title = isEnglish ? 'Path Tile' : 'Ubin Jalur';
        let hint =
          ht.height > 0
            ? isEnglish
              ? `Height +${ht.height}m · Use Jump`
              : `Tinggi +${ht.height}m · Gunakan Lompat`
            : isEnglish
            ? 'Safe floor · Step forward'
            : 'Jalur aman · Maju 1 langkah';
        let accent = curBiome.accentHex;

        if (ht.type === 'GOAL') {
          title = isEnglish ? 'Finish Flag ★' : 'Target Finish ★';
          hint = isEnglish ? 'Reach this tile to win' : 'Mendarat di sini untuk menang';
          accent = '#FBBF24';
        } else if (ht.hasCrate) {
          title = isEnglish ? 'Pushable Crate' : 'Peti Kayu';
          hint = isEnglish ? 'Use Push Crate ahead' : 'Gunakan balok Dorong Peti';
          accent = '#F59E0B';
        } else if (ht.hasCrystal) {
          title = isEnglish ? 'Energy Crystal 💎' : 'Kristal Energi 💎';
          hint = isEnglish ? 'Step & Collect Crystal' : 'Maju & Ambil Kristal';
          accent = '#22D3EE';
        } else if (ht.type === 'COLOR_BLUE') {
          title = isEnglish ? 'Blue Sensor Tile' : 'Ubin Sensor Biru';
          hint = isEnglish ? 'Triggers If-Color Blue' : 'Memicu syarat Jika Warna Biru';
          accent = '#38BDF8';
        } else if (ht.type === 'COLOR_YELLOW') {
          title = isEnglish ? 'Yellow Sensor Tile' : 'Ubin Sensor Kuning';
          hint = isEnglish ? 'Triggers If-Color Yellow' : 'Memicu syarat Jika Warna Kuning';
          accent = '#FDE047';
        } else if (ht.type === 'SWITCH') {
          title = ht.isSwitchActive
            ? isEnglish
              ? 'Switch (ON)'
              : 'Saklar (AKTIF)'
            : isEnglish
            ? 'P-Switch Button'
            : 'Tombol Saklar';
          hint = isEnglish ? 'Use Toggle Switch here' : 'Gunakan balok Tekan Saklar';
          accent = ht.isSwitchActive ? '#34D399' : '#FBBF24';
        } else if (ht.type === 'HAZARD') {
          title = ht.isHazardActive
            ? isEnglish
              ? 'Active Hazard Spikes'
              : 'Perangkap Duri Aktif'
            : isEnglish
            ? 'Disabled Hazard'
            : 'Perangkap Nonaktif';
          hint = ht.isHazardActive
            ? isEnglish
              ? 'Avoid or disable via Switch'
              : 'Hindari atau matikan lewat Saklar'
            : isEnglish
            ? 'Safe to cross now'
            : 'Sudah aman dilewati';
          accent = ht.isHazardActive ? '#FB7185' : '#94A3B8';
        } else if (ht.type === 'PORTAL') {
          title = isEnglish ? 'Warp Pipe Portal' : 'Pipa Portal';
          hint = isEnglish ? 'Teleports to linked pipe' : 'Teleportasi ke pipa pasangan';
          accent = '#C084FC';
        } else if (ht.type === 'CHARGER') {
          title = ht.isChargerUsed
            ? isEnglish
              ? 'Charger (Used)'
              : 'Pengisi Daya (Terpakai)'
            : isEnglish
            ? 'Energy Charger ⚡'
            : 'Pad Pengisi Daya ⚡';
          hint = isEnglish ? 'Restores robot battery' : 'Mengisi ulang baterai robot';
          accent = '#4ADE80';
        } else if (ht.surprise && !ht.surprise.triggered && !ht.surprise.hidden) {
          title = isEnglish ? 'Mystery Block (?)' : 'Blok Misteri (?)';
          hint = isEnglish ? 'Step here for bonus event' : 'Injak untuk kejutan bonus';
          accent = '#FDE047';
        }

        ctx.save();
        ctx.font = 'bold 11px sans-serif';
        const titleW = ctx.measureText(title).width;
        const coordText = `(${hoverTooltip.gx},${hoverTooltip.gy})`;
        ctx.font = '10px monospace';
        const coordW = ctx.measureText(coordText).width;
        ctx.font = '10px sans-serif';
        const hintW = ctx.measureText(hint).width;

        const boxW = Math.max(titleW + coordW + 26, hintW + 20);
        const boxH = 38;
        const bx = Math.max(8, Math.min(width - boxW - 8, hoverTooltip.sx - boxW / 2));
        const by = Math.max(8, Math.min(height - boxH - 8, hoverTooltip.sy - boxH - 8));

        ctx.beginPath();
        drawRoundRect(ctx, bx, by, boxW, boxH, 8);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Colored left accent bar
        ctx.beginPath();
        drawRoundRect(ctx, bx + 4, by + 6, 3, boxH - 12, 1.5);
        ctx.fillStyle = accent;
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, bx + 11, by + 6);

        ctx.fillStyle = accent;
        ctx.font = '10px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(coordText, bx + boxW - 7, by + 6.5);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(hint, bx + 11, by + 21);
        ctx.restore();
      }

      // 4. Screen-space Fireworks Launcher & Shockwave Rings during Victory
      if (curVictory) {
        fireworkTimerRef.current -= dt;
        const rockets = fireworkRocketsRef.current;
        if (fireworkTimerRef.current <= 0 && rockets.length < 5) {
          fireworkTimerRef.current = 0.42 + Math.random() * 0.35;
          const colorPairs: [string, string][] = [
            ['#F59E0B', '#FDE68A'],
            ['#06B6D4', '#A5F3FC'],
            ['#EC4899', '#F9A8D4'],
            ['#10B981', '#6EE7B7'],
            ['#A855F7', '#D8B4FE'],
          ];
          const [primary, secondary] = colorPairs[Math.floor(Math.random() * colorPairs.length)];
          rockets.push({
            x: width * (0.16 + Math.random() * 0.68),
            y: height * 0.94,
            vx: (Math.random() - 0.5) * 1.6,
            vy: -(6.5 + Math.random() * 3.2),
            targetY: height * (0.18 + Math.random() * 0.34),
            color: primary,
            secondaryColor: secondary,
          });
        }
      }

      // Update & draw rising firework rockets
      const rockets = fireworkRocketsRef.current;
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.x += rk.vx;
        rk.y += rk.vy;
        rk.vy += 0.08;

        // Rising rocket comet head
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = rk.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rk.x, rk.y);
        ctx.lineTo(rk.x - rk.vx * 3, rk.y - rk.vy * 2.5);
        ctx.stroke();
        ctx.restore();

        // Trail spark
        if (Math.random() < 0.6 && particlesRef.current.length < 280) {
          particlesRef.current.push({
            x: rk.x,
            y: rk.y,
            vx: (Math.random() - 0.5) * 0.8,
            vy: 0.6 + Math.random() * 0.8,
            color: rk.secondaryColor,
            size: 1.8,
            alpha: 0.9,
            life: 0,
            maxLife: 14,
            gravity: 0.03,
            drag: 0.96,
            shape: 'circle',
          });
        }

        if (rk.y <= rk.targetY || rk.vy >= -0.5) {
          spawnFireworkBurst(rk.x, rk.y, rk.color, rk.secondaryColor);
          rockets.splice(i, 1);
        }
      }

      // Update & draw firework shockwave rings
      const rings = fireworkRingsRef.current;
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.radius += (ring.maxRadius - ring.radius) * 0.14;
        ring.alpha -= 0.035;
        if (ring.alpha <= 0.02) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Update and render screen-space firework sparks & confetti stars
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        p.vx *= p.drag ?? 0.985;
        p.vy *= p.drag ?? 0.985;
        p.vy += p.gravity ?? 0.08;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);

        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;

        if (p.shape === 'spark') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, p.size * 0.65);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(1, p.size * 0.45), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') {
          ctx.fillStyle = p.color;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.life * 0.12);
          ctx.beginPath();
          const spikes = 4;
          const outerR = p.size;
          const innerR = p.size * 0.42;
          for (let s = 0; s < spikes * 2; s++) {
            const radStar = s % 2 === 0 ? outerR : innerR;
            const angStar = (s * Math.PI) / spikes;
            const sx = Math.cos(angStar) * radStar;
            const sy = Math.sin(angStar) * radStar;
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      if (!is2DPaused()) {
        animationFrameId = requestAnimationFrame(render);
      }
    };

    const scheduleRender = () => {
      if (animationFrameId === null && !is2DPaused()) {
        lastTime = performance.now();
        animationFrameId = requestAnimationFrame(render);
      }
    };

    resumeCanvasLoopRef.current = scheduleRender;

    const handleVisibility = () => {
      if (!document.hidden) {
        scheduleRender();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    scheduleRender();

    return () => {
      resumeCanvasLoopRef.current = null;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (animationFrameId !== null) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, []);

  // Unified Pointer pan & hover handlers (ref-backed for zero React re-renders; 3D uses OrbitControls directly)
  const handlePointerDown = (e: React.PointerEvent) => {
    if (perspectiveMode === '3D') return;
    if (e.target !== canvasRef.current) return;
    isDraggingRef.current = true;
    pointerHoverRef.current = null;
    dragStartRef.current = { x: e.clientX - panRef.current.x, y: e.clientY - panRef.current.y };
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (perspectiveMode === '3D') return;
    if (isDraggingRef.current) {
      pointerHoverRef.current = null;
      panRef.current = {
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      };
      return;
    }

    if (e.target !== canvasRef.current) {
      pointerHoverRef.current = null;
      return;
    }
    const rect = canvasRef.current.getBoundingClientRect();
    pointerHoverRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (perspectiveMode === '3D') return;
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerLeave = () => {
    pointerHoverRef.current = null;
  };

  // Camera toolbar buttons
  const handleZoomIn = () => {
    sounds.playClick();
    if (perspectiveMode === '3D') {
      threeArenaRef.current?.zoomIn();
      return;
    }
    setZoom((z) => Math.min(2.2, +(z + 0.2).toFixed(2)));
  };

  const handleZoomOut = () => {
    sounds.playClick();
    if (perspectiveMode === '3D') {
      threeArenaRef.current?.zoomOut();
      return;
    }
    setZoom((z) => Math.max(0.65, +(z - 0.2).toFixed(2)));
  };

  const handleWheelZoom = (e: React.WheelEvent) => {
    if (perspectiveMode === '3D') return;
    if (e.deltaY === 0) return;
    const step = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => Math.max(0.65, Math.min(2.2, +(z + step).toFixed(2))));
  };

  const handleRotateCamera = () => {
    sounds.playClick();
    if (perspectiveMode === '3D') {
      threeArenaRef.current?.rotate90();
    }
    setRotationAngle((a) => (a + 90) % 360);
  };

  const handleResetView = () => {
    sounds.playClick();
    if (perspectiveMode === '3D') {
      threeArenaRef.current?.resetView();
    }
    setZoom(1);
    panRef.current = { x: 0, y: 0 };
    setRotationAngle(0);
    setFollowRobot(false);
  };

  // Dynamic speech text for Odibot (bilingual ID / EN)
  const isEn = uiLanguage === 'en';
  let speechText = isEn
    ? 'Ready to roll, Captain! Stack code blocks or steer directly with Arrow keys.'
    : 'Siap melangkah, Kapten! Susun balok kode atau gerakkan langsung dengan D-Pad/Panah.';
  if (victoryActive) {
    speechText = isEn
      ? 'HOORAY! Mission accomplished cleanly! Great job!'
      : 'HORE! Misi berhasil diselesaikan dengan sukses! 🎉 Kamu pintar sekali!';
  } else if (autoRunCountdown !== null && autoRunCountdown !== undefined) {
    speechText = isEn
      ? 'Booting thrusters! Odibot will auto-run in 1 second...'
      : '⚡ Menyiapkan mesin! Robot Odibot akan melangkah otomatis dalam 1 detik...';
  } else if (isSimulating) {
    if (activeAction === 'MOVE_FORWARD') speechText = isEn ? 'Stepping forward 1 tile...' : 'Melangkah maju 1 petak...';
    else if (activeAction === 'JUMP') speechText = isEn ? 'Jumping across cliff height!' : 'Lompat mendaki tebing!';
    else if (activeAction === 'TURN_LEFT') speechText = isEn ? 'Turning left 90°...' : 'Putar kiri 90 derajat...';
    else if (activeAction === 'TURN_RIGHT') speechText = isEn ? 'Turning right 90°...' : 'Putar kanan 90 derajat...';
    else if (activeAction === 'COLLECT') speechText = isEn ? 'Collecting energy crystal!' : 'Mengambil kristal energi 💎!';
    else if (activeAction === 'REPEAT') speechText = isEn ? 'Thinking... evaluating Loop block!' : '🤔 Berpikir... memproses perulangan Loop!';
    else if (activeAction === 'WHILE_VAR') speechText = isEn ? 'Thinking... checking While condition!' : '🤔 Berpikir... mengecek syarat Selama (While)!';
    else if (activeAction === 'IF_VAR') speechText = isEn ? 'Thinking... evaluating RAM variable branch!' : '🤔 Berpikir... mengevaluasi percabangan Variabel!';
    else if (activeAction === 'IF_COLOR') speechText = isEn ? 'Thinking... scanning floor sensor color!' : '🤔 Berpikir... memindai warna ubin (If-Else)!';
    else if (activeAction === 'IF_OBSTACLE') speechText = isEn ? 'Thinking... scanning obstacle ahead!' : '🤔 Berpikir... memindai halangan di depan!';
    else if (activeAction === 'READ_LIST') speechText = isEn ? 'Thinking... reading command list!' : '🤔 Berpikir... membaca daftar rute!';
    else speechText = isEn ? 'Executing code block...' : 'Menjalankan baris perintah koding...';
  } else if (autoRunEnabled) {
    speechText = isEn
      ? 'Auto-Run ACTIVE! Editing blocks automatically launches Odibot.'
      : '⚡ Gerak Otomatis AKTIF! Begitu kamu selesai pasang balok, aku akan langsung jalan!';
  }

  const dirLabelMap: Record<Direction, string> = isEn
    ? { NORTH: 'North (Up)', EAST: 'East (Right)', SOUTH: 'South (Down)', WEST: 'West (Left)' }
    : { NORTH: 'Utara (Atas)', EAST: 'Timur (Kanan)', SOUTH: 'Selatan (Bawah)', WEST: 'Barat (Kiri)' };

  const hasSwitchInLevel =
    level.allowedCommands.includes('TOGGLE_SWITCH') ||
    tiles.some((row) => row.some((t) => t.type === 'SWITCH'));

  return (
    <div className="flex flex-col w-full h-full min-h-[200px] sm:min-h-[340px] gap-1.5">
      <div
        ref={containerRef}
        className={`game-stage-frame relative flex-1 w-full min-h-[180px] overflow-hidden select-none cursor-grab active:cursor-grabbing border rounded-xl sm:rounded-2xl shadow-inner transition-colors ${
          uiTheme === 'neon'
            ? 'bg-[#030612] border-cyan-500/40'
            : 'bg-slate-950 border-slate-700/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
        }`}
        style={
          uiTheme === 'neon'
            ? {
                borderColor: `${currentBiome.accentHex}66`,
                boxShadow: `inset 0 1px 0 rgba(255,255,255,0.08), 0 0 32px ${currentBiome.accentHex}24`,
              }
            : undefined
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheelZoom}
      >
        {perspectiveMode === '3D' && webglSupported && (
          <ThreeArenaCanvas
            ref={threeArenaRef}
            level={level}
            tiles={tiles}
            robotState={robotState}
            isSimulating={isSimulating}
            isThinking={isThinking}
            activeAction={activeAction}
            victoryActive={victoryActive}
            skinId={skinId}
            equippedItems={equippedItems}
            isPaused={isPaused}
            colorblindMode={colorblindMode}
            uiTheme={uiTheme}
            ghostPath={ghostPath}
            showGhostPath={showGhostPath}
            errorTile={errorTile}
            simulationSpeed={simulationSpeed}
            batteryLevel={batteryLevel}
            followRobot={followRobot}
            isGreetingVoice={isGreetingVoice}
            onTileClick={onTileClick}
            onWebglUnavailable={() => {
              setWebglSupported(false);
              setPerspectiveMode('ISO');
            }}
          />
        )}
        <canvas
          ref={canvasRef}
          className={perspectiveMode === '3D' ? 'hidden' : 'w-full h-full block touch-none'}
        />

        {/* Corner Tactical Radar Minimap (auto-open for large arenas, toggleable anywhere) */}
        <div
          className="hidden sm:block absolute top-3 right-3 z-10 pointer-events-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {showMinimap ? (
            <div
              className={`${
                perspectiveMode === '3D'
                  ? 'bg-[#061534]/92 border-cyan-400/55 shadow-[0_0_22px_rgba(34,211,238,0.2)]'
                  : `${uiTheme === 'neon' ? 'game-panel-neon' : 'game-panel'} border-cyan-500/45 shadow-xl shadow-cyan-500/15 backdrop-blur-md`
              } p-2 rounded-xl border space-y-1.5 w-[150px]`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                <span className="flex items-center gap-1 font-bold text-cyan-300 truncate">
                  <OdibotModeIcon name="MISSIONS" className="w-3 h-3 text-cyan-400 shrink-0" />
                  <span>{level.gridWidth}×{level.gridHeight}</span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setFollowRobot((prev) => !prev);
                      panRef.current = { x: 0, y: 0 };
                    }}
                    title="Pusatkan kamera & aktifkan Ikuti Robot"
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors ${
                      followRobot
                        ? 'bg-cyan-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    Ikuti
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setShowMinimap(false);
                    }}
                    title="Kecilkan Peta Mini"
                    className="p-0.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
                  >
                    <Minimize2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  panRef.current = { x: 0, y: 0 };
                  setFollowRobot(true);
                }}
                title="Klik radar untuk pusatkan kamera ke posisi Odibot"
                className="block w-full rounded-lg bg-slate-900/95 border border-slate-800 p-1 hover:border-cyan-500/50 transition-colors cursor-pointer"
              >
                <svg
                  viewBox={`0 0 ${level.gridWidth * 12} ${level.gridHeight * 12}`}
                  className="w-full h-auto max-h-24 mx-auto"
                >
                  {tiles.map((row, ty) =>
                    row.map((tile, tx) => {
                      if (tile.type === 'EMPTY') return null;
                      const px = tx * 12;
                      const py = ty * 12;
                      let fill = '#1e293b';
                      if (tile.type === 'GOAL') fill = '#f59e0b';
                      else if (tile.type === 'PORTAL') fill = '#7c3aed';
                      else if (tile.type === 'SWITCH') fill = tile.isSwitchActive ? '#059669' : '#10b981';
                      else if (tile.type === 'HAZARD') fill = tile.isHazardActive ? '#e11d48' : '#334155';
                      else if (tile.type === 'CHARGER') fill = tile.isChargerUsed ? '#334155' : '#65a30d';
                      else if (tile.type === 'COLOR_BLUE') fill = '#0284c7';
                      else if (tile.type === 'COLOR_YELLOW') fill = '#ca8a04';
                      else if (tile.height >= 2) fill = '#4338ca';
                      else if (tile.height === 1) fill = '#334155';

                      const isError = errorTile?.x === tx && errorTile?.y === ty;
                      return (
                        <g key={`${tx}-${ty}`}>
                          <rect
                            x={px + 1}
                            y={py + 1}
                            width={10}
                            height={10}
                            rx={2}
                            fill={fill}
                            stroke={isError ? '#fb7185' : tile.type === 'GOAL' ? '#fde68a' : '#0f172a'}
                            strokeWidth={isError ? 1.4 : 0.7}
                          />
                          {tile.hasCrate && (
                            <rect x={px + 3} y={py + 3} width={6} height={6} rx={1} fill="#fb923c" />
                          )}
                          {tile.hasCrystal && (
                            <polygon
                              points={`${px + 6},${py + 2.5} ${px + 9},${py + 6} ${px + 6},${py + 9.5} ${px + 3},${py + 6}`}
                              fill="#fde047"
                              stroke="#0f172a"
                              strokeWidth={0.5}
                            />
                          )}
                          {tile.surprise && !tile.surprise.triggered && (
                            <circle
                              cx={px + 6}
                              cy={py + 6}
                              r={3}
                              fill="#e879f9"
                              stroke="#ffffff"
                              strokeWidth={0.8}
                            />
                          )}
                        </g>
                      );
                    })
                  )}
                  {/* Odibot directional arrow */}
                  {(() => {
                    const cx = robotState.x * 12 + 6;
                    const cy = robotState.y * 12 + 6;
                    const rot =
                      robotState.dir === 'EAST'
                        ? 0
                        : robotState.dir === 'SOUTH'
                        ? 90
                        : robotState.dir === 'WEST'
                        ? 180
                        : 270;
                    return (
                      <g transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
                        <circle r={4.4} fill="#083344" stroke="#22d3ee" strokeWidth={1.1} />
                        <polygon points="3.2,0 -2,-2.6 -1,0 -2,2.6" fill="#ffffff" />
                      </g>
                    );
                  })()}
                </svg>
              </button>

              <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono px-0.5">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-cyan-400 inline-block" />
                  Kodi
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-amber-400 inline-block" />
                  {isEn ? 'Goal' : 'Target'}
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-fuchsia-400 inline-block" />
                  {isEn ? 'Event' : 'Kejutan'}
                </span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowMinimap(true);
              }}
              title={isEn ? 'Open Tactical Radar Mini-Map' : 'Buka Peta Mini Radar'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/40 text-[11px] font-mono font-bold text-cyan-300 shadow transition-colors"
            >
              <OdibotModeIcon name="MISSIONS" className="w-3.5 h-3.5 text-cyan-400" />
              <span>Radar {level.gridWidth}×{level.gridHeight}</span>
            </button>
          )}
        </div>

        {/* Floating Odibot Mascot Speech Bubble HUD (compact on mobile so grid stays clear) */}
        <div
          className={`${
            perspectiveMode === '3D'
              ? 'bg-[#061534]/92 shadow-[0_0_22px_rgba(34,211,238,0.2)]'
              : `${uiTheme === 'neon' ? 'game-panel-neon' : 'game-panel'} backdrop-blur-md shadow-xl`
          } absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-auto flex items-center gap-2 p-1.5 sm:p-2 border rounded-xl sm:rounded-2xl pointer-events-auto max-w-lg transition-colors ${
            isSimulating && !victoryActive
              ? 'border-cyan-400/80'
              : perspectiveMode === '3D'
              ? 'border-cyan-400/55'
              : 'border-slate-700/80'
          }`}
        >
          <button
            type="button"
            data-no-click-sound="true"
            onClick={triggerOdibotVoiceGreet}
            title={isEn ? 'Play Odibot voice greeting' : 'Klik untuk mendengar suara robot Odibot!'}
            className="shrink-0 rounded-2xl focus:outline-none focus:ring-2 focus:ring-cyan-400/70 active:scale-95 transition-transform cursor-pointer"
          >
            <OdibotMascot
              size="sm"
              skinId={skinId}
              equippedItems={equippedItems}
              animated={isSimulating || isGreetingVoice || victoryActive}
              mood={
                victoryActive || isGreetingVoice
                  ? 'happy'
                  : batteryLevel !== null && batteryLevel <= 1
                  ? 'thinking'
                  : isThinking
                  ? 'thinking'
                  : activeAction === 'JUMP'
                  ? 'jumping'
                  : isSimulating
                  ? 'processing'
                  : 'idle'
              }
            />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-cyan-400 tracking-wide">
              <span className="truncate">Odibot</span>
              <button
                type="button"
                data-no-click-sound="true"
                onClick={triggerOdibotVoiceGreet}
                title={isEn ? 'Play Odibot voice' : 'Bunyikan suara robot Odibot'}
                className="inline-flex items-center justify-center p-0.5 rounded hover:bg-slate-800 text-cyan-300 hover:text-amber-300 transition-colors"
              >
                <Volume2 className="w-3 h-3" />
              </button>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300 font-mono truncate tabular-nums">
                ({robotState.x},{robotState.y}) {dirLabelMap[robotState.dir].split(' ')[0]}
              </span>
              <span className="hidden md:inline text-slate-600 shrink-0" aria-hidden="true">·</span>
              <span className="hidden md:inline text-[10px] font-medium text-slate-400 truncate">
                {getBiomeLabel(currentBiome, uiLanguage)}
              </span>
            </div>
            <div className="text-[11px] sm:text-xs font-medium text-white truncate">
              {speechText}
            </div>
          </div>
        </div>

        {/* Floating Camera Controls (touch-sized buttons, never colliding on mobile) */}
        <div
          className={`${
            perspectiveMode === '3D'
              ? 'bg-[#061534]/92 border-cyan-400/55 shadow-[0_0_22px_rgba(34,211,238,0.2)]'
              : `${uiTheme === 'neon' ? 'game-panel-neon' : 'game-panel'} backdrop-blur-md border-slate-700/80 shadow-lg`
          } absolute bottom-2 left-2 sm:bottom-3 sm:left-3 flex items-center gap-1 p-1 border rounded-xl text-slate-300 pointer-events-auto max-w-[calc(100%-16px)] overflow-x-auto no-scrollbar`}
        >
          {/* Toggle Perspective (3D WebGL / Isometrik / 2D Denah) */}
          <button
            onClick={() => {
              sounds.playClick();
              setPerspectiveMode((prev) => {
                if (!webglSupported) return prev === 'ISO' ? 'TOP_DOWN' : 'ISO';
                if (prev === '3D') return 'ISO';
                if (prev === 'ISO') return 'TOP_DOWN';
                return '3D';
              });
            }}
            className={`px-2 py-1 min-h-[34px] rounded-lg transition-colors flex items-center gap-1 text-[11px] sm:text-xs font-bold shrink-0 whitespace-nowrap ${
              perspectiveMode === '3D'
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/60 shadow-sm'
                : perspectiveMode === 'TOP_DOWN'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
            title={
              isEn
                ? 'Switch View (3D Diorama / Isometric / 2D Top-Down)'
                : 'Ganti Sudut Pandang (3D Diorama / Isometrik / 2D Denah)'
            }
          >
            {perspectiveMode === '3D' ? (
              <Box className="w-3.5 h-3.5 text-cyan-300" />
            ) : (
              <Layers className="w-3.5 h-3.5" />
            )}
            <span>{perspectiveMode === '3D' ? '3D' : perspectiveMode === 'ISO' ? 'Iso' : '2D'}</span>
          </button>

          <div className="h-4 w-px bg-slate-700 mx-0.5 shrink-0" />

          <button
            onClick={handleZoomIn}
            title={isEn ? 'Zoom In' : 'Perbesar Tampilan'}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            title={isEn ? 'Zoom Out' : 'Perkecil Tampilan'}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          {perspectiveMode !== 'TOP_DOWN' && (
            <button
              onClick={handleRotateCamera}
              title={isEn ? 'Rotate Camera 90°' : 'Putar Sudut Kamera (90°)'}
              className="min-h-[34px] px-1.5 hover:text-cyan-400 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-mono shrink-0 whitespace-nowrap"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{rotationAngle}°</span>
            </button>
          )}
          <button
            onClick={handleResetView}
            title={isEn ? 'Reset Camera' : 'Reset Kamera'}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center hover:text-white hover:bg-slate-800 rounded-lg transition-colors shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              setFollowRobot((prev) => !prev);
            }}
            title={isEn ? 'Follow Odibot movement' : 'Ikuti Pergerakan Robot (Cocok saat Zoom di Arena Luas)'}
            className={`min-h-[34px] px-2 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold shrink-0 whitespace-nowrap ${
              followRobot ? 'text-cyan-200 bg-cyan-600/35 border border-cyan-400/50' : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{uiText.followLabel}</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              setShowGhostPath((prev) => !prev);
            }}
            title={isEn ? 'Toggle Hologram Ghost Path Preview' : 'Tampilkan / Sembunyikan Pratinjau Jejak Hologram'}
            className={`min-h-[34px] px-2 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold shrink-0 whitespace-nowrap ${
              showGhostPath ? 'text-emerald-200 bg-emerald-600/30 border border-emerald-400/45' : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{uiText.hologramLabel}</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              setShowMinimap((prev) => !prev);
            }}
            title={isEn ? 'Toggle Radar Mini-Map' : 'Tampilkan / Sembunyikan Peta Mini Radar'}
            className={`hidden sm:flex min-h-[34px] px-2 rounded-lg transition-colors items-center gap-1 text-[11px] font-semibold shrink-0 whitespace-nowrap ${
              showMinimap ? 'text-sky-200 bg-sky-600/30 border border-sky-400/45' : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{uiText.minimapLabel}</span>
          </button>

          <div className="h-4 w-px bg-slate-700 mx-0.5 shrink-0" />

          <button
            onClick={() => setShowDPad(!showDPad)}
            title={isEn ? 'Toggle Direct Controls' : 'Tampilkan / Sembunyikan Kemudi Robot'}
            className={`min-h-[34px] px-2 rounded-lg transition-colors flex items-center gap-1 text-[11px] font-semibold shrink-0 whitespace-nowrap ${
              showDPad ? 'text-amber-300 bg-amber-950/60 border border-amber-500/40' : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>{uiText.controlsLabel}</span>
          </button>
        </div>

        {/* Desktop/Tablet Floating Interactive D-Pad (sm+) */}
        {showDPad && onManualAction && (
          <div
            className={`hidden sm:flex ${
              perspectiveMode === '3D'
                ? 'bg-[#061534]/92 border-cyan-400/55 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                : `${uiTheme === 'neon' ? 'game-panel-neon' : 'game-panel'} backdrop-blur-md border-slate-700/80 shadow-2xl`
            } absolute bottom-3 right-3 p-2.5 border rounded-2xl pointer-events-auto flex-col items-center gap-1.5`}
          >
            <div className="text-[10px] font-bold font-display text-amber-300 tracking-wider flex items-center gap-1">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{isEn ? 'DIRECT DRIVE' : 'KEMUDI LANGSUNG'}</span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 w-36">
              <div />
              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('MOVE_FORWARD')}
                disabled={isSimulating}
                className="odibot-block-bevel p-2.5 bg-gradient-to-b from-blue-500 to-blue-700 hover:from-blue-400 hover:to-blue-600 active:scale-95 text-white rounded-xl border border-blue-400/45 transition-all flex flex-col items-center justify-center disabled:opacity-50"
                title={isEn ? 'Move Forward (Up / W)' : 'Maju 1 Langkah (Panah Atas / W)'}
              >
                <CommandBlockIcon type="MOVE_FORWARD" className="w-4 h-4" />
                <span className="text-[8px] font-bold mt-0.5">{isEn ? 'Move' : 'Maju'}</span>
              </button>
              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('JUMP')}
                disabled={isSimulating}
                className="odibot-block-bevel p-2.5 bg-gradient-to-b from-indigo-500 to-indigo-700 hover:from-indigo-400 hover:to-indigo-600 active:scale-95 text-white rounded-xl border border-indigo-400/45 transition-all flex flex-col items-center justify-center disabled:opacity-50"
                title={isEn ? 'Jump Cliff (J)' : 'Lompat Naik/Turun Tebing (J)'}
              >
                <CommandBlockIcon type="JUMP" className="w-4 h-4" />
                <span className="text-[8px] font-bold mt-0.5">{isEn ? 'Jump' : 'Lompat'}</span>
              </button>

              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('TURN_LEFT')}
                disabled={isSimulating}
                className="game-btn-secondary p-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-cyan-300 rounded-xl border border-slate-600/80 transition-all flex flex-col items-center justify-center disabled:opacity-50"
                title={isEn ? 'Turn Left 90° (Left / A)' : 'Putar Kiri 90° (Panah Kiri / A)'}
              >
                <CommandBlockIcon type="TURN_LEFT" className="w-4 h-4" />
                <span className="text-[8px] font-bold mt-0.5">{isEn ? 'Left' : 'Kiri'}</span>
              </button>
              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('COLLECT')}
                disabled={isSimulating}
                className="odibot-block-bevel p-2.5 bg-gradient-to-b from-amber-500 to-amber-700 hover:from-amber-400 hover:to-amber-600 active:scale-95 text-white rounded-xl border border-amber-400/45 transition-all flex flex-col items-center justify-center disabled:opacity-50"
                title={isEn ? 'Collect Crystal (E)' : 'Ambil Kristal (E)'}
              >
                <CommandBlockIcon type="COLLECT" className="w-4 h-4" />
                <span className="text-[8px] font-bold mt-0.5">{isEn ? 'Pick' : 'Ambil'}</span>
              </button>
              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('TURN_RIGHT')}
                disabled={isSimulating}
                className="game-btn-secondary p-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-cyan-300 rounded-xl border border-slate-600/80 transition-all flex flex-col items-center justify-center disabled:opacity-50"
                title={isEn ? 'Turn Right 90° (Right / D)' : 'Putar Kanan 90° (Panah Kanan / D)'}
              >
                <CommandBlockIcon type="TURN_RIGHT" className="w-4 h-4" />
                <span className="text-[8px] font-bold mt-0.5">{isEn ? 'Right' : 'Kanan'}</span>
              </button>
            </div>

            {hasSwitchInLevel && (
              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('TOGGLE_SWITCH')}
                disabled={isSimulating}
                className="w-full py-1.5 px-2 bg-amber-700/90 hover:bg-amber-600 active:scale-95 text-white rounded-xl shadow text-[10px] font-bold transition-all disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                title={isEn ? 'Toggle Switch (F)' : 'Tekan Saklar di Ubin Ini (F)'}
              >
                <CommandBlockIcon type="TOGGLE_SWITCH" className="w-3.5 h-3.5" />
                <span>{isEn ? 'Toggle Switch (F)' : 'Tekan Saklar (F)'}</span>
              </button>
            )}

            <span className="text-[9px] text-slate-400 font-mono">
              {isEn ? 'Keys: Arrows/WASD · J Jump · E Pick' : 'Keyboard: Panah/WASD · J Lompat · E Ambil'}
            </span>
          </div>
        )}
      </div>

      {/* Mobile Docked Thumb-Friendly D-Pad (< sm) — sits cleanly BELOW canvas so it NEVER covers the grid! */}
      {showDPad && onManualAction && (
        <div className="sm:hidden shrink-0 p-2 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-between gap-2">
          <div className="grid grid-cols-3 gap-1.5 flex-1">
            <button
              data-no-click-sound="true"
              onClick={() => onManualAction('TURN_LEFT')}
              disabled={isSimulating}
              className="min-h-[44px] bg-slate-800 active:bg-slate-700 text-cyan-300 rounded-xl border border-slate-700 flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-50"
            >
              <CommandBlockIcon type="TURN_LEFT" className="w-4 h-4" />
              <span>{isEn ? 'Left' : 'Kiri'}</span>
            </button>
            <button
              data-no-click-sound="true"
              onClick={() => onManualAction('MOVE_FORWARD')}
              disabled={isSimulating}
              className="min-h-[44px] bg-blue-600 active:bg-blue-500 text-white rounded-xl flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-50"
            >
              <CommandBlockIcon type="MOVE_FORWARD" className="w-4 h-4" />
              <span>{isEn ? 'Move' : 'Maju'}</span>
            </button>
            <button
              data-no-click-sound="true"
              onClick={() => onManualAction('TURN_RIGHT')}
              disabled={isSimulating}
              className="min-h-[44px] bg-slate-800 active:bg-slate-700 text-cyan-300 rounded-xl border border-slate-700 flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-50"
            >
              <CommandBlockIcon type="TURN_RIGHT" className="w-4 h-4" />
              <span>{isEn ? 'Right' : 'Kanan'}</span>
            </button>
            <button
              data-no-click-sound="true"
              onClick={() => onManualAction('JUMP')}
              disabled={isSimulating}
              className="min-h-[44px] bg-indigo-600 active:bg-indigo-500 text-white rounded-xl flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-50"
            >
              <CommandBlockIcon type="JUMP" className="w-4 h-4" />
              <span>{isEn ? 'Jump' : 'Lompat'}</span>
            </button>
            <button
              data-no-click-sound="true"
              onClick={() => onManualAction('COLLECT')}
              disabled={isSimulating}
              className="min-h-[44px] bg-amber-600 active:bg-amber-500 text-white rounded-xl flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-50"
            >
              <CommandBlockIcon type="COLLECT" className="w-4 h-4" />
              <span>{isEn ? 'Pick' : 'Ambil'}</span>
            </button>
            {hasSwitchInLevel ? (
              <button
                data-no-click-sound="true"
                onClick={() => onManualAction('TOGGLE_SWITCH')}
                disabled={isSimulating}
                className="min-h-[44px] bg-emerald-600 active:bg-emerald-500 text-white rounded-xl flex items-center justify-center gap-1 text-xs font-bold disabled:opacity-50"
              >
                <CommandBlockIcon type="TOGGLE_SWITCH" className="w-4 h-4" />
                <span>{isEn ? 'Switch' : 'Saklar'}</span>
              </button>
            ) : (
              <button
                onClick={() => setShowDPad(false)}
                className="min-h-[44px] bg-slate-800 active:bg-slate-700 text-slate-400 rounded-xl border border-slate-700 text-xs font-semibold"
              >
                {isEn ? 'Close' : 'Tutup'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
