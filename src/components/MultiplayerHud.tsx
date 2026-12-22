import React from 'react';
import { CheckCircle2, Clock, Flag, LogOut, WifiOff, Zap } from 'lucide-react';
import { LaneIndex } from '../types/game';
import {
  MultiplayerPlayerState,
  RoomSnapshot,
  RoundResultPayload,
} from '../game/multiplayer';
import { MultiplayerVisualFrame } from '../game/scene/gameEngine';
import { ArcadeArrowIcon, CrownIcon, GearIcon, TurboIcon } from './Icons';

interface MultiplayerHudProps {
  room: RoomSnapshot;
  localPlayerId: string;
  localLane: LaneIndex;
  hasSubmitted: boolean;
  submittedLane: LaneIndex | null;
  waitingForOpponent: boolean;
  countdownDisplay: string | null;
  roundTimeRemainingSec: number;
  lastRoundResult: RoundResultPayload | null;
  opponentDisconnectedNotice: string | null;
  visualFrame: MultiplayerVisualFrame;
  onSteerLeft: () => void;
  onSteerRight: () => void;
  onSubmitAnswer: () => void;
  onOpenSettings: () => void;
  onLeaveRace: () => void;
}

export const MultiplayerHud: React.FC<MultiplayerHudProps> = ({
  room,
  localPlayerId,
  localLane,
  hasSubmitted,
  submittedLane,
  waitingForOpponent,
  countdownDisplay,
  roundTimeRemainingSec,
  lastRoundResult,
  opponentDisconnectedNotice,
  visualFrame,
  onSteerLeft,
  onSteerRight,
  onSubmitAnswer,
  onOpenSettings,
  onLeaveRace,
}) => {
  const me = room.players.find((p) => p.playerId === localPlayerId);
  const opponent = room.players.find((p) => p.playerId !== localPlayerId);
  const p1 = room.players.find((p) => p.slot === 1);
  const p2 = room.players.find((p) => p.slot === 2);

  const distDiff = (me?.distanceMeters ?? 0) - (opponent?.distanceMeters ?? 0);
  const leadLabel =
    !opponent
      ? 'RACING'
      : distDiff > 6
        ? 'YOU ARE LEADING!'
        : distDiff < -6
          ? 'OPPONENT IS AHEAD!'
          : 'NECK AND NECK!';

  const myOutcome = lastRoundResult?.outcomes.find((o) => o.playerId === localPlayerId);
  const laneNumberLabel = localLane === 0 ? 'LEFT' : localLane === 1 ? 'MIDDLE' : 'RIGHT';
  const currentOptionValue = room.currentRound?.options[localLane];

  const renderPlayerCard = (p: MultiplayerPlayerState | undefined, slot: 1 | 2) => {
    const isMe = p?.playerId === localPlayerId;
    const accent = slot === 1 ? '#ff9f38' : '#ff553a';
    return (
      <div className="mp-hud-player" style={{ borderColor: isMe ? '#ffe26a' : 'rgba(255,180,100,0.38)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                flexShrink: 0,
                background: p?.connected ? '#a8ff4a' : '#ff5544',
              }}
            />
            <span className="mp-hud-name" style={{ color: accent }}>
              P{slot} {p?.displayName ?? '—'} {isMe ? '• YOU' : ''}
            </span>
          </div>
          <span className="mp-hud-metrics">
            {p?.speed ?? 0} km/h · {p?.score ?? 0} pts
          </span>
        </div>
        <div className="mp-progress-track">
          <div
            className="mp-progress-fill"
            style={{
              width: `${p?.progressPercent ?? 0}%`,
              background:
                slot === 1
                  ? 'linear-gradient(90deg, #ff7a1c, #ffe35c)'
                  : 'linear-gradient(90deg, #d92d1e, #ff9955)',
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Top-Left Settings Button */}
      <button
        type="button"
        className="arcade-btn hud-gear-btn"
        onClick={onOpenSettings}
        aria-label="Open Settings"
        title="Settings"
      >
        <GearIcon className="w-9 h-9" />
      </button>

      {/* Top-Center Compact Live Two-Player Panel */}
      <div className="mp-hud-top-panel">
        <div className="mp-hud-players-row">
          {renderPlayerCard(p1, 1)}
          {renderPlayerCard(p2, 2)}
        </div>
        <div className="mp-hud-status-strip">
          <span
            className="mp-lead-badge"
            style={{
              color: distDiff > 6 ? '#c8ff5c' : distDiff < -6 ? '#ff8b78' : '#ffe885',
            }}
          >
            <Flag size={12} />
            {leadLabel}
          </span>
          {room.currentRound && (
            <span className="mp-timer-badge">
              <Clock size={12} />
              {roundTimeRemainingSec.toFixed(1)}s
            </span>
          )}
          <span className="mp-room-badge">#{room.roomCode}</span>
        </div>
      </div>

      {/* Top-Right Leave Room Button */}
      <div className="hud-top-right">
        <button
          type="button"
          className="hud-pause-mini"
          onClick={onLeaveRace}
          title="Leave Race"
          aria-label="Leave Race"
        >
          <LogOut size={18} />
        </button>
      </div>

      {/* Opponent Disconnected Banner */}
      {opponentDisconnectedNotice && (
        <div className="mp-disconnect-banner">
          <WifiOff size={16} />
          <span>{opponentDisconnectedNotice}</span>
        </div>
      )}

      {/* Synchronized Countdown Overlay (3, 2, 1, GO!) */}
      {countdownDisplay && (
        <div className="mp-countdown-overlay">
          <div className="mp-countdown-number">{countdownDisplay}</div>
          <div className="mp-countdown-sub">
            {countdownDisplay === 'GO!' ? 'FLY FASTER!' : 'GET READY'}
          </div>
        </div>
      )}

      {/* Floating Round Result Feedback */}
      {lastRoundResult && myOutcome && !countdownDisplay && (
        <div
          key={`${lastRoundResult.roundId}-${lastRoundResult.questionId}`}
          className={`hud-feedback ${
            myOutcome.turboTriggered
              ? 'hud-feedback-turbo'
              : myOutcome.correct
                ? 'hud-feedback-correct'
                : 'hud-feedback-wrong'
          }`}
          style={{ top: '22%' }}
        >
          <div className="hud-feedback-title">
            {myOutcome.turboTriggered
              ? 'TURBO BOOST!'
              : myOutcome.timedOut
                ? `TIME UP! Answer: ${lastRoundResult.correctAnswer}`
                : myOutcome.correct
                  ? `CORRECT! ${myOutcome.speedDelta >= 0 ? `+${myOutcome.speedDelta}` : myOutcome.speedDelta} KM/H`
                  : `WRONG! Answer: ${lastRoundResult.correctAnswer}`}
          </div>
          <div className="hud-feedback-sub">
            {myOutcome.responseTimeSec !== null ? `${myOutcome.responseTimeSec}s · ` : ''}
            {myOutcome.scoreDelta >= 0 ? `+${myOutcome.scoreDelta}` : myOutcome.scoreDelta} PTS
          </div>
        </div>
      )}

      {/* Upper-Middle Shared Math Question */}
      {room.currentRound && !countdownDisplay && visualFrame.questionScreenPos.visible && (
        <div
          className="hud-question"
          style={{
            left: `${visualFrame.questionScreenPos.x * 100}%`,
            top: `${visualFrame.questionScreenPos.y * 100}%`,
            transform: `translate(-50%, -100%) scale(${visualFrame.questionScreenPos.scale.toFixed(3)})`,
          }}
        >
          {room.currentRound.prompt}
        </div>
      )}

      {/* Floating Spaceship Name Tags */}
      {me && visualFrame.localLabelPos.visible && (
        <div
          className="mp-ship-tag mp-ship-tag-local"
          style={{
            left: `${visualFrame.localLabelPos.x * 100}%`,
            top: `${visualFrame.localLabelPos.y * 100}%`,
          }}
        >
          P{me.slot} YOU
        </div>
      )}
      {opponent && visualFrame.opponentLabelPos.visible && (
        <div
          className="mp-ship-tag mp-ship-tag-opp"
          style={{
            left: `${visualFrame.opponentLabelPos.x * 100}%`,
            top: `${visualFrame.opponentLabelPos.y * 100}%`,
            opacity: opponent.connected ? 0.95 : 0.45,
          }}
        >
          P{opponent.slot} {opponent.displayName}
        </div>
      )}

      {/* Mid-Left & Mid-Right Steer Arrow Buttons */}
      <button
        type="button"
        className="arcade-btn hud-steer-btn hud-steer-left"
        onPointerDown={(e) => {
          e.preventDefault();
          onSteerLeft();
        }}
        aria-label="Steer Left"
      >
        <ArcadeArrowIcon direction="left" className="w-12 h-12" />
      </button>

      <button
        type="button"
        className="arcade-btn hud-steer-btn hud-steer-right"
        onPointerDown={(e) => {
          e.preventDefault();
          onSteerRight();
        }}
        aria-label="Steer Right"
      >
        <ArcadeArrowIcon direction="right" className="w-12 h-12" />
      </button>

      {/* Bottom-Center Lock-In / Waiting Indicator */}
      {room.status === 'racing' && room.currentRound && !countdownDisplay && (
        <div className="mp-submit-dock">
          {hasSubmitted ? (
            <div className="mp-submitted-pill">
              <CheckCircle2 size={18} color="#b8ff4a" />
              <span>
                ANSWER SUBMITTED ({submittedLane !== null ? room.currentRound.options[submittedLane] : ''})
                {waitingForOpponent ? ' — WAITING FOR OPPONENT...' : ''}
              </span>
            </div>
          ) : (
            <button
              type="button"
              className="primary-btn mp-submit-btn"
              onClick={onSubmitAnswer}
            >
              <Zap size={18} fill="currentColor" />
              LOCK IN {currentOptionValue !== undefined ? currentOptionValue : laneNumberLabel}
              <span className="mp-key-hint">SPACE</span>
            </button>
          )}
        </div>
      )}

      {/* Lower-Left Speed Indicator */}
      <div className="hud-stat hud-stat-left">
        <TurboIcon className="hud-stat-icon w-16 h-14" />
        <span className="hud-stat-text">Speed: {me?.speed ?? 120}</span>
      </div>

      {/* Lower-Right Score Indicator */}
      <div className="hud-stat hud-stat-right">
        <CrownIcon className="hud-stat-icon w-16 h-12" />
        <span className="hud-stat-text">Score: {me?.score ?? 0}</span>
      </div>
    </>
  );
};
