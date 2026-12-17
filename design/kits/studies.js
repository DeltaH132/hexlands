// Reuse the original Atlas editor and restrict this study to the table.
const originalPaint=paint, variant=kit.slice(-1)
const title={a:'Linen',b:'Walnut',c:'Surveyor',d:'Orchard'}[variant]
document.title='Atlas / '+title
map=()=>'<div class="map" aria-hidden="true"></div>'
paint=function(){
  if(location.hash)history.replaceState(null,'',location.pathname)
  originalPaint()
  document.querySelectorAll('header button').forEach(b=>b.removeAttribute('onclick'))
  document.querySelector('nav').innerHTML='<a href="index.html">‹ All studies</a><strong>Atlas '+variant.toUpperCase()+' &nbsp; / &nbsp; '+title+'</strong><div>'+['paper','soft','key','ink','sea'].map(v=>'<i style="background:var(--'+v+')"></i>').join('')+'</div><strong>Aa 123</strong> Body text '+btn('Primary','','primary')+btn('Secondary')+'<span class="chip">'+icon(0)+'Wood 6</span>'
}
paint()
