/* ========================= PRINT SHEETS ========================= */
/* every PDF page is a sheet: a frame, a title strip along the bottom, and one drawing fitted above it */
const SH={m:18,tb:44,in:12,minTile:22,tile:30};
let PM_SHEET=null;    /* pixel map raster, kept while the export dialog previews it */
/* black and white printers: every run gets its own line pattern instead of a colour */
const BW_INK='#262626';
const BW_DASH=[[],[7,3],[1.6,2.6],[9,3,1.6,3],[4,3.5],[12,3.5],[1.6,2.4,1.6,5.5],[6,2.5,1.6,2.5,1.6,2.5]];
const BW_TINT=[.04,.16,.09,.22];
const isBW=()=>PRINT&&!!(XO&&XO.bw);
const bwDash=i=>BW_DASH[Math.max(0,i)%BW_DASH.length];
const runIdx=(s,ch,isPower)=>chains(s,isPower?'power':'data').indexOf(ch);

function sheetArea(W,H){ const e=SH.m+SH.in; return {x:e,y:e,w:W-e*2,h:H-e*2-SH.tb+SH.in*.5}; }
/* landscape unless portrait gives the drawing clearly more room */
function pageFor(d,o){
  const [a,b]=PAPERS[o.paper]||PAPERS.letter;
  const opts=o.orient==='portrait'?[[a,b]]:o.orient==='landscape'?[[b,a]]:[[b,a],[a,b]];
  let best=null;
  opts.forEach(([W,H])=>{ const A=sheetArea(W,H), k=Math.min(A.w/d.w,A.h/d.h);
    if(!best||k>best.k*1.08) best={W,H,k,A}; });
  return best;
}
/* the drawing list, in sheet order. Nothing is painted here, so the export dialog can count it */
function pdfSheets(o){
  const L=[];
  const lys=o.power===false?['data']:['data','power'];   /* power can be left off the mapping sheets */
  if(o.pSet&&S.screens.length>1) lys.forEach(ly=>{
    const B=setBounds();
    L.push({t:`Set overview — ${ly==='data'?'Data':'Power'}`,d:{w:setW(B)+SETGAP*2,h:B.h+titleH(ly)+SETGAP},paint:ctx=>drawSet(ctx,{layer:ly})});
  });
  if(o.pSet&&S.screens.some(bent)) L.push({t:'Plan view',d:drawPlan(null,true),paint:ctx=>drawPlan(ctx,false)});
  /* matching screens (same panel and size, names like RB1 RB2) go on one sheet */
  const stem=n=>n.replace(/(\s+[a-z]|\s*\d+|\s+(left|right))$/i,'').trim().toLowerCase();
  const nat=(a,b)=>a.name.replace(/\s+/g,'').localeCompare(b.name.replace(/\s+/g,''),undefined,{numeric:true});
  const grouped=new Set(), gsheet=new Map();
  if(o.pScreens&&o.group!==false){
    const F=new Map();
    S.screens.filter(s=>panelById(s.panelId)).forEach(s=>{ const k=[s.panelId,s.cols,s.rows,stem(s.name)].join('|'); if(!F.has(k)) F.set(k,[]); F.get(k).push(s); });
    F.forEach(list=>{ if(list.length<2) return; list.sort(nat); list.forEach(s=>grouped.add(s));
      const only=o.power===false?'data':null;
      let best=null;                               /* the column count that prints largest */
      for(let n=1;n<=list.length;n++){ const d=drawGroup(null,list,true,only,n), pg=pageFor(d,o); if(!best||pg.k>best.pg.k*1.02) best={n,d,pg}; }
      const t=`${list[0].name} – ${list[list.length-1].name}`;
      gsheet.set(list[0],{t:`${t} — ${only?'Data':'Data + Power'}`,d:best.d,pg:best.pg,paint:ctx=>drawGroup(ctx,list,false,only,best.n)});
    });
  }
  if(o.pScreens) S.screens.forEach(s=>{
    if(grouped.has(s)){ if(gsheet.has(s)) L.push(gsheet.get(s)); return; }
    const d=drawPair(null,s,true), pg=pageFor(d,o), b=sbox(s);
    /* a wall too big to read as a pair gets a sheet per layer; every sheet still shows the whole screen */
    if(o.power===false||(b.p&&s.cols*s.rows>1&&Math.min(pg.k,1.6)*b.tw<SH.minTile)){
      lys.forEach(ly=>{ const d1=drawPair(null,s,true,ly);
        L.push({t:`${s.name} — ${ly==='data'?'Data':'Power'}`,d:d1,pg:pageFor(d1,o),paint:ctx=>drawPair(ctx,s,false,ly)}); });
      return;
    }
    L.push({t:`${s.name} — Data + Power`,d,pg,paint:ctx=>drawPair(ctx,s,false)});
  });
  if(o.pSummary) L.push({t:'System summary',d:drawSummary(document.createElement('canvas').getContext('2d')),top:1,paint:ctx=>drawSummary(ctx)});
  if(o.pCable){ const n=schedPages().length;
    for(let i=0;i<n;i++) L.push({t:'Cable schedule'+(n>1?` ${i+1} of ${n}`:''),d:drawSchedule(document.createElement('canvas').getContext('2d'),i),top:1,paint:ctx=>drawSchedule(ctx,i)}); }
  if(o.pPix&&S.screens.some(x=>panelById(x.panelId))) L.push({t:'Pixel map',prep(){ const c=PM_SHEET||pmOverviewCanvas(pmBuild());
    this.d={w:c.width,h:c.height}; this.paint=ctx=>ctx.drawImage(c,0,0); }});
  if(!L.length) return L;
  if(o.cover) L.unshift({t:'Cover sheet',cover:1,d:{w:11,h:8.5}});
  return L;
}

/* ---- the frame and title strip ---- */
function drawTitleBlock(ctx,W,H,n,N,title){
  const m=SH.m, y0=H-m-SH.tb, x2=W-m;
  ctx.save();
  ctx.strokeStyle=C.head; ctx.lineWidth=.9; ctx.strokeRect(m,m,W-m*2,H-m*2);
  ctx.beginPath(); ctx.moveTo(m,y0); ctx.lineTo(x2,y0); ctx.stroke();
  const by=XO&&XO.author||'—', rev=XO&&XO.rev||'—';
  const cells=[{l:'Wall Mapper',v:titleShow(),w:3,f:700},{l:'Drawing',v:title,w:3.2,f:600},{l:'Venue',v:titleVenue()||'—',w:2.2},
    {l:'Drawn by',v:by,w:1.5},{l:'Date',v:titleDate(),w:1.3},{l:'Rev',v:rev,w:.7},{l:'Sheet',w:1.1,sheet:1}];
  if(W<700) cells.splice(2,1);                     /* portrait Letter / A4: venue lives on the cover */
  const tot=cells.reduce((a,c)=>a+c.w,0), uw=(W-m*2)/tot;
  let x=m;
  cells.forEach((c,i)=>{
    const w=c.w*uw;
    if(i){ ctx.strokeStyle=C.line; ctx.lineWidth=.6; ctx.beginPath(); ctx.moveTo(x,y0); ctx.lineTo(x,H-m); ctx.stroke(); }
    capTxt(ctx,c.l,x+8,y0+13,6.2,C.faint);
    if(c.sheet){
      ctx.font=`700 17px ${FS}`; const nw=ctx.measureText(String(n)).width;
      txt(ctx,String(n),x+8,y0+34,`700 17px ${FS}`,C.head);
      txt(ctx,`of ${N}`,x+12+nw,y0+34,`500 9px ${FS}`,C.sub);
    } else {
      const f=`${c.f||500} ${c.f?10.5:9.5}px ${FS}`, v=String(c.v);
      if(textW(v,f)<=w-14) fitTxt(ctx,v,x+8,y0+31,w-14,f,C.head);
      else { const f2=`${c.f||500} 8.5px ${FS}`;                 /* long names take two lines */
        wrapLines(v,w-14,f2,2).forEach((l,j)=>fitTxt(ctx,l,x+8,y0+25+j*10.5,w-14,f2,C.head)); }
    }
    x+=w;
  });
  ctx.restore();
}

/* ---- cover sheet: what the set is, what is in it, and how it has changed ---- */
function drawCover(ctx,A,L){
  const o=opt(), st=setTotalsCalc();
  let y=A.y;
  capTxt(ctx,'LED video wall  ·  drawing set',A.x,y+8,7.5,C.faint);
  fitTxt(ctx,titleShow(),A.x,y+38,A.w,`600 28px ${FD}`,C.head);
  if(titleVenue()) fitTxt(ctx,titleVenue(),A.x,y+57,A.w,`500 12px ${FS}`,C.sub);
  const facts=[['Date',titleDate()],['Drawn by',XO.author||'—'],['Revision',XO.rev||'—'],
    ['Screens',String(S.screens.length)],['Tiles',String(st.tiles)]];
  if(wantWeight()) facts.push(['Weight',lbFmt(st.lb)]);
  if(wantLoad()) facts.push(['Load',`${(st.wMax/1000).toFixed(1)} kW max`]);
  facts.push(['Sheets',String(L.length)]);
  y+=86; y+=drawFacts(ctx,A.x,y,A.w,facts);
  ctx.strokeStyle=C.line; ctx.lineWidth=.8; ctx.beginPath(); ctx.moveTo(A.x,y-6); ctx.lineTo(A.x+A.w,y-6); ctx.stroke();

  /* index and revisions share the bottom; the set overview takes what is left */
  const revs=(S.revs||[]).slice(-8);
  const nIdx=L.length, rowH=Math.max(10.5,Math.min(14,(A.h*.42-28)/Math.max(nIdx,revs.length||1)));
  const botH=28+Math.max(nIdx,revs.length||1)*rowH;
  const ovY=y+12, SB=setBounds(), ovH=Math.min(A.h-(ovY-A.y)-botH-22,14+SB.h*Math.min(A.w/SB.w,1.2));
  if(ovH>60){
    capTxt(ctx,'Set overview  ·  data',A.x,ovY+4,7,C.faint);
    coverOverview(ctx,{x:A.x,y:ovY+14,w:A.w,h:ovH-14});
  }
  const by=ovH>60?ovY+ovH+26:ovY, iw=A.w*.56, rx=A.x+iw+24, rw=A.w-iw-24;
  capTxt(ctx,'Drawing index',A.x,by+4,7,C.faint);
  capTxt(ctx,'Revisions',rx,by+4,7,C.faint);
  ctx.strokeStyle=C.line; ctx.lineWidth=.6;
  [[A.x,iw],[rx,rw]].forEach(([x,w])=>{ ctx.beginPath(); ctx.moveTo(x,by+10); ctx.lineTo(x+w,by+10); ctx.stroke(); });
  const fs=Math.min(9.5,rowH*.7), f=`500 ${fs.toFixed(2)}px ${FS}`;
  L.forEach((sh,i)=>{ const ry=by+24+i*rowH;
    txt(ctx,String(i+1).padStart(2,'0'),A.x,ry,`600 ${fs.toFixed(2)}px ${FS}`,C.faint);
    fitTxt(ctx,sh.t,A.x+26,ry,iw-34,f,C.head);
  });
  const rc=[0,.2,.52], rows=revs.length?revs:[{rev:XO.rev||'—',date:titleDate(),by:XO.author||''}];
  ['Rev','Date','Drawn by'].forEach((h,i)=>capTxt(ctx,h,rx+rw*rc[i],by+19,6,C.faint));
  rows.forEach((r,i)=>{ const ry=by+24+(i+1)*rowH-2;
    [r.rev,r.date,r.by||'—'].forEach((v,j)=>fitTxt(ctx,String(v),rx+rw*rc[j],ry,rw*((rc[j+1]||1)-rc[j])-8,f,j?C.sub:C.head)); });
}
function coverOverview(ctx,R){
  const B=setBounds(), list=visible(); if(!list.length) return;
  const k=Math.min(R.w/B.w,R.h/B.h,1.2), o=opt(), keep={p:o.showPower,d:o.showData}, kx=Object.assign({},XO);
  o.showPower=false; o.showData=true;
  Object.assign(XO,{legend:false,nums:false,refs:false,hops:false});
  ctx.save(); ctx.translate(R.x+(R.w-B.w*k)/2,R.y); ctx.scale(k,k); ctx.translate(-B.x1,-B.y1);
  list.forEach(s=>{ const b=sbox(s), p=posOf(s,B); ctx.save(); ctx.translate(p.x,p.y); drawScreen(ctx,s,b,false,true,false); ctx.restore(); });
  ctx.restore();
  Object.assign(XO,kx); o.showPower=keep.p; o.showData=keep.d;
}


/* ---- the whole set ---- */
function buildSheetsPDF(o){
  const L=pdfSheets(o), doc=new PdfDoc();
  L.forEach(sh=>{ if(sh.prep) sh.prep(); if(!sh.pg) sh.pg=pageFor(sh.d,o); });
  L.forEach((sh,i)=>{
    const {W,H}=sh.pg, ctx=new PdfCtx(doc,W,H);
    ctx.base=[1,0,0,-1,0,H];
    paintSheet(ctx,sh,i,L);
    doc.page(W,H,ctx);
  });
  return {blob:doc.blob(),n:L.length};
}
/* one sheet in page points, onto the PDF recorder or a preview canvas */
function paintSheet(ctx,sh,i,L){
  const {W,H,A}=sh.pg;
  ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,W,H);
  if(sh.cover) drawCover(ctx,A,L);
  else {
    const d=sh.d, k=Math.min(A.w/d.w,A.h/d.h,1.6);
    ctx.save(); ctx.translate(A.x+(A.w-d.w*k)/2,A.y+(sh.top?0:(A.h-d.h*k)/2)); ctx.scale(k,k);
    ctx.beginPath(); ctx.rect(0,0,d.w,d.h); ctx.clip();
    sh.paint(ctx); ctx.restore();
  }
  drawTitleBlock(ctx,W,H,i+1,L.length,sh.t);
}

/* ---- live preview in the export dialog ---- */
let exIdx=0, exTimer=null;
function exPreview(){ clearTimeout(exTimer); exTimer=setTimeout(exPaint,80); }
function exStep(d){ exIdx=Math.max(0,exIdx+d); exPaint(); }
function exPick(i){ exIdx=i; exPaint(); }
function sheetCanvas(c,sh,i,L,bw,bh){
  const {W,H}=sh.pg, z=Math.min(bw/W,bh/H), r=window.devicePixelRatio||1;
  c.width=Math.max(1,Math.round(W*z*r)); c.height=Math.max(1,Math.round(H*z*r));
  c.style.width=Math.round(W*z)+'px'; c.style.height=Math.round(H*z)+'px';
  const x=c.getContext('2d'); x.setTransform(z*r,0,0,z*r,0,0); paintSheet(x,sh,i,L);
}
function exPaint(){
  const g=id=>document.getElementById(id), stage=g('exStage');
  if(!stage||g('exModal').classList.contains('hide')) return;
  const wasFocus=focusIdx, kx=XO;
  try{ focusIdx=null; withPrint(()=>{
    XO=Object.assign({},expDraft,{sheet:true});
    const L=pdfSheets(XO), cv=g('exCv'), th=g('exThumbs');
    if(!L.length){ cv.style.display='none'; th.innerHTML=''; g('exCap').textContent='Nothing to print'; return; }
    cv.style.display='';
    L.forEach(sh=>{ if(sh.prep){ if(!PM_SHEET) PM_SHEET=pmOverviewCanvas(pmBuild()); sh.prep(); } if(!sh.pg) sh.pg=pageFor(sh.d,XO); });
    exIdx=Math.min(exIdx,L.length-1);
    const sh=L[exIdx], cs=getComputedStyle(stage);
    sheetCanvas(cv,sh,exIdx,L,stage.clientWidth-parseFloat(cs.paddingLeft)*2,stage.clientHeight-parseFloat(cs.paddingTop)*2);
    const pp=PAPERS[XO.paper]||PAPERS.letter;
    const cap=g('exCap'); cap.innerHTML='<b></b><span></span>';
    cap.firstChild.textContent=`Sheet ${exIdx+1} of ${L.length}`;
    cap.lastChild.textContent=`${sh.t}  ·  ${pp[2]} ${sh.pg.W>sh.pg.H?'landscape':'portrait'}`;
    g('exPrevB').disabled=exIdx===0; g('exNextB').disabled=exIdx===L.length-1;
    th.innerHTML='';
    L.forEach((s2,i)=>{ const c=document.createElement('canvas'); sheetCanvas(c,s2,i,L,96,62);
      c.title=`${i+1}. ${s2.t}`; if(i===exIdx) c.className='on'; c.onclick=()=>exPick(i); th.appendChild(c); });
    const on=th.children[exIdx]; if(on) on.scrollIntoView({block:'nearest',inline:'nearest'});
  }); }
  catch(e){ console.error(e); }
  finally{ XO=kx; focusIdx=wasFocus; }
}
