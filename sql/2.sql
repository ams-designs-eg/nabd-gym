create table if not exists public.payments (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  amount numeric not null,
  paid_at date not null default current_date,
  method text default 'كاش',
  invoice_no text
);

create table if not exists public.measurements (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles(id) on delete cascade,
  taken_on date not null default current_date,
  weight numeric,
  fat numeric,
  waist numeric
);

create table if not exists public.checkins (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now()
);

create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  member_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  created_at timestamptz not null default now()
);

create table if not exists public.reset_requests (
  id bigint generated always as identity primary key,
  username text not null,
  phone text,
  created_at timestamptz not null default now(),
  handled boolean not null default false
);

-- ---------- helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select p.role = 'admin' from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, display_name, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'username',''), 'member_' || substr(new.id::text,1,8)),
    coalesce(nullif(new.raw_user_meta_data->>'display_name',''), 'عضو جديد'),
    nullif(new.raw_user_meta_data->>'phone','')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
