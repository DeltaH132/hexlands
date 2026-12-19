import {Model} from './models.js';

const tau=2*Math.PI;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>x*x*(3-2*x);

// Open hull underside and a single double-sided patchwork sail. The skull
// replaces sail panels so there are no overlapping decal faces.
function longship(){
  const m=new Model();
  function face(color,...points){
    const start=m.xyz.length;
    m.xyz.push(...points.flat());
    for(let i=start;i<m.xyz.length;i+=3)m.rgb.push(...color);
  }
  const deck=[.24,.095,.047],wood=[.046,.021,.026],gold=[.95,.42,.065];
  const rim=[[.65,.3,0],[.31,.2,.2],[-.39,.2,.18],[-.54,.26,0],[-.39,.2,-.18],[.31,.2,-.2]];
  const lower=([x,,z])=>[x*.75,0,z*.72];
  rim.forEach((a,i)=>{
    const b=rim[(i+1)%rim.length],c=lower(a),d=lower(b);
    face(deck,a,b,[0,.2,0]);
    face(wood,a,c,d,a,d,b);
  });
  m.drum(0x48272b,0,.59,0,.025,.78,.018,5,0,'top');
  face(gold,[0,.98,0],[0,.84,0],[-.31,.94,0]);
  const rows=['.........','..#####..','.#######.','.#..#..#.','.#######.','...#.#...','.........'];
  const point=(i,j)=>[(i-4.5)*.092,.84-j*.084,.03+.08*Math.sin(Math.PI*j/7)];
  rows.forEach((row,j)=>{
    for(let i=0,end;i<9;i=end){
      end=i+1;
      while(end<8&&i>0&&row[end]===row[i])end++;
      const color=row[i]==='#'?[1,.9,.67]:i===0||i===8?[.72,.023,.036]:[.065,.009,.024];
      const a=point(i,j),b=point(end,j),c=point(end,j+1),d=point(i,j+1);
      face(color,a,b,c,a,c,d);
    }
  });
  return m.mesh();
}

export function raiders(root,{cx,rx,rz}){
  const model=longship(),ships=[];
  let round,count=0,start=0,attack=null,phase=0,last;
  function resize(n){
    while(ships.length>n){
      const {mesh}=ships.pop();
      root.remove(mesh);
      mesh.material.dispose();
    }
    while(ships.length<n){
      const mesh=model.clone();
      mesh.material=model.material.clone();
      mesh.material.transparent=true;
      mesh.material.forceSinglePass=true;
      root.add(mesh);
      ships.push({mesh,angle:null});
    }
  }
  function sync(ck,now,instant,reduced){
    // The engine increments raids and resets ship in the same snapshot.
    const raid=!instant&&round!=null&&ck.raids===round+1&&ck.ship===0;
    if(!instant&&round===ck.raids&&count===ck.ship)return;
    round=ck.raids;
    count=ck.ship;
    attack=raid?now:null;
    start=instant?now-2000:now;
    if(instant||(!raid&&ships.length>count))resize(0);
    resize(raid?7:count);
    ships.forEach((ship,i)=>{
      ship.target=tau*i/ships.length;
      ship.from=ship.angle??ship.target;
      ship.enter=ship.angle==null&&!instant;
    });
    tick(now,reduced);
  }
  function tick(now,reduced){
    if(!reduced&&last!=null)phase+=Math.min(100,now-last)*.000088;
    last=now;
    const f=smooth(clamp((now-start)/(reduced?250:1700)));
    const exit=attack==null?0:clamp((now-attack-(reduced?350:2200))/(reduced?250:2900));
    if(exit===1){resize(0);attack=null}
    for(const ship of ships){
      const {mesh,from,target,enter}=ship;
      ship.angle=from+(target-from)*(reduced?1:f);
      const a=phase+ship.angle,x=rx*Math.cos(a),z=rz*Math.sin(a);
      const approach=enter?1-f:0;
      const radius=reduced?1:1+1.6*(approach+exit*exit);
      mesh.position.set(cx+x*radius,-.064,z*radius);
      const turn=reduced?0:smooth(clamp(exit*3))-smooth(clamp(approach*2));
      mesh.rotation.y=Math.atan2(-rz*Math.cos(a),-rx*Math.sin(a))+turn*Math.PI/2;
      mesh.material.opacity=(enter?f:1)*(1-(reduced?exit:exit*exit));
    }
    return attack!=null||f<1;
  }
  return {sync,tick,get active(){return ships.length>0},dispose(){resize(0);model.geometry.dispose()}};
}
