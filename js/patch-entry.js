/* Entry popup patch */
(function(){try{
var $=function(i){return document.getElementById(i)};
var _oe=openEntry;openEntry=function(sr){window.__dfrom=$('navSel').value;return _oe(sr)};
var C=[['#1a73e8',0],['#1f9d55',1],['#8e44ad',1],['#e84393',1],['#f08c00',1],['#d63031',1],['#0fa3a3',1]];
function apply(c){var r=document.documentElement.style;
 if(!c){['--accent','--accent-bg','--accent-border'].forEach(function(k){r.removeProperty(k)})}
 else{r.setProperty('--accent',c);r.setProperty('--accent-bg','color-mix(in srgb,'+c+' 16%,var(--card))');r.setProperty('--accent-border','color-mix(in srgb,'+c+' 38%,var(--card))')}
 Array.prototype.forEach.call(document.querySelectorAll('#accRow button'),function(b){b.classList.toggle('on',(b.dataset.c||'')===(c||''))})}
var row=$('accRow');
if(row){C.forEach(function(x,i){var b=document.createElement('button');b.dataset.c=i?x[0]:'';b.style.background=x[0];
 b.title=i?'Colour':'Default colour';b.setAttribute('aria-label',b.title);
 b.onclick=function(){var c=b.dataset.c;try{if(c)localStorage.setItem('mw_accent',c);else localStorage.removeItem('mw_accent')}catch(e){}apply(c)};row.appendChild(b)})}
var saved='';try{saved=localStorage.getItem('mw_accent')||''}catch(e){}
apply(/^#[0-9a-f]{6}$/i.test(saved)?saved:'');
}catch(e){}})();
