// Presentation only. Both seats animate the same result supplied by the game engine.
window.TableDice = (() => {
  const dots = [[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
  function face(value) {
    return `<div class="die" role="img" aria-label="Rolled ${value}">${dots[value].map(i =>
      `<i style="grid-area:${Math.ceil(i/3)}/${(i-1)%3+1}"></i>`).join('')}</div>`;
  }
  async function roll(stage, values) {
    const total = values[0]+values[1];
    stage.innerHTML = values.map(face).join('')+`<strong>Rolled ${total}</strong>`;
    stage.hidden = false;
    try {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const w = stage.clientWidth, h = stage.clientHeight;
      const animations = [...stage.querySelectorAll('.die')].map((die,i) => {
        const sign = i ? 1 : -1;
        // The dice take different paths, rebound and settle on their final faces.
        const points = [[0,.48,.36,840,.75],[.28,.18,-.22,520,1.25],
          [.51,.065,.09,285,.92],[.68,.04,-.075,138,1.1],
          [.83,.01,.02,48,.97],[.94,.008,-.012,9,1.02],[1,0,0,0,1]];
        return die.animate(points.map(([offset,x,y,angle,size])=>({
          offset, transform:`translate(${sign*x*w}px,${y*h}px) rotate(${sign*angle}deg) scale(${size})`
        })),{duration:900+i*130,easing:'ease-out'}).finished;
      });
      await Promise.all(animations);
      await stage.querySelector('strong').animate([{opacity:0,scale:'.8'},{opacity:1,scale:'1',offset:.28},{opacity:1}],{duration:460}).finished;
    } finally {
      stage.hidden=true;
      stage.replaceChildren();
    }
  }
  return {roll,face};
})();
