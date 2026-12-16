// Local presentation preferences only. No game actions or network messages.
export const style={sky:'cycle',weather:'auto',camera:true,trim:'classic',audio:false};
let context,master;
function stored(key){try{return localStorage.getItem('hx-harbor-'+key)}catch{}}
function save(key,value){try{localStorage.setItem('hx-harbor-'+key,value)}catch{}}
export function preferences(picker,refresh){
  const box=document.createElement('div');
  box.className='harborPrefs';
  box.innerHTML=`<label>Light<select name="sky"><option value="cycle">Day & night</option><option value="day">Day</option><option value="dusk">Sunset</option><option value="night">Moonlight</option></select></label>
    <label>Weather<select name="weather"><option value="auto">Passing showers</option><option value="clear">Clear</option><option value="mist">Sea mist</option><option value="rain">Rain</option><option value="autumn">Autumn</option><option value="snow">Winter</option></select></label>
    <label>Table style<select name="trim"><option value="classic">Classic</option><option value="royal">Royal brass</option><option value="jade">Jade fleet</option></select></label>
    <small>Press H for roll odds. Weather and lighting use Medium graphics or higher.</small>
    <label><input type="checkbox" name="camera"> Cinematic camera</label>
    <label><input type="checkbox" name="audio"> Sea & construction sounds</label>`;
  picker.after(box);
  const choices=box.querySelector('[name=trim]');
  function unlock(){
    const n=Number(stored('completed'))||0;
    for(const [i,text] of [[1,'Royal brass'],[2,'Jade fleet']]){
      const locked=n<i;
      choices.options[i].disabled=locked;
      choices.options[i].textContent=text+(locked?' · finish '+i+' game'+(i>1?'s':''):'');
    }
  }
  unlock();
  for(const el of box.querySelectorAll('select,input')){
    const key=el.name, value=stored(key);
    if(el.type==='checkbox') el.checked=style[key]=value==null?style[key]:value==='true';
    else if([...el.options].some(o=>o.value===value&&!o.disabled))el.value=style[key]=value;
    el.onchange=()=>{
      style[key]=el.type==='checkbox'?el.checked:el.value;
      save(key,style[key]);syncAudio(true);refresh();
    };
  }
  let seen;
  return (v,on)=>{
    box.hidden=!on;
    document.body.dataset.harbor=on?style.trim:'';
    if(!on)syncAudio(false);
    if(v?.phase==='over' && on && seen!==v){
      seen=v;
      const id=[v.seq,v.winner,v.board.hexes.map(h=>h.num).join('.')].join('/');
      if(stored('last')!==id){save('last',id);save('completed',(+stored('completed')||0)+1);unlock()}
    }
  };
}
function syncAudio(active){
  const playing=active&&style.audio&&!document.hidden;
  if(!playing){if(context?.state==='running')context.suspend().catch(()=>{});return}
  if(!window.AudioContext)return;
  if(!context){
    context=new AudioContext();
    master=context.createGain();master.gain.value=.15;master.connect(context.destination);
    const surf=context.createBuffer(2,context.sampleRate*6,context.sampleRate);
    for(let i=0;i<2;i++){
      const a=surf.getChannelData(i);
      for(let j=0;j<a.length;j++)a[j]=(2*Math.random()-1)*(.16+.39*Math.sin(j*Math.PI*2/a.length)**2);
    }
    const source=context.createBufferSource(),filter=context.createBiquadFilter();
    source.buffer=surf;source.loop=true;filter.frequency.value=680;
    source.connect(filter).connect(master);source.start();
  }
  context.resume().catch(()=>{});
}
const awake=()=>syncAudio(!!document.querySelector('#game:not(.hidden) .modelBoard'));
document.addEventListener('pointerdown',awake);
document.addEventListener('visibilitychange',awake);
new MutationObserver(awake).observe(document.getElementById('game'),{attributes:true,attributeFilter:['class']});
export function chime(ship){
  if(!style.audio||context?.state!=='running')return;
  for(const [j,hz] of (ship?[392,587]:[176,264,352]).entries()){
    const t=context.currentTime+j*.105,osc=context.createOscillator(),g=context.createGain();
    osc.type=ship?'sine':'triangle';osc.frequency.value=hz;
    g.gain.setValueAtTime(.44,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);
    osc.connect(g).connect(master);osc.start(t);osc.stop(t+.34);
  }
}

// Short procedural calls with screen-relative stereo and distance rolloff.
let nextCall=0;
export function soundscape(camera,view,rain){
  if(!style.audio||context?.state!=='running'||!context.createStereoPanner)return;
  const now=context.currentTime;
  if(now<nextCall)return;
  nextCall=now+1.15+Math.random()*1.95;
  const places=[];
  function source(p,kind){
    const q=camera.position.clone().set(p.x,.2,p.y).project(camera);
    if(q.z< -1||q.z>1||Math.abs(q.x)>1.15||Math.abs(q.y)>1.15)return;
    const distance=camera.isOrthographicCamera?(camera.right-camera.left)*(.21+Math.hypot(q.x,q.y)):camera.position.distanceTo({x:p.x,y:0,z:p.y});
    places.push({kind,pan:Math.max(-1,Math.min(1,q.x)),gain:Math.min(1.2,2.7/(.75+distance))});
  }
  for(const h of view.board.hexes)if(h.res==='wood')source(h,'bird');
  for(const p of view.board.ports)source(p,'pier');
  for(const k of Object.keys(view.buildings))source(view.board.vertices[k],'market');
  if(!places.length)return;
  places.sort((a,b)=>b.gain-a.gain);
  const {kind,pan,gain}=places[Math.floor(Math.random()*Math.min(places.length,3))];
  const thunder=rain>.6&&Math.random()<.3;
  for(let j=0;j<(thunder?5:kind==='market'?8:3);j++){
    const osc=context.createOscillator(),g=context.createGain(),side=context.createStereoPanner();
    const t=now+j*.117,span=thunder?1.61:kind==='pier'? .66:.13+Math.random()*.12;
    const hz=thunder?55+Math.random()*48:kind==='bird'?1910+Math.random()*780:kind==='pier'?362:125+Math.random()*135;
    osc.type=kind==='market'?'triangle':'sine';
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(hz*(thunder? .41:kind==='bird'?1.38:kind==='pier'? .73:.92),t+span);
    side.pan.value=pan;
    g.gain.setValueAtTime(.0001,t);
    g.gain.exponentialRampToValueAtTime((thunder? .18:kind==='bird'? .053:.085)*gain,t+.036);
    g.gain.exponentialRampToValueAtTime(.0001,t+span);
    osc.connect(g).connect(side).connect(master);osc.start(t);osc.stop(t+span+.02);
  }
}
