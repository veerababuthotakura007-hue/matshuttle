import * as THREE from 'three';
import { PALETTE } from '../palette';
import { getTrackCurveOffset } from './environment';
import { createTrackTexture } from './textures';

export const TRACK_WIDTH = 13.8;
export const LANE_WIDTH = TRACK_WIDTH / 3;
export const LANE_X_POSITIONS: [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];

export interface TrackRig {
  group: THREE.Group;
  update: (dt: number, worldSpeed: number, turboActive: boolean) => void;
  dispose: () => void;
}

/**
 * Builds an endless scrolling curved golden-orange 3D racing track with:
 * - Warm golden metallic surface & crimson transverse speed seams
 * - Dedicated crimson ShadowMaterial overlay matching the reference screenshot's dramatic horizon shadows
 * - Bright neon yellow-green glowing side rails on both edges
 * - Solid dark underside deck so the track feels elevated above the dark perspective grid
 */
export function createTrack(): TrackRig {
  const group = new THREE.Group();
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  const length = 220;
  const startZ = 24;
  const segZ = 96;
  const segX = 1;

  // Build curved ribbon helper
  const curveGeometry = (geo: THREE.PlaneGeometry, xOffset = 0, yOffset = 0) => {
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i) + startZ - length / 2;
      const curve = getTrackCurveOffset(z);
      pos.setX(i, pos.getX(i) + xOffset + curve.x);
      pos.setY(i, pos.getY(i) + yOffset + curve.y);
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // 1. Main golden-orange track surface
  const trackTex = createTrackTexture();
  disposables.push(trackTex);
  const surfaceGeo = curveGeometry(new THREE.PlaneGeometry(TRACK_WIDTH, length, segX, segZ));
  const surfaceMat = new THREE.MeshStandardMaterial({
    map: trackTex,
    metalness: 0.22,
    roughness: 0.48,
    emissive: new THREE.Color('#7a3506'),
    emissiveIntensity: 0.28,
  });
  disposables.push(surfaceGeo, surfaceMat);
  const surfaceMesh = new THREE.Mesh(surfaceGeo, surfaceMat);
  surfaceMesh.receiveShadow = false; // Handled by crimson ShadowMaterial layer for exact reference look!
  group.add(surfaceMesh);

  // 2. Signature Crimson-Maroon Shadow Receiver Overlay (sits 0.015 units above track)
  const shadowGeo = curveGeometry(new THREE.PlaneGeometry(TRACK_WIDTH, length, segX, segZ), 0, 0.02);
  const shadowMat = new THREE.ShadowMaterial({
    color: new THREE.Color(PALETTE.shadowCrimson),
    opacity: 0.72,
  });
  disposables.push(shadowGeo, shadowMat);
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.receiveShadow = true;
  group.add(shadowMesh);

  // 3. Bright Neon Yellow-Green Glowing Side Boundaries (left & right rails + outer glow strip)
  const railCoreMat = new THREE.MeshBasicMaterial({
    color: PALETTE.trackBorderGlow,
  });
  const railGlowMat = new THREE.MeshBasicMaterial({
    color: PALETTE.trackBorderNeon,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(railCoreMat, railGlowMat);

  const railHalfOffset = TRACK_WIDTH / 2 + 0.14;
  for (const side of [-1, 1] as const) {
    // Solid raised rail tube built from curved strip points
    const curvePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      const z = startZ - t * length;
      const c = getTrackCurveOffset(z);
      curvePts.push(new THREE.Vector3(c.x + side * railHalfOffset, c.y + 0.18, z));
    }
    const spline = new THREE.CatmullRomCurve3(curvePts);
    const tubeGeo = new THREE.TubeGeometry(spline, 80, 0.2, 8, false);
    disposables.push(tubeGeo);
    const tube = new THREE.Mesh(tubeGeo, railCoreMat);
    group.add(tube);

    // Wide soft outer halo tube for authentic neon bloom without heavy postprocessing
    const haloGeo = new THREE.TubeGeometry(spline, 80, 0.52, 8, false);
    disposables.push(haloGeo);
    const halo = new THREE.Mesh(haloGeo, railGlowMat);
    group.add(halo);

    // Dark side skirt underneath edge so track reads as a solid elevated highway
    const skirtGeo = curveGeometry(new THREE.PlaneGeometry(0.4, length, 1, segZ), side * (TRACK_WIDTH / 2 + 0.12), -0.3);
    const skirtMat = new THREE.MeshBasicMaterial({ color: PALETTE.trackUnderBody, side: THREE.DoubleSide });
    disposables.push(skirtGeo, skirtMat);
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.set(0, -0.1, 0);
    group.add(skirt);
  }

  // Dark slab right below the track surface
  const deckGeo = curveGeometry(new THREE.PlaneGeometry(TRACK_WIDTH + 0.9, length, 1, segZ), 0, -0.55);
  const deckMat = new THREE.MeshBasicMaterial({ color: PALETTE.trackUnderBody, side: THREE.DoubleSide });
  disposables.push(deckGeo, deckMat);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  group.add(deck);

  const update: TrackRig['update'] = (dt, worldSpeed, turboActive) => {
    // Scroll track texture seams seamlessly underneath the spaceship
    trackTex.offset.y += (worldSpeed * dt) / 13.75;
    surfaceMat.emissiveIntensity = turboActive ? 0.42 : 0.28;
    railGlowMat.opacity = turboActive ? 0.8 : 0.55;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { group, update, dispose };
}
