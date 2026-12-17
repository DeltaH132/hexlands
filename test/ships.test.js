// Ship and harbour artwork: headings follow the edge, ratios are printed, and the page loads the art.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const S=require('../public/ships.js');
const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');

test('a ship heads along its edge with the bow folded right or up',()=>{
  assert.equal(S.heading({x:0,y:0},{x:1,y:0}),0);
  assert.equal(S.heading({x:1,y:0},{x:0,y:0}),0);
  assert.equal(S.heading({x:0,y:0},{x:0,y:1}),-90);
  assert.equal(S.heading({x:0,y:1},{x:0,y:0}),-90);
  assert.equal(Math.round(S.heading({x:0,y:0},{x:-.866,y:.5})),-30);
});

test('a ship carries its owner, colour and edge heading',()=>{
  const m=S.ship('#2f6fd6',{x:0,y:0},{x:0,y:1},'ship7',1);
  assert.match(m,/data-piece="ship7"/);
  assert.match(m,/data-owner="1"/);
  assert.match(m,/fill="#2f6fd6"/);
  assert.match(m,/rotate\(-90\)/);
});

test('the pirate uses the same hull with a skull sail',()=>{
  const m=S.pirate();
  assert.match(m,/class="shipHull"/);
  assert.match(m,/#141418/);
});

test('harbours print their trade ratio',()=>{
  const v=[{x:0,y:0},{x:1,y:0}];
  const any=S.harbour({type:'any',x:.5,y:.8},...v,()=>'');
  assert.match(any,/>3:1</);
  let stamped='';
  const wood=S.harbour({type:'wood',x:.5,y:.8},...v,k=>{stamped=k;return '';});
  assert.match(wood,/>2:1</);
  assert.equal(stamped,'wood');
});

test('the page loads the ship art before the client',()=>{
  assert.match(html,/<link rel="stylesheet" href="ships\.css\?v=[^"]+">/);
  assert.ok(html.indexOf('ships.js?v=')<html.indexOf('client.js?v='));
});

test('ship previews stay out of movement tracking',()=>{
  const m=S.ship('#2f6fd6',{x:0,y:0},{x:0,y:1},null,1);
  assert.doesNotMatch(m,/data-piece=|data-owner=/);
  assert.match(m,/fill="#2f6fd6"/);
});
