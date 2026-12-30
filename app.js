import { THREE, S, FRAC, setPalette, makePiece, place, cellFrame, latticePoints, createView, MAT, css } from './scene.js?v=20261225';
import { T, num } from './i18n.js?v=20261225';
import { createStack, classify } from './stack.js?v=20261225';
import { createFoldAnim } from './fold.js?v=20261225';
import { wsCell, WS_INFO, BZ_INFO } from './ws.js?v=20261225';
import { createRecip, RCP_BASIS, RCP_INFO, RCP_EDGE } from './recip.js?v=20261225';
import { createXrd, xrdPeaks, xrdActive, xrdThetaAt, XRD_TMIN, XRD_TMAX, XRD_A, XRD_LAM, XRD_ANODES } from './xrd.js?v=20261225';
import { createSuper, superStats } from './super.js?v=20261225';
import { createWave } from './wave.js?v=20261225';
import { createPhonon, phononModel, phononPick, phononSample, drawPhChart } from './phonon.js?v=20261225';

const $=id=>document.getElementById(id);
const KEYS=['sc','bcc','fcc','hcp'], per=f=>Object.fromEntries(KEYS.map(k=>[k,f()]));
const CMAX=120;
const noHcpMode=m=>(m>=5&&m!==10)||m===11;
const PH_START={ x:0.16, b:0, amp:0.07, playing:true };
const st={ lang:localStorage.cw_lang||'fa', theme:localStorage.cw_theme||'light', key:'bcc', mode:0, piece:null,
  placed:per(()=>new Set()), miss:per(()=>0), r:.2, ans:per(()=>({})), nbSel:null, foldT:0,
  rcpCmp:false, rcpBZ:false, rcpSel:null,
  xrdTheta:XRD_TMIN, xrdLam:XRD_LAM, xrdSeen:new Set(), xrdAuto:false, xrdLast:0, wave3d:false,
  supAxis:'y', supLay:0, supSel:null, ph:{ ...PH_START },
  contest:{ on:false, phase:'idle', endAt:0, left:CMAX, score:0, build:0, quiz:0, bonus:0, misses:0, used:0, target:null, beat:null } };
const TRAY={sc:['corner','face','body'],bcc:['corner','face','body'],fcc:['corner','face','body'],hcp:['w60','w120','corner','body']};
const QUIZ_OPTS=[[4,6,8,12],[1,2,4,8],['a','√3·a/2','a/√2','2a'],['52%','68%','74%','90%']];
const B='&#92;';
const M=(s,block=false)=>block?B+'['+s+B+']':B+'('+s+B+')';
const FS_TEX={corner:B+'tfrac{1}{8}',face:B+'tfrac{1}{2}',body:'1',w60:B+'tfrac{1}{12}',w120:B+'tfrac{1}{6}'};
const NN_TEX={sc:'a',bcc:B+'frac{'+B+'sqrt{3}}{2}a',fcc:B+'frac{a}{'+B+'sqrt{2}}',hcp:'a'};
const QUIZ_TEX=['a',B+'frac{'+B+'sqrt{3}}{2}a',B+'frac{a}{'+B+'sqrt{2}}','2a'];
const BS=String.fromCharCode(92);
function renderMath(root){
  if(!root||!window.renderMathInElement) return;
  window.renderMathInElement(root,{delimiters:[{left:BS+'(',right:BS+')',display:false},{left:BS+'[',right:BS+']',display:true}],throwOnError:false,errorColor:'#b3261e'});
}
const t=()=>T[st.lang];
const n=(x,d)=>num(st.lang,x,d);
const L=s=>`<span class="ltr" dir="ltr">${s}</span>`;
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const quizRight=key=>{ const s=S[key]; return [s.CN,s.N,s.nnS,Math.round(s.pf*100)+'%']; };
const isRight=(key,qi,o)=>o==quizRight(key)[qi];

/* ---------- floating corner UI ---------- */
const ui={ menu:false, panel:false, chart:false, tab:'wave' };
const isNarrow=()=>window.innerWidth<860;
const PANEL_FIRST=new Set([0,2,3,4,5,6,7,9,10]);
const hasChart=m=>m===8||m===11;
function chartTitle(){
  const x=t();
  return st.mode===11 ? x.chartTitlePh : (st.mode===8 && !st.wave3d) ? x.chartTitleWave : x.chartTitleXrd;
}
function syncCharts(){
  const live=st.mode===8&&!st.wave3d;
  $('xrdChart').classList.toggle('show', st.mode===8 && (st.wave3d || ui.tab!=='wave'));
  $('waveChart').classList.toggle('show', live && ui.tab==='wave');
  $('phChart').classList.toggle('show', st.mode===11);
}
function syncUI(){
  if(!hasChart(st.mode)) ui.chart=false;
  $('navMenu').hidden=!ui.menu;
  $('panel').hidden=!ui.panel;
  $('chartSheet').hidden=!ui.chart;
  $('menuBtn').setAttribute('aria-expanded', String(ui.menu));
  $('panelBtn').setAttribute('aria-expanded', String(ui.panel));
  $('chartBtn').setAttribute('aria-expanded', String(ui.chart));
  $('chartBtn').hidden=!hasChart(st.mode);
  const x=t(), live=st.mode===8&&!st.wave3d;
  const showTabs=st.mode===8&&!st.wave3d;
  $('panelLbl').textContent=`${n(st.mode+1,0)} · ${x.modes[st.mode]}`;
  $('chartLbl').textContent=chartTitle();
  $('chartTitle').textContent=st.mode===11 ? x.chartTitlePh : x.tabXrd;
  $('chartTabs').hidden=!showTabs;
  $('chartTitle').hidden=showTabs;
  $('waveBtns').hidden=!live;
  $('waveMsg').hidden=!live;
  $('tabXrd').textContent=x.tabXrd; $('tabWave').textContent=x.tabWave;
  $('tabXrd').classList.toggle('on', ui.tab!=='wave');
  $('tabWave').classList.toggle('on', ui.tab==='wave');
  $('panelBtn').title=x.controlsLbl;
  $('panelBtn').setAttribute('aria-label', `${x.controlsLbl}: ${x.modes[st.mode]}`);
  $('menuBtn').setAttribute('aria-label', x.menuLbl);
  $('chartBtn').title=chartTitle();
  document.body.classList.toggle('nohint', st.mode===8||st.mode===11);
  syncCharts();
  /* keep the 2D wave square clear of the sheets on phones; on desktop it stays
     full-size behind the glass layers so the scene blurs under them */
  let ds=0, de=0, db=0, dockS=0, dockE=0, dockB=0;
  if(isNarrow()){
    if(ui.chart) db=Math.round(innerHeight-$('chartSheet').getBoundingClientRect().top+6);
    if(ui.panel) db=Math.max(db, Math.round(innerHeight-$('panel').getBoundingClientRect().top+6));
    dockB=db;
  } else {
    if(ui.chart) de=Math.round($('chartSheet').getBoundingClientRect().width+14);
    if(ui.panel) ds=Math.round($('panel').getBoundingClientRect().width+14);
  }
  const dk=ds+','+de+','+db+','+document.documentElement.dir;
  if(syncUI._dock!==dk){
    syncUI._dock=dk;
    const stl=document.documentElement.style;
    const dir=document.documentElement.dir==='rtl'?-1:1;
    stl.setProperty('--dock-start', dockS+'px');
    stl.setProperty('--dock-end', dockE+'px');
    stl.setProperty('--dock-bottom', dockB+'px');
    /* centre the 3D scene in the area the open sheets leave free */
    stl.setProperty('--shift-x', ((dir*(ds-de))/2)+'px');
    stl.setProperty('--shift-y', (-db/2)+'px');
    if(st.mode===8 && !st.wave3d) wave3.refresh();
  }
}
function redrawCharts(){
  if(!ui.chart) return;
  if(st.mode===8){
    updXrdUI(xrdActive(st.key,st.xrdTheta,st.xrdLam));
    if(!st.wave3d) wave3.refresh();
  } else if(st.mode===11){
    updPhUI();
  }
}

/* ---------- 3D ---------- */
const view=createView($('c'),onClick);
const stack=createStack(view);
const fold=createFoldAnim(view);
const recip3d=createRecip(view);
const xrd3d=createXrd(view);
const super3d=createSuper(view);
const wave3=createWave();
const phonon3d=createPhonon(view);
let markers=[], pieces=[], atoms=[], bonds=null;
function clear(){ view.root.clear(); markers=[]; pieces=[]; atoms=[]; bonds=null; }
let siteCache={}; const sites=()=>siteCache[st.key]??=S[st.key].sites();

function scene3d(){
  const inXrd=st.mode===8, waveOn=inXrd&&!st.wave3d, inPh=st.mode===11;
  $('vp').classList.toggle('wave', waveOn);
  view.setPaused(waveOn);
  if(!inPh) view.orb.auto=true;
  $('wavePanel').classList.toggle('show', waveOn);
  $('xrdHud').classList.toggle('show', inXrd&&st.wave3d);
  $('contestHud').classList.toggle('show', st.mode===10 && (st.contest.phase==='build'||st.contest.phase==='quiz'));
  clear();
  const s=S[st.key], R=view.root;
  if(!waveOn) wave3.deactivate();
  if(st.mode===4){ stack.mount(); return; }
  if(st.mode===5){ fold.mount(st.key); fold.update(st.foldT); return; }
  if(st.mode===7){ recip3d.mount(st); return; }
  if(st.mode===8){
    if(waveOn) wave3.activate(st.key, st.xrdTheta, st.lang, st.xrdLam);
    xrd3d.mount(st.key, st.xrdTheta, xrdActive(st.key, st.xrdTheta, st.xrdLam));
    return;
  }
  if(st.mode===9){ super3d.mount(st); return; }
  if(st.mode===11){ phonon3d.mount(st.key, st.ph); return; }
  if(st.mode===10){
    const ct=st.contest;
    R.add(cellFrame(st.key));
    if(ct.phase==='build'){
      sites().forEach((site,i)=>{
        if(st.placed[st.key].has(i)){ const p=makePiece(site.type,site); place(p,site,s.rT); R.add(p); }
        else { const m=new THREE.Mesh(new THREE.SphereGeometry(.055,20,14),MAT.marker); m.position.copy(site.pos); m.userData={i,site}; R.add(m); markers.push(m); }
      });
    } else {
      sites().forEach(site=>{ const p=makePiece(site.type,site); place(p,site,s.rT); p.userData.site=site; R.add(p); pieces.push(p); });
    }
    view.orb.dist=s.dist; view.upd(); return;
  }
  R.add(cellFrame(st.key));
  if(st.mode===0){
    sites().forEach((site,i)=>{
      if(st.placed[st.key].has(i)){ const p=makePiece(site.type,site); place(p,site,s.rT); R.add(p); }
      else { const m=new THREE.Mesh(new THREE.SphereGeometry(.055,20,14),MAT.marker); m.position.copy(site.pos); m.userData={i,site}; R.add(m); markers.push(m); }
    });
    view.orb.dist=s.dist;
  } else if(st.mode===1){
    latticePoints(st.key).forEach((a,i)=>{ const m=new THREE.Mesh(new THREE.SphereGeometry(.1,24,16),MAT[a.type+'Dim']); m.position.copy(a.pos); m.userData={i,a}; R.add(m); atoms.push(m); });
    const sel=S[st.key].sel; const def=atoms.find(m=>m.position.distanceTo(new THREE.Vector3(...sel))<1e-4);
    selectAtom(def); view.orb.dist=s.dist*2;
  } else if(st.mode===6){
    sites().forEach(site=>{ const p=makePiece(site.type,site); place(p,site,s.rT); R.add(p); });
    R.add(wsCell(st.key,css('--accent')));
    view.orb.dist=s.dist;
  } else {
    const r = st.mode===2 ? st.r : s.rT;
    sites().forEach(site=>{ const p=makePiece(site.type,site); place(p,site,r); p.userData.site=site; R.add(p); pieces.push(p); });
    view.orb.dist=s.dist;
  }
  view.upd();
}
view.tick.push(tm=>{ const k=1+.25*Math.sin(tm*.006); markers.forEach(m=>m.scale.setScalar(k)); MAT.marker.opacity=.65+.35*Math.sin(tm*.006); });

function onClick(ndc){
  if(st.mode===0 || (st.mode===10 && st.contest.phase==='build')){
    const hit=view.pick(ndc,markers); if(!hit) return;
    const m=hit.object, {i,site}=m.userData;
    placeClick(i,site,m,st.mode===10);
  } else if(st.mode===1){
    const hit=view.pick(ndc,atoms);
    if(hit){ selectAtom(hit.object); ui.panel=true; panel(); syncUI(); redrawCharts(); }
  } else if(st.mode===7){
    const pt=recip3d.pick(ndc); if(pt){ st.rcpSel=pt; recip3d.highlight(pt); panel(); }
  } else if(st.mode===9){
    const a=super3d.pick(ndc); if(a){ st.supSel=a; super3d.highlight(st.supSel,st.supAxis,st.supLay); panel(); }
  }
}

function placeClick(i,site,m,inContest){
  const x=t(), k=st.key, ct=st.contest;
  if(!st.piece){ toast(x.pickFirst); ui.panel=true; syncUI(); redrawCharts(); return; }
  if(st.piece!==site.type){
    st.miss[k]++;
    if(inContest&&ct.on){ ct.misses++; ct.score=Math.max(0,ct.score-2); }
    toast(x.wrong[site.type],'bad'); shake(m);
    if(inContest&&ct.on) updContestHud();
    panel(); return;
  }
  st.placed[k].add(i); view.root.remove(m); markers=markers.filter(y=>y!==m);
  const p=makePiece(site.type,site); view.root.add(p);
  const from=site.pos.clone().multiplyScalar(3).add(new THREE.Vector3(0,1.4,0)), r=S[k].rT;
  view.tweens.push({dur:650,step:e=>{ place(p,site,r*Math.max(.01,e)); p.position.lerpVectors(from,site.pos,e); }});
  if(inContest&&ct.on){ ct.score+=10; ct.build+=10; }
  const done=st.placed[k].size===sites().length;
  if(done){
    if(inContest&&ct.on){
      ct.score+=25; ct.build+=25; ct.phase='quiz';
      toast(x.cCellDone(n(25,0)),'good'); render(); celebrate(); return;
    }
    toast(x.done(n(S[k].N,0)).replace(/<\/?b>/g,''));
    celebrate();
  }
  if(inContest&&ct.on) updContestHud();
  panel();
}
function shake(m){ const o=m.position.clone(); view.tweens.push({dur:420,step:(e,k)=>{ m.position.copy(o).add(new THREE.Vector3(Math.sin(k*40)*.04*(1-k),0,0)); }}); }
function celebrate(){ pieces=[]; view.root.children.forEach(c=>{ if(c.isGroup&&c.children.length&&c.children[0].isMesh&&c!==view.root.children[0]){ const s0=c.scale.clone(); view.tweens.push({dur:700,step:(e,k)=>c.scale.copy(s0).multiplyScalar(1+.12*Math.sin(k*Math.PI))}); } }); }

function selectAtom(m){
  if(!m) return;
  atoms.forEach(a=>a.material=MAT[a.userData.a.type+'Dim']);
  if(bonds){ view.root.remove(bonds); bonds.geometry.dispose(); }
  const d=S[st.key].nnV, pts=[]; let cnt=0;
  atoms.forEach(a=>{ if(a!==m && Math.abs(a.position.distanceTo(m.position)-d)<1e-3){ a.material=MAT.nb; cnt++; pts.push(m.position,a.position); } });
  m.material=MAT.sel;
  bonds=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),MAT.bond); view.root.add(bonds);
  st.nbSel={cnt,full:cnt===S[st.key].CN};
}

/* ---------- reciprocal / XRD / supercell helpers ---------- */
function rebuildScene(){ const o={...view.orb}; scene3d(); view.orb.th=o.th; view.orb.ph=o.ph; view.orb.dist=o.dist; view.orb.auto=o.auto; view.upd(); }

function resetXrd(){ st.xrdTheta=XRD_TMIN; st.xrdSeen.clear(); st.xrdAuto=false; st.xrdLast=0; }
function xrdStep(){
  const two=2*st.xrdTheta;
  for(const p of xrdPeaks(st.key,st.xrdLam)) if(p.two<=two+.4) st.xrdSeen.add(p.id);
  const a=xrdActive(st.key,st.xrdTheta,st.xrdLam);
  xrd3d.update(st.xrdTheta,a);
  updXrdUI(a);
  wave3.setTheta(st.xrdTheta);
}
function toggleXrdAuto(){
  if(st.xrdTheta>=XRD_TMAX-1e-6){ st.xrdTheta=XRD_TMIN; st.xrdSeen.clear(); }
  st.xrdAuto=!st.xrdAuto;
  const a=xrdActive(st.key,st.xrdTheta,st.xrdLam);
  xrd3d.update(st.xrdTheta,a);
  updXrdUI(a);
  wave3.setTheta(st.xrdTheta);
}
function updXrdUI(a){
  if(st.mode!==8) return;
  const x=t(), key=st.key, th=st.xrdTheta, two=2*th, lam=st.xrdLam, ps=xrdPeaks(key,lam);
  const seen=ps.filter(p=>st.xrdSeen.has(p.id));
  const a2=a||xrdActive(key,th,lam);
  const set=(id,v)=>{ const el=$(id); if(el) el.textContent=v; };
  set('xThVal',n(th,2)); set('xTwoVal',n(two,1));
  set('xSeenN',n(seen.length,0)+'/'+n(ps.length,0));
  const sl=$('xTh'); if(sl && Math.abs(+sl.value-th)>.01) sl.value=th;
  const box=$('xBrag');
  if(box&&a2){
    const p=a2.peak, hkl=M(`(${p.h},${p.k},${p.l})`);
    box.className='bragg '+(a2.ok?'ok':'');
    box.innerHTML=`<div class="brHead"><span>${x.xrdBragg}</span><b>${hkl}</b></div>
      <div class="brEq">${M(`2${B}times ${n(p.d,3)}${B}times${B}sin(${n(th,1)}^${B}circ)=${n(a2.lhs,3)}`)} Å</div>
      <div class="brEq">${M(`n${B}lambda=1${B}times ${n(lam,3)}=${n(lam,3)}`)} Å</div>
      <div class="brState">${a2.ok? x.xrdOk : x.xrdOff(n(Math.abs(a2.lhs-lam),3))}</div>
      <div class="meta">${x.xrdRel}: ${n(Math.round(p.rel*100),0)}% · 2θ₀ = ${n(p.two,1)}°</div>`;
  }
  renderMath(box);
  const list=$('xList');
  if(list){
    list.innerHTML=seen.length? seen.map(p=>`<button class="xpeak ${a2&&a2.peak.id===p.id?'on':''}" data-xp="${p.id}">${M(`(${p.h},${p.k},${p.l})`)}<small>${n(p.two,1)}°</small></button>`).join('') : `<span class="meta">${x.xrdEmpty}</span>`;
  }
  renderMath(list);
  const ab=$('xAuto');
  if(ab){ ab.className='btn '+(st.xrdAuto?'primary':''); ab.textContent=st.xrdAuto? x.xrdPause : x.xrdAutoScan; }
  const hud=$('xrdHud');
  if(hud&&a2){
    const p=a2.peak, hkl=M(`(${p.h},${p.k},${p.l})`);
    hud.innerHTML=`<div class="hudEq" dir="ltr">${M(`2d${B}sin${B}theta=${n(a2.lhs,3)}`)} Å ${M(B+'rightarrow')} ${M(`n${B}lambda=${n(lam,3)}`)} Å</div>
      <div class="hudState ${a2.ok?'ok':''}">${a2.ok? x.xrdHudOk(hkl) : x.xrdHudOff(hkl)}</div>`;
  }
  renderMath(hud);
  const cv=$('xrdChart'); if(cv) xrd3d.draw(cv,key,st.lang,th,a2,st.xrdSeen,lam);
}

/* ---------- phonons (lattice vibrations) ---------- */
function resetPh(){ Object.assign(st.ph, PH_START); }
function updPhUI(){
  if(st.mode!==11) return;
  const x=t(), model=phononModel(st.key), s=model.samples[phononSample(model,st.ph.x)];
  const set=(id,v)=>{ const el=$(id); if(el) el.textContent=v; };
  set('phQ', `(${s.q.map(v=>n(v,2)).join(', ')}) · ${model.segNames[s.seg]||''}`);
  set('phW', `ω = ${n(s.freqs[st.ph.b],2)} √(K/M)`);
  set('phAmpV', n(st.ph.amp,3));
  const sl=$('phAmp'); if(sl && Math.abs(+sl.value-st.ph.amp)>.005) sl.value=st.ph.amp;
  document.querySelectorAll('[data-a="phbr"]').forEach(b=>b.classList.toggle('on', +b.dataset.v===st.ph.b));
  const pb=$('phPlay'); if(pb) pb.textContent = st.ph.playing ? x.wavePause : x.wavePlay;
  drawPhChart($('phChart'), st.key, st.lang, st.ph);
}

/* ---------- contest ---------- */
function shareUrl(key,score){ return location.href.split('#')[0]+`#challenge=${key}&score=${score}`; }
function readChallenge(){
  if(!location.hash.startsWith('#challenge=')) return null;
  const q=new URLSearchParams(location.hash.slice(1)), key=q.get('challenge');
  if(!KEYS.includes(key)) return null;
  const sc=q.get('score'), target=sc!==null&&isFinite(+sc)?Math.max(0,Math.round(+sc)):null;
  return {key,target};
}
function startContest(target=null){
  const ct=st.contest, k=st.key;
  st.placed[k].clear(); st.miss[k]=0; st.ans[k]={}; st.piece=null;
  Object.assign(ct,{on:true,phase:'build',endAt:performance.now()+CMAX*1000,left:CMAX,score:0,build:0,quiz:0,bonus:0,misses:0,used:0,beat:null,target:target??null});
  ui.panel=true; ui.chart=false; ui.menu=false;
  render();
}
function pauseContest(){ const ct=st.contest; if(!ct.on) return; ct.left=Math.max(0,(ct.endAt-performance.now())/1000); ct.on=false; }
function finishContest(){
  const ct=st.contest; if(ct.phase==='done') return;
  const left=Math.max(0,(ct.endAt-performance.now())/1000);
  if(ct.phase==='build'||ct.phase==='quiz'){ ct.bonus=Math.max(0,Math.ceil(left)); ct.score+=ct.bonus; }
  ct.left=left; ct.used=CMAX-left; ct.on=false; ct.phase='done';
  ct.beat=ct.target!==null? ct.score>=ct.target : null;
  render();
}
function updContestHud(){
  const x=t(), ct=st.contest;
  const left=Math.max(0, ct.on? (ct.endAt-performance.now())/1000 : ct.left);
  const timeStr=n(Math.floor(left/60),0)+':'+n(String(Math.floor(left%60)).padStart(2,'0'),0);
  const scoreStr=n(ct.score,0);
  const set=(id,v)=>{ const el=$(id); if(el) el.textContent=v; };
  set('cTime',timeStr); set('cTimeH',timeStr); set('cScore',scoreStr); set('cScoreH',scoreStr);
  set('cTimeLblH',x.cTime); set('cScoreLblH',x.cScore);
  const bar=$('cBar'); if(bar) bar.style.transform='scaleX('+Math.max(0,Math.min(1,left/CMAX))+')';
}
function handleAnswer(q,o){
  const x=t(), k=st.key, ct=st.contest;
  if(st.mode===10){
    if(ct.phase!=='quiz'||!ct.on) return;
    if(st.ans[k][q]!==undefined) return;
    st.ans[k][q]=o;
    const ok=isRight(k,q,o);
    if(ok){ ct.score+=15; ct.quiz+=15; }
    const count=Object.keys(st.ans[k]).length;
    if(count>=4) finishContest();
    else { toast(ok? x.cAnsOk(n(15,0)) : x.cAnsBad, ok?'good':'bad'); panel(); }
  } else {
    st.ans[k][q]=o; panel();
  }
}

/* ---------- UI ---------- */
let tt; function toast(msg,kind=''){ const e=$('toast'); e.textContent=msg; e.className='toast show '+kind; clearTimeout(tt); tt=setTimeout(()=>e.className='toast',2600); }
async function copyText(txt){
  try{ await navigator.clipboard.writeText(txt); toast(t().copied,'good'); }
  catch(_){
    const ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select();
    try{ document.execCommand('copy'); toast(t().copied,'good'); }catch(__){ toast(t().copyFail,'bad'); }
    ta.remove();
  }
}

const ICON={
  corner:c=>`<svg width="38" height="38" viewBox="0 0 38 38"><path d="M6 32V6a26 26 0 0 1 26 26Z" fill="var(--${c})"/><path d="M6 32V6M6 32h26" stroke="var(--ink)" stroke-width="1.5"/></svg>`,
  face:c=>`<svg width="38" height="38" viewBox="0 0 38 38"><path d="M4 26a15 15 0 0 1 30 0Z" fill="var(--${c})"/><path d="M2 26h34" stroke="var(--ink)" stroke-width="1.5"/></svg>`,
  body:c=>`<svg width="38" height="38" viewBox="0 0 38 38"><circle cx="19" cy="19" r="14" fill="var(--${c})"/></svg>`,
  w60:c=>`<svg width="38" height="38" viewBox="0 0 38 38"><path d="M4 32h28A28 28 0 0 0 18 7.8Z" fill="var(--${c})"/><path d="M32 32H4l14-24.2" stroke="var(--ink)" stroke-width="1.5" fill="none"/></svg>`,
  w120:c=>`<svg width="38" height="38" viewBox="0 0 38 38"><path d="M19 30h16A16 16 0 0 0 11 16.1Z" fill="var(--${c})"/><path d="M35 30H19l-8-13.9" stroke="var(--ink)" stroke-width="1.5" fill="none"/></svg>`,
};
const FS={corner:'1/8',face:'1/2',body:'1',w60:'1/12',w120:'1/6'};

function header(){
  const x=t();
  $('title').textContent=x.title; $('sub').textContent=x.sub; $('hint').textContent=x.hint; $('road').textContent=x.road;
  const noStruct=st.mode===4, noHcp=noHcpMode(st.mode);
  const lock=st.mode===10 && (st.contest.phase==='build'||st.contest.phase==='quiz');
  $('structs').innerHTML=KEYS.map(k=>`<button class="chip ${k===st.key&&!noStruct?'on':''}" data-k="${k}" ${noStruct||(noHcp&&k==='hcp')||lock?'disabled':''}><span class="stFull">${x.st[k]}</span><span class="stShort">${k.toUpperCase()}</span></button>`).join('');
  $('modes').innerHTML=x.modes.map((m,i)=>`<button class="${i===st.mode?'on':''}" data-m="${i}"><span class="n">${n(i+1,0)}</span>${m}</button>`).join('');
  $('langBtn').textContent=st.lang==='fa'?'EN':'فا';
  const lb=$('langBtn'); if(lb){ lb.title=x.navLang; lb.setAttribute('aria-label', x.navLang); }
  const thLbl=st.theme==='light'? x.themeDark : x.themeLight;
  const tb=$('themeBtn'); tb.title=thLbl; tb.setAttribute('aria-label', thLbl);
  const rl=$('repoLink'), bl=$('blogLink');
  if(rl){ rl.title=x.navRepo; rl.setAttribute('aria-label', x.navRepo); }
  if(bl){ bl.title=x.navBlog; bl.setAttribute('aria-label', x.navBlog); }
  const rt=$('repoText'), bt=$('blogText');
  if(rt){ rt.textContent=x.navRepo; rt.title=x.navRepo; }
  if(bt){ bt.textContent=x.navBlog; bt.title=x.navBlog; }
  const xc=$('xrdChart'), pc=$('phChart');
  if(xc) xc.setAttribute('aria-label', x.xrdPick);
  if(pc) pc.setAttribute('aria-label', x.phPick);
}

function panel(){
  const x=t(), s=S[st.key], c=$('content'), ct=st.contest;
  if(st.mode===0){
    const all=sites(), types=[...new Set(all.map(z=>z.type))], placed=st.placed[st.key];
    const cntOf=ty=>[...placed].filter(i=>all[i].type===ty).length, totOf=ty=>all.filter(z=>z.type===ty).length;
    const sum=types.reduce((a,ty)=>a+cntOf(ty)*FRAC[ty],0);
    const eq=M(types.map(ty=>`${cntOf(ty)}${B}times ${FS_TEX[ty]}`).join('+')+`=${+sum.toFixed(3)}`);
    const done=placed.size===all.length;
    c.innerHTML=`<h2>${x.buildH}</h2><p class="lede">${x.buildL}</p>
      ${st.key==='hcp'?`<div class="note">${x.hcpNote}</div>`:''}
      <div class="tray">${TRAY[st.key].map(ty=>`<button class="piece ${st.piece===ty?'on':''}" data-p="${ty}">${ICON[ty](ty)}<span><b>${x.pieces[ty][0]}</b><small>${x.pieces[ty][1]}</small></span><span class="cnt">${types.includes(ty)?n(cntOf(ty),0)+' / '+n(totOf(ty),0):'—'}</span></button>`).join('')}</div>
      <div class="tally"><div class="lbl">${x.tally}</div><div class="eq">${eq}</div></div>
      ${done?`<div class="banner">${x.done(n(s.N,0))}</div>`:''}
      <div class="row"><button class="btn" data-a="reset">${x.reset}</button><button class="btn primary" data-a="auto">${x.auto}</button></div>
      <p class="meta">${x.mistakes}: ${n(st.miss[st.key],0)}</p>`;
  } else if(st.mode===1){
    const sel=st.nbSel||{cnt:0,full:false};
    c.innerHTML=`<h2>${x.nbH}</h2><p class="lede">${x.nbL}</p>
      <div class="big">${n(sel.cnt,0)}</div>
      <div class="stat"><span>${x.cn}</span><strong>${n(sel.cnt,0)}</strong></div>
      <div class="stat"><span>${x.nn}</span><strong>${M(`d=${NN_TEX[st.key]}${B}approx ${n(s.nnV,3)}${B},a`)}</strong></div>
      ${sel.full?'':`<div class="state over">${x.edge}</div>`}`;
  } else if(st.mode===4){
    const seq=stack.seq, v=classify(seq), last=seq[seq.length-1];
    c.innerHTML=`<h2>${x.stH}</h2><p class="lede">${x.stL}</p>
      <div class="drops">${['A','B','C'].map(l=>`<button class="drop" data-l="${l}" ${l===last?'disabled':''}>${l}</button>`).join('')}</div>
      <p class="meta">${x.stSeq}</p>
      <div class="seq">${seq.map(l=>`<span class="${l}">${l}</span>`).join('')}</div>
      <div class="verdict ${v}">${x.verdict[v]}</div>
      <div class="row"><button class="btn" data-a="undo">${x.undo}</button><button class="btn" data-a="sreset">${x.reset}</button>
        <button class="btn" data-a="phcp">${x.tryHcp}</button><button class="btn" data-a="pfcc">${x.tryFcc}</button></div>
      <p class="meta" style="margin-top:14px;line-height:1.7">${x.stPf}</p>`;
  } else if(st.mode===5){
    const step=st.foldT<.15?0:st.foldT<.6?1:st.foldT<.85?2:3;
    c.innerHTML=`<h2>${x.foldH}</h2><p class="lede">${x.foldL}</p>
      <label class="stat"><span>${x.foldSlider}</span><strong id="fPct">${Math.round(st.foldT*100)}%</strong></label>
      <input type="range" id="fS" min="0" max="1" step="0.005" value="${st.foldT}">
      <div class="state gap" id="fStep">${x.foldSteps[step]}</div>
      <div class="row" style="margin-top:10px"><button class="btn primary" data-a="fplay">${x.play}</button><button class="btn" data-a="freset">${x.reset}</button></div>`;
    $('fS').oninput=e=>{ st.foldT=+e.target.value; fold.update(st.foldT); $('fPct').textContent=Math.round(st.foldT*100)+'%';
      const s2=st.foldT<.15?0:st.foldT<.6?1:st.foldT<.85?2:3; $('fStep').textContent=x.foldSteps[s2]; };
  } else if(st.mode===6){
    const info=WS_INFO[st.key], bz=BZ_INFO[st.key];
    c.innerHTML=`<h2>${x.wsH}</h2><p class="lede">${x.wsL}</p>
      <div class="stat"><span>${x.wsName}</span><strong>${info[st.lang]}</strong></div>
      <div class="stat"><span>${x.wsFaces}</span><strong>${n(info.F,0)}</strong></div>
      <div class="stat"><span>${x.wsEdges}</span><strong>${n(info.E,0)}</strong></div>
      <div class="stat"><span>${x.wsVerts}</span><strong>${n(info.V,0)}</strong></div>
      <div class="note" style="margin-top:16px"><b>${x.wsBZ}</b><br>${bz[st.lang]}<br>${x.wsBZnote}</div>`;
  } else if(st.mode===2){
    c.innerHTML=`<h2>${x.pkH}</h2><p class="lede">${x.pkL}</p>
      <div class="big" id="pfBig"></div>
      <label class="stat"><span>${x.radius} ${M('r/a')}</span><strong id="rVal"></strong></label>
      <input type="range" id="rS" min="0.05" max="0.62" step="0.001" value="${st.r}">
      <div id="pState"></div>
      <div class="stat"><span>${x.nn}</span><strong>${M('d='+NN_TEX[st.key])}</strong></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" data-a="touch">${x.touch}</button></div>
      <p class="meta" style="margin-top:16px">${x.compare}</p><div class="bars" id="bars"></div>`;
    $('rS').oninput=e=>{ st.r=+e.target.value; updPack(); };
    updPack();
  } else if(st.mode===3){
    const A=st.ans[st.key]; let sc=0;
    c.innerHTML=`<h2>${x.qH}</h2><p class="lede">${x.qL(x.stLong[st.key])}</p>`+x.qs.map((q,qi)=>{
      const a=A[qi]; if(a!==undefined&&isRight(st.key,qi,a)) sc++;
      return `<div class="q"><p>${n(qi+1,0)}. ${q}</p><div class="opts">${QUIZ_OPTS[qi].map((o,oi)=>{
        let cl=''; if(a!==undefined){ if(isRight(st.key,qi,o)) cl='right'; else if(o==a) cl='wrong'; }
        const lab=qi===2?M(QUIZ_TEX[oi]):n(o,0);
        return `<button class="opt ${cl}" data-q="${qi}" data-o="${o}">${lab}</button>`; }).join('')}</div>
        ${a!==undefined?`<p class="exp">${x.exp[st.key][qi]}</p>`:''}</div>`;
    }).join('')+`<p class="score">${x.score(n(sc,0),n(4,0))}</p>`;
  } else if(st.mode===7){
    const info=RCP_INFO[st.key], partner=info.partner, sel=st.rcpSel, b=RCP_BASIS[st.key];
    /* One math island per vector, and the separator kept outside RTL reordering:
       three separate inline islands joined by a Persian comma came out reversed. */
    const basis=[0,1,2].map(i=>`<span class="ltr" dir="ltr">${M(`${B}mathbf{b}_${i+1}=(${b[i].join(',')})`)}</span>`).join(st.lang==='fa'?' ، ':' , ');
    c.innerHTML=`<h2>${x.rcpH}</h2><p class="lede">${x.rcpL}</p>
      <div class="stat"><span>${x.rcpDirect}</span><strong>${x.stLong[st.key]}</strong></div>
      <div class="stat"><span>${x.rcpRecip}</span><strong>${x.rcpPartnerName[partner]} · ${x.rcpEdge[st.key]}</strong></div>
      <div class="meta">${x.rcpUnits}</div>
      <div class="note" style="margin-top:10px"><b>${x.rcpBasis}</b><br>${basis}</div>
      <div class="row" style="margin:12px 0">
        <button class="btn ${st.rcpCmp?'primary':''}" data-a="rcpCmp">${x.rcpCmp}</button>
        <button class="btn ${st.rcpBZ?'primary':''}" data-a="rcpBZ">${x.rcpBZ}</button>
        <button class="btn" data-a="rcpSwap" ${partner===st.key?'disabled':''}>${x.rcpSwap}</button>
      </div>
      ${st.rcpCmp?`<div class="banner">${x.rcpCmpOn(x.rcpPartnerName[partner],n(RCP_EDGE[st.key],0))}</div>`:''}
      ${st.rcpBZ?`<div class="note">${x.rcpBZnote}</div>`:''}
      <div class="note">${x.rcpProof[st.key]}</div>
      ${sel?`<div class="stat"><span>${x.rcpPoint} ${M(`(${sel.h},${sel.k},${sel.l})`)}</span><strong>${sel.n? M(`|${B}mathbf{G}|=${B}sqrt{${sel.n}}${B}cdot${B}frac{2${B}pi}{a}`) : M(`|${B}mathbf{G}|=0`)}</strong></div>
        <div class="stat"><span>${x.rcpD}</span><strong>${sel.n? M(`d=${B}frac{a}{${B}sqrt{${sel.n}}}`):'—'}</strong></div>`
        :`<p class="meta">${x.rcpSelHint}</p>`}
      <div class="note" style="margin-top:14px">${x.rcpEdgesNote}</div>`;
  } else if(st.mode===8){
    const anode=(XRD_ANODES.find(z=>z.lam===st.xrdLam)||XRD_ANODES[0]).name;
    c.innerHTML=`<h2>${x.xrdH}</h2><p class="lede">${x.xrdL}</p>
      <div class="stat"><span>${x.xrdThetaLbl}</span><strong class="readout">${M(B+'theta')} = <span id="xThVal"></span>° · ${M('2'+B+'theta')} = <span id="xTwoVal"></span>°</strong></div>
      <input type="range" id="xTh" min="${XRD_TMIN}" max="${XRD_TMAX}" step="0.25" value="${st.xrdTheta}">
      <div class="segRow"><span>${x.xrdFilter}</span><div class="chips">${XRD_ANODES.map(z=>`<button class="mini ${st.xrdLam===z.lam?'on':''}" data-a="xlam" data-v="${z.lam}" title="${x.xrdLamTip(z)}">${z.name}</button>`).join('')}</div></div>
      <div class="bragg" id="xBrag"></div>
      <div class="stat"><span>${x.xrdSeenLbl}</span><strong id="xSeenN"></strong></div>
      <div class="xlist" id="xList"></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="xAuto" data-a="xauto"></button><button class="btn" data-a="xreset">${x.xrdReset}</button></div>
      <div class="segRow"><span>${x.waveView}</span><div class="chips">
        <button class="mini ${!st.wave3d?'on':''}" data-a="w3d" data-v="0">${x.waveLive}</button>
        <button class="mini ${st.wave3d?'on':''}" data-a="w3d" data-v="1">${x.wave3d}</button></div></div>
      <div class="note" style="margin-top:10px">${x.waveNote}</div>
      <div class="note" style="margin-top:14px">${x.xrdNote(n(XRD_A,2),n(st.xrdLam,2),anode)}</div>
      <p class="meta">${x.xrdPick}</p>`;
    $('xTh').oninput=e=>{ st.xrdTheta=+e.target.value; st.xrdAuto=false; xrdStep(); };
    updXrdUI(xrdActive(st.key,st.xrdTheta,st.xrdLam));
  } else if(st.mode===9){
    const stats=superStats(st.key), sel=st.supSel;
    const chosen=sel?((x.pieces[sel.type]&&x.pieces[sel.type][0])||sel.type):'';
    c.innerHTML=`<h2>${x.supH}</h2><p class="lede">${x.supL}</p>
      <div class="stat"><span>${x.supCells}</span><strong>${M(`3${B}times3${B}times3=27`)}</strong></div>
      <div class="stat"><span>${x.supEq}</span><strong>${M(`27${B}times ${S[st.key].N}=${stats.eq}`)}</strong></div>
      <div class="stat"><span>${x.supNodes}</span><strong>${n(stats.nodes,0)}</strong></div>
      <div class="note">${x.supNote}</div>
      <div class="segRow"><span>${x.supAxis}</span><div class="chips">${['x','y','z'].map(a=>`<button class="mini ${st.supAxis===a?'on':''}" data-sa="${a}">${a.toUpperCase()}</button>`).join('')}</div></div>
      <div class="segRow"><span>${x.supLayer}</span><div class="chips">${[0,1,2,3].map(i=>`<button class="mini ${st.supLay===i?'on':''}" data-sl="${i}">${i===0?x.supAll:n(i,0)}</button>`).join('')}</div></div>
      <div class="note" style="margin-top:14px">${sel?`<b>${x.supSel}</b>: ${chosen} · ${x.supCell(n(sel.cell[0],0),n(sel.cell[1],0),n(sel.cell[2],0))}`:x.supHint}</div>`;
  } else if(st.mode===11){
    c.innerHTML=`<h2>${x.phH}</h2><p class="lede">${x.phL}</p>
      <div class="stat"><span>${x.phQ}</span><strong class="readout" id="phQ"></strong></div>
      <div class="stat"><span>${x.phFreq}</span><strong class="readout" id="phW"></strong></div>
      <label class="stat"><span>${x.phAmp}</span><strong id="phAmpV"></strong></label>
      <input type="range" id="phAmp" min="0.02" max="0.16" step="0.005" value="${st.ph.amp}">
      <div class="segRow"><span>${x.phBranch}</span><div class="chips">${[0,1,2].map(i=>`<button class="mini ${st.ph.b===i?'on':''}" data-a="phbr" data-v="${i}">${n(i+1,0)}</button>`).join('')}</div></div>
      <div class="row" style="margin-top:10px"><button class="btn primary" id="phPlay" data-a="phplay"></button><button class="btn" data-a="phreset">${x.phReset}</button></div>
      <div class="note" style="margin-top:12px">${x.phNote}</div>
      <p class="meta">${x.phPick}</p>`;
    $('phAmp').oninput=e=>{ st.ph.amp=+e.target.value; phonon3d.refresh(st.ph); updPhUI(); };
    updPhUI();
  } else if(st.mode===10){
    if(ct.phase==='idle'){
      c.innerHTML=`<h2>${x.cH}</h2><p class="lede">${x.cL(n(CMAX,0),n(10,0),n(2,0),n(25,0),n(15,0),n(1,0))}</p>
        ${ct.target!==null?`<div class="banner">${x.cTarget(n(ct.target,0))}</div>`:''}
        <div class="stat"><span>${x.cStruct}</span><strong>${x.stLong[st.key]}</strong></div>
        <div class="row" style="margin-top:12px"><button class="btn primary" data-a="cstart">${x.cStart}</button>${ct.target!==null?`<button class="btn" data-a="cclear">${x.cFresh}</button>`:''}</div>
        <div class="note" style="margin-top:14px">${x.cBuildL(n(10,0),n(2,0),n(25,0))}</div>
        <div class="note" style="margin-top:8px">${x.cQuizL(n(15,0),n(1,0))}</div>`;
    } else if(ct.phase==='build'){
      const all=sites(), types=[...new Set(all.map(z=>z.type))], placed=st.placed[st.key];
      const cntOf=ty=>[...placed].filter(i=>all[i].type===ty).length, totOf=ty=>all.filter(z=>z.type===ty).length;
      const sum=types.reduce((a,ty)=>a+cntOf(ty)*FRAC[ty],0);
      const eq=M(types.map(ty=>`${cntOf(ty)}${B}times ${FS_TEX[ty]}`).join('+')+`=${+sum.toFixed(3)}`);
      c.innerHTML=`<h2>${x.cH}</h2>
        <div class="cHead"><div><span>${x.cTime}</span><b id="cTime"></b></div><div><span>${x.cScore}</span><b id="cScore"></b></div></div>
        <div class="cBarWrap"><div class="cBar" id="cBar"></div></div>
        ${ct.target!==null?`<div class="note" style="margin-top:10px">${x.cTarget(n(ct.target,0))}</div>`:''}
        <p class="lede">${x.cBuildL(n(10,0),n(2,0),n(25,0))}</p>
        ${st.key==='hcp'?`<div class="note">${x.hcpNote}</div>`:''}
        <div class="tray">${TRAY[st.key].map(ty=>`<button class="piece ${st.piece===ty?'on':''}" data-p="${ty}">${ICON[ty](ty)}<span><b>${x.pieces[ty][0]}</b><small>${x.pieces[ty][1]}</small></span><span class="cnt">${types.includes(ty)?n(cntOf(ty),0)+' / '+n(totOf(ty),0):'—'}</span></button>`).join('')}</div>
        <div class="tally"><div class="lbl">${x.tally}</div><div class="eq">${eq}</div></div>
        <p class="meta">${x.mistakes}: ${n(ct.misses,0)}</p>`;
      updContestHud();
    } else if(ct.phase==='quiz'){
      const A=st.ans[st.key];
      c.innerHTML=`<h2>${x.cQH}</h2>
        <div class="cHead"><div><span>${x.cTime}</span><b id="cTime"></b></div><div><span>${x.cScore}</span><b id="cScore"></b></div></div>
        <div class="cBarWrap"><div class="cBar" id="cBar"></div></div>
        ${ct.target!==null?`<div class="note" style="margin-top:10px">${x.cTarget(n(ct.target,0))}</div>`:''}
        <p class="lede">${x.cQuizL(n(15,0),n(1,0))}</p>`+
        x.qs.map((q,qi)=>{
          const a=A[qi], fixed=a!==undefined;
          return `<div class="q"><p>${n(qi+1,0)}. ${q}</p><div class="opts">${QUIZ_OPTS[qi].map((o,oi)=>{
            let cl=''; if(fixed){ if(isRight(st.key,qi,o)) cl='right'; else if(o==a) cl='wrong'; }
            const lab=qi===2?M(QUIZ_TEX[oi]):n(o,0);
            return `<button class="opt ${cl}" data-q="${qi}" data-o="${o}" ${fixed?'disabled':''}>${lab}</button>`; }).join('')}</div>
            ${fixed?`<p class="exp">${x.exp[st.key][qi]}</p>`:''}</div>`;
        }).join('')+`<p class="score">${x.cScoreLabel(n(ct.score,0))}</p>`;
      updContestHud();
    } else {
      const share=shareUrl(st.key,ct.score);
      const rank=ct.score>=180? x.cRank[0] : ct.score>=120? x.cRank[1] : ct.score>=60? x.cRank[2] : x.cRank[3];
      c.innerHTML=`<h2>${x.cDoneH}</h2><p class="lede">${x.cDoneL}</p>
        <div class="big">${n(ct.score,0)}</div>
        <div class="stat"><span>${x.cScore}</span><strong>${n(ct.score,0)}</strong></div>
        <div class="stat"><span>${x.cBuildPts}</span><strong>${n(ct.build,0)}</strong></div>
        <div class="stat"><span>${x.cQuizPts}</span><strong>${n(ct.quiz,0)}</strong></div>
        <div class="stat"><span>${x.cTimeBonus}</span><strong>${n(ct.bonus,0)}</strong></div>
        <div class="stat"><span>${x.cTime}</span><strong>${n(Math.round(ct.used),0)} ${x.cSec}</strong></div>
        <div class="stat"><span>${x.cStruct}</span><strong>${x.stLong[st.key]}</strong></div>
        <div class="banner">${x.cRankResult(rank)}</div>
        ${ct.target!==null?`<div class="state ${ct.beat?'touch':'over'}">${ct.beat? x.cBeat(n(ct.target,0)) : x.cMiss(n(ct.target,0))}</div>`:''}
        <div class="share"><label>${x.cShare}</label><div class="shareRow"><input id="cShareIn" readonly value="${esc(share)}"><button class="btn primary" data-a="ccopy">${x.cCopy}</button></div><p class="meta">${x.cShareNote}</p></div>
        <div class="row" style="margin-top:14px"><button class="btn primary" data-a="cagain">${x.cAgain}</button><button class="btn" data-a="cidle">${x.cBack}</button></div>`;
    }
  }
  renderMath(c);
  const xh=$('xrdHud'); if(st.mode===8 && xh) renderMath(xh);
}

function updPack(){
  const s=S[st.key], x=t(), r=st.r;
  pieces.forEach(p=>place(p,p.userData.site,r));
  const pf=s.N*4/3*Math.PI*r**3/s.vol;
  const state=Math.abs(r-s.rT)<.004?'touch':r<s.rT?'gap':'over';
  $('pfBig').textContent=n((pf*100).toFixed(1),0)+(st.lang==='fa'?'٪':'%');
  $('rVal').textContent=n(r,3);
  $('pState').innerHTML=`<div class="state ${state}">${x[{touch:'touching',gap:'gap',over:'over'}[state]]}</div>`;
  const ref=[['SC',52.4],['BCC',68.0],['FCC',74.0],['HCP',74.0]];
  $('bars').innerHTML=`<div class="bar cur"><span>${st.key.toUpperCase()} r</span><div class="tr"><div class="fl" style="transform:scaleX(${Math.min(1,pf)})"></div></div><span>${(pf*100).toFixed(1)}%</span></div>`+
    ref.map(([k,v])=>`<div class="bar"><span>${k}</span><div class="tr"><div class="fl" style="transform:scaleX(${v/100})"></div></div><span>${v}%</span></div>`).join('');
}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  if(ui.menu && !e.target.closest('#navMenu') && !e.target.closest('#menuBtn')){
    ui.menu=false; syncUI();
  }
  const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.k!==undefined&&!b.disabled){
    st.key=b.dataset.k; st.piece=null; st.rcpSel=null; st.supSel=null;
    if(st.mode===8) resetXrd();
    if(st.mode===10) Object.assign(st.contest,{on:false,phase:'idle',target:null,beat:null});
    ui.menu=false;
    render();
  } else if(b.dataset.m!==undefined){
    const m=+b.dataset.m, prev=st.mode;
    if(prev===10&&m!==10&&st.contest.on) pauseContest();
    st.mode=m;
    if(noHcpMode(m)&&st.key==='hcp') st.key='bcc';
    if(m===7&&prev!==7) st.rcpSel=null;
    if(m===8&&prev!==8) resetXrd();
    if(m===9&&prev!==9){ st.supSel=null; st.supLay=0; }
    if(prev===8&&m!==8) st.xrdAuto=false;
    if(m===10){
      const c2=st.contest;
      if((c2.phase==='build'||c2.phase==='quiz')&&!c2.on){ c2.on=true; c2.endAt=performance.now()+c2.left*1000; }
    }
    ui.menu=false;
    ui.panel=PANEL_FIRST.has(m);
    ui.chart=hasChart(m);
    if(m===8) ui.tab=st.wave3d?'xrd':'wave';
    render();
  } else if(b.id==='menuBtn'){ ui.menu=!ui.menu; syncUI(); }
  else if(b.id==='panelBtn'){ ui.panel=!ui.panel; if(ui.panel&&isNarrow()) ui.chart=false; syncUI(); redrawCharts(); }
  else if(b.id==='chartBtn'){ ui.chart=!ui.chart; if(ui.chart&&isNarrow()) ui.panel=false; syncUI(); redrawCharts(); }
  else if(b.dataset.a==='ctab'){ ui.tab=b.dataset.v; ui.chart=true; if(isNarrow()) ui.panel=false; syncUI(); redrawCharts(); }
  else if(b.dataset.p!==undefined){ st.piece=b.dataset.p; panel(); }
  else if(b.dataset.l!==undefined){ const r=stack.drop(b.dataset.l); if(r!=='ok') toast(t()[r],'bad'); panel(); }
  else if(b.dataset.a==='undo'){ stack.undo(); panel(); }
  else if(b.dataset.a==='sreset'){ stack.reset(); panel(); }
  else if(b.dataset.a==='phcp'){ stack.preset([...'ABABAB']); panel(); }
  else if(b.dataset.a==='pfcc'){ stack.preset([...'ABCABC']); panel(); }
  else if(b.dataset.a==='fplay'){ const from=st.foldT; view.tweens.push({dur:3000,step:e2=>{ st.foldT=from+(1-from)*e2; fold.update(st.foldT); const sl=$('fS'); if(sl) sl.value=st.foldT; const p=$('fPct'); if(p) p.textContent=Math.round(st.foldT*100)+'%'; const step=st.foldT<.15?0:st.foldT<.6?1:st.foldT<.85?2:3; const fs=$('fStep'); if(fs) fs.textContent=t().foldSteps[step]; }}); }
  else if(b.dataset.a==='freset'){ st.foldT=0; fold.update(0); panel(); }
  else if(b.dataset.a==='reset'){ st.placed[st.key].clear(); st.miss[st.key]=0; render(); }
  else if(b.dataset.a==='auto'){ sites().forEach((_,i)=>st.placed[st.key].add(i)); render(); }
  else if(b.dataset.a==='touch'){ const from=st.r, to=S[st.key].rT; view.tweens.push({dur:600,step:e2=>{ st.r=from+(to-from)*e2; const rs=$('rS'); if(rs) rs.value=st.r; updPack(); }}); }
  else if(b.dataset.q!==undefined){ handleAnswer(+b.dataset.q,b.dataset.o); }
  else if(b.dataset.a==='rcpCmp'){ st.rcpCmp=!st.rcpCmp; rebuildScene(); panel(); }
  else if(b.dataset.a==='rcpBZ'){ st.rcpBZ=!st.rcpBZ; rebuildScene(); panel(); }
  else if(b.dataset.a==='rcpSwap'){ const p=RCP_INFO[st.key].partner; if(p!==st.key){ st.key=p; st.rcpSel=null; st.piece=null; render(); } }
  else if(b.dataset.a==='xauto'){ toggleXrdAuto(); }
  else if(b.dataset.a==='xlam'){
    const lm=+b.dataset.v;
    if(lm===st.xrdLam) return;
    st.xrdLam=lm; st.xrdAuto=false; st.xrdSeen.clear();
    wave3.setLam(lm);
    xrdStep();
    panel();
  }
  else if(b.dataset.a==='xreset'){ resetXrd(); wave3.setTheta(st.xrdTheta,true); render(); }
  else if(b.dataset.a==='wplay'){ wave3.togglePlay(); }
  else if(b.dataset.a==='wreset'){ wave3.reset(); }
  else if(b.dataset.a==='wmode'){ wave3.toggleMode(); }
  else if(b.dataset.a==='w3d'){
    st.wave3d=b.dataset.v==='1';
    ui.tab=st.wave3d?'xrd':'wave';
    if(!st.wave3d && hasChart(st.mode)) ui.chart=true;
    render();
  }
  else if(b.dataset.xp!==undefined){ const p=xrdPeaks(st.key,st.xrdLam).find(z=>z.id===b.dataset.xp); if(p){ st.xrdTheta=Math.min(XRD_TMAX,Math.max(XRD_TMIN,p.th)); st.xrdAuto=false; xrdStep(); } }
  else if(b.dataset.sa!==undefined){ st.supAxis=b.dataset.sa; super3d.highlight(st.supSel,st.supAxis,st.supLay); panel(); }
  else if(b.dataset.sl!==undefined){ st.supLay=+b.dataset.sl; super3d.highlight(st.supSel,st.supAxis,st.supLay); panel(); }
  else if(b.dataset.a==='phbr'){ st.ph.b=+b.dataset.v; phonon3d.refresh(st.ph); updPhUI(); }
  else if(b.dataset.a==='phplay'){ st.ph.playing=!st.ph.playing; updPhUI(); }
  else if(b.dataset.a==='phreset'){ resetPh(); phonon3d.refresh(st.ph); panel(); }
  else if(b.dataset.a==='cstart'){ startContest(st.contest.target); }
  else if(b.dataset.a==='cclear'){ st.contest.target=null; panel(); }
  else if(b.dataset.a==='cagain'){ startContest(null); }
  else if(b.dataset.a==='cidle'){ const c2=st.contest; c2.on=false; c2.phase='idle'; c2.beat=null; render(); }
  else if(b.dataset.a==='ccopy'){ const inp=$('cShareIn'); if(inp) copyText(inp.value); }
  else if(b.id==='langBtn'){ st.lang=st.lang==='fa'?'en':'fa'; localStorage.cw_lang=st.lang; applyLang(); wave3.setLang(st.lang); render(false); }
  else if(b.id==='themeBtn'){ st.theme=st.theme==='light'?'dark':'light'; localStorage.cw_theme=st.theme; applyTheme(); render(); }
});

/* chart drag + resize + challenge links */
const xc=$('xrdChart');
let xdrag=false;
xc.addEventListener('pointerdown',e=>{
  if(st.mode!==8||xdrag||e.isPrimary===false) return;
  xdrag=true; try{ xc.setPointerCapture(e.pointerId); }catch(_){}
  st.xrdAuto=false;
  const th=xrdThetaAt(xc,e.clientX); if(th!==null){ st.xrdTheta=th; xrdStep(); }
});
xc.addEventListener('pointermove',e=>{
  if(!xdrag||st.mode!==8) return;
  const th=xrdThetaAt(xc,e.clientX); if(th!==null){ st.xrdTheta=th; xrdStep(); }
});
const xend=()=>{ xdrag=false; };
xc.addEventListener('pointerup',xend); xc.addEventListener('pointercancel',xend);

/* R(θ) chart: same angle mapping as the wave chart's own x axis */
const wcv=$('waveChart');
let wdrag=false;
function waveThetaAt(canvas,clientX){
  const W=canvas.clientWidth, small=W<300, lm=small?24:30, rm=7, w=W-lm-rm;
  if(w<=0) return null;
  const r=canvas.getBoundingClientRect();
  const f=Math.min(1,Math.max(0,(clientX-r.left-lm)/w));
  return XRD_TMIN+f*(XRD_TMAX-XRD_TMIN);
}
wcv.addEventListener('pointerdown',e=>{
  if(st.mode!==8||st.wave3d||wdrag||e.isPrimary===false) return;
  wdrag=true; try{ wcv.setPointerCapture(e.pointerId); }catch(_){}
  st.xrdAuto=false;
  const th=waveThetaAt(wcv,e.clientX); if(th!==null){ st.xrdTheta=th; xrdStep(); }
});
wcv.addEventListener('pointermove',e=>{
  if(!wdrag||st.mode!==8||st.wave3d) return;
  const th=waveThetaAt(wcv,e.clientX); if(th!==null){ st.xrdTheta=th; xrdStep(); }
});
const wend=()=>{ wdrag=false; };
wcv.addEventListener('pointerup',wend); wcv.addEventListener('pointercancel',wend);

/* phonon dispersion: dragging picks q along the path and the nearest branch */
const pc=$('phChart');
let pdrag=false;
function phAt(e){
  if(st.mode!==11) return;
  const p=phononPick(phononModel(st.key), pc, e.clientX, e.clientY);
  if(!p) return;
  st.ph.x=p.x; st.ph.b=p.b;
  phonon3d.refresh(st.ph);
  updPhUI();
}
pc.addEventListener('pointerdown',e=>{
  if(st.mode!==11||pdrag||e.isPrimary===false) return;
  pdrag=true; try{ pc.setPointerCapture(e.pointerId); }catch(_){}
  phAt(e);
});
pc.addEventListener('pointermove',e=>{ if(pdrag) phAt(e); });
const pendP=()=>{ pdrag=false; };
pc.addEventListener('pointerup',pendP); pc.addEventListener('pointercancel',pendP);
pc.addEventListener('keydown',e=>{
  if(st.mode!==11) return;
  const model=phononModel(st.key);
  let idx=phononSample(model, st.ph.x), b=st.ph.b, ok=true;
  if(e.key==='ArrowLeft') idx=Math.max(0, idx-2);
  else if(e.key==='ArrowRight') idx=Math.min(model.samples.length-1, idx+2);
  else if(e.key==='ArrowUp') b=(b+1)%3;
  else if(e.key==='ArrowDown') b=(b+2)%3;
  else ok=false;
  if(!ok) return;
  e.preventDefault();
  st.ph.x=model.samples[idx].x; st.ph.b=b;
  phonon3d.refresh(st.ph);
  updPhUI();
});

window.addEventListener('resize',()=>{
  if(isNarrow()&&ui.panel&&ui.chart) ui.chart=false;
  syncUI(); redrawCharts();
});
if(window.ResizeObserver){
  new ResizeObserver(()=>{ if(ui.chart && !$('chartSheet').hidden) redrawCharts(); }).observe($('chartBody'));
}
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape') return;
  if(!ui.menu&&!ui.panel&&!ui.chart) return;
  ui.menu=ui.panel=ui.chart=false; syncUI();
});

view.tick.push(now=>{
  if(st.mode!==11) return;
  phonon3d.tick(now, st.ph);
});
view.tick.push(now=>{
  if(st.mode!==8||!st.xrdAuto) return;
  const slow=!st.wave3d;
  const iv=slow?2300:28, dth=slow?2:.32;
  if(now-st.xrdLast<iv) return;
  st.xrdLast=now;
  st.xrdTheta=Math.min(XRD_TMAX,st.xrdTheta+dth);
  if(st.xrdTheta>=XRD_TMAX-1e-6) st.xrdAuto=false;
  xrdStep();
});
view.tick.push(()=>{
  if(st.mode!==10) return;
  const ct=st.contest; if(!ct.on) return;
  const left=Math.max(0,(ct.endAt-performance.now())/1000);
  if(left<=0){ ct.left=0; updContestHud(); finishContest(); return; }
  if(Math.abs(left-ct.left)>=.25||Math.ceil(left)!==Math.ceil(ct.left)){ ct.left=left; updContestHud(); }
});

function applyLang(){ const h=document.documentElement; h.lang=st.lang; h.dir=st.lang==='fa'?'rtl':'ltr'; document.title=st.lang==='fa'?'کارگاه بلور · Crystal Workshop':'Crystal Workshop · کارگاه بلور'; }
function applyTheme(){ document.documentElement.dataset.theme=st.theme; setPalette(getComputedStyle(document.documentElement)); }
function render(rebuild=true){ header(); if(rebuild) scene3d(); panel(); syncUI(); redrawCharts(); }

applyLang(); applyTheme();
const ch=readChallenge();
if(ch){ st.mode=10; st.key=ch.key; st.contest.target=ch.target; startContest(ch.target); }
else render();
window.addEventListener('hashchange',()=>{ const c2=readChallenge(); if(c2){ st.mode=10; st.key=c2.key; st.contest.target=c2.target; startContest(c2.target); } });


