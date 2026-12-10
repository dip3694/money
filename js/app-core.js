/* Main app: entries, wishes, accounts, categories, search, tabs, saving */
var HDN='HDFC';
let editingRow=null;
let currentRows=[];
let APP_URL='';
google.script.run.withSuccessHandler(u=>{ APP_URL=u; }).getAppUrl();

function reloadApp(){
  if(!navigator.onLine){ alert('No internet. Connect and try again.'); return; }
  if(APP_URL){ window.top.location.href=APP_URL; return; }
  google.script.run.withSuccessHandler(u=>{ window.top.location.href=u; }).getAppUrl();
}

function openEntry(sr){
  if(!APP_URL){ alert('Please wait a moment and tap again.'); return; }
  window.open(APP_URL+'?view=detail&sr='+encodeURIComponent(sr),'_blank');
}

function setTheme(t){
  const root=document.documentElement;
  // the removed glass themes fall back to the plain light or dark theme
  if(t==='glass') t='light'; if(t==='glassdark'||t==='coin') t='dark';
  if(t==='dark'||t==='book') root.setAttribute('data-theme',t);
  else { t='light'; root.removeAttribute('data-theme'); }
  try{ localStorage.setItem('mw_theme',t); }catch(e){}
  document.querySelectorAll('#themeSeg button').forEach(x=>x.classList.toggle('on',x.dataset.t===t));
}
function toggleSettings(){ const m=document.getElementById('setMenu'); m.hidden=!m.hidden; }
document.addEventListener('click',e=>{
  if(!e.target.closest('#setMenu,#gearBtn')) document.getElementById('setMenu').hidden=true;
});
(function(){ let t='light'; try{ t=localStorage.getItem('mw_theme')||'light'; }catch(e){} setTheme(t); })();
let openingBalancesCache={};

function rupees(v){return '₹'+(Math.round(v*100)/100).toLocaleString('en-IN')}
let openedWish=null;
function wishCard(w,money){
  const short=Math.max(0,Math.round((w.value-money)*100)/100), ok=short===0;
  // green fills up like a battery: the share of the price covered
  const pct=ok?100:Math.max(0,Math.min(99,money/w.value*100));
  const d=document.createElement('div'); d.className='wishRow'+(ok?' full':'')+(w.star?' starred':'')+(openedWish===w.name?' open':'');
  d.style.setProperty('--fill',pct+'%');
  d.tabIndex=0;
  const cell=(cls,text)=>{const c=document.createElement('span'); c.className=cls; c.textContent=text; d.append(c); return c;};
  const name=cell('wName',(w.star?'★ ':'')+w.name);
  { const parts=[]; if(w.goal>0) parts.push('saved '+rupees(Math.min(w.goal,w.value))); if(w.saved>0) parts.push('set aside '+rupees(w.saved)); if(parts.length){ const k=document.createElement('small'); k.textContent=parts.join(' · '); name.append(k); } }
  cell('wShort',ok?'✓':rupees(short));
  cell('wValue',rupees(w.value));
  const act=cell('wAct','');
  const btn=(icon,title,fn)=>{const b=document.createElement('button'); b.className='delbtn'; b.title=title;
    const i=document.createElement('b'); i.textContent=icon; const t=document.createElement('span'); t.textContent=title;
    b.append(i,t); b.onclick=e=>{ e.stopPropagation(); fn(); }; act.append(b);};
  btn(w.star?'★':'☆','Priority',()=>google.script.run.withSuccessHandler(loadWishes).starWish(w.name));
  btn('💰','Save',()=>openSave(w));
  btn('🛒','Bought',()=>openBuy(w));
  btn('✎','Edit',()=>openWish(w));
  btn('✕','Delete',()=>{ if(confirm('Remove "'+w.name+'" from wishes?')) google.script.run.withSuccessHandler(loadWishes).deleteWish(w.name); });
  const toggle=()=>{ const was=d.classList.contains('open');
    document.querySelectorAll('#wishList .wishRow.open').forEach(x=>x.classList.remove('open'));
    d.classList.toggle('open',!was); openedWish=was?null:w.name; };
  d.onclick=toggle;
  d.onkeydown=e=>{ if(e.target===d&&(e.key==='Enter'||e.key===' ')){ e.preventDefault(); toggle(); } };
  return d;
}
function loadWishes(){
  google.script.run.withSuccessHandler(r=>{
    const money=Math.max(0,r.money), list=document.getElementById('wishList');
    list.innerHTML='';
    document.getElementById('wishHead').style.display=r.wishes.length?'':'none';
    r.wishes.sort((a,b)=>(!!b.star-!!a.star)||a.value-b.value);
    // set-aside money belongs to its own wish; only the rest is free
    const own=new Map(), have=new Map();
    let free=money, aside=0;
    r.wishes.forEach(w=>{ const g=Math.min(Number(w.goal)||0,w.value), x=Math.min(Number(w.saved)||0,w.value-g,free); own.set(w,g+x); free-=x; aside+=x; });
    // with a star, free money is shared in list order; without one, each wish is checked on its own
    const shared=r.wishes.some(w=>w.star);
    let left=free;
    r.wishes.forEach(w=>{ have.set(w,Math.round((own.get(w)+(shared?left:free))*100)/100); if(shared) left=Math.max(0,left-(w.value-own.get(w))); });
    // fully green first, then by how much is filled
    const fill=w=>Math.min(1,have.get(w)/w.value);
    if(!shared) r.wishes.sort((a,b)=>fill(b)-fill(a)||a.value-b.value);
    const notes=[];
    if(aside>0) notes.push(rupees(aside)+' set aside');
    const held=document.getElementById('wishMoney');
    held.hidden=!(notes.length&&(r.wishes.length||r.saving>0));
    held.textContent=notes.join(' · ');
    if(r.saving>0||r.wishes.length){
      const sr=document.createElement('div'); sr.className='wishRow plain savingRow'; sr.style.setProperty('--fill','0%');
      [['wName','💰 Saving'],['wShort',''],['wValue',rupees(r.saving||0)]].forEach(c=>{const e=document.createElement('span'); e.className=c[0]; e.textContent=c[1]; sr.append(e);});
      sr.title='Saved without choosing a goal';
      list.append(sr);
    }
    document.getElementById('wishHead').style.display=(r.wishes.length||r.saving>0)?'':'none';
    r.wishes.forEach(w=>list.append(wishCard(w,have.get(w))));
  }).getWishData();
}
let editingWish=null;
function openWish(w){
  editingWish=w?w.name:null;
  document.getElementById('wishPopTitle').textContent=w?'Edit wish':'New wish';
  document.getElementById('wishSave').textContent=w?'Save':'Add';
  document.getElementById('wishName').value=w?w.name:'';
  document.getElementById('wishValue').value=w?w.value:'';
  document.getElementById('wishMsg').textContent='';
  document.getElementById('wishPop').hidden=false;
  document.getElementById('wishName').focus();
}
function closeWish(){ document.getElementById('wishPop').hidden=true; }
function saveWishUI(){
  const n=document.getElementById('wishName').value, v=document.getElementById('wishValue').value;
  const run=google.script.run.withSuccessHandler(m=>{
    if(m==='Wish added'||m==='Price updated'||m==='Wish updated'){ closeWish(); loadWishes(); }
    else document.getElementById('wishMsg').textContent=m;
  });
  if(editingWish===null) run.saveWish(n,v); else run.editWish(editingWish,n,v);
}
function loadEntryBalances(){
  refreshBalances();
  if(window.mwReady){ loadHome(); if(homeTab==='sip') loadSip(); if(homeTab==='entry') loadEntryList(); }
}
function refreshBalances(){
  loadWishes();
  google.script.run.withSuccessHandler(bal=>{
    let html='';
    Object.keys(bal).forEach(a=>{
      const v=bal[a];
      html+='<div class="sumItem" style="cursor:pointer" onclick="goToAccountHistory(\''+a+'\')"><div class="lbl">'+a+'</div><div class="val" style="color:'+(v<0?'#e57373':'var(--accent)')+'">₹'+v.toFixed(0)+'</div></div>';
    });
    document.getElementById('entryBalances').innerHTML=html;
  }).getBalancesOnly();
}
function goToAccountHistory(account){
  document.getElementById('searchField').value='account';
  onSearchFieldChange();
  document.getElementById('searchAccountSel').value=account;
  showTab('history');
}
loadEntryBalances();
// convert any due auto-pays (if balance is enough) as soon as the app opens
google.script.run.withSuccessHandler(()=>{ loadEntryBalances(); }).processAutopays();
document.getElementById('date').valueAsDate=new Date();
const now=new Date();
const curMonthStr=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
document.getElementById('monthPick').value=curMonthStr;
document.getElementById('histMonth').value=curMonthStr;
(function initYears(){
  const cy=new Date().getFullYear();
  let opts='';
  for(let y=cy+1;y>=cy-5;y--){ opts+='<option value="'+y+'"'+(y===cy?' selected':'')+'>'+y+'</option>'; }
  document.getElementById('histYear').innerHTML=opts;
})();
updatePendingBadge();
if(navigator.onLine) syncPending();

google.script.run.withSuccessHandler(l=>{
  fill('account',l.fromList); fill('from',l.fromList); fill('to',l.fromList); fill('for',l.forList);
  fill('budCat',l.forList); fill('apAccount',l.fromList); fill('searchAccountSel',l.fromList);
  checkHDFCLive();
}).getLists();

function refreshAllLists(){
  google.script.run.withSuccessHandler(l=>{
    fill('account',l.fromList); fill('from',l.fromList); fill('to',l.fromList); fill('for',l.forList);
    fill('budCat',l.forList); fill('apAccount',l.fromList); fill('searchAccountSel',l.fromList);
    renderAcctList(l.fromList);
    renderCatMgmtList(l.forList);
  }).getLists();
}
function renderAcctList(arr){
  if(!arr.length){document.getElementById('acctList').innerHTML='<p style="font-size:13px;color:#666">No accounts yet.</p>';return;}
  let html='';
  arr.forEach(a=>{
    html+='<div class="apRow"><span>'+a+'</span><button class="del" title="Remove" onclick="removeAcctUI(\''+a+'\')">🗑️</button></div>';
  });
  document.getElementById('acctList').innerHTML=html;
}
function renderCatMgmtList(arr){
  const box=document.getElementById('catMgmtList'); box.innerHTML='';
  if(!arr.length){box.innerHTML='<p style="font-size:13px;color:#666">No categories yet.</p>';return;}
  arr.forEach(c=>{
    const row=document.createElement('div'); row.className='apRow';
    const name=document.createElement('span'); name.textContent=c;
    const tools=document.createElement('span'); tools.className='rowTools';
    [['✏️','editbtn','Edit',()=>renameCatUI(c)],['🗑️','del','Remove',()=>removeCatUI(c)]].forEach(([icon,cls,title,fn])=>{
      const b=document.createElement('button'); b.className=cls; b.title=title; b.setAttribute('aria-label',title+' '+c); b.textContent=icon; b.onclick=fn; tools.append(b);
    });
    row.append(name,tools); box.append(row);
  });
}
function renameCatUI(old){
  const name=prompt('New name for "'+old+'"',old);
  if(name===null||name.trim()===old) return;
  google.script.run.withSuccessHandler(m=>{
    if(m!=='Renamed'){alert(m);return;}
    refreshAllLists(); loadSummary(); loadEntryBalances();
  }).renameCategory(old,name);
}
function addAcctUI(){
  const name=document.getElementById('newAcct').value.trim();
  if(!name){alert('Enter an account name');return;}
  google.script.run.withSuccessHandler(m=>{
    document.getElementById('newAcct').value='';
    refreshAllLists();
  }).addAccount(name);
}
function removeAcctUI(name){
  if(!confirm('Remove "'+name+'" from account list? Past entries keep showing it, but it won\'t appear in dropdowns anymore.')) return;
  google.script.run.withSuccessHandler(()=>{ refreshAllLists(); }).removeAccount(name);
}
function addCatUI(){
  const name=document.getElementById('newCat').value.trim();
  if(!name){alert('Enter a category name');return;}
  google.script.run.withSuccessHandler(m=>{
    document.getElementById('newCat').value='';
    refreshAllLists();
  }).addCategory(name);
}
function removeCatUI(name){
  if(!confirm('Remove "'+name+'" from category list? Past entries keep showing it, but it won\'t appear in dropdowns anymore.')) return;
  google.script.run.withSuccessHandler(()=>{ refreshAllLists(); }).removeCategory(name);
}

function fill(id,arr){
  document.getElementById(id).innerHTML='<option value="">Select</option>'+arr.map(x=>'<option>'+x+'</option>').join('');
}
let quickAmts=[50,100,500,1000];
function fillQuickAmts(list){
  quickAmts=list;
  const sel=$id('quickAmtSel'); sel.innerHTML='';
  sel.append(new Option('--',''));
  list.forEach(v=>sel.append(new Option('₹'+v,String(v))));
}
function loadQuickAmts(){
  google.script.run.withSuccessHandler(l=>fillQuickAmts(l)).getQuickAmts();
}
function editQuickAmts(){
  const cur=quickAmts.join(', ');
  const t=prompt('Your quick amounts, separated by commas (for example: 50, 120, 450, 1000):',cur);
  if(t===null) return;
  const nums=t.split(/[,\s]+/).filter(x=>x!=='').map(Number);
  if(!nums.length||nums.some(n=>!(n>0))){ alert('Enter positive numbers only, separated by commas'); return; }
  google.script.run.withSuccessHandler(m=>{ loadQuickAmts(); $id('msg').textContent=m; }).withFailureHandler(()=>alert('Could not save. Check your connection and try again.')).saveQuickAmts(nums);
  fillQuickAmts(nums.map(n=>Math.round(n*100)/100).filter((n,i,a)=>a.indexOf(n)===i).slice(0,12));
}
function applyQuickAmt(){
  const sel=document.getElementById('quickAmtSel');
  if(sel.value) document.getElementById('amount').value=sel.value;
  sel.value='';
}
function fillGoal(cb){
  const sel=document.getElementById('goalSel'), prev=sel.value;
  google.script.run.withSuccessHandler(r=>{
    sel.innerHTML=''; sel.append(new Option('No goal',''));
    r.wishes.forEach(w=>sel.append(new Option(w.name,w.name)));
    sel.value=prev; if(sel.value!==prev) sel.value='';
    if(cb) cb();
  }).getWishData();
}
function toggleType(){
  const type=document.getElementById('type').value;
  const isTransfer = type==='TRANSFER';
  const isIncome = type==='INCOME';
  document.getElementById('transferRow').style.display = isTransfer?'flex':'none';
  document.getElementById('accountForRow').style.display = isTransfer?'none':'flex';
  document.getElementById('accountLabel').innerText = isIncome?'TO':'FROM';
  document.getElementById('forLabel').innerText = isIncome?'SOURCE':'FOR';
  document.getElementById('for').parentNode.style.display = type==='SAVING'?'none':'';
  document.getElementById('goalBox').style.display = type==='SAVING'?'':'none';
  if(type==='SAVING') fillGoal();
  document.getElementById('repeatRow').hidden = !isIncome || !!editingRow;
  if(!isIncome) document.getElementById('repeatIncome').checked=false;
  if(window.splitSync) splitSync();
}
function save(){
  const g=id=>document.getElementById(id).value;
  if(!g('date')||!g('amount')){alert('Fill DATE and AMOUNT');return;}
  if(g('type')==='SAVING'&&!g('account')){alert('Choose the account to save from');return;}
  const b=document.getElementById('btn'); b.disabled=true;
  const data={date:g('date'),amount:g('amount'),type:g('type'),account:g('account'),from:g('from'),to:g('to'),for:g('for'),notes:g('notes')};
  data.goal=data.type==='SAVING'?g('goalSel'):undefined;
  data.repeat=!editingRow&&data.type==='INCOME'&&document.getElementById('repeatIncome').checked;
  if(data.type==='EXPENSE'&&!editingRow&&document.getElementById('splitOn').checked){const sp=readSplit(); if(sp.error){alert(sp.error);b.disabled=false;return;} data.splits=sp.lines; data.for='';}
  if(data.repeat&&(!data.account||!data.for)){alert('Choose TO and SOURCE for a repeating income');b.disabled=false;return;}
  if(editingRow){
    if(!navigator.onLine){
      alert('Editing needs internet. Please try again once you\'re back online.');
      b.disabled=false;
      return;
    }
    google.script.run.withSuccessHandler(m=>{
      b.disabled=false;
      cancelEdit();
      document.getElementById('msg').innerText=m;
      loadEntryBalances();
    }).withFailureHandler(err=>{
      alert('Could not save the update — check your connection and try again.');
      b.disabled=false;
    }).updateEntryRow(editingRow, data);
  }else{
    if(!navigator.onLine){
      queueOffline(data);
      $id('entryPop').hidden=true;
      document.getElementById('msg').innerText='No internet — saved offline. Will sync automatically when back online.';
      b.disabled=false;
      ['amount','notes'].forEach(i=>document.getElementById(i).value='');
      document.getElementById('account').value=''; document.getElementById('from').value='';
      document.getElementById('for').value=''; document.getElementById('to').value='';
      return;
    }
    google.script.run.withSuccessHandler(m=>{
      document.getElementById('msg').innerText=m; b.disabled=false; $id('entryPop').hidden=true;
      ['amount','notes'].forEach(i=>document.getElementById(i).value='');
      document.getElementById('account').value=''; document.getElementById('from').value='';
      document.getElementById('for').value=''; document.getElementById('to').value='';
      loadEntryBalances();
    }).withFailureHandler(err=>{
      queueOffline(data);
      $id('entryPop').hidden=true;
      document.getElementById('msg').innerText='Connection issue — saved offline. Will sync automatically.';
      b.disabled=false;
      ['amount','notes'].forEach(i=>document.getElementById(i).value='');
      document.getElementById('account').value=''; document.getElementById('from').value='';
      document.getElementById('for').value=''; document.getElementById('to').value='';
    }).saveEntry(data);
  }
}
function queueOffline(data){
  const key='mw_pending_entries';
  const arr=JSON.parse(localStorage.getItem(key)||'[]');
  arr.push(data);
  localStorage.setItem(key, JSON.stringify(arr));
  updatePendingBadge();
}
function updatePendingBadge(){
  const arr=JSON.parse(localStorage.getItem('mw_pending_entries')||'[]');
  const badge=document.getElementById('pendingBadge');
  if(arr.length){
    badge.style.display='block';
    badge.innerText='⏳ '+arr.length+' entr'+(arr.length>1?'ies':'y')+' waiting — tap to sync';
  }else{
    badge.style.display='none';
  }
}
function syncPending(){
  const arr=JSON.parse(localStorage.getItem('mw_pending_entries')||'[]');
  if(!arr.length) return;
  if(!navigator.onLine){ return; }
  const next=arr[0];
  google.script.run.withSuccessHandler(()=>{
    const remaining=JSON.parse(localStorage.getItem('mw_pending_entries')||'[]');
    remaining.shift();
    localStorage.setItem('mw_pending_entries', JSON.stringify(remaining));
    updatePendingBadge();
    loadEntryBalances();
    if(remaining.length) syncPending();
    else document.getElementById('msg').innerText='All offline entries synced.';
  }).withFailureHandler(()=>{
    // still offline or a real error — leave queue intact, try again later
  }).saveEntry(next);
}
window.addEventListener('online', syncPending);
function cancelEdit(){
  editingRow=null;
  document.getElementById('editBanner').style.display='none';
  document.getElementById('cancelEdit').style.display='none';
  document.getElementById('btn').innerText='SUBMIT';
  document.getElementById('msg').innerText='';
  ['amount','notes'].forEach(i=>document.getElementById(i).value='');
  document.getElementById('type').value='EXPENSE'; toggleType();
  document.getElementById('date').valueAsDate=new Date();
  document.getElementById('entryPop').hidden=true;
}
function openEntryPop(){
  loadQuickAmts();
  if(window.splitReset) splitReset();
  $id('repeatIncome').checked=false; toggleType();
  if(!editingRow) $id('date').value=todayISO();
  $id('entryTitle').textContent='✏️';
  $id('msg').textContent='';
  $id('entryPop').hidden=false;
}
function closeEntryPop(){
  cancelEdit();
  ['account','for','from','to','goalSel'].forEach(i=>$id(i).value='');
  const h=$id('hdfcNote'); h.innerHTML=''; h.removeAttribute('style');
}

(function initSwipe(){
  const order=['entry','history','summary'];
  let start=null;
  document.addEventListener('touchstart',e=>{
    const t=e.touches[0];
    // ignore two-finger gestures and swipes that begin on a field or the menu
    start=(e.touches.length===1&&!e.target.closest('input,select,textarea,.tabs,#setMenu,#wishPop,#entryPop,#plusMenu,.dragHandle,#buyPop,#pinPop,#savePop,#undoBar,#lockScreen'))?{x:t.clientX,y:t.clientY,at:Date.now()}:null;
  },{passive:true});
  document.addEventListener('touchcancel',()=>{start=null;},{passive:true});
  document.addEventListener('touchend',e=>{
    if(!start) return;
    const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y, ms=Date.now()-start.at;
    start=null;
    if(ms>700||Math.abs(dx)<70||Math.abs(dx)<2*Math.abs(dy)) return;
    const cur=document.getElementById('navSel').value, dir=dx<0?1:-1;
    if(cur==='entry'){
      const ti=HOME_TABS.indexOf(homeTab)+dir;
      if(ti>=0&&ti<HOME_TABS.length){ setHomeTab(HOME_TABS[ti]); return; }
    }
    const next=order.indexOf(cur)+dir;
    if(next>=0&&next<order.length) { showTab(order[next]); window.scrollTo(0,0); }
  },{passive:true});
})();

function showTab(name){
  document.getElementById('navSel').value=name;
  if(name==='entry') loadEntryBalances();
  document.getElementById('entryTab').style.display = name==='entry'?'block':'none';
  document.getElementById('historyTab').style.display = name==='history'?'block':'none';
  document.getElementById('summaryTab').style.display = name==='summary'?'block':'none';
  if(name==='history') loadHistory();
  if(name==='summary'){ loadAutopays(); loadOpeningBalances(); refreshAllLists(); }
  if(!window.mwReady) return; // the rest needs the whole page to be loaded
  closePlus();
  $id('sumHeadBox').hidden=name!=='summary';
  $id('histHead').hidden=name!=='history';
  if(name!=='summary') setOrdering(false);
  document.querySelectorAll('.navBtns button').forEach(b=>b.classList.toggle('on',b.dataset.n===name));
}
let currentFilteredRows=[];

function todayISO(){
  const t=new Date();
  return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');
}
function toDDMMYYYY(iso){
  const [y,m,d]=iso.split('-');
  return d+'-'+m+'-'+y;
}
function onViewModeChange(){
  const m=document.getElementById('viewMode').value;
  document.getElementById('histMonth').style.display = m==='month'?'block':'none';
  document.getElementById('dateFilter').style.display = m==='date'?'block':'none';
  document.getElementById('histYear').style.display = m==='year'?'block':'none';
  document.getElementById('viewValueLabel').innerText = m==='month'?'MONTH':(m==='date'?'DATE':'YEAR');
  if(m==='date' && !document.getElementById('dateFilter').value){
    document.getElementById('dateFilter').value=todayISO();
  }
  loadHistory();
}
function onSearchFieldChange(){
  const f=document.getElementById('searchField').value;
  const box=document.getElementById('searchBox');
  const sel=document.getElementById('searchAccountSel');
  box.value=''; sel.value='';
  if(f==='account'){
    box.style.display='none';
    sel.style.display='block';
  }else{
    sel.style.display='none';
    box.style.display='block';
    if(f==='for'){ box.disabled=false; box.placeholder='Search FOR / category'; }
    else if(f==='notes'){ box.disabled=false; box.placeholder='Search notes'; }
    else { box.disabled=true; box.placeholder='Pick a field first'; }
  }
  renderHistory();
}
function loadHistory(){
  document.getElementById('histBox').innerText='Loading...';
  const mode=document.getElementById('viewMode').value;
  const done=rows=>{ currentRows=rows; renderHistory(); };
  if(mode==='year'){
    google.script.run.withSuccessHandler(done).getEntriesForYear(document.getElementById('histYear').value);
  }else if(mode==='date'){
    const d=document.getElementById('dateFilter').value;
    if(!d){ currentRows=[]; renderHistory(); return; }
    google.script.run.withSuccessHandler(done).getEntriesForMonth(d.slice(0,7));
  }else{
    google.script.run.withSuccessHandler(done).getEntriesForMonth(document.getElementById('histMonth').value);
  }
}
function entryTable(rows){
  let html='<table><tr><th>SR</th><th>Date</th><th>Amt</th><th>Acc</th><th>For</th><th></th></tr>';
  rows.forEach(r=>{
    const cls = r.type==='TRANSFER'?'trf':(r.type==='INCOME'?'inc':(r.type==='SAVING'?'sav':'exp'));
    const js=JSON.stringify(r).replace(/'/g,'\\u0027');
    html+='<tr class="histRow '+cls+'" onclick=\'startEdit('+js+')\'><td>'+r.sr+'</td><td>'+r.date+'</td><td>'+r.amount+'</td><td>'+r.from+'</td><td>'+r.for+(r.grp?' 🔗':'')+'</td>'
        +'<td style="white-space:nowrap"><button class="editbtn" title="Edit" onclick=\'event.stopPropagation();startEdit('+js+')\'>✏️</button>'
        +'<button class="delbtn" title="Delete" onclick="event.stopPropagation();delRow('+r.row+',this,&quot;'+(r.grp||'')+'&quot;)">🗑️</button></td></tr>';
  });
  return html+'</table>';
}
function loadEntryList(){
  google.script.run.withSuccessHandler(rows=>{
    $id('entryList').innerHTML=rows.length?entryTable(rows):'<div class="spendNote">No entries this month. Tap + to add one.</div>';
  }).getEntriesForMonth(todayISO().slice(0,7));
}
function renderHistory(){
  const mode=document.getElementById('viewMode').value;
  const typeF=document.getElementById('typeFilter').value;
  const field=document.getElementById('searchField').value;
  const text=document.getElementById('searchBox').value.toLowerCase().trim();
  const acc=document.getElementById('searchAccountSel').value;
  let rows=currentRows;

  if(mode==='date'){
    const d=document.getElementById('dateFilter').value;
    if(d) rows=rows.filter(r=>r.date===toDDMMYYYY(d));
  }
  if(typeF) rows=rows.filter(r=>r.type===typeF);
  if(field==='account' && acc){
    rows=rows.filter(r=>String(r.from)===acc || String(r.for)==='TO: '+acc);
  }else if(field==='for' && text){
    rows=rows.filter(r=>String(r.for).toLowerCase().includes(text));
  }else if(field==='notes' && text){
    rows=rows.filter(r=>String(r.notes||'').toLowerCase().includes(text));
  }
  currentFilteredRows=rows;

  let totalExp=0, totalInc=0, totalTrf=0, totalSav=0;
  rows.forEach(r=>{
    const amt=Number(r.amount)||0;
    if(r.type==='EXPENSE') totalExp+=amt;
    else if(r.type==='INCOME') totalInc+=amt;
    else if(r.type==='TRANSFER') totalTrf+=amt;
    else if(r.type==='SAVING') totalSav+=amt;
  });
  document.getElementById('histTotals').innerHTML =
    '<div class="sumItem"><div class="lbl">Expense</div><div class="val" style="color:#c0392b">₹'+totalExp.toFixed(0)+'</div></div>'+
    '<div class="sumItem"><div class="lbl">Income</div><div class="val" style="color:#27ae60">₹'+totalInc.toFixed(0)+'</div></div>'+
    '<div class="sumItem"><div class="lbl">Transfer</div><div class="val" style="color:#2980b9">₹'+totalTrf.toFixed(0)+'</div></div>'+
    '<div class="sumItem"><div class="lbl">Saving</div><div class="val" style="color:#8e44ad">₹'+totalSav.toFixed(0)+'</div></div>';

  if(!rows.length){document.getElementById('histBox').innerHTML='<p>No entries match.</p>';return;}
  const html=entryTable(rows);
  document.getElementById('histBox').innerHTML=html;
}
function delRow(rowNum, btn, grp){
  const done=()=>{ loadHistory(); loadEntryBalances(); };
  const one=()=>{ btn.disabled=true; btn.innerText='...'; google.script.run.withSuccessHandler(done).deleteEntryRow(rowNum); };
  if(grp){
    google.script.run.withSuccessHandler(i=>{
      if(i.count>1){
        if(confirm('This line is part of a split payment: '+i.count+' lines, total \u20b9'+i.total+'.\n\nOK = delete the WHOLE split\nCancel = choose again')){
          btn.disabled=true; btn.innerText='...'; google.script.run.withSuccessHandler(done).deleteSplit(grp); return;
        }
        if(!confirm('Delete only this one line? The other lines stay.')) return;
        one();
      }else if(confirm('Delete this entry?')) one();
    }).getSplitInfo(grp);
    return;
  }
  if(!confirm('Delete this entry?')) return;
  one();
}
function startEdit(r){
  editingRow=r.row;
  document.getElementById('editSr').innerText=r.sr;
  document.getElementById('editBanner').style.display='block';
  document.getElementById('splitNote').textContent=r.grp?' This is one line of a split payment: date, account and note changes apply to every line.':'';
  document.getElementById('cancelEdit').style.display='block';
  document.getElementById('btn').innerText='UPDATE';

  const [dd,mm,yyyy]=r.date.split('-');
  document.getElementById('date').value=yyyy+'-'+mm+'-'+dd;
  document.getElementById('amount').value=r.amount;
  document.getElementById('notes').value=r.notes||'';
  document.getElementById('type').value=r.type;
  toggleType();
  if(r.type==='TRANSFER'){
    document.getElementById('from').value=r.from;
    document.getElementById('to').value=r.for.startsWith('TO: ')?r.for.slice(4):'';
  }else if(r.type==='INCOME'){
    document.getElementById('account').value=r.from;
    document.getElementById('for').value=r.for.startsWith('SOURCE: ')?r.for.slice(8):'';
  }else if(r.type==='SAVING'){
    document.getElementById('account').value=r.from;
    fillGoal(()=>{ document.getElementById('goalSel').value=String(r.for).startsWith('SAVING: ')?String(r.for).slice(8):''; });
  }else{
    document.getElementById('account').value=r.from;
    document.getElementById('for').value=r.for;
  }
  showTab('entry');
  openEntryPop();
}

function loadSummary(){
  const month=document.getElementById('monthPick').value;
  document.getElementById('catBox').innerText='Loading...';
  document.getElementById('balBox').innerHTML='';
  document.getElementById('sumBox').innerHTML='';
  google.script.run.withSuccessHandler(s=>{
    let balHtml='';
    Object.keys(s.balances).forEach(acc=>{
      const v=s.balances[acc];
      balHtml+='<div class="balCard"><span>'+acc+'</span><b class="'+(v<0?'negBal':'')+'">₹'+v.toFixed(2)+'</b></div>';
    });
    balHtml+='<div class="balCard"><span>💰 Total saved</span><b style="color:#8e44ad">₹'+s.savedAll.toFixed(2)+'</b></div>';
    document.getElementById('balBox').innerHTML=balHtml;
    const netTotal=Object.values(s.balances).reduce((a,b)=>a+b,0);
    document.getElementById('sumMonthTotal').innerText='₹'+netTotal.toFixed(0);

    document.getElementById('sumBox').innerHTML=
      '<div class="sumItem"><div class="lbl">Spent</div><div class="val" style="color:#c0392b">₹'+s.expenseTotal.toFixed(0)+'</div></div>'+
      '<div class="sumItem"><div class="lbl">Income</div><div class="val" style="color:#27ae60">₹'+s.incomeTotal.toFixed(0)+'</div></div>'+
      '<div class="sumItem"><div class="lbl">Transferred</div><div class="val" style="color:#2980b9">₹'+s.transferTotal.toFixed(0)+'</div></div>'+
      '<div class="sumItem"><div class="lbl">Saved</div><div class="val" style="color:#8e44ad">₹'+s.savedMonth.toFixed(0)+'</div></div>';

    const overIncome = s.totalBudgeted>s.incomeTotal && s.incomeTotal>0;
    document.getElementById('sumBudgetTotal').innerText='₹'+s.totalBudgeted.toFixed(0);
    document.getElementById('totalBudgetBox').innerHTML=
      '<div class="lbl">Total Budgeted (all categories)</div>'+
      '<div class="val" style="color:'+(overIncome?'#e57373':'var(--accent)')+'">₹'+s.totalBudgeted.toFixed(0)+
      (s.incomeTotal>0 ? (' / ₹'+s.incomeTotal.toFixed(0)+' income'+(overIncome?' ⚠ Over income':'')) : '')+'</div>';

    if(!s.categories.length){
      document.getElementById('catBox').innerText='No categories yet.';
    }else{
      let html='';
      s.categories.forEach(c=>{
        if(c.limit>0){
          const pct=Math.min(100,(c.total/c.limit)*100);
          const over=c.total>c.limit;
          html+='<div class="budRow'+(over?' budOver':'')+'"><span>'+c.name+'</span><span>₹'+c.total.toFixed(0)+' / ₹'+c.limit.toFixed(0)+(over?' ⚠':'')
              +' <button class="editbtn" title="Edit budget" onclick="editBudgetInline(\''+c.name+'\','+c.limit+')">✏️</button></span></div>'
              +'<div class="budBar'+(over?' budOver':'')+'"><div class="budFill" style="width:'+pct+'%"></div></div>';
        }else{
          html+='<div class="budRow"><span>'+c.name+'</span><span>₹'+c.total.toFixed(2)
              +' <button class="editbtn" title="Set budget" onclick="editBudgetInline(\''+c.name+'\',0)">✏️</button></span></div>';
        }
      });
      document.getElementById('catBox').innerHTML=html;
    }
  }).getSummary(month);
  loadAutopaySummary();
}
function editBudgetInline(category, currentLimit){
  const val=prompt('Set monthly budget for '+category, currentLimit||'');
  if(val===null) return;
  const num=Number(val);
  if(isNaN(num)||num<0){alert('Enter a valid number');return;}
  google.script.run.withSuccessHandler(()=>{ loadSummary(); }).saveBudget(category, num);
}
function setBudget(){
  const cat=document.getElementById('budCat').value;
  const limit=document.getElementById('budLimit').value;
  if(!cat||!limit){alert('Pick a category and enter a limit');return;}
  google.script.run.withSuccessHandler(()=>{
    document.getElementById('budLimit').value='';
    loadSummary();
  }).saveBudget(cat, Number(limit));
}
function setOpeningBalanceInline(account, btn){
  const row=btn.closest('.obEditRow');
  const amt=row.querySelector('input').value;
  if(amt===''){alert('Enter an amount');return;}
  btn.disabled=true; btn.innerText='...';
  google.script.run.withSuccessHandler(()=>{
    btn.disabled=false; btn.innerText='Save';
    loadOpeningBalances();
    loadSummary();
  }).saveOpeningBalance(account, Number(amt));
}
function loadOpeningBalances(){
  google.script.run.withSuccessHandler(rows=>{
    const total=rows.reduce((s,r)=>s+(Number(r.amount)||0),0);
    document.getElementById('sumOpeningTotal').innerText='₹'+total.toFixed(0);
    if(!rows.length){document.getElementById('obList').innerHTML='<p style="font-size:13px;color:#666">No accounts found.</p>';return;}
    let html='';
    rows.forEach(r=>{
      html+='<div class="obEditRow" style="display:flex;gap:6px;align-items:center;margin-top:6px">'
          +'<span style="flex:1;font-size:13px;font-weight:bold">'+r.account+'</span>'
          +'<input type="number" value="'+r.amount+'" style="flex:1;margin-top:0;padding:8px">'
          +'<button class="smallbtn" style="margin-top:0" onclick="setOpeningBalanceInline(\''+r.account+'\',this)">Save</button>'
          +'</div>';
    });
    document.getElementById('obList').innerHTML=html;
  }).getOpeningBalances();
}
function apTable(rows,balances,editFn){
      const left=Object.assign({},balances), stopped={};
      let totAmt=0, hdfcShort=0;
      let html='<div class="apCols apHead"><span>BANK</span><span>FOR</span><span>DT</span><span>SHORT</span><span>AMT</span><span></span></div>';
      // bank is shown by its first letter; three letters if two banks share it
      const banks=Object.keys(balances);
      const bankCode=n=>banks.some(b=>b!==n&&b.charAt(0)===String(n).charAt(0))?String(n).slice(0,3):String(n).charAt(0);
      rows.forEach(r=>{
        const unpaid=r.status==='UNPAID';
        // balance is used up in list order: the first entry counts first
        const need=Number(r.amount)||0, have=Math.round((left[r.account]||0)*100)/100;
        const blocked=!!stopped[r.account];
        const covered=!unpaid&&!blocked&&need<=have;
        // battery fill: only the first date that falls short gets the leftover; later dates stay empty
        const pct=covered?100:blocked||need<=0?0:Math.max(0,Math.min(99,have/need*100));
        if(covered) left[r.account]=have-need; else stopped[r.account]=true;
        const short=covered?'✓':String(Math.round((need-(blocked?0:Math.max(0,Math.min(have,need))))*100)/100);
        totAmt+=need;
        if(r.account==='HDFC'&&!covered) hdfcShort+=need-(blocked?0:Math.max(0,Math.min(have,need)));
        const iso=String(r.dueDateISO), dt=iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(2,4);
        html+='<div class="apRow apBar apCols'+(covered?' full':'')+'" style="--fill:'+pct+'%">'
            +'<span title="'+r.account+'">'+bankCode(r.account)+'</span><span class="apFor">'+(r.repeat?'↻ ':'')+r.label+'</span>'
            +'<span'+(unpaid?' class="apDue" title="Not paid"':'')+'>'+dt+'</span><span>'+short+'</span><span>'+r.amount+'</span>'
            +'<span class="apBtns"><button class="editbtn" title="Edit" onclick=\''+editFn+'('+JSON.stringify(r)+')\'>✏️</button>'
            +'<button class="del" title="Delete" onclick="delAutopay('+r.row+')">🗑️</button></span></div>';
      });
      apTable.totals={amt:Math.round(totAmt*100)/100,hdfcShort:Math.round(hdfcShort*100)/100};
      return html;
}
function loadAutopays(){
  document.getElementById('apList').innerHTML='Checking...';
  google.script.run.withSuccessHandler(rows=>{ google.script.run.withSuccessHandler(balances=>{
    const total=rows.reduce((s,r)=>s+(Number(r.amount)||0),0);
    document.getElementById('sumAutopayTotal').innerText='₹'+total.toFixed(0);
    if(!rows.length){document.getElementById('apList').innerHTML='<p style="font-size:13px;color:#666">No pending auto-pay.</p>';}
    else{
      document.getElementById('apList').innerHTML=apTable(rows,balances,'startEditAutopay');
    }
    // auto-pays that were converted into entries change balances/history
    loadEntryBalances();
    loadSummary();
  }).getBalancesOnly(); }).processAutopays();
}
let editingAutopayRow=null;
function startEditAutopay(r){
  editingAutopayRow=r.row;
  editingAutopay=r;
  document.getElementById('apRepeat').checked=!!r.repeat;
  document.getElementById('apCancel').style.display='';
  document.getElementById('apAccount').value=r.account;
  document.getElementById('apLabel').value=r.label;
  document.getElementById('apDate').value=r.dueDateISO;
  document.getElementById('apAmount').value=r.amount;
  const btn=document.querySelector('[onclick="addAutopay()"]');
  if(btn) btn.innerText='Update Auto-Pay';
}
let editingAutopay=null;
const _sea=startEditAutopay; startEditAutopay=function(r){ _sea(r); $id('apPop').hidden=false; };
function openApPop(){ cancelAutopayEdit(); if(!$id('apDate').value) $id('apDate').value=todayISO(); $id('apPop').hidden=false; }
function closeApPop(){ $id('apPop').hidden=true; cancelAutopayEdit(); }
function cancelAutopayEdit(){
  editingAutopayRow=null;
  editingAutopay=null;
  document.getElementById('apRepeat').checked=false;
  document.getElementById('apCancel').style.display='none';
  document.getElementById('apLabel').value='';
  document.getElementById('apDate').value='';
  document.getElementById('apAmount').value='';
  const btn=document.querySelector('[onclick="addAutopay()"]');
  if(btn) btn.innerText='Add Auto-Pay';
}
function addAutopay(){
  const acc=document.getElementById('apAccount').value;
  const label=document.getElementById('apLabel').value;
  const dateVal=document.getElementById('apDate').value;
  const amount=document.getElementById('apAmount').value;
  if(!acc||!label||!dateVal||!amount){alert('Fill all auto-pay fields');return;}
  // an unchanged date keeps its day (the 31st stays the 31st after a short month)
  const day=editingAutopay&&dateVal===editingAutopay.dueDateISO?Number(editingAutopay.day):Number(dateVal.split('-')[2]);
  const repeat=document.getElementById('apRepeat').checked;
  const startMonth=dateVal.slice(0,7);
  if(editingAutopayRow){
    google.script.run.withSuccessHandler(()=>{
      closeApPop();
      loadAutopays();
      loadAutopaySummary();
    }).updateAutopay(editingAutopayRow, acc, label, day, Number(amount), startMonth, repeat);
  }else{
    google.script.run.withSuccessHandler(()=>{
      document.getElementById('apLabel').value='';
      document.getElementById('apDate').value='';
      document.getElementById('apAmount').value='';
      document.getElementById('apRepeat').checked=false;
      closeApPop();
      loadAutopays();
      loadAutopaySummary();
    }).saveAutopay(acc,label,day,Number(amount),startMonth);
  }
}
function getDestAccount(){
  const type=document.getElementById('type').value;
  if(type==='INCOME') return document.getElementById('account').value;
  if(type==='TRANSFER') return document.getElementById('to').value;
  return '';
}
function checkHDFCLive(){
  const dest=getDestAccount();
  const noteEl=document.getElementById('hdfcNote');
  if(dest!==HDN){ noteEl.style.display='none'; return; }
  const dateVal=document.getElementById('date').value;
  if(!dateVal){ noteEl.style.display='none'; return; }
  const month=dateVal.slice(0,7);
  google.script.run.withSuccessHandler(s=>{
    noteEl.style.display='block';
    const cls = s.remaining<=0?'checkBad':(s.remaining<=s.limit*0.2?'checkWarn':'checkOk');
    noteEl.className='checkCard '+cls;
    noteEl.innerText=HDN+' deposited so far this month: ₹'+s.total.toFixed(0)+' / ₹'+s.limit+'. Remaining room: ₹'+s.remaining.toFixed(0);
  }).getHDFCStatus(month);
}
function delAutopay(rowNum){
  if(!confirm('Remove this auto-pay?')) return;
  google.script.run.withSuccessHandler(()=>{ loadAutopays(); loadAutopaySummary(); }).deleteAutopay(rowNum);
}
function loadAutopaySummary(){
  const month=document.getElementById('monthPick').value;
  document.getElementById('checkBox').innerText='Loading...';
  google.script.run.withSuccessHandler(s=>{
    let html='';
    if(!s.accounts.length){
      html='<p style="font-size:13px;color:#666">Add an auto-pay above to see balance checks.</p>';
    }else{
      s.accounts.forEach(a=>{
        if(a.deficit>0){
          html+='<div class="checkCard checkBad">'+a.account+': Scheduled ₹'+a.scheduled.toFixed(0)+', Balance ₹'+a.balance.toFixed(0)
              +'. Deposit ₹'+a.deficit.toFixed(0)+' more to cover dues.</div>';
        }else{
          html+='<div class="checkCard checkOk">'+a.account+': Scheduled ₹'+a.scheduled.toFixed(0)+', Balance ₹'+a.balance.toFixed(0)+'. Sufficient ✓</div>';
        }
      });
    }
    const h=s.hdfc;
    const hdfcOver = h.total>h.limit;
    const hdfcNear = !hdfcOver && h.remaining<=h.limit*0.2;
    const pct=Math.min(100, (h.total/h.limit)*100);
    html+='<div class="budRow'+(hdfcOver?' budOver':'')+'"><span>'+HDN+' deposits (income+transfer)</span><span>₹'+h.total.toFixed(0)+' / ₹'+h.limit
        +(hdfcOver?' ⚠ Over limit':(hdfcNear?' ⚠ Remaining ₹'+h.remaining.toFixed(0):' · Remaining ₹'+h.remaining.toFixed(0)))+'</span></div>'
        +'<div class="budBar'+(hdfcOver?' budOver':'')+'"><div class="budFill" style="width:'+pct+'%;'+(hdfcNear&&!hdfcOver?'background:#e6a700':'')+'"></div></div>';
    document.getElementById('checkBox').innerHTML=html;
  }).getAutopaySummary(month);
}

// Open History directly when URL has ?tab=history (used by the detail page Close button)
google.script.url.getLocation(function(loc){
  if(loc && loc.parameter && loc.parameter.tab==='history') showTab('history');
});
// Refresh History when you come back to this tab
document.addEventListener('visibilitychange',function(){
  if(!document.hidden && document.getElementById('historyTab').style.display!=='none') loadHistory();
});
