import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Direction,
  EquippedShopItems,
  LevelDefinition,
  RobotSkinId,
  TileData,
} from '../types/game';
import { GhostPathPoint } from '../utils/simulation';
import { ROBOT_SKINS } from '../data/skins';
import { getSectorBiome } from '../utils/sectorBiomes';
import { UiThemeMode } from '../utils/settings';
import { createArenaEnvironment } from '../three/arenaEnvironment';
import { buildOdibot3D, Odibot3DHandles } from '../three/odibotBuilder';
import {
  VisorMood,
  createHazardStripeTexture,
  createHoloChevronTexture,
  createHoloRibbonTexture,
  createPlatformDeckTexture,
  createSoftGlowTexture,
} from '../three/proceduralTextures';

export interface ThreeArenaHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  rotate90: () => void;
  resetView: () => void;
}

interface ThreeArenaCanvasProps {
  level: LevelDefinition;
  tiles: TileData[][];
  robotState: { x: number; y: number; height: number; dir: Direction };
  isSimulating: boolean;
  isThinking: boolean;
  activeAction?: string;
  victoryActive: boolean;
  skinId: RobotSkinId;
  equippedItems?: EquippedShopItems;
  isPaused: boolean;
  colorblindMode: boolean;
  uiTheme: UiThemeMode;
  ghostPath?: {
    points: GhostPathPoint[];
    success: boolean;
    failureCoord?: { x: number; y: number };
  } | null;
  showGhostPath: boolean;
  errorTile?: { x: number; y: number } | null;
  simulationSpeed: number;
  batteryLevel?: number | null;
  followRobot: boolean;
  isGreetingVoice: boolean;
  onTileClick?: (x: number, y: number) => void;
  onWebglUnavailable?: () => void;
}

const CELL_STEP = 1.08;
const HEIGHT_STEP = 0.42;

const DIR_YAW: Record<Direction, number> = {
  SOUTH: 0,
  EAST: Math.PI / 2,
  NORTH: Math.PI,
  WEST: -Math.PI / 2,
};

interface Particle3D {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

function createRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return shape;
}

function gridToWorld(
  gx: number,
  gy: number,
  gh: number,
  gridW: number,
  gridH: number,
  target: THREE.Vector3
): THREE.Vector3 {
  const wx = (gx - (gridW - 1) / 2) * CELL_STEP;
  const wz = (gy - (gridH - 1) / 2) * CELL_STEP;
  const wy = gh * HEIGHT_STEP;
  return target.set(wx, wy, wz);
}

const _tmpVec = new THREE.Vector3();
const _tmpCamOffset = new THREE.Vector3();

export const ThreeArenaCanvas = forwardRef<ThreeArenaHandle, ThreeArenaCanvasProps>(
  (props, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const propsRef = useRef(props);
    propsRef.current = props;

    // Imperative camera transition state
    const camCommandRef = useRef<{
      targetPos: THREE.Vector3;
      targetLook: THREE.Vector3;
      active: boolean;
    }>({
      targetPos: new THREE.Vector3(6, 6.2, 7.2),
      targetLook: new THREE.Vector3(0, 0.25, 0),
      active: false,
    });

    const sceneApiRef = useRef<{
      camera?: THREE.PerspectiveCamera;
      controls?: OrbitControls;
      rebuildBoard?: () => void;
      rebuildGhost?: () => void;
      rebuildRobot?: () => void;
      renderOnce?: () => void;
      updateBiome?: (zoneId: string, isNeon: boolean) => void;
      spawnBurst?: (x: number, y: number, z: number, colorHex: number, count: number) => void;
      computeIdealCamera?: (azimuthOffset?: number) => { pos: THREE.Vector3; look: THREE.Vector3 };
      azimuthStep: number;
    }>({ azimuthStep: 0 });

    // Track robot kinematic state between renders
    const robotAnimRef = useRef({
      fromX: props.robotState.x,
      fromY: props.robotState.y,
      fromH: props.robotState.height,
      gridX: props.robotState.x,
      gridY: props.robotState.y,
      gridH: props.robotState.height,
      dir: props.robotState.dir,
      fromYaw: DIR_YAW[props.robotState.dir],
      targetYaw: DIR_YAW[props.robotState.dir],
      currentYaw: DIR_YAW[props.robotState.dir],
      animProgress: 1,
      isMoving: false,
      isJumping: false,
      isTurning: false,
      jumpArc: 0,
      squashX: 1,
      squashY: 1,
      leanAngle: 0,
      landingBounce: 0,
      actionPulse: 0,
      blinkTimer: 2.4,
      isBlinking: false,
    });

    const prevRobotPropRef = useRef(props.robotState);

    useImperativeHandle(ref, () => ({
      zoomIn() {
        const { camera, controls } = sceneApiRef.current;
        if (!camera || !controls) return;
        camCommandRef.current.active = false;
        _tmpVec.subVectors(camera.position, controls.target);
        const dist = _tmpVec.length();
        const nextDist = Math.max(controls.minDistance, dist * 0.8);
        _tmpVec.normalize().multiplyScalar(nextDist);
        camCommandRef.current.targetPos.copy(controls.target).add(_tmpVec);
        camCommandRef.current.targetLook.copy(controls.target);
        camCommandRef.current.active = true;
      },
      zoomOut() {
        const { camera, controls } = sceneApiRef.current;
        if (!camera || !controls) return;
        camCommandRef.current.active = false;
        _tmpVec.subVectors(camera.position, controls.target);
        const dist = _tmpVec.length();
        const nextDist = Math.min(controls.maxDistance, dist * 1.25);
        _tmpVec.normalize().multiplyScalar(nextDist);
        camCommandRef.current.targetPos.copy(controls.target).add(_tmpVec);
        camCommandRef.current.targetLook.copy(controls.target);
        camCommandRef.current.active = true;
      },
      rotate90() {
        const api = sceneApiRef.current;
        if (!api.camera || !api.controls || !api.computeIdealCamera) return;
        api.azimuthStep = (api.azimuthStep + 1) % 4;
        const { pos, look } = api.computeIdealCamera(api.azimuthStep * (Math.PI / 2));
        camCommandRef.current.targetPos.copy(pos);
        camCommandRef.current.targetLook.copy(look);
        camCommandRef.current.active = true;
      },
      resetView() {
        const api = sceneApiRef.current;
        if (!api.computeIdealCamera) return;
        api.azimuthStep = 0;
        const { pos, look } = api.computeIdealCamera(0);
        camCommandRef.current.targetPos.copy(pos);
        camCommandRef.current.targetLook.copy(look);
        camCommandRef.current.active = true;
      },
    }));

    // Mount WebGLRenderer + Scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Software WebGL probe (per threejs skill spec)
      let isSoftwareGl = false;
      let hasWebGl = true;
      try {
        const probeCanvas = document.createElement('canvas');
        const gl =
          probeCanvas.getContext('webgl2') ||
          (probeCanvas.getContext('webgl') as WebGLRenderingContext | null);
        if (!gl) {
          hasWebGl = false;
        } else {
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param) || '');
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        }
      } catch {
        hasWebGl = false;
      }

      if (!hasWebGl) {
        propsRef.current.onWebglUnavailable?.();
        return;
      }

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        });
      } catch {
        propsRef.current.onWebglUnavailable?.();
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const initW = Math.max(1, container.clientWidth);
      const initH = Math.max(1, container.clientHeight);
      renderer.setSize(initW, initH);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x133888, 0.014);

      let envRT: THREE.WebGLRenderTarget | null = null;
      if (!isSoftwareGl) {
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRT = pmremGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        roomEnv.dispose();
        pmremGenerator.dispose();
      }

      const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 160);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minPolarAngle = 0.25;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.minDistance = 3.2;
      controls.maxDistance = 28;
      controls.enablePan = true;

      controls.addEventListener('start', () => {
        camCommandRef.current.active = false;
      });

      const computeIdealCamera = (azimuthOffset = 0) => {
        const { level } = propsRef.current;
        const maxSpan = Math.max(level.gridWidth, level.gridHeight, 4);
        const dist = maxSpan * 1.48 + 3.2;
        const baseAzimuth = -Math.PI * 0.23 + azimuthOffset;
        const elev = Math.PI * 0.24;
        const px = Math.sin(baseAzimuth) * Math.cos(elev) * dist;
        const pz = Math.cos(baseAzimuth) * Math.cos(elev) * dist;
        const py = Math.sin(elev) * dist + 0.7;
        return {
          pos: new THREE.Vector3(px, py, pz),
          look: new THREE.Vector3(0, 0.28, 0),
        };
      };

      const initialCam = computeIdealCamera(0);
      camera.position.copy(initialCam.pos);
      controls.target.copy(initialCam.look);
      controls.update();

      // 3-Point Studio Lighting (Warm Sun Key + Cool Sky Hemi + Electric Cyan Rim)
      const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, isSoftwareGl ? 1.4 : 1.05);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
      keyLight.position.set(7, 13, 8);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 1024;
        keyLight.shadow.mapSize.height = 1024;
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 36;
        const d = 8;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
      rimLight.position.set(-9, 6, -10);
      scene.add(rimLight);

      // Cosmic Environment (Sky, Planet, Volumetric Clouds, Asteroids, Stars)
      const initBiome = getSectorBiome(propsRef.current.level.zoneId);
      const env = createArenaEnvironment(initBiome, propsRef.current.uiTheme === 'neon');
      scene.add(env.root);

      // Shared Reusable Geometries & Textures for Tiles, Crystals, Chests & Flags
      const sharedDisposables: { dispose: () => void }[] = [];
      const trackShared = <T extends { dispose: () => void }>(d: T): T => {
        sharedDisposables.push(d);
        return d;
      };

      const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
      const pathTex = trackShared(createPlatformDeckTexture('#334155', '#475569', '#F59E0B', maxAniso));
      const elevTex = trackShared(createPlatformDeckTexture('#3B4258', '#525C7A', '#FB923C', maxAniso));
      const goalTex = trackShared(createPlatformDeckTexture('#3F1D2B', '#7F1D1D', '#FACC15', maxAniso));
      const blueTex = trackShared(createPlatformDeckTexture('#0C4A6E', '#0284C7', '#38BDF8', maxAniso));
      const yellowTex = trackShared(createPlatformDeckTexture('#713F12', '#CA8A04', '#FDE047', maxAniso));
      const switchOnTex = trackShared(createPlatformDeckTexture('#064E3B', '#059669', '#34D399', maxAniso));
      const switchOffTex = trackShared(createPlatformDeckTexture('#451A03', '#92400E', '#FBBF24', maxAniso));
      const portalTex = trackShared(createPlatformDeckTexture('#3B0764', '#6D28D9', '#22D3EE', maxAniso));
      const chargerTex = trackShared(createPlatformDeckTexture('#1A2E05', '#4D7C0F', '#A3E635', maxAniso));
      const hazardOnTex = trackShared(createHazardStripeTexture(true, maxAniso));
      const hazardOffTex = trackShared(createHazardStripeTexture(false, maxAniso));
      const softGlowTex = trackShared(createSoftGlowTexture());
      const holoRibbonTex = trackShared(createHoloRibbonTexture());
      const holoChevronTex = trackShared(createHoloChevronTexture());

      // Beveled Platform Top Cap Geometry
      const capShape = createRoundedSquareShape(0.98, 0.12);
      const capGeo = trackShared(
        new THREE.ExtrudeGeometry(capShape, {
          depth: 0.16,
          bevelEnabled: true,
          bevelThickness: 0.04,
          bevelSize: 0.04,
          bevelSegments: 2,
        })
      );
      capGeo.rotateX(Math.PI / 2);

      // Deck Surface Plane
      const deckGeo = trackShared(new THREE.PlaneGeometry(0.92, 0.92));
      deckGeo.rotateX(-Math.PI / 2);

      // Shared Materials
      const pillarMat = trackShared(
        new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          roughness: 0.72,
          metalness: 0.32,
        })
      );
      const rimSlateMat = trackShared(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.44,
          metalness: 0.45,
        })
      );
      const cyanSlitMat = trackShared(
        new THREE.MeshBasicMaterial({ color: 0x22d3ee })
      );
      const crystalMat = trackShared(
        new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.85,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.92,
        })
      );
      const crystalInnerMat = trackShared(
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
      );
      const chestGoldMat = trackShared(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0x92400e,
          emissiveIntensity: 0.2,
          roughness: 0.28,
          metalness: 0.38,
        })
      );
      const chestTrimMat = trackShared(
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          roughness: 0.35,
          metalness: 0.4,
        })
      );
      const silverClaspMat = trackShared(
        new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          roughness: 0.24,
          metalness: 0.85,
        })
      );

      // Shared Crystal, Crate & Ring Geometries
      const crystalOuterGeo = trackShared(new THREE.OctahedronGeometry(0.24, 0));
      crystalOuterGeo.scale(0.85, 1.48, 0.85);
      const crystalInnerGeo = trackShared(new THREE.OctahedronGeometry(0.12, 0));
      crystalInnerGeo.scale(0.85, 1.45, 0.85);

      const chestBaseGeo = trackShared(new THREE.BoxGeometry(0.62, 0.3, 0.56));
      const chestLidGeo = trackShared(new THREE.BoxGeometry(0.66, 0.16, 0.6));
      const chestClaspGeo = trackShared(new THREE.BoxGeometry(0.12, 0.16, 0.06));
      const chestStrapGeo = trackShared(new THREE.BoxGeometry(0.08, 0.32, 0.61));
      const sideSlitGeo = trackShared(new THREE.BoxGeometry(0.46, 0.04, 0.04));

      const deckMatForTile = (t: TileData) => {
        let map = pathTex;
        let emissiveHex = 0xf59e0b;
        let emissiveInt = 0.22;
        if (t.type === 'GOAL') {
          map = goalTex;
          emissiveHex = 0xef4444;
          emissiveInt = 0.42;
        } else if (t.type === 'COLOR_BLUE') {
          map = blueTex;
          emissiveHex = 0x0ea5e9;
          emissiveInt = 0.38;
        } else if (t.type === 'COLOR_YELLOW') {
          map = yellowTex;
          emissiveHex = 0xeab308;
          emissiveInt = 0.38;
        } else if (t.type === 'SWITCH') {
          map = t.isSwitchActive ? switchOnTex : switchOffTex;
          emissiveHex = t.isSwitchActive ? 0x10b981 : 0xf59e0b;
          emissiveInt = 0.38;
        } else if (t.type === 'PORTAL') {
          map = portalTex;
          emissiveHex = 0x9333ea;
          emissiveInt = 0.42;
        } else if (t.type === 'CHARGER') {
          map = chargerTex;
          emissiveHex = t.isChargerUsed ? 0x334155 : 0x84cc16;
          emissiveInt = t.isChargerUsed ? 0.1 : 0.4;
        } else if (t.type === 'HAZARD') {
          map = t.isHazardActive ? hazardOnTex : hazardOffTex;
          emissiveHex = t.isHazardActive ? 0xe11d48 : 0x1e293b;
          emissiveInt = t.isHazardActive ? 0.5 : 0.08;
        } else if (t.height > 0 || t.type === 'ELEVATED') {
          map = elevTex;
          emissiveHex = 0xfb923c;
          emissiveInt = 0.26;
        }
        return new THREE.MeshStandardMaterial({
          map,
          roughness: 0.42,
          metalness: 0.28,
          emissive: emissiveHex,
          emissiveMap: map,
          emissiveIntensity: emissiveInt,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
      };

      const deckMats: Record<string, THREE.MeshStandardMaterial> = {};
      const getCachedDeckMat = (t: TileData) => {
        const key = `${t.type}_${t.height > 0 ? 1 : 0}_${Boolean(t.isSwitchActive)}_${Boolean(
          t.isHazardActive
        )}_${Boolean(t.isChargerUsed)}`;
        if (!deckMats[key]) {
          deckMats[key] = trackShared(deckMatForTile(t));
        }
        return deckMats[key];
      };

      // Scene Dynamic Containers
      const boardGroup = new THREE.Group();
      scene.add(boardGroup);

      const ghostGroup = new THREE.Group();
      scene.add(ghostGroup);

      const particlesGroup = new THREE.Group();
      scene.add(particlesGroup);

      const hoverRing = new THREE.Mesh(
        trackShared(new THREE.RingGeometry(0.38, 0.45, 4)),
        trackShared(
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78,
          })
        )
      );
      hoverRing.rotation.x = -Math.PI / 2;
      hoverRing.rotation.z = Math.PI / 4;
      hoverRing.visible = false;
      scene.add(hoverRing);

      // Animated prop references updated every frame
      const animatedCrystals: { group: THREE.Group; baseY: number; phase: number }[] = [];
      const animatedPortals: THREE.Mesh[] = [];
      const animatedLaserBeams: THREE.Mesh[] = [];
      const animatedGhostBeacons: THREE.Mesh[] = [];
      let flagMeshRef: THREE.Mesh | null = null;
      let errorHaloRef: THREE.Mesh | null = null;
      const clickableMeshes: THREE.Mesh[] = [];
      let boardDisposables: { dispose: () => void }[] = [];

      const rebuildBoard = () => {
        // Dispose previous per-board disposables
        boardDisposables.forEach((d) => d.dispose());
        boardDisposables = [];
        boardGroup.clear();
        animatedCrystals.length = 0;
        animatedPortals.length = 0;
        animatedLaserBeams.length = 0;
        clickableMeshes.length = 0;
        flagMeshRef = null;
        errorHaloRef = null;

        const { level, tiles, colorblindMode, errorTile } = propsRef.current;
        const pos = new THREE.Vector3();

        for (let gy = 0; gy < level.gridHeight; gy++) {
          for (let gx = 0; gx < level.gridWidth; gx++) {
            const t = tiles[gy]?.[gx];
            if (!t || t.type === 'EMPTY') continue;

            gridToWorld(gx, gy, t.height, level.gridWidth, level.gridHeight, pos);
            const tileGroup = new THREE.Group();
            tileGroup.position.set(pos.x, 0, pos.z);

            const topY = pos.y;
            const foundationDepth = topY + 1.55;

            // 1. Deep Floating Pillar Beneath Tile
            const pillarGeo = new THREE.BoxGeometry(0.92, foundationDepth, 0.92);
            boardDisposables.push(pillarGeo);
            const pillar = new THREE.Mesh(pillarGeo, pillarMat);
            pillar.position.y = topY - foundationDepth / 2 - 0.14;
            pillar.receiveShadow = true;
            tileGroup.add(pillar);

            // 2. Heavy Beveled Cap Block (extrude bevel extends +0.04 above local origin -> top at topY + 0.022)
            const capMesh = new THREE.Mesh(capGeo, rimSlateMat);
            capMesh.position.y = topY - 0.018;
            capMesh.castShadow = true;
            capMesh.receiveShadow = true;
            tileGroup.add(capMesh);

            // Clickable top deck with glowing rim texture sitting cleanly above capMesh top (topY + 0.025)
            const deck = new THREE.Mesh(deckGeo, getCachedDeckMat(t));
            deck.position.y = topY + 0.025;
            deck.receiveShadow = true;
            deck.userData = { gx, gy };
            tileGroup.add(deck);
            clickableMeshes.push(deck);

            // Cyan Side LED Slits along outer perimeter
            if (gy === level.gridHeight - 1 || tiles[gy + 1]?.[gx]?.type === 'EMPTY') {
              const slitFront = new THREE.Mesh(sideSlitGeo, cyanSlitMat);
              slitFront.position.set(0, topY - 0.08, 0.51);
              tileGroup.add(slitFront);
            }
            if (gx === level.gridWidth - 1 || tiles[gy]?.[gx + 1]?.type === 'EMPTY') {
              const slitRight = new THREE.Mesh(sideSlitGeo, cyanSlitMat);
              slitRight.rotation.y = Math.PI / 2;
              slitRight.position.set(0.51, topY - 0.08, 0);
              tileGroup.add(slitRight);
            }

            // 3. Start Spawn Glowing Cyan Circular Pedestal (matches screenshot)
            if (gx === level.startPos.x && gy === level.startPos.y) {
              const padGeo = new THREE.CylinderGeometry(0.4, 0.44, 0.07, 28);
              const padMat = new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                roughness: 0.35,
                metalness: 0.65,
              });
              const ringGeo = new THREE.TorusGeometry(0.36, 0.036, 12, 32);
              const ringMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
              boardDisposables.push(padGeo, padMat, ringGeo, ringMat);

              const pad = new THREE.Mesh(padGeo, padMat);
              pad.position.y = topY + 0.055;
              pad.receiveShadow = true;
              tileGroup.add(pad);

              const ring = new THREE.Mesh(ringGeo, ringMat);
              ring.rotation.x = Math.PI / 2;
              ring.position.y = topY + 0.095;
              tileGroup.add(ring);
            }

            // 4. GOAL Bullseye Target Pad + Golden Pole + Red Pennant Flag
            if (t.type === 'GOAL') {
              const bullOuterGeo = new THREE.TorusGeometry(0.35, 0.038, 12, 32);
              const bullInnerGeo = new THREE.TorusGeometry(0.2, 0.032, 12, 28);
              const bullMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
              const bullCoreMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
              const poleGeo = new THREE.CylinderGeometry(0.025, 0.03, 0.86, 12);
              const finialGeo = new THREE.SphereGeometry(0.055, 14, 12);
              const flagGeo = new THREE.PlaneGeometry(0.38, 0.24, 6, 2);
              const flagMat = new THREE.MeshStandardMaterial({
                color: 0xef4444,
                emissive: 0x991b1b,
                emissiveIntensity: 0.35,
                roughness: 0.45,
                side: THREE.DoubleSide,
              });
              boardDisposables.push(
                bullOuterGeo,
                bullInnerGeo,
                bullMat,
                bullCoreMat,
                poleGeo,
                finialGeo,
                flagGeo,
                flagMat
              );

              const bullOuter = new THREE.Mesh(bullOuterGeo, bullMat);
              bullOuter.rotation.x = Math.PI / 2;
              bullOuter.position.y = topY + 0.055;
              tileGroup.add(bullOuter);

              const bullInner = new THREE.Mesh(bullInnerGeo, bullCoreMat);
              bullInner.rotation.x = Math.PI / 2;
              bullInner.position.y = topY + 0.06;
              tileGroup.add(bullInner);

              const pole = new THREE.Mesh(poleGeo, chestGoldMat);
              pole.position.y = topY + 0.46;
              pole.castShadow = true;
              tileGroup.add(pole);

              const finial = new THREE.Mesh(finialGeo, chestGoldMat);
              finial.position.y = topY + 0.91;
              tileGroup.add(finial);

              const flag = new THREE.Mesh(flagGeo, flagMat);
              flag.position.set(0.2, topY + 0.75, 0);
              flag.castShadow = true;
              tileGroup.add(flag);
              flagMeshRef = flag;
            }

            // 5. Colorblind Raised Markers on COLOR_BLUE / COLOR_YELLOW
            if (colorblindMode && (t.type === 'COLOR_BLUE' || t.type === 'COLOR_YELLOW')) {
              const markerGeo =
                t.type === 'COLOR_BLUE'
                  ? new THREE.OctahedronGeometry(0.11, 0)
                  : new THREE.ConeGeometry(0.11, 0.14, 3);
              const markerMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
              boardDisposables.push(markerGeo, markerMat);
              const mk = new THREE.Mesh(markerGeo, markerMat);
              mk.position.y = topY + 0.09;
              tileGroup.add(mk);
            }

            // 6. SWITCH Pad
            if (t.type === 'SWITCH') {
              const swGeo = new THREE.CylinderGeometry(0.2, 0.24, t.isSwitchActive ? 0.05 : 0.11, 18);
              const swMat = new THREE.MeshStandardMaterial({
                color: t.isSwitchActive ? 0x34d399 : 0xfbbf24,
                emissive: t.isSwitchActive ? 0x10b981 : 0xd97706,
                emissiveIntensity: 0.7,
                roughness: 0.25,
                metalness: 0.3,
              });
              boardDisposables.push(swGeo, swMat);
              const swMesh = new THREE.Mesh(swGeo, swMat);
              swMesh.position.y = topY + (t.isSwitchActive ? 0.05 : 0.08);
              tileGroup.add(swMesh);
            }

            // 7. HAZARD Laser Posts & Beams (oriented perpendicular to corridor travel)
            if (t.type === 'HAZARD') {
              const hasW = gx > 0 && Boolean(tiles[gy]?.[gx - 1] && tiles[gy][gx - 1].type !== 'EMPTY');
              const hasE =
                gx < level.gridWidth - 1 &&
                Boolean(tiles[gy]?.[gx + 1] && tiles[gy][gx + 1].type !== 'EMPTY');
              const hasN = gy > 0 && Boolean(tiles[gy - 1]?.[gx] && tiles[gy - 1][gx].type !== 'EMPTY');
              const hasS =
                gy < level.gridHeight - 1 &&
                Boolean(tiles[gy + 1]?.[gx] && tiles[gy + 1][gx].type !== 'EMPTY');

              const horizThrough = hasW && hasE;
              const vertThrough = hasN && hasS;
              // Base geometry puts posts along local Z (z = ±0.38) and beams across local Z,
              // so gateYaw = 0 blocks East-West (W<->E) movement, Math.PI/2 blocks North-South (N<->S).
              let gateYaw = 0;
              if (horizThrough && !vertThrough) {
                gateYaw = 0;
              } else if (vertThrough && !horizThrough) {
                gateYaw = Math.PI / 2;
              } else if ((hasW || hasE) && !(hasN || hasS)) {
                gateYaw = 0;
              } else if ((hasN || hasS) && !(hasW || hasE)) {
                gateYaw = Math.PI / 2;
              } else if ((hasW && hasS && !hasE && !hasN) || (hasE && hasN && !hasW && !hasS)) {
                gateYaw = Math.PI / 4;
              } else if ((hasE && hasS && !hasW && !hasN) || (hasW && hasN && !hasE && !hasS)) {
                gateYaw = -Math.PI / 4;
              } else {
                gateYaw =
                  level.startDir === 'NORTH' || level.startDir === 'SOUTH' ? Math.PI / 2 : 0;
              }

              const hazardGate = new THREE.Group();
              hazardGate.position.set(0, topY, 0);
              hazardGate.rotation.y = gateYaw;

              const postGeo = new THREE.CylinderGeometry(0.055, 0.072, 0.44, 12);
              const postMat = new THREE.MeshStandardMaterial({
                color: 0x334155,
                roughness: 0.36,
                metalness: 0.68,
              });
              const emitterMat = new THREE.MeshStandardMaterial({
                color: t.isHazardActive ? 0xf43f5e : 0x475569,
                emissive: t.isHazardActive ? 0xe11d48 : 0x0f172a,
                emissiveIntensity: t.isHazardActive ? 1.4 : 0.1,
                roughness: 0.25,
                metalness: 0.4,
              });
              const capGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.045, 12);
              boardDisposables.push(postGeo, postMat, emitterMat, capGeo);

              for (const side of [-1, 1]) {
                const post = new THREE.Mesh(postGeo, postMat);
                post.position.set(0, 0.24, side * 0.38);
                post.castShadow = true;
                hazardGate.add(post);

                const cap = new THREE.Mesh(capGeo, emitterMat);
                cap.position.set(0, 0.46, side * 0.38);
                hazardGate.add(cap);
              }

              if (t.isHazardActive) {
                const beamCoreGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.74, 10);
                const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe4e6 });
                const beamHaloGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.74, 12);
                const beamHaloMat = new THREE.MeshBasicMaterial({
                  color: 0xf43f5e,
                  transparent: true,
                  opacity: 0.42,
                  depthWrite: false,
                  blending: THREE.AdditiveBlending,
                });
                boardDisposables.push(beamCoreGeo, beamCoreMat, beamHaloGeo, beamHaloMat);

                for (const by of [0.18, 0.34]) {
                  const core = new THREE.Mesh(beamCoreGeo, beamCoreMat);
                  core.rotation.x = Math.PI / 2;
                  core.position.set(0, by, 0);
                  hazardGate.add(core);

                  const halo = new THREE.Mesh(beamHaloGeo, beamHaloMat);
                  halo.rotation.x = Math.PI / 2;
                  halo.position.set(0, by, 0);
                  hazardGate.add(halo);
                  animatedLaserBeams.push(halo);
                }
              }

              tileGroup.add(hazardGate);
            }

            // 8. PORTAL Dual Spinning Quantum Rings
            if (t.type === 'PORTAL') {
              const pRingGeo = new THREE.TorusGeometry(0.3, 0.032, 10, 28);
              const pRingMat = new THREE.MeshBasicMaterial({
                color: t.portalPairId === 2 ? 0xf59e0b : 0x22d3ee,
              });
              boardDisposables.push(pRingGeo, pRingMat);
              const pRing = new THREE.Mesh(pRingGeo, pRingMat);
              pRing.position.y = topY + 0.34;
              tileGroup.add(pRing);
              animatedPortals.push(pRing);
            }

            // 9. CHARGER Battery Ring
            if (t.type === 'CHARGER' && !t.isChargerUsed) {
              const chGeo = new THREE.TorusGeometry(0.28, 0.025, 10, 24);
              const chMat = new THREE.MeshBasicMaterial({ color: 0xa3e635 });
              boardDisposables.push(chGeo, chMat);
              const ch = new THREE.Mesh(chGeo, chMat);
              ch.rotation.x = Math.PI / 2;
              ch.position.y = topY + 0.07;
              tileGroup.add(ch);
            }

            // 10. Golden 3D Treasure Chest / Crate (matches front golden chest in reference!)
            if (t.hasCrate) {
              const crateGroup = new THREE.Group();
              crateGroup.position.y = topY + 0.04;

              const cBase = new THREE.Mesh(chestBaseGeo, chestGoldMat);
              cBase.position.y = 0.15;
              cBase.castShadow = true;
              cBase.receiveShadow = true;
              crateGroup.add(cBase);

              const cLid = new THREE.Mesh(chestLidGeo, chestTrimMat);
              cLid.position.y = 0.37;
              cLid.castShadow = true;
              crateGroup.add(cLid);

              const cClasp = new THREE.Mesh(chestClaspGeo, silverClaspMat);
              cClasp.position.set(0, 0.28, 0.31);
              crateGroup.add(cClasp);

              const cStrapL = new THREE.Mesh(chestStrapGeo, silverClaspMat);
              cStrapL.position.set(-0.2, 0.22, 0);
              crateGroup.add(cStrapL);

              const cStrapR = new THREE.Mesh(chestStrapGeo, silverClaspMat);
              cStrapR.position.set(0.2, 0.22, 0);
              crateGroup.add(cStrapR);

              tileGroup.add(crateGroup);
            }

            // 11. Faceted Luminous Cyan 3D Octahedron Crystal (matches floating crystals!)
            if (t.hasCrystal) {
              const cGlowMat = new THREE.MeshBasicMaterial({
                map: softGlowTex,
                color: 0x38bdf8,
                transparent: true,
                opacity: 0.72,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
              });
              const cGlowGeo = new THREE.PlaneGeometry(0.74, 0.74);
              cGlowGeo.rotateX(-Math.PI / 2);
              boardDisposables.push(cGlowMat, cGlowGeo);

              const floorGlow = new THREE.Mesh(cGlowGeo, cGlowMat);
              floorGlow.position.y = topY + 0.04;
              tileGroup.add(floorGlow);

              const cGroup = new THREE.Group();
              const baseCY = topY + 0.54;
              cGroup.position.y = baseCY;

              const outerCrystal = new THREE.Mesh(crystalOuterGeo, crystalMat);
              outerCrystal.castShadow = true;
              cGroup.add(outerCrystal);

              const innerCrystal = new THREE.Mesh(crystalInnerGeo, crystalInnerMat);
              cGroup.add(innerCrystal);

              tileGroup.add(cGroup);
              animatedCrystals.push({
                group: cGroup,
                baseY: baseCY,
                phase: (gx * 0.7 + gy * 1.1) % (Math.PI * 2),
              });
            }

            // 12. Error Tile Highlight Ring
            if (errorTile && errorTile.x === gx && errorTile.y === gy) {
              const errGeo = new THREE.RingGeometry(0.32, 0.44, 24);
              const errMat = new THREE.MeshBasicMaterial({
                color: 0xf43f5e,
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.9,
              });
              boardDisposables.push(errGeo, errMat);
              const errMesh = new THREE.Mesh(errGeo, errMat);
              errMesh.rotation.x = -Math.PI / 2;
              errMesh.position.y = topY + 0.05;
              tileGroup.add(errMesh);
              errorHaloRef = errMesh;
            }

            boardGroup.add(tileGroup);
          }
        }
      };

      // Modern Semi-Transparent Holographic AR Floor Path Builder (sleek ribbons + chevrons + beacons)
      let ghostDisposables: { dispose: () => void }[] = [];
      const rebuildGhost = () => {
        ghostDisposables.forEach((d) => d.dispose());
        ghostDisposables = [];
        animatedGhostBeacons.length = 0;
        ghostGroup.clear();

        const { ghostPath, showGhostPath, isSimulating, victoryActive, level } = propsRef.current;
        if (
          !showGhostPath ||
          isSimulating ||
          victoryActive ||
          !ghostPath ||
          ghostPath.points.length === 0
        ) {
          return;
        }

        const pts = ghostPath.points;
        const hasFailEnd =
          pts[pts.length - 1]?.status === 'FAIL' || Boolean(ghostPath.failureCoord);
        const trailHex = ghostPath.success ? 0x34d399 : hasFailEnd ? 0xfb7185 : 0x38bdf8;
        const chevronHex = ghostPath.success ? 0xd1fae5 : hasFailEnd ? 0xffe4e6 : 0xe0f2fe;

        const ribbonMat = new THREE.MeshBasicMaterial({
          map: holoRibbonTex,
          color: trailHex,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          side: THREE.DoubleSide,
        });
        const chevronMat = new THREE.MeshBasicMaterial({
          map: holoChevronTex,
          color: chevronHex,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const waypointMat = new THREE.MeshBasicMaterial({
          color: trailHex,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const waypointGeo = new THREE.RingGeometry(0.11, 0.17, 20);
        waypointGeo.rotateX(-Math.PI / 2);
        const chevronGeo = new THREE.PlaneGeometry(0.38, 0.38);
        chevronGeo.rotateX(-Math.PI / 2);
        ghostDisposables.push(ribbonMat, chevronMat, waypointMat, waypointGeo, chevronGeo);

        const portalNodes: THREE.Vector3[] = [];
        const p0 = new THREE.Vector3();
        const p1 = new THREE.Vector3();

        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const curr = pts[i];
          gridToWorld(prev.x, prev.y, prev.height, level.gridWidth, level.gridHeight, p0);
          gridToWorld(curr.x, curr.y, curr.height, level.gridWidth, level.gridHeight, p1);
          p0.y += 0.068;
          p1.y += 0.068;

          const isTeleportJump = Math.abs(curr.x - prev.x) + Math.abs(curr.y - prev.y) > 1;
          if (isTeleportJump) {
            portalNodes.push(p0.clone(), p1.clone());
            continue;
          }

          const heightChanged = prev.height !== curr.height;
          const subSteps = heightChanged ? 4 : 1;

          for (let s = 0; s < subSteps; s++) {
            const t0 = s / subSteps;
            const t1 = (s + 1) / subSteps;
            const a = new THREE.Vector3().lerpVectors(p0, p1, t0);
            const b = new THREE.Vector3().lerpVectors(p0, p1, t1);
            if (heightChanged) {
              a.y += Math.sin(t0 * Math.PI) * 0.36;
              b.y += Math.sin(t1 * Math.PI) * 0.36;
            }

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dz = b.z - a.z;
            const horizLen = Math.hypot(dx, dz);
            const segLen = Math.hypot(horizLen, dy);
            if (segLen < 0.02) continue;

            const segGeo = new THREE.PlaneGeometry(0.36, segLen * 1.04);
            segGeo.rotateX(-Math.PI / 2);
            ghostDisposables.push(segGeo);

            const segMesh = new THREE.Mesh(segGeo, ribbonMat);
            segMesh.renderOrder = 2;
            segMesh.rotation.order = 'YXZ';
            segMesh.rotation.y = Math.atan2(dx, dz);
            segMesh.rotation.x = -Math.atan2(dy, Math.max(0.001, horizLen));
            segMesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
            ghostGroup.add(segMesh);
          }

          // Directional glowing hologram chevron at midpoint of the tile step
          const mdx = p1.x - p0.x;
          const mdy = p1.y - p0.y;
          const mdz = p1.z - p0.z;
          const mHoriz = Math.hypot(mdx, mdz);
          if (mHoriz > 0.05) {
            const chev = new THREE.Mesh(chevronGeo, chevronMat);
            chev.renderOrder = 3;
            chev.rotation.order = 'YXZ';
            chev.rotation.y = Math.atan2(mdx, mdz);
            chev.rotation.x = -Math.atan2(mdy, mHoriz);
            chev.position.set(
              (p0.x + p1.x) / 2,
              (p0.y + p1.y) / 2 + (heightChanged ? 0.37 : 0.015),
              (p0.z + p1.z) / 2
            );
            ghostGroup.add(chev);
          }

          // Subtle translucent waypoint ring on intermediate tile
          if (i < pts.length - 1) {
            const wp = new THREE.Mesh(waypointGeo, waypointMat);
            wp.renderOrder = 3;
            wp.position.set(p1.x, p1.y + 0.01, p1.z);
            ghostGroup.add(wp);
          }
        }

        // Translucent violet teleport warp rings on portal entry & exit waypoints
        if (portalNodes.length > 0) {
          const pWarpGeo = new THREE.RingGeometry(0.24, 0.34, 24);
          pWarpGeo.rotateX(-Math.PI / 2);
          const pWarpMat = new THREE.MeshBasicMaterial({
            color: 0xc084fc,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          ghostDisposables.push(pWarpGeo, pWarpMat);
          for (const pn of portalNodes) {
            const ring = new THREE.Mesh(pWarpGeo, pWarpMat);
            ring.renderOrder = 4;
            ring.position.set(pn.x, pn.y + 0.024, pn.z);
            ghostGroup.add(ring);
            animatedGhostBeacons.push(ring);
          }
        }

        // Final endpoint hologram beacon ring + directional chevron (above Goal bullseye ring)
        const lastPt = pts[pts.length - 1];
        const endPos = new THREE.Vector3();
        gridToWorld(lastPt.x, lastPt.y, lastPt.height, level.gridWidth, level.gridHeight, endPos);
        endPos.y += 0.105;

        const beaconColor =
          lastPt.status === 'FAIL'
            ? 0xfb7185
            : ghostPath.success
            ? 0x34d399
            : 0x38bdf8;
        const endRingGeo = new THREE.RingGeometry(0.22, 0.32, 28);
        endRingGeo.rotateX(-Math.PI / 2);
        const endRingMat = new THREE.MeshBasicMaterial({
          color: beaconColor,
          transparent: true,
          opacity: 0.86,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const endFillGeo = new THREE.CircleGeometry(0.22, 24);
        endFillGeo.rotateX(-Math.PI / 2);
        const endFillMat = new THREE.MeshBasicMaterial({
          color: beaconColor,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        ghostDisposables.push(endRingGeo, endRingMat, endFillGeo, endFillMat);

        const endRing = new THREE.Mesh(endRingGeo, endRingMat);
        endRing.renderOrder = 4;
        endRing.position.copy(endPos);
        ghostGroup.add(endRing);
        animatedGhostBeacons.push(endRing);

        const endFill = new THREE.Mesh(endFillGeo, endFillMat);
        endFill.renderOrder = 3;
        endFill.position.copy(endPos);
        ghostGroup.add(endFill);

        if (lastPt.status !== 'FAIL') {
          const endChev = new THREE.Mesh(chevronGeo, chevronMat);
          endChev.renderOrder = 5;
          endChev.position.set(endPos.x, endPos.y + 0.015, endPos.z);
          endChev.rotation.y = DIR_YAW[lastPt.dir];
          ghostGroup.add(endChev);
        }

        if (!ghostPath.success && ghostPath.failureCoord) {
          const fc = ghostPath.failureCoord;
          const failTile = propsRef.current.tiles[fc.y]?.[fc.x];
          const failPos = new THREE.Vector3();
          gridToWorld(
            fc.x,
            fc.y,
            failTile ? failTile.height : 0,
            level.gridWidth,
            level.gridHeight,
            failPos
          );
          const fGeo = new THREE.RingGeometry(0.24, 0.35, 24);
          fGeo.rotateX(-Math.PI / 2);
          const fMat = new THREE.MeshBasicMaterial({
            color: 0xfb7185,
            transparent: true,
            opacity: 0.82,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          ghostDisposables.push(fGeo, fMat);
          const fMesh = new THREE.Mesh(fGeo, fMat);
          fMesh.renderOrder = 5;
          fMesh.position.set(failPos.x, failPos.y + 0.11, failPos.z);
          ghostGroup.add(fMesh);
          animatedGhostBeacons.push(fMesh);
        }
      };

      // Odibot 3D Model Holder
      let robotHandles: Odibot3DHandles | null = null;
      const robotAnchor = new THREE.Group();
      scene.add(robotAnchor);

      const rebuildRobot = () => {
        if (robotHandles) {
          robotAnchor.remove(robotHandles.root);
          robotHandles.dispose();
        }
        const skin =
          ROBOT_SKINS.find((s) => s.id === propsRef.current.skinId) || ROBOT_SKINS[0];
        robotHandles = buildOdibot3D(skin, propsRef.current.equippedItems);
        robotAnchor.add(robotHandles.root);
      };

      // 3D Particle Burst System
      const activeParticles: Particle3D[] = [];
      const particleGeo = trackShared(new THREE.OctahedronGeometry(0.065, 0));

      const spawnBurst = (x: number, y: number, z: number, colorHex: number, count: number) => {
        for (let i = 0; i < count; i++) {
          if (activeParticles.length > 90) break;
          const mat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: 1,
          });
          const mesh = new THREE.Mesh(particleGeo, mat);
          mesh.position.set(x, y, z);
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.2 + Math.random() * 2.4;
          particlesGroup.add(mesh);
          activeParticles.push({
            mesh,
            vx: Math.cos(ang) * spd,
            vy: 1.5 + Math.random() * 2.5,
            vz: Math.sin(ang) * spd,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.4,
            gravity: 5.5,
          });
        }
      };

      const renderOnce = () => {
        if (disposed) return;
        const cur = propsRef.current;
        const ra = robotAnimRef.current;
        gridToWorld(
          ra.gridX,
          ra.gridY,
          ra.gridH,
          cur.level.gridWidth,
          cur.level.gridHeight,
          _tmpVec
        );
        robotAnchor.position.set(_tmpVec.x, _tmpVec.y + 0.04, _tmpVec.z);
        robotAnchor.rotation.y = ra.currentYaw;
        const skin = ROBOT_SKINS.find((s) => s.id === cur.skinId) || ROBOT_SKINS[0];
        robotHandles?.updatePose({
          elapsed: 0,
          dt: 0,
          mood: 'idle',
          visorColor: skin.visorColor,
          isBlinking: false,
          isMoving: false,
          isJumping: false,
          isCelebrating: cur.victoryActive,
          leanAngle: ra.leanAngle,
          squashX: 1,
          squashY: 1,
          jumpArc: 0,
          actionPulse: 0,
        });
        env.update(0, 0);
        controls.update();
        renderer.render(scene, camera);
      };

      let disposed = false;

      // Build initial board, ghost, robot & draw Frame 1 immediately (even if paused behind a guide/briefing modal)
      rebuildBoard();
      rebuildGhost();
      rebuildRobot();

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      renderOnce();

      sceneApiRef.current = {
        ...sceneApiRef.current,
        camera,
        controls,
        rebuildBoard,
        rebuildGhost,
        rebuildRobot,
        renderOnce,
        updateBiome: (zoneId: string, isNeon: boolean) => {
          env.updateBiome(getSectorBiome(zoneId), isNeon);
          if (scene.fog instanceof THREE.FogExp2) {
            scene.fog.color.setHex(isNeon ? 0x133888 : 0x1d4ed8);
          }
        },
        spawnBurst,
        computeIdealCamera,
      };

      // Raycasting for tile hover & click
      const raycaster = new THREE.Raycaster();
      const pointerNDC = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };
      let lastHoverCheck = 0;

      const updatePointer = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNDC.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNDC.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (ev: PointerEvent) => {
        pointerDownPos = { x: ev.clientX, y: ev.clientY };
      };

      const onPointerMove = (ev: PointerEvent) => {
        const now = performance.now();
        if (now - lastHoverCheck < 50) return;
        lastHoverCheck = now;
        updatePointer(ev);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const hitObj = hits[0].object;
          const { gx, gy } = hitObj.userData as { gx: number; gy: number };
          const tile = propsRef.current.tiles[gy]?.[gx];
          if (tile) {
            gridToWorld(
              gx,
              gy,
              tile.height,
              propsRef.current.level.gridWidth,
              propsRef.current.level.gridHeight,
              _tmpVec
            );
            hoverRing.position.set(_tmpVec.x, _tmpVec.y + 0.055, _tmpVec.z);
            hoverRing.visible = true;
            renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }
        hoverRing.visible = false;
        renderer.domElement.style.cursor = 'grab';
      };

      const onPointerUp = (ev: PointerEvent) => {
        const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
        if (moved > 8) return;
        updatePointer(ev);
        raycaster.setFromCamera(pointerNDC, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0 && propsRef.current.onTileClick) {
          const { gx, gy } = hits[0].object.userData as { gx: number; gy: number };
          propsRef.current.onTileClick(gx, gy);
        }
      };

      const onContextLost = (e: Event) => {
        e.preventDefault();
        propsRef.current.onWebglUnavailable?.();
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);

      // Resize observer
      const handleResize = () => {
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      const resizeObs =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
      resizeObs?.observe(container);
      window.addEventListener('resize', handleResize);

      // Main 60fps Game Loop with Software-WebGL GPU Fence Guard
      const startTimeMs = performance.now();
      let lastTimeMs = startTimeMs;
      let rafId = 0;
      let timerId = 0;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timerId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timerId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timerId = window.setTimeout(cb, 80);
          }
        };
        timerId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;

        const nowMs = performance.now();
        const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
        lastTimeMs = nowMs;
        const elapsed = (nowMs - startTimeMs) / 1000;
        const cur = propsRef.current;

        if (!cur.isPaused && !document.hidden) {
          // 1. Update Cosmic Sky, Planet, Clouds, Asteroids
          env.update(elapsed, dt);

          // 2. Animate Crystals, Portals, Waving Goal Flag, Error Halo
          for (const c of animatedCrystals) {
            c.group.position.y = c.baseY + Math.sin(elapsed * 2.6 + c.phase) * 0.085;
            c.group.rotation.y = elapsed * 1.45 + c.phase;
          }
          for (const p of animatedPortals) {
            p.rotation.y += dt * 2.1;
            p.rotation.x = Math.sin(elapsed * 2) * 0.22;
          }
          if (flagMeshRef) {
            const posAttr = flagMeshRef.geometry.attributes.position;
            for (let i = 0; i < posAttr.count; i++) {
              const fx = posAttr.getX(i);
              const waveAmt = Math.max(0, (fx + 0.19) * 0.24);
              posAttr.setZ(i, Math.sin(elapsed * 6.5 - fx * 9) * waveAmt);
            }
            posAttr.needsUpdate = true;
          }
          if (errorHaloRef) {
            const pulse = 1 + Math.sin(elapsed * 8) * 0.12;
            errorHaloRef.scale.set(pulse, pulse, 1);
          }
          // Flowing holographic trail UV animation & pulsing beacons / laser sheaths
          holoRibbonTex.offset.y = (holoRibbonTex.offset.y + dt * 1.15) % 1;
          for (const b of animatedGhostBeacons) {
            const s = 1 + Math.sin(elapsed * 4.5) * 0.09;
            b.scale.set(s, s, 1);
          }
          for (const halo of animatedLaserBeams) {
            const lp = 0.85 + Math.sin(elapsed * 12) * 0.22;
            halo.scale.set(lp, 1, lp);
          }

          // 3. Advance Odibot Movement & Turning Kinematics
          const ra = robotAnimRef.current;
          if (ra.landingBounce > 0) ra.landingBounce = Math.max(0, ra.landingBounce - dt * 4.5);
          if (ra.actionPulse > 0) ra.actionPulse = Math.max(0, ra.actionPulse - dt * 2.2);

          ra.blinkTimer -= dt;
          if (ra.blinkTimer <= 0) {
            ra.isBlinking = !ra.isBlinking;
            ra.blinkTimer = ra.isBlinking ? 0.13 : 2.3 + Math.random() * 2.8;
          }

          if (ra.animProgress < 1) {
            const speedMult = cur.isSimulating
              ? Math.max(0.55, Math.min(2.1, cur.simulationSpeed || 1))
              : 1;
            const animSpeed =
              (ra.isJumping ? (cur.isSimulating ? 4.4 : 5.4) : cur.isSimulating ? 5.6 : 7.2) *
              speedMult;
            ra.animProgress = Math.min(1, ra.animProgress + dt * animSpeed);

            const t = ra.animProgress;
            const ease = 1 - Math.pow(1 - t, 3);

            if (ra.isMoving) {
              if (!ra.isTurning) {
                ra.currentYaw = ra.targetYaw;
              }
              if (ra.isJumping) {
                ra.jumpArc = Math.sin(t * Math.PI) * 0.72;
                const stretch = Math.sin(t * Math.PI);
                ra.squashY = 1 + stretch * 0.22;
                ra.squashX = 1 - stretch * 0.1;
                ra.leanAngle = Math.cos(t * Math.PI) * 0.2;
              } else {
                ra.jumpArc = Math.abs(Math.sin(t * Math.PI * 2)) * 0.1;
                ra.squashY = 1 + Math.sin(t * Math.PI * 2) * 0.05;
                ra.squashX = 1 - Math.sin(t * Math.PI * 2) * 0.03;
                ra.leanAngle = Math.sin(t * Math.PI) * 0.15;
              }
            }

            if (ra.isTurning) {
              ra.currentYaw = ra.fromYaw + (ra.targetYaw - ra.fromYaw) * ease;
              const turnDelta = ra.targetYaw - ra.fromYaw;
              if (!ra.isMoving) {
                ra.leanAngle = Math.sin(t * Math.PI) * Math.sign(turnDelta || 1) * 0.15;
              }
            }

            if (ra.animProgress >= 1) {
              if (ra.isJumping) ra.landingBounce = 1;
              else if (ra.isMoving) ra.landingBounce = 0.4;
              ra.isMoving = false;
              ra.isJumping = false;
              ra.isTurning = false;
              ra.currentYaw = ra.targetYaw;
              ra.jumpArc = 0;
              ra.squashX = 1;
              ra.squashY = 1;
              ra.leanAngle = 0;
            }
          }

          const t = ra.animProgress;
          const ease = 1 - Math.pow(1 - t, 3);
          const curGX = ra.fromX + (ra.gridX - ra.fromX) * ease;
          const curGY = ra.fromY + (ra.gridY - ra.fromY) * ease;
          const curGH = ra.fromH + (ra.gridH - ra.fromH) * ease;
          gridToWorld(
            curGX,
            curGY,
            curGH,
            cur.level.gridWidth,
            cur.level.gridHeight,
            _tmpVec
          );
          robotAnchor.position.set(_tmpVec.x, _tmpVec.y + 0.04, _tmpVec.z);
          robotAnchor.rotation.y = ra.currentYaw;

          const skin = ROBOT_SKINS.find((s) => s.id === cur.skinId) || ROBOT_SKINS[0];
          const bounceSquash =
            ra.landingBounce > 0 ? Math.sin(ra.landingBounce * Math.PI) * 0.16 : 0;

          let visorMood: VisorMood = 'idle';
          if (cur.victoryActive || cur.isGreetingVoice) visorMood = 'celebrating';
          else if (cur.errorTile || (cur.batteryLevel !== null && cur.batteryLevel !== undefined && cur.batteryLevel <= 1))
            visorMood = 'shocked';
          else if (cur.isThinking) visorMood = 'thinking';
          else if (ra.isJumping) visorMood = 'excited';
          else if (ra.isMoving) visorMood = 'happy';

          robotHandles?.updatePose({
            elapsed,
            dt,
            mood: visorMood,
            visorColor: skin.visorColor,
            isBlinking: ra.isBlinking,
            isMoving: ra.isMoving,
            isJumping: ra.isJumping,
            isCelebrating: cur.victoryActive,
            leanAngle: ra.leanAngle,
            squashX: ra.squashX + bounceSquash * 0.85,
            squashY: ra.squashY - bounceSquash,
            jumpArc: ra.jumpArc,
            actionPulse: ra.actionPulse,
          });

          // 4. Update 3D Particle Bursts
          for (let i = activeParticles.length - 1; i >= 0; i--) {
            const p = activeParticles[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
              particlesGroup.remove(p.mesh);
              (p.mesh.material as THREE.Material).dispose();
              activeParticles.splice(i, 1);
              continue;
            }
            p.vy -= p.gravity * dt;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;
            p.mesh.rotation.x += dt * 6;
            p.mesh.rotation.y += dt * 6;
            const alpha = Math.max(0, 1 - p.life / p.maxLife);
            (p.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
            p.mesh.scale.setScalar(alpha);
          }

          // 5. Smooth Camera Commands or Follow-Robot Tracking
          if (camCommandRef.current.active) {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              camCommandRef.current.targetPos.x,
              lambda,
              dt
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              camCommandRef.current.targetPos.y,
              lambda,
              dt
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              camCommandRef.current.targetPos.z,
              lambda,
              dt
            );
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              camCommandRef.current.targetLook.x,
              lambda,
              dt
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              camCommandRef.current.targetLook.y,
              lambda,
              dt
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              camCommandRef.current.targetLook.z,
              lambda,
              dt
            );
            if (
              camera.position.distanceTo(camCommandRef.current.targetPos) < 0.04 &&
              controls.target.distanceTo(camCommandRef.current.targetLook) < 0.04
            ) {
              camCommandRef.current.active = false;
            }
          } else if (cur.followRobot) {
            _tmpCamOffset.subVectors(camera.position, controls.target);
            const targetY = robotAnchor.position.y + 0.35;
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              robotAnchor.position.x,
              5.5,
              dt
            );
            controls.target.y = THREE.MathUtils.damp(controls.target.y, targetY, 5.5, dt);
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              robotAnchor.position.z,
              5.5,
              dt
            );
            camera.position.copy(controls.target).add(_tmpCamOffset);
          }

          controls.update();
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) afterDraw(tick);
        else rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        disposed = true;
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
        resizeObs?.disconnect();
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        controls.dispose();
        boardDisposables.forEach((d) => d.dispose());
        ghostDisposables.forEach((d) => d.dispose());
        sharedDisposables.forEach((d) => d.dispose());
        activeParticles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
        robotHandles?.dispose();
        env.dispose();
        envRT?.dispose();
        renderer.dispose();
      };
    }, []);

    // Rebuild 3D island whenever tiles, level, colorblindMode, or errorTile changes
    useEffect(() => {
      sceneApiRef.current.rebuildBoard?.();
      sceneApiRef.current.renderOnce?.();
    }, [props.level, props.tiles, props.colorblindMode, props.errorTile]);

    // Reset camera smoothly when changing levels
    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api.camera || !api.controls || !api.computeIdealCamera) return;
      api.azimuthStep = 0;
      const { pos, look } = api.computeIdealCamera(0);
      api.camera.position.copy(pos);
      api.controls.target.copy(look);
      api.controls.update();
      camCommandRef.current.active = false;
      api.renderOnce?.();
    }, [props.level.id]);

    // Rebuild ghost hologram preview
    useEffect(() => {
      sceneApiRef.current.rebuildGhost?.();
      sceneApiRef.current.renderOnce?.();
    }, [props.ghostPath, props.showGhostPath, props.level.id, props.isSimulating, props.victoryActive]);

    // Rebuild 3D Odibot on skin / shop gear change
    useEffect(() => {
      sceneApiRef.current.rebuildRobot?.();
      sceneApiRef.current.renderOnce?.();
    }, [props.skinId, props.equippedItems]);

    // Sync sector biome and UI theme changes into 3D environment
    useEffect(() => {
      sceneApiRef.current.updateBiome?.(props.level.zoneId, props.uiTheme === 'neon');
      sceneApiRef.current.renderOnce?.();
    }, [props.level.zoneId, props.uiTheme]);

    // Sync robot state changes to 3D kinematics + burst particles
    useEffect(() => {
      const prev = prevRobotPropRef.current;
      const curr = props.robotState;
      prevRobotPropRef.current = curr;
      const ra = robotAnimRef.current;

      if (props.activeAction === 'RESET') {
        ra.fromX = curr.x;
        ra.fromY = curr.y;
        ra.fromH = curr.height;
        ra.gridX = curr.x;
        ra.gridY = curr.y;
        ra.gridH = curr.height;
        ra.dir = curr.dir;
        ra.currentYaw = DIR_YAW[curr.dir];
        ra.targetYaw = DIR_YAW[curr.dir];
        ra.animProgress = 1;
        ra.isMoving = false;
        ra.isJumping = false;
        ra.isTurning = false;
        ra.jumpArc = 0;
        ra.squashX = 1;
        ra.squashY = 1;
        ra.leanAngle = 0;
        ra.actionPulse = 0;
        return;
      }

      const prevEase = 1 - Math.pow(1 - ra.animProgress, 3);
      const liveX = ra.fromX + (ra.gridX - ra.fromX) * prevEase;
      const liveY = ra.fromY + (ra.gridY - ra.fromY) * prevEase;
      const liveH = ra.fromH + (ra.gridH - ra.fromH) * prevEase;

      if (prev.dir !== curr.dir || ra.dir !== curr.dir) {
        ra.dir = curr.dir;
        ra.isTurning = true;
        ra.fromYaw = ra.currentYaw;
        let diff = DIR_YAW[curr.dir] - (ra.currentYaw % (Math.PI * 2));
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        ra.targetYaw = ra.currentYaw + diff;
        ra.animProgress = 0;
      }

      if (
        prev.x !== curr.x ||
        prev.y !== curr.y ||
        prev.height !== curr.height ||
        ra.gridX !== curr.x ||
        ra.gridY !== curr.y ||
        ra.gridH !== curr.height
      ) {
        const manhattanDist = Math.abs(curr.x - prev.x) + Math.abs(curr.y - prev.y);
        const isPortalWarp = manhattanDist > 1.5;

        if (isPortalWarp) {
          // Teleport cleanly without sliding linearly through empty space
          ra.fromX = curr.x;
          ra.fromY = curr.y;
          ra.fromH = curr.height;
          ra.gridX = curr.x;
          ra.gridY = curr.y;
          ra.gridH = curr.height;
          ra.isMoving = false;
          ra.isJumping = false;
          ra.animProgress = 1;
          ra.actionPulse = 1;
        } else {
          ra.fromX = liveX;
          ra.fromY = liveY;
          ra.fromH = liveH;
          ra.gridX = curr.x;
          ra.gridY = curr.y;
          ra.gridH = curr.height;
          ra.isMoving = true;
          ra.isJumping = props.activeAction === 'JUMP';
          ra.animProgress = 0;
        }

        gridToWorld(
          curr.x,
          curr.y,
          curr.height,
          props.level.gridWidth,
          props.level.gridHeight,
          _tmpVec
        );
        sceneApiRef.current.spawnBurst?.(
          _tmpVec.x,
          _tmpVec.y + 0.2,
          _tmpVec.z,
          isPortalWarp ? 0xa855f7 : ra.isJumping ? 0xfacc15 : 0x22d3ee,
          isPortalWarp ? 18 : ra.isJumping ? 12 : 6
        );
      }

      if (props.activeAction === 'COLLECT') {
        ra.actionPulse = 1;
        gridToWorld(
          curr.x,
          curr.y,
          curr.height,
          props.level.gridWidth,
          props.level.gridHeight,
          _tmpVec
        );
        sceneApiRef.current.spawnBurst?.(_tmpVec.x, _tmpVec.y + 0.55, _tmpVec.z, 0x38bdf8, 18);
      }
    }, [props.robotState, props.activeAction, props.level.gridWidth, props.level.gridHeight]);

    // Trigger celebratory fireworks burst on victory
    useEffect(() => {
      if (!props.victoryActive) return;
      gridToWorld(
        props.robotState.x,
        props.robotState.y,
        props.robotState.height,
        props.level.gridWidth,
        props.level.gridHeight,
        _tmpVec
      );
      sceneApiRef.current.spawnBurst?.(_tmpVec.x, _tmpVec.y + 1.0, _tmpVec.z, 0xfacc15, 24);
      sceneApiRef.current.spawnBurst?.(_tmpVec.x - 0.6, _tmpVec.y + 1.2, _tmpVec.z, 0x22d3ee, 18);
      sceneApiRef.current.spawnBurst?.(_tmpVec.x + 0.6, _tmpVec.y + 1.2, _tmpVec.z, 0xf472b6, 18);
    }, [props.victoryActive, props.robotState, props.level.gridWidth, props.level.gridHeight]);

    return <div ref={mountRef} className="w-full h-full touch-none select-none" />;
  }
);

ThreeArenaCanvas.displayName = 'ThreeArenaCanvas';
