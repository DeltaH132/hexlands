// Reuse the original Atlas editor and restrict this study to the table.
const originalPaint=paint, variant=kit.slice(-1)
const title={a:'Linen',b:'Walnut',c:'Surveyor',d:'Orchard'}[variant]
document.title='Atlas / '+title
paint=function(){
  if(location.hash)history.replaceState(null,'',location.pathname)
  originalPaint()
  document.querySelectorAll('header button').forEach(b=>b.removeAttribute('onclick'))
  document.querySelector('nav').innerHTML='<a href="index.html">‹ All studies</a><strong>Atlas '+variant.toUpperCase()+' &nbsp; / &nbsp; '+title+'</strong><div>'+['paper','soft','key','ink','sea'].map(v=>'<i style="background:var(--'+v+')"></i>').join('')+'</div><strong>Aa 123</strong> Body text '+btn('Primary','','primary')+btn('Secondary')+'<span class="chip">'+icon(0)+'Wood 6</span>'
  document.querySelector('.map').insertAdjacentHTML('afterbegin','<defs><filter id="wash"><feTurbulence baseFrequency=".035" numOctaves="4" result="cloud"/><feDisplacementMap in="SourceGraphic" in2="cloud" scale="3" xChannelSelector="R" yChannelSelector="G"/></filter></defs>')
}
paint()
