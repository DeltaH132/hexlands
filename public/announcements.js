// One cursor per table. Reconnects, chat and seat changes can resend the same log.
function tableAnnouncements(channel) {
  let sequence, roster;
  const pending=[];
  const doc=channel.ownerDocument;
  function flush(){
    // A modal trade dialog makes the rest of the document inert until it closes.
    if(pending.length && !doc?.querySelector('dialog:modal')){
      channel.textContent=pending.splice(0).join(' ');
    }
  }
  doc?.addEventListener('close',flush,true);
  return (view,players)=>{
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
}
if(typeof module!=='undefined') module.exports=tableAnnouncements;
