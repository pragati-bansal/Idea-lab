-- =====================================================================
-- IDEA Lab Studio — HARDENED Supabase Schema (Strict RLS + Token Hashing)
-- Paste into: Supabase Dashboard -> SQL Editor -> Run
-- Safe to re-run on a fresh or existing project (non-destructive where possible).
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. TABLES (tokens stored as SHA-256 hex hashes, NEVER plaintext)
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (code ~ '^[A-Z2-9]{6}$'),
  title text not null check (char_length(trim(title)) between 2 and 120),
  teacher_name text not null check (char_length(trim(teacher_name)) between 2 and 80),
  teacher_token_hash text unique not null,
  is_locked boolean not null default false,
  active_constraint text default null check (
    active_constraint is null or active_constraint in ('budget30','offline','monsoon','powerout','noenglish')
  ),
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 60),
  join_pin text not null check (join_pin ~ '^[A-Z2-9]{4}$'),
  current_step integer not null default 1 check (current_step between 1 and 10),
  workspace_state jsonb not null default '{}'::jsonb check (pg_column_size(workspace_state) <= 131072),
  updated_at timestamptz not null default now(),
  unique (room_id, join_pin)
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  student_name text not null check (char_length(trim(student_name)) between 2 and 80),
  roll_no text default '' check (char_length(roll_no) <= 40),
  session_token_hash text unique not null,
  is_leader boolean not null default false,
  expires_at timestamptz not null default (now() + interval '24 hours'),
  joined_at timestamptz not null default now()
);

-- Brute-force / rate-limit tracking for 4-char Group PIN attempts
create table if not exists public.pin_attempts (
  id bigserial primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

-- Safe migration helper if upgrading an earlier table using plaintext columns
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='rooms' and column_name='teacher_token') then
    alter table public.rooms add column if not exists teacher_token_hash text;
    update public.rooms set teacher_token_hash = encode(digest(teacher_token, 'sha256'), 'hex') where teacher_token_hash is null;
    alter table public.rooms alter column teacher_token_hash set not null;
    alter table public.rooms drop column teacher_token;
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='group_members' and column_name='session_token') then
    alter table public.group_members add column if not exists session_token_hash text;
    update public.group_members set session_token_hash = encode(digest(session_token, 'sha256'), 'hex') where session_token_hash is null;
    alter table public.group_members alter column session_token_hash set not null;
    alter table public.group_members drop column session_token;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='group_members' and column_name='expires_at') then
    alter table public.group_members add column expires_at timestamptz not null default (now() + interval '24 hours');
  end if;
end $$;

-- 2. INDEXES
create index if not exists idx_rooms_code on public.rooms(code);
create index if not exists idx_rooms_teacher_hash on public.rooms(teacher_token_hash);
create index if not exists idx_groups_room_id on public.groups(room_id);
create index if not exists idx_group_members_group_id on public.group_members(group_id);
create index if not exists idx_group_members_room_id on public.group_members(room_id);
create index if not exists idx_group_members_token_hash on public.group_members(session_token_hash);
create index if not exists idx_pin_attempts_room_time on public.pin_attempts(room_id, attempted_at);

-- 3. STRICT ROW LEVEL SECURITY (Zero direct anon/authenticated table access)
alter table public.rooms enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.pin_attempts enable row level security;

drop policy if exists "rooms_no_direct" on public.rooms;
drop policy if exists "groups_no_direct" on public.groups;
drop policy if exists "members_no_direct" on public.group_members;
drop policy if exists "pin_attempts_no_direct" on public.pin_attempts;

create policy "rooms_no_direct" on public.rooms for all using (false) with check (false);
create policy "groups_no_direct" on public.groups for all using (false) with check (false);
create policy "members_no_direct" on public.group_members for all using (false) with check (false);
create policy "pin_attempts_no_direct" on public.pin_attempts for all using (false) with check (false);

-- Internal token hash helper (never exposed publicly)
create or replace function public._hash_tok(p_token text)
returns text
language sql
immutable
as $$
  select encode(digest(coalesce(p_token, ''), 'sha256'), 'hex');
$$;
revoke all on function public._hash_tok(text) from public, anon, authenticated;

-- 4. SCOPED RPC FUNCTIONS

create or replace function public.create_room(
  p_title text,
  p_teacher_name text,
  p_code text,
  p_teacher_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_title text := trim(coalesce(p_title, ''));
  v_teacher text := trim(coalesce(p_teacher_name, ''));
begin
  if v_code !~ '^[A-Z2-9]{6}$' then
    return jsonb_build_object('error', 'Invalid room code format.');
  end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then
    return jsonb_build_object('error', 'Workshop title must be 2–120 characters.');
  end if;
  if char_length(v_teacher) < 2 or char_length(v_teacher) > 80 then
    return jsonb_build_object('error', 'Faculty name must be 2–80 characters.');
  end if;
  if char_length(coalesce(p_teacher_token, '')) < 24 then
    return jsonb_build_object('error', 'Invalid session token.');
  end if;

  insert into public.rooms (code, title, teacher_name, teacher_token_hash)
  values (v_code, v_title, v_teacher, public._hash_tok(p_teacher_token))
  returning * into v_room;

  return jsonb_build_object(
    'id', v_room.id,
    'code', v_room.code,
    'title', v_room.title,
    'teacher_name', v_room.teacher_name,
    'is_locked', v_room.is_locked,
    'active_constraint', v_room.active_constraint,
    'created_at', v_room.created_at
  );
end;
$$;

create or replace function public.get_room_public(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_groups jsonb;
  v_code text := upper(trim(coalesce(p_code, '')));
begin
  if v_code !~ '^[A-Z2-9]{4,8}$' then
    return jsonb_build_object('error', 'Invalid room code.');
  end if;

  select * into v_room from public.rooms where code = v_code;
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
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
    'groups', v_groups
  );
end;
$$;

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
  v_room public.rooms;
  v_group public.groups;
  v_pin text := upper(trim(coalesce(p_join_pin, '')));
  v_gname text := trim(coalesce(p_group_name, ''));
  v_sname text := trim(coalesce(p_student_name, ''));
  v_roll text := trim(coalesce(p_roll_no, ''));
begin
  if v_pin !~ '^[A-Z2-9]{4}$' then
    return jsonb_build_object('error', 'Invalid group PIN format.');
  end if;
  if char_length(v_gname) < 2 or char_length(v_gname) > 60 then
    return jsonb_build_object('error', 'Team name must be 2–60 characters.');
  end if;
  if char_length(v_sname) < 2 or char_length(v_sname) > 80 then
    return jsonb_build_object('error', 'Student name must be 2–80 characters.');
  end if;
  if char_length(v_roll) > 40 then
    return jsonb_build_object('error', 'Roll number is too long.');
  end if;
  if char_length(coalesce(p_session_token, '')) < 24 then
    return jsonb_build_object('error', 'Invalid session token.');
  end if;

  select * into v_room from public.rooms where code = upper(trim(coalesce(p_room_code, '')));
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found.');
  end if;
  if v_room.is_locked then
    return jsonb_build_object('error', 'This room is locked by the teacher.');
  end if;

  insert into public.groups (room_id, name, join_pin, current_step, workspace_state)
  values (v_room.id, v_gname, v_pin, 1, '{}'::jsonb)
  returning * into v_group;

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
  v_room public.rooms;
  v_group public.groups;
  v_count integer;
  v_recent_fails integer;
  v_pin text := upper(trim(coalesce(p_join_pin, '')));
  v_sname text := trim(coalesce(p_student_name, ''));
  v_roll text := trim(coalesce(p_roll_no, ''));
begin
  if v_pin !~ '^[A-Z2-9]{4}$' then
    return jsonb_build_object('error', 'Enter a valid 4-character Group PIN.');
  end if;
  if char_length(v_sname) < 2 or char_length(v_sname) > 80 then
    return jsonb_build_object('error', 'Student name must be 2–80 characters.');
  end if;
  if char_length(v_roll) > 40 then
    return jsonb_build_object('error', 'Roll number is too long.');
  end if;
  if char_length(coalesce(p_session_token, '')) < 24 then
    return jsonb_build_object('error', 'Invalid session token.');
  end if;

  select * into v_room from public.rooms where code = upper(trim(coalesce(p_room_code, '')));
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found.');
  end if;
  if v_room.is_locked then
    return jsonb_build_object('error', 'This room is locked by the teacher.');
  end if;

  -- Prune old failed attempts & throttle PIN brute-forcing (max 15 failed attempts / 5 min per room)
  delete from public.pin_attempts where attempted_at < now() - interval '15 minutes';
  select count(*) into v_recent_fails from public.pin_attempts
  where room_id = v_room.id and attempted_at > now() - interval '5 minutes';
  if v_recent_fails >= 15 then
    return jsonb_build_object('error', 'Too many invalid PIN attempts. Please wait a few minutes.');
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
  v_room public.rooms;
  v_members jsonb;
begin
  select * into v_member from public.group_members
  where session_token_hash = public._hash_tok(p_session_token) and expires_at > now();
  if v_member.id is null then
    return jsonb_build_object('error', 'Session not found or expired.');
  end if;

  select * into v_group from public.groups where id = v_member.group_id;
  select * into v_room from public.rooms where id = v_member.room_id;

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
      'active_constraint', v_room.active_constraint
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
  v_updated timestamptz;
begin
  select * into v_member from public.group_members
  where session_token_hash = public._hash_tok(p_session_token) and expires_at > now();
  if v_member.id is null then
    return jsonb_build_object('error', 'Unauthorized session.');
  end if;

  if pg_column_size(coalesce(p_workspace_state, '{}'::jsonb)) > 131072 then
    return jsonb_build_object('error', 'Workspace state exceeds maximum allowed size (128 KB).');
  end if;

  update public.groups
  set current_step = greatest(1, least(10, coalesce(p_current_step, 1))),
      workspace_state = coalesce(p_workspace_state, '{}'::jsonb),
      updated_at = now()
  where id = v_member.group_id
  returning updated_at into v_updated;

  return jsonb_build_object('ok', true, 'updated_at', v_updated);
end;
$$;

-- Server-side token revocation on Leave Team
create or replace function public.leave_group(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.group_members where session_token_hash = public._hash_tok(p_session_token);
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.teacher_get_dashboard(p_teacher_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_groups jsonb;
begin
  select * into v_room from public.rooms where teacher_token_hash = public._hash_tok(p_teacher_token);
  if v_room.id is null then
    return jsonb_build_object('error', 'Unauthorized teacher token.');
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

  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room.id,
      'code', v_room.code,
      'title', v_room.title,
      'teacher_name', v_room.teacher_name,
      'is_locked', v_room.is_locked,
      'active_constraint', v_room.active_constraint,
      'created_at', v_room.created_at
    ),
    'groups', v_groups
  );
end;
$$;

create or replace function public.teacher_toggle_lock(p_teacher_token text, p_is_locked boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  update public.rooms set is_locked = coalesce(p_is_locked, false)
  where teacher_token_hash = public._hash_tok(p_teacher_token)
  returning * into v_room;

  if v_room.id is null then
    return jsonb_build_object('error', 'Unauthorized teacher token.');
  end if;
  return jsonb_build_object('ok', true, 'is_locked', v_room.is_locked);
end;
$$;

create or replace function public.teacher_set_constraint(p_teacher_token text, p_constraint text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_val text := nullif(trim(coalesce(p_constraint, '')), '');
begin
  if v_val is not null and v_val not in ('budget30','offline','monsoon','powerout','noenglish') then
    return jsonb_build_object('error', 'Invalid constraint type.');
  end if;

  update public.rooms set active_constraint = v_val
  where teacher_token_hash = public._hash_tok(p_teacher_token)
  returning * into v_room;

  if v_room.id is null then
    return jsonb_build_object('error', 'Unauthorized teacher token.');
  end if;
  return jsonb_build_object('ok', true, 'active_constraint', v_room.active_constraint);
end;
$$;

-- Revoke PUBLIC default execute rights, then grant strictly to anon & authenticated
revoke all on function public.create_room(text, text, text, text) from public;
revoke all on function public.get_room_public(text) from public;
revoke all on function public.create_group(text, text, text, text, text, text) from public;
revoke all on function public.join_group(text, text, text, text, text) from public;
revoke all on function public.get_my_group(text) from public;
revoke all on function public.update_my_group_workspace(text, integer, jsonb) from public;
revoke all on function public.leave_group(text) from public;
revoke all on function public.teacher_get_dashboard(text) from public;
revoke all on function public.teacher_toggle_lock(text, boolean) from public;
revoke all on function public.teacher_set_constraint(text, text) from public;

grant execute on function public.create_room(text, text, text, text) to anon, authenticated;
grant execute on function public.get_room_public(text) to anon, authenticated;
grant execute on function public.create_group(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.join_group(text, text, text, text, text) to anon, authenticated;
grant execute on function public.get_my_group(text) to anon, authenticated;
grant execute on function public.update_my_group_workspace(text, integer, jsonb) to anon, authenticated;
grant execute on function public.leave_group(text) to anon, authenticated;
grant execute on function public.teacher_get_dashboard(text) to anon, authenticated;
grant execute on function public.teacher_toggle_lock(text, boolean) to anon, authenticated;
grant execute on function public.teacher_set_constraint(text, text) to anon, authenticated;
