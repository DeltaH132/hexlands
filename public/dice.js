// Presentation only. Both seats animate the same result supplied by the game engine.
window.TableDice = (() => {
  const dots = [[],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]];
  function face(value) {
    return `<div class="die" role="img" aria-label="Rolled ${value}">${dots[value].map(i =>
      `<i style="grid-area:${Math.ceil(i/3)}/${(i-1)%3+1}"></i>`).join('')}</div>`;
  }
  const eventFace=event=>`<div class="die symbol ${event}" role="img" aria-label="${event}" title="${event}">
    <svg viewBox="0 0 40 40" fill="currentColor">${event==='Ship'?
      '<path d="M19 3h2.2v21H19ZM22.4 4Q34 12 32.4 23H22.4ZM17.6 7.5 7.5 23h10.1ZM2 25H38Q35.5 33 29 35H11Q4.5 33 2 25Z"/>':
      '<path d="M4 5h5v5h5V5h5v9h2V5h5v5h5V5h5v12h-3v18h-9v-9a4 4 0 0 0-8 0v9H7V17H4Z"/>'}</svg></div>`;
  // gate: the engine's city-gate summary ({track, red, min}) when the event die shows a gate.
  async function roll(stage, values, event, battle, gate, botName) {
    const total = values[0]+values[1];
    stage.innerHTML = values.map(face).join('')+(event?eventFace(event):'')+
      `<strong class="${gate?'gate':''}">Rolled ${total}${event&&!gate?' · '+event:''}${gate?window.GateCards.bannerLine(gate):''}</strong>`;
    const result=stage.querySelector('strong');
    if (botName) result.textContent=botName+' rolled '+total;
    let content=result;
    stage.hidden = false;
    try {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      let model=document.querySelector('.modelBoard');
      // The TV has no camera controls. Follow its saved board preferences.
      if(document.body.classList.contains('tv')){
        try{
          model=localStorage.getItem('hexlands-board-view')!=='2D';
          if(model && localStorage.getItem('hexlands-detail')==='0') return;
        }catch{}
      }
      if(model && document.querySelector('.modelQuality select')?.value==='0') return;
      let thrown=false;
      if(model){
        try{
          const {toss}=await import('./board3d/dice.js');
          if(!stage.contains(result)) return;
          await toss(stage,event?[...values,event]:values,dots);
          thrown=true;
        }catch(error){ console.warn('Using 2D dice',error); }
      }
      if(!thrown){
        const w = stage.clientWidth, h = stage.clientHeight;
        const animations = [...stage.querySelectorAll('.die')].map((die,i) => {
          const sign = event ? i-1 : i ? 1 : -1;
          // The dice take different paths, rebound and settle on their final faces.
          const points = [[0,.48,.36,840,.75],[.28,.18,-.22,520,1.25],
            [.51,.065,.09,285,.92],[.68,.04,-.075,138,1.1],
            [.83,.01,.02,48,.97],[.94,.008,-.012,9,1.02],[1,0,0,0,1]];
          return die.animate(points.map(([offset,x,y,angle,size])=>({
            offset, transform:`translate(${sign*x*w}px,${y*h}px) rotate(${(sign||1)*angle}deg) scale(${size})`
          })),{duration:900+i*130,easing:'ease-out'}).finished;
        });
        await Promise.all(animations);
      }
      if (!stage.contains(result)) return;
      await result.animate([{opacity:0,scale:'.8'},{opacity:1,scale:'1',offset:.1},{opacity:1}],{duration:botName?950:gate?2600:1850}).finished;
      if(battle && stage.contains(result)) {
        stage.replaceChildren();
        const panel=document.createElement('div');
        content=panel;
        panel.className='battle';
        const heading=document.createElement('b');
        heading.textContent=battle.won?'Coast defended':'Barbarians break through';
        const line=document.createElement('p');
        line.textContent=battle.defense+' defense · '+battle.attack+' attackers';
        panel.append(heading,line,document.createTextNode(battle.detail));
        stage.append(panel);
        await panel.animate([{opacity:0,scale:'.8'},{opacity:1,scale:'1',offset:.15},{opacity:1,offset:.92},{opacity:0}],{duration:2100}).finished;
      }
    } finally {
      if (stage.contains(content)) {
        stage.hidden=true;
        stage.replaceChildren();
      }
    }
  }
  return {roll,face,eventFace};
})();
