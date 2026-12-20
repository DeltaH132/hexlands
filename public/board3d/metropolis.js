import * as G from './three.js';

// A temporary lens leaves the player's pan, orbit and zoom untouched.
export function metropolisShot(scene,camera,home,{id,old},still,bannerInset){
  const start=performance.now(),lens=camera.clone();
  const source=!still&&old&&home(old.id);
  const falling=source&&new G.Mesh(source.geometry.clone(),source.material);
  if(falling){
    falling.position.copy(source.position);
    falling.rotation.copy(source.rotation);
    scene.add(falling);
  }
  const halo=new G.Mesh(new G.RingGeometry(still ? .49 : .47,still ? .58 : .50,48),
    new G.MeshBasicMaterial({color:0xffdf72,transparent:true,depthWrite:false,depthTest:false}));
  // Face the viewer so hills and tall towers cannot obscure the highlight.
  halo.renderOrder=100;
  scene.add(halo);
  const ease=G.MathUtils.smoothstep;
  return {
    replaces:corner=>!still&&(corner===id||corner===old?.id),
    update(now){
      const city=home(id);
      if(!city)return camera;
      const t=now-start,delay=falling?550:0;
      const p=city.position;
      halo.position.set(p.x,.32,p.z);
      halo.quaternion.copy(camera.quaternion);
      if(still)return camera;
      const rise=ease(t,delay+480,delay+1150);
      city.scale.y=.04+.96*rise+.09*Math.sin(Math.PI*rise);
      const burst=ease(t,delay+800,delay+1700);
      halo.scale.setScalar(.97+burst*.72);
      halo.material.opacity=ease(t,delay+650,delay+840)*(1-burst);
      if(falling){
        falling.scale.y=1-ease(t,200,550);
        falling.visible=t<550;
        const former=home(old.id);
        if(former)former.visible=!falling.visible;
      }
      const target=p.clone();
      if(falling)target.lerp(falling.position,1-ease(t,420,1120));
      target.y+=.62;
      const f=ease(t,0,falling?380:870)*(1-ease(t,2230,3100));
      lens.copy(camera);
      lens.position.addScaledVector(target,f);
      const w=camera.right-camera.left,h=camera.top-camera.bottom;
      // Fit the pennant and base below the announcement.
      const inset=bannerInset();
      const ratio=Math.max(1.45/Math.min(w,h),1.2/(h*(1-inset)));
      for(const key of ['left','right','top','bottom']){
        const edge={left:-w,right:w,top:h*(1+inset),bottom:h*(inset-1)}[key];
        lens[key]=G.MathUtils.lerp(camera[key],edge*ratio,f);
      }
      lens.updateProjectionMatrix();
      return lens;
    },
    stop(){
      const city=home(id),former=old&&home(old.id);
      if(city)city.scale.y=1;
      if(former)former.visible=true;
      if(falling){scene.remove(falling);falling.geometry.dispose()}
      scene.remove(halo);halo.geometry.dispose();halo.material.dispose();
    }
  };
}
