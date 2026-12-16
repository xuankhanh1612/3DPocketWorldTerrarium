import {
  BossState,
  CargoType,
  ClientToServerMessage,
  MultiplayerConnectionStatus,
  MultiplayerPlayerState,
  PlowEmoteType,
  RoomChatMessage,
  ServerToClientMessage,
  SnowNodeState,
  SnowPlowCharacterId,
} from '../types/multiplayer';

export interface MultiplayerClientHandlers {
  onStatusChange: (status: MultiplayerConnectionStatus, error?: string | null) => void;
  onInit: (data: {
    roomId: string;
    selfId: string;
    players: MultiplayerPlayerState[];
    snowNodes: SnowNodeState[];
    boss: BossState;
    chat: RoomChatMessage[];
  }) => void;
  onPlayerJoined: (player: MultiplayerPlayerState) => void;
  onPlayerUpdated: (player: MultiplayerPlayerState) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayerEmote: (playerId: string, emote: PlowEmoteType, emoteUntil: number) => void;
  onSnowCollected: (
    nodeId: string,
    playerId: string,
    snowCleared: number,
    respawnAt: number,
  ) => void;
  onSnowRespawned: (nodes: SnowNodeState[]) => void;
  onBossUpdated: (boss: BossState) => void;
  onBossHit: (data: {
    boss: BossState;
    attackerId: string;
    attackerName: string;
    mode: 'throw' | 'ram';
    damage: number;
    cargoType: CargoType;
    originDir: [number, number, number];
    attackerSnowCleared: number;
    attackerCargoMass: number;
  }) => void;
  onBossDefeated: (data: {
    boss: BossState;
    killerId: string;
    killerName: string;
    killerBossKills: number;
    killerSnowCleared: number;
  }) => void;
  onChatMessage: (message: RoomChatMessage) => void;
}

export class SnowPlowMultiplayerClient {
  private ws: WebSocket | null = null;
  private handlers: MultiplayerClientHandlers;
  private shouldReconnect = false;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;

  private roomId = 'meadow-1';
  private name = 'Bác Tài Tuyết';
  private characterId: SnowPlowCharacterId = 'red_plow';
  private lastDir: [number, number, number] | undefined;
  private lastYaw = 0;
  private lastMoveEmitAt = 0;

  constructor(handlers: MultiplayerClientHandlers) {
    this.handlers = handlers;
  }

  public connect(
    roomId: string,
    name: string,
    characterId: SnowPlowCharacterId,
    dir?: [number, number, number],
    yaw = 0,
  ) {
    this.roomId = roomId.trim() || 'meadow-1';
    this.name = name.trim() || 'Bác Tài Tuyết';
    this.characterId = characterId;
    if (dir) this.lastDir = dir;
    this.lastYaw = yaw;

    this.shouldReconnect = true;
    this.reconnectAttempt = 0;
    this.clearReconnectTimer();
    this.openSocket();
  }

  public disconnect() {
    this.shouldReconnect = false;
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      if (
        this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING
      ) {
        this.ws.close();
      }
      this.ws = null;
    }
    this.handlers.onStatusChange('disconnected', null);
  }

  public updateProfile(name: string, characterId: SnowPlowCharacterId) {
    this.name = name.trim() || 'Bác Tài Tuyết';
    this.characterId = characterId;
    this.send({
      type: 'update_profile',
      name: this.name,
      characterId: this.characterId,
    });
  }

  public sendMove(
    dir: [number, number, number],
    yaw: number,
    speed: number,
    plowActive: boolean,
    boostActive: boolean,
    cargoMass: number,
    cargoType: CargoType,
    force = false,
  ) {
    this.lastDir = dir;
    this.lastYaw = yaw;
    const now = performance.now();
    if (!force && now - this.lastMoveEmitAt < 50) {
      return;
    }
    this.lastMoveEmitAt = now;
    this.send({
      type: 'move',
      dir,
      yaw,
      speed,
      plowActive,
      boostActive,
      cargoMass,
      cargoType,
    });
  }

  public sendAttackBoss(
    mode: 'throw' | 'ram',
    cargoMass: number,
    cargoType: CargoType,
    originDir: [number, number, number],
  ) {
    this.send({
      type: 'attack_boss',
      mode,
      cargoMass,
      cargoType,
      originDir,
    });
  }

  public sendSpawnBoss() {
    this.send({ type: 'spawn_boss' });
  }

  public sendEmote(emote: PlowEmoteType) {
    this.send({ type: 'emote', emote });
  }

  public sendResetSnow() {
    this.send({ type: 'reset_snow' });
  }

  public sendChat(text: string) {
    const clean = text.trim();
    if (!clean) return;
    this.send({ type: 'chat', text: clean });
  }

  private send(msg: ClientToServerMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private openSocket() {
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      try {
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/multiplayer`;
    this.handlers.onStatusChange(
      this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
      null,
    );

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.handlers.onStatusChange('connected', null);
      this.send({
        type: 'join',
        roomId: this.roomId,
        name: this.name,
        characterId: this.characterId,
        dir: this.lastDir,
        yaw: this.lastYaw,
      });
    };

    ws.onmessage = (event) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerToClientMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'init':
          this.handlers.onInit({
            roomId: msg.roomId,
            selfId: msg.selfId,
            players: msg.players,
            snowNodes: msg.snowNodes,
            boss: msg.boss,
            chat: msg.chat,
          });
          break;
        case 'player:joined':
          this.handlers.onPlayerJoined(msg.player);
          break;
        case 'player:updated':
          this.handlers.onPlayerUpdated(msg.player);
          break;
        case 'player:left':
          this.handlers.onPlayerLeft(msg.playerId);
          break;
        case 'player:emote':
          this.handlers.onPlayerEmote(msg.playerId, msg.emote, msg.emoteUntil);
          break;
        case 'snow:collected':
          this.handlers.onSnowCollected(
            msg.nodeId,
            msg.playerId,
            msg.snowCleared,
            msg.respawnAt,
          );
          break;
        case 'snow:respawned':
          this.handlers.onSnowRespawned(msg.nodes);
          break;
        case 'boss:updated':
          this.handlers.onBossUpdated(msg.boss);
          break;
        case 'boss:hit':
          this.handlers.onBossHit(msg);
          break;
        case 'boss:defeated':
          this.handlers.onBossDefeated(msg);
          break;
        case 'chat:message':
          this.handlers.onChatMessage(msg.message);
          break;
        case 'error':
          this.handlers.onStatusChange('connected', msg.message);
          break;
      }
    };

    ws.onclose = () => {
      if (!this.shouldReconnect) {
        this.handlers.onStatusChange('disconnected', null);
        return;
      }
      this.reconnectAttempt += 1;
      const delay = Math.min(5000, 600 * Math.pow(1.5, this.reconnectAttempt - 1));
      this.handlers.onStatusChange('reconnecting', null);
      this.clearReconnectTimer();
      this.reconnectTimer = window.setTimeout(() => {
        if (this.shouldReconnect) {
          this.openSocket();
        }
      }, delay);
    };

    ws.onerror = () => {
      // onclose handles reconnection
    };
  }
}
