-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.classes enable row level security;
alter table public.bookings enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_progress enable row level security;
alter table public.payments enable row level security;
alter table public.measurements enable row level security;
alter table public.checkins enable row level security;
alter table public.notifications enable row level security;
alter table public.reset_requests enable row level security;

drop policy if exists p_profiles_self on public.profiles;
create policy p_profiles_self on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists p_profiles_upd on public.profiles;
create policy p_profiles_upd on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());
drop policy if exists p_profiles_ins on public.profiles;
create policy p_profiles_ins on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'member');

drop policy if exists p_plans_read on public.plans;
create policy p_plans_read on public.plans for select to authenticated using (true);
drop policy if exists p_classes_read on public.classes;
create policy p_classes_read on public.classes for select to authenticated using (true);
drop policy if exists p_workouts_read on public.workouts;
create policy p_workouts_read on public.workouts for select to authenticated using (true);
