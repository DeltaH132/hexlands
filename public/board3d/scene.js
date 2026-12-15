import {sea} from './water.js?v=water4';
import {projectLabels} from './labels.js?v=round1';
import * as G from './three.js';
import {terrain} from './terrain.js?v=round1';
import {Model, building, vessel, figure, merchant, pennant} from './models.js';

// Screen deltas are positive to the right and down.
export function cameraDrag(x,y,zoom,orbit){
  if(zoom>1&&!orbit)return {dx:x,dy:y,yaw:0,tilt:0};
  return {dx:0,dy:0,yaw:-x*.007,tilt:-y*.006};
}

export function pieces(v){
  const pieces=new Map(), {vertices,edges,hexes}=v.board;
  const color=i=>v.players[i].color;
  function put(key,p,mesh,heading=0,height=.018){
    mesh.position.set(p.x,height,p.y);
    mesh.rotation.y=heading;
    pieces.set(key,mesh);
  }
  for(const [i,b] of Object.entries(v.buildings))
    put('home'+i+JSON.stringify(b),vertices[i],building(color(b.owner),b),-.32);
  for(const [i,u] of Object.entries(v.ck?.units||{}))
    put('knight'+i+JSON.stringify(u),vertices[i],figure(color(u.owner),u));
  for(const [i,owner] of Object.entries(v.roads)){
    const [a,b]=edges[i].v.map(k=>vertices[k]), p={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    const yaw=Math.atan2(a.y-b.y,b.x-a.x);
    if(v.sea?.ships[i]!=null){
      put('ship'+owner+'-'+i,p,vessel(color(owner)),yaw,-.069);
    }else{
      const m=new Model();
      m.box(0x512d1b,0,.048,0,.859,.09,.187);
      m.box(color(owner),0,.11,0,.842,.095,.152);
      for(const s of [-1,1])m.box(0xffcd71,s*.337,.117,0,.046,.099,.16);
      put('road'+i,p,m.mesh(),yaw);
    }
  }
  const waiting=v.ck&&!v.ck.raids;
  const thief=hexes[v.robber], pirate=hexes[v.sea?.pirate], trader=v.ck?.merchant;
  if(thief)put('bandit',{x:thief.x-.519,y:thief.y+.255},figure(),0,waiting ? -.105 : .02);
  if(pirate){
    const port=v.board.ports.find(p=>Math.hypot(p.x-pirate.x,p.y-pirate.y)<.85);
    const a=port?Math.atan2(pirate.y-port.y,pirate.x-port.x):0;
    put('pirate',{x:pirate.x+(port ? .35 : 0)*Math.cos(a),y:pirate.y+(port ? .35 : 0)*Math.sin(a)},vessel(0x222033,true),-.39,waiting?-.27:-.08);
  }
  if(trader){
    const t=hexes[trader.h];
    put('merchant',{x:t.x+.495,y:t.y+.23},merchant(color(trader.p)));
  }
  if(v.sea?.map==='chase')v.players.forEach((player,seat)=>{
    for(const id of player.landings){
      const h=hexes.find(t=>t.island===id),m=new Model();
      pennant(m,player.color,(seat-(v.players.length-1)/2)*.32,.32,-.42);
      m.drum(0x643e24,(seat-(v.players.length-1)/2)*.32,.17,-.42,.016,.36);
      put('claim'+id+'-'+seat,h,m.mesh());
    }
  });
  if(waiting){
    for(const id of ['bandit','pirate']){
      const obj=pieces.get(id);
      if(!obj)continue;
      const colors=obj.geometry.getAttribute('color');
      for(let i=0;i<colors.count;i++)colors.setXYZ(i,.36,.385,.39);
    }
  }
  return pieces;
}

export function create(canvas,svg,fail){
  const renderer=new G.WebGLRenderer({canvas,antialias:false,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,matchMedia('(pointer: coarse)').matches?1.5:2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=G.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new G.Scene(), camera=new G.OrthographicCamera(-1,1,1,-1,.1,80);
  const sun=new G.DirectionalLight(0xfff0ce,2.18);
  sun.position.set(-6,10,3);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10});
  sun.shadow.normalBias=.009;
  sun.shadow.bias=-.0003;
  // Cache the stationary miniatures with MSAA. A depth-only copy of the
  // sea plane hides submerged geometry without covering the transparent clear.
  const water=sea(), surface=new G.Mesh(water.geometry,new G.MeshBasicMaterial({colorWrite:false}));
  surface.rotation.copy(water.rotation);
  surface.position.copy(water.position);
  surface.renderOrder=-1;
  const board=new G.WebGLRenderTarget(1,1,{samples:4,colorSpace:G.SRGBColorSpace});
  water.material.uniforms.board.value=board.texture;
  let dirty=true,lastTime,elapsed=0;
  scene.add(surface,sun,new G.HemisphereLight(0xfffaff,0xffdbc8,1.76));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let shadowDirty=true, island, signature, bounds, lastPieces, objects=new Map(), moves=[], frame;
  let yaw,tilt,zoom,dx,dy,active=false;
  function reset(){yaw=-.16;tilt=.62;zoom=1;dx=dy=0}
  reset();

  function paint(now){
    frame=0;
    if(!active||!canvas.clientWidth)return;
    try{
      moves=moves.filter(({obj,start,from,to})=>{
        const f=motion.matches?1:Math.min(1,Math.max(0,(now-start)/500));
        obj.position.lerpVectors(from,to,1-(1-f)**3);
        obj.position.y+=Math.sin(Math.PI*f)*.32;
        return f<1;
      });
      if(moves.length || shadowDirty)renderer.shadowMap.needsUpdate=true;
      shadowDirty=moves.length>0;
      if(dirty||moves.length){
        board.setSize(canvas.width,canvas.height);
        renderer.setRenderTarget(board);
        renderer.setClearAlpha(0);
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        dirty=moves.length>0;
      }
      if(!motion.matches&&lastTime!=null)elapsed=(elapsed+now-lastTime)%24000;
      lastTime=now;
      // Open water repeats twice per full shoreline cycle.
      water.material.uniforms.phase.value=(elapsed%12000)*Math.PI/6000;
      water.material.uniforms.shorePhase.value=elapsed*Math.PI/12000;
      renderer.render(water,camera);
      if(moves.length||!motion.matches)draw();
    }catch(error){fail(error)}
  }
  function draw(){if(active&&!document.hidden&&!frame)frame=requestAnimationFrame(paint)}
  function resume(){
    cancelAnimationFrame(frame);
    frame=0;
    lastTime=null;
    draw();
  }
  document.addEventListener('visibilitychange',resume);
  motion.addEventListener('change',resume);
  function layout(){
    dirty=true;
    if(!active||!bounds||!svg.clientWidth)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,W=svg.clientWidth,H=svg.clientHeight;
    if(!w||!h||!H)return;
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))
      renderer.setSize(w,h,false);
    const u=Math.cos(yaw),v=Math.sin(yaw),t=Math.cos(tilt),s=Math.sin(tilt);
    let low=Infinity,high=-Infinity,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const {x,y,r} of bounds){
      const X=u*x-v*y,Y=t*(v*x+u*y);
      low=Math.min(low,v*x+u*y-r);high=Math.max(high,v*x+u*y+r);
      left=Math.min(left,X-r);right=Math.max(right,X+r);
      top=Math.min(top,Y-r);bottom=Math.max(bottom,Y+r);
    }
    const scale=zoom*Math.min(W/(right-left+.48),H/(bottom-top+.59));
    const wrapStyle=getComputedStyle(svg.parentElement);
    const midX=parseFloat(wrapStyle.paddingLeft)+W/2, midY=parseFloat(wrapStyle.paddingTop)+H/2;
    dx=G.MathUtils.clamp(dx,-W*(zoom-1)/2,W*(zoom-1)/2);
    dy=G.MathUtils.clamp(dy,-H*(zoom-1)/2,H*(zoom-1)/2);
    const cx=midX+dx-scale*(right+left)/2,cy=midY+dy-scale*(bottom+top)/2;
    camera.position.set(v*s*30,t*30,u*s*30);
    camera.up.set(-v*t,s,-u*t);
    camera.lookAt(0,0,0);
    Object.assign(camera,{left:-cx/scale,right:(w-cx)/scale,top:cy/scale,bottom:(cy-h)/scale});
    camera.updateProjectionMatrix();

    // Orthographic projection restricted to y=0 is affine. Apply exactly that
    // mapping to the native SVG so hits, labels and card flights share pixels.
    const box=svg.viewBox.baseVal,k=scale/Math.min(W/box.width,H/box.height);
    svg.style.setProperty('--projection','matrix('+[k*u,k*v*t,-k*v,k*u*t,cx-midX,cy-midY].join(',')+')');
    const overhead=zoom*Math.min(W/(right-left+.48),H/(high-low+.59));
    projectLabels(svg,u,v,t,s,scale,overhead);
    draw();
  }
  // Invention adds its effects after the main SVG redraw.
  new MutationObserver(records=>{
    if(active&&records.some(r=>[...r.addedNodes].some(n=>n.id==='swapFx')))layout();
  }).observe(svg,{childList:true});
  function dispose(obj){scene.remove(obj);obj.geometry.dispose()}
  function sync(v){
    active=true;
    const b=v.board, key=JSON.stringify([b.hexes.map(h=>[h.x,h.y,h.res]),b.ports]);
    const fresh=signature!==key;
    if(fresh){
      if(island)dispose(island);
      water.setCoast(b.hexes);
      island=terrain(b);
      scene.add(island);
      bounds=[...b.vertices.map(p=>({...p,r:.14})),...b.ports.map(p=>({...p,r:.42}))];
      signature=key;
      reset();
    }
    const stamp=JSON.stringify([v.buildings,v.roads,v.sea?.ships,v.robber,v.sea?.pirate,
      v.ck?.raids,v.ck?.units,v.ck?.merchant,v.players.map(p=>[p.color,p.landings])]);
    if(fresh||stamp!==lastPieces){
      shadowDirty=true;
      const next=pieces(v);
      moves=[];
      for(const [id,obj] of next){
        scene.add(obj);
        if(fresh||motion.matches)continue;
        const source=objects.get(id)||(id.startsWith('ship')&&[...objects].find(([k])=>k.startsWith(id.split('-')[0]+'-')&&!next.has(k))?.[1]);
        const to=obj.position.clone(),from=source?source.position.clone():to.clone().add(new G.Vector3(0,.42,0));
        if(from.distanceTo(to)>.001)moves.push({obj,from,to,start:performance.now()});
      }
      objects.forEach(dispose);
      objects=next;
      lastPieces=stamp;
    }
    layout();
  }
  function adjust(factor,x=0,y=0){
    const next=G.MathUtils.clamp(zoom*factor,1,2.7);
    dx=x+(dx-x)*next/zoom;dy=y+(dy-y)*next/zoom;
    zoom=next;layout();
  }
  return {sync,layout,adjust,reset(){reset();layout()},
    drag(x,y,orbit){
      const delta=cameraDrag(x,y,zoom,orbit);
      dx+=delta.dx;dy+=delta.dy;yaw+=delta.yaw;
      tilt=G.MathUtils.clamp(tilt+delta.tilt,0,.94);
      layout();
    },
    stop(){active=false;lastTime=null;cancelAnimationFrame(frame);frame=0}
  };
}
