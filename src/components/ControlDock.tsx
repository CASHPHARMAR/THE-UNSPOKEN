import React, { useState } from "react";
import {
  BookOpen,
  CloudSun,
  Compass,
  Film,
  Flame,
  ListMusic,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { MoodEffect, MoodJourney, PoemItem } from "../data/poems";
import type { SoundscapeLevels } from "../audio/SoundscapeEngine";
import type { QualityTier } from "../three/UnspokenSceneManager";

interface ControlDockProps {
  poems: PoemItem[];
  progress: number;
  activeSection: "prologue" | "hero" | "poems" | "about";
  selectedPoem: PoemItem | null;
  autoOrbit: boolean;
  collapsed: boolean;
  theme: "dark" | "light";
  qualityTier: QualityTier;
  moodEffect: MoodEffect;
  candleWarmth: number;
  autoWeatherSync: boolean;
  activeJourney: { journey: MoodJourney; stepIndex: number } | null;
  soundMuted: boolean;
  soundLevels: SoundscapeLevels;
  onToggleCollapse: () => void;
  onProgressScrub: (value: number) => void;
  onSelectChapter: (progress: number) => void;
  onSelectPoem: (poem: PoemItem) => void;
  onDrawOraclePoem: () => void;
  onToggleAutoOrbit: () => void;
  onResetCamera: () => void;
  onToggleTheme: () => void;
  onToggleAutoWeatherSync: () => void;
  onChangeQuality: (tier: QualityTier) => void;
  onChangeMood: (mood: MoodEffect) => void;
  onChangeCandleWarmth: (warmth: number) => void;
  onTurnHeroPage: () => void;
  onOpenAnthology: () => void;
  onOpenArchive: () => void;
  onNextJourneyStop: () => void;
  onExitJourney: () => void;
  onToggleMute: () => void;
  onChangeSoundLevels: (levels: SoundscapeLevels) => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  poems,
  progress,
  activeSection,
  selectedPoem,
  autoOrbit,
  collapsed,
  theme,
  qualityTier,
  moodEffect,
  candleWarmth,
  autoWeatherSync,
  activeJourney,
  soundMuted,
  soundLevels,
  onToggleCollapse,
  onProgressScrub,
  onSelectChapter,
  onSelectPoem,
  onDrawOraclePoem,
  onToggleAutoOrbit,
  onResetCamera,
  onToggleTheme,
  onToggleAutoWeatherSync,
  onChangeQuality,
  onChangeMood,
  onChangeCandleWarmth,
  onTurnHeroPage,
  onOpenAnthology,
  onOpenArchive,
  onNextJourneyStop,
  onExitJourney,
  onToggleMute,
  onChangeSoundLevels,
}) => {
  const [openPopover, setOpenPopover] = useState<"audio" | "display" | null>(
    null
  );

  const chapters: {
    id: "prologue" | "hero" | "poems" | "about";
    label: string;
    progress: number;
  }[] = [
    { id: "prologue", label: "Prologue", progress: 0 },
    { id: "hero", label: "Open Book", progress: 0.34 },
    { id: "poems", label: "Sanctuary", progress: 0.6 },
    { id: "about", label: "Study", progress: 0.94 },
  ];

  return (
    <div
      className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none"
      style={{ width: "min(960px, 95vw)" }}
    >
      {/* Active Guided Mood Journey Banner */}
      {!collapsed && activeJourney && (
        <div className="pointer-events-auto mb-2 px-4 py-2 border shadow-xl bg-[#0F0A0C]/95 border-[#DFA69E]/35 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/35 light:text-[#1C1618] flex flex-wrap items-center justify-between gap-3 w-[min(560px,92vw)] text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-3.5 h-3.5 text-[#DFA69E] light:text-[#9A5B58] shrink-0" />
            <span className="font-heading text-base truncate">
              {activeJourney.journey.title}
            </span>
            <span className="font-mono text-[11px] text-[#DFA69E] light:text-[#9A5B58]">
              ({activeJourney.stepIndex + 1}/{activeJourney.journey.poemIds.length})
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNextJourneyStop}
              className="px-2.5 py-1 uppercase tracking-wider font-semibold bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
            >
              Next Stop &rarr;
            </button>
            <button
              type="button"
              onClick={onExitJourney}
              className="p-1 border border-[#DFA69E]/25 light:border-[#8A5C5A]/25 cursor-pointer"
              aria-label="Exit mood journey"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Popover Drawer Above Dock */}
      {!collapsed && openPopover === "audio" && (
        <div className="pointer-events-auto mb-2 w-[min(360px,92vw)] border p-4 shadow-2xl bg-[#0F0A0C]/96 border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/28 light:text-[#1C1618]">
          <div className="flex items-center justify-between mb-3">
            <span className="font-sans text-xs tracking-[0.18em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
              Ambient Soundscape
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] cursor-pointer"
            >
              {soundMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" /> Muted
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" /> Sound On
                </>
              )}
            </button>
          </div>
          <div className="space-y-2.5 text-xs font-sans">
            {(
              [
                ["rain", "Rain on Glass"],
                ["hearth", "Midnight Hearth"],
                ["piano", "Felt Piano"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3">
                <span className="w-28 text-[#CBB3AC] light:text-[#5D4F52]">
                  {label}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(soundLevels[key] * 100)}
                  onChange={(e) =>
                    onChangeSoundLevels({
                      ...soundLevels,
                      [key]: Number(e.target.value) / 100,
                    })
                  }
                  className="unspoken-slider flex-1"
                />
                <span className="w-8 text-right font-mono tabular-nums text-[#DFA69E] light:text-[#9A5B58]">
                  {Math.round(soundLevels[key] * 100)}%
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {!collapsed && openPopover === "display" && (
        <div className="pointer-events-auto mb-2 w-[min(420px,92vw)] border p-4 shadow-2xl bg-[#0F0A0C]/96 border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/28 light:text-[#1C1618] space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs tracking-[0.18em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
              Atmosphere &amp; Display
            </span>
            <button
              type="button"
              onClick={onOpenArchive}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans uppercase tracking-wider border border-[#DFA69E]/25 hover:border-[#DFA69E] light:border-[#8A5C5A]/25 cursor-pointer"
            >
              <Film className="w-3 h-3" />
              2D Filmstrip
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#CBB3AC] light:text-[#5D4F52]">Sanctuary Light</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAutoWeatherSync}
                className={`inline-flex items-center gap-1 px-2.5 py-1 border cursor-pointer uppercase tracking-wider ${
                  autoWeatherSync
                    ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                    : "border-[#DFA69E]/20 text-[#CBB3AC] light:border-[#8A5C5A]/20 light:text-[#5D4F52]"
                }`}
                title="Sync Sanctuary particles and lighting to your local time & sky"
              >
                <CloudSun className="w-3.5 h-3.5" />
                {autoWeatherSync ? "Live Sky On" : "Sync Sky"}
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1.5 px-3 py-1 border border-[#DFA69E]/30 light:border-[#8A5C5A]/30 cursor-pointer uppercase tracking-wider"
              >
                {theme === "dark" ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-[#DFA69E]" /> Midnight
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-[#9A5B58]" /> Ivory
                  </>
                )}
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#CBB3AC] light:text-[#5D4F52]">
              <Flame className="w-3.5 h-3.5 text-[#DFA69E] light:text-[#9A5B58]" />
              Candlelight
            </span>
            <input
              type="range"
              min={20}
              max={100}
              value={Math.round(candleWarmth * 100)}
              onChange={(e) => onChangeCandleWarmth(Number(e.target.value) / 100)}
              className="unspoken-slider flex-1 max-w-[170px]"
            />
            <span className="w-9 text-right font-mono tabular-nums text-[#DFA69E] light:text-[#9A5B58]">
              {Math.round(candleWarmth * 100)}%
            </span>
          </label>

          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#CBB3AC] light:text-[#5D4F52]">3D Particles</span>
            <div className="flex gap-1">
              {(["motes", "rain", "embers", "dawn"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeMood(m)}
                  className={`px-2 py-1 uppercase border cursor-pointer ${
                    moodEffect === m
                      ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                      : "border-[#DFA69E]/20 text-[#CBB3AC] light:border-[#8A5C5A]/20 light:text-[#5D4F52]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#CBB3AC] light:text-[#5D4F52]">Graphics Quality</span>
            <div className="flex gap-1">
              {(["cinematic", "balanced"] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeQuality(q)}
                  className={`px-2.5 py-1 uppercase border cursor-pointer ${
                    qualityTier === q
                      ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                      : "border-[#DFA69E]/20 text-[#CBB3AC] light:border-[#8A5C5A]/20 light:text-[#5D4F52]"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Collapse / Expand Toggle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 px-3.5 py-1 text-[11px] font-sans tracking-[0.16em] uppercase border transition-colors duration-200 cursor-pointer whitespace-nowrap bg-[#0F0A0C]/94 border-[#DFA69E]/26 text-[#F3E1D3] hover:border-[#DFA69E] light:bg-[#FBF7F2]/94 light:border-[#8A5C5A]/26 light:text-[#1C1618] light:hover:border-[#9A5B58]"
        aria-label={collapsed ? "Show controls (H)" : "Hide controls (H)"}
      >
        {collapsed ? "Show Controls (H)" : "Hide Controls (H)"}
      </button>

      {/* Main Dock Container */}
      <div
        className={`w-full border transition-all duration-300 bg-[#0F0A0C]/94 border-[#DFA69E]/26 text-[#F3E1D3] light:bg-[#FBF7F2]/95 light:border-[#8A5C5A]/26 light:text-[#1C1618] ${
          collapsed
            ? "opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden border-transparent p-0"
            : "opacity-100 translate-y-0 pointer-events-auto px-4 py-2.5 sm:px-5 sm:py-3"
        }`}
      >
        {/* Row 1: Chapter Tabs + Scrubber + Camera & Utility Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1">
            {chapters.map((ch) => {
              const active = activeSection === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChapter(ch.progress)}
                  className={`px-2.5 py-1 text-xs font-sans tracking-wider uppercase transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#DFA69E] text-[#0E090B] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                      : "text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58]"
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 flex-1 min-w-[140px] max-w-xs">
            <label
              htmlFor="journey-scrubber"
              className="font-sans text-[11px] tracking-wider uppercase whitespace-nowrap text-[#CBB3AC] light:text-[#5D4F52]"
            >
              Journey
            </label>
            <input
              id="journey-scrubber"
              type="range"
              min={0}
              max={100}
              value={Math.round(progress * 100)}
              onChange={(e) => onProgressScrub(Number(e.target.value) / 100)}
              className="unspoken-slider w-full"
              aria-label="3D journey progress"
            />
            <span className="font-mono text-xs tabular-nums w-9 text-right text-[#DFA69E] light:text-[#9A5B58]">
              {Math.round(progress * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onDrawOraclePoem}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans tracking-wider uppercase border border-[#DFA69E]/28 text-[#DFA69E] hover:bg-[#DFA69E] hover:text-[#0E090B] light:border-[#8A5C5A]/28 light:text-[#9A5B58] cursor-pointer whitespace-nowrap"
              title="Draw Tonight's Poem"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Draw</span>
            </button>
            <button
              type="button"
              onClick={onTurnHeroPage}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans tracking-wider uppercase border border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E] hover:text-[#DFA69E] light:border-[#8A5C5A]/22 light:text-[#5D4F52] cursor-pointer whitespace-nowrap"
              title="Turn open 3D book page"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Turn Page</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenPopover((p) => (p === "audio" ? null : "audio"))
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans tracking-wider uppercase border cursor-pointer whitespace-nowrap ${
                openPopover === "audio"
                  ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                  : "border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/22 light:text-[#5D4F52]"
              }`}
              title="Ambient Soundscape Mixer"
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Sound</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setOpenPopover((p) => (p === "display" ? null : "display"))
              }
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-sans tracking-wider uppercase border cursor-pointer whitespace-nowrap ${
                openPopover === "display"
                  ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                  : "border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/22 light:text-[#5D4F52]"
              }`}
              title="Atmosphere & Display"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Atmosphere</span>
            </button>
            <button
              type="button"
              onClick={onToggleAutoOrbit}
              className={`px-2 py-1 text-[11px] font-sans tracking-wider uppercase border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                autoOrbit
                  ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                  : "border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/22 light:text-[#5D4F52]"
              }`}
            >
              {autoOrbit ? "Orbit On" : "Orbit"}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="px-2 py-1 text-[11px] font-sans tracking-wider uppercase border transition-colors duration-150 cursor-pointer whitespace-nowrap border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/22 light:text-[#5D4F52]"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Row 2: Anthology Index Trigger + Title-Only Folio Selector */}
        <div className="mt-2 pt-2 border-t border-[#DFA69E]/15 light:border-[#8A5C5A]/15 flex items-center justify-between gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={onOpenAnthology}
            className="font-sans text-[11px] tracking-[0.18em] uppercase whitespace-nowrap shrink-0 text-[#DFA69E] light:text-[#9A5B58] hover:underline cursor-pointer"
          >
            All Titles ({poems.length}) &rarr;
          </button>
          <div className="flex items-center gap-1.5">
            {poems.map((poem) => {
              const isSelected = selectedPoem?.id === poem.id;
              return (
                <button
                  key={poem.id}
                  type="button"
                  onClick={() => onSelectPoem(poem)}
                  className={`px-2.5 py-1 text-xs font-heading tracking-wide transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 border ${
                    isSelected
                      ? "border-[#DFA69E] bg-[#DFA69E] text-[#0E090B] font-semibold light:border-[#9A5B58] light:bg-[#9A5B58] light:text-[#FBF7F2]"
                      : "border-[#DFA69E]/20 text-[#F3E1D3] hover:border-[#DFA69E] light:border-[#8A5C5A]/20 light:text-[#1C1618] light:hover:border-[#9A5B58]"
                  }`}
                  title={`Open ${poem.title}`}
                >
                  {poem.number}. {poem.title}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
