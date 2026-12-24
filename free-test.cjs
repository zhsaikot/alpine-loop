// Start with a saved bearing toward the water and use the built game's real controls.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:760,height:460}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(120000)
  await p.addInitScript(()=>localStorage.setItem('alpine-loop.v1',JSON.stringify({version:1,journey:{
   t:.006,x:0,yaw:Math.PI/2,meters:0,places:[0],mode:0,time:1
  },options:{quality:'Low'}})))
  await p.goto(process.env.GAME_URL||'http://localhost:3010/');await p.waitForSelector('#start');assert.equal(await p.innerText('#start'),'Continue Journey');await p.click('#start')
  await p.keyboard.down('ArrowUp')
  await p.waitForFunction(()=>document.querySelector('#area').textContent==='Lakeshore')
  await p.keyboard.up('ArrowUp')
  await p.keyboard.press('b')
  await p.waitForSelector('body.walking #breaks button')
  await p.keyboard.press('f')
  await p.waitForSelector('body.resting #breaks button')
  assert(!(await p.isVisible('#drinknote')))
  await p.screenshot({path:'scratch/rest.jpg'})
  await p.keyboard.press('b')
  await p.waitForSelector('#speed')
  await p.keyboard.press('g')
  await p.waitForFunction(()=>document.querySelector('#area').textContent==='Lake Village')
  assert.deepEqual(errors,[])
  console.log('Left road, reached shore, rested, remounted and returned')
 }finally{await b.close()}
})()
