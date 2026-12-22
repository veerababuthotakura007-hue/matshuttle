import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { RaceFinishedPayload } from '../game/multiplayer';
import { CrownIcon } from './Icons';

interface MultiplayerResultsModalProps {
  results: RaceFinishedPayload;
  localPlayerId: string;
  rematchStatePlayers: { playerId: string; displayName: string; rematchRequested: boolean }[];
  onRequestRematch: () => void;
  onMainMenu: () => void;
}

export const MultiplayerResultsModal: React.FC<MultiplayerResultsModalProps> = ({
  results,
  localPlayerId,
  rematchStatePlayers,
  onRequestRematch,
  onMainMenu,
}) => {
  const isWinner = results.winnerPlayerId === localPlayerId;
  const isTie = results.reason === 'tie';
  const winner = results.players.find((p) => p.playerId === results.winnerPlayerId);

  const meRematch = rematchStatePlayers.find((p) => p.playerId === localPlayerId)?.rematchRequested;
  const otherRematch = rematchStatePlayers.find((p) => p.playerId !== localPlayerId);

  return (
    <div className="overlay-backdrop">
      <div className="panel-card" style={{ width: 'min(660px, 100%)', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4 }}>
          <CrownIcon className="w-20 h-14" />
        </div>
        <h2 className="panel-title" style={{ fontSize: '2.1rem', marginBottom: 4 }}>
          {isTie ? 'Photo Finish Tie!' : isWinner ? 'Victory!' : 'Race Finished'}
        </h2>
        <div style={{ color: '#ffcf7c', fontSize: '0.94rem', fontWeight: 700, marginBottom: 16 }}>
          {results.reason === 'forfeit'
            ? `${winner?.displayName ?? 'Player'} won by opponent forfeit`
            : isTie
              ? `Exact tie in ${results.durationSeconds}s!`
              : `${winner?.displayName ?? 'Winner'} crossed the finish line first in ${results.durationSeconds}s!`}
        </div>

        {/* Comparative Player Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 12,
            marginBottom: 18,
          }}
        >
          {results.players.map((p) => {
            const total = p.correctAnswers + p.incorrectAnswers + p.timeouts;
            const acc = total > 0 ? Math.round((p.correctAnswers / total) * 100) : 0;
            const won = p.playerId === results.winnerPlayerId;
            const isMe = p.playerId === localPlayerId;
            return (
              <div
                key={p.playerId}
                style={{
                  background: 'rgba(28, 11, 5, 0.82)',
                  border: `2px solid ${won ? '#eeff55' : p.slot === 1 ? '#ff9838' : '#ff5238'}`,
                  borderRadius: 18,
                  padding: '14px 16px',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 800, color: p.slot === 1 ? '#ffa242' : '#ff5d42' }}>
                    PLAYER {p.slot} {isMe ? '(YOU)' : ''}
                  </span>
                  {won && (
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#eeff55', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <Trophy size={12} /> WINNER
                    </span>
                  )}
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.28rem', color: '#fff6da', marginBottom: 10 }}>
                  {p.displayName}
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'italic', fontSize: '1.9rem', fontWeight: 800, color: '#ffe57a', marginBottom: 10 }}>
                  {p.score.toLocaleString()} <span style={{ fontSize: '0.8rem', fontStyle: 'normal', color: '#e6a86a' }}>PTS</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.82rem', color: '#ffebd0' }}>
                  <div>Max Speed: <strong>{p.maxSpeed}</strong></div>
                  <div>Accuracy: <strong>{acc}%</strong></div>
                  <div>Correct: <strong style={{ color: '#a8ff56' }}>{p.correctAnswers}</strong></div>
                  <div>Wrong: <strong style={{ color: '#ff7d6b' }}>{p.incorrectAnswers}</strong></div>
                  <div>Avg Time: <strong>{p.avgResponseTimeSec}s</strong></div>
                  <div>Best Streak: <strong>{p.bestStreak}x</strong></div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Rematch Status Banner */}
        {(meRematch || otherRematch?.rematchRequested) && (
          <div
            style={{
              marginBottom: 14,
              padding: '8px 14px',
              borderRadius: 12,
              background: 'rgba(130, 74, 14, 0.55)',
              border: '1px solid rgba(255, 224, 96, 0.65)',
              fontSize: '0.86rem',
              fontWeight: 700,
              color: '#fff0a8',
            }}
          >
            {meRematch && !otherRematch?.rematchRequested
              ? `REMATCH REQUESTED — WAITING FOR ${otherRematch?.displayName.toUpperCase() ?? 'OPPONENT'}...`
              : `${otherRematch?.displayName.toUpperCase() ?? 'OPPONENT'} WANTS A REMATCH!`}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={onMainMenu}>
            <Home size={18} />
            Main Menu
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={Boolean(meRematch)}
            style={{ opacity: meRematch ? 0.65 : 1 }}
            onClick={onRequestRematch}
          >
            <RotateCcw size={18} />
            {meRematch ? 'Waiting...' : 'Rematch'}
          </button>
        </div>
      </div>
    </div>
  );
};
