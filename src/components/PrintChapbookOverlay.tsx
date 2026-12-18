import React, { useEffect } from "react";
import type { PoemItem } from "../data/poems";

interface PrintChapbookOverlayProps {
  poems: PoemItem[];
  onDone: () => void;
}

export const PrintChapbookOverlay: React.FC<PrintChapbookOverlayProps> = ({
  poems,
  onDone,
}) => {
  useEffect(() => {
    if (poems.length === 0) return;
    const timer = window.setTimeout(() => {
      window.print();
    }, 120);
    const onAfterPrint = () => onDone();
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, [poems, onDone]);

  if (poems.length === 0) return null;

  return (
    <div
      id="chapbook-print-root"
      className="fixed inset-0 z-[70] bg-white text-[#181316] p-8 overflow-y-auto"
    >
      <div className="max-w-lg mx-auto space-y-12">
        <div className="text-center py-12 border-b border-black/15 chapbook-page-break">
          <div className="font-sans text-[11px] tracking-[0.26em] uppercase text-[#7a4b48] mb-3">
            A5 Printable Chapbook Edition
          </div>
          <h1 className="font-heading text-4xl font-normal">The Unspoken</h1>
          <p className="font-heading italic text-base mt-2 text-black/65">
            Some feelings only make sense in words.
          </p>
        </div>

        {poems.map((p, idx) => (
          <article
            key={p.id}
            className={`space-y-4 ${
              idx < poems.length - 1 ? "chapbook-page-break pb-10" : ""
            }`}
          >
            <div className="font-sans text-[10px] tracking-[0.22em] uppercase text-[#7a4b48]">
              {p.number} &middot; {p.volume} &middot; {p.theme}
            </div>
            <h2 className="font-heading text-3xl font-normal">{p.title}</h2>
            {p.dedication && (
              <p className="font-heading italic text-sm text-black/65">
                {p.dedication}
              </p>
            )}
            <div className="space-y-4 pt-2 font-heading text-base leading-relaxed">
              {p.stanzas.map((stanza, sIdx) => (
                <div key={sIdx} className="space-y-0.5">
                  {stanza.map((line, lIdx) => (
                    <p key={lIdx}>{line}</p>
                  ))}
                </div>
              ))}
            </div>
            {p.marginNote && (
              <p className="pt-4 border-t border-black/10 font-sans text-xs text-black/65">
                Note: {p.marginNote}
              </p>
            )}
          </article>
        ))}

        <div className="pt-6 text-center print:hidden">
          <button
            type="button"
            onClick={onDone}
            className="px-4 py-2 text-xs uppercase tracking-wider bg-[#181316] text-white cursor-pointer"
          >
            Close Print View
          </button>
        </div>
      </div>
    </div>
  );
};
