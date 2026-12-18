import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Database,
  Edit3,
  LogOut,
  MessageSquare,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  MoodEffect,
  PoemItem,
  PoemResonanceCounts,
  WhisperItem,
} from "../../data/poems";
import { isSupabaseConfigured } from "../../lib/supabase";
import {
  seedStarterPoemsToSupabase,
  type AdminSession,
} from "../../services/poetryBackend";

interface AdminDashboardProps {
  session: AdminSession;
  poems: PoemItem[];
  whispers: WhisperItem[];
  resonances: Record<string, PoemResonanceCounts>;
  onSavePoem: (poem: PoemItem) => Promise<void>;
  onDeletePoem: (poemId: string) => Promise<void>;
  onDeleteWhisper: (whisperId: string) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onSignOut: () => Promise<void>;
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
    excerpt: "",
    dedication: "",
    marginNote: "",
    audioUrl: "",
    published: true,
    sortOrder: nextIndex + 1,
    stanzas: [[""]],
  };
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  session,
  poems,
  whispers,
  resonances,
  onSavePoem,
  onDeletePoem,
  onDeleteWhisper,
  onRefreshData,
  onSignOut,
  onBackToSanctuary,
}) => {
  const [navTab, setNavTab] = useState<
    "library" | "compose" | "whispers" | "backend"
  >("library");
  const [editingPoem, setEditingPoem] = useState<PoemItem>(() =>
    createBlankPoem(poems.length)
  );
  const [stanzasText, setStanzasText] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const totalResonances = useMemo(() => {
    return Object.values(resonances).reduce(
      (sum, r) => sum + r.stayed + r.midnight + r.needed,
      0
    );
  }, [resonances]);

  const volumesCount = useMemo(
    () => new Set(poems.map((p) => p.volume)).size,
    [poems]
  );

  const startNewPoem = () => {
    const blank = createBlankPoem(poems.length);
    setEditingPoem(blank);
    setStanzasText("");
    setNavTab("compose");
  };

  const startEditPoem = (poem: PoemItem) => {
    setEditingPoem({ ...poem });
    setStanzasText(poem.stanzas.map((s) => s.join("\n")).join("\n\n"));
    setNavTab("compose");
  };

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseStanzas(stanzasText);
    if (!editingPoem.title.trim() || parsed.length === 0) {
      showToast("Title and at least one stanza are required.");
      return;
    }

    setSaving(true);
    try {
      const firstLine = parsed[0]?.[0] || editingPoem.title;
      const payload: PoemItem = {
        ...editingPoem,
        title: editingPoem.title.trim(),
        excerpt: editingPoem.excerpt.trim() || firstLine,
        stanzas: parsed,
        time: editingPoem.time.trim() || estimateReadTime(stanzasText),
      };
      await onSavePoem(payload);
      showToast(`Saved "${payload.title}" to Sanctuary`);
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
            id: item.id || `poem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
    a.download = "the-unspoken-anthology.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSeedSupabase = async () => {
    setSeeding(true);
    try {
      const ok = await seedStarterPoemsToSupabase();
      if (ok) {
        await onRefreshData();
        showToast("Synced anthology to Supabase.");
      } else {
        showToast("Check Supabase credentials & schema.sql.");
      }
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111217] text-[#ccccdc] font-sans flex flex-col overflow-hidden">
      {/* Top Grafana Breadcrumb Bar */}
      <header className="h-14 px-4 sm:px-6 bg-[#181b1f] border-b border-[#2c3235] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-6 h-6 rounded-sm bg-[#FF9830]/15 border border-[#FF9830]/40 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF9830]" />
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
            <span className="text-[#8e95a2] hidden sm:inline">The Unspoken</span>
            <span className="text-[#6e7681] hidden sm:inline">/</span>
            <span className="font-medium text-white">Author Studio</span>
            <span className="text-[#6e7681]">/</span>
            <span className="text-[#FF9830] capitalize">{navTab}</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden md:inline font-mono text-xs text-[#8e95a2]">
            {isSupabaseConfigured ? "Supabase" : "Local Archive"} &middot;{" "}
            {session.email}
          </span>
          <button
            type="button"
            onClick={onBackToSanctuary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#22252b] hover:bg-[#2c3235] border border-[#2c3235] text-white rounded-sm cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            3D Sanctuary
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[#9fa7b3] hover:text-white border border-[#2c3235] rounded-sm cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-3.5 h-3.5" />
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
                ["compose", "Upload Poem", Plus],
                ["whispers", "Reader Whispers", MessageSquare],
                ["backend", "Supabase Backend", Database],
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

        {/* Mobile Top Sub-Nav */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="md:hidden flex border-b border-[#2c3235] bg-[#181b1f] overflow-x-auto">
            {(
              [
                ["library", "Library"],
                ["compose", "Upload"],
                ["whispers", "Whispers"],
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
                ["Chapbook Volumes", String(volumesCount)],
                ["Reader Whispers", String(whispers.length)],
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
                      Upload New Poem
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#2c3235] text-[#8e95a2] bg-[#14161a]">
                      <tr>
                        <th className="py-2.5 px-4 font-medium">No.</th>
                        <th className="py-2.5 px-4 font-medium">Title</th>
                        <th className="py-2.5 px-4 font-medium">Volume</th>
                        <th className="py-2.5 px-4 font-medium">Theme</th>
                        <th className="py-2.5 px-4 font-medium">3D Mood</th>
                        <th className="py-2.5 px-4 font-medium text-right">
                          Stanzas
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
                          </td>
                          <td className="py-3 px-4 text-[#9fa7b3]">
                            {p.volume}
                          </td>
                          <td className="py-3 px-4">{p.theme}</td>
                          <td className="py-3 px-4 capitalize text-[#9fa7b3]">
                            {p.moodEffect}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {p.stanzas.length}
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
                                  void onDeletePoem(p.id);
                                  showToast(`Removed "${p.title}"`);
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
              <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 sm:p-6">
                <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#2c3235]">
                  <div>
                    <h2 className="text-base font-semibold text-white">
                      {poems.some((p) => p.id === editingPoem.id)
                        ? `Editing "${editingPoem.title}"`
                        : "Upload New Poem to 3D Sanctuary"}
                    </h2>
                    <p className="text-xs text-[#8e95a2] mt-0.5">
                      Separate stanzas with a blank line. Changes appear immediately on 3D folios.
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

                <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        Poem Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={editingPoem.title}
                        onChange={(e) =>
                          setEditingPoem({ ...editingPoem, title: e.target.value })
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
                          setEditingPoem({ ...editingPoem, number: e.target.value })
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
                          setEditingPoem({ ...editingPoem, theme: e.target.value })
                        }
                        placeholder="Love & Grief"
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        Chapbook Volume
                      </label>
                      <input
                        type="text"
                        value={editingPoem.volume}
                        onChange={(e) =>
                          setEditingPoem({ ...editingPoem, volume: e.target.value })
                        }
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        3D Sanctuary Mood
                      </label>
                      <select
                        value={editingPoem.moodEffect}
                        onChange={(e) =>
                          setEditingPoem({
                            ...editingPoem,
                            moodEffect: e.target.value as MoodEffect,
                          })
                        }
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      >
                        <option value="motes">Midnight Motes</option>
                        <option value="rain">Rain Streaks</option>
                        <option value="embers">Warm Embers</option>
                        <option value="dawn">Golden Dawn</option>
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
                          setEditingPoem({ ...editingPoem, time: e.target.value })
                        }
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#9fa7b3] mb-1">
                        Recitation Audio URL (optional)
                      </label>
                      <input
                        type="url"
                        value={editingPoem.audioUrl || ""}
                        onChange={(e) =>
                          setEditingPoem({
                            ...editingPoem,
                            audioUrl: e.target.value,
                          })
                        }
                        placeholder="https://...mp3 (falls back to voice recitation)"
                        className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#9fa7b3] mb-1">
                      Excerpt (shown on 3D Folio left page)
                    </label>
                    <input
                      type="text"
                      value={editingPoem.excerpt}
                      onChange={(e) =>
                        setEditingPoem({ ...editingPoem, excerpt: e.target.value })
                      }
                      placeholder="Short evocative summary line..."
                      className="w-full h-9 px-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[#9fa7b3] mb-1">
                      Poem Stanzas * (separate stanzas with an empty line)
                    </label>
                    <textarea
                      required
                      rows={9}
                      value={stanzasText}
                      onChange={(e) => setStanzasText(e.target.value)}
                      placeholder={`Line one of first stanza,\nLine two of first stanza.\n\nLine one of second stanza,\nLine two of second stanza.`}
                      className="w-full p-3 text-sm font-heading bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[#9fa7b3] mb-1">
                      Author&apos;s Margin Note (backstory / voice note)
                    </label>
                    <textarea
                      rows={3}
                      value={editingPoem.marginNote}
                      onChange={(e) =>
                        setEditingPoem({
                          ...editingPoem,
                          marginNote: e.target.value,
                        })
                      }
                      placeholder="Share when, where, or why this piece was written..."
                      className="w-full p-3 text-sm bg-[#111217] border border-[#2c3235] rounded-sm text-white focus:outline-none focus:border-[#3871dc]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 text-xs font-medium bg-[#3871dc] hover:bg-[#4980e8] text-white rounded-sm cursor-pointer disabled:opacity-60"
                    >
                      {saving ? "Publishing..." : "Publish to Sanctuary"}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {navTab === "whispers" && (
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
                              void onDeleteWhisper(w.id);
                              showToast("Whisper deleted");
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
            )}

            {navTab === "backend" && (
              <section className="bg-[#181b1f] border border-[#2c3235] rounded-sm p-5 space-y-4">
                <h2 className="text-sm font-semibold text-white">
                  Supabase PostgreSQL Integration
                </h2>
                <p className="text-xs text-[#9fa7b3] leading-relaxed">
                  Status:{" "}
                  <strong className="text-white">
                    {isSupabaseConfigured
                      ? "Connected via VITE_SUPABASE_URL"
                      : "Waiting for VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in environment"}
                  </strong>
                  . Run the SQL schema located in{" "}
                  <code className="font-mono text-[#FF9830]">
                    supabase/schema.sql
                  </code>{" "}
                  inside your Supabase SQL Editor, then click below to upload the
                  starter collection.
                </p>
                <div className="flex flex-wrap gap-3">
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
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
