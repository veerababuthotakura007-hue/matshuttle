import { randomBytes, randomUUID } from 'node:crypto';
import { Server, Socket } from 'socket.io';
import { SERVER_CONFIG } from './config.js';
import { generateServerQuestion } from './mathGenerator.js';
import { RaceHistoryStore } from './store.js';
import {
  CompletedRaceRecord,
  DifficultyLevel,
  LaneIndex,
  PlayerPublicState,
  PlayerSlot,
  PublicMathQuestion,
  RaceFinishedPayload,
  RoomPublicSnapshot,
  RoomStatus,
  RoundPlayerOutcome,
  RoundResultPayload,
  ServerErrorPayload,
  ServerMathQuestion,
  SPEED_RULES,
} from './types.js';

interface RoundSubmission {
  lane: LaneIndex;
  submittedAt: number;
  responseTimeSec: number;
  correct: boolean;
}

interface InternalPlayer {
  playerId: string;
  reconnectToken: string;
  socketId: string | null;
  slot: PlayerSlot;
  displayName: string;
  connected: boolean;
  disconnectedAt: number | null;
  reconnectTimer: NodeJS.Timeout | null;
  ready: boolean;
  rematchRequested: boolean;

  lane: LaneIndex;
  speed: number;
  targetSpeed: number;
  maxSpeed: number;
  score: number;
  streak: number;
  bestStreak: number;
  turboUntil: number;
  correctAnswers: number;
  incorrectAnswers: number;
  timeouts: number;
  responseTimesSec: number[];
  distanceMeters: number;
  finishedAt: number | null;
  hasSubmittedCurrentRound: boolean;
}

interface InternalRoom {
  roomCode: string;
  status: RoomStatus;
  difficulty: DifficultyLevel;
  raceDistanceMeters: number;
  roundDurationMs: number;
  players: InternalPlayer[];
  recentPrompts: string[];
  roundCounter: number;
  currentQuestion: ServerMathQuestion | null;
  currentRoundStartedAt: number;
  currentRoundDeadlineAt: number;
  submissions: Map<string, RoundSubmission>;
  roundResolving: boolean;
  countdownEndsAt: number | null;
  raceStartedAt: number;
  lastTickAt: number;
  lastBroadcastAt: number;
  sequence: number;
  winnerPlayerId: string | null;
  finishReason: 'distance' | 'forfeit' | 'tie' | null;
  createdAt: number;
  lastActivityAt: number;

  countdownTimer: NodeJS.Timeout | null;
  roundTimer: NodeJS.Timeout | null;
  nextRoundTimer: NodeJS.Timeout | null;
  tickInterval: NodeJS.Timeout | null;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function sanitizeDisplayName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function isValidDifficulty(v: unknown): v is DifficultyLevel {
  return v === 1 || v === 2 || v === 3 || v === 4;
}

function isValidLane(v: unknown): v is LaneIndex {
  return v === 0 || v === 1 || v === 2;
}

export class RoomManager {
  private io: Server;
  private store: RaceHistoryStore;
  private rooms = new Map<string, InternalRoom>();
  private socketToSession = new Map<string, { roomCode: string; playerId: string }>();
  private cleanupInterval: NodeJS.Timeout;

  constructor(io: Server, store: RaceHistoryStore) {
    this.io = io;
    this.store = store;
    // Periodically clean up abandoned idle rooms
    this.cleanupInterval = setInterval(() => this.pruneIdleRooms(), 60_000);
  }

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public getActivePlayerCount(): number {
    let count = 0;
    for (const room of this.rooms.values()) {
      for (const p of room.players) {
        if (p.connected) count++;
      }
    }
    return count;
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return randomBytes(3).toString('hex').toUpperCase();
  }

  private emitError(socket: Socket, code: ServerErrorPayload['code'], message: string): void {
    const payload: ServerErrorPayload = { code, message };
    socket.emit('server_error', payload);
  }

  private toPublicPlayer(p: InternalPlayer, raceDistanceMeters: number): PlayerPublicState {
    const avg =
      p.responseTimesSec.length > 0
        ? Number((p.responseTimesSec.reduce((a, b) => a + b, 0) / p.responseTimesSec.length).toFixed(2))
        : 0;
    return {
      playerId: p.playerId,
      slot: p.slot,
      displayName: p.displayName,
      connected: p.connected,
      disconnectedAt: p.disconnectedAt,
      ready: p.ready,
      rematchRequested: p.rematchRequested,
      lane: p.lane,
      speed: Math.round(p.speed),
      targetSpeed: Math.round(p.targetSpeed),
      maxSpeed: Math.round(p.maxSpeed),
      score: Math.round(p.score),
      streak: p.streak,
      bestStreak: p.bestStreak,
      correctAnswers: p.correctAnswers,
      incorrectAnswers: p.incorrectAnswers,
      timeouts: p.timeouts,
      avgResponseTimeSec: avg,
      distanceMeters: Math.round(p.distanceMeters),
      progressPercent: Number(Math.min(100, (p.distanceMeters / raceDistanceMeters) * 100).toFixed(1)),
      hasSubmittedCurrentRound: p.hasSubmittedCurrentRound,
      finishedAt: p.finishedAt,
    };
  }

  private toPublicQuestion(room: InternalRoom): PublicMathQuestion | null {
    if (!room.currentQuestion) return null;
    const q = room.currentQuestion;
    return {
      roundId: q.roundId,
      questionId: q.questionId,
      prompt: q.prompt,
      options: q.options,
      category: q.category,
      difficulty: q.difficulty,
      startedAt: room.currentRoundStartedAt,
      deadlineAt: room.currentRoundDeadlineAt,
      serverTime: Date.now(),
    };
  }

  private buildSnapshot(room: InternalRoom): RoomPublicSnapshot {
    room.sequence++;
    return {
      roomCode: room.roomCode,
      status: room.status,
      difficulty: room.difficulty,
      raceDistanceMeters: room.raceDistanceMeters,
      roundDurationMs: room.roundDurationMs,
      players: room.players.map((p) => this.toPublicPlayer(p, room.raceDistanceMeters)),
      currentRound: this.toPublicQuestion(room),
      countdownEndsAt: room.countdownEndsAt,
      serverTime: Date.now(),
      sequence: room.sequence,
      winnerPlayerId: room.winnerPlayerId,
      finishReason: room.finishReason,
    };
  }

  private broadcastRoomUpdate(room: InternalRoom): void {
    this.io.to(room.roomCode).emit('room_updated', this.buildSnapshot(room));
  }

  private createPlayer(socketId: string, slot: PlayerSlot, displayName: string): InternalPlayer {
    return {
      playerId: randomUUID(),
      reconnectToken: randomBytes(24).toString('hex'),
      socketId,
      slot,
      displayName,
      connected: true,
      disconnectedAt: null,
      reconnectTimer: null,
      ready: false,
      rematchRequested: false,
      lane: slot === 1 ? 0 : 2,
      speed: SPEED_RULES.INITIAL,
      targetSpeed: SPEED_RULES.INITIAL,
      maxSpeed: SPEED_RULES.INITIAL,
      score: 0,
      streak: 0,
      bestStreak: 0,
      turboUntil: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      timeouts: 0,
      responseTimesSec: [],
      distanceMeters: 0,
      finishedAt: null,
      hasSubmittedCurrentRound: false,
    };
  }

  private resetPlayerForNewRace(p: InternalPlayer): void {
    p.ready = false;
    p.rematchRequested = false;
    p.lane = p.slot === 1 ? 0 : 2;
    p.speed = SPEED_RULES.INITIAL;
    p.targetSpeed = SPEED_RULES.INITIAL;
    p.maxSpeed = SPEED_RULES.INITIAL;
    p.score = 0;
    p.streak = 0;
    p.bestStreak = 0;
    p.turboUntil = 0;
    p.correctAnswers = 0;
    p.incorrectAnswers = 0;
    p.timeouts = 0;
    p.responseTimesSec = [];
    p.distanceMeters = 0;
    p.finishedAt = null;
    p.hasSubmittedCurrentRound = false;
  }

  private clearRoomTimers(room: InternalRoom): void {
    if (room.countdownTimer) {
      clearTimeout(room.countdownTimer);
      room.countdownTimer = null;
    }
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }
    if (room.nextRoundTimer) {
      clearTimeout(room.nextRoundTimer);
      room.nextRoundTimer = null;
    }
    if (room.tickInterval) {
      clearInterval(room.tickInterval);
      room.tickInterval = null;
    }
  }

  private getSession(socket: Socket): { room: InternalRoom; player: InternalPlayer } | null {
    const ref = this.socketToSession.get(socket.id);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomCode);
    if (!room) return null;
    const player = room.players.find((p) => p.playerId === ref.playerId);
    if (!player) return null;
    return { room, player };
  }

  public createRoom(
    socket: Socket,
    payload: { displayName?: unknown; difficulty?: unknown },
  ): void {
    // Clean up any previous room session on this socket
    this.leaveRoom(socket, false);

    const displayName = sanitizeDisplayName(payload?.displayName, 'Player 1');
    const difficulty: DifficultyLevel = isValidDifficulty(payload?.difficulty) ? payload.difficulty : 1;
    const roomCode = this.generateRoomCode();
    const creator = this.createPlayer(socket.id, 1, displayName);
    const now = Date.now();

    const room: InternalRoom = {
      roomCode,
      status: 'waiting',
      difficulty,
      raceDistanceMeters: SERVER_CONFIG.raceDistanceMeters,
      roundDurationMs: SERVER_CONFIG.roundDurationMs,
      players: [creator],
      recentPrompts: [],
      roundCounter: 0,
      currentQuestion: null,
      currentRoundStartedAt: 0,
      currentRoundDeadlineAt: 0,
      submissions: new Map(),
      roundResolving: false,
      countdownEndsAt: null,
      raceStartedAt: 0,
      lastTickAt: now,
      lastBroadcastAt: now,
      sequence: 0,
      winnerPlayerId: null,
      finishReason: null,
      createdAt: now,
      lastActivityAt: now,
      countdownTimer: null,
      roundTimer: null,
      nextRoundTimer: null,
      tickInterval: null,
    };

    this.rooms.set(roomCode, room);
    this.socketToSession.set(socket.id, { roomCode, playerId: creator.playerId });
    void socket.join(roomCode);

    const snapshot = this.buildSnapshot(room);
    socket.emit('room_created', {
      roomCode,
      playerId: creator.playerId,
      slot: creator.slot,
      reconnectToken: creator.reconnectToken,
      room: snapshot,
    });
  }

  public joinRoom(
    socket: Socket,
    payload: { roomCode?: unknown; displayName?: unknown },
  ): void {
    const roomCode = normalizeRoomCode(payload?.roomCode);
    if (!/^[A-Z0-9]{6}$/.test(roomCode)) {
      this.emitError(socket, 'INVALID_CODE', 'Please enter a valid 6-character room code.');
      return;
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      this.emitError(socket, 'ROOM_NOT_FOUND', `Room "${roomCode}" was not found. Check the code and try again.`);
      return;
    }

    if (room.status === 'racing' || room.status === 'countdown') {
      this.emitError(socket, 'RACE_STARTED', 'This race has already started.');
      return;
    }

    if (room.players.length >= 2) {
      this.emitError(socket, 'ROOM_FULL', 'This room is already full (2/2 players).');
      return;
    }

    this.leaveRoom(socket, false);

    const takenSlot = room.players[0]?.slot;
    const newSlot: PlayerSlot = takenSlot === 2 ? 1 : 2;
    const displayName = sanitizeDisplayName(payload?.displayName, `Player ${newSlot}`);
    const player = this.createPlayer(socket.id, newSlot, displayName);

    room.players.push(player);
    room.players.sort((a, b) => a.slot - b.slot);
    room.status = 'ready_check';
    room.lastActivityAt = Date.now();

    this.socketToSession.set(socket.id, { roomCode, playerId: player.playerId });
    void socket.join(roomCode);

    const snapshot = this.buildSnapshot(room);
    socket.emit('room_joined', {
      roomCode,
      playerId: player.playerId,
      slot: player.slot,
      reconnectToken: player.reconnectToken,
      room: snapshot,
    });

    socket.to(roomCode).emit('player_joined', {
      roomCode,
      player: this.toPublicPlayer(player, room.raceDistanceMeters),
      room: snapshot,
    });
  }

  public reconnectPlayer(
    socket: Socket,
    payload: { roomCode?: unknown; playerId?: unknown; reconnectToken?: unknown },
  ): void {
    const roomCode = normalizeRoomCode(payload?.roomCode);
    const playerId = typeof payload?.playerId === 'string' ? payload.playerId : '';
    const token = typeof payload?.reconnectToken === 'string' ? payload.reconnectToken : '';

    if (!roomCode || !playerId || !token) {
      this.emitError(socket, 'RECONNECT_FAILED', 'Missing reconnection credentials.');
      return;
    }

    const room = this.rooms.get(roomCode);
    if (!room) {
      this.emitError(socket, 'ROOM_NOT_FOUND', 'Room no longer exists.');
      return;
    }

    const player = room.players.find((p) => p.playerId === playerId && p.reconnectToken === token);
    if (!player) {
      this.emitError(socket, 'RECONNECT_FAILED', 'Invalid reconnection session.');
      return;
    }

    if (player.reconnectTimer) {
      clearTimeout(player.reconnectTimer);
      player.reconnectTimer = null;
    }

    if (player.socketId && player.socketId !== socket.id) {
      this.socketToSession.delete(player.socketId);
    }

    player.socketId = socket.id;
    player.connected = true;
    player.disconnectedAt = null;
    room.lastActivityAt = Date.now();

    this.socketToSession.set(socket.id, { roomCode, playerId: player.playerId });
    void socket.join(roomCode);

    const snapshot = this.buildSnapshot(room);
    socket.emit('room_joined', {
      roomCode,
      playerId: player.playerId,
      slot: player.slot,
      reconnectToken: player.reconnectToken,
      room: snapshot,
      reconnected: true,
    });

    socket.to(roomCode).emit('player_reconnected', {
      roomCode,
      playerId: player.playerId,
      slot: player.slot,
      room: snapshot,
    });
  }

  public requestRoomState(socket: Socket): void {
    const session = this.getSession(socket);
    if (!session) {
      this.emitError(socket, 'UNAUTHORIZED', 'Not currently in a room.');
      return;
    }
    socket.emit('room_updated', this.buildSnapshot(session.room));
  }

  public setReady(socket: Socket, ready: boolean): void {
    const session = this.getSession(socket);
    if (!session) {
      this.emitError(socket, 'UNAUTHORIZED', 'You are not in an active room.');
      return;
    }
    const { room, player } = session;
    if (room.status !== 'ready_check' && room.status !== 'waiting') {
      return;
    }
    player.ready = ready;
    room.lastActivityAt = Date.now();

    const snapshot = this.buildSnapshot(room);
    this.io.to(room.roomCode).emit('player_ready_updated', {
      roomCode: room.roomCode,
      playerId: player.playerId,
      slot: player.slot,
      ready,
      room: snapshot,
    });

    if (
      room.players.length === 2 &&
      room.players.every((p) => p.connected && p.ready) &&
      room.status === 'ready_check'
    ) {
      this.startCountdown(room);
    }
  }

  private startCountdown(room: InternalRoom): void {
    this.clearRoomTimers(room);
    room.status = 'countdown';
    room.winnerPlayerId = null;
    room.finishReason = null;
    room.recentPrompts = [];
    room.roundCounter = 0;
    room.currentQuestion = null;
    room.submissions.clear();
    room.players.forEach((p) => {
      const keepReady = p.ready;
      this.resetPlayerForNewRace(p);
      p.ready = keepReady;
    });

    const durationMs = SERVER_CONFIG.countdownSeconds * 1000;
    const now = Date.now();
    room.countdownEndsAt = now + durationMs;

    this.io.to(room.roomCode).emit('race_countdown', {
      roomCode: room.roomCode,
      seconds: SERVER_CONFIG.countdownSeconds,
      startsAt: room.countdownEndsAt,
      serverTime: now,
      room: this.buildSnapshot(room),
    });

    room.countdownTimer = setTimeout(() => {
      room.countdownTimer = null;
      if (room.players.length < 2 || room.players.some((p) => !p.connected)) {
        room.status = room.players.length === 2 ? 'ready_check' : 'waiting';
        room.countdownEndsAt = null;
        room.players.forEach((p) => (p.ready = false));
        this.broadcastRoomUpdate(room);
        return;
      }
      this.beginRace(room);
    }, durationMs);
  }

  private beginRace(room: InternalRoom): void {
    const now = Date.now();
    room.status = 'racing';
    room.countdownEndsAt = null;
    room.raceStartedAt = now;
    room.lastTickAt = now;
    room.lastBroadcastAt = now;
    room.lastActivityAt = now;
    room.players.forEach((p) => {
      p.speed = SPEED_RULES.INITIAL;
      p.targetSpeed = SPEED_RULES.INITIAL;
      p.maxSpeed = SPEED_RULES.INITIAL;
      p.distanceMeters = 0;
      p.score = 0;
      p.streak = 0;
      p.bestStreak = 0;
      p.hasSubmittedCurrentRound = false;
    });

    this.io.to(room.roomCode).emit('race_started', {
      roomCode: room.roomCode,
      startedAt: now,
      serverTime: now,
      room: this.buildSnapshot(room),
    });

    // Authoritative 20 Hz simulation tick
    room.tickInterval = setInterval(() => this.tickRoom(room), SERVER_CONFIG.tickIntervalMs);

    // Push first shared question immediately
    this.startNextRound(room);
  }

  private startNextRound(room: InternalRoom): void {
    if (room.status !== 'racing') return;
    if (room.roundTimer) {
      clearTimeout(room.roundTimer);
      room.roundTimer = null;
    }

    room.roundCounter++;
    room.roundResolving = false;
    room.submissions.clear();
    room.players.forEach((p) => (p.hasSubmittedCurrentRound = false));

    const question = generateServerQuestion(room.roundCounter, room.difficulty, room.recentPrompts);
    const now = Date.now();
    room.currentQuestion = question;
    room.currentRoundStartedAt = now;
    room.currentRoundDeadlineAt = now + room.roundDurationMs;
    room.lastActivityAt = now;

    // Emit ONLY sanitized public question (never reveals correctAnswer/correctLane)
    this.io.to(room.roomCode).emit('new_question', {
      roomCode: room.roomCode,
      question: this.toPublicQuestion(room),
      serverTime: now,
    });

    room.roundTimer = setTimeout(() => {
      room.roundTimer = null;
      this.resolveCurrentRound(room);
    }, room.roundDurationMs);
  }

  public handlePlayerInput(socket: Socket, payload: { lane?: unknown }): void {
    const session = this.getSession(socket);
    if (!session) return;
    const { room, player } = session;
    if (room.status !== 'racing' && room.status !== 'countdown') return;
    if (!isValidLane(payload?.lane)) return;

    if (player.lane !== payload.lane) {
      player.lane = payload.lane;
      room.lastActivityAt = Date.now();
      this.io.to(room.roomCode).emit('player_state_updated', {
        roomCode: room.roomCode,
        playerId: player.playerId,
        slot: player.slot,
        lane: player.lane,
        speed: Math.round(player.speed),
        score: Math.round(player.score),
        distanceMeters: Math.round(player.distanceMeters),
        progressPercent: Number(
          Math.min(100, (player.distanceMeters / room.raceDistanceMeters) * 100).toFixed(1),
        ),
        serverTime: Date.now(),
      });
    }
  }

  public handleSubmitAnswer(
    socket: Socket,
    payload: { roomCode?: unknown; roundId?: unknown; questionId?: unknown; lane?: unknown },
  ): void {
    const session = this.getSession(socket);
    if (!session) {
      this.emitError(socket, 'UNAUTHORIZED', 'Not currently in a room.');
      return;
    }

    const { room, player } = session;
    if (room.status !== 'racing' || !room.currentQuestion || room.roundResolving) {
      this.emitError(socket, 'ROUND_EXPIRED', 'This round is no longer accepting answers.');
      return;
    }

    if (payload?.roomCode && normalizeRoomCode(payload.roomCode) !== room.roomCode) {
      this.emitError(socket, 'UNAUTHORIZED', 'Room mismatch rejected.');
      return;
    }

    if (
      payload?.roundId !== room.currentQuestion.roundId ||
      payload?.questionId !== room.currentQuestion.questionId
    ) {
      this.emitError(socket, 'ROUND_EXPIRED', 'Submitted answer does not match the active round.');
      return;
    }

    if (!isValidLane(payload?.lane)) {
      this.emitError(socket, 'INVALID_PAYLOAD', 'Invalid lane selection.');
      return;
    }

    if (room.submissions.has(player.playerId)) {
      this.emitError(socket, 'ALREADY_SUBMITTED', 'Answer already submitted for this round.');
      return;
    }

    const now = Date.now();
    if (now > room.currentRoundDeadlineAt + 250) {
      this.emitError(socket, 'ROUND_EXPIRED', 'Round deadline has passed.');
      return;
    }

    // Update ship lane to the submitted answer lane
    player.lane = payload.lane;
    player.hasSubmittedCurrentRound = true;
    const responseTimeSec = Math.max(0.1, (now - room.currentRoundStartedAt) / 1000);
    const correct = payload.lane === room.currentQuestion.correctLane;

    room.submissions.set(player.playerId, {
      lane: payload.lane,
      submittedAt: now,
      responseTimeSec,
      correct,
    });
    room.lastActivityAt = now;

    // Acknowledge submission privately without leaking the answer or opponent choice!
    socket.emit('answer_received', {
      roomCode: room.roomCode,
      roundId: room.currentQuestion.roundId,
      questionId: room.currentQuestion.questionId,
      playerId: player.playerId,
      lane: payload.lane,
      waitingForOpponent: room.submissions.size < room.players.length,
      serverTime: now,
    });

    // Tell opponent only that this player has locked in (not which lane or whether right!)
    socket.to(room.roomCode).emit('room_updated', this.buildSnapshot(room));

    // If all players have submitted, resolve immediately!
    if (room.submissions.size >= room.players.length) {
      if (room.roundTimer) {
        clearTimeout(room.roundTimer);
        room.roundTimer = null;
      }
      this.resolveCurrentRound(room);
    }
  }

  private resolveCurrentRound(room: InternalRoom): void {
    if (room.status !== 'racing' || !room.currentQuestion || room.roundResolving) return;
    room.roundResolving = true;
    const q = room.currentQuestion;
    const now = Date.now();
    const outcomes: RoundPlayerOutcome[] = [];

    for (const p of room.players) {
      const sub = room.submissions.get(p.playerId);
      let speedDelta = 0;
      let scoreDelta = 0;
      let turboTriggered = false;
      let correct = false;
      let timedOut = false;
      let responseTimeSec: number | null = null;
      let submittedLane: LaneIndex | null = null;

      if (!sub) {
        timedOut = true;
        p.timeouts++;
        p.streak = 0;
        p.turboUntil = 0;
        speedDelta = SPEED_RULES.TIMEOUT_PENALTY;
        scoreDelta = SPEED_RULES.TIMEOUT_SCORE_PENALTY;
        p.targetSpeed = Math.max(SPEED_RULES.MIN, p.targetSpeed + speedDelta);
        p.score = Math.max(0, p.score + scoreDelta);
      } else {
        submittedLane = sub.lane;
        responseTimeSec = Number(sub.responseTimeSec.toFixed(2));
        p.responseTimesSec.push(sub.responseTimeSec);
        correct = sub.correct;

        if (correct) {
          p.correctAnswers++;
          p.streak++;
          if (p.streak > p.bestStreak) p.bestStreak = p.streak;

          // Authoritative speed reward tiers matching single-player spec
          let timePts = 120;
          if (responseTimeSec <= 2) {
            speedDelta = 35;
            timePts = 360;
          } else if (responseTimeSec <= 4) {
            speedDelta = 25;
            timePts = 260;
          } else if (responseTimeSec <= 6) {
            speedDelta = 15;
            timePts = 180;
          } else if (responseTimeSec <= 8) {
            speedDelta = 10;
            timePts = 140;
          } else {
            speedDelta = 8;
            timePts = 110;
          }

          const diffMult = 1 + (room.difficulty - 1) * 0.35;
          scoreDelta = Math.round((timePts + p.streak * 30) * diffMult);

          if (p.streak === 10 || (p.streak > 10 && p.streak % 10 === 0)) {
            speedDelta += 30;
            scoreDelta += 600;
            p.turboUntil = now + 5500;
            turboTriggered = true;
          } else if (p.streak === 5) {
            speedDelta += 18;
            scoreDelta += 300;
            p.turboUntil = Math.max(p.turboUntil, now + 2200);
          } else if (p.streak === 3) {
            speedDelta += 10;
            scoreDelta += 150;
          }

          const cap = p.turboUntil > now ? SPEED_RULES.TURBO_MAX : SPEED_RULES.MAX;
          p.targetSpeed = Math.min(cap, p.targetSpeed + speedDelta);
          p.score += scoreDelta;
        } else {
          p.incorrectAnswers++;
          p.streak = 0;
          p.turboUntil = 0;
          speedDelta = SPEED_RULES.WRONG_PENALTY;
          scoreDelta = SPEED_RULES.WRONG_SCORE_PENALTY;
          p.targetSpeed = Math.max(SPEED_RULES.MIN, p.targetSpeed + speedDelta);
          p.score = Math.max(0, p.score + scoreDelta);
        }
      }

      outcomes.push({
        playerId: p.playerId,
        slot: p.slot,
        submittedLane,
        correct,
        timedOut,
        responseTimeSec,
        speedDelta,
        scoreDelta,
        newSpeed: Math.round(p.targetSpeed),
        newScore: Math.round(p.score),
        newStreak: p.streak,
        turboTriggered,
      });
    }

    const resultPayload: RoundResultPayload = {
      roomCode: room.roomCode,
      roundId: q.roundId,
      questionId: q.questionId,
      correctLane: q.correctLane,
      correctAnswer: q.correctAnswer,
      outcomes,
      serverTime: now,
    };

    this.io.to(room.roomCode).emit('round_result', resultPayload);

    // Queue next shared question if race still active
    room.nextRoundTimer = setTimeout(() => {
      room.nextRoundTimer = null;
      if (room.status === 'racing') {
        this.startNextRound(room);
      }
    }, SERVER_CONFIG.roundRevealDelayMs);
  }

  private tickRoom(room: InternalRoom): void {
    if (room.status !== 'racing') return;
    const now = Date.now();
    const dt = Math.min(0.25, Math.max(0.001, (now - room.lastTickAt) / 1000));
    room.lastTickAt = now;

    const newlyFinished: InternalPlayer[] = [];

    for (const p of room.players) {
      if (p.turboUntil > 0 && now >= p.turboUntil) {
        p.turboUntil = 0;
        if (p.targetSpeed > SPEED_RULES.MAX) {
          p.targetSpeed = SPEED_RULES.MAX;
        }
      }

      const accelRate = p.targetSpeed > p.speed ? 4.0 : 3.0;
      p.speed = p.speed + (p.targetSpeed - p.speed) * (1 - Math.exp(-accelRate * dt));
      if (p.speed > p.maxSpeed) p.maxSpeed = p.speed;

      // Advance authoritative race distance proportional to km/h
      p.distanceMeters += (p.speed / 3.6) * dt;
      // Gentle speed-proportional score trickle
      const speedNorm = Math.max(0, Math.min(1, (p.speed - SPEED_RULES.MIN) / 310));
      p.score += speedNorm * dt * 10;

      if (p.finishedAt === null && p.distanceMeters >= room.raceDistanceMeters) {
        p.distanceMeters = room.raceDistanceMeters;
        p.finishedAt = now;
        newlyFinished.push(p);
      }
    }

    if (newlyFinished.length > 0) {
      // Deterministic tie-breaking: earliest authoritative finishedAt, then highest score
      newlyFinished.sort((a, b) => {
        if ((a.finishedAt ?? 0) !== (b.finishedAt ?? 0)) {
          return (a.finishedAt ?? 0) - (b.finishedAt ?? 0);
        }
        return b.score - a.score;
      });
      const winner = newlyFinished[0];
      const isExactTie =
        newlyFinished.length === 2 &&
        newlyFinished[0].finishedAt === newlyFinished[1].finishedAt &&
        Math.round(newlyFinished[0].score) === Math.round(newlyFinished[1].score);
      this.finishRace(room, isExactTie ? null : winner.playerId, isExactTie ? 'tie' : 'distance');
      return;
    }

    if (now - room.lastBroadcastAt >= SERVER_CONFIG.broadcastIntervalMs) {
      room.lastBroadcastAt = now;
      this.io.to(room.roomCode).emit('race_progress_updated', this.buildSnapshot(room));
    }
  }

  private finishRace(
    room: InternalRoom,
    winnerPlayerId: string | null,
    reason: 'distance' | 'forfeit' | 'tie',
  ): void {
    if (room.status === 'finished') return;
    this.clearRoomTimers(room);
    room.status = 'finished';
    room.winnerPlayerId = winnerPlayerId;
    room.finishReason = reason;
    room.lastActivityAt = Date.now();
    room.players.forEach((p) => {
      p.rematchRequested = false;
      p.ready = false;
    });

    const winner = room.players.find((p) => p.playerId === winnerPlayerId) ?? null;
    const durationSeconds = room.raceStartedAt
      ? Number(((Date.now() - room.raceStartedAt) / 1000).toFixed(1))
      : 0;

    const payload: RaceFinishedPayload = {
      roomCode: room.roomCode,
      winnerPlayerId,
      winnerSlot: winner?.slot ?? null,
      reason,
      durationSeconds,
      players: room.players.map((p) => this.toPublicPlayer(p, room.raceDistanceMeters)),
      serverTime: Date.now(),
    };

    this.io.to(room.roomCode).emit('race_finished', payload);

    // Persist completed race record asynchronously
    const record: CompletedRaceRecord = {
      raceId: randomUUID(),
      roomCode: room.roomCode,
      finishedAt: new Date().toISOString(),
      durationSeconds,
      difficulty: room.difficulty,
      winnerPlayerId,
      reason,
      players: room.players.map((p) => {
        const total = p.correctAnswers + p.incorrectAnswers + p.timeouts;
        const avg =
          p.responseTimesSec.length > 0
            ? Number((p.responseTimesSec.reduce((a, b) => a + b, 0) / p.responseTimesSec.length).toFixed(2))
            : 0;
        return {
          playerId: p.playerId,
          displayName: p.displayName,
          slot: p.slot,
          score: Math.round(p.score),
          maxSpeed: Math.round(p.maxSpeed),
          correctAnswers: p.correctAnswers,
          incorrectAnswers: p.incorrectAnswers,
          timeouts: p.timeouts,
          accuracyPercent: total > 0 ? Math.round((p.correctAnswers / total) * 100) : 0,
          avgResponseTimeSec: avg,
          bestStreak: p.bestStreak,
          distanceMeters: Math.round(p.distanceMeters),
        };
      }),
    };
    void this.store.recordRace(record);
  }

  public requestRematch(socket: Socket): void {
    const session = this.getSession(socket);
    if (!session) return;
    const { room, player } = session;
    if (room.status !== 'finished') return;

    player.rematchRequested = true;
    room.lastActivityAt = Date.now();

    const snapshot = this.buildSnapshot(room);
    this.io.to(room.roomCode).emit('rematch_requested', {
      roomCode: room.roomCode,
      playerId: player.playerId,
      slot: player.slot,
      displayName: player.displayName,
      room: snapshot,
    });

    if (room.players.length === 2 && room.players.every((p) => p.connected && p.rematchRequested)) {
      this.io.to(room.roomCode).emit('rematch_started', {
        roomCode: room.roomCode,
        serverTime: Date.now(),
      });
      this.startCountdown(room);
    }
  }

  public leaveRoom(socket: Socket, notify = true): void {
    const session = this.getSession(socket);
    if (!session) return;
    const { room, player } = session;

    this.socketToSession.delete(socket.id);
    void socket.leave(room.roomCode);

    if (player.reconnectTimer) {
      clearTimeout(player.reconnectTimer);
      player.reconnectTimer = null;
    }

    // If racing when intentionally leaving, opponent wins by forfeit
    if (room.status === 'racing') {
      player.connected = false;
      const other = room.players.find((p) => p.playerId !== player.playerId);
      if (other && other.connected) {
        this.finishRace(room, other.playerId, 'forfeit');
      } else {
        this.clearRoomTimers(room);
        this.rooms.delete(room.roomCode);
      }
      return;
    }

    room.players = room.players.filter((p) => p.playerId !== player.playerId);
    this.clearRoomTimers(room);

    if (room.players.length === 0) {
      this.rooms.delete(room.roomCode);
      return;
    }

    // Return remaining player cleanly to waiting state
    room.status = 'waiting';
    room.countdownEndsAt = null;
    room.players.forEach((p) => {
      p.ready = false;
      p.rematchRequested = false;
    });

    if (notify) {
      this.io.to(room.roomCode).emit('player_left', {
        roomCode: room.roomCode,
        playerId: player.playerId,
        slot: player.slot,
        displayName: player.displayName,
        room: this.buildSnapshot(room),
      });
    }
  }

  public handleDisconnect(socket: Socket): void {
    const session = this.getSession(socket);
    if (!session) return;
    const { room, player } = session;

    this.socketToSession.delete(socket.id);
    player.socketId = null;
    player.connected = false;
    player.disconnectedAt = Date.now();
    room.lastActivityAt = Date.now();

    // If waiting/countdown, drop readiness while keeping reconnect slot open
    if (room.status === 'countdown') {
      this.clearRoomTimers(room);
      room.status = 'ready_check';
      room.countdownEndsAt = null;
      room.players.forEach((p) => (p.ready = false));
    }

    const snapshot = this.buildSnapshot(room);
    this.io.to(room.roomCode).emit('player_disconnected', {
      roomCode: room.roomCode,
      playerId: player.playerId,
      slot: player.slot,
      displayName: player.displayName,
      graceMs: SERVER_CONFIG.reconnectGraceMs,
      room: snapshot,
    });

    // Keep player session alive for RECONNECT_GRACE_MS
    if (player.reconnectTimer) clearTimeout(player.reconnectTimer);
    player.reconnectTimer = setTimeout(() => {
      player.reconnectTimer = null;
      if (player.connected) return;

      const activeRoom = this.rooms.get(room.roomCode);
      if (!activeRoom) return;

      if (activeRoom.status === 'racing') {
        const opponent = activeRoom.players.find((p) => p.playerId !== player.playerId);
        if (opponent && opponent.connected) {
          this.finishRace(activeRoom, opponent.playerId, 'forfeit');
        } else {
          this.clearRoomTimers(activeRoom);
          this.rooms.delete(activeRoom.roomCode);
        }
        return;
      }

      activeRoom.players = activeRoom.players.filter((p) => p.playerId !== player.playerId);
      if (activeRoom.players.length === 0) {
        this.clearRoomTimers(activeRoom);
        this.rooms.delete(activeRoom.roomCode);
        return;
      }
      activeRoom.status = 'waiting';
      activeRoom.players.forEach((p) => {
        p.ready = false;
        p.rematchRequested = false;
      });
      this.io.to(activeRoom.roomCode).emit('player_left', {
        roomCode: activeRoom.roomCode,
        playerId: player.playerId,
        slot: player.slot,
        displayName: player.displayName,
        room: this.buildSnapshot(activeRoom),
      });
    }, SERVER_CONFIG.reconnectGraceMs);
  }

  private pruneIdleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const allDisconnected = room.players.every((p) => !p.connected);
      if (allDisconnected && now - room.lastActivityAt > SERVER_CONFIG.roomIdleTtlMs) {
        this.clearRoomTimers(room);
        this.rooms.delete(code);
      }
    }
  }

  public dispose(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
      for (const p of room.players) {
        if (p.reconnectTimer) clearTimeout(p.reconnectTimer);
      }
    }
    this.rooms.clear();
  }
}
