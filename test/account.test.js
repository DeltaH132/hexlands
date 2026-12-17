// Player accounts in the lobby: the Sign in with Google button, the signed-in chip, lock marks
// and sign-in that returns to the same choice. /auth/me and the socket are faked in the page;
// the real checks happen in the server in front of the game (hexlands-hatt).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const chrome=process.env.CHROME_BIN||'/usr/bin/google-chrome';
const skip=!fs.existsSync(chrome);

const ALL_MAPS=['cities','horizon','isles','passage','chase'];
const ALL_PACKS=['japan','nordic','rome','gothic','med'];
const me=extra=>({accounts:true,signInReady:true,signedIn:false,user:null,admin:false,beta:true,skus:[],
  locked:{maps:ALL_MAPS,packs:ALL_PACKS},cosmetics:null,signIn:'/auth/google/start',signOut:'/auth/logout',...extra});

// Load the lobby with a fake /auth/me (null: no account server) and run `steps` (async page
// code) once accounts are ready. Steps write their findings to window.out; returns that object.
function lobby(t,{auth,steps,session}){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hexlands-account-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const page=path.join(dir,'page');
  fs.cpSync(path.join(__dirname,'../public'),page,{recursive:true});
  fs.copyFileSync(require.resolve('../shared/engine'),path.join(page,'engine.js'));
  const file=path.join(page,'index.html');
  const fake=`<script>
    window.out={sent:[],posts:[]};
    ${session?`sessionStorage.setItem('hx-after-signin',${JSON.stringify(JSON.stringify(session))});`:''}
    const auth=${JSON.stringify(auth)};
    window.fetch=async(url,opts={})=>{
      if(url==='/auth/me') return auth?new Response(JSON.stringify(auth),{headers:{'Content-Type':'application/json'}}):new Response('Not found',{status:404});
      out.posts.push([url,opts.method,opts.body||null]);
      return new Response('{}',{headers:{'Content-Type':'application/json'}});
    };
    window.WebSocket=class{
      constructor(){this.readyState=1;queueMicrotask(()=>this.onopen())}
      send(raw){
        const m=JSON.parse(raw);out.sent.push(m);
        if(m.t==='create'&&m.mode==='sea') setTimeout(()=>this.onmessage({data:JSON.stringify({t:'error',msg:'Sign in to play Tides & Sails.',fatal:true,locked:'exp-tides-sails',signIn:true})}));
      }
      close(){}
    };
  </script>`;
  const run=`<script>
    window.account.navigate=url=>{out.navigated=url};
    window.account.ready.then(async()=>{
      const $=id=>document.getElementById(id);
      const pick=v=>{$('chart').value=v;$('chart').dispatchEvent(new Event('change'))};
      const wait=()=>new Promise(r=>setTimeout(r,50));
      try{ ${steps} }catch(e){out.error=String(e.stack||e)}
      document.body.dataset.out=JSON.stringify(out);
    });
  </script>`;
  let html=fs.readFileSync(file,'utf8');
  html=html.replace('<script src="wardrobe.js',fake+'<script src="wardrobe.js').replace('</body>',run+'</body>');
  fs.writeFileSync(file,html);
  const dom=execFileSync(chrome,['--headless','--disable-background-networking','--no-first-run','--virtual-time-budget=5000',
    '--user-data-dir='+path.join(dir,'profile'),'--dump-dom',pathToFileURL(file).href],
    {encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']});
  const raw=dom.match(/data-out="([^"]*)"/);
  assert.ok(raw,'page did not finish: '+(dom.match(/id="oopsText">([^<]*)/)?.[1]||''));
  const out=JSON.parse(raw[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'));
  assert.equal(out.error,undefined,out.error);
  return out;
}

test('without an account server nothing is locked and no sign-in shows',{skip},t=>{
  const out=lobby(t,{auth:null,steps:`
    out.hidden=$('account').hidden;
    out.locks=[...$('chart').options].filter(o=>o.textContent.includes('🔒')).length;
    pick('horizon');
    out.note=$('lockNote').hidden;
    $('createBtn').click();
    await wait();
  `});
  assert.equal(out.hidden,true);
  assert.equal(out.locks,0);
  assert.equal(out.note,true);
  assert.equal(out.sent[0].t,'create');
  assert.equal(out.sent[0].mode,'sea');
});

test('signed out: Google button, locked expansions start sign-in, Classic still creates',{skip},t=>{
  const out=lobby(t,{auth:me(),steps:`
    const b=$('account').querySelector('button.gsi');
    out.button=b&&b.textContent;
    out.logo=!!b.querySelector('svg path[fill="#4285F4"]');
    out.style=getComputedStyle(b).backgroundColor+'|'+getComputedStyle(b).borderTopColor+'|'+getComputedStyle(b).height;
    out.locked=[...$('chart').options].filter(o=>o.textContent.startsWith('🔒 ')).map(o=>o.value);
    pick('isles');
    out.note=$('lockNote').hidden?null:$('lockNote').textContent;
    $('createBtn').click();
    out.afterLocked=out.sent.length;
    out.saved=JSON.parse(sessionStorage.getItem('hx-after-signin'));
    $('localTab').click();
    $('localBtn').click();
    out.localGame=!$('game').classList.contains('hidden');
    $('onlineTab').click();
    pick('duel');
    out.noteAfter=$('lockNote').hidden;
    $('createBtn').click();
    await wait();
  `});
  assert.equal(out.button,'Sign in with Google');
  assert.equal(out.logo,true);
  assert.equal(out.style,'rgb(255, 255, 255)|rgb(116, 119, 117)|40px');
  assert.deepEqual(out.locked,ALL_MAPS);
  assert.match(out.note,/Sign in to unlock Tides & Sails\. Classic is free\.Sign in to unlock/);
  assert.equal(out.afterLocked,0,'a locked map never reaches the server');
  assert.match(out.navigated,/^\/auth\/google\/start\?return=%2F/);
  assert.equal(out.saved.chart,'isles');
  assert.equal(out.saved.tab,'onlineTab');
  assert.equal(out.localGame,false,'pass & play is locked too');
  assert.equal(out.noteAfter,true);
  assert.equal(out.sent.at(-1).t,'create');
  assert.equal(out.sent.at(-1).map,'duel');
  assert.deepEqual(out.sent.at(-1).look,{buildings:'classic',roads:'classic',ships:'classic'});
});

test('a server refusal shows the lock note with sign-in',{skip},t=>{
  const out=lobby(t,{auth:me({locked:{maps:[],packs:[]}}),steps:`
    pick('horizon');
    $('createBtn').click();
    await wait();
    out.note=$('lockNote').hidden?null:$('lockNote').textContent;
    out.msg=$('lobbyMsg').textContent;
  `});
  assert.match(out.note,/Sign in to play Tides & Sails\.Sign in to unlock/);
  assert.equal(out.msg,'Sign in to play Tides & Sails.');
});

test('signed in: chip and sign out, choices come back after sign-in, cosmetics sync',{skip},t=>{
  const look={buildings:'nordic',roads:'rome',ships:'classic'};
  const out=lobby(t,{session:{chart:'chase',tab:'onlineTab'},
    auth:me({signedIn:true,user:{name:'Ada Lovelace',email:'ada@example.com',picture:'/auth/picture'},locked:{maps:[],packs:[]},cosmetics:look}),steps:`
    out.chip=$('account').querySelector('.chip .who').textContent;
    out.img=$('account').querySelector('.chip img')?.getAttribute('src');
    out.gsi=!!$('account').querySelector('.gsi');
    out.chart=$('chart').value;
    out.session=sessionStorage.getItem('hx-after-signin');
    out.look=window.wardrobe.current;
    window.wardrobe.save({buildings:'gothic',roads:'gothic',ships:'gothic'});
    $('createBtn').click();
    await wait();
    $('account').querySelector('.signOut').onclick=null;
  `});
  assert.equal(out.chip,'Ada Lovelace');
  assert.equal(out.img,'/auth/picture');
  assert.equal(out.gsi,false);
  assert.equal(out.chart,'chase','the map chosen before sign-in is selected again');
  assert.equal(out.session,null);
  assert.deepEqual(out.look,look,'the account cosmetics win');
  assert.deepEqual(out.posts.find(p=>p[0]==='/auth/cosmetics'),['/auth/cosmetics','POST',JSON.stringify({buildings:'gothic',roads:'gothic',ships:'gothic'})]);
  assert.equal(out.sent[0].map,'chase');
});

test('the phone page never asks about accounts',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../public/account.js'),'utf8');
  assert.match(src,/const phone=\['\/play','\/play\/'\]\.includes\(location\.pathname\)/);
  assert.match(src,/account\.ready=phone\?Promise\.resolve\(state\)/);
});

test('Duel Isle hides Friendly robber and explains the bandit-free seven',{skip},t=>{
  const out=lobby(t,{auth:null,steps:`
    const shown=()=>[$('friendlyRobber'),document.querySelector('label[for="friendlyRobber"]')].map(el=>el.getClientRects().length>0);
    pick('classic');
    $('friendlyRobber').value='on';
    out.classic=shown();
    pick('duel');
    out.duel=shown();
    out.seven=$('sevenRule').textContent;
    out.knight=$('lobbyCards').textContent.includes('Take 1 random card from your opponent');
    $('createBtn').click();
    await wait();
    pick('classic');
    out.back=shown();
  `});
  assert.deepEqual(out.classic,[true,true]);
  assert.deepEqual(out.duel,[false,false]);
  assert.deepEqual(out.back,[true,true]);
  assert.match(out.seven,/more than 9 cards discards half, then the roller takes a random card from the opponent/);
  assert.equal(out.knight,true);
  const create=out.sent.find(m=>m.t==='create');
  assert.equal(create.map,'duel');
  assert.equal(create.friendlyRobber,false);
});

test('guest Join keeps the name and colour separate from host options', {skip}, t=>{
  const out=lobby(t,{auth:null,steps:`
    const shown=id=>$(id).getClientRects().length>0;
    $('nameInput').value='Mira';
    $('timedOffers').value='off';
    $('joinTab').click();
    out.join=['chart','timedOffers','createBtn','nameInput','seatColor','codeInput','joinBtn'].map(shown);
    $('seatColor').value='#2f6fd6';
    $('onlineTab').click();
    out.host=['chart','timedOffers','createBtn','seatColor','codeInput','joinBtn'].map(shown);
    out.timer=$('timedOffers').value;
    $('joinTab').click();
    $('codeInput').value='ABCD';
    $('joinBtn').click();
    await wait();
  `});
  assert.deepEqual(out.join,[false,false,false,true,true,true,true]);
  assert.deepEqual(out.host,[true,true,true,false,false,false]);
  assert.equal(out.timer,'off');
  assert.equal(out.sent[0].t,'join');
  assert.equal(out.sent[0].name,'Mira');
  assert.equal(out.sent[0].color,'#2f6fd6');
  assert.equal(out.sent[0].timedOffers,undefined);
});
