/** 街區共用建材：石板路 shader、砌石樓房、木招牌與布幡、天幕、雨。色調對齊右鋭特攻的石地／荒地色票。 */
import * as THREE from 'three';
import { NOISE } from './vfx/shaderLibrary';
import { signTexture } from './vfx/textures';

export type FloorMaterial = THREE.ShaderMaterial & { uniforms: { uT: { value: number }; uL: { value: THREE.Vector4[] }; uLC: { value: THREE.Color[] }; uA: { value: THREE.Color }; uB: { value: THREE.Color }; uDetail: { value: number }; uDim: { value: number }; uRing: { value: number } } };
/** 以燈源投影假造濕地倒影：免第二次場景繪製，手機可負擔 */
export function wetFloor(ringR: number): FloorMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uL: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 3, -12, 0)) }, uLC: { value: Array.from({ length: 8 }, () => new THREE.Color(0)) }, uA: { value: new THREE.Color(0xff5030) }, uB: { value: new THREE.Color(0x40a0ff) }, uDetail: { value: 1 }, uDim: { value: 1 }, uRing: { value: ringR } },
    vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `precision highp float;varying vec3 vW;uniform float uT,uDetail,uDim,uRing;uniform vec4 uL[8];uniform vec3 uLC[8];uniform vec3 uA,uB;${NOISE}
      void main(){vec2 p=vW.xz;float wet=smoothstep(.36,.62,fbm(p*.55));vec3 V=normalize(cameraPosition-vW);
        vec2 rip=vec2(0.);if(uDetail>.5){rip=(vec2(vn(p*3.+uT*.8),vn(p*3.+17.-uT*.7))-.5)*.10;vec2 c=floor(p*1.6);vec2 o=vec2(h21(c),h21(c+3.1))-.5;float ph=fract(uT*.9+h21(c+7.));float d=length(fract(p*1.6)-.5-o*.5);rip+=smoothstep(.03,0.,abs(d-ph*.3))*(1.-ph)*.035*wet;}
        vec2 sp=p*vec2(1.05,1.5);sp.x+=step(.5,fract(sp.y*.5))*.5;vec2 si=floor(sp),sf=abs(fract(sp)-.5);float tone=h21(si);
        vec3 base=mix(vec3(.046,.043,.045)*(.62+tone*.7),vec3(.017,.016,.019),wet*.8);base=mix(base,vec3(.048,.040,.030),step(.86,tone)*.5*(1.-wet));
        float gap=smoothstep(.44,.49,max(sf.x,sf.y));base*=1.-gap*.72;
        base+=(vn(p*22.)-.5)*.012*(1.-wet);
        vec3 col=base;vec3 R=reflect(-V,vec3(rip.x,1.,rip.y));
        for(int i=0;i<8;i++){if(uL[i].w<=0.)continue;vec3 L=uL[i].xyz-vW;
          // 倒影在視線方向拉長成霓虹光帶
          float t=max(.001,dot(L,R));vec3 q=L-R*t;float dx=length(q.xz*vec2(1.,.55)),dy=abs(q.y);
          float s=exp(-dx*dx*(1.1+wet*1.6))*exp(-dy*dy*.18);float dd=1./(1.+dot(L.xz,L.xz)*.05);
          col+=uLC[i]*uL[i].w*(s*(.16+wet*.95)*.75+dd*.018);}
        float r=length(p);if(uRing>0.){float an=atan(p.y,p.x);vec3 rc=mix(uA,uB,smoothstep(-.6,.6,p.x));
          float e=smoothstep(.045,0.,abs(r-uRing))+smoothstep(.02,0.,abs(r-uRing*.955))*.6+smoothstep(.02,0.,abs(r-uRing*.62))*.35*step(.5,fract(an*7.64));
          float hexR=smoothstep(.012,0.,abs(p.x))*step(r,uRing*.95)*.35;col+=rc*(e*1.6+hexR+smoothstep(uRing,0.,r)*.035);}
        col*=uDim;float f=smoothstep(9.,30.,length(vW.xz-cameraPosition.xz));col=mix(col,vec3(.030,.022,.026),f);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }) as FloorMaterial;
}

export function skyDome(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uT;${NOISE}void main(){vec3 d=normalize(vD);float h=d.y;vec3 c=mix(vec3(.070,.042,.046),vec3(.012,.012,.020),smoothstep(-.02,.42,h));
      float cl=fbm(vec2(atan(d.z,d.x)*3.+uT*.01,h*7.));c+=vec3(.085,.042,.040)*smoothstep(.45,.85,cl)*smoothstep(.45,.0,h);c+=vec3(.16,.07,.05)*smoothstep(.10,-.02,h);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 14), m);
  s.renderOrder = -10;
  return s;
}

/** 大樓群：單一 InstancedMesh，窗戶由 shader 依實例種子點亮 */
export function buildings(list: { x: number; z: number; w: number; h: number; d: number }[]): THREE.InstancedMesh {
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'attribute float aSeed;varying vec3 vP;varying vec3 vN;varying float vW;flat varying float vS;varying float vD;void main(){vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*sc;vN=normal;vS=aSeed;vW=(instanceMatrix*vec4(position,1.)).y;vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: `varying vec3 vP;varying vec3 vN;varying float vW;flat varying float vS;varying float vD;${NOISE}
      void main(){vec2 u=abs(vN.x)>.5?vP.zy:vP.xy;vec2 c=vec2(.62,.95);vec2 id=floor(u/c+vS*31.);vec2 f=fract(u/c+vS*31.);float w=step(.30,f.x)*step(f.x,.70)*step(.24,f.y)*step(f.y,.62+.16*sqrt(max(0.,1.-pow((f.x-.5)/.2,2.))));
        float r=h21(id+vS*77.);float on=step(.80,r)*(1.-abs(vN.y));vec3 warm=mix(vec3(1.,.55,.20),vec3(1.,.74,.40),h21(id+3.));vec2 bk=u*vec2(3.2,6.4);bk.x+=step(.5,fract(bk.y*.5))*.5;vec2 bf=abs(fract(bk)-.5);float mort=smoothstep(.40,.48,max(bf.x*.86,bf.y));float bt=h21(floor(bk)+vS*9.);
        vec3 col=mix(vec3(.026,.024,.028),vec3(.056,.050,.050),bt*.6+vn(u*2.)*.4)*(1.-mort*.55);col+=warm*w*on*(.05+.20*h21(id+9.))*(.35+.65*smoothstep(0.,5.,vP.y+3.));col=mix(col,vec3(.010,.009,.012),w*(1.-on));
        float fg=1.-exp(-vD*vD*.0022);col=mix(col,mix(vec3(.044,.030,.031),vec3(.016,.015,.022),smoothstep(0.,7.,vW)),fg);gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }` });
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(list.map((_, i) => ((i * 0.618) % 1) + 0.01)), 1));
  const m = new THREE.InstancedMesh(g, mat, list.length);
  const x = new THREE.Matrix4();
  list.forEach((b, i) => m.setMatrixAt(i, x.makeScale(b.w, b.h, b.d).setPosition(b.x, b.h / 2, b.z)));
  m.frustumCulled = false;
  return m;
}
export interface SignSpec { text: string; color: string; x: number; y: number; z: number; h: number; vertical?: boolean; ry?: number }
export function sign(s: SignSpec): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const tex = signTexture(s.text, s.color, s.vertical ?? false);
  tex.colorSpace = THREE.SRGBColorSpace;
  const img = tex.image as HTMLCanvasElement;
  const m = new THREE.Mesh(new THREE.PlaneGeometry((s.h * img.width) / img.height, s.h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: 0xdddddd, fog: false }));
  m.position.set(s.x, s.y, s.z);
  m.rotation.y = s.ry ?? 0;
  return m;
}
export function rain(n: number): THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const p = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 22, y = Math.random() * 10, z = (Math.random() - 0.5) * 16; p.set([x, y, z, x, y, z], i * 6); e.set([0, 1], i * 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uX: { value: 0 } },
    vertexShader: 'attribute float aE;uniform float uT,uX;varying float vA;void main(){vec3 p=position;p.y=mod(p.y-uT*13.,10.)+aE*.42;p.x+=uX+aE*.05;vA=aE;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(vec3(.62,.64,.72),.13*vA);}' });
  const l = new THREE.LineSegments(g, m);
  l.frustumCulled = false;
  return l;
}
/** 鐵架火盆：柱、籃、火焰。火光由呼叫端的燈光負責 */
export function brazier(x: number, z: number, h = 1.15): THREE.Group {
  const g = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: 0x2e2a30, roughness: 0.7, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 6), iron); pole.position.y = h / 2;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.12, 0.24, 8, 1, true), iron); (bowl.material as THREE.Material).side = THREE.DoubleSide; bowl.position.y = h + 0.1;
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.95), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uS: { value: x * 3.7 + z } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);gl_Position=projectionMatrix*(c+vec4(position.xy,0.,0.));}',
    fragmentShader: `varying vec2 vUv;uniform float uT,uS;${NOISE}void main(){vec2 p=vec2((vUv.x-.5)*2.,vUv.y);float n=fbm(vec2(p.x*2.4+uS,p.y*2.6-uT*2.3));float w=(1.-p.y)*.72*smoothstep(0.,.12,p.y+.06);float d=abs(p.x+(n-.5)*.7*p.y)/max(.02,w);float a=smoothstep(1.,.25,d)*smoothstep(1.,.45,p.y+(n-.5)*.7);vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.80,.36),smoothstep(.55,1.,a)*(1.-p.y));gl_FragColor=vec4(c*a*1.5,a);}` }));
  fire.position.y = h + 0.56; fire.userData.fire = true;
  g.add(pole, bowl, fire); g.position.set(x, 0, z);
  return g;
}
export const tickFires = (g: THREE.Object3D, t: number): void => g.traverse((o) => { if (o.userData.fire) ((o as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uT!.value = t; });
