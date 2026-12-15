const E = require('../engine');
const {navigation}=require('./navigation');
const { weights } = require('./directives');
const pips = h => h.num ? 6 - Math.abs(7 - h.num) : 0;

function evaluate(s, mind) {
  const p = s.me, me = s.players[p], {hexes, vertices, edges} = s.board;
  const open = new Set(E.legalSettlements(s,p,true));
  const nav=s.sea?navigation(s):null;
  const ships=me.pieces.ship && s.pending?.piece!=='road'?E.legalShips(s,p):[];
  const roads = me.pieces.road && s.pending?.piece!=='ship' ? E.legalRoads(s,p) : [];
  const sites = E.legalSettlements(s,p,false);
  const w = weights(s,mind.personality,!sites.length && (!(roads.length+ships.length) || !open.size),mind.blind);
  const production = {...E.emptyRes(),gold:0}, supply = {...E.emptyRes(),gold:0};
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
      const value = {ore:1.4,wheat:1.4,sheep:.85,wood:1,brick:1,gold:2}[r];
      score += pips(h)*value*(.65+5/supply[r])*
        (city ? 1 : w.expand + (missing ? .45*w.diversify : 0));
      seen.add(r);
    }
    if (!city && port) score += w.port*(port.type === 'any' ? 3 : .5+production[port.type]*.6);
    if(nav&&!city){
      score+=nav.bonus(v)*10;
      if(nav.distance[v]<=3)score+=3*w.expand;
    }
    return score;
  }

  // Price a plan after reserving its cost and converting only excess cards.
  const plans = [];
  const planning = s.phase !== 'setup' && (!s.pending || ['discard','choice','gold'].includes(s.pending.type));
  // Missing cards approximate turns to completion. Reprice after every action
  // so an unexpected draw or a newly blocked site can change the goal.
  const horizon = mind.m < .2 ? 2 : mind.m < .5 ? 1 : 0;
  function plan(kind, action, value, vp, cost=E.COST[kind]) {
    const missing = [], exchanges = [];
    for (const r of s.ck?E.ALL:E.RES) {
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
      if (me.resCount >= (s.handStatus?.limit ?? 7)) score = count ? w.port : -1;
    }
    const next = count && (!gap || me.resCount >= (s.handStatus?.limit ?? 7) || me.ratios[exchanges[0]]===2)
      ? {type:'bankTrade',give:exchanges[0],get:wanted[0]}
      : gap ? {type:'endTurn'} : action;
    plans.push({kind,cost,missing,score,next,value,gap,winning});
  }
  if (planning) {
    for (const v of E.legalCities(s,p)) if(me.pieces.city||s.buildings[v].fallen)
      plan('city',{type:'buildCity',v},(10+spot(v,true)*.7)*(s.ck?Math.max(1,w.upgrade):w.upgrade)+(s.ck&&!me.cities?18:0),1);
    if (me.pieces.settlement) for (const v of sites)
      plan('settlement',{type:'buildSettlement',v},10*w.expand+spot(v)*.65+(nav?.bonus(v)||0)*8,1+(nav?.bonus(v)||0));
    if(s.ck && me.cities){
      // Plan exchanges against public improvement costs. Once funded, use
      // the engine's fresh choice ID instead of caching a stale city target.
      for(const {track,good,next} of s.ck.status[p].levels){
        if(next.blocked||next.have>=next.cost)continue;
        const gain=['claim','take'].includes(next.metropolis);
        const value=gain?34:next.level===3?13:next.level===1?9:6;
        plan(track,null,value,gain?2:0,{[good]:next.cost});
      }
      if(me.knights<me.cities){
        const idle=me.army.some(k=>!k.active);
        const cost=idle?{wheat:1}:{ore:1,sheep:1};
        if(!E.hasRes(me.res,cost))plan('defense',null,12+s.ck.ship*2,0,cost);
      }
    }
    if (s.devDeck) plan('dev',{type:'buyDev'},4+4*w.army+w.disrupt*.6,.2);
  }
  const rival = Math.max(4,...s.players.filter(x=>x!==me).map(x=>x.roadLen));
  const routes = [...roads.map(e=>({e})),...ships.map(e=>({e,ship:true}))].map(({e,ship})=>{
    let reach = 0;
    for (const v of edges[e].v) {
      if (s.buildings[v] || vertices[v].edges.some(i=>s.roads[i]===p)) continue;
      if (open.has(v)) reach = Math.max(reach,spot(v)+5);
      if (mind.m < .5) for (const u of vertices[v].adj)
        if (open.has(u) && !sites.includes(u)) reach = Math.max(reach,spot(u)*.65);
    }
    const sea=ship?{...s.sea,ships:{...s.sea.ships,[e]:s.turnNo}}:s.sea;
    const length = E.roadLength({...s,sea,roads:{...s.roads,[e]:p}},p);
    const claim = s.longestRoad !== p && length > rival;
    const score = (ship?nav.value(e):0)+reach*.55 + (length>me.roadLen ? 2*w.road : 0) + (claim ? 18 : 0);
    const route=ship?{e,ship:true}:{e};
    if (planning && (!(s.sea||s.ck)||score>0)) plan(ship?'ship':'road',{type:'buildRoad',...route},score,claim ? 2 : 0);
    return {...route,score};
  });
  return {plans,routes,spot,w,production,nav};
}
module.exports = {evaluate,pips};
