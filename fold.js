import { THREE } from './scene.js?v=20261225';
const PI=Math.PI,V3=(x,y,z)=>new THREE.Vector3(x,y,z);
function ease(t){return t<.5?2*t*t:1-(-2*t+2)**2/2}

export function createFoldAnim(view){
  let root,hinges,inner,pyrs,curKey;
  const paper=new THREE.MeshStandardMaterial({color:0xfaf6f0,side:THREE.DoubleSide,roughness:.95});
  const paper2=new THREE.MeshStandardMaterial({color:0xf0ebe2,side:THREE.DoubleSide,roughness:.93});
  const tabMat=new THREE.MeshStandardMaterial({color:0xf2ece4,side:THREE.DoubleSide,roughness:.96});
  const lnMat=new THREE.LineBasicMaterial({color:0xaaa090});
  const dashMat=new THREE.LineDashedMaterial({color:0xb0a898,dashSize:.04,gapSize:.03,transparent:true,opacity:.5});
  const designMat=new THREE.LineBasicMaterial({color:0x222222,transparent:true,opacity:.35});
  const atomMat=new THREE.MeshStandardMaterial({color:0x7b2040,emissive:0x7b2040,emissiveIntensity:.3,roughness:.4});
  const markMat=new THREE.MeshBasicMaterial({color:0x7b2040,side:THREE.DoubleSide,transparent:true,opacity:.6,depthWrite:false});
  const markFace=new THREE.MeshBasicMaterial({color:0x2a6b5e,side:THREE.DoubleSide,transparent:true,opacity:.6,depthWrite:false});
  const markBody=new THREE.MeshBasicMaterial({color:0xc49428,side:THREE.DoubleSide,transparent:true,opacity:.5,depthWrite:false});
  const strutMat=new THREE.MeshStandardMaterial({color:0xd4c4a8,roughness:.7});
  const nodeMat=new THREE.MeshStandardMaterial({color:0xe0d0b8,roughness:.6});
  const pyrLineMat=new THREE.LineBasicMaterial({color:0x7b2040,linewidth:2});
  const geo=new THREE.PlaneGeometry(1,1).rotateX(-PI/2);

  const CORNERS=[{cx:-.5,cz:-.5,s:-PI/2},{cx:.5,cz:-.5,s:PI},{cx:.5,cz:.5,s:PI/2},{cx:-.5,cz:.5,s:0}];
  const EDGES=[{cx:0,cz:-.5,s:PI},{cx:0,cz:.5,s:0},{cx:-.5,cz:0,s:-PI/2},{cx:.5,cz:0,s:PI/2}];
  const RADII={sc:.48,bcc:Math.sqrt(3)/4*.96,fcc:Math.SQRT2/4*.96};

  function octVerts(d){
    return [V3(-.5+d,0,-.5),V3(.5-d,0,-.5),V3(.5,0,-.5+d),V3(.5,0,.5-d),V3(.5-d,0,.5),V3(-.5+d,0,.5),V3(-.5,0,.5-d),V3(-.5,0,-.5+d)];
  }
  function lineLoop(pts,mat,y,fx,fz){
    const all=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];all.push(V3(fx+a.x,y,fz+a.z),V3(fx+b.x,y,fz+b.z));}
    return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(all),mat);
  }
  function tabShape(edge,fx,fz){
    const t=.11,d=.08;
    const tabs={
      zt:[V3(-.5+d,0,-.5),V3(.5-d,0,-.5),V3(.5-d-t,0,-.5-t),V3(-.5+d+t,0,-.5-t)],
      zb:[V3(-.5+d,0,.5),V3(.5-d,0,.5),V3(.5-d-t,0,.5+t),V3(-.5+d+t,0,.5+t)],
      xl:[V3(-.5,0,-.5+d),V3(-.5,0,.5-d),V3(-.5-t,0,.5-d-t),V3(-.5-t,0,-.5+d+t)],
      xr:[V3(.5,0,-.5+d),V3(.5,0,.5-d),V3(.5+t,0,.5-d-t),V3(.5+t,0,-.5+d+t)],
    };
    const v=tabs[edge];if(!v)return null;
    const p=new Float32Array(18);
    for(let i=0;i<3;i++){p[i*3]=v[0].x+fx;p[i*3+1]=.001;p[i*3+2]=v[0].z+fz;}
    const positions=[v[0].x+fx,.001,v[0].z+fz, v[1].x+fx,.001,v[1].z+fz, v[2].x+fx,.001,v[2].z+fz,
                     v[0].x+fx,.001,v[0].z+fz, v[2].x+fx,.001,v[2].z+fz, v[3].x+fx,.001,v[3].z+fz];
    const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(positions),3));bg.computeVertexNormals();
    return new THREE.Mesh(bg,tabMat);
  }

  function addDesign(par,fx,fz,key){
    const y=.003,r=RADII[key]||.3;
    const outerOct=octVerts(.12), innerOct=octVerts(.18);
    par.add(lineLoop(outerOct,lnMat,y+.001,fx,fz));
    par.add(lineLoop(innerOct,designMat,y+.001,fx,fz));
    const sqPts=[V3(-.5,0,-.5),V3(.5,0,-.5),V3(.5,0,.5),V3(-.5,0,.5)];
    const dsl=lineLoop(sqPts,dashMat,y+.001,fx,fz);dsl.computeLineDistances();par.add(dsl);
    const conPts=[];
    for(let i=0;i<4;i++){conPts.push(V3(fx+sqPts[i].x,y+.001,fz+sqPts[i].z),V3(fx+innerOct[i*2].x,y+.001,fz+innerOct[i*2].z));}
    par.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(conPts),designMat));
    for(const c of CORNERS){
      const g=new THREE.CircleGeometry(r,28,c.s,PI/2);g.rotateX(-PI/2);
      const m=new THREE.Mesh(g,markMat);m.position.set(fx+c.cx,y,fz+c.cz);par.add(m);
    }
    if(key==='fcc'){
      const cg=new THREE.CircleGeometry(r,32);cg.rotateX(-PI/2);
      const cm=new THREE.Mesh(cg,markFace);cm.position.set(fx,y,fz);par.add(cm);
      for(const e of EDGES){const eg=new THREE.CircleGeometry(r*.65,24,e.s,PI);eg.rotateX(-PI/2);
        const em=new THREE.Mesh(eg,markFace);em.position.set(fx+e.cx,y,fz+e.cz);par.add(em);}
    }
    if(key==='bcc'){
      const cg=new THREE.CircleGeometry(r*.45,20);cg.rotateX(-PI/2);
      const cm=new THREE.Mesh(cg,markBody);cm.position.set(fx,y,fz);par.add(cm);
    }
    for(const e of['zt','zb','xl','xr']){const tb=tabShape(e,fx,fz);if(tb)par.add(tb);}
  }

  function mkFace(par,x,z,mat){
    const m=new THREE.Mesh(geo,mat||paper);m.position.set(x,0,z);
    const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo),lnMat);e.position.copy(m.position);
    par.add(m,e);addDesign(par,x,z,curKey);
  }
  function mkH(par,hx,hz,fx,fz,axis,target,t0,t1,mat){
    const g=new THREE.Group();g.position.set(hx,0,hz);
    mkFace(g,fx,fz,mat);par.add(g);hinges.push({g,axis,target,t0,t1});return g;
  }

  function mkPyramid(baseCorners,apex,dispDir){
    const pts=[];
    for(const c of baseCorners){pts.push(apex.clone(),c.clone());}
    for(let i=0;i<4;i++){pts.push(baseCorners[i].clone(),baseCorners[(i+1)%4].clone());}
    const ls=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),pyrLineMat);
    for(const c of baseCorners){const nd=new THREE.Mesh(new THREE.SphereGeometry(.025,8,6),nodeMat);nd.position.copy(c);ls.add(nd);}
    const apexNd=new THREE.Mesh(new THREE.SphereGeometry(.03,10,8),new THREE.MeshStandardMaterial({color:0x7b2040,roughness:.5}));
    apexNd.position.copy(apex);ls.add(apexNd);
    const g=new THREE.Group();g.add(ls);
    g.userData.startPos=dispDir.clone().multiplyScalar(.9);
    g.position.copy(g.userData.startPos);
    return g;
  }

  function mount(key){
    if(root)view.root.remove(root);
    curKey=key; root=new THREE.Group();root.position.y=-.5;
    hinges=[]; inner=new THREE.Group();inner.visible=false; pyrs=[];
    const tg=new THREE.BoxGeometry(1,1,1);tg.translate(0,.5,0);
    const tl=new THREE.LineSegments(new THREE.EdgesGeometry(tg),new THREE.LineDashedMaterial({color:0xcccccc,dashSize:.05,gapSize:.04,transparent:true,opacity:.25}));
    tl.computeLineDistances();root.add(tl);
    const foldStart=key==='bcc'?.4:.2, foldEnd=key==='bcc'?.85:.65;
    mkFace(root,0,0);
    const rH=mkH(root,.5,0,.5,0,'z',PI/2,foldStart,foldEnd,paper2);
    mkH(root,-.5,0,-.5,0,'z',-PI/2,foldStart,foldEnd,paper2);
    mkH(root,0,-.5,0,-.5,'x',PI/2,foldStart,foldEnd,paper2);
    mkH(root,0,.5,0,.5,'x',-PI/2,foldStart,foldEnd);
    mkH(rH,1,0,.5,0,'z',PI/2,foldStart+.2,.95);

    if(key==='bcc'){
      const ap=V3(0,.5,0);
      const faces=[
        {c:[V3(-.5,0,-.5),V3(.5,0,-.5),V3(.5,0,.5),V3(-.5,0,.5)],d:V3(0,-1,0)},
        {c:[V3(-.5,1,-.5),V3(.5,1,-.5),V3(.5,1,.5),V3(-.5,1,.5)],d:V3(0,1,0)},
        {c:[V3(.5,0,-.5),V3(.5,0,.5),V3(.5,1,.5),V3(.5,1,-.5)],d:V3(1,0,0)},
        {c:[V3(-.5,0,-.5),V3(-.5,0,.5),V3(-.5,1,.5),V3(-.5,1,-.5)],d:V3(-1,0,0)},
        {c:[V3(-.5,0,.5),V3(.5,0,.5),V3(.5,1,.5),V3(-.5,1,.5)],d:V3(0,0,1)},
        {c:[V3(-.5,0,-.5),V3(.5,0,-.5),V3(.5,1,-.5),V3(-.5,1,-.5)],d:V3(0,0,-1)},
      ];
      for(const f of faces){const p=mkPyramid(f.c,ap,f.d);pyrs.push(p);inner.add(p);}
    } else {
      const cnrs=[];
      for(const x of[-.5,.5])for(const y of[0,1])for(const z of[-.5,.5])cnrs.push(V3(x,y,z));
      for(const c of cnrs){const nd=new THREE.Mesh(new THREE.SphereGeometry(.04,10,8),nodeMat);nd.position.copy(c);inner.add(nd);}
      const dot=r=>new THREE.Mesh(new THREE.SphereGeometry(r,16,10),atomMat);
      for(const c of cnrs){const d=dot(.05);d.position.copy(c);inner.add(d);}
      function strut(a,b){const dir=V3().subVectors(b,a);const len=dir.length();const g2=new THREE.CylinderGeometry(.012,.012,len,6);const m=new THREE.Mesh(g2,strutMat);m.position.lerpVectors(a,b,.5);if(len>.001)m.quaternion.setFromUnitVectors(V3(0,1,0),dir.normalize());return m;}
      for(let i=0;i<cnrs.length;i++)for(let j=i+1;j<cnrs.length;j++)if(cnrs[i].distanceTo(cnrs[j])<1.01)inner.add(strut(cnrs[i],cnrs[j]));
      if(key==='fcc'){
        const fcs=[[0,0,0],[0,1,0],[.5,.5,0],[-.5,.5,0],[0,.5,.5],[0,.5,-.5]];
        for(const p of fcs){
          const f=V3(...p);
          const nd=new THREE.Mesh(new THREE.SphereGeometry(.055,12,8),nodeMat);nd.position.copy(f);inner.add(nd);
          const dd=dot(.09);dd.position.copy(f);inner.add(dd);
          for(const c of cnrs)if(f.distanceTo(c)<.72)inner.add(strut(f,c));
        }
      }
    }
    root.add(inner);view.root.add(root);view.orb.dist=5.5;view.orb.ph=1.05;view.upd();
  }

  function update(t){
    if(!root)return;
    for(const h of hinges){const lt=Math.max(0,Math.min(1,(t-h.t0)/(h.t1-h.t0)));h.g.rotation[h.axis]=ease(lt)*h.target;}
    if(curKey==='bcc'){
      const pyrT=Math.min(1,t/.35);
      for(const p of pyrs)p.position.lerpVectors(p.userData.startPos,V3(0,0,0),ease(pyrT));
      inner.visible=true;
    } else {
      inner.visible=t>.72;
      if(t>.72){const a=ease(Math.min(1,(t-.72)/.2));inner.children.forEach(c=>c.scale.setScalar(a));}
    }
  }
  return{mount,update};
}
