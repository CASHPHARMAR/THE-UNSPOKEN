import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Bookmark,
  Eye,
  Heart,
  Highlighter,
  Languages,
  Mail,
  MessageSquare,
  Pause,
  Play,
  Printer,
  Share2,
  Sparkles,
  Volume2,
} from "lucide-react";
import type {
  PoemItem,
  PoemResonanceCounts,
  WhisperItem,
} from "../data/poems";
import { PdfPoemViewer } from "./PdfPoemViewer";

export interface LineHighlight {
  poemId: string;
  key: string; // `${stanzaIdx}:${lineIdx}`
  line: string;
  note?: string;
}

interface PoemReaderDrawerProps {
  poem: PoemItem | null;
  poems: PoemItem[];
  isBookmarked: boolean;
  highlights: LineHighlight[];
  whispers: WhisperItem[];
  resonances: PoemResonanceCounts;
  onClose: () => void;
  onSelectPoem: (poem: PoemItem) => void;
  onToggleBookmark: (poemId: string) => void;
  onToggleLineHighlight: (poemId: string, key: string, line: string, note?: string) => void;
  onSaveStanza: (poem: PoemItem, lines: string[]) => void;
  onOpenQuoteCard: (poem: PoemItem, stanzaIdx: number) => void;
  onOpenGiftModal: (poem: PoemItem) => void;
  onPrintChapbook: (poemsToPrint: PoemItem[]) => void;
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
  highlights,
  whispers,
  resonances,
  onClose,
  onSelectPoem,
  onToggleBookmark,
  onToggleLineHighlight,
  onSaveStanza,
  onOpenQuoteCard,
  onOpenGiftModal,
  onPrintChapbook,
  onLeaveWhisper,
  onReact,
}) => {
  const [tab, setTab] = useState<"poem" | "notes" | "whispers">("poem");
  const [readMode, setReadMode] = useState<"self" | "aloud">("self");
  const [selfFormat, setSelfFormat] = useState<"pdf" | "verse">("pdf");
  const [fontSize, setFontSize] = useState<"sm" | "md" | "lg">("md");
  const [lineSpacing, setLineSpacing] = useState<"snug" | "airy">("airy");
  const [focusMode, setFocusMode] = useState(false);
  const [focusedStanza, setFocusedStanza] = useState(0);
  const [inkReveal, setInkReveal] = useState(false);
  const [revealedCount, setRevealedCount] = useState(999);
  const [showTranslation, setShowTranslation] = useState(false);
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [countdownNow, setCountdownNow] = useState(() => Date.now());

  // 3-Voice Recitation state (uses extracted PDF stanzas via Web Speech API)
  const [voiceId, setVoiceId] = useState<"whisper" | "baritone" | "storyteller">(
    "whisper"
  );
  const [systemVoices, setSystemVoices] = useState<SpeechSynthesisVoice[]>([]);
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
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setSystemVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  useEffect(() => {
    setFocusedStanza(0);
    setReadMode("self");
    setSelfFormat(poem?.pdfUrl ? "pdf" : "verse");
    setShowTranslation(false);
    setEditingNoteKey(null);
    stopRecitation();
    return () => {
      stopRecitation();
    };
  }, [poem?.id, poem?.pdfUrl]);

  useEffect(() => {
    if (!inkReveal || !poem) {
      setRevealedCount(999);
      return;
    }
    const totalLines = poem.stanzas.flat().length;
    setRevealedCount(1);
    const id = window.setInterval(() => {
      setRevealedCount((c) => {
        if (c >= totalLines) {
          window.clearInterval(id);
          return totalLines;
        }
        return c + 1;
      });
    }, 680);
    return () => window.clearInterval(id);
  }, [inkReveal, poem]);

  // Scheduled release ticker when applicable
  const publishAtMs = poem?.publishAt ? Date.parse(poem.publishAt) : NaN;
  const isScheduledLocked = !Number.isNaN(publishAtMs) && publishAtMs > countdownNow;

  useEffect(() => {
    if (!isScheduledLocked) return;
    const t = window.setInterval(() => setCountdownNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [isScheduledLocked]);

  useEffect(() => {
    if (!poem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [poem, onClose]);

  const activeStanzas = useMemo(() => {
    if (!poem) return [];
    if (showTranslation && poem.translationStanzas?.length) {
      return poem.translationStanzas;
    }
    return poem.stanzas;
  }, [poem, showTranslation]);

  if (!poem) return null;

  const currentIdx = Math.max(
    0,
    poems.findIndex((p) => p.id === poem.id)
  );
  const prevPoem = poems[(currentIdx - 1 + poems.length) % poems.length] ?? poem;
  const nextPoem = poems[(currentIdx + 1) % poems.length] ?? poem;

  const voiceProfiles = [
    {
      id: "whisper" as const,
      label: "Midnight Whisper",
      hint: "Soft & Intimate",
      rate: 0.84,
      pitch: 1.06,
      prefer: ["samantha", "aria", "jenny", "karen", "victoria", "natural", "female"],
    },
    {
      id: "baritone" as const,
      label: "Velvet Baritone",
      hint: "Deep & Slow",
      rate: 0.78,
      pitch: 0.8,
      prefer: ["daniel", "guy", "andrew", "david", "alex", "ryan", "male"],
    },
    {
      id: "storyteller" as const,
      label: "Classic Storyteller",
      hint: "Warm & Cadenced",
      rate: 0.92,
      pitch: 0.95,
      prefer: ["moira", "olivia", "serena", "libby", "ava", "fiona", "uk"],
    },
  ];

  const pickSystemVoice = (profileId: "whisper" | "baritone" | "storyteller") => {
    const english = systemVoices.filter((v) =>
      v.lang.toLowerCase().startsWith("en")
    );
    const pool = english.length > 0 ? english : systemVoices;
    if (pool.length === 0) return null;

    const profile =
      voiceProfiles.find((p) => p.id === profileId) ?? voiceProfiles[0];
    for (const kw of profile.prefer) {
      const match = pool.find((v) => v.name.toLowerCase().includes(kw));
      if (match) return match;
    }

    const fallbackIdx =
      profileId === "whisper" ? 0 : profileId === "baritone" ? 1 : 2;
    return pool[fallbackIdx % pool.length] ?? pool[0];
  };

  const startRecitation = (
    overrideVoiceId?: "whisper" | "baritone" | "storyteller",
    startIdx = 0
  ) => {
    const activeProfileId = overrideVoiceId ?? voiceId;
    const profile =
      voiceProfiles.find((p) => p.id === activeProfileId) ?? voiceProfiles[0];
    setReadMode("aloud");

    if (poem.audioUrl && !overrideVoiceId) {
      if (isReciting) return;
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

    const selectedTtsVoice = pickSystemVoice(activeProfileId);

    const speakStanza = (idx: number) => {
      if (reciteStopRef.current || idx >= activeStanzas.length) {
        setIsReciting(false);
        setRecitingStanza(null);
        return;
      }
      setRecitingStanza(idx);
      setFocusedStanza(idx);
      const utterance = new SpeechSynthesisUtterance(
        activeStanzas[idx].join(". ")
      );
      if (selectedTtsVoice) {
        utterance.voice = selectedTtsVoice;
      }
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;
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

    speakStanza(startIdx);
  };

  const handleSelectVoice = (nextVoice: "whisper" | "baritone" | "storyteller") => {
    setVoiceId(nextVoice);
    if (isReciting) {
      startRecitation(nextVoice, recitingStanza ?? focusedStanza);
    } else {
      startRecitation(nextVoice, focusedStanza);
    }
  };

  const handleSelectSelfRead = () => {
    setReadMode("self");
    stopRecitation();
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

  const layoutClass =
    poem.layoutStyle === "centered"
      ? "text-center"
      : poem.layoutStyle === "prose"
      ? "text-left max-w-prose"
      : "";

  const formatCountdown = (ms: number) => {
    const secs = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    return `${hrs}h ${String(mins).padStart(2, "0")}m ${String(rem).padStart(2, "0")}s`;
  };

  let runningLineIdx = 0;

  return (
    <aside
      className="fixed top-20 right-4 sm:right-8 bottom-28 w-[min(490px,calc(100vw-2rem))] z-30 border flex flex-col justify-between overflow-hidden shadow-2xl bg-[#0F0A0C]/96 border-[#DFA69E]/26 text-[#F3E1D3] light:bg-[#FBF7F2]/96 light:border-[#8A5C5A]/26 light:text-[#1C1618]"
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
              {showTranslation && poem.translationTitle
                ? poem.translationTitle
                : poem.title}
            </h2>

            {/* Calligraphic Audio Waveform while Read Aloud is active */}
            {isReciting && (
              <div
                className="mt-1.5 flex items-center gap-1 h-4"
                aria-label="Spoken recitation waveform"
              >
                {[0.4, 0.85, 0.55, 1, 0.65, 0.9, 0.45, 0.75, 0.5].map(
                  (h, i) => (
                    <span
                      key={i}
                      className="w-0.5 bg-[#DFA69E] light:bg-[#9A5B58] transition-all duration-300"
                      style={{
                        height: `${Math.round(h * 14)}px`,
                        animation: `waveformPulse ${0.8 + (i % 4) * 0.18}s ease-in-out infinite alternate`,
                        animationDelay: `${i * 0.08}s`,
                      }}
                    />
                  )
                )}
                <span className="ml-2 font-sans text-[11px] tracking-wider uppercase text-[#DFA69E] light:text-[#9A5B58]">
                  Reading Aloud
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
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
              onClick={() => onOpenGiftModal(poem)}
              className="p-1.5 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              title="Gift sealed poem link"
              aria-label="Gift sealed poem link"
            >
              <Mail className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenQuoteCard(poem, focusedStanza)}
              className="p-1.5 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              title="Create quote card"
              aria-label="Create quote card"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onPrintChapbook([poem])}
              className="p-1.5 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              title="Print A5 Chapbook PDF"
              aria-label="Print chapbook PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/25 hover:border-[#DFA69E] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:hover:border-[#9A5B58] light:hover:text-[#9A5B58] transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Reading Choice: Read Yourself vs Read Aloud + 3 Voice Selector */}
        {!isScheduledLocked && (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleSelectSelfRead}
                className={`py-1.5 px-3 text-xs font-sans tracking-wider uppercase border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  readMode === "self"
                    ? "border-[#DFA69E] bg-[#DFA69E] text-[#0E090B] font-semibold light:border-[#9A5B58] light:bg-[#9A5B58] light:text-[#FBF7F2]"
                    : "border-[#DFA69E]/25 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Read Yourself {poem.pdfUrl ? "(PDF)" : ""}
              </button>
              <button
                type="button"
                onClick={() =>
                  isReciting ? stopRecitation() : startRecitation()
                }
                className={`py-1.5 px-3 text-xs font-sans tracking-wider uppercase border flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  isReciting || readMode === "aloud"
                    ? "border-[#DFA69E] bg-[#DFA69E]/20 text-[#DFA69E] font-semibold light:border-[#9A5B58] light:bg-[#9A5B58]/15 light:text-[#9A5B58]"
                    : "border-[#DFA69E]/25 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                }`}
              >
                {isReciting ? (
                  <>
                    <Pause className="w-3.5 h-3.5" /> Pause Reading
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" /> Read Aloud
                  </>
                )}
              </button>
            </div>

            {/* 3 Selectable Read-Aloud Voices */}
            <div className="grid grid-cols-3 gap-1">
              {voiceProfiles.map((vp) => {
                const selected = voiceId === vp.id;
                return (
                  <button
                    key={vp.id}
                    type="button"
                    onClick={() => handleSelectVoice(vp.id)}
                    className={`px-2 py-1.5 border text-left transition-colors cursor-pointer ${
                      selected
                        ? "border-[#DFA69E] bg-[#DFA69E]/15 text-[#F3E1D3] light:border-[#9A5B58] light:bg-[#9A5B58]/12 light:text-[#1C1618]"
                        : "border-[#DFA69E]/18 text-[#CBB3AC] hover:border-[#DFA69E]/45 light:border-[#8A5C5A]/20 light:text-[#5D4F52]"
                    }`}
                  >
                    <div className="font-sans text-[10px] font-semibold uppercase tracking-wider truncate text-[#DFA69E] light:text-[#9A5B58]">
                      {vp.label}
                    </div>
                    <div className="font-sans text-[10px] opacity-80 truncate">
                      {vp.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Sub-bar: Mode Tabs */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(
              [
                ["poem", poem.pdfUrl ? "Manuscript" : "Poem"],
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
                    ? "bg-[#DFA69E]/20 text-[#DFA69E] border border-[#DFA69E]/40 font-semibold light:bg-[#9A5B58]/15 light:text-[#9A5B58] light:border-[#9A5B58]/40"
                    : "text-[#CBB3AC] hover:text-[#DFA69E] light:text-[#5D4F52]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {poem.pdfUrl && tab === "poem" && (
            <div className="flex items-center gap-1 text-[11px] font-sans">
              <button
                type="button"
                onClick={() => setSelfFormat("pdf")}
                className={`px-2 py-0.5 uppercase border cursor-pointer ${
                  selfFormat === "pdf"
                    ? "border-[#DFA69E] text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                    : "border-transparent text-[#CBB3AC] light:text-[#5D4F52]"
                }`}
              >
                PDF
              </button>
              <button
                type="button"
                onClick={() => setSelfFormat("verse")}
                className={`px-2 py-0.5 uppercase border cursor-pointer ${
                  selfFormat === "verse"
                    ? "border-[#DFA69E] text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                    : "border-transparent text-[#CBB3AC] light:text-[#5D4F52]"
                }`}
              >
                Text
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Scheduled Midnight Release Lock Screen */}
      {isScheduledLocked ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center space-y-3">
          <span className="font-sans text-xs tracking-[0.22em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
            Scheduled Midnight Release
          </span>
          <h3 className="font-heading text-3xl">Unlocks Soon</h3>
          <p className="font-mono tabular-nums text-xl text-[#DFA69E] light:text-[#9A5B58]">
            {formatCountdown(publishAtMs - countdownNow)}
          </p>
          <p className="font-sans text-xs text-[#CBB3AC] light:text-[#5D4F52] max-w-xs">
            This piece is sealed in the sanctuary until its scheduled release hour.
          </p>
        </div>
      ) : (
        <>
          {tab === "poem" && poem.pdfUrl && selfFormat === "pdf" && (
            <div className="flex-1 overflow-hidden flex flex-col">
              {recitingStanza !== null && activeStanzas[recitingStanza] && (
                <div className="px-4 py-2.5 border-b border-[#DFA69E]/20 bg-[#DFA69E]/10 light:border-[#8A5C5A]/20 light:bg-[#9A5B58]/10 text-xs font-heading italic leading-snug">
                  {activeStanzas[recitingStanza].join(" · ")}
                </div>
              )}
              <PdfPoemViewer pdfUrl={poem.pdfUrl} title={poem.title} />
            </div>
          )}

          {tab === "poem" && (!poem.pdfUrl || selfFormat === "verse") && (
            <>
              {/* Typography, Ink Reveal, Translation & Focus Bar */}
              <div className="px-5 py-2 border-b border-[#DFA69E]/12 light:border-[#8A5C5A]/12 flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans text-[#CBB3AC] light:text-[#5D4F52]">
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

                <div className="flex items-center gap-1.5">
                  {poem.translationStanzas && poem.translationStanzas.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowTranslation((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 uppercase border cursor-pointer ${
                        showTranslation
                          ? "border-[#DFA69E] text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                          : "border-[#DFA69E]/20 light:border-[#8A5C5A]/20"
                      }`}
                    >
                      <Languages className="w-3 h-3" />
                      {showTranslation
                        ? "Original"
                        : poem.translationLanguage || "Translate"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setInkReveal((r) => !r)}
                    className={`px-2 py-0.5 uppercase border cursor-pointer ${
                      inkReveal
                        ? "border-[#DFA69E] text-[#DFA69E] light:border-[#9A5B58] light:text-[#9A5B58]"
                        : "border-[#DFA69E]/20 light:border-[#8A5C5A]/20"
                    }`}
                  >
                    Ink Reveal
                  </button>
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
                    Focus
                  </button>
                </div>
              </div>

              <div className="px-5 py-5 overflow-y-auto flex-1 space-y-6">
                {poem.coverImageUrl && (
                  <img
                    src={poem.coverImageUrl}
                    alt={`${poem.title} artwork`}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover border border-[#DFA69E]/20 light:border-[#8A5C5A]/20"
                  />
                )}
                <p className="font-heading italic text-base text-[#CBB3AC] light:text-[#5D4F52]">
                  {poem.dedication}
                </p>
                <div className={`space-y-5 ${layoutClass}`}>
                  {activeStanzas.map((stanza, sIdx) => {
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
                        className={`group relative transition-opacity duration-300 cursor-pointer space-y-1 ${
                          dimmed ? "opacity-30 hover:opacity-75" : "opacity-100"
                        } ${
                          isActive && recitingStanza === sIdx
                            ? "pl-3 border-l border-[#DFA69E] light:border-[#9A5B58]"
                            : ""
                        }`}
                      >
                        {stanza.map((line, lIdx) => {
                          const globalIdx = runningLineIdx++;
                          const visibleByInk = !inkReveal || globalIdx < revealedCount;
                          const hKey = `${sIdx}:${lIdx}`;
                          const existingHighlight = highlights.find(
                            (h) => h.poemId === poem.id && h.key === hKey
                          );
                          const staggerPad =
                            poem.layoutStyle === "staggered" && lIdx % 2 === 1
                              ? "pl-6"
                              : "";

                          return (
                            <div key={lIdx} className={staggerPad}>
                              <p
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleLineHighlight(poem.id, hKey, line);
                                }}
                                title="Tap line to highlight"
                                className={`font-heading ${textSizeClass} ${leadingClass} transition-opacity duration-500 ${
                                  visibleByInk ? "opacity-100" : "opacity-0"
                                } ${
                                  existingHighlight
                                    ? "bg-[#DFA69E]/20 text-[#F3E1D3] px-1 -mx-1 light:bg-[#9A5B58]/15 light:text-[#1C1618]"
                                    : "hover:text-[#DFA69E] light:hover:text-[#9A5B58]"
                                }`}
                              >
                                {line}
                              </p>
                              {existingHighlight && (
                                <div className="mt-1 mb-2 text-[11px] font-sans text-[#DFA69E] light:text-[#9A5B58] flex items-center gap-2">
                                  <Highlighter className="w-3 h-3 shrink-0" />
                                  {editingNoteKey === hKey ? (
                                    <form
                                      className="flex-1 flex gap-1.5"
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        onToggleLineHighlight(
                                          poem.id,
                                          hKey,
                                          line,
                                          noteDraft
                                        );
                                        setEditingNoteKey(null);
                                      }}
                                    >
                                      <input
                                        type="text"
                                        value={noteDraft}
                                        onChange={(e) => setNoteDraft(e.target.value)}
                                        placeholder="Private margin note..."
                                        className="flex-1 px-2 py-0.5 bg-black/30 border border-[#DFA69E]/30 text-[#F3E1D3] light:bg-white light:text-[#1C1618]"
                                        autoFocus
                                      />
                                      <button
                                        type="submit"
                                        className="px-2 py-0.5 bg-[#DFA69E] text-[#0E090B] uppercase cursor-pointer"
                                      >
                                        Save
                                      </button>
                                    </form>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingNoteKey(hKey);
                                        setNoteDraft(existingHighlight.note || "");
                                      }}
                                      className="italic hover:underline cursor-pointer"
                                    >
                                      {existingHighlight.note || "+ Add private note"}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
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
                <h3 className="font-heading text-2xl mb-2">
                  Author&apos;s Margin Note
                </h3>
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
                  . Choose <strong>Read Aloud</strong> above to hear this manuscript
                  read stanza by stanza.
                </p>
              </div>
            </div>
          )}

          {tab === "whispers" && (
            <div className="px-5 py-4 overflow-y-auto flex-1 space-y-4">
              <form
                onSubmit={(e) => void handleWhisperSubmit(e)}
                className="space-y-2.5"
              >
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
                    <option value="This stayed with me">
                      This stayed with me
                    </option>
                    <option value="Read at 2 AM">Read at 2 AM</option>
                    <option value="Needed these words">
                      Needed these words
                    </option>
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
                    No whispers left on this folio yet. Be the first to leave a
                    quiet line.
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
        </>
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
