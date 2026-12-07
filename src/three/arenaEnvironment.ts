import * as THREE from 'three';
import { SectorBiomePalette } from '../utils/sectorBiomes';
import {
  createPlanetTexture,
  createSkyDomeTexture,
  createSoftGlowTexture,
} from './proceduralTextures';

export interface ArenaEnvironmentHandles {
  root: THREE.Group;
  planetMesh: THREE.Mesh;
  cloudGroups: THREE.Group[];
  asteroids: { mesh: THREE.Mesh; baseY: number; speed: number; phase: number; rotSpeed: number }[];
  stars: THREE.Points;
  update: (elapsed: number, dt: number) => void;
  updateBiome: (biome: SectorBiomePalette, isNeon: boolean) => void;
  dispose: () => void;
}

export function createArenaEnvironment(
  initialBiome: SectorBiomePalette,
  isNeon: boolean
): ArenaEnvironmentHandles {
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Cosmic Blue Sky Dome
  let skyTex = createSkyDomeTexture(initialBiome, isNeon);
  const skyGeo = new THREE.SphereGeometry(72, 32, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  root.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // 2. Glowing Exoplanet / Earth in the Upper-Right Horizon
  const planetGroup = new THREE.Group();
  planetGroup.position.set(17.5, 11.2, -26);

  const planetTex = createPlanetTexture();
  const planetGeo = new THREE.SphereGeometry(6.4, 36, 28);
  const planetMat = new THREE.MeshStandardMaterial({
    map: planetTex,
    roughness: 0.48,
    metalness: 0.08,
    emissive: new THREE.Color('#0284C7'),
    emissiveIntensity: 0.32,
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  planetGroup.add(planetMesh);
  disposables.push(planetTex, planetGeo, planetMat);

  // Atmospheric Halo Rim around Planet
  const glowTex = createSoftGlowTexture();
  const haloGeo = new THREE.SphereGeometry(6.9, 32, 24);
  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38BDF8'),
    transparent: true,
    opacity: 0.24,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  planetGroup.add(haloMesh);
  disposables.push(glowTex, haloGeo, haloMat);

  root.add(planetGroup);

  // 3. Soft Volumetric Cloud Banks Framing the Floating Island
  const cloudGroups: THREE.Group[] = [];
  const cloudPuffGeo = new THREE.SphereGeometry(1, 16, 12);
  const cloudMatMain = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E0F2FE'),
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: 0.22,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: 0.9,
  });
  const cloudMatSoft = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#BAE6FD'),
    emissive: new THREE.Color('#1D4ED8'),
    emissiveIntensity: 0.25,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.78,
  });
  disposables.push(cloudPuffGeo, cloudMatMain, cloudMatSoft);

  const cloudAnchors: [number, number, number, number][] = [
    [-11.5, -3.6, -9.5, 1.5],
    [-4.5, -4.4, -12.0, 1.75],
    [5.8, -4.1, -11.2, 1.65],
    [12.4, -3.5, -6.5, 1.4],
    [-12.8, -3.9, 2.5, 1.35],
    [11.6, -4.3, 4.8, 1.45],
    [-2.0, -5.0, 9.8, 1.6],
    [6.5, -4.8, 9.2, 1.5],
  ];

  cloudAnchors.forEach(([cx, cy, cz, scale], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(scale);

    const puffs = [
      [0, 0.2, 0, 1.55, 0.9, 1.2],
      [-1.15, -0.05, 0.2, 1.15, 0.72, 1.0],
      [1.2, -0.02, -0.15, 1.25, 0.76, 1.05],
      [0.35, 0.45, -0.3, 1.05, 0.68, 0.95],
      [-0.55, -0.25, -0.5, 1.2, 0.65, 1.0],
    ];
    puffs.forEach(([px, py, pz, sx, sy, sz], pIdx) => {
      const m = new THREE.Mesh(cloudPuffGeo, pIdx % 2 === 0 ? cloudMatMain : cloudMatSoft);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      cg.add(m);
    });
    cg.userData = { baseY: cy, phase: idx * 0.9 };
    root.add(cg);
    cloudGroups.push(cg);
  });

  // 4. Floating Cosmic Asteroids in Mid-Distance
  const rockGeo = new THREE.DodecahedronGeometry(0.9, 1);
  // Deterministic organic rock displacement
  const posAttr = rockGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const bump = 1 + 0.18 * Math.sin(vx * 3.1 + vy * 2.7) * Math.cos(vz * 3.4);
    posAttr.setXYZ(i, vx * bump, vy * bump, vz * bump);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#475569'),
    roughness: 0.85,
    metalness: 0.14,
    flatShading: true,
  });
  disposables.push(rockGeo, rockMat);

  const asteroidSpecs: [number, number, number, number][] = [
    [-12.2, 4.2, -13.5, 1.65],
    [-8.4, 6.2, -18.0, 0.72],
    [4.2, 6.8, -20.5, 0.65],
    [11.2, 2.8, -14.8, 0.88],
    [-14.5, -1.2, -4.5, 1.05],
    [14.2, -1.6, 1.2, 0.95],
    [9.4, -3.1, -9.8, 0.76],
  ];

  const asteroids = asteroidSpecs.map(([ax, ay, az, sc], i) => {
    const mesh = new THREE.Mesh(rockGeo, rockMat);
    mesh.position.set(ax, ay, az);
    mesh.scale.set(sc, sc * 0.84, sc * 0.92);
    mesh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    root.add(mesh);
    return {
      mesh,
      baseY: ay,
      speed: 0.55 + (i % 3) * 0.22,
      phase: i * 1.3,
      rotSpeed: 0.08 + (i % 4) * 0.04,
    };
  });

  // 5. Twinkling Cosmic Starfield
  const starCount = 240;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const phi = Math.acos(1 - 2 * ((i + 0.5) / starCount));
    const radius = 38 + (i % 7) * 3.2;
    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = Math.abs(radius * Math.cos(phi)) * 0.75 - 4;
    starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe0f2fe,
    size: 0.42,
    map: glowTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);
  disposables.push(starGeo, starMat);

  return {
    root,
    planetMesh,
    cloudGroups,
    asteroids,
    stars,
    update(elapsed, dt) {
      planetMesh.rotation.y += dt * 0.025;
      for (const cg of cloudGroups) {
        const { baseY, phase } = cg.userData as { baseY: number; phase: number };
        cg.position.y = baseY + Math.sin(elapsed * 0.5 + phase) * 0.18;
      }
      for (const ast of asteroids) {
        ast.mesh.position.y = ast.baseY + Math.sin(elapsed * ast.speed + ast.phase) * 0.26;
        ast.mesh.rotation.y += dt * ast.rotSpeed;
        ast.mesh.rotation.x += dt * ast.rotSpeed * 0.5;
      }
      stars.rotation.y += dt * 0.006;
    },
    updateBiome(biome, nextNeon) {
      const nextSkyTex = createSkyDomeTexture(biome, nextNeon);
      skyMat.map = nextSkyTex;
      skyMat.needsUpdate = true;
      skyTex.dispose();
      skyTex = nextSkyTex;
    },
    dispose() {
      skyTex.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
