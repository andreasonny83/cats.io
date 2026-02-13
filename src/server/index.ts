import express from "express";
import uWS from "uWebSockets.js";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);

const PORT = Number(process.env.PORT) || 3000;

const TICK_RATE = 60;
const SNAPSHOT_RATE = 20;

const players = new Map();

let nextPlayerId = 1;

function createSnapshotBuffer() {
  const buffer = new ArrayBuffer(players.size * 10);
  const view = new DataView(buffer);

  let offset = 0;

  for (const player of players.values()) {
    view.setUint16(offset, player.id);
    view.setFloat32(offset + 2, player.x);
    view.setFloat32(offset + 6, player.y);

    offset += 10;
  }

  return buffer;
}

// Serve static files - built client in production
app.use(express.static(path.join(__dirname, "../client")));

// Server game loop - physics and collision detection
setInterval(() => {
  // game loop
}, 1000 / TICK_RATE); // 60 ticks per second

uWS
  .App()
  .ws("/*", {
    open: (ws) => {
      const player = {
        id: nextPlayerId++,
        x: Math.random() * 2000,
        y: Math.random() * 2000,
        vx: 0,
        vy: 0,
        ws,
      };

      players.set(ws, player);

      ws.subscribe("world");

      console.log("Player connected:", player.id);
    },

    message: (ws, message, isBinary) => {
      const player = players.get(ws);
      if (!player) return;

      const view = new DataView(message);

      const dx = view.getFloat32(0);
      const dy = view.getFloat32(4);

      const speed = 200 / TICK_RATE;

      player.vx = dx * speed;
      player.vy = dy * speed;
    },

    close: (ws) => {
      const player = players.get(ws);

      if (player) {
        console.log("Player disconnected:", player.id);
        players.delete(ws);
      }
    },
  })
  .listen(PORT, (token) => {
    if (token) {
      console.log(`Cats.io Server running on http://localhost:${PORT}`);
    } else {
      console.error("Failed to start server");
    }
  });

function gameLoop() {
  for (const player of players.values()) {
    player.x += player.vx;
    player.y += player.vy;
  }
}

function snapshotLoop() {
  const buffer = createSnapshotBuffer();
  // Send to all clients
  for (const ws of players.keys()) {
    ws.send(buffer, true); // true = binary
  }
}

// subscribe players to world topic
setInterval(() => {
  for (const player of players.values()) {
    player.ws.subscribe("world");
  }
}, 1000);

setInterval(gameLoop, 1000 / TICK_RATE);
setInterval(snapshotLoop, 1000 / SNAPSHOT_RATE);
