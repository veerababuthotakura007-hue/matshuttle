import * as THREE from 'three';
import { PALETTE } from '../palette';

/**
 * Generates crisp procedural CanvasTextures for the track surface,
 * dark perspective grid floor, glowing sky dome, answer block faces,
 * and soft additive glow sprites.
 */

export function createSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Smooth warm sunset atmosphere matching the reference screenshot
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0.0, '#442018');
  grad.addColorStop(0.24, '#6e2f1a');
  grad.addColorStop(0.42, '#a7481c');
  grad.addColorStop(0.50, '#df711f');
  grad.addColorStop(0.54, '#ffa12e'); // intense glowing horizon band
  grad.addColorStop(0.58, '#d4661a');
  grad.addColorStop(0.70, '#5a2510');
  grad.addColorStop(1.0, '#1e0e08');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle glowing atmospheric band across the horizon center
  const haze = ctx.createRadialGradient(256, 276, 12, 256, 276, 280);
  haze.addColorStop(0, 'rgba(255, 224, 120, 0.55)');
  haze.addColorStop(0.45, 'rgba(255, 145, 45, 0.25)');
  haze.addColorStop(1, 'rgba(255, 100, 20, 0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm golden-orange metallic highway base
  const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
  grad.addColorStop(0.0, '#d8822e');
  grad.addColorStop(0.12, '#ec9c44');
  grad.addColorStop(0.5, '#f5b059');
  grad.addColorStop(0.88, '#ec9c44');
  grad.addColorStop(1.0, '#d8822e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle metallic micro-sheen variation across panels
  for (let i = 0; i < 4; i++) {
    const y = i * 128;
    const panelGrad = ctx.createLinearGradient(0, y, 0, y + 128);
    panelGrad.addColorStop(0, 'rgba(255, 232, 168, 0.16)');
    panelGrad.addColorStop(0.5, 'rgba(210, 105, 28, 0.04)');
    panelGrad.addColorStop(1, 'rgba(130, 38, 12, 0.14)');
    ctx.fillStyle = panelGrad;
    ctx.fillRect(0, y, canvas.width, 128);
  }

  // Subtle longitudinal lane guide strips (3 clear lanes)
  ctx.strokeStyle = 'rgba(155, 58, 18, 0.24)';
  ctx.lineWidth = 4;
  for (const laneEdge of [canvas.width / 3, (canvas.width * 2) / 3]) {
    ctx.beginPath();
    ctx.moveTo(laneEdge, 0);
    ctx.lineTo(laneEdge, canvas.height);
    ctx.stroke();
  }

  // Signature red-orange transverse seam lines matching reference image
  for (let i = 0; i < 4; i++) {
    const y = i * 128;
    ctx.fillStyle = PALETTE.trackLineCrimson;
    ctx.fillRect(0, y, canvas.width, 9);
    ctx.fillStyle = 'rgba(255, 200, 110, 0.38)';
    ctx.fillRect(0, y + 9, canvas.width, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 16);
  tex.anisotropy = 8;
  return tex;
}

export function createGridFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = PALETTE.gridFloorBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle warm inner cell tone
  ctx.fillStyle = 'rgba(65, 34, 18, 0.35)';
  ctx.fillRect(4, 4, canvas.width - 8, canvas.height - 8);

  // Crisp golden-amber perspective grid lines (4x4 subdivisions)
  const cells = 4;
  const step = canvas.width / cells;
  ctx.strokeStyle = 'rgba(218, 174, 78, 0.72)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(canvas.width, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = 8;
  return tex;
}

export function createAnswerBlockTexture(label: string, state: 'default' | 'correct' | 'wrong' = 'default'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base color matching the olive-green answer blocks in the reference screenshot
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (state === 'correct') {
    grad.addColorStop(0, '#72c938');
    grad.addColorStop(1, '#3d7c1e');
  } else if (state === 'wrong') {
    grad.addColorStop(0, '#d9452e');
    grad.addColorStop(1, '#7c1a12');
  } else {
    grad.addColorStop(0, '#727838');
    grad.addColorStop(0.5, '#61662e');
    grad.addColorStop(1, '#4b4f21');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle surface speckle/texture like the reference blocks
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,210,0.06)' : 'rgba(25,28,10,0.09)';
    ctx.fillRect(x, y, 4, 4);
  }

  // Crisp subtle inner bevel border
  ctx.strokeStyle =
    state === 'correct'
      ? 'rgba(215, 255, 130, 0.8)'
      : state === 'wrong'
        ? 'rgba(255, 145, 120, 0.8)'
        : 'rgba(170, 178, 92, 0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);

  // Top highlight lip
  ctx.fillStyle = 'rgba(255, 245, 190, 0.14)';
  ctx.fillRect(10, 10, 236, 26);

  // Large bold readable white answer text
  const fontSize = label.length >= 4 ? 86 : label.length === 3 ? 108 : 124;
  ctx.font = `800 ${fontSize}px "Exo 2", "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft warm dark shadow for ultra legibility
  ctx.fillStyle = 'rgba(20, 24, 6, 0.55)';
  ctx.fillText(label, 131, 136);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, 128, 132);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 250, 215, 1)');
  grad.addColorStop(0.28, 'rgba(255, 190, 90, 0.72)');
  grad.addColorStop(0.65, 'rgba(255, 120, 28, 0.2)');
  grad.addColorStop(1, 'rgba(255, 90, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
