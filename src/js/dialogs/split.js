/* ========================= SPLIT A SCREEN BETWEEN PROCESSORS ========================= */
let splitIdx=null;
/* columns c0..c1 of a screen as a screen of its own, keeping tiles, cutouts, runs, circuits and curve joints */
function colSlice(s,c0,c1){
  const q=JSON.parse(JSON.stringify(s));
  q.cols=c1-c0;
  const keep=t=>{ const c=+t.split(':')[1]; return c>=c0&&c<c1; };
  const rk=t=>{ const [r,c]=t.split(':'); return r+':'+(+c-c0); };
  q.off=(q.off||[]).filter(keep).map(rk);
  q.circuits.forEach(ch=>ch.tiles=ch.tiles.filter(keep).map(rk));
  q.runs.forEach(ch=>ch.tiles=ch.tiles.filter(keep).map(rk));
  if(Array.isArray(q.joints)) q.joints=q.joints.slice(c0,Math.max(c0,c1-1));   /* joint k sits between columns k and k+1 */
  return q;
}
function openSplit(i){
  closeMenus(); closeScreenMenu();
  const s=S.screens[i!=null?i:cur]; if(!s) return;
  if(s.cols<2){ setStatus('A screen needs at least 2 columns to split'); return; }
  splitIdx=S.screens.indexOf(s);
  const u=unitOf(s), g=id=>document.getElementById(id);
  g('spTitle').textContent=`Split ${(s.name||'Screen').trim()}`;
  g('spCol').max=s.cols-1; g('spCol').value=Math.floor(s.cols/2);
  const idle=units().filter(x=>x!==u&&!S.screens.some(q=>unitOf(q)===x));
  g('spUnit').innerHTML=`<option value="__new">New ${escp(u?unitProc(u).model:'processor')}</option>`
    +units().map(x=>`<option value="${x.id}">${escp(unitLabel(x))}${x===u?' (same as the left side)':''}</option>`).join('');
  g('spUnit').value=idle.length?idle[0].id:'__new';
  g('spRenum').checked=true;
  splitPreview(); g('splitModal').classList.remove('hide');
}
function splitPreview(){
  const s=S.screens[splitIdx], g=id=>document.getElementById(id); if(!s) return;
  const k=Math.max(1,Math.min(s.cols-1,+g('spCol').value||1)), u=unitOf(s), v=g('spUnit').value;
  const p=panelById(s.panelId), w=n=>p?`${n*p.pw} × ${s.rows*p.ph} px`:`${n} columns`, nm=escp((s.name||'Screen').trim());
  const right=v==='__new'?`a new ${u?unitProc(u).model:'processor'}`:unitLabel(units().find(x=>x.id===v));
  g('spPrev').innerHTML=`<div><b>${nm} A</b> · columns 1–${k} · ${w(k)} · ${escp(unitLabel(u))}</div>
    <div><b>${nm} B</b> · columns ${k+1}–${s.cols} · ${w(s.cols-k)} · ${escp(right)}</div>`;
  g('spRenumRow').style.display=(u&&v===u.id)?'none':'';
}
/* move a screen's runs down to the lowest ports free on its processor card, in order */
function renumberRuns(s){
  const u=unitOf(s), c=cardOf(s), taken=new Set();
  S.screens.filter(x=>x!==s&&unitOf(x)===u&&cardOf(x)===c).forEach(x=>x.runs.forEach((r,i)=>{ if(runInUse(x,r)) taken.add(i); }));
  const used=s.runs.map((r,i)=>runInUse(s,r)?i:-1).filter(i=>i>=0);
  const to=[...Array(SLOTS).keys()].filter(i=>!taken.has(i)).slice(0,used.length);
  if(to.length<used.length) return;
  const snap=used.map(i=>s.runs[i].tiles.slice()), map={};
  used.forEach((i,n)=>{ map[s.runs[i].id]=s.runs[to[n]].id; });
  used.forEach(i=>{ s.runs[i].tiles=[]; });
  used.forEach((i,n)=>{ s.runs[to[n]].tiles=snap[n]; });
  const bk=bkOf(s), P={}; Object.entries(bk.pairs||{}).forEach(([a,b])=>{ P[map[a]||a]=map[b]||b; }); bk.pairs=P;
  if(s.portMap){ const M={}; Object.entries(s.portMap).forEach(([a,v])=>{ M[map[a]||a]=v; }); s.portMap=M; }
}
function doSplit(){
  const s=S.screens[splitIdx], g=id=>document.getElementById(id); if(!s) return;
  const k=Math.max(1,Math.min(s.cols-1,+g('spCol').value||1)), u=unitOf(s), v=g('spUnit').value, base=(s.name||'Screen').trim();
  pushUndo('split screen');
  const A=colSlice(s,0,k), B=colSlice(s,k,s.cols);
  A.name=base+' A'; B.name=base+' B'; B.id=uid('s');
  B.x=A.x+sbox(A).w; B.y=A.y;
  S.screens.splice(splitIdx,1,A,B); delete pmOf().pos[s.id];
  const tgt=v==='__new'?addUnit(u?u.procId:'none'):units().find(x=>x.id===v);
  if(tgt&&tgt!==u){ B.procRef=tgt.id; B.procId=tgt.procId; delete B.card; }
  if(tgt!==u&&g('spRenum').checked) renumberRuns(B);
  pmFixPorts();                                    /* nothing may share a port on one card */
  normalize(); cur=S.screens.indexOf(A);
  closeMask('splitModal'); renderTabs(); syncForm(); renderSlots(); renderSide(); fitView(); save();
  setStatus(`Split into ${A.name} (${A.cols} columns, ${unitLabel(unitOf(A))}) and ${B.name} (${B.cols} columns, ${unitLabel(unitOf(B))}) · ${MODK}Z to undo`);
}
