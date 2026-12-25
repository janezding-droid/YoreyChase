/** 唯一的 WebGL Context：Renderer、後處理、尺寸與主迴圈。 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { QualitySpec } from './perfGovernor';

/** 大招時的壓暗、色散與速度線（漫畫感） */
const COMIC_PASS = {
  uniforms: { tDiffuse: { value: null }, uFocus: { value: 0 }, uShift: { value: 0 }, uT: { value: 0 }, uAspect: { value: 1 }, uTone: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uFocus,uShift,uT,uAspect;uniform vec3 uTone;
    float h(float n){return fract(sin(n*91.7)*43758.5);}
    void main(){vec2 d=vUv-.5;float r=length(d*vec2(uAspect,1.));vec2 o=d*uShift*.035*r;
      vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
      float a=atan(d.y,d.x*uAspect);float id=floor(a*46.);float f=floor(uT*14.);
      float ln=step(.8,h(id+f*7.3))*smoothstep(.62+h(id*3.1+f)*.32,1.25,r*1.45);
      c+=uTone*ln*uFocus*.75;c*=1.-smoothstep(.45,1.05,r)*(.30+uFocus*.35);
      gl_FragColor=vec4(c,1.);}`,
};

export class SceneHost {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private comic: ShaderPass | null = null;
  private raf = 0;
  private last = 0;
  private size = { w: 1, h: 1 };
  private quality: QualitySpec;
  onFrame: (dt: number) => void = () => undefined;
  onLost: () => void = () => undefined;
  onRestored: () => void = () => undefined;
  focus = 0;
  shift = 0;
  readonly tone = new THREE.Color(1, 1, 1);
  private time = 0;

  constructor(readonly canvas: HTMLCanvasElement, quality: QualitySpec) {
    this.quality = quality;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.info.autoReset = false;
    this.scene.fog = new THREE.FogExp2(0x0d0b0f, 0.028);
    this.scene.background = new THREE.Color(0x0a0d1a);
    this.scene.environment = this.makeEnvironment();
    this.scene.environmentIntensity = 0.75;
    canvas.addEventListener('webglcontextlost', this.lost);
    canvas.addEventListener('webglcontextrestored', this.restored);
    this.setQuality(quality);
  }
  private readonly lost = (e: Event): void => { e.preventDefault(); this.stop(); this.onLost(); };
  private readonly restored = (): void => { this.scene.environment = this.makeEnvironment(); this.onRestored(); this.start(); };

  /** 小型棚燈環境（冷天光＋左右火光），給金屬裝甲可信的反射；不需要外部 HDR */
  private makeEnvironment(): THREE.Texture {
    const s = new THREE.Scene();
    const add = (color: number, k: number, w: number, h: number, x: number, y: number, z: number): void => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    s.background = new THREE.Color(0x1c1a22);
    add(0xdfe9ff, 9, 5, 2.4, 0, 7, 2); add(0xffa060, 5, 2, 5, -7, 1.5, 2); add(0x8fb0e0, 4.5, 2, 5, 7, 1.5, 2); add(0xffb070, 3, 5, 1, 0, 2, -7); add(0x2a3252, 1, 14, 14, 0, -5, 0);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const t = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    s.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
    return t;
  }
  setQuality(q: QualitySpec): void {
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.dpr));
    this.renderer.shadowMap.enabled = q.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.composer?.dispose();
    this.composer = null; this.bloom = null; this.comic = null;
    if (q.bloom > 0) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: q.samples });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), q.bloom, 0.42, 0.95);
      this.composer.addPass(this.bloom);
      this.comic = new ShaderPass(COMIC_PASS);
      this.composer.addPass(this.comic);
      this.composer.addPass(new OutputPass());
    }
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) (m as THREE.Material).needsUpdate = true; });
    this.resize(this.size.w, this.size.h);
  }
  resize(w: number, h: number): void {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) };
    this.renderer.setSize(this.size.w, this.size.h, false);
    this.camera.aspect = this.size.w / this.size.h;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(this.size.w, this.size.h);
      // 泛光以半解析度計算，手機省一半以上填充率
      this.bloom?.setSize(this.size.w * this.quality.bloomScale, this.size.h * this.quality.bloomScale);
    }
  }
  get viewport(): { w: number; h: number } { return this.size; }
  render(dt = 0): void {
    this.time += dt;
    this.renderer.info.reset();
    if (this.composer && this.comic) {
      const u = this.comic.uniforms as unknown as typeof COMIC_PASS.uniforms;
      u.uFocus.value = this.focus; u.uShift.value = this.shift; u.uT.value = this.time; u.uAspect.value = this.camera.aspect; u.uTone.value.copy(this.tone);
      this.composer.render(dt);
    } else this.renderer.render(this.scene, this.camera);
  }
  start(): void {
    if (this.raf) return;
    this.last = performance.now();
    const loop = (now: number): void => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      this.onFrame(dt);
      this.render(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }
  dispose(): void {
    this.stop();
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.canvas.removeEventListener('webglcontextrestored', this.restored);
    this.composer?.dispose();
    this.renderer.dispose();
  }
}
