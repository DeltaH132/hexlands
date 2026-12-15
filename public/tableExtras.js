// Portraits are reduced in the browser. Only the small square JPEG joins the room.
window.TableExtras=(()=>{
  const $=id=>document.getElementById(id);
  const valid=data=>typeof data==='string'&&data.length<=12000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(data);
  const remote=[],local=[];
  function init(store,onEmote){
    ['nameInput','p2Input','p3Input','p4Input'].forEach((id,i)=>{
      const key='hx-portrait-'+i;
      const row=document.createElement('div');
      row.className='profileRow';
      const label=$(id).parentElement;
      label.before(row);
      row.innerHTML=`<div><button type="button" class="photo" title="Choose profile picture" aria-label="Choose player ${i+1} profile picture"></button>
        <input hidden type="file" accept="image/jpeg,image/png,image/webp" aria-label="Player ${i+1} photo">
        <button type="button" class="removePhoto" aria-label="Remove player ${i+1} picture">×</button></div>`;
      row.append(label);
      const [button,remove]=row.querySelectorAll('button'), input=row.querySelector('input');
      function update(data){
        local[i]=valid(data)?data:'';
        button.innerHTML=local[i]?`<img alt="" src="${local[i]}">`:'<svg viewBox="0 0 32 32" width="26" aria-hidden="true"><path fill="currentColor" d="M2 9h7l3-4h8l3 4h7v18H2z"/><circle cx="16" cy="17" r="6" fill="#e1f2ea"/></svg>';
        remove.hidden=!local[i];
      }
      update(store.get(key));
      button.onclick=()=>input.click();
      remove.onclick=()=>{store.del(key);update('');};
      input.onchange=async()=>{
        const file=input.files[0];input.value='';
        if(!file)return;
        try{
          if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15*1024*1024)throw Error();
          const bitmap=await createImageBitmap(file);
          const canvas=document.createElement('canvas');canvas.width=canvas.height=88;
          const side=Math.min(bitmap.width,bitmap.height);
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='#fff6df';ctx.fillRect(0,0,88,88);
          ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,88,88);
          bitmap.close();
          const data=canvas.toDataURL('image/jpeg',.78);
          if(!valid(data))throw Error();
          store.set(key,data);update(data);
          $('lobbyMsg').textContent=store.get(key)===data?'':'Picture available this session only.';
        }catch{$('lobbyMsg').textContent='Choose a JPEG, PNG or WebP picture under 15 MB.';}
      };
    });
    let last=-Infinity;
    document.addEventListener('click',event=>{
      const key=event.target.closest('[data-emote]')?.dataset.emote;
      if(!key||performance.now()-last<1250)return;
      last=performance.now();onEmote(key);
    });
  }
  const reactions={hurry:['⏳','Hurry up!'],happy:['😄','Happy'],cry:['😭','Cry']};
  const buttons=()=>`<div class="emotes" aria-label="Quick reactions">${Object.entries(reactions).map(([k,[icon,name]])=>
    `<button type="button" data-emote="${k}" aria-label="${name}" title="${name}">${icon} <span>${name}</span></button>`).join('')}</div>`;
  function react(seat,key,name){
    if(!Object.hasOwn(reactions,key))return;
    const [icon,label]=reactions[key];
    const parent=document.querySelector('dialog[open]')||$('game');
    parent.querySelector('.reaction[data-seat="'+seat+'"]')?.remove();
    const el=document.createElement('div');
    el.className='reaction';el.dataset.seat=seat;el.role='status';
    el.innerHTML='<b>'+icon+'</b><span></span>';
    el.lastChild.textContent=name+(key==='hurry'?' · '+label:'');
    parent.append(el);setTimeout(()=>el.remove(),2450);
  }
  function stats(view){
    const {totals,rolls,resets,draws,lastReset}=view.stats;
    const stack=view.stackLeft!=null, peak=Math.max(1,...totals);
    const html=`<h3>Dice rolls <b>${rolls}</b></h3>
      <div class="histogram">${totals.map((n,i)=>`<div title="${rolls?Math.round(n*100/rolls):0}%"><b>${i+2}</b><span><i style="width:${100*n/peak}%"></i></span>${n}</div>`).join('')}</div>
      ${stack?`<div class="stackInfo"><b>Stack resets · ${resets}</b><progress value="${draws%18}" max="18"></progress>
        <span>${18-draws%18} draws to reset</span>
        <small>${lastReset?'Last reset on roll '+lastReset+'<br>':''}All 36 pairs reshuffle after 18 draws.${view.ck?' Alchemy skips the stack.':''}</small></div>`:'<p>Random dice · No stack</p>'}`;
    if($('diceStats').dataset.key!==html){
      $('diceStats').dataset.key=html;$('diceStats').innerHTML=html;
    }
  }
  function metropolis(x,y,ownerColor,track,v){
    const roof={Science:'#25b986',Politics:'#4488df',Trade:'#e99735'}[track];
    return `<g transform="translate(${x} ${y}) scale(.0105)"><g data-piece="metro${v}${track}" filter="url(#sh)" stroke="#3f2b20" stroke-width="2.6" stroke-linejoin="round">
      <title>${track} metropolis</title>
      <path fill="#ffdb79" d="M-31 19V-9H31V19L0 26Z"/>
      <path fill="${ownerColor}" d="M-14 20V-30H14V20L0 23ZM-31 17V-11H-16V20ZM16 20V-11H31V17Z"/>
      <path fill="${roof}" stroke="#ffe5a2" d="M-17-29L0-50L17-29ZM-35-11L-24-26L-13-11ZM13-11L24-26L35-11Z"/>
      <path fill="#fff0ba" stroke="none" d="M-5-21H5V-10H-5ZM-26-6H-21V4H-26ZM21-6H26V4H21Z"/>
      <path fill="#213e4b" stroke="#ffd572" d="M-7 21V9a7 7 0 0 1 14 0V21M0-50V-61H14L0-55"/>
      </g></g>`;
  }
  return {init,stats,metropolis,react,buttons,local,remote,valid};
})();
