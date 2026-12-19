import {cameraGesture} from './gesture.js';
import {canSpectate} from './activity.js';
// This module owns only the view preference, camera controls and renderer.
// A failed graphics import must leave the game's normal SVG fully usable.
import {preferences,style,chime,soundscape} from './harbor.js';
const svg=document.getElementById('board'), wrap=svg.parentElement;
import {insights} from './insights.js';
const inspect=insights(svg,()=>{if(isTile(seat))select(null)});
const canvas=document.createElement('canvas');
canvas.className='modelCanvas';
canvas.setAttribute('aria-hidden','true');
canvas.hidden=true;
// WebKit resolves a replaced element's percentage height against the
// padded board's content box. Give WebGL an unpadded, full-bleed parent.
const surface=document.createElement('div');
surface.className='modelSurface';
surface.append(canvas);
wrap.prepend(surface);
const css=document.createElement('link');
css.rel='stylesheet';
css.href=new URL('./view.css?v=touch2',import.meta.url);
const styled=new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject});
styled.catch(()=>{});
document.head.append(css);

const bar=document.createElement('div');
bar.id='boardCamera';
bar.innerHTML='<button type="button" class="switchView">2D</button><div hidden><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="Reset camera">⟲</button></div>';
document.getElementById('tools').append(bar);
const [toggle,plus,minus,home]=bar.querySelectorAll('button');
const controls=bar.lastElementChild;
const controller=document.body.classList.contains('phone');
const preference=controller?'hx-controller-view':'hexlands-board-view';
let districts,view,scene,loading,drag,blocked=false,wanted=!controller,active=false;
try{const saved=localStorage.getItem(preference);if(saved)wanted=saved==='3D'}catch{}
const picker=document.createElement('label');
picker.className='modelQuality';
picker.innerHTML='3D graphics <select><option value="0">Low</option><option value="1">Medium</option><option value="2">High</option><option value="3">Ultra</option><option value="4">Ultra+</option></select>';
const switchBoard=document.createElement('button');
switchBoard.type='button';
switchBoard.className='wide';
switchBoard.onclick=()=>toggle.click();
document.getElementById('graphicsPanel').append(switchBoard,picker);
const quality=picker.querySelector('select');
quality.value=location.pathname!=='/tv'&&matchMedia('(pointer: coarse)').matches?'1':'2';
try{
  const saved=localStorage.getItem('hexlands-detail');
  if(/^[0-4]$/.test(saved))quality.value=saved;
}catch{}
quality.onchange=()=>{
  try{localStorage.setItem('hexlands-detail',quality.value)}catch{}
  try{scene?.quality(+quality.value);sync(view)}catch(error){updateError(error)}
};
const hint=document.createElement('small');
hint.className='cameraHint';
hint.textContent='Drag to rotate · Pinch to zoom · Move two fingers to pan';
picker.after(hint);
const decorate=preferences(picker,key=>{
  if(!active||key==='dice')return;
  if(key!=='surface')scene?.restyle();
  sync(view);
});
const tours=document.createElement('div');
tours.className='hxTours';
picker.after(tours);
for(const [mode,title] of [['walk','Explore'],['orbit','Spectate'],['replay','3D time-lapse']]){
  const el=document.createElement('button');el.type='button';el.textContent=title;
  el.onclick=()=>{
    document.getElementById('tableMenu').close();
    resetFocus();
    scene.tour(mode);
  };
  tours.append(el);
}
function showTours(on){
  tours.hidden=!on||!canSpectate(+quality.value);
  const note=document.querySelector('.harborPrefs small');
  if(note)note.textContent=style.surface!=='ocean'?'Press H for roll odds. Weather is available on the ocean.':quality.value==='4'?'H for roll odds · Auto weather cycles through seasons. Enable sounds for spatial audio. Return with Esc.':'Press H for roll odds. Automatic weather and the day–night cycle require Medium graphics or higher.';
  tours.lastElementChild.hidden=quality.value!=='4'||view?.phase!=='over'||!view.chronicle?.frames?.length;
}
function mode(on){
  resetFocus();
  showTours(on);
  decorate(view,on);
  if(active!==on)svg.resetFocusFrame?.();
  picker.hidden=hint.hidden=!on;
  active=on;
  canvas.hidden=controls.hidden=!on;
  if(controller&&on){
    document.getElementById('game').classList.remove('zoomMap');
    document.getElementById('magnify').textContent='2×';
    wrap.scrollTo(0,0);
  }
  wrap.classList.toggle('modelBoard',on);
  toggle.textContent=on?'2D':'3D';
  switchBoard.textContent=toggle.title='Switch to '+toggle.textContent+' board';
  toggle.setAttribute('aria-label',toggle.title);
  if(!on){districts?.(false);inspect.sync(null);scene?.stop();drag?.clear()}
}
function fail(error){
  console.warn('3D board unavailable. Using standard board.',error);
  wanted=false;
  mode(false);
  toggle.title='3D needs WebGL 2 and the 3D files. Click to retry.';
  toggle.setAttribute('aria-label',toggle.title);
}
function updateError(error){
  if(!scene||scene.renderer.getContext().isContextLost())return fail(error);
  console.error('3D skipped board update',error);
}
export function sync(v,botMove=false){
  view=v;
  if(isTile(seat)||isTile(pendingSeat)||view?.board==null||svg.dataset.kind&&seat!==all)resetFocus();
  else if(!active&&seat!=null)vectorFocus(selection(seat));
  if(!wanted||!view?.board||loading)return;
  if(!scene){
    loading=Promise.all([styled,import('./scene.js?v=build1'),import('./districts.js')]).then(([,module,models])=>{
      scene=module.create(canvas,svg,fail,+quality.value,style,chime,soundscape);
      districts=models.districtViews(scene.renderer);
      loading=null;
      sync(view);
    }).catch(error=>{loading=null;fail(error)});
    return;
  }
  try{
    if(!active)mode(true);
    showTours(true);
    decorate(view,true);
    inspect.sync(view);
    scene.sync(view,botMove);
    districts?.(!!view.ck);
  }catch(error){updateError(error)}
}
toggle.onclick=()=>{
  wanted=!active;
  try{localStorage.setItem(preference,wanted?'3D':'2D')}catch{}
  if(wanted)sync(view);else mode(false);
};
plus.onclick=()=>scene.adjust(1.25);
minus.onclick=()=>scene.adjust(.8);
home.onclick=()=>scene.reset();
home.title='Reset view · Drag to rotate · Drag when zoomed to pan · Right-drag or Shift-drag to rotate';
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('Lost graphics context')});
canvas.addEventListener('webglcontextrestored',()=>{toggle.title='Switch to 3D board'});
const observer=new ResizeObserver(()=>{if(active)scene.layout()});
observer.observe(svg);
observer.observe(surface);
wrap.addEventListener('wheel',e=>{
  if(!active||e.ctrlKey)return;
  e.preventDefault();
  const rect=wrap.getBoundingClientRect();
  scene.adjust(Math.exp(-Math.sign(e.deltaY)*.13),e.clientX-rect.left-parseFloat(getComputedStyle(svg.parentElement).paddingLeft)-svg.clientWidth/2,
    e.clientY-rect.top-parseFloat(getComputedStyle(svg.parentElement).paddingTop)-svg.clientHeight/2);
},{passive:false});
wrap.addEventListener('pointerdown',e=>{
  const right=e.pointerType==='mouse'&&e.button===2;
  if(e.button!==0&&!right)return;
  if(e.isPrimary)blocked=false;
  if(!active)return;
  if(right)e.preventDefault();
  drag??=cameraGesture(wrap,scene);
  if(drag.down(e))blocked=true;
  else if(e.pointerType==='touch'&&svg.previews?.length&&svg.contains(e.target)){
    // Keep click delivery stable even if the tapped ghost is redrawn.
    svg.setPointerCapture(e.pointerId);
  }
});
// The SVG target can disappear in a state update before the drag threshold.
document.addEventListener('pointermove',e=>{
  if(active&&drag?.move(e)){
    blocked=true;
    if(press)resetFocus();
  }
},true);
for(const type of ['pointerup','pointercancel','lostpointercapture'])
  document.addEventListener(type,e=>drag?.end(e),true);
// The projected SVG and wrapper receive hits over the pointer-transparent canvas.
wrap.addEventListener('contextmenu',e=>{
  if(active&&(e.target===wrap||svg.contains(e.target)||surface.contains(e.target)))e.preventDefault();
});
wrap.addEventListener('click',e=>{
  if(blocked&&e.detail){e.stopPropagation();blocked=false}
},true);

// Keep the original SVG targets in place for clicks and card animations.
let seat=null,pendingSeat=null,timer,press,overlay;
const all=Symbol('all');
function selection(owner){
  if(owner==null)return null;
  return {owners:new Set(owner===all?[...view.players.keys(),null]:[owner]),tokens:owner===all};
}
function vectorFocus(group){
  const old=overlay;
  overlay=null;
  if(old){
    if(group)old.remove();
    else old.animate([{opacity:1},{opacity:0}],200).onfinish=()=>old.remove();
  }
  if(!group)return;
  overlay=document.createElementNS(svg.namespaceURI,'g');
  overlay.setAttribute('class','pieceLift');
  overlay.innerHTML='<rect x="-50" y="-50" width="100" height="100" fill="black" opacity=".68"/>';
  for(const piece of svg.children){
    if(piece.classList.contains('biomeTint')){
      if(group.tokens){
        const tint=piece.cloneNode();
        tint.setAttribute('opacity','.32');
        tint.setAttribute('aria-hidden','true');
        overlay.append(tint);
      }
      continue;
    }
    if(piece.hasAttribute('data-token')){
      if(!group.tokens)continue;
    }else if(piece.hasAttribute('data-seat')){
      if(!group.owners.has(+piece.dataset.seat))continue;
    }else if(!group.owners.has(null)||!piece.matches('[data-slide],[data-piece^="merchant"],:has(> [data-piece^="claim-"])'))continue;
    const copy=piece.cloneNode(true);
    for(const el of [copy,...copy.querySelectorAll('*')]){
      for(const key of Object.keys(el.dataset))delete el.dataset[key];
    }
    overlay.append(copy);
  }
  svg.append(overlay);
  if(!old)overlay.animate([{opacity:0},{opacity:1}],200);
}
// A tile shares the focus gesture and is mutually exclusive with seat/eye focus.
const isTile=value=>value!=null&&typeof value==='object';
function lightTile(h){
  for(const el of svg.querySelectorAll('.tokenLit'))el.classList.remove('tokenLit');
  if(active){
    scene.lightTile(h);
    inspect.token(h);
  }
  if(!h)return;
  const i=view.board.hexes.indexOf(h);
  svg.querySelector(`[data-token="${i}"]`)?.classList.add('tokenLit');
  if(active)return;
  svg.querySelector(`[data-yield="${i}"]`)?.classList.add('tokenLit');
  for(const el of svg.querySelectorAll('[data-corner],[data-border]')){
    if(h.verts.includes(+el.dataset.corner)||h.edges.includes(+el.dataset.border))el.classList.add('tokenLit');
  }
}
function select(owner){
  clearTimeout(timer);
  pendingSeat=owner;
  if(owner===seat)return;
  const tile=isTile(owner);
  if(tile||isTile(seat))lightTile(tile?owner:null);
  seat=owner;
  svg.classList.toggle('revealSymbols',owner===all);
  markOwner(owner);
  const group=tile?null:selection(owner);
  if(active)scene.highlight(group);
  else vectorFocus(group);
}
function clearPress(){
  clearTimeout(press?.timer);
  press=null;
}
function resetFocus(){
  markOwner(null);
  if(held.has('toggle'))setPinned(false);
  held.clear();
  eye.classList.remove('revealing');
  clearPress();
  select(null);
}
// Placement keeps the legal targets active and suppresses the dimming
// effect. Still expose the hovered player's symbols in that mode.
let markedOwner=null;
function markOwner(owner){
  const next=typeof owner==='number'?owner:null;
  if(next===markedOwner)return;
  markedOwner=next;
  for(const mark of svg.querySelectorAll('[data-mark]')){
    mark.classList.toggle('hoverMark',+mark.dataset.seat===next);
  }
}
function hit(e){
  const token=e.target.closest('[data-token]');
  if(token&&!inspect.heat())return view?.board?.hexes[token.dataset.token]??null;
  if(active)return scene.pick(e.clientX,e.clientY);
  const id=e.target.closest('[data-seat]')?.dataset.seat;
  return id==null?null:+id;
}
function hover(owner){
  if(seat===all||owner===pendingSeat)return;
  clearTimeout(timer);
  if(isTile(owner)||isTile(seat))return select(owner);
  pendingSeat=owner;
  timer=setTimeout(()=>select(owner),owner==null?115:75);
}
wrap.addEventListener('pointermove',e=>{
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>=6)resetFocus();
  if(e.pointerType==='touch'||!e.isPrimary||e.buttons||drag?.active())return;
  if(svg.dataset.kind)return markOwner(hit(e));
  hover(hit(e));
});
wrap.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){markOwner(null);hover(null)}});
document.addEventListener('pointerdown',e=>{
  clearPress();
  if(eye.contains(e.target)||seat===all)return;
  if(e.pointerType!=='touch'||!e.isPrimary||!wrap.contains(e.target))return select(null);
  if(svg.dataset.kind)return select(null);
  press={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{
    const owner=hit(e);
    if(owner==null)return select(null);
    select(owner===seat?null:owner);
    blocked=true;
  },400)};
},true);
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,clearPress,true);
const eye=document.getElementById('revealEye');
eye.hidden=false;
const held=new Set();
function reveal(input,on){
  if(on)held.add(input);
  else if(!held.delete(input))return;
  eye.classList.toggle('revealing',held.size>0);
  if(held.size)select(all);
  else if(seat===all)select(null);
}
// A click or shortcut pins the same preview that hover and hold show temporarily.
eye.setAttribute('aria-pressed','false');
function setPinned(on){
  eye.setAttribute('aria-pressed',String(on));
  eye.dispatchEvent(new CustomEvent('focusmodechange',{detail:on}));
}
eye.addEventListener('click',()=>{
  if(held.has('toggle'))return resetFocus();
  reveal('toggle',true);
  setPinned(true);
});
eye.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')reveal('hover',true)});
eye.addEventListener('pointerleave',e=>reveal(e.pointerType==='mouse'?'hover':e.pointerId,false));
eye.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse')return;
  eye.setPointerCapture(e.pointerId);
  reveal(e.pointerId,true);
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])
  eye.addEventListener(type,e=>reveal(e.pointerId,false));
eye.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
eye.addEventListener('contextmenu',e=>e.preventDefault());
for(const type of ['keydown','keyup'])eye.addEventListener(type,e=>{
  if(e.key!==' '&&e.key!=='Enter')return;
  e.preventDefault();
  reveal(e.key,type==='keydown');
});
eye.addEventListener('blur',()=>{reveal(' ',false);reveal('Enter',false)});
window.addEventListener('blur',()=>{drag?.clear();resetFocus()});
mode(false);

svg.pickPreview=e=>active?scene.pickPreview(e.clientX,e.clientY):e.target.closest('[data-spot]')?.dataset.spot;
svg.modelPick=e=>active&&svg.previews?.length?svg.pickPreview(e):null;
function hoverPreview(e){
  if(active&&e.pointerType!=='touch'&&!drag?.active())svg.style.cursor=svg.dataset.kind!=='setupSettlement'&&svg.modelPick(e)?'pointer':'';
}
wrap.addEventListener('pointermove',hoverPreview);
wrap.addEventListener('pointerdown',hoverPreview);
wrap.addEventListener('pointerleave',hoverPreview);
svg.metroShot=(change,still)=>active?scene.metroShot(change,still):undefined;
