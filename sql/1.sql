-- ================= NABD GYM — schema =================
create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null,
  phone text,
  role text not null default 'member' check (role in ('member','admin')),
  plan_id text,
  plan_name text,
  plan_start date,
  plan_end date,
  joined_at date not null default current_date,
  streak int not null default 0
);

create table if not exists public.plans (
  id text primary key,
  name text not null,
  price numeric not null,
  months int not null,
  per text,
  best boolean default false,
  features jsonb not null default '[]'::jsonb,
  sort int default 0
);

create table if not exists public.classes (
  id text primary key,
  day_index int not null check (day_index between 0 and 6),
  time_label text not null,
  name text not null,
  coach text not null,
  duration int not null,
  capacity int not null
);

create table if not exists public.bookings (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles(id) on delete cascade,
  class_id text not null references public.classes(id) on delete cascade,
  class_date date not null,
  status text not null default 'booked' check (status in ('booked','waitlist','cancelled')),
  created_at timestamptz not null default now(),
  unique (member_id, class_id, class_date)
);

create table if not exists public.workouts (
  day_index int primary key check (day_index between 0 and 6),
  focus text not null,
  exercises jsonb not null
);

create table if not exists public.workout_progress (
  member_id uuid not null references public.profiles(id) on delete cascade,
  day_index int not null,
  ex_index int not null,
  done_on date not null default current_date,
  primary key (member_id, day_index, ex_index, done_on)
);
