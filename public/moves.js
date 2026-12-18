// One legal-move model for every renderer: the 2D SVG, each 3D tier (which
// projects the same SVG targets), the phone controller and the keyboard and
// screen-reader paths. It reads only the seat's own view, so private hands of
// other players never reach a label.
(function(root){
  const NAMES={wood:'Wood',brick:'Brick',sheep:'Sheep',wheat:'Wheat',ore:'Ore',desert:'Desert',sea:'Sea',gold:'Gold',
    paper:'Paper',cloth:'Cloth',coin:'Coin'};
  const TERRAIN={wood:'forest',brick:'hills',sheep:'pasture',wheat:'fields',ore:'mountains',desert:'desert',sea:'sea',gold:'gold field'};
  const PIPS={2:1,3:2,4:3,5:4,6:5,8:5,9:4,10:3,11:2,12:1};
  const COST={road:{wood:1,brick:1},ship:{wood:1,sheep:1},settlement:{wood:1,brick:1,sheep:1,wheat:1},city:{wheat:2,ore:3}};
  const name=r=>NAMES[r]||String(r||'').replace(/^./,c=>c.toUpperCase());
  const odds=n=>PIPS[n]?Math.round(PIPS[n]/36*100):0;
  const list=items=>items.length<2?items.join(''):items.slice(0,-1).join(', ')+' and '+items.at(-1);
  const costText=c=>list(Object.entries(c).map(([k,n])=>n+' '+name(k)));

  // The same rules client.js applied inline. ctx carries this seat's local
  // choices (build menu, road or ship toggle, Invention picks).
  function targets(V,me,ctx={},E,RoutePick){
    const t={v:[],e:[],h:[],kind:null};
    const {selection,build,seaShip,origin,robberPick}=ctx;
    if(selection){
      t.kind='cities';
      t[selection.kind]=[...new Set(selection.options.map(o=>[].concat(o.target)[0]))];
      return t;
    }
    if(!V||V.phase==='over'||V.current!==me)return t;
    if(V.phase==='setup'){
      if(V.setup.need==='settlement'){t.v=E.legalSettlements(V,me,true);t.kind='setupSettlement';}
      else if(V.sea&&RoutePick){t.route=RoutePick.options(V,me,E);t.e=t.route.edges;t.kind='setupRoad';}
      else{t.e=seaShip?E.legalShips(V,me):E.legalRoads(V,me);t.kind='setupRoad';}
      return t;
    }
    const pd=V.pending;
    if(pd&&pd.type==='robber'){
      const pick=pd.only||robberPick;
      t.h=E.robberHexes(V).filter(i=>!pick||(V.board.hexes[i].res==='sea')===(pick==='pirate'));
      t.kind='moveRobber';return t;
    }
    if(pd&&pd.type==='roadBuilding'&&V.sea&&RoutePick&&!pd.piece){t.route=RoutePick.options(V,me,E);t.e=t.route.edges;t.kind='buildRoad';return t;}
    if(pd&&pd.type==='roadBuilding'){t.e=seaShip?E.legalShips(V,me):E.legalRoads(V,me);t.kind='buildRoad';return t;}
    if(pd||V.trade||!V.rolled)return t;
    const pl=V.players[me];
    if(build==='ship'){t.e=E.legalShips(V,me);t.kind='buildRoad';}
    if(build==='move'){t.e=origin==null?E.movable(V,me):E.legalShips(V,me,origin);t.kind='moveShip';}
    if(build==='road'&&pl.pieces.road>0){t.e=E.legalRoads(V,me);t.kind='buildRoad';}
    if(build==='settlement'&&pl.pieces.settlement>0){t.v=E.legalSettlements(V,me,false);t.kind='buildSettlement';}
    if(build==='city'){t.v=E.legalCities(V,me);t.kind='buildCity';}
    return t;
  }

  function tile(V,h,detail){
    const hx=V.board.hexes[h];
    if(!hx)return '';
    let text=name(hx.res)+(hx.num?' '+hx.num:'');
    if(detail&&hx.num)text+=' ('+PIPS[hx.num]+' pip'+(PIPS[hx.num]>1?'s':'')+', '+odds(hx.num)+'%)';
    if(h===V.robber)text+=' with the bandit';
    if(V.sea&&h===V.sea.pirate)text+=' with the pirate';
    return text;
  }
  function harbour(V,v){
    const p=V.board.vertices[v]?.port;
    if(!p)return '';
    const type=typeof p==='object'?p.type:p, ratio=typeof p==='object'?p.ratio:null;
    return type&&type!=='any'&&type!=='3:1'?'harbour '+name(type)+' '+(ratio||2)+':1':'harbour '+(ratio||3)+':1';
  }
  const symbol=(V,i)=>root.SeatSymbols?.label(V.players,i)||'';
  function owner(V,seat,me){
    if(seat==null)return '';
    return seat===me?'yours'+symbol(V,seat):(V.players[seat]?.name||'player '+(seat+1))+symbol(V,seat)+'’s';
  }
  // A corner: neighbouring land tiles first, then a harbour, then what stands there.
  function vertexLabel(V,v,opts={}){
    const vx=V.board.vertices[v];
    if(!vx)return '';
    const tiles=(vx.hexes||[]).filter(h=>V.board.hexes[h]?.res!=='sea').map(h=>tile(V,h,opts.detail));
    const port=harbour(V,v);
    if(port)tiles.push(port);
    const land=(vx.hexes||[]).filter(h=>V.board.hexes[h]?.res!=='sea').length;
    if(!tiles.length)tiles.push('open sea');
    const coast=land>0&&land<3&&!port?' on the coast':'';
    const b=V.buildings[v];
    const unit=V.ck?.units?.[v];
    let state=b?owner(V,b.owner,opts.me)+' '+(b.metro?'metropolis':b.type)+(b.wall?' with wall':''):'free';
    if(unit)state+=', '+owner(V,unit.owner,opts.me)+' '+(unit.active?'active':'inactive')+' knight rank '+(unit.rank||1);
    return 'Corner C'+(+v+1)+' — '+(tiles.length>1?'between ':'by ')+list(tiles)+coast+', '+state;
  }
  function edgeLabel(V,e,opts={}){
    const ed=V.board.edges[e];
    if(!ed)return '';
    const sides=(ed.hexes||[]).map(h=>tile(V,h,opts.detail));
    const port=V.board.ports.find(p=>p.edge===e);
    const seat=V.roads[e];
    const piece=seat==null?'free':owner(V,seat,opts.me)+' '+(V.sea?.ships?.[e]!=null?'ship':'road');
    return 'Edge E'+(+e+1)+' — '+(sides.length?(sides.length>1?'between ':'beside ')+list(sides):'')+
      (port?', harbour '+(port.type&&port.type!=='any'?name(port.type)+' ':'')+port.ratio+':1':'')+', '+piece;
  }
  // Public piece counts only: who could lose a card, never what they hold.
  function victims(V,h,me){
    const hx=V.board.hexes[h];
    const owners=hx.res==='sea'?hx.edges.filter(e=>V.sea?.ships?.[e]!=null).map(e=>V.roads[e]):
      hx.verts.map(v=>V.buildings[v]?.owner);
    return [...new Set(owners)].filter(p=>p!=null&&p!==me&&V.players[p]?.resCount);
  }
  function hexLabel(V,h,opts={}){
    const hx=V.board.hexes[h];
    if(!hx)return '';
    let text='Tile T'+(+h+1)+' — '+tile(V,h,opts.detail);
    if(opts.detail){
      if(TERRAIN[hx.res])text+=', '+TERRAIN[hx.res];
      const near=new Set();
      for(const v of hx.verts||[]){const b=V.buildings[v];if(b)near.add(owner(V,b.owner,opts.me)+' '+b.type);}
      text+=near.size?', next to '+list([...near]):', no buildings';
    }
    return text;
  }
  // What the move gives: cost, points and the production it touches.
  function gain(V,id,kind,me,ship){
    const type=id[0],i=+id.slice(1);
    if(type==='v'){
      const tiles=(V.board.vertices[i].hexes||[]).map(h=>V.board.hexes[h]).filter(hx=>hx&&hx.num&&hx.res!=='sea');
      const pips=tiles.reduce((s,hx)=>s+PIPS[hx.num],0);
      const prod=tiles.map(hx=>name(hx.res)+' on '+hx.num).join(', ');
      if(kind==='setupSettlement')return 'Free. Worth 1 point'+(prod?'. Produces '+prod+', '+pips+' pips in total':'');
      if(kind==='buildSettlement')return 'Costs '+costText(COST.settlement)+'. Worth 1 point'+(prod?'. Produces '+prod:'');
      if(kind==='buildCity')return 'Costs '+costText(COST.city)+'. Adds 1 point and doubles '+(prod||'production');
      return '';
    }
    if(type==='e'){
      if(kind==='setupRoad'||V.pending?.type==='roadBuilding')return 'Free';
      if(kind==='moveShip')return 'Free move';
      if(kind==='buildRoad')return 'Costs '+costText(ship?COST.ship:COST.road);
      return '';
    }
    if(type==='h'){
      const names=victims(V,i,me).map(p=>V.players[p].name+symbol(V,p)+' ('+V.players[p].resCount+' cards)');
      const hx=V.board.hexes[i];
      return (hx.num?'Blocks '+name(hx.res)+' '+hx.num+'. ':'')+(names.length?'Steal from '+list(names):'No one to rob');
    }
    return '';
  }
  const verbs={setupSettlement:'Place settlement',setupRoad:'Place road',buildSettlement:'Build settlement',
    buildCity:'Upgrade to city',buildRoad:'Build road',moveShip:'Move ship',moveRobber:'Move here',cities:'Choose'};
  // Every legal target with a stable id and a text label for the current action.
  function options(V,me,T,opts={}){
    const out=[];
    const ship=e=>T.route?T.route.isShip(e,opts.seaShip):(opts.ships||[]).includes(e)||opts.seaShip;
    const push=(id,label,extra)=>{
      const action=verbs[T.kind]||'Choose';
      const verb=extra?.ship?action.replace('road','ship'):action;
      const more=opts.detail?gain(V,id,T.kind,me,extra?.ship):'';
      out.push({id,type:id[0],index:+id.slice(1),kind:T.kind,verb,label,detail:more,
        text:verb+': '+label+(more?'. '+more:''),...extra});
    };
    for(const v of T.v||[])push('v'+v,vertexLabel(V,v,{...opts,me}));
    for(const e of T.e||[]){
      const s=ship(e);
      push('e'+e,edgeLabel(V,e,{...opts,me}).replace(/^Edge/,s?'Ship route':'Edge'),{ship:!!s});
    }
    for(const h of T.h||[])push('h'+h,hexLabel(V,h,{...opts,me}));
    if(V&&V.pending?.type==='steal'&&V.current===me)
      for(const p of V.pending.cands)out.push({id:'p'+p,type:'p',index:p,kind:'steal',verb:'Steal',
        label:V.players[p].name+symbol(V,p)+', '+V.players[p].resCount+' cards',text:'Steal from '+V.players[p].name+symbol(V,p)+', '+V.players[p].resCount+' cards'});
    return out;
  }
  // A structured text board: summary lines plus tiles grouped by terrain.
  function describe(V,me,opts={}){
    const lines=[];
    const pl=V.players;
    if(V.phase==='over')lines.push(pl[V.winner].name+' won.');
    else lines.push((V.current===me?'Your turn':pl[V.current].name+'’s turn')+', '+(V.phase==='setup'?'setup round':'turn '+V.turnNo)+
      (V.dice&&V.phase!=='setup'?', last roll '+(V.dice[0]+V.dice[1]):'')+'.');
    for(const [i,p] of pl.entries()){
      const pieces=[];
      const count=t=>Object.values(V.buildings).filter(b=>b.owner===i&&b.type===t).length;
      const n=(k,one,many)=>k+' '+(k===1?one:many);
      if(count('settlement'))pieces.push(n(count('settlement'),'settlement','settlements'));
      if(count('city'))pieces.push(n(count('city'),'city','cities'));
      const roads=Object.values(V.roads).filter(o=>o===i).length;
      if(roads)pieces.push(n(roads,'route','routes'));
      const vp=i===me?(p.totalVP??p.vp):p.vp;
      lines.push((i===me?'You':p.name)+symbol(V,i)+': '+vp+' of '+V.vpTarget+' points, '+n(p.resCount??0,'card','cards')+
        (pieces.length?', '+pieces.join(', '):'')+'.');
    }
    const groups=new Map();
    V.board.hexes.forEach((hx,h)=>{
      if(hx.res==='sea'&&!(V.sea&&h===V.sea.pirate))return;
      const key=hx.res;
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push({h,text:hexLabel(V,h,{detail:true,me}),spots:[]});
    });
    // Each legal spot is listed once, under its best-producing tile.
    for(const o of opts.options||[]){
      let h=null;
      if(o.type==='h')h=o.index;
      else if(o.type==='v'){
        const hs=(V.board.vertices[o.index].hexes||[]).filter(x=>V.board.hexes[x].res!=='sea');
        h=hs.sort((a,b)=>(PIPS[V.board.hexes[b].num]||0)-(PIPS[V.board.hexes[a].num]||0))[0]??null;
      }else if(o.type==='e')h=(V.board.edges[o.index].hexes||[]).find(x=>V.board.hexes[x].res!=='sea')??V.board.edges[o.index].hexes?.[0]??null;
      const g=h==null?null:groups.get(V.board.hexes[h].res)?.find(t=>t.h===h);
      (g?g.spots:(groups.get('other')||groups.set('other',[{h:null,text:'Other spots',spots:[]}]).get('other'))[0].spots).push(o);
    }
    const ports=V.board.ports.map(p=>(p.type&&p.type!=='any'?name(p.type)+' 2:1':p.ratio+':1')+' harbour');
    return {lines,ports,groups:[...groups].map(([res,tiles])=>({res,name:res==='other'?'Other':name(res),tiles}))};
  }
  const api={targets,options,describe,vertexLabel,edgeLabel,hexLabel,gain,victims,name,odds,PIPS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.LegalMoves=api;
})(typeof window!=='undefined'?window:this);
