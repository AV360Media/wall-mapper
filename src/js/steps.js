/* ========================= STEPS ========================= */
/* The header reads left to right as the job goes: arrange, tiles, power, data, processors,
   pixel map. Power, data and processors show at a glance whether they are done. */
function stepSync(){
  const set=(el,st)=>{ if(el) el.dataset.st=st||''; };
  const btn=m=>document.querySelector(`#modeSeg button[data-m="${m}"]`);
  if(!S||!S.screens.length){ ['power','data'].forEach(m=>set(btn(m))); set(document.getElementById('stProcs')); return; }
  let tiles=0, np=0, nd=0;
  S.screens.forEach(s=>{ const t=totals(s); tiles+=t.tiles; np+=t.noPwr; nd+=t.noDat; });
  const st=n=>!tiles?'':!n?'done':n<tiles?'part':'';
  set(btn('power'),st(np)); set(btn('data'),st(nd));
  const over=units().some(u=>{ const p=unitProc(u); if(!p||p.id==='none') return false;
    const L=unitLoad(u); return L.over||L.capOver; });
  set(document.getElementById('stProcs'),over?'bad':nd<tiles?'done':'');
}
