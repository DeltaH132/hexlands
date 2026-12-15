// Read-only highlights use the same projected vertices as the hit targets.
export function insights(svg){
  const ns='http://www.w3.org/2000/svg';
  const layer=document.createElementNS(ns,'g');
  layer.id='oddsOverlay';
  layer.setAttribute('pointer-events','none');
  const hint=document.createElement('div');
  hint.id='yieldHint';hint.hidden=true;
  svg.parentElement.append(hint);
  let state,heat=false,last;
  const odds=n=>n?6-Math.abs(7-n):0;
  function circle(p,r,fill,stroke,alpha=1){
    const node=document.createElementNS(ns,'circle');
    for(const [k,v] of Object.entries({cx:p.x,cy:p.y,r,fill,stroke,'stroke-width':.042,opacity:alpha}))node.setAttribute(k,v);
    layer.append(node);
  }
  function reset(){
    hint.hidden=true;last=null;layer.replaceChildren();
    if(!state||!heat)return;
    for(const [i,h] of state.board.hexes.entries()){
      if(!h.num)continue;
      const hot=odds(h.num);
      circle(h,.765,i===state.robber?'#272741':['','#407eb2','#46c3bc','#fee871','#ff902c','#ec4132'][hot],'#fff6d4',.43);
    }
    hint.textContent='Roll odds  ·  blue 3%  →  red 14%  ·  H to hide';
    hint.hidden=false;
  }
  document.addEventListener('keydown',e=>{
    if(!state||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.key.toLowerCase()!=='h'||
      e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')||!svg.clientWidth)return;
    heat=!heat;reset();
  });
  svg.addEventListener('pointerleave',reset);
  svg.addEventListener('pointermove',e=>{
    if(!state||heat||e.pointerType!=='mouse'||e.buttons)return;
    const {vertices,hexes}=state.board;
    const target=e.target.closest('.v-target');
    if(target&&['setupSettlement','buildSettlement'].includes(svg.dataset.kind)){
      const v=+target.dataset.v;
      if(last==='v'+v)return;
      reset();last='v'+v;
      let count=0;
      for(const i of vertices[v].hexes){
        const h=hexes[i];if(!h.num||i===state.robber)continue;
        count+=odds(h.num);circle(h,.57,'none','#ffe377');
      }
      hint.textContent='Expected yield  ·  '+(count*10/36).toFixed(1)+' cards per 10 rolls';
      hint.hidden=false;
      return;
    }
    const matrix=svg.getScreenCTM();if(!matrix)return;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    const n=hexes.find(h=>h.num&&Math.hypot(h.x-p.x,h.y-p.y)<.42)?.num;
    if(last===n)return;
    reset();last=n;
    if(!n)return;
    for(const [i,h] of hexes.entries())if(h.num===n){
      circle(h,.52,'none',i===state.robber?'#e6583e':'#fffad9');
      if(i!==state.robber)for(const v of h.verts){
        const b=state.buildings[v];
        if(b)circle(vertices[v],.39,'none',state.players[b.owner].color);
      }
    }
    hint.textContent='Roll '+n+'  ·  '+(odds(n)*100/36).toFixed(1)+'% on two dice';
    hint.hidden=false;
  });
  return v=>{
    state=v;
    if(!v){heat=false;layer.remove()}
    else if(layer.parentNode!==svg)svg.insertBefore(layer,svg.querySelector('[data-token]'));
    reset();
  };
}
