/* HDFC limit account setting */
function loadLimit(){
  google.script.run.withSuccessHandler(r=>{
    HDN=r.account;
    google.script.run.withSuccessHandler(l=>{
      const sel=document.getElementById('limAcc'); sel.innerHTML='';
      l.fromList.forEach(a=>sel.append(new Option(a,a))); sel.value=r.account;
      document.getElementById('limAmt').value=r.limit;
      document.getElementById('limTotal').textContent=r.account+' ₹'+r.limit;
      checkHDFCLive();
    }).getLists();
  }).getLimit();
}
function saveLimit(){
  google.script.run.withSuccessHandler(m=>{
    if(m!=='Saved'){ alert(m); return; }
    loadLimit(); loadSummary();
  }).setLimit(document.getElementById('limAcc').value,document.getElementById('limAmt').value);
}
(function(){ const b=loadSummary; loadSummary=function(){ b(); loadLimit(); }; loadLimit(); })();
