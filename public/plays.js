// Each scene is a small illustration in a 180 × 74 stage. Board effects
// use the same event, so they survive intervening redraws and fast turns.
window.ProgressPlays=(()=>{
  const tone={Science:'#20694f',Trade:'#98501d',Politics:'#305894'};
  const gold='#ffcd60',cream='#fff2cd',ink='#25344a',red='#d55440';
  const path=(d,fill=cream,stroke=ink)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>`;
  const at=(x,y,body,motion='')=>`<g transform="translate(${x} ${y})"><g data-motion="${motion}">${body}</g></g>`;
  const text=(str,size=17,color=cream)=>`<text text-anchor="middle" y="5" fill="${color}" font-family="Georgia" font-weight="bold" font-size="${size}">${str}</text>`;
  const disc=(fill,r=16)=>`<circle r="${r}" fill="${fill}" stroke="${ink}" stroke-width="2"/>`;
  const card=(fill=gold)=>path('M-12-17H12V17H-12Z',fill)+path('M0-10L7 0 0 10-7 0Z',cream);
  const knight=path('M-16 16L-10 7-6 1-12 5-17 0-8-14-8-21 1-16Q15-12 11 7L16 16Z')+path('M-6-9h3v2h-3Z',ink);
  const crown=path('M-19-10L-9-3 0-16 9-3 19-10 14 9H-14Z',gold);
  const house=path('M-19 15V-3L-4-16 10-3V15Z',cream)+path('M-5 15V3H3V15',ink);
  const tower=path('M-11 14V-11H-14V-20H-6V-15H2V-20H12V-11H9V14Z',gold);
  const road=path('M-25 4L21-13 25-4-21 13Z',gold);
  const star=path('M0-13L4-3 15 0 4 4 0 15-4 4-15 0-4-3Z',gold);
  const sail=path('M-27 4H28Q24 15 15 17H-15Q-24 14-27 4Z','#b9773c')+path('M0 4V-27',ink,ink)+path('M-14-22Q0-25 14-22Q18-10 14 1Q0-1-14 1Q-18-10-14-22Z')+path('M0-27L10-24 0-21Z',gold);
  const arrow=path('M-19-3H6V-10L20 0 6 10V3H-19Z',gold);
  const bandit=`<g transform="translate(-13 -5)">${window.CardFace?.bandit||''}</g>`;
  const token=n=>disc(cream)+text(n,19,ink);
  const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const motions={
    drop:['translateY(-40px)','translateY(3px)','none'],
    rise:['translateY(40px)','translateY(-3px)','none'],
    spin:['rotate(-250deg) scale(.4)','rotate(12deg)','none'],
    grow:['scale(.05)','scale(1.15)','none'],
    hammer:['rotate(45deg)','rotate(-24deg)','rotate(20deg)','rotate(-24deg)'],
    leave:['none','translate(35px,-10px) rotate(25deg)','translate(57px,60px) rotate(90deg)'],
    left:['translateX(75px)','translateY(-14px) translateX(38px)','none'],
    right:['translateX(-75px)','translateY(14px) translateX(-38px)','none'],
    scan:['translateX(-40px)','translateX(40px)','none'],
    sail:['translateX(-57px) rotate(-8deg)','translateY(-6px) rotate(8deg)','none'],
    blink:['scale(.7)','scale(1.3)','none'],
    stamp:['scale(2.8) rotate(20deg)','scale(.92)','none'],
    cut:['none','translateY(42px) rotate(15deg)'],
    draw:['scaleX(.01)','scaleX(1)']
  };
  function scene(e,stamp) {
    const goods=(x,y,r=e.item,m='grow')=>at(x,y,stamp(r,0,0,34),m);
    const plus=at(132,33,text('+1',26,gold),'stamp');
    switch(e.name) {
      case 'Alchemy': return e.dice.map((n,i)=>at(62+i*56,37,
        path('M-21-21H21V21H-21Z',i?red:cream)+text(n,26,i?cream:ink),i?'spin':'drop')).join('');
      case 'Crane': return at(59,39,path('M-5 29V-19H-21V-26H62V-19H5V29Z',gold)+path('M52-19V-4','none',cream))+
        at(111,47,e.target!=null?crown:tower,'rise')+at(145,24,text('−1'),'drop');
      case 'Engineering': return at(90,31,house)+repeat(7,i=>at(45+i%4*30+(i>3?15:0),59-(i>3?14:0),path('M-15-7H15V7H-15Z','#c6dae0'),'drop'));
      case 'Invention': return at(53,36,token(e.number),'spin')+at(94,36,arrow)+at(136,36,token('?'),'grow');
      case 'Irrigation': return repeat(3,i=>at(55+35*i,17,path('M0-11Q-15 9 0 9Q15 9 0-11Z','#85dfff'),'drop')+goods(55+35*i,51,'wheat','rise'));
      case 'Medicine': return at(46,41,house)+at(84,38,text('+',28),'spin')+at(126,38,house)+at(139,35,tower,'rise');
      case 'Mining': return goods(92,49,'ore','blink')+at(99,25,path('M-18 19L14-18M-6-19Q12-24 24 6L11-6Z',gold),'hammer')+at(58,39,star,'grow');
      case 'Road Building': return at(67,46,road,'draw')+at(113,29,road,'draw');
      case 'Smithing': return at(72,44,knight,'rise')+repeat(2,i=>at(110,45-i*18,path('M-14 5L0-5 14 5V13L0 3-14 13Z',gold),'rise'));
      case 'Printing': return at(71,45,path('M-20-18H20V20H-20Z')+text('VP',18,ink),'right')+at(71,14,path('M-27 5V-4H-5V-12H5V-4H27V5Z',gold),'drop')+plus;
      case 'Commercial Harbor': return at(50,38,card(),'left')+at(90,36,sail,'sail')+at(130,38,card('#80c6df'),'right');
      case 'Guild Dues': return at(55,38,disc(gold,22)+text('Ⅱ',21,ink),'stamp')+at(103,35,card(),'right')+at(126,42,card(),'right');
      case 'Merchant': return goods(64,40)+at(114,46,disc(gold,13),'left')+at(114,23,crown,'drop');
      case 'Merchant Fleet': return goods(34,39)+at(89,40,sail,'sail')+at(143,37,text('2:1',22),'grow');
      case 'Trade Monopoly': return repeat(3,i=>goods(47+i*43,33,e.item,['right','drop','left'][i]))+at(90,56,path('M-56-6H56L39 9H-39Z',gold),'rise');
      case 'Resource Monopoly': return at(91,38,path('M-30 17V-5L0-23 30-5V17Z',gold),'grow')+goods(72,43,e.item,'right')+goods(107,43,e.item,'left');
      case 'Diplomacy': return at(90,36,road,'leave')+at(90,38,path('M-15-15L15 15M-15 15L15-15','none',cream),'stamp');
      case 'Encouragement': return repeat(3,i=>at(50+i*40,47,knight,'rise')+at(50+i*40,16,text('!',19,gold),'blink'));
      case 'Espionage': return repeat(3,i=>at(64+26*i,34,card('#77a5cd'),i===2?'left':''))+at(87,32,disc('#b5ecff99',19)+path('M13 13L34 34 38 30 17 9Z',gold),'scan');
      case 'Intrigue': return at(53,39,arrow,'right')+at(93,36,knight,'leave');
      case 'Sabotage': return repeat(4,i=>at(43+i*31,32,card(i<2?gold:red),i<2?'':'cut'))+at(91,36,path('M0-31V31','none',cream),'drop');
      case 'Treason': return at(49,39,knight,'cut')+at(90,36,arrow)+at(132,38,knight,'rise');
      case 'Taxation': return at(68,25,bandit,'right')+at(116,36,card(),'left');
      case 'Constitution': return at(64,35,path('M-19-24H19V24H-19Z')+path('M-12-14H12M-12-6H12M-12 2H4','none'),'drop')+at(78,52,disc(red,11),'stamp')+plus;
      case 'Wedding': return at(73,36,disc(gold,20)+disc(ink,13),'right')+at(106,36,disc(gold,20)+disc(ink,13),'left')+at(90,20,star,'blink');
    }
  }
  function effects(layer,e,v,ui,reduced) {
    const board=ui.board, matrix=board.getScreenCTM();
    if(!matrix) return;
    const point=({x,y})=>new DOMPoint(x,y).matrixTransform(matrix);
    const site=(id,kind=e.kind)=>point((kind==='h'?v.board.hexes:v.board.vertices)[id]);
    const seat=p=>{
      const r=document.getElementById('players').querySelector(`[data-player="${p}"]`)?.getBoundingClientRect();
      if(r?.width && r.bottom>0 && r.top<innerHeight) return {x:r.left+r.width/2,y:r.top+r.height/2};
      return {x:innerWidth*(p+.5)/v.players.length,y:40};
    };
    function mark(pos,html,cls='') {
      const el=document.createElement('div');
      el.className='playMark '+cls;
      el.innerHTML=html;
      el.style.left=pos.x+'px'; el.style.top=pos.y+'px';
      layer.append(el);
      return el;
    }
    const svg=body=>`<svg viewBox="-30 -33 60 70">${body}</svg>`;
    function move(a,b,html,delay=0,style='') {
      const el=mark(b,html,style);
      if(reduced) return;
      const dx=a.x-b.x, dy=a.y-b.y;
      el.animate([{transform:`translate(${dx}px,${dy}px) scale(.7)`,opacity:0},
        {opacity:1,offset:.14},{transform:`translate(${dx*.52}px,${dy*.5+(Math.min(a.y,b.y)<85?46:-32)}px) scale(1.25) rotate(-9deg)`,offset:.52},
        {transform:'none',opacity:1,offset:.9},{transform:'scale(.35)',opacity:0}],{duration:940,delay,fill:'both'});
    }
    function fly(from,to,item,count=1,delay=0) {
      const art=ui.resources.includes(item)
        ?ui.icon(item):svg(card());
      for(let i=0;i<count;i++) move(from,to,art,delay+110*i,'parcel');
    }
    function ring(b,shape) {
      const el=mark(b,shape?svg(shape):'','halo');
      if(!reduced) el.animate([{transform:'scale(.55)',opacity:0},{transform:'scale(1.2)',opacity:1},{transform:'none'}],{duration:560,iterations:2});
    }
    const owner=seat(e.p);
    if(e.gifts?.length===0) ring(owner,token(0));
    if(e.gifts) for(const g of e.gifts) fly(seat(g.from),owner,e.item,g.count);
    if(e.sources) e.sources.forEach((h,i)=>{if(i*2<e.count)fly(site(h,'h'),owner,e.item,Math.min(2,e.count-i*2));});
    if(e.from!=null) {
      const a=seat(e.from), b=e.to==null?{x:innerWidth/2,y:innerHeight*.75}:seat(e.to);
      fly(a,b,e.item);
      if(e.swap) fly(b,a,e.back,1,290);
    }
    for(const p of e.peers||[]) ring(seat(p),e.name==='Wedding'?card():path('M-14-14L14 14M-14 14L14-14','none',red));
    if(e.peer!=null&&e.target==null) {
      const peer=seat(e.peer);
      if(e.name==='Commercial Harbor') move(owner,peer,svg(sail));
      else if(e.name==='Espionage') move(owner,peer,svg(disc('#87dafa',15)+path('M10 10L23 23 27 19 14 6Z',gold)));
      else ring(peer,e.name==='Treason'?knight:disc(gold,19)+text('Ⅱ',20,ink));
    }
    if(e.sites) for(const id of e.sites) ring(site(id,'v'),star);
    if(e.target!=null && e.name!=='Invention') {
      if(e.kind==='e') {
        const [a,b]=v.board.edges[e.target].v.map(i=>site(i,'v'));
        const el=mark({x:(a.x+b.x)/2,y:(a.y+b.y)/2},'','route');
        el.style.width=Math.hypot(a.x-b.x,a.y-b.y)+'px';
        el.style.rotate=Math.atan2(b.y-a.y,b.x-a.x)+'rad';
        if(!reduced) el.animate([{transform:'scaleX(.01)'},{transform:'scaleX(1)'}],
          {duration:820,direction:e.name==='Diplomacy'&&!e.follow?'reverse':'normal',fill:'both'});
      } else {
        const b=site(e.target);
        if(e.name==='Merchant'){b.x+=matrix.a*.49;b.y+=matrix.d*.28;}
        if(e.name==='Taxation'){b.x-=matrix.a*.52;b.y+=matrix.d*.12;}
        const shape={Medicine:tower,Engineering:path('M-24 5H24V18H-24Z','#bad7de'),Crane:crown,
          Smithing:path('M-15-3L0-18 15-3V8L0-6-15 8Z',gold),Merchant:disc(gold,13),Taxation:bandit}[e.name]||knight;
        ring(b);
        if(e.removed||e.name==='Intrigue'&&!e.follow) move(b,seat(e.peer),svg(shape));
        else move(e.start!=null?site(e.start):{x:b.x,y:b.y+(e.name==='Smithing'?50:-75)},b,svg(shape));
      }
    } else if(['Crane','Printing','Constitution','Merchant Fleet','Alchemy'].includes(e.name)) {
      move({x:innerWidth/2,y:innerHeight/2},owner,svg(e.item?sail:e.dice?token(e.dice[0]+e.dice[1]):e.name==='Crane'?tower:star));
    }
  }

  const queue=[];
  let active,timer,stage,seen,viewer,onIdle;
  function clear() {
    clearTimeout(timer);clearTimeout(stage);
    active?.remove();active=null;
  }
  function reset() {
    clear();queue.length=0;seen=viewer=onIdle=undefined;
  }
  function next() {
    clear();
    if(!queue.length) {
      const done=onIdle;
      onIdle=null;
      done?.();
      return;
    }
    const {e,v,ui}=queue.shift(), reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root=active=document.createElement('div');
    const actor=v.players[e.p];
    root.className='playLayer';
    root.style.setProperty('--track',tone[e.track]);
    root.innerHTML=`<section class="playReveal" role="status">
      <div class="playBy"><span></span> · ${e.track}</div>
      ${ui.art?.(e.name)?`<span class="playArt"><img src="${ui.art(e.name)}" alt="" draggable="false"></span>`:`<svg class="playScene" viewBox="0 0 180 74" aria-hidden="true">${scene(e,ui.stamp)}</svg>`}
      <strong></strong><div class="playRule"></div><div class="playResult"></div>
      <button type="button" aria-label="Skip card animation">Skip ×</button></section>`;
    const face=root.firstElementChild;
    face.querySelector('span').textContent=actor.name+(e.p===v.me?' (you)':'')+(e.points?' revealed':e.follow?'':' played');
    face.querySelector('strong').textContent=(typeof createCities==='function'&&createCities.cardName)?createCities.cardName(e.name):e.name;
    face.querySelector('.playRule').textContent=ui.cardText[e.name]||'Gain one permanent victory point.';
    face.querySelector('.playResult').textContent=e.result;
    face.querySelector('button').onclick=next;
    document.body.append(root);
    const players=document.getElementById('players').getBoundingClientRect();
    if(innerWidth<620) face.style.setProperty('--dock',players.bottom+6+'px');
    timer=setTimeout(next,e.follow?1580:3090);
    if(!reduced) {
      let index=0;
      for(const g of face.querySelectorAll('[data-motion]')) {
        const frames=motions[g.dataset.motion];
        if(frames) g.animate(frames.map(transform=>({transform})),{duration:810,delay:160+index++*62,fill:'both',easing:'ease-in-out'});
      }
      if(!e.follow) face.animate([{transform:'scale(.48) rotate(-8deg)',opacity:0},{transform:'scale(1.04)'},{transform:'none',opacity:1}],{duration:310});
    }
    const show=()=>{
      if(!reduced) face.classList.add('compact');
      effects(root,e,v,ui,reduced);
    };
    if(reduced||e.follow) show();
    else stage=setTimeout(show,1620);
  }
  // Separate cursor from renderTable: the dice animation advances previousView
  // before rendering, and multiple views can arrive while it runs.
  function sync(v,ui,paused) {
    if(!v?.ck||seen>v.seq) reset();
    if(!v?.ck) return;
    if(viewer!==v.me) {clear();queue.length=0;onIdle=null;}
    viewer=v.me;
    if(seen!=null) for(const event of v.events) {
      if(event.seq<=seen) continue;
      const e=event.play||event.drew?.points&&{...event.drew,result:'+1 VP'};
      if(e && !(e.follow&&e.name==='Invention')) queue.push({e,v,ui});
    }
    seen=v.seq;
    if(!paused&&!active) next();
  }
  function afterReveal(fn) {
    if(active) onIdle=fn;
    else fn();
  }
  return {sync,reset,afterReveal};
})();
