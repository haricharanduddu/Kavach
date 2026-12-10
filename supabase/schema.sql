-- Kavach Supabase Schema (PostgreSQL)
-- Run this in your Supabase Dashboard -> SQL Editor

create table if not exists public.users (
  id text primary key,
  full_name text not null,
  email text unique not null,
  phone text unique not null,
  password_hash text not null,
  dpdp_consent boolean not null default true,
  created_at timestamptz default now()
);

create table if not exists public.reports (
  id text primary key,
  region_id text not null,
  hazard_type text not null,
  category text,
  severity integer,
  description text,
  lat double precision,
  lon double precision,
  photos jsonb default '[]'::jsonb,
  posted_by_name text,
  triage_priority text,
  triage_score integer,
  corroborations integer default 1,
  confidence_score double precision default 0.6,
  is_simulation boolean default false,
  created_at timestamptz default now(),
  ttl_expires_at timestamptz
);

create table if not exists public.supply_requests (
  id text primary key,
  region_id text not null,
  items jsonb not null,
  household_size integer default 2,
  priority text default 'P2',
  status text default 'QUEUED',
  is_simulation boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.inventory (
  region_id text primary key,
  water_litres integer default 0,
  food_packets integer default 0,
  medical_kits integer default 0,
  power_banks integer default 0,
  rescue_gear_sets integer default 0,
  updated_at timestamptz default now()
);

create table if not exists public.vehicles (
  id text primary key,
  region_id text not null,
  type text not null,
  label text not null,
  status text default 'available',
  lat double precision,
  lon double precision,
  assigned_request_id text,
  eta_minutes integer,
  capacity integer,
  is_simulation boolean default true,
  last_update timestamptz default now()
);

create table if not exists public.family_status (
  id text primary key,
  region_id text not null,
  status_type text not null,
  display_name text not null,
  last_seen_landmark text,
  contact_masked text,
  created_at timestamptz default now(),
  ttl_expires_at timestamptz
);

create table if not exists public.audit_log (
  id text primary key,
  timestamp timestamptz default now(),
  actor_role text not null,
  action text not null,
  details jsonb default '{}'::jsonb
);

-- Enable RLS & allow publishable key access for emergency MVP
alter table public.users enable row level security;
alter table public.reports enable row level security;
alter table public.supply_requests enable row level security;
alter table public.inventory enable row level security;
alter table public.vehicles enable row level security;
alter table public.family_status enable row level security;
alter table public.audit_log enable row level security;

create policy "kavach_public_rw_users" on public.users for all using (true) with check (true);
create policy "kavach_public_rw_reports" on public.reports for all using (true) with check (true);
create policy "kavach_public_rw_supply" on public.supply_requests for all using (true) with check (true);
create policy "kavach_public_rw_inventory" on public.inventory for all using (true) with check (true);
create policy "kavach_public_rw_vehicles" on public.vehicles for all using (true) with check (true);
create policy "kavach_public_rw_family" on public.family_status for all using (true) with check (true);
create policy "kavach_public_rw_audit" on public.audit_log for all using (true) with check (true);
