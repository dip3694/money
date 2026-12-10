/* Summary: "Wish Money From" account picker */
(function(){
  const sum=document.getElementById('summaryTab');
  const det=document.createElement('details'); det.className='accSection'; det.dataset.key='wishacc';
  const sm=document.createElement('summary'); const h=document.createElement('span'); h.className='dragHandle'; h.title='Drag to move'; sm.append(h);
  const t=document.createElement('span'); t.className='accTitle'; t.textContent='Wish Money From'; sm.append(t);
  const body=document.createElement('div'); body.className='accSection-body';
  const note=document.createElement('div'); note.className='spendNote'; note.textContent='Only the accounts ticked here count toward your wishes.';
  const box=document.createElement('div'); box.style.marginTop='8px';
  body.append(note,box); det.append(sm,body); sum.append(det);
  if(typeof dragSection==='function') dragSection(det,h);
  function draw(){
    google.script.run.withSuccessHandler(r=>{
      box.innerHTML='';
      r.all.forEach(a=>{
        const lab=document.createElement('label'); lab.className='tick';
        const cb=document.createElement('input'); cb.type='checkbox'; cb.checked=r.selected.indexOf(a)>=0;
        cb.onchange=()=>{
          const cur=Array.from(box.querySelectorAll('input')).filter(i=>i.checked).map(i=>i.value);
          google.script.run.withSuccessHandler(()=>{ if(window.loadEntryBalances) loadEntryBalances(); draw(); }).saveWishAccounts(cur);
        };
        cb.value=a; lab.append(cb, document.createTextNode(' '+a)); box.append(lab);
      });
    }).getWishAccounts();
  }
  draw();
  const old=window.loadSummary;
  window.loadSummary=function(){ old.apply(this,arguments); draw(); };
  document.getElementById('summaryTab').addEventListener('click',()=>setTimeout(draw,0));
})();
