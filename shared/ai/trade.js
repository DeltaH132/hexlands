const E = require('../engine');
const {pips} = require('./evaluate');

const dangerous = (s,p) => p.vp + (s.ck?0:p.devCount) >= s.vpTarget-2;

// Only public production, capped at a small tie-break. No hand reconstruction.
function productionHint(s,seat,resource) {
  let dots=0;
  for (const [v,b] of Object.entries(s.buildings)) if (b.owner===seat)
    for (const i of s.board.vertices[v].hexes) {
      const tile=s.board.hexes[i];
      if (tile.res===resource && i!==s.robber) dots+=pips(tile);
    }
  return Math.min(1,dots/6);
}

function propose(s,plans,production,mind,random) {
  if (mind.offered) return;
  const me=s.players[s.me];
  const ready=Math.max(0,...plans.filter(x=>!x.missing.length).map(x=>x.value));
  const plan=plans.filter(x=>x.missing.length===1 && x.value>Math.max(3,ready))
    .sort((a,b)=>b.value-a.value)[0];
  if (!plan) return;
  const want=plan.missing[0];
  if (s.bank[want]+me.res[want]>=(E.GOODS.includes(want)?12:E.pileSize(s))) return;
  const reserved={...plan.cost};
  for(const {good,next} of s.ck?.status[s.me].levels||[]){
    if(!next.blocked)reserved[good]=next.cost;
  }
  const spare=r=>me.res[r]-(reserved[r]||0);
  let best=-Infinity, offer;
  s.players.forEach((p,i)=>{
    if (i===s.me || !p.resCount || dangerous(s,p) || mind.unavailable?.includes(i)) return;
    const hint=r=>mind.m>=.5 ? 0 : productionHint(s,i,r);
    const fit=Math.min(5,p.resCount)*.25 - Math.max(0,p.vp-me.vp)*.6 + hint(want)*.6;
    for (const r of s.ck?E.ALL:E.RES) if (spare(r)>0) {
      const score=fit+Math.min(3,spare(r))*.45+Math.min(10,production[r])*.08
        -hint(r)*.45+random()*.55;
      if (score>best) {
        best=score;
        const sweeten=spare(r)>=3 && me.ratios[r]>2 && p.vp<=me.vp && plan.kind!=='road';
        offer={type:'offerTrade',to:i,give:{[r]:sweeten?2:1},get:{[want]:1}};
      }
    }
  });
  return offer;
}

function respond(s, plans, cost, m, disrupt) {
  const offer=s.trade, me=s.players[s.me];
  const decline={type:'respondTrade',offerId:offer.id,accept:false};
  let t=offer;
  if (offer.from===s.me) {
    const seats=Object.keys(offer.responses).map(Number);
    const accepted=seats.find(i=>offer.responses[i].status==='accepted');
    const partner=accepted ?? seats.find(i=>offer.responses[i].status==='countered');
    if (partner==null) return {type:'cancelTrade',offerId:offer.id};
    t=offer.responses[partner];
    Object.assign(decline,{partner,revision:t.revision});
    if (accepted!=null) return {...decline,accept:true};
  }
  const other=s.players[decline.partner ?? offer.from];
  if (dangerous(s,other) || !E.hasRes(me.res,t.get)) return decline;
  const paid=E.sumRes(t.get), received=E.sumRes(t.give);
  const completes=plans.some(x=>x.missing.length && x.value>3 &&
    E.ALL.every(r=>me.res[r]+(t.give[r]||0)-(t.get[r]||0)>=(x.cost[r]||0)));
  // A counter to our own offer must still unlock a purchase and beat the port.
  if (offer.from===s.me) {
    const rate=Math.min(...E.ALL.filter(r=>t.get[r]).map(r=>me.ratios[r]));
    return {...decline,accept:!!completes && paid<=2 && paid<rate};
  }
  const worth=(bundle,receiving)=>E.ALL.reduce((sum,r)=>{
    const n=bundle[r]||0, need=(cost[r]||0)-me.res[r];
    return sum+n+1.5*Math.min(n,Math.max(0,need+(receiving?0:n)));
  },0);
  const benefit=worth(t.give,true)-worth(t.get,false);
  const risk=disrupt*Math.max(0,other.vp-me.vp)*.35;
  if (paid<=received && benefit+1.3*m+(completes ? .7 : 0)>=.25+risk)
    return {...decline,accept:true};
  const r=E.ALL.find(k=>t.give[k]);
  if (benefit>=-1 && paid<=received+1 && received<other.resCount)
    return {type:'counterTrade',offerId:t.id,give:t.get,get:{...t.give,[r]:t.give[r]+1}};
  return decline;
}
module.exports={propose,respond};
