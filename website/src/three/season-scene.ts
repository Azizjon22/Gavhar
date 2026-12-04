import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Season } from '../lib/season';

/**
 * Bosh ekrandagi fasl sahnasi — sayt o'zi hozirgi faslga kiradi:
 *  - qish: aylanib tushayotgan qor parchalari va mayin qor;
 *  - bahor: o'rik/olcha gulbarglari;
 *  - yoz: atirgul gulbarglari va oltin chiroqchalar;
 *  - kuz: sariq-qizil barglar.
 * Yuqoridan qandil kabi nur — rangi faslga mos.
 *
 * Har bir gulbargning harakati vertex shader ichida hisoblanadi — protsessor har kadrda faqat
 * bir nechta raqamni yangilaydi. Sichqoncha yaqinidagi gulbarglar chetga suriladi, shamol
 * sichqoncha tomonga esadi, skroll qilinganda gulbarglar tezroq tushadi.
 *
 * Unumdorlik: ekrandan chiqsa yoki tab yashirilsa — chizish to'xtaydi; kuchsiz qurilmada
 * gulbarg kamroq va piksel zichligi past; dastlabki soniyalarda kadr sekin bo'lsa — sifat
 * avtomatik tushiriladi.
 */

export interface SeasonSceneOptions {
  season: Season;
  reducedMotion: boolean;
  lowPower: boolean;
}

export interface SeasonSceneHandle {
  dispose: () => void;
}

const FOV = 35;
const CAMERA_Z = 7;
const DEPTH = 3; // gulbarglar z: -DEPTH..+DEPTH

interface Look {
  /** Fragment shaderdagi shakl: 0 atirgul, 1 o'rik guli, 2 barg, 3 qor parchasi. */
  shape: 0 | 1 | 2 | 3;
  palette: [string, number][];
  /** [kuchsiz qurilma, oddiy] */
  count: [number, number];
  size: number;
  fall: number;
  spin: number;
  /** Egilish va tebranish (qor — yassi). */
  cup: number;
  wave: number;
  /** Aylanish o'qi: 1 — har tomonga, 0 — asosan o'z tekisligida (qor). */
  tumble: number;
  glow: string;
  glowIntensity: number;
  bokeh: { color: string; count: [number, number]; size: number; rise: number; alpha: number };
}

const LOOKS: Record<Season, Look> = {
  winter: {
    shape: 3,
    palette: [
      ['#ffffff', 0.6],
      ['#eef6ff', 0.28],
      ['#d9ebff', 0.12],
    ],
    count: [55, 100],
    size: 0.24,
    fall: 0.2,
    spin: 0.5,
    cup: 0,
    wave: 0,
    tumble: 0.35,
    glow: '#d6e6ff',
    glowIntensity: 0.26,
    // Fonda mayda yog'ayotgan qor.
    bokeh: { color: '#ffffff', count: [110, 220], size: 120, rise: -1, alpha: 1.6 },
  },
  spring: {
    shape: 1,
    palette: [
      ['#fff7fa', 0.24],
      ['#fde1ea', 0.3],
      ['#f9c4d6', 0.28],
      ['#f09bb8', 0.18],
    ],
    count: [90, 160],
    size: 0.25,
    fall: 0.27,
    spin: 0.9,
    cup: 0.8,
    wave: 1,
    tumble: 1,
    glow: '#ffe0ea',
    glowIntensity: 0.28,
    bokeh: { color: '#fff1f6', count: [40, 70], size: 170, rise: 1, alpha: 0.45 },
  },
  summer: {
    shape: 0,
    palette: [
      ['#fffaf3', 0.34],
      ['#f9dcdc', 0.28],
      ['#f2b6be', 0.2],
      ['#f8ead0', 0.1],
      ['#d76d80', 0.08],
    ],
    count: [60, 95],
    size: 0.3,
    fall: 0.32,
    spin: 1,
    cup: 1,
    wave: 1,
    tumble: 1,
    glow: '#f3d9a0',
    glowIntensity: 0.32,
    // Yoz kechasining oltin chiroqchalari.
    bokeh: { color: '#f5d98f', count: [40, 80], size: 200, rise: 1, alpha: 1 },
  },
  autumn: {
    shape: 2,
    palette: [
      ['#eaa63c', 0.28],
      ['#dc7a2c', 0.24],
      ['#bf4b2c', 0.18],
      ['#f1cb62', 0.18],
      ['#9a6232', 0.12],
    ],
    count: [50, 85],
    size: 0.36,
    fall: 0.36,
    spin: 1.3,
    cup: 0.55,
    wave: 0.6,
    tumble: 1,
    glow: '#f2b36a',
    glowIntensity: 0.3,
    bokeh: { color: '#ffc47e', count: [35, 70], size: 190, rise: 1, alpha: 0.85 },
  },
};

const PETAL_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uFall;
  uniform float uDrift;
  uniform vec3 uBox;
  uniform vec2 uPointer;
  uniform float uPointerOn;
  uniform float uSize;
  uniform float uCup;
  uniform float uWave;
  attribute vec4 aSeed;   // x, y, z (-1..1), faza
  attribute vec4 aSpin;   // aylanish o'qi va tezligi
  attribute vec3 aColor;
  attribute float aScale;
  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vFade;

  mat3 rotAxis(vec3 a, float angle) {
    float s = sin(angle);
    float c = cos(angle);
    float oc = 1.0 - c;
    return mat3(
      oc * a.x * a.x + c,       oc * a.x * a.y + a.z * s, oc * a.z * a.x - a.y * s,
      oc * a.x * a.y - a.z * s, oc * a.y * a.y + c,       oc * a.y * a.z + a.x * s,
      oc * a.z * a.x + a.y * s, oc * a.y * a.z - a.x * s, oc * a.z * a.z + c
    );
  }

  void main() {
    vUv = uv;
    vColor = aColor;
    float ph = aSeed.w;

    // Gulbarg shakli: kosachaga o'xshab egilgan, uchi biroz qayrilgan, shamolda titraydi.
    vec3 p = position;            // x: -0.5..0.5, y: 0..1
    float u = p.x * 2.0;
    float v = p.y;
    float cup = uCup * (0.32 + 0.14 * sin(uTime * 1.6 + ph * 5.0));
    float wave = uWave * sin(v * 3.2 + uTime * 2.4 + ph);
    float curl = uCup * 0.22;
    p.z = cup * u * u * 0.5 - curl * v * v + 0.05 * wave;
    vec3 n = normalize(vec3(
      -cup * u * 2.0,
      curl * 2.0 * v - 0.16 * uWave * cos(v * 3.2 + uTime * 2.4 + ph),
      1.0
    ));
    p.y -= 0.5;

    float scale = aScale * uSize;
    p *= scale;

    // Aylanib-qalqib tushish.
    float angle = uTime * aSpin.w + ph * 6.2831;
    mat3 r = rotAxis(aSpin.xyz, angle) * rotAxis(vec3(1.0, 0.0, 0.0), sin(uTime * 1.1 + ph * 4.0) * 0.45 * uCup);
    p = r * p;
    n = r * n;

    float speed = 0.65 + 0.7 * fract(ph * 7.13);
    float height = uBox.y;
    float y = mod(aSeed.y * height * 0.5 - uFall * speed, height) - height * 0.5;
    float x = aSeed.x * uBox.x + sin(uTime * 0.55 + ph * 3.0) * 0.45 + uDrift * (0.6 + fract(ph * 3.7));
    x = mod(x + uBox.x, uBox.x * 2.0) - uBox.x;
    float z = aSeed.z * ${DEPTH.toFixed(1)} + cos(uTime * 0.37 + ph) * 0.3;

    // Sichqoncha yaqinidagi gulbarglar yumshoq chetga suriladi.
    vec2 away = vec2(x, y) - uPointer * (1.0 - z / ${CAMERA_Z.toFixed(1)});
    float dist = length(away);
    float push = uPointerOn * (1.0 - smoothstep(0.0, 1.5, dist)) * 0.8;
    vec2 offset = away / max(dist, 0.001) * push;

    vec4 mv = modelViewMatrix * vec4(p + vec3(x + offset.x, y + offset.y, z), 1.0);
    gl_Position = projectionMatrix * mv;
    vNormal = normalize(normalMatrix * n);
    // Uzoqdagi gulbarglar biroz xiraroq — chuqurlik hissi.
    vFade = 1.0 - 0.45 * smoothstep(${CAMERA_Z.toFixed(1)}, ${(CAMERA_Z + DEPTH + 0.5).toFixed(1)}, -mv.z);
  }
`;

const PETAL_FRAGMENT = /* glsl */ `
  uniform vec3 uLight;
  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying float vFade;

  #if SHAPE == 3
  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
  }
  #endif

  void main() {
    float u = (vUv.x - 0.5) * 2.0;
    float v = vUv.y;

    #if SHAPE == 0
      // Atirgul gulbargi: tagi ingichka, yuqorisi keng va yumaloq, uchida kichik o'yiq.
      float width = pow(sin(3.14159 * clamp(v * 0.9 + 0.06, 0.0, 1.0)), 0.6) * (0.42 + 0.58 * smoothstep(0.0, 0.62, v));
      float notch = 0.1 * exp(-u * u * 30.0);
      float sd = min(width - abs(u), (0.97 - notch - v) * 2.0);
    #elif SHAPE == 1
      // O'rik/olcha gulbargi: yumaloqroq, uchida chuqurroq o'yiq.
      float width = sqrt(max(sin(3.14159 * clamp(v * 0.86 + 0.12, 0.0, 1.0)), 0.0)) * (0.3 + 0.7 * smoothstep(0.0, 0.45, v));
      float notch = 0.2 * exp(-u * u * 16.0);
      float sd = min(width - abs(u), (0.96 - notch - v) * 2.0);
    #elif SHAPE == 2
      // Barg: ikki uchi o'tkir, cheti mayda tishli.
      float width = pow(sin(3.14159 * v), 0.85) * 0.72 * (1.0 - 0.05 * abs(sin(v * 46.0)));
      float sd = width - abs(u);
    #else
      // Qor parchasi: olti nurli, har nurida ikki juft shoxcha.
      vec2 q = vec2(u, v * 2.0 - 1.0);
      float radius = length(q);
      float sector = 3.14159 / 3.0;
      float a = abs(mod(atan(q.y, q.x) + sector * 0.5, sector) - sector * 0.5);
      vec2 f = radius * vec2(cos(a), sin(a));
      float d = segment(f, vec2(0.0), vec2(0.94, 0.0));
      d = min(d, segment(f, vec2(0.4, 0.0), vec2(0.4, 0.0) + 0.3 * vec2(0.5, 0.866)));
      d = min(d, segment(f, vec2(0.66, 0.0), vec2(0.66, 0.0) + 0.18 * vec2(0.5, 0.866)));
      d = min(d, abs(radius - 0.17));
      float sd = 0.055 - d;
    #endif

    float alpha = smoothstep(0.0, fwidth(sd) * 1.5, sd) * vFade;
    if (alpha < 0.02) discard;

    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    float diffuse = max(dot(n, uLight), 0.0);
    float through = max(dot(-n, uLight), 0.0);   // nur gulbarg orqali o'tadi

    #if SHAPE == 3
      // Qor: oppoq, nur tushganda yaltiraydi.
      vec3 color = vColor * (0.88 + 0.18 * diffuse) + vec3(1.0) * pow(diffuse, 24.0) * 0.35;
      alpha *= 0.92;
    #elif SHAPE == 2
      vec3 base = vColor * mix(0.78, 1.05, v);
      base *= 0.86 + 0.14 * smoothstep(0.015, 0.05, abs(u));                        // markaziy tomir
      base *= 0.95 + 0.05 * smoothstep(0.0, 0.12, abs(fract(v * 7.0 + abs(u) * 2.2) - 0.5)); // yon tomirlar
      base = mix(base, base * vec3(0.82, 0.6, 0.45), smoothstep(0.55, 1.0, abs(u) / max(width, 0.01)) * 0.5);
      vec3 color = base * (0.62 + 0.45 * diffuse) + vColor * through * 0.28;
    #else
      #if SHAPE == 1
        float ambient = 0.8;
      #else
        float ambient = 0.66;
      #endif
      vec3 base = vColor * mix(0.74, 1.04, smoothstep(0.0, 0.8, v));
      base = mix(base * vec3(1.0, 0.86, 0.8), base, smoothstep(0.0, 0.3, v)); // tagi iliqroq
      base *= 0.97 + 0.03 * sin(u * 38.0 + v * 6.0); // nozik tomirlar
      vec3 color = base * (ambient + 0.4 * diffuse) + vColor * through * 0.3
        + vec3(1.0, 0.95, 0.86) * pow(diffuse, 18.0) * 0.12;
    #endif

    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

const BOKEH_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform vec3 uBox;
  uniform float uRise;
  attribute vec4 aSeed;
  varying float vAlpha;
  void main() {
    float ph = aSeed.w;
    float height = uBox.y;
    // uRise > 0 — uchqunlardek yuqoriga suzadi; < 0 — qor kabi pastga yog'adi.
    float speed = uRise > 0.0 ? 0.06 + 0.08 * fract(ph * 5.3) : 0.22 + 0.25 * fract(ph * 5.3);
    float y = mod(aSeed.y * height * 0.5 + uRise * uTime * speed, height) - height * 0.5;
    float sway = uRise > 0.0 ? 0.25 : 0.5;
    float x = aSeed.x * uBox.x + sin(uTime * 0.3 + ph * 2.0) * sway;
    float z = aSeed.z * ${DEPTH.toFixed(1)} - 1.0;
    vec4 mv = modelViewMatrix * vec4(x, y, z, 1.0);
    gl_Position = projectionMatrix * mv;
    float twinkle = 0.5 + 0.5 * sin(uTime * (0.9 + fract(ph * 9.1)) + ph * 6.2831);
    vAlpha = (0.25 + 0.75 * twinkle) * (1.0 - smoothstep(height * 0.3, height * 0.5, abs(y)));
    gl_PointSize = uSize * (0.4 + fract(ph * 13.7)) * uPixelRatio / -mv.z;
  }
`;

const BOKEH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    // Fokusdan tashqaridagi yumshoq nuqta — zal chiroqlari yoki qor.
    float a = pow(1.0 - smoothstep(0.0, 0.5, d), 1.6) * 0.5 * vAlpha * uAlpha;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }
`;

const GLOW_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLOW_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    vec2 q = (vUv - 0.5) * vec2(1.0, 1.6);
    float glow = pow(max(1.0 - length(q) * 2.0, 0.0), 2.4);
    gl_FragColor = vec4(uColor, glow * uIntensity);
    #include <colorspace_fragment>
  }
`;

function pickColor(palette: [string, number][], random: number): Color {
  let acc = 0;
  for (const [hex, weight] of palette) {
    acc += weight;
    if (random <= acc) return new Color(hex);
  }
  return new Color(palette[0]![0]);
}

/** -1..1 oralig'ida tasodifiy son. */
const spread = () => Math.random() * 2 - 1;

export function createSeasonScene(
  container: HTMLElement,
  options: SeasonSceneOptions,
): SeasonSceneHandle {
  const look = LOOKS[options.season];
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  const pixelRatioCap = options.lowPower ? 1.25 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, pixelRatioCap));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.set(0, 0, CAMERA_Z);

  const box = new Vector3(6, 6, DEPTH);

  // ── Gulbarglar ──
  const petalCount = look.count[options.lowPower ? 0 : 1];
  const petalShape = new PlaneGeometry(1, 1, 6, 8);
  petalShape.translate(0, 0.5, 0);
  const petalGeometry = new InstancedBufferGeometry();
  petalGeometry.index = petalShape.index;
  petalGeometry.setAttribute('position', petalShape.getAttribute('position'));
  petalGeometry.setAttribute('uv', petalShape.getAttribute('uv'));
  const seeds = new Float32Array(petalCount * 4);
  const spins = new Float32Array(petalCount * 4);
  const colors = new Float32Array(petalCount * 3);
  const scales = new Float32Array(petalCount);
  const axis = new Vector3();
  for (let i = 0; i < petalCount; i += 1) {
    seeds.set([spread(), spread(), spread(), Math.random()], i * 4);
    // Qor parchasi asosan o'z tekisligida aylanadi, gulbarg va barg — har tomonga.
    axis
      .set(
        spread() * 0.6 * look.tumble,
        spread() * look.tumble,
        spread() * 0.35 + (1 - look.tumble),
      )
      .normalize();
    const turn = (0.25 + Math.random() * 0.6) * look.spin;
    spins.set([axis.x, axis.y, axis.z, turn * (Math.random() < 0.5 ? -1 : 1)], i * 4);
    const color = pickColor(look.palette, Math.random());
    colors.set([color.r, color.g, color.b], i * 3);
    scales[i] = 0.7 + Math.random() * 0.45;
  }
  petalGeometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  petalGeometry.setAttribute('aSpin', new InstancedBufferAttribute(spins, 4));
  petalGeometry.setAttribute('aColor', new InstancedBufferAttribute(colors, 3));
  petalGeometry.setAttribute('aScale', new InstancedBufferAttribute(scales, 1));
  petalGeometry.instanceCount = petalCount;

  const pointerWorld = new Vector2(99, 99);
  const petalMaterial = new ShaderMaterial({
    vertexShader: PETAL_VERTEX,
    fragmentShader: PETAL_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uFall: { value: 0 },
      uDrift: { value: 0 },
      uBox: { value: box },
      uPointer: { value: pointerWorld },
      uPointerOn: { value: 0 },
      uSize: { value: look.size },
      uCup: { value: look.cup },
      uWave: { value: look.wave },
      uLight: { value: new Vector3(0.35, 0.75, 0.55).normalize() },
    },
    defines: { SHAPE: look.shape },
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const petals = new Mesh(petalGeometry, petalMaterial);
  petals.frustumCulled = false;
  scene.add(petals);

  // ── Yuqoridan qandil nuri ──
  const glowMaterial = new ShaderMaterial({
    vertexShader: GLOW_VERTEX,
    fragmentShader: GLOW_FRAGMENT,
    uniforms: {
      uColor: { value: new Color(look.glow) },
      uIntensity: { value: look.glowIntensity },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const glowGeometry = new PlaneGeometry(1, 1);
  const glow = new Mesh(glowGeometry, glowMaterial);
  glow.position.z = -DEPTH - 0.5;
  scene.add(glow);

  // ── Oltin chiroqchalar ──
  const bokehCount = look.bokeh.count[options.lowPower ? 0 : 1];
  const bokehSeeds = new Float32Array(bokehCount * 4);
  for (let i = 0; i < bokehCount; i += 1) {
    bokehSeeds.set([spread(), spread(), spread(), Math.random()], i * 4);
  }
  const bokehGeometry = new BufferGeometry();
  // three pozitsiyasiz geometriyani chizmaydi — haqiqiy joy shaderda hisoblanadi.
  bokehGeometry.setAttribute(
    'position',
    new Float32BufferAttribute(new Float32Array(bokehCount * 3), 3),
  );
  bokehGeometry.setAttribute('aSeed', new Float32BufferAttribute(bokehSeeds, 4));
  const bokehMaterial = new ShaderMaterial({
    vertexShader: BOKEH_VERTEX,
    fragmentShader: BOKEH_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
      uSize: { value: look.bokeh.size },
      uBox: { value: box },
      uRise: { value: look.bokeh.rise },
      uAlpha: { value: look.bokeh.alpha },
      uColor: { value: new Color(look.bokeh.color) },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const bokeh = new Points(bokehGeometry, bokehMaterial);
  bokeh.frustumCulled = false;
  scene.add(bokeh);

  // ── O'lcham ──
  let height = 1;
  let viewW = 1;
  let viewH = 1;
  const layout = () => {
    const width = container.clientWidth || 1;
    height = container.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    viewH = 2 * CAMERA_Z * Math.tan(MathUtils.degToRad(FOV / 2));
    viewW = viewH * camera.aspect;
    // Orqadagi (uzoq) qatlam ham ekranni to'ldirsin — quti ko'rinadigan maydondan kengroq.
    const far = (CAMERA_Z + DEPTH) / CAMERA_Z;
    box.set(viewW * 0.5 * far + 0.6, viewH * far + 1.2, DEPTH);
    // Telefonda gulbarglar ekranga nisbatan juda katta bo'lib ketmasin.
    petalMaterial.uniforms.uSize!.value = look.size * MathUtils.clamp(viewW / 6.5, 0.85, 1);
    glow.scale.set(viewW * 1.1, viewH * 1.05, 1);
    glow.position.y = viewH * 0.42;
  };
  layout();

  // ── Holat: sichqoncha, skroll, ko'rinish ──
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, on: 0, targetOn: 0 };
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const onPointerMove = (event: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    pointer.tx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.ty = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    pointer.targetOn = event.clientY < rect.bottom ? 1 : 0;
  };
  const onPointerLeave = () => {
    pointer.targetOn = 0;
  };
  if (finePointer) {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);
  }

  let visible = true;
  let pageVisible = !document.hidden;
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? true;
    if (visible) start();
  });
  intersection.observe(container);
  const onVisibility = () => {
    pageVisible = !document.hidden;
    if (pageVisible) start();
  };
  document.addEventListener('visibilitychange', onVisibility);

  const resize = new ResizeObserver(() => {
    layout();
    if (options.reducedMotion) render(0);
  });
  resize.observe(container);

  // ── Kadr ──
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;
  let fall = 0;
  let drift = 0;
  let lastScroll = window.scrollY;
  let boost = 0;
  let frames = 0;
  let slowFrames = 0;
  let degraded = options.lowPower;

  const degrade = () => {
    if (degraded) return;
    degraded = true;
    petalGeometry.instanceCount = Math.round(petalCount * 0.55);
    bokehGeometry.setDrawRange(0, Math.round(bokehCount * 0.5));
    renderer.setPixelRatio(1);
    bokehMaterial.uniforms.uPixelRatio!.value = 1;
    layout();
  };

  const render = (delta: number) => {
    elapsed += delta;

    // Skroll tezligi gulbarglarni bir zum tezlashtiradi, keyin asta so'nadi.
    const scrollY = window.scrollY;
    if (delta > 0) {
      const velocity = Math.abs(scrollY - lastScroll) / height / delta;
      boost = Math.max(boost * Math.exp(-delta * 2.5), Math.min(velocity, 2.5));
    }
    lastScroll = scrollY;

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, delta * 4);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, delta * 4);
    pointer.on += (pointer.targetOn - pointer.on) * Math.min(1, delta * 3);

    fall += delta * (look.fall + boost * 0.9);
    drift += delta * (0.1 + (finePointer ? pointer.x * 0.22 : 0));
    const uniforms = petalMaterial.uniforms;
    uniforms.uTime!.value = elapsed;
    uniforms.uFall!.value = fall;
    uniforms.uDrift!.value = drift;
    uniforms.uPointerOn!.value = pointer.on;
    // Ekran koordinatasini z=0 tekislikdagi dunyo koordinatasiga o'tkazamiz.
    pointerWorld.set((pointer.x * viewW) / 2, (pointer.y * viewH) / 2);

    bokehMaterial.uniforms.uTime!.value = elapsed;
    glowMaterial.uniforms.uIntensity!.value = look.glowIntensity + Math.sin(elapsed * 0.9) * 0.05;

    // Bosh ekrandan pastga tushganda sahna asta yuqoriga ketadi.
    const progress = MathUtils.clamp(scrollY / height, 0, 1);
    scene.position.y = progress * 1.2;

    renderer.render(scene, camera);
  };

  const loop = (now: number) => {
    raf = 0;
    if (!visible || !pageVisible) return; // to'xtaydi; ko'ringanda start() qayta yoqadi
    const frameMs = now - last;
    const delta = Math.min(frameMs / 1000, 1 / 20);
    last = now;
    render(delta);

    // Dastlabki ~2 soniyada kadrlarning yarmidan ko'pi 24ms dan sekin bo'lsa — sifatni pasaytiramiz.
    frames += 1;
    if (!degraded && frames > 20 && frames <= 140 && frameMs > 24) slowFrames += 1;
    if (!degraded && frames === 140 && slowFrames > 60) degrade();

    raf = requestAnimationFrame(loop);
  };

  function start() {
    if (options.reducedMotion || raf || !visible || !pageVisible) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }

  if (options.reducedMotion) {
    elapsed = 3;
    render(0);
  } else start();

  return {
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      intersection.disconnect();
      resize.disconnect();
      for (const disposable of [
        petalShape,
        petalGeometry,
        petalMaterial,
        glowGeometry,
        glowMaterial,
        bokehGeometry,
        bokehMaterial,
      ]) {
        disposable.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
