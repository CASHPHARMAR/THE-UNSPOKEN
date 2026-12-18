import React from "react";
import { POEMS, type PoemItem } from "../data/poems";

interface ControlDockProps {
  progress: number;
  activeSection: "prologue" | "hero" | "poems" | "about";
  selectedPoem: PoemItem | null;
  autoOrbit: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onProgressScrub: (value: number) => void;
  onSelectChapter: (progress: number) => void;
  onSelectPoem: (poem: PoemItem) => void;
  onToggleAutoOrbit: () => void;
  onResetCamera: () => void;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  progress,
  activeSection,
  selectedPoem,
  autoOrbit,
  collapsed,
  onToggleCollapse,
  onProgressScrub,
  onSelectChapter,
  onSelectPoem,
  onToggleAutoOrbit,
  onResetCamera,
}) => {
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
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center pointer-events-none"
      style={{ width: "min(900px, 94vw)" }}
    >
      {/* Collapse / Expand Toggle Attached to Top of Dock */}
      <button
        type="button"
        onClick={onToggleCollapse}
        className="pointer-events-auto mb-1.5 px-3.5 py-1 text-[11px] font-sans tracking-[0.16em] uppercase border transition-colors duration-200 cursor-pointer whitespace-nowrap bg-[#0F0A0C]/94 border-[#DFA69E]/26 text-[#F3E1D3] hover:border-[#DFA69E]"
        aria-label={collapsed ? "Show controls (H)" : "Hide controls (H)"}
      >
        {collapsed ? "Show Controls (H)" : "Hide Controls (H)"}
      </button>

      {/* Main Dock Container */}
      <div
        className={`w-full border transition-all duration-300 bg-[#0F0A0C]/94 border-[#DFA69E]/26 text-[#F3E1D3] ${
          collapsed
            ? "opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden border-transparent p-0"
            : "opacity-100 translate-y-0 pointer-events-auto px-4 py-3 sm:px-5 sm:py-3.5"
        }`}
      >
        {/* Row 1: Chapter Tabs + Scrubber + Camera Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Chapter Selectors */}
          <div className="flex items-center gap-1">
            {chapters.map((ch) => {
              const active = activeSection === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChapter(ch.progress)}
                  className={`px-2.5 py-1.5 text-xs font-sans tracking-wider uppercase transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#DFA69E] text-[#0E090B] font-semibold"
                      : "text-[#CBB3AC] hover:text-[#DFA69E]"
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>

          {/* 3D Journey Scrubber */}
          <div className="flex items-center gap-3 flex-1 min-w-[160px] max-w-xs">
            <label
              htmlFor="journey-scrubber"
              className="font-sans text-[11px] tracking-wider uppercase whitespace-nowrap text-[#CBB3AC]"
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
            <span className="font-sans text-xs tabular-nums w-9 text-right text-[#DFA69E]">
              {Math.round(progress * 100)}%
            </span>
          </div>

          {/* Orbit & Reset View */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleAutoOrbit}
              className={`px-2.5 py-1.5 text-xs font-sans tracking-wider uppercase border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                autoOrbit
                  ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E]"
                  : "border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E]"
              }`}
            >
              {autoOrbit ? "Orbit On" : "Auto Orbit"}
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              className="px-2.5 py-1.5 text-xs font-sans tracking-wider uppercase border transition-colors duration-150 cursor-pointer whitespace-nowrap border-[#DFA69E]/22 text-[#CBB3AC] hover:border-[#DFA69E]"
            >
              Reset View
            </button>
          </div>
        </div>

        {/* Row 2: Quick Poem Folio Selector */}
        <div className="mt-2.5 pt-2.5 border-t border-[#DFA69E]/15 flex items-center justify-between gap-2 overflow-x-auto">
          <span className="font-sans text-[11px] tracking-[0.18em] uppercase whitespace-nowrap shrink-0 text-[#CBB3AC]">
            3D Folios
          </span>
          <div className="flex items-center gap-1.5">
            {POEMS.map((poem) => {
              const isSelected = selectedPoem?.id === poem.id;
              return (
                <button
                  key={poem.id}
                  type="button"
                  onClick={() => onSelectPoem(poem)}
                  className={`px-2.5 py-1 text-xs font-heading tracking-wide transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 border ${
                    isSelected
                      ? "border-[#DFA69E] bg-[#DFA69E] text-[#0E090B] font-semibold"
                      : "border-[#DFA69E]/20 text-[#F3E1D3] hover:border-[#DFA69E]"
                  }`}
                  title={poem.title}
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
