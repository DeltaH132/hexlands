const E = require('../engine');
const { weights } = require('./directives');
const pips = h => h.num ? 6 - Math.abs(7 - h.num) : 0;

function evaluate(s, mind) {
  const p = s.me, me = s.players[p], {hexes, vertices, edges} = s.board;
  const open = new Set(E.legalSettlements(s,p,true));
  const roads = me.pieces.road ? E.legalRoads(s,p) : [];
  const sites = E.legalSettlements(s,p,false);
  const w = weights(s,mind.personality,!sites.length && (!roads.length || !open.size),mind.blind);
  const production = E.emptyRes(), supply = E.emptyRes();
  for (const h of hexes) if (pips(h)) supply[h.res] += pips(h);
  for (const [v,b] of Object.entries(s.buildings)) if (b.owner === p) {
    for (const i of vertices[v].hexes) {
      const h = hexes[i];
      if (pips(h)) production[h.res] += pips(h)*(b.type === 'city' ? 2 : 1);
    }
  }
  function spot(v, city = false) {
    const {hexes: tiles,port} = vertices[v];
    const seen = new Set();
    let score = 0;
    for (const i of tiles) {
      const h = hexes[i], r = h.res;
      if (!pips(h)) continue;
      const missing = !production[r] && !seen.has(r);
      const value = {ore:1.4,wheat:1.4,sheep:.85,wood:1,brick:1}[r];
      score += pips(h)*value*(.65+5/supply[r])*
        (city ? 1 : w.expand + (missing ? .45*w.diversify : 0));
      seen.add(r);
    }
    if (!city && port) score += w.port*(port.type === 'any' ? 3 : .5+production[port.type]*.6);
    return score;
  }

  // Price a plan after reserving its cost and converting only excess cards.
  const plans = [];
  const planning = s.phase !== 'setup' && (!s.pending || s.pending.type==='discard');
  // Missing cards approximate turns to completion. Reprice after every action
  // so an unexpected draw or a newly blocked site can change the goal.
  const horizon = mind.m < .2 ? 2 : mind.m < .5 ? 1 : 0;
  function plan(kind, action, value, vp) {
    const cost = E.COST[kind], missing = [], exchanges = [];
    for (const r of E.RES) {
      const extra = me.res[r] - (cost[r] || 0);
      for (let i=0; i < -extra; i++) missing.push(r);
      for (let i=me.ratios[r]; i<=extra; i+=me.ratios[r]) exchanges.push(r);
    }
    missing.sort((a,b)=>production[a]-production[b]);
    exchanges.sort((a,b)=>me.ratios[a]-me.ratios[b]);
    const available = {...s.bank};
    const wanted = missing.filter(r=>available[r]-- > 0);
    const count = Math.min(wanted.length,exchanges.length);
    const gap = missing.length-count;
    const winning = !gap && vp + me.totalVP >= s.vpTarget;
    if (me.totalVP >= s.vpTarget-2) value += 15*vp/E.sumRes(cost);
    if (count) value += .5*w.port*(5-me.ratios[exchanges[0]]);
    let score = value + 2;
    if (gap) {
      score = gap <= horizon ? value / (1+gap*.58) : -1;
      // At risk of discarding, prefer spending to saving.
      if (me.resCount >= 7) score = count ? w.port : -1;
    }
    const next = count && (!gap || me.resCount >= 7 || me.ratios[exchanges[0]]===2)
      ? {type:'bankTrade',give:exchanges[0],get:wanted[0]}
      : gap ? {type:'endTurn'} : action;
    plans.push({kind,cost,missing,score,next,value,gap,winning});
  }
  if (planning) {
    if (me.pieces.city) for (const v of E.legalCities(s,p))
      plan('city',{type:'buildCity',v},(10+spot(v,true)*.7)*w.upgrade,1);
    if (me.pieces.settlement) for (const v of sites)
      plan('settlement',{type:'buildSettlement',v},10*w.expand+spot(v)*.65,1);
    if (s.devDeck) plan('dev',{type:'buyDev'},4+4*w.army+w.disrupt*.6,.2);
  }
  const rival = Math.max(4,...s.players.filter(x=>x!==me).map(x=>x.roadLen));
  const routes = roads.map(e=>{
    let reach = 0;
    for (const v of edges[e].v) {
      if (s.buildings[v] || vertices[v].edges.some(i=>s.roads[i]===p)) continue;
      if (open.has(v)) reach = Math.max(reach,spot(v)+5);
      if (mind.m < .5) for (const u of vertices[v].adj)
        if (open.has(u) && !sites.includes(u)) reach = Math.max(reach,spot(u)*.65);
    }
    const length = E.roadLength({...s,roads:{...s.roads,[e]:p}},p);
    const claim = s.longestRoad !== p && length > rival;
    const score = reach*.55 + (length>me.roadLen ? 2*w.road : 0) + (claim ? 18 : 0);
    if (planning) plan('road',{type:'buildRoad',e},score,claim ? 2 : 0);
    return {e,score};
  });
  return {plans,routes,spot,w,production};
}
module.exports = {evaluate,pips};
