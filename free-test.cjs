const {chromium}=require('playwright'),fs=require('fs'),esbuild=require('esbuild')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:920,height:560}})
 p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 const code=fs.readFileSync('ride.js','utf8').replaceAll('r.render(scene,cam)','if(draw)r.render(scene,cam)').replace('requestAnimationFrame(run)','').replace('min(.25,clock.getDelta())','.1').replace('const clock=new','let draw=false;const clock=new')
 const tests=`
 window.check=(k,n)=>{
  for(let i=0;i<n;i++){draw=i===n-1;run()}
  return [state,x,t,v,motion.yaw,ground(t,x)]
 }
 `
 const js=esbuild.buildSync({stdin:{contents:code+tests,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
 await p.setContent(fs.readFileSync('template.html','utf8')+'</script>')
 await p.evaluate(js)
 async function move(k,n){
  if(k)await p.keyboard.down(k)
  const pos=await p.evaluate(n=>window.check('',n),n)
  console.log(k,pos)
  if(k)await p.keyboard.up(k)
  return pos
 }
 await move('a',13);await move('w',130)
 await move('b',1);await move('f',1)
 await p.screenshot({path:'scratch/shore.jpg'})
 await move('b',1);await move('g',1);await move('d',7);await move('w',650)
 await p.screenshot({path:'scratch/hill.jpg'})
}finally{await b.close()}
})()
