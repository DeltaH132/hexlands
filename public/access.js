// Keyboard shortcuts, the Controls settings tab, the shortcut sheet, the
// "Describe board" list and arrow keys inside toolbars and the hand.
// client.js passes in the few game hooks this needs; everything else works
// through the same buttons a pointer uses.
(function(){
  const K=window.Keybinds;
  if(!K)return;
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
  let hooks=null, prefs=null, store=null, capture=null;

  const typing=el=>!!el&&(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)&&
    !/^(checkbox|radio|button|submit|range|reset)$/.test(el.type||''));
  const usable=el=>el&&!el.disabled&&!el.hidden&&el.offsetParent!==null&&!el.closest('[hidden],[inert]');
  const click=sel=>{
    const el=typeof sel==='string'?document.querySelector(sel):sel;
    if(!usable(el))return false;
    if(el.id==='mapToggle')hooks.openPanel('players');
    el.click();
    return true;
  };
  function say(msg){hooks?.say(msg);}
  const keyText=id=>(prefs.map[id]||[]).map(K.label).join(' or ')||'Not set';

  // ---------- shortcut actions ----------
  const resources=()=>hooks?.resources()||[];
  function card(n,shift){
    const r=resources()[n-1];
    if(!r)return false;
    const modal=$('modalCard');
    if(!$('modal').classList.contains('hidden')){
      return click(modal.querySelector(`[data-a=dstep][data-r="${r}"][data-d="${shift?-1:1}"]`))||
        click(modal.querySelector(`[data-pick="${r}"]`));
    }
    if($('market').open){
      const b=$('market').querySelector(`[data-key="${shift?'get':'give'}${r}"]`)||
        $('market').querySelector(`[data-side="${shift?'get':'give'}"][data-r="${r}"][data-d="1"]`);
      if(b&&!b.disabled){b.click();return true;}
      return false;
    }
    const el=$('hand').querySelectorAll('.card')[n-1];
    if(el){
      hooks.openPanel('actions');
      el.focus();return true;
    }
    return false;
  }
  const actions={
    roll:()=>click('#rollPrompt:not([hidden]) [data-a=roll]')||click('#actions [data-a=roll]')||say('You cannot roll now.'),
    endTurn:()=>click('#actions [data-a=endTurn]')||click('#actions [data-a=endRoadBuilding]')||say('You cannot end your turn now.'),
    build:()=>click('#buildBtn')||say('Building is not available now.'),
    trade:()=>click('#tradeBox [data-a=market]')||say('Trading is not available now.'),
    cards:()=>click('#devBtn')||say('Cards are not available now.'),
    status:()=>say(hooks?.status()||''),
    board:()=>hooks?.focusBoard(),
    describe:()=>describe(),
    minimap:()=>click('#mapToggle')||say('The minimap is not shown.'),
    view:()=>click('#boardCamera .switchView'),
    zoomIn:()=>click('#boardCamera [aria-label="Zoom in"]')||say('Zoom is available on the 3D board.'),
    zoomOut:()=>click('#boardCamera [aria-label="Zoom out"]')||say('Zoom is available on the 3D board.'),
    resetCamera:()=>click('#boardCamera [aria-label="Reset camera"]')||say('The camera is available on the 3D board.'),
    chat:()=>{
      if(!click('#historyBtn'))return;
      const input=$('chatInput');
      if(input&&!input.closest('.hidden'))setTimeout(()=>input.focus(),0);
    },
    help:()=>showHelp()
  };
  let spaceReadyAt=0;
  function rolled(){spaceReadyAt=performance.now()+500;}
  function spaceAction(target){
    if(performance.now()<spaceReadyAt||target.closest(
      'button,input,textarea,select,summary,a[href],audio,video,[tabindex],[role=button],[role=checkbox],[role=switch],[role=radio]'
    ))return null;
    if(usable(document.querySelector('#rollPrompt:not([hidden]) [data-a=roll]'))||
       usable(document.querySelector('#actions [data-a=roll]')))return 'roll';
    // Done during road building is not End turn.
    return usable(document.querySelector('#actions [data-a=endTurn]'))?'endTurn':null;
  }
  function onKey(e){
    if(capture||e.defaultPrevented||e.isComposing)return;
    const target=e.target;
    const next=K.combo(e)==='Space'?spaceAction(target):null;
    const id=K.match(prefs,e,typing(target),next);
    if(!id)return;
    // client.js consumes Escape for cancellable selections before this listener.
    // Leave native dialog dismissal and focus restoration to the browser.
    if(id==='settings'){
      if(e.repeat||document.querySelector('dialog[open]')||!$('modal').classList.contains('hidden'))return;
      if(click('[data-popup="tableMenu"]'))e.preventDefault();
      return;
    }
    if($('game').classList.contains('hidden'))return;
    if((id==='roll'||id==='endTurn')&&document.querySelector(
      'dialog[open],.modal:not(.hidden),#knightPop,#tableDrawer[data-panel]:not([data-panel=""]),[role=menu]:not([hidden])'
    ))return;
    // A modal dialog keeps its own keys, except shortcuts that act inside it.
    const modal=document.querySelector('dialog:modal');
    const inside=/^card\d$/.test(id)||id==='help'&&!modal;
    if(modal&&!inside&&!(modal.id==='market'&&/^card/.test(id)))return;
    if($('game').inert&&!/^card/.test(id))return;
    if(/^card\d$/.test(id)){
      if(!card(+id.slice(4),e.shiftKey))return;
    }else if(id==='reveal'){
      if(e.repeat)return;
      const eye=$('revealEye');
      eye.reveal?.(true);
      function release(up){
        if(up.type==='keyup'&&up.code!==e.code)return;
        eye.reveal?.(false);
        window.removeEventListener('keyup',release);
        window.removeEventListener('blur',release);
      }
      window.addEventListener('keyup',release);
      window.addEventListener('blur',release);
    }else actions[id]?.();
    e.preventDefault();
  }

  // ---------- arrow keys in toolbars, hand and button rows ----------
  const GROUPS='#tools,#dock,#actions,#buildPanel,#buildBox,#devBox,#modalCard .row,#modalCard .stepgrid,.victoryActions,#tradeActions,#tradeBar,#routePick,.ck-actions,.respick,#reactionBar,#helpKeys .keyActions,#describeList .spots';
  function arrows(e){
    if(!/^Arrow(Left|Right|Up|Down)$/.test(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
    const t=e.target;
    if(typing(t)||t.closest('.segments,[role=tablist],[role=radiogroup],#board,select'))return;
    const hand=t.closest('#hand');
    if(hand&&t.classList.contains('card')){
      const list=[...hand.querySelectorAll('.card')];
      const i=list.indexOf(t);
      const step=/Left|Up/.test(e.key)?-1:1;
      const next=list[(i+step+list.length)%list.length];
      e.preventDefault();
      rove(list,next);
      return;
    }
    const group=t.closest(GROUPS);
    if(!group||!t.matches('button,[tabindex]'))return;
    const list=[...group.querySelectorAll('button,[tabindex]:not([tabindex="-1"])')].filter(el=>usable(el)&&el.closest(GROUPS)===group);
    const i=list.indexOf(t);
    if(i<0||list.length<2)return;
    const step=/Left|Up/.test(e.key)?-1:1;
    e.preventDefault();
    list[(i+step+list.length)%list.length].focus();
  }
  // The hand is one Tab stop; arrow keys move between cards.
  function rove(list,next){
    for(const el of list)el.tabIndex=el===next?0:-1;
    next?.focus();
  }
  function handCards(){
    const list=[...$('hand').querySelectorAll('.card')];
    if(!list.length)return;
    const current=list.find(el=>el.tabIndex===0)||list[0];
    const counts=hooks?.hand()||{};
    // While trading, each card holds its own Give button instead.
    if($('market').contains($('hand'))){
      for(const el of list){el.removeAttribute('tabindex');el.removeAttribute('role');el.removeAttribute('aria-label');}
      return;
    }
    for(const el of list){
      const r=[...el.classList].find(c=>c in counts);
      el.setAttribute('role','img');
      if(r){
        const n=counts[r];
        el.setAttribute('aria-label',(r[0].toUpperCase()+r.slice(1))+', '+n+(n===1?' card':' cards'));
      }
      el.tabIndex=el===current?0:-1;
    }
    $('hand').setAttribute('role','group');
  }

  // ---------- dialogs ----------
  function dialog(id,title){
    let d=$(id);
    if(d)return d;
    d=document.createElement('dialog');
    d.id=id;
    d.setAttribute('aria-labelledby',id+'Title');
    d.innerHTML=`<div class="row"><h2 id="${id}Title" class="grow">${title}</h2><button data-close aria-label="Close ${title.toLowerCase()}">✕</button></div><div class="body"></div>`;
    d.addEventListener('click',e=>{
      if(e.target.closest('[data-close]'))d.close();
      else if(e.target===d){
        const r=d.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
      }
    });
    document.body.append(d);
    return d;
  }
  function sheet(){
    const groups=new Map();
    for(const a of K.ACTIONS){
      if(!groups.has(a.group))groups.set(a.group,[]);
      groups.get(a.group).push(a);
    }
    return [...groups].map(([g,list])=>`<h3>${g}</h3><table><tbody>${list.map(a=>
      `<tr><th scope="row">${esc(a.label)}</th><td>${(prefs.map[a.id]||[]).map(k=>'<kbd>'+esc(K.label(k))+'</kbd>').join(' ')||'<em>Not set</em>'}</td></tr>`).join('')}</tbody></table>`).join('')+
      `<h3>Always</h3><table><tbody>${K.FIXED.map(([k,v])=>`<tr><th scope="row">${esc(v)}</th><td><kbd>${esc(k)}</kbd></td></tr>`).join('')}</tbody></table>`;
  }
  function showHelp(){
    const d=dialog('helpKeys','Keyboard shortcuts');
    d.querySelector('.body').innerHTML=(prefs.single?'':'<p class="note">Single-key shortcuts are off. Turn them on in Settings, Controls.</p>')+
      sheet()+'<div class="keyActions"><button type="button" data-open-controls>Change shortcuts</button></div>';
    d.querySelector('[data-open-controls]').onclick=()=>{d.close();openControls();};
    if(!d.open)d.showModal();
  }
  function openControls(){
    document.querySelector('[data-popup="tableMenu"]')?.click();
    const tab=$('controlsTab');
    if(tab){tab.click();tab.focus();}
  }
  function describe(listOnly=false){
    const data=hooks?.describe();
    if(!data)return;
    const d=dialog('describeBoard','Board description');
    d.classList.add('describeBoard');
    const {summary,options}=data;
    const spots=(list)=>list.length?`<ul class="spots">${list.map(o=>`<li><button type="button" data-target="${o.id}">${esc(o.text)}</button></li>`).join('')}</ul>`:'';
    const title=listOnly?'Choose a move':'Board description';
    d.querySelector('h2').textContent=title;
    d.querySelector('[data-close]').setAttribute('aria-label','Close '+title.toLowerCase());
    d.querySelector('.body').innerHTML=listOnly?
      `<div id="describeList"><h3>Legal moves (${options.length})</h3>${spots(options)}</div>`:
      `<div id="describeList">
      <h3>Summary</h3><ul>${summary.lines.map(l=>'<li>'+esc(l)+'</li>').join('')}</ul>
      ${options.length?`<h3>Your choices (${options.length})</h3><p class="note">Choose a spot to preview it on the board, then confirm.</p>`:'<p class="note">You have nothing to place right now.</p>'}
      ${spots(options.filter(o=>o.type==='p'))}
      <h3>Tiles</h3>${summary.groups.map(g=>`<section><h4>${esc(g.name)} (${g.tiles.length})</h4><ul>${g.tiles.map(t=>
        `<li>${esc(t.text)}${spots(t.spots)}</li>`).join('')}</ul></section>`).join('')}
      <h3>Harbours</h3><p>${esc(summary.ports.join(', ')||'None')}</p></div>`;
    d.querySelector('.body').onclick=e=>{
      const b=e.target.closest('[data-target]');
      if(!b)return;
      d.close();
      hooks.choose(b.dataset.target);
    };
    if(!d.open)d.showModal();
    d.querySelector('h3')?.setAttribute('tabindex','-1');
    d.querySelector('h3')?.focus();
  }

  // ---------- Controls settings tab ----------
  function renderControls(){
    const panel=$('controlsPanel');
    if(!panel)return;
    const groups=new Map();
    for(const a of K.ACTIONS){
      if(!groups.has(a.group))groups.set(a.group,[]);
      groups.get(a.group).push(a);
    }
    panel.innerHTML=`<label class="sound"><input id="singleKeys" type="checkbox" ${prefs.single?'checked':''}> Single-key shortcuts</label>
      <p class="note" id="singleNote">Letter, number, symbol and Space shortcuts. Turn off if they clash with speech input or your screen reader. Keys with Ctrl or Alt still work.</p>
      <p id="bindStatus" role="status" class="note"></p>
      ${[...groups].map(([g,list])=>`<h3>${g}</h3><ul class="bindings">${list.map(a=>`<li><span id="bind-${a.id}">${esc(a.label)}</span>
        <button type="button" class="bindKey" data-bind="${a.id}" aria-describedby="bind-${a.id}" aria-label="${esc(a.label)}: ${esc(keyText(a.id))}. Change">${esc(keyText(a.id))}</button>
        ${(prefs.map[a.id]||[]).length?`<button type="button" class="bindClear" data-unbind="${a.id}" aria-label="Clear ${esc(a.label)}">✕</button>`:''}</li>`).join('')}</ul>`).join('')}
      <div class="keyActions"><button type="button" id="resetKeys">Reset to defaults</button><button type="button" id="showKeys">Show shortcut sheet</button></div>`;
    $('singleKeys').onchange=e=>{prefs.single=e.target.checked;K.save(store,prefs);status(prefs.single?'Single-key shortcuts on.':'Single-key shortcuts off.');};
    $('resetKeys').onclick=()=>{K.reset(prefs);K.save(store,prefs);renderControls();status('Shortcuts reset to defaults.');$('resetKeys').focus();};
    $('showKeys').onclick=()=>{$('tableMenu').close();showHelp();};
  }
  function status(msg){const el=$('bindStatus');if(el)el.textContent=msg;}
  function beginCapture(button){
    const id=button.dataset.bind;
    const label=K.ACTIONS.find(a=>a.id===id).label;
    capture={id,button};
    button.classList.add('capturing');
    button.textContent='Press a key…';
    button.setAttribute('aria-label',label+': press the new key, or Escape to cancel');
    status('Press the new key for '+label+'. Escape cancels.');
  }
  function endCapture(msg){
    const id=capture?.id;
    capture=null;
    renderControls();
    if(msg)status(msg);
    $('controlsPanel').querySelector(`[data-bind="${id}"]`)?.focus();
  }
  function captureKey(e){
    if(!capture)return;
    if(['Shift','Control','Alt','Meta','AltGraph'].includes(e.key))return;
    e.preventDefault();
    e.stopPropagation();
    if(e.key==='Escape'&&!e.shiftKey&&!e.ctrlKey&&!e.altKey)return endCapture('Change cancelled.');
    if(e.key==='Tab')return endCapture('Change cancelled.');
    const c=K.combo(e);
    const label=K.ACTIONS.find(a=>a.id===capture.id).label;
    const result=K.assign(prefs,capture.id,c);
    if(!result.ok){status(result.reason+'. Try another key, or Escape to cancel.');return;}
    K.save(store,prefs);
    const moved=result.conflict&&K.ACTIONS.find(a=>a.id===result.conflict).label;
    endCapture(label+' is now '+K.label(c)+'.'+(moved?' '+moved+' is now '+keyText(result.conflict)+'.':''));
  }

  function init(h){
    hooks=h;
    store=h.store;
    prefs=K.load(store);
    renderControls();
    $('controlsPanel')?.addEventListener('click',e=>{
      const b=e.target.closest('[data-bind]');
      if(b){if(capture)endCapture();beginCapture($('controlsPanel').querySelector(`[data-bind="${b.dataset.bind}"]`));return;}
      const u=e.target.closest('[data-unbind]');
      if(u){
        K.clear(prefs,u.dataset.unbind);K.save(store,prefs);
        const id=u.dataset.unbind;
        renderControls();
        status(K.ACTIONS.find(a=>a.id===id).label+' has no key.');
        $('controlsPanel').querySelector(`[data-bind="${id}"]`)?.focus();
      }
    });
    // Capture first, so a rebind never also triggers the old action or closes the menu.
    window.addEventListener('keydown',captureKey,true);
    $('tableMenu')?.addEventListener('close',()=>{if(capture)endCapture();});
    document.addEventListener('keydown',onKey);
    document.addEventListener('keydown',arrows);
    $('hand').addEventListener('focusin',e=>{
      if(e.target.classList.contains('card'))rove([...$('hand').querySelectorAll('.card')],e.target);
    });
    return {rolled,update:handCards,describe,showHelp,prefs:()=>prefs,keyText};
  }
  window.HexAccess={init};
})();
