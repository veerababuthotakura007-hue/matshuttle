import React from 'react';

/**
 * Custom high-detail arcade SVG icons crafted to closely match the reference screenshot:
 * - Turbo/Turbine icon beside Speed
 * - Glossy Golden Crown icon beside Score
 * - Bold white Gear icon inside top-left button
 * - Crisp white Arrow triangles inside left/right steer buttons
 */

export const TurboIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 80 68" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="turboShell" x1="12" y1="6" x2="66" y2="62" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#d8e0e8" />
        <stop offset="45%" stopColor="#8a96a3" />
        <stop offset="100%" stopColor="#3c444d" />
      </linearGradient>
      <linearGradient id="turboInner" x1="14" y1="14" x2="52" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2f353c" />
        <stop offset="100%" stopColor="#65707d" />
      </linearGradient>
      <linearGradient id="turboFlange" x1="48" y1="24" x2="72" y2="60" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f0a860" />
        <stop offset="100%" stopColor="#7a5028" />
      </linearGradient>
    </defs>
    {/* Exhaust turbine snail outlet */}
    <path
      d="M52 24 C66 24 72 34 72 44 C72 55 62 61 50 61 L36 61 L36 52 L48 52 C56 52 60 47 60 42 C60 36 56 32 50 32 Z"
      fill="url(#turboFlange)"
      stroke="#231c16"
      strokeWidth="2.5"
    />
    {/* Top outlet pipe */}
    <rect x="28" y="6" width="26" height="14" rx="4" fill="url(#turboShell)" stroke="#23282e" strokeWidth="2.5" />
    {/* Main compressor housing */}
    <circle cx="34" cy="37" r="24" fill="url(#turboShell)" stroke="#23282e" strokeWidth="3" />
    <circle cx="34" cy="37" r="16" fill="url(#turboInner)" stroke="#dce4ec" strokeWidth="2" />
    {/* Turbine blades */}
    <g stroke="#dce6f0" strokeWidth="2.8" strokeLinecap="round">
      <path d="M34 37 C34 30 39 25 43 24" />
      <path d="M34 37 C41 37 46 42 47 46" />
      <path d="M34 37 C34 44 29 49 25 50" />
      <path d="M34 37 C27 37 22 32 21 28" />
      <path d="M34 37 C39 32 45 31 48 33" />
      <path d="M34 37 C29 42 23 43 20 41" />
    </g>
    {/* Center bolt */}
    <circle cx="34" cy="37" r="5" fill="#e6ecf2" stroke="#2f3740" strokeWidth="2" />
    {/* Specular rim gleam */}
    <path d="M16 25 A20 20 0 0 1 35 16" stroke="white" strokeOpacity="0.6" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const CrownIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-12' }) => (
  <svg viewBox="0 0 80 64" className={className} fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="crownGold" x1="12" y1="8" x2="68" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fff28a" />
        <stop offset="40%" stopColor="#ffd036" />
        <stop offset="85%" stopColor="#df9610" />
        <stop offset="100%" stopColor="#b06b06" />
      </linearGradient>
      <linearGradient id="crownBand" x1="14" y1="46" x2="66" y2="58" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffe56e" />
        <stop offset="100%" stopColor="#c87d08" />
      </linearGradient>
    </defs>
    {/* Crown main silhouette matching reference */}
    <path
      d="M14 48 L6 20 L25 32 L40 10 L55 32 L74 20 L66 48 Z"
      fill="url(#crownGold)"
      stroke="#7a4504"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    {/* Gloss inner bevel */}
    <path
      d="M18 44 L13 26 L26 35 L40 16 L54 35 L67 26 L62 44 Z"
      fill="#ffe869"
      fillOpacity="0.35"
    />
    {/* Base band */}
    <rect x="13" y="45" width="54" height="11" rx="4" fill="url(#crownBand)" stroke="#7a4504" strokeWidth="2.5" />
    {/* Crown jewel orbs */}
    <circle cx="40" cy="10" r="4.5" fill="#fff59c" stroke="#8a4e04" strokeWidth="2" />
    <circle cx="6" cy="20" r="3.8" fill="#ffe86a" stroke="#8a4e04" strokeWidth="1.8" />
    <circle cx="74" cy="20" r="3.8" fill="#ffe86a" stroke="#8a4e04" strokeWidth="1.8" />
    {/* Shimmer */}
    <path d="M22 50 H58" stroke="#fff8c4" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.7" />
  </svg>
);

export const ArcadeArrowIcon: React.FC<{ direction: 'left' | 'right'; className?: string }> = ({
  direction,
  className = 'w-10 h-10',
}) => (
  <svg
    viewBox="0 0 48 48"
    className={className}
    fill="none"
    style={{ transform: direction === 'right' ? 'scaleX(-1)' : undefined }}
    aria-hidden="true"
  >
    <path
      d="M32 9 C34.5 7.5 37 9.2 37 12.1 L37 35.9 C37 38.8 34.5 40.5 32 39 L11.2 27.1 C8.9 25.8 8.9 22.2 11.2 20.9 Z"
      fill="#FFFFFF"
      stroke="rgba(255, 255, 255, 0.9)"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

export const GearIcon: React.FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path
      d="M20.4 6 H27.6 L29 11.2 C30.4 11.7 31.7 12.4 32.9 13.4 L37.8 11.5 L41.4 17.7 L37.6 21.4 C37.8 22.3 37.9 23.1 37.9 24 C37.9 24.9 37.8 25.7 37.6 26.6 L41.4 30.3 L37.8 36.5 L32.9 34.6 C31.7 35.6 30.4 36.3 29 36.8 L27.6 42 H20.4 L19 36.8 C17.6 36.3 16.3 35.6 15.1 34.6 L10.2 36.5 L6.6 30.3 L10.4 26.6 C10.2 25.7 10.1 24.9 10.1 24 C10.1 23.1 10.2 22.3 10.4 21.4 L6.6 17.7 L10.2 11.5 L15.1 13.4 C16.3 12.4 17.6 11.7 19 11.2 Z"
      fill="#FFFFFF"
    />
    <circle cx="24" cy="24" r="7.2" fill="#e85828" />
  </svg>
);
