/* ========================= PROCESSORS WINDOW ========================= */
/* Every processor, its output cards and the screens on each, with load bars, in one place.
   Moving a screen, splitting a wide one and adding processors all happen here. */
function openProcs(){ closeMenus(); renderProcs(); document.getElementById('prModal').classList.remove('hide'); }
const prBar=(v,cap,lbl)=>{
  const pct=cap?Math.min(100,v/cap*100):0, over=cap&&v>cap;
  return `<div class="pr-bar"><span>${lbl}</span><div class="u-trk"><div class="u-fil" style="width:${pct}%;background:${over?'var(--bad)':pct>=85?'var(--warn)':'var(--ac)'}"></div></div></div>`;
};
/* every place a screen can feed from: a processor, or one card of a modular one */
function prSpots(){
  const o=[];
  units().forEach(u=>{ const pr=unitProc(u);
    if(pr.ncards) for(let c=1;c<=pr.ncards;c++) o.push({u,c,v:u.id+'|'+c,n:cardName(u,c)});
    else o.push({u,c:0,v:u.id+'|0',n:unitLabel(u)}); });
  return o;
}
function renderProcs(){
  const el=document.getElementById('prBody'); if(!el||!S) return;
  const spots=prSpots(), many=units().length>1;
  el.innerHTML=units().map(u=>{
    const pr=unitProc(u), none=pr.id==='none', mine=S.screens.filter(x=>unitOf(x)===u);
    const lanes=pr.ncards?Array.from({length:pr.ncards},(_,k)=>k+1):[0];
    const notes=[];
    if(u.bkUnit) notes.push('mirrored on '+escp(unitLabel(units().find(x=>x.id===u.bkUnit))));
    if(isBkUnit(u)) notes.push('backup for '+escp(unitLabel(bkFor(u))));
    return `<div class="pr-u">
      <div class="pr-h">
        <input class="u-nm" value="${escp(u.name||'')}" placeholder="${escp(none?'Processor':pr.model)}" title="Rename this processor"
          onkeydown="if(event.key==='Enter')this.blur()" oninput="renameUnit('${u.id}',this.value)" />
        <button class="btn sm ${none?'pri':''}" onclick="pickUnitModel('${u.id}')">${none?'Choose a model…':escp(pr.brand+' '+pr.model)}</button>
        ${pr.ncards?`<select title="Output cards fitted" onchange="setUnitCards('${u.id}','cards',+this.value);renderProcs()">
          ${Array.from({length:pr.maxCards},(_,k)=>`<option value="${k+1}" ${pr.ncards===k+1?'selected':''}>${k+1} output card${k?'s':''}</option>`).join('')}</select>
        <select title="Output card type" onchange="setUnitCards('${u.id}','cardType',this.value);renderProcs()">
          ${pr.cards.map(c=>`<option value="${c.id}" ${pr.cardName===c.n?'selected':''}>${escp(c.n)}</option>`).join('')}</select>`:''}
        ${many?`<button class="u-x" onclick="delUnit('${u.id}');renderProcs()" title="Remove this processor">×</button>`:''}
      </div>
      ${notes.length?`<div class="u-bk">${notes.join(' · ')}</div>`:''}
      ${lanes.map(c=>{
        const ss=mine.filter(x=>!c||cardOf(x)===c), px=ss.reduce((a,x)=>a+scrPx(x),0), runs=ss.reduce((a,x)=>a+scrRuns(x),0);
        const capPx=none?0:pmCapPx(u,c), capP=none?0:pmCapPorts(u,c);
        return `<div class="pr-lane">
          <div class="pr-lh"><b>${c?'Card '+c:'Outputs'}</b>
            ${capP?prBar(runs,capP,`${runs} / ${capP} ports`):''}
            ${isFinite(capPx)&&capPx?prBar(px,capPx,`${fmtM(px)} / ${fmtM(capPx)} px`):''}</div>
          ${ss.length?ss.map(s=>{ const i=S.screens.indexOf(s);
            return `<div class="pr-s">
              <span class="pr-sn" onclick="closeMask('prModal');selectScreen(${i})" title="Go to this screen">${escp(scName(s))}</span>
              <span class="pr-sd">${scrW(s)} × ${scrH(s)} px · ${scrRuns(s)} run${scrRuns(s)===1?'':'s'}</span>
              <select title="Move this screen" onchange="prMove(${i},this.value)">
                <option value="">Move to…</option>
                ${spots.filter(p=>!(p.u===u&&p.c===c)).map(p=>`<option value="${p.v}">${escp(p.n)}</option>`).join('')}
                <option value="__new">A new ${escp(none?'processor':pr.model)}</option></select>
              ${typeof prScreenTools==='function'?prScreenTools(s,i):''}
              <button class="btn sm ghost" onclick="openSplit(${i})" title="Cut this screen into two, each half on its own processor or card">Split…</button>
            </div>`; }).join(''):'<div class="pr-empty">Nothing on this yet</div>'}
        </div>`; }).join('')}
    </div>`;
  }).join('');
  const L=checks().filter(c=>c.auto&&!/mapped$/.test(c.t));
  document.getElementById('prNote').innerHTML=L.length
    ?`<span style="color:var(--bad)">${L.map(c=>c.t).join(' · ')}</span>`
    :'Every processor and card has room for what it feeds.';
  document.getElementById('prAuto').disabled=!L.length;
}
function prMove(i,v){
  const s=S.screens[i]; if(!s||!v) return;
  pushUndo('move screen to another processor');
  let u, c=0;
  if(v==='__new'){ const from=unitOf(s); u=addUnit(from?from.procId:'none'); }
  else { const [id,cc]=v.split('|'); u=units().find(x=>x.id===id); c=+cc; }
  if(!u) return;
  s.procRef=u.id; s.procId=u.procId; s.card=c||freeCard(u,s);
  const note=s.runs.some((r,k)=>runInUse(s,r)&&portOwner(u,k,s))?movePorts(s):'';
  syncForm(); renderSlots(); renderSide(); redraw(); renderProcs(); save();
  setStatus(`${scName(s)} now feeds from ${cardName(u,cardOf(s))}`+note);
}
function prAddUnit(){
  pushUndo('add processor');
  const base=units()[units().length-1], u=addUnit(base?base.procId:'none');
  syncForm(); renderSide(); renderProcs(); save();
  setStatus('Added '+unitLabel(u)+' · move screens onto it with Move to…');
}
/* only the processor side of Fix all: cards, splits and new processors, no mapping */
function prAuto(){
  pushUndo('spread screens across processors');
  let cards=0; units().forEach(u=>cards+=cardBalance(u));
  const f=pmApplyFixes(pmAudit().filter(i=>i.kind!=='note'));
  units().forEach(u=>cards+=cardBalance(u)); pmFixPorts();
  normalize(); cur=Math.min(cur,S.screens.length-1);
  renderTabs(); syncForm(); renderSlots(); renderSide(); redraw(); renderProcs(); save();
  const b=[];
  if(f.split) b.push(`split ${f.split} screen${f.split===1?'':'s'}`);
  if(f.added) b.push(`added ${f.added} processor${f.added===1?'':'s'}`);
  if(cards) b.push(`moved ${cards} screen${cards===1?'':'s'} to another card`);
  setStatus(b.length?'Spread out: '+b.join(', ')+' · '+MODK+'Z to undo':'Nothing needed moving');
}
