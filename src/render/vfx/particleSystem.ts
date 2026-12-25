/** GPU 粒子池：單一 instanced draw call、環狀緩衝；所有運動在頂點著色器計算，CPU 只寫入發射參數。 */
import * as THREE from 'three';
import { fxColor } from './shaderLibrary';

export type ParticleShape = 'spark' | 'shard' | 'paper' | 'petal' | 'smoke' | 'drop';
const SHAPE: Record<ParticleShape, number> = { spark: 0, shard: 1, paper: 2, petal: 3, smoke: 4, drop: 5 };
export interface Burst {
  at: THREE.Vector3; n: number; color: number; color2?: number; shape?: ParticleShape;
  speed?: [number, number]; dir?: THREE.Vector3; spread?: number; life?: [number, number]; size?: [number, number];
  gravity?: number; drag?: number; swirl?: number; area?: [number, number, number]; attract?: THREE.Vector3; delay?: number;
}
const MAX = 2600;

export class ParticleSystem {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  scale = 1;
  private head = 0;
  private time = 0;
  private readonly a: Record<'aPos' | 'aVel' | 'aCol' | 'aLife' | 'aPhys' | 'aAttr', THREE.InstancedBufferAttribute>;
  private dirtyFrom = -1;
  private dirtyCount = 0;
  constructor() {
    const g = new THREE.InstancedBufferGeometry();
    const q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position!);
    g.setAttribute('uv', q.attributes.uv!);
    const mk = (n: number): THREE.InstancedBufferAttribute => { const x = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); x.setUsage(THREE.DynamicDrawUsage); return x; };
    // aLife: start, life, size, shape｜aPhys: gravity, drag, swirl, seed｜aAttr: 吸引點 xyz + 強度
    this.a = { aPos: mk(3), aVel: mk(3), aCol: mk(3), aLife: mk(4), aPhys: mk(4), aAttr: mk(4) };
    for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, v);
    for (let i = 0; i < MAX; i++) this.a.aLife.setXYZW(i, -99, 0.01, 0, 0);
    g.instanceCount = MAX;
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false,
      vertexShader: `attribute vec3 aPos,aVel,aCol;attribute vec4 aLife,aPhys,aAttr;uniform float uT;varying vec2 vUv;varying vec3 vC;varying float vK,vS,vR;
        void main(){float t=uT-aLife.x;float k=t/aLife.y;vK=k;vS=aLife.w;vR=aPhys.w;vC=aCol;vUv=uv;
          if(k<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float d=aPhys.y;float dt=d>.001?(1.-exp(-d*t))/d:t;vec3 vel=aVel*(d>.001?exp(-d*t):1.);
          vec3 p=aPos+aVel*dt+vec3(0.,-.5*aPhys.x*t*t,0.);
          float sw=aPhys.z*t;if(sw!=0.){vec2 c=aAttr.w>0.?aAttr.xz:aPos.xz;vec2 q=p.xz-c;float s=sin(sw),o=cos(sw);p.xz=c+vec2(q.x*o-q.y*s,q.x*s+q.y*o);}
          if(aAttr.w>0.){float e=k*k*(3.-2.*k);p=mix(p,aAttr.xyz,pow(e,aAttr.w));}
          vel.y-=aPhys.x*t;p.y=max(p.y,.02);
          vec4 mv=viewMatrix*vec4(p,1.);float sz=aLife.z*(aLife.w==4.?(.5+k*1.6):(1.-k*.55));
          vec2 c=position.xy;
          if(aLife.w==0.||aLife.w==5.){vec3 vv=(viewMatrix*vec4(vel,0.)).xyz;float l=length(vv.xy);vec2 dir=l>.01?vv.xy/l:vec2(0.,1.);float st=1.+min(l*.55,5.);c=dir*c.y*st+vec2(-dir.y,dir.x)*c.x*.55;}
          else{float a=aPhys.w*6.28+t*(aPhys.w-.5)*14.;float s=sin(a),o=cos(a);if(aLife.w==2.||aLife.w==3.)c.x*=abs(cos(a*1.7))*.85+.15;c=vec2(c.x*o-c.y*s,c.x*s+c.y*o);}
          mv.xy+=c*sz;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec2 vUv;varying vec3 vC;varying float vK,vS,vR;
        void main(){vec2 p=vUv*2.-1.;float a=0.;vec3 c=vC;float add=1.;
          if(vS<.5||vS>4.5){float r=length(p*vec2(1.6,1.));a=smoothstep(1.,.1,r);c=mix(vC,vec3(1.),smoothstep(.5,.0,r)*.75)*1.9;}
          else if(vS<1.5){float d=abs(p.x)*1.5+abs(p.y);a=step(d,.95);c=vC*(.7+1.3*step(0.,p.x+p.y*.3));}
          else if(vS<2.5){a=step(abs(p.x),.42)*step(abs(p.y),.92);float ink=step(abs(p.x),.07)*step(abs(p.y),.7)+step(abs(p.x),.26)*step(abs(abs(p.y)-.35),.05);c=mix(vec3(.95,.82,.42),vC*.9,clamp(ink,0.,1.))*1.15;add=.0;}
          else if(vS<3.5){float r=length(p*vec2(1.7,1.)-vec2(0.,.0));a=smoothstep(.95,.8,r)*step(-.8+abs(p.x),p.y);c=vC*(1.1+p.y*.5);add=.3;}
          else{float r=length(p);a=smoothstep(1.,.0,r)*.30;c=vC*.55;add=.2;}
          float f=smoothstep(0.,.06,vK)*(1.-smoothstep(.6,1.,vK));a*=f;if(a<.004)discard;gl_FragColor=vec4(c*a,a*(1.-add));}`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
  emit(b: Burst): void {
    const n = Math.max(1, Math.round(b.n * this.scale));
    const c1 = fxColor(b.color, 0.34);
    const c2 = fxColor(b.color2 ?? b.color, 0.5);
    const c = new THREE.Color();
    const [s0, s1] = b.speed ?? [1.5, 5];
    const [l0, l1] = b.life ?? [0.35, 0.9];
    const [z0, z1] = b.size ?? [0.05, 0.13];
    const spread = b.spread ?? 1;
    const v = new THREE.Vector3();
    const R = Math.random;
    for (let k = 0; k < n; k++) {
      const i = this.head;
      this.head = (this.head + 1) % MAX;
      const th = R() * Math.PI * 2, y = R() * 2 - 1, r = Math.sqrt(1 - y * y);
      v.set(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(spread);
      if (b.dir) v.add(b.dir);
      v.normalize().multiplyScalar(s0 + R() * (s1 - s0));
      const ar = b.area ?? [0, 0, 0];
      this.a.aPos.setXYZ(i, b.at.x + (R() - 0.5) * ar[0], b.at.y + (R() - 0.5) * ar[1], b.at.z + (R() - 0.5) * ar[2]);
      this.a.aVel.setXYZ(i, v.x, v.y, v.z);
      c.lerpColors(c1, c2, R());
      this.a.aCol.setXYZ(i, c.r, c.g, c.b);
      this.a.aLife.setXYZW(i, this.time + (b.delay ?? 0) * R(), l0 + R() * (l1 - l0), z0 + R() * (z1 - z0), SHAPE[b.shape ?? 'spark']);
      this.a.aPhys.setXYZW(i, b.gravity ?? 0, b.drag ?? 1.5, b.swirl ?? 0, R());
      if (b.attract) this.a.aAttr.setXYZW(i, b.attract.x, b.attract.y, b.attract.z, 1.6); else this.a.aAttr.setXYZW(i, 0, 0, 0, 0);
      if (this.dirtyFrom < 0) this.dirtyFrom = i;
      this.dirtyCount++;
    }
  }
  update(dt: number): void {
    this.time += dt;
    this.mesh.material.uniforms.uT!.value = this.time;
    if (this.dirtyFrom < 0) return;
    for (const at of Object.values(this.a)) {
      at.clearUpdateRanges();
      // 只上傳變動區段；繞回時拆成兩段
      if (this.dirtyCount < MAX) {
        const end = this.dirtyFrom + this.dirtyCount;
        at.addUpdateRange(this.dirtyFrom * at.itemSize, (Math.min(end, MAX) - this.dirtyFrom) * at.itemSize);
        if (end > MAX) at.addUpdateRange(0, (end - MAX) * at.itemSize);
      }
      at.needsUpdate = true;
    }
    this.dirtyFrom = -1;
    this.dirtyCount = 0;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
