import React from 'react';
import { Maximize2, Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const QUALITIES: GraphicsQuality[] = ['low', 'medium', 'high'];

export const SettingsModal: React.FC<SettingsModalProps> = ({ settings, onChange, onClose }) => {
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in some browsers/iframes
    }
  };

  return (
    <div className="overlay-backdrop">
      <div className="panel-card">
        <div className="panel-header">
          <h2 className="panel-title">Settings</h2>
          <button
            type="button"
            className="secondary-btn"
            style={{ padding: '7px 10px', borderRadius: 12 }}
            onClick={onClose}
            aria-label="Close Settings"
          >
            <X size={20} />
          </button>
        </div>

        {/* Music */}
        <div className="setting-row">
          <span className="setting-label">Music</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className={`chip-btn ${settings.musicEnabled ? 'active' : ''}`}
              style={{ minWidth: 74, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={() => onChange({ ...settings, musicEnabled: !settings.musicEnabled })}
            >
              {settings.musicEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="setting-row">
          <span className="setting-label">Music Volume ({Math.round(settings.musicVolume * 100)}%)</span>
          <input
            type="range"
            className="range-slider"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => onChange({ ...settings, musicVolume: Number(e.target.value) })}
          />
        </div>

        {/* Sound FX */}
        <div className="setting-row">
          <span className="setting-label">Sound Effects</span>
          <button
            type="button"
            className={`chip-btn ${settings.sfxEnabled ? 'active' : ''}`}
            style={{ minWidth: 74, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            onClick={() => onChange({ ...settings, sfxEnabled: !settings.sfxEnabled })}
          >
            {settings.sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            {settings.sfxEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="setting-row">
          <span className="setting-label">SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
          <input
            type="range"
            className="range-slider"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) => onChange({ ...settings, sfxVolume: Number(e.target.value) })}
          />
        </div>

        {/* Graphics Quality */}
        <div className="setting-row">
          <span className="setting-label">Graphics Quality</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {QUALITIES.map((q) => (
              <button
                key={q}
                type="button"
                className={`chip-btn ${settings.graphicsQuality === q ? 'active' : ''}`}
                style={{ textTransform: 'uppercase', padding: '7px 12px' }}
                onClick={() => onChange({ ...settings, graphicsQuality: q })}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Sensitivity */}
        <div className="setting-row">
          <span className="setting-label">
            Steer Sensitivity ({settings.controlSensitivity.toFixed(1)}x)
          </span>
          <input
            type="range"
            className="range-slider"
            min={0.6}
            max={1.6}
            step={0.1}
            value={settings.controlSensitivity}
            onChange={(e) => onChange({ ...settings, controlSensitivity: Number(e.target.value) })}
          />
        </div>

        {/* Fullscreen */}
        <div className="setting-row">
          <span className="setting-label">Display Mode</span>
          <button type="button" className="secondary-btn" onClick={() => void toggleFullscreen()}>
            <Maximize2 size={16} />
            Toggle Fullscreen
          </button>
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="primary-btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
