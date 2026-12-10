/* Split transactions, reports/CSV, auto snapshot, budget */
/* split transactions: one payment, several categories */
let splitList=[];
function splitSync(){
  const on0=$id('splitOn'); if(!on0) return;
  const ok=$id('type').value==='EXPENSE'&&!editingRow;
  $id('splitRow').hidden=!ok;
  if(!ok) on0.checked=false;
  const on=on0.checked;
  $id('splitBox').hidden=!on;
  $id('for').parentNode.style.display=(on||$id('type').value==='SAVING')?'none':'';
}
function splitReset(){
  if(!$id('splitOn')) return;
  $id('splitOn').checked=false; $id('splitLines').innerHTML=''; $id('splitLeft').textContent=''; $id('budgetNote').innerHTML='';
}
function splitToggle(){
  if(!$id('splitOn').checked){ splitSync(); return; }
  google.script.run.withSuccessHandler(l=>{
    splitList=l.forList;
    if(!$id('splitLines').children.length){ addSplitLine(); addSplitLine(); }
    splitSync(); splitLeft();
  }).getLists();
}
function addSplitLine(){
  const row=make('div','fieldRow');
  const s=document.createElement('select'); s.className='spCat'; s.append(new Option('Category',''));
  splitList.forEach(c=>s.append(new Option(c,c)));
  const a=document.createElement('input'); a.type='number'; a.inputMode='decimal'; a.className='spAmt'; a.placeholder='₹'; a.oninput=splitLeft;
  const x=make('button','delbtn','✕'); x.type='button'; x.title='Remove line'; x.onclick=()=>{ row.remove(); splitLeft(); };
  const c1=make('div'), c2=make('div'); c1.style.flex='1.4'; c2.style.flex='1'; c1.append(s); c2.append(a);
  row.append(c1,c2,x);
  $id('splitLines').append(row);
}
function splitLeft(){
  const total=Number($id('amount').value)||0; let sum=0;
  $id('splitLines').querySelectorAll('.spAmt').forEach(i=>{ sum+=Number(i.value)||0; });
  const left=Math.round((total-sum)*100)/100, el=$id('splitLeft');
  el.textContent=left===0?'✓ Adds up to '+rupees(total):'Left to assign: '+rupees(left);
  el.style.color=left===0?'#1e9e45':(left<0?'#ff453a':'');
}
function readSplit(){
  const total=Math.round(Number($id('amount').value)*100)/100, lines=[]; let sum=0;
  for(const r of Array.from($id('splitLines').children)){
    const c=r.querySelector('.spCat').value, v=Math.round(Number(r.querySelector('.spAmt').value)*100)/100;
    if(!c&&!v) continue;
    if(!c) return {error:'Choose a category for each split line'};
    if(!(v>0)) return {error:'Enter an amount above 0 for each split line'};
    lines.push({for:c,amount:v}); sum+=v;
  }
  if(!$id('account').value) return {error:'Choose the account'};
  if(lines.length<2) return {error:'Add at least two categories, or turn Split off'};
  if(Math.abs(sum-total)>0.005) return {error:'The lines add up to '+rupees(sum)+' but the total is '+rupees(total)};
  return {lines:lines};
}
$id('amount').addEventListener('input',splitLeft);
$id('quickAmtSel').addEventListener('change',()=>setTimeout(splitLeft,0));

/* monthly report: one tap, opens in Excel or Sheets */
function csvCell(v){ let t=String(v==null?'':v); if(/^[=+\-@\t\r]/.test(t)) t="'"+t; return '"'+t.replace(/"/g,'""')+'"'; }
function downloadReport(){
  const m=$id('monthPick').value||todayISO().slice(0,7);
  google.script.run.withSuccessHandler(rows=>{
    if(!rows.length){ alert('No entries in '+m.slice(5)+'/'+m.slice(0,4)); return; }
    rows=rows.slice().reverse();
    const out=[['SR','Date','Type','Amount','Account','For','Notes'].map(csvCell).join(',')];
    let ex=0,inc=0,tr=0,sa=0; const cats={};
    rows.forEach(r=>{
      const a=Number(r.amount)||0;
      if(r.type==='EXPENSE'){ ex+=a; cats[r.for]=(cats[r.for]||0)+a; }
      else if(r.type==='INCOME') inc+=a; else if(r.type==='TRANSFER') tr+=a; else if(r.type==='SAVING') sa+=a;
      out.push([r.sr,r.date,r.type,a,r.from,r.for,r.notes||''].map((x,k)=>k===3?x:csvCell(x)).join(','));
    });
    const r2=n=>Math.round(n*100)/100;
    out.push('',csvCell('SUMMARY '+m));
    [['Total expense',ex],['Total income',inc],['Total transfer',tr],['Total saving',sa]].forEach(x=>out.push(csvCell(x[0])+','+r2(x[1])));
    out.push('',csvCell('EXPENSE BY CATEGORY'));
    Object.keys(cats).sort((p,q)=>cats[q]-cats[p]).forEach(k=>out.push(csvCell(k)+','+r2(cats[k])));
    const a=make('a'); a.href=URL.createObjectURL(new Blob(['﻿'+out.join('\r\n')],{type:'text/csv'}));
    a.download='money-wishes-report-'+m+'.csv'; document.body.append(a); a.click(); a.remove();
  }).getEntriesForMonth(m);
}

/* automatic daily snapshot (kept inside the app, last 7 days) */
function autoSnapshot(){
  try{
    const d=store.get('mw_db'); if(!d) return;
    let sn={}; try{ sn=JSON.parse(store.get('mw_snaps'))||{}; }catch(e){}
    const t=todayISO(); if(sn[t]) return;
    sn[t]=d;
    const keys=Object.keys(sn).sort(); while(keys.length>7) delete sn[keys.shift()];
    store.set('mw_snaps',JSON.stringify(sn));
  }catch(e){}
}
function restoreSnap(){
  toggleSettings();
  let sn={}; try{ sn=JSON.parse(store.get('mw_snaps'))||{}; }catch(e){}
  const keys=Object.keys(sn).sort();
  if(!keys.length){ alert('No snapshot yet. One is saved automatically each day you open the app.'); return; }
  const k=prompt('Automatic snapshots (taken the first time you opened the app each day):\n'+keys.join('\n')+'\n\nType the date to restore:',keys[keys.length-1]);
  if(!k||!sn[k]){ if(k) alert('No snapshot for that date'); return; }
  let d; try{ d=JSON.parse(sn[k]); }catch(e){ alert('That snapshot cannot be read'); return; }
  if(!confirm('Replace ALL current data with the snapshot from '+k+'? ('+(d.entries||[]).length+' entries)')) return;
  store.set('mw_db',sn[k]); location.reload();
}
(function(){
  autoSnapshot();
  const b=make('button','setItem'); b.title='Restore automatic snapshot';
  b.append(make('span','','Snapshot'),make('span','','🕘'));
  b.onclick=restoreSnap; $id('setMenu').append(b);
})();

/* live budget check while typing an expense */
function budgetLive(){
  const box=$id('budgetNote'); if(!box) return;
  const hide=()=>{ box.innerHTML=''; };
  if($id('type').value!=='EXPENSE'||editingRow||!$id('date').value){ hide(); return; }
  const items=[];
  if($id('splitOn').checked){
    $id('splitLines').querySelectorAll('.fieldRow').forEach(r=>items.push({for:r.querySelector('.spCat').value,amount:r.querySelector('.spAmt').value}));
  }else items.push({for:$id('for').value,amount:$id('amount').value});
  if(!items.some(i=>i.for&&Number(i.amount)>0)){ hide(); return; }
  google.script.run.withSuccessHandler(list=>{
    box.innerHTML='';
    list.forEach(b=>{
      const d=make('div','checkCard '+(b.pct>100?'checkBad':(b.pct>=80?'checkWarn':'checkOk')));
      d.textContent=b.cat+' budget: ₹'+b.spent+' spent + ₹'+b.add+' now = ₹'+b.after+' of ₹'+b.limit+' ('+b.pct+'%)';
      box.append(d);
    });
  }).getBudgetCheck($id('date').value.slice(0,7),items);
}
['for','amount','date','type'].forEach(i=>{ $id(i).addEventListener('input',budgetLive); $id(i).addEventListener('change',budgetLive); });
$id('splitLines').addEventListener('input',budgetLive);
$id('splitLines').addEventListener('change',budgetLive);
$id('splitOn').addEventListener('change',()=>setTimeout(budgetLive,350));

window.mwReady=true;
showTab(document.getElementById('navSel').value||'entry');
