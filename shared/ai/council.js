const E=require('../engine');
const {pips}=require('./evaluate');
const action=(s,item)=>({type:'cities',id:item.id,seq:s.seq});
const priority={Merchant:50,Medicine:44,Crane:42,Smithing:39,Encouragement:38,
  'Road Building':32,Engineering:30,Mining:27,Irrigation:27,Espionage:22,
  'Resource Monopoly':26,'Trade Monopoly':23,Wedding:24,'Guild Dues':23,
  Sabotage:21,Treason:24,Alchemy:32,Invention:12,Taxation:12};
function choose(s,mind,cost,spot,random){
  const p=s.me,me=s.players[p],{choices,units,attack,ship}=s.ck;
  const event=s.pending?.type==='choice',title=s.pending?.title||'';
  const utility=r=>3*((cost[r]||0)-me.res[r])+(E.GOODS.includes(r)?2:0);
  const stake=h=>h.verts.reduce((n,v)=>{
    const b=s.buildings[v];
    return n+(b?(b.owner===p?1:-.36)*(b.type==='city'?2:1):0);
  },0);
  function rate({label:l,card,target:v,metro,detail}){
    if(event){
      if(l==='Pass'||l==='Done')return 0;
      if(l==='Downgrade city')return 80-spot(v,true)-(s.buildings[v].wall?4:0);
      if(l==='Remove knight')return 15-units[v].rank*3-Number(units[v].active);
      if(l.startsWith('Place rank'))return 10*Number(l.at(-1))-spot(v)*.2;
      if(l==='Relocate')return 20-spot(v)*.2;
      if(l==='Swap numbers')return -stake(s.board.hexes[v])*pips(s.board.hexes[v]);
      if(l.startsWith('Offer '))return -utility(l.split(' ')[1]);
      if(E.ALL.includes(l))return /give|discard|choose a commodity/.test(title)?-utility(l):utility(l);
      if(title==='Return a progress card')return -(priority[l]||14);
      if(l==='Science')return 33;
      return priority[l]||15;
    }
    if(l.startsWith('Return '))return me.dev.length>4?10-(priority[l.slice(7)]||14)/6:-Infinity;
    if(metro)return 100+spot(v,true)*.1;
    if(card){
      if(card==='Alchemy'){
        const roll=Number(detail.split(' ')[1]);
        return roll===7?-10:s.board.hexes.reduce((n,h,i)=>n+(h.num===roll&&i!==s.robber?stake(h)*10:0),1);
      }
      if(card==='Diplomacy')return s.roads[v]===p?-Infinity:16+s.players[s.roads[v]].vp;
      if(card==='Merchant Fleet')return me.res[l.split(' ')[0]]>=2?18:-Infinity;
      if(card==='Commercial Harbor')return -utility(l.split(' ')[1]);
      if(card==='Merchant')return 50+pips(s.board.hexes[v]);
      if(card==='Medicine')return 44+spot(v,true)*.4;
      if(card==='Invention')return 10+stake(s.board.hexes[v])*(4-pips(s.board.hexes[v]));
      if(E.ALL.includes(l))return (E.GOODS.includes(l)?12:19)-s.bank[l]-me.res[l]+utility(l)*.25;
      return priority[card]||14;
    }
    if(l.includes(' · level '))return 28+(l.startsWith('Science')?6:0);
    const danger=me.knights<me.cities || s.players.reduce((n,q)=>n+q.knights,0)<attack;
    if(l==='Activate')return danger?35+ship:14;
    if(l==='Promote' || l==='Recruit'){
      if(!me.cities || me.army.reduce((n,u)=>n+u.rank,0)>=me.cities+1)return -Infinity;
      const value=(danger?28+ship:6)+(mind.personality==='warlord'?4:0);
      return l==='Promote'?value+3:value-spot(v)*.28;
    }
    if(l==='Build wall')return me.res.brick>=3||me.resCount>=me.safe?11:-Infinity;
    if(l==='Displace' && ship<4)return 9;
    if(l.startsWith('Chase') && ship<4)return 8;
    if(l==='Move' && ship<4 && spot(v[0])>spot(v[1])+8)return 5;
    return -Infinity;
  }
  let top,score=event?-Infinity:0;
  for(const c of choices){
    const n=rate(c)+mind.m*random()*3;
    if(n>score){top=c;score=n}
  }
  if(top)return action(s,top);
  if(event&&choices.length)return action(s,choices[0]);
}
module.exports={choose};
