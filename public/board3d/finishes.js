// One repeating material shared by SVG, the overhead camera and Explore.
const woods={walnut:[115,66,44],maple:[212,162,101],ebony:[51,44,47]};
let last,canvas;
export function finishCanvas(name){
  if(name===last)return canvas;
  const felt=name==='felt',base=felt?[20,89,69]:woods[name];
  if(!base)return null;
  const size=1024,period=2*Math.PI/size;
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const ctx=tile.getContext('2d'),pixels=ctx.createImageData(size,size);
  let seed=2157;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  const fibers=Float32Array.from({length:size},noise);
  for(let y=0;y<size;y++){
    const row=y%256,plank=y>>8,phase=plank*5.7;
    const bevel=row<2?-.52:row===2?.2:row===255?-.18:0;
    const drift=12*Math.sin(y*.024+phase);
    for(let x=0;x<size;x++){
      let shade;
      if(felt){
        shade=.98+.42*noise()+.045*Math.cos((x+y)*Math.PI/2);
      }else{
        const a=x*period+phase;
        const bend=drift+8*Math.sin(a)+3*Math.sin(3*a+y*.014)+1.4*Math.cos(7*a-y*.017);
        const grain=y+bend+.5*noise();
        const ring=Math.sin(.45*grain+.88*Math.sin(grain*.08));
        shade=1+bevel+[0,.055,-.075,.018][plank]+.14*noise()+.16*fibers[Math.floor(grain*2)&1023]
          +.07*Math.sin(.094*grain)+.036*ring-.088*ring**10;
      }
      const i=(y*size+x)*4;
      for(let k=0;k<3;k++)pixels.data[i+k]=base[k]*shade;
      pixels.data[i+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  last=name;
  return canvas=tile;
}
