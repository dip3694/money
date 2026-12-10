/* Local data layer: stands in for google.script.run using localStorage (loaded first) */
function installShim(){
var K='mw_db';
function HDn(){return db.limitAcct||'HDFC'}
function LIMv(){return Number(db.limit)||8000}
function looseSaving(){var names=(db.wishes||[]).map(function(w){return'SAVING: '+w.name}),t=0;db.entries.forEach(function(r){if(r.type==='SAVING'&&names.indexOf(r.for)<0)t+=r.amount});return Math.round(t*100)/100}
function goalOf(n){var t=0;db.entries.forEach(function(r){if(r.type==='SAVING'&&r.for==='SAVING: '+n)t+=r.amount});return t}
function load(){var d=null;try{d=JSON.parse(localStorage.getItem(K))}catch(e){}return d||{entries:[],accounts:['HDFC','CASH'],cats:['FOOD','BILLS','TRAVEL','OTHER'],budgets:{},opening:{},autopays:[],ids:[]}}
var db=load();
function sv(){localStorage.setItem(K,JSON.stringify(db))}
function p2(n){return('0'+n).slice(-2)}
function fmt(d){var p=d.split('-');return p[2]+'-'+p[1]+'-'+p[0]}
function ym(d){return d.slice(0,7)}
function R(r,i){return{row:i+2,sr:i+1,date:fmt(r.date),amount:r.amount,from:r.from,for:r.for,notes:r.notes,type:r.type,grp:r.grp||''}}
function mk(d){var a,f,t=null;
 if(d.type==='INCOME'){a=d.account;f='SOURCE: '+d.for;t=d.account}
 else if(d.type==='TRANSFER'){a=d.from;f='TO: '+d.to;t=d.to}
 else if(d.type==='SAVING'){a=d.account;f=d.goal?'SAVING: '+d.goal:'SAVING'}
 else{a=d.account;f=d.for}
 return{e:{date:d.date,amount:Number(d.amount),from:a,for:f,notes:d.notes||'',type:d.type},t:t}}
function dep(m,acc){var s=0;db.entries.forEach(function(r){if(ym(r.date)!==m)return;var f=String(r.for);
 if(r.type==='INCOME'&&r.from===acc)s+=r.amount;
 if(r.type==='TRANSFER'&&f.indexOf('TO: ')===0&&f.slice(4)===acc)s+=r.amount});return s}
function warn(t,date){if(t!==HDn())return'';var s=dep(ym(date),HDn());
 if(s>LIMv())return' ⚠ HDFC deposits (income+transfer) this month ₹'+s+' exceeds limit ₹'+LIMv();
 if(s>=LIMv()*0.8)return' ⚠ Approaching HDFC limit ₹'+s+' / ₹'+LIMv();return''}
function spentIn(c,m){var s=0;db.entries.forEach(function(r){if(r.type==='EXPENSE'&&r.for===c&&ym(r.date)===m)s+=r.amount});return Math.round(s*100)/100}
function bw(cats,date){var m=ym(date),out=[],seen={};cats.forEach(function(c){if(seen[c])return;seen[c]=1;var L=Number(db.budgets[c]);if(!(L>0))return;var s=spentIn(c,m);
 if(s>L)out.push(' ⚠ '+c+' budget exceeded: ₹'+s+' / ₹'+L);else if(s>=L*0.8)out.push(' ⚠ '+c+' at '+Math.round(s/L*100)+'% of budget: ₹'+s+' / ₹'+L)});return out.join('')}
function hs(m){var t=dep(m,HDn());return{total:t,limit:LIMv(),remaining:Math.max(0,LIMv()-t)}}
function bal(){var b={};db.accounts.forEach(function(a){b[a]=db.opening[a]||0});
 db.entries.forEach(function(r){var f=String(r.for);
  if(r.type==='EXPENSE'||r.type==='SAVING'){if(b[r.from]!==undefined)b[r.from]-=r.amount}
  else if(r.type==='INCOME'){if(b[r.from]!==undefined)b[r.from]+=r.amount}
  else if(r.type==='TRANSFER'){if(b[r.from]!==undefined)b[r.from]-=r.amount;var to=f.indexOf('TO: ')===0?f.slice(4):'';if(b[to]!==undefined)b[to]+=r.amount}});return b}
function addTo(l,n){n=String(n).trim();if(!n)return'Enter a name';if(l.some(function(v){return v.toUpperCase()===n.toUpperCase()}))return'Already exists';l.push(n);return'Added'}
function rem(l,n){for(var i=l.indexOf(n);i>=0;i=l.indexOf(n))l.splice(i,1);return'Removed'}
function inP(p,n){var o=[];db.entries.forEach(function(r,i){if(r.date.slice(0,n)===String(p))o.push(R(r,i))});return o.reverse()}
function today(){var n=new Date();return n.getFullYear()+'-'+p2(n.getMonth()+1)+'-'+p2(n.getDate())}
// auto-pays with their next date, oldest first
function dueList(){var cur=today().slice(0,7);return db.autopays.map(function(a){var sm=a.startMonth||cur,y=+sm.split('-')[0],m=+sm.split('-')[1];
 return{a:a,iso:sm+'-'+p2(Math.min(Number(a.day),new Date(y,m,0).getDate()))}}).sort(function(x,y){return x.iso<y.iso?-1:x.iso>y.iso?1:0})}
function horizon(){var n=new Date();n.setDate(n.getDate()+30);return n.getFullYear()+'-'+p2(n.getMonth()+1)+'-'+p2(n.getDate())}
function nextMonth(m){var y=+m.split('-')[0],n=+m.split('-')[1];return n===12?(y+1)+'-01':y+'-'+p2(n+1)}
function isoIn(m,day){var y=+m.split('-')[0],n=+m.split('-')[1];return m+'-'+p2(Math.min(Number(day),new Date(y,n,0).getDate()))}
function postIncome(){var t=today(),count=0;(db.recurring||[]).forEach(function(r){
 for(var i=0;i<36&&isoIn(r.next,r.day)<=t;i++){db.entries.push({date:isoIn(r.next,r.day),amount:Number(r.amount),from:r.account,for:'SOURCE: '+r.source,notes:'Repeat income (auto-added)',type:'INCOME'});r.next=nextMonth(r.next);count++}});return count}
function wishAccts(){var a=db.wishAccts;return Array.isArray(a)?a.filter(function(x){return db.accounts.indexOf(x)>=0}):db.accounts.slice()}
var UNDOABLE={deleteEntryRow:'Entry deleted',deleteSplit:'Split deleted',updateEntryRow:'Entry edited',saveBudget:'Budget changed',saveAutopay:'Auto-pay added',updateAutopay:'Auto-pay changed',deleteAutopay:'Auto-pay deleted',deleteWish:'Wish deleted',editWish:'Wish edited',buyWish:'Wish bought'};
var API={
renameCategory:function(old,n){n=String(n).trim();var i=db.cats.indexOf(old);if(i<0)return'Category not found';if(!n)return'Enter a name';
 if(db.cats.some(function(c,k){return k!==i&&c.toUpperCase()===n.toUpperCase()}))return'Already exists';
 db.cats[i]=n;
 db.entries.forEach(function(r){if(r.type==='EXPENSE'&&r.for===old)r.for=n;else if(r.type==='INCOME'&&r.for==='SOURCE: '+old)r.for='SOURCE: '+n});
 (db.recurring||[]).forEach(function(r){if(r.source===old)r.source=n});
 if(old in db.budgets&&old!==n){db.budgets[n]=db.budgets[old];delete db.budgets[old]}
 return'Renamed'},
getUndo:function(){try{var x=JSON.parse(localStorage.getItem('mw_undo'));return x?{t:x.t,label:x.label}:null}catch(e){return null}},
undoLast:function(){var x=null;try{x=JSON.parse(localStorage.getItem('mw_undo'))}catch(e){}if(!x)return'Nothing to undo';
 if(localStorage.getItem(K)!==x.after)return'Cannot undo: something changed since';
 if(x.before===null)localStorage.removeItem(K);else localStorage.setItem(K,x.before);
 localStorage.removeItem('mw_undo');db=load();return'Restored'},
getRecurring:function(){return db.recurring||[]},
deleteRecurring:function(i){(db.recurring||[]).splice(i,1);return'Stopped'},
getTrash:function(){return db.trash||null},
undoDelete:function(){var x=db.trash;if(!x)return'Nothing to undo';delete db.trash;
 if(x.kind==='entry')db.entries.splice(x.at,0,x.item);
 else{db.wishes=db.wishes||[];if(!db.wishes.some(function(w){return w.name===x.item.name}))db.wishes.push(x.item)}return'Restored'},
setSaved:function(n,v){var l=db.wishes||[],w=l.filter(function(x){return x.name===n})[0];if(!w)return'Wish not found';v=Number(v);
 if(!(v>=0))return'Enter 0 or more';if(v>w.value)return'That is more than the price';
 var others=l.reduce(function(t,x){return t+(x===w?0:Number(x.saved)||0)},0),free=Math.max(0,API.getWishData().money-others);
 if(v>free&&v>(Number(w.saved)||0))return'Only ₹'+Math.round(free*100)/100+' is free to set aside';
 w.saved=v;return'Saved'},
getLists:function(){return{fromList:db.accounts.slice(),forList:db.cats.slice()}},
addAccount:function(n){return addTo(db.accounts,n)},removeAccount:function(n){return rem(db.accounts,n)},
addCategory:function(n){return addTo(db.cats,n)},removeCategory:function(n){return rem(db.cats,n)},
getHDFCStatus:hs,
getLimit:function(){return{account:HDn(),limit:LIMv()}},
setLimit:function(a,l){l=Number(l);if(!(l>0))return'Enter a limit above 0';if(db.accounts.indexOf(a)<0)return'Choose an account';db.limitAcct=a;db.limit=l;return'Saved'},
saveEntry:function(d){if(d&&d.id&&db.ids.indexOf(String(d.id))>=0)return'Already saved';
 if(d&&d.type==='EXPENSE'&&d.splits&&d.splits.length){var g='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),cs=[];d.splits.forEach(function(s){var e=mk({type:'EXPENSE',date:d.date,amount:s.amount,account:d.account,for:s.for,notes:d.notes}).e;e.grp=g;cs.push(s.for);db.entries.push(e)});if(d.id){db.ids.push(String(d.id));db.ids=db.ids.slice(-200)}return'Saved '+d.splits.length+' linked split entries'+bw(cs,d.date)}
 var x=mk(d);db.entries.push(x.e);
 if(d.repeat&&x.e.type==='INCOME'&&d.account&&d.for){var day=+x.e.date.slice(8),m=nextMonth(ym(x.e.date)),t=today();
  while(isoIn(m,day)<=t)m=nextMonth(m);
  db.recurring=db.recurring||[];db.recurring.push({account:d.account,source:d.for,amount:x.e.amount,day:day,next:m})}
 if(d.id){db.ids.push(String(d.id));db.ids=db.ids.slice(-200)}return'Saved. SR NO '+db.entries.length+warn(x.t,x.e.date)+(x.e.type==='EXPENSE'?bw([x.e.for],x.e.date):'')},
updateEntryRow:function(n,d){var x=mk(d);var old=db.entries[n-2];if(d.type==='SAVING'&&d.goal===undefined&&old&&old.type==='SAVING')x.e.for=old.for;var extra='';if(old&&old.grp&&x.e.type==='EXPENSE'){x.e.grp=old.grp;var k=0;db.entries.forEach(function(r,i){if(i!==n-2&&r.grp===old.grp){r.date=x.e.date;r.from=x.e.from;r.notes=x.e.notes;k++}});if(k)extra=' (date, account and note also updated on '+k+' other split line'+(k>1?'s':'')+')'}
 db.entries[n-2]=x.e;return'Updated SR at row '+n+extra+warn(x.t,x.e.date)+(x.e.type==='EXPENSE'?bw([x.e.for],x.e.date):'')},
deleteEntryRow:function(n){var x=db.entries.splice(n-2,1)[0];if(x)db.trash={t:Date.now(),kind:'entry',item:x,at:n-2};return'Deleted'},
getEntriesForMonth:function(m){return inP(m,7)},getEntriesForYear:function(y){return inP(y,4)},
getEntryBySr:function(sr){var i=Number(String(sr).trim())-1;return db.entries[i]?R(db.entries[i],i):null},
getSplitInfo:function(g){var c=0,t=0;db.entries.forEach(function(r){if(r.grp===g){c++;t+=r.amount}});return{count:c,total:Math.round(t*100)/100}},
deleteSplit:function(g){var k=0;db.entries=db.entries.filter(function(r){if(r.grp===g){k++;return false}return true});return'Deleted '+k+' split lines'},
getBudgetCheck:function(m,items){var add={},out=[];items.forEach(function(i){if(i.for)add[i.for]=(add[i.for]||0)+(Number(i.amount)||0)});
 Object.keys(add).forEach(function(c){var L=Number(db.budgets[c]);if(!(L>0))return;var s=spentIn(c,m),a=Math.round((s+add[c])*100)/100;out.push({cat:c,spent:s,add:add[c],after:a,limit:L,pct:Math.round(a/L*100)})});return out},
getQuickAmts:function(){return db.quickAmts||[50,100,500,1000]},
saveQuickAmts:function(arr){var v=[];(arr||[]).forEach(function(x){x=Math.round(Number(x)*100)/100;if(x>0&&v.indexOf(x)<0)v.push(x)});db.quickAmts=v.slice(0,12);return'Saved quick amounts'},
saveBudget:function(c,l){db.budgets[c]=l;return'Saved budget for '+c},
getOpeningBalances:function(){return db.accounts.map(function(a){return{account:a,amount:db.opening[a]||0}})},
saveOpeningBalance:function(a,v){db.opening[a]=Number(v)||0;return'Saved opening balance for '+a},
getBalancesOnly:bal,
getWishAccounts:function(){return{all:db.accounts.slice(),selected:wishAccts()}},
saveWishAccounts:function(arr){db.wishAccts=(arr||[]).filter(function(x){return db.accounts.indexOf(x)>=0});return'Saved'},
getWishData:function(){var b=bal(),end=horizon(),due={},total=0,held=0,use=wishAccts();
 dueList().forEach(function(x){if(x.iso<=end)due[x.a.account]=(due[x.a.account]||0)+Number(x.a.amount||0)});
 Object.keys(b).forEach(function(k){if(use.indexOf(k)<0)return;total+=b[k];held+=Math.min(Math.max(b[k],0),due[k]||0)});
 return{saving:looseSaving(),money:Math.round((total-held)*100)/100,held:Math.round(held*100)/100,wishes:(db.wishes||[]).map(function(w){return Object.assign({},w,{goal:goalOf(w.name)})})}},
starWish:function(n){(db.wishes||[]).forEach(function(w){w.star=w.name===n?!w.star:false});return'ok'},
buyWish:function(n,acc,cat){var w=(db.wishes||[]).filter(function(x){return x.name===n})[0];
 if(!w)return'Wish not found';if(db.accounts.indexOf(acc)<0)return'Choose an account';if(!cat)return'Choose a category';
 var need=Number(w.value);db.entries.forEach(function(r){if(r.type==='SAVING'&&r.for==='SAVING: '+w.name&&need>0&&r.amount<=need){r.type='EXPENSE';r.for=cat;r.notes='Bought: '+w.name+' (from savings)';need-=r.amount}});if(need>0)db.entries.push({date:today(),amount:need,from:acc,for:cat,notes:'Bought: '+w.name,type:'EXPENSE'});
 db.wishes=db.wishes.filter(function(x){return x!==w});return'Bought'},
getHome:function(){var left=bal(),stop={},alerts=[],end=horizon();
 dueList().forEach(function(x){var k=x.a.account,need=Number(x.a.amount)||0,have=Math.max(0,Math.round((left[k]||0)*100)/100);
  if(stop[k])return;if(need<=have){left[k]=have-need;return}stop[k]=true;
  if(x.iso<=end)alerts.push({account:k,label:x.a.label,iso:x.iso,short:Math.round((need-have)*100)/100})});
 var g={};db.entries.forEach(function(r,i){if(r.type!=='EXPENSE'||/^(Auto-pay|Bought:)/.test(r.notes||''))return;
  if(db.accounts.indexOf(r.from)<0||db.cats.indexOf(r.for)<0)return;
  var key=JSON.stringify([r.for,r.from,r.amount]);g[key]=g[key]||{for:r.for,from:r.from,amount:r.amount,n:0,last:0};g[key].n++;g[key].last=i});
 var quick=Object.keys(g).map(function(k){return g[k]}).filter(function(q){return q.n>1}).sort(function(a,b){return b.n-a.n||b.last-a.last}).slice(0,4);
 return{alerts:alerts,quick:quick,hasData:db.entries.length+(db.wishes||[]).length+db.autopays.length>0}},
getSpending:function(m){var y=+m.split('-')[0],mo=+m.split('-')[1],prev=mo===1?(y-1)+'-12':y+'-'+p2(mo-1),c={},tc=0,tp=0;
 db.entries.forEach(function(r){if(r.type!=='EXPENSE')return;var k=ym(r.date);if(k!==m&&k!==prev)return;
  c[r.for]=c[r.for]||{name:r.for,now:0,before:0};if(k===m){c[r.for].now+=r.amount;tc+=r.amount}else{c[r.for].before+=r.amount;tp+=r.amount}});
 return{now:tc,before:tp,rows:Object.keys(c).map(function(k){return c[k]}).sort(function(a,b){return b.now-a.now||b.before-a.before})}},
saveWish:function(n,v){n=String(n).trim();v=Number(v);if(!n)return'Enter product name';if(!(v>0))return'Enter a value above 0';
 db.wishes=db.wishes||[];var w=db.wishes.filter(function(x){return x.name.toUpperCase()===n.toUpperCase()})[0];
 if(w){w.value=v;if(w.saved>v)w.saved=v;return'Price updated'}db.wishes.push({name:n,value:v});return'Wish added'},
editWish:function(old,n,v){n=String(n).trim();v=Number(v);if(!n)return'Enter product name';if(!(v>0))return'Enter a value above 0';
 var l=db.wishes||[],w=l.filter(function(x){return x.name===old})[0];if(!w)return'Wish not found';
 if(l.some(function(x){return x!==w&&x.name.toUpperCase()===n.toUpperCase()}))return'That name already exists';
 db.entries.forEach(function(r){if(r.type==='SAVING'&&r.for==='SAVING: '+old)r.for='SAVING: '+n});w.name=n;w.value=v;if(w.saved>v)w.saved=v;return'Wish updated'},
deleteWish:function(n){var x=(db.wishes||[]).filter(function(x){return x.name===n})[0];if(x)db.trash={t:Date.now(),kind:'wish',item:x};
 db.wishes=(db.wishes||[]).filter(function(x){return x.name!==n});return'Removed'},
getSummary:function(m){var c={},e=0,i=0,t=0,sv=0,sa=0;db.entries.forEach(function(r){if(r.type==='SAVING'){sa+=r.amount;if(ym(r.date)===m)sv+=r.amount}if(ym(r.date)!==m)return;
 if(r.type==='EXPENSE'){e+=r.amount;c[r.for]=(c[r.for]||0)+r.amount}else if(r.type==='INCOME')i+=r.amount;else if(r.type==='TRANSFER')t+=r.amount});
 var b=db.budgets;Object.keys(b).forEach(function(k){if(!(k in c))c[k]=0});
 var cs=Object.keys(c).map(function(k){return{name:k,total:c[k],limit:Number(b[k])||0}}).sort(function(x,y){return y.total-x.total});
 var tb=Object.keys(b).reduce(function(s,k){return s+(Number(b[k])||0)},0);
 return{balances:bal(),savedMonth:sv,savedAll:sa,expenseTotal:e,incomeTotal:i,transferTotal:t,categories:cs,totalBudgeted:tb}},
getAutopays:function(){return db.autopays.map(function(a,i){return{row:i+2,account:a.account,label:a.label,day:a.day,amount:a.amount,startMonth:a.startMonth,repeat:!!a.repeat}})},
saveAutopay:function(a,l,d,m,s,rp){db.autopays.push({account:a,label:l,day:d,amount:m,startMonth:s,repeat:!!rp});return'Auto-pay added'},
updateAutopay:function(n,a,l,d,m,s,rp){db.autopays[n-2]={account:a,label:l,day:d,amount:m,startMonth:s,repeat:!!rp};return'Auto-pay updated'},
deleteAutopay:function(n){db.autopays.splice(n-2,1);return'Deleted'},
processAutopays:function(){var added=postIncome(),t=today(),cur=t.slice(0,7),b=bal(),res=[],del=[],stop={};
 function item(a,sm){var iso=isoIn(sm,a.day);return{a:a,sm:sm,iso:iso,disp:iso.slice(8)+'-'+iso.slice(5,7)+'-'+iso.slice(0,4)}}
 function byDate(x,y){return x.iso<y.iso?-1:x.iso>y.iso?1:0}
 var queue=db.autopays.map(function(a){return item(a,a.startMonth||cur)}).sort(byDate);
 for(var guard=0;queue.length&&guard<500;guard++){var it=queue.shift(),a=it.a,st;
  if(t<it.iso)st='UPCOMING';
  else if(!stop[a.account]&&(b[a.account]||0)>=Number(a.amount)){db.entries.push({date:it.iso,amount:Number(a.amount),from:a.account,for:a.label,notes:'Auto-pay (auto-processed)',type:'EXPENSE'});b[a.account]-=Number(a.amount);
   // a monthly one moves to next month; a one-time one is finished
   if(a.repeat){a.startMonth=nextMonth(it.sm);queue.push(item(a,a.startMonth));queue.sort(byDate)}else del.push(a);continue}
  else{st='UNPAID';stop[a.account]=true}
  res.push({it:it,st:st})}
 db.autopays=db.autopays.filter(function(a){return del.indexOf(a)<0});
 return res.map(function(r){var a=r.it.a;return{row:db.autopays.indexOf(a)+2,account:a.account,label:a.label,day:a.day,amount:a.amount,startMonth:r.it.sm,repeat:!!a.repeat,dueDateISO:r.it.iso,dueDateDisplay:r.it.disp,status:r.st}})},
getAutopaySummary:function(m){var b=bal(),by={};db.autopays.forEach(function(a){by[a.account]=(by[a.account]||0)+(Number(a.amount)||0)});
 return{autopays:API.getAutopays(),accounts:Object.keys(by).map(function(k){var d=by[k]-(b[k]||0);return{account:k,scheduled:by[k],balance:b[k]||0,deficit:d>0?d:0}}),hdfc:hs(m)}},
getAppUrl:function(){var u;try{u=window.top.location.href}catch(e){u=location.href}return u.split('#')[0].split('?')[0]}};
function mkRun(ok,fail){var o={withSuccessHandler:function(f){return mkRun(f,fail)},withFailureHandler:function(f){return mkRun(ok,f)}};
 Object.keys(API).forEach(function(k){o[k]=function(){var a=arguments;setTimeout(function(){var r,err=null;
  try{db=load();var u=UNDOABLE[k],pre=u?localStorage.getItem(K):null;r=API[k].apply(null,a);sv();if(u&&pre!==localStorage.getItem(K)){try{localStorage.setItem('mw_undo',JSON.stringify({t:Date.now(),label:u,before:pre,after:localStorage.getItem(K)}))}catch(e2){}}if(r!==undefined)r=JSON.parse(JSON.stringify(r))}catch(e){err=e}
  if(err){if(fail)fail(err);else console.error(err)}else if(ok)ok(r)},0)}});return o}
window.google={script:{run:mkRun(),url:{getLocation:function(cb){var p={};new URLSearchParams(location.search).forEach(function(v,k){p[k]=v});cb({parameter:p})}}}};
if(window===window.top){var wo=window.open;window.open=function(u){u=String(u||'');if(u.indexOf('view=detail')<0)return wo.apply(window,arguments);
 var sr=(u.match(/[?&]sr=([^&]*)/)||[])[1];sr=decodeURIComponent(sr||'');
 var esc=sr.replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]});
 // the entry number goes in first: the data code added below contains the same marker words
 var h=DETAIL.replace('__SRH__',function(){return esc}).replace('__SRJ__',function(){return JSON.stringify(sr).replace(/</g,'\\u003c')})
  .replace('<base target="_top">',function(){return'<base target="_top"><script>window.close=function(){parent.postMessage("mw-close","*")};('+installShim.toString()+')()<\/script>'});
 var f=document.createElement('iframe');f.style.cssText='position:fixed;top:0;left:0;width:100%;height:100%;border:0;z-index:99999;background:#fff';f.srcdoc=h;document.body.appendChild(f);
 window.addEventListener('message',function mm(ev){if(ev.data==='mw-close'){f.remove();window.removeEventListener('message',mm);if(window.showTab)showTab(window.__dfrom||'history')}});
 return null}}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
document.addEventListener('DOMContentLoaded',function(){var bar=document.querySelector('.topBar');if(!bar)return;
 var menu=document.getElementById('setMenu');
 function btn(t,title,fn){var s=document.createElement('button');s.className='setItem';s.title=title;s.innerHTML='<span>'+(title==='Download backup'?'Backup':'Restore')+'</span><span>'+t+'</span>';s.onclick=fn;menu.appendChild(s)}
 btn('⬇︎','Download backup',function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));
  a.download='money-wishes-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove()});
 btn('⬆︎','Restore backup',function(){var old=document.getElementById('restoreFile');if(old)old.remove();
  var i=document.createElement('input');i.type='file';i.id='restoreFile';
  // iPhone: the picker must be part of the page, and a type filter can grey out the backup file
  i.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';document.body.appendChild(i);
  i.onchange=function(){var f=i.files[0];if(!f)return;var r=new FileReader();
   r.onerror=function(){alert('Could not read the file '+f.name)};
   r.onload=function(){var d;try{d=JSON.parse(String(r.result).replace(/^\uFEFF/,''))}catch(e){d=null}
    if(!d||!Array.isArray(d.entries)||!Array.isArray(d.accounts)){alert('"'+f.name+'" is not a Money & Wishes backup file');return}
    if(!confirm('Replace ALL current data with this backup?\n'+d.entries.length+' entries, '+(d.wishes||[]).length+' wishes, '+(d.autopays||[]).length+' auto-pays'))return;
    try{d.cats=d.cats||[];d.budgets=d.budgets||{};d.opening=d.opening||{};d.autopays=d.autopays||[];d.ids=d.ids||[];
     localStorage.setItem(K,JSON.stringify(d))}catch(e){alert('Could not save the backup: '+e.message);return}
    alert('Backup restored');location.reload()};
   r.readAsText(f)};
  i.click()});
});
}

var DETAIL="<!DOCTYPE html>\n<html><head><base target=\"_top\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<style>\n:root{--bg:#fff;--text:#111;--card:#f5f7fb;--border:#ddd;--accent:#1a73e8}\n[data-theme=\"dark\"]{--bg:#121212;--text:#e8e8e8;--card:#1e1e1e;--border:#333;--accent:#5b9bf5}\nbody{font-family:sans-serif;padding:14px;max-width:420px;margin:auto;background:var(--bg);color:var(--text)}\nh3{text-align:center;margin-top:0}\nlabel{display:block;margin-top:12px;font-weight:bold;font-size:14px}\ninput,select{width:100%;padding:10px;font-size:16px;box-sizing:border-box;margin-top:4px;background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:6px}\n.row{display:flex;justify-content:space-between;gap:12px;background:var(--card);padding:12px 14px;border-radius:8px;margin-top:8px;font-size:15px}\n.row span:first-child{font-weight:bold;color:var(--accent)}\n.row span:last-child{text-align:right;word-break:break-word}\n.exp{color:#c0392b}.trf{color:#2980b9}.inc{color:#27ae60}.sav{color:#8e44ad}\n.fieldRow{display:flex;gap:10px}\n.fieldRow>div{flex:1;min-width:0}\n.btns{display:flex;gap:8px;margin-top:18px}\n.btns button,.fbtn{flex:1;padding:14px;font-size:16px;color:#fff;border:0;border-radius:8px;margin:0}\n.bEdit,.bDel{font-size:22px}\n.bEdit{background:#27ae60}.bDel{background:#e74c3c}.bClose{background:#999}.bSave{background:var(--accent)}\nbutton:disabled{opacity:.6}\n#msg{margin-top:12px;font-weight:bold;color:green;text-align:center}\n<\/style><\/head><body>\n<h3>Entry __SRH__<\/h3>\n<div id=\"view\">Loading...<\/div>\n\n<div id=\"editBox\" style=\"display:none\">\n  <div class=\"fieldRow\">\n    <div><label>TYPE<\/label>\n      <select id=\"type\" onchange=\"toggleType()\"><option>EXPENSE<\/option><option>INCOME<\/option><option>TRANSFER<\/option><option>SAVING<\/option><\/select><\/div>\n    <div><label>DATE<\/label><input type=\"date\" id=\"date\"><\/div>\n  <\/div>\n  <label>AMOUNT<\/label><input type=\"number\" id=\"amount\" inputmode=\"decimal\">\n  <div class=\"fieldRow\" id=\"accountForRow\">\n    <div><label id=\"accountLabel\">FROM<\/label><select id=\"account\"><\/select><\/div>\n    <div><label id=\"forLabel\">FOR<\/label><select id=\"for\"><\/select><\/div>\n  <\/div>\n  <div class=\"fieldRow\" id=\"transferRow\" style=\"display:none\">\n    <div><label>FROM<\/label><select id=\"from\"><\/select><\/div>\n    <div><label>TO<\/label><select id=\"to\"><\/select><\/div>\n  <\/div>\n  <label>NOTES<\/label><input id=\"notes\">\n  <div class=\"btns\">\n    <button class=\"bSave\" id=\"saveBtn\" onclick=\"saveEdit()\">UPDATE<\/button>\n    <button class=\"bClose\" onclick=\"cancelEdit()\">Cancel<\/button>\n  <\/div>\n<\/div>\n\n<div class=\"btns\" id=\"mainBtns\" style=\"display:none\">\n  <button class=\"bEdit\" title=\"Edit\" onclick=\"startEdit()\">\u270f\ufe0f<\/button>\n  <button class=\"bDel\" id=\"delBtn\" title=\"Delete\" onclick=\"delEntry()\">\ud83d\uddd1\ufe0f<\/button>\n  <button class=\"bClose\" onclick=\"closeTab()\">Close<\/button>\n<\/div>\n<div id=\"msg\"><\/div>\n\n<script>\ntry{ if(/dark|coin/.test(localStorage.getItem('mw_theme'))) document.documentElement.setAttribute('data-theme','dark'); }catch(e){}\nconst SR = __SRJ__;\nlet entry=null, listsLoaded=false;\n\nfunction esc(x){ return String(x==null?'':x).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c])); }\nfunction line(k,v,html){ return '<div class=\"row\"><span>'+k+'<\/span><span>'+(html||esc(v||'-'))+'<\/span><\/div>'; }\nfunction $(id){ return document.getElementById(id); }\n\nlet APP_URL='';\ngoogle.script.run.withSuccessHandler(u=>{ APP_URL=u; }).getAppUrl();\n\nfunction closeTab(){\n  try{ window.close(); }catch(e){}\n  // If the browser blocks closing, go back to the main app in this same tab\n  setTimeout(()=>{\n    if(APP_URL){ window.top.location.href=APP_URL+'?tab=history'; }\n    else{\n      google.script.run.withSuccessHandler(u=>{ window.top.location.href=u+'?tab=history'; }).getAppUrl();\n    }\n  },400);\n}\n\nfunction render(){\n  const r=entry;\n  const cls=r.type==='TRANSFER'?'trf':(r.type==='INCOME'?'inc':(r.type==='SAVING'?'sav':'exp'));\n  const f=String(r.for||'');\n  let h=line('Type','','<b class=\"'+cls+'\">'+esc(r.type)+'<\/b>');\n  h+=line('Date',r.date)+line('Amount','\u20b9'+r.amount);\n  if(r.type==='TRANSFER') h+=line('From',r.from)+line('To',f.startsWith('TO: ')?f.slice(4):f);\n  else if(r.type==='INCOME') h+=line('Received in',r.from)+line('Source',f.startsWith('SOURCE: ')?f.slice(8):f);\n  else h+=line('Account',r.from)+line('For',f);\n  h+=line('Notes',r.notes);\n  $('view').innerHTML=h;\n  $('view').style.display='block';\n  $('mainBtns').style.display='flex';\n  $('editBox').style.display='none';\n}\n\nfunction loadEntry(){\n  google.script.run.withSuccessHandler(r=>{\n    if(!r){ $('view').innerText='Entry not found.'; $('mainBtns').style.display='none'; return; }\n    entry=r; render();\n  }).withFailureHandler(()=>{\n    $('view').innerText='Could not load entry. Check connection.';\n  }).getEntryBySr(SR);\n}\n\nfunction fill(id,arr){\n  $(id).innerHTML='<option value=\"\">Select<\/option>'+arr.map(x=>'<option>'+esc(x)+'<\/option>').join('');\n}\nfunction toggleType(){\n  const t=$('type').value;\n  $('transferRow').style.display=t==='TRANSFER'?'flex':'none';\n  $('accountForRow').style.display=t==='TRANSFER'?'none':'flex';\n  $('accountLabel').innerText=t==='INCOME'?'TO':'FROM';\n  $('forLabel').innerText=t==='INCOME'?'SOURCE':'FOR';\n  $('for').parentNode.style.display=t==='SAVING'?'none':'';\n}\nfunction fillForm(){\n  const r=entry, f=String(r.for||'');\n  const [dd,mm,yyyy]=r.date.split('-');\n  $('date').value=yyyy+'-'+mm+'-'+dd;\n  $('amount').value=r.amount;\n  $('notes').value=r.notes||'';\n  $('type').value=r.type;\n  toggleType();\n  if(r.type==='TRANSFER'){ $('from').value=r.from; $('to').value=f.startsWith('TO: ')?f.slice(4):''; }\n  else if(r.type==='INCOME'){ $('account').value=r.from; $('for').value=f.startsWith('SOURCE: ')?f.slice(8):''; }\n  else { $('account').value=r.from; $('for').value=f; }\n}\nfunction startEdit(){\n  $('msg').innerText='';\n  $('view').style.display='none';\n  $('mainBtns').style.display='none';\n  $('editBox').style.display='block';\n  if(listsLoaded){ fillForm(); return; }\n  google.script.run.withSuccessHandler(l=>{\n    ['account','from','to'].forEach(i=>fill(i,l.fromList));\n    fill('for',l.forList);\n    listsLoaded=true;\n    fillForm();\n  }).getLists();\n}\nfunction cancelEdit(){ $('msg').innerText=''; render(); }\n\nfunction saveEdit(){\n  const g=id=>$(id).value;\n  if(!g('date')||!g('amount')){ alert('Fill DATE and AMOUNT'); return; }\n  const data={date:g('date'),amount:g('amount'),type:g('type'),account:g('account'),from:g('from'),to:g('to'),for:g('for'),notes:g('notes')};\n  const b=$('saveBtn'); b.disabled=true;\n  google.script.run.withSuccessHandler(m=>{\n    b.disabled=false;\n    $('msg').innerText=m;\n    $('editBox').style.display='none';\n    loadEntry();\n  }).withFailureHandler(()=>{\n    b.disabled=false;\n    alert('Could not save the update \u2014 check your connection and try again.');\n  }).updateEntryRow(entry.row, data);\n}\n\nfunction delEntry(){\n  if(!confirm('Delete this entry?')) return;\n  const b=$('delBtn'); b.disabled=true; b.innerText='...';\n  google.script.run.withSuccessHandler(()=>{\n    $('view').innerHTML='<p style=\"text-align:center\">Entry deleted.<\/p>';\n    $('mainBtns').style.display='none';\n    $('msg').innerText='Deleted';\n    setTimeout(closeTab,600);\n  }).withFailureHandler(()=>{\n    b.disabled=false; b.innerText='\ud83d\uddd1\ufe0f';\n    alert('Could not delete \u2014 check your connection and try again.');\n  }).deleteEntryRow(entry.row);\n}\n\nloadEntry();\n<\/script><\/body><\/html>";
installShim();
