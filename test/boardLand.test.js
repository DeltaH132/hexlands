const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../shared/engine');
const ships=require('../public/ships');
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve('../public/boardLand'),'utf8'),{window});
const land=window.BoardLand;

test('each map resolves every land tile and bevel to reusable vector art',()=>{
  const ids=[...land.defs.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  assert.doesNotMatch(land.defs,/<image|<text|data-token/);
  const modes=[{}, {map:'duel'}, {mode:'cities'}, ...Object.keys(E.maps).map(map=>({mode:'sea',map}))];
  for(const settings of modes){
    const {board}=E.createGame(['Ada','Ben'],settings);
    for(const hex of board.hexes){
      if(hex.res==='sea')continue;
      const art=land.tile(hex);
      assert.match(art,/pointer-events="none"/);
      const refs=[...art.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
      assert.deepEqual(refs,['land-'+hex.res,'land-bevel']);
      for(const ref of refs)assert.ok(ids.includes(ref),ref);
    }
  }
});

test('player cutters keep their light foresail and pirate cutters fly a red pennant',()=>{
  const player=ships.cutter('#123456');
  assert.match(player,/#123456/);
  assert.match(player,/#fff3ce/);
  assert.ok(ships.ship('#123456',{x:0,y:0},{x:0,y:1},'ship1',0).includes(player));
  assert.match(ships.pirate(),/#fa433b/);
  assert.doesNotMatch(ships.pirate(),/#fff3ce/);
});
