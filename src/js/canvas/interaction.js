/* ========================= INTERACTION ========================= */
function toWorld(e){
  const r=cv.getBoundingClientRect();
  return {x:(e.clientX-r.left-view.x)/view.k,y:(e.clientY-r.top-view.y)/view.k};
}
function cvDbl(e){
  e.preventDefault();
  const w=toWorld(e), h=pickScreen(w.x,w.y);
  if(h) enterFocus(h.i); else exitFocus();
}
cv.addEventListener('dblclick',cvDbl);
cv.addEventListener('contextmenu',e=>e.preventDefault());
let ctxPress=null;
/* ---- multi-select: Cmd/Ctrl-click adds or removes a screen, a drag on empty canvas draws a box ---- */
let msel=new Set(), marquee=null;
const selList=()=>S.screens.filter(s=>msel.has(s.id));
function clearSel(){ if(msel.size){ msel.clear(); redraw(); } }
function boxPick(m){
  const B=setBounds(), x1=Math.min(m.x0,m.x1), x2=Math.max(m.x0,m.x1), y1=Math.min(m.y0,m.y1), y2=Math.max(m.y0,m.y1);
  msel=new Set(m.base);
  visible().forEach(s=>{ const b=sbox(s), p=posOf(s,B);
    if(p.x<x2&&p.x+b.w>x1&&p.y<y2&&p.y+b.h>y1) msel.add(s.id); });
}
cv.addEventListener('mousedown',cvDown);
function cvDown(e){
  if(e.button===0&&document.querySelector('.menu.open')){ closeMenus(); return; }   /* first click just dismisses an open menu */
  ctxPress=e.button===2&&!spaceDown?{x:e.clientX,y:e.clientY}:null;
  if(e.button===2&&!spaceDown&&(mode==='power'||mode==='data')){
    const w=toWorld(e), h=pickScreen(w.x,w.y);
    const t=h&&!h.onHeader?hitTileLocal(h.s,h.b,h.lx,h.ly):null;
    if(t){
      e.preventDefault();
      if(h.i!==cur) selectScreen(h.i);
      pushUndo(mode==='power'?'erase circuit tiles':'erase data tiles');
      paint={rm:true,seen:new Set([t]),last:w,lt:t}; applyTile(t,true);
      cv.classList.add('erasing'); ctxPress=null;
      return;
    }
  }
  if(e.button===1||e.button===2||spaceDown){ e.preventDefault(); panning={x:e.clientX,y:e.clientY}; cv.classList.add('panning'); return; }
  if(e.button!==0) return;
  const w=toWorld(e), h=pickScreen(w.x,w.y), add=e.metaKey||e.ctrlKey;
  if(!h){
    if(e.touch||focusIdx!=null){ panning={x:e.clientX,y:e.clientY}; cv.classList.add('panning'); return; }
    marquee={x0:w.x,y0:w.y,x1:w.x,y1:w.y,base:add?new Set(msel):new Set()};   /* pan with Space-drag, right-drag or scroll */
    if(!add) msel.clear();
    redraw(); return;
  }
  if(add&&focusIdx==null){
    if(!msel.size&&sc()&&sc()!==h.s) msel.add(sc().id);   /* the screen already selected counts */
    if(msel.has(h.s.id)){ msel.delete(h.s.id); redraw(); }
    else { msel.add(h.s.id); if(h.i!==cur) selectScreen(h.i); else redraw(); }
    setStatus(msel.size>1?msel.size+' screens selected · drag one to move them together':'');
    return;
  }
  if(!msel.has(h.s.id)&&msel.size) msel.clear();
  if(h.i!==cur) selectScreen(h.i);
  if(focusIdx==null&&(mode==='arrange'||h.onHeader)){
    const grp=msel.size>1?selList().filter(s=>s!==h.s).map(s=>({s,x:s.x,y:s.y})):[];
    moving={sx:e.clientX,sy:e.clientY,ox:h.s.x,oy:h.s.y,moved:false,group:grp}; cv.classList.add('move'); return;
  }
  const t=hitTileLocal(h.s,h.b,h.lx,h.ly);
  if(!t){ panning={x:e.clientX,y:e.clientY}; cv.classList.add('panning'); return; }
  if(mode==='layout'&&tileTool==='curve'){                /* curve locks: a click sets the joint on that side */
    const k=jointAt(h.s,h.b,t,h.lx); if(k==null){ setStatus('The outside edges of a screen have no joint'); return; }
    pushUndo('curve lock'); stepJoint(h.s,k,e.shiftKey||e.altKey);
    syncCurveForm(); renderSide(); syncGeo(); redraw(); save(); return;
  }
  if(mode==='layout'){                                  /* cut tool: drag out a rectangle of tiles */
    pushUndo('tile change');
    const [r0,c0]=t.split(':').map(Number);
    paint={rect:true,r0,c0,r1:r0,c1:c0,off:!isOff(h.s,r0,c0),base:h.s.off.slice(),n:1};
    rectApply(); return;
  }
  const rm=e.shiftKey||e.altKey;
  pushUndo(mode==='power'?'power run':mode==='data'?'data run':'tile change');
  paint={rm,seen:new Set([t]),last:w,lt:t}; applyTile(t,rm);
}
window.addEventListener('mousemove',cvMove);
function cvMove(e){
  if(panning){ view.x+=e.clientX-panning.x; view.y+=e.clientY-panning.y; panning={x:e.clientX,y:e.clientY}; redraw(); return; }
  if(moving){
    const s=sc();
    let dx=(e.clientX-moving.sx)/view.k, dy=(e.clientY-moving.sy)/view.k;
    if(opt().rear) dx=-dx;
    if(!moving.moved){ if(Math.hypot(e.clientX-moving.sx,e.clientY-moving.sy)<3) return; moving.moved=true; pushUndo(moving.group.length?'move screens':'screen move'); }
    const np=snapPos(s,moving.ox+dx,moving.oy+dy,e.altKey);
    s.x=np.x; s.y=np.y;
    moving.group.forEach(g=>{ g.s.x=g.x+np.x-moving.ox; g.s.y=g.y+np.y-moving.oy; });   /* the rest follow the one being dragged */
    redraw(); return;
  }
  if(marquee){ const w=toWorld(e); marquee.x1=w.x; marquee.y1=w.y; boxPick(marquee); redraw(); return; }
  if(!paint) return;
  if(paint.rect){
    const w=toWorld(e), h=pickScreen(w.x,w.y); if(!h||h.i!==cur) return;
    const t=hitTileLocal(h.s,h.b,h.lx,h.ly); if(!t) return;
    const [r,c]=t.split(':').map(Number); if(r===paint.r1&&c===paint.c1) return;
    paint.r1=r; paint.c1=c; rectApply(); return;
  }
  paintTo(toWorld(e));
}
/* every tile in the dragged rectangle takes the state of the first one, flipped */
function rectApply(){
  const s=sc(), p=paint, set=new Set(p.base);
  const ra=Math.min(p.r0,p.r1), rb=Math.max(p.r0,p.r1), ca=Math.min(p.c0,p.c1), cb=Math.max(p.c0,p.c1);
  for(let r=ra;r<=rb;r++) for(let c=ca;c<=cb;c++){ const k=key(r,c); if(p.off) set.add(k); else set.delete(k); }
  s.off=[...set]; p.n=(rb-ra+1)*(cb-ca+1); redraw();
}
/* a fast drag skips tiles between mouse events: walk the whole path and take every tile it crosses */
function paintTo(w){
  const a=paint.last||w, b=sbox(sc()), step=Math.max(2,Math.min(b.tw,b.th)/5);
  const n=Math.max(1,Math.ceil(Math.hypot(w.x-a.x,w.y-a.y)/step));
  let px=a.x, py=a.y;
  for(let i=1;i<=n;i++){
    const x=a.x+(w.x-a.x)*i/n, y=a.y+(w.y-a.y)*i/n, mx=(x+px)/2, my=(y+py)/2, h=pickScreen(x,y);
    px=x; py=y;
    if(!h||h.i!==cur) continue;
    const t=hitTileLocal(h.s,h.b,h.lx,h.ly);
    if(!t||t===paint.lt) continue;
    if(paint.lt&&!paint.rm) bridge(h,paint.lt,t,mx,my);
    paint.lt=t;
    if(paint.seen.has(t)) continue;
    paint.seen.add(t); applyTile(t,paint.rm);
  }
  paint.last=w;
}
/* cutting across a tile corner: add the side tile the path was closest to, so a run never hops diagonally */
function bridge(h,from,to,x,y){
  const [r0,c0]=from.split(':').map(Number), [r1,c1]=to.split(':').map(Number);
  if(Math.abs(r1-r0)!==1||Math.abs(c1-c0)!==1) return;
  const B=setBounds(), p=posOf(h.s,B);
  const d=k=>{ const q=ctr(h.s,h.b,k); return Math.hypot(p.x+q.x-x,p.y+q.y-y); };
  const opts=[key(r0,c1),key(r1,c0)].filter(k=>{ const [r,c]=k.split(':').map(Number); return !isOff(h.s,r,c); });
  if(!opts.length) return;
  const m=opts.sort((u,v)=>d(u)-d(v))[0];
  if(!paint.seen.has(m)){ paint.seen.add(m); applyTile(m,paint.rm); }
}
window.addEventListener('mouseup',cvUp);
function cvUp(e){
  /* a right click that didn't move opens the screen menu */
  if(e.button===2&&ctxPress&&Math.hypot(e.clientX-ctxPress.x,e.clientY-ctxPress.y)<5){
    const w=toWorld(e), h=pickScreen(w.x,w.y);
    if(h){ panning=null; cv.classList.remove('panning'); openScreenMenu(h.i,e.clientX,e.clientY); }
  }
  ctxPress=null;
  if(moving){ dragGuides=[]; if(moving.moved) save(); redraw(); }
  if(marquee){
    const n=msel.size; marquee=null;
    if(n){ const first=selList()[0]; if(!msel.has(sc()&&sc().id)) selectScreen(S.screens.indexOf(first)); }
    setStatus(n>1?n+' screens selected · drag one to move them together':'');
    redraw();
  }
  if(paint&&paint.rect){
    renderSide(); renderSlots(); save();
    if(paint.n>1) setStatus(`${paint.n} tiles switched ${paint.off?'off':'back on'} (${Math.abs(paint.c1-paint.c0)+1} wide × ${Math.abs(paint.r1-paint.r0)+1} tall)`);
  }
  paint=null; panning=null; moving=null;
  cv.classList.remove('panning'); cv.classList.remove('move'); cv.classList.remove('erasing');
}
/* ---- touch screens: one finger works like the mouse, two fingers pan and pinch, double-tap focuses ---- */
let pinch=null, tapAt=0, tapXY=null;
const touchEv=(t,e)=>({button:0,touch:true,clientX:t.clientX,clientY:t.clientY,shiftKey:false,altKey:false,preventDefault(){ e.preventDefault(); }});
const pinchOf=e=>{ const a=e.touches[0], b=e.touches[1];
  return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1}; };
cv.addEventListener('touchstart',e=>{
  e.preventDefault(); closeScreenMenu();
  if(e.touches.length===2){ paint=null; moving=null; panning=null; dragGuides=[]; pinch=pinchOf(e); return; }
  if(e.touches.length!==1) return;
  const t=e.touches[0], now=Date.now();
  if(now-tapAt<320&&tapXY&&Math.hypot(t.clientX-tapXY.x,t.clientY-tapXY.y)<28){ tapAt=0; cvDbl(touchEv(t,e)); return; }
  tapAt=now; tapXY={x:t.clientX,y:t.clientY};
  cvDown(touchEv(t,e));
},{passive:false});
cv.addEventListener('touchmove',e=>{
  e.preventDefault();
  if(e.touches.length===2&&pinch){
    const p=pinchOf(e), r=cv.getBoundingClientRect();
    view.x+=p.x-pinch.x; view.y+=p.y-pinch.y;
    zoomAt(view.k*p.d/pinch.d,p.x-r.left,p.y-r.top); pinch=p; return;
  }
  if(e.touches.length===1&&!pinch) cvMove(touchEv(e.touches[0],e));
},{passive:false});
const touchEnd=e=>{ if(e.touches.length<2&&pinch){ if(!e.touches.length) pinch=null; return; } if(!e.touches.length) cvUp({button:0}); };
cv.addEventListener('touchend',touchEnd); cv.addEventListener('touchcancel',touchEnd);
window.addEventListener('keydown',e=>{
  const inField=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
  const dlgOpen=MASKS.some(id=>!document.getElementById(id).classList.contains('hide'));
  if((e.metaKey||e.ctrlKey)&&!inField&&!dlgOpen){   /* undo stays out of an open dialog's way */
    const k=e.key.toLowerCase();
    if(k==='z'){ e.preventDefault(); e.shiftKey?redo():undo(); return; }
    if(k==='y'){ e.preventDefault(); redo(); return; }
  }
  if(pmOpen&&!dlgOpen){
    if(e.key==='Escape'){ closePM(); return; }
    if(!inField&&e.key.startsWith('Arrow')&&pmSel){
      e.preventDefault(); const st=e.shiftKey?64:8;
      const d={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key]; if(d) pmNudge(d[0],d[1]);
    }
    return;
  }
  const dlg=MASKS.filter(id=>!document.getElementById(id).classList.contains('hide'));
  if(dlg.length){
    if(e.key==='Escape'){                          /* close the dialog on top only */
      const id=dlg[dlg.length-1];
      if(id==='btModal') closeBatch();
      else if(id==='bkModal') closeBackup();
      else if(id==='nwModal'){ if(nwCancelable()) nwDismiss(); }
      else closeMask(id);
    }
    return;
  }
  if(e.code==='Space'&&!inField){ spaceDown=true; cv.classList.add('pan'); e.preventDefault(); }
  if(inField) return;
  /* number keys pick a port or circuit: 1-9, 0 = 10, Shift + 1-9 = 11-19, Shift + 0 = 20 */
  const dm=/^(Digit|Numpad)(\d)$/.exec(e.code);
  if(dm&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&(mode==='power'||mode==='data')){
    const d=+dm[2], n=(d===0?10:d)+(e.shiftKey?10:0);
    e.preventDefault();
    if(n<=SLOTS) keyPick(n-1);
    return;
  }
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){
    const k=e.key.toLowerCase(), m={a:'arrange',t:'layout',p:'power',d:'data'}[k];
    if(m&&canMap()) setMode(m);                    /* same rule as the mode switch itself */
    if(k==='f') fitView();
  }
  if(e.key==='Escape'){
    if(document.querySelector('.menu.open')) closeMenus(); else if(msel.size) clearSel(); else exitFocus();
  }
  if(e.key.startsWith('Arrow')&&focusIdx==null){
    const s=sc(), step=e.shiftKey?SNAP*4:SNAP;
    const d={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[e.key];
    if(d&&s){
      e.preventDefault();
      if(Date.now()-nudgeAt>800) pushUndo('nudge screen');   /* one undo step per burst of nudges */
      nudgeAt=Date.now();
      const list=msel.size>1?selList():[s];
      list.forEach(q=>{ q.x+=opt().rear?-d[0]:d[0]; q.y+=d[1]; }); redraw(); save();
    }
  }
});
let nudgeAt=0;
const MASKS=['nwModal','libModal','sbModal','siModal','stModal','btModal','lbModal','pjModal','exModal','bkModal','cpModal','shModal','planModal'];   /* page order: later ones sit on top */
window.addEventListener('keyup',e=>{ if(e.code==='Space'){ spaceDown=false; cv.classList.remove('pan'); } });
window.addEventListener('resize',redraw);

