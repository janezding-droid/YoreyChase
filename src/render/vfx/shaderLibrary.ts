/** 客製 GLSL 集中處：刀光捲動、Fresnel 護盾、旋轉法陣、黑洞扭曲、熔岩裂環、光束、溶解。 */
import * as THREE from 'three';

export const NOISE = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
vec2 voro(vec2 p){vec2 n=floor(p),f=fract(p);float a=8.,b=8.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=vec2(h21(n+g),h21(n+g+19.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}
 return vec2(a,b-a);}
`;
const VS = /* glsl */ `
varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vP;
void main(){vUv=uv;vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
const HEAD = /* glsl */ `
precision highp float;varying vec2 vUv;varying vec3 vN;varying vec3 vV;varying vec3 vP;
uniform float uT,uK,uSeed,uA;uniform vec3 uC,uC2;${NOISE}
// 夾住 MSAA 邊緣外插的 uv／法線，避免 pow(負數) 產生 NaN 黑線
#define U clamp(vUv,.0005,.9995)
float fres(){return clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.);}
`;

/** uK：生命進度 0→1；uT：秒；uA：整體透明度 */
const FS = {
  /** 弧形刀光：uv.x 沿弧線、uv.y 內→外 */
  slash: `void main(){
   float head=smoothstep(0.,1.,uK*1.9);float d=head*1.25-U.x;
   float tail=smoothstep(0.,.02,d)*smoothstep(.75+uK*.4,.0,d);
   float edge=pow(U.y,2.2);float cut=smoothstep(1.,.93,U.y);
   float n=fbm(vec2(U.x*5.-uT*6.,U.y*9.+uSeed));
   float streak=smoothstep(.35,.9,n+edge*.55);
   float core=smoothstep(.72,.97,U.y)*cut;
   float a=tail*(streak*edge+core*1.6)*(1.-smoothstep(.55,1.,uK));
   vec3 c=mix(uC,uC2,core*.55+n*.15);
   gl_FragColor=vec4(c*(1.1+core*1.5),a*uA);}`,
  /** 擴散衝擊環 */
  ring: `void main(){vec2 p=U*2.-1.;float r=length(p);float k=1.-pow(1.-uK,3.);
   float w=.16*(1.-uK)+.02;float n=fbm(vec2(atan(p.y,p.x)*3.,uT*2.+uSeed));
   float a=smoothstep(w,0.,abs(r-k*.92+n*.06));a+=smoothstep(k*.9,0.,r)*.18*(1.-uK);
   gl_FragColor=vec4(mix(uC,uC2,a*.45)*1.5,a*(1.-uK*uK)*uA);}`,
  /** 熔岩裂環：Voronoi 裂縫由中心擴張後冷卻 */
  lava: `void main(){vec2 p=U*2.-1.;float r=length(p);float g=smoothstep(0.,.25,uK);
   vec2 q=p*4.2+uSeed;q+=.35*vec2(fbm(q+uT*.3),fbm(q+9.));vec2 v=voro(q);
   float crack=smoothstep(.13,.0,v.y);float glow=smoothstep(.5,.0,v.y)*.45;
   float mask=smoothstep(g,g-.18,r+fbm(p*6.)*.18);
   float rim=smoothstep(.1,0.,abs(r-g*.93+fbm(p*5.+uSeed)*.08))*(1.-smoothstep(.1,.5,uK));
   float cool=1.-smoothstep(.55,1.,uK);
   vec3 c=mix(uC,uC2,crack);c=mix(vec3(.05,.01,.0),c*(1.6+crack*2.6),clamp(crack+glow+rim,0.,1.));
   float a=mask*clamp(crack+glow+.35,0.,1.)+rim;gl_FragColor=vec4(c,a*cool*uA);}`,
  /** Fresnel 六角力場 */
  hex: `float hexd(vec2 p){p=abs(p);return max(dot(p,normalize(vec2(1.,1.732))),p.x);}
   void main(){vec2 s=vec2(1.,1.732);vec2 u=vec2(U.x*22.,U.y*13.);vec2 h=s*.5;vec2 a=mod(u,s)-h,b=mod(u-h,s)-h;vec2 g=dot(a,a)<dot(b,b)?a:b;vec2 id=u-g;
   float e=smoothstep(.40,.5,hexd(g));float f=pow(fres(),2.4);
   float rnd=h21(id+uSeed);float appear=smoothstep(rnd*.5,rnd*.5+.12,uK*2.2);
   float wave=smoothstep(.12,0.,abs(fract(U.y*1.2-uT*.7)-.5));
   float al=(f*1.1+e*.75+wave*.25*rnd)*appear*(1.-smoothstep(.72,1.,uK+rnd*.12));
   gl_FragColor=vec4(mix(uC,uC2,e*.6+f*.4)*(1.1+e+f*1.4),al*uA);}`,
  /** 吸積盤 */
  disk: `void main(){vec2 p=U*2.-1.;float r=length(p),t=atan(p.y,p.x);
   float sp=fbm(vec2(t*2.+7./max(r,.12)-uT*5.,r*7.-uT*2.));float arms=.5+.5*sin(t*3.+9.*log(max(r,.05))+uT*7.);
   float b=smoothstep(.2,.32,r)*smoothstep(1.,.35,r);float inner=smoothstep(.07,0.,abs(r-.29));
   vec3 c=mix(uC2,uC,smoothstep(.25,.9,r));float a=b*(sp*1.1+arms*.5)+inner*1.6;
   float env=smoothstep(0.,.2,uK)*(1.-smoothstep(.8,1.,uK));gl_FragColor=vec4(c*(1.5+inner*3.),a*env*uA);}`,
  hole: `void main(){float f=fres();float rim=pow(f,3.);
   gl_FragColor=vec4(uC2*rim*2.6,1.)*vec4(1.,1.,1.,uA);}`,
  /** 光束（圓柱 uv.y 為長度方向） */
  beam: `void main(){float f=(1.-fres());float n=fbm(vec2(U.x*6.,U.y*7.-uT*9.));
   float grow=smoothstep(U.y-.05,U.y,uK*3.6);float fade=1.-smoothstep(.55,1.,uK);
   float a=pow(f,1.4)*(.55+n*.9)*grow*fade;gl_FragColor=vec4(mix(uC,uC2,pow(f,3.)*.8)*(1.3+n*1.4+pow(f,6.)*1.2),a*uA);}`,
  /** 天降光柱：上淡下亮 */
  pillar: `void main(){float f=(1.-fres());float n=fbm(vec2(U.x*14.,U.y*1.5+uT*2.2));
   float env=smoothstep(0.,.15,uK)*(1.-smoothstep(.65,1.,uK));float a=pow(f,1.2)*(.35+n*.8)*mix(1.,.15,U.y)*env;
   gl_FragColor=vec4(mix(uC,uC2,n*.6)*1.35,a*.8*uA);}`,
  /** 貼圖法陣 */
  circle: `uniform sampler2D uMap;void main(){vec4 m=texture2D(uMap,U);vec2 p=U*2.-1.;float r=length(p);
   float open=smoothstep(r-.02,r+.1,smoothstep(0.,.28,uK)*1.15);float fade=1.-smoothstep(.78,1.,uK);
   float pulse=.75+.25*sin(uT*9.-r*10.);float glow=smoothstep(1.,.0,r)*.10;
   float a=(m.r*pulse+glow)*open*fade;gl_FragColor=vec4(mix(uC,uC2,m.r*.45)*(1.3+m.r*1.7),a*uA);}`,
  /** 光牆 */
  wall: `void main(){float n=fbm(vec2(U.x*18.,U.y*2.-uT*1.8));float a=pow(1.-U.y,2.2)*(.35+n)*smoothstep(0.,.25,uK)*(1.-smoothstep(.7,1.,uK));
   gl_FragColor=vec4(mix(uC,uC2,n*.5)*1.1,a*uA*.6);}`,
  /** 沿長度生長的管（藤蔓） */
  grow: `void main(){if(U.x>uK*2.6)discard;float f=pow(fres(),1.6);float n=vn(vec2(U.x*60.,U.y*4.));
   float tip=smoothstep(.09,0.,abs(U.x-uK*2.6));float a=1.-smoothstep(.8,1.,uK);
   gl_FragColor=vec4(mix(uC*.55,uC2*1.7,f+n*.25+tip),a*uA);}`,
  /** 半透明幽影（狼、馬、鐘） */
  ghost: `void main(){float f=pow(fres(),1.5);float n=fbm(vP.xy*4.+vec2(uT*-3.,0.));
   float env=smoothstep(0.,.14,uK)*(1.-smoothstep(.72,1.,uK));float a=(f*1.15+.16+n*.22)*env;
   gl_FragColor=vec4(mix(uC,uC2,f)*(1.+f*1.8),a*uA);}`,
  /** 浪牆 */
  wave: `void main(){float n=fbm(vec2(U.x*7.-uT*.6,U.y*5.-uT*2.4));float foam=smoothstep(.72,.95,U.y+n*.28);
   float strip=smoothstep(.46,.62,fract(U.y*6.+n*1.6-uT*1.3));float env=smoothstep(0.,.18,uK)*(1.-smoothstep(.75,1.,uK));
   float side=smoothstep(0.,.1,U.y);
   vec3 c=mix(uC2*.35,uC,U.y);c+=strip*uC*.55;c=mix(c,vec3(1.35),foam);gl_FragColor=vec4(c,(.62+foam*.38)*env*side*uA);}`,
  /** 捕網 */
  net: `void main(){vec2 g=abs(fract(U*vec2(20.,12.))-.5);float l=smoothstep(.40,.48,max(g.x,g.y));float knot=smoothstep(.62,.7,g.x+g.y);
   float env=smoothstep(0.,.1,uK)*(1.-smoothstep(.8,1.,uK));float pulse=.7+.3*sin(uT*12.+U.y*20.);
   gl_FragColor=vec4(mix(uC,uC2,knot)*2.*pulse,(l+knot)*env*uA);}`,
  /** 十字星爆閃 */
  flare: `void main(){vec2 p=U*2.-1.;float r=length(p);float k=1.-uK;
   float s=.018/(abs(p.x*p.y)*6.+.012)*smoothstep(1.,0.,r);float c=smoothstep(.45*k+.02,0.,r);
   gl_FragColor=vec4(mix(uC,vec3(1.),c*.7)*(1.+c*1.5),(s*.55+c)*k*k*uA);}`,
  /** 巨字：筆畫由噪點燒現再燒盡 */
  glyph: `uniform sampler2D uMap;void main(){float m=texture2D(uMap,U).r;float n=fbm(U*7.+uSeed);
   float inn=smoothstep(n-.08,n+.08,uK*4.);float out_=smoothstep(n-.05,n+.05,(uK-.62)*3.2);
   float edge=smoothstep(.1,0.,abs(n-(uK-.62)*3.2))*step(.62,uK);float a=m*inn*(1.-out_);
   gl_FragColor=vec4(mix(uC,uC2,edge+smoothstep(.2,.9,U.y)*.35)*(1.2+edge*2.5),a*uA);}`,
  /** 墨跡（深色一般混合） */
  ink: `void main(){vec2 p=U*2.-1.;float r=length(p);float t=atan(p.y,p.x);float n=fbm(vec2(t*2.2+uSeed,r*3.))+.5*fbm(p*7.+uSeed);
   float k=1.-pow(1.-min(uK*2.6,1.),3.);float b=smoothstep(.03,-.05,r-k*(.42+n*.5));float rim=smoothstep(.09,0.,abs(r-k*(.42+n*.5)));
   float env=1.-smoothstep(.7,1.,uK);gl_FragColor=vec4(mix(vec3(.01,.015,.03),uC*1.8,rim*.85),max(b*.94,rim)*env*uA);}`,
} as const;
export type FxShader = keyof typeof FS;

export interface FxUniforms { [k: string]: THREE.IUniform; uT: { value: number }; uK: { value: number }; uA: { value: number }; uSeed: { value: number }; uC: { value: THREE.Color }; uC2: { value: THREE.Color } }
export type FxMaterial = THREE.ShaderMaterial & { uniforms: FxUniforms };

/** 感知亮度正規化：黃綠／銀白／金色在加法混合下極易過曝，統一壓到與紅色相近的能量 */
export function fxColor(hex: THREE.ColorRepresentation, target = 0.24): THREE.Color {
  const c = new THREE.Color(hex);
  const lum = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  return lum > target ? c.multiplyScalar(target / lum + 0.06) : c;
}
let seedCounter = 1;
export function fxMaterial(kind: FxShader, color: THREE.ColorRepresentation, color2: THREE.ColorRepresentation = 0xffffff, x: { map?: THREE.Texture; blend?: 'add' | 'normal'; side?: THREE.Side; depthTest?: boolean; depthWrite?: boolean } = {}): FxMaterial {
  seedCounter = (seedCounter * 16807) % 2147483647;
  const uniforms: FxUniforms = {
    uT: { value: 0 }, uK: { value: 0 }, uA: { value: 1 }, uSeed: { value: (seedCounter % 1000) / 10 },
    uC: { value: x.blend === 'normal' ? new THREE.Color(color) : fxColor(color) }, uC2: { value: x.blend === 'normal' ? new THREE.Color(color2) : fxColor(color2, 0.42) },
  };
  if (x.map) uniforms.uMap = { value: x.map };
  return new THREE.ShaderMaterial({
    uniforms, vertexShader: VS, fragmentShader: HEAD + FS[kind], transparent: true, depthWrite: x.depthWrite ?? false, depthTest: x.depthTest ?? true,
    side: x.side ?? THREE.DoubleSide, blending: x.blend === 'normal' ? THREE.NormalBlending : THREE.AdditiveBlending, toneMapped: false,
  }) as FxMaterial;
}

// ── 角色材質：單一 SkinnedMesh，每頂點帶 發光／金屬／粗糙 ──
export interface ActorUniforms { uGlow: { value: number }; uTint: { value: THREE.Color }; uTintK: { value: number }; uRim: { value: THREE.Color }; uFlash: { value: THREE.Color }; uFlashK: { value: number }; uDis: { value: number }; uTime: { value: number } }
export function actorMaterial(rim: number): { material: THREE.MeshStandardMaterial; uniforms: ActorUniforms } {
  const uniforms: ActorUniforms = { uGlow: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 }, uRim: { value: new THREE.Color(rim) }, uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashK: { value: 0 }, uDis: { value: 0 }, uTime: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aFx;varying vec3 vFx;varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=aFx;vObj=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vFx;varying vec3 vObj;uniform float uGlow,uTintK,uFlashK,uDis,uTime;uniform vec3 uTint,uRim,uFlash;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vFx.z;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vFx.y;')
      .replace('#include <emissivemap_fragment>', `
        float dn=fbm(vObj.xy*5.+vObj.z*3.);if(dn<uDis*1.05-.02)discard;
        float dEdge=smoothstep(.09,0.,dn-uDis*1.05)*step(.001,uDis);
        vec3 gc=mix(diffuseColor.rgb,uTint,uTintK);
        float fr=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);
        totalEmissiveRadiance+=gc*vFx.x*uGlow*(1.+.18*sin(uTime*3.+vObj.y*4.))+uRim*fr*.55*(1.-vFx.x)+uRim*dEdge*4.+uFlash*uFlashK;`);
  };
  return { material, uniforms };
}
/** 替正式模型的材質加上同一組控制：發光倍率、染色、輪廓光、閃白、溶解。自發光材質（Glow）由 emissive 判斷 */
export function patchActorMaterial(material: THREE.MeshStandardMaterial, u: ActorUniforms): void {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vObj;uniform float uGlow,uTintK,uFlashK,uDis;uniform vec3 uTint,uRim,uFlash;${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float dn=fbm(vObj.xy*5.+vObj.z*3.);if(dn<uDis*1.05-.02)discard;
        float dEdge=smoothstep(.09,0.,dn-uDis*1.05)*step(.001,uDis);
        float em=max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b));
        totalEmissiveRadiance=mix(totalEmissiveRadiance,uTint*em,uTintK)*uGlow;
        float fr=pow(clamp(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);
        totalEmissiveRadiance+=uRim*fr*.22*step(em,.01)+uRim*dEdge*3.+uFlash*uFlashK;`);
  };
  material.customProgramCacheKey = () => 'agent';
}
export const actorUniforms = (rim: number): ActorUniforms => ({ uGlow: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintK: { value: 0 }, uRim: { value: new THREE.Color(rim) }, uFlash: { value: new THREE.Color(1, 1, 1) }, uFlashK: { value: 0 }, uDis: { value: 0 }, uTime: { value: 0 } });
/** 反向外殼描邊（右鋭特攻的粗墨線） */
export function outlineMaterial(): { material: THREE.ShaderMaterial; uniforms: { uW: { value: number }; uDis: { value: number }; uInk: { value: THREE.Color } } } {
  const uniforms = { uW: { value: 0.014 }, uDis: { value: 0 }, uInk: { value: new THREE.Color(0x05060a) } };
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide,
    vertexShader: `attribute vec3 aSmooth;uniform float uW;varying vec3 vObj;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){vObj=position;vec3 transformed=position+aSmooth*uW;
      #include <skinbase_vertex>
      #include <skinning_vertex>
      gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`,
    fragmentShader: `uniform float uDis;uniform vec3 uInk;varying vec3 vObj;${NOISE}
      void main(){if(fbm(vObj.xy*5.+vObj.z*3.)<uDis*1.05)discard;gl_FragColor=vec4(uInk,1.);}`,
  });
  return { material, uniforms };
}
/** 殘影材質（支援骨架） */
export function ghostSkinMaterial(hex: number): THREE.ShaderMaterial & { uniforms: { uC: { value: THREE.Color }; uA: { value: number } } } {
  return new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(hex) }, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `varying vec3 vN;varying vec3 vV;
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      vec4 mv=modelViewMatrix*vec4(transformed,1.);vN=normalize(normalMatrix*objectNormal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 uC;uniform float uA;varying vec3 vN;varying vec3 vV;void main(){float f=pow(clamp(1.-abs(dot(normalize(vN),normalize(vV))),0.,1.),1.4);gl_FragColor=vec4(uC*(1.+f*1.6),(f*.9+.12)*uA);}`,
  }) as never;
}
