// Speak only about public actions. No hands, card draws or private logs.
const lines={
  offer:['Hear me out. This is basically charity.','My accountant is a goat. He approved this.','A little commerce before the crimes?','This deal expires when I regain my senses.'],
  counter:['I ran the numbers. Run them again.','Cute. Now add a little emotional compensation.','My sheep have unionized. New terms.'],
  yes:['We are so back.','Pleasure doing deeply questionable business.','I will remember this alliance for at least six seconds.'],
  no:['Fine. I’ll take my talents to the bank.','Rejected in front of the entire island.','Cool cool cool. Deleting our friendship bracelet.'],
  seven:['Who ordered the financial crisis?','Seven. Everybody act middle class.','I heard a thousand little spreadsheets scream.'],
  steal:['That was a redistribution of vibes.','I prefer the term surprise tax.','No witnesses. Except the entire chat.'],
  road:['Urban planning has left the chat.','Just one more lane. I swear.','This road is powered by spite.'],
  city:['Rent just tripled.','Welcome to my extremely walkable dictatorship.','The zoning board is literally just me.'],
  settlement:['No plumbing. Incredible views.','Just put down roots and ruined somebody’s day.','Please respect my new emotional support village.'],
  win:['GG. I’m putting this on my résumé.','GG. Tell the sheep what I did here.'],
  lose:['GG. I demand a recount of the vibes.','GG. I was playing the long game. Too long.'],
  reply:['I read the chat. I choose chaos.','Be nice. I’m running on one potato.','My legal team says I should keep rolling.']
};

function banter(room,type,actor,previous,accepted,now=Date.now(),random=Math.random) {
  const s=room.state;
  if (!type || !s || !room.players.some(p=>p.bot)) return;
  const last=room.talk;
  const over=s.phase==='over';
  if (last && !over && (now-last.time<20000 || s.turnNo-last.turn<2)) return;
  let seat=actor, topic;
  if (over) {
    seat=room.players[s.winner]?.bot?s.winner:room.players.findIndex(p=>p.bot);
    topic=seat===s.winner?'win':'lose';
  } else if (room.ping && room.players[actor]?.bot && now-room.ping<45000) {
    topic='reply';
  } else if (type==='respondTrade' && previous && !s.trade) {
    // The bot in the deal speaks, or the bot whose offer everyone else turned down.
    if (accepted) seat=[previous.from,previous.partner].find(i=>room.players[i]?.bot);
    else if (actor===previous.from) return;
    else seat=previous.from;
    topic=accepted?'yes':'no';
  } else if (type==='roll' && s.dice[0]+s.dice[1]===7) {
    topic='seven';
    if (!room.players[seat].bot) seat=room.players.findIndex(p=>p.bot);
  } else if (type==='steal'||(type==='moveRobber'&&!s.pending && s.log.some(e=>e.seq===s.seq&&e.steal))) {
    topic='steal';
  } else {
    topic=({offerTrade:'offer',counterTrade:'counter',buildCity:'city',
      buildSettlement:'settlement',buildRoad:'road'})[type];
  }
  if (!topic || !room.players[seat]?.bot) return;
  if (!over && topic!=='reply' && random()>(topic==='road' ? .18 : .55)) return;
  const pool=lines[topic].filter(line=>!room.chat.slice(-10).some(c=>c.msg===line));
  if (!pool.length) return;
  room.talk={time:now,turn:s.turnNo};
  if (topic==='reply') room.ping=null;
  return {seat,msg:pool[Math.floor(random()*pool.length)]};
}
module.exports={banter};
