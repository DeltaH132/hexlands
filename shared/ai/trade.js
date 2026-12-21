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

// Would this exchange complete a purchase that is worth making?
const unlocks=(me,plans,paid,received)=>plans.some(x=>x.missing.length && x.value>3 &&
  E.ALL.every(r=>me.res[r]+(received[r]||0)-(paid[r]||0)>=(x.cost[r]||0)));

// Our own offer has answers. Take the first good one instead of waiting for the whole table.
function settle(s, plans) {
  const t=s.trade, me=s.players[s.me];
  const answer=({seat,id},accept)=>({type:'respondTrade',offerId:t.id,seat,replyId:id,accept});
  const answers=E.tradeSeats(s);
  const yes=answers.filter(x=>x.status==='accepted' && !dangerous(s,s.players[x.seat]))
    .sort((a,b)=>s.players[a.seat].vp-s.players[b.seat].vp)[0];
  if (yes) return answer(yes,true);
  const counter=answers.find(x=>x.status==='countered');
  if (!counter) return {type:'cancelTrade',offerId:t.id};
  // A counter must still unlock a purchase and beat the port.
  const {give,get}=E.tradeTerms(t,counter.seat), paid=E.sumRes(give);
  const rate=Math.min(...E.ALL.filter(r=>give[r]).map(r=>me.ratios[r]));
  return answer(counter,!dangerous(s,s.players[counter.seat]) && E.hasRes(me.res,give) &&
    unlocks(me,plans,give,get) && paid<=2 && paid<rate);
}

function respond(s, plans, cost, m, disrupt) {
  const t=s.trade, me=s.players[s.me], other=s.players[t.from];
  const decline={type:'respondTrade',offerId:t.id,accept:false};
  if (dangerous(s,other) || !E.hasRes(me.res,t.get)) return decline;
  const paid=E.sumRes(t.get), received=E.sumRes(t.give);
  const completes=unlocks(me,plans,t.get,t.give);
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
module.exports={propose,respond,settle};
