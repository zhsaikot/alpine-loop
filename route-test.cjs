const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:568,height:320}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(process.env.GAME_URL||'http://localhost:3010/')
  await p.click('#prefs')
  await p.selectOption('#quality','Low')
  await p.check('#auto')
  await p.click('#back')
  await p.click('#start')
  const start=Date.now()
  let last=''
  while(Date.now()-start<1200000){
   const [area,km,found]=await p.evaluate(()=>['area','distance','found'].map(id=>document.getElementById(id).textContent))
   if(last!==area){console.log(area,km,found);last=area}
   if(+km>=1.77){
    assert.match(found,/6 \/ 6/)
    assert.equal(area,'Lake Village')
    assert.deepEqual(errors,[])
    console.log('Completed a full ride in',Math.round((Date.now()-start)/1000),'wall seconds')
    return
   }
   await p.waitForTimeout(3000)
  }
  throw Error('Route timed out')
 }finally{await b.close()}
})()
