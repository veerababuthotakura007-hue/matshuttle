import React from 'react';
import { X } from 'lucide-react';

interface HowToPlayModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ onClose }) => (
  <div className="overlay-backdrop">
    <div className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">How To Play</h2>
        <button
          type="button"
          className="secondary-btn"
          style={{ padding: '7px 10px', borderRadius: 12 }}
          onClick={onClose}
          aria-label="Close How To Play"
        >
          <X size={20} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, color: '#ffecd1', lineHeight: 1.5, fontSize: '0.96rem' }}>
        <p>
          <strong style={{ color: '#ffe36e' }}>1. Solve on the Fly:</strong> A math equation appears above three olive-green answer gates rushing down the golden highway.
        </p>
        <p>
          <strong style={{ color: '#ffe36e' }}>2. Steer Into the Right Lane:</strong> Use{' '}
          <strong style={{ color: '#f3ff6e' }}>← / →</strong>, <strong style={{ color: '#f3ff6e' }}>A / D</strong>, the orange side arrow buttons, or swipe left/right on touch screens.
        </p>
        <p>
          <strong style={{ color: '#ffe36e' }}>3. Speed Follows Your Brain:</strong> Faster correct answers trigger bigger boosts (<strong>+35 km/h</strong> in 0–2s, +25 in 2–4s, +15 in 4–6s, +10 in 6–8s). Wrong answers slow you down by <strong>-20 km/h</strong>.
        </p>
        <p>
          <strong style={{ color: '#ffe36e' }}>4. Build Streaks for Turbo:</strong> Hit <strong>3</strong>, <strong>5</strong>, and <strong>10</strong> correct answers in a row for escalating speed & score boosts — 10x unleashes <strong>TURBO BOOST!</strong>
        </p>
        <p style={{ fontSize: '0.86rem', color: '#e8b478' }}>
          Press <strong>Esc</strong> or <strong>P</strong> anytime to pause.
        </p>
      </div>

      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="primary-btn" onClick={onClose}>
          Got It
        </button>
      </div>
    </div>
  </div>
);
