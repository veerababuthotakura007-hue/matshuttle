import React from 'react';
import { Trash2, X } from 'lucide-react';
import { PlayerStats } from '../types/game';

interface StatsModalProps {
  stats: PlayerStats;
  onReset: () => void;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ stats, onReset, onClose }) => {
  const totalAnswered = stats.totalCorrect + stats.totalIncorrect;
  const accuracy = totalAnswered > 0 ? Math.round((stats.totalCorrect / totalAnswered) * 100) : 0;

  return (
    <div className="overlay-backdrop">
      <div className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Pilot Stats</h2>
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '7px 10px', borderRadius: 12 }}
            onClick={onClose}
            aria-label="Close Statistics"
          >
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
          <div className="stat-tile">
            <div className="stat-tile-value">{stats.bestScore.toLocaleString()}</div>
            <div className="stat-tile-label">Best Score</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value">{stats.highestSpeed}</div>
            <div className="stat-tile-label">Top Speed</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value">{stats.bestStreak}x</div>
            <div className="stat-tile-label">Best Streak</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value">{stats.totalRaces}</div>
            <div className="stat-tile-label">Races Flown</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value">{accuracy}%</div>
            <div className="stat-tile-label">Accuracy</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value">{stats.totalDistanceKm} km</div>
            <div className="stat-tile-label">Distance</div>
          </div>
        </div>

        <div style={{ marginTop: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={onReset}
            style={{ fontSize: '0.84rem', padding: '9px 14px' }}
          >
            <Trash2 size={15} />
            Reset Stats
          </button>
          <button type="button" className="primary-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
