const kit=document.body.className, screens=['Title','Lobby','Settings','Trade','Summary','Components'], names=['Wood','Brick','Sheep','Wheat','Ore'], held=[6,2,3,1,0], rates=[2,4,4,4,4], people=['You','Mira','Jonas','Luna'], colors=['#ed8245','#4aa9e7','#c77bc9','#72bc79']
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const art=[
'<path fill="#82462d" d="M13 16h6v15h-6z"/><path fill="#247958" d="M16 1 5 15h5L2 26h28L22 15h5Z"/><path fill="#63bd76" d="M16 1 5 15h5L2 26h14Z"/>',
'<path fill="#bb5036" d="M2 12 20 5l10 6v10l-18 7-10-6Z"/><path fill="#ff9668" d="m2 12 18-7 10 6-18 7Z"/><path fill="#84372a" d="M2 12l10 6v10L2 22Z"/>',
'<path stroke="#484044" stroke-width="4" d="M9 20v9m12-9v9"/><rect x="2" y="6" width="24" height="18" rx="9" fill="#fffdf3" stroke="#949181"/><circle cx="24" cy="15" r="7" fill="#484044"/><circle cx="26" cy="14" r="1.6" fill="white"/>',
'<path stroke="#aa6418" stroke-width="3" d="M16 30V7"/><path fill="#ffbd36" stroke="#b57416" d="M16 12Q9 6 16 1Q23 6 16 12M15 19Q5 18 5 8Q15 10 15 19M17 19Q27 18 27 8Q17 10 17 19M15 27Q5 26 5 17Q15 19 15 27M17 27Q27 26 27 17Q17 19 17 27"/>',
'<path fill="#485678" d="M1 23 7 9l12-5 12 15-5 8H9Z"/><path fill="#adbbdc" d="M1 23 7 9l12-5-5 12Z"/><path fill="#798cb7" d="m14 16 5-12 12 15-5 8Z"/>']
const icon=i=>'<svg viewBox="0 0 32 32">'+art[i]+'</svg>'
function map(){
let s='',marks='', tiles=['#42996f','#e08356','#9fcb75','#f2c458','#889db6'],hex='0,-85 74,-42 74,42 0,85 -74,42 -74,-42'
for(let i=0;i<140;i++)s+='<path d="M'+i*327%1440+' '+i*173%900+'q7 6 14 0t14 0" fill="none" stroke="white" opacity=".19" stroke-width="2"/>'
for(let y=-3;y<=3;y++)for(let x=-4;x<=4;x++){
let X=720+153*x+76.5*(y&1),Y=430+y*134,j=(x*7+y*4+80)%5
if(Math.abs(X-720)>550-Math.abs(y)*70||Y<80)continue
s+='<g transform="translate('+X+' '+Y+')"><polygon points="'+hex+'" fill="#11293f88" transform="translate(0 8)"/><polygon points="'+hex+'" fill="'+tiles[j]+'" stroke="var(--coast)" stroke-width="4"/><path d="M-72 40V-40L0-82V0Z" fill="#fff" opacity=".11"/>'+repeat(7,k=>'<g transform="translate('+(Math.cos(k*1.047)*52-14)+' '+(Math.sin(k*1.047)*49-15)+') scale(.88)" opacity="'+(k===6?0:.87)+'">'+art[j]+'</g>')+'<circle r="23" fill="#fff6da" stroke="#483c2e" stroke-width="2"/><text y="7" text-anchor="middle" font-size="21" fill="#30291f" font-weight="900">'+[6,9,5,10,8,4,11,3,12][(x*5+y+54)%9]+'</text></g>'
if((x+y*2+20)%3===0)marks+='<g transform="translate('+X+' '+Y+')" fill="'+colors[(x+y+12)%4]+'" stroke="#192139" stroke-width="3"><path d="M0-89 78-45 72-36 0-77Z"/><path d="M-16-88 0-105 16-88v20h-32Z"/><path d="M-5-68v-12H5v12" fill="white"/></g>'
}
return '<svg class="map" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">'+s+marks+'</svg>'
}
const badge=i=>'<i style="background:'+colors[i]+'">'+people[i][0]+'</i>', brand='Traders <em>&amp;</em> Traitors'
const row=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>', btn=(s,action='',c='')=>'<button class="'+c+'" onclick="'+action+'">'+s+'</button>',go=(s,n,c)=>btn(s,'location.hash='+n,c)
const roster=(end=false)=>repeat(4,i=>row(badge(i)+people[i],(end?[10,8,6,5]:[7,6,4,3])[i]+' VP'))
const chips=()=>repeat(5,i=>'<span class="chip">'+icon(i)+names[i]+' <b>'+held[i]+'</b></span>')
let counter=false,give,get,bank,target,offers,note,open,setting=0
function reset(){counter=false;give=[0,0,0,0,0];get=[0,0,0,0,0];note=''}
function start(){reset();give[0]=2;get[4]=1;bank=false;target=0;offers=[[1,2,3],[2,1,4]];open=true}
function step(side,i,d){
let a=side?get:give
if(bank){a.fill(0);if(d>0)a[i]=side?1:rates[i]}
else a[i]+=d
note='';paint()
}
function reply(k,a){
let [p,i,j]=offers[k]
if(a===2){bank=false;reset();counter=true;target=p;give[i]=1;get[j]=1;note='Counter to '+people[p]}
else {if(a){held[i]--;held[j]++}note=(a?'Accepted':'Declined')+' · '+people[p];offers.splice(k,1)}
paint()
}
function send(){
if(bank){held.forEach((_,i)=>held[i]+=get[i]-give[i]);reset();note='Bank trade complete'}
else {counter=false;note='Offer sent to '+(people[target]&&target?people[target]:'everyone');target=0;give.fill(0);get.fill(0)}
paint()
}
const fmt=a=>a.map((v,i)=>v?v+' '+names[i]:'').filter(Boolean).join(' + ')||'…'
function market(){
let valid=give.some(Boolean)&&get.some(Boolean)&&give.every((v,i)=>v<=held[i])
return '<section class="market panel"><div class="flex"><h2>Trade</h2><div class="tabs">'+['Players','Bank & harbours'].map((s,i)=>btn(s,'bank='+!!i+';target=0;reset();paint()',bank===!!i?'primary':'')).join('')+'</div>'+btn('×','open=false;paint()')+'</div>'+
'<div class="grid labels"><span>Resource</span><span>Held</span><span>Rate</span><span>You give</span><span>You get</span></div>'+
repeat(5,i=>'<div class="grid"><b>'+icon(i)+names[i]+'</b><strong>'+held[i]+'</strong><span class="'+(i?'':'accent')+'">'+(i?'':'⚓ ')+rates[i]+':1</span>'+[give,get].map((a,j)=>'<div class="step '+(a[i]?'active':'')+'">'+[-1,1].map(d=>'<button aria-label="'+(d<0?'Remove ':'Add ')+names[i]+(j?' to get':' to give')+'" '+((d<0?!a[i]:((j?give:get)[i]||a[i]>=(j?19:held[i])||bank&&(a[i]||!j&&held[i]<rates[i])))?'disabled':'')+' onclick="step('+[j,i,d]+')">'+(d<0?'−':'+')+'</button>').join('<b>'+a[i]+'</b>')+'</div>').join('')+'</div>')+
'<div class="receipt">'+(note||('Give '+fmt(give)+' &nbsp; → &nbsp; Get '+fmt(get)))+'</div><div class="flex">'+btn('Reset','reset();paint()')+(bank?'<small>⚓ Wood harbour · Bank 4:1</small>':'<select aria-label="Recipient" '+(counter?'disabled':'')+' onchange="target=+this.value;note=\'\';paint()">'+['Everyone',...people.slice(1)].map((s,i)=>'<option value="'+i+'" '+(target===i?'selected':'')+'>'+s+'</option>').join('')+'</select>')+'<button class="primary" '+(valid?'':'disabled')+' onclick="send()">'+(bank?'Trade with bank':counter?'Send counter':'Send offer')+' →</button></div></section>'
}
function inbox(){return '<aside class="right"><h3>Incoming · '+offers.length+'</h3>'+offers.map(([p,i,j],k)=>'<article class="panel">'+badge(p)+people[p]+'<p>Give '+icon(i)+'1 '+names[i]+' → Get '+icon(j)+'1 '+names[j]+'</p><div class="flex">'+['Accept','Decline','Counter'].map((s,a)=>btn(s,'reply('+k+','+[1,0,2][a]+')',a?'':'primary')).join('')+'</div></article>').join('')+'</aside>'}
function hud(){return '<aside class="left"><article class="panel"><h3>Players · 10 VP goal</h3>'+roster()+'</article><article class="panel"><h3>Activity</h3><p>Mira built a road.</p><p>Jonas traded with the bank.</p><p>You rolled 8.</p>'+btn('Chat & reactions')+'</article>'+btn('⌖ Minimap')+'</aside>'+inbox()+(open?market():'')+'<footer class="panel"><div>'+chips()+'</div><div>'+btn('Build')+btn('Cards · 2')+btn('Trade','open=true;paint()','primary')+btn('End turn')+'</div></footer>'}
function center(n){
let tabs=['Display','Audio','Social']
return '<section class="center panel">'+[
'<div class="seal">✦</div><h1>Traders<br><em>&amp;</em> Traitors</h1><p>Build an island empire with 2–4 players.</p>'+go('Create a room →',1,'primary wide')+go('Join with code',1,'wide')+go('Pass & play',1)+go('TV table',1)+'<p>How to play &nbsp; · &nbsp; Sign in</p>',
'<small>ONLINE &nbsp; / &nbsp; ROOM K7WX</small><h1>Set the table</h1>'+row('Map','Duel Isle ▾')+row('Seats','2 players ▾')+row('Rules','Random dice · Edit')+row(badge(0)+'You','Host')+row(badge(1)+'Mira','Ready')+btn('Copy invite link')+btn('Add bot','', 'muted')+go('Play →',3,'primary wide'),
'<h1>Settings</h1>'+tabs.map((s,i)=>btn(s,'setting='+i+';paint()',setting===i?'primary':'')).join('')+[[['Board','3D ▾'],['Detail','High ▾'],['Table','Oak ▾'],['Dice','Classic ▾']],[['Music','50%'],['Ambience','70%'],['Effects','100%'],['Victory sound','On']],[['Chat bubbles','On'],['Bot banter','Off']]][setting].map(a=>row(...a)).join('')+go('Done',3,'primary wide'),
'',
'<div class="seal">★</div><small>TURN 32 · FINAL STANDINGS</small><h1>You won!</h1><p>Your last city brought you to 10 VP.</p>'+roster(true)+go('Rematch →',1,'primary wide')+btn('Report & replay')+go('View board',3)+go('Home',0),
'<small>DESIGN SYSTEM / '+kit.toUpperCase()+'</small><h1>'+brand+'</h1><p>Display · Heading · Body · 123456</p><div class="flex">'+['sea','paper','ink','key','soft'].map(c=>'<div><i style="background:var(--'+c+')"></i>'+c+'</div>').join('')+'</div><p>'+btn('Primary','','primary')+btn('Secondary')+'<button disabled>Disabled</button></p><article class="panel"><h3>⚓ Harbour &nbsp; ✦ Award &nbsp; ⌖ Map</h3>'+chips()+'</article>'
][n]+'</section>'
}
function paint(){
let n=location.hash?+location.hash.slice(1):3
document.body.innerHTML='<main class="screen s'+n+'">'+map()+'<header class="panel"><strong>'+brand+'</strong>'+(n===3?'<div class="turn"><span>⚄ ⚂</span> Your turn · Build or trade</div>':'')+'<div>'+go('Settings',2)+go('☰',0)+'</div></header>'+(n===3?hud():center(n))+'</main><nav><a href="index.html">‹ Kits</a>'+screens.map((s,i)=>'<a class="'+(i===n?'here':'')+'" href="#'+i+'">'+s+'</a>').join('')+'</nav>'
}
start();onhashchange=()=>{start();paint()};paint()
