const E = require('../engine');
const {step} = require('./bot');

// A bot throw takes 1030 + 950 ms, then production cards fly for about
// 1.8 s. A human roll keeps its longer overlay before bot discards.
const delays = {setup: 1300, beforeRoll: 1650, afterRoll: 3900, afterSteal: 3000, action: 1250};

// A seat the computer plays: a bot, or a person's seat a stand-in bot holds while they are away.
const brain = p => p?.bot || p?.standIn;

function nextBot({state:s,players}) {
  if (!s || s.phase === 'over') return;
  const pending = s.trade?.pending ?? (s.pending?.type === 'discard'
    ? Object.keys(s.pending.need).map(Number) : [E.actor(s)]);
  const responder=pending.find(i => brain(players[i]));
  if (responder!=null) return responder;
  const t=s.trade;
  if (t && brain(players[t.from]) && Object.values(t.responses).some(r=>['accepted','countered'].includes(r.status)))
    return t.from;
}

function delayFor(room, lastAction) {
  if (room.players.every(p=>p.bot)) return 0;
  const s = room.state;
  if (s.partner) return 70;
  if (s.phase === 'setup') return delays.setup;
  // A moveRobber with one victim steals immediately. With several victims
  // the steal happens in a separate action. Only pause for an actual card.
  if (s.log.some(e=>e.seq===s.seq && e.steal && brain(room.players[e.steal.to])))
    return delays.afterSteal;
  if (lastAction === 'roll') return delays.afterRoll;
  if (!s.rolled && !s.pending && !s.trade) return delays.beforeRoll;
  return delays.action;
}

// Queue one wake-up, never a precomputed move. Chat and rejoin broadcasts
// keep the deadline; an offer withdrawal cancels an obsolete response.
function scheduler(rooms, broadcast, clock=globalThis) {
  return function schedule(room, lastAction) {
    // TV offers and bot-originated offers to humans expire. Rejoins and messages
    // must not renew the deadline or cancel a deal after the last reply.
    const t=room.state?.trade;
    const timed=room.timedOffers!==false && t && (room.tv || brain(room.players[t.from])) && t.pending.some(i=>!brain(room.players[i]));
    if (room.expiry && (!timed || room.expiry.trade!==t)) {
      clock.clearTimeout(room.expiry.timer);
      room.expiry=null;
    }
    if (timed && !room.expiry) {
      const ms=25000;
      const timer=clock.setTimeout(()=>{
        if (rooms.get(room.code)!==room || room.state?.trade!==t || room.expiry?.timer!==timer) return;
        room.expiry=null;
        if (E.act(room.state,t.from,{type:'cancelTrade',offerId:t.id}).ok)
          broadcast(room,'cancelTrade',{actor:t.from});
      },ms);
      room.expiry={trade:t,until:Date.now()+ms,timer};
    }
    // A human has 45 seconds between partner actions. Never end a
    // mandatory choice, and never reset the clock on chat or reconnect.
    const s=room.state;
    const timedPartner=s?.partner && s.phase==='main' && !s.pending && !brain(room.players[s.current]);
    if(room.partnerClock && (!timedPartner || room.partnerClock.seq!==s.seq)) {
      clock.clearTimeout(room.partnerClock.timer);
      delete room.partnerClock;
    }
    if(timedPartner && !room.partnerClock) {
      const seq=s.seq, ms=45000;
      room.partnerClock={seq,until:Date.now()+ms,timer:clock.setTimeout(()=>{
        if(rooms.get(room.code)!==room || room.state!==s || seq!==s.seq || !room.partnerClock) return;
        const actor=s.current;
        if(E.act(s,actor,{type:'endTurn'}).ok) broadcast(room,'endTurn',{actor});
      },ms)};
    }
    const actor = nextBot(room);
    if (actor == null) {
      if (room.timer) clock.clearTimeout(room.timer);
      room.timer = null;
      return;
    }
    if (room.timer) return;
    room.timer = clock.setTimeout(() => {
      room.timer = null;
      if (rooms.get(room.code) !== room) return;
      const p = nextBot(room);
      if (p == null) return;
      try {
        const away=room.players.flatMap((pl,i)=>room.sockets && !brain(pl) && !room.sockets[i] ? [i] : []);
        const previous=room.state.trade,rolled=room.state.rolled;
        const action = step(room.state,p,brain(room.players[p]),room.memory ??= {},console.error,away);
        broadcast(room,!rolled && room.state.rolled?'roll':action.type,{actor:p,previous,accepted:action.accept});
      } catch (err) {
        console.error('Bot fallback failed',room.code,p,err);
      }
    },delayFor(room,lastAction));
  };
}

module.exports = {scheduler,delays,delayFor,brain};
