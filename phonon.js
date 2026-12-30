import { THREE, MAT, css } from './scene.js?v=20261225';
import { T, num } from './i18n.js?v=20261225';
import { superAtoms } from './super.js?v=20261225';

/* Lattice vibrations in the nearest-neighbour central-force model, in the
   spirit of Phonon Studio (phonon dispersion joined to an animated crystal):
   - the crystal is SC, BCC or FCC (one atom per primitive cell) with one
     spring constant K between nearest neighbours of mass M;
   - D(q) = (K/M) Σ_R n nᵀ (1 − cos 2π q·R) is real symmetric 3×3, so its
     eigenvalues give three acoustic branches ω(q) = √λ in units of √(K/M);
   - dragging on the dispersion picks the wave vector q along the high-symmetry
     path and the branch, and the 3×3×3 crystal vibrates in that normal mode.
   This is a toy model: central springs only, so e.g. the transverse branch of SC
   drops to zero at X (no bond bending) and HCP (two-atom basis) is left out. */

const NN = {
  sc: [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
  bcc: [[1,1,1],[1,1,-1],[1,-1,1],[-1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]].map(v=>v.map(x=>x/2)),
  fcc: [[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]].map(v=>v.map(x=>x/2)),
};
/* high-symmetry paths in units of 2π/a (conventional cube edge a = 1) */
const PATHS = {
  sc: [{q:[0,0,0],l:'Γ'},{q:[.5,0,0],l:'X'},{q:[.5,.5,0],l:'M'},{q:[0,0,0],l:'Γ'},{q:[.5,.5,.5],l:'R'},{q:[.5,0,0],l:'X'}],
  bcc: [{q:[0,0,0],l:'Γ'},{q:[1,0,0],l:'H'},{q:[.5,.5,0],l:'N'},{q:[0,0,0],l:'Γ'},{q:[.5,.5,.5],l:'P'},{q:[1,0,0],l:'H'}],
  fcc: [{q:[0,0,0],l:'Γ'},{q:[1,0,0],l:'X'},{q:[1,.5,0],l:'W'},{q:[.75,.75,0],l:'K'},{q:[0,0,0],l:'Γ'},{q:[.5,.5,.5],l:'L'}],
};
const MODEL = {};

function dynMatrix(key, q) {
  const D = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const R of NN[key]) {
    const len = Math.hypot(R[0], R[1], R[2]);
    const n = [R[0] / len, R[1] / len, R[2] / len];
    const f = 1 - Math.cos(2 * Math.PI * (q[0] * R[0] + q[1] * R[1] + q[2] * R[2]));
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) D[a][b] += f * n[a] * n[b];
  }
  return D;
}

/* eigenvalues and eigenvectors of a real symmetric 3×3 matrix (Jacobi) */
function jacobi3(A) {
  const a = A.map(r => r.slice());
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 48; it++) {
    let p = 0, q = 1, mx = Math.abs(a[0][1]);
    if (Math.abs(a[0][2]) > mx) { p = 0; q = 2; mx = Math.abs(a[0][2]); }
    if (Math.abs(a[1][2]) > mx) { p = 1; q = 2; mx = Math.abs(a[1][2]); }
    if (mx < 1e-12) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]);
    const c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const akp = a[k][p], akq = a[k][q];
      a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
    }
    for (let k = 0; k < 3; k++) {
      const apk = a[p][k], aqk = a[q][k];
      a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
    }
    for (let k = 0; k < 3; k++) {
      const vkp = v[k][p], vkq = v[k][q];
      v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq;
    }
  }
  const e = [0, 1, 2].map(i => ({ w: a[i][i], vec: [v[0][i], v[1][i], v[2][i]] }));
  e.sort((u, w) => u.w - w.w);
  return { freqs: e.map(z => Math.sqrt(Math.max(0, z.w))), vecs: e.map(z => z.vec) };
}

export function phononModel(key) {
  if (MODEL[key]) return MODEL[key];
  const nodes = PATHS[key] || PATHS.sc;
  const lens = [];
  let total = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i].q, b = nodes[i + 1].q;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    lens.push(L); total += L;
  }
  const samples = [], nodeAt = [0];
  let acc = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i].q, b = nodes[i + 1].q, L = lens[i];
    const n = Math.max(2, Math.ceil(L * 30));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const e = jacobi3(dynMatrix(key, q));
      samples.push({ x: (acc + L * t) / total, q, freqs: e.freqs, vecs: e.vecs, seg: i });
    }
    acc += L;
    nodeAt.push(acc / total);
  }
  const last = nodes[nodes.length - 1].q;
  const eL = jacobi3(dynMatrix(key, last));
  samples.push({ x: 1, q: last, freqs: eL.freqs, vecs: eL.vecs, seg: nodes.length - 2 });
  let maxW = 0;
  for (const s of samples) for (const f of s.freqs) if (f > maxW) maxW = f;
  if (maxW < 1e-6) maxW = 1;
  const labels = nodes.map(z => z.l);
  return MODEL[key] = {
    key, samples, nodeAt, labels, maxW,
    segNames: labels.slice(0, -1).map((l, i) => l + '–' + labels[i + 1]),
  };
}

export function phononSample(model, x) {
  const arr = model.samples;
  let best = 0, bd = 1e9;
  for (let i = 0; i < arr.length; i++) {
    const d = Math.abs(arr[i].x - x);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

const margins = w => { const sm = w < 520; return { lm: sm ? 34 : 42, rm: sm ? 8 : 12, tm: sm ? 18 : 22, bm: sm ? 20 : 22 }; };

export function phononPick(model, canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const m = margins(r.width), w = r.width - m.lm - m.rm, h = r.height - m.tm - m.bm;
  if (w <= 0 || h <= 0) return null;
  const fx = Math.min(1, Math.max(0, (clientX - r.left - m.lm) / w));
  const fy = Math.min(1, Math.max(0, 1 - (clientY - r.top - m.tm) / h));
  const idx = phononSample(model, fx);
  const s = model.samples[idx], target = fy * model.maxW;
  let b = 0, bd = 1e9;
  for (let k = 0; k < 3; k++) {
    const d = Math.abs(s.freqs[k] - target);
    if (d < bd) { bd = d; b = k; }
  }
  return { idx, b, x: s.x };
}

export function drawPhChart(canvas, key, lang, ph) {
  if (!canvas) return;
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (!W || !H) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  g.direction = 'ltr'; /* formula labels stay left-to-right inside an RTL page */
  const x = T[lang];
  const model = phononModel(key);
  const ink2 = css('--ink-2'), ln = css('--line'), accent = css('--accent');
  const small = W < 300;
  const m = margins(W), w = W - m.lm - m.rm, h = H - m.tm - m.bm;
  if (w < 24 || h < 16) return;
  const xOf = v => m.lm + v * w;
  const yOf = v => m.tm + h - (v / model.maxW) * h;

  /* horizontal grid + frequency ticks */
  g.lineWidth = 1; g.strokeStyle = ln;
  g.font = (small ? 8.5 : 10) + 'px ' + css('--en');
  for (const f of [0, .5, 1]) {
    const py = yOf(f * model.maxW);
    g.beginPath(); g.moveTo(m.lm, py); g.lineTo(m.lm + w, py); g.stroke();
    g.fillStyle = ink2; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillText(f === 0 ? '0' : num(lang, f * model.maxW, 2), m.lm - 5, py);
  }
  /* high-symmetry verticals and labels */
  let lastLbl = -1e9;
  for (let i = 0; i < model.nodeAt.length; i++) {
    const px = xOf(model.nodeAt[i]);
    if (i > 0 && i < model.nodeAt.length - 1) {
      g.strokeStyle = ln; g.lineWidth = 1;
      g.beginPath(); g.moveTo(px, m.tm); g.lineTo(px, m.tm + h); g.stroke();
    }
    if (px - lastLbl < 15) continue;
    lastLbl = px;
    g.fillStyle = ink2; g.textAlign = 'center'; g.textBaseline = 'top';
    g.font = (small ? 9.5 : 11) + 'px ' + css('--en');
    g.fillText(model.labels[i], Math.min(W - 8, Math.max(8, px)), m.tm + h + 5);
  }
  /* axes */
  g.strokeStyle = ink2; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(m.lm, m.tm); g.lineTo(m.lm, m.tm + h); g.lineTo(m.lm + w, m.tm + h); g.stroke();

  /* dispersion branches; the selected one goes on top */
  for (let pass = 0; pass < 2; pass++) {
    for (let b = 0; b < 3; b++) {
      const sel = b === ph.b;
      if ((pass === 0) === sel) continue;
      g.beginPath();
      for (let i = 0; i < model.samples.length; i++) {
        const s = model.samples[i], px = xOf(s.x), py = yOf(s.freqs[b]);
        if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.strokeStyle = sel ? accent : ink2;
      g.globalAlpha = sel ? 1 : 0.5;
      g.lineWidth = sel ? 2 : 1.2;
      g.stroke();
      g.globalAlpha = 1;
    }
  }
  /* current q marker */
  const idx = phononSample(model, ph.x), s = model.samples[idx];
  const px = xOf(s.x), py = yOf(s.freqs[ph.b]);
  g.save(); g.strokeStyle = accent; g.lineWidth = 1.1; g.setLineDash([4, 4]);
  g.beginPath(); g.moveTo(px, m.tm); g.lineTo(px, m.tm + h); g.stroke(); g.restore();
  g.beginPath(); g.arc(px, py, 8.5, 0, Math.PI * 2);
  g.strokeStyle = accent; g.globalAlpha = 0.35; g.lineWidth = 1.4; g.stroke(); g.globalAlpha = 1;
  g.beginPath(); g.arc(px, py, 4.2, 0, Math.PI * 2);
  g.fillStyle = accent; g.fill();

  /* axis labels */
  g.fillStyle = ink2; g.font = (small ? 9 : 10) + 'px ' + css('--en'); g.textBaseline = 'bottom';
  g.textAlign = 'left'; g.fillText(x.phAxisY, m.lm + 2, m.tm - 4);
  g.textAlign = 'right'; g.fillText(x.phAxisX, m.lm + w, m.tm - 4);
}

export function createPhonon(view) {
  let root = null, atoms = [], bondGeo = null, bondArr = null, pairs = [], model = null, phase = 0, lastT = 0;
  const geo = new THREE.SphereGeometry(.09, 14, 10);

  function mount(key, ph) {
    if (root) { view.root.remove(root); root = null; }
    atoms = []; pairs = []; bondGeo = null; bondArr = null;
    model = phononModel(key);
    root = new THREE.Group();
    root.position.y = 0.6;
    root.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3, 3, 3)), MAT.grid));
    const list = superAtoms(key), base = [];
    list.forEach(a => {
      const m = new THREE.Mesh(geo, MAT[a.type] || MAT.corner);
      m.position.copy(a.pos);
      root.add(m); atoms.push(m); base.push(a.pos.clone());
    });
    const dNN = key === 'sc' ? 1 : key === 'bcc' ? Math.sqrt(3) / 2 : Math.SQRT1_2;
    for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) {
      if (Math.abs(base[i].distanceTo(base[j]) - dNN) < 1e-3) pairs.push([i, j]);
    }
    bondArr = new Float32Array(pairs.length * 6);
    bondGeo = new THREE.BufferGeometry();
    bondGeo.setAttribute('position', new THREE.BufferAttribute(bondArr, 3));
    const bmat = new THREE.LineBasicMaterial({ color: new THREE.Color(css('--ink-2')), transparent: true, opacity: 0.22, depthWrite: false });
    root.add(new THREE.LineSegments(bondGeo, bmat));
    root.userData.base = base;
    view.root.add(root);
    view.orb.dist = 12.5; view.orb.ph = 1.1; view.orb.th = 0.78; view.orb.auto = false;
    view.upd();
    phase = 0; lastT = 0;
    apply(ph, 0);
  }

  function apply(ph, dt) {
    if (!root || !model || !atoms.length) return;
    const idx = phononSample(model, ph.x), s = model.samples[idx];
    const w = s.freqs[ph.b] || 0;
    if (dt > 0 && ph.playing) phase += dt * 5.2 * (w / model.maxW);
    const q = s.q, e = s.vecs[ph.b], base = root.userData.base;
    for (let i = 0; i < atoms.length; i++) {
      const p = base[i];
      const a = ph.amp * Math.cos(2 * Math.PI * (q[0] * p.x + q[1] * p.y + q[2] * p.z) - phase);
      atoms[i].position.set(p.x + a * e[0], p.y + a * e[1], p.z + a * e[2]);
    }
    if (bondGeo) {
      for (let k = 0; k < pairs.length; k++) {
        const i = pairs[k][0], j = pairs[k][1], o = k * 6;
        const A = atoms[i].position, B = atoms[j].position;
        bondArr[o] = A.x; bondArr[o + 1] = A.y; bondArr[o + 2] = A.z;
        bondArr[o + 3] = B.x; bondArr[o + 4] = B.y; bondArr[o + 5] = B.z;
      }
      bondGeo.attributes.position.needsUpdate = true;
    }
  }

  function tick(now, ph) {
    if (!root) return;
    if (!ph.playing) { lastT = now; return; }
    const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    if (dt > 0) apply(ph, dt);
  }

  function refresh(ph) { apply(ph, 0); }

  return { mount, refresh, tick };
}
