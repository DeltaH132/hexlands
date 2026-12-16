import {shippingLane,cruise,limits} from './islands.js';
import * as G from './three.js';
import {Model,vessel} from './models.js';

const tau=2*Math.PI, brown=0x643925, gold=0xffc550;
const lerp=(a,b,t)=>a+(b-a)*t;

// Trace the actual continuous route, including switches of transport at a home.
export function route(v,owner){
  if(owner==null)return [];
  const {edges,vertices}=v.board,used=new Set(),path=[];
  let best=[];
  function visit(i,sea){
    if(path.length>best.length)best=path.slice();
    const block=v.buildings[i]||v.ck?.units[i];
    if(path.length&&block&&block.owner!==owner)return;
    for(const k of vertices[i].edges){
      const water=v.sea?.ships[k]!=null;
      if(used.has(k)||v.roads[k]!==owner||
        (path.length&&water!==sea&&!v.buildings[i]))continue;
      const [a,b]=edges[k].v,j=a===i?b:a;
      used.add(k);path.push([i,j,k]);visit(j,water);path.pop();used.delete(k);
    }
  }
  const starts=new Set();
  for(const k in v.roads)if(v.roads[k]===owner)for(const i of edges[k].v)starts.add(i);
  for(const i of starts)visit(i);
  return best;
}

// Hex roads have unit length. Round guarded corners through the open sector
// between the two roads, stopping short of a garrison at either endpoint.
export function streetPoint(pts,forts,f,cart){
  const n=pts.length-1,r=cart? .498:.35;
  const j=Math.round(f),center=pts[j];
  if(forts[j]&&Math.abs(f-j)<r){
    const before=pts[j-1]||pts[j+1],after=pts[j+1]||pts[j-1];
    const a=Math.atan2(before.y-center.y,before.x-center.x);
    const b=Math.atan2(after.y-center.y,after.x-center.x);
    const arc=Math.atan2(Math.sin(b-a),Math.cos(b-a));
    const theta=a+arc*(.5+(f-j)/(2*r));
    const heading=j===0? -b:j===n?Math.PI-a:-theta-Math.sign(arc)*Math.PI/2;
    return {x:center.x+r*Math.cos(theta),y:center.y+r*Math.sin(theta),heading};
  }
  const k=Math.min(n-1,Math.floor(f)),a=pts[k],b=pts[k+1],l=f-k;
  const heading=Math.atan2(a.y-b.y,b.x-a.x);
  const offset=(forts[k]||forts[k+1])?0:.04;
  return {x:lerp(a.x,b.x,l)+offset*Math.sin(heading),
    y:lerp(a.y,b.y,l)+offset*Math.cos(heading),heading};
}

function person(color,job){
  const m=new Model(),guard=job==='guard';
  m.drum(color,0,.083,0,.037,.076,.026,7);
  m.ball(0xf3b17d,0,.143,0,.028,.031,.029);
  m.drum(guard?0xb5c6cc:brown,0,.171,0,.034,.035,.016,7);
  if(guard)m.box(gold,0,.196,0,.037,.023,.009);
  else m.drum(0xe69c42,0,.16,0,.051,.008,.05,8);
  const body=m.mesh();
  const limbs=[];
  for(const side of [-1,1]){
    const l=new Model();
    l.box(0x323142,0,-.029,0,.021,.06,.019);
    l.box(brown,.005,-.058,0,.029,.014,.019);
    const leg=l.mesh();leg.position.set(0,.062,.015*side);body.add(leg);
    limbs.push(leg);
  }
  const hand=new Model();
  hand.box(color,.027,0,0,.067,.021,.019);
  hand.ball(0xf3b17d,.06,0,0,.013,.013,.013);
  if(job==='wood'||job==='wheat'){
    hand.box(brown,.063,.026,0,.011,.112,.012);
    if(job==='wood')hand.box(0xacc1ca,.081,.072,0,.047,.035,.013);
    else for(let j=0;j<6;j++)hand.box(0xf7dda0,.069+j*.011,.078-.0019*j*j,0,.017,.009,.011,0,-j*.27);
  }
  if(guard)hand.drum(0xb6cbd3,.062,.03,0,.037,.017,.036,8);
  const arm=hand.mesh();arm.position.set(0,.106,.032);body.add(arm);
  body.userData.stride=(t,work)=>{
    limbs[0].rotation.z=.52*Math.sin(t);limbs[1].rotation.z=-limbs[0].rotation.z;
    arm.rotation.z=work?-.12+1.11*Math.cos(t*.58):-.77-.35*Math.sin(t);
    body.rotation.z=work?-.33+.31*Math.cos(t*.58):.05*Math.cos(t);
  };
  return body;
}

function wagon(){
  const m=new Model();
  m.box(0x9c5527,-.093,.071,0,.149,.061,.119);
  for(const side of [-1,1]){
    m.box(brown,.004,.068,side*.048,.239,.012,.014);
    m.ball(0x322223,-.105,.046,side*.065,.048,.048,.013);
    m.ball(gold,-.105,.046,side*.077,.014,.014,.009);
  }
  for(let j=-1;j<=1;j++)m.ball(0xffd775,-.095+j*.036,.112,0,.026,.024,.051);
  m.ball(0x934f2c,.116,.104,0,.089,.046,.042);
  m.box(brown,.183,.148,0,.049,.092,.051,0,-.53);
  m.ball(0xab6036,.224,.179,0,.049,.026,.026,0,-.29);
  m.box(0x322125,.023,.081,0,.021,.085,.018,0,-.42);
  for(const z of [-.017,.017])m.box(brown,.202,.207,z,.011,.028,.012);
  const horse=m.mesh(),legs=[];
  for(const side of [-1,1])for(const x of [.067,.166]){
    const l=new Model();l.box(brown,0,-.043,0,.018,.089,.018);
    const leg=l.mesh();leg.position.set(x,.089,.024*side);horse.add(leg);legs.push(leg);
  }
  horse.userData.stride=t=>legs.forEach((leg,i)=>leg.rotation.z=(i===0||i===3?1:-1)*.48*Math.sin(t));
  return horse;
}

function cetacean(whale){
  const m=new Model(),c=whale?0x223953:0x527689;
  m.ball(c,0,0,0,.28,.091,.092);
  m.ball(0xadcdd0,.044,-.037,0,.211,.064,.078);
  m.stone(c,-.213,0,0,.19,.048,.055);
  m.stone(c,-.066,.084,0,.046,.078,.012,0,.38);
  if(!whale)m.ball(c,.267,0,0,.086,.021,.029);
  for(const side of [-1,1]){
    m.stone(c,-.37,0,side*.077,.062,.015,.105,side*.59);
    m.stone(c,.02,-.053,side*.111,.053,.019,.115,side*.68);
    m.ball(0x101922,.17,.013,side*.073,.01,.011,.012);
  }
  return m.mesh();
}

function scaffold(){
  const m=new Model();
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    m.drum(brown,.44*Math.cos(a),.33,.44*Math.sin(a),.012,.68,.012,5);
    for(const y of [.22,.45,.645])m.box(0xd0984c,.408*Math.cos(a+.393),y,.408*Math.sin(a+.393),.35,.021,.065,Math.PI/2-a-.393);
  }
  return m.mesh();
}

function remove(o){
  o.removeFromParent();
  o.traverse(n=>{n.geometry?.dispose();if(n.userData.owned)n.material.dispose()});
}

export function village(scene,board,tabletop=false,offshore=o=>o){
  const root=new G.Group(),traffic=new G.Group(),effects=new G.Group();
  root.add(traffic,effects);scene.add(root);
  const actors=[],travel=[],events=[],jobs=new Map();
  let prev,stamp,harvest,clock=0;
  function add(o,fn,list=actors){
    (list===actors?root:traffic).add(o);
    list.push(t=>fn(o,t));
    return o;
  }
  function event(o,duration,fn){
    const start=clock;effects.add(o);
    events.push({o,start,duration,fn});
  }
  board.hexes.forEach((h,i)=>{
    if(h.res==='wood'||h.res==='wheat'){
      const job={until:-1};jobs.set(i,job);
      const worker=add(person(h.res==='wood'?0xc44422:0x246da0,h.res),(o,t)=>{
        const busy=t<job.until,phase=i*13+t*.69;
        o.position.set(h.x+.24*Math.sin(phase),.136+.01*Math.sin(t*7),h.y+.55+.061*Math.cos(phase));
        o.rotation.y=Math.cos(phase)>0? .48:2.63;
        o.userData.stride((busy?13:6)*t+i,busy||Math.sin(phase)>.22);
      });
      worker.userData.tile=i;
    }
  });
  if(!tabletop)coastalLife();
  function coastalLife(){
    const {cx,rx,rz}=shippingLane(board);
    // Share the schooners' pace so each group stays in a gap between boats.
    for(let j=0;j<4;j++){
      const whale=j===3;
      add(offshore(cetacean(whale)),(o,t)=>{
        const a=t*cruise+(whale?Math.PI:.85+j*.19),jump=t*2.15-j*.95;
        o.scale.setScalar(whale?1.87:.66);
        o.position.set(cx+rx*Math.cos(a),whale?-.206+.085*Math.sin(t*.75):-.21+.262*Math.sin(jump),rz*Math.sin(a));
        o.rotation.y=Math.atan2(-rz*Math.cos(a),-rx*Math.sin(a));
        o.rotation.z=whale? .085*Math.cos(t*.75):.63*Math.cos(jump);
      });
    }
    // Seed spray along exposed edges only. One mesh for the entire coast.
    const spray=new Model();
    board.hexes.forEach((h,i)=>{
      if(h.res==='sea')return;
      h.edges.forEach((edge,j)=>{
        if(board.edges[edge].hexes.some(k=>k!==i&&board.hexes[k].res!=='sea'))return;
        const a=j*Math.PI/3;
        for(let n=-3;n<=3;n++){
          const d=1.052+.092*Math.cos(n*67+edge);
          spray.stone(0xbdfafa,h.x+d*Math.cos(a)-n*.129*Math.sin(a),-.174,h.y+d*Math.sin(a)+n*.129*Math.cos(a),.024,.034,.022);
        }
      });
    });
    const foam=spray.mesh();
    foam.castShadow=false;
    const vertices=foam.geometry.attributes.position;
    const rest=vertices.array.slice();
    add(foam,(_,t)=>{
      for(let i=0;i<vertices.count;i+=60){
        const q=Math.max(0,Math.sin(2.62*t+rest[i*3]*4+rest[i*3+2]*2));
        const y=.129*q**5;
        for(let j=i;j<Math.min(vertices.count,i+60);j++)vertices.setY(j,rest[j*3+1]+y);
      }
      vertices.needsUpdate=true;
    });
  }
  const fishing=[];
  if(!tabletop){
    const {left,right}=limits(board);
    const {cx,rx,rz}=shippingLane(board,left,right);
    // Reserve the whole turning circle, including the hull, before launching.
    const reach=.55,beam=.41,clearance=reach+.26;
    for(const [i,p] of board.ports.entries()){
      if(fishing.length>=Math.ceil(board.ports.length/3))break;
      const r=Math.hypot(p.x,p.y)||1,u=p.x/r,v=p.y/r;
      const x=p.x+u,z=p.y+v;
      if(Math.hypot(x-left,z-.25)<1.75+clearance ||
         Math.hypot(x-right,z+.84)<1.75+clearance ||
         Math.hypot((x-cx)/rx,z/rz)+(clearance+.85)/Math.min(rx,rz)>1 ||
         board.hexes.some(h=>h.res!=='sea'&&Math.hypot(x-h.x,z-h.y)<1+clearance) ||
         board.ports.some(q=>q!==p&&Math.hypot(x-q.x,z-q.y)<clearance+.4))continue;
      const skiff=vessel(0xc87940);skiff.scale.setScalar(.49);
      fishing.push({x,z,skiff});
      add(offshore(skiff),(o,t)=>{
        // Rotate a local oval into the port's outward frame. The bow is +X.
        const a=t*.23+i,c=Math.cos(a),s=Math.sin(a);
        o.position.set(x-u*reach*c-v*beam*s,.012*Math.sin(3*t+i)-.114,z-v*reach*c+u*beam*s);
        o.rotation.y=Math.atan2(-v*reach*s-u*beam*c,u*reach*s-v*beam*c);
        o.rotation.z=.08*Math.cos(2*t);
      });
    }
  }

  function streets(v){
    const signature=JSON.stringify([v.roads,v.buildings,v.sea?.ships,v.ck?.units]);
    if(signature===stamp)return;
    stamp=signature;travel.length=0;
    // Fishing boats are scenery. Yield the approach to playable ships.
    const ships=Object.keys(v.sea?.ships||{}).map(k=>{
      const [a,b]=board.edges[k].v.map(i=>board.vertices[i]);
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    });
    for(const {x,z,skiff} of fishing){
      skiff.visible=!ships.some(p=>Math.hypot(x-p.x,z-p.y)<1.6);
    }
    [...traffic.children].forEach(remove);
    const colors=v.players.map(p=>p.color);
    for(let p=0;p<colors.length;p++){
      const line=route(v,p).filter(([, ,e])=>v.sea?.ships[e]==null);
      // Only traverse adjacent road segments. A sea link breaks the land path.
      let chain=[];
      for(const [a,b] of line){
        if(chain.length&&chain.at(-1)!==a)break;
        if(!chain.length)chain.push(a);
        chain.push(b);
      }
      if(chain.length<2)continue;
      const pts=chain.map(k=>board.vertices[k]),n=pts.length-1;
      const forts=chain.map(k=>!!v.ck?.units[k]);
      for(let j=0;j<(n>1?3:1);j++){
        const cart=j===1;
        add(cart?wagon():person(colors[p]),(o,t)=>{
          const u=(t*(cart? .39:.31)+j*n*.62+p)%(2*n);
          const {x,y,heading}=streetPoint(pts,forts,u<n?u:2*n-u,cart);
          o.position.set(x,.233+.007*Math.sin(11*t),y);
          o.rotation.y=heading+(u<n?0:Math.PI);
          o.userData.stride(t*11+j,false);
        },travel);
      }
    }
    for(const [k,b] of Object.entries(v.buildings)){
      if(b.type!=='city')continue;
      const p=board.vertices[k];
      add(person(colors[b.owner],'guard'),(o,t)=>{
        const a=.64*t+Number(k);
        o.position.set(p.x+.456*Math.cos(a),.144,p.y+.456*Math.sin(a));
        o.rotation.y=-a-Math.PI/2;o.userData.stride(8*t,false);
      },travel);
    }
  }

  function fireworks(p,color,delay){
    const m=new Model();
    for(let j=0;j<39;j++){
      const z=1-2*j/39,r=Math.sqrt(1-z*z),a=j*2.4;
      m.stone(j%3?color:0xffeaa1,r*Math.cos(a),z,r*Math.sin(a),.045,.046,.045);
    }
    const o=m.mesh();o.material=new G.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:G.AdditiveBlending});
    o.userData.owned=true;
    event(o,delay+1.75,(o,age)=>{
      const t=age-delay;
      o.visible=t>=0;
      o.position.set(p.x,.7+2.4*t-1.32*t*t,p.y);
      o.scale.setScalar(.016+.86*Math.max(0,1-Math.exp(-3*(t-.32))));
      o.material.opacity=Math.min(1,1.75-t);
    });
  }
  function changes(v){
    const homes=Object.entries(v.buildings);
    if(v.robber!==prev.robber&&board.hexes[v.robber]){
      const p=board.hexes[v.robber];
      const m=new Model();
      for(let i=0;i<10;i++)m.ball(0x28394c,.38*Math.sin(i*4),.08*Math.sin(i),.34*Math.cos(i*4),.29,.149,.23);
      const cloud=m.mesh();cloud.material=new G.MeshBasicMaterial({color:0x21304b,transparent:true,depthWrite:false});cloud.userData.owned=true;
      event(cloud,4,(o,t,f)=>{
        o.position.set(p.x+.18*f,.83,p.y);o.rotation.y=t*.17;
        o.material.opacity=.52*Math.sin(Math.PI*f);
      });
    }
    for(const [k,b] of homes)if(b.type==='city'&&prev.homes[k]!==b.type){
      const p=board.vertices[k];
      event(scaffold(),1.55,(o,t,f)=>{
        o.position.set(p.x,0,p.y);o.scale.y=Math.min(1,8*f,4*(1-f));
      });
    }
    if(v.longestRoad!=null&&v.longestRoad!==prev.road){
      const steps=route(v,v.longestRoad);
      for(const [i,[a,b]] of steps.entries()){
        const x=board.vertices[a],y=board.vertices[b],m=new Model();
        m.box(gold,0,0,0,.97,.044,.104);
        const bar=m.mesh();bar.material=new G.MeshBasicMaterial({color:0xffda4b,transparent:true,depthTest:false});bar.userData.owned=true;
        event(bar,5,(o,t,f)=>{
          const q=G.MathUtils.clamp(f*1.72*steps.length-i,0,1);
          o.visible=q>0;o.scale.x=q;o.material.opacity=Math.min(.92,4*(1-f));
          o.position.set(lerp(x.x,y.x,q/2),.273,lerp(x.y,y.y,q/2));o.rotation.y=Math.atan2(x.y-y.y,y.x-x.x);
        });
      }
    }
    if(v.largestArmy!=null&&v.largestArmy!==prev.army){
      const capital=homes.filter(([,b])=>b.owner===v.largestArmy).sort((a,b)=>Number(b[1].type==='city')-Number(a[1].type==='city'))[0];
      if(capital)for(let i=-2;i<=2;i++){
        const p=board.vertices[capital[0]];
        event(person(v.players[v.largestArmy].color,'guard'),5,(o,t,f)=>{
          o.position.set(p.x+.168*i,.19,p.y+.46+.45*Math.max(0,1-t*.61));
          o.rotation.y=Math.PI/2;o.scale.setScalar(Math.min(1.25,12*f,9*(1-f)));o.userData.stride(Math.min(t,1.64)*10,false);
        });
      }
    }
    if(v.winner!=null&&prev.winner==null){
      const sites=homes.filter(([,b])=>b.owner===v.winner);
      if(sites.length)for(let i=0;i<16;i++)fireworks(board.vertices[sites[i%sites.length][0]],i%2?0xffb62c:v.players[v.winner].color,i*.56);
    }
  }
  function sync(v,now,animate){
    clock=now*.001;streets(v);
    if(animate&&prev){
      changes(v);
      if(v.harvest?.turn!==harvest&&v.harvest?.turn===v.turnNo)
        for(const {h} of v.harvest.sources||[])if(jobs.has(h))jobs.get(h).until=clock+3.2;
    }
    harvest=v.harvest?.turn;
    prev={road:v.longestRoad,army:v.largestArmy,winner:v.winner,robber:v.robber,
      homes:Object.fromEntries(Object.entries(v.buildings).map(([k,b])=>[k,b.type]))};
    tick(now);
  }
  function tick(now){
    clock=now*.001;
    for(const fn of actors)fn(clock);
    for(const fn of travel)fn(clock);
    for(let i=events.length-1;i>=0;i--){
      const {o,fn,start,duration}=events[i],age=clock-start;
      if(age>=duration){remove(o);events.splice(i,1)}
      else fn(o,age,age/duration);
    }
  }
  return {sync,tick,root,dispose(){remove(root)}};
}
