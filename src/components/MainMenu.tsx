import React from 'react';
import { BarChart3, HelpCircle, Play, Sparkles, Users } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  DifficultyLevel,
  GameMode,
  GameSettings,
  MODE_CONFIG,
} from '../types/game';
import { GearIcon } from './Icons';

interface MainMenuProps {
  settings: GameSettings;
  bestScore: number;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: DifficultyLevel) => void;
  onPlay: (mode?: GameMode) => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onOpenStats: () => void;
}

const MODES: GameMode[] = ['solo', 'time', 'distance', 'practice'];
const DIFFICULTIES: DifficultyLevel[] = [1, 2, 3, 4];

export const MainMenu: React.FC<MainMenuProps> = ({
  settings,
  bestScore,
  onSelectMode,
  onSelectDifficulty,
  onPlay,
  onOpenMultiplayer,
  onOpenSettings,
  onOpenHowToPlay,
  onOpenStats,
}) => {
  return (
    <div className="menu-overlay">
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <button
          type="button"
          className="arcade-btn"
          style={{ width: 62, height: 62, borderRadius: 19 }}
          onClick={onOpenSettings}
          aria-label="Settings"
          title="Settings"
        >
          <GearIcon className="w-8 h-8" />
        </button>

        <div style={{ textAlign: 'center', flex: 1 }}>
          <h1 className="logo-title">MathSpace Racing</h1>
          <div className="logo-tagline">Think Fast. Fly Faster.</div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '10px 12px', borderRadius: 15 }}
            onClick={onOpenStats}
            aria-label="Player Statistics"
            title="Statistics"
          >
            <BarChart3 size={20} />
          </button>
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '10px 12px', borderRadius: 15 }}
            onClick={onOpenHowToPlay}
            aria-label="How to Play"
            title="How to Play"
          >
            <HelpCircle size={20} />
          </button>
        </div>
      </div>

      {/* Bottom Launch Dock — keeps the 3D spaceship & glowing track wide open in the center! */}
      <div
        className="menu-panel-bottom"
        style={{
          width: 'min(740px, 100%)',
          margin: '0 auto',
          background: 'linear-gradient(180deg, rgba(58, 22, 9, 0.72), rgba(30, 11, 5, 0.88))',
          border: '2px solid rgba(255, 198, 92, 0.55)',
          borderRadius: 24,
          padding: '16px 20px',
          backdropFilter: 'blur(8px)',
          boxShadow: '0 18px 44px rgba(15, 4, 2, 0.65)',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 14,
            marginBottom: 14,
          }}
        >
          {/* Mode selector */}
          <div>
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                color: '#ffcf7a',
                marginBottom: 6,
                textTransform: 'uppercase',
              }}
            >
              Game Mode
            </div>
            <div className="chip-grid">
              {MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip-btn ${settings.mode === m ? 'active' : ''}`}
                  onClick={() => onSelectMode(m)}
                >
                  {MODE_CONFIG[m].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty selector */}
          <div>
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 700,
                letterSpacing: '0.12em',
                color: '#ffcf7a',
                marginBottom: 6,
                textTransform: 'uppercase',
              }}
            >
              Math Level — {DIFFICULTY_LABELS[settings.difficulty].name}
            </div>
            <div className="chip-grid">
              {DIFFICULTIES.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`chip-btn ${settings.difficulty === lvl ? 'active' : ''}`}
                  onClick={() => onSelectDifficulty(lvl)}
                  title={DIFFICULTY_LABELS[lvl].subtitle}
                >
                  LVL {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mode subtitle + CTA row */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ fontSize: '0.88rem', color: '#ffdfad', fontWeight: 600 }}>
            {MODE_CONFIG[settings.mode].description}
            {bestScore > 0 && (
              <span style={{ color: '#eeff78', marginLeft: 10 }}>
                Best: {bestScore.toLocaleString()}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              type="button"
              className="secondary-btn"
              onClick={onOpenMultiplayer}
              style={{
                borderColor: '#ffe066',
                color: '#fff4a8',
                background: 'linear-gradient(180deg, rgba(168, 62, 18, 0.85), rgba(98, 28, 8, 0.9))',
              }}
            >
              <Users size={18} />
              Online 2P
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => onPlay('practice')}
            >
              <Sparkles size={17} />
              Practice
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => onPlay(settings.mode)}
            >
              <Play size={20} fill="currentColor" />
              Play Race
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
