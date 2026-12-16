export const canSpectate=quality=>quality===3||quality===4;

// Compare public snapshots, including the seat-filtered event stream for thefts.
export function activity(old,v,time){
  if(!old||v.seq<old.seq)return [];
  const points=[],{vertices,edges,hexes}=v.board;
  function add(p,weight){
    if(p)points.push({x:p.x,y:p.y,weight,time});
  }
  function edge(i){
    const [a,b]=edges[i].v.map(k=>vertices[k]);
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  // Public spectator snapshots omit rolled, harvest and private event metadata.
  const newLines=v.rolled==null&&v.log&&old.log
    ? v.log.slice(old.log.length<100?old.log.length:v.log.lastIndexOf(old.log.at(-1))+1):[];
  const roll=v.dice&&(v.rolled==null?newLines.some(m=>/ rolled [0-9]+\.$/.test(m)):
    v.rolled&&(!old.rolled||old.turnNo!==v.turnNo));
  const raid=v.ck&&(v.ck.raids!==old.ck?.raids||roll&&v.ck.event==='Ship');
  const paid=v.harvest&&v.harvest.turn===v.turnNo&&old.harvest?.turn!==v.turnNo;
  if(paid)for(const i of new Set(v.harvest.sources.map(s=>s.h)))add(hexes[i],4);
  if(v.dice&&(paid||roll))hexes.forEach((h,i)=>{
    if(paid&&h.res!=='gold')return;
    if(i!==v.robber&&h.num===v.dice[0]+v.dice[1]&&h.verts.some(k=>v.buildings[k]))add(h,4);
  });
  for(const [i,b] of Object.entries(v.buildings))
    if(JSON.stringify(old.buildings[i])!==JSON.stringify(b))add(vertices[i],8);
  for(const [i,owner] of Object.entries(v.roads))
    if(old.roads[i]!==owner||old.sea?.ships[i]!==v.sea?.ships[i])add(edge(i),6);
  for(const [i,u] of Object.entries(v.ck?.units||{}))
    if(raid||JSON.stringify(u)!==JSON.stringify(old.ck?.units[i]))add(vertices[i],7);
  if(v.robber!==old.robber)add(hexes[v.robber],9);
  if(v.sea?.pirate!==old.sea?.pirate)add(hexes[v.sea?.pirate],9);
  let trade=v.trade&&!old.trade||newLines.some(m=>/\btraded\b/.test(m));
  for(const e of v.events||[]){
    if(e.seq<=old.seq)continue;
    const at=e.steal?.at;
    if(at)add(at.kind==='e'?edge(at.id):vertices[at.id],9);
    if(/\btraded\b/.test(e.msg))trade=true;
  }
  if(!points.length&&(trade||raid)){
    for(const [i,b] of Object.entries(v.buildings))
      if(raid?b.type==='city':b.owner===v.current)add(vertices[i],raid?5:2);
  }
  return points;
}

// Nearby actions reinforce each other. Keep the winning location fixed as it cools.
export function hottest(points,now){
  let best=null,high=.7;
  for(const p of points){
    let score=0;
    for(const q of points){
      const distance=Math.hypot(q.x-p.x,q.y-p.y);
      score+=q.weight*Math.exp((q.time-now)/4200)*Math.max(0,1-distance/2.4);
    }
    if(score>high){best=p;high=score}
  }
  return best;
}
