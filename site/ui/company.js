/* Company map: search with suggestions, then a profile built around an ownership tree. Data: Wikidata. */
const inn=V.company.el.firstChild,head=inn.querySelector('.ph');
const EG=[['Nike, Inc.','Sportswear, and the brands it bought'],['Alphabet Inc.','The company above Google'],['The Walt Disney Company','Film, television and parks'],['Volkswagen Group','Many car makers, one owner'],['LVMH','Fashion, watches and drinks houses'],['Nestlé','Food brands around the world']];
const LED=[['P169','Chief executive'],['P488','Chair'],['P1789','Chief operating officer'],['P1037','Director or manager'],['P3320','Board member']];
const COISH=/compan|corporat|conglomerate|manufactur|business|enterprise|group|brand|bank|retail|airline|publisher|studio|holding|chain|firm|insurer|maker|producer|provider|operator|subsidiary|carrier|supermarket|label|broadcaster|startup|division/i;
const plain=e=>e?.name==='TimeoutError'?'Wikidata took too long to answer. Check your connection and try again.':e?.message==='429'?'Wikidata is limiting requests right now. Wait a minute, then try again.':!navigator.onLine?'You are offline. Reconnect, then try again.':'Wikidata did not answer. Try again in a minute.';

/* ---------- reading Wikidata ---------- */
const names=new Map(),full=new Map();
const live1=(e,p)=>(e?.claims?.[p]||[]).filter(c=>c.rank!=='deprecated'&&!c.qualifiers?.P582&&c.mainsnak.datavalue);
const best=(e,p)=>{const l=live1(e,p),f=l.filter(c=>c.rank==='preferred');return f.length?f:l};
const qv=(c,p)=>c.qualifiers?.[p]?.[0]?.datavalue?.value;
const year=t=>/^\+\d{4}/.test(t?.time||'')?t.time.slice(1,5):'';
const latest=(e,p)=>[...best(e,p)].sort((a,b)=>(qv(b,'P585')?.time||'').localeCompare(qv(a,'P585')?.time||''))[0];
const ids=(e,p)=>[...new Set(best(e,p).map(c=>c.mainsnak.datavalue.value.id).filter(Boolean))];
const day=t=>{if(!year(t))return'';const y=year(t),m=+t.time.slice(6,8),d=+t.time.slice(9,11);if(t.precision<10||!m)return y;return new Date(Date.UTC(+y,m-1,d||1)).toLocaleDateString('en-GB',{timeZone:'UTC',year:'numeric',month:'long',...(t.precision>10&&d?{day:'numeric'}:{})})};
async function entity(id){
  if(full.has(id))return full.get(id);
  const e=(await ents([id],'claims|labels|descriptions|info'))[id];if(!e||e.missing!==undefined)throw Error('gone');
  full.set(id,e);return e;
}
async function label(l){
  const need=[...new Set(l)].filter(i=>i&&!names.has(i));
  if(need.length){const o=await ents(need,'labels|descriptions');for(const i of need)names.set(i,{id:i,s:o[i]?.labels?.en?.value||'',d:o[i]?.descriptions?.en?.value||''})}
}
const nm=i=>names.get(i)?.s||'';
const list=(e,p,n=6)=>ids(e,p).map(nm).filter(Boolean).slice(0,n).join(', ');
const CUR={'United States dollar':'US$','euro':'€','pound sterling':'£','Japanese yen':'¥','yen':'¥'};
function money(e,p){
  const c=latest(e,p);if(!c)return'';const v=c.mainsnak.datavalue.value,n=+v.amount,u=nm(v.unit?.split('/').pop()),y=year(qv(c,'P585'));if(!isFinite(n)||!u)return'';
  const a=Math.abs(n),[k,w]=a>=1e12?[1e12,' trillion']:a>=1e9?[1e9,' billion']:a>=1e6?[1e6,' million']:[1,''],s=(a/k).toLocaleString('en',{maximumFractionDigits:1})+w,sign=n<0?'minus ':'';
  return sign+(CUR[u]?CUR[u]+s:s+' '+u)+(y?' in '+y:'');
}

/* ---------- search box ---------- */
const sug=h('ul',{id:'co-sug',hidden:true}),goB=h('button',{type:'submit',className:'pri',textContent:'Search'});
const out=h('div',{className:'co-out'});out.setAttribute('aria-live','polite');
sug.setAttribute('role','listbox');sug.setAttribute('aria-label','Matching companies');
Object.assign(coin,{placeholder:'Company name',ariaLabel:'Company name',autocomplete:'off',autocapitalize:'words',spellcheck:false,enterKeyHint:'search',onkeydown:null});
for(const[k,v]of[['role','combobox'],['aria-autocomplete','list'],['aria-controls','co-sug'],['aria-expanded','false']])coin.setAttribute(k,v);
let opts=[],at=-1,wait=0,sseq=0,seq=0,trail=[];
const shut=()=>{clearTimeout(wait);sseq++;sug.hidden=true;opts=[];at=-1;coin.setAttribute('aria-expanded','false');coin.removeAttribute('aria-activedescendant')};
const light=i=>{opts[at]?.setAttribute('aria-selected','false');at=i;const o=opts[at];if(!o)return coin.removeAttribute('aria-activedescendant');o.setAttribute('aria-selected','true');o.scrollIntoView({block:'nearest'});coin.setAttribute('aria-activedescendant',o.id)};
async function suggest(){
  const q=coin.value.trim(),me=++sseq;if(q.length<2||tpRules.check(q))return shut();
  let l;try{l=(await getJSON(WD+'action=wbsearchentities&language=en&limit=20&search='+encodeURIComponent(q))).search||[]}catch{return}   /* Search still works and reports the problem */
  if(me!==sseq||document.activeElement!==coin)return;
  l=l.filter(x=>x.label&&COISH.test(x.description||'')).slice(0,6);if(!l.length)return shut();
  opts=l.map((x,i)=>{const o=h('li',{id:'co-o'+i,onpointerdown:e=>e.preventDefault(),onclick:()=>choose(x)},h('strong',{textContent:x.label}),h('span',{textContent:x.description}));o.setAttribute('role','option');o.setAttribute('aria-selected','false');return o});
  at=-1;sug.replaceChildren(...opts);sug.hidden=false;coin.setAttribute('aria-expanded','true');
}
const choose=x=>{shut();coin.value=x.label;coin.blur();trail=[];open1(x.id).catch(()=>{})};
coin.oninput=()=>{clearTimeout(wait);sseq++;wait=setTimeout(suggest,220)};
coin.onkeydown=e=>{
  if(sug.hidden)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=opts.length,d=e.key==='ArrowDown'?1:-1;light(at<0?(d>0?0:n-1):(at+d+n)%n)}
  else if(e.key==='Escape'){e.stopPropagation();shut()}
  else if(e.key==='Enter'&&opts[at]){e.preventDefault();opts[at].click()}
};
coin.onblur=shut;
const form=h('form',{className:'tool-form',onsubmit:e=>{e.preventDefault();coin.blur();find(coin.value).catch(()=>{})}},coin,goB);
const box=h('div',{className:'co-find'},form,sug);

/* ---------- running a lookup ---------- */
async function job(f){
  const me=++seq;shut();goB.disabled=true;out.replaceChildren(kit.wait('Asking Wikidata'));toolBusy('company',1);
  try{return await f(()=>me===seq)}
  catch(e){const m=e?.say||plain(e);if(me===seq)out.replaceChildren(e?.rule?tpRules.card(e.rule,1):kit.note(m,'bad'),h('h2',{textContent:'Try one of these'}),egs());throw Error(m)}
  finally{if(me===seq){goB.disabled=false;toolBusy('company',0)}}
}
/* Opens the best match straight away and keeps the others one tap below it. */
async function find(q){
  q=String(q||'').trim();if(!q){toast('Enter a company name');coin.focus();return}
  coin.value=q;trail=[];
  return job(async live=>{
    const l=await coSearch(q);
    if(!l.length)throw Object.assign(Error(),{say:'No company found for “'+q+'”. Check the spelling or try its full name. This page does not look up people.'});
    const e=await profile(l[0].id,live,l.slice(1));return e;
  });
}
const open1=(id,back)=>{if(back)trail.push(back);return job(live=>profile(id,live)).then(r=>{V.company.el.scrollTo({top:Math.max(0,box.offsetTop-12),behavior:calm()?'auto':'smooth'});return r})};

/* ---------- ownership tree ---------- */
const plate=(o,cls='')=>{
  const k=[h('strong',{textContent:o.s}),o.d&&h('small',{textContent:o.d})];
  return o.go?h('button',{type:'button',className:'co-pl '+cls,title:'Open '+o.s,onclick:o.go},...k):h('div',{className:'co-pl '+cls},...k);
};
const trunk=()=>h('div',{className:'co-trunk',ariaHidden:'true'});
async function kidsOf(e){const l=ids(e,'P355');await label(l);return l.filter(nm).sort((a,b)=>nm(a).localeCompare(nm(b)))}
/* above: the ids between this row and the top, so a loop in the data cannot open forever */
function branch(id,above,back){
  const o=names.get(id),loop=above.includes(id),sub=h('div',{className:'co-sub',hidden:true});let got=false;
  const x=btn('+',async()=>{
    const on=sub.hidden;sub.hidden=!on;x.textContent=on?'−':'+';x.setAttribute('aria-expanded',on);x.ariaLabel=(on?'Hide':'Show')+' what '+o.s+' owns';
    if(!on||got)return;got=true;sub.replaceChildren(h('p',{className:'dim',textContent:'Looking'}));
    try{const l=await kidsOf(await entity(id));sub.replaceChildren(l.length?h('ul',{},l.slice(0,60).map(i=>branch(i,[...above,id],back)),l.length>60&&h('li',{className:'dim',textContent:(l.length-60)+' more. Open '+o.s+' to see them all.'})):h('p',{className:'dim',textContent:'Wikidata lists nothing under it'}))}
    catch(e){got=false;sub.replaceChildren(h('p',{textContent:plain(e)+' Close and open this row to retry.'}))}
  },'co-x');
  x.ariaLabel='Show what '+o.s+' owns';x.title=x.ariaLabel;x.setAttribute('aria-expanded','false');
  return h('li',{},h('div',{className:'co-row'},h('button',{type:'button',className:'co-nm',title:'Open '+o.s,onclick:()=>open1(id,back)},h('strong',{textContent:o.s}),h('small',{textContent:loop?'Already shown above':o.d||'No description'})),!loop&&x),sub);
}
const wide=matchMedia('(min-width:1100px)'),mid=matchMedia('(min-width:700px)');let redraw=null;
for(const m of[wide,mid])m.addEventListener('change',()=>redraw?.());
function owned(id,l,back){
  const FIRST=()=>wide.matches?24:mid.matches?16:10,cols=h('div',{className:'co-cols'}),more=h('div',{className:'k-bar co-more'}),f=h('input',{type:'search',placeholder:'Filter by name or type',ariaLabel:'Filter what it owns'});let all=false;
  const draw=()=>{
    const q=f.value.trim().toLowerCase(),m=q?l.filter(i=>(nm(i)+' '+names.get(i).d).toLowerCase().includes(q)):l,s=all||q?m:m.slice(0,FIRST()),n=Math.max(1,Math.min(wide.matches?3:mid.matches?2:1,Math.ceil(s.length/3))),per=Math.ceil(s.length/n);
    cols.dataset.n=n;cols.replaceChildren(...(s.length?Array.from({length:n},(_,c)=>h('ul',{},s.slice(c*per,(c+1)*per).map(i=>branch(i,[id],back)))):[h('p',{className:'dim',textContent:'Nothing here matches that.'})]));
    more.replaceChildren(...(!q&&l.length>FIRST()?[btn(all?'Show fewer':'Show all '+l.length,()=>{all=!all;draw()})]:[]));
  };
  f.oninput=draw;redraw=draw;draw();
  return[l.length>10&&h('div',{className:'co-filter'},f),cols,more];
}

/* ---------- the profile ---------- */
async function profile(id,live,others=[]){
  const e=await entity(id);
  const up=new Map();for(const[p,w]of[['P749','Parent company'],['P127','Owner']])for(const c of best(e,p)){const i=c.mainsnak.datavalue.value.id;if(!i||i===id)continue;const o=up.get(i)||{id:i,w,pct:''},n=+qv(c,'P1107')?.amount;if(n>0&&n<=1)o.pct=(n*100).toLocaleString('en',{maximumFractionDigits:1})+'%';up.set(i,o)}
  const owners=[...up.values()].slice(0,12),lead=new Map();
  for(const[p,w]of LED)for(const c of live1(e,p)){const i=c.mainsnak.datavalue.value.id;if(!i)continue;const y=p==='P112'?'':year(qv(c,'P580'));if(!lead.has(i))lead.set(i,[]);lead.get(i).push(w+(y?', since '+y:''))}
  const unit=p=>latest(e,p)?.mainsnak.datavalue.value.unit?.split('/').pop(),kid=ids(e,'P355'),also=ids(e,'P1830').filter(i=>!kid.includes(i));
  const above=owners.length?await ents(owners.map(o=>o.id),'claims'):{};
  const gp=owners.length===1&&!human(above[owners[0].id]||{})?[...new Set(['P749','P127'].flatMap(p=>ids(above[owners[0].id],p)))].filter(i=>i!==id&&i!==owners[0].id).slice(0,4):[];
  await label([...owners.map(o=>o.id),...gp,...lead.keys(),...kid,...also,...['P452','P159','P17','P1454','P414','P112'].flatMap(p=>ids(e,p)),...['P2139','P2295'].map(unit)].filter(i=>/^Q\d+$/.test(i||'')));
  if(!live())return'';
  const s=e.labels?.en?.value||'Unnamed company',back={id,s},K=await kidsOf(e),src='https://www.wikidata.org/wiki/'+id;
  names.set(id,{id,s,d:e.descriptions?.en?.value||''});coin.value=s;
  const sites=[...new Set(best(e,'P856').map(c=>{try{const u=new URL(c.mainsnak.datavalue.value);return/^https?:$/.test(u.protocol)?u.hostname.replace(/^www\./,''):''}catch{return''}}).filter(Boolean))].slice(0,3);
  const staff=latest(e,'P1128'),born=latest(e,'P571')?.mainsnak.datavalue.value,sy=staff&&year(qv(staff,'P585'));
  const L=[...lead].filter(([i])=>nm(i)),O=owners.filter(o=>nm(o.id)),A=also.filter(nm);

  const prev=trail.at(-1),top=h('div',{className:'co-head'},
    prev&&btn('Back to '+prev.s,()=>{trail.pop();open1(prev.id).catch(()=>{})},'co-back'),
    h('h2',{className:'co-name',textContent:s}),e.descriptions?.en&&h('p',{className:'co-desc',textContent:e.descriptions.en.value}),
    h('div',{className:'k-bar'},btn('Put it on the graph',()=>coMap({id,label:s}),'pri'),sites[0]&&btn('Trace '+sites[0],()=>trace(sites[0]))),
    others.length>0&&kit.more('Not the one you meant? '+plural1(others.length,'other match','other matches'),h('div',{className:'co-alt'},others.map(x=>plate({s:x.label,d:x.description,go:()=>choose(x)})))));

  const shutOn=latest(e,'P576')?.mainsnak.datavalue.value;
  if(year(shutOn))top.insertBefore(kit.note('This company closed or was merged away. Wikidata gives the date as '+day(shutOn)+'.','warn'),top.querySelector('.k-bar'));
  const stats=[born&&year(born)&&[year(born),'Founded'],staff&&[(+staff.mainsnak.datavalue.value.amount).toLocaleString('en'),'Staff'+(sy?' in '+sy:'')],K.length>0&&[K.length,K.length===1?'Company owned':'Companies owned'],L.length>0&&[L.length,L.length===1?'Public leader':'Public leaders']].filter(Boolean);

  const ownPlate=o=>{const hm=!above[o.id]||human(above[o.id]);return plate({s:nm(o.id),d:o.w+(o.pct?', '+o.pct:''),go:hm?null:()=>open1(o.id,back).catch(()=>{})})};
  const tree=h('section',{className:'co-tree',ariaLabel:'Ownership'},h('h2',{textContent:'Who owns what'}),
    gp.filter(nm).length?[h('div',{className:'co-up'},gp.filter(nm).map(i=>plate({s:nm(i),d:'Owns '+nm(O[0]?.id)}))),trunk()]:null,
    O.length?[h('div',{className:'co-up'},O.map(ownPlate))]:h('p',{className:'co-none',textContent:'No owner is listed. That is normal for a company traded on a stock exchange.'}),trunk(),
    h('div',{className:'co-me'},h('strong',{textContent:s}),h('small',{textContent:'This company'})),trunk(),
    ...(K.length?owned(id,K,back):[h('p',{className:'co-none',textContent:'No companies are listed under it.'})]),
    A.length>0&&kit.more('Also listed as owned by it: '+A.length,h('p',{className:'dim',textContent:'Wikidata records these separately. They can include buildings, brands and sites.'}),h('ul',{className:'co-also'},A.map(i=>h('li',{textContent:nm(i)})))));

  const ex=best(e,'P414').map(c=>{const t=qv(c,'P249');return nm(c.mainsnak.datavalue.value.id)+(typeof t==='string'?' ('+t+')':'')}).filter(Boolean).slice(0,3).join(', ');
  const facts=[['Industry',list(e,'P452')],['Head office',list(e,'P159',2)],['Country',list(e,'P17',2)],['Founded',day(born)],['Founded by',list(e,'P112')],['Closed',day(shutOn)],['Closed',day(shutOn)],['Legal form',list(e,'P1454',2)],['Traded on',ex],['Revenue',money(e,'P2139')],['Net profit',money(e,'P2295')],['Website',sites.length&&h('span',{},sites.map((w,i)=>[i?', ':'',kit.link(w,'https://'+w)]).flat())]].filter(x=>x[1]);
  const people=kit.card('Who runs it',L.length?h('ul',{className:'co-lead'},L.map(([i,r])=>h('li',{},h('strong',{textContent:nm(i)}),h('span',{textContent:r.join('. ')})))):h('p',{className:'dim',textContent:'No current leaders are listed.'}));
  const rows=[...O.map(o=>({relation:o.w,name:nm(o.id),detail:o.pct,wikidata:o.id})),...K.map(i=>({relation:'Owned company',name:nm(i),detail:names.get(i).d,wikidata:i})),...L.map(([i,r])=>({relation:'Leader',name:nm(i),detail:r.join('. '),wikidata:i}))].map(r=>({company:s,...r}));
  const ed=e.modified&&new Date(e.modified);
  const note=h('footer',{className:'co-src'},h('p',{},'From ',kit.link('the Wikidata page for '+s,src),ed&&!isNaN(ed)?', last edited '+ed.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}):'','. Volunteers keep it up to date, so it can be incomplete or old. Check company filings before relying on it.'),rows.length>0&&kit.exports('company-'+s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),rows));
  out.replaceChildren(...[top,stats.length>0&&kit.stats(stats),tree,h('div',{className:'k-grid'},people,facts.length>0&&kit.card('Facts',kit.kv(facts))),note].filter(Boolean));
  return s+': '+plural1(O.length,'owner')+', '+plural1(K.length,'company owned','companies owned');
}
const plural1=(n,a,b)=>n+' '+(n===1?a:b||a+'s');

/* ---------- start ---------- */
const egs=()=>h('div',{className:'co-eg'},EG.map(([s,d])=>plate({s,d,go:()=>find(s).catch(()=>{})})));
head.after(box,out);for(const x of[...inn.children])if(![head,box,out].includes(x))x.remove();
out.replaceChildren(h('h2',{textContent:'Start with a company you know'}),egs());
/* typed company names from the prompt, the graph and the palette land here */
coFind=()=>find(coin.value).catch(()=>{});
const board=ACT.company.run;ACT.company.run=v=>cur==='company'?find(v):board(v);
