import {metropolisShot} from './metropolis.js';
import {raiders} from './raiders.js';
import {beaconLighting} from './districts.js';
import {construction,homeDuration} from './settlement.js';
import {offshoreModels} from './fog.js';
import {houseModel,roadModel,shipModel,watchModel} from './civilizations.js';
import {precipitation} from './weather.js';
import {activity,canSpectate} from './activity.js';
import {village} from './village.js';
import {cinema} from './cinema.js';
import {billow} from './models.js';
import {air} from './air.js';
import {clearings,merchantSpot,banditSpot} from './landscape.js';
import {life,shippingLane} from './islands.js';
import {sea} from './water.js?v=duel1';
import {labelAnchors,projectLabels} from './labels.js?v=round1';
import * as G from './three.js';
import {terrain} from './terrain.js?v=round1';
import {Model, vessel, caravan, merchant, pennant, figure, wallPreview} from './models.js';

// Project the active camera's right vector onto the board, ignoring tilt.
export function mapHeading(eye){
  const m=eye.matrixWorld.elements;
  return Math.atan2(-m[2],m[0]);
}

// Screen deltas are positive to the right and down.
export function cameraDrag(x,y,zoom,orbit){
  if(zoom>1&&!orbit)return {dx:x,dy:y,yaw:0,tilt:0};
  return {dx:0,dy:0,yaw:-x*.007,tilt:-y*.006};
}

// Keep a ship tied to its edge. Leave more room for the neighbouring
// sails at a junction and for towers at either end of a coastal route.
export function berth(v,id){
  const {edges,vertices,hexes,ports}=v.board;
  const edge=edges[id], [a,b]=edge.v.map(k=>vertices[k]);
  const occupied=edge.v.map(k=>!!(v.buildings[k]||v.ck?.units[k]));
  const links=[a,b].reduce((n,p)=>n+p.edges.filter(e=>e!==+id&&v.sea.ships[e]!=null).length,0);
  const port=ports.some(p=>p.edge===+id);
  const land=edge.hexes.map(h=>hexes[h]).find(h=>h.res!=='sea');
  const crowd=links+Number(occupied[0])+Number(occupied[1])+Number(port);
  const scale=Math.max(.55,(land? .83:.93)-.105*Math.min(3,crowd));
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  const shift=(Number(occupied[0])-Number(occupied[1]))*.074;
  const drift=land?(port? .16:.28):0;
  return {x:x+shift*(b.x-a.x)+(land?drift*(x-land.x):0),
    y:y+shift*(b.y-a.y)+(land?drift*(y-land.y):0),scale};
}

// A bad miniature must not discard the rest of the player's board.
function optionalModel(label,make){
  try{return make()}
  catch(error){console.error('3D skipped '+label,error)}
}

export function pieces(v,trim='classic',level=0,preview=false,context=v){
  const pieces=new Map(), {vertices,edges,hexes}=v.board;
  const color=i=>v.players[i].color;
  const look=i=>v.looks?.[i]||{};
  function put(owner,key,p,mesh,heading=0,height=.018){
    mesh.userData.owner=owner;
    mesh.position.set(p.x,height,p.y);
    mesh.rotation.y=heading;
    pieces.set(key,mesh);
    return mesh;
  }
  for(const [i,b] of Object.entries(v.buildings)){
    optionalModel(b.type+' at v'+i,()=>{
      const links=vertices[i].edges.filter(e=>context.roads[e]===b.owner).length;
      // A ghost should show the action. Ultra settlement pennants resemble
      // city towers, and a wall should not repaint the city underneath it.
      const simple=preview&&b.type==='settlement';
      const model=preview&&b.wall ? wallPreview(b.metro) :
        houseModel(look(b.owner).buildings,color(b.owner),b,simple?0:links,simple?'classic':trim,!simple&&level===3);
      model.userData.home=b.type;
      model.geometry.scale(1.23,1.24,1.23);
      put(b.owner,'home'+i+JSON.stringify(b),vertices[i],model,-.32).userData.corner=+i;
    });
  }
  for(const [i,u] of Object.entries(v.ck?.units||{})){
    optionalModel('knight at v'+i,()=>{
      const c=color(u.owner);
      let model;
      try{
        model=watchModel(look(u.owner).buildings,c,u);
      }catch(error){
        console.error('3D watchtower failed at vertex '+i+'. Using knight figure.',error);
        model=figure(c,u);
      }
      put(u.owner,'knight'+i+JSON.stringify(u),vertices[i],model).userData.corner=+i;
    });
  }
  for(const [i,owner] of Object.entries(v.roads)){
    optionalModel('route at e'+i,()=>{
      const [a,b]=edges[i].v.map(k=>vertices[k]), p={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      const yaw=Math.atan2(a.y-b.y,b.x-a.x);
      if(v.sea?.ships[i]!=null){
        const mooring=berth(context,i),ship=shipModel(look(owner).ships,color(owner),trim);
        ship.scale.setScalar(mooring.scale);
        // Lift small hulls above shoreline rocks and shallow water.
        put(owner,'ship'+owner+'-'+i,mooring,ship,yaw,-.059).userData.border=+i;
      }else{
        put(owner,'road'+i,p,roadModel(look(owner).roads,color(owner),level),yaw).userData.border=+i;
      }
    });
  }
  if(preview)return pieces;
  // Batch the junctions. Never bridge different players or cover a building.
  const junctions=new Map();
  vertices.forEach(({x,y,edges},i)=>{
    if(v.buildings[i]||v.ck?.units[i])return;
    const roads=edges.filter(e=>v.roads[e]!=null&&v.sea?.ships[e]==null);
    if(!roads.length)return;
    const owner=v.roads[roads[0]];
    if(!v.players[owner]||roads.some(e=>v.roads[e]!==owner))return;
    if(!junctions.has(owner))junctions.set(owner,new Model());
    const hubs=junctions.get(owner);
    hubs.drum(0x512d1b,x,.056,y,.136,.098,.136,6);
    hubs.drum(color(owner),x,.146,y,.128,.103,.128,6);
    hubs.drum(0xffcd71,x,.201,y,.065,.017,.065,6);
  });
  for(const [owner,hubs] of junctions)put(owner,'junctions'+owner,{x:0,y:0},hubs.mesh());
  const waiting=v.ck&&!v.ck.raids;
  const thief=hexes[v.robber], pirate=hexes[v.sea?.pirate], trader=v.ck?.merchant;
  if(thief)optionalModel('bandit',()=>put(null,'bandit',banditSpot(thief),caravan(level,waiting),-.79,.058));
  if(pirate){
    optionalModel('pirate',()=>{
      const port=v.board.ports.find(p=>Math.hypot(p.x-pirate.x,p.y-pirate.y)<.85);
      const a=port?Math.atan2(pirate.y-port.y,pirate.x-port.x):0;
      const corsair=vessel(0x222033,true);
      if(pirate.edges.some(e=>v.sea.ships[e]!=null))corsair.scale.setScalar(1.01);
      put(null,'pirate',{x:pirate.x+(port ? .35 : 0)*Math.cos(a),y:pirate.y+(port ? .35 : 0)*Math.sin(a)},corsair,-.39,waiting?-.27:-.08);
    });
  }
  if(trader){
    optionalModel('merchant',()=>{
      const t=hexes[trader.h];
      put(null,'merchant',merchantSpot(t),merchant(color(trader.p)),0,.055);
    });
  }
  if(v.sea?.map==='chase')v.players.forEach((player,seat)=>{
    for(const id of player.landings){
      const h=hexes.find(t=>t.island===id),m=new Model();
      pennant(m,player.color,(seat-(v.players.length-1)/2)*.32,.32,-.42);
      m.drum(0x643e24,(seat-(v.players.length-1)/2)*.32,.17,-.42,.016,.36);
      put(null,'claim'+id+'-'+seat,h,m.mesh());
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

// Only the two outlines belong to the preview. A knight may already have
// a beacon child with geometry and material shared by every active tower.
export function previewOutline(mesh,layer){
  // Draw solid silhouettes behind the translucent model. Expand local geometry
  // about its centre to keep the original board position.
  function previewRim(width,color,order){
    const geometry=mesh.geometry.clone();
    geometry.computeBoundingBox();
    const centre=geometry.boundingBox.getCenter(new G.Vector3());
    const size=geometry.boundingBox.getSize(new G.Vector3());
    geometry.translate(-centre.x,-centre.y,-centre.z);
    geometry.scale(...size.toArray().map(n=>1+width/Math.max(.1,n)));
    geometry.translate(centre.x,centre.y,centre.z);
    // Test each silhouette against homes, but leave depth untouched so
    // the larger shell cannot hide the inner trim or translucent model.
    const material=new G.MeshBasicMaterial({color,transparent:true,depthWrite:false,
      depthTest:mesh.material.depthTest,fog:false,toneMapped:false});
    const rim=new G.Mesh(geometry,material);
    rim.renderOrder=order;
    mesh.add(rim);
    return {rim,centre,size};
  }
  const rims=[previewRim(.105,0x351127,layer),previewRim(.052,0xfff6df,layer+1)];
  return {
    focus(on){
      rims.forEach(({rim,centre,size},i)=>{
        const extra=on?(i ? .078 : .096):0;
        rim.scale.set(...size.toArray().map(n=>1+extra/Math.max(.15,n)));
        // Keep the centre fixed when widening the keyboard highlight.
        rim.position.copy(centre).sub(centre.clone().multiply(rim.scale));
        if(i)rim.material.color.set(on?0xffea89:0xfff6df);
      });
    },
    dispose(){
      for(const {rim} of rims){rim.geometry.dispose();rim.material.dispose()}
    }
  };
}

// Build just the candidate, retaining the live road links and occupied berths.
export function placementPreview(v,{id,i,key,order,owner,color},trim,level){
  return optionalModel('preview '+id+' ('+(order||key)+')',()=>{
    const buildings={},roads={},units={},ships={};
    if(id[0]==='e'){
      roads[i]=owner;
      if(key==='ship')ships[i]=owner;
    }else if(order&&order!=='Build wall'){
      const u=v.ck?.units[i];
      units[i]={owner,rank:(u?.rank||1)+(order==='Promote'?1:0),active:order==='Activate'||u?.active};
    }else if(order==='Build wall'){
      buildings[i]={...v.buildings[i],owner,type:'city',wall:true};
    }else if(key==='settlement'||key==='city')buildings[i]={owner,type:key};
    else throw Error('Unknown placement');
    const state={board:v.board,players:v.players,looks:v.looks,buildings,roads,ck:{units},sea:{ships}};
    const m=pieces(state,trim,level,true,v).values().next().value;
    if(!m)return;
    m.userData.spot=id;
    m.position.y+=.05;
    m.material=m.material.clone();
    m.material.transparent=true;
    m.material.side=G.FrontSide;
    m.material.depthWrite=m.material.depthTest=id[0]==='e';
    m.material.emissive.set(color).lerp(new G.Color(0xffda72),.32);
    const layer=id[0]==='e'?4:8;
    m.userData.outline=previewOutline(m,layer);
    m.renderOrder=layer+2;
    m.castShadow=false;
    return m;
  });
}

export function create(canvas,svg,fail,quality,style={},chime=()=>{},soundscape=()=>{}){
  let plus=quality===4,town,tour,latest,turn,shadowAt=-Infinity,sequence;
  const heat=[];
  function endTour(){
    if(!tour)return;
    tour.dispose();tour=null;uniforms.touring.value=false;uniforms.spot.value=0;
    surface.visible=true;
    if(atmosphere)atmosphere.mesh.visible=true;
    if(town)town.root.visible=true;
    if(world)world.root.visible=true;
    shadowDirty=true;lastTime=null;layout();
  }
  function survey(v){
    tour?.map?.(v,world.shore,[island,world.root,town?.root,...objects.values()],moves);
  }
  function startTour(mode){
    if(!active||tour||!latest||(mode==='replay'?!plus:!canSpectate(plus?4:level)))return;
    if(mode==='replay'&&(latest.phase!=='over'||!latest.chronicle?.frames?.length))return;
    amount=target=0;svg.classList.remove('showNumbers');svg.style.removeProperty('--piece-dim');
    tour=cinema({mode,heat,view:latest,canvas,scene,uniforms,pieces,objects,style,close:endTour,reduced:motion.matches});
    surface.visible=false;
    uniforms.touring.value=!tour.replay;
    survey(latest);shadowDirty=true;
    if(tour.replay)town.root.visible=world.root.visible=atmosphere.mesh.visible=false;
    layout();
  }
  let works,building=false,atmosphere,focus,restyling=false;
  let level=Math.min(3,quality),world,fleet,worldTime=0,previousTick=-Infinity,watching=false,flyStart=null;
  const rates=[0,8,16,24];
  // High resolves a multisampled board and shades the ocean at canvas size.
  // Keep the HUD and SVG at native resolution, even on a Retina display.
  const tv=location.pathname==='/tv';
  const mobile=!tv&&matchMedia('(pointer: coarse)').matches;
  const samples=()=>level<2?0:mobile?2:4;
  let slow=0,reduced=false,width=0,height=0;
  function pixels(){
    let cap=level===0?1:level===1?1.25:2;
    if(level===2){
      const budget=Math.sqrt(2400000/(width*height));
      cap=Math.min(tv?1.25:1.5,Math.max(1,budget));
      if(reduced)cap=Math.max(.8,cap*.8);
    }
    if(mobile&&level===3){
      // Retain Ultra geometry and effects. Bound the cost of offscreen passes on high-DPI phones.
      cap=Math.min(1.65,Math.sqrt(950000/Math.max(1,width*height)));
      if(reduced)cap=Math.max(.9,cap*.75);
    }
    return Math.min(devicePixelRatio||1,cap);
  }
  const shortTable=matchMedia('(max-height:540px)');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  // WebKit can discard the single frame painted after rotation when animation
  // is off. Keep that frame without forcing a continuous redraw.
  const renderer=new G.WebGLRenderer({canvas,antialias:false,alpha:false,
    preserveDrawingBuffer:motion.matches||level===0});
  renderer.shadowMap.enabled=level>0;
  renderer.shadowMap.type=G.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new G.Scene(), camera=new G.OrthographicCamera(-1,1,1,-1,.1,80);
  // One additive draw for all lanterns. Projected radius follows board zoom.
  const lampGeo=new G.BufferGeometry();
  const lanterns=new G.Points(lampGeo,new G.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,blending:G.AdditiveBlending,
    uniforms:{ambient:{value:plus},fade:{value:0},radius:{value:1},time:{value:0}},
    vertexShader:`
      uniform bool ambient;
      uniform float radius,time;
      varying float flame;
      void main(){
        flame=ambient ? .95+.05*sin(time*.52+position.x*.8+position.z*.5)
                      : .92+.08*sin(time*6.+position.x*13.+position.z*4.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=ambient ? radius : radius*flame;
      }`,
    fragmentShader:`
      uniform bool ambient;
      uniform float fade;
      varying float flame;
      void main(){
        // A soft pool with a rounded center instead of a white-hot wick.
        if(ambient){
          vec2 p=gl_PointCoord*2.-1.;
          float pool=max(0.,1.-dot(p,p));
          gl_FragColor=vec4(vec3(1.,.55,.18),.18*fade*flame*pool*pool*pool);
          return;
        }
        float d=length(gl_PointCoord-.5);
        float halo=pow(max(0.,1.-d*2.),3.);
        gl_FragColor=vec4(vec3(1.4,.61,.075)+vec3(.15,.45,.36)*(1.-smoothstep(.035,.1,d)),fade*flame*halo);
      }`
  }));
  lanterns.frustumCulled=false;
  lanterns.visible=false;
  scene.add(lanterns);
  function lights(v){
    const points=[];
    for(const [k,b] of Object.entries(v.buildings)){
      const {x,y}=v.board.vertices[k];
      const city=b.type==='city';
      for(const side of [-1,1]){
        points.push(x+side*(city ? .19:.12)-.055,.34,y+(city ? .29:.23));
        if(city)points.push(x+side*.118-.08,b.metro ? .74:.57,y+.045);
      }
    }
    if(plus){
      for(const p of v.board.ports)points.push(p.x,.237,p.y);
      for(const [k] of Object.entries(v.roads)){
        if(v.sea?.ships[k]!=null)continue;
        const [a,b]=v.board.edges[k].v.map(i=>v.board.vertices[i]);
        points.push(.75*a.x+.25*b.x,.39,.75*a.y+.25*b.y);
      }
    }
    if(world&&!uniforms.tabletop.value)points.push(world.shore.right,1.81,-.84);
    if(level===3)for(const i of works.ready){
      const {x,y,res}=v.board.hexes[i];
      if(res==='brick'){
        if(i!==v.robber)points.push(x-.43,.135,y+.48);
        if(i!==v.ck?.merchant?.h)points.push(x+.31,.135,y+.26);
      }
      if(res==='gold'&&i!==v.robber)points.push(x-.473,.301,y+.175);
      if(res==='ore'&&i!==v.ck?.merchant?.h)points.push(x+.46,.2,y+.38);
    }
    lampGeo.dispose();
    lampGeo.setAttribute('position',new G.Float32BufferAttribute(points,3));
  }
  const sun=new G.DirectionalLight(0xffebc3,2.66);
  sun.position.set(-6,8,-4);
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
  const board=new G.WebGLRenderTarget(1,1,{samples:samples(),colorSpace:G.SRGBColorSpace});
  const uniforms=water.material.uniforms;
  const offshore=offshoreModels(uniforms);
  function optics(){
    board.depthTexture?.dispose();
    board.depthTexture=plus?new G.DepthTexture(1,1):null;
    uniforms.depthMap.value=board.depthTexture;
    uniforms.living.value=plus?1:0;
  }
  optics();
  uniforms.board.value=board.texture;
  uniforms.detail.value=level;
  const showers=precipitation(uniforms.board);
  let rain=0,season=0,weatherTime;
  let dirty=true,lastTime,elapsed=0;
  let shot;
  function home(id){
    for(const [key,obj] of objects)if(key.startsWith('home')&&obj.userData.corner===id)return obj;
  }
  function metroShot(change,still){
    if(tour||!active)return;
    shot=metropolisShot(scene,camera,home,change,still,()=>{
      const screen=canvas.getBoundingClientRect();
      const top=change.banner.getBoundingClientRect().bottom+12;
      return screen.height ? G.MathUtils.clamp((top-screen.top)/screen.height,0,.9) : 0;
    });
    svg.classList.toggle('metroFlight',!still);
    dirty=true;draw();
    return ()=>{
      shot.stop();shot=null;
      svg.classList.remove('metroFlight');
      renderer.shadowMap.needsUpdate=dirty=true;draw();
    };
  }
  const moon=new G.Color().setRGB(.77,.87,1);
  const fill=new G.HemisphereLight(0xe2eeff,0xd3a586,1.37);
  scene.add(surface,sun,fill);
  // Share one material across homes. Pick out amber panes in linear vertex
  // colours so the windows still shine in shadow, even without point lights.
  const windowLight={value:0};
  let homes;
  function litHome(material){
    if(homes)return homes;
    homes=material.clone();
    homes.onBeforeCompile=shader=>{
      shader.uniforms.windowLight=windowLight;
      shader.fragmentShader='uniform float windowLight;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(vColor.r>.99 && vColor.g>.39 && vColor.g<.58 && vColor.b<.1)
          totalEmissiveRadiance+=vec3(1.6,.72,.09)*windowLight;
      `);
    };
    return homes;
  }
  let rebuilding=false,shadowDirty=true, island, finish, signature, bounds, lastPieces, objects=new Map(), moves=[], frame;
  // The rendered camera's right vector also works for tour and replay cameras.
  const mapArt=document.getElementById('mapArt');
  let heading;
  function orientMap(eye){
    const angle=mapHeading(eye);
    if(mapArt && angle!==heading){
      heading=angle;
      mapArt.style.setProperty('--heading',angle+'rad');
    }
  }
  let ambient=false,orbitTime=0;
  let yaw,tilt,zoom,dx,dy,active=false;
  function reset(){yaw=-.16;tilt=.777;zoom=1;dx=dy=0}
  reset();

  let idleTimer;
  function relight(v){
    lights(v);
    atmosphere?.sync(v,world.shore.left,world.shore.right,works.ready);
  }
  function paint(now){
    clearTimeout(idleTimer);
    frame=0;
    if(!active||!canvas.clientWidth)return;
    try{
      if(!motion.matches&&lastTime!=null)worldTime+=Math.min(500,now-lastTime);
      if(!level&&beacons.active&&!motion.matches)dirty=true;
      if(dots)dots.visible=!target&&!tour;
      const routeChoice=svg.dataset.routeChoice;
      for(const m of previews){
        m.visible=!target&&!tour&&(!dots||m===hovered);
        m.material.opacity=routeChoice ? (m.userData.spot===routeChoice ? 1 : .32) : m===hovered ? .98 : motion.matches ? .72 : .7+.11*Math.sin(now*.003);
        m.material.emissiveIntensity=m===focused ? 1.15 : dots ? .28 : m===hovered ? 1.5 : m.material.opacity;
      }
      // Drop once after sustained misses, never on a single popup or GC.
      // Retry full detail on resize or a quality change to avoid oscillation.
      if((level===2||mobile&&level===3)&&!reduced&&!motion.matches&&lastTime!=null){
        slow=now-lastTime>23?slow+1:Math.max(0,slow-1);
        if(slow>=8){reduced=true;layout()}
      }
      // Keep the TV overlays in place while gently orbiting the whole island.
      if(!shot&&ambient&&level&&!motion.matches&&!focus&&!flyStart){
        if(lastTime!=null)orbitTime+=Math.min(100,now-lastTime);
        yaw=-.16+.45*Math.sin(orbitTime*.00016);
        layout();
      }
      if(focus){
        const f=Math.min(1,(now-focus.start)/1650);
        const ease=motion.matches?0:Math.sin(f*Math.PI)**2;
        zoom=1+.19*ease;
        dx=-focus.x*svg.clientWidth*.085*ease;
        dy=-focus.y*svg.clientHeight*.085*ease;
        if(motion.matches||f>=1){zoom=1;dx=dy=0;focus=null}
        layout();
      }
      if(flyStart!=null){
        const f=Math.min(1,(now-flyStart.time)/5800);
        yaw=flyStart.yaw+1.42*(.5-.5*Math.cos(f*Math.PI));
        zoom=1+.24*Math.sin(f*Math.PI);
        layout();
        if(f>=1||motion.matches)flyStart=null;
      }
      if(building){
        const result=works.tick(now);
        building=result.running;
        if(result.changed){relight(latest);survey(latest)}
        dirty=shadowDirty=true;
      }
      const sailing=fleet?.tick(now,motion.matches);
      if(fleet&&(sailing||motion.matches||!level))dirty=true;
      const running=level>0&&!motion.matches;
      if(world&&running&&worldTime-previousTick>=1000/rates[level]){
        previousTick=worldTime;
        const storm=world.tick(worldTime);
        island.userData.graze?.(worldTime*.001);
        atmosphere?.tick(worldTime);
        town?.tick(worldTime);
        if(plus){
          const time=worldTime*.001;
          world.root.children.forEach(o=>billow(o,time));
          town.root.children.forEach(o=>billow(o,time));
          objects.forEach(o=>billow(o,time));
          if(style.sky==='cycle'&&worldTime-shadowAt>2300){
            shadowAt=worldTime;
            sun.position.set(-6*Math.cos(time*.037),5.65+1.4*Math.sin(time*.037),-4);
            shadowDirty=true;
          }
        }
        uniforms.storm.value=storm?1:0;
        const cycle=({night:1,day:0,dusk:.74})[style.sky]??(.5-.5*Math.cos(worldTime*Math.PI/85000));
        uniforms.night.value=G.MathUtils.smoothstep(cycle,.77,1);
        if(island.material.userData.wind)island.material.userData.wind.value=worldTime*.001;
        uniforms.sunset.value=cycle;
        for(const [id,o] of objects){
          if(id.startsWith('ship')||id==='pirate')o.rotation.z=.045*Math.sin(worldTime*.002+o.position.x);
        }
        dirty=true;
      }
      if(!running){uniforms.night.value=uniforms.sunset.value=uniforms.storm.value=0}
      const weather=uniforms.tabletop.value?'clear':style.weather;
      uniforms.weather.value=weather==='auto'&&level ? G.MathUtils.smoothstep(Math.sin(worldTime*.000067-1),.8,.99) : Number(weather==='rain');
      uniforms.mist.value=level&&weather==='mist'?1:0;
      uniforms.season.value=!level?0:weather==='snow'?1:weather==='autumn'?-1:0;
      if(!running){
        uniforms.night.value=style.sky==='night'?1:0;
        uniforms.sunset.value=style.sky==='dusk' ? .76 : 0;
      }
      if(plus){
        if(weather==='auto'){
          const season=Math.sin(worldTime*.009/1000);
          uniforms.season.value=G.MathUtils.smoothstep(season,.49,.93)-G.MathUtils.smoothstep(-season,.49,.93);
          uniforms.weather.value*=1-Math.abs(uniforms.season.value);
        }
        uniforms.morning.value=style.sky==='cycle'?Math.max(0,-Math.sin(worldTime*Math.PI/85000))**4:0;
        uniforms.focus.value=motion.matches?0:G.MathUtils.smoothstep(zoom,1.65,3.5);
        uniforms.flash.value=motion.matches?0:1;
      }
      // Damp changes in coverage independently of camera and board FPS.
      const blend=!uniforms.tabletop.value&&running&&weatherTime!=null?1-Math.exp(-(now-weatherTime)/320):1;
      rain+=(uniforms.weather.value-rain)*blend;
      season+=(uniforms.season.value-season)*blend;
      uniforms.weather.value=rain;
      uniforms.season.value=season;
      weatherTime=now;
      const darkness=Math.max(uniforms.night.value,uniforms.storm.value,
        .85*rain,.72*G.MathUtils.smoothstep(uniforms.sunset.value,.32,.88));
      // Keep the daylight rig intact. At dusk trade diffuse fill for a
      // stronger key, cooling it as the moon takes over from the sunset.
      const cycle=uniforms.sunset.value,night=uniforms.night.value;
      if(!running)sun.color.set(0xffebc3);
      else if(level===3)sun.color.setRGB(1,.826-.19*cycle,.58-.2*cycle);
      else sun.color.setRGB(1,1-.28*cycle,.93-.42*cycle);
      sun.color.lerp(moon,night);
      sun.intensity=(!running?2.15:level===3?3.54-cycle*.56:2.75-cycle*.41)+1.75*darkness;
      fill.intensity=1.37-.75*darkness;
      windowLight.value=darkness;
      const lamps=lanterns.material.uniforms;
      if(world?.beam)world.beam.value=Math.max(uniforms.night.value,uniforms.sunset.value);
      lamps.fade.value=Math.max(darkness,.37*cycle)+(level===3 ? .36 : 0);
      lamps.time.value=worldTime*.001;
      lanterns.visible=lamps.fade.value>.04;
      const wagon=objects.get('bandit');
      if(wagon&&!motion.matches&&(!level||dirty||moves.length)){
        wagon.userData.trot(worldTime,moves.some(move=>move.obj===wagon));
        dirty=true;
      }
      if(moves.length)dirty=true;
      moves=moves.filter(({obj,start,from,to,construct,botMove,kind,original})=>{
        const f=motion.matches?1:Math.min(1,Math.max(0,(now-start)/(kind==='bandit'?820:construct?homeDuration:botMove?700:500)));
        obj.position.lerpVectors(from,to,1-(1-f)**3);
        if(kind==='bandit'){
          const heading=Math.atan2(from.z-to.z,to.x-from.x);
          const delta=heading+.79;
          obj.rotation.y=-.79+Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,f*6,(1-f)*6);
          obj.position.lerpVectors(from,to,f*f*(3-2*f));
          obj.userData.roll(obj.position.distanceTo(from));
          obj.position.y+=.115*Math.sin(Math.PI*f);
        }else if(construct){
          const t=1-(1-f)**2;
          obj.position.copy(to);
          if(kind==='road'&&plus){
            const pos=obj.geometry.attributes.position;
            for(let j=0;j<pos.count;j++){
              const start=.69*Math.floor((original[j*3]+.5)*9)/9;
              const rise=G.MathUtils.smoothstep(f,start,start+.25);
              pos.setY(j,-.13+(original[j*3+1]+.13)*rise+.035*Math.sin(Math.PI*rise));
            }
            pos.needsUpdate=true;
          }else if(kind==='road'){
            obj.scale.x=.01+.99*t;
            obj.translateX(-.43*(1-obj.scale.x));
          }else if(kind==='ship'){
            obj.translateX(-.58*(1-t));
            obj.position.y+=.17*Math.sin(f*Math.PI);
            obj.rotation.z=.23*Math.sin(2*Math.PI*f);
          }else{
            // Raise each course from the foundation, leaving finished floors still.
            const pos=obj.geometry.attributes.position;
            for(let j=0;j<pos.count;j++){
              const y=original[j*3+1];
              if(plus){
                const start=Math.min(.71,Math.max(0,(y-.08)*.72));
                const rise=G.MathUtils.smoothstep(f,start,start+.27);
                pos.setY(j,y*rise+Math.max(0,y-.39)*.3*Math.sin(rise*Math.PI));
              }else pos.setY(j,y*G.MathUtils.smoothstep(t,Math.max(0,y*.55-.05),Math.min(1,y*.55+.26)));
            }
            pos.needsUpdate=true;
          }
        }else obj.position.y+=Math.sin(Math.PI*f)*.32;
        return f<1;
      });
      if(moves.length || shadowDirty)renderer.shadowMap.needsUpdate=true;
      shadowDirty=moves.length>0;
      let eye=shot?shot.update(now):camera;
      if(shot)dirty=renderer.shadowMap.needsUpdate=true;
      if(tour&&!tour.replay){
        eye=tour.update(Math.min(.12,(now-(lastTime??now))*.001),uniforms.night.value);
        uniforms.spot.value=tour.spectate&&level===3&&!motion.matches ? .42 : 0;
        dirty=true;
      }else if(tour){
        const eye=tour.update(Math.min(.12,(now-(lastTime??now))*.001),uniforms.night.value);
        lastTime=now;
        lanterns.visible=false;
        renderer.setRenderTarget(null);
        beacons.update(eye,worldTime,!motion.matches,darkness);
        renderer.render(scene,eye);
        orientMap(eye);
        draw();return;
      }
      if(!motion.matches&&lastTime!=null)elapsed=(elapsed+now-lastTime)%24000;
      lastTime=now;
      // Open water repeats twice per full shoreline cycle.
      water.material.uniforms.phase.value=(elapsed%12000)*Math.PI/6000;
      water.material.uniforms.shorePhase.value=elapsed*Math.PI/12000;
      if(tileGlow&&(tileGlow.alpha!==1||!tileGlow.to))fadeTile(now);
      if(dirty||moves.length){
        board.setSize(canvas.width,canvas.height);
        renderer.setRenderTarget(board);
        renderer.setClearAlpha(0);
        beacons.update(eye,worldTime,!motion.matches,darkness);
        renderer.render(scene,eye);
        if(tileGlow){
          try{paintTile(eye)}
          catch(error){tileGlow=null;console.error('3D skipped tile highlight',error)}
        }
        orientMap(eye);
        renderer.setRenderTarget(null);
        dirty=moves.length>0;
      }
      renderer.render(water,eye);
      // Water has sampled the board depth. Isolate placement depth on the
      // canvas, leaving the cached board and its depth texture intact.
      if(placement.children.length&&!tour&&!target){
        renderer.autoClear=false;
        renderer.clearDepth();
        try{renderer.render(placement,eye)}
        finally{renderer.autoClear=true}
      }
      if(running&&!uniforms.tabletop.value)showers(renderer,eye,worldTime,uniforms.weather.value,uniforms.season.value);
      if(!tour&&(target||amount)){
        try{paintLift(now)}
        catch(error){
          target=amount=0;
          svg.classList.remove('showNumbers');svg.style.removeProperty('--piece-dim');
          console.error('3D skipped piece highlight',error);
        }
      }
      soundscape(eye,latest,uniforms.weather.value,tour&&!tour.spectate?3.5:zoom,uniforms.night.value);
      if((shot&&!motion.matches)||(previews.length&&!dots&&!motion.matches)||tour||building||moves.length||running||sailing||focus||flyStart)draw();
      else if(!motion.matches&&(!level&&fleet?.active||wagon||beacons.active))
        idleTimer=setTimeout(draw,!level&&fleet?.active?80:125);
    }catch(error){
      if(renderer.getContext().isContextLost())return fail(error);
      console.error('3D skipped frame',error);
    }
  }
  // Reduced motion may leave the scene idle between setup taps.
  new MutationObserver(draw).observe(svg,{attributeFilter:['data-route-choice']});
  function draw(){if(active&&!document.hidden&&!frame)frame=requestAnimationFrame(paint)}
  function resume(){
    cancelAnimationFrame(frame);
    frame=0;
    lastTime=null;
    dirty=true;
    draw();
  }
  document.addEventListener('visibilitychange',resume);
  motion.addEventListener('change',resume);
  let labels;
  function layout(){
    dirty=true;
    if(!active||!bounds||!svg.clientWidth)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,W=svg.clientWidth,H=svg.clientHeight;
    if(!w||!h||!H)return;
    if(width!==w||height!==h){
      width=w;height=h;slow=0;reduced=false;
    }
    const ratio=pixels();
    if(renderer.getPixelRatio()!==ratio||canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))
      renderer.setDrawingBufferSize(w,h,ratio);
    const u=Math.cos(yaw),v=Math.sin(yaw),t=Math.cos(tilt),s=Math.sin(tilt);
    let low=Infinity,high=-Infinity,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const {x,y,r} of bounds){
      const X=u*x-v*y,Y=t*(v*x+u*y);
      low=Math.min(low,v*x+u*y-r);high=Math.max(high,v*x+u*y+r);
      left=Math.min(left,X-r);right=Math.max(right,X+r);
      top=Math.min(top,Y-r);bottom=Math.max(bottom,Y+r);
    }
    const scale=zoom*Math.min(W/(right-left+.34),H/(bottom-top+.45));
    atmosphere?.resize(scale*renderer.getPixelRatio());
    lanterns.material.uniforms.radius.value=scale*(level===3 ? .27 : .36)*renderer.getPixelRatio();
    const wrapStyle=getComputedStyle(svg.parentElement);
    const midX=parseFloat(wrapStyle.paddingLeft)+W/2, midY=parseFloat(wrapStyle.paddingTop)+H/2;
    // Allow the outermost focused piece and its outline to clear the rails.
    const margin=shortTable.matches&&zoom>1&&svg.matches(':focus-within')?24:0;
    const limitX=W*(zoom-1)/2+margin,limitY=H*(zoom-1)/2+margin;
    dx=G.MathUtils.clamp(dx,-limitX,limitX);
    dy=G.MathUtils.clamp(dy,-limitY,limitY);
    const cx=midX+dx-scale*(right+left)/2,cy=midY+dy-scale*(bottom+top)/2;
    camera.position.set(v*s*30,t*30,u*s*30);
    camera.up.set(-v*t,s,-u*t);
    camera.lookAt(0,0,0);
    camera.left=-cx/scale;camera.right=(w-cx)/scale;
    camera.top=cy/scale;camera.bottom=(cy-h)/scale;
    camera.updateProjectionMatrix();

    // Orthographic projection restricted to y=0 is affine. Apply exactly that
    // mapping to the native SVG so hits, labels and card flights share pixels.
    const box=svg.viewBox.baseVal,k=scale/Math.min(W/box.width,H/box.height);
    svg.style.setProperty('--projection',`matrix(${k*u},${k*v*t},${-k*v},${k*u*t},${cx-midX},${cy-midY})`);
    const overhead=zoom*Math.min(W/(right-left+.34),H/(high-low+.59));
    projectLabels(labels??=labelAnchors(svg),u,v,t,s,scale,overhead);
    draw();
  }
  // Invention adds its effects after the main SVG redraw.
  new MutationObserver(records=>{
    labels=null;
    if(active&&records.some(r=>[...r.addedNodes].some(n=>n.id==='swapFx')))layout();
  }).observe(svg,{childList:true});
  const game=document.getElementById('game');
  new MutationObserver(()=>{
    if(game.classList.contains('hidden'))endTour();
  }).observe(game,{attributes:true,attributeFilter:['class']});
  window.addEventListener('resize',()=>{if(tour)layout()});
  // Borrow the live meshes and lights without reparenting them or rebuilding shadows.
  const lift=new G.Scene(), ray=new G.Raycaster();
  const shade=new G.Mesh(new G.PlaneGeometry(2,2),new G.ShaderMaterial({
    depthWrite:false,depthTest:false,blending:G.CustomBlending,
    blendSrc:G.SrcAlphaFactor,blendDst:G.OneMinusSrcAlphaFactor,
    uniforms:{amount:{value:0}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'uniform float amount;void main(){gl_FragColor=vec4(0.,0.,0.,amount);}'
  }));
  shade.frustumCulled=false;
  shade.renderOrder=-1;
  lift.add(shade);
  // Draw on the cleared lift layer above the tile rim. Only lifted pieces
  // occlude the translucent caps, even on boards with tall scenery.
  let caps;
  function biomeCaps(hexes){
    const land=hexes.filter(h=>h.res!=='sea');
    const geometry=new G.CircleGeometry(.98,6,Math.PI/2).rotateX(-Math.PI/2);
    const material=new G.MeshBasicMaterial({transparent:true,depthWrite:false});
    const mesh=new G.InstancedMesh(geometry,material,land.length);
    land.forEach(({x,y,res},i)=>{
      mesh.setMatrixAt(i,new G.Matrix4().makeTranslation(x,.045,y));
      mesh.setColorAt(i,new G.Color(svg.biomeColour(res)));
    });
    return mesh;
  }
  const beacons=beaconLighting(scene);
  beacons.quality(quality);
  const lampsForLift=scene.children.filter(o=>o.isLight);
  let selected=null,amount=0,target=0,changedAt=0;
  function highlight(group){
    if(tour)group=null;
    if(group){
      selected=group;
      svg.classList.toggle('showNumbers',group.tokens);
    }
    target=group?1:0;
    changedAt=performance.now();
    draw();
  }
  // Blend onto the visible surfaces before water compositing. Keep the board's
  // depth buffer, so a nearby roof or bandit in front never receives the wash.
  const wash=new G.Scene();
  wash.overrideMaterial=new G.MeshBasicMaterial({color:0xfff8d6,transparent:true,
    depthWrite:false,side:G.DoubleSide,forceSinglePass:true});
  let tileGlow;
  function lightTile(h){
    if(h&&!tour)tileGlow={h,start:performance.now(),alpha:0,to:1};
    else if(tileGlow)Object.assign(tileGlow,{start:performance.now(),to:0});
    draw();
  }
  function fadeTile(now){
    const g=tileGlow,step=Math.max(0,now-g.start)/175;
    g.start=now;
    g.alpha+=G.MathUtils.clamp(g.to-g.alpha,-step,step);
    dirty=true;
    if(g.alpha!==g.to)draw();
    else if(!g.to)tileGlow=null;
  }
  function paintTile(eye){
    const {h,alpha}=tileGlow,i=latest.board.hexes.indexOf(h);
    if(i<0)return;
    try{
      for(const child of island.children)if(child.userData.tile!=null&&child.userData.tile!==i)
        child.geometry.setDrawRange(0,0);
      for(const mesh of [island,...island.children]){
        const starts=mesh.userData.starts;
        if(!starts)continue;
        mesh.geometry.setDrawRange(starts[i],starts[i+1]-starts[i]);
      }
      renderer.autoClear=false;
      wash.children.push(island);
      wash.overrideMaterial.opacity=.046*alpha;
      renderer.render(wash,eye);
      wash.children.length=0;
      for(const obj of objects.values()){
        const {corner,border}=obj.userData;
        if(h.verts.includes(corner)||h.edges.includes(border))wash.children.push(obj);
      }
      wash.overrideMaterial.opacity=.085*alpha;
      if(wash.children.length)renderer.render(wash,eye);
    }finally{
      for(const mesh of [island,...island.children])if(mesh.userData.count!=null||mesh.userData.tile!=null)
        mesh.geometry.setDrawRange(0,mesh.userData.count??Infinity);
      wash.children.length=0;
      renderer.autoClear=true;
    }
  }
  let previews=[],hovered,dots,focused;
  const placement=new G.Scene();
  function preparePlacement(){
    if(!previews.some(m=>m.userData.spot[0]==='e')){
      for(const mesh of previews)scene.add(mesh);
      return;
    }
    // Keep homes in the board pass for shadows and reflections. Share them
    // with this pass like paintLift does, without changing their parents.
    placement.children.push(...lampsForLift,...previews);
    for(const [id,obj] of objects)if(id.startsWith('home'))placement.children.push(obj);
  }
  function previewModels(v){
    // Drop borrowed references before disposing any previous previews.
    placement.children.length=0;
    for(const m of previews){
      scene.remove(m);
      optionalModel('outline cleanup '+m.userData.spot,()=>m.userData.outline.dispose());
      optionalModel('preview cleanup '+m.userData.spot,()=>{m.geometry.dispose();m.material.dispose()});
    }
    previews=[];
    hovered=focused=null;
    const spots=svg.previews||[];
    if(dots){
      for(const rim of dots.children){rim.geometry.dispose();rim.material.dispose();rim.dispose()}
      dispose(dots);dots.dispose();dots.material.dispose();dots=null;
    }
    svg.showOpening=null;
    // Brighten the real silhouette so the focus follows camera tilt and ship moorings.
    svg.focusPreview=id=>{
      const next=id&&(dots?hovered:previews.find(m=>m.userData.spot===id));
      if(next===focused)return;
      for(const mesh of [focused,next]){
        if(!mesh)continue;
        const on=mesh===next;
        optionalModel('highlight '+mesh.userData.spot,()=>mesh.userData.outline.focus(on));
      }
      focused=next;
      if(!dots)hovered=next;
      draw();
    };
    const opening=svg.dataset.kind==='setupSettlement';
    for(const spot of spots){
      const m=placementPreview(v,spot,style.trim,level);
      if(!m)continue;
      if(opening){
        m.scale.multiplyScalar(.82);
        m.material.emissive.set(spot.color);
        // The projected SVG supplies the larger hit areas for both renderers.
        const disc=new G.CircleGeometry(.13,24).rotateX(-Math.PI/2);
        const white=new G.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false,depthTest:false,fog:false,toneMapped:false});
        dots=new G.InstancedMesh(disc,white,spots.length);
        // A narrow plum edge shares the dots' instance transforms.
        const edge=new G.RingGeometry(.127,.159,32).rotateX(-Math.PI/2);
        const ink=white.clone();
        ink.color.set(0x351127);
        const rims=new G.InstancedMesh(edge,ink,spots.length);
        rims.instanceMatrix=dots.instanceMatrix;
        rims.renderOrder=6;
        dots.add(rims);
        dots.renderOrder=7;
        scene.add(dots);
        svg.showOpening=vertex=>{
          hovered=null;
          dots.count=0;
          const matrix=new G.Matrix4();
          for(const spot of spots){
            const {x,y}=v.board.vertices[spot.i];
            if(spot.i===vertex){
              hovered=m;
              m.position.set(x,m.position.y,y);
            }else dots.setMatrixAt(dots.count++,matrix.makeTranslation(x,.018,y));
          }
          rims.count=dots.count;
          rims.boundingSphere=dots.boundingSphere=null;
          dots.instanceMatrix.needsUpdate=true;
          dirty=true;
          draw();
        };
        svg.showOpening(Number(svg.querySelector('.openingSpot.chosen')?.dataset.v));
      }
      previews.push(m);
      if(opening)break;
    }
    const el=document.activeElement;
    if(svg.contains(el)&&el.matches('.buildGhost')){
      svg.focusPreview(el.dataset.spot||(el.dataset.v!=null?'v'+el.dataset.v:'e'+el.dataset.e));
    }
  }
  function pickPreview(x,y){
    if(tour||dots||!previews.length)return;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera);
    const hit=ray.intersectObjects(previews,false)[0];
    if(hovered!==hit?.object){hovered=hit?.object;draw()}
    return hovered?.userData.spot;
  }
  function pick(x,y){
    if(tour)return null;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera);
    const hits=[];
    for(const obj of objects.values())if(obj.userData.owner!=null)ray.intersectObject(obj,false,hits);
    return hits[0]?.object.userData.owner??null;
  }
  function paintLift(now){
    const step=Math.max(0,now-changedAt)/200;
    changedAt=now;
    amount+=G.MathUtils.clamp(target-amount,-step,step);
    svg.style.setProperty('--piece-dim',1-amount);
    if(amount!==target)draw();
    if(!amount){if(!target)svg.classList.remove('showNumbers');return}
    shade.material.uniforms.amount.value=.68*amount;
    if(selected.tokens){
      caps.material.opacity=.32*amount;
      lift.children.push(caps);
    }
    lift.children.push(...lampsForLift);
    for(const obj of objects.values())if(selected.owners.has(obj.userData.owner))lift.children.push(obj);
    renderer.autoClear=false;
    renderer.clearDepth();
    try{renderer.render(lift,camera)}
    finally{renderer.autoClear=true;lift.children.length=1}
  }
  function dispose(obj){scene.remove(obj);obj.geometry.dispose()}
  function sync(v,botMove=false){
    const resetView=!active||v.connection!==latest?.connection||document.hidden||
      v.seq<sequence||v.seq>sequence+1;
    labels=null;
    active=true;
    const b=v.board, key=JSON.stringify([b.hexes.map(h=>[h.x,h.y,h.res]),b.ports]);
    const tabletop=style.surface!=='ocean';
    const showRaiders=!!v.ck&&!v.sea;
    const fresh=showRaiders!==!!fleet||signature!==key||tabletop!==uniforms.tabletop.value;
    if(finish!==style.surface){
      water.setFinish(style.surface);
      surface.position.copy(water.position);
      finish=style.surface;
    }
    if(v.spectator){
      const choosing=svg.querySelector('.v-target,.e-target,.hex-target');
      ambient=v.phase==='main'&&!choosing&&!v.pending&&!v.trade;
      if(choosing){focus=flyStart=null;orbitTime=0;reset()}
    }
    const picking=tour?.spectate&&svg.querySelector('.v-target,.e-target,.hex-target');
    if(tour&&((fresh&&!rebuilding)||picking||(!tour.spectate&&turn!==v.turnNo)||
      sequence!==v.seq&&(!tour.spectate||v.pending||v.trade||v.phase==='over')))endTour();
    if(fresh&&!rebuilding||v.seq<sequence)heat.length=0;
    else if(latest&&v.seq!==sequence){
      const now=performance.now();
      heat.push(...activity(latest,v,now));
      while(heat.length>48||heat[0]?.time<now-18000)heat.shift();
    }
    // Live transitions also sound under reduced motion and during a metro shot.
    if(!fresh&&!resetView&&latest&&sequence!==v.seq){
      if(Object.entries(v.ck?.units||{}).some(([id,u])=>u.active&&latest.ck?.units[id]?.active===false))chime('ignite');
    }
    turn=v.turnNo;sequence=v.seq;latest=v;
    if(fresh){
      sun.position.set(-6,level===3?5.65:8,-4);
      if(island){
        caps.dispose();
        caps.geometry.dispose();
        caps.material.dispose();
        works.dispose();
        if(island.material.userData.wind)island.material.dispose();
        for(const o of island.children){o.geometry.dispose();o.material.dispose();o.dispose?.()}
        dispose(island);
      }
      water.setCoast(b.hexes,b.ports);
      fleet?.dispose();
      world?.dispose();
      atmosphere?.dispose();
      atmosphere=level===3?air(scene,plus,tabletop,motion):null;
      town?.dispose();
      town=plus?village(scene,b,tabletop,offshore):null;
      shadowAt=-Infinity;
      world=life(scene,b,level,plus,tabletop,offshore,showRaiders);
      uniforms.skerries.value.set(level?world.shore.left:-100,world.shore.right);
      if(level===3)uniforms.convoy.value=world.convoy;
      island=terrain(b,level,tabletop);
      caps=biomeCaps(b.hexes);
      if(level>=2){
        // Move only elevated green foliage. Keep the tile rims and hit plane still.
        const wind={value:0};
        island.material=island.material.clone();
        island.material.userData.wind=wind;
        island.material.onBeforeCompile=shader=>{
          shader.uniforms.wind=wind;
          shader.vertexShader='varying vec3 soil; uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            soil=position;
            if(color.g>1.45*max(color.r,color.b)){
              transformed.x+=.044*max(0.,position.y-.16)*sin(1.8*wind+position.x*1.2+position.z);
            }`);
          shader.fragmentShader=`
            varying vec3 soil;
            uniform sampler2D grainMap;
            float grain(vec2 p){
              vec2 f=fract(p);
              return texture2D(grainMap,(floor(p)+f*f*(3.-2.*f)+.5)/127.).r;
            }
          `+shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 uv=soil.xz+vec2(.43,.83)*soil.y;
            float chip=grain(uv*16.)*.28+grain(uv*48.)*.32+grain(uv*119.)*.4;
            float crack=1.-smoothstep(.01,.087,abs(grain(uv*8.+.36*chip)-.49));
            float cliff=smoothstep(.18,.36,soil.y);
            float leaf=step(diffuseColor.r*1.12,diffuseColor.g);
            float grime=cliff*(1.-leaf)*crack;
            diffuseColor.rgb*=.52+chip*.94-grime*.31;
            diffuseColor.rgb*=vec3(1.+.06*chip,1.,.95);
          `);
          shader.uniforms.grainMap=uniforms.lattice;
        };
      }
      scene.add(island);
      works=construction(island,world,town,level);
      bounds=[...b.vertices.map(p=>({...p,r:.14})),...b.ports.map(p=>({...p,r:.42}))];
      fleet=null;
      if(showRaiders){
        const lane=shippingLane(b);
        fleet=raiders(world.root,lane);
        for(let i=0;i<32;i++){
          const a=i*Math.PI/16;
          bounds.push({x:lane.cx+lane.rx*Math.cos(a),y:lane.rz*Math.sin(a),r:.85});
        }
      }
      focus=flyStart=null;
      if(signature!==key)reset();
      signature=key;
    }
    previewModels(v);
    if(town)optionalModel('village update',()=>town.sync(v,worldTime,!motion.matches&&!fresh&&!resetView));
    if(!shot&&style.camera&&!fresh&&v.phase==='over'&&!watching&&!motion.matches&&level){
      focus=null;flyStart={time:performance.now(),yaw};
    }
    watching=v.phase==='over';
    const stamp=JSON.stringify([v.looks,v.buildings,v.roads,v.sea?.ships,v.robber,v.sea?.pirate,
      v.ck?.raids,v.ck?.units,v.ck?.merchant,v.players.map(p=>[p.color,p.landings])]);
    if(fresh||resetView||stamp!==lastPieces){
      shadowDirty=true;
      clearings(island,v);
      const start=performance.now();
      building=works.sync(v,start,fresh||resetView||restyling,motion.matches).running;
      relight(v);
      const next=pieces(v,style.trim,level);
      moves=[];
      for(const [id,obj] of next){
        if(obj.userData.home)obj.material=litHome(obj.material);
        scene.add(obj);
        if(id.startsWith('home')&&shot?.replaces(obj.userData.corner))continue;
        if(fresh||resetView||motion.matches||restyling||id.startsWith('junctions'))continue;
        // Existing ships may settle into a new berth after a nearby build.
        if(id.startsWith('ship')&&objects.has(id))continue;
        const source=objects.get(id)||(id.startsWith('ship')&&[...objects].find(([k])=>k.startsWith(id.split('-')[0]+'-')&&!next.has(k))?.[1]);
        const to=obj.position.clone(),from=source?source.position.clone():to.clone().add(new G.Vector3(0,.42,0));
        if(from.distanceTo(to)>.001){
          const kind=id.match(/^[a-z]+/)[0];
          const construct=['home','road','ship'].includes(kind);
          moves.push({obj,from,to,botMove,start,kind,construct,original:kind==='home'||(plus&&kind==='road')?obj.geometry.attributes.position.array.slice():null});
          if(!shot && style.camera && v.phase!=='setup' && !watching && zoom===1 && level && !v.pending && !v.trade &&
            (kind==='home' || kind==='pirate' || kind==='ship' || kind==='bandit')){
            const span=Math.max(1,...bounds.map(b=>Math.hypot(b.x,b.y)));
            focus={start,x:(to.x*Math.cos(yaw)-to.z*Math.sin(yaw))/span,y:(to.x*Math.sin(yaw)+to.z*Math.cos(yaw))/span};
          }
        }
      }
      objects.forEach(dispose);
      objects=next;
      beacons.sync(objects);
      survey(v);
      lastPieces=stamp;restyling=false;
    }
    preparePlacement();
    fleet?.sync(v.ck,performance.now(),fresh||resetView,motion.matches);
    if(!motion.matches)world.sync(v,worldTime,works.ready,fresh||resetView);
    rebuilding=false;
    layout();
  }
  // Use the camera's padded play area, not the rotated SVG bounding box.
  svg.panFocus=el=>{
    if(!active||!svg.clientHeight)return;
    if(shortTable.matches&&bounds){
      // Keep the projected board roughly 340 CSS pixels high during navigation.
      const minimum=Math.min(3,Math.max(1,340/svg.clientHeight));
      if(zoom<minimum){adjust(minimum/zoom);layout()}
    }
    if(zoom<=1)return;
    const rect=el.getBoundingClientRect(),wrap=svg.parentElement;
    const box=wrap.getBoundingClientRect(),css=getComputedStyle(wrap);
    const left=box.left+parseFloat(css.paddingLeft),top=box.top+parseFloat(css.paddingTop);
    const shift=(lo,hi,start,size)=>{
      if(shortTable.matches&&(lo<start+10||hi>start+size-10))return start+(size-lo-hi)/2;
      return Math.max(0,start+6-lo)+Math.min(0,start+size-6-hi);
    };
    dx+=shift(rect.left,rect.right,left,svg.clientWidth);
    dy+=shift(rect.top,rect.bottom,top,svg.clientHeight);
    layout();
  };
  // Pointer events can arrive faster than the display. Update camera state
  // immediately, but only reproject labels and targets once per frame.
  let cameraFrame;
  function queueLayout(){
    cameraFrame??=requestAnimationFrame(()=>{cameraFrame=null;layout()});
  }
  function adjust(factor,x=0,y=0,panX=0,panY=0){
    focus=null;
    flyStart=null;
    const next=G.MathUtils.clamp(zoom*factor,1,3.5);
    dx=x+(dx-x)*next/zoom+panX;dy=y+(dy-y)*next/zoom+panY;
    zoom=next;queueLayout();
  }
  return {metroShot,pickPreview,pick,highlight,lightTile,renderer,sync,layout,adjust,tour:startTour,restyle(){sun.position.set(-6,level===3?5.65:8,-4);lastPieces=null;restyling=true;focus=flyStart=null;reset()},reset(){focus=flyStart=null;reset();layout()},
    quality(value){
      if(tour?.replay)endTour();
      rebuilding=true;
      beacons.quality(value);
      lampsForLift.splice(0,lampsForLift.length,...scene.children.filter(o=>o.isLight));
      plus=value===4;level=Math.min(3,value);
      previousTick=-Infinity;
      weatherTime=null;
      uniforms.flash.value=uniforms.morning.value=uniforms.focus.value=0;
      lanterns.material.uniforms.ambient.value=plus;
      flyStart=null;
      signature=null;
      slow=0;reduced=false;
      renderer.shadowMap.enabled=level>0;
      board.dispose();optics();
      board.samples=samples();
      uniforms.detail.value=level;
    },
    pinch(factor,x,y,panX,panY){
      const box=canvas.getBoundingClientRect(),pad=getComputedStyle(svg.parentElement);
      adjust(factor,x-box.left-parseFloat(pad.paddingLeft)-svg.clientWidth/2,
        y-box.top-parseFloat(pad.paddingTop)-svg.clientHeight/2,panX,panY);
    },
    drag(x,y,orbit){
      focus=flyStart=null;
      const delta=cameraDrag(x,y,zoom,orbit);
      dx+=delta.dx;dy+=delta.dy;yaw+=delta.yaw;
      tilt=G.MathUtils.clamp(tilt+delta.tilt,0,.94);
      queueLayout();
    },
    stop(){endTour();tileGlow=null;amount=target=0;svg.classList.remove('showNumbers');svg.style.removeProperty('--piece-dim');focus=flyStart=null;active=false;lastTime=null;cancelAnimationFrame(frame);frame=0}
  };
}
