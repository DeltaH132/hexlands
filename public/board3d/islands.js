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
export function islands(board,level=0){
  const m=new Model(), points=[...board.vertices,...board.ports];
  const right=Math.max(...points.map(p=>p.x))+1.6;
  const left=Math.min(...points.map(p=>p.x))-1.61;
  for(const [x,z] of [[right,-.84],[left,.25]]){
    const tall=x===left;
    for(let i=0;i<45;i++){
      const a=i*2.4,r=.16+Math.sqrt(i/45)*.79;
      const h=(1-r)*(tall?1.32:.98)+.07*Math.sin(7*i);
      const X=x+r*Math.sin(a),Z=z+r*.76*Math.cos(a);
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
        m.drum(0x13b7b7,x,y+.006,Z-.079,.32,.044,.34,14);
        for(let step=0;step<7;step++){
          const X=x+.29*Math.sin(step*2.6);
          m.stone(0x9ff5ef,X,y+.021,Z-.092+.108*Math.cos(step*3),.079,.019,.033,step);
        }
        for(let k=0;k<20;k++){
          m.stone(k%3?0xbdeff0:0xffffff,x+.288*Math.cos(2.4*k),y-.653+.072*Math.sin(3*k),Z+.368+.065*Math.cos(k),.095,.077,.117,k);
        }
        for(let j=-4;j<=4;j++){
          const X=x+j*.052,H=.71+.053*Math.cos(j);
          for(let k=0;k<4;k++){
            const f=(k+.5)*.25;
            m.box([0x4ad0d8,0x86eaf6,0xc6fafa][(j+6+k)%3],X*(1-f)+(X+j*.014)*f,y-H*f,Z+.181+.18*f*f+.031*Math.sin(j*3),.079,H*.321,.083,0,.013*j,-.42*f);
          }
          m.ball(0xe5ffff,X,y,Z+.177,.061,.043,.07);
          m.ball(0xdaffff,X,y-.64,Z+.35,.093,.085,.104);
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

// All timers belong to the local renderer. Match events are read only.
export function life(scene,board,level,plus=false){
  const root=new G.Group(), animated=[], crew=[], fleet=[];
  scene.add(root);
  function add(o,x,y,z,fn){
    o.position.set(x,y,z);root.add(o);
    if(fn)animated.push(t=>fn(o,t));
    return o;
  }
  const coast=islands(board,level);
  if(level===3){
    // The falling water is part of the skerry mesh. Animate the turquoise
    // strips in place, leaving its rock faces and the lighthouse still.
    const time={value:0};
    coast.material=coast.material.clone();
    coast.material.onBeforeCompile=shader=>{
      shader.uniforms.flow=time;
      shader.vertexShader='varying vec3 skerry;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n skerry=position;');
      shader.fragmentShader='varying vec3 skerry; uniform float flow;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        if(skerry.x<0. && diffuseColor.b>diffuseColor.r*1.35 && diffuseColor.g>.35){
          float streak=sin(skerry.x*151.+skerry.y*2.);
          float rush=sin(skerry.y*22.+flow*12.+skerry.x*38.+streak);
          diffuseColor.rgb*=.87+.13*streak+.19*rush;
        }
      `);
    };
    animated.push(t=>{time.value=t});
  }
  root.add(coast);
  const {left,right}=coast.userData;
  const lamp=new Model();
  lamp.ball(0xffdd66,0,0,0,.083,.087,.082);
  add(lamp.mesh(),right,1.79,-.84,(o,t)=>{
    o.position.x=right+.18*Math.sin(t*1.9);
    o.position.z=-.84+.18*Math.cos(t*1.9);
  });
  const spray=new Model();
  for(let j=0;j<20;j++)spray.ball(j%3?0xefffff:0x98efff,(j%7-3)*.074,(j%5)*.118,0,.024,.055,.021);
  for(let i=0;i<2;i++)add(spray.mesh(),left,0,.86+i*.35,(o,t)=>{
    const f=(t*2.1)%1;
    o.position.y=.57-i*.615-f*.115;
    o.position.z=.86+i*.35+.028*f;
  });
  for(const [i,h] of board.hexes.entries()){
    if(level===3 && h.res==='ore'){
      add(mineCart(),h.x+.46,.163,h.y+.37,(o,t)=>{
        const f=.5+.5*Math.sin(t*.93+i);
        o.position.x=h.x+.46-.205*f;
        o.position.z=h.y+.37+.279*f;
        o.rotation.y=-.62;
      });
    }
    if(h.res==='wheat'){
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
      add(m.mesh(),h.x-.28,.392,h.y-.245,(o,t)=>o.rotation.z=i+t*.88);
    }
    if(h.res==='sheep'){
      const m=new Model();
      m.ball(0xfff5dc,0,.102,0,.132,.101,.096);
      m.ball(0x362832,.122,.089,.028,.066,.068,.067);
      for(const s of [-1,1])m.box(0x352832,.061*s,.039,0,.032,.078,.082);
      add(m.mesh(),h.x,0,h.y-.49,(o,t)=>{
        o.position.x=h.x+.053+.105*Math.sin(t*.76+i);
        o.position.y=.157+.012*Math.sin(t*4+i);
        o.rotation.z=-.16-.24*Math.cos(t*1.6+i);
      });
    }
  }
  if(level>=2){
    for(let i=0;i<4;i++){
      const m=new Model();
      m.ball(0xfffdf3,0,0,0,.04,.041,.126);
      for(const s of [-1,1])m.box(0xfffcf2,s*.099,.034,0,.175,.022,.063,0,s*.38);
      add(m.mesh(),0,0,0,(o,t)=>{
        const a=t*.29+i*.27;
        o.position.set((i<2?left:right)+Math.cos(a)*1.14,1.71+.25*Math.sin(i+t),1.66*Math.sin(a)+1.1);
        o.rotation.set(.08*Math.sin(t*4),-a,.18*Math.sin(t*3+i));
      });
    }
  }
  // Small coastal schooners stay outside the playable shipping lanes.
  let traffic=1;
  const convoy=Array.from({length:3},()=>new G.Vector4(100,100,0,0));
  const rx=(right-left)/2+.63,rz=Math.max(...board.vertices.map(v=>Math.abs(v.y)))+1.26;
  for(let j=0;j<(level>1?3:1);j++){
    const boat=vessel([0xc25c32,0x197275,0x764158][j]);
    boat.scale.multiplyScalar(level===3 ? .92 : .71);
    add(boat,left,-.064,0,(o,t)=>{
      const a=t*.095+j*2.094;
      o.visible=j<traffic;
      o.position.x=(left+right)/2+rx*Math.cos(a);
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
  function sync(v,now){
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
    if(lastTurn!==v.harvest?.turn&&v.harvest?.turn===v.turnNo){
      clear(crew);
      harvestAt=now;
      const drawn=new Set();
      for(const {h,p} of v.harvest.sources||[]){
        const tile=board.hexes[h];
        if(!tile||drawn.has(h))continue;
        drawn.add(h);
        const o=add(worker(v.players[p].color),tile.x,.048,tile.y+.48);
        o.userData.x=tile.x;
        crew.push(o);
      }
    }
    lastTurn=v.harvest?.turn;
    if(raids!=null&&raids<v.ck?.raids){
      clear(fleet);raidAt=now;
      for(let i=0;i<3;i++)fleet.push(add(vessel(0x5d1934,true),left,-.064,1.61+i*.69));
    }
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
      o.position.x=left-1.7+Math.sin(r*Math.PI)*(2.95-.32*i);
      o.rotation.y=-Math.PI*r;
      o.rotation.z=.085*Math.sin(i+3*t);
    });
    return fleet.length>0;
  }
  tick(0);
  return {root,tick,sync,convoy,shore:coast.userData,dispose(){
    if(level===3)coast.material.dispose();
    root.children.forEach(o=>o.geometry.dispose());
    scene.remove(root);
  }};
}
