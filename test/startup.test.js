const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require.resolve('../public/index.html'),'utf8');

function startup(){
  const handlers={},elements={},window={};
  class HTMLScriptElement {}
  const document={getElementById:id=>elements[id]??={classList:{remove(){}}}};
  const page={window,document,HTMLScriptElement,URL,location:{href:'https://example.org/?room=PRIVATE',origin:'https://example.org'},
    addEventListener:(key,fn)=>handlers[key]=fn,navigator:{clipboard:{writeText:s=>page.copied=s}}};
  vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],page);
  return {page,handlers,elements,boot:window.HexBoot};
}

test('a failed request, a stale script and an interrupted initialization are distinct',()=>{
  const {page,handlers,elements}=startup();
  const target=new page.HTMLScriptElement();
  target.src='https://example.org/client.js?v=PRIVATE';
  handlers.error({target});
  handlers.load();
  assert.match(elements.oopsText.textContent,/Could not load client.js$/);
  const stale=startup();
  stale.handlers.load();
  assert.match(stale.elements.oopsText.textContent,/did not start/);
  const engine=startup();
  engine.boot.phase='engine startup';
  engine.handlers.load();
  assert.match(engine.elements.oopsText.textContent,/Node server/);
});

test('Copy preserves the first exception location and omits messages, URLs and private data',async()=>{
  const {page,handlers,elements,boot}=startup();
  boot.phase='initialization';
  handlers.error({filename:'https://example.org/client.js?token=SECRET',lineno:42,error:new TypeError('PRIVATE hand')});
  boot.report('board',new Error('later failure'));
  handlers.load();
  await elements.oopsCopy.onclick();
  assert.match(page.copied,/TypeError in client.js:42/);
  assert.match(page.copied,/stopped during initialization/);
  assert.doesNotMatch(page.copied,/SECRET|PRIVATE|hand|https|later failure|example.org/);
});

test('an optional render error keeps its own source line without claiming startup failed',()=>{
  const {handlers,elements,boot}=startup();
  boot.phase='ready';
  boot.report('profiles',{name:'RangeError',stack:'private\n at init (https://example.org/tableExtras.js?v=SECRET:15:9)'});
  handlers.load();
  assert.match(elements.oopsText.textContent,/profiles · RangeError in tableExtras.js:15$/);
  assert.doesNotMatch(elements.oopsText.textContent,/private|SECRET|stopped/);
});
