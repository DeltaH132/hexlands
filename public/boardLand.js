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
  const oak=ground+path('#673e29','M-4 -10H4V18H-4Z')+
    path('#1e5938','M-22 -9L-13 -25L4 -30L21 -16L23 0L9 10H-12L-22 2Z')+
    path('#659e41','M-22 -9L-13 -25L4 -30L16 -20L6 -4L-12 1Z');
  const cabin=ground+path('#ce9251','M-18 -5H18V17H-18Z')+
    path('#633524','M-25 -4L-10 -21H10L25 -4ZM-5 17V3H5V17Z')+
    path('#ee8846','M-25 -4L-10 -21H10L-4 -4Z');
  const logs=repeat(3,i=>at(path('#6f4124','M-13 -5H13V5H-13Z')+
    '<circle cx="-13" r="5" fill="#efbb75"/>',i*3,i*-10));
  const hay=ground+path('#b16a22','M-24 16L-17 -9L-4 -24H5L17 -9L24 16Z')+
    path('#fff2a3','M-24 12L-17 -9L-4 -24H5L-3 -7L-7 12Z')+
    path('#e79924','M-7 12L-3 -7L5 -24L13 -6L16 12Z');
  const scarecrow=path('#78432b','M-3 -15H3V21H-3ZM-24 -6H24V-2H-24Z')+
    path('#ae492d','M-17 -8H17V0H8L12 11H-12L-8 0H-17Z')+
    path('#fff1ac','M-7 -19H7V-8H-7Z')+path('#78432b','M-14 -21H-7V-28H7V-21H14V-17H-14Z');
  const kiln=path('#853322','M-21 16V2L-8 -12V-27H8V-12L21 2V16Z')+
    path('#ffac63','M-21 2L-8 -12H8L-4 2ZM-11 -29H11V-24H-11Z')+
    path('#421e22','M-9 16V9Q0 -6 9 9V16Z')+path('#ffbb31','M-5 16L0 6L5 16Z');
  const pit=path('#923c2c','M-27 0L-9 -13H16L27 1L9 13H-16Z')+
    path('#ffab65','M-27 0L-16 13H9L27 1L7 6H-12ZM-17 -4L-6 -10H12L-4 -6Z');
  const vein=rock+path('#e2f6fa','M-12 6L-3 -6L2 -3L10 -7L3 2L-2 0Z');
  const flip=art=>`<g transform="scale(-1 1)">${art}</g>`;

  // Each layout keeps the central disc free. Small accents disappear on phones.
  const forest=(top,left,right,base)=>at(fir,-34,-41,.86)+at(right,31,-44,.82)+at(top,0,-55,1.07)+
    at(left,-58,-7,.84)+at(right,58,5,.93)+at(base,-17,61,.6)+at(left,15,65,.68)+
    fine(at(fir,57,-28,.55)+at(left,-53,28,.61)+at(right,39,40,.54));
  const meadow=(top,left,right,base)=>at(top,-19,-51,.9)+at(flock,23,-47,.84)+
    at(left,-57,6,.72)+at(right,57,-5,.71)+at(base,0,60,.91)+
    fine(at(flock,47,32,.51)+at(fence,-50,30,.55));
  const field=(top,left,right,base)=>at(left,-58,-17)+at(right,58,-13)+
    at(rows,-33,-49,.69)+at(flip(rows),33,-49,.69)+at(base,0,62,.65)+
    at(top,0,-55)+fine(at(rows,-27,49,.45)+at(rows,27,49,.45));
  const range=(front,side,base,offset)=>at(summit,-33,-36,.77)+at(summit,28,-42,.91)+
    at(summit,offset,-51,1.18)+at(front,offset,-45,.95)+at(side,-56,10,.93)+
    at(rock,56,22,.89)+at(base,3,66,.73)+fine(at(rock,-25,51,.63)+at(side,58,-1,.54)+at(rock,-45,33,.49));
  const quarry=(top,left,right,base)=>at(ridge,-31,-40,.84)+at(ridge,34,-39,.76)+
    at(top,0,-52,1.15)+at(left,-56,10,.74)+at(right,57,6,.84)+at(base,1,62,.84)+
    fine(at(bricks,-30,49,.53)+at(ridge,46,33,.48));
  const sands=(x,accent,extra)=>at(dune,x,-47,.91)+at(dune,-x,-17,.83)+
    at(dune,x,21,.93)+at(dune,-x,52,.73)+at(accent,-29,-35,.64)+
    at(extra,49,2,.81)+at(scrub,-19,60,.57)+fine(at(scrub,28,-39,.39));
  const scenes={
    wood:{hut:forest(cabin,fir,oak,logs),pines:forest(fir,fir,fir,fir),
      grove:forest(oak,oak,fir,oak),logging:forest(fir,oak,oak,logs)},
    sheep:{fold:meadow(cabin,flock,fence,fence),pair:meadow(flip(flock),flock,fence,fence),
      grazing:meadow(fence,flip(flock),flock,flock),paddock:meadow(flock,fence,fence,flip(flock))},
    wheat:{windmill:field(mill,rows,rows,rows),stack:field(hay,flip(rows),rows,fence),
      guard:field(scarecrow,rows,flip(rows),hay),harvest:field(at(hay,-10,0,.82)+at(hay,11,6,.69),flip(rows),flip(rows),rows)},
    ore:{mine:range(mine,rock,rock,-4),peaks:range('',rock,summit,6),
      seam:range(vein,vein,rock,-8),crags:range(rock,summit,vein,3)},
    brick:{kiln:quarry(kiln,ridge,bricks,ridge),clay:quarry(ridge,pit,ridge,pit),
      stacks:quarry(ridge,bricks,bricks,bricks),dig:quarry(pit,ridge,bricks,ridge)},
    gold:{nuggets:range(gold,gold,gold,-4),lode:range(vein,gold,gold,6),rush:range(gold,rock,vein,-7)},
    desert:{dry:sands(-10,scrub,scrub),stones:sands(18,rock,rock),brush:sands(0,rock,scrub)}
  };
  const bevel=path('#ffffff55','M-82 47V-47L0 -95L82 -47V-41L0 -88L-76 -43V43Z')+
    path('#132e3638','M-82 47L0 95L82 47V-47L76 -43V43L0 87L-76 43Z');
  const hill=path('#233a401a','M-78 8Q-30 -12 0 15T78 8V43L0 88L-78 43Z');
  const landmarks={wheat:'windmill',wood:'hut',sheep:'fold',ore:'mine',brick:'kiln'};
  function hash(str){
    let n=2166136261;
    for(const ch of str)n=Math.imul(n^ch.charCodeAt(0),16777619);
    return n>>>0;
  }
  function variants(hexes){
    const sorted=hexes.slice().sort((a,b)=>a.q-b.q||a.r-b.r);
    const seed=hash(sorted.map(h=>[h.q,h.r,h.res].join(',')).join('|'));
    const result=new Map();
    for(const [res,art] of Object.entries(scenes)){
      const group=sorted.filter(h=>h.res===res);
      if(!group.length)continue;
      const landmark=landmarks[res];
      const start=hash(seed+res);
      if(landmark)result.set(group.splice(start%group.length,1)[0],landmark);
      const names=Object.keys(art).filter(name=>name!==landmark);
      const counts=names.map(()=>0);
      const placed=new Map();
      for(const hex of group){
        const {q,r}=hex;
        // Only these three neighbours precede us in axial order.
        const busy=[placed.get([q-1,r].join()),placed.get([q-1,r+1].join()),placed.get([q,r-1].join())];
        const first=hash([start,q,r].join())%names.length;
        let pick;
        for(let i=0;i<names.length;i++){
          const j=(first+i)%names.length;
          if(!busy.includes(j)&&(pick===undefined||counts[j]<counts[pick]))pick=j;
        }
        if(pick===undefined){
          // A crowded cluster can exhaust all three choices. Axial stripes
          // give a proper three-colouring for the entire cluster in one pass.
          // Grand Isle offsets every q by half a tile to centre the island.
          for(const h of group)result.set(h,names[((Math.floor(h.q)-h.r+start)%3+3)%3]);
          break;
        }
        placed.set([q,r].join(),pick);
        result.set(hex,names[pick]);
        counts[pick]++;
      }
    }
    return result;
  }
  root.BoardLand={
    variants,
    defs:Object.entries(scenes).map(([key,arts])=>Object.entries(arts).map(([name,art])=>
      `<g id="land-${key}-${name}">${hill+art}</g>`).join('')).join('')+
      `<g id="land-bevel" transform="scale(.01)">${bevel}</g>`,
    tile:({res,x,y,q,r},variant)=>{
      const mirror=(Math.floor(q)-r)%2 ? ' scale(-1 1)' : '';
      return `<g transform="translate(${x} ${y})" pointer-events="none"><use href="#land-${res}-${variant}" transform="scale(.01)${mirror}"/><use href="#land-bevel"/></g>`;
    }
  };
})(window);
