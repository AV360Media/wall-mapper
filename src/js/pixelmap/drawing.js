/* ---- festival-style drawing: checkerboarded cabinets, numbers, circle and diagonals, fitted labels ---- */
function pmShade(hex,k){ const n=parseInt(hex.slice(1),16);
  const c=v=>Math.max(0,Math.min(255,Math.round(v*k))); return `rgb(${c((n>>16)&255)},${c((n>>8)&255)},${c(n&255)})`; }
function pmDead(ctx,W,H){
  ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();   /* keep the hatching inside the canvas */
  ctx.fillStyle='#0c0c0e'; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#17171c'; ctx.lineWidth=2; ctx.beginPath();
  for(let k=-H;k<W;k+=120){ ctx.moveTo(k,H); ctx.lineTo(k+H,0); } ctx.stroke();
  ctx.restore();
}
/* ---- test patterns: every pixel map image is drawn with these ---- */
const PM_PALETTES={
  vivid:['#3b82f6','#10b981','#f59e0b','#ef4444','#8b5cf6','#ec4899','#14b8a6','#f97316','#84cc16','#06b6d4','#a855f7','#eab308'],
  neon:['#00e5ff','#ff2bd6','#c6ff00','#ff9100','#7c4dff','#00ff95','#ff1744','#ffea00','#2979ff','#f50057','#76ff03','#d500f9'],
  pastel:['#93c5fd','#86efac','#fcd34d','#fca5a5','#c4b5fd','#f9a8d4','#5eead4','#fdba74','#bef264','#67e8f9','#d8b4fe','#fde68a'],
  mono:['#f4f4f5','#d4d4d8','#a1a1aa','#e4e4e7','#c4c4cc','#b4b4bc']
};
const PM_PATTERNS=[['classic','Classic'],['cabinets','Panel IDs'],['grid','Alignment'],['bars','Colour bars'],['spectrum','Spectrum'],['sunburst','Sunburst'],['quad','Quadrants'],['outline','Edges'],['hex','Honeycomb']];
const PM_OLD={grey:'classic',fields:'classic',pixel:'grid'};   /* patterns from older builds */
const pmPat=k=>{ k=PM_OLD[k]||k; return PM_PATTERNS.some(p=>p[0]===k)?k:'classic'; };
const pmCol=i=>{ const P=PM_PALETTES[pmOf().palette]||PM_PALETTES.vivid; return P[i%P.length]; };
function pmRGBA(hex,a){ const n=parseInt(hex.slice(1),16); return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`; }

/* the pattern itself, inside x,y,W,H, with cabinets cw × ch; every line lands on whole LED pixels */
function pmPaint(ctx,o,x,y,style){
  style=pmPat(style);
  const s=o.s, W=o.W, H=o.H, cw=o.cw, ch=o.ch, col=o.col, cols=s.cols, rows=s.rows;
  const m=Math.min(cw,ch), u=Math.max(1,m/64);              /* u: line weight that scales with the cabinet */
  const px=Math.max(1,Math.round(u*.6));                     /* thin lines: 1 LED pixel on most panels */
  const R=Math.round, big=Math.min(W,H);
  const box=(bx,by,w,h,c)=>{ ctx.fillStyle=c; ctx.fillRect(R(bx),R(by),R(bx+w)-R(bx),R(by+h)-R(by)); };
  const vl=(xx,c,w)=>box(xx,y,w,H,c), hl=(yy,c,w)=>box(x,yy,W,w,c);
  const pxX=i=>R(x+i*cw), pxY=j=>R(y+j*ch);                  /* cabinet edges on whole pixels */
  /* cabinet seams: the last pixel of one panel and the first of the next */
  const seams=(c,w)=>{ w=w||px; for(let i=1;i<cols;i++) box(pxX(i)-w,y,w*2,H,c); for(let j=1;j<rows;j++) box(x,pxY(j)-w,W,w*2,c); };
  const cells=fn=>{ for(let i=0;i<cols;i++) for(let j=0;j<rows;j++){ const cx=pxX(i), cy=pxY(j); fn(i,j,cx,cy,pxX(i+1)-cx,pxY(j+1)-cy); } };
  const ring=(cx,cy,r,stroke,lw)=>{ if(r<=0) return; ctx.strokeStyle=stroke; ctx.lineWidth=lw; ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke(); };
  const diag=(stroke,lw)=>{ ctx.strokeStyle=stroke; ctx.lineWidth=lw; ctx.lineCap='square'; ctx.beginPath();
    ctx.moveTo(x,y); ctx.lineTo(x+W,y+H); ctx.moveTo(x,y+H); ctx.lineTo(x+W,y); ctx.stroke(); };
  const txt=(t,tx,ty,sz,c,w,fam,al,bl)=>{ ctx.font=`${w||700} ${sz}px ${fam||FS}`; ctx.fillStyle=c; ctx.textAlign=al||'center'; ctx.textBaseline=bl||'middle'; ctx.fillText(t,tx,ty); };
  const cross=(cx,cy,k,c,w)=>{ box(cx-k,cy-w/2,k*2,w,c); box(cx-w/2,cy-k,w,k*2,c); };
  /* each panel's column.row in its top-left corner, small enough to stay out of the way */
  const ids=(c,minPx)=>{ const fs=R(Math.max(7,Math.min(m*.13,26))); if(m<(minPx||44)) return;
    ctx.font=`600 ${fs}px ${FM}`; ctx.fillStyle=c; ctx.textAlign='left'; ctx.textBaseline='top';
    const ed=Math.max(4,R(u*4))+2;                         /* clear of the border band on the outside panels */
    cells((i,j,cx,cy)=>ctx.fillText(`${i+1}.${j+1}`,cx+fs*.55+(i?0:ed),cy+fs*.45+(j?0:ed))); };
  const mx=x+W/2, my=y+H/2, rad=big/2, cxp=R(mx), cyp=R(my);
  ctx.save(); ctx.beginPath(); ctx.rect(x,y,W,H); ctx.clip();
  if(style==='cabinets'){                                   /* panel IDs: checkered panels, each with its column.row and pixel origin */
    cells((i,j,cx,cy,w,h)=>{
      box(cx,cy,w,h,'#07080b');
      const g=ctx.createLinearGradient(cx,cy,cx,cy+h); g.addColorStop(0,pmRGBA(col,(i+j)%2?.62:.4)); g.addColorStop(1,pmRGBA(col,(i+j)%2?.46:.28));
      box(cx,cy,w,h,g); });
    seams('#ffffff',px);
    const f2=Math.min(cw*.3,ch*.26), f3=Math.max(7,f2*.32), sub=ch>=48&&cw>=48;
    cells((i,j,cx,cy,w,h)=>{ const tx=cx+w/2, ty=cy+h/2;
      txt(`${i+1}.${j+1}`,tx,ty-(sub?f3*.75:0),f2,'#fff',700);
      if(sub) txt(`${i*cw}, ${j*ch}`,tx,ty+f2*.5+f3*.35,f3,'rgba(255,255,255,.7)',500,FM); });
  } else if(style==='grid'){                                /* alignment: every panel edge lit, centre lines with ticks, circles, diagonals */
    box(x,y,W,H,'#000');
    cells((i,j,cx,cy,w,h)=>{ if((i+j)%2) box(cx,cy,w,h,'#14161b');
      ctx.strokeStyle='#fff'; ctx.lineWidth=px; ctx.strokeRect(cx+px/2,cy+px/2,w-px,h-px);   /* each panel's own outer pixels */
      cross(R(cx+w/2),R(cy+h/2),R(m*.08),pmRGBA(col,.95),px); });
    diag(pmRGBA(col,.8),px*2);
    ring(mx,my,rad*.97,'#fff',px*3); ring(mx,my,rad*.66,'rgba(255,255,255,.8)',px*2); ring(mx,my,rad*.33,'rgba(255,255,255,.7)',px*2);
    const cr=big*.12, ci=cr+m*.25;                           /* corner circles show geometry and overscan */
    [[x+ci,y+ci],[x+W-ci,y+ci],[x+ci,y+H-ci],[x+W-ci,y+H-ci]].forEach(([cx,cy])=>{ ring(cx,cy,cr,'#fff',px*2); cross(R(cx),R(cy),R(cr*.3),'#fff',px); });
    box(cxp-px,y,px*2,H,col); box(x,cyp-px,W,px*2,col);     /* centre lines, with a tick every quarter panel */
    const tk=Math.max(4,m*.08); ctx.fillStyle=col;
    for(let q=0;q<=cols*4;q++){ const l=q%4?tk/2:tk; box(x+q*cw/4-px/2,cyp-l,px,l*2,col); }
    for(let q=0;q<=rows*4;q++){ const l=q%4?tk/2:tk; box(cxp-l,y+q*ch/4-px/2,l*2,px,col); }
    ring(mx,my,Math.max(3,m*.12),col,px*2); ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(mx,my,Math.max(1.5,px*2),0,Math.PI*2); ctx.fill();
  } else if(style==='spectrum'){                            /* full hue sweep, lighter at the top and deeper at the bottom */
    const g=ctx.createLinearGradient(x,0,x+W,0);
    ['#ff1a1a','#ffb000','#f5ff00','#19e04a','#00d5ff','#2a5bff','#b026ff','#ff1a8c'].forEach((c,i,a)=>g.addColorStop(i/(a.length-1),c));
    box(x,y,W,H,g);
    const v=ctx.createLinearGradient(0,y,0,y+H); v.addColorStop(0,'rgba(255,255,255,.45)'); v.addColorStop(.42,'rgba(255,255,255,0)'); v.addColorStop(.58,'rgba(0,0,0,0)'); v.addColorStop(1,'rgba(0,0,0,.7)');
    box(x,y,W,H,v);
    seams('rgba(0,0,0,.35)',px);
    diag('rgba(255,255,255,.55)',Math.max(2,u*1.5)); ring(mx,my,rad*.92,'#fff',Math.max(3,u*3.5)); ring(mx,my,rad*.46,'rgba(255,255,255,.6)',Math.max(2,u*1.5));
    cross(cxp,cyp,R(m*.25),'#fff',px*2);
  } else if(style==='sunburst'){                            /* rays from the centre in the screen colour, with rings */
    box(x,y,W,H,'#06070a');
    const far=Math.hypot(W,H)/2, n=48;
    for(let k=0;k<n;k+=2){ const a0=k/n*Math.PI*2-Math.PI/2, a1=(k+1)/n*Math.PI*2-Math.PI/2;
      ctx.fillStyle=pmRGBA(col,.92); ctx.beginPath(); ctx.moveTo(mx,my); ctx.arc(mx,my,far,a0,a1); ctx.closePath(); ctx.fill(); }
    const fade=ctx.createRadialGradient(mx,my,rad*.08,mx,my,far); fade.addColorStop(0,'rgba(6,7,10,0)'); fade.addColorStop(1,'rgba(6,7,10,.55)');
    box(x,y,W,H,fade);
    [.25,.5,.75].forEach(k=>ring(mx,my,rad*k,'rgba(255,255,255,.4)',Math.max(2,u*1.5))); ring(mx,my,rad*.97,'#fff',Math.max(3,u*3));
    seams('rgba(0,0,0,.45)',px);
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(mx,my,Math.max(3,rad*.035),0,Math.PI*2); ctx.fill();
  } else if(style==='quad'){                                /* four coloured quarters, named, so a swapped or flipped feed shows at once */
    const Q=[['TOP LEFT','#3b82f6'],['TOP RIGHT','#10b981'],['BOTTOM LEFT','#f59e0b'],['BOTTOM RIGHT','#ef4444']], hw=R(W/2), hh=R(H/2);
    Q.forEach(([t,c],k)=>{ const qx=x+(k%2?hw:0), qy=y+(k>1?hh:0), qw=k%2?W-hw:hw, qh=k>1?H-hh:hh;
      box(qx,qy,qw,qh,'#07080b');
      const g=ctx.createLinearGradient(qx,qy,qx+qw,qy+qh); g.addColorStop(0,pmRGBA(c,.88)); g.addColorStop(1,pmRGBA(c,.62));
      box(qx,qy,qw,qh,g);
      const fs=Math.max(9,Math.min(qh*.1,qw*.085)), pad=Math.max(fs*.9,m*.35), tx=qx+(k%2?qw-pad:pad), ty=qy+(k>1?qh-pad:pad);
      txt(t,tx,ty,fs,'#fff',800,FS,k%2?'right':'left',k>1?'bottom':'top'); });
    seams('rgba(255,255,255,.22)',px);
    cells((i,j,cx,cy,w,h)=>{ if((i+j)%2) box(cx,cy,w,h,'rgba(255,255,255,.06)'); });
    box(cxp-px,y,px*2,H,'#fff'); box(x,cyp-px,W,px*2,'#fff');
  } else if(style==='outline'){                             /* edges: every border pixel lit, arrows and names on each side */
    box(x,y,W,H,'#06070a');
    cells((i,j,cx,cy,w,h)=>box(cx,cy,w,h,pmRGBA(col,(i+j)%2?.26:.14)));
    seams(pmRGBA(col,.7),px);
    /* edge ladder from the outside in: white, black, colour, black, white, so a lost row or column shows */
    [['#fff',0],[col,2],['#fff',4]].forEach(([c,k])=>{ ctx.fillStyle=c;
      ctx.fillRect(x+k,y+k,W-k*2,1); ctx.fillRect(x+k,y+H-k-1,W-k*2,1); ctx.fillRect(x+k,y+k,1,H-k*2); ctx.fillRect(x+W-k-1,y+k,1,H-k*2); });
    const e=6, ah=Math.max(m*.5,big*.06), fs=Math.max(9,Math.min(big*.07,W*.09));
    const sy=W<H*1.3?y+H*.24:my;                            /* on narrow screens LEFT and RIGHT sit above the name card */
    ctx.fillStyle='#fff';
    [[mx,y+e,0,1],[mx,y+H-e,0,-1],[x+e,sy,1,0],[x+W-e,sy,-1,0]].forEach(([ax,ay,dx,dy])=>{   /* arrows point out at each edge */
      ctx.beginPath(); ctx.moveTo(ax,ay); ctx.lineTo(ax+dx*ah-dy*ah*.8,ay+dy*ah+dx*ah*.8); ctx.lineTo(ax+dx*ah+dy*ah*.8,ay+dy*ah-dx*ah*.8); ctx.closePath(); ctx.fill(); });
    const lo=e+ah+fs*.75;
    txt('TOP',mx,y+lo,fs,'#fff',800); txt('BOTTOM',mx,y+H-lo,fs,'#fff',800);
    ctx.save(); ctx.translate(x+lo,sy); ctx.rotate(-Math.PI/2); txt('LEFT',0,0,fs,'#fff',800); ctx.restore();
    ctx.save(); ctx.translate(x+W-lo,sy); ctx.rotate(Math.PI/2); txt('RIGHT',0,0,fs,'#fff',800); ctx.restore();
    const bl=Math.max(m*.8,big*.1), ins=e+m*.15, bw=Math.max(3,R(u*4));   /* corner brackets */
    [[x,y,1,1],[x+W,y,-1,1],[x,y+H,1,-1],[x+W,y+H,-1,-1]].forEach(([qx,qy,sx,sy])=>{
      box(sx>0?qx+ins:qx-ins-bl,sy>0?qy+ins:qy-ins-bw,bl,bw,col); box(sx>0?qx+ins:qx-ins-bw,sy>0?qy+ins:qy-ins-bl,bw,bl,col); });
    cross(cxp,cyp,R(m*.3),'#fff',px*2); ring(mx,my,Math.max(4,m*.22),'#fff',Math.max(1,px*2));
  } else if(style==='hex'){                                 /* honeycomb in the screen colour, glowing from the centre */
    box(x,y,W,H,'#06070a');
    const r=Math.max(6,m*.3), hx=r*Math.sqrt(3), far=Math.hypot(W,H)/2;
    for(let j=0,yy=y-r;yy<y+H+r;j++,yy+=r*1.5) for(let xx=x-hx+(j%2?hx/2:0);xx<x+W+hx;xx+=hx){
      const d=Math.hypot(xx-mx,yy-my)/far, a=.32+.66*Math.pow(1-Math.min(1,d),1.5);
      ctx.beginPath(); for(let k=0;k<6;k++){ const t=Math.PI/3*k+Math.PI/6, qx=xx+r*.9*Math.cos(t), qy=yy+r*.9*Math.sin(t); k?ctx.lineTo(qx,qy):ctx.moveTo(qx,qy); }
      ctx.closePath(); ctx.fillStyle=pmRGBA(col,a); ctx.fill(); }
    seams('rgba(255,255,255,.28)',px);
    ring(mx,my,rad*.92,'#fff',Math.max(3,u*3));
  } else if(style==='bars'){                                /* SMPTE-style bars with reverse strip and PLUGE */
    const bw=W/7, bh=R(H*.67), mh=R(H*.08), ly=y+bh+mh;
    ['#bfbfbf','#bfbf00','#00bfbf','#00bf00','#bf00bf','#bf0000','#0000bf'].forEach((c,i)=>box(x+i*bw,y,bw,bh,c));
    ['#0000bf','#131313','#bf00bf','#131313','#00bfbf','#131313','#bfbfbf'].forEach((c,i)=>box(x+i*bw,y+bh,bw,mh,c));
    const lh=y+H-ly, w5=bw*5/4; let bx=x;
    ['#00214c','#ffffff','#32006a','#131313'].forEach(c=>{ box(bx,ly,w5,lh,c); bx+=w5; });
    ['#090909','#131313','#1d1d1d'].forEach(c=>{ box(bx,ly,bw/3,lh,c); bx+=bw/3; });   /* PLUGE: below, at and above black */
    box(bx,ly,x+W-bx,lh,'#131313');
  } else {                                                  /* classic: the screen's colour, checkered panels, seams, circle and diagonals */
    box(x,y,W,H,'#07080b');
    const g=ctx.createLinearGradient(x,y,x+W,y+H); g.addColorStop(0,pmRGBA(col,.9)); g.addColorStop(1,pmRGBA(col,.6));
    box(x,y,W,H,g);
    cells((i,j,cx,cy,w,h)=>{ if((i+j)%2) box(cx,cy,w,h,'rgba(0,0,0,.24)'); });
    seams('rgba(255,255,255,.55)',px);
    ids('rgba(255,255,255,.62)');
    diag('rgba(255,255,255,.85)',Math.max(2,u*2)); ring(mx,my,rad*.92,'#fff',Math.max(3,u*4)); ring(mx,my,rad*.46,'rgba(255,255,255,.55)',Math.max(2,u*1.5));
    cross(cxp,cyp,R(m*.3),'#fff',px*2);
  }
  /* cabinets switched off in Wall Mapper are not lit */
  (s.off||[]).forEach(t=>{ const [r,c]=t.split(':').map(Number); if(r>=rows||c>=cols) return;
    const cx=pxX(c), cy=pxY(r), w=pxX(c+1)-cx, h=pxY(r+1)-cy;
    box(cx,cy,w,h,'#050608');
    ctx.strokeStyle='#2a2d36'; ctx.lineWidth=u; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+w,cy+h); ctx.moveTo(cx+w,cy); ctx.lineTo(cx,cy+h); ctx.stroke(); });
  /* border: the outermost LED pixel white, then a band of the screen's colour; bars keep a thin edge */
  const ex=style==='outline'?0:style==='bars'?Math.max(1,R(u)):Math.max(3,R(u*4));
  if(ex){ const k=style==='bars'?0:1;
    if(k){ ctx.fillStyle='#fff'; ctx.fillRect(x,y,W,1); ctx.fillRect(x,y+H-1,W,1); ctx.fillRect(x,y,1,H); ctx.fillRect(x+W-1,y,1,H); }
    ctx.fillStyle=col; ctx.fillRect(x+k,y+k,W-2*k,ex); ctx.fillRect(x+k,y+H-k-ex,W-2*k,ex); ctx.fillRect(x+k,y+k,ex,H-2*k); ctx.fillRect(x+W-k-ex,y+k,ex,H-2*k); }
  /* top-left marker: shows straight away if a slice is flipped or rotated */
  const t=R(Math.min(m*.45,W*.2,H*.2)), o2=style==='outline'?6:ex+1;
  ctx.fillStyle=style==='bars'||style==='spectrum'||style==='quad'?'#ffffff':col==='#ffffff'?'#000':'#fff';
  ctx.beginPath(); ctx.moveTo(x+o2,y+o2); ctx.lineTo(x+o2+t,y+o2); ctx.lineTo(x+o2,y+o2+t); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/* labels on a rounded card */
function pmLabels(ctx,o,x,y,where,withSize){
  const size=pmOf().labels||'large'; if(size==='off') return;
  const f=({large:1,medium:.72,small:.48}[size]||1)*(o._boost||1), s=o.s, W=o.W, H=o.H, maxw=W*0.86;
  const lines=[{t:o.name.toUpperCase(),sz:Math.min(210,H*0.13,W*.16)*f,w:700,fam:FS,c:'#fff'},
    {t:`${W} × ${H}`,sz:Math.min(84,H*0.062)*f,w:500,fam:FM,c:'#fff'},
    {t:`${s.cols} panel${s.cols===1?'':'s'} wide × ${s.rows} tall`,sz:Math.min(60,H*0.046)*f,w:400,fam:FS,c:'rgba(255,255,255,.75)'}];
  if(withSize) lines.push({t:`${ftIn(s.cols*o.p.wmm)} W × ${ftIn(s.rows*o.p.hmm)} H`,sz:Math.min(46,H*0.045)*f,w:500,fam:FS,c:'#9fe3ff'});
  (where||[]).forEach(t=>lines.push({t,sz:Math.min(72,H*0.056)*f,w:500,fam:FM,c:'#ffd166'}));
  lines.forEach(l=>{ for(let k=0;k<40;k++){ ctx.font=`${l.w} ${l.sz}px ${l.fam}`; if(ctx.measureText(l.t).width<=maxw||l.sz<5) break; l.sz*=.93; } });
  const gap=f*Math.min(10,H*.01), pad=Math.max(8,Math.min(40,H*.035))*f;
  let tw=0, th=0;
  lines.forEach(l=>{ ctx.font=`${l.w} ${l.sz}px ${l.fam}`; tw=Math.max(tw,ctx.measureText(l.t).width); th+=l.sz*1.22+gap; }); th-=gap;
  if(th+pad*1.8>H*.94){ const r=(H*.94-pad*1.8)/th; lines.forEach(l=>l.sz*=Math.max(.3,r)); th=lines.reduce((a,l)=>a+l.sz*1.22+gap,0)-gap;
    tw=0; lines.forEach(l=>{ ctx.font=`${l.w} ${l.sz}px ${l.fam}`; tw=Math.max(tw,ctx.measureText(l.t).width); }); }
  const cw=Math.min(W*.94,tw+pad*2.4), chh=Math.min(H*.94,th+pad*1.8);
  const cx=x+W/2-cw/2, cy=y+H/2-chh/2;
  const rr=Math.min(chh*.2,pad*1.4);
  ctx.save(); ctx.shadowColor='rgba(0,0,0,.45)'; ctx.shadowBlur=pad*1.2; ctx.shadowOffsetY=pad*.25;
  roundRect(ctx,cx,cy,cw,chh,rr); ctx.fillStyle=pmPat(pmOf().pattern)==='cabinets'?'#06070a':'rgba(6,7,10,.86)'; ctx.fill(); ctx.restore();
  ctx.save(); roundRect(ctx,cx,cy,cw,chh,rr); ctx.clip();      /* the screen's colour along the top of the card */
  ctx.fillStyle=o.col; ctx.fillRect(cx,cy,cw,Math.max(2,pad*.18)); ctx.restore();
  roundRect(ctx,cx,cy,cw,chh,rr); ctx.strokeStyle='rgba(255,255,255,.16)'; ctx.lineWidth=Math.max(1,pad*.05); ctx.stroke();
  let yy=cy+pad*.9; ctx.textAlign='center'; ctx.textBaseline='top';
  lines.forEach(l=>{ ctx.font=`${l.w} ${l.sz}px ${l.fam}`; ctx.fillStyle=l.c; ctx.fillText(l.t,x+W/2,yy); yy+=l.sz*1.22+gap; });
}
function pmDrawSurface(ctx,o,x,y,where,detail,withSize){
  ctx.save(); pmPaint(ctx,o,x,y,pmOf().pattern); pmLabels(ctx,o,x,y,where,withSize); ctx.restore();
}
/* small live previews for the pattern picker */
function pmSwatches(){
  const host=document.getElementById('pmPats'); if(!host) return;
  const pm=pmOf(), demo={s:{cols:4,rows:2,off:[]},W:384,H:216,cw:96,ch:108,col:pmCol(0),name:'A',p:{wmm:500,hmm:500}};
  host.innerHTML=PM_PATTERNS.map(([k,l])=>`<button class="pmpat ${pmPat(pm.pattern)===k?'on':''}" onclick="pmSet('pattern','${k}')"><canvas width="384" height="216" data-p="${k}"></canvas><span>${l}</span></button>`).join('');
  host.querySelectorAll('canvas').forEach(c=>pmPaint(c.getContext('2d'),demo,0,0,c.dataset.p));
  document.querySelectorAll('#pmPal button').forEach(b=>b.classList.toggle('on',b.dataset.v===(pm.palette||'vivid')));
  const ls=document.getElementById('pmLab'); if(ls) ls.value=pm.labels||'large';
}

const pmWhereComp=o=>[(o.iw!==o.W||o.ih!==o.H)?`Input ${o.iw} × ${o.ih}  at  X ${o.ix}   Y ${o.iy}`:`X ${o.ix}   Y ${o.iy}`];
function pmDrawIn(ctx,o,detail,withSize){
  ctx.save(); ctx.translate(o.ix,o.iy); ctx.scale(o.iw/o.W,o.ih/o.H);
  pmDrawSurface(ctx,o,0,0,pmWhereComp(o),detail,withSize);
  ctx.restore();
}
const pmWhereOut=o=>[`X ${o.ox}   Y ${o.oy}`];
function pmCompCanvas(M){
  const c=document.createElement('canvas'); c.width=M.compW; c.height=M.compH;
  const x=c.getContext('2d'); pmDead(x,M.compW,M.compH);
  M.L.forEach(o=>pmDrawIn(x,o,true));
  return c;
}
function pmOutCanvas(M,out){
  const c=document.createElement('canvas'); c.width=out.W; c.height=out.H;
  const x=c.getContext('2d'); pmDead(x,out.W,out.H);
  M.L.filter(o=>o.out===out.n).forEach(o=>pmDrawSurface(x,o,o.ox,o.oy,pmWhereOut(o),true));
  return c;
}
/* one screen on its own, at its exact size — a test pattern for a single slice */
function pmSliceCanvas(M,o){
  const c=document.createElement('canvas'); c.width=o.W; c.height=o.H;
  pmDrawSurface(c.getContext('2d'),o,0,0,pmWhereOut(o),true);
  return c;
}
/* one sheet for the crew */
/* overview outputs: each up to 560 px tall and never wider than the page, wrapping onto new rows */
function pmOutLayout(M,W){
  const maxW=W-160, TH=560, gap=70, lab=66, items=[]; let cx=0, cy=0, rowH=0;
  M.outs.forEach(o=>{
    const sc=Math.min(1,maxW/o.W,TH/o.H), w=o.W*sc, h=o.H*sc;
    if(cx>0&&cx+w>maxW){ cy+=rowH+lab+gap; cx=0; rowH=0; }
    items.push({o,x:cx,y:cy,sc}); cx+=w+gap; rowH=Math.max(rowH,h);
  });
  return {items,h:items.length?cy+rowH+lab:0};
}
function pmOverviewCanvas(M){
  const W=3400, lay=pmOutLayout(M,W);
  const compH0=M.compH*((W-160)/Math.max(1,M.compW));
  const H0=Math.ceil(700+compH0+lay.h+M.slices.length*62+M.outs.reduce((a,o)=>a+o.groups.length,0)*50+M.warn.length*48+400);
  const c=document.createElement('canvas'); c.width=W; c.height=H0;
  const x=c.getContext('2d'); x.fillStyle='#12141a'; x.fillRect(0,0,W,H0);
  const t=(s,px,py,sz,col,bold,mono)=>{ x.font=`${bold?700:400} ${sz}px ${mono?FM:FS}`; x.fillStyle=col; x.textBaseline='top'; x.fillText(s,px,py); };
  const sec=(y,s)=>{ t(s,80,y,40,'#ffd65a',1); x.fillStyle='#3c4250'; x.fillRect(80,y+60,W-160,2); };
  const pr=[...new Set(M.L.map(o=>o.unit&&unitProc(o.unit).model).filter(Boolean))];
  t(`${(S.name||'Untitled Project').toUpperCase()} — PIXEL MAP`,80,60,76,'#fff',1);
  t([S.venue,`composition ${M.compW} × ${M.compH}`,`${M.outs.length} output${M.outs.length===1?'':'s'}`,
     `${units().length} × ${pr.join(', ')||'processor'}`,`${capTag()}`].filter(Boolean).join('  ·  '),80,160,34,'#a0aab9',0);
  let y=250; sec(y,`RESOLUME COMPOSITION  ·  ${M.compW} × ${M.compH}`);
  const cw=W-160, sc=cw/M.compW, ch=M.compH*sc;
  x.save(); x.translate(80,y+80); x.scale(sc,sc); pmDead(x,M.compW,M.compH);
  M.L.forEach(o=>{ const eff=sc*(o.iw/o.W), nat=Math.min(150,o.H*0.13);   /* readable on the sheet: names at least 34 px */
    o._boost=Math.max(1,34/Math.max(1,nat*eff)); pmDrawIn(x,o,false,true); delete o._boost; }); x.restore();
  x.strokeStyle='#5a606e'; x.lineWidth=2; x.strokeRect(80,y+80,cw,ch);
  y+=80+ch+70; sec(y,'OUTPUTS');
  y+=90;
  lay.items.forEach(({o,x:lx,y:ly,sc})=>{
    const ox=80+lx, oy=y+ly;
    t(`OUTPUT ${o.n}`,ox,oy,40,'#fff',1);
    t(`${o.W} × ${o.H}`,ox+230,oy+6,30,'#a0aab9',0,1);
    x.save(); x.translate(ox,oy+66); x.scale(sc,sc); pmDead(x,o.W,o.H);
    M.L.filter(q=>q.out===o.n).forEach(q=>pmDrawSurface(x,q,q.ox,q.oy,pmWhereOut(q),false,true)); x.restore();
    x.strokeStyle='#5a606e'; x.lineWidth=2; x.strokeRect(ox,oy+66,o.W*sc,o.H*sc);
  });
  y+=lay.h+40; sec(y,'SLICES  ·  Resolume Advanced Output');
  y+=90;
  const cols=[80,470,780,1090,1400,1830,1990,2300,2680], hd=['SLICE','INPUT  X, Y','INPUT  W × H','LED PIXELS','SIZE  W × H','OUTPUT','OUTPUT  X, Y','PROCESSOR','PANEL'];
  hd.forEach((h,i)=>t(h,cols[i],y,26,'#8c96a5',1)); y+=50;
  M.slices.forEach(o=>{
    x.fillStyle='#1a1d25'; x.fillRect(80,y-6,W-160,56); x.fillStyle=o.col; x.fillRect(80,y-6,12,56);
    const v=[o.name,`${o.ix}, ${o.iy}`,`${o.iw} × ${o.ih}`,`${o.W} × ${o.H}`,`${ftIn(o.s.cols*o.p.wmm)} × ${ftIn(o.s.rows*o.p.hmm)}`,
      String(o.out),`${o.ox}, ${o.oy}`,o.unit?unitLabel(o.unit):'—',`${o.p.model} · ${o.s.cols} × ${o.s.rows}`];
    v.forEach((s,i)=>t(s,cols[i]+(i?0:24),y,32,'#ebeef4',i===0,i>0)); y+=62;
  });
  y+=50; sec(y,'PROCESSOR INPUTS'); y+=90;
  M.outs.forEach(o=>{ o.groups.forEach((g,gi)=>{
    const where=g.items.map(q=>`${q.name} at X ${q.ox}`).join(' · ');
    t(`${g.name.padEnd(16)} ${gi===0?`input ← Output ${o.n}`:`loop from ${o.groups[0].name}`}   EDID ${o.W} × ${o.H}   ${where}`,80,y,30,'#d7dce6',0,1); y+=50; }); });
  y+=10;
  if(M.warn.length){ y+=20; M.warn.forEach(w=>{ t('!  '+w,80,y,30,'#ff8a8a',0); y+=48; }); }
  const out=document.createElement('canvas'); out.width=W; out.height=y+60;
  out.getContext('2d').drawImage(c,0,0); return out;
}

