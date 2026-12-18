import React, { useEffect, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { FRAME_COUNT, frameSrc } from "../config/site";

interface FrameArchiveModalProps {
  open: boolean;
  onClose: () => void;
}

export const FrameArchiveModal: React.FC<FrameArchiveModalProps> = ({
  open,
  onClose,
}) => {
  const [frame, setFrame] = useState(1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!open || !playing) return;
    const id = window.setInterval(() => {
      setFrame((prev) => (prev >= FRAME_COUNT ? 1 : prev + 1));
    }, 65);
    return () => clearInterval(id);
  }, [open, playing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82"
      role="dialog"
      aria-modal="true"
      aria-label="2D Filmstrip Archive Viewer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl border p-5 sm:p-6 shadow-2xl bg-[#0F0A0C] border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/28 light:text-[#1C1618]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <span className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58]">
              Low-Power Edition &middot; {FRAME_COUNT} Frames
            </span>
            <h3 className="font-heading text-2xl font-normal">
              2D Book Opening Filmstrip
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
            aria-label="Close filmstrip viewer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative aspect-video bg-[#0B080A] border border-[#DFA69E]/15 overflow-hidden mb-4 flex items-center justify-center">
          <img
            src={frameSrc(isMobile ? "mobile" : "desktop", frame)}
            alt={`The Unspoken opening frame ${frame}`}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer shrink-0"
          >
            {playing ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Play
              </>
            )}
          </button>
          <input
            type="range"
            min={1}
            max={FRAME_COUNT}
            value={frame}
            onChange={(e) => {
              setPlaying(false);
              setFrame(Number(e.target.value));
            }}
            className="unspoken-slider flex-1"
            aria-label="Scrub 2D archive frames"
          />
          <span className="font-mono text-xs tabular-nums w-16 text-right text-[#CBB3AC] light:text-[#5D4F52]">
            {String(frame).padStart(2, "0")}/{FRAME_COUNT}
          </span>
        </div>
      </div>
    </div>
  );
};
