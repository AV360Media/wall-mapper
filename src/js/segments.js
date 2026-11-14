/* ---- the sliding pill behind the active segment ---- */
function segSync(){
  document.querySelectorAll('.seg').forEach(seg=>{
    const on=seg.querySelector('button.on');
    if(!on||!seg.offsetWidth){ seg.style.setProperty('--io','0'); return; }
    seg.style.setProperty('--ix',on.offsetLeft+'px'); seg.style.setProperty('--iw',on.offsetWidth+'px');
    seg.style.setProperty('--iy',on.offsetTop+'px'); seg.style.setProperty('--ih',on.offsetHeight+'px');
    seg.style.setProperty('--io','1'); seg.dataset.on=on.dataset.m||on.dataset.l||'';
  });
}
new MutationObserver(m=>{ if(m.some(r=>r.target.closest&&(r.target.closest('.seg')||r.target.classList.contains('mask')||r.target.id==='stModal')))
  requestAnimationFrame(segSync); })
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
window.addEventListener('resize',()=>requestAnimationFrame(segSync));
/* a message shown over the canvas steps aside when a dialog opens on top of it */
new MutationObserver(m=>{ const t=document.getElementById('toast');
  if(t&&t.style.left&&m.some(r=>r.target.classList.contains('mask')&&!r.target.classList.contains('hide'))) t.classList.remove('on'); })
  .observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']});
/* a sidebar that gains a scrollbar or reflows moves the buttons without any class changing */
if(window.ResizeObserver){ const ro=new ResizeObserver(()=>requestAnimationFrame(segSync));
  document.querySelectorAll('.seg').forEach(g=>ro.observe(g)); }

