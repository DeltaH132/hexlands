import * as G from './three.js';

// Each miniature is one draw call. Coordinates are x, elevation, board y.
const cube = new G.BoxGeometry(), rock = new G.DodecahedronGeometry(),
  orb = new G.SphereGeometry(1, 8, 5), cylinders = new Map();
const material = new G.MeshLambertMaterial({vertexColors:true, side:G.DoubleSide, flatShading:true});
const point = new G.Vector3(), transform = new G.Matrix4(), tint = new G.Color();
const tau = 2*Math.PI;
export class Model {
  xyz = []; rgb = [];
  props = [];
  // Keep each miniature rigid when clearing terrain for a new piece.
  prop(start,x,y,z,scale=1){
    if(scale!==1)for(let i=start;i<this.xyz.length;i+=3){
      this.xyz[i]=x+(this.xyz[i]-x)*scale;
      this.xyz[i+1]=y+(this.xyz[i+1]-y)*scale;
      this.xyz[i+2]=z+(this.xyz[i+2]-z)*scale;
    }
    this.props.push({start:start/3,end:this.xyz.length/3,x,z});
  }
  add(geo, color, x,y,z, w,h,d, yaw=0, roll=0, pitch=0) {
    transform.makeRotationFromEuler(new G.Euler(pitch,yaw,roll,'YXZ'));
    transform.scale(point.set(w,h,d)).setPosition(x,y,z);
    const start=this.xyz.length;
    const p=geo.attributes.position, index=geo.index;
    tint.set(color);
    for(let i=0;i<(index||p).count;i++){
      point.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(transform);
      this.xyz.push(point.x,point.y,point.z);
      this.rgb.push(tint.r,tint.g,tint.b);
    }
    if(this.rigid)this.prop(start,x,y,z);
  }
  box(c,...args){this.add(cube,c,...args)}
  stone(c,...args){this.add(rock,c,...args)}
  ball(c,...args){this.add(orb,c,...args)}
  drum(c,x,y,z,r,h,top=r,n=12,yaw=0,caps='both'){
    const k=n+'/'+(top/r).toFixed(4)+'/'+caps;
    if(!cylinders.has(k)){
      const geo=new G.CylinderGeometry(top/r,1,1,n);
      // Model.add copies the index, so omit buried caps before batching.
      if(caps!=='both')geo.setIndex(geo.groups.flatMap(({materialIndex,start,count})=>
        materialIndex===0||caps===(materialIndex===1?'top':'bottom')?
          Array.from(geo.index.array.subarray(start,start+count)):[]));
      cylinders.set(k,geo);
    }
    this.add(cylinders.get(k),c,x,y,z,r,h,r,yaw);
  }
  beam(c,a,b,width,height=width){
    this.box(c,(a.x+b.x)/2,height/2,(a.y+b.y)/2,
      Math.hypot(a.x-b.x,a.y-b.y),height,width,Math.atan2(a.y-b.y,b.x-a.x));
  }
  mesh(){
    const geo=new G.BufferGeometry();
    geo.setAttribute('position',new G.Float32BufferAttribute(this.xyz,3));
    geo.setAttribute('color',new G.Float32BufferAttribute(this.rgb,3));
    geo.computeVertexNormals();
    const mesh=new G.Mesh(geo,material);
    mesh.castShadow=mesh.receiveShadow=true;
    return mesh;
  }
}

const brass=0xfdbd49, ink=0x282434, timber=0x663820, cream=0xffedc3, slate=0x414665;
export function pennant(m,c,x=0,y=0,z=0){
  m.drum(timber,x,y+.14,z,.013,.3);
  m.ball(brass,x,y+.3,z,.025,.025,.025);
  m.box(c,x+.089,y+.222,z,.18,.11,.019,0,-.08);
  m.box(c,x+.18,y+.21,z-.018,.056,.1,.02,.65,-.1);
}
const accents={jade:0x15bb96,royal:brass,amethyst:0x9654cf,copper:0xd26a39};
const stripes={jade:0x6ed2b6,royal:0xffcf63,amethyst:0xcb9af5,copper:0xf19862};

export function building(c,b,growth=0,trim='classic',ultra=false,style=null){
  const m=new Model(), city=b.type==='city', castle=b.metro, r=castle ? .34 : city ? .29 : .238;
  const rim=c==='#fff9df'?r+.025:r;
  m.drum(ink,0,.047,0,rim,.094,rim,8,Math.PI/8);
  m.drum(c,0,.107,0,r,.054,r*.94,8,Math.PI/8,'top');
  function house(x,z,w,h){
    if(style)return style.house(m,x,z,w,h);
    m.box(cream,x,.1+h/2,z,w,h,w*.86);
    m.box(timber,x,.1+h*.85,z,w*1.02,.017,w*.89);
    m.box(0xe5ba80,x,.1+h,z,w*.72,w*.59,w*.715,0,Math.PI/4);
    m.box(0x4e3026,x,.1+h+.033,z+w*.405,.028,w*.29,.02);
    m.box(0x6b3223,x,.1+h+w*.39,z,.037,.036,w*1.13);
    for(const s of [-1,1]){
      m.box(c,x+s*w*.275,.1+h+w*.18,z,w*.72,.05,w*1.08,0,-s*.64);
      for(let k=1;k<4;k++){
        m.box(c,x+s*w*.15*k,.12+h+w*(.39-.11*k),z,w*.204,.016,w*1.139,0,-s*.62);
      }
      m.box(timber,x+s*w*.45,.1+h/2,z+w*.43,.025,h,.02);
      m.box(0xffad32,x+s*w*.31,.12+h*.56,z+w*.44,.038,.065,.018);
    }
    m.box(timber,x,.1+h*.31,z+w*.44,w*.28,h*.62,.02);
    if(ultra){
      // Cross timbers and deep eaves leave the player's roof colour visible.
      for(const side of [-1,1]){
        m.box(0x452a1e,x+side*.17*w,.1+h*.51,z+w*.447,.014,h,.018);
        m.box(0x452a1e,x+side*.32*w,.1+h*.235,z+w*.45,.012,h*.48,.02,0,-side*.61);
        m.box(0xffbd42,x+side*w*.46,.1+h*.6,z,.035,h*.26,w*.27);
        for(let j=-2;j<=2;j++)m.box(0x693526,x+side*w*.57,.1+h-.011,z+j*w*.2,.06,.036,.023);
      }
      m.box(0x533222,x,.1+h*.4,z+w*.445,w,.018,.021);
      m.box(0xffbe40,x,.1+h+.055,z+w*.424,.055,.055,.022,0,.785);
    }
    m.box(0x935342,x+w*.29,.1+h+w*.32,z-w*.22,.055,.14,.06);
    m.box(cream,x+w*.29,.17+h+w*.32,z-w*.22,.069,.028,.072);
  }
  function tower(x,z,h,r,roof){
    if(style)return style.tower(m,x,z,h,r);
    m.drum(0xc49d74,x,h/2+.09,z,r,h,r*.85,8,0,'bottom');
    m.drum(brass,x,h+.08,z,r*1.06,.052,r*1.1,8);
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      m.box(0xffad32,x+r*.88*Math.sin(a),h-.015,z+r*.88*Math.cos(a),r*.38,.087,.019,a);
    }
    m.drum(0x653924,x,h+.124,z,r*1.38,.023,r*1.38,10);
    for(let i=0;i<4;i++){
      const R=r*(1.48-.345*i);
      m.drum(roof,x,h+.124+r*(.36+i*.69),z,R,r*.728,Math.max(.001,R-r*.508),10);
    }
    m.drum(brass,x,h+.15+r*2.84,z,.018,.094,.008,7);
    for(const y of [h*.5+.05,h+.042])m.drum(0xc2935b,x,y,z,r*1.018,.017,r,10);
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      m.box(0xffe3a1,x+Math.sin(a)*r,h+.109,z+Math.cos(a)*r,.038,.058,.031,a);
    }
    m.ball(brass,x,h+.134+r*2.8,z,.027,.032,.027);
  }
  if(castle){
    const jewel={trade:0xffbc23,politics:0x3677ec,science:0x289461}[String(castle).toLowerCase()]||brass;
    tower(0,-.05,.61,.14,c);
    m.box(jewel,0,.434,.083,.161,.278,.024);
    m.box(brass,0,.448,.101,.076,.076,.02,0,Math.PI/4);
    m.box(0x5e3a22,0,.115,.302,.112,.115,.132);
    for(const s of [-1,1]){
      tower(.18*s,-.14,.39,.088,c);
      tower(.18*s,.13,.31,.083,c);
    }
    m.box(cream,0,.207,.17,.23,.233,.13);
    for(const s of [-1,1]){
      m.box(c,s*.075,.265,.26,.032,.11,.023);
      m.box(brass,s*.075,.273,.275,.026,.028,.011,0,.785);
    }
    m.box(ink,0,.197,.24,.096,.154,.02);
    m.box(jewel,0,.322,.245,.078,.078,.02,0,.785);
    pennant(m,c,0,1.104,-.05);
  }else if(city){
    house(.055,.055,.265,.24);
    tower(-.104,-.096,.38,.117,c);
    pennant(m,c,-.104,.71,-.096);
  }else {
    house(.034,.022,.316,.22);
    house(-.132,-.102,.146,.154);
  }
  if(city){
    for(const side of [-1,1]){
      m.drum(0xc99753,side*.16,.161,.199,.017,.116,.013,6);
      m.ball(0xffdd58,side*.16,.225,.199,.033,.041,.033);
    }
    if(castle){
      for(let k=0;k<16;k++){
        const a=k*Math.PI/8;
        if(k===0)continue;
        m.box(0xdec99e,.29*Math.sin(a),.157,.29*Math.cos(a),.119,.157,.05,a);
        m.box(cream,.29*Math.sin(a),.25,.29*Math.cos(a),.055,.057,.055,a);
      }
      for(const t of [-1,1])pennant(m,c,t*.18,.672,-.14);
    }
  }
  // A roadside stall and a lit gate grow with the owner's local network.
  const accent=accents[trim]??c;
  if(growth){
    const z=r+.026;
    for(const side of [-1,1]){
      m.drum(timber,.095*side,.098,z,.012,.196);
      m.ball(0xffb42e,.095*side,.207,z,.028,.045,.027);
    }
    if(growth>1||city){
      m.box(0xa36835,0,.052,z,.175,.101,.074);
      for(let j=-2;j<=2;j++)m.box(j%2?cream:accent,j*.043,.18,z,.044,.023,.142,0,0,.22);
    }
    if(growth>=3){
      m.drum(0x7a5942,-r,.084,.103,.059,.163);
      m.drum(brass,-r,.112,.103,.061,.021);
      m.box(0xb97747,-r,.05,-.012,.106,.099,.1);
    }
  }
  if(trim!=='classic'){
    m.drum(accent,0,.092,0,r+.018,.028,r+.018,12);
    pennant(m,accent,-r*.74,city ? .36 : .25,0);
  }
  if(ultra){
    if(!city){
      pennant(m,c,-.145,.32,-.09);
      m.drum(0x87522c,-.145,.28,-.09,.019,.21);
    }else if(!castle){
      tower(.15,-.14,.274,.075,c);
      tower(-.192,.119,.231,.065,c);
    }else{
      for(const side of [-1,1])tower(side*.244,-.052,.506,.074,c);
    }
    for(let j=0;j<14;j++){
      const t=j*tau/14;
      m.box(0xab8662,Math.cos(t)*r,.073,Math.sin(t)*r,.045,.077,r*.41,-t);
    }
  }
  if(b.wall)addWall(m,r);
  return m.mesh();
}

export function wallPreview(metro){
  const m=new Model();
  addWall(m,metro ? .34 : .29);
  return m.mesh();
}

function addWall(m,r){
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=Math.sin(a)*(r+.006),z=Math.cos(a)*(r+.006);
    m.box(0xa39988,x,.128,z,.178,.172,.057,a);
    m.box(cream,x,.226,z,.09,.06,.063,a);
  }
}

export function vessel(c,pirate=false,trim='classic',style=null){
  const m=new Model(), s=pirate?1.45:1.17;
  // Planked hull with raised stern, gilded rubbing strakes and a tapered bow.
  for(let i=0;i<13;i++){
    const x=(i-6)*.05, width=.244*Math.pow(1-.9*(x/.31)**2,.56)*(1-.72*x);
    const y=.05+.44*x*x;
    m.box(i%2?0x61331f:0x743c1e,x,y,0,.052,.131,width);
    m.box(brass,x,y+.046,0,.052,.021,width+.016);
    m.box(pirate?ink:c,x,y+.075,0,.052,.042,width+.024);
    m.box(0xd8a86b,x,y+.104,0,.052,.018,width+.036);
    if(i%2)for(const side of [-1,1])m.box(0x141320,x,y+.013,side*width*.5,.032,.033,.009);
  }
  m.box(timber,-.255,.202,0,.125,.096,.193);
  m.box(brass,-.255,.257,0,.141,.018,.222);
  m.box(timber,.313,.206,0,.211,.026,.037,0,.47);
  for(const side of [-1,1])m.box(0xffbd40,-.272,.229,side*.107,.056,.034,.018);
  for(const side of [-1,1]){
    for(let i=0;i<13;i++){
      const t=i/12;
      const z=side*(.075+.19*Math.pow(t,.65));
      m.stone(i%3?0x88c7ce:0xdcffff,-.39-.42*t,-.036,z,.056,.012,.011+.011*t,side*.27);
    }
  }
  style?.hull(m);
  const sails=new Model(),cloth=[];
  for(const [x,w,h] of [[-.072,.373,.472],[.19,.203,.31]]){
    m.drum(timber,x,.21+h/2,0,.016,h+.17);
    if(style)style.sail(sails,w,h,x>0);
    else{
      sails.box(brass,0,.18+h,0,w+.045,.023,.025);
      for(let j=0;j<9;j++){
        const a=(j+.5)/9;
        sails.box(pirate?(j===0||j===8?0xc73928:c):(j<2||j===8?c:j%2?(stripes[trim]??cream):cream),0,.18+a*h,.06*Math.sin(a*Math.PI),
          w*(1-.18*a),h/8,.018,0,0,.55*Math.cos(a*Math.PI));
      }
      if(!pirate){
        for(const side of [-1,1]){
          sails.box(c,0,.2+.49*h,.06+.016*side,w*.336,h*.27,.018,0,.785);
          sails.box(brass,0,.2+.49*h,.06+.03*side,w*.114,h*.108,.014,0,.785);
        }
      }
      if(pirate){
        sails.ball(cream,0,.2+h/2,.079,.047,.048,.018);
        for(const sign of [-1,1])sails.ball(ink,sign*.02,.206+h/2,.095,.011,.013,.007);
      }
    }
    cloth.push([m.xyz.length/3,sails.xyz.length/3]);
    // Set the canvas across the hull so even a northbound ship shows its colours.
    for(let i=0;i<sails.xyz.length;i+=3){
      const [u,v,w]=sails.xyz.slice(i,i+3);
      m.xyz.push(x+.866*u+.5*w,v,-.5*u+.866*w);
      m.rgb.push(sails.rgb[i],sails.rgb[i+1],sails.rgb[i+2]);
    }
    sails.xyz.length=sails.rgb.length=0;
  }
  pennant(m,pirate?0xde3933:(stripes[trim]??c),-.072,.51,0);
  const obj=m.mesh();obj.userData.cloth=cloth;obj.scale.setScalar(s);return obj;
}
export function figure(c,unit){
  const m=new Model(), knight=!!unit, metal=unit?.active?brass:0x9faabe;
  m.drum(ink,0,.042,0,.196,.084,.18);
  m.drum(knight?c:0x514557,0,.174,0,.173,.225,.084);
  m.ball(knight?metal:ink,0,.351,0,.144,.159,.134);
  m.box(0x151420,0,.357,.121,.18,.046,.043);
  if(knight){
    m.drum(metal,0,.4,0,.158,.043,.138);
    m.ball(c,0,.512,-.044,.042,.085,.126);
    m.box(c,0,.193,.157,.224,.194,.058);
    for(let i=0;i<unit.rank;i++)m.box(cream,(i-(unit.rank-1)/2)*.057,.2,.19,.03,.108,.013);
    if(unit.active)m.drum(brass,0,.06,0,.21,.038);
  }else{
    m.drum(0x392f43,0,.48,0,.139,.186,.016,8);
    m.ball(0xbb8a47,.12,.146,.091,.089,.119,.085);
    for(const s of [-1,1])m.ball(brass,s*.045,.356,.145,.018,.014,.009);
  }
  return m.mesh();
}
export function merchant(c){
  const m=new Model();
  m.drum(c,0,.054,0,.17,.108);
  for(let i=0;i<3;i++) m.drum(brass,0,.13+i*.046,0,.126,.04);
  m.stone(0x52ecac,0,.282,0,.101,.122,.098);
  return m.mesh();
}

// Deform only the sewn panels, leaving mast, deck and hull rigid.
export function billow(o,time){
  if(!o.visible||!o.userData.cloth)return;
  const pos=o.geometry.attributes.position;
  const original=o.userData.rest??=pos.array.slice();
  for(const [start,n] of o.userData.cloth)for(let i=start;i<start+n;i++){
    const x=original[i*3],y=original[i*3+1],z=original[i*3+2];
    const gust=Math.sin(time*3.2+y*9+o.position.x+x*6)*.022+.013*Math.cos(time*1.4);
    pos.setX(i,x+gust*.5);pos.setZ(i,z+gust*.866);
  }
  pos.needsUpdate=true;
}

const wheel=new G.CylinderGeometry(1,1,1,10);
// The caravan faces local +X. Keep the horse and lamp in the same draw call.
export function caravan(level,waiting){
  const m=new Model(), spokes=[], wood=0x59372c, hide=0x453338, black=0x171522;
  m.box(wood,-.145,.145,0,.43,.102,.278);
  m.box(ink,-.19,.235,0,.35,.104,.285);
  m.ball(0x393447,-.19,.273,0,.223,.175,.167);
  for(const s of [-1,1]){
    m.box(wood,.135,.147,s*.076,.32,.023,.018);
    for(const x of [-.287,-.026]){
      m.add(wheel,black,x,.102,s*.156,.104,.043,.104,0,0,Math.PI/2);
      m.add(wheel,0x926040,x,.102,s*.181,.074,.012,.074,0,0,Math.PI/2);
      if(level>=2){
        const start=m.xyz.length/3;
        for(let j=0;j<4;j++)m.box(wood,x,.102,s*.19,.146,.014,.009,0,j*Math.PI/4);
        spokes.push({start,end:m.xyz.length/3,x});
      }
      if(level)m.ball(brass,x,.102,s*.195,.023,.023,.014);
    }
    if(level){
      m.box(0xa1653c,-.15,.189,s*.145,.42,.021,.019);
      for(let i=0;i<5;i++)m.box(ink,-.33+i*.07,.238,s*.143,.066,.061+.016*(i%3),.02,0,.12);
    }
    if(level>=2)for(const x of [-.29,-.11]){
      m.box(wood,x,.236,s*.154,.021,.111,.015);
      m.box(0x976445,x,.353,s*.089,.022,.022,.217,0,0,s*.82);
    }
  }
  // Hood, shadowed face and scarf.
  m.drum(black,.024,.251,0,.084,.122,.042,7);
  m.stone(ink,.029,.348,0,.083,.096,.079);
  m.box(black,.093,.343,0,.028,.066,.097);
  m.drum(0x992d2b,.04,.302,0,.068,.029);
  if(level>=2)for(const s of [-1,1])m.box(brass,.109,.355,s*.022,.008,.01,.016);
  const lamp=m.rgb.length/3;
  m.box(0xffad38,.027,.236,.151,.049,.07,.043);
  const horse=m.xyz.length/3;
  m.stone(hide,.233,.154,0,.147,.084,.083);
  for(const s of [-1,1])for(const x of [.158,.306])
    m.box(black,x,.074,s*.043,.036,.146,.032,0,s*.13);
  if(level)m.box(0xad784a,.214,.189,0,.028,.092,.156);
  const neck=m.xyz.length/3;
  m.stone(hide,.316,.238,0,.066,.128,.074,0,-.34);
  m.stone(black,.296,.276,0,.046,.116,.051,0,-.49);
  m.stone(hide,.381,.303,0,.098,.064,.062,0,-.55);
  for(const s of [-1,1]){
    m.drum(black,.345,.367,s*.034,.021,.067,.002,5);
    if(level)m.box(0xd29a54,.385,.317,s*.055,.014,.014,.01);
    if(level>=2)m.box(wood,.24,.263,s*.064,.296,.009,.009,0,.17);
  }
  const mesh=m.mesh(),{position,color}=mesh.geometry.attributes;
  mesh.userData.roll=distance=>{
    const angle=distance/.104,c=Math.cos(angle),s=Math.sin(angle);
    for(const wheel of spokes)for(let i=wheel.start;i<wheel.end;i++){
      const x=m.xyz[i*3]-wheel.x,y=m.xyz[i*3+1]-.102;
      position.setXY(i,wheel.x+c*x+s*y,.102+c*y-s*x);
    }
    position.needsUpdate=true;
  };
  mesh.userData.trot=(time,moving)=>{
    const rise=moving ? .031*Math.abs(Math.sin(time*.017)):0;
    const nod=moving ? .018*Math.sin(time*.034):.014*Math.sin(time*.0026);
    for(let i=horse;i<position.count;i++)position.setY(i,m.xyz[i*3+1]+rise+(i>=neck?nod:0));
    position.needsUpdate=true;
    if(level>=3&&!waiting){
      const light=1.72+.29*Math.sin(time*.011)+.23*Math.sin(time*.027);
      for(let i=lamp;i<horse;i++)color.setXYZ(i,light,.41*light,.042);
      color.needsUpdate=true;
    }
  };
  return mesh;
}
