import { io, Socket } from 'socket.io-client';
import { DifficultyLevel, LaneIndex } from '../types/game';

/**
 * Real-time Socket.IO multiplayer types & client wrapper.
 * Mirrors the authoritative Node.js server contract in /server/src/types.ts.
 * Zero simulated opponents — every update originates from the live server.
 */

export type PlayerSlot = 1 | 2;
export type RoomStatus = 'waiting' | 'ready_check' | 'countdown' | 'racing' | 'finished';

export type MultiplayerConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'error';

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

export interface MultiplayerPlayerState {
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

export interface RoomSnapshot {
  roomCode: string;
  status: RoomStatus;
  difficulty: DifficultyLevel;
  raceDistanceMeters: number;
  roundDurationMs: number;
  players: MultiplayerPlayerState[];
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
  players: MultiplayerPlayerState[];
  serverTime: number;
}

export interface ServerErrorPayload {
  code: string;
  message: string;
}

export interface SavedSession {
  roomCode: string;
  playerId: string;
  slot: PlayerSlot;
  reconnectToken: string;
  displayName: string;
}

const SESSION_KEY = 'mathspace_mp_session_v1';
const DISPLAY_NAME_KEY = 'mathspace_mp_display_name_v1';

function isLocalHost(host: string): boolean {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

export function resolveServerUrl(): string {
  const configured = import.meta.env.VITE_MULTIPLAYER_SERVER_URL as string | undefined;
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }
  // Convenient LAN support: only auto-target port 3001 on localhost / private Wi-Fi IPs.
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || 'localhost';
    if (isLocalHost(host)) {
      const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
      return `${protocol}//${host}:3001`;
    }
    return '';
  }
  return 'http://localhost:3001';
}

export function loadSavedDisplayName(): string {
  try {
    return window.localStorage.getItem(DISPLAY_NAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveDisplayName(name: string): void {
  try {
    window.localStorage.setItem(DISPLAY_NAME_KEY, name.trim().slice(0, 18));
  } catch {
    // Ignore storage error
  }
}

export function saveSession(session: SavedSession): void {
  try {
    // Use sessionStorage so two tabs on the same browser get independent identities!
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore
  }
}

export function loadSession(): SavedSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (!parsed.roomCode || !parsed.playerId || !parsed.reconnectToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}

export interface MultiplayerEventHandlers {
  onConnectionChange: (status: MultiplayerConnectionStatus, errorMessage?: string) => void;
  onRoomJoined: (data: {
    roomCode: string;
    playerId: string;
    slot: PlayerSlot;
    reconnectToken: string;
    room: RoomSnapshot;
    reconnected?: boolean;
  }) => void;
  onRoomUpdated: (room: RoomSnapshot) => void;
  onPlayerJoined: (data: { room: RoomSnapshot; player: MultiplayerPlayerState }) => void;
  onPlayerLeft: (data: { room: RoomSnapshot; displayName: string }) => void;
  onPlayerDisconnected: (data: {
    room: RoomSnapshot;
    playerId: string;
    displayName: string;
    graceMs: number;
  }) => void;
  onPlayerReconnected: (data: { room: RoomSnapshot; playerId: string }) => void;
  onCountdown: (data: { seconds: number; startsAt: number; serverTime: number; room: RoomSnapshot }) => void;
  onRaceStarted: (data: { startedAt: number; serverTime: number; room: RoomSnapshot }) => void;
  onNewQuestion: (data: { question: PublicMathQuestion; serverTime: number }) => void;
  onAnswerReceived: (data: {
    roundId: number;
    questionId: string;
    lane: LaneIndex;
    waitingForOpponent: boolean;
  }) => void;
  onRoundResult: (payload: RoundResultPayload) => void;
  onPlayerStateUpdated: (data: {
    playerId: string;
    slot: PlayerSlot;
    lane: LaneIndex;
    speed: number;
    score: number;
    distanceMeters: number;
    progressPercent: number;
  }) => void;
  onRaceProgressUpdated: (room: RoomSnapshot) => void;
  onRaceFinished: (payload: RaceFinishedPayload) => void;
  onRematchRequested: (data: {
    playerId: string;
    slot: PlayerSlot;
    displayName: string;
    room: RoomSnapshot;
  }) => void;
  onRematchStarted: () => void;
  onServerError: (err: ServerErrorPayload) => void;
}

export class MultiplayerClient {
  private socket: Socket | null = null;
  private handlers: MultiplayerEventHandlers;
  private serverUrl: string;
  private activeSession: SavedSession | null = null;

  constructor(handlers: MultiplayerEventHandlers, serverUrl?: string) {
    this.handlers = handlers;
    this.serverUrl = serverUrl ?? resolveServerUrl();
  }

  public getServerUrl(): string {
    return this.serverUrl;
  }

  public isConnected(): boolean {
    return Boolean(this.socket?.connected);
  }

  public connect(): void {
    if (!this.serverUrl) {
      this.handlers.onConnectionChange(
        'error',
        'Multiplayer server URL is not configured for this deployment. Set VITE_MULTIPLAYER_SERVER_URL in Vercel to your deployed Socket.IO backend (e.g. Render).',
      );
      return;
    }

    if (this.socket) {
      if (!this.socket.connected) {
        this.handlers.onConnectionChange('connecting');
        this.socket.connect();
      }
      return;
    }

    this.handlers.onConnectionChange('connecting');
    const socket = io(this.serverUrl, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 12,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 4000,
      timeout: 8000,
    });

    socket.on('connect', () => {
      this.handlers.onConnectionChange('connected');
      // If we had an active session (e.g., transient network drop), auto-reconnect with token!
      const saved = this.activeSession ?? loadSession();
      if (saved) {
        socket.emit('reconnect_player', {
          roomCode: saved.roomCode,
          playerId: saved.playerId,
          reconnectToken: saved.reconnectToken,
        });
      }
    });

    socket.on('disconnect', () => {
      this.handlers.onConnectionChange('reconnecting');
    });

    socket.on('connect_error', () => {
      this.handlers.onConnectionChange(
        'error',
        `Unable to reach multiplayer server at ${this.serverUrl}.`,
      );
    });

    const handleJoinedPayload = (data: {
      roomCode: string;
      playerId: string;
      slot: PlayerSlot;
      reconnectToken: string;
      room: RoomSnapshot;
      reconnected?: boolean;
    }) => {
      const me = data.room.players.find((p) => p.playerId === data.playerId);
      const session: SavedSession = {
        roomCode: data.roomCode,
        playerId: data.playerId,
        slot: data.slot,
        reconnectToken: data.reconnectToken,
        displayName: me?.displayName ?? `Player ${data.slot}`,
      };
      this.activeSession = session;
      saveSession(session);
      this.handlers.onRoomJoined(data);
    };

    socket.on('room_created', handleJoinedPayload);
    socket.on('room_joined', handleJoinedPayload);
    socket.on('room_updated', (room: RoomSnapshot) => this.handlers.onRoomUpdated(room));
    socket.on('player_joined', (data) => this.handlers.onPlayerJoined(data));
    socket.on('player_left', (data) => this.handlers.onPlayerLeft(data));
    socket.on('player_ready_updated', (data) => this.handlers.onRoomUpdated(data.room));
    socket.on('player_disconnected', (data) => this.handlers.onPlayerDisconnected(data));
    socket.on('player_reconnected', (data) => this.handlers.onPlayerReconnected(data));
    socket.on('race_countdown', (data) => this.handlers.onCountdown(data));
    socket.on('race_started', (data) => this.handlers.onRaceStarted(data));
    socket.on('new_question', (data) => this.handlers.onNewQuestion(data));
    socket.on('answer_received', (data) => this.handlers.onAnswerReceived(data));
    socket.on('round_result', (data) => this.handlers.onRoundResult(data));
    socket.on('player_state_updated', (data) => this.handlers.onPlayerStateUpdated(data));
    socket.on('race_progress_updated', (room: RoomSnapshot) =>
      this.handlers.onRaceProgressUpdated(room),
    );
    socket.on('race_finished', (payload: RaceFinishedPayload) =>
      this.handlers.onRaceFinished(payload),
    );
    socket.on('rematch_requested', (data) => this.handlers.onRematchRequested(data));
    socket.on('rematch_started', () => this.handlers.onRematchStarted());
    socket.on('server_error', (err: ServerErrorPayload) => {
      if (err.code === 'RECONNECT_FAILED' || err.code === 'ROOM_NOT_FOUND') {
        this.activeSession = null;
        clearSession();
      }
      this.handlers.onServerError(err);
    });

    this.socket = socket;
  }

  public createRoom(displayName: string, difficulty: DifficultyLevel): void {
    saveDisplayName(displayName);
    this.activeSession = null;
    clearSession();
    this.connect();
    this.socket?.emit('create_room', { displayName, difficulty });
  }

  public joinRoom(roomCode: string, displayName: string): void {
    saveDisplayName(displayName);
    this.activeSession = null;
    clearSession();
    this.connect();
    this.socket?.emit('join_room', { roomCode: roomCode.trim().toUpperCase(), displayName });
  }

  public setReady(ready: boolean): void {
    this.socket?.emit(ready ? 'player_ready' : 'player_not_ready');
  }

  public sendLaneInput(lane: LaneIndex): void {
    this.socket?.emit('player_input', { lane });
  }

  public submitAnswer(roomCode: string, roundId: number, questionId: string, lane: LaneIndex): void {
    this.socket?.emit('submit_answer', { roomCode, roundId, questionId, lane });
  }

  public requestRematch(): void {
    this.socket?.emit('request_rematch');
  }

  public requestRoomState(): void {
    this.socket?.emit('request_room_state');
  }

  public leaveRoom(): void {
    this.activeSession = null;
    clearSession();
    this.socket?.emit('leave_room');
  }

  public dispose(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }
}
