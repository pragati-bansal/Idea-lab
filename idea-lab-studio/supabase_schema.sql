-- =====================================================================
-- Gridwork — Supabase Auth + RBAC Schema (profiles + workshop_rooms RLS)
-- Paste into: Supabase Dashboard -> SQL Editor -> Run
-- Safe to re-run on a fresh or existing project.
--
-- To grant Teacher access after a faculty member signs up via the app:
--   update public.profiles
--   set role = 'teacher'
--   where email = 'faculty@college.edu';
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. SHARED UPDATED_AT AUDIT TRIGGER
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 2. PROFILES (Linked to auth.users — role NEVER writable by clients)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  role text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create student profile on signup (ignores any client-supplied role metadata)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    left(trim(coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1))), 80),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper: checks whether caller is an authenticated teacher
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher'
  );
$$;
revoke all on function public.is_teacher() from public;
grant execute on function public.is_teacher() to authenticated;

-- 3. WORKSHOP_ROOMS (RBAC-protected + audit fields)
create table if not exists public.workshop_rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code ~ '^[A-Z2-9]{6}$'),
  title text not null check (char_length(trim(title)) between 3 and 120 and title ~ '[A-Za-z]'),
  teacher_name text not null check (char_length(trim(teacher_name)) between 2 and 80 and teacher_name ~ '^[A-Za-z][A-Za-z .''-]{1,79}$'),
  created_by uuid references auth.users(id) on delete set null,
  is_locked boolean not null default false,
  active_constraint text default null check (
    active_constraint is null or active_constraint in ('budget30','offline','monsoon','powerout','noenglish')
  ),
  swap_phase text not null default 'brief' check (swap_phase in ('brief','swapped','returned','completed')),
  swap_map jsonb not null default '{}'::jsonb,
  gm_state jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safe migration if workshop_rooms already exists without swap / GM columns
alter table public.workshop_rooms add column if not exists swap_phase text not null default 'brief';
alter table public.workshop_rooms add column if not exists swap_map jsonb not null default '{}'::jsonb;
alter table public.workshop_rooms add column if not exists gm_state jsonb not null default '{}'::jsonb;

-- Bound JSONB payload sizes and enforce object types to prevent bloat / DoS
alter table public.workshop_rooms drop constraint if exists workshop_rooms_swap_map_size_check;
alter table public.workshop_rooms add constraint workshop_rooms_swap_map_size_check check (pg_column_size(swap_map) <= 16384);
alter table public.workshop_rooms drop constraint if exists workshop_rooms_gm_state_size_check;
alter table public.workshop_rooms add constraint workshop_rooms_gm_state_size_check check (pg_column_size(gm_state) <= 4096);
alter table public.workshop_rooms drop constraint if exists workshop_rooms_swap_map_object_check;
alter table public.workshop_rooms add constraint workshop_rooms_swap_map_object_check check (jsonb_typeof(swap_map) = 'object');
alter table public.workshop_rooms drop constraint if exists workshop_rooms_gm_state_object_check;
alter table public.workshop_rooms add constraint workshop_rooms_gm_state_object_check check (jsonb_typeof(gm_state) = 'object');

drop trigger if exists trg_workshop_rooms_updated_at on public.workshop_rooms;
create trigger trg_workshop_rooms_updated_at
  before update on public.workshop_rooms
  for each row execute function public.set_updated_at();

-- Prevent direct REST PATCH from tampering with swap_phase, swap_map, or created_by
create or replace function public.protect_workshop_room_swap_fields()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_setting('app.allow_swap_write', true) = 'on' then
    return new;
  end if;
  if new.swap_phase is distinct from old.swap_phase
     or new.swap_map is distinct from old.swap_map
     or new.created_by is distinct from old.created_by then
    raise exception 'Swap state and ownership cannot be modified directly.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_workshop_rooms_protect_swap on public.workshop_rooms;
create trigger trg_workshop_rooms_protect_swap
  before update on public.workshop_rooms
  for each row execute function public.protect_workshop_room_swap_fields();

-- 4. STUDENT GROUPS & MEMBERS (Strictly scoped via hashed session_token)
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null,
  name text not null check (char_length(trim(name)) between 2 and 60),
  join_pin text not null check (join_pin ~ '^[A-Z2-9]{4}$'),
  current_step integer not null default 0 check (current_step between 0 and 10),
  workspace_state jsonb not null default '{}'::jsonb check (pg_column_size(workspace_state) <= 131072),
  updated_at timestamptz not null default now(),
  unique (room_id, join_pin)
);

-- Safely allow Phase 0 (Trailhead Camp) on existing deployments
alter table public.groups drop constraint if exists groups_current_step_check;
alter table public.groups add constraint groups_current_step_check check (current_step between 0 and 10);

-- Safely ensure groups.room_id points to workshop_rooms (migrates old rooms FK if present)
do $$
declare
  v_fk text;
begin
  if to_regclass('public.rooms') is not null then
    insert into public.workshop_rooms (id, code, title, teacher_name, is_locked, active_constraint, created_at, updated_at)
    select id, code, title, teacher_name, is_locked, active_constraint, created_at, coalesce(created_at, now())
    from public.rooms
    on conflict (id) do nothing;
  end if;

  for v_fk in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public' and rel.relname = 'groups' and con.contype = 'f'
  loop
    execute format('alter table public.groups drop constraint if exists %I', v_fk);
  end loop;

  alter table public.groups
    add constraint groups_room_id_fkey
    foreign key (room_id) references public.workshop_rooms(id) on delete cascade;
end $$;

drop trigger if exists trg_groups_updated_at on public.groups;
create trigger trg_groups_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  room_id uuid not null references public.workshop_rooms(id) on delete cascade,
  student_name text not null check (char_length(trim(student_name)) between 2 and 80),
  roll_no text default '' check (char_length(roll_no) <= 40),
  session_token_hash text unique not null,
  is_leader boolean not null default false,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  joined_at timestamptz not null default now()
);

create table if not exists public.pin_attempts (
  id bigserial primary key,
  room_id uuid not null references public.workshop_rooms(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create table if not exists public.rpc_rate_limits (
  bucket_key text primary key,
  hits integer not null default 1,
  window_start timestamptz not null default now()
);

-- Drop old group_members.room_id FK to public.rooms if upgrading
do $$
begin
  if to_regclass('public.rooms') is not null then
    alter table public.group_members drop constraint if exists group_members_room_id_fkey;
    alter table public.group_members
      add constraint group_members_room_id_fkey
      foreign key (room_id) references public.workshop_rooms(id) on delete cascade;

    alter table public.pin_attempts drop constraint if exists pin_attempts_room_id_fkey;
    alter table public.pin_attempts
      add constraint pin_attempts_room_id_fkey
      foreign key (room_id) references public.workshop_rooms(id) on delete cascade;
  end if;
exception when others then
  -- ignore if already migrated
  null;
end $$;

-- 5. INDEXES
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_workshop_rooms_code on public.workshop_rooms(code);
create index if not exists idx_workshop_rooms_created_by on public.workshop_rooms(created_by);
create index if not exists idx_groups_room_id on public.groups(room_id);
create index if not exists idx_group_members_group_id on public.group_members(group_id);
create index if not exists idx_group_members_room_id on public.group_members(room_id);
create index if not exists idx_group_members_token_hash on public.group_members(session_token_hash);
create index if not exists idx_pin_attempts_room_time on public.pin_attempts(room_id, attempted_at);

-- 6. STRICT ROW LEVEL SECURITY
alter table public.profiles enable row level security;
alter table public.profiles force row level security;
alter table public.workshop_rooms enable row level security;
alter table public.workshop_rooms force row level security;
alter table public.groups enable row level security;
alter table public.groups force row level security;
alter table public.group_members enable row level security;
alter table public.group_members force row level security;
alter table public.pin_attempts enable row level security;
alter table public.pin_attempts force row level security;
alter table public.rpc_rate_limits enable row level security;
alter table public.rpc_rate_limits force row level security;

-- profiles: users can ONLY read their own row; explicit deny on client INSERT/UPDATE/DELETE (prevents self-promotion)
drop policy if exists "profiles_read_own" on public.profiles;
drop policy if exists "profiles_no_write" on public.profiles;
drop policy if exists "profiles_deny_insert" on public.profiles;
drop policy if exists "profiles_deny_update" on public.profiles;
drop policy if exists "profiles_deny_delete" on public.profiles;
create policy "profiles_read_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());
create policy "profiles_deny_insert" on public.profiles
  for insert to anon, authenticated
  with check (false);
create policy "profiles_deny_update" on public.profiles
  for update to anon, authenticated
  using (false) with check (false);
create policy "profiles_deny_delete" on public.profiles
  for delete to anon, authenticated
  using (false);

-- workshop_rooms: ONLY authenticated users with profiles.role = 'teacher' can SELECT/INSERT/UPDATE/DELETE their rooms
drop policy if exists "workshop_rooms_teacher_select" on public.workshop_rooms;
drop policy if exists "workshop_rooms_teacher_insert" on public.workshop_rooms;
drop policy if exists "workshop_rooms_teacher_update" on public.workshop_rooms;
drop policy if exists "workshop_rooms_teacher_delete" on public.workshop_rooms;

create policy "workshop_rooms_teacher_select" on public.workshop_rooms
  for select to authenticated
  using (public.is_teacher() and created_by = auth.uid());

create policy "workshop_rooms_teacher_insert" on public.workshop_rooms
  for insert to authenticated
  with check (public.is_teacher() and created_by = auth.uid());

create policy "workshop_rooms_teacher_update" on public.workshop_rooms
  for update to authenticated
  using (public.is_teacher() and created_by = auth.uid())
  with check (public.is_teacher() and created_by = auth.uid());

create policy "workshop_rooms_teacher_delete" on public.workshop_rooms
  for delete to authenticated
  using (public.is_teacher() and created_by = auth.uid());

-- groups / members / pin_attempts / rpc_rate_limits: zero direct table access (strictly via scoped RPCs)
drop policy if exists "groups_no_direct" on public.groups;
drop policy if exists "members_no_direct" on public.group_members;
drop policy if exists "pin_attempts_no_direct" on public.pin_attempts;
drop policy if exists "rpc_rate_limits_no_direct" on public.rpc_rate_limits;
create policy "groups_no_direct" on public.groups for all using (false) with check (false);
create policy "members_no_direct" on public.group_members for all using (false) with check (false);
create policy "pin_attempts_no_direct" on public.pin_attempts for all using (false) with check (false);
create policy "rpc_rate_limits_no_direct" on public.rpc_rate_limits for all using (false) with check (false);

-- Internal token hash helper (pinned search_path)
create or replace function public._hash_tok(p_token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;
revoke all on function public._hash_tok(text) from public, anon, authenticated;

-- Internal safe JSONB integer parser (never throws 22P02/22003 on malformed client input)
create or replace function public._safe_json_int(p_val jsonb, p_default integer default 0)
returns integer
language plpgsql
immutable
set search_path = public
as $$
declare
  v_txt text;
begin
  if p_val is null then return p_default; end if;
  v_txt := trim(coalesce(p_val #>> '{}', ''));
  if v_txt ~ '^-?\d{1,9}$' then
    return v_txt::integer;
  end if;
  return p_default;
end;
$$;
revoke all on function public._safe_json_int(jsonb, integer) from public, anon, authenticated;

-- Internal caller IP fingerprint (hashed so no raw IP PII is persisted)
create or replace function public._caller_fingerprint()
returns text
language plpgsql
stable
set search_path = public, extensions
as $$
declare
  v_headers jsonb := '{}'::jsonb;
  v_ip text := '';
begin
  begin
    v_headers := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  exception when others then
    v_headers := '{}'::jsonb;
  end;
  v_ip := trim(coalesce(
    v_headers->>'x-vercel-forwarded-for',
    v_headers->>'x-real-ip',
    split_part(coalesce(v_headers->>'x-forwarded-for', ''), ',', 1),
    inet_client_addr()::text,
    'unknown'
  ));
  return public._hash_tok(v_ip);
end;
$$;
revoke all on function public._caller_fingerprint() from public, anon, authenticated;

-- Internal DB-backed sliding window rate limiter (returns 0 if allowed, or retry_after seconds)
create or replace function public._check_rpc_rate_limit(
  p_scope text,
  p_key text,
  p_max integer,
  p_window_sec integer
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bucket text := left(coalesce(p_scope, 'rpc') || ':' || coalesce(p_key, 'anon'), 160);
  v_row public.rpc_rate_limits;
  v_retry integer;
begin
  delete from public.rpc_rate_limits
  where window_start < now() - interval '1 hour';

  insert into public.rpc_rate_limits (bucket_key, hits, window_start)
  values (v_bucket, 1, now())
  on conflict (bucket_key) do update
    set hits = case
          when public.rpc_rate_limits.window_start + make_interval(secs => greatest(1, p_window_sec)) <= now()
            then 1
          else public.rpc_rate_limits.hits + 1
        end,
        window_start = case
          when public.rpc_rate_limits.window_start + make_interval(secs => greatest(1, p_window_sec)) <= now()
            then now()
          else public.rpc_rate_limits.window_start
        end
  returning * into v_row;

  if v_row.hits > greatest(1, p_max) then
    v_retry := greatest(
      1,
      ceil(extract(epoch from (v_row.window_start + make_interval(secs => greatest(1, p_window_sec)) - now())))::integer
    );
    return v_retry;
  end if;

  return 0;
end;
$$;
revoke all on function public._check_rpc_rate_limit(text, text, integer, integer) from public, anon, authenticated;

-- Remove old anonymous room-creation RPCs so nobody can bypass Supabase Auth RBAC
drop function if exists public.create_room(text, text, text, text);
drop function if exists public.create_room(text, text, text, text, text);
drop function if exists public.teacher_get_dashboard(text);
drop function if exists public.teacher_toggle_lock(text, boolean);
drop function if exists public.teacher_set_constraint(text, text);

-- 7. PUBLIC READ-ONLY ROOM PREVIEW & STUDENT LOOKUP (Zero mutations, zero private tokens)
create or replace function public.get_room_public(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.workshop_rooms;
  v_groups jsonb;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_retry integer;
begin
  v_retry := public._check_rpc_rate_limit('room_lookup', public._caller_fingerprint(), 30, 60);
  if v_retry > 0 then
    return jsonb_build_object('error', format('Too many requests. Please wait %s seconds.', v_retry), 'retry_after', v_retry);
  end if;

  if v_code !~ '^[A-Z2-9]{4,8}$' then
    return jsonb_build_object('error', 'Invalid room code.');
  end if;

  select * into v_room from public.workshop_rooms where code = v_code and expires_at > now();
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found or expired.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'current_step', g.current_step,
    'member_count', (select count(*) from public.group_members m where m.group_id = g.id and m.expires_at > now())
  ) order by g.name), '[]'::jsonb)
  into v_groups
  from public.groups g
  where g.room_id = v_room.id;

  return jsonb_build_object(
    'id', v_room.id,
    'code', v_room.code,
    'title', v_room.title,
    'teacher_name', v_room.teacher_name,
    'is_locked', v_room.is_locked,
    'active_constraint', v_room.active_constraint,
    'swap_phase', v_room.swap_phase,
    'gm_state', coalesce(v_room.gm_state, '{}'::jsonb),
    'created_at', v_room.created_at,
    'updated_at', v_room.updated_at,
    'groups', v_groups
  );
end;
$$;

-- 8. TEACHER-ONLY LIVE GROUPS READER (Enforces auth.uid() + role = 'teacher' + ownership)
create or replace function public.teacher_get_room_groups(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.workshop_rooms;
  v_groups jsonb;
begin
  if auth.uid() is null or not public.is_teacher() then
    return jsonb_build_object('error', 'Faculty role required.');
  end if;

  select * into v_room from public.workshop_rooms
  where id = p_room_id and created_by = auth.uid();
  if v_room.id is null then
    return jsonb_build_object('error', 'Room not found or not owned by your account.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'join_pin', g.join_pin,
    'current_step', g.current_step,
    'workspace_state', g.workspace_state,
    'updated_at', g.updated_at,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'student_name', m.student_name,
        'roll_no', m.roll_no,
        'is_leader', m.is_leader
      ) order by m.joined_at)
      from public.group_members m where m.group_id = g.id and m.expires_at > now()
    ), '[]'::jsonb)
  ) order by g.updated_at desc), '[]'::jsonb)
  into v_groups
  from public.groups g
  where g.room_id = v_room.id;

  return jsonb_build_object('groups', v_groups);
end;
$$;

-- 8B. TEACHER-ONLY RANDOM PEER-SWAP, BACK-SWAP & COMPLETE SESSION RPC
create or replace function public.teacher_trigger_swap(p_room_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.workshop_rooms;
  v_ids uuid[];
  v_shuffled uuid[];
  v_n integer;
  v_i integer;
  v_tmp uuid;
  v_incomplete integer := 0;
  v_map jsonb := '{}'::jsonb;
begin
  if auth.uid() is null or not public.is_teacher() then
    return jsonb_build_object('error', 'Faculty role required.');
  end if;

  select * into v_room from public.workshop_rooms
  where id = p_room_id and created_by = auth.uid();
  if v_room.id is null then
    return jsonb_build_object('error', 'Room not found or not owned by your account.');
  end if;

  perform set_config('app.allow_swap_write', 'on', true);

  if p_action = 'swap' then
    if v_room.swap_phase <> 'brief' then
      return jsonb_build_object('error', 'Swap can only run from Level 1.');
    end if;

    select array_agg(id order by random()) into v_ids
    from public.groups
    where room_id = v_room.id;

    v_n := coalesce(array_length(v_ids, 1), 0);
    if v_n < 2 then
      return jsonb_build_object('error', 'At least 2 teams are required to run a random swap.');
    end if;

    -- Server-side gate lock: every team must mark readyToSwap = true
    select count(*) into v_incomplete
    from public.groups
    where room_id = v_room.id
      and coalesce((workspace_state->>'readyToSwap')::boolean, false) = false;
    if v_incomplete > 0 then
      return jsonb_build_object('error', format('Waiting for %s team(s) to finish Level 1.', v_incomplete));
    end if;

    -- Guaranteed derangement: rotate shuffled array by 1 so no team ever receives its own brief
    v_shuffled := v_ids;
    for v_i in 1..v_n loop
      v_tmp := v_shuffled[v_i];
      if v_i < v_n then
        v_map := jsonb_set(v_map, array[v_tmp::text], to_jsonb(v_shuffled[v_i + 1]::text));
      else
        v_map := jsonb_set(v_map, array[v_tmp::text], to_jsonb(v_shuffled[1]::text));
      end if;
    end loop;

    update public.workshop_rooms
    set swap_phase = 'swapped', swap_map = v_map, is_locked = true
    where id = v_room.id
    returning * into v_room;

  elsif p_action = 'return' then
    if v_room.swap_phase <> 'swapped' or v_room.swap_map = '{}'::jsonb then
      return jsonb_build_object('error', 'Run Random Swap before back-swapping.');
    end if;

    -- Server-side gate lock: every team must complete Level 2 build
    select count(*) into v_incomplete
    from public.groups
    where room_id = v_room.id
      and (workspace_state->'awards'->'build') is null;
    if v_incomplete > 0 then
      return jsonb_build_object('error', format('Waiting for %s team(s) to finish Level 2.', v_incomplete));
    end if;

    update public.workshop_rooms set swap_phase = 'returned'
    where id = v_room.id
    returning * into v_room;

  elsif p_action = 'complete' then
    if v_room.swap_phase <> 'returned' then
      return jsonb_build_object('error', 'Complete Level 2 and Level 3 before finishing.');
    end if;

    -- Server-side gate lock: every team must complete final review
    select count(*) into v_incomplete
    from public.groups
    where room_id = v_room.id
      and coalesce((workspace_state->'review'->>'completed')::boolean, false) = false;
    if v_incomplete > 0 then
      return jsonb_build_object('error', format('Waiting for %s team(s) to finish Level 3.', v_incomplete));
    end if;

    update public.workshop_rooms set swap_phase = 'completed', is_locked = true
    where id = v_room.id
    returning * into v_room;

  elsif p_action = 'reset' then
    update public.workshop_rooms set swap_phase = 'brief', swap_map = '{}'::jsonb, is_locked = false
    where id = v_room.id
    returning * into v_room;

  else
    return jsonb_build_object('error', 'Invalid swap action.');
  end if;

  return jsonb_build_object('room', to_jsonb(v_room));
end;
$$;

-- 9. STUDENT SCOPED GROUP & WORKSPACE RPCs
create or replace function public.create_group(
  p_room_code text,
  p_group_name text,
  p_join_pin text,
  p_student_name text,
  p_roll_no text,
  p_session_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.workshop_rooms;
  v_group public.groups;
  v_pin text := upper(trim(coalesce(p_join_pin, '')));
  v_gname text := trim(coalesce(p_group_name, ''));
  v_sname text := trim(coalesce(p_student_name, ''));
  v_roll text := trim(coalesce(p_roll_no, ''));
  v_retry integer;
begin
  v_retry := public._check_rpc_rate_limit('create_group', public._caller_fingerprint(), 10, 300);
  if v_retry > 0 then
    return jsonb_build_object('error', format('Too many team creations. Please wait %s seconds.', v_retry), 'retry_after', v_retry);
  end if;

  if v_pin !~ '^[A-Z2-9]{4}$' then
    return jsonb_build_object('error', 'Invalid group PIN format.');
  end if;
  if char_length(v_gname) < 2 or char_length(v_gname) > 60 or v_gname !~ '[A-Za-z0-9]' then
    return jsonb_build_object('error', 'Team name must be 2–60 characters.');
  end if;
  if v_sname !~ '^[A-Za-z][A-Za-z .''-]{1,79}$' then
    return jsonb_build_object('error', 'Student name must start with a letter (2–80 characters).');
  end if;
  if char_length(v_roll) > 40 then
    return jsonb_build_object('error', 'Roll number is too long.');
  end if;
  if char_length(coalesce(p_session_token, '')) < 24 or char_length(coalesce(p_session_token, '')) > 128 then
    return jsonb_build_object('error', 'Invalid session token.');
  end if;

  select * into v_room from public.workshop_rooms
  where code = upper(trim(coalesce(p_room_code, ''))) and expires_at > now();
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found or expired.');
  end if;
  if v_room.is_locked or v_room.swap_phase <> 'brief' then
    return jsonb_build_object('error', 'This room is locked by the teacher.');
  end if;
  if (select count(*) from public.groups where room_id = v_room.id) >= 30 then
    return jsonb_build_object('error', 'Maximum number of teams (30) reached for this room.');
  end if;

  begin
    insert into public.groups (room_id, name, join_pin, current_step, workspace_state)
    values (v_room.id, v_gname, v_pin, 0, '{}'::jsonb)
    returning * into v_group;
  exception when unique_violation then
    return jsonb_build_object('error', 'Squad PIN collision. Please try creating the squad again.');
  end;

  insert into public.group_members (group_id, room_id, student_name, roll_no, session_token_hash, is_leader)
  values (v_group.id, v_room.id, v_sname, v_roll, public._hash_tok(p_session_token), true);

  return public.get_my_group(p_session_token);
end;
$$;

create or replace function public.join_group(
  p_room_code text,
  p_join_pin text,
  p_student_name text,
  p_roll_no text,
  p_session_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.workshop_rooms;
  v_group public.groups;
  v_count integer;
  v_recent_fails integer;
  v_pin text := upper(trim(coalesce(p_join_pin, '')));
  v_sname text := trim(coalesce(p_student_name, ''));
  v_roll text := trim(coalesce(p_roll_no, ''));
  v_retry integer;
begin
  if v_pin !~ '^[A-Z2-9]{4}$' then
    return jsonb_build_object('error', 'Enter a valid 4-character Group PIN.');
  end if;
  if v_sname !~ '^[A-Za-z][A-Za-z .''-]{1,79}$' then
    return jsonb_build_object('error', 'Student name must start with a letter (2–80 characters).');
  end if;
  if char_length(v_roll) > 40 then
    return jsonb_build_object('error', 'Roll number is too long.');
  end if;
  if char_length(coalesce(p_session_token, '')) < 24 or char_length(coalesce(p_session_token, '')) > 128 then
    return jsonb_build_object('error', 'Invalid session token.');
  end if;

  select * into v_room from public.workshop_rooms
  where code = upper(trim(coalesce(p_room_code, ''))) and expires_at > now();
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found or expired.');
  end if;
  if v_room.is_locked or v_room.swap_phase <> 'brief' then
    return jsonb_build_object('error', 'This room is locked by the teacher.');
  end if;

  v_retry := public._check_rpc_rate_limit('join_group_ip', public._caller_fingerprint() || ':' || v_room.id::text, 15, 300);
  if v_retry > 0 then
    return jsonb_build_object('error', format('Too many join attempts. Please wait %s seconds.', v_retry), 'retry_after', v_retry);
  end if;

  delete from public.pin_attempts where attempted_at < now() - interval '15 minutes';
  select count(*) into v_recent_fails from public.pin_attempts
  where room_id = v_room.id and attempted_at > now() - interval '5 minutes';
  if v_recent_fails >= 60 then
    return jsonb_build_object('error', 'Too many invalid PIN attempts across this room. Please wait a few minutes.', 'retry_after', 300);
  end if;

  select * into v_group from public.groups where room_id = v_room.id and join_pin = v_pin;
  if v_group.id is null then
    insert into public.pin_attempts (room_id) values (v_room.id);
    return jsonb_build_object('error', 'Invalid Group PIN for this room.');
  end if;

  select count(*) into v_count from public.group_members where group_id = v_group.id and expires_at > now();
  if v_count >= 5 then
    return jsonb_build_object('error', 'This team already has the maximum of 5 members.');
  end if;

  insert into public.group_members (group_id, room_id, student_name, roll_no, session_token_hash, is_leader)
  values (v_group.id, v_room.id, v_sname, v_roll, public._hash_tok(p_session_token), false);

  return public.get_my_group(p_session_token);
end;
$$;

create or replace function public.get_my_group(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member public.group_members;
  v_group public.groups;
  v_room public.workshop_rooms;
  v_members jsonb;
  v_assigned_id uuid;
  v_assigned_group public.groups;
  v_assigned_payload jsonb := null;
  v_solver_id uuid;
  v_solver_group public.groups;
  v_returned_payload jsonb := null;
  v_kv record;
begin
  select * into v_member from public.group_members
  where session_token_hash = public._hash_tok(p_session_token) and expires_at > now();
  if v_member.id is null then
    return jsonb_build_object('error', 'Session not found or expired.');
  end if;

  select * into v_group from public.groups where id = v_member.group_id;
  select * into v_room from public.workshop_rooms where id = v_member.room_id;

  -- Strictly scoped peer brief: ONLY the single team paired to this organiser group
  if v_room.swap_phase in ('swapped', 'returned', 'completed')
     and v_room.swap_map ? v_group.id::text
     and (v_room.swap_map ->> v_group.id::text) ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    v_assigned_id := (v_room.swap_map ->> v_group.id::text)::uuid;
    select * into v_assigned_group from public.groups where id = v_assigned_id and room_id = v_room.id;
    if v_assigned_group.id is not null then
      v_assigned_payload := jsonb_build_object(
        'group_id', v_assigned_group.id,
        'group_name', v_assigned_group.name,
        'client', coalesce(v_assigned_group.workspace_state->'client', '{}'::jsonb)
      );
    end if;
  end if;

  -- Strictly scoped returned solution: ONLY the single solver who solved this client's brief
  if v_room.swap_phase in ('returned', 'completed') then
    for v_kv in select key, value from jsonb_each_text(coalesce(v_room.swap_map, '{}'::jsonb)) loop
      if v_kv.value = v_group.id::text
         and v_kv.key ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        v_solver_id := v_kv.key::uuid;
        exit;
      end if;
    end loop;
    if v_solver_id is not null then
      select * into v_solver_group from public.groups where id = v_solver_id and room_id = v_room.id;
      if v_solver_group.id is not null then
        v_returned_payload := jsonb_build_object(
          'group_id', v_solver_group.id,
          'group_name', v_solver_group.name,
          'organiser', coalesce(v_solver_group.workspace_state->'organiser', '{}'::jsonb)
        );
      end if;
    end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id,
    'student_name', m.student_name,
    'roll_no', m.roll_no,
    'is_leader', m.is_leader
  ) order by m.joined_at), '[]'::jsonb)
  into v_members
  from public.group_members m
  where m.group_id = v_group.id and m.expires_at > now();

  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room.id,
      'code', v_room.code,
      'title', v_room.title,
      'teacher_name', v_room.teacher_name,
      'is_locked', v_room.is_locked,
      'active_constraint', v_room.active_constraint,
      'swap_phase', v_room.swap_phase,
      'gm_state', coalesce(v_room.gm_state, '{}'::jsonb),
      'updated_at', v_room.updated_at
    ),
    'group', jsonb_build_object(
      'id', v_group.id,
      'name', v_group.name,
      'join_pin', v_group.join_pin,
      'current_step', v_group.current_step,
      'workspace_state', v_group.workspace_state,
      'updated_at', v_group.updated_at,
      'members', v_members
    ),
    'assignedClient', v_assigned_payload,
    'returnedSolution', v_returned_payload,
    'member', jsonb_build_object(
      'id', v_member.id,
      'student_name', v_member.student_name,
      'roll_no', v_member.roll_no,
      'is_leader', v_member.is_leader
    )
  );
end;
$$;

create or replace function public.update_my_group_workspace(
  p_session_token text,
  p_current_step integer,
  p_workspace_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member public.group_members;
  v_group public.groups;
  v_room public.workshop_rooms;
  v_state jsonb := coalesce(p_workspace_state, '{}'::jsonb);
  v_updated timestamptz;
  v_retry integer;
begin
  select * into v_member from public.group_members
  where session_token_hash = public._hash_tok(p_session_token) and expires_at > now();
  if v_member.id is null then
    return jsonb_build_object('error', 'Unauthorized session.');
  end if;

  v_retry := public._check_rpc_rate_limit('ws_save', v_member.session_token_hash, 90, 60);
  if v_retry > 0 then
    return jsonb_build_object('error', format('Rate limit exceeded. Please wait %s seconds.', v_retry), 'retry_after', v_retry);
  end if;

  select * into v_group from public.groups where id = v_member.group_id and room_id = v_member.room_id;
  select * into v_room from public.workshop_rooms where id = v_member.room_id;
  if v_group.id is null or v_room.id is null or v_room.expires_at <= now() then
    return jsonb_build_object('error', 'Room expired or unavailable.');
  end if;

  if v_room.swap_phase = 'completed' then
    return jsonb_build_object('error', 'This session is completed and locked.');
  end if;

  if coalesce((v_room.gm_state->>'frozen')::boolean, false) = true then
    return jsonb_build_object('error', 'Room is temporarily frozen by the teacher.');
  end if;

  if jsonb_typeof(v_state) <> 'object' then
    return jsonb_build_object('error', 'Invalid workspace payload.');
  end if;

  if pg_column_size(v_state) > 131072 then
    return jsonb_build_object('error', 'Workspace state exceeds maximum allowed size (128 KB).');
  end if;

  -- Basic flood throttle (debounced client saves every 800ms)
  if v_group.updated_at > now() - interval '250 milliseconds' then
    return jsonb_build_object('error', 'Saving too quickly. Please wait a moment.');
  end if;

  -- Strip prototype-pollution keys and block Game Master impersonation from student payloads
  v_state := v_state - '__proto__' - 'constructor' - 'prototype';
  if coalesce(v_state->>'_clientId', '') = 'game_master' then
    v_state := jsonb_set(v_state, '{_clientId}', '"student"'::jsonb, true);
  end if;
  if coalesce(v_state->>'_updatedBy', '') = 'Game Master' then
    v_state := v_state - '_updatedBy';
  end if;

  -- Prevent client-side tampering with economy counters beyond sensible caps (safe integer parsing)
  if v_state ? 'sparks' then
    v_state := jsonb_set(v_state, '{sparks}', to_jsonb(greatest(0, least(2000, public._safe_json_int(v_state->'sparks', 0)))), true);
  end if;
  if v_state ? 'vaultKeys' then
    v_state := jsonb_set(v_state, '{vaultKeys}', to_jsonb(greatest(0, least(50, public._safe_json_int(v_state->'vaultKeys', 0)))), true);
  end if;

  update public.groups
  set current_step = greatest(0, least(10, coalesce(p_current_step, 0))),
      workspace_state = v_state,
      updated_at = now()
  where id = v_member.group_id and room_id = v_member.room_id
  returning updated_at into v_updated;

  return jsonb_build_object('ok', true, 'updated_at', v_updated);
end;
$$;

-- 9B. TEACHER-ONLY SPARK POINTS & VAULT KEY AWARD RPC
create or replace function public.teacher_award_group(
  p_room_id uuid,
  p_group_id uuid,
  p_add_sparks integer default 0,
  p_add_keys integer default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.workshop_rooms;
  v_group public.groups;
  v_ws jsonb;
  v_sparks integer;
  v_keys integer;
  v_ds integer := greatest(-200, least(500, coalesce(p_add_sparks, 0)));
  v_dk integer := greatest(-5, least(10, coalesce(p_add_keys, 0)));
  v_rev bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if auth.uid() is null or not public.is_teacher() then
    return jsonb_build_object('error', 'Faculty role required.');
  end if;

  select * into v_room from public.workshop_rooms
  where id = p_room_id and created_by = auth.uid();
  if v_room.id is null then
    return jsonb_build_object('error', 'Room not found or not owned by your account.');
  end if;

  select * into v_group from public.groups
  where id = p_group_id and room_id = v_room.id;
  if v_group.id is null then
    return jsonb_build_object('error', 'Team not found in this room.');
  end if;

  v_ws := coalesce(v_group.workspace_state, '{}'::jsonb);
  v_sparks := greatest(0, public._safe_json_int(v_ws->'sparks', 10) + v_ds);
  v_keys := greatest(0, public._safe_json_int(v_ws->'vaultKeys', 2) + v_dk);

  v_ws := jsonb_set(v_ws, '{sparks}', to_jsonb(v_sparks), true);
  v_ws := jsonb_set(v_ws, '{vaultKeys}', to_jsonb(v_keys), true);
  v_ws := jsonb_set(v_ws, '{_rev}', to_jsonb(v_rev), true);
  v_ws := jsonb_set(v_ws, '{_clientId}', '"game_master"'::jsonb, true);
  v_ws := jsonb_set(v_ws, '{_updatedBy}', '"Game Master"'::jsonb, true);

  update public.groups
  set workspace_state = v_ws, updated_at = now()
  where id = v_group.id;

  return jsonb_build_object('ok', true, 'sparks', v_sparks, 'vaultKeys', v_keys);
end;
$$;

create or replace function public.leave_group(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if char_length(coalesce(p_session_token, '')) < 24 or char_length(coalesce(p_session_token, '')) > 128 then
    return jsonb_build_object('ok', false);
  end if;
  delete from public.group_members where session_token_hash = public._hash_tok(p_session_token);
  return jsonb_build_object('ok', true);
end;
$$;

-- 10. FUNCTION PRIVILEGES
revoke all on function public.get_room_public(text) from public;
revoke all on function public.teacher_get_room_groups(uuid) from public;
revoke all on function public.teacher_trigger_swap(uuid, text) from public;
revoke all on function public.teacher_award_group(uuid, uuid, integer, integer) from public;
revoke all on function public.create_group(text, text, text, text, text, text) from public;
revoke all on function public.join_group(text, text, text, text, text) from public;
revoke all on function public.get_my_group(text) from public;
revoke all on function public.update_my_group_workspace(text, integer, jsonb) from public;
revoke all on function public.leave_group(text) from public;

grant execute on function public.get_room_public(text) to anon, authenticated;
grant execute on function public.teacher_get_room_groups(uuid) to authenticated;
grant execute on function public.teacher_trigger_swap(uuid, text) to authenticated;
grant execute on function public.teacher_award_group(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.create_group(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.join_group(text, text, text, text, text) to anon, authenticated;
grant execute on function public.get_my_group(text) to anon, authenticated;
grant execute on function public.update_my_group_workspace(text, integer, jsonb) to anon, authenticated;
grant execute on function public.leave_group(text) to anon, authenticated;
