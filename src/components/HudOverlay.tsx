import React from 'react';
import { Flame, Flag, Pause, Zap } from 'lucide-react';
import { HudSnapshot, MODE_CONFIG } from '../types/game';
import { ArcadeArrowIcon, CrownIcon, GearIcon, TurboIcon } from './Icons';

interface HudOverlayProps {
  hud: HudSnapshot;
  onSteerLeft: () => void;
  onSteerRight: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onFinishPractice: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onSteerLeft,
  onSteerRight,
  onOpenSettings,
  onPause,
  onFinishPractice,
}) => {
  const modeCfg = MODE_CONFIG[hud.mode];

  // Progress indicator depending on mode
  let progressLabel = '';
  if (hud.mode === 'solo' && hud.totalQuestions > 0) {
    progressLabel = `${Math.min(hud.questionsAnswered + 1, hud.totalQuestions)}/${hud.totalQuestions}`;
  } else if (hud.mode === 'time') {
    progressLabel = `${Math.ceil(hud.remainingSeconds)}s`;
  } else if (hud.mode === 'distance' && hud.targetDistanceMeters > 0) {
    const leftM = Math.max(0, hud.targetDistanceMeters - hud.distanceMeters);
    progressLabel = `${(leftM / 1000).toFixed(2)} km`;
  } else if (hud.mode === 'practice') {
    progressLabel = `Q${hud.questionsAnswered + 1}`;
  }

  return (
    <>
      {hud.turboActive && <div className="turbo-vignette" />}

      {/* Top-Left Settings Button — matches reference screenshot */}
      <button
        type="button"
        className="arcade-btn hud-gear-btn"
        onClick={onOpenSettings}
        aria-label="Open Settings"
        title="Settings"
      >
        <GearIcon className="w-9 h-9" />
      </button>

      {/* Top-Right Compact Mode Progress, Streak, & Pause */}
      <div className="hud-top-right">
        {hud.turboActive && (
          <div className="hud-pill hud-pill-turbo">
            <Zap size={16} fill="currentColor" />
            TURBO
          </div>
        )}
        {!hud.turboActive && hud.streak >= 2 && (
          <div className="hud-pill hud-pill-streak">
            <Flame size={15} fill="currentColor" />
            {hud.streak}x
          </div>
        )}
        <div className="hud-pill" title={modeCfg.label}>
          <Flag size={14} />
          <span>{progressLabel}</span>
        </div>
        {hud.mode === 'practice' && (
          <button
            type="button"
            className="hud-pause-mini"
            onClick={onFinishPractice}
            title="Finish Practice"
            aria-label="Finish Practice"
            style={{ width: 'auto', padding: '0 12px', fontWeight: 700, fontSize: '0.8rem' }}
          >
            END
          </button>
        )}
        <button
          type="button"
          className="hud-pause-mini"
          onClick={onPause}
          aria-label="Pause Game"
          title="Pause (Esc / P)"
        >
          <Pause size={19} fill="currentColor" />
        </button>
      </div>

      {/* Feedback Toast Banner */}
      {hud.feedback && (
        <div
          key={hud.feedback.id}
          className={`hud-feedback hud-feedback-${hud.feedback.type}`}
        >
          <div className="hud-feedback-title">{hud.feedback.title}</div>
          {hud.feedback.subtitle && (
            <div className="hud-feedback-sub">{hud.feedback.subtitle}</div>
          )}
        </div>
      )}

      {/* Upper-Middle Math Question — floating directly above the three 3D answer blocks */}
      {hud.question && hud.questionScreenPos.visible && (
        <div
          className="hud-question"
          style={{
            left: `${hud.questionScreenPos.x * 100}%`,
            top: `${hud.questionScreenPos.y * 100}%`,
            transform: `translate(-50%, -100%) scale(${hud.questionScreenPos.scale.toFixed(3)})`,
          }}
        >
          {hud.question.prompt}
        </div>
      )}

      {/* Mid-Left & Mid-Right Large Orange Arrow Touch Buttons — matches reference screenshot */}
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

      {/* Lower-Left Speed Indicator with Turbine Icon — matches reference screenshot */}
      <div className="hud-stat hud-stat-left">
        <TurboIcon className="hud-stat-icon w-16 h-14" />
        <span className="hud-stat-text">Speed: {hud.speed}</span>
      </div>

      {/* Lower-Right Score Indicator with Golden Crown Icon — matches reference screenshot */}
      <div className="hud-stat hud-stat-right">
        <CrownIcon className="hud-stat-icon w-16 h-12" />
        <span className="hud-stat-text">Score: {hud.score}</span>
      </div>
    </>
  );
};
