import {ambience,chopGroup,pickSheep,sheepClips} from './ambience.js';
import {finishCanvas} from './finishes.js';
// Local presentation preferences only. No game actions or network messages.
export const style={surface:'ocean',dice:'classic',sky:'cycle',weather:'auto',camera:true,trim:'classic'};
let context,effects,master,surf,timer,frame;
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
  if(!playing){
    clearInterval(timer);timer=null;
    context?.suspend().catch(()=>{});
    return;
  }
  if(/^\/play\/?$/.test(location.pathname)||!window.AudioContext)return;
  if(!context){
    context=new AudioContext();
    const out=window.GameAudio.route(context,'Ambience',.225);
    if(context.createDynamicsCompressor){
      const comp=context.createDynamicsCompressor();
      comp.threshold.value=-14;
      comp.knee.value=12;
      comp.ratio.value=4;
      comp.attack.value=.005;
      comp.release.value=.15;
      comp.connect(out);
      master=comp;
    }else master=out;
    effects=window.GameAudio.route(context,'Effects',.15);
    surf=context.createBuffer(2,context.sampleRate*6,context.sampleRate);
    for(let i=0;i<2;i++){
      const a=surf.getChannelData(i);
      for(let j=0;j<a.length;j++)a[j]=(2*Math.random()-1)*(.16+.39*Math.sin(j*Math.PI*2/a.length)**2);
    }
  }
  // Low detail and reduced motion can stop drawing entirely between inputs.
  timer??=setInterval(mix,160);
  context.resume().catch(()=>{});
}
const awake=()=>syncAudio(!!document.querySelector('#game:not(.hidden) .modelBoard'));
for(const event of ['pointerdown','keydown','click','touchend'])document.addEventListener(event,awake);
document.addEventListener('visibilitychange',awake);
new MutationObserver(awake).observe(document.getElementById('game'),{attributes:true,attributeFilter:['class']});
export function chime(kind){
  if(context?.state!=='running')return;
  playOnce(kind,effects,1,0,.74);
}

async function playOnce(name,bus,level,pan,rate=1){
  const buffer=await window.GameAudio.sample(context,name);
  if(!buffer||context.state!=='running'||document.hidden||!timer)return;
  const source=context.createBufferSource(),gain=context.createGain(),side=context.createStereoPanner();
  source.buffer=buffer;
  source.playbackRate.value=rate;
  gain.gain.value=level;
  side.pan.value=pan;
  source.connect(gain).connect(side).connect(bus);
  source.start();
}

async function playChops(level,pan,chops){
  const buffer=await window.GameAudio.sample(context,'chop');
  if(!buffer||context.state!=='running'||document.hidden||!timer)return;
  const start=context.currentTime;
  for(const {offset,rate} of chops){
    const source=context.createBufferSource(),gain=context.createGain(),side=context.createStereoPanner();
    source.buffer=buffer;
    source.playbackRate.value=rate;
    gain.gain.value=level;
    side.pan.value=pan;
    source.connect(gain).connect(side).connect(master);
    source.start(start+offset);
  }
}

const loops=new Map();
let nextCall=0,nextSheep=0,nextChop=0,lastSheep=-1;
export function soundscape(camera,view,rain,zoom=1,night=0){
  frame={camera,view,rain,zoom,night};
}

async function startLoop(name){
  const voice={};
  loops.set(name,voice);
  const buffer=name==='surf'?surf:await window.GameAudio.sample(context,name);
  if(!buffer||loops.get(name)!==voice)return;
  const source=context.createBufferSource(),gain=context.createGain(),side=context.createStereoPanner();
  source.buffer=buffer;
  source.loop=true;
  gain.gain.value=0;
  if(name==='surf'){
    const filter=context.createBiquadFilter();
    filter.frequency.value=680;
    source.connect(filter).connect(gain);
  }else source.connect(gain);
  gain.connect(side).connect(master);
  source.start(0,Math.random()*buffer.duration);
  Object.assign(voice,{source,gain,side});
}

const levels={leaves:.56,mine:.38,kiln:.15,fire:.64,surf:1,crowd:.44,sails:.48};
function mix(){
  if(!frame||context.state!=='running'||!context.createStereoPanner)return;
  const {wanted,calls}=ambience(frame,style.surface==='ocean');
  const now=context.currentTime;
  // Let outgoing loops finish their short fades before reusing their slots.
  let retiring=0;
  for(const [name,voice] of loops)if(!wanted.has(name)){
    voice.gain?.gain.setTargetAtTime(0,now,.025);
    voice.source?.stop(now+.13);
    loops.delete(name);
    retiring++;
  }
  for(const [name,{pan,gain}] of wanted){
    if(!loops.has(name)&&loops.size+retiring>=Math.max(3,wanted.size))continue;
    if(!loops.has(name))startLoop(name);
    const voice=loops.get(name);
    voice.gain?.gain.setTargetAtTime(levels[name]*gain,now,.12);
    voice.side?.pan.setTargetAtTime(pan,now,.09);
  }
  const sheepCalls=calls.filter(p=>p.call==='sheep');
  const chopCalls=calls.filter(p=>p.call==='chop');
  const otherCalls=calls.filter(p=>p.call!=='sheep'&&p.call!=='chop');
  if(now>=nextSheep&&sheepCalls.length){
    nextSheep=now+3+Math.random()*4;
    const {pan,gain}=sheepCalls[Math.floor(Math.random()*sheepCalls.length)];
    lastSheep=pickSheep(lastSheep,sheepClips.length);
    playOnce(sheepClips[lastSheep],master,gain*.5,pan,.94+Math.random()*.12);
  }
  if(now>=nextChop&&chopCalls.length){
    const {pan,gain}=chopCalls[Math.floor(Math.random()*chopCalls.length)];
    const {chops,nextDelay}=chopGroup();
    nextChop=now+nextDelay;
    playChops(gain*.5,pan,chops);
  }
  if(now<nextCall||!otherCalls.length)return;
  nextCall=now+4+Math.random()*6;
  const {call,pan,gain}=otherCalls[Math.floor(Math.random()*otherCalls.length)];
  const thunder=frame.rain>.6&&Math.random()<.3;
  if(!thunder){
    if(call==="bird"){
      playOnce(call,master,gain*.38*(1-.8*frame.night),pan,.95+Math.random()*.1);
      return;
    }
    playOnce(call,master,gain*(call==='strike' ? .23 : .5),pan,.94+Math.random()*.12);
    return;
  }
  const osc=context.createOscillator(),g=context.createGain(),side=context.createStereoPanner();
  const hz=55+Math.random()*48,span=1.61;
  osc.frequency.setValueAtTime(hz,now);
  osc.frequency.exponentialRampToValueAtTime(hz*.41,now+span);
  side.pan.value=pan;
  g.gain.setValueAtTime(.0001,now);
  g.gain.exponentialRampToValueAtTime(.18*gain,now+.036);
  g.gain.exponentialRampToValueAtTime(.0001,now+span);
  osc.connect(g).connect(side).connect(master);osc.start();osc.stop(now+span+.02);
}
