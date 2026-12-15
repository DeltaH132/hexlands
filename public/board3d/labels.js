// The board applies squashY(cos tilt) * rotation(yaw). Undo both at the
// anchor, then apply one screen scale. The orthographic meshes have no
// perspective, so use camera depth to vary the amount of shrinkage.
export function labelMatrix(x,y,u,v,t,s,scale,overhead){
  const depth=s*(v*x+u*y);
  // At the tilt limit 1-cos(tilt) is .41. Ease off the shrinkage on small
  // boards to keep discs around 14px or larger, bounded by available space.
  const full=Math.max(24,overhead);
  const shrink=Math.min(.58*full,2*(full-19))*(1-t)*(1-depth/30);
  const k=Math.min(1.32,(full-shrink)/scale);
  const a=u*k,b=-v*k,c=v*k/t,d=u*k/t;
  return [a,b,c,d,x-a*x-c*y,y-b*x-d*y];
}

export function projectLabels(svg,u,v,t,s,scale,overhead){
  for(const el of svg.querySelectorAll('[data-token],.harbour,.swapTag,.swapPreview,.swapWas,.swapHalo')){
    // Keep Invention notes above/below the number even after a half-turn.
    const note=el.hasAttribute('data-anchor-y');
    const circle=el.querySelector('circle')||el;
    const x=note ? +el.querySelector('text').getAttribute('x') : circle.cx.baseVal.value;
    const y=note ? +el.dataset.anchorY : circle.cy.baseVal.value;
    const m=labelMatrix(x,y,u,v,t,s,scale,overhead);
    if(el.matches('.swapHalo')){
      // Its pulse animates transform, so use the independent CSS properties.
      const k=Math.hypot(m[0],m[1]);
      el.style.setProperty('--halo-scale',k+' '+k/t);
      el.style.setProperty('--halo-angle',Math.atan2(-v,u)+'rad');
    }else el.style.setProperty('--face','matrix('+m.join(',')+')');
  }
}
