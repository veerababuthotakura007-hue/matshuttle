import * as THREE from 'three';
import {
  FeedbackBanner,
  GameMode,
  GameSettings,
  HudSnapshot,
  LaneIndex,
  MODE_CONFIG,
  RaceResults,
  SPEED_CONSTANTS,
  ScreenState,
} from '../../types/game';
import { generateQuestion, resetQuestionHistory } from '../mathGenerator';
import { PALETTE } from '../palette';
import { GameAudio } from '../audio';
import { MultiplayerPlayerState, PublicMathQuestion, RoundPlayerOutcome } from '../multiplayer';
import { ANSWER_BLOCK_TOP_Y, AnswerGateRig, createAnswerGate } from './answerGate';
import { createEnvironment, EnvironmentRig } from './environment';
import { createSpaceship, SpaceshipRig } from './spaceship';
import { createTrack, LANE_X_POSITIONS, TrackRig } from './track';

export interface ScreenBadgePos {
  visible: boolean;
  x: number;
  y: number;
}

export interface MultiplayerVisualFrame {
  localLabelPos: ScreenBadgePos;
  opponentLabelPos: ScreenBadgePos;
  questionScreenPos: HudSnapshot['questionScreenPos'];
}

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onRaceComplete: (results: RaceResults) => void;
  onMultiplayerFrame?: (frame: MultiplayerVisualFrame) => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class MathSpaceEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: GameAudio;
  private settings: GameSettings;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;

  private environment: EnvironmentRig;
  private track: TrackRig;
  private spaceship: SpaceshipRig;
  private opponentShip: SpaceshipRig;

  // Multiplayer visual interpolation state (100% driven by real server updates)
  private isMultiplayer = false;
  private mpLocalSlot: 1 | 2 = 1;
  private mpOppLane: LaneIndex = 2;
  private mpOppX = LANE_X_POSITIONS[2];
  private mpOppTargetX = LANE_X_POSITIONS[2];
  private mpOppZ = 3.2;
  private mpOppTargetZ = 3.2;
  private mpOppBank = 0;
  private mpOppSpeed = SPEED_CONSTANTS.INITIAL;
  private mpOppHitFlash = 0;
  private mpLocalDist = 0;
  private mpOppDist = 0;
  private mpActiveGateDurationMs = 10000;
  private mpActiveGateStartedAt = 0;
  private mpServerOffsetMs = 0;
  private mpOpponentConnected = true;
  private mpCurrentRoundResolved = false;

  private gates: AnswerGateRig[] = [];
  private burstParticles: BurstParticle[] = [];
  private burstGeo: THREE.OctahedronGeometry;
  private burstCorrectMat: THREE.MeshBasicMaterial;
  private burstWrongMat: THREE.MeshBasicMaterial;
  private burstGoldMat: THREE.MeshBasicMaterial;

  private screenState: ScreenState = 'menu';
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private simTime = 0;
  private hudEmitAccum = 0;

  // Ship motion state
  private activeLane: LaneIndex = 1;
  private shipX = 0;
  private shipTargetX = 0;
  private shipBank = 0;
  private hitFlash = 0;
  private cameraShake = 0;
  private fovTarget = 56;

  // Race state
  private mode: GameMode = 'solo';
  private speed: number = SPEED_CONSTANTS.INITIAL;
  private targetSpeed: number = SPEED_CONSTANTS.INITIAL;
  private maxSpeedReached: number = SPEED_CONSTANTS.INITIAL;
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private correctCount = 0;
  private incorrectCount = 0;
  private questionsAnswered = 0;
  private responseTimes: number[] = [];
  private questionSpawnTime = 0;
  private distanceMeters = 0;
  private elapsedSeconds = 0;
  private turboTimer = 0;
  private feedback: FeedbackBanner | null = null;
  private feedbackTimer = 0;
  private feedbackIdCounter = 1;
  private nextGateSpawnDelay = 0;
  private finishTimeoutId: number | null = null;

  // Helper reusable vectors
  private projVec = new THREE.Vector3();

  // Bound event listeners
  private handleResizeBound: () => void;

  constructor(container: HTMLElement, settings: GameSettings, audio: GameAudio, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = { ...settings };
    this.mode = settings.mode;
    this.audio = audio;
    this.callbacks = callbacks;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type =
      settings.graphicsQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.setPixelRatio(this.getPixelRatio(settings.graphicsQuality));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // Scene & warm atmospheric distance fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTE.skyMidLower);
    this.scene.fog = new THREE.FogExp2(PALETTE.fogColor, 0.0062);

    // Camera framed exactly like the reference screenshot (adaptive FOV for portrait mobile)
    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.getBaseFov(aspect), aspect, 0.2, 420);
    this.camera.position.set(0, 6.2, 13.6);
    this.camera.lookAt(0, 2.0, -32);

    // Lighting — low golden horizon sun behind blocks casting crisp crimson shadows forward & slightly right!
    const hemiLight = new THREE.HemisphereLight('#ffd59a', '#6b2810', 1.25);
    this.scene.add(hemiLight);

    const fillLight = new THREE.DirectionalLight('#ffbe78', 0.85);
    fillLight.position.set(-10, 18, 22);
    this.scene.add(fillLight);

    this.sunLight = new THREE.DirectionalLight('#ffcf75', 2.25);
    this.sunLight.position.set(-12, 22, -135);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(
      settings.graphicsQuality === 'high' ? 2048 : 1024,
      settings.graphicsQuality === 'high' ? 2048 : 1024,
    );
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 215;
    this.sunLight.shadow.camera.left = -30;
    this.sunLight.shadow.camera.right = 30;
    this.sunLight.shadow.camera.top = 34;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.target.position.set(0, 0, 2);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Scene elements
    this.environment = createEnvironment();
    this.environment.setQuality(settings.graphicsQuality);
    this.scene.add(this.environment.group);

    this.track = createTrack();
    this.scene.add(this.track.group);

    this.spaceship = createSpaceship('p1');
    this.spaceship.group.position.set(0, 1.35, 3.2);
    this.scene.add(this.spaceship.group);

    this.opponentShip = createSpaceship('p2');
    this.opponentShip.group.position.set(LANE_X_POSITIONS[2], 1.35, 3.2);
    this.opponentShip.group.visible = false;
    this.scene.add(this.opponentShip.group);

    // Burst particle shared resources
    this.burstGeo = new THREE.OctahedronGeometry(0.24, 0);
    this.burstCorrectMat = new THREE.MeshBasicMaterial({
      color: PALETTE.fxCorrect,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    this.burstWrongMat = new THREE.MeshBasicMaterial({
      color: PALETTE.fxWrong,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });
    this.burstGoldMat = new THREE.MeshBasicMaterial({
      color: PALETTE.fxCorrectGold,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
    });

    // Spawn a scenic showcase gate on the track so the menu live background looks iconic immediately!
    this.spawnGate(true);

    this.handleResizeBound = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResizeBound);

    this.lastTimestamp = performance.now();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  private getBaseFov(aspect: number): number {
    // Keep all 3 lanes & both neon rails clearly framed on narrow portrait mobile screens
    if (aspect >= 1.2) return 56;
    return THREE.MathUtils.clamp(56 + (1.2 - aspect) * 34, 56, 78);
  }

  private getPixelRatio(quality: GameSettings['graphicsQuality']): number {
    const raw = window.devicePixelRatio || 1;
    if (quality === 'low') return Math.min(raw, 1.0);
    if (quality === 'medium') return Math.min(raw, 1.5);
    return Math.min(raw, 2.0);
  }

  public updateSettings(settings: GameSettings): void {
    const qualityChanged = settings.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = { ...settings };
    if (qualityChanged) {
      this.renderer.setPixelRatio(this.getPixelRatio(settings.graphicsQuality));
      this.environment.setQuality(settings.graphicsQuality);
      this.renderer.shadowMap.type =
        settings.graphicsQuality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
      const mapSize = settings.graphicsQuality === 'high' ? 2048 : 1024;
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
  }

  public setScreenState(state: ScreenState): void {
    this.screenState = state;
    this.audio.setRaceActive(state === 'playing');
  }

  /** Activate shared 2-player online race view (driven strictly by real server state). */
  public enterMultiplayerView(localSlot: 1 | 2): void {
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    this.isMultiplayer = true;
    this.mpLocalSlot = localSlot;
    this.clearGates();
    this.clearBursts();

    // P1 gets orange-gold, P2 gets crimson-gold (both match the warm sunset aesthetic!)
    this.spaceship.setTheme(localSlot === 1 ? 'p1' : 'p2');
    this.opponentShip.setTheme(localSlot === 1 ? 'p2' : 'p1');
    this.opponentShip.group.visible = true;

    const myStartLane: LaneIndex = localSlot === 1 ? 0 : 2;
    const oppStartLane: LaneIndex = localSlot === 1 ? 2 : 0;
    this.activeLane = myStartLane;
    this.shipX = LANE_X_POSITIONS[myStartLane];
    this.shipTargetX = this.shipX;
    this.shipBank = 0;

    this.mpOppLane = oppStartLane;
    this.mpOppX = LANE_X_POSITIONS[oppStartLane];
    this.mpOppTargetX = this.mpOppX;
    this.mpOppZ = 3.2;
    this.mpOppTargetZ = 3.2;
    this.mpOppBank = 0;
    this.mpOppSpeed = SPEED_CONSTANTS.INITIAL;
    this.mpOppHitFlash = 0;
    this.mpLocalDist = 0;
    this.mpOppDist = 0;
    this.mpOpponentConnected = true;
    this.mpCurrentRoundResolved = false;

    this.speed = SPEED_CONSTANTS.INITIAL;
    this.targetSpeed = SPEED_CONSTANTS.INITIAL;
    this.turboTimer = 0;
    this.hitFlash = 0;
    this.cameraShake = 0;

    this.screenState = 'playing';
    this.audio.unlock();
    this.audio.setRaceActive(true);
  }

  public exitMultiplayerView(): void {
    this.isMultiplayer = false;
    this.opponentShip.group.visible = false;
    this.spaceship.setTheme('p1');
    this.clearGates();
    this.clearBursts();
    this.spawnGate(true);
    this.screenState = 'menu';
    this.audio.setRaceActive(false);
  }

  public setMultiplayerLocalLane(lane: LaneIndex): void {
    if (!this.isMultiplayer) return;
    if (lane !== this.activeLane) {
      this.activeLane = lane;
      this.shipTargetX = LANE_X_POSITIONS[lane];
      this.audio.playSteer();
    }
  }

  public syncMultiplayerState(
    local: MultiplayerPlayerState | undefined,
    opponent: MultiplayerPlayerState | undefined,
    serverTime?: number,
  ): void {
    if (!this.isMultiplayer) return;
    if (serverTime) {
      this.mpServerOffsetMs = serverTime - Date.now();
    }
    if (local) {
      this.targetSpeed = local.targetSpeed;
      this.speed = THREE.MathUtils.lerp(this.speed, local.speed, 0.35);
      this.mpLocalDist = local.distanceMeters;
      this.turboTimer = local.streak >= 5 && local.speed >= 260 ? Math.max(this.turboTimer, 0.6) : this.turboTimer;
    }
    if (opponent) {
      this.mpOpponentConnected = opponent.connected;
      this.mpOppLane = opponent.lane;
      this.mpOppTargetX = LANE_X_POSITIONS[opponent.lane];
      this.mpOppSpeed = opponent.speed;
      this.mpOppDist = opponent.distanceMeters;
    }
  }

  public setMultiplayerQuestion(question: PublicMathQuestion, serverTime: number): void {
    if (!this.isMultiplayer) return;
    this.mpServerOffsetMs = serverTime - Date.now();
    this.mpActiveGateStartedAt = question.startedAt;
    this.mpActiveGateDurationMs = Math.max(1000, question.deadlineAt - question.startedAt);
    this.mpCurrentRoundResolved = false;

    this.clearGates();
    // Client never receives correctLane during multiplayer — store placeholder 0 purely for mesh struct
    const gate = createAnswerGate(
      {
        id: question.roundId,
        prompt: question.prompt,
        correctAnswer: 0,
        options: question.options,
        correctLane: 0,
        category: question.category,
        difficulty: question.difficulty,
      },
      -76,
    );
    this.scene.add(gate.group);
    this.gates.push(gate);
  }

  public resolveMultiplayerRound(
    correctLane: LaneIndex,
    localOutcome: RoundPlayerOutcome | undefined,
    opponentOutcome: RoundPlayerOutcome | undefined,
  ): void {
    if (!this.isMultiplayer) return;
    this.mpCurrentRoundResolved = true;
    const gate = this.gates[0];
    if (gate && !gate.resolved) {
      const chosen = localOutcome?.submittedLane ?? this.activeLane;
      const isCorrect = Boolean(localOutcome?.correct);
      gate.resolve(chosen, isCorrect, correctLane);

      if (localOutcome) {
        if (localOutcome.correct) {
          this.hitFlash = -1.0;
          this.cameraShake = localOutcome.turboTriggered ? 0.34 : 0.14;
          if (localOutcome.turboTriggered) {
            this.turboTimer = 5.5;
            this.audio.playTurboBoost();
          } else {
            this.audio.playCorrect(localOutcome.newStreak);
            if ((localOutcome.responseTimeSec ?? 10) <= 4) this.audio.playAccelWhoosh();
          }
          this.spawnBurst(LANE_X_POSITIONS[chosen], 1.9, gate.z, localOutcome.turboTriggered ? 'turbo' : 'correct');
        } else {
          this.hitFlash = 1.0;
          this.cameraShake = 0.38;
          this.turboTimer = 0;
          this.audio.playWrong();
          this.spawnBurst(LANE_X_POSITIONS[chosen], 1.9, gate.z, 'wrong');
        }
      }

      if (opponentOutcome) {
        this.mpOppHitFlash = opponentOutcome.correct ? -0.9 : 0.9;
      }
    }
  }

  public startRace(mode?: GameMode): void {
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    this.mode = mode ?? this.settings.mode;
    this.clearGates();
    this.clearBursts();
    resetQuestionHistory();

    this.activeLane = 1;
    this.shipX = 0;
    this.shipTargetX = 0;
    this.shipBank = 0;
    this.hitFlash = 0;
    this.cameraShake = 0;

    this.speed = SPEED_CONSTANTS.INITIAL;
    this.targetSpeed = SPEED_CONSTANTS.INITIAL;
    this.maxSpeedReached = SPEED_CONSTANTS.INITIAL;
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correctCount = 0;
    this.incorrectCount = 0;
    this.questionsAnswered = 0;
    this.responseTimes = [];
    this.distanceMeters = 0;
    this.elapsedSeconds = 0;
    this.turboTimer = 0;
    this.feedback = null;
    this.feedbackTimer = 0;
    this.nextGateSpawnDelay = 0;

    this.screenState = 'playing';
    this.audio.unlock();
    this.audio.setRaceActive(true);

    this.spawnGate(false);
    this.emitHud();
  }

  public steerLeft(): void {
    if (this.screenState !== 'playing') return;
    if (this.activeLane > 0) {
      this.activeLane = (this.activeLane - 1) as LaneIndex;
      this.shipTargetX = LANE_X_POSITIONS[this.activeLane];
      this.audio.playSteer();
    }
  }

  public steerRight(): void {
    if (this.screenState !== 'playing') return;
    if (this.activeLane < 2) {
      this.activeLane = (this.activeLane + 1) as LaneIndex;
      this.shipTargetX = LANE_X_POSITIONS[this.activeLane];
      this.audio.playSteer();
    }
  }

  public setLane(lane: LaneIndex): void {
    if (this.screenState !== 'playing') return;
    if (lane !== this.activeLane) {
      this.activeLane = lane;
      this.shipTargetX = LANE_X_POSITIONS[lane];
      this.audio.playSteer();
    }
  }

  private spawnGate(isMenuShowcase: boolean): void {
    const question = generateQuestion(this.settings.difficulty);
    const speedNorm = THREE.MathUtils.clamp((this.speed - SPEED_CONSTANTS.MIN) / 310, 0, 1);
    const startZ = isMenuShowcase ? -46 : -66 - speedNorm * 26;
    const gate = createAnswerGate(question, startZ);
    this.scene.add(gate.group);
    this.gates.push(gate);
    this.questionSpawnTime = this.elapsedSeconds;
  }

  private clearGates(): void {
    this.gates.forEach((g) => {
      this.scene.remove(g.group);
      g.dispose();
    });
    this.gates = [];
  }

  private clearBursts(): void {
    this.burstParticles.forEach((p) => this.scene.remove(p.mesh));
    this.burstParticles = [];
  }

  private spawnBurst(x: number, y: number, z: number, type: 'correct' | 'wrong' | 'turbo'): void {
    const count = this.settings.graphicsQuality === 'low' ? 14 : 28;
    for (let i = 0; i < count; i++) {
      const mat =
        type === 'wrong'
          ? this.burstWrongMat
          : i % 2 === 0 || type === 'turbo'
            ? this.burstGoldMat
            : this.burstCorrectMat;
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.position.set(x, y, z);
      const scale = 0.6 + Math.random() * 1.1;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.burstParticles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 18,
          2.5 + Math.random() * 10,
          (Math.random() - 0.25) * 14,
        ),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.4,
      });
    }
  }

  private setFeedback(type: FeedbackBanner['type'], title: string, subtitle?: string): void {
    this.feedback = {
      id: this.feedbackIdCounter++,
      type,
      title,
      subtitle,
    };
    this.feedbackTimer = type === 'turbo' ? 2.0 : 1.15;
  }

  private resolveActiveGate(gate: AnswerGateRig): void {
    if (gate.resolved) return;

    const chosenLane = this.activeLane;
    const isCorrect = chosenLane === gate.question.correctLane;
    const responseTime = Math.max(0.15, this.elapsedSeconds - this.questionSpawnTime);

    gate.resolve(chosenLane, isCorrect);
    this.questionsAnswered++;
    this.responseTimes.push(responseTime);

    const blockX = LANE_X_POSITIONS[chosenLane];

    if (isCorrect) {
      this.correctCount++;
      this.streak++;
      if (this.streak > this.bestStreak) this.bestStreak = this.streak;

      // Speed boost tiers matching specification
      let speedBonus = 8;
      let timeBonusPts = 120;
      let speedTag = '+8 KM/H';
      if (responseTime <= 2) {
        speedBonus = 35;
        timeBonusPts = 360;
        speedTag = 'LIGHTNING +35!';
      } else if (responseTime <= 4) {
        speedBonus = 25;
        timeBonusPts = 260;
        speedTag = 'FAST +25!';
      } else if (responseTime <= 6) {
        speedBonus = 15;
        timeBonusPts = 180;
        speedTag = 'GOOD +15';
      } else if (responseTime <= 8) {
        speedBonus = 10;
        timeBonusPts = 140;
        speedTag = '+10 KM/H';
      }

      // Difficulty multiplier
      const diffMult = 1 + (this.settings.difficulty - 1) * 0.35;
      let gainedPoints = Math.round((timeBonusPts + this.streak * 30) * diffMult);

      // Streak bonus milestones
      let triggerTurbo = false;
      if (this.streak === 10 || (this.streak > 10 && this.streak % 10 === 0)) {
        speedBonus += 30;
        gainedPoints += 600;
        this.turboTimer = 5.5;
        triggerTurbo = true;
        this.setFeedback('turbo', 'TURBO BOOST!', `${this.streak} STREAK • +${gainedPoints}`);
        this.audio.playTurboBoost();
      } else if (this.streak === 5) {
        speedBonus += 18;
        gainedPoints += 300;
        this.turboTimer = Math.max(this.turboTimer, 2.2);
        this.setFeedback('streak', 'MEDIUM BOOST!', `5 STREAK • +${gainedPoints}`);
        this.audio.playCorrect(this.streak);
        this.audio.playAccelWhoosh();
      } else if (this.streak === 3) {
        speedBonus += 10;
        gainedPoints += 150;
        this.setFeedback('streak', 'STREAK BOOST!', `3 IN A ROW • +${gainedPoints}`);
        this.audio.playCorrect(this.streak);
        this.audio.playAccelWhoosh();
      } else {
        this.setFeedback('correct', `CORRECT! ${speedTag}`, `+${gainedPoints} PTS`);
        this.audio.playCorrect(this.streak);
        if (responseTime <= 4) this.audio.playAccelWhoosh();
      }

      this.score += gainedPoints;
      const cap = this.turboTimer > 0 ? SPEED_CONSTANTS.TURBO_MAX : SPEED_CONSTANTS.MAX;
      this.targetSpeed = Math.min(cap, this.targetSpeed + speedBonus);
      this.hitFlash = -1.0;
      this.cameraShake = triggerTurbo ? 0.32 : 0.14;
      this.spawnBurst(blockX, 1.9, gate.z, triggerTurbo ? 'turbo' : 'correct');
    } else {
      this.incorrectCount++;
      this.streak = 0;
      this.turboTimer = 0;
      const correctValue = gate.question.correctAnswer;

      if (this.mode === 'practice') {
        this.setFeedback('wrong', `Answer: ${correctValue}`, 'Keep cruising — try the next one!');
      } else {
        this.targetSpeed = Math.max(SPEED_CONSTANTS.MIN, this.targetSpeed + SPEED_CONSTANTS.WRONG_PENALTY);
        this.score = Math.max(0, this.score - 120);
        this.setFeedback('wrong', `WRONG! Answer: ${correctValue}`, '-20 SPEED • -120 PTS');
      }

      this.hitFlash = 1.0;
      this.cameraShake = 0.42;
      this.audio.playWrong();
      this.spawnBurst(blockX, 1.9, gate.z, 'wrong');
    }

    // Check solo question limit completion
    const modeCfg = MODE_CONFIG[this.mode];
    if (modeCfg.totalQuestions && this.questionsAnswered >= modeCfg.totalQuestions) {
      if (this.finishTimeoutId !== null) {
        window.clearTimeout(this.finishTimeoutId);
      }
      this.finishTimeoutId = window.setTimeout(() => {
        this.finishTimeoutId = null;
        if (this.screenState === 'playing') {
          this.finishRace(true);
        }
      }, 420);
      return;
    }

    // Queue next gate smoothly
    this.nextGateSpawnDelay = 0.24;
  }

  private finishRace(completedTarget: boolean): void {
    if (this.screenState === 'results') return;
    this.screenState = 'results';
    this.audio.setRaceActive(false);
    this.audio.playRaceFinish();

    // Accuracy & completion bonus
    const total = this.correctCount + this.incorrectCount;
    const accuracyPercent = total > 0 ? Math.round((this.correctCount / total) * 100) : 0;
    const avgResponseTimeSec =
      this.responseTimes.length > 0
        ? Number((this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length).toFixed(2))
        : 0;

    if (completedTarget && this.mode !== 'practice') {
      const accuracyBonus = accuracyPercent >= 90 ? 1000 : accuracyPercent >= 75 ? 500 : 250;
      this.score += accuracyBonus;
    }

    this.callbacks.onRaceComplete({
      mode: this.mode,
      difficulty: this.settings.difficulty,
      finalScore: Math.round(this.score),
      maxSpeed: Math.round(this.maxSpeedReached),
      correctAnswers: this.correctCount,
      incorrectAnswers: this.incorrectCount,
      accuracyPercent,
      avgResponseTimeSec,
      bestStreak: this.bestStreak,
      distanceMeters: Math.round(this.distanceMeters),
      durationSeconds: Number(this.elapsedSeconds.toFixed(1)),
      isNewBestScore: false,
      completedTarget,
    });
  }

  public finishPracticeNow(): void {
    this.finishRace(false);
  }

  private getActiveGate(): AnswerGateRig | null {
    for (const g of this.gates) {
      if (!g.resolved) return g;
    }
    return null;
  }

  private projectGateQuestionPos(gate: AnswerGateRig | null): HudSnapshot['questionScreenPos'] {
    if (!gate) {
      return { visible: false, x: 0.5, y: 0.26, scale: 1 };
    }
    this.projVec.set(gate.group.position.x, gate.group.position.y + ANSWER_BLOCK_TOP_Y + 0.85, gate.z);
    this.projVec.project(this.camera);
    const x = THREE.MathUtils.clamp((this.projVec.x + 1) * 0.5, 0.22, 0.78);
    // Keep question comfortably readable near upper-middle matching reference screenshot
    const rawY = (-this.projVec.y + 1) * 0.5;
    const y = THREE.MathUtils.clamp(rawY, 0.14, 0.34);
    const distScale = THREE.MathUtils.clamp(1.12 - Math.abs(gate.z + 32) / 140, 0.9, 1.15);
    return {
      visible: this.projVec.z < 1.0,
      x,
      y,
      scale: distScale,
    };
  }

  private emitHud(): void {
    const activeGate = this.getActiveGate();
    const modeCfg = MODE_CONFIG[this.mode];
    const remainingSeconds = modeCfg.targetSeconds
      ? Math.max(0, modeCfg.targetSeconds - this.elapsedSeconds)
      : 0;
    const gateUrgency = activeGate
      ? THREE.MathUtils.clamp((activeGate.z + 65) / 67, 0, 1)
      : 0;

    this.callbacks.onHudUpdate({
      speed: Math.round(this.speed),
      score: Math.round(this.score),
      streak: this.streak,
      bestStreak: this.bestStreak,
      correctCount: this.correctCount,
      incorrectCount: this.incorrectCount,
      question: activeGate?.question ?? null,
      activeLane: this.activeLane,
      distanceMeters: Math.round(this.distanceMeters),
      targetDistanceMeters: modeCfg.targetDistanceMeters ?? 0,
      elapsedSeconds: this.elapsedSeconds,
      remainingSeconds,
      questionsAnswered: this.questionsAnswered,
      totalQuestions: modeCfg.totalQuestions ?? 0,
      mode: this.mode,
      difficulty: this.settings.difficulty,
      turboActive: this.turboTimer > 0,
      feedback: this.feedback,
      questionScreenPos: this.projectGateQuestionPos(activeGate),
      gateUrgency,
    });
  }

  private loop = (timestamp: number): void => {
    this.rafId = window.requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, Math.max(0.001, (timestamp - this.lastTimestamp) / 1000));
    this.lastTimestamp = timestamp;

    if (this.screenState === 'paused') {
      // Keep rendering crisp frozen frame while paused
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.simTime += dt;

    const isPlaying = this.screenState === 'playing';
    const isShowcase = this.screenState === 'menu' || this.screenState === 'results';

    // Turbo countdown
    if (isPlaying && this.turboTimer > 0) {
      this.turboTimer = Math.max(0, this.turboTimer - dt);
      if (!this.isMultiplayer && this.turboTimer === 0 && this.targetSpeed > SPEED_CONSTANTS.MAX) {
        this.targetSpeed = SPEED_CONSTANTS.MAX;
      }
    }

    // Smooth speed interpolation (never jumps instantly)
    const displaySpeedTarget = isShowcase ? 148 : this.targetSpeed;
    const accelRate = displaySpeedTarget > this.speed ? 4.2 : 3.2;
    this.speed = THREE.MathUtils.lerp(this.speed, displaySpeedTarget, 1 - Math.exp(-accelRate * dt));
    if (isPlaying && !this.isMultiplayer && this.speed > this.maxSpeedReached) {
      this.maxSpeedReached = this.speed;
    }

    const speedNorm = THREE.MathUtils.clamp((this.speed - SPEED_CONSTANTS.MIN) / 310, 0, 1);
    const worldSpeed = 10 + speedNorm * 22 + (this.turboTimer > 0 ? 5 : 0);

    // Distance & timer progression (single-player only — server owns multiplayer distance!)
    if (isPlaying && !this.isMultiplayer) {
      this.elapsedSeconds += dt;
      this.distanceMeters += (this.speed / 3.6) * dt;
      // Passive cruise score trickle proportional to high speed
      this.score += speedNorm * dt * 14;

      const modeCfg = MODE_CONFIG[this.mode];
      if (modeCfg.targetSeconds && this.elapsedSeconds >= modeCfg.targetSeconds) {
        this.finishRace(true);
      } else if (modeCfg.targetDistanceMeters && this.distanceMeters >= modeCfg.targetDistanceMeters) {
        this.finishRace(true);
      }
    }

    // Update local spaceship lateral glide & banking
    if (isShowcase) {
      this.shipTargetX = Math.sin(this.simTime * 0.55) * 1.4;
      this.shipX = THREE.MathUtils.lerp(this.shipX, this.shipTargetX, dt * 3);
      this.shipBank = -Math.cos(this.simTime * 0.55) * 0.12;
    } else {
      const steerLerp = 1 - Math.exp(-10.5 * this.settings.controlSensitivity * dt);
      const prevX = this.shipX;
      this.shipX = THREE.MathUtils.lerp(this.shipX, this.shipTargetX, steerLerp);
      const lateralVel = (this.shipX - prevX) / dt;
      this.shipBank = THREE.MathUtils.clamp(-lateralVel * 0.022, -0.34, 0.34);
    }

    this.spaceship.group.position.x = this.shipX;
    this.spaceship.update({
      dt,
      time: this.simTime,
      speedNorm,
      bankAngle: this.shipBank,
      turboActive: this.turboTimer > 0 && isPlaying,
      hitFlash: this.hitFlash,
    });

    if (Math.abs(this.hitFlash) > 0.001) {
      this.hitFlash = THREE.MathUtils.lerp(this.hitFlash, 0, 1 - Math.exp(-6 * dt));
    }

    // Update opponent spaceship smoothly from real server telemetry
    if (this.isMultiplayer && this.opponentShip.group.visible) {
      const oppLerp = 1 - Math.exp(-8.0 * dt);
      const prevOppX = this.mpOppX;
      this.mpOppX = THREE.MathUtils.lerp(this.mpOppX, this.mpOppTargetX, oppLerp);
      const oppLatVel = (this.mpOppX - prevOppX) / dt;
      this.mpOppBank = THREE.MathUtils.clamp(-oppLatVel * 0.022, -0.34, 0.34);

      // Relative forward Z directly reflects real authoritative distance lead/deficit
      const distDelta = this.mpOppDist - this.mpLocalDist;
      this.mpOppTargetZ = THREE.MathUtils.clamp(3.2 - distDelta * 0.24, -19.5, 7.6);
      this.mpOppZ = THREE.MathUtils.lerp(this.mpOppZ, this.mpOppTargetZ, 1 - Math.exp(-4.5 * dt));

      this.opponentShip.group.position.set(this.mpOppX, 1.38, this.mpOppZ);
      // Slight dim effect when opponent has temporarily lost connection
      this.opponentShip.group.scale.setScalar(this.mpOpponentConnected ? 1.0 : 0.88);
      const oppSpeedNorm = THREE.MathUtils.clamp((this.mpOppSpeed - SPEED_CONSTANTS.MIN) / 310, 0, 1);
      this.opponentShip.update({
        dt,
        time: this.simTime + 1.3,
        speedNorm: oppSpeedNorm,
        bankAngle: this.mpOppBank,
        turboActive: this.mpOppSpeed >= 300,
        hitFlash: this.mpOppHitFlash,
      });

      if (Math.abs(this.mpOppHitFlash) > 0.001) {
        this.mpOppHitFlash = THREE.MathUtils.lerp(this.mpOppHitFlash, 0, 1 - Math.exp(-5.5 * dt));
      }
      // Subtle unused variable reference guard for strict TS
      void this.mpLocalSlot;
      void this.mpOppLane;
    }

    // Environment & track scroll
    this.environment.update(dt, this.simTime, worldSpeed, speedNorm, this.turboTimer > 0 && isPlaying);
    this.track.update(dt, worldSpeed, this.turboTimer > 0 && isPlaying);
    this.audio.updateEngine(this.speed, this.turboTimer > 0 && isPlaying);

    // Update answer gates
    if (isPlaying && this.isMultiplayer) {
      const serverNow = Date.now() + this.mpServerOffsetMs;
      const g = this.gates[0];
      if (g) {
        if (g.resolved) {
          if (g.updateFade(dt)) {
            this.scene.remove(g.group);
            g.dispose();
            this.gates.splice(0, 1);
          }
        } else {
          // Smoothly approach player synced to authoritative round deadline
          const frac = THREE.MathUtils.clamp(
            (serverNow - this.mpActiveGateStartedAt) / Math.max(1000, this.mpActiveGateDurationMs),
            0,
            1,
          );
          g.setZ(THREE.MathUtils.lerp(-74, -10, frac));
        }
      }
    } else if (isPlaying) {
      // Single-player gate progression
      if (this.nextGateSpawnDelay > 0) {
        this.nextGateSpawnDelay -= dt;
        if (this.nextGateSpawnDelay <= 0 && !this.getActiveGate()) {
          this.spawnGate(false);
        }
      }

      for (let i = this.gates.length - 1; i >= 0; i--) {
        const g = this.gates[i];
        g.setZ(g.z + worldSpeed * dt * 0.92);

        if (!g.resolved && g.z >= 2.2) {
          this.resolveActiveGate(g);
        }

        if (g.resolved) {
          const remove = g.updateFade(dt);
          if (remove) {
            this.scene.remove(g.group);
            g.dispose();
            this.gates.splice(i, 1);
          }
        }
      }
    } else if (isShowcase) {
      // Keep showcase gate gently bobbing at iconic distance matching reference screenshot
      const g = this.gates[0];
      if (g) {
        g.setZ(-46 + Math.sin(this.simTime * 0.4) * 3.5);
      }
    }

    // Update burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.burstParticles.splice(i, 1);
        continue;
      }
      p.vel.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const ratio = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(ratio * 1.15);
    }

    // Feedback banner timer
    if (this.feedbackTimer > 0) {
      this.feedbackTimer -= dt;
      if (this.feedbackTimer <= 0) {
        this.feedback = null;
      }
    }

    // Dynamic chase camera (widens slightly in multiplayer to frame both spaceships!)
    const baseFov = this.getBaseFov(this.camera.aspect) + (this.isMultiplayer ? 4 : 0);
    this.fovTarget = baseFov + speedNorm * 9 + (this.turboTimer > 0 && isPlaying ? 5 : 0);
    if (Math.abs(this.camera.fov - this.fovTarget) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.fovTarget, 1 - Math.exp(-4.5 * dt));
      this.camera.updateProjectionMatrix();
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraShake > 0.004) {
      shakeX = (Math.random() - 0.5) * this.cameraShake;
      shakeY = (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake = THREE.MathUtils.lerp(this.cameraShake, 0, 1 - Math.exp(-8.5 * dt));
    }

    const focusX = this.isMultiplayer
      ? this.shipX * 0.65 + this.mpOppX * 0.35
      : this.shipX;
    const camTargetX = focusX * 0.26 + shakeX;
    const camTargetY = (this.isMultiplayer ? 6.85 : 6.2) + shakeY + Math.sin(this.simTime * 1.2) * 0.05;
    const camTargetZ = this.isMultiplayer ? 15.2 : 13.6;
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, camTargetX, 1 - Math.exp(-6 * dt));
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, camTargetY, 1 - Math.exp(-6 * dt));
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, camTargetZ, 1 - Math.exp(-5 * dt));
    this.camera.lookAt(focusX * 0.14, 2.05, -32);

    this.renderer.render(this.scene, this.camera);

    // Throttled HUD updates (~30Hz keeps UI razor responsive with tiny React overhead)
    this.hudEmitAccum += dt;
    if (isPlaying && this.hudEmitAccum >= 0.033) {
      this.hudEmitAccum = 0;
      if (this.isMultiplayer) {
        const toBadge = (x: number, y: number, z: number): ScreenBadgePos => {
          this.projVec.set(x, y, z);
          this.projVec.project(this.camera);
          return {
            visible: this.projVec.z < 1.0 && this.projVec.z > -1.0,
            x: THREE.MathUtils.clamp((this.projVec.x + 1) * 0.5, 0.06, 0.94),
            y: THREE.MathUtils.clamp((-this.projVec.y + 1) * 0.5, 0.14, 0.9),
          };
        };
        this.callbacks.onMultiplayerFrame?.({
          localLabelPos: toBadge(this.shipX, 2.75, 3.2),
          opponentLabelPos: toBadge(this.mpOppX, 2.8, this.mpOppZ),
          questionScreenPos: this.projectGateQuestionPos(
            this.mpCurrentRoundResolved ? null : (this.gates[0] ?? null),
          ),
        });
      } else {
        this.emitHud();
      }
    }
  };

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    this.clearGates();
    this.clearBursts();
    this.environment.dispose();
    this.track.dispose();
    this.spaceship.dispose();
    this.opponentShip.dispose();
    this.burstGeo.dispose();
    this.burstCorrectMat.dispose();
    this.burstWrongMat.dispose();
    this.burstGoldMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
