// Player accounts, when the server in front of the game offers them (GET /auth/me answers JSON
// with accounts:true). Run on its own, the game has no accounts and nothing is locked.
// The server decides what is locked and enforces it; this file only shows it: the Sign in with
// Google button, the signed-in chip, lock marks on maps and cosmetic sets, and sign-in that
// comes back to the same choice.
(function(){
  const phone=['/play','/play/'].includes(location.pathname);
  const AFTER='hx-after-signin';
  const state={enabled:false,signedIn:false,ready:false,user:null,locked:{maps:[],packs:[]},signIn:'/auth/google/start',signOut:'/auth/logout'};
  const $=id=>document.getElementById(id);
  const session={
    get(){try{return JSON.parse(sessionStorage.getItem(AFTER))}catch{return null}},
    set(v){try{sessionStorage.setItem(AFTER,JSON.stringify(v))}catch{}},
    clear(){try{sessionStorage.removeItem(AFTER)}catch{}}
  };
  const GOOGLE_G='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">'+
    '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'+
    '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'+
    '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'+
    '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
  const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

  // The choices to restore after sign-in: the selected map, the lobby tab, an open collection.
  function intent(extra){
    const tab=['onlineTab','joinTab','localTab','tvTab'].find(id=>$(id)?.getAttribute('aria-checked')==='true');
    return {chart:$('chart')?.value,tab,...extra};
  }
  const account=window.account={
    state,
    mapLocked:key=>state.enabled&&state.locked.maps.includes(key),
    packLocked:id=>state.enabled&&state.locked.packs.includes(id),
    // Before starting a game on a map: true to go ahead. A locked map starts sign-in instead
    // (or explains, when already signed in) and returns false.
    allowMap(key){
      if(!account.mapLocked(key))return true;
      if(state.signedIn)note(lockText(key));
      else account.signIn();
      return false;
    },
    signIn(extra){
      session.set(intent(extra));
      account.navigate(state.signIn+'?return='+encodeURIComponent(location.pathname+location.search));
    },
    async signOut(){
      try{await fetch(state.signOut,{method:'POST',credentials:'same-origin'})}catch{}
      location.reload();
    },
    // The server refused something as locked (an error carrying `locked`).
    refused(m){note(m.msg,!!m.signIn)},
    navigate:url=>location.assign(url),
    ready:null
  };

  function lockText(key){
    const option=[...($('chart')?.options||[])].find(o=>o.value===key);
    const name=option?.parentElement?.label||option?.dataset.name||'This map';
    return state.signedIn?name+' is not unlocked on this account.':'Sign in to unlock '+name+'. Classic is free.';
  }
  function note(text,offerSignIn=!state.signedIn){
    const box=$('lockNote');
    if(!box)return;
    box.hidden=!text;
    box.replaceChildren();
    if(!text)return;
    const p=document.createElement('span');
    p.textContent='🔒 '+text;
    box.append(p);
    if(offerSignIn&&state.signInReady){
      const b=document.createElement('button');
      b.type='button';b.className='unlock';b.textContent='Sign in to unlock';
      b.onclick=()=>account.signIn();
      box.append(b);
    }
  }
  function markMaps(){
    const chart=$('chart');
    if(!chart)return;
    for(const o of chart.options){
      if(!o.dataset.name)o.dataset.name=o.textContent;
      o.textContent=(account.mapLocked(o.value)?'🔒 ':'')+o.dataset.name;
    }
    note(account.mapLocked(chart.value)?lockText(chart.value):'');
  }
  function render(){
    const box=$('account');
    if(!box)return;
    box.hidden=false;
    if(state.signedIn){
      const u=state.user;
      box.innerHTML='<span class="chip" title="Signed in as '+esc(u.email||u.name)+(state.admin?' (owner)':'')+'">'+(u.picture?'<img src="'+esc(u.picture)+'" alt="" width="28" height="28" referrerpolicy="no-referrer">':
        '<span class="initial" aria-hidden="true">'+esc((u.name||u.email||'?').trim()[0]||'?').toUpperCase()+'</span>')+
        '<span class="who"><b>'+esc(u.name||u.email)+'</b></span>'+
        '<button type="button" class="signOut">Sign out</button></span>';
      box.querySelector('.signOut').onclick=()=>account.signOut();
      const img=box.querySelector('img');
      if(img)img.onerror=()=>img.remove();
    }else if(state.signInReady){
      box.innerHTML='<button type="button" class="gsi">'+GOOGLE_G+'<span>Sign in with Google</span></button>'+
        '<small class="why">Classic is free. Sign in to unlock expansions and cosmetics.</small>';
      box.querySelector('.gsi').onclick=()=>account.signIn();
    }else box.hidden=true;
  }
  // Cosmetics: the account's choice wins once signed in, and changes are saved to it.
  function cosmetics(me){
    const w=window.wardrobe;
    if(!w)return;
    const save=w.save.bind(w);
    w.save=function(value){
      const ok=save(value);
      if(state.signedIn)fetch('/auth/cosmetics',{method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(w.current)}).catch(()=>{});
      return ok;
    };
    if(me.signedIn&&me.cosmetics)save(me.cosmetics);
    // Locked sets show as Classic here too, as they will for everyone else.
    w.current=Object.fromEntries(Object.entries(w.current).map(([k,id])=>[k,account.packLocked(id)?'classic':id]));
  }
  function restore(){
    const want=session.get();
    if(!want)return;
    session.clear();
    if(want.tab&&$(want.tab))$(want.tab).click();
    const chart=$('chart');
    if(want.chart&&chart&&[...chart.options].some(o=>o.value===want.chart)){
      chart.value=want.chart;
      chart.onchange?.();
      markMaps();
    }
    if(want.collection&&state.signedIn)$('collection')?.click();
  }

  const domReady=new Promise(r=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',r,{once:true}):r());
  account.ready=phone?Promise.resolve(state):(async()=>{
    let me=null;
    try{
      const res=await fetch('/auth/me',{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
      if(res.ok&&/json/.test(res.headers.get('content-type')||''))me=await res.json();
    }catch{}
    if(me&&me.accounts===true){
      Object.assign(state,{enabled:true,signedIn:!!me.signedIn,user:me.user||null,admin:!!me.admin,signInReady:me.signInReady!==false,
        locked:{maps:me.locked?.maps||[],packs:me.locked?.packs||[]},signIn:me.signIn||state.signIn,signOut:me.signOut||state.signOut});
    }
    await domReady;
    if(state.enabled){
      cosmetics(me);
      render();
      markMaps();
      $('chart')?.addEventListener('change',()=>markMaps());
      restore();
    }
    state.ready=true;
    return state;
  })();
})();
