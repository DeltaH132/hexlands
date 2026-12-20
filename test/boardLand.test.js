const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../shared/engine');
const ships=require('../public/ships');
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve('../public/boardLand'),'utf8'),{window});
const land=window.BoardLand;
const modes=[{}, {map:'duel'}, {mode:'cities'}, ...Object.keys(E.maps).map(map=>({mode:'sea',map}))];

test('each map resolves every land tile and bevel to reusable vector art',()=>{
  const ids=[...land.defs.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  assert.doesNotMatch(land.defs,/<image|<text|data-token/);

  for(const settings of modes){
    const {board}=E.createGame(['Ada','Ben'],settings);
    const variants=land.variants(board.hexes);
    for(const hex of board.hexes){
      if(hex.res==='sea')continue;
      const art=land.tile(hex,variants.get(hex));
      assert.match(art,/pointer-events="none"/);
      const refs=[...art.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]);
      assert.deepEqual(refs,['land-'+hex.res+'-'+variants.get(hex),'land-bevel']);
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

test('landmarks occur once per terrain and neighbours differ across maps and reloads',()=>{
  const landmarks={wheat:'windmill',wood:'hut',sheep:'fold',ore:'mine',brick:'kiln'};
  for(const settings of modes){
    for(let seed=1;seed<=12;seed++){
      let n=seed;
      const {board:{hexes}}=E.createGame(['Ada','Ben'],{...settings,rng:()=>((n=n*16807%2147483647)/2147483647)});
      const variants=land.variants(hexes);
      const copy=JSON.parse(JSON.stringify(hexes)).reverse();
      const reload=land.variants(copy);
      assert.deepEqual(copy.map(h=>reload.get(h)),hexes.map(h=>variants.get(h)).reverse());
      assert.equal([...variants.values()].filter(v=>v==='windmill').length,1);
      for(const [res,name] of Object.entries(landmarks)){
        const tiles=hexes.filter(h=>h.res===res);
        assert.equal(tiles.filter(h=>variants.get(h)===name).length,Math.min(1,tiles.length));
      }
      for(const [a,variant] of variants){
        for(const b of hexes){
          const q=a.q-b.q,r=a.r-b.r;
          if(a.res===b.res&&Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))===1)
            assert.notEqual(variant,variants.get(b));
        }
      }
    }
  }
});

test('Grand Isle resolves every terrain reference including crowded clusters',()=>{
  const ids=new Set([...land.defs.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]));
  for(let seed=1;seed<=500;seed++){
    let n=seed;
    const rng=()=>((n=n*16807%2147483647)/2147483647);
    const {board:{hexes}}=E.createGame(Array(5+seed%2).fill('Player'),{rng});
    const variants=land.variants(hexes);
    for(const h of hexes){
      const tile=land.tile(h,variants.get(h));
      for(const [,id] of tile.matchAll(/href="#([^"]+)"/g))
        assert.ok(ids.has(id),'seed '+seed+' has unresolved art '+id);
    }
  }
});
