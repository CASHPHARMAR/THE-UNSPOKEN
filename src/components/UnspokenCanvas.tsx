import React, { useEffect, useRef } from "react";
import type { PoemItem } from "../data/poems";
import { UnspokenSceneManager } from "../three/UnspokenSceneManager";

interface UnspokenCanvasProps {
  sceneRef: React.MutableRefObject<UnspokenSceneManager | null>;
  autoOrbit: boolean;
  reducedMotion: boolean;
  onProgressChange: (progress: number) => void;
  onPoemSelect: (poem: PoemItem | null) => void;
  onPoemHover: (
    poem: PoemItem | null,
    screenPos?: { x: number; y: number }
  ) => void;
  onContextLostChange: (lost: boolean) => void;
  onReady: () => void;
}

export const UnspokenCanvas: React.FC<UnspokenCanvasProps> = ({
  sceneRef,
  autoOrbit,
  reducedMotion,
  onProgressChange,
  onPoemSelect,
  onPoemHover,
  onContextLostChange,
  onReady,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({
    onProgressChange,
    onPoemSelect,
    onPoemHover,
    onContextLostChange,
    onReady,
  });

  callbacksRef.current = {
    onProgressChange,
    onPoemSelect,
    onPoemHover,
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
    // Initialize WebGL scene exactly once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.setAutoOrbit(autoOrbit);
  }, [autoOrbit, sceneRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 w-full h-full z-0 select-none"
      aria-label="Interactive 3D Poetry Sanctuary"
    />
  );
};
