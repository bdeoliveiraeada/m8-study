-- M8 Study student accounts and private progress storage.
-- Run in Supabase SQL Editor, then enable the Before User Created auth hook
-- and select public.m8_restrict_signup_email_domain as its Postgres function.

create table if not exists public.m8_signup_email_domains (
  domain text primary key check (domain = lower(domain)),
  enabled boolean not null default true
);

insert into public.m8_signup_email_domains (domain, enabled)
values ('eada.net', true), ('eada.edu', true)
on conflict (domain) do update set enabled = excluded.enabled;

alter table public.m8_signup_email_domains enable row level security;
revoke all on public.m8_signup_email_domains from anon, authenticated, public;
grant select on public.m8_signup_email_domains to supabase_auth_admin;

create or replace function public.m8_restrict_signup_email_domain(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  supplied_email text := lower(trim(event->'user'->>'email'));
  supplied_domain text;
begin
  if supplied_email is null or position('@' in supplied_email) = 0 then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Use your verified EADA email address (@eada.net or @eada.edu).'
    ));
  end if;

  supplied_domain := split_part(supplied_email, '@', 2);

  if not exists (
    select 1
    from public.m8_signup_email_domains as allowed_domain
    where allowed_domain.enabled
      and allowed_domain.domain = supplied_domain
  ) then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Use your verified EADA email address (@eada.net or @eada.edu).'
    ));
  end if;

  return '{}'::jsonb;
end;
$$;

grant execute on function public.m8_restrict_signup_email_domain(jsonb) to supabase_auth_admin;
revoke execute on function public.m8_restrict_signup_email_domain(jsonb) from anon, authenticated, public;

create table if not exists public.m8_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.m8_create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.m8_profiles (user_id, email)
  values (new.id, new.email)
  on conflict (user_id) do update set email = excluded.email, updated_at = now();
  return new;
end;
$$;

drop trigger if exists m8_create_profile_after_signup on auth.users;
create trigger m8_create_profile_after_signup
  after insert on auth.users
  for each row execute procedure public.m8_create_profile_for_new_user();

create table if not exists public.m8_study_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.m8_profiles enable row level security;
alter table public.m8_study_progress enable row level security;

revoke all on public.m8_profiles, public.m8_study_progress from anon, public;
grant select on public.m8_profiles to authenticated;
grant select, insert, update, delete on public.m8_study_progress to authenticated;

drop policy if exists "Students can read their profile" on public.m8_profiles;
create policy "Students can read their profile"
  on public.m8_profiles for select to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt()->>'email') ~* '^[^@]+@(eada\.net|eada\.edu)$'
  );

drop policy if exists "Students can read their progress" on public.m8_study_progress;
create policy "Students can read their progress"
  on public.m8_study_progress for select to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt()->>'email') ~* '^[^@]+@(eada\.net|eada\.edu)$'
  );

drop policy if exists "Students can create their progress" on public.m8_study_progress;
create policy "Students can create their progress"
  on public.m8_study_progress for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt()->>'email') ~* '^[^@]+@(eada\.net|eada\.edu)$'
  );

drop policy if exists "Students can update their progress" on public.m8_study_progress;
create policy "Students can update their progress"
  on public.m8_study_progress for update to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt()->>'email') ~* '^[^@]+@(eada\.net|eada\.edu)$'
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt()->>'email') ~* '^[^@]+@(eada\.net|eada\.edu)$'
  );

drop policy if exists "Students can delete their progress" on public.m8_study_progress;
create policy "Students can delete their progress"
  on public.m8_study_progress for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt()->>'email') ~* '^[^@]+@(eada\.net|eada\.edu)$'
  );
