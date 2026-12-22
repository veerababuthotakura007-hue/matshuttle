import cors from 'cors';
import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { SERVER_CONFIG } from './config.js';
import { SocketRateLimiter } from './rateLimiter.js';
import { RoomManager } from './roomManager.js';
import { JsonRaceHistoryStore } from './store.js';

const app = express();
app.use(
  cors({
    origin: SERVER_CONFIG.corsOrigin,
    credentials: true,
  }),
);
app.use(express.json());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: SERVER_CONFIG.corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 15000,
  transports: ['websocket', 'polling'],
});

const store = new JsonRaceHistoryStore();
const rooms = new RoomManager(io, store);
const rateLimiter = new SocketRateLimiter();

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'mathspace-racing-server',
    rooms: rooms.getRoomCount(),
    activePlayers: rooms.getActivePlayerCount(),
    timestamp: Date.now(),
  });
});

app.get('/api/races/recent', async (_req, res) => {
  const recent = await store.getRecentRaces(20);
  res.json({ races: recent });
});

io.on('connection', (socket) => {
  const rejectRateLimit = (eventKey: string, max: number, windowMs: number): boolean => {
    if (!rateLimiter.allow(socket.id, eventKey, max, windowMs)) {
      socket.emit('server_error', {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down.',
      });
      return true;
    }
    return false;
  };

  socket.on('create_room', (payload) => {
    if (rejectRateLimit('create_room', 5, 10_000)) return;
    rooms.createRoom(socket, payload ?? {});
  });

  socket.on('join_room', (payload) => {
    if (rejectRateLimit('join_room', 10, 10_000)) return;
    rooms.joinRoom(socket, payload ?? {});
  });

  socket.on('reconnect_player', (payload) => {
    if (rejectRateLimit('reconnect_player', 8, 10_000)) return;
    rooms.reconnectPlayer(socket, payload ?? {});
  });

  socket.on('request_room_state', () => {
    if (rejectRateLimit('request_room_state', 12, 5_000)) return;
    rooms.requestRoomState(socket);
  });

  socket.on('player_ready', () => {
    if (rejectRateLimit('player_ready', 10, 5_000)) return;
    rooms.setReady(socket, true);
  });

  socket.on('player_not_ready', () => {
    if (rejectRateLimit('player_not_ready', 10, 5_000)) return;
    rooms.setReady(socket, false);
  });

  socket.on('player_input', (payload) => {
    if (rejectRateLimit('player_input', 25, 1_000)) return;
    rooms.handlePlayerInput(socket, payload ?? {});
  });

  socket.on('submit_answer', (payload) => {
    if (rejectRateLimit('submit_answer', 8, 2_000)) return;
    rooms.handleSubmitAnswer(socket, payload ?? {});
  });

  socket.on('request_rematch', () => {
    if (rejectRateLimit('request_rematch', 6, 5_000)) return;
    rooms.requestRematch(socket);
  });

  socket.on('leave_room', () => {
    rooms.leaveRoom(socket, true);
  });

  socket.on('disconnect', () => {
    rateLimiter.clearSocket(socket.id);
    rooms.handleDisconnect(socket);
  });
});

httpServer.listen(SERVER_CONFIG.port, () => {
  console.log(
    `[mathspace-server] Listening on http://localhost:${SERVER_CONFIG.port} (CORS: ${JSON.stringify(SERVER_CONFIG.corsOrigin)})`,
  );
});

const shutdown = () => {
  rooms.dispose();
  io.close(() => {
    httpServer.close(() => process.exit(0));
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
