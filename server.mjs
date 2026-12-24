import http from 'node:http'
import {readFile} from 'node:fs/promises'

const profiles=[
 'মায়া। লেকের ধারে বসে গ্রামের ছবি আঁকো',
 'রাফি। বাতাসকলে গম পিষে আটা বানাও',
 'নীলা। পাইন বনের দেখাশোনা করো, পাখি চেনো',
 'সুমন। পাহাড়ি গ্রামের কাঠমিস্ত্রি',
 'তারা। ফুল চাষ করো আর মৌমাছি পালো',
 'আরিফ। লেকের ছবি তোলো'
]
const route=['Lake Village','Windmill Hill','Pine Woods','Hill Hamlet','Wildflower Meadow','Lake View']
let chatReady
async function initChat(){
const {getLlama,LlamaCompletion}=await import('node-llama-cpp')
const llama=await getLlama({gpu:false,build:'never'})
const model=await llama.loadModel({modelPath:'scratch/local.gguf'})
const context=await model.createContext({contextSize:3072,threads:4})
const seq=context.getSequence()
const completion=new LlamaCompletion({contextSequence:seq})
const special=s=>model.tokenize(s,true)
function prompt(id,messages){
 const info=`তুমি ${profiles[id]}। এক সাইকেল আরোহীর সঙ্গে বন্ধুর মতো কথা বলছ। প্রশ্নের সরাসরি উত্তর দাও সহজ বাংলায়, এক বা দুই বাক্যে। Banglish বোঝো। Reply in English to English. Here: ${route[id]}. Next: ${route[(id+1)%6]}. Alpine Loop: 1.76 km around a lake, 6 stops. A roadside café just ahead of each guide serves tea and coffee. Press B to dismount then F nearby to sit, 1 for tea or 2 for coffee.`
 const turn=(role,text)=>[...special('<|im_start|>'+role+'\n'),...model.tokenize(text,false),...special('<|im_end|>\n')]
 const tokens=turn('system',info)
 let past=[]
 for(let i=messages.length-1;i>=0;i--){
  const item=turn((messages.length-i)%2?'user':'assistant',messages[i])
  if(tokens.length+past.length+item.length>2600)break
  past=item.concat(past)
 }
 return tokens.concat(past,special('<|im_start|>assistant\n<think>\n\n</think>\n\n'))
}
return {seq,completion,prompt}
}
let busy=false
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const fail=n=>{res.writeHead(n);res.end()}
 if(['GET','HEAD'].includes(req.method)&&['/','/index.html'].includes(req.url.split('?')[0])){
  res.setHeader('Content-Type','text/html; charset=utf-8')
  const html=await readFile('game/index.html','utf8')
  return res.end(html.replace('<title>', '<meta name="alpine-chat" content="/ask"><title>'))
 }
 if(req.method==='GET'&&req.url==='/chat-ready'){
  res.setHeader('Content-Type','application/json')
  return res.end(JSON.stringify({ready:Boolean(await chatReady)}))
 }
 if(req.method!=='POST'||req.url!=='/ask'||req.headers['content-type']!=='application/json')return fail(404)
 let data=''
 try{
  req.setEncoding('utf8')
  for await(const chunk of req){data+=chunk;if(data.length>16000)return fail(413)}
  const {id,messages}=JSON.parse(data)
  if(!Number.isInteger(id)||!profiles[id]||!Array.isArray(messages)||messages.length>12||!messages.every(x=>typeof x==='string'&&x.length<=1200)||!messages.at(-1)?.trim())return fail(400)
  if(busy)return fail(429)
  busy=true
  const abort=new AbortController()
  res.on('close',()=>abort.abort())
  try {
   const chat=await chatReady
   if(!chat)return fail(503)
   const {seq,completion,prompt}=chat
   await seq.clearHistory()
   res.setHeader('Content-Type','text/plain; charset=utf-8')
   res.setHeader('X-Accel-Buffering','no')
   await completion.generateCompletion(prompt(id,messages),{maxTokens:110,temperature:.35,topP:.9,signal:abort.signal,onTextChunk:chunk=>res.write(chunk)})
   res.end()
  }finally{busy=false}
 }catch(e){if(!res.destroyed){if(res.headersSent)res.destroy();else fail(400);console.error(e.message)}}
})
server.listen(Number(process.env.PORT||3000),'0.0.0.0',()=>{console.log('Game ready');chatReady=initChat().then(chat=>{console.log('Chat ready');return chat}).catch(console.error)})
