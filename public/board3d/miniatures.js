// Ultra scenery is batched into the terrain. All detail is seeded by tile,
// independent of game RNG and the order in which the board is redrawn.
import * as G from './three.js';
import {Model} from './models.js';
const {cos,sin,abs,min,max,hypot,PI}=Math;
const tau=2*PI, paint=new G.Color();
function tri(m,a,b,c,color,k=1){
  m.xyz.push(...a,...b,...c);
  paint.set(color).multiplyScalar(k);
  for(let i=0;i<3;i++)m.rgb.push(paint.r,paint.g,paint.b);
}
function quad(m,a,b,c,d,col,k=1){
  tri(m,a,b,c,col,k);tri(m,a,c,d,col,k);
}
export function fir(m,x,y,z,h,seed){
  const shades=[[0x092d28,0x125239,0x327235,0x78a43b],[0x0b2828,0x164737,0x256447,0x579658],[0x172b18,0x335325,0x54752b,0x98a739]][seed%3];
  m.drum(0x573221,x,y+h*.19,z,.038*h,h*.39,.023*h,5);
  for(let j=0;j<6;j++){
    const a=j*1.75+seed,r=h*(.239-.027*j),base=y+h*(.16+j*.124);
    const tip=[x,base+h*(.36-.012*j),z];
    for(let i=0;i<8;i++){
      const t=a+i*tau/8,v=t+tau/16,u=t+tau/8;
      const mid=[x+r*1.1*cos(v),base-.029*h*(1+sin(t*4)),z+r*1.1*sin(v)];
      const edge=b=>[x+.64*r*cos(b),base+.045*h,z+.64*r*sin(b)];
      const tint=shades[Math.floor(j*.6)];
      tri(m,edge(t),tip,mid,tint,.92+.26*cos(v));
      tri(m,mid,tip,edge(u),tint,.68+.21*cos(v));
    }
  }
}
function fence(m,x,z,a,n,ground){
  for(let i=0;i<n;i++){
    const start=m.xyz.length,X=x+.132*i*cos(a),Z=z+.132*i*sin(a),Y=ground(X,Z);
    m.box(0x583222,X,Y+.078,Z,.025,.166,.027,-a);
    if(i<n-1)for(const dy of [.055,.113])
      m.box(0xa5693c,X+.066*cos(a),Y+dy,Z+.066*sin(a),.148,.022,.018,-a,Math.atan2(ground(X+.132*cos(a),Z+.132*sin(a))-Y,.132));
    m.prop(start,X,Y,Z);
  }
}
export function wildwood(m,x,z,ground,rand,kind,phase){
  const count=27+kind*5;
  for(let i=0;i<count;i++){
    const a=i*2.399+phase,r=.17+.55*Math.sqrt((i+.5)/count);
    const u=r*cos(a),v=r*sin(a);
    if(v>.27&&abs(u-.14)<.16)continue;
    const start=m.xyz.length,y=ground(u,v),h=(.38+.38*rand())*(1-.56*v);
    if(kind%2&&i%3===0){
      m.drum(0x593327,x+u,y+h*.21,z+v,.031,h*.48,.023,6);
      m.stone(kind===1?0x76a43e:0x487429,x+u,y+h*.61,z+v,.155,h*.29,.147,a);
    }else fir(m,x+u,y-.02,z+v,h,i+kind);
    m.prop(start,x+u,y,z+v,min(.86,.46/h));
  }
  m=m.built;
  for(let j=0;j<6;j++){
    const start=m.xyz.length,p=x+.3+.032*(j%3),q=z+.43+.072*(j%3),y=ground(p-x,q-z)+.04+.071*Math.floor(j/3);
    m.box(0x57321e,p,y,q,.28,.068,.064,.28);
    m.box(0xd19b55,p+.13,y,q-.037,.03,.056,.055,.28);
    m.prop(start,p,y,q);
  }
}
export function grain(m,x,z,height,rand,phase,a,mx,mill){
  // Bent rows, broken into sunlit heads and shadowed stalks.
  for(let row=-15;row<=15;row++){
    const path=(j,off)=>{
      const v=j*.084,u=row*.048+.09*sin(2.8*v+phase)+off;
      const X=u*cos(a)+v*sin(a),Z=v*cos(a)-u*sin(a);
      return [X,Z];
    };
    const point=(j,w,h)=>{
      const [u,v]=path(j,w);
      return [x+u,height(u,v)+h,z+v];
    };
    for(let j=-10;j<10;j++){
      const [u,v]=path(j+.5,0);
      if(max(abs(u),.5*abs(u)+.866*abs(v))>.733||hypot(u-mx,v+.403)<.225)continue;
      const y=.085+.02*rand()+.009*cos(row);
      const l=point(j,-.019,y),r=point(j,.019,y),L=point(j+1,-.019,y),R=point(j+1,.019,y);
      quad(m,l,L,R,r,row%5===0?0xd38714:0xf9b82e,.82+.28*rand());
      quad(m,l,point(j,-.019,0),point(j+1,-.019,0),L,0xb45d0c);
      quad(m,r,R,point(j+1,.019,0),point(j,.019,0),0xc57616);
      for(let k=0;k<3;k++){
        const [X,Y,Z]=point(j+rand(),(rand()-.5)*.034,y);
        tri(m,[X-.011,Y,Z],[X+.011,Y,Z],[X+.009,Y+.03+rand()*.025,Z+.01],k?0xffda60:0xffed93);
      }
    }
  }
  if(!mill)return;
  m=m.built;
  const start=m.xyz.length,X=x+mx,Z=z-.403;
  for(let j=0;j<12;j++){
    const t=j*tau/12;
    m.box(0x6c351a,X+.123*cos(t),.311,Z+.123*sin(t),.016,.055,.022,-t);
    if(j%3===0)m.box(0xffbd32,X+.121*cos(t),.393,Z+.121*sin(t),.026,.048,.036,-t);
  }
  m.drum(0x562b1c,X,.465,Z,.157,.03,.157,12);
  m.prop(start,X,0,Z);
}
function kiln(m,x,z,h){
  const start=m.xyz.length;
  m.drum(0x57261b,x,.13,z,.207,.23,.184,14,0,'none');
  for(let i=0;i<5;i++)m.drum(i%2?0x9d4426:0xb65a30,x,.247+i*.035,z,.197-.021*i,.035,.177-.021*i,14,0,'top');
  m.drum(0x733525,x,.383+h/2,z,.082,h,.059,12,0,'none');
  m.drum(0x392826,x,.388+h,z,.082,.04,.083,12);
  m.drum(0x1d191d,x,.411+h,z,.06,.008,.06,12,0,'top');
  m.box(0x27111a,x,.147,z+.183,.18,.17,.056);
  for(let i=0;i<7;i++){
    const a=i*PI/6;
    m.box(0xd3794e,x+.105*cos(a),.149+.103*sin(a),z+.195,.056,.049,.048,0,a);
  }
  m.box(0xff6107,x,.115,z+.219,.126,.081,.014);
  m.box(0xffca33,x,.116,z+.227,.082,.056,.012);
  m.prop(start,x,.045,z,.72);
}
export function finishTile(m,h,altitude,rand){
  const {x,y:z,res}=h;
  const ground=(a,b)=>altitude(a-x,b-z);
  if(res==='brick'){
    kiln(m.built,x-.43,z+.26,.219);
    kiln(m.built,x+.31,z+.04,.135);
  }
  if(res==='ore'||res==='gold'){
    const start=m.built.xyz.length,X=x+.46,Z=z+.24;
    if(res==='gold')m.built.box(0x32231c,X,.145,Z,.221,.228,.173);
    for(const s of [-1,1]){
      m.built.box(0x603518,X+s*.081,.316,Z+.071,.211,.047,.267,0,-s*.5);
      m.built.box(0x945834,X+s*.106,.151,Z+.112,.029,.24,.038);
      m.built.box(0xffb633,X+s*.112,.218,Z+.143,.049,.063,.036);
    }
    for(let i=0;i<7;i++)m.built.box(0x5e3c2d,X-.035*i,.106,Z+.14+.048*i,.184,.024,.024,.48);
    for(const s of [-1,1])m.built.box(0xd5aa71,X-.12+s*.052,.125,Z+.286,.017,.02,.42,-.62);
    m.built.prop(start,X,0,Z);
    if(res==='ore')for(let j=0;j<12;j++)m.stone(0x646375,x-.25+.4*rand(),.096,z+.49+.18*rand(),.066,.063,.082,j);
  }
  if(res==='sheep'){
    fence(m.built,x-.57,z-.19,-1.05,4,ground);
    fence(m.built,x+.58,z+.28,-1.69,5,ground);
    for(let i=0;i<160;i++){
      const a=rand()*tau,r=.36+rand()*.39,X=x+r*cos(a),Z=z+r*sin(a),Y=ground(X,Z);
      const c=[0xffe487,0xfff9de,0xfaaa30,0xb093da][i%4];
      tri(m,[X-.016,Y+.03,Z],[X+.014,Y+.035,Z],[X,Y+.075,Z+.021],c);
    }
  }
  if(res==='desert')for(let j=0;j<8;j++){
    const a=j*.73;
    m.stone(0x598239,x+.29+.18*cos(a),.093,z+.306+.15*sin(a),.04,.066,.041,a);
  }
}
export function rockyShore(m,x,z,a,seed){
  const c=cos(a),s=sin(a);
  for(let i=0;i<23;i++){
    const t=(i%12-5.5)*.079,r=.88+.086*sin(seed+i*3.3)+(i>11 ? .13 : 0);
    const X=x+c*r-s*t,Z=z+s*r+c*t,H=i>11 ? .049 : .127+.038*sin(2*i);
    m.stone([0x343541,0x564e4a,0x87766a,0x464453][i%4],X,-.104,Z,.084,H,.089,i);
    if(i<12&&i%4===0)m.stone(0x74873a,X,H-.121,Z,.084,.026,.082,i);
  }
}

// Keeper's cottage and masonry stair overlooking the light.
export function headlands(m,left,right){
  const x=right+.35,z=-.55;
  m.box(0xffdfb1,x,.59,z,.428,.325,.345);
  for(const side of [-1,1]){
    m.box(0x962e20,x+side*.122,.82,z,.299,.046,.431,0,-side*.59);
    m.box(0x442822,x+side*.2,.607,z+.175,.04,.318,.029);
    m.box(0xffbe3b,x+side*.116,.655,z+.184,.064,.098,.035);
  }
  m.box(0x432524,x,.561,z+.184,.085,.208,.044);
  m.box(0x8e6752,x+.14,.899,z-.09,.073,.21,.078);
  for(let j=0;j<12;j++)m.box(j%2?0xbea992:0xd4c39c,x-.04*j,.437-.04*j,z+.24+j*.044,.198,.065,.087,.64);
  for(let j=0;j<18;j++){
    const t=tau*j/18;
    m.drum(0x422e25,right+.281*cos(t),1.69,-.84+.281*sin(t),.009,.139,.009,4);
  }
  m.drum(0x473125,right,1.63,-.84,.313,.034,.313,18);
  m.drum(0xffb854,right,1.76,-.84,.289,.013,.289,18);
  for(const side of [-1,1])for(let i=0;i<9;i++){
    const h=.29+.22*sin(i*7);
    fir(m,left+side*(.52+.06*cos(i)),.19+i*.111,1.11-.109*i,.3+h,i);
    fir(m,right+side*.61,.14,-.71-.072*i,.29+h,i+2);
  }
}
export function mineCart(){
  const m=new Model();
  m.box(0x713c27,0,.04,0,.146,.093,.132);
  m.box(0x332c2c,0,.091,0,.154,.019,.141);
  for(let i=0;i<4;i++)m.stone(0x9696a0,.03*(i%2?1:-1),.115,.033*(i<2?1:-1),.043,.044,.041,i);
  return m.mesh();
}
