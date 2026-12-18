import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Clock,
  Eye,
  Feather,
  Flame,
  Heart,
  Highlighter,
  Languages,
  Lock,
  Mail,
  MessageSquare,
  Pause,
  Play,
  Share2,
  Shield,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  READER_PAPER_THEMES,
  type ListenerNoteItem,
  type PoemItem,
  type PoemResonanceCounts,
  type ReaderPaperTheme,
  type WhisperItem,
} from "../data/poems";
import { PdfPoemViewer } from "./PdfPoemViewer";
import { soundscape } from "../audio/SoundscapeEngine";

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
  listenerNotes: ListenerNoteItem[];
  resonances: PoemResonanceCounts;
  previewToken?: string | null;
  onClose: () => void;
  onSelectPoem: (poem: PoemItem) => void;
  onToggleBookmark: (poemId: string) => void;
  onToggleLineHighlight: (poemId: string, key: string, line: string, note?: string) => void;
  onSaveStanza: (poem: PoemItem, lines: string[]) => void;
  onOpenQuoteCard: (poem: PoemItem, stanzaIdx: number) => void;
  onOpenGiftModal: (poem: PoemItem) => void;
  onLeaveWhisper: (
    poemId: string,
    authorName: string,
    message: string,
    resonanceTag: string
  ) => Promise<void>;
  onLeaveListenerNote: (
    poemId: string,
    authorName: string,
    voiceUsed: string,
    note: string
  ) => Promise<void>;
  onVoicePlay?: (poemId: string, voiceKey: "whisper" | "baritone" | "storyteller") => void;
  onReact: (poemId: string, kind: keyof PoemResonanceCounts) => void;
}

export const PoemReaderDrawer: React.FC<PoemReaderDrawerProps> = ({
  poem,
  poems,
  isBookmarked,
  highlights,
  whispers,
  listenerNotes,
  resonances,
  previewToken,
  onClose,
  onSelectPoem,
  onToggleBookmark,
  onToggleLineHighlight,
  onSaveStanza,
  onOpenQuoteCard,
  onOpenGiftModal,
  onLeaveWhisper,
  onLeaveListenerNote,
  onVoicePlay,
  onReact,
}) => {
  const [tab, setTab] = useState<"poem" | "notes" | "listener" | "whispers">("poem");
  const [readMode, setReadMode] = useState<"self" | "aloud">("self");
  const [selfFormat, setSelfFormat] = useState<"pdf" | "verse">("pdf");
  const [paperTheme, setPaperTheme] = useState<ReaderPaperTheme>("obsidian");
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
  const [screenShielded, setScreenShielded] = useState(false);
  const [privateJournal, setPrivateJournal] = useState("");

  // Burn-After-Reading ephemeral confession box (never saved anywhere)
  const [burnDraft, setBurnDraft] = useState("");
  const [burning, setBurning] = useState(false);
  const [burnedNotice, setBurnedNotice] = useState(false);

  // 3-Voice Recitation + Room Acoustics + Tempo + Sleep Timer
  const [voiceId, setVoiceId] = useState<"whisper" | "baritone" | "storyteller">(
    "whisper"
  );
  const [roomProfile, setRoomProfile] = useState<"close" | "cathedral" | "radio">("close");
  const [voiceTempo, setVoiceTempo] = useState(1.0);
  const [sleepMinutes, setSleepMinutes] = useState<0 | 10 | 20 | 30>(0);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [justFinishedListening, setJustFinishedListening] = useState(false);
  const [systemVoices, setSystemVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isReciting, setIsReciting] = useState(false);
  const [recitingStanza, setRecitingStanza] = useState<number | null>(null);
  const [inBreathPause, setInBreathPause] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const reciteStopRef = useRef(false);
  const breathTimerRef = useRef<number | null>(null);

  // Post-Listen Reader Note state
  const [listenerName, setListenerName] = useState("");
  const [listenerNoteDraft, setListenerNoteDraft] = useState("");
  const [submittingListenerNote, setSubmittingListenerNote] = useState(false);
  const [listenerNoteSavedMsg, setListenerNoteSavedMsg] = useState(false);

  // Whisper composer state
  const [whisperName, setWhisperName] = useState("");
  const [whisperMsg, setWhisperMsg] = useState("");
  const [whisperTag, setWhisperTag] = useState("This stayed with me");
  const [submittingWhisper, setSubmittingWhisper] = useState(false);

  // Mobile swipe gesture state
  const touchStartX = useRef<number | null>(null);

  const stopRecitation = () => {
    reciteStopRef.current = true;
    if (breathTimerRef.current !== null) {
      window.clearTimeout(breathTimerRef.current);
      breathTimerRef.current = null;
    }
    setIsReciting(false);
    setRecitingStanza(null);
    setInBreathPause(false);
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
    setBurnDraft("");
    setBurning(false);
    setBurnedNotice(false);
    setJustFinishedListening(false);
    setListenerNoteSavedMsg(false);
    if (poem) {
      try {
        setPrivateJournal(
          window.localStorage.getItem(`unspoken-private-journal-${poem.id}`) || ""
        );
      } catch {
        setPrivateJournal("");
      }
    }
    stopRecitation();
    return () => {
      stopRecitation();
    };
  }, [poem?.id, poem?.pdfUrl]);

  // Anti-Screenshot & Focus Blur Shield
  useEffect(() => {
    if (!poem) return;
    const onBlurOrHide = () => {
      if (document.hidden || !document.hasFocus()) {
        setScreenShielded(true);
      }
    };
    const onKeyCapture = (e: KeyboardEvent) => {
      if (
        e.key === "PrintScreen" ||
        ((e.metaKey || e.ctrlKey) &&
          (e.key.toLowerCase() === "p" ||
            e.key.toLowerCase() === "s" ||
            (e.shiftKey && ["3", "4", "5", "s"].includes(e.key.toLowerCase()))))
      ) {
        e.preventDefault();
        setScreenShielded(true);
      }
    };
    window.addEventListener("blur", onBlurOrHide);
    document.addEventListener("visibilitychange", onBlurOrHide);
    window.addEventListener("keydown", onKeyCapture);
    return () => {
      window.removeEventListener("blur", onBlurOrHide);
      document.removeEventListener("visibilitychange", onBlurOrHide);
      window.removeEventListener("keydown", onKeyCapture);
    };
  }, [poem]);

  // Sleep timer countdown & soft fade-out
  useEffect(() => {
    if (!sleepEndsAt) return;
    const t = window.setInterval(() => {
      if (Date.now() >= sleepEndsAt) {
        stopRecitation();
        soundscape.fadeOutForSleep();
        setSleepEndsAt(null);
        setSleepMinutes(0);
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [sleepEndsAt]);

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

  const publishAtMs = poem?.publishAt ? Date.parse(poem.publishAt) : NaN;
  const isSecretUnlocked =
    Boolean(poem?.previewSecret) && previewToken === poem?.previewSecret;
  const isScheduledLocked =
    !isSecretUnlocked && !Number.isNaN(publishAtMs) && publishAtMs > countdownNow;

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

  const sequelPoem = useMemo(() => {
    if (!poem?.nextPoemId) return null;
    return poems.find((p) => p.id === poem.nextPoemId) ?? null;
  }, [poem?.nextPoemId, poems]);

  // Suggestion #7: Auto-turn PDF pages in sync with reciting stanza
  const controlledPdfPage = useMemo(() => {
    if (recitingStanza === null || !poem) return null;
    if (poem.stanzaPageMap && poem.stanzaPageMap[recitingStanza]) {
      return poem.stanzaPageMap[recitingStanza];
    }
    return Math.max(1, Math.floor(recitingStanza / 3) + 1);
  }, [recitingStanza, poem]);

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
    setJustFinishedListening(false);
    onVoicePlay?.(poem.id, activeProfileId);

    if (poem.audioUrl && !overrideVoiceId) {
      if (isReciting) return;
      if (!audioRef.current) {
        audioRef.current = new Audio(poem.audioUrl);
        audioRef.current.onended = () => {
          setIsReciting(false);
          setJustFinishedListening(true);
        };
      } else if (audioRef.current.src !== poem.audioUrl) {
        audioRef.current.src = poem.audioUrl;
      }
      audioRef.current.playbackRate = voiceTempo;
      setIsReciting(true);
      void audioRef.current.play();
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    reciteStopRef.current = false;
    setIsReciting(true);
    window.speechSynthesis.cancel();

    const selectedTtsVoice = pickSystemVoice(activeProfileId);
    const roomRateMult = roomProfile === "cathedral" ? 0.92 : roomProfile === "radio" ? 1.02 : 1;
    const roomPitchMult = roomProfile === "cathedral" ? 0.94 : roomProfile === "radio" ? 0.98 : 1;
    const pauseMs = roomProfile === "cathedral" ? 560 : roomProfile === "radio" ? 260 : 340;

    const speakStanza = (idx: number) => {
      if (reciteStopRef.current) {
        setIsReciting(false);
        setRecitingStanza(null);
        setInBreathPause(false);
        return;
      }
      if (idx >= activeStanzas.length) {
        setIsReciting(false);
        setRecitingStanza(null);
        setInBreathPause(false);
        setJustFinishedListening(true);
        return;
      }
      setInBreathPause(false);
      setRecitingStanza(idx);
      setFocusedStanza(idx);
      const phrased = activeStanzas[idx]
        .join(" ... ")
        .replace(/—/g, ", ... ");
      const utterance = new SpeechSynthesisUtterance(phrased);
      if (selectedTtsVoice) {
        utterance.voice = selectedTtsVoice;
      }
      utterance.rate = Number((profile.rate * voiceTempo * roomRateMult).toFixed(2));
      utterance.pitch = Number((profile.pitch * roomPitchMult).toFixed(2));
      utterance.onend = () => {
        if (!reciteStopRef.current) {
          setInBreathPause(true);
          breathTimerRef.current = window.setTimeout(() => {
            speakStanza(idx + 1);
          }, pauseMs);
        }
      };
      utterance.onerror = () => {
        setIsReciting(false);
        setRecitingStanza(null);
        setInBreathPause(false);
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

  const handleSelectSleepTimer = (mins: 0 | 10 | 20 | 30) => {
    setSleepMinutes(mins);
    setSleepEndsAt(mins > 0 ? Date.now() + mins * 60_000 : null);
  };

  const handleListenerNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listenerNoteDraft.trim() || submittingListenerNote) return;
    setSubmittingListenerNote(true);
    try {
      const voiceLabel =
        voiceProfiles.find((v) => v.id === voiceId)?.label ?? "Midnight Whisper";
      await onLeaveListenerNote(
        poem.id,
        listenerName.trim() || "Anonymous Listener",
        voiceLabel,
        listenerNoteDraft.trim()
      );
      setListenerNoteDraft("");
      setJustFinishedListening(false);
      setListenerNoteSavedMsg(true);
      setTab("listener");
      window.setTimeout(() => setListenerNoteSavedMsg(false), 3000);
    } finally {
      setSubmittingListenerNote(false);
    }
  };

  const handleReleaseToEmbers = (e: React.FormEvent) => {
    e.preventDefault();
    if (!burnDraft.trim() || burning) return;
    setBurning(true);
    window.setTimeout(() => {
      setBurnDraft("");
      setBurning(false);
      setBurnedNotice(true);
      window.setTimeout(() => setBurnedNotice(false), 2600);
    }, 850);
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

  const paper = READER_PAPER_THEMES[paperTheme];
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
      className="fixed top-20 right-4 sm:right-8 bottom-28 w-[min(500px,calc(100vw-2rem))] z-30 border flex flex-col justify-between overflow-hidden shadow-2xl transition-colors duration-300"
      style={{
        backgroundColor: paper.bg,
        borderColor: paper.border,
        color: paper.text,
      }}
      aria-label={`Reading ${poem.title}`}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        if (!target?.closest("input, textarea")) {
          e.preventDefault();
        }
      }}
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
      <div
        className="px-5 pt-4 pb-3 border-b"
        style={{ borderColor: paper.border }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div
              className="font-sans text-xs tracking-wider uppercase flex flex-wrap items-center gap-1.5"
              style={{ color: paper.muted }}
            >
              <span style={{ color: paper.accent }} className="font-medium">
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

            {/* Calligraphic Audio Waveform + Breath & Silence Pulse while Read Aloud is active */}
            {isReciting && (
              <div
                className="mt-1.5 flex items-center gap-1 h-4"
                aria-label="Spoken recitation waveform"
              >
                <span
                  className={`w-2 h-2 rounded-full mr-1 transition-all duration-500 ${
                    inBreathPause ? "scale-150 opacity-50" : "scale-100 opacity-100"
                  }`}
                  style={{ backgroundColor: paper.accent }}
                  title={inBreathPause ? "Breath pause" : "Reciting"}
                />
                {[0.4, 0.85, 0.55, 1, 0.65, 0.9, 0.45, 0.75, 0.5].map(
                  (h, i) => (
                    <span
                      key={i}
                      className="w-0.5 transition-all duration-300"
                      style={{
                        backgroundColor: paper.accent,
                        height: `${Math.round(h * 14)}px`,
                        animation: `waveformPulse ${0.8 + (i % 4) * 0.18}s ease-in-out infinite alternate`,
                        animationDelay: `${i * 0.08}s`,
                      }}
                    />
                  )
                )}
                <span
                  className="ml-2 font-sans text-[11px] tracking-wider uppercase"
                  style={{ color: paper.accent }}
                >
                  {inBreathPause ? "Pause..." : "Reading Aloud"}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmark(poem.id)}
              className="p-1.5 border cursor-pointer transition-colors"
              style={{
                borderColor: isBookmarked ? paper.accent : paper.border,
                color: isBookmarked ? paper.accent : paper.muted,
              }}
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
              className="p-1.5 border cursor-pointer"
              style={{ borderColor: paper.border, color: paper.muted }}
              title="Gift sealed poem link"
              aria-label="Gift sealed poem link"
            >
              <Mail className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onOpenQuoteCard(poem, focusedStanza)}
              className="p-1.5 border cursor-pointer"
              style={{ borderColor: paper.border, color: paper.muted }}
              title="In-site quote frame"
              aria-label="Open in-site quote frame"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 text-xs font-sans tracking-wider uppercase border cursor-pointer transition-colors"
              style={{ borderColor: paper.border }}
            >
              Close
            </button>
          </div>
        </div>

        {/* Reading Choice: Read Yourself vs Read Aloud + 3 Voice Selector + Acoustics/Tempo/Sleep */}
        {!isScheduledLocked && (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleSelectSelfRead}
                className="py-1.5 px-3 text-xs font-sans tracking-wider uppercase border flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={
                  readMode === "self"
                    ? {
                        backgroundColor: paper.accent,
                        borderColor: paper.accent,
                        color: paper.bg,
                        fontWeight: 600,
                      }
                    : { borderColor: paper.border, color: paper.muted }
                }
              >
                <BookOpen className="w-3.5 h-3.5" />
                Read Yourself {poem.pdfUrl ? "(PDF)" : ""}
              </button>
              <button
                type="button"
                onClick={() =>
                  isReciting ? stopRecitation() : startRecitation()
                }
                className="py-1.5 px-3 text-xs font-sans tracking-wider uppercase border flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={
                  isReciting || readMode === "aloud"
                    ? {
                        borderColor: paper.accent,
                        color: paper.accent,
                        fontWeight: 600,
                      }
                    : { borderColor: paper.border, color: paper.muted }
                }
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
                    className="px-2 py-1.5 border text-left transition-colors cursor-pointer"
                    style={{
                      borderColor: selected ? paper.accent : paper.border,
                      color: paper.text,
                    }}
                  >
                    <div
                      className="font-sans text-[10px] font-semibold uppercase tracking-wider truncate"
                      style={{ color: paper.accent }}
                    >
                      {vp.label}
                    </div>
                    <div className="font-sans text-[10px] opacity-80 truncate">
                      {vp.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Acoustic Room Profile + Pace + Sleep Timer when Read Aloud active */}
            {readMode === "aloud" && (
              <div
                className="pt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-sans border-t"
                style={{ borderColor: paper.border, color: paper.muted }}
              >
                <div className="flex items-center gap-1">
                  {(
                    [
                      ["close", "Close Whisper"],
                      ["cathedral", "Cathedral"],
                      ["radio", "Midnight Radio"],
                    ] as const
                  ).map(([rk, rLabel]) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setRoomProfile(rk)}
                      className="px-1.5 py-0.5 uppercase border cursor-pointer"
                      style={
                        roomProfile === rk
                          ? { borderColor: paper.accent, color: paper.accent }
                          : { borderColor: paper.border }
                      }
                    >
                      {rLabel}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setVoiceTempo((t) =>
                        t < 0.9 ? 1.0 : t < 1.05 ? 1.15 : 0.8
                      )
                    }
                    className="px-1.5 py-0.5 border font-mono cursor-pointer"
                    style={{ borderColor: paper.border, color: paper.accent }}
                    title="Voice pace"
                  >
                    {voiceTempo.toFixed(2)}x
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectSleepTimer(
                        sleepMinutes === 0
                          ? 10
                          : sleepMinutes === 10
                            ? 20
                            : sleepMinutes === 20
                              ? 30
                              : 0
                      )
                    }
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 border uppercase cursor-pointer"
                    style={{
                      borderColor: sleepMinutes > 0 ? paper.accent : paper.border,
                      color: sleepMinutes > 0 ? paper.accent : paper.muted,
                    }}
                    title="Sleep timer (fades voice & ambient audio gently)"
                  >
                    <Clock className="w-2.5 h-2.5" />
                    {sleepMinutes > 0 ? `${sleepMinutes}m` : "Sleep"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Post-Listen Reader Reflection Invitation Banner */}
        {!isScheduledLocked && justFinishedListening && (
          <div
            className="mt-2.5 p-3 border space-y-2"
            style={{ borderColor: paper.accent, backgroundColor: `${paper.accent}14` }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-sans text-[10px] uppercase tracking-wider font-semibold"
                style={{ color: paper.accent }}
              >
                You finished listening &middot; Leave a quiet note
              </span>
              <button
                type="button"
                onClick={() => setJustFinishedListening(false)}
                className="text-[10px] uppercase opacity-75 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            <form
              onSubmit={(e) => void handleListenerNoteSubmit(e)}
              className="flex flex-col sm:flex-row gap-1.5"
            >
              <input
                type="text"
                value={listenerNoteDraft}
                onChange={(e) => setListenerNoteDraft(e.target.value)}
                maxLength={280}
                placeholder="How did this poem sound or make you feel?"
                className="flex-1 px-2.5 py-1.5 text-xs bg-black/30 border text-inherit"
                style={{ borderColor: paper.border }}
              />
              <button
                type="submit"
                disabled={!listenerNoteDraft.trim() || submittingListenerNote}
                className="px-3 py-1.5 text-[11px] font-sans font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-45 shrink-0"
                style={{ backgroundColor: paper.accent, color: paper.bg }}
              >
                {submittingListenerNote ? "Saving..." : "Post Note"}
              </button>
            </form>
          </div>
        )}

        {/* Sub-bar: Mode Tabs + Paper Texture Picker */}
        <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            {(
              [
                ["poem", poem.pdfUrl ? "Manuscript" : "Poem"],
                ["listener", `Notes (${listenerNotes.length})`],
                ["notes", "Margin"],
                ["whispers", `Whispers (${whispers.length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className="px-2 py-1 text-[11px] font-sans tracking-wider uppercase cursor-pointer border transition-colors"
                style={
                  tab === id
                    ? {
                        borderColor: paper.accent,
                        color: paper.accent,
                        fontWeight: 600,
                      }
                    : { borderColor: "transparent", color: paper.muted }
                }
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Tactile Paper Surface dots (Obsidian / Parchment / Ivory / Sepia) */}
            <div className="flex items-center gap-1 pr-1" title="Paper surface texture">
              {(Object.keys(READER_PAPER_THEMES) as ReaderPaperTheme[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPaperTheme(k)}
                  aria-label={`${READER_PAPER_THEMES[k].label} paper`}
                  title={`${READER_PAPER_THEMES[k].label} paper`}
                  className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${
                    paperTheme === k ? "scale-125" : "opacity-65"
                  }`}
                  style={{
                    backgroundColor: READER_PAPER_THEMES[k].bg,
                    borderColor: READER_PAPER_THEMES[k].accent,
                  }}
                />
              ))}
            </div>

            {poem.pdfUrl && tab === "poem" && (
              <div className="flex items-center gap-1 text-[11px] font-sans">
                <button
                  type="button"
                  onClick={() => setSelfFormat("pdf")}
                  className="px-2 py-0.5 uppercase border cursor-pointer"
                  style={
                    selfFormat === "pdf"
                      ? { borderColor: paper.accent, color: paper.accent }
                      : { borderColor: "transparent", color: paper.muted }
                  }
                >
                  PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSelfFormat("verse")}
                  className="px-2 py-0.5 uppercase border cursor-pointer"
                  style={
                    selfFormat === "verse"
                      ? { borderColor: paper.accent, color: paper.accent }
                      : { borderColor: "transparent", color: paper.muted }
                  }
                >
                  Text
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {screenShielded && (
        <div
          className="p-4 border-b flex items-center justify-between gap-3 text-xs font-sans"
          style={{ borderColor: paper.accent, backgroundColor: `${paper.accent}18` }}
        >
          <span className="inline-flex items-center gap-2">
            <Shield className="w-4 h-4 shrink-0" style={{ color: paper.accent }} />
            Manuscript veiled while window lost focus.
          </span>
          <button
            type="button"
            onClick={() => setScreenShielded(false)}
            className="px-2.5 py-1 uppercase font-semibold cursor-pointer shrink-0"
            style={{ backgroundColor: paper.accent, color: paper.bg }}
          >
            Resume Reading
          </button>
        </div>
      )}

      {/* Scheduled Midnight Release Lock Screen */}
      {isScheduledLocked ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 text-center space-y-3">
          <span
            className="font-sans text-xs tracking-[0.22em] uppercase"
            style={{ color: paper.accent }}
          >
            Scheduled Midnight Release
          </span>
          <h3 className="font-heading text-3xl">Unlocks Soon</h3>
          <p
            className="font-mono tabular-nums text-xl"
            style={{ color: paper.accent }}
          >
            {formatCountdown(publishAtMs - countdownNow)}
          </p>
          <p
            className="font-sans text-xs max-w-xs"
            style={{ color: paper.muted }}
          >
            This piece is sealed in the sanctuary until its scheduled release hour.
          </p>
        </div>
      ) : (
        <>
          {tab === "poem" && poem.pdfUrl && selfFormat === "pdf" && (
            <div className="flex-1 overflow-hidden flex flex-col select-none">
              {recitingStanza !== null && activeStanzas[recitingStanza] && (
                <div
                  className="px-4 py-2.5 border-b text-xs font-heading italic leading-snug select-none"
                  style={{ borderColor: paper.border, color: paper.text }}
                  onCopy={(e) => e.preventDefault()}
                >
                  {activeStanzas[recitingStanza].join(" · ")}
                </div>
              )}
              <PdfPoemViewer
                pdfUrl={poem.pdfUrl}
                title={poem.title}
                controlledPage={controlledPdfPage}
                shielded={screenShielded}
              />
            </div>
          )}

          {tab === "poem" && (!poem.pdfUrl || selfFormat === "verse") && (
            <>
              {/* Typography, Ink Reveal, Translation & Focus Bar */}
              <div
                className="px-5 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans"
                style={{ borderColor: paper.border, color: paper.muted }}
              >
                <div className="flex items-center gap-1">
                  {(["sm", "md", "lg"] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setFontSize(sz)}
                      className="px-1.5 py-0.5 uppercase border cursor-pointer"
                      style={
                        fontSize === sz
                          ? { borderColor: paper.accent, color: paper.accent }
                          : { borderColor: "transparent", color: paper.muted }
                      }
                    >
                      {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setLineSpacing((s) => (s === "airy" ? "snug" : "airy"))
                    }
                    className="px-1.5 py-0.5 uppercase cursor-pointer"
                  >
                    {lineSpacing === "airy" ? "Airy" : "Snug"}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {poem.translationStanzas && poem.translationStanzas.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowTranslation((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 uppercase border cursor-pointer"
                      style={
                        showTranslation
                          ? { borderColor: paper.accent, color: paper.accent }
                          : { borderColor: paper.border }
                      }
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
                    className="px-2 py-0.5 uppercase border cursor-pointer"
                    style={
                      inkReveal
                        ? { borderColor: paper.accent, color: paper.accent }
                        : { borderColor: paper.border }
                    }
                  >
                    Ink Reveal
                  </button>
                  <button
                    type="button"
                    onClick={() => setFocusMode((f) => !f)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 uppercase border cursor-pointer"
                    style={
                      focusMode
                        ? { borderColor: paper.accent, color: paper.accent }
                        : { borderColor: paper.border }
                    }
                  >
                    <Eye className="w-3 h-3" />
                    Focus
                  </button>
                </div>
              </div>

              <div
                className={`px-5 py-5 overflow-y-auto flex-1 space-y-6 select-none transition-all duration-300 ${
                  screenShielded ? "blur-md opacity-40" : ""
                }`}
                onCopy={(e) => e.preventDefault()}
                onCut={(e) => e.preventDefault()}
              >
                <p
                  className="font-heading italic text-base"
                  style={{ color: paper.muted }}
                >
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
                        onClick={() => {
                          setFocusedStanza(sIdx);
                          if (isReciting) {
                            startRecitation(voiceId, sIdx);
                          }
                        }}
                        title={isReciting ? "Tap stanza to jump recitation here" : undefined}
                        className={`group relative transition-opacity duration-300 cursor-pointer space-y-1 ${
                          dimmed ? "opacity-30 hover:opacity-75" : "opacity-100"
                        } ${isActive && recitingStanza === sIdx ? "pl-3 border-l-2" : ""}`}
                        style={
                          isActive && recitingStanza === sIdx
                            ? { borderColor: paper.accent, backgroundColor: `${paper.accent}0e` }
                            : undefined
                        }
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
                                } ${existingHighlight ? "px-1 -mx-1" : ""}`}
                                style={
                                  existingHighlight
                                    ? {
                                        backgroundColor: `${paper.accent}28`,
                                      }
                                    : undefined
                                }
                              >
                                {line}
                              </p>
                              {existingHighlight && (
                                <div
                                  className="mt-1 mb-2 text-[11px] font-sans flex items-center gap-2"
                                  style={{ color: paper.accent }}
                                >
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
                                        className="flex-1 px-2 py-0.5 bg-black/30 border text-inherit"
                                        style={{ borderColor: paper.border }}
                                        autoFocus
                                      />
                                      <button
                                        type="submit"
                                        className="px-2 py-0.5 uppercase cursor-pointer"
                                        style={{
                                          backgroundColor: paper.accent,
                                          color: paper.bg,
                                        }}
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
                        <div
                          className="pt-1 flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-sans uppercase tracking-wider"
                          style={{ color: paper.muted }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSaveStanza(poem, stanza);
                            }}
                            className="cursor-pointer hover:underline"
                          >
                            Save Inside Sanctuary
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenQuoteCard(poem, sIdx);
                            }}
                            className="cursor-pointer hover:underline"
                          >
                            Quote Frame
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Sequel / Story Chain Link (Suggestion #14) */}
                {sequelPoem && (
                  <div
                    className="p-3.5 border flex items-center justify-between gap-3"
                    style={{ borderColor: paper.border }}
                  >
                    <div className="min-w-0">
                      <span
                        className="font-sans text-[10px] uppercase tracking-wider block"
                        style={{ color: paper.accent }}
                      >
                        Continue This Story
                      </span>
                      <div className="font-heading text-lg truncate">
                        {sequelPoem.number}. {sequelPoem.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPoem(sequelPoem)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-sans font-semibold uppercase tracking-wider cursor-pointer shrink-0"
                      style={{ backgroundColor: paper.accent, color: paper.bg }}
                    >
                      Read Next <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Quiet Emotional Resonance Bar + Most-Highlighted Line Echo */}
                <div
                  className="pt-4 border-t space-y-2.5"
                  style={{ borderColor: paper.border }}
                >
                  {poem.topHighlightedLine && (
                    <div
                      className="p-2.5 border text-xs space-y-1"
                      style={{ borderColor: paper.border, backgroundColor: `${paper.accent}10` }}
                    >
                      <span
                        className="font-sans text-[10px] uppercase tracking-wider block"
                        style={{ color: paper.accent }}
                      >
                        Echoing Line Among Readers
                      </span>
                      <p className="font-heading italic text-sm">
                        &ldquo;{poem.topHighlightedLine}&rdquo;
                      </p>
                    </div>
                  )}
                  <p
                    className="font-sans text-[11px] tracking-[0.18em] uppercase"
                    style={{ color: paper.muted }}
                  >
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
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-sans border cursor-pointer transition-colors"
                        style={{ borderColor: paper.border, color: paper.muted }}
                      >
                        <Heart className="w-3 h-3" />
                        <span>{label}</span>
                        <span
                          className="font-mono tabular-nums"
                          style={{ color: paper.accent }}
                        >
                          {count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Burn After Reading Ephemeral Release Box (Suggestion #13) */}
                <form
                  onSubmit={handleReleaseToEmbers}
                  className="pt-4 border-t space-y-2"
                  style={{ borderColor: paper.border }}
                >
                  <div
                    className="flex items-center justify-between text-[11px] font-sans uppercase tracking-[0.16em]"
                    style={{ color: paper.muted }}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" style={{ color: paper.accent }} />
                      Burn After Reading
                    </span>
                    <span className="text-[10px] opacity-75">Never saved</span>
                  </div>
                  <textarea
                    rows={2}
                    value={burnDraft}
                    onChange={(e) => setBurnDraft(e.target.value)}
                    placeholder="Type something unsent to release into embers..."
                    className={`w-full px-3 py-2 text-xs bg-black/20 border transition-all duration-700 resize-none ${
                      burning ? "opacity-15 blur-[1px] scale-[0.99]" : "opacity-100"
                    }`}
                    style={{ borderColor: paper.border, color: paper.text }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-heading italic" style={{ color: paper.accent }}>
                      {burnedNotice ? "Released cleanly to ash." : ""}
                    </span>
                    <button
                      type="submit"
                      disabled={!burnDraft.trim() || burning}
                      className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-sans uppercase tracking-wider border cursor-pointer disabled:opacity-40"
                      style={{ borderColor: paper.accent, color: paper.accent }}
                    >
                      <Flame className="w-3 h-3" />
                      {burning ? "Dissolving..." : "Release to Embers"}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}

          {tab === "listener" && (
            <div className="px-5 py-4 overflow-y-auto flex-1 space-y-4">
              <form
                onSubmit={(e) => void handleListenerNoteSubmit(e)}
                className="space-y-2.5"
              >
                <div
                  className="flex items-center justify-between gap-2 text-xs tracking-wider uppercase"
                  style={{ color: paper.accent }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Feather className="w-3.5 h-3.5" />
                    Post-Listen Reader Note
                  </span>
                  {listenerNoteSavedMsg && (
                    <span className="text-[10px]">Saved inside sanctuary</span>
                  )}
                </div>
                <p className="text-xs" style={{ color: paper.muted }}>
                  Finished listening or reading? Leave a thoughtful note for other visitors who open this piece.
                </p>
                <input
                  type="text"
                  value={listenerName}
                  onChange={(e) => setListenerName(e.target.value)}
                  placeholder="Your name or Anonymous Listener"
                  maxLength={48}
                  className="w-full px-3 py-1.5 text-xs bg-black/20 border text-inherit"
                  style={{ borderColor: paper.border }}
                />
                <textarea
                  value={listenerNoteDraft}
                  onChange={(e) => setListenerNoteDraft(e.target.value)}
                  placeholder="Share how this poem sounded or stayed with you after listening..."
                  maxLength={280}
                  rows={2}
                  className="w-full px-3 py-2 text-xs bg-black/20 border text-inherit resize-none"
                  style={{ borderColor: paper.border }}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px]" style={{ color: paper.muted }}>
                    Voice context: {voiceProfiles.find((v) => v.id === voiceId)?.label}
                  </span>
                  <button
                    type="submit"
                    disabled={submittingListenerNote || !listenerNoteDraft.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold tracking-wider uppercase disabled:opacity-45 cursor-pointer"
                    style={{ backgroundColor: paper.accent, color: paper.bg }}
                  >
                    <Feather className="w-3 h-3" />
                    {submittingListenerNote ? "Posting..." : "Leave Note"}
                  </button>
                </div>
              </form>

              <div
                className="pt-3 border-t space-y-3"
                style={{ borderColor: paper.border }}
              >
                {listenerNotes.length === 0 ? (
                  <p className="text-xs" style={{ color: paper.muted }}>
                    No post-listen notes left yet. Press Read Aloud or finish reading to leave the first listener reflection.
                  </p>
                ) : (
                  listenerNotes.map((ln) => (
                    <div
                      key={ln.id}
                      className="py-2.5 border-b space-y-1"
                      style={{ borderColor: paper.border }}
                    >
                      <div
                        className="flex items-center justify-between text-[11px]"
                        style={{ color: paper.muted }}
                      >
                        <span style={{ color: paper.accent }} className="font-medium">
                          {ln.authorName}
                        </span>
                        <span>Heard in {ln.voiceUsed}</span>
                      </div>
                      <p className="font-heading italic text-base leading-snug">
                        “{ln.note}”
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "notes" && (
            <div className="px-5 py-5 overflow-y-auto flex-1 space-y-5 select-none">
              <div
                className="text-xs font-sans tracking-wider uppercase"
                style={{ color: paper.accent }}
              >
                {poem.volume} &middot; {poem.writtenDate}
              </div>
              <div>
                <h3 className="font-heading text-2xl mb-2">
                  Author&apos;s Margin Note
                </h3>
                <p
                  className="font-sans text-sm leading-relaxed"
                  style={{ color: paper.muted }}
                >
                  {poem.marginNote ||
                    "Written in solitude and kept intact inside the sanctuary archive."}
                </p>
              </div>
              {poem.feelings && poem.feelings.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {poem.feelings.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 text-[10px] font-sans uppercase tracking-wider border"
                      style={{ borderColor: paper.border, color: paper.accent }}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Private In-Site Margin Journal (Stored strictly in browser localStorage) */}
              <div
                className="pt-4 border-t space-y-2"
                style={{ borderColor: paper.border }}
              >
                <div
                  className="flex items-center justify-between text-xs uppercase tracking-wider"
                  style={{ color: paper.accent }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Your Private Margin Journal
                  </span>
                  <span className="text-[10px] opacity-75">Private on device</span>
                </div>
                <textarea
                  rows={3}
                  value={privateJournal}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPrivateJournal(next);
                    try {
                      window.localStorage.setItem(
                        `unspoken-private-journal-${poem.id}`,
                        next
                      );
                    } catch {
                      // ignore quota
                    }
                  }}
                  placeholder="Write private thoughts beside this poem (never leaves your browser)..."
                  className="w-full p-2.5 text-xs bg-black/20 border text-inherit resize-none"
                  style={{ borderColor: paper.border }}
                />
              </div>

              <div
                className="pt-4 border-t space-y-2"
                style={{ borderColor: paper.border }}
              >
                <div
                  className="flex items-center gap-2 text-xs uppercase tracking-wider"
                  style={{ color: paper.accent }}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Atmosphere &amp; Recitation</span>
                </div>
                <p className="font-sans text-xs" style={{ color: paper.muted }}>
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
                <div
                  className="flex items-center gap-2 text-xs tracking-wider uppercase"
                  style={{ color: paper.accent }}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Leave a Whisper</span>
                </div>
                <input
                  type="text"
                  value={whisperName}
                  onChange={(e) => setWhisperName(e.target.value)}
                  placeholder="Your name or Anonymous"
                  maxLength={48}
                  className="w-full px-3 py-1.5 text-xs bg-black/20 border text-inherit"
                  style={{ borderColor: paper.border }}
                />
                <textarea
                  value={whisperMsg}
                  onChange={(e) => setWhisperMsg(e.target.value)}
                  placeholder="Share a quiet reflection on these lines..."
                  maxLength={200}
                  rows={2}
                  className="w-full px-3 py-2 text-xs bg-black/20 border text-inherit resize-none"
                  style={{ borderColor: paper.border }}
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={whisperTag}
                    onChange={(e) => setWhisperTag(e.target.value)}
                    className="px-2 py-1 text-[11px] bg-black/30 border text-inherit"
                    style={{ borderColor: paper.border }}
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-sans font-semibold tracking-wider uppercase disabled:opacity-45 cursor-pointer"
                    style={{ backgroundColor: paper.accent, color: paper.bg }}
                  >
                    <Sparkles className="w-3 h-3" />
                    {submittingWhisper ? "Leaving..." : "Leave Whisper"}
                  </button>
                </div>
              </form>

              <div
                className="pt-3 border-t space-y-3"
                style={{ borderColor: paper.border }}
              >
                {whispers.length === 0 ? (
                  <p className="text-xs" style={{ color: paper.muted }}>
                    No whispers left on this folio yet. Be the first to leave a
                    quiet line.
                  </p>
                ) : (
                  whispers.map((w) => (
                    <div
                      key={w.id}
                      className="py-2.5 border-b space-y-1"
                      style={{ borderColor: paper.border }}
                    >
                      <div
                        className="flex items-center justify-between text-[11px]"
                        style={{ color: paper.muted }}
                      >
                        <span style={{ color: paper.accent }} className="font-medium">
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
      <div
        className="px-5 py-3 border-t flex items-center justify-between gap-4"
        style={{ borderColor: paper.border }}
      >
        <button
          type="button"
          onClick={() => onSelectPoem(prevPoem)}
          className="text-xs font-sans tracking-wider uppercase transition-colors cursor-pointer"
          style={{ color: paper.muted }}
        >
          &larr; {prevPoem.number}. Previous
        </button>
        <button
          type="button"
          onClick={() => onSelectPoem(nextPoem)}
          className="text-xs font-sans tracking-wider uppercase hover:underline underline-offset-4 transition-colors cursor-pointer"
          style={{ color: paper.accent }}
        >
          {nextPoem.number}. Next &rarr;
        </button>
      </div>
    </aside>
  );
};
