import React, { useMemo, useState } from "react";
import {
  Award,
  Bell,
  Bookmark,
  Check,
  Compass,
  Copy,
  Feather,
  HardDrive,
  ListPlus,
  Lock,
  Moon,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  KEEPSAKE_BADGES,
  MOOD_JOURNEYS,
  type CuratedSequence,
  type MoodJourney,
  type PoemItem,
  type PromptItem,
} from "../data/poems";
import { cacheVolumeOfflineInsideSite } from "../services/poetryBackend";

interface AnthologyDrawerProps {
  open: boolean;
  poems: PoemItem[];
  newArrivalsCount: number;
  readIds: string[];
  midnightReadIds: string[];
  bookmarkedIds: string[];
  highlightsCount: number;
  savedStanzas: { poemId: string; poemTitle: string; lines: string[] }[];
  prompts: PromptItem[];
  sequences: CuratedSequence[];
  onClose: () => void;
  onSelectPoem: (poem: PoemItem) => void;
  onRemoveSavedStanza: (index: number) => void;
  onStartJourney: (journey: MoodJourney) => void;
  onCreateSequence: (title: string, poemIds: string[]) => void;
  onStartSequence: (sequence: CuratedSequence) => void;
  onDeleteSequence: (id: string) => void;
  onSubmitPrompt: (text: string, alias: string) => Promise<void>;
  onMarkArrivalsSeen: () => void;
}

export const AnthologyDrawer: React.FC<AnthologyDrawerProps> = ({
  open,
  poems,
  newArrivalsCount,
  readIds,
  midnightReadIds,
  bookmarkedIds,
  highlightsCount,
  savedStanzas,
  prompts,
  sequences,
  onClose,
  onSelectPoem,
  onRemoveSavedStanza,
  onStartJourney,
  onCreateSequence,
  onStartSequence,
  onDeleteSequence,
  onSubmitPrompt,
  onMarkArrivalsSeen,
}) => {
  const [query, setQuery] = useState("");
  const [themeFilter, setThemeFilter] = useState<string>("All");
  const [tab, setTab] = useState<"anthology" | "journeys" | "prompts" | "saved">(
    "anthology"
  );
  const [promptInput, setPromptInput] = useState("");
  const [promptAlias, setPromptAlias] = useState("");
  const [submittingPrompt, setSubmittingPrompt] = useState(false);
  const [cachingVolume, setCachingVolume] = useState<string | null>(null);
  const [cachedVolumes, setCachedVolumes] = useState<Record<string, boolean>>({});
  const [seqTitle, setSeqTitle] = useState("");
  const [seqPickedIds, setSeqPickedIds] = useState<string[]>([]);
  const [copiedSeqId, setCopiedSeqId] = useState<string | null>(null);
  const [alertsEnabled, setAlertsEnabled] = useState(() => {
    try {
      return window.localStorage.getItem("unspoken-alerts-v1") === "1";
    } catch {
      return false;
    }
  });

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
      return (
        p.title.toLowerCase().includes(q) ||
        p.theme.toLowerCase().includes(q) ||
        p.volume.toLowerCase().includes(q) ||
        p.number.toLowerCase().includes(q) ||
        (p.feelings ?? []).some((f) => f.toLowerCase().includes(q))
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

  const favoriteMood = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of poems) {
      if (readIds.includes(p.id) || bookmarkedIds.includes(p.id)) {
        counts.set(p.theme, (counts.get(p.theme) ?? 0) + 1);
      }
    }
    let best = "Solitude";
    let bestScore = 0;
    for (const [k, v] of counts) {
      if (v > bestScore) {
        best = k;
        bestScore = v;
      }
    }
    return best;
  }, [poems, readIds, bookmarkedIds]);

  const estimatedMinutes = useMemo(() => {
    return poems
      .filter((p) => readIds.includes(p.id))
      .reduce((sum, p) => sum + (parseInt(p.time, 10) || 3), 0);
  }, [poems, readIds]);

  const handleToggleAlerts = () => {
    const next = !alertsEnabled;
    setAlertsEnabled(next);
    try {
      window.localStorage.setItem("unspoken-alerts-v1", next ? "1" : "0");
    } catch {
      // ignore
    }
    onMarkArrivalsSeen();
  };

  const handleCacheVolumeOffline = async (volName: string, list: PoemItem[]) => {
    setCachingVolume(volName);
    try {
      await cacheVolumeOfflineInsideSite(list);
      setCachedVolumes((prev) => ({ ...prev, [volName]: true }));
    } finally {
      setCachingVolume(null);
    }
  };

  const handlePromptForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || submittingPrompt) return;
    setSubmittingPrompt(true);
    try {
      await onSubmitPrompt(promptInput.trim(), promptAlias.trim() || "Anonymous");
      setPromptInput("");
    } finally {
      setSubmittingPrompt(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/72"
      role="dialog"
      aria-modal="true"
      aria-label="Anthology Index, Journeys & Saved Verses"
      onClick={onClose}
    >
      <aside
        className="w-[min(480px,100vw)] h-full border-r flex flex-col bg-[#0F0A0C] border-[#DFA69E]/26 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/26 light:text-[#1C1618] shadow-2xl"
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleAlerts}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-sans uppercase tracking-wider border cursor-pointer ${
                alertsEnabled
                  ? "border-[#DFA69E] bg-[#DFA69E]/18 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                  : "border-[#DFA69E]/25 text-[#CBB3AC] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
              }`}
              title="In-site alerts when new poems arrive"
            >
              <Bell className="w-3.5 h-3.5" />
              {newArrivalsCount > 0 ? `${newArrivalsCount} New` : alertsEnabled ? "Alerts On" : "Alerts"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              aria-label="Close anthology index"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto border-b border-[#DFA69E]/12 light:border-[#8A5C5A]/12">
          {(
            [
              ["anthology", `Titles (${poems.length})`],
              ["journeys", "Mood Journeys"],
              ["prompts", "Unspoken Wall"],
              ["saved", "Milestones"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2.5 py-1.5 text-[11px] font-sans tracking-wider uppercase cursor-pointer whitespace-nowrap transition-colors ${
                tab === id
                  ? "bg-[#DFA69E] text-[#0E090B] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                  : "text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "anthology" && (
          <>
            {/* Search & Mood Filters */}
            <div className="px-6 py-4 space-y-3 border-b border-[#DFA69E]/15 light:border-[#8A5C5A]/15">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#CBB3AC] light:text-[#5D4F52]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search poem titles, volumes, or moods..."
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

            {/* Volume Groups (Titles Only + In-Site Offline Cache — zero downloads/exports) */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
              {volumes.length === 0 ? (
                <p className="text-sm text-[#CBB3AC] light:text-[#5D4F52] py-8 text-center">
                  No titles matched your filter.
                </p>
              ) : (
                volumes.map(([volName, list]) => {
                  const isCached = Boolean(cachedVolumes[volName]);
                  return (
                    <section key={volName} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                          {volName}
                        </h3>
                        <button
                          type="button"
                          disabled={cachingVolume === volName}
                          onClick={() => void handleCacheVolumeOffline(volName, list)}
                          className="inline-flex items-center gap-1 text-[10px] font-sans uppercase tracking-wider text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] cursor-pointer"
                          title="Keep this volume cached inside the website for offline reading (never downloads files)"
                        >
                          <HardDrive className="w-3 h-3" />
                          {cachingVolume === volName
                            ? "Caching..."
                            : isCached
                              ? "Saved Offline Inside Site"
                              : "Keep Offline In-Site"}
                        </button>
                      </div>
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
                              className="w-full py-3.5 text-left group cursor-pointer flex items-center justify-between gap-3"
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
                                  {poem.pdfUrl && (
                                    <>
                                      <span aria-hidden="true">&middot;</span>
                                      <span className="uppercase text-[10px] text-[#DFA69E] light:text-[#9A5B58]">
                                        PDF
                                      </span>
                                    </>
                                  )}
                                </div>
                                <p className="font-heading text-xl text-[#F3E1D3] group-hover:text-[#DFA69E] light:text-[#1C1618] light:group-hover:text-[#9A5B58] transition-colors mt-0.5 truncate">
                                  {poem.title}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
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
                  );
                })
              )}
            </div>
          </>
        )}

        {tab === "journeys" && (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <p className="text-xs font-sans leading-relaxed text-[#CBB3AC] light:text-[#5D4F52]">
              Guided Mood Journeys glide the 3D camera across matching folios and shift ambient particles into an intentional reading sequence.
            </p>
            <div className="space-y-3">
              {MOOD_JOURNEYS.map((j) => {
                const count = j.poemIds.filter((id) =>
                  poems.some((p) => p.id === id)
                ).length;
                return (
                  <div
                    key={j.id}
                    className="p-4 border border-[#DFA69E]/22 light:border-[#8A5C5A]/22 space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-[11px] font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
                      <span>{j.mood} atmosphere</span>
                      <span>{Math.max(1, count)} stops</span>
                    </div>
                    <h3 className="font-heading text-2xl">{j.title}</h3>
                    <p className="font-sans text-xs text-[#CBB3AC] light:text-[#5D4F52]">
                      {j.subtitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onStartJourney(j);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-sans font-semibold uppercase tracking-wider bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Begin Journey
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Custom In-Site Listening & Reading Sequences (#14) */}
            <section className="pt-5 border-t border-[#DFA69E]/18 light:border-[#8A5C5A]/18 space-y-3">
              <div className="flex items-center gap-2 text-xs font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
                <ListPlus className="w-3.5 h-3.5" />
                <span>Curate Your Own In-Site Sequence</span>
              </div>
              <p className="text-[11px] text-[#CBB3AC] light:text-[#5D4F52]">
                Select 2 to 7 poem titles in order to weave a custom listening &amp; reading evening, or share its in-site link with someone else.
              </p>

              <div className="p-3.5 border border-[#DFA69E]/20 light:border-[#8A5C5A]/20 space-y-3">
                <input
                  type="text"
                  maxLength={54}
                  value={seqTitle}
                  onChange={(e) => setSeqTitle(e.target.value)}
                  placeholder="Name this sequence (e.g. Rain on Tuesday)"
                  className="w-full px-3 py-1.5 text-xs bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white light:border-[#8A5C5A]/25 light:text-[#1C1618]"
                />
                <div className="max-h-40 overflow-y-auto grid grid-cols-1 gap-1 pr-1">
                  {poems.map((p) => {
                    const orderIdx = seqPickedIds.indexOf(p.id);
                    const picked = orderIdx !== -1;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSeqPickedIds((prev) => {
                            if (prev.includes(p.id)) {
                              return prev.filter((id) => id !== p.id);
                            }
                            if (prev.length >= 7) return prev;
                            return [...prev, p.id];
                          });
                        }}
                        className={`px-2.5 py-1.5 text-left text-xs border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          picked
                            ? "border-[#DFA69E] bg-[#DFA69E]/16 text-[#F3E1D3] light:border-[#9A5B58] light:bg-[#9A5B58]/14 light:text-[#1C1618]"
                            : "border-[#DFA69E]/15 text-[#CBB3AC] hover:border-[#DFA69E]/40 light:border-[#8A5C5A]/15 light:text-[#5D4F52]"
                        }`}
                      >
                        <span className="truncate font-heading text-sm">
                          {p.number}. {p.title}
                        </span>
                        <span className="font-mono text-[10px] text-[#DFA69E] light:text-[#9A5B58] shrink-0">
                          {picked ? `#${orderIdx + 1}` : "+"}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-sans uppercase tracking-wider text-[#CBB3AC] light:text-[#5D4F52]">
                    {seqPickedIds.length}/7 titles selected
                  </span>
                  <button
                    type="button"
                    disabled={seqPickedIds.length < 2}
                    onClick={() => {
                      const cleanTitle =
                        seqTitle.trim() || "Midnight Sequence";
                      onCreateSequence(cleanTitle, seqPickedIds);
                      setSeqTitle("");
                      setSeqPickedIds([]);
                    }}
                    className="px-3 py-1.5 text-[11px] font-sans font-semibold uppercase tracking-wider bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] disabled:opacity-40 cursor-pointer"
                  >
                    Save Sequence
                  </button>
                </div>
              </div>

              {sequences.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  {sequences.map((seq) => {
                    const shareLink = `${window.location.origin}/?seq=${encodeURIComponent(
                      `${seq.title}:${seq.poemIds.join(",")}`
                    )}`;
                    return (
                      <div
                        key={seq.id}
                        className="p-3.5 border border-[#DFA69E]/22 light:border-[#8A5C5A]/22 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-heading text-xl leading-tight">
                              {seq.title}
                            </div>
                            <div className="text-[10px] font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
                              {seq.poemIds.length} stops · Title sequence
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteSequence(seq.id)}
                            className="p-1.5 text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] cursor-pointer"
                            title="Delete sequence"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onStartSequence(seq);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-[10px] font-sans font-semibold uppercase tracking-wider bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
                          >
                            <Compass className="w-3 h-3" />
                            Start Reading
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(shareLink);
                              setCopiedSeqId(seq.id);
                              window.setTimeout(() => setCopiedSeqId(null), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-sans uppercase tracking-wider border border-[#DFA69E]/30 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/30 light:text-[#5D4F52] cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedSeqId === seq.id ? "Link Copied" : "Copy In-Site Link"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "prompts" && (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <form onSubmit={(e) => void handlePromptForm(e)} className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
                <Feather className="w-3.5 h-3.5" />
                <span>Words Left Unspoken</span>
              </div>
              <p className="text-xs text-[#CBB3AC] light:text-[#5D4F52]">
                Leave one anonymous sentence you never got to send. The author draws future anthology pieces from these notes.
              </p>
              <textarea
                rows={2}
                maxLength={180}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="One honest sentence you never said aloud..."
                className="w-full px-3 py-2 text-xs bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white light:border-[#8A5C5A]/25 light:text-[#1C1618] resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  maxLength={32}
                  value={promptAlias}
                  onChange={(e) => setPromptAlias(e.target.value)}
                  placeholder="Initials or Anonymous"
                  className="w-40 px-2.5 py-1.5 text-xs bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white light:border-[#8A5C5A]/25 light:text-[#1C1618]"
                />
                <button
                  type="submit"
                  disabled={!promptInput.trim() || submittingPrompt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-sans font-semibold uppercase tracking-wider bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] disabled:opacity-45 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  {submittingPrompt ? "Leaving..." : "Pin Prompt"}
                </button>
              </div>
            </form>

            <div className="pt-4 border-t border-[#DFA69E]/15 light:border-[#8A5C5A]/15 space-y-3">
              {prompts.filter((p) => p.approved).map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 border border-[#DFA69E]/18 light:border-[#8A5C5A]/18 space-y-1.5"
                >
                  <p className="font-heading italic text-base leading-snug">
                    “{item.promptText}”
                  </p>
                  <div className="text-[11px] font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
                    &mdash; {item.authorAlias}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "saved" && (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 select-none" onContextMenu={(e) => e.preventDefault()}>
            {/* Silent Hours Milestones */}
            <section className="p-4 border border-[#DFA69E]/22 light:border-[#8A5C5A]/22 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-sans text-xs tracking-[0.18em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                  Silent Hours Milestones
                </span>
                <Moon className="w-3.5 h-3.5 text-[#DFA69E] light:text-[#9A5B58]" />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-[#CBB3AC] light:text-[#5D4F52]">Poems Read</div>
                  <div className="font-mono text-xl mt-0.5">
                    {readIds.length}/{poems.length}
                  </div>
                </div>
                <div>
                  <div className="text-[#CBB3AC] light:text-[#5D4F52]">Midnight Reads</div>
                  <div className="font-mono text-xl mt-0.5">
                    {midnightReadIds.length}
                  </div>
                </div>
                <div>
                  <div className="text-[#CBB3AC] light:text-[#5D4F52]">Quiet Time</div>
                  <div className="font-mono text-xl mt-0.5">{estimatedMinutes}m</div>
                </div>
                <div>
                  <div className="text-[#CBB3AC] light:text-[#5D4F52]">Lines Highlighted</div>
                  <div className="font-mono text-xl mt-0.5">{highlightsCount}</div>
                </div>
              </div>
              <div className="text-[11px] text-[#CBB3AC] light:text-[#5D4F52]">
                Resonant Mood: <strong className="text-[#DFA69E] light:text-[#9A5B58]">{favoriteMood}</strong>
              </div>
            </section>

            {/* Quiet Brass Bookmark Keepsake Badges (#15) */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                  Sanctuary Keepsakes
                </h3>
                <Award className="w-3.5 h-3.5 text-[#DFA69E] light:text-[#9A5B58]" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {KEEPSAKE_BADGES.map((badge) => {
                  const unlocked =
                    (badge.id === "first-folio" && readIds.length >= 1) ||
                    (badge.id === "wing-explorer" && readIds.length >= 3) ||
                    (badge.id === "midnight-listener" &&
                      midnightReadIds.length >= 1) ||
                    (badge.id === "whisper-keeper" &&
                      (highlightsCount >= 2 || savedStanzas.length >= 1));
                  return (
                    <div
                      key={badge.id}
                      className={`p-3 border space-y-1 transition-colors ${
                        unlocked
                          ? "border-[#DFA69E]/55 bg-[#DFA69E]/10 light:border-[#9A5B58]/55 light:bg-[#9A5B58]/10"
                          : "border-[#DFA69E]/14 opacity-50 light:border-[#8A5C5A]/18"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
                        <span>{unlocked ? "Earned" : "Locked"}</span>
                        {unlocked && <Check className="w-3 h-3" />}
                      </div>
                      <div className="font-heading text-base leading-tight">
                        {badge.title}
                      </div>
                      <div className="text-[10px] text-[#CBB3AC] light:text-[#5D4F52]">
                        {badge.requirement}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
                  Bookmarked Poems
                </h3>
                <span className="inline-flex items-center gap-1 text-[10px] font-sans uppercase tracking-wider text-[#CBB3AC]/80 light:text-[#5D4F52]">
                  <Lock className="w-3 h-3" /> In-Site Archive
                </span>
              </div>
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
                Saved Stanzas (Inside Sanctuary)
              </h3>
              {savedStanzas.length === 0 ? (
                <p className="text-sm text-[#CBB3AC] light:text-[#5D4F52]">
                  Save any stanza while reading to collect lines that resonated.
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
