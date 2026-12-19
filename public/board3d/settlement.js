import * as G from './three.js';
import {settled} from './activity.js';

const clamp=x=>Math.max(0,Math.min(1,x));
export const homeDuration=940;

// Each tile has a single construction clock, even when several corners change.
export function construction(island,world,town,level){
  const mesh=island.children.find(o=>o.userData.works);
  const ready=new Set(),sites=new Map();
  mesh?.userData.works.forEach((props,i)=>{
    if(props.length)sites.set(i,{props,actors:[],amount:0});
  });
  for(const o of [...island.children,...world.root.children,...(town?.root.children||[])]){
    const i=o.userData.tile;
    if(i==null)continue;
    if(!sites.has(i))sites.set(i,{props:[],actors:[],amount:0});
    sites.get(i).actors.push(o);
  }
  const dust=new G.Points(new G.BufferGeometry(),new G.PointsMaterial({
    size:3,sizeAttenuation:false,color:0xffdb9e,transparent:true,opacity:.52,depthWrite:false
  }));
  const points=new G.BufferAttribute(new Float32Array(sites.size*24),3);
  dust.geometry.setAttribute('position',points);
  dust.frustumCulled=false;
  dust.visible=false;
  island.add(dust);

  function sync(v,now,instant,reduced){
    for(const [i,s] of sites){
      const next=settled(v.board.hexes[i],v.buildings);
      // Keep the cart off hidden rails even when construction is already complete.
      for(const o of s.actors)if(o.userData.mineCart){
        o.userData.blocked=i===v.ck?.merchant?.h;
        o.visible=!o.userData.blocked&&(s.fade?s.amount>0:s.amount>.68);
      }
      if(!instant&&s.target===next)continue;
      s.target=next;
      s.from=s.amount;
      s.fade=reduced;
      s.start=now+(next&&!reduced?homeDuration+300:0);
      s.duration=instant?0:reduced?220:next&&level?680:300;
    }
    return tick(now);
  }

  function tick(now){
    let count=0,running=false,changed=false;
    for(const [i,s] of sites){
      if(s.start==null)continue;
      const f=s.duration?clamp((now-s.start)/s.duration):1;
      const amount=s.amount=s.from+(Number(s.target)-s.from)*f;
      if(f===1)s.start=null;
      else running=true;
      if(ready.has(i)!==(amount===1)){
        if(amount===1)ready.add(i);else ready.delete(i);
        changed=true;
      }
      for(const o of s.actors){
        o.visible=!o.userData.blocked&&(s.fade?amount>0:amount>.68);
        o.scale.setScalar(s.fade?1:clamp((amount-.68)/.32));
        if(!s.fade&&!s.material)continue;
        // The figure parts normally share the board material. Only borrow
        // a transparent copy while fading this plot.
        o.traverse(part=>{
          if(!part.isMesh)return;
          if(s.fade&&f<1){
            part.userData.original??=part.material;
            s.material??=part.material.clone();
            part.material=s.material;
            part.material.transparent=true;
            part.material.opacity=amount;
          }else if(part.userData.original){
            part.material=part.userData.original;
            delete part.userData.original;
          }
        });
      }
      if(s.material&&(!s.fade||f===1)){s.material.dispose();s.material=null}
      if(!mesh)continue;
      const {props}=s,{heights}=mesh.userData;
      const {position:pos,color}=mesh.geometry.attributes;
      for(const [j,prop] of props.entries()){
        const {start,end,x,z,base}=prop;
        const p=s.fade?1:clamp((amount-.23*j/props.length)/.77);
        const rise=1-(1-p)**3;
        prop.draw=amount>0&&p>0;
        for(let k=start;k<end;k++){
          pos.setY(k,base+(heights[k]-base)*rise);
          color.setW(k,s.fade?amount:1);
        }
        if(level&&!prop.blocked&&!s.fade&&s.target&&p>.05&&p<.85&&j===0)
          for(let n=0;n<8;n++){
            const r=.09+.17*p;
            points.setXYZ(count++,x+r*Math.cos(n*2.4),base+.12*Math.sin(p*3.7),z+r*Math.sin(n*2.4));
          }
      }
      pos.needsUpdate=color.needsUpdate=true;
    }
    if(mesh){
      // Keep a single draw call for all occupied plots, including during builds.
      const {index}=mesh.geometry,starts=[];
      let n=0;
      for(const props of mesh.userData.works){
        starts.push(n);
        for(const p of props)if(p.draw&&!p.blocked){
          index.array.set(p.faces,n);
          n+=p.faces.length;
        }
      }
      starts.push(n);
      mesh.visible=n>0;
      mesh.material.transparent=running&&[...sites.values()].some(s=>s.fade&&s.start!=null);
      mesh.geometry.setDrawRange(0,n);
      Object.assign(mesh.userData,{starts,count:n});
      index.needsUpdate=true;
    }
    dust.visible=count>0;
    if(count){points.needsUpdate=true;dust.geometry.setDrawRange(0,count)}
    return {running,changed};
  }
  return {sync,tick,ready,dispose(){for(const s of sites.values())s.material?.dispose()}};
}
