import { THREE } from './scene.js?v=20261223';

export function wsCell(key,color){
  const g=new THREE.Group();
  const mat=new THREE.LineBasicMaterial({color:color||0x3346d3});
  const dotMat=new THREE.MeshBasicMaterial({color:color||0x3346d3});
  if(key==='sc'){
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),mat));
    return g;
  }
  let verts,edgeLen;
  if(key==='bcc'){
    verts=[];
    for(const[a,b]of[[.25,.5],[.25,-.5],[-.25,.5],[-.25,-.5]])
      verts.push([0,a,b],[0,b,a],[a,0,b],[b,0,a],[a,b,0],[b,a,0]);
    edgeLen=Math.SQRT2/4;
  }else if(key==='fcc'){
    verts=[];
    for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])
      verts.push([.25*sx,.25*sy,.25*sz]);
    verts.push([.5,0,0],[-.5,0,0],[0,.5,0],[0,-.5,0],[0,0,.5],[0,0,-.5]);
    edgeLen=Math.sqrt(3)/4;
  }else return g;
  const pts=[],tol=.01;
  for(let i=0;i<verts.length;i++)for(let j=i+1;j<verts.length;j++){
    const d=Math.hypot(verts[i][0]-verts[j][0],verts[i][1]-verts[j][1],verts[i][2]-verts[j][2]);
    if(Math.abs(d-edgeLen)<tol)pts.push(new THREE.Vector3(...verts[i]),new THREE.Vector3(...verts[j]));
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),mat));
  verts.forEach(v=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),dotMat);m.position.set(...v);g.add(m);});
  return g;
}

export const WS_INFO={
  sc:{en:'Cube',fa:'مکعب',F:6,E:12,V:8},
  bcc:{en:'Truncated octahedron',fa:'هشت‌وجهی بریده',F:14,E:36,V:24},
  fcc:{en:'Rhombic dodecahedron',fa:'دوازده‌وجهی لوزی',F:12,E:24,V:14},
};
export const BZ_INFO={
  sc:{en:'Cube — SC reciprocal is SC',fa:'مکعب — وارون SC خودش SC است'},
  bcc:{en:'Rhombic dodecahedron — BCC reciprocal is FCC',fa:'دوازده‌وجهی لوزی — وارون BCC یک FCC است'},
  fcc:{en:'Truncated octahedron — FCC reciprocal is BCC',fa:'هشت‌وجهی بریده — وارون FCC یک BCC است'},
};
