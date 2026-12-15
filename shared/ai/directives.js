const difficulty = { easy: .6, normal: .3, hard: .1 };
const personalities = {
  builder:  { expand: 1, upgrade: 1.5, road: 1, army: .7, diversify: .8, port: .7, disrupt: .8 },
  trader:   { expand: 1, upgrade: 1, road: .8, army: .9, diversify: 1.4, port: 2, disrupt: .8 },
  warlord:  { expand: .8, upgrade: .9, road: .7, army: 2, diversify: .8, port: .8, disrupt: 2 },
  explorer: { expand: 1.4, upgrade: .7, road: 1.6, army: .7, diversify: 1.2, port: 1, disrupt: 1 },
};

function weights(s, personality, blocked, blind) {
  const me = s.players[s.me], others = s.players.filter(p => p !== me);
  const w = {...personalities[personality]};
  if (me.totalVP < 4) {
    w.expand *= 1.25;
    w.diversify *= 1.5;
  } else {
    w.upgrade *= 1.2;
    w.army *= 1.2;
  }
  if (blocked) w.expand *= .25;
  if (others.some(p => p.vp >= s.vpTarget - 2)) w.disrupt *= 4;
  if (s.longestRoad === s.me) w.road *= .2;
  else if (me.roadLen + 2 >= Math.max(5,...others.map(p => p.roadLen + 1))) w.road *= 3;
  if (s.largestArmy === s.me) w.army *= .5;
  else if (me.knights + 1 >= Math.max(3,...others.map(p => p.knights + 1))) w.army *= 2;
  if (me.resCount >= (s.handStatus?.limit ?? 7)) w.port *= 2;
  if (blind) w[blind] = 0;
  return w;
}

function mindset(s, config, random) {
  const m = Math.min(1, Math.max(0, config.m ?? difficulty[config.difficulty] ?? .3));
  const keys = Object.keys(personalities.builder);
  const blind = m && random() < m ? keys[Math.floor(random()*keys.length)] : null;
  return { m, blind, personality: config.personality || 'builder', turn: s.turnNo };
}

module.exports = {difficulty, personalities, weights, mindset};
