import React, { useMemo, useState } from "react";
import { Bookmark, Check, Search, X } from "lucide-react";
import type { PoemItem } from "../data/poems";

interface AnthologyDrawerProps {
  open: boolean;
  poems: PoemItem[];
  readIds: string[];
  bookmarkedIds: string[];
  savedStanzas: { poemId: string; poemTitle: string; lines: string[] }[];
  onClose: () => void;
  onSelectPoem: (poem: PoemItem) => void;
  onRemoveSavedStanza: (index: number) => void;
}

export const AnthologyDrawer: React.FC<AnthologyDrawerProps> = ({
  open,
  poems,
  readIds,
  bookmarkedIds,
  savedStanzas,
  onClose,
  onSelectPoem,
  onRemoveSavedStanza,
}) => {
  const [query, setQuery] = useState("");
  const [themeFilter, setThemeFilter] = useState<string>("All");
  const [tab, setTab] = useState<"anthology" | "saved">("anthology");

  const themes = useMemo(() => {
    const unique = Array.from(new Set(poems.map((p) => p.theme)));
    return ["All", ...unique];
  }, [poems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return poems.filter((p) => {
      const matchesTheme = themeFilter === "All" || p.theme === themeFilter;
      if (!matchesTheme) return false;
      if (!q) return true;
      const bodyText = p.stanzas.flat().join(" ").toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.theme.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.volume.toLowerCase().includes(q) ||
        bodyText.includes(q)
      );
    });
  }, [poems, query, themeFilter]);

  const volumes = useMemo(() => {
    const groups = new Map<string, PoemItem[]>();
    for (const p of filtered) {
      const vol = p.volume || "Uncollected Verses";
      if (!groups.has(vol)) groups.set(vol, []);
      groups.get(vol)!.push(p);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/72"
      role="dialog"
      aria-modal="true"
      aria-label="Anthology Index & Saved Verses"
      onClick={onClose}
    >
      <aside
        className="w-[min(460px,100vw)] h-full border-r flex flex-col bg-[#0F0A0C] border-[#DFA69E]/26 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/26 light:text-[#1C1618] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#DFA69E]/18 light:border-[#8A5C5A]/18 flex items-start justify-between gap-4">
          <div>
            <span className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
              {readIds.length} of {poems.length} Read &middot; {bookmarkedIds.length} Saved
            </span>
            <h2 className="font-heading text-3xl font-normal mt-0.5">
              Anthology Index
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
            aria-label="Close anthology index"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-3 pb-2 flex items-center gap-2 border-b border-[#DFA69E]/12 light:border-[#8A5C5A]/12">
          <button
            type="button"
            onClick={() => setTab("anthology")}
            className={`px-3 py-1.5 text-xs font-sans tracking-wider uppercase cursor-pointer transition-colors ${
              tab === "anthology"
                ? "bg-[#DFA69E] text-[#0E090B] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                : "text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52]"
            }`}
          >
            Volumes ({poems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("saved")}
            className={`px-3 py-1.5 text-xs font-sans tracking-wider uppercase cursor-pointer transition-colors ${
              tab === "saved"
                ? "bg-[#DFA69E] text-[#0E090B] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                : "text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52]"
            }`}
          >
            Saved Verses ({bookmarkedIds.length + savedStanzas.length})
          </button>
        </div>

        {tab === "anthology" ? (
          <>
            {/* Search & Mood Filters */}
            <div className="px-6 py-4 space-y-3 border-b border-[#DFA69E]/15 light:border-[#8A5C5A]/15">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#CBB3AC] light:text-[#5D4F52]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search titles, verses, or moods..."
                  className="w-full pl-9 pr-3 py-2 text-sm bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] placeholder:text-[#CBB3AC]/60 light:bg-white/70 light:border-[#8A5C5A]/25 light:text-[#1C1618] light:placeholder:text-[#5D4F52]/60"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {themes.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setThemeFilter(t)}
                    className={`px-2.5 py-1 text-[11px] font-sans tracking-wider uppercase border cursor-pointer transition-colors ${
                      themeFilter === t
                        ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:bg-[#9A5B58]/15 light:text-[#9A5B58]"
                        : "border-[#DFA69E]/18 text-[#CBB3AC] hover:border-[#DFA69E]/45 light:border-[#8A5C5A]/20 light:text-[#5D4F52]"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Volume Groups */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
              {volumes.length === 0 ? (
                <p className="text-sm text-[#CBB3AC] light:text-[#5D4F52] py-8 text-center">
                  No poems matched your search.
                </p>
              ) : (
                volumes.map(([volName, list]) => (
                  <section key={volName} className="space-y-2.5">
                    <h3 className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                      {volName}
                    </h3>
                    <div className="divide-y divide-[#DFA69E]/12 light:divide-[#8A5C5A]/15 border-t border-b border-[#DFA69E]/12 light:border-[#8A5C5A]/15">
                      {list.map((poem) => {
                        const isRead = readIds.includes(poem.id);
                        const isBookmarked = bookmarkedIds.includes(poem.id);
                        return (
                          <button
                            key={poem.id}
                            type="button"
                            onClick={() => {
                              onSelectPoem(poem);
                              onClose();
                            }}
                            className="w-full py-3.5 text-left group cursor-pointer flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-xs text-[#CBB3AC] light:text-[#5D4F52]">
                                <span className="text-[#DFA69E] light:text-[#9A5B58]">
                                  {poem.number}
                                </span>
                                <span aria-hidden="true">&middot;</span>
                                <span>{poem.theme}</span>
                                <span aria-hidden="true">&middot;</span>
                                <span>{poem.time}</span>
                              </div>
                              <p className="font-heading text-xl text-[#F3E1D3] group-hover:text-[#DFA69E] light:text-[#1C1618] light:group-hover:text-[#9A5B58] transition-colors mt-0.5 truncate">
                                {poem.title}
                              </p>
                              <p className="font-sans text-xs text-[#CBB3AC]/85 light:text-[#5D4F52] line-clamp-1 mt-0.5">
                                {poem.excerpt}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 pt-1">
                              {isRead && (
                                <span
                                  title="Read"
                                  className="text-[#DFA69E] light:text-[#9A5B58]"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                              )}
                              {isBookmarked && (
                                <Bookmark className="w-3.5 h-3.5 fill-current text-[#DFA69E] light:text-[#9A5B58]" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <section className="space-y-2.5">
              <h3 className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                Bookmarked Poems
              </h3>
              {bookmarkedIds.length === 0 ? (
                <p className="text-sm text-[#CBB3AC] light:text-[#5D4F52]">
                  Bookmark any poem while reading to keep it close here.
                </p>
              ) : (
                <div className="space-y-2">
                  {poems
                    .filter((p) => bookmarkedIds.includes(p.id))
                    .map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectPoem(p);
                          onClose();
                        }}
                        className="w-full p-3 border border-[#DFA69E]/20 light:border-[#8A5C5A]/20 text-left hover:border-[#DFA69E] light:hover:border-[#9A5B58] cursor-pointer"
                      >
                        <div className="text-xs text-[#DFA69E] light:text-[#9A5B58]">
                          {p.number} &middot; {p.theme}
                        </div>
                        <div className="font-heading text-xl mt-0.5">
                          {p.title}
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </section>

            <section className="space-y-3 pt-4 border-t border-[#DFA69E]/15 light:border-[#8A5C5A]/15">
              <h3 className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                Saved Stanzas
              </h3>
              {savedStanzas.length === 0 ? (
                <p className="text-sm text-[#CBB3AC] light:text-[#5D4F52]">
                  Click the save icon beside any stanza while reading to collect lines that resonated.
                </p>
              ) : (
                <div className="space-y-3">
                  {savedStanzas.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 border border-[#DFA69E]/20 light:border-[#8A5C5A]/20 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs text-[#CBB3AC] light:text-[#5D4F52]">
                        <span>{item.poemTitle}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveSavedStanza(idx)}
                          className="hover:text-[#DFA69E] light:hover:text-[#9A5B58] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="font-heading italic text-base leading-relaxed">
                        {item.lines.map((l, i) => (
                          <p key={i}>{l}</p>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </aside>
    </div>
  );
};
