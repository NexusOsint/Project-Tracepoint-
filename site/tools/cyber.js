/* Cyber threats: one box for a flaw number, a product or an IP address. Defensive only: no exploit code and no links to it. */
{
/* ---------- small helpers ---------- */
const DAY=864e5,day=s=>{const d=new Date(/^\d{4}-\d\d-\d\dT[\d:.]+$/.test(s||'')?s+'Z':s);return!s||isNaN(d)?'':d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})};
const n=(x,s,p=s+'s')=>Number(x).toLocaleString()+' '+(x===1?s:p),para=(s,c='')=>h('p',{textContent:s,className:c});
const pct=x=>x==null?'':x>=.995?'over 99%':x<.001?'under 0.1%':(x*100).toFixed(x<.1?1:0)+'%';
const and=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
const bullets=l=>{const u=h('ul',{className:'cyber-ul'});u.append(...l.filter(Boolean).map(s=>h('li',{textContent:s})));return u};
const lead=(word,title,...k)=>h('section',{className:'k-card cyber-lead'},h('b',{textContent:word}),h('h2',{textContent:title}),...k);
const CVE=/^CVE-(?:19|20)\d{2}-\d{4,8}$/;

/* ---------- sources. The server is asked first because it keeps answers. If it cannot reach a source, the visitor's browser asks. A source that refuses is not asked again another way ---------- */
const NVD='https://services.nvd.nist.gov/rest/json/cves/2.0?',SIZE={count:1,new:2000,crit:2000,kev:2000,all:500},kept=new Map();
const once=(k,f,ms=18e5)=>{const o=kept.get(k);if(o&&Date.now()-o.t<ms)return o.p;const p=f();kept.delete(k);kept.set(k,{t:Date.now(),p});if(kept.size>50)kept.delete(kept.keys().next().value);p.catch(()=>{if(kept.get(k)?.p===p)kept.delete(k)});return p};
async function ask(u,ms=12000){
  let r,d,old;try{r=await fetch(u,{signal:AbortSignal.timeout(ms)});d=await r.json();old=r.headers.get('x-tp-kept')}catch(e){throw Error(e?.name==='TimeoutError'?'took too long':'did not answer')}
  if(!r.ok||d.error){const no=[403,429].includes(r.status);throw Object.assign(Error(no?'is refusing requests for now, try again in a minute':r.status===404?'does not know that product code':'did not answer'),{refused:no||r.status===404})}
  if(old)Object.defineProperty(d,'old',{value:old});return d;
}
const both=(route,q,direct)=>ask('/api/t/'+route+'?'+q).catch(e=>{if(e.refused)throw e;return ask(direct)});
/* A question for NVD: {ids}, {q,kind,start} or {cpe,kind}. The kinds are explained in cyber.worker.js. This is the address the browser uses itself; worker.test.mjs checks that the server asks the same.
   Without a key NVD allows 5 questions in 30 seconds, so a search asks 5 at most, or 6 to 8 for old versions of a product with two codes. */
const comps=s=>s.match(/(?:\\.|[^:\\])+/g);   // the parts of a product code; \: is not a break
const nvdUrl=({ids,q,cpe,kind,start=0})=>{
  if(ids)return NVD+'cveIds='+ids;const n=cpe&&comps(cpe).length;
  return NVD+(cpe?n<4?'virtualMatchString='+encodeURIComponent('cpe:2.3:'+cpe):'cpeName='+encodeURIComponent('cpe:2.3:'+cpe+':*'.repeat(11-n))+'&isVulnerable':'keywordSearch='+encodeURIComponent(q))+(kind==='crit'?'&cvssV3Severity=CRITICAL':kind==='kev'?'&hasKev':'')+`&noRejected&resultsPerPage=${SIZE[kind]}&startIndex=${start}`;
};
const nvd=o=>{const q=new URLSearchParams(o)+'';return once('nvd'+q,()=>both('cyber_nvd',q,nvdUrl(o)).then(d=>{if(!Array.isArray(d?.vulnerabilities))throw Error('sent an answer we could not read');return{total:d.totalResults,old:d.old,l:d.vulnerabilities.map(x=>flaw(x.cve))}}))};
const nvdIds=l=>nvd({ids:[...l].sort().join(',')}).then(d=>d.l);
/* the newest 1,000 flaws whose text has these words. NVD lists oldest first, so the count is asked first. The start is a round number, so the kept answer can be used for longer */
const mentions=async q=>{const{total}=await nvd({q,kind:'count'});if(!total)return{total,l:[],from:0};const from=Math.max(0,Math.floor((total-1000)/100)*100);return{...await nvd({q,kind:'new',start:from}),from}};
const worst=async q=>{const d=await nvd({q,kind:'crit'});return d.total>d.l.length?nvd({q,kind:'crit',start:Math.floor((d.total-1500)/100)*100}):d};   // only the newest when one answer cannot hold them all
const EP='https://api.first.org/data/v1/epss?',epss=q=>once('epss'+q,()=>both('cyber_epss',q,EP+(q.includes('series')?q.replace('ids=','scope=time-series&cve=').replace('&series=1',''):q.replace('ids=','limit=100&cve='))));
const epssAll=async l=>{const m=new Map(),sets=[];l=[...new Set(l)].sort();for(let i=0;i<l.length;i+=100)sets.push(l.slice(i,i+100).join(','));
  const got=await Promise.allSettled(sets.map(q=>epss('ids='+q))),bad=got.filter(x=>!x.value);if(bad.length&&bad.length===got.length)throw bad[0].reason;m.part=bad.length>0;
  for(const x of got)for(const y of x.value?.data||[])m.set(y.cve,{p:+y.epss,date:y.date});return m};
const kevList=()=>once('kev',async()=>{const d=await ask('/api/feed?src=kev',20000);if(!d.vulnerabilities?.length)throw Error('did not answer');return{date:d.dateReleased,l:d.vulnerabilities,m:new Map(d.vulnerabilities.map(v=>[v.cveID,v]))}});
const tried=p=>p.then(v=>({v}),e=>({e:e.message}));

/* ---------- reading a flaw record ---------- */
/* Links that can hold attack code are never shown. That means anything tagged Exploit, and pages of kinds that often carry a working example even without the tag:
   bug trackers, disclosure lists, research and bounty sites, and GitHub pages other than releases and fixes (GitHub's form for advisories has a place for a working example). */
const BADREF=/exploit|metasploit|packetstorm|0day|\bpocs?\b|proof-?of-?concept|nuclei|vulncheck|vicarius|wpscan|wpvulndb|hackerone|huntr\.|snyk|openwall|seclists|marc\.info|securityfocus|bugtraq|full-?disclosure|xforce|syss\.de|pastebin|youtu|medium\.com|^https?:\/\/(gist|raw)\.|crbug\.com|bugzilla|\/show_bug|\/issues?\/(?!fixed)|\/issues\.|:\/\/(bugs?|issues|bz)\.|\/bugs?\/\d|launchpad\.net|quickview\.cloudapps/i;
const okRef=u=>{
  if(!/^https:/i.test(u)||BADREF.test(u)&&!/^https:\/\/jira\.atlassian\.com\//.test(u))return false;let x;try{x=new URL(u)}catch{return false}
  if(!/(^|\.)github\.com$|(^|\.)gitlab\.com$/.test(x.hostname))return true;
  const p=x.pathname;if(/^\/[^/]+\/[^/]*(cve-?\d|exploit|poc\b|rce\b|-lab\b)/i.test(p))return false;
  return/\/(releases|commit|commits|compare|pull|merge_requests)(\/|$)/.test(p)||/\/(blob|tree)\/.*(changelog|changes|security|release|news|history)[^/]*$/i.test(p)};
/* The official text, without links, sentences that thank people by name, mail addresses and sample attack strings */
const clean=s=>s.replace(/\bhttps?:\/\/\S+/gi,'[link removed]').replace(/\((?:e\.g\.|i\.e\.|for example|such as)[^()]*[<>;{}$%`|\\][^()]*\)/gi,'').replace(/(^|[.!?]\s+|\n)[ \t]*(?:(?:many|special) )?(?:thanks to|credits?(?: goes)? to|credits?:|(?:reported|discovered|found) by)\b[^\n]*/gi,'$1')
  .replace(/<[\w.+-]+@[\w.-]+>|\[ ?[\w.+-]+@[\w.-]+:[^\]]*\]/g,'').replace(/[ \t]{2,}/g,' ').trim();
function flaw(c){
  const M=c.metrics||{},pick=k=>{const l=M[k]||[];return l.find(x=>x.type==='Primary')||l[0]};
  let s=pick('cvssMetricV31')||pick('cvssMetricV40')||pick('cvssMetricV30')||pick('cvssMetricV2'),cv=s?.cvssData;
  let ss=(M.ssvcV203||[]).flatMap(x=>x.ssvcData?.options||[]);
  for(const x of c.raw||[]){if(!cv)cv=x.v31||x.v40;if(x.ssvc)ss=x.ssvc}   // the CVE Program's own layout
  const so={};for(const o of ss)for(const[k,v]of Object.entries(o))so[k.toLowerCase().replace(/ (.)/g,(_,a)=>a.toUpperCase())]=String(v).toLowerCase();
  const refs=new Map();for(const r of c.references||[]){const u=String(r.url||'').replace(/^http:/i,'https:').replace(/[\/#]+$/,''),o=refs.get(u)||{tags:[],url:r.url};if(/^https:/i.test(r.url))o.url=r.url;o.tags.push(...(r.tags||[]));refs.set(u,o)}   // one entry per page, so a page tagged Exploit once is dropped everywhere
  return{id:c.id,text:clean((c.descriptions||[]).find(d=>/^en/.test(d.lang))?.value||''),pub:c.published,mod:c.lastModified,rejected:c.vulnStatus==='Rejected',
    cvss:cv?.baseScore??null,vec:Object.fromEntries((cv?.vectorString||'').split('/').map(x=>x.split(':'))),ver:cv?.version||'',
    ssvc:so,kevAdd:c.cisaExploitAdd||'',parts:parts(c),list:parts(c,1),
    cwe:[...new Set((c.weaknesses||[]).flatMap(w=>w.description.map(d=>d.value)))].filter(x=>/^CWE-\d+$/.test(x)),
    refs:[...refs.values()].filter(r=>okRef(r.url||'')&&!r.tags.some(t=>/exploit/i.test(t))&&r.tags.some(t=>/vendor|patch|release/i.test(t)||/mitigation/i.test(t)&&!r.tags.some(t=>/third/i.test(t)))).map(({url,tags})=>({url,tags:[...new Set(tags.map(t=>t.toLowerCase().replace(/-/g,' ')))].filter(t=>/vendor|patch|mitigation|release/.test(t))}))};
}
/* Version numbers. num: those we can put in order: 1.0.1f, 10.2.9-h1 (PAN-OS), 21.4R3-S5 (Junos), 13.1-49.13 (NetScaler), 7.3.3-7015 (SonicOS), 8.0 U3k (VMware) */
const num=v=>/^\d+(\.\d+)*([a-z]|z[a-z]|-h\d+|r\d+(-s\d+)?|-\d+(\.\d+)?| ?u\d+[a-z]?)?$/i.test(v||''),bits=v=>(v.match(/\d+|[a-z]/gi)||[]).map(x=>/\d/.test(x)?+x:x.toLowerCase().charCodeAt(0)-96),cmp=(a,b)=>{a=bits(a);b=bits(b);   // 1.0.1f comes before 1.0.1g
  for(let i=0;i<Math.max(a.length,b.length);i++){const d=(a[i]||0)-(b[i]||0);if(d)return d}return 0};
const zero=v=>!v||/^(0(\.0)*|\*|\*\.\*|-|n\/a|unspecified|unknown|none)$/i.test(v),END='.9999999',ALL=/^(all|any|\*)( other)?( versions?)?( .*)?$/i,OPEN=/\*|^(unspecified|unknown|all)$/i;
/* "Apache HTTP Server 2.4.x", "v2.0-beta9", "14.1-73.41 FIPS" -> 2.4, 2.0, 14.1-73.41. null when it cannot be put in order */
const tidyV=s=>{s=String(s??'').trim().replace(/[.,;]+$/,'').replace(/^(?:[a-z][a-z .+\/-]*[\s-])?v?(?=\d)/i,'').replace(/\s+fips\b.*$/i,'').replace(/(\.[x*])+$/i,'').replace(/[-._]?(?:(?:alpha|beta|rc|cr|preview|pre|dev|snapshot)[-._]?\d*|[-._]m\d+)$/i,'');return num(s)?s:null};
/* One entry of a maker's list -> stretches {a: from, b: to, inc: b is included, after: a is not} or exact versions {eq}. null when we cannot read it. Makers write "< 4.2", ">= 4.0, < 4.2", "4.0 to 4.2", "4.2 and earlier", "4.x" */
const N='v?(\\d[\\w.]*)',M='v?(\\d[\\w.+~-]*)',RE=p=>new RegExp(p,'i'),SAY=[
  [RE('^(>=?)\\s*'+M+'(?:\\s*,?\\s*(<=?)\\s*'+M+')?$'),m=>({a:m[2],after:m[1]==='>',b:m[4]||'*',inc:m[3]==='<='})],
  [RE('^(<=?)\\s*'+M+'$'),m=>({a:'0',b:m[2],inc:m[1]==='<='})],
  [RE('^(?:[a-z][a-z ]*(?:\\d+ )?)?'+M+' (?:to|through|thru|-) '+M+'$'),m=>({a:m[1],b:m[2],inc:true})],
  [/\(affected ([\w. -]+(?:,[\w. -]+)*)\)$/i,m=>({list:m[1].split(',').map(q=>q.trim())})],
  [/^(\d+\.\d+\.\d[\w.]*)-(\d+\.\d+\.\d[\w.]*)$/,m=>({a:m[1],b:m[2],inc:true})],
  [RE('^(?:[a-z][a-z ]*)?'+M+'(?: \\(.*\\))? and (?:below|earlier|older|prior|lower)\\b'),m=>({a:'0',b:m[1],inc:true})],
  [RE('^(?:[a-z][a-z ]*)?'+M+' and (?:later|newer|above|up)\\b'),m=>({a:m[1],b:'*'})],
  [RE('^(?:[a-z][a-z ]* )?(?:before|prior to|below) (?:version )?'+M+'$'),m=>({a:'0',b:m[1],inc:false})],
  [RE('^(?:[a-z][a-z ]* )?(?:up to|through|until)(?: and including)? (?:version )?'+M+'$'),m=>({a:'0',b:m[1],inc:true})],
  [/^(\d+(?:\.\d+)*)((?:\.[x*])+)$/i,m=>({a:m[1],b:m[1]+'.*'})]];
function reach(v,maker=''){
  let s=String(v.version??'').trim(),b=v.lessThan??v.lessThanOrEqual,x;
  if(b!=null){b=String(b).trim();x={a:zero(s)||s===b&&v.lessThan!=null?'0':s,b,inc:v.lessThan==null};if(/citrix|netscaler/i.test(maker)&&/^\d+\.\d+$/.test(s)&&/^\d+\.\d+$/.test(b))x.b=s+'-'+b}   // Citrix: 13.1, below build 49.13
  else{
    if(ALL.test(s))return[{a:'0',b:null,all:true}];
    for(const[re,f]of SAY){const m=re.exec(s);if(m){x=f(m);break}}
    if(x?.list){const l=x.list.map(q=>{const m=/^([\w.]+) ?- ?([\w.]+)$/.exec(q);return m?reach({version:m[1],lessThanOrEqual:m[2]})?.[0]:num(q)?{eq:q}:null});return l.every(Boolean)?l:null}
    if(!x){if(/\b(before|prior|to|until|up|from|since|after|than|below|above|except|excluding|fixed|not|and|or)\b/i.test(s))return null;const l=s.replace(/^[a-z][a-z .]*(?=\d)/i,'').split(/\s*,\s*/);if(l.length>1&&l.every(num))return l.map(q=>({eq:q}));const one=s.replace(/^(?:[a-z][a-z .]*[\s-])?v?(?=\d)/i,'');
      if(/^\d+\.\d+-\d+\.\d+$/.test(one)&&!/citrix|netscaler/i.test(maker))return null;return/^\d[\w.()+~-]*$/.test(one)&&!/^[\da-f]{12,}$/i.test(one)?[{eq:one}]:null}
  }
  const a=zero(x.a)?'0':tidyV(x.a);if(a==null)return null;
  if(x.b==null||x.b==='*'||/^[a-z][\w-]*\*$/i.test(x.b))return[{a,b:null,after:x.after}];
  const line=/^(\d+(?:\.\d+)*)(?:\.[x*])+$/i.exec(/^all$/i.test(x.b)&&a!=='0'?a+'.*':x.b);if(line)return[{a,b:line[1]+END,inc:true,after:x.after,line:line[1]}];   // "below 4.*" is the end of the 4 line
  const e=OPEN.test(x.b)?null:tidyV(x.b);return e==null||cmp(a,e)>0?null:[{a,b:e,inc:x.inc,after:x.after}];
}
/* the end of the line a fix belongs to, when the next fix is `next`: 13.6.1 before 14.1 closes 13, and 10.2.7-h38 before 10.2.10-h41 closes 10.2.7 */
const lineEnd=(v,next)=>{const A=bits(v),B=bits(next);let k=0;while(k<A.length&&A[k]===B[k])k++;return A.slice(0,k+1).join('.')+END};
/* one line per product: what is affected, what is safe, and number ranges where they can be compared.
   r: affected stretches. eq: affected versions named one by one. rest: everything is affected except these stretches. sure: we could read all of it */
function parts(c,own){   // own: read only NVD's product list
  const out=new Map(),put=(vendor,product,o)=>{product=String(product||'').trim();if(!product||/^n\/a$/i.test(product))return;vendor=/^n\/a$/i.test(vendor||'')?'':String(vendor||'').trim();const k=(vendor+' '+product).toLowerCase().replace(/[^a-z0-9]/g,'');
    const p=out.get(k)||{vendor,product,bad:new Set(),safe:new Set(),r:[],eq:new Set(),rest:[],low:[],sure:true};out.set(k,p);for(const x of o.bad||[])p.bad.add(x);for(const x of o.safe||[])p.safe.add(x);for(const x of o.eq||[])p.eq.add(x);p.r.push(...(o.r||[]));p.rest.push(...(o.rest||[]));p.low.push(...(o.low||[]));if(o.code){p.code=o.code;p.part=o.part;p.ed=o.ed}if(o.any)p.any=true;if(o.sure===false)p.sure=false};
  const src=own?[]:(c.affected||[]).filter(s=>s.affectedData?.length);
  for(const s of src.slice(0,1))for(const a of s.affectedData){
    const o={bad:[],safe:[],r:[],eq:[],rest:[],low:[],sure:true},V=(a.versions||[]).filter(v=>v.versionType!=='git'),good=V.filter(v=>v.status==='unaffected'),hurt=V.filter(v=>v.status==='affected'),every=hurt.some(v=>v.lessThan==null&&v.lessThanOrEqual==null&&ALL.test(String(v.version).trim()));
    if(!V.length&&a.versions?.length){if(!s.affectedData.some(x=>x!==a&&x.product===a.product))put(a.vendor,a.product,{bad:['Not stated'],sure:false});continue}   // source code marks only
    if(good.length&&(a.defaultStatus==='affected'||every)){   // all versions, except the ones listed as safe
      const d={ok:[],sure:true},open=[];let first='';
      for(const v of good){const x=reach(v,a.vendor)?.[0];if(!x){d.sure=false;o.safe.push(v.version);continue}if(x.a==='0'){if(x.b&&!x.inc)first=x.b;d.ok.push([x.a,x.b,x.inc]);continue}o.safe.push(String(x.eq||x.a));if(x.eq&&!num(x.eq))d.sure=false;else if(x.eq||x.b==null)open.push(x.eq||x.a);else d.ok.push([x.a,x.b,x.inc,x.after])}
      open.sort(cmp).forEach((v,i)=>d.ok.push([v,open[i+1]?lineEnd(v,open[i+1]):null,1]));o.rest.push(d);o.bad.push(first?`${first} and later, except the fixed versions`:'All, except the safe ones listed');
    }else if(a.defaultStatus==='affected'){o.sure=false;if(!hurt.length)o.bad.push('All versions')}
    for(const v of hurt){
      if(every&&good.length)break;const l=reach(v,a.vendor),lt=v.lessThan,fix=(v.changes||[]).filter(x=>x.status==='unaffected').map(x=>x.at);
      if(!l){const f=zero(v.version)||v.version===lt?'':v.version;o.bad.push(lt?(f?`${f} to before ${lt}`:'Before '+lt):v.lessThanOrEqual?(f?`${f} to ${v.lessThanOrEqual}`:v.lessThanOrEqual+' and older'):zero(v.version)?'Not stated':v.version);o.safe.push(...new Set([...fix,...(lt&&!OPEN.test(lt)?[lt]:[])]));o.sure=false;continue}
      for(const x of l){
        if(x.eq){if(!(a.defaultStatus==='affected'&&good.length))o.bad.push(x.eq);o.eq.push(x.eq.toLowerCase());continue}
        const f=x.a==='0'?'':x.a;o.bad.push(x.line?(f&&f!==x.line?`${f} to the end of ${x.line}`:`All of ${x.line}`):x.b==null?(f?f+(x.after?' (not included)':'')+' and later':'All versions'):x.inc?(f===x.b?f:f?`${f} to ${x.b}`:x.b+' and older'):f?`${f} to before ${x.b}`:'Before '+x.b);
        o.safe.push(...new Set([...fix,...(x.b&&!x.inc?[x.b]:[])]));spans(o,x,v.changes);
      }
    }
    if(o.bad.length)put(a.vendor,a.product,o);
  }
  for(const p of out.values()){   // "before 13.6.1" and "before 14.1" in one record: each fix is for its own line
    const l=p.low.sort((x,y)=>cmp(x[0],y[0]));let lo='0';l.forEach((x,i)=>{p.r.push([lo,x[0],x[1]]);if(l[i+1])lo=lineEnd(x[0],l[i+1][0])});
  }
  if(![...out.values()].some(p=>[...p.bad].some(b=>b!=='Not stated'))){   // older records only have NVD's own product list
    out.clear();for(const m of(c.configurations||[]).flatMap(x=>x.nodes||[]).flatMap(x=>x.cpeMatch||[]).filter(x=>x.vulnerable).slice(0,400)){
      const k=comps(m.criteria),[,,part,ven,pro,ver,upd,,,ed]=k.map(x=>x.replace(/\\/g,'')),A=m.versionStartIncluding,B=m.versionStartExcluding,X=m.versionEndExcluding,Y=m.versionEndIncluding,s=A||B||'',w=x=>x.replace(/_/g,' '),o={bad:[],safe:X?[X]:[],r:[],code:k.slice(3,5).join(':'),part,ed:ed==='esr'?'esr':''};
      const s2=B?'after '+B:s;if(!s&&!X&&!Y&&/^[*-]$/.test(ver))o.any=true;o.bad.push(X?(s?`${s2} to before ${X}`:'Before '+X):Y?(s?`${s2} to ${Y}`:Y+' and older'):s?(B?'After '+B:s+' and later'):ver==='*'||ver==='-'?'All versions':ver);
      const hi=X||Y||(s?null:ver==='*'||ver==='-'?null:ver),lo=s||(X||Y||ver==='*'||ver==='-'?'0':ver);if(!X&&!Y&&!s&&!['*','-'].includes(upd)){/* a test release, not the version itself */}else if(num(lo)&&ver!=='-'&&(hi==null||num(hi)))o.r.push([lo,hi,X?0:1,!!B&&!A]);else o.sure=false;put(w(ven),w(pro)+(o.ed&&' esr'),o)}
  }
  return[...out.values()];
}
/* the affected stretches of one entry, given the fixes the maker lists inside it. A hotfix such as 10.2.7-h38 only closes 10.2.7, so 10.2.8 is still affected */
function spans(o,{a,b,inc,after},changes){
  const mid=(changes||[]).map(x=>({v:tidyV(x.at),ok:x.status==='unaffected',at:x.at})).filter(x=>x.v==null||cmp(x.v,a)>0&&(b==null||cmp(x.v,b)<0));let lo=a;
  if(!mid.length){if(a==='0'&&b!=null)o.low.push([b,inc]);else o.r.push([a,b,inc,after]);return}
  if(mid.some(x=>x.v==null)){o.sure=false;return}mid.sort((x,y)=>cmp(x.v,y.v));
  if(mid.every(x=>x.ok&&/-h\d+$/i.test(x.at))){mid.forEach((x,i)=>{o.r.push([lo,x.v,0]);lo=lineEnd(x.v,mid[i+1]?.v||b||x.v.replace(/\d+$/,'0'))});if(b==null||cmp(lo,b)<0)o.r.push([lo,b,inc])}
  else if(mid.some(x=>!x.ok)){let on=true;for(const x of mid){if(on&&x.ok){o.r.push([lo,x.v,0]);on=false}else if(!on&&!x.ok){lo=x.v;on=true}}if(on)o.r.push([lo,b,inc])}
  else{o.r.push([lo,mid[0].v,0]);o.sure=false}   // fixed somewhere in between: only the part before the first fix is certain
}
/* The maker says "before 7.1.2", but NVD knows the same fix also went into 6.4.9. NVD is closer, unless its own list has a gap at this version */
const alike=(a,b)=>{const A=bits(a),B=bits(b);let k=0;while(k<A.length&&k<B.length&&A[k]===B[k])k++;return k};
const closed=(own,nvd,v)=>{
  if(!nvd.length||nvd.some(p=>hits(p,v)!=='no')||own.some(p=>p.eq.has(v.toLowerCase())||p.rest.some(d=>!within(d.ok,v))||p.r.some(x=>within([x],v)&&x[1]!=null&&alike(x[1],v)>1)))return false;
  const r=nvd.flatMap(p=>p.r),end=r.map(x=>x[1]).filter(x=>x!=null&&cmp(x,v)<=0).sort(cmp).at(-1),next=r.map(x=>x[0]).filter(x=>cmp(x,v)>0).sort(cmp)[0];
  return!!end&&alike(end,v)>0&&(!next||alike(next,v)<2)};
/* 'yes', 'no', or null when the record's version numbers cannot be compared safely. 2019 is an edition: it is compared with the year in the product's name */
const within=(l,v)=>l.some(([a,b,inc,after])=>(after?cmp(v,a)>0:cmp(v,a)>=0)&&(b==null||(inc?cmp(v,b)<=0:cmp(v,b)<0)));
const hits=(p,v)=>{
  const y=/^20\d\d$/.test(v)&&/\b20\d\d\b/.exec(p.product);if(y)return y[0]===v?'yes':'no';
  if(within(p.r,v)||p.eq.has(v.toLowerCase())||[...p.eq].some(x=>num(x)&&num(v)&&cmp(x,v)===0))return'yes';
  let open=!p.sure;for(const d of p.rest)if(!within(d.ok,v)){if(d.sure)return'yes';open=true}
  return!open&&(p.r.length||p.eq.size||p.rest.length)?'no':null};

/* ---------- how urgent ---------- */
const LV={now:['Now',4],soon:['Soon',3],plan:['Plan',2],low:['Low',1],new:['Unclear',0]};
function level(f){
  const p=f.epss?.p,v=f.vec;
  if(f.kev||f.kevAdd||f.ssvc?.exploitation==='active')return'now';
  if(p>=.1||f.cvss>=9&&v?.AV==='N'&&v.PR==='N'&&(!v.UI||v.UI==='N'))return'soon';
  if(f.cvss>=7||p>=.01)return'plan';
  return f.cvss==null&&p==null?'new':f.cvss==null?'new':'low';
}
const HEAD={now:['Fix this now','Attackers are known to be using this flaw. Update today, before other work.'],
  soon:['Fix this soon','No confirmed attacks on the lists we checked, but it is likely or easy to be attacked. Aim for within a week.'],
  plan:['Plan an update','Worth fixing, but there is no sign on these lists that it is being used. Aim for within a month.'],
  low:['Low urgency','Install the fix with your normal updates.'],
  new:['Too little is known','There is no severity score yet, so we cannot rate it. Read the maker’s page and check again in a day or two.']};
const RULE='How we rate: Now means attackers are confirmed to be using it. Soon means a 10% or higher chance of attack in 30 days, or a score of 9 or more that works over the internet with no sign-in or click. Plan means a score of 7 or more, or a 1% or higher chance. These cut-offs are ours, not an official rating.';
const KINDS={20:'It does not check input properly',22:'It lets someone reach files they should not',77:'It lets someone run commands',78:'It lets someone run commands',79:'It lets someone run scripts in another person’s browser',89:'It lets someone tamper with the database',94:'It lets someone run their own code',119:'It mishandles memory',120:'It mishandles memory',121:'It mishandles memory',122:'It mishandles memory',125:'It reads memory it should not',190:'A number grows too large and breaks the program',200:'It gives away information',269:'It lets someone gain more rights',284:'It does not limit access properly',287:'Its sign-in check can be passed',288:'Its sign-in check can be passed',306:'It needs no sign-in where it should',352:'It can trick a signed-in person into an action',362:'It breaks when two things happen at once',400:'It can be overloaded',416:'It uses memory after letting it go',434:'It accepts dangerous files',476:'It can be crashed',502:'It trusts unsafe data',787:'It writes memory it should not',798:'It has a built-in password',843:'It mixes up types of data in memory',862:'It does not check who is allowed',863:'It checks permission wrongly',918:'It can be made to contact other servers',1321:'It lets someone change how the program behaves',770:'It can be overloaded',610:'It follows outside references it should not',611:'It reads outside files through XML'};
const sev=s=>s>=9?'critical':s>=7?'high':s>=4?'medium':s>0?'low':'none';
const how=f=>{const v=f.vec,o=[];if(!v?.AV)return'';o.push({N:'Can be used over a network, including the internet',A:'Needs to be on the same local network',L:'Needs access to the device first',P:'Needs to touch the device'}[v.AV]);
  if(v.PR||v.Au)o.push((v.PR||v.Au)==='N'?'needs no sign-in':'needs an account');if(v.UI)o.push(v.UI==='N'?'needs no click from anyone':'needs someone to click or open something');return o.filter(Boolean).join(', ')+'.'};
const facts=f=>[f.kev?.knownRansomwareCampaignUse==='Known'?'Used in ransomware':f.kev||f.kevAdd?'Used by attackers':f.ssvc?.exploitation==='active'?'Attacks seen':'',f.epss?pct(f.epss.p)+' chance':'',f.cvss!=null?'Score '+f.cvss:'']
  .filter(Boolean).join(' · ')||'No scores yet';
const nameP=p=>!p.vendor||p.product.toLowerCase().includes(p.vendor.toLowerCase())||p.vendor.toLowerCase().includes(p.product.toLowerCase().split(/[ -]/)[0])?p.product:p.vendor+' '+p.product;
const few=(set,k)=>{const l=[...set];return l.slice(0,k).join('; ')+(l.length>k?`; and ${l.length-k} more`:'')};
const safeTable=l=>{const T=x=>kit.table(['Product','Affected','Safe from'],x.map(p=>[nameP(p),few(p.bad,6),few(p.safe,6)||'Not stated']));return[T(l.slice(0,6)),l.length>6&&kit.more(n(l.length-6,'more product'),T(l.slice(6,80)),l.length>80&&para(`${l.length-80} more are on the NVD page.`))]};
const srcLine=(...l)=>para('Sources: '+l.filter(Boolean).join('; ')+'.','cyber-dim');
const missed=l=>l.length?kit.note('Could not check: '+l.join('; ')+'. The rating above leaves this out.','warn'):null;
const S={kev:(k)=>k?`CISA exploited list, ${day(k.date)}`:'',epss:d=>d?`EPSS by FIRST, ${day(d)}`:''};
const NOTE='This product uses the NVD API but is not endorsed or certified by the NVD.';
const kevPage=(id,s='See the CISA list for this')=>btn(s,()=>{go('vulns');if(typeof vin!=='undefined'){vin.value=id;vul()}});
const again=(run,v)=>kit.bar(btn('Try again',()=>run(v),'pri'));

/* ---------- one flaw ---------- */
async function oneFlaw(id,{paint,live,nick}){
  const[a,b,k]=await Promise.all([tried(nvdIds([id])),tried(epss('ids='+id+'&series=1')),tried(kevList())]);
  let f=a.v?.[0],from='NVD',rec;
  if(!f){rec=await tried(once('rec'+id,()=>ask('/api/t/cyber_cve?id='+id)));if(rec.v?.found){f=flaw(rec.v.cve);from='CVE Program record'}}
  if(!live())return'';
  if(!f){
    if(a.e||rec.e)throw Error(`Could not check ${id}. ${a.e?'NVD '+a.e:'The CVE list '+rec.e}.`);
    paint(kit.note(`None found. Neither NVD nor the CVE list has a record of ${id}. Check the number. New numbers can take a few days to appear.`));return'No record of '+id;
  }
  const e=b.v?.data?.[0],hist=e?.['time-series']||[];if(e)f.epss={p:+e.epss,date:e.date};f.kev=k.v?.m.get(id);
  if(f.rejected){paint(lead('Withdrawn',id+' was withdrawn',para('This number should not be used. Reason given: '+(f.text||'none').replace(/^(\*\* ?)?reject(ed)?( ?\*\*)?( reason:)?\s*/i,''))));return id+' was withdrawn'}
  const L=level(f),blind=k.e&&L!=='now',t=HEAD[L][0],why=blind?'The CISA list of known attacks did not answer, so this could be more urgent than shown. '+(L==='new'?HEAD.new[1]:'Aim to update within '+{soon:'a week',plan:'a month',low:'your normal update cycle'}[L]+'.'):HEAD[L][1],lost=[a.e&&'NVD '+a.e+', so the CVE Program’s own record is shown',b.e&&'the chance of attack, EPSS '+b.e,k.e&&!f.kevAdd&&'the CISA exploited list, which '+k.e].filter(Boolean);
  const P=f.parts,safe=P.length===1?[...P[0].safe]:[],prod=P.length?nameP(P[0])+(P.length>1?' and '+n(P.length-1,'other product'):''):f.kev?nameP({vendor:f.kev.vendorProject,product:f.kev.product}):'the affected product';
  const known=!!(f.kev||f.kevAdd),old=hist.at(-1),moved=old&&f.epss?f.epss.p-old.epss:0;
  const steps=[P.length?`Check whether you use ${prod}, and which version.`:'Check whether you use the software named below.',
    safe.length===1&&num(safe[0])?`Update to ${safe[0]} or newer.`:P.some(p=>p.safe.size)?'Move to one of the safe versions in the table below.':'Look for a fix on the maker’s page. We found no safe version number in the record.',
    f.vec.AV==='N'&&L!=='low'&&'If you cannot update yet, take it off the internet or limit who can reach it.',
    L==='now'&&'Someone may already have got in. Check the logs for strange activity and tell whoever runs your security.'];
  const makers=P.slice(0,3).flatMap(p=>(p.vendor+' '+p.product).toLowerCase().split(/[^a-z0-9]+/)).filter(x=>x.length>3),near=r=>{const u=new URL(r.url).hostname;return(makers.some(m=>u.includes(m))?0:2)+(r.tags.some(t=>/vendor/.test(t))?0:1)};f.refs.sort((x,y)=>near(x)-near(y));   // the maker's own pages first
  const kinds=[...new Set(f.cwe.map(c=>KINDS[c.slice(4)]).filter(Boolean))];
  const kl=[['Known attacks',known?`Yes. CISA added it on ${day(f.kev?.dateAdded||f.kevAdd)}`:k.e?(f.ssvc.exploitation==='active'?'Yes, according to CISA’s review':'Could not check'):f.ssvc.exploitation==='active'?'Yes, according to CISA’s review, though it is not on the main CISA list':'None on the CISA list. That does not prove there were none'],
    ['Ransomware',f.kev?(f.kev.knownRansomwareCampaignUse==='Known'?'Yes, known to be used':'Not known'):''],
    ['Chance of attack',f.epss?`${pct(f.epss.p)} in the next 30 days${Math.abs(moved)>=.01?`, ${moved>0?'up':'down'} from ${pct(+old.epss)} on ${day(old.date)}`:''}`:b.e?'Could not check':'No score yet'],
    ['Severity',f.cvss!=null?`${f.cvss} out of 10, ${sev(f.cvss)}${f.ver?` (CVSS ${f.ver})`:''}`:'Not scored yet'],['How it is used',how(f)],['What goes wrong',kinds.length?kinds.join('. ')+'.':''],
    ['Published',day(f.pub)],['Record changed',day(f.mod)]];
  paint(lead(LV[L][0],t,para(why),h('h3',{textContent:'What to do'}),bullets(steps)),missed(lost),
    kit.card(nick?`${id}, known as ${nick}`:id,f.kev?.vulnerabilityName&&h('p',{},h('strong',{textContent:f.kev.vulnerabilityName})),para(f.text||'No description yet.'),kit.kv(kl)),
    kit.card('Affected and safe versions',...(P.length?safeTable(P):[para('The record does not list products yet.')]),P.length>0&&para('Version lists come from the maker or NVD and can be incomplete. The maker’s page decides.','cyber-dim')),
    kit.card('Official pages',...f.refs.slice(0,8).map(r=>h('div',{className:'item'},kit.link(new URL(r.url).hostname.replace(/^www\./,'')+(new URL(r.url).pathname.length>1?new URL(r.url).pathname.slice(0,60):''),r.url),h('span',{className:'cyber-dim',textContent:r.tags.slice(0,2).join(', ')}))),
      h('div',{className:'item'},kit.link('Full record on NVD','https://nvd.nist.gov/vuln/detail/'+id)),h('div',{className:'item'},kit.link('Record on cve.org','https://www.cve.org/CVERecord?id='+id)),
      known&&kit.bar(kevPage(id,'CISA’s deadline and advice'))),
    kit.more('How this is rated, and sources',para(RULE),para('The chance of attack is EPSS, a daily estimate. Severity says how bad it could be, not how likely. A low chance is not proof of safety.'),srcLine(from==='NVD'?'NVD, record changed '+day(f.mod):'CVE Program, record changed '+day(f.mod),S.kev(k.v),S.epss(f.epss?.date))),para(NOTE,'cyber-dim'),
    kit.exports(id,[out(f)]));
  return`${id}: ${t.toLowerCase()}. ${facts(f)}`;
}
const out=(f,p=f.main||f.parts?.[0])=>({flaw:f.id,urgency:LV[level(f)][0],exploited:f.kev||f.kevAdd?'yes':'not listed',added_by_cisa:f.kev?.dateAdded||f.kevAdd||'',ransomware:f.kev?.knownRansomwareCampaignUse||'',chance_30_days:f.epss?.p??'',cvss:f.cvss??'',product:p?nameP(p):f.kev?nameP({vendor:f.kev.vendorProject,product:f.kev.product}):'',safe_from:p?[...p.safe].join('; '):'',published:(f.pub||'').slice(0,10),page:'https://nvd.nist.gov/vuln/detail/'+f.id});

/* ---------- list of flaws ---------- */
const rowOf=(f,run,extra)=>{const p=f.main||f.parts?.[0],d=kit.more('');d.classList.add('cyber-row');
  d.firstChild.replaceChildren(h('span',{className:'cyber-t'},h('strong',{textContent:f.id}),h('span',{textContent:facts(f)}),h('small',{textContent:[p?nameP(p):f.kev?nameP({vendor:f.kev.vendorProject,product:f.kev.product}):'',f.pub?day(f.pub):f.kev?'on the CISA list since '+day(f.kev.dateAdded):''].filter(Boolean).join(', ')})),kit.tag(LV[level(f)][0],level(f)==='now'?'bad':''));
  let made;d.ontoggle=()=>{if(!d.open||made)return;made=1;d.append(h('div',{className:'cyber-in'},extra&&para(extra),para(f.text||f.kev?.shortDescription||'Open the full check for details.'),p&&kit.kv([['Affected',few(p.bad,4)],['Safe from',few(p.safe,4)||'Not stated']]),kit.bar(btn('Full check',()=>{run(f.id).catch(()=>{});V.cyber.el.scrollTop=0}))))};return d};
const rows=(l,run,k=10)=>{const box=h('div',{className:'k-list'}),add=()=>{const i=box.querySelectorAll('.cyber-row').length;box.lastChild?.classList.contains('k-bar')&&box.lastChild.remove();box.append(...l.slice(i,i+k).map(f=>rowOf(f,run,f.say)));k=25;const left=l.length-box.querySelectorAll('.cyber-row').length;if(left>0)box.append(kit.bar(btn(`Show more (${left} left)`,add)))};add();return box};
const rank=(a,b)=>!!(b.kev||b.kevAdd)-!!(a.kev||a.kevAdd)||LV[level(b)][1]-LV[level(a)][1]||(b.epss?.p??-1)-(a.epss?.p??-1)||(b.cvss??-1)-(a.cvss??-1),newer=(a,b)=>String(b.pub||b.kev?.dateAdded||'').localeCompare(String(a.pub||a.kev?.dateAdded||''));
const sorted=(l,run)=>{const box=h('div'),B=[['Worst first',rank],['Newest first',newer]].map(([s,f],i)=>{const b=btn(s,()=>set(i,f));return b}),set=(i,f)=>{B.forEach((b,j)=>{b.classList.toggle('on',i===j);b.ariaPressed=String(i===j)});box.replaceChildren(rows([...l].sort(f),run))};set(0,rank);return[l.length>1&&h('div',{className:'chips'},...B),box]};

/* ---------- common products: what people type, the name to show, NVD's own product codes (o: marks an operating system), how the CISA list names it, and the words to search for if they differ from the name.
   NVD can answer "which flaws list this version" only when it is given a product code. The first two codes are used for that. Products not in this table get their code from the records found by name.
   Checked on 2026-12-30 against NVD's records of all 1,874 flaws on the CISA list. ---------- */
const KNOWN=[
 ['(google )?(chrome|chromium)( browser)?','Chrome','google:chrome','^google (chrom(e|ium)|dawn|skia|v8)|^webrtc'],
 ['(microsoft |ms )?edge( browser)?','Microsoft Edge','microsoft:edge_chromium','^microsoft edge|^google (chromium|dawn|skia)|^webrtc'],
 ['(microsoft |ms )?(internet explorer|msie|ie)','Internet Explorer','microsoft:internet_explorer','^microsoft (edge and )?internet explorer'],
 ['(mozilla )?firefox esr','Firefox ESR','mozilla:firefox@esr','^mozilla .*firefox','firefox'],
 ['(mozilla )?firefox( browser)?','Firefox','mozilla:firefox@-','^mozilla .*firefox'],
 ['(mozilla )?thunderbird','Thunderbird','mozilla:thunderbird','^mozilla .*thunderbird'],
 ['(apple )?safari','Safari','apple:safari','^apple .*safari'],
 ['(apple )?(ios|ipados|iphone os|(iphones?|ipads?)( \\d+\\w?)?( (pro|plus|max|mini|air|se))*)','iOS','o:apple:iphone_os','^apple .*\\bi(pad)?os\\b'],
 ['(apple )?(macos|mac ?os ?x|os x|mac|macbook( air| pro)?|imac)','macOS','o:apple:macos','^apple .*(macos|os x)'],
 ['(google )?android','Android','o:google:android','^android |^google pixel'],
 ['(f5 )?nginx( open source| oss)?','nginx','f5:nginx_open_source f5:nginx','^(f5 )?nginx( open source)?$'],
 ['(f5 )?nginx plus','NGINX Plus','f5:nginx_plus','^(f5 )?nginx plus$'],
 ['(apache )?(httpd|http server|http)|apache|apache2','Apache HTTP Server','apache:http_server','^apache (http server|apache)$'],
 ['(apache )?tomcat','Apache Tomcat','apache:tomcat','^apache tomcat$'],
 ['(apache )?struts ?2?','Apache Struts','apache:struts','^apache struts'],
 ['(apache )?log4j2?( core)?','Log4j','apache:log4j','^apache log4j'],
 ['(apache )?activemq','Apache ActiveMQ','apache:activemq','^apache activemq$'],
 ['openssl','OpenSSL','openssl:openssl','^openssl openssl$'],
 ['(openbsd )?openssh( server)?','OpenSSH','openbsd:openssh','^openbsd openssh$'],
 ['wordpress( core)?','WordPress','wordpress:wordpress','^wordpress (foundation )?(wordpress )?(core|wordpress)$','wordpress core'],
 ['drupal( core)?','Drupal','drupal:drupal','^drupal (drupal )?core$'],
 ['joomla!?','Joomla','joomla:joomla\\!','^joomla! joomla'],
 ['php','PHP','php:php','^php (group )?(php\\b|fastcgi)'],
 ['phpmyadmin','phpMyAdmin','phpmyadmin:phpmyadmin','^phpmyadmin'],
 ['(oracle )?mysql( server)?','MySQL','oracle:mysql_server oracle:mysql','^oracle mysql( server| cluster)?$'],
 ['mariadb( server)?','MariaDB','mariadb:mariadb','^mariadb'],
 ['postgres(ql)?','PostgreSQL','postgresql:postgresql','^postgresql'],
 ['redis( server)?','Redis','redis:redis','^redis(labs)? redis$|debian-specific redis'],
 ['mongodb( server)?','MongoDB','mongodb:mongodb','^mongodb( inc\\.?)? mongodb( and mongodb)?( server)?$'],
 ['(elastic )?elasticsearch','Elasticsearch','elastic:elasticsearch','^elastic elasticsearch'],
 ['(elastic )?kibana','Kibana','elastic:kibana','^elastic kibana'],
 ['(linux )?kernel|linux','Linux kernel','o:linux:linux_kernel','^(linux|android) (linux|kernel)'],
 ['sudo','Sudo','sudo_project:sudo','^sudo '],
 ['samba','Samba','samba:samba','^samba '],
 ['exim','Exim','exim:exim','^exim '],
 ['curl|libcurl','curl','haxx:curl haxx:libcurl','^(haxx|curl) (lib)?curl$'],
 ['git','Git','git-scm:git','^git git$'],
 ['jenkins','Jenkins','jenkins:jenkins','^jenkins( project)? jenkins'],
 ['gitlab( ce| ee)?','GitLab','gitlab:gitlab','^gitlab (gitlab( ce/ee)?$|community)'],
 ['(jetbrains )?teamcity','TeamCity','jetbrains:teamcity','^jetbrains teamcity'],
 ['docker( engine)?','Docker','docker:docker mobyproject:moby','^docker (docker|engine)( engine)?$'],
 ['docker desktop','Docker Desktop','docker:docker_desktop docker:desktop','^docker desktop'],
 ['kubernetes|k8s','Kubernetes','kubernetes:kubernetes','^kubernetes kubernetes$'],
 ['node(\\.?js)?','Node.js','nodejs:node.js','^node\\.?js (node|node\\.?js)$'],
 ['jquery','jQuery','jquery:jquery','^jquery jquery$'],
 ['(vmware )?spring framework','Spring Framework','vmware:spring_framework pivotal_software:spring_framework','^(vmware |spring )?spring framework'],
 ['python|cpython','Python','python:python','^python( software foundation)? c?python$'],
 ['(adobe )?(acrobat|reader|acrobat reader|acrobat (and|&) reader)( dc)?','Adobe Acrobat and Reader','adobe:acrobat_reader_dc adobe:acrobat_reader adobe:acrobat_dc adobe:acrobat','^adobe .*(acrobat|reader)','acrobat reader'],
 ['(adobe )?flash( player)?','Adobe Flash Player','adobe:flash_player','^adobe flash','flash player'],
 ['(adobe )?coldfusion','ColdFusion','adobe:coldfusion','^adobe coldfusion'],
 ['(adobe )?(magento|commerce|adobe commerce|commerce and magento|magento open source)','Adobe Commerce and Magento','adobe:commerce adobe:magento magento:magento','^adobe commerce','adobe commerce'],
 ['(citrix )?(netscaler|adc)( adc| gateway)?','NetScaler','citrix:netscaler_application_delivery_controller o:citrix:application_delivery_controller_firmware citrix:netscaler_gateway','^(citrix|netscaler|cloud software group) .*(netscaler|application delivery|\\badc\\b)'],
 ['(palo alto( networks)? )?pan-?os','PAN-OS','o:paloaltonetworks:pan-os','^palo alto networks (cloud ngfw|pan-os)'],
 ['(fortinet )?(fortios|fortigate)','FortiOS','o:fortinet:fortios','^fortinet .*fortios'],
 ['(fortinet )?fortimanager','FortiManager','fortinet:fortimanager','^fortinet .*fortimanager'],
 ['(fortinet )?fortiweb','FortiWeb','fortinet:fortiweb','^fortinet .*fortiweb'],
 ['(cisco )?ios xe','Cisco IOS XE','o:cisco:ios_xe','^cisco .*\\bxe\\b'],
 ['cisco ios','Cisco IOS','o:cisco:ios','^cisco .*\\bios\\b(?! x[er])'],
 ['(cisco )?asa( software)?','Cisco ASA','o:cisco:adaptive_security_appliance_software','^cisco .*(adaptive security appliance|\\basa\\b)','adaptive security appliance'],
 ['(vmware )?esxi?','VMware ESXi','o:vmware:esxi','vmware .*\\besxi?\\b','esxi'],
 ['(vmware )?vcenter( server)?','VMware vCenter','vmware:vcenter_server','vmware .*vcenter','vcenter'],
 ['(atlassian )?confluence( server| data center)?','Confluence','atlassian:confluence_data_center atlassian:confluence_server','^atlassian confluence'],
 ['(atlassian )?jira( server| data center| software)?','Jira','atlassian:jira_data_center atlassian:jira_server atlassian:jira','^atlassian jira'],
 ['(progress )?moveit( transfer)?','MOVEit Transfer','progress:moveit_transfer','^progress moveit'],
 ['(ivanti |pulse )?connect secure','Ivanti Connect Secure','ivanti:connect_secure pulsesecure:pulse_connect_secure','^(ivanti|pulse secure) .*connect secure','connect secure'],
 ['(ivanti )?(epmm|endpoint manager mobile|mobileiron)','Ivanti EPMM','ivanti:endpoint_manager_mobile','^ivanti .*(endpoint manager mobile|mobileiron)','endpoint manager mobile'],
 ['(f5 )?big-?ip','F5 BIG-IP','f5:big-ip_access_policy_manager f5:big-ip_local_traffic_manager','^f5 big-ip','big-ip'],
 ['(sonicwall )?sonicos','SonicOS','o:sonicwall:sonicos','^sonicwall sonicos'],
 ['(juniper )?junos( os)?','Junos OS','o:juniper:junos','^juniper junos os'],
 ['(rarlab )?winrar','WinRAR','rarlab:winrar','^rarlab winrar'],
 ['7-?zip','7-Zip','7-zip:7-zip','^7-zip'],
 ['(videolan )?vlc( media player)?','VLC','videolan:vlc_media_player','^videolan'],
 ['zoom( client| workplace)?','Zoom','zoom:workplace_desktop zoom:zoom zoom:workplace zoom:meetings','^zoom'],
 ['teamviewer','TeamViewer','teamviewer:teamviewer','^teamviewer'],
 ['(connectwise )?screenconnect','ScreenConnect','connectwise:screenconnect','^connectwise screenconnect'],
 ['roundcube( webmail)?','Roundcube','roundcube:webmail','^roundcube'],
 ['zimbra','Zimbra','synacor:zimbra_collaboration_suite zimbra:collaboration','^synacor zimbra|^zimbra'],
 ['webmin','Webmin','webmin:webmin','^webmin'],
 ['(veeam )?backup (&|and) replication|veeam','Veeam Backup & Replication','veeam:veeam_backup_\\&_replication','^veeam backup','veeam backup'],
 ['(oracle )?weblogic( server)?','WebLogic Server','oracle:weblogic_server','^oracle weblogic','weblogic'],
 ['(oracle )?(java|jre|jdk|java se)','Oracle Java','oracle:jre oracle:jdk','^oracle java','java se'],
 ['(oracle )?virtualbox','VirtualBox','oracle:vm_virtualbox','^oracle virtualbox'],
 ['(microsoft |ms )?exchange( server)?','Microsoft Exchange Server','microsoft:exchange_server','^microsoft exchange','exchange server'],
 ['(microsoft |ms )?sharepoint( server| foundation| enterprise server)?','Microsoft SharePoint','microsoft:sharepoint_server microsoft:sharepoint_enterprise_server','^microsoft sharepoint','sharepoint'],
 ['(?:microsoft |ms )?(?:sql server|mssql) (2016|2017|2019|2022|2025)','Microsoft SQL Server $1','microsoft:sql_server_$1','^microsoft sql server','sql server'],
 ['(microsoft |ms )?(sql server|mssql)','Microsoft SQL Server','microsoft:sql_server_2022 microsoft:sql_server_2019 microsoft:sql_server','^microsoft sql server','sql server'],
 ['(microsoft |ms )?(office|m365|365|office 365|microsoft 365)( apps)?','Microsoft Office','microsoft:office microsoft:office_long_term_servicing_channel microsoft:365_apps','^microsoft (office|word|excel|powerpoint|outlook|publisher)','microsoft office'],
 ['(microsoft |ms )?(office )?outlook','Microsoft Outlook','microsoft:outlook','^microsoft (office )?outlook','microsoft outlook'],
 ['(microsoft |ms )?(office )?word','Microsoft Word','microsoft:word','^microsoft (office )?word','microsoft word'],
 ['(microsoft |ms )?(office )?excel','Microsoft Excel','microsoft:excel','^microsoft (office )?excel','microsoft excel'],
 ['(microsoft )?(iis|internet information (services|server))','Microsoft IIS','microsoft:internet_information_services microsoft:internet_information_server','^microsoft internet information','internet information'],
 ['(microsoft )?(\\.net|dotnet) framework','.NET Framework','microsoft:.net_framework','^microsoft \\.net framework','.net framework'],
 ['(microsoft )?asp\\.net( core)?','ASP.NET Core','microsoft:asp.net_core','^microsoft asp\\.net','asp.net core'],
 ['(microsoft )?(\\.net|dotnet)( core)?','.NET','microsoft:.net microsoft:.net_core','^microsoft \\.net( core)?\\b(?! framework)','.net'],
 ['(microsoft )?(visual studio code|vs ?code)','Visual Studio Code','microsoft:visual_studio_code','^microsoft visual studio code'],
];
/* Windows. NVD files every edition on its own and CISA only says "Windows". The build number that winver shows gives the edition and allows an exact check. */
const BUILD={10240:'10_1507',14393:'10_1607',17763:'10_1809',18363:'10_1909',19041:'10_2004',19042:'10_20h2',19043:'10_21h1',19044:'10_21h2',19045:'10_22h2',22000:'11_21h2',22621:'11_22h2',22631:'11_23h2',26100:'11_24h2',26200:'11_25h2',26300:'11_26h2',28000:'11_26h1'};
function windows(s){
  let build='';s=s.replace(/^(microsoft |ms )/,'').replace(/^win(?=\d| )/,'windows').replace(/[ ,(]*\b(?:os )?(?:build |version )?(?:10\.0\.)?(\d{5})(\.\d{1,5})\)?/,(_,a,b)=>{build=a+b;return''}).replace(/\b(home|pro|professional|enterprise|education|ltsc|x64|x86|(64|32)-?bit|standard|datacenter|sp\d|service pack \d)\b/g,'').replace(/\s+/g,' ').trim();
  const m=/^windows ?(server)? ?(xp|vista|\d+(?:\.\d)?)? ?(r2)?,? ?(?:version |edition )?(\d\dh\d|1[5-9]\d\d|2004)?$/.exec(s);if(!m)return null;
  const by=BUILD[build.split('.')[0]],[,srv,no,r2,ed]=m;let c;
  if(srv)c=no?'server_'+no+(ed?'_'+ed:''):{14393:'server_2016',17763:'server_2019',20348:'server_2022',25398:'server_2022_23h2',26100:'server_2025'}[build.split('.')[0]];
  else if(no==='10'||no==='11'||!no&&by)c=ed?no+'_'+ed:by||(no==='11'?'11_25h2':'10_22h2');else c=no;
  const say=c?'Windows '+c.replace('server_','Server ').replace(/_/g,' ').replace(/\b\d\dh\d\b/,x=>x.toUpperCase()).replace('xp','XP').replace('vista','Vista')+(r2?' R2':''):srv?'Windows Server':'Windows';
  const re=new RegExp(!c?'^microsoft windows'+(srv?' server':''):'^microsoft windows '+(srv?c.replace('server_','server ').replace('_',', ')+(r2?' r2':''):c.replace(/_(.*)/,(_,e)=>' version '+(e==='23h2'?'(23h2|22h3)':e))).replace('.','\\.')+(r2||!srv?'\\b':'( \\(server core|$| service pack| edition)'),'i');
  return{win:1,all:!c,name:say,ver:build&&c?'10.0.'+build:'',codes:['o:microsoft:windows_'+(c||(srv?'server_2022':'11_25h2'))+(r2?':r2':'')],words:'windows',rec:p=>re.test(p.vendor+' '+p.product),kev:x=>/^microsoft (windows|win32k|smb|dwm|graphics|directx|mshtml|smartscreen|active directory|netlogon|internet key|enhanced|xml core)/i.test(x.vendorProject+' '+x.product),
    guess:!c||!srv&&/^1[01]$/.test(no||'')&&!ed&&!by,pick:!c?srv?['Windows Server 2025','Windows Server 2022','Windows Server 2019','Windows Server 2016']:['Windows 11 25H2','Windows 11 24H2','Windows 10 22H2','Windows Server 2022','Windows Server 2019']:/^1[01]$/.test(no||'')&&!ed&&!by?(no==='11'?['26H2','24H2','23H2']:['21H2','1809','1607']).map(x=>`Windows ${no} ${x}`):null};
}
const known=q=>{const s=q.toLowerCase().replace(/\s+/g,' ').trim(),w=windows(s);if(w)return w;
  let m;const k=KNOWN.find(x=>{const re=x.re||=new RegExp('^(?:'+x[0]+')$');return m=re.exec(s)||re.exec(s.replace(/[_-]/g,' '))});if(!k)return null;
  const f=x=>x.replace('$1',m[1]||''),re=new RegExp(k[3],'i'),L=f(k[2]).split(' '),makers=new Set(L.map(c=>comps(c.replace(/^o:/,''))[0])),last=new RegExp('\\b'+f(k[1]).split(' ').at(-1).replace(/[^a-z0-9]/gi,'.')+'\\b','i');
  return{name:f(k[1]),codes:L.map(c=>(/^o:/.test(c)?'':'a:')+c.split('@')[0]),ed:L[0].split('@')[1]||'',words:(k[4]||f(k[1])).toLowerCase(),rec:p=>[p.vendor+' '+p.product,p.vendor.split(/[ ,]/)[0]+' '+p.product].some(x=>re.test(x)&&(k[1]!=='Firefox'||!/esr/i.test(p.product))&&(k[1]!=='Firefox ESR'||/esr/i.test(p.product))),
    kev:x=>re.test(x.vendorProject+' '+x.product)||/^multiple products$/i.test(x.product)&&makers.has(x.vendorProject.toLowerCase())&&last.test(x.vulnerabilityName+' '+x.shortDescription)}};   // CISA sometimes files a flaw under "Multiple Products" and names them only in the text

/* ---------- a product ---------- */
const ALSO={log4j:'log4j2'},DISTRO=/ubuntu|debian|\bdeb\d|\+deb|centos|red ?hat|rhel|fedora|\bel\d|suse|amzn|alpine/i;
const word=(s,w)=>new RegExp('(^|[^a-z0-9])('+w.replace(/[.*+?^${}()[\]\\]/g,'\\$&')+')','i').test(s);
/* "Chrome 120.0.1", "nginx/1.18.0 (Ubuntu)", "OpenSSH_8.2p1", "Exchange Server 2019 CU12" -> name and version. "Windows 11" keeps its number, because it is part of the name.
   part: what follows the version (p1, -h1, CU12). round: only a whole number was given */
function split(v){
  v=v.trim();if(known(v))return{q:v,ver:'',part:'',round:false};
  const t=v.replace(/[@\/_](?=v?\d)/gi,' '),tidy=x=>x.replace(/[\s,:]+(v|ver|version)?\.?$/i,'').trim();
  const m=/^(.*?[a-z].*?)[\s-]+(?:v|ver|version)?\.?\s*(\d+(?:\.\d+)+)((?:z[a-z]|[a-z])(?![a-z0-9]))?(.*)$/i.exec(t);
  if(m){let q=tidy(m[1]),ver=m[2]+(m[3]||''),part=m[4];
    const more=/^(\(\d+[a-z0-9.]*\)[a-z0-9.]*)/i.exec(part)||/netscaler|citrix|\badc\b/i.test(q)&&/^(-\d+\.\d+)/.exec(part);if(more){ver+=more[1].toLowerCase();part=part.slice(more[1].length)}   // Cisco 15.2(4)E, NetScaler 13.1-49.15
    return{q,ver,part:part.trim(),round:/^\.x/i.test(part)}}
  const z=/^(.+?)[\s-]+((?:cu|sp|kb|build|update|u) ?\d[\w.]*)$/i.exec(t),b=z?z[1]:t,w=/^(.*?[a-z].*?)[\s-]+(v|version\s*)?(\d{1,4})(\.x|u\d+)?$/i.exec(b);
  if(w&&(w[2]||w[4]||known(tidy(w[1]))))return{q:tidy(w[1]),ver:w[3],part:(z?z[2]:/^u/i.test(w[4]||'')?w[4]:''),round:+w[3]<1900};
  return{q:b===t?v:b,ver:'',part:z?z[2]:'',round:false};
}
/* how NVD writes that version: 120 is 120.0, 2019 CU12 is 2019:cumulative_update_12, Java 8u401 is 1.8.0:update401, 15.2(4)e is 15.2\(4\)e */
function nvdVer(kn,ver,part,round){
  const u=/^[\s-]*(?:(h\d+)|(r\d+(?:-s\d+)?)|sp ?(\d)|cu ?(\d+)|(?:u|update ?)(\d+[a-z]?)|(\d{1,3}))\b/i.exec(part)||[],nm=kn?.name||'';let v=round?ver+'.0':ver,up='';
  if(nm==='Oracle Java'&&/^(1\.8(\.0)?|8(\.0)?)$/.test(ver)){v='1.8.0';if(u[5]||u[6])up='update'+(u[5]||u[6])}
  else if(nm==='PAN-OS')up=u[1];else if(nm==='Junos OS')up=u[2];else if(nm==='VMware ESXi')up=u[5]&&'update_'+u[5];else if(nm==='Microsoft Exchange Server')up=u[4]&&'cumulative_update_'+u[4];else if(/^Microsoft (Office|SharePoint)/.test(nm))up=u[3]&&'sp'+u[3];
  return{v:v.toLowerCase().replace(/[^a-z0-9._-]/g,'\\$&'),up:(up||'').toLowerCase()};
}
/* Every flaw NVD files under exactly this version, compared by NVD itself. NVD reads 6.4 as older than 6.4.0, so a version with two parts is asked both ways.
   Above 500 flaws, the exploited and the critical ones are asked for as well */
async function listed(codes,kn,ver,part,round){
  const o={total:0,l:[],full:true,lost:'',used:false},{v,up}=nvdVer(kn,ver,part,round),two=/^\d+\.\d+$/.test(v)&&!up,ed=kn?.ed;let bad,miss=0;
  const name=(c,v,up)=>c+':'+v+(up||ed?':'+(up||'*'):'')+(ed?':*:*:'+ed:''),take=d=>{o.old||=d.old;o.l.push(...d.l)};
  await Promise.all(codes.map(async c=>{try{
    let cpe=name(c,two&&codes.length>1?v+'.0':v,up),d=await nvd({cpe,kind:'all'});if(up){if(d.total)o.used=true;else{cpe=name(c,v);d=await nvd({cpe,kind:'all'})}}
    take(d);o.total+=d.total;
    if(d.total>d.l.length){o.full=false;for(const r of await Promise.all(['kev','crit'].map(kind=>tried(nvd({cpe,kind})))))r.v?take(r.v):o.lost=r.e}
    else if(two&&codes.length<2){const r=await tried(nvd({cpe:name(c,v+'.0'),kind:'all'}));if(r.v){take(r.v);if(r.v.total>r.v.l.length)o.full=false}else o.lost=r.e}
  }catch(e){bad=e;miss++;o.lost=e.message}}));
  if(miss===codes.length)throw bad;
  o.read=new Set(o.l.map(f=>f.id)).size;if(o.full)o.total=o.read;return o;
}
/* Is this record about the product itself, or an add-on or a different product that only shares a word? */
const toks=s=>s.toLowerCase().split(/[^a-z0-9.+#]+/).filter(Boolean),sq=s=>s.toLowerCase().replace(/[^a-z0-9.+#]/g,'');
const GEN=new Set('core software os project web browser cms app desktop version edition server the by and inc firmware enterprise community oss open source client pro professional standard for windows macos linux android ios ce ee lts'.split(' '));
const ADDON=/\b(plugins?|themes?|extensions?|add-?ons?|widgets?|connectors?|modules?|sdk)\b/i;
const run_=(t,w,seen)=>{for(let i=0;i<t.length;i++)for(let j=i+1;j<=Math.min(t.length,i+4);j++)if(t.slice(i,j).join('')===w){if(seen)for(let k=i;k<j;k++)seen.add(k);return true}return false};   // "d-link" is found in "D-Link" and in "dlink"
const same=(p,W,also)=>{const pt=toks(p.product),vt=toks(p.vendor),seen=new Set();
  return pt.length>0&&W.every(w=>[w,...also].map(sq).some(s=>[run_(pt,s,seen),run_(vt,s)].some(Boolean)))&&pt.every((x,i)=>seen.has(i)||also.includes(x)||GEN.has(x)&&!W.includes('windows')||vt.includes(x)&&!W.some(w=>run_(vt,sq(w))))};
const near=(p,W,q)=>{const s=p.vendor+' '+p.product;if(!W.length||!W.every(w=>word(s,w)))return false;if(ADDON.test(p.product)&&!ADDON.test(q))return false;const pt=toks(p.product);if(new RegExp('\\b(for|with|on|in|to)\\b.*'+W[0].replace(/[^a-z0-9]/g,'.'),'i').test(p.product))return false;const vt=toks(p.vendor);return vt.length<4&&W.every(w=>vt.includes(w))||word(p.product.trim().split(/\s+/)[0],W[0])&&pt.length<=7||W.length>1};
const major=v=>+String(v||'').split('.')[0];

async function product(v,{paint,live,run}){
  const{q:typed,ver:said,part,round}=split(v),kn=known(typed),ver=kn?.ver||said,q=kn?.name||typed,lq=(kn?.words||q).toLowerCase(),W=lq.split(/[\s/]+/).filter(Boolean),full=part&&num(ver+part)?ver+part:ver,names=W.filter(w=>!/^\d+$/.test(w)),also=(ALSO[names[0]]||'').split('|').filter(Boolean);
  let wide=!kn&&names.length&&names.length<W.length?q.split(/\s+/).filter(x=>!/^\d+$/.test(x)).join(' '):'';   // CISA may list a product without the number in its name
  paint(kit.wait('Asking NVD and CISA about '+q));
  const mineOf=l=>l.filter(p=>kn?.codes.includes(p.part+':'+p.code)&&!kn.win&&(!kn.ed||(kn.ed==='esr')===(p.ed==='esr'))||(!ADDON.test(p.product)||ADDON.test(q))&&(kn?kn.rec(p):same(p,W,also)));   // the parts of a record that are about this product
  const none=Promise.resolve({v:null}),A=tried(mentions(lq)),code=kn?.codes[0];
  let[k,a,c,j,x]=await Promise.all([tried(kevList()),A,ver?none:kn?tried(nvd({cpe:code,kind:'crit'})):A.then(r=>r.v?.from?tried(worst(lq)):{v:null}),ver||!kn?none:tried(nvd({cpe:code,kind:'kev'})),ver&&kn?tried(listed(kn.codes.slice(0,2),kn,ver,part,round)):null]);
  if(!live())return'';
  if(ver&&!x&&a.v){   // not in our table: take the product code from the records found by name
    const m=new Map();for(const f of a.v.l)for(const p of mineOf(f.list))if(p.code)m.set(p.part+':'+p.code,(m.get(p.part+':'+p.code)||0)+1);
    const best=[...m].sort((x,y)=>y[1]-x[1])[0];if(best)x=await tried(listed([best[0]],kn,ver,part,round));if(!live())return'';
  }
  const all=new Map(),add=(l,at)=>{for(const f of l||[])if(!f.rejected){const o=all.get(f.id);all.set(f.id,{...f,at:at||!!o?.at})}};add(a.v?.l);add(c.v?.l);add(j.v?.l);add(x?.v?.l,true);
  /* the exploited ones: those CISA names, and those whose NVD record names the product. For one Windows edition only NVD can tell */
  const edition=kn?.win&&!kn.all,inNvd=new Set([...(j.v?.l||[]),...(x?.v?.l||[])].map(f=>f.id)),only=edition&&(j.v||x?.v),hit=x=>{if(kn)return kn.kev(x);const p={vendor:x.vendorProject,product:x.product};return near(p,names,lq)||same(p,names,also)||names.length===1&&also[0]&&word(x.vendorProject+' '+x.product,also[0])};
  const kin=(k.v?.l||[]).filter(x=>inNvd.has(x.cveID)||!only&&hit(x)).sort((x,y)=>y.dateAdded.localeCompare(x.dateAdded));if(edition&&!only)wide='Windows';
  if(a.e&&(!c.v&&!x?.v)&&!kin.length)throw Error(`Could not check ${q}. NVD ${a.e}${k.e?', and the CISA list '+k.e:''}.`);
  const sure=!!x?.v&&(x.v.full||!x.v.lost),need=ver&&x?.v&&!x.v.full?[]:kin.filter(x=>!all.has(x.cveID)).slice(0,80).map(x=>x.cveID);   // details of exploited flaws found by CISA's name only
  paint(kit.wait('Ranking by real risk'));
  const more=need.length&&!(a.e&&!x?.v)?await tried(nvdIds(need)):{v:[]};if(!live())return'';add(more.v);
  for(const x of kin)if(!all.has(x.cveID))all.set(x.cveID,{id:x.cveID,text:'',vec:{},ssvc:{},parts:[],list:[],cvss:null,refs:[],cwe:[],stub:true});
  const L=[...all.values()],kinSet=new Set(kin.map(x=>x.cveID)),old=f=>Date.now()-new Date(f.kev?.dateAdded||f.pub||0)>14*DAY;
  for(const f of L){
    f.kev=k.v?.m.get(f.id);const own=mineOf(f.parts),own2=mineOf(f.list);f.own=own.length+own2.length>0||f.at;f.main=own[0]||own2[0]||f.parts.find(p=>near(p,W,lq));f.fit=null;f.vague=false;
    if(!ver)continue;
    const h=[...own,...own2].map(p=>hits(p,full)),edge=kn?.name==='Microsoft Edge'&&!f.at?f.parts.filter(p=>/^chrom/i.test(p.product)).flatMap(p=>p.r.map(r=>major(r[1]))).filter(Boolean):[];
    if(f.at||h.includes('yes')&&!closed(own,own2,full))f.fit='yes';
    else if(edge.length){const m=Math.max(...edge);f.fit=major(ver)<m?'yes':major(ver)>m?'no':null}   // Edge has the same main number as the Chromium it is built on
    else if(sure&&(own2.length||f.stub&&kn&&old(f)))f.fit='no';   // NVD has read this record and does not list the version
    else if(h.includes('no')&&!own.some(p=>hits(p,full)===null))f.fit='no';
    if(f.fit==='yes'&&!f.kev&&Date.now()-new Date(f.pub)>730*DAY){const r=[...own,...own2];f.vague=own2.some(p=>p.any)&&!r.some(p=>hits(p,full)==='yes'&&(p.eq.size||p.rest.length||p.r.some(b=>!(b[0]==='0'&&b[1]==null))))}   // old records that name no version at all
  }
  if(!L.length){paint(kit.note(`None found. NVD and the CISA list have no flaws that mention ${q}. Check the spelling, or try the maker’s name. This does not prove the product is safe.`));return'No flaws found for '+q}
  const exact=!!kn||L.some(f=>f.own),mine=L.filter(f=>(exact&&!wide?f.own:f.main)||kinSet.has(f.id)&&!(wide&&f.parts.length)),mineSet=new Set(mine),other=L.filter(f=>!mineSet.has(f)).sort((a,b)=>!!b.kev-!!a.kev||newer(a,b));
  const e=await tried(epssAll([...mine.filter(f=>f.fit!=='no'||f.kev),...other.slice(0,100)].map(f=>f.id)));if(!live())return'';for(const f of L)f.epss=e.v?.get(f.id);
  const yes=ver?mine.filter(f=>f.fit==='yes'&&!f.vague):[],vague=ver?mine.filter(f=>f.vague):[],no=ver?mine.filter(f=>f.fit==='no'):[],rest=ver?mine.filter(f=>f.fit==null):[];
  const pick=new Map();if(!mine.some(f=>f.own))for(const f of mine)if(f.main){const m=nameP(f.main).trim();if(m.length<=44&&/^[a-z0-9][a-z0-9 .+#_\/-]+$/i.test(m)){const key=f.main.product.toLowerCase().replace(/[^a-z0-9]/g,''),o=pick.get(key)||[m,0];o[1]+=f.kev?6:1;pick.set(key,o)}}
  const picks=kn?.pick||[...pick.values()].sort((x,y)=>y[1]-x[1]).slice(0,8).map(x=>x[0]);if(!kn?.pick&&picks.length<2&&!ver)picks.length=0;
  const recent=kin.filter(x=>Date.now()-new Date(x.dateAdded)<90*DAY),hot=yes.filter(f=>level(f)==='now'),soon=(ver?yes:mine).filter(f=>level(f)==='soon').length,ransom=(ver?hot.map(f=>f.kev):kin).filter(x=>x?.knownRansomwareCampaignUse==='Known').length;
  const lost=[k.e&&'the CISA exploited list, which '+k.e,a.e&&'the newest flaws, NVD '+a.e,c.e&&'the most severe flaws, NVD '+c.e,j.e&&'the full details of exploited flaws, NVD '+j.e,more.e&&'details of some exploited flaws, NVD '+more.e,e.e&&'the chance of attack, EPSS '+e.e,e.v?.part&&'the chance of attack for some flaws, because EPSS did not answer every request',(x?.e||x?.v?.lost)&&`the full list for version ${ver}, NVD ${x.e||x.v.lost}`].filter(Boolean);
  /* the newest fixed version, and the newest one in the same line (9.0.x) when no record for this version still counts it */
  const ours=mine.filter(f=>f.own),line=/^\d+\.\d+(?=\.)/.exec(ver)?.[0],top=newestFix(ours,ver),stay=line&&newestFix(ours,ver,line+'.'),
    clear=x=>yes.every(f=>{const h=[...mineOf(f.parts),...mineOf(f.list)].map(p=>hits(p,x));return h.includes('no')&&!h.includes('yes')});
  const upTo=top?` The newest fixed version in these records is ${top}${stay&&stay!==top&&clear(stay)?`, or ${stay} if you stay on ${line}`:''}. There may be a newer one.`:'';
  let w,t,s;
  if(ver&&hot.length){w='Now';t=`Update ${q} now`;s=`${n(hot.length,'flaw')} that attackers are known to use ${hot.length===1?'affects':'affect'} version ${ver}, going by its number.${upTo}`}
  else if(ver&&yes.length){w=soon?'Soon':'Plan';t=`Update ${q}`;s=`${n(yes.length,'flaw')} ${yes.length===1?'affects':'affect'} version ${ver}, going by its number. ${k.e?'The CISA list did not answer, so some may be under attack.':(yes.length===1?'It is not':'None is')+' on the CISA list of known attacks, which does not prove there were none.'}${upTo}`}
  else if(ver&&!kn&&picks.length){w='Pick one';t=`Several products match ${q}`;s=`Version ${ver} can only be checked against one of them.`}
  else if(ver&&(!x||x.e)){w='Unclear';t=`Version ${ver} could not be fully checked`;s=x?'NVD did not give us its full list for this version, so flaws may be missing here. Try again in a minute.':'We could not match this name to a product in NVD, so only the newest flaws were compared. Check the spelling, or look on the maker’s page.'}
  else if(ver&&a.e){w='Unclear';t=`Version ${ver} was only partly checked`;s='NVD lists nothing for exactly this version, but did not tell us about the newest flaws. Try again in a minute.'}
  else if(ver){w='Check';t=`Nothing listed for version ${ver}`;s=`NVD lists no flaw for exactly this version, and none of the newest ones we compared names it. ${rest.length?`We could not compare ${rest.length} of them. `:''}This is not proof that it is safe: some records name no version, old versions often stop being checked, and new flaws take days to be listed.`}
  else if(recent.length){w='Now';t=`Attackers are using flaws in ${wide||q}`;s=`${wide?`CISA lists ${wide} as a whole, not ${q} alone. It`:'CISA'} added ${recent.length} in the last 90 days, most recently on ${day(recent[0].dateAdded)}. Make sure every copy is on the latest version today.`}
  else if(kin.length){w='Keep current';t=`Attackers have used ${n(kin.length,'flaw')} in ${wide||q}`;s=`${wide?`CISA lists ${wide} as a whole, not ${q} alone. `:''}None was added to the CISA list in the last 90 days. The latest was on ${day(kin[0].dateAdded)}. If your copy has not been updated since then, update now.`}
  else if(k.e){w='Unclear';t='Known attacks could not be checked';s='The CISA list did not answer. The flaws below are ranked by chance of attack and severity only.'}
  else if(!mine.length){w='None found';t=`No flaws listed under the name ${q}`;s=`${n(other.length,'flaw')} in other products ${other.length===1?'mentions':'mention'} it. They are below. This does not prove the product is safe.`}
  else if(a.e||c.e){w='Unclear';t=`${q} was only partly checked`;s='NVD did not answer every question, so important flaws may be missing below. Try again in a minute.'}
  else{w=soon?'Soon':'Routine';t=`No attacks on the CISA list for ${q}`;s=`Attacks can happen without being on that list. ${soon?`${n(soon,'flaw')} we checked could still be attacked soon, so update within a week.`:'Install updates as they come out.'}`}
  const own=newestFix(mine.filter(f=>f.own&&Date.now()-new Date(f.pub)<120*DAY)),keptAt=[a.v,c.v,j.v,x?.v].find(d=>d?.old)?.old;
  const cover=[a.v&&a.v.l.length>0&&(a.v.from?`the newest ${a.v.l.length.toLocaleString()} of ${n(a.v.total,'flaw')} that mention “${lq}”`:`all ${n(a.v.total,'flaw')} that mention “${lq}”`),c.v?.l.length>0&&`${c.v.l.length<c.v.total?'the newest '+c.v.l.length.toLocaleString()+' of ':'all '}${c.v.total.toLocaleString()} rated critical${kn?' for '+q:''}`,
    x?.v&&(x.v.full?`all ${n(x.v.total,'flaw')} NVD lists for version ${ver}`:`${x.v.read.toLocaleString()} of about ${x.v.total.toLocaleString()} flaws NVD lists for version ${ver}${x.v.lost?'':', with every exploited and critical one'}`),kin.length>0&&`${n(kin.length,'flaw')} on the CISA list`].filter(Boolean);
  const total=ver?x?.v&&!x.v.full?x.v.total:yes.length:0,stats=ver?[[k.e?'?':hot.length,k.e?'Exploited: not checked':'used by attackers'],[k.e?'?':ransom,'used in ransomware'],[total,`listed for ${ver}`]]
    :[[k.e?'?':kin.length,k.e?'Exploited: not checked':'used by attackers'],[k.e?'?':ransom,'used in ransomware'],a.v?[a.v.total,`flaws mention “${lq}”`]:['?','Newest flaws: not checked']];
  const lists=ver?[yes.length>0&&kit.card(`Affects ${ver}, going by its number`,...sorted(yes,run)),rest.length>0&&kit.card('Could not compare versions',para('These records do not give version numbers we can compare safely. Check them by hand.'),...sorted(rest,run)),
      vague.length>0&&kit.card('Old records that name no version',kit.more(n(vague.length,'flaw'),para('NVD counts every version for these, because nobody wrote down which ones are affected. Most were fixed long ago.'),...sorted(vague,run))),no.length>0&&kit.card(`Not listed for ${ver}`,kit.more(n(no.length,'flaw'),...sorted(no,run)))]
    :[mine.length>0&&kit.card('Flaws, ranked by real risk',...sorted(mine,run))];
  const plain=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),read=[kn&&!plain(q).includes(plain(typed))&&!plain(typed).includes(plain(q))&&!kn.win&&`We read “${typed}” as ${q}.`,part&&!ver&&`We looked at ${q} as a whole, not ${part} alone.`,part&&ver&&!round&&!x?.v?.used&&(DISTRO.test(part)?`Your copy seems to come from a Linux maker (“${part}”). They often fix flaws without changing the main number, so some of these may be fixed in yours.`:!/^\((unix|win32|win64)\)$/i.test(part)&&`We compared ${ver}, without “${part}”. Fixes in that part of the number are not counted.`),round&&ver&&`We read this as version ${ver}.0. Give the full number for a closer check.`,
    kn?.win&&(kn.all?`${q} is many products. Pick yours for an exact answer.`:kn.guess&&`You did not say which edition, so this is ${q.split(' ').at(-1)}.`),kn?.win&&!ver&&!kn.all&&'For an exact check add the build number. Press the Windows key and R, then type winver to see it.'].filter(Boolean).join(' ');
  const egVer=example(mine);
  paint(lead(w,t,para(s),read&&para(read),keptAt&&para(`NVD is not answering now, so this uses its answer from ${new Date(keptAt).toLocaleString()}.`),picks.length>0&&(!ver||!kn)&&h('div',{},para(kn?.pick?'Other editions':ver?'Which one do you use?':`Several products match ${q}. Which one do you use?`),h('div',{className:'chips'},...picks.map(m=>btn(m,()=>run(m+(ver?' '+ver:'')))))),
      !ver&&own&&!kn?.win&&para(`The newest fixed version in recent records is ${own}. There may be a newer one.`),!ver&&!picks.length&&mine.length>0&&!kn?.win&&para(`Add your version number after the name for a closer check${egVer?`, such as ${q} ${egVer}`:''}.`,'cyber-dim')),
    missed(lost),(lost.length>0||x?.e)&&again(run,v),kit.stats(stats),lists,
    other.length>0&&kit.card('Other products that mention it',kit.more(n(other.length,'flaw'),para('Often add-ons, or products that include it.'),...sorted(other,run))),
    kit.bar(kevPage(kn?.win?'Microsoft Windows':wide||q)),
    kit.more('What was checked, and sources',para(`We looked at ${and(cover)||'the CISA list'}. Flaws outside these are not in the list.`),para('Order: known attacks first, then chance of attack in 30 days, then severity. '+RULE),ver&&para('NVD compares the version number with the range in each record. Some systems, such as Ubuntu and Red Hat, fix flaws without changing the number, so a fixed copy can still show up here. Since April 2026 NVD fills in product lists only for the most important flaws. For the others we compare the maker’s own list.'),srcLine(a.v||c.v||x?.v?'NVD, '+day(new Date().toISOString()):'',S.kev(k.v),S.epss(e.v&&[...e.v.values()][0]?.date))),para(NOTE,'cyber-dim'),
    kit.exports('flaws-'+(q+(ver?' '+ver:'')).toLowerCase().replace(/[^a-z0-9]+/g,'-'),[...L].sort(rank).map(f=>({...out(f),about:mineSet.has(f)?q:'another product that mentions it',...(ver?{['affects_'+ver]:f.vague?'record names no version':f.fit||'unknown'}:{})}))));
  return`${t}. ${n(ver?yes.length:mine.length,'flaw')} ranked`;
}
/* the highest version that these records call fixed, above `than` if given */
const newestFix=(l,than,line='')=>l.filter(f=>f.main).flatMap(f=>[...f.main.safe]).filter(x=>num(x)&&x.startsWith(line)&&(x.includes('.')||/^\d{2,3}$/.test(x))&&!/^20\d\d(\.|$)/.test(x)&&(!than||cmp(x,than)>0)).sort(cmp).at(-1)||'';
const example=l=>l.filter(f=>f.main).flatMap(f=>[...f.main.safe]).filter(x=>num(x)&&x.includes('.')).sort(cmp).at(-1)||'';

/* ---------- an IP address ---------- */
const SPECIAL=[[/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/,'a private address','It is used inside homes and offices and means nothing on the internet. Look at your own router or network to find the device.'],[/^127\./,'your own device','It always points back to the machine that uses it.'],[/^169\.254\./,'a self-assigned address','A device uses it when it cannot get a proper address from the network.'],[/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,'a shared provider address','Internet providers use it inside their own networks.'],[/^(0\.|22[4-9]\.|2[34]\d\.|25[0-5]\.|192\.0\.2\.|198\.51\.100\.|203\.0\.113\.|198\.1[89]\.)/,'a reserved address','It is set aside for special uses and does not belong to a server on the internet.'],[/^(::1?$|fe[89ab]|f[cd]|ff|2001:db8:)/,'a private or reserved address','It does not belong to a server on the internet.']];
const DNSIP={'1.1.1.1':'Cloudflare','1.0.0.1':'Cloudflare','8.8.8.8':'Google','8.8.4.4':'Google','9.9.9.9':'Quad9','149.112.112.112':'Quad9','208.67.222.222':'OpenDNS','208.67.220.220':'OpenDNS','2606:4700:4700::1111':'Cloudflare','2001:4860:4860::8888':'Google'};
const PORT={21:['File transfer (FTP)','sends passwords unprotected'],23:['Remote control (Telnet)','sends passwords unprotected'],445:['Windows file sharing','should not face the internet'],139:['Windows file sharing','should not face the internet'],1433:['Database (SQL Server)','should not face the internet'],3306:['Database (MySQL)','should not face the internet'],5432:['Database (PostgreSQL)','should not face the internet'],3389:['Remote desktop','a common way in for ransomware'],5900:['Remote screen (VNC)','should not face the internet'],6379:['Database (Redis)','should not face the internet'],9200:['Search database','should not face the internet'],27017:['Database (MongoDB)','should not face the internet'],11211:['Cache (Memcached)','should not face the internet'],2375:['Docker control','should not face the internet'],22:['Remote login (SSH)'],25:['Mail'],53:['DNS'],80:['Website'],443:['Secure website'],110:['Mail (POP3)'],143:['Mail (IMAP)'],465:['Mail'],587:['Mail'],993:['Mail'],995:['Mail'],123:['Clock (NTP)'],8080:['Website'],8443:['Secure website']};
const shodan=ip=>once('idb'+ip,async()=>{let r;try{r=await fetch('https://internetdb.shodan.io/'+ip,{signal:AbortSignal.timeout(8000)})}catch{throw Error('did not answer')}if(r.status===404)return null;if(!r.ok)throw Error(r.status===429?'is refusing requests for now, try again in a minute':'did not answer');const d=await r.json();return{ports:(d.ports||[]).filter(Number.isInteger),tags:(d.tags||[]).map(String),vulns:(d.vulns||[]).filter(x=>CVE.test(x))}});   // names of machines are not kept
async function address(ip,{paint,live,run}){
  const sp=SPECIAL.find(x=>x[0].test(ip));if(sp){paint(lead('Not public',`${ip} is ${sp[1]}`,para(sp[2])));return`${ip} is ${sp[1]}`}
  const six=ip.includes(':'),[a,d,k]=await Promise.all([six?{v:null}:tried(once('ip'+ip,()=>ask('/api/t/cyber_ip?ip='+ip),6e5)),tried(shodan(ip)),tried(kevList())]);
  const V=(d.v?.vulns||[]),e=V.length?await tried(epssAll(V)):{};if(!live())return'';
  const x=a.v,tor=x?.tor,li=x?.lists,vp=x?.vpn,none={state:'down'},T=tor||none,B=li||none,N=vp||none,dns=DNSIP[ip];
  if(!six&&[T,B,N].every(q=>q.state!=='ok')&&d.e)throw Error('Could not check this address. None of the lists answered. Try again in a minute.');
  const fl=V.map(id=>({id,text:'',vec:{},ssvc:{},parts:[],cvss:null,epss:e.v?.get(id),kev:k.v?.m.get(id)})),kv=fl.filter(f=>f.kev).length;
  const risky=(d.v?.ports||[]).filter(p=>PORT[p]?.[1]),lost=[!six&&T.state!=='ok'&&'the Tor list',!six&&B.state!=='ok'&&'the attack lists',!six&&N.state!=='ok'&&'the VPN list',d.e&&'past scans, InternetDB '+d.e,k.e&&V.length&&'the CISA list, which '+k.e,e.e&&'chance of attack, EPSS '+e.e].filter(Boolean);
  let w,t,s,todo;
  if(dns&&!(B.count>0)){w='Known';t=`A public name server run by ${dns}`;s='Most devices use one of these to find websites. Seeing it in your logs is normal.';todo=['Do not block it, unless your network has its own rule about name servers.']}
  else if(B.count>=3){const hi=B.count>=6;w=hi?'Block':'Suspicious';t=`Reported on ${B.count} public attack lists`;s=(hi?'Many separate lists agree, so it has very likely been attacking or scanning others.':'A few separate lists agree. It may be scanning or attacking others, though lists can be wrong or out of date.')+(T.exit?' It is also a Tor exit, so many unrelated people share it.':'');todo=[hi?'If it is trying to reach you, block it.':'If it is trying to reach you, block it for a while and watch for more.','If it got in anywhere, change those passwords and check what it touched.','If this is your own server, it may be broken into. Take it offline and check it.']}
  else if(T.exit){w='Shared';t='A Tor exit';s='People use Tor to hide where they are. Many unrelated people share this address, good and bad, so it says nothing about who one visitor is.';todo=['Ask for extra sign-in steps, or block it on sensitive pages if you never expect Tor visitors.','Do not treat the owner of this server as the person behind the traffic.']}
  else if(N.range){w='Shared';t='In a range used by VPN providers';s='The real visitor is likely somewhere else. Many people can share this address, and most VPN use is harmless.';todo=['Judge the behaviour, not the address.','For sensitive accounts, ask for a second sign-in step.']}
  else if(six||B.state!=='ok'){w='Unclear';t='Attack lists could not be checked';s=six?'The Tor, VPN and attack lists we use only hold IPv4 addresses, so this IPv6 address could not be checked against them.':'The attack lists did not answer, so we cannot say whether it has been reported.';todo=['Try Threat reputation below for another opinion.']}
  else{w='None found';t='Not on the attack lists we checked';s=`Fewer than 3 of the lists behind IPsum report it${T.state==='ok'?', and it is not a Tor exit':''}. That is not proof it is safe: new attackers are not listed yet.`;todo=['If it is behaving badly towards you, trust what you see and block it.']}
  if(risky.length||kv)todo.push('If this is your server: '+and([risky.length&&'close '+and(risky.map(p=>PORT[p][0]+' on port '+p))+' to the internet',kv&&'update it, because past scans suggest software with flaws attackers use'].filter(Boolean))+'.');
  const bad=(q,what,yes,no,sy,sn,st='bad')=>q.state!=='ok'?kit.check('?',what+': could not check',six?'The list only holds IPv4 addresses.':'The list did not answer. Try again in a minute.'):yes?kit.check(st,yes,sy):kit.check('none',no,sn);
  paint(lead(w,t,para(s),h('h3',{textContent:'What to do'}),bullets(todo)),missed(lost),
    kit.card('List checks',bad(B,'Attack lists',B.count&&`On ${B.count} attack lists`,'Not on 3 or more attack lists','IPsum counts how many of 30 or more public lists report an address. '+(B.date?'Updated '+day(B.date)+'.':''),'From IPsum, which combines 30 or more public lists.'+(B.date?' Updated '+day(B.date)+'.':'')),
      bad(T,'Tor',T.exit&&'Tor exit','Not a Tor exit','Listed by the Tor Project right now.','Checked against the Tor Project’s current list.','warn'),
      bad(N,'VPN ranges',N.range&&'VPN range '+N.range,'Not a known VPN range','From the X4BNet list. Whole ranges are listed, so a few addresses may be wrong.','From the X4BNet list, which does not know every VPN.','warn')),
    d.e?kit.card('Open services',para('Could not check. InternetDB '+d.e+'.')):!d.v?kit.card('Open services',para('None on record. Past scans found nothing open, or never looked.')):kit.card('Open services in past scans',para('We did not touch this server. This comes from Shodan InternetDB, which is updated about once a week.'),
      d.v.ports.length?kit.table(['Port','Usual use','Note'],d.v.ports.slice(0,40).map(p=>[p,PORT[p]?.[0]||'Unknown',PORT[p]?.[1]||''])):para('No open ports on record.'),d.v.tags.length>0&&para('Shodan’s labels: '+d.v.tags.join(', ')+'.','cyber-dim')),
    d.v&&(V.length?kit.card('Possible software flaws',para(`${n(V.length,'flaw')}${kv?`, including ${n(kv,'one','')}`.replace(/ $/,'')+' that attackers are known to use':''}. Guessed from version numbers and not confirmed. Many may already be fixed.`.replace('1 one','1')),...sorted(fl,run)):kit.card('Possible software flaws',para('None on record.'))),
    kit.bar(btn('Threat reputation',()=>{go('intel');if(typeof iin!=='undefined'){iin.value=ip;lookup()}}),btn('Trace on the graph',()=>trace(ip))),
    kit.more('What this cannot tell you, and sources',para('An address points to a machine or a network, not a person. Addresses change hands, so an old report may be about someone else. We do not look up owners or homes here.'),srcLine(!six&&'Tor Project exit list',!six&&'IPsum (public domain)',!six&&'X4BNet lists_vpn (MIT), built with network data from IPLocate.io','Shodan InternetDB (free for non-commercial use)',V.length&&S.kev(k.v),V.length&&S.epss(e.v&&[...e.v.values()][0]?.date)),x&&para('Lists checked '+new Date(x.checked).toLocaleString()+'.','cyber-dim')),
    kit.exports('address-'+ip.replace(/[^0-9a-f]+/g,'-'),[{address:ip,result:t,attack_lists:B.state==='ok'?B.count||'under 3':'not checked',tor_exit:T.state==='ok'?(T.exit?'yes':'no'):'not checked',vpn_range:N.state==='ok'?N.range||'no':'not checked',open_ports:d.e?'not checked':(d.v?.ports||[]).join(' '),possible_flaws:d.e?'not checked':V.length}]));
  return`${ip}: ${t}`;
}

/* ---------- one box ---------- */
const NICK={log4shell:'CVE-2021-44228',heartbleed:'CVE-2014-0160',shellshock:'CVE-2014-6271',eternalblue:'CVE-2017-0144',bluekeep:'CVE-2019-0708',zerologon:'CVE-2020-1472',proxylogon:'CVE-2021-26855',printnightmare:'CVE-2021-34527',spring4shell:'CVE-2022-22965',citrixbleed:'CVE-2023-4966',regresshion:'CVE-2024-6387',dirtycow:'CVE-2016-5195',dirtypipe:'CVE-2022-0847',follina:'CVE-2022-30190',toolshell:'CVE-2025-53770',react2shell:'CVE-2025-55182',smbghost:'CVE-2020-0796'};
tool({id:'cyber',name:'Cyber threats',group:'CYBINT',icon:'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8 12h2l1.500-3 2 6 1-3H17',
  about:'Type a flaw number, a product or an IP address to see how urgent it is and what to do.',ask:'Flaw number, product or IP',examples:['CVE-2021-44228','Chrome','WordPress 6.4','45.33.32.156'],takes:['cve','ip'],
  verbs:'cyber(?: threats?)?(?: to| in| for)?|threats (?:to|in|for)|flaws?(?: in| for)?|vulnerabilit(?:y|ies)(?: in| for)?',cmd:'cyber',
  async run(raw,o){
    const v=raw.replace(/\s+/g,' ').trim().replace(/^([a-z][a-z0-9.+_-]*)@(v?\d[\w.-]*)$/i,'$1 $2');   // jquery@3.4.1
    o={...o,run:x=>openTool('cyber',x)||Promise.resolve()};
    if(!v)throw Error('Enter a flaw number, a product or an IP address');if(v.length>400)throw Error('That is too long. Enter one flaw number, product or IP address.');
    if(/\S@\S/.test(v)||v.startsWith('@'))throw Error('This tool does not look up people or email addresses. Enter a flaw number, a product or an IP address.');
    const c=/^CVE[\s_:-]*(\d{4})[\s_-]+(\d{4,8})$/i.exec(v)||/^(\d{4})-(\d{4,8})$/.exec(v);
    if(c){const id=`CVE-${c[1]}-${c[2]}`;if(!CVE.test(id)||+c[1]>new Date().getUTCFullYear()+1)throw Error('That year does not fit. Flaw numbers look like CVE-2021-44228.');return oneFlaw(id,o)}
    const inside=[...new Set((v.match(/\bCVE-(?:19|20)\d{2}-\d{4,8}(?!\d)/gi)||[]).map(x=>x.toUpperCase()))];if(inside.length>1)throw Error(`That holds ${inside.length} flaw numbers. Enter one at a time, such as ${inside[0]}.`);if(inside.length)return oneFlaw(inside[0],o);   // a number pasted with other words around it
    if(/^cve\b/i.test(v))throw Error('Flaw numbers look like CVE-2021-44228: a year, then four or more digits.');
    const nick=NICK[v.toLowerCase().replace(/[\s_-]/g,'')];if(nick)return oneFlaw(nick,{...o,nick:v});
    if(/^[\d.]+$/.test(v)&&v.includes('.')){const m=v.split('.');if(m.length!==4||m.some(x=>!/^(0|[1-9]\d{0,2})$/.test(x)||+x>255))throw Error('That is not a full IP address. It needs four numbers from 0 to 255, such as 9.9.9.9.');return address(v,o)}
    if(/^[0-9a-f:.]+$/i.test(v)&&v.split(':').length>2){let ip;try{ip=new URL(`http://[${v}]`).hostname.slice(1,-1)}catch{throw Error('That is not a valid IPv6 address')}return address(ip,o)}
    if(/\/\/|^www\.|^(?!(?:asp|ado|vb|paint|ml)\.net$)[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|org|net|gov|edu|mil|info|biz|xyz|top|ru|cn|de|fr|uk|us|eu)(\/.*)?$/i.test(v)){o.paint(kit.note('That looks like a website. This tool checks software, flaws and IP addresses.'),kit.bar(btn('Check it in Threat reputation',()=>{go('intel');if(typeof iin!=='undefined'){iin.value=v;lookup()}},'pri')));return'That looks like a website. Use Threat reputation'}
    if(!/[a-z]/i.test(v)||!/^[a-z0-9.][a-z0-9 .+#_\/&!'(),-]{0,79}$/i.test(v)||split(v).q.length>60||split(v).q.length<2||!/^[a-z0-9. +#_\/&!'-]+$/i.test(known(split(v).q)?.words||split(v).q))throw Error('Enter a product name in plain letters and numbers, such as Chrome or WordPress 6.4');
    return product(v,o);
  }});
/* Settings > Sources */
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(...[
  ['US flaw database (NVD)','Details and severity of software flaws',()=>srcPing('/api/t/cyber_nvd?ids=CVE-2021-44228',d=>d.vulnerabilities?.length)],
  ['EPSS by FIRST','How likely a flaw is to be attacked soon',()=>srcPing('/api/t/cyber_epss?ids=CVE-2021-44228',d=>d.data?.length)],
  ['Tor, attack and VPN address lists','Whether an IP address is shared or reported',()=>srcPing('/api/t/cyber_ip?ip=9.9.9.9',d=>d.tor.state==='ok'&&d.lists.state==='ok'&&d.vpn.state==='ok')]
].map(([name,gives,test])=>({group:'Threats and leaks',name,gives,key:'',test,via:1})));
}
