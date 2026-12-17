import { THREE, S, MAT } from './scene.js';

/* Real-space 3×3×3 conventional supercell, centered at the origin.
   Atoms on cell boundaries are shared, so the drawn count is bigger than 27 × atoms per cell. */
export function superAtoms(key){
  if(key==='hcp') return [];
  const out=[], seen=new Set();
  const add=(x,y,z,type)=>{
    const id=[x,y,z].map(v=>Math.round(v*4)).join(',');
    if(seen.has(id)) return;
    seen.add(id);
    const cell=[x,y,z].map(v=>Math.max(1,Math.min(3,Math.floor(v+1.5)+1)));
    out.push({pos:new THREE.Vector3(x,y,z),type,cell});
  };
  const H=[-1.5,-.5,.5,1.5];
  for(const x of H)for(const y of H)for(const z of H) add(x,y,z,'corner');
  if(key==='bcc'){
    for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]) add(x,y,z,'body');
  }
  if(key==='fcc'){
    for(const x of H)for(const y of [-1,0,1])for(const z of [-1,0,1]) add(x,y,z,'face');
    for(const x of [-1,0,1])for(const y of H)for(const z of [-1,0,1]) add(x,y,z,'face');
    for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of H) add(x,y,z,'face');
  }
  return out;
}
export function superStats(key){
  return {nodes:superAtoms(key).length, eq:27*S[key].N};
}

export function createSuper(view){
  let root=null, atoms=[], plane=null;
  const geo=new THREE.SphereGeometry(.13,14,10);
  const planeGeo=new THREE.PlaneGeometry(3.3,3.3);
  const layerC=lay=>lay-2; /* layers 1,2,3 → cell centers −1,0,1 */
  const cssVal=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  function inLayer(a,axis,lay){
    if(!lay) return true;
    return Math.abs(a.pos[axis]-layerC(lay))<=.5+1e-6;
  }

  function mount(st){
    if(root) view.root.remove(root);
    root=new THREE.Group(); atoms=[];
    const key=st.key, B=[-1.5,-.5,.5,1.5], lines=[];
    for(const a of B)for(const b of B){
      lines.push(new THREE.Vector3(-1.5,a,b),new THREE.Vector3(1.5,a,b));
      lines.push(new THREE.Vector3(a,-1.5,b),new THREE.Vector3(a,1.5,b));
      lines.push(new THREE.Vector3(a,b,-1.5),new THREE.Vector3(a,b,1.5));
    }
    root.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(lines),MAT.grid));
    root.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3,3,3)),MAT.edge));
    superAtoms(key).forEach(a=>{
      const m=new THREE.Mesh(geo,MAT[a.type+'Dim']);
      m.position.copy(a.pos); m.userData={atom:a}; root.add(m); atoms.push(m);
    });
    const pmat=new THREE.MeshBasicMaterial({color:new THREE.Color(cssVal('--accent')),transparent:true,opacity:.08,side:THREE.DoubleSide,depthWrite:false});
    plane=new THREE.Mesh(planeGeo,pmat);
    plane.visible=false; root.add(plane);
    view.root.add(root);
    view.orb.dist=9.4; view.orb.ph=1.13; view.orb.th=.78; view.upd();
    highlight(st.supSel, st.supAxis, st.supLay);
  }

  function highlight(sel, axis, lay){
    atoms.forEach(m=>{
      const a=m.userData.atom, on=inLayer(a,axis,lay);
      const isSel=!!sel && a.type===sel.type && a.pos.distanceTo(new THREE.Vector3(sel.pos[0],sel.pos[1],sel.pos[2]))<1e-4;
      m.material=isSel?MAT.sel:(on?MAT[a.type]:MAT[a.type+'Dim']);
      m.scale.setScalar(isSel?1.5:(on?1.08:1));
    });
    if(plane){
      if(lay){
        const c=layerC(lay);
        plane.visible=true; plane.rotation.set(0,0,0); plane.position.set(0,0,0);
        if(axis==='x'){ plane.rotation.y=Math.PI/2; plane.position.x=c; }
        else if(axis==='y'){ plane.rotation.x=Math.PI/2; plane.position.y=c; }
        else plane.position.z=c;
      } else plane.visible=false;
    }
    view.upd();
  }

  function pick(ndc){
    const hit=view.pick(ndc,atoms);
    if(!hit) return null;
    const a=hit.object.userData.atom;
    return {type:a.type,pos:a.pos.toArray(),cell:a.cell.slice()};
  }
  return {mount,highlight,pick};
}
