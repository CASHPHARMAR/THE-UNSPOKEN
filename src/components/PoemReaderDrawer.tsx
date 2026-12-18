import React, { useEffect } from "react";
import { POEMS, type PoemItem } from "../data/poems";

interface PoemReaderDrawerProps {
  poem: PoemItem | null;
  onClose: () => void;
  onSelectPoem: (poem: PoemItem) => void;
}

export const PoemReaderDrawer: React.FC<PoemReaderDrawerProps> = ({
  poem,
  onClose,
  onSelectPoem,
}) => {
  useEffect(() => {
    if (!poem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [poem, onClose]);

  if (!poem) return null;

  const currentIdx = POEMS.findIndex((p) => p.id === poem.id);
  const prevPoem = POEMS[(currentIdx - 1 + POEMS.length) % POEMS.length];
  const nextPoem = POEMS[(currentIdx + 1) % POEMS.length];

  return (
    <aside
      className="fixed top-20 right-4 sm:right-8 bottom-28 w-[min(430px,calc(100vw-2rem))] z-30 border flex flex-col justify-between overflow-hidden shadow-2xl bg-[#0F0A0C]/96 border-[#DFA69E]/26 text-[#F3E1D3]"
      aria-label={`Reading ${poem.title}`}
    >
      {/* Header */}
      <div className="px-6 pt-5 pb-4 border-b border-[#DFA69E]/18 flex items-start justify-between gap-4">
        <div>
          <div className="font-sans text-xs tracking-wider uppercase flex items-center gap-2 text-[#CBB3AC]">
            <span className="text-[#DFA69E] font-medium">{poem.number}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{poem.theme}</span>
            <span aria-hidden="true">&middot;</span>
            <span>{poem.time}</span>
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-normal mt-1.5 leading-snug text-[#F3E1D3]">
            {poem.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/25 text-[#F3E1D3] transition-colors cursor-pointer shrink-0 hover:border-[#DFA69E] hover:text-[#DFA69E]"
          aria-label="Close poem reader"
        >
          Close
        </button>
      </div>

      {/* Scrollable Stanzas */}
      <div className="px-6 py-5 overflow-y-auto flex-1 space-y-6">
        <p className="font-heading italic text-base text-[#CBB3AC]">
          {poem.dedication}
        </p>
        <div className="space-y-5">
          {poem.stanzas.map((stanza, sIdx) => (
            <div key={sIdx} className="space-y-1">
              {stanza.map((line, lIdx) => (
                <p
                  key={lIdx}
                  className="font-heading text-lg sm:text-[1.22rem] leading-relaxed text-[#F3E1D3]"
                >
                  {line}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="px-6 py-3.5 border-t border-[#DFA69E]/18 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onSelectPoem(prevPoem)}
          className="text-xs font-sans tracking-wider uppercase text-[#CBB3AC] transition-colors cursor-pointer hover:text-[#DFA69E]"
        >
          &larr; {prevPoem.number}. Previous
        </button>
        <button
          type="button"
          onClick={() => onSelectPoem(nextPoem)}
          className="text-xs font-sans tracking-wider uppercase text-[#DFA69E] hover:underline underline-offset-4 transition-colors cursor-pointer"
        >
          {nextPoem.number}. Next &rarr;
        </button>
      </div>
    </aside>
  );
};
