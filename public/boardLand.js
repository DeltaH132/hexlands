// Little kingdoms. One copy of each landscape per board; the client places
// instances below the existing number discs. 100 drawing units = one edge.
(function(root) {
  const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
  const at=(art,x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
  const fine=art=>`<g class="terrainFine">${art}</g>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const ground=`<ellipse cy="16" rx="21" ry="5" fill="#142d35" opacity=".18"/>`;
  const fir=ground+path('#65422a','M-4 4H4V18H-4Z')+
    path('#124d40','M0 -33L-15 -8H-9L-21 11H21L9 -8H15Z')+
    path('#26755a','M0 -33L-15 -8H-9L-21 11H0Z');
  const flock=ground+path('#29363b','M-13 4H-8V18H-13ZM8 4H13V18H8Z')+
    path('#e2ddbe','M-21 0Q-21 -12 -4 -12Q19 -12 18 3Q18 15 6 12Q0 17 -6 12Q-19 15 -21 0Z')+
    path('#fff9e3','M-20 5Q-28 -5 -16 -10Q-13 -20 -3 -15Q9 -21 13 -12Q23 -8 15 2Q9 9 2 6Q-5 12 -10 6Z')+
    path('#283742','M9 -6Q11 -15 21 -11L28 -13L24 -6Q26 5 16 5Q8 5 9 -6Z');
  const fence=path('#85572e','M-25 -5L25 3V7L-25 -1ZM-25 4L25 12V15L-25 7ZM-22 -11H-18V11H-22ZM-2 -8H2V14H-2ZM18 -5H22V18H18Z');
  const mill=ground+path('#fff1cb','M-16 21L-9 -11H9L16 21Z')+
    path('#ddb47f','M7 21L4 -11H9L16 21Z')+path('#ac4d2e','M-16 -9L0 -23L16 -9Z')+
    path('#64402a','M-4 21V13Q0 7 4 13V21Z')+
    repeat(4,i=>`<path transform="translate(0 -6) rotate(${35+i*90})" d="M0 0V-30H7V-11H0" fill="#fff8dc" stroke="#734832" stroke-width="2.6"/>`)+
    '<circle cy="-6" r="4" fill="#613927"/>';
  const summit=path('#435970','M-35 18L-4 -29L31 18Z')+
    path('#667f99','M-35 18L-4 -29L-10 18Z')+
    path('#fff9e7','M-18 -7L-4 -29L13 -6L1 -10L-4 -4L-10 -12Z');
  const mine=path('#bd8450','M-13 14V-2L-7 -9H7L13 -2V14Z')+
    path('#202d37','M-8 14V0L-4 -4H4L8 0V14Z')+path('#efbc7e','M-13 -6H13V-2H-13Z');
  const ridge=path('#b54e34','M-31 17L-18 -12L-7 -18H9L27 17Z')+
    path('#e97e48','M-31 17L-18 -12L-7 -18L-12 4L1 17Z')+
    path('#ffbb77','M-18 -12L-7 -18H9L12 -12ZM-26 4H-5L-8 8H-28Z');
  const bricks=path('#803526','M-18 1H-1V12H-18ZM1 1H18V12H1ZM-9 -12H8V-1H-9Z')+
    path('#ffba7c','M-18 1H-1V4H-18ZM1 1H18V4H1ZM-9 -12H8V-9H-9Z');
  const rock=path('#465972','M-20 8L-11 -8L3 -12L18 -3L22 10H-13Z')+
    path('#96aec0','M-20 8L-11 -8L3 -12L-3 1Z');
  const gold=path('#92511b','M-21 11L-13 -7L0 -14L15 -8L22 11Z')+
    path('#ffc732','M-21 11L-13 -7L0 -14L-7 11Z')+path('#fff09c','M-13 -7L0 -14L15 -8L2 -4Z');
  const dune=path('#cd9151','M-63 8Q-28 8 -7 -11Q19 -30 60 9Q23 0 -2 9T-63 8Z')+
    path('#fff0b1','M-63 8Q-28 8 -7 -11Q19 -30 60 9Q21 -20 -1 -6Q-22 9 -63 8Z');
  const scrub=path('#91572c','M-3 12L-15 -5L-5 1L-8 -14L1 0L8 -16L7 1L17 -5L4 12Z');
  const rows=repeat(5,i=>at(path('#cb8c23','M-15 0L15 -12V-8L-15 4Z'),0,i*9));
  const scenes={
    wood:at(fir,-34,-41,.86)+at(fir,29,-46,.82)+at(fir,0,-55,1.07)+
      at(fir,-58,-7,.84)+at(fir,58,5,.93)+at(fir,-18,57,.76)+at(fir,11,64,.81)+
      fine(at(fir,57,-28,.55)+at(fir,-53,28,.61)+at(fir,39,40,.54)),
    sheep:at(fence,-22,-54,.88)+at(flock,24,-50,.86)+at(flock,-17,-44,.8)+
      at(fence,56,6,.7)+at(flock,-57,8,.69)+at(fence,-4,59,.93)+
      fine(at(flock,50,33,.51)+at(fence,-51,32,.55)),
    wheat:at(rows,-58,-21)+at(rows,58,-11)+at(rows,-33,-49,.69)+at(rows,33,-49,.69)+
      at(rows,0,57,.67)+at(mill,0,-55,1.02)+fine(at(rows,-27,49,.45)+at(rows,27,49,.45)),
    ore:at(summit,-33,-36,.77)+at(summit,28,-42,.91)+at(summit,-6,-51,1.18)+
      at(mine,-3,-45,.95)+at(rock,-56,10,.93)+at(rock,56,22,.89)+at(rock,3,61,1)+
      fine(at(rock,-25,51,.63)+at(rock,58,-1,.54)+at(rock,-45,33,.49)),
    brick:at(ridge,-31,-40,.84)+at(ridge,1,-53,1.27)+at(ridge,34,-39,.76)+
      at(bricks,5,-45,.93)+at(ridge,-56,10,.69)+at(bricks,57,6,.87)+
      at(ridge,1,55,1)+fine(at(bricks,-21,55,.59)+at(ridge,46,33,.48)),
    gold:at(summit,24,-42,.9)+at(summit,-15,-49,1.15)+at(gold,-4,-42,1.21)+
      at(gold,57,9,.84)+at(gold,-58,13,.85)+at(gold,0,61,1.14)+fine(at(rock,38,42,.5)),
    desert:at(dune,-10,-47,.91)+at(dune,25,-17,.83)+at(dune,-15,21,.93)+at(dune,12,52,.73)+
      at(scrub,-29,-35,.64)+at(scrub,49,2,.81)+at(scrub,-19,60,.57)+fine(at(scrub,28,-39,.39))
  };
  const bevel=path('#ffffff55','M-82 47V-47L0 -95L82 -47V-41L0 -88L-76 -43V43Z')+
    path('#132e3638','M-82 47L0 95L82 47V-47L76 -43V43L0 87L-76 43Z');
  const hill=path('#233a401a','M-78 8Q-30 -12 0 15T78 8V43L0 88L-78 43Z');
  root.BoardLand={
    defs:Object.entries(scenes).map(([key,art])=>`<g id="land-${key}">${hill+art}</g>`).join('')+
      `<g id="land-bevel" transform="scale(.01)">${bevel}</g>`,
    // Alternate neighbouring layouts without flipping the light on the bevel.
    tile:({res,x,y,q,r})=>{
      const mirror=(q-r)%2 ? ' scale(-1 1)' : '';
      return `<g transform="translate(${x} ${y})" pointer-events="none"><use href="#land-${res}" transform="scale(.01)${mirror}"/><use href="#land-bevel"/></g>`;
    }
  };
})(window);
