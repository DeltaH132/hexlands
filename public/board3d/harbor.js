import {finishCanvas} from './finishes.js';
// Local presentation preferences only. No game actions or network messages.
export const style={surface:'ocean',dice:'classic',sky:'cycle',weather:'auto',camera:true,trim:'classic'};
let context,effects,master,surfGain;
function stored(key){try{return localStorage.getItem('hx-harbor-'+key)}catch{}}
function save(key,value){try{localStorage.setItem('hx-harbor-'+key,value)}catch{}}
export function preferences(picker,refresh){
  const box=document.createElement('div');
  const looks=document.createElement('div');
  looks.className='harborPrefs hxLooks';
  looks.innerHTML=`<strong>Appearance</strong>
    <div class="hxSample" aria-hidden="true">
      <svg viewBox="0 0 72 64" width="64" height="56">
        <path fill="#593929" d="M36 3 68 19V47L36 63 4 47V19Z"/>
        <path fill="#729457" stroke="#f6ca7d" stroke-width="3" d="M36 3 66 18V41L36 56 6 41V18Z"/>
        <path fill="#ffdfaa" d="M20 25H50V42H20Z"/>
        <path fill="#773c2a" d="M31 42V32Q36 25 41 32V42Z"/>
        <path fill="currentColor" stroke="#593929" d="M17 26 26 10 35 26ZM37 26 46 10 55 26Z"/>
        <path stroke="currentColor" stroke-width="4" d="M19 43H52"/>
      </svg>
      ${window.TableDice.face(5)}${window.TableDice.face(3)}
    </div>
    <label>Surface<select name="surface"><option value="ocean">Ocean</option><option value="walnut">Walnut tabletop</option><option value="maple">Maple tabletop</option><option value="ebony">Ebony tabletop</option><option value="felt">Emerald felt</option></select></label>
    <label>Dice<select name="dice"><option value="classic">Classic</option><option value="onyx">Onyx & gold</option><option value="cobalt">Blue porcelain</option><option value="jade">Jade & ivory</option><option value="plum">Plum & pearl</option></select></label>
    <label>3D pieces<select name="trim"><option value="classic">Classic</option><option value="royal">Royal brass</option><option value="jade">Jade fleet</option><option value="amethyst">Amethyst</option><option value="copper">Copper</option></select></label>`;
  box.className='harborPrefs';
  box.innerHTML=`<label>Light<select name="sky"><option value="cycle">Day & night</option><option value="day">Day</option><option value="dusk">Sunset</option><option value="night">Moonlight</option></select></label>
    <label>Weather<select name="weather"><option value="auto">Passing showers</option><option value="clear">Clear</option><option value="mist">Sea mist</option><option value="rain">Rain</option><option value="autumn">Autumn</option><option value="snow">Winter</option></select></label>
    <small>Press H for roll odds. Weather and lighting use Medium graphics or higher.</small>
    <label><input type="checkbox" name="camera"> Cinematic camera</label>`;
  const trimLabel=looks.querySelector('[name=trim]').parentElement;
  picker.after(looks,box);
  function paint(){
    const body=document.body;
    box.querySelector('[name=weather]').parentElement.hidden=style.surface!=='ocean';
    body.dataset.diceSkin=style.dice;
    body.dataset.harbor=box.hidden?'':style.trim;
    if(body.dataset.surface===style.surface)return;
    const tile=finishCanvas(style.surface);
    if(tile)body.style.setProperty('--hx-finish','url('+tile.toDataURL('image/jpeg',.94)+')');
    else body.style.removeProperty('--hx-finish');
    body.dataset.surface=style.surface;
  }
  for(const group of [looks,box])for(const el of group.querySelectorAll('select,input')){
    const key=el.name, value=stored(key);
    if(el.type==='checkbox') el.checked=style[key]=value==null?style[key]:value==='true';
    else if([...el.options].some(o=>o.value===value&&!o.disabled))el.value=style[key]=value;
    el.onchange=()=>{
      style[key]=el.type==='checkbox'?el.checked:el.value;
      save(key,style[key]);paint();syncAudio(!box.hidden);refresh(key);
    };
  }
  let wasActive=false;
  return (v,on)=>{
    trimLabel.hidden=box.hidden=!on;
    paint();
    if(on!==wasActive){wasActive=on;syncAudio(on);}
  };
}
function syncAudio(active){
  const playing=active&&window.GameAudio.unlocked&&!document.hidden;
  if(!playing){if(context?.state==='running')context.suspend().catch(()=>{});return}
  if(/^\/play\/?$/.test(location.pathname)||!window.AudioContext)return;
  if(!context){
    context=new AudioContext();
    master=window.GameAudio.route(context,'Ambience',.15);
    effects=window.GameAudio.route(context,'Effects',.15);
    const surf=context.createBuffer(2,context.sampleRate*6,context.sampleRate);
    for(let i=0;i<2;i++){
      const a=surf.getChannelData(i);
      for(let j=0;j<a.length;j++)a[j]=(2*Math.random()-1)*(.16+.39*Math.sin(j*Math.PI*2/a.length)**2);
    }
    const source=context.createBufferSource(),filter=context.createBiquadFilter();
    source.buffer=surf;source.loop=true;filter.frequency.value=680;
    surfGain=context.createGain();
    source.connect(filter).connect(surfGain).connect(master);source.start();
  }
  surfGain.gain.value=style.surface==='ocean'?1:0;
  context.resume().catch(()=>{});
}
const awake=()=>syncAudio(!!document.querySelector('#game:not(.hidden) .modelBoard'));
for(const event of ['pointerdown','keydown','click','touchend'])document.addEventListener(event,awake);
document.addEventListener('visibilitychange',awake);
new MutationObserver(awake).observe(document.getElementById('game'),{attributes:true,attributeFilter:['class']});
export function chime(ship){
  if(context?.state!=='running')return;
  for(const [j,hz] of (ship?[392,587]:[176,264,352]).entries()){
    const t=context.currentTime+j*.105,osc=context.createOscillator(),g=context.createGain();
    osc.type=ship?'sine':'triangle';osc.frequency.value=hz;
    g.gain.setValueAtTime(.44,t);g.gain.exponentialRampToValueAtTime(.001,t+.32);
    osc.connect(g).connect(effects);osc.start(t);osc.stop(t+.34);
  }
}

// Short procedural calls with screen-relative stereo and distance rolloff.
let nextCall=0;
export function soundscape(camera,view,rain){
  if(context?.state!=='running'||!context.createStereoPanner)return;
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
