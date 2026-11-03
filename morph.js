// Fifteen thousand gold and pearl-white particles that keep rebuilding themselves:
// the black pearl with its gold arc (from the logo), the Mercedes EQV, a plane, a clock,
// two clinking champagne glasses and two wedding rings, one per service, bursting into
// a swirl between shapes above a glittering gold reflection on dark water.
import * as THREE from './three.module.min.js';

const canvas = document.getElementById('pearl');
const label = document.getElementById('morph-label');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSmall = () => innerWidth < 820;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.documentElement.classList.add('no-webgl');
}

if (renderer) {
  const N = isSmall() ? 9000 : 15000;
  const additive = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const TAU = Math.PI * 2;

  // ---------- shape helpers: segments or surface samplers, each ending in exactly N points ----------
  let segs = [];
  const S = (a, b) => segs.push([a, b]);
  const poly = (pts, close) => { for (let i = 0; i < pts.length - (close ? 0 : 1); i++) S(pts[i], pts[(i + 1) % pts.length]); };
  const circle = (c, r, axis = 'z', n = 48) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, u = Math.cos(a) * r, v = Math.sin(a) * r;
      pts.push(axis === 'z' ? [c[0] + u, c[1] + v, c[2]] : axis === 'x' ? [c[0], c[1] + v, c[2] + u] : [c[0] + u, c[1], c[2] + v]);
    }
    poly(pts, true);
  };
  function takeSegments(thick = 0.035) {
    const list = segs; segs = [];
    const lens = list.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    const total = lens.reduce((s, l) => s + l, 0);
    return () => {
      let r = Math.random() * total, k = 0;
      while (r > lens[k]) r -= lens[k++];
      const [a, b] = list[k], t = r / lens[k], j = () => (Math.random() - 0.5) * thick;
      return [a[0] + (b[0] - a[0]) * t + j(), a[1] + (b[1] - a[1]) * t + j(), a[2] + (b[2] - a[2]) * t + j()];
    };
  }
  // mix several samplers by weight
  const mixShape = (parts) => () => { let r = Math.random(), acc = 0; for (const [w, f] of parts) { acc += w; if (r <= acc) return f(); } return parts[parts.length - 1][1](); };
  function build(sample, size, float) {
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) out.set(sample(), i * 3);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < out.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], out[i + k]); max[k] = Math.max(max[k], out[i + k]); }
    const s = size / Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
    const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2, cz = (min[2] + max[2]) / 2;
    for (let i = 0; i < out.length; i += 3) {
      out[i] = (out[i] - cx) * s;
      out[i + 1] = float ? (out[i + 1] - cy) * s + 0.65 : (out[i + 1] - min[1]) * s - 1.6;
      out[i + 2] = (out[i + 2] - cz) * s;
    }
    return out;
  }
  const randDir = () => { const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; };

  // 1 · the black pearl and its gold arc
  function pearlShape() {
    const sphere = () => { const d = randDir(); const r = 1.55 * (Math.random() < 0.85 ? 1 : 0.9 + Math.random() * 0.1); return [d[0] * r, d[1] * r + 1.4, d[2] * r]; };
    const arcPts = []; for (let i = 0; i <= 80; i++) { const a = Math.PI * 0.1 + i / 80 * Math.PI * 0.8; arcPts.push([Math.cos(a) * 2.5, Math.sin(a) * 2.5 + 1.0, -0.6]); }
    poly(arcPts);
    return build(mixShape([[0.8, sphere], [0.2, takeSegments(0.03)]]), 5.0);
  }

  // 2 · Mercedes EQV, side profile on both sides joined across the roof, nose and tail
  function vanShape() {
    const arch = (cx, from, to, r = 0.5) => { const p = []; for (let i = 0; i <= 14; i++) { const a = from + (to - from) * i / 14; p.push([cx + Math.cos(a) * r, 0.3 + Math.sin(a) * r]); } return p; };
    const outline = [[-2.5, 0.35], [-2.47, 1.6], [-2.4, 1.92], [-2.15, 2.02], [1.15, 2.02], [1.5, 1.85], [2.05, 1.25], [2.42, 1.0], [2.55, 0.7], [2.55, 0.42], [2.4, 0.3], [2.05, 0.3],
      ...arch(1.55, 0, Math.PI), [1.05, 0.3], [-1.15, 0.3], ...arch(-1.65, 0, Math.PI), [-2.15, 0.3]];
    for (const z of [-0.95, 0.95]) {
      poly(outline.map(([x, y]) => [x, y, z]), true);
      poly([[-2.3, 1.22], [1.95, 1.22]].map(([x, y]) => [x, y, z]));                // beltline
      for (const x of [-1.45, -0.35, 0.75]) S([x, 1.22, z], [x, 1.95, z]);           // pillars
      S([-2.3, 1.22, z], [-2.3, 1.85, z]);
      S([1.0, 0.45, z], [1.0, 1.22, z]); S([-0.35, 0.45, z], [-0.35, 1.22, z]);       // door lines
      for (const cx of [1.55, -1.65]) { circle([cx, 0.3, z * 1.02], 0.4, 'z', 40); circle([cx, 0.3, z * 1.02], 0.24, 'z', 28); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; S([cx, 0.3, z * 1.02], [cx + Math.cos(a) * 0.38, 0.3 + Math.sin(a) * 0.38, z * 1.02]); } }
      S([2.3, 0.95, z * 0.85], [2.5, 0.92, z * 0.55]);                                 // headlight
    }
    for (const [x, y] of [[-2.15, 2.02], [1.15, 2.02], [-0.5, 2.02], [2.05, 1.25], [2.55, 0.7], [2.55, 0.42], [-2.5, 0.35], [-2.47, 1.6]]) S([x, y, -0.95], [x, y, 0.95]);
    for (let z = -0.6; z <= 0.61; z += 0.3) S([2.5, 0.48, z], [2.5, 0.85, z]);         // grille
    return build(takeSegments(0.03), 6.0);
  }

  // 3 · plane: fuselage rings, wings, tail
  function planeShape() {
    const prof = (x) => 0.42 * Math.sqrt(Math.max(0, 1 - Math.pow(x / 3, 4)));
    for (let x = -2.8; x <= 2.8; x += 0.35) circle([x, 1.6, 0], prof(x), 'x', 32);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, p = []; for (let x = -2.95; x <= 2.96; x += 0.1) p.push([x, 1.6 + Math.sin(a) * prof(x), Math.cos(a) * prof(x)]); poly(p); }
    poly([[0.6, 1.5, 0.3], [-0.6, 1.4, 3.2], [-1.1, 1.4, 3.2], [-0.4, 1.5, 0.3]], true);
    poly([[0.6, 1.5, -0.3], [-0.6, 1.4, -3.2], [-1.1, 1.4, -3.2], [-0.4, 1.5, -0.3]], true);
    poly([[-2.2, 1.85, 0], [-2.85, 2.95, 0], [-3.05, 2.95, 0], [-2.9, 1.8, 0]], true);
    poly([[-2.4, 1.65, 0.15], [-2.9, 1.65, 1.2], [-3.05, 1.65, 1.2], [-2.85, 1.65, 0.1]], true);
    poly([[-2.4, 1.65, -0.15], [-2.9, 1.65, -1.2], [-3.05, 1.65, -1.2], [-2.85, 1.65, -0.1]], true);
    for (const z of [1.3, -1.3]) circle([-0.15, 1.3, z], 0.16, 'x', 20);
    for (let x = 2.0; x > -1.8; x -= 0.32) circle([x, 1.75, 0.41], 0.035, 'x', 8);
    return build(takeSegments(0.025), 6.0, true);
  }

  // 4 · clock
  function clockShape() {
    circle([0, 0, 0], 2.2, 'z', 120); circle([0, 0, 0.12], 2.05, 'z', 120); circle([0, 0, 0], 0.08, 'z', 12);
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r1 = i % 5 === 0 ? 1.65 : 1.85; S([Math.cos(a) * r1, Math.sin(a) * r1, 0.05], [Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0.05]); }
    const hand = (a, len, w) => { const c = Math.cos(a), s = Math.sin(a); poly([[-s * w, c * w, 0.1], [c * len, s * len, 0.1], [s * w, -c * w, 0.1]], true); };
    hand(Math.PI / 2 - TAU * (10 / 12 + 10 / 720), 1.15, 0.07); hand(Math.PI / 2 - TAU * (10 / 60), 1.6, 0.05);
    S([0, 2.25, 0], [0, 2.55, 0]); circle([0, 2.62, 0], 0.08, 'z', 12);
    return build(takeSegments(0.03), 5.0, true);
  }

  // 5 · two champagne glasses clinking
  function glassesShape() {
    const prof = [[0.42, 0], [0.06, 0.05], [0.04, 1.0], [0.18, 1.12], [0.32, 1.45], [0.36, 2.0], [0.34, 2.55]];
    const glass = (ox, tilt) => {
      const rot = ([x, y, z]) => [ox + x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt), z];
      for (const [r, y] of prof) { const p = []; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; p.push(rot([Math.cos(a) * r, y, Math.sin(a) * r])); } poly(p, true); }
      for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; poly(prof.map(([r, y]) => rot([Math.cos(a) * r, y, Math.sin(a) * r]))); }
      const lv = []; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; lv.push(rot([Math.cos(a) * 0.35, 1.9, Math.sin(a) * 0.35])); } poly(lv, true);
    };
    glass(-0.62, -0.22); glass(0.62, 0.22);
    const bubbles = () => { const side = Math.random() < 0.5 ? -1 : 1; const y = 1.2 + Math.random() * 0.7, x = side * (0.62 - y * 0.2 * side * side) ; return [side * 0.62 + (Math.random() - 0.5) * 0.25 - side * y * 0.18, y, (Math.random() - 0.5) * 0.25]; };
    const sparks = () => { const d = randDir(); const r = 0.1 + Math.random() * 0.45; return [d[0] * r, 2.95 + d[1] * r * 0.6, d[2] * r * 0.4]; };
    return build(mixShape([[0.88, takeSegments(0.025)], [0.07, bubbles], [0.05, sparks]]), 4.6);
  }

  // 6 · two interlocked wedding rings
  function ringsShape() {
    const torus = (c, R, r, rx, ry) => () => {
      const u = Math.random() * TAU, v = Math.random() * TAU;
      let x = (R + r * Math.cos(v)) * Math.cos(u), y = (R + r * Math.cos(v)) * Math.sin(u), z = r * Math.sin(v);
      let y1 = y * Math.cos(rx) - z * Math.sin(rx), z1 = y * Math.sin(rx) + z * Math.cos(rx);
      let x2 = x * Math.cos(ry) + z1 * Math.sin(ry), z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
      return [x2 + c[0], y1 + c[1], z2 + c[2]];
    };
    const sparkle = () => { const d = randDir(); return [0.9 + d[0] * 0.25, 2.55 + d[1] * 0.25, d[2] * 0.25]; };
    return build(mixShape([[0.48, torus([-0.62, 1.3, 0], 1.05, 0.13, 0.25, 0.35)], [0.48, torus([0.62, 1.3, 0], 1.05, 0.13, -0.2, -0.9)], [0.04, sparkle]]), 4.6, true);
  }

  const shapes = [
    { name: 'Black Pearl Limousine', pts: pearlShape() },
    { name: 'Mercedes EQV AMG Line', pts: vanShape() },
    { name: 'Lufthavnstransfer', pts: planeShape() },
    { name: 'Timekørsel', pts: clockShape() },
    { name: 'Event og VIP', pts: glassesShape() },
    { name: 'Bryllupskørsel', pts: ringsShape() },
  ];

  // ---------- particles ----------
  const chaos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { const d = randDir(), r = 3 + Math.random() * 6; chaos.set([d[0] * r, d[1] * r * 0.7 + 0.5, d[2] * r], i * 3); seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  const aFrom = new THREE.BufferAttribute(chaos.slice(), 3), aTo = new THREE.BufferAttribute(shapes[0].pts.slice(), 3);
  geo.setAttribute('position', aTo);
  geo.setAttribute('aFrom', aFrom);
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);

  const uniforms = {
    uMix: { value: reduceMotion ? 1 : 0 }, uTime: { value: 0 }, uPixel: { value: Math.min(devicePixelRatio, 2) },
    uSize: { value: isSmall() ? 22 : 20 }, uMouse: { value: new THREE.Vector2(9, 9) }, uAspect: { value: 1 },
  };
  const particles = new THREE.Points(geo, new THREE.ShaderMaterial(additive({
    uniforms,
    vertexShader: `
      uniform float uMix, uTime, uPixel, uSize, uAspect; uniform vec2 uMouse;
      attribute vec3 aFrom; attribute float aSeed; varying float vGlow, vPearl;
      void main() {
        float m = clamp(uMix * 1.45 - aSeed * 0.45, 0.0, 1.0);
        m = m * m * (3.0 - 2.0 * m);
        vec3 p = mix(aFrom, position, m);
        float burst = sin(3.14159 * m);
        vec3 dir = normalize(vec3(sin(aSeed * 91.0), cos(aSeed * 57.0) * 0.8, sin(aSeed * 33.0) + 0.01));
        p += dir * burst * (1.0 + aSeed * 2.2);
        p.xz = mat2(cos(burst * 1.2), -sin(burst * 1.2), sin(burst * 1.2), cos(burst * 1.2)) * p.xz;
        p += 0.018 * vec3(sin(uTime * 0.9 + aSeed * 40.0), cos(uTime * 0.8 + aSeed * 30.0), sin(uTime * 0.7 + aSeed * 20.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vec2 ndc = gl_Position.xy / gl_Position.w; vec2 d = ndc - uMouse; d.x *= uAspect;
        float f = smoothstep(0.3, 0.0, length(d));
        vec2 push = normalize(d + 1e-4); push.x /= uAspect;
        gl_Position.xy += push * f * 0.08 * gl_Position.w;
        float wave = smoothstep(0.93, 1.0, sin(p.y * 2.2 + p.x * 0.8 - uTime * 1.8 + aSeed * 1.2));
        vGlow = wave + burst * 0.8 + f * 0.6;
        vPearl = step(0.72, aSeed);
        gl_PointSize = uSize * uPixel * (0.55 + aSeed * 0.9) * (1.0 + vGlow * 0.8) / -mv.z;
      }`,
    fragmentShader: `
      varying float vGlow, vPearl;
      void main() {
        float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        vec3 gold = vec3(0.95, 0.74, 0.36), pearl = vec3(0.98, 0.95, 0.9);
        vec3 col = mix(mix(gold, pearl, vPearl), vec3(1.0, 0.97, 0.9), clamp(vGlow, 0.0, 1.0));
        gl_FragColor = vec4(col, smoothstep(0.5, 0.0, d) * (0.85 + vGlow * 0.6));
      }`,
  })));
  const group = new THREE.Group();
  group.add(particles);
  scene.add(group);

  // Water with a glittering gold reflection column, as in the logo
  const timeU = { value: 0 };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShaderMaterial(additive({
    uniforms: { uTime: timeU },
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime; varying vec3 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float x = vW.x, z = vW.z;
        float lane = floor(z * 9.0 + uTime * 0.6);
        float ripple = smoothstep(0.35, 0.0, abs(fract(z * 9.0 + uTime * 0.6) - 0.5));
        float width = 0.7 + 1.2 * hash(vec2(lane, 1.0));
        float column = exp(-pow(x / width, 2.0)) * smoothstep(-6.0, 0.5, z) * smoothstep(6.5, 1.0, z);
        float flicker = 0.55 + 0.45 * sin(uTime * 2.0 + lane * 1.7);
        gl_FragColor = vec4(mix(vec3(0.95, 0.66, 0.22), vec3(1.0, 0.9, 0.68), exp(-pow(x / (width * 0.35), 2.0))), column * ripple * flicker * 0.6);
      }`,
  })));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.75;
  scene.add(water);
  const sp = new Float32Array((isSmall() ? 900 : 1800) * 3);
  for (let i = 0; i < sp.length; i += 3) sp.set([(Math.random() - 0.5) * 120, Math.random() * 50 - 2, -20 - Math.random() * 60], i);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial(additive({ color: 0xfff1d6, size: 0.12, opacity: 0.55 }))));

  // ---------- timeline ----------
  const HOLD = 3.4, MORPH = 2.0, FIRST = 2.6;
  // ?shape=N freezes on one shape (used for screenshots)
  const forced = new URLSearchParams(location.search).get('shape');
  let current = forced ? (+forced % shapes.length) : 0, phaseStart = performance.now() / 1000, morphing = !reduceMotion && !forced, firstRun = true;
  if (forced) { aTo.array.set(shapes[current].pts); aTo.needsUpdate = true; uniforms.uMix.value = 1; }
  const showLabel = (name) => { if (!label) return; label.classList.remove('in'); void label.offsetWidth; label.querySelector('b').textContent = name; label.classList.add('in'); };
  showLabel(shapes[current].name);
  function nextShape() {
    aFrom.array.set(shapes[current].pts); aFrom.needsUpdate = true;
    current = (current + 1) % shapes.length;
    aTo.array.set(shapes[current].pts); aTo.needsUpdate = true;
    uniforms.uMix.value = 0; morphing = true; phaseStart = performance.now() / 1000;
    showLabel(shapes[current].name);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, isSmall() ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    uniforms.uAspect.value = camera.aspect;
    camera.position.set(0, 2.4, 14); camera.lookAt(0, 0.4, 0);
    group.scale.setScalar(isSmall() ? 0.7 : 0.84);
    if (isSmall()) camera.setViewOffset(w, h, 0, h * 0.24, w, h);
    else camera.setViewOffset(w, h, -w * 0.22, -h * 0.02, w, h);
  }
  resize();
  addEventListener('resize', resize);

  const mouse = { x: 9, y: 9, tx: 9, ty: 9 };
  addEventListener('pointermove', e => { mouse.tx = (e.clientX / innerWidth) * 2 - 1; mouse.ty = -(e.clientY / innerHeight) * 2 + 1; if (mouse.x > 5) { mouse.x = mouse.tx; mouse.y = mouse.ty; } });
  document.addEventListener('pointerleave', () => { mouse.tx = mouse.x = 9; });

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  const t0 = performance.now() / 1000;
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const now = performance.now() / 1000, t = now - t0;
    if (!reduceMotion && !forced) {
      const dur = firstRun ? FIRST : MORPH;
      if (morphing) {
        uniforms.uMix.value = Math.min(1, (now - phaseStart) / dur);
        if (uniforms.uMix.value >= 1) { morphing = false; firstRun = false; phaseStart = now; }
      } else if (now - phaseStart > HOLD) nextShape();
    }
    uniforms.uTime.value = timeU.value = reduceMotion ? 0 : t;
    if (mouse.tx < 5) { mouse.x += (mouse.tx - mouse.x) * 0.08; mouse.y += (mouse.ty - mouse.y) * 0.08; }
    uniforms.uMouse.value.set(mouse.tx < 5 ? mouse.x : 9, mouse.tx < 5 ? mouse.y : 9);
    group.rotation.y = -0.45 + (reduceMotion ? 0 : Math.sin(t * 0.22) * 0.5) + (mouse.tx < 5 ? mouse.x * 0.2 : 0) + scrollY * 0.001;
    renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
  document.documentElement.classList.add('pearl-ready');
}
