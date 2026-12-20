// Shape follows seat order even when a player chooses a different colour.
window.SeatSymbols=(()=>{
  const shapes=['triangle','ring','square','plus','diamond','star'];
  const glyphs=['▲','○','■','✚','◆','★'];
  const paths=[
    'M0 -10L10 8H-10Z',
    'M-9 0A9 9 0 1 0 9 0A9 9 0 1 0 -9 0M-4 0A4 4 0 1 1 4 0A4 4 0 1 1 -4 0',
    'M-8 -8H8V8H-8Z',
    'M-3 -10H3V-3H10V3H3V10H-3V3H-10V-3H-3Z',
    'M0 -11L9 0 0 11 -9 0Z',
    'M0 -11L3 -4 11 -3 5 2 7 10 0 6 -7 10 -5 2 -11 -3 -3 -4Z'
  ];
  const patterns=[[],[6,4],[2,3],[8,3,2,3],[9,3],[2,2,2,4]];
  const ink='#211633',paper='#fffaf0';
  let enabled=false;
  const api={
    get enabled(){return enabled},
    setEnabled(value){enabled=value===true},
    label(players,i){
      if(!players[i])return '';
      const colour=['Red','Blue','Gold','Green','Burnt orange','Ivory'][window.HexEngine.GRAND_COLORS.indexOf(players[i].color)];
      return ' '+(colour||'Seat '+(i+1))+(enabled?' ('+shapes[i]+')':'');
    },
    prefix:i=>enabled&&glyphs[i]?glyphs[i]+' ':'',
    dash:i=>enabled?patterns[i]:[],
    mark(i,x,y,r,route=false,spot){
      if(!enabled)return '';
      const attrs=spot?`data-mark="${spot}" data-seat="${i}"`:'';
      return `<g ${attrs} class="seatMark${route?' routeMark':''}" pointer-events="none" aria-hidden="true">
        <circle cx="${x}" cy="${y}" r="${r}" fill="${paper}" stroke="${ink}" stroke-width=".018"/>
        <path transform="translate(${x} ${y}) scale(${r/12})" d="${paths[i]}" fill="${ink}" stroke="none"/></g>`;
    },
    paint(c,i,x,y,r){
      if(!enabled)return;
      c.save();c.translate(x,y);c.scale(r/12,r/12);
      c.beginPath();c.arc(0,0,12,0,2*Math.PI);
      c.fillStyle=paper;c.fill();c.strokeStyle=ink;c.lineWidth=1.6;c.stroke();
      c.fillStyle=ink;c.fill(new Path2D(paths[i]));c.restore();
    }
  };
  return api;
})();
