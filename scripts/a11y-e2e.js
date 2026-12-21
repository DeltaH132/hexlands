// Keyboard and screen-reader checks in a real browser.
//   npm i --no-save playwright axe-core   (or set NODE_PATH to where they live)
//   node scripts/a11y-e2e.js [outDir]
// Starts its own server, plays keyboard-only against a bot in 2D and 3D, checks
// robber, discard, trade, rebinding and axe, and writes screenshots to outDir.
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const E=require('../shared/engine');
const root=path.resolve(__dirname,'..');
const out=path.resolve(process.argv[2]||path.join(os.tmpdir(),'a11y-keys'));
fs.mkdirSync(out,{recursive:true});
const results=[];
const log=(...a)=>console.log(...a);
let current=null;

function server(port,rooms){
  const child=spawn(process.execPath,['scripts/a11y-server.js'],{cwd:root,env:{...process.env,PORT:String(port),HEXLANDS_ROOMS_FILE:rooms},stdio:['ignore','pipe','pipe']});
  return new Promise((resolve,reject)=>{
    child.stdout.on('data',d=>{if(/running on/.test(d))resolve(child);});
    child.stderr.on('data',d=>process.stderr.write(d));
    child.on('exit',code=>reject(new Error('server exited '+code)));
  });
}
const stop=child=>new Promise(r=>{child.once('exit',r);child.kill('SIGTERM');});

async function check(name,fn){
  if(process.env.ONLY&&!new RegExp(process.env.ONLY).test(name))return;
  const t=Date.now();
  try{await fn();results.push({name,ok:true,ms:Date.now()-t});log('ok  ',name);}
  catch(e){
    results.push({name,ok:false,error:e.message});log('FAIL',name,'\n',e.stack);
    if(current){
      await current.screenshot({path:path.join(out,'fail-'+results.length+'.png')}).catch(()=>{});
      log(await info(current).catch(()=>null));
    }
  }
}
const info=page=>page.evaluate(()=>{
  const a=document.activeElement;
  return {kind:document.getElementById('board').dataset.kind,status:document.getElementById('status').textContent,
    active:a?.getAttribute('aria-label')||a?.textContent?.trim().slice(0,80)||a?.tagName,
    dialog:document.querySelector('dialog[open]')?.id||null};
});
async function waitKind(page,kind,timeout=60000){
  await page.waitForFunction(k=>document.getElementById('board').dataset.kind===k&&!document.getElementById('game').inert,kind,{timeout});
}
async function press(page,key,n=1){for(let i=0;i<n;i++)await page.keyboard.press(key);}
// Tab forward until the focused element matches.
async function tabTo(page,test,max=80,key='Tab'){
  for(let i=0;i<max;i++){
    await page.keyboard.press(key);
    const ok=await page.evaluate(test);
    if(ok)return true;
  }
  throw new Error('Tab did not reach the control');
}
async function lobby(page,base,view){
  await page.goto(base);
  await page.evaluate(v=>{localStorage.clear();localStorage.setItem('hexlands-board-view',v);},view);
  await page.reload();
  await page.locator('#nameInput').focus();
  await page.keyboard.type('Tess');
  await tabTo(page,()=>document.activeElement.id==='createBtn');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#addBot:visible');
  await tabTo(page,()=>document.activeElement.id==='addBot');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#roster .botSeat');
  await tabTo(page,()=>document.activeElement.id==='readyButton');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#game:not(.hidden)');
}
async function placeOpening(page,{shot,useList}={}){
  await waitKind(page,'setupSettlement');
  if(useList){
    // Screen-reader path: the Describe board list, then confirm.
    await page.keyboard.press('Shift+D');
    await page.waitForSelector('#describeBoard[open]');
    if(shot)await page.screenshot({path:path.join(out,shot+'.png')});
    await tabTo(page,()=>/^Place settlement(?=.*\bWood \d+(?![\d:]))(?=.*\bBrick \d+(?![\d:]))/.test(document.activeElement.textContent||''),400);
    await page.keyboard.press('Enter');
  }else{
    await page.keyboard.press('g');
    await press(page,'ArrowRight',2);
    await press(page,'ArrowDown',1);
    const a=await info(page);
    assert.match(a.active,/^Place settlement: Corner/);
    if(shot)await page.screenshot({path:path.join(out,shot+'.png')});
    await page.keyboard.press('Enter');
  }
  await page.waitForSelector('#buildConfirm[open]');
  assert.match((await info(page)).active,/Confirm/);
  assert.equal((await info(page)).kind,'setupSettlement');
  assert.equal(await page.locator('.openingSpot.chosen').count(),1);
  if(!useList){
    assert.equal((await info(page)).active,'Confirm build: Settlement');
    await page.keyboard.press('Tab');
    assert.equal((await info(page)).active,'Cancel build: Settlement');
    await page.keyboard.press('Shift+Tab');
    await page.screenshot({path:path.join(out,shot+'-confirmation.png')});
    await page.keyboard.press('Escape');
    await page.waitForSelector('#buildConfirm[open]',{state:'hidden'});
    assert.equal((await info(page)).kind,'setupSettlement');
    assert.equal((await info(page)).dialog,null);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#tableMenu[open]');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#tableMenu[open]',{state:'hidden'});
    await page.keyboard.press('g');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#buildConfirm[open] [data-opening]');
  }
  await page.keyboard.press('Enter');
  await waitKind(page,'setupRoad');
  await page.waitForFunction(()=>/^Place road/.test(document.activeElement.getAttribute('aria-label')||''));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#buildConfirm[open] [data-opening]');
  assert.equal((await info(page)).kind,'setupRoad');
  assert.equal(await page.locator('.routeChosen').count(),1);
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.getElementById('board').dataset.kind!=='setupRoad');
}
async function mine(page){
  return page.evaluate(()=>({
    settlements:[...document.querySelectorAll('#board [data-seat="0"][data-corner][data-piece]')].length,
    roads:[...document.querySelectorAll('#board [data-seat="0"][data-border]')].length}));
}
async function turn(page,shot,opts={}){
  await page.waitForFunction(()=>/roll the dice/.test(document.getElementById('status').textContent)&&!document.getElementById('game').inert,null,{timeout:90000});
  await page.keyboard.press('r');
  await page.waitForFunction(()=>!/roll the dice|olling/.test(document.getElementById('status').textContent)&&
    !document.getElementById('game').inert&&document.getElementById('throw').hidden,null,{timeout:20000});
  await page.waitForTimeout(600);
  // A seven moves the bandit first.
  if((await info(page)).kind==='moveRobber'){
    await page.keyboard.press('g');await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');
    await page.waitForSelector('#buildConfirm[open]');await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    if(await page.locator('#actions [data-a=steal]').count()){
      await page.locator('#actions [data-a=steal]').first().focus();await page.keyboard.press('Enter');
    }
  }
  await page.waitForSelector('#actions [data-a=endTurn]',{timeout:20000});
  const before=await mine(page);
  await page.keyboard.press('b');
  await page.waitForFunction(()=>document.getElementById('board').dataset.kind==='preview'||document.getElementById('workshop').open);
  if(await page.evaluate(()=>document.getElementById('workshop').open)){
    await tabTo(page,()=>/Road/.test(document.activeElement.textContent)&&document.activeElement.dataset.k==='road');
    await page.keyboard.press('Enter');
    await waitKind(page,'buildRoad');
    await page.keyboard.press('g');
    await page.keyboard.press('Enter');
    await page.waitForSelector('#buildConfirm[open]');
    await page.keyboard.press('Enter');
  }else{
    await page.keyboard.press('g');
    let label=(await info(page)).active;
    for(let i=0;i<30&&!/Road/.test(label);i++){await page.keyboard.press(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'][i%4]);label=(await info(page)).active;}
    assert.match(label,/Road/);
    if(shot)await page.screenshot({path:path.join(out,shot+'.png')});
    await page.keyboard.press('Enter');
    await page.waitForSelector('#buildConfirm[open]');
    await page.keyboard.press('Enter');
  }
  await page.waitForFunction(n=>document.querySelectorAll('#board [data-seat="0"][data-border]').length>n,before.roads,{timeout:10000});
  if(opts.trade)await trade(page);
  await page.keyboard.press('e');
  await page.waitForFunction(()=>!/Build, trade/.test(document.getElementById('status').textContent),null,{timeout:10000});
}

// Offer one held card for one the bot holds, with number keys and Tab.
async function trade(page){
  await page.keyboard.press('t');
  await page.waitForSelector('#market[open]');
  const held=await page.evaluate(()=>[...document.querySelectorAll('#market #hand .card')].map(c=>+c.querySelector('.n').textContent));
  const give=held.findIndex(n=>n>0)+1;
  const get=held.findIndex((n,i)=>i+1!==give)+1;
  assert.ok(give>0,'a card to give');
  await page.keyboard.press(String(give));
  await page.keyboard.press('Shift+'+get);
  const receipt=await page.textContent('#receipt');
  assert.match(receipt,/^Give 1 \w+ → Get 1 \w+$/);
  await page.screenshot({path:path.join(out,'trade-keys.png')});
  await axe(page,'trade');
  const prices=page.locator('#tradePrices');
  assert.ok(await prices.isVisible());
  const pricesSnap=await prices.ariaSnapshot();
  assert.match(pricesSnap,/Road\. 1 wood, 1 brick/);
  assert.doesNotMatch(pricesSnap,/✓|Affordable|Insufficient|after trade/);
  const originalSize=page.viewportSize();
  await page.setViewportSize({width:390,height:844});
  await page.waitForSelector('#tradeCosts:not([open])');
  await page.locator('#tradeCosts summary').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  assert.ok(await prices.evaluate(el=>document.activeElement===el));
  await page.screenshot({path:path.join(out,'trade-phone.png')});
  await page.setViewportSize(originalSize);
  await tabTo(page,()=>document.activeElement.dataset.a==='offer');
  await page.keyboard.press('Enter');
  // A bot that accepts or counters waits for our choice. Once it declines, the market closes.
  await page.waitForFunction(()=>!document.getElementById('market').open||document.querySelector('#replies [aria-disabled=false]'),null,{timeout:20000});
  const reply=page.locator('#replies [aria-disabled=false]');
  if(await reply.count()){
    await axe(page,'trade-answers');
    const accepted=/Accepted/.test(await reply.getAttribute('aria-label'));
    await reply.press('Enter');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'dealStatus');
    await tabTo(page,()=>document.activeElement.dataset.a==='backReply');
    await page.locator('#market [data-a='+(accepted?'takeReply':'declineReply')+']').press('Enter');
  }
  await page.waitForFunction(()=>!document.getElementById('market').open,null,{timeout:20000});
  const log=await page.evaluate(()=>document.getElementById('tableUpdates').textContent+' '+document.getElementById('log').textContent);
  assert.match(log,/accepted|declined/);
}
async function checkPlayerSymbols(page){
  const visible=async expected=>{
    const marks=page.locator('#board > [data-mark]');
    if(expected)assert.ok(await marks.first().isVisible());
    else assert.equal(await page.locator('.seatMark').count(),0);
    assert.equal(await page.locator('#board .roadPattern').count()>0,expected);
    assert.equal(/[▲○■✚]/.test(await page.locator('#players').textContent()),expected);
  };
  await visible(false);
  await page.keyboard.press('f');
  assert.equal(await page.locator('#revealEye').getAttribute('aria-pressed'),'true');
  await visible(false);
  await page.keyboard.press('f');
  assert.equal(await page.locator('#revealEye').getAttribute('aria-pressed'),'false');
  await visible(false);
  await page.locator('[data-popup="tableMenu"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('#accessTab').click();
  const toggle=page.getByRole('checkbox',{name:'Player symbols'});
  await toggle.check();
  await visible(true);
  assert.equal(await page.evaluate(()=>localStorage.getItem('hx-symbols')),'on');
  await toggle.uncheck();
  assert.equal(await page.evaluate(()=>localStorage.getItem('hx-symbols')),'off');
  await visible(false);
  await page.keyboard.press('Escape');
}

async function openControls(page){
  await page.locator('[data-popup="tableMenu"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('#tableMenu[open]');
  await page.locator('#menuTabs [aria-selected=true]').focus();
  for(let i=0;i<5&&!(await page.evaluate(()=>document.activeElement.id==='controlsTab'));i++)await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(()=>document.getElementById('controlsPanel').hidden),false);
}
async function axe(page,label){
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const r=await page.evaluate(async()=>{
    const res=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations']});
    return res.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.slice(0,4).map(n=>n.target.join(' ')+' :: '+n.failureSummary.split('\n')[1])}));
  });
  fs.writeFileSync(path.join(out,'axe-'+label+'.json'),JSON.stringify(r,null,2));
  assert.deepEqual(r.map(v=>v.id+': '+v.nodes.join(' | ')),[],'axe violations on '+label);
}

let port,rooms;
// Finish the opening on the server, set both hands and make the next roll a seven.
async function skipAhead(page,srv,hand){
  const code=await page.evaluate(()=>localStorage.getItem('hx-active'));
  await stop(srv);
  const data=JSON.parse(fs.readFileSync(rooms,'utf8'));
  const room=data.rooms.find(r=>r.code===code);
  const st=E.upgrade(room.state);
  const M=require('../public/moves'),RP=require('../public/route');
  while(st.phase==='setup'){
    const p=st.current,v=E.view(st,p),T=M.targets(v,p,{},E,RP);
    assert.ok(E.act(st,p,T.kind==='setupSettlement'?{type:'setupSettlement',v:T.v[0]}:{type:'setupRoad',e:T.e[0],ship:false}).ok);
  }
  Object.assign(st,{current:0,rolled:false,pending:null});
  st.players[0].res={...st.players[0].res,...hand};
  st.players[1].res={...st.players[1].res,wood:1,brick:1,sheep:0,wheat:0,ore:0};
  st.stack=[...Array(20)].map(()=>[2,3]).concat([[3,4]]);
  room.state=st;
  fs.writeFileSync(rooms,JSON.stringify(data));
  const next=await server(port,rooms);
  await page.reload();
  await page.waitForSelector('#game:not(.hidden)');
  return next;
}

(async()=>{
  port=3400+Math.floor(Math.random()*200);
  rooms=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'hx-a11y-')),'rooms.json');
  let srv=await server(port,rooms);
  const base='http://localhost:'+port+'/';
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const pageFor=async()=>{
    const ctx=await browser.newContext({viewport:{width:1280,height:900}});
    const page=await ctx.newPage();
    page.on('pageerror',e=>log('page error:',e.message));
    current=page;
    return page;
  };
  for(const view of ['2D','3D']){
    await check(view+': keyboard-only opening and a normal turn against a bot',async()=>{
      const page=await pageFor();
      await lobby(page,base,view);
      if(view==='3D')await page.waitForSelector('.board-wrap.modelBoard',{timeout:30000});
      await placeOpening(page,{shot:'focus-setup-'+view.toLowerCase()});
      await waitKind(page,'setupSettlement');
      await checkPlayerSymbols(page);
      if(view==='3D')assert.ok(await page.locator('.board-wrap.modelBoard').isVisible());
      await placeOpening(page,{useList:true,shot:view==='2D'?'describe-board':null});
      const m=await mine(page);
      assert.equal(m.roads,2);
      await turn(page,'build-road-'+view.toLowerCase());
      await page.context().close();
    });
  }
  for(const detail of ['2','0'])await check('3D placement follows zoom at detail '+detail,async()=>{
    const page=await pageFor();
    await page.addInitScript(d=>localStorage.setItem('hexlands-detail',d),detail);
    await lobby(page,base,'3D');
    await page.waitForSelector('.board-wrap.modelBoard');
    await waitKind(page,'setupSettlement');
    await press(page,'g');
    await press(page,'ArrowRight',2);
    await press(page,'Enter');
    const panel=page.locator('#buildConfirm[open]');
    assert.equal(await page.locator('.modelQuality select').inputValue(),detail);
    const follows=async gesture=>{
      const before=await panel.boundingBox();
      await gesture();
      await page.waitForFunction(old=>{
        const r=document.querySelector('#buildConfirm').getBoundingClientRect();
        const piece=document.querySelector('.openingSpot.chosen').getBoundingClientRect();
        return (Math.abs(r.x-old.x)>1||Math.abs(r.y-old.y)>1)&&
          r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&
          (r.bottom<piece.top||r.top>piece.bottom)&&
          Math.abs(r.left+r.width/2-piece.left-piece.width/2)<2;
      },before);
    };
    await page.mouse.move(640,450);
    await follows(()=>page.mouse.wheel(0,-240));
    for(const button of ['right','left']){
      await page.mouse.move(640,450);
      await follows(async()=>{
        await page.mouse.down({button});
        await page.mouse.move(685,480);
        await page.mouse.up({button});
      });
    }
    assert.ok(await page.locator('.board-wrap.modelBoard').isVisible());
    await page.screenshot({path:path.join(out,'placement-detail-'+detail+'.png')});
    await page.context().close();
  });
  await check('Setup clicks select, replace and cancel without placing',async()=>{
    const page=await pageFor();
    await lobby(page,base,'2D');
    await waitKind(page,'setupSettlement');
    // Choose from top to bottom so the confirmation above a spot stays clear.
    const spots=await page.locator('.openingSpot').evaluateAll(nodes=>nodes.map(el=>{
      const r=el.getBoundingClientRect();
      return {y:r.top,v:el.dataset.v};
    }).sort((a,b)=>a.y-b.y));
    const pick=async spot=>{
      await page.locator(`.openingSpot[data-v="${spot.v}"] circle`).first().click();
      await page.waitForSelector('#buildConfirm[open] [data-opening]');
      assert.equal(await page.locator('.openingSpot.chosen').getAttribute('data-v'),spot.v);
      assert.equal((await info(page)).kind,'setupSettlement');
    };
    const mid=Math.floor(spots.length/2);
    await pick(spots[mid]);
    await pick(spots[mid+5]);
    await page.getByRole('button',{name:'Cancel build: Settlement'}).click();
    assert.equal(await page.locator('.openingSpot.chosen').count(),0);
    await pick(spots[mid]);
    // The HUD can cover the board edge. Click exposed space between options.
    const blank=await page.locator('#board').evaluate(board=>{
      const r=board.getBoundingClientRect();
      for(let y=r.top+r.height/2;y<r.bottom;y+=20){
        for(let x=r.left+5;x<r.right;x+=20){
          const hit=document.elementFromPoint(x,y);
          if(board.contains(hit)&&!hit.closest('[data-v],[data-e],[data-h]'))return {x,y};
        }
      }
    });
    assert.ok(blank,'exposed board background');
    await page.mouse.click(blank.x,blank.y);
    assert.equal(await page.locator('#buildConfirm[open]').count(),0);
    await page.context().close();
  });
  await check('iPad portrait: six settings tabs fit and the Controls list scrolls',async()=>{
    const ctx=await browser.newContext({viewport:{width:820,height:1180},hasTouch:true});
    const page=await ctx.newPage();current=page;
    await lobby(page,base,'2D');
    await waitKind(page,'setupSettlement');
    await press(page,'g');
    await press(page,'Enter');
    assert.equal(await page.locator('#buildConfirm [data-opening]').textContent(),'Confirm');
    assert.equal(await page.locator('#buildConfirm .buildCheck').count(),0);
    await press(page,'Escape');
    await openControls(page);
    const fit=await page.evaluate(()=>[...document.querySelectorAll('#menuTabs button')].every(b=>b.scrollWidth<=b.clientWidth+1));
    assert.ok(fit,'tab labels fit');
    await page.screenshot({path:path.join(out,'controls-tab-ipad.png')});
    await ctx.close();
  });
  await check('2D robber move by keyboard straight after rolling a seven',async()=>{
    const page=await pageFor();
    await lobby(page,base,'2D');
    await waitKind(page,'setupSettlement');
    srv=await skipAhead(page,srv,{wood:1,brick:1,sheep:1,wheat:0,ore:0});
    await page.waitForFunction(()=>/roll the dice/.test(document.getElementById('status').textContent),null,{timeout:20000});
    await page.keyboard.press('r');
    await waitKind(page,'moveRobber',20000);
    await page.waitForTimeout(600);
    const from=await page.getAttribute('[data-slide=bandit]','data-at');
    await page.keyboard.press('g');
    await page.keyboard.press('ArrowRight');
    assert.match((await info(page)).active,/^Move here: Tile /);
    await page.keyboard.press('Enter');
    await page.waitForSelector('#buildConfirm[open]');
    assert.match((await info(page)).active,/Move (bandit|pirate)/);
    await page.keyboard.press('Enter');
    await page.waitForFunction(f=>document.querySelector('[data-slide=bandit]').dataset.at!==f,from,{timeout:10000});
    await page.context().close();
  });
  await check('discard by touch on a short screen',async()=>{
    const ctx=await browser.newContext({viewport:{width:844,height:390},hasTouch:true});
    const page=current=await ctx.newPage();
    await lobby(page,base,'2D');
    await waitKind(page,'setupSettlement');
    srv=await skipAhead(page,srv,{wood:5,brick:5,sheep:5,wheat:5,ore:5});
    await page.waitForFunction(()=>/roll the dice/.test(document.getElementById('status').textContent));
    await page.keyboard.press('Space');
    const card=page.locator('#discardHand button').first();
    await card.tap();
    await page.locator('#discardPile button').first().tap();
    assert.equal(await page.locator('#discardPile button').count(),0);
    for(let i=0;i<12;i++)await card.tap();
    const confirm=page.locator('#discardPicker [data-a=discard]');
    assert.ok(await confirm.isEnabled());
    await page.screenshot({path:path.join(out,'discard-touch.png')});
    await confirm.tap();
    await waitKind(page,'moveRobber',20000);
    await ctx.close();
  });
  await check('rebind a key, reload, and the new key rolls; discard and robber by keyboard',async()=>{
    const page=await pageFor();
    await lobby(page,base,'2D');
    await waitKind(page,'setupSettlement');
    // Rebind Roll to Q in Settings, Controls.
    await openControls(page);
    await page.screenshot({path:path.join(out,'controls-tab.png')});
    await tabTo(page,()=>document.activeElement.dataset.bind==='roll');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.bindKey.capturing');
    await page.screenshot({path:path.join(out,'rebind-capture.png')});
    await page.keyboard.press('e');
    assert.match(await page.textContent('#bindStatus'),/Roll dice is now E\. End turn is now Space/);
    await tabTo(page,()=>document.activeElement.dataset.bind==='roll',3,'Shift+Tab').catch(()=>{});
    await page.locator('[data-bind=roll]').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    assert.match(await page.textContent('#bindStatus'),/cancelled/);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    assert.match(await page.textContent('#bindStatus'),/cancelled/);
    await page.locator('[data-bind=roll]').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.locator('[data-bind=roll]').focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('q');
    assert.match(await page.textContent('#bindStatus'),/Roll dice is now Q/);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.getElementById('tableMenu').open);
    // Shortcut sheet.
    await page.keyboard.press('?');
    await page.waitForSelector('#helpKeys[open]');
    assert.match(await page.textContent('#helpKeys'),/Roll dice\s*Q/);
    await page.screenshot({path:path.join(out,'cheat-sheet.png')});
    await page.keyboard.press('Escape');
    // Skip ahead: finish the opening on the server, give this seat 9 cards and stack a seven.
    // Keep a road affordable for the board tree even if the bot accepts one wood.
    srv=await skipAhead(page,srv,{wood:4,brick:2,sheep:1,wheat:1,ore:1});
    await page.waitForFunction(()=>/roll the dice/.test(document.getElementById('status').textContent),null,{timeout:20000});
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('hx-keys')).map.roll[0]),'Q');
    await page.keyboard.press('q');
    // Discard four with number keys, then Tab to Discard.
    await page.waitForSelector('#modal:not(.hidden) [data-a=discard]',{timeout:20000});
    const confirm=page.locator('#discardPicker [data-a=discard]');
    assert.ok(await confirm.isDisabled());
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#discardPile button').count(),1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#discardPile button:visible').count(),1);
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#discardPile button').count(),0);
    for(const k of ['1','1','2','3'])await page.keyboard.press(k);
    await page.keyboard.press('Shift+3');
    assert.ok(await confirm.isDisabled());
    await page.keyboard.press('4');
    assert.match(await page.textContent('#modalCard'),/Discard 4 · 4 chosen/);
    for(const [width,height] of [[390,844],[844,390],[768,1024],[1280,800]]){
      await page.setViewportSize({width,height});
      await page.screenshot({path:path.join(out,'discard-'+width+'.png')});
    }
    await page.locator('#discardPile button').last().focus();
    await tabTo(page,()=>document.activeElement.dataset.a==='discard');
    await page.keyboard.press('Enter');
    await waitKind(page,'moveRobber',20000);
    const from=await page.getAttribute('[data-slide=bandit]','data-at');
    await page.keyboard.press('g');
    await page.keyboard.press('ArrowDown');
    assert.match((await info(page)).active,/^Move here: Tile /);
    await page.screenshot({path:path.join(out,'robber-focus.png')});
    await page.keyboard.press('Enter');
    await page.waitForSelector('#buildConfirm[open]');
    await page.keyboard.press('Enter');
    await page.waitForFunction(f=>document.querySelector('[data-slide=bandit]').dataset.at!==f,from,{timeout:10000});
    if(await page.locator('#actions [data-a=steal]').count()){
      await page.keyboard.press('Shift+D');
      await tabTo(page,()=>/^Steal from/.test(document.activeElement.textContent));
      await page.keyboard.press('Enter');
    }
    await page.waitForSelector('#actions [data-a=endTurn]',{timeout:10000});
    await trade(page);
    // Detailed descriptions: the accessibility tree a screen reader gets.
    await page.evaluate(()=>{localStorage.setItem('hx-detail-desc','on');});
    await openControls(page);
    await page.getByRole('tab',{name:'Graphics'}).click();
    await axe(page,'settings-graphics');
    await page.locator('#controlsTab').click();
    await axe(page,'settings-controls');
    await page.keyboard.press('Escape');
    await page.keyboard.press('b');
    await page.keyboard.press('g');
    const tree=await page.locator('#board').ariaSnapshot();
    fs.writeFileSync(path.join(out,'board-tree-detailed.txt'),tree);
    assert.match(tree,/button "(Road|Settlement|City|Development)/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await axe(page,'table');
    await page.context().close();
  });
  await browser.close();
  await stop(srv);
  const pass=results.filter(r=>r.ok).length;
  log(pass+'/'+results.length+' browser checks passed');
  fs.writeFileSync(path.join(out,'e2e-results.json'),JSON.stringify(results,null,2));
  process.exitCode=pass===results.length?0:1;
})();
