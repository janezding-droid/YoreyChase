/** 街區共用建材：濕柏油地板 shader、大樓、招牌、天幕、雨。 */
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
        vec3 base=mix(vec3(.030,.034,.048),vec3(.012,.014,.022),wet);
        vec2 g=abs(fract(p*.5)-.5);base+=smoothstep(.488,.5,max(g.x,g.y))*vec3(.035,.04,.055)*(1.-wet*.6);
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
        col*=uDim;float f=smoothstep(9.,30.,length(vW.xz-cameraPosition.xz));col=mix(col,vec3(.040,.026,.052),f);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }) as FloorMaterial;
}

export function skyDome(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uT;${NOISE}void main(){vec3 d=normalize(vD);float h=d.y;vec3 c=mix(vec3(.085,.050,.120),vec3(.012,.018,.045),smoothstep(-.02,.42,h));
      float cl=fbm(vec2(atan(d.z,d.x)*3.+uT*.01,h*7.));c+=vec3(.10,.045,.075)*smoothstep(.45,.85,cl)*smoothstep(.45,.0,h);c+=vec3(.16,.07,.05)*smoothstep(.10,-.02,h);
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
      void main(){vec2 u=abs(vN.x)>.5?vP.zy:vP.xy;vec2 c=vec2(.42,.62);vec2 id=floor(u/c+vS*31.);vec2 f=fract(u/c+vS*31.);float w=step(.18,f.x)*step(f.x,.82)*step(.24,f.y)*step(f.y,.78);
        float r=h21(id+vS*77.);float on=step(.80,r)*(1.-abs(vN.y));vec3 warm=mix(vec3(1.,.62,.28),vec3(.45,.75,1.),step(.86,h21(id+3.)));
        vec3 col=mix(vec3(.020,.024,.042),vec3(.034,.038,.062),vn(u*3.));col+=warm*w*on*(.05+.20*h21(id+9.))*(.35+.65*smoothstep(0.,5.,vP.y+3.));col+=vec3(.005,.009,.022)*w*(1.-on);
        float fg=1.-exp(-vD*vD*.0022);col=mix(col,mix(vec3(.050,.028,.055),vec3(.014,.018,.044),smoothstep(0.,7.,vW)),fg);gl_FragColor=vec4(col,1.);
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
    fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(vec3(.55,.68,1.),.16*vA);}' });
  const l = new THREE.LineSegments(g, m);
  l.frustumCulled = false;
  return l;
}
