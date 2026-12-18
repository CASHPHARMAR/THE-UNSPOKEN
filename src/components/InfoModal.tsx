import React, { useEffect } from "react";
import { LEGAL_DOCUMENTS, STUDY_ARTIFACTS, type StudyArtifact } from "../data/poems";

export type ModalContentKind =
  | "privacy"
  | "guidelines"
  | StudyArtifact["id"]
  | null;

interface InfoModalProps {
  kind: ModalContentKind;
  onClose: () => void;
}

export const InfoModal: React.FC<InfoModalProps> = ({ kind, onClose }) => {
  useEffect(() => {
    if (!kind) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [kind, onClose]);

  if (!kind) return null;

  const doc =
    kind === "privacy" || kind === "guidelines"
      ? LEGAL_DOCUMENTS[kind]
      : {
          title: STUDY_ARTIFACTS[kind].title,
          subtitle: STUDY_ARTIFACTS[kind].kicker,
          paragraphs: STUDY_ARTIFACTS[kind].paragraphs,
        };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg border p-6 sm:p-8 shadow-2xl bg-[#0F0A0C] border-[#DFA69E]/28 text-[#F3E1D3] light:bg-[#FBF7F2] light:border-[#8A5C5A]/28 light:text-[#1C1618]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <span className="font-sans text-xs tracking-[0.2em] uppercase text-[#DFA69E] light:text-[#9A5B58] block mb-1">
              {doc.subtitle}
            </span>
            <h2 id="info-modal-title" className="font-heading text-3xl font-normal">
              {doc.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-sans tracking-wider uppercase border border-[#DFA69E]/25 text-[#F3E1D3] hover:border-[#DFA69E] hover:text-[#DFA69E] light:border-[#8A5C5A]/30 light:text-[#1C1618] light:hover:border-[#9A5B58] light:hover:text-[#9A5B58] cursor-pointer"
          >
            Close
          </button>
        </div>
        <div className="space-y-4 font-sans text-sm leading-relaxed text-[#CBB3AC] light:text-[#5D4F52]">
          {doc.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
    </div>
  );
};
