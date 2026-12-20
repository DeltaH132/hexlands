import * as G from './three.js';
import {Model} from './models.js';

const stone=0xffdfab,trim=0xc58752,shadow=0x523534,dark=0x212d3c,gold=0xffbd37;
const colors={Science:0x139878,Trade:0xe36827,Politics:0x3367c9};
const tau=Math.PI*2;

function flag(m,x,y,z,c,s){
  m.drum(shadow,x,y+.16*s,z,.012*s,.35*s,.012*s,6);
  m.ball(gold,x,y+.35*s,z,.028*s,.028*s,.028*s);
  for(let i=0;i<4;i++)m.box(c,x+(.032+i*.06)*s,y+(.256-i*.011)*s,z+.023*s*Math.sin(i*2),.069*s,.115*s,.024*s,0,-.15);
}

// A knight occupies a vertex. One, two or three studs mark strength.
// Share the unlit beacon geometry across towers and board rebuilds.
const fire=new Model();
fire.ball(0xff8410,0,.083,0,.124,.103,.124);
fire.drum(0xff8410,0,.192,0,.113,.252,.002,8);
fire.ball(0xfff387,0,.071,0,.129,.069,.129);
fire.drum(0xffd43a,.065,.158,.045,.063,.19,.002,7);
fire.drum(0xffd43a,-.069,.14,-.046,.062,.16,.002,7);
const flame=fire.mesh().geometry,light=new G.MeshBasicMaterial({vertexColors:true});

export function outpost(color,{rank,active}){
  const m=new Model(),h=.09+.145*rank,metal=active?gold:0x82949f;
  m.drum(dark,0,.046,0,.224,.085,.217,8);
  m.drum(color,0,.11,0,.218,.064,.211,8);
  m.drum(metal,0,.143,0,.212,.016,.199,8);
  m.drum(rank===1?trim:stone,0,.14+h/2,0,.152,h,.128,8,Math.PI/8);
  for(let i=0;i<8;i++){
    const a=i*tau/8,x=Math.sin(a),z=Math.cos(a);
    m.box(i%2?shadow:color,.139*x,.144+h*.53,.139*z,.052,.103,.016,a);
    m.box(active?0xffca56:dark,.148*x,.152+h*.53,.148*z,.017,.066,.013,a);
    m.box(active?stone:0xb5b6ae,.134*x,.2+h,.134*z,.067,.076,.059,a);
  }
  m.drum(shadow,0,.133+h,0,.16,.04,.17,8);
  m.drum(color,0,.165+h,0,.171,.037,.171,8);
  m.box(shadow,0,.192,.153,.104,.114,.039);
  m.box(dark,0,.18,.175,.071,.083,.009);
  for(let i=0;i<rank;i++){
    const x=(i-(rank-1)/2)*.071;
    m.drum(dark,x,h+.191,0,.034,.025,.034,8);
    m.drum(active?0xffdc59:0xe7f1fc,x,h+.212,0,.026,.027,.026,8);
    m.ball(metal,x,.126,.211,.024,.024,.016);
  }
  if(rank>=2)m.drum(color,0,.22,0,.157,.045,.155,8);
  if(rank===3){
    m.drum(gold,0,.25,0,.16,.019,.16,8);
    flag(m,.138,h+.158,-.085,color,.78);
  }
  if(active)m.drum(dark,0,h+.237,0,.074,.062,.133,8);
  else m.box(color,0,.224+h,-.092,.117,.032,.039);
  const tower=m.mesh();
  if(active){
    const beacon=new G.Mesh(flame,light);
    beacon.position.y=h+.268;
    tower.add(beacon);
    tower.userData.beacon=beacon;
  }
  return tower;
}

// Separate meshes for each construction stage allow a translucent next step.
export function district(track,level,held,preview=true){
  const group=new G.Group(),roof=colors[track];
  function stage(n,build){
    if(n>level+Number(preview))return;
    const m=new Model();build(m);
    const mesh=m.mesh();mesh.userData.stage=n;
    if(n>level){
      mesh.material=new G.MeshBasicMaterial({color:0xb0efff,transparent:true,opacity:.24,
        depthWrite:false,side:G.FrontSide});
      mesh.userData.ghost=true;
    }
    group.add(mesh);
  }
  function turret(m,x,z,r,h){
    m.drum(stone,x,h/2,z,r,h,.93*r,10);
    for(const y of [.055,h-.065,h])m.drum(y===h?gold:trim,x,y,z,r*1.07,.041,r*1.07,10);
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      m.box(dark,x+.95*r*Math.sin(a),h*.65,z+.95*r*Math.cos(a),r*.29,.139,.022,a);
      m.box(0xffb747,x+r*Math.sin(a),h*.655,z+r*Math.cos(a),r*.14,.098,.015,a);
    }
    for(let j=0;j<4;j++)m.drum(roof,x,h+.052+j*.1,z,r*(1.39-.34*j),.119,r*(1.01-.33*j),10);
    m.ball(gold,x,h+.424,z,.042,.052,.042);
  }
  stage(0,m=>{
    m.drum(0x283343,0,-.135,0,1.02,.118,1.11,12);
    m.drum(0xc28540,0,-.071,0,1.11,.03,1.116,12);
    m.drum(0x538252,0,-.033,0,1.11,.067,1.074,12);
    for(let i=0;i<46;i++){
      const a=i*tau/46;
      m.box(i%2?0xd2b080:0xb59067,.991*Math.sin(a),.002,.991*Math.cos(a),.126,.045,.092,a);
    }
    for(const s of [-1,1])for(let j=0;j<4;j++){
      const x=s*(.8-.085*j),z=-.07-.194*j,h=.33+.093*((j+1)%3);
      m.drum(shadow,x,.094,z,.035,.19,.033,6);
      for(let i=0;i<3;i++)m.drum([0x104739,0x16705b,0x40985d][i],x,h*(.39+.22*i),z,.167-i*.029,h*.56,0,7);
    }
    for(let i=0;i<6;i++)m.box(0xdfbd88,0,.022,.298+.137*i,.324,.038,.125);
    // The founding hall remains visible until the central landmark is built.
    if(level<3){
      m.box(stone,0,.221,-.063,.661,.43,.51);
      for(const s of [-1,1]){
        if(track==='Trade'){
          m.box(roof,s*.193,.533,-.069,.487,.064,.65,0,-s*.59);
          for(let j=0;j<3;j++)m.box(j%2?stone:roof,s*(.06+j*.12),.406,.274,.12,.035,.196,0,0,.28);
        }
        m.box(shadow,s*.234,.24,.199,.105,.155,.021);
        m.box(gold,s*.234,.25,.212,.073,.104,.019);
      }
      m.box(shadow,0,.154,.206,.144,.283,.03);
      if(track==='Science'){
        m.drum(gold,0,.453,-.063,.411,.052,.413,14);
        m.ball(roof,0,.47,-.063,.398,.317,.398);
        m.drum(gold,0,.661,-.063,.324,.018,.324,14);
      }else if(track==='Politics'){
        m.drum(roof,0,.64,-.063,.57,.47,.027,4,Math.PI/4);
        m.drum(gold,0,.44,-.063,.57,.037,.57,4,Math.PI/4);
      }
      flag(m,0,track==='Trade'? .65:track==='Science'? .776:.867,-.07,roof,1.19);
    }
  });
  stage(1,m=>{
    for(const s of [-1,1]){
      for(let i=0;i<6;i++)m.box(trim,s*(.178+.099*i),.069,.643,.093,.132,.173);
      turret(m,s*.65,.326,.117,.305);
    }
  });
  stage(2,m=>{
    for(const s of [-1,1]){
      m.box(stone,s*.432,.206,.553,.541,.358,.137);
      m.box(trim,s*.432,.343,.553,.563,.047,.17);
      for(let i=0;i<5;i++)m.box(stone,s*(.191+.119*i),.416,.553,.077,.102,.139);
      m.box(roof,s*.423,.248,.633,.113,.193,.024);
      m.box(gold,s*.423,.252,.653,.052,.051,.019,0,.785);
    }
    m.box(shadow,0,.205,.548,.32,.404,.158);
    m.box(dark,0,.147,.648,.223,.298,.026);
    m.box(trim,0,.415,.555,.369,.075,.22);
  });
  stage(3,m=>{
    m.box(stone,0,.466,-.18,.782,.932,.635);
    for(const y of [.512,.919])m.box(trim,0,y,-.18,.867,.063,.718);
    for(let i=-2;i<=2;i++){
      m.box(dark,i*.147,.725,.148,.081,.221,.031);
      m.box(gold,i*.147,.723,.166,.042,.164,.018);
    }
    for(const side of [-1,1])for(let j=0;j<3;j++)m.box(dark,side*.393,.721,-.38+j*.19,.033,.189,.076);
    if(track==='Science'){
      m.drum(roof,0,.982,-.18,.486,.119,.453,16);
      m.ball(roof,0,1.048,-.18,.433,.416,.433);
      for(let j=0;j<4;j++)m.drum(gold,0,1.048+j*.116,-.18,.44*Math.sqrt(1-(j*.274)**2),.021,undefined,16);
      m.ball(gold,0,1.512,-.18,.071,.071,.071);
    }else if(track==='Trade'){
      for(let j=0;j<6;j++)m.box(roof,0,.98+.074*j,-.18,1.056-.093*j,.091,.882-.084*j);
      m.box(gold,0,1.424,-.18,.642,.032,.463);
      for(let j=-3;j<=3;j++)m.box(j%2?roof:stone,j*.126,.557,.231,.128,.049,.259,0,0,.25);
    }else{
      for(let j=0;j<5;j++)m.drum(roof,0,1+j*.118,-.18,.647-.127*j,.143,.495-.122*j,4,Math.PI/4);
      flag(m,0,1.55,-.18,roof,.86);
    }
  });
  stage(4,m=>{for(const s of [-1,1])turret(m,s*.582,-.016,.168,.947)});
  stage(5,m=>{
    for(const s of [-1,1]){
      flag(m,s*.582,1.39,-.016,gold,1);
      m.box(gold,s*.153,.21,.652,.043,.412,.048);
    }
    m.box(gold,0,.418,.651,.353,.054,.046);
    m.box(roof,0,.452,.676,.121,.121,.039,0,.785);
  });
  if(held)stage(0,m=>{
    m.drum(gold,0,1.967,0,.263,.079,.273,12);
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      m.drum(gold,.219*Math.sin(a),2.081,.219*Math.cos(a),.104,.187,.012,5);
    }
    m.ball(0xc93728,0,2,.266,.048,.056,.029);
  });
  return group;
}

// Render all six views through the board renderer. The SVG stays as
// the layout and flight anchor, so the original controls and hit areas survive.
export function districtViews(renderer){
  const panel=document.getElementById('myTracks'),dialog=document.getElementById('tracks');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const scene=new G.Scene(),camera=new G.OrthographicCamera(-1.18,1.18,1.3275,-1.3275,.1,16);
  const light=new G.DirectionalLight(0xffe0ac,3.12);
  light.position.set(-4,6,3);
  scene.add(light,new G.HemisphereLight(0xfffaff,0xd4a78b,1.61));
  camera.position.set(0,3.43,6);
  camera.lookAt(0,.76,0);
  const cache=new Map(),views=new Map();
  let frame,retry,enabled=false,delay=1000;
  const target=new G.WebGLRenderTarget(352,396,{samples:4,colorSpace:G.SRGBColorSpace});
  const pixels=new Uint8Array(352*396*4),imageData=new ImageData(352,396);
  const still=document.createElement('canvas');
  still.width=352;still.height=396;
  const ns='http://www.w3.org/2000/svg';
  // Read a dedicated target, never the composited board canvas.
  function draw(model,angle,canvas){
    const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    model.rotation.y=angle;
    scene.add(model);
    try{
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      renderer.render(scene,camera);
      pixels.fill(0);
      renderer.readRenderTargetPixels(target,0,0,352,396,pixels);
    }finally{
      scene.remove(model);
      renderer.setRenderTarget(previous);
      renderer.setClearAlpha(alpha);
    }
    if(!pixels.some((value,i)=>i%4===3&&value)){
      // Retry without multisampling if the driver failed to resolve the target.
      target.dispose();target.samples=0;
      throw Error('Empty district render target');
    }
    // WebGL rows start at the bottom.
    const stride=352*4;
    for(let y=0;y<396;y++)imageData.data.set(pixels.subarray(y*stride,(y+1)*stride),(395-y)*stride);
    canvas.getContext('2d').putImageData(imageData,0,0);
  }
  function release(model){
    for(const o of model.children){
      o.geometry.dispose();
      if(o.userData.ghost)o.material.dispose();
    }
  }
  function clear(){
    cancelAnimationFrame(frame);frame=0;
    for(const [sky,entry] of views){
      entry.canvas.remove();release(entry.model);
      sky.onpointermove=sky.onpointerleave=null;
    }
    views.clear();
  }
  function fallback(e){
    if(retry||!enabled)return;
    clear();
    if(delay===1000)console.warn('District models unavailable, retrying:',e);
    retry=setTimeout(()=>{retry=null;apply()},delay);
    delay=Math.min(30000,delay*2);
    for(const el of document.querySelectorAll('.district .hxModel'))el.remove();
  }
  function redraw(){
    frame=0;
    if(!enabled)return;
    try{
      for(const {model,canvas,angle} of views.values()){
        if(canvas.isConnected)draw(model,angle,canvas);
      }
    }catch(e){fallback(e)}
  }
  function apply(){
    if(!enabled||retry)return;
    try{
      for(const [sky,entry] of views)if(!sky.isConnected||(!dialog.open&&!entry.compact)||entry.key!==sky.querySelector(".hxModel")?.dataset.key){
        entry.canvas.remove();release(entry.model);views.delete(sky);
        sky.onpointermove=sky.onpointerleave=null;
      }
      const nodes=[...panel.querySelectorAll('.district')];
      if(dialog.open)nodes.push(...dialog.querySelectorAll('.ward .district'));
      for(const svg of nodes){
        const host=svg.closest('[data-ward],[data-district]');
        const track=host?.dataset.ward||host?.dataset.district;
        const ward=svg.closest('.ward');
        const level=Number(ward?.dataset.level??host?.querySelector('.mtLvl')?.textContent);
        const held=!!svg.querySelector('.diadem.held');
        if(!colors[track]||!Number.isFinite(level))continue;
        const key=[track,level,held].join('/');
        const angle={Science:-.36,Trade:.31,Politics:.39}[track];
        let image=svg.querySelector('.hxModel');
        if(image?.dataset.key!==key){
          if(!cache.has(key)){
            const model=district(track,level,held);
            try{
              draw(model,angle,still);
              const url=still.toDataURL();
              if(!url.startsWith('data:image/png'))throw Error('District PNG export failed');
              cache.set(key,url);
            }finally{release(model)}
          }
          if(!image){
            image=document.createElementNS(ns,'image');
            image.setAttribute('width','80');image.setAttribute('height','90');
            image.classList.add('hxModel');svg.append(image);
          }
          image.dataset.key=key;
          image.onerror=()=>{
            if(!image.isConnected)return;
            cache.delete(key);fallback(Error('District PNG failed to load'));
          };
          image.setAttribute('href',cache.get(key));
        }
        // The compact panel persists between upgrades while dialog nodes are replaced.
        const sky=ward?ward.querySelector('.sky'):host;
        const prior=views.get(sky);
        if(prior&&prior.key!==key){
          prior.canvas.remove();release(prior.model);views.delete(sky);
        }
        if(!sky||views.has(sky)||reduced.matches)continue;
        const entry={key,compact:!ward,canvas:document.createElement('canvas'),model:district(track,level,held),angle};
        const {canvas}=entry;
        canvas.width=352;canvas.height=396;canvas.className='hxDistrict';canvas.setAttribute('aria-hidden','true');
        views.set(sky,entry);
        sky.onpointermove=e=>{
          if(reduced.matches)return;
          const rect=svg.getBoundingClientRect();
          if(!ward){
            if(e.clientX<rect.left||e.clientX>rect.right||e.clientY>rect.bottom||e.clientY<rect.top){
              canvas.remove();return;
            }
            const box=sky.getBoundingClientRect();
            Object.assign(canvas.style,{width:rect.width+'px',height:rect.height+'px',
              top:(rect.top-box.top)+'px',left:(rect.left-box.left)+'px'});
          }
          entry.angle=angle+1.5*((e.clientX-rect.left)/rect.width-.5);
          if(!canvas.isConnected)sky.append(canvas);
          if(!frame)frame=requestAnimationFrame(redraw);
        };
        sky.onpointerleave=()=>{canvas.remove();entry.angle=angle};
      }
      // Flight copies are made synchronously by the client before observers run.
      const wards=dialog.querySelectorAll('.ward');
      for(const [i,copy] of dialog.querySelectorAll('.inFlight').entries()){
        const ward=wards[i];
        const img=ward?.querySelector('.hxModel');
        if(img&&!copy.querySelector('.hxModel'))copy.append(img.cloneNode(true));
      }
    }catch(e){fallback(e)}
  }
  const observer=new MutationObserver(apply);
  return on=>{
    if(!on){
      if(!enabled)return;
      enabled=false;observer.disconnect();clear();
      clearTimeout(retry);retry=null;delay=1000;
      for(const el of document.querySelectorAll('.district .hxModel'))el.remove();
      return;
    }
    if(!enabled){
      enabled=true;
      observer.observe(dialog,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
      observer.observe(panel,{subtree:true,childList:true});
    }
    apply();
  };
}

// Keep the shader light count constant across activations and board rebuilds.
export function beaconLighting(scene){
  const lights=[];
  let towers=[],homes=[],tier=0;
  function quality(level){
    const count=[0,0,3,4,10][level];
    while(lights.length>count)scene.remove(lights.pop());
    while(lights.length<count){
      const lamp=new G.PointLight(0xff9238,0,1.5,2);
      scene.add(lamp);
      lights.push(lamp);
    }
    tier=level;
    preparePools();
  }
  // One draw for tower tints and homes beyond the point-light budget.
  const plane=new G.PlaneGeometry(.84,.84);
  const glow=new G.Mesh(plane,new G.ShaderMaterial({
    uniforms:{darkness:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`uniform float darkness;attribute vec3 source;
      varying vec2 p;varying float strength;
      void main(){
        p=uv*2.-1.;
        bool home=source.z>0.;
        strength=home ? darkness*source.z : .19+.47*darkness;
        vec2 offset=position.xy*(home ? 1.+source.z : 1.+1.6*darkness);
        vec3 pos=vec3(source.x+offset.x,.046,source.y-offset.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`uniform float darkness;varying vec2 p;varying float strength;
      void main(){
        gl_FragColor=vec4(1.,.55,.15,strength*(1.-smoothstep(.05,1.,length(p))));
      }`
  }));
  glow.frustumCulled=false;
  glow.visible=false;
  scene.add(glow);
  let sources;
  function sync(objects){
    const pieces=Array.from(objects.values());
    towers=pieces.filter(o=>o.userData.beacon);
    homes=pieces.filter(o=>o.userData.home);
    preparePools();
  }
  function preparePools(){
    const count=(!lights.length?towers.length:0)+(tier?homes.length:0);
    glow.visible=!lights.length&&towers.length>0;
    if(!count)return;
    if(!sources||sources.count<count){
      glow.geometry.dispose();
      const geometry=new G.InstancedBufferGeometry().copy(plane);
      sources=new G.InstancedBufferAttribute(new Float32Array(3*Math.max(16,count)),3);
      geometry.setAttribute('source',sources);
      glow.geometry=geometry;
    }
    glow.geometry.instanceCount=lights.length?0:towers.length;
  }
  function update(eye,time,animate,darkness=0){
    glow.material.uniforms.darkness.value=darkness;
    // Unlit flame vertices already peak at red=1 in the sRGB board target.
    // Raise green and blue too so the core brightens toward yellow-white.
    light.color.setScalar(1+2.5*darkness);
    const distance=o=>o.position.distanceToSquared(eye.position);
    if(towers.length>lights.length&&lights.length){
      towers.sort((a,b)=>distance(a)-distance(b));
    }
    towers.forEach((o,i)=>{
      const fire=o.userData.beacon,{x,z}=o.position;
      const t=time*.012+x*5+z;
      const pulse=animate ? .14*Math.sin(t)+.08*Math.sin(2.7*t) : 0;
      fire.scale.y=1+pulse;
      fire.rotation.z=animate ? .14*Math.sin(t*.71) : 0;
      const y=o.position.y+fire.position.y+.11;
      if(!lights.length)sources.setXYZ(i,x,z,0);
      if(i<lights.length){
        // Move slightly toward the viewer so the visible wall receives light.
        lights[i].position.set(eye.position.x-x,0,eye.position.z-z)
          .setLength(.24).add(o.position);
        lights[i].position.y=y;
        // Inverse-square attenuation in hex-radius units. Leave room
        // for the vertical drop from the brazier to the road.
        lights[i].distance=1.5+.65*darkness;
        lights[i].intensity=(.68+5.6*darkness)*(1+pulse);
      }
    });
    // Towers keep priority. Reuse idle slots for warm light just outside
    // the front door, leaving the shader light count fixed across turns.
    let used=towers.length,pools=lights.length?0:towers.length;
    if(tier&&darkness>0){
      if(used<lights.length&&used+homes.length>lights.length)
        homes.sort((a,b)=>distance(a)-distance(b));
      for(const o of homes){
        const city=o.userData.home==='city',{x,y,z}=o.position;
        if(used<lights.length){
          const lamp=lights[used++];
          lamp.position.set(x-.11,y+.36,z+.42);
          lamp.distance=city?1.34:1.12;
          lamp.intensity=(city?1.55:1.08)*darkness;
        }else sources.setXYZ(pools++,x-.08,z+.23,city ? .55 : .4);
      }
    }
    glow.visible=pools>0;
    if(pools){
      glow.geometry.instanceCount=pools;
      sources.needsUpdate=true;
    }
    for(let i=used;i<lights.length;i++)lights[i].intensity=0;
  }
  return {quality,sync,update,get active(){return towers.length>0}};
}
