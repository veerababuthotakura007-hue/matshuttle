import React, { useState } from 'react';
import { Check, Copy, Loader2, LogIn, Plus, Radio, Wifi, WifiOff, X } from 'lucide-react';
import { DIFFICULTY_LABELS, DifficultyLevel } from '../types/game';
import {
  MultiplayerConnectionStatus,
  PlayerSlot,
  RoomSnapshot,
} from '../game/multiplayer';

interface MultiplayerLobbyModalProps {
  connectionStatus: MultiplayerConnectionStatus;
  connectionError: string | null;
  serverUrl: string;
  room: RoomSnapshot | null;
  localPlayerId: string | null;
  localSlot: PlayerSlot | null;
  displayName: string;
  difficulty: DifficultyLevel;
  errorMessage: string | null;
  onDisplayNameChange: (name: string) => void;
  onDifficultyChange: (d: DifficultyLevel) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onToggleReady: (ready: boolean) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

const DIFFICULTIES: DifficultyLevel[] = [1, 2, 3, 4];

export const MultiplayerLobbyModal: React.FC<MultiplayerLobbyModalProps> = ({
  connectionStatus,
  connectionError,
  serverUrl,
  room,
  localPlayerId,
  localSlot,
  displayName,
  difficulty,
  errorMessage,
  onDisplayNameChange,
  onDifficultyChange,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onLeaveRoom,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for non-secure contexts
      setCopied(false);
    }
  };

  const statusBadgeColor =
    connectionStatus === 'connected'
      ? '#a8ff4a'
      : connectionStatus === 'connecting' || connectionStatus === 'reconnecting'
        ? '#ffd85c'
        : '#ff6452';

  // --- Inside Active Room Lobby ---
  if (room) {
    const p1 = room.players.find((p) => p.slot === 1);
    const p2 = room.players.find((p) => p.slot === 2);
    const me = room.players.find((p) => p.playerId === localPlayerId);
    const canReady = room.players.length === 2 && room.players.every((p) => p.connected);

    const renderSlotCard = (slot: PlayerSlot, p: typeof p1) => {
      const isMe = p?.playerId === localPlayerId;
      const accent = slot === 1 ? '#ff9f38' : '#ff553a';
      return (
        <div
          key={slot}
          style={{
            flex: 1,
            minWidth: 200,
            background: p
              ? `linear-gradient(180deg, rgba(72, 28, 12, 0.88), rgba(34, 12, 5, 0.92))`
              : 'rgba(26, 10, 4, 0.65)',
            border: `2px solid ${p ? (p.ready ? '#b8ff45' : accent) : 'rgba(255, 195, 110, 0.25)'}`,
            borderRadius: 18,
            padding: '14px 16px',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 800,
                letterSpacing: '0.12em',
                color: accent,
                textTransform: 'uppercase',
              }}
            >
              Player {slot} {isMe ? '(You)' : ''}
            </span>
            {p ? (
              p.connected ? (
                <Wifi size={14} color="#a8ff4a" />
              ) : (
                <WifiOff size={14} color="#ff6052" />
              )
            ) : null}
          </div>

          {p ? (
            <>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '1.2rem',
                  color: '#fff5d4',
                  marginBottom: 8,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {p.displayName}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 999,
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  background: !p.connected
                    ? 'rgba(145, 28, 20, 0.7)'
                    : p.ready
                      ? 'rgba(62, 130, 22, 0.85)'
                      : 'rgba(110, 52, 18, 0.75)',
                  color: !p.connected ? '#ffb4ab' : p.ready ? '#e6ff8a' : '#ffdca2',
                  border: `1px solid ${!p.connected ? '#ff6b5c' : p.ready ? '#b8ff45' : 'rgba(255, 198, 108, 0.4)'}`,
                }}
              >
                {!p.connected
                  ? 'DISCONNECTED'
                  : p.ready
                    ? 'READY'
                    : room.players.length < 2
                      ? 'WAITING FOR OPPONENT'
                      : 'NOT READY'}
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#cfa074', fontSize: '0.92rem', paddingTop: 6 }}>
              <Loader2 size={16} className="spin-icon" />
              Waiting for player...
            </div>
          )}
        </div>
      );
    };

    return (
      <div className="overlay-backdrop">
        <div className="panel-card" style={{ width: 'min(620px, 100%)', textAlign: 'center' }}>
          <div className="panel-header">
            <h2 className="panel-title">Online Room</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', fontWeight: 700, color: '#ffdfad' }}>
              <Radio size={14} color={statusBadgeColor} />
              LVL {room.difficulty} • {(room.raceDistanceMeters / 1000).toFixed(1)} km
            </div>
          </div>

          {/* Prominent Room Code Box */}
          <div
            style={{
              background: 'linear-gradient(180deg, rgba(112, 42, 10, 0.75), rgba(52, 18, 6, 0.88))',
              border: '2px solid #ffe066',
              borderRadius: 20,
              padding: '14px 18px',
              marginBottom: 16,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ textAlign: 'left' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.16em', color: '#ffcf74' }}>
                ROOM CODE
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: '2.15rem',
                  letterSpacing: '0.2em',
                  color: '#fff7a8',
                  lineHeight: 1.1,
                }}
              >
                {room.roomCode}
              </div>
            </div>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => void handleCopyCode(room.roomCode)}
              style={{ borderColor: copied ? '#a8ff4a' : undefined, color: copied ? '#e4ff94' : undefined }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
          </div>

          {/* Two Player Cards */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
            {renderSlotCard(1, p1)}
            {renderSlotCard(2, p2)}
          </div>

          {errorMessage && (
            <div className="mp-error-banner" style={{ marginBottom: 14 }}>
              {errorMessage}
            </div>
          )}

          <div style={{ fontSize: '0.84rem', color: '#f2c48c', marginBottom: 16 }}>
            {room.status === 'countdown'
              ? 'Both pilots ready — launching race!'
              : room.players.length < 2
                ? 'Share this 6-character code with a friend on another device or browser tab.'
                : 'Press Ready when both pilots are set!'}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="secondary-btn" onClick={onLeaveRoom}>
              {localSlot === 1 && room.players.length < 2 ? 'Cancel Room' : 'Leave Room'}
            </button>

            <button
              type="button"
              className="primary-btn"
              disabled={!canReady || room.status === 'countdown'}
              style={{
                opacity: !canReady || room.status === 'countdown' ? 0.5 : 1,
                background: me?.ready
                  ? 'linear-gradient(180deg, #5da828, #387012)'
                  : undefined,
              }}
              onClick={() => onToggleReady(!me?.ready)}
            >
              {me?.ready ? 'Cancel Ready' : 'Ready to Race'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Create / Join Entry View ---
  return (
    <div className="overlay-backdrop">
      <div className="panel-card" style={{ width: 'min(620px, 100%)' }}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Online Multiplayer</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: '#f5be7c', marginTop: 2 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: statusBadgeColor,
                  display: 'inline-block',
                }}
              />
              {connectionStatus === 'connected'
                ? 'Connected to Race Server'
                : connectionStatus === 'connecting'
                  ? 'Connecting to Race Server...'
                  : connectionStatus === 'reconnecting'
                    ? 'Reconnecting...'
                    : 'Server Offline / Standby'}
            </div>
          </div>
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '7px 10px', borderRadius: 12 }}
            onClick={onClose}
            aria-label="Close Multiplayer Lobby"
          >
            <X size={20} />
          </button>
        </div>

        {/* Pilot Name */}
        <div style={{ marginBottom: 16 }}>
          <label
            htmlFor="mp-display-name"
            style={{
              display: 'block',
              fontSize: '0.76rem',
              fontWeight: 800,
              letterSpacing: '0.12em',
              color: '#ffcf74',
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            Your Pilot Name
          </label>
          <input
            id="mp-display-name"
            type="text"
            className="mp-input"
            maxLength={18}
            spellCheck={false}
            autoComplete="off"
            placeholder="Enter callsign (e.g. NovaPilot)"
            value={displayName}
            onChange={(e) => onDisplayNameChange(e.target.value)}
          />
        </div>

        {(errorMessage || connectionError) && (
          <div className="mp-error-banner" style={{ marginBottom: 14 }}>
            {errorMessage || connectionError}
            {serverUrl && (
              <div style={{ fontSize: '0.74rem', marginTop: 4, opacity: 0.85 }}>
                Server target: {serverUrl}
              </div>
            )}
          </div>
        )}

        {/* Two Cards: Create Room | Join Room */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
          {/* Create Room */}
          <div className="mp-action-card">
            <div className="mp-action-title">Create Room</div>
            <p className="mp-action-desc">
              Host a private 2-player race and share your 6-character code.
            </p>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#ffcf74', marginBottom: 6 }}>
                MATH LEVEL — {DIFFICULTY_LABELS[difficulty].name}
              </div>
              <div className="chip-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                {DIFFICULTIES.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`chip-btn ${difficulty === lvl ? 'active' : ''}`}
                    style={{ padding: '6px 4px', fontSize: '0.76rem' }}
                    onClick={() => onDifficultyChange(lvl)}
                  >
                    L{lvl}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="primary-btn" style={{ width: '100%' }} onClick={onCreateRoom}>
              <Plus size={18} />
              Create Room
            </button>
          </div>

          {/* Join Room */}
          <div className="mp-action-card">
            <div className="mp-action-title">Join Room</div>
            <p className="mp-action-desc">
              Enter your rival&apos;s 6-character room code to connect live.
            </p>
            <input
              type="text"
              className="mp-input mp-code-input"
              maxLength={6}
              spellCheck={false}
              autoComplete="off"
              placeholder="X7K92P"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && joinCode.length === 6) {
                  onJoinRoom(joinCode);
                }
              }}
              style={{ marginBottom: 12 }}
            />
            <button
              type="button"
              className="primary-btn"
              style={{ width: '100%' }}
              onClick={() => onJoinRoom(joinCode)}
            >
              <LogIn size={18} />
              Join Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
