const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');
const F=require('../public/handFans.js');
const CF=require('../public/cardFace.js');
const read=f=>fs.readFileSync(path.join(__dirname,'..','public',f),'utf8');

test('the fan draws one card per card up to the loose limit, then squeezes into the same width',()=>{
  assert.equal(F.layout(0).shown,0);
  assert.deepEqual(F.layout(1).items,[{x:0,y:0,r:0}]);
  const seven=F.layout(7),twelve=F.layout(12),many=F.layout(40);
  assert.equal(seven.shown,7);
  assert.equal(twelve.shown,12);
  assert.equal(twelve.span,seven.span,'past seven cards the fan keeps its width');
  assert.ok(twelve.items[1].x<seven.items[1].x,'and the cards overlap more');
  assert.equal(many.shown,14,'a huge hand stops adding cards; the badge has the number');
  for(const L of [seven,twelve]) {
    const r=L.items.map(i=>i.r);
    assert.ok(r[0]<0 && r.at(-1)>0 && Math.abs(r[0]+r.at(-1))<1e-9,'the arc tilts out evenly');
    assert.ok(L.items[0].y>L.items[Math.floor(L.shown/2)].y,'the edges sit lower than the middle');
  }
});
test('the hand fan warns at and over the robber limit, using the walls-raised limit in C&R',()=>{
  assert.equal(F.hand({resCount:6},7).level,'safe');
  assert.equal(F.hand({resCount:7},7).level,'limit');
  assert.equal(F.hand({resCount:8},7).level,'over');
  assert.equal(F.hand({resCount:8},9).level,'safe');
  assert.match(F.handLabel(F.hand({resCount:9},7),true),/9 resource and commodity cards · over the hand limit of 7/);
});
test('progress cards fan out by track with the limit of four; older servers show plain backs',()=>{
  const x=F.extra({devCount:5,progress:{Trade:1,Politics:2,Science:2}},true,4);
  assert.deepEqual(x.kinds,['Trade','Politics','Politics','Science','Science']);
  assert.equal(x.level,'over');
  assert.equal(F.extra({devCount:4,progress:{Trade:4,Politics:0,Science:0}},true,4).level,'limit');
  assert.match(F.extraLabel(x),/Progress cards: 5 \(1 Trade, 2 Politics, 2 Science\) · over the limit of 4/);
  assert.deepEqual(F.extra({devCount:2},true,4).kinds,['progress','progress']);
  const dev=F.extra({devCount:3},false);
  assert.deepEqual(dev.kinds,['development','development','development']);
  assert.equal(dev.level,'safe');
});
test('fan cards use the shared card back, coloured by deck, and never name a card',()=>{
  const b=CF.back({size:'fan',tone:'Trade'});
  assert.match(b,/cf-fan cf-back cf-tone/);
  assert.match(b,new RegExp(CF.TONE.Trade[0]));
  assert.doesNotMatch(b,/data-card/);
  assert.doesNotMatch(CF.back({size:'fan'}),/cf-tone/);
});
test('the player cards host the fans, and stolen cards fly to and from them',()=>{
  const html=read('index.html'),client=read('client.js'),steal=read('steal.js');
  assert.match(html,/handFans\.js\?v=/);
  assert.match(html,/handFans\.css\?v=/);
  assert.match(html,/'handFans\.js'/,'listed for the missing-script notice');
  assert.match(client,/data-fans="\$\{i\}"/);
  assert.match(client,/HandFans\?\.mount\(\$\('players'\)/);
  assert.doesNotMatch(client,/progressChip/,'the old flat progress row is gone');
  assert.match(steal,/HandFans\?\.anchor\(p\)/);
  assert.match(steal,/HandFans\?\.hold\(s\.to/);
});
test('the fans are sized to their column, so they never reach the level meters or the VP box',()=>{
  const css=read('handFans.css'),client=read('client.js');
  assert.match(client,/class="pinfo"/,'the fans sit in the name column');
  assert.match(css,/#players \.pinfo\{container-type:inline-size\}/);
  assert.match(css,/--fwh:min\(var\(--fwmax\),calc\(\(100cqw - var\(--fb\)\)\/var\(--fk\)\)\)/);
  // --fk must cover the widest pair of fans: hand at full spread, gap, progress fan, badge overlaps.
  const hand=F.layout(14,{cap:14,loose:7,step:0.4}).span, extra=F.layout(6,{cap:6,loose:5,step:0.35}).span;
  for(const m of css.matchAll(/--fx:([\d.]+)[^}]*?--fk:([\d.]+)/g)) {
    const fx=+m[1], fk=+m[2];
    const need=(hand*fx+1)+0.55+0.8*(extra*fx+1)-0.35-0.28;
    assert.ok(fk>=need,`--fk ${fk} covers ${need.toFixed(2)} card widths at --fx ${fx}`);
  }
  assert.match(read('handFans.js'),/hand: \{ cap: 14, loose: 7, step: 0\.4/);
  assert.match(read('handFans.js'),/extra: \{ cap: 6, loose: 5, step: 0\.35/);
});

test('player cards show active headcount separately from strength only in Castles & Raiders',()=>{
  const client=read('client.js');
  const badge=Function(client.slice(client.indexOf('  function knightBadge('),client.indexOf('  function renderPlayers('))+'return knightBadge')();
  assert.match(client,/V\.ck\?[^\n]*knightBadge\(p\)/);
  const p={army:[{active:true},{active:false}],knights:2};
  assert.match(badge(p),/aria-label="1 knight active \(strength 2\)"/);
  p.army[1].active=true;
  p.knights=3;
  assert.match(badge(p),/title="2 knights active \(strength 3\)"/);
  p.army.forEach(k=>k.active=false);
  p.knights=0;
  assert.match(badge(p),/aria-label="0 knights active \(strength 0\)"/);
});
