import React, { useEffect, useRef } from "react";
import type { MoodEffect, PoemItem, StudyArtifact } from "../data/poems";
import {
  UnspokenSceneManager,
  type QualityTier,
} from "../three/UnspokenSceneManager";

interface UnspokenCanvasProps {
  sceneRef: React.MutableRefObject<UnspokenSceneManager | null>;
  poems: PoemItem[];
  whisperCounts: Record<string, number>;
  candleWarmth: number;
  presenceCount: number;
  theme: "dark" | "light";
  moodEffect: MoodEffect;
  qualityTier: QualityTier;
  activeWing: string;
  hourTint: "midnight" | "dawn" | "day" | "dusk" | null;
  autoOrbit: boolean;
  reducedMotion: boolean;
  onProgressChange: (progress: number) => void;
  onPoemSelect: (poem: PoemItem | null) => void;
  onPoemHover: (
    poem: PoemItem | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onStudyArtifactHover: (
    artifactId: StudyArtifact["id"] | "candle" | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onStudyArtifactSelect: (artifactId: StudyArtifact["id"]) => void;
  onCandleCycle: (warmth: number, previousWarmth: number) => void;
  onHeroBookFlip: () => void;
  onSpatialBalanceChange: (pan: number, nearAlcoveWeight: number) => void;
  onContextLostChange: (lost: boolean) => void;
  onReady: () => void;
}

export const UnspokenCanvas: React.FC<UnspokenCanvasProps> = ({
  sceneRef,
  poems,
  whisperCounts,
  candleWarmth,
  presenceCount,
  theme,
  moodEffect,
  qualityTier,
  activeWing,
  hourTint,
  autoOrbit,
  reducedMotion,
  onProgressChange,
  onPoemSelect,
  onPoemHover,
  onStudyArtifactHover,
  onStudyArtifactSelect,
  onCandleCycle,
  onHeroBookFlip,
  onSpatialBalanceChange,
  onContextLostChange,
  onReady,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({
    onProgressChange,
    onPoemSelect,
    onPoemHover,
    onStudyArtifactHover,
    onStudyArtifactSelect,
    onCandleCycle,
    onHeroBookFlip,
    onSpatialBalanceChange,
    onContextLostChange,
    onReady,
  });

  callbacksRef.current = {
    onProgressChange,
    onPoemSelect,
    onPoemHover,
    onStudyArtifactHover,
    onStudyArtifactSelect,
    onCandleCycle,
    onHeroBookFlip,
    onSpatialBalanceChange,
    onContextLostChange,
    onReady,
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const manager = new UnspokenSceneManager(
      el,
      {
        onProgressChange: (p) => callbacksRef.current.onProgressChange(p),
        onPoemSelect: (poem) => callbacksRef.current.onPoemSelect(poem),
        onPoemHover: (poem, pos) => callbacksRef.current.onPoemHover(poem, pos),
        onStudyArtifactHover: (id, pos) =>
          callbacksRef.current.onStudyArtifactHover(id, pos),
        onStudyArtifactSelect: (id) =>
          callbacksRef.current.onStudyArtifactSelect(id),
        onCandleCycle: (w, prev) => callbacksRef.current.onCandleCycle(w, prev),
        onHeroBookFlip: () => callbacksRef.current.onHeroBookFlip(),
        onSpatialBalanceChange: (pan, near) =>
          callbacksRef.current.onSpatialBalanceChange(pan, near),
        onContextLostChange: (lost) =>
          callbacksRef.current.onContextLostChange(lost),
        onReady: () => callbacksRef.current.onReady(),
      },
      reducedMotion
    );

    sceneRef.current = manager;

    return () => {
      sceneRef.current = null;
      manager.dispose();
    };
    // Initialize WebGL scene once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setAutoOrbit(autoOrbit);
  }, [autoOrbit, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setMoodEffect(moodEffect);
  }, [moodEffect, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setQualityTier(qualityTier);
  }, [qualityTier, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPoems(poems);
  }, [poems, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setWhisperCounts(whisperCounts);
  }, [whisperCounts, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setCandleWarmth(candleWarmth);
  }, [candleWarmth, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setPresenceCount(presenceCount);
  }, [presenceCount, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setVolumeWing(activeWing);
  }, [activeWing, sceneRef]);

  useEffect(() => {
    sceneRef.current?.setHourTint(hourTint);
  }, [hourTint, sceneRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-0 select-none"
      aria-label="Interactive 3D Poetry Sanctuary"
    />
  );
};
