/* ========================= DRAW SET ========================= */
function drawSet(ctx,o2){
  o2=o2||{};
  const o=opt();
  const sp=o2.layer?o2.layer==='power':o.showPower;
  const sd=o2.layer?o2.layer==='data':o.showData;
  const B=setBounds();
  const T=titleH(o2.layer), TW=setW(B), W=TW+SETGAP*2, H=B.h+T+SETGAP;
  ctx.save();
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,H);
  ctx.translate(SETGAP-B.x1,T-B.y1);

  const tl=wrapLines(setTitle(o2.layer),TW,SET_TF()), ex=(tl.length-1)*28;
  tl.forEach((l,i)=>fitTxt(ctx,l,B.x1,B.y1-T+22+i*28,TW,SET_TF(),C.head));
  drawFacts(ctx,B.x1,B.y1-T+48+ex,TW,setFacts());
  drawStamp(ctx,B.x1,B.x1+TW,B.y1-13);
  ctx.strokeStyle=C.line; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(B.x1,B.y1-7); ctx.lineTo(B.x1+TW,B.y1-7); ctx.stroke();

  visible().forEach(s=>{
    const b=sbox(s), p=posOf(s,B);
    ctx.save(); ctx.translate(p.x,p.y);
    drawScreen(ctx,s,b,sp,sd,o2.interactive&&(s===S.screens[cur]||msel.has(s.id)));
    ctx.restore();
  });
  ctx.restore();
  return {w:W,h:H,B};
}
/* ---- labelled fact grid used by every title block ---- */
const FACT_COL=150;
const factCols=w=>Math.max(2,Math.min(6,Math.floor(w/FACT_COL)));
const factRows=(n,w)=>Math.ceil(n/factCols(w));
const FACT_ROW=27;
/* small spaced capitals over the value, like a drawing title block */
function capTxt(ctx,t,x,y,size,color,align){
  ctx.save(); ctx.font=`600 ${size}px ${FS}`; ctx.fillStyle=color; ctx.textAlign=align||'left'; ctx.textBaseline='alphabetic';
  if('letterSpacing' in ctx) ctx.letterSpacing=(size*.12).toFixed(2)+'px';
  ctx.fillText(String(t).toUpperCase(),x,y); ctx.restore();
}
function drawFacts(ctx,x,y,maxW,facts){
  const cols=factCols(maxW), colW=Math.min(FACT_COL,maxW/cols);
  facts.forEach((f,i)=>{
    const fx=x+(i%cols)*colW, fy=y+Math.floor(i/cols)*FACT_ROW-6;
    capTxt(ctx,f[0],fx,fy,7,C.faint);
    fitTxt(ctx,String(f[1]),fx,fy+13,colW-14,`500 10.5px ${FS}`,C.head);
  });
  return factRows(facts.length,maxW)*FACT_ROW;
}
function screenFacts(s){
  const t=totals(s), p=panelById(s.panelId), pr=procOf(s), o=opt(), f=[];
  f.push(['View',o.rear?'Rear':'Front']);
  f.push(['Panel',p?`${p.brand} ${p.model}`:'not selected']);
  if(p) f.push(['Pitch',`${p.pitch} mm`]);
  if(p&&bent(s)) f.push(['Curve',curveText(s)]);
  if(viewDist(s)) f.push(['Closest view',ftR(viewDist(s).min)]);
  f.push(['Resolution',`${t.resW} × ${t.resH} px`]);
  if(t.wmm) f.push(['Dimensions',`${ftIn(t.wmm)} × ${ftIn(t.hmm)}`]);
  f.push(['Tiles',String(t.tiles)]);
  if(wantWeight()) f.push(['Weight',lbFmt(t.lb)]);
  if(wantLoad()) f.push(['Load',`${(t.wMax/1000).toFixed(1)} kW max`]);
  f.push(['Processor',pr.id==='none'?'none':`${unitLabel(unitOf(s))} · ${pr.model}`]);
  if(cardOf(s)) f.push(['Output card',`Card ${cardOf(s)} of ${pr.ncards} · ${pr.cardName}`]);
  if(pr.id!=='none') f.push(['Colour depth',`${bitDepth()}-bit`],['Frame rate',`${frameRate()} Hz`]);
  return f;
}
function setFacts(){
  const o=opt(), f=[], st={tiles:0,lb:0,wMax:0};        /* what is on this sheet, not the whole set */
  visible().forEach(s=>{ const t=totals(s); st.tiles+=t.tiles; st.lb+=t.lb; st.wMax+=t.wMax; });
  if(titleVenue()) f.push(['Venue',titleVenue()]);
  f.push(['View',o.rear?'Rear':'Front']);
  f.push(['Screens',`${visible().length} of ${S.screens.length}`]);
  f.push(['Tiles',String(st.tiles)]);
  if(wantWeight()) f.push(['Weight',lbFmt(st.lb)]);
  if(wantLoad()) f.push(['Load',`${(st.wMax/1000).toFixed(1)} kW max`]);
  f.push(['Colour depth',`${bitDepth()}-bit`],['Frame rate',`${frameRate()} Hz`]);
  return f;
}
function setTitle(layer){
  const o=opt(), sp=layer?layer==='power':o.showPower, sd=layer?layer==='data':o.showData;
  const lname=sp&&sd?'Power + Data Map':sp?'Power Map':sd?'Data Map':'Tile Layout';
  const scope=focusIdx!=null?S.screens[focusIdx].name+' — ':'';
  return `${titleShow()} — ${scope}${lname}`;
}
function titleH(layer){
  const B=setBounds(), TW=setW(B);
  return 40+(wrapLines(setTitle(layer),TW,SET_TF()).length-1)*28+factRows(setFacts().length,TW)*FACT_ROW+22;
}

/* author / date / revision strip shared by every sheet */
function drawStamp(ctx,x1,x2,y){
  if(XO&&XO.sheet) return;            /* the PDF title strip carries these */
  const bits=[];
  if(XO&&XO.author) bits.push('Drawn by '+XO.author);
  bits.push(titleDate());
  if(XO&&XO.rev) bits.push('Dwg '+XO.rev);
  fitTxt(ctx,bits.join('   \u00b7   '),x1,y,(x2-x1)*0.7,`500 9px ${FS}`,C.faint);
  const right=`${S.screens.length} screen${S.screens.length===1?'':'s'}`;
  txt(ctx,right,x2,y,`500 9px ${FS}`,C.faint,'right');
}
let LABELLED=null;   /* tiles that already carry a run-label pill */
function drawScreen(ctx,s,b,sp,sd,isActive){
  const o=opt(), p=b.p, det=o.detail, dual=sp&&sd;
  const showNums=XO?XO.nums:det!=='clean';
  const showHops=XO?XO.hops:det==='full';
  const showLeg =XO?XO.legend:false;            /* canvas stays clean: the sidebar lists the runs */
  const showRefs=XO?XO.refs:true;

  const FR=PRINT?6:10;                                   /* rounded screen cards */
  roundRect(ctx,0,0,b.w,b.h,FR);
  if(!PRINT){ ctx.save(); ctx.shadowColor=C.shadow; ctx.shadowBlur=30; ctx.shadowOffsetY=12;
    ctx.fillStyle=C.frame; ctx.fill(); ctx.restore(); }
  else { ctx.fillStyle=C.frame; ctx.fill(); }
  const hot=isActive&&!PRINT;
  ctx.strokeStyle=hot?ACCENT:C.edge; ctx.lineWidth=hot?1.5:1; ctx.stroke();
  if(hot){ roundRect(ctx,-4,-4,b.w+8,b.h+8,FR+4); ctx.save(); ctx.globalAlpha=.16; ctx.strokeStyle=ACCENT; ctx.lineWidth=4; ctx.stroke(); ctx.restore(); }

  ctx.save(); roundRect(ctx,0,0,b.w,b.h,FR); ctx.clip();
  ctx.fillStyle=C.bar; ctx.fillRect(0,0,b.w,HEADH);
  ctx.fillStyle=C.edge; ctx.fillRect(0,HEADH,b.w,1); ctx.restore();
  const barW=b.w-PAD*2-16;              /* leave room for the grip dots */
  fitTxt(ctx,s.name,PAD,14.5,barW,`600 12px ${FS}`,isActive?C.head:C.sub);
  if(p){
    const t=totals(s);
    const segs=[`${p.brand} ${p.model}`,`${p.pitch}mm`,`${s.cols*p.pw}\u00d7${s.rows*p.ph} px`,
      `${ftIn(t.wmm)} \u00d7 ${ftIn(t.hmm)}`,`${t.tiles} tiles`];
    if(wantWeight()) segs.push(lbFmt(t.lb));
    const cd=cardOf(s);                  /* the crew needs the output card first, so it is never trimmed */
    if(opt().showData&&cd) segs.unshift((units().length>1?unitLabel(unitOf(s))+' ':'')+'Card '+cd);
    else if(opt().showData&&units().length>1) segs.splice(1,0,unitLabel(unitOf(s)));
    const fit=fitMeta(ctx,segs,barW);
    fitTxt(ctx,fit.t,PAD,25,barW,fit.f,C.faint);
  } else {
    txt(ctx,'No panel selected',PAD,25,`500 8.5px ${FS}`,C.warn);
  }
  if(!PRINT){ ctx.save(); ctx.fillStyle=isActive?C.gripOn:C.grip;
    for(let i=0;i<3;i++) for(let j=0;j<2;j++){ ctx.beginPath(); ctx.arc(b.w-PAD-7+j*4,10+i*4,1.1,0,Math.PI*2); ctx.fill(); }
    ctx.restore(); }

  if(!p){
    ctx.save(); ctx.setLineDash([5,4]); ctx.strokeStyle=C.ghost; ctx.lineWidth=1;
    ctx.strokeRect(PAD,HEADH+PAD,b.w-PAD*2,b.h-HEADH-PAD*2); ctx.restore();
    txt(ctx,'Pick an LED panel',b.w/2,HEADH+48,`600 13px ${FS}`,C.warn,'center');
    txt(ctx,'Use the panel button in the sidebar',b.w/2,HEADH+66,`9.5px ${FS}`,C.faint,'center');
    return;
  }

  /* tiles: a quiet neutral panel, tinted with its run's colour */
  const rr=Math.min(3.5,b.tw*.09,b.th*.09), tint=PRINT?(dual?.09:.13):(dual?.12:.17);
  for(let r=0;r<s.rows;r++) for(let c=0;c<s.cols;c++){
    const t=key(r,c), q=tileXY(s,b,r,c), dead=isOff(s,r,c);
    const pc=sp?chainOf(s,'power',t):null, dc=sd?chainOf(s,'data',t):null;
    const acc=pc?pc.color:(dc?dc.color:null), ix=pc?runIdx(s,pc,true):dc?runIdx(s,dc,false):-1;
    roundRect(ctx,q.x,q.y,b.tw,b.th,rr);
    if(dead){ ctx.fillStyle=C.dead; ctx.fill(); ctx.save(); ctx.setLineDash([2,3]); ctx.strokeStyle=C.deadEdge; ctx.lineWidth=1; ctx.stroke(); ctx.restore();
      if(b.tw>=20){ ctx.save(); ctx.strokeStyle=C.deadEdge; ctx.lineWidth=1; ctx.beginPath();   /* a soft cross marks a cutout */
        const m=Math.min(b.tw,b.th)*.22; ctx.moveTo(q.x+b.tw/2-m,q.y+b.th/2-m); ctx.lineTo(q.x+b.tw/2+m,q.y+b.th/2+m);
        ctx.moveTo(q.x+b.tw/2+m,q.y+b.th/2-m); ctx.lineTo(q.x+b.tw/2-m,q.y+b.th/2+m); ctx.stroke(); ctx.restore(); }
      continue; }
    ctx.fillStyle=C.tile; ctx.fill();
    if(acc){ const ia=ink(acc); ctx.save(); ctx.globalAlpha=isBW()?BW_TINT[ix%BW_TINT.length]:tint; ctx.fillStyle=ia; ctx.fill();
      ctx.globalAlpha=PRINT?.55:.5; ctx.strokeStyle=ia; ctx.lineWidth=1; ctx.stroke(); ctx.restore(); }
    else { ctx.strokeStyle=C.line; ctx.lineWidth=1; ctx.stroke(); }

    /* data marker: left edge strip in clean mode */
    if(dual&&dc&&!showNums&&b.tw>16){ ctx.fillStyle=ink(dc.color); roundRect(ctx,q.x+2,q.y+4,2,b.th-8,1); ctx.fill(); }

    if(isActive&&(mode==='power'||mode==='data')){
      const a=chains(s,mode)[active[mode]];
      if(a&&a.tiles.includes(t)){
        roundRect(ctx,q.x+1.5,q.y+1.5,b.tw-3,b.th-3,Math.max(1,rr-1));
        ctx.save(); ctx.globalAlpha=UITHEME==='light'?.55:.45; ctx.strokeStyle=UITHEME==='light'?C.head:'#fff'; ctx.lineWidth=1; ctx.stroke(); ctx.restore();
      }
    }
  }

  LABELLED=new Set();
  if(sp) used(s,'power').forEach(ch=>flow(ctx,s,b,ch,true,dual,showHops,ch.name));
  if(sd){
    used(s,'data').forEach(ch=>{ if(!isBackupRun(s,ch)) flow(ctx,s,b,ch,false,dual,showHops,ch.name); });
    if(!XO||XO.backup) drawBackups(ctx,s,b);
  }

  /* numbers go on last so a cable never hides them: a numbered stop on the run, or a corner chip
     when power and data share the wall */
  const rN=Math.max(5.5,Math.min(8.5,Math.min(b.tw,b.th)*.165));
  for(let r=0;r<s.rows;r++) for(let c=0;c<s.cols;c++){
    if(isOff(s,r,c)) continue;
    const t=key(r,c), q=tileXY(s,b,r,c);
    const pc=sp?chainOf(s,'power',t):null, dc=sd?chainOf(s,'data',t):null;
    const ch2=pc||dc;
    /* grid reference, bottom-left */
    if(showRefs&&b.tw>=34){   /* kept left of centre so the run line never crosses it */
      const lbl=`R${r+1}C${c+1}`, room=b.tw/2-9.5-(dual?Math.max(3,Math.min(b.tw,b.th)*0.17):0), fs=Math.min(7.5,room/(lbl.length*0.56));
      if(fs>=5) txt(ctx,lbl,q.x+4,q.y+b.th-4,`500 ${fs.toFixed(2)}px ${FS}`,ch2?ink(ch2.color):C.faint,'left',PRINT?.85:.7);
    }
    if(LABELLED&&LABELLED.has(t)) continue;   /* the run's label already names this tile */
    if(!showNums||!ch2) continue;
    const n=String(chainPos(ch2,t,s));
    if(dual){ if(b.tw>26) chipDraw(ctx,q.x+b.tw-3,q.y+3,n,ch2.color,'tr'); continue; }
    if(b.tw<18) continue;
    const a=ctr(s,b,t), co=ink(ch2.color), rad=n.length>2?rN*1.15:rN;
    ctx.save(); ctx.beginPath(); ctx.arc(a.x,a.y,rad,0,Math.PI*2);
    ctx.fillStyle=co; ctx.fill(); ctx.lineWidth=1.6; ctx.strokeStyle=C.frame; ctx.stroke();
    ctx.font=`600 ${(n.length>2?rN*1.0:rN*1.18).toFixed(2)}px ${FS}`; ctx.fillStyle=onColor(co); ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(n,a.x,a.y+.5); ctx.restore();
  }

  if(curved(s)) drawLocks(ctx,s,b);
  if(showLeg&&b.leg) drawLegend(ctx,s,b,sp,sd);
}
/* curve locks: a numbered badge on the joint between two panels, on every row.
   Round = wraps toward the audience, square = bows away */
const lockCol=v=>v>0?C.warn:C.dataAcc;
function lockBadge(ctx,x,y,v,r){
  ctx.save();
  if(v>0){ ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); } else roundRect(ctx,x-r,y-r,r*2,r*2,r*.35);
  ctx.fillStyle=ink(lockCol(v)); ctx.fill(); ctx.lineWidth=1.4; ctx.strokeStyle=C.bg; ctx.stroke();
  ctx.font=`700 ${r*1.3}px ${FS}`; ctx.fillStyle=onColor(ink(lockCol(v))); ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(String(Math.abs(v)),x,y+r*.06); ctx.restore();
}
function drawLocks(ctx,s,b){
  const r0=Math.max(4.5,Math.min(8,Math.min(b.tw,b.th)*.2));
  for(let k=0;k<s.cols-1;k++){
    const v=jointOf(s,k); if(!v) continue;
    for(let r=0;r<s.rows;r++){
      if(isOff(s,r,k)&&isOff(s,r,k+1)) continue;
      const a=tileXY(s,b,r,k), z=tileXY(s,b,r,k+1), x=(Math.min(a.x,z.x)+b.tw+Math.max(a.x,z.x))/2;
      lockBadge(ctx,x,a.y+b.th/2,v,r0);
    }
  }
}
function drawBackups(ctx,s,b){
  const bk=bkOf(s), md=bkMode(s); if(md==='none') return;
  const d=Math.max(4,Math.min(b.tw,b.th)*0.24);
  const labelOf=ch=>{
    if(md==='device') return 'BK '+ch.name;
    const br=backupFor(s,ch); return br?'B '+br.name:null;
  };
  const labels=used(s,'data').filter(ch=>!isBackupRun(s,ch)).map(labelOf).filter(Boolean);
  ctx.save(); ctx.font=`700 10px ${FS}`;
  const wMax=Math.max(1,...labels.map(t=>ctx.measureText(t).width));    /* width at 10px */
  ctx.restore();
  const room=b.tw-4, padX=7;
  let fs=Math.min(8,(room-padX)/wMax*10);                                 /* same size for every pill */
  const compact=fs<5.5;                                                    /* tiny tiles: drop the words */
  if(compact) fs=Math.min(8,Math.max(5.5,(room-6)/Math.max(1,wMax*0.55)*10));
  used(s,'data').forEach(ch=>{
    if(isBackupRun(s,ch)) return;
    let col,label;
    if(md==='device'){ col=C.violet; label='BK '+ch.name; }
    else { const br=backupFor(s,ch); if(!br) return; col=br.color; label=br.name; }
    col=ink(col);
    /* backup feeds the same tiles from the opposite end */
    /* primary rides the centre, backup rides up-right — the number chip sits bottom-left */
    const TLb=LT(s,ch); if(!TLb.length) return;
    const pts=TLb.slice().reverse().map(t=>{const c=ctr(s,b,t);return {x:c.x+d,y:c.y-d};});
    const hc=ctr(s,b,TLb[TLb.length-1]);
    ctx.save();
    ctx.strokeStyle=col; ctx.lineWidth=1.5; ctx.globalAlpha=.9;
    ctx.setLineDash([2,3]); ctx.lineCap='round';
    ctx.beginPath(); pts.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)); ctx.stroke();
    ctx.setLineDash([]);
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i],z=pts[i+1], mx=(a.x+z.x)/2, my=(a.y+z.y)/2;
      ctx.save(); ctx.translate(mx,my); ctx.rotate(Math.atan2(z.y-a.y,z.x-a.x));
      ctx.beginPath(); ctx.moveTo(4,0); ctx.lineTo(-3,3); ctx.lineTo(-3,-3); ctx.closePath();
      ctx.fillStyle=col; ctx.fill(); ctx.restore();
    }
    const h=pts[0];
    const full=labelOf(ch)||label;
    const t2=compact?full.replace(/^BK |^B /,'').replace(/^P/,'B'):full;   /* "B10" on very small tiles */
    ctx.font=`700 ${fs.toFixed(2)}px ${FS}`;
    const ph=Math.max(9,fs+5), pw2=Math.min(room,ctx.measureText(t2).width+padX);
    /* pill centred on the tile so it can never spill onto the next panel */
    roundRect(ctx,hc.x-pw2/2,h.y-ph/2,pw2,ph,ph/2);
    ctx.fillStyle=C.chip; ctx.fill();
    ctx.strokeStyle=col; ctx.lineWidth=1.3; ctx.setLineDash([2,2]); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx,t2,hc.x,h.y+fs*0.34,`700 ${fs.toFixed(2)}px ${FS}`,col,'center');
    if(LABELLED) LABELLED.add(TLb[TLb.length-1]);        /* keep the chain number off it */
    ctx.restore();
  });
}
function bbox(s,b,ch){
  const TL=LT(s,ch);
  if(!TL.length) return null;
  let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;
  TL.forEach(t=>{const[r,c]=t.split(':').map(Number),q=tileXY(s,b,r,c);
    x1=Math.min(x1,q.x);y1=Math.min(y1,q.y);x2=Math.max(x2,q.x+b.tw);y2=Math.max(y2,q.y+b.th);});
  return {x1,y1,x2,y2};
}
/* small drawn glyphs for run heads: a play triangle for data, a bolt for power */
function runGlyph(ctx,x,y,sz,isPower,col){
  ctx.save(); ctx.fillStyle=col; ctx.beginPath();
  if(isPower){ const u=sz/10; ctx.moveTo(x+1*u,y-5*u); ctx.lineTo(x-3.5*u,y+.8*u); ctx.lineTo(x-.2*u,y+.8*u); ctx.lineTo(x-1*u,y+5*u);
    ctx.lineTo(x+3.5*u,y-.8*u); ctx.lineTo(x+.2*u,y-.8*u); ctx.closePath(); }
  else { const u=sz/10; ctx.moveTo(x-2.6*u,y-3.6*u); ctx.lineTo(x+3.4*u,y); ctx.lineTo(x-2.6*u,y+3.6*u); ctx.closePath(); }
  ctx.fill(); ctx.restore();
}
/* one continuous run: a haloed line through every tile, small arrowheads between stops */
function flow(ctx,s,b,ch,isPower,dual,hops,label){
  const CO=ink(ch.color), TL=LT(s,ch);
  if(!TL.length) return;
  const P=TL.map(t=>anchor(s,b,t,isPower,dual));
  const lw=isPower?(dual?2:2.4):(dual?1.5:2);
  ctx.save(); ctx.lineCap='round'; ctx.lineJoin='round';
  const path=()=>{ ctx.beginPath(); P.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)); };
  if(P.length>1){
    path(); ctx.strokeStyle=C.frame; ctx.globalAlpha=PRINT?.9:.65; ctx.lineWidth=lw+3; ctx.stroke(); ctx.globalAlpha=1;
    path(); ctx.strokeStyle=CO; ctx.lineWidth=lw; ctx.setLineDash(isBW()?bwDash(runIdx(s,ch,isPower)):!isPower&&dual?[5,4]:[]); ctx.stroke(); ctx.setLineDash([]);
  }
  const z=Math.max(2.8,Math.min(4.2,Math.min(b.tw,b.th)*.085))*(dual?.85:1);
  for(let i=0;i<P.length-1;i++){
    const a=P[i], e=P[i+1], mx=(a.x+e.x)/2, my=(a.y+e.y)/2;
    ctx.save(); ctx.translate(mx,my); ctx.rotate(Math.atan2(e.y-a.y,e.x-a.x));
    ctx.beginPath(); ctx.moveTo(z*1.25,0); ctx.lineTo(-z*.85,z); ctx.lineTo(-z*.35,0); ctx.lineTo(-z*.85,-z); ctx.closePath();
    ctx.lineJoin='round'; ctx.lineWidth=1.4; ctx.strokeStyle=C.frame; ctx.stroke(); ctx.fillStyle=CO; ctx.fill();
    ctx.restore();
    if(hops&&b.tw>46){
      const hl=`${i+1}\u2192${i+2}`, yo=isPower?-10:10;
      ctx.font=`500 7.5px ${FS}`;
      const w=ctx.measureText(hl).width+9;
      roundRect(ctx,mx-w/2,my+yo-6,w,12,6); ctx.fillStyle=C.chip; ctx.fill();
      ctx.strokeStyle=CO; ctx.lineWidth=.8; ctx.stroke();
      txt(ctx,hl,mx,my+yo+2.6,`500 7.5px ${FS}`,CO,'center');
    }
  }
  /* the head of the run: a solid label in the run's colour */
  const h=P[0], on=onColor(CO);
  if(label&&b.tw>=30){
    ctx.font=`700 8.5px ${FS}`;
    const tw=ctx.measureText(label).width, w=tw+21, hh=15;
    roundRect(ctx,h.x-w/2,h.y-hh/2,w,hh,hh/2);
    ctx.lineWidth=2; ctx.strokeStyle=C.frame; ctx.stroke(); ctx.fillStyle=CO; ctx.fill();
    runGlyph(ctx,h.x-w/2+8.5,h.y,isPower?9:7.5,isPower,on);
    txt(ctx,label,h.x-w/2+15,h.y+3,`700 8.5px ${FS}`,on);
    if(LABELLED) LABELLED.add(TL[0]);
  } else {
    const rad=isPower?(dual?6.5:7.5):(dual?5.5:6.5);
    ctx.beginPath(); ctx.arc(h.x,h.y,rad,0,Math.PI*2);
    ctx.lineWidth=2; ctx.strokeStyle=C.frame; ctx.stroke(); ctx.fillStyle=CO; ctx.fill();
    runGlyph(ctx,h.x+(isPower?0:.6),h.y,isPower?9:7,isPower,on);
    if(LABELLED) LABELLED.add(TL[0]);
  }
  ctx.restore();
}
function drawLegend(ctx,s,b,sp,sd){
  const groups=legendGroups(s,sp,sd);
  if(!groups.length) return;
  const x0=PAD, maxW=b.w-PAD*2;
  let y=HEADH+PAD+b.gh+PAD;
  ctx.strokeStyle=C.line; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(x0,y-7); ctx.lineTo(b.w-PAD,y-7); ctx.stroke();
  y+=2;
  groups.forEach((grp,gi)=>{
    ctx.save(); ctx.font=`600 7px ${FS}`; if('letterSpacing' in ctx) ctx.letterSpacing='.84px';
    let head=grp.title;
    if(ctx.measureText(head.toUpperCase()).width>maxW-40&&grp.short) head=grp.short;
    const tw2=ctx.measureText(head.toUpperCase()).width;
    ctx.restore();
    capTxt(ctx,head,x0,y+4,7,C.faint);
    ctx.save(); ctx.strokeStyle=C.rule; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(x0+tw2+10,y+1.5); ctx.lineTo(b.w-PAD,y+1.5); ctx.stroke(); ctx.restore();
    y+=14;
    const per=grp.items.length===1?1:b.perRow;
    const cw=maxW/per;
    grp.items.forEach((it,i)=>{
      const x=x0+(i%per)*cw, ly=y+Math.floor(i/per)*13+2;
      if(it.lock) lockBadge(ctx,x+6,ly,it.lock,5);
      else { ctx.save(); ctx.strokeStyle=ink(it.c); ctx.lineWidth=2.4; ctx.lineCap='round';
        ctx.setLineDash(it.dash===2?[.5,3.5]:isBW()&&it.bw!=null?bwDash(it.bw):it.dash?[4,3]:[]);
        ctx.beginPath(); ctx.moveTo(x+1,ly); ctx.lineTo(x+12,ly); ctx.stroke(); ctx.restore(); }
      let label=it.t+(it.over?'   OVER':'');
      ctx.save(); ctx.font=`500 8.5px ${FS}`;
      if(it.short&&ctx.measureText(label).width>cw-22) label=it.short+(it.over?'  OVER':'');
      ctx.restore();
      fitTxt(ctx,label,x+18,ly+3,cw-22,`500 8.5px ${FS}`,it.over?C.bad:C.sub);
    });
    y+=Math.ceil(grp.items.length/per)*13;
    if(gi<groups.length-1) y+=9;
  });
}
/* ---- summary and schedule sheets: drawn narrow so they print at a readable size ---- */
const SHW=920, SHM=30;
function sheetHead(ctx,name){
  fitTxt(ctx,`${titleShow()} — ${name}`,SHM,40,SHW-SHM*2,`600 24px ${FD}`,C.head);
  const hb=[titleVenue(),titleDate()];
  if(XO&&XO.author) hb.push('Drawn by '+XO.author);
  if(XO&&XO.rev) hb.push('Dwg '+XO.rev);
  fitTxt(ctx,hb.filter(Boolean).join('   ·   '),SHM,58,SHW-SHM*2,`500 10.5px ${FS}`,C.sub);
  ctx.strokeStyle=C.line; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(SHM,72); ctx.lineTo(SHW-SHM,72); ctx.stroke();
  return 72;
}
/* a plain table: cols are {h,w,r} (w = share of the width, r = right aligned); a row is an array,
   or {c:[…],b:1} for a bold total and {bad:[i…]} to flag cells. Returns the y below it */
function sheetTable(ctx,x,y,w,title,cols,rows){
  capTxt(ctx,title,x,y+10,8.5,C.sub); y+=22;
  const tot=cols.reduce((n,c)=>n+c.w,0); let cx=x+10;
  const X=cols.map(c=>{ const o={x:cx,w:c.w/tot*(w-20)-12,r:c.r}; cx+=c.w/tot*(w-20); return o; });
  const put=(v,i,y0,font,col)=>fitTxt(ctx,String(v==null?'':v),X[i].r?X[i].x+X[i].w:X[i].x,y0,X[i].w,font,col,X[i].r?'right':'left');
  cols.forEach((c,i)=>{ ctx.save(); ctx.textAlign=X[i].r?'right':'left'; capTxt(ctx,c.h,X[i].r?X[i].x+X[i].w:X[i].x,y+4,7,C.faint,X[i].r?'right':'left'); ctx.restore(); });
  y+=10; ctx.strokeStyle=C.line; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x+w,y); ctx.stroke();
  rows.forEach((r,k)=>{
    const c=r.c||r, bold=!!r.b; y+=22;
    if(bold){ roundRect(ctx,x,y-15,w,22,6); ctx.fillStyle=C.band; ctx.fill(); }
    else if(k){ ctx.save(); ctx.globalAlpha=.6; ctx.strokeStyle=C.line; ctx.beginPath(); ctx.moveTo(x,y-15.5); ctx.lineTo(x+w,y-15.5); ctx.stroke(); ctx.restore(); }
    c.forEach((v,i)=>put(v,i,y,`${bold||!i?600:500} 10.5px ${FS}`,(r.bad||[]).includes(i)?C.bad:(bold||!i?C.head:C.cell)));
  });
  return y+12;
}
function drawSummary(ctx){
  const o=opt(), st=setTotalsCalc(), wt=wantWeight(), ld=wantLoad(), W=SHW, x=SHM, w=W-SHM*2;
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,4000);
  let y=sheetHead(ctx,'System Summary')+16;
  /* the headline numbers */
  const stats=[['Screens',String(S.screens.length)],['Tiles',st.tiles.toLocaleString()],['Pixels',(st.px/1e6).toFixed(2)+' M']];
  if(wt) stats.push(['Weight',lbFmt(st.lb)]);
  if(ld) stats.push(['Power, max',(st.wMax/1000).toFixed(1)+' kW',(st.wAvg/1000).toFixed(1)+' kW average']);
  stats.push(['Circuits',String(st.circ)],['Data runs',String(st.runs)]);
  const gap=10, bw=(w-gap*(stats.length-1))/stats.length;
  stats.forEach((s,i)=>{ const bx=x+i*(bw+gap);
    roundRect(ctx,bx,y,bw,58,9); ctx.fillStyle=C.band; ctx.fill();
    capTxt(ctx,s[0],bx+12,y+18,7,C.faint);
    fitTxt(ctx,s[1],bx+12,y+40,bw-24,`600 18px ${FD}`,C.head);
    if(s[2]) fitTxt(ctx,s[2],bx+12,y+52,bw-24,`500 8px ${FS}`,C.sub); });
  y+=58+26;
  /* one line per screen */
  const issues=[];
  const sc0=[{h:'Screen',w:1.5},{h:'LED panel',w:1.9},{h:'Tiles',w:1.2},{h:'Resolution',w:1.2},{h:'Size',w:1.5}]
    .concat(wt?[{h:'Weight',w:.9,r:1}]:[]).concat(ld?[{h:'Max power',w:.9,r:1}]:[]);
  const sr=S.screens.map(s=>{ const t=totals(s), p=panelById(s.panelId);
    if(!p) issues.push(`${s.name} has no LED panel chosen.`);
    return [s.name,p?`${p.brand} ${p.model} · ${p.pitch} mm`:'not chosen',`${s.cols} × ${s.rows} · ${t.tiles}`,
      p?`${t.resW} × ${t.resH}`:'—',t.wmm?`${ftIn(t.wmm)} × ${ftIn(t.hmm)}`:'—']
      .concat(wt?[t.lb?lbFmt(t.lb):'—']:[]).concat(ld?[(t.wMax/1000).toFixed(1)+' kW']:[]); });
  if(S.screens.length>1) sr.push({b:1,c:['Total','',String(st.tiles),(st.px/1e6).toFixed(2)+' M px','']
    .concat(wt?[lbFmt(st.lb)]:[]).concat(ld?[(st.wMax/1000).toFixed(1)+' kW']:[])});
  y=sheetTable(ctx,x,y,w,'Screens',sc0,sr)+14;
  /* power and data sit side by side */
  const hw=(w-24)/2;
  const pr=S.screens.map(s=>{ const U=used(s,'power'), t=totals(s), K=U.map(ch=>circuitCalc(s,ch));
    const n=U.map(ch=>LT(s,ch).length), peak=K.reduce((m,k)=>k.pct>m.pct?k:m,{pct:0,amps:0,cap:0}), over=K.filter(k=>k.pct>=100).length;
    if(over) issues.push(`${s.name}: ${over} circuit${over===1?' is':'s are'} over the breaker.`);
    if(t.noPwr&&U.length) issues.push(`${s.name}: ${t.noPwr} tile${t.noPwr===1?' has':'s have'} no power circuit.`);
    return {c:[s.name,U.length||'—',n.length?(Math.min(...n)===Math.max(...n)?n[0]:`${Math.min(...n)}–${Math.max(...n)}`):'—',
      U.length?`${peak.amps.toFixed(1)} of ${peak.cap.toFixed(1)} A`:'not mapped',U.length?Math.round(peak.pct)+'%':''],bad:over?[3,4]:[]}; });
  const dr=S.screens.map(s=>{ const U=used(s,'data').filter(ch=>!isBackupRun(s,ch)), t=totals(s), K=U.map(ch=>runCalc(s,ch));
    const n=U.map(ch=>LT(s,ch).length), peak=Math.max(0,...K.map(k=>k.pct)), over=K.filter(k=>k.pct>=100).length;
    if(over) issues.push(`${s.name}: ${over} data run${over===1?' is':'s are'} over the port's pixel capacity.`);
    if(t.noDat&&U.length) issues.push(`${s.name}: ${t.noDat} tile${t.noDat===1?' has':'s have'} no data run.`);
    return {c:[s.name,U.length||'—',n.length?(Math.min(...n)===Math.max(...n)?n[0]:`${Math.min(...n)}–${Math.max(...n)}`):'—',
      !U.length?'not mapped':K[0].cap?Math.round(peak)+'%':'—',bkMode(s)==='device'?bkDeviceName(s):bkMode(s)==='port'?backupCount(s)+' ports':'none'],bad:over?[3]:[]}; });
  const k0=circuitCalc(S.screens[0]||{},{tiles:[]});
  const y1=sheetTable(ctx,x,y,hw,`Power · ${k0.breaker} A ${k0.volts} V circuits`,
    [{h:'Screen',w:1.5},{h:'Circuits',w:.8,r:1},{h:'Tiles each',w:.9,r:1},{h:'Busiest circuit',w:1.5,r:1},{h:'',w:.6,r:1}],pr);
  const y2=sheetTable(ctx,x+hw+24,y,hw,`Data · ${capTag()}`,
    [{h:'Screen',w:1.5},{h:'Runs',w:.6,r:1},{h:'Tiles each',w:.9,r:1},{h:'Fullest port',w:1,r:1},{h:'Backup',w:1.3,r:1}],dr);
  y=Math.max(y1,y2)+14;
  /* processors */
  const ur=units().filter(u=>unitProc(u).id!=='none'||S.screens.some(s=>unitOf(s)===u)).map(u=>{
    const p=unitProc(u), L=unitLoad(u), mine=S.screens.filter(s=>unitOf(s)===u), px=mine.reduce((n,s)=>n+totals(s).px,0), cap=procCap(p);
    if(L.over) issues.push(`${unitLabel(u)} needs ${L.used} ports and has ${L.ports}.`);
    if(cap&&px>cap) issues.push(`${unitLabel(u)} is asked to drive ${(px/1e6).toFixed(2)} M px; it handles ${(cap/1e6).toFixed(2)} M.`);
    return {c:[unitLabel(u),p.id==='none'?'not chosen':`${p.brand} ${p.model}`,mine.map(s=>s.name).join(', ')||'—',
      L.ports?`${L.used} of ${L.ports}`:String(L.used),cap?Math.round(px/cap*100)+'%':'—'],bad:[].concat(L.over?[3]:[],cap&&px>cap?[4]:[])}; });
  if(ur.length) y=sheetTable(ctx,x,y,w,'Processors',[{h:'Processor',w:1.4},{h:'Model',w:1.6},{h:'Feeds',w:2.6},{h:'Ports used',w:.9,r:1},{h:'Pixel load',w:.9,r:1}],ur)+14;
  /* anything that needs a second look */
  capTxt(ctx,'Check before the show',x,y+10,8.5,C.sub); y+=30;
  if(!issues.length){ fitTxt(ctx,'Nothing flagged: every circuit, port and processor is inside its limit.',x+10,y,w-20,`500 10.5px ${FS}`,C.cell); y+=18; }
  issues.forEach(t=>{ ctx.beginPath(); ctx.arc(x+13,y-3.5,3,0,Math.PI*2); ctx.fillStyle=C.bad; ctx.fill();
    fitTxt(ctx,t,x+24,y,w-34,`500 10.5px ${FS}`,C.head); y+=18; });
  y+=16;
  fitTxt(ctx,`Circuits sized on ${o.useAvg?'average':'maximum'} panel draw${o.derate?' with an 80% derate':' at the full breaker rating'}. Port capacity at ${capTag()}. Confirm against spec sheets and local code before energizing.`,
    x,y,w,`500 8.5px ${FS}`,C.faint);
  return {w:W,h:Math.max(430,y+22)};
}

/* ---- cable schedule: per screen, power on the left and data on the right; long shows run on to more sheets ---- */
const SCH_ROW=18, SCH_MAX=600;
function schedBlocks(){
  const rows=cableRows(), out=[];
  S.screens.forEach(s=>{
    const P=rows.filter(r=>r.sid===s.id&&r.kind==='Power'), D=rows.filter(r=>r.sid===s.id&&r.kind!=='Power');
    if(P.length||D.length) out.push({s,P,D,n:Math.max(P.length,D.length)});
  });
  return out;
}
/* pack the blocks onto sheets; a screen longer than a sheet carries on at the top of the next one */
function schedPages(all){
  const pages=[[]]; let room=SCH_MAX-88;
  schedBlocks().forEach(b=>{
    let at=0;
    while(at<b.n||(!b.n&&!at)){
      const need=58+SCH_ROW*Math.min(4,b.n-at);
      if(!all&&room<need&&pages[pages.length-1].length){ pages.push([]); room=SCH_MAX-88; }
      const take=all?b.n-at:Math.max(1,Math.min(b.n-at,Math.floor((room-58)/SCH_ROW)));
      pages[pages.length-1].push({b,at,n:take}); room-=58+take*SCH_ROW+14; at+=take;
      if(!b.n) break;
    }
  });
  return pages;
}
function drawSchedule(ctx,pi){
  const all=pi==null, P=schedPages(all), page=P[all?0:pi]||[], W=SHW, x=SHM, w=W-SHM*2, hw=(w-28)/2, C0=cabOf();
  ctx.fillStyle=C.bg; ctx.fillRect(0,0,W,all?20000:SCH_MAX+60);
  let y=sheetHead(ctx,'Cable Schedule'+(P.length>1&&!all?` (${pi+1} of ${P.length})`:''))+10;
  const colsP=[{h:'Circuit',x:0},{h:'Starts at',x:.2},{h:'Tiles',x:.46,r:1},{h:'Load',x:.74,r:1},{h:'Cable',x:1,r:1}];
  const colsD=[{h:'Run',x:0},{h:'Processor port',x:.2},{h:'Starts at',x:.6},{h:'Tiles',x:.84,r:1},{h:'Cable',x:1,r:1}];
  const half=(x0,cols,list,at,n)=>{
    const X=c=>c.r?x0+8+c.x*(hw-16):x0+8+c.x*(hw-16)+(c.x?0:12);
    cols.forEach(c=>capTxt(ctx,c.h,c.r?X(c):X(c)-(c.x?0:12),y+4,7,C.faint,c.r?'right':'left'));
    ctx.strokeStyle=C.line; ctx.lineWidth=1; ctx.beginPath(); ctx.moveTo(x0,y+10); ctx.lineTo(x0+hw,y+10); ctx.stroke();
    list.slice(at,at+n).forEach((r,k)=>{
      const ry=y+10+SCH_ROW*(k+1)-5;
      if(k%2){ roundRect(ctx,x0,ry-12,hw,SCH_ROW,5); ctx.save(); ctx.globalAlpha=.55; ctx.fillStyle=C.band; ctx.fill(); ctx.restore(); }
      ctx.beginPath(); ctx.arc(x0+11,ry-3.5,3.2,0,Math.PI*2); ctx.fillStyle=ink(r.color); ctx.fill();
      const v=r.kind==='Power'?[r.id,r.ref,r.tiles,r.amp,r.spec+' ft']:[r.id,r.kind==='Backup'?r.from+' · backup':r.from,r.ref,r.tiles,r.spec+' ft'];
      v.forEach((t,i)=>{ const c=cols[i], nx=cols[i+1], wd=c.r?(X(c)-(i?X(cols[i-1])+(cols[i-1].r?0:30):x0)):((nx?(nx.r?X(nx)-34:X(nx)):x0+hw)-X(c)-8);
        fitTxt(ctx,String(t),X(c),ry,Math.max(20,wd),`${i?500:600} 10px ${FS}`,r.over&&c.h==='Load'?C.bad:i?C.cell:C.head,c.r?'right':'left'); });
    });
  };
  if(!page.length) fitTxt(ctx,'Nothing is mapped yet, so there are no cables to list.',x,y+30,w,`500 10.5px ${FS}`,C.sub);
  page.forEach(g=>{
    const b=g.b, k=circuitCalc(b.s,{tiles:[]});
    y+=14; roundRect(ctx,x,y,w,26,7); ctx.fillStyle=C.band; ctx.fill();
    fitTxt(ctx,b.s.name+(g.at?' (continued)':''),x+10,y+17,w*.4,`600 12px ${FS}`,C.head);
    const sub=[b.P.length?`${b.P.length} power from distro, ${k.breaker} A ${k.volts} V`:'',b.D.length?`${b.D.length} data from ${C0.feed==='fiber'?'the converters':unitLabel(unitOf(b.s))}`:''].filter(Boolean).join('   ·   ');
    fitTxt(ctx,sub,x+w-10,y+17,w*.55,`500 10px ${FS}`,C.sub,'right');
    y+=26+14;
    if(b.P.length>g.at) half(x,colsP,b.P,g.at,g.n);
    if(b.D.length>g.at) half(x+hw+28,colsD,b.D,g.at,g.n);
    y+=10+SCH_ROW*g.n+4;
  });
  y+=22;
  fitTxt(ctx,'Cable is the next stock length above the estimated run (tile to tile, plus the drop to deck and 10 ft of slack). Verify on site before ordering.',
    x,y,w,`500 8.5px ${FS}`,C.faint);
  return {w:W,h:Math.max(all?300:430,y+22)};
}
function scheduleCanvas(){ return renderToCanvas(p=>drawSchedule(p),ctx=>drawSchedule(ctx)); }

