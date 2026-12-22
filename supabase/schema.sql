-- Wielermanager: tabellen. Plak dit in Supabase > SQL Editor en klik Run.
create table if not exists competitions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  owner uuid not null references auth.users(id) on delete cascade,
  settings jsonb not null default '{}',
  status text not null default 'lobby',      -- lobby | draft | tour | done
  seed bigint not null,
  stage_no int not null default 0,           -- aantal gereden ritten
  deadline timestamptz,                      -- volgende pick- of ritdeadline
  version int not null default 0,            -- voorkomt dat een rit twee keer gereden wordt
  created_at timestamptz not null default now()
);
create table if not exists members (
  comp_id uuid references competitions(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  team_name text not null,
  team_idx int,
  color text,                                -- truikleur, bv. #ffd400
  color2 text,                               -- tweede kleur
  joined_at timestamptz not null default now(),
  primary key (comp_id, user_id)
);
create table if not exists picks (
  comp_id uuid references competitions(id) on delete cascade,
  seq int not null,
  team_idx int not null,
  rider_id int,                              -- null = automatische pick (tijd verlopen)
  auto boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (comp_id, seq)
);
create table if not exists plans (
  comp_id uuid references competitions(id) on delete cascade,
  stage_no int not null,
  team_idx int not null,
  plan jsonb not null,
  ready boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (comp_id, stage_no, team_idx)
);
-- Alles dicht: alleen de server (service role) leest en schrijft. Zo kan niemand andermans plan zien.
alter table competitions enable row level security;
alter table members enable row level security;
alter table picks enable row level security;
alter table plans enable row level security;

-- Al een oudere versie geïnstalleerd? Dan volstaat dit:
alter table members add column if not exists color text;
alter table members add column if not exists color2 text;

-- ---------- Pushmeldingen (nieuw) ----------
-- de toestellen die meldingen willen krijgen
create table if not exists push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);
-- welke meldingen al verstuurd zijn (zodat niemand er twee keer een krijgt)
create table if not exists notices (
  comp_id uuid references competitions(id) on delete cascade,
  key text not null,
  created_at timestamptz not null default now(),
  primary key (comp_id, key)
);
-- kleine instellingen van de app, zoals de sleutels om meldingen te ondertekenen
create table if not exists app_kv (
  key text primary key,
  value jsonb not null
);
alter table push_subs enable row level security;
alter table notices enable row level security;
alter table app_kv enable row level security;
