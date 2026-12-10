/* Layout patch: header titles and decorations */
(function(){try{
var $=function(i){return document.getElementById(i)};
/* History title lives in the header */
var h0=$('histHead');if(h0)h0.hidden=$('navSel').value!=='history';
function org(){var m=$('setMenu');if(!m)return;var box=m.querySelector('.setIcons');
 if(!box){box=document.createElement('div');box.className='setIcons';var th=m.querySelector('#themeSeg');if(th)th.insertAdjacentElement('afterend',box);else m.appendChild(box)}
 var ob=$('orderBtn');
 if(ob&&ob.parentNode!==box){ob.className='setItem';ob.title='Rearrange summary';ob.setAttribute('aria-label','Rearrange summary');ob.textContent='⇅';
  ob.onclick=function(){m.hidden=true;if($('summaryTab').style.display==='none')showTab('summary');toggleOrder()};box.appendChild(ob)}
 Array.prototype.slice.call(m.querySelectorAll(':scope > .setItem')).forEach(function(b){b.setAttribute('aria-label',b.title||'');box.appendChild(b)});
 pinState()}
var m0=$('setMenu');if(m0)new MutationObserver(org).observe(m0,{childList:true});
document.addEventListener('DOMContentLoaded',org);window.addEventListener('load',org);org();
/* Category & Budgets: Edit mode (add / remove categories; pencil edits the budget) */
var editing=false;
function deco(){var box=$('catBox');if(!box)return;box.querySelectorAll('.budRow').forEach(function(r){var o=r.querySelector('.mwDel');if(o)o.remove();if(!editing)return;
 var nm=r.firstElementChild.textContent,b=document.createElement('button');b.className='delbtn mwDel';b.title='Remove category';b.textContent='🗑️';
 b.onclick=function(){removeCatUI(nm);setTimeout(loadSummary,400)};r.lastElementChild.appendChild(b)})}
var cbx=$('catBox');if(cbx)new MutationObserver(deco).observe(cbx,{childList:true});
var eb=$('catEditBtn');if(eb)eb.onclick=function(){editing=!editing;eb.textContent=editing?'✔︎ Done':'✏️ Edit';$('catAddRow').hidden=!editing;deco()};
var ab=$('catAddBtn');if(ab)ab.onclick=function(){var i=$('catAddIn'),n=i.value.trim();if(!n){alert('Enter a category name');return}
 google.script.run.withSuccessHandler(function(m){if(m!=='Added'){alert(m);return}i.value='';try{refreshAllLists()}catch(e){}loadSummary()}).addCategory(n)};
}catch(e){}})();
