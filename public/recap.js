// A replay of public board changes. Never replay actions against a live game.
window.MatchRecap=(()=>{
  const symbols=window.SeatSymbols;
  const dialog=document.createElement('dialog');
  dialog.id='recap';
  dialog.setAttribute('aria-labelledby','recapTitle');
  document.body.append(dialog);
  let timer;
  const caravan=new Image();
  caravan.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(window.CardFace.bandit);
  dialog.onclose=()=>clearInterval(timer);
  const terrain={wheat:'#eac269',sheep:'#a8c86c',wood:'#408266',brick:'#d4835a',ore:'#8293a3',gold:'#ffb83b',desert:'#ddc593'};
  function draw(canvas,v,frame,highlight){
    const c=canvas.getContext('2d'),{hexes,edges,vertices}=v.board;
    const xs=vertices.map(t=>t.x),ys=vertices.map(t=>t.y);
    const scale=Math.min(canvas.width/(Math.max(...xs)-Math.min(...xs)+.7),canvas.height/(Math.max(...ys)-Math.min(...ys)+.7));
    const color=i=>v.players[i].color;
    c.save();c.fillStyle='#0b4656';c.fillRect(0,0,canvas.width,canvas.height);
    c.translate(canvas.width/2,canvas.height/2);c.scale(scale,scale);
    c.translate(-(Math.max(...xs)+Math.min(...xs))/2,-(Math.max(...ys)+Math.min(...ys))/2);
    function disc(x,y,r,fill){
      c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
    }
    c.textAlign='center';c.textBaseline='middle';c.font='bold .29px system-ui';
    hexes.forEach(({res,x,y,verts},i)=>{
      if(res==='sea')return;
      c.beginPath();
      for(const id of verts)c.lineTo(vertices[id].x,vertices[id].y);
      c.closePath();c.fillStyle=terrain[res]||'#cca';c.fill();
      c.lineWidth=.035;c.strokeStyle='#0b4656';c.stroke();
      if(frame.numbers[i]){
        disc(x,y,.24,'#fff6db');c.fillStyle='#173d45';c.fillText(frame.numbers[i],x,y);
      }
    });
    const robber=hexes[frame.robber],pirate=hexes[frame.pirate];
    if(robber && caravan.naturalWidth){
      const y=robber.y+(frame.numbers[frame.robber] ? .43 : 0);
      c.drawImage(caravan,robber.x-.52,y-.29,1.04,.58);
    }
    if(pirate)disc(pirate.x+.35,pirate.y+.18,.14,'#231e30');
    c.lineCap='round';
    for(const [id,p,ship] of frame.routes){
      const [a,b]=edges[id].v.map(i=>vertices[i]);
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
      c.strokeStyle='#152531';c.lineWidth=.2;c.stroke();
      c.strokeStyle=color(p);c.lineWidth=.13;c.stroke();
      if(ship)disc((a.x+b.x)/2,(a.y+b.y)/2,.105,'#fff');
      symbols.paint(c,p,(a.x+b.x)/2,(a.y+b.y)/2,.114);
    }
    for(const [id,p,rank] of frame.units){
      const {x,y}=vertices[id];disc(x,y,.15,color(p));disc(x,y,.023*rank,'#112934');symbols.paint(c,p,x,y,.11);
    }
    for(const [id,p,n] of frame.homes){
      const {x,y}=vertices[id],r=.135+.047*n;
      if(highlight.has(id))disc(x,y,r+.13,'#ffda5b');
      disc(x,y,r+.045,'#132e3b');disc(x,y,r,color(p));if(n>1)disc(x,y,r*.46,n===3?'#ffda5b':'#fff');
      symbols.paint(c,p,x,y,.14);
    }
    c.restore();
  }
  function open(v,esc){
    if(!v.chronicle || v.phase!=='over')return;
    const {frames,stats,partial}=v.chronicle, end=frames.at(-1), players=v.players;
    const turns=Math.max(1,end.turn), ceiling=Math.max(v.vpTarget,...frames.flatMap(f=>f.points));
    const name=i=>symbols.prefix(i)+esc(players[i].name);
    const badge=i=>'<i style="background:'+players[i].color+'"></i>'+name(i);
    const X=t=>24+406*t/turns,Y=n=>129-116*n/ceiling;
    const paths=players.map((pl,i)=>'<path stroke-dasharray="'+(symbols.dash(i).join(' ')||'none')+'" stroke="'+pl.color+'" d="M24 129 '+frames.map(f=>'H'+X(f.turn)+' V'+Y(f.points[i])).join(' ')+' H430"/>').join('');
    const swing=players.map((_,i)=>Math.max(0,...frames.map(f=>Math.max(...f.points)-f.points[i])));
    const recoveries=players.map((_,i)=>{
      let gap=0,recovered=0;
      for(const f of frames){
        const deficit=Math.max(...f.points)-f.points[i];
        if(!deficit)recovered=Math.max(recovered,gap);
        gap=Math.max(gap,deficit);
      }
      return recovered;
    });
    const sites=stats.flatMap((s,i)=>Object.entries(s.sites).map(([id,count])=>({id:+id,count,i})));
    const top=Math.max(0,...sites.map(s=>s.count)), best=sites.filter(s=>s.count===top);
    const highlight=new Set(best.map(s=>s.id));
    function award(title,values,unit){
      const max=Math.max(...values);
      if(max<=0)return '';
      return '<article><small>'+title+'</small><b>'+players.map((_,i)=>values[i]===max?name(i):null).filter(Boolean).join(' &amp; ')+'</b>'+max+' '+unit+'</article>';
    }
    const victory=name(v.winner)+' wins';
    const holder=i=>i==null?'Unclaimed':name(i);
    const history=new Map();
    frames.forEach((f,index)=>{
      if(!history.has(f.turn))history.set(f.turn,{events:[]});
      const row=history.get(f.turn);
      row.index=index;
      row.roll??=f.roll;
      row.events.push(...(f.events||[]));
    });
    const turnsHTML=Array.from(history,([turn,{events,index,roll}])=>{
      const f=frames[index], label=turn?'Turn '+turn:'Setup';
      return `<tr><th scope="row"><button tabindex="-1" data-frame="${index}">${label}</button></th>
        <td>${esc(events.join(' ')||'No events recorded.')}</td>
        <td>${!turn?'All':f.player==null?'Unknown':name(f.player)}</td><td>${roll??'—'}</td>
        ${f.points.map(n=>'<td>'+n+'</td>').join('')}</tr>`;
    }).join('');
    const totals=stats.map((s,i)=>{
      const luck=s.expected?Math.round(100*(s.made/s.expected-1)):null;
      const gain=s.received-s.paid;
      return '<tr><th>'+badge(i)+'</th>'+[end.points[i],s.made,s.expected.toFixed(1),luck==null?'—':(luck>0?'+':'')+luck+'%',s.deals,s.received+' / '+s.paid,(gain>0?'+':'')+gain,s.bank+' / '+s.spent,s.targets,s.stolen,s.blocked].map(n=>'<td>'+n+'</td>').join('')+'</tr>';
    }).join('');
    dialog.innerHTML=`<header><div><small>Match report · ${end.turn} turns</small><h2 id="recapTitle">${victory}</h2></div><button id="exitRecap" aria-label="Close report">✕</button></header>
      <p class="result">Final points · ${players.map((_,i)=>name(i)+' '+end.points[i]).join(' · ')}<br>
      Longest Route · ${holder(v.longestRoad)} &nbsp; Strongest Guard · ${v.ck?'Not in this game':holder(v.largestArmy)}</p>
      ${frames.some(f=>!f.events)?'<p>This older replay may omit turns, players, rolls and events.</p>':''}
      ${partial?'<p>Earlier play was unavailable. Totals and replay start at the first recorded action.</p>':''}
      <div class="reportGrid"><section><canvas width="920" height="580" aria-label="Board replay"></canvas>
      <div class="scrub"><button id="playRecap">Replay</button><input type="range" min="0" max="${frames.length-1}" value="${frames.length-1}" aria-label="Board position"><b id="reportTurn"></b></div></section>
      <section><div class="reportHeading"><h3>Victory points</h3>
      <button id="toggleTurns" aria-expanded="false" aria-controls="turnHistory">Turn by turn</button></div><svg viewBox="0 0 450 153" role="img" aria-label="Public points over time">
      ${[0,Math.floor(ceiling/2),ceiling].map(n=>'<text x="0" y="'+(Y(n)+4)+'">'+n+'</text><path d="M24 '+Y(n)+' H430" stroke="#c3d6cb"/>').join('')}
      <g fill="none" stroke-width="3" stroke-linejoin="round">${paths}</g><path id="reportMarker" stroke="#184453" stroke-dasharray="3 3"/>
      <text x="24" y="149">Start</text><text x="430" y="149" text-anchor="end">Turn ${end.turn}</text></svg><div id="reportScores"></div>
      <p>${swing[v.winner]?name(v.winner)+' overcame a '+swing[v.winner]+' VP deficit.':'The winner never trailed on public points.'}</p></section></div>
      <div id="turnHistory" role="region" aria-labelledby="turnCaption" tabindex="0" hidden>
        <table><caption id="turnCaption">Turn by turn · Public points after each turn. Select a turn to replay it. Use Up and Down on turn buttons to move between turns.</caption>
        <thead><tr><th scope="col">Turn</th><th scope="col">Moves and events</th><th scope="col">Player</th><th scope="col">Roll</th>
        ${players.map((_,i)=>'<th scope="col">'+name(i)+' VP</th>').join('')}</tr></thead>
        <tbody>${turnsHTML}</tbody></table>
      </div>
      <div class="honors">${award('Harvest champion',stats.map(s=>s.made),'produced')}${award('Deal maker',stats.map(s=>s.deals),'trades')}${award('Best settlement · gold ring',stats.map(s=>Math.max(0,...Object.values(s.sites))),'produced')}${award('Biggest comeback',recoveries,'VP down to tied or ahead')}</div>
      <h3 id="ledgerTitle">Final ledger</h3><div class="ledger" role="region" tabindex="0" aria-labelledby="ledgerTitle"><table><thead><tr>${['Player','VP','Made','Expected','Luck','Deals','In / out','Net','Bank / cost','Targeted','Stolen from','Blocked'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${totals}</tbody></table></div>
      <p>Luck compares harvests, including gold entitlements and commodities, with ordinary 2d6 odds on each pre-roll board. Stack draws, chosen rolls and shortages can affect it. Net counts cards in player trades. Bank shows trades and cards paid, including ports. ${window.CardFace?.bandit||''}Targeted counts opposing bandit and pirate placements. Blocked counts missed production.</p>
      <footer><button id="saveRecap" class="primary">Save match card ↓</button></footer>`;
    const get=s=>dialog.querySelector(s), range=get('input'),button=get('#playRecap');
    const region=get('#turnHistory'), toggle=get('#toggleTurns');
    const rows=Array.from(region.querySelectorAll('tbody tr'));
    let selected;
    function reveal(){
      if(region.hidden)return;
      const box=region.getBoundingClientRect(), row=selected.getBoundingClientRect();
      const top=box.top+get('#turnHistory thead').offsetHeight;
      if(row.top<top || row.bottom>box.bottom) region.scrollTop+=row.top-top;
    }
    toggle.onclick=()=>{
      region.hidden=!region.hidden;
      toggle.setAttribute('aria-expanded',String(!region.hidden));
      reveal();
      if(!region.hidden)region.scrollIntoView({block:'nearest'});
    };
    rows.forEach((row,i)=>{
      const target=row.querySelector('button');
      history.get(frames[target.dataset.frame].turn).row=row;
      target.onkeydown=e=>{
        const next={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:rows.length-1}[e.key];
        if(next==null)return;
        e.preventDefault();
        rows[next]?.querySelector('button').click();
      };
      row.onclick=()=>{
        stop();
        range.value=target.dataset.frame;
        show();
        target.focus({preventScroll:true});
      };
    });
    function show(){
      const f=frames[+range.value];
      const turn=f.turn?'Turn '+f.turn:'Setup';
      const player=f.player==null?'Player unknown':players[f.player].name+symbols.label(players,f.player);
      const event=f===end?players[v.winner].name+' wins':f.events?.[0]||(f.events?'Starting position':'Board position');
      range.setAttribute('aria-valuetext',[turn,player,event].join(', '));
      const next=history.get(f.turn).row;
      if(next!==selected){
        if(selected){
          const previous=selected.querySelector('button');
          previous.removeAttribute('aria-current');
          previous.tabIndex=-1;
        }
        selected=next;
        selected.querySelector('button').tabIndex=0;
        selected.querySelector('button').setAttribute('aria-current','step');
        reveal();
      }
      draw(get('canvas'),v,f,f===end?highlight:new Set());
      get('#reportMarker').setAttribute('d','M'+X(f.turn)+' 6 V129');
      get('#reportTurn').textContent=f.turn?'Turn '+f.turn:'Setup';
      const sample=i=>symbols.enabled?'<svg width="30" height="10" aria-hidden="true"><path d="M0 5H30" stroke="currentColor" stroke-width="3" stroke-dasharray="'+(symbols.dash(i).join(' ')||'none')+'"/></svg> ':'';
      get('#reportScores').innerHTML=players.map((_,i)=>'<span>'+sample(i)+badge(i)+' <b>'+f.points[i]+'</b></span>').join('');
    }
    function stop(){clearInterval(timer);timer=null;button.textContent='Replay'}
    range.oninput=()=>{stop();show()};
    button.onclick=()=>{
      if(timer)return stop();
      if(+range.value===frames.length-1)range.value=0;
      show();button.textContent='Pause';
      timer=setInterval(()=>{range.value=Number(range.value)+1;show();if(+range.value===frames.length-1)stop()},Math.max(180,Math.min(750,15000/frames.length)));
    };
    get('#exitRecap').onclick=()=>dialog.close();
    get('#saveRecap').onclick=()=>{
      const card=document.createElement('canvas');card.width=1000;card.height=1140;
      const c=card.getContext('2d');c.fillStyle='#0b4656';c.fillRect(0,0,1000,1140);
      const line=(str,y,size,color='#fff8df')=>{c.fillStyle=color;c.font='bold '+size+'px system-ui';c.fillText(str,58,y,885)};
      line('TRADERS & TRAITORS    /    TURN '+end.turn,75,26,'#ffd373');
      line(players[v.winner].name+' wins',150,56);
      const board=get('canvas').cloneNode();draw(board,v,end,highlight);c.drawImage(board,40,182);
      players.forEach((pl,i)=>{
        const y=825+i*70;c.fillStyle=pl.color;c.fillRect(36,y-26,10,31);
        line(symbols.prefix(i)+pl.name+'   ·   '+end.points[i]+' VP   /   '+stats[i].made+' produced   /   '+stats[i].deals+' deals',y,29);
      });
      const link=document.createElement('a');link.download='Traders-and-Traitors-match.png';link.href=card.toDataURL();link.click();
    };
    if(!caravan.complete)caravan.onload=show;
    stop();show();dialog.showModal();dialog.scrollTop=0;
  }
  return {open,close:()=>dialog.close()};
})();
