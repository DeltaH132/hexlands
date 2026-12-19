// One cursor per table. Reconnects, chat and seat changes can resend the same log.
function tableAnnouncements(channel) {
  let sequence, roster;
  const pending=[];
  const doc=channel.ownerDocument;
  let recent='';
  function flush(){
    // A modal trade dialog makes the rest of the document inert until it closes.
    if(pending.length && !doc?.querySelector('dialog:modal')){
      // Keep messages from the same moment together so none is cut off.
      let text=(recent?recent+' ':'')+pending.splice(0).join(' ');
      // Repeat requests (such as reading the status twice) still change the region.
      if(text===channel.textContent) text+='\u00a0';
      channel.textContent=text;
      if(!recent) Promise.resolve().then(()=>{recent='';});
      recent=text;
    }
  }
  doc?.addEventListener('close',flush,true);
  const announce=(view,players)=>{
    if(!view){
      sequence=undefined;
      pending.length=0;
      const names=players?.map(p=>p.name+(p.bot?' (computer)':p.online?'':' (offline)'));
      const next=names?.join(', ');
      if(next!==roster || !players){
        roster=next;
        channel.textContent=players?(next?'Seated: '+next+'.':'No players seated.'):'';
      }
      return;
    }
    // Seed on first view or rematch. Never replay historical or private receipts.
    if(sequence==null || view.seq<sequence){
      pending.length=0;
      if(channel.textContent) channel.textContent='';
      roster=undefined;
    }else{
      for(const e of view.events){
        if(e.seq>sequence && e.announce && !e.only && !e.steal) pending.push(e.msg);
      }
      flush();
    }
    sequence=view.seq;
  };
  // A one-off message that is not in the game log, such as the idle warning. Like log messages
  // it waits while a modal dialog is open; unsay drops it if it is stale before it is spoken.
  announce.say=msg=>{ if(msg){ pending.push(msg); flush(); } };
  announce.unsay=test=>{ for(let i=pending.length;i--;) if(test(pending[i])) pending.splice(i,1); };
  return announce;
}
if(typeof module!=='undefined') module.exports=tableAnnouncements;

// Local views share mutable buildings with the engine. Retain only public
// ownership and location, and seed silently on each connection or new game.
function metropolisChanges(){
  let previous=new Map();
  return (view,continuing)=>{
    const next=new Map(),changes=[];
    if(view.ck)for(const [id,b] of Object.entries(view.buildings)){
      if(!b.metro)continue;
      const city={owner:b.owner,id:+id},old=previous.get(b.metro);
      next.set(b.metro,city);
      if(continuing&&city.owner!==old?.owner)changes.push({...city,track:b.metro,old});
    }
    previous=next;
    return changes;
  };
}
if(typeof module!=='undefined')module.exports.metropolisChanges=metropolisChanges;
