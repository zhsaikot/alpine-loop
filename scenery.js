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
const uniforms={grain:{value:noise},clock:time}
const shader=`
 uniform sampler2D grain;
 uniform float clock;
 varying vec3 pos;
 float n(vec2 p){return texture2D(grain,p/256.).r;}
 float fbm(vec2 p){return .51*n(p)+.27*n(p*2.23)+.15*n(p*4.67)+.07*n(p*9.63);}
 vec3 skyColor(vec3 d){
  vec3 sun=normalize(vec3(-.48,.39,-1.));
  float glow=max(dot(d,sun),0.);
  vec3 base=mix(vec3(1.,.917,.762),vec3(.18,.53,.845),smoothstep(-.045,.65,d.y));
  vec2 p=d.xz/max(.03,d.y+.04)*2.35+vec2(clock*.012,0.);
  float cloud=fbm(p+.6*fbm(p*1.3));
  base=mix(base,mix(vec3(.82,.857,.90),vec3(1.,.997,.94),smoothstep(.52,.8,cloud)),
   smoothstep(.48,.7,cloud)*smoothstep(.01,.23,d.y));
  return base+vec3(1.,.79,.52)*(.38*pow(glow,21.)+.28*pow(glow,190.)+smoothstep(.9992,.99936,glow));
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
 void main(){
  vec3 d=normalize(pos-cameraPosition);
  vec2 q=pos.xz*vec2(.95,3.1);
  float ripple=fbm(q+clock*.58)+fbm(q*2.5-vec2(.2,.47)*clock)-1.;
  vec3 reflected=reflect(d,normalize(vec3(ripple*.15,1.,ripple*.21)));
  float fresnel=pow(1.-abs(d.y),3.);
  vec3 col=mix(vec3(.072,.47,.477),vec3(.15,.67,.654),fbm(pos.xz*.157)+ripple*.36);
  col=mix(col,skyColor(reflected),.12+.6*fresnel);
  float shine=max(dot(reflected,normalize(vec3(-.48,.39,-1.))),0.);
  col+=vec3(1.,.92,.69)*pow(shine,160.)*.53;
  gl_FragColor=vec4(mix(col,vec3(.81,.89,.89),smoothstep(65.,270.,length(pos-cameraPosition))),1.);
 }`)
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
   float meadow=smoothstep(2.6,3.,lateral+.26*small+.29*broad);
   float track=smoothstep(.08,.54,abs(lateral-.93+.14*broad));
   vec3 soil=mix(vec3(.52,.327,.17),vec3(.40,.225,.106),track);
   vec3 grass=mix(vec3(.12,.26,.052),vec3(.37,.45,.106),.53+broad+small*.26);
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
   float snow=smoothstep(61.,74.,ridge.y+crag*24.+detail*14.);
   diffuseColor.rgb=mix(vec3(.105,.15,.166),vec3(.9,.94,.97),snow)*(1.+.48*crag+.32*detail);
  `)
 }
}
