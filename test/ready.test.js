const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const client=fs.readFileSync(require.resolve('../public/client.js'),'utf8');
const html=fs.readFileSync(require.resolve('../public/index.html'),'utf8');

test('waiting room shows the server vote and toggles only the current seat',()=>{
  const button={setAttribute(key,value){this[key]=value;}};
  const context={$:id=>{assert.equal(id,'readyButton');return button;}};
  vm.runInNewContext(client.match(/function readyStatus[\s\S]*?function showReady[\s\S]*?\n  }/)[0],context);
  assert.match(html,/id="roster" aria-live="polite"/);
  assert.match(html,/<button [^>]*id="readyButton"/);
  for(const ready of [true,false]){
    const players=[{ready:!ready},{ready}];
    const status=context.readyStatus(players[1]);
    assert.ok(status.includes(ready?'✓':'○'));
    assert.ok(status.includes(ready?'Ready':'Not ready'));
    let sent;
    context.showReady({players,you:1,revision:7},{send:s=>sent=JSON.parse(s)});
    button.onclick();
    assert.deepEqual(sent,{t:'ready',ready:!ready,revision:7});
    assert.equal(button['aria-pressed'],String(ready));
  }
});
