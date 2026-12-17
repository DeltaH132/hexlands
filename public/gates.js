// City gates and progress cards: who draws on a gate roll, a flight into the hand, and
// "new" marks that stay until the player opens their progress cards or plays the card.
// Presentation only; everything comes from the engine's view.events.
window.GateCards=(()=>{
  const gate='<svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path d="M4 5h5v5h5V5h5v9h2V5h5v5h5V5h5v12h-3v18h-9v-9a4 4 0 0 0-8 0v9H7V17H4Z"/></svg>';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fresh=new Map();
  // Cards drawn but not yet seen, per seat (pass-and-play shares one browser).
  const freshFor=seat=>fresh.get(seat)||[];
  function sync(seat,dev) {
    if(!dev) return freshFor(seat);
    const left=[...dev],kept=freshFor(seat).filter(name=>{
      const i=left.indexOf(name);
      if(i<0) return false;
      left.splice(i,1);return true;
    });
    fresh.set(seat,kept);
    return kept;
  }
  const clear=seat=>fresh.delete(seat);
  // Gate numbers come from the rules module (createCities.rules), the same one the engine uses.
  const rules=()=>window.createCities?.rules||{MAX:5,drawUpTo:n=>n?n+1:0};
  const covers=(level,red)=>red<=rules().drawUpTo(level);
  // The lowest level whose draw range reaches this red value.
  function needLevel(red) {
    const R=rules();
    for(let n=1;n<=R.MAX;n++) if(covers(n,red)) return n;
    return R.MAX;
  }
  const range=n=>{ const top=rules().drawUpTo(n); return top?(top>1?'1–'+top:'1'):'none'; };
  const rule=g=>`${g.track} gate · red ${g.red}: ${g.track} level ${needLevel(g.red)}+ draws a progress card`;
  const bannerLine=g=>g?`<small class="gateLine ${g.track}">${gate}<span>${esc(rule(g))}</span></small>`:'';
  const ofSeq=view=>view.events.filter(e=>e.seq===view.seq);
  // One plain sentence, tailored to the viewer when they are seated.
  function explain(g,me) {
    const need=needLevel(g.red), mine=g.results.find(r=>r.p===me);
    let line=`${g.track} gate: red ${g.red} needs ${g.track} level ${need} to draw a progress card.`;
    if(mine) line+=covers(mine.level,g.red)?` You're at ${mine.level}, so you draw one.`:` You're at ${mine.level}.`;
    else if(!g.results.some(r=>covers(r.level,g.red))) line+=' Nobody draws this time.';
    return line;
  }
  // The history line, built from the structured gate data so it explains itself.
  function logLine(g,players) {
    const need=needLevel(g.red), name=p=>players[p]?.name||'Player '+(p+1);
    const yes=g.results.filter(r=>covers(r.level,g.red)), no=g.results.filter(r=>!covers(r.level,g.red));
    return `${g.track} gate, red ${g.red}: ${g.track} level ${need} or higher draws a ${g.track} progress card (level n covers red 1 to n+1). `+
      (yes.length?'Draws: '+yes.map(r=>`${name(r.p)} (level ${r.level})`).join(', ')+'. ':'Nobody qualifies. ')+
      (no.length?'No card: '+no.map(r=>`${name(r.p)} (level ${r.level})`).join(', ')+'.':'');
  }

  function outcome(r,g,drew,me) {
    if(!covers(r.level,g.red)) return 'no card';
    if(drew?.empty) return 'deck empty';
    if(drew?.points) return '+1 point card';
    if(r.p!==me||!drew?.name) return r.p===me?'you drew a card':'drew a card';
    const nm=(typeof createCities==='function'&&createCities.cardName)?createCities.cardName(drew.name):drew.name;
    return 'got '+(nm.length>12?nm.slice(0,11)+'…':nm);
  }
  let hideT, anims=[];
  // The summary may name a private card. Never carry it into another seat's turn.
  function dismiss() {
    clearTimeout(hideT);
    for(const a of anims) try{a.cancel();}catch{}
    anims=[];
    document.removeEventListener?.('pointerdown',outside,true);
    document.getElementById('gateNote')?.remove();
  }
  function reset() {
    dismiss();
    fresh.clear();
  }
  // Chart geometry in SVG user units. The red die on the left branches to each player's
  // threshold (their level and the red values it covers), then on to the player.
  const W=380,RH=42,DIE=40,PILL=[64,178],PX=276;
  function chart(view,g,draws,photo) {
    const n=g.results.length,H=n*RH+8,cy=H/2,need=needLevel(g.red);
    const pips={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],
      5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]}[g.red]||[];
    const die=`<g transform="translate(${DIE/2+4} ${cy})"><g class="gDie"><rect x="-20" y="-20" width="40" height="40" rx="9" class="gRedDie"/>
      ${pips.map(([x,y])=>`<circle cx="${x*10}" cy="${y*10}" r="4" fill="#fff9e4"/>`).join('')}</g></g>`;
    const rows=g.results.map((r,i)=>{
      const pl=view.players[r.p]||{name:'?',color:'#888'}, y=4+RH/2+i*RH, ok=covers(r.level,g.red), me=r.p===view.me;
      const drew=draws.find(d=>d.p===r.p), top=rules().drawUpTo(r.level);
      const cells=[1,2,3,4,5,6].map(v=>`<rect x="${PILL[0]+13.5+(v-1)*14.5}" y="${y+1}" width="13" height="12" rx="2.5" class="gCell${v<=top?' on':''}${v===g.red?' red':''}"/>
        <text x="${PILL[0]+20+(v-1)*14.5}" y="${y+10.5}" class="gCellN${v<=top?' on':''}">${v}</text>`).join('');
      const pill=`<g class="gPill" data-row="${i}"><rect x="${PILL[0]}" y="${y-18}" width="${PILL[1]-PILL[0]}" height="36" rx="8" class="gPillBox${ok?' ok':''}"/>
        <text x="${PILL[0]+7}" y="${y-5}" class="gPillT">${esc(g.track)} ${r.level}<tspan class="gPillR">${r.level?': red '+range(r.level):': no draws'}</tspan></text>${cells}</g>`;
      const branch=`<path class="gBranch${ok?' ok':''}" pathLength="1" d="M${DIE+6} ${cy} C${DIE+30} ${cy} ${PILL[0]-30} ${y} ${PILL[0]} ${y}"/>`;
      const after=ok?`<path class="gOn" pathLength="1" d="M${PILL[1]} ${y} L${PX-16} ${y}"/>
        <g transform="translate(${PILL[1]} ${y})"><g class="gCard" data-dx="${PX-PILL[1]-30}" style="transform:translate(${PX-PILL[1]-30}px,0px)"><rect x="-7" y="-10" width="14" height="20" rx="2.5" class="gCardFace"/>
        <path transform="translate(-5 -5) scale(.25)" d="M4 5h5v5h5V5h5v9h2V5h5v5h5V5h5v12h-3v18h-9v-9a4 4 0 0 0-8 0v9H7V17H4Z" fill="#fff3cf"/></g></g>`:
        `<g class="gStop"><path d="M${PILL[1]+3} ${y-8} V${y+8}" class="gStopBar"/><text x="${PILL[1]+8}" y="${y+4}" class="gNeedT">needs level ${need}</text></g>`;
      const nm=String(pl.name||'').length>11?String(pl.name).slice(0,10)+'…':String(pl.name||'');
      const pic=photo?.(r.p);
      const avatar=`<circle cx="${PX}" cy="${y}" r="14" fill="${esc(pl.color)}" class="gRing"/>`+(pic?
        `<clipPath id="gClip${i}"><circle cx="${PX}" cy="${y}" r="12"/></clipPath><image href="${esc(pic)}" x="${PX-12}" y="${y-12}" width="24" height="24" clip-path="url(#gClip${i})" preserveAspectRatio="xMidYMid slice"/>`:
        `<text x="${PX}" y="${y+4.5}" class="gInit">${esc(nm.slice(0,1).toUpperCase())}</text>`);
      const who=`<g class="gWho${ok?' ok':' no'}${me?' me':''}" data-seat="${r.p}">${avatar}<text x="${PX+20}" y="${y-2}" class="gNameT">${me?'You':esc(nm)}</text>
        <text x="${PX+20}" y="${y+12}" class="gSubT">${esc(outcome(r,g,drew,view.me))}</text></g>`;
      return `<g class="gRow${ok?' ok':' no'}${me?' me':''}" data-row="${i}">${me?`<rect x="${PILL[0]-4}" y="${y-RH/2+1}" width="${W-PILL[0]}" height="${RH-2}" rx="10" class="gMeBand"/>`:''}${branch}${pill}${after}${who}</g>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="gChart" role="img" aria-label="${esc(explain(g,view.me))}">${die}${rows}</svg>`;
  }
  // Animations run on the chart in about 2.5 s. Tap the panel to jump to the end.
  function animate(el,onDone) {
    const svg=el.querySelector('svg.gChart');
    const go=(node,frames,opt)=>{ if(!node) return; const a=node.animate(frames,{fill:'both',easing:'ease-out',...opt}); anims.push(a); return a; };
    go(svg.querySelector('.gDie'),[{transform:'scale(.3) rotate(-200deg)',opacity:0},{transform:'scale(1.15) rotate(10deg)',opacity:1,offset:.7},{transform:'scale(1) rotate(0deg)',opacity:1}],{duration:480});
    const rows=[...svg.querySelectorAll('.gRow')], last=[];
    rows.forEach((row,i)=>{
      const s=i*120;
      go(row.querySelector('.gBranch'),[{strokeDashoffset:1},{strokeDashoffset:0}],{duration:450,delay:380+s,easing:'ease-in-out'});
      go(row.querySelector('.gPill'),[{opacity:0},{opacity:1}],{duration:240,delay:700+s});
      go(row.querySelector('.gCell.red'),[{strokeWidth:'2.5px'},{strokeWidth:'5px'},{strokeWidth:'2.5px'}],{duration:380,delay:900+s,fill:'none'});
      go(row.querySelector('.gSubT'),[{opacity:0},{opacity:1}],{duration:260,delay:1750+s});
      if(row.classList.contains('ok')) {
        go(row.querySelector('.gOn'),[{strokeDashoffset:1},{strokeDashoffset:0}],{duration:420,delay:1150+s});
        const card=row.querySelector('.gCard'), dx=+card.dataset.dx;
        last.push(go(card,[{transform:'translate(0px,0px) scale(.4)',opacity:0},{transform:'translate(0px,-6px) scale(1.25)',opacity:1,offset:.2},
          {transform:`translate(${dx*.55}px,-20px) scale(1.15)`,opacity:1,offset:.6},{transform:`translate(${dx}px,0px) scale(1)`,opacity:1}],{duration:820,delay:1150+s,easing:'ease-in-out'}));
        go(row.querySelector('.gRing'),[{r:'14px'},{r:'18px'},{r:'14px'}],{duration:360,delay:1950+s,fill:'none'});
      } else {
        go(row.querySelector('.gStop'),[{opacity:0},{opacity:1}],{duration:300,delay:1150+s});
        go(row.querySelector('.gWho'),[{opacity:1},{opacity:.5}],{duration:300,delay:1300+s});
      }
    });
    let done=false;
    const end=()=>{ if(done) return; done=true; onDone?.(); };
    // A cancelled animation (the panel was dismissed) rejects, and nothing more happens.
    Promise.all(anims.map(a=>a.finished)).then(end,()=>{});
    // Tap anywhere on the chart to skip to the final picture.
    el.addEventListener('pointerdown',e=>{
      if(e.target.closest('button')) return;
      for(const a of anims) try{a.finish();}catch{}
      end();
    });
  }
  // Search upwards from the button. Keep the nearest full-height slot, or
  // scroll inside the tallest available gap when a pick sheet is open.
  function placement(anchor,blocks,vw,width,height) {
    const edge=8, gap=15, center=anchor.left+anchor.width/2;
    const left=Math.max(edge,Math.min(anchor.left,vw-width-edge));
    const tail=Math.max(16,Math.min(width-16,center-left));
    let bottom=anchor.top-gap, best=null;
    const across=blocks.filter(r=>r.left<left+width+4 && r.right>left-4);
    across.sort((a,b)=>b.bottom-a.bottom);
    across.push({top:0,bottom:0}); // also consider the gap up to the viewport edge
    for(const r of across) {
      const room=bottom-Math.max(edge,r.bottom+5);
      if(room>0 && (!best || room>best.height)) {
        best={left,tail,bottom,height:Math.min(room,height)};
        if(room>=height) break;
      }
      bottom=Math.min(bottom,r.top-gap);
    }
    return best;
  }
  const avoid='#hand .card,#safety,#dock > *,#players > *,#players .fanCard,#tools,#boardCamera,#rollPrompt,dialog.dock[open],#modal.dock:not(.hidden) #modalCard,#turnPic';
  function place() {
    const el=document.getElementById('gateNote');
    if(!el?.getBoundingClientRect) return;
    const anchor=document.getElementById('historyBtn').getBoundingClientRect();
    const blocks=[];
    for(const node of document.querySelectorAll(avoid)) {
      const r=node.getBoundingClientRect();
      if(r.width && r.height && getComputedStyle(node).visibility!=='hidden') blocks.push(r);
    }
    el.style.maxHeight='';
    el.style.width='';
    el.classList.remove('narrow');
    let pos=placement(anchor,blocks,innerWidth,el.offsetWidth,el.offsetHeight);
    // A landscape Aqueduct pick leaves a slim column beside the sheet.
    // Use it instead of squeezing the chart into a single scrollable row.
    if(!pos || pos.height<120) {
      const sheet=document.querySelector('dialog.dock[open],#modal.dock:not(.hidden) #modalCard');
      const limit=sheet?.getBoundingClientRect().left-6;
      if(limit>=180 && limit>anchor.left+anchor.width/2) {
        el.classList.add('narrow');
        el.style.width=Math.min(limit-16,el.offsetWidth)+'px';
        pos=placement(anchor,blocks,limit,el.offsetWidth,el.offsetHeight);
      }
    }
    el.style.visibility=pos && pos.height>=70?'visible':'hidden';
    if(!pos) return;
    el.style.left=pos.left+'px';
    el.style.bottom=(innerHeight-pos.bottom)+'px';
    el.style.maxHeight=pos.height+'px';
    el.style.setProperty('--tail',pos.tail+'px');
  }
  function outside(e) {
    if(!document.getElementById('gateNote')?.contains(e.target)) dismiss();
  }
  function note(view,g,draws,parent,ui={}) {
    dismiss();
    const el=document.createElement('div');
    el.id='gateNote';el.className=g.track;el.setAttribute('role','status');
    el.innerHTML=`<div class="gateHead"><i class="pc ${g.track}">${gate}</i><b>${g.track} gate</b><span>red die ${g.red}</span>
      <button type="button" class="gateX" aria-label="Close">✕</button></div>
      <div class="gateBody">${chart(view,g,draws,ui.photo)}
      <p class="gateWhy">${esc(explain(g,view.me))} <button type="button" class="gateHow" data-popup="tracks" data-tracks-tab="book">How gates work</button></p></div>`;
    el.querySelector('button').onclick=dismiss;
    parent.append(el);
    // Bound wide names and private card titles to the last SVG column.
    for(const label of el.querySelectorAll?.('.gNameT,.gSubT')||[]) {
      const available=W-PX-22;
      if(label.getComputedTextLength()>available) {
        label.setAttribute('textLength',available);
        label.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
    }
    place();
    document.addEventListener?.('pointerdown',outside,true);
    const fade=()=>{
      if(reduced()||!el.animate) return dismiss();
      const fadeOut=el.animate([{opacity:1},{opacity:0}],{duration:260});
      anims.push(fadeOut);
      fadeOut.onfinish=()=>{ if(el.isConnected) dismiss(); };
    };
    if(reduced()||!el.animate) { ui.onChart?.(); hideT=setTimeout(fade,9000); }
    else animate(el,()=>{ ui.onChart?.(); clearTimeout(hideT); hideT=setTimeout(fade,6500); });
    return el;
  }
  function centre(el) {
    const r=el.getBoundingClientRect();
    return [r.left+r.width/2,r.top+r.height/2];
  }
  // A face-down progress card of the track's colour flies from the player's spot in the gate
  // chart (or the board's centre when the chart is gone) to their Progress button or card.
  function fly(track,board,dest,big,done,from) {
    if(!dest || !dest.getClientRects().length) return done?.();
    // The middle of the island, in screen pixels (the board's viewBox is centred on 0,0).
    const m=!from&&board.getScreenCTM(), o=m?new DOMPoint(0,0).matrixTransform(m):null;
    const [sx,sy]=from?centre(from):o?[o.x,o.y]:centre(board),[x,y]=centre(dest);
    const card=document.createElement('div');
    card.className='gateFly '+track+(big?' big':'');
    const back=window.CardFace?.art('back');
    card.innerHTML=back?`<img src="${back}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:inherit">`:gate;
    document.body.append(card);
    const mid=[(sx+x)/2,Math.min(sy,y)-(big?90:50)];
    const frames=big?[
      {left:sx+'px',top:sy+'px',scale:.2,rotate:'0deg',opacity:0},
      {left:sx+'px',top:sy-30+'px',scale:1.5,rotate:'-8deg',opacity:1,offset:.28},
      {left:sx+'px',top:sy-30+'px',scale:1.35,rotate:'6deg',opacity:1,offset:.45},
      {left:mid[0]+'px',top:mid[1]+'px',scale:1,rotate:'-4deg',opacity:1,offset:.72},
      {left:x+'px',top:y+'px',scale:.45,rotate:'0deg',opacity:.3}]:[
      {left:sx+'px',top:sy+'px',scale:.3,opacity:0},
      {left:sx+'px',top:sy-14+'px',scale:.9,opacity:1,offset:.25},
      {left:mid[0]+'px',top:mid[1]+'px',scale:.8,opacity:1,offset:.6},
      {left:x+'px',top:y+'px',scale:.4,opacity:.2}];
    if(big) burst(sx,sy-30,track);
    card.animate(frames,{duration:big?1700:1150,fill:'both',easing:'ease-in-out'}).onfinish=()=>{
      card.remove();
      dest.animate([{scale:1},{scale:big?1.18:1.08},{scale:1}],{duration:big?420:300});
      done?.();
    };
  }
  function burst(x,y,track) {
    for(let i=0;i<14;i++){
      const bit=document.createElement('i');
      bit.className='gateSpark '+track;
      document.body.append(bit);
      const a=i/14*Math.PI*2,d=70+(i%3)*26;
      bit.animate([{left:x+'px',top:y+'px',scale:1,opacity:1},
        {left:x+Math.cos(a)*d+'px',top:y+Math.sin(a)*d+'px',scale:.3,opacity:0}],
        {duration:780,delay:420,easing:'cubic-bezier(.2,.8,.3,1)',fill:'both'}).onfinish=()=>bit.remove();
    }
  }
  // Called once per new view. Returns the toast for this viewer, or '' when nothing concerns them.
  // ui: {board, game, dest(seat) -> element}
  function play(view,ui) {
    const events=ofSeq(view),me=view.me;
    const g=events.find(e=>e.gate)?.gate;
    const draws=events.filter(e=>e.drew).map(e=>e.drew);
    if(!g && !draws.length) return '';
    const mine=draws.find(d=>d.p===me);
    if(mine?.name && !mine.points) fresh.set(me,[...freshFor(me),mine.name]);
    const flights=()=>{
      if(reduced()) return;
      for(const d of draws) if(!d.empty) {
        const spot=document.querySelector?.(`#gateNote .gWho[data-seat="${d.p}"] .gRing`);
        fly(d.track,ui.board,ui.dest(d.p),d.p===me,d===mine?show:null,spot?.getClientRects().length?spot:null);
      }
    };
    // This seat's own hidden draw: show the face with what it does once it lands.
    // Point cards are revealed to everyone by ProgressPlays instead.
    const show=()=>{ if(mine?.name && !mine.points && view.me===me) window.CardFace?.reveal(mine.name,{title:'You drew a '+mine.track+' card',seat:me}); };
    if(reduced()) setTimeout(show,g?400:0);
    // With a gate chart, cards leave the chart once its own animation lands (or is skipped).
    if(g) note(view,g,draws,ui.game,{photo:ui.photo,onChart:flights});
    else flights();
    if(mine?.empty) return `The ${mine.track} deck is empty, so no card this time`;
    if(mine?.points) return `You drew ${mine.name} · +1 point`;
    if(mine) return `You drew a ${mine.track} progress card · ${mine.name}`;
    // A missed gate is explained by the chart itself.
    return '';
  }
  // Log lines this module already explains, so the roll's gains toast can skip them.
  const covered=e=>!!(e.gate||e.drew);
  return {placement,place,play,sync,clear,dismiss,reset,freshFor,bannerLine,covered,explain,logLine,needLevel,icon:gate};
})();
