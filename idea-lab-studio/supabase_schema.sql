-- =====================================================================
-- IDEA Lab Studio — Classroom Session, Team Isolation & Live Chaos Mode
-- Paste this entire file into: Supabase Dashboard -> SQL Editor -> Run
-- =====================================================================

create extension if not exists pgcrypto;

-- 1. TABLES
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (char_length(code) = 6),
  title text not null,
  teacher_name text not null,
  teacher_token text unique not null,
  is_locked boolean not null default false,
  active_constraint text default null,
  created_at timestamptz not null default now()
);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  name text not null,
  join_pin text not null check (char_length(join_pin) = 4),
  current_step integer not null default 1 check (current_step between 1 and 10),
  workspace_state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (room_id, join_pin)
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  student_name text not null,
  roll_no text default '',
  session_token text unique not null,
  is_leader boolean not null default false,
  joined_at timestamptz not null default now()
);

-- 2. INDEXES
create index if not exists idx_rooms_code on public.rooms(code);
create index if not exists idx_groups_room_id on public.groups(room_id);
create index if not exists idx_group_members_group_id on public.group_members(group_id);
create index if not exists idx_group_members_room_id on public.group_members(room_id);
create index if not exists idx_group_members_token on public.group_members(session_token);

-- 3. STRICT ROW LEVEL SECURITY (Zero direct anon table access)
-- All reads/writes go through narrowly scoped SECURITY DEFINER RPCs below
-- that validate teacher_token or session_token on every single call.
alter table public.rooms enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;

-- Drop any permissive legacy policies if re-running
drop policy if exists "rooms_no_direct" on public.rooms;
drop policy if exists "groups_no_direct" on public.groups;
drop policy if exists "members_no_direct" on public.group_members;

create policy "rooms_no_direct" on public.rooms for all using (false) with check (false);
create policy "groups_no_direct" on public.groups for all using (false) with check (false);
create policy "members_no_direct" on public.group_members for all using (false) with check (false);

-- 4. SCOPED RPC FUNCTIONS

-- Create a new classroom room (Teacher)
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
begin
  insert into public.rooms (code, title, teacher_name, teacher_token)
  values (upper(trim(p_code)), trim(p_title), trim(p_teacher_name), p_teacher_token)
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

-- Public lookup by room code (exposes ONLY safe non-sensitive room meta & group counts)
create or replace function public.get_room_public(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_groups jsonb;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code));
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found.');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', g.id,
    'name', g.name,
    'member_count', (select count(*) from public.group_members m where m.group_id = g.id)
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

-- Create a new team inside a room (Student leader)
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
begin
  select * into v_room from public.rooms where code = upper(trim(p_room_code));
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found.');
  end if;
  if v_room.is_locked then
    return jsonb_build_object('error', 'This room is locked by the teacher.');
  end if;

  insert into public.groups (room_id, name, join_pin, current_step, workspace_state)
  values (v_room.id, trim(p_group_name), upper(trim(p_join_pin)), 1, '{}'::jsonb)
  returning * into v_group;

  insert into public.group_members (group_id, room_id, student_name, roll_no, session_token, is_leader)
  values (v_group.id, v_room.id, trim(p_student_name), coalesce(trim(p_roll_no), ''), p_session_token, true);

  return public.get_my_group(p_session_token);
end;
$$;

-- Join an existing team via 4-char Group PIN (Student, max 5 members)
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
begin
  select * into v_room from public.rooms where code = upper(trim(p_room_code));
  if v_room.id is null then
    return jsonb_build_object('error', 'Room code not found.');
  end if;
  if v_room.is_locked then
    return jsonb_build_object('error', 'This room is locked by the teacher.');
  end if;

  select * into v_group from public.groups
  where room_id = v_room.id and join_pin = upper(trim(p_join_pin));
  if v_group.id is null then
    return jsonb_build_object('error', 'Invalid Group PIN for this room.');
  end if;

  select count(*) into v_count from public.group_members where group_id = v_group.id;
  if v_count >= 5 then
    return jsonb_build_object('error', 'This team already has the maximum of 5 members.');
  end if;

  insert into public.group_members (group_id, room_id, student_name, roll_no, session_token, is_leader)
  values (v_group.id, v_room.id, trim(p_student_name), coalesce(trim(p_roll_no), ''), p_session_token, false);

  return public.get_my_group(p_session_token);
end;
$$;

-- Strictly return ONLY the caller's own group workspace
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
  select * into v_member from public.group_members where session_token = p_session_token;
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
  where m.group_id = v_group.id;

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

-- Strictly update ONLY the caller's own group workspace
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
  select * into v_member from public.group_members where session_token = p_session_token;
  if v_member.id is null then
    return jsonb_build_object('error', 'Unauthorized session.');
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

-- Teacher dashboard (strictly validates teacher_token)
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
  select * into v_room from public.rooms where teacher_token = p_teacher_token;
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
      from public.group_members m where m.group_id = g.id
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

-- Teacher lock / unlock room
create or replace function public.teacher_toggle_lock(p_teacher_token text, p_is_locked boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  update public.rooms set is_locked = p_is_locked
  where teacher_token = p_teacher_token
  returning * into v_room;

  if v_room.id is null then
    return jsonb_build_object('error', 'Unauthorized teacher token.');
  end if;
  return jsonb_build_object('ok', true, 'is_locked', v_room.is_locked);
end;
$$;

-- Teacher push/clear live Surprise Constraint (Chaos Mode)
create or replace function public.teacher_set_constraint(p_teacher_token text, p_constraint text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  update public.rooms set active_constraint = nullif(trim(coalesce(p_constraint, '')), '')
  where teacher_token = p_teacher_token
  returning * into v_room;

  if v_room.id is null then
    return jsonb_build_object('error', 'Unauthorized teacher token.');
  end if;
  return jsonb_build_object('ok', true, 'active_constraint', v_room.active_constraint);
end;
$$;

-- Grant execute only on RPCs to anon & authenticated roles
grant execute on function public.create_room(text, text, text, text) to anon, authenticated;
grant execute on function public.get_room_public(text) to anon, authenticated;
grant execute on function public.create_group(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.join_group(text, text, text, text, text) to anon, authenticated;
grant execute on function public.get_my_group(text) to anon, authenticated;
grant execute on function public.update_my_group_workspace(text, integer, jsonb) to anon, authenticated;
grant execute on function public.teacher_get_dashboard(text) to anon, authenticated;
grant execute on function public.teacher_toggle_lock(text, boolean) to anon, authenticated;
grant execute on function public.teacher_set_constraint(text, text) to anon, authenticated;
