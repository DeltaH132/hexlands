// Only catalogue identifiers cross the wire. Keep older clients on Classic.
(function(){
  const packs={classic:'Classic',japan:'Feudal Japan',nordic:'Nordic',rome:'Imperial Rome',gothic:'Gothic',med:'Mediterranean'};
  function clean(value){
    return Object.fromEntries(['buildings','roads','ships'].map(key=>{
      const id=value?.[key];
      return [key,typeof id==='string'&&Object.hasOwn(packs,id)?id:'classic'];
    }));
  }
  if(typeof module!=='undefined'){module.exports={clean,packs};return}
  const key='hx-civilization-v1';
  let current=clean();
  try{current=clean(JSON.parse(localStorage.getItem(key)))}catch{}
  window.wardrobe={packs,current,save(value){
    this.current=clean(value);
    try{localStorage.setItem(key,JSON.stringify(this.current));return true}catch{return false}
  }};
  const button=document.getElementById('collection');
  button.onclick=async()=>{
    button.disabled=true;
    try{(await import('./board3d/showroom.js')).openCollection()}
    catch(err){console.warn(err);button.textContent='Retry collection'}
    finally{button.disabled=false}
  };
})();
