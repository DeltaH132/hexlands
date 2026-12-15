const E = require('../shared/engine');
const {step} = require('../shared/ai/bot');
const {difficulty,personalities} = require('../shared/ai/directives');
const arg = (name,defaultValue)=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:defaultValue;
const games = Number(arg('--games',100));
const names = arg('--seats','hard:builder,normal:builder,easy:builder').split(',');
const seats = names.map(name=>{
  const [level,personality] = name.split(':');
  if (!Object.hasOwn(difficulty,level)||!Object.hasOwn(personalities,personality)) throw Error('Unknown seat '+name);
  return {difficulty:level,personality};
});
if (!Number.isInteger(games)||games<1) throw Error('Expected positive game count');
const results = names.map(name=>({name,wins:0,roads:0,cities:0,dev:0,trades:0}));
let turns=0, stalls=0, errors=0;
function report(err) { if (++errors<=3) console.error(err); }
for (let g=0;g<games;g++) {
  const s = E.createGame(names,{map:arg('--map','classic'),first:g%names.length}), memory=[];
  try {
    for (let i=0;s.phase!=='over' && i<4000;i++) {
      const p=E.actor(s), action=step(s,p,seats[p],memory,report);
      const key={buildRoad:'roads',buildCity:'cities',buyDev:'dev',bankTrade:'trades'}[action.type];
      if (key) results[p][key]++;
    }
  } catch (err) { report(err); }
  if (s.winner==null) stalls++;
  else results[s.winner].wins++;
  turns+=s.turnNo;
}
console.table(results.map(r=>({...r,rate:(100*r.wins/games).toFixed(1)+'%'})));
console.log({games,averageTurns:turns/games,stalls,errors});
if (stalls || errors) process.exitCode=1;
