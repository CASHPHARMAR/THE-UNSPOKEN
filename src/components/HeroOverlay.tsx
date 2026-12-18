import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, FileText, Search, Sparkles } from "lucide-react";
import {
  CHAMBER_WINGS,
  STUDY_ARTIFACTS,
  type PoemItem,
  type StudyArtifact,
} from "../data/poems";
import { PATHS, LOGO_ALT, LOGO_FULL_SIZE } from "../config/site";
import { matchPoemsByMoodPrompt } from "../services/kiloAi";
import { PWAInstallButton } from "./PWAInstallButton";

interface HeroOverlayProps {
  poems: PoemItem[];
  readIds: string[];
  presenceCount: number;
  progress: number;
  activeWing: string;
  selectedPoem: PoemItem | null;
  hoveredPoem: { poem: PoemItem; x: number; y: number } | null;
  hoveredArtifact: { id: StudyArtifact["id"] | "candle"; x: number; y: number } | null;
  reducedMotion: boolean;
  onExplorePoems: () => void;
  onChangeWing: (wing: string) => void;
  onDrawOraclePoem: () => void;
  onSelectPoem: (poem: PoemItem) => void;
  onOpenAnthology: () => void;
  onGoToAbout: () => void;
  onOpenLegal: (kind: "privacy" | "guidelines") => void;
}

export const HeroOverlay: React.FC<HeroOverlayProps> = ({
  poems,
  readIds,
  presenceCount,
  progress,
  activeWing,
  selectedPoem,
  hoveredPoem,
  hoveredArtifact,
  reducedMotion,
  onExplorePoems,
  onChangeWing,
  onDrawOraclePoem,
  onSelectPoem,
  onOpenAnthology,
  onGoToAbout,
  onOpenLegal,
}) => {
  const [titleQuery, setTitleQuery] = useState("");
  const [selectedFeeling, setSelectedFeeling] = useState<string>("All");
  const [titlesCollapsed, setTitlesCollapsed] = useState(false);
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [mirrorPrompt, setMirrorPrompt] = useState("");
  const [mirrorLoading, setMirrorLoading] = useState(false);
  const [mirrorMatches, setMirrorMatches] = useState<
    Array<{ poem: PoemItem; note: string }>
  >([]);

  const handleMoodMirrorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mirrorPrompt.trim() || mirrorLoading) return;
    setMirrorLoading(true);
    try {
      const results = await matchPoemsByMoodPrompt({
        feelingPrompt: mirrorPrompt.trim(),
        poems: poems.map((p) => ({
          id: p.id,
          title: p.title,
          theme: p.theme,
          feelings: p.feelings,
          moodEffect: p.moodEffect,
        })),
      });
      const resolved = results
        .map((r) => {
          const poem = poems.find((p) => p.id === r.poemId);
          return poem ? { poem, note: r.note } : null;
        })
        .filter((x): x is { poem: PoemItem; note: string } => x !== null);
      setMirrorMatches(resolved);
    } finally {
      setMirrorLoading(false);
    }
  };

  const feelingChips = useMemo(() => {
    const set = new Set<string>();
    for (const p of poems) {
      if (p.theme) set.add(p.theme);
      for (const f of p.feelings ?? []) {
        set.add(f);
      }
    }
    return ["All", ...Array.from(set)];
  }, [poems]);

  const filteredPoems = useMemo(() => {
    const q = titleQuery.trim().toLowerCase();
    return poems.filter((p) => {
      if (activeWing !== "All Wings" && p.volume !== activeWing) return false;
      if (
        selectedFeeling !== "All" &&
        p.theme !== selectedFeeling &&
        !(p.feelings ?? []).includes(selectedFeeling)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.theme.toLowerCase().includes(q) ||
        p.volume.toLowerCase().includes(q) ||
        p.number.toLowerCase().includes(q) ||
        (p.feelings ?? []).some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [poems, titleQuery, selectedFeeling, activeWing]);

  const prologueOpacity = reducedMotion
    ? 0
    : Math.max(0, Math.min(1, 1 - progress / 0.13));

  let heroOpacity = 0;
  if (reducedMotion && progress < 0.46) {
    heroOpacity = 1;
  } else if (progress >= 0.16 && progress <= 0.46) {
    const fadeIn = Math.min(1, (progress - 0.16) / 0.08);
    const fadeOut = Math.min(1, (0.46 - progress) / 0.08);
    heroOpacity = Math.min(fadeIn, fadeOut);
  }

  let galleryOpacity = 0;
  if (!selectedPoem && progress > 0.44 && progress < 0.8) {
    const fadeIn = Math.min(1, (progress - 0.44) / 0.07);
    const fadeOut = Math.min(1, (0.8 - progress) / 0.07);
    galleryOpacity = Math.min(fadeIn, fadeOut);
  }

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
            className="w-[74vw] sm:w-[46vw] max-w-[460px] h-auto object-contain mx-auto logo-enter drop-shadow-2xl light:invert-[0.88] light:hue-rotate-180"
          />
          <p className="font-sans text-[11px] tracking-[0.26em] uppercase mt-2 text-[#DFA69E] light:text-[#9A5B58]">
            Scroll or drag to open the volume
          </p>
        </div>
      )}

      {/* Act 1: Hero Typography on Left */}
      {heroOpacity > 0.02 && !selectedPoem && (
        <div
          className="absolute inset-y-0 left-0 flex items-center px-6 sm:px-12 md:px-16 lg:px-20 max-w-xl"
          style={{
            opacity: heroOpacity,
            transform: `translateY(${(1 - heroOpacity) * 16}px)`,
          }}
        >
          <div
            className={`p-6 sm:p-8 border shadow-2xl bg-[#0F0A0C]/92 border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2]/94 light:border-[#8A5C5A]/28 light:text-[#1C1618] ${
              heroOpacity > 0.2 ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <span className="font-sans text-xs font-medium tracking-[0.24em] uppercase mb-3 block text-[#DFA69E] light:text-[#9A5B58]">
              A Personal Poetry Collection
            </span>
            <h1
              className="font-heading text-3xl sm:text-5xl font-normal tracking-tight leading-[1.12] mb-5"
              style={{ textWrap: "balance" }}
            >
              Some feelings only make sense in words.
            </h1>
            <p className="font-sans text-sm sm:text-base leading-relaxed mb-7 text-[#CBB3AC] light:text-[#5D4F52]">
              A collection of words left unsaid — drag the open book page, look upward to the starlit vault, or tap any title to open its manuscript.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onExplorePoems}
                className="inline-flex items-center justify-center bg-[#DFA69E] hover:bg-[#e8b9b1] text-[#0E090B] light:bg-[#9A5B58] light:hover:bg-[#824B48] light:text-[#FBF7F2] font-sans font-semibold text-xs sm:text-sm px-6 py-3 tracking-wider uppercase transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Explore All Titles ({poems.length})
              </button>
              <button
                type="button"
                onClick={onOpenAnthology}
                className="font-sans text-xs sm:text-sm tracking-wider uppercase underline underline-offset-8 decoration-[#DFA69E]/70 light:decoration-[#9A5B58]/70 hover:text-[#DFA69E] light:hover:text-[#9A5B58] transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Browse Index
              </button>
              <button
                type="button"
                onClick={onGoToAbout}
                className="font-sans text-xs sm:text-sm tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] hover:text-[#DFA69E] light:hover:text-[#9A5B58] transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                About
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Act 2: Poetry Sanctuary — Chamber Wings + Find by Feeling + Oracle Draw + Full Title Directory */}
      {galleryOpacity > 0.02 && (
        <div
          data-scroll-lock="true"
          className={`absolute top-20 left-4 sm:left-10 right-4 sm:right-auto sm:w-[min(580px,48vw)] max-h-[calc(100vh-12rem)] flex flex-col transition-opacity duration-200 ${
            galleryOpacity > 0.25 ? "pointer-events-auto" : "pointer-events-none"
          }`}
          style={{ opacity: galleryOpacity }}
        >
          <div className="border shadow-2xl bg-[#0F0A0C]/92 border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2]/94 light:border-[#8A5C5A]/28 light:text-[#1C1618] flex flex-col overflow-hidden">
            {/* Directory Header */}
            <div className="px-4 py-3 border-b border-[#DFA69E]/18 light:border-[#8A5C5A]/18 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-sans text-[10px] tracking-[0.22em] uppercase block text-[#DFA69E] light:text-[#9A5B58]">
                  Sanctuary Directory &middot; {filteredPoems.length} of {poems.length} Titles &middot; {presenceCount} reading quietly
                </span>
                <h2 className="font-heading text-2xl sm:text-3xl font-normal leading-tight">
                  The Poetry Sanctuary
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMirrorOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-sans tracking-wider uppercase border cursor-pointer shrink-0 ${
                    mirrorOpen
                      ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                      : "border-[#DFA69E]/28 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/28 light:text-[#5D4F52]"
                  }`}
                  title="Describe how tonight feels to match poem titles"
                >
                  <Sparkles className="w-3 h-3" />
                  Mood Mirror
                </button>
                <button
                  type="button"
                  onClick={onDrawOraclePoem}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer shrink-0"
                  title="Draw a poem suited for tonight"
                >
                  <Sparkles className="w-3 h-3" />
                  Draw Poem
                </button>
                <button
                  type="button"
                  onClick={() => setTitlesCollapsed((c) => !c)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-sans tracking-wider uppercase border border-[#DFA69E]/28 hover:border-[#DFA69E] text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/28 light:text-[#5D4F52] cursor-pointer shrink-0"
                >
                  {titlesCollapsed ? (
                    <>
                      Show Titles <ChevronDown className="w-3.5 h-3.5" />
                    </>
                  ) : (
                    <>
                      Hide <ChevronUp className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {!titlesCollapsed && (
              <>
                {/* Volume Chamber Wings */}
                <div className="px-4 py-2 border-b border-[#DFA69E]/12 light:border-[#8A5C5A]/12 flex items-center gap-1 overflow-x-auto">
                  {CHAMBER_WINGS.map((wing) => (
                    <button
                      key={wing}
                      type="button"
                      onClick={() => onChangeWing(wing)}
                      className={`px-2.5 py-1 text-[10px] font-sans tracking-wider uppercase border whitespace-nowrap cursor-pointer transition-colors ${
                        activeWing === wing
                          ? "border-[#DFA69E] bg-[#DFA69E] text-[#0E090B] font-semibold light:border-[#9A5B58] light:bg-[#9A5B58] light:text-[#FBF7F2]"
                          : "border-[#DFA69E]/18 text-[#CBB3AC] hover:border-[#DFA69E]/45 light:border-[#8A5C5A]/18 light:text-[#5D4F52]"
                      }`}
                    >
                      {wing}
                    </button>
                  ))}
                </div>

                {/* Search + Find by Feeling Motif Chips */}
                <div className="px-4 py-2.5 border-b border-[#DFA69E]/14 light:border-[#8A5C5A]/14 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#CBB3AC] light:text-[#5D4F52]" />
                    <input
                      type="text"
                      value={titleQuery}
                      onChange={(e) => setTitleQuery(e.target.value)}
                      placeholder={`Search all ${poems.length} titles or feelings...`}
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-black/25 border border-[#DFA69E]/22 text-[#F3E1D3] placeholder:text-[#CBB3AC]/60 light:bg-white/75 light:border-[#8A5C5A]/22 light:text-[#1C1618]"
                    />
                  </div>
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {feelingChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setSelectedFeeling(chip)}
                        className={`px-2 py-0.5 text-[10px] font-sans tracking-wider uppercase border whitespace-nowrap cursor-pointer transition-colors ${
                          selectedFeeling === chip
                            ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:bg-[#9A5B58]/15 light:text-[#9A5B58]"
                            : "border-[#DFA69E]/18 text-[#CBB3AC] hover:border-[#DFA69E]/45 light:border-[#8A5C5A]/18 light:text-[#5D4F52]"
                        }`}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {/* Mood Mirror AI Concierge — Title-Only Match (#12) */}
                  {mirrorOpen && (
                    <div className="pt-2 border-t border-[#DFA69E]/14 light:border-[#8A5C5A]/14 space-y-2">
                      <form
                        onSubmit={(e) => void handleMoodMirrorSubmit(e)}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          maxLength={140}
                          value={mirrorPrompt}
                          onChange={(e) => setMirrorPrompt(e.target.value)}
                          placeholder="How does tonight feel in one sentence?"
                          className="flex-1 px-2.5 py-1.5 text-xs bg-black/30 border border-[#DFA69E]/28 text-[#F3E1D3] placeholder:text-[#CBB3AC]/60 light:bg-white light:border-[#8A5C5A]/28 light:text-[#1C1618]"
                        />
                        <button
                          type="submit"
                          disabled={!mirrorPrompt.trim() || mirrorLoading}
                          className="px-3 py-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] disabled:opacity-45 cursor-pointer shrink-0"
                        >
                          {mirrorLoading ? "Listening..." : "Match"}
                        </button>
                      </form>
                      {mirrorMatches.length > 0 && (
                        <div className="space-y-1">
                          {mirrorMatches.map(({ poem, note }) => (
                            <button
                              key={poem.id}
                              type="button"
                              onClick={() => onSelectPoem(poem)}
                              className="w-full px-2.5 py-1.5 text-left border border-[#DFA69E]/25 hover:border-[#DFA69E] bg-[#DFA69E]/8 light:border-[#8A5C5A]/25 light:bg-[#9A5B58]/8 cursor-pointer flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-heading text-base leading-tight truncate text-[#F3E1D3] light:text-[#1C1618]">
                                  {poem.number}. {poem.title}
                                </div>
                                <div className="text-[10px] text-[#CBB3AC] light:text-[#5D4F52] truncate">
                                  {note}
                                </div>
                              </div>
                              <span className="text-[10px] font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58] shrink-0">
                                Open
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* All Titles Grid — Titles Only (no excerpts) */}
                <div className="p-3 overflow-y-auto max-h-[calc(100vh-24rem)] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {filteredPoems.length === 0 ? (
                    <p className="col-span-full py-6 text-center text-xs text-[#CBB3AC] light:text-[#5D4F52]">
                      No titles match your current wing or mood filter.
                    </p>
                  ) : (
                    filteredPoems.map((poem) => {
                      const isRead = readIds.includes(poem.id);
                      return (
                        <button
                          key={poem.id}
                          type="button"
                          onClick={() => onSelectPoem(poem)}
                          className="p-2.5 text-left border border-[#DFA69E]/18 hover:border-[#DFA69E] bg-black/20 hover:bg-[#DFA69E]/10 light:border-[#8A5C5A]/20 light:bg-white/55 light:hover:border-[#9A5B58] transition-colors cursor-pointer group flex items-center justify-between gap-2 min-w-0"
                        >
                          <div className="min-w-0">
                            <div className="font-sans text-[10px] tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58] truncate">
                              {poem.number} &middot; {poem.theme}
                            </div>
                            <div className="font-heading text-base sm:text-lg leading-snug truncate group-hover:text-[#DFA69E] light:group-hover:text-[#9A5B58]">
                              {poem.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 text-[10px] font-sans uppercase text-[#CBB3AC] light:text-[#5D4F52]">
                            {poem.pdfUrl && (
                              <FileText className="w-3 h-3 text-[#DFA69E] light:text-[#9A5B58]" />
                            )}
                            {isRead && <span>&bull;</span>}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Floating Hover Tooltip over 3D Poem Folio or Constellation Star (Title Only) */}
      {hoveredPoem && !selectedPoem && (
        <div
          className="fixed px-3.5 py-2 border shadow-lg transition-opacity duration-150 pointer-events-none bg-[#0F0A0C]/94 border-[#DFA69E]/30 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/30 light:text-[#1C1618]"
          style={{
            left: `${Math.min(window.innerWidth - 240, Math.max(16, hoveredPoem.x - 100))}px`,
            top: `${Math.max(76, hoveredPoem.y - 82)}px`,
          }}
        >
          <div className="font-sans text-[10px] tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58]">
            {hoveredPoem.poem.number} &middot; Tap title to open {hoveredPoem.poem.pdfUrl ? "PDF" : "poem"}
          </div>
          <div className="font-heading text-lg leading-tight">
            {hoveredPoem.poem.title}
          </div>
        </div>
      )}

      {/* Floating Hover Tooltip over Interactive Study Desk Object */}
      {hoveredArtifact && !selectedPoem && (
        <div
          className="fixed px-3.5 py-2 border shadow-lg transition-opacity duration-150 pointer-events-none bg-[#0F0A0C]/94 border-[#DFA69E]/30 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/30 light:text-[#1C1618]"
          style={{
            left: `${Math.min(window.innerWidth - 230, Math.max(16, hoveredArtifact.x - 95))}px`,
            top: `${Math.max(76, hoveredArtifact.y - 74)}px`,
          }}
        >
          <div className="font-sans text-[11px] tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58]">
            {hoveredArtifact.id === "candle" ? "Click to adjust warmth" : "Click to Inspect"}
          </div>
          <div className="font-heading text-lg leading-tight">
            {hoveredArtifact.id === "candle"
              ? "Study Candle"
              : STUDY_ARTIFACTS[hoveredArtifact.id].title}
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
            className={`p-6 border shadow-2xl bg-[#0F0A0C]/92 border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2]/94 light:border-[#8A5C5A]/28 light:text-[#1C1618] ${
              aboutOpacity > 0.25 ? "pointer-events-auto" : "pointer-events-none"
            }`}
          >
            <span className="font-sans text-xs tracking-[0.22em] uppercase block mb-2 text-[#DFA69E] light:text-[#9A5B58]">
              Colophon &middot; Click Desk Objects to Inspect
            </span>
            <h2 className="font-heading text-3xl sm:text-4xl font-normal mb-3">
              Calvin Selassie
            </h2>
            <p className="font-sans text-sm leading-relaxed mb-5 text-[#CBB3AC] light:text-[#5D4F52]">
              Words penned in solitude, gathered for those who listen with their
              hearts. Every volume and folio in this 3D study remains exclusively inside The Unspoken.
            </p>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <PWAInstallButton />
            </div>
            <div className="pt-4 border-t border-[#DFA69E]/20 light:border-[#8A5C5A]/20 flex flex-wrap items-center gap-5 text-xs font-sans tracking-wider uppercase">
              <button
                type="button"
                onClick={() => onOpenLegal("privacy")}
                className="text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58] transition-colors cursor-pointer whitespace-nowrap"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal("guidelines")}
                className="text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58] transition-colors cursor-pointer whitespace-nowrap"
              >
                Community Guidelines
              </button>
              <span className="text-[11px] text-[#CBB3AC] light:text-[#5D4F52]">
                &copy; {new Date().getFullYear()} The Unspoken
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
