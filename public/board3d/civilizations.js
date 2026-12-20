import {Model,building,vessel} from './models.js';
import {outpost} from './districts.js';

function classicRoad(color,level){
  const m=new Model();
  m.box(0x512d1b,0,.048,0,.859,.09,.187);
  m.box(color,0,.105,0,.842,.084,.14);
  for(let j=-3;j<=3;j++){
    m.box(0xc3ac87,j*.116,.109,.09,.103,.052,.026);
    m.box(0x806954,j*.116,.109,-.09,.103,.052,.026);
  }
  for(const s of [-1,1])m.box(0xffcd71,s*.337,.117,0,.046,.099,.16);
  // Leave a narrow seam between courses and inset the continuous core.
  for(let k=-4;k<=4;k++){
    const hot=.156+.053*(1-k*k/16);
    m.box(color,k*.095,hot-.036,0,.093,.083,.152);
    for(const s of [-1,1]){
      m.box(color==='#fff9df'?0x39283d:k%2?0xf6dba3:0xbe9357,k*.095,hot-.012,s*.087,.09,.087,.038);
    }
  }
  for(const t of [-1,1]){
    m.drum(0x4c3421,t*.25,.212,-.079,.018,.25);
    m.box(color,t*.25,.299,-.079,.091,.105,.034);
    m.ball(0xffcb52,t*.25,.369,-.079,.022,.027,.022);
  }
  if(level===3){
    // Centre each paver on its block, with the top .009 above the deck.
    for(let j=-4;j<=4;j++)for(const side of [-1,1]){
      m.box(j%2?0xc69a62:0xd9bd84,j*.095,.211-.053*j*j/16,side*.024,.085,.025,.039);
    }
  }
  return m.mesh();
}

const gold=0xffc356,oak=0x73422a,ink=0x262339,ivory=0xffedc4;
const walls={japan:0xffe3b6,nordic:0xae6534,rome:0xffedce,gothic:0x676278,med:0xfff6da};
const trims={royal:gold,jade:0x39dca6,amethyst:0xb782fc,copper:0xe28048};
const sides=[-1,1];
function roof(m,id,c,x,y,z,r){
  if(id==='japan'){
    for(let i=0;i<4;i++){
      const w=r*(1-.18*i);
      m.drum(i===0?ink:c,x,y+i*r*.13,z,w*1.52,.032,w*1.29,4,Math.PI/4);
    }
    for(const a of sides)for(const b of sides)m.box(gold,x+a*.96*r,y+.016,z+b*.96*r,.047,.015,.024,0,a*.57);
  }else if(id==='nordic'){
    for(const a of sides){
      m.box(c,x+a*.48*r,y+.38*r,z,r*1.64,.043,2*r,0,-a*.84);
      for(const b of sides)m.box(oak,x+a*.39*r,y+.48*r,z+b*r,r*1.99,.028,.028,0,-a*.84);
    }
    m.box(gold,x,y+r*.96,z,.026,.026,2.18*r);
  }else if(id==='rome'){
    m.drum(c,x,y+.027,z,1.43*r,.085,.58*r,4,Math.PI/4);
    m.box(gold,x,y+.071,z,r*.9,.019,r*.9);
  }else if(id==='gothic'){
    m.drum(c,x,y+r*.9,z,r,1.95*r,.008,8);
    m.ball(gold,x,y+1.91*r,z,.021,.028,.021);
  }else{
    m.ball(c,x,y,z,r,.87*r,r);
    m.drum(ivory,x,y,z,r+.008,.025);
  }
}

// The classic builder owns the footprints, tower layout, shops, walls and flags.
// Each workshop supplies its own facades and rooflines within those dimensions.
function workshop(id,c,metal,ultra){
  const wall=walls[id],frame={japan:0x692923,nordic:0x502817,rome:0xc69769,gothic:0x342c46,med:0x38738a}[id];
  const jp=id==='japan',north=id==='nordic',roman=id==='rome',spire=id==='gothic';
  function house(m,x,z,w,h){
    const y=.1+h,front=z+.43*w;
    m.box(wall,x,y-h/2,z,w,h,w*.86);
    m.box(frame,x,y-.018,z,w*1.07,.029,w*.94);
    m.box(frame,x,.127,z,w*1.03,.032,w*.9);
    m.box(ink,x,.1+h*.31,front,.26*w,h*.62,.026);
    m.box(oak,x,.1+h*.29,front+.015,.19*w,h*.54,.012);
    m.box(metal,x,.1+h*.64,front+.016,w*.27,.022,.026);
    for(const s of sides){
      const post=x+s*w*.44;
      m.box(frame,post,.1+h/2,front,.022,h,.023);
      for(const a of sides){
        m.box(ink,x+s*w*.3,.1+h*.55,z+a*w*.43,w*.19,h*.43,.016);
        m.box(0xffbf50,x+s*w*.3,.1+h*.55,z+a*(w*.43+.009),w*.13,h*.32,.009);
        m.box(frame,x+s*w*.503,.1+h*.53,z+a*w*.216,.022,h*.48,.064);
        m.box(0xffbd45,x+s*(w*.5+.012),.1+h*.54,z+a*w*.216,.011,h*.32,.036);
      }
      if(jp||north){
        for(const a of sides)m.box(frame,x+s*w*.213,.1+h*.55,z+a*w*.441,.013,.91*h,.018);
        if(ultra)for(let i=-2;i<=2;i++)m.box(frame,x+s*w*.54,y-.013,z+i*w*.2,.049,.039,.018);
      }else if(roman){
        for(const a of [.21,.46]){
          m.drum(ivory,x+s*w*a,.1+h/2,front+.023,.016,h,.013,8);
          m.box(metal,x+s*w*a,y-.035,front+.023,.042,.019,.041);
        }
      }else if(spire){
        m.drum(frame,post,y-h*.35,front,.026,h*.9,.02,5);
        m.drum(metal,post,y+.028,front,.028,.086,.002,5);
      }else{
        m.box(c,x+s*w*.29,y-.108,front+.023,w*.23,.018,.05);
        m.ball(0x418156,x+s*w*.29,y-.094,front+.032,.031,.019,.022);
      }
    }
    if(jp){
      roof(m,id,c,x,y,z,w*.55);
      m.box(metal,x,y+w*.287,z,w*.62,.022,.038);
      for(const s of sides)m.box(metal,x+s*w*.286,y+w*.351,z,.023,w*.218,.029,0,-s*.55);
      for(const s of sides)m.ball(0xff8a32,x+s*w*.49,y-.06,front+.025,.023,.037,.021);
    }else if(north||spire){
      m.box(wall,x,y,z,w*.692,w*.692,w*.852,0,Math.PI/4);
      roof(m,'nordic',c,x,y,z,w*.546);
      for(const a of sides){
        m.box(frame,x,y+.16*w,z+a*w*.434,.022,.52*w,.019);
        m.box(metal,x,y+w*.21,z+a*w*.45,.05,.05,.015,0,.785);
        for(const s of sides)for(let k=1;k<=3;k++)
          m.box(spire?ink:oak,x+s*w*k*.152,y+w*(.588-k*.17),z,.026,.026,w*1.12);
      }
      if(north)for(const a of sides)m.box(metal,x,y+w*.56,z+a*w*.56,.038,.084,.055,0,0,a*.56);
    }else if(roman){
      for(const s of sides){
        m.box(c,x+.265*w*s,y+.038,z,w*.64,.039,w*1.15,0,-s*.42);
        for(let j=-3;j<=3;j++)m.box(0xd8753b,x+.265*w*s,y+.062,z+j*w*.156,w*.63,.016,.018,0,-s*.42);
      }
      m.box(gold,x,y+.127,z,.03,.024,w*1.23);
      m.box(ivory,x,y+.024,front+.044,w*1.14,.031,.047);
      m.ball(metal,x,y+.072,front+.044,.031,.031,.018);
    }else{
      m.drum(ivory,x,y+.031,z,w*.436,.086,w*.436,12);
      roof(m,id,c,x,y+.071,z,w*.432);
      m.ball(metal,x,y+.071+w*.38,z,.019,.032,.019);
      m.box(0x29667c,x,y+.018,z,w*1.08,.019,w*.958);
    }
  }
  function tower(m,x,z,h,r){
    const eave=h+.117,n=jp||north?4:spire?8:12;
    const radius=n===4?r*1.17:r;
    m.drum(wall,x,.09+h/2,z,radius,h,radius*.95,n,n===4?Math.PI/4:0,'bottom');
    for(const y of [.12,h*.5+.065,eave-.06])
      m.drum(frame,x,y,z,radius*1.05,.022,radius*1.05,n,n===4?Math.PI/4:0,'none');
    const count=n===4?4:8;
    for(let i=0;i<count;i++){
      const a=i*Math.PI*2/count,dx=Math.sin(a),dz=Math.cos(a);
      const d=n===4?.813:.925;
      function pane(col,depth,y,w,t){
        m.box(col,x+dx*depth*r,y,z+dz*depth*r,w*r,t*r,.014,a);
      }
      pane(frame,d,eave-.87*r,.54,1.06);
      pane(0xffbf54,d+.065,eave-.87*r,.29,.75);
      if(spire||ultra)pane(metal,d+.13,eave-.89*r,.069,.82);
      if(roman)m.drum(ivory,x+dx*r,.09+h/2,z+dz*r,.13*r,h,.12*r,7);
      if(north||jp)pane(frame,d,eave-1.94*r,1.79,.16);
    }
    m.drum(metal,x,eave-.032,z,1.19*r,.04,1.24*r,8);
    const tiers=jp?3:north?2:1;
    for(let i=0;i<tiers;i++){
      const y=eave+i*r*(jp?.92:1.17),w=r*(1.23-i*.19);
      if(i){
        m.box(wall,x,y-.42*r,z,w*1.41,.94*r,w*1.41);
        for(const s of sides)m.box(frame,x,y-.26*r,z+s*w*.72,w*1.37,r*.18,.012);
      }
      if(north){
        m.box(wall,x,y+.01,z,w*1.25,w*1.25,w*1.69,0,.785);
        for(const s of sides)m.box(frame,x,y+.27*w,z+s*w*.86,.024,w,.014);
      }
      if(jp||north)roof(m,id,c,x,y,z,w);
      else if(spire){
        for(let j=0;j<5;j++)m.drum(c,x,y+(.26+j*.51)*r,z,r*(1.38-j*.26),r*.55,r*(1.04-j*.257),8);
        for(const s of sides)for(const a of sides)m.drum(metal,x+s*.82*r,y+.247*r,z+a*.82*r,.24*r,1.12*r,.008,6);
      }else if(roman){
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          m.drum(ivory,x+.84*r*Math.sin(a),y+.49*r,z+.84*r*Math.cos(a),r*.14,r*1.07,r*.126,7);
        }
        m.drum(ink,x,y+.5*r,z,r*.68,r,r*.68,8);
        m.drum(gold,x,y+1.06*r,z,r*1.3,.031,r*1.25,8);
        for(let j=0;j<3;j++)m.drum(c,x,y+(1.34+j*.37)*r,z,r*(1.45-.36*j),r*.43,r*(1.04-.36*j),8);
        m.drum(gold,x,y+2.39*r,z,.4*r,.034,.34*r,8);
      }else{
        m.drum(ivory,x,y+.45*r,z,1.13*r,r,1.12*r,12);
        for(let j=0;j<10;j++){
          const a=j*Math.PI/5;
          m.box(0x2f638c,x+1.115*r*Math.sin(a),y+.45*r,z+1.115*r*Math.cos(a),.3*r,.67*r,.016,a);
        }
        m.drum(metal,x,y+r,z,1.26*r,.03,1.28*r,12);
        m.ball(c,x,y+1.1*r,z,1.23*r,1.32*r,1.23*r);
        m.drum(ivory,x,y+2.44*r,z,.23*r,.46*r,.21*r,8);
      }
    }
    m.drum(metal,x,eave+2.56*r,z,.104*r,.76*r,.05*r,7);
    m.ball(metal,x,eave+2.9*r,z,.021,.028,.021);
  }
  return {house,tower};
}

export function houseModel(id,c,b,links,trim,ultra){
  const style=Object.hasOwn(walls,id)?workshop(id,c,trims[trim]||gold,ultra):null;
  return building(c,b,links,trim,ultra,style);
}

// Preserve the rank studs, active beacon and player band on every watchtower.
export function watchModel(id,c,u){
  const tower=outpost(c,u);
  if(!Object.hasOwn(walls,id))return tower;
  const m=new Model(),y=.19+.145*u.rank;
  for(const a of sides){
    m.drum(walls[id],a*.143,y-.036,.091,.048,.137,.044,8);
    roof(m,id,c,a*.143,y+.037,.091,.061);
  }
  const extra=m.mesh();
  // Merge ornamentation into the disposable mesh. The beacon is shared.
  const g=tower.geometry;
  for(const key of ['position','normal','color']){
    const attr=g.attributes[key],other=extra.geometry.attributes[key];
    const data=new Float32Array(attr.array.length+other.array.length);
    data.set(attr.array);data.set(other.array,attr.array.length);
    g.setAttribute(key,new attr.constructor(data,3));
  }
  extra.geometry.dispose();
  return tower;
}

export function roadModel(id,c,level){
  if(!Object.hasOwn(walls,id))return classicRoad(c,level);
  const m=new Model(),jp=id==='japan',wood=id==='nordic',rome=id==='rome',dark=id==='gothic';
  const stone=walls[id],edge=jp?0x802c1c:wood?oak:dark?ink:rome?0xbb874d:0x346982;
  m.box(edge,0,.048,0,.859,.09,.187);
  m.box(c,0,.105,0,.842,.084,.14);
  const n=wood?6:4,step=.852/(2*n+1);
  for(let i=-n;i<=n;i++){
    const x=i*step,y=.158+.053*(1-(i/n)**2);
    m.box(c,x,y-.043,0,step*.977,.086,.16);
    for(const s of sides){
      m.box(i%2?stone:edge,x,.105,s*.088,step*.94,.048,.025);
      m.box(wood?oak:i%2?stone:edge,x,y-.019,s*.086,step*.94,.079,.036);
      if(wood||jp)m.ball(gold,x,y+.024,s*.083,.009,.009,.009);
      else if(level===3)m.box(i%2?ivory:stone,x,y+.005,s*.033,step*.86,.015,.022);
    }
    if(id==='med')m.box(gold,x,y+.01,0,.029,.012,.029,.785);
    if(dark&&i%2===0)m.box(ivory,x,y+.014,0,.019,.016,.094);
  }
  for(const s of sides){
    const x=s*.261;
    m.drum(rome?ivory:edge,x,.254,-.08,.026,.213,.022,8);
    m.box(c,x,.294,-.08,.084,.092,.036);
    m.box(gold,x,.294,-.057,.036,.036,.012,0,.785);
    if(jp){
      m.drum(edge,x,.25,.08,.014,.22);
      m.box(0xc24c28,x,.325,0,.029,.027,.204);
      m.box(ink,x,.368,0,.044,.028,.218);
    }else if(dark)m.drum(gold,x,.363,-.08,.051,.092,.004,5);
    else{
      m.drum(gold,x,.347,-.08,.049,.016,.05,8);
      m.ball(wood?ivory:gold,x,.37,-.08,.025,.028,.025);
    }
  }
  return m.mesh();
}

// Share the existing hull, wake, animated sail coordinates and shipping clearance.
export function shipModel(id,c,trim){
  if(!Object.hasOwn(walls,id))return vessel(c,false,trim);
  const accent=trims[trim]||gold;
  const north=id==='nordic',jp=id==='japan',roman=id==='rome',lateen=id==='med',dark=id==='gothic';
  function hull(m){
    for(const s of sides){
      for(let j=-3;j<=3;j++){
        const x=.059*j,z=s*(.127-.58*x*x-.094*x);
        if(north){
          m.ball(j%2?c:ink,x,.138,z,.033,.036,.016);
          m.ball(accent,x,.138,z+s*.013,.016,.017,.007);
        }else if(roman)m.box(ivory,x,.075,s*.154,.012,.014,.191,.25,0,s*.36);
        else m.box(j%2?accent:ivory,x,.121,z,.031,.026,.014);
      }
      if(north){
        m.box(oak,s*.31,.228,0,.041,.2,.047,0,-s*.32);
        m.box(accent,s*.35,.326,0,.079,.041,.045,0,s*.29);
      }
    }
    if(jp||dark){
      m.box(walls[id],-.268,.302,0,.108,.09,.142);
      for(const s of sides)m.box(ink,-.268,.303,s*.073,.061,.039,.011);
      roof(m,id,c,-.268,.35,0,.081);
    }
    if(lateen)m.box(0x247e99,-.251,.263,0,.125,.027,.18);
  }
  function sail(m,w,h,small){
    // Stitch the fabric along its curve so decoration moves with both faces.
    const width=lateen?w*.55:w+.045;
    m.box(accent,lateen?w*.21:0,.18+h,0,width,.021,.024);
    if(lateen)m.box(oak,w*.21,.18+h*.5,0,.017,Math.hypot(h,w*.42),.02,0,-Math.atan2(w*.42,h));
    for(let i=0;i<10;i++){
      const a=(i+.5)/10,y=.18+a*h,z=.06*Math.sin(a*Math.PI);
      const span=w*(lateen?1-.88*a:1-.18*a),x=lateen?w*.42*a:0,pitch=.53*Math.cos(a*Math.PI);
      if(north){
        for(let j=-2;j<=2;j++)m.box(j%2?ivory:c,j*span*.2,y,z,span*.205,h*.117,.018,0,0,pitch);
      }else{
        m.box(i<2||i===9?c:dark?ink:ivory,x,y,z,span,h*.115,.018,0,0,pitch);
        if(jp&&i%2)m.box(oak,x,y,z,span+.019,.009,.026,0,0,pitch);
        for(const s of sides){
          m.box(accent,x+s*span*.466,y,z,.012,h*.116,.022,0,0,pitch);
          if(i>=3&&i<=6){
            const k=Math.abs(i-4.5);
            const size=jp?Math.sqrt(4-k*k)*.23:dark?(k<1?.46:.16):roman?.51-.21*k:.48;
            m.box(lateen?0x1f8093:c,x,y,z+s*.017,span*size,h*.112,.012,0,0,pitch);
          }
        }
      }
    }
    if(!small&&!jp)for(const s of sides)m.box(accent,lateen?w*.19:0,.18+.5*h,.06+s*.028,.047,.047,.012,0,.785);
  }
  return vessel(c,false,trim,{hull,sail});
}
