-- members cannot promote themselves
create or replace function public.guard_profile_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role <> old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  if new.username <> old.username then
    new.username := old.username;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile_role on public.profiles;
create trigger guard_profile_role before update on public.profiles
for each row execute function public.guard_profile_role();

-- public (anon) reset requests
create or replace function public.request_password_reset(p_username text, p_phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.reset_requests (username, phone) values (lower(trim(p_username)), trim(p_phone));
end $$;

-- admin sets a member's password (temp password generated in the admin screen)
create or replace function public.admin_set_member_password(p_member uuid, p_password text)
returns void language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  if not public.is_admin() then raise exception 'unauthorized' using errcode = '42501'; end if;
  if char_length(p_password) < 8 then raise exception 'weak password'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now()
  where id = p_member;
  if not found then raise exception 'no such member'; end if;
end $$;

-- class capacity for a date range, readable by any signed-in member
create or replace function public.class_availability(p_from date, p_to date)
returns table (class_id text, class_date date, booked int, waitlist int)
language sql stable security definer set search_path = public as $$
  select b.class_id, b.class_date,
         count(*) filter (where b.status = 'booked')::int,
         count(*) filter (where b.status = 'waitlist')::int
  from public.bookings b
  where b.class_date between p_from and p_to
  group by 1, 2;
$$;
