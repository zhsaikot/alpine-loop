// Road coordinates: t is the polar angle, x is the radial offset in metres.
const {sin,cos,atan2,hypot,abs,min,max,exp}=Math
export const radius=t=>270+12*sin(6*t)+7*sin(11*t)
export const height=t=>10.2+4.9*cos(3*t)+3.2*cos(5*t)-2.1*sin(4*t)-1.25*sin(13*t)
export function road(t,x){
 const R=radius(t)+x,D=72*cos(6*t)+77*cos(11*t)
 const H=-14.7*sin(3*t)-16*sin(5*t)-8.4*cos(4*t)-16.25*cos(13*t)
 const flat=hypot(R,D)
 return {R,D,H,flat,grade:H/hypot(flat,H),yaw:t-atan2(D,R),
 curvature:(R*R+2*D*D+R*(432*sin(6*t)+847*sin(11*t)))/flat**3}
}
const clamp=(x,a,b)=>max(a,min(b,x))
const tau=2*Math.PI
export const shore=-39.4,summit=109
export function ground(t,x){
 const base=height(t)
 if(x< -3){
  if(x<=-40)return .1+(x+40)*.37
  if(x<=-34)return .1+(x+40)*.045
  return .37+(base-.37)*(x+34)/31
 }
 if(x<=3)return base
 // Keep a terrace for the roadside café and a rolling ridge beyond it.
 const phase=((t%tau+tau)%(tau/6))
 const terrace=clamp((.037-abs(phase-.042))/.019,0,1)
 const rise=max(0,x-3-terrace*7)
 const slope=.32+.049*sin(9*t)+.035*cos(19*t)
 const hill=rise<=85?rise:85+12*sin(min((rise-85)/12,Math.PI))
 return base+hill*slope+min(1,rise/22)*1.25*sin(.16*x+12*t)
}
// Travel along a world bearing, expressed back in the same coordinates as the terrain.
export function offset(t,x,yaw,length){
 const along=cos(t-yaw)*length,out=sin(t-yaw)*length+radius(t)+x
 const angle=t+atan2(along,out)
 return {t:angle,x:hypot(along,out)-radius(angle)}
}
export function gradeAt(t,x,yaw){
 const front=offset(t,x,yaw,.55),back=offset(t,x,yaw,-.55)
 const rise=ground(front.t,front.x)-ground(back.t,back.x)
 return rise/hypot(1.1,rise)
}
export function resetMotion(){
 return {yaw:null,bar:0,roll:0,spin:0,crank:.5,cadence:0,braking:false}
}
export function advance(q,dt,keys,blocked=()=>false){
 const steer=Number(!!keys.d)-Number(!!keys.a)
 const braking=!!keys.s,driving=!!keys.w&&!braking
 // Follow the lane on an untouched ride. Manual steering releases the heading.
 if(steer&&q.yaw===null)q.yaw=road(q.t,q.x).yaw
 const n=Math.ceil(dt*120)
 for(let i=0;i<n;i++){
  const h=dt/n,lane=road(q.t,q.x),auto=q.yaw===null
  const rough=clamp(abs(q.x)-2.35,0,1)
  const grade=auto?lane.grade:gradeAt(q.t,q.x,q.yaw)
  const drag=.128+.0048*q.v*q.v+rough*(.22+.016*q.v*q.v)
  // Low climbing gear for steep off-road ascents.
  const gear=clamp((grade-.075)*10,0,1)
  const force=driving?min(1.94+6*gear,(4.3+3.4*gear)/max(.8,q.v)):0
  const prev=q.v
  q.v=(!prev&&!driving)?0:clamp(prev+h*(force-9.81*grade-drag-(braking?8:0)),0,15)
  const speed=(prev+q.v)*.5
  const rate=steer*min(1.62,6.4/max(speed,1))
  q.bar+=(atan2(1.1*rate,max(3,speed))-q.bar)*(1-exp(-13*h))
  const yawRate=auto?-speed*lane.curvature:max(speed,3)*Math.tan(q.bar)/1.1
  if(!auto)q.yaw-=yawRate*h
  const ds=speed*h,flat=ds*Math.sqrt(1-grade*grade)
  const next=auto?{t:q.t+flat/lane.flat,x:q.x}:offset(q.t,q.x,q.yaw,flat)
  if(next.x<shore||next.x>summit||(!auto&&ds&&blocked(next.t,next.x))){
   q.v=0
  }else{
   q.t=next.t;q.x=next.x;q.meters+=ds;q.spin+=ds/.361
  }
  const rpm=driving?min(10,(1.42+3.6*gear)*q.v):0
  q.cadence+=(rpm-q.cadence)*(1-exp(-h*10))
  if(q.v<.01)q.cadence=0
  q.crank+=h*q.cadence
  const roll=Math.atan(yawRate*speed/9.81)
  q.roll+=(clamp(roll,-.43,.43)-q.roll)*(1-exp(-6*h))
 }
 q.braking=braking
 return q
}
