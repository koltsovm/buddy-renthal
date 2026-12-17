-- Основная схема MVP: профили, группы, участники, приглашения, заявки, техника, брони.
-- Изоляция групп — через RLS; «один слот — одна техника» (F7) — exclusion constraint на bookings.

-- 1.1. Расширение и типы

create extension if not exists btree_gist with schema extensions;

create type public.group_role as enum ('admin', 'member');
create type public.usage_unit as enum ('engine_hours', 'km');
create type public.join_request_status as enum ('pending', 'approved', 'rejected');
create type public.booking_status as enum ('active', 'cancelled');
create type public.usage_report as enum ('used', 'not_used');

-- 1.2. Общий триггер updated_at

create function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- 1.3. Таблицы

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  email text not null,
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  description text null check (description is null or char_length(description) <= 1000),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create unique index group_members_one_admin on public.group_members (group_id) where role = 'admin';
create index on public.group_members (user_id);

create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  -- sha256 hex от случайного токена; сам токен хранится только в ссылке
  token_hash text not null unique,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '48 hours'),
  used_at timestamptz null,
  used_by uuid null references public.profiles (id),
  revoked_at timestamptz null,
  check ((used_at is null) = (used_by is null)),
  check (not (used_at is not null and revoked_at is not null))
);

create index on public.group_invites (group_id);

create table public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  invite_id uuid not null unique references public.group_invites (id) on delete cascade,
  status public.join_request_status not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz null,
  decided_by uuid null references public.profiles (id),
  check ((status = 'pending') = (decided_at is null))
);

create unique index group_join_requests_one_pending
  on public.group_join_requests (group_id, user_id) where status = 'pending';

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  brand text not null check (char_length(brand) between 1 and 100),
  model text null,
  year smallint null check (year between 1900 and 2100),
  specs text null check (specs is null or char_length(specs) <= 2000),
  usage_unit public.usage_unit not null,
  initial_meter_reading numeric(10, 1) not null default 0 check (initial_meter_reading >= 0),
  deleted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, group_id)
);

create index on public.equipment (group_id);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  equipment_id uuid not null,
  user_id uuid not null references public.profiles (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.booking_status not null default 'active',
  cancelled_at timestamptz null,
  cancelled_by uuid null references public.profiles (id),
  usage_report public.usage_report null,
  meter_start numeric(10, 1) null,
  meter_end numeric(10, 1) null,
  reported_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (equipment_id, group_id) references public.equipment (id, group_id) on delete cascade,
  constraint bookings_time_chk check (ends_at > starts_at),
  constraint bookings_cancel_chk check ((status = 'cancelled') = (cancelled_at is not null)),
  constraint bookings_report_only_active_chk check (usage_report is null or status = 'active'),
  constraint bookings_usage_chk check (
    (usage_report is null and meter_start is null and meter_end is null and reported_at is null)
    or (usage_report = 'not_used' and meter_start is null and meter_end is null and reported_at is not null)
    or (usage_report = 'used' and meter_start is not null and meter_end is not null
        and meter_start >= 0 and meter_end >= meter_start and reported_at is not null)
  ),
  -- [) — брони «встык» разрешены; отменённые брони интервал не занимают.
  constraint bookings_no_overlap exclude using gist (
    equipment_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'active')
);

create index on public.bookings (group_id, starts_at);
create index bookings_unreported on public.bookings (user_id, group_id)
  where status = 'active' and usage_report is null;

create trigger set_updated_at before update on public.groups
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.equipment
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

-- 1.5. Профиль при регистрации

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 1.6. Хелперы для RLS

create function public.is_group_member(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members
                 where group_id = p_group_id and user_id = (select auth.uid()))
$$;

create function public.is_group_admin(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members
                 where group_id = p_group_id and user_id = (select auth.uid()) and role = 'admin')
$$;

-- Можно ли текущему пользователю видеть профиль p_user_id.
-- Последнее условие — чтобы в истории группы было видно имя вышедшего участника.
create function public.can_see_profile(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user_id = (select auth.uid())
    or exists (select 1 from public.group_members me
               join public.group_members other on other.group_id = me.group_id
               where me.user_id = (select auth.uid()) and other.user_id = p_user_id)
    or exists (select 1 from public.group_join_requests r
               join public.group_members me on me.group_id = r.group_id
               where me.user_id = (select auth.uid()) and me.role = 'admin' and r.user_id = p_user_id)
    or exists (select 1 from public.bookings b
               join public.group_members me on me.group_id = b.group_id
               where me.user_id = (select auth.uid()) and b.user_id = p_user_id)
$$;

revoke execute on function public.is_group_member(uuid) from public, anon;
revoke execute on function public.is_group_admin(uuid) from public, anon;
revoke execute on function public.can_see_profile(uuid) from public, anon;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_admin(uuid) to authenticated;
grant execute on function public.can_see_profile(uuid) to authenticated;

-- 1.7. RLS. Все политики — для authenticated; у anon доступа нет.
-- Операции без политики запрещены: удаление groups, equipment (мягкое — deleted_at),
-- bookings (отмена — status), group_invites (отзыв — revoked_at).
-- INSERT в groups, group_members, group_join_requests — через SECURITY DEFINER RPC в задачах по группам.

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.group_join_requests enable row level security;
alter table public.equipment enable row level security;
alter table public.bookings enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (public.can_see_profile(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy groups_select on public.groups for select to authenticated
  using (public.is_group_member(id));
create policy groups_update on public.groups for update to authenticated
  using (public.is_group_admin(id)) with check (public.is_group_admin(id));

create policy group_members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
create policy group_members_delete on public.group_members for delete to authenticated
  using (role = 'member' and (public.is_group_admin(group_id) or user_id = (select auth.uid())));

create policy group_invites_select on public.group_invites for select to authenticated
  using (public.is_group_admin(group_id));
create policy group_invites_insert on public.group_invites for insert to authenticated
  with check (public.is_group_admin(group_id) and created_by = (select auth.uid()));
create policy group_invites_update on public.group_invites for update to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));

create policy group_join_requests_select on public.group_join_requests for select to authenticated
  using (user_id = (select auth.uid()) or public.is_group_admin(group_id));

create policy equipment_select on public.equipment for select to authenticated
  using (public.is_group_member(group_id));
create policy equipment_insert on public.equipment for insert to authenticated
  with check (public.is_group_admin(group_id));
create policy equipment_update on public.equipment for update to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));

create policy bookings_select on public.bookings for select to authenticated
  using (public.is_group_member(group_id));
create policy bookings_insert on public.bookings for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_group_member(group_id));
create policy bookings_update on public.bookings for update to authenticated
  using ((user_id = (select auth.uid()) and public.is_group_member(group_id)) or public.is_group_admin(group_id))
  with check ((user_id = (select auth.uid()) and public.is_group_member(group_id)) or public.is_group_admin(group_id));
