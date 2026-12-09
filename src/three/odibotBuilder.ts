import * as THREE from 'three';
import { EquippedShopItems } from '../types/game';
import { RobotSkinOption } from '../data/skins';
import {
  VisorMood,
  createSoftGlowTexture,
  createVisorShellTexture,
  drawVisorFaceCanvas,
} from './proceduralTextures';

export interface Odibot3DHandles {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  rings: THREE.Mesh[];
  groundGlow: THREE.Mesh;
  propellerGroup?: THREE.Group;
  companionGroup?: THREE.Group;
  auraRing?: THREE.Mesh;
  visorTexture: THREE.CanvasTexture;
  visorCanvas: HTMLCanvasElement;
  lastMoodKey: string;
  updatePose: (params: {
    elapsed: number;
    dt: number;
    mood: VisorMood;
    visorColor: string;
    isBlinking: boolean;
    isMoving: boolean;
    isJumping: boolean;
    isCelebrating: boolean;
    leanAngle: number;
    squashX: number;
    squashY: number;
    jumpArc: number;
    actionPulse: number;
  }) => void;
  dispose: () => void;
}

interface TrailOrbAnim {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
  amp: number;
  speed: number;
}

export function buildOdibot3D(
  skin: RobotSkinOption,
  equipped?: EquippedShopItems
): Odibot3DHandles {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Materials calibrated for distinct per-skin character shell colors + glossy clearcoat finish
  const isAeroDefault = skin.shape === 'AERO_POD';
  const shellMainColor = new THREE.Color(skin.shellLightColor);
  const shellSecondaryColor = new THREE.Color(skin.primaryColor);
  const skinBodyTint = isAeroDefault
    ? shellMainColor.clone()
    : shellMainColor.clone().lerp(shellSecondaryColor, 0.72);
  const skinHeadTint = isAeroDefault
    ? shellMainColor.clone()
    : shellMainColor.clone().lerp(shellSecondaryColor, 0.56);
  const accentCol = new THREE.Color(skin.accentColor);
  const visorCol = new THREE.Color(skin.visorColor);
  const darkTechCol = new THREE.Color('#0F172A');

  const pearlMat = track(
    new THREE.MeshPhysicalMaterial({
      color: skinHeadTint,
      roughness: 0.18,
      metalness: 0.06,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    })
  );

  const bodyShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: skinBodyTint,
      roughness: 0.2,
      metalness: skin.shape === 'QUANTUM_PRIME' ? 0.35 : 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    })
  );

  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(skin.secondaryColor),
      roughness: 0.34,
      metalness: 0.45,
    })
  );

  const subShellMat = track(
    new THREE.MeshStandardMaterial({
      color: shellSecondaryColor,
      roughness: 0.26,
      metalness: 0.14,
    })
  );

  const darkJointMat = track(
    new THREE.MeshStandardMaterial({
      color: darkTechCol,
      roughness: 0.42,
      metalness: 0.65,
    })
  );

  const glowMat = track(
    new THREE.MeshStandardMaterial({
      color: accentCol,
      emissive: accentCol,
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const visorGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: visorCol,
      emissive: visorCol,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const pinkCuteMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F472B6'),
      emissive: new THREE.Color('#DB2777'),
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.12,
    })
  );

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FACC15'),
      emissive: new THREE.Color('#B45309'),
      emissiveIntensity: 0.3,
      roughness: 0.22,
      metalness: 0.85,
    })
  );

  // 0. Ground Hover Aura Disc
  const glowTex = track(createSoftGlowTexture());
  const auraGeo = track(new THREE.PlaneGeometry(0.96, 0.96));
  const auraMat = track(
    new THREE.MeshBasicMaterial({
      map: glowTex,
      color: visorCol,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const groundGlow = new THREE.Mesh(auraGeo, auraMat);
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = 0.018;
  root.add(groundGlow);

  // 1. Three Stacked Anti-Gravity Levitation Rings
  const rings: THREE.Mesh[] = [];
  const ringRadii = [0.22, 0.165, 0.115];
  const ringYs = [0.21, 0.145, 0.085];
  for (let i = 0; i < 3; i++) {
    const rGeo = track(new THREE.TorusGeometry(ringRadii[i], 0.022 - i * 0.003, 12, 32));
    const rMat = track(
      new THREE.MeshBasicMaterial({
        color: visorCol,
        transparent: true,
        opacity: 0.9 - i * 0.14,
      })
    );
    const rMesh = new THREE.Mesh(rGeo, rMat);
    rMesh.rotation.x = Math.PI / 2;
    rMesh.position.y = ringYs[i];
    bodyPivot.add(rMesh);
    rings.push(rMesh);
  }

  // 2. Tapered Capsule Hover-Pod Torso (LatheGeometry)
  const torsoPts = [
    new THREE.Vector2(0.0, 0.24),
    new THREE.Vector2(0.14, 0.25),
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.285, 0.48),
    new THREE.Vector2(0.26, 0.61),
    new THREE.Vector2(0.18, 0.66),
    new THREE.Vector2(0.0, 0.67),
  ];
  const torsoGeo = track(new THREE.LatheGeometry(torsoPts, 28));
  const torsoMesh = new THREE.Mesh(torsoGeo, bodyShellMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  // Dark Thruster Cup at bottom of Torso
  const cupGeo = track(new THREE.CylinderGeometry(0.175, 0.12, 0.085, 24));
  const cupMesh = new THREE.Mesh(cupGeo, darkJointMat);
  cupMesh.position.y = 0.275;
  bodyPivot.add(cupMesh);

  const cupRimGeo = track(new THREE.TorusGeometry(0.145, 0.014, 10, 24));
  const cupRim = new THREE.Mesh(cupRimGeo, glowMat);
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.y = 0.245;
  bodyPivot.add(cupRim);

  // Glowing Circular Chest Core Ring Emblem (skip core ring for DJ skin which mounts a clean equalizer dock instead)
  const chestDiskGeo = track(
    new THREE.CylinderGeometry(
      skin.shape === 'PULSE_AUDIO' ? 0.095 : 0.072,
      skin.shape === 'PULSE_AUDIO' ? 0.095 : 0.072,
      0.032,
      20
    )
  );
  const chestDisk = new THREE.Mesh(chestDiskGeo, darkJointMat);
  chestDisk.rotation.x = Math.PI / 2;
  chestDisk.position.set(0, 0.49, 0.265);
  bodyPivot.add(chestDisk);

  if (skin.shape !== 'PULSE_AUDIO') {
    const chestRingGeo = track(new THREE.TorusGeometry(0.06, 0.015, 10, 24));
    const chestRing = new THREE.Mesh(chestRingGeo, glowMat);
    chestRing.position.set(0, 0.49, 0.284);
    bodyPivot.add(chestRing);
  }

  // Dark Neck Collar
  const neckGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 20));
  const neckMesh = new THREE.Mesh(neckGeo, darkJointMat);
  neckMesh.position.y = 0.67;
  bodyPivot.add(neckMesh);

  // 3. Floating Tapered Aero-Flipper Arms
  const makeFlipperArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.32, 0.54, 0.02);

    const shoulderGeo = track(new THREE.SphereGeometry(0.055, 14, 12));
    const shoulder = new THREE.Mesh(shoulderGeo, darkJointMat);
    armGroup.add(shoulder);

    const flipperPts = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.042, -0.17),
      new THREE.Vector2(0.072, -0.04),
      new THREE.Vector2(0.062, 0.05),
      new THREE.Vector2(0.0, 0.08),
    ];
    const flipperGeo = track(new THREE.LatheGeometry(flipperPts, 18));
    const flipper = new THREE.Mesh(flipperGeo, bodyShellMat);
    flipper.scale.set(0.85, 1.0, 1.18);
    flipper.position.set(side * 0.045, -0.08, 0);
    flipper.rotation.z = side * 0.24;
    flipper.castShadow = true;
    armGroup.add(flipper);

    const stripeGeo = track(new THREE.BoxGeometry(0.022, 0.14, 0.045));
    const stripe = new THREE.Mesh(stripeGeo, glowMat);
    stripe.position.set(side * 0.075, -0.09, 0.02);
    stripe.rotation.z = side * 0.24;
    armGroup.add(stripe);

    bodyPivot.add(armGroup);
    return armGroup;
  };

  const leftArm = makeFlipperArm(-1);
  const rightArm = makeFlipperArm(1);

  // 4. Sculpted Rounded Head + Panoramic Glossy Visor + Circular Glowing Ear Discs
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.92;
  bodyPivot.add(headGroup);

  const headGeo = track(new THREE.SphereGeometry(0.32, 28, 22));
  const headMesh = new THREE.Mesh(headGeo, pearlMat);
  headMesh.scale.set(1.16, 0.92, 1.0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Curved Front Panoramic Obsidian Visor Backing (oriented via geometry rotation so scale aligns 1:1 with headMesh)
  const visorGeo = track(
    new THREE.SphereGeometry(
      0.327,
      36,
      24,
      -Math.PI * 0.33,
      Math.PI * 0.66,
      Math.PI * 0.25,
      Math.PI * 0.5
    )
  );
  visorGeo.rotateY(Math.PI / 2);

  const visorShellTex = track(createVisorShellTexture());
  const visorShellMat = track(
    new THREE.MeshPhysicalMaterial({
      map: visorShellTex,
      alphaTest: 0.45,
      roughness: 0.08,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  const visorBack = new THREE.Mesh(visorGeo, visorShellMat);
  visorBack.scale.set(1.16, 0.92, 1.015);
  visorBack.renderOrder = 1;
  headGroup.add(visorBack);

  // Crisp Curved Expression Overlay cleanly proud of the Obsidian Visor
  const visorCanvas = document.createElement('canvas');
  visorCanvas.width = 512;
  visorCanvas.height = 256;
  drawVisorFaceCanvas(visorCanvas, 'happy', skin.visorColor, false);

  const visorTexture = track(new THREE.CanvasTexture(visorCanvas));
  visorTexture.colorSpace = THREE.SRGBColorSpace;
  visorTexture.needsUpdate = true;

  const faceGeo = track(
    new THREE.SphereGeometry(
      0.333,
      36,
      24,
      -Math.PI * 0.33,
      Math.PI * 0.66,
      Math.PI * 0.25,
      Math.PI * 0.5
    )
  );
  faceGeo.rotateY(Math.PI / 2);

  const faceMat = track(
    new THREE.MeshBasicMaterial({
      map: visorTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
  );
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.scale.set(1.16, 0.92, 1.022);
  faceMesh.renderOrder = 2;
  headGroup.add(faceMesh);

  // Recessed Circular Glowing Ear Discs (left & right)
  const makeEarDisc = (side: -1 | 1) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.365, 0.0, 0.0);
    ear.rotation.z = side * -Math.PI / 2;

    const housingGeo = track(new THREE.CylinderGeometry(0.115, 0.125, 0.05, 24));
    const housing = new THREE.Mesh(housingGeo, subShellMat);
    ear.add(housing);

    const innerGeo = track(new THREE.CylinderGeometry(0.088, 0.088, 0.056, 24));
    const inner = new THREE.Mesh(innerGeo, darkJointMat);
    ear.add(inner);

    const ringGeo = track(new THREE.TorusGeometry(0.072, 0.015, 10, 24));
    const ring = new THREE.Mesh(ringGeo, glowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.028;
    ear.add(ring);

    const coreGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 16));
    const core = new THREE.Mesh(coreGeo, visorGlowMat);
    ear.add(core);

    headGroup.add(ear);
  };
  makeEarDisc(-1);
  makeEarDisc(1);

  const hasShopHeadgear = Boolean(equipped?.headgear);

  // Animation handles for skin/shop parts
  let tailGroup: THREE.Group | undefined;
  let orbitalPlanetGroup: THREE.Group | undefined;
  let skinStarOrb: THREE.Mesh | undefined;
  let propellerGroup: THREE.Group | undefined;
  let haloGroup: THREE.Group | undefined;
  let shieldMesh: THREE.Mesh | undefined;
  let companionGroup: THREE.Group | undefined;
  let auraRing: THREE.Mesh | undefined;
  let auraSecondRing: THREE.Mesh | undefined;
  const trailOrbs: TrailOrbAnim[] = [];

  // Base sensor fin / antenna (only when no headgear covers crown & for sleek aero/dino skins)
  if (
    !hasShopHeadgear &&
    (skin.shape === 'AERO_POD' || skin.shape === 'NEKO_BOT' || skin.shape === 'DINO_MECHA')
  ) {
    const stemGeo = track(new THREE.CylinderGeometry(0.012, 0.016, 0.095, 10));
    const stem = new THREE.Mesh(stemGeo, trimMat);
    stem.position.set(0, 0.31, -0.04);
    headGroup.add(stem);

    const tipGeo = track(new THREE.SphereGeometry(0.032, 12, 10));
    const tip = new THREE.Mesh(tipGeo, glowMat);
    tip.position.set(0, 0.365, -0.04);
    headGroup.add(tip);
  }

  // 5. Perfected Skin-Specific 3D Silhouettes (All 8 Skins)
  if (skin.shape === 'AERO_POD') {
    // Sleek cyber stabilizer winglets on back
    const finGeo = track(new THREE.BoxGeometry(0.04, 0.16, 0.11));
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(finGeo, trimMat);
      fin.position.set(side * 0.15, 0.56, -0.24);
      fin.rotation.y = side * -0.28;
      fin.rotation.x = 0.25;
      bodyPivot.add(fin);
    }
  } else if (skin.shape === 'NEKO_BOT') {
    // Sculpted pastel cat ears + pink inner triangles (spread outward slightly if shop hat is worn)
    const outerEarGeo = track(new THREE.ConeGeometry(0.09, 0.18, 14));
    const innerEarGeo = track(new THREE.ConeGeometry(0.052, 0.115, 12));
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(
        side * (hasShopHeadgear ? 0.275 : 0.21),
        hasShopHeadgear ? 0.215 : 0.26,
        0.01
      );
      earPivot.rotation.z = side * (hasShopHeadgear ? -0.58 : -0.34);
      earPivot.rotation.x = 0.08;

      const outer = new THREE.Mesh(outerEarGeo, subShellMat);
      outer.scale.set(1.0, 1.0, 0.58);
      earPivot.add(outer);

      const inner = new THREE.Mesh(innerEarGeo, pinkCuteMat);
      inner.scale.set(1.0, 1.0, 0.45);
      inner.position.set(0, -0.01, 0.025);
      earPivot.add(inner);

      headGroup.add(earPivot);
    }

    // Collar + Golden Bell
    const collarGeo = track(new THREE.TorusGeometry(0.16, 0.022, 10, 24));
    const collar = new THREE.Mesh(collarGeo, trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.655, 0.01);
    bodyPivot.add(collar);

    const bellGeo = track(new THREE.SphereGeometry(0.042, 14, 12));
    const bell = new THREE.Mesh(bellGeo, goldMat);
    bell.position.set(0, 0.62, 0.18);
    bodyPivot.add(bell);

    // Curved striped cat tail animated via tailGroup
    tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.35, -0.24);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.04, -0.14),
      new THREE.Vector3(0, 0.17, -0.22),
      new THREE.Vector3(0, 0.28, -0.16),
    ]);
    const tailGeo = track(new THREE.TubeGeometry(tailCurve, 14, 0.028, 10, false));
    const tailMesh = new THREE.Mesh(tailGeo, subShellMat);
    tailGroup.add(tailMesh);

    const tailTipGeo = track(new THREE.SphereGeometry(0.036, 12, 10));
    const tailTip = new THREE.Mesh(tailTipGeo, pinkCuteMat);
    tailTip.position.set(0, 0.28, -0.16);
    tailGroup.add(tailTip);

    bodyPivot.add(tailGroup);
  } else if (skin.shape === 'PULSE_AUDIO') {
    // Sleek DJ Headband + Stereo Ear Cups + Glowing Cat-Ear Speakers
    const bandGeo = track(new THREE.TorusGeometry(0.355, 0.028, 12, 32, Math.PI));
    const band = new THREE.Mesh(bandGeo, trimMat);
    band.position.y = 0.04;
    headGroup.add(band);

    const speakerCupGeo = track(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 20));
    const speakerEarConeGeo = track(new THREE.ConeGeometry(0.065, 0.13, 12));
    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(speakerCupGeo, trimMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * 0.39, 0.01, 0.0);
      headGroup.add(cup);

      if (!hasShopHeadgear) {
        const spEar = new THREE.Mesh(speakerEarConeGeo, darkJointMat);
        spEar.position.set(side * 0.22, 0.32, 0.01);
        spEar.rotation.z = side * -0.38;
        spEar.scale.set(1, 1, 0.65);
        headGroup.add(spEar);

        const spRing = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.042, 0.01, 8, 18)),
          glowMat
        );
        spRing.position.set(side * 0.225, 0.31, 0.04);
        headGroup.add(spRing);
      }
    }

    // Chest Equalizer Bars cleanly mounted on the widened dark chest dock (no clipping torus)
    for (let i = -1; i <= 1; i++) {
      const eqGeo = track(new THREE.BoxGeometry(0.026, 0.055 + (1 - Math.abs(i)) * 0.045, 0.02));
      const eq = new THREE.Mesh(eqGeo, glowMat);
      eq.position.set(i * 0.046, 0.49, 0.292);
      bodyPivot.add(eq);
    }
  } else if (skin.shape === 'DINO_MECHA') {
    // Cream Belly Patch matching 2D Dino Cub-Bot
    const bellyGeo = track(new THREE.SphereGeometry(0.19, 16, 12));
    const bellyMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FEF3C7'),
        roughness: 0.35,
        metalness: 0.05,
      })
    );
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.scale.set(0.95, 1.05, 0.55);
    belly.position.set(0, 0.45, 0.195);
    bodyPivot.add(belly);

    // 4 Dorsal Lime Spikes along crown & back
    const spikeGeo = track(new THREE.ConeGeometry(0.052, 0.13, 10));
    const spikeCoords: [number, number, number, number][] = [
      [0.29, -0.06, -0.25, 0],
      [0.21, -0.21, -0.68, 0],
      [0.06, -0.3, -1.05, 0],
    ];
    for (const [sy, sz, rx] of spikeCoords) {
      const sp = new THREE.Mesh(spikeGeo, glowMat);
      sp.position.set(0, sy, sz);
      sp.rotation.x = rx;
      headGroup.add(sp);
    }

    // Back spine spike + cute Dino tail
    const backSpike = new THREE.Mesh(spikeGeo, glowMat);
    backSpike.position.set(0, 0.56, -0.26);
    backSpike.rotation.x = -1.2;
    bodyPivot.add(backSpike);

    tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.34, -0.22);
    const dinoTailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.01, -0.16),
      new THREE.Vector3(0, 0.09, -0.28),
    ]);
    const dinoTailGeo = track(new THREE.TubeGeometry(dinoTailCurve, 12, 0.055, 12, false));
    const dinoTail = new THREE.Mesh(dinoTailGeo, subShellMat);
    tailGroup.add(dinoTail);
    const dinoTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.045, 0.1, 10)), glowMat);
    dinoTip.position.set(0, 0.14, -0.3);
    dinoTip.rotation.x = -0.65;
    tailGroup.add(dinoTip);
    bodyPivot.add(tailGroup);
  } else if (skin.shape === 'HOLODRONE_JET') {
    // Sakura Bunny Jet: Floppy sculpted bunny ears + fluffy cloud wings + chest gem
    const bEarGeo = track(new THREE.CapsuleGeometry(0.052, 0.24, 10, 14));
    const bInnerGeo = track(new THREE.CapsuleGeometry(0.028, 0.16, 8, 10));
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(
        side * (hasShopHeadgear ? 0.26 : 0.17),
        hasShopHeadgear ? 0.24 : 0.3,
        -0.02
      );
      earPivot.rotation.z = side * (hasShopHeadgear ? -0.68 : -0.3);
      earPivot.rotation.x = -0.14;

      const bEar = new THREE.Mesh(bEarGeo, subShellMat);
      bEar.scale.set(1.0, 1.0, 0.65);
      earPivot.add(bEar);

      const bIn = new THREE.Mesh(bInnerGeo, pinkCuteMat);
      bIn.position.set(0, 0, 0.022);
      bIn.scale.set(1.0, 1.0, 0.5);
      earPivot.add(bIn);

      headGroup.add(earPivot);
    }

    // Fluffy cloud wings on back
    const whitePuffMat = track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#FFFFFF'),
        roughness: 0.22,
        clearcoat: 0.75,
      })
    );
    for (const side of [-1, 1]) {
      const cloudWing = new THREE.Group();
      cloudWing.position.set(side * 0.28, 0.56, -0.2);
      cloudWing.rotation.y = side * -0.35;
      const puffs: [number, number, number, number][] = [
        [0, 0, 0, 0.085],
        [side * 0.08, 0.03, -0.02, 0.072],
        [side * 0.14, -0.02, -0.03, 0.058],
      ];
      for (const [px, py, pz, pr] of puffs) {
        const pf = new THREE.Mesh(track(new THREE.SphereGeometry(pr, 12, 10)), whitePuffMat);
        pf.position.set(px, py, pz);
        cloudWing.add(pf);
      }
      const miniThruster = new THREE.Mesh(track(new THREE.SphereGeometry(0.032, 10, 8)), glowMat);
      miniThruster.position.set(side * 0.05, -0.06, -0.04);
      cloudWing.add(miniThruster);
      bodyPivot.add(cloudWing);
    }

    // Chest Gem Accent
    const heartGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.045, 0)), pinkCuteMat);
    heartGem.position.set(0, 0.49, 0.295);
    bodyPivot.add(heartGem);
  } else if (skin.shape === 'GALAXY_BUNNY') {
    // Tall upright cosmos bunny ears tipped with golden stars + crescent moon crest + comet pom-pom tail
    const tallEarGeo = track(new THREE.CapsuleGeometry(0.048, 0.28, 10, 14));
    const starTipGeo = track(new THREE.OctahedronGeometry(0.048, 0));
    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(
        side * (hasShopHeadgear ? 0.25 : 0.15),
        hasShopHeadgear ? 0.28 : 0.35,
        -0.01
      );
      earPivot.rotation.z = side * (hasShopHeadgear ? -0.52 : -0.15);

      const earMesh = new THREE.Mesh(tallEarGeo, subShellMat);
      earMesh.scale.set(1.0, 1.0, 0.65);
      earPivot.add(earMesh);

      const starTip = new THREE.Mesh(starTipGeo, goldMat);
      starTip.position.set(0, 0.19, 0);
      earPivot.add(starTip);

      headGroup.add(earPivot);
    }

    // Forehead crescent moon badge cleanly above the visor
    if (!hasShopHeadgear) {
      const crescentGeo = track(new THREE.TorusGeometry(0.048, 0.014, 8, 18, Math.PI * 1.25));
      const crescent = new THREE.Mesh(crescentGeo, goldMat);
      crescent.position.set(0, 0.245, 0.215);
      crescent.rotation.x = -0.55;
      crescent.rotation.z = Math.PI * 0.4;
      headGroup.add(crescent);
    }

    // Glowing Comet Pom-Pom Tail
    tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.35, -0.27);
    const pom = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 14, 12)), goldMat);
    tailGroup.add(pom);
    bodyPivot.add(tailGroup);

    // Tiny orbiting cosmic star (radius 0.56 clears arms)
    skinStarOrb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.04, 0)), goldMat);
    skinStarOrb.position.set(0.56, 0.85, 0.1);
    bodyPivot.add(skinStarOrb);
  } else if (skin.shape === 'ORBITAL_SAT') {
    // Frog Explorer: Twin raised frog eye domes + leaf sprout + wide planetary ring clearing arms
    const domeGeo = track(new THREE.SphereGeometry(0.085, 16, 14));
    const pupilGeo = track(new THREE.SphereGeometry(0.042, 12, 10));
    const glintGeo = track(new THREE.SphereGeometry(0.015, 8, 8));
    for (const side of [-1, 1]) {
      const eyeDome = new THREE.Group();
      eyeDome.position.set(
        side * (hasShopHeadgear ? 0.235 : 0.18),
        hasShopHeadgear ? 0.23 : 0.27,
        hasShopHeadgear ? 0.14 : 0.12
      );

      const outer = new THREE.Mesh(domeGeo, subShellMat);
      eyeDome.add(outer);

      const pupil = new THREE.Mesh(pupilGeo, darkJointMat);
      pupil.position.set(0, 0.01, 0.066);
      eyeDome.add(pupil);

      const glint = new THREE.Mesh(glintGeo, pearlMat);
      glint.position.set(side * 0.015, 0.025, 0.102);
      eyeDome.add(glint);

      headGroup.add(eyeDome);
    }

    if (!hasShopHeadgear) {
      const sproutStem = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.012, 0.015, 0.11, 8)),
        trimMat
      );
      sproutStem.position.set(0, 0.32, -0.02);
      headGroup.add(sproutStem);

      const leafGeo = track(new THREE.SphereGeometry(0.055, 12, 10));
      const leaf = new THREE.Mesh(leafGeo, glowMat);
      leaf.scale.set(1.3, 0.45, 0.8);
      leaf.position.set(0.045, 0.37, -0.02);
      leaf.rotation.z = 0.35;
      headGroup.add(leaf);
    }

    // Orbit gently around lower hovering waist (y = 0.28, radius 0.62) so it clears raised arms in every pose
    orbitalPlanetGroup = new THREE.Group();
    orbitalPlanetGroup.position.y = 0.28;
    orbitalPlanetGroup.rotation.x = Math.PI / 2 - 0.16;
    orbitalPlanetGroup.rotation.y = 0.16;
    const orbMesh = new THREE.Mesh(track(new THREE.TorusGeometry(0.62, 0.017, 10, 42)), glowMat);
    orbitalPlanetGroup.add(orbMesh);

    const miniMoon = new THREE.Mesh(track(new THREE.SphereGeometry(0.048, 12, 10)), goldMat);
    miniMoon.position.set(0.62, 0, 0);
    orbitalPlanetGroup.add(miniMoon);
    bodyPivot.add(orbitalPlanetGroup);
  } else if (skin.shape === 'QUANTUM_PRIME') {
    // Royal Prince Star: Crown (when no shop hat) + Golden Pauldrons + Sweeping Crimson Royal Cape
    if (!hasShopHeadgear) {
      const crownBase = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.145, 0.125, 0.075, 16)),
        goldMat
      );
      crownBase.position.set(0, 0.31, 0.01);
      headGroup.add(crownBase);

      const prongGeo = track(new THREE.ConeGeometry(0.032, 0.085, 8));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const p = new THREE.Mesh(prongGeo, goldMat);
        p.position.set(Math.sin(a) * 0.115, 0.375, Math.cos(a) * 0.115 + 0.01);
        headGroup.add(p);
      }
      const crownGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.036, 0)), glowMat);
      crownGem.position.set(0, 0.32, 0.15);
      headGroup.add(crownGem);
    }

    // Golden Shoulder Pauldrons
    const pauldronGeo = track(new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
    for (const side of [-1, 1]) {
      const paul = new THREE.Mesh(pauldronGeo, goldMat);
      paul.position.set(side * 0.32, 0.59, 0.02);
      paul.rotation.z = side * -0.4;
      bodyPivot.add(paul);
    }

    // Layered Royal Crimson Cape (matching 2D Prince portrait)
    const capeGeo = track(
      new THREE.CylinderGeometry(0.18, 0.37, 0.48, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76)
    );
    const capeMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#DC2626'),
        emissive: new THREE.Color('#7F1D1D'),
        emissiveIntensity: 0.25,
        roughness: 0.38,
        metalness: 0.28,
        side: THREE.DoubleSide,
      })
    );
    const cape = new THREE.Mesh(capeGeo, capeMat);
    cape.position.set(0, 0.45, -0.05);
    cape.rotation.x = 0.22;
    bodyPivot.add(cape);
  }

  // 6. Equipped Star Shop Items in 3D (All 14 Items Perfected)
  if (equipped?.headgear === 'HEAD_CROWN_GOLD') {
    const crownRim = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.155, 0.135, 0.075, 18)),
      goldMat
    );
    crownRim.position.set(0, 0.315, 0.01);
    headGroup.add(crownRim);

    const prongGeo = track(new THREE.ConeGeometry(0.032, 0.095, 8));
    const beadGeo = track(new THREE.SphereGeometry(0.018, 8, 8));
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const px = Math.sin(ang) * 0.125;
      const pz = Math.cos(ang) * 0.125 + 0.01;
      const prong = new THREE.Mesh(prongGeo, goldMat);
      prong.position.set(px, 0.385, pz);
      headGroup.add(prong);

      const bead = new THREE.Mesh(beadGeo, pearlMat);
      bead.position.set(px, 0.435, pz);
      headGroup.add(bead);
    }
    const frontJewel = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.036, 0)),
      track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#38BDF8'),
          emissive: new THREE.Color('#0EA5E9'),
          emissiveIntensity: 1.4,
        })
      )
    );
    frontJewel.position.set(0, 0.325, 0.16);
    headGroup.add(frontJewel);
  } else if (equipped?.headgear === 'HEAD_HALO_QUANTUM') {
    haloGroup = new THREE.Group();
    haloGroup.position.set(0, 0.44, 0);
    const haloMat1 = track(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#A855F7'), transparent: true, opacity: 0.92 })
    );
    const haloMat2 = track(
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#38BDF8'), transparent: true, opacity: 0.85 })
    );
    const outerHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.25, 0.02, 10, 32)), haloMat1);
    outerHalo.rotation.x = Math.PI / 2;
    haloGroup.add(outerHalo);

    const innerHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.18, 0.012, 8, 28)), haloMat2);
    innerHalo.rotation.x = Math.PI / 2;
    haloGroup.add(innerHalo);

    const nodeGeo = track(new THREE.OctahedronGeometry(0.032, 0));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const node = new THREE.Mesh(nodeGeo, goldMat);
      node.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
      haloGroup.add(node);
    }
    headGroup.add(haloGroup);
  } else if (equipped?.headgear === 'HEAD_WIZARD_HAT') {
    const indigoMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#4338CA'),
        roughness: 0.35,
        metalness: 0.25,
      })
    );
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.3, 0.32, 0.028, 24)), indigoMat);
    brim.position.set(0, 0.31, 0);
    headGroup.add(brim);

    const band = new THREE.Mesh(track(new THREE.CylinderGeometry(0.168, 0.175, 0.045, 20)), goldMat);
    band.position.set(0, 0.345, 0);
    headGroup.add(band);

    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.168, 0.36, 20)), indigoMat);
    cone.position.set(-0.02, 0.525, -0.02);
    cone.rotation.z = 0.09;
    cone.rotation.x = -0.08;
    headGroup.add(cone);

    const tipStar = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.042, 0)), goldMat);
    tipStar.position.set(-0.04, 0.705, -0.04);
    headGroup.add(tipStar);
  } else if (equipped?.headgear === 'HEAD_PROPELLER_CAP') {
    const capBlueMat = track(
      new THREE.MeshStandardMaterial({ color: new THREE.Color('#0EA5E9'), roughness: 0.3 })
    );
    const redMat = track(
      new THREE.MeshStandardMaterial({ color: new THREE.Color('#EF4444'), roughness: 0.3 })
    );
    const cap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.21, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      capBlueMat
    );
    cap.position.set(0, 0.23, 0);
    headGroup.add(cap);

    const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.018, 0.06, 10)), redMat);
    mast.position.set(0, 0.45, 0);
    headGroup.add(mast);

    propellerGroup = new THREE.Group();
    propellerGroup.position.set(0, 0.48, 0);
    const bladeGeo = track(new THREE.BoxGeometry(0.36, 0.014, 0.048));
    const blade1 = new THREE.Mesh(bladeGeo, goldMat);
    propellerGroup.add(blade1);
    const blade2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.014, 0.36)), goldMat);
    propellerGroup.add(blade2);
    const capDot = new THREE.Mesh(track(new THREE.SphereGeometry(0.028, 10, 8)), redMat);
    propellerGroup.add(capDot);
    headGroup.add(propellerGroup);
  } else if (equipped?.headgear === 'HEAD_MECHA_HORNS') {
    const crimsonMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#EF4444'),
        emissive: new THREE.Color('#991B1B'),
        emissiveIntensity: 0.35,
        roughness: 0.25,
        metalness: 0.55,
      })
    );
    const hornGeo = track(new THREE.ConeGeometry(0.052, 0.23, 8));
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, crimsonMat);
      horn.position.set(side * 0.21, 0.31, 0.06);
      horn.rotation.z = side * -0.55;
      horn.rotation.x = 0.22;
      headGroup.add(horn);
    }
    const foreheadGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.042, 0)), glowMat);
    foreheadGem.position.set(0, 0.255, 0.195);
    headGroup.add(foreheadGem);
  } else if (equipped?.headgear === 'HEAD_NEKO_TECH') {
    const cyberOuterGeo = track(new THREE.ConeGeometry(0.088, 0.175, 4));
    const cyberInnerGeo = track(new THREE.ConeGeometry(0.05, 0.11, 4));
    for (const side of [-1, 1]) {
      const earUnit = new THREE.Group();
      earUnit.position.set(side * 0.21, 0.28, 0.02);
      earUnit.rotation.z = side * -0.36;
      earUnit.rotation.y = Math.PI / 4;

      earUnit.add(new THREE.Mesh(cyberOuterGeo, darkJointMat));
      const neonTri = new THREE.Mesh(cyberInnerGeo, pinkCuteMat);
      neonTri.position.set(0, -0.01, 0.02);
      earUnit.add(neonTri);
      headGroup.add(earUnit);
    }
  }

  // Trails & Jetpacks (All 4 items clearly visible on 3D model)
  if (equipped?.trail === 'TRAIL_HYPER_WINGS') {
    const mainWingGeo = track(new THREE.BoxGeometry(0.36, 0.14, 0.032));
    const subWingGeo = track(new THREE.BoxGeometry(0.24, 0.08, 0.026));
    const wingCyanMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#22D3EE'),
        emissive: new THREE.Color('#0284C7'),
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.65,
      })
    );
    for (const side of [-1, 1]) {
      const wingGrp = new THREE.Group();
      wingGrp.position.set(side * 0.26, 0.56, -0.2);
      wingGrp.rotation.y = side * -0.45;
      wingGrp.rotation.z = side * 0.22;

      const mainW = new THREE.Mesh(mainWingGeo, wingCyanMat);
      mainW.position.set(side * 0.14, 0.03, 0);
      wingGrp.add(mainW);

      const subW = new THREE.Mesh(subWingGeo, goldMat);
      subW.position.set(side * 0.1, -0.09, -0.01);
      subW.rotation.z = side * -0.18;
      wingGrp.add(subW);

      bodyPivot.add(wingGrp);
    }
  } else if (equipped?.trail === 'TRAIL_RAINBOW') {
    const rainbowCols = ['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#A855F7'];
    for (let i = 0; i < rainbowCols.length; i++) {
      const mat = track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(rainbowCols[i]),
          transparent: true,
          opacity: 0.88,
        })
      );
      const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.044 - i * 0.004, 10, 8)), mat);
      const basePos = new THREE.Vector3((i - 2) * 0.075, 0.26 - i * 0.025, -0.26 - i * 0.055);
      orb.position.copy(basePos);
      bodyPivot.add(orb);
      trailOrbs.push({ mesh: orb, basePos, phase: i * 0.7, amp: 0.035, speed: 5.0 });
    }
  } else if (equipped?.trail === 'TRAIL_HEART_BUBBLES') {
    const bubbleMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#F9A8D4'),
        transparent: true,
        opacity: 0.72,
      })
    );
    const bubbleCoords: [number, number, number, number][] = [
      [-0.14, 0.34, -0.28, 0.046],
      [0.14, 0.42, -0.32, 0.052],
      [-0.04, 0.22, -0.38, 0.038],
      [0.08, 0.52, -0.26, 0.034],
    ];
    bubbleCoords.forEach(([bx, by, bz, br], idx) => {
      const bOrb = new THREE.Mesh(track(new THREE.SphereGeometry(br, 12, 10)), bubbleMat);
      const basePos = new THREE.Vector3(bx, by, bz);
      bOrb.position.copy(basePos);
      bodyPivot.add(bOrb);
      trailOrbs.push({ mesh: bOrb, basePos, phase: idx * 1.1, amp: 0.045, speed: 3.6 });
    });
  } else if (equipped?.trail === 'TRAIL_PLASMA') {
    const plasmaMat = track(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#38BDF8'),
        transparent: true,
        opacity: 0.85,
      })
    );
    const packGeo = track(new THREE.CylinderGeometry(0.055, 0.065, 0.18, 12));
    const flameGeo = track(new THREE.ConeGeometry(0.055, 0.22, 12));
    for (const side of [-1, 1]) {
      const pack = new THREE.Mesh(packGeo, darkJointMat);
      pack.position.set(side * 0.13, 0.46, -0.25);
      pack.rotation.x = 0.25;
      bodyPivot.add(pack);

      const flame = new THREE.Mesh(flameGeo, plasmaMat);
      const basePos = new THREE.Vector3(side * 0.13, 0.28, -0.31);
      flame.position.copy(basePos);
      flame.rotation.x = Math.PI + 0.25;
      bodyPivot.add(flame);
      trailOrbs.push({ mesh: flame, basePos, phase: side > 0 ? 0 : 1.4, amp: 0.025, speed: 12.0 });
    }
  }

  // Companions, Auras & Shields
  if (equipped?.companion === 'AURA_GALAXY') {
    auraRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.64, 0.018, 10, 42)),
      track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#818CF8'),
          transparent: true,
          opacity: 0.82,
        })
      )
    );
    auraRing.rotation.x = Math.PI / 2 - 0.15;
    auraRing.position.y = 0.30;
    bodyPivot.add(auraRing);

    auraSecondRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.56, 0.012, 8, 38)),
      track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#22D3EE'),
          transparent: true,
          opacity: 0.72,
        })
      )
    );
    auraSecondRing.rotation.x = Math.PI / 2 + 0.18;
    auraSecondRing.rotation.y = 0.35;
    auraSecondRing.position.y = 0.36;
    bodyPivot.add(auraSecondRing);
  } else if (equipped?.companion === 'SHIELD_PRISM') {
    shieldMesh = new THREE.Mesh(
      track(new THREE.IcosahedronGeometry(0.68, 1)),
      track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#2DD4BF'),
          wireframe: true,
          transparent: true,
          opacity: 0.34,
        })
      )
    );
    shieldMesh.position.y = 0.64;
    bodyPivot.add(shieldMesh);

    const innerShield = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.62, 0)),
      track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#A855F7'),
          transparent: true,
          opacity: 0.12,
          depthWrite: false,
        })
      )
    );
    innerShield.position.y = 0.64;
    bodyPivot.add(innerShield);
  } else if (equipped?.companion === 'PET_MINI_CAT' || equipped?.companion === 'PET_STARBOT') {
    companionGroup = new THREE.Group();
    const isStarbot = equipped.companion === 'PET_STARBOT';

    const petBody = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.115, 16, 12)),
      isStarbot ? goldMat : pearlMat
    );
    petBody.scale.set(1.12, 0.94, 1.0);
    companionGroup.add(petBody);

    // Mini glossy visor face on companion (+Z)
    const miniVisor = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.088, 14, 10)),
      darkJointMat
    );
    miniVisor.scale.set(1.1, 0.75, 0.5);
    miniVisor.position.set(0, 0.005, 0.075);
    companionGroup.add(miniVisor);

    const miniEyeGeo = track(new THREE.SphereGeometry(0.017, 8, 8));
    const miniEyeMat = isStarbot ? glowMat : pinkCuteMat;
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(miniEyeGeo, miniEyeMat);
      eye.position.set(side * 0.036, 0.01, 0.116);
      companionGroup.add(eye);
    }

    if (isStarbot) {
      const ant = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8)), pearlMat);
      ant.position.set(0, 0.13, 0);
      companionGroup.add(ant);
      const starNode = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.028, 0)), glowMat);
      starNode.position.set(0, 0.17, 0);
      companionGroup.add(starNode);
    } else {
      // Cute cat ears on mini robo-kitty
      const kittyEarGeo = track(new THREE.ConeGeometry(0.04, 0.08, 10));
      const kittyInnerGeo = track(new THREE.ConeGeometry(0.022, 0.05, 8));
      for (const side of [-1, 1]) {
        const ke = new THREE.Mesh(kittyEarGeo, pearlMat);
        ke.position.set(side * 0.072, 0.105, 0);
        ke.rotation.z = side * -0.35;
        companionGroup.add(ke);

        const ki = new THREE.Mesh(kittyInnerGeo, pinkCuteMat);
        ki.position.set(side * 0.072, 0.1, 0.015);
        ki.rotation.z = side * -0.35;
        companionGroup.add(ki);
      }
    }

    const petRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.155, 0.012, 8, 24)),
      isStarbot ? glowMat : pinkCuteMat
    );
    petRing.rotation.x = Math.PI / 2;
    petRing.position.y = -0.04;
    companionGroup.add(petRing);

    companionGroup.position.set(-0.52, 0.96, -0.1);
    root.add(companionGroup);
  }

  let lastMoodKey = `happy_${skin.visorColor}_false`;

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    rings,
    groundGlow,
    propellerGroup,
    companionGroup,
    auraRing,
    visorTexture,
    visorCanvas,
    lastMoodKey,
    updatePose({
      elapsed,
      dt,
      mood,
      visorColor,
      isBlinking,
      isMoving,
      isJumping,
      isCelebrating,
      leanAngle,
      squashX,
      squashY,
      jumpArc,
      actionPulse,
    }) {
      const nextKey = `${mood}_${visorColor}_${isBlinking}`;
      if (nextKey !== lastMoodKey) {
        lastMoodKey = nextKey;
        drawVisorFaceCanvas(visorCanvas, mood, visorColor, isBlinking);
        visorTexture.needsUpdate = true;
      }

      const hoverBob = Math.sin(elapsed * 3.1) * 0.042;
      const celebBounce = isCelebrating ? Math.abs(Math.sin(elapsed * 6.5)) * 0.22 : 0;
      const pulseLift = actionPulse > 0 ? Math.sin(actionPulse * Math.PI) * 0.14 : 0;
      bodyPivot.position.y = hoverBob + jumpArc + celebBounce + pulseLift;

      // Squash & stretch + lean
      bodyPivot.scale.set(squashX, squashY, squashX);
      bodyPivot.rotation.x = isMoving ? 0.18 + Math.abs(leanAngle) * 0.35 : leanAngle * 0.5;
      bodyPivot.rotation.z = isCelebrating ? Math.sin(elapsed * 6.5) * 0.1 : 0;

      // Head tilt & curious look
      headGroup.rotation.z = mood === 'thinking' ? 0.14 : Math.sin(elapsed * 1.8) * 0.03;
      headGroup.rotation.y = isCelebrating ? Math.sin(elapsed * 5.0) * 0.22 : 0;

      // Arm animation
      if (isCelebrating || isJumping) {
        leftArm.rotation.z = -0.85 + Math.sin(elapsed * 8) * 0.22;
        rightArm.rotation.z = 0.85 - Math.sin(elapsed * 8) * 0.22;
        leftArm.rotation.x = -0.3;
        rightArm.rotation.x = -0.3;
      } else if (isMoving) {
        const swing = Math.sin(elapsed * 14) * 0.38;
        leftArm.rotation.x = swing;
        rightArm.rotation.x = -swing;
        leftArm.rotation.z = -0.18;
        rightArm.rotation.z = 0.18;
      } else {
        leftArm.rotation.z = -0.12 + Math.sin(elapsed * 2.5) * 0.06;
        rightArm.rotation.z = 0.12 - Math.sin(elapsed * 2.5) * 0.06;
        leftArm.rotation.x = 0.08;
        rightArm.rotation.x = -0.08;
      }

      // 3 stacked levitation rings pulsing wave
      rings.forEach((ring, idx) => {
        const wave = Math.sin(elapsed * 5.2 - idx * 0.85);
        const s = 1 + wave * 0.09 + (isJumping ? 0.16 : 0);
        ring.scale.set(s, s, 1);
      });

      // Ground contact glow adapts to jump altitude
      const glowScale = Math.max(0.55, 1.0 - jumpArc * 0.35);
      groundGlow.scale.setScalar(glowScale);
      (groundGlow.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0.22,
        0.62 - jumpArc * 0.25
      );

      if (tailGroup) {
        tailGroup.rotation.y = Math.sin(elapsed * (isCelebrating ? 10 : 4.2)) * 0.28;
      }
      if (orbitalPlanetGroup) {
        orbitalPlanetGroup.rotation.z += dt * 1.4;
      }
      if (skinStarOrb) {
        skinStarOrb.position.x = Math.cos(elapsed * 2.4) * 0.56;
        skinStarOrb.position.z = Math.sin(elapsed * 2.4) * 0.56;
        skinStarOrb.position.y = 0.84 + Math.sin(elapsed * 4.2) * 0.08;
        skinStarOrb.rotation.y += dt * 2.2;
      }
      if (propellerGroup) {
        propellerGroup.rotation.y += dt * 14;
      }
      if (haloGroup) {
        haloGroup.rotation.y += dt * 1.8;
      }
      if (auraRing) {
        auraRing.rotation.z += dt * 1.8;
      }
      if (auraSecondRing) {
        auraSecondRing.rotation.z -= dt * 1.4;
      }
      if (shieldMesh) {
        shieldMesh.rotation.y += dt * 0.8;
        shieldMesh.rotation.x = Math.sin(elapsed * 1.1) * 0.15;
      }
      if (trailOrbs.length > 0) {
        for (const t of trailOrbs) {
          t.mesh.position.y = t.basePos.y + Math.sin(elapsed * t.speed + t.phase) * t.amp;
          const pulseScale = 0.88 + Math.sin(elapsed * t.speed + t.phase) * 0.18;
          t.mesh.scale.setScalar(pulseScale);
        }
      }
      if (companionGroup) {
        companionGroup.position.x = -0.52 + Math.cos(elapsed * 1.9) * 0.08;
        companionGroup.position.y = 0.94 + Math.sin(elapsed * 3.0) * 0.1;
        companionGroup.position.z = -0.1 + Math.sin(elapsed * 1.9) * 0.08;
        companionGroup.rotation.y = Math.sin(elapsed * 1.5) * 0.22;
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
