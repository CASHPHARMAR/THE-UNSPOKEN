import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { Nav } from "./components/Nav";
import { UnspokenCanvas } from "./components/UnspokenCanvas";
import { HeroOverlay } from "./components/HeroOverlay";
import { ControlDock } from "./components/ControlDock";
import {
  PoemReaderDrawer,
  type LineHighlight,
} from "./components/PoemReaderDrawer";
import { InfoModal, type ModalContentKind } from "./components/InfoModal";
import { AnthologyDrawer } from "./components/AnthologyDrawer";
import { QuoteCardModal } from "./components/QuoteCardModal";
import { FrameArchiveModal } from "./components/FrameArchiveModal";
import {
  GiftComposeModal,
  GiftEnvelopeReveal,
} from "./components/GiftPoemModal";
import { PrintChapbookOverlay } from "./components/PrintChapbookOverlay";
import { OfflineIndicator } from "./components/PWAInstallButton";
import { AdminDashboard } from "./components/admin/AdminDashboard";
import {
  POEMS,
  type MoodEffect,
  type MoodJourney,
  type PoemItem,
  type PoemResonanceCounts,
  type PromptItem,
  type StudyArtifact,
  type WhisperItem,
} from "./data/poems";
import { PATHS } from "./config/site";
import type {
  QualityTier,
  UnspokenSceneManager,
} from "./three/UnspokenSceneManager";
import { soundscape, type SoundscapeLevels } from "./audio/SoundscapeEngine";
import {
  addPrompt,
  addWhisper,
  deletePoem,
  deletePrompt,
  deleteWhisper,
  fetchPoems,
  fetchPrompts,
  fetchResonanceMap,
  fetchWhispers,
  incrementPoemView,
  incrementResonance,
  upsertPoem,
} from "./services/poetryBackend";

function getActiveSection(
  progress: number
): "prologue" | "hero" | "poems" | "about" {
  if (progress < 0.16) return "prologue";
  if (progress < 0.44) return "hero";
  if (progress < 0.8) return "poems";
  return "about";
}

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const AppContent: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const sceneRef = useRef<UnspokenSceneManager | null>(null);
  const touchYRef = useRef<number | null>(null);
  const featuredBookIdxRef = useRef(0);

  const [prefersReducedMotion] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const [poems, setPoems] = useState<PoemItem[]>(POEMS);
  const [whispers, setWhispers] = useState<WhisperItem[]>([]);
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [resonances, setResonances] = useState<
    Record<string, PoemResonanceCounts>
  >({});

  const [isReady, setIsReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [progress, setProgress] = useState(() =>
    prefersReducedMotion ? 0.34 : 0
  );
  const [selectedPoem, setSelectedPoem] = useState<PoemItem | null>(null);
  const [hoveredPoem, setHoveredPoem] = useState<{
    poem: PoemItem;
    x: number;
    y: number;
  } | null>(null);
  const [hoveredArtifact, setHoveredArtifact] = useState<{
    id: StudyArtifact["id"] | "candle";
    x: number;
    y: number;
  } | null>(null);

  const [autoOrbit, setAutoOrbit] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [qualityTier, setQualityTier] = useState<QualityTier>("cinematic");
  const [moodOverride, setMoodOverride] = useState<MoodEffect | null>(null);
  const [candleWarmth, setCandleWarmth] = useState(1.0);
  const [activeJourney, setActiveJourney] = useState<{
    journey: MoodJourney;
    stepIndex: number;
  } | null>(null);

  const [infoModal, setInfoModal] = useState<ModalContentKind>(null);
  const [anthologyOpen, setAnthologyOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [quoteModal, setQuoteModal] = useState<{
    poem: PoemItem;
    stanzaIdx: number;
  } | null>(null);
  const [giftModalPoem, setGiftModalPoem] = useState<PoemItem | null>(null);
  const [incomingGift, setIncomingGift] = useState<{
    poem: PoemItem;
    recipient?: string;
    message?: string;
  } | null>(null);
  const [chapbookPrintPoems, setChapbookPrintPoems] = useState<PoemItem[]>([]);

  // Audio state
  const [soundMuted, setSoundMuted] = useState(() => soundscape.isMuted());
  const [soundLevels, setSoundLevels] = useState<SoundscapeLevels>(() =>
    soundscape.getLevels()
  );

  // Reader persistence
  const [readIds, setReadIds] = useState<string[]>(() =>
    loadJsonStorage("unspoken-read-v1", [])
  );
  const [midnightReadIds, setMidnightReadIds] = useState<string[]>(() =>
    loadJsonStorage("unspoken-midnight-reads-v1", [])
  );
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() =>
    loadJsonStorage("unspoken-bookmarks-v1", [])
  );
  const [savedStanzas, setSavedStanzas] = useState<
    { poemId: string; poemTitle: string; lines: string[] }[]
  >(() => loadJsonStorage("unspoken-saved-stanzas-v1", []));
  const [highlights, setHighlights] = useState<LineHighlight[]>(() =>
    loadJsonStorage("unspoken-highlights-v1", [])
  );

  // Direct-Link Admin Console state (/zxc) — anyone with /zxc has instant access
  const isZxcPath = () =>
    typeof window !== "undefined" &&
    (/^\/zxc\/?$/i.test(window.location.pathname) ||
      window.location.hash.toLowerCase() === "#zxc");

  const [adminOpen, setAdminOpen] = useState(() => isZxcPath());

  const activeSection = getActiveSection(progress);
  const activeMood: MoodEffect =
    moodOverride ??
    activeJourney?.journey.mood ??
    selectedPoem?.moodEffect ??
    "motes";

  const whisperCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const w of whispers) {
      map[w.poemId] = (map[w.poemId] ?? 0) + 1;
    }
    return map;
  }, [whispers]);

  const refreshBackendData = useCallback(async () => {
    const [loadedPoems, loadedWhispers, loadedPrompts, loadedResonances] =
      await Promise.all([
        fetchPoems(false),
        fetchWhispers(),
        fetchPrompts(),
        fetchResonanceMap(),
      ]);
    setPoems(loadedPoems);
    setWhispers(loadedWhispers);
    setPrompts(loadedPrompts);
    setResonances(loadedResonances);
  }, []);

  useEffect(() => {
    void refreshBackendData();
  }, [refreshBackendData]);

  // Deep-link & Sealed Gift parsing once poems & scene are ready
  useEffect(() => {
    if (!isReady || poems.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const poemParam = params.get("poem");
    const giftTo = params.get("giftTo") ?? undefined;
    const giftMsg = params.get("giftMsg") ?? undefined;

    if (poemParam) {
      const match = poems.find((p) => p.id === poemParam);
      if (match) {
        if (giftTo || giftMsg) {
          setIncomingGift({ poem: match, recipient: giftTo, message: giftMsg });
        } else {
          setSelectedPoem(match);
          sceneRef.current?.focusPoem(match.id);
        }
        return;
      }
    }
    const hash = window.location.hash;
    if (hash === "#volume") sceneRef.current?.setProgress(0.34);
    else if (hash === "#sanctuary") sceneRef.current?.setProgress(0.6);
    else if (hash === "#study") sceneRef.current?.setProgress(0.94);
  }, [isReady, poems]);

  // Keep /zxc path synced with browser navigation
  useEffect(() => {
    const syncRoute = () => {
      setAdminOpen(isZxcPath());
    };
    window.addEventListener("popstate", syncRoute);
    window.addEventListener("hashchange", syncRoute);
    return () => {
      window.removeEventListener("popstate", syncRoute);
      window.removeEventListener("hashchange", syncRoute);
    };
  }, []);

  // Dynamic Document Title & Social Meta + URL Sync
  useEffect(() => {
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDesc = document.querySelector('meta[property="og:description"]');

    if (adminOpen) {
      if (window.location.pathname.replace(/\/+$/, "") !== "/zxc") {
        window.history.replaceState(null, "", "/zxc");
      }
      document.title = "Console · The Unspoken";
      return;
    }

    if (selectedPoem) {
      const fullTitle = `${selectedPoem.title} — The Unspoken`;
      document.title = fullTitle;
      ogTitle?.setAttribute("content", fullTitle);
      ogDesc?.setAttribute(
        "content",
        `${selectedPoem.number} · ${selectedPoem.theme} · Open inside the 3D Poetry Sanctuary.`
      );
      window.history.replaceState(
        null,
        "",
        `/?poem=${encodeURIComponent(selectedPoem.id)}#sanctuary`
      );
      return;
    }

    const baseTitle = "The Unspoken — A 3D Interactive Poetry Sanctuary";
    document.title = baseTitle;
    ogTitle?.setAttribute("content", baseTitle);
    const hash =
      activeSection === "prologue"
        ? ""
        : activeSection === "hero"
          ? "#volume"
          : activeSection === "poems"
            ? "#sanctuary"
            : "#study";
    window.history.replaceState(null, "", `/${hash}`);
  }, [adminOpen, selectedPoem, activeSection]);

  // Wheel & touch scrubbing across the 3D journey
  useEffect(() => {
    if (adminOpen) return;

    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("aside, [role='dialog'], [data-scroll-lock]")) return;
      if (Math.abs(e.deltaY) < 1) return;

      e.preventDefault();
      if (selectedPoem) {
        setSelectedPoem(null);
      }
      const delta = e.deltaY * 0.00045;
      sceneRef.current?.advanceProgress(delta);
    };

    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          "aside, [role='dialog'], [data-scroll-lock], input, button"
        )
      ) {
        return;
      }
      if (e.touches.length === 1) {
        touchYRef.current = e.touches[0].clientY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchYRef.current === null || e.touches.length !== 1) return;
      const dy = touchYRef.current - e.touches[0].clientY;
      touchYRef.current = e.touches[0].clientY;
      if (Math.abs(dy) > 2) {
        sceneRef.current?.advanceProgress(dy * 0.0012);
      }
    };

    const onTouchEnd = () => {
      touchYRef.current = null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === "h" || e.key === "H") {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === "ArrowDown" || e.key === "PageDown") {
        setSelectedPoem(null);
        sceneRef.current?.advanceProgress(0.08);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        setSelectedPoem(null);
        sceneRef.current?.advanceProgress(-0.08);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedPoem, adminOpen]);

  const handleNavigate = useCallback((targetProgress: number) => {
    setSelectedPoem(null);
    sceneRef.current?.setProgress(targetProgress);
  }, []);

  const handleSelectPoem = useCallback((poem: PoemItem | null) => {
    setSelectedPoem(poem);
    sceneRef.current?.focusPoem(poem ? poem.id : null);
    if (poem) {
      soundscape.playFolioChime();
      void incrementPoemView(poem.id);
      setPoems((prev) =>
        prev.map((p) =>
          p.id === poem.id ? { ...p, viewCount: (p.viewCount ?? 0) + 1 } : p
        )
      );

      setReadIds((prev) => {
        if (prev.includes(poem.id)) return prev;
        const next = [...prev, poem.id];
        window.localStorage.setItem("unspoken-read-v1", JSON.stringify(next));
        return next;
      });

      const hour = new Date().getHours();
      if (hour >= 0 && hour < 5) {
        setMidnightReadIds((prev) => {
          if (prev.includes(poem.id)) return prev;
          const next = [...prev, poem.id];
          window.localStorage.setItem(
            "unspoken-midnight-reads-v1",
            JSON.stringify(next)
          );
          return next;
        });
      }
    }
  }, []);

  const handlePoemHover = useCallback(
    (poem: PoemItem | null, screenPos?: { x: number; y: number }) => {
      if (poem && screenPos) {
        setHoveredPoem({ poem, x: screenPos.x, y: screenPos.y });
      } else {
        setHoveredPoem(null);
      }
    },
    []
  );

  const handleStudyHover = useCallback(
    (
      artifactId: StudyArtifact["id"] | "candle" | null,
      screenPos?: { x: number; y: number }
    ) => {
      if (artifactId && screenPos) {
        setHoveredArtifact({ id: artifactId, x: screenPos.x, y: screenPos.y });
      } else {
        setHoveredArtifact(null);
      }
    },
    []
  );

  const handleStudySelect = useCallback((artifactId: StudyArtifact["id"]) => {
    soundscape.playFolioChime();
    setInfoModal(artifactId);
  }, []);

  const handleCloseReader = useCallback(() => {
    setSelectedPoem(null);
    sceneRef.current?.focusPoem(null);
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedPoem(null);
    setAutoOrbit(false);
    sceneRef.current?.resetView();
  }, []);

  const handleTurnHeroPage = useCallback(() => {
    if (poems.length === 0) return;
    if (progress < 0.2 || progress > 0.45) {
      sceneRef.current?.setProgress(0.34);
    }
    featuredBookIdxRef.current = (featuredBookIdxRef.current + 1) % poems.length;
    const nextPoem = poems[featuredBookIdxRef.current];
    sceneRef.current?.setFeaturedPoem(nextPoem, true);
    soundscape.playPageTurn();
  }, [poems, progress]);

  const handleToggleBookmark = (poemId: string) => {
    setBookmarkedIds((prev) => {
      const next = prev.includes(poemId)
        ? prev.filter((id) => id !== poemId)
        : [...prev, poemId];
      window.localStorage.setItem("unspoken-bookmarks-v1", JSON.stringify(next));
      return next;
    });
  };

  const handleToggleLineHighlight = (
    poemId: string,
    key: string,
    line: string,
    note?: string
  ) => {
    setHighlights((prev) => {
      const idx = prev.findIndex((h) => h.poemId === poemId && h.key === key);
      let next: LineHighlight[];
      if (idx >= 0 && note === undefined) {
        next = prev.filter((_, i) => i !== idx);
      } else if (idx >= 0) {
        next = prev.map((h, i) => (i === idx ? { ...h, note } : h));
      } else {
        next = [{ poemId, key, line, note }, ...prev];
      }
      window.localStorage.setItem("unspoken-highlights-v1", JSON.stringify(next));
      return next;
    });
  };

  const handleSaveStanza = (poem: PoemItem, lines: string[]) => {
    setSavedStanzas((prev) => {
      const next = [
        { poemId: poem.id, poemTitle: poem.title, lines },
        ...prev,
      ];
      window.localStorage.setItem(
        "unspoken-saved-stanzas-v1",
        JSON.stringify(next)
      );
      return next;
    });
  };

  const handleRemoveSavedStanza = (index: number) => {
    setSavedStanzas((prev) => {
      const next = prev.filter((_, i) => i !== index);
      window.localStorage.setItem(
        "unspoken-saved-stanzas-v1",
        JSON.stringify(next)
      );
      return next;
    });
  };

  const handleStartJourney = (journey: MoodJourney) => {
    setMoodOverride(journey.mood);
    setActiveJourney({ journey, stepIndex: 0 });
    const firstPoem =
      poems.find((p) => p.id === journey.poemIds[0]) ?? poems[0] ?? null;
    if (firstPoem) {
      handleSelectPoem(firstPoem);
    }
  };

  const handleNextJourneyStop = () => {
    if (!activeJourney) return;
    const nextStep =
      (activeJourney.stepIndex + 1) % activeJourney.journey.poemIds.length;
    setActiveJourney({ journey: activeJourney.journey, stepIndex: nextStep });
    const targetId = activeJourney.journey.poemIds[nextStep];
    const match = poems.find((p) => p.id === targetId);
    if (match) {
      handleSelectPoem(match);
    }
  };

  const handleLeaveWhisper = async (
    poemId: string,
    authorName: string,
    message: string,
    resonanceTag: string
  ) => {
    const created = await addWhisper({
      poemId,
      authorName,
      message,
      resonanceTag,
    });
    setWhispers((prev) => [created, ...prev]);
  };

  const handleSubmitPrompt = async (text: string, alias: string) => {
    const created = await addPrompt(text, alias);
    setPrompts((prev) => [created, ...prev]);
  };

  const handleReact = async (
    poemId: string,
    kind: keyof PoemResonanceCounts
  ) => {
    const updated = await incrementResonance(poemId, kind);
    setResonances((prev) => ({ ...prev, [poemId]: updated }));
  };

  const handleSavePoemAdmin = async (poem: PoemItem) => {
    const res = await upsertPoem(poem);
    setPoems(res.items.filter((p) => p.published !== false));
    return { cloudSynced: res.cloudSynced, error: res.error };
  };

  const handleDeletePoemAdmin = async (poemId: string) => {
    const res = await deletePoem(poemId);
    setPoems(res.items.filter((p) => p.published !== false));
    if (selectedPoem?.id === poemId) {
      setSelectedPoem(null);
    }
    return { cloudSynced: res.cloudSynced, error: res.error };
  };

  const handleDeleteWhisperAdmin = async (whisperId: string) => {
    const res = await deleteWhisper(whisperId);
    setWhispers(res.items);
    return { cloudSynced: res.cloudSynced, error: res.error };
  };

  const handleDeletePromptAdmin = async (promptId: string) => {
    const res = await deletePrompt(promptId);
    setPrompts(res.items);
    return { cloudSynced: res.cloudSynced, error: res.error };
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden selection:bg-[#DFA69E]/30 bg-[#0B080A] text-[#F3E1D3] light:bg-[#F4EDE4] light:text-[#1C1618] transition-colors duration-300">
      {/* Full-Viewport Interactive 3D WebGL Sanctuary */}
      <UnspokenCanvas
        sceneRef={sceneRef}
        poems={poems}
        whisperCounts={whisperCounts}
        candleWarmth={candleWarmth}
        theme={theme}
        moodEffect={activeMood}
        qualityTier={qualityTier}
        autoOrbit={autoOrbit}
        reducedMotion={prefersReducedMotion}
        onProgressChange={setProgress}
        onPoemSelect={handleSelectPoem}
        onPoemHover={handlePoemHover}
        onStudyArtifactHover={handleStudyHover}
        onStudyArtifactSelect={handleStudySelect}
        onCandleCycle={(w) => setCandleWarmth(w)}
        onHeroBookFlip={handleTurnHeroPage}
        onSpatialPanChange={(pan) => soundscape.setSpatialPan(pan)}
        onContextLostChange={setContextLost}
        onReady={() => setIsReady(true)}
      />

      {/* Graceful WebGL Loading / Context-Lost Fallback (skipped on /zxc so console loads immediately) */}
      {!adminOpen && (!isReady || contextLost) && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 bg-[#0B080A] text-[#F3E1D3] light:bg-[#F4EDE4] light:text-[#1C1618]"
          role="status"
          aria-label="Preparing 3D Poetry Sanctuary"
        >
          <img
            src={PATHS.heroFinal}
            alt="The Unspoken open volume"
            className="w-64 max-w-[70vw] h-auto object-contain opacity-90 mb-6"
          />
          <p className="font-heading text-2xl tracking-wide">
            {contextLost
              ? "Restoring 3D Sanctuary..."
              : "Entering the 3D Sanctuary"}
          </p>
        </div>
      )}

      <OfflineIndicator />

      {/* Fixed 3-Zone Top Navigation */}
      <Nav
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onOpenGuidelines={() => setInfoModal("guidelines")}
      />

      {/* Semantic Editorial Overlays */}
      <HeroOverlay
        poems={poems}
        readIds={readIds}
        progress={progress}
        selectedPoem={selectedPoem}
        hoveredPoem={hoveredPoem}
        hoveredArtifact={hoveredArtifact}
        reducedMotion={prefersReducedMotion}
        onExplorePoems={() => handleNavigate(0.6)}
        onSelectPoem={handleSelectPoem}
        onOpenAnthology={() => setAnthologyOpen(true)}
        onGoToAbout={() => handleNavigate(0.94)}
        onOpenLegal={(kind) => setInfoModal(kind)}
      />

      {/* 3D Poem & PDF Reader Drawer */}
      <PoemReaderDrawer
        poem={selectedPoem}
        poems={poems}
        isBookmarked={selectedPoem ? bookmarkedIds.includes(selectedPoem.id) : false}
        highlights={highlights}
        whispers={
          selectedPoem
            ? whispers.filter((w) => w.poemId === selectedPoem.id)
            : []
        }
        resonances={
          selectedPoem
            ? resonances[selectedPoem.id] ?? {
                stayed: 0,
                midnight: 0,
                needed: 0,
              }
            : { stayed: 0, midnight: 0, needed: 0 }
        }
        onClose={handleCloseReader}
        onSelectPoem={handleSelectPoem}
        onToggleBookmark={handleToggleBookmark}
        onToggleLineHighlight={handleToggleLineHighlight}
        onSaveStanza={handleSaveStanza}
        onOpenQuoteCard={(poem, stanzaIdx) =>
          setQuoteModal({ poem, stanzaIdx })
        }
        onOpenGiftModal={(poem) => setGiftModalPoem(poem)}
        onPrintChapbook={(list) => setChapbookPrintPoems(list)}
        onLeaveWhisper={handleLeaveWhisper}
        onReact={(id, kind) => void handleReact(id, kind)}
      />

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        poems={poems}
        progress={progress}
        activeSection={activeSection}
        selectedPoem={selectedPoem}
        autoOrbit={autoOrbit}
        collapsed={dockCollapsed}
        theme={theme}
        qualityTier={qualityTier}
        moodEffect={activeMood}
        candleWarmth={candleWarmth}
        activeJourney={activeJourney}
        soundMuted={soundMuted}
        soundLevels={soundLevels}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onProgressScrub={handleNavigate}
        onSelectChapter={handleNavigate}
        onSelectPoem={handleSelectPoem}
        onToggleAutoOrbit={() => setAutoOrbit((prev) => !prev)}
        onResetCamera={handleResetView}
        onToggleTheme={toggleTheme}
        onChangeQuality={setQualityTier}
        onChangeMood={setMoodOverride}
        onChangeCandleWarmth={setCandleWarmth}
        onTurnHeroPage={handleTurnHeroPage}
        onOpenAnthology={() => setAnthologyOpen(true)}
        onOpenArchive={() => setArchiveOpen(true)}
        onNextJourneyStop={handleNextJourneyStop}
        onExitJourney={() => {
          setActiveJourney(null);
          setMoodOverride(null);
        }}
        onToggleMute={() => {
          const next = !soundMuted;
          setSoundMuted(next);
          soundscape.setMuted(next);
        }}
        onChangeSoundLevels={(next) => {
          setSoundLevels(next);
          soundscape.setLevels(next);
        }}
      />

      {/* Anthology Search, Journeys, Unspoken Wall & Milestones Drawer */}
      <AnthologyDrawer
        open={anthologyOpen}
        poems={poems}
        readIds={readIds}
        midnightReadIds={midnightReadIds}
        bookmarkedIds={bookmarkedIds}
        highlightsCount={highlights.length}
        savedStanzas={savedStanzas}
        prompts={prompts}
        onClose={() => setAnthologyOpen(false)}
        onSelectPoem={handleSelectPoem}
        onRemoveSavedStanza={handleRemoveSavedStanza}
        onStartJourney={handleStartJourney}
        onSubmitPrompt={handleSubmitPrompt}
        onPrintChapbook={(list) => setChapbookPrintPoems(list)}
      />

      {/* Gift Sealed Poem Composer & Envelope Reveal */}
      <GiftComposeModal
        poem={giftModalPoem}
        onClose={() => setGiftModalPoem(null)}
      />
      <GiftEnvelopeReveal
        poem={incomingGift?.poem ?? null}
        recipient={incomingGift?.recipient}
        message={incomingGift?.message}
        onBreakSeal={() => {
          if (incomingGift) {
            handleSelectPoem(incomingGift.poem);
            setIncomingGift(null);
          }
        }}
        onDismiss={() => setIncomingGift(null)}
      />

      {/* Shareable Quote Card Studio */}
      <QuoteCardModal
        poem={quoteModal?.poem ?? null}
        initialStanzaIndex={quoteModal?.stanzaIdx ?? 0}
        onClose={() => setQuoteModal(null)}
      />

      {/* Printable A5 Chapbook PDF Overlay */}
      <PrintChapbookOverlay
        poems={chapbookPrintPoems}
        onDone={() => setChapbookPrintPoems([])}
      />

      {/* Low-Power 2D Filmstrip Archive */}
      <FrameArchiveModal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
      />

      {/* Legal & Study Artifact Modal */}
      <InfoModal kind={infoModal} onClose={() => setInfoModal(null)} />

      {/* Direct-Link Admin Console (/zxc — instant access for anyone with the link) */}
      {adminOpen && (
        <AdminDashboard
          poems={poems}
          whispers={whispers}
          prompts={prompts}
          resonances={resonances}
          onSavePoem={handleSavePoemAdmin}
          onDeletePoem={handleDeletePoemAdmin}
          onDeleteWhisper={handleDeleteWhisperAdmin}
          onDeletePrompt={handleDeletePromptAdmin}
          onRefreshData={refreshBackendData}
          onBackToSanctuary={() => setAdminOpen(false)}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
