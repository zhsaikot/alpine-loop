import {load,persist} from './progress.mjs'
import {createMixer} from './audio.js'
const saveData=load(),opts=saveData.options
import {replies} from './conversation.js'
import {advance,road,radius,ground,offset,gradeAt,shore,summit,resetMotion} from './physics.mjs'
import {atmosphere,textureTerrain,rockTexture,time,dusk} from './scenery.js'
import {recall} from "./memory.mjs"
import * as T from 'three'
const scene=new T.Scene(),cam=new T.PerspectiveCamera(61,1,.035,650),r=new T.WebGLRenderer({antialias:opts.quality==='High',powerPreference:'high-performance'})
document.body.append(r.domElement)
r.domElement.addEventListener('webglcontextlost',()=>window.gameFailed())
const V=(...v)=>new T.Vector3(...v),{sin,cos,PI,abs,max,min}=Math,tau=2*PI
let seed=184
function rand(){return (seed=seed*16807%2147483647)/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)]
scene.fog=new T.FogExp2(0xd9e6eb,.00565)
const sky=atmosphere(scene)
const ambient=new T.HemisphereLight(0xe3f3ff,0xffdbac,1.54)
scene.add(ambient)
const lightVector=V()
function sunlight(){
 const f=dusk.value=.5+.5*cos(time.value*.016+.83)
 sun.color.setRGB(1,.9-.39*f,.73-.49*f)
 sun.intensity=2.45+.87*f
 ambient.color.setRGB(.75-.17*f,.86-.27*f,1-.21*f)
 ambient.intensity=1.5-.23*f
 scene.fog.color.setRGB(.73+.23*f,.84-.23*f,.91-.53*f)
 lightVector.set(-14,28-19*f,-44)
}
let sun=new T.DirectionalLight(0xffebcb,2.35)
scene.add(sun,sun.target);sun.castShadow=r.shadowMap.enabled=true
r.shadowMap.type=T.PCFSoftShadowMap
Object.assign(sun.shadow.camera,{left:-21,right:21,bottom:-21,top:21,near:.5,far:100})
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.025
function group(parent=scene){let g=new T.Group();parent.add(g);return g}
const cube=new T.BoxGeometry(),ball=new T.DodecahedronGeometry(1),cone=new T.ConeGeometry(1,1,8),tube=new T.CylinderGeometry(1,1,1,7)
const mats={}
function obj(parent,geo,c,p,s=[1,1,1]){
 let o=new T.Mesh(geo,mats[c]??=new T.MeshStandardMaterial({color:c,flatShading:true}))
 parent.add(o);o.position.copy(p);o.scale.set(...s);o.castShadow=o.receiveShadow=true;return o
}
const box=(g,c,p,...s)=>obj(g,cube,c,p,s.length?s:undefined)
function rod(g,c,a,b,w){let d=b.clone().sub(a),o=obj(g,tube,c,a.clone().lerp(b,.5),[w,d.length(),w]);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
let verts=[],colors=[]
function tri(a,b,c,col){
 let k=new T.Color(col)
 for(let v of [a,b,c]){verts.push(...v);colors.push(...k)}
}
const patches=[]
function flush(shadows=true,ground=false){
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals();geo.computeBoundingSphere()
 let o=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
 if(ground==="rock")rockTexture(o.material);else if(ground)textureTerrain(o.material)
 if(!ground&&geo.boundingSphere.radius<100){
  const detail=!shadows&&geo.boundingSphere.radius<30
  patches.push({o,center:geo.boundingSphere.center,size:geo.boundingSphere.radius,detail,shadows})
  if(detail){
   o.material.onBeforeCompile=shader=>{
    shader.uniforms.breeze=time
    shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     transformed.x+=.021*sin(position.x*2.+position.z+breeze*1.7);
    `)
   }
  }
 }
 o.castShadow=shadows;o.receiveShadow=true;scene.add(o);verts=[];colors=[]
}
let batch=group()
function bake(shadows=true){
 batch.updateMatrixWorld()
 batch.traverse(o=>{
 if(!o.isMesh)return
 let {index,attributes:{position:p}}=o.geometry
 for(let i=0;i<(index?index.count:p.count);i++){
 let v=V().fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(o.matrixWorld)
 verts.push(...v);colors.push(...o.material.color)
 }
 })
 batch.clear();flush(shadows)
}
function point(t,x=0,y=0){
 const r=radius(t)+x
 return V(r*cos(t),ground(t,x)+y,-r*sin(t))
}
const grid=new Map()
function obstacle(p,size){
 for(let i=Math.floor((p.x-size)/8);i<=Math.floor((p.x+size)/8);i++)
 for(let j=Math.floor((p.z-size)/8);j<=Math.floor((p.z+size)/8);j++){
  const key=i*1024+j
  if(!grid.has(key))grid.set(key,[])
  grid.get(key).push([p.x,p.z,size*size])
 }
}
function blocked(a,u){
 const p=point(a,u)
 return grid.get(Math.floor(p.x/8)*1024+Math.floor(p.z/8))?.some(([x,z,r])=>(p.x-x)**2+(p.z-z)**2<r)
}
function keepAboveGround(){
 const p=cam.position,a=Math.atan2(-p.z,p.x),u=Math.hypot(p.x,p.z)-radius(a)
 p.y=max(p.y,ground(a,u)+.75)
}
const wood=0x975035,white=0xfff2cb,dark=0x212939
const strips=[-50,-40,-34,-29,-23,-18,-14,-9,-6,-4,-3,-2.8,-2.5,-1.8,-.9,0,.9,1.8,2.5,2.8,3,4,6,9,10,13,16,20,24,28,32,36,40,44,48,52,56,60,64,68,72,76,80,84,88,92,96,100,104,108,112,116,122,135,180]
for(let i=0;i<1200;i++){
 let t=i*tau/1200,u=(i+1)*tau/1200
 for(let j=1;j<strips.length;j++){
 let x=strips[j-1],z=strips[j],m=abs(x+z)/2
 let a=point(t,x),b=point(t,z),c=point(u,z),d=point(u,x)
 tri(a,b,c,white);tri(c,d,a,white)
 }
 if(i%50===49)flush(false,true)
}
// Continuous crags with ridges offset at different altitudes.
function massif(i,j){
 const a=i*tau/540,b=j/7
 const peak=108+30*sin(11*a)+17*cos(27*a)+7*sin(76*a)+3*cos(143*a)
 const R=417+78*b+sin(19*a)*19+cos(101*a+j*.27)*8
 return V(R*cos(a),-5+peak*b+7*sin(63*a+3*b),-R*sin(a))
}
for(let i=0;i<540;i++)for(let j=0;j<7;j++){
 const a=massif(i,j),b=massif(i+1,j),c=massif(i+1,j+1),d=massif(i,j+1)
 tri(a,b,c,white);tri(a,c,d,white)
}
for(let i=0;i<1080;i++)rand()
flush(false,"rock")
function tree(p,h,forest=false){
 // Leave a clearing up the ridge near each village.
 const a=Math.atan2(-p.z,p.x),r=Math.hypot(p.x,p.z)
 if(r>radius(a)+3&&abs(sin(3*a))<.062)return
 obstacle(p,.39+.048*h)
 let g=group(batch);g.position.copy(p);g.scale.setScalar(h)
 obj(g,tube,0x573827,V(0,.22,0),[.026,.6,.026])
 if(rand()<(forest?.98:.73)){
  const tint=pick([0x204936,0x33563b,0x234b42,0x486339])
  for(let j=0;j<6;j++){
   const w=(.222-j*.028)*h,base=.166+j*.134
   const col=new T.Color(tint).multiplyScalar(.58+j*.16)
   const top=p.clone().add(V(0,(base+.32-j*.024)*h,0))
   const edge=[]
   for(let k=0;k<14;k++){
    const a=k*tau/14+j*2.1,length=w*(k%2?.67:1)*(.87+.25*rand())
    edge.push(p.clone().add(V(cos(a)*length,h*(base+rand()*.069+(k%2?.06:0)),sin(a)*length)))
   }
   for(let k=0;k<14;k++)tri(top,edge[(k+1)%14],edge[k],col)
  }
 }else{
  const leaf=pick([0x799241,0x969837,0x94762c,0x66823e])
  for(let j=0;j<5;j++){
   const a=j*2.4,tip=V(cos(a)*.16,.49+j*.075,sin(a)*.16)
   rod(g,wood,V(0,.23,0),tip,.013)
   obj(g,ball,leaf,tip,[.23,.245,.214]).rotation.y=a
  }
 }
}
let sails=[]
function house(t,x,mill){
 let g=group(batch);g.position.copy(point(t,x,-1.5));g.rotation.y=t-.63;obstacle(g.position,mill?2.23:3.18)
 if(mill){
 obj(g,new T.CylinderGeometry(1.15,2,8,12),white,V(0,4,0))
 obj(g,cone,0xba4331,V(0,9,0),[1.9,2.5,1.9])
 let rotor=group();rotor.position.copy(g.localToWorld(V(0,7,1.95)));rotor.rotation.y=g.rotation.y
 let blades=group(rotor);sails.push(blades)
 for(let j=0;j<4;j++){
 let arm=group(blades);arm.rotation.z=j*PI/2
 box(arm,wood,V(0,2,0),.12,4,.14);box(arm,white,V(.38,2.7,0),.65,2.6,.09)
 }
 obj(blades,ball,wood,V(),[.32,.32,.32])
 }else{
 box(g,white,V(0,2,0),5,4,4)
 for(let j of [-1,1]){
 box(g,0x873e2c,V(j*1.36,4.8,0),3.5,.26,5).rotation.z=-j*.61
 box(g,0x643d28,V(j*2.35,2,2.03),.16,4,.14)
 box(g,0x643d28,V(0,3.75,2.08),4.95,.21,.18)
 for(let side of [-1,1])box(g,0x2a5145,V(j*1.45+side*.67,2.85,2.08),.28,1.13,.12)
 box(g,wood,V(j*1.45,2.2,2.17),1.32,.2,.3)
 box(g,wood,V(j*1.45,2.85,2.12),1,.085,.11)
 box(g,0xffc170,V(j*1.45,2.85,2.02),1,.96,.1)
 box(g,wood,V(j*1.45,2.85,2.1),.09,1,.1)
 }
 box(g,wood,V(0,2.2,2.02),1,2.5,.1)
 box(g,0x944834,V(1.7,5,1),.65,3,.7)
 box(g,white,V(0,4,0),2.85,2.85,3.98).rotation.z=PI/4
 }
}
for(let i=0;i<48;i++){
 let t=i*tau/48
 let zone=Math.floor(i/8)
 if(zone!==2&&zone!==4)house(t+.074,7,zone===1||i===0)
 if(zone===3||zone===0)house(t+.105,15,false)
 for(let j=0;j<(zone===4?9:zone===2?49:26);j++){
 let a=t+rand()*tau/48,x=5+rand()*42
 if(x<19&&(a-t>.042||i%8===0))continue
 tree(point(a,x,-.5),3+rand()*9,zone===2)
 }
 if(i%3===2)for(let j=0;j<7;j++){let a=t+j*.006;tree(point(a,-5),4+rand()*5)}
 for(let j=0;j<18;j++){
 let a=t+j*.007,x=i%3===1?3.45:-3.4
 if(j>=6&&j<12&&i%8!==0){
 let p=point(a,x)
 for(let k=0;k<4;k++)obstacle(point(a+k*.00175,x),.51)
 box(batch,wood,p,.16,2.36,.16).rotation.y=a
 for(let h of [.46,.91])rod(batch,0xaf6840,point(a,x,h),point(a+.007,x,h),.065)
 }
 }
 for(let j=0;j<(zone===4?160:58);j++){
 let a=t+rand()*.13,x=(rand()>.5?1:-1)*(3+rand()*4),p=point(a,x,-.045)
 if(i%8===0&&x>0&&abs(a-t-.042)<.018)continue
 let h=.15+rand()*.37
 obj(batch,cone,0x569829,p.clone().add(V(0,h/2,0)),[.065,h,.065])
 if(j%2)obj(batch,ball,pick([0xffcf19,0xfffcec,0xff693a,0xda8cff]),p.clone().add(V(0,h,0)),[.098,.087,.098])
 }
 bake()
 // Clumps along the road shoulder, with darker roots and pale seed heads.
 for(let j=0;j<300;j++){
  const a=t+rand()*tau/48,x=(rand()<.5?-1:1)*(2.79+rand()**2*3.75)
  if(i%8===0&&x>0&&abs(a-t-.042)<.017)continue
  const base=point(a,x,-.036)
  const h=.1+.32*rand(),col=pick([0x76932c,0xa7a33e,0x557324,0x8eab3e])
  for(let k=0;k<5;k++){
   const p=base.clone().add(V(rand()*.16,0,rand()*.18))
   tri(p,p.clone().add(V(.04,0,.02)),p.clone().add(V(.23*rand()-.08,h*(.6+.5*rand()),.18*rand()-.09)),col)
  }
 }
 flush(false)
}
// Small wooded islands, reeds and boulders along the shoreline.
for(let i=0;i<15;i++){
 const a=tau*i/15,r=130+rand()*45,p=V(cos(a)*r,-3,-sin(a)*r)
 obj(batch,ball,0x648143,p,[28,9,25])
 for(let j=0;j<12;j++)tree(p.clone().add(V(rand()*22-11,6,rand()*18-9)),4+rand()*10,true)
 bake(false)
}
for(let i=0;i<48;i++){
 const a=i*tau/48
 for(let j=0;j<6;j++){
  const p=point(a+rand()*.13,-40.65-rand()*.85,.3)
  obj(batch,ball,0x817d70,p,[.6,.47,.51])
  for(let k=0;k<9;k++)obj(batch,cone,0x7d8b32,p.clone().add(V(rand()*1.4,rand()*.28,rand()*.65)),[.042,1.2,.042])
 }
 for(let j=0;j<9;j++){
  let u=48+rand()*47
  tree(point(a+rand()*.13,u,-.52),5+rand()*7,true)
 }
 bake(false)
}
const bike=group(),red=0xae321c,metal=0xc5d4cf,skin=0xb96c43,ink=0x141d29
let wheels=[],legs=[];const fork=group(bike);fork.position.set(0,.36,-.55)
for(let s of [-1,1]){
 let hub=V(0,.36,s*.55),wheel=group(s<0?fork:bike);if(s>0)wheel.position.copy(hub);wheels.push(wheel)
 for(let [rad,w,c] of [[.327,.034,ink],[.292,.012,metal]])obj(wheel,new T.TorusGeometry(rad,w,8,42),c,V()).rotation.y=PI/2
 for(let j=0;j<18;j++)rod(wheel,metal,V(),V(0,.29*sin(j*tau/18),.29*cos(j*tau/18)),.004)
 rod(bike,ink,hub.clone().add(V(-.1,0,0)),hub.clone().add(V(.1,0,0)),.025)
 for(let x of [-.064,.064]){
 let a=hub.clone();a.x=x
 rod(bike,red,a,s===1?V(0,.82,.14):V(0,.76,-.42),.019)
 if(s===1)rod(bike,red,a,V(0,.33,0),.018)
 }
}
let crank=V(0,.33,0),seat=V(0,.84,.15),stem=V(0,.88,-.39)
for(let [a,b] of [[seat,crank],[seat,stem],[stem,crank],[stem,V(0,.74,-.43)]])rod(bike,red,a,b,.029)
rod(bike,metal,seat,V(0,.98,.18),.024)
obj(bike,ball,ink,V(0,.98,.16),[.15,.057,.2])
rod(bike,ink,stem,V(0,1,-.49),.025);const bars=group(bike)
bars.position.set(0,1,-.49)
rod(bars,metal,V(-.36,0,0),V(.36,0,0),.016)
for(const s of [-1,1]){
 rod(bars,ink,V(.228*s,0,0),V(.37*s,0,0),.026)
 rod(bars,ink,V(.21*s,0,0),V(.31*s,-.045,-.067),.009)
 rod(bike,metal,V(s*.063,.53,-.496),V(s*.063,.655,-.455),.022)
}
box(bars,ink,V(0,.022,0),.085,.038,.118)
box(bars,0xbcd7cb,V(0,.043,0),.071,.004,.086)
for(const y of [.28,.39])rod(bike,ink,V(.082,y,.55),V(.082,y-(y===.28?.04:-.04),0),.007)
obj(bike,tube,metal,crank,[.104,.025,.104]).rotation.z=PI/2
const bottle=group(bike);bottle.position.set(0,.517,-.058);bottle.rotation.x=-.54
obj(bottle,tube,white,V(),[.047,.18,.047])
obj(bottle,tube,0x22635a,V(0,.1,0),[.035,.038,.035])
const arms=[]
const tailLight=obj(bike,ball,red,V(0,.875,.22),[.055,.03,.035])
tailLight.material=tailLight.material.clone()
tailLight.material.emissive.set(0xff2004)
const motion=resetMotion()

const body=group(bike)
obj(body,ball,dark,V(0,1.08,.16),[.205,.17,.21])
obj(body,ball,0xcf491b,V(0,1.36,-.004),[.266,.41,.185]).rotation.x=-.56
rod(body,skin,V(0,1.54,-.14),V(0,1.74,-.23),.085)
obj(body,ball,skin,V(0,1.794,-.261),[.145,.188,.155])
obj(body,ball,0x402923,V(0,1.727,-.32),[.142,.124,.127])
obj(body,ball,ink,V(0,1.864,-.24),[.164,.147,.178])
obj(body,ball,0xffb329,V(0,1.935,-.262),[.189,.137,.219])
for(let x of [-.09,0,.09])obj(body,ball,ink,V(x,2.013-abs(x)*.19,-.24),[.022,.06,.16])
let bag=group(body);bag.position.set(0,1.405,.165);bag.rotation.x=-.55
box(bag,0x183544,V(),.35,.407,.175)
box(bag,0x27616b,V(0,-.045,.095),.31,.216,.065)
box(bag,0xd99848,V(0,.03,.135),.09,.055,.012)
for(let s of [-1,1]){
 let shoulder=V(.21*s,1.55,-.125),elbow=V(.32*s,1.295,-.221),hand=V(.3*s,1,-.49)
 const sleeve=rod(body,0xe35a26,shoulder,elbow,.089);obj(body,ball,0xe35a26,shoulder,[.108,.103,.1])
 arms.push({s,sleeve,shoulder,forearm:rod(body,skin,elbow,hand,.061),glove:obj(body,ball,ink,hand,[.067,.067,.085])})
 rod(body,ink,V(s*.14,1.6,-.08),V(s*.14,1.55,.16),.029)
 let hip=V(s*.121,1.065,.14)
 legs.push({s,hip,thigh:rod(bike,dark,hip,V(),.097),shin:rod(bike,skin,hip,V(),.06),sock:rod(bike,white,hip,V(),.057),shoe:obj(bike,ball,ink,V(),[.079,.065,.143]),arm:rod(bike,metal,crank,V(),.018)})
}
function link(o,a,b){let d=b.clone().sub(a);o.position.copy(a).lerp(b,.5);o.scale.y=d.length();o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())}
for(const x of [-.146,.146]){
 box(bag,0xbd8250,V(x,0,.105),.021,.389,.03)
 box(bag,0xe2c790,V(x,-.08,.118),.036,.05,.014)
}
box(bag,0xffdf94,V(0,-.114,.134),.205,.016,.011)
mats[metal].metalness=.53
mats[metal].roughness=.32
for(const limb of legs)limb.pedal=box(bike,ink,V(),.107,.023,.114)
function pedal(angle){
 const roughness=abs(x)>2.5?.028:.008
 const vibration=opts.reduce?0:roughness*sin(meters*4.1)*min(1,v/3)
 body.position.y=vibration-.033*Number(motion.braking&&v>0)
 body.position.x=sin(angle)*.018*motion.cadence/10
 body.rotation.z=-body.position.x*.34
 bars.rotation.y=-motion.bar
 bars.position.y=1+vibration*.55
 for(const {s,sleeve,shoulder,forearm,glove} of arms){
  const grip=V(.31*s,0,0).applyQuaternion(bars.quaternion).add(bars.position).sub(body.position)
  const elbow=V(.305*s,1.302,-.218+grip.z*.045)
  link(sleeve,shoulder,elbow);link(forearm,elbow,grip);glove.position.copy(grip)
 }

 for(let {s,hip,thigh,shin,sock,shoe,arm,pedal} of legs){
 let foot=V(.142*s,.403+s*.17*cos(angle),-.17*s*sin(angle)+.039)
 let d=foot.clone().sub(hip),k=hip.clone().lerp(foot,.5).addScaledVector(V(0,-d.z,d.y).normalize(),Math.sqrt(max(.001,.46**2-d.lengthSq()/4)))
 link(thigh,hip,k);link(shin,k,foot);link(sock,foot,foot.clone().lerp(k,.39));shoe.position.copy(foot)
 pedal.position.copy(foot).add(V(0,-.065,-.04))
 link(arm,V(s*.09,.33,0),foot.clone().add(V(0,-.065,-.04)))
 }
}
const $=id=>document.getElementById(id),keys={},panel=document.querySelector('article')
let t=.006,x=0,v=0,meters=0,mode=0,paused=false,lean=0
let home=true,photo=false,saveAt=0,autoHeld=false,frameTime=0,frames=0,lastScale=1,resetCamera=true
const touched=new Map(),held=new Set(),discovered=new Set(),mixer=createMixer()
const route=$('map').getContext('2d')
const climate={Low:[.78,0,89],Medium:[1.15,1024,145],High:[1.7,2048,218]}
const viewNames=['Follow','Side','Wide','Handlebar']
let noticeTimer
function notify(message){
 $('notice').textContent=message;$('notice').hidden=false
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,2100)
}
function save(){
 if(!home){
  const spot=parked||{t,x,yaw:motion.yaw}
  saveData.journey={...spot,meters,mode,time:time.value,places:[...discovered]}
 }
 if(!persist(saveData)&&!save.warned){save.warned=true;notify('Storage unavailable · progress is temporary')}
}
function quality(){
 const [,size]=climate[opts.quality]
 r.shadowMap.enabled=!!size
 sun.castShadow=!!size
 if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}
 sun.shadow.mapSize.setScalar(size||512)
 r.shadowMap.needsUpdate=true
 lastScale=1;resize()
 document.body.dataset.quality=opts.quality
}
function resize(){
 const dpr=Math.min(devicePixelRatio||1,climate[opts.quality][0])
 r.setPixelRatio(Math.max(.45,dpr*lastScale));r.setSize(innerWidth,innerHeight)
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 resetCamera=true
}
onresize=resize
quality()
function syncKeys(){
 for(const k of ['a','d','w','s'])keys[k]=held.has(k)||[...touched.values()].includes(k)
}
function release(){
 held.clear();touched.clear();syncKeys()
 for(const b of document.querySelectorAll('[data-key]'))b.classList.remove('active')
}
function muteState(){
 if(opts.sound)mixer.enable()
 $('enabled').checked=opts.sound
 $('waves').setAttribute('d',opts.sound?'M16 8q4 4 0 8M19 5q6 7 0 14':'m16 10 5 5m0-5-5 5')
 if(!opts.sound)mixer.mix(opts,false,0,false,0)
}
function menu(name){
 for(const id of ['settings','pausedMenu','confirm','tutorial'])$(id).hidden=id!==name
 $('back').hidden=!['settings','tutorial'].includes(name)
 panel.hidden=!name;panel.scrollTop=0
 if(name==='settings')for(const [k,val] of Object.entries(opts)){
  const field=$(k==='sound'?'enabled':k)
  if(typeof val==='boolean')field.checked=val
  else field.value=val
 }
}
function toggle(){
 if(home){menu(null);return}
 if(chat){closeChat();return}
 paused=!paused;release()
 document.body.classList.toggle('paused',paused)
 menu(paused?'pausedMenu':null)
 if(paused){save();mixer.mix(opts,false,0,false,0)}
 else{clock.getDelta();resetCamera=true}
}
function start(fresh=false){
 const j=fresh?null:saveData.journey
 home=false;paused=false;release();menu(null)
 document.body.classList.remove('home','paused')
 rideAgain();motion.yaw=j?.yaw??null
 t=j?.t??.006;x=j?.x??0;meters=j?.meters??0;mode=j?.mode??0;time.value=j?.time??0
 v=lean=0;autoHeld=opts.auto;resetCamera=true
 met.clear();discovered.clear();histories.forEach(h=>h.length=0)
 for(const id of j?.places||[])discovered.add(id)
 clock.getDelta();muteState();save()
}
$('start').onclick=()=>start()
$('prefs').onclick=$('options').onclick=()=>menu('settings')
$('guide').onclick=$('help').onclick=()=>menu('tutorial')
$('back').onclick=()=>menu(home?null:'pausedMenu')
$('pause').onclick=$('resume').onclick=toggle
$('reset').onclick=()=>menu('confirm')
$('cancel').onclick=()=>menu('pausedMenu')
$('clear').onclick=()=>start(true)
$('view').onclick=()=>{
 mode=(mode+1)%4
 notify(viewNames[mode]);save()
}
$('sound').onclick=()=>{opts.sound=!opts.sound;muteState();save()}
$('settings').oninput=e=>{
 const el=e.target,k=el.id==='enabled'?'sound':el.id
 opts[k]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value
 if(k==='quality')quality()
 if(k==='sound')muteState()
 if(k==='auto')autoHeld=opts.auto
 save()
}
function setPhoto(value){
 photo=value;release();document.body.classList.toggle('photo',photo)
 if(photo)mixer.mix(opts,false,0,false,0)
}
$('photo').onclick=()=>setPhoto(true)
r.domElement.onpointerdown=()=>{if(photo)setPhoto(false)}
const key=e=>({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d',' ':'s'})[e.key]||e.key.toLowerCase()
function down(k){
 if(k==='s')autoHeld=false
 if(k==='w'&&opts.auto)autoHeld=true
}
onkeydown=e=>{
 const k=key(e)
 if(e.isComposing)return
 if(chat){if(k==='escape')closeChat();return}
 if(e.repeat)return
 if(photo){if(['escape','h','p'].includes(k))setPhoto(false);return}
 if(!panel.hidden){
  if(k==='escape'||k==='p'){
   if(!$('confirm').hidden)menu('pausedMenu')
   else if(!$('back').hidden)$('back').click()
   else toggle()
  }
  return
 }
 if(home)return
 if(e.key===' '||e.key.startsWith('Arrow'))e.preventDefault()
 if(['b','f','1','2','r','g'].includes(k)){action(k);return}
 if(k==='e'){openChat();return}
 if(k==='h'){setPhoto(true);return}
 if(['p','escape'].includes(k)){toggle();return}
 if(k==='c')$('view').click()
 down(k);held.add(k);syncKeys()
}
onkeyup=e=>{held.delete(key(e));syncKeys()}
function loseFocus(){
 release();if(!home)save()
 if(photo)setPhoto(false)
 if(!home&&!paused&&!chat)toggle()
 if(chat)mixer.mix(opts,false,0,false,0)
}
onblur=loseFocus
document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()})
onpagehide=()=>{if(!home)save()}
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{
  if(paused||photo||home||chat)return
  e.preventDefault();b.setPointerCapture(e.pointerId)
  const k=b.dataset.key;down(k);touched.set(e.pointerId,k);syncKeys();b.classList.add('active')
 }
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
  touched.delete(e.pointerId);syncKeys();b.classList.toggle('active',[...touched.values()].includes(b.dataset.key))
 }
 b.oncontextmenu=e=>e.preventDefault()
}
function mapUpdate(){
 const c=route
 c.clearRect(0,0,144,144)
 const dot=(a,r,size,color)=>{
  c.beginPath();c.arc(72+r*cos(a),72-r*sin(a),size,0,tau);c.fillStyle=color;c.fill()
 }
 c.beginPath()
 for(let i=0;i<=128;i++){
  const a=i*tau/128,d=radius(a)*.2
  c.lineTo(72+d*cos(a),72-d*sin(a))
 }
 c.fillStyle='#466c6a';c.fill();c.lineWidth=4;c.strokeStyle='#f5dfb6';c.stroke()
 for(let i=0;i<6;i++){
  const a=i*span+.029
  dot(a,radius(a)*.2,7,discovered.has(i)?'#ffb85b':'#fff9e9')
 }
 const dist=min(63,(radius(t)+x)*.2)
 dot(t,dist,10,'#081e1a');dot(t,dist,7,'#ff8253')
 $('found').textContent=discovered.size+' / 6 PLACES'
}
const stops=[
 ['Lake Village','মায়া','আমি মায়া। এই লেকের ধারেই বড় হয়েছি। সামনের বাঁকে আমাদের পুরোনো বাতাসকলটা দেখেছ?','বাঁ দিকে নীল জল আর ডান দিকে লাল ছাদ একসঙ্গে দেখতে চাইলে একটু সামনে গিয়ে ক্যামেরা পাল্টাও।'],
 ['Windmill Hill','রাফি','ওই যে পাখাগুলো ঘুরছে, ওগুলো দিয়েই আমাদের গম ভাঙানো হতো।','এখানে বাতাস বেশ জোরে বয়। সামনে পাইনের বনে ঢুকলে গাছগুলো বাতাস আটকে দেয়।'],
 ['Pine Woods','নীলা','আমি এই বনের দেখভাল করি। লম্বা ছুঁচালো গাছগুলো পাইন।','সামনে যেখানে গাছের ফাঁকে লাল ছাদ দেখা যাবে, সেখান থেকেই পাহাড়ি গ্রাম শুরু।'],
 ['Hill Hamlet','সুমন','ওই ছোট্ট লাল ছাদের ঘরটা আমাদের। সাইকেল নিয়ে এতদূর এলে কেমন লাগল?','শীতকালে ছাদে বরফ জমে। তাই দেখবে, এখানকার প্রায় সব বাড়ির ছাদই খাড়া।'],
 ['Wildflower Meadow','তারা','আমার সবচেয়ে পছন্দের জায়গা এই মাঠ। দেখো তো, রাস্তার ধারে কয় রঙের ফুল পাও?','হলুদ, সাদা, কমলা আর বেগুনি। ফুলগুলো গাছে থাকলে মৌমাছিরাও খাবার পায়।'],
 ['Lake View','আরিফ','লেকটা এখান থেকে কত বড় দেখায়, তাই না? আর একটু গেলেই শুরুর গ্রাম।','ক্যামেরার বোতাম চেপে ওপর থেকে দেখো। পাহাড়ের গা ঘেঁষে রাস্তাটা কীভাবে ঘুরেছে বোঝা যায়।']
]
const span=tau/stops.length,people=[],met=new Set()
let near=null,chat=null,elapsed=0
function person(a,lane,id,local=false){
 const g=group(),limbs=[],shirt=[0xf8aa21,0x2797ab,0xeb5167,0x7584df,0x27a568,0xdd6231][id%6]
 const face=[0xc27a4c,0x91502e,0xe59c67][id%3],hair=id%2?0x291c21:0x522c22
 obj(g,ball,shirt,V(0,1.12,0),[.261,.413,.18])
 obj(g,tube,face,V(0,1.48,0),[.083,.17,.083])
 obj(g,ball,face,V(0,1.64,0),[.166,.204,.17])
 obj(g,ball,hair,V(0,1.746,-.038),[.189,.154,.184])
 if(id%2===0)obj(g,ball,hair,V(0,1.57,-.125),[.19,.243,.126])
 else obj(g,tube,shirt,V(0,1.788,.06),[.222,.035,.226])
 const mouth=box(g,0x76372b,V(0,1.575,.155),.066,.012,.013)
 for(let s of [-1,1]){
  obj(g,ball,ink,V(s*.069,1.66,.149),[.016,.022,.014])
  let leg=group(g),arm=group(g)
  leg.position.set(s*.106,.87,0);arm.position.set(s*.213,1.35,0)
  rod(leg,dark,V(),V(0,-.796,0),.092)
  obj(leg,ball,ink,V(0,-.79,.035),[.105,.085,.175])
  rod(arm,shirt,V(),V(0,-.29,0),.085)
  rod(arm,face,V(0,-.29,0),V(0,-.58,0),.06)
  obj(arm,ball,face,V(0,-.6,0),[.07,.085,.069])
  arm.rotation.z=s*.13
  limbs.push({leg,arm,s})
 }
 people.push({mouth,g,a,lane,id,limbs,local})
}
stops.forEach((_,i)=>person(.029+i*span,i%2? -2.72:2.72,i,true))
for(let i=0;i<48;i++)person(.084+i*tau/48,i%2?2.72:-2.72,i)
function updatePeople(dt){
 if(!chat)elapsed+=dt
 near=null
 for(let p of people){
  let {id,g,lane,limbs,local}=p
  let phase=elapsed*.16+id,a=p.a+(local?0:.024*sin(phase))
  let ahead=Math.atan2(sin(a-t),cos(a-t))*270
  g.visible=abs(ahead)<82
  if(!g.visible)continue
  g.position.copy(point(a,lane))
  let wave=local&&g.position.distanceTo(point(t,x))<14
  if(wave&&abs(ahead)<12)near=p
  if(local)g.lookAt(point(t,x).setY(g.position.y))
  else g.lookAt(point(a+Math.sign(cos(phase))*.001,lane).setY(g.position.y))
  for(let {leg,arm,s} of limbs){
   leg.rotation.x=local?0:s*.4*sin(33*sin(phase))
   arm.rotation.x=-leg.rotation.x*.85
   arm.rotation.z=wave&&s===1?2.48+.24*sin(elapsed*6):s*.13
  }
 }
 let zone=Math.floor(((t%tau+tau)%tau)/span)%6
 if(!home&&abs(x)<10&&abs(Math.atan2(sin(t-zone*span-.029),cos(t-zone*span-.029)))<.061)discovered.add(zone)
 $('area').textContent=x<=-33?'Lakeshore':x< -3?'Lake Slope':x>83?'Summit':x>3?'Hillside':stops[zone][0]
 $('talk').hidden=!near
 if(near)$("who").textContent=stops[near.id][1]+' • কথা বলুন'
}
function openChat(){
 if(!near||paused||chat||state==='sit'||state==='approach')return
 release();lastSize="";chat=near;walker.visible=false;bike.visible=false;met.add(chat.id);v=0
 for(let k in keys)keys[k]=false
 let [area,name,line]=stops[chat.id]
 $('place').textContent=area+'  ·  '+met.size+'/6'
 $('name').textContent=name
 $('jump').textContent='যাই • '+stops[(chat.id+1)%6][0]+' →'
 document.body.classList.add('chatting');showHistory();speakingUntil=performance.now()+1300
}
function closeChat(){
 activeRequest?.abort();activeRequest=null
 $('question').blur()
 if(chat)chat.mouth.scale.y=.012
 resetCamera=true;chat=null;walker.visible=state==='walk';bike.visible=true;document.body.classList.remove('chatting')}
$('talk').onclick=openChat
$('bye').onclick=closeChat
// Only the optional game server advertises this endpoint in its HTML.
const endpoint=document.querySelector('meta[name=alpine-chat]')?.content
if(endpoint==='/ask'&&/^https?:$/.test(location.protocol)){
 fetch('/chat-ready').then(res=>res.ok?res.json():null).then(data=>{
  if(data?.ready===true)$('ask').hidden=false
 }).catch(()=>{})
}
const histories=stops.map(()=>[])
let activeRequest=null,speakingUntil=0
function bubble(text,kind=''){
 const el=document.createElement('div')
 el.className=kind;el.textContent=text
 $('thread').append(el)
 $('thread').scrollTop=$('thread').scrollHeight
 return el
}
function showHistory(){
 const messages=histories[chat.id]
 if(!messages.length)messages.push(stops[chat.id][2])
 $('thread').replaceChildren()
 messages.forEach((text,i)=>bubble(text,i%2?'mine':''))
 $('question').value=''
 $('send').disabled=false
 showChoices(null)
}
function showChoices(node){
 const id=chat.id
 $('choices').replaceChildren()
 for(const [q,a,next] of replies(id,node,stops[id][3])){
  const b=document.createElement('button')
  b.textContent=q
  b.onclick=()=>{
   record(id,q,a);bubble(q,'mine');bubble(a);speakingUntil=performance.now()+2100
   showChoices(next)
  }
  $('choices').append(b)
 }
 $('thread').scrollTop=$('thread').scrollHeight
}
function record(id,question,answer){
 const log=histories[id]
 log.push(question,answer)
 if(log.length>31)log.splice(1,2)
}
$('ask').onsubmit=async e=>{
 e.preventDefault()
 const question=$('question').value.trim()
 if(!chat||!question||activeRequest||$('ask').hidden)return
 const id=chat.id,request=new AbortController()
 const remembered=recall(histories[id],question)
 if(remembered){
  record(id,question,remembered);bubble(question,"mine");bubble(remembered)
  $("question").value="";speakingUntil=performance.now()+1500;return
 }
 activeRequest=request
 $('question').value=''
 $('send').disabled=true

 bubble(question,'mine')
 const reply=bubble('ভাবছি…')
 let answer=''
 const timer=setTimeout(()=>request.abort(),150000)
 try{
  const res=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,messages:[...histories[id].slice(-7),question]}),signal:request.signal})
  if(!res.ok)throw Error('Unavailable')
  const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   if(request!==activeRequest)return
   answer+=value
   reply.textContent=answer.trim()||'ভাবছি…'
   speakingUntil=performance.now()+700
   $('thread').scrollTop=$('thread').scrollHeight
  }
  if(!answer.trim())throw Error('Empty')
  record(id,question,answer.trim())
 }catch{
  if(request===activeRequest){
   $('ask').hidden=true
   reply.className='error'
   reply.textContent='উত্তর আসেনি। অনলাইন গেমে একটু পরে আবার পাঠান।'
   if(!$('question').value)$('question').value=question
   $('thread').scrollTop=$('thread').scrollHeight
  }
 }finally{
  clearTimeout(timer)
  if(request===activeRequest){activeRequest=null;$('send').disabled=false}
 }
}
$('exit').onclick=closeChat
$('jump').onclick=()=>{
 rideAgain();motion.yaw=null;let next=.006+(chat.id+1)*span
 t+=((next-t)%tau+tau)%tau;x=lean=0;near=null;$("talk").hidden=true;closeChat()
}
let lastFrame=0,lastSize='',lastTalking=false
function renderChat(){
 const size=innerWidth+'x'+innerHeight
 const current=performance.now()
 const talking=current<speakingUntil
 if(size===lastSize&&talking===lastTalking&&(!talking||current-lastFrame<100))return
 lastSize=size;lastFrame=current;lastTalking=talking
 const g=chat.g,p=g.position
 const now=performance.now(),speaking=now<speakingUntil
 chat.mouth.scale.y=speaking?.018+.027*abs(sin(now*.019)):.012
 for(const {arm,s} of chat.limbs){
  arm.rotation.z=s*(speaking?.35+.15*sin(now*.005):.14)
  arm.rotation.x=speaking&&s===1?-.65:.04*sin(now*.003)
 }
 cam.position.copy(p).addScaledVector(g.getWorldDirection(V()),innerWidth<600?2.35:1.85)
 cam.position.y+=1.56
 cam.lookAt(p.clone().add(V(0,innerWidth<600?.95:1.33,0)))
 if(innerWidth>=600)cam.translateX(.5)
 sky.position.copy(cam.position)
 renderWorld()
}

// Six roadside tea stalls, each with its own level terrace.
const cafes=[],pine=0x16524b,cream=0xffedbd
function sign(g,text,w,h,p,angle=0){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*h/w)
 const c=canvas.getContext('2d')
 c.fillStyle='#123e39';c.fillRect(0,0,1024,canvas.height)
 c.strokeStyle=c.fillStyle='#ffe4a3';c.lineWidth=6;c.strokeRect(10,10,1004,canvas.height-20)
 c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.floor(canvas.height*.55)+'px Georgia'
 c.fillText(text,512,canvas.height*.51,952)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
 mesh.position.copy(p);mesh.rotation.y=angle;g.add(mesh)
}
function chair(g){
 box(g,wood,V(0,.44,0),.58,.08,.56)
 for(const s of [-1,1]){
  for(const z of [-.22,.22])box(g,pine,V(s*.235,.22,z),.055,.45,.055)
  box(g,pine,V(s*.235,.69,-.235),.055,.6,.055)
 }
 for(const y of [.74,.91])box(g,wood,V(0,y,-.24),.56,.13,.05)
}
for(let i=0;i<6;i++){
 const a=i*span+.042,g=group()
 g.position.copy(point(a,0,.24)).add(V(cos(a),0,-sin(a)).multiplyScalar(5.1))
 g.rotation.y=a-Math.PI/2
 cafes.push({a,g})
 for(let j=-2;j<=2;j++)obstacle(g.localToWorld(V(j,0,-1.55)),1.46)
 obstacle(g.position,1.42)
 box(g,wood,V(0,-.33,-.95),6,.6,5.6)
 for(let j=0;j<19;j++)box(g,j%2?0xc68a55:0xd89d68,V(0,-.03,1.76-j*.30),6,.06,.29)
 box(g,cream,V(0,1.46,-2.57),5.2,2.92,2.14)
 box(g,pine,V(0,1.57,-1.48),4.63,1.69,.09)
 box(g,wood,V(0,1,-1.25),4.9,.13,.69)
 for(let j=0;j<15;j++){
  box(g,j%2?0x99502d:0xac603a,V(-2.24+j*.32,.48,-1.39),.31,.94,.27)
  let awning=j%2?cream:0xcf482a
  box(g,awning,V(-2.52+j*.36,2.7,-.93),.36,.13,1.72).rotation.x=.26
  box(g,awning,V(-2.52+j*.36,2.36,-.11),.36,.25,.10)
 }
 box(g,pine,V(0,3,-2.5),5.52,.21,2.62)
 sign(g,'LAKE  •  CAFÉ',4.28,.78,V(0,3.21,-1.08))
 sign(g,'TEA    /    COFFEE',2.04,.4,V(-1.12,1.96,-1.41))
 sign(g,'CAFÉ',1.7,.66,V(2.63,2,-2.48),PI/2)
 for(const s of [-1,1]){
  box(g,wood,V(s*2.47,1.18,-.34),.12,2.36,.12)
  obj(g,tube,0xc15435,V(s*2.3,.24,.94),[.27,.48,.27])
  obj(g,ball,0x5c9835,V(s*2.3,.68,.94),[.39,.5,.39])
 }
 for(let j=0;j<6;j++)obj(g,tube,[cream,0xbc5432,0xeab646][j%3],V(-2+j*.31,1.23,-1.16),[.114,.33,.114])
 box(g,ink,V(1.4,1.39,-1.16),1,.64,.48)
 box(g,metal,V(1.4,1.51,-.91),.92,.21,.06)
 for(let s of [-1,1])obj(g,tube,cream,V(1.4+s*.21,1.18,-.87),[.09,.18,.09])
 chair(g)
 obj(g,tube,wood,V(.26,.74,.84),[.475,.085,.475])
 obj(g,tube,pine,V(.26,.36,.84),[.06,.72,.06])
 obj(g,tube,pine,V(.26,.045,.84),[.29,.09,.29])
}
// Merge the static café structure, keeping textured placards separate.
for(const {g} of cafes){
 g.updateMatrixWorld()
 for(const piece of [...g.children])if(!piece.material?.map)batch.attach(piece)
 bake()
}
const walker=group(),upper=group(walker),joints=[]
for(const item of [body.children[0],body.children[1],bag]){
 let copy=item.clone();copy.position.sub(V(0,1.08,.16));upper.add(copy)
}
upper.rotation.x=.54
const head=group(walker)
rod(head,skin,V(0,-.28,0),V(0,-.09,0),.082)
obj(head,ball,skin,V(),[.161,.191,.163])
obj(head,ball,0x472b20,V(0,-.104,-.036),[.148,.089,.134])
obj(head,ball,skin,V(0,-.026,-.152),[.026,.032,.026])
box(head,0xc87959,V(0,-.085,-.164),.066,.013,.009)
obj(head,ball,ink,V(0,.082,.047),[.169,.119,.163])
obj(head,ball,0xffb329,V(0,.149,0),[.197,.117,.216])
for(const x of [-.09,0,.09])obj(head,ball,ink,V(x,.222-abs(x)*.22,0),[.023,.045,.164])
for(let s of [-1,1]){
 obj(head,ball,ink,V(.059*s,.012,-.146),[.014,.019,.014])
 box(head,0x452819,V(.058*s,.049,-.146),.053,.011,.015)
 obj(head,ball,skin,V(.142*s,-.012,0),[.034,.048,.032])
 const part=(c,w)=>rod(walker,c,V(),V(0,1,0),w)
 joints.push({s,thigh:part(dark,.097),shin:part(skin,.067),sock:part(white,.066),shoe:obj(walker,ball,ink,V(),[.09,.071,.156]),sleeve:part(red,.089),arm:part(skin,.061),hand:obj(walker,ball,skin,V(),[.073,.083,.073])})
}
const stool=group(),cup=group(walker)
chair(stool)
obj(cup,tube,cream,V(),[.084,.15,.084])
const liquid=obj(cup,tube,0x582714,V(0,.075,0),[.074,.003,.074])
obj(cup,new T.TorusGeometry(.05,.013,7,16),cream,V(-.092,0,0))
let state='ride',parked,shop,phase=0,step=0,drink='',sip=0,servings=0,origin=V(),destination=V(),lastUI=''
function nearest(){
 let best=Infinity,result
 for(const c of cafes){
  let d=Math.atan2(sin(c.a-t),cos(c.a-t))*270
  if(abs(d)<abs(best)){best=d;result=c}
 }
 return {c:result,d:best}
}
function change(next){
 release();resetCamera=true;state=next;phase=0;bike.visible=true
 body.visible=next==='ride'
 for(const leg of legs)for(const part of [leg.thigh,leg.shin,leg.sock,leg.shoe])part.visible=body.visible
 walker.visible=next!=='ride';stool.visible=next==='sit'&&!shop;cup.visible=!!drink&&next==='sit'
 document.body.classList.toggle('resting',next==='sit'||next==='approach')
 document.body.classList.toggle('walking',next==='walk')
 for(const k in keys)keys[k]=false
 lastUI='';controls()
}
function rideAgain(){
 Object.assign(motion,resetMotion())
 if(parked){t=parked.t;x=parked.x;motion.yaw=parked.yaw}
 parked=shop=null;v=lean=0;drink='';sip=0;change('ride')
}
function action(k){
 if(home||photo)return
 if(paused||chat)return
 if(k==='g'&&state==='ride'){rideAgain();x=0;controls();return}
 if(k==='b'){
  if(state!=='ride'){rideAgain();return}
  parked={t,x,yaw:motion.yaw};v=lean=0
  walkYaw=motion.yaw??road(t,x).yaw
  // Park on level ground along the shoreline, leaving the seat clear.
  if(x<=-33){
   const a=t+.008
   bike.position.copy(point(a,-36,.01))
   bike.rotation.set(0,road(a,-36).yaw,.09,'YXZ')
   parked.t=a;parked.x=-36
  }else bike.rotation.z=.09
  fork.rotation.y=0
  for(const angle of [-PI/2,PI/2,0,PI]){
   const p=offset(t,x,walkYaw+angle,.94)
   if(p.x>=shore&&p.x<=summit&&!blocked(p.t,p.x)){t=p.t;x=p.x;break}
  }
  change('walk')
 }else if(k==='f'&&state==='walk'){
  const {c,d}=nearest()
  shop=abs(d)<15&&abs(x)<4?c:null
  if(shop){
   origin.copy(point(t,x));destination.copy(shop.g.position)
   change('approach')
  }else{
   stool.position.copy(point(t,x));stool.rotation.y=t-PI/2;change('sit')
  }
 }else if(k==='f'&&state==='sit'){
  if(shop){t=shop.a;x=1.83}shop=null;drink='';sip=0;change('walk')
 }else if(state==='sit'&&shop&&!sip&&['1','2','r'].includes(k)){
  if(k==='r'&&(!drink||servings>=3))return
  if(k!=='r'){
   drink=k==='1'?'চা':'কফি';servings=0
   liquid.material=mats[k==='1'?0xbd5a14:0x48210e]??=new T.MeshStandardMaterial({color:k==='1'?0xbd5a14:0x48210e})
  }
  sip=.001;cup.visible=true;controls()
 }
}
function controls(){
 let items=[],note=''
 const d=nearest().d,nearby=abs(d)<15&&abs(x)<4
 if(state==='ride')items=[['b',x<=-33?'লেকের ধারে নামি':'সাইকেল থেকে নামি']]
 if(state==='ride'&&motion.yaw!==null)items.push(['g','রাস্তায় ফিরি'])
 if(state==='walk')items=[['b','সাইকেলে ফিরি'],['f',nearby?'☕ ক্যাফেতে বসি':x<=-33?'লেকের ধারে বসি':'বসি']]
 if(state==='approach')items=[['b','সাইকেলে ফিরি']]
 if(state==='sit'){
  if(shop){
   note=drink?(sip?drink+' খাচ্ছি…':servings===3?drink+' শেষ':drink+' • আরও '+(3-servings)+' চুমুক'):'কী খাবে?'
   if(drink&&!sip&&servings<3)items.push(['r','আরেক চুমুক'])
   if(!sip)items.push(['1','চা'],['2','কফি'])
  }
  items.push(['f','উঠি'],['b','সাইকেলে ফিরি'])
 }
 const key=JSON.stringify([items,note,state,nearby])
 if(lastUI===key)return
 lastUI=key
 const bar=$('breaks');bar.replaceChildren()
 if(note){const n=document.createElement('div');n.id='drinknote';n.textContent=note;bar.append(n)}
 for(const [k,label] of items){
  const btn=document.createElement('button')
  if(k==='1'||k==='2'||k==='r'||k==='f'&&nearby||state==='ride'&&nearby)btn.className='gold'
  btn.style.borderRadius='24px';btn.innerHTML='<kbd>'+k.toUpperCase()+'</kbd>'+(state==='ride'&&nearby?'☕ ':'')+label
  btn.onclick=()=>action(k);bar.append(btn)
 }
}
change('ride')
function pose(dt,moving){
 const sitting=state==='sit'
 if(sip){
  sip+=dt
  if(sip>=2.6){sip=0;servings++;controls()}
 }
 const lift=sip?min(1,sip/.9,(2.6-sip)/.9):0
 const tilt=sip?max(0,1-abs(1.3-sip)/.5):0
 cup.position.copy(V(-.26,.866,-.575)).lerp(V(-.018,1.245,-.287),lift)
 cup.rotation.x=.58*tilt
 liquid.position.y=.071-.035*servings
 let hipY=sitting?.579:.941+.022*abs(sin(step))*moving
 upper.position.y=hipY;head.position.set(0,hipY+.807,-.024);head.rotation.x=.08*lift
 upper.rotation.x=.54-.06*lift
 for(const j of joints){
  const s=j.s,swing=sin(step)*s*moving
  const hip=V(s*.12,hipY,0)
  const foot=V(s*.15,.072+(sitting?0:max(0,cos(step)*s)*.14*moving),sitting?-.48:swing*.33)
  const knee=sitting?V(s*.15,.55,-.435):hip.clone().lerp(foot,.5).add(V(0,0,-.08-.11*(foot.y-.072)*6))
  link(j.thigh,hip,knee);link(j.shin,knee,foot);link(j.sock,foot,foot.clone().lerp(knee,.36));j.shoe.position.copy(foot)
  const shoulder=V(.21*s,hipY+.565,0)
  const hand=sitting?V(.16*s,.67,-.37):V(s*.29,hipY-.057,-.05-swing*.27)
  if(s===-1&&sip)hand.lerp(cup.position.clone().add(V(-.12,0,0)),min(1,sip*5,(2.6-sip)*5))
  const elbow=shoulder.clone().lerp(hand,.5)
  const offset=Math.sqrt(max(.001,.347**2-shoulder.distanceToSquared(hand)/4))
  const bend=V(s*.45,hand.z,shoulder.y-hand.y).normalize()
  elbow.addScaledVector(bend,offset)
  link(j.sleeve,shoulder,elbow);link(j.arm,elbow,hand);j.hand.position.copy(hand)
 }
}
let walkYaw=0
function onFoot(dt){
 phase+=dt
 let moving=0
 if(state==='walk'){
  const forward=Number(!!keys.w)-Number(!!keys.s),right=Number(!!keys.d)-Number(!!keys.a)
  walkYaw-=right*dt*1.94
  const ds=dt*2.65*forward/(1+abs(gradeAt(t,x,walkYaw)))
  const next=offset(t,x,walkYaw,ds)
  if(next.x>=shore&&next.x<=summit&&!blocked(next.t,next.x)){
   t=next.t;x=next.x;moving=forward
  }
  walker.position.copy(point(t,x))
  walker.rotation.y=walkYaw
 }else if(state==='approach'){
  const f=min(1,phase*3.2/origin.distanceTo(destination))
  walker.position.lerpVectors(origin,destination,f)
  const diff=destination.clone().sub(origin)
  walker.rotation.y=Math.atan2(-diff.x,-diff.z)
  moving=1
  if(f>=1){moving=0;change('sit')}
 }
 if(state==='sit'){
  const frame=shop?shop.g:stool
  walker.position.copy(frame.position)
  walker.rotation.y=frame.rotation.y+PI
  const wide=cam.aspect<.8?1.32:1
  cam.position.copy(frame.localToWorld(shop?V(1.15*wide,1.48,2.32*wide):V(-1.37*wide,1.54,-2.68*wide)))
  keepAboveGround()
  cam.lookAt(frame.localToWorld(shop?V(.05,1,.06):V(.12,1.04,1.68)))
 }else{
  const dir=V(-sin(walkYaw),0,-cos(walkYaw)),side=V(-dir.z,0,dir.x)
  cam.position.copy(walker.position).addScaledVector(dir,-3.4).addScaledVector(side,-1.08)
  cam.position.y+=1.96;keepAboveGround()
  cam.lookAt(walker.position.clone().add(V(0,1.15,0)).addScaledVector(dir,1.15))
 }
 step+=dt*8*moving;pose(dt,moving)
 sky.position.copy(cam.position)
 sun.target.position.copy(walker.position);sun.position.copy(walker.position).add(lightVector)
 for(const b of sails)b.rotation.z+=opts.reduce?0:dt*.38
 renderWorld()
}

const pov=group(cam)
scene.add(cam)
pov.position.set(0,-.304,-.54)
for(const piece of bars.children)pov.add(piece.clone())
for(const s of [-1,1]){
 obj(pov,ball,ink,V(.287*s,0,0),[.062,.053,.082])
 rod(pov,skin,V(.3*s,-.02,.04),V(.37*s,-.15,.29),.052)
}
rod(pov,ink,V(),V(0,-.15,.12),.023)
const filteredEye=V(),filteredAim=V(),desiredEye=V(),desiredAim=V()
let viewBlend=0,elapsedReal=0
function rideCamera(pos,dir,side,dt){
 const first=mode===3&&!home
 const factor=opts.reduce?1:1-Math.exp(-dt*6*opts.sensitivity)
 viewBlend=resetCamera?Number(first):viewBlend+(Number(first)-viewBlend)*factor
 const portrait=cam.aspect<.8
 let sideways=[1.32,3.65,.2,0][mode],back=[4.7,1.95,7.5,-.26][mode]
 if(home){
  sideways=portrait?1.5:3.58
  back=portrait?5.6:3.55
 }
 const extra=first?1:max(1,Math.sqrt(.86/cam.aspect))
 if(!home&&abs(x)<3)sideways=min(sideways,max(.35,3.2-x)/extra)
 desiredEye.copy(dir).multiplyScalar(-back*extra).addScaledVector(side,sideways*extra)
 desiredEye.y+=home?1.87:first?1.81:mode===2?4.05:2.04
 desiredAim.copy(dir).multiplyScalar(home?1.1:first?5:mode===1?.35:2.1)
 desiredAim.y+=home?(portrait?.92:1.53):first?1.12:1.65
 if(home&&!portrait)desiredAim.addScaledVector(side,-2.3)
 if(home&&portrait)desiredAim.y-=1.35
 // Follow relative to the contact patch so the rider stays framed at speed.
 filteredEye.lerp(desiredEye,resetCamera?1:factor)
 filteredAim.lerp(desiredAim,resetCamera?1:factor)
 resetCamera=false
 cam.position.copy(pos).add(filteredEye)
 keepAboveGround()
 cam.lookAt(desiredAim.copy(pos).add(filteredAim))
 pov.visible=first&&viewBlend>.71
 pov.rotation.y=-motion.bar
 pov.scale.x=min(1,cam.aspect*.8)
 pov.position.y=-.246+(opts.reduce?0:body.position.y*.45)
 bike.visible=viewBlend<.72
 sky.position.copy(cam.position)
}
function renderWorld(){
 const level=opts.quality,range=climate[level][2]
 for(const patch of patches){
  const distance=patch.center.distanceTo(cam.position)-patch.size
  patch.o.visible=distance<(patch.detail?range*.43:range)
  patch.o.castShadow=patch.o.visible&&patch.shadows&&distance<35
 }
 for(const {g} of cafes)g.visible=g.position.distanceTo(cam.position)<range*.7
 for(const b of sails)b.parent.visible=b.parent.position.distanceTo(cam.position)<range
 const mirror=level==='High'&&x<22&&lastScale>.7
 sky.userData.reflect(r,cam,mirror)
 r.render(scene,cam)
}
function sample(dt){
 if(dt<=0||dt>2)return
 frameTime+=dt;frames++
 if(frameTime<2)return
 const ms=1000*frameTime/frames
 document.body.dataset.frameMs=ms.toFixed(1)
 const scale=ms>40?max(.63,lastScale-.13):ms<19?min(1,lastScale+.05):lastScale
 if(scale!==lastScale){lastScale=scale;resize()}
 frameTime=frames=0
}
const clock=new T.Clock()
function run(){
 if(!document.getElementById('retry').hidden)return
 requestAnimationFrame(run)
 const raw=clock.getDelta(),dt=min(.6,raw)
 if(paused||photo||document.hidden)return
 if(!home&&!chat)sample(raw)
 elapsedReal+=dt
 if(!home&&elapsedReal-saveAt>3){saveAt=elapsedReal;save()}
 if(!home||!opts.reduce)time.value+=dt
 sunlight();scene.fog.density=(x< -3?.0036:.00435)+dusk.value*.00072
 updatePeople(dt)
 pov.visible=false
 mixer.mix(opts,!home&&!chat,v,abs(x)>2.6,shop?1:max(0,1-abs(nearest().d)/10)*.32*(abs(x)<9))
 if(chat){renderChat();return}
 if(!home){controls();mapUpdate()}
 if(state!=='ride'){onFoot(dt);return}
 Object.assign(motion,{t,x,v,meters})
 if(!home)advance(motion,dt,autoHeld?{...keys,w:true}:keys,blocked)
 ;({t,x,v,meters}=motion)
 $('elev').textContent=Math.round(ground(t,x))
 const yaw=motion.yaw??road(t,x).yaw,grade=gradeAt(t,x,yaw)
 const dir=V(-sin(yaw),0,-cos(yaw)),side=V(-dir.z,0,dir.x)
 const pos=point(t,x,.005)
 $('speed').textContent=Math.round(v*3.6);$('distance').textContent=(meters/1000).toFixed(2)
 $('grade').textContent=(grade>=0?'+':'')+Math.round(grade*100)+'%'
 bike.position.copy(pos)
 bike.rotation.set(Math.asin(grade),yaw,-motion.roll,'YXZ')
 fork.rotation.y=-motion.bar
 tailLight.material.emissiveIntensity=motion.braking?3:.12
 pedal(motion.crank);wheels.forEach(w=>w.rotation.x=-motion.spin)
 dir.y=grade/Math.sqrt(1-grade*grade)*.7
 for(let b of sails)b.rotation.z+=opts.reduce?0:dt*.38
 rideCamera(pos,dir,side,dt)
 sun.target.position.copy(pos);sun.position.copy(pos).add(lightVector)
 renderWorld()
}

if(saveData.journey){
 $('start').textContent='Continue Journey'
 $('summary').textContent=(saveData.journey.meters/1000).toFixed(2)+' km ridden  ·  '+saveData.journey.places.length+' of 6 places visited'
}
run()
document.body.classList.remove('loading')
