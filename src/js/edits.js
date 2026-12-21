/* ========================= EDITS ========================= */
const MAXGRID=200;                            /* cabinets a side: plenty for any wall, and the canvas stays quick */
function setScreen(f,v){
  const s=sc(); if(!s) return;
  if(f==='rows'||f==='cols'){
    if(!(v>=1)) return;                       /* ignore blank / mid-typing values */
    v=Math.min(MAXGRID,Math.floor(v));
    if(v===s[f]) return;
    pushUndo('grid size');
    s[f]=v;                                   /* chains keep their tiles — see LT() */
    const parked=[...s.circuits,...s.runs].reduce((n,ch)=>n+ch.tiles.filter(t=>!isLive(s,t)).length,0);
    setStatus(parked?`Grid ${s.cols}×${s.rows} — ${parked} mapped tile${parked===1?'':'s'} parked outside the grid`
                    :`Grid ${s.cols}×${s.rows}`);
    syncForm(); redraw(); renderSide(); renderSlots(); save();
    return;
  }
  if(f==='yaw'||f==='depth'){              /* plan geometry: blank means 0, one undo per burst of typing */
    v=+v||0; const lim={yaw:180}[f];
    if(lim) v=Math.max(-lim,Math.min(lim,v));
    if(f==='depth') v=Math.round(v*304.8);
    if(v===(+s[f]||0)) return;
    if(Date.now()-geoAt>800||geoKey!==s.id+f) pushUndo('screen geometry'); geoAt=Date.now(); geoKey=s.id+f;
    s[f]=v; renderSide(); syncGeo(); save(); return;
  }
  s[f]=v;
  if(f==='name'){ renderTabs(); if(focusIdx!=null) document.getElementById('focusName').textContent=v; }
  syncForm(); redraw(); renderSide(); renderSlots(); save();
}
let geoAt=0, geoKey='';
function syncGeo(){
  const s=sc(), el=document.getElementById('scGeo'); if(!el) return;
  el.textContent=s&&panelById(s.panelId)&&bent(s)?`${ftR(geo(s).chord)} wide in plan · ${curveText(s)}`:'';
}
function setOpt(f,v){
  if((f==='volts'||f==='breaker')&&!(v>0)) return;   /* blank or zero while typing: keep the last good value */
  const cap=f==='bits'||f==='hz'||f==='rcv';
  if(cap&&S.opt[f]!==v) pushUndo('port capacity');
  S.opt[f]=v;
  /* a new colour depth or frame rate changes what a port holds: rebuild the runs the app drew itself
     that no longer fit, and leave hand-drawn runs for Checks to flag */
  const redo=cap?S.screens.filter(s=>s.auto&&s.auto.data&&used(s,'data').some(ch=>runCalc(s,ch).pct>100)):[];
  redo.forEach(s=>{ s.runs.forEach(ch=>ch.tiles=[]); dataBuild(s); });
  syncForm(); redraw(); renderSlots(); renderSide(); save();
  if(redo.length) setStatus(`Data rebuilt on ${redo.map(scName).join(', ')} to fit ${capTag()} ports · ${MODK}Z to undo`,'info');
}
function setScreenUnit(id){ pushUndo('processor assignment'); sc().procRef=id; sc().card=freeCard(unitOf(sc()),sc()); syncForm(); renderSlots(); renderSide(); redraw(); save(); }
/* which output card of a modular processor this screen's runs come off */
function setScreenCard(c){
  const s=sc(), u=unitOf(s); pushUndo('output card'); s.card=c;
  const clash=s.runs.some((r,i)=>runInUse(s,r)&&portOwner(u,i,s)), note=clash?movePorts(s):'';   /* shift onto that card's free ports */
  syncForm(); renderSlots(); renderSide(); redraw(); save();
  setStatus(`Feeds from card ${cardOf(s)}`+note);
}
function setUnitCards(id,f,v){
  const u=units().find(x=>x.id===id); if(!u) return;
  pushUndo('output cards'); u[f]=v;
  if(f==='cards') S.screens.forEach(x=>{ if(unitOf(x)===u&&(x.card|0)>v){ x.card=freeCard(u,x); movePorts(x); } });   /* off a card that was pulled */
  syncForm(); renderSlots(); renderSide(); redraw(); save();
}
function newUnit(){
  pushUndo('add processor');
  const cur0=unitOf(sc()), u=addUnit(cur0?cur0.procId:'none');
  sc().procRef=u.id;
  syncForm(); renderSlots(); renderSide(); redraw(); save();
  setStatus('Added '+unitLabel(u)+' — this screen now feeds from it');
}
function delUnit(id){
  const U=units();
  if(U.length<2){ setStatus('Keep at least one processor'); return; }
  const u=U.find(x=>x.id===id); if(!u) return;
  const users=S.screens.filter(x=>unitOf(x)===u);
  if(users.length&&!confirm(`${unitLabel(u)} feeds ${users.length} screen${users.length===1?'':'s'}.\n\nDelete it and move them to ${unitLabel(U.find(x=>x!==u))}?`)) return;
  pushUndo('delete processor');
  const fallback=U.find(x=>x!==u);
  S.screens.forEach(x=>{ if(x.procRef===id) x.procRef=fallback.id; });
  S.procs=U.filter(x=>x.id!==id);
  S.procs.forEach(x=>{ if(x.bkUnit===id) x.bkUnit=''; });   /* nothing left to mirror onto */
  syncForm(); renderSlots(); renderSide(); redraw(); save();
}
function renameUnit(id,v){
  const u=units().find(x=>x.id===id); if(!u) return;
  u.name=v.trim(); u.custom=u.name?1:0;      /* keeps the name when the model changes */
  const sel=document.getElementById('scUnit');
  if(sel) Array.from(sel.options).forEach(o=>{ if(o.value===id) o.textContent=unitLabel(u); });
  renderSide(); redraw(); save();
}
function renderUnits(){
  const el=document.getElementById('unitList'); if(!el) return;
  const U=units(), curU=sc()&&unitOf(sc()), many=U.length>1;
  document.getElementById('unitCount').textContent=many?U.length:'';
  el.innerHTML=U.map(u=>{
    const L=unitLoad(u), pr=unitProc(u), none=pr.id==='none';
    const bad=L.over||L.capOver;
    const mine=S.screens.filter(x=>unitOf(x)===u).map(x=>x.name);
    const pct=L.ports?Math.min(100,L.used/L.ports*100):0;
    const notes=[];
    if(u.bkUnit) notes.push('mirrored on '+escp(unitLabel(units().find(x=>x.id===u.bkUnit))));
    if(isBkUnit(u)) notes.push('backup for '+escp(unitLabel(bkFor(u))));
    return `<div class="unit ${many&&u===curU?'on':''}" ${many?`onclick="setScreenUnit('${u.id}')"`:''}>
      <div class="u-top">
        <input class="u-nm" value="${escp(u.name||'')}" placeholder="${escp(none?'Processor':pr.model)}"
          title="Rename this processor" onclick="event.stopPropagation()"
          onkeydown="if(event.key==='Enter')this.blur()" oninput="renameUnit('${u.id}',this.value)" />
        ${L.ports?`<span class="u-ct ${bad?'bad':''}">${L.used}/${L.ports}</span>`:''}
        ${many?`<button class="u-x" onclick="event.stopPropagation();delUnit('${u.id}')" title="Remove">×</button>`:''}
      </div>
      <button class="u-model ${none?'need':''}" onclick="event.stopPropagation();pickUnitModel('${u.id}')">
        ${none?'Choose a model…':escp(pr.brand+' '+pr.model)+' · '+pr.ports+' ports'}
        <span>change</span></button>
      ${pr.ncards?`<div class="u-cards" onclick="event.stopPropagation()">
        <select title="Output cards fitted" onchange="setUnitCards('${u.id}','cards',+this.value)">
          ${Array.from({length:pr.maxCards},(_,k)=>`<option value="${k+1}" ${pr.ncards===k+1?'selected':''}>${k+1} output card${k?'s':''}</option>`).join('')}</select>
        <select title="Output card type" onchange="setUnitCards('${u.id}','cardType',this.value)">
          ${pr.cards.map(c=>`<option value="${c.id}" ${pr.cardName===c.n?'selected':''}>${escp(c.n)}</option>`).join('')}</select></div>`:''}
      ${L.ports?`<div class="u-trk"><div class="u-fil" style="width:${pct}%;background:${bad?'var(--bad)':'var(--ac)'}"></div></div>`:''}
      ${many?`<div class="u-sub">${escp(mine.length?'feeds '+mine.join(', '):'no screens yet')}</div>`:''}
      ${notes.length?`<div class="u-bk">${notes.join(' · ')}</div>`:''}
      ${L.over?'<div class="u-bad">More runs than this processor has ports</div>':''}
      ${L.capOver?`<div class="u-bad">${(L.px/1e6).toFixed(2)} M px is over this processor's ${(L.cap/1e6).toFixed(2)} M limit</div>`:''}
    </div>`;
  }).join('');
}
let libUnit=null;
function pickUnitModel(id){ libUnit=id; openLib('proc'); }
function setCab(f,v){
  if(typeof v==='number'&&!(v>0)&&f!=='cvtQty'&&f!=='fiberQty') return;   /* those two use blank for automatic */
  cabOf()[f]=v; syncForm(); renderSide(); save();
}
function setTheme(k){ S.opt.ui=k; applyTheme(k); syncForm(); redraw(); save(); }
function setBasis(v){ S.opt.useAvg=v.startsWith('avg'); S.opt.derate=v.endsWith('80'); redraw(); renderSide(); renderSlots(); save(); }

/* ---- header menus ---- */
function toggleMenu(id,e){
  if(e) e.stopPropagation();
  const m=document.getElementById(id), was=m.classList.contains('open');
  closeMenus(); if(!was) m.classList.add('open');
}
function closeMenus(){ document.querySelectorAll('.menu.open').forEach(m=>m.classList.remove('open')); }
document.addEventListener('click',e=>{ if(e.isTrusted&&!e.target.closest('.menu')) closeMenus(); });   /* a finished download's click must not shut a menu */
/* ---- settings ---- */
function openSettings(t){
  syncForm();
  document.getElementById('stModal').classList.remove('hide');
  stTab(t||'power');
}
function stTab(t){
  document.querySelectorAll('#stModal .stabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  document.querySelectorAll('#stModal .stpane').forEach(p=>p.style.display=p.dataset.p===t?'':'none');
}
/* ---- right panel follows the layer you are looking at ---- */
function syncRight(){
  const pw=opt().showPower!==false&&!opt().showData;
  const a=document.getElementById('rsPower'), b=document.getElementById('rsData');
  if(a) a.style.display=pw?'':'none';
  if(b) b.style.display=pw?'none':'';
}
function setLayers(which){
  const o=opt();
  o.showPower=which==='power'; o.showData=which==='data';
  syncForm(); renderSlots(); syncRight(); redraw(); save();
}
function setMode(m){
  mode=m; document.body.dataset.mode=m;
  document.querySelectorAll('#modeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  if(m==='power') setLayers('power');
  if(m==='data') setLayers('data');
  document.getElementById('chainBlock').style.display=(m==='power'||m==='data')?'block':'none';
  document.getElementById('curveBlock').style.display=m==='layout'?'block':'none';
  document.getElementById('chainTitle').textContent=m==='power'?'Pick a circuit':'Pick a port';
  const hints={
    arrange:'Drag screens to position them. Hold Alt to place freely.',
    layout:'Click a tile, or drag across a block, to switch tiles off for cutouts or missing panels. Drag again from an off tile to bring them back.',
    power:'Pick a circuit, then drag across tiles in the order they are cabled. Right-drag to erase. Number keys pick a circuit.',
    data:'Pick a port, then drag across tiles in the order they are cabled. Right-drag to erase. Number keys pick a port.'};
  document.getElementById('modeHint').textContent=hints[m];
  if(m==='layout') setTileTool(tileTool);
  document.getElementById('helper').textContent='⌘/Ctrl + scroll to zoom · double-click a screen to focus';
  syncForm(); renderSlots(); syncRight(); redraw();
}
/* keyboard selection, with a brief on-canvas confirmation */
function keyPick(i){
  if(!sc()) return;
  const before=active[mode];
  pickSlot(i);
  const s=sc(), ch=chains(s,mode)[i];
  const ok=active[mode]===i;
  let t=document.getElementById('keyToast');
  if(!t){ t=document.createElement('div'); t.id='keyToast'; cv.parentElement.appendChild(t); }
  if(ok){
    const n=LT(s,ch).length;
    t.innerHTML=`<span class="kt-bar" style="background:${ch.color}"></span><b>${escp(ch.name)}</b>`
      +`<span class="kt-sub">${n?n+' tile'+(n===1?'':'s'):'empty'}</span>`;
    t.className='on';
  } else {
    t.className=''; return;                       /* the message already says why */
  }
  clearTimeout(keyPick._t); keyPick._t=setTimeout(()=>t.className='',1100);
}
function pickSlot(i){
  const s=sc();
  if(mode==='data'){
    const owner=portOwner(unitOf(s),i,s);
    if(owner){ setStatus(`Port ${i+1} is in use on ${owner.name} — pick a free port, or move this screen to another processor`); return; }
  }
  if(mode==='data'&&isBackupRun(s,s.runs[i])){
    setStatus(s.runs[i].name+' is a backup port — it mirrors its primary automatically'); return;
  }
  active[mode]=i; renderSlots(); redraw();
}
function applyTile(t,remove){
  const s=sc();
  if(!panelById(s.panelId)) return;
  if(mode==='layout'){
    const i=s.off.indexOf(t);
    if(i>=0) s.off.splice(i,1); else s.off.push(t);
    redraw(); renderSide(); renderSlots(); save(); return;
  }
  if(mode==='arrange') return;
  const ch=chains(s,mode)[active[mode]]; if(!ch) return;
  if(s.auto) s.auto[mode]=0;                      /* drawn by hand now: Fix all leaves it alone */
  if(remove){
    let hit=false;
    chains(s,mode).forEach(o=>{ const i=o.tiles.indexOf(t); if(i>=0){ o.tiles.splice(i,1); hit=true; } });
    if(hit){ redraw(); renderSide(); renderSlots(); save(); }
    return;
  }
  const[r,c]=t.split(':').map(Number);
  if(isOff(s,r,c)) return;
  chains(s,mode).forEach(o=>{ if(o!==ch){ const i=o.tiles.indexOf(t); if(i>=0) o.tiles.splice(i,1); } });
  if(!ch.tiles.includes(t)){ ch.tiles.push(t); redraw(); renderSide(); renderSlots(); save(); }
}
function autoChain(){
  if(mode!=='power'&&mode!=='data') return;
  if(!panelById(sc().panelId)){ setStatus('Pick an LED panel first'); return; }
  pushUndo(mode==='power'?'auto-build circuits':'auto-build data runs');
  const s=sc();
  if(mode==='data') return autoData(s);
  const typed=Math.floor(+document.getElementById('aoLen').value)||0;
  const k=powerBuild(s,document.getElementById('aoDir').value,typed), {seq,len,need,n,max}=k;
  if(!seq) setStatus('No tiles to map');
  else if(seq>len*k.avail) setStatus(`Needs ${need} circuits, only ${k.avail} available — ${seq-len*k.avail} tiles left without power. Use a bigger breaker or split the screen`,'bad');
  else setStatus(`${n} circuit${n===1?'':'s'}, ${seq%len?'up to ':''}${len} tile${len===1?'':'s'} each`
    +(typed&&max&&typed>max?` — over the breaker, which carries ${max}`:''),typed&&max&&typed>max?'bad':'ok');
  active.power=0;
  syncForm(); renderSlots(); redraw(); renderSide(); save();
}
/* power circuits snake up and down the columns (or along the rows) from bottom left; a blank
   length fills each breaker and shares the tiles out evenly so no circuit runs hotter than the rest */
function powerBuild(s,dir,typed){
  const rows=[...Array(s.rows).keys()], cols=[...Array(s.cols).keys()], rb=[...rows].reverse();
  const seq=[];
  if(dir==='col') cols.forEach((c,i)=>{ (i%2?rows:rb).forEach(r=>{ if(!isOff(s,r,c)) seq.push(key(r,c)); }); });
  else rb.forEach((r,i)=>{ (i%2?[...cols].reverse():cols).forEach(c=>{ if(!isOff(s,r,c)) seq.push(key(r,c)); }); });
  const list=s.circuits, max=tilesPerCircuit(s);
  list.forEach(ch=>ch.tiles=[]);
  const need=Math.ceil(seq.length/(typed||max||8));
  const len=typed||Math.ceil(seq.length/Math.max(1,need));
  let n=0;
  for(let i=0;i<seq.length&&n<list.length;i+=len,n++) list[n].tiles=seq.slice(i,i+len);
  s.auto=Object.assign(s.auto||{},{power:1});      /* machine-made: Fix all may rebuild it */
  return {seq:seq.length,len,need,n,max,avail:list.length};
}
/* Data runs are mapped the way an LED tech would: every run is a block of whole lines
   (columns for a top or bottom feed, rows for a side feed) snaking out from the feed edge, so
   every home run starts on that one edge. Lines per run are as many as a port carries, then
   balanced so the runs come out as even as possible (3,3,2,2 columns, never 3,3,3,1).
   Side feeds number from the bottom row up; top and bottom feeds from left to right.
   A line longer than a port splits the wall into bands; each band's runs start along its
   edge nearest the feed. */
function dataLayout(s,feed,cap,nb){
  const vert=feed==='top'||feed==='bottom', D=vert?s.rows:s.cols, A=vert?s.cols:s.rows;
  const flip=feed==='bottom'||feed==='right';
  const at=(d,a)=>{ const dd=flip?D-1-d:d; return vert?[dd,a]:[A-1-a,dd]; };
  const live=(d,a)=>{ const[r,c]=at(d,a); return !isOff(s,r,c); };
  const line=(a,ds,back)=>(back?[...ds].reverse():ds).filter(d=>live(d,a)).map(d=>key(...at(d,a)));
  const runs=[];
  for(let b=0,d0=0;b<nb;b++){
    const h=Math.floor(D/nb)+(b<D%nb?1:0), ds=[...Array(h).keys()].map(i=>d0+i); d0+=h;
    const ls=[...Array(A).keys()].map(a=>({a,n:ds.filter(d=>live(d,a)).length})).filter(x=>x.n);
    splitEven(ls.map(x=>x.n),cap).forEach(g=>runs.push(g.flatMap((i,j)=>line(ls[i].a,ds,j%2))));
  }
  const n=runs.map(r=>r.length);
  return {feed,nb,runs,lo:Math.min(...n),hi:Math.max(...n)};
}
/* Cut a row of line sizes into the fewest consecutive groups that fit cap, then pick the cut
   with the most even group sizes (least sum of squares), bigger groups first on a tie */
function splitEven(w,cap){
  const m=w.length, P=[0]; w.forEach(x=>P.push(P[P.length-1]+x));
  let g=0; for(let i=0,t=0;i<m;i++){ if(!g||t+w[i]>cap){ g++; t=0; } t+=w[i]; }
  const f=[[0,...Array(m).fill(Infinity)]], pick=[[]];
  for(let k=1;k<=g;k++){
    f[k]=Array(m+1).fill(Infinity); pick[k]=[];
    for(let i=1;i<=m;i++) for(let j=i-1;j>=0&&P[i]-P[j]<=cap;j--){
      const v=f[k-1][j]+(P[i]-P[j])**2;
      if(v<f[k][i]){ f[k][i]=v; pick[k][i]=j; }
    }
  }
  const out=[];
  for(let k=g,i=m;k>0;k--){ const j=pick[k][i]; out.unshift([...Array(i-j).keys()].map(x=>j+x)); i=j; }
  return out;
}
/* Auto tries each edge, bottom first, and keeps the fewest ports, then the most even runs.
   Bands only win when they save real ports (over 10%, at least 2), since one clean feed edge
   is worth a spare port */
const FEEDS=['bottom','left','right','top'];
/* tiles per port come from the processor, or from a standard 1 Gb port (650k px at 8-bit)
   until a processor model is picked */
const STD_PORT=650000;
const portPx=s=>portCap(procOf(s))||Math.round(STD_PORT*bitFactor());
const tilesPerPort=s=>{ const p=panelById(s.panelId); return p?Math.floor(portPx(s)/(p.pw*p.ph)):0; };
function bestData(s,cap){
  const want=s.feed||'auto';
  let best=null;
  (want==='auto'?FEEDS:[want]).forEach(f=>{
    const D=(f==='top'||f==='bottom')?s.rows:s.cols, nb0=Math.ceil(D/cap);
    for(let nb=nb0;nb<=Math.min(D,nb0+2);nb++){
      const L=dataLayout(s,f,cap,nb);
      L.cost=L.runs.length+(nb-1)*Math.max(2,Math.ceil(L.runs.length/10));
      if(!best||L.cost<best.cost||(L.cost===best.cost&&
        (L.nb<best.nb||(L.nb===best.nb&&L.hi-L.lo<best.hi-best.lo)))) best=L;
    }
  });
  return best;
}
/* map one screen's data runs onto the free ports of its processor (or card) */
function dataBuild(s){
  const cap=tilesPerPort(s); if(!cap) return null;
  const L=bestData(s,cap), u=unitOf(s);
  s.runs.forEach(ch=>ch.tiles=[]);
  const avail=s.runs.map((ch,i)=>({ch,i})).filter(x=>!(isBackupRun(s,x.ch)||portOwner(u,x.i,s)));
  L.runs.forEach((t,n)=>{ if(avail[n]) avail[n].ch.tiles=t; });
  s.auto=Object.assign(s.auto||{},{data:1});
  return {L,cap,avail};
}
function autoData(s){
  const p=panelById(s.panelId), k=dataBuild(s);
  if(!k){ setStatus('One '+p.model+' is more than a port can carry at '+capTag()); return; }
  const {L,cap,avail}=k, runs=L.runs;
  if(!runs.length){ setStatus('No tiles to map'); return; }
  const side={left:'down the left side',right:'down the right side',top:'along the top',bottom:'along the bottom'}[L.feed];
  const size=L.lo===L.hi?`${L.hi} tiles each`:`${L.lo}–${L.hi} tiles each`;
  const extra=runs.length-Math.ceil(tileCount(s)/cap);
  if(runs.length>avail.length) setStatus(`Needs ${runs.length} ports, only ${avail.length} free — open Processors to move this screen or split it`);
  else setStatus(`${runs.length} data run${runs.length===1?'':'s'}, ${size} (port holds ${cap}), home runs ${side}`
    +(L.nb>1?` in ${L.nb} bands`:'')
    +(extra>0?` · ${extra} port${extra===1?'':'s'} over the bare minimum so every run starts on the edge`:'')
    +(portCap(procOf(s))?'':' — standard 650k port assumed, pick a processor for its exact capacity'));
  active.data=avail.length?avail[0].i:0;
  syncForm(); renderSlots(); redraw(); renderSide(); save();
}
/* tiles one breaker carries on the project's power basis */
function tilesPerCircuit(s){
  const p=panelById(s.panelId), o=opt(), w=p?(o.useAvg?p.wavg:p.wmax):0;
  return w>0?Math.max(1,Math.floor((o.breaker||20)*(o.derate?0.8:1)*(o.volts||120)/w)):0;
}
function tidyChains(){ S.screens.forEach(hardPrune); }
function clearAllMapping(){
  if(needScreen()) return;
  const s=sc();
  if(!confirm(`Clear every power circuit, data run and backup pair on ${s.name||'this screen'}?\n\nIts tile layout, panel and processor are kept. This can be undone.`)) return;
  pushUndo('clear mapping');
  s.circuits.forEach(ch=>ch.tiles=[]);
  s.runs.forEach(ch=>ch.tiles=[]);
  s.backup={mode:'none',pairs:{},procId:''};
  active={power:0,data:0};
  syncForm(); renderSlots(); renderSide(); redraw(); save();
  setStatus('Mapping cleared on '+(s.name||'this screen'));
}
function clearChains(){ pushUndo('clear '+(mode==='power'?'circuits':'data runs')); chains(sc(),mode).forEach(ch=>ch.tiles=[]); renderSlots(); redraw(); renderSide(); save(); }

