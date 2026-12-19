import * as G from './three.js';

// One transparent draw for kiln smoke, chimney trails, pollen and waterfall mist.
export function air(scene,plus,tabletop=false,motion){
  const material=new G.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},pixels:{value:1}},
    vertexShader:`
      attribute vec2 plume;
      uniform float clock,pixels;
      varying float kind,age;
      void main(){
        kind=plume.x;
        float seed=plume.y;
        age=fract(seed+clock*(kind==2.?1.65:kind==1.?.19:.27));
        vec3 p=position;
        float size;
        if(kind==2.){
          p.x+=age*.138*sin(seed*139.);
          p.y+=age*(.55-age*.62);
          p.z+=age*(.13+.05*cos(seed*33.));
          size=.042+.153*age;
        }else if(kind==1.){
          p.x+=.14*sin(seed*22.+clock*.71);
          p.z+=.1*cos(seed*32.+clock*.6);
          p.y+=.33*age;
          size=.027;
        }else{
          p.y+=1.04*age;
          p.x+=age*(.14+.055*sin(clock+age*5.+position.x));
          p.z+=.045*age*sin(clock*.7+age*4.+position.z);
          size=.21+.105*age;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.,pixels*size);
      }`,
    fragmentShader:`
      varying float kind,age;
      void main(){
        vec2 p=gl_PointCoord-.5;
        if(kind==0.)p.x*=3.6;
        float d=length(p);
        float alpha=(1.-smoothstep(.045,.5,d))*sin(3.14159*age);
        vec3 color=kind==0.?vec3(.69,.70,.71):kind==1.?vec3(1.,.79,.17):vec3(.7,.97,1.);
        gl_FragColor=vec4(color,alpha*(kind==0.? .115:kind==2.? .43:.88));
      }`
  });
  const mesh=new G.Points(new G.BufferGeometry(),material);
  mesh.frustumCulled=false;
  scene.add(mesh);
  function sync(v,left,right,ready){
    const points=[],params=[];
    function emit(x,y,z,kind,count){
      if(kind===0&&motion?.matches)return;
      for(let j=0;j<count;j++){
        points.push(x,y,z);
        params.push(kind,j/count+Math.abs(Math.sin(x*13+z*7)));
      }
    }
    for(const [i,{x,y:z,res}] of v.board.hexes.entries()){
      if(res==='brick'&&ready.has(i)){
        if(i!==v.robber)emit(x-.43,.47,z+.26,0,5);
        if(i!==v.ck?.merchant?.h)emit(x+.31,.41,z+.04,0,5);
      }
      // Ultra+ gets its warmth from stationary lantern pools, without pollen.
      if(!plus&&['wood','sheep','wheat'].includes(res))for(let i=0;i<12;i++)
        emit(x+.58*Math.sin(i*2.4),.18+.2*Math.cos(i),z+.58*Math.cos(i*2.4),1,1);
    }
    for(const id of Object.keys(v.buildings)){
      const {x,y}=v.board.vertices[id];
      emit(x+.125,.558,y-.016,0,5);
    }
    if(!tabletop)emit(right+.49,1,-.64,0,5);
    if(!tabletop)for(let i=-7;i<=7;i++){
      emit(left+.043*i,.60,.975,2,7);
      emit(left+.047*i,-.126,1.33,2,8);
    }
    mesh.geometry.dispose();
    mesh.geometry=new G.BufferGeometry();
    mesh.geometry.setAttribute('position',new G.Float32BufferAttribute(points,3));
    mesh.geometry.setAttribute('plume',new G.Float32BufferAttribute(params,2));
  }
  return {mesh,sync,tick(t){material.uniforms.clock.value=t*.001},
    resize(px){material.uniforms.pixels.value=px},
    dispose(){scene.remove(mesh);mesh.geometry.dispose();material.dispose()}};
}
