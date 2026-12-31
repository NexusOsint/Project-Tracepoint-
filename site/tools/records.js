/* Public records: one search over official company, contract, filing, notice and court records. Second tool: a directory of property registers. */
(()=>{'use strict';
/* only: countries the source covers. can: what the source itself can filter by. sum: facts shown on the closed row. */
const SRC=[
  {id:'gleif',name:'Worldwide company register',about:'Legal name, status and number, from GLEIF. Only organisations that hold a legal entity identifier are listed.',can:['country'],sum:['Status','Registered in','National register number'],site:q=>'https://search.gleif.org/#/search/simpleSearch='+encodeURIComponent(q)},
  {id:'sec',name:'US listed companies',about:'Companies with a US stock ticker, from the SEC.',only:['US'],can:[],sum:['Ticker'],site:()=>'https://www.sec.gov/edgar/search/'},
  {id:'awards',name:'US government contracts',about:'Money awarded since October 2007, largest first, from USAspending.gov.',only:['US'],can:['date','type'],sum:['Amount','Agency'],site:()=>'https://www.usaspending.gov/search'},
  {id:'ted',name:'European public tenders',about:'Notices that name it as buyer, winner or in the title, newest first. Source: TED, European Union.',only:['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','NO','IS','LI','CH','GB'],can:['date','country'],sum:['Buyer'],site:()=>'https://ted.europa.eu/en/advanced-search'},
  {id:'filings',name:'Mentions in US company filings',about:'SEC filings that contain these exact words. The company that filed may not be the one you searched for.',only:['US'],can:['date','type'],sum:['Document'],site:q=>'https://www.sec.gov/edgar/search/#/q='+encodeURIComponent('"'+q+'"')},
  {id:'fedreg',name:'US government notices',about:'Rules and notices that contain these exact words, from the Federal Register.',only:['US'],can:['date','type'],sum:['Agency'],site:q=>'https://www.federalregister.gov/documents/search?conditions%5Bterm%5D='+encodeURIComponent(q)},
  {id:'ukcourt',name:'UK court judgments',about:'Judgments that contain these exact words. Contains public sector information licensed under the Open Justice Licence.',only:['GB'],can:[],sum:['Court'],site:q=>'https://caselaw.nationalarchives.gov.uk/search?query='+encodeURIComponent(q)},
  {id:'ch',name:'UK company register',about:'Status, filings and corporate owners, from Companies House.',only:['GB'],can:[],sum:['Status','Town'],site:q=>'https://find-and-update.company-information.service.gov.uk/search/companies?q='+encodeURIComponent(q)},
  {id:'csl',name:'US sanctions and export lists',about:'The US Consolidated Screening List. A similar name is not proof, and no match does not clear anyone.',can:[],sum:['List','Programme'],site:q=>'https://www.trade.gov/consolidated-screening-list?name='+encodeURIComponent(q)},
  {id:'fec',name:'US political committees',about:'Committees registered with the Federal Election Commission.',only:['US'],can:[],sum:['Committee type'],site:q=>'https://www.fec.gov/data/committees/?q='+encodeURIComponent(q)}
];
/* The SEC refuses our server its company list without a contact address, so that list is not searched. Company pages by SEC number still work, opened from a filing. */
const SEEK=SRC.filter(s=>s.id!=='sec');
const BY=Object.fromEntries(SRC.map(s=>[s.id,s]));
const TYPES={awards:['US awards',[['contracts','Contracts'],['grants','Grants'],['vehicles','Framework contracts']]],filings:['SEC filings',[['','Any'],['10-K','Annual report (10-K)'],['10-Q','Quarterly report (10-Q)'],['8-K','News report (8-K)'],['20-F','Foreign annual report (20-F)'],['S-1','Share offering (S-1)'],['DEF 14A','Proxy statement (DEF 14A)']]],fedreg:['US notices',[['','Any'],['RULE','Rules'],['PRORULE','Proposed rules'],['NOTICE','Notices'],['PRESDOCU','Presidential documents']]]};
const LANDS='AT BE BG BR CA CH CN CY CZ DE DK EE ES FI FR GB GR HK HR HU IE IN IS IT JP KR KY LI LT LU LV MT MX NL NO NZ PL PT RO SE SG SI SK US VG ZA AU AE'.split(' ');
const land=c=>{try{return new Intl.DisplayNames(['en'],{type:'region'}).of(c)}catch{return c}};
/* Checked on the official site, because there is no open route we may use for a shared public page. */
const COURTS=q=>[['CourtListener, US dockets and opinions','https://www.courtlistener.com/?type=r&q='+encodeURIComponent('"'+q+'"')],['PACER, US federal courts','https://pacer.uscourts.gov/find-case'],['US Supreme Court dockets','https://www.supremecourt.gov/docket/docket.aspx']];
const LISTS=q=>[['US screening list search',BY.csl.site(q)],['US Treasury sanctions search','https://sanctionssearch.ofac.treas.gov/'],['UK Sanctions List','https://www.gov.uk/government/publications/the-uk-sanctions-list'],['EU sanctions map','https://www.sanctionsmap.eu/'],['UN Security Council list','https://main.un.org/securitycouncil/en/content/un-sc-consolidated-list']];

const txt=(t,s,c='')=>h(t,{textContent:s,className:c}),links=l=>h('div',{className:'records-links'},l.map(x=>kit.link(...x)));
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/* The name without its legal ending, because registers write Ltd, Limited and Inc. differently */
const core=s=>{let t=String(s).replace(/[,.]+(?=\s|$)/g,'').trim(),u;do{u=t;t=t.replace(/\s+(inc|incorporated|ltd|limited|plc|corp|corporation|llc|llp|lp|co|company|gmbh|ag|se|sa|sas|sarl|spa|srl|bv|nv|ab|as|oy|oyj|kk|pty|s\.a|s\.p\.a|n\.v|b\.v)$/i,'').trim()}while(t!==u&&t.length>2);return t.length>1?t:String(s)};
const IDS={lei:'LEI',cik:'SEC number',ch:'UK company number',uei:'US award recipient number'};
const okId={lei:/^[A-Z0-9]{18}\d\d$/,cik:/^\d{1,10}$/,ch:/^[A-Z0-9]{8}$/,uei:/^[A-Z0-9]{12}$/};
const plur=(n,s)=>`${n.toLocaleString('en')} ${n===1?s:s.endsWith('y')?s.slice(0,-1)+'ies':s.endsWith('ch')?s+'es':s+'s'}`;

/* ---------- asking a source ---------- */
const noKey=new Set();
class Say extends Error{constructor(state,m){super(m);this.state=state}}
async function ask(path,p,s,signal){
  if(noKey.has(s.id))throw new Say('key','');
  const u='/api/t/'+path+'?'+new URLSearchParams(Object.entries(p).filter(x=>x[1]!==''&&x[1]!=null)),stop=AbortSignal.timeout(25000);let r,d;
  try{r=await fetch(u,{signal:AbortSignal.any?AbortSignal.any([signal,stop]):stop});d=await r.json()}
  catch(e){if(signal.aborted)throw new Say('gone','');throw new Say('err',e?.name==='TimeoutError'?'took too long to answer':e instanceof SyntaxError?'sent an answer that could not be read':'could not be reached')}
  if(d.state==='ok')return d;if(d.state==='none')return null;
  if(d.state==='key'){noKey.add(s.id);throw new Say('key','')}
  throw new Say('err',d.error||'did not answer');
}

/* ---------- a record: closed it is a title and one line, open it shows everything ---------- */
const factsOf=l=>kit.kv((l||[]).filter(x=>x[1]));
function rec(r,{extra=[],mark,plain}={}){
  const f=Object.fromEntries(r.facts||[]),line=[mark||r.type,...(BY[r.src]?.sum||[]).map(k=>f[k]),r.date].filter(Boolean).join(' · ');
  const d=kit.more('',factsOf([...(r.facts||[]),[r.dateIs||'Date',r.date]]),kit.bar(!plain&&r.org&&Object.keys(r.org.ids).length>0&&btn('Look closer',()=>openOrg(r.org),'pri'),!plain&&r.org&&btn('Add to graph',()=>graphOne(r)),...extra),links([['Open the official record',r.url]]));
  d.className+=' records-row';d.firstChild.append(h('span',{},txt('strong',r.title),txt('small',line)));return d;
}
/* Sources that need a key we do not have yet: one quiet line of links to their own search */
const alone=(l,q)=>h('p',{className:'dim records-quiet'},'Also search: ',l.map(s=>kit.link(s.name,s.site(q))));
/* Three rows first, the rest on request */
const rows=(l,o)=>{const a=l.map(r=>rec(r,o)),box=h('div',{},a.slice(0,3));if(a.length>3){const b=btn(`Show ${a.length-3} more`,()=>{b.replaceWith(...a.slice(3));a[3].firstChild.focus()});box.append(b)}return box};
const sheet=l=>l.map(r=>({Source:BY[r.src]?.name||r.src,Type:r.type,Title:r.title,Date:r.date,'Date is':r.date?r.dateIs||'Date':'',Match:r.match||'Search result',...Object.fromEntries(r.facts||[]),'Official record':r.url}));

/* ---------- search ---------- */
const sel=(label,o)=>{const e=h('select',{},o.map(([k,s])=>h('option',{value:k,textContent:s})));return[e,h('label',{},label,e)]};
const[country,countryL]=sel('Country',[['','Any country'],...LANDS.map(c=>[c,land(c)]).sort((x,y)=>x[1].localeCompare(y[1]))]);
const from=h('input',{type:'date'}),to=h('input',{type:'date'}),kinds={},kindL=Object.entries(TYPES).map(([k,[s,l]])=>{const[e,L]=sel(s,l);kinds[k]=e;return L});
let out,job=null,last=null,runTool,filters;
const stop=()=>{job?.abort();job=null};
const opts=q=>({q,country:country.value,from:from.value,to:to.value,types:Object.fromEntries(Object.entries(kinds).map(([k,e])=>[k,e.value]))});
function setOpts(o){const pick=(e,v)=>{e.value=v||'';if(e.selectedIndex<0)e.selectedIndex=0};pick(country,o.country);from.value=o.from||'';to.value=o.to||'';for(const k in kinds)pick(kinds[k],o.types?.[k]||TYPES[k][1][0][0]);count()}
const count=()=>{const n=[country.value,from.value,to.value,...Object.entries(kinds).map(([k,e])=>e.value!==TYPES[k][1][0][0])].filter(Boolean).length;filters.firstChild.textContent=n?`Filters, ${n} on`:'Filters'};
const params=(s,o,page)=>({src:s.id,q:o.q,page:page>1?page:'',country:s.can.includes('country')?o.country:'',from:s.can.includes('date')?o.from:'',to:s.can.includes('date')?o.to:'',type:s.can.includes('type')?o.types[s.id]:''});

async function search(q){
  const o=opts(q.replace(/\s+/g,' ').slice(0,120));
  if(o.q.length<2||!/[\p{L}\p{N}]/u.test(o.q))throw Error('Enter a company or organisation name');
  if(o.from&&o.to&&o.from>o.to)throw Error('The start date is after the end date');
  stop();const my=job=new AbortController(),live=()=>job===my,all=SEEK.filter(s=>!o.country||!s.only||s.only.includes(o.country)),skipped=SEEK.length-all.length,found=new Map(),none=[],bad=new Map(),locked=[];last=o;setHash(share(o));
  const stat=txt('p','','dim'),list=h('div',{className:'records-list'}),tail=h('div',{className:'records-list'}),tools=h('div');stat.setAttribute('role','status');
  filters.open=false;out.replaceChildren(stat,list,tools,tail);
  const rowsAll=()=>SRC.flatMap(s=>found.get(s.id)?.list||[]);let left=all.length;
  const say=()=>{const n=rowsAll().length;stat.textContent=left?`Searching. ${all.length-left} of ${all.length} sources done.`:n?`Showing ${plur(n,'record')} from ${plur(found.size,'source')}${bad.size?`. ${plur(bad.size,'source')} did not answer`:''}.`:bad.size?'Nothing found in the sources that answered.':`No records found for “${o.q}”.`};
  const card=s=>{
    const f=found.get(s.id),twins=new Map();for(const r of f.list)if(r.org){const k=fold(r.title);twins.set(k,(twins.get(k)||new Set()).add(JSON.stringify(r.org.ids)))}
    const miss=[(o.from||o.to)&&!s.can.includes('date')&&'date',o.country&&!s.can.includes('country')&&!s.only&&'country'].filter(Boolean);
    const more=f.more&&btn('Get more from this source',async()=>{more.disabled=true;more.textContent='Loading';try{const d=await ask('records',params(s,o,f.page+1),s,my.signal);if(!live())return;f.page++;f.list.push(...(d?.results||[]));f.more=!!d?.more;const c=card(s);f.el.replaceWith(c);f.el=c;done()}catch(e){if(e.state==='gone')return;toast(`${s.name} ${e.message}`);more.disabled=false;more.textContent='Try again'}});
    return h('section',{className:'k-card'},h('h2',{},s.name+' ',kit.tag(f.total!=null&&f.total>=f.list.length?(f.atLeast?'Over ':'')+f.total.toLocaleString('en'):f.list.length+(f.more?'+':''))),rows(f.list),more||null,txt('p',s.about,'dim'),miss.length>0&&txt('p',`The ${miss.join(' and ')} filter does not work here, so it was not used.`,'dim'),f.note&&txt('p',f.note,'dim'),[...twins.values()].some(x=>x.size>1)&&txt('p','Some of these share a name but have different numbers, so they are different organisations.','dim'));
  };
  /* One card for each source that found something. Everything else is folded into short lines underneath. */
  const load=async s=>{
    try{
      const d=await ask('records',params(s,o,1),s,my.signal);if(!live())return;if(!d)throw new Say('err','has moved or changed its address');bad.delete(s.id);
      if(d.results.length){if(s.id==='gleif'){const k=fold(core(o.q)),w=r=>fold(core(r.title))===k?0:fold(r.title).startsWith(k)?1:2;d.results.sort((x,y)=>w(x)-w(y))}
        const f={list:d.results,total:d.total,atLeast:d.atLeast,more:d.more,note:d.note,page:1};found.set(s.id,f);f.el=card(s);list.append(f.el)}else none.push(s);
    }catch(e){if(!live()||e.state==='gone')return;if(e.state==='key')locked.push(s);else bad.set(s.id,e instanceof Say?e.message:'sent an answer that could not be shown')}
    left--;say();
  };
  const done=()=>{
    if(!live())return;say();const r=rowsAll(),k=[];
    tools.replaceChildren(r.length?kit.exports('tracepoint-records',sheet(r)):'');if(r.length)tools.firstChild.append(btn('Copy link',()=>navigator.clipboard.writeText(location.origin+location.pathname+share(o)).then(()=>toast('Link copied'),()=>toast('This browser would not copy'))));
    if(bad.size)k.push(kit.note(h('div',{},...[...bad].map(([i,m])=>txt('p',`${BY[i].name} ${m}.`)),kit.bar(btn('Try again',async()=>{const again=[...bad.keys()].map(i=>BY[i]);left=again.length;bad.clear();say();done0();await Promise.all(again.map(load));done()})),links([...bad.keys()].map(i=>['Search '+BY[i].name+' there',BY[i].site(o.q)])))));
    const no=[none.length&&'No match in: '+none.map(s=>s.name).join(', ')+'.',skipped&&`${plur(skipped,'source')} skipped, because ${skipped===1?'it does':'they do'} not cover ${land(o.country)}.`].filter(Boolean);if(no.length)k.push(txt('p',no.join(' '),'dim'));
    k.push(kit.card('Check courts and sanctions lists',txt('p','These official sites do their own searching. Type the name again if it is not filled in.','dim'),kit.more('Court records',links(COURTS(o.q))),kit.more('Sanctions lists',links(LISTS(o.q)))));
    const lk=SRC.filter(s=>locked.includes(s)&&s.id!=='csl');if(lk.length)k.push(alone(lk,o.q));
    tail.replaceChildren(...k);
  },done0=()=>tail.replaceChildren();
  say();await Promise.all(all.map(load));if(!live())return'Search replaced';done();
  const n=rowsAll().length;if(!n&&bad.size&&!none.length)throw Error('The official sources did not answer. Try again in a minute.');
  return n?`${plur(n,'record')} from ${plur(found.size,'source')}`:'No records found';
}

/* ---------- links: #records=<words>&c=GB&from=... or #records=org:lei:<number> ---------- */
const share=o=>'#records='+encodeURIComponent(o.q)+Object.entries({c:o.country,from:o.from,to:o.to,...Object.fromEntries(Object.entries(o.types).filter(([k,v])=>v!==TYPES[k][1][0][0]))}).filter(x=>x[1]).map(([k,v])=>`&${k}=${encodeURIComponent(v)}`).join('');
const setHash=s=>{if(cur==='records')try{history.replaceState(null,'',s)}catch{}};
function fromHash(){
  const H=location.hash,m=H.match(/^#records=(.+)$/s);if(!m)return;
  /* the frame only knows #records, so show it that while the page opens */
  if(cur!=='records'){try{history.replaceState(null,'','#records')}catch{}go('records');setHash(H)}
  if(last&&share(last)===H&&out.children.length&&!org)return;
  const p=new URLSearchParams('q='+m[1]),q=(p.get('q')||'').slice(0,120),g=q.match(/^org:(lei|cik|ch|uei):([A-Z0-9]{1,20})$/i),day=k=>/^\d{4}-\d\d-\d\d$/.test(p.get(k)||'')?p.get(k):'';
  if(g){const k=g[1].toLowerCase(),id=g[2].toUpperCase();if(okId[k].test(id))return openOrg({name:(p.get('name')||'').slice(0,160),ids:{[k]:id}})}
  if(/^org:/i.test(q))return out.replaceChildren(kit.note('That link has a record number that is not valid.','bad'));
  setOpts({country:p.get('c'),from:day('from'),to:day('to'),types:Object.fromEntries(Object.keys(TYPES).map(k=>[k,p.get(k)||'']))});runTool(q).catch(()=>{});
}

/* ---------- Trace graph ---------- */
/* The graph joins nodes by name, so an organisation with the same name but another number gets its number in the label. */
function gNode(name,ids,p,rel,info={}){
  const I=Object.fromEntries(Object.entries(ids||{}).filter(x=>IDS[x[0]]).map(([k,v])=>[IDS[k],String(v)])),label=String(name).replace(/\.$/,'').trim();
  const at=l=>N.get('company:'+l.toLowerCase()),hits=n=>Object.entries(I).some(([k,v])=>n.info[k]===v),clash=n=>n&&!hits(n);
  const known=Object.keys(I).length&&[...N.values()].find(n=>n.type==='company'&&hits(n));if(known){if(p&&p!==known)add('company',known.label,p,rel,I);Object.assign(known.info,I,info);return known}
  const first=Object.entries(I)[0],l=clash(at(label))?`${label} (${first?first.join(' '):'other record'})`:label;
  return add('company',l,p,rel,{...I,...info});
}
function showGraph(n){if(!n)return toast('The graph is full. Clear it in Cases.');go('graph');layout();focus(n);toast('Added to the graph')}
function graphOne(r){
  const f=Object.fromEntries((r.facts||[]).filter(([k])=>['Status','Jurisdiction','Industry','Incorporated in','Programme'].includes(k)));
  showGraph(gNode(r.org.name,r.org.ids,null,'',{...f,Source:BY[r.src].name}));
}
/* Only links that rest on an official number go on the graph. Name matches never do. */
function graphOrg(m){
  const root=gNode(m.name,m.ids,null,'',{Source:'Official registers'});if(!root)return showGraph(null);const L=m.lei;
  if(L){for(const[k,w]of[['direct','direct parent of'],['ultimate','ultimate parent of']])if(L[k]?.ids)gNode(L[k].name,L[k].ids,group(root,'Owners'),w,{Source:'GLEIF'});
    for(const c of L.children.list)gNode(c.name,c.ids,group(root,'Owned companies'),'owned',{Source:'GLEIF'})}
  for(const o of m.ch?.owners||[])gNode(o.name,o.ids,group(root,'Owners'),'significant control',{Source:'Companies House',...(o.number?{'Register number':o.number}:{})});
  if(m.cik?.site)add('domain',m.cik.site,group(root,'Websites'),'website given to the SEC');
  for(const a of new Set((m.awards||[]).map(x=>x.agency).filter(Boolean)))gNode(a,{},group(root,'Awarded by'),'awarded money to',{Source:'USAspending.gov'});
  showGraph(root);
}

/* ---------- one organisation. Records join by official number only; anything found by name waits for the visitor to confirm it ---------- */
let org=null;
async function openOrg(o){
  stop();const my=job=new AbortController(),live=()=>job===my,m=org={name:o.name||'',ids:{...o.ids},mine:new Set(),rows:new Map()};
  if(cur!=='records')go('records');
  const PART={gleif:'Legal identity and owners',sec:'US filings',ch:'UK register',awards:'US government contracts'},KEY={gleif:'lei',sec:'cik',ch:'ch',awards:'uei'};
  const title=txt('h2',m.name||'Loading'),ids=h('div'),stat=txt('p','Collecting records','dim'),tools=h('div'),box={},quiet=h('p',{className:'dim'}),list=h('div',{className:'records-list'}),miss=new Map();stat.setAttribute('role','status');title.tabIndex=-1;
  const link=()=>{const[k,v]=Object.entries(m.ids).find(x=>okId[x[0]])||[];return k?`#records=org:${k}:${v}&name=${encodeURIComponent(m.name)}`:'#records'};
  const head=()=>{title.textContent=m.name||'Unnamed organisation';ids.replaceChildren(kit.kv(Object.entries(m.ids).filter(x=>IDS[x[0]]).map(([k,v])=>[IDS[k],v+(m.mine.has(k)?' (linked by you)':'')])));if(live())setHash(link());
    const r=[...m.rows.values()].flat();tools.replaceChildren(r.length?kit.exports('tracepoint-organisation',sheet(r)):'')};
  for(const k in PART)list.append(box[k]=h('div'));
  out.replaceChildren(kit.bar(last&&btn('Back to results',()=>{org=null;setOpts(last);runTool(last.q).catch(()=>{})}),btn('Search this name',()=>{org=null;runTool(core(m.name)).catch(()=>{})})),h('section',{className:'k-card'},title,ids,kit.bar(btn('Add to graph',()=>graphOrg(m),'pri'))),stat,tools,list,quiet);head();
  filters.open=false;out.scrollIntoView({block:'start'});try{title.focus({preventScroll:true})}catch{}
  const put=(k,...c)=>box[k].replaceChildren(kit.card(PART[k],...c)),same=(k,l)=>{m.rows.set(k,l.map(r=>({...r,match:'Same official number'})));head()};
  const get=(k,p)=>ask(p.kind?'records-org':'records',p,BY[k],my.signal);
  const small=(x,rel)=>rec({src:'',type:rel,title:x.name,date:'',facts:x.facts?.length?x.facts:Object.entries(x.ids||{}).map(([a,b])=>[IDS[a],b]),url:x.url||''},{plain:true,extra:[Object.keys(x.ids||{}).length>0&&btn('Look closer',()=>openOrg(x),'pri')]});
  const part=async k=>{
    const key=KEY[k];box[k].replaceChildren(kit.wait('Asking '+BY[k].name));
    try{
      if(!m.ids[key]){
        if(k==='gleif'&&m.ids.ch){const d=await get(k,{src:'gleif',reg:m.ids.ch});if(!live())return;if(d?.results.length===1)m.ids.lei=d.results[0].org.ids.lei}
        if(!m.ids[key]){
          const d=m.name&&await get(k,{src:k,q:core(m.name).slice(0,120)});if(!live())return;const seen=new Set(),l=(d?.results||[]).filter(r=>r.org?.ids[key]&&!seen.has(r.org.ids[key])&&seen.add(r.org.ids[key])).slice(0,8);
          if(!l.length){box[k].replaceChildren();miss.set(k,'no');return}miss.delete(k);
          return put(k,txt('p','Found by name only. Each may be a different organisation. Open one, compare the details, then confirm it if it is the same.'),kit.more(`${plur(l.length,'possible match')}`,...l.map(r=>rec(r,{plain:true,mark:fold(core(r.org.name))===fold(core(m.name))?'Same name':'Similar name',extra:[btn('It is the same',()=>{m.ids[key]=r.org.ids[key];m.mine.add(key);head();part(k)}),btn('Open its own page',()=>openOrg(r.org))]}))));
        }
      }
      if(k==='awards'){const d=await get(k,{src:k,q:m.ids.uei,uei:m.ids.uei});if(!live())return;m.awards=d?.results||[];if(!m.awards.length){box[k].replaceChildren();miss.set(k,'no');return}if(!m.name)m.name=m.awards[0].title;same(k,m.awards);return put(k,txt('p','Under the same recipient number, largest first.','dim'),rows(m.awards,{plain:true}))}
      const d=await get(k,{kind:key,id:m.ids[key]});if(!live())return;if(!d){box[k].replaceChildren();miss.set(k,'no');return}
      if(!m.name)m.name=d.record.title;m[key]=d;for(const[a,b]of Object.entries(d.record.org.ids))if(!m.ids[a])m.ids[a]=b;same(k,[d.record,...(d.filings||[])]);
      const warn=d.missed?.length>0&&txt('p','Did not answer for: '+d.missed.join(', ')+'.'),c=[warn,factsOf(d.record.facts),links([['Open the official record',d.record.url]])];
      if(k==='gleif'){for(const[w,t]of[['direct','Direct parent'],['ultimate','Top parent']])c.push(d[w].name?small(d[w],t):item(t+': '+d[w].none,''));if(d.children.total)c.push(kit.more(`Owns ${plur(d.children.total,'organisation')} listed here`,...d.children.list.map(x=>small(x,'Owned')),d.children.total>d.children.list.length&&txt('p',`Showing the first ${d.children.list.length}.`,'dim')))}
      if(k==='ch'){for(const x of d.owners)c.push(small({...x,facts:[['Register number',x.number],['Registered at',x.where]].filter(y=>y[1])},'Significant control'));if(d.hiddenOwners)c.push(txt('p',`${plur(d.hiddenOwners,'other owner')} not shown, because people are not named here.`,'dim'))}
      if(d.filings?.length)c.push(txt('h3','Latest filings'),rows(d.filings,{plain:true}));put(k,...c);
    }catch(e){if(!live()||e.state==='gone')return;if(e.state==='key'){box[k].replaceChildren();miss.set(k,'key');return}put(k,kit.note(`${BY[k].name} ${e instanceof Say?e.message:'sent an answer that could not be shown'}.`,'bad'),kit.bar(btn('Try again',()=>part(k))))}
  };
  /* A record can carry another register's number, so the ones that do go first. */
  const order=m.ids.lei?['gleif','ch','sec','awards']:m.ids.cik?['sec','gleif','ch','awards']:m.ids.ch?['ch','gleif','sec','awards']:['awards','gleif','ch','sec'];
  await part(order[0]);if(!live())return;await part(order[1]);if(!live())return;await Promise.all(order.slice(2).map(part));if(!live())return;head();
  stat.textContent='Joined by official number only. Add to graph uses the same rule.';
  const no=[...miss].filter(x=>x[1]==='no').map(x=>BY[x[0]].name),ky=[...miss].filter(x=>x[1]==='key').map(x=>BY[x[0]]);quiet.className='dim records-quiet';
  quiet.replaceChildren(...(no.length?['Nothing found in: '+no.join(', ')+'. ']:[]),...(ky.length?['Also search: ',...ky.map(s=>kit.link(s.name,s.site(core(m.name))))]:[]));
}

/* ---------- pages ---------- */
tool({
  id:'records',name:'Public records',group:'OSINT',about:'Search official company, contract, filing and court records in one go. Organisations only, not private people.',
  ask:'Company or organisation',examples:['Siemens','Rolls-Royce','Boeing'],button:'Search',icon:'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 15h7M9 18h4',cmd:'records',rules:'free',takes:[],kinds:['company'],
  verbs:'(?:public |official )?records(?: for| on| of| about)?|(?:company )?filings(?: for| of| by)?|court cases(?: for| about| on)?',
  build(x){
    out=x.out;runTool=x.run;out.setAttribute('aria-live','off');   // the status line speaks instead of the whole list
    const again=()=>{const v=V.records.el.querySelector('.tool-form input').value.trim();v?runTool(v).catch(()=>{}):toast('Enter a name first')};
    filters=kit.more('Filters',h('div',{className:'records-grid'},countryL,h('label',{},'From',from),h('label',{},'To',to),...kindL),kit.bar(btn('Search with filters',again,'pri'),btn('Clear',()=>setOpts({}))));filters.onchange=count;return filters;
  },
  run(v){org=null;return search(v)},
  show(){if(!org&&last&&!/^#records=/.test(location.hash)&&out.children.length)setHash(share(last))}
});
{const i=V.records.el.querySelector('.tool-form input');i.maxLength=120;i.enterKeyHint='search'}
addEventListener('hashchange',fromHash);fromHash();

/* Official portals only. A directory, not a search of ours. */
const US=[
['Alabama','County appraisal and assessment records','https://www.revenue.alabama.gov/property-tax/county-offices-appraisal-assessment-records/'],
['Alaska','Recorder’s Office, statewide','https://dnr.alaska.gov/ssd/recoff/Index'],['Alaska','State Assessor, tax jurisdictions','https://www.commerce.alaska.gov/web/dcra/OfficeoftheStateAssessor/TaxJurisdictions.aspx'],
['Arizona','Department of Revenue, property tax','https://azdor.gov/business/property-tax'],
['Arkansas','County officials, Assessment Coordination Division','https://www.dfa.arkansas.gov/office/arkansas-assessment-coordination-division/county-officials/'],
['California','County assessors, clerks and tax collectors','https://www.boe.ca.gov/proptaxes/countycontacts.htm'],
['Colorado','County assessors, Division of Property Taxation','https://dpt.colorado.gov/localities'],
['Connecticut','Statewide parcel and assessment data','https://portal.ct.gov/datapolicy/gis-office/parcels-and-cama?language=en_US'],
['Delaware','New Castle County assessment','https://www.newcastlede.gov/181/Assessment'],['Delaware','Kent County property records','https://www.kentcountyde.gov/Residents/Deeds-and-Property-Records/Search-Property-Records-in-Kent-County'],['Delaware','Sussex County property search','https://property.sussexcountyde.gov/PT/forms/htmlframe.aspx?mode=content%2Fhome.htm'],
['District of Columbia','Real property tax database','https://otr.cfo.dc.gov/page/real-property-tax-database-search'],['District of Columbia','Recorder of Deeds','https://otr.cfo.dc.gov/page/recorder-deeds'],
['Florida','County property appraisers','https://floridarevenue.com/property/Pages/LocalOfficials.aspx'],
['Georgia','Property records online, by county','https://dor.georgia.gov/property-records-online'],
['Hawaii','Bureau of Conveyances, statewide','https://dlnr.hawaii.gov/boc/resources/'],
['Idaho','Counties and property tax','https://tax.idaho.gov/taxes/property/counties/'],
['Illinois','Department of Revenue, local property tax','https://tax.illinois.gov/localgovernments/property.html'],
['Indiana','Assessment search, statewide','https://assessment.dlgf.in.gov/'],
['Iowa','Iowa Land Records, run by county recorders','https://iowalandrecords.org/resources/search/'],['Iowa','Department of Revenue, property tax overview','https://revenue.iowa.gov/taxes/tax-guidance/property-tax/iowa-property-tax-overview'],
['Kansas','Property data by county','https://www.ksrevenue.gov/pvdmap.html'],
['Kentucky','Property Valuation Administrators directory (PDF)','https://revenue.ky.gov/Property/Documents/PVA%20Directory%202022-2026%201-18-24.pdf'],
['Louisiana','Louisiana Tax Commission','https://latax.state.la.us/Default.aspx'],
['Maine','County registries of deeds','https://www.maine.gov/revenue/taxes/property-tax/transfer-tax/county-registries-of-deeds'],
['Maryland','Real property search, statewide','https://sdat.dat.maryland.gov/realproperty/pages/default.aspx'],
['Massachusetts','Registries of deeds, statewide','https://www.masslandrecords.com/'],
['Michigan','Registers of deeds by county','https://www.michigan.gov/taxes/collections/register-of-deeds'],
['Minnesota','Department of Revenue, property tax administrators','https://www.revenue.state.mn.us/property-tax-administrators'],
['Mississippi','County offices directory (PDF)','https://www.sos.ms.gov/sites/default/files/publications/County%20Offices%20and%20Directory_2026.pdf'],
['Missouri','State Tax Commission directories','https://stc.mo.gov/directories/'],
['Montana','Property search, statewide','https://svc.mt.gov/dor/oriondataportal/Public/PropertyMTGov/PropertySearch.aspx'],
['Nebraska','County assessors and parcel search','https://revenue.nebraska.gov/PAD/county-assessors-and-parcel-search'],
['Nevada','County assessors','https://dmv.nv.gov/assessor.htm'],
['New Hampshire','Department of Revenue, property valuation','https://www.revenue.nh.gov/mun-prop/property/revaluation-monitoring.htm'],
['New Jersey','Property tax list search, statewide','https://tre-dotnet.state.nj.us/TYTR_TLSPS/TaxListSearch.aspx'],
['New Mexico','County officials','https://www.tax.newmexico.gov/businesses/county-officials/'],
['New York','Municipal data portal','https://www.tax.ny.gov/pit/property/munidataportal.htm'],
['North Carolina','County assessors','https://www.ncdor.gov/taxes-forms/property-tax/property-tax-counties/north-carolina-county-assessors-list'],
['North Dakota','Locally assessed property','https://www.tax.nd.gov/local-government/state-board-equalization/locally-assessed-property'],
['Ohio','County auditors','https://agri.ohio.gov/divisions/weights-and-measures/county-auditor-information/county-auditors'],
['Oklahoma','Tax Commission, property (ad valorem) tax','https://oklahoma.gov/tax/ad-valorem.html'],
['Oregon','County assessors','https://www.oregon.gov/dor/programs/property/pages/county-contact.aspx'],
['Pennsylvania','County courthouses, State Archives','https://pa.gov/agencies/phmc/pa-state-archives/research-online/county-courthouses.html'],
['Rhode Island','Land records by city and town','https://www.ri.gov/towns/landtaxdata/'],
['South Carolina','Department of Revenue, local government services','https://dor.sc.gov/local-government-services'],
['South Dakota','County directors of equalization','https://dor.sd.gov/government/director-of-equalization/contact-county-directors-of-equalization/'],
['Tennessee','Property assessment data','https://www.comptroller.tn.gov/quick-links/tn-property-assessment-data.html'],
['Texas','County appraisal districts','https://comptroller.texas.gov/taxes/property-tax/county-directory/'],
['Utah','Parcel data by county','https://gis.utah.gov/data/cadastre/parcels'],
['Vermont','Parcel viewer, statewide','https://maps.vcgi.vermont.gov/ParcelViewer/'],
['Virginia','Circuit court land records access','https://www.vacourts.gov/online/sra/home'],
['Washington','County contacts, property tax','https://propertytax.dor.wa.gov/county-contacts'],
['West Virginia','Real estate assessment search, statewide','https://www.mapwv.gov/assessment/'],
['Wisconsin','Assessor list (PDF)','https://www.revenue.wi.gov/dor%20publications/assrlist.pdf'],
['Wyoming','County assessors','https://wyo-prop-div.wyo.gov/contacts/assessor-contacts']];
const WORLD=[
['Australia, New South Wales','NSW Land Registry Services','https://www.nswlrs.com.au/services/record-searches/'],['Australia, Tasmania','Land Titles Register','https://www.service.tas.gov.au/services/housing-and-property/owning-or-leasing-land/search-the-land-titles-register/'],['Australia, Victoria','LANDATA title search','https://www.landata.online/title-search/'],
['Canada, Alberta','Land Titles','https://www.alberta.ca/land-titles'],['Canada, British Columbia','Land Title and Survey Authority','https://ltsa.ca/property-owners/about-land-records/property-information-resources/'],['Canada, Ontario','Land property records','https://www.ontario.ca/page/search-land-property-records'],['Canada, Quebec','Land Register of Québec','https://mern.gouv.qc.ca/english/land/register/register-consultation-procedure.jsp'],
['England and Wales','HM Land Registry, search the register','https://www.gov.uk/get-information-about-property-and-land/search-the-register'],['European Union','Land registers in every EU country','https://e-justice.europa.eu/109/EN/land_registers_in_eu_countries?FRANCE=&member=1'],
['Finland','National Land Survey','https://www.maanmittauslaitos.fi/en/land-information-system'],['France','Land plans (cadastre)','https://www.cadastre.gouv.fr/scpc/accueil.do'],['Hong Kong','Land Registry, search of land records','https://www.landreg.gov.hk/en/services/services_b.htm'],['Ireland','Tailte Éireann land register','https://www.landdirect.ie/'],
['Netherlands','Kadaster property information','https://www.kadaster.nl/producten/woning/eigendomsinformatie'],['New Zealand','Land Record Search','https://www.linz.govt.nz/products-services/land-records/about-land-record-search'],['Norway','Kartverket, property','https://www.kartverket.no/en/property'],['Poland','Land and mortgage registers','https://ekw.ms.gov.pl/'],
['Scotland','ScotLIS, Registers of Scotland','https://scotlis.ros.gov.uk/'],['Singapore','Land titles search','https://www.sla.gov.sg/regulatory/property-ownership/land-titles-search/'],['South Africa','Deeds Registration','https://www.deeds.gov.za/'],['Spain','Land registry (Registradores)','https://sede.registradores.org/site/propiedad?lang=es_ES'],['Sweden','Lantmäteriet property information','https://www.lantmateriet.se/en/real-property/property-information/'],['United Arab Emirates, Dubai','Title deed verification','https://dubailand.gov.ae/en/eservices/title-deed-verification-overview/title-deed-verification/']];
const EU='austria,belgium,bulgaria,croatia,cyprus,czechia,czech republic,denmark,estonia,finland,france,germany,greece,hungary,ireland,italy,latvia,lithuania,luxembourg,malta,netherlands,poland,portugal,romania,slovakia,slovenia,spain,sweden'.split(',');
const CODES=Object.fromEntries('al Alabama,ak Alaska,az Arizona,ar Arkansas,ca California,co Colorado,ct Connecticut,de Delaware,dc District of Columbia,fl Florida,ga Georgia,hi Hawaii,id Idaho,il Illinois,in Indiana,ia Iowa,ks Kansas,ky Kentucky,la Louisiana,me Maine,md Maryland,ma Massachusetts,mi Michigan,mn Minnesota,ms Mississippi,mo Missouri,mt Montana,ne Nebraska,nv Nevada,nh New Hampshire,nj New Jersey,nm New Mexico,ny New York,nc North Carolina,nd North Dakota,oh Ohio,ok Oklahoma,or Oregon,pa Pennsylvania,ri Rhode Island,sc South Carolina,sd South Dakota,tn Tennessee,tx Texas,ut Utah,vt Vermont,va Virginia,wa Washington,wv West Virginia,wi Wisconsin,wy Wyoming'.split(',').map(s=>[s.slice(0,2),s.slice(3)]));
let propRun,propOut;
tool({
  id:'property',name:'Property registers',group:'OSINT',about:'Find the official land or property register for a state or country.',ask:'State or country',examples:['Texas','Scotland'],button:'Find',empty:true,takes:[],kinds:[],icon:'M3 11l9-7 9 7M6 9v11h12V9M10 20v-6h4v6',
  verbs:'property (?:records|registers?)(?: for| in| of)?',
  async run(v,{paint}){
    const key=fold(v),all=/^(us|usa|united states|united states of america|america)$/.test(key),q=fold(CODES[key]||v),hit=x=>(' '+fold(x[0]+' '+x[1])).includes(' '+q);
    const a=all?US:US.filter(hit),b=all?[]:/^(uk|united kingdom|great britain|britain)$/.test(key)?WORLD.filter(x=>/^(England|Scotland)/.test(x[0])):WORLD.filter(x=>hit(x)||(x[0]==='European Union'&&EU.includes(key))),n=a.length+b.length;
    if(!n)throw Error('No register is listed for that place. Enter a US state or a country, not a city.');
    const draw=l=>h('ul',{className:'records-dir'},l.map(([p,s,u])=>h('li',{},kit.link(p,u),txt('small',s))));
    paint(txt('p','Each link opens the official site. Some charge, need an account or limit what you may do with the records.','dim'),a.length>0&&kit.card('United States',draw(a)),b.length>0&&kit.card('Other places',draw(b)));return plur(n,'official register');
  },
  build(x){propRun=x.run;propOut=x.out},show(){if(!propOut.children.length)propRun('').catch(()=>{})}
});
})();
