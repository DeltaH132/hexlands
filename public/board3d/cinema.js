import {horizon} from './fog.js';
import {spectator} from './spectate.js';
import * as G from './three.js';

// Only public post-game snapshots are accepted. Never run actions on a match.
export function snapshot(view,frame){
  const buildings={},roads={},ships={},units={};
  for(const [id,owner,tier] of frame.homes)
    buildings[id]={owner,type:tier===1?'settlement':'city',metro:tier===3};
  for(const [id,owner,water] of frame.routes){
    roads[id]=owner;
    if(water)ships[id]=owner;
  }
  for(const [id,owner,rank] of frame.units||[])units[id]={owner,rank};
  return {looks:view.looks,board:view.board,buildings,roads,robber:frame.robber,
    players:view.players.map(({color})=>({color,landings:[]})),
    sea:view.sea?{ships,pirate:frame.pirate}:null,ck:view.ck?{units,raids:1}:null};
}

export function cinema({mode,view,heat,canvas,scene,uniforms,pieces,objects,style,close,reduced}){
  const replay=mode==='replay',walk=mode==='walk',frames=replay?view.chronicle.frames:[];
  const dialog=document.createElement('dialog');
  dialog.className='hxCinema';
  dialog.setAttribute('aria-label',walk?'Explore board':replay?'Time-lapse':'Spectator camera');
  dialog.innerHTML='<section><b></b><button type="button">Return to board</button></section><footer></footer>';
  const label=dialog.querySelector('b'),footer=dialog.querySelector('footer');
  const parent=canvas.parentNode;
  document.body.append(dialog);dialog.prepend(canvas);
  dialog.querySelector('button').onclick=close;
  dialog.oncancel=e=>{e.preventDefault();close()};
  dialog.showModal();
  function restore(){parent.prepend(canvas);dialog.close();dialog.remove()}
  const camera=new G.PerspectiveCamera(51,1,.028,110);
  const fog={walking:{value:!replay}};
  for(const key of ['fogRadius','detail','weather','storm','mist','sunset','morning','lattice'])
    fog[key]=uniforms[key];
  const ocean=new G.Mesh(new G.PlaneGeometry(130,130,174,174),new G.ShaderMaterial({
    uniforms:{...fog,tableMap:uniforms.tableMap,tabletop:uniforms.tabletop,coast:uniforms.coast,span:uniforms.span,time:{value:0},night:{value:0}},
    vertexShader:`uniform bool tabletop;uniform float time;varying vec3 p;
      void main(){p=position;if(!tabletop)p.z=.023*sin(p.x*4.+time*2.)*cos(p.y*6.-time);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`${horizon}
      uniform float time,night,span;uniform sampler2D coast,tableMap;uniform bool tabletop;varying vec3 p;
      void main(){
        float dist=length(vec3(p.x,-.16,-p.y)-cameraPosition);
        float f=sin(25.*p.y+2.*time+sin(12.*p.x-time))+sin(43.*p.y-3.*time+sin(p.x*18.));
        vec3 c=mix(vec3(.014,.29,.32),vec3(.006,.075,.14),smoothstep(1.,12.,dist));
        float d=texture2D(coast,vec2(p.x,-p.y)/span+.5).r;
        float nearLand=1.-smoothstep(.15,.99,d);
        float foam=1.-smoothstep(.018,.105,abs(d-.34-.14*sin(time*2.+p.x*5.)-.05*f));
        c=mix(c,vec3(.02,.56,.54),nearLand*.63);
        c+=vec3(.73,.96,1.)*foam*(.57+.17*f);
        float shine=exp(-.26*abs(p.x+3.-p.y*.27));
        c+=vec3(1.,.7,.37)*shine*smoothstep(.55,2.,f);
        c+=.021*f+.26*smoothstep(1.75,2.,f);
        if(tabletop)c=texture2D(tableMap,p.xy*.092).rgb*(.33+.67*smoothstep(0.,.88,d));
        c=mix(c,vec3(.67,.81,.9),smoothstep(18.,42.,dist)*smoothstep(.48,.95,length(p.xy)/max(dist,.01)));
        if(!tabletop){
          float edge=length(p.xy)-fogRadius;
          if(!walking||edge<3.)c=seaFog(c,p.xy,time*.26,0.);
          if(walking&&edge>1.){
            vec3 ray=vec3(p.x,-.157+p.z,-p.y)-cameraPosition;
            c=mix(c,horizonFog(c,ray,time),smoothstep(1.,3.,edge));
          }
        }
        gl_FragColor=vec4(c*(1.-.66*night),1.);
        #include <colorspace_fragment>
      }`
  }));
  ocean.rotation.x=-Math.PI/2;ocean.position.y=uniforms.tabletop.value?-.205:-.157;
  const sky=new G.Mesh(new G.SphereGeometry(72,24,14),new G.ShaderMaterial({
    side:G.BackSide,depthWrite:false,uniforms:{...fog,tabletop:uniforms.tabletop,night:{value:0},time:{value:0}},
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`${horizon}
      uniform bool tabletop;varying vec3 dir;uniform float night,time;
      void main(){vec3 d=normalize(dir);float h=max(0.,d.y);
        vec3 c=mix(vec3(.67,.81,.9),vec3(.068,.35,.65),smoothstep(0.,.66,h));
        float glow=max(0.,dot(d,normalize(vec3(-.8,.35,-.5))));
        c+=vec3(1.,.66,.25)*(.44*pow(glow,11.)+1.6*pow(glow,840.));
        if(!tabletop&&walking){
          c=mix(vec3(.67,.81,.9),c,smoothstep(0.,.12,h));
          c=horizonFog(c,d,time);
        }
        vec3 dark=vec3(.014,.03,.093)+.17*pow(1.-h,7.);
        if(!tabletop&&walking)dark=mix(c*.34,dark,smoothstep(0.,.24,h));
        c=mix(c,dark,night);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  scene.add(ocean,sky);
  function backdrop(eye,time,night){
    sky.position.copy(eye.position);
    for(const obj of [ocean,sky]){
      obj.material.uniforms.time.value=time;obj.material.uniforms.night.value=night;
    }
    return eye;
  }
  function removeBackdrop(){
    for(const o of [ocean,sky]){scene.remove(o);o.geometry.dispose();o.material.dispose()}
  }
  if(!replay){
    const quality=document.querySelector('.modelQuality select');
    const picker=quality.cloneNode(true);
    picker.value=quality.value;picker.setAttribute('aria-label','3D graphics');
    picker.onchange=()=>{quality.value=picker.value;quality.onchange()};
    dialog.querySelector('section').insertBefore(picker,dialog.querySelector('button'));
  }
  if(mode==='orbit'){
    label.textContent='Spectator camera';
    const tour=spectator({view,canvas,dialog,button,reduced,heat,uniforms});
    let time=0;
    return {...tour,update(dt,night){return backdrop(tour.update(dt),time+=dt,night)},
      dispose(){tour.dispose();removeBackdrop();restore()}};
  }
  const radius=Math.max(...view.board.vertices.map(v=>Math.hypot(v.x,v.y)))+.6;
  const homes=Object.keys(view.buildings).sort((a,b)=>Number(view.buildings[b].owner===view.me)-Number(view.buildings[a].owner===view.me));
  const sites=homes.map(k=>view.board.vertices[k]);
  if(!sites.length)sites.push(view.board.ports[0]||view.board.vertices[0]);
  let advance,glide,site=0,yaw=0,pitch=-.16,drag,elapsed=0,paused=reduced,index=-1,progress=0;
  const keys=new Set(),group=new G.Group();
  scene.add(group);
  function enter(smooth=false){
    const {x,y}=sites[site],a=Math.atan2(x,y);
    const destination=new G.Vector3(x+1.37*Math.sin(a),.57,y+1.37*Math.cos(a));
    if(smooth&&!reduced){
      glide={from:camera.position.clone(),to:destination,yaw,pitch,angle:Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw)),f:0};
    }else{
      camera.position.copy(destination);yaw=a;pitch=-.16;
    }
  }
  function button(name,fn){
    const b=document.createElement('button');b.type='button';b.textContent=name;
    b.onclick=()=>fn(b);footer.append(b);return b;
  }
  function clear(){
    for(const o of [...group.children]){group.remove(o);o.geometry.dispose()}
  }
  function display(n){
    if(index===n)return;
    index=n;clear();
    const frame=frames[n];
    for(const obj of pieces(snapshot(view,frame),style.trim,3).values())group.add(obj);
    label.textContent='Turn '+frame.turn+' · '+(n+1)+' / '+frames.length;
  }
  if(walk){
    enter();label.textContent='Drag to look · WASD to walk';
    for(const [name,key] of [['←','a'],['↑','w'],['↓','s'],['→','d']]){
      const b=button(name,()=>{});
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(key)};
      b.onlostpointercapture=()=>keys.delete(key);
    }
    button('Next site',()=>{site=(site+1)%sites.length;enter(true)});
    dialog.onkeydown=e=>keys.add(e.key.toLowerCase());
    dialog.onkeyup=e=>keys.delete(e.key.toLowerCase());
    canvas.onpointerdown=e=>{glide=null;canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
    canvas.onlostpointercapture=()=>drag=null;
    canvas.onpointermove=e=>{
      if(!drag)return;
      yaw-=(e.clientX-drag[0])*.005;
      pitch=G.MathUtils.clamp(pitch-(e.clientY-drag[1])*.005,-1.32,1.13);
      drag=[e.clientX,e.clientY];
    };
  }else{
    label.textContent='Spectator camera';
    const toggle=button(paused?'Play':'Pause',b=>{
      if(replay&&progress>=frames.length-1)progress=0;
      paused=!paused;b.textContent=paused?'Play':'Pause';
    });
    if(replay){
      objects.forEach(o=>o.visible=false);
      const range=document.createElement('input');
      range.type='range';range.min=range.value=0;range.max=frames.length-1;
      range.setAttribute('aria-label','Replay frame');
      range.oninput=()=>{paused=true;toggle.textContent='Play';progress=+range.value};
      footer.append(range);
      advance=dt=>{
        if(!paused)progress=Math.min(frames.length-1,progress+dt*Math.max(2,frames.length/45));
        if(progress>=frames.length-1){paused=true;toggle.textContent='Restart'}
        range.value=Math.floor(progress);display(+range.value);
      };
    }
  }
  function update(dt,night){
    if(!paused)elapsed+=dt;
    camera.aspect=canvas.width/canvas.height;camera.updateProjectionMatrix();
    if(walk){
      if(!document.hasFocus())keys.clear();
      const z=Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
      const x=Number(keys.has('d'))-Number(keys.has('a'));
      yaw+=dt*1.7*(Number(keys.has('arrowleft'))-Number(keys.has('arrowright')));
      const p=camera.position;
      if(keys.size)glide=null;
      if(glide){
        glide.f=Math.min(1,glide.f+dt*.91);
        const f=G.MathUtils.smoothstep(glide.f,0,1);
        p.lerpVectors(glide.from,glide.to,f);
        p.y+=1.9*Math.sin(f*Math.PI);
        yaw=glide.yaw+f*glide.angle;pitch=lerp(glide.pitch,-.16,f)-.56*Math.sin(f*Math.PI);
        if(f>=1)glide=null;
      }
      p.x+=dt*(Math.cos(yaw)*x+Math.sin(yaw)*z);
      p.z+=dt*(Math.cos(yaw)*z-Math.sin(yaw)*x);
      const bound=Math.max(1,Math.hypot(p.x,p.z)/(radius+1.6));
      p.x/=bound;p.z/=bound;
      camera.rotation.set(pitch,yaw,0,'YXZ');
    }else{
      advance?.(dt);
      const a=.093*elapsed-.38;
      const orbit=Math.max(.29,Math.min(1,camera.aspect));
      const r=radius*2.56/orbit,h=.92;
      camera.position.set(Math.sin(a)*r*Math.cos(h),r*Math.sin(h)+.21,Math.cos(a)*r*Math.cos(h));
      camera.lookAt(0,.21,0);
    }
    return backdrop(camera,elapsed,night);
  }
  return {update,replay,spectate:false,dispose(){
    canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
    clear();scene.remove(group);
    removeBackdrop();
    objects.forEach(o=>o.visible=true);
    restore();
  }};
}
const lerp=(a,b,t)=>a+(b-a)*t;
