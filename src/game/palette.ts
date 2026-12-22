/**
 * Visual color palette derived directly from the MathSpace Racing reference screenshot.
 * Dominated by warm reddish-orange, golden amber, neon yellow-green track rails,
 * dark olive-green answer blocks, crimson cast shadows, and dark bronze grid floor.
 */
export const PALETTE = {
  // Sky & atmosphere
  skyTop: '#4c261b',
  skyMidUpper: '#7b351b',
  skyMidLower: '#b6541f',
  skyHorizon: '#f28b22',
  skyGlow: '#ffba49',
  fogColor: '#cf631c',

  // Overhead floating light bars
  lightBarTop: '#ffab66',
  lightBarBottom: '#ff8a38',
  lightBarGlow: '#ffd185',

  // Racing track
  trackSurface: '#ec9c44',
  trackSurfaceLight: '#f6b25b',
  trackSurfaceEdge: '#de8331',
  trackLineCrimson: '#c83420',
  trackLaneDivider: '#b3421e',
  trackBorderNeon: '#ddff2e',
  trackBorderGlow: '#f1ff6b',
  trackUnderBody: '#2b160c',

  // Perspective grid floor outside track
  gridFloorBg: '#21130d',
  gridLineAmber: '#c79c44',

  // Cast shadows (signature deep reddish-maroon horizon shadows from reference)
  shadowCrimson: '#7a1216',

  // Answer blocks
  blockOliveBase: '#63682f',
  blockOliveLight: '#767c3b',
  blockOliveDark: '#484c20',
  blockBorder: '#8d944a',
  blockText: '#ffffff',

  // Spaceship
  shipOrange: '#ea7a22',
  shipOrangeBright: '#ff9c38',
  shipCharcoal: '#3a3436',
  shipDarkMetal: '#221d1f',
  shipGold: '#d8a64e',
  shipCanopy: '#1b1a1f',
  shipThrusterCore: '#fff3b0',
  shipThrusterFlame: '#ff9e22',

  // Feedback FX
  fxCorrect: '#9dff4a',
  fxCorrectGold: '#ffd94a',
  fxWrong: '#ff3428',
  fxTurbo: '#ffe45c',

  // Particles
  particleGold: '#ffdf88',
  particleWhite: '#fff4d6',
} as const;
