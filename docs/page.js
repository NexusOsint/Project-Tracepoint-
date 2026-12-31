/* Tool filter. */
const find=document.getElementById('find'),none=document.getElementById('none');
find.addEventListener('input',()=>{
  const q=find.value.trim().toLowerCase();let n=0;
  for(const g of document.querySelectorAll('.grp')){
    const all=g.querySelector('h3').textContent.toLowerCase().includes(q);let k=0;
    for(const l of g.querySelectorAll('li')){const on=all||l.textContent.toLowerCase().includes(q);l.hidden=!on;k+=on}
    g.hidden=!k;n+=k;
  }
  none.hidden=n>0;
});
