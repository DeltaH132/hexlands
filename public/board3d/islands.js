import {plots} from './plots.js';
import {cascade} from './weather.js';
import {headlands,mineCart} from './miniatures.js';
import {Model,vessel} from './models.js';
import * as G from './three.js';

const stone=[0x494555,0x856755,0x956f54,0xa8896b,0x635757];
const fir=[0x165241,0x217551,0x689940];
function tree(m,x,y,z,h){
  m.drum(0x603920,x,y+h*.21,z,.025,h*.42,.02,5);
  fir.forEach((c,i)=>m.drum(c,x,y+h*(.36+.2*i),z,h*(.32-i*.056),h*.53,0,7,i));
}

// Keep decorative skerries outside the playable footprint, including ports.
export function limits(board){
  const points=[...board.vertices,...board.ports];
  const right=Math.max(...points.map(p=>p.x))+1.6;
  const left=Math.min(...points.map(p=>p.x))-1.61;
  return {left,right};
}

export function islands(board,level=0){
  const m=new Model(),{left,right}=limits(board);
  for(const [x,z] of [[right,-.84],[left,.25]]){
    const tall=x===left;
    if(tall&&!level)continue;
    for(let i=0;i<45;i++){
      const a=i*2.4,r=.16+Math.sqrt(i/45)*.79;
      const h=(1-r)*(tall?1.32:.98)+.07*Math.sin(7*i);
      const X=x+r*Math.sin(a),Z=z+r*.76*Math.cos(a);
      if(tall&&Z>.42&&Math.abs(X-x)<.39)continue;
      m.stone(stone[i%5],X,h*.42-.16,Z,.23,h*.74+.1,.22,a);
      if(i%3===1&&r<.72){
        m.stone(0x679638,X,h-.088,Z,.25,.089,.2,a);
        if(Z<z||Math.abs(x-X)>.41)tree(m,X,h-.06,Z,.27+r*.32);
      }
    }
    for(let i=0;i<22;i++){
      const a=i*2.4,r=1.02+.4*Math.sin(a*3)+.16*Math.sin(4*i);
      const X=x+r*Math.sin(a),Z=z+r*Math.cos(a);
      m.stone(stone[i%5],X,-.167,Z,.063+i%4*.032,.058+i%5*.032,.12,a);

    }
    if(tall){
      for(let k=0;k<23;k++){
        const X=x+(k%2?1:-1)*(.29+.41*Math.abs(Math.sin(k*.79)));
        const Z=z+.12+Math.cos(k*4.7)*.52;
        if(Z>.45&&Math.abs(X-x)<.39)continue;
        const H=(1.39-(Z-z)*.91)*(1.35-Math.abs(X-x))+.17*Math.sin(k*2.);
        m.stone(stone[k%5],X,H*.38-.12,Z,.23,H*.66,.23,k);
        m.stone(0x4f842d,X,H-.124,Z,.22,.092,.19,k);
        if(k%3===0)tree(m,X,H-.1,Z,.325+.1*Math.sin(k));
      }
      for(let i=-3;i<=3;i++){
        const X=x+i*.147;
        m.stone(stone[(i+3)%5],X,.892,z-.32,.22,.49,.277,i);
        m.stone(0x74a139,X,1.297,z-.32,.217,.093,.266,i);
        tree(m,X,1.316,z-.32,.404+.119*Math.sin(3.8*i));
      }
      // Two shelves of water descending from a high pool.
      for(let i=0;i<2;i++){
        const y=1.16-i*.615,Z=z+.34+i*.35;
        m.stone(0x504854,x,y-.45,Z-.15,.52,.423,.398);
        // An irregular mossy bank frames the stream above each drop.
        for(const side of [-1,1])for(let j=0;j<8;j++){
          const a=j/7,px=x+side*(.264+.061*Math.sin(Math.PI*a)),pz=Z+.051-a*(i? .148:.443);
          m.stone(stone[(j+2)%5],px,y-.012,pz,.081,.095+.034*Math.cos(j*9),.113,j);
          if(j%3)m.stone(0x598643,px,y+.069,pz,.083,.027,.084,j);
        }
        // Lip rocks and a broad, low patch of foam at each impact.
        for(const side of [-1,1])for(let j=0;j<6;j++){
          m.stone(stone[(j+i)%5],x+side*(.307+.035*Math.sin(j*4)),y-.085-.104*j,
            Z+.107+j*.051,.09,.145,.126,j);
        }
        for(let k=0;k<44;k++){
          const a=k*2.4,r=Math.sqrt(k/44);
          m.stone(k%3?0xaff4f1:0xf4ffff,x+.317*r*Math.cos(a),i?-.132:.597,
            Z+.391+.096*r*Math.sin(a),.047,.015+.018*(1-r),.043,a);
        }
      }
    }else{
      for(let i=0;i<9;i++){
        const a=2.399*i,r=.63;
        tree(m,x+r*Math.cos(a),.198,z+.5*Math.sin(a),.22+.15*Math.abs(Math.sin(i)));
      }
      m.drum(0x554153,x,.56,z,.38,.31,.319,10);
      m.drum(0xffe6b6,x,.71,z,.333,.07,.33);
      for(let j=0;j<5;j++){
        const r=.238-j*.018;
        m.drum(j%2?0xcd4026:0xfff0c6,x,.823+j*.18,z,r,.181,r-.018,16);
        m.box(0x203248,x,.82+j*.18,z+r-.01,.048,.088,.026);
      }
      for(const y of [1.66,1.93])m.drum(0x293943,x,y,z,.225,.061,.232,14);
      m.drum(0xffcf41,x,1.79,z,.143,.23);
      for(let j=0;j<8;j++)m.drum(0x48343a,x+.157*Math.cos(j*.785),1.79,z+.157*Math.sin(j*.785),.014,.23,.014,5);
      m.drum(0xae3627,x,2.06,z,.253,.252,.016,12);
      m.ball(0xffbf35,x,2.205,z,.046,.057,.046);
    }
  }
  if(level===3){
    headlands(m,left,right);
    for(const [X,Z] of [[left,.25],[right,-.84]])for(let i=0;i<100;i++){
      const a=i*2.399,r=.68+.205*Math.sin(i*3.8);
      const y=(1-r)*(X===left?1.69:1.11);
      const x=X+r*Math.cos(a),z=Z+r*.92*Math.sin(a);
      if(X===left && z>.47 && Math.abs(x-X)<.4)continue;
      m.stone(stone[i%5],x,y*.31-.134,z,.126,y*.65,.123,a);
      if(i%3===0)m.stone(0x5c832b,x,y*.91-.133,z,.128,.049,.135,a);
    }
  }
  const mesh=m.mesh();
  mesh.userData={left,right};
  return mesh;
}

function worker(color){
  const m=new Model();
  m.drum(color,0,.086,0,.052,.091,.039,7);
  m.ball(0xc98454,0,.158,0,.043,.049,.041);
  m.drum(0xdd933a,0,.192,0,.07,.044,.028,9);
  for(const s of [-1,1]){
    m.box(0x482f34,.022*s,.027,0,.026,.054,.036);
    m.box(0xd19267,.053*s,.116,.011,.02,.071,.029,0,.32*s);
  }
  m.box(0x76422e,.064,.18,0,.016,.211,.015,0,.44);
  m.box(0xb4b4b1,.022,.27,0,.11,.034,.035,0,.44);
  return m.mesh();
}

export const cruise=.039;

// Expand the ellipse until every obstacle fits inside it. A world-space
// clearance d adds at most d/min(rx,rz) in normalized ellipse coordinates.
export function shippingLane(board,left,right){
  if(left==null)({left,right}=limits(board));
  const cx=(left+right)/2,points=[...board.vertices,...board.ports];
  const rx=(right-left)/2+2.3,rz=Math.max(...points.map(p=>Math.abs(p.y)))+1.6;
  const extent=(x,z,d)=>Math.hypot((x-cx)/rx,z/rz)+d/Math.min(rx,rz);
  // Loose rocks extend 1.75 from each skerry. Leave room for the bow too.
  const scale=Math.max(1,extent(left,.25,2.4),extent(right,-.84,2.4),
    ...points.map(p=>extent(p.x,p.y,1.35)));
  return {cx,rx:rx*scale,rz:rz*scale};
}

function gulls(){
  const m=new Model(),facet=new G.OctahedronGeometry(),white=0xfffdf4;
  m.add(facet,white,0,0,0,.044,.044,.117);
  m.add(facet,white,0,.028,.085,.036,.038,.044);
  m.add(facet,0xf6a323,0,.024,.133,.018,.014,.04);
  for(const s of [-1,1]){
    m.add(facet,0x263344,.025*s,.036,.095,.006,.006,.006);
    m.add(facet,white,.018*s,.006,-.106,.034,.012,.063,-s*.24);
  }
  const start=m.xyz.length;
  for(const s of [-1,1]){
    const edge=[[.018,.012,.049,-.054],[.111,.055,.059,-.029],
      [.189,.044,.018,-.046],[.265,.018,-.086,-.086]];
    for(let i=1;i<edge.length;i++){
      const [x,y,a,b]=edge[i-1],[X,Y,A,B]=edge[i];
      const c=new G.Color([white,0xc4d1de,0x354355][i-1]);
      m.xyz.push(s*x,y,a,s*x,y,b,s*X,Y,A,s*X,Y,A,s*x,y,b,s*X,Y,B);
      for(let k=0;k<6;k++)m.rgb.push(c.r,c.g,c.b);
    }
  }
  facet.dispose();
  const bird=m.mesh(),geo=bird.geometry;
  geo.morphAttributes.position=[-1,1].map(side=>{
    const pos=geo.attributes.position.clone();
    for(let i=start/3;i<pos.count;i++){
      const x=pos.getX(i),span=Math.abs(x)-.018;
      pos.setY(i,pos.getY(i)+side*span*.67);
      pos.setX(i,x-Math.sign(x)*span*.25);
    }
    return pos;
  });
  bird.updateMorphTargets();
  const flock=new G.InstancedMesh(geo,bird.material,4);
  flock.frustumCulled=false;
  return {flock,fly(left,right,t){
    for(let i=0;i<4;i++){
      const a=t*.29+i*.27,dx=-1.14*Math.sin(a),dz=1.66*Math.cos(a);
      bird.position.set((i<2?left:right)+Math.cos(a)*1.14,1.9+.16*Math.sin(i+t),1.66*Math.sin(a)+1.1);
      bird.rotation.set(-.09*Math.cos(i+t),Math.atan2(dx,dz),.5/Math.hypot(dx,dz)**2,'YXZ');
      const phase=(t+i*1.71)%5;
      const flap=phase<1.2?Math.sin(phase*5*Math.PI)*Math.sin(phase*Math.PI/1.2)**2:0;
      bird.morphTargetInfluences[0]=Math.max(0,-flap);
      bird.morphTargetInfluences[1]=Math.max(0,flap);
      bird.updateMatrix();
      flock.setMatrixAt(i,bird.matrix);
      flock.setMorphAt(i,bird);
    }
    flock.instanceMatrix.needsUpdate=flock.morphTexture.needsUpdate=true;
  }};
}

// All timers belong to the local renderer. Match events are read only.
export function life(scene,board,level,plus=false,tabletop=false,offshore=o=>o,raidLane=false){
  const root=new G.Group(), animated=[], crew=[], fleet=[];
  scene.add(root);
  function add(o,x,y,z,fn){
    o.position.set(x,y,z);root.add(o);
    if(fn)animated.push(t=>fn(o,t));
    return o;
  }
  const coast=islands(board,level);
  let falls,cone;
  root.add(coast);
  const {left,right}=coast.userData;
  const beam={value:0};
  const lamp=new G.Mesh(new G.CylinderGeometry(.148,.148,.222,12),
    new G.MeshBasicMaterial({color:0xffef99}));
  coast.visible=lamp.visible=!tabletop;
  add(lamp,right,1.79,-.84);
  function dispose(){
    falls?.material.dispose();
    lamp.material.dispose();
    cone?.material.dispose();
    root.children.forEach(o=>{o.geometry.dispose();o.dispose?.()});
    scene.remove(root);
  }
  if(!level)return {root,shore:coast.userData,dispose,sync(){}};
  falls=cascade(left);
  root.add(falls);
  animated.push(t=>{falls.material.uniforms.clock.value=t});
  const shaft=new G.CylinderGeometry(.39,.07,2.65,24,1,true);
  shaft.translate(0,1.325,0).rotateZ(-Math.PI/2);
  cone=add(new G.Mesh(shaft,new G.ShaderMaterial({
    uniforms:{dark:beam},transparent:true,depthWrite:false,side:G.DoubleSide,
    blending:G.AdditiveBlending,
    vertexShader:`varying float along,edge;
      void main(){
        along=uv.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        edge=dot(normalMatrix*normal,normalize(mix(-p.xyz,vec3(0,0,1),float(isOrthographic))));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float along,edge;
      uniform float dark;
      void main(){
        float fade=pow(1.-along,1.5)*smoothstep(0.,.55,abs(edge));
        gl_FragColor=vec4(1.,.83,.42,fade*(.085+.46*dark));
      }`
  })),right,1.79,-.84,(o,t)=>o.rotation.y=-.39*t+.7);
  cone.visible=falls.visible=!tabletop;
  const styles=plots(board.hexes);
  for(const [i,h] of board.hexes.entries()){
    if(level===3 && h.res==='ore'){
      const cart=add(mineCart(),h.x+.46,.163,h.y+.37,(o,t)=>{
        const f=.5+.5*Math.sin(t*.93+i);
        o.position.x=h.x+.46-.205*f;
        o.position.z=h.y+.37+.279*f;
        o.rotation.y=-.62;
      });
      cart.userData.tile=i;
      cart.userData.mineCart=true;
    }
    if(h.res==='wheat'&&styles[i].mill){
      const m=new Model();
      for(let k=0;k<4;k++){
        const a=k*Math.PI/2;
        m.box(0x603316,.15*Math.cos(a),.15*Math.sin(a),0,.31,.03,.024,0,a);
        m.box(0xfff3cc,.21*Math.cos(a),.21*Math.sin(a),.017,.182,.073,.019,0,a);
      }
      if(level===3)for(let j=0;j<4;j++){
        const a=j*Math.PI/2;
        for(const r of [.139,.186,.23,.28])m.box(0x75462c,r*Math.cos(a),r*Math.sin(a),.031,.009,.078,.012,0,a);
      }
      m.ball(0x8d4324,0,0,.037,.04,.04,.024);
      add(m.mesh(),h.x+styles[i].millX,.392,h.y-.245,(o,t)=>o.rotation.z=i+t*.88).userData.tile=i;
    }
  }
  if(!tabletop&&level>=2){
    const {flock,fly}=gulls();
    add(offshore(flock),0,0,0,(_,t)=>fly(left,right,t));
  }
  // Small coastal schooners stay outside the playable shipping lanes.
  let traffic=1;
  const convoy=Array.from({length:3},()=>new G.Vector4(100,100,0,0));
  const {cx,rx,rz}=shippingLane(board,left,right);
  if(!tabletop&&!raidLane)for(let j=0;j<(level>1?3:1);j++){
    const boat=vessel([0xc25c32,0x197275,0x764158][j]);
    boat.scale.multiplyScalar(level===3 ? .92 : .71);
    add(offshore(boat),left,-.064,0,(o,t)=>{
      const a=t*cruise+j*2.094;
      o.visible=j<traffic;
      o.position.x=cx+rx*Math.cos(a);
      o.position.z=rz*Math.sin(a);
      o.rotation.y=Math.atan2(-rz*Math.cos(a),-rx*Math.sin(a));
      o.rotation.z=.06*Math.sin(2.8*t+j);
      if(level===3){
        if(o.visible)convoy[j].set(o.position.x,-o.position.z,Math.cos(o.rotation.y),Math.sin(o.rotation.y));
        else convoy[j].set(100,100,0,0);
      }
    });
  }
  const carts=[];
  if(level>=2&&!plus)for(let i=0;i<5;i++){
    const m=new Model();
    m.box(0x80402c,0,.055,0,.122,.075,.083);
    m.ball(0xffdf9a,0,.08,0,.066,.056,.045);
    for(const side of [-1,1])m.ball(0x352b23,0,.034,.05*side,.034,.034,.018);
    const cart=add(m.mesh(),0,0,0,(o,t)=>{
      if(!o.userData.path){o.visible=false;return}
      const [a,b]=o.userData.path,f=.5-.5*Math.cos(.85*t+i);
      o.visible=f>o.userData.start&&f<o.userData.end;
      o.position.set(a.x+(b.x-a.x)*f,.205+.014*Math.sin(13*t),a.y+(b.y-a.y)*f);
      o.rotation.y=Math.atan2(a.y-b.y,b.x-a.x);
    });
    carts.push(cart);
  }
  let lastTurn,raids,harvestAt=-1e5,raidAt=-1e5;
  function clear(list){
    for(const o of list){root.remove(o);o.geometry.dispose()}
    list.length=0;
  }
  function sync(v,now,ready,instant=false){
    if(instant||crew.some(o=>ready&&!ready.has(o.userData.plot)))clear(crew);
    traffic=1+Math.floor(Object.keys(v.buildings).length/5);
    const busy=Object.keys(v.roads).filter(i=>v.sea?.ships[i]==null &&
      board.edges[i].v.some(k=>v.buildings[k]?.type==='city'));
    carts.forEach((o,i)=>{
      const ends=board.edges[busy[i]]?.v;
      o.userData.path=ends?.map(k=>board.vertices[k]);
      if(!ends)return;
      o.userData.start=v.ck?.units[ends[0]]? .35:.12;
      o.userData.end=v.ck?.units[ends[1]]? .65:.88;
    });
    if(!instant&&lastTurn!==v.harvest?.turn&&v.harvest?.turn===v.turnNo){
      clear(crew);
      harvestAt=now;
      const drawn=new Set();
      for(const {h,p} of v.harvest.sources||[]){
        const tile=board.hexes[h];
        if(!tile||drawn.has(h)||ready&&!ready.has(h))continue;
        drawn.add(h);
        const o=add(worker(v.players[p].color),tile.x,.048,tile.y+.48);
        o.userData.x=tile.x;
        o.userData.plot=h;
        crew.push(o);
      }
    }
    lastTurn=v.harvest?.turn;
    if(!instant&&raids!=null&&raids<v.ck?.raids){
      clear(fleet);raidAt=now;
      // Island Chase keeps its original raid animation.
      if(v.sea)for(let i=0;i<3;i++){
        const boat=vessel(0x5d1934,true);
        fleet.push(add(tabletop?boat:offshore(boat),left-1.7,-.064,2.79+i*1.06));
      }
    }
    if(instant)raidAt=-1e5;
    raids=v.ck?.raids;
  }
  function tick(now){
    const t=now/1000;
    for(const fn of animated)fn(t);
    const f=Math.max(0,(now-harvestAt)/3600);
    if(f>=1)clear(crew);
    for(const o of crew){
      o.rotation.z=.31*Math.sin(12*t);
      o.position.x=o.userData.x+.54*(f-.5);o.position.y=.144+.034*Math.abs(Math.sin(11*t));
      o.scale.setScalar(Math.min(1,8*f,8*(1-f)));
    }
    const r=Math.max(0,(now-raidAt)/4800);
    if(r>=1)clear(fleet);
    fleet.forEach((o,i)=>{
      // Sweep around the south side of the falls, facing the tangent.
      const a=r*Math.PI,reach=2.45-.32*i;
      o.position.x=left-1.7+reach*Math.sin(a);
      o.position.z=2.79+i*1.06+.92*(1-Math.cos(a));
      o.rotation.y=Math.atan2(-.92*Math.sin(a),reach*Math.cos(a));
      o.rotation.z=.085*Math.sin(i+3*t);
    });
    return r<1;
  }
  tick(0);
  return {root,tick,sync,convoy,beam,shore:coast.userData,dispose};
}
