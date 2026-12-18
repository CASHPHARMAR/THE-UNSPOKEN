import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, X } from "lucide-react";
import type { PoemItem } from "../data/poems";

interface QuoteCardModalProps {
  poem: PoemItem | null;
  initialStanzaIndex?: number;
  onClose: () => void;
}

export const QuoteCardModal: React.FC<QuoteCardModalProps> = ({
  poem,
  initialStanzaIndex = 0,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stanzaIdx, setStanzaIdx] = useState(initialStanzaIndex);
  const [cardStyle, setCardStyle] = useState<"midnight" | "ivory">("midnight");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setStanzaIdx(initialStanzaIndex);
  }, [initialStanzaIndex, poem]);

  useEffect(() => {
    if (!poem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [poem, onClose]);

  const activeLines =
    poem?.stanzas[stanzaIdx] ?? poem?.stanzas[0] ?? [poem?.excerpt || ""];

  useEffect(() => {
    if (!poem || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = 1080;
    const h = 1350;
    canvas.width = w;
    canvas.height = h;

    const isDark = cardStyle === "midnight";
    const bg1 = isDark ? "#120B0E" : "#F8F2EA";
    const bg2 = isDark ? "#080608" : "#EDE3D7";
    const textMain = isDark ? "#F3E1D3" : "#1C1618";
    const textMuted = isDark ? "#CBB3AC" : "#625356";
    const accent = isDark ? "#DFA69E" : "#9A5B58";

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, bg1);
    grad.addColorStop(1, bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Outer & inner hairline frames
    ctx.strokeStyle = isDark
      ? "rgba(223,166,158,0.28)"
      : "rgba(154,91,88,0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, w - 112, h - 112);
    ctx.strokeRect(74, 74, w - 148, h - 148);

    // 4-point star emblem at top
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(w / 2, 142);
    ctx.quadraticCurveTo(w / 2 + 4, 160, w / 2 + 22, 164);
    ctx.quadraticCurveTo(w / 2 + 4, 168, w / 2, 186);
    ctx.quadraticCurveTo(w / 2 - 4, 168, w / 2 - 22, 164);
    ctx.quadraticCurveTo(w / 2 - 4, 160, w / 2, 142);
    ctx.fill();

    // Kicker
    ctx.textAlign = "center";
    ctx.fillStyle = accent;
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${poem.number}  ·  ${poem.theme.toUpperCase()}`,
      w / 2,
      242
    );

    // Stanza lines centered vertically
    ctx.fillStyle = textMain;
    ctx.font = 'italic 400 50px "Cormorant Garamond", Georgia, serif';
    const lineHeight = 76;
    const totalHeight = activeLines.length * lineHeight;
    const startY = Math.max(410, h / 2 - totalHeight / 2);

    activeLines.forEach((line, idx) => {
      ctx.fillText(line, w / 2, startY + idx * lineHeight);
    });

    // Divider
    const divY = startY + totalHeight + 70;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 70, divY);
    ctx.lineTo(w / 2 + 70, divY);
    ctx.stroke();

    // Title & Author Footer
    ctx.fillStyle = textMain;
    ctx.font = '500 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(poem.title, w / 2, divY + 64);

    ctx.fillStyle = textMuted;
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("THE UNSPOKEN  ·  CALVIN SELASSIE", w / 2, h - 135);
  }, [poem, stanzaIdx, cardStyle, activeLines]);

  if (!poem) return null;

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `the-unspoken-${poem.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    a.click();
  };

  const handleCopy = async () => {
    const text = `“${activeLines.join("\n")}”\n— ${poem.title}, The Unspoken (Calvin Selassie)`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-label="Export shareable quote card"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl border p-5 sm:p-6 shadow-2xl bg-[#0F0A0C] border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/28 light:text-[#1C1618] grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Canvas Preview */}
        <div className="mx-auto w-[240px] sm:w-[260px] border border-[#DFA69E]/20 light:border-[#8A5C5A]/20">
          <canvas ref={canvasRef} className="w-full h-auto block" />
        </div>

        {/* Controls */}
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58] block mb-1">
                Quote Card Studio
              </span>
              <h3 className="font-heading text-2xl font-normal">
                {poem.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 border border-[#DFA69E]/25 text-[#CBB3AC] hover:text-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52] cursor-pointer"
              aria-label="Close quote card modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Stanza selector */}
          <div>
            <p className="font-sans text-xs tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] mb-2">
              Select Stanza
            </p>
            <div className="flex flex-wrap gap-1.5">
              {poem.stanzas.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStanzaIdx(idx)}
                  className={`px-3 py-1.5 text-xs font-sans tracking-wider uppercase border cursor-pointer transition-colors ${
                    stanzaIdx === idx
                      ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2] light:border-[#9A5B58]"
                      : "border-[#DFA69E]/25 text-[#CBB3AC] hover:border-[#DFA69E] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                  }`}
                >
                  Stanza {idx + 1}
                </button>
              ))}
            </div>
          </div>

          {/* Card Paper Theme */}
          <div>
            <p className="font-sans text-xs tracking-wider uppercase text-[#CBB3AC] light:text-[#5D4F52] mb-2">
              Card Edition
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCardStyle("midnight")}
                className={`px-3 py-1.5 text-xs font-sans tracking-wider uppercase border cursor-pointer ${
                  cardStyle === "midnight"
                    ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold"
                    : "border-[#DFA69E]/25 text-[#CBB3AC] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                }`}
              >
                Midnight Velvet
              </button>
              <button
                type="button"
                onClick={() => setCardStyle("ivory")}
                className={`px-3 py-1.5 text-xs font-sans tracking-wider uppercase border cursor-pointer ${
                  cardStyle === "ivory"
                    ? "bg-[#DFA69E] text-[#0E090B] border-[#DFA69E] font-semibold light:bg-[#9A5B58] light:text-[#FBF7F2]"
                    : "border-[#DFA69E]/25 text-[#CBB3AC] light:border-[#8A5C5A]/25 light:text-[#5D4F52]"
                }`}
              >
                Ivory Parchment
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-sans font-semibold tracking-wider uppercase bg-[#DFA69E] hover:bg-[#e8b9b1] text-[#0E090B] light:bg-[#9A5B58] light:text-[#FBF7F2] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download PNG
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/30 text-[#F3E1D3] hover:border-[#DFA69E] light:border-[#8A5C5A]/30 light:text-[#1C1618] cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#DFA69E]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              {copied ? "Copied Verse" : "Copy Verse"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
