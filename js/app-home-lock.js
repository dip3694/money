/* Home screen, backup, PIN lock + Face ID, Summary ordering, + menu, SIP, undo */
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const $id=id=>document.getElementById(id);
function make(tag,cls,text){const e=document.createElement(tag); if(cls)e.className=cls; if(text!==undefined)e.textContent=text; return e;}

/* backup reminder */
function backupAge(){const t=Number(store.get('mw_lastBackup')); return t?Math.floor((Date.now()-t)/86400000):null;}
function backupText(){const d=backupAge(); return d===null?'No backup yet':d===0?'Last backup: today':'Last backup: '+d+(d===1?' day ago':' days ago');}

/* first screen: reminders and quick expenses */
function loadHome(){
  google.script.run.withSuccessHandler(h=>{
    const notes=$id('homeNotes'), quick=$id('quickBox'); notes.innerHTML=''; quick.innerHTML='';
    // a hidden warning stays hidden until its amount or date changes
    const keys=h.alerts.map(a=>JSON.stringify([a.account,a.label,a.iso,a.short]));
    let hidden=[]; try{ hidden=JSON.parse(store.get('mw_hidden'))||[]; }catch(e){}
    h.alerts.forEach((a,i)=>{
      if(hidden.includes(keys[i])) return;
      const n=make('div','note withBtn'), b=make('button','noteBtn','Hide');
      b.onclick=()=>{ store.set('mw_hidden',JSON.stringify(hidden.filter(k=>keys.includes(k)).concat(keys[i]))); loadHome(); };
      n.append(make('span','',a.account+' short '+rupees(a.short)+' for '+a.label+' on '+a.iso.slice(8,10)+'/'+a.iso.slice(5,7)),b);
      notes.append(n);
    });
    const age=backupAge();
    if(h.hasData&&(age===null||age>=1)){
      const n=make('div','note withBtn'), b=make('button','noteBtn','Backup');
      b.onclick=()=>{ const m=document.querySelector('[title="Download backup"]'); if(m) m.click(); };
      n.append(make('span','',backupText()),b);
      notes.append(n);
    }
    if(h.quick.length){
      quick.append(make('label','','QUICK ADD'));
      const row=make('div','chips');
      h.quick.forEach(q=>{
        const c=make('button','chip',q.for+' '+rupees(q.amount)+' · '+q.from);
        c.onclick=()=>{
          if(!confirm('Add '+rupees(q.amount)+' for '+q.for+' from '+q.from+' today?')) return;
          c.disabled=true;
          google.script.run.withSuccessHandler(m=>{ $id('msg').textContent=m; loadEntryBalances(); })
            .saveEntry({type:'EXPENSE',date:todayISO(),amount:q.amount,account:q.from,for:q.for,notes:'',id:'q'+Date.now()});
        };
        row.append(c);
      });
      quick.append(row);
    }
  }).getHome();
}

/* bought a wish */
let buying=null;
function openBuy(w){
  buying=w.name;
  google.script.run.withSuccessHandler(l=>{
    google.script.run.withSuccessHandler(b=>{
      const fillSel=(id,arr,sel)=>{ const s=$id(id); s.innerHTML=''; arr.forEach(v=>s.append(new Option(v,v))); if(sel!==undefined)s.value=sel; };
      const best=l.fromList.find(a=>a!==HDN&&(b[a]||0)>=w.value)||l.fromList.find(a=>a!==HDN)||l.fromList[0];
      fillSel('buyAcc',l.fromList,best);
      fillSel('buyCat',l.forList,l.forList.includes('OTHER')?'OTHER':l.forList[0]);
      $id('buyTitle').textContent='Bought '+w.name+' for '+rupees(w.value);
      $id('buyOk').disabled=false; $id('buyPop').hidden=false;
    }).getBalancesOnly();
  }).getLists();
}
function confirmBuy(){
  $id('buyOk').disabled=true; // one tap, one expense
  google.script.run.withSuccessHandler(m=>{
    $id('buyPop').hidden=true; if(m!=='Bought') alert(m); loadEntryBalances();
  }).buyWish(buying,$id('buyAcc').value,$id('buyCat').value);
}

/* where money went: this month against last month */
function loadSpending(){
  const month=$id('monthPick').value||todayISO().slice(0,7);
  google.script.run.withSuccessHandler(r=>{
    const box=$id('spendBox'); box.innerHTML='';
    $id('spendTotal').textContent=rupees(r.now);
    box.append(make('div','spendNote','Month '+month.slice(5)+'/'+month.slice(0,4)+': '+rupees(r.now)+' · month before: '+rupees(r.before)));
    if(!r.rows.length){ box.append(make('div','spendNote','No expenses in these two months.')); return; }
    const max=Math.max(...r.rows.map(x=>Math.max(x.now,x.before)),1);
    r.rows.forEach(x=>{
      const row=make('div','spendRow'), head=make('div','spendHead');
      head.append(make('span','',x.name),make('b','',rupees(x.now)));
      const bar=(cls,v)=>{ const i=make('div','bar '+cls); i.style.width=(v/max*100)+'%'; return i; };
      row.append(head,bar('now',x.now),bar('before',x.before),make('div','spendNote','before: '+rupees(x.before)));
      box.append(row);
    });
  }).getSpending(month);
}

/* PIN lock: stops casual viewing; only a salted hash of the PIN is kept */
async function pinHash(pin,salt,v){
  const enc=new TextEncoder(), hex=b=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
  if(v===2){
    // slow hash: each guess costs real time
    const k=await crypto.subtle.importKey('raw',enc.encode(pin),'PBKDF2',false,['deriveBits']);
    return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:150000,hash:'SHA-256'},k,256));
  }
  return hex(await crypto.subtle.digest('SHA-256',enc.encode(salt+':'+pin)));
}
function pinData(){ try{ return JSON.parse(store.get('mw_pin')); }catch(e){ return null; } }
function lockNow(){ const p=pinData(); if(!p) return; if(document.activeElement) document.activeElement.blur(); pinRaw=''; const el=$id('lockPin'); el.value=''; el.inputMode=(!p.v||p.num)?'numeric':'text'; $id('unlockBtn').hidden=!p.v; $id('lockMsg').textContent=''; $id('hintText').textContent=''; $id('erasePin').hidden=true; $id('lockScreen').hidden=false; }
let pinRaw='';
function pinTyped(){
  // the field shows *, the real digits are kept here
  const el=$id('lockPin'), v=el.value;
  if(v.length<pinRaw.length) pinRaw=pinRaw.slice(0,v.length);
  else if(v.length>pinRaw.length) pinRaw+=v.slice(pinRaw.length);
  el.value='*'.repeat(pinRaw.length);
  tryUnlock(true);
}
function resetPin(){ pinRaw=''; const el=$id('lockPin'); el.value=''; el.blur(); }
async function tryUnlock(auto){
  const p=pinData(), v=pinRaw; if(!p||!v) return;
  // while typing, only a full-length PIN is checked; a wrong guess is silent and never counts
  if(auto&&v.length<(p.v?6:4)) return;
  let f={n:0,until:0}; try{ f=JSON.parse(store.get('mw_fail'))||f; }catch(e){}
  const wait=Math.ceil((f.until-Date.now())/1000);
  if(wait>0){ if(!auto) $id('lockMsg').textContent='Too many tries. Wait '+wait+' seconds'; resetPin(); return; }
  if(await pinHash(v,p.salt,p.v)===p.hash){ store.del('mw_fail'); $id('lockScreen').hidden=true; resetPin(); return; }
  if(auto){ return; }
  f.n=(f.n||0)+1;
  if(f.n>=3) f.until=Date.now()+Math.min(300,5*Math.pow(2,f.n-3))*1000;
  store.set('mw_fail',JSON.stringify(f));
  $id('lockMsg').textContent=f.n>=3?'Wrong PIN. Wait before the next try.':'Wrong PIN';
  resetPin();
}
$id('lockPin').addEventListener('input',pinTyped);
$id('lockPin').addEventListener('keydown',e=>{ if(e.key==='Enter') tryUnlock(false); });
function showHint(){
  $id('erasePin').hidden=false;
  const p=pinData();
  $id('hintText').textContent=p&&p.hint?'Hint: '+p.hint:'No hint saved. After you get in, turn the PIN off and set it again with a hint.';
}
function forgotPin(){
  const t=prompt('Without the PIN, the only way in is to ERASE all data in this app, then restore your backup file.\n\nType ERASE to continue.');
  if(t!=='ERASE') return;
  store.del('mw_db'); store.del('mw_pin'); store.del('mw_face'); store.del('mw_fail'); store.del('mw_snaps'); store.del('mw_undo'); location.reload();
}
function openPin(){
  toggleSettings();
  if(!window.crypto||!crypto.subtle){ alert('PIN lock needs the https app link.'); return; }
  const on=!!pinData();
  $id('pinTitle').textContent=on?'Turn off PIN':'Set a PIN or passphrase';
  $id('pinLabel1').textContent=on?'CURRENT PIN':'NEW PIN OR PASSPHRASE (6+ CHARACTERS)';
  $id('pin2').hidden=$id('pinLabel2').hidden=$id('pinHint').hidden=$id('hintLabel').hidden=on;
  $id('pinOk').textContent=on?'Turn off':'Save';
  $id('pin1').value=$id('pin2').value=$id('pinHint').value=''; $id('pinMsg').textContent=''; $id('pinPop').hidden=false;
}
async function savePin(){
  const p=pinData(), a=$id('pin1').value, msg=$id('pinMsg');
  if(p){ if(await pinHash(a,p.salt,p.v)!==p.hash){ msg.textContent='Wrong PIN'; return; } store.del('mw_pin'); store.del('mw_fail'); }
  else {
    if(a.length<6){ msg.textContent='Use at least 6 characters'; return; }
    if(a!==$id('pin2').value){ msg.textContent='The two entries do not match'; return; }
    const hint=$id('pinHint').value.trim();
    if(!hint){ msg.textContent='Write a hint'; return; }
    if(hint.toLowerCase().includes(a.toLowerCase())){ msg.textContent='The hint must not contain the PIN'; return; }
    const salt=Array.from(crypto.getRandomValues(new Uint8Array(8))).join('.');
    store.set('mw_pin',JSON.stringify({v:2,salt:salt,hash:await pinHash(a,salt,2),hint:hint,num:/^\d+$/.test(a)}));
  }
  $id('pinPop').hidden=true; if(!pinData()) store.del('mw_face'); pinState(); faceState();
}
function pinState(){ const s=$id('pinState'); if(!s) return; const on=!!pinData(); s.textContent='\u{1F511}'; s.style.opacity=on?'1':'.4'; if(s.parentNode) s.parentNode.title='PIN lock: '+(on?'On':'Off'); }
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) hiddenAt=Date.now();
  else if(hiddenAt&&Date.now()-hiddenAt>60000) lockNow();
});

/* Summary sections in the order you choose */
const sumSections=()=>Array.from(document.querySelectorAll('#summaryTab > details.accSection'));
function setOrdering(on){
  $id('summaryTab').classList.toggle('ordering',on);
  $id('orderDone').hidden=!on;
  $id('orderBtn').textContent=on?'✔︎':'⇅';
  if(on) sumSections().forEach(d=>d.open=false);
}
function toggleOrder(){ setOrdering(!$id('summaryTab').classList.contains('ordering')); }
function dragSection(d,handle){
  // the other sections move around the one being held, so the finger never loses it
  const move=e=>{
    for(;;){
      const list=sumSections(), i=list.indexOf(d), up=list[i-1], down=list[i+1];
      const mid=el=>{ const r=el.getBoundingClientRect(); return r.top+r.height/2; };
      if(up&&e.clientY<mid(up)) d.after(up);
      else if(down&&e.clientY>mid(down)) d.before(down);
      else break;
    }
    if(e.clientY<90) window.scrollBy(0,-10); else if(e.clientY>innerHeight-110) window.scrollBy(0,10);
  };
  const end=()=>{
    d.classList.remove('dragging');
    window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',end); window.removeEventListener('pointercancel',end);
    store.set('mw_sumOrder',JSON.stringify(sumSections().map(x=>x.dataset.key)));
  };
  handle.addEventListener('pointerdown',e=>{
    e.preventDefault(); d.classList.add('dragging');
    window.addEventListener('pointermove',move); window.addEventListener('pointerup',end); window.addEventListener('pointercancel',end);
  });
}
(function(){
  const keys=['spend','month','budget','opening','autopay','accounts','cats','income'];
  const list=sumSections();
  list.forEach((d,i)=>{
    d.dataset.key=keys[i]||'s'+i;
    const handle=make('span','dragHandle');
    handle.title='Drag to move'; handle.setAttribute('aria-label','Drag to move');
    handle.onclick=e=>{ e.preventDefault(); e.stopPropagation(); };
    d.querySelector('summary').prepend(handle);
    dragSection(d,handle);
  });
  let saved=[]; try{ saved=JSON.parse(store.get('mw_sumOrder'))||[]; }catch(e){}
  let last=null;
  saved.forEach(k=>{
    const d=list.find(x=>x.dataset.key===k); if(!d) return;
    if(last) last.after(d); else sumSections()[0].before(d);
    last=d;
  });
})();

/* connect to the existing screens */
function closePlus(){ $id('plusMenu').hidden=true; $id('entryPlus').setAttribute('aria-expanded','false'); }
function togglePlus(){ const m=$id('plusMenu'); m.hidden=!m.hidden; $id('entryPlus').setAttribute('aria-expanded',String(!m.hidden)); }
function plusPick(what){ closePlus(); if(what==='wish'){ setHomeTab('wish'); openWish(); } else if(what==='ap') openApPop(); else { openEntryPop(); if(what==='save'){ $id('type').value='SAVING'; toggleType(); checkHDFCLive(); } } }
document.addEventListener('click',e=>{ if(!e.target.closest('#plusMenu,#entryPlus')) closePlus(); });
const baseSummary=loadSummary; loadSummary=function(){ baseSummary(); loadSpending(); loadIncome(); checkUndo(); };
function loadIncome(){
  google.script.run.withSuccessHandler(list=>{
    const box=$id('incomeList'); box.innerHTML='';
    $id('sumIncomeTotal').textContent=rupees(list.reduce((t,x)=>t+Number(x.amount),0));
    if(!list.length){ box.append(make('div','spendNote','To add one: + → Add → INCOME → tick "Repeat every month".')); return; }
    list.forEach((x,i)=>{
      const row=make('div','incRow'), b=make('button','noteBtn','Stop');
      b.onclick=()=>{ if(confirm('Stop repeating '+x.source+'? Entries already added stay.')) google.script.run.withSuccessHandler(loadIncome).deleteRecurring(i); };
      row.append(make('span','',x.source+' '+rupees(x.amount)+' to '+x.account+' · next '+x.next.slice(5)+'/'+x.next.slice(0,4)+' (day '+x.day+')'),b);
      box.append(row);
    });
  }).getRecurring();
}

/* main screen: SIP list or wish list */
const HOME_TABS=['entry','sip','wish'];
let homeTab=HOME_TABS.includes(store.get('mw_homeTab'))?store.get('mw_homeTab'):'entry';
function setHomeTab(t){
  homeTab=t; store.set('mw_homeTab',t);
  $id('entryPane').hidden=t!=='entry'; $id('sipPane').hidden=t!=='sip'; $id('wishPane').hidden=t!=='wish';
  [['tabEntry','entry'],['tabSip','sip'],['tabWish','wish']].forEach(([id,k])=>{ $id(id).classList.toggle('on',k===t); $id(id).setAttribute('aria-selected',String(k===t)); });
  if(t==='sip') loadSip();
  if(t==='entry') loadEntryList();
}
function loadSip(){
  google.script.run.withSuccessHandler(rows=>{
    google.script.run.withSuccessHandler(balances=>{
      const tbl=rows.length?apTable(rows,balances,'editSip'):'', t=apTable.totals||{amt:0,hdfcShort:0};
      const totRow=rows.length?'<div class="apRow apCols apTotal"><span class="apTotLbl">TOTAL</span><span>'+(t.hdfcShort>0?t.hdfcShort:'✓')+'</span><span>'+t.amt+'</span><span></span></div>':'';
      $id('sipList').innerHTML=rows.length?totRow+tbl:'<div class="spendNote">No pending auto-pay. Add one in Summary → Auto-Pay Schedule.</div>';
      refreshBalances(); // a payment that fell due changes the account boxes
    }).getBalancesOnly();
  }).processAutopays();
}
// the auto-pay form lives in Summary, so editing opens it there
function editSip(r){ startEditAutopay(r); }

/* undo a delete */
let undoShown=0, undoTimer=null;
function checkUndo(){
  google.script.run.withSuccessHandler(x=>{
    if(!x||x.t===undoShown||Date.now()-x.t>10000) return;
    undoShown=x.t;
    $id('undoText').textContent=x.label;
    $id('undoBar').hidden=false; clearTimeout(undoTimer);
    undoTimer=setTimeout(()=>{ $id('undoBar').hidden=true; },10000);
  }).getUndo();
}
function undoNow(){
  $id('undoBar').hidden=true;
  google.script.run.withSuccessHandler(m=>{
    if(m!=='Restored') alert(m);
    loadEntryBalances();
    const t=$id('navSel').value;
    if(t==='history') loadHistory();
    if(t==='summary'){ loadSummary(); loadAutopays(); }
  }).undoLast();
}
const baseWishes=loadWishes; loadWishes=function(){ baseWishes(); checkUndo(); };
const baseHistory=loadHistory; loadHistory=function(){ baseHistory(); checkUndo(); };

/* backup: share sheet where the phone offers it, so it can be saved to iCloud Drive */
function backedUp(){ store.set('mw_lastBackup',String(Date.now())); $id('lastBackup').textContent=backupText(); loadHome(); }
function doBackup(){
  let d={}; try{ d=JSON.parse(store.get('mw_db'))||{}; }catch(e){}
  d=Object.assign({entries:[],accounts:['HDFC','CASH'],cats:['FOOD','BILLS','TRAVEL','OTHER'],budgets:{},opening:{},autopays:[],ids:[]},d);
  delete d.trash;
  const text=JSON.stringify(d), name='money-wishes-backup-'+todayISO()+'.json';
  const download=()=>{ const a=make('a'); a.href=URL.createObjectURL(new Blob([text],{type:'application/json'})); a.download=name; document.body.append(a); a.click(); a.remove(); backedUp(); };
  download();
}

/* Face ID: the phone checks the face; the PIN always still works */
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
function faceState(){ const on=!!(store.get('mw_face')&&pinData()), s=$id('faceState');
  s.textContent='🙂'; s.style.opacity=on?'1':'.4'; s.parentNode.title='Face ID'; s.parentNode.setAttribute('aria-label','Face ID: '+(on?'On':'Off')); s.parentNode.classList.toggle('isOn',on); $id('faceBtn').hidden=!on; }
async function toggleFace(){
  if(store.get('mw_face')){ store.del('mw_face'); faceState(); return; }
  if(!pinData()){ alert('Set a PIN first, then turn on Face ID.'); openPin(); return; }
  if(!window.PublicKeyCredential){ alert('Face ID is not available here.'); return; }
  try{
    const c=await navigator.credentials.create({publicKey:{challenge:rnd(32),rp:{name:'Money & Wishes'},
      user:{id:rnd(16),name:'Money & Wishes',displayName:'Money & Wishes'},
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},timeout:60000}});
    store.set('mw_face',btoa(String.fromCharCode(...new Uint8Array(c.rawId))));
  }catch(e){ alert('Face ID was not turned on.'); }
  faceState();
}
async function faceUnlock(){
  try{
    const id=Uint8Array.from(atob(store.get('mw_face')),c=>c.charCodeAt(0));
    const r=await navigator.credentials.get({publicKey:{challenge:rnd(32),allowCredentials:[{type:'public-key',id:id}],userVerification:'required',timeout:60000}});
    // bit 4 says the phone really verified the person
    if(new Uint8Array(r.response.authenticatorData)[32]&4){ $id('lockScreen').hidden=true; return; }
  }catch(e){}
  $id('lockMsg').textContent='Face ID did not work. Use your PIN.';
}

/* money set aside for one wish */
let savingFor=null;
function openSave(w){
  savingFor=w.name;
  $id('saveTitle').textContent='Set aside for '+w.name+' ('+rupees(w.value)+')';
  $id('saveAmt').value=w.saved||''; $id('saveMsg').textContent=''; $id('savePop').hidden=false;
}
function confirmSave(){
  google.script.run.withSuccessHandler(m=>{
    if(m!=='Saved'){ $id('saveMsg').textContent=m; return; }
    $id('savePop').hidden=true; loadWishes();
  }).setSaved(savingFor,$id('saveAmt').value||0);
}
(function(){
  const menu=$id('setMenu');
  const b=make('button','setItem'); b.title='PIN lock'; b.append(make('span','','PIN lock'),make('span','','')); b.lastChild.id='pinState';
  b.onclick=openPin; menu.append(b);
  const lock=make('button','setItem'); lock.title='Lock now'; lock.append(make('span','','Lock now'),make('span','','🔒'));
  lock.onclick=()=>{ if(!pinData()){ openPin(); return; } toggleSettings(); document.querySelectorAll('.sheet').forEach(x=>{ if(x.id!=='entryPop') x.hidden=true; }); lockNow(); };
  menu.append(lock);
  const face=make('button','setItem'); face.title='Face ID'; face.append(make('span','','Face ID'),make('span','','')); face.lastChild.id='faceState';
  face.onclick=toggleFace; menu.append(face);
  const last=make('div','setLabel'); last.id='lastBackup'; menu.append(last);
  pinState(); faceState();
  // the backup button is created once the page is ready
  const hook=()=>{ const m=document.querySelector('[title="Download backup"]'); if(m) m.onclick=doBackup; };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',hook); else hook();
  $id('gearBtn').addEventListener('click',()=>{ last.textContent=backupText(); });
  lockNow();
  loadHome();
  setHomeTab(homeTab);
})();
/* offline use */
if('serviceWorker' in navigator && location.protocol!=='file:'){ navigator.serviceWorker.register('sw.js').catch(()=>{}); }
