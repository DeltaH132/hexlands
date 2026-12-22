// Hexlands game engine — shared by the server (Node) and the browser.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HexEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
  const GOODS = ['paper','cloth','coin'];
  const ALL = RES.concat(GOODS);
  const types = s => s.ck ? ALL : RES;
  const COST = {
    ship: {wood:1,sheep:1},
    road: { wood: 1, brick: 1 },
    settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
    city: { wheat: 2, ore: 3 },
    dev: { sheep: 1, wheat: 1, ore: 1 },
  };
  const DEV_NAMES = {
    knight: 'Knight',
    vp: 'Victory Point',
    roadBuilding: 'Road Crew',
    yearOfPlenty: 'Bountiful Harvest',
    monopoly: 'Market Corner',
  };
  const COLORS = ['#d9473b', '#2f6fd6', '#e8a317', '#3c9a4b'];
  const GRAND_COLORS = [...COLORS, '#962fa4', '#fff9df'];

  // Carry existing seat preferences and saved tables across the palette change.
  const seatColor=color=>color==='#a54100'?GRAND_COLORS[4]:color;

  // Resolve conflicts in arrival order, using the original four defaults first.
  function seatColors(preferences) {
    const free = GRAND_COLORS.slice();
    return preferences.map(color => free.splice(Math.max(0, free.indexOf(seatColor(color))), 1)[0]);
  }

  const pileSize = s => s.grand ? 24 : 19;

  class RuleError extends Error {}
  const need = (cond, msg) => { if (!cond) throw new RuleError(msg); };

  function shuffle(a, rng = Math.random, randomInt = max => Math.floor(rng() * max)) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const emptyRes = () => Object.fromEntries(ALL.map(k => [k, 0]));
  const sumRes = (r) => ALL.reduce((t, k) => t + ((r && r[k]) || 0), 0);
  const hasRes = (have, req) => ALL.every((k) => (have[k] || 0) >= (req[k] || 0));
  function addRes(a, b, sign = 1) { ALL.forEach((k) => { a[k] = (a[k] || 0) + sign * (b[k] || 0); }); }
  function cleanRes(r) {
    const o = emptyRes();
    if (r && typeof r === 'object') ALL.forEach((k) => { const n = Math.floor(Number(r[k]) || 0); o[k] = n > 0 ? n : 0; });
    return o;
  }
  function fmtRes(r) {
    return ALL.filter((k) => r[k]).map((k) => `${r[k]} ${k}`).join(', ') || 'nothing';
  }

  // ---------- board ----------
  // Original island scenarios. Each cluster has its own landing score.
  const maps={
    horizon:{name:'Far Horizon',target:12,bonus:2,pirate:[0,-3],clusters:[[[4,-3],[4,-2],[4,-1]],[[-4,1],[-4,2],[-4,3]]]},
    isles:{name:'Crown Isles',target:13,bonus:1,pirate:[-2,-1],clusters:[[[0,-4],[1,-4]],[[4,-2],[4,-1]],[[-1,4],[0,4]],[[-4,2],[-4,1]]]},
    passage:{name:'North Passage',target:12,bonus:2,pirate:[-3,0],clusters:[[[0,-4],[1,-4],[2,-4],[3,-4],[4,-4]],[[-4,4],[-3,4],[-2,4],[-1,4],[0,4]]]},
    chase:{
      name:'Island Chase',cities:true,target:16,bonus:2,
      // The pirate's open-sea start, away from every island (axial q,r).
      pirate:[-2,-1],
      names:['Ember Isle','Pine Cay','Gull Rock','Sunspire'],
      clusters:[[[5,-2],[5,-3]],[[1,-4],[2,-4],[3,-4]],[[-1,4],[-2,4],[-3,4]],[[-5,2],[-5,3]]],
      // Far gold coasts, nearer ordinary production. Each pair of opposite shores has equal odds.
      goldIslands:[1,4],
      numbers:[[5,10],[4,8,11],[10,6,3],[9,4]],
      channel:[[4,-3],[4,-2],[4,-1],[-4,1],[-4,2],[-4,3]]
    }
  };
  // Land games historically store horizon as an unused map value.
  const lobbyMaps = {
    classic: {section:'Classic', name:'Founders’ Shore', mode:'classic', map:'horizon', hint:'Settle and trade on one island'},
    duel: {section:'Classic', name:'Duel Isle', mode:'classic', map:'duel', hint:'Two players · smaller island · first to 8'},
    cities: {section:'Castles & Raiders', name:'Barbarian Bay', mode:'cities', map:'horizon', hint:'Defend cities from barbarian raids'},
    horizon: {section:'Tides & Sails', name:maps.horizon.name, mode:'sea', map:'horizon', hint:'Sail to two distant shores'},
    isles: {section:'Tides & Sails', name:maps.isles.name, mode:'sea', map:'isles', hint:'Settle four small islands'},
    passage: {section:'Tides & Sails', name:maps.passage.name, mode:'sea', map:'passage', hint:'Cross the northern strait'},
    chase: {section:'Island Chase (Castles & Raiders + Tides & Sails)', name:maps.chase.name, mode:'sea', map:'chase', hint:'Sail for gold and repel raids'}
  };

  function ocean(coords,map) {
    const islands=new Map();
    map.clusters.forEach((group,i)=>group.forEach(point=>islands.set(String(point),i+1)));
    const radius=map.channel?5:4;
    for(let q=-radius;q<=radius;q++) for(let r=-radius;r<=radius;r++) {
      const d=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
      if(d===3||islands.has(String([q,r]))) coords.push([q,r]);
    }
    if(map.channel) coords.push(...map.channel);
    return islands;
  }
  // Where the pirate starts on a Tides & Sails map: its open-sea hex, else the first sea hex.
  function pirateStart(s) {
    const H=s.board.hexes,[q,r]=maps[s.sea?.map]?.pirate||[];
    const i=H.findIndex(h=>h.res==='sea'&&h.q===q&&h.r===r);
    return i>=0?i:H.findIndex(h=>h.res==='sea');
  }
  // Castles & Raiders: the bandit and the pirate stay put until the first barbarian raid.
  const frozen=s=>!!s.ck&&!s.ck.raids;
  const protectedPlayer=(s,p)=>s.friendlyRobber && publicVP(s,p)<=2;
  function protectedTile(s,h) {
    if(!s.friendlyRobber) return false;
    if(h.res==='sea') return h.edges.some(e=>s.sea.ships[e]!=null && protectedPlayer(s,s.roads[e]));
    return h.verts.some(v=>s.buildings[v] && protectedPlayer(s,s.buildings[v].owner));
  }
  // Tiles the bandit (land) or the pirate (sea) may move to while a move is pending.
  function robberHexes(s) {
    const pd=s.pending;
    if(pd?.type!=='robber'||frozen(s)) return [];
    return s.board.hexes.map((_,i)=>i).filter(i=>{
      const sea=s.board.hexes[i].res==='sea';
      if(pd.only && sea!==(pd.only==='pirate')) return false;
      if(protectedTile(s,s.board.hexes[i])) return false;
      return sea?i!==s.sea?.pirate:i!==s.robber;
    });
  }
  function legalShips(s,p,skip=-1) {
    if(!s.sea) return [];
    return s.board.edges.flatMap(({v,hexes},i)=>{
      if(s.roads[i]!=null||hexes.includes(s.sea.pirate)||!hexes.some(h=>s.board.hexes[h].res==='sea')) return [];
      if(s.phase==='setup') return v.includes(s.setup.lastV)?[i]:[];
      return v.some(x=>{
        if(s.buildings[x]) return s.buildings[x].owner===p;
        const knight=s.ck?.units[x];
        if(knight && knight.owner!==p) return false;
        return s.board.vertices[x].edges.some(e=>e!==skip&&s.roads[e]===p&&s.sea.ships[e]!=null);
      })?[i]:[];
    });
  }
  function strandsKnight(s,p,e) {
    return s.ck && s.board.edges[e].v.some(v=>s.ck.units[v]?.owner===p &&
      !s.board.vertices[v].edges.some(j=>j!==e && s.roads[j]===p));
  }
  function movable(s,p) {
    if(!s.sea||s.sea.moved===s.turnNo) return [];
    return Object.keys(s.sea.ships).map(Number).filter(e=>{
      const edge=s.board.edges[e];
      return s.roads[e]===p && s.sea.ships[e]<s.turnNo && !edge.hexes.includes(s.sea.pirate) &&
        !strandsKnight(s,p,e) &&
        edge.v.some(x=>s.buildings[x]?.owner!==p && !s.board.vertices[x].edges.some(j=>j!==e&&s.roads[j]===p&&s.sea.ships[j]!=null)) &&
        legalShips(s,p,e).length;
    });
  }
  function canRoute(s,p) {
    return (s.players[p].pieces.road&&legalRoads(s,p).length)||(s.players[p].pieces.ship&&legalShips(s,p).length);
  }
  function stack(rng) {
    return shuffle(Array.from({length:36},(_,i)=>[1+Math.floor(i/6),1+i%6]),rng);
  }
  function dicePair(s) {
    if(!s.stack) return [1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)];
    const dice=s.stack.pop();
    s.stats.draws++;
    if(s.stack.length===18){
      s.stack=stack();
      s.stats.resets++;
      s.stats.lastReset=s.stats.rolls+1;
    }
    return dice;
  }
  function goldChoice(s) {
    if(!s.sea) return;
    const p=s.players.map((_,i)=>seatAfter(s,s.current,i)).find(i=>s.sea.gold[i]);
    s.pending=p!=null&&RES.some(r=>s.bank[r])?{type:'gold',player:p}:null;
    if(!s.pending) s.sea.gold.fill(0);
  }
  function buildBoard(rng = Math.random,map,duel,grand) {
    const S3 = Math.sqrt(3);
    const coords = [];
    if(grand) {
      // Grand Isle narrows to three tiles at both tips.
      for(let r=-3;r<=3;r++) {
        const width=6-Math.abs(r);
        for(let i=0;i<width;i++) coords.push([i-(width-1+r)/2,r]);
      }
    } else for (let q = -2; q <= 2; q++)
      for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) {
        // At the eastern cutoff keep the middle of three tied hexes.
        if(duel && 2*q+r>=2 && !(q===1 && r===0)) continue;
        coords.push([q, r]);
      }

    const islands=map && ocean(coords,map);
    const hexes = [], vertices = [], edges = [], vmap = {}, emap = {};
    coords.forEach(([q, r], hi) => {
      const x = S3 * (q + r / 2 + (duel ? .5 : 0)), y = 1.5 * r;
      const h = { q, r, x, y, res: null, num: null, verts: [], edges: [] };
      for (let i = 0; i < 6; i++) {
        const ang = (Math.PI / 180) * (60 * i - 30);
        const vx = x + Math.cos(ang), vy = y + Math.sin(ang);
        const key = Math.round(vx * 100) + ',' + Math.round(vy * 100);
        let vid = vmap[key];
        if (vid === undefined) {
          vid = vertices.length; vmap[key] = vid;
          vertices.push({ x: vx, y: vy, hexes: [], adj: [], edges: [], port: null });
        }
        vertices[vid].hexes.push(hi);
        h.verts.push(vid);
      }
      for (let i = 0; i < 6; i++) {
        const a = h.verts[i], b = h.verts[(i + 1) % 6];
        const key = Math.min(a, b) + '-' + Math.max(a, b);
        let eid = emap[key];
        if (eid === undefined) {
          eid = edges.length; emap[key] = eid;
          edges.push({ v: [a, b], hexes: [] });
          vertices[a].edges.push(eid); vertices[b].edges.push(eid);
          vertices[a].adj.push(b); vertices[b].adj.push(a);
        }
        edges[eid].hexes.push(hi);
        h.edges.push(eid);
      }
      hexes.push(h);
    });

    const hadj = hexes.map(() => new Set());
    edges.forEach((e) => {
      if (e.hexes.length === 2) { hadj[e.hexes[0]].add(e.hexes[1]); hadj[e.hexes[1]].add(e.hexes[0]); }
    });

    const tiles = shuffle(grand ? [
      ...RES,...RES,...RES,...RES,...RES,'wood','wheat','sheep','desert','desert',
    ] : duel ? [...RES,...RES,'wood','sheep','wheat','desert'] : [
      ...Array(4).fill('wood'), ...Array(3).fill('brick'), ...Array(4).fill('sheep'),
      ...Array(4).fill('wheat'), ...Array(3).fill('ore'), 'desert',
    ], rng);
    tiles.forEach((t, i) => { hexes[i].res = t; });

    const nums = duel ? [2,3,4,5,5,6,8,9,9,10,10,11,12] : [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
    if(grand) nums.push(2,3,4,5,6,8,9,10,11,12);
    const hot = (n) => n === 6 || n === 8;
    for (let tries = 0; tries < 5000; tries++) {
      shuffle(nums, rng);
      let k = 0;
      hexes.forEach((h) => { h.num = !h.res || h.res === 'desert' ? null : nums[k++]; });
      const bad = hexes.some((h, i) => hot(h.num) && [...hadj[i]].some((j) => hot(hexes[j].num)));
      if (!bad) break;
      if(grand && tries===4999) {
        // Even a constant RNG must produce a fair board. One colour of
        // the triangular grid contains at least ten independent sites.
        const group=h=>((2*h.q-2*h.r)%3+3)%3;
        const sites=[0,1,2].map(c=>hexes.filter(h=>h.num && group(h)===c)).find(g=>g.length>=6);
        const reds=nums.filter(hot), others=nums.filter(n=>!hot(n));
        hexes.filter(h=>h.res!=='desert').forEach(h=>h.num=sites.includes(h)&&reds.length?reds.pop():others.pop());
      }
      if(duel) {
        // The single 8 can always swap with a numbered tile away from the 6.
        const six=hexes.findIndex(h=>h.num===6), eight=hexes.find(h=>h.num===8);
        const choices=hexes.filter((h,i)=>h.num && i!==six && !hadj[six].has(i));
        const other=choices[Math.floor(rng()*choices.length)];
        [other.num,eight.num]=[eight.num,other.num];
        break;
      }
    }

    if(map) {
      const resources=shuffle([...RES,...RES],rng);
      let j=0;
      hexes.slice(19).forEach(h=>{
        h.island=islands.get(String([h.q,h.r]))||0;
        if(map.numbers && h.island) {
          const group=h.island-1;
          const index=map.clusters[group].findIndex(([q,r])=>q===h.q&&r===h.r);
          h.num=map.numbers[group][index];
          h.res=map.goldIslands.includes(h.island) && index===0?'gold':resources.pop();
          return;
        }
        h.res=h.island?(map.clusters[h.island-1][0].join()===String([h.q,h.r])?'gold':resources.pop()):'sea';
        if(h.island) h.num=[5,9,4,10,6,3,8,11,4,5][j++];
      });
    }
    // ports on coastal edges, evenly spaced around the island
    const coast = edges.map((_, i) => i).filter((i) => edges[i].hexes.filter(h=>grand||h<19).length === 1);
    const mid = (i) => {
      const [a, b] = edges[i].v;
      return [(vertices[a].x + vertices[b].x) / 2, (vertices[a].y + vertices[b].y) / 2];
    };
    coast.sort((a, b) => { const ma = mid(a), mb = mid(b); return Math.atan2(ma[1], ma[0]) - Math.atan2(mb[1], mb[0]); });
    const shift = Math.floor(rng() * 3);
    const portCount=grand?11:duel?7:9;
    const spacing=grand||duel ? Array.from({length:portCount},(_,i)=>Math.floor(i*coast.length/portCount))
      : [0, 3, 6, 10, 13, 16, 20, 23, 26];
    const picks=spacing.map(i=>(i+shift)%coast.length);
    const types = shuffle([...Array(portCount-RES.length).fill('any'),...RES], rng);
    const ports = picks.map((ci, k) => {
      const eid = coast[ci], type = types[k], ratio = type === 'any' ? 3 : 2;
      edges[eid].v.forEach((v) => { vertices[v].port = { type, ratio }; });
      const [mx, my] = mid(eid);
      const h = hexes[edges[eid].hexes[0]];
      return { edge: eid, type, ratio, x: mx + (mx - h.x) * 0.6, y: my + (my - h.y) * 0.6 };
    });

    return { hexes, vertices, edges, ports };
  }

  // ---------- game creation ----------
  function createGame(names, opts = {}) {
    const rng = opts.rng || Math.random;
    const map=opts.mode==='sea'?(Object.hasOwn(maps,opts.map)?opts.map:'horizon'):null;
    const duel=(opts.mode||'classic')==='classic' && opts.map==='duel';
    if(duel) need(names.length===2,'Duel Isle requires two players');

    const n = names.length;
    const grand=n>4 && (opts.mode||'classic')==='classic' && !duel;
    need(n>=2&&n<=(grand?6:4),grand?'Choose up to six players':'Choose two to four players');
    const board = buildBoard(rng,map && maps[map],duel,grand);
    const first = (opts.first || 0) % n;
    const fwd = []; for (let i = 0; i < n; i++) fwd.push((first + i) % n);
    if (opts.shuffleTurns) shuffle(fwd, rng, opts.turnRandomInt);
    const order = [...fwd, ...fwd.slice().reverse()];
    const devDeck = shuffle([
      ...(grand ? [...Array(6).fill('knight'),'roadBuilding','yearOfPlenty','monopoly'] : []),
      ...Array(14).fill('knight'), ...Array(5).fill('vp'),
      ...Array(2).fill('roadBuilding'), ...Array(2).fill('yearOfPlenty'), ...Array(2).fill('monopoly'),
    ], rng);
    const s = {
      board,
      // Every board has a desert, so the bandit always starts there (-1, off the board, if one never does).
      // Duel Isle has no bandit at all: -1 keeps it off the board for good.
      robber: duel ? -1 : board.hexes.findIndex((h) => h.res === 'desert'),
      buildings: {}, roads: {},
      players: names.map((name, i) => ({
        name: String(name || `Player ${i + 1}`).slice(0, 20), color: GRAND_COLORS[i],
        res: emptyRes(), dev: [], newDev: [], knights: 0,
        pieces: { road: 15, settlement: 5, city: 4 }, roadLen: 0,
      })),
      ...(grand && {grand:true,partner:false}),
      bank: grand ? Object.fromEntries(RES.map(r=>[r,24])) : { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 },
      devDeck,
      phase: 'setup',
      setup: { order, step: 0, need: 'settlement', lastV: null },
      current: order[0], rolled: false, dice: null, pending: null, devPlayed: false, trade: null,
      stats:{rolls:0,totals:Array(11).fill(0),draws:0,resets:0,lastReset:null,sevens:0,sinceSeven:0},
      largestArmy: null, longestRoad: null, winner: null,
      ...(duel && {duel:true}),
      // Friendly robber has nothing to protect on Duel Isle, which has no bandit.
      friendlyRobber: !duel && (opts.friendlyRobber ?? false),
      vpTarget: duel ? 8 : opts.vpTarget || 10, turnNo: 0, seq: 0, log: [],
    };
    if(opts.diceMode==='stack') s.stack=stack(rng);
    if (opts.mode==='cities'||maps[map]?.cities) cities.init(s,rng);
    if(map) {
      s.sea={map,ships:{},moved:null,pirate:null,gold:Array(n).fill(0)};
      s.sea.pirate=pirateStart(s);
      s.vpTarget=maps[map].target;
      for(const pl of s.players){pl.pieces.ship=15;pl.landings=[];}
    }
    if (opts.shuffleTurns) log(s, 'Turn order: '+fwd.map(i=>s.players[i].name).join(', '));
    log(s, `New game! ${s.players[order[0]].name} places first.`);
    return s;
  }

  function log(s, msg, only) {
    s.log.push({msg,only,...(s.partner && {partner:true}),seq:s.seq+1,turn:s.turnNo});
    if (s.log.length > 200) s.log.splice(0, s.log.length - 200);
  }

  function announce(s,msg) {
    log(s,msg);
    s.log.at(-1).announce=true;
  }

  // ---------- rules helpers ----------
  function vertexFree(s, v) {
    if (s.buildings[v] || s.ck?.units[v]) return false;
    return s.board.vertices[v].adj.every((u) => !s.buildings[u]);
  }
  function legalSettlements(s, p, setup) {
    const out = [];
    s.board.vertices.forEach((vx, v) => {
      if (s.sea && !vx.hexes.some(i=>s.board.hexes[i].res!=='sea' && (!setup||!s.board.hexes[i].island))) return;
      if (!vertexFree(s, v)) return;
      if (setup || vx.edges.some((e) => s.roads[e] === p)) out.push(v);
    });
    return out;
  }
  function legalCities(s, p) {
    const fallen=Object.keys(s.buildings).filter(v=>s.buildings[v].owner===p && s.buildings[v].fallen);
    return (fallen.length?fallen:Object.keys(s.buildings)).map(Number)
      .filter((v) => s.buildings[v].owner === p && s.buildings[v].type === 'settlement');
  }
  function legalRoads(s, p) {
    const land=i=>!s.sea||s.board.edges[i].hexes.some(h=>s.board.hexes[h].res!=='sea');
    if (s.phase === 'setup') {
      const v = s.setup.lastV;
      return v == null ? [] : s.board.vertices[v].edges.filter((e) => land(e)&&s.roads[e] === undefined);
    }
    return s.board.edges.map((_, i) => i).filter((i) => {
      if (!land(i)||s.roads[i] !== undefined) return false;
      return s.board.edges[i].v.some((v) => {
        const b = s.buildings[v] || s.ck?.units[v];
        if (b && (!s.sea || s.buildings[v] || b.owner!==p)) return b.owner === p;
        return s.board.vertices[v].edges.some((e2) => e2 !== i && s.roads[e2] === p && s.sea?.ships[e2]==null);
      });
    });
  }
  function tradeRatio(s, p, r) {
    let best = s.ck && cities.discount(s,p,r) ? 2 : 4;
    for (const k in s.buildings) {
      if (s.buildings[k].owner !== p) continue;
      const port = s.board.vertices[k].port;
      if (!port) continue;
      if (port.type === r) best = Math.min(best, 2);
      else if (port.type === 'any') best = Math.min(best, 3);
    }
    return best;
  }
  function publicVP(s, p) {
    let vp = 0;
    for (const k in s.buildings) { const b = s.buildings[k]; if (b.owner === p) vp += b.type === 'city' ? 2 : 1; }
    if (s.largestArmy === p) vp += 2;
    if (s.longestRoad === p) vp += 2;
    return vp + (s.players[p].revealedVP||0) + (s.sea?s.players[p].landings.length*maps[s.sea.map].bonus:0) + (s.ck ? cities.bonus(s,p) : 0);
  }
  function totalVP(s, p) {
    const pl = s.players[p];
    return publicVP(s, p) + pl.dev.filter((c) => c === 'vp').length + pl.newDev.filter((c) => c === 'vp').length;
  }
  function roadLength(s, p) {
    const E = s.board.edges, V = s.board.vertices;
    let best = 0;
    const used = new Set();
    function dfs(v, len,ship) {
      if (len > best) best = len;
      const b = s.buildings[v] || s.ck?.units[v];
      if (len > 0 && b && b.owner !== p) return; // road broken by opponent building
      for (const e of V[v].edges) {
        if (s.roads[e] !== p || used.has(e)) continue;
        const water=s.sea?.ships[e]!=null;
        if(len && !s.buildings[v] && ship!==water) continue;
        used.add(e);
        dfs(E[e].v[0] === v ? E[e].v[1] : E[e].v[0], len + 1,water);
        used.delete(e);
      }
    }
    const starts = new Set();
    for (const k in s.roads) if (s.roads[k] === p) E[k].v.forEach((v) => starts.add(v));
    starts.forEach((v) => dfs(v, 0));
    return best;
  }
  function updateLongestRoad(s) {
    s.players.forEach((pl, i) => { pl.roadLen = roadLength(s, i); });
    const L = s.players.map((pl) => pl.roadLen);
    const max = Math.max(...L);
    const h = s.longestRoad;
    if (h != null && L[h] >= 5 && L[h] === max) return;
    const leaders = L.map((_, i) => i).filter((i) => L[i] === max);
    const nh = max >= 5 && leaders.length === 1 ? leaders[0] : null;
    if (nh !== h) {
      s.longestRoad = nh;
      if (nh != null) log(s, `${s.players[nh].name} takes Longest Route (${max}).`);
      else log(s, 'Longest Route is up for grabs.');
    }
  }
  function victims(s, p, h) {
    const set = new Set();
    s.board.hexes[h].verts.forEach((v) => {
      const b = s.buildings[v];
      if (b && b.owner !== p && !protectedPlayer(s,b.owner) && sumRes(s.players[b.owner].res) > 0) set.add(b.owner);
    });
    return [...set];
  }
  // Where the card is taken from, for the client's flight: the victim's building beside the
  // bandit (a city first) or their ship beside the pirate.
  function stealSource(s, t, sea) {
    const hex = s.board.hexes[sea ? s.sea?.pirate : s.robber];
    if (!hex) return null;
    if (sea) {
      const e = hex.edges.find((e) => s.sea.ships[e] != null && s.roads[e] === t);
      return e == null ? null : { kind: 'e', id: e };
    }
    const mine = hex.verts.filter((v) => s.buildings[v]?.owner === t);
    const v = mine.find((v) => s.buildings[v].type === 'city') ?? mine[0];
    return v == null ? null : { kind: 'v', id: v };
  }
  // quiet: the move's own log line already named both players, so only the card is told.
  // Each line carries steal {from,to,at}; only the thief's and victim's copy names the item.
  function steal(s, p, t, quiet, sea) {
    const vr = s.players[t].res;
    const pool = [];
    ALL.forEach((k) => { for (let i = 0; i < vr[k]; i++) pool.push(k); });
    if (!pool.length) return;
    const r = pool[Math.floor(Math.random() * pool.length)];
    vr[r]--; s.players[p].res[r]++;
    const others = s.players.map((_, i) => i).filter((i) => i !== p && i !== t);
    if(s.ck && s.pending?.play) {
      const play=s.pending.play;
      const line=item=>'Stole '+item+' from '+s.players[t].name;
      if(others.length) cities.announce(s,play,line('one card'),{from:t,to:p},others);
      cities.announce(s,play,line(r),{from:t,to:p,item:r},[p,t]);
      return;
    }
    const card = { from: t, to: p, at: stealSource(s, t, sea) };
    if (!quiet && others.length) log(s, `${s.players[p].name} stole a card from ${s.players[t].name}.`, others);
    // Quiet: the pirate's public line (seen by all) carries the faceless copy.
    if (quiet || others.length) s.log.at(-1).steal = card;
    log(s, `${s.players[p].name} stole 1 ${r} from ${s.players[t].name}.`, [p, t]);
    s.log.at(-1).steal = { ...card, item: r };
  }
  // Duel Isle has no bandit: a 7 (after any discards) or a Knight takes one random card from
  // the other player instead. The public line carries the faceless steal; the private copy names it.
  // kind: 'roll', 'knight', or 'resume' (a bandit move left pending in an older save).
  function duelSteal(s, p, kind = 'roll') {
    const t = 1 - p, pl = s.players[p], vic = s.players[t];
    const lead = { roll: `${pl.name} rolled 7 and`, knight: `${pl.name}'s Knight`, resume: pl.name }[kind];
    if (!sumRes(vic.res)) {
      log(s, `${kind === 'roll' ? pl.name + ' rolled 7' : lead} · ${vic.name} has no cards to take.`);
      return;
    }
    log(s, `${lead} took a card from ${vic.name}.`);
    steal(s, p, t, true);
  }
  function pay(s, p, cost) { addRes(s.players[p].res, cost, -1); addRes(s.bank, cost); }

  function produce(s, roll) {
    const owed = s.players.map(() => emptyRes()),sources=[],sites=[],goldSites=[];
    const credit=(h,p,r,v)=>{owed[p][r]++;sources.push({h,p,r});sites.push([v,p]);};
    s.board.hexes.forEach((h, hi) => {
      if (h.num !== roll || hi === s.robber) return;
      h.verts.forEach((v) => {
        const b = s.buildings[v];
        if (!b) return;
        if(h.res==='gold'){goldSites.push([v,b.owner]);if(b.type==='city')goldSites.push([v,b.owner]);s.sea.gold[b.owner]+=b.type==='city'?2:1;return;}
        credit(hi,b.owner,h.res,v);
        if (b.type==='city') {
          const second = s.ck && cities.product[h.res];
          credit(hi,b.owner,second||h.res,v);
        }
      });
    });
    types(s).forEach((r) => {
      const tot = owed.reduce((t, o) => t + o[r], 0);
      if (!tot) return;
      const who = owed.filter((o) => o[r] > 0).length;
      if (tot <= s.bank[r]) {
        owed.forEach((o, i) => { s.players[i].res[r] += o[r]; });
        s.bank[r] -= tot;
      } else if (who === 1) {
        const i = owed.findIndex((o) => o[r] > 0);
        owed[i][r] = s.bank[r];
        s.players[i].res[r] += s.bank[r];
        s.bank[r] = 0;
      } else {
        owed.forEach((o) => { o[r] = 0; });
        log(s, `The bank is short on ${r} — nobody gets any.`);
      }
    });
    let any = false;
    owed.forEach((o, i) => { if (sumRes(o)) { any = true; log(s, `${s.players[i].name} gets ${fmtRes(o)}.`); } });
    if(s.sea?.gold.some(Boolean)) log(s,'Gold produced · choose resources.');
    else if (!any) log(s, 'No one produces anything.');
    const remaining=owed.map(cards=>({...cards}));
    const paid=sources.filter(({p,r},i)=>{
      if(remaining[p][r]--<=0)return false;
      goldSites.push(sites[i]);
      return true;
    });
    s.harvest={turn:s.turnNo,owed,sources:paid};
    Object.defineProperty(s.harvest,'sites',{value:goldSites});
    goldChoice(s);
    return owed;
  }

  function checkWin(s) {
    if (s.phase !== 'main') return;
    const p = s.current;
    if (totalVP(s, p) >= s.vpTarget) {
      const pl=s.players[p];
      const hidden=totalVP(s,p)-publicVP(s,p);
      const reveal=Math.min(hidden,Math.max(0,s.vpTarget-publicVP(s,p)));
      const actions=s.log.filter(e=>!e.only&&e.seq===s.seq+1).map(e=>e.msg);
      s.finish={turn:s.turnNo,reveal,actions:actions.filter(m=>!m.startsWith('—'))};
      if(!s.finish.actions.length)s.finish.actions.push(pl.name+' reached the target at the start of their turn.');
      if(reveal){
        let left=reveal;
        for(const key of ['dev','newDev'])pl[key]=pl[key].filter(c=>{
          if(c!=='vp'||!left)return true;
          left--;return false;
        });
        pl.revealedVP=reveal;
        log(s,pl.name+' revealed '+reveal+' victory point '+(reveal===1?'card.':'cards.'));
      }
      s.winner = p; s.phase = 'over'; s.pending = null; s.trade = null;
      log(s, `🏆 ${s.players[p].name} wins with ${publicVP(s, p)} victory points!`);
    }
  }

  // ---------- actions ----------
  function doAct(s, p, a) {
    need(a && typeof a.type === 'string', 'Bad action');
    need(Number.isInteger(p) && p >= 0 && p < s.players.length, 'Unknown player');
    need(s.phase !== 'over', 'The game is over');
    const pl = s.players[p], V = s.board.vertices, H = s.board.hexes;
    const isCur = p === s.current;
    const mainTurn = () => need(s.phase === 'main' && isCur, 'Not your turn');
    const freeToBuild = () => { mainTurn(); need(s.rolled, 'Roll the dice first'); need(!s.pending, 'Finish the current action first'); };

    if (s.trade) {
      need(['counterTrade','respondTrade','cancelTrade'].includes(a.type), 'Resolve the trade first');
      need(a.offerId === s.trade.id, 'This offer has changed');
    }
    if (s.ck) {
      need(!['buyDev','playDev'].includes(a.type),'Use progress cards');
      if (s.pending?.type==='choice') need(a.type==='cities','Resolve the event first');
      if (a.type==='endTurn') need(pl.dev.length<=4,'Play or return progress cards until you have four');
    } else if (a.type==='offerTrade'||a.type==='counterTrade') {
      need(GOODS.every(k=>!a.give?.[k] && !a.get?.[k]),'Classic uses resources only');
    }
    switch (a.type) {
      case 'gold': {
        need(s.pending?.type==='gold'&&s.pending.player===p&&RES.includes(a.r)&&s.bank[a.r]>0,'Choose an available resource');
        pl.res[a.r]++;s.bank[a.r]--;s.sea.gold[p]--;
        log(s,pl.name+' exchanged gold for '+a.r+'.');
        goldChoice(s);
        if(s.ck&&!s.pending) cities.advance(s);
        break;
      }
      case 'moveShip': {
        freeToBuild();
        need(movable(s,p).includes(a.from)&&legalShips(s,p,a.from).includes(a.e),'Illegal voyage');
        delete s.roads[a.from];delete s.sea.ships[a.from];
        s.roads[a.e]=p;s.sea.ships[a.e]=s.sea.moved=s.turnNo;
        log(s,pl.name+' moved a ship.');break;
      }
      case 'cities':
        need(s.ck && s.phase==='main' && !s.trade && a.seq===s.seq,'That choice expired');
        cities.choose(s,p,a);
        break;
      case 'setupSettlement': {
        need(s.phase === 'setup', 'Setup is over');
        const st = s.setup;
        need(st.order[st.step] === p, 'Not your turn');
        need(st.need === 'settlement', 'Place your road first');
        const v = Number(a.v);
        need(legalSettlements(s, p, true).includes(v), "You can't build there");
        const piece=s.ck && st.step>=s.players.length?'city':'settlement';
        s.buildings[v] = {owner:p,type:piece};
        pl.pieces[piece]--;
        st.lastV = v; st.need = 'road';
        if (st.step >= s.players.length) {
          const got = emptyRes();
          V[v].hexes.forEach((hi) => {
            const h = H[hi];
            if (h.res !== 'desert' && s.bank[h.res] > 0) { got[h.res]++; s.bank[h.res]--; }
          });
          addRes(pl.res, got);
          log(s, `${pl.name} placed a ${piece} and collects ${fmtRes(got)}.`);
        } else log(s, `${pl.name} placed a settlement.`);
        break;
      }
      case 'setupRoad': {
        need(s.phase === 'setup', 'Setup is over');
        const st = s.setup;
        need(st.order[st.step] === p, 'Not your turn');
        need(st.need === 'road', 'Place a settlement first');
        const e = Number(a.e);
        need((a.ship?legalShips:legalRoads)(s,p).includes(e),'Connect to your new settlement');
        s.roads[e]=p;
        if(a.ship){s.sea.ships[e]=0;pl.pieces.ship--;} else pl.pieces.road--;
        log(s,pl.name+' placed a '+(a.ship?'ship':'road')+'.');
        st.step++; st.lastV = null;
        if (st.step >= st.order.length) {
          s.phase = 'main'; s.current = st.order[0]; s.rolled = false; s.turnNo = 1;
          log(s, `Setup done. ${s.players[s.current].name} rolls first.`);
        } else {
          st.need = 'settlement'; s.current = st.order[st.step];
        }
        break;
      }
      case 'roll': {
        mainTurn();
        need(!s.rolled, 'You already rolled');
        need(!s.pending, 'Finish the current action first');
        if (s.ck) { cities.roll(s); break; }
        const d = dicePair(s);
        s.dice = d; s.rolled = true;
        const t = d[0] + d[1];
        announce(s, `${pl.name} rolled ${t}.`);
        if (t === 7) {
          const disc = {};
          s.players.forEach((q, i) => { const {lose}=handStatus(s,i); if (lose) disc[i]=lose; });
          if (Object.keys(disc).length) {
            s.pending = { type: 'discard', need: disc };
            log(s, `Seven! Anyone holding more than ${s.duel?9:7} cards discards half.`);
          } else if (s.duel) { s.pending = null; duelSteal(s, p); }
          else s.pending = { type: 'robber' };
        } else produce(s, t);
        break;
      }
      case 'discard': {
        need(s.pending && s.pending.type === 'discard', 'Nothing to discard');
        const amt = s.pending.need[p];
        need(amt, "You don't need to discard");
        const r = a.res;
        need(r && typeof r==='object' && !Array.isArray(r) && Object.entries(r).every(([k,n])=>
          ALL.includes(k) && Number.isSafeInteger(n) && n>=0 && (s.ck || !n || RES.includes(k))), 'Invalid discard');
        need(sumRes(r) === amt, `Discard exactly ${amt} cards`);
        need(hasRes(pl.res, r), "You don't have those cards");
        addRes(pl.res, r, -1); addRes(s.bank, r);
        delete s.pending.need[p];
        const play=s.pending.play;
        if(play?.name==='Sabotage') {
          const from=p, others=s.players.map((_,i)=>i).filter(i=>i!==p);
          cities.announce(s,play,pl.name+' discarded '+amt+' cards',{from},others);
          cities.announce(s,play,pl.name+' discarded '+fmtRes(r),{from,item:fmtRes(r)},[p]);
          if(!Object.keys(s.pending.need).length) s.pending=null;
          break;
        }
        log(s, `${pl.name} discarded ${amt} cards.`);
        if (!Object.keys(s.pending.need).length) {
          s.pending = s.ck && !s.ck.raids || s.duel ? null : { type: 'robber' };
          if (s.duel) duelSteal(s, s.current);
        }
        break;
      }
      case 'moveRobber': {
        mainTurn();
        need(s.pending && s.pending.type === 'robber', 'You cannot move the bandit now');
        need(!frozen(s), 'The bandit and pirate wait for the first raid');
        const h = Number(a.h);
        need(Number.isInteger(h) && h >= 0 && h < H.length, 'Bad tile');
        need(!protectedTile(s,H[h]),'Friendly robber protects players with 2 or fewer visible points');
        if(s.pending.only) need(s.pending.only===(H[h].res==='sea'?'pirate':'bandit'),'Move the '+s.pending.only);
        if(H[h].res==='sea'){
          need(h!==s.sea.pirate,'Choose a different sea tile');
          s.sea.pirate=h;
          // Rob one owner of a ship on this tile's edges; the pirate never touches buildings.
          const cands=[...new Set(H[h].edges.filter(e=>s.sea.ships[e]!=null).map(e=>s.roads[e]))]
            .filter(i=>i!==p&&!protectedPlayer(s,i)&&sumRes(s.players[i].res));
          const after=s.pending.after||null;
          if(cands.length===1){
            log(s,pl.name+' moves the pirate and steals from '+s.players[cands[0]].name+'.');
            steal(s,p,cands[0],true,true);
          } else log(s,pl.name+' moves the pirate'+(cands.length?' · choose a ship owner to rob.':' · no ship to rob there.'));
          s.pending=cands.length>1?{type:'steal',cands,after,pirate:true}:after;break;
        }
        need(h !== s.robber, 'Move the bandit to a different tile');
        const after = s.pending.after || null;
        const {play}=s.pending, start=s.robber;
        s.robber = h;
        if(play) cities.announce(s,play,'Moved the bandit to '+H[h].res,{start,target:h,kind:'h'});
        else log(s, `${pl.name} moved the bandit.`);
        const c = victims(s, p, h);
        if (c.length === 0) s.pending = after;
        else if (c.length === 1) { steal(s, p, c[0]); s.pending = after; }
        else s.pending = { type: 'steal', cands: c, after, ...(play?{play}:{}) };
        break;
      }
      case 'steal': {
        mainTurn();
        need(s.pending && s.pending.type === 'steal', 'Nothing to steal');
        const t = Number(a.target);
        need(s.pending.cands.includes(t), s.pending.pirate?'Pick a player with a ship next to the pirate':'Pick a player next to the bandit');
        need(!protectedPlayer(s,t),'Friendly robber protects this player');
        steal(s, p, t, false, !!s.pending.pirate);
        s.pending = s.pending.after || null;
        break;
      }
      case 'buildRoad': {
        mainTurn();
        const free = s.pending && s.pending.type === 'roadBuilding';
        if (!free) { need(s.rolled, 'Roll the dice first'); need(!s.pending, 'Finish the current action first'); }
        const piece=a.ship?'ship':'road';
        if(free && s.pending.piece) need(piece===s.pending.piece,'Replace the same route type');
        need(pl.pieces[piece]>0,'No pieces left');
        const e = Number(a.e);
        need((a.ship?legalShips:legalRoads)(s,p).includes(e), "You can't build a road there");
        if (!free) { need(hasRes(pl.res, COST[piece]), 'Not enough resources'); pay(s, p, COST[piece]); }
        s.roads[e]=p;pl.pieces[piece]--;if(a.ship)s.sea.ships[e]=s.turnNo;
        if(free&&s.pending.play) cities.announce(s,s.pending.play,'Built a free '+piece,{target:e,kind:'e'});
        else log(s, `${pl.name} built a ${piece}${free ? ' (free)' : ''}.`);
        if (free) {
          s.pending.left--;
          if (s.pending.left <= 0 || !canRoute(s,p)) s.pending = null;
        }
        break;
      }
      case 'endRoadBuilding': {
        mainTurn();
        need(s.pending && s.pending.type === 'roadBuilding', 'Nothing to finish');
        s.pending = null;
        break;
      }
      case 'buildSettlement': {
        freeToBuild();
        need(pl.pieces.settlement > 0, 'You have no settlements left');
        const v = Number(a.v);
        need(legalSettlements(s, p, false).includes(v), "You can't build there");
        need(hasRes(pl.res, COST.settlement), 'Not enough resources');
        pay(s, p, COST.settlement);
        s.buildings[v] = { owner: p, type: 'settlement' };
        let landing;
        if(s.sea){
          const island=V[v].hexes.map(h=>H[h].island).find(Boolean);
          if(island&&!pl.landings.includes(island)){
            pl.landings.push(island);
            const map=maps[s.sea.map];
            if(map.names) landing=pl.name+' settles '+map.names[island-1]+' +'+map.bonus;
            else log(s,pl.name+' discovered an island (+'+maps[s.sea.map].bonus+' VP).');
          }
        }
        pl.pieces.settlement--;
        log(s, landing || `${pl.name} built a settlement.`);
        break;
      }
      case 'buildCity': {
        freeToBuild();
        const v = Number(a.v);
        need(legalCities(s, p).includes(v), 'Upgrade one of your settlements');
        need(pl.pieces.city > 0 || s.buildings[v].fallen, 'You have no cities left');
        need(hasRes(pl.res, COST.city), 'Not enough resources');
        pay(s, p, COST.city);
        if (!s.buildings[v].fallen) { pl.pieces.city--; pl.pieces.settlement++; }
        s.buildings[v] = { owner: p, type: 'city' };
        log(s, `${pl.name} built a city.`);
        break;
      }
      case 'buyDev': {
        freeToBuild();
        need(s.devDeck.length > 0, 'No development cards left');
        need(hasRes(pl.res, COST.dev), 'Not enough resources');
        pay(s, p, COST.dev);
        const c = s.devDeck.pop();
        pl.newDev.push(c);
        log(s, `${pl.name} bought a development card.`);
        log(s, `You drew: ${DEV_NAMES[c]}.`, [p]);
        break;
      }
      case 'playDev': {
        mainTurn();
        need(!s.pending, 'Finish the current action first');
        need(!s.devPlayed, 'Only one development card per turn');
        const c = a.card;
        need(['knight', 'roadBuilding', 'yearOfPlenty', 'monopoly'].includes(c), 'That card cannot be played');
        const idx = pl.dev.indexOf(c);
        need(idx >= 0, pl.newDev.includes(c) ? "Cards bought this turn can't be played yet" : "You don't have that card");
        if (c === 'yearOfPlenty') {
          need(RES.includes(a.r1) && RES.includes(a.r2), 'Pick two resources');
          const want = emptyRes(); want[a.r1]++; want[a.r2]++;
          need(hasRes(s.bank, want), 'The bank is out of that resource');
        }
        if (c === 'monopoly') need(RES.includes(a.r), 'Pick a resource');
        if (c === 'roadBuilding') need(canRoute(s,p), 'Nowhere to build roads');
        pl.dev.splice(idx, 1);
        s.devPlayed = true;
        log(s, `${pl.name} played ${DEV_NAMES[c]}.`);
        if (c === 'knight') {
          pl.knights++;
          const la = s.largestArmy;
          if (pl.knights >= 3 && la !== p && (la == null || pl.knights > s.players[la].knights)) {
            s.largestArmy = p;
            log(s, `${pl.name} takes Strongest Guard (${pl.knights} knights).`);
          }
          if (s.duel) duelSteal(s, p, 'knight');
          else s.pending = { type: 'robber' };
        } else if (c === 'roadBuilding') {
          s.pending = { type: 'roadBuilding', left: 2 };
        } else if (c === 'yearOfPlenty') {
          const want = emptyRes(); want[a.r1]++; want[a.r2]++;
          addRes(s.bank, want, -1); addRes(pl.res, want);
          log(s, `${pl.name} takes ${fmtRes(want)} from the bank.`);
        } else if (c === 'monopoly') {
          let n = 0;
          s.players.forEach((q, i) => { if (i !== p) { n += q.res[a.r]; q.res[a.r] = 0; } });
          pl.res[a.r] += n;
          log(s, `${pl.name} cornered the market: collected ${n} ${a.r}.`);
          s.log.at(-1).monopoly=true;
        }
        break;
      }
      case 'bankTradeBatch': {
        freeToBuild();
        const {give,get}=a, resources=types(s);
        for (const bag of [give,get]) {
          need(bag && typeof bag==='object' && !Array.isArray(bag) &&
            Object.entries(bag).every(([k,n])=>resources.includes(k) && Number.isSafeInteger(n) && n>=0),
            'Invalid bank trade');
        }
        let picks=0;
        for (const k of resources) {
          const paid=give[k]||0, received=get[k]||0, rate=tradeRatio(s,p,k);
          need(!paid || !received, 'Choose different resources');
          need(paid%rate===0, `Give multiples of ${rate} ${k}`);
          need(paid<=pl.res[k], `Not enough ${k}`);
          need(received<=s.bank[k], `Not enough ${k} in the bank`);
          picks+=paid/rate;
        }
        need(picks>0 && picks===sumRes(get), 'Choose exactly one card per trade');
        pay(s,p,give);
        addRes(pl.res,get);
        addRes(s.bank,get,-1);
        announce(s, `${pl.name} traded ${fmtRes(give)} with the bank for ${fmtRes(get)}.`);
        break;
      }
      case 'bankTrade': {
        freeToBuild();
        need(types(s).includes(a.give) && types(s).includes(a.get) && a.give !== a.get, 'Pick two different resources');
        const ratio = tradeRatio(s, p, a.give);
        need(pl.res[a.give] >= ratio, `You need ${ratio} ${a.give}`);
        need(s.bank[a.get] > 0, `The bank is out of ${a.get}`);
        pl.res[a.give] -= ratio; s.bank[a.give] += ratio;
        pl.res[a.get]++; s.bank[a.get]--;
        announce(s, `${pl.name} traded ${ratio} ${a.give} for 1 ${a.get} ${ratio<4&&!s.ck?'at port':'with the bank'}.`);
        break;
      }
      case 'counterTrade':
      case 'offerTrade': {
        need(!s.partner,'Partner turn allows bank and harbor trades only');
        const counter = a.type === 'counterTrade';
        if (counter) needIncoming(s, p);
        else freeToBuild();
        const give = cleanRes(a.give), get = cleanRes(a.get);
        need(sumRes(give) > 0 && sumRes(get) > 0, 'Offer something and ask for something');
        need(ALL.every((k) => !(give[k] && get[k])), "Don't give and ask for the same resource");
        need(hasRes(pl.res, give), "You don't have those cards");
        if (counter) {
          const last = s.trade.replies[p];
          need(last?.status!=='countered' || !ALL.every(k=>last.give[k]===give[k] && last.get[k]===get[k]), 'You already sent that counteroffer');
          answerTrade(s, p, {status:'countered', give, get});
          announce(s, `${pl.name} counters with ${fmtRes(give)} for ${fmtRes(get)} from ${s.players[s.trade.from].name}.`);
          break;
        }
        const pending=s.players.map((_,i)=>seatAfter(s,p,i)).filter(i=>i!==p&&(a.to==null||i===a.to));
        need(pending.length,'Choose another player');
        s.trade = { id:s.seq+1, from:p, give, get, pending, replies:{} };
        log(s, `${pl.name} offers ${fmtRes(give)} for ${fmtRes(get)} from ${pending.map(i=>s.players[i].name).join(', ')}.`);
        break;
      }
      case 'respondTrade': {
        need(s.trade, 'No trade on the table');
        need(typeof a.accept==='boolean', 'Accept or decline');
        const t = s.trade;
        if (p === t.from) {
          // The sender settles one player's answer. replyId ties the choice to the answer they saw.
          const reply = Number.isInteger(a.seat) && t.replies[a.seat];
          need(reply, 'Choose a player who answered');
          need(reply.id === a.replyId, 'That answer has changed');
          const other = s.players[a.seat];
          if (a.accept) {
            need(reply.status !== 'declined', 'That player declined');
            const {give,get} = tradeTerms(t, a.seat);
            need(hasRes(pl.res, give), "You don't have those cards");
            // Never say why: the other hand is hidden.
            need(hasRes(other.res, get), 'That trade is not available right now');
            addRes(pl.res, give, -1); addRes(other.res, give);
            addRes(other.res, get, -1); addRes(pl.res, get);
            announce(s, reply.status==='countered'
              ? `${pl.name} accepted ${other.name}’s offer and traded ${fmtRes(give)} for ${fmtRes(get)}.`
              : `${pl.name} traded ${fmtRes(give)} with ${other.name} for ${fmtRes(get)}.`);
            // Read by the match statistics and table talk, which still hold the closed offer.
            t.partner = a.seat;
            s.trade = null;
            break;
          }
          need(reply.status === 'countered', 'There is no counteroffer to decline');
          answerTrade(s, a.seat, {status:'declined'});
          announce(s, `${pl.name} declined ${other.name}’s counteroffer.`);
        } else {
          need(a.seat == null, 'Only the player who made the offer can choose');
          needIncoming(s, p);
          const status = a.accept ? 'accepted' : 'declined';
          need(t.replies[p]?.status !== status, `You already ${status} this offer`);
          need(!a.accept || hasRes(pl.res, t.get), "You don't have the cards they asked for");
          answerTrade(s, p, {status});
          announce(s, a.accept ? `${pl.name} accepted ${s.players[t.from].name}’s trade offer.` : `${pl.name} declined the trade.`);
        }
        const answers = tradeSeats(s);
        if (answers.every(x=>x.status==='declined')) {
          s.trade = null;
          if (answers.length > 1) announce(s, 'Everyone declined, so the trade offer closed.');
        }
        break;
      }
      case 'cancelTrade': {
        need(s.trade && s.trade.from === p, 'No offer to cancel');
        s.trade = null;
        announce(s, `${pl.name} withdrew the offer.`);
        break;
      }
      case 'endTurn': {
        freeToBuild();
        if (s.ck) s.ck.fleet=[];
        pl.dev.push(...pl.newDev); pl.newDev = [];
        // Keep the roll and turn number through the partner part. The
        // current seat alone owns permissions and can win in either part.
        if(s.grand && !s.partner) {
          s.partner=true;
          s.current=seatAfter(s,p,3);
          s.devPlayed=false;
          log(s, '— Partner turn · '+s.players[s.current].name+' —');
          break;
        }
        if(s.partner) {
          s.current=activeSeat(s);
          s.partner=false;
          delete s.partnerExtended;
        }
        s.current = seatAfter(s,s.current);
        s.rolled = false; s.devPlayed = false; s.trade = null; s.turnNo++;
        log(s, `— ${s.players[s.current].name}'s turn —`);
        break;
      }
      default:
        throw new RuleError('Unknown action');
    }
    updateLongestRoad(s);
    checkWin(s);
  }

  // The journal is capped and some lines are private. Keep a separate compact
  // series of public board changes and numeric totals, delivered only at game end.
  function tableau(s) {
    return {turn:s.turnNo,points:s.players.map((_,i)=>publicVP(s,i)),
      homes:Object.entries(s.buildings).map(([v,b])=>[+v,b.owner,b.metro?3:b.type==='city'?2:1]),
      routes:Object.entries(s.roads).map(([e,p])=>[+e,p,Number(s.sea?.ships[e]!=null)]),
      units:Object.entries(s.ck?.units||{}).map(([v,u])=>[+v,u.owner,u.rank]),
      robber:s.robber,pirate:s.sea?.pirate,numbers:s.board.hexes.map(h=>h.num||0)};
  }
  function record(s,p,a,before,trade,rolled,harvest) {
    const book=s.chronicle ??= {frames:[{...before,player:s.current,events:[]}],partial:s.seq>0,stats:s.players.map(()=>({
      made:0,expected:0,sites:{},deals:0,paid:0,received:0,bank:0,spent:0,targets:0,stolen:0,blocked:0
    }))};
    const {frames,stats}=book;
    const after=tableau(s), last=frames.at(-1);
    // Preserve quiet turns too. A setup road can advance the clock to turn 1.
    if (!before.turn && s.phase!=='over') after.turn=0;
    const roll=!rolled && s.rolled;
    const changed=Object.keys(after).some(k=>k!=='turn'&&JSON.stringify(after[k])!==JSON.stringify(last[k]));
    if (s.phase==='over'||changed||roll||(after.turn!==last.turn && a.type!=='endTurn')) {
      after.player=after.turn?s.current:p;
      after.events=[];
      if(roll) after.roll=s.dice[0]+s.dice[1];
      frames.push(after);
    }
    // Keep only public messages. Never copy private draws, thefts or action payloads.
    const events=frames.at(-1).events;
    for(const entry of s.log) {
      if(entry.seq===s.seq+1 && !entry.only && !entry.msg.startsWith('—') && events)
        events.push(entry.msg);
    }
    if (trade?.partner!=null) {
      const {give,get}=tradeTerms(trade,trade.partner), given=sumRes(give), got=sumRes(get);
      for(const [seat,n,m] of [[trade.from,given,got],[trade.partner,got,given]]){
        stats[seat].deals++;stats[seat].paid+=n;stats[seat].received+=m;
      }
    }
    if (a.type==='bankTradeBatch') {
      stats[p].bank+=sumRes(a.get);
      stats[p].spent+=sumRes(a.give);
    }
    if (a.type==='bankTrade') {
      stats[p].bank++;stats[p].spent+=tradeRatio(s,p,a.give);
    }
    if (a.type==='moveRobber') {
      const h=s.board.hexes[Number(a.h)];
      const owners=h.res==='sea'?s.board.edges.flatMap((e,i)=>e.hexes.includes(+a.h)&&s.sea.ships[i]!=null?[s.roads[i]]:[])
        :h.verts.map(v=>s.buildings[v]?.owner);
      for(const i of new Set(owners)) if(i!=null && i!==p) stats[i].targets++;
    }
    const theft=s.log.find(e=>e.seq===s.seq+1 && e.steal)?.steal;
    if(theft && stats[theft.from])stats[theft.from].stolen++;
    // Price the pre-roll position with ordinary 2d6 odds, including gold.
    if(!rolled && s.rolled){
      for(const [v,i,size] of before.homes)for(const h of s.board.vertices[v].hexes){
        const number=before.numbers[h];
        if(!number)continue;
        const amount=Math.min(2,size);
        if(h===before.robber){
          if(number===s.dice[0]+s.dice[1]) stats[i].blocked+=amount;
        }else stats[i].expected+=amount*(6-Math.abs(7-number))/36;
      }
    }
    if(s.harvest && harvest!==s.harvest) {
      for(const [v,i] of s.harvest.sites||[]){
        const row=stats[i];
        row.made++;row.sites[v]=(row.sites[v]||0)+1;
      }
    }
  }
  function act(s, p, a) {
    const rolled=s.rolled, before=tableau(s), trade=s.trade, harvest=s.harvest;
    try {
      doAct(s,p,a);
      // A fully protected coast or island must never leave a mandatory move stuck.
      if(s.friendlyRobber && s.pending?.type==='robber' && !robberHexes(s).length) {
        s.pending=s.pending.after||null;
        log(s,'Friendly robber · no legal destination, so the pieces stay put.');
      }
      // Includes Alchemy in roll totals, but only actual stack draws use cards.
      if(!rolled && s.rolled){
        const st=diceStats(s),t=s.dice[0]+s.dice[1];
        st.rolls++;
        st.totals[t-2]++;
        if(t===7){st.sevens++;st.sinceSeven=0;}
        else if(st.sinceSeven!=null) st.sinceSeven++;
        if(s.stats.lastReset===s.stats.rolls) log(s,`Dice stack reshuffled · full 36 pairs restored (reset ${s.stats.resets}).`);
      }
      record(s,p,a,before,trade,rolled,harvest);
      s.seq++;
      return {ok:true};
    }
    catch (e) { if (e instanceof RuleError) return { ok: false, error: e.message }; throw e; }
  }

  // Seats identify players for the whole room. The first half of the saved snake
  // is the clockwise order, including for games restored from older saves.
  function turnOrder(s) {
    return s.turnOrder || s.setup?.order?.slice(0,s.players.length) || s.players.map((_,i)=>i);
  }
  function seatAfter(s, seat, steps=1) {
    const order=turnOrder(s);
    return order[(order.indexOf(seat)+steps+order.length)%order.length];
  }
  // The partner is three seats ahead of the player who rolled.
  function activeSeat(s) {
    return s.partner ? seatAfter(s,s.current,-3) : s.current;
  }

  // ---------- player trades ----------
  // One offer at a time: {id, from, give, get, pending, replies}. Seats in `pending` have not
  // answered. `replies` maps every other recipient to {id, status:'accepted'|'declined'|'countered'},
  // where a counter also has give and get from the counterer's side. No cards move until the
  // sender settles one of the replies.
  function needIncoming(s, p) {
    need(s.trade, 'No trade on the table');
    need(s.trade.pending.includes(p) || s.trade.replies[p], 'This offer is not for you');
  }
  function answerTrade(s, seat, reply) {
    s.trade.pending = s.trade.pending.filter(i=>i!==seat);
    s.trade.replies[seat] = {...reply, id:s.seq+1};
  }
  // Every recipient clockwise from the sender, with their current answer.
  function tradeSeats(s) {
    const {from,pending,replies={}}=s.trade;
    return s.players.map((_,i)=>seatAfter(s,from,i)).filter(i=>pending.includes(i)||replies[i])
      .map(seat=>({status:'pending',...replies[seat],seat}));
  }
  // What the sender would give to and get from this recipient.
  function tradeTerms(t, seat) {
    const reply=t.replies[seat];
    return reply?.status==='countered' ? {give:reply.get,get:reply.give} : {give:t.give,get:t.get};
  }
  // The sender can settle as soon as one player accepts or counters.
  function tradeReady(s) {
    return tradeSeats(s).some(x=>x.status==='accepted'||x.status==='countered');
  }
  // Before the sender chose a partner, the first acceptance traded at once and a counter replaced
  // the offer. Saved offers keep their answers. A saved counter becomes the only answer to an offer
  // on the same terms, so the current player can still accept or decline it.
  function upgradeTrade(s) {
    const t=s.trade;
    if (!t || t.replies) return;
    const seats=list=>(Array.isArray(list)?list:[]).filter(i=>s.players[i] && i!==t.from);
    const id=Number.isInteger(t.id)?t.id:s.seq+1, give=cleanRes(t.give), get=cleanRes(t.get);
    const pending=seats(t.pending), current=s.current;
    s.trade=null;
    if (s.phase!=='main' || !sumRes(give) || !sumRes(get) || !pending.length || !s.players[t.from]) return;
    if (t.from===current) {
      const declined=seats(t.declined).filter(i=>!pending.includes(i));
      s.trade={id,from:current,give,get,pending,replies:Object.fromEntries(declined.map(i=>[i,{status:'declined',id}]))};
    } else if (pending.includes(current)) {
      s.trade={id,from:current,give:{...get},get:{...give},pending:[],replies:{[t.from]:{status:'countered',give,get,id}}};
    }
  }

  // Every seat that can move the game on now. Discards and trade answers run in parallel.
  function awaited(s) {
    if (s.phase!=='setup' && s.pending?.type==='discard') {
      const seats=Object.keys(s.pending.need).map(Number);
      if (seats.length) return seats;
    }
    if (s.phase!=='setup' && s.trade) return [...s.trade.pending, ...(tradeReady(s)||!s.trade.pending.length ? [s.trade.from] : [])];
    return [actor(s)];
  }
  // Who must act right now (used for pass-and-play on one device). An offer goes round every
  // recipient first, then back to its sender to choose.
  function actor(s) {
    if (s.phase === 'setup') return s.setup.order[s.setup.step];
    if (s.pending && s.pending.type === 'discard') {
      const k = Object.keys(s.pending.need).map(Number);
      if (k.length) return k.includes(s.current) ? s.current : k[0];
    }
    if (s.pending?.player!=null) return s.pending.player;
    if (s.trade) return s.trade.pending[0] ?? s.trade.from;
    return s.current;
  }

  // Only the acting seat gets these shortcuts. New purchases live in newDev.
  function preRollCards(s,p,choices) {
    if (s.phase !== 'main' || s.current !== p || s.rolled || s.pending || s.trade) return [];
    if (s.ck) return [...new Set((choices || cities.options(s,p)).map(c=>c.card).filter(Boolean))];
    if (s.devPlayed) return [];
    return [...new Set(s.players[p].dev)].filter(c=>{
      if (c==='roadBuilding') return canRoute(s,p);
      if (c==='yearOfPlenty') return RES.reduce((n,r)=>n+s.bank[r],0)>=2;
      return c==='knight' || c==='monopoly';
    });
  }

  function rollOnly(s,p,cards=preRollCards(s,p)) {
    return s.phase==='main' && s.current===p && !s.rolled && !s.pending && !s.trade && !cards.length;
  }

  // 2d6 combinations per total 2..12, out of 36.
  const DICE_WAYS=[1,2,3,4,5,6,5,4,3,2,1];
  // Rooms created before sevens/sinceSeven were tracked get them filled in
  // from what is known: sevens from the 7 bucket; sinceSeven stays unknown
  // (null) until the next 7 unless no 7 has been rolled yet.
  function diceStats(s) {
    const st=s.stats||(s.stats={});
    if(!Array.isArray(st.totals)||st.totals.length!==11) st.totals=Array(11).fill(0);
    st.rolls ??= st.totals.reduce((sum,n)=>sum+n,0);
    // A partial save may have roll counts but no stack counters. Alchemy
    // doesn't consume a pair, so recover progress from the stack itself.
    st.resets ??= 0;
    st.draws ??= s.stack ? st.resets*18+36-s.stack.length : 0;
    st.lastReset ??= null;
    if(typeof st.sevens!=='number') st.sevens=st.totals[5];
    if(st.sinceSeven===undefined) st.sinceSeven=st.sevens?null:st.rolls;
    return st;
  }
  // State saved by an older version (rooms restored after a restart): fill in fields
  // that newer code expects. Safe to call on current state; returns s.
  function upgrade(s) {
    // Only rewrite the old award wording, leaving names and event metadata intact.
    const awardText=msg=>msg.replace(/((?:builds|takes) the (?:Trade|Science|Politics)) metropolis(?= from | \(\+2 VP\))/,'$1 Kingdom');
    for(const entry of s.log||[]) entry.msg=awardText(entry.msg);
    for(const frame of s.chronicle?.frames||[]) if(frame.events) frame.events=frame.events.map(awardText);

    for(const player of s.players)player.color=seatColor(player.color);
    s.friendlyRobber ??= false;
    // Duel Isle rooms saved before it dropped the bandit: take the piece off the board, and settle
    // a half-finished bandit move or steal the new way so the turn can carry on.
    if (s.duel) {
      s.robber = -1;
      s.friendlyRobber = false;
      if (s.phase === 'main' && (s.pending?.type === 'robber' || s.pending?.type === 'steal' && !s.pending.pirate)) {
        const after = s.pending.after || null;
        s.pending = null;
        duelSteal(s, s.current, 'resume');
        s.pending = after;
        s.seq++;
      }
    }
    diceStats(s);
    upgradeTrade(s);
    // Saves from before the pirate started at sea (Island Chase kept it off the board until the
    // first raid): place it only while the game is still in setup; later it stays off until moved.
    if(s.sea && s.sea.pirate==null){
      s.sea.pirate=null;
      if(s.phase==='setup') s.sea.pirate=pirateStart(s);
    }
    return s;
  }
  // Public dice summary: raw counts plus expected counts and extremes.
  function statsView(s) {
    const st=diceStats(s),{rolls,totals}=st,n=(x)=>totals.map((c,i)=>c===x?i+2:0).filter(Boolean);
    return {...JSON.parse(JSON.stringify(st)),ways:DICE_WAYS,
      expected:DICE_WAYS.map(w=>Math.round(rolls*w/36*10)/10),
      most:rolls?n(Math.max(...totals)):[],least:rolls?n(Math.min(...totals)):[]};
  }

  // Player p's hand against the discard limit for a 7: null outside the main phase, else
  // { held, limit, over, lose, level }. level is 'safe' under the limit, 'limit' at it and
  // 'over' above it; holding more than the limit costs half the hand (rounded down) on a 7.
  function handStatus(s, p) {
    if (s.phase !== 'main' || !s.players[p] || !s.players[p].res) return null;
    const held = sumRes(s.players[p].res);
    const limit = s.ck ? cities.handLimit(s, p) : s.duel ? 9 : 7;
    const over = held > limit;
    return { held, limit, over, lose: over ? Math.floor(held / 2) : 0, level: over ? 'over' : held === limit ? 'limit' : 'safe' };
  }

  // The hand-size warning for player p: handStatus once the hand reaches the limit, else null.
  function handWarning(s, p) {
    const h = handStatus(s, p);
    if (!h || h.level === 'safe') return null;
    const { held, limit, over, lose } = h;
    return { held, limit, over, lose };
  }

  // What player p is allowed to see.
  function view(s, p) {
    const v = JSON.parse(JSON.stringify(s.phase==='over'?s:{...s,chronicle:undefined}));
    v.players.forEach((pl, i) => {
      const real = s.players[i];
      pl.vp = publicVP(s, i);
      pl.resCount = sumRes(real.res);
      pl.devCount = real.dev.length + real.newDev.length;
      if (i !== p) { pl.res = null; pl.dev = null; pl.newDev = null; }
      else pl.totalVP = totalVP(s, i);
      pl.ratios = {}; types(s).forEach((r) => { pl.ratios[r] = tradeRatio(s, i, r); });
    });
    if (s.ck) cities.decorate(s,v,p);
    v.devDeck = s.devDeck.length;
    if(s.stack){v.stackLeft=s.stack.length;delete v.stack;}
    v.events = s.log.filter((e) => !e.only || e.only.includes(p)).slice(-100);
    v.log=v.events.map(e=>e.msg);
    v.stats = statsView(s);
    v.me = p;
    v.preRollCards = preRollCards(s,p,v.ck?.choices);
    v.rollOnly = rollOnly(s,p,v.preRollCards);
    v.handWarning = handWarning(s, p);
    v.handStatus = handStatus(s, p);
    return v;
  }

  // Explicit public projection. New engine fields (including future decks,
  // prompts and endgame reports) stay private until deliberately included.
  function spectate(s) {
    const {board,robber,buildings,roads,phase,duel,current,dice,winner,turnNo,seq,ck,sea}=s;
    const players=s.players.map((pl,i)=>({
      ...(ck?cities.publicPlayer(s,i):{knights:pl.knights}), roadLen:pl.roadLen, revealedVP:pl.revealedVP,
      name:pl.name, color:pl.color, landings:pl.landings, vp:publicVP(s,i),
      resCount:sumRes(pl.res), devCount:pl.dev.length+pl.newDev.length
    }));
    // A theft has a private receipt even in a two-seat game. Rebuild its
    // public caption from the seat numbers, never from the receipt text.
    const events=[];
    for(const e of s.log){
      const {seq,turn,steal}=e;
      const theft=steal && {from:steal.from,to:steal.to,at:steal.at && {kind:steal.at.kind,id:steal.at.id}};
      if(e.only && e.play?.item && e.play.from!=null){
        const {name,p,from,to}=e.play;
        const msg=s.players[p].name+' · '+name+' · '+s.players[from].name+(to==null?' discarded a card.':' gave a card to '+s.players[to].name+'.');
        events.push({seq,turn,msg,play:{name,p,from,to}});
      }else if(steal?.item){
        if(!events.at(-1)?.steal || events.at(-1).seq!==seq){
          const {from,to}=steal;
          events.push({seq,turn,steal:theft,msg:s.players[to].name+' stole a card from '+s.players[from].name+'.'});
        }
      }else if(!e.only){
        const line={msg:e.msg,seq,turn,...(e.partner && {partner:true})};
        if(e.announce) line.announce=true;
        if(steal) line.steal=theft;
        if(e.monopoly) line.monopoly=true;
        if(e.play){
          const {name,p,peer,peers,from,gifts}=e.play;
          line.play={name,p,peer,peers,from,gifts:gifts?.map(({from,count})=>({from,count}))};
        }
        events.push(line);
      }
    }
    const recent=events.slice(-100);
    return JSON.parse(JSON.stringify({
      vpTarget:s.vpTarget,rolled:s.rolled,longestRoad:s.longestRoad,largestArmy:s.largestArmy,stats:statsView(s),stackLeft:s.stack?.length,
      ...(s.grand && {grand:true,partner:s.partner}),
      spectator:true, turnOrder:turnOrder(s), me:-1, actor:actor(s), players,
      board,robber,buildings,roads,phase,duel,current,dice,winner,turnNo,seq,
      setup:{need:s.setup.need},
      pending:s.pending && {type:s.pending.type,only:s.pending.only,pirate:s.pending.pirate,
        need:s.pending.type==='discard'?s.pending.need:undefined},
      // Who answered what, never the terms: the public log already carries those.
      trade:s.trade && {from:s.trade.from,pending:s.trade.pending,
        replies:Object.fromEntries(Object.entries(s.trade.replies||{}).map(([i,{status}])=>[i,{status}]))},
      ck:ck && {ship:ck.ship,attack:Object.values(buildings).filter(b=>b?.type==='city').length,status:cities.status(s,-1),units:ck.units,merchant:ck.merchant,raids:ck.raids,event:ck.event},
      sea:sea && {map:sea.map,pirate:sea.pirate,ships:sea.ships},
      harvest:s.harvest && {turn:s.harvest.turn,sources:s.harvest.sources.map(({h,p,r})=>({h,p,r}))},
      events:recent,log:recent.map(e=>e.msg)
    }));
  }

  const cities = (typeof module==='object' && module.exports ? require('../public/cities.js') : window.createCities)({
    seatAfter, RES, GOODS, ALL, dicePair, shuffle, log, need, produce, pay, hasRes, sumRes, legalRoads, legalShips, canRoute, strandsKnight, legalCities, publicVP, pirateStart
  });
  return {
    RES, GOODS, ALL, COST, DEV_NAMES, COLORS, GRAND_COLORS, seatColor, seatColors, pileSize,
    createGame, act, view, spectate, actor, awaited, tradeSeats, tradeTerms, tradeReady, activeSeat, turnOrder, seatAfter, rollOnly, handWarning, handStatus, upgrade, maps, lobbyMaps, legalShips, movable, robberHexes, pirateStart,
    legalSettlements, legalRoads, legalCities, tradeRatio,
    publicVP, totalVP, roadLength, sumRes, hasRes, emptyRes,
  };
});
