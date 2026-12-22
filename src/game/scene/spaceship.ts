import * as THREE from 'three';
import { PALETTE } from '../palette';

export type SpaceshipTheme = 'p1' | 'p2';

export interface SpaceshipRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  flames: THREE.Mesh[];
  glowSprites: THREE.Mesh[];
  setTheme: (theme: SpaceshipTheme) => void;
  update: (opts: {
    dt: number;
    time: number;
    speedNorm: number;
    bankAngle: number;
    turboActive: boolean;
    hitFlash: number; // >0 red wrong flash, <0 green/gold correct flash
  }) => void;
  dispose: () => void;
}

/**
 * Builds the detailed procedural 3D futuristic twin-nacelle racing spaceship
 * modeled closely on the attached reference screenshot:
 * - Angular metallic orange/amber central fuselage
 * - Dark gunmetal frame & canopy
 * - Swept lower orange wings + upper crossbar strut
 * - Twin outboard engine pods/nacelles with forward spikes and glowing rear nozzles
 * - Twin central rear thrusters + dorsal tail fin
 * - Animated yellow-orange exhaust flames that scale with speed & turbo
 */
export function createSpaceship(initialTheme: SpaceshipTheme = 'p1'): SpaceshipRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const track = <T extends THREE.BufferGeometry | THREE.Material>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  // Materials
  const orangeMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shipOrange,
      metalness: 0.55,
      roughness: 0.28,
      emissive: new THREE.Color('#6b2806'),
      emissiveIntensity: 0.22,
    }),
  );

  const orangeBrightMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shipOrangeBright,
      metalness: 0.45,
      roughness: 0.25,
      emissive: new THREE.Color('#8f3905'),
      emissiveIntensity: 0.3,
    }),
  );

  const charcoalMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shipCharcoal,
      metalness: 0.72,
      roughness: 0.38,
    }),
  );

  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shipDarkMetal,
      metalness: 0.85,
      roughness: 0.3,
    }),
  );

  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shipGold,
      metalness: 0.88,
      roughness: 0.22,
      emissive: new THREE.Color('#5a3605'),
      emissiveIntensity: 0.18,
    }),
  );

  const canopyMat = track(
    new THREE.MeshStandardMaterial({
      color: PALETTE.shipCanopy,
      metalness: 0.95,
      roughness: 0.08,
      emissive: new THREE.Color('#302016'),
      emissiveIntensity: 0.35,
    }),
  );

  const flameOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: PALETTE.shipThrusterFlame,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const flameCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: PALETTE.shipThrusterCore,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const enableShadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  // --- Central Fuselage ---
  const coreGeo = track(new THREE.BoxGeometry(0.95, 0.48, 2.75));
  const core = enableShadows(new THREE.Mesh(coreGeo, charcoalMat));
  core.position.set(0, 0, -0.05);
  bodyGroup.add(core);

  // Orange armored dorsal shell
  const hullTopGeo = track(new THREE.BoxGeometry(0.84, 0.18, 2.3));
  const hullTop = enableShadows(new THREE.Mesh(hullTopGeo, orangeMat));
  hullTop.position.set(0, 0.28, -0.1);
  bodyGroup.add(hullTop);

  // Gold center spine highlight
  const spineGeo = track(new THREE.BoxGeometry(0.18, 0.1, 2.38));
  const spine = enableShadows(new THREE.Mesh(spineGeo, goldMat));
  spine.position.set(0, 0.39, -0.06);
  bodyGroup.add(spine);

  // Sleek tapered nose cone pointing -Z (toward horizon)
  const noseGeo = track(new THREE.ConeGeometry(0.46, 1.35, 4));
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.rotateZ(Math.PI / 4);
  const nose = enableShadows(new THREE.Mesh(noseGeo, orangeBrightMat));
  nose.scale.set(1.05, 0.58, 1);
  nose.position.set(0, 0.04, -2.02);
  bodyGroup.add(nose);

  // Dark metallic nose tip
  const tipGeo = track(new THREE.ConeGeometry(0.18, 0.52, 4));
  tipGeo.rotateX(-Math.PI / 2);
  tipGeo.rotateZ(Math.PI / 4);
  const tip = enableShadows(new THREE.Mesh(tipGeo, darkMetalMat));
  tip.position.set(0, 0.01, -2.85);
  bodyGroup.add(tip);

  // Cockpit canopy
  const canopyGeo = track(new THREE.BoxGeometry(0.6, 0.24, 1.05));
  const canopy = enableShadows(new THREE.Mesh(canopyGeo, canopyMat));
  canopy.position.set(0, 0.36, -0.78);
  canopy.rotation.x = 0.2;
  bodyGroup.add(canopy);

  // Rear dorsal stabilizer fin & center stinger
  const finGeo = track(new THREE.BoxGeometry(0.12, 0.42, 0.85));
  const fin = enableShadows(new THREE.Mesh(finGeo, orangeMat));
  fin.position.set(0, 0.5, 0.72);
  fin.rotation.x = -0.35;
  bodyGroup.add(fin);

  const stingerGeo = track(new THREE.ConeGeometry(0.08, 0.85, 6));
  stingerGeo.rotateX(Math.PI / 2);
  const stinger = enableShadows(new THREE.Mesh(stingerGeo, goldMat));
  stinger.position.set(0, 0.02, 1.62);
  bodyGroup.add(stinger);

  // --- Lower Swept Main Wings ---
  const createSweptWing = (side: -1 | 1) => {
    const wingGroup = new THREE.Group();

    const mainPanelGeo = track(new THREE.BoxGeometry(1.75, 0.12, 0.82));
    const mainPanel = enableShadows(new THREE.Mesh(mainPanelGeo, orangeBrightMat));
    mainPanel.position.set(side * 1.15, -0.08, 0.25);
    mainPanel.rotation.y = side * -0.24;
    mainPanel.rotation.z = side * 0.08;
    wingGroup.add(mainPanel);

    const trimGeo = track(new THREE.BoxGeometry(1.7, 0.06, 0.18));
    const trim = enableShadows(new THREE.Mesh(trimGeo, goldMat));
    trim.position.set(side * 1.16, -0.02, -0.08);
    trim.rotation.y = side * -0.24;
    trim.rotation.z = side * 0.08;
    wingGroup.add(trim);

    // Wingtip downward fin
    const tipFinGeo = track(new THREE.BoxGeometry(0.1, 0.4, 0.52));
    const tipFin = enableShadows(new THREE.Mesh(tipFinGeo, charcoalMat));
    tipFin.position.set(side * 1.98, 0.08, 0.46);
    tipFin.rotation.z = side * -0.25;
    wingGroup.add(tipFin);

    return wingGroup;
  };
  bodyGroup.add(createSweptWing(-1));
  bodyGroup.add(createSweptWing(1));

  // --- Upper Structural Crossbar & Mechanical Struts (signature silhouette from reference!) ---
  const crossbarGeo = track(new THREE.BoxGeometry(3.45, 0.12, 0.28));
  const crossbar = enableShadows(new THREE.Mesh(crossbarGeo, charcoalMat));
  crossbar.position.set(0, 0.34, 0.18);
  bodyGroup.add(crossbar);

  const crossbarTrimGeo = track(new THREE.BoxGeometry(3.2, 0.05, 0.12));
  const crossbarTrim = enableShadows(new THREE.Mesh(crossbarTrimGeo, goldMat));
  crossbarTrim.position.set(0, 0.42, 0.18);
  bodyGroup.add(crossbarTrim);

  // Diagonal truss pillars from fuselage up to crossbar
  for (const side of [-1, 1] as const) {
    const strutGeo = track(new THREE.BoxGeometry(0.18, 0.46, 0.28));
    const strut = enableShadows(new THREE.Mesh(strutGeo, darkMetalMat));
    strut.position.set(side * 0.62, 0.18, 0.18);
    strut.rotation.z = side * -0.45;
    bodyGroup.add(strut);
  }

  // --- Twin Outboard Engine Pods / Nacelles ---
  const flames: THREE.Mesh[] = [];
  const glowSprites: THREE.Mesh[] = [];

  const addThrusterFlame = (parent: THREE.Object3D, x: number, y: number, z: number, radius: number, length: number) => {
    const outerGeo = track(new THREE.ConeGeometry(radius, length, 10));
    outerGeo.rotateX(Math.PI / 2);
    outerGeo.translate(0, 0, length / 2);
    const outer = new THREE.Mesh(outerGeo, flameOuterMat);
    outer.position.set(x, y, z);
    parent.add(outer);
    flames.push(outer);

    const innerGeo = track(new THREE.ConeGeometry(radius * 0.56, length * 0.66, 8));
    innerGeo.rotateX(Math.PI / 2);
    innerGeo.translate(0, 0, (length * 0.66) / 2);
    const inner = new THREE.Mesh(innerGeo, flameCoreMat);
    inner.position.set(x, y, z);
    parent.add(inner);
    flames.push(inner);

    const glowGeo = track(new THREE.CircleGeometry(radius * 1.15, 12));
    const glow = new THREE.Mesh(glowGeo, flameCoreMat);
    glow.position.set(x, y, z + 0.02);
    parent.add(glow);
    glowSprites.push(glow);
  };

  for (const side of [-1, 1] as const) {
    const podGroup = new THREE.Group();
    podGroup.position.set(side * 1.76, 0.34, 0.08);

    // Armored outer pod body
    const podBodyGeo = track(new THREE.BoxGeometry(0.56, 0.52, 1.38));
    const podBody = enableShadows(new THREE.Mesh(podBodyGeo, charcoalMat));
    podGroup.add(podBody);

    // Orange top & side plating
    const plateGeo = track(new THREE.BoxGeometry(0.62, 0.22, 1.1));
    const plate = enableShadows(new THREE.Mesh(plateGeo, orangeMat));
    plate.position.set(0, 0.2, 0);
    podGroup.add(plate);

    // Gold intake collar ring
    const collarGeo = track(new THREE.BoxGeometry(0.64, 0.58, 0.14));
    const collar = enableShadows(new THREE.Mesh(collarGeo, goldMat));
    collar.position.set(0, 0, -0.58);
    podGroup.add(collar);

    // Metallic rear exhaust nozzle
    const nozzleGeo = track(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 12));
    nozzleGeo.rotateX(Math.PI / 2);
    const nozzle = enableShadows(new THREE.Mesh(nozzleGeo, darkMetalMat));
    nozzle.position.set(0, 0, 0.78);
    podGroup.add(nozzle);

    // Sharp metallic outboard spike pointing forward
    const spikeGeo = track(new THREE.ConeGeometry(0.08, 0.75, 6));
    spikeGeo.rotateX(-Math.PI / 2);
    const spike = enableShadows(new THREE.Mesh(spikeGeo, goldMat));
    spike.position.set(side * 0.28, -0.18, -0.92);
    podGroup.add(spike);

    // Vertical connector mounting wing to upper pod
    const pylonGeo = track(new THREE.BoxGeometry(0.14, 0.42, 0.58));
    const pylon = enableShadows(new THREE.Mesh(pylonGeo, darkMetalMat));
    pylon.position.set(side * -0.14, -0.26, 0.14);
    pylon.rotation.z = side * 0.22;
    podGroup.add(pylon);

    addThrusterFlame(podGroup, 0, 0, 0.94, 0.19, 1.15);
    bodyGroup.add(podGroup);
  }

  // Twin central rear nozzles
  for (const side of [-1, 1] as const) {
    const nozzleGeo = track(new THREE.CylinderGeometry(0.16, 0.22, 0.38, 12));
    nozzleGeo.rotateX(Math.PI / 2);
    const nozzle = enableShadows(new THREE.Mesh(nozzleGeo, darkMetalMat));
    nozzle.position.set(side * 0.27, -0.02, 1.38);
    bodyGroup.add(nozzle);

    addThrusterFlame(bodyGroup, side * 0.27, -0.02, 1.56, 0.17, 1.35);
  }

  // Subtle warm rim point light underneath rear thrusters
  const thrusterLight = new THREE.PointLight('#ff9f2e', 3.5, 9);
  thrusterLight.position.set(0, 0.05, 2.2);
  bodyGroup.add(thrusterLight);

  const baseOrangeEmissive = new THREE.Color('#6b2806');
  const wrongEmissive = new THREE.Color('#ff1c14');
  const correctEmissive = new THREE.Color('#a4ff2e');

  const setTheme = (theme: SpaceshipTheme) => {
    if (theme === 'p2') {
      // Sleek crimson-gold rival highlight compatible with the warm orange palette
      orangeMat.color.set('#d93424');
      orangeBrightMat.color.set('#ff5538');
      baseOrangeEmissive.set('#6b120c');
      goldMat.color.set('#f0be58');
      flameOuterMat.color.set('#ff5a2e');
    } else {
      orangeMat.color.set(PALETTE.shipOrange);
      orangeBrightMat.color.set(PALETTE.shipOrangeBright);
      baseOrangeEmissive.set('#6b2806');
      goldMat.color.set(PALETTE.shipGold);
      flameOuterMat.color.set(PALETTE.shipThrusterFlame);
    }
    orangeMat.emissive.copy(baseOrangeEmissive);
    orangeBrightMat.emissive.copy(baseOrangeEmissive);
  };
  setTheme(initialTheme);

  const update: SpaceshipRig['update'] = ({ time, speedNorm, bankAngle, turboActive, hitFlash }) => {
    // Subtle hover bob + banking + pitch forward at high speed
    bodyGroup.position.y = Math.sin(time * 4.6) * 0.085 + Math.cos(time * 2.4) * 0.035;
    bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, bankAngle, 0.16);
    bodyGroup.rotation.x = THREE.MathUtils.lerp(
      bodyGroup.rotation.x,
      -0.04 - speedNorm * 0.06 - (turboActive ? 0.06 : 0),
      0.12,
    );

    // Exhaust flames respond directly to speed & turbo
    const flicker = 0.88 + Math.sin(time * 48) * 0.1 + Math.cos(time * 73) * 0.06;
    const lengthScale = (0.55 + speedNorm * 1.45 + (turboActive ? 0.85 : 0)) * flicker;
    const widthScale = 0.82 + speedNorm * 0.34 + (turboActive ? 0.22 : 0);

    flames.forEach((flame, idx) => {
      flame.scale.set(widthScale, widthScale, lengthScale * (idx % 2 === 0 ? 1 : 0.92));
    });

    glowSprites.forEach((g) => {
      const s = 0.85 + speedNorm * 0.55 + (turboActive ? 0.35 : 0);
      g.scale.set(s, s, 1);
    });

    flameOuterMat.color.set(turboActive ? '#ffe75e' : PALETTE.shipThrusterFlame);
    thrusterLight.intensity = 2.4 + speedNorm * 4.2 + (turboActive ? 3.5 : 0);
    thrusterLight.color.set(turboActive ? '#fff080' : '#ff9f2e');

    // Feedback flash tint on ship armor
    if (Math.abs(hitFlash) > 0.01) {
      const amt = Math.min(1, Math.abs(hitFlash));
      orangeMat.emissive.copy(baseOrangeEmissive).lerp(hitFlash > 0 ? wrongEmissive : correctEmissive, amt * 0.85);
      orangeMat.emissiveIntensity = 0.22 + amt * 1.4;
      orangeBrightMat.emissive.copy(baseOrangeEmissive).lerp(hitFlash > 0 ? wrongEmissive : correctEmissive, amt * 0.85);
      orangeBrightMat.emissiveIntensity = 0.3 + amt * 1.4;
    } else {
      orangeMat.emissive.copy(baseOrangeEmissive);
      orangeMat.emissiveIntensity = 0.22;
      orangeBrightMat.emissive.copy(baseOrangeEmissive);
      orangeBrightMat.emissiveIntensity = 0.3;
    }
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, bodyGroup, flames, glowSprites, setTheme, update, dispose };
}
