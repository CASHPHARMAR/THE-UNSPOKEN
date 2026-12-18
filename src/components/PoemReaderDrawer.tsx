import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Eye,
  Heart,
  MessageSquare,
  Pause,
  Play,
  Share2,
  Sparkles,
  Volume2,
} from "lucide-react";
import type {
  PoemItem,
  PoemResonanceCounts,
  WhisperItem,
} from "../data/poems";

interface PoemReaderDrawerProps {
  poem: PoemItem | null;
  poems: PoemItem[];
  isBookmarked: boolean;
  whispers: WhisperItem[];
  resonances: PoemResonanceCounts;
  onClose: () => void;
  onSelectPoem: (poem: PoemItem) => void;
  onToggleBookmark: (poemId: string) => void;
  onSaveStanza: (poem: PoemItem, lines: string[]) => void;
  onOpenQuoteCard: (poem: PoemItem, stanzaIdx: number) => void;
  onLeaveWhisper: (
    poemId: string,
    authorName: string,
    message: string,
    resonanceTag: string
  ) => Promise<void>;
  onReact: (poemId: string, kind: keyof PoemResonanceCounts) => void;
}

export const PoemReaderDrawer: React.FC<PoemReaderDrawerProps> = ({
  poem,
  poems,
  isBookmarked,
  whispers,
  resonances,
  onClose,
  onSelectPoem,
  onToggleBookmark,
  onSaveStanza,
  onOpenQuoteCard,
  onLeaveWhisper,
  onReact,
}) => {
  const [tab, setTab] = useState<"poem" | "notes" | "whispers">("poem");
  const [fontSize, setFontSize] = useState<"sm" | "md" | "lg">("md");
  const [lineSpacing, setLineSpacing] = useState<"snug" | "airy">("airy");
  const [focusMode, setFocusMode] = useState(false);
  const [focusedStanza, setFocusedStanza] = useState(0);

  // Recitation state (Audio URL or synchronized Web Speech API)
  const [isReciting, setIsReciting] = useState(false);
  const [recitingStanza, setRecitingStanza] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const reciteStopRef = useRef(false);

  // Whisper composer state
  const [whisperName, setWhisperName] = useState("");
  const [whisperMsg, setWhisperMsg] = useState("");
  const [whisperTag, setWhisperTag] = useState("This stayed with me");
  const [submittingWhisper, setSubmittingWhisper] = useState(false);

  // Mobile swipe gesture state
  const touchStartX = useRef<number | null>(null);

  const stopRecitation = () => {
    reciteStopRef.current = true;
    setIsReciting(false);
    setRecitingStanza(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  useEffect(() => {
    setFocusedStanza(0);
    stopRecitation();
    return () => {
      stopRecitation();
    };
  }, [poem?.id]);

  useEffect(() => {
    if (!poem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [poem, onClose]);

  if (!poem) return null;

  const currentIdx = Math.max(
    0,
    poems.findIndex((p) => p.id === poem.id)
  );
  const prevPoem = poems[(currentIdx - 1 + poems.length) % poems.length] ?? poem;
  const nextPoem = poems[(currentIdx + 1) % poems.length] ?? poem;

  const toggleRecitation = () => {
    if (isReciting) {
      stopRecitation();
      return;
    }

    if (poem.audioUrl) {
      if (!audioRef.current) {
        audioRef.current = new Audio(poem.audioUrl);
        audioRef.current.onended = () => setIsReciting(false);
      } else if (audioRef.current.src !== poem.audioUrl) {
        audioRef.current.src = poem.audioUrl;
      }
      setIsReciting(true);
      void audioRef.current.play();
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    reciteStopRef.current = false;
    setIsReciting(true);
    window.speechSynthesis.cancel();

    const speakStanza = (idx: number) => {
      if (reciteStopRef.current || idx >= poem.stanzas.length) {
        setIsReciting(false);
        setRecitingStanza(null);
        return;
      }
      setRecitingStanza(idx);
      setFocusedStanza(idx);
      const utterance = new SpeechSynthesisUtterance(
        poem.stanzas[idx].join(". ")
      );
      utterance.rate = 0.86;
      utterance.pitch = 0.94;
      utterance.onend = () => {
        if (!reciteStopRef.current) {
          speakStanza(idx + 1);
        }
      };
      utterance.onerror = () => {
        setIsReciting(false);
        setRecitingStanza(null);
      };
      window.speechSynthesis.speak(utterance);
    };

    speakStanza(0);
  };

  const handleWhisperSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whisperMsg.trim() || submittingWhisper) return;
    setSubmittingWhisper(true);
    try {
      await onLeaveWhisper(
        poem.id,
        whisperName.trim() || "Anonymous Reader",
        whisperMsg.trim(),
        whisperTag
      );
      setWhisperMsg("");
    } finally {
      setSubmittingWhisper(false);
    }
  };

  const textSizeClass =
    fontSize === "sm"
      ? "text-base sm:text-lg"
      : fontSize === "lg"
      ? "text-xl sm:text-[1.42rem]"
      : "text-lg sm:text-[1.22rem]";

  const leadingClass =
    lineSpacing === "snug" ? "leading-snug" : "leading-relaxed";

  return (
    <aside
      className="fixed top-20 right-4 sm:right-8 bottom-28 w-[min(450px,calc(100vw-2rem))] z-30 border flex flex-col justify-between overflow-hidden shadow-2xl bg-[#0F0A0C]/96 border-[#DFA69E]/26 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/26 light:text-[#1C1618]"
      aria-label={`Reading ${poem.title}`}
      onTouchStart={(e) => {
        if (e.touches.length === 1) {
          touchStartX.current = e.touches[0].clientX;
        }
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(dx) > 65) {
          onSelectPoem(dx < 0 ? nextPoem : prevPoem);
        }
      }}
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b border-[#DFA69E]/18 light:border-[#8A5C5A]/18">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-sans text-xs tracking-wider uppercase flex flex-wrap items-center gap-1.5 text-[#CBB3AC] light:text-[#5D4F52]">
              <span className="text-[#DFA69E] light:text-[#9A5B58] font-medium">
                {poem.number}
              </span>
              <span aria-hidden="true">&middot;</span>
              <span>{poem.theme}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{poem.time}</span>
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-normal mt-1 leading-snug">
              {poem.title}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(poem.id)}
              className={`p-1.5 border cursor-pointer transition-colors ${
                isBookmarked
                  ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:bg-[#9A5B58]/15 light:text-[#9A5B58]"
                  : "border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
              }`}
              title={isBookmarked ? "Remove bookmark" : "Bookmark poem"}
              aria-label={isBookmarked ? "Remove bookmark" : "Bookmark poem"}
            >
              <Bookmark
                className={`w-4 h-4 ${isBookmarked ? "fill-current" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={() => onOpenQuoteCard(poem, focusedStanza)}
              className="p-1.5 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              title="Create quote card"
              aria-label="Create shareable quote card"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/25 hover:border-[#DFA69E] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:hover:border-[#9A5B58] light:hover:text-[#9A5B58] transition-colors cursor-pointer"
              aria-label="Close poem reader"
            >
              Close
            </button>
          </div>
        </div>

        {/* Sub-bar: Mode Tabs + Recite */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(
              [
                ["poem", "Poem"],
                ["notes", "Margin Note"],
                ["whispers", `Whispers (${whispers.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-2.5 py-1 text-[11px] font-sans tracking-wider uppercase cursor-pointer transition-colors ${
                  tab === id
                    ? "bg-[#DFA69E] text-[#0E090B] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                    : "text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleRecitation}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans tracking-wider uppercase border cursor-pointer transition-colors ${
              isReciting
                ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                : "border-[#DFA69E]/25 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
            }`}
            title="Listen to spoken recitation"
          >
            {isReciting ? (
              <>
                <Pause className="w-3 h-3" /> Pause
              </>
            ) : (
              <>
                <Play className="w-3 h-3" /> Recite
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tab Body */}
      {tab === "poem" && (
        <>
          {/* Typography & Focus Bar */}
          <div className="px-5 py-2 border-b border-[#DFA69E]/12 light:border-[#8A5C5A]/12 flex items-center justify-between gap-2 text-[11px] font-sans text-[#CBB3AC] light:text-[#5D4F52]">
            <div className="flex items-center gap-1">
              {(["sm", "md", "lg"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontSize(sz)}
                  className={`px-1.5 py-0.5 uppercase border cursor-pointer ${
                    fontSize === sz
                      ? "border-[#DFA69E] text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                      : "border-transparent hover:text-[#DFA69E]"
                  }`}
                >
                  {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                </button>
              ))}
              <span className="mx-1 opacity-40">|</span>
              <button
                type="button"
                onClick={() =>
                  setLineSpacing((s) => (s === "airy" ? "snug" : "airy"))
                }
                className="px-1.5 py-0.5 uppercase hover:text-[#DFA69E] cursor-pointer"
              >
                {lineSpacing === "airy" ? "Airy" : "Snug"}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setFocusMode((f) => !f)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 uppercase border cursor-pointer ${
                focusMode
                  ? "border-[#DFA69E] text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                  : "border-[#DFA69E]/20 light:border-[#8A5C5A]/20"
              }`}
            >
              <Eye className="w-3 h-3" />
              Focus Stanza
            </button>
          </div>

          <div className="px-5 py-5 overflow-y-auto flex-1 space-y-6">
            <p className="font-heading italic text-base text-[#CBB3AC] light:text-[#5D4F52]">
              {poem.dedication}
            </p>
            <div className="space-y-5">
              {poem.stanzas.map((stanza, sIdx) => {
                const isActive =
                  recitingStanza === sIdx ||
                  (focusMode && focusedStanza === sIdx);
                const dimmed =
                  (focusMode && focusedStanza !== sIdx) ||
                  (recitingStanza !== null && recitingStanza !== sIdx);

                return (
                  <div
                    key={sIdx}
                    onClick={() => setFocusedStanza(sIdx)}
                    className={`group relative transition-opacity duration-200 cursor-pointer space-y-1 ${
                      dimmed ? "opacity-30 hover:opacity-75" : "opacity-100"
                    } ${
                      isActive && recitingStanza === sIdx
                        ? "pl-3 border-l border-[#DFA69E] light:border-[#9A5B58]"
                        : ""
                    }`}
                  >
                    {stanza.map((line, lIdx) => (
                      <p
                        key={lIdx}
                        className={`font-heading ${textSizeClass} ${leadingClass}`}
                      >
                        {line}
                      </p>
                    ))}
                    <div className="pt-1 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-sans uppercase tracking-wider text-[#CBB3AC] light:text-[#5D4F52]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSaveStanza(poem, stanza);
                        }}
                        className="hover:text-[#DFA69E] light:hover:text-[#9A5B58] cursor-pointer"
                      >
                        Save Lines
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenQuoteCard(poem, sIdx);
                        }}
                        className="hover:text-[#DFA69E] light:hover:text-[#9A5B58] cursor-pointer"
                      >
                        Share Card
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quiet Emotional Resonance Bar */}
            <div className="pt-4 border-t border-[#DFA69E]/15 light:border-[#8A5C5A]/15 space-y-2">
              <p className="font-sans text-[11px] tracking-[0.18em] uppercase text-[#CBB3AC] light:text-[#5D4F52]">
                Quiet Resonance
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["stayed", "This stayed with me", resonances.stayed],
                    ["midnight", "Read at 2 AM", resonances.midnight],
                    ["needed", "Needed these words", resonances.needed],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onReact(poem.id, key)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans border border-[#DFA69E]/22 hover:border-[#DFA69E] text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/22 light:text-[#5D4F52] light:hover:border-[#9A5B58] light:hover:text-[#9A5B58] cursor-pointer transition-colors"
                  >
                    <Heart className="w-3 h-3" />
                    <span>{label}</span>
                    <span className="font-mono tabular-nums text-[#DFA69E] light:text-[#9A5B58]">
                      {count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {tab === "notes" && (
        <div className="px-5 py-5 overflow-y-auto flex-1 space-y-5">
          <div className="text-xs font-sans tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58]">
            {poem.volume} &middot; {poem.writtenDate}
          </div>
          <div>
            <h3 className="font-heading text-2xl mb-2">Author&apos;s Margin Note</h3>
            <p className="font-sans text-sm leading-relaxed text-[#CBB3AC] light:text-[#5D4F52]">
              {poem.marginNote ||
                "Written in solitude and kept intact inside the sanctuary archive."}
            </p>
          </div>
          <div className="pt-4 border-t border-[#DFA69E]/15 light:border-[#8A5C5A]/15 space-y-2">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#DFA69E] light:text-[#9A5B58]">
              <Volume2 className="w-3.5 h-3.5" />
              <span>Atmosphere &amp; Recitation</span>
            </div>
            <p className="font-sans text-xs text-[#CBB3AC] light:text-[#5D4F52]">
              3D Sanctuary Mood:{" "}
              <strong className="font-medium capitalize">
                {poem.moodEffect}
              </strong>
              . Click Recite above for synchronized stanza-by-stanza spoken
              reading.
            </p>
          </div>
        </div>
      )}

      {tab === "whispers" && (
        <div className="px-5 py-4 overflow-y-auto flex-1 space-y-4">
          <form onSubmit={(e) => void handleWhisperSubmit(e)} className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58]">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Leave a Whisper</span>
            </div>
            <input
              type="text"
              value={whisperName}
              onChange={(e) => setWhisperName(e.target.value)}
              placeholder="Your name or Anonymous"
              maxLength={48}
              className="w-full px-3 py-1.5 text-xs bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white/70 light:border-[#8A5C5A]/25 light:text-[#1C1618]"
            />
            <textarea
              value={whisperMsg}
              onChange={(e) => setWhisperMsg(e.target.value)}
              placeholder="Share a quiet reflection on these lines..."
              maxLength={200}
              rows={2}
              className="w-full px-3 py-2 text-xs bg-black/25 border border-[#DFA69E]/25 text-[#F3E1D3] light:bg-white/70 light:border-[#8A5C5A]/25 light:text-[#1C1618] resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <select
                value={whisperTag}
                onChange={(e) => setWhisperTag(e.target.value)}
                className="px-2 py-1 text-[11px] bg-[#161013] border border-[#DFA69E]/25 text-[#CBB3AC] light:bg-white light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
              >
                <option value="This stayed with me">This stayed with me</option>
                <option value="Read at 2 AM">Read at 2 AM</option>
                <option value="Needed these words">Needed these words</option>
              </select>
              <button
                type="submit"
                disabled={submittingWhisper || !whisperMsg.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="w-3 h-3" />
                {submittingWhisper ? "Leaving..." : "Leave Whisper"}
              </button>
            </div>
          </form>

          <div className="pt-3 border-t border-[#DFA69E]/15 light:border-[#8A5C5A]/15 space-y-3">
            {whispers.length === 0 ? (
              <p className="text-xs text-[#CBB3AC] light:text-[#5D4F52]">
                No whispers left on this folio yet. Be the first to leave a quiet line.
              </p>
            ) : (
              whispers.map((w) => (
                <div
                  key={w.id}
                  className="py-2.5 border-b border-[#DFA69E]/10 light:border-[#8A5C5A]/10 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#CBB3AC] light:text-[#5D4F52]">
                    <span className="text-[#DFA69E] light:text-[#9A5B58] font-medium">
                      {w.authorName}
                    </span>
                    <span>{w.resonanceTag}</span>
                  </div>
                  <p className="font-heading italic text-base leading-snug">
                    “{w.message}”
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Footer Navigation */}
      <div className="px-5 py-3 border-t border-[#DFA69E]/18 light:border-[#8A5C5A]/18 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectPoem(prevPoem)}
          className="text-xs font-sans tracking-wider uppercase text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52] light:hover:text-[#9A5B58] transition-colors cursor-pointer"
        >
          &larr; {prevPoem.number}. Previous
        </button>
        <button
          type="button"
          onClick={() => onSelectPoem(nextPoem)}
          className="text-xs font-sans tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58] hover:underline underline-offset-4 transition-colors cursor-pointer"
        >
          {nextPoem.number}. Next &rarr;
        </button>
      </div>
    </aside>
  );
};
