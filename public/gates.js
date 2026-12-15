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
  const rule=g=>`${g.track} gate · red ${g.red}: players with ${g.track} ${g.min}+ draw`;
  const bannerLine=g=>g?`<small class="gateLine ${g.track}">${gate}<span>${esc(rule(g))}</span></small>`:'';
  const ofSeq=view=>view.events.filter(e=>e.seq===view.seq);

  function outcome(r,g,drew,me) {
    if(r.level<g.min) return `<em class="miss">${g.track} ${r.level} · needed ${g.min}</em>`;
    if(drew?.empty) return '<em class="miss">Deck empty</em>';
    if(drew?.points) return `<em class="got"><i class="pc ${g.track}">${gate}</i>${esc(drew.name)} · +1 point</em>`;
    return `<em class="got"><i class="pc ${g.track}">${gate}</i>${r.p===me?'You drew '+esc(drew?.name||'a card'):'Drew a '+g.track+' card'}</em>`;
  }
  let hideT;
  // The summary may name a private card. Never carry it into another seat's turn.
  function dismiss() {
    clearTimeout(hideT);
    document.getElementById('gateNote')?.remove();
  }
  function reset() {
    dismiss();
    fresh.clear();
  }
  function note(view,g,draws,parent) {
    dismiss();
    const el=document.createElement('div');
    el.id='gateNote';el.className=g.track;el.setAttribute('role','status');
    el.innerHTML=`<div class="gateHead"><i class="pc ${g.track}">${gate}</i><b>${g.track} gate · red ${g.red}</b><span>${g.track} ${g.min}+ draws</span>
      <button type="button" aria-label="Close gate summary">✕</button></div>
      <ul>${g.results.map(r=>{
        const pl=view.players[r.p], drew=draws.find(d=>d.p===r.p);
        return `<li class="${r.level>=g.min?'yes':'no'}${r.p===view.me?' me':''}"><span class="dot" style="background:${pl.color}"></span>
          <b>${esc(pl.name)}${r.p===view.me?' <small>(you)</small>':''}</b>${outcome(r,g,drew,view.me)}</li>`;
      }).join('')}</ul>`;
    el.querySelector('button').onclick=dismiss;
    parent.append(el);
    hideT=setTimeout(()=>{
      if(reduced()) return el.remove();
      el.animate([{opacity:1},{opacity:0}],{duration:260}).onfinish=()=>el.remove();
    },7500);
    return el;
  }
  function centre(el) {
    const r=el.getBoundingClientRect();
    return [r.left+r.width/2,r.top+r.height/2];
  }
  // A face-down progress card of the track's colour flies from the board's centre.
  function fly(track,board,dest,big,done) {
    if(!dest || !dest.getClientRects().length) return done?.();
    // The middle of the island, in screen pixels (the board's viewBox is centred on 0,0).
    const m=board.getScreenCTM(), o=m?new DOMPoint(0,0).matrixTransform(m):null;
    const [sx,sy]=o?[o.x,o.y]:centre(board),[x,y]=centre(dest);
    const card=document.createElement('div');
    card.className='gateFly '+track+(big?' big':'');
    card.innerHTML=gate;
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
    if(g) note(view,g,draws,ui.game);
    const mine=draws.find(d=>d.p===me);
    if(mine?.name && !mine.points) fresh.set(me,[...freshFor(me),mine.name]);
    if(!reduced()) for(const d of draws) if(!d.empty) fly(d.track,ui.board,ui.dest(d.p),d.p===me);
    if(mine?.empty) return `The ${mine.track} deck is empty, so no card this time`;
    if(mine?.points) return `You drew ${mine.name} · +1 point`;
    if(mine) return `You drew a ${mine.track} progress card · ${mine.name}`;
    const r=g?.results.find(r=>r.p===me);
    if(r && r.level && r.level<g.min) return `${g.track} ${r.level}: needed ${g.min} for this gate`;
    return '';
  }
  // Log lines this module already explains, so the roll's gains toast can skip them.
  const covered=e=>!!(e.gate||e.drew);
  return {play,sync,clear,dismiss,reset,freshFor,bannerLine,covered,icon:gate};
})();
