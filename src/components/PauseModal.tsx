import React from 'react';
import { Home, Play, RotateCcw, Settings } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}) => (
  <div className="overlay-backdrop">
    <div className="panel-card" style={{ maxWidth: 400, textAlign: 'center' }}>
      <h2 className="panel-title" style={{ marginBottom: 6 }}>
        Race Paused
      </h2>
      <p style={{ color: '#ffcb8a', fontSize: '0.92rem', marginBottom: 20 }}>
        Take a breath — your ship is holding orbit.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
        <button type="button" className="primary-btn" onClick={onResume}>
          <Play size={18} fill="currentColor" />
          Resume Race
        </button>
        <button type="button" className="secondary-btn" onClick={onRestart}>
          <RotateCcw size={18} />
          Restart
        </button>
        <button type="button" className="secondary-btn" onClick={onOpenSettings}>
          <Settings size={18} />
          Settings
        </button>
        <button type="button" className="secondary-btn" onClick={onMainMenu}>
          <Home size={18} />
          Main Menu
        </button>
      </div>
    </div>
  </div>
);
