// Five resource illustrations from the live hand in public/client.js.
  const faces = {
    wood: '<path fill="#814329" d="M21 27h6v19h-6z"/><path fill="#115849" d="M24 1L9 23h6L4 38h40L33 23h6Z"/><path fill="#359966" d="M24 1L9 23h6L4 38h20Z"/>',
    brick: '<path fill="#943c2f" d="M3 21L28 9l17 8v13L20 42 3 34Z"/><path fill="#ffac71" d="M3 21L28 9l17 8L20 29Z"/><path fill="#db633e" d="M3 21l17 8v13L3 34Z"/><path fill="#ac533b" d="M13.45 21.64l3.5-1.68 5.1 2.4-3.5 1.68ZM19.7 18.64l3.5-1.68 5.1 2.4-3.5 1.68ZM25.95 15.64l3.5-1.68 5.1 2.4-3.5 1.68Z"/>',
    wheat: '<g transform="rotate(34 24 24)"><path fill="#ae591c" d="M22 11h4v35h-4z"/><path fill="#e68b18" d="M24 15Q14 9 24 0Q34 9 24 15M25 24Q25 12 37 10Q37 22 25 24M25 34Q25 23 37 21Q37 32 25 34M25 43Q25 34 36 32Q36 42 25 43"/><path fill="#ffc431" d="M23 24Q11 22 11 10Q23 12 23 24M23 34Q11 32 11 21Q23 23 23 34M23 43Q12 42 12 32Q23 34 23 43"/><path fill="#ffe583" d="M24 0V15Q14 9 24 0M11 10Q23 12 23 24ZM11 21Q23 23 23 34Z"/></g>',
    ore: '<path fill="#465572" d="M2 34L10 15 27 6 41 17 46 33 26 42Z"/><path fill="#b6c6d3" d="M2 34L10 15 27 6 41 17 23 20Z"/><path fill="#7488a0" d="M2 34L23 20 26 42Z"/><path fill="#eef5f4" d="M10 15L27 6 23 20Z"/>',
    sheep: '<path fill="#34434a" d="M10 26h6v17h-6zm17 0h6v17h-6z"/><path fill="#ccd9d2" d="M3 21Q0 10 12 10Q19 0 28 9Q39 6 40 19Q42 34 31 34Q25 41 17 35Q6 38 3 29Q0 25 3 21"/><path fill="#fffdf1" d="M3 21Q0 10 12 10Q19 0 28 9Q39 6 40 19L30 27Q23 35 16 29Q7 34 3 28Q0 25 3 21"/><path fill="#263c42" d="M23 15Q29 15 32 18Q36 16 40 18Q43 15 48 15Q47 22 43 23Q43 35 36 35Q29 35 29 23Q25 22 23 15"/><circle cx="34" cy="24" r="1.8" fill="#fffdf1"/>',
}
const version=kit.slice(-1), family=document.body.dataset.family||'Walnut'
const label={Walnut:['Crimson','Oxblood','Scarlet'],Orchard:['Apricot','Berry','Sorbet'],Paper:['Cotton','Contour','Field Notes']}[family][version-1]
document.title=family+' / '+label
held[4]=2
let picking=false
function card(i,n,action='',desc=''){
 const name=names[i],tag=action?'button':'span'
 return '<'+tag+' class="card '+name.toLowerCase()+(n>1?' stack':'')+'" '+(action?'onclick="'+action+'"':'')+' aria-label="'+desc+' '+(n??'')+' '+name+'">'+(n==null?'':'<span class="n">'+n+'</span>')+'<svg class="resource" viewBox="0 0 48 48">'+faces[name.toLowerCase()]+'</svg><span class="lbl">'+name+'</span></'+tag+'>'
}
function zone(j){
 const a=j?get:give
 return '<div class="zone"><h3>You '+(j?'get':'give')+'</h3><div class="spread">'+a.map((v,i)=>v?card(i,v,'step('+[j,i,-1]+')','Remove one'):'').join('')+(!j&&!a.some(Boolean)?'<small>Tap a card below</small>':'')+(j?btn('+<br>Request','picking=true;paint()','request'):'')+'</div></div>'
}
function editor(){
 let valid=give.some(Boolean)&&get.some(Boolean)&&give.every((n,i)=>n<=held[i])
 return '<section class="panel market"><div class="flex"><h2>Trade</h2><div>'+['Players','Bank & harbours'].map((s,i)=>btn(s,'picking=false;bank='+!!i+';reset();target=0;paint()',bank===!!i?'primary':'')).join('')+'</div>'+btn('×','open=false;picking=false;paint()')+'</div>'+
 (picking?'<div class="picker"><h3>Choose a card to receive</h3><div class="spread">'+repeat(5,i=>card(i,null,give[i]?'':'picking=false;step(1,'+i+',1)','Request'))+btn('Back','picking=false;paint()')+'</div></div>':'<div class="zones">'+zone(0)+'<b>→</b>'+zone(1)+'</div>')+
 '<div class="receipt" role="status">'+(note||('Give '+fmt(give)+' → Get '+fmt(get)))+'</div><div class="flex">'+btn('Reset','picking=false;reset();paint()')+(bank?'<small>⚓ Wood harbour · Bank 4:1</small>':'<select aria-label="Recipient" '+(counter?'disabled':'')+' onchange="target=+this.value;paint()">'+['Everyone',...people.slice(1)].map((s,i)=>'<option value="'+i+'" '+(target===i?'selected':'')+'>'+s+'</option>').join('')+'</select>')+'<button class="primary" '+(valid&&!picking?'':'disabled')+' onclick="send()">'+(bank?'Trade with bank':counter?'Send counter':'Send offer')+' →</button></div></section>'
}
function fan(){
 return '<footer class="panel"><h3>Your hand &nbsp; · &nbsp; '+(open?'Tap to give':'Resources')+'</h3><div class="spread">'+repeat(5,i=>{
 let n=Math.max(0,held[i]-give[i]),can=open&&!picking&&!get[i]&&n>=(bank?rates[i]:1)&&!(bank&&give[i])
 return '<div>'+card(i,open?n:held[i],can?'step(0,'+i+',1)':'','Give')+'<div class="rate">'+(i?'':'⚓ ')+rates[i]+':1</div></div>'
 })+'</div></footer>'
}
function incoming(){
 return '<aside class="right"><h3>Incoming · '+offers.length+'</h3>'+offers.map(([p,i,j],k)=>'<article class="panel">'+badge(p)+people[p]+'<div class="spread"><div>Give'+card(i,1)+'</div>→<div>Get'+card(j,1)+'</div></div><div class="flex">'+['Accept','Decline','Counter'].map((s,a)=>'<button class="'+(a?'':'primary')+'" '+(!a&&!held[i]?'disabled':'')+' onclick="open=true;picking=false;reply('+k+','+[1,0,2][a]+')">'+s+'</button>').join('')+'</div></article>').join('')+'</aside>'
}
paint=function(){
 document.body.innerHTML='<main class="screen s3"><div class="map"></div><header class="panel"><strong>'+brand+'</strong><div class="turn"><span>⚄ ⚂</span> Your turn · Build or trade</div><div>'+btn('Settings')+btn('☰')+'</div></header><aside class="left"><article class="panel"><h3>Players · 10 VP goal</h3>'+roster()+'</article><article class="panel"><h3>Activity</h3><p>Mira built a road.</p><p>Jonas traded with the bank.</p><p>You rolled 8.</p>'+btn('Chat & reactions')+'</article>'+btn('Minimap')+'</aside>'+incoming()+(open?editor():'')+fan()+'<div class="tools panel">'+btn('Build')+btn('Cards · 2')+btn('Trade','open=true;paint()','primary')+btn('End turn')+'</div></main><nav><a href="index.html">‹ All studies</a><strong>'+family+' '+version+' / '+label+'</strong><div>'+['felt','dark','trim','paper','ink'].map(v=>'<i style="background:var(--'+v+')"></i>').join('')+'</div><strong>Aa 123</strong> Body text '+btn('Primary','','primary')+btn('Secondary')+card(0,6)+'</nav>'
}
paint()
