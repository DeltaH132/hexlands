// Sample the same bank in the water composite and at eye level. No alpha
// geometry to sort against spray, rigging or the transparent board target.
export const banks=`
  uniform float fogRadius,detail,weather,storm,mist,sunset,morning;
  uniform sampler2D lattice;
  float noise(vec2 p){
    vec2 f=fract(p);
    return texture2D(lattice,(floor(p)+f*f*(3.-2.*f)+.5)/127.).r;
  }
  vec3 seaFog(vec3 water,vec2 p,float phase,float height){
    float edge=length(p)-fogRadius;
    if(edge<=0.)return water;
    float crest=.5;
    if(detail>.5){
      vec2 wind=vec2(cos(phase),sin(phase));
      vec2 q=p*.79+.39*wind;
      crest=noise(q);
      if(detail>2.5){
        crest=.55*crest+.29*noise(q*2.1-.43*wind)+.16*noise(q*4.7+wind*.28);
        crest=mix(crest,noise(p*.48-wind*.32),.24);
      }
    }
    float depth=edge+3.6*(crest-.5);
    float veil=smoothstep(0.,1.7,edge)*smoothstep(-.6,5.,depth);
    float top=smoothstep(.24,.78,crest+.24*height);
    vec3 sky=mix(vec3(.32,.56,.69),vec3(.93,.97,1.),top);
    sky=mix(sky,vec3(1.,.74,.52),.38*max(morning,sunset));
    sky*=1.-.28*max(weather,storm);
    return mix(water,sky,veil*(.37+.07*mist+.06*top)*(1.-smoothstep(.08,.26+1.35*crest,height)));
  }
`;

// Walk cameras are inside the ring. Intersect the view ray with its outer
// wall so the banks rise above the waterline and continue across the sky.
export const horizon=banks+`
  uniform bool walking;
  uniform float shorePhase;
  vec3 horizonFog(vec3 c,vec3 ray){
    vec2 d=ray.xz/max(.001,length(ray.xz));
    float b=dot(cameraPosition.xz,d),r=fogRadius+5.;
    float t=sqrt(max(0.,b*b+r*r-dot(cameraPosition.xz,cameraPosition.xz)))-b;
    float h=cameraPosition.y+.16+t*ray.y/max(.001,length(ray.xz));
    if(h>1.61)return c;
    return seaFog(c,cameraPosition.xz+t*d,shorePhase,max(0.,h));
  }
`;

export function fogUniforms(uniforms){
  const {shorePhase,fogRadius,detail,weather,storm,mist,sunset,morning,lattice}=uniforms;
  return {shorePhase,fogRadius,detail,weather,storm,mist,sunset,morning,lattice};
}

// Keep the regular opaque Lambert depth pass. Only offshore scenery shares
// this variant, so player ships and other miniatures retain their own colors.
export function offshoreModels(uniforms){
  let material;
  return mesh=>{
    if(!material){
      material=mesh.material.clone();
      material.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,fogUniforms(uniforms));
        shader.vertexShader='varying vec3 seaPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          vec4 localPoint=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            localPoint=instanceMatrix*localPoint;
          #endif
          seaPoint=(modelMatrix*localPoint).xyz;
        `);
        shader.fragmentShader=banks+'\nvarying vec3 seaPoint; uniform float shorePhase;\n'+
          shader.fragmentShader.replace('#include <opaque_fragment>',`
            // A gentle falloff keeps sails and low gulls in the haze.
            float height=max(0.,seaPoint.y+.16)*.18;
            outgoingLight=seaFog(outgoingLight,seaPoint.xz*vec2(1.,-1.),shorePhase,height);
            #include <opaque_fragment>
          `);
      };
    }
    mesh.material=material;
    return mesh;
  };
}
