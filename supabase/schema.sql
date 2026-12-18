-- The Unspoken — Supabase PostgreSQL Schema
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
  written_date text not null default '2025',
  stanzas jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Reader Whispers (Sanctuary Guestbook & Reflections)
create table if not exists public.whispers (
  id uuid primary key default gen_random_uuid(),
  poem_id text not null references public.poems(id) on delete cascade,
  author_name text not null default 'Anonymous Reader',
  message text not null,
  resonance_tag text not null default 'This stayed with me',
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

-- Enable Row Level Security
alter table public.poems enable row level security;
alter table public.whispers enable row level security;
alter table public.poem_resonances enable row level security;

-- Public Read Policies
create policy "Public can read published poems"
  on public.poems for select
  using (published = true or auth.role() = 'authenticated');

create policy "Public can read whispers"
  on public.whispers for select
  using (true);

create policy "Public can leave whispers"
  on public.whispers for insert
  with check (char_length(message) > 0 and char_length(message) <= 240);

create policy "Public can read resonances"
  on public.poem_resonances for select
  using (true);

create policy "Public can update resonances"
  on public.poem_resonances for all
  using (true)
  with check (true);

-- Authenticated Admin Policies for Poems & Whisper Moderation
-- Note: Restrict further to specific admin emails before broad production launch.
create policy "Authenticated admins can manage poems"
  on public.poems for all
  to authenticated
  using (true)
  with check (true);

create policy "Authenticated admins can delete whispers"
  on public.whispers for delete
  to authenticated
  using (true);
