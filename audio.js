import woods from './audio/woods.mp3'
import spokes from './audio/spokes.mp3'
import hearth from './audio/hearth.mp3'

export function createMixer(){
 let ctx,tracks=[]
 function enable(){
  if(ctx){ctx.resume();return}
  ctx=new AudioContext()
  ctx.resume()
  tracks=[woods,spokes,hearth].map(url=>{
   const source=ctx.createBufferSource(),gain=ctx.createGain()
   source.loop=true
   gain.gain.value=0
   source.connect(gain).connect(ctx.destination)
   const raw=atob(url.split(',')[1])
   ctx.decodeAudioData(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer).then(buffer=>{
    source.buffer=buffer;source.start()
   }).catch(()=>console.warn('Audio decoding unavailable'))
   return {source,gain}
  })
 }
 function mix(opts,active,speed,rough,cafe){
  if(!ctx)return
  const volumes=[opts.nature*.86,opts.ride*Math.min(1,speed/6)*(rough?.56:.32),opts.cafe*cafe]
  tracks.forEach(({gain},i)=>gain.gain.setTargetAtTime(active&&opts.sound?volumes[i]:0,ctx.currentTime,.09))
  tracks[1].source.playbackRate.setTargetAtTime(.54+speed*.093,ctx.currentTime,.14)
 }
 return {enable,mix}
}
