// Idle rooms. A room is idle once no person has done anything in it for IDLE_MS: no move, chat,
// emote, join or host control. Bots playing (seated bots and stand-ins) never count, and neither
// do the messages a client sends by itself (heartbeat pings, the portrait it sends after joining,
// the rejoin after a dropped connection), so a bots-only or abandoned table cannot keep itself
// open. room.active holds the time of the last such action and is saved with the room.
//
// Ten minutes before the close (at 50 of 60 minutes) every screen in the room is warned with the
// exact close time. A "stay" from any person in the room (a seat or the TV host) moves the close
// to STAY_MS after the stay (30 minutes), so the warning comes back STAY_MS - WARN_MS after it
// (20 minutes). A stay never brings the close forward, and ordinary activity still resets the
// full hour. room.stayed holds the time of the last stay and is saved with the room.
const IDLE_MS = Number(process.env.HEXLANDS_IDLE_MS) || 60 * 60 * 1000;
// Unless set, both scale with IDLE_MS: 10 and 30 minutes for the default hour.
const WARN_MS = Number(process.env.HEXLANDS_IDLE_WARN_MS) || IDLE_MS / 6;
const STAY_MS = Number(process.env.HEXLANDS_IDLE_STAY_MS) || IDLE_MS / 2;
const config = (o = {}) => ({ idleMs: IDLE_MS, warnMs: WARN_MS, stayMs: STAY_MS, ...o });
function idleMessage(ms = IDLE_MS) {
  const minutes = Math.round(ms / 60000);
  const span = minutes === 60 ? 'an hour' : minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} hours` :
    minutes >= 1 ? `${minutes} minute${minutes === 1 ? '' : 's'}` : 'a while';
  return `This game was closed after ${span} of inactivity.`;
}

// Messages a client sends on its own: never a sign that someone is at the table.
// A stay is its own kind of activity: it sets the close to STAY_MS from now, not the full hour.
const AUTOMATIC = new Set(['ping', 'portrait', 'stay']);
function humanActivity(m) {
  if (!m || AUTOMATIC.has(m.t)) return false;
  // A join with a token is a reconnect (reload, network change, waking phone).
  if (m.t === 'join' && typeof m.token === 'string' && m.token) return false;
  return true;
}

// When a restored room was last active. Rooms saved before room.active existed fall back to
// room.touched (last change of any kind, bots included), then to when the file was written.
function savedActive(r, savedAt, now = Date.now()) {
  for (const t of [r?.active, r?.touched, savedAt]) {
    const n = Number(t);
    if (Number.isFinite(n) && n > 0) return Math.min(n, now);
  }
  return now;
}

// A saved stay: a time no later than now, or none.
function savedStay(r, now = Date.now()) {
  const n = Number(r?.stayed);
  return Number.isFinite(n) && n > 0 ? Math.min(n, now) : undefined;
}

// When the room closes: an hour after the last activity, or STAY_MS after the last stay,
// whichever is later. NaN (a broken room) means it is already due.
function deadline(room, idleMs = IDLE_MS, stayMs = STAY_MS) {
  const active = Number(room.active), stayed = Number(room.stayed);
  const byStay = Number.isFinite(stayed) && stayed > 0 ? stayed + stayMs : -Infinity;
  return Number.isFinite(active) ? Math.max(active + idleMs, byStay) : byStay > -Infinity ? byStay : NaN;
}
const warnAt = (room, warnMs = WARN_MS, idleMs = IDLE_MS, stayMs = STAY_MS) => deadline(room, idleMs, stayMs) - warnMs;
const idle = (room, now, idleMs = IDLE_MS, stayMs = STAY_MS) => !(now < deadline(room, idleMs, stayMs));
// 'open', 'warn' (the countdown is showing) or 'closed'.
function status(room, now, o) {
  const { idleMs, warnMs, stayMs } = config(o);
  if (idle(room, now, idleMs, stayMs)) return 'closed';
  return now >= warnAt(room, warnMs, idleMs, stayMs) ? 'warn' : 'open';
}
// Someone pressed Stay.
function stay(room, now = Date.now()) { room.stayed = now; }

// What every screen in the room is told: the warning with its close time, or that it is over.
// ms is the time left, so a client with a wrong clock still counts down correctly.
function warning(room, now = Date.now(), o) {
  const { idleMs, stayMs } = config(o);
  if (status(room, now, o) !== 'warn') return { t: 'idleWarning', closesAt: null };
  const closesAt = deadline(room, idleMs, stayMs);
  return { t: 'idleWarning', closesAt, ms: Math.max(0, closesAt - now) };
}

// Close every idle room. close(room) does the work (tell the clients, drop the room).
function sweep(rooms, close, now = Date.now(), idleMs = IDLE_MS, stayMs = STAY_MS) {
  const closed = [];
  for (const room of [...rooms.values()]) if (idle(room, now, idleMs, stayMs)) { closed.push(room.code); close(room); }
  return closed;
}

// Send the warning when a room enters its last WARN_MS, and the all-clear when it leaves it
// (activity or a stay). room.warned holds the close time last announced, so each warning goes
// out once. Returns the message to send, or null when nothing changed.
function check(room, now = Date.now(), o) {
  const msg = warning(room, now, o);
  const shown = room.warned ?? null;
  if (msg.closesAt === shown) return null;
  if (msg.closesAt === null) { delete room.warned; return msg; }
  room.warned = msg.closesAt;
  return msg;
}

module.exports = { IDLE_MS, WARN_MS, STAY_MS, idleMessage, humanActivity, savedActive, savedStay,
  deadline, warnAt, idle, status, stay, warning, sweep, check };
