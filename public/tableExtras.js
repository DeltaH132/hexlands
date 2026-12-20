// Portraits are reduced in the browser. Only the small square JPEG joins the room.
window.TableExtras=(()=>{
  const $=id=>document.getElementById(id);
  const valid=data=>typeof data==='string'&&data.length<=12000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(data);
  const remote=[],local=[];
  function init(store,onEmote){
    ['nameInput','p2Input','p3Input','p4Input','p5Input','p6Input'].forEach((id,i)=>{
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
          // 128px keeps the big player-card portraits sharp on 2x screens; fall back
          // to smaller or softer encodings to stay under the room's 12 kB limit.
          const side=Math.min(bitmap.width,bitmap.height);
          let data='';
          for(const [size,quality] of [[128,.8],[128,.7],[128,.6],[112,.6],[88,.78],[88,.6]]){
            const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
            const ctx=canvas.getContext('2d');
            ctx.fillStyle='#fff6df';ctx.fillRect(0,0,size,size);
            ctx.imageSmoothingQuality='high';
            ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,size,size);
            data=canvas.toDataURL('image/jpeg',quality);
            if(valid(data))break;
          }
          bitmap.close();
          if(!valid(data))throw Error();
          store.set(key,data);update(data);
          $('lobbyMsg').textContent=store.get(key)===data?'':'Picture available this session only.';
        }catch{$('lobbyMsg').textContent='Choose a JPEG, PNG or WebP picture under 15 MB.';}
      };
    });
    const takeEmote=window.createEmoteLimit();
    document.addEventListener('click',event=>{
      const key=event.target.closest('[data-emote]')?.dataset.emote;
      if(key && takeEmote())onEmote(key);
    });
  }
  const reactions={hurry:['⏳','Hurry up!'],happy:['😄','Happy'],cry:['😭','Cry'],
    laugh:['😂','LOL'],skull:['💀','Dead'],eyes:['👀','Watching'],fire:['🔥','Fire'],
    deal:['🤝','Deal'],rage:['😤','Fuming'],clown:['🤡','Clown'],heart:['❤️','Love'],gg:['🏆','GG']};
  const buttons=()=>`<div class="emotes" aria-label="Quick reactions">${Object.entries(reactions).map(([k,[icon,name]])=>
    `<button type="button" data-emote="${k}" aria-label="${name}" title="${name}">${icon} <span>${name}</span></button>`).join('')}</div>`;
  function react(seat,key,name){
    if(!Object.hasOwn(reactions,key))return;
    const [icon,label]=reactions[key];
    const parent=document.querySelector('dialog[open]')||$('game');
    const side=seat%2?'right':'left';
    let stack=parent.querySelector('.reactionStack.'+side);
    if(!stack){
      stack=document.createElement('div');
      stack.className='reactionStack '+side;
      parent.append(stack);
    }
    if(stack.children.length>=4)stack.firstChild.remove();
    const el=document.createElement('div');
    el.className='reaction';el.dataset.seat=seat;el.role='status';
    el.innerHTML='<b>'+icon+'</b><span></span>';
    el.lastChild.textContent=name+(key==='hurry'?' · '+label:'');
    stack.append(el);
    setTimeout(()=>{
      el.remove();
      if(!stack.children.length)stack.remove();
    },1400);
  }
  function clearSpeech(){
    document.querySelectorAll('.tableSpeech').forEach(el=>el.remove());
  }
  function speak(message,player,bot){
    if (!$('speechEnabled').checked || $('journal').open) return;
    const parent=document.querySelector('dialog[open]')||$('game');
    let stack=parent.querySelector('.tableSpeech');
    if (!stack) {
      clearSpeech();
      stack=document.createElement('div');
      stack.className='tableSpeech';
      stack.setAttribute('role','status');
      parent.append(stack);
    }
    while(stack.children.length>=2) stack.firstChild.remove();
    const bubble=document.createElement('div');
    bubble.className='speechBubble';
    bubble.style.setProperty('--seat',player.color);
    const name=document.createElement('strong');
    name.textContent=message.from+(bot?' · BOT':'');
    bubble.append(name,document.createTextNode(message.msg));
    stack.append(bubble);
    setTimeout(()=>{
      bubble.remove();
      if(!stack.childElementCount)stack.remove();
    },Math.min(10500,4900+message.msg.length*30));
  }
  function stats(view){
    const st=view.stats, {totals,rolls,resets,draws,lastReset}=st;
    // Older servers send raw counts only; derive the rest the same way the engine does.
    const ways=st.ways||[1,2,3,4,5,6,5,4,3,2,1];
    const expected=st.expected||ways.map(w=>Math.round(rolls*w/36*10)/10);
    const pick=x=>totals.map((c,i)=>c===x?i+2:0).filter(Boolean);
    const most=st.most||(rolls?pick(Math.max(...totals)):[]), least=st.least||(rolls?pick(Math.min(...totals)):[]);
    const sevens=st.sevens??totals[5], since=st.sinceSeven===undefined?(sevens?null:rolls):st.sinceSeven;
    const list=a=>a.length>3?a.slice(0,3).join(', ')+'…':a.join(', ');
    const stack=view.stackLeft!=null, remaining=18-draws%18, peak=Math.max(1,...totals,...expected);
    const html=`<h3>Dice rolls <small class="legend"><em></em> expected</small><b>${rolls}</b></h3>
      <div class="histogram" aria-label="Rolls per total, with the expected count for fair dice">${totals.map((n,i)=>`<div title="${i+2}: rolled ${n} · expected ${expected[i]} (${ways[i]}/36 = ${Math.round(ways[i]*1000/36)/10}%)"><b>${i+2}</b><span><i style="width:${100*n/peak}%"></i><em style="left:${100*expected[i]/peak}%"></em></span>${n}<small>${ways[i]}/36</small></div>`).join('')}</div>
      <dl class="diceFacts"><div><dt>Most</dt><dd>${rolls?list(most)+' <small>×'+Math.max(...totals)+'</small>':'–'}</dd></div><div><dt>Least</dt><dd>${rolls?list(least)+' <small>×'+Math.min(...totals)+'</small>':'–'}</dd></div><div><dt>7s</dt><dd>${sevens} <small>of ~${expected[5]}</small></dd></div><div><dt>Since 7</dt><dd>${since==null?'?':since} <small>roll${since===1?'':'s'}</small></dd></div></dl>
      ${stack?`<div class="stackInfo"><b>Stack resets · ${resets}</b><progress value="${draws%18}" max="18"></progress>
        <span>Dice deck reshuffles in ${remaining} draw${remaining===1?'':'s'}</span>
        <small>${lastReset?'Last reset on roll '+lastReset+'. <br>':''}All 36 pairs reshuffle after 18 draws.${view.ck?' Loaded Dice skips the stack.':''}</small></div>`:'<p class="diceNote">Random rolls · each roll is independent; past rolls never change the odds.</p>'}`;
    if($('diceStats').dataset.key!==html){
      $('diceStats').dataset.key=html;$('diceStats').innerHTML=html;
    }
  }
  function metropolis(x,y,ownerColor,track,v){
    const roof={Science:'#25b986',Politics:'#4488df',Trade:'#e99735'}[track];
    return `<g transform="translate(${x} ${y}) scale(.0105)"><g data-piece="metro${v}${track}" filter="url(#sh)" stroke="#3f2b20" stroke-width="2.6" stroke-linejoin="round">
      <title>${track} metropolis</title>
      <path fill="${ownerColor}" d="M-30 18V-10H-13V-29H13V-10H30V18Z"/>
      <path fill="${roof}" stroke="#ffe5a2" d="M-16 -28L0 -46L16 -28ZM-33 -10L-22 -24L-11 -10ZM11 -10L22 -24L33 -10Z"/>
      <path fill="#213e4b" stroke="#ffd572" d="M-7 18V7a7 7 0 0 1 14 0V18Z"/>
      </g></g>`;
  }
  return {init,speak,clearSpeech,stats,metropolis,react,buttons,local,remote,valid};
})();
