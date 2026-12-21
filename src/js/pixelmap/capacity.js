/* ========================= PIXEL MAP · CAPACITY ========================= */
/* What one processor can take: its own pixel rating, its input's limit and its port count. */
const scrPx=s=>{ const p=panelById(s.panelId); return p?s.cols*p.pw*s.rows*p.ph:0; };
const scrW=s=>{ const p=panelById(s.panelId); return p?s.cols*p.pw:0; };
const scrH=s=>{ const p=panelById(s.panelId); return p?s.rows*p.ph:0; };
const scrRuns=s=>s.runs.filter(r=>runInUse(s,r)).length;
/* A modular chassis (H5) takes its own input per output card, so with a card given
   the limits are that card's, not one input for the whole processor. */
function pmCapPx(u,c){ const pr=unitProc(u);
  const cap=c&&pr.ncards?Math.round(pr.cardPx*bitFactor(pr)):(pr&&pr.total)?procCap(pr):Infinity;
  return Math.min(cap,pmOf().outPx); }
function pmCapPorts(u,c){ const pr=unitProc(u); return c&&pr.ncards?pr.cardPorts:(pr&&pr.ports)?Math.min(pr.ports,SLOTS):SLOTS; }
const cardName=(u,c)=>c?`${unitLabel(u)} card ${c}`:unitLabel(u);
const fmtM=v=>(v/1e6).toFixed(2)+' M';
function pmFitsOne(list,u,c){
  const pm=pmOf(); if(!list.length) return true;
  if(list.reduce((a,x)=>a+scrPx(x),0)>pmCapPx(u,c)) return false;
  if(list.reduce((a,x)=>a+scrRuns(x),0)>pmCapPorts(u,c)) return false;
  if(list.some(x=>scrH(x)>pm.outH)) return true;   /* taller than an output: its own note, and no number of processors fixes it */
  const pk=pmPackBlocks(list.map((x,i)=>({w:scrW(x),h:scrH(x),i})),pm.outW,pm.outH);
  return !!pk&&pk.W*pk.H<=pm.outPx;
}
/* does this list of screens fit one processor? on a modular one, spread biggest first over its cards */
function unitFits(list,u){
  const pr=unitProc(u); if(!pr.ncards) return pmFitsOne(list,u);
  const bins=Array.from({length:pr.ncards},()=>[]);
  return list.slice().sort((a,b)=>scrPx(b)-scrPx(a)).every(s=>{
    const k=bins.findIndex((b,j)=>pmFitsOne(b.concat([s]),u,j+1)); if(k<0) return false; bins[k].push(s); return true; });
}
/* every problem, with what it would take to fix it */
function pmAudit(){
  const pm=pmOf(), out=[];
  S.screens.forEach(s=>{
    if(!panelById(s.panelId)) return;
    const u=unitOf(s), c=cardOf(s), cap=pmCapPx(u,c), ports=pmCapPorts(u,c), why=[];
    const nW=Math.ceil(scrW(s)/pm.outW), nP=Math.ceil(scrPx(s)/cap), nR=Math.ceil(scrRuns(s)/ports);
    if(nW>1) why.push(`${scrW(s)} px wide, an output takes ${pm.outW}`);
    if(nP>1) why.push(`${fmtM(scrPx(s))} px, one ${c?'output card':unitProc(u).model||'processor'} takes ${fmtM(cap)}`);
    if(nR>1) why.push(`${scrRuns(s)} data runs, one ${c?'output card':'processor'} has ${ports} ports`);
    const n=Math.min(Math.max(nW,nP,nR),s.cols);
    if(n>1) out.push({kind:'split',id:s.id,n,title:`${(s.name||'Screen').trim()} is too big for one processor`,
      detail:why.join(' · ')+`. Split it into ${n} sections, each on its own processor.`});
    else if(scrH(s)>pm.outH) out.push({kind:'note',title:`${(s.name||'Screen').trim()} is ${scrH(s)} px tall`,
      detail:`An output takes ${pm.outH}. Raise the output height limit.`});
  });
  const splitIds=new Set(out.filter(i=>i.kind==='split').map(i=>i.id));
  units().forEach(u=>{
    const all=S.screens.filter(x=>unitOf(x)===u&&panelById(x.panelId)), pr=unitProc(u);
    if(pr.ncards){                                 /* each card is its own input: check them one by one */
      for(let c=1;c<=pr.ncards;c++){
        const ss=all.filter(x=>cardOf(x)===c);
        if(!ss.length||ss.some(x=>splitIds.has(x.id))||pmFitsOne(ss,u,c)) continue;
        const px=ss.reduce((a,x)=>a+scrPx(x),0), runs=ss.reduce((a,x)=>a+scrRuns(x),0), why=[];
        if(px>pmCapPx(u,c)) why.push(`${fmtM(px)} px against ${fmtM(pmCapPx(u,c))}`);
        if(runs>pmCapPorts(u,c)) why.push(`${runs} data runs against ${pmCapPorts(u,c)} ports`);
        if(!why.length) why.push(`its screens don't fit one ${pm.outW} × ${pm.outH} output`);
        out.push({kind:'note',title:`${cardName(u,c)} is overloaded`,detail:why.join(' · ')+'. Move a screen to another output card.'});
      }
      return;
    }
    const ss=all;
    if(!ss.length||ss.some(x=>splitIds.has(x.id))||pmFitsOne(ss,u)) return;
    const px=ss.reduce((a,x)=>a+scrPx(x),0), runs=ss.reduce((a,x)=>a+scrRuns(x),0);
    const why=[];
    if(px>pmCapPx(u)) why.push(`${fmtM(px)} px against ${fmtM(pmCapPx(u))}`);
    if(runs>pmCapPorts(u)) why.push(`${runs} data runs against ${pmCapPorts(u)} ports`);
    if(!why.length) why.push(`its screens don't fit one ${pm.outW} × ${pm.outH} output`);
    const need=pmRebalancePlan(u).length;
    out.push({kind:'rebalance',id:u.id,title:`${unitLabel(u)} is overloaded`,
      detail:why.join(' · ')+`. Spread its screens across ${need} processors.`});
  });
  return out;
}
/* biggest screens first, each into the first processor with room */
function pmRebalancePlan(u){
  const ss=S.screens.filter(x=>unitOf(x)===u&&panelById(x.panelId)).sort((a,b)=>scrPx(b)-scrPx(a));
  const bins=[[]];
  ss.forEach(s=>{ let b=bins.find(b=>unitFits(b.concat([s]),u)); if(!b){ b=[]; bins.push(b); } b.push(s); });
  return bins.filter(b=>b.length);
}
function pmRebalance(u){
  const plan=pmRebalancePlan(u); let added=0;
  const idle=units().filter(x=>x!==u&&x.procId===u.procId&&!S.screens.some(q=>unitOf(q)===x));
  plan.forEach((list,i)=>{
    let tgt=u;
    if(i>0){ tgt=idle.shift(); if(!tgt){ tgt=addUnit(u.procId); added++; } }   /* reuse an idle processor of the same model first */
    list.forEach(s=>{ s.procRef=tgt.id; s.procId=u.procId; });
  });
  return added;
}
/* move a data run to another slot, carrying its backup pairing and any manual port */
function pmMoveRun(s,i,j){
  const a=s.runs[i], b=s.runs[j]; b.tiles=a.tiles; a.tiles=[]; if(a.pname){ b.pname=a.pname; delete a.pname; }
  const bk=bkOf(s), P={};
  Object.entries(bk.pairs||{}).forEach(([k,v])=>{ P[k===a.id?b.id:k]=v===a.id?b.id:v; }); bk.pairs=P;
  if(s.portMap&&s.portMap[a.id]){ s.portMap[b.id]=s.portMap[a.id]; delete s.portMap[a.id]; }
}
/* two screens on one processor can't share a port: move any clash to the next free slot */
function pmFixPorts(){
  let moved=0;
  units().forEach(u=>{
    const taken=new Set();
    S.screens.filter(x=>unitOf(x)===u).forEach(s=>{
      s.runs.forEach((r,i)=>{
        if(!runInUse(s,r)) return;
        const c=cardOf(s)+':';
        if(!taken.has(c+i)){ taken.add(c+i); return; }
        const j=[...Array(SLOTS).keys()].find(k=>!taken.has(c+k)&&!runInUse(s,s.runs[k]));
        if(j==null) return;
        pmMoveRun(s,i,j); taken.add(c+j); moved++;
      });
    });
  });
  return moved;
}
/* cut a screen into side-by-side sections along cabinet columns, keeping every mapping */
function pmSplitScreen(s,n){
  const per=Math.ceil(s.cols/n), idx=S.screens.indexOf(s), base=(s.name||'Screen').trim(), parts=[];
  const L='ABCDEFGHIJ';
  for(let k=0;k*per<s.cols;k++){
    const c0=k*per, c1=Math.min(s.cols,c0+per);
    const q=colSlice(s,c0,c1);
    if(k>0) q.id=uid('s');
    q.name=`${base} ${L[k]||k+1}`;
    parts.push(q);
  }
  for(let k=1;k<parts.length;k++){ parts[k].x=parts[k-1].x+sbox(parts[k-1]).w; parts[k].y=parts[k-1].y; }
  S.screens.splice(idx,1,...parts);
  const pm=pmOf(); delete pm.pos[s.id];
  return parts;
}
function pmApplyFixes(list){
  let split=0, added=0;
  list.filter(i=>i.kind==='split').forEach(i=>{
    const s=S.screens.find(x=>x.id===i.id); if(!s) return;
    const parts=pmSplitScreen(s,i.n); split++;
    const u=unitOf(parts[0]);                     /* each section on its own processor where needed */
    parts.forEach((p,k)=>{ if(k>0&&!unitFits(S.screens.filter(x=>unitOf(x)===u&&panelById(x.panelId)),u)){
      let nu=units().find(x=>x!==u&&x.procId===u.procId&&!S.screens.some(q=>unitOf(q)===x));
      if(!nu){ nu=addUnit(u.procId); added++; } p.procRef=nu.id; } });
  });
  pmFixPorts();
  list.filter(i=>i.kind==='rebalance').forEach(i=>{ const u=units().find(x=>x.id===i.id); if(u) added+=pmRebalance(u); });
  /* a split can leave a processor still overloaded: settle everything */
  for(let pass=0;pass<4;pass++){
    const more=pmAudit().filter(i=>i.kind==='rebalance'); if(!more.length) break;
    more.forEach(i=>{ const u=units().find(x=>x.id===i.id); if(u) added+=pmRebalance(u); });
  }
  units().forEach(u=>cardBalance(u));            /* modular processors: spread over their cards */
  const moved=pmFixPorts();
  return {split,added,moved};
}
function pmFix(kind,id){
  const list=kind==='all'?pmAudit().filter(i=>i.kind!=='note'):pmAudit().filter(i=>i.kind===kind&&i.id===id);
  if(!list.length) return;
  pushUndo('pixel map fix');
  const r=pmApplyFixes(list), at=undoStack.length;
  normalize(); cur=Math.min(cur,S.screens.length-1);
  renderTabs(); syncForm(); renderSlots(); renderSide(); redraw(); pmSync(); save();
  const bits=[];
  if(r.split) bits.push(`split ${r.split} screen${r.split===1?'':'s'}`);
  if(r.added) bits.push(`added ${r.added} processor${r.added===1?'':'s'}`);
  if(r.moved) bits.push(`moved ${r.moved} run${r.moved===1?'':'s'} to free ports`);
  pmLastFix=bits.length?{at,text:bits.join(', ')}:null;
  pmSync();
  setStatus(bits.length?'Fixed: '+bits.join(', ')+' · '+MODK+'Z to undo':'Nothing needed changing');
}
/* the fix just applied, offered back until anything else changes */
let pmLastFix=null;
function pmUndoFix(){ if(pmFixLive()) undo(); }
const pmFixLive=()=>pmLastFix&&undoStack.length===pmLastFix.at&&undoStack[undoStack.length-1].label==='pixel map fix';

/* skyline bin packing: place each block at the lowest, then leftmost, spot that fits */
function pmSkyline(blocks,W){
  let sky=[{x:0,y:0,w:W}]; const pos=[]; let H=0, R=0;
  for(const b of blocks){
    if(b.w>W) return null;
    let best=null;
    for(let i=0;i<sky.length;i++){
      const x=sky[i].x; if(x+b.w>W) break;
      let y=0; for(let j=i;j<sky.length&&sky[j].x<x+b.w;j++) y=Math.max(y,sky[j].y);
      if(!best||y<best.y||(y===best.y&&x<best.x)) best={x,y};
    }
    if(!best) return null;
    pos.push(best); H=Math.max(H,best.y+b.h); R=Math.max(R,best.x+b.w);
    const nx=best.x, ne=best.x+b.w, ns=[];
    for(const g of sky){ const ge=g.x+g.w;
      if(ge<=nx||g.x>=ne){ ns.push(g); continue; }
      if(g.x<nx) ns.push({x:g.x,y:g.y,w:nx-g.x});
      if(ge>ne) ns.push({x:ne,y:g.y,w:ge-ne}); }
    ns.push({x:nx,y:best.y+b.h,w:b.w}); ns.sort((a,c)=>a.x-c.x);
    sky=[]; ns.forEach(g=>{ const l=sky[sky.length-1]; if(l&&l.y===g.y&&l.x+l.w===g.x) l.w+=g.w; else sky.push({...g}); });
  }
  return {pos,W:R,H};
}
/* try every sensible width and a few orderings; keep the smallest area */
function pmPackBlocks(blocks,maxSide,maxH){
  maxH=maxH||maxSide;
  if(!blocks.length) return {pos:[],W:0,H:0};
  const maxW=Math.max(...blocks.map(b=>b.w)), sumW=blocks.reduce((a,b)=>a+b.w,0);
  let sums=[0];
  if(maxW>maxSide) return null;
  blocks.forEach(b=>{ sums=[...new Set(sums.concat(sums.map(v=>v+b.w)))].filter(v=>v<=Math.min(sumW,maxSide)); if(sums.length>3000) sums.length=3000; });
  const widths=[...new Set(sums.filter(v=>v>=maxW))];
  const orders=[blocks.slice(),
    blocks.slice().sort((a,b)=>b.h-a.h||b.w-a.w),
    blocks.slice().sort((a,b)=>b.w*b.h-a.w*a.h),
    blocks.slice().sort((a,b)=>b.w-a.w||b.h-a.h)];
  let best=null;
  for(const W of widths) orders.forEach((ord,oi)=>{
    const r=pmSkyline(ord,W); if(!r||r.H>maxH||r.W>maxSide) return;
    const area=r.W*r.H, side=r.H;                       /* on a tie, the wider and shorter layout wins */
    if(!best||area<best.area||(area===best.area&&(side<best.side||(side===best.side&&oi<best.oi)))){
      const pos=[]; ord.forEach((b,k)=>pos[b.i]=r.pos[k]);
      best={area,side,oi,pos,W:r.W,H:r.H};
    }
  });
  return best;
}
function pmVerify(M){
  const errs=[];
  M.L.forEach(o=>{
    const p=panelById(o.s.panelId);
    if(o.W!==o.s.cols*p.pw||o.H!==o.s.rows*p.ph) errs.push(o.name+': LED size does not match its panels');
    if(o.iw*(M.n||1)!==o.W||o.ih*(M.n||1)!==o.H) errs.push(o.name+': input size is not an exact step of the LED size');
    if(o.ix<0||o.iy<0||o.ix+o.iw>M.compW||o.iy+o.ih>M.compH) errs.push(o.name+': input is outside the composition');
    const out=M.outs[o.out-1]; if(!out||o.ox+o.W>out.W||o.oy+o.H>out.H) errs.push(o.name+': does not fit its output');
  });
  return errs;
}
function pmBuild(){
  const pm=pmOf(), L=pmSurfaces(), warn=[];
  if(!L.length) return {L,outs:[],compW:0,compH:0,warn:['Choose an LED panel for at least one screen first.']};
  pmAutoLayout(L);
  /* composition follows what the canvas shows; Flip mirrors it */
  const mirror=(!!opt().rear)!==(!!pm.flip);
  if(mirror){ const cw=Math.max(...L.map(o=>o.x+o.W)); L.forEach(o=>o.x=cw-o.x-o.W); }
  const gpu=pm.compMode==='gpu';
  if(!gpu) L.forEach(o=>{ const m=pm.pos[o.id]; if(m){ o.x=Math.max(0,r8(m.x)); o.y=Math.max(0,r8(m.y)); o.manual=true; } });
  if(!gpu) pmKeepSplits(L,mirror);
  const stageW=up8(Math.max(...L.map(o=>o.x+o.W))), stageH=up8(Math.max(...L.map(o=>o.y+o.H)));
  L.forEach(o=>{ o.sx=o.x; o.sy=o.y; });                       /* stage position, kept whatever the composition mode */
  let compW=stageW, compH=stageH;

  /* Outputs are laid out the way an LED tech draws a map by hand: the biggest screen goes
     top-left, matching screens (banners, truss runs, a left/right pair) travel together as one
     block in name order, and each output fills shelf by shelf before the next one opens.
     A processor normally has one input, so its screens stay in one output; a modular chassis
     (H5) has an input per output, so its blocks run on into the next output. */
  const stem=n=>n.replace(/(\s+[a-z]|\s*\d+|\s+(left|right))$/i,'').trim().toLowerCase();
  const nat=(a,b)=>a.name.replace(/\s+/g,'').localeCompare(b.name.replace(/\s+/g,''),undefined,{numeric:true});
  const U=new Map();
  L.forEach(o=>{ const key=o.unit?o.unit.id:'s:'+o.id;
    if(!U.has(key)) U.set(key,{key,unit:o.unit,items:[],name:o.unit?unitLabel(o.unit):o.name,
      multi:!!(o.unit&&unitProc(o.unit).ncards),order:o.unit?units().indexOf(o.unit):900+L.indexOf(o)});
    U.get(key).items.push(o); });
  const ulist=[...U.values()];
  ulist.forEach(u=>{
    const F=new Map();
    u.items.forEach(o=>{ const k=o.W+'x'+o.H+'|'+stem(o.name); if(!F.has(k)) F.set(k,[]); F.get(k).push(o); });
    u.blocks=[...F.values()].map(fam=>{
      fam.sort(nat);
      /* banners stand side by side in name order; wide runs (truss) stack, unless the whole set fits one row */
      const row=fam[0].W<fam[0].H||fam.reduce((a,o)=>a+o.W,0)<=pm.outW;
      let x=0,y=0,rh=0,w=0;
      fam.forEach(o=>{ if(x>0&&(!row||x+o.W>pm.outW)){ y+=rh; x=0; rh=0; } o.lx=x; o.ly=y; x+=o.W; rh=Math.max(rh,o.H); w=Math.max(w,x); });
      return {items:fam,w,h:y+rh,px:fam.reduce((a,o)=>a+o.W*o.H,0),first:fam[0]};
    }).sort((a,b)=>b.first.W*b.first.H-a.first.W*a.first.H||b.px-a.px||nat(a.first,b.first));
  });
  const outs=[];
  const newOut=()=>{ const o={W:0,H:0,cx:0,sy:0,sh:0,groups:[],shelves:[],locked:false}; outs.push(o); return o; };
  /* first shelf with room, else a new shelf under the others; null when the output is full */
  const fit=(out,b)=>{
    for(const s of out.shelves) if(s.x+b.w<=pm.outW&&b.h<=s.h){
      const W=Math.max(out.W,s.x+b.w); if(W*out.H<=pm.outPx) return {s,x:s.x,y:s.y}; }
    const y=out.shelves.reduce((a,s)=>a+s.h,0);
    if(b.w<=pm.outW&&y+b.h<=pm.outH&&Math.max(out.W,b.w)*(y+b.h)<=pm.outPx) return {s:null,x:0,y};
    return null;
  };
  const place=(out,b,u,at)=>{
    at=at||fit(out,b)||{s:null,x:0,y:out.shelves.reduce((a,s)=>a+s.h,0)};   /* forced in over its limits: a new shelf */
    if(at.s) at.s.x+=b.w; else out.shelves.push({y:at.y,h:b.h,x:b.w});
    b.items.forEach(o=>{ o.ox=at.x+o.lx; o.oy=at.y+o.ly; });
    out.W=Math.max(out.W,at.x+b.w); out.H=Math.max(out.H,at.y+b.h);
    let g=out.groups.find(q=>q.key===u.key);
    if(!g){ g={key:u.key,unit:u.unit,name:u.name,items:[],order:u.order,pin:u.pin}; out.groups.push(g); }
    g.items.push(...b.items);
  };
  /* does a whole single-input unit fit in this output? try on a copy */
  const fitsAll=(out,u)=>{
    const t={W:out.W,H:out.H,shelves:out.shelves.map(s=>({...s}))};
    return u.blocks.every(b=>{ const at=fit(t,b); if(!at) return false;
      if(at.s) at.s.x+=b.w; else t.shelves.push({y:at.y,h:b.h,x:b.w});
      t.W=Math.max(t.W,at.x+b.w); t.H=Math.max(t.H,at.y+b.h); return true; });
  };
  const putUnit=(u,pool,fresh)=>{
    if(u.multi){                                   /* each block into the first output with room */
      u.blocks.forEach(b=>{ let out=pool().find(o=>fit(o,b)); if(!out) out=fresh(); place(out,b,u); });
    } else {
      let out=pool().find(o=>fitsAll(o,u)); if(!out) out=fresh();
      u.blocks.forEach(b=>place(out,b,u));
    }
  };
  /* choices made by hand: a numbered output, or a processor's own output */
  ulist.forEach(u=>{ const a=pm.assign[u.key]; u.own=a==='own'; u.pin=(a!=null&&a!=='own')?Math.max(0,a|0):null; });
  ulist.filter(u=>u.pin!=null).sort((a,b)=>a.pin-b.pin||a.order-b.order).forEach(u=>{
    while(outs.length<=u.pin) newOut();
    const out=outs[u.pin]; out.locked=true;
    if(!u.multi&&out.groups.length&&!fitsAll(out,u)) warn.push(`Output ${u.pin+1} is over its limits with ${u.name} added.`);
    u.blocks.forEach(b=>place(out,b,u));
  });
  ulist.filter(u=>u.own).sort((a,b)=>a.order-b.order).forEach(u=>{
    const mine=[]; putUnit(u,()=>mine,()=>{ const o=newOut(); o.locked=true; mine.push(o); return o; });
  });
  ulist.filter(u=>!u.own&&u.pin==null).sort((a,b)=>a.order-b.order).forEach(u=>{
    const mine=[];
    putUnit(u,()=>pm.share?outs.filter(o=>!o.locked):mine,()=>{ const o=outs.find(q=>!q.groups.length&&!q.locked)||newOut(); mine.push(o); return o; });
  });
  for(let i=outs.length-1;i>=0;i--) if(!outs[i].groups.length) outs.splice(i,1);
  const groups=outs.flatMap(o=>o.groups);
  /* keep numbered choices pointing at the output they ended up on */
  outs.forEach((o,i)=>o.groups.forEach(g=>{ if(g.pin!=null&&g.pin!==i&&!outs.slice(0,i).some(p=>p.groups.some(q=>q.key===g.key))) pm.assign[g.key]=i; }));
  outs.forEach((o,i)=>{ o.n=i+1; o.W=up8(o.W); o.H=up8(o.H);
    o.groups.forEach(g=>g.items.forEach(it=>{ it.out=o.n; })); });
  /* GPU optimised: the composition is the outputs themselves, packed into the smallest rectangle */
  if(gpu&&outs.length){
    const pk=pmPackBlocks(outs.map((o,i)=>({w:o.W,h:o.H,i})),PM_MAXTEX);
    if(pk){
      outs.forEach((o,i)=>{ o.cx=pk.pos[i].x; o.cy=pk.pos[i].y; });
      L.forEach(it=>{ const o=outs[it.out-1]; it.x=o.cx+it.ox; it.y=o.cy+it.oy; });
      compW=up8(pk.W); compH=up8(pk.H);
    } else warn.push('The outputs are too large to pack into one composition. Raise the output limits or use fewer outputs.');
  }
  /* input rectangles are always 1:1 with the LED */
  const k=1, n=1, exact=true;
  L.forEach(o=>{ o.ix=o.x; o.iy=o.y; o.iw=o.W; o.ih=o.H; });

  if(!gpu){ compW=Math.max(...L.map(o=>o.ix+o.iw)); compH=Math.max(...L.map(o=>o.iy+o.ih)); compW+=compW%2; compH+=compH%2; }
  if(compW>PM_MAXTEX||compH>PM_MAXTEX) warn.push(`The composition is ${compW} × ${compH}. Resolume on Apple Silicon tops out at ${PM_MAXTEX} pixels a side — rearrange or stack screens.`);
  for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++){ const a=L[i],b=L[j];
    if(a.ix<b.ix+b.iw&&b.ix<a.ix+a.iw&&a.iy<b.iy+b.ih&&b.iy<a.iy+a.ih) warn.push(`${a.name} and ${b.name} overlap in the composition.`); }
  const lit=L.reduce((a,o)=>a+o.W*o.H,0), litIn=L.reduce((a,o)=>a+o.iw*o.ih,0);
  const avail=Math.max(1,pm.outCount|0||4);
  if(outs.length>avail) warn.push(`This needs ${outs.length} outputs and your media server has ${avail}. Raise the output size limit (HDMI 8K holds more per output), let processors share outputs, or add a second media server.`);
  if(gpu&&L.some(o=>o.s.grp)) warn.push('Packed 1:1 lays split screens out output by output, so content does not run across their seams by itself. Use Input map to keep the parts together.');
  const slices=L.slice().sort((a,b)=>a.iy-b.iy||a.ix-b.ix);
  return {L,slices,outs,groups,compW,compH,warn,mirror,gpu,lit,litIn,k,n,exact,stagePx:stageW*stageH,stageW,stageH};
}

