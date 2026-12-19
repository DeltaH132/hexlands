// One bucket per client or server socket. Keep fractional tokens between taps.
function createEmoteLimit() {
  const capacity = 8, refillMs = 250;
  let tokens = capacity, last = 0;
  return (now = performance.now()) => {
    tokens = Math.min(capacity, tokens + (now - last) / refillMs);
    last = now;
    if (tokens < 1) return false;
    tokens--;
    return true;
  };
}
if (typeof module !== 'undefined') module.exports = createEmoteLimit;
