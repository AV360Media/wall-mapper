/* ========================= CHECKS + MAP ALL ========================= */
/* One list of everything that would stop the show going out, kept live in the header.
   Fix all only ever builds mapping where there is none and moves screens between
   processors and cards; it never redraws a run or circuit somebody laid by hand. */
const scName=s=>(s.name||'Screen').trim();
function checks(){
  const out=[];
  S.screens.forEach((s,i)=>{
    const nm=escp(scName(s));
    if(!panelById(s.panelId)){ out.push({lvl:'bad',t:`${nm} has no LED panel`,d:'Pick one in the Screen section.',go:[i,'layout']}); return; }
    const t=totals(s); if(!t.tiles) return;
    const noP=!used(s,'power').length, noD=!used(s,'data').length;
    if(noP&&noD) out.push({lvl:'bad',auto:1,t:`${nm} has no power or data mapped`,d:`${t.tiles} tiles. Fix all builds the circuits and runs for you.`});
    else if(noP) out.push({lvl:'bad',auto:1,t:`${nm} has no power mapped`,d:`${t.tiles} tiles. Fix all builds the circuits for you.`});
    else if(t.noPwr) out.push(s.auto&&s.auto.power
      ?{lvl:'bad',auto:1,t:`${t.noPwr} tile${t.noPwr===1?'':'s'} on ${nm} ${t.noPwr===1?'has':'have'} no power`,d:'The screen ran out of circuits. Fix all rebuilds them.'}
      :{lvl:'bad',t:`${t.noPwr} tile${t.noPwr===1?'':'s'} on ${nm} ${t.noPwr===1?'has':'have'} no power`,d:'Finish the circuits by hand, or clear them and let Fix all rebuild.',go:[i,'power']});
    const hot=used(s,'power').filter(ch=>circuitCalc(s,ch).pct>=100);
    if(hot.length) out.push({lvl:'bad',t:`${hot.map(c=>escp(c.name)).join(', ')} on ${nm} ${hot.length===1?'is':'are'} over the breaker`,d:'Take tiles off, or use a bigger breaker in Settings.',go:[i,'power']});
    if(noD&&!noP) out.push({lvl:'bad',auto:1,t:`${nm} has no data mapped`,d:`${t.tiles} tiles. Fix all builds the runs for you.`});
    else if(!noD&&t.noDat) out.push(s.auto&&s.auto.data
      ?{lvl:'bad',auto:1,t:`${t.noDat} tile${t.noDat===1?'':'s'} on ${nm} ${t.noDat===1?'has':'have'} no data`,d:'The screen ran out of ports. Fix all splits it or moves it to a processor with room, and rebuilds the runs.'}
      :{lvl:'bad',t:`${t.noDat} tile${t.noDat===1?'':'s'} on ${nm} ${t.noDat===1?'has':'have'} no data`,d:'Finish the runs by hand, or clear them and let Fix all rebuild.',go:[i,'data']});
    const full=used(s,'data').filter(ch=>runCalc(s,ch).pct>100);
    if(full.length) out.push({lvl:'bad',t:`${full.map(c=>escp(c.name)).join(', ')} on ${nm} ${full.length===1?'carries':'carry'} more than a port holds`,d:'Take tiles off those runs.',go:[i,'data']});
  });
  pmAudit().forEach(a=>out.push(a.kind==='note'
    ? (/output card/.test(a.detail)?{lvl:'warn',t:escp(a.title),d:escp(a.detail),proc:1,auto:1}:{lvl:'warn',t:escp(a.title),d:escp(a.detail),pm:1})
    : {lvl:'bad',auto:1,t:escp(a.title),d:escp(a.detail)}));
  /* extra pre-load-in checks from the LED-ops work: [{level:'error'|'warn', screen, msg}] */
  if(typeof opsChecks==='function') try{ opsChecks().forEach(c=>{
    const i=c.screen==null?-1:typeof c.screen==='number'?c.screen:S.screens.findIndex(x=>x===c.screen||x.id===c.screen||x.name===c.screen);
    out.push({lvl:c.level==='error'?'bad':'warn',t:escp(c.msg),d:c.detail?escp(c.detail):(i>=0?escp(scName(S.screens[i])):''),go:i>=0?[i,c.mode||'data']:null});
  }); }catch(e){ console.error(e); }
  units().forEach(u=>{ if(unitProc(u).id==='none'&&S.screens.some(x=>unitOf(x)===u))
    out.push({lvl:'warn',t:`${escp(unitLabel(u))} has no model`,d:'Pick one so port and pixel limits can be checked.',unit:u.id}); });
  return out;
}
/* the header pill: green when there is nothing left to do */
let ckT=null;
function renderChecks(){
  clearTimeout(ckT);
  ckT=setTimeout(()=>{
    const el=document.getElementById('ckPill'); if(!el||!S) return;
    stepSync();
    if(!S.screens.length){ el.style.display='none'; return; }
    const L=checks(); el.style.display='';
    const bad=L.filter(c=>c.lvl==='bad').length;
    el.className='ckpill '+(bad?'bad':L.length?'warn':'ok');
    el.innerHTML=bad?`<i>!</i>${bad} to fix`:L.length?`<i>!</i>${L.length} to check`:'<i>✓</i>Ready';
    el.title=L.length?'See what still needs doing':'Every tile has power and data, and no processor is overloaded';
    if(!document.getElementById('ckModal').classList.contains('hide')) ckList();
    if(!document.getElementById('xhModal').classList.contains('hide')) xhReady();
    if(!document.getElementById('prModal').classList.contains('hide')&&!(document.activeElement||{}).matches?.('#prModal input')) renderProcs();
  },250);
}
function openChecks(){ if(needScreen()) return; closeMenus(); ckList(); document.getElementById('ckModal').classList.remove('hide'); }
function ckRow(c,k){
  const btn=c.go?`<button class="btn sm" onclick="ckGo(${k})">Show me</button>`
    :c.unit?`<button class="btn sm" onclick="closeMask('ckModal');pickUnitModel('${c.unit}')">Choose model</button>`
    :c.proc?`<button class="btn sm" onclick="closeMask('ckModal');openProcs()">Processors</button>`
    :c.pm?`<button class="btn sm" onclick="closeMask('ckModal');openPM()">Pixel map</button>`:'';
  return `<div class="ck ${c.lvl}"><i></i><div class="ck-t"><b>${c.t}</b><span>${c.d}</span></div>${btn}</div>`;
}
let ckLast=[];
function ckList(){
  const L=ckLast=checks(), auto=L.filter(c=>c.auto).length, g=id=>document.getElementById(id);
  g('ckBody').innerHTML=L.length?L.map(ckRow).join('')
    :'<div class="ck-ok"><b>✓ Ready for the show</b><span>Every tile has power and data, nothing is over a breaker or a port, and every processor has room.</span></div>';
  g('ckFix').style.display=auto?'':'none';
  g('ckFix').textContent=auto===L.length?'Fix all':`Fix ${auto} automatically`;
  g('ckNote').textContent=auto?`Fix all maps the screens that have nothing yet and spreads screens across processors and output cards so none is overloaded. ${MODK}Z undoes it.`:'';
}
function ckGo(k){
  const c=ckLast[k]; if(!c||!c.go) return;
  closeMask('ckModal'); closeMask('xhModal');
  selectScreen(c.go[0]); setMode(c.go[1]);
}
/* even a screen's load out over the output cards of its processor: biggest first, onto the
   first card that still takes it, so nobody has to work out which card has room */
function cardBalance(u){
  const pr=unitProc(u); if(!pr.ncards) return 0;
  const ss=S.screens.filter(x=>unitOf(x)===u&&panelById(x.panelId)), bins=Array.from({length:pr.ncards},()=>[]);
  let ok=true;
  for(let c=1;c<=pr.ncards;c++) if(!pmFitsOne(ss.filter(x=>cardOf(x)===c),u,c)) ok=false;
  if(ok) return 0;
  const load=b=>b.reduce((n,x)=>n+scrPx(x),0);
  ss.slice().sort((a,b)=>scrPx(b)-scrPx(a)).forEach(s=>{   /* the emptiest card that takes it, so the load and spare room even out */
    const fit=bins.map((b,k)=>k).filter(k=>pmFitsOne(bins[k].concat([s]),u,k+1));
    const pool=fit.length?fit:bins.map((b,k)=>k);
    bins[pool.reduce((m,k)=>load(bins[k])<load(bins[m])?k:m,pool[0])].push(s);
  });
  let moved=0;
  bins.forEach((b,k)=>b.forEach(s=>{ if(cardOf(s)!==k+1){ s.card=k+1; moved++; } }));
  return moved;
}
/* the whole show in one go: power, data, processors and cards */
function fixAll(){
  if(needScreen()) return;
  pushUndo('fix all');
  const mine=new Set(), r={pw:0,dt:0,proc:{split:0,added:0,moved:0},cards:0};
  const settle=()=>{
    units().forEach(u=>r.cards+=cardBalance(u));
    const f=pmApplyFixes(pmAudit().filter(i=>i.kind!=='note'));
    r.proc.split+=f.split; r.proc.added+=f.added; r.proc.moved+=f.moved;
    units().forEach(u=>r.cards+=cardBalance(u));
    pmFixPorts();
  };
  const was=new Map(S.screens.map(s=>[s.id,s.cols])), cut=s=>was.get(s.id)!==s.cols;
  const live=()=>S.screens.filter(s=>panelById(s.panelId)&&totals(s).tiles), au=(s,k)=>!!(s.auto&&s.auto[k]);
  settle();                                       /* split and spread on pixels first, so nothing gets cut mid-circuit or mid-run */
  /* build what is missing; rebuild what the app drew itself if it came up short or was cut */
  live().forEach(s=>{ if(!used(s,'power').length||(au(s,'power')&&(totals(s).noPwr||cut(s)))){ powerBuild(s,'col',0); r.pw++; } });
  const redo=live().filter(s=>!used(s,'data').length||(au(s,'data')&&(totals(s).noDat||cut(s))));
  redo.forEach(s=>s.runs.forEach(ch=>ch.tiles=[]));
  redo.forEach(s=>{ mine.add(s.id); dataBuild(s); }); r.dt=redo.length;
  settle();
  S.screens.forEach(s=>{ if(mine.has(s.id)&&totals(s).noDat) dataBuild(s); });   /* runs that found no free port before the spread */
  normalize(); cur=Math.min(cur,S.screens.length-1);
  renderTabs(); syncForm(); renderSlots(); renderSide(); redraw(); save();
  if(typeof pmOpen!=='undefined'&&pmOpen) pmSync();
  const b=[];
  if(r.pw) b.push(`powered ${r.pw} screen${r.pw===1?'':'s'}`);
  if(r.dt) b.push(`mapped data on ${r.dt}`);
  if(r.proc.split) b.push(`split ${r.proc.split} screen${r.proc.split===1?'':'s'} too big for one card or processor`);
  if(r.proc.added) b.push(`added ${r.proc.added} processor${r.proc.added===1?'':'s'}`);
  if(r.cards) b.push(`moved ${r.cards} screen${r.cards===1?'':'s'} to another output card`);
  const left=checks().length;
  setStatus((b.length?'Fixed: '+b.join(', '):'Nothing could be fixed automatically')
    +(left?` · ${left} left to do by hand`:'')+' · '+MODK+'Z to undo',left?'info':'ok');
  if(!document.getElementById('ckModal').classList.contains('hide')) ckList();
}
/* Map every screen from the Power or Data step, not just the one on screen */
function autoAll(){
  if(mode!=='power'&&mode!=='data') return;
  const ss=S.screens.filter(s=>panelById(s.panelId)&&totals(s).tiles); if(!ss.length) return;
  const mapped=ss.filter(s=>used(s,mode).length).length;
  if(mapped&&!confirm(`${mapped} screen${mapped===1?' already has':'s already have'} ${mode==='power'?'circuits':'data runs'}.\n\nRebuild ${mode==='power'?'power':'data'} on all ${ss.length} screens? ${MODK}Z undoes it.`)) return;
  pushUndo(mode==='power'?'auto-build all circuits':'auto-build all data runs');
  if(mode==='power'){
    const typed=Math.floor(+document.getElementById('aoLen').value)||0, dir=document.getElementById('aoDir').value;
    ss.forEach(s=>powerBuild(s,dir,typed));
  } else {
    ss.forEach(s=>s.runs.forEach(ch=>ch.tiles=[]));
    ss.forEach(s=>dataBuild(s));
  }
  syncForm(); renderSlots(); redraw(); renderSide(); save();
  const short=ss.filter(s=>mode==='power'?totals(s).noPwr:totals(s).noDat);
  setStatus(`${mode==='power'?'Circuits':'Data runs'} built on ${ss.length} screen${ss.length===1?'':'s'}`
    +(short.length?` · ${short.map(scName).join(', ')} ran out of ${mode==='power'?'circuits':'ports'}, see Checks`:''),short.length?'bad':'ok');
}
