// Invention (swap two number tokens): a table-wide animation, a self-explaining caption, and
// board markup that makes the chooser's picks obvious. Presentation only; the engine decides.
window.SwapAnim=(()=>{
  const SVGNS='http://www.w3.org/2000/svg';
  const PIPS={2:1,3:2,4:3,5:4,6:5,8:5,9:4,10:3,11:2,12:1};
  const SWAPPABLE=[3,4,5,9,10,11];
  const TITLE='Invention · swap with another number';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
  const MOTION_MS=2600, LINGER_MS=4000, STATIC_MS=7000;

  // ---------- what happened ----------
  // The engine tags the swap (newer servers); otherwise read it off the board: exactly two
  // numbers traded places between two consecutive views of the same game.
  function detect(prev,view) {
    if(!prev||!view?.ck||!(view.seq>prev.seq)) return null;
    const a=prev.board?.hexes,b=view.board?.hexes;
    if(!a||!b||a.length!==b.length) return null;
    // A tagged swap since the last view (even of two equal numbers, which changes nothing on the board).
    const tagged=view.events?.filter(e=>e.play?.tokenSwap&&e.seq>prev.seq).at(-1)?.play.tokenSwap;
    if(tagged&&tagged.hexes.every(i=>b[i])) return {...tagged};
    const changed=[];
    for(let i=0;i<b.length;i++) {
      if(a[i].res!==b[i].res) return null;
      if(a[i].num!==b[i].num) changed.push(i);
    }
    if(changed.length!==2) return null;
    const [i,j]=changed;
    if(a[i].num!==b[j].num||a[j].num!==b[i].num) return null;
    return {p:view.current,hexes:[i,j],nums:[a[i].num,a[j].num]};
  }
  // Pips per player: a settlement counts each pip once, a city twice.
  function effect(view,swap) {
    const [i,j]=swap.hexes,[ni,nj]=swap.nums,H=view.board.hexes;
    const delta=view.players.map(()=>0);
    for(const [h,before,after] of [[i,ni,nj],[j,nj,ni]])
      for(const v of H[h].verts||[]) {
        const b=view.buildings[v];
        if(b) delta[b.owner]+=(b.type==='city'?2:1)*(PIPS[after]-PIPS[before]);
      }
    return delta;
  }
  function explain(view,swap) {
    const [i,j]=swap.hexes,[ni,nj]=swap.nums,H=view.board.hexes;
    const who=view.players[swap.p]?.name||'Someone';
    const ri=cap(H[i].res),rj=cap(H[j].res);
    const line=`${who} swapped ${ni} (${ri}) and ${nj} (${rj})`;
    const moved=ri===rj?`The two ${ri} tiles now produce on ${nj} and ${ni}`:`${ri} now produces on ${nj}, ${rj} on ${ni}`;
    const delta=effect(view,swap);
    const odds=delta.map((d,p)=>d?`${esc(view.players[p].name)} ${d>0?'+':'−'}${Math.abs(d)} pip${Math.abs(d)===1?'':'s'}`:'').filter(Boolean);
    const touched=[i,j].some(h=>(H[h].verts||[]).some(v=>view.buildings[v]));
    const meaning=PIPS[ni]===PIPS[nj]?`Same odds: ${ni} and ${nj} both roll ${PIPS[ni]} times in 36`:
      odds.length?'Production odds: '+odds.join(' · '):touched?'Production odds unchanged':'No one is building on these tiles yet';
    return {line,moved,meaning,who,res:[ri,rj]};
  }

  // ---------- chooser hints ----------
  // During the second pick the view omits the first hex, but it is the one swappable number
  // the choices leave out.
  function pickState(view,me) {
    const pd=view?.pending;
    if(!view?.ck||pd?.type!=='choice'||pd.player!==me||pd.title!==TITLE) return null;
    const offered=new Set(view.ck.choices.filter(c=>c.kind==='h').map(c=>c.target));
    const left=view.board.hexes.map((h,i)=>SWAPPABLE.includes(h.num)&&!offered.has(i)?i:-1).filter(i=>i>=0);
    return left.length===1?{first:left[0]}:null;
  }
  const isFirstPick=sel=>sel?.label==='Pick first number'&&sel.options?.[0]?.card==='Invention';
  const tileName=(view,h)=>`${view.board.hexes[h].num} ${cap(view.board.hexes[h].res)}`;
  function status(view,sel) {
    if(isFirstPick(sel)) return 'Tap a glowing number to swap';
    if(!sel?.swap) return null;
    const a=tileName(view,sel.swap.first);
    if(sel.swap.second==null) return `Now tap a number to swap with ${a}`;
    return `Swap ${a} ↔ ${tileName(view,sel.swap.second)}?`;
  }
  function token(num,x,y,cls='') {
    const hot=num===6||num===8, ink=hot?'#c0392b':'#2a2118', n=PIPS[num]||0;
    let pips='';
    for(let k=0;k<n;k++) pips+=`<circle cx="${x+(k-(n-1)/2)*.075}" cy="${y+.22}" r=".026" fill="${ink}"/>`;
    return `<g class="${cls}"><circle cx="${x}" cy="${y}" r=".36" fill="url(#tok)" stroke="#b9a172" stroke-width=".025"/>
      <text x="${x}" y="${y+.09}" font-size="${hot?.34:.3}" font-weight="800" text-anchor="middle" fill="${ink}" font-family="Georgia,serif">${num}</text>${pips}</g>`;
  }
  function hexPoints(x,y,r) {
    const pts=[];
    for(let i=0;i<6;i++){const a=Math.PI/180*(60*i-30);pts.push(`${(x+r*Math.cos(a)).toFixed(3)},${(y+r*Math.sin(a)).toFixed(3)}`);}
    return pts.join(' ');
  }
  function arc(a,b,bend) {
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
    return {x:mx-dy/len*bend,y:my+dx/len*bend};
  }
  // Extra board markup while choosing: the first pick ringed and tagged, then a two-way
  // arrow and the numbers each tile will get, before anything is sent.
  function boardMarkup(view,sel) {
    if(!sel?.swap) return '';
    const H=view.board.hexes,A=H[sel.swap.first];
    let h=`<polygon class="swapFirst" points="${hexPoints(A.x,A.y,.93)}"/>
      <g class="swapTag" data-anchor-y="${A.y}"><rect x="${A.x-.3}" y="${A.y-.78}" width=".6" height=".25" rx=".12"/><text x="${A.x}" y="${A.y-.6}" text-anchor="middle">1st</text></g>`;
    if(sel.swap.second==null) return h;
    const B=H[sel.swap.second];
    h+=`<polygon class="swapFirst" points="${hexPoints(B.x,B.y,.93)}"/>`;
    // Two arcs on opposite sides, each starting just outside a token.
    for(const [P,Q] of [[A,B],[B,A]]) {
      const c=arc(P,Q,.75),d=k=>{const dx=c.x-k.x,dy=c.y-k.y,l=Math.hypot(dx,dy)||1;return {x:k.x+dx/l*.44,y:k.y+.08+dy/l*.44};};
      const s0=d(P),s1=d(Q);
      h+=`<path class="swapArrow" d="M${s0.x} ${s0.y}Q${c.x} ${c.y} ${s1.x} ${s1.y}"/>`;
    }
    // What each tile will roll on, under its token.
    for(const [T,num] of [[A,B.num],[B,A.num]])
      h+=`<g class="swapPreview" data-anchor-y="${T.y}"><rect x="${T.x-.36}" y="${T.y+.42}" width=".72" height=".27" rx=".135"/><text x="${T.x}" y="${T.y+.615}" text-anchor="middle">→ ${num}</text></g>`;
    return h;
  }

  // ---------- the table animation ----------
  let live=null;
  // Put a moved token back where drawBoard left it, unless the board has been redrawn since.
  function restore(t) {
    for(const k of ['transform','transform-box','transform-origin']) t.el.style.removeProperty(k);
    if(!t.el.isConnected||t.el.parentNode!==t.parent) return;
    t.parent.insertBefore(t.el,t.next?.parentNode===t.parent?t.next:null);
  }
  function finishMotion() {
    if(!live) return;
    for(const a of live.anims) try{a.cancel();}catch{}
    live.fx?.remove();live.card?.remove();
    (live.tokens||[]).forEach(restore);
    document.removeEventListener('pointerdown',live.skip,true);
    document.removeEventListener('keydown',live.key,true);
    live.caption?.classList.add('settled');
    live.anims=[];live.fx=live.card=null;live.tokens=[];
  }
  let held=[];
  function dismiss() {
    for(const el of held) for(const k of ['transform','transform-box','transform-origin']) el.style.removeProperty(k);
    held=[];
    finishMotion();
    if(!live) return;
    clearTimeout(live.timer);clearTimeout(live.capTimer);
    live.caption?.remove();
    live=null;
  }
  function captionHTML(view,swap,info) {
    const [i,j]=swap.hexes,[ni,nj]=swap.nums;
    const pair=(a,b,r)=>`<span class="swapPair"><b>${r}</b><i class="tk">${a}</i><em>→</em><i class="tk new">${b}</i></span>`;
    return `<div class="swapHead"><i class="pc Science">${window.GateCards?.icon||''}</i><b>${esc(info.line)}</b>
        <button type="button" aria-label="Close swap summary">✕</button></div>
      <div class="swapPairs">${pair(ni,nj,esc(info.res[0]))}${pair(nj,ni,esc(info.res[1]))}</div>
      <p>${esc(info.moved)}.<br><span>${info.meaning}</span></p>
      <small class="swapSkip">Tap anywhere to skip</small>`;
  }
  // While another reveal finishes, keep both tokens drawn on their old tiles so the board
  // does not give the swap away before it moves. play() takes over from here.
  function hold(view,swap,board) {
    dismiss();
    const H=view.board.hexes,[i,j]=swap.hexes;
    [[j,H[i],H[j]],[i,H[j],H[i]]].forEach(([k,from,to])=>{
      const el=board.querySelector(`[data-token="${k}"]`);
      if(!el||reduced()) return;
      held.push(el);
      el.style.transformBox='view-box';el.style.transformOrigin=`${to.x}px ${to.y+.08}px`;
      el.style.transform=`translate(${from.x-to.x}px,${from.y-to.y}px)`;
    });
  }
  // ui: {board (svg), game (element)}. The two number tokens on the board itself lift, travel
  // on crossing arcs to each other's tile and land; the rest of the island dims meanwhile.
  function play(view,swap,ui) {
    dismiss();
    const info=explain(view,swap);
    const board=ui.board,H=view.board.hexes,[i,j]=swap.hexes,A=H[i],B=H[j];
    const caption=document.createElement('div');
    caption.id='swapNote';caption.setAttribute('role','status');
    caption.innerHTML=captionHTML(view,swap,info);
    caption.querySelector('button').onclick=e=>{e.stopPropagation();dismiss();};
    ui.game.append(caption);
    live={anims:[],caption,tokens:[]};
    // After the swap the token drawn on tile j carries i's old number, so it is the one that
    // travels from i to j (and the other way round).
    const els=[board.querySelector(`[data-token="${j}"]`),board.querySelector(`[data-token="${i}"]`)];
    const quiet=reduced()||!board.getBoundingClientRect().width||!els[0]||!els[1];
    const fx=document.createElementNS(SVGNS,'g');
    fx.id='swapFx';fx.setAttribute('pointer-events','none');
    fx.innerHTML=`<g class="swapDim">${H.map((T,k)=>T.res==='sea'||k===i||k===j?'':`<polygon points="${hexPoints(T.x,T.y,1.01)}"/>`).join('')}</g>
      ${[A,B].map(T=>`<polygon class="swapRing" points="${hexPoints(T.x,T.y,.97)}"/>`).join('')}`;
    board.append(fx);
    live.fx=fx;
    live.skip=e=>{if(!e.target.closest?.('#swapNote button')) finishMotion();};
    live.key=e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('dialog:modal')){e.preventDefault();finishMotion();}};
    document.addEventListener('pointerdown',live.skip,true);
    document.addEventListener('keydown',live.key,true);
    if(quiet) {
      // Static before/after: the board shows the result, both tiles ringed with their old number.
      fx.querySelector('.swapDim').remove();
      [[A,swap.nums[0]],[B,swap.nums[1]]].forEach(([T,num])=>fx.insertAdjacentHTML('beforeend',
        `<g class="swapWas" data-anchor-y="${T.y}"><rect x="${T.x-.42}" y="${T.y-.82}" width=".84" height=".26" rx=".13"/><text x="${T.x}" y="${T.y-.63}" text-anchor="middle">was ${num}</text></g>`));
    } else {
      // 1. The card, with who played it, flies into the caption.
      const card=document.createElement('div');
      card.id='swapCard';
      card.innerHTML=`<i class="pc Science">${window.GateCards?.icon||''}</i><b>${esc(window.createCities?.cardName?.('Invention')||'Invention')}</b><span>${esc(info.who)}</span><small>swaps two numbers</small>`;
      document.body.append(card);
      live.card=card;
      const box=board.getBoundingClientRect(),cx=box.left+box.width/2,cy=box.top+box.height/2;
      const capBox=caption.getBoundingClientRect();
      const tx=capBox.left+24-cx,ty=capBox.top+capBox.height/2-cy;
      Object.assign(card.style,{left:cx+'px',top:cy+'px'});
      live.anims.push(card.animate([
        {transform:'translate(-50%,-50%) scale(.3) rotate(-10deg)',opacity:0,easing:'ease-out'},
        {transform:'translate(-50%,-50%) scale(1.08) rotate(3deg)',opacity:1,offset:.12},
        {transform:'translate(-50%,-50%) scale(1) rotate(0deg)',opacity:1,offset:.26,easing:'ease-in'},
        {transform:`translate(calc(-50% + ${tx}px),calc(-50% + ${ty}px)) scale(.18)`,opacity:0,offset:.4},
        {transform:`translate(calc(-50% + ${tx}px),calc(-50% + ${ty}px)) scale(.18)`,opacity:0}],
        {duration:MOTION_MS,fill:'both'}));
      live.anims.push(caption.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:0,transform:'translateY(-8px)',offset:.33},{opacity:1,transform:'none',offset:.42},{opacity:1}],
        {duration:MOTION_MS,fill:'both'}));
      // 2. Both tiles light up while the rest of the island dims.
      live.anims.push(fx.querySelector('.swapDim').animate([{opacity:0},{opacity:0,offset:.18},{opacity:.5,offset:.3},{opacity:.5,offset:.86},{opacity:0}],{duration:MOTION_MS,fill:'both'}));
      fx.querySelectorAll('.swapRing').forEach(r=>live.anims.push(r.animate([
        {opacity:0,strokeWidth:.02},{opacity:0,offset:.2},{opacity:1,strokeWidth:.1,offset:.3},{opacity:.6,strokeWidth:.05,offset:.4},
        {opacity:1,strokeWidth:.09,offset:.84},{opacity:1,strokeWidth:.16,offset:.9},{opacity:0,strokeWidth:.05}],{duration:MOTION_MS,fill:'both'})));
      // 3. The real tokens: raised above the dimming, lifted, flown on crossing arcs, dropped with a glow.
      [[els[0],A,B],[els[1],B,A]].forEach(([el,from,to])=>{
        live.tokens.push({el,parent:el.parentNode,next:el.nextSibling});
        el.style.removeProperty('transform');
        board.append(el);
        const ox=to.x,oy=to.y+.08,lift=.18,c=arc(from,to,.9);
        el.style.transformBox='view-box';el.style.transformOrigin=`${ox}px ${oy}px`;
        const at=(x,y,k)=>({transform:`translate(${x-to.x}px,${y-to.y}px) scale(${k})`});
        const frames=[{...at(from.x,from.y,1),offset:0},{...at(from.x,from.y,1),offset:.36},{...at(from.x,from.y-lift,1.35),offset:.44}];
        for(let k=1;k<=10;k++) {
          const u=k/10,v=1-u;
          frames.push({...at(v*v*from.x+2*u*v*c.x+u*u*to.x,v*v*(from.y-lift)+2*u*v*(c.y-lift)+u*u*(to.y-lift),1.35+.12*Math.sin(Math.PI*u)),offset:.44+.36*u});
        }
        frames.push({...at(to.x,to.y,.9),offset:.86},{...at(to.x,to.y,1.07),offset:.92},{...at(to.x,to.y,1),offset:1});
        live.anims.push(el.animate(frames,{duration:MOTION_MS,fill:'both'}));
        const halo=document.createElementNS(SVGNS,'circle');
        halo.setAttribute('class','swapHalo');halo.setAttribute('cx',to.x);halo.setAttribute('cy',oy);halo.setAttribute('r','.46');
        fx.append(halo);
        live.anims.push(halo.animate([{opacity:0,transform:'scale(.8)'},{opacity:0,offset:.84},{opacity:.95,transform:'scale(1.1)',offset:.9},{opacity:0,transform:'scale(1.6)'}],
          {duration:MOTION_MS,fill:'both'}));
      });
    }
    const end=quiet?STATIC_MS:MOTION_MS;
    live.timer=setTimeout(finishMotion,end);
    live.capTimer=setTimeout(()=>{
      const el=caption;
      if(live?.caption!==el) return;
      if(reduced()) return dismiss();
      el.animate([{opacity:1},{opacity:0}],{duration:300}).onfinish=()=>{if(live?.caption===el) dismiss();};
    },quiet?STATIC_MS:MOTION_MS+LINGER_MS);
    return info;
  }
  return {detect,explain,effect,pickState,isFirstPick,status,boardMarkup,hold,play,dismiss,skip:finishMotion,TITLE};
})();
