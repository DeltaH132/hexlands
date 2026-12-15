import {Model} from './models.js';

const colors={wood:0x42915a,ore:0x849296,sheep:0xa5ce51,wheat:0xf3bc3c,
  brick:0xd67543,gold:0xeea527,desert:0xf5cf80};
function scenery(m,{x,y:z,res},seed,detail){
  // Stable variation, even when a new view arrives over the socket.
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=list=>list[Math.floor(list.length*random())];
  function pine(dx,dz,h){
    m.drum(0x734631,x+dx,h*.16,z+dz,.039,h*.32,.032,5);
    const green=pick([[0x115241,0x237451,0x459244],[0x0f4640,0x146455,0x318863],[0x29592c,0x528d37,0x80b241]]);
    for(let i=0;i<3;i++)m.drum(green[i],x+dx,h*(.39+i*.19),z+dz,h*(.325-i*.05),h*.48,0,7,i);
  }
  function sheep(dx,dz){
    m.ball(0xfffae4,x+dx,.12,z+dz,.145,.106,.11);
    m.ball(0x463e36,x+dx+.112,.139,z+dz+.049,.068,.072,.062);
    for(const s of [-1,1])m.box(0x49372a,x+dx+.073*s,.048,z+dz,.036,.096,.082);
  }
  function mountain(dx,dz,h,base){
    for(let i=0;i<3;i++){
      const bottom=[0,.43,.698][i],top=[.43,.698,1][i];
      m.drum([0x495162,0x748496,0xfffaff][i],x+dx,h*(bottom+top)/2,z+dz,
        base*(1-bottom)+.005,h*(top-bottom),base*(1-top),6,dx);
    }
  }
  if(res==='wood'){
    for(const [dx,dz,h] of [[-.48,-.35,.49],[-.22,-.5,.65],[.03,-.52,.48],[.29,-.43,.67],[.54,-.24,.44],[-.56,-.08,.33],[.57,.048,.36],[-.02,-.32,.42]])
      pine(dx,dz,h*(.87+random()*.22));
  }else if(res==='ore'){
    mountain(-.28,-.35,.59,.37);mountain(.063,-.493,.85,.375);mountain(.395,-.24,.48,.287);
    pine(-.579,-.14,.29);pine(.56,.054,.29);
  }else if(res==='brick'||res==='gold'){
    for(const [dx,dz,h,r] of [[-.4,-.29,.33,.31],[-.1,-.48,.48,.299],[.236,-.421,.347,.29],[.455,-.214,.218,.24]]){
      const layers=res==='brick'?[0x99402a,0xdf7740,0xac472c,0xf59458]:[0x846042,0xffc329,0x8d5433,0xffe07b];
      layers.forEach((c,i)=>m.drum(c,x+dx,h*(i+.5)/4,z+dz,r*(1-i*.104),h/4,r*(.88-i*.097),7,dx));
    }
    for(let j=0;j<5;j++)m.box(res==='gold'?0xffd537:0x99361f,x+.5+j%2*.104,.044+Math.floor(j/2)*.086,z+.115,.098,.082,.171);
  }else if(res==='wheat'){
    for(let i=0;i<10;i++){
      const dx=(i-4.5)*.135,d=.62-Math.abs(dx)*.58;
      m.box(i%2?0xe49721:0xce8120,x+dx,.026,z-.205-d*.37,.117,.06,d,.12);
      for(let j=0;j<4;j++)m.box(pick([0xffdf57,0xffbf15,0xffed94]),x+dx+j*.012,.09,z-.213-j*d*.25,.088,.104,.082,.12,-.16);
    }
    // Thatched mill and four vanes.
    const a=x-.28,b=z-.403;
    m.drum(0xffebbc,a,.2,b,.142,.4,.097);
    m.drum(0xa64928,a,.47,b,.156,.18,0,8);
    if(!detail)for(let i=0;i<4;i++){
      const t=i*Math.PI/2+.54;
      m.box(0x79411f,a+Math.cos(t)*.136,.39+Math.sin(t)*.136,b+.157,.272,.031,.021,0,t);
      m.box(0xfff4cc,a+Math.cos(t)*.186,.39+Math.sin(t)*.186,b+.175,.179,.066,.018,0,t);
    }
    m.ball(0x773719,a,.39,b+.192,.041,.04,.031);
  }else if(res==='sheep'){
    m.stone(0x79b93c,x,.006,z-.433,.562,.155,.309);
    sheep(-.333,-.24);if(!detail)sheep(.062,-.44);sheep(.46,-.127);
    pine(-.534,-.297,.37);
  }else{
    for(let i=-1;i<=1;i++)m.stone(0xe9ab53,x+.26*i,.018,z-.225*i,.44,.16,.199,-.24);
    for(let i=0;i<2;i++){
      const a=x+.38+i*.117;
      m.drum(0x53823b,a,.15,z-.23,.049,.36-i*.1);
      m.ball(0x799738,a,.322-i*.05,z-.23,.049,.048,.049);
    }
  }
  for(let i=0;i<31;i++){
    const a=random()*6.283,r=.52+random()*.26,dx=Math.sin(a)*r,dz=Math.cos(a)*r;
    const size=i%4===0 ? .081 : .039;
    const c=pick(({wood:[0x207552,0x84bd4c],sheep:[0xfff099,0x6eab37],ore:[0x525764,0xc2bbaa],
      brick:[0x9f4325,0xeaa467],wheat:[0xffdc61,0xc58529]})[res]||[0xffde8f,0xd29448]);
    m.stone(c,x+dx,.012,z+dz,size,size*.67,size*.75,a);
  }
}

export function terrain(board,level=0){
  const m=new Model();
  board.hexes.forEach((h,i)=>{
    const {x,y,res}=h;
    if(res==='sea'){
      m.drum(0x146781,x,-.213,y,.984,.074,.977,6);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        m.box(0x80e1dc,x+.843*Math.cos(a),-.156,y+.843*Math.sin(a),.019,.017,.974,-a);
      }
      for(let j=-1;j<=1;j++){
        const dx=.18*j;
        m.box(0x92f3dd,x+dx,-.148,y+.029*Math.abs(j),.166,.017,.023,-j*.23);
      }
      return;
    }
    for(const [r,r2,height,level,col] of [
      [1.171,1.14,.038,-.166,0x9cf8e1],[1.128,1.059,.068,-.134,0xffdfa1],
      [.999,.997,.085,-.088,0x824325],[.996,.975,.058,-.031,0xffdc8c],[.971,.951,.032,.001,colors[res]]
    ]) m.drum(col,x,level,y,r,height,r2,6);
    scenery(m,h,i+8307,level);
    if(!level)return;
    // Rock strata on exposed coast edges only. Leave the vertices clear for buildings.
    for(let j=0;j<6;j++){
      const edge=board.edges[h.edges[j]];
      if(edge.hexes.some(k=>k!==i&&board.hexes[k].res!=='sea'))continue;
      const a=j*Math.PI/3,c=Math.cos(a),s=Math.sin(a);
      for(let k=-4;k<=4;k++){
        const q=(i+1)*17+j*9+k,r=.884+.055*Math.sin(q*51);
        const px=x+c*r-s*k*.099,pz=y+s*r+c*k*.099;
        m.stone([0x705953,0xa48367,0x806c5e,0x594c4e][q%4],px,-.078,pz,.113,.103+.047*Math.cos(q*7),.118,q);
        if(k%3===0)m.stone(0xc5a578,px+c*.116,-.142,pz+s*.116,.073,.072,.082,q);
      }
    }
    if(level<2)return;
    if(res==='ore'){
      m.box(0x352c30,x-.26,.149,y+.024,.25,.25,.12);
      for(const t of [-1,1]){
        m.box(0xaa642b,x-.26+t*.122,.142,y+.085,.043,.273,.049);
        m.box(0xbd9771,x-.26+t*.112,.271,y+.093,.064,.031,.061);
      }
      m.box(0xd79e59,x-.26,.283,y+.092,.34,.054,.061);
    }
    if(res==='wood')for(let k=0;k<8;k++){
      const a=k*.38+1.7;
      const px=x+Math.cos(a)*.686,pz=y+Math.sin(a)*.66;
      m.drum(0x275638,px,.142,pz,.117,.259,0,7);
      m.drum(0x528843,px,.239,pz,.084,.216,0,7);
    }
    if(res==='wheat')for(let k=0;k<3;k++){
      m.drum(0xb87622,x+.51,.114,y+.1*k,.061,.173,.061,8);
      m.drum(0xffdb66,x+.51,.181,y+.1*k,.092,.117,.028,8);
    }
    for(let j=0;j<54;j++){
      const a=2.4*j,r=.455+.265*Math.cos(j*6.73);
      const px=x+r*Math.sin(a),pz=y+r*Math.cos(a);
      if(res==='sheep'||res==='wood')m.box(j%5?0x7db23b:0xffffce,px,.044,pz,.025,.055,.024,a,.38);
      if(res==='wheat')m.box(j%2?0xe99b29:0xffdf6c,px,.043,pz,.031,.043,.107,.12);
    }
  });
  for(const p of board.ports){
    const [a,b]=board.edges[p.edge].v.map(i=>board.vertices[i]);
    for(const t of [.27,.73]){
      const v={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
      m.beam(0x7e482b,v,p,.117,.039);
      for(let i=0;i<6;i++){
        const f=i/6;
        m.box(0xdb9857,v.x+(p.x-v.x)*f,.056,v.y+(p.y-v.y)*f,.166,.032,.087,Math.atan2(p.x-v.x,p.y-v.y));
      }
      m.drum(0x653c2b,v.x,.012,v.y,.047,.208);
    }
  }
  return m.mesh();
}
