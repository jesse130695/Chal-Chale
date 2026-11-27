-- Chal Chale prototype schema. Row-level security is on for every table.
-- The browser (anon role, publishable key) may only SELECT its own session and bookings, identified by the
-- x-session-id request header. All writes go through the Next.js server routes with the secret key.

create extension if not exists pgcrypto;

create or replace function public.request_session_id() returns uuid
language sql stable as $$
  select nullif(coalesce(current_setting('request.headers', true)::json ->> 'x-session-id', ''), '')::uuid
$$;

create table if not exists public.sessions (
  id uuid primary key,
  messages jsonb not null default '[]'::jsonb,
  trip jsonb not null default '{}'::jsonb,
  mode text not null default 'voice' check (mode in ('voice', 'chat')),
  state jsonb not null default '{}'::jsonb,       -- results snapshot, settings, traveller, voice brief
  updated_at timestamptz not null default now()
);

create table if not exists public.sample_trains (
  id serial primary key,
  number text not null unique,
  name text not null,
  runs_on int[] not null,                          -- 0 = Sunday … 6 = Saturday
  from_code text not null,
  from_name text not null,
  to_code text not null,
  to_name text not null,
  departure time not null,
  arrival time not null,
  arrival_day_offset int not null default 0,
  platform text not null,
  classes jsonb not null,                          -- [{code,label,longLabel,base,catering,surcharge,status,seats}]
  route text not null,                             -- 'NDLS-BSB'
  details jsonb not null default '{}'::jsonb,      -- shortName, spokenName, runsLabel, primaryClass, speedLabel, cateringMeals
  source text not null default 'Sample data'
);

create sequence if not exists public.demo_booking_seq start 1;

create table if not exists public.demo_bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('CC-DEMO-' || lpad(nextval('public.demo_booking_seq')::text, 4, '0')),
  session_id uuid not null references public.sessions(id) on delete cascade,
  train jsonb not null,
  route text not null,
  journey_date date not null,
  class_code text not null,
  seat text not null,
  quota text not null default 'GN',
  passengers jsonb not null,
  fare jsonb not null,
  total int not null,
  source text not null,
  created_at timestamptz not null default now()
);
create index if not exists demo_bookings_session_idx on public.demo_bookings (session_id, created_at desc);

alter table public.sessions enable row level security;
alter table public.sample_trains enable row level security;
alter table public.demo_bookings enable row level security;

drop policy if exists "read own session" on public.sessions;
create policy "read own session" on public.sessions for select to anon, authenticated using (id = public.request_session_id());

drop policy if exists "read own bookings" on public.demo_bookings;
create policy "read own bookings" on public.demo_bookings for select to anon, authenticated using (session_id = public.request_session_id());

drop policy if exists "read sample trains" on public.sample_trains;
create policy "read sample trains" on public.sample_trains for select to anon, authenticated using (true);

-- no insert / update / delete policies: the browser cannot write

-- Text-to-speech cache for the fixed phrase lines (PRD voice section 6, step 4)
insert into storage.buckets (id, name, public) values ('tts-cache', 'tts-cache', false) on conflict (id) do nothing;
