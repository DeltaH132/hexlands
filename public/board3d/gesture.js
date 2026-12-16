// Leave taps on the SVG. Once motion wins, capture on the stable board wrapper.
export function cameraGesture(wrap,scene){
  const points=new Map();
  let moving=false;
  function down(e){
    if(e.isPrimary)points.clear();
    else if(!points.size||points.size>=2||e.pointerType!=='touch')return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    moving=points.size===2;
    if(moving)for(const id of points.keys())wrap.setPointerCapture(id);
    return moving;
  }
  function move(e){
    const point=points.get(e.pointerId);
    if(!point||e.pointerType==='mouse'&&!(e.buttons&1))return;
    const x=e.clientX-point.x,y=e.clientY-point.y;
    if(!moving&&Math.hypot(x,y)<6)return;
    if(!moving)wrap.setPointerCapture(e.pointerId);
    moving=true;
    if(points.size===2){
      const [a,b]=points.values(),other=a===point?b:a;
      const before=Math.hypot(point.x-other.x,point.y-other.y);
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
      if(before&&after)scene.adjust(after/before);
    }else scene.drag(x,y,e.shiftKey);
    point.x=e.clientX;point.y=e.clientY;
    return true;
  }
  function end(e){
    // The old SVG target's implicit capture loss bubbles during the handoff.
    if(e.type==='lostpointercapture'&&e.target!==wrap)return;
    points.delete(e.pointerId);
  }
  return {down,move,end,clear:()=>points.clear(),active:()=>points.size>0};
}
