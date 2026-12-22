import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw: string | undefined): string[] | '*' => {
  if (!raw || raw.trim() === '*') return '*';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

export const SERVER_CONFIG = {
  port: Number(process.env.PORT || 3001),
  corsOrigin: parseOrigins(process.env.CORS_ORIGIN),
  reconnectGraceMs: Math.max(5000, Number(process.env.RECONNECT_GRACE_MS || 30000)),
  roundDurationMs: Math.max(6000, Number(process.env.ROUND_DURATION_MS || 10000)),
  raceDistanceMeters: Math.max(800, Number(process.env.RACE_DISTANCE_METERS || 2000)),
  countdownSeconds: 3,
  tickIntervalMs: 50, // 20 Hz authoritative simulation tick
  broadcastIntervalMs: 100, // 10 Hz compact progress snapshot broadcast
  roundRevealDelayMs: 1100, // brief reveal between rounds so players see the result
  roomIdleTtlMs: 10 * 60 * 1000,
  databaseUrl: process.env.DATABASE_URL || '',
};
