import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Database,
  Edit3,
  FileText,
  GripVertical,
  Headphones,
  Languages,
  Lock,
  MessageSquare,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  SPINE_FINISHES,
  type ListenerNoteItem,
  type MoodEffect,
  type PoemItem,
  type PoemLayoutStyle,
  type PoemResonanceCounts,
  type PromptItem,
  type SpineFinishId,
  type WhisperItem,
} from "../../data/poems";
import { extractPdfPoemData } from "../../lib/pdfTools";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  adviseSequelWithKiloAI,
  analyzePoemPdfWithKiloAI,
  ocrScannedPoemImagesWithKiloAI,
  translatePoemWithKiloAI,
} from "../../services/kiloAi";
import {
  seedStarterPoemsToSupabase,
  uploadMediaFile,
} from "../../services/poetryBackend";

interface AdminDashboardProps {
  poems: PoemItem[];
  whispers: WhisperItem[];
  listenerNotes: ListenerNoteItem[];
  prompts: PromptItem[];
  resonances: Record<string, PoemResonanceCounts>;
  onSavePoem: (poem: PoemItem) => Promise<{ cloudSynced: boolean; error?: string }>;
  onDeletePoem: (poemId: string) => Promise<{ cloudSynced: boolean; error?: string }>;
  onDeleteWhisper: (whisperId: string) => Promise<{ cloudSynced: boolean; error?: string }>;
  onDeleteListenerNote: (noteId: string) => Promise<{ cloudSynced: boolean; error?: string }>;
  onDeletePrompt: (promptId: string) => Promise<{ cloudSynced: boolean; error?: string }>;
  onRefreshData: () => Promise<void>;
  onBackToSanctuary: () => void;
}

const ROMAN_NUMERALS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
  "XIII",
  "XIV",
  "XV",
  "XVI",
  "XVII",
  "XVIII",
  "XIX",
  "XX",
];

function createBlankPoem(nextIndex: number): PoemItem {
  return {
    id: `poem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    number: ROMAN_NUMERALS[nextIndex] || String(nextIndex + 1),
    volume: "Volume II · First Light",
    title: "",
    theme: "Solitude",
    time: "3 min",
    writtenDate: "December 2026",
    moodEffect: "motes",
    layoutStyle: "free-verse",
    spineFinish: "obsidian",
    feelings: ["Quiet Hours"],
    nextPoemId: "",
    excerpt: "",
    dedication: "",
    marginNote: "",
    audioUrl: "",
    pdfUrl: "",
    coverImageUrl: "",
    translationLanguage: "",
    translationTitle: "",
    publishAt: "",
    previewSecret: "",
    published: true,
    sortOrder: nextIndex + 1,
    stanzas: [[""]],
  };
}

const PRODUCTION_HARDENING_SQL = `-- Run in Supabase SQL Editor when ready to restrict admin writes:
drop policy if exists "Anonymous console can manage poems" on public.poems;
create policy "Admin write poems"
  on public.poems for all
  to authenticated
  using (auth.jwt() ->> 'email' = 'YOUR_ADMIN_EMAIL')
  with check (auth.jwt() ->> 'email' = 'YOUR_ADMIN_EMAIL');

drop policy if exists "Anonymous console can delete whispers" on public.whispers;
create policy "Admin delete whispers"
  on public.whispers for delete
  to authenticated
  using (auth.jwt() ->> 'email' = 'YOUR_ADMIN_EMAIL');`;

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  poems,
  whispers,
  listenerNotes,
  prompts,
  resonances,
  onSavePoem,
  onDeletePoem,
  onDeleteWhisper,
  onDeleteListenerNote,
  onDeletePrompt,
  onRefreshData,
  onBackToSanctuary,
}) => {
  const [navTab, setNavTab] = useState<
    "library" | "compose" | "analytics" | "whispers" | "backend"
  >("library");
  const [editingPoem, setEditingPoem] = useState<PoemItem>(() =>
    createBlankPoem(poems.length)
  );
  const [stanzasText, setStanzasText] = useState("");
  const [feelingsText, setFeelingsText] = useState("Quiet Hours");
  const [translationText, setTranslationText] = useState("");
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [advisingSequel, setAdvisingSequel] = useState(false);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const [pdfBusyStage, setPdfBusyStage] = useState<
    "extracting" | "analyzing" | "ocr" | null
  >(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    filename: string;
  } | null>(null);
  const [draggedPoemId, setDraggedPoemId] = useState<string | null>(null);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [copiedHardening, setCopiedHardening] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  };

  const totalResonances = useMemo(() => {
    return Object.values(resonances).reduce(
      (sum, r) => sum + r.stayed + r.midnight + r.needed,
      0
    );
  }, [resonances]);

  const totalViews = useMemo(
    () => poems.reduce((sum, p) => sum + (p.viewCount ?? 0), 0),
    [poems]
  );

  const parseStanzas = (raw: string): string[][] => {
    return raw
      .split(/\n\s*\n/)
      .map((block) =>
        block
          .split("\n")
          .map((line) => line.trimEnd())
          .filter((line) => line.trim().length > 0)
      )
      .filter((stanza) => stanza.length > 0);
  };

  const estimateReadTime = (raw: string) => {
    const words = raw.trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(1, Math.round(words / 45));
    return `${mins} min`;
  };

  const startNewPoem = () => {
    const blank = createBlankPoem(poems.length);
    setEditingPoem(blank);
    setStanzasText("");
    setFeelingsText("Quiet Hours");
    setTranslationText("");
    setAiStatusNote(null);
    setNavTab("compose");
  };

  const startEditPoem = (poem: PoemItem) => {
    setEditingPoem({ ...poem });
    setStanzasText(poem.stanzas.map((s) => s.join("\n")).join("\n\n"));
    setFeelingsText((poem.feelings ?? []).join(", "));
    setTranslationText(
      poem.translationStanzas
        ? poem.translationStanzas.map((s) => s.join("\n")).join("\n\n")
        : ""
    );
    setAiStatusNote(null);
    setNavTab("compose");
  };

  const runAiFill = async (params: {
    rawText: string;
    titleSuggestion: string;
    fallbackStanzas: string[][];
    readTime?: string;
    pdfUrl?: string;
    pageCount?: number;
    stanzaPageMap?: number[];
  }) => {
    setPdfBusyStage("analyzing");
    try {
      const ai = await analyzePoemPdfWithKiloAI({
        rawText: params.rawText,
        titleSuggestion: params.titleSuggestion,
        fallbackStanzas: params.fallbackStanzas,
      });
      const resolvedStanzas = ai.stanzas?.length
        ? ai.stanzas
        : params.fallbackStanzas;
      const joined = resolvedStanzas.map((s) => s.join("\n")).join("\n\n");

      setStanzasText(joined);
      setFeelingsText(ai.feelings.join(", "));
      setEditingPoem((prev) => ({
        ...prev,
        title: ai.title,
        theme: ai.theme,
        volume: ai.volume,
        moodEffect: ai.moodEffect,
        layoutStyle: ai.layoutStyle,
        feelings: ai.feelings,
        dedication: ai.dedication,
        excerpt: ai.excerpt,
        marginNote: ai.marginNote,
        pacingNotes: ai.pacingNotes ?? prev.pacingNotes,
        estReadAloudSec: ai.estReadAloudSec ?? prev.estReadAloudSec,
        stanzas: resolvedStanzas,
        stanzaPageMap: params.stanzaPageMap ?? prev.stanzaPageMap,
        time: params.readTime ?? prev.time,
        pdfUrl: params.pdfUrl ?? prev.pdfUrl,
      }));

      const pageNote = params.pageCount
        ? `${params.pageCount} page${params.pageCount > 1 ? "s" : ""} read`
        : "Poem analyzed";

      if (ai.modelUsed === "local-fallback") {
        setAiStatusNote(
          `${pageNote} · PDF verses extracted locally. Review fields and push to sanctuary.`
        );
      } else {
        setAiStatusNote(
          `${pageNote} · Auto-filled by Kilo AI (${ai.modelUsed}). Review and click Push to Sanctuary.`
        );
      }
      showToast("AI finished reading your PDF and filled all poem fields.");
    } finally {
      setPdfBusyStage(null);
    }
  };

  const processSinglePdf = async (
    file: File,
    indexOffset: number,
    autoSave: boolean
  ) => {
    setPdfBusyStage("extracting");
    const [extracted, uploaded] = await Promise.all([
      extractPdfPoemData(file),
      uploadMediaFile(file, "pdfs"),
    ]);

    if (!extracted.rawText.trim() && extracted.ocrPageImages?.length) {
      setPdfBusyStage("ocr");
      const ocrResult = await ocrScannedPoemImagesWithKiloAI({
        images: extracted.ocrPageImages,
        titleSuggestion: extracted.titleSuggestion,
      });

      if (ocrResult) {
        const resolvedStanzas = ocrResult.stanzas?.length
          ? ocrResult.stanzas
          : [[ocrResult.title]];
        const item: PoemItem = {
          ...createBlankPoem(poems.length + indexOffset),
          title: ocrResult.title,
          theme: ocrResult.theme,
          volume: ocrResult.volume,
          moodEffect: ocrResult.moodEffect,
          layoutStyle: ocrResult.layoutStyle,
          feelings: ocrResult.feelings,
          dedication: ocrResult.dedication,
          excerpt: ocrResult.excerpt,
          marginNote: ocrResult.marginNote,
          stanzas: resolvedStanzas,
          stanzaPageMap: extracted.stanzaPageMap,
          time: extracted.readTime,
          pdfUrl: uploaded.url,
        };
        if (autoSave) {
          await onSavePoem(item);
        } else {
          setEditingPoem((prev) => ({
            ...prev,
            ...item,
            id: prev.id || item.id,
            number: prev.number || item.number,
            sortOrder: prev.sortOrder ?? item.sortOrder,
          }));
          setStanzasText(resolvedStanzas.map((s) => s.join("\n")).join("\n\n"));
          setFeelingsText(ocrResult.feelings.join(", "));
          setAiStatusNote(
            `Scanned PDF transcribed via Kilo Vision (${ocrResult.modelUsed}). Review and click Push to Sanctuary.`
          );
          showToast("Scanned PDF transcribed with Vision AI.");
        }
        setPdfBusyStage(null);
        return;
      }

      if (!autoSave) {
        setEditingPoem((prev) => ({
          ...prev,
          title: extracted.titleSuggestion,
          time: extracted.readTime,
          pdfUrl: uploaded.url,
          stanzaPageMap: extracted.stanzaPageMap,
        }));
        setAiStatusNote(
          "Scanned image PDF attached. Vision OCR is currently busy — readers can view the scanned PDF directly, and you can optionally type verses below for Read Aloud."
        );
        showToast("Scanned PDF attached cleanly.");
      } else {
        await onSavePoem({
          ...createBlankPoem(poems.length + indexOffset),
          title: extracted.titleSuggestion,
          time: extracted.readTime,
          pdfUrl: uploaded.url,
          stanzaPageMap: extracted.stanzaPageMap,
          stanzas: [[extracted.titleSuggestion]],
          excerpt: extracted.titleSuggestion,
        });
      }
      setPdfBusyStage(null);
      return;
    }

    if (autoSave) {
      setPdfBusyStage("analyzing");
      const ai = await analyzePoemPdfWithKiloAI({
        rawText: extracted.rawText,
        titleSuggestion: extracted.titleSuggestion,
        fallbackStanzas: extracted.stanzas,
      });
      const resolvedStanzas = ai.stanzas?.length ? ai.stanzas : extracted.stanzas;
      await onSavePoem({
        ...createBlankPoem(poems.length + indexOffset),
        title: ai.title,
        theme: ai.theme,
        volume: ai.volume,
        moodEffect: ai.moodEffect,
        layoutStyle: ai.layoutStyle,
        feelings: ai.feelings,
        dedication: ai.dedication,
        excerpt: ai.excerpt,
        marginNote: ai.marginNote,
        pacingNotes: ai.pacingNotes,
        estReadAloudSec: ai.estReadAloudSec,
        stanzas: resolvedStanzas,
        stanzaPageMap: extracted.stanzaPageMap,
        time: extracted.readTime,
        pdfUrl: uploaded.url,
      });
      setPdfBusyStage(null);
      return;
    }

    setEditingPoem((prev) => ({
      ...prev,
      title: extracted.titleSuggestion,
      time: extracted.readTime,
      pdfUrl: uploaded.url,
      stanzaPageMap: extracted.stanzaPageMap,
    }));

    await runAiFill({
      rawText: extracted.rawText,
      titleSuggestion: extracted.titleSuggestion,
      fallbackStanzas: extracted.stanzas,
      readTime: extracted.readTime,
      pdfUrl: uploaded.url,
      pageCount: extracted.pageCount,
      stanzaPageMap: extracted.stanzaPageMap,
    });
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setAiStatusNote(null);

    try {
      if (files.length === 1) {
        await processSinglePdf(files[0], 0, false);
      } else {
        // Suggestion #6: Batch Multi-PDF Queue -> AI extracts & pushes all poems automatically
        for (let i = 0; i < files.length; i++) {
          setBatchProgress({
            current: i + 1,
            total: files.length,
            filename: files[i].name,
          });
          await processSinglePdf(files[i], i, true);
        }
        setBatchProgress(null);
        showToast(`Published ${files.length} PDF poems directly to Sanctuary.`);
        setNavTab("library");
      }
    } catch (err) {
      setPdfBusyStage(null);
      setBatchProgress(null);
      showToast(err instanceof Error ? err.message : "Could not read PDF");
    } finally {
      e.target.value = "";
    }
  };

  const handleOneClickTranslate = async () => {
    const targetLang = editingPoem.translationLanguage?.trim() || "French";
    const parsed = parseStanzas(stanzasText);
    if (!parsed.length) {
      showToast("Add or upload poem text before translating.");
      return;
    }
    setTranslating(true);
    try {
      const res = await translatePoemWithKiloAI({
        title: editingPoem.title || "Untitled",
        stanzas: parsed,
        targetLanguage: targetLang,
      });
      if (!res) {
        showToast("Translation service busy — try again in a moment.");
        return;
      }
      setEditingPoem((prev) => ({
        ...prev,
        translationLanguage: targetLang,
        translationTitle: res.translatedTitle,
        translationStanzas: res.translatedStanzas,
      }));
      setTranslationText(
        res.translatedStanzas.map((s) => s.join("\n")).join("\n\n")
      );
      showToast(`Translated to ${targetLang} via ${res.modelUsed}.`);
    } finally {
      setTranslating(false);
    }
  };

  const handleAiSequelAdvisor = async () => {
    const candidates = poems.filter((p) => p.id !== editingPoem.id);
    if (!candidates.length || advisingSequel) return;
    setAdvisingSequel(true);
    try {
      const suggestion = await adviseSequelWithKiloAI({
        currentTitle: editingPoem.title || "Untitled Poem",
        currentTheme: editingPoem.theme,
        currentFeelings: feelingsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        candidates: candidates.map((c) => ({
          id: c.id,
          number: c.number,
          title: c.title,
          theme: c.theme,
        })),
      });
      if (suggestion) {
        setEditingPoem((prev) => ({ ...prev, nextPoemId: suggestion.suggestedId }));
        const target = candidates.find((c) => c.id === suggestion.suggestedId);
        showToast(
          `AI suggests "${target?.title ?? "Sequel"}": ${suggestion.reason}`
        );
      }
    } finally {
      setAdvisingSequel(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseStanzas(stanzasText);
    const hasPdf = Boolean(editingPoem.pdfUrl?.trim());
    if (!editingPoem.title.trim() || (!hasPdf && parsed.length === 0)) {
      showToast("Title and either a PDF file or poem stanzas are required.");
      return;
    }

    setSaving(true);
    try {
      const finalStanzas =
        parsed.length > 0 ? parsed : [[editingPoem.title.trim()]];
      const parsedTranslation = parseStanzas(translationText);
      const firstLine = finalStanzas[0]?.[0] || editingPoem.title;
      const feelings = feelingsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const payload: PoemItem = {
        ...editingPoem,
        title: editingPoem.title.trim(),
        excerpt: editingPoem.excerpt.trim() || firstLine,
        stanzas: finalStanzas,
        feelings: feelings.length > 0 ? feelings : [editingPoem.theme],
        nextPoemId: editingPoem.nextPoemId || undefined,
        translationStanzas:
          parsedTranslation.length > 0 ? parsedTranslation : undefined,
        time: editingPoem.time.trim() || estimateReadTime(stanzasText),
      };
      const result = await onSavePoem(payload);
      showToast(
        result.cloudSynced
          ? result.error
            ? `Synced "${payload.title}" (${result.error})`
            : `Published "${payload.title}" to Cloud`
          : result.error
            ? `Saved locally (${result.error})`
            : `Saved "${payload.title}" locally`
      );
      setNavTab("library");
    } finally {
      setSaving(false);
    }
  };

  const reorderPoems = async (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= poems.length || fromIndex === toIndex) return;
    const reordered = [...poems];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    for (let i = 0; i < reordered.length; i++) {
      const updated: PoemItem = {
        ...reordered[i],
        sortOrder: i + 1,
      };
      await onSavePoem(updated);
    }
    showToast("Updated 3D pedestal sequence.");
  };

  const handleBulkJsonUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PoemItem | PoemItem[];
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item.title && Array.isArray(item.stanzas)) {
          await onSavePoem({
            ...createBlankPoem(poems.length),
            ...item,
            id:
              item.id ||
              `poem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          });
        }
      }
      showToast(`Imported ${items.length} poem(s)`);
    } catch {
      showToast("Invalid JSON format.");
    }
    e.target.value = "";
  };

  const handleSeedSupabase = async () => {
    setSeeding(true);
    try {
      const res = await seedStarterPoemsToSupabase();
      if (res.ok) {
        await onRefreshData();
        showToast("Synced anthology to Supabase.");
      } else {
        showToast(
          res.error
            ? `Sync error: ${res.error}`
            : "Check Supabase credentials & schema.sql."
        );
      }
    } finally {
      setSeeding(false);
    }
  };

  const previewStanzas = useMemo(() => parseStanzas(stanzasText), [stanzasText]);
  const maxChartScore = useMemo(() => {
    let best = 1;
    for (const p of poems) {
      const r = resonances[p.id];
      const total = (r?.stayed ?? 0) + (r?.midnight ?? 0) + (r?.needed ?? 0);
      best = Math.max(best, p.viewCount ?? 0, total);
    }
    return best;
  }, [poems, resonances]);

  return (
    <div className="fixed inset-0 z-50 bg-[#111217] text-[#ccccdc] font-sans flex flex-col overflow-hidden">
      {/* Top Breadcrumb Bar */}
      <header className="h-14 px-4 sm:px-6 bg-[#181b1f] border-b border-[#2c3235] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-6 h-6 rounded-sm bg-[#FF9830]/15 border border-[#FF9830]/40 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9830]" />
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
            <span className="text-[#8e95a2] hidden sm:inline">Workspace</span>
            <span className="text-[#6e7681] hidden sm:inline">/</span>
            <span className="font-medium text-white">Console</span>
            <span className="text-[#6e7681]">/</span>
            <span className="text-[#FF9830] capitalize">{navTab}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden md:inline font-mono text-xs text-[#8e95a2]">
            {isSupabaseConfigured ? "Cloud Sync" : "Local Archive"} &middot; /zxc
          </span>
          <button
            type="button"
            onClick={onBackToSanctuary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#22252b] hover:bg-[#2c3235] border border-[#2c3235] text-white rounded-sm cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Site
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Navigation Rail */}
        <aside className="w-52 bg-[#181b1f] border-r border-[#2c3235] p-3 hidden md:flex flex-col justify-between shrink-0">
          <nav className="space-y-1">
            {(
              [
                ["library", "Poems Library", BookOpen],
                ["compose", "Upload PDF / Poem", Plus],
                ["analytics", "Analytics & Views", BarChart3],
                ["whispers", "Whispers & Prompts", MessageSquare],
                ["backend", "Supabase & Security", Database],
              ] as const
            ).map(([id, label, Icon]) => {
              const active = navTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === "compose" && navTab !== "compose") {
                      startNewPoem();
                    } else {
                      setNavTab(id);
                    }
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-sm cursor-pointer transition-colors ${
                    active
                      ? "bg-[#22252b] text-white border border-[#2c3235]"
                      : "text-[#9fa7b3] hover:text-white hover:bg-[#22252b]/50"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${active ? "text-[#FF9830]" : ""}`}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-3 bg-[#111217] border border-[#2c3235] rounded-sm space-y-1 text-[11px]">
            <div className="text-[#8e95a2]">Storage Engine</div>
            <div className="font-mono text-white">
              {isSupabaseConfigured ? "Supabase PostgreSQL" : "Browser Storage"}
            </div>
          </div>
        </aside>

        {/* Mobile Top Sub-Nav + Workspace */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="md:hidden flex border-b border-[#2c3235] bg-[#181b1f] overflow-x-auto">
            {(
              [
                ["library", "Library"],
                ["compose", "Upload"],
                ["analytics", "Analytics"],
                ["whispers", "Moderation"],
                ["backend", "Backend"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setNavTab(id)}
                className={`px-4 py-2.5 text-xs font-medium whitespace-nowrap ${
                  navTab === id
                    ? "text-[#FF9830] border-b-2 border-[#FF9830]"
                    : "text-[#9fa7b3]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {toast && (
              <div className="px-4 py-2.5 bg-[#181b1f] border border-[#73bf69]/50 text-[#73bf69] text-xs flex items-center gap-2 rounded-sm">
                <Check className="w-4 h-4" />
                <span>{toast}</span>
              </div>
            )}

            {/* Overview Metrics Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                ["Published Poems", String(poems.length)],
                ["PDF Manuscripts", String(poems.filter((p) => p.pdfUrl).length)],
                ["Total Opens", String(totalViews)],
                ["Total Resonances", String(totalResonances)],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-4"
                >
                  <div className="text-xs text-[#8e95a2]">{label}</div>
                  <div className="font-mono tabular-nums text-2xl font-medium text-white mt-1">
                    {val}
                  </div>
                </div>
              ))}
            </div>

            {navTab === "library" && (
              <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm">
                <div className="px-5 py-3.5 border-b border-[#2c3235] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Anthology Folios (Drag or use arrows to reorder 3D gallery)
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#22252b] hover:bg-[#2c3235] border border-[#2c3235] text-[#ccccdc] rounded-sm cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Import JSON
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => void handleBulkJsonUpload(e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={startNewPoem}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#3871dc] hover:bg-[#4980e8] text-white rounded-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Upload PDF(s)
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#2c3235] text-[#8e95a2] bg-[#14161a]">
                      <tr>
                        <th className="py-2.5 px-3 font-medium w-10">Order</th>
                        <th className="py-2.5 px-4 font-medium">No.</th>
                        <th className="py-2.5 px-4 font-medium">Title</th>
                        <th className="py-2.5 px-4 font-medium">Format</th>
                        <th className="py-2.5 px-4 font-medium">3D Mood</th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Opens
                        </th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2c3235]">
                      {poems.map((p, idx) => (
                        <tr
                          key={p.id}
                          draggable
                          onDragStart={() => setDraggedPoemId(p.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (!draggedPoemId) return;
                            const from = poems.findIndex((x) => x.id === draggedPoemId);
                            setDraggedPoemId(null);
                            if (from !== -1) void reorderPoems(from, idx);
                          }}
                          className="hover:bg-[#22252b]/60"
                        >
                          <td className="py-3 px-3 text-[#6e7681]">
                            <div className="flex items-center gap-1">
                              <GripVertical className="w-3.5 h-3.5 cursor-grab" />
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => void reorderPoems(idx, idx - 1)}
                                className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                                title="Move earlier"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === poems.length - 1}
                                onClick={() => void reorderPoems(idx, idx + 1)}
                                className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                                title="Move later"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-[#FF9830]">
                            {p.number}
                          </td>
                          <td className="py-3 px-4 font-medium text-white">
                            {p.title}
                            {p.publishAt && Date.parse(p.publishAt) > Date.now() && (
                              <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-[#FF9830]/15 text-[#FF9830] rounded-sm">
                                Scheduled
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#9fa7b3]">
                            {p.pdfUrl ? "PDF + Voice Text" : `${p.stanzas.length} stanzas`}
                          </td>
                          <td className="py-3 px-4 capitalize text-[#9fa7b3]">
                            {p.moodEffect}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {p.viewCount ?? 0}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => startEditPoem(p)}
                                className="p-1.5 text-[#9fa7b3] hover:text-white border border-[#2c3235] rounded-sm cursor-pointer"
                                title="Edit poem"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeletePoem(p.id).then((res) => {
                                    showToast(
                                      res.error
                                        ? `Removed locally (Cloud: ${res.error})`
                                        : `Removed "${p.title}"`
                                    );
                                  });
                                }}
                                className="p-1.5 text-[#9fa7b3] hover:text-[#ff8a96] border border-[#2c3235] rounded-sm cursor-pointer"
                                title="Delete poem"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {navTab === "compose" && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                {/* Editor Form */}
                <section className="xl:col-span-7 bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 sm:p-6">
                  <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#2c3235]">
                    <div>
                      <h2 className="text-base font-semibold text-white">
                        {poems.some((p) => p.id === editingPoem.id)
                          ? `Editing "${editingPoem.title}"`
                          : "Upload Poem PDF(s) — AI Auto-Fill & Batch Queue"}
                      </h2>
                      <p className="text-xs text-[#8e95a2] mt-0.5">
                        Select 1 PDF to review/edit before pushing, or select multiple PDFs at once to auto-fill and publish them as a batch.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNavTab("library")}
                      className="px-3 py-1.5 text-xs border border-[#2c3235] text-[#9fa7b3] hover:text-white rounded-sm cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>

                  {/* Single or Batch PDF Dropzone */}
                  <div className="mb-5 space-y-3">
                    <label className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border border-dashed border-[#3871dc]/70 hover:border-[#3871dc] bg-[#111217] rounded-sm cursor-pointer transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-sm bg-[#3871dc]/15 border border-[#3871dc]/40 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-[#3871dc]" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">
                            {batchProgress
                              ? `Batch Processing ${batchProgress.current}/${batchProgress.total}: ${batchProgress.filename}`
                              : pdfBusyStage === "extracting"
                                ? "Reading PDF pages..."
                                : pdfBusyStage === "ocr"
                                  ? "Running Vision OCR on scanned manuscript..."
                                  : pdfBusyStage === "analyzing"
                                    ? "AI is analyzing the whole poem & filling fields..."
                                    : editingPoem.pdfUrl
                                      ? "PDF Uploaded — Click to replace or batch-import"
                                      : "Upload 1 or Multiple Poem PDFs"}
                          </div>
                          <div className="text-xs text-[#8e95a2]">
                            {editingPoem.pdfUrl
                              ? "Original PDF manuscript ready inside the sanctuary + 3 Read Aloud voices"
                              : "Supports single, multi-page, and scanned poem PDFs · No audio or cover upload required"}
                          </div>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 text-xs font-medium bg-[#3871dc] text-white rounded-sm shrink-0">
                        {pdfBusyStage || batchProgress ? "Working..." : "Choose PDF(s)"}
                      </span>
                      <input
                        type="file"
                        multiple
                        accept="application/pdf,.pdf"
                        disabled={pdfBusyStage !== null || batchProgress !== null}
                        onChange={(e) => void handlePdfUpload(e)}
                        className="hidden"
                      />
                    </label>

                    {aiStatusNote && (
                      <div className="px-3.5 py-2.5 bg-[#111217] border border-[#FF9830]/40 text-xs text-[#ccccdc] flex items-center justify-between gap-3 rounded-sm">
                        <span className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#FF9830] shrink-0" />
                          <span>{aiStatusNote}</span>
                        </span>
                        {stanzasText.trim() && (
                          <button
                            type="button"
                            disabled={pdfBusyStage !== null}
                            onClick={() =>
                              void runAiFill({
                                rawText: stanzasText,
                                titleSuggestion: editingPoem.title || "Untitled Poem",
                                fallbackStanzas: parseStanzas(stanzasText),
                              })
                            }
                            className="px-2.5 py-1 text-[11px] border border-[#FF9830]/50 text-[#FF9830] hover:bg-[#FF9830]/10 rounded-sm cursor-pointer whitespace-nowrap"
                          >
                            Re-analyze
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div className="sm:col-span-2">
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Poem Title * (only item shown before opening)
                        </label>
                        <input
                          type="text"
                          required
                          value={editingPoem.title}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              title: e.target.value,
                            })
                          }
                          placeholder="e.g. Echoes in Amber"
                          className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Roman Numeral
                        </label>
                        <input
                          type="text"
                          value={editingPoem.number}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              number: e.target.value,
                            })
                          }
                          className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Theme / Mood
                        </label>
                        <input
                          type="text"
                          value={editingPoem.theme}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              theme: e.target.value,
                            })
                          }
                          className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          3D Mood Particles
                        </label>
                        <select
                          value={editingPoem.moodEffect}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              moodEffect: e.target.value as MoodEffect,
                            })
                          }
                          className="w-full h-9 px-2.5 text-xs bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                        >
                          <option value="motes">Midnight Motes</option>
                          <option value="rain">Rain Streaks</option>
                          <option value="embers">Warm Embers</option>
                          <option value="dawn">Golden Dawn</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Layout Preset
                        </label>
                        <select
                          value={editingPoem.layoutStyle || "free-verse"}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              layoutStyle: e.target.value as PoemLayoutStyle,
                            })
                          }
                          className="w-full h-9 px-2.5 text-xs bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                        >
                          <option value="free-verse">Free-Verse</option>
                          <option value="centered">Centered Stanzas</option>
                          <option value="staggered">Staggered Lines</option>
                          <option value="prose">Prose Poem</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Read Time
                        </label>
                        <input
                          type="text"
                          value={editingPoem.time}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              time: e.target.value,
                            })
                          }
                          className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1 inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Midnight Release
                        </label>
                        <input
                          type="datetime-local"
                          value={
                            editingPoem.publishAt
                              ? editingPoem.publishAt.slice(0, 16)
                              : ""
                          }
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              publishAt: e.target.value
                                ? new Date(e.target.value).toISOString()
                                : "",
                            })
                          }
                          className="w-full h-9 px-2 text-xs bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Volume Chamber Wing
                        </label>
                        <input
                          type="text"
                          value={editingPoem.volume}
                          onChange={(e) =>
                            setEditingPoem({
                              ...editingPoem,
                              volume: e.target.value,
                            })
                          }
                          className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Feeling Motifs (comma-separated)
                        </label>
                        <input
                          type="text"
                          value={feelingsText}
                          onChange={(e) => setFeelingsText(e.target.value)}
                          placeholder="3 AM, Closure, Yearning"
                          className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Continue To Sequel (Optional)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <select
                            value={editingPoem.nextPoemId || ""}
                            onChange={(e) =>
                              setEditingPoem({
                                ...editingPoem,
                                nextPoemId: e.target.value,
                              })
                            }
                            className="flex-1 h-9 px-2.5 text-xs bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                          >
                            <option value="">None (Standalone)</option>
                            {poems
                              .filter((p) => p.id !== editingPoem.id)
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.number}. {p.title}
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            disabled={advisingSequel || poems.length < 2}
                            onClick={() => void handleAiSequelAdvisor()}
                            className="h-9 px-2.5 text-[11px] bg-[#22252b] hover:bg-[#2c3235] border border-[#2c3235] text-[#FF9830] rounded-sm cursor-pointer disabled:opacity-45 shrink-0"
                            title="Ask Kilo AI to suggest the best sequel poem"
                          >
                            {advisingSequel ? "..." : "AI Pick"}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* 3D Book Spine Leather & Foil + Midnight Premiere Preview Token (#17, #18, #19) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          3D Folio Binding (Leather &amp; Foil)
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {(Object.keys(SPINE_FINISHES) as SpineFinishId[]).map(
                            (finishId) => {
                              const spec = SPINE_FINISHES[finishId];
                              const active =
                                (editingPoem.spineFinish || "obsidian") ===
                                finishId;
                              return (
                                <button
                                  key={finishId}
                                  type="button"
                                  onClick={() =>
                                    setEditingPoem({
                                      ...editingPoem,
                                      spineFinish: finishId,
                                    })
                                  }
                                  className={`px-2 py-1 text-[11px] border rounded-sm flex items-center gap-1.5 cursor-pointer ${
                                    active
                                      ? "border-[#FF9830] bg-[#22252b] text-white"
                                      : "border-[#2c3235] bg-[#111217] text-[#9fa7b3]"
                                  }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full border"
                                    style={{
                                      backgroundColor: spec.leatherHex,
                                      borderColor: spec.foilHex,
                                    }}
                                  />
                                  <span>{spec.label}</span>
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1 inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          Early-Reader Preview Passcode (Optional)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={28}
                            value={editingPoem.previewSecret || ""}
                            onChange={(e) =>
                              setEditingPoem({
                                ...editingPoem,
                                previewSecret: e.target.value,
                              })
                            }
                            placeholder="e.g. midnight-vip"
                            className="flex-1 h-9 px-2.5 text-xs bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                          />
                          {editingPoem.previewSecret?.trim() && (
                            <button
                              type="button"
                              onClick={() => {
                                const url = `${window.location.origin}/?poem=${encodeURIComponent(
                                  editingPoem.id
                                )}&preview=${encodeURIComponent(
                                  editingPoem.previewSecret!.trim()
                                )}`;
                                void navigator.clipboard.writeText(url);
                                setCopiedPreview(true);
                                window.setTimeout(
                                  () => setCopiedPreview(false),
                                  2000
                                );
                              }}
                              className="h-9 px-2.5 text-[11px] bg-[#22252b] border border-[#2c3235] text-white rounded-sm cursor-pointer shrink-0"
                            >
                              {copiedPreview ? "Copied" : "Copy Link"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {editingPoem.pacingNotes && (
                      <div className="px-3 py-2 bg-[#111217] border border-[#2c3235] rounded-sm text-xs text-[#9fa7b3] flex items-center justify-between gap-2">
                        <span>
                          <strong className="text-white">AI Pacing Note:</strong>{" "}
                          {editingPoem.pacingNotes}
                        </span>
                        {editingPoem.estReadAloudSec && (
                          <span className="font-mono text-[11px] text-[#FF9830] shrink-0">
                            ~{editingPoem.estReadAloudSec}s read-aloud
                          </span>
                        )}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        Dedication Line
                      </label>
                      <input
                        type="text"
                        value={editingPoem.dedication}
                        onChange={(e) =>
                          setEditingPoem({
                            ...editingPoem,
                            dedication: e.target.value,
                          })
                        }
                        placeholder="For the quiet hours before dawn"
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        Poem Text / Read-Aloud Script (auto-filled when PDF uploaded)
                      </label>
                      <textarea
                        rows={7}
                        value={stanzasText}
                        onChange={(e) => setStanzasText(e.target.value)}
                        placeholder={`Line one of first stanza,\nLine two of first stanza.\n\nLine one of second stanza...`}
                        className="w-full p-3 text-sm font-heading bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      />
                    </div>

                    {/* Optional Bilingual Translation with One-Click Kilo AI Translate */}
                    <details className="border border-[#2c3235] bg-[#111217] rounded-sm p-3">
                      <summary className="text-xs font-medium text-[#9fa7b3] cursor-pointer">
                        Bilingual Translation &amp; One-Click AI Translate
                      </summary>
                      <div className="mt-3 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={editingPoem.translationLanguage || ""}
                            onChange={(e) =>
                              setEditingPoem({
                                ...editingPoem,
                                translationLanguage: e.target.value,
                              })
                            }
                            placeholder="Language (e.g. French, Spanish)"
                            className="h-8 px-2.5 text-xs bg-[#181b1f] border border-[#2c3235] rounded-sm text-white"
                          />
                          <input
                            type="text"
                            value={editingPoem.translationTitle || ""}
                            onChange={(e) =>
                              setEditingPoem({
                                ...editingPoem,
                                translationTitle: e.target.value,
                              })
                            }
                            placeholder="Translated title"
                            className="h-8 px-2.5 text-xs bg-[#181b1f] border border-[#2c3235] rounded-sm text-white"
                          />
                          <button
                            type="button"
                            disabled={translating || !stanzasText.trim()}
                            onClick={() => void handleOneClickTranslate()}
                            className="h-8 px-3 text-xs font-medium bg-[#3871dc] hover:bg-[#4980e8] text-white rounded-sm cursor-pointer disabled:opacity-45 inline-flex items-center justify-center gap-1.5"
                          >
                            <Languages className="w-3.5 h-3.5" />
                            {translating ? "Translating..." : "Translate with AI"}
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={translationText}
                          onChange={(e) => setTranslationText(e.target.value)}
                          placeholder="Translated stanzas..."
                          className="w-full p-2.5 text-xs bg-[#181b1f] border border-[#2c3235] rounded-sm text-white"
                        />
                      </div>
                    </details>

                    <div>
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        Author&apos;s Margin Note
                      </label>
                      <textarea
                        rows={2}
                        value={editingPoem.marginNote}
                        onChange={(e) =>
                          setEditingPoem({
                            ...editingPoem,
                            marginNote: e.target.value,
                          })
                        }
                        placeholder="Backstory or reflection shown inside Margin Note tab..."
                        className="w-full p-3 text-xs bg-[#111217] border border-[#2c3235] rounded-sm text-white"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={saving || pdfBusyStage !== null}
                        className="px-5 py-2 text-xs font-medium bg-[#3871dc] hover:bg-[#4980e8] text-white rounded-sm cursor-pointer disabled:opacity-60"
                      >
                        {saving ? "Pushing to Sanctuary..." : "Push to Sanctuary"}
                      </button>
                    </div>
                  </form>
                </section>

                {/* Live Split-Screen Preview */}
                <aside className="xl:col-span-5 space-y-4">
                  <div className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 space-y-3">
                    <div className="text-[11px] uppercase tracking-wider text-[#FF9830]">
                      3D Folio Title Plaque Preview (What Readers See Before Clicking)
                    </div>
                    <div className="p-6 border border-[#DFA69E]/35 bg-[#0F0A0C] text-[#F3E1D3] text-center space-y-2">
                      <div className="text-[10px] tracking-[0.25em] uppercase text-[#DFA69E]">
                        {editingPoem.number || "I"} &middot; {editingPoem.theme}
                      </div>
                      <div className="font-heading text-2xl">
                        {editingPoem.title || "Untitled Piece"}
                      </div>
                      <div className="text-[10px] uppercase tracking-widest text-[#CBB3AC]">
                        {editingPoem.pdfUrl ? "Tap title to open PDF" : "Tap title to read"}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 space-y-3">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#8e95a2]">
                      <span>Reader Drawer Preview</span>
                      <span>{editingPoem.layoutStyle || "free-verse"}</span>
                    </div>
                    <div
                      className={`p-5 border border-[#DFA69E]/25 bg-[#0F0A0C] text-[#F3E1D3] max-h-[380px] overflow-y-auto space-y-4 ${
                        editingPoem.layoutStyle === "centered" ? "text-center" : ""
                      }`}
                    >
                      <h3 className="font-heading text-2xl">
                        {editingPoem.title || "Untitled Piece"}
                      </h3>
                      {editingPoem.dedication && (
                        <p className="font-heading italic text-sm text-[#CBB3AC]">
                          {editingPoem.dedication}
                        </p>
                      )}
                      {editingPoem.pdfUrl && (
                        <div className="p-3 border border-[#DFA69E]/25 text-xs text-[#DFA69E]">
                          PDF Manuscript attached &mdash; Readers choose &ldquo;Read Yourself (PDF)&rdquo; or &ldquo;Read Aloud&rdquo; (strictly view-only inside site).
                        </div>
                      )}
                      {previewStanzas.map((st, sIdx) => (
                        <div key={sIdx} className="space-y-1 font-heading text-base">
                          {st.map((ln, lIdx) => (
                            <p
                              key={lIdx}
                              className={
                                editingPoem.layoutStyle === "staggered" && lIdx % 2 === 1
                                  ? "pl-5"
                                  : ""
                              }
                            >
                              {ln}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </aside>
              </div>
            )}

            {navTab === "analytics" && (
              <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 space-y-5">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Poem Engagement Telemetry
                  </h2>
                  <p className="text-xs text-[#8e95a2] mt-0.5">
                    Opens, gift unsealings, and emotional resonances across all published pieces.
                  </p>
                </div>

                <div className="space-y-3">
                  {poems.map((p) => {
                    const r = resonances[p.id] ?? {
                      stayed: 0,
                      midnight: 0,
                      needed: 0,
                    };
                    const totalRes = r.stayed + r.midnight + r.needed;
                    const views = p.viewCount ?? 0;
                    const viewWidth = Math.round((views / maxChartScore) * 100);
                    const resWidth = Math.round((totalRes / maxChartScore) * 100);

                    return (
                      <div
                        key={p.id}
                        className="p-3 bg-[#111217] border border-[#2c3235] rounded-sm space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-white">
                            {p.number}. {p.title}
                          </span>
                          <span className="font-mono text-[#8e95a2]">
                            {views} opens &middot; {totalRes} resonances &middot; {p.giftOpens ?? 0} gifts
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-2 bg-[#181b1f] rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-[#3871dc]"
                              style={{ width: `${Math.max(2, viewWidth)}%` }}
                            />
                          </div>
                          <div className="h-2 bg-[#181b1f] rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-[#FF9830]"
                              style={{ width: `${Math.max(2, resWidth)}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[#8e95a2]">
                          <span className="inline-flex items-center gap-1.5 font-mono">
                            <Headphones className="w-3 h-3 text-[#FF9830]" />
                            Whisper {p.voiceStats?.whisper ?? 0} &middot; Baritone{" "}
                            {p.voiceStats?.baritone ?? 0} &middot; Storyteller{" "}
                            {p.voiceStats?.storyteller ?? 0}
                          </span>
                          {p.topHighlightedLine && (
                            <span className="italic text-[#ccccdc] truncate max-w-md">
                              Top line: “{p.topHighlightedLine}”
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {navTab === "whispers" && (
              <div className="space-y-5">
                <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5">
                  <h2 className="text-sm font-semibold text-white mb-4">
                    Reader Whispers Moderation
                  </h2>
                  {whispers.length === 0 ? (
                    <p className="text-xs text-[#8e95a2]">
                      No reader whispers have been submitted yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#2c3235]">
                      {whispers.map((w) => {
                        const poemTitle =
                          poems.find((p) => p.id === w.poemId)?.title ||
                          `Poem #${w.poemId}`;
                        return (
                          <div
                            key={w.id}
                            className="py-3 flex items-start justify-between gap-4"
                          >
                            <div>
                              <div className="text-xs text-[#8e95a2]">
                                <span className="text-[#FF9830] font-medium">
                                  {w.authorName}
                                </span>{" "}
                                on <span className="text-white">{poemTitle}</span>{" "}
                                &middot; {w.resonanceTag}
                              </div>
                              <p className="text-sm text-[#ccccdc] mt-1">
                                “{w.message}”
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteWhisper(w.id).then((res) => {
                                  showToast(
                                    res.error
                                      ? `Deleted locally (${res.error})`
                                      : "Whisper deleted"
                                  );
                                });
                              }}
                              className="p-1.5 text-[#9fa7b3] hover:text-[#ff8a96] border border-[#2c3235] rounded-sm cursor-pointer shrink-0"
                              title="Delete whisper"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Post-Listen Reader Notes Moderation (#21) */}
                <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Headphones className="w-4 h-4 text-[#FF9830]" />
                    <h2 className="text-sm font-semibold text-white">
                      Post-Listen Reader Notes ({listenerNotes.length})
                    </h2>
                  </div>
                  {listenerNotes.length === 0 ? (
                    <p className="text-xs text-[#8e95a2]">
                      No post-listen listener notes yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#2c3235]">
                      {listenerNotes.map((ln) => {
                        const poemTitle =
                          poems.find((p) => p.id === ln.poemId)?.title ||
                          `Poem #${ln.poemId}`;
                        return (
                          <div
                            key={ln.id}
                            className="py-3 flex items-start justify-between gap-4"
                          >
                            <div>
                              <div className="text-xs text-[#8e95a2]">
                                <span className="text-[#FF9830] font-medium">
                                  {ln.authorName}
                                </span>{" "}
                                listened with{" "}
                                <span className="text-white">{ln.voiceUsed}</span>{" "}
                                to <span className="text-white">{poemTitle}</span>
                              </div>
                              <p className="text-sm text-[#ccccdc] mt-1">
                                “{ln.note}”
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteListenerNote(ln.id).then((res) => {
                                  showToast(
                                    res.error
                                      ? `Deleted locally (${res.error})`
                                      : "Listener note deleted"
                                  );
                                });
                              }}
                              className="p-1.5 text-[#9fa7b3] hover:text-[#ff8a96] border border-[#2c3235] rounded-sm cursor-pointer shrink-0"
                              title="Delete listener note"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5">
                  <h2 className="text-sm font-semibold text-white mb-4">
                    “Words Left Unspoken” Prompt Wall
                  </h2>
                  {prompts.length === 0 ? (
                    <p className="text-xs text-[#8e95a2]">
                      No unspoken prompts submitted yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#2c3235]">
                      {prompts.map((pr) => (
                        <div
                          key={pr.id}
                          className="py-3 flex items-start justify-between gap-4"
                        >
                          <div>
                            <div className="text-xs text-[#FF9830]">
                              {pr.authorAlias}
                            </div>
                            <p className="text-sm text-[#ccccdc] mt-1">
                              “{pr.promptText}”
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void onDeletePrompt(pr.id).then((res) => {
                                showToast(
                                  res.error
                                    ? `Removed locally (${res.error})`
                                    : "Prompt removed"
                                );
                              });
                            }}
                            className="p-1.5 text-[#9fa7b3] hover:text-[#ff8a96] border border-[#2c3235] rounded-sm cursor-pointer shrink-0"
                            title="Delete prompt"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {navTab === "backend" && (
              <div className="space-y-5">
                <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-white">
                    Supabase PostgreSQL &amp; Storage Integration
                  </h2>
                  <p className="text-xs text-[#9fa7b3] leading-relaxed">
                    Status:{" "}
                    <strong className="text-white">
                      {isSupabaseConfigured
                        ? "Connected via VITE_SUPABASE_URL"
                        : "Waiting for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY"}
                    </strong>
                    . Run the updated SQL inside{" "}
                    <code className="font-mono text-[#FF9830]">
                      supabase/schema.sql
                    </code>{" "}
                    in your Supabase SQL Editor to add feelings, sequel chain, gift counter, PDF/translation columns, and the{" "}
                    <code className="font-mono text-[#FF9830]">poems-media</code>{" "}
                    Storage bucket.
                  </p>
                  <button
                    type="button"
                    disabled={!isSupabaseConfigured || seeding}
                    onClick={() => void handleSeedSupabase()}
                    className="px-4 py-2 text-xs font-medium bg-[#3871dc] hover:bg-[#4980e8] text-white rounded-sm cursor-pointer disabled:opacity-45"
                  >
                    {seeding
                      ? "Syncing Poems..."
                      : "Push Current Anthology to Supabase"}
                  </button>
                </section>

                <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#FF9830]" />
                      <h3 className="text-sm font-semibold text-white">
                        Production Security Hardening SQL
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(PRODUCTION_HARDENING_SQL);
                        setCopiedHardening(true);
                        window.setTimeout(() => setCopiedHardening(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#22252b] border border-[#2c3235] rounded-sm cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedHardening ? "Copied SQL" : "Copy Lockdown SQL"}
                    </button>
                  </div>
                  <p className="text-xs text-[#9fa7b3]">
                    Direct-link writes are enabled for anyone visiting <code className="text-white">/zxc</code>. When ready to lock writes down to authenticated accounts, replace <code className="text-white">YOUR_ADMIN_EMAIL</code> and run:
                  </p>
                  <pre className="p-3 bg-[#111217] border border-[#2c3235] text-[11px] font-mono text-[#ccccdc] overflow-x-auto">
                    {PRODUCTION_HARDENING_SQL}
                  </pre>
                </section>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
