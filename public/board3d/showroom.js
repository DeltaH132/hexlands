import * as G from './three.js';
import {Model,billow} from './models.js';
import {houseModel,roadModel,shipModel,watchModel} from './civilizations.js';

function plinth(){
  const m=new Model();
  for(const [y,r,h,color] of [[-.27,1.62,.15,0x352337],[-.181,1.61,.034,0xefb958],[-.12,1.58,.097,0x184157],[-.051,1.55,.048,0x20929b]])
    m.drum(color,0,y,0,r,h,r,48);
  for(let i=0;i<48;i++){
    const a=i*2.399,r=1.09+.41*Math.sin(i*3.79);
    m.box(i%2?0x53c2bb:0x95e2cf,r*Math.sin(a),-.025,r*Math.cos(a),.103,.007,.014,a);
  }
  for(const [x,z,r] of [[0,-.53,.86],[-.73,.03,.62],[.65,.04,.72],[0,.22,.52]]){
    m.drum(0xd09458,x,.029,z,r,.126,r*.94,8);
    m.drum(0x89aa5c,x,.099,z,r*.95,.05,r*.9,8);
  }
  for(const [x,z,h] of [[-1.13,.04,.36],[-1.07,.23,.25],[.96,-.34,.44],[1.12,-.19,.3],[-.55,-.75,.51],[.61,-.75,.36],[-.28,.4,.22]]){
    m.drum(0x63381d,x,.19,z,.027,.17);
    for(let i=0;i<3;i++)m.drum([0x154e42,0x256448,0x3b8352][i],x,.21+i*h*.24,z,h*(.37-.061*i),h*.61,.003,7);
  }
  return m.mesh();
}

function stage(canvas){
  const renderer=new G.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new G.Scene(),camera=new G.OrthographicCamera(-2,2,1.4,-1.4,.1,20);
  camera.position.set(0,3.65,6);camera.lookAt(0,.36,0);
  const sun=new G.DirectionalLight(0xffe0ad,2.25);
  sun.position.set(-3,6,4);
  const base=plinth(),models=new G.Group();
  base.add(models);
  scene.add(base,sun,new G.HemisphereLight(0xfff6ed,0xffcbba,1.63));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let frame,drag,boat,metro=false,angle=-.12,auto=!motion.matches;
  function draw(t=0){
    cancelAnimationFrame(frame);
    base.rotation.y=angle;
    if(boat&&!motion.matches){
      boat.rotation.z=.025*Math.sin(t*.002);
      billow(boat,t*.001);
    }
    renderer.render(scene,camera);
    if(auto){angle+=.0026;frame=requestAnimationFrame(draw)}
  }
  function size(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const k=Math.max(1.78/w,(metro?1.64:1.45)/h);
    Object.assign(camera,{left:-w*k,right:w*k,top:h*k,bottom:-h*k});
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);draw();
  }
  const observer=new ResizeObserver(size);
  observer.observe(canvas);
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX;auto=false};
  canvas.onpointermove=e=>{
    if(drag==null)return;
    angle+=(e.clientX-drag)*.013;drag=e.clientX;draw();
  };
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){auto=false;angle+=e.key==='ArrowLeft'?-.28:.28;draw()}
  };
  function clear(){
    for(const obj of models.children)obj.geometry.dispose();
    models.clear();
  }
  return {
    show({buildings,roads,ships},tier){
      clear();
      metro=tier==='metro';
      let trim='classic';
      try{trim=localStorage.getItem('hx-harbor-trim')||trim}catch{}
      const c=0xc93236;
      function place(o,x,y,z,scale=1,yaw=0){
        o.position.set(x,y,z);o.scale.setScalar(scale);o.rotation.y=yaw;models.add(o);
      }
      place(houseModel(buildings,c,{type:tier==='settlement'?tier:'city',metro:tier==='metro'?'Science':false},2,trim,true),0,.122,-.48,1.23);
      place(houseModel(buildings,c,{type:'settlement'},1,trim,true),-.775,.12,.016,1.23,.21);
      place(watchModel(buildings,c,{rank:2,active:true}),.787,.121,.014,1,-.27);
      place(roadModel(roads,c,3),.075,.117,.19,1);
      boat=shipModel(ships,c,trim);
      place(boat,-.49,-.025,1.075,.93,-.14);
      size();
    },
    spin(){auto=!auto;draw();return auto},
    dispose(){observer.disconnect();cancelAnimationFrame(frame);clear();base.geometry.dispose();renderer.dispose();renderer.forceContextLoss()}
  };
}

export function openCollection(){
  const {packs,current}=window.wardrobe;
  // Locked sets (a server with accounts) can be previewed; equipping one asks to sign in.
  const account=window.account, locked=id=>!!account?.packLocked(id);
  const anyLocked=Object.keys(packs).some(locked);
  const note=!anyLocked?'All sets unlocked':account.state.signedIn?'🔒 sets are not unlocked on this account':'Preview any set · Sign in to equip 🔒 sets';
  const dialog=document.createElement('dialog');
  dialog.id='hxCollection';
  dialog.setAttribute('aria-labelledby','hxTitle');
  const options=Object.entries(packs).map(([key,label])=>`<option value="${key}">${locked(key)?'🔒 ':''}${label}</option>`).join('');
  dialog.innerHTML=`<link rel="stylesheet" href="board3d/showroom.css">
    <div class="hxHeading"><h2 id="hxTitle">Collection</h2><button aria-label="Close">×</button></div>
    <div class="hxStage"><canvas tabindex="0" aria-label="3D preview. Drag or use arrow keys to rotate."></canvas>
      <button class="hxSpin">Pause</button><span>Drag to rotate</span></div>
    <nav class="hxTiers segments" role="radiogroup" aria-label="Building preview">
      <button role="radio" value="settlement" aria-checked="false">Settlement</button>
      <button role="radio" value="city" aria-checked="true">City</button>
      <button role="radio" value="metro" aria-checked="false">Metropolis</button>
    </nav>
    <div class="hxChoices"><label>Full set<select name="pack"><option value="" disabled>Custom mix</option>${options}</select></label>
    ${Object.keys(current).map(key=>`<label>${key[0].toUpperCase()+key.slice(1)}<select name="${key}">${options}</select></label>`).join('')}</div>
    <small>${note} · 3D only<br>Online players see your set. Pass & play shares one set.</small>
    <div class="hxActions"><button>Reset to Classic</button><button class="primary">Equip set</button></div>`;
  document.body.append(dialog);
  dialog.showModal();
  const canvas=dialog.querySelector('canvas'),spin=dialog.querySelector('.hxSpin');
  let preview,tier='city',draft={...current};
  try{preview=stage(canvas)}catch{
    dialog.querySelector('.hxStage').textContent='3D preview requires WebGL 2. You can still equip a set.';
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)spin.textContent='Rotate';
  spin.onclick=()=>spin.textContent=preview.spin()?'Pause':'Rotate';
  const selects=dialog.querySelectorAll('select');
  function update(){
    for(const el of selects)el.value=el.name==='pack'?(new Set(Object.values(draft)).size===1?draft.roads:''):draft[el.name];
    preview?.show(draft,tier);
  }
  for(const el of selects)el.onchange=()=>{
    if(el.name==='pack')for(const k in draft)draft[k]=el.value;
    else draft[el.name]=el.value;
    update();
  };
  window.BerrySegments.init(dialog.querySelector('.hxTiers'));
  const tiers=dialog.querySelectorAll('.hxTiers button');
  for(const b of tiers)b.onclick=()=>{
    tier=b.value;
    window.BerrySegments.select(b);
    update();
  };
  dialog.querySelector('.hxHeading button').onclick=()=>dialog.close();
  const [reset,equip]=dialog.querySelectorAll('.hxActions button');
  function save(){
    if(Object.values(draft).some(locked)){
      if(!account.state.signedIn) return account.signIn({collection:true});
      dialog.querySelector('small').textContent='🔒 That set is not unlocked on this account.';
      return;
    }
    const stored=window.wardrobe.save(draft);
    const name=new Set(Object.values(draft)).size===1?packs[draft.roads]:'Custom';
    document.getElementById('collection').title=name+(stored?'':' · This tab only');
    dialog.close();
  }
  reset.onclick=()=>{for(const key in draft)draft[key]='classic';save()};
  equip.onclick=save;
  dialog.onclose=()=>{preview?.dispose();dialog.remove()};
  update();
}
