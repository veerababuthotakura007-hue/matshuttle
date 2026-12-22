# MATHSPACE RACING
> **Think Fast. Fly Faster.**

A futuristic 3D mental mathematics spaceship racing game built with **React**, **TypeScript**, **Vite**, **Three.js**, and the **Web Audio API**.

Steer your twin-nacelle racing spacecraft across a glowing golden-amber highway toward the correct olive-green answer gate. Faster correct calculations boost your speed, build streaks, and trigger **Turbo Boost**.

---

## Install & Run Locally

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open the URL printed in the terminal (default: `http://localhost:5173`).

## Build for Production

```bash
npm run build
npm run preview
```

The production bundle is output to `dist/`.

## Controls

| Action | Desktop | Mobile / Touch |
|---|---|---|
| Steer Left | `←` or `A` | Left orange arrow button or swipe left |
| Steer Right | `→` or `D` | Right orange arrow button or swipe right |
| Pause / Resume | `Esc` or `P` | Top-right Pause button |
| Settings | Top-left Gear button | Top-left Gear button |

## Project Structure

```
src/
├── App.tsx                       # Screen state, input handling, audio/engine orchestration
├── index.css                     # Responsive arcade HUD & warm futuristic glass UI styles
├── types/game.ts                 # Shared types, mode configs, speed & scoring constants
├── game/
│   ├── mathGenerator.ts          # Dynamic generator for Levels 1–4 (realistic distractors, exact divisions)
│   ├── audio.ts                  # Procedural Web Audio API synthesizer & synthwave loop
│   ├── palette.ts                # Reference-matched color palette
│   ├── storage.ts                # LocalStorage persistence for settings & pilot stats
│   ├── multiplayer.ts            # Future-ready multiplayer protocol interfaces (no fake online sim)
│   └── scene/
│       ├── textures.ts           # Procedural CanvasTextures (sky, track seams, grid, blocks, glow)
│       ├── environment.ts        # Sunset sky dome, glowing horizon, perspective grid, light bars, particles
│       ├── track.ts              # Endless scrolling curved golden track, neon rails, crimson shadow layer
│       ├── spaceship.ts          # Procedural 3D twin-nacelle spacecraft + dynamic exhaust flames
│       ├── answerGate.ts         # 3D olive-green answer blocks with crisp canvas numbers & resolve fx
│       └── gameEngine.ts         # Complete Three.js engine, physics, streaks, shake, bursts, resize
└── components/
    ├── HudOverlay.tsx            # Reference-matched HUD (gear, arrows, turbine speed, crown score, equation)
    ├── Icons.tsx                 # Custom SVG Turbo, Crown, Gear, and Arrow icons
    ├── MainMenu.tsx              # Animated 3D racing backdrop + mode/level selectors
    ├── PauseModal.tsx            # Resume / Restart / Settings / Main Menu
    ├── ResultsModal.tsx          # Final score, max speed, accuracy, avg time, streak, replay
    ├── SettingsModal.tsx         # Music/SFX toggles & volumes, quality, sensitivity, fullscreen
    ├── HowToPlayModal.tsx        # Quick gameplay guide
    └── StatsModal.tsx            # Persistent lifetime statistics
```

## Implemented Features

- Warm golden-orange sunset atmosphere with perspective dark grid floor, glowing neon yellow track boundaries, overhead floating orange light panels, dust particles, and speed streaks.
- Custom procedural 3D twin-nacelle racing spaceship with banking, hovering, acceleration/deceleration pitch, speed-reactive thruster flames, and armor hit flash.
- Dramatic low-horizon directional lighting casting crimson-maroon shadows across the track beneath both the answer blocks and spaceship.
- Dynamic math generator across 4 levels (Beginner, Intermediate, Advanced, Expert) with exact integer divisions, realistic distractors, shuffled lanes, and anti-repetition history.
- Speed rewards (+35/+25/+15/+10 km/h by solve time, -20 km/h on mistakes), streak boosts (3x, 5x, 10x Turbo Boost), burst particle effects, and dynamic FOV/shake.
- 4 playable modes: **Solo Race** (20 gates), **Time Challenge** (60s), **Distance Challenge** (2.5 km), and **Practice Mode**.
- Complete HUD, Main Menu, Pause, Results, Settings, How to Play, and Pilot Stats screens.
- Procedural Web Audio API engine hum, SFX, and driving synthwave background music loop with mute/volume controls.
- Full keyboard, touch-button, and swipe controls with portrait-adaptive FOV.
- Clean `multiplayer.ts` protocol interfaces prepared for future backend integration.

## Known Limitations

- Online multiplayer is **not** implemented in this build (only future-ready TypeScript interfaces are provided in `src/game/multiplayer.ts`).
- Automated visual browser screenshots could not be run in this environment because Chrome DevTools MCP was unavailable; please verify live WebGL visuals in your browser (`http://localhost:5173`).

---

## Online Two-Player Multiplayer

MathSpace Racing includes a real-time **Node.js + Express + Socket.IO** authoritative multiplayer server under [`server/`](server/).

### Local Development (Two Terminals)

```bash
# Terminal 1 — Start the authoritative multiplayer server (port 3001)
npm --prefix server install   # first time only
npm run build:server
npm run start:server

# (Or for auto-reloading server dev mode:)
npm run dev:server

# Terminal 2 — Start the frontend (port 5173)
npm run dev
```

Open **two separate browser windows or tabs** at `http://localhost:5173/`:
1. Click **Online 2P** → Enter name → **Create Room** (copies a 6-character code).
2. In the second window/tab (or on a phone connected to the same Wi-Fi network hitting `http://<your-laptop-ip>:5173/`): click **Online 2P** → **Join Room** → paste the code.
3. Both pilots click **Ready to Race** → synchronized `3 - 2 - 1 - GO!` countdown starts!
4. Steer with `← / →`, `A / D`, orange arrow buttons, or swipe, and press **`Space` / `Enter`** (or tap **LOCK IN**) to submit your answer for each shared round.

> Note: `src/game/multiplayer.ts` automatically connects to `http://<current-hostname>:3001` in development, so a phone on the same Wi-Fi opening your laptop's LAN IP connects cleanly to the same server!

### Environment Variables

- Frontend ([`.env.example`](.env.example)):
  - `VITE_MULTIPLAYER_SERVER_URL` — Public HTTPS/WSS URL of the deployed Socket.IO server (e.g. `https://api.yourdomain.com`).
- Backend ([`server/.env.example`](server/.env.example)):
  - `PORT` — Server port (default `3001`).
  - `CORS_ORIGIN` — Comma-separated allowed frontend origins (e.g. `https://game.yourdomain.com`).
  - `RECONNECT_GRACE_MS` — Disconnection grace period before forfeit (default `30000`).
  - `ROUND_DURATION_MS` — Shared round answer deadline (default `10000`).
  - `RACE_DISTANCE_METERS` — Authoritative finish distance (default `2000`).
  - `DATABASE_URL` — Optional PostgreSQL/Supabase connection string (uses local JSON history store in `server/data/race-history.json` when omitted).

### Socket.IO Events

- **Client → Server**: `create_room`, `join_room`, `reconnect_player`, `request_room_state`, `player_ready`, `player_not_ready`, `player_input`, `submit_answer`, `request_rematch`, `leave_room`
- **Server → Client**: `room_created`, `room_joined`, `room_updated`, `player_joined`, `player_left`, `player_ready_updated`, `race_countdown`, `race_started`, `new_question`, `answer_received`, `round_result`, `player_state_updated`, `race_progress_updated`, `player_disconnected`, `player_reconnected`, `race_finished`, `rematch_requested`, `rematch_started`, `server_error`

### Deployment Notes

- Deploy `server/` to any Node.js host supporting WebSockets (Railway, Render, Fly.io, VPS, etc.) with `npm run build && npm run start` and set `CORS_ORIGIN` to your HTTPS frontend domain.
- Deploy the Vite frontend (`dist/`) to Vercel, Netlify, Cloudflare Pages, or similar with `VITE_MULTIPLAYER_SERVER_URL` pointing to your deployed backend URL.
- **Note**: The multiplayer server is currently running **locally** on port `3001` and has not yet been deployed to a public cloud host.

---

## Deploying to Vercel (Frontend) + Render (Multiplayer Server)

Because Vercel hosts static/serverless apps rather than long-lived Socket.IO WebSocket servers, deploy the **frontend** on **Vercel** and the **multiplayer server** (`server/`) on **Render**, **Railway**, or **Fly.io**:

### 1. Deploy the Multiplayer Server on Render
1. Push this repo to GitHub.
2. In [Render](https://render.com/), click **New → Blueprint** and select this repository — [`render.yaml`](render.yaml) is preconfigured.
3. Set `CORS_ORIGIN` to your Vercel URL once you have it (e.g. `https://matshuttle.vercel.app`).
4. Copy the live backend URL (e.g. `https://mathspace-racing-server.onrender.com`).

*(Alternatively, build and run [`server/Dockerfile`](server/Dockerfile) on Railway / Fly.io / any container host.)*

### 2. Deploy the Frontend on Vercel
1. In [Vercel](https://vercel.com/), click **Add New → Project** and import `veerababuthotakura007-hue/matshuttle`.
2. Vercel auto-detects [`vercel.json`](vercel.json) (`vite`, `npm run build`, output `dist`).
3. Add Environment Variable:
   - `VITE_MULTIPLAYER_SERVER_URL` = your live backend URL (e.g. `https://mathspace-racing-server.onrender.com`).
4. Click **Deploy**.
5. After deploy, update `CORS_ORIGIN` on your backend host to match your exact Vercel domain and redeploy the backend so Socket.IO accepts browser connections.
