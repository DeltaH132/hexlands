const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {OrthographicCamera}=require('three');
const src=fs.readFileSync(require.resolve('../public/board3d/ambience.js'),'utf8');
const moduleReady=import('data:text/javascript,'+encodeURIComponent(src));

function board(resources){
  const camera=new OrthographicCamera(-1,1,1,-1,.1,20);
  camera.position.set(0,10,0);
  camera.up.set(0,0,-1);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const hexes=resources.map(([res,x])=>({res,x,y:0,verts:[0]}));
  const vertices=[{x:.2,y:0},{x:.4,y:0}];
  const view={board:{hexes,vertices,edges:[{v:[0,1]}],ports:[]},buildings:{}};
  return {camera,view,zoom:3};
}

test('closest visible sources win, ore and gold share one slot, and zoom controls calls',async()=>{
  const {ambience}=await moduleReady;
  const frame=board([['ore',.6],['gold',-.1],['sea',.9],['wood',.2],['brick',.3],['sheep',1.2]]);
  const {wanted,calls}=ambience(frame,true);
  assert.deepEqual([...wanted.keys()],['mine','leaves','kiln']);
  assert.equal(wanted.get('mine').pan,-.1);
  assert.deepEqual(calls.map(p=>p.call),['strike','bird','strike']);
  frame.zoom=1;
  const far=ambience(frame,true);
  assert.ok(Math.abs(far.wanted.get('mine').gain/wanted.get('mine').gain-.18)<1e-6);
  assert.ok(far.wanted.has('surf'));
  assert.ok(far.calls.some(p=>p.call==='bird'));
});

test('active forests, towers, homes, ship midpoints and ocean finish',async()=>{
  const {ambience}=await moduleReady;
  const frame=board([['wood',0],['sea',.8]]);
  const {view}=frame;
  view.buildings[0]={type:'settlement'};
  assert.equal(ambience(frame,true).calls[0].call,'chop');
  assert.ok(ambience(frame,true).wanted.has('surf'));
  assert.ok(!ambience(frame,false).wanted.has('surf'));
  view.ck={units:{1:{active:true}}};
  assert.ok(ambience(frame,true).wanted.has('fire'));
  view.ck.units[1].active=false;
  view.sea={ships:{0:0}};
  const {wanted}=ambience(frame,true);
  assert.deepEqual([...wanted.keys()],['leaves','crowd','sails']);
  assert.ok(Math.abs(wanted.get('sails').pan-.3)<1e-6);
});

test('open ocean beyond the mapped tiles follows zoom and surface',async()=>{
  const {ambience}=await moduleReady;
  const frame=board([['wood',5]]);
  const close=ambience(frame,true).wanted.get('surf');
  assert.equal(close.pan,0);
  frame.zoom=1;
  assert.ok(Math.abs(ambience(frame,true).wanted.get('surf').gain/close.gain-.18)<1e-6);
  assert.ok(!ambience(frame,false).wanted.has('surf'));
});

test('chop groups swing 3-4 times with spacing, pitch variation and long gap',async()=>{
  const {chopGroup}=await moduleReady;
  let totalChops=0,totalPeriod=0;
  for(let s=0;s<200;s++){
    const {chops,nextDelay}=chopGroup();
    assert.ok(chops.length===3||chops.length===4);
    assert.equal(chops[0].offset,0);
    for(let i=0;i<chops.length;i++){
      assert.ok(chops[i].rate>=.8*.94-1e-9&&chops[i].rate<=.8*1.06+1e-9);
      if(i>0){
        const dt=chops[i].offset-chops[i-1].offset;
        assert.ok(dt>=.5-1e-9&&dt<=.8+1e-9);
      }
    }
    const last=chops[chops.length-1].offset;
    assert.ok(nextDelay-last>=16-1e-9&&nextDelay-last<=30+1e-9);
    totalChops+=chops.length;
    totalPeriod+=nextDelay;
  }
  const avgRate=totalChops/totalPeriod;
  // Old solo chop cadence averaged 1 / 7s (~0.143/s) when chopping is active.
  assert.ok(avgRate>.11&&avgRate<.18);
});

test('sheep alternates exist on disk and never repeat twice in a row',async()=>{
  const {pickSheep,sheepClips}=await moduleReady;
  const path=require('node:path');
  const dir=path.join(__dirname,'../public/audio/board');
  assert.ok(sheepClips.length>=4&&sheepClips.length<=6);
  for(const clip of sheepClips){
    assert.ok(fs.existsSync(path.join(dir,clip+'.mp3')),clip+'.mp3 missing');
    assert.ok(fs.existsSync(path.join(dir,clip+'.webm')),clip+'.webm missing');
  }
  let last=-1;
  const seen=new Set();
  for(let i=0;i<200;i++){
    const next=pickSheep(last,sheepClips.length);
    assert.ok(next>=0&&next<sheepClips.length);
    assert.notEqual(next,last);
    last=next;
    seen.add(next);
  }
  assert.equal(seen.size,sheepClips.length);
});
