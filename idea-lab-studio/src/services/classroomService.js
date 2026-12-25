// Classroom session service with Supabase RPC backend + localStorage single-browser fallback.
// Zero extra npm packages required: uses standard fetch against Supabase PostgREST RPC endpoints.

const SUPA_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPA_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const HAS_SUPABASE = Boolean(SUPA_URL && SUPA_KEY);
export const SESSION_STORAGE_KEY = 'idea-lab-session-v1';
const LOCAL_DB_KEY = 'idea-lab-classroom-local-v1';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(len = 6) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return out;
}

export function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return hex;
}

// ---------- LocalStorage Session Persistence ----------
export function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.role ? parsed : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (!session) localStorage.removeItem(SESSION_STORAGE_KEY);
    else localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage quota errors
  }
}

// ---------- Local Adapter DB (fallback when Supabase keys aren't set) ----------
function readLocalDb() {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return { rooms: [], groups: [], members: [] };
}

function writeLocalDb(db) {
  try {
    localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
  } catch {
    // ignore
  }
}

// ---------- Supabase RPC Caller ----------
async function rpc(name, params = {}) {
  const headers = {
    'Content-Type': 'application/json',
    apikey: SUPA_KEY,
  };
  // Send Bearer header only for JWT anon keys (eyJ...); new sb_publishable_ keys authenticate via apikey.
  if (SUPA_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPA_KEY}`;
  }
  const res = await fetch(`${SUPA_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    // Return generic error to client in production; avoid exposing internal database details
    return { error: res.status === 429 ? 'Too many requests. Please wait a moment.' : 'Unable to reach classroom server. Please try again.' };
  }
  return res.json();
}

// ---------- Unified API ----------
export async function createRoom({ title, teacherName }) {
  const code = randomCode(6);
  const teacherToken = randomToken();

  if (HAS_SUPABASE) {
    const data = await rpc('create_room', {
      p_title: title,
      p_teacher_name: teacherName,
      p_code: code,
      p_teacher_token: teacherToken,
    });
    if (data?.error) return { error: data.error };
    return { room: data, teacherToken };
  }

  const db = readLocalDb();
  const room = {
    id: 'rm_' + Date.now(),
    code,
    title: title.trim(),
    teacher_name: teacherName.trim(),
    teacher_token: teacherToken,
    is_locked: false,
    active_constraint: null,
    created_at: new Date().toISOString(),
  };
  db.rooms.push(room);
  writeLocalDb(db);
  return {
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      teacher_name: room.teacher_name,
      is_locked: room.is_locked,
      active_constraint: room.active_constraint,
      created_at: room.created_at,
    },
    teacherToken,
  };
}

export async function lookupRoom(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (clean.length < 4) return { error: 'Enter a valid 6-character Room Code.' };

  if (HAS_SUPABASE) {
    return rpc('get_room_public', { p_code: clean });
  }

  const db = readLocalDb();
  const room = db.rooms.find((r) => r.code === clean);
  if (!room) return { error: 'Room code not found.' };
  const groups = db.groups
    .filter((g) => g.room_id === room.id)
    .map((g) => ({
      id: g.id,
      name: g.name,
      member_count: db.members.filter((m) => m.group_id === g.id).length,
    }));
  return {
    id: room.id,
    code: room.code,
    title: room.title,
    teacher_name: room.teacher_name,
    is_locked: room.is_locked,
    active_constraint: room.active_constraint,
    groups,
  };
}

export async function createGroup({ roomCode, groupName, studentName, rollNo }) {
  const joinPin = randomCode(4);
  const sessionToken = randomToken();

  if (HAS_SUPABASE) {
    const data = await rpc('create_group', {
      p_room_code: roomCode,
      p_group_name: groupName,
      p_join_pin: joinPin,
      p_student_name: studentName,
      p_roll_no: rollNo || '',
      p_session_token: sessionToken,
    });
    if (data?.error) return { error: data.error };
    return { ...data, sessionToken };
  }

  const db = readLocalDb();
  const room = db.rooms.find((r) => r.code === String(roomCode).trim().toUpperCase());
  if (!room) return { error: 'Room code not found.' };
  if (room.is_locked) return { error: 'This room is locked by the teacher.' };

  const group = {
    id: 'grp_' + Date.now() + '_' + randomCode(3),
    room_id: room.id,
    name: groupName.trim(),
    join_pin: joinPin,
    current_step: 1,
    workspace_state: {},
    updated_at: new Date().toISOString(),
  };
  const member = {
    id: 'mem_' + Date.now(),
    group_id: group.id,
    room_id: room.id,
    student_name: studentName.trim(),
    roll_no: (rollNo || '').trim(),
    session_token: sessionToken,
    is_leader: true,
    joined_at: new Date().toISOString(),
  };
  db.groups.push(group);
  db.members.push(member);
  writeLocalDb(db);

  return {
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      teacher_name: room.teacher_name,
      is_locked: room.is_locked,
      active_constraint: room.active_constraint,
    },
    group: {
      id: group.id,
      name: group.name,
      join_pin: group.join_pin,
      current_step: group.current_step,
      workspace_state: group.workspace_state,
      updated_at: group.updated_at,
      members: [{ id: member.id, student_name: member.student_name, roll_no: member.roll_no, is_leader: true }],
    },
    member: { id: member.id, student_name: member.student_name, roll_no: member.roll_no, is_leader: true },
    sessionToken,
  };
}

export async function joinGroup({ roomCode, joinPin, studentName, rollNo }) {
  const sessionToken = randomToken();

  if (HAS_SUPABASE) {
    const data = await rpc('join_group', {
      p_room_code: roomCode,
      p_join_pin: joinPin,
      p_student_name: studentName,
      p_roll_no: rollNo || '',
      p_session_token: sessionToken,
    });
    if (data?.error) return { error: data.error };
    return { ...data, sessionToken };
  }

  const db = readLocalDb();
  const room = db.rooms.find((r) => r.code === String(roomCode).trim().toUpperCase());
  if (!room) return { error: 'Room code not found.' };
  if (room.is_locked) return { error: 'This room is locked by the teacher.' };

  const group = db.groups.find(
    (g) => g.room_id === room.id && g.join_pin === String(joinPin).trim().toUpperCase()
  );
  if (!group) return { error: 'Invalid Group PIN for this room.' };

  const existing = db.members.filter((m) => m.group_id === group.id);
  if (existing.length >= 5) return { error: 'This team already has the maximum of 5 members.' };

  const member = {
    id: 'mem_' + Date.now(),
    group_id: group.id,
    room_id: room.id,
    student_name: studentName.trim(),
    roll_no: (rollNo || '').trim(),
    session_token: sessionToken,
    is_leader: false,
    joined_at: new Date().toISOString(),
  };
  db.members.push(member);
  writeLocalDb(db);

  return {
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      teacher_name: room.teacher_name,
      is_locked: room.is_locked,
      active_constraint: room.active_constraint,
    },
    group: {
      id: group.id,
      name: group.name,
      join_pin: group.join_pin,
      current_step: group.current_step,
      workspace_state: group.workspace_state,
      updated_at: group.updated_at,
      members: [...existing, member].map((m) => ({
        id: m.id,
        student_name: m.student_name,
        roll_no: m.roll_no,
        is_leader: m.is_leader,
      })),
    },
    member: { id: member.id, student_name: member.student_name, roll_no: member.roll_no, is_leader: false },
    sessionToken,
  };
}

export async function getMyGroup(sessionToken) {
  if (!sessionToken) return { error: 'Missing session token.' };

  if (HAS_SUPABASE) {
    return rpc('get_my_group', { p_session_token: sessionToken });
  }

  const db = readLocalDb();
  const member = db.members.find((m) => m.session_token === sessionToken);
  if (!member) return { error: 'Session not found.' };
  const group = db.groups.find((g) => g.id === member.group_id);
  const room = db.rooms.find((r) => r.id === member.room_id);
  if (!group || !room) return { error: 'Group or room missing.' };

  return {
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      teacher_name: room.teacher_name,
      is_locked: room.is_locked,
      active_constraint: room.active_constraint,
    },
    group: {
      id: group.id,
      name: group.name,
      join_pin: group.join_pin,
      current_step: group.current_step,
      workspace_state: group.workspace_state,
      updated_at: group.updated_at,
      members: db.members
        .filter((m) => m.group_id === group.id)
        .map((m) => ({ id: m.id, student_name: m.student_name, roll_no: m.roll_no, is_leader: m.is_leader })),
    },
    member: { id: member.id, student_name: member.student_name, roll_no: member.roll_no, is_leader: member.is_leader },
  };
}

export async function saveGroupWorkspace(sessionToken, currentStep, workspaceState) {
  if (!sessionToken) return { error: 'Missing session token.' };

  if (HAS_SUPABASE) {
    return rpc('update_my_group_workspace', {
      p_session_token: sessionToken,
      p_current_step: currentStep,
      p_workspace_state: workspaceState,
    });
  }

  const db = readLocalDb();
  const member = db.members.find((m) => m.session_token === sessionToken);
  if (!member) return { error: 'Unauthorized session.' };
  const group = db.groups.find((g) => g.id === member.group_id);
  if (!group) return { error: 'Group not found.' };
  group.current_step = currentStep;
  group.workspace_state = workspaceState;
  group.updated_at = new Date().toISOString();
  writeLocalDb(db);
  return { ok: true, updated_at: group.updated_at };
}

export async function leaveGroup(sessionToken) {
  if (!sessionToken) return { ok: true };
  if (HAS_SUPABASE) {
    return rpc('leave_group', { p_session_token: sessionToken });
  }
  const db = readLocalDb();
  db.members = db.members.filter((m) => m.session_token !== sessionToken);
  writeLocalDb(db);
  return { ok: true };
}

export async function getTeacherDashboard(teacherToken) {
  if (!teacherToken) return { error: 'Missing teacher token.' };

  if (HAS_SUPABASE) {
    return rpc('teacher_get_dashboard', { p_teacher_token: teacherToken });
  }

  const db = readLocalDb();
  const room = db.rooms.find((r) => r.teacher_token === teacherToken);
  if (!room) return { error: 'Unauthorized teacher token.' };
  const groups = db.groups
    .filter((g) => g.room_id === room.id)
    .map((g) => ({
      id: g.id,
      name: g.name,
      join_pin: g.join_pin,
      current_step: g.current_step,
      workspace_state: g.workspace_state,
      updated_at: g.updated_at,
      members: db.members
        .filter((m) => m.group_id === g.id)
        .map((m) => ({ id: m.id, student_name: m.student_name, roll_no: m.roll_no, is_leader: m.is_leader })),
    }))
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''));

  return {
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      teacher_name: room.teacher_name,
      is_locked: room.is_locked,
      active_constraint: room.active_constraint,
      created_at: room.created_at,
    },
    groups,
  };
}

export async function setRoomLocked(teacherToken, isLocked) {
  if (HAS_SUPABASE) {
    return rpc('teacher_toggle_lock', { p_teacher_token: teacherToken, p_is_locked: isLocked });
  }
  const db = readLocalDb();
  const room = db.rooms.find((r) => r.teacher_token === teacherToken);
  if (!room) return { error: 'Unauthorized teacher token.' };
  room.is_locked = isLocked;
  writeLocalDb(db);
  return { ok: true, is_locked: room.is_locked };
}

export async function setRoomConstraint(teacherToken, constraintId) {
  if (HAS_SUPABASE) {
    return rpc('teacher_set_constraint', { p_teacher_token: teacherToken, p_constraint: constraintId || '' });
  }
  const db = readLocalDb();
  const room = db.rooms.find((r) => r.teacher_token === teacherToken);
  if (!room) return { error: 'Unauthorized teacher token.' };
  room.active_constraint = constraintId || null;
  writeLocalDb(db);
  return { ok: true, active_constraint: room.active_constraint };
}
