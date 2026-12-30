import { THREE, makeLabel, css } from './scene.js?v=20261225';
import { T, num } from './i18n.js?v=20261225';

/* XRD on a cubic cell with a = 3.6 Å; Cu Kα is the default anode */
export const XRD_A=3.6, XRD_LAM=1.54, XRD_TMIN=10, XRD_TMAX=65, XRD_TWO_MIN=20, XRD_TWO_MAX=130;
export const XRD_ANODES=[
  {k:'cu',name:'Cu Kα',lam:1.54},
  {k:'co',name:'Co Kα',lam:1.79},
  {k:'cr',name:'Cr Kα',lam:2.29},
  {k:'mo',name:'Mo Kα',lam:0.71},
];
const PK={};
const allowed=(key,h,k,l)=>{
  if(key==='bcc') return (h+k+l)%2===0;
  if(key==='fcc'){ const p=v=>Math.abs(v)%2; return p(h)===p(k)&&p(k)===p(l); }
  return true;
};

export function xrdPeaks(key,lam=XRD_LAM){
  const ck=key+'@'+lam;
  if(PK[ck]) return PK[ck];
  const fam=new Map();
  /* enough indices for the shortest wavelength (Mo Kα reaches n = 10) */
  const hmax=Math.min(12,Math.ceil(2*XRD_A/lam));
  for(let h=0;h<=hmax;h++)for(let k=0;k<=h;k++)for(let l=0;l<=k;l++){
    if(h===0&&k===0&&l===0) continue;
    if(!allowed(key,h,k,l)) continue;
    const n=h*h+k*k+l*l, sn=Math.sqrt(n), s=sn*lam/(2*XRD_A);
    if(s>=1) continue;
    const th=Math.asin(s)*180/Math.PI, two=2*th;
    if(two>XRD_TWO_MAX+1e-6) continue;
    const P=[[h,k,l],[h,l,k],[k,h,l],[k,l,h],[l,h,k],[l,k,h]], set=new Set();
    for(const p of P)for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1])
      set.add(`${p[0]*sx},${p[1]*sy},${p[2]*sz}`);
    const mult=set.size;
    if(fam.has(n)){ fam.get(n).mult+=mult; continue; }
    fam.set(n,{h,k,l,n,d:XRD_A/sn,th,two,mult,I:0,rel:0,id:`${h},${k},${l}`});
  }
  const arr=[...fam.values()];
  let mx=0;
  arr.forEach(p=>{
    const sinT=Math.sin(p.th*Math.PI/180), cosT=Math.cos(p.th*Math.PI/180);
    const sIn=Math.sqrt(p.n)/(2*XRD_A);
    const f=Math.exp(-1.8*sIn*sIn);
    const lp=(1+Math.cos(2*p.th*Math.PI/180)**2)/(sinT*sinT*cosT);
    p.I=p.mult*f*f*lp; if(p.I>mx) mx=p.I;
  });
  arr.forEach(p=>{ p.rel=p.I/mx; });
  arr.sort((a,b)=>a.two-b.two);
  return PK[ck]=arr;
}

export function xrdActive(key,theta,lam=XRD_LAM){
  const ps=xrdPeaks(key,lam); if(!ps.length) return null;
  const two=2*theta; let pk=ps[0], best=1e9;
  for(const p of ps){ const d=Math.abs(p.two-two); if(d<best){ best=d; pk=p; } }
  const lhs=2*pk.d*Math.sin(theta*Math.PI/180), diff=lhs-lam;
  return {peak:pk,lhs,diff,ok:Math.abs(diff)<.03,two};
}

const margins=w=>{ const sm=w<520; return {lm:sm?36:46,rm:sm?8:14,tm:sm?24:26,bm:sm?22:24}; };
export function xrdThetaAt(canvas,clientX){
  const r=canvas.getBoundingClientRect(), m=margins(r.width), w=r.width-m.lm-m.rm;
  if(w<=0) return null;
  const f=Math.min(1,Math.max(0,(clientX-r.left-m.lm)/w));
  const two=XRD_TWO_MIN+f*(XRD_TWO_MAX-XRD_TWO_MIN);
  return Math.min(XRD_TMAX,Math.max(XRD_TMIN,two/2));
}

function tint(c,a){
  const hx=new THREE.Color(c).getHexString();
  const r=parseInt(hx.slice(0,2),16), g=parseInt(hx.slice(2,4),16), b=parseInt(hx.slice(4,6),16);
  return `rgba(${r},${g},${b},${a})`;
}

export function createXrd(view){
  let root=null, layers=[], arrows=[], hlLine=null, dashLine=null, dLabel=null, curId='', curDv=1;
  const A=new THREE.Vector3(), B=new THREE.Vector3(), u=new THREE.Vector3(), v=new THREE.Vector3();
  const C=new THREE.Vector3(), D=new THREE.Vector3();
  const sphereGeo=new THREE.SphereGeometry(.15,18,12);
  const planeGeo=new THREE.PlaneGeometry(3.2,3.2).rotateX(-Math.PI/2);
  const LEN=1.9;

  function mount(key,theta,active){
    if(root) view.root.remove(root);
    root=new THREE.Group();
    /* The chart covers the lower part of the canvas, and the readout card the top,
       so the slab is lifted to sit in the band between them. */
    root.position.y=window.innerWidth<860?.7:1.0;
    const slab=new THREE.Group(); root.add(slab);
    layers=[]; arrows=[]; curId='';
    const ac=css('--accent');
    const atomMat=new THREE.MeshStandardMaterial({color:new THREE.Color(ac),roughness:.45,metalness:.05});
    const planeMat=new THREE.MeshBasicMaterial({color:new THREE.Color(ac),transparent:true,opacity:.075,side:THREE.DoubleSide,depthWrite:false});
    for(let li=0;li<3;li++){
      const g=new THREE.Group();
      g.add(new THREE.Mesh(planeGeo,planeMat));
      for(let i=-1.5;i<=1.5;i+=1)for(let j=-1.5;j<=1.5;j+=1){
        const m=new THREE.Mesh(sphereGeo,atomMat);
        m.position.set(i*.8,0,j*.8); g.add(m);
      }
      slab.add(g); layers.push(g);
    }
    const mk=col=>new THREE.ArrowHelper(new THREE.Vector3(1,0,0),new THREE.Vector3(),1,new THREE.Color(css(col)),.22,.14);
    arrows=[mk('--accent'),mk('--accent'),mk('--body'),mk('--body')];
    arrows.forEach(a=>{
      a.line.material.depthTest=false; a.cone.material.depthTest=false;
      a.line.renderOrder=8; a.cone.renderOrder=8; root.add(a);
    });
    const hlMat=new THREE.LineBasicMaterial({color:new THREE.Color(css('--body')),depthTest:false});
    hlLine=new THREE.LineSegments(new THREE.BufferGeometry(),hlMat);
    hlLine.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(12),3));
    hlLine.renderOrder=9; root.add(hlLine);
    const dashMat=new THREE.LineDashedMaterial({color:new THREE.Color(css('--ink-2')),dashSize:.08,gapSize:.065,transparent:true,opacity:.65,depthTest:false});
    dashLine=new THREE.LineSegments(new THREE.BufferGeometry(),dashMat);
    dashLine.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(18),3));
    dashLine.renderOrder=7; root.add(dashLine);
    dLabel=makeLabel('d','--ink-2',new THREE.Vector3(.24,0,0),.19);
    root.add(dLabel);
    view.root.add(root);
    /* Fit the camera to the slab's real extent rather than a guessed radius: the
       canvas is short and wide on a phone and tall on a desktop. The arrows and
       the beams are left out because they only reach into the corner. */
    const bb=new THREE.Box3().setFromObject(slab);
    const radius=Math.max(bb.min.length(),bb.max.length());
    view.orb.dist=view.fitDist(radius,1.3); view.orb.ph=.98; view.orb.th=.85; view.upd();
    update(theta,active);
  }

  function update(theta,active){
    if(!root||!active) return;
    const id=active.peak.id;
    if(id!==curId){
      curId=id; curDv=.62+.5*Math.min(1,active.peak.d/XRD_A);
      layers[0].position.y=curDv; layers[1].position.y=0; layers[2].position.y=-curDv;
      dLabel.position.set(.24,curDv/2,0);
    }
    const dv=curDv, th=theta*Math.PI/180, sn=Math.sin(th), cs=Math.cos(th);
    u.set(cs,-sn,0); v.set(cs,sn,0);
    A.set(0,dv,0); B.set(0,0,0);
    const put=(arr,start,dir)=>{ arr.position.copy(start); arr.setDirection(dir); arr.setLength(LEN,.22,.14); };
    put(arrows[0],A.clone().addScaledVector(u,-LEN),u);
    put(arrows[1],B.clone().addScaledVector(u,-LEN),u);
    put(arrows[2],A,v);
    put(arrows[3],B,v);
    const t=dv*sn;
    C.copy(B).addScaledVector(u,-t);
    D.copy(B).addScaledVector(v,t);
    const hp=hlLine.geometry.attributes.position.array;
    let k=0; for(const p of [C,B,B,D]){ hp[k++]=p.x; hp[k++]=p.y; hp[k++]=p.z; }
    hlLine.geometry.attributes.position.needsUpdate=true;
    hlLine.material.color.set(css(active.ok?'--good':'--body'));
    const dp=dashLine.geometry.attributes.position.array;
    k=0; for(const p of [A,C,A,D,A,B]){ dp[k++]=p.x; dp[k++]=p.y; dp[k++]=p.z; }
    dashLine.geometry.attributes.position.needsUpdate=true;
    dashLine.computeLineDistances();
  }

  function draw(canvas,key,lang,theta,active,seen,lam=XRD_LAM){
    if(!canvas) return;
    const W=canvas.clientWidth, H=canvas.clientHeight; if(!W||!H) return;
    const dpr=Math.min(window.devicePixelRatio||1,2);
    if(canvas.width!==Math.round(W*dpr)||canvas.height!==Math.round(H*dpr)){
      canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
    }
    const g=canvas.getContext('2d');
    g.setTransform(dpr,0,0,dpr,0,0); g.clearRect(0,0,W,H);
    g.direction='ltr'; /* the canvas would otherwise inherit the page's RTL direction */
    const ink2=css('--ink-2'), ln=css('--line'), accent=css('--accent'), good=css('--good');
    const {lm,rm,tm,bm}=margins(W), w=W-lm-rm, h=H-tm-bm;
    const xOf=two=>lm+(two-XRD_TWO_MIN)/(XRD_TWO_MAX-XRD_TWO_MIN)*w;
    const yOf=v=>tm+h-v*h;
    g.lineWidth=1; g.strokeStyle=ln; g.font=(W<520?'10px':'11px')+' Avenir Next, Helvetica, sans-serif';
    const tickStep=W<520?20:10;
    for(let d=XRD_TWO_MIN; d<=XRD_TWO_MAX; d+=tickStep){
      const px=xOf(d); g.beginPath(); g.moveTo(px,tm); g.lineTo(px,tm+h); g.stroke();
      g.fillStyle=ink2; g.textAlign='center'; g.textBaseline='top'; g.fillText(num(lang,d,0)+'°',px,tm+h+5);
    }
    for(const f of [0,.5,1]){
      const py=yOf(f); g.beginPath(); g.moveTo(lm,py); g.lineTo(lm+w,py); g.stroke();
      g.fillStyle=ink2; g.textAlign='right'; g.textBaseline='middle'; g.fillText(num(lang,Math.round(f*100),0)+'%',lm-6,py);
    }
    g.strokeStyle=ink2; g.lineWidth=1.3;
    g.beginPath(); g.moveTo(lm,tm); g.lineTo(lm,tm+h); g.lineTo(lm+w,tm+h); g.stroke();
    const ps=xrdPeaks(key,lam), vis=ps.filter(p=>seen.has(p.id)), cur2=2*theta;
    if(!vis.length){
      g.fillStyle=ink2; g.textAlign='center'; g.textBaseline='middle';
      const fs=W<520?11:13;
      g.font=fs+'px Estedad, Vazirmatn, Tahoma, sans-serif';
      /* Wrap the hint to the plot width; drawn as one line it ran off the edge
         of a phone chart. */
      const words=T[lang].xrdEmpty.split(' '), maxW=w-16, lines=[];
      let line='';
      for(const word of words){
        const test=line?line+' '+word:word;
        if(g.measureText(test).width>maxW && line){ lines.push(line); line=word; }
        else line=test;
      }
      if(line) lines.push(line);
      const lh=fs*1.45, y0=tm+h/2-(lines.length-1)*lh/2;
      g.direction=lang==='fa'?'rtl':'ltr';
      lines.forEach((ln,i)=>g.fillText(ln,lm+w/2,y0+i*lh));
      g.direction='ltr';
    } else {
      let maxI=0; const N=Math.max(160,Math.round(w)), pts=[], sig=.55;
      for(let i=0;i<=N;i++){
        const two=XRD_TWO_MIN+(XRD_TWO_MAX-XRD_TWO_MIN)*i/N; let I=0;
        for(const p of vis){ const dx=(two-p.two)/sig, hh=.08+.92*Math.pow(p.rel,.55); I+=hh*Math.exp(-dx*dx); }
        if(I>maxI) maxI=I; pts.push([two,I]);
      }
      if(!maxI) maxI=1;
      g.beginPath(); g.moveTo(xOf(XRD_TWO_MIN),yOf(0));
      for(const [two,I] of pts) g.lineTo(xOf(two),yOf(I/maxI));
      g.lineTo(xOf(XRD_TWO_MAX),yOf(0)); g.closePath();
      const grad=g.createLinearGradient(0,tm,0,tm+h);
      grad.addColorStop(0,tint(accent,.34)); grad.addColorStop(1,tint(accent,.03));
      g.fillStyle=grad; g.fill();
      g.beginPath(); let first=true;
      for(const [two,I] of pts){ const px=xOf(two), py=yOf(I/maxI); if(first){ g.moveTo(px,py); first=false; } else g.lineTo(px,py); }
      g.strokeStyle=accent; g.lineWidth=1.7; g.stroke();
      for(const p of vis){
        const act=active && active.peak.id===p.id;
        if(!act && p.rel<(W<520?.45:.3)) continue;
        const px=xOf(p.two), hh=.08+.92*Math.pow(p.rel,.55), py=yOf(hh/maxI);
        g.fillStyle=act?(active.ok?good:accent):ink2;
        g.font=act?'700 11px Avenir Next, Helvetica, sans-serif':'10px Avenir Next, Helvetica, sans-serif';
        g.textAlign='center'; g.textBaseline='bottom';
        g.fillText(`(${p.h}${p.k}${p.l})`,px,Math.max(tm+13,py-5));
      }
      if(active && active.peak && seen.has(active.peak.id)){
        const p=active.peak, hh=.08+.92*Math.pow(p.rel,.55), px=xOf(p.two), py=yOf(hh/maxI);
        if(active.ok){
          g.beginPath(); g.arc(px,py,13,0,Math.PI*2);
          g.strokeStyle=good; g.lineWidth=1.5; g.globalAlpha=.4; g.stroke(); g.globalAlpha=1;
        }
        g.beginPath(); g.arc(px,py,active.ok?6:4,0,Math.PI*2);
        g.fillStyle=active.ok?good:accent; g.fill();
      }
    }
    const cx=xOf(cur2);
    if(cx>=lm-1&&cx<=lm+w+1){
      g.save(); g.strokeStyle=accent; g.lineWidth=1.2; g.setLineDash([4,4]);
      g.beginPath(); g.moveTo(cx,tm); g.lineTo(cx,tm+h); g.stroke(); g.restore();
      g.fillStyle=accent; g.font='700 11px Avenir Next, Helvetica, sans-serif'; g.textBaseline='bottom';
      g.textAlign=cx>lm+w-52?'right':'left';
      g.fillText('2θ='+num(lang,cur2,1)+'°',cx+(cx>lm+w-52?-5:5),tm+h-3);
    }
    g.fillStyle=ink2; g.font='11px Avenir Next, Helvetica, sans-serif'; g.textBaseline='bottom';
    g.textAlign='right'; g.fillText(T[lang].xrdAxisX,lm+w,tm-3);
    g.textAlign='left'; g.fillText(T[lang].xrdAxisY,lm+2,tm-3);
  }

  return {mount,update,draw};
}
