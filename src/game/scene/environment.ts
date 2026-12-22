import * as THREE from 'three';
import { PALETTE } from '../palette';
import { createGlowSpriteTexture, createGridFloorTexture, createSkyTexture } from './textures';

/**
 * Shared track curve function so the racing track, neon side rails,
 * answer gates, cast shadows, and overhead light panels all follow
 * the exact same iconic gentle horizon curve seen in the reference screenshot.
 */
export function getTrackCurveOffset(z: number): { x: number; y: number } {
  // z = 0 is near the player ship; negative z goes forward into the horizon
  if (z >= -14) {
    return { x: 0, y: 0 };
  }
  const d = Math.abs(z + 14);
  // Subtle dramatic rise and gentle rightward sweep in the far distance,
  // keeping the gameplay zone (z from 0 to -85) super straight and readable!
  const y = d > 48 ? Math.sin(Math.min((d - 48) / 85, 1) * Math.PI * 0.52) * 3.8 : 0;
  const x = d > 68 ? Math.pow((d - 68) / 85, 1.85) * 16 : 0;
  return { x, y };
}

export interface EnvironmentRig {
  group: THREE.Group;
  update: (dt: number, time: number, worldSpeed: number, speedNorm: number, turboActive: boolean) => void;
  setQuality: (quality: 'low' | 'medium' | 'high') => void;
  dispose: () => void;
}

export function createEnvironment(): EnvironmentRig {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  // 1. Warm Sunset Gradient Sky Dome
  const skyTex = createSkyTexture();
  disposables.push(skyTex);
  const skyGeo = new THREE.SphereGeometry(280, 32, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  disposables.push(skyGeo, skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(0, -10, -40);
  group.add(skyDome);

  // Glowing horizon sun-bloom wall strip sitting right behind the distant track crest
  const glowTex = createGlowSpriteTexture();
  disposables.push(glowTex);
  const horizonGlowGeo = new THREE.PlaneGeometry(280, 95);
  const horizonGlowMat = new THREE.MeshBasicMaterial({
    color: '#ff9d2e',
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    map: glowTex,
  });
  disposables.push(horizonGlowGeo, horizonGlowMat);
  const horizonGlow = new THREE.Mesh(horizonGlowGeo, horizonGlowMat);
  horizonGlow.position.set(0, 12, -195);
  group.add(horizonGlow);

  // 2. Vast Dark Perspective Grid Floor below the elevated racing track
  const gridTex = createGridFloorTexture();
  disposables.push(gridTex);
  const gridGeo = new THREE.PlaneGeometry(340, 340);
  gridGeo.rotateX(-Math.PI / 2);
  const gridMat = new THREE.MeshBasicMaterial({
    map: gridTex,
    color: '#f2c478',
    transparent: false,
  });
  disposables.push(gridGeo, gridMat);
  const gridFloor = new THREE.Mesh(gridGeo, gridMat);
  gridFloor.position.set(0, -4.6, -110);
  group.add(gridFloor);

  // 3. Signature Overhead Floating Glowing Orange Light Panels
  const barGroup = new THREE.Group();
  const barCount = 11;
  const barSpacing = 19;
  const bars: { mesh: THREE.Mesh; baseZ: number; mat: THREE.MeshBasicMaterial }[] = [];

  for (let i = 0; i < barCount; i++) {
    const barGeo = new THREE.PlaneGeometry(38, 3.2);
    const barMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? PALETTE.lightBarTop : PALETTE.lightBarBottom,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: true,
    });
    disposables.push(barGeo, barMat);
    const bar = new THREE.Mesh(barGeo, barMat);
    // Iconic slight horizontal tilt matching the reference screenshot framing
    bar.rotation.z = -0.022;
    const baseZ = -i * barSpacing - 18;
    bar.position.set(-4, 13.8, baseZ);
    barGroup.add(bar);
    bars.push({ mesh: bar, baseZ, mat: barMat });
  }
  group.add(barGroup);

  // 4. Floating Glowing Atmospheric Dust & Sparkles
  const particleCount = 620;
  const pPositions = new Float32Array(particleCount * 3);
  const pSpeeds = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 90;
    pPositions[i * 3 + 1] = Math.random() * 44 - 5;
    pPositions[i * 3 + 2] = -Math.random() * 190 + 18;
    pSpeeds[i] = 0.5 + Math.random() * 1.1;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const particleMat = new THREE.PointsMaterial({
    map: glowTex,
    color: PALETTE.particleGold,
    size: 0.95,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  disposables.push(particleGeo, particleMat);
  const particles = new THREE.Points(particleGeo, particleMat);
  group.add(particles);

  // 5. High-speed subtle motion streaks flying past the edges of the track
  const streakCount = 46;
  const streakPositions = new Float32Array(streakCount * 6); // 2 vertices per line segment
  const streakMeta: { x: number; y: number; z: number; len: number; speed: number }[] = [];

  for (let i = 0; i < streakCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (9.5 + Math.random() * 24);
    const y = Math.random() * 18 - 2;
    const z = -Math.random() * 160 + 12;
    const len = 3 + Math.random() * 6;
    streakMeta.push({ x, y, z, len, speed: 1.4 + Math.random() * 1.2 });
    const base = i * 6;
    streakPositions[base] = x;
    streakPositions[base + 1] = y;
    streakPositions[base + 2] = z;
    streakPositions[base + 3] = x;
    streakPositions[base + 4] = y;
    streakPositions[base + 5] = z + len;
  }

  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
  const streakMat = new THREE.LineBasicMaterial({
    color: '#ffd96e',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(streakGeo, streakMat);
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  group.add(streaks);

  let barScroll = 0;
  let visibleParticleCount = particleCount;

  const update: EnvironmentRig['update'] = (dt, time, worldSpeed, speedNorm, turboActive) => {
    // Scroll grid floor smoothly beneath track
    gridTex.offset.y -= (worldSpeed * dt) / 140;

    // Scroll overhead glowing orange panels smoothly towards camera
    barScroll = (barScroll + worldSpeed * dt) % barSpacing;
    bars.forEach((b, i) => {
      const z = -i * barSpacing - 18 + barScroll;
      const curve = getTrackCurveOffset(z);
      b.mesh.position.z = z;
      b.mesh.position.x = curve.x * 0.45 - 3.5;
      // Gently arch down toward the horizon
      const distNorm = Math.max(0, Math.min(1, Math.abs(z) / 210));
      b.mesh.position.y = 13.5 - distNorm * 4.5 + curve.y * 0.6;
      const fade = THREE.MathUtils.clamp((z + 205) / 55, 0, 1) * THREE.MathUtils.clamp((-z + 2) / 18, 0, 1);
      b.mat.opacity = (0.76 + Math.sin(time * 2 + i) * 0.06 + (turboActive ? 0.14 : 0)) * fade;
      b.mat.color.set(turboActive ? '#ffe285' : i % 2 === 0 ? PALETTE.lightBarTop : PALETTE.lightBarBottom);
    });

    // Update floating dust particles
    const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < visibleParticleCount; i++) {
      const idx = i * 3;
      arr[idx + 2] += worldSpeed * dt * 0.68 * pSpeeds[i];
      arr[idx + 1] += Math.sin(time * 1.4 + i) * 0.008;
      if (arr[idx + 2] > 20) {
        arr[idx + 2] = -185 - Math.random() * 15;
        arr[idx] = (Math.random() - 0.5) * 90;
        arr[idx + 1] = Math.random() * 44 - 5;
      }
    }
    posAttr.needsUpdate = true;

    // Update speed streaks based on spaceship speed
    const streakAttr = streakGeo.getAttribute('position') as THREE.BufferAttribute;
    const sArr = streakAttr.array as Float32Array;
    const streakIntensity = THREE.MathUtils.clamp((speedNorm - 0.15) * 1.2 + (turboActive ? 0.45 : 0), 0, 0.72);
    streakMat.opacity = streakIntensity;
    streakMat.color.set(turboActive ? '#fff29c' : '#ffcf5c');

    for (let i = 0; i < streakCount; i++) {
      const m = streakMeta[i];
      m.z += worldSpeed * dt * m.speed * (turboActive ? 1.45 : 1);
      if (m.z > 24) {
        m.z = -155 - Math.random() * 35;
      }
      const len = m.len * (0.65 + speedNorm * 1.6 + (turboActive ? 1.2 : 0));
      const base = i * 6;
      sArr[base + 2] = m.z;
      sArr[base + 5] = m.z + len;
    }
    streakAttr.needsUpdate = true;

    // Pulse horizon glow subtly with turbo
    horizonGlowMat.opacity = 0.38 + speedNorm * 0.1 + Math.sin(time * 1.8) * 0.03 + (turboActive ? 0.14 : 0);
  };

  const setQuality: EnvironmentRig['setQuality'] = (quality) => {
    visibleParticleCount = quality === 'low' ? 180 : quality === 'medium' ? 380 : particleCount;
    particleGeo.setDrawRange(0, visibleParticleCount);
    particleMat.size = quality === 'low' ? 0.8 : 0.95;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, update, setQuality, dispose };
}
