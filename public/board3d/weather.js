import * as G from './three.js';

// Each drop has a continuous trajectory. Wrap outside the viewport so a
// particle never teleports between adjacent cells or resets with the ocean.
export function precipitation(board){
  const plane=new G.PlaneGeometry(2,2);
  const geometry=new G.InstancedBufferGeometry();
  geometry.index=plane.index;
  geometry.setAttribute('position',plane.attributes.position);
  const seeds=[];
  let state=271828;
  for(let i=0;i<4*2600;i++)seeds.push((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  geometry.setAttribute('seed',new G.InstancedBufferAttribute(new Float32Array(seeds),4));
  const uniforms={board,clock:{value:0},size:{value:new G.Vector2()},density:{value:1},winter:{value:0}};
  const mesh=new G.Mesh(geometry,new G.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      attribute vec4 seed;
      uniform float clock,winter;
      uniform vec2 size;
      uniform sampler2D board;
      varying vec2 local;
      varying float opacity;
      void main(){
        float nearLayer=seed.z*seed.z;
        float angle=seed.w*6.2831853;
        float wind=sin(clock*.58+seed.y*2.)*7.;
        float speed=mix(274.+nearLayer*325.,25.+nearLayer*46.,winter);
        float fall=clock*speed;
        float drift=-fall*mix(.18,.33,winter)+wind;
        drift+=winter*(9.+nearLayer*18.)*sin(angle+clock*(.57+seed.z*.62));
        vec2 p=mod(seed.xy*(size+64.)+vec2(drift,-fall),size+64.)-32.;
        float radius=.93+nearLayer*2.32;
        vec2 offset=position.xy*mix(vec2(1.05+nearLayer*.41,5.+nearLayer*8.),vec2(radius),winter);
        offset.x+=offset.y*(1.-winter)*.18;
        // Sample the same projected coverage as the weather pass at any zoom.
        float cover=texture2D(board,p/size).a;
        offset*=1.-.28*cover;
        local=position.xy;
        opacity=(.18+.25*nearLayer)*(.79+.21*seed.w)*(1.-.54*cover);
        gl_Position=vec4((p+offset)/size*2.-1.,0.,1.);
      }`,
    fragmentShader:`
      uniform float density,winter;
      varying vec2 local;
      varying float opacity;
      void main(){
        float flake=1.-smoothstep(.12,1.,length(local));
        float drop=exp(-5.*local.x*local.x)*(1.-smoothstep(.12,1.,abs(local.y)));
        gl_FragColor=vec4(mix(vec3(.73,.9,1.),vec3(.95,.98,1.),winter),
          density*opacity*mix(drop,flake*1.8,winter));
      }`
  }));
  mesh.frustumCulled=false;
  return (renderer,camera,time,rain,snow)=>{
    const strength=Math.max(rain,snow);
    if(strength<.001)return;
    renderer.getSize(uniforms.size.value);
    const {x,y}=uniforms.size.value;

    uniforms.clock.value=time*.001;

    const clear=renderer.autoClear;
    renderer.autoClear=false;
    try{
      for(const winter of [0,1]){
        const amount=winter?snow:rain;
        if(amount<.001)continue;
        geometry.instanceCount=Math.min(2600,Math.ceil((x+64)*(y+64)/(winter?2600:1510)));
        uniforms.winter.value=winter;
        uniforms.density.value=amount;
        renderer.render(mesh,camera);
      }
    }finally{renderer.autoClear=clear}
  };
}

// Two sheets flowing over stone lips. Horizontal momentum stays nearly
// constant while gravity accelerates the water down to the next pool.
export function cascade(x){
  const pos=[],coords=[],indices=[],cols=32,rows=36;
  for(let tier=0;tier<2;tier++){
    const base=pos.length/3;
    const upstream=tier?9:22;
    for(let j=-upstream;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,q=u*2-1,drop=Math.max(0,v);
      const spread=.221+.045*drop*drop+.014*Math.sin(11*q+tier)+.07*Math.sin(Math.PI*Math.min(0,j)/upstream)**2;
      pos.push(x+q*spread,1.199-.615*tier-(tier? .752:.631)*drop*drop-.008*q*q,
        .647+.35*tier+(j<0?(tier? .16:.44)*j/upstream:.334*v)+.014*Math.sin(q*9+2*tier));
      coords.push(u,v,tier);
      if(i<cols&&j<rows){
        const k=base+(j+upstream)*(cols+1)+i;
        indices.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);
      }
    }
  }
  const geometry=new G.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new G.Float32BufferAttribute(pos,3));
  geometry.setAttribute('stream',new G.Float32BufferAttribute(coords,3));
  const material=new G.ShaderMaterial({
    side:G.DoubleSide,uniforms:{clock:{value:0}},
    vertexShader:`
      attribute vec3 stream;
      varying vec3 flow;
      uniform float clock;
      void main(){
        flow=stream;
        vec3 p=position;
        p.z+=.011*sin(stream.x*23.+stream.y*4.+clock*2.2)*stream.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 flow;
      uniform float clock;
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,137.2)))*1437.3);}
      float grain(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
          mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
      }
      void main(){
        float u=flow.x+flow.z*3.;
        float v=flow.y-clock*1.36;
        float broad=grain(vec2(u*8.,v*2.2));
        float threads=grain(vec2(u*36.+broad,v*3.6));
        float lace=grain(vec2(u*62.,v*12.));
        float edge=smoothstep(.32,.5,abs(flow.x-.5));
        float spray=smoothstep(.68,.99,flow.y+.081*lace);
        float white=clamp(.33*threads+.42*smoothstep(.43,.87,broad)+.38*edge+spray+.12*lace,0.,1.);
        vec3 c=mix(vec3(.006,.245,.323),vec3(.19,.765,.83),flow.y*.57+threads*.43);
        vec3 pool=mix(vec3(.006,.153,.212),vec3(.014,.58,.55),broad*.57+threads*.43);
        pool+=vec3(.34,.67,.69)*smoothstep(.69,.95,threads)*lace;
        vec3 falls=mix(c,vec3(.86,.986,1.),white*white);
        gl_FragColor=vec4(mix(pool,falls,smoothstep(-.15,.09,flow.y)),1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new G.Mesh(geometry,material);
  mesh.name='Cascades';
  return mesh;
}
