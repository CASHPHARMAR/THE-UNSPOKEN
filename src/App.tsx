import React, { useCallback, useEffect, useRef, useState } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import { Nav } from "./components/Nav";
import { UnspokenCanvas } from "./components/UnspokenCanvas";
import { HeroOverlay } from "./components/HeroOverlay";
import { ControlDock } from "./components/ControlDock";
import { PoemReaderDrawer } from "./components/PoemReaderDrawer";
import { InfoModal } from "./components/InfoModal";
import type { PoemItem } from "./data/poems";
import { PATHS } from "./config/site";
import type { UnspokenSceneManager } from "./three/UnspokenSceneManager";

function getActiveSection(
  progress: number
): "prologue" | "hero" | "poems" | "about" {
  if (progress < 0.16) return "prologue";
  if (progress < 0.44) return "hero";
  if (progress < 0.8) return "poems";
  return "about";
}

const AppContent: React.FC = () => {
  const sceneRef = useRef<UnspokenSceneManager | null>(null);
  const touchYRef = useRef<number | null>(null);

  const [prefersReducedMotion] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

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
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [legalModal, setLegalModal] = useState<
    "privacy" | "guidelines" | null
  >(null);

  const activeSection = getActiveSection(progress);

  // Wheel & touch scrubbing across the 3D journey
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("aside, [role='dialog']")) return;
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
      if (target?.closest("aside, [role='dialog'], input, button")) return;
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
        e.target instanceof HTMLTextAreaElement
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
  }, [selectedPoem]);

  const handleNavigate = useCallback((targetProgress: number) => {
    setSelectedPoem(null);
    sceneRef.current?.setProgress(targetProgress);
  }, []);

  const handleSelectPoem = useCallback((poem: PoemItem | null) => {
    setSelectedPoem(poem);
    sceneRef.current?.focusPoem(poem ? poem.id : null);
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

  const handleCloseReader = useCallback(() => {
    setSelectedPoem(null);
    sceneRef.current?.focusPoem(null);
  }, []);

  const handleResetView = useCallback(() => {
    setSelectedPoem(null);
    setAutoOrbit(false);
    sceneRef.current?.resetView();
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden selection:bg-[#DFA69E]/30 bg-[#0B080A] text-[#F3E1D3]">
      {/* Full-Viewport Interactive 3D WebGL Sanctuary */}
      <UnspokenCanvas
        sceneRef={sceneRef}
        autoOrbit={autoOrbit}
        reducedMotion={prefersReducedMotion}
        onProgressChange={setProgress}
        onPoemSelect={handleSelectPoem}
        onPoemHover={handlePoemHover}
        onContextLostChange={setContextLost}
        onReady={() => setIsReady(true)}
      />

      {/* Graceful WebGL Loading / Context-Lost Fallback */}
      {(!isReady || contextLost) && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 bg-[#0B080A] text-[#F3E1D3]"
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

      {/* Fixed 3-Zone Top Navigation */}
      <Nav
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onOpenGuidelines={() => setLegalModal("guidelines")}
      />

      {/* Semantic Editorial Overlays */}
      <HeroOverlay
        progress={progress}
        selectedPoem={selectedPoem}
        hoveredPoem={hoveredPoem}
        reducedMotion={prefersReducedMotion}
        onExplorePoems={() => handleNavigate(0.6)}
        onGoToAbout={() => handleNavigate(0.94)}
        onOpenLegal={(kind) => setLegalModal(kind)}
      />

      {/* 3D Poem Reader Drawer */}
      <PoemReaderDrawer
        poem={selectedPoem}
        onClose={handleCloseReader}
        onSelectPoem={handleSelectPoem}
      />

      {/* Collapsible Bottom Control Dock */}
      <ControlDock
        progress={progress}
        activeSection={activeSection}
        selectedPoem={selectedPoem}
        autoOrbit={autoOrbit}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
        onProgressScrub={handleNavigate}
        onSelectChapter={handleNavigate}
        onSelectPoem={handleSelectPoem}
        onToggleAutoOrbit={() => setAutoOrbit((prev) => !prev)}
        onResetCamera={handleResetView}
      />

      {/* Privacy & Community Guidelines Modal */}
      <InfoModal kind={legalModal} onClose={() => setLegalModal(null)} />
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
