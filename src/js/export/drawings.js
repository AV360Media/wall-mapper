/* ========================= EXPORT ========================= */
function renderToCanvas(measure,paintFn){
  const probe=document.createElement('canvas').getContext('2d');
  const d=measure(probe);
  const K=Math.max(1.6,Math.min(3,2600/d.w));
  const c=document.createElement('canvas');
  c.width=Math.round(d.w*K); c.height=Math.round(d.h*K);
  const ctx=c.getContext('2d');
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,c.width,c.height);
  ctx.setTransform(K,0,0,K,0,0);
  paintFn(ctx); return c;
}
/* one page per screen: power map and data map side by side (stacked if the wall is wide) */
function drawPair(ctx,s,measureOnly,only){   /* only: 'data' or 'power' draws that layer alone */
  const o=opt(), keep={p:o.showPower,d:o.showData};
  o.showPower=true;  o.showData=false; const bp=sbox(s);
  o.showPower=false; o.showData=true;  const bd=sbox(s);
  const G=30, CAP=15;
  const stack=bd.w>560, b1=only==='power'?bp:bd;
  const W=only?b1.w+G*2:stack?Math.max(bp.w,bd.w)+G*2 : bd.w+bp.w+G*3;
  const PTF=`600 23px ${FD}`, tl=wrapLines(`${titleShow()} — ${s.name}`,W-G*2,PTF), ex=(tl.length-1)*27;
  const TIT=66+ex+factRows(screenFacts(s).length,W-G*2)*FACT_ROW+22;
  const H=TIT+(only?b1.h+CAP+G:stack ? bd.h+CAP+G+bp.h+CAP+G : Math.max(bp.h,bd.h)+CAP+G);
  if(measureOnly){ o.showPower=keep.p; o.showData=keep.d; return {w:W,h:H}; }

  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,H);
  const t=totals(s), pr=procOf(s), p=panelById(s.panelId);
  const headW=W-G*2;
  tl.forEach((l,i)=>fitTxt(ctx,l,G,28+i*27,headW,PTF,C.head));
  if(titleVenue()) fitTxt(ctx,titleVenue(),G,46+ex,headW,`500 10.5px ${FS}`,C.sub);
  drawFacts(ctx,G,(titleVenue()?72:58)+ex,headW,screenFacts(s));
  drawStamp(ctx,G,W-G,TIT-16);
  ctx.strokeStyle=C.line; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(G,TIT-12); ctx.lineTo(W-G,TIT-12); ctx.stroke();

  /* data reads first — left to right, or top to bottom when stacked */
  const dx0=G, dy0=TIT;
  const px0=only||stack?G:G*2+bd.w, py0=!only&&stack?TIT+CAP+bd.h+G:TIT;
  if(only!=='power'){ capTxt(ctx,'Data',dx0,dy0+10,9,C.dataAcc);
    o.showPower=false; o.showData=true;
    ctx.save(); ctx.translate(dx0,dy0+CAP); drawScreen(ctx,s,bd,false,true,false); ctx.restore(); }
  if(only!=='data'){ capTxt(ctx,'Power',px0,py0+10,9,C.warn);
    o.showPower=true; o.showData=false;
    ctx.save(); ctx.translate(px0,py0+CAP); drawScreen(ctx,s,bp,true,false,false); ctx.restore(); }

  o.showPower=keep.p; o.showData=keep.d;
  return {w:W,h:H};
}
/* screens as they stand on the set in the current view: rows top to bottom, then left to right */
function setOrder(list){
  const B=setBounds(), P=new Map(list.map(s=>[s,{p:posOf(s,B),b:sbox(s)}])), rows=[];
  list.slice().sort((a,b)=>P.get(a).p.y-P.get(b).p.y).forEach(s=>{
    const q=P.get(s), r=rows.find(r=>r.some(t=>{ const u=P.get(t); return q.p.y<u.p.y+u.b.h*.6&&u.p.y<q.p.y+q.b.h*.6; }));
    r?r.push(s):rows.push([s]); });
  return rows.flatMap(r=>r.sort((a,b)=>P.get(a).p.x-P.get(b).p.x));
}
/* "Main Wall A – Main Wall B": the name range, whatever order the screens are drawn in */
const grpName=list=>{ const L=list.slice().sort((a,b)=>a.name.replace(/\s+/g,'').localeCompare(b.name.replace(/\s+/g,''),undefined,{numeric:true}));
  return `${L[0].name} – ${L[L.length-1].name}`; };
/* matching screens (banners on different ports) share one sheet: one title block, then every
   screen as it stands on the set, data first, wrapped into n columns */
function drawGroup(ctx,list,measureOnly,only,n){
  const o=opt(), keep={p:o.showPower,d:o.showData}, G=30, CAP=15, GG=18;
  const lys=only?[only]:['data','power'];
  const bx=ly=>{ o.showPower=ly==='power'; o.showData=ly==='data'; return list.map(s=>sbox(s)); };
  const B={}; lys.forEach(ly=>B[ly]=bx(ly));
  n=Math.max(1,Math.min(n||list.length,list.length));
  const rowsOf=bs=>{ const R=[]; for(let i=0;i<bs.length;i+=n) R.push(bs.slice(i,i+n)); return R; };
  const blkW=bs=>Math.max(...rowsOf(bs).map(r=>r.reduce((a,b)=>a+b.w,0)+GG*(r.length-1)));
  const blkH=bs=>rowsOf(bs).reduce((a,r)=>a+Math.max(...r.map(b=>b.h)),0)+GG*(rowsOf(bs).length-1);
  const W=Math.max(...lys.map(ly=>blkW(B[ly])))+G*2;
  const name=grpName(list);
  const same=list.every(s=>unitOf(s)===unitOf(list[0])&&cardOf(s)===cardOf(list[0]));   /* all on one card: say so once */
  const facts=[['Screens',`${list.length} matching`]].concat(screenFacts(list[0]).filter(f=>same||(f[0]!=='Processor'&&f[0]!=='Output card'))
    .map(f=>['Tiles','Weight','Load'].includes(f[0])?[f[0]+' each',f[1]]:f));
  const PTF=`600 23px ${FD}`, tl=wrapLines(`${titleShow()} — ${name}`,W-G*2,PTF), ex=(tl.length-1)*27;
  const TIT=66+ex+factRows(facts.length,W-G*2)*FACT_ROW+22;
  const H=TIT+lys.reduce((a,ly)=>a+blkH(B[ly])+CAP+G,0);
  if(measureOnly){ o.showPower=keep.p; o.showData=keep.d; return {w:W,h:H}; }
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,H);
  tl.forEach((l,i)=>fitTxt(ctx,l,G,28+i*27,W-G*2,PTF,C.head));
  if(titleVenue()) fitTxt(ctx,titleVenue(),G,46+ex,W-G*2,`500 10.5px ${FS}`,C.sub);
  drawFacts(ctx,G,(titleVenue()?72:58)+ex,W-G*2,facts);
  drawStamp(ctx,G,W-G,TIT-16);
  ctx.strokeStyle=C.line; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(G,TIT-12); ctx.lineTo(W-G,TIT-12); ctx.stroke();
  let y=TIT;
  lys.forEach(ly=>{
    capTxt(ctx,ly==='data'?'Data':'Power',G,y+10,9,ly==='data'?C.dataAcc:C.warn);
    o.showPower=ly==='power'; o.showData=ly==='data';
    let yy=y+CAP;
    rowsOf(list.map((s,i)=>({s,b:B[ly][i]}))).forEach(r=>{
      let x=G; r.forEach(({s,b})=>{ ctx.save(); ctx.translate(x,yy); drawScreen(ctx,s,b,ly==='power',ly==='data',false); ctx.restore(); x+=b.w+GG; });
      yy+=Math.max(...r.map(q=>q.b.h))+GG;
    });
    y+=blkH(B[ly])+CAP+G;
  });
  o.showPower=keep.p; o.showData=keep.d;
  return {w:W,h:H};
}
function pairCanvas(s){
  return renderToCanvas(ctx=>drawPair(ctx,s,true),ctx=>drawPair(ctx,s,false));
}
function setCanvas(layer){
  const B=setBounds(), d={w:setW(B)+SETGAP*2,h:B.h+titleH(layer)+SETGAP};
  return renderToCanvas(()=>d,ctx=>drawSet(ctx,{layer}));
}
function summaryCanvas(){ return renderToCanvas(p=>drawSummary(p),ctx=>drawSummary(ctx)); }
function b64ToBytes(b64){const b=atob(b64),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}
function download(blob,name){
  const url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; a.style.display='none';
  document.body.appendChild(a); a.click();
  setTimeout(()=>{document.body.removeChild(a);URL.revokeObjectURL(url);},2500);
}
const fileBase=()=>((((S.exp&&S.exp.show)||S.name||'wall-map').replace(/[^a-z0-9\-_ ]/gi,'_')).trim())||'wall-map';
function exportPDF(){ if(needScreen()) return; openExport(); }
function openExport(){
  expDraft=Object.assign(defExp(),JSON.parse(JSON.stringify(expOf())));
  const g=id=>document.getElementById(id);
  g('exShow').value=expDraft.show||'';
  g('exVenue').value=expDraft.venue||'';
  g('exAuthor').value=expDraft.author||'';
  g('exDate').value=expDraft.date||'';
  g('exRev').value=expDraft.rev||'';
  [['exPSet','pSet'],['exPScreens','pScreens'],['exPSummary','pSummary'],['exPCable','pCable'],['exPPix','pPix'],
   ['exPower','power'],['exGroup','group'],['exNums','nums'],['exRefs','refs'],['exLegend','legend'],['exHops','hops'],
   ['exBackup','backup'],['exWeight','weight'],['exLoad','load'],['exCover','cover'],['exBW','bw']]
    .forEach(([id,k])=>{ g(id).checked=!!expDraft[k]; g(id).onchange=()=>{expDraft[k]=g(id).checked; exNote();}; });
  [['exPaper','paper'],['exOrient','orient']].forEach(([id,k])=>{ g(id).value=expDraft[k]; g(id).onchange=()=>{expDraft[k]=g(id).value; exNote();}; });
  [['exShow','show'],['exVenue','venue'],['exAuthor','author'],['exDate','date'],['exRev','rev']]
    .forEach(([id,k])=>{ g(id).oninput=()=>{ expDraft[k]=g(id).value.trim(); exPreview(); }; });
  exIdx=0; PM_SHEET=null;
  g('exShow').placeholder=S.name||'Untitled Project';
  g('exVenue').placeholder=S.venue||'—';
  g('exDate').placeholder=new Date().toLocaleDateString();
  exNote();
  g('exModal').classList.remove('hide');
  setTimeout(()=>g('exAuthor').focus(),40);
}
function exNote(){
  let n=0;
  const wasFocus=focusIdx, kx=XO;
  try{ focusIdx=null; withPrint(()=>{ XO=Object.assign({},expDraft,{sheet:true}); const L=pdfSheets(XO);
    n=L.length; }); }
  catch(e){ console.error(e); }
  finally{ XO=kx; focusIdx=wasFocus; }
  const el=document.getElementById('exNote');
  el.textContent=n?`${n} sheet${n===1?'':'s'} on ${PAPERS[expDraft.paper][2]}, every screen shown whole.`
    :'Nothing selected — turn on at least one page group.';
  document.getElementById('exGo').disabled=!n;
  exPreview();
}
function runExport(){
  const g=id=>document.getElementById(id).value.trim();
  expDraft.show=g('exShow'); expDraft.venue=g('exVenue');
  expDraft.author=g('exAuthor'); expDraft.date=g('exDate'); expDraft.rev=g('exRev');
  if(expDraft.rev){ const revs=S.revs=S.revs||[], last=revs[revs.length-1];   /* revision history for the cover sheet */
    const r={rev:expDraft.rev,date:expDraft.date||new Date().toLocaleDateString(),by:expDraft.author||''};
    if(last&&last.rev===r.rev) Object.assign(last,r); else revs.push(r);
    if(revs.length>12) revs.splice(0,revs.length-12); }
  S.exp=Object.assign({},expDraft); save();
  closeMask('exModal'); PM_SHEET=null;
  doExportPDF();
}
async function doExportPDF(){
  const b=document.getElementById('pdfBtn'); b.disabled=true; b.textContent='Building…';
  const wasFocus=focusIdx, opts=Object.assign({},expOf(),{sheet:true});
  try{
    const r=withPrint(()=>{ XO=opts; focusIdx=null; return buildSheetsPDF(opts); });
    if(!r.n){ setStatus('Nothing to export'); return; }
    download(await r.blob,fileBase()+'.pdf');
    setStatus('PDF downloaded — '+r.n+' sheets');
  }catch(e){ console.error(e); setStatus('PDF failed: '+e.message); }
  finally{ XO=null; focusIdx=wasFocus; b.disabled=false; b.textContent='PDF drawing set…'; redraw(); }
}
function exportPNG(){
  if(needScreen()) return;
  try{
    const c=withPrint(()=>{ XO=Object.assign({},expOf());
      try{ return focusIdx!=null?pairCanvas(S.screens[focusIdx]):setCanvas(null); } finally { XO=null; } });
    c.toBlob(bl=>{ download(bl,fileBase()+(focusIdx!=null?'-'+S.screens[focusIdx].name.replace(/[^a-z0-9]/gi,'_'):'')+'.png');
      setStatus('PNG downloaded — white background'); },'image/png');
  }catch(e){ console.error(e); setStatus('PNG failed: '+e.message); }
}

