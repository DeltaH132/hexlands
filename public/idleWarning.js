// Idle warning (WCAG 2.2.1 Timing Adjustable). The server warns every screen in a room ten
// minutes before it closes an idle room (see shared/idle.js) and says when it clears. This
// shows a non-blocking Berry banner with a live mm:ss countdown and a Stay button.
// It moves focus to Stay unless the person is typing, announces once on arrival and once at
// one minute through the table announcer, and ignores Escape (only Stay or playing clears it).
(function(){
  const TYPING='input:not([type=button],[type=submit],[type=checkbox],[type=radio],[type=range],[type=color],[type=reset]),textarea,select,[contenteditable]:not([contenteditable=false])';
  const clock=ms=>{
    const s=Math.max(0,Math.ceil(ms/1000));
    return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
  };
  const spoken=ms=>{
    const min=Math.max(1,Math.round(ms/60000));
    return 'Room closes in '+(min===1?'1 minute':min+' minutes')+' due to inactivity. Press Stay to keep playing.';
  };
  function create({doc=document,send,say,unsay,now=()=>Date.now()}={}){
    let box=null, until=0, timer=null, lastMinute=false, before=null;
    function build(){
      box=doc.createElement('section');
      box.className='idleWarn';
      box.id='idleWarn';
      box.hidden=true;
      box.setAttribute('role','alertdialog');
      box.setAttribute('aria-modal','false');
      box.setAttribute('aria-labelledby','idleWarnTitle');
      box.setAttribute('aria-describedby','idleWarnText');
      box.innerHTML='<div class="idleWarnText"><h2 id="idleWarnTitle">Still playing?</h2>'+
        '<p id="idleWarnText">This room closes in <span class="idleWarnTime" role="timer">10:00</span> because nobody has played.</p>'+
        '<p class="idleWarnHint" hidden>Escape does not close this. Press Stay to keep the room open.</p></div>'+
        '<button type="button" class="idleWarnStay">Stay</button>';
      box.querySelector('.idleWarnStay').addEventListener('click',stay);
      box.addEventListener('keydown',e=>{
        if(e.key!=='Escape') return;
        // Never dismissed silently: say why it stays instead.
        e.preventDefault(); e.stopPropagation();
        box.querySelector('.idleWarnHint').hidden=false;
      });
      return box;
    }
    // A modal dialog makes the rest of the page inert, so the banner goes inside it while open.
    function place(){
      const host=doc.querySelector('dialog:modal')||doc.querySelector('main')||doc.body;
      if(box.parentNode!==host) host.append(box);
    }
    function tick(){
      const left=until-now();
      box.querySelector('.idleWarnTime').textContent=clock(left);
      if(left<=60000 && !lastMinute){ lastMinute=true; say?.(spoken(60000)); }
      if(left<=0) box.querySelector('#idleWarnText').firstChild.textContent='This room is closing… ';
      place();
    }
    function show(ms){
      if(!box) build();
      const fresh=box.hidden;
      until=now()+ms;
      lastMinute=ms<=60000;
      box.querySelector('#idleWarnText').firstChild.textContent='This room closes in ';
      box.querySelector('.idleWarnHint').hidden=true;
      place();
      box.hidden=false;
      tick();
      clearInterval(timer);
      timer=setInterval(tick,250);
      if(!fresh) return;
      say?.(spoken(ms));
      const active=doc.activeElement;
      before=active;
      // Someone mid-typing keeps their place; the announcement tells them.
      if(!(active && active.matches?.(TYPING))) box.querySelector('.idleWarnStay').focus({preventScroll:true});
    }
    function hide(){
      clearInterval(timer); timer=null;
      // Not yet spoken (a modal dialog was open): no longer true, so never say it.
      unsay?.(msg=>/^Room closes in /.test(msg));
      if(!box || box.hidden) return;
      const had=box.contains(doc.activeElement);
      box.hidden=true;
      if(had && before?.isConnected && before!==doc.body) before.focus?.({preventScroll:true});
      before=null;
    }
    function stay(){ send?.(); hide(); }
    return {
      update(m){ if(m && m.closesAt!=null && Number.isFinite(m.ms)) show(m.ms); else hide(); },
      hide,
      get open(){ return !!box && !box.hidden; },
      get element(){ return box; },
    };
  }
  const api={create,clock,spoken};
  if(typeof module!=='undefined') module.exports=api;
  if(typeof window!=='undefined') window.IdleWarning=api;
})();
