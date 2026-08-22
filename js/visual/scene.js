/**
 * visual/scene.js
 * ================================
 * Фоновый объект: SDF-геометрия во фрагментном шейдере.
 * У каждого раздела свой объект, переход между ними — перетекание.
 * Только для десктопа: на узких экранах сцена не создаётся.
 */

const PAGE_PRESETS = {
    dashboard: 0,
    clients: 1,
    'client-profile': 1,
    calendar: 2,
    trainings: 3,
    'exercise-directory': 3,
    'program-templates': 3,
    payments: 4,
    subscriptions: 4,
    statistics: 5,
    reminders: 5,
    settings: 2,
    more: 2
};

const MIN_WIDTH = 900;

/* Потолок по числу пикселей рендера: держит стоимость кадра сопоставимой
   и на ноутбуке, и на 4K-мониторе. */
const MAX_PIXELS = 3000000;

/* Куда смещён объект. В приложении — правый нижний угол, на экране входа —
   центр, чтобы карточка легла прямо на него, как на референсе. */
const APP_OFFSET = [0.48, -0.26];
const AUTH_OFFSET = [0.0, -0.04];

/* Рендерим с запасом относительно экрана и даём браузеру ужать — это
   суперсэмплинг. Нижняя ступень намеренно не опускается ниже плотности
   экрана: ниже начинается «майнкрафт». */
const QUALITY_STEPS = [1.4, 1.1, 0.9];

const VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2  uRes;
uniform float uTime;
uniform vec2  uRot;
uniform vec2  uOffset;
uniform int   uA;
uniform int   uB;
uniform float uMix;

mat2 rot(float a){ float s=sin(a), c=cos(a); return mat2(c,-s,s,c); }
float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0-h);
}
float sdSphere(vec3 p, float r){ return length(p) - r; }

/* 0 — скрученная лента-тор. Главная. */
float sdKnot(vec3 p, float t){
  p.xz *= rot(t*0.22);
  float a = atan(p.z, p.x);
  vec2 q = vec2(length(p.xz) - 1.0, p.y);
  q *= rot(a*1.5 + t*0.35);
  q = abs(q) - vec2(0.30, 0.085);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
}
/* 1 — слипающиеся капли. Клиенты. */
float sdCells(vec3 p, float t){
  float d = sdSphere(p - vec3(sin(t*0.62)*0.34, cos(t*0.53)*0.3, 0.0), 0.52);
  for(int i=0;i<4;i++){
    float f = float(i) + 1.0;
    vec3 o = vec3(sin(t*0.44*f + f)*0.78, cos(t*0.37*f + f*2.0)*0.62, sin(t*0.31*f + f*3.0)*0.6);
    d = smin(d, sdSphere(p - o, 0.30 + 0.05*sin(t*0.8 + f)), 0.42);
  }
  return d;
}
/* 2 — гироид-решётка. Календарь и настройки. */
float sdLattice(vec3 p, float t){
  vec3 q = p;
  q.xy *= rot(t*0.17);
  q.yz *= rot(t*0.11);
  float g = dot(sin(q*3.1), cos(q.zxy*3.1)) / 3.1;
  float shell = length(p) - 1.22;
  return max(shell, abs(g) - 0.055);
}
/* 3 — пружина. Тренировки. */
float sdCoil(vec3 p, float t){
  p.xz *= rot(t*0.3);
  float a = atan(p.z, p.x);
  float r = length(p.xz) - 0.86;
  float y = mod(p.y + a*0.0796 + t*0.06, 0.42) - 0.21;
  float tube = length(vec2(r, y)) - 0.135;
  float cap = length(p) - 1.28;
  return max(tube, cap);
}
/* 4 — стопка дисков. Оплаты и пакеты. */
float sdDiscs(vec3 p, float t){
  p.xz *= rot(t*0.26);
  float d = 1e5;
  for(int i=0;i<4;i++){
    float f = float(i);
    vec3 q = p - vec3(sin(t*0.5 + f)*0.16, -0.52 + f*0.35, cos(t*0.42 + f)*0.16);
    q.xz *= rot(t*0.34 + f*0.7);
    q.yz *= rot(0.22*sin(t*0.4 + f));
    float disc = max(length(q.xz) - (0.68 - 0.07*f), abs(q.y) - 0.055) - 0.05;
    d = smin(d, disc, 0.12);
  }
  return d;
}
/* 5 — волновой рельеф. Статистика. */
float sdWave(vec3 p, float t){
  vec3 q = p;
  q.xz *= rot(t*0.14);
  float h = 0.26*sin(q.x*2.5 + t*0.9)*cos(q.z*2.2 - t*0.7);
  float sheet = abs(q.y - h) - 0.085;
  float ball = length(p) - 1.2;
  return max(ball, sheet);
}

float shape(int id, vec3 p, float t){
  if(id == 0) return sdKnot(p, t);
  if(id == 1) return sdCells(p, t);
  if(id == 2) return sdLattice(p, t);
  if(id == 3) return sdCoil(p, t);
  if(id == 4) return sdDiscs(p, t);
  return sdWave(p, t);
}

float scene(vec3 p){
  p.yz *= rot(uRot.y);
  p.xz *= rot(uRot.x);
  float a = shape(uA, p, uTime);
  if(uMix <= 0.001) return a;
  float b = shape(uB, p, uTime);
  return mix(a, b, uMix);
}

vec3 normal(vec3 p){
  vec2 e = vec2(0.0015, 0.0);
  return normalize(vec3(
    scene(p+e.xyy) - scene(p-e.xyy),
    scene(p+e.yxy) - scene(p-e.yxy),
    scene(p+e.yyx) - scene(p-e.yyx)));
}

/* Два оттенка из палитры вместо радуги: тёмно-зелёный и приглушённый лайм.
   Объект должен читаться как подсветка фона, а не как вставка из другого проекта. */
vec3 ramp(float t){
  t = fract(t);
  vec3 c0 = vec3(0.018, 0.040, 0.030);
  vec3 c1 = vec3(0.055, 0.310, 0.215);
  vec3 c2 = vec3(0.420, 0.620, 0.140);
  vec3 c3 = vec3(0.070, 0.200, 0.170);
  float f = smoothstep(0.0, 1.0, fract(t*4.0));
  if(t < 0.25) return mix(c0, c1, f);
  if(t < 0.50) return mix(c1, c2, f);
  if(t < 0.75) return mix(c2, c3, f);
  return mix(c3, c0, f);
}

void main(){
  /* положение задаётся снаружи: в приложении — правый нижний угол,
     на экране входа — центр за карточкой */
  vec2 uv = (gl_FragCoord.xy - 0.5*uRes) / uRes.y - uOffset;

  vec3 ro = vec3(0.0, 0.0, 5.0);
  vec3 rd = normalize(vec3(uv, -1.9));

  /* Размер пикселя в мире на единичном расстоянии. Нужен и для порога
     попадания, и для сглаживания края. */
  float px = 1.0 / (uRes.y * 1.9);

  float t = 0.0;
  float glow = 0.0;
  float hit = 0.0;
  float nearest = 1e9;   // ближайший подход луча, измеренный в пикселях
  vec3 p = ro;
  vec3 nearP = ro;

  for(int i=0;i<170;i++){
    p = ro + rd*t;
    float d = scene(p);

    if(d < 0.75) glow += 0.005 / (0.05 + d*d*30.0);

    float pixel = max(px * t, 1e-5);
    float inPixels = d / pixel;

    if(inPixels < nearest){
      nearest = inPixels;
      nearP = p;
    }

    /* порог растёт с расстоянием, иначе силуэт идёт ступеньками */
    if(d < pixel * 0.5){ hit = 1.0; break; }

    /* Вдали идём почти полным шагом, у поверхности — коротким: у скрученных
       SDF расстояние завышено, и полным шагом лучи протыкают ленту насквозь. */
    t += d * (d > 0.25 ? 0.95 : 0.55);
    if(t > 9.0) break;
  }

  /* Покрытие пикселя: у попавших лучей единица, у прошедших рядом —
     плавный спад. Это и есть сглаживание края, без размытия поверх. */
  float cover = hit > 0.5 ? 1.0 : clamp(1.4 - nearest, 0.0, 1.0);

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if(cover > 0.001){
    vec3 sp = hit > 0.5 ? p : nearP;
    p = sp;
    vec3 n = normal(sp);
    vec3 refl = reflect(rd, n);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    vec3 ld = normalize(vec3(0.55, 0.8, 0.45));

    float k = (0.5 + 0.5*refl.y)*1.35 + refl.x*0.32 + fres*0.6 + uTime*0.02;
    vec3 A = ramp(k - 0.045);
    vec3 B = ramp(k);
    vec3 C = ramp(k + 0.045);
    vec3 env = vec3(A.r, B.g, C.b);

    float diff = pow(max(dot(n, ld), 0.0), 0.65);
    float spec = pow(max(dot(refl, ld), 0.0), 48.0);
    float rim  = pow(1.0 - max(dot(n, -rd), 0.0), 5.0);

    col  = env * (0.55 + 0.9*fres) * (0.65 + 0.5*diff);
    col += spec * vec3(0.80, 0.95, 0.60) * 1.2;
    col += rim * vec3(0.45, 0.80, 0.35) * 0.4;
    col  = 1.0 - exp(-col * 2.1);
    col *= cover;
    alpha = 0.94 * cover;
  }

  col += vec3(0.10, 0.42, 0.30) * glow * 0.16 + vec3(0.32, 0.45, 0.06) * glow * 0.07;
  alpha = clamp(alpha + glow*0.10, 0.0, 1.0);

  /* дизеринг: убирает полосы на плавных градиентах */
  float noise = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  col += (noise - 0.5) / 255.0;

  gl_FragColor = vec4(col, alpha);
}
`;

let canvas = null;
let gl = null;
let uniforms = {};
let rafId = null;
let lastFrame = 0;

const state = {
    a: 0,
    b: 0,
    mix: 0,
    rot: [0.15, -0.1],
    targetRot: [0.15, -0.1],
    /* стартуем с положения для экрана входа: он показывается первым,
       а при входе в приложение объект уезжает в угол */
    offset: [...AUTH_OFFSET],
    offsetTarget: [...AUTH_OFFSET],
    spin: 0,
    time: 0,
    motion: true,
    quality: 0,
    frameAvg: 0.016,
    frameCount: 0,
    cooldown: 0
};

function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.warn('scene: шейдер не собрался', gl.getShaderInfoLog(shader));
        return null;
    }

    return shader;
}

function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const scale = dpr * QUALITY_STEPS[state.quality];

    let width = window.innerWidth * scale;
    let height = window.innerHeight * scale;

    const pixels = width * height;

    if (pixels > MAX_PIXELS) {
        const k = Math.sqrt(MAX_PIXELS / pixels);
        width *= k;
        height *= k;
    }

    width = Math.floor(width);
    height = Math.floor(height);

    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
    }
}

/**
 * Понижаем разрешение, только если видеокарта действительно не тянет.
 * Порог намеренно грубый: раньше он срабатывал от случайной просадки,
 * и объект навсегда оставался пиксельным.
 */
function watchPerformance(dt) {
    if (state.quality >= QUALITY_STEPS.length - 1 || state.cooldown > 0) {
        state.cooldown -= 1;
        return;
    }

    state.frameAvg = state.frameAvg * 0.95 + dt * 0.05;
    state.frameCount += 1;

    // ниже 22 кадров в секунду на протяжении ~5 секунд
    if (state.frameCount > 300 && state.frameAvg > 0.045) {
        state.quality += 1;
        state.frameCount = 0;
        state.frameAvg = 0.016;
        state.cooldown = 600;
        resize();
    }
}

function frame(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;

    watchPerformance(dt);

    if (state.motion) {
        /* при смене раздела объект получает короткий разгон — так переход живой */
        state.time += dt * (1 + state.spin);
        state.spin *= Math.exp(-dt * 2.4);
    }

    const k = Math.min(dt * 3.2, 1);
    state.rot[0] += (state.targetRot[0] - state.rot[0]) * k;
    state.rot[1] += (state.targetRot[1] - state.rot[1]) * k;

    /* объект переезжает плавно: при входе в приложение уходит из центра в угол */
    const m = Math.min(dt * 3.4, 1);
    state.offset[0] += (state.offsetTarget[0] - state.offset[0]) * m;
    state.offset[1] += (state.offsetTarget[1] - state.offset[1]) * m;

    if (state.mix > 0 && state.mix < 1) {
        state.mix = Math.min(state.mix + dt * 0.9, 1);

        if (state.mix >= 1) {
            state.a = state.b;
            state.mix = 0;
        }
    }

    if (!document.hidden) {
        gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
        gl.uniform1f(uniforms.uTime, state.time);
        gl.uniform2f(uniforms.uRot, state.rot[0], state.rot[1]);
        gl.uniform2f(uniforms.uOffset, state.offset[0], state.offset[1]);
        gl.uniform1i(uniforms.uA, state.a);
        gl.uniform1i(uniforms.uB, state.b);
        gl.uniform1f(uniforms.uMix, state.mix);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    rafId = requestAnimationFrame(frame);
}

export function initScene() {
    if (canvas || window.innerWidth < MIN_WIDTH) {
        return false;
    }

    canvas = document.getElementById('app-scene');

    if (!canvas) {
        return false;
    }

    gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: false });

    if (!gl) {
        canvas.classList.add('app-scene--off');
        return false;
    }

    const vertexShader = compile(gl.VERTEX_SHADER, VERT);
    const fragmentShader = compile(gl.FRAGMENT_SHADER, FRAG);

    if (!vertexShader || !fragmentShader) {
        canvas.classList.add('app-scene--off');
        return false;
    }

    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.warn('scene: программа не слинковалась', gl.getProgramInfoLog(program));
        canvas.classList.add('app-scene--off');
        return false;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const attribute = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);

    ['uRes', 'uTime', 'uRot', 'uOffset', 'uA', 'uB', 'uMix'].forEach(name => {
        uniforms[name] = gl.getUniformLocation(program, name);
    });

    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    resize();
    window.addEventListener('resize', resize);

    window.addEventListener('pointermove', event => {
        state.targetRot[0] = 0.15 + (event.clientX / window.innerWidth - 0.5) * 1.1;
        state.targetRot[1] = -0.1 + (event.clientY / window.innerHeight - 0.5) * 0.65;
    });

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        state.motion = false;
    }

    lastFrame = performance.now();
    rafId = requestAnimationFrame(frame);
    return true;
}

export function setScenePage(pageName) {
    const preset = PAGE_PRESETS[pageName];

    if (!gl || preset === undefined || preset === state.a) {
        return;
    }

    state.b = preset;
    state.mix = 0.001;
    state.spin = 5;
}

/**
 * Куда смотрит сцена: 'auth' — центр экрана за карточкой входа,
 * 'app' — правый нижний угол, подальше от контента.
 */
export function setSceneFocus(mode) {
    const target = mode === 'auth' ? AUTH_OFFSET : APP_OFFSET;
    state.offsetTarget = [...target];

    if (mode === 'auth') {
        state.a = 0;
        state.b = 0;
        state.mix = 0;
    }
}

export function destroyScene() {
    if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
    }
}
