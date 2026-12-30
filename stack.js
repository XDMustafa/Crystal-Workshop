import { THREE, MAT } from './scene.js?v=20261225';

/* close-packed layers: hexagonal lattice in the xz plane, sphere radius 1/2 */
const H=Math.sqrt(2/3), R3=Math.sqrt(3);
const OFF={A:[0,0],B:[.5,R3/6],C:[1,R3/3]};
const MATK={A:'la',B:'lb',C:'lc'};
const PATCH=2.05;

function layerPoints(L){
  const [ox,oz]=OFF[L], pts=[];
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const x=i+j*.5+ox-.5, z=j*R3/2+oz-R3/6;   // centred on the B/C triangle centre
    if(Math.hypot(x,z)<=PATCH) pts.push([x,z]);
  }
  return pts;
}

export function createStack(view){
  const seq=[];
  let group=null, ghosts=null, highlight=null;
  const sphere=new THREE.SphereGeometry(.5,28,18), disc=new THREE.CircleGeometry(.16,24).rotateX(-Math.PI/2);

  function addLayer(L,animate=true){
    const y=seq.length*H, g=new THREE.Group();
    layerPoints(L).forEach(([x,z])=>{ const m=new THREE.Mesh(sphere,MAT[MATK[L]]); m.position.set(x,0,z); g.add(m); });
    g.position.y=animate?y+3:y; g.userData={L};
    group.add(g); seq.push(L);
    if(animate) view.tweens.push({dur:700,step:e=>{ g.position.y=y+3*(1-e); }});
    recentre(); drawGhosts();
  }
  function recentre(){
    const target=-Math.max(0,seq.length-1)*H/2, from=group.position.y;
    view.tweens.push({dur:500,step:e=>{ group.position.y=from+(target-from)*e; }});
  }
  function drawGhosts(){
    if(ghosts) group.remove(ghosts);
    ghosts=new THREE.Group();
    const last=seq[seq.length-1], y=seq.length*H;
    for(const L of ['A','B','C']) if(L!==last) layerPoints(L).forEach(([x,z])=>{
      const d=new THREE.Mesh(disc,MAT.ghost); d.position.set(x,y-H+.52,z); ghosts.add(d); });
    group.add(ghosts);
  }

  return {
    seq,
    mount(){ group=new THREE.Group(); view.root.add(group); const s=[...seq]; seq.length=0; (s.length?s:['A']).forEach(L=>addLayer(L,false)); view.orb.dist=11; view.orb.ph=1.25; view.upd(); },
    drop(L){ if(seq.length>=8) return 'full'; if(seq[seq.length-1]===L) return 'same'; addLayer(L); return 'ok'; },
    undo(){ if(seq.length<=1) return; group.remove(group.children.filter(c=>c.userData.L).pop()); seq.pop(); recentre(); drawGhosts(); },
    reset(){ group.clear(); seq.length=0; ghosts=null; addLayer('A',false); },
    preset(arr){ group.clear(); seq.length=0; ghosts=null; arr.forEach(L=>addLayer(L,false)); },
  };
}

/* classify a stacking sequence */
export function classify(seq){
  if(seq.length<3) return 'short';
  const s=seq.join('');
  const hcp=[...s].every((c,i)=>i<2||c===s[i-2]);
  const fcc=[...s].every((c,i)=>i<3||c===s[i-3]) && new Set(s.slice(0,3)).size===3;
  if(hcp) return 'hcp';
  if(fcc) return 'fcc';
  return 'mixed';
}
