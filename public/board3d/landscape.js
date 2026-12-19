import {wildwood,grain,finishTile} from './miniatures.js';
import * as G from './three.js';

// Continuous coloured relief. The playable surface tapers to the same elevation
// at all six edges so routes can be placed over any two adjacent biomes.
const palettes={
  wood:[0x173c29,0x376932,0x83aa42],sheep:[0x548234,0x92bd39,0xc8db51],
  ore:[0x434255,0x716b72,0xc3ad89],brick:[0x922f1c,0xce5226,0xf18b4a],
  desert:[0xc68438,0xefbb68,0xffe4a0],wheat:[0xbc6416,0xe7a11c,0xffdc56],
  gold:[0x9c621b,0xe2a63f,0xffde77]
};
const {cos,sin,PI,abs,max,min,hypot}=Math, tau=PI*2;
const hue=new G.Color();
function triangle(m,a,b,c,color,k=1){
  m.xyz.push(...a,...b,...c);
  hue.set(color).multiplyScalar(k);
  for(let j=0;j<3;j++)m.rgb.push(hue.r,hue.g,hue.b);
}
function patch(m,lo,hi,c,k,tip=false){
  for(let i=0;i<lo.length;i++){
    const j=(i+1)%lo.length;
    triangle(m,lo[i],hi[i],lo[j],c[i],k);
    if(!tip)triangle(m,lo[j],hi[i],hi[j],c[i],k*.94);
  }
}

// A recessed portal and a short loading track on the west side of the tile.
function mine(m,x,z,level){
  const wood=0x94512c,iron=0x34313a,start=m.xyz.length;
  m.box(0x090811,x,.242,z-.065,.32,.34,.13);
  for(const s of [-1,1]){
    m.box(wood,x+s*.158,.23,z+.023,.056,.37,.115);
    if(level)m.box(0xc48346,x+s*.114,.351,z+.065,.035,.134,.042,0,-s*.76);
    m.box(0x726f77,x+s*.076,.125,z+.31,.023,.028,.62);
  }
  m.box(0xb57138,x,.419,z+.025,.425,.067,.144);
  for(let i=0;i<7;i++)m.box(0x603923,x,.085,z+.041+i*.089,.251,.06,.043);
  m.box(0xffde79,x-.16,.301,z+.117,.055,.074,.054);
  for(const y of [.26,.345])m.box(iron,x-.16,y,z+.117,.069,.016,.069);

  const cart=z+.384;
  for(const s of [-1,1]){
    for(const t of [-1,1])m.stone(iron,x+s*.081,.175,cart+t*.073,.021,.043,.043);
    if(level)m.box(iron,x+s*.071,.249,cart,.016,.103,.243);
  }
  m.box(wood,x,.25,cart,.195,.104,.234);
  m.box(iron,x,.306,cart,.215,.024,.255);

  for(const [u,v,y] of [[-.034,-.045,.328],[.033,.041,.33],[.022,-.023,.357]])
    m.stone(0xffcd35,x+u,y,cart+v,.059,.046,.061,y*20);
  if(level)for(const u of [.205,.338]){
    m.box(0xaf6835,x+u,.135,z+.29,.119,.122,.12);
    for(const s of [-1,1])m.box(0x643c29,x+u+s*.04,.135,z+.29,.014,.13,.128);
  }
  m.prop(start,x,0,z+.22);
}

export function landscape(m,h,index,level,plot){
  const {x,y:z,res}=h,colors=palettes[res];
  let seed=plot?.seed??(index+33)*23485;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const choose=a=>a[Math.floor(rand()*a.length)];
  const phase=plot?.phase??rand()*tau, kind=plot?.kind??0;
  const grainAngle=plot?.fieldAngle??phase;
  const altitude=(u,v)=>{
    const edge=max(abs(u),.5*abs(u)+.8660254*abs(v));
    const w=min(1,max(0,(.825-edge)*4));
    const swell=.48+.24*sin(u*6+phase)+.19*cos(v*9+phase+2*u)+.09*sin(12*u-13*v);
    return .027+w*(res==='desert' ? .137*(.5+.5*cos(11*v+3*sin(3*u)+cos(7*u+phase))):
      (res==='sheep' ? .23 : res==='wood' ? .093 : res==='brick' ? .046 : .074)*swell);
  };
  m.built.ground=(a,b)=>altitude(a-x,b-z);
  const n=[5,8,11,14][level];
  const vertex=(u,v)=>[x+u,altitude(u,v),z+v];
  for(let side=0;side<6;side++){
    const a=side*PI/3-PI/6,b=a+PI/3;
    const p=(i,j)=>vertex(.954*(i*cos(a)+j*cos(b))/n,.954*(i*sin(a)+j*sin(b))/n);
    for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
      const A=p(i,j),B=p(i+1,j),C=p(i,j+1);
      const biome=.46+.09*sin(phase)+.22*sin(A[0]*5+A[2]*4)+.21*cos(A[2]*9-A[0]*2)+.13*rand();
      const c=hue.set(colors[0]).lerp(new G.Color(colors[1]),min(1,biome*2))
        .lerp(new G.Color(colors[2]),max(0,biome*2-1)).getHex();
      triangle(m,A,C,B,c,.85+rand()*.22);
      if(i+j+1<n)triangle(m,B,C,p(i+1,j+1),c,.84+rand()*.23);
    }
  }

  function pine(u,v,height){
    const start=m.xyz.length;
    const px=x+u,pz=z+v,Y=altitude(u,v)-.022;
    m.drum(0x64391a,px,Y+.15*height,pz,.055*height,height*.37,.028*height,5);
    const green=choose([[0x0a322b,0x155338,0x3b792d,0x80a73b],[0x113631,0x145342,0x237354,0x409655],[0x183427,0x305722,0x64872c,0xafbd43]]);
    for(let i=0;i<(level?4:3);i++){
      const r=height*(.344-i*.061),y=Y+height*(.15+i*.161);
      const tip=[px,y+height*.416,pz];
      const ring=Array.from({length:9},(_,k)=>{
        const a=tau*k/9+i;
        return [px+r*cos(a),y+.067*height*(k%2),pz+r*sin(a)];
      });
      for(let k=0;k<9;k++)triangle(m,ring[k],tip,ring[(k+1)%9],green[i],.77+rand()*.5);
    }
    m.prop(start,px,Y,pz,min(1,.47/height));
  }

  // A single mineral formation carries the same fault lines all the way up.
  function formation(u,v,H,R,alpine,vein=false){
    const count=level===3?25:level?16:8;
    const ribs=Array.from({length:count},(_,i)=>[i*tau/count+rand()*.18,.66+rand()*.48,rand()]);
    const layers=alpine?[0,.26,.48,.66,.78,.91,1]:[0,.22,.29,.48,.54,.72,.79,.96,1];
    let prev;
    for(const [i,t] of layers.entries()){
      const r=alpine?Math.pow(1-t,.88):1-t*.47-(i%2)*.077+.088*sin(i*.82+phase);
      const ring=ribs.map(([a,rho,j])=>[
        x+u+R*(cos(a)*r*rho+.16*t),
        H*(t+(j-.5)*min(t,1-t)*(alpine ? .82 : .32))+.024,
        z+v+R*(sin(a)*r*rho-.09*t)]);
      if(prev){
        const paints=ribs.map(([a,rho,q])=>alpine?
          (t>.78||t>.63&&q>.44?choose([0xe9f5ff,0xfffcf4,0xbecfe3]):
          choose([0x383649,0x514f60,0x76717b,0x868798,0xaaa2a0])):
          (res==='gold'?choose([0x323134,0x4a484a,0x636162]):
          [0,0x88321e,0xe58844,0xaf3821,0xffad58,0xc04120,0xeb7135,0xb13b20,0xf99c57][i]));
        patch(m,prev,ring,paints,.99,alpine&&t===1);
      }
      // Follow a short exposed ledge on each of the two rear outcrops.
      if(vein&&i===6){
        const k=Math.floor(count*.19);
        for(let j=k;j<k+Math.ceil(count*.14);j++){
          const [X,Y,Z]=ring[j],[A,B,C]=ring[j+1];
          m.bullion.stone(0xffd046,(X+A)/2,(Y+B)/2,(Z+C)/2,
            hypot(A-X,C-Z)*.68,.019,.026,Math.atan2(Z-C,A-X));
        }
      }
      prev=ring;
    }
    if(!alpine)for(let k=0;k<count;k++)triangle(m,prev[k],[x+u+.08*R,H+.024,z+v],prev[(k+1)%count],res==='gold'?0x555355:0xf78c47);
  }

  if(res==='wood'){
    if(level===3)wildwood(m,x,z,altitude,rand,kind,phase);
    else for(let i=0;i<17+kind*3;i++){
      const a=i*2.4+phase,r=.34+rand()*.38;
      const u=r*cos(a),v=r*sin(a);
      const size=(.285+rand()*.215)*(.77-.33*sin(a));
      if(i%(kind+2)||!level)pine(u,v,size);
      else{
        const y=altitude(u,v),start=m.xyz.length;
        m.drum(0x704021,x+u,y+.112,z+v,.028,.25,.02,5);
        for(let k=0;k<3;k++)m.stone([0x3d691c,0x679129,0xb6bf39][k],x+u+.08*cos(k*2),y+.164+k*.056,z+v+.08*sin(k*2),.133,.14,.13);
        m.prop(start,x+u,y,z+v,.83);
      }
    }
  }else if(res==='ore'){
    const bias=.103*sin(phase);
    const peaks=[[.5,.99,.6],[.88,.58,.84],[.93,.78,.38],[.4,.73,.97],[.71,1.08,.77]][kind];
    formation(-.34,-.262,peaks[0]+rand()*.07-bias,.405,true);
    formation(-.021+bias,-.39,peaks[1]+rand()*.069,.438,true);
    formation(.332,-.302,peaks[2]+bias,.37,true);
    if(kind!==2)formation(.525,.018,.26+.071*kind,.25,true);
    for(let k=0;k<4+kind;k++)pine(-.64+k*.071,.022+k*.073,.2+rand()*.13);
    const start=m.built.xyz.length,X=x+.46,Z=z+.24;
    m.built.box(0x211f23,X,.14,Z,.198,.225,.15);
    for(const s of [-1,1]){
      m.built.box(0x945523,X+s*.108,.148,Z+.068,.04,.26,.044);
      m.built.box(0x653f26,X+s*.071,.088,Z+.186,.021,.022,.23);
    }
    m.built.box(0xf7b95d,X,.267,Z+.069,.303,.047,.058);
    m.built.prop(start,X,0,Z);
  }else if(res==='gold'){
    formation(-.32,-.362,.522,.325,false,true);
    formation(.06,-.474,.481,.286,false,true);
    formation(.39,-.295,.324,.273,false);
    formation(-.556,-.105,.292,.18,false);
    formation(-.145,-.49,.59,.219,false);
    formation(-.336,-.157,.407,.193,false);
    formation(-.096,-.072,.267,.153,false);
    mine(m.built,x-.313,z+.058,level);
  }else if(res==='brick'){
    for(const [j,[u,v,H,r]] of [[-.46,-.2,.33,.266],[-.2,-.46,.54,.328],[.15,-.48,.445,.304],[.426,-.25,.335,.296],[.56,.044,.246,.212]].entries())
      if(j!==kind||kind===4)formation(u+.06*cos(phase+u),v+.06*sin(phase+v),
        .54*H*(.68+.39*rand()+(j===(kind+2)%5? .59:0)),r,false);
    const start=m.built.xyz.length;
    for(let k=0;k<7;k++)m.built.box(0x9a2914,x+.425+k%3*.088,.121+.058*Math.floor(k/3),z+.32,.081,.054,.181);
    m.built.prop(start,x+.51,0,z+.32);
  }else if(res==='wheat'){
    // Crops follow the contour of each field, with a gap for the mill.
    const a=grainAngle,mill=plot?.mill??true,mx=plot?.millX??-.28;
    if(level===3)grain(m,x,z,altitude,rand,phase,a,mx,mill);
    else for(let k=-11;k<=11;k++)for(let j=-5;j<=5;j++){
      const u=.065*k,v=.141*j,dx=u*cos(a)+v*sin(a),dz=v*cos(a)-u*sin(a);
      if(max(abs(dx),abs(dx)*.5+.866*abs(dz))>.72||hypot(dx-mx,dz+.4)<.237)continue;
      const y=altitude(dx,dz);
      m.box(choose([0xe49914,0xffba16,0xffd33f,0xffcb2e]),x+dx,y+.029,z+dz,.049,.063+rand()*.045,.142,a);
    }
    const X=x+mx,Z=z-.403;
    const start=m.built.xyz.length;
    if(mill){
      for(const sign of [-1,1])m.built.box(0x462519,X+sign*.074,.246,Z+.091,.029,.09,.03);
      m.built.drum(0xffe7b3,X,.226,Z,.154,.47,.091,10,0,'none');
      m.built.drum(0x754220,X,.294,Z,.132,.043,.132,10);
      m.built.box(0x30191a,X,.143,Z+.128,.068,.164,.029);
      m.built.drum(0x993614,X,.527,Z,.16,.19,.004,10);
      if(!level)for(let k=0;k<4;k++){
        const t=k*PI/2+.42;
        m.built.box(0xfff6ce,X+cos(t)*.16,.39+sin(t)*.16,Z+.159,.307,.051,.021,0,t);
      }
    }else if(kind%2){
      // Timber granary with a pitched roof and double doors.
      m.built.box(0xbc5726,X,.19,Z,.355,.31,.251);
      for(const s of [-1,1]){
        m.built.box(0x58382d,X+s*.099,.384,Z,.251,.037,.32,0,-s*.56);
        m.built.box(0x563625,X+s*.046,.181,Z+.132,.084,.19,.018);
        m.built.box(0xffd789,X+s*.15,.19,Z+.132,.021,.29,.018);
      }
      m.built.box(0xffd789,X,.312,Z+.139,.35,.022,.025);
    }else{
      for(let j=0;j<2;j++){
        const u=X+.186*j;
        m.built.drum(0xf2d09a,u,.207,Z,.098,.367,.095,10,0,'none');
        m.built.drum(0x98432c,u,.45,Z,.126,.14,0,10);
        for(const y of [.165,.33])m.built.drum(0x694232,u,y,Z,.1,.023,.1,10);
      }
    }
    m.built.prop(start,X,0,Z);
    for(let k=0;k<3+kind;k++){
      const u=(mx>0?-1:1)*(.53-.118*(k%3)),v=.21+.124*Math.floor(k/3);
      const start=m.built.xyz.length;
      m.built.drum(0xc47819,x+u,.15,z+v,.063,.162,.076,8,0,'none');
      m.built.drum(0xffde62,x+u,.254,z+v,.089,.087,.005,8);
      m.built.prop(start,x+u,0,z+v);
    }
  }else if(res==='sheep'){
    m.pastures.push({x,z,phase,altitude,index,kind});
    for(let k=-3;k<=3;k++){
      const start=m.built.xyz.length,u=k*.133,v=-.54+.21*sin(phase)*u,y=altitude(u,v);
      m.built.box(0x90552b,x+u,y+.069,z+v,.033,.163,.032);
      if(k<3)m.built.box(0xd19655,x+u+.064,y+.094,z+v+.014*sin(phase),.152,.033,.022,-.21*sin(phase));
      m.built.prop(start,x+u,y,z+v);
    }
    pine(.39,-.52,.31+.091*kind);
    if(kind%2)pine(.551,-.34,.321);
    if(kind===2||kind===4)m.ball(0x349eaa,x-.55,altitude(-.55,.041),z+.041,.163,.034,.105);
  }else{
    for(let i=0;i<18;i++){
      const t=i*.349;
      m.stone(i%3?0xcd873e:0xffcd6d,x+.29+.142*sin(t),.066,z+.306+.13*cos(t),.065,.071,.057,t);
    }
    m.ball(0x1aadaf,x+.29,.081,z+.306,.164,.04,.144);
    for(const u of (kind%2?[-.53,-.27,.46]:[-.38,.46])){
      const y=altitude(u,-.24),start=m.xyz.length;
      m.drum(0x78411d,x+u,y+.196,z-.24,.042,.392,.026,7);
      for(let k=0;k<8;k++){
        const t=k*.785,ht=y+.405+.035*cos(k*4);
        m.box(k%2?0x65852c:0x3a7732,x+u+.112*cos(t),ht,z-.24+.112*sin(t),.239,.026,.075,-t,-.29);
        m.box(0x4c832d,x+u+.221*cos(t),ht-.075,z-.24+.221*sin(t),.104,.019,.05,-t,-.96);
      }
      m.prop(start,x+u,y,z-.24);
    }
  }
  if(level===3)finishTile(m,h,altitude,rand);
  if(level)for(let k=0;k<(level===3?310:95);k++){
    const a=rand()*tau,r=.366+rand()*.412,u=r*cos(a),v=r*sin(a);
    const y=altitude(u,v);
    if(res==='sheep'||res==='wood'){
      const c=choose([0x628527,0xbadc44,0x93b72f,0xffffc0,0x88a826]);
      triangle(m,[x+u-.019,y-.01,z+v],[x+u,y+.036+rand()*.047,z+v+.022],[x+u+.024,y,z+v],c);
    }else if(k%3===0&&res!=='wheat'){
      if(res==='gold'&&v>-.08&&u<.62)continue;
      const r=.029+rand()*.059;
      m.stone(res==='gold'?0x4a494a:colors[k%3],x+u,y,z+v,r,r*.78,r*.82,a);
    }
  }
}

// Match the SVG merchant target. The caravan runs diagonally on the opposite side.
export const merchantSpot=h=>({x:h.x+.49,y:h.y+.28});
export const banditSpot=h=>({x:h.x-.48,y:h.y+.36});

// A prop's anchor can be far from its roof, fence or track. Cache the actual
// horizontal extent once, before construction animates the vertex heights.
function overlaps(prop,attr,sites){
  if(!prop.bounds){
    let left=Infinity,right=-Infinity,back=Infinity,front=-Infinity;
    for(let i=prop.start;i<prop.end;i++){
      const x=attr.getX(i),z=attr.getZ(i);
      left=min(left,x);right=max(right,x);back=min(back,z);front=max(front,z);
    }
    prop.bounds={left,right,back,front};
  }
  const {left,right,back,front}=prop.bounds;
  return sites.some(([x,z,r])=>max(left-x,0,x-right)**2+max(back-z,0,z-front)**2<r*r);
}

// Carve room for newly placed pieces without changing the underlying hexes.
// Store only the original heights so removing or moving a piece is reversible.
export function clearings(mesh,v){
  for(const child of mesh.children)if(child.userData.props)clearings(child,v);
  const attr=mesh.geometry.attributes.position;
  const heights=mesh.userData.heights??=Float32Array.from({length:attr.count},(_,i)=>attr.getY(i));
  
  const sites=[];
  // Keep only 0.5% of the relief under the low bases of land pieces.
  // The wagon and its horse follow the diagonal beside the token.
  const camp=v.board.hexes[v.robber];
  if(camp){
    const {x,y}=banditSpot(camp);
    for(const d of [-.21,0,.21])sites.push([x+d,y+d,.22,.005]);
  }
  const trader=v.board.hexes[v.ck?.merchant?.h];
  if(trader){
    const {x,y}=merchantSpot(trader);
    sites.push([x,y,.26,.005]);
  }
  mesh.userData.reservePastures?.(v.robber,v.ck?.merchant?.h);
  const pieces=sites.slice();
  for(const id of [...Object.keys(v.buildings),...Object.keys(v.ck?.units||{})]){
    const p=v.board.vertices[id];
    sites.push([p.x,p.y,.395]);
  }
  for(const id in v.roads){
    if(v.sea?.ships[id]!=null)continue;
    const [a,b]=v.board.edges[id].v.map(i=>v.board.vertices[i]);
    for(const t of [.08,.25,.42,.58,.75,.92])sites.push([a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,.178]);
  }
  // Spatial bins keep this linear in the terrain size on developed boards.
  const bins=new Map();
  for(const site of sites){
    const [x,z,r]=site;
    for(let i=Math.floor(x-r-.3);i<=x+r+.3;i++)
      for(let j=Math.floor(z-r-.3);j<=z+r+.3;j++){
        const key=i*64+j;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(site);
      }
  }
  let next=0;
  const props=mesh.userData.props;
  const omitted=[];
  const starts=mesh.userData.originalStarts??=mesh.userData.starts;
  for(let i=0;i<attr.count;i++){
    if(props[next]?.start===i){
      const prop=props[next++],{x,z,end}=prop;
      const near=bins.get(Math.floor(x)*64+Math.floor(z));
      const hide=overlaps(prop,attr,pieces)||near?.some(([a,b,r])=>(x-a)**2+(z-b)**2<(r+.04)**2);
      if(mesh.userData.works){
        prop.blocked=hide;
        i=end-1;
        continue;
      }
      if(hide)omitted.push([i,end]);
      for(;i<end;i++)attr.setY(i,heights[i]);
      i--;
      continue;
    }
    const y=heights[i];
    if(y<.055)continue;
    const x=attr.getX(i),z=attr.getZ(i),near=bins.get(Math.floor(x)*64+Math.floor(z));
    let margin=1;
    if(near)for(const [a,b,r,floor=.035] of near){
      const d=(x-a)**2+(z-b)**2;
      if(d<(r+.13)**2)margin=min(margin,max(floor,(Math.sqrt(d)-r)/.13));
    }
    attr.setY(i,.055+(y-.055)*margin);
  }
  if(mesh.userData.works)return;
  // Skip cleared miniatures in the draw stream, including shadow passes.
  let index=mesh.geometry.index;
  if(!index){
    index=new G.BufferAttribute(new Uint32Array(attr.count),1);
    mesh.geometry.setIndex(index);
  }
  let count=0,cursor=0;
  for(const [a,b] of [...omitted,[attr.count,attr.count]]){
    while(cursor<a)index.array[count++]=cursor++;
    cursor=b;
  }
  mesh.geometry.setDrawRange(0,count);
  mesh.userData.count=count;
  if(starts)mesh.userData.starts=starts.map(n=>n-omitted.reduce((sum,[a,b])=>sum+(b<=n?b-a:0),0));
  index.needsUpdate=true;
  attr.needsUpdate=true;
  mesh.geometry.computeVertexNormals();
}
