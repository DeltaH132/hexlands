import * as G from './three.js';

// BoxGeometry material order is +X, -X, +Y, -Y, +Z, -Z.
const numbers=[2,5,3,4,1,6];
const events=['Politics','Ship','Science','Ship','Trade','Ship'];
const half=Math.PI/2;
const turns=[[0,-half],[0,half],[half,0],[-half,0],[0,0],[0,Math.PI]];
let renderer,box;

export function landing(value){
  const faces=typeof value==='number'?numbers:events;
  const [x,y]=turns[faces.indexOf(value)];
  return new G.Quaternion().setFromEuler(new G.Euler(x,y,0));
}

function roundedBox(){
  const geometry=new G.BoxGeometry(1,1,1,16,16,16);
  const {position,normal}=geometry.attributes;
  const p=new G.Vector3(),core=new G.Vector3();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    core.copy(p).clampScalar(-.36,.36);
    p.sub(core).normalize();
    normal.setXYZ(i,p.x,p.y,p.z);
    p.multiplyScalar(.14).add(core);
    position.setXYZ(i,p.x,p.y,p.z);
  }
  return geometry;
}

function surface(value,die,dots){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const ctx=canvas.getContext('2d');
  if(!dots[value]){
    die=document.createElement('div');
    die.innerHTML=window.TableDice.eventFace(value);
    die=die.firstElementChild;
    document.body.append(die);
  }
  const style=getComputedStyle(die);
  ctx.fillStyle=dots[value]?style.backgroundColor:style.getPropertyValue('--tone');
  ctx.fillRect(0,0,192,192);
  if(dots[value]){
    ctx.fillStyle=style.color;
    for(const i of dots[value]){
      ctx.beginPath();
      ctx.arc(46+(i-1)%3*50,46+Math.floor((i-1)/3)*50,17,0,2*Math.PI);
      ctx.fill();
    }
  }else{
    die.remove();
    ctx.scale(3.6,3.6);
    ctx.translate(6.67,6.67);
    ctx.fillStyle='#fff3cf';
    ctx.fill(new Path2D(die.querySelector('path').getAttribute('d')));
  }
  const map=new G.CanvasTexture(canvas);
  map.colorSpace=G.SRGBColorSpace;
  return new G.MeshStandardMaterial({map,roughness:.68});
}

export async function toss(stage,values,dots){
  const dice=[...stage.querySelectorAll('.die')];
  const size=dice[0].offsetWidth;
  renderer??=new G.WebGLRenderer({alpha:true,antialias:true});
  box??=roundedBox();
  const canvas=renderer.domElement;
  const scene=new G.Scene(),camera=new G.OrthographicCamera(-3,3,2.5,-2.5,.1,20);
  camera.position.z=8;
  const light=new G.DirectionalLight(0xfff9ee,2.2);
  light.position.set(-2,4,6);
  scene.add(light,new G.AmbientLight(0xffffff,1.55));
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(size*6,size*5);
  canvas.style.cssText+=';position:absolute;filter:drop-shadow(0 10px 7px #031e2b88)';
  const materials=[];
  try{
    const meshes=values.map((value,i)=>{
      const faces=i===2?events:numbers;
      const mesh=new G.Mesh(box,faces.map(face=>{
        const material=surface(face,dice[i],dots);
        materials.push(material);
        return material;
      }));
      scene.add(mesh);
      return {mesh,landing:landing(value)};
    });
    stage.append(canvas);
    dice.forEach(die=>die.style.visibility='hidden');
    const start=performance.now();
    let elapsed;
    do{
      if(!stage.contains(dice[0]))return;
      if(renderer.getContext().isContextLost())throw Error('Dice context lost');
      elapsed=performance.now()-start;
      meshes.forEach(({mesh,landing},i)=>{
        const lane=i-(meshes.length-1)/2;
        const t=Math.min(1,elapsed/(920+i*90)),remaining=(1-t)**2;
        // Three parabolic flights with diminishing rebound heights.
        const [a,b,h]=t<.55?[0,.55,1.28]:t<.83?[.55,.83,.43]:[.83,1,.13];
        const u=(t-a)/(b-a),lift=4*h*u*(1-u);
        mesh.position.set(lane*(1.45+.63*remaining),lift-1.45*remaining,lift);
        mesh.rotation.set(.32+remaining*13,(i===1?1:-1)*(.32+remaining*9),lane*.08+remaining*5);
        mesh.quaternion.multiply(landing);
      });
      renderer.render(scene,camera);
      if(elapsed<1100)await new Promise(requestAnimationFrame);
    }while(elapsed<1100);
    // Leave the final frame in place through the result banner.
  }catch(error){
    canvas.remove();
    dice.forEach(die=>die.style.visibility='');
    throw error;
  }finally{
    for(const material of materials){
      material.map.dispose();
      material.dispose();
    }
  }
}
