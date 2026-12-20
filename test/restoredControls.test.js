// Exercise the actual page in Chrome when available, without a browser library,
// a network connection or access to the browser's normal profile.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const E=require('../shared/engine');
const chrome=process.env.CHROME_BIN||'/usr/bin/google-chrome';

test('a restored city game keeps the dock and hand through optional startup and roll failures',
  {skip:!fs.existsSync(chrome)},t=>{
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hexlands-browser-'));
    t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
    const page=path.join(dir,'page');
    fs.cpSync(path.join(__dirname,'../public'),page,{recursive:true});
    fs.copyFileSync(require.resolve('../shared/engine'),path.join(page,'engine.js'));
    fs.unlinkSync(path.join(page,'tableExtras.js'));
    const s=E.createGame(['Red','Blue'],{mode:'cities'});
    while(s.phase==='setup'){
      const p=E.actor(s);
      assert.ok(E.act(s,p,{type:'setupSettlement',v:E.legalSettlements(s,p,true)[0]}).ok);
      assert.ok(E.act(s,p,{type:'setupRoad',e:E.legalRoads(s,p)[0]}).ok);
    }
    const restored=E.upgrade(JSON.parse(JSON.stringify(s)));
    const waiting=E.view({...restored,current:1-s.current},s.current);
    const before=E.view(restored,s.current);
    Object.assign(restored,{rolled:true,dice:[2,3],seq:s.seq+1});
    restored.ck.event='Ship';
    const after=E.view(restored,s.current);
    const file=path.join(page,'index.html');
    const fixture=`<script>
      localStorage.setItem('hx-active','TEST');
      localStorage.setItem('hx-token-TEST','fixture');
      document.getElementById('oopsReload').remove();
      document.getElementById('tracksTabs').remove();
      window.WebSocket=class {
        constructor(){this.readyState=1;queueMicrotask(()=>this.onopen())}
        send(raw){
          const m=JSON.parse(raw);
          const deliver=data=>this.onmessage({data:JSON.stringify(data)});
          const room=view=>deliver({t:'room',code:'TEST',players:[],you:0,view});
          if(m.t==='join'){
            deliver({t:'joined',you:0,code:'TEST',token:'fixture'});
            const toggle=document.getElementById('costToggle');
            const city=document.getElementById('cityToggle');
            const rows=document.getElementById('costRows');
            const waiting=${JSON.stringify(waiting)};
            room(waiting);
            if(innerWidth<=820){
              const button=document.getElementById('priceButton');
              const prices=document.getElementById('prices');
              button.click();
              const open=toggle.hidden && rows.hidden && prices.matches(':popover-open') &&
                prices.querySelectorAll('[role=img]').length>=4 && !prices.querySelector('button');
              room({...waiting,pending:{type:'robber'},seq:waiting.seq+1});
              if(open && button.hidden && !prices.matches(':popover-open'))
                document.body.dataset.mobileReference='yes';
              return;
            }
            if(rows.hidden)toggle.click();
            const buttons=[...rows.querySelectorAll('button')];
            const safe=buttons.length>=4 && buttons.every(b=>b.disabled &&
              b.getAttribute('aria-label').includes('Not your turn') && !b.matches('[data-a],[data-order],[data-popup]'));
            buttons.forEach(b=>b.click());
            const cityState=city.getAttribute('aria-expanded');
            toggle.click();
            room(waiting);
            const folded=rows.hidden && toggle.getAttribute('aria-expanded')==='false' &&
              !city.hidden && cityState===city.getAttribute('aria-expanded');
            room(${JSON.stringify(before)});
            if(safe && folded && toggle.hidden && city.hidden && !document.getElementById('buildBtn').hidden)
              document.body.dataset.reference='yes';
            document.getElementById('throw').replaceChildren=()=>{throw Error('cleanup')};
            HTMLDialogElement.prototype.close=()=>{throw Error('setup')};
            document.querySelector('#actions [data-a=roll]').click();
          }
          if(m.t==='act' && m.action.type==='roll'){
            room(${JSON.stringify(after)});
            if(!document.getElementById('game').inert && document.querySelector('#actions [data-a=endTurn]') &&
               document.querySelectorAll('#hand .card').length===8) document.body.dataset.recovered='yes';
          }
        }
      };
    </script>`;
    fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('<script src="client.js',fixture+'<script src="client.js'));
    const capture=size=>execFileSync(chrome,['--headless','--window-size='+size,'--disable-background-networking','--no-first-run',
      '--user-data-dir='+path.join(dir,'profile'),'--dump-dom',pathToFileURL(file).href],
      {encoding:'utf8',timeout:20000,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe']});
    const dom=capture('1280,900');
    assert.ok(capture('390,844').includes('data-mobile-reference="yes"'),'Mobile recipes close for the bandit');
    assert.ok(dom.includes('data-reference="yes"'),'Off-turn costs are read-only and fold independently');
    assert.ok(dom.includes('data-recovered="yes"'),dom.match(/id="oopsText">([^<]*)/)?.[1]);
  });
