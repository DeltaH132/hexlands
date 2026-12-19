// Gameplay shortcuts: defaults, per-browser storage, conflicts and matching.
// Arrow keys, Enter, Escape and Tab stay fixed for focus and dialogs.
// Every printable shortcut can be switched off or remapped (WCAG 2.1.4).
(function(root){
  const ACTIONS=[
    {id:'roll',label:'Roll dice',group:'Turn',keys:['Space','R']},
    {id:'endTurn',label:'End turn',group:'Turn',keys:['Space','E']},
    {id:'build',label:'Build menu',group:'Turn',keys:['B']},
    {id:'trade',label:'Trade',group:'Turn',keys:['T']},
    {id:'cards',label:'Development cards',group:'Turn',keys:['D']},
    {id:'status',label:'Read turn status',group:'Turn',keys:['I']},
    {id:'board',label:'Go to the board',group:'Board',keys:['G']},
    {id:'describe',label:'Describe board',group:'Board',keys:['Shift+D']},
    {id:'minimap',label:'Toggle minimap',group:'View',keys:['M']},
    {id:'focusMode',label:'Focus mode',group:'View',keys:['F']},
    {id:'view',label:'Switch 2D / 3D',group:'View',keys:['V']},
    {id:'zoomIn',label:'Zoom in',group:'View',keys:['+','=']},
    {id:'zoomOut',label:'Zoom out',group:'View',keys:['-']},
    {id:'resetCamera',label:'Reset camera',group:'View',keys:['0']},
    {id:'chat',label:'Chat & dice',group:'Table',keys:['C']},
    {id:'settings',label:'Open settings',group:'Table',keys:['Escape']},
    {id:'help',label:'Keyboard shortcuts',group:'Table',keys:['?']},
    ...[1,2,3,4,5,6,7,8].map(n=>({id:'card'+n,label:'Hand card '+n+' (Shift: other side)',group:'Cards',keys:[String(n)]}))
  ];
  const FIXED=[['Arrow keys','Move between board spots, buttons and cards'],['Enter or Space','Preview, then confirm'],
    ['Escape','Cancel placement or close'],['Tab / Shift+Tab','Next or previous control']];
  const RESERVED=new Set(['Tab','Shift+Tab','Enter','Space','Escape','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
    'Home','End','PageUp','PageDown','Shift+ArrowUp','Shift+ArrowDown','Shift+ArrowLeft','Shift+ArrowRight']);
  // Browser and screen-reader commands that a page must never take over.
  const BROWSER=/^(Ctrl|Meta)\+(Shift\+)?[A-Z0-9+\-=]$|^Alt\+(Arrow|F|Home)|^F\d+$|^(Ctrl\+|Shift\+)?Insert$|^CapsLock$|^NumLock$/;
  const MODS=new Set(['Shift','Control','Alt','Meta','AltGraph','CapsLock','NumLock','ScrollLock','OS','Fn']);
  const KEY='hx-keys';

  // A stable name for a key press. Printable symbols already carry Shift, so
  // "?" and "+" are stored without it, while letters keep Shift+D.
  function combo(e){
    if(!e||MODS.has(e.key))return '';
    let k=e.key;
    if(k===' '||k==='Spacebar')k='Space';
    if(k==='Esc')k='Escape';
    const letter=/^[a-z]$/i.test(k);
    const digit=/^Digit(\d)$/.exec(e.code||'');
    // Shift+1 types "!" on most layouts; keep the digit so cards stay addressable.
    if(digit&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.shiftKey)k=digit[1];
    const printable=k.length===1;
    if(letter)k=k.toUpperCase();
    const parts=[];
    if(e.ctrlKey)parts.push('Ctrl');
    if(e.altKey)parts.push('Alt');
    if(e.metaKey)parts.push('Meta');
    if(e.shiftKey&&(!printable||letter)&&!digit)parts.push('Shift');
    parts.push(k);
    return parts.join('+');
  }
  // Letters, digits, punctuation and symbols with at most Shift count as
  // single-character shortcuts for WCAG 2.1.4.
  function single(c){
    return c==='Space'||/^(Shift\+)?[^+]$|^(Shift\+)?\+$/.test(c);
  }
  function base(c){return /^Shift\+(\d)$/.exec(c)?.[1]??c;}
  function defaults(){return Object.fromEntries(ACTIONS.map(a=>[a.id,[...a.keys]]));}
  const turn=id=>id==='roll'||id==='endTurn';
  const reserved=(id,k)=>RESERVED.has(k)&&!(turn(id)&&k==='Space')&&!(id==='settings'&&k==='Escape');
  function load(store){
    let saved=null;
    try{saved=JSON.parse(store.get(KEY)||'null');}catch{}
    const map=defaults();
    if(saved&&typeof saved.map==='object')
      for(const [id,keys] of Object.entries(saved.map))
        if(map[id]&&Array.isArray(keys)){
          // Earlier versions saved the entire map, including untouched R/E defaults.
          if(saved.v===1&&turn(id)&&keys.length===1&&keys[0]===map[id][1])continue;
          map[id]=keys.filter(k=>typeof k==='string'&&k&&!reserved(id,k));
        }
    // Preserve an existing custom F binding from before focus mode.
    if(!saved?.map?.focusMode&&check({map},'focusMode','F').conflict)map.focusMode=[];
    return {map,single:saved?.single!==false};
  }
  function save(store,prefs){
    try{store.set(KEY,JSON.stringify({v:2,map:prefs.map,single:prefs.single}));}catch{}
  }
  // Refuse fixed navigation keys and browser commands; report the action that
  // already uses the key so the menu can offer to swap.
  function check(prefs,id,c){
    if(!c)return {ok:false,reason:'Press a key'};
    if(reserved(id,c))return {ok:false,reason:c+' is kept for moving focus and dialogs'};
    if(BROWSER.test(c))return {ok:false,reason:c+' belongs to the browser or screen reader'};
    if(c==='Space')return {ok:true,conflict:null}; // Shared only by the two turn actions.
    const other=Object.entries(prefs.map).find(([k,keys])=>k!==id&&keys.includes(c));
    return {ok:true,conflict:other?other[0]:null};
  }
  // Move only the conflicting key, preserving other shortcuts.
  function assign(prefs,id,c){
    const result=check(prefs,id,c);
    if(!result.ok)return result;
    if(result.conflict)prefs.map[result.conflict]=prefs.map[result.conflict].filter(k=>k!==c);
    prefs.map[id]=[c];
    return result;
  }
  function clear(prefs,id){prefs.map[id]=[];}
  function reset(prefs){prefs.map=defaults();prefs.single=true;}
  // The action for a key press, or null. Single-character shortcuts are off
  // while typing and when switched off.
  function match(prefs,e,typing,nextTurnAction){
    const c=combo(e);
    if(!c)return null;
    if(single(c)&&(typing||!prefs.single))return null;
    if(c==='Space')return !e.repeat&&turn(nextTurnAction)&&prefs.map[nextTurnAction].includes(c)?nextTurnAction:null;
    for(const [id,keys] of Object.entries(prefs.map))if(keys.includes(c)){
      if(turn(id)&&(typing||e.repeat))return null;
      return typing&&id==='settings'?null:id;
    }
    // Shift+number reaches the same card slot with the other side.
    const b=base(c);
    if(b!==c)for(const [id,keys] of Object.entries(prefs.map))if(/^card\d$/.test(id)&&keys.includes(b))return id;
    return null;
  }
  function label(c){
    return c.replace('Ctrl','Ctrl').replace('Meta','⌘').replace(/Arrow(Up|Down|Left|Right)/,'$1 arrow');
  }
  const api={ACTIONS,FIXED,RESERVED,KEY,combo,single,defaults,load,save,check,assign,clear,reset,match,label};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.Keybinds=api;
})(typeof window!=='undefined'?window:this);
