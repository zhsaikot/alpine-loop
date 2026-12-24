export const key='alpine-loop.v1'
export const defaults={quality:'Medium',sensitivity:1,reduce:false,sound:false,nature:.65,ride:.52,cafe:.72,auto:false}
export function parseSave(text){
 const empty={version:1,options:{...defaults},journey:null}
 try{
  const data=JSON.parse(text)
  if(data?.version!==1)return empty
  for(const [name,val] of Object.entries(data.options||{})){
   if(!Object.hasOwn(defaults,name)||typeof val!==typeof defaults[name])continue
   if(name==='quality'&&!['Low','Medium','High'].includes(val))continue
   if(typeof val==='number'&&(!Number.isFinite(val)||val<(name==='sensitivity'?.4:0)||val>(name==='sensitivity'?2:1)))continue
   empty.options[name]=val
  }
  const j=data.journey
  if(j&&[j.t,j.x,j.meters,j.mode,j.time].every(Number.isFinite)&&Math.abs(j.t)<1e7&&j.x>=-39.4&&j.x<=109&&j.meters>=0&&j.time>=0&&[0,1,2,3].includes(j.mode)&&(j.yaw===null||Number.isFinite(j.yaw))&&Array.isArray(j.places)){
   empty.journey={...j,places:[...new Set(j.places.filter(i=>Number.isInteger(i)&&i>=0&&i<6))]}
  }
 }catch{}
 return empty
}
export function load(){
 try{return parseSave(localStorage.getItem(key))}catch{return parseSave(null)}
}
export function persist(data){
 try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
}
