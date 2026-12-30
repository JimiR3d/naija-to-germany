-- Everything the site keeps. Safe to run again. The tables sit in their own schema, so a hosted
-- service such as Supabase does not offer them through its public address.
create schema if not exists guide;

-- One row for each person who signed in. No password.
create table if not exists guide.people (
  id uuid primary key default gen_random_uuid(),
  google_id text not null unique,
  name text not null default '',
  joined date not null default (now() at time zone 'Africa/Lagos')::date
);
-- Only filled for people who asked for updates by email, with the day they asked.
alter table guide.people add column if not exists email text;
alter table guide.people add column if not exists email_since date;
create table if not exists guide.sessions (
  token_hash text primary key,
  person uuid not null references guide.people (id) on delete cascade,
  owner boolean not null default false,          -- may open the site numbers
  ends timestamptz not null
);
create index if not exists sessions_person on guide.sessions (person);

-- A private copy of what the app keeps in the browser. rev only ever goes up.
create sequence if not exists guide.save_rev;
create table if not exists guide.saves (
  person uuid not null references guide.people (id) on delete cascade,
  key text not null check (key in ('me-v1', 'study-v1', 'cards-v1', 'mock-v1', 'steps-v1', 'docs-v1', 'reminders-v1')),
  value jsonb not null check (pg_column_size(value) < 600000),
  rev bigint not null default nextval('guide.save_rev'),
  primary key (person, key)
);

-- Visits as daily totals. Nothing here points to a person.
create table if not exists guide.daily (
  day date not null,
  kind text not null check (kind in ('page', 'visitor', 'from', 'country', 'device', 'subject', 'stage')),
  name text not null check (char_length(name) between 1 and 80),
  n integer not null default 1,
  primary key (day, kind, name)
);

-- Messages people send to the owner.
create table if not exists guide.messages (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('question', 'news', 'mistake', 'other')),
  subject text not null default '',
  body text not null check (char_length(body) between 3 and 2000),
  sent timestamptz not null default now()
);

-- Slows down abuse. Addresses are scrambled with a word that changes daily and is then thrown away.
create table if not exists guide.salts (day date primary key, salt text not null);
create table if not exists guide.tries (day date not null, who text not null, n integer not null default 1, primary key (day, who));

alter table guide.people enable row level security;
alter table guide.sessions enable row level security;
alter table guide.saves enable row level security;
alter table guide.daily enable row level security;
alter table guide.messages enable row level security;
alter table guide.salts enable row level security;
alter table guide.tries enable row level security;
