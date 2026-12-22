import * as THREE from 'three';
import { LANE_X_POSITIONS } from './track';
import { getTrackCurveOffset } from './environment';
import { createAnswerBlockTexture } from './textures';
import { LaneIndex, MathQuestion } from '../../types/game';
import { PALETTE } from '../palette';

export interface AnswerBlockInstance {
  lane: LaneIndex;
  value: number;
  isCorrect: boolean;
  mesh: THREE.Mesh;
  frontMat: THREE.MeshStandardMaterial;
  frontTex: THREE.CanvasTexture;
}

export interface GateBlockSpec {
  id: string;
  options: [number, number, number];
  /** Optional for single-player; omitted/undefined in multiplayer so clients never know the answer early! */
  correctLane?: LaneIndex;
}

export interface AnswerGateRig {
  group: THREE.Group;
  question: MathQuestion;
  z: number;
  resolved: boolean;
  selectedLane: LaneIndex | null;
  fadeTimer: number;
  blocks: AnswerBlockInstance[];
  setZ: (z: number) => void;
  resolve: (lane: LaneIndex, isCorrect: boolean, revealedCorrectLane?: LaneIndex) => void;
  updateFade: (dt: number) => boolean; // returns true when ready to remove
  dispose: () => void;
}

const BLOCK_WIDTH = 3.85;
const BLOCK_HEIGHT = 3.65;
const BLOCK_DEPTH = 1.65;

/**
 * Creates a set of 3 dark olive-green 3D answer blocks positioned side-by-side
 * across the three racing lanes, with crisp white numbers and dramatic crimson cast shadows.
 */
export function createAnswerGate(question: MathQuestion, startZ: number): AnswerGateRig {
  const group = new THREE.Group();
  const blocks: AnswerBlockInstance[] = [];
  const disposables: (THREE.BufferGeometry | THREE.Material | THREE.Texture)[] = [];

  const blockGeo = new THREE.BoxGeometry(BLOCK_WIDTH, BLOCK_HEIGHT, BLOCK_DEPTH);
  disposables.push(blockGeo);

  const sideMat = new THREE.MeshStandardMaterial({
    color: PALETTE.blockOliveDark,
    metalness: 0.25,
    roughness: 0.72,
    emissive: new THREE.Color('#1c2008'),
    emissiveIntensity: 0.2,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: PALETTE.blockOliveLight,
    metalness: 0.25,
    roughness: 0.65,
    emissive: new THREE.Color('#22260c'),
    emissiveIntensity: 0.15,
  });
  disposables.push(sideMat, topMat);

  for (let i = 0; i < 3; i++) {
    const lane = i as LaneIndex;
    const value = question.options[lane];
    const isCorrect = lane === question.correctLane;
    const frontTex = createAnswerBlockTexture(String(value), 'default');
    const frontMat = new THREE.MeshStandardMaterial({
      map: frontTex,
      roughness: 0.55,
      metalness: 0.18,
      emissive: new THREE.Color('#2c3012'),
      emissiveIntensity: 0.34,
    });
    disposables.push(frontTex, frontMat);

    // BoxGeometry face order: +x, -x, +y, -y, +z (facing player camera!), -z
    const materials = [sideMat, sideMat, topMat, sideMat, frontMat, sideMat];
    const mesh = new THREE.Mesh(blockGeo, materials);
    mesh.position.set(LANE_X_POSITIONS[lane], BLOCK_HEIGHT / 2, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);

    blocks.push({ lane, value, isCorrect, mesh, frontMat, frontTex });
  }

  let currentZ = startZ;
  let resolved = false;
  let selectedLane: LaneIndex | null = null;
  let fadeTimer = 0;

  const applyCurvePos = (z: number) => {
    currentZ = z;
    const curve = getTrackCurveOffset(z);
    group.position.set(curve.x, curve.y, z);
    // Slightly scale down in far distance so blocks look crisp on the crest
    group.rotation.y = z < -70 ? Math.min(((Math.abs(z) - 70) / 85) * 0.22, 0.22) : 0;
  };

  applyCurvePos(startZ);

  const resolve = (lane: LaneIndex, isCorrect: boolean, revealedCorrectLane?: LaneIndex) => {
    if (resolved) return;
    resolved = true;
    selectedLane = lane;
    fadeTimer = 0;

    blocks.forEach((b) => {
      const actuallyCorrect =
        revealedCorrectLane !== undefined ? b.lane === revealedCorrectLane : b.isCorrect;
      const nextState =
        b.lane === lane ? (isCorrect ? 'correct' : 'wrong') : actuallyCorrect ? 'correct' : 'default';
      if (nextState !== 'default') {
        const newTex = createAnswerBlockTexture(String(b.value), nextState);
        b.frontTex.dispose();
        b.frontTex = newTex;
        b.frontMat.map = newTex;
        b.frontMat.emissive.set(nextState === 'correct' ? '#58c920' : '#d9281c');
        b.frontMat.emissiveIntensity = b.lane === lane ? 0.9 : 0.45;
        b.frontMat.needsUpdate = true;
      }
      if (b.lane === lane && isCorrect) {
        // Selected correct block opens / explodes outward quickly
        b.mesh.castShadow = false;
      }
    });
  };

  const updateFade = (dt: number): boolean => {
    if (!resolved) return false;
    fadeTimer += dt;
    const t = Math.min(1, fadeTimer / 0.42);
    blocks.forEach((b) => {
      if (b.lane === selectedLane) {
        const scale = 1 + t * 0.28;
        b.mesh.scale.set(scale, Math.max(0.05, 1 - t * 0.95), scale);
        b.mesh.position.y = (BLOCK_HEIGHT / 2) * (1 - t * 0.5) + t * 1.4;
      } else {
        b.mesh.position.y = BLOCK_HEIGHT / 2 - t * 1.6;
        b.mesh.scale.set(1, Math.max(0.05, 1 - t * 0.85), 1);
      }
    });
    return fadeTimer >= 0.45;
  };

  const dispose = () => {
    blocks.forEach((b) => {
      b.frontTex.dispose();
    });
    disposables.forEach((d) => d.dispose());
  };

  const rig: AnswerGateRig = {
    group,
    question,
    get z() {
      return currentZ;
    },
    get resolved() {
      return resolved;
    },
    get selectedLane() {
      return selectedLane;
    },
    get fadeTimer() {
      return fadeTimer;
    },
    blocks,
    setZ: applyCurvePos,
    resolve,
    updateFade,
    dispose,
  };

  return rig;
}

export const ANSWER_BLOCK_TOP_Y = BLOCK_HEIGHT + 0.45;
