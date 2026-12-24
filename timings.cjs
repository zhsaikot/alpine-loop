const {chromium}=require('playwright')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage()
  p.setDefaultTimeout(90000)
  const url=process.env.GAME_URL||'http://localhost:3010/'
  const results=[]
  for(const [width,height,quality] of [[1024,640,'Medium'],[390,780,'Low']]){
   await p.setViewportSize({width,height})
   await p.goto(url)
   await p.waitForSelector('#start')
   await p.click('#prefs')
   await p.selectOption('#quality',quality)
   await p.check('#auto')
   await p.click('#back')
   await p.click('#start')
   await p.waitForFunction(()=>Number(document.getElementById('speed').textContent)>3)
   const data=await p.evaluate(async()=>{
    const canvas=document.querySelector('body>canvas')
    const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    const intervals=[]
    for(let i=0,last;i<30;i++){
     const stamp=await new Promise(resolve=>requestAnimationFrame(resolve))
     if(i>=6)intervals.push(stamp-last)
     last=stamp
    }
    intervals.sort((a,b)=>a-b)
    return {renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'unknown',
      pixels:[canvas.width,canvas.height],frames:intervals.length,
      medianMs:Math.round((intervals[11]+intervals[12])/2),p95Ms:Math.round(intervals[22]),
      meanMs:Math.round(intervals.reduce((a,b)=>a+b,0)/intervals.length)}
   })
   console.log(width,height,quality,data)
   results.push({width,height,quality,...data})
   await p.evaluate(()=>localStorage.clear())
   await p.goto('about:blank')
  }
  fs.writeFileSync('scratch/timings.json',JSON.stringify(results,null,2))
 }finally{await browser.close()}
})()
