import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, Mesh, PerspectiveCamera,
  Points, PointsMaterial, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import { useEffect, useRef } from 'react';
import { haptic } from '../fx/haptics';
import { liquidPlane, tiltFromDrag } from '../fx/orb-math';

const CYAN = new Color('#48c9de');
const DEEP = new Color('#0b5f78');

const liquidVertex = /* glsl */ `
  varying vec3 vPos; varying vec3 vNormal; varying vec3 vView;
  void main() {
    vPos = position; vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const liquidFragment = /* glsl */ `
  uniform vec3 uN; uniform float uD; uniform float uTime; uniform float uRipple; uniform vec3 uDeep; uniform vec3 uLight;
  varying vec3 vPos; varying vec3 vNormal; varying vec3 vView;
  void main() {
    float wave = 0.018 * sin(vPos.x * 9.0 + uTime * 2.2) + 0.018 * sin(vPos.z * 8.0 - uTime * 1.7) + uRipple * 0.05 * sin(length(vPos.xz) * 18.0 - uTime * 9.0);
    if (dot(vPos, uN) > uD + wave) discard;
    float depth = clamp((vPos.y + 1.0) * 0.5, 0.0, 1.0);
    vec3 col = mix(uDeep, uLight, depth * 0.85);
    float fres = pow(1.0 - max(dot(vNormal, vView), 0.0), 2.0);
    col += fres * 0.35;
    gl_FragColor = vec4(col, 0.88);
  }`;
const surfaceFragment = /* glsl */ `
  uniform float uTime; uniform float uRipple; uniform vec3 uLight;
  varying vec3 vPos;
  void main() {
    float r = length(vPos.xy);
    float rings = 0.5 + 0.5 * sin(r * 22.0 - uTime * 2.0 - uRipple * 6.0);
    float glow = smoothstep(1.0, 0.0, r);
    vec3 col = uLight * (0.75 + 0.25 * rings * (0.4 + uRipple)) + glow * 0.15;
    gl_FragColor = vec4(col, 0.92);
  }`;
const glassVertex = liquidVertex;
const glassFragment = /* glsl */ `
  varying vec3 vNormal; varying vec3 vView; varying vec3 vPos;
  void main() {
    float f = pow(1.0 - max(dot(vNormal, vView), 0.0), 3.0);
    float spec = pow(max(dot(normalize(vNormal), normalize(vec3(-0.5, 0.7, 0.6))), 0.0), 38.0);
    vec3 col = vec3(0.28, 0.79, 0.87) * f * 1.1 + vec3(1.0) * spec * 0.9;
    gl_FragColor = vec4(col, clamp(f * 0.9 + spec, 0.0, 1.0));
  }`;

export interface WaterOrbProps {
  /** Fração do dia (0 a 1; acima de 1 enche até o topo). */
  ratio: number;
  /** Muda a cada água registrada: faz a superfície balançar. */
  splash: number;
  /** Avisa que o primeiro quadro foi desenhado (some o esqueleto/fallback). */
  onReady?: () => void;
}

/** Esfera de vidro com água 3D: o nível acompanha a meta, o dedo inclina a água, o toque faz respingar. */
export default function WaterOrb({ ratio, splash, onReady }: WaterOrbProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const api = useRef<{ setRatio: (r: number) => void; splash: (power?: number) => void } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;';

    const scene = new Scene();
    const camera = new PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.set(0, 0.55, 4.6);
    camera.lookAt(0, -0.05, 0);
    const orb = new Group();
    scene.add(orb);

    const uniforms = {
      uN: { value: new Vector3(0, 1, 0) }, uD: { value: -1 }, uTime: { value: 0 }, uRipple: { value: 0 },
      uDeep: { value: DEEP }, uLight: { value: CYAN },
    };
    const liquid = new Mesh(
      new SphereGeometry(0.97, 64, 48),
      new ShaderMaterial({ uniforms, vertexShader: liquidVertex, fragmentShader: liquidFragment, transparent: true, side: DoubleSide }),
    );
    const surface = new Mesh(
      new CircleGeometry(1, 64),
      new ShaderMaterial({ uniforms, vertexShader: liquidVertex, fragmentShader: surfaceFragment, transparent: true, side: DoubleSide }),
    );
    const glass = new Mesh(
      new SphereGeometry(1, 64, 48),
      new ShaderMaterial({
        vertexShader: glassVertex, fragmentShader: glassFragment, transparent: true, blending: AdditiveBlending, depthWrite: false,
      }),
    );
    orb.add(liquid, surface, glass);

    const BUBBLES = 22;
    const bubbleGeo = new BufferGeometry();
    const bubblePos = new Float32Array(BUBBLES * 3);
    const bubbleSeed = Array.from({ length: BUBBLES }, () => ({ a: Math.random() * 6.28, r: Math.random() * 0.7, s: 0.12 + Math.random() * 0.25, p: Math.random() }));
    bubbleGeo.setAttribute('position', new BufferAttribute(bubblePos, 3));
    const bubbles = new Points(bubbleGeo, new PointsMaterial({ size: 0.05, color: '#d8f6ff', transparent: true, opacity: 0.55, depthWrite: false }));
    orb.add(bubbles);

    // Estado animado (molas)
    let targetRatio = ratio;
    let curRatio = 0;
    let tilt = { x: 0, z: 0 };
    let tiltVel = { x: 0.0, z: 0.0 };
    let dragTarget: { x: number; z: number } | null = null;
    let ripple = 0;
    let ready = false;
    let raf = 0;
    let visible = true;
    const t0 = performance.now();
    let last = t0;

    const size = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(host);

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = (now - t0) / 1000;

      curRatio += (targetRatio - curRatio) * Math.min(1, dt * 3.2);
      // Mola da inclinação: segue o dedo ou volta ao zero balançando.
      const goal = dragTarget ?? { x: 0, z: 0 };
      const k = dragTarget ? 60 : 38;
      const damp = dragTarget ? 0.82 : 0.93;
      tiltVel.x = (tiltVel.x + (goal.x - tilt.x) * k * dt) * Math.pow(damp, dt * 60);
      tiltVel.z = (tiltVel.z + (goal.z - tilt.z) * k * dt) * Math.pow(damp, dt * 60);
      tilt.x += tiltVel.x * dt;
      tilt.z += tiltVel.z * dt;
      const idle = dragTarget ? 0 : 1;
      const tx = tilt.x + Math.sin(t * 1.3) * 0.025 * idle;
      const tz = tilt.z + Math.cos(t * 1.1) * 0.02 * idle;

      const plane = liquidPlane(Math.min(curRatio, 1), tx, tz);
      uniforms.uN.value.set(...plane.normal);
      uniforms.uD.value = plane.d;
      uniforms.uTime.value = t;
      ripple *= Math.pow(0.12, dt);
      uniforms.uRipple.value = ripple;

      // disco da superfície: perpendicular ao normal, na distância d
      const n = uniforms.uN.value;
      surface.position.copy(n).multiplyScalar(plane.d);
      surface.lookAt(surface.position.clone().add(n));
      const rr = Math.sqrt(Math.max(0.97 * 0.97 - plane.d * plane.d, 0));
      surface.scale.set(rr, rr, 1);
      surface.visible = curRatio > 0.005 && rr > 0.01;

      for (let i = 0; i < BUBBLES; i++) {
        const b = bubbleSeed[i];
        b.p = (b.p + dt * b.s) % 1;
        const top = Math.max(plane.d - 0.05, -0.9);
        const y = -0.9 + b.p * (top + 0.9);
        const rad = b.r * Math.sqrt(Math.max(1 - y * y, 0)) * 0.9;
        bubblePos[i * 3] = Math.cos(b.a + t * 0.4) * rad;
        bubblePos[i * 3 + 1] = y;
        bubblePos[i * 3 + 2] = Math.sin(b.a + t * 0.4) * rad;
      }
      bubbleGeo.attributes.position.needsUpdate = true;
      bubbles.visible = curRatio > 0.04;

      orb.position.y = Math.sin(t * 1.2) * 0.03;
      orb.rotation.y = Math.sin(t * 0.3) * 0.15;
      renderer.render(scene, camera);
      if (!ready) { ready = true; onReady?.(); }
    }
    raf = requestAnimationFrame(frame);

    // Interação: arrastar inclina, tocar faz respingar
    let down: { x: number; y: number; moved: boolean } | null = null;
    const el = renderer.domElement;
    const onDown = (e: PointerEvent) => { el.setPointerCapture(e.pointerId); down = { x: e.clientX, y: e.clientY, moved: false }; };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      if (Math.hypot(dx, dy) > 6) down.moved = true;
      if (down.moved) dragTarget = tiltFromDrag(dx, dy, host.clientWidth);
    };
    const onUp = () => {
      if (down && !down.moved) { splashNow(1); haptic('tap'); }
      down = null;
      dragTarget = null;
    };
    function splashNow(power = 1) {
      tiltVel.x += (Math.random() - 0.5) * 2.6 * power;
      tiltVel.z += (Math.random() - 0.5) * 2.6 * power;
      ripple = Math.min(ripple + 0.9 * power, 1.4);
    }
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);

    api.current = { setRatio: (r) => { targetRatio = r; }, splash: splashNow };

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      for (const m of [liquid, surface, glass, bubbles]) {
        m.geometry.dispose();
        (m.material as ShaderMaterial | PointsMaterial).dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      el.remove();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { api.current?.setRatio(ratio); }, [ratio]);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    api.current?.splash(1.1);
  }, [splash]);

  return <div ref={hostRef} className="orb" aria-hidden="true" />;
}
