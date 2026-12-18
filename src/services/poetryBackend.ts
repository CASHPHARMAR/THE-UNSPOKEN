import {
  INITIAL_WHISPERS,
  POEMS,
  type MoodEffect,
  type PoemItem,
  type PoemResonanceCounts,
  type WhisperItem,
} from "../data/poems";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const POEMS_KEY = "unspoken-poems-v1";
const WHISPERS_KEY = "unspoken-whispers-v1";
const RESONANCE_KEY = "unspoken-resonances-v1";
const ADMIN_SESSION_KEY = "unspoken-admin-session-v1";

export interface AdminSession {
  email: string;
  name: string;
  mode: "supabase" | "studio-local";
  signedInAt: string;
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
    writtenDate: row.written_date || "2026",
    stanzas: Array.isArray(row.stanzas) ? row.stanzas : [],
    sortOrder: row.sort_order ?? 0,
    published: row.published ?? true,
  };
}

function poemToRow(poem: PoemItem): PoemRow {
  return {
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
  window.localStorage.setItem(POEMS_KEY, JSON.stringify(poems));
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

export async function upsertPoem(poem: PoemItem): Promise<PoemItem[]> {
  const current = loadLocalPoems();
  const idx = current.findIndex((p) => p.id === poem.id);
  const next =
    idx >= 0
      ? current.map((p) => (p.id === poem.id ? poem : p))
      : [...current, poem];
  saveLocalPoems(next);

  if (supabase) {
    try {
      await supabase.from("poems").upsert(poemToRow(poem), { onConflict: "id" });
    } catch {
      // Local copy remains saved
    }
  }
  return next;
}

export async function deletePoem(poemId: string): Promise<PoemItem[]> {
  const next = loadLocalPoems().filter((p) => p.id !== poemId);
  saveLocalPoems(next);

  if (supabase) {
    try {
      await supabase.from("poems").delete().eq("id", poemId);
    } catch {
      // Local deletion complete
    }
  }
  return next;
}

export async function seedStarterPoemsToSupabase(): Promise<boolean> {
  if (!supabase) return false;
  const rows = loadLocalPoems().map(poemToRow);
  const { error } = await supabase
    .from("poems")
    .upsert(rows, { onConflict: "id" });
  return !error;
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

export async function deleteWhisper(whisperId: string): Promise<WhisperItem[]> {
  const next = loadLocalWhispers().filter((w) => w.id !== whisperId);
  saveLocalWhispers(next);
  if (supabase) {
    try {
      await supabase.from("whispers").delete().eq("id", whisperId);
    } catch {
      // local removed
    }
  }
  return next;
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
          email: data.session.user.email || "admin@theunspoken.art",
          name:
            (data.session.user.user_metadata?.full_name as string) ||
            "Calvin Selassie",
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
  bypassForPreview = false
): Promise<{ session: AdminSession | null; error?: string }> {
  const cleanUser = identifier.trim() || "calvin@theunspoken.art";

  if (supabase && !bypassForPreview && password.trim().length > 0) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanUser,
      password,
    });
    if (!error && data.user) {
      const session: AdminSession = {
        email: data.user.email || cleanUser,
        name: "Calvin Selassie",
        mode: "supabase",
        signedInAt: new Date().toISOString(),
      };
      window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
      return { session };
    }
    if (error && !bypassForPreview) {
      // If user hasn't created the Supabase Auth user yet, inform clearly while letting them use studio-local mode
      return {
        session: null,
        error: `${error.message}. You can also enter Studio Preview Mode below while security is configured later.`,
      };
    }
  }

  const localSession: AdminSession = {
    email: cleanUser,
    name: cleanUser.includes("@") ? cleanUser.split("@")[0] : cleanUser,
    mode: isSupabaseConfigured ? "supabase" : "studio-local",
    signedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(localSession));
  return { session: localSession };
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
