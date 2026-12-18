// The board applies squashY(cos tilt) * rotation(yaw). Undo both at the
// anchor, then apply one screen scale. The orthographic meshes have no
// perspective, so use camera depth to vary the amount of shrinkage.
export function labelMatrix(x,y,u,v,t,s,scale,overhead,out=[]){
  const depth=s*(v*x+u*y);
  // At the tilt limit 1-cos(tilt) is .41. Ease off the shrinkage on small
  // boards to keep discs around 14px or larger, bounded by available space.
  const full=Math.max(24,overhead);
  const shrink=Math.min(.58*full,2*(full-19))*(1-t)*(1-depth/30);
  const k=Math.min(1.32,(full-shrink)/scale);
  const a=u*k,b=-v*k,c=v*k/t,d=u*k/t;
  out[0]=a;out[1]=b;out[2]=c;out[3]=d;
  out[4]=x-a*x-c*y;out[5]=y-b*x-d*y;
  return out;
}

// Board redraws and Invention effects replace the anchors. Camera motion
// only changes their matrices, so keep selectors off the frame path.
export function labelAnchors(svg){
  const labels=[];
  for(const el of svg.querySelectorAll('.seatMark,.tokenFace,.harbour,.swapTag,.swapPreview,.swapWas,.swapHalo')){
    // Keep Invention notes above/below the number even after a half-turn.
    const note=el.hasAttribute('data-anchor-y');
    const circle=el.querySelector('circle')||el;
    const x=note ? +el.querySelector('text').getAttribute('x') : circle.cx.baseVal.value;
    const y=note ? +el.dataset.anchorY : circle.cy.baseVal.value;
    labels.push({el,x,y,halo:el.matches('.swapHalo')});
  }
  return labels;
}

const matrix=[];
export function projectLabels(labels,u,v,t,s,scale,overhead){
  for(const {el,x,y,halo} of labels){
    const m=labelMatrix(x,y,u,v,t,s,scale,overhead,matrix);
    if(halo){
      // Its pulse animates transform, so use the independent CSS properties.
      const k=Math.hypot(m[0],m[1]);
      el.style.setProperty('--halo-scale',k+' '+k/t);
      el.style.setProperty('--halo-angle',Math.atan2(-v,u)+'rad');
    }else el.style.setProperty('--label-face','matrix('+m.join(',')+')');
  }
}
