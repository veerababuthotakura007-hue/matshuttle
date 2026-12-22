import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DifficultyLevel,
  GameMode,
  GameSettings,
  HudSnapshot,
  LaneIndex,
  PlayerStats,
  RaceResults,
  SPEED_CONSTANTS,
  ScreenState,
} from './types/game';
import { GameAudio } from './game/audio';
import {
  clearSession,
  loadSavedDisplayName,
  loadSession,
  MultiplayerClient,
  MultiplayerConnectionStatus,
  PlayerSlot,
  RaceFinishedPayload,
  RoomSnapshot,
  RoundResultPayload,
} from './game/multiplayer';
import { MathSpaceEngine, MultiplayerVisualFrame } from './game/scene/gameEngine';
import { clearStats, loadSettings, loadStats, recordRaceStats, saveSettings } from './game/storage';
import { HudOverlay } from './components/HudOverlay';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import { ResultsModal } from './components/ResultsModal';
import { SettingsModal } from './components/SettingsModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { StatsModal } from './components/StatsModal';
import { MultiplayerLobbyModal } from './components/MultiplayerLobbyModal';
import { MultiplayerHud } from './components/MultiplayerHud';
import { MultiplayerResultsModal } from './components/MultiplayerResultsModal';

const INITIAL_HUD: HudSnapshot = {
  speed: SPEED_CONSTANTS.INITIAL,
  score: 0,
  streak: 0,
  bestStreak: 0,
  correctCount: 0,
  incorrectCount: 0,
  question: null,
  activeLane: 1,
  distanceMeters: 0,
  targetDistanceMeters: 0,
  elapsedSeconds: 0,
  remainingSeconds: 0,
  questionsAnswered: 0,
  totalQuestions: 20,
  mode: 'solo',
  difficulty: 1,
  turboActive: false,
  feedback: null,
  questionScreenPos: { visible: false, x: 0.5, y: 0.25, scale: 1 },
  gateUrgency: 0,
};

const INITIAL_MP_FRAME: MultiplayerVisualFrame = {
  localLabelPos: { visible: false, x: 0.35, y: 0.72 },
  opponentLabelPos: { visible: false, x: 0.65, y: 0.72 },
  questionScreenPos: { visible: false, x: 0.5, y: 0.25, scale: 1 },
};

type ActiveModal = 'none' | 'settings' | 'howto' | 'stats' | 'mp_lobby';
type MpPhase = 'idle' | 'lobby' | 'racing' | 'results';

export const App: React.FC = () => {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MathSpaceEngine | null>(null);
  const audioRef = useRef<GameAudio | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const swipeStartXRef = useRef<number | null>(null);

  const screenRef = useRef<ScreenState>('menu');
  const modalRef = useRef<ActiveModal>('none');
  const mpPhaseRef = useRef<MpPhase>('idle');
  const mpRoomRef = useRef<RoomSnapshot | null>(null);
  const mpLocalPlayerIdRef = useRef<string | null>(null);
  const mpLocalLaneRef = useRef<LaneIndex>(0);
  const mpHasSubmittedRef = useRef<boolean>(false);
  const mpServerOffsetRef = useRef<number>(0);
  const returnScreenAfterSettingsRef = useRef<ScreenState>('menu');
  const resultBannerTimerRef = useRef<number | null>(null);

  // Shared settings & single-player state
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [results, setResults] = useState<RaceResults | null>(null);
  const [activeRaceMode, setActiveRaceMode] = useState<GameMode>(settings.mode);

  // Online multiplayer state
  const [mpPhase, setMpPhase] = useState<MpPhase>('idle');
  const [mpConnStatus, setMpConnStatus] = useState<MultiplayerConnectionStatus>('disconnected');
  const [mpConnError, setMpConnError] = useState<string | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpDisplayName, setMpDisplayName] = useState<string>(() => loadSavedDisplayName() || '');
  const [mpDifficulty, setMpDifficulty] = useState<DifficultyLevel>(1);
  const [mpRoom, setMpRoom] = useState<RoomSnapshot | null>(null);
  const [mpLocalPlayerId, setMpLocalPlayerId] = useState<string | null>(null);
  const [mpLocalSlot, setMpLocalSlot] = useState<PlayerSlot | null>(null);
  const [mpLocalLane, setMpLocalLane] = useState<LaneIndex>(0);
  const [mpHasSubmitted, setMpHasSubmitted] = useState(false);
  const [mpSubmittedLane, setMpSubmittedLane] = useState<LaneIndex | null>(null);
  const [mpWaitingForOpponent, setMpWaitingForOpponent] = useState(false);
  const [mpCountdownDisplay, setMpCountdownDisplay] = useState<string | null>(null);
  const [mpRoundTimeLeft, setMpRoundTimeLeft] = useState(0);
  const [mpLastRoundResult, setMpLastRoundResult] = useState<RoundResultPayload | null>(null);
  const [mpResults, setMpResults] = useState<RaceFinishedPayload | null>(null);
  const [mpOppDisconnectNotice, setMpOppDisconnectNotice] = useState<string | null>(null);
  const [mpVisualFrame, setMpVisualFrame] = useState<MultiplayerVisualFrame>(INITIAL_MP_FRAME);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    modalRef.current = activeModal;
  }, [activeModal]);

  useEffect(() => {
    mpPhaseRef.current = mpPhase;
  }, [mpPhase]);

  useEffect(() => {
    mpRoomRef.current = mpRoom;
  }, [mpRoom]);

  useEffect(() => {
    mpLocalPlayerIdRef.current = mpLocalPlayerId;
  }, [mpLocalPlayerId]);

  useEffect(() => {
    mpLocalLaneRef.current = mpLocalLane;
  }, [mpLocalLane]);

  useEffect(() => {
    mpHasSubmittedRef.current = mpHasSubmitted;
  }, [mpHasSubmitted]);

  // Mount Three.js engine & Web Audio synthesizer once
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const audio = new GameAudio();
    audio.applySettings({
      musicEnabled: settings.musicEnabled,
      sfxEnabled: settings.sfxEnabled,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
    });
    audioRef.current = audio;

    const engine = new MathSpaceEngine(host, settings, audio, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onRaceComplete: (raceResults) => {
        const { stats: updatedStats, isNewBestScore } = recordRaceStats(raceResults);
        setStats(updatedStats);
        setResults({ ...raceResults, isNewBestScore });
        setScreen('results');
      },
      onMultiplayerFrame: (frame) => {
        setMpVisualFrame(frame);
      },
    });
    engineRef.current = engine;

    return () => {
      if (resultBannerTimerRef.current !== null) {
        window.clearTimeout(resultBannerTimerRef.current);
      }
      mpClientRef.current?.dispose();
      mpClientRef.current = null;
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
    // Intentionally mount engine only once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push settings updates to engine & audio and persist
  const updateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
    audioRef.current?.applySettings({
      musicEnabled: next.musicEnabled,
      sfxEnabled: next.sfxEnabled,
      musicVolume: next.musicVolume,
      sfxVolume: next.sfxVolume,
    });
  }, []);

  // Lazily create and wire up the Socket.IO MultiplayerClient
  const ensureMpClient = useCallback((): MultiplayerClient => {
    if (mpClientRef.current) return mpClientRef.current;

    const syncEngineFromRoom = (room: RoomSnapshot, localId: string | null) => {
      if (!localId) return;
      const me = room.players.find((p) => p.playerId === localId);
      const opp = room.players.find((p) => p.playerId !== localId);
      engineRef.current?.syncMultiplayerState(me, opp, room.serverTime);
    };

    const client = new MultiplayerClient({
      onConnectionChange: (status, errMsg) => {
        setMpConnStatus(status);
        setMpConnError(errMsg ?? null);
      },
      onRoomJoined: ({ playerId, slot, room, reconnected }) => {
        mpServerOffsetRef.current = room.serverTime - Date.now();
        setMpError(null);
        setMpLocalPlayerId(playerId);
        setMpLocalSlot(slot);
        setMpRoom(room);
        setMpOppDisconnectNotice(null);

        const me = room.players.find((p) => p.playerId === playerId);
        if (me) {
          setMpLocalLane(me.lane);
          mpLocalLaneRef.current = me.lane;
          setMpHasSubmitted(me.hasSubmittedCurrentRound);
        }

        if (room.status === 'racing' || room.status === 'countdown') {
          setActiveModal('none');
          setMpPhase('racing');
          engineRef.current?.enterMultiplayerView(slot);
          syncEngineFromRoom(room, playerId);
          if (room.currentRound) {
            engineRef.current?.setMultiplayerQuestion(room.currentRound, room.serverTime);
          }
          if (reconnected) {
            audioRef.current?.playCorrect(1);
          }
        } else if (room.status === 'finished') {
          setActiveModal('none');
          setMpPhase('results');
        } else {
          setMpPhase('lobby');
          setActiveModal('mp_lobby');
        }
      },
      onRoomUpdated: (room) => {
        mpServerOffsetRef.current = room.serverTime - Date.now();
        setMpRoom(room);
        syncEngineFromRoom(room, mpLocalPlayerIdRef.current);
      },
      onPlayerJoined: ({ room }) => {
        mpServerOffsetRef.current = room.serverTime - Date.now();
        setMpRoom(room);
        setMpError(null);
        audioRef.current?.playClick();
      },
      onPlayerLeft: ({ room, displayName }) => {
        setMpRoom(room);
        setMpOppDisconnectNotice(null);
        setMpError(`${displayName} left the room.`);
        if (mpPhaseRef.current !== 'idle' && room.status === 'waiting') {
          setMpPhase('lobby');
          setActiveModal('mp_lobby');
          engineRef.current?.exitMultiplayerView();
        }
      },
      onPlayerDisconnected: ({ room, playerId, displayName, graceMs }) => {
        setMpRoom(room);
        if (playerId !== mpLocalPlayerIdRef.current) {
          const secs = Math.round(graceMs / 1000);
          setMpOppDisconnectNotice(
            `${displayName} disconnected — waiting up to ${secs}s to reconnect...`,
          );
        }
        syncEngineFromRoom(room, mpLocalPlayerIdRef.current);
      },
      onPlayerReconnected: ({ room, playerId }) => {
        setMpRoom(room);
        if (playerId !== mpLocalPlayerIdRef.current) {
          setMpOppDisconnectNotice(null);
        }
        syncEngineFromRoom(room, mpLocalPlayerIdRef.current);
      },
      onCountdown: ({ startsAt, serverTime, room }) => {
        mpServerOffsetRef.current = serverTime - Date.now();
        setMpRoom(room);
        setMpResults(null);
        setMpLastRoundResult(null);
        setMpHasSubmitted(false);
        setMpSubmittedLane(null);
        setMpWaitingForOpponent(false);
        setMpError(null);
        setActiveModal('none');
        setMpPhase('racing');

        const me = room.players.find((p) => p.playerId === mpLocalPlayerIdRef.current);
        const slot: PlayerSlot = me?.slot ?? 1;
        setMpLocalSlot(slot);
        const startLane: LaneIndex = slot === 1 ? 0 : 2;
        setMpLocalLane(startLane);
        mpLocalLaneRef.current = startLane;

        engineRef.current?.enterMultiplayerView(slot);
        syncEngineFromRoom(room, mpLocalPlayerIdRef.current);

        // Remember target timestamp for synchronized countdown display
        void startsAt;
      },
      onRaceStarted: ({ serverTime, room }) => {
        mpServerOffsetRef.current = serverTime - Date.now();
        setMpRoom(room);
        setMpCountdownDisplay('GO!');
        audioRef.current?.playAccelWhoosh();
        window.setTimeout(() => {
          setMpCountdownDisplay(null);
        }, 650);
      },
      onNewQuestion: ({ question, serverTime }) => {
        mpServerOffsetRef.current = serverTime - Date.now();
        setMpRoom((prev) => (prev ? { ...prev, currentRound: question } : prev));
        setMpHasSubmitted(false);
        setMpSubmittedLane(null);
        setMpWaitingForOpponent(false);
        setMpLastRoundResult(null);
        engineRef.current?.setMultiplayerQuestion(question, serverTime);
      },
      onAnswerReceived: ({ lane, waitingForOpponent }) => {
        setMpHasSubmitted(true);
        setMpSubmittedLane(lane);
        setMpWaitingForOpponent(waitingForOpponent);
        audioRef.current?.playClick();
      },
      onRoundResult: (payload) => {
        setMpLastRoundResult(payload);
        setMpWaitingForOpponent(false);
        const localId = mpLocalPlayerIdRef.current;
        const localOutcome = payload.outcomes.find((o) => o.playerId === localId);
        const oppOutcome = payload.outcomes.find((o) => o.playerId !== localId);
        engineRef.current?.resolveMultiplayerRound(payload.correctLane, localOutcome, oppOutcome);

        if (resultBannerTimerRef.current !== null) {
          window.clearTimeout(resultBannerTimerRef.current);
        }
        resultBannerTimerRef.current = window.setTimeout(() => {
          setMpLastRoundResult(null);
        }, 1250);
      },
      onPlayerStateUpdated: ({ playerId, lane, speed, score, distanceMeters, progressPercent }) => {
        setMpRoom((prev) => {
          if (!prev) return prev;
          const nextPlayers = prev.players.map((p) =>
            p.playerId === playerId
              ? { ...p, lane, speed, score, distanceMeters, progressPercent }
              : p,
          );
          const nextRoom = { ...prev, players: nextPlayers };
          syncEngineFromRoom(nextRoom, mpLocalPlayerIdRef.current);
          return nextRoom;
        });
      },
      onRaceProgressUpdated: (room) => {
        mpServerOffsetRef.current = room.serverTime - Date.now();
        setMpRoom(room);
        syncEngineFromRoom(room, mpLocalPlayerIdRef.current);
      },
      onRaceFinished: (payload) => {
        setMpResults(payload);
        setMpCountdownDisplay(null);
        setMpOppDisconnectNotice(null);
        setMpRoom((prev) =>
          prev
            ? {
                ...prev,
                status: 'finished',
                players: payload.players,
                winnerPlayerId: payload.winnerPlayerId,
                finishReason: payload.reason,
              }
            : prev,
        );
        setMpPhase('results');
        audioRef.current?.playRaceFinish();
      },
      onRematchRequested: ({ room }) => {
        setMpRoom(room);
      },
      onRematchStarted: () => {
        setMpResults(null);
        setMpLastRoundResult(null);
      },
      onServerError: (err) => {
        if (err.code === 'ALREADY_SUBMITTED' || err.code === 'ROUND_EXPIRED') {
          return;
        }
        setMpError(err.message);
      },
    });

    mpClientRef.current = client;
    return client;
  }, []);

  // Live synchronized countdown & round timer updater (runs only during MP countdown/racing)
  useEffect(() => {
    if (mpPhase !== 'racing') return;
    const id = window.setInterval(() => {
      const room = mpRoomRef.current;
      if (!room) return;
      const serverNow = Date.now() + mpServerOffsetRef.current;

      if (room.status === 'countdown' && room.countdownEndsAt) {
        const remainingMs = room.countdownEndsAt - serverNow;
        if (remainingMs > 0) {
          setMpCountdownDisplay(String(Math.ceil(remainingMs / 1000)));
        }
      }

      if (room.status === 'racing' && room.currentRound) {
        const left = Math.max(0, (room.currentRound.deadlineAt - serverNow) / 1000);
        setMpRoundTimeLeft(left);
      }
    }, 80);
    return () => window.clearInterval(id);
  }, [mpPhase]);

  // --- Single-Player Actions (100% preserved) ---
  const handlePlay = useCallback(
    (overrideMode?: GameMode) => {
      audioRef.current?.playClick();
      const targetMode = overrideMode ?? settings.mode;
      setActiveRaceMode(targetMode);
      setActiveModal('none');
      setResults(null);
      setScreen('playing');
      engineRef.current?.startRace(targetMode);
    },
    [settings.mode],
  );

  const handlePause = useCallback(() => {
    if (screenRef.current !== 'playing') return;
    audioRef.current?.playClick();
    setScreen('paused');
    engineRef.current?.setScreenState('paused');
  }, []);

  const handleResume = useCallback(() => {
    audioRef.current?.playClick();
    setActiveModal('none');
    setScreen('playing');
    engineRef.current?.setScreenState('playing');
  }, []);

  const handleRestart = useCallback(() => {
    audioRef.current?.playClick();
    setActiveModal('none');
    setResults(null);
    setScreen('playing');
    engineRef.current?.startRace(activeRaceMode);
  }, [activeRaceMode]);

  const handleMainMenu = useCallback(() => {
    audioRef.current?.playClick();
    setActiveModal('none');
    setScreen('menu');
    engineRef.current?.setScreenState('menu');
  }, []);

  const handleOpenSettings = useCallback(() => {
    audioRef.current?.playClick();
    returnScreenAfterSettingsRef.current = screenRef.current;
    if (screenRef.current === 'playing' && mpPhaseRef.current === 'idle') {
      setScreen('paused');
      engineRef.current?.setScreenState('paused');
    }
    setActiveModal('settings');
  }, []);

  const handleCloseSettings = useCallback(() => {
    audioRef.current?.playClick();
    setActiveModal('none');
    if (returnScreenAfterSettingsRef.current === 'playing' && mpPhaseRef.current === 'idle') {
      setScreen('playing');
      engineRef.current?.setScreenState('playing');
    }
  }, []);

  // --- Multiplayer Actions ---
  const handleOpenMultiplayer = useCallback(() => {
    audioRef.current?.playClick();
    audioRef.current?.unlock();
    setMpError(null);
    setActiveModal('mp_lobby');
    const client = ensureMpClient();
    client.connect();

    // Auto-attempt session recovery if tab refreshed mid-match
    const saved = loadSession();
    if (!saved) {
      setMpPhase('lobby');
    }
  }, [ensureMpClient]);

  const handleMpCreateRoom = useCallback(() => {
    audioRef.current?.playClick();
    setMpError(null);
    const client = ensureMpClient();
    const safeName = mpDisplayName.trim() || 'Player 1';
    setMpDisplayName(safeName);
    client.createRoom(safeName, mpDifficulty);
  }, [ensureMpClient, mpDifficulty, mpDisplayName]);

  const handleMpJoinRoom = useCallback(
    (code: string) => {
      audioRef.current?.playClick();
      if (code.trim().length !== 6) {
        setMpError('Please enter a 6-character room code.');
        return;
      }
      setMpError(null);
      const client = ensureMpClient();
      const safeName = mpDisplayName.trim() || 'Player 2';
      setMpDisplayName(safeName);
      client.joinRoom(code, safeName);
    },
    [ensureMpClient, mpDisplayName],
  );

  const handleMpLeave = useCallback(() => {
    audioRef.current?.playClick();
    mpClientRef.current?.leaveRoom();
    clearSession();
    setMpRoom(null);
    setMpLocalPlayerId(null);
    setMpLocalSlot(null);
    setMpResults(null);
    setMpLastRoundResult(null);
    setMpCountdownDisplay(null);
    setMpOppDisconnectNotice(null);
    setMpError(null);
    setMpPhase('idle');
    setActiveModal('none');
    setScreen('menu');
    engineRef.current?.exitMultiplayerView();
  }, []);

  const handleMpSteer = useCallback((delta: -1 | 1) => {
    const next = Math.max(0, Math.min(2, mpLocalLaneRef.current + delta)) as LaneIndex;
    if (next !== mpLocalLaneRef.current) {
      mpLocalLaneRef.current = next;
      setMpLocalLane(next);
      engineRef.current?.setMultiplayerLocalLane(next);
      mpClientRef.current?.sendLaneInput(next);
    }
  }, []);

  const handleMpSubmitAnswer = useCallback(() => {
    const room = mpRoomRef.current;
    if (!room || room.status !== 'racing' || !room.currentRound || mpHasSubmittedRef.current) return;
    mpClientRef.current?.submitAnswer(
      room.roomCode,
      room.currentRound.roundId,
      room.currentRound.questionId,
      mpLocalLaneRef.current,
    );
  }, []);

  // Keyboard controls supporting BOTH Single-Player AND Online Multiplayer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Allow typing normally in lobby inputs
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (mpPhaseRef.current === 'racing' && modalRef.current === 'none') {
        if (key === 'arrowleft' || key === 'a') {
          e.preventDefault();
          audioRef.current?.unlock();
          handleMpSteer(-1);
        } else if (key === 'arrowright' || key === 'd') {
          e.preventDefault();
          audioRef.current?.unlock();
          handleMpSteer(1);
        } else if (key === ' ' || key === 'enter') {
          e.preventDefault();
          audioRef.current?.unlock();
          handleMpSubmitAnswer();
        }
        return;
      }

      if (key === 'arrowleft' || key === 'a') {
        if (screenRef.current === 'playing' && modalRef.current === 'none') {
          e.preventDefault();
          audioRef.current?.unlock();
          engineRef.current?.steerLeft();
        }
      } else if (key === 'arrowright' || key === 'd') {
        if (screenRef.current === 'playing' && modalRef.current === 'none') {
          e.preventDefault();
          audioRef.current?.unlock();
          engineRef.current?.steerRight();
        }
      } else if (key === 'escape' || key === 'p') {
        if (modalRef.current === 'settings') {
          handleCloseSettings();
        } else if (modalRef.current === 'mp_lobby') {
          handleMpLeave();
        } else if (modalRef.current !== 'none') {
          setActiveModal('none');
        } else if (screenRef.current === 'playing') {
          handlePause();
        } else if (screenRef.current === 'paused') {
          handleResume();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCloseSettings, handleMpLeave, handleMpSteer, handleMpSubmitAnswer, handlePause, handleResume]);

  // Touch swipe steering anywhere on canvas during gameplay (solo OR multiplayer)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const activeRace =
      (screen === 'playing' || mpPhase === 'racing') && activeModal === 'none';
    if (!activeRace) return;
    if (e.touches.length > 0) {
      swipeStartXRef.current = e.touches[0].clientX;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const activeRace =
      (screen === 'playing' || mpPhase === 'racing') && activeModal === 'none';
    if (!activeRace) return;
    const startX = swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (startX === null || e.changedTouches.length === 0) return;

    const deltaX = e.changedTouches[0].clientX - startX;
    if (Math.abs(deltaX) >= 36) {
      audioRef.current?.unlock();
      if (mpPhase === 'racing') {
        handleMpSteer(deltaX < 0 ? -1 : 1);
      } else if (deltaX < 0) {
        engineRef.current?.steerLeft();
      } else {
        engineRef.current?.steerRight();
      }
    }
  };

  return (
    <div
      className="app-root"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Live 3D WebGL Canvas */}
      <div ref={canvasHostRef} className="game-canvas-host" />

      {/* Main Menu Overlay */}
      {screen === 'menu' && mpPhase === 'idle' && activeModal === 'none' && (
        <MainMenu
          settings={settings}
          bestScore={stats.bestScore}
          onSelectMode={(mode: GameMode) => {
            audioRef.current?.playClick();
            updateSettings({ ...settings, mode });
          }}
          onSelectDifficulty={(difficulty: DifficultyLevel) => {
            audioRef.current?.playClick();
            updateSettings({ ...settings, difficulty });
          }}
          onPlay={handlePlay}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenSettings={handleOpenSettings}
          onOpenHowToPlay={() => {
            audioRef.current?.playClick();
            setActiveModal('howto');
          }}
          onOpenStats={() => {
            audioRef.current?.playClick();
            setActiveModal('stats');
          }}
        />
      )}

      {/* Single-Player Active Gameplay HUD */}
      {mpPhase === 'idle' && (screen === 'playing' || screen === 'paused') && (
        <HudOverlay
          hud={hud}
          onSteerLeft={() => {
            audioRef.current?.unlock();
            engineRef.current?.steerLeft();
          }}
          onSteerRight={() => {
            audioRef.current?.unlock();
            engineRef.current?.steerRight();
          }}
          onOpenSettings={handleOpenSettings}
          onPause={handlePause}
          onFinishPractice={() => {
            audioRef.current?.playClick();
            engineRef.current?.finishPracticeNow();
          }}
        />
      )}

      {/* Online Multiplayer Live Race HUD */}
      {mpPhase === 'racing' && mpRoom && mpLocalPlayerId && (
        <MultiplayerHud
          room={mpRoom}
          localPlayerId={mpLocalPlayerId}
          localLane={mpLocalLane}
          hasSubmitted={mpHasSubmitted}
          submittedLane={mpSubmittedLane}
          waitingForOpponent={mpWaitingForOpponent}
          countdownDisplay={mpCountdownDisplay}
          roundTimeRemainingSec={mpRoundTimeLeft}
          lastRoundResult={mpLastRoundResult}
          opponentDisconnectedNotice={mpOppDisconnectNotice}
          visualFrame={mpVisualFrame}
          onSteerLeft={() => {
            audioRef.current?.unlock();
            handleMpSteer(-1);
          }}
          onSteerRight={() => {
            audioRef.current?.unlock();
            handleMpSteer(1);
          }}
          onSubmitAnswer={() => {
            audioRef.current?.unlock();
            handleMpSubmitAnswer();
          }}
          onOpenSettings={handleOpenSettings}
          onLeaveRace={handleMpLeave}
        />
      )}

      {/* Multiplayer Lobby Modal */}
      {activeModal === 'mp_lobby' && (
        <MultiplayerLobbyModal
          connectionStatus={mpConnStatus}
          connectionError={mpConnError}
          serverUrl={mpClientRef.current?.getServerUrl() ?? 'http://localhost:3001'}
          room={mpRoom}
          localPlayerId={mpLocalPlayerId}
          localSlot={mpLocalSlot}
          displayName={mpDisplayName}
          difficulty={mpDifficulty}
          errorMessage={mpError}
          onDisplayNameChange={setMpDisplayName}
          onDifficultyChange={(d) => {
            audioRef.current?.playClick();
            setMpDifficulty(d);
          }}
          onCreateRoom={handleMpCreateRoom}
          onJoinRoom={handleMpJoinRoom}
          onToggleReady={(ready) => {
            audioRef.current?.playClick();
            mpClientRef.current?.setReady(ready);
          }}
          onLeaveRoom={handleMpLeave}
          onClose={handleMpLeave}
        />
      )}

      {/* Multiplayer Results Modal */}
      {mpPhase === 'results' && mpResults && mpLocalPlayerId && activeModal === 'none' && (
        <MultiplayerResultsModal
          results={mpResults}
          localPlayerId={mpLocalPlayerId}
          rematchStatePlayers={mpRoom?.players ?? mpResults.players}
          onRequestRematch={() => {
            audioRef.current?.playClick();
            mpClientRef.current?.requestRematch();
          }}
          onMainMenu={handleMpLeave}
        />
      )}

      {/* Single-Player Pause Modal */}
      {mpPhase === 'idle' && screen === 'paused' && activeModal === 'none' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleRestart}
          onOpenSettings={handleOpenSettings}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Single-Player Results Modal */}
      {mpPhase === 'idle' && screen === 'results' && results && activeModal === 'none' && (
        <ResultsModal
          results={results}
          onPlayAgain={handleRestart}
          onMainMenu={handleMainMenu}
        />
      )}

      {/* Settings Modal */}
      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={handleCloseSettings}
        />
      )}

      {/* How To Play Modal */}
      {activeModal === 'howto' && (
        <HowToPlayModal
          onClose={() => {
            audioRef.current?.playClick();
            setActiveModal('none');
          }}
        />
      )}

      {/* Stats Modal */}
      {activeModal === 'stats' && (
        <StatsModal
          stats={stats}
          onReset={() => {
            audioRef.current?.playClick();
            setStats(clearStats());
          }}
          onClose={() => {
            audioRef.current?.playClick();
            setActiveModal('none');
          }}
        />
      )}
    </div>
  );
};

export default App;
