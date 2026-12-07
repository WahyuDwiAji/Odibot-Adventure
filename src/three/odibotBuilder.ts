import * as THREE from 'three';
import { EquippedShopItems } from '../types/game';
import { RobotSkinOption } from '../data/skins';
import {
  VisorMood,
  createSoftGlowTexture,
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

  // Materials calibrated for glossy porcelain-white & metallic/emissive contrast
  const shellMainColor = new THREE.Color(skin.shellLightColor);
  const shellSecondaryColor = new THREE.Color(skin.primaryColor);
  const accentCol = new THREE.Color(skin.accentColor);
  const visorCol = new THREE.Color(skin.visorColor);
  const darkTechCol = new THREE.Color('#0F172A');

  const pearlMat = track(
    new THREE.MeshPhysicalMaterial({
      color: shellMainColor,
      roughness: 0.18,
      metalness: 0.06,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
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
      roughness: 0.28,
      metalness: 0.12,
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
      emissiveIntensity: 1.5,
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

  // 0. Ground Hover Aura Disc (sits cleanly at y = 0.015)
  const glowTex = track(createSoftGlowTexture());
  const auraGeo = track(new THREE.PlaneGeometry(0.95, 0.95));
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

  // 1. Three Stacked Anti-Gravity Levitation Rings (below thruster cup)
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
  const torsoMesh = new THREE.Mesh(torsoGeo, pearlMat);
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

  // Glowing Circular Chest Core Ring Emblem (front +Z)
  const chestDiskGeo = track(new THREE.CylinderGeometry(0.072, 0.072, 0.03, 20));
  const chestDisk = new THREE.Mesh(chestDiskGeo, darkJointMat);
  chestDisk.rotation.x = Math.PI / 2;
  chestDisk.position.set(0, 0.49, 0.265);
  bodyPivot.add(chestDisk);

  const chestRingGeo = track(new THREE.TorusGeometry(0.06, 0.015, 10, 24));
  const chestRing = new THREE.Mesh(chestRingGeo, glowMat);
  chestRing.position.set(0, 0.49, 0.282);
  bodyPivot.add(chestRing);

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
    const flipper = new THREE.Mesh(flipperGeo, pearlMat);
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

  // Curved Front Panoramic Obsidian Visor Backing
  const visorGeo = track(new THREE.SphereGeometry(0.305, 28, 20, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.26, Math.PI * 0.48));
  const visorShellMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#020617'),
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  const visorBack = new THREE.Mesh(visorGeo, visorShellMat);
  visorBack.scale.set(1.018, 0.9, 1.14);
  // SphereGeometry theta=0 is -X; rotate +PI/2 around Y so face center aims +Z
  visorBack.rotation.y = Math.PI / 2;
  headGroup.add(visorBack);

  // Crisp Curved Expression Decal Overlay on the Visor
  const visorCanvas = document.createElement('canvas');
  visorCanvas.width = 256;
  visorCanvas.height = 128;
  drawVisorFaceCanvas(visorCanvas, 'happy', skin.visorColor, false);

  const visorTexture = track(new THREE.CanvasTexture(visorCanvas));
  visorTexture.colorSpace = THREE.SRGBColorSpace;
  visorTexture.needsUpdate = true;

  const faceGeo = track(
    new THREE.SphereGeometry(0.309, 24, 16, -Math.PI * 0.31, Math.PI * 0.62, Math.PI * 0.29, Math.PI * 0.42)
  );
  const faceMat = track(
    new THREE.MeshBasicMaterial({
      map: visorTexture,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.scale.set(1.024, 0.9, 1.14);
  faceMesh.rotation.y = Math.PI / 2;
  headGroup.add(faceMesh);

  // Recessed Circular Glowing Cyan Ear Discs (left & right)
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

  // Subtle Top Sensor Fin / Tiny Antenna (matches EduCore / Modern Robot silhouette cleanly)
  const stemGeo = track(new THREE.CylinderGeometry(0.014, 0.018, 0.11, 10));
  const stem = new THREE.Mesh(stemGeo, trimMat);
  stem.position.set(0, 0.32, -0.02);
  headGroup.add(stem);

  const tipGeo = track(new THREE.SphereGeometry(0.036, 14, 12));
  const tip = new THREE.Mesh(tipGeo, glowMat);
  tip.position.set(0, 0.385, -0.02);
  headGroup.add(tip);

  // 5. Skin-Specific 3D Silhouettes (All 8 Skins)
  if (skin.shape === 'NEKO_BOT') {
    const earGeo = track(new THREE.ConeGeometry(0.085, 0.17, 4));
    for (const side of [-1, 1]) {
      const catEar = new THREE.Mesh(earGeo, pearlMat);
      catEar.position.set(side * 0.22, 0.28, 0.02);
      catEar.rotation.z = side * -0.35;
      catEar.rotation.y = Math.PI / 4;
      headGroup.add(catEar);
    }
    const tailGeo = track(new THREE.CylinderGeometry(0.028, 0.042, 0.28, 12));
    const tail = new THREE.Mesh(tailGeo, trimMat);
    tail.position.set(0, 0.38, -0.3);
    tail.rotation.x = -0.75;
    bodyPivot.add(tail);
  } else if (skin.shape === 'PULSE_AUDIO') {
    const bandGeo = track(new THREE.TorusGeometry(0.35, 0.028, 10, 28, Math.PI));
    const band = new THREE.Mesh(bandGeo, trimMat);
    band.position.y = 0.06;
    headGroup.add(band);
  } else if (skin.shape === 'DINO_MECHA') {
    const spikeGeo = track(new THREE.ConeGeometry(0.048, 0.12, 8));
    for (let i = 0; i < 3; i++) {
      const sp = new THREE.Mesh(spikeGeo, glowMat);
      sp.position.set(0, 0.26 - i * 0.07, -0.14 - i * 0.1);
      sp.rotation.x = -0.4 - i * 0.28;
      headGroup.add(sp);
    }
  } else if (skin.shape === 'HOLODRONE_JET' || skin.shape === 'GALAXY_BUNNY') {
    const bEarGeo = track(new THREE.CapsuleGeometry(0.045, 0.22, 8, 12));
    for (const side of [-1, 1]) {
      const bEar = new THREE.Mesh(bEarGeo, pearlMat);
      bEar.position.set(side * 0.16, 0.36, -0.02);
      bEar.rotation.z = side * -0.18;
      headGroup.add(bEar);
    }
    if (skin.shape === 'HOLODRONE_JET') {
      const wingGeo = track(new THREE.BoxGeometry(0.24, 0.09, 0.04));
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(wingGeo, glowMat);
        w.position.set(side * 0.29, 0.56, -0.2);
        w.rotation.y = side * -0.4;
        w.rotation.z = side * 0.2;
        bodyPivot.add(w);
      }
    }
  } else if (skin.shape === 'ORBITAL_SAT') {
    const orbGeo = track(new THREE.TorusGeometry(0.45, 0.018, 10, 36));
    const orb = new THREE.Mesh(orbGeo, glowMat);
    orb.rotation.x = Math.PI / 2.4;
    orb.rotation.y = 0.3;
    orb.position.y = 0.55;
    bodyPivot.add(orb);
  } else if (skin.shape === 'QUANTUM_PRIME') {
    const capeGeo = track(new THREE.ConeGeometry(0.32, 0.48, 4, 1, true));
    const cape = new THREE.Mesh(capeGeo, trimMat);
    cape.position.set(0, 0.45, -0.22);
    cape.rotation.x = 0.25;
    bodyPivot.add(cape);
  }

  // 6. Equipped Star Shop Items in 3D
  let propellerGroup: THREE.Group | undefined;
  let companionGroup: THREE.Group | undefined;
  let auraRing: THREE.Mesh | undefined;

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FACC15'),
      emissive: new THREE.Color('#B45309'),
      emissiveIntensity: 0.3,
      roughness: 0.24,
      metalness: 0.85,
    })
  );

  if (equipped?.headgear === 'HEAD_CROWN_GOLD') {
    const crownBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.12, 0.09, 6)),
      goldMat
    );
    crownBase.position.set(0, 0.33, 0.02);
    headGroup.add(crownBase);
  } else if (equipped?.headgear === 'HEAD_HALO_QUANTUM') {
    const halo = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.24, 0.02, 10, 32)),
      glowMat
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.42, 0);
    headGroup.add(halo);
  } else if (equipped?.headgear === 'HEAD_WIZARD_HAT') {
    const brim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 20)), trimMat);
    brim.position.set(0, 0.29, 0);
    headGroup.add(brim);
    const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.16, 0.34, 16)), trimMat);
    cone.position.set(0, 0.46, 0);
    headGroup.add(cone);
  } else if (equipped?.headgear === 'HEAD_PROPELLER_CAP') {
    const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), trimMat);
    cap.position.set(0, 0.24, 0);
    headGroup.add(cap);
    propellerGroup = new THREE.Group();
    propellerGroup.position.set(0, 0.45, 0);
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.015, 0.04)), goldMat);
    propellerGroup.add(blade);
    headGroup.add(propellerGroup);
  } else if (equipped?.headgear === 'HEAD_MECHA_HORNS') {
    const hornGeo = track(new THREE.ConeGeometry(0.05, 0.2, 8));
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, goldMat);
      horn.position.set(side * 0.2, 0.32, 0.04);
      horn.rotation.z = side * -0.45;
      headGroup.add(horn);
    }
  } else if (equipped?.headgear === 'HEAD_NEKO_TECH') {
    const earTechGeo = track(new THREE.ConeGeometry(0.075, 0.16, 4));
    for (const side of [-1, 1]) {
      const et = new THREE.Mesh(earTechGeo, glowMat);
      et.position.set(side * 0.21, 0.3, 0.02);
      et.rotation.z = side * -0.35;
      headGroup.add(et);
    }
  }

  if (equipped?.trail === 'TRAIL_HYPER_WINGS') {
    const hwGeo = track(new THREE.BoxGeometry(0.32, 0.14, 0.035));
    for (const side of [-1, 1]) {
      const hw = new THREE.Mesh(hwGeo, goldMat);
      hw.position.set(side * 0.32, 0.56, -0.22);
      hw.rotation.y = side * -0.45;
      hw.rotation.z = side * 0.22;
      bodyPivot.add(hw);
    }
  }

  if (equipped?.companion === 'AURA_GALAXY') {
    auraRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.52, 0.018, 10, 40)),
      track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#C084FC'),
          transparent: true,
          opacity: 0.78,
        })
      )
    );
    auraRing.rotation.x = Math.PI / 2.2;
    auraRing.position.y = 0.45;
    bodyPivot.add(auraRing);
  } else if (equipped?.companion === 'SHIELD_PRISM') {
    const shield = new THREE.Mesh(
      track(new THREE.IcosahedronGeometry(0.68, 1)),
      track(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color('#38BDF8'),
          wireframe: true,
          transparent: true,
          opacity: 0.28,
        })
      )
    );
    shield.position.y = 0.65;
    bodyPivot.add(shield);
  } else if (equipped?.companion === 'PET_MINI_CAT' || equipped?.companion === 'PET_STARBOT') {
    companionGroup = new THREE.Group();
    const petBody = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 16, 12)),
      equipped.companion === 'PET_STARBOT' ? goldMat : pearlMat
    );
    companionGroup.add(petBody);
    const petRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.14, 0.012, 8, 24)),
      glowMat
    );
    petRing.rotation.x = Math.PI / 2;
    companionGroup.add(petRing);
    companionGroup.position.set(-0.52, 0.95, -0.15);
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
      (groundGlow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.22, 0.62 - jumpArc * 0.25);

      if (propellerGroup) {
        propellerGroup.rotation.y += dt * 14;
      }
      if (auraRing) {
        auraRing.rotation.z += dt * 1.8;
      }
      if (companionGroup) {
        companionGroup.position.x = -0.52 + Math.cos(elapsed * 1.9) * 0.08;
        companionGroup.position.y = 0.94 + Math.sin(elapsed * 3.0) * 0.1;
        companionGroup.position.z = -0.1 + Math.sin(elapsed * 1.9) * 0.08;
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
