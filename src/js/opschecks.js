/* ========================= PRE-LOAD-IN CHECKS ========================= */
/* Mistakes that are otherwise found at the wall after load-in. Checks (checks.js) lists them
   with its own; each is {level:'error'|'warn', screen, msg, detail, mode}. */
const CAT6_FT=328;                                 /* 100 m, the copper Ethernet limit */
function opsChecks(){
  const out=[], cab=cabOf(), names=new Map();
  S.screens.forEach((s,i)=>{
    const p=panelById(s.panelId); if(!p) return;
    const nm=scName(s);
    names.set(nm.toLowerCase(),(names.get(nm.toLowerCase())||[]).concat(i));
    /* a jump between tiles that aren't side by side needs a longer jumper than the house one */
    [['data',cab.dJump,'data'],['power',cab.pJump,'power']].forEach(([k,ft,md])=>{
      const long=[];
      used(s,k).forEach(ch=>{ const T=LT(s,ch);
        for(let j=0;j<T.length-1;j++){ const a=T[j].split(':').map(Number), b=T[j+1].split(':').map(Number);
          const d=Math.hypot((b[1]-a[1])*p.wmm,(b[0]-a[0])*p.hmm)/304.8;
          if(d>ft) long.push(`${ch.name} ${tileRef(T[j])} to ${tileRef(T[j+1])} (${d.toFixed(1)} ft)`); } });
      if(long.length) out.push({level:'warn',screen:i,mode:md,
        msg:`${long.length} ${k} jump${long.length===1?'':'s'} on ${nm} ${long.length===1?'is':'are'} longer than the ${ft} ft jumper`,
        detail:long.slice(0,3).join(', ')+(long.length>3?`, and ${long.length-3} more`:'')+'. Re-route, or pack longer jumpers.'});
    });
    /* runs parked on ports the processor (or card) doesn't have */
    const pr=procOf(s), cap=pr.cardPorts||pr.ports||0;
    if(cap){ const past=used(s,'data').filter(ch=>{ const q=portOf(s,ch); return q&&q.port>cap; });
      if(past.length) out.push({level:'error',screen:i,mode:'data',
        msg:`${past.map(c=>c.name).join(', ')} on ${nm} ${past.length===1?'is':'are'} past the last port`,
        detail:`${pr.cardPorts?'Each output card':pr.model} has ${cap} ports. Move ${past.length===1?'it':'them'} to a free port in Data mode.`}); }
    /* port backup chosen, but some runs have no partner */
    if(bkMode(s)==='port'){
      const bare=used(s,'data').filter(ch=>!isBackupRun(s,ch)&&!backupFor(s,ch));
      if(bare.length) out.push({level:'warn',screen:i,mode:'data',
        msg:`${bare.length} run${bare.length===1?'':'s'} on ${nm} ${bare.length===1?'has':'have'} no backup port`,
        detail:`${bare.slice(0,6).map(c=>c.name).join(', ')}${bare.length>6?` and ${bare.length-6} more`:''}. Pair them in Backup, or switch backup off for this screen.`});
    }
    /* copper home runs past 100 m drop out */
    if(cab.feed==='copper'){
      const far=used(s,'data').filter(ch=>!isBackupRun(s,ch)&&runLenFt(s,ch)+(cab.dTail||0)>CAT6_FT);
      if(far.length) out.push({level:'error',screen:i,mode:'data',
        msg:`${far.length} data run${far.length===1?'':'s'} on ${nm} ${far.length===1?'is':'are'} longer than 100 m of Cat6`,
        detail:'Use fibre converters (Settings, Cabling), or move the processor closer.'});
    }
    /* a split part that was resized, re-paneled or lost a sibling no longer lines up in the pixel map */
    const g=s.grp;
    if(g&&S.screens.find(x=>x.grp&&x.grp.id===g.id)===s){   /* once per split screen */
      const sib=S.screens.filter(x=>x.grp&&x.grp.id===g.id);
      const area=sib.reduce((a,x)=>a+x.rows*x.cols,0);
      const bad=sib.some(x=>x.rows+x.grp.r0>g.R||x.cols+x.grp.c0>g.C||x.panelId!==s.panelId);
      if(bad||area!==g.R*g.C) out.push({level:'warn',screen:i,mode:'layout',
        msg:`The parts of ${g.name} no longer make up the whole screen`,
        detail:`${sib.map(scName).join(', ')}: ${bad?'one was resized or given another panel':area<g.R*g.C?'a part was deleted or made smaller':'a part was made bigger'} after the split, so the pixel map may not line them up. Undo the change, or join the parts and split again.`});
    }
  });
  names.forEach(ix=>{ if(ix.length>1) out.push({level:'warn',screen:ix[1],mode:'layout',
    msg:`${ix.length} screens are called ${scName(S.screens[ix[0]])}`,detail:'Give each its own name so drawings, labels and the pixel map can\'t be mixed up.'}); });
  return out;
}
