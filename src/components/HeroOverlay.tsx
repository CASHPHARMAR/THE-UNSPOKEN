import React from "react";
import type { PoemItem } from "../data/poems";
import { LOGO_ALT, LOGO_FULL_SIZE, PATHS } from "../config/site";

interface HeroOverlayProps {
  progress: number;
  selectedPoem: PoemItem | null;
  hoveredPoem: { poem: PoemItem; x: number; y: number } | null;
  reducedMotion: boolean;
  onExplorePoems: () => void;
  onGoToAbout: () => void;
  onOpenLegal: (kind: "privacy" | "guidelines") => void;
}

export const HeroOverlay: React.FC<HeroOverlayProps> = ({
  progress,
  selectedPoem,
  hoveredPoem,
  reducedMotion,
  onExplorePoems,
  onGoToAbout,
  onOpenLegal,
}) => {
  // Prologue Title Lockup: visible at start [0 .. 0.14]
  const prologueOpacity = reducedMotion
    ? 0
    : Math.max(0, Math.min(1, 1 - progress / 0.13));

  // Hero Editorial Copy: visible when 3D book opens [0.16 .. 0.46]
  let heroOpacity = 0;
  if (reducedMotion && progress < 0.46) {
    heroOpacity = 1;
  } else if (progress >= 0.16 && progress <= 0.46) {
    const fadeIn = Math.min(1, (progress - 0.16) / 0.08);
    const fadeOut = Math.min(1, (0.46 - progress) / 0.08);
    heroOpacity = Math.min(fadeIn, fadeOut);
  }

  // Poems Gallery Header Hint: visible [0.46 .. 0.78] when no poem is open
  let galleryOpacity = 0;
  if (!selectedPoem && progress > 0.44 && progress < 0.8) {
    const fadeIn = Math.min(1, (progress - 0.44) / 0.07);
    const fadeOut = Math.min(1, (0.8 - progress) / 0.07);
    galleryOpacity = Math.min(fadeIn, fadeOut);
  }

  // Author's Study & Colophon Overlay: visible [0.80 .. 1.0] when no poem is open
  let aboutOpacity = 0;
  if (!selectedPoem && progress >= 0.8) {
    aboutOpacity = Math.min(1, (progress - 0.8) / 0.09);
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none">
      {/* Act 0: Original Brand Crest */}
      {prologueOpacity > 0.02 && (
        <div
          className="absolute inset-x-0 top-20 flex flex-col items-center text-center px-6 transition-opacity duration-200"
          style={{ opacity: prologueOpacity }}
        >
          <img
            src={PATHS.logoFull}
            alt={LOGO_ALT}
            width={LOGO_FULL_SIZE.width}
            height={LOGO_FULL_SIZE.height}
            className="w-[74vw] sm:w-[46vw] max-w-[460px] h-auto object-contain mx-auto logo-enter drop-shadow-2xl"
          />
          <p className="font-sans text-[11px] tracking-[0.26em] uppercase mt-2 text-[#DFA69E]">
            Scroll or drag to open the volume
          </p>
        </div>
      )}

      {/* Act 1: Hero Typography on Left (3D Open Book Framed on Right) */}
      {heroOpacity > 0.02 && !selectedPoem && (
        <div
          className="absolute inset-y-0 left-0 flex items-center px-6 sm:px-12 md:px-16 lg:px-20 max-w-xl"
          style={{
            opacity: heroOpacity,
            transform: `translateY(${(1 - heroOpacity) * 16}px)`,
          }}
        >
          <div
            className={`p-6 sm:p-8 border shadow-2xl bg-[#0F0A0C]/92 border-[#DFA69E]/28 text-[#F3E1D3] ${
              heroOpacity > 0.2 ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <span className="font-sans text-xs font-medium tracking-[0.24em] uppercase mb-3 block text-[#DFA69E]">
              A Personal Poetry Collection
            </span>
            <h1
              className="font-heading text-3xl sm:text-5xl font-normal tracking-tight leading-[1.12] mb-5 text-[#F3E1D3]"
              style={{ textWrap: "balance" }}
            >
              Some feelings only make sense in words.
            </h1>
            <p className="font-sans text-sm sm:text-base leading-relaxed mb-7 text-[#CBB3AC]">
              A collection of words left unsaid — about love, loneliness,
              heartbreak, hope, and the things we struggle to explain.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={onExplorePoems}
                className="inline-flex items-center justify-center bg-[#DFA69E] hover:bg-[#e8b9b1] text-[#0E090B] font-sans font-semibold text-xs sm:text-sm px-6 py-3 tracking-wider uppercase transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore the Poems
              </button>
              <button
                type="button"
                onClick={onGoToAbout}
                className="font-sans text-xs sm:text-sm tracking-wider uppercase underline underline-offset-8 decoration-[#DFA69E]/70 text-[#F3E1D3] hover:text-[#DFA69E] transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                About the Author
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Act 2: Poetry Sanctuary Top Cue */}
      {galleryOpacity > 0.02 && (
        <div
          className="absolute top-22 left-6 sm:left-12 max-w-md transition-opacity duration-200"
          style={{ opacity: galleryOpacity }}
        >
          <span className="font-sans text-xs tracking-[0.22em] uppercase block mb-1 text-[#DFA69E]">
            Anthologies &amp; Verses
          </span>
          <h2 className="font-heading text-3xl sm:text-4xl font-normal text-[#F3E1D3]">
            The Poetry Sanctuary
          </h2>
          <p className="font-sans text-xs sm:text-sm mt-1.5 text-[#CBB3AC]">
            Select any illuminated folio in 3D space to read its verses, or drag to orbit freely.
          </p>
        </div>
      )}

      {/* Floating Hover Tooltip over 3D Poem Folio */}
      {hoveredPoem && !selectedPoem && (
        <div
          className="fixed px-3.5 py-2 border shadow-lg transition-opacity duration-150 pointer-events-none bg-[#0F0A0C]/94 border-[#DFA69E]/30 text-[#F3E1D3]"
          style={{
            left: `${Math.min(window.innerWidth - 220, Math.max(16, hoveredPoem.x - 90))}px`,
            top: `${Math.max(76, hoveredPoem.y - 78)}px`,
          }}
        >
          <div className="font-sans text-[11px] tracking-wider uppercase text-[#DFA69E]">
            {hoveredPoem.poem.number} &middot; {hoveredPoem.poem.theme}
          </div>
          <div className="font-heading text-lg leading-tight text-[#F3E1D3]">
            {hoveredPoem.poem.title}
          </div>
        </div>
      )}

      {/* Act 3: Author's Writing Desk Colophon & Footer */}
      {aboutOpacity > 0.02 && (
        <div
          className="absolute top-22 left-6 sm:left-12 max-w-md"
          style={{
            opacity: aboutOpacity,
            transform: `translateY(${(1 - aboutOpacity) * 12}px)`,
          }}
        >
          <div
            className={`p-6 border shadow-2xl bg-[#0F0A0C]/92 border-[#DFA69E]/28 text-[#F3E1D3] ${
              aboutOpacity > 0.25 ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <span className="font-sans text-xs tracking-[0.22em] uppercase block mb-2 text-[#DFA69E]">
              Colophon
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-normal mb-3 text-[#F3E1D3]">
              Calvin Selassie
            </h2>
            <p className="font-sans text-sm leading-relaxed mb-5 text-[#CBB3AC]">
              Words penned in solitude, gathered for those who listen with their
              hearts. Every volume and folio in this 3D study holds an unspoken chapter.
            </p>
            <div className="pt-4 border-t border-[#DFA69E]/20 flex flex-wrap items-center gap-5 text-xs font-sans tracking-wider uppercase">
              <button
                type="button"
                onClick={() => onOpenLegal("privacy")}
                className="text-[#CBB3AC] hover:text-[#DFA69E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal("guidelines")}
                className="text-[#CBB3AC] hover:text-[#DFA69E] transition-colors cursor-pointer whitespace-nowrap"
              >
                Community Guidelines
              </button>
              <span className="text-[11px] text-[#CBB3AC]">
                &copy; {new Date().getFullYear()} The Unspoken
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
