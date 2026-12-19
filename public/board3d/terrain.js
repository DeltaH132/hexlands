import * as G from './three.js';
import {plots} from './plots.js';
import {rockyShore} from './miniatures.js';
import {Model} from './models.js';

import {landscape} from './landscape.js';

// Retain the surface triangles of each rigid prop. Run after prop() so
// scaled models (e.g. kilns) use their final coordinates.
class Structures extends Model {
  solids=[];
  add(...args){
    const start=this.xyz.length;
    super.add(...args);
    this.solids.push([start,this.xyz.length]);
  }
  finish(first){
    const a=this.xyz,props=this.props.slice(first);
    // All model primitives are convex. A triangle wholly inside another
    // solid is behind every outward plane of that solid.
    const point=i=>new G.Vector3().fromArray(a,i);
    const solids=this.solids.map(([start,end])=>{
      const box=new G.Box3(),planes=[];
      for(let i=start;i<end;i+=9){
        const u=point(i),v=point(i+3),w=point(i+6);
        box.expandByPoint(u).expandByPoint(v).expandByPoint(w);
        planes.push(new G.Plane().setFromCoplanarPoints(u,v,w));
      }
      return {start,end,box,planes};
    });
    this.solids=[];
    for(const p of props){
      p.base=this.ground(p.x,p.z);
      p.faces=[];
      for(let k=p.start;k<p.end;k+=3){
        const i=3*k,u=point(i),v=point(i+3),w=point(i+6);
        if(solids.some(({start,end,box,planes})=>
          (i<start||i>=end)&&box.containsPoint(u)&&box.containsPoint(v)&&box.containsPoint(w)&&
          planes.every(f=>f.distanceToPoint(u)<=0&&f.distanceToPoint(v)<=0&&f.distanceToPoint(w)<=0)))continue;
        let exposed=false;
        for(let j=i;j<i+9;j+=3){
          const y=this.ground(a[j],a[j+2]);
          if(a[j+1]>y+.001)exposed=true;
          else a[j+1]=y;
        }
        if(exposed)p.faces.push(k,k+1,k+2);
      }
    }
    return props;
  }
}

export function terrain(board,level=0,tabletop=false){
  const m=new Model(),styles=plots(board.hexes);
  m.built=new Structures();
  m.bullion=new Model();
  m.bullion.rigid=true;
  m.pastures=[];
  // Retain per-tile draw ranges in the batched meshes for token highlights.
  const starts=[],goldStarts=[],works=board.hexes.map(()=>[]);
  board.hexes.forEach((h,i)=>{
    starts.push(m.xyz.length/3);
    goldStarts.push(m.bullion.xyz.length/3);
    const {x,y,res}=h;
    if(res==='sea'){
      m.drum(0x146781,x,-.213,y,.984,.074,.977,6);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        m.box(0x80e1dc,x+.843*Math.cos(a),-.156,y+.843*Math.sin(a),.019,.017,.974,-a);
      }
      // Different small shoals and wave crests, clear of playable edges.
      const {phase,kind}=styles[i];
      for(let k=0;k<3+kind;k++){
        const a=phase+.43*k,r=.36+.12*Math.cos(k*2.4+phase);
        m.stone(k%2?0x2a979e:0x317f91,x+r*Math.sin(a),-.16,y+r*Math.cos(a),
          .041+.022*Math.sin(a),.006,.026,a);
      }
      for(let j=-1;j<=1;j++){
        const dx=.18*j+.13*Math.cos(phase);
        m.box(0x92f3dd,x+dx,-.148,y+.029*Math.abs(j)+.113*Math.sin(phase),.166,.017,.023,-j*.23+.21*Math.cos(phase));
      }
      return;
    }
    for(const [r,r2,height,level,col] of [
      [1.137,1.125,.038,-.166,tabletop?0x693d27:0x47bbae],[1.087,1.026,.068,-.134,0xd0995b],
      [.999,.997,.085,-.088,0x58382b],[.996,.982,.073,-.023,0x85592d],[.982,.954,.034,.01,0xffce72]
    ]) m.drum(col,x,level,y,r,height,r2,6,0,'top');
    const first=m.built.props.length;
    landscape(m,h,i,level,styles[i]);
    works[i]=m.built.finish(first);
    if(!level||tabletop)return;
    // Rock strata on exposed coast edges only. Leave the vertices clear for buildings.
    for(let j=0;j<6;j++){
      const edge=board.edges[h.edges[j]];
      if(edge.hexes.some(k=>k!==i&&board.hexes[k].res!=='sea'))continue;
      const a=j*Math.PI/3,c=Math.cos(a),s=Math.sin(a);
      if(level===3){rockyShore(m,x,y,a,i*7+j);continue}
      for(let k=-4;k<=4;k++){
        const q=(i+1)*17+j*9+k,r=.884+.055*Math.sin(q*51);
        const px=x+c*r-s*k*.099,pz=y+s*r+c*k*.099;
        m.stone([0x705953,0xa48367,0x806c5e,0x594c4e][q%4],px,-.078,pz,.113,.103+.047*Math.cos(q*7),.118,q);
        if(k%3===0)m.stone(0xc5a578,px+c*.116,-.142,pz+s*.116,.073,.072,.082,q);
      }
    }
  });
  starts.push(m.xyz.length/3);
  goldStarts.push(m.bullion.xyz.length/3);
  for(const p of board.ports){
    const [a,b]=board.edges[p.edge].v.map(i=>board.vertices[i]);
    for(const t of [.27,.73]){
      const v={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
      m.beam(0x7e482b,v,p,.117,.039);
      for(let i=0;i<6;i++){
        const f=i/6;
        m.box(0xdb9857,v.x+(p.x-v.x)*f,.056,v.y+(p.y-v.y)*f,.166,.032,.087,Math.atan2(p.x-v.x,p.y-v.y));
      }
      const X=v.x+(p.x-v.x)*.34,Z=v.y+(p.y-v.y)*.34;
      m.drum(0x653c2b,v.x,.012,v.y,.047,.208);
      m.drum(0x542b1d,X,.012,Z,.038,.316,.038,7);
      m.drum(0xffbc4d,X,.154,Z,.041,.047,.041,7);
      if(t<.5){
        m.box(0x6e381a,X,.233,Z,.042,.218,.042);
        m.box(0x442925,X,.324,Z,.162,.038,.125);
        m.box(0xffbd51,X,.274,Z,.079,.071,.074);
      }
    }
  }
  const mesh=m.mesh();
  mesh.userData.starts=starts;
  if(m.built.xyz.length){
    const props=m.built.mesh(),geo=props.geometry;
    props.material=props.material.clone();
    props.visible=false;
    const colors=new G.BufferAttribute(new Float32Array(geo.attributes.position.count*4),4);
    const rgb=geo.attributes.color;
    for(let i=0;i<colors.count;i++)colors.setXYZW(i,rgb.getX(i),rgb.getY(i),rgb.getZ(i),1);
    geo.setAttribute('color',colors);
    geo.setIndex(new G.BufferAttribute(new Uint32Array(colors.count),1));
    Object.assign(props.userData,{works,props:m.built.props});
    mesh.add(props);
  }
  mesh.userData.props=m.props;
  if(m.pastures.length)flocks(mesh,m.pastures,level);
  if(m.bullion.xyz.length){
    const gold=m.bullion.mesh();
    gold.userData.starts=goldStarts;
    gold.userData.props=m.bullion.props;
    gold.material=new G.MeshStandardMaterial({vertexColors:true,flatShading:true,
      metalness:.53,roughness:.32,emissive:0x754000});
    mesh.add(gold);
  }
  return mesh;
}

// A common arc keeps the flock inside the smallest road and city setbacks
// even when every corner is occupied. The back slope is reserved for fences.
function flocks(mesh,pastures,level){
  const m=new Model();
  m.ball(0xfffbe7,0,.121,0,.134,.099,.102);
  m.ball(0x34292a,.115,.128,.043,.065,.068,.059);
  for(const sign of [-1,1])m.box(0x46312d,.071*sign,.038,0,.03,.088,.071);
  const body=m.mesh(),sheep=new G.InstancedMesh(body.geometry,body.material.clone(),4*pastures.length);
  sheep.castShadow=sheep.receiveShadow=true;
  sheep.frustumCulled=false;
  mesh.add(sheep);
  const pose=new G.Object3D(),spacing=[[-.54,.49],[-.06,.386],[.05,.586],[.55,.48]];
  for(const p of pastures)if(p.kind===0){
    p.dog=collie();
    p.dog.material=p.dog.material.clone();
    p.dog.userData.tile=p.index;
    p.dog.visible=false;
    mesh.add(p.dog);
  }
  // Route animals around occupied sides of the grazing arc. Repose immediately
  // on Low and reduced motion, where there may be no animation tick.
  let robber,merchant,time=0;
  mesh.userData.reservePastures=(camp,trader)=>{
    robber=camp;merchant=trader;
    mesh.userData.graze(time);
  };
  mesh.userData.graze=t=>{
    time=t;
    let i=0;
    for(const {x,z,phase,altitude,dog,index} of pastures){
      const left=index===robber,right=index===merchant;
      // Keep the two middle sheep on separate radii when both sides are taken.
      const steer=a=>{
        if(left&&right)return .27+.09*a;
        if(left)return .69+.4*a;
        if(right)return -.42+.65*a;
        return a;
      };
      const beat=.26*t+phase,drift=.55*G.MathUtils.clamp(1.18*Math.sin(beat),-1,1);
      const turn=Math.tanh(6*Math.cos(beat));
      let push=0;
      if(dog){
        const clock=level>1?t:0,beat=clock*1.58;
        const crouch=Math.max(0,Math.cos(beat))**5;
        const a=steer(1.17*Math.sin(.82*clock-.44*Math.sin(beat)+.91));
        const u=.64*Math.sin(a),v=.26+.45*Math.cos(a);
        dog.position.set(x+u,altitude(u,v)+.009*Math.abs(Math.sin(12*clock)),z+v);
        dog.rotation.set(0,Math.atan2(v-.35,-u),-.19*crouch,'YXZ');
        if(dog.visible&&level>1){
          dog.userData.trot(clock,crouch);
          push=-.13*Math.sin(a);
        }
      }
      for(let j=0;j<4;j++){
        if((left&&j===0)||(right&&j===3))continue;
        const [offset,r]=spacing[j],a=steer(push+drift+offset+.026*Math.sin(phase+4*j));
        const u=r*Math.sin(a),v=r*Math.cos(a);
        pose.position.set(x+u,altitude(u,v),z+v);
        pose.rotation.set(0,a+Math.PI*.5*(1-turn)+.15*Math.sin(i),-.12+.13*Math.sin(2*t+i));
        pose.scale.setScalar(.7+.04*Math.cos(i));
        pose.updateMatrix();
        sheep.setMatrixAt(i++,pose.matrix);
      }
    }
    sheep.count=i;
    sheep.instanceMatrix.needsUpdate=true;
  };
  mesh.userData.graze(0);
}

// One continuous coat from tail tip to nose. Open legs meet the underside.
function collie(){
  const m=new Model(),black=0x211f28,white=0xfff8de;
  let last;
  for(const [x,y,r,w,color] of [
    [-.174,.122,0,0,white],[-.146,.111,.015,.016,white],[-.088,.091,.014,.013,black],
    [-.067,.084,.041,.038,black],[.029,.084,.038,.039,black],[.056,.094,.048,.042,white],
    [.068,.123,.037,.035,white],[.099,.126,.036,.037,black],[.11,.118,.023,.025,white],
    [.137,.115,.014,.019,white],[.149,.117,0,0,black]
  ]){
    const ring=Array.from({length:6},(_,j)=>[x,y+r*Math.cos(j*Math.PI/3),w*Math.sin(j*Math.PI/3)]);
    if(last)for(let j=0;j<6;j++){
      const k=(j+1)%6;
      const c=new G.Color(color);
      const face=(a,b,d)=>{
        m.xyz.push(...a,...b,...d);
        for(let n=0;n<3;n++)m.rgb.push(c.r,c.g,c.b);
      };
      if(last[j][1]!==last[k][1])face(last[j],last[k],ring[j]);
      if(r)face(ring[j],ring[k],last[k]);
    }
    last=ring;
  }
  const legs=[];
  for(const side of [-1,1]){
    m.drum(black,.077,.166,side*.022,.016,.034,0,4,0,'none');
    for(const x of [-.056,.034]){
      legs.push({start:m.xyz.length/3,phase:Math.sign(x)*side});
      m.drum(white,x,.015,side*.021,.012,.03,.01,5,0,'none');
      m.drum(black,x,.043,side*.021,.01,.026,.012,5,0,'none');
      legs.at(-1).end=m.xyz.length/3;
    }
  }
  const dog=m.mesh(),pos=dog.geometry.attributes.position,rest=pos.array.slice();
  dog.userData.trot=(time,crouch)=>{
    for(const {start,end,phase} of legs){
      const swing=phase*.42*(1-crouch)*Math.sin(time*12);
      for(let i=start;i<end;i++){
        const length=.056-rest[3*i+1];
        pos.setX(i,rest[3*i]+length*Math.sin(swing));
        pos.setY(i,.056-length*Math.cos(swing));
      }
    }
    pos.needsUpdate=true;
  };
  return dog;
}
