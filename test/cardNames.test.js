// Progress card display names: every deck card has one, keys stay internal, and pending titles
// show the display name while the engine keeps switching on the internal kind.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const createCities=require('../public/cities.js');
const E=require('../shared/engine');
const CF=require('../public/cardFace.js');

test('every progress card has a unique display name and keeps its internal key and art id',()=>{
  const s=E.createGame(['A','B','C'],{mode:'cities'});
  const keys=[...new Set(Object.values(s.ck.decks).flat())];
  assert.ok(keys.length>=25);
  const shown=keys.map(createCities.cardName);
  for(const [i,k] of keys.entries()) assert.notEqual(shown[i],k,k+' needs a display name');
  assert.equal(new Set(shown).size,shown.length,'display names are unique');
  assert.equal(createCities.cardName('Road Building'),'Road Crew');
  assert.equal(CF.find('Alchemy').name,'Loaded Dice');
  assert.equal(CF.find('Alchemy').id,'progress-alchemy');
});

test('pending titles show display names without changing the internal kind',()=>{
  assert.equal(createCities.titleOf('Treason · remove a knight'),'Turncoat · remove a knight');
  assert.equal(createCities.titleOf('Harbor · choose a commodity'),'Dockside Deal · choose a commodity');
  assert.equal(createCities.titleOf('Return a progress card'),'Return a progress card');
  assert.equal(createCities.titleOf('Aqueduct · take a resource'),'Aqueduct · take a resource');
});
