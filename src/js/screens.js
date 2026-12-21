/* ========================= SCREENS ========================= */
/* A project from the setup dialog starts with no screens. Its starting panel, processor and
   data feed live on the project, and every new screen picks them up. */
const canMap=()=>!!(sc()&&panelById(sc().panelId));
function needScreen(){ if(S.screens.length) return false; setStatus('Nothing here yet — add a screen first'); return true; }
function startScreen(ns){
  const u=units()[0];
  ns.panelId=S.defPanel||''; ns.feed=S.defFeed||'auto';
  if(u){ ns.procRef=u.id; ns.procId=u.procId; ns.card=freeCard(u,ns); }
  return ns;
}
function nextSpot(){
  let x=0,y=0;
  S.screens.forEach(s=>{ const b=sbox(s); if(s.x+b.w+SETGAP>x){ x=s.x+b.w+SETGAP; y=s.y; } });
  return {x,y};
}
function selectScreen(i){
  cur=i; active={power:0,data:0};
  if(focusIdx!=null){ focusIdx=i; document.getElementById('focusName').textContent=S.screens[i].name; }
  renderTabs(); syncForm(); renderSlots(); renderSide();
  if(focusIdx!=null) fitView(); else redraw();
}
function addScreen(){
  pushUndo('add screen');
  const p=nextSpot();
  const src=sc();
  const ns=blankScreen(S.screens.length+1,p.x,p.y);
  if(!src) startScreen(ns);
  else if(src.panelId){ ns.panelId=src.panelId; ns.procId=src.procId; ns.procRef=src.procRef; ns.feed=src.feed; }
  if(ns.procRef) ns.card=freeCard(unitOf(ns),ns);
  S.screens.push(ns);
  focusIdx=null; document.getElementById('focusBar').classList.add('hide');
  document.getElementById('focusBtn').classList.remove('on');
  selectScreen(S.screens.length-1); fitView(); save();
}
function dupScreen(){
  if(needScreen()) return;
  pushUndo('duplicate screen');
  const src=sc(), p=nextSpot();
  const copy=JSON.parse(JSON.stringify(src));
  copy.id=uid('s'); copy.x=p.x; copy.y=p.y; delete copy.grp;   /* a copy is not part of the split */
  const base=src.name.replace(/ copy( \d+)?$/,''), has=n=>S.screens.some(x=>x.name===n);   /* "copy", "copy 2"… never "copy copy" */
  let n=1; while(has(base+' copy'+(n>1?' '+n:''))) n++;
  copy.name=base+' copy'+(n>1?' '+n:'');
  const note=movePorts(copy);
  S.screens.push(copy);
  focusIdx=null; document.getElementById('focusBar').classList.add('hide');
  document.getElementById('focusBtn').classList.remove('on');
  selectScreen(S.screens.length-1); fitView(); save();
  setStatus('Duplicated as '+copy.name+note);
}
/* a copy can't sit on its source's ports: shift its data runs to the processor's next free
   ports, keeping backup pairs, or clear them when the processor has none left */
function movePorts(sn){
  const u=unitOf(sn), usedIdx=sn.runs.map((r,i)=>runInUse(sn,r)?i:-1).filter(i=>i>=0);
  if(!usedIdx.length) return '';
  const nc=unitProc(u).ncards||0, home=cardOf(sn);
  let free=sn.runs.map((r,i)=>i).filter(i=>!portOwner(u,i,sn));
  for(let c=1;c<=nc&&free.length<usedIdx.length;c++){   /* modular processor: try its other cards */
    if(c===home) continue; sn.card=c;
    free=sn.runs.map((r,i)=>i).filter(i=>!portOwner(u,i,sn));
  }
  if(nc&&free.length<usedIdx.length) sn.card=home;
  const fresh=makeSlots('data');
  if(free.length<usedIdx.length){
    sn.runs=fresh; sn.backup.pairs={};
    return ' · data runs cleared, '+unitLabel(u)+' has no free ports left — move it to another processor';
  }
  const map={};
  usedIdx.forEach((i,k)=>{ fresh[free[k]].tiles=sn.runs[i].tiles; map[sn.runs[i].id]=fresh[free[k]].id; });
  const pairs={}; Object.entries(sn.backup.pairs||{}).forEach(([a,b])=>{ if(map[a]&&map[b]) pairs[map[a]]=map[b]; });
  sn.runs=fresh; sn.backup.pairs=pairs;
  return ` · data runs moved to ${nc?'card '+cardOf(sn)+' ':''}ports ${free[0]+1}–${free[usedIdx.length-1]+1}`;
}
function delScreen(){
  if(needScreen()) return;
  pushUndo('delete screen');
  const gone=S.screens.splice(cur,1)[0]; cur=Math.max(0,Math.min(cur,S.screens.length-1));
  if(!S.screens.length){ S.defPanel=S.defPanel||gone.panelId; S.defFeed=S.defFeed||gone.feed; }   /* back to the blank canvas, keeping its panel */
  focusIdx=null; document.getElementById('focusBar').classList.add('hide');
  document.getElementById('focusBtn').classList.remove('on');
  selectScreen(cur); fitView(); save();
}
function tidySet(){
  if(needScreen()) return;
  pushUndo('tidy set');
  let x=0;
  const maxH=Math.max(...S.screens.map(s=>sbox(s).h));
  S.screens.forEach(s=>{ const b=sbox(s); s.x=x; s.y=maxH-b.h; x+=b.w+SETGAP; });
  redraw(); fitView(); save();
}

