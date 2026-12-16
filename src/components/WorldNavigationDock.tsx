import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Axis3d,
  Box,
  ChevronDown,
  ChevronUp,
  Globe,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Snowflake,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { WORLD_THEMES } from '../types/themes';
import {
  CameraViewId,
  InteractionMode,
  PlanetOrientationPreset,
  WorldState,
} from '../types/world';

interface WorldNavigationDockProps {
  worldState: WorldState;
  onSetInteractionMode: (mode: InteractionMode) => void;
  onSetAutoRotate: (enabled: boolean) => void;
  onZoomBy: (factor: number) => void;
  onSetZoomPercent: (percent: number) => void;
  onRotateWorld: (
    deltaYaw: number,
    deltaPitch: number,
    deltaRoll: number,
    smoothStep: boolean,
  ) => void;
  onOrbitCamera: (deltaAzimuth: number, deltaPolar: number) => void;
  onSnapOrientation: (preset: PlanetOrientationPreset) => void;
  onSelectCameraView: (view: CameraViewId) => void;
  onResetView: () => void;
  onOpenThemes: () => void;
  onOpenCoordinates: () => void;
  coordinatesOpen?: boolean;
  onOpenMultiplayer: () => void;
  multiplayerOpen?: boolean;
  multiplayerCount?: number;
}

interface HoldButtonProps {
  label: string;
  title: string;
  onTap: () => void;
  onHoldTick: (dt: number) => void;
  children: React.ReactNode;
  className?: string;
}

function HoldActionButton({
  label,
  title,
  onTap,
  onHoldTick,
  children,
  className = '',
}: HoldButtonProps) {
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const isDownRef = useRef<boolean>(false);

  const stopHold = (triggerTap: boolean) => {
    if (!isDownRef.current) return;
    isDownRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (triggerTap && !isHoldingRef.current) {
      onTap();
    }
    isHoldingRef.current = false;
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDownRef.current = true;
    isHoldingRef.current = false;
    startTimeRef.current = performance.now();
    lastTimeRef.current = startTimeRef.current;

    const tick = (now: number) => {
      if (!isDownRef.current) return;
      const elapsed = now - startTimeRef.current;
      const dt = Math.min((now - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = now;
      if (elapsed >= 160) {
        isHoldingRef.current = true;
        onHoldTick(dt);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      onPointerDown={handlePointerDown}
      onPointerUp={() => stopHold(true)}
      onPointerLeave={() => stopHold(false)}
      onPointerCancel={() => stopHold(false)}
      onClick={(e) => {
        // Support keyboard activation (Enter / Space) where detail === 0
        if (e.detail === 0) {
          onTap();
        }
      }}
      className={className}
    >
      {children}
    </button>
  );
}

const ORIENTATION_PRESETS: {
  id: PlanetOrientationPreset;
  label: string;
}[] = [
  { id: 'front', label: 'Front' },
  { id: 'back', label: 'Back' },
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
  { id: 'top', label: 'North' },
  { id: 'bottom', label: 'South' },
];

const CAMERA_PRESETS: { id: CameraViewId; label: string }[] = [
  { id: 'orb', label: 'Orb' },
  { id: 'surface', label: 'Surface' },
  { id: 'orbit', label: 'Close' },
  { id: 'village', label: 'Village' },
];

export const WorldNavigationDock: React.FC<WorldNavigationDockProps> = ({
  worldState,
  onSetInteractionMode,
  onSetAutoRotate,
  onZoomBy,
  onSetZoomPercent,
  onRotateWorld,
  onOrbitCamera,
  onSnapOrientation,
  onSelectCameraView,
  onResetView,
  onOpenThemes,
  onOpenCoordinates,
  coordinatesOpen = false,
  onOpenMultiplayer,
  multiplayerOpen = false,
  multiplayerCount = 0,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [anglesOpen, setAnglesOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!anglesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAnglesOpen(false);
      }
    };
    const onPointerDownOutside = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setAnglesOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDownOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDownOutside);
    };
  }, [anglesOpen]);

  const isOrbitMode = worldState.interactionMode === 'orbit';
  const stepAngle = Math.PI / 8; // Smooth 22.5° click step

  const handleDirectionTap = (yaw: number, pitch: number, roll = 0) => {
    if (isOrbitMode && roll === 0) {
      onOrbitCamera(-yaw * 0.75, pitch * 0.75);
    } else {
      onRotateWorld(yaw, pitch, roll, true);
    }
  };

  const handleDirectionHold = (
    dt: number,
    yawRate: number,
    pitchRate: number,
    rollRate = 0,
  ) => {
    if (isOrbitMode && rollRate === 0) {
      onOrbitCamera(-yawRate * dt * 0.9, pitchRate * dt * 0.9);
    } else {
      onRotateWorld(yawRate * dt, pitchRate * dt, rollRate * dt, false);
    }
  };

  const btnIconClass =
    'w-8 h-8 shrink-0 flex items-center justify-center rounded-lg bg-[#f3ede2] border border-[#e2d7c5] text-[#4a3e33] hover:bg-[#e8decb] hover:text-[#241c15] active:scale-95 transition-all cursor-pointer';

  if (isCollapsed) {
    return (
      <div className="absolute bottom-[74px] md:bottom-4 left-1/2 -translate-x-1/2 z-20">
        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="h-9 px-3.5 flex items-center gap-2 rounded-xl bg-[#faf5ec]/95 border border-[#e2d7c5] text-[#382f27] shadow-lg hover:bg-[#f3ede2] transition-colors text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="Show 3D Zoom and Rotation Controls"
        >
          <Box className="w-3.5 h-3.5 text-[#4c6b3c]" />
          <span>3D View Controls</span>
          <ChevronUp className="w-3.5 h-3.5 text-[#7a6b5a]" />
        </button>
      </div>
    );
  }

  const { yaw, pitch, roll } = worldState.rotationDeg;

  return (
    <div
      ref={containerRef}
      aria-label="3D Zoom and Rotation Controls"
      className="absolute bottom-[74px] md:bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100vw-24px)] md:max-w-[calc(100%-32px)] flex flex-col items-center gap-2"
    >
      {/* Expandable 3D Orientation Cube, Angle Readout & Presets Popover */}
      {anglesOpen && (
        <div
          role="dialog"
          aria-label="3D Orientation and Angles"
          className="w-[332px] sm:w-[368px] rounded-2xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-xl p-3.5 flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#e6dccb]">
            <div className="flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5 text-[#4c6b3c]" />
              <span className="text-xs font-semibold text-[#2b221b]">
                3D Orientation & Angles
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-[#695b4c] font-mono-tabular">
              <span>Y {yaw}°</span>
              <span aria-hidden="true">·</span>
              <span>P {pitch}°</span>
              <span aria-hidden="true">·</span>
              <span>R {roll}°</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Live Interactive 3D Orientation Cube */}
            <div
              className="w-16 h-16 shrink-0 flex items-center justify-center rounded-xl bg-[#efe7d8] border border-[#dfd2bc]"
              style={{ perspective: '180px' }}
              aria-hidden="true"
            >
              <div
                className="relative w-8 h-8 transition-transform duration-75"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `rotateX(${-pitch}deg) rotateY(${yaw}deg) rotateZ(${-roll}deg)`,
                }}
              >
                <div
                  className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold bg-[#d4ebc8] border border-[#7ea86e] text-[#23451e]"
                  style={{ transform: 'translateZ(16px)' }}
                >
                  F
                </div>
                <div
                  className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold bg-[#e6dccb] border border-[#baa98f] text-[#4a3e33]"
                  style={{ transform: 'rotateY(180deg) translateZ(16px)' }}
                >
                  B
                </div>
                <div
                  className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold bg-[#e1ecf7] border border-[#96b8db] text-[#264669]"
                  style={{ transform: 'rotateY(90deg) translateZ(16px)' }}
                >
                  R
                </div>
                <div
                  className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold bg-[#fce4d6] border border-[#d8a386] text-[#6e3820]"
                  style={{ transform: 'rotateY(-90deg) translateZ(16px)' }}
                >
                  L
                </div>
                <div
                  className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold bg-[#fffdf8] border border-[#cbbba3] text-[#382f27]"
                  style={{ transform: 'rotateX(90deg) translateZ(16px)' }}
                >
                  N
                </div>
                <div
                  className="absolute inset-0 flex items-center justify-center text-[8px] font-semibold bg-[#d6c8b4] border border-[#a8967c] text-[#382f27]"
                  style={{ transform: 'rotateX(-90deg) translateZ(16px)' }}
                >
                  S
                </div>
              </div>
            </div>

            {/* 6-Face Orientation Snap Grid */}
            <div className="flex-1 grid grid-cols-3 gap-1.5">
              {ORIENTATION_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSnapOrientation(p.id)}
                  className="px-2 py-1.5 text-[11px] font-medium rounded-lg bg-[#f3ede2] border border-[#e2d7c5] text-[#4a3e33] hover:bg-[#e3eedc] hover:border-[#a6cfa0] hover:text-[#23451e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Camera Framing Presets */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e6dccb]">
            <span className="text-[11px] font-medium text-[#695b4c] whitespace-nowrap shrink-0">
              Camera
            </span>
            <div className="flex items-center gap-1">
              {CAMERA_PRESETS.map((c) => {
                const active = worldState.activeView === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectCameraView(c.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#e3eedc] text-[#23451e] border-[#a6cfa0]'
                        : 'bg-[#f3ede2] border-[#e2d7c5] text-[#594d40] hover:bg-[#eae1d3]'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-[10.5px] text-[#7a6b5a] leading-snug">
            Drag: Spin · Right-drag or Orbit mode: Camera · Scroll/Pinch: Zoom ·
            Arrows/QE: Rotate · R: Reset
          </p>
        </div>
      )}

      {/* Main Unified Bottom 3D Navigation Dock */}
      <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 rounded-2xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-xl overflow-x-auto no-scrollbar max-w-full">
        {/* 1. Interaction Mode Switch: Spin Planet vs 3D Camera Orbit */}
        <div
          className="flex items-center p-0.5 rounded-xl bg-[#efe7d8] border border-[#e2d7c5] shrink-0"
          role="group"
          aria-label="3D interaction mode"
        >
          <button
            type="button"
            onClick={() => onSetInteractionMode('spin')}
            aria-pressed={!isOrbitMode}
            title="Spin Planet & Build (Shortcut: 1)"
            className={`h-7 px-2.5 flex items-center gap-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !isOrbitMode
                ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
                : 'text-[#594d40] hover:text-[#2b221b]'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>Spin</span>
          </button>
          <button
            type="button"
            onClick={() => onSetInteractionMode('orbit')}
            aria-pressed={isOrbitMode}
            title="3D Camera Orbit around orb (Shortcut: 2, or Right-drag anytime)"
            className={`h-7 px-2.5 flex items-center gap-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isOrbitMode
                ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
                : 'text-[#594d40] hover:text-[#2b221b]'
            }`}
          >
            <Orbit className="w-3.5 h-3.5 shrink-0" />
            <span>Orbit</span>
          </button>
        </div>

        <div className="w-px h-5 bg-[#dfd3be] shrink-0" aria-hidden="true" />

        {/* 2. Zoom Controls: Zoom Out, Interactive Slider + %, Zoom In */}
        <div
          className="flex items-center gap-1 shrink-0"
          role="group"
          aria-label="Zoom controls"
        >
          <HoldActionButton
            label="Zoom out"
            title="Zoom out (Shortcut: -)"
            onTap={() => onZoomBy(1 / 1.18)}
            onHoldTick={(dt) => onZoomBy(Math.exp(-dt * 1.1))}
            className={btnIconClass}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </HoldActionButton>

          <div className="hidden sm:flex items-center gap-1.5 px-1.5">
            <input
              type="range"
              min={20}
              max={400}
              step={5}
              value={worldState.zoomPercent}
              onChange={(e) => onSetZoomPercent(Number(e.target.value))}
              aria-label="Zoom level"
              className="w-20 accent-[#4c6b3c] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => onSetZoomPercent(100)}
            title="Click to reset zoom to 100%"
            aria-label={`Zoom ${worldState.zoomPercent} percent, click to reset`}
            className="h-8 min-w-[46px] px-1.5 flex items-center justify-center rounded-lg bg-[#f3ede2] border border-[#e2d7c5] text-[11px] font-medium text-[#382f27] font-mono-tabular hover:bg-[#e8decb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {worldState.zoomPercent}%
          </button>

          <HoldActionButton
            label="Zoom in"
            title="Zoom in (Shortcut: +)"
            onTap={() => onZoomBy(1.18)}
            onHoldTick={(dt) => onZoomBy(Math.exp(dt * 1.1))}
            className={btnIconClass}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </HoldActionButton>
        </div>

        <div className="w-px h-5 bg-[#dfd3be] shrink-0" aria-hidden="true" />

        {/* 3. Standard 3D Rotation Controls: Yaw, Pitch, Roll, Auto-Rotate, Cube Angles & Reset */}
        <div
          className="flex items-center gap-1 shrink-0"
          role="group"
          aria-label="3D rotation controls"
        >
          <HoldActionButton
            label="Rotate left"
            title="Rotate 3D world left (Click or hold · Arrow Left)"
            onTap={() => handleDirectionTap(-stepAngle, 0)}
            onHoldTick={(dt) => handleDirectionHold(dt, -1.35, 0)}
            className={btnIconClass}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </HoldActionButton>

          <HoldActionButton
            label="Tilt up"
            title="Tilt 3D world up (Click or hold · Arrow Up)"
            onTap={() => handleDirectionTap(0, -stepAngle)}
            onHoldTick={(dt) => handleDirectionHold(dt, 0, -1.35)}
            className={btnIconClass}
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </HoldActionButton>

          <HoldActionButton
            label="Tilt down"
            title="Tilt 3D world down (Click or hold · Arrow Down)"
            onTap={() => handleDirectionTap(0, stepAngle)}
            onHoldTick={(dt) => handleDirectionHold(dt, 0, 1.35)}
            className={btnIconClass}
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </HoldActionButton>

          <HoldActionButton
            label="Rotate right"
            title="Rotate 3D world right (Click or hold · Arrow Right)"
            onTap={() => handleDirectionTap(stepAngle, 0)}
            onHoldTick={(dt) => handleDirectionHold(dt, 1.35, 0)}
            className={btnIconClass}
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </HoldActionButton>

          <HoldActionButton
            label="Roll counter-clockwise"
            title="Roll 3D world left (Click or hold · Q)"
            onTap={() => handleDirectionTap(0, 0, -stepAngle)}
            onHoldTick={(dt) => handleDirectionHold(dt, 0, 0, -1.35)}
            className={`hidden sm:flex ${btnIconClass}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </HoldActionButton>

          <HoldActionButton
            label="Roll clockwise"
            title="Roll 3D world right (Click or hold · E)"
            onTap={() => handleDirectionTap(0, 0, stepAngle)}
            onHoldTick={(dt) => handleDirectionHold(dt, 0, 0, 1.35)}
            className={`hidden sm:flex ${btnIconClass}`}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </HoldActionButton>

          <button
            type="button"
            onClick={() => onSetAutoRotate(!worldState.autoRotate)}
            aria-pressed={worldState.autoRotate}
            title="Toggle 360° auto-rotate (Shortcut: Space)"
            className={`h-8 px-2.5 flex items-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              worldState.autoRotate
                ? 'bg-[#e3eedc] border-[#a6cfa0] text-[#23451e]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#4a3e33] hover:bg-[#e8decb]'
            }`}
          >
            {worldState.autoRotate ? (
              <Pause className="w-3 h-3 shrink-0" />
            ) : (
              <Play className="w-3 h-3 shrink-0" />
            )}
            <span>Auto</span>
          </button>

          <button
            type="button"
            onClick={() => setAnglesOpen((prev) => !prev)}
            aria-expanded={anglesOpen}
            title="Open 3D Orientation Cube & Angle Presets"
            className={`h-8 px-2 flex items-center gap-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              anglesOpen
                ? 'bg-[#e1ecf7] border-[#a4c2e3] text-[#264669]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#4a3e33] hover:bg-[#e8decb]'
            }`}
          >
            <Box className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Angles</span>
          </button>

          <button
            type="button"
            onClick={onResetView}
            title="Reset 3D view & planet orientation (Shortcut: R)"
            aria-label="Reset 3D view and orientation"
            className="h-8 px-2.5 flex items-center gap-1 rounded-lg bg-[#f3ede2] border border-[#e2d7c5] text-[11px] font-semibold text-[#4a3e33] hover:bg-[#e8decb] hover:text-[#241c15] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnglesOpen(false);
              onOpenThemes();
            }}
            title="Chọn bộ Theme thế giới (4 Mùa, Ngũ Hành, Hệ Mặt Trời, Lễ Tết, 12 Con Giáp)"
            aria-label="Open World Themes"
            className="h-8 px-2.5 flex items-center gap-1.5 rounded-lg bg-[#f3ede2] border border-[#e2d7c5] text-[11px] font-semibold text-[#382f27] hover:bg-[#e8decb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className="w-3 h-3 rounded-full border border-black/15 shrink-0"
              style={{
                background: (() => {
                  const t =
                    WORLD_THEMES.find((w) => w.id === worldState.activeTheme) ??
                    WORLD_THEMES[0];
                  return `linear-gradient(135deg, ${t.swatches[1]} 0%, ${t.swatches[0]} 55%, ${t.swatches[2]} 100%)`;
                })(),
              }}
              aria-hidden="true"
            />
            <span>Theme</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnglesOpen(false);
              onOpenCoordinates();
            }}
            aria-pressed={coordinatesOpen}
            title="Tạo hành tinh mới trong hệ toạ độ X, Y, Z"
            aria-label="Mở trình tạo hành tinh hệ toạ độ X, Y, Z"
            className={`h-8 px-2.5 flex items-center gap-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              coordinatesOpen
                ? 'bg-[#382f27] border-[#261f19] text-[#fcf8f0]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#382f27] hover:bg-[#e8decb]'
            }`}
          >
            <Axis3d
              className={`w-3.5 h-3.5 shrink-0 ${
                coordinatesOpen ? 'text-[#a6cfa0]' : 'text-[#4c6b3c]'
              }`}
            />
            <span className="font-mono-tabular">
              X,Y,Z
              {worldState.spacePlanets.length > 0
                ? ` (${worldState.spacePlanets.length})`
                : ''}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAnglesOpen(false);
              onOpenMultiplayer();
            }}
            aria-pressed={multiplayerOpen}
            title="Chơi xe ủi tuyết đa người chơi (3D Cozy Snow Plow)"
            aria-label="Mở chế độ đa người chơi Cozy Snow Plow"
            className={`h-8 px-2.5 flex items-center gap-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              multiplayerOpen
                ? 'bg-[#264669] border-[#1d3550] text-[#f2f7fc]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#382f27] hover:bg-[#e8decb]'
            }`}
          >
            <Snowflake
              className={`w-3.5 h-3.5 shrink-0 ${
                multiplayerOpen ? 'text-[#a8d8ff]' : 'text-[#2863a8]'
              }`}
            />
            <span className="font-mono-tabular">
              Plow{multiplayerCount > 0 ? ` (${multiplayerCount})` : ''}
            </span>
          </button>
        </div>

        <div className="w-px h-5 bg-[#dfd3be] shrink-0" aria-hidden="true" />

        {/* 4. Collapse Dock */}
        <button
          type="button"
          onClick={() => {
            setAnglesOpen(false);
            setIsCollapsed(true);
          }}
          aria-label="Hide 3D controls"
          title="Collapse 3D controls"
          className="w-7 h-8 shrink-0 flex items-center justify-center rounded-lg text-[#695b4c] hover:bg-[#eae1d3] hover:text-[#2b221b] transition-colors cursor-pointer"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
