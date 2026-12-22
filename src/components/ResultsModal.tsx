import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { DIFFICULTY_LABELS, MODE_CONFIG, RaceResults } from '../types/game';
import { CrownIcon } from './Icons';

interface ResultsModalProps {
  results: RaceResults;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  results,
  onPlayAgain,
  onMainMenu,
}) => (
  <div className="overlay-backdrop">
    <div className="panel-card" style={{ textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 6 }}>
        <CrownIcon className="w-20 h-14" />
      </div>
      <h2 className="panel-title" style={{ fontSize: '2rem', marginBottom: 4 }}>
        {results.completedTarget ? 'Race Complete!' : 'Session Summary'}
      </h2>
      <div style={{ color: '#ffcf7c', fontSize: '0.9rem', fontWeight: 700, marginBottom: 14 }}>
        {MODE_CONFIG[results.mode].label} • {DIFFICULTY_LABELS[results.difficulty].name}
        {results.isNewBestScore && (
          <span
            style={{
              marginLeft: 10,
              padding: '3px 10px',
              borderRadius: 999,
              background: '#eaff40',
              color: '#2b1604',
              fontSize: '0.78rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Trophy size={12} /> NEW BEST
          </span>
        )}
      </div>

      {/* Big Score */}
      <div
        style={{
          fontFamily: 'var(--font-display)',
          fontStyle: 'italic',
          fontSize: '3.1rem',
          fontWeight: 800,
          color: '#fff4a8',
          textShadow: '0 4px 18px rgba(255, 165, 38, 0.55)',
          marginBottom: 18,
          lineHeight: 1,
        }}
      >
        {results.finalScore.toLocaleString()}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 10,
          marginBottom: 20,
        }}
      >
        <div className="stat-tile">
          <div className="stat-tile-value">{results.maxSpeed}</div>
          <div className="stat-tile-label">Max Speed</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{results.accuracyPercent}%</div>
          <div className="stat-tile-label">Accuracy</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{results.bestStreak}x</div>
          <div className="stat-tile-label">Best Streak</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value" style={{ color: '#a8ff56' }}>
            {results.correctAnswers}
          </div>
          <div className="stat-tile-label">Correct</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value" style={{ color: '#ff7d6b' }}>
            {results.incorrectAnswers}
          </div>
          <div className="stat-tile-label">Incorrect</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{results.avgResponseTimeSec}s</div>
          <div className="stat-tile-label">Avg Time</div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button type="button" className="secondary-btn" onClick={onMainMenu}>
          <Home size={18} />
          Main Menu
        </button>
        <button type="button" className="primary-btn" onClick={onPlayAgain}>
          <RotateCcw size={18} />
          Play Again
        </button>
      </div>
    </div>
  </div>
);
