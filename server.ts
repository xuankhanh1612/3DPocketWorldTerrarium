import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  BossState,
  CargoType,
  ClientToServerMessage,
  MultiplayerPlayerState,
  PlowEmoteType,
  RoomChatMessage,
  ServerToClientMessage,
  SnowNodeState,
  SnowPlowCharacterId,
} from './src/types/multiplayer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_CHARACTERS = new Set<SnowPlowCharacterId>([
  'red_plow',
  'mint_dozer',
  'amber_cat',
  'cobalt_scout',
  'berry_bunny',
]);

const VALID_EMOTES = new Set<PlowEmoteType>(['wave', 'sparkle', 'honk']);

// Pre-computed safe land directions around the 0.75-radius orb (avoiding main sea basins)
const DEFAULT_SNOW_DIRS: [number, number, number][] = [
  [-0.18, 0.22, 0.96],
  [-0.36, 0.45, 0.82],
  [0.18, 0.56, 0.81],
  [-0.58, 0.25, 0.77],
  [0.42, 0.62, 0.66],
  [-0.15, 0.84, 0.52],
  [0.24, 0.88, 0.41],
  [-0.64, 0.66, 0.39],
  [0.64, 0.42, 0.64],
  [-0.86, 0.35, 0.37],
  [0.82, 0.38, -0.43],
  [-0.45, 0.76, -0.46],
  [0.12, 0.72, -0.68],
  [0.48, 0.46, -0.74],
  [-0.22, 0.34, -0.91],
  [0.32, -0.44, -0.84],
  [-0.46, -0.58, 0.67],
  [0.14, -0.76, 0.63],
];

const BOSS_PATROL_WAYPOINTS: [number, number, number][] = [
  [-0.12, 0.68, 0.72],
  [0.28, 0.72, 0.63],
  [-0.44, 0.56, 0.69],
  [0.16, 0.85, -0.49],
  [-0.32, 0.64, -0.69],
  [0.45, 0.42, 0.78],
];

function normalizeVec3(input: unknown): [number, number, number] {
  if (!Array.isArray(input) || input.length !== 3) {
    return [-0.18, 0.25, 0.95];
  }
  const x = Number(input[0]);
  const y = Number(input[1]);
  const z = Number(input[2]);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    return [-0.18, 0.25, 0.95];
  }
  const len = Math.hypot(x, y, z);
  if (len < 1e-5) {
    return [-0.18, 0.25, 0.95];
  }
  return [
    Number((x / len).toFixed(5)),
    Number((y / len).toFixed(5)),
    Number((z / len).toFixed(5)),
  ];
}

function sanitizeRoomId(raw: unknown): string {
  const s = String(raw || 'meadow-1')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '')
    .slice(0, 24);
  return s || 'meadow-1';
}

function sanitizeName(raw: unknown): string {
  const s = String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 20);
  return s || 'Bác Tài Tuyết';
}

function sanitizeChat(raw: unknown): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 140);
}

interface RoomState {
  id: string;
  players: Map<string, MultiplayerPlayerState>;
  sockets: Map<string, WebSocket>;
  snowNodes: SnowNodeState[];
  boss: BossState;
  bossWaypointIdx: number;
  chat: RoomChatMessage[];
}

const rooms = new Map<string, RoomState>();

function createInitialSnowNodes(): SnowNodeState[] {
  return DEFAULT_SNOW_DIRS.map((rawDir, idx) => {
    const dir = normalizeVec3(rawDir);
    return {
      id: `snow_${idx + 1}`,
      dir,
      amount: idx % 5 === 0 ? 25 : 10,
      active: true,
      respawnAt: 0,
    };
  });
}

function createInitialBoss(maxHp = 800): BossState {
  return {
    id: 'frost_titan',
    name: 'Vua Băng Giá',
    active: true,
    hp: maxHp,
    maxHp,
    dir: normalizeVec3(BOSS_PATROL_WAYPOINTS[0]),
    yaw: 0,
    phase: 'patrol',
    respawnAt: 0,
    lastHitBy: null,
    lastHitAt: 0,
  };
}

function getOrCreateRoom(roomId: string): RoomState {
  const cleanId = sanitizeRoomId(roomId);
  let room = rooms.get(cleanId);
  if (!room) {
    room = {
      id: cleanId,
      players: new Map(),
      sockets: new Map(),
      snowNodes: createInitialSnowNodes(),
      boss: createInitialBoss(800),
      bossWaypointIdx: 1,
      chat: [],
    };
    rooms.set(cleanId, room);
  }
  return room;
}

function sendJson(ws: WebSocket, msg: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(
  room: RoomState,
  msg: ServerToClientMessage,
  excludePlayerId?: string,
) {
  const payload = JSON.stringify(msg);
  for (const [pid, client] of room.sockets.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

function dotVec3(a: [number, number, number], b: [number, number, number]) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function stepVec3Toward(
  from: [number, number, number],
  to: [number, number, number],
  alpha: number,
): [number, number, number] {
  const nx = from[0] + (to[0] - from[0]) * alpha;
  const ny = from[1] + (to[1] - from[1]) * alpha;
  const nz = from[2] + (to[2] - from[2]) * alpha;
  return normalizeVec3([nx, ny, nz]);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/multiplayer/rooms', (_req, res) => {
    const summary = Array.from(rooms.values()).map((r) => ({
      roomId: r.id,
      playerCount: r.players.size,
      activeSnowCount: r.snowNodes.filter((n) => n.active).length,
      bossHp: r.boss.hp,
      bossActive: r.boss.active,
    }));
    res.json({ rooms: summary });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws/multiplayer',
  });

  wss.on('connection', (ws) => {
    let playerId: string | null = null;
    let currentRoom: RoomState | null = null;

    const detachFromCurrentRoom = () => {
      if (!currentRoom || !playerId) return;
      currentRoom.players.delete(playerId);
      currentRoom.sockets.delete(playerId);
      broadcastRoom(currentRoom, {
        type: 'player:left',
        playerId,
      });
      if (currentRoom.players.size === 0) {
        rooms.delete(currentRoom.id);
      }
      currentRoom = null;
    };

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientToServerMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid JSON payload' });
        return;
      }

      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'join') {
        detachFromCurrentRoom();

        const room = getOrCreateRoom(msg.roomId);
        playerId = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        currentRoom = room;

        const spawnOffsetAngle = room.players.size * 0.85;
        const defaultSpawn = normalizeVec3([
          -0.18 + Math.sin(spawnOffsetAngle) * 0.14,
          0.26 + Math.cos(spawnOffsetAngle) * 0.08,
          0.95,
        ]);

        const characterId: SnowPlowCharacterId = VALID_CHARACTERS.has(
          msg.characterId,
        )
          ? msg.characterId
          : 'red_plow';

        const player: MultiplayerPlayerState = {
          id: playerId,
          name: sanitizeName(msg.name),
          characterId,
          dir: msg.dir ? normalizeVec3(msg.dir) : defaultSpawn,
          yaw: Number.isFinite(msg.yaw) ? Number(msg.yaw) : 0,
          speed: 0,
          plowActive: true,
          boostActive: false,
          snowCleared: 0,
          cargoMass: 0,
          cargoType: 'snow',
          bossKills: 0,
          emote: null,
          emoteUntil: 0,
          updatedAt: Date.now(),
        };

        room.players.set(playerId, player);
        room.sockets.set(playerId, ws);

        sendJson(ws, {
          type: 'init',
          roomId: room.id,
          selfId: playerId,
          players: Array.from(room.players.values()),
          snowNodes: room.snowNodes,
          boss: room.boss,
          chat: room.chat.slice(-20),
          serverTime: Date.now(),
        });

        broadcastRoom(
          room,
          {
            type: 'player:joined',
            player,
          },
          playerId,
        );
        return;
      }

      if (!currentRoom || !playerId) return;
      const player = currentRoom.players.get(playerId);
      if (!player) return;

      if (msg.type === 'update_profile') {
        player.name = sanitizeName(msg.name);
        if (VALID_CHARACTERS.has(msg.characterId)) {
          player.characterId = msg.characterId;
        }
        player.updatedAt = Date.now();
        broadcastRoom(currentRoom, {
          type: 'player:updated',
          player,
        });
        return;
      }

      if (msg.type === 'move') {
        player.dir = normalizeVec3(msg.dir);
        player.yaw = Number.isFinite(msg.yaw) ? Number(msg.yaw) : player.yaw;
        player.speed = Number.isFinite(msg.speed)
          ? Math.max(0, Math.min(2.5, Number(msg.speed)))
          : 0;
        player.plowActive = Boolean(msg.plowActive);
        player.boostActive = Boolean(msg.boostActive);
        player.cargoMass = Number.isFinite(msg.cargoMass)
          ? Math.max(0, Math.min(100, Number(msg.cargoMass)))
          : player.cargoMass;
        player.cargoType = msg.cargoType === 'grass' ? 'grass' : 'snow';
        player.updatedAt = Date.now();

        broadcastRoom(
          currentRoom,
          {
            type: 'player:updated',
            player,
          },
          playerId,
        );

        // Server-authoritative snow drift collection check
        if (player.plowActive) {
          const now = Date.now();
          const collectDotThreshold = Math.cos(0.16);
          for (const node of currentRoom.snowNodes) {
            if (!node.active) continue;
            if (dotVec3(player.dir, node.dir) >= collectDotThreshold) {
              node.active = false;
              node.respawnAt = now + 12000;
              player.snowCleared += node.amount;
              broadcastRoom(currentRoom, {
                type: 'snow:collected',
                nodeId: node.id,
                playerId: player.id,
                snowCleared: player.snowCleared,
                respawnAt: node.respawnAt,
              });
            }
          }
        }
        return;
      }

      if (msg.type === 'attack_boss') {
        const boss = currentRoom.boss;
        if (!boss.active || boss.hp <= 0) return;

        const now = Date.now();
        if (now - boss.lastHitAt < 180) return;

        const originDir = msg.originDir
          ? normalizeVec3(msg.originDir)
          : player.dir;
        const dDot = dotVec3(originDir, boss.dir);
        const mode = msg.mode === 'ram' ? 'ram' : 'throw';
        const requiredDot = mode === 'ram' ? Math.cos(0.3) : Math.cos(1.25);

        if (dDot < requiredDot) return;

        const cargoMass = Math.max(
          0,
          Math.min(100, Number(msg.cargoMass) || player.cargoMass || 0),
        );
        const cargoType: CargoType =
          msg.cargoType === 'grass' ? 'grass' : 'snow';

        const baseDamage = mode === 'ram' ? 35 : 25;
        const damage = Math.round(baseDamage + cargoMass * 2.45);

        boss.hp = Math.max(0, boss.hp - damage);
        boss.lastHitBy = player.id;
        boss.lastHitAt = now;
        boss.phase =
          boss.hp <= 0
            ? 'defeated'
            : boss.hp <= boss.maxHp * 0.4
              ? 'enraged'
              : 'stunned';

        player.cargoMass = 0;
        player.snowCleared += Math.round(damage * 0.4);
        player.updatedAt = now;

        broadcastRoom(currentRoom, {
          type: 'boss:hit',
          boss: { ...boss },
          attackerId: player.id,
          attackerName: player.name,
          mode,
          damage,
          cargoType,
          originDir,
          attackerSnowCleared: player.snowCleared,
          attackerCargoMass: 0,
        });

        if (boss.hp <= 0) {
          boss.active = false;
          boss.respawnAt = now + 18000;
          player.bossKills += 1;
          player.snowCleared += 200;

          broadcastRoom(currentRoom, {
            type: 'boss:defeated',
            boss: { ...boss },
            killerId: player.id,
            killerName: player.name,
            killerBossKills: player.bossKills,
            killerSnowCleared: player.snowCleared,
          });

          const sysMsg: RoomChatMessage = {
            id: `sys_${now.toString(36)}`,
            playerId: player.id,
            playerName: 'Hệ thống',
            characterId: player.characterId,
            text: `🏆 ${player.name} đã hạ gục ${boss.name} (+200❄)! Boss sẽ hồi sinh sau 18s.`,
            timestamp: now,
          };
          currentRoom.chat.push(sysMsg);
          if (currentRoom.chat.length > 40) currentRoom.chat.shift();
          broadcastRoom(currentRoom, {
            type: 'chat:message',
            message: sysMsg,
          });
        }
        return;
      }

      if (msg.type === 'spawn_boss') {
        if (!currentRoom.boss.active) {
          const nextMaxHp = Math.min(1800, 800 + currentRoom.players.size * 150);
          currentRoom.boss = createInitialBoss(nextMaxHp);
          broadcastRoom(currentRoom, {
            type: 'boss:updated',
            boss: { ...currentRoom.boss },
          });
        }
        return;
      }

      if (msg.type === 'emote') {
        if (!VALID_EMOTES.has(msg.emote)) return;
        const until = Date.now() + 3200;
        player.emote = msg.emote;
        player.emoteUntil = until;
        broadcastRoom(currentRoom, {
          type: 'player:emote',
          playerId: player.id,
          emote: msg.emote,
          emoteUntil: until,
        });
        return;
      }

      if (msg.type === 'reset_snow') {
        const respawned: SnowNodeState[] = [];
        for (const node of currentRoom.snowNodes) {
          if (!node.active) {
            node.active = true;
            node.respawnAt = 0;
            respawned.push(node);
          }
        }
        if (respawned.length > 0) {
          broadcastRoom(currentRoom, {
            type: 'snow:respawned',
            nodes: respawned,
          });
        }
        return;
      }

      if (msg.type === 'chat') {
        const text = sanitizeChat(msg.text);
        if (!text) return;
        const message: RoomChatMessage = {
          id: `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: player.id,
          playerName: player.name,
          characterId: player.characterId,
          text,
          timestamp: Date.now(),
        };
        currentRoom.chat.push(message);
        if (currentRoom.chat.length > 40) {
          currentRoom.chat.shift();
        }
        broadcastRoom(currentRoom, {
          type: 'chat:message',
          message,
        });
      }
    });

    ws.on('close', () => {
      detachFromCurrentRoom();
    });

    ws.on('error', () => {
      detachFromCurrentRoom();
    });
  });

  // Authoritative Boss Patrol, Respawn, & Snow Drift Loop (every 250ms)
  setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      // 1. Snow node respawn check
      const respawned: SnowNodeState[] = [];
      for (const node of room.snowNodes) {
        if (!node.active && node.respawnAt > 0 && now >= node.respawnAt) {
          node.active = true;
          node.respawnAt = 0;
          respawned.push(node);
        }
      }
      if (respawned.length > 0) {
        broadcastRoom(room, {
          type: 'snow:respawned',
          nodes: respawned,
        });
      }

      // 2. Boss patrol & respawn
      const boss = room.boss;
      if (!boss.active && boss.respawnAt > 0 && now >= boss.respawnAt) {
        const nextMaxHp = Math.min(1800, 800 + room.players.size * 150);
        room.boss = createInitialBoss(nextMaxHp);
        broadcastRoom(room, {
          type: 'boss:updated',
          boss: { ...room.boss },
        });
      } else if (boss.active && room.players.size > 0) {
        if (boss.phase === 'stunned' && now - boss.lastHitAt > 900) {
          boss.phase = boss.hp <= boss.maxHp * 0.4 ? 'enraged' : 'patrol';
        }
        const targetWp = normalizeVec3(
          BOSS_PATROL_WAYPOINTS[room.bossWaypointIdx],
        );
        const prevDir = boss.dir;
        const speedAlpha = boss.phase === 'enraged' ? 0.09 : 0.055;
        boss.dir = stepVec3Toward(boss.dir, targetWp, speedAlpha);
        const dx = boss.dir[0] - prevDir[0];
        const dz = boss.dir[2] - prevDir[2];
        if (Math.hypot(dx, dz) > 1e-4) {
          boss.yaw = Number(Math.atan2(dx, dz).toFixed(3));
        }
        if (dotVec3(boss.dir, targetWp) > 0.992) {
          room.bossWaypointIdx =
            (room.bossWaypointIdx + 1) % BOSS_PATROL_WAYPOINTS.length;
        }
        broadcastRoom(room, {
          type: 'boss:updated',
          boss: { ...boss },
        });
      }

      // 3. Expire emotes
      for (const player of room.players.values()) {
        if (player.emote && player.emoteUntil > 0 && now >= player.emoteUntil) {
          player.emote = null;
          player.emoteUntil = 0;
        }
      }
    }
  }, 250);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Pocket World & Snow Plow Multiplayer server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
