const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const engine=require('../shared/engine.js');

// Match the server's module path in a temporary ES module package, including on Node 18.
async function loadScene(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hexlands-3d-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.cpSync(path.join(__dirname,'../public/board3d'),dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
  fs.copyFileSync(path.join(path.dirname(require.resolve('three')),'three.module.min.js'),path.join(dir,'three.js'));
  const {terrain}=await import(pathToFileURL(path.join(dir,'terrain.js')));
  const {landing}=await import(pathToFileURL(path.join(dir,'dice.js')));
  const {plots}=await import(pathToFileURL(path.join(dir,'plots.js')));
  const {cascade,precipitation}=await import(pathToFileURL(path.join(dir,'weather.js')));
  const {air}=await import(pathToFileURL(path.join(dir,'air.js')));
  const {metropolisShot}=await import(pathToFileURL(path.join(dir,'metropolis.js')));
  return {air,metropolisShot,...await import(pathToFileURL(path.join(dir,'raiders.js'))),terrain,landing,plots,cascade,precipitation,...await import(pathToFileURL(path.join(dir,'settlement.js'))),...await import(pathToFileURL(path.join(dir,'activity.js'))),...await import(pathToFileURL(path.join(dir,'districts.js'))),...await import(pathToFileURL(path.join(dir,'village.js'))),...await import(pathToFileURL(path.join(dir,'cinema.js'))),...await import(pathToFileURL(path.join(dir,'models.js'))),...await import(pathToFileURL(path.join(dir,'landscape.js'))),...await import(pathToFileURL(path.join(dir,'islands.js'))),...await import(pathToFileURL(path.join(dir,'three.js'))),...await import(pathToFileURL(path.join(dir,'water.js'))),...await import(pathToFileURL(path.join(dir,'scene.js')))};
}

test('the metropolis including its pennant fits below the announcement at full zoom',async t=>{
  const {metropolisShot,Scene,OrthographicCamera,building,Vector3}=await loadScene(t);
  const city=building(0xaa4433,{type:'city',metro:'Politics',wall:true});
  const points=city.geometry.attributes.position;
  city.position.set(3,.018,-2);
  for(const [w,h,banner] of [[1280,800,96],[375,812,82],[844,390,80],[1920,1080,110]]){
    const camera=new OrthographicCamera(-w,w,h,-h,1,100);
    camera.position.set(0,18,24);
    camera.lookAt(0,0,0);
    const shot=metropolisShot(new Scene(),camera,()=>city,{id:0},false,()=>banner/h);
    const lens=shot.update(performance.now()+1800);
    lens.updateMatrixWorld();
    const p=new Vector3();
    for(let i=0;i<points.count;i++){
      p.fromBufferAttribute(points,i).add(city.position).project(lens);
      assert.ok(Math.abs(p.x)<1 && p.y>-1 && p.y<1-2*banner/h);
    }
    shot.stop();
  }
});

test('minimap rotation follows camera yaw independently of tilt',async t=>{
  const {mapHeading,OrthographicCamera}=await loadScene(t);
  const eye=new OrthographicCamera();
  for(const yaw of [-2.7,-.16,0,1.17,2.9]){
    for(const tilt of [0,.4,.94]){
      const u=Math.cos(yaw),v=Math.sin(yaw),s=Math.sin(tilt),c=Math.cos(tilt);
      eye.position.set(v*s,c,u*s);
      eye.up.set(-v*c,s,-u*c);
      eye.lookAt(0,0,0);
      eye.updateMatrixWorld();
      assert.ok(Math.abs(mapHeading(eye)-yaw)<1e-8);
    }
  }
});

test('3D pan follows both drag axes while normal and Shift orbit invert yaw and tilt',async t=>{
  const {cameraDrag}=await loadScene(t);
  for(const sign of [-1,1]){
    const x=20*sign,y=-10*sign;
    const orbit=cameraDrag(x,y,1,false);
    assert.equal(orbit.tilt,.06*sign);
    assert.equal(orbit.yaw,-.14*sign);
    assert.deepEqual(cameraDrag(x,y,2,false),{dx:x,dy:y,yaw:0,tilt:0});
    assert.deepEqual(cameraDrag(x,y,2,true),orbit);
  }
});

test('3D miniatures use finite geometry and never write to game state',async t=>{
  const {terrain,pieces}=await loadScene(t);
  function validate(mesh){
    const {position,color,normal}=mesh.geometry.attributes;
    assert.ok(position.count>3);
    assert.equal(position.count,color.count);
    assert.equal(position.count,normal.count);
    for(const a of [position,color,normal])assert.ok(a.array.every(Number.isFinite));
    assert.ok(mesh.position.toArray().every(Number.isFinite));
    mesh.geometry.dispose();
  }
  for(const mode of ['classic','cities',...Object.keys(engine.maps)]){
    const sea=!!engine.maps[mode];
    const s=engine.createGame(['A','B','C','D'],sea?{mode:'sea',map:mode}:{mode});
    s.buildings[0]={owner:0,type:'settlement'};
    s.buildings[3]={owner:1,type:'city'};
    s.roads[1]=0;
    if(s.ck){
      s.buildings[5]={owner:2,type:'city',metro:'Science',wall:true};
      s.ck.units[7]={rank:3,active:true,owner:3};
      s.ck.merchant={p:2,h:3};
    }
    if(s.sea){
      s.sea.ships[2]=0;
      s.roads[2]=3;
      if(mode==='chase')s.players[2].landings.push(1);
    }
    const before=JSON.stringify(s);
    validate(terrain(s.board));
    validate(terrain(s.board,3));
    validate(terrain(s.board,3,true));
    const all=pieces(s);
    assert.ok(all.has('road1'));
    if(s.sea)assert.ok(all.has('ship3-2')&&all.has('pirate'));
    if(s.ck)assert.ok(all.has('merchant'));
    if(mode==='chase')assert.ok(all.has('claim1-2'));
    all.forEach(validate);
    pieces(s,"classic",3).forEach(validate);
    assert.equal(JSON.stringify(s),before);
  }
});

test('3D labels stay anchored, round and upright through orbit, tilt and zoom',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../public/board3d/labels.js'),'utf8');
  const {labelMatrix}=await import('data:text/javascript,'+encodeURIComponent(source));
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
  function size(yaw,tilt,x,y,fit,zoom=1){
    const u=Math.cos(yaw),v=Math.sin(yaw),t=Math.cos(tilt),s=Math.sin(tilt);
    const scale=fit*zoom/t;
    const [a,b,c,d,e,f]=labelMatrix(x,y,u,v,t,s,scale,fit*zoom);
    close(a*x+c*y+e,x);
    close(b*x+d*y+f,y);
    close(u*c-v*d,0);
    close(t*(v*a+u*b),0);
    close(u*a-v*b,t*(v*c+u*d));
    return scale*(u*a-v*b);
  }
  for(const fit of [19,40,80]){
    for(const yaw of [-3,-.7,0,1.5,4]){
      const top=size(yaw,0,2,3,fit),mid=size(yaw,Math.PI/4,2,3,fit),side=size(yaw,.94,2,3,fit);
      assert.ok(top>mid&&mid>side&&side*.72>=13);
      assert.ok(size(yaw,.94,2,3,fit,2)>side);
    }
    assert.ok(size(0,.94,0,5,fit)>size(0,.94,0,-5,fit));
  }
});

test('shore distances follow all six sides and ignore sea tiles',async t=>{
  const {coastDistance,shoreMask}=await loadScene(t);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    for(const offset of [-.52,0,.52]){
      const r=1.15*Math.sqrt(3)/2+.12;
      const d=coastDistance(r*Math.cos(a)-offset*Math.sin(a),r*Math.sin(a)+offset*Math.cos(a));
      assert.ok(Math.abs(d-.12)<1e-8);
    }
    assert.ok(Math.abs(coastDistance(1.35*Math.sin(a),1.35*Math.cos(a))-.2)<1e-8);
  }
  const {data,span}=shoreMask([{x:-2,y:1,res:'wood'},{x:2,y:1,res:'sea'}]);
  const sample=(x,y)=>data[Math.floor(512*(.5+y/span))*512+Math.floor(512*(.5+x/span))];
  assert.equal(sample(-2,1),0);
  assert.equal(sample(2,1),255);
  assert.equal(sample(-2,-1),255);
  assert.ok(Math.abs(sample(-2,2.4)-128)<5);
});

test('a harvest or raid animates once per event and leaves the original game untouched',async t=>{
  const {life,Scene}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'cities'});
  const scene=new Scene();
  const world=life(scene,v.board,2);
  const count=()=>scene.children[0].children.length;
  const initial=count();
  world.sync(v,0);
  v.turnNo=1;
  v.ck.raids++;
  v.harvest={turn:1,sources:[{p:0,h:0},{p:1,h:0}]};
  const before=JSON.stringify(v);
  world.sync(v,100);
  assert.equal(count(),initial+1);
  assert.equal(world.tick(400),true);
  world.sync(v,3400);
  world.tick(3800);
  assert.equal(count(),initial);
  assert.equal(world.tick(5000),false);
  world.sync(v,5500);
  assert.equal(count(),initial);
  assert.equal(JSON.stringify(v),before);
  world.dispose();
  assert.equal(scene.children.length,0);
});

test('occupied spaces clear relief locally and restore the exact terrain when vacated',async t=>{
  const {terrain,clearings}=await loadScene(t);
  const s=engine.createGame(['A','B'],{mode:'cities'});
  const model=terrain(s.board,2);
  const pos=model.geometry.attributes.position;
  clearings(model,s);
  const before=pos.array.slice();
  const tile=s.board.hexes.find(h=>h.res==='ore');
  for(const v of tile.verts)s.buildings[v]={owner:1,type:'city'};
  clearings(model,s);
  assert.ok(pos.array.some((v,i)=>i%3===1&&before[i]-v>.05));
  assert.ok(pos.array.every(Number.isFinite));
  s.buildings={};
  clearings(model,s);
  assert.deepEqual(pos.array,before);
  model.geometry.dispose();
});

test('Ultra wakes follow moving ships and disappear when traffic falls',async t=>{
  const {Scene,life}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase',rng:()=>.314});
  const scene=new Scene();
  const world=life(scene,v.board,3);
  function active(now){
    world.sync(v,now);
    world.tick(now);
    return world.convoy.filter(w=>w.z||w.w).length;
  }
  assert.equal(active(5000),1);
  const start=world.convoy[0].x;
  for(let i=0;i<5;i++)v.buildings[i]={owner:i%2,type:'settlement'};
  assert.equal(active(7000),2);
  assert.notEqual(world.convoy[0].x,start);
  delete v.buildings[4];
  assert.equal(active(8000),1);
  world.dispose();
  assert.equal(scene.children.length,0);
});

test('Ultra+ traces connected award paths with the same breaks as the game',async t=>{
  const {route}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  const ring=v.board.hexes.find(h=>h.res!=='sea').verts;
  const edges=ring.map((i,j)=>v.board.vertices[i].edges.find(e=>v.board.edges[e].v.includes(ring[(j+1)%6])));
  for(const e of edges)v.roads[e]=0;
  function verify(){
    const path=route(v,0);
    assert.equal(path.length,engine.roadLength(v,0));
    assert.equal(new Set(path.map(s=>s[2])).size,path.length);
    path.slice(1).forEach(([a],j)=>assert.equal(path[j][1],a));
  }
  verify();
  v.sea.ships[edges[1]]=0;verify();
  v.buildings[ring[1]]={owner:0,type:'settlement'};verify();
  v.buildings[ring[4]]={owner:1,type:'city'};verify();
});

test('Ultra+ events expire, release their scene and never mutate a match',async t=>{
  const {Scene,village,vessel,billow}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  const scene=new Scene(),town=village(scene,v.board);
  town.sync(v,0,false);
  const ring=v.board.hexes.find(h=>h.res!=='sea').verts;
  for(const k of ring)for(const e of v.board.vertices[k].edges)v.roads[e]=0;
  v.buildings[ring[2]]={owner:0,type:'city'};
  v.longestRoad=v.largestArmy=v.winner=0;v.robber=(v.robber+1)%v.board.hexes.length;
  v.harvest={turn:v.turnNo,sources:[{h:0}]};
  const before=JSON.stringify(v);
  town.sync(v,100,true);town.tick(500);
  const effects=town.root.children[1];
  const count=effects.children.length;
  assert.ok(count>20);
  town.sync(v,600,true);assert.equal(effects.children.length,count);
  town.root.traverse(o=>assert.ok(o.position.toArray().every(Number.isFinite)));
  town.tick(13000);assert.equal(effects.children.length,0);
  town.dispose();assert.equal(scene.children.length,0);
  assert.equal(JSON.stringify(v),before);
  const ship=vessel(0x003344),pos=ship.geometry.attributes.position;
  const hull=pos.getX(0),sail=ship.userData.cloth[0][0],x=pos.getX(sail);
  billow(ship,1);
  assert.equal(pos.getX(0),hull);assert.notEqual(pos.getX(sail),x);
  ship.geometry.dispose();
});

test('3D time-lapse builds only from recorded public pieces',async t=>{
  const {snapshot,pieces}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  const frame={homes:[[0,1,3]],routes:[[1,0,1]],units:[[2,0,2]],robber:1,pirate:2};
  const replay=snapshot(v,frame);
  assert.ok(replay.buildings[0].metro);
  assert.equal(replay.sea.ships[1],0);
  assert.equal(replay.players[0].res,undefined);
  assert.equal(replay.players[1].dev,undefined);
  const models=pieces(replay,'classic',3);
  assert.ok(models.has('ship0-1'));
  models.forEach(o=>o.geometry.dispose());
  assert.deepEqual(v.buildings,{});
});

test('district miniatures show built stages, the next preview and held crowns',async t=>{
  const {district}=await loadScene(t);
  for(const track of ['Science','Trade','Politics'])for(let n=0;n<=5;n++){
    const held=n>=4;
    const model=district(track,n,held);
    const preview=model.children.filter(o=>o.userData.ghost);
    assert.deepEqual(preview.map(o=>o.userData.stage),n<5?[n+1]:[]);
    assert.equal(model.children.length-preview.length,n+1+Number(held));
    for(const o of model.children){
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      o.geometry.dispose();
      if(o.userData.ghost)o.material.dispose();
    }
  }
});

test('garrisons preserve knight identity and distinguish rank and activation',async t=>{
  const {pieces}=await loadScene(t);
  const s=engine.createGame(['A','B'],{mode:'cities'});
  const sizes=new Set();
  for(const rank of [1,2,3])for(const active of [false,true]){
    const u=s.ck.units[0]={owner:0,rank,active};
    const models=pieces(s);
    const fort=models.get('knight0'+JSON.stringify(u));
    assert.equal(fort.position.x,s.board.vertices[0].x);
    assert.equal(fort.position.z,s.board.vertices[0].y);
    assert.equal(!!fort.userData.beacon,active);
    fort.geometry.computeBoundingBox();
    assert.ok(fort.geometry.boundingBox.max.y>.3+rank*.1);
    sizes.add(fort.geometry.attributes.position.count);
    models.forEach(m=>m.geometry.dispose());
  }
  assert.equal(sizes.size,6);
});

test('focusing and replacing knight previews leaves the shared beacon intact',async t=>{
  const {pieces,previewOutline}=await loadScene(t);
  const s=engine.createGame(['A','B'],{mode:'cities'});
  // Activate precedes Promote at a shared build spot, even after an idle promotion.
  for(const rank of [1,2,3]){
    s.ck.units[0]={owner:0,rank,active:true};
    const [tower]=pieces(s,'classic',0,true).values();
    const beacon=tower.userData.beacon;
    let disposed=false;
    const mark=()=>{disposed=true};
    for(const resource of [beacon.geometry,beacon.material])resource.addEventListener('dispose',mark);
    const outline=previewOutline(tower,4);
    const rims=tower.children.filter(child=>child!==beacon);
    assert.equal(rims.length,2);
    outline.focus(true);
    assert.ok(rims[0].scale.x>rims[1].scale.x&&rims[1].scale.x>1);
    assert.equal(beacon.scale.x,1);
    outline.focus(false);
    assert.ok(rims.every(rim=>rim.scale.x===1));
    outline.dispose();
    assert.equal(disposed,false);
    for(const resource of [beacon.geometry,beacon.material])resource.removeEventListener('dispose',mark);
    tower.geometry.dispose();
  }
});

test('pedestrians and horses skirt garrisons at bends and road ends',async t=>{
  const {streetPoint}=await loadScene(t);
  for(const sign of [-1,1])for(const cart of [false,true]){
    const pts=[{x:-1,y:0},{x:0,y:0},{x:.5,y:sign*Math.sqrt(.75)}];
    let previous;
    for(let i=0;i<=400;i++){
      const p=streetPoint(pts,[true,true,true],i/200,cart);
      assert.ok(Number.isFinite(p.heading));
      for(const v of pts)assert.ok(Math.hypot(p.x-v.x,p.y-v.y)>=(cart? .497:.349));
      if(previous)assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y)<.01);
      previous=p;
    }
  }
});

test('each production and event result faces the dice camera at rest',async t=>{
  const {landing,Vector3}=await loadScene(t);
  const normals=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(const faces of [[2,5,3,4,1,6],['Politics','Ship','Science','Ship','Trade','Ship']]){
    for(const value of new Set(faces)){
      const axis=new Vector3(...normals[faces.indexOf(value)]);
      assert.ok(axis.applyQuaternion(landing(value)).z>.9999);
    }
  }
});

test('crowded 3D ships keep their own edge and clear the land and occupied end',async t=>{
  const {berth,pieces}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  const {edges,vertices,hexes,ports}=v.board;
  const id=edges.findIndex((e,i)=>e.hexes.some(k=>hexes[k].res==='sea')&&
    e.hexes.some(k=>hexes[k].res!=='sea')&&!ports.some(p=>p.edge===i));
  const edge=edges[id], [a,b]=edge.v.map(k=>vertices[k]);
  const land=hexes[edge.hexes.find(k=>hexes[k].res!=='sea')];
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  v.roads[id]=0;v.sea.ships[id]=0;
  const solo=berth(v,id);
  const other=b.edges.find(k=>k!==id&&edges[k].hexes.some(h=>hexes[h].res==='sea'));
  v.roads[other]=1;v.sea.ships[other]=0;
  const paired=berth(v,id);
  v.buildings[edge.v[0]]={owner:0,type:'city'};
  const before=JSON.stringify(v),dock=berth(v,id);
  assert.ok(solo.scale>paired.scale&&paired.scale>dock.scale);
  assert.ok(Math.hypot(dock.x-land.x,dock.y-land.y)>1.06);
  assert.ok(Math.hypot(dock.x-x,dock.y-y)<.27);
  assert.ok(Math.hypot(dock.x-a.x,dock.y-a.y)>Math.hypot(dock.x-b.x,dock.y-b.y));
  const models=pieces(v);
  assert.equal(models.get('ship0-'+id).scale.x,dock.scale);
  assert.ok(models.has('ship1-'+other));
  models.forEach(o=>o.geometry.dispose());
  assert.equal(JSON.stringify(v),before);
});

test('each hex gets a repeatable scene independent of number token changes',async t=>{
  const {plots,terrain}=await loadScene(t);
  for(const map of Object.keys(engine.maps)){
    const {board}=engine.createGame(['A','B'],{mode:'sea',map});
    const design=plots(board.hexes);
    assert.equal(new Set(design.map(d=>d.seed)).size,design.length);
    assert.deepEqual(design,plots(board.hexes.map(h=>({...h,num:12}))));
    const fields=design.filter((_,i)=>board.hexes[i].res==='wheat');
    if(fields.length>1)assert.ok(fields.some(f=>f.mill)&&fields.some(f=>!f.mill));
  }
  const {board}=engine.createGame(['A','B']);
  const first=terrain(board,1),second=terrain(JSON.parse(JSON.stringify(board)),1);
  for(const key of ['position','color'])assert.ok(first.geometry.attributes[key].array.every(
    (value,i)=>value===second.geometry.attributes[key].array[i]));
  first.geometry.dispose();second.geometry.dispose();
});

test('waterfall banks join a continuous falling surface at each lip',async t=>{
  const {cascade}=await loadScene(t);
  const falls=cascade(-5),{position,stream}=falls.geometry.attributes;
  assert.ok(position.array.every(Number.isFinite));
  for(const tier of [0,1]){
    const heights=[];
    for(let i=0;i<stream.count;i++)
      if(stream.getZ(i)===tier&&stream.getX(i)===.5)heights.push(position.getY(i));
    assert.ok(heights[0]-heights.at(-1)>.6);
    for(let i=1;i<heights.length;i++){
      assert.ok(heights[i]<=heights[i-1]);
      assert.ok(heights[i-1]-heights[i]<.05);
    }
  }
  falls.geometry.dispose();falls.material.dispose();
});

test('weather overlaps on transitions, skips clear skies and preserves the board',async t=>{
  const {precipitation}=await loadScene(t),showers=precipitation(),draws=[];
  const renderer={autoClear:true,getSize:v=>v.set(1920,1080),render(mesh){
    assert.equal(this.autoClear,false);
    assert.ok(mesh.geometry.instanceCount<=mesh.geometry.attributes.seed.count);
    const {winter,clock,density}=mesh.material.uniforms;
    draws.push([winter.value,clock.value,density.value]);
  }};
  showers(renderer,null,0,0,-1);
  showers(renderer,null,24100,.7,.3);
  assert.equal(renderer.autoClear,true);
  assert.deepEqual(draws,[[0,24.1,.7],[1,24.1,.3]]);
});

test('focus keeps junction batches separate and excludes neutral pieces',async t=>{
  const {pieces}=await loadScene(t);
  const s=engine.createGame(['A','B','C'],{mode:'sea',map:'horizon'});
  s.roads={0:0,6:1,88:2};
  s.sea.ships[88]=2;
  s.buildings[15]={owner:1,type:'city'};
  const models=pieces(s);
  assert.equal(models.get('junctions0').userData.owner,0);
  assert.equal(models.get('junctions1').userData.owner,1);
  assert.equal(models.has('junctions2'),false);
  assert.equal(models.get('road0').userData.owner,0);
  assert.equal(models.get('ship2-88').userData.owner,2);
  assert.equal(models.get('bandit').userData.owner,null);
  assert.equal([...models].find(([id])=>id.startsWith('home'))[1].userData.owner,1);
  const ck=engine.createGame(['A','B','C'],{mode:'cities'});
  ck.ck.units[5]={owner:2,rank:1,active:true};
  ck.buildings[10]={owner:0,type:'city',metro:'Science'};
  const owned=[...pieces(ck).values()].map(o=>o.userData.owner).filter(i=>i!=null);
  assert.deepEqual(owned,[0,2]);
});

test('port skiffs turn continuously with the bow along their travel',async t=>{
  const {Scene,village}=await loadScene(t);
  const {board}=engine.createGame(['A','B']);
  const town=village(new Scene(),board);
  const boats=town.root.children.filter(o=>o.userData.cloth);
  assert.ok(boats.length);
  town.tick(0);
  const last=boats.map(o=>o.position.clone());
  for(let step=1;step<=360;step++){
    town.tick(step*1000*Math.PI/180/.23);
    boats.forEach((o,i)=>{
      const dx=o.position.x-last[i].x,dz=o.position.z-last[i].z;
      const forward=dx*Math.cos(o.rotation.y)-dz*Math.sin(o.rotation.y);
      assert.ok(forward>.999*Math.hypot(dx,dz));
      assert.ok(board.ports.every(p=>Math.hypot(o.position.x-p.x,o.position.z-p.y)>.44));
      last[i].copy(o.position);
    });
  }
  town.dispose();
});

test('schooners clear the skerries, ports and playable coast on every map',async t=>{
  const {shippingLane,islands}=await loadScene(t);
  for(const map of ['classic',...Object.keys(engine.maps)]){
    const {board}=engine.createGame(['A','B'],map==='classic'?{}:{mode:'sea',map});
    const coast=islands(board),{left,right}=coast.userData;
    const {cx,rx,rz}=shippingLane(board,left,right);
    const points=[...board.vertices,...board.ports];
    for(let i=0;i<720;i++){
      const a=i*Math.PI/360,x=cx+rx*Math.cos(a),z=rz*Math.sin(a);
      assert.ok(Math.hypot(x-left,z-.25)>=2.39,map);
      assert.ok(Math.hypot(x-right,z+.84)>=2.39,map);
      assert.ok(points.every(p=>Math.hypot(x-p.x,z-p.y)>=1.34),map);
    }
    coast.geometry.dispose();
  }
});

test('tabletop removes ambient traffic while keeping ships and distinct cosmetic trims',async t=>{
  const {Scene,life,pieces}=await loadScene(t);
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase',rng:()=>.314});
  v.sea.ships[2]=0;
  v.roads[2]=0;
  v.buildings[0]={owner:0,type:'settlement'};
  const before=JSON.stringify(v);
  const world=life(new Scene(),v.board,3,true,true);
  world.sync(v,5000);
  world.tick(5000);
  assert.ok(world.convoy.every(w=>!w.z&&!w.w));
  world.dispose();
  const colors=new Set();
  for(const trim of ['classic','royal','jade','amethyst','copper']){
    const models=pieces(v,trim,3);
    assert.ok(models.has('pirate'));
    const ship=models.get('ship0-2');
    colors.add(ship.geometry.attributes.color.array.join(','));
    models.forEach(m=>m.geometry.dispose());
  }
  assert.equal(colors.size,5);
  assert.equal(JSON.stringify(v),before);
});

test('camera survives SVG capture transfer, pinch and cancellation',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../public/board3d/gesture.js'),'utf8');
  const {cameraGesture}=await import('data:text/javascript,'+encodeURIComponent(source));
  const captures=[],moves=[],zoom=[];
  const wrap={setPointerCapture:id=>captures.push(id)};
  const g=cameraGesture(wrap,{drag:x=>moves.push(x),adjust:k=>zoom.push(k)});
  const touch=(clientX,pointerId=1)=>({clientX,clientY:0,pointerId,isPrimary:pointerId===1,pointerType:'touch'});
  g.down(touch(0));
  g.move(touch(4));
  assert.deepEqual(captures,[]);
  g.move(touch(8));
  g.end({type:'lostpointercapture',pointerId:1,target:{}});
  g.move(touch(12));
  g.down(touch(32,2));
  g.move(touch(52,2));
  g.end({type:'pointerup',pointerId:2});
  g.move(touch(15));
  g.end({type:'pointercancel',pointerId:1});
  g.move(touch(20));
  assert.equal(g.active(),false);
  g.down(touch(30));
  g.move(touch(37));
  g.end({type:'lostpointercapture',pointerId:1,target:wrap});
  assert.equal(g.active(),false);
  assert.deepEqual(moves,[8,4,3,7]);
  assert.deepEqual(zoom,[2]);
});

test('civilization sets keep piece identities and support mixed seats and animated sails',async t=>{
  const {pieces,billow}=await loadScene(t);
  const {packs,clean}=require('../public/wardrobe');
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  v.buildings[0]={owner:0,type:'city',metro:'Trade',wall:true};
  v.buildings[1]={owner:1,type:'settlement'};
  v.roads={2:0,3:0};
  v.sea.ships={2:0};
  v.ck.units={4:{owner:0,active:true,rank:3}};
  const before=JSON.stringify(v);
  const original=pieces(v);
  const variants=new Set();
  for(const id of Object.keys(packs)){
    const looks=[clean({buildings:id,roads:id,ships:id}),clean()];
    const models=pieces({...v,looks},'classic',3);
    assert.deepEqual([...models.keys()],[...original.keys()]);
    const ship=models.get('ship0-2');
    billow(ship,1.5);
    variants.add(ship.geometry.attributes.position.array.join(','));
    for(const [key,m] of models){
      assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
      assert.equal(m.userData.owner,original.get(key).userData.owner);
      if(key.startsWith('knight'))assert.ok(m.userData.beacon);
      m.geometry.dispose();
    }
  }
  original.forEach(m=>m.geometry.dispose());
  assert.equal(variants.size,6);
  assert.equal(JSON.stringify(v),before);
});

test('civilization miniatures stay within Classic proportions at all detail levels',async t=>{
  const {pieces,Box3,Vector3}=await loadScene(t);
  const {packs,clean}=require('../public/wardrobe');
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  v.buildings={0:{owner:0,type:'settlement'},1:{owner:0,type:'city'},2:{owner:0,type:'city',metro:'Science',wall:true}};
  v.roads={2:0,3:0};
  v.sea.ships={2:0};
  v.ck.units={4:{owner:0,active:true,rank:2}};
  function measure(models){
    const dims=new Map();
    for(const [key,obj] of models){
      if(/^(home|ship|knight|road)/.test(key)){
        obj.rotation.set(0,0,0);
        dims.set(key,new Box3().setFromObject(obj).getSize(new Vector3()));
      }
      obj.geometry.dispose();
    }
    return dims;
  }
  for(const level of [0,1,2,3]){
    const reference=measure(pieces(v,'classic',level));
    for(const id of Object.keys(packs)){
      const looks=[clean({buildings:id,ships:id,roads:id})];
      for(const [key,size] of measure(pieces({...v,looks},'classic',level))){
        const base=reference.get(key);
        for(const axis of ['x','y','z']){
          const ratio=size[axis]/base[axis];
          assert.ok(ratio>.85&&ratio<1.15,level+' '+id+' '+key+' '+axis+' '+ratio);
        }
      }
    }
  }
});

test('only occupied land corners settle a plot, until the last building leaves',async t=>{
  const {settled}=await loadScene(t);
  const h={res:'wood',verts:[1,4,8,12,13,15]},buildings={0:{owner:1,type:'city'}};
  assert.equal(settled(h,buildings),false);
  buildings[1]={owner:0,type:'settlement'};
  assert.equal(settled(h,buildings),true);
  buildings[8]={owner:1,type:'city',metro:'Science'};
  delete buildings[1];
  assert.equal(settled(h,buildings),true);
  for(const res of ['sea','desert'])assert.equal(settled({...h,res},buildings),false);
  delete buildings[8];
  assert.equal(settled(h,buildings),false);
});

test('scenery waits for construction, survives upgrades and resets on catch-up',async t=>{
  const {terrain,clearings,construction,Group}=await loadScene(t);
  const v=engine.createGame(['A','B'],{rng:()=>.314});
  const pasture=v.board.hexes.find(h=>h.res==='sheep');
  const corner=pasture.verts.find(k=>v.board.hexes.filter(h=>h.verts.includes(k)&&h.res!=='desert').length===3);
  assert.notEqual(corner,undefined);
  const island=terrain(v.board,3),works=construction(island,{root:new Group()},null,3);
  const props=island.children.find(o=>o.userData.works);
  const dog=island.children.find(o=>o.userData.tile===v.board.hexes.indexOf(pasture));
  const sync=(time,instant=false,reduced=false)=>{
    clearings(island,v);
    return works.sync(v,time,instant,reduced);
  };
  sync(0,true);
  assert.equal(props.geometry.drawRange.count,0);
  assert.equal(dog.visible,false);
  v.buildings[corner]={owner:0,type:'settlement'};
  sync(100);
  works.tick(1339);
  assert.equal(props.visible,false);
  works.tick(1600);
  assert.ok(props.geometry.drawRange.count>0);
  works.tick(2020);
  assert.equal(works.ready.size,3);
  assert.ok(dog.visible);
  v.buildings[corner].type='city';
  assert.equal(sync(2500).running,false);
  delete v.buildings[corner];
  sync(3000);
  works.tick(3300);
  assert.equal(props.visible,false);
  assert.equal(dog.visible,false);
  v.buildings[corner]={owner:1,type:'city'};
  assert.equal(sync(3500,true).running,false);
  assert.equal(works.ready.size,3);
  delete v.buildings[corner];
  sync(4000,false,true);
  works.tick(4110);
  assert.ok(props.material.transparent);
  works.tick(4220);
  assert.equal(props.geometry.drawRange.count,0);
});

test('right mouse and touch orbit at any zoom and two fingers translate the pinch center',async()=>{
  const source=fs.readFileSync(path.join(__dirname,'../public/board3d/gesture.js'),'utf8');
  const {cameraGesture}=await import('data:text/javascript,'+encodeURIComponent(source));
  const moves=[],pinches=[];
  const g=cameraGesture({setPointerCapture(){}},{
    drag:(...args)=>moves.push(args),pinch:(...args)=>pinches.push(args)
  });
  const point=(clientX,pointerId=1,pointerType='touch')=>({
    clientX,clientY:80,pointerId,pointerType,isPrimary:pointerId===1,buttons:1,shiftKey:false
  });
  g.down(point(10));
  g.move(point(20));
  g.down(point(100,2));
  g.move(point(140,2));
  g.end(point(140,2));
  g.end(point(20));
  g.down(point(0,1,'mouse'));
  g.move(point(12,1,'mouse'));
  g.end(point(12,1,'mouse'));
  const right=clientX=>({...point(clientX,1,'mouse'),button:-1,buttons:2});
  g.down({...right(0),button:2});
  g.move(right(3));
  g.end(right(3));
  g.down({...right(0),button:2});
  g.move(right(12));
  g.move({...right(24),buttons:1});
  assert.deepEqual(moves,[[10,0,true],[12,0,false],[12,0,true]]);
  assert.deepEqual(pinches,[[1.5,60,80,20,0]]);
});

test('touch selects nearby legal corners and road interiors on a rotated board',()=>{
  const {touchSpot}=require('../public/route');
  const board={vertices:[{x:0,y:0},{x:1,y:0}],edges:[{v:[0,1]}]};
  const spots=[{id:'e0',i:0,key:'road'},{id:'v0',i:0,key:'settlement'}];
  const matrix={a:0,b:50,c:-50,d:0,e:100,f:80};
  const tap=(x,y)=>touchSpot(board,spots,matrix,x,y);
  assert.equal(tap(111,81).id,'v0');
  assert.deepEqual(tap(120,115),{id:'e0',x:100,y:105});
  assert.equal(tap(125,105),undefined);
  assert.equal(touchSpot(board,[],matrix,100,80),undefined);
  matrix.b=30;
  assert.equal(tap(100,71.6).id,'v0');
});

test('classic city upgrade previews use the live roads and leave the settlement intact',async t=>{
  const {pieces,placementPreview}=await loadScene(t);
  const {buildSpots,pickSpots}=require('../public/route');
  for(const level of [0,3]){
    const v=engine.createGame(['A','B'],{first:0});
    Object.assign(v,{phase:'main',rolled:true,current:0});
    v.roads[0]=0;
    for(const k of engine.RES)v.players[0].res[k]=6;
    assert.ok(engine.act(v,0,{type:'buildSettlement',v:0}).ok);
    const [home]=pieces(v,'classic',level).values();
    const before=JSON.stringify(v);
    const menu=buildSpots(v,0,engine,[{key:'city',ready:true}]);
    const direct=pickSpots(v,{kind:'buildCity',v:[0],e:[]});
    for(const options of [menu,direct]){
      const [option]=options.get('v0');
      const m=placementPreview(v,{...option,id:'v0',i:0,owner:0,color:v.players[0].color},'classic',level);
      assert.notEqual(m.material,home.material);
      m.userData.outline.focus(true);
      m.userData.outline.focus(false);
      m.userData.outline.dispose();
      assert.equal(JSON.stringify(v),before);
      assert.equal(home.material.transparent,false);
      if(options===direct){
        assert.ok(engine.act(v,0,menu.get('v0')[0].action).ok);
        const [city]=pieces(v,'classic',level).values();
        assert.deepEqual(m.geometry.attributes.position.array,city.geometry.attributes.position.array);
      }
      m.material.dispose();m.geometry.dispose();
    }
  }
});

test('setup, free routes, moving ships, knight orders and city walls own their preview resources',async t=>{
  const {placementPreview,berth}=await loadScene(t);
  const {pickSpots}=require('../public/route');
  const v=engine.createGame(['A','B'],{mode:'sea',map:'chase'});
  const e=v.board.edges.findIndex(e=>e.hexes.some(i=>v.board.hexes[i].res==='sea'));
  const i=v.board.edges[e].v[0];
  v.buildings[i]={owner:0,type:'city',metro:'Science'};
  v.ck.units[3]={owner:0,rank:1,active:true};
  const cases=[];
  for(const kind of ['setupRoad','buildRoad','moveShip']){
    for(const ships of [[],[e]])cases.push(...pickSpots(v,{kind,v:[],e:[e]},ships));
  }
  for(const step of [0,2]){
    v.setup.step=step;
    cases.push(...pickSpots(v,{kind:'setupSettlement',v:[2],e:[]}));
  }
  for(const order of ['Recruit','Activate','Promote','Build wall']){
    cases.push(['v'+(order==='Recruit'?2:order==='Build wall'?i:3),[{order}]]);
  }
  const before=JSON.stringify(v);
  for(const [id,[option]] of cases){
    const m=placementPreview(v,{...option,id,i:+id.slice(1),owner:0,color:v.players[0].color},'classic',3);
    assert.equal(m.userData.spot,id);
    if(option.key==='ship')assert.equal(m.scale.x,berth(v,e).scale);
    m.userData.outline.focus(true);
    m.userData.outline.focus(false);
    m.userData.outline.dispose();m.material.dispose();m.geometry.dispose();
  }
  assert.equal(JSON.stringify(v),before);
  // Displace, move and metropolis choices are SVG targets, never model previews.
  assert.equal(pickSpots(v,{kind:'cities',v:[3],e:[]}).get('v3')[0].key,'target');
});

test('one failed city model leaves the other previews, roads and bandit available',async t=>{
  const {placementPreview,pieces}=await loadScene(t);
  const v=engine.createGame(['A','B']);
  const errors=t.mock.method(console,'error',()=>{});
  const spot={id:'v0',i:0,key:'city',owner:0,color:v.players[0].color};
  v.looks=[{get buildings(){throw Error('broken city skin')}}];
  assert.equal(placementPreview(v,spot),undefined);
  assert.ok(placementPreview(v,{...spot,id:'e0',key:'road'}));
  v.buildings[0]={owner:0,type:'city'};
  v.buildings[3]={owner:1,type:'settlement'};
  v.roads[0]=0;
  const models=pieces(v);
  assert.ok(models.has('road0')&&models.has('bandit'));
  assert.ok([...models.keys()].some(k=>k.startsWith('home3')));
  assert.equal(errors.mock.calls.length,2);
  for(const {arguments:[message,error]} of errors.mock.calls){
    assert.match(message,/city.*v0/);
    assert.match(error.message,/broken city skin/);
  }
});

test('one wheat and one ore offer a low settlement silhouette, never a city or wall',async t=>{
  const {placementPreview,building}=await loadScene(t);
  const {buildSpots}=require('../public/route');
  const s=engine.createGame(['A','B'],{mode:'sea',map:'chase',first:0});
  Object.assign(s,{phase:'main',rolled:true,current:0});
  Object.assign(s.players[0].res,{wood:3,brick:1,sheep:1,wheat:1,ore:1});
  s.buildings[0]={type:'settlement',owner:0};
  s.buildings[15]={type:'city',owner:0};
  s.roads={0:0,1:0,2:0};
  const v=engine.view(s,0),{color,res}=v.players[0];
  const rows=['road','settlement','city'].map(key=>({key,ready:engine.hasRes(res,engine.COST[key])}));
  for(const order of ['Recruit','Build wall']){
    rows.push({order,ready:v.ck.choices.some(c=>!c.card&&c.label===order)});
  }
  const spots=buildSpots(v,0,engine,rows);
  assert.ok(!spots.has('v0')&&!spots.has('v15'));
  assert.ok([...spots.values()].some(([r])=>r.key==='road'));
  assert.ok([...spots.values()].some(([r])=>r.order==='Recruit'));
  const [id,options]=[...spots].find(([,options])=>options.length>1);
  assert.deepEqual(options.map(o=>o.key||o.order),['settlement','Recruit']);
  const m=placementPreview(v,{...options[0],id,i:+id.slice(1),owner:0,color},'royal',3);
  const plain=building(color,{type:'settlement'});
  plain.geometry.scale(1.23,1.24,1.23);
  assert.deepEqual(m.geometry.attributes.position.array,plain.geometry.attributes.position.array);
  const wall=placementPreview(v,{id:'v15',i:15,order:'Build wall',owner:0,color},'classic',3);
  wall.geometry.computeBoundingBox();
  assert.ok(wall.geometry.boundingBox.max.y<.35,'wall excludes the city towers');
});

test('merchant clears settled scenery and moving animals beside the bandit',async t=>{
  const {terrain,clearings,construction,Group,Object3D,Matrix4,pieces}=await loadScene(t);
  const s=engine.createGame(['A','B'],{mode:'cities'});
  s.board.ports=[];
  s.robber=0;
  s.buildings[0]={owner:0,type:'city'};
  for(const level of [0,3])for(const res of ['wood','brick','sheep','wheat','ore','desert','gold']){
    // Five consecutive plots exercise every seeded style, including both mill sides.
    s.board.hexes=Array.from({length:5},(_,i)=>({res,x:2*i,y:0,verts:[0]}));
    const island=terrain(s.board,level,true),root=new Group(),cart=new Object3D();
    if(res==='ore'){
      Object.assign(cart.userData,{tile:0,mineCart:true});
      root.add(cart);
    }
    const works=construction(island,{root},null,level);
    const sync=(instant=false)=>{clearings(island,s);works.sync(s,0,instant,false)};
    s.ck.merchant=null;
    sync(true);
    const original=island.geometry.index.array.slice(0,island.geometry.drawRange.count);
    for(let h=0;h<5;h++){
      s.robber=h;
      s.ck.merchant={p:0,h};
      sync();
      const all=pieces(s,'classic',level),spot=all.get('merchant').position;
      assert.ok(spot.distanceTo(all.get('bandit').position)>.8);
      assert.ok(Math.hypot(spot.x-2*h,spot.z)>.49);
      if(res==='ore')assert.equal(cart.visible,h!==0);
      for(const mesh of [island,...island.children]){
        if(!mesh.userData.props)continue;
        const {index,drawRange,attributes:{position}}=mesh.geometry;
        for(let k=0;k<drawRange.count;k++){
          const i=index.array[k];
          if(position.getY(i)>spot.y+.012&&Math.hypot(position.getX(i)-spot.x,position.getZ(i)-spot.z)<.18)
            assert.fail(`${res} style ${h} level ${level} intrudes on merchant`);
        }
      }
      if(res==='sheep'){
        const flock=island.children.find(o=>o.isInstancedMesh),pose=new Matrix4();
        for(let time=0;time<30;time+=.5){
          island.userData.graze(time);
          for(let j=0;j<flock.count;j++){
            flock.getMatrixAt(j,pose);
            assert.ok(Math.hypot(pose.elements[12]-spot.x,pose.elements[14]-spot.z)>.31);
          }
          const dog=island.children.find(o=>o.userData.tile===h);
          if(dog)assert.ok(dog.position.distanceTo(spot)>.35);
        }
      }
    }
    s.ck.merchant=null;
    s.robber=0;
    sync();
    assert.deepEqual(island.geometry.index.array.slice(0,island.geometry.drawRange.count),original);
    if(res==='ore')assert.equal(cart.visible,true);
    works.dispose();
  }
});

test('chimneys share a normal-alpha draw and omit smoke under reduced motion',async t=>{
  const {Scene,air,NormalBlending}=await loadScene(t);
  const motion={matches:false},trails=air(new Scene(),true,true,motion);
  const view={board:{hexes:[],vertices:[{x:1,y:2},{x:2,y:1}]},
    buildings:{0:{type:'city'},1:{type:'settlement'}}};
  trails.sync(view,0,0,new Set());
  assert.equal(trails.mesh.material.blending,NormalBlending);
  assert.equal(trails.mesh.geometry.attributes.position.count,10);
  motion.matches=true;
  trails.sync(view,0,0,new Set());
  assert.equal(trails.mesh.geometry.attributes.position.count,0);
  trails.dispose();
});

test('lantern halos respect board depth without writing to it',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../public/board3d/scene.js'),'utf8');
  const settings=source.slice(source.indexOf('const lanterns='),source.indexOf('lanterns.frustumCulled'));
  assert.match(settings,/depthTest:\s*true/);
  assert.match(settings,/depthWrite:\s*false/);
});

test('active watchtowers share a fixed nearest-light pool and settle under reduced motion',async t=>{
  const {Scene,OrthographicCamera,outpost,beaconLighting}=await loadScene(t);
  const scene=new Scene(),eye=new OrthographicCamera(),rig=beaconLighting(scene);
  const towers=Array.from({length:5},(_,x)=>{
    const tower=outpost(0xff0000,{rank:1,active:x!==0});
    tower.position.x=x;
    return tower;
  });
  const lamps=()=>scene.children.filter(o=>o.isPointLight);
  rig.quality(0);
  rig.sync(towers);
  rig.update(eye,100,true);
  assert.equal(lamps().length,0);
  assert.equal(scene.children.find(o=>o.visible).geometry.instanceCount,4);
  const tint=scene.children.find(o=>o.visible);
  assert.equal(tint.geometry.index.count,6);
  assert.equal(tint.material.depthTest,true);
  assert.equal(tint.material.depthWrite,false);
  rig.quality(1);
  assert.equal(lamps().length,0);
  assert.ok(tint.visible);
  rig.quality(2);
  assert.ok(!tint.visible);
  const pool=lamps();
  rig.update(eye,200,true);
  assert.deepEqual(pool.map(o=>Math.round(o.position.x)),[1,2,3]);
  eye.position.x=6;
  rig.update(eye,300,false);
  assert.deepEqual(pool.map(o=>Math.round(o.position.x)),[4,3,2]);
  assert.ok(pool.every(o=>o.intensity>0&&!o.castShadow));
  assert.equal(towers[1].userData.beacon.scale.y,1);
  const power=pool[0].intensity;
  rig.update(eye,800,false);
  assert.equal(pool[0].intensity,power);
  const reach=pool[0].distance,flame=towers[1].userData.beacon.material.color;
  const day=flame.g;
  rig.update(eye,800,false,1);
  assert.ok(pool[0].intensity>5*power);
  assert.ok(pool[0].distance>reach);
  assert.ok(flame.g>day);
  rig.sync([towers[0]]);
  rig.update(eye,900,true);
  assert.deepEqual(lamps(),pool);
  assert.ok(pool.every(o=>o.intensity===0));
  assert.ok(scene.children.every(o=>o.isLight||!o.visible));
  rig.quality(3);
  assert.equal(lamps().length,4);
  rig.quality(4);
  const ultra=lamps();
  assert.equal(ultra.length,10);
  rig.sync(towers);
  rig.update(eye,1000,false);
  assert.equal(ultra.filter(o=>o.intensity>0).length,4);
  assert.ok(ultra.every(o=>o.decay===2&&!o.castShadow));
  assert.deepEqual(lamps(),ultra);
  rig.quality(0);
  assert.ok(tint.visible);
  assert.equal(tint.geometry.instanceCount,4);
});

test('raiders follow the track, resolve once and restore snapshots immediately',async t=>{
  const {raiders,Scene}=await loadScene(t);
  const root=new Scene(),fleet=raiders(root,{cx:0,rx:8,rz:7});
  const sync=(ship,raids,time,instant=false)=>fleet.sync({ship,raids},time,instant,false);
  sync(3,1,0,true);
  assert.equal(root.children.length,3);
  assert.ok(root.children.every(o=>o.material.opacity===1));
  sync(4,1,100);
  assert.equal(root.children[3].material.opacity,0);
  sync(0,2,2000);
  assert.equal(root.children.length,7);
  sync(0,2,4500);
  fleet.tick(7200,false);
  assert.equal(root.children.length,0);
  sync(0,3,8000,true);
  assert.equal(root.children.length,0);
  fleet.dispose();
});

test('classic homes borrow idle beacons and overflow to a single pool draw above Low',async t=>{
  const {Scene,OrthographicCamera,beaconLighting,pieces,outpost}=await loadScene(t);
  const scene=new Scene(),eye=new OrthographicCamera(),rig=beaconLighting(scene);
  const game=engine.createGame(['A','B']);
  for(let i=0;i<5;i++)game.buildings[i]={owner:0,type:i?'settlement':'city'};
  const homes=[...pieces(game).values()].filter(o=>o.userData.home);
  assert.equal(homes.length,5);
  homes.forEach((o,i)=>o.position.set(i,0,0));
  rig.sync(homes);
  rig.quality(2);
  const lamps=scene.children.filter(o=>o.isPointLight);
  const pools=scene.children.find(o=>!o.isLight);
  rig.update(eye,0,false,1);
  assert.equal(lamps.length,3);
  assert.ok(lamps[0].intensity>lamps[1].intensity);
  assert.equal(pools.geometry.instanceCount,2);
  rig.update(eye,0,false,0);
  assert.ok(lamps.every(o=>!o.intensity));
  assert.ok(!pools.visible);
  const tower=outpost(0xff0000,{rank:1,active:true});
  tower.position.x=10;
  rig.sync([...homes,tower]);
  rig.update(eye,0,false,1);
  assert.ok(lamps[0].position.x>9);
  assert.equal(pools.geometry.instanceCount,3);
  rig.sync(homes);
  rig.quality(1);
  rig.update(eye,0,false,1);
  assert.equal(pools.geometry.instanceCount,5);
  rig.quality(0);
  rig.update(eye,0,false,1);
  assert.ok(!pools.visible);
  assert.ok(!scene.children.some(o=>o.isPointLight));
});
