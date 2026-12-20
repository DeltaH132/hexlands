import {banks} from './fog.js';
import {finishCanvas} from './finishes.js';
import * as G from './three.js';

// Point-up hex with the radius of terrain's turquoise waterline.
// Fold onto the nearest edge, then clamp to its endpoints.
export function coastDistance(x,y){
  x=Math.abs(x);y=Math.abs(y);
  const c=Math.sqrt(3)/2,r=1.15;
  if(2*c*y>x)[x,y]=[.5*x+c*y,.5*y-c*x];
  return Math.hypot(Math.max(0,x-c*r),Math.max(0,Math.abs(y)-r/2));
}

// Rasterize only each tile's neighbourhood. The saturated border lets
// clamp-to-edge handle all ocean beyond the map without repeating islands.
export function shoreMask(hexes,size=512){
  const land=hexes.filter(h=>h.res!=='sea');
  const span=2*(2+Math.max(0,...land.flatMap(h=>[Math.abs(h.x),Math.abs(h.y)])));
  const scale=size/span,data=new Uint8Array(size*size).fill(255);
  for(const h of land){
    const x=size/2+h.x*scale-.5,y=size/2+h.y*scale-.5;
    for(let j=Math.ceil(y-1.7*scale);j<=y+1.7*scale;j++){
      for(let i=Math.ceil(x-1.7*scale);i<=x+1.7*scale;i++){
        const d=coastDistance((i-x)/scale,(j-y)/scale);
        data[j*size+i]=Math.min(data[j*size+i],Math.round(510*d));
      }
    }
  }
  return {data,span};
}

export function sea(){
  const coast=new G.DataTexture(null,512,512,G.RedFormat);
  coast.magFilter=coast.minFilter=G.LinearFilter;
  // Cache the old shader's periodic lattice. Hardware interpolation avoids
  // evaluating four sine hashes per noise sample on every moving frame.
  const grid=new Uint8Array(127*127);
  for(let i=0;i<grid.length;i++){
    const h=Math.sin((i%127)*41.3+Math.floor(i/127)*137.2)*1437.3;
    grid[i]=Math.round(255*(h-Math.floor(h)));
  }
  const lattice=new G.DataTexture(grid,127,127,G.RedFormat);
  lattice.wrapS=lattice.wrapT=G.RepeatWrapping;
  lattice.magFilter=lattice.minFilter=G.LinearFilter;
  lattice.needsUpdate=true;
  const mat=new G.ShaderMaterial({
    uniforms:{touring:{value:false},fogRadius:{value:0},tableMap:{value:null},tabletop:{value:false},spot:{value:0},flight:{value:0},living:{value:0},morning:{value:0},depthMap:{value:null},focus:{value:0},flash:{value:0},convoy:{value:Array.from({length:3},()=>new G.Vector4(100,100,0,0))},weather:{value:0},mist:{value:0},season:{value:0},skerries:{value:new G.Vector2(-100,100)},night:{value:0},sunset:{value:0},storm:{value:0},detail:{value:0},lattice:{value:lattice},coast:{value:coast},span:{value:1},phase:{value:0},shorePhase:{value:0},board:{value:null}},
    vertexShader:`varying vec2 world;uniform bool touring;
    void main(){world=position.xy;if(touring){world*=.09;gl_Position=vec4(position.xy/60.,0.,1.);return;}gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 world;
    uniform sampler2D depthMap;
    uniform float spot,flight,living,focus,flash;
    uniform vec2 skerries;
    uniform vec4 convoy[3];
    ${banks}
    uniform sampler2D coast,board,tableMap;
    uniform bool tabletop;
    uniform float season,span,phase,shorePhase,night;
    void main(){
      vec4 tile=texelFetch(board,ivec2(gl_FragCoord.xy),0);
      if((spot>.01 || (living>.5 && focus>.01)) && tile.a>.99){
        vec2 size=vec2(textureSize(board,0));
        vec2 uv=gl_FragCoord.xy/size;
        float blur;
        if(spot>.01){
          vec2 delta=(uv-.5)*size/min(size.x,size.y);
          blur=spot*smoothstep(.21,.51,length(delta*vec2(.83,1.18)));
        }else{
          float center=texture2D(depthMap,vec2(.5)).r;
          float depth=texture2D(depthMap,uv).r;
          blur=focus*smoothstep(.006,.031,abs(depth-center));
        }
        if(blur>.06){
          vec3 sum=tile.rgb;
          float weight=1.;
          for(int j=0;j<10;j++){
            float a=float(j)*2.4;
            vec2 tap=uv+vec2(cos(a),sin(a))*sqrt(float(j)+1.)*1.36*blur/size;
            vec4 sampleColor=texture2D(board,tap);
            sum+=sampleColor.rgb;weight+=sampleColor.a;
          }
          tile.rgb=sum/weight;
        }
      }
      vec3 c=tile.rgb;
      if(tabletop && tile.a<1.){
        vec2 screen=gl_FragCoord.xy/vec2(textureSize(board,0));
        float light=1.18-.62*smoothstep(.18,.86,length(screen-vec2(.38,.64)));
        float edge=texture2D(coast,world*vec2(1.,-1.)/span+.5).r;
        vec3 finish=texture2D(tableMap,world*.092).rgb;
        c+=finish*light*(.33+.67*smoothstep(.0,.88,edge))*(1.-tile.a);
      }else if(tile.a<1.){
        vec2 p=world*vec2(4.,14.);
        vec2 orbit=vec2(cos(phase),sin(phase));
        float swell=noise(p*.26+.15*orbit);
        float glint=noise(p+2.*swell+.36*orbit.yx)+.18*noise(3.*p-orbit);
        float light=exp(-.019*dot(world,world))*(.72+.28*swell);
        vec3 water=mix(vec3(.001,.019,.065),vec3(.004,.28,.345),light);
        water*=.67+.48*glint;
        float wind=noise(p*.23+orbit*.28);
        float ripples=noise(2.7*p+4.*swell+1.5*orbit);
        water+=vec3(.06,.11,.14)*smoothstep(.6,.97,ripples)*wind;
        water*=.79+.31*wind;
        if(detail>.5){
          float shelf=noise(world*1.36+orbit*.018);
          float reef=smoothstep(.61,.95,shelf)*smoothstep(.34,.82,noise(world*5.));
          water=mix(water,vec3(.014,.33,.27),.52*reef);
          vec2 uv=world*7.+orbit*.55;
          float glimmer=abs(noise(uv+noise(uv*.8))-noise(uv.yx+orbit));
          water+=vec3(.082,.215,.17)*reef*(1.-smoothstep(.01,.085,glimmer));
          float path=exp(-.22*pow(abs(world.x+4.7-world.y*.24),2.))*smoothstep(-2.,3.,world.y);
          water+=(detail>2.5?.3:1.)*vec3(.98,.62,.28)*path*smoothstep(.61,1.15,glint+.21*ripples)*(.58+sunset);
        }
        water+=vec3(.28,.55,.55)*smoothstep(1.,1.14,glint);
        float d=texture2D(coast,world*vec2(1.,-1.)/span+.5).r;
        float rock=min(length((world-vec2(skerries.x,-.25))*vec2(1.,1.19)),
                       length((world-vec2(skerries.y,.84))*vec2(1.,1.19)));
        d=min(d,clamp((rock-1.02)*2.+.22*swell,0.,1.));
        if(detail>2.5){
          // Dark channels, shallow turquoise shelves and a broken sunset path.
          float shoal=smoothstep(.42,.92,noise(world*1.17)+noise(p*.49)*.24);
          float facets=noise(world*8.1+2.*wind+orbit*.018);
          float surface=noise(p*vec2(3.,2.)+2.*ripples+1.3*orbit);
          float lace=abs(noise(world*7.+orbit*.45+swell)-facets);
          float delta=world.x+6.85-.18*world.y;
          float path=exp(-.25*delta*delta)*smoothstep(-.5,4.7,world.y);
          water*=mix(vec3(.65,.34,.49),vec3(.92,.54,.69),shoal);
          water+=vec3(.001,.014,.03);
          water+=vec3(.005,.099,.095)*shoal*shoal*(.28+facets)*(1.-.63*night);
          water+=vec3(.02,.13,.12)*shoal*(1.-smoothstep(.015,.065,lace));
          water+=vec3(.1,.18,.23)*smoothstep(.67,.91,surface)*ripples;
          water+=vec3(1.,.407,.104)*path*(.095+1.37*smoothstep(.66,1.19,glint+surface*.39));
          if(d<.99){
            float froth=clamp(1.-d*1.3,0.,1.);
            water+=froth*vec3(.017,.31,.24)*facets;
            water+=vec3(.66,.89,.95)*froth*smoothstep(.41,.83,surface+facets*.26);
          }
          for(int i=0;i<3;i++){
            vec4 boat=convoy[i];
            vec2 rel=world-boat.xy;
            if(dot(boat.zw,boat.zw)<.5)continue;
            float aft=-dot(rel,boat.zw);
            float across=dot(rel,vec2(-boat.w,boat.z));
            float ribbon=abs(abs(across+.085*aft*aft)-(.12+.14*aft+.065*(surface-.5)));
            float strength=smoothstep(.36,.57,aft)*(1.-smoothstep(.54,1.83,aft));
            water+=vec3(.024,.76,.97)*strength*exp(-12.*ribbon)*(.6+surface);
            water+=vec3(.62,1.,1.)*strength*(1.-smoothstep(.005,.038,ribbon))*smoothstep(.28,.65,facets);
          }
        }
        if(d<1.){
          vec2 shoreOrbit=vec2(cos(shorePhase),sin(shorePhase));
          float shoreSwell=noise(p*.26+.15*shoreOrbit);
          float chop=.55*noise(world*9.+shoreOrbit)+.45*noise(world*32.+shoreOrbit*2.);
          float crest=.34+.17*sin(shorePhase*3.+4.*shoreSwell)+.21*(chop-.5);
          float foam=1.-smoothstep(.022,.13,abs(d-crest));
          float wash=1.-smoothstep(0.,.88,d);
          water=mix(water,vec3(.025,.64,.548),wash*(.18+.59*chop));
          water+=vec3(.49,.85,.91)*smoothstep(.47,.74,chop)*(1.-smoothstep(.1,.42,d));
          water+=vec3(.1,.22,.23)*smoothstep(.78,.92,ripples)*wash;
          water=mix(water,vec3(.83,1.,.94),foam*smoothstep(.2,.73,chop)*.66);
        }
        if(living>.5){
          vec2 size=vec2(textureSize(board,0));
          vec2 uv=gl_FragCoord.xy/size;
          float wash=1.-smoothstep(.15,1.,d);
          float sand=noise(world*12.+.1*ripples);
          float coral=smoothstep(.53,.71,noise(world*6.))*smoothstep(.33,.64,sand);
          water=mix(water,mix(vec3(.04,.65,.49),vec3(.86,.32,.19),sand),.49*wash*coral);
          float breaker=fract(d*1.65+phase*4./6.2831853+.13*wind);
          water+=vec3(.52,.81,.86)*wash*(1.-smoothstep(.0,.16,breaker))*smoothstep(.2,.69,ripples);
          // Fetch a broken reflection along the screen-space water normal.
          vec2 reflected=uv+vec2((swell-.5)*.015,.012+.085*d+.014*(glint-.5));
          vec4 shore=texture2D(board,reflected);
          water=mix(water,shore.rgb,shore.a*(.09+.27*wind)*wash);
        }
        water=seaFog(water,world,shorePhase,0.);
        c+=water*(1.-tile.a);
      }
      // Keep full weather offshore and soften it on rendered terrain and pieces.
      float exposure=1.-.6*tile.a;
      if(!tabletop&&detail>.5){
        float cloud=smoothstep(.51,.83,noise(world*.29+vec2(cos(shorePhase),sin(shorePhase))*.42));
        c*=1.-cloud*exposure*(.106+.21*storm);
      }
      if(season<0. && tile.a>.5){
        float green=smoothstep(.01,.13,c.g-c.r)*(1.-smoothstep(.07,.23,c.b));
        c=mix(c,vec3(c.g*1.55,.49*c.g,.08*c.g),-season*.58*green*(.4+.54*noise(world*4.)));
      }
      if(season>0. && tile.a>.5){
        float dust=smoothstep(.04,.45,c.g+noise(world*7.)*.22-c.r*.33);
        c=mix(c,vec3(.73,.87,.98),season*dust*.29);
      }
      c*=mix(vec3(1.),vec3(1.1,.77,.62),sunset*(1.-night*tile.a));
      float glow=smoothstep(.52,.86,c.r)*(1.-smoothstep(.06,.21,c.b))*smoothstep(.16,.33,c.g);
      c=mix(c,c*mix(vec3(.41,.64,1.17),vec3(.57,.72,.94),tile.a)+vec3(.006,.014,.042)*(1.-.8*tile.a),night);
      c=mix(c,c*vec3(.4,.47,.67),storm*(1.-.64*tile.a));
      if(weather>0. || mist>0.){
        float veil=smoothstep(.16,.84,noise(world*.72+vec2(cos(shorePhase),sin(shorePhase))));
        c=mix(c,vec3(.56,.68,.74),exposure*(.06+.32*veil)*(mist+.26*weather));
        c*=mix(vec3(1.),vec3(.62,.76,.89),weather*(1.-.64*tile.a));
      }
      // Preserve bright amber pixels through the storm and rain grade.
      c+=vec3(.41,.24,.03)*glow*max(night,max(.8*storm,.6*weather))*(.94+.06*sin(phase*19.));
      if(detail>2.5){
        vec2 screen=gl_FragCoord.xy/vec2(textureSize(board,0));
        c*=.83+.26*smoothstep(.015,.46,max(c.r,c.g));
        if(!tabletop){
          vec2 lightDir=vec2(screen.x+.06,1.06-screen.y);
          float angle=atan(lightDir.y,lightDir.x);
          float rays=noise(vec2(angle*17.,sin(shorePhase)*.5))*.6+noise(vec2(angle*84.,cos(shorePhase)*.52))*.4;
          float sun=exp(-4.7*length(lightDir));
          vec3 haze=vec3(1.,.49,.17)*(1.-night)*(1.-weather*.75)*(1.-storm*.8);
          c+=haze*(sun*(.29+.61*rays)+.073*smoothstep(.54,.88,rays)*smoothstep(.4,1.,screen.y));
        }
        c*=1.-.22*smoothstep(.28,.72,length(screen-.5));
      }
      if(!tabletop&&living>.5){
        vec2 screen=gl_FragCoord.xy/vec2(textureSize(board,0));
        float clouds=noise(world*.33+vec2(cos(shorePhase),sin(shorePhase))*.86);
        float plume=0.;
        for(int i=0;i<6;i++){
          float h=float(i)*.14;
          plume+=smoothstep(.49,.92,noise(world*.63+vec2(-h,h)+.26*cos(shorePhase)));
        }
        c*=1.-.16*exposure*smoothstep(.46,.78,clouds);
        c+=vec3(1.,.76,.43)*.026*exposure*plume*(1.-night)*(1.-weather);
        c=mix(c,vec3(.76,.85,.91),(.24*morning+.33*storm)*exposure*clouds);
        if(weather>.35&&flash>.5){
          float pulse=pow(max(0.,cos(phase-1.1)),95.);
          float offset=(noise(vec2(screen.y*38.,1.))-.5)*.032;
          float bolt=abs(screen.x-.79-.27*(1.-screen.y)+offset);
          c+=vec3(.53,.72,1.)*pulse*exposure*weather*(.15+exp(-490.*bolt)*smoothstep(.68,.83,screen.y));
        }
      }
      // Fly through a widening break in the clouds using the weather noise.
      if(!tabletop&&flight>0.){
        vec2 size=vec2(textureSize(board,0));
        vec2 p=(gl_FragCoord.xy-.5*size)/size.y;
        vec2 q=p*(2.+5.*flight)+vec2(12.+flight,9.);
        float cloud=.54*noise(q)+.26*noise(q*2.1)+.14*noise(q*4.3)+.06*noise(q*9.);
        float opacity=smoothstep(.73,1.18,cloud+flight+.48*length(p))*smoothstep(.1,.47,flight);
        c=mix(c,mix(vec3(.35,.57,.77),vec3(1.,.98,.94),smoothstep(.21,.8,cloud)),opacity);
      }
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  const water=new G.Mesh(new G.PlaneGeometry(120,120),mat);
  water.rotation.x=-Math.PI/2;
  water.position.y=-.159;
  water.setFinish=name=>{
    const tile=finishCanvas(name);
    const {tableMap,tabletop}=mat.uniforms;
    tableMap.value?.dispose();
    tabletop.value=!!tile;
    water.position.y=tile?-.205:-.159;
    tableMap.value=null;
    if(tile){
      const map=new G.CanvasTexture(tile);
      map.wrapS=map.wrapT=G.RepeatWrapping;
      map.colorSpace=G.SRGBColorSpace;
      tableMap.value=map;
    }
  };
  water.setCoast=(hexes,ports=[])=>{
    mat.uniforms.fogRadius.value=Math.max(...hexes.map(h=>Math.hypot(h.x,h.y)+2.9),
      ...ports.map(p=>Math.hypot(p.x,p.y)+1.9));
    const {data,span}=shoreMask(mat.uniforms.tabletop.value?hexes.map(({x,y})=>({x,y})):hexes);
    coast.image.data=data;
    coast.needsUpdate=true;
    mat.uniforms.span.value=span;
  };
  return water;
}
