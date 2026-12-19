const {test} = require('node:test');
const assert = require('node:assert/strict');
const createEmoteLimit = require('../public/emoteLimit');

test('emotes allow fast taps and cap continuous repeats at four per second after the burst', () => {
  const take = createEmoteLimit();
  for (let i = 0; i < 8; i++) assert.ok(take(i * 150));
  const repeat = createEmoteLimit();
  for (let i = 0; i < 8; i++) assert.ok(repeat(0));
  for (let ms = 1; ms <= 5000; ms++) assert.equal(repeat(ms), ms % 250 === 0);
  for (let i = 0; i < 8; i++) assert.ok(repeat(60000));
  assert.equal(repeat(60000), false);
});
