const {chromium}=require("playwright"),assert=require("node:assert"),fs=require("fs")
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:560,height:340},hasTouch:true})
 p.on('pageerror',e=>console.error(e))
 p.setDefaultTimeout(60000)
 for(const online of [true,false]){
 if(online)await p.goto(process.env.GAME_URL||'http://localhost:3010/')
 else {await p.goto('about:blank');await p.context().setOffline(true);await p.setContent(fs.readFileSync('game/index.html','utf8'))}
 await p.click('#start'); await p.waitForSelector('#breaks button')
 if(online)await p.keyboard.down('ArrowUp')
 else {const rect=await p.locator('[data-key=w]').boundingBox();await p.mouse.move(rect.x+20,rect.y+20);await p.mouse.down()}
 await p.waitForFunction(()=>+document.querySelector('#speed').textContent>2)
 console.log(online?'Server keyboard':'Offline HTML pointer',await p.innerText('#speed'))
 if(online)await p.keyboard.up('ArrowUp');else await p.mouse.up()
 }
}finally{await b.close()}
})()
