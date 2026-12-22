/* Hexlands web client */
(() => {
  'use strict';
  const tv=location.pathname==='/tv', phone=['/play','/play/'].includes(location.pathname);
  const prefix=tv?'hx-tv-':phone?'hx-phone-':'hx-';
  const boot=window.HexBoot;
  if (boot) boot.phase='initialization';
  const E = window.HexEngine, symbols=window.SeatSymbols;
  if (!E) {
    if (boot) boot.phase='engine startup';
    return;
  }
  let RES = E.RES;
  const TILE = {
    wood: ['#65a77b', '#458c67'], brick: ['#f39f70', '#c55b42'], sheep: ['#bddd77', '#85b653'],
    wheat: ['#ffe088', '#e9ae37'], ore: ['#b9cbd9', '#8093aa'], desert: ['#ffe5a5', '#e8bc73'],
  };
  const biome={wood:'Forest',brick:'Hills',sheep:'Pasture',wheat:'Fields',ore:'Mountains',desert:'Desert',gold:'Gold field',sea:'Sea'};
  // Resource icon artwork. Design rule: every resource icon is flat, built only from
  // filled shapes. No stroke, stroke-width, outline or text glyphs; separate parts with
  // fills and shading instead. test/icons.test.js fails if a stroke creeps back in.
  const art = {
    wood: '<path fill="#814329" d="M21 27h6v19h-6z"/><path fill="#115849" d="M24 1L9 23h6L4 38h40L33 23h6Z"/><path fill="#359966" d="M24 1L9 23h6L4 38h20Z"/>',
    brick: '<path fill="#943c2f" d="M3 21L28 9l17 8v13L20 42 3 34Z"/><path fill="#ffac71" d="M3 21L28 9l17 8L20 29Z"/><path fill="#db633e" d="M3 21l17 8v13L3 34Z"/><path fill="#ac533b" d="M13.45 21.64l3.5-1.68 5.1 2.4-3.5 1.68ZM19.7 18.64l3.5-1.68 5.1 2.4-3.5 1.68ZM25.95 15.64l3.5-1.68 5.1 2.4-3.5 1.68Z"/>',
    wheat: '<g transform="rotate(34 24 24)"><path fill="#ae591c" d="M22 11h4v35h-4z"/><path fill="#e68b18" d="M24 15Q14 9 24 0Q34 9 24 15M25 24Q25 12 37 10Q37 22 25 24M25 34Q25 23 37 21Q37 32 25 34M25 43Q25 34 36 32Q36 42 25 43"/><path fill="#ffc431" d="M23 24Q11 22 11 10Q23 12 23 24M23 34Q11 32 11 21Q23 23 23 34M23 43Q12 42 12 32Q23 34 23 43"/><path fill="#ffe583" d="M24 0V15Q14 9 24 0M11 10Q23 12 23 24ZM11 21Q23 23 23 34Z"/></g>',
    ore: '<path fill="#465572" d="M2 34L10 15 27 6 41 17 46 33 26 42Z"/><path fill="#b6c6d3" d="M2 34L10 15 27 6 41 17 23 20Z"/><path fill="#7488a0" d="M2 34L23 20 26 42Z"/><path fill="#eef5f4" d="M10 15L27 6 23 20Z"/>',
    sheep: '<path fill="#34434a" d="M10 26h6v17h-6zm17 0h6v17h-6z"/><path fill="#ccd9d2" d="M3 21Q0 10 12 10Q19 0 28 9Q39 6 40 19Q42 34 31 34Q25 41 17 35Q6 38 3 29Q0 25 3 21"/><path fill="#fffdf1" d="M3 21Q0 10 12 10Q19 0 28 9Q39 6 40 19L30 27Q23 35 16 29Q7 34 3 28Q0 25 3 21"/><path fill="#263c42" d="M23 15Q29 15 32 18Q36 16 40 18Q43 15 48 15Q47 22 43 23Q43 35 36 35Q29 35 29 23Q25 22 23 15"/><circle cx="34" cy="24" r="1.8" fill="#fffdf1"/>',
    paper:'<path fill="#d8cb98" d="M13 7H43L39 45H8Z"/><path fill="#fffae2" d="M10 4H40L36 42H5Z"/><path fill="#e6dcb0" d="M36 42H5l.6-5H36.5Z"/><path fill="#418577" d="M16 13.5h17v3H16zm-1 7h17v3H15zm-1 7h15v3H14z"/>',
    coin:'<circle cx="24" cy="26" r="20" fill="#a8681f"/><circle cx="24" cy="23" r="20" fill="#f4b138"/><circle cx="24" cy="23" r="15" fill="#ffe28b"/><path fill="#d89924" d="M24 9L34 23L24 37L14 23Z"/><path fill="#ebb23a" d="M24 9L34 23H14Z"/>',
    cloth:'<path fill="#774682" d="M3 10L37 4L45 37L12 44Z"/><path fill="#b77dc8" d="M3 10L37 4L42 29L8 36Z"/><path fill="#ffddaf" d="M8 27L40 20v4L8 31Zm-1-6 32-7v4L7 25Z"/>',
    gold:'<path fill="#7a3f0a" d="M2 40L8 22 22 13 35 18 42 32 36 44H9Z"/><path fill="#ffdc5e" d="M2 40L8 22 22 13 35 18 19 27Z"/><path fill="#c47612" d="M2 40L19 27 21 44H9Z"/><path fill="#fff4c2" d="M8 22L22 13 19 27Z"/><path fill="#6a3507" d="M27 44L32 32 41 29 47 37 43 45Z"/><path fill="#f0b52e" d="M32 32L41 29 47 37 37 37Z"/><path fill="#fffbe6" d="M39 1l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>',
    desert:'<path fill="#dc9142" d="M0 39L17 14 29 25 36 19 48 39Z"/>'
  };
  const icon = k => `<svg class="resource" role="img" aria-label="${k}" viewBox="0 0 48 48">${art[k]}</svg>`;
  const bandit=window.CardFace?.bandit||'';
  // Duel Isle has no bandit, so its sevens, discards and knights carry no wagon icon.
  const banditText=(msg,event)=>(
    !V?.duel && /\b(?:bandit|robber)\b|^Seven!| rolled 7\.| discarded \d+ cards\.| played Knight\./i.test(msg) ||
    event?.steal?.at?.kind==='v' ? bandit : '')+esc(msg);
  function banditPrompt(pd){
    if(V?.duel) return false;
    return pd?.type==='discard'||pd?.type==='steal'&&!pd.pirate||
      pd?.type==='robber'&&(pd.only||robberPick)!=='pirate';
  }
  const stamp = (k,x,y,size) => `<g transform="translate(${x-size/2} ${y-size/2}) scale(${size/48})">${art[k]}</g>`;
  const PIPS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const $ = (id) => document.getElementById(id);
  $('sevenRule').insertAdjacentHTML('afterbegin',bandit);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };

  // ---------- state ----------
  let mode = null;          // 'online' | 'local'
  let V = null;             // current view
  let me = 0;               // my seat (online) / current actor (local)
  let localState = null;
  let lastLocalActor = null;
  let connection = 0, ws = null, roomCode = null, roomPlayers = [], roomTv = false, chat = [], reconnectTimer = null;
  let seaShip=false,origin=null,lastRoute=null;
  let robberPick=null;      // null shows both, or 'bandit' | 'pirate' while choosing which one moves
  let build = null;         // 'road' | 'settlement' | 'city'
  const ui = { offer: { give: E.emptyRes(), get: E.emptyRes() }, bank: { give: {}, get: {} } };

  let offerUntil=0, offerClock, partnerAlarm;
  const warning=$('partnerWarning');
  $('extendPartner').onclick=()=>send({type:'extendPartner',seq:V.seq});
  const notice=$('pairNotice'), tip=$('pairTip');
  let countdown;
  tip.querySelector('button').onclick=()=>{tip.hidden=true;};
  function showPairTip(){
    if(!tip.hidden || store.get('hx-partner-tip'))return;
    store.set('hx-partner-tip','seen');
    tip.hidden=false;
    announce.say(tip.firstChild.textContent);
  }
  function pairTitle(v){
    const active=E.activeSeat(v), name=i=>v.players[i].name;
    return v.partner ? (v.current===me?'Your partner turn':'Partner turn · '+name(v.current))
      : name(active)+"’s turn · "+name(E.seatAfter(v,active,3))+' partners';
  }
  function partnerClock(ms) {
    clearInterval(countdown);
    if(!notice.hidden && V?.partner && V.current===me && ms!=null){
      const until=Date.now()+ms;
      const tick=()=>notice.firstElementChild.textContent=Math.max(0,Math.ceil((until-Date.now())/1000))+' s · Bank trades, building and cards';
      tick();
      countdown=setInterval(tick,500);
    }
    clearTimeout(partnerAlarm);
    if(warning.open && ms!=null && ms<=20000 && V.current===me) return;
    if(warning.open) warning.close();
    if(ms==null || V.current!==me || !V.partner) return;
    partnerAlarm=setTimeout(()=>{
      $('extendPartner').hidden=!!V.partnerExtended;
      if(!warning.open) warning.showModal();
    },Math.max(0,ms-20000));
  }
  for (const key of ['speechEnabled','banterEnabled']) {
    const input=$(key);
    if (!input) continue;
    input.checked=store.get('hx-'+key)!=='off';
    input.onchange=()=>{
      store.set('hx-'+key,input.checked?'on':'off');
      extras.clearSpeech?.();
      if (V) renderLog();
    };
  }
  // Portraits, reactions and statistics are optional, including on refresh.
  const extras=window.TableExtras || {
    local:[], remote:[], valid:()=>false, buttons:()=>'', metropolis:()=>'', react(){}, stats(){}
  };
  if(!tv) guard('profiles',()=>{
    extras.init?.(store,key=>{
      if(!V)return;
      if(mode==='online'){
        if(ws?.readyState===1)ws.send(JSON.stringify({t:'emote',key}));
      }else extras.react(me,key,V.players[me].name);
    });
    $('reactionBar').innerHTML=extras.buttons();
  });
  guard('icons',()=>document.querySelectorAll('[data-res]').forEach(el=>{el.outerHTML=icon(el.dataset.res);}));
  // ---------- lobby ----------
  $('nameInput').value = store.get('hx-name') || '';
  const params = new URLSearchParams(location.search);
  if (params.get('room')) $('codeInput').value = params.get('room').toUpperCase();

  // Expansion controls. The server gives this seat a list of legal actions.
  let selection=null, swapManual=null;
  let waitingMap=null;
  const selectedMap=()=>E.lobbyMaps[$('chart').value];
  const cityMode=()=>selectedMap().mode==='cities'||(selectedMap().mode==='sea'&&E.maps[selectedMap().map].cities);
  const cityHelp=`<li>First to <b>13 points</b> on your turn wins. Start with a settlement, then a city. Each gets one road. Take one basic resource per tile around your starting city.</li>
    <li>Roll the event die first. Ships advance toward a raid. A colored gate draws a matching progress card if your track covers the red die.</li>
    <li>Cities on forest, pasture and mountain tiles produce one basic card plus paper, cloth or coin. Fields and hills give two basic cards. Trade all eight types.</li>
    <li>Spend commodities on improvements. At level 4, claim a metropolis worth 2 extra points. Level 5 can take it from a rival.</li>
    <li>${bandit}Recruit knights with sheep and ore. Activate with wheat. Only active knights defend. A knight can move or chase the bandit starting on your next turn.</li>
    <li>Every seventh ship brings a raid. Match the number of cities to defend the island. The strongest defender earns a point. Tied defenders choose a progress deck. If defense fails, the weakest vulnerable players lose a city each.</li>
    <li>${bandit}The bandit starts on the desert. On a 7, discard half if over your limit of 7 plus 2 per wall. Move the bandit only after the first raid.</li>
    <li>Longest Route still scores 2. Progress cards replace development cards and there is no Strongest Guard. Play or return progress cards until you have at most four at turn end.</li>`;
  const classicHelp=document.querySelector('.rules ul').innerHTML;
  const duelSeven='<li id="sevenRule"><b>Rolling 7:</b> anyone with more than 9 cards discards half, then the roller takes a random card from the opponent. Duel Isle has no bandit, and a Knight also takes a random card.</li>';
  const groups=new Map();
  for (const [id,entry] of Object.entries(E.lobbyMaps)) {
    if (!groups.has(entry.section)) {
      const group=document.createElement('optgroup');
      group.label=entry.section;
      groups.set(entry.section,group);
      $('chart').append(group);
    }
    groups.get(entry.section).append(new Option(entry.name,id));
  }
  const settings=()=>{
    const {mode,map}=selectedMap();
    // Duel Isle has no bandit, so Friendly robber never applies there.
    return {timedOffers:$('timedOffers').value==='on',friendlyRobber:map!=='duel'&&$('friendlyRobber').value==='on',capacity:+$('capacity').value,mode,map,diceMode:$('diceMode').value};
  };
  const seaHelp=m=>m.cities?`
    <li><b>Island Chase · Castles &amp; Raiders + Tides &amp; Sails</b> · First to ${m.target} VP on your turn. Start with a settlement, then a city on the mainland. Place a road or coastal ship with each.</li>
    <li>Each player earns +${m.bonus} VP once per outer island, on their first settlement there. Flags mark landings. Ember Isle and Sunspire have gold. Choose one basic resource per settlement or two per city, never commodities.</li>
    <li>A ship costs wood and sheep. Join roads to ships at your own building. Move one older open ship per turn without stranding a knight. The longest route of at least five earns 2 VP.</li>
    <li>Use the event die, commodities, improvements, walls, metropolises and progress cards. Every seventh barbarian step attacks all islands together. All cities count and all active knights defend, even at sea.</li>
    <li>${bandit}The bandit starts on the desert and the pirate at sea; neither moves until the first raid. On a seven, discard half above your limit (7 plus 2 per wall). After the first raid, move the bandit on land or the pirate at sea and steal from a neighbouring building or ship. Nobody can build or move a ship on the pirate's edges.</li>
    <li>${bandit}Knights travel along ships and can chase the adjacent pirate or bandit. Bounty moves only the bandit. Road Crew allows ships. Border Dispute replaces like with like. Traders cannot occupy gold.</li>`:`<li>Start on the mainland. At a coast you can choose a ship instead of a road.</li>
    <li>Ships cost one wood and one sheep. Connect roads to ships through your own settlement or city. The longest route of five or more earns 2 VP.</li>
    <li>Move one open end ship per turn, starting the turn after construction. Nobody can build or move a ship on the pirate's edges.</li>
    <li>${bandit}The bandit starts on the desert and the pirate at sea. On a seven or a knight, move either the bandit to a land tile or the pirate to another sea tile. The bandit robs a neighbouring building, the pirate robs a neighbouring ship.</li>
    <li>Gold produces your choice of resource. Earn ${m.bonus} bonus VP on your first settlement on each new island. Reach ${m.target} VP to win.</li>`;
  $('capacity').onchange=$('diceMode').onchange=()=>{
    const duel=selectedMap().map==='duel';
    const large=selectedMap().mode==='classic' && !duel;
    const capacity=$('capacity');
    if(!large) {
      if(+capacity.value>4) capacity.value='4';
      capacity.options.length=3;
    }
    if(large && capacity.options.length===3)
      for(const n of [5,6]) capacity.add(new Option(n+' players',n));
    capacity.disabled=duel;
    if(duel) capacity.value='2';
    const sea=settings().mode==='sea', m=E.maps[settings().map];
    for(const i of [3,4,5,6]) {
      const input=$('p'+i+'Input');
      (input.closest('.profileRow')||input.parentElement).hidden=i>settings().capacity;
    }
    const points=duel?8:sea?m.target:cityMode()?13:10;
    document.querySelector('#lobby .eyebrow').textContent=settings().capacity+' players · First to '+points;
    document.querySelector('.rules ul').innerHTML=sea?seaHelp(m):cityMode()?cityHelp:
      duel?classicHelp.replace(/<li id="sevenRule">[\s\S]*?<\/li>/,duelSeven).replace('<b>10</b>','<b>8</b>'):classicHelp;
    for(const el of [$('friendlyRobber'),document.querySelector('label[for="friendlyRobber"]')]) if(el) el.hidden=duel;
    if ($('rulebookBtn')) $('rulebookBtn').hidden=!cityMode();
    guard('card guide',lobbyCards);
    const grand=settings().capacity>4;
    $('chart').querySelector('option[value="classic"]').textContent=grand?'Grand Isle':E.lobbyMaps.classic.name;
    $('editionHint').textContent=(grand?'With 5–6 seated, play Grand Isle. The player three seats left takes a Partner turn after you. Build, use development cards or trade with the bank and harbors.':selectedMap().hint)+(duel?'':' · '+points+' VP');
  };
  $('chart').onchange=()=>{
    $('friendlyRobber').value='off';
    $('capacity').onchange();
  };
  guard('lobby', $('chart').onchange);
  const voyageCardText={
    'Road Building':'Build up to two roads or ships for free.',
    Diplomacy:'Remove an open road or ship. If it was yours, replace it with the same type for free.',
    Merchant:'Place on a neighbouring basic resource tile for one point and a 2:1 rate.',
    Intrigue:'Force a rival knight off an intersection on your route.'
  };
  const cardText={
    Alchemy:'Set both production dice before rolling. The event stays random.',
    Crane:'Save one commodity on an improvement.',Engineering:'Fortify a city for free.',
    Invention:'Swap two number tokens from 3–5 or 9–11 (never 2, 6, 8 or 12). Tap the first, then the second, then confirm.',Irrigation:'Collect two wheat for each bordering field.',
    Medicine:'Upgrade a settlement for two ore and one wheat.',Mining:'Collect two ore per bordering mountain.',
    'Road Building':'Build up to two roads for free.',Smithing:'Promote up to two different knights for free.',
    'Commercial Harbor':'Offer a resource in exchange for a commodity if available.',
    'Guild Dues':'Take up to two cards from one rival ahead on points.',
    Merchant:'Gain one point and a 2:1 rate on an adjacent tile until control changes.',
    'Merchant Fleet':'Choose a card type for a 2:1 rate this turn.',
    'Trade Monopoly':'Take one matching commodity from each rival.',
    'Resource Monopoly':'Take up to two matching resources from each rival.',
    Diplomacy:'Remove an open road. Replace it for free if it was yours.',
    Encouragement:'Activate every inactive knight.',Espionage:'Inspect a rival’s progress cards and optionally take one.',
    Intrigue:'Force a rival knight off an intersection on your road.',
    Sabotage:'Rivals tied or ahead discard half their hand, rounded down.',
    Treason:'Your rival removes a knight. You may replace it on your own route.',
    Taxation:'Move the bandit and steal after the first raid.',
    Wedding:'Each rival ahead on points gives you up to two cards.'
  };
  // Improvement rules come from the engine module so the panel matches play.
  const CR=window.createCities?.rules;
  let tracksTab='status';
  const pips=(n,cls='levels')=>`<span class="${cls}">${CR.book[0].levels.map(l=>`<i class="${l.level<=n?'filled':''}"></i>`).join('')}</span>`;
  function rulebookHTML() {
    const chase=V ? V.sea?.map==='chase' : mode==='online' ? waitingMap==='chase' :
      settings().mode==='sea' && settings().map==='chase';
    return (chase?'<ul>'+seaHelp(E.maps.chase)+'</ul>':'')+`<p class="trackNote">Spend a track's commodity to raise it one level at a time, up to ${CR.MAX}. You need at least one city to improve. <b>City gates.</b> When the event die shows a track's gate, every player draws one of that track's progress cards if their level covers the red die: ${CR.book[0].levels.map(l=>'level '+l.level+' covers red 1–'+l.drawUpTo).join(', ')}. Level 0 never draws. A Crane card saves 1 commodity. Levels stay if a raid downgrades a city.</p>
      <p class="trackNote"><b>Commodity trade rates.</b> Paper, cloth and coin trade ${CR.commodityRates.bank}:1 with the bank, ${CR.commodityRates.harbor}:1 at a ${CR.commodityRates.harbor}:1 harbour you have settled, and ${CR.commodityRates.trade}:1 once your Trade track is level ${CR.PERK} or higher, or for one turn with the Trade Winds card.</p>`+
      CR.book.map(t=>`<section class="track book ${t.track}"><div>${icon(t.good)} <b>${t.track}</b> <small class="good">${t.good}</small></div>
        <ol>${t.levels.map(l=>`<li><b>Level ${l.level}</b><span class="cost">${l.cost} ${t.good}</span>
          <span>Draws on red 1–${l.drawUpTo}${l.unlocks.map(u=>`<em>${esc(u)}</em>`).join('')}</span></li>`).join('')}</ol></section>`).join('')+
      (window.CardFace?`<h3 class="cardsTitle">What the cards do</h3>`+window.CardFace.gallery({ck:true,sea:chase||!!V?.sea}):'')+
      `<p class="disclaimer">Traders &amp; Traitors is an independent game. It is not affiliated with, endorsed by or sponsored by any board game publisher, including Catan GmbH.</p>`;
  }
  const bookLevel=(k,n)=>CR.book.find(t=>t.track===k).levels[n-1];
  const metroText={claim:'Claims the metropolis.',take:'Takes the metropolis from its holder.',keep:'You keep your metropolis.',
    held:'The metropolis stays with its holder, who is level with or ahead of you.',tied:'A rival is already at this level, so no metropolis yet.'};
  const blockText={city:'Build a city first.',metroCity:'Needs a city without a metropolis.'};
  const badges=t=>[t.perk&&CR.perks[t.track].name,t.metropolis&&'Metropolis'].filter(Boolean);
  const tier=n=>n>=CR.MAX?' top':n>=CR.PERK?' perk':'';
  // Upgrade orders the engine offers right now for track k (paid, or with a Crane card).
  const upgrades=k=>V.ck.choices.filter(o=>(o.group==='Cities'||o.card==='Crane')&&o.label.startsWith(k+' ·'));
  // Small five-step meter used on the player cards: one row per track, filled up to the level.
  function trackMini(i) {
    const st=V.ck.status?.[i];
    if(!st || !CR) return '';
    return `<div class="tk" role="img" aria-label="${st.levels.map(t=>t.track+' level '+t.level).join(', ')}">${st.levels.map(t=>
      `<span class="${t.track}${tier(t.level)}${t.metropolis?' metro':''}"><b>${t.level}</b>${pips(t.level,'steps')}</span>`).join('')}</div>`;
  }
  // Stop ambient motion in a background tab, even if the game is still receiving views.
  const pauseCastle=()=>document.documentElement.classList.toggle('castlePaused',document.hidden);
  document.addEventListener('visibilitychange',pauseCastle);
  pauseCastle();

  // The same silhouettes as the hand strip, with a village behind the keep.
  function village(t) {
    const house=(x,y,h)=>`<g transform="translate(${x} ${y})" stroke-width="1.1">
      <path fill="#ffe3ad" d="M-6 0V-${h}H6V0Z"/>
      <path fill="currentColor" d="M-8 -${h}l8 -8 8 8Z"/>
      <path d="M-2 -${h-3}v3M2 -${h-3}v3" class="lamps"/></g>`;
    const landmark={
      Science:`<g transform="translate(12 48)" stroke-width="1">
        <path fill="#ffe9c2" d="M-5 20L-3 0H3L5 20Z"/>
        <path fill="currentColor" d="M-5 0L0 -7L5 0Z"/>
        <g class="sails" transform="rotate(32)" fill="#fff0b6">${[0,90,180,270].map(a=>`<path transform="rotate(${a})" d="M0 0V-12H3V-4H0Z"/>`).join('')}</g>
        <circle r="1.6" fill="#ed955a"/></g>`,
      Trade:`<g stroke-width="1"><path fill="#eed19c" d="M6 81V69H21V81Z"/>
        <path fill="#b66e44" d="M5 81V76H22V81Z"/>
        <path fill="#fff0b6" d="M3 71L6 65H20L23 71Z"/>
        <path fill="currentColor" d="M7 71L9 65H12L11 71ZM15 71V65H18L20 71Z"/>
        <circle cx="10" cy="75" r="1.6" fill="#f97649"/><circle cx="14" cy="75" r="1.6" fill="#87c55c"/></g>`,
      Politics:`<g transform="translate(68 72)" stroke-width="1"><path fill="currentColor" d="M-5 -5L0 -7L5 -5V1Q5 5 0 8Q-5 5 -5 1Z"/>
        <path fill="#ffda72" d="M0 -4L3 0L0 5L-3 0Z"/></g>`
    }[t.track];
    const villager=(x,color)=>`<g transform="translate(${x} 81)" stroke-width=".85">
      <path d="M-1 0v2M1 0v2"/><path d="M-2 0l1 -5h2l1 5Z" fill="${color}"/>
      <circle cy="-6" r="1.65" fill="#f8bf88"/><path d="M-2 -7l2 -2 2 2Z" fill="${color}"/></g>`;
    return {
      back:`<path fill="#33796f" stroke="none" d="M0 67Q15 48 41 64T80 60V81H0Z"/>
        ${house(22,76,12)}${house(58,76,9)}
        ${t.level?house(11,73,17)+house(68,73,19):''}
        ${t.perk?house(22,67,24)+house(57,67,21):''}
        ${t.track==='Science'?landmark:''}`,
      front:`<g stroke-width="1.25">
        ${t.perk?'<path class="lamps" d="M34 54v4M40 54v4M46 54v4"/>':''}
        ${t.level>=CR.METRO?'<path class="lamps" d="M14 60v6M66 60v6"/>':''}
        ${t.level?'<path d="M3 80V55l11 3 -11 5M77 80V55l-11 3 11 5" fill="currentColor"/>':''}
        <path d="M37 80L27 90H55L43 80Z" fill="#daae78" stroke="none"/>
        ${t.track!=='Science'?landmark:''}
        ${villager(23,'#ffbb56')}${villager(57,'currentColor')}
        ${t.perk?villager(29,'currentColor')+villager(50,'#ed7850'):''}
      </g>`
    };
  }
  function districtArt(track,detail) {
    const [foundation,wall]=CR.book.find(t=>t.track===track).levels;
    const roof={
      Science:'M24 48 Q25 35 40 27 Q55 35 56 48Z',
      Trade:'M22 48 L31 33 H49 L58 48Z',
      Politics:'M23 48 L40 26 L57 48Z'
    }[track];
    const tower=x=>`<g transform="translate(${x} 0)">
      <path fill="#ffebbe" d="M-7 76V53H7V76Z"/><path fill="#d39e70" stroke="none" d="M2 54H6V75H2Z"/>
      <path fill="currentColor" d="M-10 54L0 33L10 54Z"/><path d="M0 60v6" stroke-width="3"/>
      <circle cy="33" r="2" fill="#ffd360"/></g>`;
    return `<svg class="district" viewBox="0 0 80 90" aria-hidden="true" stroke="#102f40" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <g class="cloudBank" fill="#ffefd1" opacity=".3" stroke="none">
        <path d="M3 32q0 -3 4 -3a5 5 0 0 1 10 0q5 0 5 3Z"/>
        <path d="M56 20q1 -3 4 -3a4 4 0 0 1 8 0q4 0 5 3Z"/>
      </g>
      <path fill="#387a70" stroke="none" d="M0 78Q20 67 40 73T80 78V85H0Z"/>
      ${detail?.back||''}
      <ellipse cx="40" cy="81" rx="36" ry="5" fill="#052b39" stroke="none"/>
      <path fill="#478975" d="M2 78L9 61L16 78ZM66 78L73 57L79 78Z"/>
      <path fill="#bc936c" d="M14 79L21 73H59L66 79L59 83H21Z"/>
      <path d="M40 76V47"/>
      <path class="pennant" fill="currentColor" d="M40 47Q45 45 50 49T59 51Q54 58 49 57T40 58Z"/>
      <g class="masonry" data-stage="${CR.PERK}">
        <path fill="#ffe6b1" d="M26 71V46H54V71Z"/>
        <path fill="#d39967" stroke="none" d="M45 48H53V66H45Z"/>
        <path d="${roof}" fill="currentColor"/>
        <path d="M39 34L34 44" stroke="white" opacity=".65"/>
        <path d="M34 54V58M40 54V58M46 54V58" stroke-width="3"/>
        <path stroke="#ffcc54" d="M25 48H55"/>
      </g>
      <g class="masonry" data-stage="${CR.METRO}">${tower(14)}${tower(66)}</g>
      <g class="masonry" data-stage="${wall.level}">
        <path fill="#ffe1ab" d="M18 78V60H24V64H30V60H36V64H44V60H50V64H56V60H62V78Z"/>
        <path d="M19 68H61" stroke="#ba825c"/>
        <path fill="#583834" d="M34 79V73Q40 64 46 73V79Z"/>
        <path fill="currentColor" d="M21 65H30V72L25 76L21 72ZM50 65H59V72L55 76L50 72Z"/>
      </g>
      <g class="masonry" data-stage="${foundation.level}">
        <path fill="#eab67d" d="M8 82V76H33V82ZM47 82V76H72V82Z"/>
        <path d="M16 77V81M25 77V81M55 77V81M64 77V81" stroke="#9c6549"/>
      </g>
      <g class="masonry" data-stage="${CR.MAX}" fill="#ffcf54">
        <path d="M14 33V14M66 33V14"/>
        <path class="pennant west" d="M14 14Q7 13 1 18L14 23Z"/>
        <path class="pennant" d="M66 14Q73 13 79 18L66 23Z"/>
        <path d="M26 47L40 32L54 47Z"/><circle cx="40" cy="43" r="4" fill="currentColor"/>
        <path d="M30 79V72Q40 55 50 72V79H46V73Q40 64 34 73V79Z"/>
      </g>
      ${detail?.front||''}
      ${detail?`<g class="worksite" fill="none" stroke="#8c542d" stroke-width="1.5">
        <path d="M8 80V40M24 80V40M56 80V40M72 80V40M8 78L24 61L8 44M72 78L56 61L72 44"/>
        <path stroke="#ffda96" stroke-width="2.2" d="M5 44H27M5 61H27M53 44H75M53 61H75"/>
      </g>
      <g class="stoneDust" fill="#ffdfad" stroke="none">
        ${[9,17,24,49,60,69].map((x,i)=>`<circle cx="${x}" cy="${79-i%3*2}" r="${4+i%3}"/>`).join('')}
      </g>`:''}
      <g class="diadem" fill="#ffd24e">
        <path d="M26 22L21 6L33 13L40 2L47 13L59 6L54 22Z"/>
        <path d="M26 20H54V25H26Z" fill="#ffac32"/>
        <path d="M40 10L44 15L40 20L36 15Z" fill="#f45e49"/>
        <path d="M16 5V11M13 8H19M64 5V11M61 8H67" stroke="#fff6ae"/>
        <path class="crownGlint" fill="#fffbe4" stroke="none" d="M51 2L53 11L62 13L53 15L51 24L49 15L40 13L49 11Z"/>
      </g>
    </svg>`;
  }
  function renderMyTracks() {
    const st=V.ck.status?.[me],box=$('myTracks');
    if(!st){box.hidden=true;return;}
    if(box.hidden || box.dataset.seat!==String(me) || V.seq<Number(box.dataset.seq)){
      box.dataset.seat=me;
      box.innerHTML=`<span class="mtHead">City improvements<em>Improve ▸</em></span>`+st.levels.map(t=>
        `<span class="mt" data-district="${t.track}">${districtArt(t.track)}<span class="mtTop"><b>${t.track}</b><b class="mtLvl"></b></span>
          <small class="mtNext"></small></span>`).join('');
    }
    box.hidden=false;
    box.dataset.seq=V.seq;
    let ready=false;
    const districts=box.querySelectorAll('.mt');
    st.levels.forEach((t,i)=>{
      const nx=t.next,orders=upgrades(t.track),can=orders.length>0,d=districts[i];
      ready=ready||can;
      const tag=nx.level==null?'All unlocked':
        ['held','tied'].includes(nx.metropolis)?'No metropolis yet':
        nx.metropolis==='take'?'Take metropolis':bookLevel(t.track,nx.level).tag;
      d.className=`mt ${t.track}${tier(t.level)}${can?' ready':''}`;
      d.querySelectorAll('[data-stage]').forEach(g=>g.classList.toggle('built',t.level>=Number(g.dataset.stage)));
      d.querySelector('.diadem').classList.toggle('held',!!t.metropolis);
      d.querySelector('.mtLvl').textContent=t.level;
      d.querySelector('.mtNext').innerHTML=(nx.level==null?'':`<span>${icon(t.good)}${upgradePrice(t,orders.some(o=>o.card==='Crane'))}</span>`)+esc(tag);
    });
    $('tracksHint').textContent='Open city improvements and rulebook. '+st.levels.map(t=>`${t.track} level ${t.level}${t.metropolis?', metropolis':''}`).join('. ');
    box.classList.toggle('ready',ready);
  }
  function upgradePrice(t,crane) {
    const cost=crane?CR.cost(t.next.level,true):t.next.cost;
    return (cost?cost+' '+t.good:'Free')+(crane?' with '+cardName('Crane'):'');
  }
  let focusedDistrict=null;
  function districtHTML(t,i) {
    const nx=t.next,orders=upgrades(t.track);
    const paid=orders.find(o=>o.group==='Cities'),crane=orders.find(o=>o.card==='Crane');
    const next=nx.level==null?null:bookLevel(t.track,nx.level);
    const benefit=!next?'All improvements built.':nx.metropolis?metroText[nx.metropolis]:
      next.unlocks.join(' ')||`Draw on red 1–${next.drawUpTo}.`;
    const reason=!myTurn()?'On your turn':!V.rolled?'Roll first':blockText[nx.blocked]||
      (nx.have<nx.cost?`Need ${nx.cost-nx.have} more ${t.good}`:'Unavailable now');
    const action=(order,label)=>`<button data-order="${order.id}">${label}<small>${esc(order.detail)}</small></button>`;
    return `<section class="ward ${t.track}" data-ward="${t.track}" data-level="${t.level}" tabindex="-1" aria-label="${t.track} level ${t.level}">
      <div class="sky">${districtArt(t.track,village(t))}</div>
      <h3>${t.track} <span>${t.level} / ${CR.MAX}</span></h3>
      <div class="wardBody">
        <small>${badges(t).join(' · ')||'Level '+t.level} · ${t.drawUpTo?'Red 1–'+t.drawUpTo:'No draws'} · ${V.ck.sizes[i]} in deck</small>
        ${next?`<strong>${icon(t.good)} ${upgradePrice(t,crane)} <small>have ${nx.have}</small></strong>`:''}
        <p>${next?`<b>Level ${nx.level}</b> · `:''}${esc(benefit)}</p>
        ${next?`<div class="buildWard">${paid?action(paid,'Upgrade'):crane?'':`<button disabled>${reason}</button>`}${crane?action(crane,'Use '+cardName(crane.card)):''}</div>`:''}
      </div></section>`;
  }
  function statusHTML() {
    const st=V.ck.status;
    const mine=st[me].levels.map(districtHTML).join('');
    return `<div class="wards">${mine}</div><h4>Everyone</h4>${trackTable()}${defenseHTML()}`;
  }
  function trackTable(){
    const st=V.ck.status;
    return `<table class="trackTable"><thead><tr><th></th>${CR.book.map(t=>`<th class="${t.track}">${icon(t.good)}<span>${t.track}</span></th>`).join('')}</tr></thead>
      <tbody>${V.players.map((p,i)=>`<tr${i===me?' class="me"':''}><th><i style="background:${p.color}"></i>${esc(p.name)}</th>${st[i].levels.map(t=>
        `<td class="${t.track}${tier(t.level)}"><b>${t.level}</b>${pips(t.level)}<small>${badges(t).join(' · ')||(t.drawUpTo?'Red 1–'+t.drawUpTo:'–')}</small></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  // Barbarians and every player's knights: always readable here, even off turn.
  function defenseHTML() {
    const c=V.ck,pl=myPl(),defense=V.players.reduce((a,b)=>a+b.knights,0);
    return `<h4 id="defense">Barbarians &amp; knights</h4>
      <div class="raidinfo"><b>${7-c.ship} ship rolls to attack</b><span>${defense} defense / ${c.attack} cities</span></div>
      <p class="defenseNote">Your active strength <b>${pl.knights}</b> · Safe hand <b>${pl.safe}</b> · Defense points <b>${pl.defender}</b></p>
      ${V.players.map((p,i)=>roster(p,i===me)).join('')}
      <p class="defenseNote">Watchtowers with a flame are active: they defend and can act from your next turn. Unlit watchtowers are inactive. Recruit, activate and promote from the Build menu.</p>`;
  }
  function renderTracks() {
    const live=!!V?.ck?.status && !$('game').classList.contains('hidden');
    if(!live) tracksTab='book';
    $('tracksTabs').hidden=!live;
    selectSegment($('tracksTabs').querySelector(`[data-tracks="${tracksTab}"]`));
    const body=$('tracksBody'),castle=tracksTab==='status'&&live;
    $('tracks').classList.toggle('castle',castle);
    const old=new Map([...body.querySelectorAll('.ward')].map(d=>[d.dataset.ward,d]));
    body.innerHTML=castle?statusHTML():rulebookHTML();
    if(!castle) return;
    for(const t of V.ck.status[me].levels){
      const ward=body.querySelector('.'+t.track+'.ward'),prior=old.get(t.track);
      ward.classList.toggle('focusedWard',focusedDistrict===t.track);
      ward.classList.toggle('constructing',!!prior && t.level>Number(prior.dataset.level));
      ward.querySelectorAll('[data-stage]').forEach(g=>{
        const stage=Number(g.dataset.stage);
        g.classList.toggle('built',stage<=t.level);
        g.classList.toggle('preview',stage===t.next.level);
        g.classList.toggle('raising',!!prior && stage>Number(prior.dataset.level) && stage<=t.level);
      });
      const crown=ward.querySelector('.diadem');
      crown.classList.toggle('held',t.metropolis);
      if(prior && t.metropolis && !prior.querySelector('.held')) crown.classList.add('raising');
    }
  }
  function focusWard(track) {
    focusedDistrict=track;
    $('tracksBody').querySelectorAll('.ward').forEach(d=>{
      d.classList.toggle('focusedWard',d.dataset.ward===track);
      if(d.dataset.ward===track) d.focus({preventScroll:true});
    });
  }
  // Fly copies in the dialog's top layer, outside its scrolling frame. Each
  // district follows its own bounds, including in the compact phone strip.
  let flight=null;
  function flyCastle(back=false) {
    const dialog=$('tracks'),frame=$('castleFrame');
    if(flight) flight();
    const finish=()=>{if(back) dialog.close();};
    if(!dialog.open || !dialog.classList.contains('castle') || $('myTracks').hidden ||
       matchMedia('(prefers-reduced-motion: reduce)').matches || !dialog.animate) return finish();
    const duration=back?400:650;
    const copies=[],moves=[];
    for(const ward of dialog.querySelectorAll('.ward')){
      const art=ward.querySelector('.district'),mini=$('myTracks').querySelector('.'+ward.dataset.ward+' .district');
      const a=mini.getBoundingClientRect(),b=art.getBoundingClientRect();
      if(!a.width||!b.width) continue;
      const copy=art.cloneNode(true);
      copy.classList.add('inFlight');
      Object.assign(copy.style,{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',color:getComputedStyle(mini).color});
      dialog.append(copy);
      copies.push(copy);
      const scale=Math.min(a.width/80,a.height/90)/Math.min(b.width/80,b.height/90);
      const from=`translate(${a.left+a.width/2-b.left-b.width/2}px,${a.top+a.height/2-b.top-b.height/2}px) scale(${scale})`;
      moves.push(copy.animate([{transform:from},{transform:'scale(.945)',offset:.78},{transform:'none'}],{
        duration,direction:back?'reverse':'normal',easing:'cubic-bezier(.4,0,.2,1)',fill:'both'}));
    }
    dialog.classList.add('flying');
    moves.push(frame.animate([{opacity:0,transform:'scale(.87)'},{opacity:0,offset:.48},{opacity:1,transform:'none'}],{
      duration,direction:back?'reverse':'normal',fill:'both'}));
    const cleanup=()=>{
      moves.forEach(m=>m.cancel());
      copies.forEach(c=>c.remove());
      dialog.classList.remove('flying');
      flight=null;
    };
    flight=cleanup;
    moves.at(-1).onfinish=()=>{if(flight===cleanup){cleanup();finish();}};
  }
  function dismissPopup(dialog) {
    if(dialog!==$('tracks') || !dialog.classList.contains('fromCastle') || $('myTracks').hidden || !V?.ck) return dialog.close();
    if(tracksTab!=='status'){tracksTab='status';renderTracks();}
    $('castleFrame').scrollTop=0;
    flyCastle(true);
  }
  $('tracks')?.addEventListener('cancel',e=>{e.preventDefault();dismissPopup(e.currentTarget);});
  $('tracks')?.addEventListener('close',()=>{if(!$('tracks').open) flight?.();});
  $('tracksBody')?.addEventListener('click',e=>{
    const ward=e.target.closest('.ward');
    if(ward && !e.target.closest('button')) focusWard(ward.dataset.ward);
  });
  $('tracksTabs')?.addEventListener('click',e=>{
    const b=e.target.closest('[data-tracks]');
    if(b){tracksTab=b.dataset.tracks;renderTracks();$('castleFrame').scrollTop=0;}
  });
  const STEAL_PICKS=['Espionage · take a progress card'];
  // Progress card display names (engine keys stay internal; see createCities.names).
  const cardName=n=>window.createCities?.cardName?window.createCities.cardName(n):n;
  const choiceLabel=l=>l.startsWith('Return ')?'Return '+cardName(l.slice(7)):cardName(l);
  function choiceButtons(list,progressAction,group) {
    const seen=new Set();
    return list.map(c=>{
      const key=c.card+'|'+c.label;
      if(seen.has(key)) return '';
      seen.add(key);
      if(progressAction && CF) {
        const option=window.CardPick.progressOption(CF,c,progressAction,group);
        if(option) return option;
      }
      const attr=c.gold?`data-gold="${c.label}"${c.disabled?' disabled':''}`:`data-order="${c.id}"`;
      return `<button ${attr}>${E.ALL.includes(c.label)?icon(c.label):''}${banditText(choiceLabel(c.label))}${c.detail?`<small>${esc(c.detail)}</small>`:''}</button>`;
    }).join('');
  }
  let returningWard=null;
  function cityOrder(id,ward) {
    const c=V.ck.choices[id];
    if(!c) return;
    if(ward) focusWard(ward);
    if(!ward) closePopups();
    if(c.target==null) return send({type:'cities',id,seq:V.seq});
    const options=V.ck.choices.filter(x=>x.label===c.label && x.group===c.group && x.card===c.card);
    // A metropolis with only one city to go on needs no pick: the server places it and logs where.
    if(c.metro && options.length===1) return send({type:'cities',id,seq:V.seq});
    if(ward) closePopups();
    selection={ward,seq:V.seq,kind:c.kind,label:c.prompt||c.label,metro:c.metro,options};
    render();
  }
  function placeOrder(target) {
    const valid=selection.options.filter(c=>[].concat(c.target)[0]===target);
    if(!valid.length) return;
    // Invention: preview the swap on the board and wait for Confirm.
    if(selection.swap) { selection.swap.second=target; render(); return; }
    if(Array.isArray(valid[0].target)) {
      selection.options=valid.map(c=>({...c,target:c.target[1]}));
      selection.label='Choose destination';
      render();return;
    }
    if(selection.ward) returningWard={track:selection.ward,seq:V.seq,seat:me};
    const id=valid[0].id;selection=null;send({type:'cities',id,seq:V.seq});
  }
  // ---------- knight popover: tap a knight to see its state and what it can do now ----------
  let knightAt=null;
  function knightReason(u) {
    if(V.phase!=='main'||!myTurn()) return 'Not your turn';
    if(V.pending) return 'Finish the current action first';
    if(!V.rolled) return 'Roll the dice first';
    if(!u.active&&!myPl().res.wheat) return 'Needs 1 wheat · you have none';
    return 'Not available right now';
  }
  function closeKnight() {
    knightAt=null;
    $('knightPop')?.remove();
  }
  function openKnight(v,anchor) {
    const u=V.ck.units[v];
    if(!u) return closeKnight();
    window.GateCards?.dismiss();
    knightAt=v;
    const owner=V.players[u.owner], mine=u.owner===me;
    const here=V.ck.choices.filter(c=>c.kind==='v'&&[].concat(c.target)[0]===v);
    const seen=new Set(), buttons=[];
    for(const c of here) {
      const key=c.label+'|'+c.card;
      if(seen.has(key)) continue;
      seen.add(key);
      const multi=Array.isArray(c.target);
      buttons.push(`<button class="${c.label==='Activate'?'primary':''}" ${multi?`data-kmove="${esc(key)}"`:`data-korder="${c.id}"`}>${banditText(c.label)}${c.card?` · ${esc(cardName(c.card))}`:''}${c.detail&&!multi?`<small>${c.label==='Activate'?icon('wheat')+' ':''}${esc(c.detail)}</small>`:''}</button>`);
    }
    let note='';
    if(mine&&!u.active&&!here.some(c=>c.label==='Activate')) note=`<p class="why"><b>Activate</b> · ${knightReason(u)}</p>`;
    if(mine&&u.active&&!buttons.length) note=`<p class="why">${u.activated===V.turnNo&&myTurn()?'Activated this turn · can act from your next turn':'Defending the island · no moves right now'}</p>`;
    const pop=$('knightPop')||Object.assign(document.createElement('div'),{id:'knightPop',role:'dialog'});
    pop.setAttribute('aria-label','Knight');
    pop.innerHTML=`<div class="khead">${knightIcon(u,owner.color)}<div><b>${mine?'Your':esc(owner.name)+'’s'} rank ${u.rank} knight</b>
      <span class="${u.active?'on':'off'}">${u.active?'Active · defends, strength '+u.rank:'Inactive · does not defend'}</span></div></div>
      ${buttons.length?`<div class="kacts">${buttons.join('')}</div>`:''}${note}`;
    document.body.appendChild(pop);
    // Anchor above the knight, flip below when there is no room, and keep it inside the screen.
    const r=anchor.getBoundingClientRect(), w=pop.offsetWidth, h=pop.offsetHeight, m=8;
    const left=Math.min(Math.max(m,r.left+r.width/2-w/2),innerWidth-w-m);
    let top=r.top-h-8;
    if(top<m) top=Math.min(r.bottom+8,innerHeight-h-m);
    pop.style.left=left+'px';pop.style.top=Math.max(m,top)+'px';
    pop.querySelector('button')?.focus({preventScroll:true});
  }
  document.addEventListener('click',e=>{
    const pop=$('knightPop');
    if(!pop) return;
    const order=e.target.closest('[data-korder]'), move=e.target.closest('[data-kmove]');
    if(order) {const id=+order.dataset.korder;closeKnight();send({type:'cities',id,seq:V.seq});return;}
    if(move) {
      const v=knightAt, key=move.dataset.kmove;
      const options=V.ck.choices.filter(c=>c.label+'|'+c.card===key&&[].concat(c.target)[0]===v);
      closeKnight();
      selection={seq:V.seq,kind:'v',label:options[0].label+' · choose destination',options:options.map(c=>({...c,target:c.target[1]}))};
      render();return;
    }
    if(!pop.contains(e.target)&&!e.target.closest('[data-knight]')) closeKnight();
  },true);
  document.addEventListener('click',e=>{
    const multi=e.target.closest('[data-orders]');
    if(multi && V?.ck) {
      const labels=multi.dataset.orders.split('|');
      const options=V.ck.choices.filter(c=>labels.includes(c.label)&&!c.card);
      closePopups();
      if(!options.length) return;
      selection={seq:V.seq,kind:options[0].kind,label:multi.querySelector('span')?.textContent||labels.join(' or '),options};
      render();return;
    }
    const gold=e.target.closest('[data-gold]');
    if(gold && V?.pending?.type==='gold' && V.pending.player===me){
      $('eventBox').close();
      return send({type:'gold',r:gold.dataset.gold});
    }
    const trigger=e.target.closest('[data-order]');
    if(trigger && V?.ck) cityOrder(+trigger.dataset.order,trigger.closest('.ward')?.dataset.ward);
  });
  function alchemyFace(color,value) {
    return TableDice.face(value).replace('Rolled ',color+' ');
  }
  function alchemyPicker(list) {
    const die=(color,value)=>`<div class="alchemyDie" data-color="${color}" data-value="${value}">
      <button data-step="1" aria-label="Increase ${color} die">▲</button>
      <button data-step="-1" aria-label="Decrease ${color} die">▼</button>
      <div aria-live="polite">${alchemyFace(color,value)}</div></div>`;
    const choice=list.find(c=>c.label==='Red 4 · White 2');
    if(!choice) return '';
    return `<div class="alchemy">${die('White',2)}${die('Red',4)}
      <button class="primary" data-order="${choice.id}">Roll Dice</button></div>`;
  }
  $('devBox').addEventListener('click',e=>{
    const step=e.target.closest('[data-step]');
    if(!step) return;
    const die=step.closest('.alchemyDie'),picker=die.parentElement;
    const value=(+die.dataset.value+Number(step.dataset.step)+5)%6+1;
    die.dataset.value=value;
    die.querySelector('[aria-live]').innerHTML=alchemyFace(die.dataset.color,value);
    const [white,red]=picker.querySelectorAll('.alchemyDie');
    const label=`Red ${red.dataset.value} · White ${white.dataset.value}`;
    const choice=V.ck.choices.find(c=>c.card==='Alchemy'&&c.label===label);
    picker.querySelector('[data-order]').dataset.order=choice.id;
  });
  function progressView(pl) {
    const actions=V.ck.choices.filter(c=>c.group==='Progress');
    const extra=actions.filter(c=>!c.card);
    const returns=extra.filter(c=>c.label.startsWith('Return '));
    const picker=returns.length?`<h3>Select a card to return</h3>
      <div class="ck-actions">${choiceButtons(returns,'Return','hand')}</div>`:'';
    $('devBox').innerHTML=`<p>${pl.dev.length} / 4 held · ${!V.rolled&&pl.dev.includes('Alchemy')?'Play '+cardName('Alchemy')+' before rolling.':'Play any number after rolling.'}</p>`+
      [...new Set(pl.dev)].map(name=>{
        const list=actions.filter(c=>c.card===name), isNew=window.GateCards?.freshFor(me).includes(name);
        const count=pl.dev.filter(c=>c===name).length;
        const buttons=(name==='Alchemy'&&alchemyPicker(list))||`<div class="ck-actions">${choiceButtons(list)||'<small>Unavailable right now</small>'}</div>`;
        if(CF?.find(name)) return `<section class="progress${isNew?' fresh':''}">${isNew?'<span class="newMark">New</span>':''}${CF.html(name,{size:'row',count})}${buttons}</section>`;
        return `<section class="progress${isNew?' fresh':''}"><b>${isNew?'<span class="newMark">New</span>':''}${esc(cardName(name))} ×${count}</b>
          <p>${banditText((V.sea&&voyageCardText[name])||cardText[name])}</p>${buttons}</section>`;
      }).join('')+`<div class="ck-actions">${choiceButtons(extra.filter(c=>!returns.includes(c)))}</div>${picker}`;
  }
  function renderCouncil() {
    const c=V.ck,pl=myPl();
    const defense=V.players.reduce((a,b)=>a+b.knights,0);
    const watch=$('watch');
    watch.hidden=false;
    watch.classList.toggle('danger',c.ship>=5 && defense<c.attack);
    watch.style.setProperty('--ship',c.ship/7*100+'%');
    if(!V.sea)watch.title=`Raider approach: ${c.ship} of 7 steps`;
    else watch.removeAttribute('title');
    $('approach').textContent=(7-c.ship)+' to raid';
    $('strength').textContent=defense+' / '+c.attack+' defense';
    guard('improvements',()=>{
      renderMyTracks();
      if(returningWard && returningWard.seq!==V.seq){
        const {track,seat}=returningWard;
        returningWard=null;
        const row=V.ck.status?.[me]?.levels.find(t=>t.track===track);
        if(me===seat && row?.metropolis && V.phase==='main' && !V.pending && !V.trade){
          tracksTab='status';
          renderTracks();
          if(!$('tracks').open) openPopup($('tracks'));
          focusWard(track);
          return;
        }
      }
      if($('tracks').open) renderTracks();
    });
    document.getElementById("devBtn").dataset.count=pl.devCount;
    if(pl.devCount) guard('progress cards',()=>progressView(pl));
    else $('devBox').textContent='No progress cards in hand.';
    if(selection) {
      $('actions').innerHTML=selection.swap?.second!=null?'<button data-a="cancelBuild">Choose again</button><button class="primary" data-a="swapConfirm">Confirm swap</button>':'<button data-a="cancelBuild">Cancel</button>';
      $('tradeBox').replaceChildren();
      $('buildBtn').hidden=$('devBtn').hidden=true;
    }
  }
  let eventButtons;
  function renderEvent() {
    const gold=window.CardPick.goldPick(V,me,E.RES);
    const c=gold||V.ck;
    if(gold || (V.pending?.type==='choice'&&V.pending.player===me&&!selection)) {
      $('actions').innerHTML=`<button data-popup="eventBox" class="primary">${gold?"Choose resource":"Resolve"}</button>`;
      const {head,note}=gold||window.CardPick?.heading(V.pending.title)||{head:V.pending.title,note:''};
      const shown=window.createCities?.titleOf?window.createCities.titleOf(head):head;
      $('eventTitle').textContent=shown;
      $('eventNote').textContent=note; $('eventNote').hidden=!note;
      // Closing an optional choice leaves it available through Resolve.
      const choices=STEAL_PICKS.includes(V.pending.title)
        ? c.choices.map(o=>o.label==='Pass'?{...o,label:"Don't steal"}:o)
        : c.choices;
      const action=STEAL_PICKS.includes(V.pending.title)?'Take':V.pending.title==='Return a progress card'?'Return':null;
      const buttons=choiceButtons(choices,action,'event');
      // Keep keyboard focus on the selected card during same-state broadcasts.
      if(eventButtons!==buttons || (action && $('eventBox').dataset.shown!==String(V.seq))) {
        $('eventChoices').innerHTML=buttons;
        eventButtons=buttons;
      }
      // Resource and commodity picks dock above the hand, so your cards and the table stay in view.
      const dock=!!window.CardPick?.isCardPick(c.choices);
      if(dock!==$('eventBox').classList.contains('dock')) $('eventBox').close();
      $('eventBox').classList.toggle('dock',dock);
      if($('eventBox').open&&dock) placeDock($('eventBox'));
      if($('pass').classList.contains('hidden')&&!$('eventBox').open&&$('eventBox').dataset.shown!==String(V.seq)){
        $('eventBox').dataset.shown=V.seq;
        // Leave Resolve available immediately. Opening a native modal on top
        // of the reveal would obscure it and make its Skip button inert.
        const seq=V.seq;
        const open=()=>{
          if(V?.seq===seq && !selection && V.pending?.player===me &&
             $('pass').classList.contains('hidden') && !document.querySelector('dialog[open]')) openPopup($('eventBox'));
        };
        if(window.ProgressPlays) window.ProgressPlays.afterReveal(open);
        else open();
      }
    } else $('eventBox').close();
    if(!V.pending) $('eventBox').dataset.shown='';
  }
  // Shared watchtower for the board, army roster and knight actions.
  function knightMark(color,rank,active) {
    const top=-12-5*rank,stone=rank===1?'#d99c59':'#ffe4b6';
    return `<g transform="scale(.009)" stroke="#192e39" stroke-width="2.8" stroke-linejoin="round">
      <path fill="${color}" d="M-22 25L-17 ${top}H17L22 25Z"/>
      <path fill="#000" opacity=".2" stroke="none" d="M9 ${top}H17L22 25H10Z"/>
      <path fill="${stone}" d="M-25 27V19H25V27Z"/>
      <g transform="translate(0 ${top})">
        ${rank===3?`<path fill="${color}" d="M18 0V-17L36 -12L18 -7" />`:''}
        <path fill="${stone}" d="M-23 7V-6H-13V0H-5V-6H5V0H13V-6H23V7Z"/>
        ${active?`<path fill="#ff601b" d="M0 1Q-18 0 -10 -19L-6 -13Q0 -19 -2 -29Q16 -16 10 -5Q8 1 0 1Z"/>
          <path stroke="none" fill="#fff264" d="M0 0Q-9 -4 1 -15Q10 -4 0 0Z"/>`:''}
      </g>
      <circle cy="4" r="11" fill="#192e39" stroke="none"/>
      <text y="11" text-anchor="middle" font-size="20" font-weight="900" stroke="none" fill="white">${rank}</text>
    </g>`;
  }
  function knightIcon(k,color) {
    return `<svg class="kn ${k.active?'on':'off'}" viewBox="-.36 -.49 .72 .78" aria-hidden="true">${knightMark(color,k.rank,k.active)}</svg>`;
  }
  function roster(pl,mine) {
    if(!pl.army?.length) return `<p class="roster empty">${mine?'No knights yet.':esc(pl.name)+' · no knights'}</p>`;
    return `<div class="roster"><b>${mine?'Your knights':esc(pl.name)}</b><span>${pl.army.length-pl.idle} active · ${pl.idle} inactive</span>
      <ul>${pl.army.map(k=>`<li class="${k.active?'on':'off'}">${knightIcon(k,pl.color)}<small>${k.active?'Active':'Inactive'}</small></li>`).join('')}</ul></div>`;
  }
  // Mirror the two faces around the gate. Keep the old .54-wide base and
  // leave the top of the city visible even on the smallest board.
  function cityWall(v,x,y,color,preview=false) {
    const side=sign=>`<g transform="scale(${sign} 1)"><g class="wallSection">
      <path fill="${sign===1?'#db633e':'#943c2f'}" d="M-27 6l8 2v4l5 1V9l8 1v4l6 1v9l-17-1-10-4Z"/>
      <path fill="#602c22" opacity=".45" stroke="none" d="M-27 9l9 2v12l-9-4Z"/>
      <path class="wallJoints" stroke="#722e25" stroke-width="1.6" d="M-22 11v5m5 2v4m6-8v4"/>
      <path fill="${color}" stroke-width="1.5" d="M-27 5l8 2v5l-8-2ZM-14 8l8 1v5l-8-1Z"/>
    </g></g>`;
    return `<g data-seat="${V.buildings[v].owner}" data-corner="${v}" ${preview?'':`data-wall="${v}"`} transform="translate(${x} ${y}) scale(.01)" pointer-events="none"
        stroke="#351e17" stroke-width="2.5" stroke-linejoin="round" fill="none">
      ${side(1)}${side(-1)}
      <g class="wallSection">
        <path fill="#bf5031" d="M-7 23V8H7v15Z"/>
        <path fill="${color}" d="M-8 6H8v6H-8Z" stroke-width="1.8"/>
        <path fill="#271c21" stroke="#ffbc83" stroke-width="1.5" d="M-4 23v-5a4 4 0 0 1 8 0v5"/>
      </g>
    </g>`;
  }

  function wallNodes(svg) {
    return new Map([...svg.querySelectorAll('[data-wall]')].map(el=>[el.dataset.wall,el]));
  }

  // Compare rendered boards so a raid still crumbles after the dice overlay
  // finishes, even when the engine has already advanced to the next view.
  function animateWalls(svg,oldWalls) {
    const current=wallNodes(svg);
    function move(wall,build) {
      if(!build) {
        wall.removeAttribute('data-wall');
        wall.setAttribute('data-crumble','');
        svg.append(wall);
      }
      wall.querySelectorAll('.wallSection').forEach((part,i)=>{
        const frames=build
          ? [{transform:'translateY(-12px)',opacity:0},{transform:'translateY(1px)',opacity:1,offset:.8},{}]
          : [{},{transform:'translateY(-3px)',offset:.25},
             {transform:i===2?'translateY(12px)':'translate(-6px, 11px) rotate(-16deg)',opacity:0}];
        const animation=part.animate(frames,{duration:320,delay:i*65,fill:'backwards',easing:build?'ease-out':'ease-in'});
        if(!build) animation.onfinish=()=>i===2?wall.remove():part.remove();
      });
    }
    for(const [v,wall] of current) if(!oldWalls.has(v)) move(wall,true);
    for(const [v,wall] of oldWalls) if(!current.has(v)) move(wall,false);
  }

  function pieces() {
    const c=V.ck;
    let out='';
    for(const [v,u] of Object.entries(c.units)){
      const {x,y}=V.board.vertices[v];
      out+=`<g data-seat="${u.owner}" data-corner="${v}" transform="translate(${x} ${y})"><g class="knight ${u.active?'on':'off'}" data-knight="${v}" data-piece="knight${v}-${u.owner}-${u.rank}-${u.active}">
        <title>${esc(V.players[u.owner].name)} · rank ${u.rank} knight · ${u.active?'active':'inactive'}</title><circle r=".36" fill="transparent"/>${knightMark(V.players[u.owner].color,u.rank,u.active)}</g></g>`;
    }
    for(const [v,b] of Object.entries(V.buildings)){
      const {x,y}=V.board.vertices[v];
      // A track-coloured halo under the castle makes the metropolis and its track readable at a glance.
      if(b.metro)out+=`<g data-seat="${b.owner}" data-corner="${v}"><circle class="metroHalo ${b.metro}" cx="${x}" cy="${y-.12}" r=".46"/>`+extras.metropolis(x,y,V.players[b.owner].color,b.metro,v)+'</g>';
      if(b.wall) out+=cityWall(v,x,y,V.players[b.owner].color);

    }
    if(c.merchant){
      const h=V.board.hexes[c.merchant.h];
      out+=`<circle data-piece="merchant${c.merchant.h}" cx="${h.x+.49}" cy="${h.y+.28}" r=".165" stroke="${V.players[c.merchant.p].color}" stroke-width=".075" fill="#ffda54"/>`;
    }
    return out;
  }

  function selectSegment(active){
    const row=active.parentElement;
    const state=active.getAttribute('role')==='tab'?'aria-selected':'aria-checked';
    [...row.children].forEach((button,i)=>{
      const selected=button===active;
      button.setAttribute(state,String(selected));
      button.tabIndex=selected?0:-1;
      if(selected) row.style.setProperty('--index',i);
      if(state==='aria-selected') $(button.getAttribute('aria-controls')).hidden=!selected;
    });
  }
  function initSegments(row){
    row.style.setProperty('--count',row.children.length);
    row.addEventListener('keydown',e=>{
      const buttons=[...row.children].filter(button=>!button.hidden);
      const i=buttons.indexOf(e.target),n=buttons.length;
      const keys={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1};
      if(row.getAttribute('role')==='radiogroup'){
        keys.ArrowUp=keys.ArrowLeft;
        keys.ArrowDown=keys.ArrowRight;
      }
      const next=buttons[keys[e.key]];
      if(!next)return;
      e.preventDefault();
      next.click();
      next.focus();
    });
    const initial=row.querySelector('[aria-checked=true]');
    if(initial) selectSegment(initial);
  }
  document.querySelectorAll('.segments').forEach(initSegments);
  window.BerrySegments={init:initSegments,select:selectSegment};

  function chooseMode(tab) {
    const local=tab==='localTab', screen=tab==='tvTab';
    $('lobby').classList.toggle('tvSetup',screen);
    $('lobby').classList.toggle('joining',tab==='joinTab');
    $('tvHint').hidden=!screen;
    for(const el of document.querySelectorAll('#timedOffers,label[for="timedOffers"]')) el.hidden=local;
    $('onlinePane').classList.toggle('hidden',local);
    $('localPane').classList.toggle('hidden',!local);
    $('createBtn').textContent=screen?'Start TV room →':'Create room  →';
    selectSegment($(tab));
    lobbyMsg('');
  }
  for(const id of ['onlineTab','joinTab','localTab','tvTab']) $(id).onclick=()=>chooseMode(id);
  if(params.get('room')&&!tv&&!phone) chooseMode('joinTab');
  function myName() {
    const n = $('nameInput').value.trim() || 'Player';
    store.set('hx-name', n);
    return n;
  }
  const announce=tableAnnouncements($('tableUpdates'));
  const detectMetros=metropolisChanges();
  const cutscenes=$('cutscenes');
  cutscenes.checked=store.get('hx-cutscenes')!=='off';
  cutscenes.onchange=()=>store.set('hx-cutscenes',cutscenes.checked?'on':'off');
  let endCelebration;
  function celebrateMetro(before){
    const changes=detectMetros(V,before&&V.seq>=before.seq);
    if(!before||V.seq<before.seq)endCelebration?.();
    if(!changes.length)return;
    const messages=changes.map(({owner,track,old})=>{
      const title=track+' Metropolis';
      return V.players[owner].name+(old?' takes the '+title+' from '+V.players[old.owner].name:' raises a '+title)+'!';
    });
    announce.say(messages.join(' '));
    if(!cutscenes.checked||document.hidden)return;
    endCelebration?.();
    // Skip the return flight so the modal backdrop is gone on the first frame.
    if($('tracks').open){
      flight?.();
      $('tracks').close();
    }
    const board=$('board'),banner=document.createElement('div');
    banner.className='metroBanner';
    banner.setAttribute('aria-hidden','true');
    changes.forEach(({owner},i)=>{
      const line=document.createElement('div'),badge=document.createElement('b');
      badge.style.backgroundColor=V.players[owner].color;
      badge.dataset.owner=owner;
      badge.textContent=symbols.prefix(owner).trim();
      line.append(badge,messages[i]);
      banner.append(line);
    });
    // A pointer-down on this removable shield cannot click a game control
    // when the subsequent pointer-up lands on the restored board.
    const shield=document.createElement('div');
    shield.className='metroShield';
    document.body.append(shield);
    $('game').append(banner);
    const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let stop;
    guard('metropolis camera',()=>{stop=board.metroShot?.({...changes[0],banner},still)});
    if(!stop)for(const {track} of changes)board.classList.add('glow'+track);
    const listeners=new AbortController(),tones=[];
    const timer=setTimeout(finish,still?1750:3150);
    function finish(){
      clearTimeout(timer);
      listeners.abort();
      banner.remove();shield.remove();
      for(const {track} of changes)board.classList.remove('glow'+track);
      stop?.();
      for(const tone of tones)tone.stop();
      endCelebration=null;
    }
    endCelebration=finish;
    for(const type of ['pointerdown','click','keydown','wheel','visibilitychange']){
      window.addEventListener(type,e=>{
        if(type==='keydown'&&!['Escape',' ','Enter'].includes(e.key))return;
        if(e.cancelable)e.preventDefault();
        e.stopImmediatePropagation();
        finish();
      },{capture:true,passive:false,signal:listeners.signal});
    }
    if(!still&&audio?.state==='running'&&$('sound').checked){
      for(const [i,hz] of [392,494,587,784].entries()){
        const tone=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+.12*i;
        tone.frequency.value=hz;
        gain.gain.setValueAtTime(0,t);
        gain.gain.linearRampToValueAtTime(.07,t+.025);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.8);
        tone.connect(gain).connect(victoryGain);
        tone.start(t);tone.stop(t+.81);tones.push(tone);
      }
    }
  }
  // The idle-room countdown (public/idleWarning.js); Stay goes to the server for everyone.
  const idleWarning=window.IdleWarning?.create({
    send:()=>{ if(ws && ws.readyState===1) ws.send(JSON.stringify({t:'stay'})); },
    say:msg=>announce.say(msg),
    unsay:test=>announce.unsay(test),
  });
  const titles={
    lobby:tv?'Host on TV':phone?'Join the TV game':'Lobby',
    waiting:tv?'TV waiting room':phone?'Controller waiting room':'Waiting room',
    game:tv?'TV table':phone?'Phone controller':'Game table'
  };
  $('entryTitle').textContent=titles.lobby+' · ';
  for(const id of ['waiting','game']) $(id).querySelector('h1').textContent=titles[id];
  document.title=titles.lobby+' · Traders & Traitors';
  function show(id) {
    const changed=$(id).classList.contains('hidden');
    if(id==='lobby') {announce(null);tip.hidden=notice.hidden=true;}
    if(id!=='game'){window.GameAudio.play(false);wake?.release().catch(()=>{});wake=null;}
    ['lobby', 'waiting', 'game'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
    if(changed){
      document.title=titles[id]+' · Traders & Traitors';
      $(id).querySelector('h1').focus({preventScroll:true});
    }
  }
  $('createBtn').onclick = () => {
    if (window.account && !window.account.allowMap($('chart').value)) return;
    if ($('lobby').classList.contains('tvSetup')) {
      // Hand off this tab's options once, keeping the host token on /tv.
      sessionStorage.setItem('hx-start-tv',JSON.stringify(settings()));
      location.assign('/tv');
      return;
    }
    connect({ t: 'create', tv, ...settings(), name: myName(), color:$('seatColor').value });
  };
  const preferred=$('seatColor');
  preferred.value=E.seatColor(store.get('hx-color'))||'';
  if(!tv){
    const profile=preferred.cloneNode(true);
    profile.id='profileColor';
    profile.value=preferred.value;
    const label=document.createElement('label');
    label.textContent='Preferred colour for new games';
    label.append(profile);
    $('socialPanel').prepend(label);
    preferred.onchange=profile.onchange=e=>{
      preferred.value=profile.value=e.target.value;
      store.set('hx-color',preferred.value);
    };
  }
  function addColorChoice(input,id,label){
    const choice=preferred.cloneNode(true);
    choice.id=id;
    choice.value='';
    const wrapper=document.createElement('label');
    wrapper.textContent=label;
    wrapper.append(choice);
    input.parentElement.after(wrapper);
  }
  for(let i=2;i<=6;i++) addColorChoice($('p'+i+'Input'),'color'+i,'Player '+i+' colour');
  addColorChoice($('botDifficulty'),'botColor','Computer colour');
  async function previewOfferLimit(){
    const input=$('codeInput'),hint=$('offerLimit');
    const code=input.value=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
    hint.textContent='';
    if(code.length!==4)return;
    hint.textContent='Checking trade offers…';
    try{
      const timed=await (await fetch('offer-limit/'+code)).json();
      if(input.value===code)hint.textContent=timed==null?'Room not found':timed?'TV and bot offers expire after 25 seconds':'Trade offers have no time limit';
    }catch{
      if(input.value===code)hint.textContent='Offer timing unavailable';
    }
  }
  $('codeInput').oninput=previewOfferLimit;
  previewOfferLimit();
  $('nameInput').onkeydown=e=>{
    if(e.key==='Enter' && phone){
      if($('codeInput').value.length===4)$('joinBtn').click();
      else $('codeInput').focus();
    }
  };
  $('joinBtn').onclick = () => {
    const code = $('codeInput').value.trim().toUpperCase();
    if (code.length !== 4) return lobbyMsg('Enter the 4-letter code.');
    const color=$('seatColor').value;
    store.set('hx-color',color);
    connect({ t: 'join', code, name: myName(), color, token: store.get(prefix+'token-' + code) });
  };
  $('codeInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('joinBtn').click(); });
  $('localBtn').onclick = () => {
    if (window.account && !window.account.allowMap($('chart').value)) return;
    const names=Array.from({length:settings().capacity},(_,i)=>i?$('p'+(i+1)+'Input').value.trim()||'Player '+(i+1):myName());
    if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; ws.close(); ws = null; }
    mode = 'local';
    localState = E.createGame(names,{...settings(),shuffleTurns:true});
    const colors=E.seatColors(names.map((_,i)=>i?$('color'+(i+1)).value:preferred.value));
    localState.players.forEach((p,i)=>p.color=colors[i]);
    lastLocalActor = null;
    $('codeTag').textContent = 'Pass & play';
    $('chatForm').classList.add('hidden');
    show('game');
    window.GameAudio.ui('start');
    refreshLocal();
  };
  $('copyLink').onclick = () => {
    const link = `${location.origin}${location.pathname}?room=${roomCode}`;
    (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(
      () => { $('copyLink').textContent = 'Link copied!'; setTimeout(() => ($('copyLink').textContent = 'Copy invite link'), 1500); },
      () => prompt('Copy this link:', link));
  };
  $('leaveWait').onclick = () => {
    if (!tv && ws?.readyState===1) ws.send(JSON.stringify({t:'leaveLobby'}));
    leave();
  };

  function lobbyHint(m) {
    if(m.capacity>4) {
      const map=m.players.length>4?'Grand Isle with partner turns':'Founders’ Shore with standard turns';
      return 'When everyone is ready, 2–4 play Founders’ Shore and 5–6 play Grand Isle. '+
        (m.players.length<2?'Waiting for at least two players.':'Current lineup · '+map+'.');
    }
    return tv?'Two or more players can play. Everyone must be ready.':
      'Play starts with at least two players when everyone is ready. Changes to seats or settings clear readiness.';
  }
  function readyStatus(p) {
    return `<span class="seatReady"><span aria-hidden="true">${p.ready?'✓':'○'}</span> ${p.ready?'Ready':'Not ready'}</span>`;
  }

  function showReady(m, socket) {
    const button=$('readyButton'), ready=m.players[m.you].ready;
    button.hidden=false;
    button.setAttribute('aria-pressed',String(ready));
    button.textContent=ready?'✓ Ready':'Ready';
    button.onclick=()=>socket.send(JSON.stringify({t:'ready',ready:!ready,revision:m.revision}));
  }
  $('menuBtn').onclick = () => { if (confirm('Leave this game? (Online games can be rejoined with the code.)')) leave(); };
  if ($('kickedBack')) $('kickedBack').onclick = () => {
    $('kicked')?.classList.add('hidden');
    connect({ t: 'join', code: roomCode, token: store.get(prefix+'token-' + roomCode), rejoinOnly: true });
  };
  if ($('kickedLeave')) $('kickedLeave').onclick = () => { $('kicked')?.classList.add('hidden'); leave(); };
  function lobbyMsg(m) { $('lobbyMsg').textContent = m; }
  function leave() {
    window.MatchRecap?.close();
    idleWarning?.hide();
    document.querySelectorAll('.confetti').forEach(bit=>bit.remove());
    clearInterval(offerClock);
    offerUntil=0;
    extras.clearSpeech?.();
    if (ws) { ws.onclose = ws.onopen = ws.onmessage = null; ws.close(); ws = null; }
    clearTimeout(reconnectTimer);
    clearTimeout(rolling);
    rolling=null; finishBotRoll=null; clearStealNotice(); rollAsked=null;
    $('game').inert=false;
    $('throw').hidden=true;
    window.GateCards?.reset();
    window.ProgressPlays?.reset();
    window.StealAnim?.reset();
    closeKnight();
    returningWard=null; selection=null; window.SwapAnim?.dismiss(); document.body.classList.remove('expansion'); closePopups(); previousView=null; chat=[];
    $('historyBtn').classList.remove('unread'); $('toast').classList.add('hidden');
    market.close(); resetDraft(); previousDeal = ''; submitting = false;
    modalKind = null; render.shownWin = null;
    extras.remote.length=0;
    endCelebration?.();
    partnerClock(null);exitBuild();mode = null; V = null; localState = null; build = null;
    store.del(prefix+'active');
    history.replaceState(null, '', location.pathname);
    $('pass').classList.add('hidden'); closeModal();
    show('lobby');
  }

  // ---------- networking ----------
  const botHints={builder:'Cities',trader:'Ports',warlord:'Strongest Guard',explorer:'Long roads'};
  function wsURL() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + (phone?'/play/ws':'/ws'); }
  const mobile=matchMedia('(max-width:820px)');
  let wake,requesting=false,probe;
  const awake=()=>!tv && (phone||mobile.matches) && V && V.phase!=='over' && !document.hidden && !$('game').classList.contains('hidden');
  async function keepAwake(){
    if(!awake()){wake?.release().catch(()=>{});wake=null;return;}
    if(!navigator.wakeLock||wake||requesting)return;
    requesting=true;
    try{
      const lock=await navigator.wakeLock.request('screen');
      wake=lock;
      lock.onrelease=()=>{if(wake===lock)wake=null;};
      if(!awake())keepAwake();
    }catch{}finally{requesting=false;}
  }
  function resumeTable(){
    keepAwake();
    clearTimeout(probe);
    if(document.hidden||mode!=='online'||!ws?.onclose||ws.readyState!==1)return;
    // A suspended socket can still report OPEN until the next network write.
    const socket=ws;
    socket.send(JSON.stringify({t:'ping'}));
    probe=setTimeout(()=>{
      if(ws===socket && socket.onclose && !document.hidden)
        connect({t:'join',code:roomCode,token:store.get(prefix+'token-'+roomCode),rejoinOnly:true});
    },5000);
  }
  document.addEventListener('visibilitychange',resumeTable);
  addEventListener('pageshow',resumeTable);
  addEventListener('online',resumeTable);
  mobile.addEventListener('change',keepAwake);
  function connect(first) {
    clearTimeout(probe);
    clearTimeout(reconnectTimer);
    if (tv && first.t==='join') first.host=true;
    if (ws) { ws.onclose = ws.onopen = ws.onmessage = null; ws.close(); }
    lobbyMsg('Connecting…');
    let lastSoundView=null, onlineCount;
    ws = new WebSocket(wsURL());
    connection++;
    ws.onopen = () => { ws.send(JSON.stringify({...first,look:window.wardrobe?.current})); };
    // Pace only the local presentation. Deadlines and mandatory decisions
    // interrupt playback. A new roller waits at most the current caption.
    const socket=ws, frames=[];
    let pause, skipped, lastFrame;
    function advance(){
      pause=null;
      if(socket!==ws || socket.readyState!==1 || !frames.length)return;
      const m=frames.shift(), v=m.view;
      const bot=v?.partner && v.phase==='main' && (m.players[v.current].bot || m.players[v.current].standIn);
      const fresh=v && v.seq!==lastFrame;
      const entering=bot && !V?.partner;
      lastFrame=v?.seq;
      receive(m);
      if(bot && !entering && fresh && skipped!==v.turnNo && !document.hidden){
        pause=setTimeout(advance,reducedMotion()?180:750);
      }else if(frames.length)advance();
    }
    notice.querySelector('button').onclick=()=>{
      skipped=V.turnNo;
      notice.hidden=true;
      clearTimeout(pause);
      if(frames.length>1)frames.splice(0,frames.length-1);
      advance();
    };
    ws.onmessage = (ev) => {
      clearTimeout(probe);
      const m=JSON.parse(ev.data), v=m.view;
      if(m.t!=='room')return receive(m);
      if(pause && v?.phase==='main' && !v.pending && !v.trade && !m.partnerMs &&
          (v.partner && v.turnNo===V.turnNo || !v.partner && !v.rolled)){
        if(!v.partner && v.current===m.you)frames.length=0;
        frames.push(m);
        return;
      }
      clearTimeout(pause);
      frames.length=0;
      frames.push(m);
      advance();
    };
    function receive(m){
      if(m.t==='portrait'){
        extras.remote[m.seat]=extras.valid(m.data)?m.data:'';
        if(tv){
          if(V){renderPlayers();renderTvTrade();}
          const img=document.querySelector('[data-portrait="'+m.seat+'"]');
          if(img){
            img.hidden=!extras.remote[m.seat];
            if(!img.hidden)img.src=extras.remote[m.seat];
          }
          return;
        }
        if(V){
          renderPlayers();window.TurnPic?.update($('turnPic'),V,extras.remote,true);
          if(V.trade&&market.open)drawMarket();
        }
      }else if(m.t==='emote'){
        if(V?.players[m.seat])extras.react(m.seat,m.key,V.players[m.seat].name);
      }else if (m.t === 'joined') {
        if(!tv) ws.send(JSON.stringify({t:'portrait',data:extras.local[0]}));
        mode = 'online'; roomCode = m.code; me = m.you;
        $('kicked')?.classList.add('hidden');
        store.set(prefix+'token-' + m.code, m.token);
        store.set(prefix+'active', m.code);
        history.replaceState(null, '', `?room=${m.code}`);
        lobbyMsg('');
      } else if (m.t === 'room') {
        const count=m.players.filter(p=>p.online||p.bot).length;
        if(onlineCount!=null&&count!==onlineCount)window.GameAudio.ui(count>onlineCount?'join':'leave');
        onlineCount=count;
        if(m.view&&!lastSoundView&&m.view.phase==='setup')window.GameAudio.ui('start');
        roomPlayers = m.players; roomTv = !!m.tv; chat = m.chat || []; me = m.you;
        announce(m.view,m.players);
        const v=m.view, partner=v?.phase==='main' && v.partner;
        const bot=partner && isBot(v.current), mine=partner && me===v.current;
        notice.hidden=!(mine && m.partnerMs!=null || bot && skipped!==v.turnNo);
        notice.querySelector('button').hidden=!bot;
        if(!partner)skipped=null;
        if(partner)showPairTip();
        else if(!v?.grand || v.phase==='over')tip.hidden=true;
        if(partner && (!V?.partner || V.turnNo!==v.turnNo)){
          if(mine)window.GameAudio.ui('join');
          if(tv)announce.say(pairTitle(v));
          if(mine && m.partnerMs!=null)announce.say(Math.ceil(m.partnerMs/1000)+' seconds left.');
        }
        if(bot && !notice.hidden){
          const name=v.players[v.current].name;
          const action=v.events.find(e=>e.seq===v.seq && e.msg.startsWith(name+' '));
          const caption=action?name+' (partner) '+action.msg.slice(name.length+1):'Bank trades, building and cards';
          notice.firstElementChild.textContent=caption;
          if(action && V?.seq!==v.seq)announce.say(caption);
        }
        if(tv){
          const before=lastSoundView;
          lastSoundView=m.view;
          return screenRoom(m,before);
        }
        if(phone) document.body.classList.toggle('hostReplay',!m.guestRematch);
        if (!m.view) {
          lastSoundView=null;
          waitingMap=m.mode==='sea'?m.map:null;
          if ($('waitRulebook')) $('waitRulebook').hidden=m.mode!=='cities'&&!(m.mode==='sea'&&E.maps[m.map]?.cities);
          $('waitingMode').textContent=(m.players.length>4?'Grand Isle':m.mode==='sea'?E.maps[m.map].name:E.lobbyMaps[m.map==='duel'?'duel':m.mode].name)+(m.diceMode==='stack'?' · Card stack':'')+(m.friendlyRobber?' · Friendly robber':'')+(m.timedOffers===false?' · Untimed offers':' · 25 s for TV and bot offers');
          $('seatsFilled').textContent=m.players.length+' of '+m.capacity+' seated';
          const host = !m.tv && me===0, full = m.players.length===m.capacity;
          $('botPicker').hidden=!host || full;
          showReady(m,ws);
          $('waitHint').textContent=lobbyHint(m);
          const hints={...botHints};
          if(m.mode==='sea')hints.explorer='Island routes';
          if(m.mode==='cities'||(m.mode==='sea'&&E.maps[m.map]?.cities))hints.warlord='Knights';
          $('roster').innerHTML=m.players.map((p,i)=>p.bot ?
            `<div class="botSeat"><img src="art/robot.svg" alt="">${esc(p.name)} <small>${esc(p.bot.difficulty)} · ${hints[p.bot.personality]}</small> ${readyStatus(p)}
            ${host?`<button class="tiny" data-remove="${i}">Remove</button>`:''}</div>` :
            `<div><span style="color:${p.color||E.GRAND_COLORS[i]}${p.color==='#fff9df'?';-webkit-text-stroke:1px #382638':''}">●</span> ${esc(p.name)}${i===me?' (you)':''}${p.online?'':' (offline)'} ${readyStatus(p)}</div>`).join('');
          $('roster').onclick=e=>{
            if (e.target.dataset.remove!=null) ws.send(JSON.stringify({t:'removeBot',seat:Number(e.target.dataset.remove)}));
          };
          $('addBot').onclick=()=>ws.send(JSON.stringify({t:'addBot',color:$('botColor').value,
            difficulty:$('botDifficulty').value.toLowerCase()}));
          $('roomCode').textContent = m.code;
          show('waiting');
        } else {
          const first = !V;
          if (V && m.view.seq<V.seq) extras.clearSpeech?.();
          V = m.view;
          guard('metropolis',()=>celebrateMetro(lastSoundView));
          window.GameAudio.notify(lastSoundView,V);
          lastSoundView=V;
          partnerClock(m.partnerMs);
          offerUntil=m.offerMs!=null ? Date.now()+m.offerMs : 0;
          if (m.speech && m.speech.seat!==me) {
            const seat=m.speech.seat, bot=!!roomPlayers[seat]?.bot;
            if ((!bot || $('banterEnabled').checked) && !$('journal').open) {
              window.GameAudio.ui('chat');
              $('historyBtn').classList.add('unread');
              queueMicrotask(()=>guard('speech',()=>extras.speak?.(m.speech,V.players[seat],bot)));
            }
          }
          // On a slow renderer the server may advance before the dice settle.
          // Release the overlay now so the next move gets its own render.
          if (finishBotRoll && V.seq>finishBotRoll.seq) {
            finishBotRoll.finish();
            return;
          }
          if (first) { show('game'); $('codeTag').textContent = 'Room ' + m.code; $('chatForm').classList.remove('hidden'); }
          render();
        }
      } else if (m.t === 'idleWarning') {
        idleWarning?.update(m);
      } else if (m.t === 'error') {
        // A locked expansion: the server says so; the lobby offers sign-in.
        if (m.locked) window.account?.refused(m);
        if (m.fatal) { leave(); lobbyMsg(m.msg); }
        else if (market.open) tradeFailed(m.msg); else { answering=null; toast(m.msg); }
      } else if (m.t === 'kicked') {
        // Another tab took this seat. Say so plainly instead of leaving a table that looks live.
        ws.onclose = null; lobbyMsg(m.msg);
        $('discardPicker')?.close();
        closePopups(); $('kicked')?.classList.remove('hidden'); $('kickedBack')?.focus();
      }
    };
    ws.onclose = () => {
      if (mode !== 'online' || !roomCode) { lobbyMsg('Could not reach the server.'); return; }
      toast('Connection lost — reconnecting…');
      reconnectTimer = setTimeout(() => connect({ t: 'join', code: roomCode, token: store.get(prefix+'token-' + roomCode), rejoinOnly: true }), 1500);
    };
  }
  function send(action) {
    if(tv)return;
    if(action.type==='roll')window.HexAccessUI?.rolled();
    if (V?.trade) action.offerId = V.trade.id;
    if (mode === 'local') {
      const p = E.actor(localState);
      const r = E.act(localState, p, action);
      if (!r.ok) { answering=null; toast(r.error); }
      refreshLocal(r.ok?V:null);
    } else if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ t: 'act', action }));
    } else if (market.open) {
      tradeFailed('Reconnecting… Try again in a moment.');
    } else toast('Not connected');
  }

  function refreshLocal(before) {
    const a = E.actor(localState);
    me = a;
    V = E.view(localState, a);
    announce(V);
    guard('metropolis',()=>celebrateMetro(before));
    // The device still belongs to the acting seat until the handoff.
    if(before)window.GameAudio.notify(before,before.me===a?V:E.view(localState,before.me),a);
    if (localState.phase === 'over') { V = E.view(localState, a); $('pass').classList.add('hidden'); }
    else if (lastLocalActor !== null && a !== lastLocalActor) {
      market.close();
      $('leaderboard').close();
      $('passTitle').textContent = 'Pass to ' + localState.players[a].name;
      $('game').inert=true;
      $('toast').classList.add('hidden');
      $('pass').classList.remove('hidden');
      $('passBtn').focus();
    }
    lastLocalActor = a;
    render();
  }
  $('passBtn').onclick = () => {
    $('game').inert=false;
    $('pass').classList.add('hidden');
    guard('progress plays',showPlays);
    renderRollPrompt();
    if (V.trade) openMarket();
    else renderEvent();
    renderDiscardModal();
  };

  // ---------- toast ----------
  let toastT, stealTimer, stealSeq=null;
  function clearStealNotice() {
    clearTimeout(stealTimer);
    stealSeq=null;
    $('stealNotice').textContent='';
  }
  // A drawing error must never cost the player their controls: each part of the table is drawn
  // through guard(), and a failure shows here (and in the console) instead of silently.
  function reportError(part,e) {
    try { boot?.report(part,e); } catch { /* Diagnostics must never interrupt rendering. */ }
  }
  function guard(part,fn) { try { fn(); } catch (e) { reportError(part,e); } }
  function toast(msg) {
    const t = $('toast');
    // The persistent channel already speaks public roll and trade captions.
    t.setAttribute('aria-hidden',String(!!V?.events.some(e=>e.seq===V.seq && e.announce && e.msg===msg)));
    t.innerHTML = banditText(msg); t.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.add('hidden'), 2600);
  }

  // ---------- helpers ----------
  const myTurn = () => V && V.current === me;
  const canBuildNow = () => V && V.phase === 'main' && myTurn() && V.rolled && !V.pending;
  const myPl = () => V.players[me];
  const costStr = (c) => RES.filter((k) => c[k]).map((k) => icon(k).repeat(c[k])).join('');

  // The shared legal-move model (moves.js) serves every renderer and the keyboard.
  function targets() {
    return window.LegalMoves.targets(V,me,{selection,build,seaShip,origin,robberPick},E,window.RoutePick);
  }

  // ---------- board rendering ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  function hexPoints(x, y, r = 1) {
    const pts = [];
    for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 30); pts.push(`${(x + r * Math.cos(a)).toFixed(3)},${(y + r * Math.sin(a)).toFixed(3)}`); }
    return pts.join(' ');
  }
  // Flat wooden profiles. The raised block distinguishes a city even behind a wall.
  function buildingPath(x,y,city) {
    return city ? `M${x-.25} ${y+.17}v-.2l.135 -.13 .135 .13v-.2h.23v.4Z`
      : `M${x-.18} ${y+.15}v-.18l.18 -.16 .18 .16v.18Z`;
  }

  // The pirate: the players' wooden ship drawn black, with a skull sail and a red pennant (ships.js).
  function pirateShip(i){
    return `<g data-piece="pirate${i}" filter="url(#sh)"><title>Pirate${V.ck&&!V.ck.raids?' · moves after the first raid':' · no ships can be built or moved on this tile\'s edges'}</title>
      ${window.ShipArt.pirate(.82)}</g>`;
  }
  // A bot seat, or a person's seat a stand-in bot is playing while they are away.
  function isBot(i) {
    return mode==='online' && !!(roomPlayers[i]?.bot || roomPlayers[i]?.standIn);
  }
  // The host of an ordinary online game (seat 0) may let a bot play a disconnected seat.
  // A TV room does this from the TV screen instead.
  function standInControl(i) {
    const p=mode==='online' && !tv && !roomTv && me===0 && i!==me ? roomPlayers[i] : null;
    if (!p || p.bot || p.open) return '';
    if (p.standIn) return `<button class="tiny standInBtn" data-stand-in="${i}" data-on="">Return seat</button>`;
    if (p.online || V.phase==='over') return '';
    return `<button class="tiny standInBtn" data-stand-in="${i}" data-on="1">Replace with bot</button>`;
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-stand-in]');
    if(!b || mode!=='online' || ws?.readyState!==1) return;
    ws.send(JSON.stringify({t:'standIn',seat:+b.dataset.standIn,on:!!b.dataset.on}));
    b.disabled=true;
  });

  function thinkingSeat() {
    if (V.phase==='over') return;
    return E.awaited(V).find(isBot);
  }

  function pulseBotMove(svg,prev) {
    if (!V.partner && (reducedMotion() || svg.closest('.modelBoard'))) return;
    const B=V.board;
    let point;
    if (prev.robber!==V.robber) {
      const tile=B.hexes[V.robber];
      point={x:tile.x-.52,y:tile.y+.2};
    } else {
      const v=Object.keys(V.buildings).find(k=>prev.buildings[k]?.type!==V.buildings[k].type);
      const e=Object.keys(V.roads).find(k=>prev.roads[k]==null);
      if (v!=null) point=B.vertices[v];
      else if (e!=null) {
        const [a,b]=B.edges[e].v.map(i=>B.vertices[i]);
        point={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
      }
    }
    if (!point) return;
    const ring=document.createElementNS(svg.namespaceURI,'circle');
    ring.setAttribute('cx',point.x);
    ring.setAttribute('cy',point.y);
    ring.setAttribute('r','.5');
    ring.setAttribute('class','botPulse');
    svg.append(ring);
    if(V.partner)setTimeout(()=>ring.remove(),850);
    ring.addEventListener('animationend',()=>ring.remove(),{once:true});
  }

  // Keep geometry in board coordinates. Camera movement only rotates the finished layer.
  const mini=$('minimap'),mapToggle=$('mapToggle'),mapArt=$('mapArt');
  {
    let folded=matchMedia('(max-width:759px),(max-height:540px)').matches;
    try{
      const saved=localStorage.getItem('hx-map-folded');
      if(saved!==null) folded=saved==='1';
    }catch{}
    const sync=()=>mapToggle.setAttribute('aria-expanded',String(!folded));
    sync();
    mapToggle.onclick=()=>{
      folded=!folded;
      sync();
      try{localStorage.setItem('hx-map-folded',folded?'1':'0')}catch{}
    };
  }
  let mapped,mapSeq;
  const biomeColour=res=>TILE[res]?.[1]||(res==='gold'?'#ffc639':'#207891');
  function robberPawn(x,y,size){
    return `<g transform="translate(${x} ${y}) scale(${size})" pointer-events="none">
      <path d="M-9-12A19 19 0 1 1 9-12C23-5 19 18 30 31Q36 42 0 42Q-36 42-30 31C-19 18-23-5-9-12Z"
        fill="#191b24" stroke="#fff1cb" stroke-width="5" stroke-linejoin="round"/>
      <path d="M-12-28Q-10-39 1-39M-17 26Q-13 1-7-3" fill="none" stroke="#575964" stroke-width="4" stroke-linecap="round"/>
    </g>`;
  }

  // Paint all outlines first so the round colour strokes overlap without
  // seams, including at three-way junctions. Keep each edge selectable.
  function roadArt(small){
    const B=V.board;
    let outline='',colour='',details='';
    function end(i,j,owner){
      const a=B.vertices[i],b=B.vertices[j];
      // At a shared corner, pull back a lone rival end while allowing a
      // through route to join. Buildings and knights cover the full ends.
      if(!V.buildings[i]&&!V.ck?.units[i]){
        let same=0,rival=false;
        for(const e of a.edges){
          if(V.roads[e]==null||(!small&&V.sea?.ships[e]!=null))continue;
          if(V.roads[e]===owner)same++;
          else rival=true;
        }
        if(rival&&same===1){
          const inset=small ? .15 : .11;
          return (a.x+(b.x-a.x)*inset)+' '+(a.y+(b.y-a.y)*inset);
        }
      }
      return a.x+' '+a.y;
    }
    for(const k in V.roads){
      const [i,j]=B.edges[k].v,a=B.vertices[i],b=B.vertices[j];
      const owner=V.roads[k],fill=V.players[owner].color,x=(a.x+b.x)/2,y=(a.y+b.y)/2;
      const ship=V.sea?.ships[k]!=null;
      if(ship&&!small){
        details+=window.ShipArt.ship(fill,a,b,'ship'+k,owner);
      }else{
        const d='M'+end(i,j,owner)+'L'+end(j,i,owner);
        outline+=d;
        const line=`<path d="${d}" stroke="${fill}" stroke-linecap="round" stroke-width="${small ? .15 : .109}"/>`;
        if(small){
          colour+=line;
          if(ship)details+=`<path transform="translate(${x} ${y})" d="M0 -.3L.26 .18H-.26Z" fill="${fill}"/>`;
        }else{
          const pattern=symbols.enabled?`<path class="roadPattern" transform="translate(${x} ${y}) rotate(${window.ShipArt.heading(a,b)})" d="M-.34 0H.34" stroke="#fffaf0" stroke-width=".044" stroke-dasharray="${symbols.dash(owner).map(n=>n*.02).join(' ')||'none'}"/>`:'';
          colour+=`<g data-seat="${owner}" data-border="${k}" data-piece="e${k}">${line}${pattern}</g>`;
        }
      }
      details+=small?symbols.mark(owner,x,y,.15,true):symbols.mark(owner,x,y,.108,true,'e'+k);
    }
    // Match the old .148-wide pieces with a centred .039 outline.
    if(!outline)return details;
    return `<path d="${outline}" fill="none" stroke="${small?'#092634':'#241b19'}" stroke-linecap="round" stroke-width="${small ? .27 : .187}" pointer-events="none"/>`+colour+details;
  }

  function drawMap(){
    if(mapped===V && mapSeq===V.seq)return;
    const B=V.board,ink='#092634',cream='#fff3cb';
    const radius=Math.max(...B.vertices.map(p=>Math.hypot(p.x,p.y)))+.4;
    const colour=i=>V.players[i].color;
    const ends=i=>B.edges[i].v.map(v=>B.vertices[v]);
    const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
    const dot=(p,r,c)=>`<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${c}"/>`;
    let art='';
    for(const h of B.hexes){
      const fill=biomeColour(h.res);
      art+=`<polygon points="${hexPoints(h.x,h.y,.98)}" fill="${fill}" stroke="none"/>`;
    }
    for(const p of B.ports)art+=dot(mid(...ends(p.edge)),.14,cream);
    art+=roadArt(true);
    for(const [i,b] of Object.entries(V.buildings)){
      const p=B.vertices[i];
      art+=b.type==='city'?`<rect x="${p.x-.26}" y="${p.y-.26}" width=".52" height=".52" fill="${colour(b.owner)}"/>`:dot(p,.2,colour(b.owner));
      art+=symbols.mark(b.owner,p.x,p.y,.19);
    }
    for(const [i,u] of Object.entries(V.ck?.units||{})){
      const p=B.vertices[i];
      art+=`<path transform="translate(${p.x} ${p.y})" d="M0 -.34L.25 0 0 .34 -.25 0Z" fill="${colour(u.owner)}"/>`;
    }
    // Rotate each label and pawn together around the tile center as the camera turns.
    for(const [i,h] of B.hexes.entries()){
      const num=h.res!=='sea'&&h.res!=='desert'&&h.num;
      const robber=i===V.robber;
      if(!num&&!robber)continue;
      art+=`<g transform="translate(${h.x} ${h.y})"><g class="mapLabel">`;
      if(num){
        const fill=num===6||num===8?'#c0392b':ink;
        art+=`<text y="${robber ? .58 : .25}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold"
          font-size="${robber ? .64 : .74}" fill="${fill}" stroke="${cream}" stroke-width=".13" paint-order="stroke">${num}</text>`;
      }
      if(robber)art+=num?robberPawn(0,-.35,.009):robberPawn(0,0,.013);
      art+='</g></g>';
    }
    const pirate=B.hexes[V.sea?.pirate];
    if(pirate)art+=`<g stroke="${cream}">${dot(pirate,.24,ink)}</g>`;
    mapArt.setAttribute('viewBox',[-radius,-radius,2*radius,2*radius].join(' '));
    mapArt.innerHTML=`<g stroke="${ink}" stroke-width=".075" stroke-linejoin="round">${art}</g>`;
    mapped=V;
    mapSeq=V.seq;
    mini.hidden=false;
  }

  const compactBoard=matchMedia('(max-width:600px),(max-height:500px)');
  compactBoard.addEventListener('change',()=>{if(V) drawBoard()});

  // Legal targets already exclude protected seats. Only public hand counts are needed.
  function theftSeats(hx){
    const owners=hx.res==='sea'?hx.edges.filter(e=>V.sea.ships[e]!=null).map(e=>V.roads[e]):
      hx.verts.map(v=>V.buildings[v]?.owner);
    return [...new Set(owners)].filter(p=>p!==me&&V.players[p]?.resCount);
  }
  function moveHints(B,T){
    let art=`<defs><g id="wagonHint">${bandit}</g></defs><g class="moveHints" pointer-events="none">`;
    for(const i of T.h){
      const hx=B.hexes[i], seats=theftSeats(hx);
      art+=`<g transform="translate(${hx.x} ${hx.y})">
        <polygon points="${hexPoints(0,0,.91)}" fill="#082439" fill-opacity=".15" stroke="#49321c" stroke-width=".135" stroke-linejoin="round"/>
        ${hx.res==='sea'?'':'<use href="#wagonHint" transform="translate(-.345 -.795) scale(.0215)"/>'}
        ${seats.map((p,j)=>`<circle cx="${(j-(seats.length-1)/2)*.3}" cy=".56" r=".13" fill="${V.players[p].color}" stroke="#fff" stroke-width=".045"/>`+symbols.mark(p,(j-(seats.length-1)/2)*.3,.56,.105)).join('')}
      </g>`;
    }
    for(const id of [V.robber,V.sea?.pirate]){
      const tile=B.hexes[id];
      if(tile)art+=`<g transform="translate(${tile.x} ${tile.y})" stroke="#fff1cb" stroke-width=".065">
        <circle r=".31" fill="#a5212a"/><path d="M-.13-.13L.13.13M-.13.13L.13-.13" stroke-linecap="round"/></g>`;
    }
    return art+'</g>';
  }
  function confirmMove(el){
    const h=+el.dataset.h, hx=V.board.hexes[h], seq=V.seq;
    const names=theftSeats(hx).map(p=>symbols.prefix(p)+esc(V.players[p].name)).join(' / ');
    const label=hx.res==='sea'?'Move pirate':bandit+'Move bandit';
    const tile=esc(LM.hexLabel(V,h,{me}));
    confirmBuild.innerHTML=`<div><strong>${tile}</strong> · ${names?'Steal from '+names:'No theft'}</div>
      <button>Cancel</button> <button class="primary" data-move>${label}</button>`;
    el.classList.add('moveChosen');
    confirmBuild.addEventListener('close',()=>el.classList.remove('moveChosen'),{once:true});
    confirmBuild.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      confirmBuild.close();
      if(button.hasAttribute('data-move')&&V?.seq===seq&&targets().h.includes(h))send({type:'moveRobber',h});
    };
    const rect=el.getBoundingClientRect();
    showConfirm(rect,rect.left+rect.width/2);
  }

  function drawBoard(prev) {
    guard('minimap',drawMap);
    const svg = $('board');
    svg.biomeColour=biomeColour;
    const B = V.board, T = tv ? {v:[],e:[],h:[]} : targets();
    const botMove=!!(prev && V.seq>prev.seq && isBot(tv?prev.actor:E.actor(prev)));
    svg.setAttribute('viewBox',V.grand?'-6.4 -6.6 12.8 13.2':V.sea?(V.sea.map==='horizon'?'-8 -6 16 12':'-8 -7.6 16 15.2'):V.duel?'-4.4 -5 8.8 10':'-5.3 -5.0 10.6 10.0');
    // Include the enlarged signs and their strokes at either end of each axis.
    if(compactBoard.matches){
      const box=svg.viewBox.baseVal;
      const extent=(axis,min)=>Math.max(min,...B.ports.map(p=>Math.abs(p[axis])+.62));
      const w=extent('x',box.width/2),h=extent('y',box.height/2);
      svg.setAttribute('viewBox',[-w,-h,2*w,2*h].join(' '));
    }
    fullBoardBox=svg.getAttribute('viewBox');
    const old = new Set([...svg.querySelectorAll('[data-piece]')].map(el=>el.dataset.piece));
    const oldShips = window.ShipArt.snapshot(svg);
    let h = '';
    h += `<defs>
      <radialGradient id="tok" cx="40%" cy="35%"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#eadbb8"/></radialGradient>
      <filter id="buildEdge" x="-50%" y="-50%" width="200%" height="200%">
        <feMorphology in="SourceAlpha" operator="dilate" radius=".06" result="edge"/>
        <feFlood flood-color="#30200e" result="ink"/>
        <feComposite in="ink" in2="edge" operator="in"/>
        <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy=".04" stdDeviation=".04" flood-opacity=".5"/></filter>
      ${window.BoardLand.defs}
      ${Object.entries(TILE).map(([k, [a, b]]) => `<linearGradient id="g-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join('')}
    </defs>`;
    for (const [size,fill] of [[1.27,'#81e6da55'],[1.19,'#99efe0ac'],[1.14,'#98633d']]) {
      B.hexes.filter(h=>h.res!=="sea").forEach(hx=> h+=`<polygon points="${hexPoints(hx.x,hx.y+.078,size)}" fill="${fill}"/>`);
    }
    // island shore
    B.hexes.filter(h=>h.res!=="sea").forEach((hx) => { h += `<polygon points="${hexPoints(hx.x, hx.y, 1.13)}" fill="#f6daa0"/>`; });
    if(V.sea) B.hexes.forEach((hx,i)=>{
      if(hx.res!=='sea')return;
      h+=`<polygon points="${hexPoints(hx.x,hx.y,.99)}" fill="#00516c55" stroke="#bcfff766" stroke-width=".02"/>
        <g transform="translate(${hx.x} ${hx.y})">${V.sea.pirate===i?'':'<path d="M-.34 -.04q.17 -.15 .34 0t.34 0M-.12 .1q.12 -.08 .24 0" stroke="#adf1ea88" stroke-width=".045" fill="none"/>'}</g>`;
    });
    // ports
    B.ports.forEach((pt) => {
      const [a, b] = B.edges[pt.edge].v;
      h += window.ShipArt.harbour(pt, B.vertices[a], B.vertices[b], stamp);
    });
    // tiles
    const terrainVariants=window.BoardLand.variants(B.hexes);
    B.hexes.forEach((hx, i) => {
      const label=biome[hx.res]+(hx.num?' '+hx.num:'');
      h+=`<polygon class="biomeTint" role="img" aria-label="${label}" points="${hexPoints(hx.x,hx.y,.98)}" fill="${hx.res==='sea'?'none':biomeColour(hx.res)}" opacity="0" pointer-events="none"/>`;
      if(hx.res==='sea')return;
      if(hx.res==='gold') h+=`<polygon data-tile="${i}" points="${hexPoints(hx.x,hx.y,.98)}" fill="#efb53d"/>`;
      else h += `<polygon class="hex" data-tile="${i}" points="${hexPoints(hx.x, hx.y, .985)}" fill="url(#g-${hx.res})"/>`;
      // Optional tile art (art/cards/tile-<terrain>), cropped to the hexagon, replaces the landscape.
      const tileArt=window.CardFace?.art('tile-'+hx.res);
      if(tileArt) h+=`<clipPath id="tclip${i}"><polygon points="${hexPoints(hx.x,hx.y,.985)}"/></clipPath><image href="${tileArt}" x="${hx.x-.86}" y="${hx.y-.985}" width="1.72" height="1.97" preserveAspectRatio="xMidYMid slice" clip-path="url(#tclip${i})"/>`;
      else h += window.BoardLand.tile(hx,terrainVariants.get(hx));
      if (hx.num) {
        const hot = hx.num === 6 || hx.num === 8;
        const dim = i === V.robber ? ' opacity=".45"' : '';
        h += `<polygon data-yield="${i}" points="${hexPoints(hx.x,hx.y,.98)}" fill="#fffbd4" opacity="0" pointer-events="none"/><g data-token="${i}"${dim}><g class="tokenFace"><circle cx="${hx.x}" cy="${hx.y + .08}" r=".36" fill="url(#tok)" stroke="#b9a172" stroke-width=".025" filter="url(#sh)"/>`;
        // WebKit rounds subpixel SVG fonts to zero with geometricPrecision.
        // Lay out at 100x and scale back around the number's baseline.
        h += `<text transform="translate(${hx.x} ${hx.y + .17}) scale(.01)" font-size="${hot ? 34 : 30}" font-weight="800" text-anchor="middle" fill="${hot ? '#c0392b' : '#2a2118'}" font-family="Georgia,serif">${hx.num}</text>`;
        const n = PIPS[hx.num];
        for (let k = 0; k < n; k++) h += `<circle cx="${hx.x + (k - (n - 1) / 2) * .075}" cy="${hx.y + .3}" r=".026" fill="${hot ? '#c0392b' : '#2a2118'}"/>`;
        h += `</g></g>`;
      }
      if (V.dice && V.phase !== 'setup' && hx.num === V.dice[0] + V.dice[1] && i !== V.robber) {
        h += `<polygon points="${hexPoints(hx.x, hx.y, .93)}" fill="none" stroke="#fff6c8" stroke-width=".07" opacity=".9"/>`;
      }
    });
    // bandit: on the desert from the start; in Castles & Raiders it waits (faded) for the first raid
    const waiting=V.ck&&!V.ck.raids;
    const rb = B.hexes[V.robber];
    const pawn=rb&&robberPawn(rb.x-.43,rb.y+.31,compactBoard.matches ? .0085 : .007);
    if(rb) h += `<g data-slide="bandit" data-at="${V.robber}"${waiting?' class="waiting"':''}><g data-piece="bandit${V.robber}" filter="url(#sh)"><title>Bandit${waiting?' · moves after the first raid':''}</title><path transform="translate(${rb.x-.55} ${rb.y+.14})" fill="transparent" d="M-.2 .34V.26Q-.1 .15 -.085 -.09A.155 .155 0 1 1 .085 -.09Q.1 .15 .2 .26V.34Z"/>${pawn}</g></g>`;
    // hex targets
    const swapPick=!!(selection?.swap||window.SwapAnim?.isFirstPick(selection));
    const picking=T.kind==='moveRobber'||swapPick;
    const previewMove=!tv&&T.kind==='moveRobber'&&(phone||compactBoard.matches);
    if(confirmBuild.open&&confirmBuild.querySelector('[data-move]')&&(!previewMove&&!confirmBuild.dataset.keyboard||prev?.seq!==V.seq))confirmBuild.close();
    if(openingChoice&&(T.kind!==openingChoice.type||openingChoice.seq!==V.seq))cancelOpening();
    if(confirmBuild.open&&confirmBuild.querySelector('[data-place]')&&prev&&prev.seq!==V.seq)confirmBuild.close();
    $('game').classList.toggle('banditPick',picking);
    $('game').classList.toggle('swapPick',swapPick);
    if(picking) B.hexes.forEach((hx,i)=>{
      if(swapPick&&(i===selection.swap?.first||hx.res==='sea'))return;
      if(!T.h.includes(i))h+=`<polygon points="${hexPoints(hx.x,hx.y,1)}" fill="#001d32" opacity="${previewMove ? .34 : .16}" pointer-events="none"/>`;
    });
    if(previewMove)h+=moveHints(B,T);
    T.h.forEach((i) => { const hx = B.hexes[i]; h += `<polygon class="hex-target${previewMove?' moveOption':''}" data-h="${i}" points="${hexPoints(hx.x,hx.y,previewMove ? .91 : .95)}"/>`; });
    h+=roadArt(false);
    // buildings
    for (const k in V.buildings) {
      const b = V.buildings[k], vx = B.vertices[k], col = V.players[b.owner].color;
      if(b.metro)continue;
      const d = buildingPath(vx.x,vx.y,b.type==='city');
      h += `<path data-seat="${b.owner}" data-corner="${k}" data-piece="v${k}${b.type}" d="${d}" fill="${col}" stroke="#1d150d" stroke-width=".042" stroke-linejoin="round"/>`;
    }
    // pirate, ringed in red: its edges are closed to ship building and voyages
    const ph=V.sea&&B.hexes[V.sea.pirate];
    if(ph){
      h+=`<polygon points="${hexPoints(ph.x,ph.y,.9)}" fill="none" stroke="#ff705c" stroke-width=".045" stroke-dasharray=".14 .09" opacity=".85" pointer-events="none"/>`;
      const shipping=build==='ship'||build==='move'||!!T.route?.ships.length||(seaShip&&(T.kind==='setupRoad'||T.kind==='buildRoad'));
      if(shipping) ph.edges.forEach(k=>{
        const [a,b]=B.edges[k].v.map(v=>B.vertices[v]),x=(a.x+b.x)/2,y=(a.y+b.y)/2;
        h+=`<path class="blocked" d="M${x-.09} ${y-.09}L${x+.09} ${y+.09}M${x+.09} ${y-.09}L${x-.09} ${y+.09}" stroke="#ff705c" stroke-width=".06" stroke-linecap="round" pointer-events="none"/>`;
      });
      // Step aside from a harbour token that shares the tile.
      const port=B.ports.find(pt=>Math.hypot(pt.x-ph.x,pt.y-ph.y)<.85);
      const [ox,oy]=port?[ph.x-port.x,ph.y-port.y].map((d,_,v)=>d/Math.hypot(...v)*.48):[0,0];
      h+=`<g data-slide="pirate" data-at="${V.sea.pirate}"${V.ck&&!V.ck.raids?' class="waiting"':''} pointer-events="none"><g transform="translate(${ph.x+ox} ${ph.y+oy})">${pirateShip(V.sea.pirate)}</g></g>`;
    }
    if(V.ck) h+=pieces();
    for(const [i,b] of Object.entries(V.buildings)){
      const {x,y}=B.vertices[i];
      h+=symbols.mark(b.owner,x,y,.128,false,'v'+i);
    }
    for(const [i,u] of Object.entries(V.ck?.units||{})){
      const {x,y}=B.vertices[i];
      h+=symbols.mark(u.owner,x,y,.12,false,'v'+i);
    }
    if(swapPick) h+=window.SwapAnim.boardMarkup(V,selection);
    // Each seat keeps the same flag position as other players arrive.
    if(V.sea?.map==='chase') E.maps.chase.names.forEach((name,index)=>{
      const tile=B.hexes.find(h=>h.island===index+1);
      V.players.forEach((pl,seat)=>{
        if(!pl.landings.includes(index+1)) return;
        const x=tile.x+(seat-(V.players.length-1)/2)*.32;
        h+=`<g transform="translate(${x} ${tile.y-.43})" pointer-events="none">
          <g data-piece="claim-${index}-${seat}"><title>${esc(pl.name)} · ${name} +2 VP</title>
          <path d="M-.12 0V-.42H.18L.09-.29 .18-.16H-.12" fill="${pl.color}" stroke="#132c36" stroke-width=".04"/></g></g>`;
      });
    });
    h+=ghosts(svg,B,T);
    if (svg.lastMarkup !== h) {
      const oldWalls=V.ck && prev?.ck && V.seq>=prev.seq && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? wallNodes(svg) : null;
      svg.innerHTML = h;
      if(oldWalls) animateWalls(svg,oldWalls);
      svg.lastMarkup = h;
      svg.querySelectorAll('[data-piece]').forEach(el=>{
        if (!old.has(el.dataset.piece)) el.classList.add('land');
      });
      slidePieces(svg,B);
      if (botMove) pulseBotMove(svg,prev);
      window.ShipArt.afterDraw(svg, oldShips);
    }
    svg.dataset.kind = building?'preview':T.kind || '';
    lastRoute = T.route || null;
    guard('board focus',()=>syncBoardFocus(T));
    // The optional model layer shares this exact view and the SVG's legal targets.
    svg.modelLayer ??= import('./board3d/view.js?v=build1').catch(error => console.warn('Using 2D', error));
    const snapshot=V;
    svg.modelLayer.then(layer => {
      if(V!==snapshot||!layer)return;
      const looks=mode==='online'?roomPlayers.map(p=>p.look):V.players.map(()=>window.wardrobe?.current);
      layer.sync({...snapshot,looks,connection},botMove);
    });
  }

  // The bandit and pirate glide from their old tile to the new one instead of popping in.
  function slidePieces(svg,B){
    const was=svg.slideAt||{},now={};
    svg.querySelectorAll('[data-slide]').forEach(el=>{
      const key=el.dataset.slide,at=+el.dataset.at;
      now[key]=at;
      const from=B.hexes[was[key]];
      if(was[key]==null||was[key]===at||!from||matchMedia('(prefers-reduced-motion: reduce)').matches||!el.animate) return;
      el.querySelector('[data-piece]')?.classList.remove('land');
      const dx=from.x-B.hexes[at].x,dy=from.y-B.hexes[at].y;
      if(key==='bandit'){
        el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:820,easing:'ease-in-out'});
        return;
      }
      el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:`translate(${dx*.5}px,${dy*.5-.6}px)`,offset:.5},{transform:'none'}],
        {duration:620,easing:'ease-in-out'});
    });
    svg.slideAt=now;
  }

  const openingBoard=$('board');
  function previewOpening(spot){
    openingBoard.querySelector('.openingSpot.chosen')?.classList.remove('chosen');
    spot?.classList.add('chosen');
    openingBoard.showOpening?.(Number(spot?.dataset.v));
  }
  for(const type of ['pointerover','pointerout','focusin','focusout']){
    openingBoard.addEventListener(type,e=>{
      if(e.pointerType==='touch'||confirmBuild.open)return;
      const spot=e.target.closest('.openingSpot');
      if(spot&&(!type.startsWith('pointer')||!openingBoard.contains(document.activeElement)))
        previewOpening(type.endsWith('out')?null:spot);
    });
  }
  let openingChoice=null;
  function cancelOpening(){
    if(!openingChoice)return;
    openingChoice=null;
    confirmBuild.close();
    openingBoard.querySelector('.routeChosen')?.classList.remove('routeChosen');
    delete openingBoard.dataset.routeChoice;
    previewOpening(null);
  }
  function confirmOpening(el){
    const type=openingBoard.dataset.kind, settlement=type==='setupSettlement';
    const e=+el.dataset.e, ship=!settlement&&(lastRoute?lastRoute.isShip(e,seaShip):seaShip);
    const action=settlement?{type,v:+el.dataset.v}:{type,e,ship};
    const city=settlement&&floatingBuild()&&openingBoard.previews.some(p=>p.id===targetId(el)&&p.key==='city');
    const label=city?'City':settlement?'Settlement':ship?'Ship':'Road';
    openingChoice={type,seq:V.seq};
    if(settlement)previewOpening(el);
    else {
      openingBoard.dataset.routeChoice='e'+e;
      openingBoard.querySelector('.routeChosen')?.classList.remove('routeChosen');
      el.classList.add('routeChosen');
    }
    confirmBuild.innerHTML='<button class="primary" data-opening>Confirm</button> <button>Cancel</button>';
    confirmBuild.removeAttribute('aria-describedby');
    confirmBuild.onclick=ev=>{
      const button=ev.target.closest('button');
      if(!button||!openingChoice)return;
      const valid=openingChoice.seq===V?.seq&&openingBoard.dataset.kind===type;
      cancelOpening();
      if(valid&&button.hasAttribute('data-opening'))send(action);
    };
    // Keep the board interactive so another tap can replace the selection.
    if(floatingBuild())floatConfirmation(el,[label]);
    else {
      const rect=el.getBoundingClientRect();
      showConfirm(rect,rect.left+rect.width/2,null,true);
      confirmBuild.querySelector('.primary').focus({preventScroll:true});
    }
    announce.say(label+' spot selected, press Enter to confirm.');
  }
  document.addEventListener('keydown',ev=>{
    if(!openingChoice||document.querySelector('dialog:modal'))return;
    if(ev.key==='Enter'&&ev.repeat)ev.preventDefault();
  });

  const boardSurface=$('board').parentElement;
  let lastPointer;
  boardSurface.addEventListener('pointerdown',e=>{
    if(e.isPrimary)lastPointer=e.pointerType;
  });
  function markPlacement(point){
    const marker=document.createElement('span');
    marker.className='placementRing';
    marker.style.left=point.x+'px';
    marker.style.top=point.y+'px';
    document.body.append(marker);
    confirmBuild.addEventListener('close',()=>marker.remove(),{once:true});
  }
  function confirmPlacement(action,label,point){
    const seq=V.seq;
    confirmBuild.innerHTML='<button>Cancel</button> <button class="primary" data-place></button>';
    confirmBuild.querySelector('[data-place]').textContent='Place '+label;
    confirmBuild.onclick=e=>{
      const button=e.target.closest('button');
      if(!button)return;
      confirmBuild.close();
      if(button.hasAttribute('data-place')&&V?.seq===seq&&$('board').dataset.kind===action.type)send(action);
    };
    markPlacement(point);
    showConfirm({top:point.y-24,bottom:point.y+24},point.x);
  }
  boardSurface.addEventListener('click', (ev) => {
    if(tv) return;
    const svg=$('board'),kind=svg.dataset.kind;
    const touch=!keyActivation&&(ev.pointerType==='touch'||ev.sourceCapabilities?.firesTouchEvents||(ev.detail&&lastPointer==='touch'));
    if(!touch&&!svg.contains(ev.target))return cancelOpening();
    const near=touch&&svg.previews?.length?window.RoutePick.touchSpot(V.board,svg.previews,svg.getScreenCTM(),ev.clientX,ev.clientY,kind==='setupSettlement'):null;
    if(kind==='preview'){
      if(near){
        chooseSpot(near.id,{clientX:near.x,clientY:near.y,touch:true});
        if(confirmBuild.open&&!floatingBuild())markPlacement(near);
        return;
      }
      const pick=svg.pickPreview;
      return chooseSpot(pick?pick(ev):ev.target.closest('[data-spot]')?.dataset.spot,ev);
    }
    // A keyboard choice names its target; a 3D ray through its centre could hit a neighbour.
    const hit=keyActivation?null:near?.id||svg.modelPick?.(ev);
    const el = hit ? $('board').querySelector(`[data-${hit[0]}="${hit.slice(1)}"]`) : ev.target.closest('[data-v],[data-e],[data-h]');
    const knight = ev.target.closest('[data-knight]');
    if (knight && !el && !kind && V?.ck) { openKnight(+knight.dataset.knight, knight); return; }
    if (!kind) return;
    if (!el) return cancelOpening();
    if(kind==='moveRobber'&&el.matches('.moveOption'))return confirmMove(el);
    if(kind==='setupSettlement'||kind==='setupRoad')return confirmOpening(el);
    if(floatingBuild()&&!keyActivation&&(/^(buildRoad|buildSettlement|buildCity)$/.test(kind)||
      (kind==='cities'&&selection.kind==='v')||(kind==='moveShip'&&origin!=null)))return activateTarget(el);
    const freePick=kind==='buildRoad'&&!build;
    if(kind==='cities') {placeOrder(+el.dataset[selection.kind]);return;}
    if(kind==='moveShip'){
      if(origin==null){origin=+el.dataset.e;render();return;}
      const from=origin;origin=build=null;send({type:kind,from,e:+el.dataset.e});return;
    }
    const ship=lastRoute&&el.dataset.e!==undefined?lastRoute.isShip(+el.dataset.e,seaShip):seaShip||build==='ship';
    if(near&&freePick){
      return confirmPlacement({type:kind,ship,e:+el.dataset.e},ship?"ship":"road",near);
    }
    if (/^build/.test(kind)) build = null;
    if (el.dataset.v !== undefined) send({ type: kind, v: +el.dataset.v });
    else if (el.dataset.e !== undefined) send({ type: kind, ship, e: +el.dataset.e });
    else if (el.dataset.h !== undefined) send({ type: kind, h: +el.dataset.h });

  });

  // ---------- keyboard and screen-reader board ----------
  // Legal targets stay the SVG elements every renderer already hits. In 3D the
  // SVG is projected onto the camera, so screen rectangles match the models.
  const prices=$('prices'), priceButton=$('priceButton');
  const shortTable=matchMedia('(max-height:540px)');
  const drawer=$('tableDrawer'), tabs=$('tableTabs');
  let fullBoardBox;
  function syncTableHeight(){
    const turn=$('hud').querySelector('.turn');
    if(shortTable.matches)turn.tabIndex=0;
    else turn.removeAttribute('tabindex');
    openPanel('');
  }
  shortTable.addEventListener('change',syncTableHeight);
  syncTableHeight();
  function openPanel(name){
    if(name&&!shortTable.matches) return;
    if(name!=='actions')prices.hidePopover();
    drawer.dataset.panel=name;
    for(const button of tabs.querySelectorAll('[data-panel]'))
      button.setAttribute('aria-expanded',String(button.dataset.panel===name));
    drawer.scrollTop=0;
  }
  tabs.onclick=e=>{
    const name=e.target.dataset.panel;
    if(e.target===$('moveList')){
      openPanel('');
      window.HexAccessUI.describe(true);
    }else if(name) openPanel(drawer.dataset.panel===name?'':name);
  };
  const LM=window.LegalMoves, NAV=window.BoardNav;
  const boardSvg=$('board'), targetSel='[data-v],[data-e],[data-h],[data-spot]';
  boardSvg.setAttribute('role','group');
  boardSvg.setAttribute('aria-roledescription','board');
  // Project the piece silhouette above the HUD, keeping both edges in CSS pixels.
  const highlight=document.createElementNS(boardSvg.namespaceURI,'svg');
  highlight.id='boardHighlight';
  highlight.setAttribute('aria-hidden','true');
  document.body.append(highlight);
  let highlighted=null;
  // The 3D camera projects around the board origin. A focused 2D viewBox
  // may be cropped and off-centre even when the SVG itself hasn't resized.
  boardSvg.resetFocusFrame=()=>{
    if(fullBoardBox)boardSvg.setAttribute('viewBox',fullBoardBox);
    highlighted=null;
    // Reapply focus once the new renderer has laid out its camera.
    requestAnimationFrame(placeHighlight);
  };
  // Reframe the same choice after rotation or browser zoom.
  new ResizeObserver(()=>{
    highlighted=null;
    placeHighlight();
  }).observe(boardSvg);
  function focusShape(el){
    const id=el.hasAttribute('data-tile')?'h'+el.dataset.tile:targetId(el);
    const i=+id.slice(1), B=V.board;
    if(id[0]==='h') return '<polygon points="'+el.getAttribute('points')+'"/>';
    if(id[0]==='v'){
      const {x,y}=B.vertices[i];
      if(el.classList.contains('ordered'))return `<path transform="translate(${x} ${y})" d="M0-.32 .32 0 0 .32-.32 0Z"/>`;
      return `<path d="${buildingPath(x,y,boardSvg.previews.find(p=>p.id===id)?.key==='city')}"/>`;
    }
    const [a,b]=B.edges[i].v.map(v=>B.vertices[v]);
    const at=`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2})`;
    if(el.querySelector('.shipPiece'))return `<path transform="${at}" d="M-.32 0H.32L.19 .15H-.2Z M-.2-.05L0-.4 .2-.05Z"/>`;
    return `<rect transform="${at} rotate(${window.ShipArt.heading(a,b)})" x="-.41" y="-.09" width=".82" height=".18" rx=".04"/>`;
  }
  let boardOptions=[], boardFocusId=null, keyActivation=false, tileCursor=null, boardFocused=false, highlightFrame=0;
  const detailed=()=>store.get('hx-detail-desc')==='on';
  const targetId=el=>el.dataset.spot||(el.dataset.v!=null?'v'+el.dataset.v:el.dataset.e!=null?'e'+el.dataset.e:'h'+el.dataset.h);
  const boardTargets=()=>[...boardSvg.querySelectorAll(targetSel)].filter(el=>!el.closest('.pieceLift'));
  const centre=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};};
  function spotOptions(){
    // Build mode lists every affordable action at a spot.
    const detail=detailed();
    return [...spots].map(([id,list])=>{
      const i=+id.slice(1), label=id[0]==='v'?LM.vertexLabel(V,i,{detail,me}):LM.edgeLabel(V,i,{detail,me});
      const verb=list.map(r=>r.label).join(' or ');
      const cost=detail?list.map(r=>r.label+' costs '+(Object.entries(r.cost||{}).map(([k,n])=>n+' '+k).join(', ')||'nothing')).join('. '):'';
      return {id,type:id[0],index:i,verb,label,detail:cost,text:verb+': '+label+(cost?'. '+cost:'')};
    });
  }
  function currentOptions(T){
    if(building) return spotOptions();
    // The TV belongs to no seat, so nothing there reads as "yours".
    return LM.options(V,tv?-1:me,T||targets(),{detail:detailed(),seaShip,ships:tv?T?.ships||[]:shipTargets(T||targets())});
  }
  function boardLabel(count){
    const verb=boardOptions.find(o=>o.type!=='p')?.verb;
    return 'Board. '+(count?count+' choices to '+(verb||'choose').toLowerCase()+'. Arrow keys move between them, Enter chooses.':
      'Arrow keys read the tiles. '+(window.HexAccessUI?'Press '+window.HexAccessUI.keyText('describe')+' to describe the board.':''));
  }
  function syncBoardFocus(T){
    const previous=boardOptions;
    boardOptions=currentOptions(T);
    $('moveList').disabled=!boardOptions.length;
    if(boardOptions.length&&previous[0]?.verb!==boardOptions[0].verb&&drawer.dataset.panel==='actions')openPanel('');
    // Drawing the board restores the full viewBox, including on unrelated updates.
    if(shortTable.matches)highlighted=null;
    const byId=new Map(boardOptions.map(o=>[o.id,o]));
    const els=boardTargets();
    const lost=document.activeElement===document.body||!document.activeElement;
    const had=boardFocused&&(boardSvg.contains(document.activeElement)||lost);
    let current=null;
    for(const el of els){
      const id=targetId(el), o=byId.get(id);
      el.setAttribute('role','button');
      el.setAttribute('aria-label',o?o.verb+': '+o.label:'Choose spot '+id);
      if(o?.detail) el.setAttribute('aria-description',o.detail); else el.removeAttribute('aria-description');
      el.querySelector('title')?.remove();
      el.tabIndex=-1;
      if(id===boardFocusId) current=el;
    }
    // Numbers, harbours and art are read through tiles and the board description.
    for(const child of boardSvg.children){
      if(child.matches(targetSel)||child.querySelector(targetSel)) child.removeAttribute('aria-hidden');
      else child.setAttribute('aria-hidden','true');
    }
    if(!current&&els.length&&had){
      const items=els.map(el=>({el,...centre(el)}));
      current=NAV.first(items).el;
    }
    if(!current&&els.length) current=els[0];
    if(current){ current.tabIndex=0; boardSvg.tabIndex=-1; }
    else boardSvg.tabIndex=0;
    if(els.length) tileCursor=null;
    boardSvg.setAttribute('aria-label',boardLabel(els.length));
    if(had&&current&&document.activeElement!==current&&!document.querySelector('dialog:modal')) focusTarget(current);
    else if(had&&!current&&lost) boardSvg.focus({preventScroll:true});
    placeHighlight();
  }
  function focusTarget(el){
    for(const other of boardTargets()) other.tabIndex=other===el?0:-1;
    boardSvg.tabIndex=-1;
    boardFocusId=targetId(el);
    el.focus({preventScroll:true});
    boardSvg.focusPreview?.(boardFocusId);
    placeHighlight();
  }
  function placeHighlight(){
    cancelAnimationFrame(highlightFrame);
    const active=document.activeElement;
    let el=null;
    if(boardSvg.contains(active)&&active!==boardSvg&&active.matches(targetSel)) el=active;
    else if(active===boardSvg&&tileCursor!=null) el=boardSvg.querySelector(`[data-tile="${tileCursor}"]`);
    if(!el||$('game').classList.contains('hidden')){
      highlighted=null;
      if(!$('buildConfirm').open&&fullBoardBox&&boardSvg.getAttribute('viewBox')!==fullBoardBox)boardSvg.setAttribute('viewBox',fullBoardBox);
      highlight.replaceChildren();
      return;
    }
    if(highlighted!==el){
      highlighted=el;
      openPanel('');
      const wrap=boardSvg.parentElement;
      if(wrap.classList.contains('modelBoard'))boardSvg.panFocus?.(el);
      else if(shortTable.matches&&fullBoardBox){
        const [,,w,h]=fullBoardBox.split(' ').map(Number);
        const zoom=Math.min(3,Math.max(1,42/Math.min(boardSvg.clientWidth/w,boardSvg.clientHeight/h)));
        const {x,y}=centre(el);
        const p=new DOMPoint(x,y).matrixTransform(boardSvg.getScreenCTM().inverse());
        const start=(x,size)=>Math.max(-size/2,Math.min(size/2-size/zoom,x-size/(2*zoom)));
        boardSvg.setAttribute('viewBox',[start(p.x,w),start(p.y,h),w/zoom,h/zoom].join(' '));
      }
      else if(wrap.scrollWidth>wrap.clientWidth||wrap.scrollHeight>wrap.clientHeight){
        el.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      // A 3D model already carries the highlight on its own silhouette.
      // Keep the projected fallback when HUD controls obscure that model.
      const {x,y}=centre(el);
      const native=!shortTable.matches&&wrap.classList.contains('modelBoard')&&el.classList.contains('buildGhost')&&
        !document.elementsFromPoint(x,y).some(node=>node.closest('#hud,#tools,#dock,#hand'));
      highlight.style.display=native?'none':'';
      const shape=focusShape(el);
      highlight.innerHTML=`<g><g stroke="#351127" stroke-width="7" fill="none">${shape}</g>
        <g stroke="#fff2a8" stroke-width="3" fill="#ffdf69" fill-opacity=".35">${shape}</g></g>`;
    }
    // A gesture or a late camera reset can move a stationary focus target.
    if(shortTable.matches&&boardSvg.parentElement.classList.contains('modelBoard')){
      const box=boardSvg.parentElement.getBoundingClientRect(),{x,y}=centre(el);
      if(x<box.left+6||x>box.right-6||y<box.top+6||y>box.bottom-6)boardSvg.panFocus?.(el);
    }
    const m=boardSvg.getScreenCTM();
    if(m)highlight.firstChild.setAttribute('transform',`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`);
    // Follow camera moves in 3D.
    highlightFrame=requestAnimationFrame(placeHighlight);
  }
  function moveTile(key){
    const tiles=[...boardSvg.querySelectorAll('[data-tile]')].map(el=>({id:+el.dataset.tile,el,...centre(el)}));
    if(!tiles.length) return;
    const cur=tiles.find(t=>t.id===tileCursor);
    const next=cur?NAV.nearest(cur,tiles,key):NAV.first(tiles);
    if(!next) return;
    tileCursor=next.id;
    placeHighlight();
    announce.say(LM.hexLabel(V,next.id,{detail:true,me})+'. '+neighbourText(next.id));
  }
  function neighbourText(h){
    const hx=V.board.hexes[h];
    const near=V.board.hexes.map((o,i)=>({o,i})).filter(({o,i})=>i!==h&&o.res!=='sea'&&Math.hypot(o.x-hx.x,o.y-hx.y)<1.9);
    return near.length?'Neighbours: '+near.map(({o})=>LM.name(o.res)+(o.num?' '+o.num:'')).join(', ')+'.':'';
  }
  boardSvg.addEventListener('focusin',e=>{
    boardFocused=true;
    if(e.target.matches?.(targetSel)){ boardFocusId=targetId(e.target); boardSvg.focusPreview?.(boardFocusId); }
    placeHighlight();
  });
  document.addEventListener('focusin',e=>{ if(!boardSvg.contains(e.target)&&!e.target.closest?.('dialog')) boardFocused=false; });
  boardSvg.addEventListener('focusout',()=>requestAnimationFrame(()=>{
    if(!boardSvg.contains(document.activeElement)){ boardSvg.focusPreview?.(null); placeHighlight(); }
  }));
  boardSvg.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||tv) return;
    const els=boardTargets();
    if(NAV.DIRS[e.key]){
      e.preventDefault();
      if(!els.length) return moveTile(e.key);
      const items=els.map(el=>({id:targetId(el),el,...centre(el)}));
      const cur=items.find(i=>i.el===document.activeElement);
      const next=cur?NAV.nearest(cur,items,e.key):NAV.first(items);
      if(next) focusTarget(next.el);
      return;
    }
    if(e.key==='Home'||e.key==='End'){
      if(!els.length) return;
      e.preventDefault();
      focusTarget(e.key==='Home'?els[0]:els.at(-1));
      return;
    }
    const el=e.target.closest?.(targetSel);
    if((e.key==='Enter'||e.key===' ')&&el&&!e.repeat){ e.preventDefault(); activateTarget(el); }
  });
  function keyClick(el){
    const id=targetId(el);
    const live=el.isConnected?el:boardTargets().find(x=>targetId(x)===id);
    if(!live) return;
    keyActivation=true;
    try{ live.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true})); }
    finally{ keyActivation=false; }
  }
  // Enter previews (focus already shows the hover preview) and opens the same
  // confirmation a touch player sees; Enter again confirms, Escape cancels.
  function activateTarget(el){
    const kind=boardSvg.dataset.kind, id=targetId(el);
    focusTarget(el);
    if(kind==='setupSettlement'||kind==='setupRoad')return confirmOpening(el);
    const focusPrimary=()=>confirmBuild.open&&confirmBuild.querySelector('.primary')?.focus();
    // A keyboard confirmation stays open across unrelated redraws of the same move.
    confirmBuild.dataset.keyboard='1';
    confirmBuild.addEventListener('close',()=>delete confirmBuild.dataset.keyboard,{once:true});
    if(kind==='preview'){ const c=centre(el); chooseSpot(id,{clientX:c.x,clientY:c.y}); return focusPrimary(); }
    if(kind==='moveRobber'){ confirmMove(el); return focusPrimary(); }
    if(kind==='moveShip'&&origin==null) return keyClick(el);
    const o=boardOptions.find(o=>o.id===id), seq=V.seq;
    confirmBuild.innerHTML=`<div><strong>${esc(o?o.label:'This spot')}</strong>${o?.detail?'<br><small>'+esc(o.detail)+'</small>':''}</div>
      <button class="primary" data-key-go>${esc(o?.verb||'Confirm')}</button> <button>Cancel</button>`;
    confirmBuild.onclick=ev=>{
      const b=ev.target.closest('button');
      if(!b) return;
      confirmBuild.close();
      if(b.hasAttribute('data-key-go')&&V?.seq===seq) keyClick(el);
    };
    if(floatingBuild()&&id[0]!=='h'){
      const preview=boardSvg.previews.find(p=>p.id===id);
      return floatConfirmation(el,[selection?.label||preview?.key||o?.verb||kind]);
    }
    const r=el.getBoundingClientRect();
    showConfirm(r,r.left+r.width/2);
    focusPrimary();
  }
  // Focus a target by id (from the Describe board list) and open its confirmation.
  function chooseTarget(id){
    if(id[0]==='p') return $('actions').querySelector(`[data-a=steal][data-t="${id.slice(1)}"]`)?.click();
    const el=boardTargets().find(x=>targetId(x)===id);
    if(!el) return toast('That spot is no longer available');
    boardFocused=true;
    activateTarget(el);
  }
  function focusBoard(){
    if($('game').classList.contains('hidden')) return;
    boardFocused=true;
    const els=boardTargets();
    const el=els.find(x=>targetId(x)===boardFocusId)||(els.length?NAV.first(els.map(el=>({el,...centre(el)}))).el:null);
    if(el) focusTarget(el); else { boardSvg.tabIndex=0; boardSvg.focus({preventScroll:true}); }
  }

  // ---------- table rendering ----------
  // True when the free route in hand may be a road or a ship.
  function routeChoice() {
    return !!(V.sea&&!V.pending?.piece&&myTurn()&&(V.phase==='setup'&&V.setup.need==='road'||V.pending?.type==='roadBuilding')&&
      myPl().pieces.ship&&E.legalShips(V,me).length&&myPl().pieces.road&&E.legalRoads(V,me).length);
  }
  function statusText() {
    if (V.phase === 'over') return [`🏆 ${V.players[V.winner].name} wins!`, V.winner === me];
    const cur = V.players[V.current].name, mine = myTurn();
    if(selection) return [window.SwapAnim?.status(V,selection)||(selection.metro?selection.label:selection.label+' · choose a highlighted spot'),true];
    if(V.pending?.type==='choice') return V.pending.player===me?[window.createCities?.titleOf?window.createCities.titleOf(V.pending.title):V.pending.title,true]:[V.players[V.pending.player].name+' is resolving an event',false];
    if(V.ck && V.phase==='setup' && V.setup.step>=V.players.length && V.setup.need==='settlement')
      return mine?['Place your starting city',true]:[cur+' is placing a city',false];
    if(V.pending?.type==='gold')return [V.pending.player===me?window.CardPick.goldPick(V,me,E.RES).head:'Waiting for gold choice',V.pending.player===me];
    if(build==='move')return [origin==null?'Pick an open ship':'Choose a new sea route',true];
    if(V.sea&&V.phase==='setup'&&V.setup.need==='road')return [mine?(routeChoice()?'Place a road or a ship':'Place a road next to it'):cur+' is placing a route',mine];
    if (V.phase === 'setup') return mine ? [V.setup.need === 'settlement' ? 'Place a settlement on a white spot' : 'Place a road next to it', true] : [`${cur} is placing a ${V.setup.need}…`, false];
    const pd = V.pending;
    if (pd) {
      if (pd.type === 'discard') return pd.need[me] ? [`Discard ${pd.need[me]} cards`, true] : ['Choosing discards · '+Object.keys(pd.need).map(i=>V.players[i].name).join(', '), false];
      if (pd.type === 'robber') {
        const pick=pd.only||robberPick;
        if(!mine) return [`${cur} is moving the ${pd.only||(V.sea?'bandit or pirate':'bandit')}…`, false];
        if(mobile.matches) return [!V.sea?'Move the bandit · tap a tile':
          pick==='pirate'?'Move pirate · tap a sea tile':pick==='bandit'?'Move bandit · tap a land tile':'Move the bandit or pirate', true];
        if(!V.sea) return ['Move the bandit: click a tile', true];
        return [pick==='pirate'?'Move the pirate: click a sea tile':pick==='bandit'?'Move the bandit: click a land tile':'Move the bandit (land) or the pirate (sea)', true];
      }
      if (pd.type === 'steal') return mine ? [pd.pirate?'Choose a ship owner to rob':'Choose who to steal from', true] : [`${cur} is stealing…`, false];
      if (pd.type === 'roadBuilding' && mine && V.sea) return ['Free '+(routeChoice()?'road or ship':pd.piece==='ship'||seaShip?'ship':'road')+' · '+pd.left+' left',true];
      if (pd.type === 'roadBuilding') return mine ? [`Place ${pd.left} free road${pd.left > 1 ? 's' : ''}`, true] : [`${cur} is building roads…`, false];
    }
    if (V.trade) return [offerStatus(),E.awaited(V).includes(me)];
    if (mine) {
      if (!V.rolled) return ['Your turn — roll the dice', true];
      if (build) return [`Click where to build a ${build}`, true];
      if(V.partner) return ['Build, play a card or trade with the bank',true];
      return ['Build, trade, or end your turn', true];
    }
    return [`${cur}'s turn`, false];
  }

  // The phone header grows when either disclosure opens. Keep the board,
  // controller and prompts below the actual rows, including wrapped text.
  const sizeHud=entries=>{
    for(const {target,contentRect} of entries)
      $('game').style.setProperty(target.id==='hud'?'--hud-height':'--banner-height',contentRect.height+'px');
  };
  // On TV the banner height resizes the observed board. Defer that write to avoid a WebKit observer loop.
  const hudObserver=new ResizeObserver(entries=>tv?requestAnimationFrame(()=>sizeHud(entries)):sizeHud(entries));
  hudObserver.observe($('hud'));
  hudObserver.observe($('hud').querySelector('.turn'));
  const seatToggle=$('seatToggle');
  seatToggle.onclick=()=>{
    const open=seatToggle.getAttribute('aria-expanded')!=='true';
    seatToggle.setAttribute('aria-expanded',String(open));
    seatToggle.setAttribute('aria-label',open?'Collapse player list':'Show all players');
    seatToggle.textContent=open?'−':'+';
  };
  function knightBadge(p) {
    const active=p.army.filter(k=>k.active).length;
    const label=`${active} knight${active===1?'':'s'} active (strength ${p.knights})`;
    return `<span class="knightBadge" role="img" title="${label}" aria-label="${label}">⚔︎${p.knights}<b>♞︎${active}</b></span>`;
  }

  function playerIdentity(i){
    const p=V.players[i];
    const bot=isBot(i), standIn=bot && !roomPlayers[i].bot;
    const photo=bot && !standIn?'art/robot.svg':(mode==='online'?extras.remote:extras.local)[i];
    const portrait=photo?`<img src="${photo}" alt="${bot?'Computer player':''}" class="avatar" style="border-color:${p.color}">`:`<span class="pdot" style="background:${p.color}"></span>`;
    const online = bot || mode !== 'online' || !roomPlayers[i] || roomPlayers[i].online;
    return {bot,standIn,portrait,online};
  }

  function renderLeaderboard(){
    const active=E.activeSeat(V);
    const paired=V.grand && V.phase==='main';
    $('leaderRows').innerHTML=E.turnOrder(V).map(i=>{
      const {bot,standIn,portrait,online}=playerIdentity(i);
      const {publicVP,stats,awards,privateScore}=leaderboardStats(V,i,me);
      const current=V.current===i && V.phase!=='over';
      const tags=[i===me && 'You',standIn?'Bot sub':bot?'Bot':!online?'Offline':'',
        current && 'Turn',paired && i===E.seatAfter(V,active,3) && 'Partner'].filter(Boolean);
      return `<li${current?' aria-current="true"':''}>
        <div>${portrait}<strong>${symbols.prefix(i)}${esc(V.players[i].name)}</strong>
          <b>${publicVP} public VP</b></div>
        ${tags.length?'<small>'+tags.join(' · ')+'</small>':''}
        <span>${stats.join(' · ')}</span>
        ${awards.length?'<b>'+esc(awards.join(' · '))+'</b>':''}
        ${privateScore?'<em>'+privateScore+'</em>':''}
      </li>`;
    }).join('');
  }

  function renderPlayers() {
    if($('leaderboard').open) renderLeaderboard();
    $('game').classList.toggle('grand',!!V.grand);
    $('game').classList.toggle('placing',V.phase==='setup');
    const thinking=tv?V.actor:thinkingSeat();
    const active=E.activeSeat(V);
    $('players').innerHTML = E.turnOrder(V).map(i => {
      const p=V.players[i];
      const role=V.grand && V.phase==='main' && (i===active?'Turn':i===E.seatAfter(V,active,3)?'Partner':'');
      const {bot,standIn,portrait,online}=playerIdentity(i);
      const control=standInControl(i);
      const hidden=p.totalVP!=null&&p.totalVP!==p.vp?`<small>${p.vp} public</small>`:'';
      const crown=p.vp>Math.max(...V.players.filter(q=>q!==p).map(q=>q.vp))?'<span class="leaderMark" title="Public points leader">♛</span> ':'';
      const awards=(V.longestRoad===i?'<span role="img" aria-label="Longest Route" title="Longest Route">◆</span>':'')+
        (V.largestArmy===i?'<span role="img" aria-label="Strongest Guard" title="Strongest Guard">♞</span>':'');
      const tags=(i === me && !tv ? '<small>(you)</small> ' : '')+(standIn ? '<span class="standInTag" title="A bot is playing this seat until its player returns">Bot</span>' : online ? '' : '<span class="offline">offline</span>');
      return `<div role="listitem" data-player="${i}" class="pcard ${role?'paired ':''}${V.current === i && V.phase !== 'over' ? 'cur' : ''}${online ? '' : ' off'}${standIn ? ' standIn' : ''}">
        ${role?`<span class="pairRole">${i===V.current?'▶ ':''}${role}</span>`:V.current===i && V.phase!=='over'?'<span class="turnMark" role="img" aria-label="Current turn">▶</span>':''}
        ${V.ck?`<div class="armyPortrait">${portrait}${knightBadge(p)}</div>`:portrait}
        <div class="pinfo" style="flex:1;min-width:0">
          <div class="pfan"><span data-fans="${i}"></span></div><div class="pname" title="${esc(p.name)}">${awards}<span class="pn">${standIn?'<span class="standInMark" aria-hidden="true">🤖</span>':''}${symbols.prefix(i)}${crown}${esc(p.name)}</span>${bot && i===thinking?'<span class="thinking" role="img" aria-label="Thinking"><i></i><i></i><i></i></span>':''}${tags?` <span class="ptags">${tags}</span>`:''}</div>${control?`<div class="seatHost">${control}</div>`:''}
          <div class="pstats"><span title="${V.ck?'Resources and commodities':'Resource cards'}" >🂠 ${p.resCount}</span><span title="${V.ck?'Progress cards':'Development cards'}">✦ ${p.devCount}</span><span title="${V.ck?'Active strength'+(p.idle?' · '+p.idle+' inactive knight'+(p.idle>1?'s':''):''):'Knights played'}" >⚔ ${p.knights}${V.ck&&p.idle?`<i class="idle"> · ${p.idle} zz</i>`:''}</span><span title="Longest route">🛤 ${p.roadLen}</span>
          ${V.longestRoad === i ? '<span class="badge">Longest Route</span>' : ''}${V.largestArmy === i ? '<span class="badge">Strongest Guard</span>' : ''}</div>
          ${V.sea?.map==='chase'?`<small class="islandScore">Islands · ${p.landings.length} × 2 = ${2*p.landings.length} VP</small>`:''}
        </div>
        ${V.ck?trackMini(i):''}<button class="pvp" data-popup="scoreDetail" data-seat-index="${i}" aria-describedby="scoreHint" aria-label="${p.totalVP??p.vp} / ${V.vpTarget} VP${hidden?', '+p.vp+' public':''}, ${esc(p.name)}">${p.totalVP != null ? p.totalVP : p.vp}<em> / ${V.vpTarget}<span class="vpw"> VP</span></em>${hidden}</button>
      </div>`;
    }).join('');
    // Card fans keep their elements between renders so cards can slide in and out.
    guard('card fans',()=>window.HandFans?.mount($('players'),V,{progressLimit:CR?.progressLimit,viewer:me}));
  }

  function showScore(i){
    const player=V.players[i];
    const pieces=Object.values(V.buildings).filter(b=>b.owner===i);
    const cities=pieces.filter(b=>b.type==='city').length;
    const rows=[
      ['Settlements',pieces.length-cities],['Cities',2*cities],
      ['Longest Route',V.longestRoad===i?2:0],['Strongest Guard',V.largestArmy===i?2:0],
      ['Revealed cards',player.revealedVP||0],
      ['Island landings',V.sea?player.landings.length*E.maps[V.sea.map].bonus:0]
    ];
    const bonus=player.vp-rows.reduce((sum,[,n])=>sum+n,0);
    if(bonus) rows.push(['Scenario bonuses',bonus]);
    if(!tv && i===me && player.totalVP>player.vp) rows.push(['Private cards',player.totalVP-player.vp]);
    $('scoreTitle').textContent=player.name;
    $('scoreItems').innerHTML=rows.filter(([,points],index)=>points||index<2)
      .map(([name,n])=>`<li>${name}<b>${n} VP</b></li>`).join('');
    $('scoreTotal').textContent=(i===me&&!tv?player.totalVP:player.vp)+' of '+V.vpTarget+' VP';
  }

  const menu=$('tableMenu'),menuTabs=[...$('menuTabs').children];
  // Reuse the settings dialog without exposing game actions before a match.
  $('homeSettings').onclick=()=>{
    $('gameTab').hidden=true;
    if($('gameTab').getAttribute('aria-selected')==='true') selectSegment($('accessTab'));
    openPopup(menu);
  };
  menu.addEventListener('close',()=>{
    if(!$('gameTab').hidden)return;
    $('gameTab').hidden=false;
    selectSegment(menuTabs.find(tab=>tab.id===store.get('hx-menu-tab'))||menuTabs[0]);
  });
  let menuResize;
  menu.addEventListener('close',()=>menuResize?.cancel());
  selectSegment(menuTabs.find(tab=>tab.id===store.get('hx-menu-tab'))||menuTabs[0]);
  menuTabs.forEach(tab=>{
    tab.onclick=()=>{
      // Start at the visible height even if another tab is still animating.
      const from=menu.getBoundingClientRect().height;
      menuResize?.cancel();
      selectSegment(tab);
      store.set('hx-menu-tab',tab.id);
      const to=menu.getBoundingClientRect().height;
      if(from!==to && menu.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        menuResize=menu.animate({height:[from+'px',to+'px']},{duration:250,easing:'ease-out'});
      }
    };
  });

  $('leaderboard').addEventListener('close',()=>{
    if(!$('leaderboard').open) $('leaderRows').replaceChildren();
  });

  const popups = ['scoreDetail','leaderboard','journal','workshop','cards','tableMenu','eventBox','tracks','cardGuide'].map($).filter(Boolean);
  function closePopups() { prices.hidePopover(); popups.forEach(dialog=>dialog.close()); }
  // A pick clears the tilted fan and its hand-limit badge. A castle off to
  // the side shouldn't push the pick up into the middle of the board.
  const shown=el=>{ if(!el||el.hidden) return null; const r=el.getBoundingClientRect(); return r.height&&getComputedStyle(el).visibility!=='hidden'?r:null; };
  function placeDock(el) {
    const parts=[...$('hand').querySelectorAll('.card'),$('safety')].map(shown).filter(Boolean);
    const castle=shown($('dockStack'))||shown($('myTracks')),sheet=el===$('modal')?$('modalCard'):el;
    const strip=castle && castle.left<sheet.getBoundingClientRect().right+6?castle:null;
    const top=window.CardPick.anchorTop(parts.map(r=>r.top),strip,shown($('dock'))?.top);
    el.style.setProperty('--dock-bottom',window.CardPick.dockBottom(top,innerHeight,10)+'px');
    // Cards deal in with an animation; measure again once they land.
    const moving=($('hand').getAnimations?.({subtree:true})||[]).filter(a=>a.effect?.getComputedTiming().endTime!==Infinity);
    if (moving.length && !el._settling) {
      el._settling=true;
      Promise.allSettled(moving.map(a=>a.finished)).then(()=>{ el._settling=false; requestAnimationFrame(()=>placeDocks()); });
    }
  }
  function placeDocks() {
    if ($('eventBox').open && $('eventBox').classList.contains('dock')) placeDock($('eventBox'));
    if ($('modal').classList.contains('dock') && !$('modal').classList.contains('hidden')) placeDock($('modal'));
    window.GateCards?.place?.();
  }
  function openPopup(dialog) {
    if (dialog.classList.contains('dock')) { dialog.show(); placeDock(dialog); window.GateCards?.place?.(); }
    else dialog.showModal();
    if(dialog===$('eventBox')&&dialog.classList.contains('dock')) $('eventChoices').querySelector('button:enabled')?.focus({preventScroll:true});
  }
  addEventListener('resize',placeDocks);
  $('hand').addEventListener('animationend',()=>window.GateCards?.place?.());
  document.addEventListener('click', e=>{
    const trigger=e.target.closest('[data-popup]');
    if (trigger && !trigger.disabled) {
      if(trigger.id==='buildBtn'&&desktop.matches&&!tv){
        closePopups();
        if(building)exitBuild();else building=true;
        render();
        return;
      }
      if(building && trigger.id==='devBtn'){exitBuild();render();}
      const dialog=$(trigger.dataset.popup);
      if(dialog===$('leaderboard')){
        // Touch Safari doesn't focus tapped buttons. Give the dialog a return target.
        trigger.focus({preventScroll:true});
        renderLeaderboard();
      }
      if(dialog===$('scoreDetail')) showScore(+trigger.dataset.seatIndex);
      if(dialog===$('eventBox')) dialog.dataset.shown=String(V.seq);
      closePopups();
      if (dialog===$('tracks')) {
        tracksTab=trigger.dataset.tracksTab||(trigger.id==='myTracks'||trigger.classList.contains('tracksLink')?'status':'book');
        dialog.classList.toggle('fromCastle',trigger.id==='myTracks');
        focusedDistrict=e.target.closest('[data-district]')?.dataset.district;
        $('tracksBody').replaceChildren();
        renderTracks();
      }
      if(dialog===$('cardGuide')&&CF) $('cardGuideBody').innerHTML=CF.gallery(cardMode());
      openPopup(dialog);
      if(dialog===$('workshop'))positionPanel();
      if(dialog===$('tracks')){
        $('castleFrame').scrollTop=0;
        if(focusedDistrict) focusWard(focusedDistrict);
        if(trigger.id==='myTracks') flyCastle();
        if(trigger.id==='watch') $('defense')?.scrollIntoView({block:'start'});
      }
      if (dialog===$('journal')) {
        extras.clearSpeech?.();
        $('historyBtn').classList.remove('unread');
        $('log').scrollTop=$('log').scrollHeight;
      }
    }
    if (e.target.closest('[data-close]')) dismissPopup(e.target.closest('dialog'));
    if (popups.includes(e.target)) {
      const {left,right,top,bottom}=e.target.getBoundingClientRect();
      if (e.clientX<left || e.clientX>right || e.clientY<top || e.clientY>bottom) dismissPopup(e.target);
    }
  });

  function renderDice(){
    $('result').innerHTML = V.dice ?
      V.dice.map(TableDice.face).join('')+(V.ck?TableDice.eventFace(V.ck.event):'')+`<b>${V.dice[0]+V.dice[1]}</b>` : '';
  }
  const dockPaths={
    cards:'M5 17H3V3h12v2 M8 7h12v14H8z M14 11l2 3-2 3-2-3z',
    build:'M3 11l9-8 9 8 M5 10v11h5v-7h4v7h5V10',
    lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
    market:'M3 8h17l-5-5 M21 16H4l5 5',
    roll:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3z M8 8h.1 M16 8h.1 M12 12h.1 M8 16h.1 M16 16h.1',
    endTurn:'M3 12h14l-6-6 M17 12l-6 6 M21 5v14'
  };
  function dockIcon(name){
    return `<svg class="dockIcon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${dockPaths[name]}"/></svg>`;
  }
  function renderActions() {
    // Decoration first but fenced off: the moves below must draw even if a helper script
    // (dice.js, gates.js) failed to load in this browser.
    guard('dice result',()=>{
      // Your hand against the 7-roll limit, shown all game. A server from before handStatus
      // only sends handWarning, so work it out from this view (own cards, public walls) then.
      const hand=V.handStatus!==undefined?V.handStatus:E.handStatus?E.handStatus(V,me):V.handWarning&&{...V.handWarning,level:V.handWarning.over?'over':'limit'};
      const badge=$('safety');
      badge.classList.toggle('risk',!!hand?.over);
      badge.classList.toggle('safe',hand?.level==='safe');
      // Two parts so the badge can stack them beside the fan on wide screens; a safe hand needs only the count.
      badge.innerHTML=!hand?'':hand.level==='safe'?`<b>Hand ${hand.held}/${hand.limit}</b>`:
        `<b>Hand ${hand.held}/${hand.limit}</b><i> · </i><span>${bandit}${hand.over?`Lose ${hand.lose} on 7`:'At limit'}</span>`;
      badge.title=!hand?'':`${hand.held} of ${hand.limit} cards before a 7 costs you half your hand`;
      renderDice();
    });
    const action=(a,label,cls='primary')=>`<button class="${cls}" data-a="${a}">${label}</button>`;
    const robberModes=$('robberModes');
    robberModes.hidden=true;
    let h='';
    if (V.phase==='over') h=(V.chronicle?action('recap','Match report'):'')+action('backMenu','Back to menu','')+(mode==='online'?action('rematch','Rematch'):action('newLocal','New game'));
    else if (build) h=action('cancelBuild','Cancel placement','');
    else if (V.phase==='main' && myTurn() && !V.trade) {
      const pd=V.pending;
      if (!pd) h=V.rolled?action('endTurn',dockIcon('endTurn')+'End turn'):action('roll',dockIcon('roll')+'Roll dice');
      else if (pd.type==='roadBuilding') h=action('endRoadBuilding','Done');
      else if (pd.type==='steal') h=pd.cands.map(c=>`<button data-a="steal" data-t="${c}">${pd.pirate?'':bandit}Steal from ${symbols.prefix(c)}${esc(V.players[c].name)}</button>`).join('');
      else if (pd.type==='robber' && V.sea && !pd.only){
        robberModes.hidden=false;
        selectSegment(robberModes.querySelector(`[data-k="${robberPick||''}"]`));
      }
    }
    if (V.pending?.type!=='robber') robberPick=null;
    if(V.ck && V.phase==='main' && myTurn() && V.rolled && !V.pending && !V.trade && !build && myPl().devCount>4)
      h='<button data-popup="cards">Reduce hand</button>';
    if(V.pending?.type==='discard'&&V.pending.need[me])h=action('showDiscard','Discard cards');
    $('actions').innerHTML=h;
    const choice=routeChoice();
    $('fleet').innerHTML=!window.RoutePick&&choice?action('switchRoute',seaShip?'Use road':'Use ship'):'';
    const pick=$('routePick');
    if(pick){
      pick.hidden=!window.RoutePick||!choice;
      if(!pick.hidden) selectSegment(pick.querySelectorAll('button')[seaShip?1:0]);
    }
    $('devBtn').hidden = !!build || !!V.trade || V.phase!=='main' || !!V.pending;
    $('devBtn').innerHTML=dockIcon('cards')+'<span class="dockLabel">Cards</span><span class="dockCount">'+myPl().devCount+'</span>';
    guard('new cards',()=>{
      const newCards=V.ck?window.GateCards?.sync(me,myPl().dev).length||0:0;
      $('devBtn').classList.toggle('fresh',!!newCards);
      if(newCards) $('devBtn').insertAdjacentHTML('beforeend',`<span class="newMark">${newCards} new</span>`);
      $('cardsHint').textContent=V.ck?'Progress cards':'Development cards. Army, '+myPl().knights;
    });
    if ($('devBtn').hidden) $('cards').close();
    renderRollPrompt();
  }

  // A centred shortcut complements the dock before rolling.
  const rollPrompt=document.createElement('div');
  rollPrompt.id='rollPrompt'; rollPrompt.hidden=true;
  rollPrompt.innerHTML='<button class="primary" data-a="roll"><span class="pips" aria-hidden="true"><i></i><i></i></span>Roll dice</button><div class="rollOptions"></div>';
  $('game').append(rollPrompt);
  let rollAsked=null, rollDismissed=null;
  // From rollPrompt.js, with the same value inline so a missing helper script can't strand a roll.
  const ROLL_WATCHDOG_MS=window.RollPrompt?.ROLL_WATCHDOG_MS||9000;
  let promptOptions;
  function renderRollPrompt() {
    const show=!!window.RollPrompt?.shouldShow?.({view:V,me,build,rolling,rollAsked,dismissed:rollDismissed,passOpen:!$('pass').classList.contains('hidden')});
    // The dock keeps its Roll as a fallback; it becomes secondary while the prompt shows.
    const dockRoll=$('actions').querySelector('[data-a=roll]');
    if (dockRoll) dockRoll.classList.toggle('primary',!show);
    if (show) {
      const options=rollPrompt.lastElementChild;
      const html=(V.preRollCards||[]).map(c=>{
        const attr=V.ck?'data-popup="cards"':`data-a="playDev" data-c="${esc(c)}"`;
        return `<button ${attr}>${dockIcon('cards')}Play ${esc(V.ck?cardName(c):E.DEV_NAMES[c])}</button>`;
      }).join('');
      if (promptOptions!==html) {
        options.innerHTML=html;
        promptOptions=html;
      }
    }
    if (show===!rollPrompt.hidden) return;
    rollPrompt.hidden=!show;
    if (!show) return;
    const button=rollPrompt.firstChild;
    if (!document.activeElement || document.activeElement===document.body || $('game').contains(document.activeElement))
      button.focus({preventScroll:true});
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Enter from the dock, where the roll button normally sits.
    const from=$('dock').getBoundingClientRect(), to=button.getBoundingClientRect();
    const dx=from.right-to.width*.25-(to.left+to.width/2), dy=from.top+from.height/2-(to.top+to.height/2);
    button.animate([{transform:`translate(${dx}px,${dy}px) scale(.35)`,opacity:0},{opacity:1,offset:.35},{transform:'none',opacity:1}],
      {duration:560,easing:'cubic-bezier(.2,.9,.3,1.15)'});
  }
  // The prompt dims the rest of the table. Tapping the dimmed part (or Escape) sends it back to
  // the dock for this roll, so the board, hand and menus are usable and the dock Roll still works.
  function dismissRollPrompt() {
    rollDismissed=V.seq;
    renderRollPrompt();
    $('actions').querySelector('[data-a=roll]')?.focus({preventScroll:true});
  }
  rollPrompt.addEventListener('click',e=>{
    if (!e.target.closest('button')) { dismissRollPrompt(); return; }
    if (e.target.closest('.rollOptions')) {
      dismissRollPrompt();
      if (V.ck) requestAnimationFrame(()=>$('devBox').querySelector('.alchemy [data-step]')?.focus());
      return;
    }
    // Hide straight away; bring it back if the roll is refused.
    const seq=rollAsked=V.seq;
    rollPrompt.hidden=true;
    setTimeout(()=>{ if (rollAsked===seq && V?.seq===seq) { rollAsked=null; renderActions(); } },2500);
  });


  // The hand-limit badge (#safety) lives in #hand too, so only touch .card children.
  const cards=()=>[...$('hand').querySelectorAll('.card')];
  function handFace(r) {
    const url=CF?.art(r);
    return url?`<span class="cardArt"><img src="${esc(url)}" alt="${r}" draggable="false"></span>`:icon(r);
  }
  function renderHand() {
    const pl=myPl();
    if (!pl.res) { cards().forEach(card=>card.remove()); return; }
    // Keep each stack mounted across chat messages and other unrelated updates.
    if (!cards().length) {
      $('hand').insertAdjacentHTML('beforeend',RES.map((r,i)=>`<div class="card ${r}"${CF?` data-card="${r}" title="${esc(CF.nameOf(r)+' · '+CF.describe(r))}"`:''} style="--angle:${(i-(RES.length-1)/2)*(V.ck?4:8)}deg;--drop:${(i-(RES.length-1)/2)**2*(V.ck ? .32 : 1)};--delay:${i*50}ms">
        <div class="n"></div>${handFace(r)}<div class="lbl">${r}</div></div>`).join(''));
    }
    cards().forEach((card,i)=>{
      const count=pl.res[RES[i]], number=card.querySelector('.n');
      card.classList.toggle('zero',!count);
      card.classList.toggle('stack',count>1);
      if (number.textContent!==String(count)) {
        number.textContent=count;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
          number.animate([{scale:1},{scale:1.45,background:'#ffdc82',color:'#133e45'},{scale:1}],{duration:480});
      }
    });
  }

  // One Build menu for every mode. Rows are grouped Build / Knights / Cards; each shows its cost,
  // pieces left and why it is dim. Knight rows only enable when the engine offers that choice now.
  const CK_COST={wall:{brick:2},knight:{sheep:1,ore:1},promote:{sheep:1,ore:1},activate:{wheat:1}};
  function buildRows() {
    const pl=myPl(), rows={Build:[],Knights:[],Cards:[]};
    const need=cost=>RES.filter(r=>cost[r]>pl.res[r]).map(r=>(cost[r]-pl.res[r])+' '+r);
    const piece=(k,label,left,legal)=>{
      const cost=E.COST[k], missing=need(cost);
      const reason=!left?'Sold out':!legal?'No legal location':missing.length?'Need '+missing.join(', '):!V.rolled?'After rolling':k==='dev'?'Draw card':'Choose location';
      return {key:k,attr:`data-a="build" data-k="${k}"`,label,left:left+' left',cost,reason,ready:!!(left&&legal&&!missing.length&&V.rolled)};
    };
    let cityLeft=pl.pieces.city;
    if(V.ck && Object.values(V.buildings).some(b=>b.owner===me && b.fallen)) cityLeft++;
    rows.Build.push(piece('road','Road',pl.pieces.road,E.legalRoads(V,me).length));
    if(V.sea) rows.Build.push(piece('ship','Ship',pl.pieces.ship,E.legalShips(V,me).length));
    rows.Build.push(piece('settlement','Settlement',pl.pieces.settlement,E.legalSettlements(V,me,false).length),
      piece('city','City',cityLeft,E.legalCities(V,me).length));
    if(V.ck) {
      const choices=V.ck.choices, first=labels=>choices.find(c=>labels.includes(c.label)&&!c.card);
      // An engine choice decides "enabled"; the reason only explains a dim row. Several labels share
      // one row (Move or displace, Chase bandit or pirate): the board then offers every matching knight.
      const order=(labels,name,cost,left,why)=>{
        labels=[].concat(labels);
        const c=first(labels), missing=cost?need(cost):[];
        const reason=c?(c.target==null?'Tap to do it':'Choose on the board'):!V.rolled?'After rolling':why()||(missing.length?'Need '+missing.join(', '):'Not available now');
        return {order:cost&&labels[0],attr:c?(labels.length>1?`data-orders="${esc(labels.join('|'))}"`:`data-order="${c.id}"`):'',label:name,left,cost,reason,ready:!!c};
      };
      const units=Object.entries(V.ck.units).filter(([,u])=>u.owner===me).map(([v,u])=>({...u,v:+v}));
      const byRank=r=>units.filter(u=>u.rank===r).length;
      const cities=Object.values(V.buildings).filter(b=>b.owner===me&&b.type==='city');
      const walls=cities.filter(b=>b.wall).length;
      const politics=V.ck.status?.[me]?.levels.find(t=>t.track==='Politics')?.level||0;
      const ready=units.filter(u=>u.active&&u.activated!==V.turnNo);
      const near=key=>ready.some(u=>V.board.vertices[u.v].hexes.includes(key));
      rows.Build.push(order('Build wall','City wall',CK_COST.wall,(3-walls)+' left',()=>
        !cities.length?'Needs a city':walls>=Math.min(3,cities.length)?(walls>=3?'Sold out':'Every city has a wall'):''));
      rows.Knights.push(
        order('Recruit','Knight',CK_COST.knight,(2-byRank(1))+' left',()=>byRank(1)>=2?'Both basic knights are out':need(CK_COST.knight).length?'':'No open road end'),
        order('Activate','Activate knight',CK_COST.activate,units.filter(u=>!u.active).length+' idle',()=>
          !units.length?'No knights yet':!units.some(u=>!u.active)?'All knights active':''),
        order('Promote','Promote knight',CK_COST.promote,'R2 '+(2-byRank(2))+' · R3 '+(2-byRank(3))+' left',()=>
          !units.length?'No knights yet':need(CK_COST.promote).length?'':units.every(u=>u.rank===3||u.rank===2&&politics<CR.PERK)?'Rank 3 needs Politics '+CR.PERK:'No rank left or promoted this turn'),
        order(['Move','Displace'],'Move or displace',null,ready.length+' ready',()=>!ready.length?'Needs a knight active since last turn':'No open road in reach'),
        order(V.sea?['Chase bandit','Chase pirate']:'Chase bandit',V.sea?'Chase bandit or pirate':'Chase bandit',null,'',()=>!V.ck.raids?'After the first raid':!ready.length?'Needs a knight active since last turn':
          near(V.robber)||(V.sea&&near(V.sea.pirate))?'':'No ready knight next to it'));
      const held=pl.devCount||0;
      rows.Cards.push({attr:'data-popup="cards"',label:'Progress cards',left:held+' / 4 held',cost:{},reason:held?'Open to play':'Drawn at city gates',ready:!!held});
    } else rows.Cards.push(piece('dev','Development card',V.devDeck,true));
    if(V.sea) rows.Build.push({attr:'data-a="build" data-k="move"',label:'Move ship',left:'',cost:{},
      reason:!V.rolled?'After rolling':E.movable(V,me).length?'One open end per turn':'No open end to move',ready:!!(V.rolled&&E.movable(V,me).length)});
    return rows;
  }
  const desktop=matchMedia('(min-width:821px) and (min-height:601px)');
  const panel=$('buildPanel'), confirmBuild=$('buildConfirm');
  let building=false, filter=null, spots=new Map();
  function exitBuild(){
    building=false;
    filter=null;
    panel.hidden=true;
    confirmBuild.close();
    spots.clear();
  }
  desktop.onchange=()=>{if(building){exitBuild();render();}};
  function positionPanel(){
    positionPrices();
    const stack=$('dockStack');
    if(stack.classList.contains('reference')&&innerWidth>820&&innerHeight>540){
      const space=stack.getBoundingClientRect().bottom-$('navigation').getBoundingClientRect().bottom-10;
      stack.style.setProperty('--stack-limit',Math.max(160,space)+'px');
    }
    const workshop=$('workshop');
    if(workshop.open&&tightDock.matches){
      const header=shortTable.matches?[]:[$('result'),$('awards')];
      header.push(document.querySelector('#hud .turn'));
      const top=Math.max(...header.map(el=>shown(el)?.bottom||0));
      const bottom=sheetBottom();
      workshop.style.setProperty('--build-top',top+8+'px');
      workshop.style.setProperty('--build-bottom',innerHeight-bottom+8+'px');
    }
    if(panel.hidden)return;
    const dock=$('dock').getBoundingClientRect();
    const bottom=Math.min(dock.top,shown($('myTracks'))?.top??Infinity,shown($('devBtn'))?.top??Infinity)-12;
    panel.style.bottom=dock.bottom-bottom+'px';
    panel.style.maxHeight=Math.max(80,bottom-$('navigation').getBoundingClientRect().bottom-12)+'px';
  }
  const panelObserver=new ResizeObserver(positionPanel);
  ['navigation','dock','myTracks','devBtn','hand','result','awards','safety','stealNotice'].forEach(id=>panelObserver.observe($(id)));
  addEventListener('resize',positionPanel);
  function prepareBuild(){
    if(!building)return;
    if(!myTurn()||V.phase!=='main'||V.pending||V.trade||selection||build)return exitBuild();
    confirmBuild.close();
    const rows=Object.values(buildRows()).flat();
    if(!rows.some(r=>r.ready&&r.label===filter))filter=null;
    spots=window.RoutePick.buildSpots(V,me,E,rows,filter);
    panel.innerHTML=rows.map(r=>{
      const place=r.key&&r.key!=='dev'||r.order;
      const attr=place?`data-filter="${r.label}" aria-pressed="${filter===r.label}"`:r.attr;
      return `<button ${attr} title="${esc(r.reason)}" ${r.ready?'':'disabled'}><span>${banditText(r.label)}</span><span>${costStr(r.cost||{})}</span></button>`;
    }).join('');
    panel.hidden=false;
  }
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const k=b.dataset.filter;
    if(k){filter=filter===k?null:k;render();}
  };
  function shipTargets(T){
    return T.e.filter(e=>T.route?T.route.isShip(e,seaShip):T.kind==='moveShip'||build==='ship'||seaShip);
  }
  function ghosts(svg,B,T){
    svg.previews=[];
    let h='';
    if(tv)return h;
    const owner=me;
    const picks=building?spots:window.RoutePick.pickSpots(V,T,shipTargets(T));
    for(const [id,options] of picks){
      // On a shared coast, show the ship and put its action first for Enter.
      if(options[1]?.key==='ship')options.reverse();
      const {key,order}=options[0],i=+id.slice(1),color=V.players[owner].color;
      // Non-building orders mark an existing piece or a destination.
      if(key==='target'){
        const {x,y}=B.vertices[i];
        h+=`<path class="v-target ordered${selection?.metro?' metroPick '+selection.metro:''}" data-v="${i}" transform="translate(${x} ${y})" d="M0-.32 .32 0 0 .32-.32 0Z"/>`;
        continue;
      }
      svg.previews.push({id,i,key,order,owner,color});
      if(T.kind==='setupSettlement'){
        const {x,y}=B.vertices[i];
        h+=`<g class="buildGhost v-target openingSpot" data-v="${i}" fill="${color}"><title>${key}</title>
          <circle cx="${x}" cy="${y}" r=".35" fill="transparent" stroke="none"/>
          <circle cx="${x}" cy="${y}" r=".13" fill="white" stroke="#351127" stroke-width=".036" paint-order="stroke"/>
          <path d="${buildingPath(x,y,key==='city')}"/></g>`;
        continue;
      }
      let shape;
      if(id[0]==='e'){
        const [a,b]=B.edges[i].v.map(v=>B.vertices[v]);
        const transform=`translate(${(a.x+b.x)/2} ${(a.y+b.y)/2}) rotate(${window.ShipArt.heading(a,b)})`;
        shape=key==='ship'?window.ShipArt.ship(color,a,b,null,owner):
          `<rect x="-.41" y="-.09" width=".82" height=".18" rx=".04" transform="${transform}"/>`;
        shape+=`<rect x="-.41" y="-.16" width=".82" height=".32" transform="${transform}" fill="transparent" stroke="none"/>`;
      }else{
        const {x,y}=B.vertices[i],unit=V.ck?.units[i];
        shape=order==='Build wall'?cityWall(i,x,y,color,true):
          order?`<g transform="translate(${x} ${y})">${knightMark(color,(unit?.rank||1)+(order==='Promote'?1:0),order==='Activate'||unit?.active)}</g>`:
          `<path d="${buildingPath(x,y,key==='city')}"/>`;
      }
      const attr=building?`data-spot="${id}"`:`data-${id[0]}="${i}"`;
      const label=options.map(r=>r.label||r.key).join(' / ');
      h+=`<g class="buildGhost ${id[0]}-target${T.kind==='setupRoad'&&key==='road'?' openingRoad':''}" ${attr} fill="${color}"><title>${label}</title>${shape}</g>`;
    }
    return h;
  }
  function chooseSpot(id,ev){
    const options=spots.get(id);
    if(!options)return;
    const target=boardSvg.querySelector('[data-spot="'+id+'"]');
    confirmBuild.innerHTML=`<div>${esc(boardOptions.find(o=>o.id===id)?.label||id)}</div>`+options.map((r,i)=>`<div><strong>${banditText(r.label)}</strong> ${costStr(r.cost)} <button class="primary" data-choice="${i}">Build</button></div>`).join('')+'<button>Cancel</button>';
    confirmBuild.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      confirmBuild.close();
      const choice=options[b.dataset.choice];
      if(choice)send(choice.action);
    };
    if(floatingBuild())return floatConfirmation(target,options.map(r=>r.label));
    if(ev.touch)showConfirm({top:ev.clientY-24,bottom:ev.clientY+24},ev.clientX);
    else showConfirm(target.getBoundingClientRect(),ev.clientX,ev.clientY);
  }
  const floatingBuild=()=>desktop.matches&&!tv;
  let placementFrame;
  function floatConfirmation(target,labels){
    const dialog=confirmBuild, id=targetId(target), kind=boardSvg.dataset.kind, seq=V.seq;
    const yes=dialog.querySelector('.primary'), no=dialog.querySelector('button:not(.primary)');
    const description=dialog.querySelector('div');
    dialog.removeAttribute('aria-describedby');
    if(description){
      description.id='choiceLocation';
      description.className='visuallyHidden';
      dialog.setAttribute('aria-describedby',description.id);
    }
    // Keep the existing action attributes and click handlers, including shared
    // coastal edges where the player can choose either a road or a ship.
    dialog.replaceChildren(yes,no);
    if(description)dialog.prepend(description);
    yes.innerHTML='<span aria-hidden="true">✓</span>';
    no.innerHTML='<span aria-hidden="true">✕</span>';
    yes.classList.add('buildCheck');
    no.classList.add('buildCancel');
    function nameButtons(index){
      if(yes.hasAttribute('data-choice'))yes.dataset.choice=index;
      yes.setAttribute('aria-label','Confirm build: '+labels[index]);
      no.setAttribute('aria-label','Cancel build: '+labels[index]);
    }
    nameButtons(0);
    if(labels.length>1){
      const select=document.createElement('select');
      select.setAttribute('aria-label','What to build');
      labels.forEach(label=>select.add(new Option(label)));
      select.onchange=()=>nameButtons(select.selectedIndex);
      dialog.append(select);
    }
    dialog.show();
    yes.focus({preventScroll:true});
    // The 3D camera projects the SVG hit areas every frame. Read those same
    // bounds in CSS pixels so this also works on the flat board and at any DPR.
    cancelAnimationFrame(placementFrame);
    const clamp=(n,max)=>Math.max(8,Math.min(n,max-8));
    function follow(){
      if(!dialog.open||!yes.isConnected)return;
      if(!target.isConnected)target=boardTargets().find(t=>targetId(t)===id);
      if(!target||V?.seq!==seq||boardSvg.dataset.kind!==kind||!floatingBuild()){
        if(openingChoice)cancelOpening();
        else dialog.close();
        return;
      }
      const r=target.getBoundingClientRect(), w=dialog.offsetWidth, h=dialog.offsetHeight;
      // Leave room for the height of the model above its flat footprint.
      const scale=boardSvg.getScreenCTM();
      const gap=10+(scale&&boardSurface.classList.contains('modelBoard')?Math.hypot(scale.a,scale.c)*.4:0);
      const above=r.top-gap-h;
      dialog.style.left=clamp(r.left+(r.width-w)/2,innerWidth-w)+'px';
      dialog.style.top=clamp(above<8?r.bottom+10:above,innerHeight-h)+'px';
      placementFrame=requestAnimationFrame(follow);
    }
    follow();
  }
  function showConfirm(rect,x,y,nonmodal=false){
    const location=confirmBuild.querySelector('div');
    if(location){
      location.id='choiceLocation';
      confirmBuild.setAttribute('aria-describedby',location.id);
    }
    if(nonmodal)confirmBuild.show();
    else confirmBuild.showModal();
    const {offsetWidth:w,offsetHeight:h}=confirmBuild;
    confirmBuild.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+'px';
    const top=(y==null?rect.top:Math.min(rect.top,y-22))-h-10;
    confirmBuild.style.top=(y==null&&top<8?Math.min(innerHeight-h-8,rect.bottom+10):Math.max(8,top))+'px';
  }
  const tightDock=matchMedia('(max-width:820px), (max-height:600px)');
  const dockChoices=new Map();
  // Both mobile sheets clear the tilted cards and the temporary theft message.
  function sheetBottom(){
    const footer=shortTable.matches?[tabs]:[
      $('hand'),...cards(),$('safety'),$('stealNotice'),$('dock'),$('tools'),$('boardCamera')
    ];
    return Math.min(...footer.map(el=>shown(el)?.top??innerHeight));
  }
  function positionPrices(){
    if(!prices.matches(':popover-open'))return;
    prices.style.setProperty('--price-bottom',innerHeight-sheetBottom()+10+'px');
  }
  prices.addEventListener('beforetoggle',e=>{
    if(e.newState==='open'){
      drawCosts(prices);
      requestAnimationFrame(positionPrices);
    }
  });
  prices.addEventListener('toggle',positionPrices);
  prices.addEventListener('focusout',e=>{
    if(e.relatedTarget&&e.relatedTarget!==priceButton)prices.hidePopover();
  });
  function disclosure(button,visible) {
    button.hidden=!visible;
    if(!visible)return false;
    const key=prefix+'dock-'+(roomCode||'local')+'-'+me+'-'+button.id;
    const saved=dockChoices.get(key)??store.get(key);
    const open=saved==null?!tightDock.matches:saved==='1';
    button.setAttribute('aria-expanded',String(open));
    button.onclick=()=>{
      const value=open?'0':'1';
      dockChoices.set(key,value);
      store.set(key,value);
      renderReference();
    };
    return open;
  }
  function renderReference() {
    const show=V.phase==='main'&&!myTurn();
    const stack=$('dockStack'), rows=$('costRows');
    const compact=tightDock.matches;
    const cityVisible=show&&!compact&&!!V.ck?.status?.[me];
    priceButton.hidden=!compact||V.phase!=='main'||!!V.pending||!!V.trade||!!build;
    if(priceButton.hidden)prices.hidePopover();
    else if(prices.matches(':popover-open'))drawCosts(prices);
    stack.classList.toggle('reference',show&&!compact);
    stack.classList.toggle('playing',V.phase==='main');
    const costs=disclosure($('costToggle'),show&&!compact);
    const city=disclosure($('cityToggle'),cityVisible);
    stack.classList.toggle('foldCity',compact?!!V.pending:show&&!city);
    rows.hidden=!costs;
    if(!costs){ rows.replaceChildren(); return; }
    rows.innerHTML=Object.values(buildRows()).flat().map(({label,cost})=>{
      const items=Object.entries(cost||{}).filter(([,n])=>n);
      const price=items.map(([k,n])=>n+' '+k).join(', ');
      const name=banditText(label);
      return `<button disabled aria-label="${esc([label,price,'Not your turn'].filter(Boolean).join('. '))}">
        <span>${name}</span><span>${costStr(cost||{})}</span></button>`;
    }).join('');
  }
  tightDock.addEventListener('change',()=>{if(V&&!tv)renderReference();});
  function renderBuild() {
    const pl=myPl();
    const available=V.phase==='main' && myTurn() && !V.trade && !V.pending && !build;
    const trigger=$('buildBtn');
    trigger.hidden=!available;
    trigger.disabled=!V.rolled;
    trigger.setAttribute('aria-disabled',String(trigger.disabled));
    trigger.title=trigger.disabled?'Roll first to build':'';
    trigger.innerHTML=dockIcon(trigger.disabled?'lock':'build')+(building?'Done building':'Build');
    renderReference();
    positionPanel();
    if (building)return;
    if (!available) { $('workshop').close(); $('buildBox').replaceChildren(); return; }
    $('builder').textContent=pl.name+' · '+(V.rolled?'Choose what to build':'Roll first to start building');
    const rows=buildRows();
    $('buildBox').classList.toggle('compact',!!V.ck);
    const row=V.ck?r=>`<button ${r.attr} ${r.ready?'':'disabled'}>
        <span>${banditText(r.label)}</span><span class="cost">${costStr(r.cost||{})}${r.left?`<small>${r.left}</small>`:''}</span><small>${r.reason}</small></button>`:
      r=>`<button ${r.attr} ${r.ready?'':'disabled'}>
        <span>${banditText(r.label)}${r.left?` <small>· ${r.left}</small>`:''}</span><span class="cost">${costStr(r.cost||{})}</span><small>${r.reason}</small></button>`;
    const strength=V.ck?`<small class="kstrength">${knightStrip(pl)} Strength ${pl.knights} · barbarians ${V.ck.attack} · ${7-V.ck.ship} to raid</small>`:'';
    $('buildBox').innerHTML=Object.entries(rows).filter(([,list])=>list.length).map(([name,list])=>
      `<h4>${name}${name==='Knights'?strength:''}</h4><div class="buildGroup">${list.map(row).join('')}</div>`).join('');
  }
  function knightStrip(pl) {
    return pl.army?.length?`<span class="kstrip">${pl.army.map(k=>knightIcon(k,pl.color)).join('')}</span>`:'';
  }

  const emblems={
    knight:'<path fill="#ffdc77" d="M12 38V22l-6 6-4-5 12-15 1-6 7 5q16 0 18 31Z"/><path stroke="#a04e25" stroke-width="3" d="M23 14q11 6 10 19M13 15h3"/><path fill="#fff2bb" d="M6 39h36v6H6z"/>',
    vp:'<path fill="#ffdb67" d="m24 2 7 14 15 2-11 11 3 16-14-8-14 8 3-16L2 18l15-2Z"/><path fill="#fff6be" d="m24 2 7 14-7 8-7-8Z"/>',
    monopoly:'<path fill="#ffde8c" d="M2 14 24 3l22 11v4H2Zm3 24h38v5H5Zm3-17h6v15H8Zm13 0h6v15h-6Zm13 0h6v15h-6Z"/>',
    yearOfPlenty:art.wheat,
    roadBuilding:'<path d="M1 42 22 5h5l20 37Z" fill="#ffecb9"/><path stroke="#ad5936" stroke-width="4" stroke-dasharray="6 5" d="M24 42V6"/>'
  };
  const crest=(c)=>`<svg viewBox="0 0 48 48" aria-hidden="true">${emblems[c]}</svg>`;
  const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Shared card faces: the client lends its icons; art arrives with the manifest.
  const CF=window.CardFace;
  const cardMode=()=>V?{ck:!!V.ck,sea:!!V.sea,duel:!!V.duel}:{ck:cityMode(),sea:settings().mode==='sea',duel:selectedMap().map==='duel'};
  guard('card faces',()=>{
    if(!CF) return;
    CF.configure({icon,emblem:crest,gate:window.GateCards?.icon||'',mode:cardMode});
    CF.load().then(()=>guard('card art',()=>{
      lobbyCards();
      if(!V) return;
      cards().forEach(card=>card.remove());
      render();
    }));
  });
  // The card guide in How to play follows the chosen mode.
  function lobbyCards() {
    const box=$('lobbyCards');
    if(box&&window.CardFace) box.innerHTML=window.CardFace.gallery({ck:cityMode(),sea:settings().mode==='sea',duel:selectedMap().map==='duel'});
  }
  // A small face for dialogs (trade, discard): the art or icon, with the description on hold/hover.
  const chip=k=>{
    if(!CF?.find(k)) return icon(k);
    const c=CF.find(k), url=CF.art(c.id), text=CF.describe(k);
    return `<span class="cfChip" data-card="${c.id}" title="${esc(c.name+' · '+text)}">${url?`<img class="resource cfChipArt" src="${esc(url)}" alt="${esc(k)}">`:icon(k)}</span>`;
  };
  function army(pl){
    const n=pl.knights;
    return `<div class="muster"><div aria-hidden="true">${Array.from({length:Math.min(6,Math.max(n,3))},(_,i)=>`<i class="${i<n?'ready':''}" style="--i:${i}">${crest('knight')}</i>`).join('')}</div>
      <b>Army · ${n}</b><small>${V.largestArmy===me?'Strongest Guard · +2 VP':'Need '+Math.max(3,...V.players.map((p,i)=>i===me?0:p.knights+1))+' played knights to lead'}</small></div>`;
  }
  function renderAwards(){
    const award=(label,seat,stat,min,icon)=>{
      const owner=seat!=null?V.players[seat]:null;
      const leader=Math.max(...V.players.map(p=>p[stat]));
      const required=owner?owner[stat]:min;
      return `<div class="award ${owner?'held':''}" style="--owner:${owner?.color||'#91d4d0'}">
        <b>${icon} ${label}</b><span>${owner?esc(owner.name)+' · '+required+' · +2 VP':leader+' / '+min+' · +2 VP'}</span></div>`;
    };
    const mark=award('Longest Route',V.longestRoad,'roadLen',5,'◆')+
      (V.ck?'':award('Strongest Guard',V.largestArmy,'knights',3,'♞'));
    if($('awards').dataset.last!==mark){$('awards').innerHTML=mark;$('awards').dataset.last=mark;}
    if(tv)return;
    const mine=myPl();
    $('privateScore').textContent=V.ck?'':'Only you · '+mine.vp+' public + '+(mine.totalVP-mine.vp)+' in cards = '+mine.totalVP+' VP';
  }
  function pulseNumbers(view){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    view.board.hexes.forEach((tile,i)=>{
      if(i===view.robber||tile.num!==view.dice[0]+view.dice[1])return;
      $('board').querySelector('[data-token="'+i+'"]')?.animate([
        {scale:1},{scale:1.52,filter:'drop-shadow(0 0 .08px gold)',offset:.32},
        {scale:1.15,offset:.6},{scale:1.28,offset:.76},{scale:1}
      ],{duration:1050,easing:'ease-out'});
    });
  }
  let audio,victoryGain;
  $('sound').checked=store.get('hx-silent')!=='true';
  $('sound').onchange=()=>store.set('hx-silent',String(!$('sound').checked));
  function unlock(){
    if(phone||!window.AudioContext)return;
    try{
      if(!audio){
        audio=new AudioContext();
        victoryGain=window.GameAudio.route(audio,'Effects');
        window.GameAudio.prepare(audio,victoryGain);
      }
      if(audio.state!=='running')audio.resume().catch(()=>{});
    }catch{}
  }
  for(const event of ['pointerdown','touchend','click','keydown'])document.addEventListener(event,unlock);
  document.addEventListener('visibilitychange',()=>{
    if(!audio)return;
    if(document.hidden)audio.suspend().catch(()=>{});
    else audio.resume().catch(()=>{});
  });
  function celebrate(){
    if($('sound').checked)window.GameAudio.victory();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    for(let i=0;i<96;i++){
      const bit=document.createElement('i');
      bit.className='confetti';bit.style.background=['#ffc34b','#c0f6db','#ff826d','#72bcff','#ffefaf'][i%5];
      bit.style.left=Math.random()*100+'vw';document.body.append(bit);
      bit.animate([{transform:'translate(0,-5vh)'},{transform:`translate(${Math.random()*32-16}vw,108vh) rotate(${i*79}deg)`}],
        {delay:Math.random()*850,duration:1650+Math.random()*1850,fill:'both'}).onfinish=()=>bit.remove();
    }
  }
  function gather(snapshot){
    const harvest=snapshot.harvest;
    if(harvest?.turn!==snapshot.turnNo||V.turnNo!==snapshot.turnNo||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const svg=$('board'),matrix=svg.getScreenCTM();
    if(!matrix)return;
    let delay=0;
    for(const {h,p,r} of harvest.sources){
        const tile=snapshot.board.hexes[h];
        const start=new DOMPoint(tile.x,tile.y).matrixTransform(matrix);
        const dest=(p===me?$('hand').querySelector('.'+r):$('players').querySelector(`[data-player="${p}"]`))?.getBoundingClientRect();
        if(!dest) continue;
        const flying=document.createElement('div');
        flying.className='haul';flying.innerHTML=icon(r)+' +1';
        flying.style.borderColor=snapshot.players[p].color;
        document.body.append(flying);
        const x=dest.left+dest.width/2,y=dest.top+dest.height/2;
        flying.animate([{left:start.x+'px',top:start.y+'px',opacity:0,scale:.45},
          {left:start.x+'px',top:start.y-28+'px',opacity:1,scale:1.15,offset:.24},
          {left:(x+start.x)/2+'px',top:(y+start.y)/2-58+'px',opacity:1,scale:1,offset:.6},
          {left:x+'px',top:y+'px',scale:.65,opacity:0}],{duration:1350,delay:220+delay++*100,fill:'both',easing:'ease-in-out'}).onfinish=()=>{
          flying.remove();
          if(p===me&&V?.turnNo===snapshot.turnNo)$('hand').querySelector('.'+r)?.animate([{scale:1},{scale:1.19},{scale:1}],{duration:320});
        };
    }
  }
  function renderDev() {
    if(V.ck) return;
    const pl = myPl();
    if (!pl.dev || V.phase === 'setup') { $('devBox').innerHTML = ''; return; }
    const counts = {};
    pl.dev.forEach((c) => { counts[c] = counts[c] || { ready: 0, fresh: 0 }; counts[c].ready++; });
    pl.newDev.forEach((c) => { counts[c] = counts[c] || { ready: 0, fresh: 0 }; counts[c].fresh++; });
    const keys = Object.keys(counts);
    const canPlay = V.phase === 'main' && myTurn() && !V.pending && !V.devPlayed && !V.trade;
    const desc = { knight: V.duel ? 'Take a card from your opponent' : 'Move the bandit & steal', vp: '+1 point (kept secret)', roadBuilding: 'Build 2 free roads', yearOfPlenty: 'Take any 2 resources', monopoly: 'Take all of one resource' };
    const privatePoints=pl.totalVP-pl.vp;
    let h = (privatePoints?`<p class="privatePoints">Only you · +${privatePoints} VP in hand · ${pl.totalVP} total</p>`:'')+army(pl)+'<div class="section"><h4>Development cards</h4>';
    if (!keys.length) { $('devBox').innerHTML=army(pl)+'<p>No development cards in hand. Draw one from Build.</p>'; return; }
    else if (CF) h += '<div class="cfList">' + keys.map((c) => {
      const n = counts[c];
      const playable = c !== 'vp' && n.ready > 0;
      const play = c === 'vp' ? '' : `<div class="cfExtra"><button class="tiny" data-a="playDev" data-c="${c}" ${canPlay && playable ? '' : 'disabled'}>Play</button></div>`;
      return CF.html(c, { size: 'row', count: n.ready + n.fresh, note: n.fresh ? n.fresh + ' new · playable next turn' : '', extra: play, cls: 'devFace' });
    }).join('') + '</div>';
    else h += '<div class="devs">' + keys.map((c) => {
      const n = counts[c];
      const playable = c !== 'vp' && n.ready > 0;
      return `<div class="dev ${c}">${crest(c)}<b>${E.DEV_NAMES[c]} ×${n.ready + n.fresh}</b><span class="new">${banditText(desc[c])}${n.fresh ? ` · ${n.fresh} new` : ''}</span>
        ${c === 'vp' ? '' : `<button class="tiny" data-a="playDev" data-c="${c}" ${canPlay && playable ? '' : 'disabled'}>Play</button>`}</div>`;
    }).join('') + '</div>';
    $('devBox').innerHTML = h + '</div>';
  }

  const seatName=i=>symbols.prefix(i)+V.players[i].name;
  // The state of the open offer for this seat. Other players' answers show as icons, not names.
  function offerStatus() {
    const from=seatName(V.trade.from);
    if (V.trade.from===me) return E.tradeReady(V) ? 'Choose who to trade with' : 'Waiting for answers to your offer';
    return {
      pending:from+' offers you a trade',
      accepted:'You accepted · '+from+' is choosing',
      countered:'You sent a counteroffer · '+from+' is choosing',
      declined:'You declined · '+from+' is choosing'
    }[E.tradeSeats(V).find(x=>x.seat===me)?.status] || from+' is offering a trade';
  }
  const REPLY={
    pending:['Pending','<circle cx="6" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="18" cy="12" r="2.2"/>'],
    accepted:['Accepted','<path d="M5 12.5 10 17.5 19 7"/>'],
    declined:['Declined','<path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/>'],
    countered:['Countered','<path d="M4 8.5H19M15 4.5 19 8.5 15 12.5M20 15.5H5M9 11.5 5 15.5 9 19.5"/>']
  };
  // One player the offer went to: their picture or initial, ringed in their seat colour, and
  // their answer as a mark and a word. The sender gets buttons that open an acceptance or counter.
  function replyIcon({seat,status},choose=false) {
    const player=V.players[seat], [word,mark]=REPLY[status];
    const {html,color}=window.TurnPic.face(player,(mode==='online'?extras.remote:extras.local)[seat],seat);
    // The initial is decoration, drawn by CSS so it is not mistaken for part of the label.
    const face=html.startsWith('<img')?html:`<b data-initial="${esc(window.TurnPic.initial(player.name))}"></b>`;
    const open=status==='accepted'?', review this trade':status==='countered'?', view the counteroffer':'';
    const label=esc(player.name+symbols.label(V.players,seat)+(seat===me?' (you)':'')+': '+word+(choose?open:''));
    const attrs=choose ? `type="button" data-a="openReply" data-seat="${seat}" data-key="reply${seat}" aria-disabled="${!open}"` : 'role="img"';
    const tag=choose?'button':'span';
    return `<${tag} ${attrs} class="reply ${status}" title="${label}" aria-label="${label}" style="--seat:${color}">
      <span class="replyFace${['#e8a317','#fff9df'].includes(color)?' light':''}" aria-hidden="true">${face}<svg viewBox="0 0 24 24">${mark}</svg></span>
      <span class="replyWord" aria-hidden="true">${symbols.prefix(seat)}${word}</span></${tag}>`;
  }
  let recipient=null;
  $('market').addEventListener('change',e=>{
    if(e.target.id==='recipient'){recipient=e.target.value===''?null:Number(e.target.value);drawMarket();}
  });
  const market = $('market');
  // Reserve only the height in use, including wrapped offers and reactions.
  new ResizeObserver(()=>{
    if (market.open) $('game').style.setProperty('--trade-space',market.offsetHeight+20+'px');
  }).observe(market);
  let countering = false, choosingRequest = false;
  let tab = 'player', previousDeal = '', submitting = false;
  let settling=null;             // {seat,id} of the answer the sender has opened
  let answering=null;            // V.seq when an answer was sent, so a double tap sends one
  let allAnswered=false;
  function tradeFailed(msg) {
    submitting=false; answering=null;
    drawMarket();
    $('tradeError').textContent=msg;
  }
  function answer(action) {
    if (answering===V.seq) return;
    answering=V.seq;
    send(action);
  }
  function resetDraft() {
    ui.offer = {give:E.emptyRes(), get:E.emptyRes()};
    ui.bank = {give:{},get:{}};
  }
  function openMarket() {
    if (!$('pass').classList.contains('hidden')) return;
    if(building) exitBuild();
    if (!market.open) {
      choosingRequest = countering = false;
      if (!V.trade) {
        recipient=null;
        tab = V.partner?'bank':'player';
      }
      // Keep the mounted stacks inside the native focus trap while trading.
      if (!handAnchor.isConnected) $('hand').before(handAnchor);
      market.append($('hand'));
      cards().forEach(card=>card.removeAttribute('data-card'));
      drawMarket();
      market.showModal();
    } else drawMarket();
  }
  market.addEventListener('click', e => {
    if (e.target === market) {
      const b = market.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) market.close();
    }
  });
  const handAnchor = document.createComment('hand');
  market.onclose = () => {
    if (market.open) return;
    countering=false;
    settling=null;
    resetDraft();
    clearInterval(offerClock);
    handAnchor.replaceWith($('hand'));
    cards().forEach((card,i)=>{
      if (CF) card.dataset.card=RES[i];
      card.querySelectorAll('.tradeHit,.rate').forEach(el=>el.remove());
    });
    if (V) renderHand();
    window.HexAccessUI?.update();
    if (document.activeElement===document.body) $('tradeBox').querySelector('button')?.focus();
  };

  function renderTrade() {
    const deal = JSON.stringify(V.trade?.id || null);
    const changed = deal !== previousDeal;
    const resolved = changed && previousDeal && previousDeal !== 'null' && !V.trade;
    previousDeal = deal;
    if (changed) { choosingRequest = countering = allAnswered = false; settling = answering = null; }
    if (resolved || submitting && V.seq !== submitting.seq) {
      market.close();
      resetDraft();
      toast(V.log.at(-1));
      submitting = false;
    }
    $('tradeBox').innerHTML = V.trade || (canBuildNow() && !build)
      ? `<button class="exchange" data-a="market">${dockIcon('market')}${V.trade ? 'View offer' : 'Trade'}</button>` : '';
    const sender=V.trade?.from===me, asked=V.trade?.pending.includes(me);
    // Our own answer arrived. View offer opens the table again to change it.
    const answered=answering!=null && V.trade?.replies[me]?.id>answering;
    // Bring a closed offer back once, when only the sender's choice is left.
    const choose=sender && !allAnswered && !V.trade.pending.length;
    if (sender) allAnswered=!V.trade.pending.length;
    if (answered) { answering=null; market.close(); }
    else if (changed && (sender || asked) || choose && !market.open) { build=null; openMarket(); }
    else if (market.open) {
      if (!V.trade && !canBuildNow()) market.close();
      else drawMarket();
    }
  }

  function updateOfferClock(){
    const el=$('offerClock');
    if (!market.open || !el || !offerUntil) return clearInterval(offerClock);
    el.textContent='Offer expires in '+Math.max(0,Math.ceil((offerUntil-Date.now())/1000))+'s';
  }
  const wideMarket=matchMedia('(min-width:940px) and (min-height:601px)');
  function sizeTradeCosts(){
    $('tradeCosts').open=wideMarket.matches&&!tv;
  }
  wideMarket.addEventListener('change',sizeTradeCosts);
  sizeTradeCosts();

  function drawCosts(container){
    const rows=Object.values(buildRows()).flat().filter(r=>r.cost&&Object.keys(r.cost).length);
    for(const {track,good,next} of V.ck?.status?.[me]?.levels||[]){
      if(next?.level)rows.push({label:track+' level '+next.level,cost:{[good]:next.cost}});
    }
    container.innerHTML=rows.map(({label,cost})=>{
      const price=Object.entries(cost).map(([k,n])=>n+' '+k).join(', ');
      return `<div role="img" aria-label="${esc(label+'. '+price)}">
        <span>${esc(label)}</span><span>${costStr(cost)}</span></div>`;
    }).join('');
  }
  function drawMarket() {
    let focus = document.activeElement?.dataset.key;
    const scroll = $('offers').scrollTop;
    const pl = myPl(), t = countering ? null : V.trade, mine = t?.from === me;
    const replies = t ? E.tradeSeats(V) : [], own = replies.find(x=>x.seat===me);
    // The answer on screen, as long as it is still the one the sender opened. If it changed, go
    // back to the icons rather than swap the terms under their finger.
    const opened = mine && settling;
    const reply = opened && replies.find(x=>x.seat===opened.seat && x.id===opened.id);
    if (opened && !reply) {
      settling=null;
      if (market.contains(document.activeElement)) focus='reply'+opened.seat;
    }
    const bank = !t && (V.partner || tab === 'bank');
    const seats=V.players.map((_,i)=>i).filter(i=>i!==me);
    const target=countering?V.trade.from:recipient;
    const other=V.players[target??(seats.length===1?seats[0]:-1)]||
      {name:'Everyone',resCount:Math.max(...seats.map(i=>V.players[i].resCount))};
    const spectator=t&&!mine&&!own;
    // Incoming offers are stored from the sender's perspective.
    let {give,get}=reply?E.tradeTerms(t,reply.seat):t||ui.offer;
    if (t && !mine && !spectator) [give,get]=[get,give];
    if (bank) ({give,get}=ui.bank);
    const picks=bank ? RES.reduce((n,k)=>n+(give[k]||0)/pl.ratios[k],0) : 0;
    const remaining=picks-E.sumRes(get);
    const short=bank && RES.find(k=>get[k]>V.bank[k]);
    const missing=RES.filter(k=>give[k]>pl.res[k]).map(k=>(give[k]-pl.res[k])+' '+k).join(', ');
    const excessive=!bank && !t && E.sumRes(get)>other.resCount;
    const ready=bank ? picks>0 && remaining===0 && !short && !missing :
      E.sumRes(give) && E.sumRes(get) && !missing && !excessive;
    drawCosts($('tradePrices'));
    const btn=(action,label,off=false,cls='')=>`<button data-key="${action}" data-a="${action}" class="${cls}" ${off?'disabled':''}>${label}</button>`;
    const picker=`<select id="recipient" data-key="recipient" aria-label="Offer to">
      <option value="">Everyone</option>
      ${seats.map(i=>`<option value="${i}" ${i===recipient?'selected':''}>${symbols.prefix(i)}${esc(V.players[i].name)} · ${V.players[i].resCount} cards</option>`).join('')}</select>`;
    const status=reply ? replyIcon(reply)+'<b>'+esc(reply.status==='accepted' ? 'Trade with '+seatName(reply.seat)+'?' : seatName(reply.seat)+'’s counteroffer')+'</b>' :
      t ? esc(offerStatus()) : countering?'Counter to '+esc(seatName(target)):'';
    const modes=$('tradeModes');
    modes.hidden=!!(V.partner||t||countering);
    if(!modes.hidden) selectSegment(modes.children[bank?1:0]);
    $('dealStatus').innerHTML=status?status+' <small id="offerClock"></small>':'';
    $('replies').hidden=!t||!!reply;
    $('replies').innerHTML=t&&!reply?replies.map(x=>replyIcon(x,mine)).join(''):'';
    $('tradeActions').innerHTML=reply
      ? btn('backReply','Back to your offer')+(reply.status==='countered'?btn('declineReply','Decline'):'')+
        btn('takeReply',reply.status==='countered'?'Accept':'Confirm trade',!!missing,'primary')
      : t ? mine?btn('cancelTrade','Withdraw offer'):spectator?'':btn('decline',own.status==='declined'?'Declined':'Decline',own.status==='declined')+
        btn('counter',own.status==='countered'?'Change counter':'Counter')+
        btn('accept',own.status==='accepted'?'Accepted':'Accept',!!missing||own.status==='accepted',own.status==='accepted'?'':'primary')
      : (countering?btn('backOffer','Back'):'')+btn('clearOffer','Reset')+(bank||countering?'':picker)+
        btn(bank?'bankTrade':'offer',bank?'Confirm trade':countering?'Send counter':'Send offer',!ready||submitting,'primary');
    $('tradeError').textContent=spectator?'':short?'Not enough '+short+' in the bank.':missing?'You need '+missing+' more.':excessive?'Recipient holds at most '+other.resCount+' cards.':'';
    const fmt=obj=>RES.filter(k=>obj[k]).map(k=>obj[k]+' '+k).join(', ')||'—';
    const receipt=(spectator?V.players[t.from].name+' gives ':'Give ')+fmt(give)+' → Get '+fmt(get);
    // A live region: leave it alone while other players answer.
    if(bank || $('receipt').textContent!==receipt) $('receipt').textContent=receipt;
    if (bank) {
      const hints=[];
      for (const k of RES) {
        const left=pl.res[k]-give[k];
        if (give[k] && left>0) hints.push(left+' '+k+' left'+(left<pl.ratios[k]?' · '+(pl.ratios[k]-left)+' more for another trade':''));
      }
      $('receipt').append(document.createElement('br'),E.sumRes(get)+' of '+picks+' chosen');
      for (const hint of hints) {
        const line=document.createElement('small');
        line.textContent=hint;
        $('receipt').append(line);
      }
      if (remaining<0) $('tradeError').textContent='Remove '+(-remaining)+' requested or offer more cards.';
    }
    $('giveLabel').textContent=spectator?'They give':'You give';
    $('getLabel').textContent=spectator?'They get':'You get';
    $('copies').hidden=!!t||!choosingRequest;
    $('copies').replaceChildren();
    $('giveCards').replaceChildren();
    $('getCards').replaceChildren();
    cards().forEach((card,i)=>{
      const k=RES[i], paid=give[k]||0, received=get[k]||0, rate=pl.ratios[k];
      card.querySelectorAll('.tradeHit,.rate').forEach(el=>el.remove());
      card.querySelector('.n').textContent=pl.res[k];
      const face=n=>{
        const copy=card.cloneNode(true);
        copy.classList.remove('stack','zero');
        copy.removeAttribute('data-card');
        copy.removeAttribute('title');
        copy.querySelector('.n').textContent=n;
        return copy;
      };
      function edit(el,side,delta,key,label,disabled=false){
        el.insertAdjacentHTML('beforeend',`<button class="${delta<0?'tradeBadge':'tradeHit'}" data-a="${bank?'selectBank':'step'}"
          data-side="${side}" data-r="${k}" data-key="${key}" data-d="${delta}" aria-label="${label}" ${disabled?'disabled':''}>${delta<0?'−':''}</button>`);
      }
      for(const [side,n] of [['give',paid],['get',received]]){
        if(!n) continue;
        const selected=face(n);
        if(!t){
          const step=bank&&side==='give'?rate:1;
          edit(selected,side,1,'plus'+side+k,'Add '+step+' '+k+' to '+side,
            side==='give'?paid+step>pl.res[k]:bank?remaining<=0||received>=V.bank[k]:received>=E.pileSize(V));
          edit(selected,side,-1,'minus'+side+k,'Remove '+(bank&&side==='give'?rate:1)+' '+k+' from '+side);
        }
        $(side+'Cards').append(selected);
      }
      if(!t){
        const choice=face(bank?V.bank[k]:'');
        edit(choice,'get',1,'get'+k,'Request '+k+(bank?', bank stock '+V.bank[k]:''),!!paid||(bank?remaining<=0||received>=V.bank[k]:received>=E.pileSize(V)));
        $('copies').append(choice);
        edit(card,'give',1,'give'+k,'Give '+(bank?rate:1)+' '+k+', held '+pl.res[k]+', rate '+rate+' to 1',
          !!received||(bank?pl.res[k]<paid+rate:paid>=pl.res[k]));
      }
      const harbour=Object.entries(V.buildings).some(([v,b])=>{
        const port=V.board.vertices[v].port;
        return b.owner===me && port && (rate===2?port.type===k:rate===3&&port.type==='any');
      });
      card.insertAdjacentHTML('beforeend',`<span class="rate">${harbour?'⚓ ':''}${rate}:1</span>`);
    });
    if(bank && !picks && !E.sumRes(get)) $('getCards').textContent='Offer cards first';
    if(!$('giveCards').childElementCount) $('giveCards').textContent='Tap your hand';
    if(!t && (!bank || remaining>0 || choosingRequest)) $('getCards').insertAdjacentHTML('beforeend',`<button data-a="request" data-key="request" aria-controls="copies" aria-expanded="${choosingRequest}">${choosingRequest?'Done':'+ Request'}</button>`);
    clearInterval(offerClock);
    if (offerUntil && $('offerClock')) {
      offerClock=setInterval(updateOfferClock,500);
      queueMicrotask(updateOfferClock);
    }
    if (focus) {
      const find=key=>market.querySelector('[data-key="'+key+'"]:not(:disabled)');
      const firstChoice=choosingRequest && focus==='request' && $('copies').querySelector('button:enabled');
      const current=!choosingRequest && focus.startsWith('get')?(find('request')||find('bankTrade')):find(focus);
      const fallback=find(focus.replace(/^minus/,''))||find('minus'+focus)||find('request')||find('backOffer')||find('closeMarket');
      (firstChoice||current||fallback)?.focus({preventScroll:true});
    }
    $('offers').scrollTop = scroll;
    window.HexAccessUI?.update();
    if(choosingRequest && focus==='request') $('copies').scrollIntoView({block:'nearest'});
  }
  let lastLogLen = 0;
  function renderLog() {
    guard('statistics',()=>extras.stats(V));
    const el = $('log');
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
    const feed=V.events.map(e=>({...e,system:true}));
    if(mode==='online')feed.push(...chat.filter(e=>!roomPlayers[e.seat]?.bot || $('banterEnabled').checked));
    feed.sort((a,b)=>(a.seq||0)-(b.seq||0));
    let turn;
    const lines=feed.map(e=>{
      if(!e.system)return `<div class="chat"><b style="color:${V.grand||V.players[e.seat]?.color==='#fff9df'?'#482338':V.players[e.seat]?.color||'#345'}">${esc(e.from||'Table')}${roomPlayers[e.seat]?.bot?' · BOT':''}</b> ${esc(e.msg)}</div>`;
      const header=e.turn!==turn?`<h5>${e.turn?'Turn '+e.turn:'Setup'}</h5>`:'';
      turn=e.turn;
      const track=e.gate?.track||e.drew?.track||e.play?.track;
      // Gate lines are rebuilt from the structured data so the history explains the rule.
      const text=e.gate&&window.GateCards?.logLine?GateCards.logLine(e.gate,V.players):e.msg;
      if(track) return header+`<div class="gateLog ${track}${e.gate?' head':''}"><i class="pc ${track}">${window.GateCards?.icon||''}</i>${banditText(text,e)}</div>`;
      return header+`<div class="${/offers |counters with |counteroffer|trade/.test(e.msg)?'deal':''}">${e.partner && !e.msg.startsWith('— Partner turn')?'<b>Partner · </b>':''}${banditText(e.msg,e)}</div>`;
    });
    el.innerHTML = lines.join('');
    if (atBottom || lines.length !== lastLogLen) el.scrollTop = el.scrollHeight;
    lastLogLen = lines.length;
  }

  // ---------- modals ----------
  function openModal(html, dock=false) {
    $('modalCard').innerHTML = html; $('modal').classList.toggle('dock', dock); $('modal').classList.remove('hidden');
    if (dock && window.CardPick) placeDock($('modal'));
  }
  function closeModal() { $('discardPicker')?.close(); $('modal').classList.add('hidden'); $('modal').classList.remove('dock'); $('modalCard').innerHTML = ''; }
  let modalKind = null;

  function renderDiscardModal() {
    const pd=V.pending;
    const amt=pd?.type==='discard' && pd.need[me];
    if (!amt || !$('pass').classList.contains('hidden')) {
      if (modalKind==='discard') { closeModal(); modalKind=null; }
      return;
    }
    // Keep the same buttons and focus when another player finishes or chat updates.
    const peers=Object.keys(pd.need).filter(i=>+i!==me).map(i=>V.players[i].name);
    if (!$('discardPicker')) {
      modalKind='discard';
      const hand=myPl().res;
      const faces=RES.map(r=>Array.from({length:hand[r]},(_,i)=>
        `<button type="button" data-r="${r}" aria-pressed="false" aria-label="${r} ${i+1} of ${hand[r]}">
          ${handFace(r)}<span>${r}</span></button>`).join('')).join('');
      openModal(`<dialog id="discardPicker" aria-labelledby="discardCount" aria-describedby="discardHint">
        <h3 id="discardCount" aria-live="polite" aria-atomic="true"></h3>
        <p id="discardHint">Choose cards from your hand. Select them again to take them back.</p>
        <div class="discardPiles">
          <section><strong>Your hand</strong><div id="discardHand">${faces}</div></section>
          <section><strong>Discard</strong><div id="discardPile"></div></section>
        </div>
        <footer><small id="discardPeers" role="status"></small><button class="primary" data-a="discard" disabled>Confirm</button></footer>
      </dialog>`);
      const picker=$('discardPicker'), pile=$('discardPile'), keep=$('discardHand');
      const update=()=>{
        const chosen=pile.childElementCount;
        $('discardCount').textContent=`Discard ${amt} · ${chosen} chosen`;
        picker.querySelector('[data-a=discard]').disabled=chosen!==amt;
      };
      picker.oncancel=e=>e.preventDefault();
      picker.onclick=e=>{
        const card=e.target.closest('button[data-r]');
        if(!card)return;
        const adding=card.parentNode===keep;
        if(adding && pile.childElementCount===amt)return;
        card.setAttribute('aria-pressed',String(adding));
        (adding?pile:keep).append(card);
        update();
        card.focus();
      };
      update();
    }
    if (!$('discardPicker').open && $('kicked').classList.contains('hidden')) $('discardPicker').showModal();
    $('discardPeers').textContent=peers.length?'Also choosing · '+peers.join(', '):'';
  }

  function pickResources(title, count, cb, note='') {
    modalKind = 'pick';
    const picked = [];
    const draw = () => {
      openModal(`<h3>${title}</h3>${note?`<p class="note">${note}</p>`:''}<div class="respick">${RES.map((r) => `<button data-pick="${r}" title="${r}">${chip(r)}</button>`).join('')}</div>
        <p>${picked.length ? 'Chosen: ' + picked.map((r) => icon(r)).join(' ') : `Pick ${count}.`}</p><div class="row"><div class="grow"></div><button data-a="closeModal">Cancel</button></div>`, true);
      $('modalCard').querySelectorAll('[data-pick]').forEach((b) => {
        b.onclick = () => { picked.push(b.dataset.pick); if (picked.length >= count) { closeModal(); modalKind = null; cb(picked); } else draw(); };
      });
    };
    draw();
  }

  // ---------- master render ----------
  // Compare successive public views, so chat and reconnects don't replay a throw.
  let previousView=null, rolling=null, finishBotRoll=null;
  // Progress-card flights go to the Progress button, or to the player's card when it is hidden.
  const gateUI={board:$('board'),game:$('game'),dest:seat=>seat===me&&!$('devBtn').hidden?$('devBtn'):$('players').querySelector(`[data-player="${seat}"]`),
    photo:seat=>(mode==='online'?extras.remote:extras.local)?.[seat]};
  $('cards').addEventListener('close',()=>{ if(V?.ck && window.GateCards?.freshFor(me).length){ GateCards.clear(me); renderActions(); } });
  function showPlays() {
    const text=CF?Object.fromEntries(Object.values(CF.PROGRESS).flatMap(Object.keys).map(n=>[n,CF.describe(n,cardMode())])):cardText;
    window.ProgressPlays?.sync(V,{...gateUI,stamp,icon,cardText:text,resources:E.ALL,art:CF&&(n=>CF.find(n)&&CF.art(CF.find(n).id))},!$('pass').classList.contains('hidden'));
  }
  function render() {
    if (tv || !V || rolling) return;
    try { renderTable(); }
    catch (e) {
      reportError('table',e);
      // Whatever failed, still offer this seat its moves.
      previousView=V;
      guard('actions',renderActions); guard('hand',renderHand); guard('build',renderBuild); placeDocks();
    }
  }
  function renderTable() {
    const prev=previousView;
    if(mode==='local' && V.partner && !prev?.partner){
      showPairTip();
      window.GameAudio.ui('join');
    }
    keepAwake();
    const awaits=v=>v.trade?E.awaited(v).includes(me):E.actor(v)===me;
    const mine=V.phase!=='over' && awaits(V);
    $('game').classList.toggle('yourMove',mine);
    if(mine && prev && mode==='online' && (phone||mobile.matches) && (!awaits(prev) || prev.turnNo!==V.turnNo))
      navigator.vibrate?.([70,50,70]);
    // Same-sequence broadcasts (including chat) must not interrupt the bot pause.
    if (stealSeq!=null && (V.seq!==stealSeq || prev?.me!==me)) clearStealNotice();
    if (!prev || V.seq<prev.seq) {
      window.GateCards?.reset();
      window.SwapAnim?.dismiss();
      rollAsked=null;
    } else if (prev.me!==me || prev.turnNo!==V.turnNo) window.GateCards?.dismiss();
    if(!prev||prev.seq!==V.seq){
      origin=null;closeKnight();
      seaShip=V.pending?.piece==='ship'||!!(V.sea&&V.pending?.type==='roadBuilding'&&(!myPl().pieces.road||!E.legalRoads(V,me).length)&&myPl().pieces.ship&&E.legalShips(V,me).length);
    }
    RES=V.ck?E.ALL:E.RES;
    if(!V.ck || selection?.seq!==V.seq) selection=null;
    // Invention's second pick goes straight to the board with the first pick shown.
    const invention=!selection && swapManual!==V.seq && window.SwapAnim?.pickState(V,me);
    if(invention) selection={seq:V.seq,kind:'h',label:'Swap numbers',swap:{first:invention.first,second:null},
      options:V.ck.choices.filter(c=>c.kind==='h'&&c.label==='Swap numbers')};
    window.GameAudio.play(V.phase!=='over'&&!$('game').classList.contains('hidden'));
    $('game').classList.toggle('party',V.players.length>2);
    $('game').classList.toggle('expanded',!!V.ck);
    document.body.classList.toggle('expansion',!!V.ck);
    $('watch').hidden=!V.ck;
    if(!V.ck && $('myTracks')) $('myTracks').hidden=true;
    $('goal').textContent=(V.sea?E.maps[V.sea.map].name+' · ':V.ck?'Castles & Raiders · ':V.duel?'Duel Isle · ':'Classic · ')+'First to '+V.vpTarget+' points'+(V.friendlyRobber?' · Friendly robber (≤2 visible VP)':'');
    $('scenario').innerHTML=V.sea?'<ul>'+seaHelp(E.maps[V.sea.map])+'</ul>':V.ck?'<details class="rules"><summary>Expansion rules</summary><ul>'+cityHelp+'</ul></details>':'';
    $('deckName').textContent=V.ck?'Progress cards':'Development';
    const newThrow=prev && prev.phase==='main' && prev.turnNo===V.turnNo && !prev.rolled && V.rolled && V.dice;
    if (newThrow) {
      window.HexAccessUI?.rolled();
      const snapshot=V;
      // The timer also identifies this throw. Ignore late completions after
      // leaving a room or after the watchdog already released the controls.
      const finish=()=>{
        if (rolling!==watchdog) return;
        clearTimeout(watchdog);
        rolling=null;
        finishBotRoll=null;
        previousView={...snapshot,harvest:prev.harvest};
        const pass=mode==='local' && prev.me!==me;
        $('game').inert=pass;
        guard('dice cleanup',()=>{ $('throw').hidden=true; $('throw').replaceChildren(); });
        if (pass) { $('pass').classList.remove('hidden'); $('passBtn').focus(); }
        const fresh=V.seq===snapshot.seq && !pass;
        render();
        if (fresh) {
          // After render, so a first progress card can fly to the Progress button that just appeared.
          const start=snapshot.log.lastIndexOf(snapshot.players[snapshot.current].name+' rolled '+(snapshot.dice[0]+snapshot.dice[1])+'.');
          const gains=snapshot.events.slice(start+1).filter(e=>!window.GateCards?.covered(e)).map(e=>e.msg).join(' ');
          const drew=window.GateCards?.play(snapshot,gateUI);
          if (isBot(snapshot.current)) {
            const roll=snapshot.players[snapshot.current].name+' rolled '+(snapshot.dice[0]+snapshot.dice[1])+'.';
            toast(roll+(gains?' '+gains:''));
          } else if (start>=0 && (drew||gains) && !snapshot.pending) toast([drew,gains].filter(Boolean).join(' · '));
          else if (drew) toast(drew);
          if (drew) render();
        }
        if(!pass&&snapshot.turnNo===V.turnNo)pulseNumbers(snapshot);
      };
      const watchdog=setTimeout(()=>{ console.warn('Dice animation did not finish; showing the table.'); guard('dice',finish); },ROLL_WATCHDOG_MS);
      rolling=watchdog;
      if (mode==='online' && roomPlayers.some(p=>p.bot)) finishBotRoll={seq:V.seq,finish};
      try {
        rollPrompt.hidden=true;
        closePopups();
        $('game').inert=true;
        $('pass').classList.add('hidden');
        $('toast').classList.add('hidden');
        $('result').replaceChildren();
        $('status').textContent=isBot(V.current)?V.players[V.current].name+' is rolling…':'Rolling…';
        const gate=V.events.find(e=>e.seq===V.seq&&e.gate)?.gate;
        TableDice.roll($('throw'),V.dice,V.ck?.event,prev.ck?.raids!==V.ck?.raids?V.ck?.battle:null,gate,
          isBot(V.current)?V.players[V.current].name:null)
          .catch(e=>reportError('dice',e)).finally(()=>guard('dice',finish));
      } catch (e) { reportError('dice',e); guard('dice',finish); }
      return;
    }
    guard('card reveal',()=>{
      CF?.forSeat(me);
      // A development card bought just now: only this seat's view carries newDev.
      const was=prev?.players[me]?.newDev, now=V.players[me]?.newDev;
      if(CF && prev && prev.me===me && V.seq>prev.seq && was && now && now.length===was.length+1 && prev.turnNo===V.turnNo)
        CF.reveal(now.at(-1),{title:'You drew',seat:me,note:'Playable from your next turn'+(now.at(-1)==='vp'?' · kept secret':'')});
    });
    let swapped=null;
    guard('swap',()=>{ swapped=window.SwapAnim?.detect(prev,V); });
    const theft=prev && prev.me===me && V.seq>prev.seq &&
      window.StealAnim?.fresh(V,V.seq-1)[0];
    if (theft) {
      stealSeq=V.seq;
      $('toast').classList.add('hidden');
      $('stealNotice').innerHTML=(theft.at?.kind==='v'?bandit:'')+esc(window.StealAnim.caption(V,theft));
      if (!isBot(theft.to)) stealTimer=setTimeout(clearStealNotice,3000);
    } else if (!(V.partner && isBot(V.current)) && !swapped && prev && prev!==V && V.seq>prev.seq && !V.trade && !prev.trade &&
        V.phase!=='over' && prev.me===me) {
      if (isBot(prev.current) && V.turnNo!==prev.turnNo && prev.phase==='main') {
        toast(prev.players[prev.current].name+' ends turn.');
      } else if (isBot(E.actor(prev)) && prev.pending?.type!=='discard') {
        // Use only this seat's visible log. An award or setup announcement
        // can follow the actual move in the same sequence.
        const events=V.events.filter(e=>e.seq===V.seq);
        const move=events.find(e=>e.msg.startsWith(prev.players[E.actor(prev)].name+' '));
        if (move) toast(move.msg);
      } else if(V.log.at(-1)!==prev.log.at(-1) && !V.events.at(-1)?.play) guard('log toast',()=>toast(V.ck&&window.GateCards?.play(V,gateUI)||V.log.at(-1)));
    }
    if(V.harvest?.turn===V.turnNo&&prev?.harvest?.turn!==V.turnNo&&prev?.turnNo===V.turnNo&&prev.me===me)
      requestAnimationFrame(()=>gather(V));
    if (!prev || prev.me!==me || prev.phase!==V.phase) cards().forEach(card=>card.remove());
    if ((!prev?.trade && V.trade) || (!prev?.pending && V.pending) || (prev?.phase!==V.phase && V.phase==='over') || prev?.me!==me) closePopups();
    previousView=V;
    if (build && (!canBuildNow() || V.trade)) build = null;
    $('phase').textContent = V.phase==='setup' ? 'Setup · '+(V.setup.step+1)+' of '+V.setup.order.length : 'Turn '+V.turnNo+' · '+V.players[V.current].name;
    if(mine && (phone||mobile.matches)) $('phase').textContent='Your move · '+(V.phase==='setup'?'Setup':'Turn '+V.turnNo);
    const active=V.phase==='over'?V.winner:V.current;
    if(V.grand && V.phase==='main') $('phase').textContent=pairTitle(V);
    const spokenPhase=$('phase').textContent+symbols.label(V.players,active);
    $('phase').prepend(symbols.prefix(active));
    if(prev?.me!==me||prev?.turnNo!==V.turnNo)exitBuild();
    prepareBuild();
    guard('board',()=>drawBoard(prev));
    // After the board, so the card leaves from where the bandit or pirate lands.
    guard('steal',()=>window.StealAnim?.sync(prev,V,{board:$('board'),hand:$('hand'),players:$('players'),icon}));
    if(swapped) {
      // After the shared progress-card reveal, so the card is explained before the tokens move.
      const snapshot=V, [h]=swapped.hexes;
      const run=()=>guard('swap animation',()=>{
        if(V?.ck && V.board.hexes[h]?.num===snapshot.board.hexes[h].num) window.SwapAnim.play(V,swapped,{board:$('board'),game:$('game')});
        else window.SwapAnim.dismiss();
      });
      if(window.ProgressPlays) {
        guard('swap hold',()=>window.SwapAnim.hold(V,swapped,$('board')));
        window.ProgressPlays.afterReveal(run);
      } else run();
    }
    let st='';
    if(!prev||V.seq<prev.seq) spoken.status=spoken.turn=null;
    guard('status',()=>{
      const [text, mine] = statusText(); st=text;
      $('status').innerHTML = banditPrompt(V.pending)?bandit+esc(st):banditText(st);
      $('status').classList.toggle('mine', !!mine);
      // One polite channel: the turn and what this seat must do next.
      const turn=V.phase+':'+V.turnNo+':'+V.current+':'+(V.setup?.step??'');
      if(st!==spoken.status||turn!==spoken.turn){
        const lead=turn!==spoken.turn&&V.phase!=='over'?spokenPhase+'. ':'';
        if(spoken.status!=null||mine) announce.say(lead+st);
        spoken.status=st; spoken.turn=turn;
      }
    });
    guard('turn picture',()=>window.TurnPic?.update($('turnPic'),V,mode==='online'?extras.remote:extras.local,matchMedia('(prefers-reduced-motion: reduce)').matches));
    guard('players',renderPlayers);
    guard('awards',renderAwards);
    guard('progress plays',showPlays);
    // The controls first: if anything below fails, the player can still act.
    guard('actions',renderActions); guard('hand',renderHand); guard('build',renderBuild); placeDocks();
    guard('hand keys',()=>window.HexAccessUI?.update());
    guard('cards',renderDev); guard('trade',renderTrade); guard('log',renderLog);
    if(V.ck) guard('cities',renderCouncil);
    guard('event',renderEvent);
    {
      if(prev?.me===me && myPl().devCount>prev.players[me].devCount &&
         !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        $('devBtn').animate([{transform:'translateY(14px) rotate(-6deg)',opacity:.5},
          {transform:'translateY(-6px)',background:'#ffe2a1'}, {transform:'none'}],
          {duration:550,easing:'ease-out'});
      }
    }
    if ($('status').dataset.last !== st) {
      $('status').dataset.last=st;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $('status').animate([{opacity:.4,transform:'translateY(4px)'},{}],{duration:240});
    }
    if (modalKind !== 'pick') renderDiscardModal();
    if(V.phase!=='over'){
      window.MatchRecap?.close();
      if(modalKind==='over'){closeModal();modalKind=null;}
      render.shownWin=null;
      return;
    }
    if (!render.shownWin || render.shownWin !== V.seq) {
      render.shownWin = V.seq;
      const rows=V.players.slice().sort((a,b)=>b.vp-a.vp).map(p=>`<li><b style="color:${p.color}">${symbols.prefix(V.players.indexOf(p))}${esc(p.name)}</b><strong>${p.vp} VP</strong></li>`).join('');
      const finish=V.finish;
      celebrate();
      modalKind = 'over';
      openModal(`<div class="victory"><small>TURN ${finish.turn} · ${V.vpTarget} VP TARGET</small><h2>🏆 ${esc(V.players[V.winner].name)} wins!</h2>
        <div class="winningMove"><b>Winning move</b>${finish.actions.map(msg=>'<p>'+esc(msg)+'</p>').join('')}
        ${finish.reveal?`<p>Revealed ${finish.reveal} victory point ${finish.reveal===1?'card':'cards'} · +${finish.reveal} VP</p>`:''}</div>
        <ul>${rows}</ul>${V.chronicle?'<button class="wide" data-a="recap">Match report & replay</button>':''}</div><div class="row victoryActions"><button data-a="backMenu">Back to menu</button><button data-a="closeModal">View board</button>${mode === 'online' ? '<button class="primary" data-a="rematch">Rematch</button>' : '<button class="primary" data-a="newLocal">New game</button>'}</div>`);
    }
  }

  const spoken={status:null,turn:null};
  // ---------- clicks ----------
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-a]');
    if (!b || b.disabled) return;
    const a = b.dataset.a;
    switch (a) {
      case 'switchRoute':cancelOpening();seaShip=!seaShip;render();break;
      case 'pickRoute':cancelOpening();seaShip=!!b.dataset.ship;render();break;
      case 'roll': send({ type: 'roll' }); break;
      case 'endTurn': exitBuild(); build = null; send({ type: 'endTurn' }); break;
      case 'endRoadBuilding': send({ type: 'endRoadBuilding' }); break;
      case 'steal': send({ type: 'steal', target: +b.dataset.t }); break;
      case 'robberPick': robberPick=b.dataset.k||null; render(); break;
      case 'cancelBuild':
        // Backing out of an Invention preview keeps the first pick; cancelling it falls back to the event dialog.
        if(selection?.swap?.second!=null) { selection.swap.second=null; render(); break; }
        if(selection?.swap) swapManual=V.seq;
        origin=null; selection=null; build=null; render(); break;
      case 'swapConfirm': {
        const pick=selection?.swap&&selection.options.find(c=>c.target===selection.swap.second);
        selection=null;
        if(pick) send({type:'cities',id:pick.id,seq:V.seq}); else render();
        break;
      }
      case 'build': {
        $('workshop').close();
        origin=null;const k = b.dataset.k;
        if (k === 'dev') { send({ type: 'buyDev' }); break; }
        build = build === k ? null : k;
        render();
        break;
      }
      case 'playDev': {
        $('cards').close();
        const c = b.dataset.c;
        if (c === 'yearOfPlenty') pickResources('Bountiful Harvest: take 2 resources', 2, (p) => send({ type: 'playDev', card: c, r1: p[0], r2: p[1] }));
        else if (c === 'monopoly') pickResources('Market Corner: take every card of…', 1, (p) => send({ type: 'playDev', card: c, r: p[0] }));
        else send({ type: 'playDev', card: c });
        break;
      }
      case 'market': exitBuild();build=null; render(); openMarket(); break;
      case 'closeMarket': market.close(); break;
      case 'request': choosingRequest=!choosingRequest; drawMarket(); break;
      case 'bank': case 'player': choosingRequest=false; tab=a; drawMarket(); break;
      case 'selectBank': {
        const {side,r,d}=b.dataset, bag=ui.bank[side];
        const step=side==='give'?myPl().ratios[r]:1;
        bag[r]=(bag[r]||0)+step*Number(d);
        choosingRequest=false;
        drawMarket(); break;
      }
      case 'bankTrade': submitting={seq:V.seq}; b.disabled=true; send({type:'bankTradeBatch',...ui.bank}); break;
      case 'step': {
        const s = b.dataset.side, r = b.dataset.r, d = +b.dataset.d;
        choosingRequest=false;
        const max = s === 'give' ? myPl().res[r] : E.pileSize(V);
        ui.offer[s][r] = Math.max(0, Math.min(max, ui.offer[s][r] + d));
        const other = s === 'give' ? 'get' : 'give';
        if (ui.offer[s][r] > 0) ui.offer[other][r] = 0;
        drawMarket();
        break;
      }
      case 'clearOffer': choosingRequest=false; resetDraft(); drawMarket(); break;
      case 'counter':
        countering=true; tab='player';
        {
          // Start from our earlier counter if there is one, or from the offer as it stands.
          const sent=V.trade.replies[me]?.status==='countered' && V.trade.replies[me];
          ui.offer={give:{...(sent?sent.give:V.trade.get)},get:{...(sent?sent.get:V.trade.give)}};
        }
        drawMarket(); break;
      case 'backOffer': countering=false; drawMarket(); break;
      case 'offer':
        b.disabled=true;
        if(countering) answer({type:'counterTrade',give:ui.offer.give,get:ui.offer.get});
        else send({type:'offerTrade',to:recipient,give:ui.offer.give,get:ui.offer.get});
        break;
      case 'cancelTrade': send({ type: 'cancelTrade' }); break;
      case 'accept': answer({ type: 'respondTrade', accept: true }); break;
      case 'decline': answer({ type: 'respondTrade', accept: false }); break;
      case 'openReply': {
        const seat=+b.dataset.seat;
        if(b.getAttribute('aria-disabled')==='true') break;
        settling={seat,id:V.trade.replies[seat].id};
        drawMarket();
        $('dealStatus').focus();
        break;
      }
      case 'backReply': {
        const {seat}=settling;
        settling=null;
        drawMarket();
        market.querySelector('[data-key="reply'+seat+'"]')?.focus();
        break;
      }
      case 'takeReply': case 'declineReply':
        answer({type:'respondTrade',seat:settling.seat,replyId:settling.id,accept:a==='takeReply'}); break;
      case 'showDiscard': renderDiscardModal(); break;
      case 'discard': {
        const res=E.emptyRes();
        for(const card of $('discardPile').children) res[card.dataset.r]++;
        send({type:'discard',res});
        break;
      }
      case 'recap': window.MatchRecap?.open(V,esc); break;
      case 'closeModal': closeModal(); modalKind = null; break;
      case 'backMenu': leave(); break;
      case 'rematch': closeModal(); modalKind = null; if (ws) ws.send(JSON.stringify({ t: 'rematch' })); break;
      case 'newLocal': {
        closeModal(); modalKind = null;
        const names = localState.players.map((p) => p.name);
        const colors = localState.players.map(p=>p.color);
        localState = E.createGame(names, { shuffleTurns:true, mode:V.sea?'sea':V.ck?'cities':'classic',map:V.duel?'duel':V.sea?.map,friendlyRobber:V.friendlyRobber,diceMode:V.stackLeft!=null?'stack':'random' });
        localState.players.forEach((p,i)=>p.color=colors[i]);
        lastLocalActor = null; render.shownWin = null;
        window.GameAudio.ui('start');
        refreshLocal();
        break;
      }
    }
  });

  $('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const m = $('chatInput').value.trim();
    if (m && ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'chat', msg: m }));
    $('chatInput').value = '';
  });

  document.addEventListener('keydown', (e) => {
    if(e.key!=='Escape'||e.defaultPrevented||e.isComposing)return;
    if(prices.matches(':popover-open')){
      e.preventDefault();
      prices.hidePopover();
      priceButton.focus();
      return;
    }
    if(e.repeat){e.preventDefault();return;}
    if(document.querySelector('dialog:modal'))return;
    if(openingChoice){e.preventDefault();return cancelOpening();}
    if(confirmBuild.open&&confirmBuild.querySelector('.buildCheck')){e.preventDefault();return confirmBuild.close();}
    const dock=document.querySelector('dialog[open]');
    if(dock){e.preventDefault();dismissPopup(dock);return;}
    if(modalKind){
      e.preventDefault();
      closeModal();modalKind=null;
      return;
    }
    if(knightAt!=null){e.preventDefault();closeKnight();return;}
    if(shortTable.matches&&drawer.dataset.panel){
      e.preventDefault();
      tabs.querySelector('[aria-expanded=true]')?.focus();
      openPanel('');
      return;
    }
    if(!rollPrompt.hidden){e.preventDefault();dismissRollPrompt();return;}
    if(build||selection){
      e.preventDefault();
      $('actions').querySelector('[data-a=cancelBuild]')?.click();
      return;
    }
    if(building){e.preventDefault();exitBuild();render();}
  });

  // The controller uses the normal player controls. The screen renders only public HUD components.
  const emitTV = data => ws?.readyState===1 && ws.send(JSON.stringify(data));
  let inviteCode, inviteMarkup;
  function invite(code) {
    if(code===inviteCode) return inviteMarkup;
    const qr=window.qrcode(0,'M');
    qr.addData(location.origin+'/play/?room='+code);
    qr.make();
    inviteCode=code;
    return inviteMarkup='<div class="invite">'+qr.createSvgTag(4,16)+'<div>Scan to join<br><strong>'+code+'</strong><br>'+esc(location.host)+'/play</div></div>';
  }
  function tvPopup(lines,roll){
    const box=document.createElement('div');
    box.innerHTML=lines.map(e=>{
      if(typeof e==='string') return esc(e);
      const caption=banditText(e.msg,e);
      return e.announce?`<span aria-hidden="true">${caption}</span>`:caption;
    }).join('  ·  ');
    $('tvFeed').append(box);
    const motion=!reducedMotion();
    const animation=box.animate([{opacity:0,transform:motion?'translateY(18px)':'none'},
      {opacity:1,transform:'none',offset:.08},{opacity:1,offset:.9},{opacity:0}],
      {duration:Math.min(7500,3200+box.textContent.length*18),delay:roll?1350:0,fill:'both'});
    animation.onfinish=()=>box.remove();
  }
  const tvActing=()=>V.phase==='over'?V.winner:V.trade?.from??V.actor;
  function renderTvTrade() {
    $('tvTrade').hidden=!V.trade;
    $('tvTrade').innerHTML=V.trade?`<b>${esc(seatName(V.trade.from))} offers a trade</b>
      <div class="replies">${E.tradeSeats(V).map(x=>replyIcon(x)).join('')}</div>`:'';
  }
  function screenRoom(m,before) {
    const focused=document.activeElement;
    const focusSelector=focused?.dataset.standIn!=null?'[data-stand-in="'+focused.dataset.standIn+'"]':
      focused?.dataset.drop!=null?'[data-drop="'+focused.dataset.drop+'"]':null;
    const oldId=focused?.id;
    const prev=V;
    V=m.view;
    if(V)guard('metropolis',()=>celebrateMetro(before));
    show(V?'game':'waiting');
    const panel=$('tvPanel');
    const seats=E.turnOrder(V||m).map(i=> {
      const p=m.players[i];
      const pl=V?.players[i];
      const stand=!V || p.bot || p.open ? '' : p.standIn ? `<button data-stand-in="${i}" data-on="">Return seat</button>` :
        !p.online && V.phase!=='over' ? `<button data-stand-in="${i}" data-on="1">Replace with bot</button>` : '';
      return `<div class="tvSeat" style="border-color:${pl?.color||p.color||E.GRAND_COLORS[i]}">${V?'':'<button data-drop="'+i+'">Kick</button>'}${stand}
        <img alt="" data-portrait="${i}" ${extras.remote[i]?'src="'+extras.remote[i]+'"':'hidden'}>
        <b>${esc(p.name)}</b> ${V?'':readyStatus(p)} ${p.open?'Open':p.bot?'Bot':p.standIn?'🤖 Bot · until they return':p.online?'':'Offline'}
        ${pl?`<br>${pl.vp} VP · ${pl.resCount} resources · ${pl.devCount} cards`:''}</div>`;
    }).join('');
    const controls=`<label><input type="checkbox" id="allowReplay" ${m.guestRematch?'checked':''}> Phones may start a rematch</label>`;
    if(!V){
      $('roomCode').innerHTML=invite(m.code);
      $('roster').innerHTML=seats+controls;
      $('seatsFilled').textContent=m.players.length+' / '+m.capacity+' seated';
      $('botPicker').hidden=m.players.length>=m.capacity;
      $('startBots').hidden=m.players.length<2 || !m.players.every(p=>p.bot);
      $('addBot').onclick=()=>emitTV({t:'addBot',color:$('botColor').value,difficulty:$('botDifficulty').value.toLowerCase()});
      $('startBots').onclick=()=>emitTV({t:'startBots'});
      $('waitHint').textContent=lobbyHint(m);
    } else {
      if(!prev) $('roster').replaceChildren();
      const prompts={discard:'Discard cards',robber:V.pending?.only==='pirate'?'Move the pirate':V.sea&&!V.pending?.only?'Move the bandit or pirate':'Move the bandit',steal:'Choose a player',roadBuilding:'Place a route'};
      const action=V.pending?prompts[V.pending.type]||V.pending.type:V.trade?'Trade offer':
        V.phase==='setup'?'Place '+V.setup.need:V.partner?'Partner turn':'Turn '+V.turnNo+(V.rolled?'':' · Roll dice');
      const acting=tvActing();
      const turn=V.players[acting].name+(V.phase==='over'?' wins!':' · '+action);
      panel.innerHTML=invite(m.code)+seats+controls+
        (m.report?'<button id="tvReport">Match report</button>':'')+
        (V.phase==='over'?'<button id="tvAgain">Rematch</button>':'');
      $('tvReport')?.addEventListener('click',()=>window.MatchRecap?.open({...V,...m.report},esc));
      $('tvAgain')?.addEventListener('click',()=>emitTV({t:'rematch'}));
      if(!prev || V.seq<prev.seq){
        $('tvFeed').replaceChildren();
        const order=V.log.find(line=>line.startsWith('Turn order: '));
        if(V.phase==='setup' && order)tvPopup([order]);
      }
      $('game').classList.toggle('party',V.players.length>2);
      $('game').classList.toggle('expanded',!!V.ck);
      $('codeTag').textContent='Room '+m.code;
      $('goal').textContent='First to '+V.vpTarget+' points';
      $('phase').textContent=V.grand && V.phase==='main'
        ? pairTitle(V)
        : 'Room '+m.code+' · '+(V.ck?'Castles & Raiders':V.sea?'Tides & Sails':'Classic');
      $('status').innerHTML=(banditPrompt(V.pending)?bandit:'')+`<span id="tvSymbol">${symbols.prefix(acting)}</span>`+esc(turn);
      window.TurnPic?.update($('turnPic'),{...V,current:acting},extras.remote,reducedMotion());
      renderDice();
      renderPlayers();
      guard('trade',renderTvTrade);
      renderAwards();
      renderLog();
      $('tvTracks').hidden=!V.ck;
      if(V.ck) $('tvTracks').innerHTML='<strong>City improvements</strong>'+trackTable()+
        '<small>'+(7-V.ck.ship)+' to raid · '+V.players.reduce((n,p)=>n+p.knights,0)+' / '+V.ck.attack+' defense</small>';
      drawBoard(prev);
      window.GameAudio.play(V.phase!=='over');
      window.GameAudio.notify(prev,V);
      window.StealAnim?.sync(prev,V,{board:$('board'),players:$('players'),icon});
      if(prev && V.seq>prev.seq){
        if(V.phase==='over' && prev.phase!=='over')celebrate();
        const lines=V.events.filter(e=>e.seq>prev.seq);
        V.players.forEach((p,i)=>{
          const gain=p.vp-prev.players[i].vp;
          if(gain>0)lines.push(p.name+' +'+gain+' VP');
        });
        // The icons show who answered. Only the outcome of an offer gets a caption.
        if(prev.trade) lines.splice(0,V.trade?lines.length:lines.length-1);
        const roll=prev.phase==='main' && prev.turnNo===V.turnNo && !prev.rolled && V.rolled && V.dice;
        if(roll) TableDice.roll($('throw'),V.dice,V.ck?.event,null,null,V.players[V.current].name)
          .catch(error=>reportError('dice',error));
        if(V.harvest?.turn===V.turnNo && prev.harvest?.turn!==V.turnNo){
          const snapshot=V;
          setTimeout(()=>{if(V?.turnNo===snapshot.turnNo)gather(snapshot);},roll?1800:0);
        }
        if(lines.length) tvPopup(lines,roll);
      }
      if(m.speech && $('speechEnabled').checked && (!m.players[m.speech.seat].bot || $('banterEnabled').checked))
        tvPopup([m.players[m.speech.seat].name+' · '+m.speech.msg]);
    }
    if(focusSelector) document.querySelector(focusSelector)?.focus({preventScroll:true});
    else if(oldId && !focused.isConnected) $(oldId)?.focus({preventScroll:true});
    $('allowReplay').onchange=e=>emitTV({t:'tvConfig',guestRematch:e.target.checked});
    document.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>{
      const seat=+b.dataset.drop;
      if(confirm('Remove '+m.players[seat].name+'?')) emitTV({t:'kick',seat});
    });
  }
  if(tv || phone){
    document.body.classList.add(tv?'tv':'phone');
    document.querySelector('#lobby h2').textContent=tv?'Host on TV':'Join the TV game';
    if(tv){
      $('gamePanel').insertAdjacentHTML('beforeend','<section id="tvPanel"></section>');
      $('game').insertAdjacentHTML('beforeend','<aside id="tvTracks" hidden></aside><section id="tvTrade" aria-label="Trade offer" hidden></section><div id="tvFeed" role="status"></div>');
      $('historyBtn').querySelector('span').textContent='Chronicle';
      $('chatForm').classList.add('hidden');
    } else {
      document.querySelector('#lobby .eyebrow').textContent='TV controller';
      $('joinBtn').textContent='Join game';
    }
  }

  // Detailed descriptions and the keyboard layer.
  const playerSymbols=$('playerSymbols');
  playerSymbols.checked=store.get('hx-symbols')==='on';
  symbols.setEnabled(playerSymbols.checked);
  playerSymbols.onchange=()=>{
    symbols.setEnabled(playerSymbols.checked);
    store.set('hx-symbols',symbols.enabled?'on':'off');
    mapped=null; // Refresh the minimap even at the same game sequence.
    for(const badge of document.querySelectorAll('.metroBanner b[data-owner]'))
      badge.textContent=symbols.prefix(+badge.dataset.owner).trim();
    if(!V)return;
    if(tv){
      $('tvSymbol').textContent=symbols.prefix(tvActing());
      renderPlayers();
      renderTvTrade();
      drawBoard(V);
    }else{
      render();
    }
  };
  if($('detailDesc')){
    $('detailDesc').checked=detailed();
    $('detailDesc').onchange=()=>{
      store.set('hx-detail-desc',$('detailDesc').checked?'on':'off');
      if(V&&!tv) render();
    };
  }
  if(!tv) guard('keyboard',()=>{
    window.HexAccessUI=window.HexAccess?.init({
      store,
      say:msg=>announce.say(msg),
      resources:()=>RES,
      hand:()=>V?myPl().res||{}:{},
      status:()=>V?[$('phase').textContent+symbols.label(V.players,V.current),notice.hidden?$('status').textContent:notice.firstElementChild.textContent,V.dice&&V.phase!=='setup'?'Last roll '+(V.dice[0]+V.dice[1]):'',
        $('safety').textContent].filter(Boolean).join('. ')+'.':'',
      focusBoard,openPanel,
      choose:chooseTarget,
      describe:()=>{
        if(!V) return null;
        const options=boardOptions.length?boardOptions:currentOptions();
        return {summary:LM.describe(V,me,{options}),options};
      }
    });
  });

  // Only let a restored room deliver views once every control and handler exists.
  if (boot) boot.phase='ready';
  const active = store.get(prefix+'active');
  const startTV=tv && sessionStorage.getItem('hx-start-tv');
  if (startTV) {
    sessionStorage.removeItem('hx-start-tv');
    connect({ ...JSON.parse(startTV), t:'create', tv:true });
  } else if (active && store.get(prefix+'token-' + active) && (!params.get('room') || params.get('room').toUpperCase() === active)) {
    connect({ t: 'join', code: active, token: store.get(prefix+'token-' + active), rejoinOnly: true });
  }
})();
