/* ========================= RUN TOOLS ========================= */
/* Small fixes to one data run on site: turn it round, move it to another port, swap two
   ports, and give a run a name that shows beside its port. Any of these marks the screen's data as hand-made,
   so Fix all leaves it alone. */
function runTouched(s){ if(s.auto) s.auto.data=0; }
function renderRunTools(){
  const el=document.getElementById('runTools'); if(!el) return;
  const s=sc(); if(mode!=='data'||!s){ el.style.display='none'; return; }
  const i=active.data|0, ch=s.runs[i]; if(!ch){ el.style.display='none'; return; }
  const n=LT(s,ch).length, q=portOf(s,ch), u=unitOf(s), k=n?runCalc(s,ch):null;
  const upr=unitProc(u), cap=upr.cardPorts||upr.ports||SLOTS;
  const opts=s.runs.map((r,j)=>{
    if(j===i||j>=Math.min(SLOTS,cap)) return '';
    const own=portOwner(u,j,s); if(own) return '';
    const mine=runInUse(s,r);
    return `<option value="${j}">${escp(r.name)}${mine?` (swap, ${LT(s,r).length} tiles)`:' (free)'}</option>`;
  }).join('');
  const nm=portNameOf(s,ch);
  el.style.display='';
  el.innerHTML=`<div class="rt-h"><b>${escp(ch.name)}</b><span>${n?`${n} tiles · ${pxN(k.px)} of ${pxN(k.cap)} px${k.pct>100?' · over':''}`:'Free port'}</span></div>
    ${n?`<div class="trk"><div class="fil" style="width:${Math.min(100,k.pct)}%;background:${k.pct>100?'var(--bad)':k.pct>=80?'var(--warn)':'var(--ok)'}"></div></div>`:''}
    <div class="f"><label>Run name, shown beside the port</label><input id="rtName" value="${escp(nm)}" placeholder="${n?'e.g. SR truss':'Map tiles to this port first'}" ${n?'':'disabled'}
      onchange="setPortName(this.value)" maxlength="24" /></div>
    ${n?`<div class="g2">
      <button class="btn sm" onclick="reverseRun()" title="The last tile becomes the first, so the home run lands at the other end">Reverse run</button>
      <select class="btn sm" onchange="if(this.value!=='')moveRun(+this.value);this.value=''" title="Move this run's tiles to another port, or swap two ports">
        <option value="">Move to port…</option>${opts}</select></div>`:''}`;
}
function reverseRun(){
  const s=sc(), ch=s&&s.runs[active.data|0]; if(!ch||!ch.tiles.length) return;
  pushUndo('reverse run'); ch.tiles.reverse(); runTouched(s);
  redraw(); renderSlots(); renderSide(); save();
  setStatus(`${ch.name} now starts at the other end · ${MODK}Z to undo`);
}
/* swap runs i and j on a screen, keeping backup pairs and hand-set ports with their tiles */
function swapRuns(s,i,j){
  const a=s.runs[i], b=s.runs[j]; [a.tiles,b.tiles]=[b.tiles,a.tiles]; [a.pname,b.pname]=[b.pname,a.pname];
  if(!a.pname) delete a.pname; if(!b.pname) delete b.pname;
  const sw=x=>x===a.id?b.id:x===b.id?a.id:x, bk=bkOf(s), P={};
  Object.entries(bk.pairs||{}).forEach(([x,y])=>{ P[sw(x)]=sw(y); }); bk.pairs=P;
  if(s.portMap){ const M={}; Object.entries(s.portMap).forEach(([x,v])=>{ M[sw(x)]=v; }); s.portMap=M; }
}
function moveRun(j){
  const s=sc(), i=active.data|0; if(!s||!s.runs[j]||i===j) return;
  const swap=runInUse(s,s.runs[j]), from=s.runs[i].name, to=s.runs[j].name;
  pushUndo(swap?'swap ports':'move run');
  swapRuns(s,i,j); runTouched(s); active.data=j;
  redraw(); renderSlots(); renderSide(); save();
  setStatus((swap?`Swapped ${from} and ${to}`:`Moved ${from} to ${to}`)+` · ${MODK}Z to undo`);
}
function setPortName(v){
  const s=sc(), ch=s&&s.runs[active.data|0]; if(!ch) return;
  v=String(v||'').trim().slice(0,24); if((ch.pname||'')===v) return;
  pushUndo('port name'); if(v) ch.pname=v; else delete ch.pname;
  redraw(); renderSide(); save();
}
