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

  let context,fade,source,active=false,playing=false,timer;
  function sync(){
    const on=active&&!document.hidden;
    if(!context)return;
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
  async function load(){
    const themes=await (await fetch('audio/themes.json')).json();
    const probe=document.createElement('audio');
    for(const {type,url} of themes){
      if(!probe.canPlayType(type))continue;
      try{
        const data=await (await fetch(url)).arrayBuffer();
        const buffer=await context.decodeAudioData(data);
        source=context.createBufferSource();
        source.buffer=buffer;
        source.loop=true;
        fade=context.createGain();
        fade.gain.value=0;
        source.connect(fade).connect(route(context,'Music'));
        source.start();
        if(!active||document.hidden)context.suspend().catch(()=>{});
        sync();
        return;
      }catch{}
    }
  }
  function unlock(){
    if(!window.AudioContext)return;
    try{
      if(!context){
        context=new AudioContext();
        load().catch(()=>{});
      }
      if(context.state!=='running'&&(!source||active))context.resume().catch(()=>{});
    }catch{}
  }
  for(const event of ['pointerdown','touchend','click','keydown'])
    document.addEventListener(event,unlock,true);
  document.addEventListener('visibilitychange',sync);
  window.GameAudio={route,get unlocked(){return !!context},play(on){active=on;sync()}};
})();
