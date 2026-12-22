export type DifficultyLevel = 1 | 2 | 3 | 4;
export type LaneIndex = 0 | 1 | 2;
export type PlayerSlot = 1 | 2;
export type RoomStatus = 'waiting' | 'ready_check' | 'countdown' | 'racing' | 'finished';

export interface ServerMathQuestion {
  roundId: number;
  questionId: string;
  prompt: string;
  options: [number, number, number];
  correctAnswer: number;
  correctLane: LaneIndex;
  category: string;
  difficulty: DifficultyLevel;
}

/** Public question sent to clients — intentionally omits correctAnswer and correctLane! */
export interface PublicMathQuestion {
  roundId: number;
  questionId: string;
  prompt: string;
  options: [number, number, number];
  category: string;
  difficulty: DifficultyLevel;
  startedAt: number;
  deadlineAt: number;
  serverTime: number;
}

export interface PlayerPublicState {
  playerId: string;
  slot: PlayerSlot;
  displayName: string;
  connected: boolean;
  disconnectedAt: number | null;
  ready: boolean;
  rematchRequested: boolean;
  lane: LaneIndex;
  speed: number;
  targetSpeed: number;
  maxSpeed: number;
  score: number;
  streak: number;
  bestStreak: number;
  correctAnswers: number;
  incorrectAnswers: number;
  timeouts: number;
  avgResponseTimeSec: number;
  distanceMeters: number;
  progressPercent: number;
  hasSubmittedCurrentRound: boolean;
  finishedAt: number | null;
}

export interface RoomPublicSnapshot {
  roomCode: string;
  status: RoomStatus;
  difficulty: DifficultyLevel;
  raceDistanceMeters: number;
  roundDurationMs: number;
  players: PlayerPublicState[];
  currentRound: PublicMathQuestion | null;
  countdownEndsAt: number | null;
  serverTime: number;
  sequence: number;
  winnerPlayerId: string | null;
  finishReason: 'distance' | 'forfeit' | 'tie' | null;
}

export interface RoundPlayerOutcome {
  playerId: string;
  slot: PlayerSlot;
  submittedLane: LaneIndex | null;
  correct: boolean;
  timedOut: boolean;
  responseTimeSec: number | null;
  speedDelta: number;
  scoreDelta: number;
  newSpeed: number;
  newScore: number;
  newStreak: number;
  turboTriggered: boolean;
}

export interface RoundResultPayload {
  roomCode: string;
  roundId: number;
  questionId: string;
  correctLane: LaneIndex;
  correctAnswer: number;
  outcomes: RoundPlayerOutcome[];
  serverTime: number;
}

export interface RaceFinishedPayload {
  roomCode: string;
  winnerPlayerId: string | null;
  winnerSlot: PlayerSlot | null;
  reason: 'distance' | 'forfeit' | 'tie';
  durationSeconds: number;
  players: PlayerPublicState[];
  serverTime: number;
}

export interface CompletedRaceRecord {
  raceId: string;
  roomCode: string;
  finishedAt: string;
  durationSeconds: number;
  difficulty: DifficultyLevel;
  winnerPlayerId: string | null;
  reason: 'distance' | 'forfeit' | 'tie';
  players: {
    playerId: string;
    displayName: string;
    slot: PlayerSlot;
    score: number;
    maxSpeed: number;
    correctAnswers: number;
    incorrectAnswers: number;
    timeouts: number;
    accuracyPercent: number;
    avgResponseTimeSec: number;
    bestStreak: number;
    distanceMeters: number;
  }[];
}

export interface ServerErrorPayload {
  code:
    | 'INVALID_CODE'
    | 'ROOM_NOT_FOUND'
    | 'ROOM_FULL'
    | 'RACE_STARTED'
    | 'UNAUTHORIZED'
    | 'INVALID_PAYLOAD'
    | 'RATE_LIMITED'
    | 'RECONNECT_FAILED'
    | 'ALREADY_SUBMITTED'
    | 'ROUND_EXPIRED';
  message: string;
}

export const SPEED_RULES = {
  INITIAL: 120,
  MIN: 40,
  MAX: 350,
  TURBO_MAX: 375,
  WRONG_PENALTY: -20,
  TIMEOUT_PENALTY: -20,
  WRONG_SCORE_PENALTY: -100,
  TIMEOUT_SCORE_PENALTY: -80,
};
