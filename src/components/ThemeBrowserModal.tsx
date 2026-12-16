import React, { useEffect, useState } from 'react';
import { Check, Palette, Sparkles, X } from 'lucide-react';
import {
  THEME_CATEGORIES,
  WORLD_THEMES,
  WorldThemeCategory,
  WorldThemeId,
} from '../types/themes';

interface ThemeBrowserModalProps {
  isOpen: boolean;
  activeThemeId: WorldThemeId;
  onClose: () => void;
  onSelectTheme: (themeId: WorldThemeId, syncPlanetName: boolean) => void;
}

export const ThemeBrowserModal: React.FC<ThemeBrowserModalProps> = ({
  isOpen,
  activeThemeId,
  onClose,
  onSelectTheme,
}) => {
  const activeTheme =
    WORLD_THEMES.find((t) => t.id === activeThemeId) ?? WORLD_THEMES[0];

  const [selectedCategory, setSelectedCategory] =
    useState<WorldThemeCategory>(activeTheme.category);
  const [syncPlanetName, setSyncPlanetName] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedCategory(activeTheme.category);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeTheme.category, onClose]);

  if (!isOpen) return null;

  const filteredThemes = WORLD_THEMES.filter(
    (t) => t.category === selectedCategory,
  );

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center md:p-4">
      <div
        className="absolute inset-0 bg-black/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bộ Theme Thế Giới"
        className="relative z-10 w-full md:max-w-2xl max-h-[84vh] bg-[#faf5ec] text-[#382f27] rounded-t-3xl md:rounded-2xl border border-[#e2d7c5] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Mobile drag bar */}
        <div className="md:hidden w-10 h-1.5 bg-[#d6c8b4] rounded-full mx-auto mt-3 mb-1 shrink-0" />

        {/* Header */}
        <div className="px-4 py-3 flex items-center justify-between gap-4 border-b border-[#e6dccb] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Palette className="w-4 h-4 text-[#4c6b3c] shrink-0" />
            <h2 className="text-sm font-semibold text-[#2b221b] truncate">
              Bộ Theme Thế Giới
            </h2>
            <span className="hidden sm:inline text-xs text-[#7a6b5a] font-mono-tabular">
              · {WORLD_THEMES.length} chủ đề
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#594d40] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncPlanetName}
                onChange={(e) => setSyncPlanetName(e.target.checked)}
                className="rounded accent-[#4c6b3c] cursor-pointer"
              />
              <span>Đổi tên theo theme</span>
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng chọn theme"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#594d40] hover:bg-[#eae1d3] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 py-2.5 border-b border-[#e6dccb] bg-[#f4ede0] overflow-x-auto no-scrollbar shrink-0">
          <div
            role="tablist"
            aria-label="Nhóm chủ đề thế giới"
            className="flex items-center gap-1.5 min-w-max"
          >
            {THEME_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              const count = WORLD_THEMES.filter(
                (t) => t.category === cat.id,
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#382f27] text-[#fcf8f0] shadow-xs'
                      : 'bg-[#faf5ec] text-[#594d40] border border-[#e2d7c5] hover:bg-[#eae1d3] hover:text-[#2b221b]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[10px] font-mono-tabular ${
                      active ? 'text-[#d8cbb6]' : 'text-[#8c7d6b]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme Grid */}
        <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {filteredThemes.map((theme) => {
            const isSelected = theme.id === activeThemeId;
            const hasRing = theme.ringStyle !== 'none';
            const hasParticles = theme.particleType !== 'none';
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id, syncPlanetName)}
                className={`group text-left p-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-[#e3eedc] border-[#8bbd7e] shadow-xs'
                    : 'bg-[#f3ede2] border-[#e2d7c5] hover:bg-[#ebe2d2] hover:border-[#cbbba3]'
                }`}
              >
                {/* Miniature 3-Tone Globe Preview */}
                <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                  <span
                    className="w-9 h-9 rounded-full border border-black/10 shadow-inner block"
                    style={{
                      background: `linear-gradient(135deg, ${theme.swatches[1]} 0%, ${theme.swatches[0]} 52%, ${theme.swatches[2]} 100%)`,
                    }}
                  />
                  {hasRing && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border-2 border-dashed opacity-75 -rotate-12 scale-x-110 scale-y-50 pointer-events-none"
                      style={{ borderColor: theme.ringColor }}
                    />
                  )}
                </div>

                {/* Text Metadata */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#2b221b] truncate">
                      {theme.name}
                    </span>
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 text-[#2e5926] shrink-0" />
                    ) : (
                      hasParticles && (
                        <Sparkles className="w-3 h-3 text-[#8c7d6b] opacity-60 shrink-0" />
                      )
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#695b4c] line-clamp-2 leading-snug">
                    {theme.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Info */}
        <div className="px-4 py-2.5 border-t border-[#e6dccb] bg-[#f4ede0] flex items-center justify-between gap-3 text-[11px] text-[#695b4c] shrink-0">
          <span className="truncate">
            Đang chọn:{' '}
            <strong className="font-semibold text-[#2b221b]">
              {activeTheme.name}
            </strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-[#382f27] text-[#fcf8f0] font-medium hover:bg-[#4d4136] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
};
