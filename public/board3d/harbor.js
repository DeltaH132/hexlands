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
