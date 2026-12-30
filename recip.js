import { THREE, MAT, makeLabel, css, cellFrame } from './scene.js?v=20261225';
import { wsCell } from './ws.js?v=20261225';

/* Reciprocal lattice in units of 2π/a.
   SC  → integer triples (SC, edge 1)
   BCC → h+k+l even (FCC, edge 2)
   FCC → all even or all odd (BCC, edge 2) */
export const RCP_BASIS={
  sc:[[1,0,0],[0,1,0],[0,0,1]],
  bcc:[[0,1,1],[1,0,1],[1,1,0]],
  fcc:[[-1,1,1],[1,-1,1],[1,1,-1]],
};
export const RCP_EDGE={sc:1,bcc:2,fcc:2};
export const RCP_INFO={
  sc:{partner:'sc'},
  bcc:{partner:'fcc'},
  fcc:{partner:'bcc'},
};
export function rcpAllowed(key,h,k,l){
  if(key==='bcc') return (h+k+l)%2===0;
  if(key==='fcc'){ const p=v=>Math.abs(v)%2; return p(h)===p(k)&&p(k)===p(l); }
  return true;
}
const R={sc:2.15,bcc:2.62,fcc:2.9};
export function rcpPoints(key){
  const out=[];
  for(let h=-3;h<=3;h++)for(let k=-3;k<=3;k++)for(let l=-3;l<=3;l++){
    if(!rcpAllowed(key,h,k,l)) continue;
    const n=h*h+k*k+l*l, g=Math.sqrt(n), lim=R[key]??2.5;
    if(g>lim) continue;
    out.push({h,k,l,n,g,pos:new THREE.Vector3(h,k,l)});
  }
  return out.sort((a,b)=>a.g-b.g);
}

export function createRecip(view){
  let root=null, dots=[];
  const geo=new THREE.SphereGeometry(.06,18,12);
  const haloGeo=new THREE.SphereGeometry(.135,16,12);

  function mount(st){
    if(root) view.root.remove(root);
    root=new THREE.Group(); dots=[];
    const key=st.key, partner=RCP_INFO[key].partner;
    root.add(cellFrame(key));
    const pts=rcpPoints(key);
    if(st.rcpCmp){
      const haloMat=new THREE.MeshBasicMaterial({color:new THREE.Color(css('--good')),transparent:true,opacity:.24,depthWrite:false});
      pts.forEach(pt=>{
        const m=new THREE.Mesh(haloGeo,haloMat);
        m.position.copy(pt.pos); root.add(m);
      });
    }
    pts.forEach(pt=>{
      const on=st.rcpSel && pt.h===st.rcpSel.h && pt.k===st.rcpSel.k && pt.l===st.rcpSel.l;
      const m=new THREE.Mesh(geo, on?MAT.sel:MAT.rcpDot);
      m.position.copy(pt.pos);
      if(on) m.scale.setScalar(1.55);
      m.userData={pt}; root.add(m); dots.push(m);
    });
    RCP_BASIS[key].forEach((v,i)=>{
      const dir=new THREE.Vector3(v[0],v[1],v[2]), len=dir.length();
      dir.normalize();
      const cv=['--corner','--face','--body'][i];
      root.add(new THREE.ArrowHelper(dir,new THREE.Vector3(0,0,0),len,new THREE.Color(css(cv)),.17,.11));
      const tip=new THREE.Vector3(v[0],v[1],v[2]).multiplyScalar(1+.22/len);
      root.add(makeLabel(['b₁','b₂','b₃'][i],cv,tip,.19));
    });
    if(st.rcpBZ){
      const bz=wsCell(partner,css('--good'));
      bz.scale.setScalar(RCP_EDGE[key]); root.add(bz);
    }
    view.root.add(root);
    view.orb.dist=10.5; view.orb.ph=1.1; view.orb.th=.72; view.upd();
  }

  function pick(ndc){
    const hit=view.pick(ndc,dots);
    return hit? hit.object.userData.pt : null;
  }

  function highlight(pt){
    dots.forEach(m=>{
      const p=m.userData.pt, on=pt && p.h===pt.h && p.k===pt.k && p.l===pt.l;
      m.material=on?MAT.sel:MAT.rcpDot;
      m.scale.setScalar(on?1.55:1);
    });
  }
  return {mount,pick,highlight};
}
