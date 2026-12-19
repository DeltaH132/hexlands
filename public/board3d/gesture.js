// Leave taps on the SVG. Once motion wins, capture on the stable board wrapper.
export function cameraGesture(wrap,scene){
  const points=new Map();
  let moving=false;
  function capture(id){
    // A state redraw can release the browser's implicit SVG capture.
    if(!wrap.hasPointerCapture?.(id))wrap.setPointerCapture(id);
  }
  function down(e){
    if(e.isPrimary)points.clear();
    else if(!points.size||points.size>=2||e.pointerType!=='touch')return;
    const right=e.pointerType==='mouse'&&e.button===2;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,right});
    moving=points.size===2;
    if(moving)for(const id of points.keys())capture(id);
    return moving;
  }
  function move(e){
    const point=points.get(e.pointerId);
    if(!point||e.pointerType==='mouse'&&!(e.buttons&(point.right?2:1)))return;
    const x=e.clientX-point.x,y=e.clientY-point.y;
    if(!moving&&Math.hypot(x,y)<6)return;
    if(!moving)capture(e.pointerId);
    moving=true;
    if(points.size===2){
      const [a,b]=points.values(),other=a===point?b:a;
      const before=Math.hypot(point.x-other.x,point.y-other.y);
      const after=Math.hypot(e.clientX-other.x,e.clientY-other.y);
      // The old midpoint stays under the moving fingers, including at zoom limits.
      const factor=before>8&&after>8?after/before:1;
      if(scene.pinch)scene.pinch(factor,(point.x+other.x)/2,(point.y+other.y)/2,x/2,y/2);
      else scene.adjust(factor);
    }else scene.drag(x,y,point.right||e.pointerType==='touch'||e.shiftKey);
    point.x=e.clientX;point.y=e.clientY;
    return true;
  }
  function end(e){
    // The old SVG target's implicit capture loss bubbles during the handoff.
    if(e.type==='lostpointercapture'&&e.target!==wrap)return;
    points.delete(e.pointerId);
    if(!points.size)moving=false;
  }
  return {down,move,end,clear:()=>points.clear(),active:()=>points.size>0};
}
