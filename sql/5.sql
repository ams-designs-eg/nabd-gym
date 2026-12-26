drop policy if exists p_book_own on public.bookings;
create policy p_book_own on public.bookings for select to authenticated
  using (member_id = auth.uid() or public.is_admin());
drop policy if exists p_book_ins on public.bookings;
create policy p_book_ins on public.bookings for insert to authenticated
  with check (member_id = auth.uid());
drop policy if exists p_book_upd on public.bookings;
create policy p_book_upd on public.bookings for update to authenticated
  using (member_id = auth.uid() or public.is_admin())
  with check (member_id = auth.uid() or public.is_admin());
drop policy if exists p_book_del on public.bookings;
create policy p_book_del on public.bookings for delete to authenticated
  using (member_id = auth.uid() or public.is_admin());

drop policy if exists p_wp_all on public.workout_progress;
create policy p_wp_all on public.workout_progress for all to authenticated
  using (member_id = auth.uid() or public.is_admin())
  with check (member_id = auth.uid());

drop policy if exists p_pay_own on public.payments;
create policy p_pay_own on public.payments for select to authenticated
  using (member_id = auth.uid() or public.is_admin());
drop policy if exists p_pay_ins on public.payments;
create policy p_pay_ins on public.payments for insert to authenticated
  with check (member_id = auth.uid() or public.is_admin());

drop policy if exists p_meas_all on public.measurements;
create policy p_meas_all on public.measurements for all to authenticated
  using (member_id = auth.uid() or public.is_admin())
  with check (member_id = auth.uid());

drop policy if exists p_chk_all on public.checkins;
create policy p_chk_all on public.checkins for all to authenticated
  using (member_id = auth.uid() or public.is_admin())
  with check (member_id = auth.uid());

drop policy if exists p_notif_read on public.notifications;
create policy p_notif_read on public.notifications for select to authenticated
  using (member_id is null or member_id = auth.uid() or public.is_admin());
drop policy if exists p_notif_ins on public.notifications;
create policy p_notif_ins on public.notifications for insert to authenticated
  with check (public.is_admin());
