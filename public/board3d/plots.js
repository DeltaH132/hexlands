// Resource-local numbering keeps neighbouring plots distinct. Labels, dice
// numbers and the game RNG never enter the scenery seed.
export function plots(hexes){
  const seen=new Map();
  return hexes.map(({res,q,r},i)=>{
    const n=seen.get(res)||0;
    seen.set(res,n+1);
    const seed=(Math.imul((q??i)+39,73856093)^Math.imul((r??0)+31,19349663)^Math.imul(n+17,83492791))>>>0;
    const phase=(seed%997)/997*Math.PI*2;
    return {n,seed,phase,kind:n%5,mill:n%3===0,
      millX:n%2? .31:-.28,fieldAngle:(n*1.147+phase*.19)%Math.PI};
  });
}
