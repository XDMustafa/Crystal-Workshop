import * as THREE from './vendor/three.module.js';
export { THREE };
/* THREE.Color only parses hex/rgb/hsl, while the stylesheet uses the blog's
   oklch tokens (and color-mix aliases). Resolve any CSS colour to rgb through
   a 1x1 canvas, cached by value; modern browsers read oklch back as sRGB bytes. */
let _rgbCv = null, _rgbCtx = null;
const _rgbCache = new Map();
export function toRgb(v){
  if(!v) return v;
  if(!/oklch|oklab|color-mix|color\(|lab\(|lch\(/i.test(v)) return v;
  const hit = _rgbCache.get(v); if(hit) return hit;
  let out = v;
  try{
    if(!_rgbCtx){
      _rgbCv = document.createElement('canvas'); _rgbCv.width = _rgbCv.height = 1;
      _rgbCtx = _rgbCv.getContext('2d', { willReadFrequently: true });
    }
    _rgbCtx.fillStyle = '#010203'; _rgbCtx.fillStyle = v;
    if(_rgbCtx.fillStyle === '#010203') throw 0;
    _rgbCtx.clearRect(0, 0, 1, 1); _rgbCtx.fillRect(0, 0, 1, 1);
    const d = _rgbCtx.getImageData(0, 0, 1, 1).data;
    out = d[3] === 255 ? `rgb(${d[0]},${d[1]},${d[2]})`
      : d[3] === 0 ? 'rgba(0,0,0,0)'
      : `rgba(${d[0]},${d[1]},${d[2]},${(d[3]/255).toFixed(3)})`;
  }catch(_){}
  _rgbCache.set(v, out);
  return out;
}
export const css = n => toRgb(getComputedStyle(document.documentElement).getPropertyValue(n).trim());
export function makeLabel(text, cssVar, pos, scale=.2){
  const cv=document.createElement('canvas'); cv.width=256; cv.height=128;
  const g=cv.getContext('2d'), col=css(cssVar)||'#000';
  g.font='italic 600 88px Georgia, serif'; g.textAlign='center'; g.textBaseline='middle';
  g.fillStyle=col; g.fillText(text,128,68);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false}));
  sp.position.copy(pos); sp.scale.set(scale*2,scale,1); return sp;
}

/* ---------- structures (cell edge a = 1, centred at origin) ---------- */
const V = (x,y,z)=>new THREE.Vector3(x,y,z);
const corners = () => { const o=[]; for(const x of[-.5,.5])for(const y of[-.5,.5])for(const z of[-.5,.5]) o.push({type:'corner',pos:V(x,y,z),inward:V(-Math.sign(x),-Math.sign(y),-Math.sign(z))}); return o; };
const faces = () => { const o=[]; for(let a=0;a<3;a++)for(const s of[-1,1]){const p=V(0,0,0);p.setComponent(a,.5*s);o.push({type:'face',pos:p,inward:p.clone().multiplyScalar(-2)});} return o; };
const body = () => [{type:'body',pos:V(0,0,0),inward:V(0,1,0)}];

export const S = {
  sc :{sites:()=>corners(),               N:1, CN:6,  rT:.5,             nnV:1,             nnS:'a',        pf:Math.PI/6,             basis:[[-.5,-.5,-.5,'corner']], sel:[.5,.5,.5]},
  bcc:{sites:()=>[...corners(),...body()], N:2, CN:8,  rT:Math.sqrt(3)/4, nnV:Math.sqrt(3)/2, nnS:'√3·a/2',   pf:Math.sqrt(3)*Math.PI/8, basis:[[-.5,-.5,-.5,'corner'],[0,0,0,'body']], sel:[0,0,0]},
  fcc:{sites:()=>[...corners(),...faces()],N:4, CN:12, rT:Math.SQRT2/4,   nnV:Math.SQRT1_2,   nnS:'a/√2',     pf:Math.PI/(3*Math.SQRT2), basis:[[-.5,-.5,-.5,'corner'],[0,0,-.5,'face'],[0,-.5,0,'face'],[-.5,0,0,'face']], sel:[.5,.5,.5]},
};
/* HCP primitive cell: rhombic prism, a=1, c=√(8/3). y is up. */
const C=Math.sqrt(8/3), A1=V(1,0,0), A2=V(.5,0,Math.sqrt(3)/2), CV=V(0,C,0);
const O=A1.clone().add(A2).add(CV).multiplyScalar(-.5);
export const HCP={A1,A2,C,O, inner:O.clone().add(A1.clone().multiplyScalar(2/3)).add(A2.clone().multiplyScalar(1/3)).add(V(0,C/2,0))};
function hcpSites(){
  const o=[];
  for(const i of[0,1])for(const j of[0,1])for(const k of[0,1]){
    const pos=O.clone().addScaledVector(A1,i).addScaledVector(A2,j).addScaledVector(CV,k);
    const u=A1.clone().multiplyScalar(i?-1:1), v=A2.clone().normalize().multiplyScalar(j?-1:1);
    const type=i===j?'w60':'w120';
    o.push({type,pos,u,v,alpha:type==='w60'?Math.PI/3:2*Math.PI/3,sy:k?-1:1});
  }
  o.push({type:'body',pos:HCP.inner.clone(),inward:V(0,1,0)});
  return o;
}
S.hcp={sites:hcpSites,N:2,CN:12,rT:.5,nnV:1,nnS:'a',pf:Math.PI/(3*Math.SQRT2),vol:Math.sqrt(2),dist:6,
  sel:HCP.inner.toArray()};
for(const k of['sc','bcc','fcc']) Object.assign(S[k],{vol:1,dist:4.4});
export const FRAC = {corner:1/8, face:1/2, body:1, w60:1/12, w120:1/6};

/* wedge of a sphere between in-plane unit vectors u,v (xz plane), upper half */
function wedgeGeo(u,v,alpha){
  const ang=x=>Math.atan2(x.z,x.x), pu=ang(u), pv=ang(v);
  const d=((pv-pu)%(2*Math.PI)+2*Math.PI)%(2*Math.PI);
  const p0=Math.abs(d-alpha)<1e-3?pu:pv;
  return {
    shell:new THREE.SphereGeometry(1,32,12,Math.PI-p0-alpha,alpha,0,Math.PI/2),
    capU:new THREE.CircleGeometry(1,16,0,Math.PI/2).rotateY(-pu),
    capV:new THREE.CircleGeometry(1,16,0,Math.PI/2).rotateY(-pv),
    base:new THREE.CircleGeometry(1,32,p0,alpha).rotateX(Math.PI/2),
  };
}

/* ---------- unit geometries for sliced atoms ---------- */
const SEG=40;
const G = {
  octShell: new THREE.SphereGeometry(1,SEG/2,SEG/4,Math.PI/2,Math.PI/2,0,Math.PI/2),
  hemiShell: new THREE.SphereGeometry(1,SEG,SEG/2,0,Math.PI*2,0,Math.PI/2).rotateX(Math.PI/2),
  full: new THREE.SphereGeometry(1,48,32),
  hemiCap: new THREE.CircleGeometry(1,SEG),
};
const q = new THREE.CircleGeometry(1,SEG/2,0,Math.PI/2);
G.capZ=q; G.capX=q.clone().rotateY(-Math.PI/2); G.capY=q.clone().rotateX(Math.PI/2);

export const MAT = {};
export function setPalette(css){
  const c = n => new THREE.Color(toRgb(css.getPropertyValue(n).trim()));
  for(const t of ['corner','face','body','w60','w120','la','lb','lc']){
    const col=c('--'+t);
    MAT[t] ??= new THREE.MeshStandardMaterial({roughness:.55,metalness:.05,side:THREE.DoubleSide});
    MAT[t+'Cap'] ??= new THREE.MeshStandardMaterial({roughness:.9,side:THREE.DoubleSide});
    MAT[t+'Dim'] ??= new THREE.MeshStandardMaterial({roughness:.6});
    MAT[t].color.copy(col);
    MAT[t+'Cap'].color.copy(col).lerp(new THREE.Color('#fff8ea'),.55);
    MAT[t+'Dim'].color.copy(col).lerp(c('--paper'),.45);
  }
  MAT.edge ??= new THREE.LineBasicMaterial();
  MAT.edge.color.copy(c('--ink'));
  MAT.marker ??= new THREE.MeshBasicMaterial({transparent:true});
  MAT.marker.color.copy(c('--accent'));
  MAT.sel ??= new THREE.MeshStandardMaterial({roughness:.4,emissiveIntensity:.35});
  MAT.sel.color.copy(c('--accent')); MAT.sel.emissive.copy(c('--accent'));
  MAT.nb ??= new THREE.MeshStandardMaterial({roughness:.4});
  MAT.nb.color.copy(c('--good'));
  MAT.bond ??= new THREE.LineBasicMaterial();
  MAT.bond.color.copy(c('--accent'));
  MAT.dash ??= new THREE.LineDashedMaterial({dashSize:.06,gapSize:.05,transparent:true,opacity:.55});
  MAT.dash.color.copy(c('--ink-2'));
  MAT.ghost ??= new THREE.MeshBasicMaterial({transparent:true,opacity:.35,depthWrite:false});
  MAT.ghost.color.copy(c('--accent'));
  MAT.wall ??= new THREE.MeshBasicMaterial({transparent:true,opacity:.05,side:THREE.DoubleSide,depthWrite:false});
  MAT.wall.color.copy(c('--ink'));
  MAT.grid ??= new THREE.LineBasicMaterial({transparent:true,opacity:.2});
  MAT.grid.color.copy(c('--ink-2'));
  MAT.cmp ??= new THREE.MeshBasicMaterial({transparent:true,opacity:.26,depthWrite:false});
  MAT.cmp.color.copy(c('--good'));
  MAT.layer ??= new THREE.MeshBasicMaterial({transparent:true,opacity:.09,side:THREE.DoubleSide,depthWrite:false});
  MAT.layer.color.copy(c('--accent'));
  MAT.rcpDot ??= new THREE.MeshBasicMaterial();
  MAT.rcpDot.color.copy(c('--accent'));
}

export function makePiece(type,site){
  const g=new THREE.Group();
  const m=MAT[type], cap=MAT[type+'Cap'];
  if(type==='w60'||type==='w120'){
    site.geo ??= wedgeGeo(site.u,site.v,site.alpha);
    const w=site.geo; g.add(new THREE.Mesh(w.shell,m),new THREE.Mesh(w.capU,cap),new THREE.Mesh(w.capV,cap),new THREE.Mesh(w.base,cap));
  }
  else if(type==='corner'){ g.add(new THREE.Mesh(G.octShell,m),new THREE.Mesh(G.capX,cap),new THREE.Mesh(G.capY,cap),new THREE.Mesh(G.capZ,cap)); }
  else if(type==='face'){ g.add(new THREE.Mesh(G.hemiShell,m),new THREE.Mesh(G.hemiCap,cap)); }
  else g.add(new THREE.Mesh(G.full,m));
  return g;
}
const Z=V(0,0,1);
export function place(obj,site,r){
  obj.position.copy(site.pos);
  if(site.sy){ obj.quaternion.identity(); obj.scale.set(r,r*site.sy,r); }
  else if(site.type==='corner'){ obj.quaternion.identity(); obj.scale.set(site.inward.x*r,site.inward.y*r,site.inward.z*r); }
  else if(site.type==='face'){ obj.quaternion.setFromUnitVectors(Z,site.inward.clone().normalize()); obj.scale.setScalar(r); }
  else { obj.quaternion.identity(); obj.scale.setScalar(r); }
}
export function cellFrame(key){
  const g=new THREE.Group();
  if(key==='hcp'){
    const P=(i,j,k)=>O.clone().addScaledVector(A1,i).addScaledVector(A2,j).addScaledVector(CV,k), e=[];
    for(const k of[0,1]){ e.push(P(0,0,k),P(1,0,k),P(1,0,k),P(1,1,k),P(1,1,k),P(0,1,k),P(0,1,k),P(0,0,k)); }
    for(const i of[0,1])for(const j of[0,1]) e.push(P(i,j,0),P(i,j,1));
    g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(e),MAT.edge));
    /* conventional hexagonal prism, centred on the 120° corner */
    const ctr=P(1,0,0), h=[];
    for(const y of[0,C]) for(let s=0;s<6;s++){ const a=s*Math.PI/3+Math.PI/3, b=a+Math.PI/3;
      h.push(ctr.clone().add(V(Math.cos(a),y,Math.sin(a))),ctr.clone().add(V(Math.cos(b),y,Math.sin(b)))); }
    for(let s=0;s<6;s++){ const a=s*Math.PI/3; h.push(ctr.clone().add(V(Math.cos(a),0,Math.sin(a))),ctr.clone().add(V(Math.cos(a),C,Math.sin(a)))); }
    const hx=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(h),MAT.dash); hx.computeLineDistances(); g.add(hx);
    return g;
  }
  const size=1;
  const box=new THREE.BoxGeometry(size,size,size);
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(box),MAT.edge));
  g.add(new THREE.Mesh(box,MAT.wall));
  return g;
}
export function latticePoints(key){
  const out=[];
  if(key==='hcp'){
    const off=HCP.inner.clone().sub(O);
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(let k=-1;k<=1;k++){
      const base=O.clone().addScaledVector(A1,i).addScaledVector(A2,j).addScaledVector(CV,k);
      for(const [p,type] of [[base,'corner'],[base.clone().add(off),'body']])
        if(Math.hypot(p.x-HCP.inner.x,p.z-HCP.inner.z)<=2.05 && Math.abs(p.y-HCP.inner.y)<=C+1e-6) out.push({pos:p,type});
    }
    return out;
  }
  const L=1.5+1e-6;
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++)for(const b of S[key].basis){
    const p=V(b[0]+i,b[1]+j,b[2]+k);
    if(Math.abs(p.x)<=L&&Math.abs(p.y)<=L&&Math.abs(p.z)<=L) out.push({pos:p,type:b[3]});
  }
  return out;
}

/* ---------- renderer, camera, minimal orbit ---------- */
export function createView(canvas,onClick){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(32,1,.1,100);
  scene.add(new THREE.HemisphereLight(0xfff6e6,0x6a7b8f,1.6));
  const sun=new THREE.DirectionalLight(0xffffff,1.6); sun.position.set(3,5,4); scene.add(sun);
  const root=new THREE.Group(); scene.add(root);
  const orb={th:.75,ph:1.1,dist:4.4,auto:!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches};
  let down=null;
  const upd=()=>{cam.position.setFromSphericalCoords(orb.dist,orb.ph,orb.th);cam.lookAt(0,0,0);};
  canvas.addEventListener('pointerdown',e=>{ if(down||e.isPrimary===false) return; down={x:e.clientX,y:e.clientY,moved:0}; try{canvas.setPointerCapture(e.pointerId);}catch(_){} orb.auto=false;});
  canvas.addEventListener('pointermove',e=>{ if(!down)return; const dx=e.clientX-down.x,dy=e.clientY-down.y; down.moved+=Math.abs(dx)+Math.abs(dy); down.x=e.clientX;down.y=e.clientY;
    orb.th-=dx*.008; orb.ph=Math.min(Math.PI-.15,Math.max(.15,orb.ph-dy*.008)); upd(); });
  canvas.addEventListener('pointerup',e=>{ if(down&&down.moved<6){ const r=canvas.getBoundingClientRect();
      onClick(new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1)); } down=null; });
  canvas.addEventListener('pointercancel',()=>{ down=null; });
  canvas.addEventListener('wheel',e=>{e.preventDefault();orb.dist=Math.min(16,Math.max(2,orb.dist*(1+e.deltaY*.001)));upd();},{passive:false});
  /* Tall phone screens widen the vertical field of view so the horizontal extent
     matches a 0.9-aspect canvas: a full-height stage then never crops the scene. */
  const REF_A=.9, TAN0=Math.tan(cam.fov*Math.PI/360);
  let tanHalf=TAN0;
  const sizeCam=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight; if(!w||!h) return;
    const a=w/h;
    tanHalf=TAN0*(a<REF_A?REF_A/a:1);
    cam.fov=2*Math.atan(tanHalf)*180/Math.PI;
    cam.aspect=a; cam.updateProjectionMatrix();
  };
  const ro=new ResizeObserver(()=>{const w=canvas.clientWidth,h=canvas.clientHeight; if(!w||!h)return; renderer.setSize(w,h,false); sizeCam();});
  ro.observe(canvas);
  const ray=new THREE.Raycaster();
  const pick=(ndc,objs)=>{ray.setFromCamera(ndc,cam);return ray.intersectObjects(objs,true)[0];};
  /* Distance at which a scene of radius r just fits the frame width; on wide
     screens the vertical extent is the binding one. */
  const fitDist=(r,pad=1.06)=>{
    const a=canvas.clientWidth/Math.max(1,canvas.clientHeight) || 1;
    return pad*r/(tanHalf*Math.min(1,a));
  };
  const tweens=[];
  const tick=[];
  let paused=false;
  renderer.setAnimationLoop(t=>{
    if(orb.auto){orb.th+=.0025;upd();}
    for(let i=tweens.length-1;i>=0;i--){const w=tweens[i];const k=Math.min(1,(t-(w.t0??=t))/w.dur);w.step(1-Math.pow(1-k,3),k);if(k>=1)tweens.splice(i,1);}
    tick.forEach(f=>f(t));
    if(!paused) renderer.render(scene,cam);
  });
  sizeCam();
  upd();
  return {scene,root,cam,orb,upd,pick,tweens,tick,fitDist,setPaused:v=>{paused=!!v;}};
}
