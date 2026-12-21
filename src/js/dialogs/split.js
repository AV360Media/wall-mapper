/* ========================= SPLIT A SCREEN BETWEEN PROCESSORS ========================= */
/* A screen cut into parts keeps a note of where each part sat in the whole (s.grp), so the
   pixel map can lay the parts back edge to edge and content runs straight across the seams.
   Splitting a part again (rows after columns) gives blocks; Join puts them back together. */
let splitIdx=null, spDir='c';
/* rows r0..r1, columns c0..c1 of a screen as a screen of its own, keeping tiles, cutouts, runs,
   circuits and curve joints */
function gridSlice(s,r0,r1,c0,c1){
  const q=JSON.parse(JSON.stringify(s));
  q.rows=r1-r0; q.cols=c1-c0; delete q.grpNew;
  const keep=t=>{ const [r,c]=t.split(':').map(Number); return r>=r0&&r<r1&&c>=c0&&c<c1; };
  const rk=t=>{ const [r,c]=t.split(':').map(Number); return (r-r0)+':'+(c-c0); };
  q.off=(q.off||[]).filter(keep).map(rk);
  q.circuits.forEach(ch=>ch.tiles=ch.tiles.filter(keep).map(rk));
  q.runs.forEach(ch=>ch.tiles=ch.tiles.filter(keep).map(rk));
  if(Array.isArray(q.joints)) q.joints=q.joints.slice(c0,Math.max(c0,c1-1));   /* joint k sits between columns k and k+1 */
  const g=s.grp||(s.grpNew=s.grpNew||{id:uid('g'),name:(s.name||'Screen').trim(),r0:0,c0:0,R:s.rows,C:s.cols,joints:(s.joints||[]).slice()});   /* one group for every part of this cut */
  q.grp=Object.assign({},g,{r0:g.r0+r0,c0:g.c0+c0});
  return q;
}
const colSlice=(s,c0,c1)=>gridSlice(s,0,s.rows,c0,c1);
const spLetters='ABCDEFGHIJ';
/* where each cut falls: n even parts, or one cut at k when there are two */
function spCuts(s,dir,n,k){
  const D=dir==='r'?s.rows:s.cols; n=Math.max(2,Math.min(8,n|0||2,D));
  if(n===2&&k) return [0,Math.max(1,Math.min(D-1,k)),D];
  const per=D/n, at=[0]; for(let i=1;i<n;i++) at.push(Math.round(per*i)); at.push(D); return at;
}
function spParts(s,dir,at){
  const parts=[];
  for(let i=0;i<at.length-1;i++) parts.push(dir==='r'?gridSlice(s,at[i],at[i+1],0,s.cols):gridSlice(s,0,s.rows,at[i],at[i+1]));
  return parts;
}
/* the fewest parts that each fit one processor (or card), and which way to cut */
function spNeed(s){
  const pm=pmOf(), u=unitOf(s), c=cardOf(s), cap=pmCapPx(u,c), ports=pmCapPorts(u,c);
  const dir=(s.feed==='left'||s.feed==='right')?'r':'c';
  const why=[];
  const nP=Math.ceil(scrPx(s)/cap), nR=Math.ceil(scrRuns(s)/ports);
  const nO=dir==='c'?Math.ceil(scrW(s)/pm.outW):Math.ceil(scrH(s)/pm.outH);
  if(nP>1) why.push(`${fmtM(scrPx(s))} px and one ${c?'output card':unitProc(u).model||'processor'} takes ${fmtM(cap)}`);
  if(nR>1) why.push(`${scrRuns(s)} data runs and one ${c?'card':'processor'} has ${ports} ports`);
  if(nO>1) why.push(`one media server output is ${dir==='c'?pm.outW+' px wide':pm.outH+' px tall'}`);
  return {n:Math.min(Math.max(nP,nR,nO,1),dir==='r'?s.rows:s.cols),dir,why};
}
function openSplit(i){
  closeMenus(); closeScreenMenu();
  const s=S.screens[i!=null?i:cur]; if(!s) return;
  if(s.cols<2&&s.rows<2){ setStatus('A screen needs at least 2 columns or rows to split'); return; }
  splitIdx=S.screens.indexOf(s);
  const u=unitOf(s), g=id=>document.getElementById(id);
  g('spTitle').textContent=`Split ${scName(s)}`;
  const nd=spNeed(s);
  spDir=s.cols<2?'r':s.rows<2?'c':nd.n>1?nd.dir:'c';
  g('spN').value=Math.max(2,nd.n); g('spCol').value='';
  g('spUnit').innerHTML=`<option value="__new">A new ${escp(u?unitProc(u).model:'processor')} for each part</option>`
    +units().map(x=>`<option value="${x.id}">${escp(unitLabel(x))}${x===u?' (the same processor)':''}</option>`).join('');
  const idle=units().filter(x=>x!==u&&!S.screens.some(q=>unitOf(q)===x));
  g('spUnit').value=idle.length&&nd.n<=2?idle[0].id:'__new';
  g('spRenum').checked=true;
  g('spSug').textContent=nd.n>1?`Suggested: ${nd.n} parts, ${nd.dir==='r'?'stacked':'side by side'}, because ${nd.why.join(', and ')}.`:'';
  g('spJoin').style.display=s.grp&&S.screens.filter(x=>x.grp&&x.grp.id===s.grp.id).length>1?'':'none';
  splitDir(spDir); g('splitModal').classList.remove('hide');
}
function splitDir(d){
  const s=S.screens[splitIdx]; if(!s) return;
  if(d==='r'&&s.rows<2) d='c'; if(d==='c'&&s.cols<2) d='r';
  spDir=d;
  document.getElementById('spDirC').classList.toggle('on',d==='c');
  document.getElementById('spDirR').classList.toggle('on',d==='r');
  splitPreview();
}
function splitSuggest(){
  const s=S.screens[splitIdx]; if(!s) return;
  const nd=spNeed(s), g=id=>document.getElementById(id);
  if(nd.n<2){ g('spSug').textContent=`${scName(s)} already fits one ${unitProc(unitOf(s)).model||'processor'}. Split it only if you want it on two.`; return; }
  g('spN').value=nd.n; g('spCol').value=''; g('spUnit').value='__new'; splitDir(nd.dir);
}
function spRead(){
  const s=S.screens[splitIdx], g=id=>document.getElementById(id), D=spDir==='r'?s.rows:s.cols;
  const n=Math.max(2,Math.min(8,D,+g('spN').value||2));
  const k=n===2?Math.max(0,Math.min(D-1,+g('spCol').value||0)):0;
  return {n,at:spCuts(s,spDir,n,k)};
}
function splitPreview(){
  const s=S.screens[splitIdx], g=id=>document.getElementById(id); if(!s) return;
  const {n,at}=spRead(), u=unitOf(s), v=g('spUnit').value, p=panelById(s.panelId), w=spDir==='r'?'row':'column';
  g('spColRow').style.visibility=n===2?'':'hidden';
  g('spColLbl').textContent=`Cut after ${w}`;
  g('spCol').max=(spDir==='r'?s.rows:s.cols)-1; g('spCol').placeholder=String(at[1]);
  const other=v==='__new'?`new ${u?unitProc(u).model:'processor'}`:unitLabel(units().find(x=>x.id===v));
  const fits=[];
  g('spPrev').innerHTML=at.slice(0,-1).map((a,i)=>{
    const b=at[i+1], cols=spDir==='r'?s.cols:b-a, rows=spDir==='r'?b-a:s.rows;
    const px=p?`${cols*p.pw} × ${rows*p.ph} px`:`${cols} × ${rows} tiles`;
    const span=`${w}s ${a+1}–${b}`;
    if(p){ const cap=pmCapPx(u,cardOf(s)); if(cols*p.pw*rows*p.ph>cap) fits.push(spLetters[i]); }
    return `<div><b>${escp(scName(s))}${s.grp?i+1:' '+spLetters[i]}</b> · ${span} · ${px} · ${escp(i===0?unitLabel(u):other)}</div>`;
  }).join('')+(fits.length?`<div style="color:var(--bad)">Part${fits.length>1?'s':''} ${fits.join(', ')} still ${fits.length>1?'hold':'holds'} more pixels than one processor takes.</div>`:'');
  g('spRenumRow').style.display=(u&&v===u.id)?'none':'';
}
/* move a screen's runs down to the lowest ports free on its processor card, in order */
function renumberRuns(s){
  const u=unitOf(s), c=cardOf(s), taken=new Set();
  S.screens.filter(x=>x!==s&&unitOf(x)===u&&cardOf(x)===c).forEach(x=>x.runs.forEach((r,i)=>{ if(runInUse(x,r)) taken.add(i); }));
  const used=s.runs.map((r,i)=>runInUse(s,r)?i:-1).filter(i=>i>=0);
  const to=[...Array(SLOTS).keys()].filter(i=>!taken.has(i)).slice(0,used.length);
  if(to.length<used.length) return;
  const snap=used.map(i=>s.runs[i].tiles.slice()), nm=used.map(i=>s.runs[i].pname), map={};
  used.forEach((i,n)=>{ map[s.runs[i].id]=s.runs[to[n]].id; });
  used.forEach(i=>{ s.runs[i].tiles=[]; delete s.runs[i].pname; });
  used.forEach((i,n)=>{ s.runs[to[n]].tiles=snap[n]; if(nm[n]) s.runs[to[n]].pname=nm[n]; });
  const bk=bkOf(s), P={}; Object.entries(bk.pairs||{}).forEach(([a,b])=>{ P[map[a]||a]=map[b]||b; }); bk.pairs=P;
  if(s.portMap){ const M={}; Object.entries(s.portMap).forEach(([a,v])=>{ M[map[a]||a]=v; }); s.portMap=M; }
}
/* lay parts out on the set as they were in the whole screen */
function spPlace(parts,s){
  parts.forEach((q,i)=>{ if(!i) return; const a=parts[i-1];
    if(spDir==='r'){ q.x=a.x; q.y=a.y+sbox(a).h; } else { q.x=a.x+sbox(a).w; q.y=a.y; } });
}
function doSplit(){
  const s=S.screens[splitIdx], g=id=>document.getElementById(id); if(!s) return;
  const {at}=spRead(), u=unitOf(s), v=g('spUnit').value, base=scName(s);
  pushUndo('split screen');
  const parts=spParts(s,spDir,at);
  parts.forEach((q,i)=>{ q.name=s.grp?`${base}${i+1}`:`${base} ${spLetters[i]||i+1}`; if(i) q.id=uid('s'); });   /* a part split again: B1, B2 */
  spPlace(parts,s);
  S.screens.splice(splitIdx,1,...parts); delete pmOf().pos[s.id];
  /* a row cut breaks column runs (and the other way round): redraw what the app drew itself */
  const cutAcross=(spDir==='r')!==(s.feed==='left'||s.feed==='right');
  parts.forEach((q,i)=>{
    if(!i) return;
    let tgt=u;
    if(v==='__new'){ tgt=units().find(x=>x!==u&&x.procId===(u?u.procId:'none')&&!S.screens.some(o=>unitOf(o)===x))||addUnit(u?u.procId:'none'); }
    else tgt=units().find(x=>x.id===v)||u;
    if(tgt&&tgt!==u){ q.procRef=tgt.id; q.procId=tgt.procId; delete q.card; q.card=freeCard(tgt,q); }
  });
  parts.forEach((q,i)=>{
    if(q.auto&&q.auto.data&&cutAcross){ q.runs.forEach(ch=>ch.tiles=[]); dataBuild(q); }
    else if(i&&unitOf(q)!==u&&g('spRenum').checked) renumberRuns(q);
    if(q.auto&&q.auto.power&&totals(q).noPwr) powerBuild(q,'col',0);
  });
  pmFixPorts();                                    /* nothing may share a port on one card */
  normalize(); cur=S.screens.indexOf(parts[0]);
  closeMask('splitModal'); renderTabs(); syncForm(); renderSlots(); renderSide(); fitView(); save();
  setStatus(`Split ${base} into ${parts.map(q=>`${q.name} (${unitLabel(unitOf(q))})`).join(', ')} · ${MODK}Z to undo`);
}
/* put every part of a split screen back into one screen */
function joinSplit(){
  const s=S.screens[splitIdx]; if(!s||!s.grp) return;
  const gid=s.grp.id, parts=S.screens.filter(x=>x.grp&&x.grp.id===gid), G=s.grp;
  const cover=new Set();
  parts.forEach(q=>{ for(let r=0;r<q.rows;r++) for(let c=0;c<q.cols;c++) cover.add((q.grp.r0+r)+':'+(q.grp.c0+c)); });
  if(cover.size!==G.R*G.C||parts.some(q=>q.panelId!==s.panelId)){
    setStatus('These parts no longer make up the whole screen (one was resized, deleted or changed panel), so they can\'t be joined','bad'); return; }
  pushUndo('join split screen');
  parts.sort((a,b)=>a.grp.r0-b.grp.r0||a.grp.c0-b.grp.c0);
  const A=parts[0], J=JSON.parse(JSON.stringify(A));
  J.rows=G.R; J.cols=G.C; J.name=G.name; delete J.grp; J.joints=(G.joints||[]).slice();
  const mv=(q,t)=>{ const [r,c]=t.split(':').map(Number); return (q.grp.r0+r)+':'+(q.grp.c0+c); };
  J.off=parts.flatMap(q=>(q.off||[]).map(t=>mv(q,t)));
  /* chains keep their slot; where two parts used the same slot the later one is left unmapped */
  ['circuits','runs'].forEach(k=>J[k].forEach((ch,i)=>{
    ch.tiles=[]; let owner=null;
    parts.forEach(q=>{ const t=(q[k][i]||{}).tiles||[]; if(!t.length) return; if(owner&&owner!==q) return; owner=q; ch.tiles.push(...t.map(x=>mv(q,x))); });
  }));
  const idx=Math.min(...parts.map(q=>S.screens.indexOf(q)));
  S.screens=S.screens.filter(x=>!parts.includes(x)); S.screens.splice(idx,0,J);
  parts.forEach(q=>delete pmOf().pos[q.id]);
  if(J.auto&&J.auto.data&&totals(J).noDat){ J.runs.forEach(ch=>ch.tiles=[]); dataBuild(J); }
  if(J.auto&&J.auto.power&&totals(J).noPwr) powerBuild(J,'col',0);
  normalize(); cur=S.screens.indexOf(J);
  closeMask('splitModal'); renderTabs(); syncForm(); renderSlots(); renderSide(); fitView(); save();
  const t=totals(J);
  setStatus(`Joined ${parts.length} parts back into ${J.name}`+(t.noDat||t.noPwr?' · some tiles lost their mapping, see Checks':'')+` · ${MODK}Z to undo`);
}
