// Spatial arrow navigation between on-screen points. Works on any projected
// board (2D SVG or a rotated 3D camera) because it compares screen positions.
(function(root){
  const DIRS={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  // Nearest item in a direction: prefer items inside a 45 degree cone, score
  // by forward distance plus a penalty for sideways drift. Fall back to the
  // whole half-plane so every reachable item stays reachable.
  function nearest(from,items,key){
    const d=DIRS[key];
    if(!d||!from)return null;
    let best=null,score=Infinity,wide=null,wideScore=Infinity;
    for(const it of items){
      if(it.id===from.id)continue;
      const dx=it.x-from.x,dy=it.y-from.y;
      const forward=dx*d[0]+dy*d[1];
      if(forward<=.5)continue;
      const side=Math.abs(dx*d[1]-dy*d[0]);
      const s=forward+2*side;
      if(side<=forward){if(s<score){score=s;best=it;}}
      else if(forward+4*side<wideScore){wideScore=forward+4*side;wide=it;}
    }
    return best||wide;
  }
  // Starting point: the item closest to the top left, so Tab lands predictably.
  function first(items){
    let best=null;
    for(const it of items)if(!best||it.y+it.x*.5<best.y+best.x*.5)best=it;
    return best;
  }
  const api={nearest,first,DIRS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.BoardNav=api;
})(typeof window!=='undefined'?window:this);
