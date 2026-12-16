import * as G from './three.js';
import {hottest,scenery,clearance} from './activity.js';

// Conservative top-down raster of the merged meshes. Pad each triangle
// for wing room, near plane, foliage motion and spacing between samples.
function heights(roots,moves){
  const n=320,grid=new Float32Array(n*n),cell=x=>Math.floor(x*10+n/2);
  const a=new G.Vector3(),b=a.clone(),c=a.clone(),matrix=new G.Matrix4();
  for(const root of roots){
    if(!root)continue;
    root.updateMatrixWorld(true);
    root.traverseVisible(o=>{
      if(!o.isMesh||o.material.blending===G.AdditiveBlending)return;
      const {index,attributes:{position}}=o.geometry;
      function vertex(v,i){
        v.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(matrix);
      }
      for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
        if(o.isInstancedMesh){o.getMatrixAt(k,matrix);matrix.premultiply(o.matrixWorld)}
        else matrix.copy(o.matrixWorld);
        for(let i=0;i<Math.min(o.geometry.drawRange.count,(index||position).count);i+=3){
          vertex(a,i);vertex(b,i+1);vertex(c,i+2);
          const h=Math.max(a.y,b.y,c.y);
          if(h<.28)continue;
          const x0=Math.max(0,cell(Math.min(a.x,b.x,c.x))-2),x1=Math.min(n-1,cell(Math.max(a.x,b.x,c.x))+2);
          const z0=Math.max(0,cell(Math.min(a.z,b.z,c.z))-2),z1=Math.min(n-1,cell(Math.max(a.z,b.z,c.z))+2);
          for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
            const j=z*n+x;
            if(h>grid[j])grid[j]=h;
          }
        }
      }
    });
  }
  // A caravan or ship can cross the route after the board was sampled.
  // Reserve its swept footprint until the next survey.
  for(const {obj,kind,from,to} of moves){
    if(!['bandit','pirate','ship'].includes(kind))continue;
    const box=new G.Box3().setFromObject(obj);
    const radius=Math.ceil(box.getSize(a).length()*5)+2;
    const steps=Math.ceil(from.distanceTo(to)*10);
    for(let i=0;i<=steps;i++){
      a.lerpVectors(from,to,i/steps);
      for(let z=cell(a.z)-radius;z<=cell(a.z)+radius;z++){
        for(let x=cell(a.x)-radius;x<=cell(a.x)+radius;x++){
          const j=z*n+x;
          grid[j]=Math.max(grid[j],box.max.y+.16);
        }
      }
    }
  }
  return (x,z)=>grid[cell(z)*n+cell(x)]||0;
}

export function spectator({view,canvas,dialog,button,reduced,heat,uniforms}){
  const camera=new G.PerspectiveCamera(55,1,.025,120);
  const radius=Math.max(...view.board.vertices.map(p=>Math.hypot(p.x,p.y)))+1;
  const eye=camera.position,aim=new G.Vector3(),up=new G.Vector3(0,1,0);
  eye.set(0,radius*(reduced?1.3:3),radius*.83);
  let floor,sites,index=0,last,route,drag,idle=0,paused=false,intro=reduced?4:0,bank=0;
  function map(v,shore,roots,moves){
    floor=heights(roots,moves);
    sites=scenery(v,shore,uniforms.detail.value,!uniforms.tabletop.value);
    if(route)clearance(route.points,floor);
  }
  function plan(){
    const hot=hottest(heat,performance.now());
    const p=hot&&hot!==last?hot:sites[index++%sites.length];
    last=hot;
    const to=new G.Vector3(p.x,p.height||.34,p.y);
    const angle=Math.atan2(eye.x-p.x,eye.z-p.y);
    const side=index%2?1:-1,r=reduced?radius*.84:1.54,h=reduced?radius*1.3:.78;
    function orbit(t){
      const a=angle+t*side;
      return new G.Vector3(p.x+r*Math.sin(a),h,p.y+r*Math.cos(a));
    }
    const mid=eye.clone().lerp(orbit(0),.53);
    mid.y+=reduced?0:.58;
    // Pick an open approach on either side of the direct line.
    const lateral=new G.Vector3(Math.cos(angle),0,-Math.sin(angle));
    const options=[.78,-.78,0].map(x=>mid.clone().addScaledVector(lateral,x*side));
    const cost=v=>floor(v.x,v.z);
    const bend=options.sort((a,b)=>cost(a)-cost(b))[0];
    const curve=new G.CatmullRomCurve3([eye.clone(),bend,orbit(.32),orbit(.98),orbit(1.64)]);
    const points=curve.getSpacedPoints(Math.ceil(curve.getLength()*32));
    clearance(points,floor);
    return {points,from:aim.clone(),to,time:0,duration:reduced?Math.max(22,curve.getLength()*4):G.MathUtils.clamp(curve.getLength()*1.15,7,12)};
  }
  const toggle=button('Pause',()=>{
    paused=!(paused||idle);idle=0;
    toggle.textContent=paused?'Play':'Pause';
  });
  function manual(){
    intro=4;route=null;
    if(!paused){idle=4.5;toggle.textContent='Play'}
  }
  dialog.onkeydown=dialog.onpointerdown=e=>{if(e.target===canvas)intro=4};
  canvas.onwheel=e=>{
    e.preventDefault();manual();
    camera.zoom=G.MathUtils.clamp(camera.zoom*Math.exp(-Math.sign(e.deltaY)*.16),.65,3);
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
  };
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    manual();
    const delta=aim.clone().sub(eye).applyAxisAngle(up,(drag[0]-e.clientX)*.005);
    delta.y=G.MathUtils.clamp(delta.y+(e.clientY-drag[1])*.006,-radius*3,2);
    aim.copy(eye).add(delta);
    drag=[e.clientX,e.clientY];
  };
  function update(dt){
    camera.aspect=canvas.width/canvas.height;
    camera.updateProjectionMatrix();
    if(idle&&!drag){
      idle=Math.max(0,idle-dt);
      if(!idle)toggle.textContent='Pause';
    }
    if(!paused&&!idle&&!drag){
      intro+=dt;
      route ||= plan();
      const {points,from,to,duration}=route;
      const t=G.MathUtils.smoothstep(route.time+=dt,0,duration);
      const u=t*(points.length-1),i=Math.min(points.length-2,Math.floor(u));
      eye.lerpVectors(points[i],points[i+1],u-i);
      aim.lerpVectors(from,to,G.MathUtils.smoothstep(t,0,.64));
      const before=points[Math.max(0,i-10)],after=points[Math.min(points.length-1,i+10)];
      const turn=(eye.x-before.x)*(after.z-eye.z)-(eye.z-before.z)*(after.x-eye.x);
      bank=G.MathUtils.damp(bank,reduced?0:G.MathUtils.clamp(turn*3,-.085,.085),4,dt);
      if(t===1)route=null;
    }
    uniforms.flight.value=1-G.MathUtils.smoothstep(intro,0,3.6);
    eye.y=Math.max(eye.y,floor(eye.x,eye.z)+.2);
    camera.lookAt(aim);camera.rotateZ(bank);
    return camera;
  }
  return {update,map,spectate:true,dispose(){
    uniforms.flight.value=0;
    canvas.onwheel=canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
  }};
}
