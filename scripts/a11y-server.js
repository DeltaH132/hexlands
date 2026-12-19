// Test server only. Seed 4 has ten Wood + Brick corners. Even after any
// three opening settlements and their exclusion zones, one remains legal.
const engine=require('../shared/engine');
const createGame=engine.createGame;
engine.createGame=(names,opts)=>{
  let seed=4;
  const rng=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  return createGame(names,{...opts,rng});
};
require('../server');
