// Castles & Raiders (internal mode 'cities') for two to four seats. Engine hooks are shared by Node and pass-and-play.
function createCities({seatAfter,RES,GOODS,ALL,dicePair,shuffle,log,need,produce,pay,hasRes,sumRes,legalRoads,legalShips,canRoute,strandsKnight,legalCities,publicVP,pirateStart}) {
  const product={wood:'paper',sheep:'cloth',ore:'coin'};
  const R=createCities.rules, tracks=R.tracks;
  const lists={
    Science:{Alchemy:2,Crane:2,Engineering:1,Invention:2,Irrigation:2,Medicine:2,Mining:2,'Road Building':2,Smithing:2,Printing:1},
    Trade:{'Commercial Harbor':2,'Guild Dues':2,Merchant:6,'Merchant Fleet':2,'Trade Monopoly':2,'Resource Monopoly':4},
    Politics:{Diplomacy:2,Encouragement:2,Espionage:3,Intrigue:2,Sabotage:2,Treason:2,Taxation:2,Constitution:1,Wedding:2}
  };
  const fields=Object.keys(tracks);
  const fieldOf=card=>fields.find(k=>lists[k][card]);
  const keys=o=>Object.keys(o).map(Number);
  const seats=s=>s.players.map((_,i)=>seatAfter(s,s.current,i));
  const cities=(s,p)=>keys(s.buildings).filter(v=>s.buildings[v].type==='city' && (p==null || s.buildings[v].owner===p));
  const army=(s,p)=>keys(s.ck.units).filter(v=>s.ck.units[v].owner===p);
  const power=(s,p)=>army(s,p).reduce((n,v)=>n+(s.ck.units[v].active?s.ck.units[v].rank:0),0);
  const walls=(s,p)=>cities(s,p).filter(v=>s.buildings[v].wall).length;
  const handLimit=(s,p)=>7+2*walls(s,p);
  const at=(s,v)=>s.buildings[v]||s.ck.units[v];
  const hasRoad=(s,p,v)=>s.board.vertices[v].edges.some(e=>s.roads[e]===p);
  const emptySites=(s,p)=>keys(s.board.vertices).filter(v=>!at(s,v)&&hasRoad(s,p,v));
  const stock=(s,p,rank)=>army(s,p).filter(v=>s.ck.units[v].rank===rank).length<2;
  const recruitCost={sheep:1,ore:1};
  function init(s,rng) {
    s.vpTarget=13;
    s.devDeck=[];
    s.ck={ship:0,raids:0,event:null,battle:null,units:{},decks:{},queue:[],fleet:[],merchant:null};
    for(const k of fields) s.ck.decks[k]=shuffle(Object.entries(lists[k]).flatMap(([name,n])=>Array(n).fill(name)),rng);
    for(const r of GOODS) s.bank[r]=12;
    for(const pl of s.players) Object.assign(pl,{levels:{Science:0,Trade:0,Politics:0},defender:0,points:[]});
  }
  function bonus(s,p) {
    return s.players[p].points.length+s.players[p].defender+
      cities(s,p).filter(v=>s.buildings[v].metro).length*R.METRO_VP+Number(s.ck.merchant?.p===p);
  }
  function discount(s,p,r) {
    const m=s.ck.merchant;
    return (m?.p===p && s.board.hexes[m.h].res===r) ||
      (GOODS.includes(r)&&s.players[p].levels.Trade>=R.PERK) || (p===s.current && s.ck.fleet.includes(r));
  }
  function reachable(s,p,start,rank=0) {
    const seen=new Set([start]), out=[];
    for(const v of seen) for(const e of s.board.vertices[v].edges) {
      if(s.roads[e]!==p) continue;
      const u=s.board.edges[e].v.find(i=>i!==v);
      if(seen.has(u)) continue;
      const piece=at(s,u);
      if(!piece || (piece.owner!==p && piece.rank<rank)) out.push(u);
      if(!piece || piece.owner===p) seen.add(u);
    }
    return [...new Set(out)];
  }
  // Draw events carry structured data for the table: everyone sees who drew which colour,
  // and only the drawer's own event names the hidden card.
  const tag=(s,data)=>Object.assign(s.log.at(-1),data);
  function draw(s,p,k) {
    const pl=s.players[p],card=s.ck.decks[k].pop();
    if(!card) {
      log(s,`The ${k} deck is empty · ${pl.name} draws nothing.`);
      tag(s,{drew:{p,track:k,empty:true}});
      return 'empty';
    }
    if(card==='Printing'||card==='Constitution') {
      pl.points.push(card);
      log(s,`${pl.name} reveals ${createCities.cardName(card)} (+1 point).`);
      tag(s,{drew:{p,track:k,name:card,points:true}});
      return 'points';
    }
    pl.dev.push(card);
    log(s,`${pl.name} draws a ${k} card.`,seats(s).filter(i=>i!==p));
    tag(s,{drew:{p,track:k}});
    log(s,`You drew ${createCities.cardName(card)}.`,[p]);
    tag(s,{drew:{p,track:k,name:card}});
    if(p!==s.current && pl.dev.length>4) s.ck.queue.unshift({kind:'Return a progress card',p});
    return 'card';
  }
  // A city gate: each player with at least `min` in that track draws (level n draws on red 1 to n+1).
  // Levels and the red die are public, so the outcome list is safe to show to everyone.
  function gate(s,k) {
    const red=s.dice[1],min=Math.max(1,red-1);
    const results=seats(s).map(p=>({p,level:s.players[p].levels[k]}));
    const short=results.filter(r=>red>R.drawUpTo(r.level));
    log(s,`${k} gate · red ${red} · ${k} ${min}+ draws.`+(short.length===results.length?' Nobody qualifies.':'')+
      (short.length?' No card: '+short.map(r=>`${s.players[r.p].name} (${k} ${r.level})`).join(', ')+'.':''));
    tag(s,{gate:{track:k,red,min,results}});
    for(const r of results) r.drew=red<=R.drawUpTo(r.level)?draw(s,r.p,k):null;
  }
  function raid(s) {
    const ck=s.ck, strength=s.players.map((_,p)=>power(s,p)), attack=cities(s).length;
    const defense=strength.reduce((a,b)=>a+b,0), won=defense>=attack;
    ck.ship=0; ck.raids++;
    if(ck.raids===1) {
      // An old save may have no pirate yet; it joins at its start tile.
      if(s.sea && s.sea.pirate==null) s.sea.pirate=pirateStart(s);
      log(s,s.sea?'The bandit and pirate can now be moved.':'The bandit can now be moved.');
    }
    const battle=ck.battle={attack,defense,won,round:ck.raids};
    if(won) {
      const leaders=seats(s).filter(i=>strength[i]===Math.max(...strength));
      if(leaders.length>1) {
        battle.detail=leaders.map(i=>s.players[i].name).join(' & ')+' tied · choose progress decks';
        for(const p of leaders) ck.queue.push({kind:'Choose a progress deck',p});
      } else {
        const leader=s.players[leaders[0]];
        leader.defender++;
        battle.detail=leader.name+' earns a defense point';
      }
    } else {
      const vulnerable=seats(s).filter(p=>cities(s,p).some(v=>!s.buildings[v].metro));
      const low=Math.min(...vulnerable.map(p=>strength[p]));
      const losers=vulnerable.filter(p=>strength[p]===low);
      battle.detail=losers.length?losers.map(p=>s.players[p].name).join(' & ')+' · lose one city each':'All cities protected';
      for(const p of losers) ck.queue.push({kind:'Choose a city to downgrade',p});
    }
    log(s,`Raid ${ck.raids} · ${defense} defense vs ${attack} attackers. ${battle.detail}.`);
    for(const u of Object.values(ck.units)) u.active=false;
  }
  function roll(s,dice) {
    const ck=s.ck;
    s.dice=dice||dicePair(s);
    s.rolled=true;
    ck.event=['Ship','Ship','Ship',...fields][Math.floor(Math.random()*6)];
    const total=s.dice[0]+s.dice[1];
    log(s,`${s.players[s.current].name} rolled ${total}.`);
    tag(s,{announce:true});
    if(ck.event==='Ship') {
      if(++ck.ship===7) raid(s);
      else log(s,`Barbarian ship advances · ${7-ck.ship} steps left.`);
    } else {
      gate(s,ck.event);
    }
    ck.queue.push({kind:'produce',total});
    advance(s);
  }
  // Finish event choices in turn order before resolving the production dice.
  function advance(s) {
    while(!s.pending && s.ck.queue.length) {
      const task=s.ck.queue.shift();
      if(task.kind==='produce') {
        if(task.total===7) {
          const discard={};
          for(const p of seats(s)) {
            const n=sumRes(s.players[p].res);
            if(n>handLimit(s,p)) discard[p]=Math.floor(n/2);
          }
          if(keys(discard).length) s.pending={type:'discard',need:discard};
          else if(s.ck.raids) s.pending={type:'robber'};
          else log(s,s.sea?'The bandit and pirate wait for the first raid.':'The bandit waits for the first raid.');
        } else {
          const produced=produce(s,task.total);
          for(const p of seats(s)) if(s.players[p].levels.Science>=R.PERK && !sumRes(produced[p]) && !s.sea?.gold[p])
            s.ck.queue.push({kind:'Aqueduct · take a resource',p});
        }
      } else {
        s.pending={type:'choice',player:task.p,title:task.kind,task};
        if(!options(s,task.p).length) s.pending=null;
      }
    }
  }
  function displace(s,v) {
    const unit=s.ck.units[v];
    delete s.ck.units[v];
    s.ck.queue.push({kind:'Relocate your knight',p:unit.owner,v,unit});
  }
  // The next improvement on track k for player p, and what stands in its way.
  function nextLevel(s,p,k) {
    const n=s.players[p].levels[k]+1,r=tracks[k],own=cities(s,p);
    const old=cities(s).find(v=>s.buildings[v].metro===k);
    const owns=old!=null && s.buildings[old].owner===p;
    const vacant=own.filter(v=>!s.buildings[v].metro);
    const metro=n>=R.METRO && !owns;
    const gain=metro && s.players.every((pl,i)=>i===p || n>pl.levels[k]);
    const blocked=n>R.MAX?'max':!own.length?'city':metro && !vacant.length?'metroCity':null;
    return {n,r,old,owns,vacant,gain,blocked};
  }
  // Put track k's metropolis on city v of player p, taking it off its previous city if any.
  // The log line is public, names the track and any player who lost it, and is tagged with the
  // city so every table can point at it.
  function placeMetro(s,p,k,v,old,from,choices) {
    if(old!=null) delete s.buildings[old].metro;
    s.buildings[v].metro=k;
    const who=i=>s.players[i].name;
    log(s,who(p)+(from!=null&&from!==p?' takes the '+k+' metropolis from '+who(from):' builds the '+k+' metropolis')+
      ' (+'+R.METRO_VP+' VP)'+(choices===1?' on their only free city':'')+'.');
    tag(s,{metro:{p,track:k,v,from,auto:choices===1}});
  }
  // Public per-track status for every seat; the viewer also gets their next step.
  function status(s,viewer) {
    return s.players.map((pl,p)=>({levels:fields.map(k=>{
      const level=pl.levels[k];
      const row={track:k,good:tracks[k],level,drawUpTo:R.drawUpTo(level),perk:level>=R.PERK,
        metropolis:cities(s,p).some(v=>s.buildings[v].metro===k)};
      if(p===viewer) {
        const {n,gain,blocked,old,owns}=nextLevel(s,p,k);
        row.next=n>R.MAX?{level:null,blocked}:{level:n,cost:R.cost(n),have:pl.res[tracks[k]],blocked,
          metropolis:n<R.METRO?null:owns?'keep':gain?(old!=null?'take':'claim'):old!=null?'held':'tied',
          crane:pl.dev.includes('Crane')};
      }
      return row;
    })}));
  }
  // Generate legal, seat-specific choices. Only plain labels and targets leave the server.
  function options(s,p) {
    const ck=s.ck,pl=s.players[p],own=pl.res;
    const rivals=seats(s).filter(i=>i!==p),q=s.pending?.task?.other??rivals[0];
    const other=s.players[q],theirs=other.res;
    const targetName=i=>rivals.length===1?'':' · '+s.players[i].name+' (#'+(i+1)+')';
    const V=s.board.vertices, H=s.board.hexes, U=ck.units;
    const choices=[];
    function add(label,run,target=null,kind='v',detail='') {
      choices.push({label,run,target,kind,detail,group,card});
    }
    let group='Event',card=null;
    const moveCard=(from,to,r,n=1)=>{ from[r]-=n; to[r]+=n; };
    const discard=c=>{pl.dev.splice(pl.dev.indexOf(c),1);ck.decks[fieldOf(c)].unshift(c);};
    const order=s.pending?.task;
    const actv=u=>{u.active=true;u.activated=s.turnNo;};
    const promote=v=>{U[v].rank++;U[v].promoted=s.turnNo;};
    const canPromote=v=>U[v].rank<3 && (U[v].rank===1||pl.levels.Politics>=R.PERK) &&
      U[v].promoted!==s.turnNo && stock(s,p,U[v].rank+1);
    const take=(from,to,kind,count,resources)=>{
      for(const r of resources) if(from[r]) add(r,()=>{
        moveCard(from,to,r);
        if(count>1) ck.queue.unshift({...order,count:count-1});
      },null,'v',from[r]+' available');
    };
    if(order) {
      if(order.p!==p) return [];
      const {kind,count,v,unit}=order;
      switch(kind) {
        case 'Choose a progress deck':
          for(const k of fields) if(ck.decks[k].length) add(k,()=>draw(s,p,k));
          break;
        case 'Choose a city to downgrade':
          for(const x of cities(s,p)) if(!s.buildings[x].metro) add('Downgrade city',()=>{
            const fallen=pl.pieces.settlement===0;
            s.buildings[x]={owner:p,type:'settlement',fallen};
            if(!fallen) {pl.pieces.settlement--;pl.pieces.city++;}
            log(s,pl.name+' lost a city and its defenses.');
          },x);
          break;
        case 'Return a progress card':
          for(const name of new Set(pl.dev)) add(name,()=>discard(name));
          break;
        case 'Aqueduct · take a resource': take(s.bank,own,kind,1,RES); break;
        case 'Guild Dues · take a card': take(theirs,own,kind,count,ALL);break;
        case 'Wedding · give a card': take(own,theirs,kind,count,ALL);break;
        case 'Sabotage · discard a card': take(own,s.bank,kind,count,ALL);break;
        case 'Harbor · next player':
          for(const i of order.remaining)for(const r of RES)if(own[r])add('Offer '+r+targetName(i),()=>{
            ck.queue.unshift({kind:'Harbor · choose a commodity',p:i,other:p,r},
              {...order,remaining:order.remaining.filter(j=>j!==i)});
          });
          add('Done',()=>{});break;
        case 'Harbor · choose a commodity':
          for(const r of GOODS) if(own[r]) add(r,()=>{moveCard(own,theirs,r);moveCard(theirs,own,order.r);});
          break;
        case 'Espionage · take a progress card':
          for(const c of new Set(other.dev)) add(c,()=>pl.dev.push(other.dev.splice(other.dev.indexOf(c),1)[0]));
          add('Pass',()=>{});break;
        case 'Relocate your knight':
          for(const x of reachable(s,p,v)) add('Relocate',()=>{U[x]=unit;},x);
          break;
        case 'Treason · remove a knight':
          for(const x of army(s,p)) add('Remove knight',()=>{
            ck.queue.push({kind:'Treason · place a replacement',p:q,unit:U[x]}); delete U[x];
          },x);
          break;
        case 'Treason · place a replacement':
          for(let rank=1;rank<=unit.rank;rank++) if(stock(s,p,rank)) for(const x of emptySites(s,p))
            add('Place rank '+rank,()=>{U[x]={owner:p,rank,active:unit.active,activated:s.turnNo};},x);
          add('Pass',()=>{});break;
        case 'Invention · swap with another number':
          H.forEach((h,i)=>{if(i!==order.h && swappable(h)) add('Swap numbers',()=>{
            [H[order.h].num,h.num]=[h.num,H[order.h].num];
          },i,'h');}); break;
        case 'Smithing · second promotion':
          for(const x of army(s,p)) if(canPromote(x)) add('Promote',()=>promote(x),x);
          add('Done',()=>{});break;
      }
      return choices;
    }
    if(s.phase!=='main'||s.current!==p||s.pending||s.trade) return [];
    const ownCities=cities(s,p);
    function wall(free) {
      if(walls(s,p)>=3 || (!free && own.brick<2)) return;
      for(const v of ownCities) if(!s.buildings[v].wall) add('Build wall',()=>{
        if(!free) pay(s,p,{brick:2});s.buildings[v].wall=true;
      },v,'v',free?'Free':'+2 safe cards · 2 brick');
    }
    function improve(crane) {
      if(!ownCities.length) return;
      for(const k of fields) {
        const {n,r,old,vacant,gain,blocked}=nextLevel(s,p,k),cost=R.cost(n,crane);
        if(blocked || own[r]<cost) continue;
        const from=old!=null?s.buildings[old].owner:null;
        const detail=(cost?cost+' '+r:'Free')+(!gain?'':vacant.length>1?' · then pick a city for the metropolis':' · metropolis goes on your only free city');
        for(const v of gain?vacant:[null]) {
          add(k+' · level '+n,()=>{
            pay(s,p,{[r]:cost});pl.levels[k]=n;
            if(gain) placeMetro(s,p,k,v,old,from,vacant.length);
          },v,'v',detail);
          if(gain) Object.assign(choices.at(-1),{metro:k,prompt:'Pick a city for your '+k+' metropolis',...(from!=null&&{from})});
        }
      }
    }
    if(s.rolled) {
      group='Cities';wall(false);improve(false);
      group='Knights';
      if(stock(s,p,1)&&hasRes(own,recruitCost)) for(const v of emptySites(s,p))
        add('Recruit',()=>{pay(s,p,recruitCost);U[v]={owner:p,rank:1,active:false};},v,'v','1 sheep + 1 ore');
      for(const v of army(s,p)) {
        const u=U[v];
        if(!u.active && own.wheat) add('Activate',()=>{pay(s,p,{wheat:1});actv(u);},v,'v','1 wheat');
        if(canPromote(v)&&hasRes(own,recruitCost)) add('Promote',()=>{pay(s,p,recruitCost);promote(v);},v,'v','1 sheep + 1 ore');
        if(!u.active || u.activated===s.turnNo) continue;
        if(ck.raids && V[v].hexes.includes(s.robber)) add('Chase bandit',()=>{
          u.active=false;s.pending={type:'robber',...(s.sea&&{only:'bandit'})};
        },v);
        if(ck.raids && s.sea && V[v].hexes.includes(s.sea.pirate)) add('Chase pirate',()=>{
          u.active=false;s.pending={type:'robber',only:'pirate'};
        },v);
        for(const x of reachable(s,p,v,u.rank)) {
          const destination=U[x]?'Displace':'Move';
          add(destination,()=>{
            if(U[x]) displace(s,x);
            delete U[v];u.active=false;U[x]=u;
          },[v,x],'v','Choose knight, then destination');
        }
      }
    }
    group='Progress';
    for(const name of new Set(pl.dev)) {
      card=name;
      if((name==='Alchemy')===s.rolled) continue;
      switch(name) {
        case 'Alchemy':
          for(let red=1;red<=6;red++) for(let white=1;white<=6;white++)
            add('Red '+red+' · White '+white,()=>roll(s,[white,red]),null,'v','Roll '+(red+white));
          break;
        case 'Crane': improve(true);break;
        case 'Engineering': wall(true);break;
        case 'Invention':
          H.forEach((h,i)=>{if(swappable(h)) add('Pick first number',()=>ck.queue.push({kind:'Invention · swap with another number',h:i,p}),i,'h');});
          break;
        case 'Irrigation': case 'Mining': {
          const r=name==='Mining'?'ore':'wheat';
          const n=Math.min(s.bank[r],2*H.filter(h=>h.res===r&&h.verts.some(v=>s.buildings[v]?.owner===p)).length);
          if(n) add('Collect '+n+' '+r,()=>moveCard(s.bank,own,r,n));
          break;
        }
        case 'Medicine':
          if(own.wheat && own.ore>=2) for(const v of legalCities(s,p)) if(pl.pieces.city || s.buildings[v].fallen)
            add('Upgrade settlement',()=>{
              pay(s,p,{wheat:1,ore:2});
              if(!s.buildings[v].fallen){pl.pieces.city--;pl.pieces.settlement++;}
              s.buildings[v]={type:'city',owner:p};
            },v,'v','1 wheat + 2 ore');
          break;
        case 'Road Building':
          if(canRoute(s,p)) add('Place free roads',()=>{s.pending={type:'roadBuilding',left:2};});
          break;
        case 'Smithing':
          for(const v of army(s,p)) if(canPromote(v)) add('Promote free',()=>{
            promote(v);ck.queue.push({kind:'Smithing · second promotion',p});
          },v);
          break;
        case 'Merchant':
          H.forEach((h,i)=>{if(RES.includes(h.res) && h.verts.some(v=>s.buildings[v]?.owner===p))
            add('Place trader',()=>{ck.merchant={p,h:i};},i,'h');});break;
        case 'Merchant Fleet':
          for(const r of ALL) add(r+' at 2:1',()=>ck.fleet.push(r));break;
        case 'Trade Monopoly':case 'Resource Monopoly':
          for(const r of name==='Trade Monopoly'?GOODS:RES) add(r,()=>{
            for(const i of rivals){
              const hand=s.players[i].res;
              moveCard(hand,own,r,Math.min(hand[r],GOODS.includes(r)?1:2));
            }
          });break;
        case 'Commercial Harbor':
          for(const i of rivals)for(const r of RES)if(own[r])add('Offer '+r+targetName(i),()=>{
            ck.queue.push({kind:'Harbor · choose a commodity',p:i,other:p,r});
            if(rivals.length>1)ck.queue.push({kind:'Harbor · next player',p,remaining:rivals.filter(j=>j!==i)});
          });break;
        case 'Guild Dues':case 'Wedding':
          for(const i of rivals.filter(i=>publicVP(s,i)>publicVP(s,p))){
            if(name==='Wedding'){
              add('Claim two cards',()=>rivals.filter(j=>publicVP(s,j)>publicVP(s,p)).forEach(j=>
                ck.queue.push({kind:'Wedding · give a card',p:j,other:p,count:2})));
              break;
            }
            add('Claim two cards'+targetName(i),()=>ck.queue.push({kind:'Guild Dues · take a card',p,other:i,count:2}));
          }break;
        case 'Diplomacy':
          for(const e of keys(s.roads)) {
            const owner=s.roads[e];
            const ship=s.sea?.ships[e]!=null;
            if(s.sea && strandsKnight(s,owner,e)) continue;
            if(s.board.edges[e].v.some(v=>at(s,v)?.owner!==owner && !V[v].edges.some(t=>t!==e&&s.roads[t]===owner)))
              add(ship?'Remove open ship':'Remove open road',()=>{
                const piece=ship?'ship':'road';
                delete s.roads[e];
                if(ship) delete s.sea.ships[e];
                s.players[owner].pieces[piece]++;
                if(owner===p && (ship?legalShips:legalRoads)(s,p).length)
                  s.pending={type:'roadBuilding',left:1,...(s.sea&&{piece})};
              },e,'e');
          }break;
        case 'Encouragement':
          if(army(s,p).some(v=>!U[v].active)) add('Activate all',()=>army(s,p).forEach(v=>{if(!U[v].active) actv(U[v]);}));break;
        case 'Espionage':
          for(const i of rivals)if(s.players[i].dev.length)add('Inspect progress cards'+targetName(i),()=>ck.queue.push({kind:'Espionage · take a progress card',p,other:i}));break;
        case 'Intrigue':
          for(const i of rivals)for(const v of army(s,i)) if(hasRoad(s,p,v)) add('Displace knight',()=>displace(s,v),v);break;
        case 'Sabotage':
          {
            const affected=rivals.filter(i=>publicVP(s,i)>=publicVP(s,p)&&sumRes(s.players[i].res)>1);
            if(affected.length)add('Force discards',()=>{
              const need=Object.fromEntries(affected.map(i=>[i,Math.floor(sumRes(s.players[i].res)/2)]));
              s.pending={type:'discard',need};
            });
          }break;
        case 'Treason':
          for(const i of rivals)if(army(s,i).length)add('Demand a knight'+targetName(i),()=>ck.queue.push({kind:'Treason · remove a knight',p:i,other:p}));break;
        case 'Taxation':
          if(ck.raids) add('Move bandit',()=>{s.pending={type:'robber',...(s.sea&&{only:'bandit'})};});break;
      }
    }
    card=null;
    if(pl.dev.length>4) for(const name of new Set(pl.dev)) add('Return '+name,()=>discard(name));
    return choices;
  }
  function swappable(h) {return [3,4,5,9,10,11].includes(h.num);}
  // Continuations carry only the public card identity. Secret choices are
  // written to separate, seat-filtered log entries just like ordinary steals.
  function announce(s,play,result,data={},only) {
    const {p,name,follow}=play;
    log(s,s.players[p].name+(follow?' · ':' played ')+createCities.cardName(name)+' · '+result+'.',only);
    tag(s,{play:{...play,result,...data}});
  }
  function exchange(s,play,from,to,item,back) {
    const involved=[from,to].filter(i=>i!=null);
    const others=seats(s).filter(i=>!involved.includes(i));
    const who=i=>s.players[i].name;
    const line=(a,b)=>['Espionage','Guild Dues'].includes(play.name)
      ?who(to)+' took '+a+' from '+who(from)
      :who(from)+(to==null?' discarded '+a:
      b?' exchanged '+a+' for '+b+' with '+who(to):' gave '+a+' to '+who(to));
    const data={from,to,swap:!!back};
    if(others.length) announce(s,play,line(back?'a commodity':'one card',back&&'a resource'),data,others);
    announce(s,play,line(item,back),{...data,item,back},involved);
  }
  function reportPlay(s,play,choice,order,p,before) {
    const {target:t,kind,label}=choice, {name,follow}=play;
    const who=i=>s.players[i].name;
    const say=(line,data)=>announce(s,play,line,data);
    const site={target:t,kind};
    const unit=s.ck.units[t];
    const next=s.ck.queue[0];
    const tile=h=>s.board.hexes[h].res;
    if(follow) {
      switch(name) {
        case 'Guild Dues': return exchange(s,play,order.other,p,label);
        case 'Wedding': return exchange(s,play,p,order.other,label);
        case 'Sabotage': return exchange(s,play,p,null,label);
        case 'Espionage': return label==='Pass'?say('Took no card'):exchange(s,play,order.other,p,label);
        case 'Commercial Harbor':
          if(order.r) return exchange(s,play,p,order.other,label,order.r);
          return label==='Done'?say('Finished trading'):say('Offered a trade to '+who(next.p),{peer:next.p});
        case 'Treason':
          if(label==='Pass') return say('Declined a replacement');
          return say(who(p)+(unit?' placed':' removed')+' a rank '+(unit||before.knight).rank+' knight',
            {...site,removed:!unit,peer:p});
        case 'Intrigue': return say(who(p)+' relocated a knight',{...site,start:order.v,peer:p});
        case 'Smithing': return label==='Done'?say('Finished smithing'):say('Promoted another knight to rank '+unit.rank,site);
        case 'Invention': {
          // Self-explaining, and tokenSwap lets every table animate the two tokens trading places.
          const A=s.board.hexes[order.h],B=s.board.hexes[t],nums=[B.num,A.num];
          const res=x=>x.res[0].toUpperCase()+x.res.slice(1);
          return say(`Swapped ${nums[0]} (${res(A)}) and ${nums[1]} (${res(B)}) · `+(A.res===B.res?
            `the two ${res(A)} tiles now produce on ${A.num} and ${B.num}`:`${res(A)} now produces on ${A.num}, ${res(B)} on ${B.num}`),
            {...site,tokenSwap:{p,hexes:[order.h,t],nums}});
        }
      }
      return;
    }
    switch(name) {
      case 'Alchemy': return say(label+' = '+(s.dice[0]+s.dice[1]),{dice:s.dice});
      case 'Crane': return say(label+' for one commodity less'+(t!=null?' · metropolis claimed':''),site);
      case 'Engineering': return say('Built a free wall (+2 safe cards)',site);
      case 'Invention': return say('Choosing a number to swap with '+s.board.hexes[t].num,{number:s.board.hexes[t].num});
      case 'Irrigation': case 'Mining': {
        const item=name==='Mining'?'ore':'wheat';
        const sources=s.board.hexes.flatMap((h,i)=>h.res===item&&h.verts.some(v=>s.buildings[v]?.owner===p)?[i]:[]);
        const count=before.stock-s.bank[item];
        return say('Collected '+count+' '+item,{item,sources,count});
      }
      case 'Medicine': return say('Upgraded to a city for 2 ore and 1 wheat',site);
      case 'Road Building': return say(s.sea?'May build two free roads or ships':'May build two free roads');
      case 'Smithing': return say('Promoted a knight to rank '+unit.rank,site);
      case 'Merchant': return say('Controls the trader on '+tile(t)+' (+1 VP and 2:1)',{...site,item:tile(t),start:before.merchant?.h});
      case 'Merchant Fleet': return say(label+' this turn',{item:label.split(' ')[0]});
      case 'Trade Monopoly': case 'Resource Monopoly': {
        const gifts=seats(s).map(i=>({from:i,count:before.amounts[i]-s.players[i].res[label]})).filter(g=>g.count>0);
        return say(gifts.length?'Collected '+gifts.map(g=>g.count+' '+label+' from '+who(g.from)).join(', '):'No rival had '+label,{item:label,gifts});
      }
      case 'Commercial Harbor': return say('Offered a resource for a commodity from '+who(next.p),{peer:next.p});
      case 'Guild Dues': return say('May take two cards from '+who(next.other),{peer:next.other});
      case 'Diplomacy': return say('Removed an open '+(label.endsWith('ship')?'ship':'road')+' belonging to '+who(before.owner),{...site,peer:before.owner});
      case 'Encouragement': return say('Activated '+before.idle.length+' idle knight'+(before.idle.length===1?'':'s'),{sites:before.idle});
      case 'Espionage': return say('May inspect and take a progress card from '+who(next.other),{peer:next.other});
      case 'Intrigue': return say('Displaced a knight belonging to '+who(before.knight.owner),{...site,peer:before.knight.owner});
      case 'Sabotage': case 'Wedding': {
        const peers=name==='Sabotage'?keys(s.pending.need).map(Number):s.ck.queue.map(o=>o.p);
        return say(peers.map(who).join(', ')+(name==='Wedding'?' owe up to two cards each':' must discard half their hand'),{peers});
      }
      case 'Treason': return say(who(next.p)+' must remove a knight for possible replacement',{peer:next.p});
      case 'Taxation': return say('May move the bandit and steal a card');
    }
  }
  function choose(s,p,a) {
    const choice=Number.isInteger(a.id)&&options(s,p)[a.id];
    need(choice,'Unavailable action');
    const order=s.pending?.task;
    if(s.pending?.type==='choice') s.pending=null;
    const {card,label,group}=choice;
    if(card) {
      s.players[p].dev.splice(s.players[p].dev.indexOf(card),1);
      s.ck.decks[fieldOf(card)].unshift(card);
    }
    const play=card?{p,name:card,track:fieldOf(card)}:order?.play;
    const before=play&&{
      stock:s.bank[card==='Mining'?'ore':'wheat'],amounts:s.players.map(pl=>pl.res[label]),
      knight:s.ck.units[choice.target],owner:s.roads[choice.target],merchant:s.ck.merchant,
      idle:army(s,p).filter(v=>!s.ck.units[v].active)
    };
    if(!card&&group!=='Event') log(s,s.players[p].name+' · '+(label.startsWith('Return ')?'Returned a progress card':label));
    choice.run();
    if(play) {
      reportPlay(s,play,choice,order,p,before);
      if(play.name!=='Alchemy') {
        const follow={...play,follow:true};
        for(const task of s.ck.queue) task.play=follow;
        if(s.pending) s.pending.play=follow;
      }
    }
    advance(s);
  }
  function decorate(s,v,p) {
    delete v.ck.decks; delete v.ck.queue;
    if(v.pending?.task) delete v.pending.task;
    v.ck.choices=options(s,p).map(({run,...item},id)=>({...item,id}));
    v.ck.attack=cities(s).length;
    v.ck.sizes=fields.map(k=>s.ck.decks[k].length);
    v.ck.status=status(s,p);
    v.players.forEach((pl,i)=>Object.assign(pl,publicPlayer(s,i)));
  }
  function publicPlayer(s,i) {
    const pl={defender:s.players[i].defender};
    pl.knights=power(s,i);pl.safe=handLimit(s,i);
    // Every knight on the board, strongest and ready first, so cards can show which ones are idle.
    pl.army=army(s,i).map(v=>({v,rank:s.ck.units[v].rank,active:!!s.ck.units[v].active}))
      .sort((a,b)=>b.active-a.active||b.rank-a.rank);
    pl.idle=pl.army.filter(k=>!k.active).length;
    pl.cities=cities(s,i).length;
    pl.metro=cities(s,i).map(x=>s.buildings[x].metro).filter(Boolean);
    // Progress cards held per track: public like the coloured card backs, never the card names.
    pl.progress=Object.fromEntries(fields.map(k=>[k,0]));
    for(const c of [...s.players[i].dev,...(s.players[i].newDev||[])]) if(fieldOf(c)) pl.progress[fieldOf(c)]++;
    return pl;
  }
  return {advance,announce,init,product,discount,bonus,choose,decorate,publicPlayer,roll,options,handLimit,status,power,rules:R};
}
// City improvement rules. The engine reads its numbers from here, and the rulebook panel shows the same data.
createCities.rules=(()=>{
  const tracks={Science:'paper',Trade:'cloth',Politics:'coin'};
  const MAX=5, PERK=3, METRO=4, METRO_VP=2;
  const progressLimit=4;      // Progress cards a player may keep; extras go back at once (checked by tests).
  // Bank rates for paper, cloth and coin as tradeRatio and discount apply them (checked by tests).
  const commodityRates={bank:4,harbor:3,trade:2};
  const cost=(n,crane=false)=>Math.max(0,n-(crane?1:0));
  const drawUpTo=n=>n?n+1:0;  // On a matching event gate, a red die at or below this draws a progress card.
  const perks={
    Science:{name:'Aqueduct',text:'When a production roll other than 7 gives you nothing, take 1 basic resource of your choice from the bank.'},
    Trade:{name:'Commodities 2:1',text:'Trade paper, cloth and coin with the bank at 2:1.'},
    Politics:{name:'Fortress',text:'Promote strong knights to mighty knights (rank 3).'}
  };
  const unlocks=(k,n)=>n===PERK?[perks[k].name+': '+perks[k].text]:
    n===METRO?['Metropolis (+'+METRO_VP+' VP) on one of your cities if no rival is at level '+METRO+' or higher. Raids cannot downgrade it.']:
    n===MAX?['Take the metropolis from a rival at level '+METRO+'. Nobody can pass you, so you keep it.']:[];
  const book=Object.keys(tracks).map(track=>({track,good:tracks[track],perk:perks[track],
    levels:Array.from({length:MAX},(_,i)=>({level:i+1,cost:cost(i+1),drawUpTo:drawUpTo(i+1),unlocks:unlocks(track,i+1),
      tag:i+1===PERK?perks[track].name:i+1===METRO?'Metropolis':i+1===MAX?'Top level':'Red 1–'+drawUpTo(i+1)}))}));
  return {tracks,MAX,PERK,METRO,METRO_VP,progressLimit,cost,drawUpTo,perks,book,commodityRates};
})();
// Player-facing progress card names. Engine keys (hands, decks, saved rooms, queue kinds) keep
// the original internal names; everything a player reads goes through cardName or titleOf.
createCities.names={
  Alchemy:'Loaded Dice',Crane:'Hoist',Engineering:'Masonry',Invention:'Tinkering',Irrigation:'Canals',
  Medicine:'Remedy',Mining:'Deep Veins','Road Building':'Road Crew',Smithing:'Armory',Printing:'Almanac',
  'Commercial Harbor':'Dockside Deal','Guild Dues':'Debt Collector',Merchant:'Trader','Merchant Fleet':'Trade Winds',
  'Trade Monopoly':'Tribute','Resource Monopoly':'Market Squeeze',
  Diplomacy:'Border Dispute',Encouragement:'Rally',Espionage:'Informant',Intrigue:'Scheme',Sabotage:'Unrest',
  Treason:'Turncoat',Taxation:'Bounty',Constitution:'Charter',Wedding:'Banquet'
};
createCities.cardName=n=>createCities.names[n]||n;
// A pending choice title such as 'Treason · remove a knight', shown with the card's display name.
createCities.titleOf=kind=>{
  const [head,...rest]=String(kind).split(' · ');
  const key=head==='Harbor'?'Commercial Harbor':head;
  return createCities.names[key]&&rest.length?[createCities.names[key],...rest].join(' · '):String(kind);
};
if(typeof module==='object' && module.exports) module.exports=createCities;
