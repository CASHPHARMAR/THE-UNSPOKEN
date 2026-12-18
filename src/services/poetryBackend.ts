import {
  INITIAL_PROMPTS,
  INITIAL_WHISPERS,
  POEMS,
  type ListenerNoteItem,
  type MoodEffect,
  type PoemItem,
  type PoemLayoutStyle,
  type PoemResonanceCounts,
  type PromptItem,
  type SpineFinishId,
  type VoicePlaybackStats,
  type WhisperItem,
} from "../data/poems";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const POEMS_KEY = "unspoken-poems-v1";
const WHISPERS_KEY = "unspoken-whispers-v1";
const LISTENER_NOTES_KEY = "unspoken-listener-notes-v1";
const PROMPTS_KEY = "unspoken-prompts-v1";
const RESONANCE_KEY = "unspoken-resonances-v1";
const ADMIN_SESSION_KEY = "unspoken-admin-session-v1";

export interface AdminSession {
  displayLabel: string;
  mode: "supabase" | "studio-local";
  signedInAt: string;
}

export interface SyncMutationResult<T> {
  items: T;
  cloudSynced: boolean;
  error?: string;
}

interface PoemRow {
  id: string;
  number: string;
  volume: string;
  title: string;
  theme: string;
  time: string;
  excerpt: string;
  dedication: string;
  margin_note: string;
  mood_effect: MoodEffect;
  audio_url: string | null;
  pdf_url?: string | null;
  cover_image_url?: string | null;
  layout_style?: PoemLayoutStyle | null;
  translation_language?: string | null;
  translation_title?: string | null;
  translation_stanzas?: string[][] | null;
  publish_at?: string | null;
  preview_secret?: string | null;
  spine_finish?: SpineFinishId | null;
  voice_stats?: VoicePlaybackStats | null;
  top_highlighted_line?: string | null;
  pacing_notes?: string | null;
  est_read_aloud_sec?: number | null;
  view_count?: number | null;
  feelings?: string[] | null;
  next_poem_id?: string | null;
  gift_opens?: number | null;
  written_date: string;
  stanzas: string[][];
  sort_order: number;
  published: boolean;
}

interface WhisperRow {
  id: string;
  poem_id: string;
  author_name: string;
  message: string;
  resonance_tag: string;
  created_at: string;
}

interface ListenerNoteRow {
  id: string;
  poem_id: string;
  author_name: string;
  voice_used: string;
  note: string;
  created_at: string;
}

interface PromptRow {
  id: string;
  prompt_text: string;
  author_alias: string;
  approved: boolean;
  created_at: string;
}

function rowToPoem(row: PoemRow): PoemItem {
  return {
    id: row.id,
    number: row.number,
    volume: row.volume,
    title: row.title,
    theme: row.theme,
    time: row.time,
    excerpt: row.excerpt,
    dedication: row.dedication,
    marginNote: row.margin_note || "",
    moodEffect: row.mood_effect || "motes",
    audioUrl: row.audio_url ?? undefined,
    pdfUrl: row.pdf_url ?? undefined,
    coverImageUrl: row.cover_image_url ?? undefined,
    layoutStyle: row.layout_style ?? "free-verse",
    spineFinish: row.spine_finish ?? "obsidian",
    feelings: Array.isArray(row.feelings) ? row.feelings : undefined,
    nextPoemId: row.next_poem_id ?? undefined,
    giftOpens: row.gift_opens ?? 0,
    translationLanguage: row.translation_language ?? undefined,
    translationTitle: row.translation_title ?? undefined,
    translationStanzas: Array.isArray(row.translation_stanzas)
      ? row.translation_stanzas
      : undefined,
    publishAt: row.publish_at ?? undefined,
    previewSecret: row.preview_secret ?? undefined,
    viewCount: row.view_count ?? 0,
    voiceStats: row.voice_stats ?? undefined,
    topHighlightedLine: row.top_highlighted_line ?? undefined,
    pacingNotes: row.pacing_notes ?? undefined,
    estReadAloudSec: row.est_read_aloud_sec ?? undefined,
    writtenDate: row.written_date || "2026",
    stanzas: Array.isArray(row.stanzas) ? row.stanzas : [],
    sortOrder: row.sort_order ?? 0,
    published: row.published ?? true,
  };
}

function poemToRow(poem: PoemItem, includeExtended = true): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: poem.id,
    number: poem.number,
    volume: poem.volume,
    title: poem.title,
    theme: poem.theme,
    time: poem.time,
    excerpt: poem.excerpt,
    dedication: poem.dedication,
    margin_note: poem.marginNote,
    mood_effect: poem.moodEffect,
    audio_url: poem.audioUrl || null,
    written_date: poem.writtenDate,
    stanzas: poem.stanzas,
    sort_order: poem.sortOrder ?? 0,
    published: poem.published ?? true,
  };
  if (!includeExtended) return base;
  return {
    ...base,
    pdf_url: poem.pdfUrl || null,
    cover_image_url: poem.coverImageUrl || null,
    layout_style: poem.layoutStyle || "free-verse",
    spine_finish: poem.spineFinish || "obsidian",
    feelings: poem.feelings ?? null,
    next_poem_id: poem.nextPoemId || null,
    gift_opens: poem.giftOpens ?? 0,
    translation_language: poem.translationLanguage || null,
    translation_title: poem.translationTitle || null,
    translation_stanzas: poem.translationStanzas ?? null,
    publish_at: poem.publishAt || null,
    preview_secret: poem.previewSecret || null,
    voice_stats: poem.voiceStats ?? null,
    top_highlighted_line: poem.topHighlightedLine || null,
    pacing_notes: poem.pacingNotes || null,
    est_read_aloud_sec: poem.estReadAloudSec ?? null,
    view_count: poem.viewCount ?? 0,
  };
}

function loadLocalPoems(): PoemItem[] {
  try {
    const raw = window.localStorage.getItem(POEMS_KEY);
    if (!raw) return POEMS;
    const parsed = JSON.parse(raw) as PoemItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : POEMS;
  } catch {
    return POEMS;
  }
}

function saveLocalPoems(poems: PoemItem[]) {
  try {
    window.localStorage.setItem(POEMS_KEY, JSON.stringify(poems));
  } catch {
    // Handle localStorage quota cleanly when large data URLs exist
  }
}

function loadLocalWhispers(): WhisperItem[] {
  try {
    const raw = window.localStorage.getItem(WHISPERS_KEY);
    if (!raw) return INITIAL_WHISPERS;
    const parsed = JSON.parse(raw) as WhisperItem[];
    return Array.isArray(parsed) ? parsed : INITIAL_WHISPERS;
  } catch {
    return INITIAL_WHISPERS;
  }
}

function saveLocalWhispers(whispers: WhisperItem[]) {
  window.localStorage.setItem(WHISPERS_KEY, JSON.stringify(whispers));
}

function loadLocalPrompts(): PromptItem[] {
  try {
    const raw = window.localStorage.getItem(PROMPTS_KEY);
    if (!raw) return INITIAL_PROMPTS;
    const parsed = JSON.parse(raw) as PromptItem[];
    return Array.isArray(parsed) ? parsed : INITIAL_PROMPTS;
  } catch {
    return INITIAL_PROMPTS;
  }
}

function saveLocalPrompts(prompts: PromptItem[]) {
  window.localStorage.setItem(PROMPTS_KEY, JSON.stringify(prompts));
}

function loadLocalResonances(): Record<string, PoemResonanceCounts> {
  try {
    const raw = window.localStorage.getItem(RESONANCE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, PoemResonanceCounts>;
  } catch {
    // ignore
  }
  return {
    "1": { stayed: 14, midnight: 9, needed: 7 },
    "2": { stayed: 11, midnight: 18, needed: 6 },
    "3": { stayed: 8, midnight: 7, needed: 12 },
    "4": { stayed: 16, midnight: 5, needed: 19 },
    "5": { stayed: 12, midnight: 10, needed: 9 },
    "6": { stayed: 15, midnight: 6, needed: 14 },
  };
}

export async function fetchPoems(includeUnpublished = false): Promise<PoemItem[]> {
  if (supabase) {
    try {
      const query = supabase
        .from("poems")
        .select("*")
        .order("sort_order", { ascending: true });
      const { data, error } = includeUnpublished
        ? await query
        : await query.eq("published", true);

      if (!error && data && data.length > 0) {
        const mapped = (data as PoemRow[]).map(rowToPoem);
        saveLocalPoems(mapped);
        return mapped;
      }
    } catch {
      // Fallback to local cache
    }
  }

  const local = loadLocalPoems();
  return includeUnpublished
    ? local
    : local.filter((p) => p.published !== false);
}

export async function upsertPoem(
  poem: PoemItem
): Promise<SyncMutationResult<PoemItem[]>> {
  const current = loadLocalPoems();
  const idx = current.findIndex((p) => p.id === poem.id);
  const next =
    idx >= 0
      ? current.map((p) => (p.id === poem.id ? poem : p))
      : [...current, poem];
  saveLocalPoems(next);

  if (supabase) {
    try {
      const { error } = await supabase
        .from("poems")
        .upsert(poemToRow(poem, true), { onConflict: "id" });

      if (error && /column .* does not exist/i.test(error.message)) {
        // Fallback if user hasn't run updated schema.sql columns yet
        const retry = await supabase
          .from("poems")
          .upsert(poemToRow(poem, false), { onConflict: "id" });
        if (!retry.error) {
          return {
            items: next,
            cloudSynced: true,
            error: "Saved core fields; run latest schema.sql for PDF/translation columns.",
          };
        }
        return { items: next, cloudSynced: false, error: retry.error.message };
      }

      if (error) {
        return { items: next, cloudSynced: false, error: error.message };
      }
      return { items: next, cloudSynced: true };
    } catch (err) {
      return {
        items: next,
        cloudSynced: false,
        error: err instanceof Error ? err.message : "Cloud sync failed",
      };
    }
  }
  return { items: next, cloudSynced: false };
}

export async function deletePoem(
  poemId: string
): Promise<SyncMutationResult<PoemItem[]>> {
  const next = loadLocalPoems().filter((p) => p.id !== poemId);
  saveLocalPoems(next);

  if (supabase) {
    try {
      const { error } = await supabase.from("poems").delete().eq("id", poemId);
      if (error) {
        return { items: next, cloudSynced: false, error: error.message };
      }
      return { items: next, cloudSynced: true };
    } catch (err) {
      return {
        items: next,
        cloudSynced: false,
        error: err instanceof Error ? err.message : "Cloud delete failed",
      };
    }
  }
  return { items: next, cloudSynced: false };
}

export async function seedStarterPoemsToSupabase(): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!supabase) return { ok: false, error: "Supabase not configured" };
  const rows = loadLocalPoems().map((p) => poemToRow(p, true));
  const { error } = await supabase
    .from("poems")
    .upsert(rows, { onConflict: "id" });
  if (error && /column .* does not exist/i.test(error.message)) {
    const coreRows = loadLocalPoems().map((p) => poemToRow(p, false));
    const retry = await supabase
      .from("poems")
      .upsert(coreRows, { onConflict: "id" });
    return retry.error ? { ok: false, error: retry.error.message } : { ok: true };
  }
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function uploadMediaFile(
  file: File,
  folder: "pdfs" | "audio" | "covers"
): Promise<{ url: string; storageBacked: boolean; warning?: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${folder}/${Date.now()}-${safeName}`;

  if (supabase) {
    try {
      const { error } = await supabase.storage
        .from("poems-media")
        .upload(path, file, { upsert: true, contentType: file.type || undefined });
      if (!error) {
        const { data } = supabase.storage.from("poems-media").getPublicUrl(path);
        if (data?.publicUrl) {
          return { url: data.publicUrl, storageBacked: true };
        }
      }
      // If bucket doesn't exist yet, fall back to data URL for files under 3MB
      if (file.size <= 3 * 1024 * 1024) {
        const dataUrl = await fileToDataUrl(file);
        return {
          url: dataUrl,
          storageBacked: false,
          warning: error?.message || "Using inline file (create poems-media bucket for larger files)",
        };
      }
      throw new Error(error?.message || "Storage upload failed");
    } catch (err) {
      if (file.size <= 3 * 1024 * 1024) {
        const dataUrl = await fileToDataUrl(file);
        return {
          url: dataUrl,
          storageBacked: false,
          warning: err instanceof Error ? err.message : "Using inline file fallback",
        };
      }
      throw err;
    }
  }

  const dataUrl = await fileToDataUrl(file);
  return { url: dataUrl, storageBacked: false };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export async function incrementPoemView(poemId: string): Promise<void> {
  const list = loadLocalPoems();
  const target = list.find((p) => p.id === poemId);
  const nextCount = (target?.viewCount ?? 0) + 1;
  if (target) {
    saveLocalPoems(
      list.map((p) => (p.id === poemId ? { ...p, viewCount: nextCount } : p))
    );
  }
  if (supabase) {
    try {
      await supabase
        .from("poems")
        .update({ view_count: nextCount })
        .eq("id", poemId);
    } catch {
      // ignore if column not migrated yet
    }
  }
}

export async function incrementGiftOpen(poemId: string): Promise<number> {
  const list = loadLocalPoems();
  const target = list.find((p) => p.id === poemId);
  const nextCount = (target?.giftOpens ?? 0) + 1;
  if (target) {
    saveLocalPoems(
      list.map((p) => (p.id === poemId ? { ...p, giftOpens: nextCount } : p))
    );
  }
  if (supabase) {
    try {
      await supabase
        .from("poems")
        .update({ gift_opens: nextCount })
        .eq("id", poemId);
    } catch {
      // ignore if column not migrated yet
    }
  }
  return nextCount;
}

export async function recordVoicePlayback(
  poemId: string,
  voiceKey: keyof VoicePlaybackStats
): Promise<VoicePlaybackStats> {
  const list = loadLocalPoems();
  const target = list.find((p) => p.id === poemId);
  const current: VoicePlaybackStats = target?.voiceStats ?? {
    whisper: 0,
    baritone: 0,
    storyteller: 0,
  };
  const nextStats: VoicePlaybackStats = {
    ...current,
    [voiceKey]: (current[voiceKey] ?? 0) + 1,
  };
  if (target) {
    saveLocalPoems(
      list.map((p) => (p.id === poemId ? { ...p, voiceStats: nextStats } : p))
    );
  }
  if (supabase) {
    try {
      await supabase
        .from("poems")
        .update({ voice_stats: nextStats })
        .eq("id", poemId);
    } catch {
      // ignore if column not migrated yet
    }
  }
  return nextStats;
}

export async function recordTopHighlightStat(
  poemId: string,
  line: string
): Promise<void> {
  const cleanLine = line.trim().slice(0, 140);
  if (!cleanLine) return;
  const list = loadLocalPoems();
  const target = list.find((p) => p.id === poemId);
  if (target) {
    saveLocalPoems(
      list.map((p) =>
        p.id === poemId ? { ...p, topHighlightedLine: cleanLine } : p
      )
    );
  }
  if (supabase) {
    try {
      await supabase
        .from("poems")
        .update({ top_highlighted_line: cleanLine })
        .eq("id", poemId);
    } catch {
      // ignore if column not migrated yet
    }
  }
}

function loadLocalListenerNotes(): ListenerNoteItem[] {
  try {
    const raw = window.localStorage.getItem(LISTENER_NOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ListenerNoteItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalListenerNotes(notes: ListenerNoteItem[]) {
  window.localStorage.setItem(LISTENER_NOTES_KEY, JSON.stringify(notes));
}

export async function fetchListenerNotes(
  poemId?: string
): Promise<ListenerNoteItem[]> {
  if (supabase) {
    try {
      let query = supabase
        .from("poem_listener_notes")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (poemId) {
        query = query.eq("poem_id", poemId);
      }
      const { data, error } = await query;
      if (!error && data) {
        return (data as ListenerNoteRow[]).map((r) => ({
          id: r.id,
          poemId: r.poem_id,
          authorName: r.author_name,
          voiceUsed: r.voice_used,
          note: r.note,
          createdAt: r.created_at,
        }));
      }
    } catch {
      // fallback below
    }
  }
  const all = loadLocalListenerNotes();
  return poemId ? all.filter((n) => n.poemId === poemId) : all;
}

export async function addListenerNote(
  input: Omit<ListenerNoteItem, "id" | "createdAt">
): Promise<ListenerNoteItem> {
  const created: ListenerNoteItem = {
    ...input,
    id: `ln-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };
  saveLocalListenerNotes([created, ...loadLocalListenerNotes()]);

  if (supabase) {
    try {
      const { data } = await supabase
        .from("poem_listener_notes")
        .insert({
          poem_id: input.poemId,
          author_name: input.authorName,
          voice_used: input.voiceUsed,
          note: input.note,
        })
        .select()
        .single();
      if (data) {
        const row = data as ListenerNoteRow;
        return {
          id: row.id,
          poemId: row.poem_id,
          authorName: row.author_name,
          voiceUsed: row.voice_used,
          note: row.note,
          createdAt: row.created_at,
        };
      }
    } catch {
      // persisted locally
    }
  }
  return created;
}

export async function deleteListenerNote(
  noteId: string
): Promise<SyncMutationResult<ListenerNoteItem[]>> {
  const next = loadLocalListenerNotes().filter((n) => n.id !== noteId);
  saveLocalListenerNotes(next);
  if (supabase) {
    try {
      const { error } = await supabase
        .from("poem_listener_notes")
        .delete()
        .eq("id", noteId);
      if (error) {
        return { items: next, cloudSynced: false, error: error.message };
      }
      return { items: next, cloudSynced: true };
    } catch (err) {
      return {
        items: next,
        cloudSynced: false,
        error: err instanceof Error ? err.message : "Cloud delete failed",
      };
    }
  }
  return { items: next, cloudSynced: false };
}

export async function cacheVolumeOfflineInsideSite(
  poemsToCache: PoemItem[]
): Promise<{ cachedCount: number; storageType: "cache-api" | "browser-storage" }> {
  saveLocalPoems(
    (() => {
      const existing = loadLocalPoems();
      const map = new Map(existing.map((p) => [p.id, p]));
      for (const p of poemsToCache) map.set(p.id, p);
      return Array.from(map.values());
    })()
  );

  let cachedPdfs = 0;
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      const cache = await window.caches.open("unspoken-sanctuary-offline");
      for (const poem of poemsToCache) {
        if (poem.pdfUrl && /^https?:\/\//i.test(poem.pdfUrl)) {
          try {
            const resp = await fetch(poem.pdfUrl);
            if (resp.ok) {
              await cache.put(poem.pdfUrl, resp);
              cachedPdfs++;
            }
          } catch {
            // Skip unreachable remote asset cleanly
          }
        }
      }
      return {
        cachedCount: poemsToCache.length + cachedPdfs,
        storageType: "cache-api",
      };
    } catch {
      // fall through
    }
  }
  return {
    cachedCount: poemsToCache.length,
    storageType: "browser-storage",
  };
}

export async function fetchWhispers(poemId?: string): Promise<WhisperItem[]> {
  if (supabase) {
    try {
      let query = supabase
        .from("whispers")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(80);
      if (poemId) {
        query = query.eq("poem_id", poemId);
      }
      const { data, error } = await query;
      if (!error && data) {
        return (data as WhisperRow[]).map((r) => ({
          id: r.id,
          poemId: r.poem_id,
          authorName: r.author_name,
          message: r.message,
          resonanceTag: r.resonance_tag,
          createdAt: r.created_at,
        }));
      }
    } catch {
      // fallback below
    }
  }
  const all = loadLocalWhispers();
  return poemId ? all.filter((w) => w.poemId === poemId) : all;
}

export async function addWhisper(
  input: Omit<WhisperItem, "id" | "createdAt">
): Promise<WhisperItem> {
  const created: WhisperItem = {
    ...input,
    id: `w-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };

  const next = [created, ...loadLocalWhispers()];
  saveLocalWhispers(next);

  if (supabase) {
    try {
      const { data } = await supabase
        .from("whispers")
        .insert({
          poem_id: input.poemId,
          author_name: input.authorName,
          message: input.message,
          resonance_tag: input.resonanceTag,
        })
        .select()
        .single();
      if (data) {
        const row = data as WhisperRow;
        return {
          id: row.id,
          poemId: row.poem_id,
          authorName: row.author_name,
          message: row.message,
          resonanceTag: row.resonance_tag,
          createdAt: row.created_at,
        };
      }
    } catch {
      // local persisted
    }
  }
  return created;
}

export async function deleteWhisper(
  whisperId: string
): Promise<SyncMutationResult<WhisperItem[]>> {
  const next = loadLocalWhispers().filter((w) => w.id !== whisperId);
  saveLocalWhispers(next);
  if (supabase) {
    try {
      const { error } = await supabase
        .from("whispers")
        .delete()
        .eq("id", whisperId);
      if (error) {
        return { items: next, cloudSynced: false, error: error.message };
      }
      return { items: next, cloudSynced: true };
    } catch (err) {
      return {
        items: next,
        cloudSynced: false,
        error: err instanceof Error ? err.message : "Cloud delete failed",
      };
    }
  }
  return { items: next, cloudSynced: false };
}

export async function fetchPrompts(): Promise<PromptItem[]> {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("prompts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60);
      if (!error && data) {
        return (data as PromptRow[]).map((r) => ({
          id: r.id,
          promptText: r.prompt_text,
          authorAlias: r.author_alias,
          approved: r.approved,
          createdAt: r.created_at,
        }));
      }
    } catch {
      // fallback below
    }
  }
  return loadLocalPrompts();
}

export async function addPrompt(
  promptText: string,
  authorAlias: string
): Promise<PromptItem> {
  const created: PromptItem = {
    id: `pr-${Date.now()}`,
    promptText,
    authorAlias: authorAlias.trim() || "Anonymous",
    approved: true,
    createdAt: new Date().toISOString(),
  };
  saveLocalPrompts([created, ...loadLocalPrompts()]);

  if (supabase) {
    try {
      const { data } = await supabase
        .from("prompts")
        .insert({
          prompt_text: promptText,
          author_alias: created.authorAlias,
          approved: true,
        })
        .select()
        .single();
      if (data) {
        const row = data as PromptRow;
        return {
          id: row.id,
          promptText: row.prompt_text,
          authorAlias: row.author_alias,
          approved: row.approved,
          createdAt: row.created_at,
        };
      }
    } catch {
      // local persisted
    }
  }
  return created;
}

export async function deletePrompt(
  promptId: string
): Promise<SyncMutationResult<PromptItem[]>> {
  const next = loadLocalPrompts().filter((p) => p.id !== promptId);
  saveLocalPrompts(next);
  if (supabase) {
    try {
      const { error } = await supabase
        .from("prompts")
        .delete()
        .eq("id", promptId);
      if (error) {
        return { items: next, cloudSynced: false, error: error.message };
      }
      return { items: next, cloudSynced: true };
    } catch (err) {
      return {
        items: next,
        cloudSynced: false,
        error: err instanceof Error ? err.message : "Cloud delete failed",
      };
    }
  }
  return { items: next, cloudSynced: false };
}

export async function fetchResonanceMap(): Promise<
  Record<string, PoemResonanceCounts>
> {
  const local = loadLocalResonances();
  if (supabase) {
    try {
      const { data, error } = await supabase.from("poem_resonances").select("*");
      if (!error && data && data.length > 0) {
        const mapped: Record<string, PoemResonanceCounts> = { ...local };
        for (const row of data as {
          poem_id: string;
          stayed_count: number;
          midnight_count: number;
          needed_count: number;
        }[]) {
          mapped[row.poem_id] = {
            stayed: row.stayed_count,
            midnight: row.midnight_count,
            needed: row.needed_count,
          };
        }
        return mapped;
      }
    } catch {
      // fallback
    }
  }
  return local;
}

export async function incrementResonance(
  poemId: string,
  kind: keyof PoemResonanceCounts
): Promise<PoemResonanceCounts> {
  const map = loadLocalResonances();
  const prev = map[poemId] ?? { stayed: 0, midnight: 0, needed: 0 };
  const updated: PoemResonanceCounts = {
    ...prev,
    [kind]: prev[kind] + 1,
  };
  map[poemId] = updated;
  window.localStorage.setItem(RESONANCE_KEY, JSON.stringify(map));

  if (supabase) {
    try {
      await supabase.from("poem_resonances").upsert(
        {
          poem_id: poemId,
          stayed_count: updated.stayed,
          midnight_count: updated.midnight,
          needed_count: updated.needed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "poem_id" }
      );
    } catch {
      // local updated
    }
  }
  return updated;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        return {
          displayLabel: data.session.user.is_anonymous
            ? "Anonymous"
            : "Authenticated",
          mode: "supabase",
          signedInAt: new Date().toISOString(),
        };
      }
    } catch {
      // fall through
    }
  }
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
  } catch {
    return null;
  }
}

export async function signInAdmin(
  identifier: string,
  password: string,
  anonymousMode = false
): Promise<{ session: AdminSession | null; error?: string }> {
  const cleanUser = identifier.trim();

  if (
    supabase &&
    !anonymousMode &&
    cleanUser.length > 0 &&
    password.trim().length > 0
  ) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanUser,
      password,
    });
    if (!error && data.user) {
      const session: AdminSession = {
        displayLabel: "Authenticated",
        mode: "supabase",
        signedInAt: new Date().toISOString(),
      };
      window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
      return { session };
    }
    if (error) {
      return {
        session: null,
        error: `${error.message}. Or use Continue Anonymously below.`,
      };
    }
  }

  if (supabase && anonymousMode) {
    try {
      await supabase.auth.signInAnonymously();
    } catch {
      // Anonymous auth may be disabled in project settings; fallback works with anon policies.
    }
  }

  const anonSession: AdminSession = {
    displayLabel: "Anonymous",
    mode: isSupabaseConfigured ? "supabase" : "studio-local",
    signedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(anonSession));
  return { session: anonSession };
}

export async function signOutAdmin(): Promise<void> {
  window.localStorage.removeItem(ADMIN_SESSION_KEY);
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
  }
}
