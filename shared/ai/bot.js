const E = require('../engine');
const {mindset} = require('./directives');
const {evaluate,pips} = require('./evaluate');
const {choose}=require('./council');
const {reposition}=require('./navigation');
const {propose,respond,settle} = require('./trade');

function best(items, score, noise=0, random=Math.random) {
  let top, max = -Infinity;
  for (const x of items) {
    const value = score(x) + (noise ? noise*(random()-.5) : 0);
    if (value > max) { max=value; top=x; }
  }
  return top;
}

function discard(me, amount, cost={}) {
  const res = E.emptyRes();
  while (amount-- > 0) {
    const r = best(E.ALL.filter(k=>me.res[k]>res[k]),k=>me.res[k]-res[k]-(cost[k]||0));
    res[r]++;
  }
  return {type:'discard',res};
}


function decide(s, config={}, random=Math.random, mind=mindset(s,config,random)) {
  const p = s.me, me = s.players[p], pending = s.pending?.type;
  const noise = 45*mind.m**1.6;
  if (!s.ck && s.phase==='main' && !s.rolled && !pending && !s.trade && (s.devPlayed || !me.dev.includes('knight')))
    return {type:'roll'};
  if (pending==='steal') return {type:'steal',target:best(s.pending.cands,i=>s.players[i].vp,noise/4,random)};
  const {plans,routes,spot,w,production,nav} = evaluate(s,mind);
  if (pending==='robber') {
    const h = best(E.robberHexes(s),i=>{
      const tile = s.board.hexes[i];
      if(tile.res==='sea')return tile.edges.reduce((n,e)=>{
        const owner=s.roads[e];
        if(s.sea.ships[e]==null)return n;
        return n+(owner===p?-100:10+s.players[owner].vp*w.disrupt);
      },0);
      return tile.verts.reduce((score,v)=>{
        const b = s.buildings[v];
        if (!b) return score;
        const target = s.players[b.owner];
        return score + (b.owner===p ? -100 : (target.resCount ? 7 : 0) +
          pips(tile)*(b.type==='city'?2:1)+target.vp*w.disrupt);
      },0);
    },noise/2,random);
    return {type:'moveRobber',h};
  }
  if (s.phase==='setup' && s.setup.need==='settlement')
    return {type:'setupSettlement',v:best(E.legalSettlements(s,p,true),v=>spot(v),noise,random)};
  if (s.phase==='setup' || pending==='roadBuilding'){
    const route=best(routes,r=>r.score,noise,random);
    if(!route)return {type:'endRoadBuilding'};
    return {type:pending?'buildRoad':'setupRoad',e:route.e,...(route.ship&&{ship:true})};
  }
  const goal = best(plans,x=>x.value/(1+x.gap*.6));
  const cost = goal?.cost || E.COST.city;
  if (pending==='gold')return {type:'gold',r:best(E.RES.filter(r=>s.bank[r]>0),
    r=>10*((cost[r]||0)-me.res[r])-production[r])};
  if (pending==='choice')return choose(s,mind,cost,spot,random);
  if (pending==='discard') return discard(me,s.pending.need[p],cost);
  if (s.trade) return s.trade.from===p ? settle(s,plans) : respond(s,plans,cost,mind.m,w.disrupt);
  const winning = plans.find(x=>x.winning);
  if (winning && s.rolled) return winning.next;
  // Victory point cards count automatically, including on the purchase turn.
  if(s.ck){
    const choice=choose(s,mind,cost,spot,random);
    if(choice)return choice;
  }else if (!s.devPlayed) {
    const cards = [];
    for (const card of new Set(me.dev)) {
      const play = {type:'playDev',card};
      if (card==='knight') cards.push({...play,score:w.army+w.disrupt});
      if (!s.rolled) continue;
      if (card==='roadBuilding' && routes.length) cards.push({...play,score:w.road+w.expand});
      if (card==='monopoly') {
        // Public bank balance gives aggregate holdings. Mistakes blur this estimate.
        const estimate = r=>E.pileSize(s)-s.bank[r]-me.res[r];
        const r = best(E.RES,k=>estimate(k)+(goal?.missing.includes(k)?1:0),12*mind.m,random);
        if (estimate(r)>0) cards.push({...play,r,score:estimate(r)});
      }
      if (card==='yearOfPlenty') {
        const pick = first=>best(E.RES.filter(r=>s.bank[r]>(r===first?1:0)),
          r=>10*((cost[r]||0)-me.res[r]-(first===r?1:0))-production[r]);
        const r1=pick(), r2=pick(r1);
        if (r2) cards.push({...play,r1,r2,score:3});
      }
    }
    if (cards.length) {
      const {score,...play} = best(cards,x=>x.score,noise/4,random);
      return play;
    }
  }
  if (!s.rolled) return {type:'roll'};
  if(nav){
    const move=reposition(s,nav);
    if(move)return move;
  }
  const offer = !s.partner && propose(s,plans,production,mind,random);
  if (offer) return offer;
  return best(plans.filter(x=>x.score>=0),x=>x.score,noise,random)?.next || {type:'endTurn'};
}

function fallback(s) {
  const p = s.me;
  if (s.trade) return s.trade.from===p ? {type:'cancelTrade',offerId:s.trade.id} :
    {type:'respondTrade',offerId:s.trade.id,accept:false};
  if (s.phase==='setup') return s.setup.need==='road' ?
    (E.legalRoads(s,p).length?{type:'setupRoad',e:E.legalRoads(s,p)[0]}:{type:'setupRoad',e:E.legalShips(s,p)[0],ship:true}) : {type:'setupSettlement',v:E.legalSettlements(s,p,true)[0]};
  switch (s.pending?.type) {
    case 'discard': return discard(s.players[p],s.pending.need[p]);
    case 'robber': return {type:'moveRobber',h:E.robberHexes(s)[0]};
    case 'gold': return {type:'gold',r:E.RES.find(r=>s.bank[r])};
    case 'choice': return {type:'cities',seq:s.seq,id:s.ck.choices[0].id};
    case 'steal': return {type:'steal',target:s.pending.cands[0]};
    case 'roadBuilding': return {type:'endRoadBuilding'};
    default: return {type:s.rolled?'endTurn':'roll'};
  }
}

function step(state,p,config,memory,onError=console.error,unavailable=[]) {
  const s = E.view(state,p);
  try {
    if (memory[p]?.turn !== s.turnNo) memory[p] = mindset(s,config,Math.random);
    // Leave a full round between solicitations of the same seat, across bots.
    memory[p].unavailable = s.players.flatMap((_,i)=>unavailable.includes(i) ||
      s.turnNo - memory.lastAsk?.[i] <= s.players.length ? [i] : []);
    const action = decide(s,config,Math.random,memory[p]);
    const res = E.act(state,p,action);
    if (res.ok && action.type==='offerTrade') {
      memory[p].offered=true;
      (memory.lastAsk ??= {})[action.to]=s.turnNo;
    }
    if (res.ok) return action;
    throw Error(action.type+' '+res.error);
  } catch (err) {
    onError(err);
    const action = fallback(s);
    const res = E.act(state,p,action);
    if (!res.ok) throw Error(res.error);
    return action;
  }
}
module.exports = {decide,step,fallback,best};
