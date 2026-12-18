import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Database,
  Edit3,
  FileText,
  MessageSquare,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  MoodEffect,
  PoemItem,
  PoemLayoutStyle,
  PoemResonanceCounts,
  PromptItem,
  WhisperItem,
} from "../../data/poems";
import { extractPdfPoemData } from "../../lib/pdfTools";
import { isSupabaseConfigured } from "../../lib/supabase";
import { analyzePoemPdfWithKiloAI } from "../../services/kiloAi";
import {
  seedStarterPoemsToSupabase,
  uploadMediaFile,
} from "../../services/poetryBackend";

interface AdminDashboardProps {
  poems: PoemItem[];
  whispers: WhisperItem[];
  prompts: PromptItem[];
  resonances: Record<string, PoemResonanceCounts>;
  onSavePoem: (poem: PoemItem) => Promise<{ cloudSynced: boolean; error?: string }>;
  onDeletePoem: (poemId: string) => Promise<{ cloudSynced: boolean; error?: string }>;
  onDeleteWhisper: (whisperId: string) => Promise<{ cloudSynced: boolean; error?: string }>;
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
];

function createBlankPoem(nextIndex: number): PoemItem {
  return {
    id: `poem-${Date.now()}`,
    number: ROMAN_NUMERALS[nextIndex] || String(nextIndex + 1),
    volume: "Volume II · First Light",
    title: "",
    theme: "Solitude",
    time: "3 min",
    writtenDate: "December 2026",
    moodEffect: "motes",
    layoutStyle: "free-verse",
    excerpt: "",
    dedication: "",
    marginNote: "",
    audioUrl: "",
    pdfUrl: "",
    coverImageUrl: "",
    translationLanguage: "",
    translationTitle: "",
    publishAt: "",
    published: true,
    sortOrder: nextIndex + 1,
    stanzas: [[""]],
  };
}

const PRODUCTION_HARDENING_SQL = `-- Run in Supabase SQL Editor when ready to restrict admin writes:
drop policy if exists "Anon write poems" on public.poems;
create policy "Admin write poems"
  on public.poems for all
  to authenticated
  using (auth.jwt() ->> 'email' = 'YOUR_ADMIN_EMAIL')
  with check (auth.jwt() ->> 'email' = 'YOUR_ADMIN_EMAIL');

drop policy if exists "Anon delete whispers" on public.whispers;
create policy "Admin delete whispers"
  on public.whispers for delete
  to authenticated
  using (auth.jwt() ->> 'email' = 'YOUR_ADMIN_EMAIL');`;

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  poems,
  whispers,
  prompts,
  resonances,
  onSavePoem,
  onDeletePoem,
  onDeleteWhisper,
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
  const [translationText, setTranslationText] = useState("");
  const [saving, setSaving] = useState(false);
  const [pdfBusyStage, setPdfBusyStage] = useState<
    "extracting" | "analyzing" | null
  >(null);
  const [aiStatusNote, setAiStatusNote] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [copiedHardening, setCopiedHardening] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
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
    setTranslationText("");
    setAiStatusNote(null);
    setNavTab("compose");
  };

  const startEditPoem = (poem: PoemItem) => {
    setEditingPoem({ ...poem });
    setStanzasText(poem.stanzas.map((s) => s.join("\n")).join("\n\n"));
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
      setEditingPoem((prev) => ({
        ...prev,
        title: ai.title,
        theme: ai.theme,
        volume: ai.volume,
        moodEffect: ai.moodEffect,
        layoutStyle: ai.layoutStyle,
        dedication: ai.dedication,
        excerpt: ai.excerpt,
        marginNote: ai.marginNote,
        stanzas: resolvedStanzas,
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

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfBusyStage("extracting");
    setAiStatusNote(null);
    try {
      const [extracted, uploaded] = await Promise.all([
        extractPdfPoemData(file),
        uploadMediaFile(file, "pdfs"),
      ]);

      setEditingPoem((prev) => ({
        ...prev,
        title: extracted.titleSuggestion,
        time: extracted.readTime,
        pdfUrl: uploaded.url,
      }));

      if (!extracted.rawText.trim()) {
        setPdfBusyStage(null);
        setAiStatusNote(
          "PDF attached, though no selectable text was found inside it (it may be an image scan). Paste poem lines below for Read Aloud & AI fill."
        );
        showToast("PDF attached (scanned image PDF detected).");
        return;
      }

      await runAiFill({
        rawText: extracted.rawText,
        titleSuggestion: extracted.titleSuggestion,
        fallbackStanzas: extracted.stanzas,
        readTime: extracted.readTime,
        pdfUrl: uploaded.url,
        pageCount: extracted.pageCount,
      });
    } catch (err) {
      setPdfBusyStage(null);
      showToast(err instanceof Error ? err.message : "Could not read PDF");
    } finally {
      e.target.value = "";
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
      const payload: PoemItem = {
        ...editingPoem,
        title: editingPoem.title.trim(),
        excerpt: editingPoem.excerpt.trim() || firstLine,
        stanzas: finalStanzas,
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

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(poems, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "anthology-export.json";
    a.click();
    URL.revokeObjectURL(url);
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
      {/* Top Grafana Breadcrumb Bar */}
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
                  <h2 className="text-sm font-semibold text-white">
                    Anthology Folios
                  </h2>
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
                      onClick={handleExportJson}
                      className="px-3 py-1.5 text-xs bg-[#22252b] hover:bg-[#2c3235] border border-[#2c3235] text-[#ccccdc] rounded-sm cursor-pointer"
                    >
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={startNewPoem}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#3871dc] hover:bg-[#4980e8] text-white rounded-sm cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Upload PDF / Poem
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#2c3235] text-[#8e95a2] bg-[#14161a]">
                      <tr>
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
                      {poems.map((p) => (
                        <tr key={p.id} className="hover:bg-[#22252b]/60">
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
                          : "Upload Poem PDF (AI Auto-Fill)"}
                      </h2>
                      <p className="text-xs text-[#8e95a2] mt-0.5">
                        Just upload your poem PDF — AI reads the full manuscript, fills every field automatically, and prepares the 3-voice Read Aloud track.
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

                  {/* Single Streamlined PDF Dropzone */}
                  <div className="mb-5 space-y-3">
                    <label className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border border-dashed border-[#3871dc]/70 hover:border-[#3871dc] bg-[#111217] rounded-sm cursor-pointer transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-sm bg-[#3871dc]/15 border border-[#3871dc]/40 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-[#3871dc]" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-white">
                            {pdfBusyStage === "extracting"
                              ? "Reading PDF pages..."
                              : pdfBusyStage === "analyzing"
                                ? "AI is analyzing the whole poem & filling fields..."
                                : editingPoem.pdfUrl
                                  ? "PDF Uploaded — Click to replace PDF"
                                  : "Upload Poem PDF (Only file needed)"}
                          </div>
                          <div className="text-xs text-[#8e95a2]">
                            {editingPoem.pdfUrl
                              ? "Original PDF manuscript ready for 3D viewer + 3 Read Aloud voices"
                              : "Supports single or multi-page poem PDFs · No audio or cover upload required"}
                          </div>
                        </div>
                      </div>
                      <span className="px-3 py-1.5 text-xs font-medium bg-[#3871dc] text-white rounded-sm shrink-0">
                        {pdfBusyStage ? "Working..." : "Choose PDF"}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        disabled={pdfBusyStage !== null}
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs text-[#9fa7b3] mb-1">
                          Volume Name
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

                    {/* Optional Bilingual Translation */}
                    <details className="border border-[#2c3235] bg-[#111217] rounded-sm p-3">
                      <summary className="text-xs font-medium text-[#9fa7b3] cursor-pointer">
                        Optional Bilingual Translation
                      </summary>
                      <div className="mt-3 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={editingPoem.translationLanguage || ""}
                            onChange={(e) =>
                              setEditingPoem({
                                ...editingPoem,
                                translationLanguage: e.target.value,
                              })
                            }
                            placeholder="Language (e.g. French)"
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
                          PDF Manuscript attached &mdash; Readers choose &ldquo;Read Yourself (PDF)&rdquo; or &ldquo;Read Aloud&rdquo;.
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
                    Opens and emotional resonances across all published pieces.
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
                            {views} opens &middot; {totalRes} resonances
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
                    in your Supabase SQL Editor to add PDF/translation columns, the{" "}
                    <code className="font-mono text-[#FF9830]">prompts</code> table,
                    and the{" "}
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
