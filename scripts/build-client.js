// Only release artifacts belong in the web root. Keep dynamic imports lazy
// and retain the classic script names used by the startup diagnostics.
const fs=require('node:fs');
const path=require('node:path');
const esbuild=require('esbuild');
const root=path.resolve(__dirname,'..');
const src=path.join(root,'public');
const out=path.join(root,'dist-client');
const options={minify:true,sourcemap:false,target:'es2020',legalComments:'inline'};
async function build(){
  fs.rmSync(out,{force:true,recursive:true});
  fs.mkdirSync(path.join(out,'board3d'),{recursive:true});
  fs.cpSync(path.join(src,'art'),path.join(out,'art'),{
    recursive:true,filter:file=>fs.statSync(file).isDirectory()||/\.(json|webp|png|svg|jpe?g)$/i.test(file)
  });
  fs.cpSync(path.join(src,"audio/board"),path.join(out,"audio/board"),{recursive:true,filter:file=>fs.statSync(file).isDirectory()||/\.(webm|mp3)$/.test(file)});
  for(const name of ['theme-main.mp3','theme-main.ogg','theme-main.m4a','sfx-good.mp3','sfx-bad.mp3']){
    const file='audio/'+name;
    if(fs.existsSync(path.join(src,file)))fs.cpSync(path.join(src,file),path.join(out,file));
  }
  const html=fs.readFileSync(path.join(src,'index.html'),'utf8');
  fs.writeFileSync(path.join(out,'index.html'),html.replace(/<script>([\s\S]*?)<\/script>/g,
    (_,body)=>'<script>'+esbuild.transformSync(body,options).code+'</script>'));
  fs.cpSync(path.join(src,'privacy.html'),path.join(out,'privacy.html'));
  fs.cpSync(path.join(src,'accessibility.html'),path.join(out,'accessibility.html'));
  const files={'engine.js':path.join(root,'shared/engine.js')};
  for(const dir of ['','board3d']){
    for(const file of fs.readdirSync(path.join(src,dir))){
      if(file.endsWith('.css')||(!dir&&file.endsWith('.js'))){
        files[path.join(dir,file)]=path.join(src,dir,file);
      }
    }
  }
  for(const [name,file] of Object.entries(files)){
    const loader=name.endsWith('.css')?'css':'js';
    const {code}=await esbuild.transform(fs.readFileSync(file,'utf8'),{...options,loader});
    fs.writeFileSync(path.join(out,name),code);
  }
  await esbuild.build({
    ...options,entryPoints:['view','showroom','dice'].map(name=>path.join(src,'board3d',name+'.js')),
    outdir:path.join(out,'board3d'),bundle:true,format:'esm',splitting:true,chunkNames:'part-[hash]',
    plugins:[{name:'three',setup(b){
      b.onResolve({filter:/^\.\/three\.js$/},()=>({path:require.resolve('three').replace('three.cjs','three.module.js')}));
    }}],
    banner:{js:'/*! '+fs.readFileSync(path.join(root,'node_modules/three/LICENSE'),'utf8')+' */'}
  });
}
build().catch(err=>{console.error(err);process.exitCode=1});
