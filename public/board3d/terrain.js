import * as G from './three.js';
import {plots} from './plots.js';
import {rockyShore} from './miniatures.js';
import {Model} from './models.js';

import {landscape} from './landscape.js';

export function terrain(board,level=0,tabletop=false){
  const m=new Model(),styles=plots(board.hexes);
  m.bullion=new Model();
  m.bullion.rigid=true;
  m.pastures=[];
  // Retain per-tile draw ranges in the batched meshes for token highlights.
  const starts=[],goldStarts=[];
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
    landscape(m,h,i,level,styles[i]);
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
  mesh.userData.props=m.props;
  if(m.pastures.length)flocks(mesh,m.pastures);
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
function flocks(mesh,pastures){
  const m=new Model();
  m.ball(0xfffbe7,0,.121,0,.134,.099,.102);
  m.ball(0x34292a,.115,.128,.043,.065,.068,.059);
  for(const sign of [-1,1])m.box(0x46312d,.071*sign,.038,0,.03,.088,.071);
  const body=m.mesh(),sheep=new G.InstancedMesh(body.geometry,body.material.clone(),4*pastures.length);
  sheep.castShadow=sheep.receiveShadow=true;
  sheep.frustumCulled=false;
  mesh.add(sheep);
  const pose=new G.Object3D(),spacing=[[-.54,.49],[-.06,.386],[.05,.586],[.55,.48]];
  mesh.userData.graze=t=>{
    let i=0;
    for(const {x,z,phase,altitude} of pastures){
      const beat=.26*t+phase,drift=.55*G.MathUtils.clamp(1.18*Math.sin(beat),-1,1);
      const turn=Math.tanh(6*Math.cos(beat));
      for(let j=0;j<4;j++){
        const [offset,r]=spacing[j],a=drift+offset+.026*Math.sin(phase+4*j);
        const u=r*Math.sin(a),v=r*Math.cos(a);
        pose.position.set(x+u,altitude(u,v),z+v);
        pose.rotation.set(0,a+Math.PI*.5*(1-turn)+.15*Math.sin(i),-.12+.13*Math.sin(2*t+i));
        pose.scale.setScalar(.7+.04*Math.cos(i));
        pose.updateMatrix();
        sheep.setMatrixAt(i++,pose.matrix);
      }
    }
    sheep.instanceMatrix.needsUpdate=true;
  };
  mesh.userData.graze(0);
}
