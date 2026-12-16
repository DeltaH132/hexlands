import * as G from './three.js';
import {hottest} from './activity.js';

export function spectator({view,canvas,dialog,button,reduced,heat,uniforms}){
  const camera=new G.OrthographicCamera(-1,1,1,-1,.1,100);
  const bounds=[...view.board.vertices,...view.board.ports];
  const radius=Math.max(...bounds.map(p=>Math.hypot(p.x,p.y)))+.8;
  const overview={x:0,y:0,zoom:1};
  let pose={...overview},start,from,target,drag,idle=0,paused=false,hold=0;
  let intro=reduced?null:performance.now();
  const toggle=button('Pause',()=>{
    paused=!(paused||idle);idle=0;target=null;
    toggle.textContent=paused?'Play':'Pause';
  });
  function skip(){intro=null}
  dialog.onkeydown=dialog.onpointerdown=skip;
  function manual(){
    skip();target=null;
    if(!paused){idle=performance.now()+4500;toggle.textContent='Play'}
  }
  canvas.onwheel=e=>{
    e.preventDefault();manual();
    pose.zoom=G.MathUtils.clamp(pose.zoom*Math.exp(-Math.sign(e.deltaY)*.16),.8,5);
  };
  canvas.onpointerdown=e=>{
    if(!e.isPrimary)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
  };
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    manual();
    const k=2*camera.top/(pose.zoom*canvas.clientHeight);
    pose.x=G.MathUtils.clamp(pose.x-(e.clientX-drag[0])*k,-radius,radius);
    pose.y=G.MathUtils.clamp(pose.y-(e.clientY-drag[1])*k/.84,-radius,radius);
    drag=[e.clientX,e.clientY];
  };
  let changed=true,next=overview,lastCheck=-Infinity,lastPoint;
  function update(){
    const now=performance.now(),aspect=canvas.width/canvas.height;
    if(idle&&now>=idle&&!drag){idle=0;toggle.textContent='Pause'}
    const flight=intro===null?0:1-G.MathUtils.smoothstep(now-intro,0,3600);
    uniforms.flight.value=flight;
    if(!flight&&!paused&&!idle&&!drag){
      // All scores decay at the same rate. Only a new event can change their order.
      if(lastPoint!==heat.at(-1)||now-lastCheck>250){
        next=hottest(heat,now)||overview;
        lastPoint=heat.at(-1);lastCheck=now;
      }
      if(!target||next!==target&&now>=hold){
        from={...pose};target=next;start=now;hold=target===overview?0:now+3000;
      }
      const f=reduced?1:G.MathUtils.smoothstep(now-start,0,2450);
      pose.x=G.MathUtils.lerp(from.x,target.x,f);
      pose.y=G.MathUtils.lerp(from.y,target.y,f);
      pose.zoom=G.MathUtils.lerp(from.zoom,target.zoom??Math.min(3,radius/2.6),f);
    }
    const half=radius*Math.max(1,1/aspect);
    const zoom=pose.zoom/(1+1.65*flight);
    changed=camera.right!==half*aspect||camera.top!==half||camera.zoom!==zoom||
      camera.position.x!==pose.x||camera.position.z!==pose.y+19*(1-flight);
    if(!changed)return camera;
    Object.assign(camera,{left:-half*aspect,right:half*aspect,top:half,bottom:-half,zoom});
    camera.position.set(pose.x,30+24*flight,pose.y+19*(1-flight));
    camera.lookAt(pose.x,0,pose.y);
    camera.updateProjectionMatrix();
    return camera;
  }
  return {update,changed:()=>changed,spectate:true,dispose(){
    uniforms.flight.value=0;
    canvas.onwheel=canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
  }};
}
