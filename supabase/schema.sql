-- The Unspoken — Supabase PostgreSQL Schema & Storage Setup
-- Run this in your Supabase SQL Editor to enable live cloud persistence.

create extension if not exists "pgcrypto";

-- 1. Poems Anthology Table
create table if not exists public.poems (
  id text primary key,
  number text not null default 'I',
  volume text not null default 'Volume I · After Midnight',
  title text not null,
  theme text not null default 'Solitude',
  time text not null default '3 min',
  excerpt text not null,
  dedication text not null default '',
  margin_note text not null default '',
  mood_effect text not null default 'motes',
  audio_url text,
  pdf_url text,
  cover_image_url text,
  layout_style text not null default 'free-verse',
  translation_language text,
  translation_title text,
  translation_stanzas jsonb,
  publish_at timestamptz,
  preview_secret text,
  spine_finish text not null default 'obsidian',
  voice_stats jsonb,
  top_highlighted_line text,
  pacing_notes text,
  est_read_aloud_sec integer,
  view_count integer not null default 0,
  feelings jsonb,
  next_poem_id text,
  gift_opens integer not null default 0,
  written_date text not null default '2025',
  stanzas jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migrations if table already existed
alter table public.poems add column if not exists pdf_url text;
alter table public.poems add column if not exists cover_image_url text;
alter table public.poems add column if not exists layout_style text not null default 'free-verse';
alter table public.poems add column if not exists translation_language text;
alter table public.poems add column if not exists translation_title text;
alter table public.poems add column if not exists translation_stanzas jsonb;
alter table public.poems add column if not exists publish_at timestamptz;
alter table public.poems add column if not exists preview_secret text;
alter table public.poems add column if not exists spine_finish text not null default 'obsidian';
alter table public.poems add column if not exists voice_stats jsonb;
alter table public.poems add column if not exists top_highlighted_line text;
alter table public.poems add column if not exists pacing_notes text;
alter table public.poems add column if not exists est_read_aloud_sec integer;
alter table public.poems add column if not exists view_count integer not null default 0;
alter table public.poems add column if not exists feelings jsonb;
alter table public.poems add column if not exists next_poem_id text;
alter table public.poems add column if not exists gift_opens integer not null default 0;

-- 2. Reader Whispers (Sanctuary Guestbook & Reflections)
create table if not exists public.whispers (
  id uuid primary key default gen_random_uuid(),
  poem_id text not null references public.poems(id) on delete cascade,
  author_name text not null default 'Anonymous Reader',
  message text not null,
  resonance_tag text not null default 'This stayed with me',
  created_at timestamptz not null default now()
);

-- 2b. Post-Listen Reader Notes & Reflections
create table if not exists public.poem_listener_notes (
  id uuid primary key default gen_random_uuid(),
  poem_id text not null references public.poems(id) on delete cascade,
  author_name text not null default 'Anonymous Listener',
  voice_used text not null default 'Midnight Whisper',
  note text not null,
  created_at timestamptz not null default now()
);

-- 3. Emotional Resonance Counters per Poem
create table if not exists public.poem_resonances (
  poem_id text primary key references public.poems(id) on delete cascade,
  stayed_count integer not null default 0,
  midnight_count integer not null default 0,
  needed_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 4. "Words Left Unspoken" Reader Prompt Wall
create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  prompt_text text not null,
  author_alias text not null default 'Anonymous',
  approved boolean not null default true,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.poems enable row level security;
alter table public.whispers enable row level security;
alter table public.poem_listener_notes enable row level security;
alter table public.poem_resonances enable row level security;
alter table public.prompts enable row level security;

-- Public Read & Reader Interaction Policies
drop policy if exists "Public can read published poems" on public.poems;
create policy "Public can read published poems"
  on public.poems for select
  using (published = true or auth.role() = 'authenticated');

drop policy if exists "Public can read whispers" on public.whispers;
create policy "Public can read whispers"
  on public.whispers for select
  using (true);

drop policy if exists "Public can leave whispers" on public.whispers;
create policy "Public can leave whispers"
  on public.whispers for insert
  with check (char_length(message) > 0 and char_length(message) <= 240);

drop policy if exists "Public can read listener notes" on public.poem_listener_notes;
create policy "Public can read listener notes"
  on public.poem_listener_notes for select
  using (true);

drop policy if exists "Public can leave listener notes" on public.poem_listener_notes;
create policy "Public can leave listener notes"
  on public.poem_listener_notes for insert
  with check (char_length(note) > 0 and char_length(note) <= 320);

drop policy if exists "Public can read resonances" on public.poem_resonances;
create policy "Public can read resonances"
  on public.poem_resonances for select
  using (true);

drop policy if exists "Public can update resonances" on public.poem_resonances;
create policy "Public can update resonances"
  on public.poem_resonances for all
  using (true)
  with check (true);

drop policy if exists "Public can read approved prompts" on public.prompts;
create policy "Public can read approved prompts"
  on public.prompts for select
  using (true);

drop policy if exists "Public can submit prompts" on public.prompts;
create policy "Public can submit prompts"
  on public.prompts for insert
  with check (char_length(prompt_text) > 0 and char_length(prompt_text) <= 220);

-- Admin Policies (Temporarily open to anon + authenticated for direct-link /zxc console)
drop policy if exists "Authenticated admins can manage poems" on public.poems;
drop policy if exists "Anonymous console can manage poems" on public.poems;
create policy "Anonymous console can manage poems"
  on public.poems for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated admins can delete whispers" on public.whispers;
drop policy if exists "Anonymous console can delete whispers" on public.whispers;
create policy "Anonymous console can delete whispers"
  on public.whispers for delete
  to anon, authenticated
  using (true);

drop policy if exists "Anonymous console can delete listener notes" on public.poem_listener_notes;
create policy "Anonymous console can delete listener notes"
  on public.poem_listener_notes for delete
  to anon, authenticated
  using (true);

drop policy if exists "Anonymous console can manage prompts" on public.prompts;
create policy "Anonymous console can manage prompts"
  on public.prompts for all
  to anon, authenticated
  using (true)
  with check (true);

-- 5. Storage Bucket for PDF Poems, Audio Recitations & Cover Art
insert into storage.buckets (id, name, public)
values ('poems-media', 'poems-media', true)
on conflict (id) do nothing;

drop policy if exists "Public read poems-media" on storage.objects;
create policy "Public read poems-media"
  on storage.objects for select
  using (bucket_id = 'poems-media');

drop policy if exists "Console upload poems-media" on storage.objects;
create policy "Console upload poems-media"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'poems-media');

drop policy if exists "Console update poems-media" on storage.objects;
create policy "Console update poems-media"
  on storage.objects for update
  to anon, authenticated
  using (bucket_id = 'poems-media');
