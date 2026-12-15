const E=require('../engine');

// Work backwards from unclaimed, settleable coasts, excluding sea lanes
// that are occupied or blocked by the pirate. Distances count ship pieces.
function navigation(s) {
  const {vertices,edges,hexes}=s.board, p=s.me;
  const island=v=>vertices[v].hexes.map(i=>hexes[i].island).find(Boolean);
  const bonus=v=>island(v)&&!s.players[p].landings.includes(island(v))?E.maps[s.sea.map].bonus:0;
  const distance=vertices.map(()=>Infinity), queue=[];
  const blocked=v=>s.buildings[v] || (s.ck?.units[v] && s.ck.units[v].owner!==p);
  vertices.forEach((v,i)=>{
    if(!bonus(i)||blocked(i)||s.ck?.units[i]||v.adj.some(j=>s.buildings[j]))return;
    queue.push(i);distance[i]=0;
  });
  for(let at=0;at<queue.length;at++){
    const v=queue[at];
    for(const i of vertices[v].edges){
      const edge=edges[i];
      if(s.roads[i]!=null||edge.hexes.includes(s.sea.pirate)||!edge.hexes.some(h=>hexes[h].res==='sea'))continue;
      const u=edge.v.find(x=>x!==v);
      if(distance[u]<Infinity||blocked(u)&&s.buildings[u]?.owner!==p)continue;
      distance[u]=distance[v]+1;
      if(!s.buildings[u])queue.push(u);
    }
  }
  function value(e){
    const [a,b]=edges[e].v;
    const toward=v=>s.buildings[v]?.owner===p||vertices[v].edges.some(i=>s.roads[i]===p&&s.sea.ships[i]!=null);
    const score=(from,to)=>toward(from)&&!toward(to)&&distance[to]<distance[from]
      ? 32/(1+distance[to]*.73) : 0;
    return Math.max(score(a,b),score(b,a));
  }
  return {value,bonus,distance};
}

function reposition(s,nav){
  const p=s.me, {edges}=s.board, sites=new Set(E.legalSettlements(s,p,false));
  for(const from of E.movable(s,p)){
    // Keep productive landing sites, active voyages and longest route intact.
    if(edges[from].v.some(v=>nav.distance[v]===0||sites.has(v)))continue;
    const old=Math.min(...edges[from].v.map(v=>nav.distance[v]));
    for(const e of E.legalShips(s,p,from)){
      if(!nav.value(e)||!edges[e].v.some(v=>nav.distance[v]<old))continue;
      const roads={...s.roads,[e]:p},ships={...s.sea.ships,[e]:s.turnNo};
      delete roads[from];delete ships[from];
      if(E.roadLength({...s,roads,sea:{...s.sea,ships}},p)>=s.players[p].roadLen)
        return {type:'moveShip',from,e};
    }
  }
}
module.exports={navigation,reposition};
