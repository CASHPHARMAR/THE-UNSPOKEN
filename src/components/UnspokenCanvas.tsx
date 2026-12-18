import React, { useEffect, useRef } from "react";
import type { MoodEffect, PoemItem, StudyArtifact } from "../data/poems";
import {
  UnspokenSceneManager,
  type QualityTier,
} from "../three/UnspokenSceneManager";

interface UnspokenCanvasProps {
  sceneRef: React.MutableRefObject<UnspokenSceneManager | null>;
  poems: PoemItem[];
  theme: "dark" | "light";
  moodEffect: MoodEffect;
  qualityTier: QualityTier;
  autoOrbit: boolean;
  reducedMotion: boolean;
  onProgressChange: (progress: number) => void;
  onPoemSelect: (poem: PoemItem | null) => void;
  onPoemHover: (
    poem: PoemItem | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onStudyArtifactHover: (
    artifactId: StudyArtifact["id"] | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onStudyArtifactSelect: (artifactId: StudyArtifact["id"]) => void;
  onContextLostChange: (lost: boolean) => void;
  onReady: () => void;
}

export const UnspokenCanvas: React.FC<UnspokenCanvasProps> = ({
  sceneRef,
  poems,
  theme,
  moodEffect,
  qualityTier,
  autoOrbit,
  reducedMotion,
  onProgressChange,
  onPoemSelect,
  onPoemHover,
  onStudyArtifactHover,
  onStudyArtifactSelect,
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
    onContextLostChange,
    onReady,
  });

  callbacksRef.current = {
    onProgressChange,
    onPoemSelect,
    onPoemHover,
    onStudyArtifactHover,
    onStudyArtifactSelect,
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

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-0 select-none"
      aria-label="Interactive 3D Poetry Sanctuary"
    />
  );
};
