// Only public counters belong here. Never enumerate a player's cards.
function leaderboardStats(view, seat, viewer) {
  const p=view.players[seat];
  const awards=[];
  if(view.longestRoad===seat) awards.push('Longest Route');
  if(view.largestArmy===seat) awards.push('Strongest Guard');
  if(view.ck){
    if(p.defender) awards.push('Defender × '+p.defender);
    if(view.ck.merchant?.p===seat) awards.push('Trader');
    for(const track of p.metro) awards.push(track+' metropolis');
  }
  if(view.sea && p.landings.length) awards.push('Island landings × '+p.landings.length);
  const stats=['Hand '+p.resCount,(view.ck?'Progress ':'Dev ')+p.devCount,
    (view.ck?'Strength ':'Knights ')+p.knights,'Route '+p.roadLen];
  const own=seat===viewer && p.totalVP!=null;
  return {publicVP:p.vp,stats,awards,privateScore:own?
    'Private · Hidden VP '+(p.totalVP-p.vp)+' · Total '+p.totalVP+' VP':''};
}
if(typeof module!=='undefined') module.exports=leaderboardStats;
