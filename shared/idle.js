// Idle rooms. A room is idle once no person has done anything in it for IDLE_MS: no move, chat,
// emote, join or host control. Bots playing (seated bots and stand-ins) never count, and neither
// do the messages a client sends by itself (heartbeat pings, the portrait it sends after joining,
// the rejoin after a dropped connection), so a bots-only or abandoned table cannot keep itself
// open. room.active holds the time of the last such action and is saved with the room.
const IDLE_MS = Number(process.env.HEXLANDS_IDLE_MS) || 60 * 60 * 1000;
function idleMessage(ms = IDLE_MS) {
  const minutes = Math.round(ms / 60000);
  const span = minutes === 60 ? 'an hour' : minutes % 60 === 0 ? `${minutes / 60} hours` :
    minutes >= 1 ? `${minutes} minute${minutes === 1 ? '' : 's'}` : 'a while';
  return `This game was closed after ${span} of inactivity.`;
}

// Messages a client sends on its own: never a sign that someone is at the table.
const AUTOMATIC = new Set(['ping', 'portrait']);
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

const idle = (room, now, idleMs = IDLE_MS) => !(now - room.active < idleMs);

// Close every idle room. close(room) does the work (tell the clients, drop the room).
function sweep(rooms, close, now = Date.now(), idleMs = IDLE_MS) {
  const closed = [];
  for (const room of [...rooms.values()]) if (idle(room, now, idleMs)) { closed.push(room.code); close(room); }
  return closed;
}

module.exports = { IDLE_MS, idleMessage, humanActivity, savedActive, idle, sweep };
