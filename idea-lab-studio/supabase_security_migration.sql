-- =====================================================================
-- Gridwork — Additive Security Hardening Migration
-- Paste into: Supabase Dashboard -> SQL Editor -> Run
-- Safe to run on an existing project that already applied supabase_schema.sql.
-- =====================================================================

-- 1. Enforce object types on workshop_rooms JSONB columns & FORCE RLS on all tables
alter table public.workshop_rooms drop constraint if exists workshop_rooms_swap_map_object_check;
alter table public.workshop_rooms add constraint workshop_rooms_swap_map_object_check check (jsonb_typeof(swap_map) = 'object');
alter table public.workshop_rooms drop constraint if exists workshop_rooms_gm_state_object_check;
alter table public.workshop_rooms add constraint workshop_rooms_gm_state_object_check check (jsonb_typeof(gm_state) = 'object');

alter table public.profiles force row level security;
alter table public.workshop_rooms force row level security;
alter table public.groups force row level security;
alter table public.group_members force row level security;
alter table public.pin_attempts force row level security;

-- 2. Protect swap_phase, swap_map, and created_by from direct REST PATCH tampering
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

-- 3. DB-backed RPC rate limiting table + helpers
create table if not exists public.rpc_rate_limits (
  bucket_key text primary key,
  hits integer not null default 1,
  window_start timestamptz not null default now()
);

alter table public.rpc_rate_limits enable row level security;
alter table public.rpc_rate_limits force row level security;
drop policy if exists "rpc_rate_limits_no_direct" on public.rpc_rate_limits;
create policy "rpc_rate_limits_no_direct" on public.rpc_rate_limits for all using (false) with check (false);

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

-- 4. Hardened RPCs (rate limits, safe casts, swap-write GUC, anti-impersonation)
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

    select count(*) into v_incomplete
    from public.groups
    where room_id = v_room.id
      and coalesce((workspace_state->>'readyToSwap')::boolean, false) = false;
    if v_incomplete > 0 then
      return jsonb_build_object('error', format('Waiting for %s team(s) to finish Level 1.', v_incomplete));
    end if;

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

  if v_group.updated_at > now() - interval '250 milliseconds' then
    return jsonb_build_object('error', 'Saving too quickly. Please wait a moment.');
  end if;

  v_state := v_state - '__proto__' - 'constructor' - 'prototype';
  if coalesce(v_state->>'_clientId', '') = 'game_master' then
    v_state := jsonb_set(v_state, '{_clientId}', '"student"'::jsonb, true);
  end if;
  if coalesce(v_state->>'_updatedBy', '') = 'Game Master' then
    v_state := v_state - '_updatedBy';
  end if;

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
