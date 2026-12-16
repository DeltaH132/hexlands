import {Model,building,vessel,pennant} from './models.js';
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
      m.box(k%2?0xf6dba3:0xbe9357,k*.095,hot-.012,s*.087,.09,.087,.038);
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
    for(const a of sides)for(const b of sides)m.box(gold,x+a*r,y+.023,z+b*r,.058,.019,.028,0,a*.57);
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

export function houseModel(id,c,b,links,trim,ultra){
  if(!Object.hasOwn(walls,id))return building(c,b,links,trim,ultra);
  const m=new Model(),city=b.type==='city',metro=b.metro,wall=walls[id];
  const r=metro?.345:city?.29:.235,accent=trims[trim]||gold;
  m.drum(ink,0,.045,0,r,.09,r,8);
  m.drum(c,0,.105,0,r,.055,r*.97,8,0,'top');
  m.drum(accent,0,.14,0,r*.97,.018,r*.91,8,0,'top');
  function tower(x,z,w,h,main=false){
    const y=.145+h;
    m.box(wall,x,.145+h/2,z,w*1.64,h,w*1.64);
    m.box(ink,x,.155+h*.32,z+w*.83,w*.48,h*.69,.013);
    for(const a of sides){
      m.box(id==='rome'?ivory:oak,x+a*w*.74,.143+h/2,z+w*.85,.022,h,.022);
      m.box(ink,x+a*w*.835,.15+h*.59,z,.012,h*.43,w*.46);
      m.box(0xffba4a,x+a*w*.85,.15+h*.59,z,.013,h*.36,w*.18);
    }
    if(id==='rome'){
      for(let i=-2;i<=2;i++){
        m.drum(ivory,x+i*w*.39,.145+h/2,z+w,.016,h,.013,8);
        m.box(gold,x+i*w*.39,y-.023,z+w,.038,.02,.038);
      }
    }
    if(id==='gothic')for(const a of sides)for(const d of sides)
      m.drum(ink,x+a*w*.78,y-.017,z+d*w*.78,.027,.111,.013,5);
    m.box(accent,x,y-.01,z,w*1.84,.022,w*1.84);
    roof(m,id,c,x,y,z,w*1.08);
    if(main&&id==='japan'&&city)for(let j=1;j<=(metro?2:1);j++){
      m.box(wall,x,y+j*.117-.058,z,w*1.23,.116,w*1.23);
      roof(m,id,c,x,y+j*.117,z,w*(1.03-.14*j));
    }
    if(main&&id==='rome'&&metro)m.ball(c,x,y+.078,z,.113,.101,.113);
  }
  tower(0,city?-.055:0,city?.147:.139,metro?.331:city?.25:.162,true);
  if(city)for(const a of sides)tower(a*(metro?.206:.16),.09,metro?.092:.074,metro?.22:.136);
  if(b.wall||metro)for(let j=0;j<12;j++){
    const a=j*Math.PI/6;
    if(j)m.box(wall,Math.sin(a)*r,.186,Math.cos(a)*r,r*.54,.109,.04,a);
    if(j)m.box(accent,Math.sin(a)*r,.249,Math.cos(a)*r,.064,.024,.046,a);
  }
  if(metro)m.ball(({Trade:0xffb72f,Politics:0x3a71e3,Science:0x25c991})[metro]||gold,0,.27,r,.049,.059,.039);
  pennant(m,c,-r*.75,metro?.46:city?.336:.191,-.07);
  return m.mesh();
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
  const m=new Model(),count={japan:7,nordic:13,rome:9,gothic:11,med:15}[id];
  const step=.85/count;
  m.box(ink,0,.054,0,.86,.102,.18);
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*step,y=.135+(id==='japan'?.079:.027)*Math.cos(x*3.65);
    m.box(c,x,y/2,0,step*.96,y,.193);
    for(const side of sides){
      m.box(i%2?walls[id]:id==='nordic'?oak:ivory,x,y,side*.081,step*.91,.038,.042);
      if(id==='med')m.box(gold,x,y,.025*side,.024,.015,.024,.785);
      if(id==='nordic')m.ball(gold,x,y+.02,side*.081,.009,.01,.009);
    }
  }
  for(const s of sides){
    const x=.312*s;
    if(id==='japan'){
      for(const a of sides)m.drum(0x972e18,x,.192,a*.106,.016,.28);
      m.box(0xc04026,x,.309,0,.034,.033,.298);
      m.box(ink,x,.348,0,.053,.036,.327);
    }else if(id==='gothic'){
      for(const a of sides)m.drum(ink,x,.185,a*.09,.044,.204,.006,5);
    }else if(id==='rome'){
      m.drum(ivory,x,.194,-.086,.029,.181);
      m.ball(gold,x,.285,-.086,.034,.032,.034);
    }
  }
  return m.mesh();
}

export function shipModel(id,c,trim){
  if(!Object.hasOwn(walls,id))return vessel(c,false,trim);
  const m=new Model(),accent=trims[trim]||gold;
  const narrow=id==='rome'||id==='nordic',beam=narrow?.165:.227;
  for(let j=-6;j<=6;j++){
    const x=j*.05,d=beam*(1-.018*j*j),y=.051+(narrow?.0021:.0012)*j*j;
    m.box(j%2?oak:0x54281c,x,y,0,.052,.121,d);
    m.box(c,x,y+.07,0,.052,.056,d+.021);
    m.box(accent,x,y+.107,0,.052,.015,d+.026);
    if(Math.abs(j)<5)for(const a of sides){
      if(id==='rome')m.box(ivory,x,.082,a*.133,.012,.015,.174,.28,0,a*.33);
      if(id==='nordic'&&j%2===0)m.ball(j%4?c:gold,x,.141,a*d*.59,.041,.044,.017);
      if(id==='gothic')m.box(ink,x,.102,a*d*.54,.029,.029,.015);
    }
  }
  if(id==='nordic'){
    for(const s of sides)m.box(oak,s*.311,.22,0,.042,.206,.055,0,-s*.25);
    m.box(gold,.34,.31,0,.089,.051,.049);
    m.ball(ink,.35,.321,.024,.01,.01,.01);
  }else if(id==='rome')m.box(gold,.34,.103,0,.11,.034,.04);
  else{
    m.box(walls[id],-.235,.215,0,.136,.123,.174);
    roof(m,id,c,-.235,.271,0,.098);
  }
  const cloth=[];
  function sail(x,w,h,base){
    m.drum(oak,x,base+h/2-.028,0,.013,h+.15);
    const start=m.xyz.length/3;
    for(let i=0;i<10;i++){
      const f=(i+.5)/10,y=base+f*h;
      const width=id==='med'?w*(1-f):w*(1-.16*f);
      const off=id==='med'?w*f*.5:0;
      const shade=id==='gothic'?ink:ivory;
      for(let j=-2;j<=2;j++){
        const u=off+j*width/5;
        const stripe=id==='nordic'?j%2===0:id==='japan'?i%3!==0:id==='med'?j<1:i<2||i===9||Math.abs(j)+Math.abs(i-5)<2;
        m.box(stripe?c:shade,x+u*.866,y,.052*Math.sin(f*Math.PI)-u*.5,width*.21,h*.105,.014,.524);
      }
    }
    cloth.push([start,m.xyz.length/3-start]);
    m.box(accent,x,base+h+.012,0,id==='med'?.048:w,.018,.022,.524);
  }
  sail(narrow?0:.028,narrow?.43:.35,id==='gothic'?.464:.39,.211);
  if(id==='japan'||id==='gothic')sail(.222,.158,.227,.224);
  m.box(c,.079,.665,0,.147,.063,.02,0,-.1);
  const ship=m.mesh();
  ship.userData.cloth=cloth;
  return ship;
}
