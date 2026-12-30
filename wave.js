import { THREE, css } from './scene.js?v=20261225';
import { T, num } from './i18n.js?v=20261225';
import { XRD_A, XRD_LAM, XRD_TMIN, XRD_TMAX } from './xrd.js?v=20261225';

/* Live 2D wave-equation Bragg panel.
   Second-order finite differences on an N x N grid, ping-ponging between two
   RGBA render targets in one fragment shader:
       u_next = 2u - u_prev + (c dt/dx)^2 * laplacian(u),   c dt/dx = 0.5 <= 1/sqrt(2)
   The crystal is a stack of 7 planes spaced d, modelled as bands of lower
   wave speed (kappa = 1.015), i.e. a weak refractive modulation.  A plane wave
   enters from the left edge, a sponge on three sides absorbs outgoing waves,
   and two phase-sensitive (analytic-signal) detectors measure the specular and
   the incident plane-wave amplitudes; R = specular / incident. */

const D_FACTOR = { sc: 1, bcc: Math.SQRT1_2, fcc: 1 / Math.sqrt(3) };
const CFL = 0.5, AMP = 0.4;
const D_FRAC = 0.06, N_LAY = 7, Y_SURF = 0.42, R_LAYER = 0.125;
const X_HIT = 0.35, HIT_MIN = 0.20, HIT_MAX = 0.42, R_DET = 0.50, AP_LEN = 0.10;
const REF_X = 0.12, REF_Y = 0.75, REF_LEN = 0.08;
const KAPPA = 1.015;
const SPONGE_T = 0.07, SPONGE_NEP = 6.9;
const SETTLE_K = 6.0;
const MAX_TAPS = 64;

export const waveD = key => XRD_A * (D_FACTOR[key] ?? 1);

export function waveGuides(key, lam = XRD_LAM) {
  const r = lam / waveD(key), out = [];
  for (let n = 1; n < 9; n++) {
    const s = n * r / 2;
    if (s >= 1) break;
    const th = Math.asin(s) * 180 / Math.PI;
    if (th > XRD_TMIN && th < XRD_TMAX) out.push({ n, th });
  }
  return out;
}

function parseCol(str) {
  str = (str || '').trim();
  let m = str.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    const h = m[1];
    if (h.length >= 6) return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
    return [parseInt(h[0] + h[0], 16) / 255, parseInt(h[1] + h[1], 16) / 255, parseInt(h[2] + h[2], 16) / 255];
  }
  m = str.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const p = m[1].split(',').map(v => parseFloat(v));
    return [p[0] / 255, p[1] / 255, p[2] / 255];
  }
  return [0.5, 0.5, 0.5];
}

const VERT = `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/* IEEE 754 binary16 → number, for half-float detector readback */
function halfToFloat(h) {
  const s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff;
  if (e === 0) return s * Math.pow(2, -14) * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * Math.pow(2, e - 15) * (1 + f / 1024);
}

const CLEAR_FRAG = `
precision highp float;
uniform float uEnc;
void main(){
  float z = uEnc > 0.5 ? 0.5 : 0.0;
  gl_FragColor = vec4(z, z, 0.0, 1.0);
}`;

const UPDATE_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uState;
uniform vec2 uTexel;
uniform float uN, uCfl, uPhase, uKy, uKappa, uSpongeT, uSpongeDamp, uAlpha, uEnc, uAmp, uGateTop, uSrcOn;
uniform vec4 uGeom; // ySurf, d, rLayer, nLay

float decR(float v){ return uEnc > 0.5 ? v * 2.0 - 1.0 : v; }

void main(){
  vec3 s = texture2D(uState, vUv).rgb;
  float u, up, avg;
  if (uEnc > 0.5) { u = s.r * 2.0 - 1.0; up = s.g * 2.0 - 1.0; avg = s.b * 0.25; }
  else { u = s.r; up = s.g; avg = s.b; }
  vec2 e = uTexel;
  float uL = decR(texture2D(uState, vUv - vec2(e.x, 0.0)).r);
  float uR = decR(texture2D(uState, vUv + vec2(e.x, 0.0)).r);
  float uD = decR(texture2D(uState, vUv - vec2(0.0, e.y)).r);
  float uU = decR(texture2D(uState, vUv + vec2(0.0, e.y)).r);
  float lap = uL + uR + uD + uU - 4.0 * u;
  vec2 p = vUv * uN;

  float c2 = uCfl * uCfl;
  float c2l = c2;
  float rTop = uGeom.x + uGeom.z;
  if (p.y < rTop) {
    float m = floor((uGeom.x - p.y) / uGeom.y + 0.5);
    if (m >= 0.0 && m < uGeom.w) {
      float ay = uGeom.x - m * uGeom.y;
      if (abs(p.y - ay) < uGeom.z) c2l = c2 / (uKappa * uKappa);
    }
  }

  float un = 2.0 * u - up + c2l * lap;
  float upn = u;

  /* sponge: top, right, bottom, and the left edge only inside the crystal */
  float de = min(uN - p.x, min(p.y, uN - p.y));
  if (p.y < uGeom.x - 2.0) de = min(de, p.x);
  if (de < uSpongeT) {
    float q = 1.0 - de / uSpongeT;
    float f = 1.0 - uSpongeDamp * q * q;
    un *= f; upn *= f; avg *= f;
  }

  /* plane-wave source on the left edge, travelling down-right at angle theta */
  if (p.x < 2.0 && p.y > uGeom.x + 1.0) {
    float g = 1.0;
    if (p.y > uGateTop) g = clamp(1.0 - (p.y - uGateTop) / max(1.0, uN - uGateTop), 0.0, 1.0);
    g = g * g * (3.0 - 2.0 * g);
    float v = uSrcOn * uAmp * g * cos(uPhase + uKy * (p.y - uGeom.x));
    un = v; upn = v;
  }

  avg += uAlpha * (un * un - avg);

  if (uEnc > 0.5) {
    gl_FragColor = vec4(clamp(un * 0.5 + 0.5, 0.0, 1.0), clamp(upn * 0.5 + 0.5, 0.0, 1.0), clamp(avg * 4.0, 0.0, 1.0), 1.0);
  } else {
    gl_FragColor = vec4(clamp(un, -4.0, 4.0), clamp(upn, -4.0, 4.0), avg, 1.0);
  }
}`;

const DISPLAY_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uState;
uniform float uN, uMode, uEnc, uNormI, uDetLen, uHit;
uniform vec4 uGeom;      // ySurf, d, rLayer, nLay
uniform vec2 uDet, uSpecDir, uSpecPerp;
uniform vec3 cBlue, cWarm, cRed, cInk, cAccent, cGood;

vec3 divMap(float t){
  t = clamp(t, -1.0, 1.0);
  float a = pow(abs(t), 0.8);
  return mix(cWarm, t < 0.0 ? cBlue : cRed, a);
}

void main(){
  vec2 p = vUv * uN;
  vec3 s = texture2D(uState, vUv).rgb;
  float u, avg;
  if (uEnc > 0.5) { u = s.r * 2.0 - 1.0; avg = s.b * 0.25; }
  else { u = s.r; avg = s.b; }
  vec3 col;
  if (uMode < 0.5) {
    col = divMap(tanh(u * 4.0));
  } else {
    float t = clamp(avg / max(uNormI, 1e-5), 0.0, 1.0);
    col = divMap(pow(t, 0.7));
  }

  /* atomic planes: tinted bands with atom markers on the plane centres */
  float rTop = uGeom.x + uGeom.z;
  if (p.y < rTop + 2.0) {
    float m = floor((uGeom.x - p.y) / uGeom.y + 0.5);
    if (m >= 0.0 && m < uGeom.w) {
      float ay = uGeom.x - m * uGeom.y;
      float dy = p.y - ay;
      if (abs(dy) < uGeom.z) col = mix(col, cInk, 0.42);
      float cx = (floor(p.x / uGeom.y) + 0.5) * uGeom.y;
      vec2 dq = vec2(p.x - cx, dy);
      float rd = 0.17 * uGeom.y;
      if (dot(dq, dq) < rd * rd) col = mix(col, cAccent, 0.78);
    }
  }
  /* surface line */
  if (abs(p.y - (rTop + 0.8)) < 0.7) col = mix(col, cAccent, 0.55);

  /* where the plane wave hits the surface: a draggable handle on the surface */
  float mr = 0.014 * uN;
  vec2 hq = p - vec2(uHit * uN, uGeom.x);
  float h2 = dot(hq, hq);
  if (h2 < mr * mr) col = mix(col, cAccent, 0.95);
  else if (h2 < 4.0 * mr * mr) col = mix(col, cAccent, 0.5);
  if (abs(hq.x) < 0.0035 * uN && hq.y > 1.5 * mr && hq.y < 3.6 * mr) col = mix(col, cAccent, 0.8);

  /* virtual detector bar in the specular direction */
  vec2 dv = p - uDet;
  float along = dot(dv, uSpecDir), across = dot(dv, uSpecPerp);
  if (abs(along) < 1.2 && abs(across) < uDetLen) col = mix(col, cGood, 0.92);
  if (abs(along) < 2.2 && abs(across - uDetLen) < 1.0) col = mix(col, cGood, 0.85);
  if (abs(along) < 2.2 && abs(across + uDetLen) < 1.0) col = mix(col, cGood, 0.85);

  gl_FragColor = vec4(col, 1.0);
}`;

const DET_FRAG = `
precision highp float;
uniform sampler2D uState;
uniform float uN, uEnc, uCosW, uSinW, uWtS, uWtR;
uniform int uNS, uNR;
uniform vec4 uTapS[${MAX_TAPS}];
uniform vec4 uTapR[${MAX_TAPS}];

float decR(float v){ return uEnc > 0.5 ? v * 2.0 - 1.0 : v; }

vec2 proj(vec4 t[${MAX_TAPS}], int count){
  vec2 acc = vec2(0.0);
  for (int i = 0; i < ${MAX_TAPS}; i++) {
    if (i >= count) break;
    vec4 tp = t[i];
    vec2 uv = tp.xy / uN;
    vec3 st = texture2D(uState, uv).rgb;
    float X = decR(st.r), Y = decR(st.g);
    float im = (Y - X * uCosW) / uSinW;
    float c = cos(tp.w), sn = sin(tp.w);
    acc += vec2(X * c + im * sn, im * c - X * sn) * tp.z;
  }
  return acc;
}

void main(){
  vec2 aS = proj(uTapS, uNS);
  vec2 aR = proj(uTapR, uNR);
  float Qs = dot(aS, aS) / (2.0 * uWtS * uWtS);
  float Qr = dot(aR, aR) / (2.0 * uWtR * uWtR);
  if (uEnc > 0.5) {
    /* no float render target: pack each detector in 16 bits across RG and BA */
    float vs = clamp(Qs / 0.5, 0.0, 1.0) * 65535.0;
    float vr = clamp(Qr / 0.5, 0.0, 1.0) * 65535.0;
    float hs = floor(vs / 256.0), ls = floor(vs - 256.0 * hs);
    float hr = floor(vr / 256.0), lr = floor(vr - 256.0 * hr);
    gl_FragColor = vec4(hs / 255.0, ls / 255.0, hr / 255.0, lr / 255.0);
  } else {
    gl_FragColor = vec4(Qs, Qr, 0.0, 1.0);
  }
}`;

export function createWave() {
  const cv = document.getElementById('waveC');
  const chart = document.getElementById('waveChart');
  const mainEl = cv ? cv.parentElement : null;
  let renderer = null, inited = false, floatRT = true, detType = 0;
  let scene, cam, quad, clearMat, updMat, dispMat, detMat, detScene, detQuad, detRT, detBuf;
  let rt = [], cur = 0, N = 0, dpr = 1;

  let key = 'bcc', theta = XRD_TMIN, lam = XRD_LAM, hitX = X_HIT, lang = 'fa', active = false, playing = true, mode = 0;
  let raf = 0, running = false;
  let phase = 0, phaseStep = 0, steps = 0, settleSteps = 0, lastReadFrame = 0, frame = 0;
  let reading = null, readCount = 0, sampleSum = 0, sampleN = 0;
  let tapsS = [], tapsR = [], wtS = 1, wtR = 1, geom = [0, 0, 0, 0];
  let palette = null, lastMsg = '', lastChartDraw = 0;
  const samples = { sc: new Map(), bcc: new Map(), fcc: new Map() };

  function init() {
    if (inited) return true;
    if (!cv || !window.WebGLRenderingContext) return false;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    renderer.setClearColor(0x000000, 1);
    const hasFloat = renderer.extensions.has('EXT_color_buffer_float');
    const hasHalf = renderer.extensions.has('EXT_color_buffer_half_float');
    floatRT = hasFloat || hasHalf;
    detType = hasFloat ? THREE.FloatType : (hasHalf ? THREE.HalfFloatType : THREE.UnsignedByteType);
    scene = new THREE.Scene();
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    quad = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    quad.frustumCulled = false; scene.add(quad);
    detScene = new THREE.Scene();
    detQuad = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    detQuad.frustumCulled = false; detScene.add(detQuad);

    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    clearMat = mk(CLEAR_FRAG, { uEnc: { value: floatRT ? 0 : 1 } });
    updMat = mk(UPDATE_FRAG, {
      uState: { value: null }, uTexel: { value: new THREE.Vector2() },
      uN: { value: 256 }, uCfl: { value: CFL }, uPhase: { value: 0 }, uKy: { value: 0 },
      uKappa: { value: KAPPA }, uSpongeT: { value: 1 }, uSpongeDamp: { value: 0 }, uAlpha: { value: 0.012 },
      uEnc: { value: floatRT ? 0 : 1 }, uAmp: { value: AMP }, uGateTop: { value: 0 }, uSrcOn: { value: 1 },
      uGeom: { value: new THREE.Vector4() },
    });
    dispMat = mk(DISPLAY_FRAG, {
      uState: { value: null }, uN: { value: 256 }, uMode: { value: 0 }, uEnc: { value: floatRT ? 0 : 1 }, uNormI: { value: 0.02 },
      uDetLen: { value: 1 }, uHit: { value: X_HIT }, uGeom: { value: new THREE.Vector4() },
      uDet: { value: new THREE.Vector2() }, uSpecDir: { value: new THREE.Vector2() }, uSpecPerp: { value: new THREE.Vector2() },
      cBlue: { value: new THREE.Vector3() }, cWarm: { value: new THREE.Vector3() }, cRed: { value: new THREE.Vector3() },
      cInk: { value: new THREE.Vector3() }, cAccent: { value: new THREE.Vector3() }, cGood: { value: new THREE.Vector3() },
    });
    const tapInit = () => Array.from({ length: MAX_TAPS }, () => new THREE.Vector4());
    detMat = mk(DET_FRAG, {
      uState: { value: null }, uN: { value: 256 }, uEnc: { value: floatRT ? 0 : 1 },
      uCosW: { value: 1 }, uSinW: { value: 0 }, uWtS: { value: 1 }, uWtR: { value: 1 }, uNS: { value: 0 }, uNR: { value: 0 },
      uTapS: { value: tapInit() }, uTapR: { value: tapInit() },
    });
    detRT = new THREE.WebGLRenderTarget(1, 1, { type: detType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false });
    detBuf = detType === THREE.FloatType ? new Float32Array(4) : (detType === THREE.HalfFloatType ? new Uint16Array(4) : new Uint8Array(4));

    if (window.ResizeObserver && mainEl) {
      const ro = new ResizeObserver(() => { if (active) { layout(); } });
      ro.observe(mainEl);
      if (cv.parentElement) ro.observe(cv.parentElement);
    }
    if (cv) {
      /* Drag on the wave: the beam-hit handle follows the pointer along the
         surface and the virtual detector moves with it (no restart: a plane
         wave is translation-invariant along the surface). A plain click while
         paused still resumes playing. */
      let down = false, moved = false, sx = 0;
      const atPointer = e => {
        const r = cv.getBoundingClientRect();
        if (r.width) setHitX((e.clientX - r.left) / r.width);
      };
      cv.addEventListener('pointerdown', e => {
        if (!active || down || e.isPrimary === false) return;
        down = true; moved = false; sx = e.clientX;
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      });
      cv.addEventListener('pointermove', e => {
        if (!down || !active) return;
        if (!moved) {
          if (Math.abs(e.clientX - sx) < 4) return;
          moved = true;
        }
        atPointer(e);
      });
      const end = () => {
        if (down && !moved && active && !playing) togglePlay();
        down = false;
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
    }
    inited = true;
    return true;
  }

  function pickN() { return (window.innerWidth >= 860) ? 512 : 256; }
  function stepsPerFrame() { return N >= 512 ? 12 : 10; }

  function makeTargets() {
    for (const t of rt) t.dispose();
    rt = [];
    const opts = {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
      format: THREE.RGBAFormat, type: floatRT ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, stencilBuffer: false,
    };
    rt.push(new THREE.WebGLRenderTarget(N, N, opts), new THREE.WebGLRenderTarget(N, N, opts));
  }

  function layout() {
    if (!cv || !mainEl) return;
    const cs = getComputedStyle(mainEl);
    const W = mainEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const H = mainEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (!(W > 0 && H > 0)) return;
    const s = Math.max(64, Math.floor(Math.min(W, H)));
    if (cv.style.width !== s + 'px' || cv.style.height !== s + 'px') {
      cv.style.width = s + 'px'; cv.style.height = s + 'px';
    }
    const d = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(s * d);
    if (cv.width !== bw || cv.height !== bw) {
      cv.width = bw; cv.height = bw; dpr = d;
      renderer.setSize(bw, bw, false);
    }
  }

  function readPalette() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const g = n => parseCol(css(n));
    const paper = g('--paper'), ink = g('--ink'), accent = g('--accent'), good = g('--good');
    palette = {
      blue: dark ? [0.34, 0.48, 1.0] : [0.13, 0.29, 0.70],
      red: dark ? [1.0, 0.34, 0.40] : [0.70, 0.14, 0.22],
      warm: paper, ink, accent, good,
    };
  }

  function makeTaps(cx, cy, perp, halfLen, phaseFn, winFrac) {
    const L = halfLen;
    const ds = Math.max(1, Math.round(N / 128));
    const n = Math.max(1, Math.min(MAX_TAPS, Math.floor(L / ds)));
    const taps = [];
    let wt = 0;
    for (let q = -n; q <= n; q++) {
      const sv = q * ds;
      const u = (sv / (L + ds)) * 0.5 + 0.5;
      const uu = Math.min(u, 1 - u) / winFrac;
      const w = uu >= 1 ? 1 : 0.5 * (1 - Math.cos(Math.PI * Math.max(0, uu)));
      const x = cx + sv * perp[0], y = cy + sv * perp[1];
      taps.push([x, y, w, phaseFn(x, y)]);
      wt += w;
    }
    return { taps, wt };
  }

  /* The detector apertures depend only on the geometry: they are built on
     restart and rebuilt when the beam hit point moves along the surface. */
  function setupDetectors() {
    if (!inited || !N) return;
    const ySurf = Y_SURF * N, d = D_FRAC * N, xHit = hitX * N, rDet = R_DET * N;
    const th = theta * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    const lamRatio = lam / (XRD_A * (D_FACTOR[key] ?? 1));
    const lamPx = lamRatio * d;
    const k0 = 2 * Math.PI / lamPx;

    /* detector taps */
    const detx = xHit + rDet * c, dety = ySurf + rDet * s;
    const margin = 0.012 * N, spEdge = SPONGE_T * N + 2;
    const perpS = [-s, c], dirS = [c, s];
    let lim = AP_LEN * N;
    const bound = (c0, comp, lo, hi) => {
      if (Math.abs(comp) < 1e-4) return;
      const t1 = (hi - c0) / comp, t2 = (lo - c0) / comp;
      const a = Math.min(t1, t2), b = Math.max(t1, t2);
      lim = Math.min(lim, Math.max(0, Math.min(-a, b)));
    };
    lim = Math.min(lim, Math.max(0, (dety - (ySurf + margin)) / Math.max(0.2, c)));
    bound(detx, perpS[0], spEdge, N - spEdge);
    bound(dety, perpS[1], ySurf + margin, N - spEdge);
    const phaseS = (x, y) => k0 * (x * c + y * s);
    const spec = makeTaps(detx, dety, perpS, Math.max(5, lim), phaseS, 0.25);
    const refx = REF_X * N, refy = REF_Y * N, perpR = [s, c];
    let limR = REF_LEN * N;
    limR = Math.min(limR, Math.max(0, refy - (ySurf + 0.06 * N)));
    limR = Math.min(limR, Math.max(0, N - spEdge - refy));
    const boundR = (c0, comp, lo, hi) => {
      if (Math.abs(comp) < 1e-4) return;
      const t1 = (hi - c0) / comp, t2 = (lo - c0) / comp;
      const a = Math.min(t1, t2), b = Math.max(t1, t2);
      limR = Math.min(limR, Math.max(0, Math.min(-a, b)));
    };
    boundR(refx, perpR[0], 2.5 * N / 128 + 1, N - spEdge);
    boundR(refy, perpR[1], ySurf + 0.06 * N, N - spEdge);
    const phaseR = (x, y) => k0 * (x * c - y * s);
    const ref = makeTaps(refx, refy, perpR, Math.max(5, limR), phaseR, 0.25);

    const du = detMat.uniforms;
    du.uN.value = N;
    du.uCosW.value = Math.cos(phaseStep); du.uSinW.value = Math.sin(phaseStep);
    du.uWtS.value = spec.wt; du.uWtR.value = ref.wt;
    du.uNS.value = spec.taps.length; du.uNR.value = ref.taps.length;
    for (let i = 0; i < MAX_TAPS; i++) {
      const a = spec.taps[i], b = ref.taps[i];
      du.uTapS.value[i].set(a ? a[0] : 0, a ? a[1] : 0, a ? a[2] : 0, a ? a[3] : 0);
      du.uTapR.value[i].set(b ? b[0] : 0, b ? b[1] : 0, b ? b[2] : 0, b ? b[3] : 0);
    }
    /* display uniforms that follow the detector */
    const dd = dispMat.uniforms;
    dd.uN.value = N; dd.uEnc.value = floatRT ? 0 : 1;
    dd.uDet.value.set(detx, dety); dd.uSpecDir.value.set(dirS[0], dirS[1]); dd.uSpecPerp.value.set(perpS[0], perpS[1]);
    dd.uDetLen.value = Math.max(6, lim);
    dd.uHit.value = hitX;
  }

  function restart() {
    if (!inited) return;
    N = pickN();
    makeTargets();
    const ySurf = Y_SURF * N, d = D_FRAC * N, rLayer = R_LAYER * d;
    const th = theta * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    const lamRatio = lam / (XRD_A * (D_FACTOR[key] ?? 1));
    const lamPx = lamRatio * d;
    const k0 = 2 * Math.PI / lamPx;
    /* drive frequency chosen so the numerical wavenumber at angle theta equals k0 */
    phaseStep = 2 * Math.asin(Math.min(1, CFL * Math.hypot(Math.sin(k0 * c * 0.5), Math.sin(k0 * s * 0.5))));
    phase = -Math.PI / 2;
    steps = 0; settleSteps = Math.round(SETTLE_K * N) + 400;
    sampleSum = 0; sampleN = 0; reading = null; readCount = 0;

    /* static uniforms */
    const spT = SPONGE_T * N, spDamp = SPONGE_NEP * 3 * CFL / spT;
    const uu = updMat.uniforms;
    uu.uTexel.value.set(1 / N, 1 / N); uu.uN.value = N;
    uu.uCfl.value = CFL; uu.uKappa.value = KAPPA; uu.uSpongeT.value = spT; uu.uSpongeDamp.value = spDamp;
    uu.uAlpha.value = 0.012; uu.uAmp.value = AMP; uu.uGateTop.value = N - 0.25 * spT; uu.uSrcOn.value = 1;
    uu.uGeom.value.set(ySurf, d, rLayer, N_LAY);
    uu.uKy.value = k0 * s; uu.uPhase.value = phase;

    /* display uniforms: geometry, palette, mode; the detector part is rebuilt below */
    const dd = dispMat.uniforms;
    dd.uGeom.value.set(ySurf, d, rLayer, N_LAY);
    readPalette();
    dd.cBlue.value.set(...palette.blue); dd.cWarm.value.set(...palette.warm); dd.cRed.value.set(...palette.red);
    dd.cInk.value.set(...palette.ink); dd.cAccent.value.set(...palette.accent); dd.cGood.value.set(...palette.good);
    dd.uMode.value = mode; dd.uNormI.value = 0.02;
    setupDetectors();

    /* clear both targets (encoded zero when using 8-bit) */
    quad.material = clearMat;
    for (const t of rt) { renderer.setRenderTarget(t); renderer.render(scene, cam); }
    renderer.setRenderTarget(null);
    renderLoop();
    drawChart();
    labels();
  }

  function readDetectors() {
    detQuad.material = detMat;
    detMat.uniforms.uState.value = rt[cur].texture;
    renderer.setRenderTarget(detRT);
    renderer.render(detScene, cam);
    renderer.readRenderTargetPixels(detRT, 0, 0, 1, 1, detBuf);
    renderer.setRenderTarget(null);
    let Qs, Qr;
    if (detType === THREE.FloatType) { Qs = detBuf[0]; Qr = detBuf[1]; }
    else if (detType === THREE.HalfFloatType) { Qs = halfToFloat(detBuf[0]); Qr = halfToFloat(detBuf[1]); }
    else { Qs = (detBuf[0] * 256 + detBuf[1]) / 65535 * 0.5; Qr = (detBuf[2] * 256 + detBuf[3]) / 65535 * 0.5; }
    if (Qr > 1e-6 && isFinite(Qs) && isFinite(Qr)) return { R: Math.max(0, Math.min(1.5, Qs / Qr)), Qs, Qr };
    return null;
  }

  function keyOf(t) { return t.toFixed(2); }

  function stepSim() {
    if (!inited) return;
    const spf = stepsPerFrame();
    const uu = updMat.uniforms;
    quad.material = updMat;
    for (let i = 0; i < spf; i++) {
      uu.uState.value = rt[cur].texture;
      uu.uPhase.value = phase;
      renderer.setRenderTarget(rt[1 - cur]);
      renderer.render(scene, cam);
      cur = 1 - cur;
      phase += phaseStep;
      if (phase > 6283.185) phase -= 6283.185;
      steps++;
    }
    renderer.setRenderTarget(null);
  }

  function renderDisplay() {
    if (!inited) return;
    layout();
    const dd = dispMat.uniforms;
    dd.uState.value = rt[cur].texture;
    dd.uMode.value = mode;
    dd.uEnc.value = floatRT ? 0 : 1;
    const qRef = lastQr || 0.05;
    dd.uNormI.value = Math.max(0.004, 0.2 * qRef);
    quad.material = dispMat;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, cv.width, cv.height);
    renderer.render(scene, cam);
  }

  let lastQr = 0;
  function tick() {
    if (!active || !playing) { running = false; return; }
    raf = requestAnimationFrame(tick);
    frame++;
    stepSim();
    if (steps >= settleSteps) {
      if (frame % 8 === 0) {
        const r = readDetectors();
        if (r) {
          lastQr = r.Qr;
          reading = sampleN ? (reading * sampleN + r.R) / (sampleN + 1) : r.R;
          sampleN++;
          const map = samples[key];
          map.set(keyOf(theta), reading);
          const now = performance.now();
          if (now - lastChartDraw > 120) { lastChartDraw = now; drawChart(); updMsg(); }
        }
      }
    } else if (frame % 8 === 0) {
      updMsg();
    }
    renderDisplay();
  }

  function renderLoop() {
    if (running) return;
    if (!active || !playing) return;
    running = true;
    raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0; running = false;
  }

  /* ---------- public API ---------- */
  function activate(k, th, lg, lm) {
    if (!init()) return;
    lm = lm ?? lam;
    const lamChanged = Math.abs(lm - lam) > 1e-6;
    const changed = (k !== key) || Math.abs(th - theta) > 1e-6 || lamChanged || !active;
    if (lamChanged) { lam = lm; for (const m of Object.values(samples)) m.clear(); }
    key = k; theta = th; lang = lg || lang;
    active = true;
    if (changed) { restart(); }
    else { refresh(); }
  }

  function deactivate() { active = false; stopLoop(); }

  function setTheta(th, force) {
    const ch = Math.abs(th - theta) > 1e-6 || force;
    theta = th;
    if (!active) { drawChart(); return; }
    if (ch) restart();
    else drawChart();
  }

  /* new anode wavelength: the drive frequency and the Bragg angles change, so
     the collected R(theta) points belong to the old radiation and are cleared */
  function setLam(lm) {
    if (Math.abs(lm - lam) < 1e-6) return;
    lam = lm;
    for (const m of Object.values(samples)) m.clear();
    if (!active) { drawChart(); updMsg(); return; }
    if (!inited) return;
    restart();
  }

  /* move where the beam hits the surface: only the detector aperture follows */
  function setHitX(frac) {
    const f = Math.max(HIT_MIN, Math.min(HIT_MAX, frac));
    if (Math.abs(f - hitX) < 1e-4) return;
    hitX = f;
    if (!active || !inited) return;
    setupDetectors();
    reading = null; sampleN = 0;
    drawChart(); updMsg();
    renderDisplay();
  }

  function setLang(lg) { lang = lg || lang; labels(); drawChart(); updMsg(); }

  function refresh() {
    if (!active || !inited) return;
    readPalette();
    const dd = dispMat.uniforms;
    dd.cBlue.value.set(...palette.blue); dd.cWarm.value.set(...palette.warm); dd.cRed.value.set(...palette.red);
    dd.cInk.value.set(...palette.ink); dd.cAccent.value.set(...palette.accent); dd.cGood.value.set(...palette.good);
    layout(); labels(); drawChart(); updMsg();
    renderDisplay();
    renderLoop();
  }

  function togglePlay() {
    playing = !playing;
    if (playing) renderLoop(); else stopLoop();
    labels();
  }

  function reset() {
    samples[key].clear();
    restart();
  }

  function toggleMode() {
    mode = mode ? 0 : 1;
    labels();
    if (active && inited) renderDisplay();
  }

  function labels() {
    const x = T[lang];
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('wPlay', playing ? x.wavePause : x.wavePlay);
    set('wMode', mode ? x.waveModeU : x.waveModeI);
    set('w3dBtn', x.wave3d);
    set('wReset', x.waveReset);
    if (cv) { cv.title = x.waveDrag; cv.setAttribute('aria-label', x.waveDrag); }
  }

  /* ---------- small R(theta) chart ---------- */
  function drawChart() {
    if (!chart) return;
    const W = chart.clientWidth, H = chart.clientHeight;
    if (!W || !H) return;
    const d2 = Math.min(window.devicePixelRatio || 1, 2);
    if (chart.width !== Math.round(W * d2) || chart.height !== Math.round(H * d2)) {
      chart.width = Math.round(W * d2); chart.height = Math.round(H * d2);
    }
    const g = chart.getContext('2d');
    if (!g) return;
    g.setTransform(d2, 0, 0, d2, 0, 0); g.clearRect(0, 0, W, H);
    g.direction = 'ltr'; /* keep formula labels left-to-right inside an RTL page */
    const ink2 = css('--ink-2'), ln = css('--line'), accent = css('--accent'), good = css('--good');
    const x = T[lang];
    const small = W < 300;
    const lm = small ? 24 : 30, rm = 7, tm = small ? 15 : 17, bm = small ? 15 : 17;
    const w = W - lm - rm, h = H - tm - bm;
    if (w < 24 || h < 16) return;
    const xOf = th => lm + (th - XRD_TMIN) / (XRD_TMAX - XRD_TMIN) * w;
    const map = samples[key] || new Map();
    const pts = [...map.entries()].map(([th, R]) => [+th, R]).filter(p => isFinite(p[1])).sort((a, b) => a[0] - b[0]);
    let maxR = 0; for (const p of pts) if (p[1] > maxR) maxR = p[1];
    const yMax = Math.max(maxR, 0.01);
    const yOf = v => tm + h - Math.max(0, Math.min(1, v / yMax)) * h;
    g.lineWidth = 1; g.strokeStyle = ln;
    g.font = (small ? 8.5 : 10) + 'px Avenir Next, Helvetica, sans-serif';
    const stepT = small ? 20 : 10;
    for (let t = XRD_TMIN; t <= XRD_TMAX + 1e-6; t += stepT) {
      const px = xOf(t); g.beginPath(); g.moveTo(px, tm); g.lineTo(px, tm + h); g.stroke();
      g.fillStyle = ink2; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(num(lang, t, 0) + '°', px, tm + h + 2);
    }
    const yDec = yMax < 0.05 ? 3 : 2;
    for (const f of [0, .5, 1]) {
      const py = yOf(f * yMax); g.beginPath(); g.moveTo(lm, py); g.lineTo(lm + w, py); g.stroke();
      g.fillStyle = ink2; g.textAlign = 'right'; g.textBaseline = 'middle';
      g.fillText(f === 0 ? '0' : num(lang, f * yMax, yDec), lm - 4, py);
    }
    g.strokeStyle = ink2; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(lm, tm); g.lineTo(lm, tm + h); g.lineTo(lm + w, tm + h); g.stroke();
    /* theoretical Bragg guide lines */
    g.save(); g.setLineDash([3, 3]); g.lineWidth = 1.2; g.strokeStyle = good;
    for (const gd of waveGuides(key, lam)) {
      const px = xOf(gd.th); g.beginPath(); g.moveTo(px, tm); g.lineTo(px, tm + h); g.stroke();
      if (small && gd.n > 2) continue;
      g.fillStyle = good; g.font = '700 ' + (small ? 8.5 : 10) + 'px Avenir Next, Helvetica, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText('n=' + gd.n, px, tm + 1);
    }
    g.restore();
    if (pts.length) {
      if (pts.length > 1) {
        g.beginPath(); let first = true;
        for (const [th, R] of pts) { const px = xOf(th), py = yOf(R); if (first) { g.moveTo(px, py); first = false; } else g.lineTo(px, py); }
        g.strokeStyle = accent; g.globalAlpha = 0.5; g.lineWidth = 1.3; g.stroke(); g.globalAlpha = 1;
      }
      for (const [th, R] of pts) {
        const px = xOf(th), py = yOf(R), curs = Math.abs(th - theta) < 0.13;
        g.beginPath(); g.arc(px, py, curs ? 3.4 : 2.1, 0, Math.PI * 2);
        g.fillStyle = accent; g.globalAlpha = curs ? 1 : 0.75; g.fill(); g.globalAlpha = 1;
        if (curs) { g.beginPath(); g.arc(px, py, 5.6, 0, Math.PI * 2); g.strokeStyle = accent; g.lineWidth = 1.3; g.stroke(); }
      }
    } else {
      g.fillStyle = ink2; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = (small ? 9.5 : 11) + 'px Estedad, Vazirmatn, Tahoma, sans-serif';
      const words = x.waveEmpty.split(' '), maxW = w - 8, lines = [];
      let line = '';
      for (const wd of words) {
        const test = line ? line + ' ' + wd : wd;
        if (g.measureText(test).width > maxW && line) { lines.push(line); line = wd; } else line = test;
      }
      if (line) lines.push(line);
      const lh = (small ? 12 : 14), y0 = tm + h / 2 - (lines.length - 1) * lh / 2;
      g.direction = lang === 'fa' ? 'rtl' : 'ltr';
      lines.forEach((l, i) => g.fillText(l, lm + w / 2, y0 + i * lh));
      g.direction = 'ltr';
    }
    const cx = xOf(theta);
    if (cx >= lm - 1 && cx <= lm + w + 1) {
      g.save(); g.strokeStyle = accent; g.lineWidth = 1.1; g.setLineDash([4, 4]);
      g.beginPath(); g.moveTo(cx, tm); g.lineTo(cx, tm + h); g.stroke(); g.restore();
    }
    g.fillStyle = ink2; g.font = '10px Avenir Next, Helvetica, sans-serif'; g.textBaseline = 'bottom';
    g.textAlign = 'right'; g.fillText(x.waveAxisX, lm + w, tm - 2);
    g.textAlign = 'left'; g.fillText(x.waveAxisY, lm + 2, tm - 2);
  }

  function updMsg() {
    const el = document.getElementById('waveMsg');
    if (!el) return;
    const x = T[lang];
    let txt;
    if (!playing) txt = x.wavePause;
    else if (steps < settleSteps || reading === null || sampleN < 1) txt = x.waveMeasuring;
    else {
      txt = x.waveRead(num(lang, theta, 1), num(lang, reading, 3));
      let near = null;
      for (const gd of waveGuides(key, lam)) if (Math.abs(gd.th - theta) < 1.6) near = gd.n;
      if (near) txt += ' · ' + x.waveGuideHit(near);
    }
    if (txt !== lastMsg) { lastMsg = txt; el.textContent = txt; }
  }

  return { activate, deactivate, setTheta, setLam, setHitX, setLang, refresh, labels, togglePlay, reset, toggleMode, setPlaying: p => { playing = !!p; labels(); if (playing) renderLoop(); else stopLoop(); } };
}
