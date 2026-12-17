const test=require('node:test');
const assert=require('node:assert/strict');
const {buildSpots,pickSpots}=require('../public/route');

test('affordable pieces keep the engine edge and vertex ids, including shared coasts',()=>{
  const E={legalRoads:()=>[4,6],legalShips:()=>[6],legalSettlements:()=>[4],legalCities:()=>[9]};
  const rows=['road','ship','settlement','city','dev'].map(key=>({key,label:key,ready:true}));
  const spots=buildSpots({},0,E,rows);
  assert.deepEqual([...spots.keys()],['e4','e6','v4','v9']);
  assert.deepEqual(spots.get('e6').map(r=>r.action),[
    {type:'buildRoad',ship:false,e:6},{type:'buildRoad',ship:true,e:6}
  ]);
  assert.deepEqual(spots.get('v4')[0].action,{type:'buildSettlement',v:4});
  assert.deepEqual(spots.get('v9')[0].action,{type:'buildCity',v:9});
  assert.deepEqual([...buildSpots({},0,E,rows,'ship').keys()],['e6']);
  rows[1].ready=false;
  assert.equal(buildSpots({},0,E,rows,'ship').size,0);
});

test('knight and wall previews use turn choices and exclude card actions',()=>{
  const rows=['Recruit','Activate','Promote','Build wall'].map(order=>({order,ready:true}));
  const choices=rows.map(({order},id)=>({label:order,id,target:[3,5,5,7][id]}));
  choices.push({label:'Recruit',card:true,target:8,id:4});
  const spots=buildSpots({ck:{choices},seq:12},0,{},rows);
  assert.deepEqual([...spots.keys()],['v3','v5','v7']);
  assert.deepEqual([...spots.values()].flat().map(r=>r.action),
    [0,1,2,3].map(id=>({type:'cities',id,seq:12})));
});

test('opening previews follow the reverse round and the public TV view',()=>{
  const V={players:[{},{}],setup:{step:0},ck:{}};
  const T={kind:'setupSettlement',v:[0,12],e:[]};
  const keys=()=>[...pickSpots(V,T)].map(([id,[r]])=>[id,r.key]);
  assert.deepEqual(keys(),[['v0','settlement'],['v12','settlement']]);
  V.setup.step=2;
  assert.deepEqual(keys(),[['v0','city'],['v12','city']]);
  delete V.setup.step;
  V.buildings={3:{},6:{}};
  assert.deepEqual(keys(),[['v0','city'],['v12','city']]);
  delete V.ck;
  assert.deepEqual(keys(),[['v0','settlement'],['v12','settlement']]);
});

test('setup and Road Building previews preserve the selected coastal route',()=>{
  for(const kind of ['setupRoad','buildRoad']){
    const T={kind,v:[],e:[2,3,4]};
    const picks=pickSpots({},T,[3,4]);
    assert.deepEqual([...picks.values()].map(([r])=>r.key),['road','ship','ship']);
    assert.equal(pickSpots({},T,[4]).get('e3')[0].key,'road');
  }
});
