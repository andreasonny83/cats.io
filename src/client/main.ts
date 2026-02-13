import io from "socket.io-client";
import Phaser from "phaser";

function init() {
  const socket = io("http://localhost:3000");

  let playerId: string | undefined = undefined;
  let players = new Map<string, Phaser.GameObjects.Arc>();
  let snapshotBuffer: any[] = [];

  const config = {
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight,
    scene: {
      create,
      update,
    },
  };

  const game = new Phaser.Game(config);

  function create() {
    socket.on("connect", () => {
      console.log("connect", socket.id);

      playerId = socket.id;
    });

    socket.on("snapshot", (snapshot) => {
      snapshotBuffer.push(snapshot);

      if (snapshotBuffer.length > 10) snapshotBuffer.shift();
    });
  }

  function update(_time: number, delta: number) {
    handleInput(delta);
    interpolateEntities();
  }

  function handleInput(delta: number) {
    const pointer = game.input.activePointer;

    const centerX = (game.config.width as number) / 2;
    const centerY = (game.config.height as number) / 2;

    const dx = pointer.worldX - centerX;
    const dy = pointer.worldY - centerY;

    const length = Math.sqrt(dx * dx + dy * dy);

    if (length > 0) {
      socket.emit("input", {
        dx: dx / length,
        dy: dy / length,
      });
    }
  }

  function interpolateEntities() {
    if (snapshotBuffer.length < 2) return;

    const renderTime = Date.now() - 100;

    let older, newer;

    for (let i = 0; i < snapshotBuffer.length - 1; i++) {
      if (snapshotBuffer[i].time <= renderTime && snapshotBuffer[i + 1].time >= renderTime) {
        older = snapshotBuffer[i];
        newer = snapshotBuffer[i + 1];
        break;
      }
    }

    if (!older || !newer) return;

    const alpha = (renderTime - older.time) / (newer.time - older.time);

    for (const entity of newer.players) {
      const old = older.players.find((p: any) => p.id === entity.id);
      if (!old) continue;

      const x = lerp(old.x, entity.x, alpha);
      const y = lerp(old.y, entity.y, alpha);

      drawPlayer(entity.id, x, y);
    }
  }

  function drawPlayer(id: string, x: number, y: number) {
    let circle = players.get(id);

    if (!circle) {
      circle = game.scene.scenes[0].add.circle(0, 0, 20, 0x00ff00);
      players.set(id, circle);
    }

    circle.x = x;
    circle.y = y;
  }

  function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }
}

window.onload = init;
