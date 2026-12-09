import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EquippedShopItems, RobotSkinId } from '../types/game';
import { ROBOT_SKINS } from '../data/skins';
import { buildOdibot3D, Odibot3DHandles } from '../three/odibotBuilder';
import { VisorMood } from '../three/proceduralTextures';
import { OdibotMood } from './OdibotMascot';

interface Odibot3DPreviewProps {
  skinId: RobotSkinId;
  equippedItems?: EquippedShopItems;
  mood?: OdibotMood;
  className?: string;
  onWebglUnavailable?: () => void;
}

function toVisorMood(mood: OdibotMood): VisorMood {
  if (mood === 'processing') return 'thinking';
  return mood;
}

export const Odibot3DPreview: React.FC<Odibot3DPreviewProps> = ({
  skinId,
  equippedItems,
  mood = 'happy',
  className = '',
  onWebglUnavailable,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({ skinId, equippedItems, mood, onWebglUnavailable });
  propsRef.current = { skinId, equippedItems, mood, onWebglUnavailable };

  const rebuildRobotRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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
        alpha: true,
      });
    } catch {
      propsRef.current.onWebglUnavailable?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(180, container.clientWidth);
    const initH = Math.max(180, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    }

    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 40);
    camera.position.set(0.75, 1.28, 2.72);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.35;
    controls.minPolarAngle = 0.65;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.target.set(0, 0.72, 0);
    controls.update();

    const onControlStart = () => {
      controls.autoRotate = false;
    };
    controls.addEventListener('start', onControlStart);

    // Studio Lighting (Warm Sun Key + Cool Hemi + Cyan Rim)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, isSoftwareGl ? 1.45 : 1.1);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.0);
    keyLight.position.set(3.2, 5.5, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 512;
      keyLight.shadow.mapSize.height = 512;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.25);
    rimLight.position.set(-4.0, 2.6, -3.5);
    scene.add(rimLight);

    // Sleek Turntable Pedestal Disc
    const pedestalGroup = new THREE.Group();
    const pedDiscGeo = new THREE.CylinderGeometry(0.68, 0.75, 0.065, 36);
    const pedDiscMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0F172A'),
      roughness: 0.3,
      metalness: 0.65,
    });
    const pedDisc = new THREE.Mesh(pedDiscGeo, pedDiscMat);
    pedDisc.position.y = -0.035;
    pedDisc.receiveShadow = true;
    pedestalGroup.add(pedDisc);

    const pedRimGeo = new THREE.TorusGeometry(0.69, 0.018, 10, 40);
    const pedRimMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22D3EE'),
      transparent: true,
      opacity: 0.88,
    });
    const pedRim = new THREE.Mesh(pedRimGeo, pedRimMat);
    pedRim.rotation.x = Math.PI / 2;
    pedRim.position.y = -0.005;
    pedestalGroup.add(pedRim);
    scene.add(pedestalGroup);

    let robotHandles: Odibot3DHandles | null = null;

    const rebuildRobot = () => {
      if (robotHandles) {
        scene.remove(robotHandles.root);
        robotHandles.dispose();
        robotHandles = null;
      }
      const skin =
        ROBOT_SKINS.find((s) => s.id === propsRef.current.skinId) || ROBOT_SKINS[0];
      robotHandles = buildOdibot3D(skin, propsRef.current.equippedItems);
      robotHandles.root.scale.setScalar(1.06);
      pedRimMat.color.set(skin.accentColor);
      scene.add(robotHandles.root);
    };

    rebuildRobotRef.current = rebuildRobot;
    rebuildRobot();

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (!disposed) {
        controls.update();
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let blinkTimer = 2.2;
    let isBlinking = false;

    const frame = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        if (!isBlinking) {
          isBlinking = true;
          blinkTimer = 0.14;
        } else {
          isBlinking = false;
          blinkTimer = 2.4 + Math.random() * 2.0;
        }
      }

      if (robotHandles) {
        const curSkin =
          ROBOT_SKINS.find((s) => s.id === propsRef.current.skinId) || ROBOT_SKINS[0];
        const m = propsRef.current.mood || 'happy';
        const isCelebrating = m === 'celebrating' || m === 'excited';
        const isMoving = m === 'moving';
        const isJumping = m === 'jumping';

        robotHandles.updatePose({
          elapsed,
          dt,
          mood: toVisorMood(m),
          visorColor: curSkin.visorColor,
          isBlinking,
          isMoving,
          isJumping,
          isCelebrating,
          leanAngle: isMoving ? 0.16 : 0,
          squashX: 1,
          squashY: 1,
          jumpArc: isJumping ? Math.abs(Math.sin(elapsed * 4.5)) * 0.25 : 0,
          actionPulse: 0,
        });
      }

      controls.update();
      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(loop);
        }, 140);
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };

    const loop = (now: number) => {
      frame(now);
      scheduleNext();
    };

    frame(performance.now());
    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      if (robotHandles) {
        scene.remove(robotHandles.root);
        robotHandles.dispose();
      }
      pedDiscGeo.dispose();
      pedDiscMat.dispose();
      pedRimGeo.dispose();
      pedRimMat.dispose();
      envRT?.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, []);

  useEffect(() => {
    rebuildRobotRef.current?.();
  }, [skinId, equippedItems]);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full select-none cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Pratinjau 3D Interaktif Odibot"
    />
  );
};
