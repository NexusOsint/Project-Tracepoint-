/* Public records, server side. Fixed official hosts only; the visitor supplies search words and record numbers, never a URL.
   Every answer is rebuilt from a short list of fields, so street addresses, birth dates, phone numbers and the names of
   officers, parties, lawyers, judges and treasurers are never passed on. */
const recordsUA={'user-agent':'Tracepoint'};
class RecordsFail extends Error{constructor(why,say){super(say);this.why=why}}
/* One request to a fixed official address. A redirect is followed only within the same host, and reading stops at max bytes. */
async function recordsGet(url,o={}){
  const{as='json',ttl=900,max=4e6,...init}=o,host=new URL(url).hostname,signal=AbortSignal.timeout(8000);let r;
  try{
    for(let hop=0;;hop++){
      r=await fetch(url,{...init,headers:{...recordsUA,accept:as==='json'?'application/json':'*/*',...init.headers},redirect:'manual',signal,...(init.method==='POST'?{}:{cf:{cacheTtlByStatus:{'200-299':ttl,'400-599':0},cacheEverything:true}})});
      if(r.status<300||r.status>399)break;r.body?.cancel?.();
      let to;try{to=new URL(r.headers.get('location'),url)}catch{}
      if(hop>1||!to||to.protocol!=='https:'||to.hostname!==host||init.method==='POST')throw new RecordsFail('down','has moved its data to another address');url=to.href}
  }catch(e){if(e instanceof RecordsFail)throw e;throw new RecordsFail(e?.name==='TimeoutError'?'slow':'down',e?.name==='TimeoutError'?'took too long to answer':'did not answer')}
  if(!r.ok){r.body?.cancel?.();
    if(r.status===404)return null;
    if(r.status===429)throw new RecordsFail('busy','is limiting requests right now. Try again in a few minutes');
    if(r.status===401)throw new RecordsFail('refused','refused the request. The key may be wrong or expired');
    if(r.status===403)throw new RecordsFail('refused','refused the request');
    throw new RecordsFail('down',`answered with an error (${r.status})`)}
  try{
    const td=new TextDecoder();let t='',n=0;if(r.body)for(const rd=r.body.getReader();;){const{done,value}=await rd.read();if(done)break;n+=value.byteLength;if(n>max){rd.cancel().catch(()=>{});throw new RecordsFail('down','sent more data than this page can handle')}t+=td.decode(value,{stream:true})}
    t+=td.decode();return as==='json'?JSON.parse(t):t
  }catch(e){if(e instanceof RecordsFail)throw e;throw new RecordsFail(e?.name==='TimeoutError'?'slow':'down',e?.name==='TimeoutError'?'took too long to answer':'sent an answer that could not be read')}
}
const recordsText=(v,n=300)=>{v=String(v??'').replace(/\s+/g,' ').trim();return v.length>n?v.slice(0,n-1)+'…':v};
const recordsDay=v=>{const m=String(v||'').match(/^\d{4}-\d\d-\d\d/);return m?m[0]:''};
const recordsQuote=q=>'"'+q.replace(/["\\]/g,' ').replace(/\s+/g,' ').trim()+'"';
const recordsFacts=l=>l.filter(x=>x[1]!==undefined&&x[1]!==null&&x[1]!=='').map(([k,v])=>[k,recordsText(v)]);
const recordsMoney=(n,c='USD')=>{n=+n;if(!Number.isFinite(n))return'';try{return n.toLocaleString('en-US',{style:'currency',currency:c,maximumFractionDigits:0})}catch{return n.toLocaleString('en-US')+' '+c}};
const recordsWords=s=>String(s||'').replace(/_/g,' ').toLowerCase().replace(/^./,c=>c.toUpperCase());
const RECORDS_SIZE=15;

/* ---------- GLEIF: legal entity identifiers ---------- */
const recordsGleif='https://api.gleif.org/api/v1/lei-records';
const RECORDS_UKRA=['RA000585','RA000586','RA000587'];   // Companies House: England and Wales, Northern Ireland, Scotland
function recordsLei(d){
  const a=d?.attributes,e=a?.entity;if(!a?.lei||!e?.legalName?.name||e.category==='SOLE_PROPRIETOR')return null;
  const reg=a.registration||{},ad=e.legalAddress||{},ids={lei:a.lei};
  if(RECORDS_UKRA.includes(e.registeredAt?.id)&&/^[A-Z0-9]{8}$/.test(e.registeredAs||''))ids.ch=e.registeredAs;
  return{src:'gleif',type:({FUND:'Fund',BRANCH:'Branch',RESIDENT_GOVERNMENT_ENTITY:'Government body',INTERNATIONAL_ORGANIZATION:'International organisation'})[e.category]||'Legal entity',
    title:recordsText(e.legalName.name),date:recordsDay(e.creationDate),dateIs:'Created',
    facts:recordsFacts([['LEI',a.lei],['Status',recordsWords(e.status)],['Jurisdiction',e.jurisdiction],['Registered in',[ad.city,ad.country].filter(Boolean).join(', ')],['National register number',e.registeredAs],['LEI registration',recordsWords(reg.status)],['Other names',(e.otherNames||[]).map(n=>n.name).slice(0,3).join('; ')]]),
    url:'https://search.gleif.org/#/record/'+encodeURIComponent(a.lei),org:{name:recordsText(e.legalName.name),ids}};
}
async function recordsSearchGleif(o){
  const p=new URLSearchParams({'page[size]':RECORDS_SIZE,'page[number]':o.page});
  if(o.reg)p.set('filter[entity.registeredAs]',o.reg);
  else if(/^[A-Z0-9]{18}\d\d$/i.test(o.q))p.set('filter[lei]',o.q.toUpperCase());
  else p.set('filter[entity.legalName]',o.q);
  if(o.country)p.set('filter[entity.legalAddress.country]',o.country);
  const d=await recordsGet(recordsGleif+'?'+p,{headers:{accept:'application/vnd.api+json'}});if(d&&!Array.isArray(d.data))throw new RecordsFail('down','sent an answer that could not be read');
  const l=(d?.data||[]).map(recordsLei).filter(Boolean),left=(d?.data||[]).filter(x=>x?.attributes?.entity?.category==='SOLE_PROPRIETOR').length;
  return{results:o.reg?l.filter(r=>r.org.ids.ch===o.reg):l,total:d?.meta?.pagination?.total!=null?d.meta.pagination.total-left:null,note:left?`${left} sole trader record${left===1?' was':'s were'} left out, because they name a private person.`:'',more:(d?.meta?.pagination?.lastPage||0)>o.page};
}
const RECORDS_WHY={NATURAL_PERSONS:'Controlled by private individuals, who are not named here',NO_KNOWN_PERSON:'No known controlling party',NON_CONSOLIDATING:'No parent that consolidates its accounts',NO_LEI:'The parent has no legal entity identifier',NON_PUBLIC:'Not public',BINDING_LEGAL_COMMITMENTS:'Not disclosed, legal commitments',LEGAL_OBSTACLES:'Not disclosed, legal obstacles',CONSENT_NOT_OBTAINED:'Not disclosed, no consent',DETRIMENT_NOT_EXCLUDED:'Not disclosed, possible detriment',DISCLOSURE_DETRIMENTAL:'Not disclosed, possible detriment'};
async function recordsOrgLei(lei){
  const u=recordsGleif+'/'+lei,h={headers:{accept:'application/vnd.api+json'}},rec=await recordsGet(u,h),me=recordsLei(rec?.data);
  if(!me)return null;const rel=rec.data.relationships||{},missed=[];
  const small=r=>r&&{name:r.title,ids:r.org.ids,facts:r.facts.slice(1,4),url:r.url};
  const parent=async k=>{const l=rel[k]?.links||{};if(!l.related&&!l['lei-record']&&!l['reporting-exception']&&!l['relationship-record'])return{none:'Nothing reported'};
    try{
      if(l['reporting-exception']){const x=await recordsGet(`${u}/${k}-reporting-exception`,h),why=x?.data?.attributes?.reason;return{none:RECORDS_WHY[why]||(why?recordsWords(why):'Not reported')}}
      return small(recordsLei((await recordsGet(`${u}/${k}`,h))?.data))||{none:'Nothing reported'}
    }catch{missed.push(k==='direct-parent'?'direct parent':'ultimate parent');return{none:'GLEIF did not answer for this part'}}};
  const kids=async()=>{if(!rel['direct-children'])return{list:[],total:0};try{const d=await recordsGet(u+'/direct-children?page[size]=25',h);const l=(d?.data||[]).map(recordsLei).filter(Boolean).map(small);return{list:l,total:d?.meta?.pagination?.total??l.length}}catch{missed.push('owned organisations');return{list:[],total:0}}};
  const[direct,ultimate,children]=await Promise.all([parent('direct-parent'),parent('ultimate-parent'),kids()]);
  return{record:me,direct,ultimate,children,missed};
}

/* ---------- SEC EDGAR ---------- */
/* People file with the SEC too, so only company form types are searched and personal filers are not opened. */
const RECORDS_FORMS=['10-K','10-Q','8-K','20-F','40-F','6-K','S-1','S-3','S-4','F-1','F-3','424B4','10-12B','DEF 14A','11-K'];
const recordsCik=c=>'https://www.sec.gov/edgar/browse/?CIK='+(+c);
async function recordsSearchSec(o){
  const t=(await recordsGet('https://www.sec.gov/files/company_tickers.json',{ttl:86400,as:'text'}))||'';
  if(!t.includes('"cik_str"'))throw new RecordsFail('down','sent an answer that could not be read');
  /* The file holds about 10,000 companies and the free plan allows about 10 ms, so only the entries around a hit are read. */
  const low=t.toLowerCase(),words=o.q.toLowerCase().split(/\s+/),seen=new Map(),num=/^\d{1,10}$/.test(o.q)?+o.q:0,esc=words.map(w=>JSON.stringify(w).slice(1,-1)).sort((a,b)=>b.length-a.length);
  /* Scan for the rarest word typed */
  const often=w=>{let n=0;for(let i=0;n<500&&(i=low.indexOf(w,i))>=0;i+=w.length)n++;return n};let key=esc[0],least=1e9;for(const w of esc.slice(0,5)){const n=often(w);if(n<least){least=n;key=w}if(n<50)break}
  let cut=false;
  for(let i=0;(i=low.indexOf(key,i))>=0;){
    let a=low.lastIndexOf('{',i);const b=low.indexOf('}',i);if(b<0)break;if(low.lastIndexOf('}',i)>a||a<1)a=low.indexOf('{',i);if(a<0||a>b)break;i=b;const seg=low.slice(a,b+1);if(!esc.every(w=>seg.includes(w)))continue;
    if(seen.size>=150){cut=true;break}let x;try{x=JSON.parse(t.slice(a,b+1))}catch{continue}
    const n=String(x.title||'').toLowerCase();if(!(num&&+x.cik_str===num||String(x.ticker).toLowerCase()===o.q.toLowerCase()||words.every(w=>n.includes(w))))continue;
    const c=String(x.cik_str),y=seen.get(c);y?y.t.push(x.ticker):seen.set(c,{n:x.title,t:[x.ticker]});
  }
  const q=o.q.toLowerCase(),l=[...seen].sort(([,a],[,b])=>b.n.toLowerCase().startsWith(q)-a.n.toLowerCase().startsWith(q)||a.n.length-b.n.length);
  return{total:l.length,atLeast:cut,more:l.length>o.page*RECORDS_SIZE,results:l.slice((o.page-1)*RECORDS_SIZE,o.page*RECORDS_SIZE).map(([cik,x])=>({src:'sec',type:'US listed company',title:recordsText(x.n),date:'',facts:recordsFacts([['SEC number (CIK)',cik],['Ticker',x.t.slice(0,5).join(', ')]]),url:recordsCik(cik),org:{name:recordsText(x.n),ids:{cik}}}))};
}
async function recordsSearchFilings(o){
  const p=new URLSearchParams({q:/["]/.test(o.q)?o.q:recordsQuote(o.q),forms:o.type&&RECORDS_FORMS.includes(o.type)?o.type:RECORDS_FORMS.join(','),from:(o.page-1)*RECORDS_SIZE});
  if(o.from||o.to){p.set('dateRange','custom');p.set('startdt',o.from||'2001-01-01');p.set('enddt',o.to||new Date().toISOString().slice(0,10))}
  const d=await recordsGet('https://efts.sec.gov/LATEST/search-index?'+p);
  if(!d?.hits?.hits)throw new RecordsFail('down','sent an answer that could not be read');
  const total=d.hits.total?.value??null,out=d.hits.hits.slice(0,RECORDS_SIZE).map(h=>{
    const s=h._source||{},[adsh,file]=String(h._id||'').split(':'),who=String(s.display_names?.[0]||'').match(/^(.*?)\s*(?:\(([^()]*)\)\s*)?\(CIK (\d+)\)\s*$/),cik=+(who?.[3]||s.ciks?.[0]);
    if(!/^\d{10}-\d\d-\d{6}$/.test(adsh)||!cik)return null;const name=recordsText(who?.[1]||'SEC filer '+cik);
    return{src:'filings',type:recordsText(s.form||s.root_forms?.[0]||'Filing',20),title:name,date:recordsDay(s.file_date),dateIs:'Filed',
      facts:recordsFacts([['Document',s.file_description||s.file_type],['Period ending',recordsDay(s.period_ending)],['SEC number (CIK)',cik],['Ticker',who?.[2]],['Accession number',adsh]]),
      url:`https://www.sec.gov/Archives/edgar/data/${cik}/${adsh.replace(/-/g,'')}/${encodeURIComponent(file||'')}`,org:{name,ids:{cik:String(cik)}}}}).filter(Boolean);
  return{total,atLeast:d.hits.total?.relation==='gte',more:total>o.page*RECORDS_SIZE&&o.page<20,results:out};
}
async function recordsOrgCik(cik){
  const d=await recordsGet(`https://data.sec.gov/submissions/CIK${cik.padStart(10,'0')}.json`,{ttl:3600});if(!d)return null;
  if(!d.name)throw new RecordsFail('down','sent an answer that could not be read');
  if(!d.sic&&!d.tickers?.length&&!/^(operating|investment)$/.test(d.entityType||''))throw new RecordsFail('person','lists this filer as a person or does not say it is a company, so it is not shown');
  const f=d.filings?.recent||{},list=[];
  for(let i=0;i<(f.form||[]).length&&list.length<25;i++){
    if(/^(3|4|5|144)(\/A)?$|^SC(HEDULE)? 13/.test(f.form[i]))continue;const a=f.accessionNumber[i];if(!/^\d{10}-\d\d-\d{6}$/.test(a))continue;
    list.push({src:'filings',type:recordsText(f.form[i],20),title:recordsText(f.primaryDocDescription?.[i]||f.form[i]),date:recordsDay(f.filingDate[i]),dateIs:'Filed',facts:recordsFacts([['Period ending',recordsDay(f.reportDate?.[i])]]),url:`https://www.sec.gov/Archives/edgar/data/${+cik}/${a.replace(/-/g,'')}/${encodeURIComponent(f.primaryDocument?.[i]||'')}`});
  }
  let site='';try{const w=new URL(/^https?:/i.test(d.website)?d.website:'https://'+d.website);if(d.website&&/\.[a-z]{2,}$/i.test(w.hostname))site=w.hostname.replace(/^www\./,'')}catch{}
  const ids={cik:String(+cik)};if(/^[A-Z0-9]{18}\d\d$/.test(d.lei||''))ids.lei=d.lei;
  return{record:{src:'sec',type:'US SEC filer',title:recordsText(d.name),date:'',facts:recordsFacts([['SEC number (CIK)',+cik],['Ticker',(d.tickers||[]).slice(0,5).join(', ')],['Exchange',[...new Set(d.exchanges||[])].filter(Boolean).join(', ')],['Industry',d.sicDescription],['Incorporated in',d.stateOfIncorporationDescription||d.stateOfIncorporation],['Former names',(d.formerNames||[]).map(x=>x.name).slice(0,4).join('; ')]]),url:recordsCik(cik),org:{name:recordsText(d.name),ids}},filings:list,site};
}

/* ---------- USAspending ---------- */
/* Loans are left out: many went to sole traders and are listed under a person's own name. */
const RECORDS_AWARDS={contracts:['A','B','C','D'],vehicles:['IDV_A','IDV_B','IDV_B_A','IDV_B_B','IDV_B_C','IDV_C','IDV_D','IDV_E'],grants:['02','03','04','05']};
async function recordsSearchAwards(o){
  const kind=Object.hasOwn(RECORDS_AWARDS,o.type)?o.type:'contracts',amt='Award Amount',when='Start Date';
  const body={subawards:false,limit:RECORDS_SIZE,page:o.page,sort:amt,order:'desc',filters:{recipient_search_text:[o.uei||o.q],award_type_codes:RECORDS_AWARDS[kind],time_period:[{start_date:o.from&&o.from>'2007-10-01'?o.from:'2007-10-01',end_date:o.to||new Date().toISOString().slice(0,10)}]},fields:['Award ID','Recipient Name','Recipient UEI',amt,when,'Description','Awarding Agency','Awarding Sub Agency','generated_internal_id']};
  const d=await recordsGet('https://api.usaspending.gov/api/v2/search/spending_by_award/',{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'}});
  if(!Array.isArray(d?.results))throw new RecordsFail('down','sent an answer that could not be read');
  return{total:null,more:!!d.page_metadata?.hasNext,results:d.results.map(r=>{
    const name=recordsText(r['Recipient Name']),uei=/^[A-Z0-9]{12}$/.test(r['Recipient UEI']||'')?r['Recipient UEI']:'';
    if(!name||/REDACTED|MULTIPLE RECIPIENTS|^INDIVIDUAL/i.test(name)||(o.uei&&uei!==o.uei))return null;
    return{src:'awards',type:({contracts:'Contract',vehicles:'Contract vehicle',grants:'Grant'})[kind],title:name,date:recordsDay(r[when]),dateIs:'Started',agency:recordsText(r['Awarding Agency']),
      facts:recordsFacts([['Amount',recordsMoney(r[amt])],['Agency',[r['Awarding Agency'],r['Awarding Sub Agency']].filter((x,i,a)=>x&&a.indexOf(x)===i).join(', ')],['For',recordsText(r.Description,220)],['Award number',r['Award ID']],['Recipient number (UEI)',uei]]),
      url:r.generated_internal_id?'https://www.usaspending.gov/award/'+encodeURIComponent(r.generated_internal_id):'https://www.usaspending.gov/search',org:{name,ids:uei?{uei}:{}}}}).filter(Boolean)};
}

/* ---------- Federal Register ---------- */
async function recordsSearchFedreg(o){
  const p=new URLSearchParams({per_page:RECORDS_SIZE,page:o.page,order:'relevance','conditions[term]':/["]/.test(o.q)?o.q:recordsQuote(o.q)});
  for(const f of['title','type','document_number','publication_date','abstract','html_url','agencies','docket_ids'])p.append('fields[]',f);
  if(['RULE','PRORULE','NOTICE','PRESDOCU'].includes(o.type))p.append('conditions[type][]',o.type);
  if(o.from)p.set('conditions[publication_date][gte]',o.from);if(o.to)p.set('conditions[publication_date][lte]',o.to);
  const d=await recordsGet('https://www.federalregister.gov/api/v1/documents.json?'+p);if(!d||typeof d.count!=='number')throw new RecordsFail('down','sent an answer that could not be read');
  return{total:d.count,atLeast:d.count>=10000,more:(d.total_pages||0)>o.page,results:(d.results||[]).map(r=>({src:'fedreg',type:recordsText(r.type,40),title:recordsText(r.title),date:recordsDay(r.publication_date),dateIs:'Published',
    facts:recordsFacts([['Agency',(r.agencies||[]).map(a=>a.name||a.raw_name).filter(Boolean).slice(0,3).join('; ')],['Summary',recordsText(r.abstract,260)],['Docket',(r.docket_ids||[]).slice(0,3).join('; ')],['Document number',r.document_number]]),url:/^https:\/\/www\.federalregister\.gov\//.test(r.html_url||'')?r.html_url:'https://www.federalregister.gov/d/'+encodeURIComponent(r.document_number)}))};
}

/* ---------- TED: European public tenders ---------- */
const RECORDS_ISO3={AT:'AUT',BE:'BEL',BG:'BGR',HR:'HRV',CY:'CYP',CZ:'CZE',DK:'DNK',EE:'EST',FI:'FIN',FR:'FRA',DE:'DEU',GR:'GRC',HU:'HUN',IE:'IRL',IT:'ITA',LV:'LVA',LT:'LTU',LU:'LUX',MT:'MLT',NL:'NLD',PL:'POL',PT:'PRT',RO:'ROU',SK:'SVK',SI:'SVN',ES:'ESP',SE:'SWE',NO:'NOR',IS:'ISL',LI:'LIE',CH:'CHE',GB:'GBR'};
/* TED answers are text, a list, or an object keyed by language */
const recordsPick=v=>v==null?'':typeof v!=='object'?String(v):Array.isArray(v)?[...new Set(v.map(recordsPick))].filter(Boolean).slice(0,3).join('; '):recordsPick(v.eng??v.ENG??v.mul??Object.values(v)[0]);
async function recordsSearchTed(o){
  /* ~ needs every word to match. AND, OR, NOT and IN are commands there, so they are left out. */
  const all=o.q.toLowerCase().match(/[\p{L}\p{N}]+/gu),w=all.filter(x=>!/^(and|or|not|in)$/.test(x));if(!w.length)return{results:[],total:0};
  const q=w.length>1?`(${w.join(' ')})`:w[0],day=s=>s.replace(/-/g,''),parts=[`(buyer-name~${q} OR winner-name~${q} OR notice-title~${q})`];
  if(o.from)parts.push('publication-date>='+day(o.from));if(o.to)parts.push('publication-date<='+day(o.to));
  if(o.country)parts.push('buyer-country='+RECORDS_ISO3[o.country]);
  const d=await recordsGet('https://api.ted.europa.eu/v3/notices/search',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query:parts.join(' AND ')+' SORT BY publication-date DESC',fields:['publication-number','notice-title','buyer-name','buyer-country','publication-date','notice-type','winner-name','total-value','total-value-cur'],page:o.page,limit:RECORDS_SIZE,scope:'ALL',paginationMode:'PAGE_NUMBER',checkQuerySyntax:false})});
  if(!Array.isArray(d?.notices))throw new RecordsFail('down','sent an answer that could not be read');
  return{total:d.totalNoticeCount??null,more:(d.totalNoticeCount||0)>o.page*RECORDS_SIZE,results:d.notices.map(n=>{const id=recordsPick(n['publication-number']);if(!/^\d+-\d{4}$/.test(id))return null;
    const win=recordsPick(n['winner-name']),cur=recordsPick(n['total-value-cur']).slice(0,3);
    return{src:'ted',type:win?'Contract award':'Tender notice',title:recordsText(recordsPick(n['notice-title'])||'Notice '+id),date:recordsDay(recordsPick(n['publication-date'])),dateIs:'Published',
      facts:recordsFacts([['Buyer',recordsPick(n['buyer-name'])],['Winner',win],['Country',recordsPick(n['buyer-country'])],['Total value',n['total-value']!=null?recordsMoney(recordsPick(n['total-value']),/^[A-Z]{3}$/.test(cur)?cur:'EUR'):''],['Notice type',recordsPick(n['notice-type'])],['Notice number',id]]),url:'https://ted.europa.eu/en/notice/-/detail/'+id}}).filter(Boolean)};
}

/* ---------- Courts ---------- */
const recordsXml=s=>String(s||'').replace(/<!\[CDATA\[|\]\]>/g,'').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#(?:39|x27);|&apos;/g,"'").replace(/&amp;/g,'&');
async function recordsSearchUkcourt(o){
  const p=new URLSearchParams({query:recordsQuote(o.q),order:'-date',page:o.page,per_page:10});
  const t=await recordsGet('https://caselaw.nationalarchives.gov.uk/atom.xml?'+p,{as:'text',headers:{accept:'application/atom+xml'}});
  if(!/<feed[\s>]/.test(t||''))throw new RecordsFail('down','sent an answer that could not be read');
  const one=(e,re)=>recordsXml((e.match(re)||[])[1]);
  return{total:null,more:/<link[^>]+rel="next"/.test(t),results:t.split(/<entry[\s>]/).slice(1).map(e=>{
    const links=[...e.matchAll(/<link\b[^>]*>/g)].map(m=>m[0]),alt=links.find(l=>/rel="alternate"/.test(l)&&!/type="application/.test(l))||links.find(l=>!/rel=/.test(l))||'',url=(alt.match(/href="([^"]+)"/)||[])[1]||'';
    if(!/^https:\/\/caselaw\.nationalarchives\.gov\.uk\/[\w/.-]+$/.test(url))return null;
    return{src:'ukcourt',type:'UK judgment',title:recordsText(one(e,/<title[^>]*>([\s\S]*?)<\/title>/)),date:recordsDay(one(e,/<published>([\s\S]*?)<\/published>/)),dateIs:'Judgment date',facts:recordsFacts([['Court',one(e,/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/)],['Citation',one(e,/<tna:identifier[^>]*type="ukncn"[^>]*>([\s\S]*?)<\/tna:identifier>/)]]),url}}).filter(Boolean)};
}

/* ---------- UK Companies House ---------- */
const recordsCh='https://api.company-information.service.gov.uk',recordsChPage=n=>'https://find-and-update.company-information.service.gov.uk/company/'+encodeURIComponent(n);
const recordsChGet=(path,env)=>{if(!env.COMPANIES_HOUSE_KEY)throw new RecordsFail('key','COMPANIES_HOUSE_KEY');return recordsGet(recordsCh+path,{headers:{authorization:'Basic '+btoa(env.COMPANIES_HOUSE_KEY+':')}})};
/* Only the town is kept: a small company's registered office can be someone's home. */
const recordsChRow=c=>({src:'ch',type:'UK company',title:recordsText(c.title||c.company_name),date:recordsDay(c.date_of_creation),dateIs:'Created',facts:recordsFacts([['Company number',c.company_number],['Status',recordsWords((c.company_status||'').replace(/-/g,' '))],['Kind',String(c.company_type||c.type||'').toUpperCase()==='LTD'?'Private limited company':recordsWords(String(c.company_type||c.type||'').replace(/-/g,' '))],['Dissolved',recordsDay(c.date_of_cessation)],['Town',(c.address||c.registered_office_address||{}).locality],['Industry codes',(c.sic_codes||[]).join(', ')]]),url:recordsChPage(c.company_number),org:{name:recordsText(c.title||c.company_name),ids:{ch:c.company_number}}});
async function recordsSearchCh(o,env){
  const d=await recordsChGet('/search/companies?'+new URLSearchParams({q:o.q,items_per_page:RECORDS_SIZE,start_index:(o.page-1)*RECORDS_SIZE}),env);
  if(!Array.isArray(d?.items))throw new RecordsFail('down','sent an answer that could not be read');
  return{total:d.total_results??null,more:(d.total_results||0)>o.page*RECORDS_SIZE,results:d.items.filter(c=>c.company_number).map(recordsChRow)};
}
async function recordsOrgCh(n,env){
  const c=await recordsChGet('/company/'+n,env);if(!c?.company_number)return null;const missed=[];
  const[f,p]=await Promise.all([recordsChGet(`/company/${n}/filing-history?items_per_page=20`,env).catch(()=>{missed.push('filing history');return null}),recordsChGet(`/company/${n}/persons-with-significant-control?items_per_page=50`,env).catch(()=>{missed.push('owners');return null})]);
  const own=(p?.items||[]).filter(x=>!x.ceased_on),org=own.filter(x=>/^(corporate-entity|legal-person)/.test(x.kind||''));
  return{record:recordsChRow(c),missed,filings:(f?.items||[]).map(x=>({src:'ch',type:recordsWords((x.category||'Filing').replace(/-/g,' ')),title:recordsWords(String(x.description||x.type||'Filing').replace(/-/g,' ')),date:recordsDay(x.date),dateIs:'Filed',facts:[],url:recordsChPage(n)+'/filing-history'})),
    owners:org.map(x=>({name:recordsText(x.name),number:recordsText(x.identification?.registration_number,30),where:recordsText(x.identification?.place_registered||x.identification?.country_registered,60),ids:/^[A-Z0-9]{8}$/i.test(x.identification?.registration_number||'')&&/companies house|england|wales|scotland|united kingdom|\buk\b/i.test((x.identification?.place_registered||'')+' '+(x.identification?.country_registered||''))?{ch:x.identification.registration_number.toUpperCase()}:{}})),hiddenOwners:own.length-org.length};
}

/* ---------- US Consolidated Screening List: sanctions and export lists from Treasury, Commerce and State ---------- */
/* OFAC's own file is about 5 MB and names people with their birth dates, too much to read here on every search. This
   official service searches it for us. Only entries marked as an entity or vessel are kept, never people or unmarked entries. */
async function recordsSearchCsl(o,env){
  if(!env.TRADE_GOV_KEY)throw new RecordsFail('key','TRADE_GOV_KEY');
  const d=await recordsGet('https://data.trade.gov/consolidated_screening_list/v1/search?'+new URLSearchParams({name:o.q,types:'Entity,Vessel',size:RECORDS_SIZE,offset:(o.page-1)*RECORDS_SIZE}),{ttl:3600,headers:{'subscription-key':env.TRADE_GOV_KEY}});
  if(!Array.isArray(d?.results))throw new RecordsFail('down','sent an answer that could not be read');
  return{total:d.total??null,more:(d.total||0)>o.page*RECORDS_SIZE,note:'Entries for people, or that do not say what they are, are left out here.',results:d.results.filter(r=>/^(entity|vessel)$/i.test(r.type||'')).map(r=>{
    const ship=/vessel/i.test(r.type),web=[r.source_information_url,r.source_list_url].find(u=>/^https:\/\/([\w-]+\.)*(gov|mil)\//.test(u||''));
    return{src:'csl',type:ship?'Listed vessel':'Listed organisation',title:recordsText(r.name),date:recordsDay(r.start_date),dateIs:'Listed',facts:recordsFacts([['List',r.source],['Programme',(r.programs||[]).join(', ')],['Other names',(r.alt_names||[]).slice(0,4).join('; ')],['Flag',ship?r.vessel_flag:'']]),url:web||'https://sanctionssearch.ofac.treas.gov/',org:ship?undefined:{name:recordsText(r.name),ids:{}}}})};
}

/* ---------- FEC committees ---------- */
async function recordsSearchFec(o,env){
  if(!env.DATA_GOV_KEY)throw new RecordsFail('key','DATA_GOV_KEY');
  const d=await recordsGet('https://api.open.fec.gov/v1/committees/?'+new URLSearchParams({q:o.q,per_page:RECORDS_SIZE,page:o.page}),{ttl:3600,headers:{'x-api-key':env.DATA_GOV_KEY}});
  if(!Array.isArray(d?.results))throw new RecordsFail('down','sent an answer that could not be read');
  return{total:d.pagination?.count??null,more:(d.pagination?.pages||0)>o.page,results:d.results.filter(c=>/^C\d{8}$/.test(c.committee_id||'')).map(c=>({src:'fec',type:'Political committee',title:recordsText(c.name),date:recordsDay(c.first_file_date),dateIs:'First filed',facts:recordsFacts([['Committee type',c.committee_type_full],['Role',c.designation_full],['Organisation type',c.organization_type_full],['Party',c.party_full],['State',c.state],['Last filed',recordsDay(c.last_file_date)],['Committee number',c.committee_id]]),url:`https://www.fec.gov/data/committee/${c.committee_id}/`}))};
}

/* ---------- routes ---------- */
const RECORDS_SEARCH={gleif:recordsSearchGleif,sec:recordsSearchSec,filings:recordsSearchFilings,awards:recordsSearchAwards,fedreg:recordsSearchFedreg,ted:recordsSearchTed,ukcourt:recordsSearchUkcourt,csl:recordsSearchCsl,ch:recordsSearchCh,fec:recordsSearchFec};
const RECORDS_ORG={lei:[/^[A-Z0-9]{18}\d\d$/,recordsOrgLei],cik:[/^\d{1,10}$/,recordsOrgCik],ch:[/^[A-Z0-9]{8}$/,recordsOrgCh]};
/* A finished answer is kept at the edge, so a repeat costs the source nothing and us almost no processing. Failures and missing keys are not kept. */
async function recordsAnswer(H,request,id,f){
  const store=globalThis.caches?.default,key=store&&request?new URL(request.url).origin+'/api/t/records-kept?'+new URLSearchParams(id):'';
  if(key)try{const hit=await store.match(key);if(hit)return new Response(hit.body,{headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}})}catch{}
  try{
    const d=await f();if(!d)return H.json({state:'none'},404);const b={state:'ok',...d};
    if(key&&!d.missed?.length)try{await store.put(key,new Response(JSON.stringify(b),{headers:{'content-type':'application/json','cache-control':'public, max-age=3600'}}))}catch{}
    return H.json(b)
  }catch(e){if(e instanceof RecordsFail)return e.why==='key'?H.json({state:'key'}):H.json({state:'err',why:e.why,error:e.message},502);return H.json({state:'err',why:'down',error:'sent an answer that could not be read'},502)}
}
function recordsSearch(P,env,request,H){
  const s=k=>(P.get(k)||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim(),src=s('src'),day=k=>{const v=s(k);return v?/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().startsWith(v)?v:null:''},bad=m=>H.json({state:'err',error:m},400);
  const o={q:s('q').replace(/\s+/g,' '),from:day('from'),to:day('to'),country:s('country').toUpperCase(),type:s('type'),page:+(s('page')||1),uei:s('uei').toUpperCase(),reg:s('reg').toUpperCase()};
  if(!Object.hasOwn(RECORDS_SEARCH,src))return bad('unknown source');
  if(!o.reg&&(o.q.length<2||o.q.length>120||!/[\p{L}\p{N}]/u.test(o.q)))return bad('needs 2 to 120 characters');
  if(o.from===null||o.to===null||(o.from&&o.to&&o.from>o.to))return bad('needs valid dates');
  if(o.country&&!/^[A-Z]{2}$/.test(o.country)||src==='ted'&&o.country&&!Object.hasOwn(RECORDS_ISO3,o.country))return bad('does not cover that country');
  if(!Number.isInteger(o.page)||o.page<1||o.page>20||(o.reg&&!/^[A-Z0-9]{8}$/.test(o.reg))||(o.uei&&!/^[A-Z0-9]{12}$/.test(o.uei))||o.type.length>20)return bad('bad request');
  return recordsAnswer(H,request,{src,...o,q:o.q.toLowerCase()},()=>RECORDS_SEARCH[src](o,env));
}
function recordsOrg(P,env,request,H){
  const k=P.get('kind')||'',id=(P.get('id')||'').toUpperCase(),r=Object.hasOwn(RECORDS_ORG,k)&&RECORDS_ORG[k];
  if(!r||!r[0].test(id))return H.json({state:'err',error:'unknown record number'},400);
  return recordsAnswer(H,request,{org:k,id},()=>r[1](id,env));
}
export const routes={records:recordsSearch,'records-org':recordsOrg};
