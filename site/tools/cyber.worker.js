/* Server side of the Cyber threats tool. Fixed hosts only, every value checked.
   Large NVD answers are passed through without being read, so they cost almost no processor time.
   Optional secret: NVD_KEY (raises NVD's request limit). It is sent to NVD only and never returned. */
const UA='Tracepoint',CVE=/^CVE-(19|20)\d{2}-\d{4,8}$/,NVD='https://services.nvd.nist.gov/rest/json/cves/2.0?';
const get=(u,ttl,headers={})=>fetch(u,{headers:{'user-agent':UA,...headers},cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':ttl,'300-599':0}},signal:AbortSignal.timeout(8000)});
const ids=(P,max)=>{const l=(P.get('ids')||'').toUpperCase().split(',').filter(Boolean);return l.length&&l.length<=max&&l.every(x=>CVE.test(x))?[...new Set(l)].sort():null};
const pass=(r,ttl)=>new Response(r.body,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age='+ttl,'x-content-type-options':'nosniff'}});
const LIMIT=who=>({error:who+' is refusing requests for now because too many were made. Try again in a minute.',state:'limit'});
const fail=(H,r,who)=>{r.body?.cancel();return[403,429,503].includes(r.status)?H.json(LIMIT(who),429):H.json({error:who+' did not answer',state:'down'},502)};
const guard=(H,who,f)=>f().catch(x=>H.json({error:who+(x?.name==='TimeoutError'?' took too long':' did not answer'),state:'down'},502));

/* NVD. Three kinds of question, nothing else:
     ?ids=CVE-1,CVE-2                                 up to 80 flaws by number
     ?q=words&kind=count|new|crit&start=0             flaws whose text has these words. count: how many. new: from `start` on. crit: only those rated critical
     ?cpe=a:vendor:product&kind=kev|crit              flaws NVD files under a product. kev: only those on the CISA list
     ?cpe=a:vendor:product:version&kind=all|kev|crit  the same for one exact version, compared by NVD itself (cpeName)
   Answers are kept for 7 days in Cloudflare's cache. Under an hour old they are used as they are; older ones only when NVD does not answer, with the time in x-tp-kept.
   After a refusal NVD is left alone for as long as it asks, 30 seconds at least. */
const NAME='The US flaw database (NVD)',SIZE={count:1,new:2000,crit:2000,kev:2000,all:500},BIT="[a-z0-9._&!+~@/()',%\\\\-]";let rest=0;
const CPE=new RegExp(`^[aoh]:${BIT}{1,70}:${BIT}{1,90}(:(?:\\d|r2)${BIT}{0,40}(:(?:\\*|[a-z0-9_.-]{1,40})){0,8})?$`);
function question(P){   // the address to ask, or null when it is not one of the questions above
  if(P.has('ids')){const l=ids(P,80);return l&&NVD+'cveIds='+l.join(',')}
  const cpe=P.get('cpe'),q=(P.get('q')||'').trim().toLowerCase(),kind=P.get('kind')||'',start=P.get('start')||'0';let u;
  if(!Object.hasOwn(SIZE,kind)||!/^\d{1,6}$/.test(start))return null;
  if(cpe===null){if(kind==='kev'||kind==='all'||!/^[a-z0-9.][a-z0-9 .+#_\/&!'-]{1,59}$/.test(q))return null;u='keywordSearch='+encodeURIComponent(q)}
  else{
    const n=cpe.split(/(?<!\\):/).length;if(!CPE.test(cpe)||kind==='count'||kind==='new'||kind==='all'&&n<4)return null;
    u=n<4?'virtualMatchString='+encodeURIComponent('cpe:2.3:'+cpe):'cpeName='+encodeURIComponent('cpe:2.3:'+cpe+':*'.repeat(11-n))+'&isVulnerable';
  }
  return NVD+u+(kind==='crit'?'&cvssV3Severity=CRITICAL':kind==='kev'?'&hasKev':'')+`&noRejected&resultsPerPage=${SIZE[kind]}&startIndex=${start}`;
}
async function nvd(P,env,request,H){
  const u=question(P);if(!u)return H.json({error:P.has('ids')?'Enter a flaw number, such as CVE-2021-44228':'Enter a product name in plain letters and numbers'},400);
  const box=globalThis.caches?.default,key=new URL('/api/t/cyber_nvd?'+u.slice(NVD.length),request.url).href,had=box&&await box.match(key).catch(()=>null),at=+had?.headers.get('x-tp-at')||0;
  const kept=()=>{const r=pass(had,300);r.headers.set('x-tp-kept',new Date(at).toISOString());return r};
  if(had&&Date.now()-at<36e5)return pass(had,1800);
  if(Date.now()<rest)return had?kept():H.json(LIMIT(NAME),429);
  let r;try{r=await fetch(u,{headers:{'user-agent':UA,...(env.NVD_KEY?{apiKey:env.NVD_KEY}:{})},signal:AbortSignal.timeout(8000)})}catch(x){return had?kept():H.json({error:NAME+(x?.name==='TimeoutError'?' took too long':' did not answer'),state:'down'},502)}
  if([403,429,503].includes(r.status))rest=Date.now()+Math.min(300,Math.max(30,+r.headers.get('retry-after')||0))*1000;
  if(!r.ok){if(had){r.body?.cancel();return kept()}return r.status===404||r.status===400?(r.body?.cancel(),H.json({error:NAME+' does not know that product code',state:'unknown'},404)):fail(H,r,NAME)}
  if(!box)return pass(r,1800);
  await box.put(key,new Response(r.clone().body,{headers:{'content-type':'application/json','cache-control':'public, max-age=604800','x-tp-at':String(Date.now())}})).catch(()=>{});   // copied without being read here
  return pass(r,1800);
}
/* ?ids= up to 100; &series=1 with one id adds the last 30 days */
function epss(P,env,request,H){
  const l=ids(P,100);if(!l)return H.json({error:'Enter a flaw number, such as CVE-2021-44228'},400);
  return guard(H,'The EPSS service',async()=>{const r=await get(`https://api.first.org/data/v1/epss?limit=100&cve=${l.join(',')}${P.get('series')==='1'&&l.length===1?'&scope=time-series':''}`,21600);return r.ok?pass(r,10800):fail(H,r,'The EPSS service')});
}
/* The CVE Program's own record, used when NVD refuses. Researcher names (credits), exploit notes and contacts are dropped here. */
function record(P,env,request,H){
  const id=(P.get('id')||'').toUpperCase();if(!CVE.test(id))return H.json({error:'Enter a flaw number, such as CVE-2021-44228'},400);
  const[,y,n]=id.split('-');
  return guard(H,'The CVE list',async()=>{
    const r=await get(`https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/${y}/${n.slice(0,-3)}xxx/${id}.json`,3600);
    if(r.status===404){r.body?.cancel();return H.json({found:false})}
    if(!r.ok)return fail(H,r,'The CVE list');
    if(+r.headers.get('content-length')>1.5e6){r.body?.cancel();return H.json({error:'That record is too large to read here',state:'down'},502)}
    const d=await r.json(),m=d.cveMetadata||{},c=d.containers?.cna||{},adp=(d.containers?.adp||[]).filter(a=>a.title==='CISA ADP Vulnrichment'),all=[c,...adp];
    return H.json({found:true,cve:{id,published:m.datePublished,lastModified:m.dateUpdated,vulnStatus:m.state==='REJECTED'?'Rejected':'',
      descriptions:(c.descriptions||c.rejectedReasons||[]).map(x=>({lang:x.lang,value:x.value})),
      affected:all.map(x=>({affectedData:(x.affected||[]).slice(0,60).map(a=>({vendor:a.vendor,product:a.product,defaultStatus:a.defaultStatus,versions:a.versions}))})),
      raw:all.flatMap(x=>x.metrics||[]).map(x=>({v40:x.cvssV4_0,v31:x.cvssV3_1||x.cvssV3_0,ssvc:x.other?.type==='ssvc'?x.other.content?.options:undefined})),
      weaknesses:all.flatMap(x=>x.problemTypes||[]).map(p=>({description:(p.descriptions||[]).map(z=>({value:z.cweId||''}))})),
      references:all.flatMap(x=>x.references||[]).filter(x=>!x.tags?.some(t=>/exploit/i.test(t))).map(x=>({url:x.url,tags:x.tags}))}});
  });
}

/* ---------- IP address against public lists ---------- */
const v4=s=>{const m=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);if(!m)return null;const p=m.slice(1);return p.some(x=>+x>255||x.length>1&&x[0]==='0')?null:p.reduce((a,x)=>a*256+ +x,0)};
const RAW='https://raw.githubusercontent.com/';
async function text(u,ttl){const r=await get(u,ttl).catch(e=>{if(e?.name==='TimeoutError')throw e;return get(u,ttl)});   // one more try after a dropped connection
  if(!r.ok){r.body?.cancel();throw Error(r.status)}return r.text()}
/* IPsum is sorted by how many lists hold an address. Reading stops where the count falls below 3. */
async function ipsum(ip){
  const r=await get(RAW+'stamparm/ipsum/master/ipsum.txt',10800);if(!r.ok){r.body?.cancel();throw Error(r.status)}
  const rd=r.body.getReader(),dec=new TextDecoder(),want='\n'+ip+'\t';let t='\n',date='',size=0,ended=false,first=true;
  try{for(;;){
    const{done,value}=await rd.read();if(done){ended=true;break}
    size+=value.length;t+=dec.decode(value,{stream:true});
    if(!date)date=/Last update: ([^\n]+)\n/.exec(t)?.[1]||'';
    const cut=t.lastIndexOf('\n');if(cut<1)continue;
    if(first){if(!/\n\d+\.\d+\.\d+\.\d+\t\d+/.test(t.slice(0,cut+1))){if(size>1e5)throw Error('format');continue}first=false}
    const i=t.indexOf(want);if(i>=0&&i<cut)return{count:parseInt(t.slice(i+want.length),10)||null,date};
    const low=/\t(\d+)$/.exec(t.slice(t.lastIndexOf('\n',cut-1)+1,cut));if(low&&+low[1]<3)return{count:0,date};
    if(size>3e6)break;t=t.slice(cut);
  }}finally{rd.cancel().catch(()=>{})}
  if(first||!ended)throw Error('format');return{count:0,date};
}
async function tor(ip){const t=await text('https://check.torproject.org/torbulkexitlist',1800);if(!/^\d+\.\d+\.\d+\.\d+$/m.test(t))throw Error('format');return{exit:('\n'+t+'\n').includes('\n'+ip+'\n')}}
async function vpn(ip){
  const t=await text(RAW+'X4BNet/lists_vpn/main/output/vpn/ipv4.txt',21600);if(!/^\d+\.\d+\.\d+\.\d+\/\d+$/m.test(t))throw Error('format');
  const n=v4(ip),a=ip.split('.')[0];
  for(const m of t.matchAll(new RegExp('^'+a+'\\.[\\d.]+/\\d+$','gm'))){const[b,k]=m[0].split('/'),s=2**(32-k);if(Math.floor(v4(b)/s)===Math.floor(n/s))return{range:m[0]}}
  return{range:''};
}
async function ip(P,env,request,H){
  const q=P.get('ip')||'';if(v4(q)===null)return H.json({error:'Enter an IPv4 address, such as 9.9.9.9'},400);
  const ask=f=>f(q).then(d=>({state:'ok',...d}),()=>({state:'down'})),[t,b,v]=await Promise.all([ask(tor),ask(ipsum),ask(vpn)]);
  return H.json({tor:t,lists:b,vpn:v,checked:new Date().toISOString()});
}
export const routes={cyber_nvd:nvd,cyber_epss:epss,cyber_cve:record,cyber_ip:ip};
