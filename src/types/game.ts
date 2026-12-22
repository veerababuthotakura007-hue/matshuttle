export type ScreenState = 'menu' | 'playing' | 'paused' | 'results';

export type GameMode = 'solo' | 'time' | 'distance' | 'practice';

export type DifficultyLevel = 1 | 2 | 3 | 4;

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type LaneIndex = 0 | 1 | 2;

export interface MathQuestion {
  id: number;
  prompt: string;
  correctAnswer: number;
  options: [number, number, number];
  correctLane: LaneIndex;
  category: string;
  difficulty: DifficultyLevel;
}

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  graphicsQuality: GraphicsQuality;
  controlSensitivity: number; // 0.5..1.5
  difficulty: DifficultyLevel;
  mode: GameMode;
}

export interface PlayerStats {
  totalRaces: number;
  bestScore: number;
  highestSpeed: number;
  totalCorrect: number;
  totalIncorrect: number;
  bestStreak: number;
  totalDistanceKm: number;
}

export interface FeedbackBanner {
  id: number;
  type: 'correct' | 'wrong' | 'turbo' | 'streak';
  title: string;
  subtitle?: string;
}

export interface GateProjection {
  visible: boolean;
  x: number; // normalized 0..1 viewport X
  y: number; // normalized 0..1 viewport Y (top of gate blocks)
  scale: number;
}

export interface HudSnapshot {
  speed: number;
  score: number;
  streak: number;
  bestStreak: number;
  correctCount: number;
  incorrectCount: number;
  question: MathQuestion | null;
  activeLane: LaneIndex;
  distanceMeters: number;
  targetDistanceMeters: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  questionsAnswered: number;
  totalQuestions: number;
  mode: GameMode;
  difficulty: DifficultyLevel;
  turboActive: boolean;
  feedback: FeedbackBanner | null;
  questionScreenPos: GateProjection;
  gateUrgency: number; // 0..1 as block gets closer
}

export interface RaceResults {
  mode: GameMode;
  difficulty: DifficultyLevel;
  finalScore: number;
  maxSpeed: number;
  correctAnswers: number;
  incorrectAnswers: number;
  accuracyPercent: number;
  avgResponseTimeSec: number;
  bestStreak: number;
  distanceMeters: number;
  durationSeconds: number;
  isNewBestScore: boolean;
  completedTarget: boolean;
}

export const MODE_CONFIG: Record<
  GameMode,
  {
    label: string;
    shortLabel: string;
    description: string;
    targetSeconds?: number;
    targetDistanceMeters?: number;
    totalQuestions?: number;
  }
> = {
  solo: {
    label: 'Solo Race',
    shortLabel: 'SOLO',
    description: '20 gates. Think fast to maximize speed and score.',
    totalQuestions: 20,
  },
  time: {
    label: 'Time Challenge',
    shortLabel: 'TIME',
    description: '60 seconds. Answer as many equations as possible.',
    targetSeconds: 60,
  },
  distance: {
    label: 'Distance Challenge',
    shortLabel: 'DISTANCE',
    description: 'Sprint to 2.5 km as fast as your mind allows.',
    targetDistanceMeters: 2500,
  },
  practice: {
    label: 'Practice Mode',
    shortLabel: 'PRACTICE',
    description: 'Endless cruise at your own pace with zero penalty.',
  },
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, { name: string; subtitle: string }> = {
  1: { name: 'Beginner', subtitle: 'Add, Sub, Basic × ÷' },
  2: { name: 'Intermediate', subtitle: '2-Digit, Tables, Mixed' },
  3: { name: 'Advanced', subtitle: 'Squares, %, Larger × ÷' },
  4: { name: 'Expert', subtitle: 'Cubes, Fractions, Multi-Op' },
};

export const SPEED_CONSTANTS = {
  INITIAL: 120,
  MIN: 40,
  MAX: 350,
  TURBO_MAX: 375,
  WRONG_PENALTY: -20,
};

export const DEFAULT_SETTINGS: GameSettings = {
  musicEnabled: true,
  sfxEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  graphicsQuality: 'high',
  controlSensitivity: 1.0,
  difficulty: 1,
  mode: 'solo',
};
