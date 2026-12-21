/* ========================= EXPORT WINDOW ========================= */
/* Every file the app makes, in one window, grouped by who it is for. */
const XH=[
  ['For the crew',[
    ['Drawing set','PDF','Power and data drawings for every screen, cover sheet, summary and cable schedule','exportPDF()','pdf'],
    ['Pull list','Excel','Cabinets, cables, converters and spares to pull, plus the circuit and cable schedules','xlsxExport()','xls'],
    ['Cable labels','Print','Flags for every power and data cable, straight to the label printer','openLabels()','tag'],
    ['Plan view','PDF','The set from above, with curves, turns and upstage distances','openPlan()','plan'],
    ['Crew link','Phone','A view-only link with the drawings and schedules, nothing to install','openShare()','link']]],
  ['For the media server',[
    ['Pixel map','Open','Lay out the composition and outputs, pick a test pattern, download images and motion tests','openPM()','grid'],
    ['Pixel map images','.zip','Composition, every output, slice test patterns, slice list and the Resolume preset','pmDownload()','zip'],
    ['Resolume preset','.xml','Advanced Output slices, ready to load in Resolume Arena','pmDownloadResolume()','scr']]],
  ['Save a copy',[
    ['Picture of the canvas','PNG','What you see on screen now, as an image','exportPNG()','img'],
    ['Project file','.json','The whole project, to back up or open on another computer','exportJSON()','file']]]];
const XH_ICO={
  pdf:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  xls:'<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 9h16M4 15h16M10 3v18"/>',
  tag:'<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="8" cy="8" r="1.5"/>',
  plan:'<path d="M3 17c4-6 14-6 18 0"/><path d="M12 21v-3"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  zip:'<path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>',
  scr:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
  img:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 9"/>',
  file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'};
function openExports(){
  if(needScreen()) return; closeMenus();
  document.getElementById('xhBody').innerHTML=XH.map(([g,items])=>`<div class="grp">${g}</div><div class="xh-g">`
    +items.map(([t,k,d,fn,ic])=>`<button class="xh" onclick="closeMask('xhModal');${fn}">
      <svg viewBox="0 0 24 24">${XH_ICO[ic]}</svg><span class="xh-t"><b>${t}</b><em>${k}</em></span><span class="xh-d">${d}</span></button>`).join('')
    +'</div>').join('');
  xhReady(); document.getElementById('xhModal').classList.remove('hide');
}
function xhReady(){
  const L=checks(), el=document.getElementById('xhReady');
  el.className='xh-ready '+(L.length?'bad':'ok');
  el.innerHTML=L.length
    ?`<span><b>${L.length} thing${L.length===1?'':'s'} to sort out first.</b> The paperwork will show the gaps until they are fixed.</span><button class="btn sm" onclick="closeMask('xhModal');openChecks()">See what</button>`
    :'<span><b>✓ Ready.</b> Every tile has power and data and every processor has room.</span>';
}
