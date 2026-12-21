// Browser regression check. Run with Playwright available and a local server at BASE_URL.
// Seed pass-and-play through the intercepted client only. All actions use the real engine.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fixture=`
  localState.phase='main';
  localState.current=0;
  localState.rolled=true;
  localState.players.forEach(p=>Object.assign(p.res,{wood:10,wheat:7,ore:3,brick:1}));
  window.previewDeadline=()=>{offerUntil=Date.now()+60000;drawMarket();};
  window.addPort=()=>{
    const v=localState.board.vertices.findIndex(v=>v.port?.type==='wood');
    localState.buildings[v]={owner:0,type:'settlement'};
    refreshLocal();
  };
`;
async function run(browser,width,height,mode){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<500,reducedMotion:width<500?'reduce':'no-preference'});
  p.setDefaultTimeout(30000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(mode=>{localStorage.setItem('hexlands-board-view',mode);localStorage.setItem('hexlands-detail','0');},mode);
  await p.route('**/client.js*',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace('localState = E.createGame(names,{...settings(),shuffleTurns:true});','$&'+fixture);
    await route.fulfill({response,body});
  });
  await p.goto(process.env.BASE_URL||'http://localhost:3000');
  await p.evaluate(()=>document.querySelector('#localBtn').click());
  const click=async key=>{
    if(key.startsWith('get')) await p.click('[data-a=request]');
    await p.locator('[data-key="'+key+'"]').click();
  };
  const action=a=>p.locator('[data-a="'+a+'"]').first().click();
  const receipt=()=>p.locator('#receipt').innerText();
  const shot=async name=>{
    assert(await p.locator('#market').evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight));
    await p.waitForTimeout(450);
    if(process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'/'+mode+'-'+width+'-'+name+'.png'});
  };
  await p.waitForSelector('.modelCanvas',{state:mode==='3D'?'visible':'attached',timeout:20000});
  assert.equal(await p.locator('.modelCanvas').isVisible(),mode==='3D');
  await action('market');
  assert(await p.locator('#copies').isHidden());
  assert.equal(await p.innerText('#hand .wood .rate'),'4:1');
  await click('givewood');await p.keyboard.press('Enter');
  await click('getore');
  assert.equal(await receipt(),'Give 2 wood → Get 1 ore');
  assert.equal(await p.locator('#hand .wood .n').innerText(),'10');
  assert.equal(await p.innerText('#getCards .ore .n'),'1');
  assert.equal(await p.innerText('#giveCards .wood .n'),'2');
  assert(await p.locator('[data-key=giveore]').isDisabled());
  await shot('player');
  await click('minusgivewood');
  await click('clearOffer');
  await p.keyboard.press('Escape');
  await p.waitForSelector('#game #hand');
  assert.equal(await p.locator('#hand .wood .n').innerText(),'10');
  await action('market');
  await click('bank');
  if (width<500) await p.locator('[data-key=givewood]').tap();
  else await p.locator('[data-key=givewood]').press('Enter');
  await click('givewheat');
  await click('getbrick'); await click('getore');
  assert.match(await receipt(),/2 of 2 chosen/);
  assert.match(await receipt(),/3 wheat left · 1 more/);
  await shot('mixed');
  await click('minusgivewood');
  assert(await p.locator('[data-key=bankTrade]').isDisabled());
  await click('givewood');
  await click('bankTrade');
  await p.waitForSelector('#market',{state:'hidden'});
  await p.waitForSelector('#tableUpdates:text-matches("traded 4 wood, 4 wheat with the bank for 1 brick, 1 ore")',{state:'attached'});
  for (const [k,n] of Object.entries({wood:6,wheat:3,brick:2,ore:4}))
    assert.equal(await p.innerText('#hand .'+k+' .n'),String(n));
  await action('market'); await click('bank');
  for(const [name,n] of [['bank',4],['port',2]]){
    if(n===2){
      await p.evaluate(()=>window.addPort());
      await action('market');await click('bank');
    }
    await click('givewood');await click('getore');
    assert.equal((await receipt()).split('\n')[0],'Give '+n+' wood → Get 1 ore');
    assert((await p.innerText('#hand .wood .rate')).endsWith(n+':1'));
    await shot(name);
    await click('bankTrade');
    await p.waitForSelector('#market',{state:'hidden'});
  }
  assert.equal(await p.locator('#hand .wood .n').innerText(),'0');
  await action('market');
  await click('givebrick');await click('givebrick');await click('getore');
  assert(await p.locator('[data-key=givebrick]').isDisabled());
  await click('offer');
  await p.click('#passBtn');
  assert.equal(await receipt(),'Give 1 ore → Get 2 brick');
  await p.evaluate(()=>window.previewDeadline());
  assert.match(await p.innerText('#offerClock'),/expires in/);
  assert.equal(await p.innerText('#giveCards .ore .n'),'1');
  assert.equal(await p.innerText('#getCards .brick .n'),'2');
  assert.equal(await p.locator('#offers section').count(),1);
  await shot('incoming');
  await click('counter');await click('giveore');
  assert.match(await p.innerText('#offerClock'),/expires in/);
  await shot('counter');
  await click('offer');await p.click('#passBtn');
  assert.equal(await receipt(),'Give 2 brick → Get 1 ore');
  await shot('answers');
  await click('reply1');
  assert.equal(await receipt(),'Give 2 brick → Get 2 ore');
  await shot('counteroffer');
  await click('takeReply');
  await p.waitForSelector('#market',{state:'hidden'});
  assert.equal(await p.locator('#hand .brick .n').innerText(),'0');
  assert.deepEqual(errors,[]);
  console.log(mode,width,'passed');
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  try {
    for(const mode of ['2D','3D']) for(const [w,h] of [[390,844],[1440,900],[820,1180]]) await run(browser,w,h,mode);
  } finally { await browser.close(); }
})();
