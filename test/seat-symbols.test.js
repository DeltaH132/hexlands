const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../shared/engine');

function client(){
  const window={HexEngine:E};
  for(const file of ['symbols','moves']){
    vm.runInNewContext(fs.readFileSync(require.resolve('../public/'+file+'.js'),'utf8'),{window});
  }
  return window;
}

test('each seat has a unique badge and pattern independent of chosen colour',()=>{
  const {SeatSymbols:s}=client();
  s.setEnabled(true);
  const players=E.COLORS.slice().reverse().map(color=>({color}));
  assert.equal(s.label(players,0).trim(),'Green (triangle)');
  for(const key of [i=>s.prefix(i),i=>s.dash(i).join(),i=>s.mark(i,0,0,.12)]){
    assert.equal(new Set(players.map((_,i)=>key(i))).size,players.length);
  }
});

test('symbols are opt-in and switching off suppresses every drawing format',()=>{
  const {SeatSymbols:s}=client();
  function checkOff(){
    assert.equal(s.enabled,false);
    for(let i=0;i<E.COLORS.length;i++){
      assert.equal(s.prefix(i),'');
      assert.equal(s.dash(i).length,0);
      assert.equal(s.mark(i,0,0,.12),'');
      assert.equal(s.mark(i,0,0,.12,true,'e3'),'');
      s.paint(null,i,0,0,.12); // No canvas operations when disabled.
    }
  }
  checkOff();
  s.setEnabled(true);
  assert.match(s.mark(1,0,0,.12,true,'e3'),/data-mark="e3"/);
  assert.doesNotMatch(s.mark(1,0,0,.12,true),/data-mark/);
  s.setEnabled(false);
  checkOff();
});

test('board descriptions keep colour but only include shapes when enabled',()=>{
  const {SeatSymbols:s,LegalMoves:m}=client();
  const v=E.view(E.createGame(['Robin','Brook']),0);
  v.buildings[0]={owner:1,type:'settlement'};
  v.roads[0]=0;
  assert.doesNotMatch(m.describe(v,0).lines.join(' '),/triangle|ring/);
  assert.match(m.vertexLabel(v,0),/Brook Blue’s/);
  assert.match(m.edgeLabel(v,0),/Robin Red’s road/);
  s.setEnabled(true);
  assert.match(m.vertexLabel(v,0),/Blue \(ring\)/);
  assert.match(m.edgeLabel(v,0),/Red \(triangle\)/);
});
