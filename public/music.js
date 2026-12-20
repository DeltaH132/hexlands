// Each sound generator keeps its own context so hiding the sea never suspends effects.
(() => {
  function read(key){try{return localStorage.getItem(key)}catch{}}
  const channels={};
  function route(context,name,scale=1){
    const node=context.createGain(), channel=channels[name];
    node.connect(context.destination);
    node.gain.value=channel.level*scale;
    channel.nodes.push({node,scale});
    return node;
  }
  for(const [name,initial] of Object.entries({Music:50,Ambience:70,Effects:100})){
    const key='hx-volume-'+name, channel=channels[name]={nodes:[]};
    const row=document.createElement('div');
    row.innerHTML=`<label for="volume${name}">${name}</label>
      <input id="volume${name}" type="range" min="0" max="100">
      <output for="volume${name}"></output><button type="button" aria-label="Mute ${name}"></button>`;
    document.getElementById('volumes').append(row);
    const slider=row.querySelector('input'), button=row.querySelector('button');
    slider.value=read(key)??initial;
    let muted=(read(key+'-mute')??(name==='Ambience'&&read('hx-harbor-audio')==='false'?'true':'false'))==='true';
    function update(save){
      channel.level=muted?0:slider.valueAsNumber/100;
      row.querySelector('output').value=slider.value;
      button.textContent=muted?'Unmute':'Mute';
      button.setAttribute('aria-pressed',String(muted));
      for(const {node,scale} of channel.nodes)
        node.gain.setTargetAtTime(channel.level*scale,node.context.currentTime,.012);
      if(save)try{
        localStorage.setItem(key,slider.value);
        localStorage.setItem(key+'-mute',String(muted));
      }catch{}
    }
    slider.oninput=()=>{muted=false;update(true)};
    button.onclick=()=>{muted=!muted;update(true)};
    update(false);
  }

  // Share decoded mono samples across the board and the UI. Safari may
  // support WebM playback but reject its bytes in decodeAudioData.
  const samples=new Map();
  function sample(ctx,name){
    if(!samples.has(name))samples.set(name,(async()=>{
      for(const ext of ['webm','mp3']){
        try{
          const response=await fetch('audio/board/'+name+'.'+ext);
          if(response.ok)return await ctx.decodeAudioData(await response.arrayBuffer());
        }catch{}
      }
    })());
    return samples.get(name);
  }

  const toggle=document.createElement('label');
  toggle.innerHTML='<input type="checkbox"> UI sounds';
  document.getElementById('volumes').append(toggle);
  const enabled=toggle.querySelector('input');
  enabled.checked=read('hx-ui-sounds')!=='false';
  enabled.onchange=()=>{
    try{localStorage.setItem('hx-ui-sounds',String(enabled.checked))}catch{}
  };
  const hoverLabel=document.createElement('label');
  hoverLabel.innerHTML='<input type="checkbox"> Hover sounds';
  document.getElementById('volumes').append(hoverLabel);
  const hover=hoverLabel.querySelector('input');
  hover.checked=read('hx-hover')==='true';
  hover.onchange=()=>{
    try{localStorage.setItem('hx-hover',String(hover.checked))}catch{}
  };
  function ui(name){
    if(enabled.checked&&output&&!document.hidden)
      effect(name,name==='hover' ? .018 : .12,false,0,true);
  }
  document.addEventListener('click',event=>{
    if(active&&event.target.closest?.('button,[role="button"]'))ui('click');
  },true);
  let lastHover=0;
  document.addEventListener('pointerover',event=>{
    if(!active||!hover.checked||event.pointerType==='touch'||event.timeStamp-lastHover<120)return;
    const item=event.target.closest?.('button:enabled,[role="button"],[data-tile]');
    if(!item||item.contains(event.relatedTarget))return;
    lastHover=event.timeStamp;
    ui('hover');
  });
  if(window.MutationObserver)new MutationObserver(records=>{
    for(const dialog of new Set(records.map(r=>r.target)))
      if(active&&dialog.matches('dialog'))ui(dialog.open?'open':'close');
  }).observe(document,{subtree:true,attributes:true,attributeFilter:['open']});

  // Only compare consecutive live snapshots. A new socket starts with no baseline.
  function cue(before,view){
    if(view.spectator && before?.spectator){
      const sounds=view.players.map((_,me)=>cue({...before,spectator:false,me},{...view,spectator:false,me}));
      if(sounds.includes('bad'))return 'bad';
      if(sounds.includes('good'))return 'good';
      return;
    }
    const me=view.me;
    if(!before||me!==before.me||!Number.isInteger(me)||!view.players[me]||
       view.seq!==before.seq+1||before.phase==='over')return;
    const mine=view.players[me], old=before.players[me];
    const discard=v=>v.pending?.type==='discard'&&v.pending.need[me];
    const units=v=>Object.values(v.ck?.units||{}).filter(u=>u.owner===me).length;
    const hurt=view.events.some(e=>{
      if(e.seq!==view.seq)return false;
      if(e.steal?.from===me||e.monopoly&&mine.resCount<old.resCount)return true;
      const card=e.play;
      if(!card||card.p===me)return false;
      if(card.gifts?.some(g=>g.from===me&&g.count>0))return true;
      if(['Wedding','Sabotage'].includes(card.name))return card.peers?.includes(me);
      if(['Diplomacy','Guild Dues','Commercial Harbor'].includes(card.name))return card.peer===me;
      return card.name==='Espionage'&&card.from===me;
    });
    const pirate=view.sea?.pirate;
    const blocked=view.robber!==before.robber&&view.board.hexes[view.robber]?.verts.some(v=>view.buildings[v]?.owner===me);
    const raided=pirate!=null&&pirate!==before.sea?.pirate&&view.board.hexes[pirate].edges.some(e=>
      view.sea.ships[e]!=null&&view.roads[e]===me);
    const lostAward=['longestRoad','largestArmy'].some(k=>before[k]===me&&view[k]!==me);
    const pillaged=Object.entries(before.buildings).some(([v,b])=>b.owner===me&&
      (b.type==='city'&&view.buildings[v]?.type!=='city'||b.wall&&!view.buildings[v]?.wall));
    // A personal loss takes precedence over the rival's point announcement.
    if(hurt||blocked||raided||lostAward||pillaged||units(view)<units(before)||
       mine.vp<old.vp||discard(view)&&!discard(before))return 'bad';
    if(mine.vp>old.vp)return 'good';
    if(view.players.some((p,i)=>p.vp>before.players[i].vp))return 'other';
  }

  const clips={};
  let output;
  function prepare(ctx,bus){
    output=bus;
    for(const name of ['good','bad']){
      fetch('audio/sfx-'+name+'.mp3?v=1').then(r=>r.arrayBuffer())
        .then(data=>ctx.decodeAudioData(data)).then(buffer=>{clips[name]=buffer}).catch(()=>{});
    }
  }
  async function effect(name,level,dark=false,delay=0,isUI=false){
    if(!output||document.hidden)return;
    const ctx=output.context,buffer=await sample(ctx,name);
    if(!buffer||document.hidden||(isUI&&!enabled.checked)||ctx.state!=='running')return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;
    gain.gain.value=level;
    if(dark){
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';
      filter.frequency.value=1100;
      source.playbackRate.value=.76;
      source.connect(filter).connect(gain);
    }else source.connect(gain);
    gain.connect(output);
    source.start(ctx.currentTime+delay);
  }

  // Compare live board states independently of animations and graphics quality.
  function boardEffects(before,view){
    if(!before||view.seq<=before.seq||before.phase==='over')return;
    if(view.robber!=null&&view.robber!==before.robber)effect('robber',.27);
    if(view.sea?.pirate!=null&&view.sea.pirate!==before.sea?.pirate){
      effect('cannon',.25);
      effect('splash',.07);
    }
    if(view.ck?.raids>before.ck?.raids)effect('alarm',.23);
    if(before.phase==='main'&&before.current===before.me&&view.turnNo>before.turnNo)effect('end',.22);
    const gained=view.players?.[view.me]?.resCount-before.players?.[view.me]?.resCount;
    for(let i=0;i<Math.min(4,gained);i++)effect('card',.16,false,i*.115);
    for(const [id,b] of Object.entries(view.buildings)){
      const old=before.buildings[id];
      if(b.type==='city'&&old?.type!=='city')effect('stack',.15);
      if(!old&&b.type==='settlement')effect('smash',.18);
      if(b.wall&&!old?.wall)effect('hammer',.09);
      if(b.metro&&old?.metro!==b.metro){
        const lost=Object.values(before.buildings).some(home=>home.metro===b.metro&&home.owner===view.me);
        effect('metro',.22,lost);
      }
    }
    for(const [id,u] of Object.entries(view.ck?.units||{})){
      const old=before.ck?.units[id];
      if(old?.owner===u.owner&&u.rank>old.rank)effect('promote',.18);
    }
    // Moving a knight or ship changes its location without adding a piece.
    const count=pieces=>Object.keys(pieces||{}).length;
    if(count(view.ck?.units)>count(before.ck?.units))effect('hammer',.09);
    if(count(view.sea?.ships)>count(before.sea?.ships))effect('splash',.035);
    if(Object.keys(view.roads).some(id=>view.roads[id]!=null&&before.roads[id]==null&&view.sea?.ships[id]==null))
      effect('hammer',.09);
    if(before.phase==='main'&&before.turnNo===view.turnNo&&!before.rolled&&view.rolled&&view.dice)
      effect('dice'+Math.floor(Math.random()*4),.26);
  }

  // Keep the turn alert independent of the suspended music and board buses.
  let alertBus;
  async function chime(){
    if(!alertBus)return;
    const ctx=alertBus.context,buffer=await sample(ctx,'turn');
    if(!buffer)return;
    const node=ctx.createBufferSource();
    node.buffer=buffer;
    node.connect(alertBus);
    node.start();
  }
  function notify(before,view,listener=view.me){
    if(Number.isInteger(listener)&&before&&view.seq>before.seq&&view.phase!=='over'&&
       view.current===listener&&before.current!==view.current)chime();
    if(document.hidden||output?.context.state!=='running')return;
    boardEffects(before,view);
    const sound=cue(before,view);
    const buffer=clips[sound==='other'?'good':sound];
    if(!buffer)return;
    const ctx=output.context, sample=ctx.createBufferSource(), volume=ctx.createGain();
    sample.buffer=buffer;
    volume.gain.value=sound==='other'?0.55:1;
    sample.connect(volume).connect(output);
    sample.start();
  }

  let context,fade,source,active=false,playing=false,timer;
  function sync(){
    const on=active&&!document.hidden;
    if(!context)return;
    if(on&&enabled.checked)sample(context,'click');
    if(document.hidden)context.suspend().catch(()=>{});
    if(on&&context.state!=='running')context.resume().catch(()=>{});
    if(!source||on===playing)return;
    playing=on;
    clearTimeout(timer);
    const t=context.currentTime, gain=fade.gain;
    gain.cancelScheduledValues(t);
    gain.setValueAtTime(gain.value,t);
    gain.linearRampToValueAtTime(on?1:0,t+(on?2:.6));
    if(!on)timer=setTimeout(()=>context.suspend().catch(()=>{}),650);
  }
  // Skip short decoder padding and blend the opening into the tail once.
  // Repeat from just after the blended samples so the opening never doubles.
  function loopTheme(node,buffer){
    const rate=buffer.sampleRate, length=buffer.length;
    const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
    const limit=Math.min(Math.floor(rate*.08),Math.floor(length/4));
    const quiet=i=>channels.every(samples=>Math.abs(samples[i])<.0001);
    let first=0,end=length;
    while(first<limit&&quiet(first))first++;
    while(length-end<limit&&quiet(end-1))end--;
    const blend=Math.min(Math.round(rate*.012),Math.floor((end-first)/2));
    for(const samples of channels){
      for(let i=0;blend>1&&i<blend;i++){
        const mix=(1-Math.cos(Math.PI*i/(blend-1)))/2;
        samples[end-blend+i]=samples[end-blend+i]*(1-mix)+samples[first+i]*mix;
      }
    }
    node.buffer=buffer;
    node.loop=true;
    node.loopStart=(first+blend)/rate;
    node.loopEnd=end/rate;
    node.start(0,first/rate);
  }
  async function load(){
    const themes=await (await fetch('audio/themes.json')).json();
    const probe=document.createElement('audio');
    for(const {type,url} of themes){
      if(!probe.canPlayType(type))continue;
      try{
        const data=await (await fetch(url)).arrayBuffer();
        const buffer=await context.decodeAudioData(data);
        source=context.createBufferSource();
        fade=context.createGain();
        fade.gain.value=0;
        source.connect(fade).connect(route(context,'Music'));
        loopTheme(source,buffer);
        if(!active||document.hidden)context.suspend().catch(()=>{});
        sync();
        return;
      }catch{}
    }
  }
  function unlock(){
    if(/^\/play\/?$/.test(window.location?.pathname)||!window.AudioContext)return;
    try{
      if(!context){
        context=new AudioContext();
        load().catch(()=>{});
        alertBus=route(new AudioContext(),'Effects',.24);
      }
      if(alertBus?.context.state==='suspended')alertBus.context.resume().catch(()=>{});
      if(context.state!=='running'&&(!source||active))context.resume().catch(()=>{});
    }catch{}
  }
  for(const event of ['pointerdown','touchend','click','keydown'])
    document.addEventListener(event,unlock,true);
  document.addEventListener('visibilitychange',sync);
  window.GameAudio={ui,victory:()=>effect('win',.35),sample,route,cue,notify,prepare,get unlocked(){return !!context},play(on){active=on;sync()}};
})();
