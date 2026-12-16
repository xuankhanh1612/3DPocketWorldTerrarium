import React, { useEffect, useMemo, useState } from 'react';
import {
  Axis3d,
  Crosshair,
  Dices,
  Eye,
  EyeOff,
  Focus,
  Home,
  Maximize2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  THEME_CATEGORIES,
  WORLD_THEMES,
  WorldThemeId,
} from '../types/themes';
import {
  PlanetRingOverride,
  SpacePlanetConfig,
  SpacePlanetState,
} from '../types/world';

interface SpaceCoordinatePanelProps {
  isOpen: boolean;
  spacePlanets: SpacePlanetState[];
  focusedPlanetId: string | null;
  showCoordinateAxes: boolean;
  coordinatePlacementMode: boolean;
  placementHeightY: number;
  hoverCoord: { x: number; y: number; z: number } | null;
  draft: SpacePlanetConfig;
  onDraftChange: (next: SpacePlanetConfig) => void;
  onClose: () => void;
  onToggleAxes: (visible: boolean) => void;
  onTogglePlacementMode: (enabled: boolean, heightY?: number) => void;
  onCreatePlanet: (config: SpacePlanetConfig) => void;
  onUpdatePlanet: (id: string, patch: Partial<SpacePlanetConfig>) => void;
  onRemovePlanet: (id: string) => void;
  onFocusPlanet: (id: string | null) => void;
  onFrameAll: () => void;
  onCreateSampleConstellation: () => void;
}

const RING_OPTIONS: { id: PlanetRingOverride; label: string }[] = [
  { id: 'auto', label: 'Theo Theme' },
  { id: 'none', label: 'Không có' },
  { id: 'saturn', label: 'Vành Sao Thổ' },
  { id: 'ice', label: 'Vành Băng' },
  { id: 'gold', label: 'Vành Vàng' },
  { id: 'zodiac', label: '12 Con Giáp' },
];

export const SpaceCoordinatePanel: React.FC<SpaceCoordinatePanelProps> = ({
  isOpen,
  spacePlanets,
  focusedPlanetId,
  showCoordinateAxes,
  coordinatePlacementMode,
  placementHeightY,
  hoverCoord,
  draft,
  onDraftChange,
  onClose,
  onToggleAxes,
  onTogglePlacementMode,
  onCreatePlanet,
  onUpdatePlanet,
  onRemovePlanet,
  onFocusPlanet,
  onFrameAll,
  onCreateSampleConstellation,
}) => {
  const [activeTab, setActiveTab] = useState<'create' | 'list'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen && coordinatePlacementMode) {
      onTogglePlacementMode(false);
    }
  }, [isOpen, coordinatePlacementMode, onTogglePlacementMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (coordinatePlacementMode) {
          onTogglePlacementMode(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, coordinatePlacementMode, onTogglePlacementMode, onClose]);

  const draftTheme = useMemo(
    () =>
      WORLD_THEMES.find((t) => t.id === draft.themeId) ?? WORLD_THEMES[0],
    [draft.themeId],
  );

  const originDistance = Math.hypot(draft.x, draft.y, draft.z).toFixed(2);

  if (!isOpen) return null;

  const updateDraftField = <K extends keyof SpacePlanetConfig>(
    key: K,
    value: SpacePlanetConfig[K],
  ) => {
    const next = { ...draft, [key]: value };
    onDraftChange(next);
    if (key === 'y' && coordinatePlacementMode) {
      onTogglePlacementMode(true, Number(value));
    }
  };

  const handleRandomizeCoordinates = () => {
    const angle = Math.random() * Math.PI * 2;
    const dist = 2.8 + Math.random() * 6.5;
    const nx = Number((Math.cos(angle) * dist).toFixed(2));
    const nz = Number((Math.sin(angle) * dist).toFixed(2));
    const ny = Number(((Math.random() - 0.35) * 5.0).toFixed(2));
    const randomTheme =
      WORLD_THEMES[Math.floor(Math.random() * WORLD_THEMES.length)];
    onDraftChange({
      ...draft,
      x: nx,
      y: ny,
      z: nz,
      themeId: randomTheme.id,
      name: randomTheme.planetName,
      seed: Math.floor(Math.random() * 900) + 1,
    });
  };

  return (
    <aside
      aria-label="Tạo hành tinh trong hệ toạ độ X, Y, Z"
      className="fixed left-3 right-3 bottom-[74px] md:bottom-auto md:right-auto md:top-4 md:left-4 z-30 md:w-[356px] max-h-[68vh] md:max-h-[calc(100vh-106px)] rounded-2xl bg-[#faf5ec]/95 border border-[#d8cbb6] text-[#382f27] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#e6dccb] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Axis3d className="w-4 h-4 text-[#4c6b3c] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xs font-semibold text-[#2b221b] truncate">
              Hệ Toạ Độ X, Y, Z
            </h2>
            <p className="text-[10.5px] text-[#7a6b5a] font-mono-tabular truncate">
              {spacePlanets.length} hành tinh · Tâm (0, 0, 0)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleAxes(!showCoordinateAxes)}
            title={showCoordinateAxes ? 'Ẩn lưới & trục X,Y,Z' : 'Hiện lưới & trục X,Y,Z'}
            aria-label="Bật tắt lưới toạ độ X,Y,Z"
            aria-pressed={showCoordinateAxes}
            className={`h-7 px-2 flex items-center gap-1 rounded-lg border text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showCoordinateAxes
                ? 'bg-[#e3eedc] border-[#a6cfa0] text-[#23451e]'
                : 'bg-[#f3ede2] border-[#e2d7c5] text-[#594d40] hover:bg-[#eae1d3]'
            }`}
          >
            {showCoordinateAxes ? (
              <Eye className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>Trục</span>
          </button>

          <button
            type="button"
            onClick={onFrameAll}
            title="Thu phóng toàn cảnh hệ toạ độ X,Y,Z"
            aria-label="Xem toàn cảnh hệ toạ độ"
            className="h-7 px-2 flex items-center gap-1 rounded-lg bg-[#f3ede2] border border-[#e2d7c5] text-[11px] font-medium text-[#594d40] hover:bg-[#eae1d3] hover:text-[#2b221b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3 shrink-0" />
            <span>Toàn cảnh</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng hệ toạ độ X,Y,Z"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#594d40] hover:bg-[#eae1d3] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="px-3.5 py-2 border-b border-[#e6dccb] bg-[#f4ede0] flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('create')}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'create'
              ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
              : 'bg-[#faf5ec] text-[#594d40] border border-[#e2d7c5] hover:bg-[#eae1d3]'
          }`}
        >
          Tạo hành tinh
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('list')}
          className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap font-mono-tabular cursor-pointer ${
            activeTab === 'list'
              ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
              : 'bg-[#faf5ec] text-[#594d40] border border-[#e2d7c5] hover:bg-[#eae1d3]'
          }`}
        >
          Danh sách ({spacePlanets.length})
        </button>
      </div>

      {/* Body */}
      <div className="p-3.5 overflow-y-auto flex flex-col gap-3">
        {activeTab === 'create' ? (
          <>
            {/* Interactive 3D Grid Placement Banner */}
            <div className="flex flex-col gap-1.5 p-2.5 rounded-xl bg-[#f3ede2] border border-[#e2d7c5]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onTogglePlacementMode(!coordinatePlacementMode, draft.y)
                  }
                  aria-pressed={coordinatePlacementMode}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    coordinatePlacementMode
                      ? 'bg-[#2e5926] text-[#f4fbf0] border-[#22421c]'
                      : 'bg-[#faf5ec] text-[#382f27] border-[#d6c8b4] hover:bg-[#eae1d3]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {coordinatePlacementMode
                      ? 'Đang bật: Click lưới 3D để đặt'
                      : 'Click trực tiếp trên lưới 3D'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleRandomizeCoordinates}
                  title="Ngẫu nhiên toạ độ X,Y,Z & Theme"
                  aria-label="Ngẫu nhiên toạ độ và theme"
                  className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg bg-[#faf5ec] border border-[#d6c8b4] text-[#594d40] hover:bg-[#eae1d3] hover:text-[#2b221b] cursor-pointer"
                >
                  <Dices className="w-3.5 h-3.5" />
                </button>
              </div>
              {coordinatePlacementMode && (
                <p className="text-[11px] text-[#495c3f] font-mono-tabular">
                  {hoverCoord
                    ? `Vị trí trỏ: X ${hoverCoord.x} · Y ${hoverCoord.y} · Z ${hoverCoord.z}`
                    : `Di chuột hoặc chạm mặt phẳng Y = ${placementHeightY} để đặt`}
                </p>
              )}
            </div>

            <div
              className={`${
                coordinatePlacementMode ? 'hidden md:flex' : 'flex'
              } flex-col gap-3`}
            >
            {/* Name + Seed */}
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <label className="block text-[10.5px] font-semibold text-[#695b4c] mb-1">
                  Tên hành tinh
                </label>
                <input
                  type="text"
                  value={draft.name}
                  maxLength={28}
                  onChange={(e) => updateDraftField('name', e.target.value)}
                  placeholder="Ví dụ: Kepler X-01"
                  className="w-full px-2.5 py-1.5 text-xs bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                />
              </div>
              <div className="w-20 shrink-0">
                <label className="block text-[10.5px] font-semibold text-[#695b4c] mb-1">
                  Bán kính
                </label>
                <input
                  type="number"
                  min={0.25}
                  max={1.4}
                  step={0.05}
                  value={draft.radius}
                  onChange={(e) =>
                    updateDraftField(
                      'radius',
                      Math.min(1.4, Math.max(0.25, Number(e.target.value) || 0.5)),
                    )
                  }
                  className="w-full px-2 py-1.5 text-xs font-mono-tabular bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                />
              </div>
            </div>

            {/* X, Y, Z Sliders & Numeric Inputs */}
            <div className="flex flex-col gap-2 p-2.5 rounded-xl bg-[#f3ede2] border border-[#e2d7c5]">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#382f27]">
                  Toạ độ không gian (X, Y, Z)
                </span>
                <span className="text-[#695b4c] font-mono-tabular">
                  d = {originDistance}
                </span>
              </div>

              {(
                [
                  {
                    axis: 'x' as const,
                    label: 'X',
                    min: -12,
                    max: 12,
                    colorText: 'text-[#b53a3a]',
                    accent: 'accent-[#d9534f]',
                  },
                  {
                    axis: 'y' as const,
                    label: 'Y',
                    min: -8,
                    max: 8,
                    colorText: 'text-[#2b7a44]',
                    accent: 'accent-[#3da35d]',
                  },
                  {
                    axis: 'z' as const,
                    label: 'Z',
                    min: -12,
                    max: 12,
                    colorText: 'text-[#2863a8]',
                    accent: 'accent-[#3b82f6]',
                  },
                ] as const
              ).map((item) => (
                <div key={item.axis} className="flex items-center gap-2">
                  <span
                    className={`w-4 text-xs font-bold font-mono-tabular ${item.colorText}`}
                  >
                    {item.label}
                  </span>
                  <input
                    type="range"
                    min={item.min}
                    max={item.max}
                    step={0.1}
                    value={draft[item.axis]}
                    onChange={(e) =>
                      updateDraftField(item.axis, Number(e.target.value))
                    }
                    aria-label={`Toạ độ ${item.label}`}
                    className={`flex-1 cursor-pointer ${item.accent}`}
                  />
                  <input
                    type="number"
                    min={item.min}
                    max={item.max}
                    step={0.1}
                    value={draft[item.axis]}
                    onChange={(e) =>
                      updateDraftField(
                        item.axis,
                        Math.min(
                          item.max,
                          Math.max(item.min, Number(e.target.value) || 0),
                        ),
                      )
                    }
                    aria-label={`Giá trị ${item.label}`}
                    className="w-16 px-1.5 py-1 text-xs font-mono-tabular text-right bg-[#fffdf9] border border-[#cbbba3] rounded-md text-[#2b221b] focus:outline-none focus:ring-1 focus:ring-[#a6cfa0]"
                  />
                </div>
              ))}
            </div>

            {/* Theme + Ring */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[10.5px] font-semibold text-[#695b4c] mb-1">
                  Theme hành tinh
                </label>
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-5 h-5 rounded-full border border-black/15 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${draftTheme.swatches[1]} 0%, ${draftTheme.swatches[0]} 55%, ${draftTheme.swatches[2]} 100%)`,
                    }}
                    aria-hidden="true"
                  />
                  <select
                    value={draft.themeId}
                    onChange={(e) =>
                      updateDraftField('themeId', e.target.value as WorldThemeId)
                    }
                    className="w-full px-2 py-1.5 text-xs bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                  >
                    {THEME_CATEGORIES.map((cat) => (
                      <optgroup key={cat.id} label={cat.label}>
                        {WORLD_THEMES.filter((t) => t.category === cat.id).map(
                          (t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ),
                        )}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10.5px] font-semibold text-[#695b4c] mb-1">
                  Vành đai 3D
                </label>
                <select
                  value={draft.ringOverride}
                  onChange={(e) =>
                    updateDraftField(
                      'ringOverride',
                      e.target.value as PlanetRingOverride,
                    )
                  }
                  className="w-full px-2 py-1.5 text-xs bg-[#fffdf9] border border-[#cbbba3] rounded-lg text-[#2b221b] focus:outline-none focus:ring-2 focus:ring-[#a6cfa0]"
                >
                  {RING_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Motion Options */}
            <div className="flex items-center justify-between gap-2 text-xs text-[#4a3e33]">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.orbitOrigin}
                  onChange={(e) =>
                    updateDraftField('orbitOrigin', e.target.checked)
                  }
                  className="rounded accent-[#4c6b3c] cursor-pointer"
                />
                <span>Quay quỹ đạo quanh tâm (0,0,0)</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  updateDraftField('seed', Math.floor(Math.random() * 900) + 1)
                }
                className="text-[11px] text-[#594d40] hover:text-[#2b221b] underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Đổi địa hình (#{draft.seed})
              </button>
            </div>

            {/* Primary Create CTA */}
            <div className="flex flex-col gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onCreatePlanet({
                    ...draft,
                    name: draft.name.trim() || draftTheme.planetName,
                  });
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#382f27] hover:bg-[#4d4136] text-[#fcf8f0] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>
                  Tạo tại ({draft.x}, {draft.y}, {draft.z})
                </span>
              </button>

              {spacePlanets.length === 0 && (
                <button
                  type="button"
                  onClick={onCreateSampleConstellation}
                  className="w-full py-2 px-3 rounded-xl bg-[#e3eedc] hover:bg-[#d4e7c9] border border-[#a6cfa0] text-[#23451e] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Tạo nhanh 3 hành tinh mẫu quanh (0, 0, 0)</span>
                </button>
              )}
            </div>
            </div>
          </>
        ) : (
          /* List & Live Coordinate Editor */
          <div className="flex flex-col gap-2">
            {/* Origin (0,0,0) Hero Terrarium Row */}
            <div
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                focusedPlanetId === null
                  ? 'bg-[#e3eedc] border-[#8bbd7e]'
                  : 'bg-[#f3ede2] border-[#e2d7c5]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#2b221b] truncate">
                  Quả cầu trung tâm
                </div>
                <div className="text-[11px] text-[#594d40] font-mono-tabular">
                  Gốc toạ độ · (0, 0, 0)
                </div>
              </div>
              <button
                type="button"
                onClick={() => onFocusPlanet(null)}
                className="px-2.5 py-1.5 rounded-lg bg-[#faf5ec] border border-[#cbbba3] text-[11px] font-medium text-[#2b221b] hover:bg-[#eae1d3] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Home className="w-3 h-3 shrink-0" />
                <span>Về tâm</span>
              </button>
            </div>

            {spacePlanets.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#f3ede2] border border-[#e2d7c5] text-center flex flex-col items-center gap-2">
                <p className="text-xs text-[#594d40]">
                  Chưa có hành tinh nào trong không gian X, Y, Z.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('create')}
                  className="px-3 py-1.5 rounded-lg bg-[#382f27] text-[#fcf8f0] text-xs font-medium cursor-pointer"
                >
                  Tạo hành tinh đầu tiên
                </button>
              </div>
            ) : (
              spacePlanets.map((planet) => {
                const theme =
                  WORLD_THEMES.find((t) => t.id === planet.themeId) ??
                  WORLD_THEMES[0];
                const isFocused = focusedPlanetId === planet.id;
                const isEditing = editingId === planet.id;
                const dist = Math.hypot(planet.x, planet.y, planet.z).toFixed(1);

                return (
                  <div
                    key={planet.id}
                    className={`p-2.5 rounded-xl border transition-colors flex flex-col gap-2 ${
                      isFocused
                        ? 'bg-[#e3eedc] border-[#8bbd7e]'
                        : 'bg-[#f3ede2] border-[#e2d7c5]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${theme.swatches[1]} 0%, ${theme.swatches[0]} 55%, ${theme.swatches[2]} 100%)`,
                          }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#2b221b] truncate">
                            {planet.name}
                          </div>
                          <div className="text-[10.5px] text-[#594d40] font-mono-tabular truncate">
                            ({planet.x}, {planet.y}, {planet.z}) · d {dist} · R{' '}
                            {planet.radius}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onFocusPlanet(planet.id)}
                          title="Bay camera tới hành tinh này"
                          aria-label={`Bay tới ${planet.name}`}
                          className="h-7 px-2 rounded-lg bg-[#faf5ec] border border-[#cbbba3] text-[11px] font-medium text-[#2b221b] hover:bg-[#eae1d3] flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <Focus className="w-3 h-3 shrink-0" />
                          <span>Bay tới</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingId(isEditing ? null : planet.id)
                          }
                          className={`h-7 px-2 rounded-lg border text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                            isEditing
                              ? 'bg-[#382f27] text-[#fcf8f0] border-[#261f19]'
                              : 'bg-[#faf5ec] border-[#cbbba3] text-[#4a3e33] hover:bg-[#eae1d3]'
                          }`}
                        >
                          {isEditing ? 'Thu gọn' : 'Sửa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemovePlanet(planet.id)}
                          title="Xóa hành tinh"
                          aria-label={`Xóa ${planet.name}`}
                          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#9c3232] hover:bg-[#f7dede] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="pt-2 border-t border-[#d8cbb6] flex flex-col gap-1.5">
                        {(
                          [
                            { axis: 'x' as const, label: 'X', min: -12, max: 12 },
                            { axis: 'y' as const, label: 'Y', min: -8, max: 8 },
                            { axis: 'z' as const, label: 'Z', min: -12, max: 12 },
                          ] as const
                        ).map((item) => (
                          <div
                            key={item.axis}
                            className="flex items-center gap-2"
                          >
                            <span className="w-3 text-[11px] font-bold font-mono-tabular text-[#4a3e33]">
                              {item.label}
                            </span>
                            <input
                              type="range"
                              min={item.min}
                              max={item.max}
                              step={0.1}
                              value={planet[item.axis]}
                              onChange={(e) =>
                                onUpdatePlanet(planet.id, {
                                  [item.axis]: Number(e.target.value),
                                })
                              }
                              className="flex-1 accent-[#4c6b3c] cursor-pointer"
                            />
                            <input
                              type="number"
                              min={item.min}
                              max={item.max}
                              step={0.1}
                              value={planet[item.axis]}
                              onChange={(e) =>
                                onUpdatePlanet(planet.id, {
                                  [item.axis]: Number(e.target.value) || 0,
                                })
                              }
                              className="w-14 px-1 py-0.5 text-[11px] font-mono-tabular text-right bg-[#fffdf9] border border-[#cbbba3] rounded"
                            />
                          </div>
                        ))}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <label className="flex items-center gap-1.5 text-[11px] text-[#4a3e33] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={planet.orbitOrigin}
                              onChange={(e) =>
                                onUpdatePlanet(planet.id, {
                                  orbitOrigin: e.target.checked,
                                })
                              }
                              className="rounded accent-[#4c6b3c]"
                            />
                            <span>Quay quỹ đạo</span>
                          </label>
                          <select
                            value={planet.themeId}
                            onChange={(e) =>
                              onUpdatePlanet(planet.id, {
                                themeId: e.target.value as WorldThemeId,
                              })
                            }
                            className="px-1.5 py-1 text-[11px] bg-[#fffdf9] border border-[#cbbba3] rounded max-w-[155px]"
                          >
                            {WORLD_THEMES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
