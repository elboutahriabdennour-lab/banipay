(function(){
var fmt=function(n){return (Math.round(n*100)/100).toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})};
var $=function(i){return document.getElementById(i)};
var rows=[];
function amort(){
 var v=+$('v').value||0,d=Math.max(1,Math.round(+$('d').value||1)),y=+$('y').value||2027,m=$('m').value,c=+$('c').value||2;
 var vnc=v,cum=0;rows=[];
 for(var n=1;n<=d;n++){
  var a=m==='l'?v/d:Math.max(vnc*(1/d)*c,vnc/(d-n+1));
  if(n===d)a=vnc;
  var fin=vnc-a;cum+=a;rows.push([n,y+n-1,vnc,a,cum,fin]);vnc=fin;
 }
 var h='<table><thead><tr><th>Année</th><th>VNC début</th><th>Annuité</th><th>Cumul</th><th>VNC fin</th></tr></thead><tbody>';
 rows.forEach(function(r){h+='<tr><td>'+r[1]+'</td><td>'+fmt(r[2])+'</td><td>'+fmt(r[3])+'</td><td>'+fmt(r[4])+'</td><td>'+fmt(r[5])+'</td></tr>'});
 $('out').innerHTML=h+'</tbody></table>';
}
function point(){
 var f=+$('f').value||0,ca=+$('ca').value||0,cv=+$('cv').value||0;
 var t=ca>0?(ca-cv)/ca:0,o=$('out');
 if(t<=0){o.innerHTML='<div class="note">Le taux de marge est nul ou négatif : le seuil ne peut pas être calculé. Vérifiez vos chiffres.</div>';return}
 var s=f/t,r=ca-s;
 o.innerHTML='<div class="res"><div><small>Taux de marge sur coûts variables</small><b>'+(Math.round(t*1000)/10).toLocaleString('fr-FR')+' %</b></div><div><small>Seuil de rentabilité mensuel</small><b>'+fmt(s)+' MAD</b></div><div><small>'+(r>=0?'Marge de sécurité':'Manque pour atteindre le seuil')+'</small><b>'+fmt(Math.abs(r))+' MAD</b></div></div>';
}
var page=document.body.getAttribute('data-calc');
var run=page==='amort'?amort:point;
Array.prototype.forEach.call(document.querySelectorAll('input,select'),function(e){e.addEventListener('input',run)});
if(page==='amort'){$('dl').addEventListener('click',function(){
 var csv='Année;VNC début;Annuité;Cumul;VNC fin\n'+rows.map(function(r){return [r[1],r[2].toFixed(2),r[3].toFixed(2),r[4].toFixed(2),r[5].toFixed(2)].join(';')}).join('\n');
 var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='tableau-amortissement.csv';document.body.appendChild(a);a.click();a.remove();});}
run();
})();
