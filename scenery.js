import * as T from 'three'
const pixels=new Uint8Array(256*256)
let seed=42
for(let i=0;i<pixels.length;i++){
 seed=seed*16807%2147483647
 pixels[i]=seed%256
}
const noise=new T.DataTexture(pixels,256,256,T.RedFormat)
noise.wrapS=noise.wrapT=T.RepeatWrapping
noise.generateMipmaps=true
noise.minFilter=T.LinearMipmapLinearFilter
noise.magFilter=T.LinearFilter
noise.needsUpdate=true
export const time={value:0}
export const dusk={value:.8}
const uniforms={dusk,grain:{value:noise},clock:time}
const shader=`
 uniform sampler2D grain;
 uniform float clock,dusk;
 varying vec3 pos;
 float n(vec2 p){return texture2D(grain,p/256.).r;}
 float fbm(vec2 p){return .51*n(p)+.27*n(p*2.23)+.15*n(p*4.67)+.07*n(p*9.63);}
 vec3 lightDir(){return normalize(vec3(-.32,.64-.45*dusk,-1.));}
 vec3 skyColor(vec3 d){
  vec3 sun=lightDir();
  float glow=max(dot(d,sun),0.);
  vec3 base=mix(vec3(1.,.917,.762),vec3(.18,.53,.845),smoothstep(-.045,.65,d.y));
  vec3 evening=mix(vec3(1.,.675,.375),vec3(.28,.405,.586),smoothstep(-.02,.61,d.y));
  base=mix(base,evening,dusk);
  vec2 p=d.xz/max(.03,d.y+.04)*2.35+vec2(clock*.012,0.);
  float cloud=fbm(p+.6*fbm(p*1.3));
  base=mix(base,mix(mix(vec3(.82,.857,.90),vec3(.79,.54,.465),dusk),mix(vec3(1.,.997,.94),vec3(1.,.85,.65),dusk),smoothstep(.52,.8,cloud)),
   smoothstep(.48,.7,cloud)*smoothstep(.01,.23,d.y));
  return base+vec3(1.,.79,.52)*(.3*pow(glow,17.)+.29*pow(glow,180.)+smoothstep(.99955,.99965,glow));
 }
`
function surface(geo,frag){
 return new T.Mesh(geo,new T.ShaderMaterial({uniforms,side:T.DoubleSide,
 vertexShader:`varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:shader+frag}))
}
export function atmosphere(scene){
 const sky=surface(new T.SphereGeometry(550,32,24),`void main(){gl_FragColor=vec4(skyColor(normalize(pos)),1.);}`)
 const water=surface(new T.CircleGeometry(290,128).rotateX(-Math.PI/2),`
 uniform sampler2D mirror;
 uniform bool hasMirror;
 uniform mat4 projected;
 void main(){
  vec3 d=normalize(pos-cameraPosition);
  vec2 q=pos.xz*vec2(.95,3.1);
  float ripple=fbm(q+clock*.58)+fbm(q*2.5-vec2(.2,.47)*clock)-1.;
  vec3 reflected=reflect(d,normalize(vec3(ripple*.15,1.,ripple*.21)));
  float fresnel=pow(1.-abs(d.y),3.);
  vec3 col=mix(vec3(.072,.47,.477),vec3(.15,.67,.654),fbm(pos.xz*.157)+ripple*.36);
  vec3 env=skyColor(reflected);
  vec4 uv=projected*vec4(pos,1.);
  vec2 st=uv.xy/uv.w*.5+.5+vec2(.008,.038)*ripple;
  if(hasMirror&&all(greaterThan(st,vec2(0.)))&&all(lessThan(st,vec2(1.))))
   env=mix(env,texture2D(mirror,st).rgb,.78);
  col=mix(col,env,.24+.63*fresnel);
  float shine=max(dot(reflected,lightDir()),0.);
  col+=vec3(1.,.92,.69)*pow(shine,160.)*.53;
  gl_FragColor=vec4(mix(col,mix(vec3(.77,.86,.87),vec3(.99,.77,.58),dusk),smoothstep(65.,270.,length(pos-cameraPosition))),1.);
 }`)
 const target=new T.WebGLRenderTarget(384,224)
 const mirrorCam=new T.PerspectiveCamera(),projected=new T.Matrix4()
 Object.assign(uniforms,{mirror:{value:null},projected:{value:projected},hasMirror:{value:false}})
 let last=-10
 sky.userData.reflect=(r,cam,enabled)=>{
  uniforms.hasMirror.value=enabled
  if(!enabled||time.value-last<.15)return
  last=time.value
  mirrorCam.copy(cam)
  mirrorCam.position.y*=-1
  const look=cam.getWorldDirection(new T.Vector3())
  look.y*=-1
  mirrorCam.lookAt(look.add(mirrorCam.position))
  mirrorCam.updateMatrixWorld()
  projected.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
  water.visible=false;sky.visible=false
  const bg=scene.background,shadows=r.shadowMap.autoUpdate
  scene.background=scene.fog.color;r.shadowMap.autoUpdate=false
  r.setRenderTarget(target);r.render(scene,mirrorCam);r.setRenderTarget(null)
  scene.background=bg;r.shadowMap.autoUpdate=shadows
  water.visible=true;sky.visible=true;uniforms.mirror.value=target.texture
 }
 scene.add(sky,water)
 return sky
}
export function textureTerrain(material){
 material.onBeforeCompile=s=>{
  s.uniforms.grain=uniforms.grain
  s.vertexShader='varying vec3 ground;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ground=position;')
  s.fragmentShader='uniform sampler2D grain;varying vec3 ground;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=ground.xz;
   float a=atan(-p.y,p.x);
   float crossRoad=length(p)-270.-12.*sin(6.*a)-7.*sin(11.*a);float lateral=abs(crossRoad);
   float fine=texture2D(grain,p*.245).r-.5;
   float small=texture2D(grain,p*.041).r-.5;
   float broad=texture2D(grain,p*.0035).r-.5;
   float meadow=smoothstep(2.35,3.12,lateral+.63*small+.79*broad+.31*fine);
   float track=smoothstep(.08,.54,abs(lateral-.93+.14*broad));
   vec3 soil=mix(vec3(.51,.326,.177),vec3(.325,.192,.104),track);
   vec3 grass=mix(vec3(.065,.17,.076),vec3(.35,.415,.105),.53+broad+small*.26);
   diffuseColor.rgb=mix(mix(soil,grass,meadow),vec3(.72,.55,.31),1.-smoothstep(-38.,-33.,crossRoad+1.8*broad))*(1.+.45*fine+.23*small+.2*broad);
  `)
 }
}

export function rockTexture(material){
 material.onBeforeCompile=s=>{
  s.uniforms.grain=uniforms.grain
  s.vertexShader='varying vec3 ridge;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n ridge=position;')
  s.fragmentShader='uniform sampler2D grain;varying vec3 ridge;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=(ridge.xz+vec2(.32,-.13)*ridge.y)/256.;
   float crag=texture2D(grain,p*.28).r-.5;
   float detail=texture2D(grain,p*1.4).r-.5;
   float snow=smoothstep(84.,103.,ridge.y+crag*41.+detail*21.);
   diffuseColor.rgb=mix(vec3(.105,.15,.166),vec3(.9,.94,.97),snow)*(1.+.48*crag+.32*detail);
  `)
 }
}
