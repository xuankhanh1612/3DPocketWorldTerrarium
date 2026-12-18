import React, { useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowDownToLine,
  ArrowUpFromLine,
  Axis3d,
  Bird,
  Bug,
  Castle,
  Cloud,
  CloudSnow,
  Compass,
  Eraser,
  Fan,
  Flame,
  Flower2,
  Globe,
  Home,
  LampFloor,
  Moon,
  Mountain,
  Orbit,
  Palette,
  Pencil,
  Play,
  Rainbow,
  Sailboat,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sprout,
  Sun,
  Sunset,
  TowerControl,
  Trees,
  Users,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { PocketWorldController } from './three/PocketWorldScene';
import { WorldNavigationDock } from './components/WorldNavigationDock';
import { ThemeBrowserModal } from './components/ThemeBrowserModal';
import { SpaceCoordinatePanel } from './components/SpaceCoordinatePanel';
import {
  MultiplayerPlowPanel,
  SnowPlowDrivingOverlay,
} from './components/MultiplayerPlowPanel';
import { SnowPlowMultiplayerClient } from './services/multiplayerClient';
import { WORLD_THEMES, WorldThemeId } from './types/themes';
import {
  MultiplayerClientState,
  PlowEmoteType,
  SnowPlowCharacterId,
} from './types/multiplayer';
import {
  CameraViewId,
  CelestialFocusTarget,
  SpacePlanetConfig,
  TimeMode,
  TOOL_DEFINITIONS,
  ToolCategory,
  ToolId,
  WorldState,
} from './types/world';

interface SidebarTooltipData {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly category?: string;
  readonly anchorY: number;
  readonly clampedY: number;
  readonly rightOffset: number;
}

const TOOL_GROUPS: { category: Exclude<ToolCategory, 'all'>; title: string }[] = [
  { category: 'village', title: 'Village & Landmarks' },
  { category: 'water', title: 'Water & Coastal Life' },
  { category: 'nature', title: 'Nature & Life' },
  { category: 'weather', title: 'Weather & Sky' },
  { category: 'sculpt', title: 'Sculpt & Clear' },
];

function renderToolIcon(id: ToolId) {
  const cls = 'w-4 h-4 shrink-0';
  switch (id) {
    case 'tree':
      return <Trees className={cls} />;
    case 'house':
      return <Home className={cls} />;
    case 'windmill':
      return <Fan className={cls} />;
    case 'lighthouse':
      return <TowerControl className={cls} />;
    case 'watchtower':
      return <Castle className={cls} />;
    case 'campfire':
      return <Flame className={cls} />;
    case 'lantern':
      return <LampFloor className={cls} />;
    case 'balloon':
      return <Wind className={cls} />;
    case 'sailboat':
      return <Sailboat className={cls} />;
    case 'dock':
      return <Anchor className={cls} />;
    case 'duck':
      return <Bird className={cls} />;
    case 'mountain':
      return <Mountain className={cls} />;
    case 'lake':
      return <Waves className={cls} />;
    case 'flower':
      return <Flower2 className={cls} />;
    case 'beehive':
      return <Bug className={cls} />;
    case 'cloud':
      return <Cloud className={cls} />;
    case 'snowcloud':
      return <CloudSnow className={cls} />;
    case 'rainbow':
      return <Rainbow className={cls} />;
    case 'shootingstar':
      return <Sparkles className={cls} />;
    case 'villager':
      return <Users className={cls} />;
    case 'sheep':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cls}
          aria-hidden="true"
        >
          <path d="M8 15a4 4 0 0 1-2-7.5 4.5 4.5 0 0 1 8.5-1A3.5 3.5 0 0 1 18 10a3.5 3.5 0 0 1-1 6.8H8Z" />
          <path d="M9 17v3" />
          <path d="M15 17v3" />
        </svg>
      );
    case 'raise':
      return <ArrowUpFromLine className={cls} />;
    case 'lower':
      return <ArrowDownToLine className={cls} />;
    case 'remove':
      return <Eraser className={cls} />;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PocketWorldController | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [worldState, setWorldState] = useState<WorldState>({
    planetName: 'Little Meadow',
    population: 12,
    happiness: 96,
    dayCount: 1,
    activeTool: 'tree',
    activeView: 'orb',
    celestialFocus: 'earth',
    activeTheme: 'meadow',
    interactionMode: 'spin',
    autoRotate: false,
    zoomPercent: 100,
    rotationDeg: {
      yaw: 0,
      pitch: 0,
      roll: 0,
    },
    timeMode: 'auto',
    timeOfDay: 0.24,
    tourActive: false,
    tourElapsed: 0,
    tourPhase: '',
    spacePlanets: [],
    focusedPlanetId: null,
    showCoordinateAxes: false,
    coordinatePlacementMode: false,
    placementHeightY: 0,
    objectCounts: {
      houses: 4,
      trees: 22,
      windmills: 1,
      lighthouses: 2,
      villagers: 12,
      sheep: 8,
      clouds: 3,
      flowers: 5,
      boats: 3,
    },
  });

  const [initialRoomFromUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 24);
  });

  const [isEditingName, setIsEditingName] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [coordinatesOpen, setCoordinatesOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(
    Boolean(initialRoomFromUrl),
  );
  const [multiplayerState, setMultiplayerState] =
    useState<MultiplayerClientState>(() => ({
      status: 'disconnected',
      roomId: initialRoomFromUrl || 'meadow-1',
      selfId: null,
      players: [],
      snowNodes: [],
      boss: null,
      chat: [],
      drivingEnabled: true,
      followSelf: false,
      localPlowActive: true,
      localCargoMass: 0,
      localCargoType: 'snow',
      localCharacterId: 'red_plow',
      localPlayerName: 'Bác Tài Tuyết',
      bossBanner: null,
      error: null,
    }));
  const multiplayerClientRef = useRef<SnowPlowMultiplayerClient | null>(null);
  const [hoverCoord, setHoverCoord] = useState<{
    x: number;
    y: number;
    z: number;
  } | null>(null);
  const [spaceDraft, setSpaceDraft] = useState<SpacePlanetConfig>({
    name: 'Kepler X-01',
    x: 3.4,
    y: 1.2,
    z: -1.8,
    radius: 0.65,
    themeId: 'saturn',
    ringOverride: 'auto',
    seed: 42,
    spinSpeed: 0.35,
    orbitOrigin: false,
  });
  const spaceDraftRef = useRef<SpacePlanetConfig>(spaceDraft);
  const [sidebarTooltip, setSidebarTooltip] =
    useState<SidebarTooltipData | null>(null);

  useEffect(() => {
    spaceDraftRef.current = spaceDraft;
  }, [spaceDraft]);

  const showSidebarTooltip = (
    el: HTMLElement,
    info: {
      readonly id: string;
      readonly label: string;
      readonly description: string;
      readonly category?: string;
    },
  ) => {
    const rect = el.getBoundingClientRect();
    const anchorY = rect.top + rect.height / 2;
    const clampedY = Math.min(
      Math.max(anchorY, 48),
      Math.max(48, window.innerHeight - 48),
    );
    const rightOffset = Math.max(72, window.innerWidth - rect.left + 10);
    setSidebarTooltip({
      ...info,
      anchorY,
      clampedY,
      rightOffset,
    });
  };

  const hideSidebarTooltip = (id?: string) => {
    setSidebarTooltip((prev) => {
      if (!prev) return null;
      if (id !== undefined && prev.id !== id) return prev;
      return null;
    });
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new PocketWorldController(container, setWorldState);
    controllerRef.current = controller;

    controller.setCoordinateCallbacks(
      (x, y, z) => {
        const d = spaceDraftRef.current;
        const theme =
          WORLD_THEMES.find((t) => t.id === d.themeId) ?? WORLD_THEMES[0];
        controller.createSpacePlanet(
          {
            ...d,
            name: d.name.trim() || theme.planetName,
            x,
            y,
            z,
          },
          false,
        );
        setSpaceDraft((prev) => ({
          ...prev,
          x,
          y,
          z,
          seed: Math.floor(Math.random() * 900) + 1,
        }));
      },
      (coord) => {
        setHoverCoord(coord);
      },
    );

    const mpClient = new SnowPlowMultiplayerClient({
      onStatusChange: (status, error = null) => {
        setMultiplayerState((prev) => ({
          ...prev,
          status,
          error,
        }));
      },
      onInit: ({ roomId, selfId, players, snowNodes, boss, chat }) => {
        setMultiplayerState((prev) => {
          controller.setMultiplayerDrivingEnabled(prev.drivingEnabled);
          controller.setMultiplayerFollowSelf(prev.followSelf);
          controller.syncMultiplayerRoom(selfId, players, snowNodes, boss);
          const selfPlayer = players.find((p) => p.id === selfId);
          return {
            ...prev,
            roomId,
            selfId,
            players,
            snowNodes,
            boss,
            localCargoMass: selfPlayer?.cargoMass ?? 0,
            localCargoType: selfPlayer?.cargoType ?? 'snow',
            chat,
            error: null,
          };
        });
      },
      onPlayerJoined: (player) => {
        controller.upsertMultiplayerPlayer(player);
        setMultiplayerState((prev) => {
          if (prev.players.some((p) => p.id === player.id)) {
            return {
              ...prev,
              players: prev.players.map((p) =>
                p.id === player.id ? player : p,
              ),
            };
          }
          return { ...prev, players: [...prev.players, player] };
        });
      },
      onPlayerUpdated: (player) => {
        controller.upsertMultiplayerPlayer(player);
        setMultiplayerState((prev) => ({
          ...prev,
          players: prev.players.some((p) => p.id === player.id)
            ? prev.players.map((p) => (p.id === player.id ? player : p))
            : [...prev.players, player],
        }));
      },
      onPlayerLeft: (playerId) => {
        controller.removeMultiplayerPlayer(playerId);
        setMultiplayerState((prev) => ({
          ...prev,
          players: prev.players.filter((p) => p.id !== playerId),
        }));
      },
      onPlayerEmote: (playerId, emote, emoteUntil) => {
        controller.applyMultiplayerEmote(playerId, emote, emoteUntil);
      },
      onSnowCollected: (nodeId, playerId, snowCleared, respawnAt) => {
        controller.applySnowCollected(nodeId, playerId, snowCleared);
        setMultiplayerState((prev) => ({
          ...prev,
          snowNodes: prev.snowNodes.map((n) =>
            n.id === nodeId ? { ...n, active: false, respawnAt } : n,
          ),
          players: prev.players.map((p) =>
            p.id === playerId ? { ...p, snowCleared } : p,
          ),
        }));
      },
      onSnowRespawned: (nodes) => {
        controller.applySnowRespawned(nodes);
        const byId = new Map(nodes.map((n) => [n.id, n]));
        setMultiplayerState((prev) => ({
          ...prev,
          snowNodes: prev.snowNodes.map((n) => byId.get(n.id) ?? n),
        }));
      },
      onBossUpdated: (boss) => {
        controller.applyBossUpdated(boss);
        setMultiplayerState((prev) => ({
          ...prev,
          boss,
        }));
      },
      onBossHit: (data) => {
        controller.applyBossHit(data);
        setMultiplayerState((prev) => ({
          ...prev,
          boss: data.boss,
          localCargoMass:
            data.attackerId === prev.selfId
              ? data.attackerCargoMass
              : prev.localCargoMass,
          players: prev.players.map((p) =>
            p.id === data.attackerId
              ? {
                  ...p,
                  snowCleared: data.attackerSnowCleared,
                  cargoMass: data.attackerCargoMass,
                }
              : p,
          ),
        }));
      },
      onBossDefeated: (data) => {
        controller.applyBossDefeated(
          data.boss,
          data.killerId,
          data.killerSnowCleared,
        );
        setMultiplayerState((prev) => ({
          ...prev,
          boss: data.boss,
          bossBanner: `🏆 ${data.killerName} đã hạ gục Vua Băng Giá! +200❄`,
          players: prev.players.map((p) =>
            p.id === data.killerId
              ? {
                  ...p,
                  bossKills: data.killerBossKills,
                  snowCleared: data.killerSnowCleared,
                }
              : p,
          ),
        }));
      },
      onChatMessage: (message) => {
        setMultiplayerState((prev) => {
          if (prev.chat.some((m) => m.id === message.id)) return prev;
          return {
            ...prev,
            chat: [...prev.chat.slice(-39), message],
          };
        });
      },
    });
    multiplayerClientRef.current = mpClient;

    controller.setMultiplayerCallbacks(
      (dir, yaw, speed, plowActive, boostActive, cargoMass, cargoType) => {
        mpClient.sendMove(
          dir,
          yaw,
          speed,
          plowActive,
          boostActive,
          cargoMass,
          cargoType,
        );
      },
      (plowActive) => {
        setMultiplayerState((prev) => ({
          ...prev,
          localPlowActive: plowActive,
        }));
      },
      (mode, cargoMass, cargoType, originDir) => {
        mpClient.sendAttackBoss(mode, cargoMass, cargoType, originDir);
      },
      (cargoMass, cargoType) => {
        setMultiplayerState((prev) => ({
          ...prev,
          localCargoMass: cargoMass,
          localCargoType: cargoType,
        }));
      },
    );

    if (initialRoomFromUrl) {
      mpClient.connect(initialRoomFromUrl, 'Bác Tài Tuyết', 'red_plow');
    }

    const canvas = container.querySelector('canvas');
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };

    if (canvas) {
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);
    }

    return () => {
      if (canvas) {
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
      }
      mpClient.disconnect();
      multiplayerClientRef.current = null;
      controller.dispose();
      controllerRef.current = null;
    };
  }, [initialRoomFromUrl]);

  useEffect(() => {
    if (!multiplayerState.bossBanner) return;
    const timer = window.setTimeout(() => {
      setMultiplayerState((prev) => ({ ...prev, bossBanner: null }));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [multiplayerState.bossBanner]);

  useEffect(() => {
    if (!filtersOpen && !sidebarTooltip) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFiltersOpen(false);
        setSidebarTooltip(null);
      }
    };
    const onResize = () => setSidebarTooltip(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [filtersOpen, sidebarTooltip]);

  const handleSelectTool = (tool: ToolId) => {
    controllerRef.current?.setTool(tool);
  };

  const handleSelectView = (view: CameraViewId) => {
    controllerRef.current?.stopTour();
    controllerRef.current?.applyCameraPreset(view);
  };

  const handleSelectTimeMode = (mode: TimeMode) => {
    controllerRef.current?.setTimeMode(mode);
  };

  const handleGrow = () => {
    controllerRef.current?.triggerGrowVillage();
  };

  const handleToggleTour = () => {
    setFiltersOpen(false);
    setThemesOpen(false);
    setCoordinatesOpen(false);
    setMultiplayerOpen(false);
    if (worldState.tourActive) {
      controllerRef.current?.stopTour();
    } else {
      controllerRef.current?.startTour();
    }
  };

  const handleSelectTheme = (themeId: WorldThemeId, syncName: boolean) => {
    controllerRef.current?.setWorldTheme(themeId, syncName);
  };

  const handleOpenCoordinates = () => {
    setFiltersOpen(false);
    setThemesOpen(false);
    setMultiplayerOpen(false);
    setCoordinatesOpen((prev) => {
      const next = !prev;
      if (next && !worldState.showCoordinateAxes) {
        controllerRef.current?.setShowCoordinateAxes(true);
      }
      return next;
    });
  };

  const handleConnectMultiplayer = (
    roomId: string,
    name: string,
    characterId: SnowPlowCharacterId,
  ) => {
    const cleanRoom =
      roomId
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 24) || 'meadow-1';
    const cleanName = name.trim() || 'Bác Tài Tuyết';
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('room', cleanRoom);
      window.history.replaceState(null, '', nextUrl.toString());
    }
    setMultiplayerState((prev) => ({
      ...prev,
      roomId: cleanRoom,
      localPlayerName: cleanName,
      localCharacterId: characterId,
    }));
    multiplayerClientRef.current?.connect(cleanRoom, cleanName, characterId);
  };

  const handleOpenMultiplayer = () => {
    setFiltersOpen(false);
    setThemesOpen(false);
    setCoordinatesOpen(false);
    setMultiplayerOpen((prev) => {
      const next = !prev;
      if (next && multiplayerState.status === 'disconnected') {
        handleConnectMultiplayer(
          multiplayerState.roomId,
          multiplayerState.localPlayerName,
          multiplayerState.localCharacterId,
        );
      }
      return next;
    });
  };

  const handleDisconnectMultiplayer = () => {
    multiplayerClientRef.current?.disconnect();
    controllerRef.current?.clearMultiplayerEntities();
    setMultiplayerState((prev) => ({
      ...prev,
      status: 'disconnected',
      selfId: null,
      players: [],
      snowNodes: [],
      boss: null,
      localCargoMass: 0,
      bossBanner: null,
      chat: [],
    }));
  };

  const handleChangeMultiplayerProfile = (
    name: string,
    characterId: SnowPlowCharacterId,
  ) => {
    setMultiplayerState((prev) => ({
      ...prev,
      localPlayerName: name,
      localCharacterId: characterId,
    }));
    if (multiplayerState.status === 'connected') {
      multiplayerClientRef.current?.updateProfile(name, characterId);
    }
  };

  const handleToggleDriving = (enabled: boolean) => {
    setMultiplayerState((prev) => ({
      ...prev,
      drivingEnabled: enabled,
    }));
    controllerRef.current?.setMultiplayerDrivingEnabled(enabled);
  };

  const handleToggleFollowSelf = (enabled: boolean) => {
    setMultiplayerState((prev) => ({
      ...prev,
      followSelf: enabled,
    }));
    controllerRef.current?.setMultiplayerFollowSelf(enabled);
  };

  const handleTogglePlowBlade = (active: boolean) => {
    setMultiplayerState((prev) => ({
      ...prev,
      localPlowActive: active,
    }));
    controllerRef.current?.setLocalPlowActive(active);
  };

  const handleDustSnow = () => {
    controllerRef.current?.dustPlanetWithSnow();
    multiplayerClientRef.current?.sendResetSnow();
  };

  const handleTogglePlacementMode = (enabled: boolean, heightY?: number) => {
    const theme =
      WORLD_THEMES.find((t) => t.id === spaceDraft.themeId) ?? WORLD_THEMES[0];
    controllerRef.current?.setCoordinatePlacementMode(
      enabled,
      heightY ?? spaceDraft.y,
      spaceDraft.radius,
      theme.swatches[0],
    );
  };

  const handleDraftChange = (next: SpacePlanetConfig) => {
    spaceDraftRef.current = next;
    setSpaceDraft(next);
    if (worldState.coordinatePlacementMode) {
      const theme =
        WORLD_THEMES.find((t) => t.id === next.themeId) ?? WORLD_THEMES[0];
      controllerRef.current?.setCoordinatePlacementMode(
        true,
        next.y,
        next.radius,
        theme.swatches[0],
      );
    }
  };

  const handleCreateSampleConstellation = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.createSpacePlanet(
      {
        name: 'Hành Hỏa',
        x: 3.8,
        y: 1.4,
        z: -2.2,
        radius: 0.62,
        themeId: 'hoa',
        ringOverride: 'auto',
        seed: 17,
        spinSpeed: 0.42,
        orbitOrigin: false,
      },
      false,
    );
    ctrl.createSpacePlanet(
      {
        name: 'Sao Thổ',
        x: -4.2,
        y: 2.0,
        z: -2.8,
        radius: 0.78,
        themeId: 'saturn',
        ringOverride: 'saturn',
        seed: 64,
        spinSpeed: 0.28,
        orbitOrigin: false,
      },
      false,
    );
    ctrl.createSpacePlanet(
      {
        name: 'Tinh Tú · Thìn',
        x: 2.6,
        y: -0.8,
        z: 3.6,
        radius: 0.72,
        themeId: 'thin',
        ringOverride: 'zodiac',
        seed: 88,
        spinSpeed: 0.35,
        orbitOrigin: false,
      },
      false,
    );
    ctrl.frameWholeCoordinateSystem();
  };

  const activeThemeDef =
    WORLD_THEMES.find((t) => t.id === worldState.activeTheme) ??
    WORLD_THEMES[0];

  const focusedSpacePlanet = worldState.focusedPlanetId
    ? worldState.spacePlanets.find((p) => p.id === worldState.focusedPlanetId) ??
      null
    : null;

  const orderedTools = TOOL_GROUPS.flatMap((group) =>
    TOOL_DEFINITIONS.filter((t) => t.category === group.category),
  );

  return (
    <div className="flex w-screen h-screen overflow-hidden select-none bg-[#221d2b]">
      {/* Left Column: 3D Three.js Canvas Viewport */}
      <div className="relative flex-1 min-w-0 h-full">
        <div
          ref={mountRef}
          className={`w-full h-full ${
            worldState.coordinatePlacementMode
              ? 'cursor-crosshair'
              : worldState.interactionMode === 'orbit'
                ? 'cursor-move'
                : 'cursor-grab active:cursor-grabbing'
          }`}
          aria-label="Interactive 3D Pocket World Terrarium Planet"
        />

        {/* Celestial Scale Focus Bar & Focused X,Y,Z Planet Banner */}
        {!worldState.tourActive && !webglLost && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] flex flex-col items-center gap-1.5">
            <div
              role="toolbar"
              aria-label="Chọn thiên thể quan sát theo tỷ lệ thực"
              className="px-1.5 py-1 rounded-xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-lg flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full"
            >
              {(
                [
                  {
                    id: 'earth',
                    label: 'Trái Đất',
                    icon: <Globe className="w-3.5 h-3.5 shrink-0" />,
                  },
                  {
                    id: 'moon',
                    label: 'Mặt Trăng',
                    icon: <Moon className="w-3.5 h-3.5 shrink-0" />,
                  },
                  {
                    id: 'sun',
                    label: 'Mặt Trời (0,0,0)',
                    icon: <Sun className="w-3.5 h-3.5 shrink-0" />,
                  },
                  {
                    id: 'earth_moon',
                    label: 'Trái Đất – Trăng',
                    icon: <Orbit className="w-3.5 h-3.5 shrink-0" />,
                  },
                  {
                    id: 'solar_system',
                    label: 'Hệ Mặt Trời',
                    icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />,
                  },
                ] as {
                  id: CelestialFocusTarget;
                  label: string;
                  icon: React.ReactNode;
                }[]
              ).map((item) => {
                const active =
                  worldState.celestialFocus === item.id && !focusedSpacePlanet;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      controllerRef.current?.focusCelestialBody(item.id)
                    }
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
                        : 'text-[#4a3e33] hover:bg-[#eae1d3]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {focusedSpacePlanet && (
              <div className="px-3 py-1.5 rounded-xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-lg flex items-center gap-2.5">
                <Axis3d className="w-3.5 h-3.5 text-[#4c6b3c] shrink-0" />
                <span className="text-xs font-semibold text-[#2b221b] truncate">
                  {focusedSpacePlanet.name}
                </span>
                <span className="hidden sm:inline text-[11px] text-[#695b4c] font-mono-tabular whitespace-nowrap">
                  ({focusedSpacePlanet.x}, {focusedSpacePlanet.y},{' '}
                  {focusedSpacePlanet.z})
                </span>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.focusSpacePlanet(null)}
                  className="px-2 py-1 rounded-lg bg-[#f3ede2] border border-[#d6c8b4] text-[11px] font-medium text-[#2b221b] hover:bg-[#e8decb] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Home className="w-3 h-3 shrink-0" />
                  <span>Về Trái Đất</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* 3D Zoom & Rotation Navigation Dock */}
        {!worldState.tourActive && !webglLost && (
          <WorldNavigationDock
            worldState={worldState}
            onSetInteractionMode={(mode) =>
              controllerRef.current?.setInteractionMode(mode)
            }
            onSetAutoRotate={(enabled) =>
              controllerRef.current?.setAutoRotate(enabled)
            }
            onZoomBy={(factor) => controllerRef.current?.zoomBy(factor)}
            onSetZoomPercent={(pct) =>
              controllerRef.current?.setZoomPercent(pct)
            }
            onRotateWorld={(yaw, pitch, roll, smooth) =>
              controllerRef.current?.rotateWorldBy(yaw, pitch, roll, smooth)
            }
            onOrbitCamera={(az, pol) =>
              controllerRef.current?.orbitCameraBy(az, pol)
            }
            onSnapOrientation={(preset) =>
              controllerRef.current?.snapPlanetOrientation(preset)
            }
            onSelectCameraView={handleSelectView}
            onResetView={() => controllerRef.current?.resetWorldView()}
            onOpenThemes={() => {
              setFiltersOpen(false);
              setCoordinatesOpen(false);
              setMultiplayerOpen(false);
              setThemesOpen(true);
            }}
            onOpenCoordinates={handleOpenCoordinates}
            coordinatesOpen={coordinatesOpen}
            onOpenMultiplayer={handleOpenMultiplayer}
            multiplayerOpen={multiplayerOpen}
            multiplayerCount={multiplayerState.players.length}
          />
        )}

        {/* X, Y, Z Coordinate Space Planet Creator Panel */}
        {!worldState.tourActive && !webglLost && (
          <SpaceCoordinatePanel
            isOpen={coordinatesOpen}
            spacePlanets={worldState.spacePlanets}
            focusedPlanetId={worldState.focusedPlanetId}
            showCoordinateAxes={worldState.showCoordinateAxes}
            coordinatePlacementMode={worldState.coordinatePlacementMode}
            placementHeightY={worldState.placementHeightY}
            hoverCoord={hoverCoord}
            draft={spaceDraft}
            onDraftChange={handleDraftChange}
            onClose={() => setCoordinatesOpen(false)}
            onToggleAxes={(visible) =>
              controllerRef.current?.setShowCoordinateAxes(visible)
            }
            onTogglePlacementMode={handleTogglePlacementMode}
            onCreatePlanet={(config) =>
              controllerRef.current?.createSpacePlanet(config, true)
            }
            onUpdatePlanet={(id, patch) =>
              controllerRef.current?.updateSpacePlanet(id, patch)
            }
            onRemovePlanet={(id) =>
              controllerRef.current?.removeSpacePlanet(id)
            }
            onFocusPlanet={(id) => controllerRef.current?.focusSpacePlanet(id)}
            onFrameAll={() =>
              controllerRef.current?.frameWholeCoordinateSystem()
            }
            onCreateSampleConstellation={handleCreateSampleConstellation}
          />
        )}

        {/* Boss Defeated Celebration Banner */}
        {!worldState.tourActive && !webglLost && multiplayerState.bossBanner && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100%-24px)] px-4 py-2 rounded-xl bg-[#eef4fb] border border-[#93c5fd] text-[#1e3a8a] shadow-xl text-xs font-semibold text-center">
            {multiplayerState.bossBanner}
          </div>
        )}

        {/* Cozy Snow Plow Multiplayer Panel & On-Screen Driving Pad */}
        {!worldState.tourActive && !webglLost && (
          <>
            <MultiplayerPlowPanel
              isOpen={multiplayerOpen}
              state={multiplayerState}
              onClose={() => setMultiplayerOpen(false)}
              onConnect={handleConnectMultiplayer}
              onDisconnect={handleDisconnectMultiplayer}
              onChangeProfile={handleChangeMultiplayerProfile}
              onToggleDriving={handleToggleDriving}
              onToggleFollowSelf={handleToggleFollowSelf}
              onTogglePlowBlade={handleTogglePlowBlade}
              onSendEmote={(emote: PlowEmoteType) =>
                multiplayerClientRef.current?.sendEmote(emote)
              }
              onDustSnow={handleDustSnow}
              onFocusPlayer={(playerId) =>
                controllerRef.current?.focusMultiplayerPlayer(playerId)
              }
              onFocusBoss={() => controllerRef.current?.focusBoss()}
              onThrowCargoAtBoss={() =>
                controllerRef.current?.triggerLaunchCargoAtBoss()
              }
              onSpawnBoss={() => multiplayerClientRef.current?.sendSpawnBoss()}
              onSendChat={(text) =>
                multiplayerClientRef.current?.sendChat(text)
              }
            />
            <SnowPlowDrivingOverlay
              visible={
                multiplayerState.status === 'connected' &&
                multiplayerState.drivingEnabled &&
                !coordinatesOpen
              }
              plowActive={multiplayerState.localPlowActive}
              selfScore={
                multiplayerState.players.find(
                  (p) => p.id === multiplayerState.selfId,
                )?.snowCleared ?? 0
              }
              cargoMass={multiplayerState.localCargoMass}
              cargoType={multiplayerState.localCargoType}
              boss={multiplayerState.boss}
              onDriveInput={(forward, turn, boost) =>
                controllerRef.current?.setVirtualDriveInput(
                  forward,
                  turn,
                  boost,
                )
              }
              onTogglePlow={() =>
                handleTogglePlowBlade(!multiplayerState.localPlowActive)
              }
              onBoostEmote={() =>
                multiplayerClientRef.current?.sendEmote('sparkle')
              }
              onThrowAtBoss={() =>
                controllerRef.current?.triggerLaunchCargoAtBoss()
              }
              onFocusBoss={() => controllerRef.current?.focusBoss()}
            />
          </>
        )}

        {/* WebGL Context Lost Fallback */}
        {webglLost && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#231e2d]/90 text-[#faf6ee]">
            <div className="max-w-md p-6 text-center bg-[#322b3f] rounded-xl border border-white/10">
              <h2 className="text-xl font-semibold mb-2">
                Terrarium Viewport Paused
              </h2>
              <p className="text-sm text-[#d6cee2]">
                The 3D WebGL context was interrupted. Reload or restore the tab
                to resume inspecting {worldState.planetName}.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Right Column: Desktop Thin Icon-Only Side Panel (Hidden on mobile and during 30s Tour) */}
      {!worldState.tourActive && (
        <aside
          aria-label="Terrarium controls and tool dock"
          onMouseLeave={() => hideSidebarTooltip()}
          className="hidden md:flex w-16 shrink-0 h-full bg-[#faf5ec] border-l border-[#e2d7c5] text-[#382f27] flex-col items-center py-3 gap-2.5 z-20"
        >
          <button
            type="button"
            onClick={() => {
              hideSidebarTooltip();
              setThemesOpen(false);
              setFiltersOpen(true);
            }}
            onMouseEnter={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'filters',
                label: 'Filters & World Controls',
                category: 'World Controls',
                description:
                  'Planet stats, Grow, 30s Tour, camera views & lighting',
              })
            }
            onMouseLeave={() => hideSidebarTooltip('filters')}
            onFocus={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'filters',
                label: 'Filters & World Controls',
                category: 'World Controls',
                description:
                  'Planet stats, Grow, 30s Tour, camera views & lighting',
              })
            }
            onBlur={() => hideSidebarTooltip('filters')}
            aria-label="Open Filters and World Controls"
            aria-describedby={
              sidebarTooltip?.id === 'filters'
                ? 'sidebar-button-tooltip'
                : undefined
            }
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-[#382f27] text-[#fcf8f0] border border-[#261f19] hover:bg-[#4d4136] active:scale-95 transition-all cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              hideSidebarTooltip();
              setFiltersOpen(false);
              setCoordinatesOpen(false);
              setThemesOpen(true);
            }}
            onMouseEnter={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'themes',
                label: `Theme: ${activeThemeDef.name}`,
                category: 'World Themes',
                description:
                  '4 Mùa, Ngũ Hành, Hệ Mặt Trời, Lễ Tết (Noel, Tết) & 12 Con Giáp',
              })
            }
            onMouseLeave={() => hideSidebarTooltip('themes')}
            onFocus={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'themes',
                label: `Theme: ${activeThemeDef.name}`,
                category: 'World Themes',
                description:
                  '4 Mùa, Ngũ Hành, Hệ Mặt Trời, Lễ Tết (Noel, Tết) & 12 Con Giáp',
              })
            }
            onBlur={() => hideSidebarTooltip('themes')}
            aria-label="Open World Themes"
            aria-describedby={
              sidebarTooltip?.id === 'themes'
                ? 'sidebar-button-tooltip'
                : undefined
            }
            className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-[#f3ede2] border border-[#e2d7c5] text-[#382f27] hover:bg-[#eae1d3] active:scale-95 transition-all cursor-pointer"
          >
            <Palette className="w-4 h-4 shrink-0 text-[#4c6b3c]" />
          </button>

          <button
            type="button"
            onClick={() => {
              hideSidebarTooltip();
              handleOpenCoordinates();
            }}
            onMouseEnter={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'coordinates',
                label: `Hệ toạ độ X, Y, Z (${worldState.spacePlanets.length})`,
                category: 'Spacetime Meta',
                description:
                  'Tạo, di chuyển và quản lý các hành tinh mới tại bất kỳ toạ độ X, Y, Z nào',
              })
            }
            onMouseLeave={() => hideSidebarTooltip('coordinates')}
            onFocus={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'coordinates',
                label: `Hệ toạ độ X, Y, Z (${worldState.spacePlanets.length})`,
                category: 'Spacetime Meta',
                description:
                  'Tạo, di chuyển và quản lý các hành tinh mới tại bất kỳ toạ độ X, Y, Z nào',
              })
            }
            onBlur={() => hideSidebarTooltip('coordinates')}
            aria-label="Mở hệ toạ độ X, Y, Z"
            aria-pressed={coordinatesOpen}
            aria-describedby={
              sidebarTooltip?.id === 'coordinates'
                ? 'sidebar-button-tooltip'
                : undefined
            }
            className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border active:scale-95 transition-all cursor-pointer ${
              coordinatesOpen
                ? 'bg-[#382f27] border-[#261f19] text-[#fcf8f0]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#382f27] hover:bg-[#eae1d3]'
            }`}
          >
            <Axis3d
              className={`w-4 h-4 shrink-0 ${
                coordinatesOpen ? 'text-[#a6cfa0]' : 'text-[#4c6b3c]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              hideSidebarTooltip();
              handleOpenMultiplayer();
            }}
            onMouseEnter={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'multiplayer',
                label: `Cozy Snow Plow (${multiplayerState.players.length})`,
                category: 'Đa người chơi',
                description:
                  'Chọn xe ủi tuyết, lái cùng bạn bè trên hành tinh và dọn đống tuyết trực tuyến',
              })
            }
            onMouseLeave={() => hideSidebarTooltip('multiplayer')}
            onFocus={(e) =>
              showSidebarTooltip(e.currentTarget, {
                id: 'multiplayer',
                label: `Cozy Snow Plow (${multiplayerState.players.length})`,
                category: 'Đa người chơi',
                description:
                  'Chọn xe ủi tuyết, lái cùng bạn bè trên hành tinh và dọn đống tuyết trực tuyến',
              })
            }
            onBlur={() => hideSidebarTooltip('multiplayer')}
            aria-label="Mở chế độ đa người chơi Cozy Snow Plow"
            aria-pressed={multiplayerOpen}
            aria-describedby={
              sidebarTooltip?.id === 'multiplayer'
                ? 'sidebar-button-tooltip'
                : undefined
            }
            className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border active:scale-95 transition-all cursor-pointer ${
              multiplayerOpen
                ? 'bg-[#264669] border-[#1d3550] text-[#f2f7fc]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#382f27] hover:bg-[#eae1d3]'
            }`}
          >
            <Snowflake
              className={`w-4 h-4 shrink-0 ${
                multiplayerOpen ? 'text-[#a8d8ff]' : 'text-[#2863a8]'
              }`}
            />
          </button>

          <div className="w-8 h-px bg-[#e2d7c5] shrink-0" aria-hidden="true" />

          <div
            onScroll={() => hideSidebarTooltip()}
            className="flex-1 w-full flex flex-col items-center gap-2 overflow-y-auto no-scrollbar py-0.5"
            role="toolbar"
            aria-orientation="vertical"
            aria-label="World building tools"
          >
            {orderedTools.map((tool, idx) => {
              const isSelected = worldState.activeTool === tool.id;
              const groupTitle = TOOL_GROUPS.find(
                (g) => g.category === tool.category,
              )?.title;
              const showGroupDivider =
                idx > 0 && orderedTools[idx - 1].category !== tool.category;
              return (
                <React.Fragment key={tool.id}>
                  {showGroupDivider && (
                    <div
                      className="w-6 h-px bg-[#e2d7c5] shrink-0 my-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => handleSelectTool(tool.id)}
                    onMouseEnter={(e) =>
                      showSidebarTooltip(e.currentTarget, {
                        id: tool.id,
                        label: tool.label,
                        category: groupTitle,
                        description: tool.description,
                      })
                    }
                    onMouseLeave={() => hideSidebarTooltip(tool.id)}
                    onFocus={(e) =>
                      showSidebarTooltip(e.currentTarget, {
                        id: tool.id,
                        label: tool.label,
                        category: groupTitle,
                        description: tool.description,
                      })
                    }
                    onBlur={() => hideSidebarTooltip(tool.id)}
                    aria-label={`${tool.label}: ${tool.description}`}
                    aria-pressed={isSelected}
                    aria-describedby={
                      sidebarTooltip?.id === tool.id
                        ? 'sidebar-button-tooltip'
                        : undefined
                    }
                    className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? `${tool.accentBg} ${tool.accentBorder} ${tool.accentText} shadow-xs`
                        : 'bg-[#f3ede2] border-[#e2d7c5] text-[#54483c] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                    }`}
                  >
                    {renderToolIcon(tool.id)}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </aside>
      )}

      {/* Instant Floating Tooltip for Desktop Right-Sidebar Buttons */}
      {!worldState.tourActive && !filtersOpen && !themesOpen && sidebarTooltip && (
        <div
          id="sidebar-button-tooltip"
          role="tooltip"
          style={{
            top: `${sidebarTooltip.clampedY}px`,
            right: `${sidebarTooltip.rightOffset}px`,
          }}
          className="hidden md:block fixed z-50 -translate-y-1/2 pointer-events-none w-max max-w-[244px] rounded-xl bg-[#2b231d]/95 text-[#fcf8f0] border border-[#524336] px-3 py-2 shadow-xl backdrop-blur-xs"
        >
          {(sidebarTooltip.category ||
            sidebarTooltip.id === worldState.activeTool) && (
            <div className="flex items-center justify-between gap-2 mb-0.5">
              {sidebarTooltip.category && (
                <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#c4b29d]">
                  {sidebarTooltip.category}
                </span>
              )}
              {sidebarTooltip.id === worldState.activeTool && (
                <span className="px-1.5 py-0.5 rounded bg-[#4c6b3c] text-[#eef8e8] text-[9px] font-semibold uppercase tracking-wider leading-none shrink-0">
                  Active
                </span>
              )}
            </div>
          )}
          <div className="text-xs font-semibold text-[#fffaf2] leading-snug">
            {sidebarTooltip.label}
          </div>
          <p className="mt-0.5 text-[11px] leading-snug text-[#dfd4c5]">
            {sidebarTooltip.description}
          </p>
          <span
            aria-hidden="true"
            style={{
              top: `calc(50% + ${Math.min(
                Math.max(sidebarTooltip.anchorY - sidebarTooltip.clampedY, -24),
                24,
              )}px)`,
            }}
            className="absolute -right-[5px] -translate-y-1/2 w-2.5 h-2.5 rotate-45 bg-[#2b231d] border-t border-r border-[#524336]"
          />
        </div>
      )}

      {/* Desktop Modal for Filters (Planet Info, Grow & 30s Tour, Camera View, Lighting & Sky) */}
      {!worldState.tourActive && filtersOpen && (
        <div className="hidden md:flex fixed inset-0 z-40 items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setFiltersOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
            className="relative z-10 w-full max-w-sm max-h-[85vh] bg-[#faf5ec] text-[#382f27] rounded-2xl border border-[#e2d7c5] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 flex items-center justify-between border-b border-[#e6dccb] shrink-0">
              <h2 className="text-sm font-semibold text-[#2b221b]">Filters</h2>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close Filters"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#594d40] hover:bg-[#eae1d3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-5 overflow-y-auto">
              {/* 1. Planet Identity & Live Stats */}
              <section className="flex flex-col gap-1.5 pb-3 border-b border-[#e6dccb]">
                <div className="flex items-center justify-between gap-2">
                  {isEditingName ? (
                    <input
                      ref={nameInputRef}
                      type="text"
                      value={worldState.planetName}
                      maxLength={28}
                      onChange={(e) =>
                        setWorldState((prev) => ({
                          ...prev,
                          planetName: e.target.value,
                        }))
                      }
                      onBlur={() => {
                        if (!worldState.planetName.trim()) {
                          setWorldState((prev) => ({
                            ...prev,
                            planetName: 'Little Meadow',
                          }));
                        }
                        setIsEditingName(false);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          nameInputRef.current?.blur();
                        }
                      }}
                      aria-label="Planet Name"
                      className="w-full px-2 py-0.5 text-lg font-semibold bg-[#fffdf9] border border-[#cbbba3] rounded text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                      autoFocus
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsEditingName(true)}
                      className="group flex items-center gap-1.5 text-left cursor-pointer focus:outline-none"
                      title="Click to rename planet"
                    >
                      <h3 className="text-lg font-semibold tracking-tight text-[#2b221b] group-hover:text-[#4e6e3a] transition-colors">
                        {worldState.planetName}
                      </h3>
                      <Pencil className="w-3.5 h-3.5 text-[#8c7d6b] opacity-70 group-hover:opacity-100 transition-opacity" />
                    </button>
                  )}
                </div>

                <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-[#594d40] font-mono-tabular">
                  <span>
                    Pop{' '}
                    <strong className="font-semibold text-[#2b221b]">
                      {worldState.population}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Happy{' '}
                    <strong className="font-semibold text-[#2e5926]">
                      {worldState.happiness}%
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Day{' '}
                    <strong className="font-semibold text-[#2b221b]">
                      {worldState.dayCount}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[#695b4c] font-mono-tabular pt-0.5">
                  <span>{worldState.objectCounts.houses} Homes</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.trees} Trees</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.boats} Boats</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.sheep} Sheep</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.clouds} Clouds</span>
                </div>
              </section>

              {/* 2. Primary Actions: Grow & 30s Tour */}
              <section className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleGrow}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#23451e] bg-[#d4ebc8] hover:bg-[#c5e3b5] border border-[#a3cf8e] rounded-xl transition-colors cursor-pointer"
                  title="Advance village development with new homes, paths, and trees"
                >
                  <Sprout className="w-3.5 h-3.5" />
                  <span>Grow</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTour}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-xl border bg-[#382f27] text-[#fcf8f0] border-[#261f19] hover:bg-[#4d4136] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>30s Tour</span>
                </button>
              </section>

              {/* 3. Camera Views */}
              <section className="flex flex-col gap-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7a6b5a]">
                  Camera View
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'orb', label: 'Orb' },
                      { id: 'surface', label: 'Surface' },
                      { id: 'orbit', label: 'Orbit' },
                      { id: 'village', label: 'Village' },
                    ] as { id: CameraViewId; label: string }[]
                  ).map((v) => {
                    const active =
                      worldState.activeView === v.id && !worldState.tourActive;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleSelectView(v.id)}
                        className={`px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e3eedc] text-[#23451e] border-[#a6cfa0] shadow-xs'
                            : 'bg-[#f3ede2] border-transparent text-[#594d40] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 4. Lighting & Time of Day */}
              <section className="flex flex-col gap-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7a6b5a]">
                  Lighting & Sky
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      {
                        id: 'auto',
                        label: 'Cycle',
                        icon: <Compass className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'day',
                        label: 'Day',
                        icon: <Sun className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'twilight',
                        label: 'Twilight',
                        icon: <Sunset className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'night',
                        label: 'Night',
                        icon: <Moon className="w-3.5 h-3.5" />,
                      },
                    ] as { id: TimeMode; label: string; icon: React.ReactNode }[]
                  ).map((m) => {
                    const active = worldState.timeMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectTimeMode(m.id)}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e1ecf7] text-[#264669] border-[#a4c2e3] shadow-xs'
                            : 'bg-[#f3ede2] border-transparent text-[#594d40] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                        }`}
                      >
                        {m.icon}
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Bar: Filters Button + Scrollable Row of Square Icon-Only Tool Buttons */}
      {!worldState.tourActive && (
        <div
          aria-label="Mobile tool dock"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#faf5ec]/95 backdrop-blur-md border-t border-[#e2d7c5] px-3 py-2.5 flex items-center gap-2.5"
        >
          <button
            type="button"
            onClick={() => {
              setThemesOpen(false);
              setFiltersOpen(true);
            }}
            className="h-11 px-3 shrink-0 flex items-center justify-center gap-1.5 rounded-xl bg-[#382f27] text-[#fcf8f0] border border-[#261f19] text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            aria-label="Open Filters"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span>Filters</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFiltersOpen(false);
              setCoordinatesOpen(false);
              setThemesOpen(true);
            }}
            className="h-11 px-3 shrink-0 flex items-center justify-center gap-1.5 rounded-xl bg-[#f3ede2] text-[#382f27] border border-[#e2d7c5] text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
            aria-label="Open World Themes"
          >
            <Palette className="w-4 h-4 shrink-0 text-[#4c6b3c]" />
            <span>Themes</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCoordinates}
            aria-pressed={coordinatesOpen}
            className={`h-11 px-3 shrink-0 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer active:scale-95 transition-transform ${
              coordinatesOpen
                ? 'bg-[#382f27] border-[#261f19] text-[#fcf8f0]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#382f27]'
            }`}
            aria-label="Mở hệ toạ độ X, Y, Z"
          >
            <Axis3d
              className={`w-4 h-4 shrink-0 ${
                coordinatesOpen ? 'text-[#a6cfa0]' : 'text-[#4c6b3c]'
              }`}
            />
            <span>X,Y,Z</span>
          </button>

          <button
            type="button"
            onClick={handleOpenMultiplayer}
            aria-pressed={multiplayerOpen}
            className={`h-11 px-3 shrink-0 flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer active:scale-95 transition-transform ${
              multiplayerOpen
                ? 'bg-[#264669] border-[#1d3550] text-[#f2f7fc]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#382f27]'
            }`}
            aria-label="Mở chế độ đa người chơi Cozy Snow Plow"
          >
            <Snowflake
              className={`w-4 h-4 shrink-0 ${
                multiplayerOpen ? 'text-[#a8d8ff]' : 'text-[#2863a8]'
              }`}
            />
            <span>Plow</span>
          </button>

          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 pr-1"
            role="toolbar"
            aria-label="World building tools"
          >
            {orderedTools.map((tool) => {
              const isSelected = worldState.activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => handleSelectTool(tool.id)}
                  title={tool.label}
                  aria-label={tool.label}
                  className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? `${tool.accentBg} ${tool.accentBorder} ${tool.accentText} shadow-xs`
                      : 'bg-[#f3ede2] border-[#e2d7c5] text-[#54483c] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                  }`}
                >
                  {renderToolIcon(tool.id)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet for Filters (Camera View, Lighting & Sky, World Info & Actions) */}
      {!worldState.tourActive && filtersOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setFiltersOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Filters"
            className="relative z-10 w-full max-h-[80vh] bg-[#faf5ec] text-[#382f27] rounded-t-3xl border-t border-[#e2d7c5] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="w-10 h-1.5 bg-[#d6c8b4] rounded-full mx-auto mt-3 mb-1 shrink-0" />
            <div className="px-4 py-2.5 flex items-center justify-between border-b border-[#e6dccb] shrink-0">
              <h2 className="text-sm font-semibold text-[#2b221b]">Filters</h2>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close Filters"
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#594d40] hover:bg-[#eae1d3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col gap-5 overflow-y-auto">
              {/* Planet Identity & Stats */}
              <section className="flex flex-col gap-1.5 pb-3 border-b border-[#e6dccb]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-[#2b221b]">
                    {worldState.planetName}
                  </span>
                  <div className="flex items-center gap-2 text-xs text-[#594d40] font-mono-tabular">
                    <span>
                      Pop <strong className="font-semibold text-[#2b221b]">{worldState.population}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Happy <strong className="font-semibold text-[#2e5926]">{worldState.happiness}%</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Day <strong className="font-semibold text-[#2b221b]">{worldState.dayCount}</strong>
                    </span>
                  </div>
                </div>
                <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-[#695b4c] font-mono-tabular">
                  <span>{worldState.objectCounts.houses} Homes</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.trees} Trees</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.boats} Boats</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.sheep} Sheep</span>
                  <span aria-hidden="true">·</span>
                  <span>{worldState.objectCounts.clouds} Clouds</span>
                </div>
              </section>

              {/* Primary Actions: Grow & 30s Tour */}
              <section className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleGrow}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-[#23451e] bg-[#d4ebc8] hover:bg-[#c5e3b5] border border-[#a3cf8e] rounded-xl transition-colors cursor-pointer"
                >
                  <Sprout className="w-3.5 h-3.5" />
                  <span>Grow</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTour}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-xl border bg-[#382f27] text-[#fcf8f0] border-[#261f19] hover:bg-[#4d4136] transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>30s Tour</span>
                </button>
              </section>

              {/* Camera View */}
              <section className="flex flex-col gap-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7a6b5a]">
                  Camera View
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'orb', label: 'Orb' },
                      { id: 'surface', label: 'Surface' },
                      { id: 'orbit', label: 'Orbit' },
                      { id: 'village', label: 'Village' },
                    ] as { id: CameraViewId; label: string }[]
                  ).map((v) => {
                    const active =
                      worldState.activeView === v.id && !worldState.tourActive;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => handleSelectView(v.id)}
                        className={`px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e3eedc] text-[#23451e] border-[#a6cfa0] shadow-xs'
                            : 'bg-[#f3ede2] border-transparent text-[#594d40] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Lighting & Sky */}
              <section className="flex flex-col gap-1.5 pb-2">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#7a6b5a]">
                  Lighting & Sky
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      {
                        id: 'auto',
                        label: 'Cycle',
                        icon: <Compass className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'day',
                        label: 'Day',
                        icon: <Sun className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'twilight',
                        label: 'Twilight',
                        icon: <Sunset className="w-3.5 h-3.5" />,
                      },
                      {
                        id: 'night',
                        label: 'Night',
                        icon: <Moon className="w-3.5 h-3.5" />,
                      },
                    ] as { id: TimeMode; label: string; icon: React.ReactNode }[]
                  ).map((m) => {
                    const active = worldState.timeMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectTimeMode(m.id)}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e1ecf7] text-[#264669] border-[#a4c2e3] shadow-xs'
                            : 'bg-[#f3ede2] border-transparent text-[#594d40] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                        }`}
                      >
                        {m.icon}
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* World Themes Browser Modal (4 Mùa, Ngũ Hành, Hệ Mặt Trời, Lễ Tết, 12 Con Giáp) */}
      {!worldState.tourActive && (
        <ThemeBrowserModal
          isOpen={themesOpen}
          activeThemeId={worldState.activeTheme}
          onClose={() => setThemesOpen(false)}
          onSelectTheme={handleSelectTheme}
        />
      )}
    </div>
  );
}
