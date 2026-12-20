// Pure camera-space selection. No Web Audio objects are needed to rank tiles.
export function ambience({camera,view,zoom},sea){
  const {hexes,vertices,edges,ports}=view.board;
  const depth=.18+.82*Math.min(1,Math.max(0,(zoom-1)/2))**1.6;
  // Fade the wider board mix away as the listener approaches a tile.
  const wide=Math.min(1,Math.max(0,2-zoom));
  const places=[];
  function add(p,name,call){
    const q=camera.position.clone().set(p.x,.2,p.y).project(camera);
    if(!(Math.abs(q.x)<=1&&Math.abs(q.y)<=1&&Math.abs(q.z)<=1))return;
    const d=camera.isOrthographicCamera?Math.hypot(q.x,q.y):camera.position.distanceTo({x:p.x,y:0,z:p.y})/3;
    places.push({name,call,pan:q.x,gain:depth/(1+3*d*d)});
  }
  for(const h of hexes){
    switch(h.res){
      case 'wood':add(h,'leaves',h.verts.some(i=>view.buildings[i])?'chop':'bird');break;
      case 'ore':case 'gold':add(h,'mine','strike');break;
      case 'sheep':add(h,null,'sheep');break;
      case 'brick':add(h,'kiln');break;
      case 'sea':if(sea)add(h,'surf');break;
    }
  }
  if(sea){
    for(const p of ports)add(p,'surf');
    // Beyond the mapped hexes the ocean has no tile centres. Intersect
    // screen rays with the water plane, then rank them like normal tiles.
    for(const x of [0,-.5,.5,-.9,.9])for(const y of [0,-.5,.5]){
      const near=camera.position.clone().set(x,y,-1).unproject(camera);
      const ray=camera.position.clone().set(x,y,1).unproject(camera).sub(near);
      if(ray.y>=0)continue;
      const point=near.addScaledVector(ray,-near.y/ray.y);
      if(hexes.every(h=>(point.x-h.x)**2+(point.z-h.y)**2>1))
        add({x:point.x,y:point.z},'surf');
    }
  }
  for(const id of Object.keys(view.buildings))add(vertices[id],'crowd');
  for(const [id,u] of Object.entries(view.ck?.units||{}))if(u.active)add(vertices[id],'fire');
  for(const [id,ship] of Object.entries(view.sea?.ships||{}))if(ship!=null){
    const [a,b]=edges[id].v.map(i=>vertices[i]);
    add({x:(a.x+b.x)/2,y:(a.y+b.y)/2},'sails');
  }
  // Keep the nearest visible instance of each recording.
  places.sort((a,b)=>b.gain-a.gain);
  const wanted=new Map();
  for(const {name,pan,gain} of places){
    if(!name||wanted.has(name))continue;
    wanted.set(name,{pan,gain:wanted.size<3?gain:gain*wide});
    if(!wide&&wanted.size===3)break;
  }
  const calls=(wide?places:places.slice(0,4)).filter(p=>p.call);
  return {wanted,calls};
}

export const sheepClips=['sheep0','sheep1','sheep2','sheep3','sheep4','sheep5'];
export function pickSheep(last=-1,count=sheepClips.length,rng=Math.random){
  if(count<=1)return 0;
  const pick=Math.floor(rng()*(last>=0&&last<count?count-1:count));
  return last>=0&&last<count&&pick>=last?pick+1:pick;
}

export function chopGroup(rng=Math.random){
  const count=3+Math.floor(rng()*2);
  const chops=[];
  let offset=0;
  for(let i=0;i<count;i++){
    if(i>0)offset+=.5+rng()*.3;
    chops.push({offset,rate:.8*(.94+rng()*.12)});
  }
  const gap=16+rng()*14;
  return {chops,nextDelay:offset+gap};
}
