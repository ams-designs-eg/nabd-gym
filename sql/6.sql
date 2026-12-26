drop policy if exists p_reset_ins on public.reset_requests;
create policy p_reset_ins on public.reset_requests for insert to anon, authenticated with check (true);
drop policy if exists p_reset_read on public.reset_requests;
create policy p_reset_read on public.reset_requests for select to authenticated using (public.is_admin());
drop policy if exists p_reset_upd on public.reset_requests;
create policy p_reset_upd on public.reset_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- grants ----------
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.plans, public.classes, public.workouts to authenticated;
grant select, insert, update, delete on public.bookings to authenticated;
grant select, insert, update, delete on public.workout_progress to authenticated;
grant select, insert on public.payments to authenticated;
grant select, insert, update, delete on public.measurements to authenticated;
grant select, insert, update, delete on public.checkins to authenticated;
grant select, insert on public.notifications to authenticated;
grant select, update on public.reset_requests to authenticated;
grant insert on public.reset_requests to anon;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.class_availability(date, date) to authenticated;
grant execute on function public.admin_set_member_password(uuid, text) to authenticated;
grant execute on function public.request_password_reset(text, text) to anon, authenticated;
revoke all on function public.request_password_reset(text, text) from public;
revoke all on function public.admin_set_member_password(uuid, text) from public;
