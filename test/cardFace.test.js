// Shared card faces: every card the engine has gets a face with a short description, the art
// manifest gates every picture request, and the README lists every id the owner can supply.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const E=require('../shared/engine');
const CF=require('../public/cardFace.js');
const pub=f=>fs.readFileSync(path.join(__dirname,'..','public',f),'utf8');

function progressLists(){
  const m=pub('cities.js').match(/const lists=(\{[\s\S]*?\n\s*\});/);
  assert.ok(m,'progress lists not found in cities.js');
  return Function('return ('+m[1]+');')();
}
const modes=[{},{ck:true},{sea:true},{ck:true,sea:true}];

test('every resource, commodity, development and progress card has a face',()=>{
  for(const k of [...E.ALL,...Object.keys(E.DEV_NAMES)]) assert.ok(CF.find(k),k+' has no card face');
  for(const [track,list] of Object.entries(progressLists())) for(const name of Object.keys(list)) {
    const c=CF.find(name);
    assert.ok(c,name+' has no card face');
    assert.equal(c.track,track,name+' is in the wrong deck');
  }
  for(const [k,name] of Object.entries(E.DEV_NAMES)) assert.equal(CF.find(k).name,name,'development card names follow the engine');
});

test('ids are stable, unique and file-safe',()=>{
  const ids=CF.ids();
  assert.equal(new Set(ids).size,ids.length,'duplicate card id');
  for(const id of ids) assert.match(id,/^[a-z0-9]+(-[a-z0-9]+)*$/,id);
  assert.equal(CF.find('knight').id,'dev-knight');
  assert.equal(CF.find('Road Building').id,'progress-road-building');
  assert.equal(CF.find('brick').id,'brick');
  assert.ok(ids.includes('back') && ids.includes('tile-wood'));
});

test('descriptions are short enough for a phone in every mode',()=>{
  for(const c of CF.CARDS) for(const m of modes) {
    const text=CF.describe(c.id,m);
    assert.ok(text.length>=10,c.id+' has no description');
    assert.ok(text.length<=90,c.id+' description is too long ('+text.length+'): '+text);
    assert.match(text,/[.)]$/,c.id+' description should be a sentence');
  }
  assert.equal(CF.describe('brick',{ck:true}),'Builds roads, settlements and walls.');
  assert.equal(CF.describe('knight',{}),'Move the bandit and steal 1 card. Counts toward Strongest Guard.');
});

test('the art manifest gates every picture',()=>{
  const manifest=JSON.parse(pub('art/cards/manifest.json'));
  assert.deepEqual(manifest.files,[],'commit the manifest empty until art is supplied');
  CF.setManifest({files:['brick.webp','progress-alchemy.png','tile-ore.webp','../x.png','Brick.PNG']});
  assert.equal(CF.art('brick'),'art/cards/brick.webp');
  assert.equal(CF.art('progress-alchemy'),'art/cards/progress-alchemy.png');
  assert.equal(CF.art('tile-ore'),'art/cards/tile-ore.webp');
  assert.equal(CF.art('wood'),null);
  assert.match(CF.html('brick',{size:'full'}),/<img src="art\/cards\/brick.webp"/);
  assert.match(CF.html('wood',{size:'full'}),/cfArt empty/);
  CF.setManifest({files:[]});
  assert.equal(CF.art('brick'),null);
  assert.doesNotMatch(CF.html('brick',{size:'full'}),/<img/);
});

test('faces carry name, type colour, art slot and description; mini faces peek',()=>{
  const full=CF.html('Alchemy',{size:'full'});
  for(const part of ['cfName','cfArt','cfType','cfText','--cf:#20694f']) assert.ok(full.includes(part),'full face lacks '+part);
  assert.match(CF.html('ore',{size:'mini'}),/data-card="ore"/);
  assert.doesNotMatch(CF.html('ore',{size:'full'}),/data-card=/);
  assert.match(CF.back(),/cf-back/);
  assert.doesNotMatch(CF.back(),/data-card/,'a card back never names the card');
});

test('the art README lists every card id',()=>{
  const readme=pub('art/cards/README.md');
  for(const id of CF.ids()) assert.ok(readme.includes('`'+id+'`'),'README is missing '+id);
});

test('the page loads the card faces before the client, and the boot check knows the file',()=>{
  const html=pub('index.html');
  const at=f=>html.indexOf('<script src="'+f);
  assert.ok(at('cardFace.js')>0 && at('cardFace.js')<at('client.js'));
  assert.match(html,/'cardFace\.js'/);
  assert.match(html,/href="cardFace\.css\?v=/);
});
