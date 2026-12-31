/* Built from ui/ by build.mjs. Edit there, not here. */
'use strict';
{
/* Shared by the domain tools. The page, form and styles come from the site's tool() and kit. */
const Dom=(()=>{
  const names=[];
  const host=v=>{const p=parse(v);if(p?.type!=='domain')throw Error('Enter a website, such as example.com');return p.v};
  /* call('whois',{host}) -> data. Throws an Error with a plain sentence. */
  async function call(route,params,ms=45000,body){
    let r,d;const u='/api/t/'+route+'?'+new URLSearchParams(params);
    try{r=await fetch(u,{signal:AbortSignal.timeout(ms),...(body?{method:'POST',body}:{})})}catch(e){throw Error(e?.name==='TimeoutError'?'That took too long. Try again.':'Could not connect. Check your connection and try again.')}
    try{d=await r.json()}catch{throw Error('No answer. Try again in a minute.')}
    if(!r.ok||d.error)throw Object.assign(Error(d.error||'No answer. Try again in a minute.'),{status:r.status});return d;
  }
  /* add(t) registers a tool and remembers it for the "Keep going" strip. */
  const add=t=>{names.push([t.id,t.name]);return tool({group:'Websites',ask:'example.com',examples:['github.com','bbc.co.uk'],...t})};
  /* Put at the end of every result: next(id, host) */
  const next=(id,v)=>kit.card('Keep going',kit.bar(...names.filter(n=>n[0]!==id).map(([i,s])=>btn(s,()=>openTool(i,v))),btn('Trace graph',()=>{gin.value=v;trace(v)})));
  /* missed([{what,why,label?}]) -> note or null. Always show it, so a source that failed is never silent. */
  const missed=(m,labels={})=>m?.length?kit.note('Not included: '+m.map(x=>`${labels[x.what]||x.what} ${x.why}`).join('; ')+'.','warn'):null;
  const day=s=>{const d=new Date(s);return !s||isNaN(d)?String(s||''):d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'})};
  const num=n=>Number(n||0).toLocaleString();
  return{add,host,call,next,missed,day,num};
})();
/* Settings > Sources: what these tools ask besides the sources the site already lists */
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(...[
  ['Domain and address registries','Who registered a name or holds an IP address, straight from the registry',()=>srcPing('/api/t/whois?host=example.com',d=>d.state==='found'),1],
  ['Team Cymru','Which network an IP address belongs to',()=>srcPing('https://dns.google/resolve?name=8.8.8.8.origin.asn.cymru.com&type=TXT',d=>d.Answer?.length)]
].map(([name,gives,test,via])=>({group:'Websites and servers',name,gives,key:'',test,via})));

{
const LABEL={ok:'ok',warn:'warn',bad:'bad',unknown:'?',info:'Extra'}; /* longer words break in two in the narrow column */
const GROUPS=['Connection','Page protection','Domain','Email','Exposure'];
const CC=c=>{try{return new Intl.DisplayNames(undefined,{type:'region'}).of(c)}catch{return c}};
const n=(x,s,p=s+'s')=>Dom.num(x)+' '+(x===1?s:p);
const code=s=>h('pre',{textContent:s});
/* First few in view, the rest behind a button */
const some=(l,max,draw)=>{const box=h('div',{},draw(l.slice(0,max)));if(l.length>max){const b=btn(`Show all ${Dom.num(l.length)}`,()=>box.replaceChildren(draw(l)));box.append(kit.bar(b))}return box};
const lost=s=>s===undefined?'Could not check':s;
const row=c=>kit.check(LABEL[c.state],c.title,c.why);

/* join: puts the two halves from the server together and works out the score. The test file runs this same code. */
/* Check titles say what should be true. In the list of fixes they have to say what is wrong. */
const WRONG={https:'The secure address (HTTPS) does not work properly',upgrade:'The plain address does not move to HTTPS',hsts:'Browsers are not firmly told to use HTTPS (HSTS)',cert:'The certificate may end soon',
  csp:'Rules for what the page can load are missing or weak (Content Security Policy)',frame:'Other sites can hide this page inside their own',nosniff:'Browsers may guess file types',referrer:'Links give full page addresses to other sites',cookies:'Weak cookie settings',versions:'Software versions are on show',mixed:'Parts of the page are not encrypted',
  dnssec:'DNS is not fully signed (DNSSEC)',caa:'Any company may issue certificates (CAA)',ns:'Only one name server',spf:'The list of allowed email senders is missing or weak (SPF)',dmarc:'Fake email is not fully stopped (DMARC)',mtasts:'Encrypted email delivery is not required (MTA-STS)',tlsrpt:'No reports on delivery problems (TLS-RPT)',
  ports:'Risky services seem to be open',vulns:'Possible software flaws',blocklists:'Blocked by a safety filter',securitytxt:'No working contact for reporting problems (security.txt)'};
const join=(site,domain)=>{
  const a=site||{},b=domain||{},checks=[...(a.checks||[]),...(b.checks||[])].map(c=>({...c})),noSite=!!(a.noSite??b.noSite),whole=!!(site&&domain),missed=[...(a.missed||[]),...(b.missed||[])];
  const servers=(b.servers||[]).map(s=>({...s,...(a.platform&&!s.private?{shared:true}:{})}));
  if(a.platform)for(const c of checks)if(c.id==='ports'||c.id==='vulns'){if(c.state!=='na')Object.assign(c,{state:'na',share:null,why:'The site runs on a shared hosting network, so what is seen at its address says little about this one site.'});delete c.fix}
  /* Points earned out of the points we could judge. Caps stop a good average hiding a serious problem. */
  const J=checks.filter(c=>c.share!=null&&c.points),of=J.reduce((s,c)=>s+c.points,0),got=J.reduce((s,c)=>s+c.points*Math.max(0,c.share),0),open=checks.filter(c=>c.points&&c.state!=='na').reduce((s,c)=>s+c.points,0),caps=[],bad=id=>checks.some(c=>c.id===id&&c.state==='bad');
  let score=null;if(whole&&of>=40&&of/open>=.6){score=Math.round(got/of*100);if(bad('https'))caps.push('HTTPS does not protect visitors');if(bad('blocklists'))caps.push('a safety filter blocks the site');if(caps.length)score=Math.min(40,score)}
  const grade=score==null?null:score>=90?'A':score>=80?'B':score>=65?'C':score>=50?'D':'F',counts={ok:0,warn:0,bad:0,unknown:0};
  const fixes=checks.filter(c=>c.fix&&c.points).map(c=>({id:c.id,title:c.id==='dnssec'&&c.state==='bad'?'The DNS signature is broken (DNSSEC)':WRONG[c.id]||c.title,why:c.why,lost:Math.round(c.points*(1-c.share)*10)/10,...c.fix})).sort((x,y)=>y.lost-x.lost);
  for(const c of checks){if(c.state in counts)counts[c.state]++;delete c.fix}
  return{...b,...a,noSite,whole,checks,servers,missed,score,grade,caps,counts,fixes,points:{got:Math.round(got*10)/10,of},half:{site:!!site,domain:!!domain}};
};
/* end join */
function summary(r){
  const c=r.counts,say=[];
  if(r.noSite)say.push(`${r.host} exists but has no website address, so only its domain and email settings were checked.`);
  else if(!r.whole)say.push(`Only half of the check finished: the ${r.half.site?'domain and email':'website'} half did not answer. There is no score without both. Try again in a minute.`);
  else if(r.score==null)say.push(`We could not check enough of ${r.host} to give a fair score.`);
  else say.push({A:'Well protected',B:'Good, with a few gaps',C:'Fair. Several protections are missing',D:'Weak. Important protections are missing',F:'Poor. Needs attention'}[r.grade]+(r.blocked?', going by the parts we could read.':'.'));
  if(r.caps.length)say.push(`The score is held at 40 or below because ${r.caps.join(' and ')}.`);
  if(r.unopened)say.push(r.unopened.cert?'Its certificate is not valid, so the page was not opened. Browsers warn visitors here.':`Our server could not open the site: it ${r.unopened.why}.${/redirect|sent us/.test(r.unopened.why)?'':' It may be down, or it may turn away visits from servers like ours.'} The page checks are marked unknown, not failed.`);
  if(r.blocked)say.push('The site showed our visit a block or challenge page, so its page settings are marked unknown and left out of the score.');
  if(r.score!=null&&r.checks.some(c=>c.id==='blocklists'&&c.state==='warn'))say.push('One safety filter blocks this site and the other does not. That can be a mistake, or an early sign of trouble.');
  if(r.page?.elsewhere)say.push(`This address sends visitors to a different site, ${new URL(r.page.url).hostname}. Page checks are about that site. Domain and email checks are about ${r.root}.`);
  if(r.hosted)say.push('The name belongs to a hosting company, so domain and email settings are left out.');
  return kit.card(r.host,r.score!=null&&kit.meter(r.score,`out of 100. Grade ${r.grade}.`),h('p',{textContent:say.join(' ')}),
    kit.stats([[c.ok,'passed'],[c.warn,'to improve'],[c.bad,'failed'],[c.unknown,'could not check']]));
}
function fixes(r){
  if(!r.fixes.length)return r.score!=null&&!r.counts.unknown?kit.card('Fix these first',h('p',{textContent:'Nothing to fix among the scored checks.'})):null;
  const one=(f,i)=>h('div',{className:'k-fix'},h('h3',{textContent:`${i+1}. ${f.title}`}),h('p',{textContent:f.why}),h('p',{},h('strong',{textContent:'Do this: '}),f.do),f.value&&code(f.value),f.value&&kit.bar(copy(f.value)));
  return kit.card('Fix these first',...r.fixes.slice(0,5).map(one),r.fixes.length>5&&kit.more(`${n(r.fixes.length-5,'more improvement')}`,...r.fixes.slice(5).map((f,i)=>one(f,i+5))));
}
function checks(r){
  return GROUPS.map(g=>{
    const l=r.checks.filter(c=>c.group===g&&c.state!=='na'),not=r.checks.filter(c=>c.group===g&&c.state==='na'),o={bad:0,warn:1,unknown:2,ok:3,info:4};l.sort((a,b)=>o[a.state]-o[b.state]);
    if(!l.length&&!not.length)return null;const main=l.filter(c=>c.state!=='info'),extra=l.filter(c=>c.state==='info');
    /* Several unknowns with one cause read as one line */
    const same=main.filter(c=>c.state==='unknown'),fold=same.length>2&&same.every(c=>c.why===same[0].why),rows=main.filter(c=>!fold||c.state!=='unknown').map(row);
    if(fold)rows.push(kit.check('?',`${same.length} checks could not be done`,same[0].why),kit.more('Which ones',kit.list(same.map(c=>h('p',{textContent:c.title})))));
    return kit.card(g,main.length?rows:h('p',{textContent:'Nothing here applies to this site.'}),extra.length+not.length>0&&kit.more('Optional or does not apply',extra.map(row),not.map(c=>kit.check('Skip',c.title,c.why))));
  });
}
function path(r){
  if(!r.half.site)return null;const p=r.page;if(!r.hops.length&&!r.plainHops.length)return null;
  const t=l=>kit.table(['Address','Answer','Time'],l.map(x=>[x.url,x.status,x.ms+' ms']));
  return kit.card('How the address opens',kit.kv([['Final address',p&&kit.link(p.url,p.url)],['Answer',p&&`${p.status}${p.status===200?' (normal)':''}`],['Response time',p&&`${Dom.num(p.ms)} ms from our server, not from your device`],['Newest web protocol (HTTP/3)',p&&p.http3!=null?p.http3?'Offered':'Not offered':null]]),
    r.hops.length?[h('h3',{textContent:'Starting at https://'}),t(r.hops)]:null,r.plainHops.length?[h('h3',{textContent:'Starting at http://'}),t(r.plainHops),r.plainEnds&&h('p',{textContent:'Then moves to '+r.plainEnds})]:null);
}
function certificate(r){
  const c=r.cert;if(!c)return null;const f=c.newest[0];
  return kit.card('Certificates',h('p',{textContent:`From public certificate logs, not read from the live connection. The site may be using any of the current ones.${c.partial?' This site has so many that newer ones may be missing here.':''}`}),
    f?kit.kv([['Newest',`${f.issuer}, ${Dom.day(f.from)} to ${Dom.day(f.to)}`],['Days left',f.days],['Covers',f.names.slice(0,8).join(', ')+(f.nameCount>8?` and ${f.nameCount-8} more`:'')],['Current certificates found',(c.partial?'At least ':'')+c.total]]):h('p',{textContent:'None found for this exact name.'}),
    c.newest.length>1&&kit.more('Other current certificates',kit.table(['Issuer','From','To','Names'],c.newest.slice(1).map(x=>[x.issuer,Dom.day(x.from),Dom.day(x.to),x.nameCount]))),h('p',{textContent:'Source: '+c.from}));
}
function servers(r){
  if(!r.servers.length)return null;
  return kit.card('Servers',r.servers.map(s=>{
    if(s.private)return kit.note(`${s.ip} is a private address. It should not be in public DNS.`,'warn');const x=s.scan;
    return h('div',{},h('h3',{textContent:s.ip}),kit.kv([['Owner',s.owner||'Could not find out'],['Network',s.asn&&`AS${s.asn}, ${s.prefix}`],['Network registered in',s.registered&&CC(s.registered)],['Estimated location',s.shared?'Shared network, answers from many places':s.place?`${[s.place.city,CC(s.place.country)].filter(Boolean).join(', ')} (a guess from a public database, often wrong)`:null]]),
      s.shared&&kit.note('This address is shared by many sites. Anything listed below may belong to the hosting network or other customers, so it is not scored.','warn'),
      s.rented&&x?.found&&kit.note('This is a rented server address. A past scan may show an earlier customer.','warn'),
      x?.found?[h('p',{textContent:x.ports.length?`Open services seen in a past Shodan scan (${x.ports.length}):`:'A past Shodan scan listed no open services.'}),
        x.ports.length>0&&some(x.ports,12,l=>kit.table(['Port','Usually used for'],l.map(([p,u,k])=>[k?h('strong',{textContent:p}):p,u||'Not known']))),
        x.vulns.length>0&&kit.more(n(x.vulnCount,'possible software flaw'),h('p',{textContent:'Guessed from version numbers in a past scan and not confirmed. Many may already be fixed.'}),h('p',{},x.vulns.flatMap(v=>[kit.link(v,'https://nvd.nist.gov/vuln/detail/'+v),'  '])),x.vulnCount>x.vulns.length&&h('p',{textContent:`Showing the newest ${x.vulns.length}.`})),
        x.software.length>0&&kit.more('Software seen',kit.list(x.software.map(y=>h('p',{textContent:y.replace(/^cpe:(2\.3:|\/)[aoh]:/,'').replace(/[:_]/g,' ')}))))]
      :h('p',{textContent:x?.found===false?'Shodan has no past scan of this address. That is not proof that nothing is open.':x?.unsupported?'Past scans are not available for this kind of address (IPv6).':'Past scans could not be checked: Shodan '+(x?.error||'did not answer')+'.'}));
  }),h('p',{textContent:'We did not scan this server. Open services come from Shodan InternetDB, which is updated about once a week. Owner data comes from Team Cymru.'}));
}
function records(r){
  if(!r.half.domain)return null;const d=r.dns,e=r.email,L=(l,none)=>l==null?'Could not check':l.length?h('div',{},l.map(x=>h('div',{textContent:x}))):none;
  return[kit.card('DNS records',kit.kv([['IPv4',L(d.a,'None')],['IPv6',L(d.aaaa,'None')],...(r.hosted?[]:[['Name servers',L(d.ns,'None')],['Signed (DNSSEC)',d.dnssec==null?'Could not check':d.dnssec?'Yes':'No'],['Certificate rules (CAA)',L(d.caa&&d.caa.list.map(c=>`${c.tag} ${c.value||'nobody'}`),'None')]])])),
    e&&kit.card('Email records for '+r.root,kit.kv([
      ['Mail servers',e.mx==null?'Could not check':e.none?'None. The domain says it accepts no email.':L(e.mx.map(m=>`${m.host} (priority ${m.pref})`),'None')],['Email company',e.provider],
      ['SPF',e.spf?e.spf.record?code(e.spf.record):'None':'Could not check'],['SPF lookups',e.spf?.lookups!=null?`${e.spf.sure?'':'At least '}${e.spf.lookups} of 10 allowed`:null],
      ['DMARC',e.dmarc===undefined?'Could not check':e.dmarc?code(e.dmarc):'None'],
      ['Message signing (DKIM)',e.dkim===true?`Key found at the usual place for ${e.provider}`:'Cannot be ruled in or out. Its record can have any name.'],
      ['MTA-STS',e.mtasts===undefined?'Could not check':e.mtasts?e.mtasts.broken?'Record found, policy file not valid':`Mode: ${e.mtasts.mode||'not stated'}`:'None'],['TLS reports',lost(e.tlsrpt)||'None'],['BIMI logo',lost(e.bimi)||'None']]))];
}
function page(r){
  const m=r.meta,t=r.third,o=[],none=r.page?.truncated?'Not in the part we read (long page)':null;
  if(r.headers)o.push(kit.card('Page settings',h('p',{textContent:'The headers the final page sent. These are what the page protection checks read.'}),r.headers.length?kit.more(n(r.headers.length,'header'),kit.table(['Header','Value'],r.headers)):h('p',{textContent:'None of the headers we look for were sent.'}),
    kit.kv([['Browser HTTPS-only list',r.preload?{preloaded:'On the list',pending:'Waiting to be added',unknown:'Not on the list'}[r.preload.status]||r.preload.status:'Could not check'],['Cookies set',r.cookies.length||'None on this visit']]),
    r.cookies.length>0&&kit.more('Cookie names and settings',h('p',{textContent:'Values are never shown or kept.'}),kit.table(['Name','Secure','Hidden from scripts','Cross-site rule','Kept for'],r.cookies.map(c=>[c.name,c.secure?'Yes':'No',c.httpOnly?'Yes':'No',c.sameSite||'Not set',c.days==null?'This visit':c.days<1?'Under a day':n(c.days,'day')])))));
  if(t)o.push(kit.card('Other addresses this page uses',h('p',{textContent:t.hosts.length?`The page’s code loads files from ${n(t.hosts.length,'other address','other addresses')}. Some may belong to the same company. Scripts can add more after the page opens.`:'None found in the page’s code. Scripts can add some after the page opens.'}),
    t.hosts.length>0&&some(t.hosts,10,l=>kit.table(['Address','Used for','Times'],l.map(x=>[x.host,x.kinds.map(k=>({script:'scripts',style:'styles',frame:'frames',media:'images or media',file:'files',form:'forms',plugin:'plug-ins'}[k])).join(', '),x.count]))),
    t.noSri>0&&h('p',{textContent:`${n(t.noSri,'outside script has','outside scripts have')} no integrity code, so the page would not notice if ${t.noSri===1?'it was':'they were'} changed.`}),
    r.mixed?.length>0&&kit.more('Files loaded without encryption',kit.table(['Kind','Address'],r.mixed.map(x=>[x.kind,x.url])))));
  if(m)o.push(kit.card('How it looks in search and when shared',kit.kv([['Title',m.title||none||'Missing'],['Description',m.description||none||'Missing'],['Language',m.lang||'Not stated'],['Main address',m.canonical],['Made with',m.generator],['Search engines',m.robots],['Set up for phones',m.viewport?'Yes':none||'No'],['Share picture',m.social.some(([k])=>/image/.test(k))?'Yes':none||'No']]),m.social.length>0&&kit.more(n(m.social.length,'social tag'),kit.table(['Tag','Value'],m.social))));
  return o;
}
function files(r){
  if(r.noSite||!r.page||r.blocked)return null;const b=r.robots,s=r.securityTxt,m=r.sitemap;
  return kit.card('Public files',kit.kv([
    ['robots.txt',b===undefined?'Could not check':!b?'None':b.all?b.others?'Only the search engines it names may enter':'Asks all search engines to stay away':b.rules?`Asks search engines to skip ${n(b.rules,'path')}`:'No paths are off limits'],['Bots told to stay out',b?.blockedBots.length?b.blockedBots.join(', '):null],
    ['Sitemap',m===undefined?'Could not check':!m?'None found':m.away?h('span',{},kit.link(m.url,m.url),' (kept at another address, not opened)'):h('span',{},kit.link(m.url,m.url),m.count!=null?` lists ${m.partial?'at least ':''}${n(m.count,m.index?'smaller sitemap':'page')}`:'')],
    ['security.txt',s===undefined?'Could not check':!s?'None':h('span',{},kit.link('Open the file',s.url),`. Contact: ${s.contact.join(', ')}. ${s.expires?'Valid until '+Dom.day(s.expires):'No end date'}`)]]),
    b?.paths.length>0&&kit.more('Paths listed in robots.txt',some(b.paths,20,l=>kit.list(l.map(x=>h('p',{textContent:x}))))));
}
const filters=r=>r.noSite||!r.half.domain?null:kit.card('Safety filters',h('p',{textContent:'DNS services that refuse to open sites known for malware or phishing.'}),r.blocklists.map(b=>kit.check(b.error?'?':b.blocked?'bad':'ok',b.name,b.error?'This filter '+b.error+'.':b.blocked?'Blocks this site.':'Does not block this site.')));
const method=r=>kit.card('About the score',kit.more('How the score works',h('p',{textContent:`This site earned ${r.points.got} of the ${r.points.of} points we could judge. Checks that are unknown or do not apply are left out of both numbers.`}),
  h('p',{textContent:'90 and up is A, 80 is B, 65 is C, 50 is D, below that is F. If HTTPS does not work or a safety filter blocks the site, the score cannot go above 40. If we could judge less than 60% of what applies, there is no score. Missing extras such as signed DNS cost little, because many well-run sites do without them.'}),
  kit.table(['Check','Points','Earned'],r.checks.filter(c=>c.points).map(c=>[c.title,c.points,c.state==='na'?'Does not apply':c.share==null?'Unknown':Math.round(c.points*c.share*10)/10])),
  h('p',{textContent:'This is a look from outside using one normal visit and public records. It is not a full security test.'})));

Dom.add({id:'webcheck',name:'Website check',about:'Checks how safe and well set up a website is, scores it, and says exactly what to fix.',
  icon:'M12 3l8 3v6c0 4.5-3.2 7.9-8 9-4.8-1.1-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',verbs:'(?:web ?check|website check|check (?:the )?(?:web)?site|audit)(?: for| of| on)?',cmd:'webcheck',
  async run(v,{paint}){
    const host=Dom.host(v),ask=part=>Dom.call('webcheck',{host,part}).then(d=>({d}),e=>({e}));
    paint(kit.wait('Visiting the site and reading public records. This can take 20 seconds'));
    const[s,d]=await Promise.all([ask('site'),ask('domain')]);if(!s.d&&!d.d)throw d.e;const r=join(s.d,d.d);
    r.missed=[!s.d&&{what:'The website half',why:'did not answer'},!d.d&&{what:'The domain and email half',why:'did not answer'},...r.missed].filter(Boolean);
    const rows=r.checks.map(c=>({site:r.host,group:c.group,check:c.title,result:{ok:'pass',warn:'check',bad:'fail',unknown:'unknown',na:'does not apply',info:'optional'}[c.state],points:c.points,earned:c.share==null?'':Math.round(c.points*c.share*10)/10,detail:c.why})),ex=kit.exports('website-check-'+r.host,rows);
    /* Copy gives a readable list of fixes instead of raw data. */
    ex.firstChild.replaceWith(copy([`Website check: ${r.host}`,r.score!=null?`Score ${r.score} of 100, grade ${r.grade}`:'No score',...r.fixes.map((f,i)=>`${i+1}. ${f.title}: ${f.do}${f.value?'\n'+f.value:''}`)].join('\n\n')));
    const names={'HSTS preload list':'The browser HTTPS-only list'};
    paint(summary(r),Dom.missed(r.missed,names),fixes(r),checks(r),path(r),certificate(r),servers(r),filters(r),records(r),page(r),files(r),method(r),ex,Dom.next('webcheck',host));
    return r.score==null?`${r.host}: not enough could be checked for a score`:`${r.host}: ${r.score} out of 100, grade ${r.grade}, ${n(r.fixes.length,'thing')} to improve`;
  }});
}

/* WHOIS lookup page. The server has already removed personal contact details. */
{
const ST={
  ok:['No restrictions','Normal state, with no locks set'],active:['Active','Registered and working normally'],registered:['Registered','Normal state'],delegated:['In use','Name servers are set'],connect:['Active','Registered and connected'],
  clienttransferprohibited:['Transfer lock','The registrar blocks moves to another registrar'],servertransferprohibited:['Transfer lock by the registry','Only the registry can lift it'],
  clientdeleteprohibited:['Deletion lock','The registrar blocks deletion'],serverdeleteprohibited:['Deletion lock by the registry','Only the registry can lift it'],
  clientupdateprohibited:['Change lock','The registrar blocks edits to the record'],serverupdateprohibited:['Change lock by the registry','Only the registry can lift it'],
  clientrenewprohibited:['Renewal blocked','The registrar will not accept a renewal'],serverrenewprohibited:['Renewal blocked by the registry','The registry will not accept a renewal'],
  clienthold:['On hold','Switched off by the registrar, so websites and mail do not work'],serverhold:['On hold by the registry','Switched off by the registry, so websites and mail do not work'],
  inactive:['No name servers','The name cannot work until name servers are added'],
  addperiod:['Just registered','In the first few days after registration'],autorenewperiod:['Renewed automatically','The registry extended it and the registrar can still cancel'],renewperiod:['Just renewed','In the first few days after renewal'],transferperiod:['Just moved','Recently moved to another registrar'],
  redemptionperiod:['Redemption','Expired and deleted, but the old owner can still get it back for a fee'],pendingrestore:['Being restored','The old owner has asked for it back'],pendingdelete:['About to be deleted','It will soon be open to anyone'],
  pendingtransfer:['Transfer in progress','It is moving to another registrar'],pendingcreate:['Registration in progress','Not finished yet'],pendingrenew:['Renewal in progress','Not finished yet'],pendingupdate:['Change in progress','Not finished yet'],
  transferlocked:['Transfer lock','Moves to another registrar are blocked'],locked:['Locked','The registry reports a lock'],associated:['Linked','Linked to other records at the registry'],
};
const key=s=>s.toLowerCase().replace(/[^a-z]/g,''),has=(l,...k)=>l.some(s=>k.includes(key(s)));
const DAY=864e5,today=()=>Math.floor(Date.now()/DAY),dayNo=s=>Math.floor(Date.parse(s+'T00:00:00Z')/DAY);
const n1=(n,w)=>Dom.num(n)+' '+w+(n===1?'':'s');
const span=d=>{d=Math.abs(d);if(d<60)return n1(d,'day');if(d<730)return n1(Math.round(d/30.44),'month');return n1(Math.floor(d/365.25),'year')};
/* a stat with the number alone, so it fits a phone: ['19','years old'] */
const stat=(d,w)=>{const[n,...u]=span(Math.max(0,d)).split(' ');return[n,u.join(' ')+' '+w]};
/* a link tall enough to tap */
const tap=(t,u)=>{const a=kit.link(t,u);a.style.display='inline-block';a.style.padding='11px 0';a.style.margin='-11px 0';return a};
const SRC={list:'The list of registries',registry:'The registry',rdaporg:'rdap.org',whois:'The WHOIS server',registrar:'The registrar\'s own record',dns:'Live DNS',ptr:'The reverse name',route:'The network number'};
const raw=l=>l?.length?kit.more('Raw answer',h('p',{className:'dim',textContent:'Names, addresses, phone numbers and mail addresses of people are removed. Registrar and abuse desks are kept.'}),...l.flatMap(r=>[h('h3',{textContent:r.from}),h('pre',{textContent:r.text})]),kit.bar(btn('Copy raw answer',()=>copy(l.map(r=>r.from+'\n'+r.text).join('\n\n'))))):null;
const reach=a=>[a?.email?.join(', '),a?.phone?.join(', ')].filter(Boolean).join(' · ');
const from=s=>s?`${s.how==='WHOIS'?'WHOIS server':'Registry record'} at ${s.host}${s.by==='browser'?', asked straight from your browser':''}`:'';
/* Some registries turn away servers like ours. Their public address answers any browser, so this one asks, and our server reads the answer by the same privacy rules. Returns null when that fails too. */
async function direct(d,q){
  let t;try{const r=await fetch(d.ask,{signal:AbortSignal.timeout(9000),credentials:'omit',referrerPolicy:'no-referrer',headers:{accept:'application/rdap+json'}});if(r.status===404)t='{"errorCode":404}';else if(r.ok)t=await r.text();else return null}catch{return null}
  if(t.length<200000)try{const x=await Dom.call('whois',q,45000,t);return x.state==='unknown'?null:x}catch{}
  return null;
}

/* what stands out, most serious first */
function stand(d){
  const l=[],s=d.status,t=today(),age=d.created?t-dayNo(d.created):null,left=d.expires?dayNo(d.expires)-t:null;
  if(has(s,'clienthold','serverhold'))l.push(['bad','On hold','Switched off, so its website and mail do not work. Common after abuse reports, unpaid bills or an unconfirmed contact address.']);
  if(has(s,'pendingdelete')&&!has(s,'redemptionperiod','pendingrestore'))l.push(['bad','About to be deleted','It expired and will soon be open for anyone to register.']);
  if(has(s,'redemptionperiod'))l.push(['bad','In redemption','It expired and was deleted. The old owner can still pay to get it back.']);
  if(has(s,'pendingrestore'))l.push(['warn','Being restored','It was deleted and the old owner has asked for it back.']);
  if(left!=null&&left<0)l.push(['bad','Past its expiry date',`The date passed ${span(left)} ago. Some registries keep a name running for a while after that.`]);
  else if(left!=null&&left<=30)l.push(['warn',left?`Expires in ${n1(left,'day')}`:'Expires today','Many owners renew automatically, so this is not proof that it will lapse.']);
  if(age!=null&&age<=30)l.push(['warn','Very new',`Registered ${age<=0?'today':n1(age,'day')+' ago'}. Scam sites often use brand new names, though every honest site starts out new too.`]);
  else if(age!=null&&age<=180)l.push(['warn','Fairly new',`Registered ${span(age)} ago.`]);
  if(d.registrarExpires)l.push(['warn','Two expiry dates',`The registry says ${Dom.day(d.expires)}, the registrar says ${Dom.day(d.registrarExpires)}. This often means the owner has not paid for the renewal yet.`]);
  if(d.unicode)l.push(['warn','Uses special letters',`It reads as ${d.unicode}. Many honest names do this, but lookalike letters are also used to copy a well known name.`]);
  if(has(s,'pendingtransfer'))l.push(['warn','Moving to another registrar','A transfer is in progress.']);
  const lock=has(s,'clienttransferprohibited','servertransferprohibited','transferlocked','transferprohibited'),epp=s.some(x=>/prohibited|^(ok|active|inactive)$|period$/.test(key(x)));
  if(epp&&!lock&&(d.tld.length>2||s.some(x=>/^client.*prohibited$/.test(key(x)))))l.push(['warn','No transfer lock','Nothing blocks a move to another registrar. A lock helps protect against theft.']);
  if(has(s,'servertransferprohibited')&&has(s,'serverupdateprohibited'))l.push(['ok','Registry lock','The registry itself blocks changes. Owners of valuable names pay extra for this.']);
  else if(lock)l.push(['ok','Transfer lock is on','It cannot be moved to another registrar without removing the lock first.']);
  if(d.nsFrom==='registry'&&d.live.ns?.length&&!d.live.ns.some(n=>d.ns.includes(n)))l.push(['warn','Name servers do not match','The registry record and live DNS name different servers. A change may be in progress.']);
  if(d.live.exists===false&&!l.some(x=>x[0]==='bad'))l.push(['warn','Not working in DNS','Registered, but the name does not exist in live DNS.']);
  if(age>3652&&!l.some(x=>x[0]==='bad'))l.push(['ok','Long established',`Registered ${span(age)} ago. Old names can still change hands.`]);
  const o={bad:0,warn:1,ok:2,none:3};return l.sort((a,b)=>o[a[0]]-o[b[0]]);
}
const OWN={redacted:'Hidden by the registry or registrar for privacy',person:'The record gives a name that may be a private person, so it is not shown',none:'Not published',proxy:'Hidden behind a privacy service',unchecked:'Could not check. Only the registrar holds this, and its record could not be read',elsewhere:'Not in the registry record. Only the registrar holds this'};

function domain(d,paint){
  const sub=d.sub?kit.note(`${d.asked} is part of ${d.name}. ${d.name} is the name held at the registry, so that is what you see here.`):null;
  if(d.state==='free'){
    paint(sub,kit.card('Not registered',h('p',{textContent:`The registry for .${d.tld} has no record of ${d.name}. It is probably free to register, but some names are reserved or cost more.`}),kit.kv([['Checked',from(d.source)]])),Dom.missed(d.missed,SRC),Dom.next('whois',d.name));
    return d.name+' is not registered';
  }
  if(d.state==='mixed'){
    paint(sub,kit.card('No public record, but in use',h('p',{textContent:`The registry says it has no record of ${d.name}, yet the name has working name servers. It may be a shared ending run by the registry, or a name the registry does not list publicly. Do not treat it as free.`}),kit.kv([['Name servers in DNS',d.live.ns.join(', ')]])),Dom.missed(d.missed,SRC),Dom.next('whois',d.name));
    return d.name+' has no public record but is in use';
  }
  if(d.state==='unknown'){
    const live=d.live.exists==null?'Live DNS could not be checked either.':d.live.exists?`${d.name} does exist in live DNS, so it is registered.`:`${d.name} does not exist in live DNS. That is a hint that it is free, not proof.`;
    paint(sub,kit.card('Could not check',h('p',{textContent:d.why==='unsupported'?`The registry for .${d.tld} has no public lookup that this page can read.`:`The registry for .${d.tld} did not give a usable answer.`}),h('p',{textContent:live}),kit.kv([['Name servers in DNS',d.live.ns?.join(', ')]]),kit.bar(tap(`Registry details for .${d.tld}`,d.iana))),Dom.missed(d.missed,SRC),Dom.next('whois',d.name));
    return 'Could not check the registration of '+d.name;
  }
  const t=today(),age=d.created?t-dayNo(d.created):null,left=d.expires?dayNo(d.expires)-t:null,r=d.registrar,o=d.registrant,s=d.status;
  const say=`${d.name} is registered${r?.name?' through '+r.name:''}${o.org?', in the name of '+o.org:''}`.replace(/\.?$/,'.')+(age!=null?` It is ${age<=0?'new today':span(age)+' old'}`+(left==null?'.':left<0?` and its expiry date passed ${span(left)} ago.`:` and expires in ${span(left)}.`):left!=null?left<0?` Its expiry date passed ${span(left)} ago.`:` It expires in ${span(left)}.`:'');
  const lock=has(s,'clienttransferprohibited','servertransferprohibited','transferlocked','transferprohibited');
  const flags=stand(d),priv=o.proxy?`${o.proxy} (a privacy service that hides the owner)`:o.org||OWN[o.note]||OWN.none;
  paint(sub,
    kit.card('Summary',h('p',{textContent:say}),kit.stats([...(age==null?[]:[stat(age,'old')]),...(left==null?[]:[left<0?stat(-left,'past expiry'):[Dom.num(left),left===1?'day left':'days left']]),...(s.length?[[lock?'On':'Off','transfer lock']]:[]),...(d.dnssec==null?[]:[[d.dnssec?'On':'Off','DNSSEC']])])),
    flags.length?kit.card('What stands out',...flags.map(f=>kit.check(...f))):null,
    kit.card('Registration',kit.kv([
      ['Name',d.unicode?`${d.name} (${d.unicode})`:d.name],['Registrar',r?.name||'Not given'],['Registrar number',r?.id&&r.id+' (from IANA)'],['Registrar website',r?.url&&tap(r.url.replace(/^https?:\/\/|\/$/g,''),r.url)],['Report abuse to',reach(r?.abuse)||'Not given'],['Sold by',d.reseller],
      ['Created',d.created?Dom.day(d.created):'Not given'],['Last updated',d.updated?Dom.day(d.updated):'Not given'],['Last transferred',d.transferred&&Dom.day(d.transferred)],['Expires',d.expires?Dom.day(d.expires):'Not given'],['Expires, per registrar',d.registrarExpires&&Dom.day(d.registrarExpires)],
      ['Source',from(d.source)+(d.detail?' and the registrar\'s record at '+d.detail:'')]])),
    kit.card('Owner',kit.kv([['Organisation',priv],['Country',land(o.country)||(['unchecked','elsewhere'].includes(o.note)?'Could not check':'Not published')]]),h('p',{className:'dim',textContent:'Tracepoint shows organisations only. Names and contact details of private people are left out even when a registry returns them.'})),
    kit.card('Name servers',h('p',{textContent:d.dnssec==null?'DNSSEC: not stated.':d.dnssec?'DNSSEC is on. DNS answers are signed, which makes them hard to fake.':'DNSSEC is off. DNS answers are not signed. This is common.'}),d.ns.length?h('div',{},d.dnsHost&&h('p',{textContent:d.dnsHost==='Its own name servers'?'The name runs its own name servers.':'DNS is likely run by '+d.dnsHost+'.'}),kit.table(['Server'],d.ns.map(n=>[n])),d.nsFrom==='dns'&&h('p',{className:'dim',textContent:'The registry record lists none, so these come from live DNS.'})):h('p',{textContent:d.live.ns?'None found.':'None in the record, and live DNS could not be checked.'})),
    kit.card('Status codes',s.length?kit.table(['Meaning','What it does','Code'],s.map(c=>{const m=ST[key(c)];return[m?m[0]:c,m?m[1]:'The registry\'s own wording',c]})):h('p',{textContent:'The registry does not publish any.'})),
    raw(d.raw),Dom.missed(d.missed,SRC),
    kit.exports('whois-'+d.name,[{domain:d.name,registrar:r?.name||'',registrar_iana_id:r?.id||'',abuse_email:r?.abuse?.email?.join(' ')||'',abuse_phone:r?.abuse?.phone?.join(' ')||'',created:d.created||'',updated:d.updated||'',expires:d.expires||'',status:s.join('; '),name_servers:d.ns.join(' '),dns_host:d.dnsHost||'',dnssec:d.dnssec==null?'':d.dnssec?'on':'off',organisation:o.org||'',country:o.country||'',source:d.source?.host||''}]),
    Dom.next('whois',d.name));
  return[d.name,r?.name,d.created&&'created '+Dom.day(d.created),d.expires&&'expires '+Dom.day(d.expires)].filter(Boolean).join(', ');
}

const KIND={'ASSIGNED PA':'Assigned by an internet provider','ALLOCATED PA':'Given to an internet provider','ASSIGNED PI':'Held directly, not tied to a provider','ALLOCATED PORTABLE':'Given to an internet provider','ASSIGNED PORTABLE':'Held directly, not tied to a provider','ASSIGNED NON-PORTABLE':'Assigned by an internet provider','ALLOCATED NON-PORTABLE':'Passed on by an internet provider','DIRECT ALLOCATION':'Given directly by the registry','DIRECT ASSIGNMENT':'Given directly by the registry','REALLOCATION':'Passed on by an internet provider','REASSIGNMENT':'Assigned by an internet provider','LEGACY':'Given out before the regional registries existed'};
const land=c=>{if(!/^[A-Z]{2}$/.test(c||''))return c;try{return new Intl.DisplayNames(undefined,{type:'region'}).of(c)||c}catch{return c}};
function address(d,paint){
  const next=()=>kit.card('Keep going',kit.bar(btn('Trace graph',()=>{gin.value=d.ip;trace(d.ip)}),...(d.ptr||[]).slice(0,1).map(p=>btn('Look up '+p,()=>openTool('whois',p)))));
  const w=d.route,net=w?kit.card('On the internet',kit.kv([['Announced by',(w.name||'Name not given')+' (AS'+w.as+')'],['As part of',w.prefix],['Reverse name',d.ptr==null?null:d.ptr.join(', ')||'None set']]),h('p',{className:'dim',textContent:'An AS number identifies a network that carries traffic. It can belong to a different company from the one that holds the addresses.'})):d.ptr?.length?kit.card('On the internet',kit.kv([['Reverse name',d.ptr.join(', ')]])):null;
  if(d.state!=='found'){
    const free=d.state==='free';
    paint(kit.card(free?'No record':'Could not check',h('p',{textContent:free?`${d.source.registry} has no record for ${d.ip}. The address is probably not assigned to anyone.`:`None of the regional registries gave a usable answer for ${d.ip}.`})),net,Dom.missed(d.missed,SRC),next());
    return free?'No record for '+d.ip:'Could not check '+d.ip;
  }
  const c=land(d.country||d.ownerCountry),why=d.ownerNote==='catchall'?'Not assigned to one organisation. The registry only gave a wide block that it keeps for itself.':OWN[d.ownerNote]||OWN.none;
  const range=d.start===d.end?d.start:`${d.start} to ${d.end}`,age=d.created?today()-dayNo(d.created):null;
  paint(kit.card('Summary',h('p',{textContent:d.owner?`${d.ip} belongs to a block held by ${d.owner}`.replace(/\.?$/,'.')+(c?` Country on record: ${c}.`:''):`The registry gives no organisation for ${d.ip}.`+(c?` Country on record: ${c}.`:'')}),
      kit.stats([...(d.size?[[Dom.num(d.size),d.size===1?'address in the block':'addresses in the block']]:d.cidr[0]?[[d.cidr[0],'block']]:[]),...(d.country?[[d.country,'country code']]:[]),...(age!=null?[stat(age,'since registered')]:[])])),
    age!=null&&age<=90?kit.card('What stands out',kit.check('warn','Recently registered block',`Registered ${span(age)} ago. The addresses may have changed hands.`)):null,
    kit.card('Network',kit.kv([['Address',d.ip],['Held by',d.owner||why],['Network name',d.network],['Range',range],['Block',d.cidr.join(', ')],['Type',d.kind&&(KIND[d.kind.toUpperCase()]||d.kind)],['Country',c||'Not published'],['Registered',d.created?Dom.day(d.created):'Not given'],['Last updated',d.updated?Dom.day(d.updated):'Not given'],['Registry',d.source.registry]]),h('p',{className:'dim',textContent:'The country is where the block is registered, not where the device is. The holder is usually an internet or hosting company, not the person using the address.'})),
    kit.card('Report abuse',reach(d.abuse)?kit.kv([['Contact',d.abuse.name],['Mail',d.abuse.email.join(', ')],['Phone',d.abuse.phone.join(', ')]]):h('p',{textContent:'The registry lists no abuse contact for this block.'})),
    net,raw(d.raw),Dom.missed(d.missed,SRC),
    kit.exports('whois-'+d.ip.replace(/:/g,'-'),[{ip:d.ip,holder:d.owner||'',network:d.network||'',start:d.start||'',end:d.end||'',block:d.cidr.join(' '),country:d.country||'',registered:d.created||'',updated:d.updated||'',abuse_email:d.abuse?.email?.join(' ')||'',as_number:w?.as||'',as_name:w?.name||'',reverse_name:d.ptr?.join(' ')||'',registry:d.source.host}]),
    next());
  return[d.ip,d.owner||d.network,c].filter(Boolean).join(', ');
}

/* An address as typed: plain, with /24 on the end, in brackets or inside a link. Returns null when it is not one. */
const ipIn=v=>{
  let s=v.trim(),m=s.match(/^[a-z][a-z0-9+.-]*:\/\/(?:\[([^\]]+)\]|([^/:?#]+))/i);if(m)s=m[1]||m[2];
  s=s.replace(/^\[([^\]]+)\](:\d+)?$/,'$1').replace(/\/\d{1,3}$/,'').replace(/^(\d+(?:\.\d+){3})(?::\d+)?(?:\/.*)?$/,'$1');
  if(/^[\d.]+$/.test(s)){if(/^\d{1,3}(\.\d{1,3}){3}$/.test(s)&&s.split('.').every(x=>+x<256))return s;throw Error('That is not a complete IP address. Enter one such as 8.8.8.8')}
  return/^[0-9a-f:.]+$/i.test(s)&&s.split(':').length>2?s:null;
};
Dom.add({id:'whois',name:'WHOIS lookup',about:'See who registered a website name or holds an IP address, and when.',ask:'example.com or 8.8.8.8',takes:['domain','ip'],examples:['github.com','cloudflare.net','8.8.8.8'],
  icon:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 8v.01',verbs:'whois|who (?:is|registered)|registration(?: of| for)?',cmd:'whois',
  async run(v,{paint}){
    const ip=ipIn(v),q=ip?{ip}:{host:Dom.host(v)};let d=await Dom.call('whois',q);if(d.state==='unknown'&&d.ask)d=await direct(d,q)||d;
    return d.type==='ip'?address(d,paint):domain(d,paint);
  }});
}

{
let this_map=null;
const SRC=[['certspotter','Cert Spotter'],['hackertarget','HackerTarget'],['anubis','Anubis DB'],['thc','THC IP lookup'],['crtsh','crt.sh'],['wayback','Wayback Machine']];
const LABEL={...Object.fromEntries(SRC),owners:'network owners',servers:'name and mail server addresses',wildcard:'catch-all check',MTA:'MTA-STS'};
const STATE={live:'Live',gone:'Gone',dangling:'Broken alias',empty:'No address',unknown:'Could not check',todo:'Not checked'};
const WHAT={A:['IPv4 addresses','The servers this name points to.'],AAAA:['IPv6 addresses','The same, in the newer and longer address format.'],CNAME:['Aliases','This name is another name for a different one.'],MX:['Mail servers','Where email for this domain is delivered. The lowest number is tried first.'],NS:['Nameservers','The servers that hold these records.'],TXT:['Text notes','Free text, mostly used to prove ownership to other services and to set email rules.'],SOA:['Zone details','The main nameserver, a contact address written with dots, a version number and timing settings.'],CAA:['Certificate rules','Which companies may issue security certificates for this domain.'],SRV:['Service locations','Where apps find services such as calls, chat or calendars.'],DS:['Signature link','Held by the parent domain. It ties this domain to its signing keys.'],DNSKEY:['Signing keys','Public keys used to prove these records are genuine.']};
const COMMON='mail webmail smtp imap pop autodiscover mx ns1 vpn remote portal login sso auth api app m mobile admin dev test staging beta demo blog shop store support help docs status cdn static assets img ftp'.split(' ');
const PER=36,FIRST=108,mono="'Geist Mono',ui-monospace,monospace",sans='Geist,system-ui,sans-serif';
const priv=ip=>/^(10\.|127\.|0\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|::1?$|f[cd]|fe[89ab])/i.test(ip);
let region;try{region=new Intl.DisplayNames(undefined,{type:'region'})}catch{}
const country=c=>{try{return c?region?.of(c)||c:''}catch{return c}};
const plural=(n,s,p=s+'s')=>Dom.num(n)+' '+(n===1?s:p);
const bits=m=>{let c=0;for(;m;m&=m-1)c++;return c};
const css=(e,o)=>{Object.assign(e.style,o);return e};
const ttl=s=>s>=86400?plural(Math.round(s/86400),'day'):s>=3600?plural(Math.round(s/3600),'hour'):s>=60?plural(Math.round(s/60),'minute'):plural(+s||0,'second');

/* ---------- facts drawn from what has been collected ---------- */
const netKey=(S,ip)=>{if(priv(ip))return'private';const n=S.net[ip];return n?.org||n?.asn?'n'+(n.asn||n.org):'?'};
const netName=(S,ip)=>priv(ip)?'Internal address':S.net[ip]?.org||(S.net[ip]?.asn?'AS'+S.net[ip].asn:'Owner not known');
const isWild=(S,o)=>{const w=S.main.wildcard;if(o.state!=='live'||w.state!=='yes')return false;return w.alias.length&&o.alias.length?w.alias.at(-1)===o.alias.at(-1):o.ips.length>0&&o.ips.every(i=>w.ips.includes(i))};
function tally(S){
  const c={live:0,gone:0,dangling:0,empty:0,unknown:0,todo:0},ips=new Set(),nets=new Map(),ccs=new Set();let check=0,wild=0,inner=0;
  for(const o of S.names.values()){c[o.state]++;if(o.check)check++;if(isWild(S,o))wild++;if(o.ips.some(priv))inner++;o.ips.forEach(i=>ips.add(i))}
  for(const i of S.main.ips||[])ips.add(i);
  for(const i of ips){const k=netKey(S,i);if(k!=='?'&&k!=='private')nets.set(k,(nets.get(k)||0)+1);if(S.net[i]?.cc)ccs.add(S.net[i].cc)}
  return{...c,check,wild,inner,ips:ips.size,nets,ccs,total:S.names.size,done:S.names.size-c.todo-c.unknown};
}
/* The network that serves the most live names */
function mainNet(S){const m=new Map();for(const o of S.names.values())if(o.ips[0]&&!priv(o.ips[0])&&S.net[o.ips[0]]?.org){const k=S.net[o.ips[0]].org;m.set(k,(m.get(k)||0)+1)}return[...m].sort((a,b)=>b[1]-a[1])[0]}

/* ---------- the map ---------- */
function drawMap(S){
  const c=h('canvas'),x=c.getContext('2d'),box=css(h('div'),{position:'relative',height:'min(56vh,540px)',border:'1px solid var(--ln)',borderRadius:'var(--r2)',background:'var(--bg)',overflow:'hidden'}),info=h('div'),K={x:10,y:12,k:0};
  c.tabIndex=0;c.setAttribute('role','img');c.setAttribute('aria-label','Picture of names, addresses and networks. Arrow keys move it. The table below lists the same things.');
  let L=[],E=[],W=0,H=0,sel=null,queued=false,full=false,moved=false;const more=new Map(),ROW=27;
  const label=n=>n===S.host?n:n.endsWith('.'+S.host)?n.slice(0,-S.host.length-1):n;
  const fitText=(s,w)=>{if(x.measureText(s).width<=w)return s;let a=0,b=s.length;while(a<b){const m=a+b+1>>1;x.measureText(s.slice(0,m)+'…').width<=w?a=m:b=m-1}return s.slice(0,a)+'…'};
  /* Columns: names, addresses, networks. Each network is one band, so lines hardly ever cross. */
  function build(){
    const names=new Map(),put=(name,kind,ips,o)=>{const e=names.get(name);if(e){if(!e.kinds.includes(kind))e.kinds.push(kind);return}names.set(name,{name,kinds:[kind],ips:ips||[],o})};
    put(S.host,'web',S.main.ips);for(const n of S.main.ns)put(n.host,'ns',n.ips);for(const m of S.main.mx)put(m.host,'mail',m.ips);
    let broken=[];for(const o of S.names.values()){if(o.state==='live')put(o.name,'web',o.ips,o);else if(o.check)broken.push(o)}
    const bands=new Map();for(const n of names.values()){const k=n.ips.length?netKey(S,n.ips[0]):'!';const b=bands.get(k)||{k,ips:new Map(),n:0,ip:n.ips[0]};bands.set(k,b);b.n++;if(n.kinds[0]!=='web')b.core=1;const i=n.ips[0]||'';(b.ips.get(i)||b.ips.set(i,[]).get(i)).push(n)}
    const rank=b=>(b.k==='!'?1e9:0)+(b.ips.has((S.main.ips||[])[0])?-1e6:0)-(b.core?1e5:0)-b.n;
    const B=[...bands.values()].sort((a,b)=>rank(a)-rank(b)),bmax=8+(more.get('bands')||0);
    L=[];E=[];const cw=c.clientWidth,small=cw<560,W0=Math.min(420,cw-20),X1=small?34:26,W2=small?124:132,X2=small?W0-W2:262,W1=small?X2-22-X1:190,X3=446,W3=190;let y=small?58:54;W=small?W0:X3+W3;   // narrow: each network is a heading over its names
    const node=(o)=>{L.push(o);return o},root=node({t:'root',x:0,y:14,w:Math.min(300,28+S.host.length*9.5),h:34,s:S.host}),at=new Map();
    const plus=(key,s,X,w,step)=>{const o=node({t:'more',x:X,y,w,h:20,s,tap(){more.set(key,(more.get(key)||0)+step);touch()}});y+=ROW;return o};
    for(const b of B.slice(0,bmax)){
      let head;if(small&&b.k!=='!'){head=node({t:'net',x:18,y:y+3,w:W-18,h:28,s:netName(S,b.ip),b});E.push([root,head,'trunk']);y+=36}
      const trunk=head||root,tt=head?'sub':'trunk',top=y,ipl=[...b.ips].sort((p,q)=>q[1].length-p[1].length),imax=6+(more.get(b.k)||0),kids=[];
      for(const[ip,l]of ipl.slice(0,imax)){
        const t0=y,key=b.k+ip,nmax=5+(more.get(key)||0),mine=[];
        l.sort((p,q)=>(q.name===S.host)-(p.name===S.host)||(p.kinds[0]==='web')-(q.kinds[0]==='web'));
        const show=l.length-nmax===1?nmax+1:nmax;
        for(const n of l.slice(0,show)){const o=node({t:'name',kind:n.kinds[0],x:X1,y,w:W1,h:20,s:label(n.name),n});y+=ROW;mine.push(o);E.push([trunk,o,tt])}
        if(l.length>show){const o=plus(key,`+ ${l.length-show} more names`,X1,W1,40);mine.push(o);E.push([trunk,o,tt])}
        if(ip){const o=node({t:'ip',x:X2,y:(t0+y-ROW)/2,w:W2,h:20,s:ip,ip});at.set(ip,o);kids.push(o);mine.forEach(m=>E.push([m,o]))}
      }
      if(ipl.length>imax)plus(b.k,small?`+ ${ipl.length-imax} more`:`+ ${ipl.length-imax} more addresses`,X2,W2+(small?0:30),20);
      if(head)kids.forEach(i=>E.push([i,head,'link']));else if(b.k!=='!'){const g=S.net[b.ip],o=node({t:'net',x:X3,y:(top+y-ROW)/2,w:W3,h:26,s:(g?.cc&&!priv(b.ip)?g.cc+'  ':'')+netName(S,b.ip),b});kids.forEach(i=>E.push([i,o]))}
      y+=16;
    }
    if(B.length>bmax)plus('bands',`+ ${B.length-bmax} more networks`,X1,W1,12);
    if(broken.length){for(const o of broken.slice(0,12)){const n=node({t:'name',kind:'bad',x:X1,y,w:W1,h:20,s:label(o.name),n:{name:o.name,ips:[],o}});E.push([root,n,'trunk']);if(small)y+=ROW;const t=node({t:'lost',x:small?X1+14:X2,y,w:small?W-X1-14:W2+W3+52,h:20,s:'leads nowhere: '+o.alias.at(-1),n:{name:o.name,ips:[],o}});E.push([n,t,small?'link':'']);y+=ROW}}
    /* extra addresses of names that have several */
    for(const o of L)if(o.t==='name')for(const i of o.n.ips.slice(1,4)){const t=at.get(i);if(t)E.push([o,t,'thin'])}
    H=y;if(!full)box.style.height=`min(56vh,540px,${Math.round(Math.max(170,H*(small?1:1.25)+24))}px)`;if(sel)sel=L.find(o=>o.t===sel.t&&o.s===sel.s)||null;
  }
  const fit=all=>{const w=c.clientWidth,ht=c.clientHeight;if(!w)return;const kw=(w-20)/W;K.k=all?Math.min(kw,(ht-24)/H,1.4):Math.max(.62,Math.min(1.25,kw));K.k=Math.max(.05,K.k);K.x=all?Math.max(10,(w-W*K.k)/2):10;K.y=all?Math.max(12,(ht-H*K.k)/2):12;touch()};
  function touch(re=true){if(re)dirtyModel=true;if(!queued){queued=true;requestAnimationFrame(paint)}}let dirtyModel=true;
  function paint(){
    queued=false;const w=c.clientWidth,ht=c.clientHeight;if(!w)return;const r=Math.min(2,devicePixelRatio||1);
    if(c.width!==Math.round(w*r)||c.height!==Math.round(ht*r)){c.width=Math.round(w*r);c.height=Math.round(ht*r)}
    x.setTransform(1,0,0,1,0,0);x.font='600 13px '+sans;if(dirtyModel){build();dirtyModel=false}
    if(!K.k){fit();return}
    x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,ht);x.translate(K.x,K.y);x.scale(K.k,K.k);
    const y0=-K.y/K.k-20,y1=(ht-K.y)/K.k+20,on=new Set();
    if(sel){on.add(sel);for(const f of[0,1])for(let grew=true,front=new Set([sel]);grew;){grew=false;for(const e of E)if(e[2]!=='trunk'&&e[2]!=='sub'&&front.has(e[f])&&!front.has(e[1-f])){front.add(e[1-f]);on.add(e[1-f]);grew=true}if(front.size>800)break}}
    /* lines */
    const trunk=E.filter(e=>e[2]==='trunk');x.lineWidth=1.3;x.strokeStyle='#4a4a51';
    if(trunk.length){x.beginPath();x.moveTo(12,31);x.lineTo(12,Math.min(y1,trunk.at(-1)[1].y));for(const[,b]of trunk)if(b.y>y0&&b.y<y1){x.moveTo(12,b.y);x.lineTo(b.x,b.y)}x.stroke()}
    x.beginPath();for(const[a,b,t]of E)if(t==='sub'&&b.y>y0&&a.y<y1){x.moveTo(26,a.y+a.h/2);x.lineTo(26,b.y);x.lineTo(b.x,b.y)}x.stroke();
    for(const hot of[false,true])for(const[a,b,t]of E){
      if(t==='trunk'||t==='sub'||t==='link'||Math.max(a.y,b.y)<y0||Math.min(a.y,b.y)>y1)continue;const is=sel&&on.has(a)&&on.has(b);if(t==='thin'&&!is)continue;if(!!is!==hot)continue;
      x.strokeStyle=is?'#fff':sel?'#3a3a3d':t==='thin'?'#4a4a4e':'#85858a';x.lineWidth=is?2:1.2;x.setLineDash(t==='thin'?[3,4]:[]);
      const p=a.x+a.w,q=b.x,m=(q-p)/2;x.beginPath();x.moveTo(p,a.y);x.bezierCurveTo(p+m,a.y,q-m,b.y,q,b.y);x.stroke();
    }
    x.setLineDash([]);x.textBaseline='middle';
    for(const o of L){
      if(o.y<y0||o.y>y1)continue;const dim=sel&&!on.has(o)&&o.t!=='root',X=o.x,Y=o.y-o.h/2,solid=o.t==='net'||o.t==='root';x.globalAlpha=dim?.4:1;
      const hot=o===sel||o.t==='root',edge=(p)=>{x.beginPath();x.roundRect(X,Y,o.w,o.h,p)},R=o.t==='ip'?4:o.h/2;
      x.fillStyle=hot?'#f3f3f0':solid?'#2b2b30':o.t==='ip'?'#18181b':o.t==='more'||o.t==='lost'?'#060607':'#0f0f11';edge(R);x.fill();
      x.strokeStyle=hot?'#f3f3f0':solid?'#6a6a72':o.t==='more'?'#85858c':'#4a4a51';x.lineWidth=1.1;x.setLineDash(o.t==='more'||o.t==='lost'?[4,3]:[]);x.stroke();x.setLineDash([]);
      if(K.k>.24){
        let tx=X+(o.t==='ip'?8:11);const ink=hot?'#0a0a0b':'#f3f3f0';
        if(o.t==='name'){mark(o.kind,X+12,o.y,ink);tx=X+23}
        x.fillStyle=ink;x.font=o.t==='root'?'600 16px '+sans:o.t==='ip'?'500 12px '+mono:(solid?'600':'500')+' 13px '+sans;
        const s=o.cut??=fitText(o.s,X+o.w-tx-6);x.fillText(s,tx,o.y+.5);
      }
      x.globalAlpha=1;
    }
  }
  function mark(k,X,Y,ink){x.fillStyle=x.strokeStyle=ink;x.beginPath();if(k==='ns')x.rect(X-4,Y-4,8,8);else if(k==='mail'){x.moveTo(X,Y-5.5);x.lineTo(X+5.5,Y);x.lineTo(X,Y+5.5);x.lineTo(X-5.5,Y);x.closePath()}else if(k==='bad'){x.lineWidth=2;x.moveTo(X-4,Y-4);x.lineTo(X+4,Y+4);x.moveTo(X+4,Y-4);x.lineTo(X-4,Y+4);x.stroke();return}else x.arc(X,Y,4.3,0,7);if(k==='web'){x.lineWidth=1.8;x.stroke()}else x.fill()}
  const KIND={web:'Website or service',ns:'Nameserver',mail:'Mail server',bad:'Broken alias'};
  function tell(){
    if(!sel){info.replaceChildren();return}const o=sel;let rows,name;
    if(o.t==='net'){const g=S.net[o.b.ip]||{};name=netName(S,o.b.ip);rows=[['Kind','Network owner'],['Network number',g.asn&&'AS'+g.asn],['Country of these addresses',country(g.cc)],['Names shown on it',Dom.num(o.b.n)],['Addresses',Dom.num(o.b.ips.size)]]}
    else if(o.t==='ip'){const g=S.net[o.ip]||{};name=o.ip;rows=[['Kind','Server address'],['Network',netName(S,o.ip)],['Country',country(g.cc)],['Names here',Dom.num([...S.names.values()].filter(n=>n.ips.includes(o.ip)).length)]]}
    else if(o.t==='root'){name=S.host;rows=[['Kind','The domain you looked up'],['Address',(S.main.ips||[]).join(', ')]]}
    else{const n=o.n;name=n.name;rows=[['Kind',(n.kinds||['bad']).map(k=>KIND[k]).join(', ')],['Address',n.ips.join(', ')],['Alias of',n.o?.alias?.join(', then ')],['Service',n.o?.service],['Seen by',n.o&&seen(n.o)]]}
    info.replaceChildren(kit.note(h('div',{},css(h('strong',{textContent:name}),{overflowWrap:'anywhere'}),kit.kv(rows),kit.bar(o.t!=='net'&&btn('Trace it',()=>{gin.value=name;trace(name)}),btn('Close',()=>{sel=null;tell();touch(false)})))));
  }
  const zoom=(f,X,Y)=>{const k=Math.min(3,Math.max(.05,K.k*f));f=k/K.k;K.x=X-(X-K.x)*f;K.y=Y-(Y-K.y)*f;K.k=k;moved=true;touch(false)},mid=f=>zoom(f,c.clientWidth/2,c.clientHeight/2);
  /* A plain wheel keeps scrolling the page unless the map fills the screen */
  c.addEventListener('wheel',e=>{if(!full&&!e.ctrlKey&&!e.metaKey)e.stopImmediatePropagation()},{passive:true});
  const move=(a,b)=>{K.x+=a;K.y+=b;const w=c.clientWidth,t=c.clientHeight;K.x=Math.min(w-60,Math.max(60-W*K.k,K.x));K.y=Math.min(t-60,Math.max(60-H*K.k,K.y));moved=true;touch(false)};
  gestures(c,{pan:move,pinchPan:true,zoom,
    tap([a,b]){a=(a-K.x)/K.k;b=(b-K.y)/K.k;const pad=Math.max(3,8/K.k-8),o=L.find(o=>a>=o.x-pad&&a<=o.x+o.w+pad&&Math.abs(b-o.y)<=Math.min(ROW/2,o.h/2+pad));if(o?.tap)return o.tap();sel=o===sel?null:o||null;tell();touch(false)}});
  const big=btn('Full screen',()=>setFull(!full),narrow()?'pri':''),esc=e=>{if(e.key==='Escape')setFull(false)};
  const tools=css(h('div',{},btn('+',()=>mid(1.35)),btn('\u2212',()=>mid(1/1.35)),btn('See all',()=>{moved=false;fit(true)}),big),{display:'flex',gap:'6px',flexWrap:'wrap',margin:'10px 0'});
  tools.children[0].setAttribute('aria-label','Zoom in');tools.children[1].setAttribute('aria-label','Zoom out');
  /* On a phone a finger on the small map keeps scrolling the page; the full-screen map takes every gesture */
  const gap=h('div');function setFull(v){
    if(v===full)return;full=v;c.style.touchAction=v?'none':'pan-y';if(v){wrap.replaceWith(gap);document.body.append(wrap)}else gap.replaceWith(wrap);big.textContent=v?'Close map':'Full screen';css(wrap,v?{position:'fixed',inset:'0',zIndex:'60',background:'var(--bg)',padding:'max(10px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom))',display:'flex',flexDirection:'column'}:{position:'',inset:'',zIndex:'',background:'',padding:'',display:'',flexDirection:''});
    css(box,{...(v?{height:'auto'}:{}),flex:v?'1':'',minHeight:v?'0':''});css(info,v?{maxHeight:'38vh',overflow:'auto'}:{maxHeight:'',overflow:''});
    v?addEventListener('keydown',esc):removeEventListener('keydown',esc);K.k=0;touch();big.focus({preventScroll:true});if(!v)wrap.scrollIntoView({block:'nearest'});
  }
  const key=(f,s)=>{const i=css(h('canvas',{width:28,height:28}),{width:'14px',height:'14px',flex:'none'}),q=i.getContext('2d');i.setAttribute('aria-hidden','true');q.scale(2,2);f(q);return css(h('span',{},i,s),{display:'inline-flex',gap:'6px',alignItems:'center'})};
  const ink=q=>{q.fillStyle=q.strokeStyle='#fff';q.lineWidth=1.8;q.beginPath()};
  const legend=css(h('div',{},key(q=>{ink(q);q.arc(7,7,4.3,0,7);q.stroke()},'Website or service'),key(q=>{ink(q);q.rect(3,3,8,8);q.fill()},'Nameserver'),key(q=>{ink(q);q.moveTo(7,1);q.lineTo(13,7);q.lineTo(7,13);q.lineTo(1,7);q.fill()},'Mail server'),key(q=>{ink(q);q.moveTo(3,3);q.lineTo(11,11);q.moveTo(11,3);q.lineTo(3,11);q.stroke()},'Broken alias')),{display:'flex',flexWrap:'wrap',gap:'4px 16px',color:'var(--dim)',fontSize:'14px',margin:'8px 0'});
  box.append(c);c.style.touchAction='pan-y';c.addEventListener('keydown',e=>{const d={ArrowLeft:[50,0],ArrowRight:[-50,0],ArrowUp:[0,50],ArrowDown:[0,-50]}[e.key];if(d){e.preventDefault();move(...d)}});document.fonts?.ready.then(()=>touch());const wrap=h('div',{},tools,box,legend,info);
  let w0=0;new ResizeObserver(()=>{if(c.clientWidth!==w0){w0=c.clientWidth;if(!moved||full)K.k=0;touch();return}touch(false)}).observe(c);
  return{el:wrap,touch,stop:()=>{if(full)setFull(false)}};
}
const seenShort=o=>bits(o.src)>1?bits(o.src)+' sources':seen(o);
/* kit.exports, with a Copy button that copies on the first tap */
const exporter=(n,r)=>{const e=kit.exports(n,r);e.firstChild.replaceWith(copy(JSON.stringify(r,null,1)));return e};
const seen=o=>SRC.filter((_,i)=>o.src>>i&1).map(s=>s[1]).join(', ')||(o.own?'Its own DNS records':'Common name we tried');

/* ---------- into the site's trace graph, which holds 400 items ---------- */
function toGraph(S){
  if(N.size>=395)return toast('The trace graph is full. Clear it in Cases first.');
  const root=add('domain',S.host,null,'');if(!root)return toast('The trace graph is full. Clear it in Cases first.');
  const items=()=>[...N.values()].filter(n=>n.type!=='group').length,had=items(),start=N.size,cap=Math.min(395,start+170),room=()=>N.size<cap,put=(t,l,p,rel,i)=>room()&&p?add(t,l,p,rel,i):undefined,sub=s=>room()?group(root,s):undefined;
  const owner=(ip,n)=>{const g=S.net[ip];if(n&&g?.org)n.info.Network=g.org+(g.asn?` (AS${g.asn})`:'')+(g.cc?', '+country(g.cc):'')};
  const addr=(p,ip,rel)=>{const n=put('ip',ip,p,rel);owner(ip,n);return n};
  if(S.main.ips?.length){const g=sub('Servers');S.main.ips.slice(0,6).forEach(i=>addr(g,i,'points to'))}
  if(S.main.ns.length){const g=sub('Nameservers');S.main.ns.slice(0,6).forEach(n=>{const e=put('ns',n.host,g,'nameserver');n.ips?.slice(0,1).forEach(i=>e&&addr(e,i,'points to'))})}
  if(S.main.mx.length){const g=sub('Mail');S.main.mx.slice(0,6).forEach(n=>{const e=put('mail',n.host,g,'receives mail');n.ips?.slice(0,1).forEach(i=>e&&addr(e,i,'points to'))})}
  const nets=new Map();for(const o of S.names.values())for(const i of o.ips.slice(0,1)){const g=S.net[i];if(g?.org&&!priv(i)){const e=nets.get(g.org)||{n:0,g};e.n++;nets.set(g.org,e)}}
  if(nets.size){const g=sub('Networks');[...nets].sort((a,b)=>b[1].n-a[1].n).slice(0,10).forEach(([k,e])=>put('org',k,g,'hosts names here',{...(e.g.asn?{ASN:'AS'+e.g.asn}:{}),Names:String(e.n)}))}
  const bad=[...S.names.values()].filter(o=>o.check);if(bad.length){const g=sub('Worth checking');bad.slice(0,10).forEach(o=>put('domain',o.name,g,'broken alias',{Alias:o.alias.at(-1)}))}
  const live=[...S.names.values()].filter(o=>o.state==='live'&&!isWild(S,o));let n=0;if(live.length){const g=sub('Subdomains');for(const o of live){if(!room()||n>=80)break;const e=put('domain',o.name,g,'subdomain',{'Seen by':seen(o),...(o.service?{Service:o.service}:{})});if(e){n++;o.ips.slice(0,1).forEach(i=>addr(e,i,'points to'))}}}
  auto=true;last=root;gin.value=S.host;go('graph');layout();stat();
  toast(`Added ${plural(items()-had,'item')}. ${live.length>n?`${Dom.num(live.length-n)} live names were left out to keep the graph readable.`:'The graph holds 400 in all.'}`);
}

/* ---------- page ---------- */
Dom.add({id:'dnsmap',name:'DNS and subdomains',cmd:'dnsmap',
  about:'See every DNS record a website publishes, the other names it uses, and which networks they run on.',
  icon:'M12 3v5M12 8H5v5M12 8h7v5M12 8v5M3 13h4v4H3zM10 13h4v4h-4zM17 13h4v4h-4zM5 17v4M12 17v4M19 17v4',
  verbs:'(?:dns(?: map| records)?|subdomains?)(?: for| of| on)?',
  async run(v,{paint,live}){
    const typed=Dom.host(v),main=await Dom.call('dnsmap',{host:typed});if(!live())return;
    const S={host:main.host,main,names:new Map(),net:{...main.net},src:{},missed:[...main.missed],busy:0,looking:true,stop:false,err:''};
    const name=(n,src=0)=>{let o=S.names.get(n);if(!o)S.names.set(n,o={name:n,src:0,state:'todo',ips:[],alias:[]});o.src|=src;return o};
    name('www.'+S.host);
    for(const n of[...main.ns.map(x=>x.host),...main.mx.map(x=>x.host),...main.records.filter(r=>r.type==='SRV'||r.type==='CNAME').map(r=>r.value.split(' ')[0]),...main.records.filter(r=>r.type==='TXT'&&/^v=spf1/i.test(r.value)).flatMap(r=>[...r.value.matchAll(/(?:include:|redirect=|a:|mx:)([a-z0-9_.-]+)/gi)].map(m=>m[1].toLowerCase()))])if(n.endsWith('.'+S.host))name(n).own=true;
    /* fixed parts */
    const lead=h('p'),nums=h('div'),work=h('p',{className:'dim'}),bar=h('div'),warn=h('div'),nets=h('div'),list=h('div'),foot=h('div'),count=h('p',{className:'dim'}),srcs=h('div'),miss=h('div'),map=drawMap(S);
    work.setAttribute('role','status');[lead,work].forEach(e=>css(e,{maxWidth:'70ch'}));work.style.margin='14px 0';css(warn,{display:'grid',gap:'var(--gap)'});
    const PAGE=narrow()?12:40;let want='',only='all',shown=PAGE,timer;
    const fi=h('input',{type:'search',placeholder:'Name, address, network or service',ariaLabel:'Filter names',oninput(){want=fi.value.trim().toLowerCase();shown=PAGE;clearTimeout(timer);timer=setTimeout(table,120)}}),fs=h('select',{ariaLabel:'Show',onchange(){only=fs.value;shown=PAGE;table()}});
    const order=()=>[...S.names.values()].sort((a,b)=>RANK(a)-RANK(b)||bits(b.src)-bits(a.src)||a.name.split('.').length-b.name.split('.').length||(a.name<b.name?-1:1));
    const RANK=o=>o.state==='todo'?5:o.check?0:{live:1,dangling:2,empty:2,unknown:3,gone:4}[o.state];let sorted=[];const FILT={all:['All names',()=>true],live:['Live',o=>o.state==='live'],check:['Worth checking',o=>o.check],inner:['Internal addresses',o=>o.ips.some(priv)],gone:['No longer exist',o=>o.state==='gone'||o.state==='dangling'],empty:['No address',o=>o.state==='empty'],unknown:['Could not check',o=>o.state==='unknown'],todo:['Not checked yet',o=>o.state==='todo']};
    const match=o=>FILT[only][1](o)&&(!want||o.name.includes(want)||o.ips.some(i=>i.includes(want)||netName(S,i).toLowerCase().includes(want))||o.alias.some(a=>a.includes(want))||(o.service||'').toLowerCase().includes(want));
    const detail=o=>o.state==='live'?`${o.ips[0]}${o.ips.length>1?` and ${o.ips.length-1} more`:''}`:o.state==='dangling'?'Alias of '+o.alias.at(-1)+', which does not exist':o.state==='empty'?o.v6===false?'No IPv4 address. IPv6 could not be checked':'Name exists, but has no address':'';
    const stateTag=o=>css(kit.tag(o.check?'Worth checking':isWild(S,o)?'Catch-all':o.ips.length&&o.ips.every(priv)?'Internal':STATE[o.state],o.check?'bad':''),{whiteSpace:'nowrap'});
    function table(){
      const l=sorted.filter(match),cut=l.slice(0,shown);
      count.textContent=l.length?`Showing ${Dom.num(cut.length)} of ${Dom.num(l.length)}`:S.names.size?'No names match.':'No names yet.';
      list.replaceChildren(cut.length?narrow()?kit.list(cut.map(o=>item(h('span',{},h('strong',{textContent:o.name}),h('div',{className:'dim',textContent:[detail(o),o.ips[0]&&[netName(S,o.ips[0]),country(S.net[o.ips[0]]?.cc)].filter(Boolean).join(', '),o.service].filter(Boolean).join(' · ')}),h('div',{className:'dim',textContent:'Seen by '+seenShort(o)})))).map((e,i)=>{e.append(stateTag(cut[i]));return e})):
        kit.table(['Name','Status','Address','Network','Country','Service','Seen by'],cut.map(o=>[o.name,stateTag(o),detail(o),o.ips[0]?netName(S,o.ips[0]):'',country(S.net[o.ips[0]]?.cc),o.service||'',seenShort(o)])):'');
      if(l.length>cut.length)list.append(kit.bar(btn(`Show ${Math.min(100,l.length-cut.length)} more`,()=>{shown+=100;table()})));
    }
    const rows=()=>sorted.filter(match).map(o=>({name:o.name,status:isWild(S,o)?'Live, same as the catch-all':STATE[o.state],addresses:o.ips.join(' '),alias_of:o.alias.join(' '),network:o.ips[0]?netName(S,o.ips[0]):'',network_number:S.net[o.ips[0]]?.asn?'AS'+S.net[o.ips[0]].asn:'',country:S.net[o.ips[0]]?.cc||'',service:o.service||'',seen_by:seen(o),worth_checking:o.check?'yes':''}));
    let pend;const refresh=now=>{if(now){clearTimeout(pend);pend=0;return render()}pend||=setTimeout(()=>{pend=0;render()},220)};
    function render(){
      if(!live())return;const W0=S.names.get('www.'+S.host);if(W0&&!W0.src&&W0.state==='gone')S.names.delete(W0.name);const T=tally(S),top=mainNet(S);sorted=order();
      const known=T.total;
      const what=!known?S.looking?'Looking for other names it uses.':S.missed.filter(m=>SRC.some(s=>s[0]===m.what)).length>=SRC.length?'None of the name sources could be reached, so other names could not be checked.':'No other names were found in the public sources.'
        :`${plural(known,'other name')} found. ${T.done?(T.done===1?T.live?'It is live':'It is not live':`${Dom.num(T.live)} of the ${Dom.num(T.done)} checked ${T.live===1?'is':'are'} live`)+(T.nets.size?`, on ${plural(T.ips,'address','addresses')} in ${plural(T.nets.size,'network')}`:'')+'.':''}${top?` Most run on ${top[0].replace(/\.$/,'')}.`:''}`;
      const ip=main.ips?.[0];const deaf=!S.looking&&!SRC.some(([id])=>S.src[id]);lead.textContent=(ip?`${S.host} is at ${ip}${main.ips.length>1?` and ${main.ips.length-1} more`:''}${S.net[ip]?.org?', run by '+S.net[ip].org.replace(/\.$/,''):''}. `:main.ips?`${S.host} has no web address of its own. `:`The address of ${S.host} could not be checked. `)+what+(deaf&&known?' None of the name sources answered, so these come only from its own records and the common names we tried. More are likely to exist.':'');
      nums.replaceChildren(kit.stats([[Dom.num(known),known===1?'other name':'other names'],[Dom.num(T.live),'live'],[Dom.num(T.ips),T.ips===1?'address':'addresses'],[Dom.num(T.nets.size),T.nets.size===1?'network':'networks']]));
      const left=T.todo;work.textContent=S.looking?`Checked ${Dom.num(T.done)} of ${Dom.num(T.total)} names. ${S.looking==='slow'?'Still waiting for crt.sh and the Wayback Machine, which can take 20 more seconds.':'Asking the public sources, which can take 15 seconds.'}`:S.busy?`Checking names: ${Dom.num(T.done)} of ${Dom.num(T.total)} done.`:left?`Checked ${Dom.num(T.done)} of ${Dom.num(T.total)} names. The rest have not been checked yet.`:T.unknown?`Checked ${Dom.num(T.done)} of ${Dom.num(T.total)} names. ${Dom.num(T.unknown)} could not be checked.`:T.total?T.total===1?'The one name found was checked.':`All ${Dom.num(T.total)} names checked.`:'';
      if(S.late&&!S.looking)work.textContent+=' crt.sh is slow right now. Any names it adds will appear here.';
      if(S.err)work.textContent+=' '+S.err;
      bar.replaceChildren(kit.bar(S.busy&&S.goal>T.done+T.unknown+PER*2?btn('Stop',()=>{S.stop=true}):null,!S.busy&&left>360?btn('Check 360 more',()=>resolve(360)):null,!S.busy&&left?btn(`Check all ${Dom.num(left)}`,()=>resolve(1e9),'pri'):null,!S.busy&&!left&&T.unknown?btn(`Try ${plural(T.unknown,'failed name')} again`,()=>{for(const o of S.names.values())if(o.state==='unknown')o.state='todo';resolve(1e9)}):null,!S.looking&&S.missed.filter(m=>m.what!=='crtsh'||!S.late).some(m=>SRC.some(s=>s[0]===m.what))?btn('Ask the missing sources again',again):null,btn('Add to trace graph',()=>toGraph(S))));
      /* worth checking, internal, catch-all */
      const bad=sorted.filter(o=>o.check),W=[];
      if(bad.length)W.push(kit.card('Worth checking',h('p',{textContent:`${plural(bad.length,'name')} ${bad.length===1?'leads':'lead'} to another company's service, but the address there does not exist. Old records like this can sometimes be claimed by a stranger. This is a lead, not proof: nothing was tested. The owner should remove the record or set the service up again.`}),kit.list(bad.slice(0,25).map(o=>item(h('span',{},h('strong',{textContent:o.name}),h('div',{className:'dim',textContent:'Leads to '+o.alias.at(-1)})),o.service||'Outside service'))),bad.length>25&&btn('Show all in the table',()=>{only=fs.value='check';table();fs.scrollIntoView({block:'center'})})));
      if(T.inner)W.push(kit.note(`${plural(T.inner,'name')} ${T.inner===1?'points':'point'} to an internal address, one that only works inside a private network. It is public record, but shows how that network is laid out.`,'warn'));
      if(main.wildcard.state==='yes')W.push(kit.note(`This domain answers for any name, even made-up ones${main.wildcard.alias.length?` (they lead to ${main.wildcard.alias.at(-1)})`:''}. ${T.wild?`${plural(T.wild,'name')} below ${T.wild===1?'gives':'give'} that same answer, marked Catch-all, so ${T.wild===1?'it':'they'} may not be real.`:''}`,'warn'));
      warn.replaceChildren(...W);warn.style.display=W.length?'grid':'none';
      /* networks */
      const M=new Map();for(const o of S.names.values())for(const i of o.ips){const k=netKey(S,i),e=M.get(k)||{ip:i,n:new Set(),ips:new Map(),cc:new Set()};M.set(k,e);e.n.add(o.name);(e.ips.get(i)||e.ips.set(i,[]).get(i)).push(o.name);if(S.net[i]?.cc)e.cc.add(S.net[i].cc)}
      const G=[...M.values()].sort((a,b)=>b.n.size-a.n.size),open=new Set([...nets.querySelectorAll('details[open]')].map(d=>d.dataset.k));
      nets.style.display=G.length?'':'none';nets.replaceChildren(G.length?kit.card('Networks',h('p',{className:'dim',textContent:'Names grouped by who runs the server. Country is where the address is registered or estimated to be, and can be wrong for large networks.'}),...G.slice(0,30).map(e=>{const k=netKey(S,e.ip),d=kit.more(`${netName(S,e.ip)}${S.net[e.ip]?.asn?` (AS${S.net[e.ip].asn})`:''}: ${plural(e.n.size,'name')}, ${plural(e.ips.size,'address','addresses')}${e.cc.size?', '+[...e.cc].slice(0,3).map(country).join(', '):''}`);d.dataset.k=k;const fill=()=>{if(d.open&&d.children.length===1)d.append(kit.list([...e.ips].sort((a,b)=>b[1].length-a[1].length).slice(0,40).map(([i,l])=>item(h('span',{},h('strong',{textContent:i}),h('div',{className:'dim',textContent:l.slice(0,12).join(', ')+(l.length>12?` and ${l.length-12} more`:'')})),plural(l.length,'name')))),e.ips.size>40?h('p',{className:'dim',textContent:`${Dom.num(e.ips.size-40)} more addresses are in the table and the download.`}):'')};d.ontoggle=fill;if(open.has(k)){d.open=true;fill()}return d}),G.length>30&&h('p',{className:'dim',textContent:`${G.length-30} smaller networks are in the table and the download.`})):'');
      /* filter counts, sources, gaps */
      const keep=only;fs.replaceChildren(...Object.entries(FILT).map(([k,[s,f]])=>[k,s,k==='all'?T.total:sorted.filter(f).length]).filter(x=>x[2]||x[0]===keep||x[0]==='all').map(([k,s,n])=>h('option',{value:k,textContent:`${s} (${Dom.num(n)})`,selected:k===keep})));
      srcs.replaceChildren(...SRC.map(([id,s])=>{const r=S.src[id],m=S.missed.find(x=>x.what===id);return item(s,id==='crtsh'&&S.late?'Still waiting':m?'Could not check':!r?'Waiting':id==='crtsh'&&!r.count?'Empty answer, may be incomplete':r.count?`${plural(r.count,'name')}${r.partial?', first part only':''}`:'None found')}));
      if(S.over)srcs.append(h('p',{className:'dim',textContent:`This site has more names than can be listed here. About ${Dom.num(S.over)} seen by fewer sources were left out.`}));
      const u=[...new Map(S.missed.map(m=>[m.what,m])).values()];miss.replaceChildren(Dom.missed(S.late?u.filter(m=>m.what!=='crtsh'):u,LABEL)||'');miss.style.display=u.length?'':'none';
      table();map.touch();
    }
    /* checking names, two batches at a time */
    async function resolve(max){
      if(S.busy)return S.job;S.stop=false;S.err='';S.goal=[...S.names.values()].filter(o=>o.state!=='todo').length+max;let used=0,bad=0;S.busy=1;
      const next=()=>{if(S.stop||used>=max||bad>2||!live())return null;const l=order().filter(o=>o.state==='todo'&&!o.wait).slice(0,Math.min(PER,max-used));l.forEach(o=>o.wait=true);used+=l.length;return l.length?l:null};
      const worker=async()=>{for(let l;l=next();){
        try{const d=await Dom.call('dnsmap',{host:S.host,names:l.map(o=>o.name).join(',')});if(!live())return;bad=0;Object.assign(S.net,d.net);for(const r of d.hosts){const o=S.names.get(r.name);if(o)Object.assign(o,r)}S.missed.push(...d.missed)}
        catch(e){bad++;for(const o of l)if(o.state==='todo')o.state='unknown';if(bad>2)S.err='Checking stopped: '+e.message}
        l.forEach(o=>delete o.wait);refresh()}};
      S.job=Promise.all([worker(),worker()]).then(()=>{S.busy=0;refresh(true);return fill()});refresh();return S.job;
    }
    /* Common names, tried straight away so there is something useful even when every name source is down. Pointless when the domain answers for anything. */
    const guess=async()=>{if(main.wildcard.state!=='no')return;try{const d=await Dom.call('dnsmap',{host:S.host,names:COMMON.map(n=>n+'.'+S.host).join(',')});if(!live())return;Object.assign(S.net,d.net);for(const r of d.hosts)if(r.state==='live'||r.state==='dangling')Object.assign(name(r.name),r);refresh()}catch{}};
    /* Second try at who runs an address. Neighbours in the same small block always share an owner. */
    const tried=new Set(),num4=i=>i.split('.').reduce((a,b)=>a*256+ +b,0),inside=(i,c)=>{if(i.includes(':')||c.includes(':'))return false;const[b,n]=c.split('/'),z=2**(32-n);return Math.floor(num4(i)/z)===Math.floor(num4(b)/z)},block=i=>i.includes(':')?i.split(':').slice(0,3).join(':'):i.replace(/\.\d+$/,'');
    async function fill(){
      const need=()=>{const m=new Map();for(const i of[...(main.ips||[]),...[...main.ns,...main.mx].flatMap(x=>x.ips||[]),...[...S.names.values()].flatMap(o=>o.ips)])if(!priv(i)&&!S.net[i]?.asn){const b=block(i);(m.get(b)||m.set(b,new Set()).get(b)).add(i)}return m};
      for(let k=0;k<5&&live();k++){
        const m=need(),l=[...m].filter(e=>!tried.has(e[0])).sort((a,b)=>b[1].size-a[1].size).slice(0,18);if(!l.length)break;l.forEach(e=>tried.add(e[0]));
        try{const d=await Dom.call('dnsmap',{host:S.host,ips:l.map(e=>[...e[1]][0]).join(',')});for(const[,set]of l){const g=d.net[[...set][0]];if(!g)continue;for(const i of set)S.net[i]=g;if(g.range)for(const e of need().values())for(const i of e)if(inside(i,g.range))S.net[i]=g}}catch{break}
      }
      if(!need().size)S.missed=S.missed.filter(x=>x.what!=='owners');refresh();
    }
    const again=async()=>{
      const bad=k=>S.missed.some(m=>SRC.slice(...k).some(s=>s[0]===m.what)),f=bad([0,4]),s=bad([4,6]);S.missed=S.missed.filter(m=>!SRC.some(x=>x[0]===m.what));S.looking=s?'slow':'fast';refresh(true);
      await Promise.all([f&&gather('fast',0),s&&gather('slow',4)]);if(!live())return;S.looking=false;refresh(true);const T=tally(S);if(T.todo&&T.done+T.unknown<FIRST)await resolve(FIRST-T.done-T.unknown);
    };
    /* crt.sh often needs a minute, longer than our server may wait. It also answers browsers, so this one goes on waiting while the rest of the page is ready. */
    const patient=async()=>{
      if(S.late)return;S.late=true;refresh();const end=Date.now()+85000;
      try{
        for(let i=0;i<4&&live();i++){
          const r=await fetch(`https://crt.sh/?q=%25.${S.host}&output=json&deduplicate=Y`,{signal:AbortSignal.timeout(Math.max(1000,end-Date.now()))}).catch(e=>{if(e?.name==='TimeoutError')throw e;return null});
          if(r?.status===429)break;
          if(r?.ok){
            const rd=r.body.getReader(),dec=new TextDecoder(),parts=[];let n=0,cut=false;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(dec.decode(value,{stream:true}));if((n+=value.length)>4e6){cut=true;rd.cancel().catch(()=>{});break}}
            const text=parts.join('');if(!live())return;if(!/^\s*\[/.test(text))break;const u=new Set();
            for(const m of text.replaceAll('\\n',' ').toLowerCase().matchAll(/[a-z0-9_*.-]+/g)){const x=m[0].replace(/^(\*\.)+/,'');if(x.endsWith('.'+S.host)&&!/[*]|\.\.|^[.-]/.test(x)&&x.length<254)u.add(x)}
            for(const x of u)if(S.names.size<8000||S.names.has(x))name(x,16);else S.over=(S.over||0)+1;
            S.src.crtsh={id:'crtsh',count:u.size,partial:cut};S.missed=S.missed.filter(m=>m.what!=='crtsh');break;
          }
          if(Date.now()>end-15000)break;await new Promise(f=>setTimeout(f,8000));
        }
      }catch{}
      S.late=false;if(!live())return;refresh(true);await S.job;const T=tally(S),n=FIRST-T.done-T.unknown;if(live()&&!S.looking&&n>0&&T.todo)await resolve(n);
    };
    const gather=async(which,shift)=>{
      const mine=SRC.slice(shift,which==='fast'?4:6);
      try{const d=await Dom.call('dnsmap',{host:S.host,find:which},60000);for(const[n,m]of d.names)if(S.names.size<8000||S.names.has(n))name(n,m<<shift);else S.over=(S.over||0)+1;for(const s of d.sources)if(s.count!=null)S.src[s.id]=s;S.missed.push(...d.missed);S.over=(S.over||0)+d.total-d.names.length}
      catch(e){S.missed.push(...mine.map(s=>({what:s[0],why:'did not answer'})))}
      if(which==='slow'&&live()&&S.missed.some(m=>m.what==='crtsh'))patient();
      /* Cert Spotter counts by address, so when the shared one is used up, this browser may still ask */
      if(which==='fast'&&S.missed.some(m=>m.what==='certspotter'))try{const l=await getJSON(`https://api.certspotter.com/v1/issuances?domain=${S.host}&include_subdomains=true&expand=dns_names`),u=new Set(l.flatMap(c=>c.dns_names||[]).map(n=>String(n).toLowerCase().replace(/^\*\./,'')).filter(n=>n.endsWith('.'+S.host)&&/^[a-z0-9_.-]+$/.test(n)&&!n.includes('..')));u.forEach(n=>name(n,1));S.src.certspotter={count:u.size,partial:l.length>=100};S.missed=S.missed.filter(m=>m.what!=='certspotter')}catch{}
    };
    /* records */
    const R=main.records,types=Object.keys(WHAT),not=new Set(main.missed.map(m=>m.what)),none=types.filter(t=>!R.some(r=>r.type===t)&&!not.has(t)&&t!=='CNAME');
    const recs=kit.card('DNS records',...types.filter(t=>R.some(r=>r.type===t)).map(t=>{const l=R.filter(r=>r.type===t).sort((a,b)=>(a.pref||0)-(b.pref||0)),d=kit.more(`${WHAT[t][0]} (${t}): ${l.length}`,h('p',{className:'dim',textContent:WHAT[t][1]}),kit.list(l.slice(0,60).map(r=>item(h('span',{},h('strong',{textContent:r.value==='.'?'This domain does not accept email':(r.pref!=null?r.pref+'  ':'')+r.value}),h('div',{className:'dim',textContent:[r.name!==S.host&&r.name,r.note,t==='TXT'&&/^v=spf1/i.test(r.value)&&'Which servers may send email for this domain (SPF)',t==='TXT'&&/^v=dmarc1/i.test(r.value)&&'What to do with fake email from this domain (DMARC)',t==='TXT'&&/^v=stsv1/i.test(r.value)&&'Asks for encrypted email delivery (MTA-STS)',t==='TXT'&&/^v=tlsrpt/i.test(r.value)&&'Where to report failed encryption (TLS-RPT)','kept for '+ttl(r.ttl)].filter(Boolean).join(' · ')}))))),l.length>60?h('p',{className:'dim',textContent:`${l.length-60} more are in the download.`}):'');if(['A','MX','NS'].includes(t))d.open=true;return d}),
      none.length?h('p',{className:'dim',textContent:'None published: '+none.map(t=>`${/^IP/.test(WHAT[t][0])?WHAT[t][0]:WHAT[t][0].toLowerCase()} (${t})`).join(', ')+'.'}):null,
      S.host!==main.root?h('p',{className:'dim',textContent:`This is a name under ${main.root}, so nameservers and zone details usually sit there instead.`}):null,
      exporter(S.host+'-dns-records',R.map(r=>({name:r.name,type:r.type,preference:r.pref??'',value:r.value,seconds_kept:r.ttl}))));
    const DN={on:['ok','Records are signed (DNSSEC)','A visitor\'s DNS service can tell if someone tampers with them.'],off:['none','Records are not signed (DNSSEC)','Common, and not a fault by itself. Fake answers are harder to spot without it.'],half:['warn','Signing is only half set up (DNSSEC)','There are signing keys, but the parent domain does not link to them, so they are not used.'],parent:['ok','Records are signed by the parent domain (DNSSEC)','Tampering can be detected.'],unconfirmed:['warn','Signing could not be confirmed (DNSSEC)','A signature link exists, but the DNS service we asked did not confirm it.'],unknown:['warn','Signing could not be checked (DNSSEC)','One of the answers needed did not arrive.']}[main.dnssec];
    const dm=main.policy.DMARC,pol=dm?.match(/;\s*p\s*=\s*(\w+)/i)?.[1]?.toLowerCase();
    const checks=kit.card('Set-up checks',kit.check(...DN),kit.check(main.wildcard.state==='yes'?'warn':main.wildcard.state==='no'?'ok':'warn',main.wildcard.state==='yes'?'Answers for any name':main.wildcard.state==='no'?'Only real names answer':'Catch-all could not be checked',main.wildcard.state==='yes'?'A made-up name got an answer, so a live name is not proof that it is used.':main.wildcard.state==='no'?'A made-up name got no answer, so live names below are real.':'The test question got no answer.'),
      dm===null?kit.check('warn','Email protection could not be checked (DMARC)','The question got no answer.'):S.host!==main.root&&!dm?kit.check('none','No email protection rule at this name (DMARC)',`The rule for ${main.root} may cover it.`):kit.check(!dm?'bad':pol==='none'?'warn':'ok',!dm?'No rule against fake email (DMARC)':pol==='none'?'Fake email is watched, not stopped (DMARC)':'Fake email is '+(pol==='reject'?'rejected':'sent to spam')+' (DMARC)',!dm?'Mail services are not told what to do with messages that pretend to come from this domain.':'')
    );
    const svcRow=s=>item(h('span',{},h('strong',{textContent:s.name}),h('div',{className:'dim',textContent:s.what+' · '+s.from.join(', ')})));
    const sv=main.services,svc=sv.length?kit.card('Services it uses',h('p',{className:'dim',textContent:'Recognised from mail servers, nameservers, email sending rules and verification codes. A code can stay behind after a service is dropped.'}),kit.list(sv.slice(0,12).map(svcRow)),sv.length>12?kit.more(`${sv.length-12} more`,kit.list(sv.slice(12).map(svcRow))):null):kit.card('Services it uses',h('p',{textContent:not.has('TXT')||not.has('MX')?'Some records could not be read, so services could not be fully checked.':'None recognised from its public records.'}));
    const up=S.host!==main.root?kit.note(h('div',{},h('p',{textContent:`Only names ending in ${S.host} are shown.`}),btn('Look at all of '+main.root,()=>openTool('dnsmap',main.root)))):null;
    paint(kit.card(S.host,lead,nums,work,bar),up,warn,kit.card('Map',h('p',{className:'dim',textContent:narrow()?'Each network with the names on it and their addresses. Tap a box for details. Open full screen to move around and zoom.':'Names on the left, server addresses in the middle, network owners on the right. Drag to move, use the buttons to zoom, choose a box for details.'}),map.el),
      kit.card('All names',css(h('div',{className:'row'},fi,css(fs,{flex:'1 1 180px',width:'auto'})),{marginTop:'0'}),count,list,kit.bar(btn('Copy names',()=>navigator.clipboard.writeText(sorted.filter(match).map(o=>o.name).join('\n')).then(()=>toast('Copied'),()=>toast('This browser would not copy'))),btn('Download CSV',()=>kit.exports(S.host+'-names',rows()).lastChild.click()))),
      nets,svc,checks,recs,kit.card('Where the names came from',h('p',{className:'dim',textContent:'Names come from public certificate logs, web archives and DNS collections. We also try 36 common names, such as mail and shop. The website itself was not opened. A name nobody has recorded will be missing.'}),srcs),miss,foot);
    foot.append(Dom.next('dnsmap',S.host));this_map?.stop();this_map=map;
    refresh(true);
    fill();const first=guess();const slow=gather('slow',4);await gather('fast',0);if(!live())return;S.looking='slow';refresh(true);
    const tail=slow.then(async()=>{if(!live())return;S.looking=false;refresh(true);await S.job;const T=tally(S);const tried=T.done+T.unknown;if(live()&&tried<FIRST&&T.todo)await resolve(FIRST-tried);refresh(true)}).catch(()=>{});
    if(S.names.size<3)await tail;else await resolve(FIRST);
    await first;if(!live())return;const T=tally(S);return`${S.host}: ${plural(T.total,'name')}, ${Dom.num(T.live)} live of ${Dom.num(T.done)} checked, ${plural(T.nets.size,'network')}`;
  },
  hide(){this_map?.stop()}
});

}

{
Dom.add({id:'tech',name:'Technology lookup',about:'See what a website is built with: its publishing system, shop, code, hosting, trackers and email. Every result shows the clue behind it.',
  icon:'M12 3l9 5-9 5-9-5 9-5M3 12.5l9 5 9-5M3 17l9 5 9-5',
  verbs:'(?:tech|technology|built ?with|stack)(?: lookup)?(?: for| of)?',cmd:'tech',
  /* Three short questions to our server instead of one long one: the page, then the name records and the site's scripts together. */
  async run(v,{paint,live}){
    const host=Dom.host(v),d=await Dom.call('tech',{host,mode:'page'}),lists=[d.tech],R={certain:0,likely:1,implied:2,possible:3};
    const merge=()=>{
      const M=new Map,order=Object.keys(d.cats);
      for(const x of lists.flat()){
        const k=x.cat+'|'+x.name,o=M.get(k);if(!o){M.set(k,x);continue}
        const[a,b]=R[x.level]<R[o.level]?[x,o]:[o,x],vs=[...new Set([...a.versions,...a.level===b.level||!a.versions.length?b.versions:[]])].filter((v,i,l)=>!l.some(w=>w.startsWith(v+'.'))).slice(0,3);
        M.set(k,{...a,versions:vs,evidence:b.level==='implied'?a.evidence:[...new Set([...a.evidence,...b.evidence])].slice(0,8),ended:[a,b].map(y=>y.ended).find(e=>e&&(e.retired||vs.includes(e.version)))});
      }
      /* Fastly's own software signs itself "varnish", so that word says nothing more about the site. */
      const va=M.get('server|Varnish');if(va&&M.has('cdn|Fastly')&&!va.versions.length&&va.evidence.every(e=>e.startsWith('Server says "via')))M.delete('server|Varnish');
      d.tech=[...M.values()].sort((a,b)=>order.indexOf(a.cat)-order.indexOf(b.cat)||R[a.level]-R[b.level]||a.name.localeCompare(b.name));
      const have=new Set(d.tech.map(x=>x.name));d.permit=d.permit.filter(x=>!have.has(x.name));
    };
    d.looked.scripts=d.looked.lost=0;
    if(d.page==='read'&&live())show(paint,host,d,true);
    const jobs=[Dom.call('tech',{host,mode:'domain',final:d.final,...d.links}).then(x=>{lists.push(x.tech);d.missed.push(...x.missed);d.net=x.net;d.server=x.server;return x},e=>{d.missed.push({what:'domain',why:'could not be checked'})})];
    for(let i=0;i<d.read.length;i+=2){const l=d.read.slice(i,i+2);jobs.push(Dom.call('tech',[['host',d.final],['mode','files'],...l.map(u=>['u',u])]).then(x=>{lists.push(x.tech);d.looked.scripts+=x.read;d.looked.lost+=x.lost},()=>{d.looked.lost+=l.length}))}
    const[names]=await Promise.all(jobs);if(!live())return'Replaced by a newer search';
    if(d.page==='none'&&!names?.tech.length&&(!names||names.empty))throw Error(host+' '+(d.missed.find(x=>x.what==='page')?.why||'did not answer')+'. Check the spelling, or try again in a minute.');
    merge();return show(paint,host,d);
  }});
  function show(paint,host,d,early){
    const T=d.tech,behind=x=>d.behind.includes(x.cat),sure=T.filter(x=>x.level!=='possible'),site=sure.filter(x=>!behind(x)),maybe=T.filter(x=>x.level==='possible'),old=T.filter(x=>x.ended&&x.level!=='possible');
    const and=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1),n=(k,s,p)=>Dom.num(k)+' '+(k===1?s:p),seen=site.filter(x=>x.level!=='implied');
    const pick=(cats,max=2)=>cats.flatMap(c=>seen.filter(x=>x.cat===c)).slice(0,max).map(x=>x.name);
    /* the answer in words */
    const say=[],main=pick(['shop','cms','builder','community','docs','static']),minor=/^(?:Rack|React Router|TanStack Router|Turbolinks|Stimulus|Hotwire Turbo|Inertia)$/,fw=[...pick(['framework'],9),...site.filter(x=>x.cat==='framework'&&x.level==='implied').map(x=>x.name),...pick(['lang'],3)].filter((x,i,l)=>!main.includes(x)&&!minor.test(x)&&l.indexOf(x)===i).slice(0,3),cloud=/^(?:Amazon Web Services|Google Cloud|Microsoft Azure|Oracle Cloud|Alibaba Cloud|Tencent Cloud|DigitalOcean|Kubernetes)$/,hosts=pick(['host'],9).sort((a,b)=>cloud.test(a)-cloud.test(b)).slice(0,1),cdn=pick(['cdn'],9).filter(x=>/^(?:Cloudflare|Fastly|Akamai|Amazon CloudFront|Azure Front Door|Bunny CDN|KeyCDN|CDN77|Gcore|Edgio)$/.test(x)).slice(0,2),count=c=>seen.filter(x=>x.cat===c).length;
    const is=d.final,net=d.net?.name,web=T.some(x=>x.cat==='server'&&x.level!=='possible'&&x.level!=='implied');
    if(d.page==='read'){
      if(seen.some(x=>x.cat==='parking'))say.push(is+' looks like a parked name, not a working site.');
      else if(main.length||fw.length)say.push(is+' is built with '+and([...main,...fw])+'.');
      else say.push(site.length?'No main publishing system or framework was recognised on '+is+'.':'Nothing we know was found on '+is+'. It may be hand-written, or its makers may hide what they use.');
      if(!hosts.length&&!cdn.length&&net)say.push('Its address is on the network of '+net.replace(/\.$/,'')+'.');
      if(hosts.length||cdn.length)say.push('It '+and([hosts.length&&'runs on '+hosts[0],cdn.length&&'is delivered through '+and(cdn)].filter(Boolean))+'.');
      const t=[[count('analytics'),'visitor statistics tool','visitor statistics tools'],[count('ads'),'advertising service','advertising services'],[count('chat'),'chat or support tool','chat or support tools'],[count('pay'),'payment service','payment services']].filter(x=>x[0]);
      if(t.length)say.push('It uses '+and(t.map(x=>n(...x)))+'.');
    }
    const label=x=>x.name+(x.versions.length?' '+x.versions.join(', '):'');
    const LV={certain:'',likely:'Likely',implied:'Implied',possible:'Possible'};
    const row=x=>{
      const[kind,why]=d.cats[x.cat],tag=x.ended?(x.ended.retired?'Retired':'Out of date'):LV[x.level],e=kit.more([label(x),kind,tag].filter(Boolean).join(' · '),why&&h('p',{textContent:kind+': '+why+'.'}),h('ul',{},x.evidence.map(s=>h('li',{textContent:s}))));
      if(x.level==='implied')e.append(h('p',{textContent:'Not seen directly. '+x.by+' normally runs with it.'}));
      if(x.level==='likely')e.append(h('p',{textContent:'Good evidence, but not conclusive.'}));
      if(x.versions.length>1)e.append(h('p',{textContent:'More than one version was found.'}));
      if(x.ended)e.append(oldLine(x));return e;
    };
    const source=u=>{const a=kit.link('Source',u);a.style.display='inline-block';a.style.padding='11px 6px';return a};
    const oldLine=x=>h('p',{},x.name+(x.ended.version?' '+x.ended.version:'')+(x.ended.retired?' was shut down on '+Dom.day(x.ended.since)+'. ':x.ended.since?' stopped getting updates from its makers on '+Dom.day(x.ended.since)+'. ':' is no longer supported by its makers. '),source(x.ended.source));
    /* a few broad cards; every row names its own kind */
    const GROUPS=[['What it is built with','cms shop builder community docs framework static plugin'],['Where it runs','host cdn server lang db'],['Code in the page','jslib ui build font'],['Visitors and advertising','analytics tag ab ads affiliate consent marketing'],['Security and monitoring','security monitor auth'],['Features and services','chat pay reviews forms booking video map search media social translate access backend parking'],['Email','mail mailsec mailsend'],['Names and accounts','dns verify']];
    /* the two facts that hold for every site, whether we know the names or not */
    const place=d.net||d.server?kit.kv([['Network',d.net&&(net?net+' (AS'+d.net.as+')':'AS'+d.net.as)],['Server calls itself',d.server&&'"'+d.server+'"']]):null;
    const groups=(l,facts,cap=8)=>GROUPS.map(([title,c])=>{const g=l.filter(x=>c.split(' ').includes(x.cat)),at=facts&&title==='Where it runs'?place:null;if(!g.length&&!at)return null;const k=kit.card(title+(g.length?' ('+g.length+')':''),at,g.length?kit.list(g.slice(0,g.length>cap+1?cap:cap+1).map(row)):null);
      if(g.length>cap+1){const b=btn('Show all '+g.length,()=>{const more=kit.list(g.slice(cap).map(row));b.replaceWith(more);more.querySelector('summary')?.focus()});k.append(b)}return k}).filter(Boolean);
    /* rows of two or three cards, so no row ends half empty */
    const rowsOf=l=>{const o=[];for(let i=0;i<l.length;){const left=l.length-i,k=left===4||left===2?2:Math.min(3,left);o.push(kit.grid(...l.slice(i,i+k)));i+=k}return o};
    const notes=[
      d.page==='blocked'&&kit.note(is+' showed us a security check instead of its real page'+(d.wall?' (from '+d.wall+')':'')+'. The results below come only from public records, not from that page. The site may use much more.','warn'),
      d.page==='error'&&kit.note(is+' answered with an error page ('+d.status+'), so the page was not used. The results below come only from public records.','warn'),
      d.page==='none'&&kit.note(is+' could not be opened. The results below come only from public records.','warn'),
      early&&kit.note('First results from the page. Still checking its scripts and public records.'),
      d.shared&&kit.note('Email and name records are left out, because '+d.shared+' belongs to the hosting company, not to this site.'),
      d.moved&&kit.note(host+' sends visitors to '+is+', so the page results describe '+is+'. Email and name records are for '+d.root+'.'),
      d.kind&&d.page==='read'&&kit.note('The address returned a file ('+d.kind+'), not a web page, so little can be read from it.','warn'),
      d.thin&&d.page==='read'&&kit.note('This page is almost empty until its scripts run in a browser. Tools it adds later may be missing here.'),
      d.cut&&kit.note('The page is very large. Only the first part was read.')];
    const cats=new Set(site.map(x=>x.cat)).size;
    const rows=T.map(x=>({name:x.name,category:d.cats[x.cat][0],version:x.versions.join(' '),confidence:x.level,support_ended:x.ended?(x.ended.since||'yes'):'',evidence:x.evidence.join('; ')}));
    if(d.net)rows.push({name:net||'AS'+d.net.as,category:'Network',version:'',confidence:'certain',support_ended:'',evidence:'Address '+d.net.ip+' is on network AS'+d.net.as});if(d.server&&!web)rows.push({name:d.server,category:'Name the server gives itself',version:'',confidence:'certain',support_ended:'',evidence:'Server header'});
    const L={page:'The page itself',robots:'robots.txt',ads:'ads.txt',security:'security.txt',wp:"The site's WordPress index",feed:'The news feed',dns_a:'Address records',dns_mx:'Mail records',dns_ns:'Name server records',dns_txt:'Text records',dns_dmarc:'Email policy record',domain:'Name records and public files'};
    const mail=sure.filter(behind);
    paint(
      say.length?kit.card(is,h('p',{textContent:say.join(' ')})):null,
      notes,
      kit.stats(d.page==='read'?[[site.length,site.length===1?'technology on the site':'technologies on the site'],[cats,cats===1?'category':'categories'],[mail.length,'email and account records'],[old.length,'out of date']].filter((x,i)=>!(early&&i===2)):[[sure.length,'results from public records'],['Not read','the page itself']]),
      old.length?kit.card('No longer supported',...old.map(oldLine),h('p',{textContent:'Some hosting companies keep fixing old versions themselves, so this is a reason to check, not proof of a problem.'})):null,
      site.length?h('p',{textContent:'Tap any name to see the clue that gave it away.'}):null,
      rowsOf(groups(site,true)),
      mail.length?kit.card('Behind the domain',h('p',{textContent:'From the public name records of '+d.root+'. These show accounts and services the owner has set up, not what runs on the page.'})):null,
      mail.length?rowsOf(groups(mail)):null,
      d.ids.length?kit.card('Account numbers in the page',h('p',{textContent:'If another site uses the same number, the two often share an owner or an agency.'}),kit.table(['Service','Number'],d.ids.map(x=>[x.kind,x.id]))):null,
      maybe.length?kit.more('Possible, but weak evidence ('+maybe.length+')',kit.list(maybe.map(row))):null,
      d.permit.length?kit.more("Allowed by the site's security rules, not seen in use ("+d.permit.length+')',h('p',{textContent:d.permit.map(x=>x.name).join(', ')+'.'})):null,
      Dom.missed(d.missed,L),
      kit.more('How this was checked',h('p',{textContent:(d.page==='read'?`We read the page once, ${n(d.looked.files,'file address','file addresses')} in it, ${n(d.looked.scripts,'of the site\'s own scripts','of the site\'s own scripts')} ${d.looked.lost?'('+n(d.looked.lost,'other could not be read','others could not be read')+') ':''}and the domain's public records`:"We read the domain's public records")+`, and compared them with ${Dom.num(d.signatures)} known technologies. Only the front page was visited. Tools that load after a click, after cookie consent or on inner pages can be missed.`})),
      rows.length&&!early?kit.exports('technology-'+host,rows):null,
      early?null:Dom.next('tech',host));
    return d.page==='read'?(site.length?n(site.length,'technology','technologies')+' found'+(main.length?', including '+main[0]:''):net?'No known technology, on the network of '+net:'No known technology found'):(d.page==='blocked'?'Page blocked, ':'Page not read, ')+n(T.length,'result','results')+' from public records';
  }
}

{
const WB='https://web.archive.org/web/',MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const iso=t=>`${t.slice(0,4)}-${t.slice(4,6)||'01'}-${t.slice(6,8)||'01'}T${t.slice(8,10)||'00'}:${t.slice(10,12)||'00'}:${t.slice(12,14)||'00'}Z`;
const day=t=>Dom.day(iso(t)),time=t=>t.slice(8,10)+':'+t.slice(10,12)+' UTC',mon=k=>MON[+k.slice(4,6)-1]+' '+k.slice(0,4),num=Dom.num,s1=(n,w,p=w+'s')=>num(n)+' '+(n===1?w:p);
const open=(ts,url,s='Open')=>kit.link(s,WB+ts+'/'+(/^https?:/i.test(url)?url:'https://'+url));
const size=n=>!n?'':n<1000?n+' bytes':n<1e6?Math.round(n/1000)+' KB':(n/1e6).toFixed(1)+' MB';
const stat=s=>s==='-'?'Same as an earlier copy':({2:'Page loaded',3:'Redirect',4:'Error',5:'Site error'}[s?.[0]]||'Unknown')+(/^\d/.test(s||'')?' ('+s+')':'');
const p=s=>h('p',{textContent:s}),dim=s=>h('p',{className:'dim',textContent:s});
const row=(a,b,...k)=>h('div',{className:'item wb-item'},h('div',{},h('strong',{textContent:a}),b&&h('span',{className:'dim',textContent:b})),h('div',{className:'wb-do'},...k));
const capped=(items,n,wrap=kit.list)=>{const o=h('div'),all=()=>o.replaceChildren(wrap(items));if(items.length<=n)all();else o.replaceChildren(wrap(items.slice(0,n)),btn('Show all '+num(items.length),all));return o};
/* Copy is made here because kit.exports builds its Copy button without copying (its copy() call returns a new button). */
const out=(name,rows)=>{const b=kit.exports(name,rows);b.firstChild?.replaceWith(btn('Copy',()=>navigator.clipboard.writeText(JSON.stringify(rows,null,1)).then(()=>toast('Copied'),()=>toast('Could not copy. Use Download CSV instead.'))));return b};
const field=(s,i)=>h('label',{className:'wb-f'},h('span',{textContent:s}),i);
/* A card whose content is asked for by button. A failure says why and offers another try; when the archive is limiting
   requests that button waits, because asking again at once makes the limit last longer. */
function again(f,m){
  const b=btn('Try again',f);if(!/limiting requests/.test(m))return b;
  let n=30;const tick=()=>{b.disabled=n>0;b.textContent=n>0?'Try again in '+n+' s':'Try again';if(n-->0)setTimeout(tick,1000)};tick();return b;
}
function load(box,f,wait){
  const me=box.turn=(box.turn||0)+1;box.replaceChildren(kit.wait(wait||'Asking the archive. This can take up to 25 seconds'));
  return f().then(k=>{if(box.turn===me)box.replaceChildren(...[k].flat(9).filter(Boolean));return true},e=>{const m=e?.message||'That did not work';if(box.turn===me)box.replaceChildren(kit.note(m,'bad'),again(()=>load(box,f,wait),m));return false});
}
const later=(title,text,button,f)=>{const b=h('div');b.append(btn(button,()=>load(b,f)));return kit.card(title,p(text),b)};

/* ---- calendar ---- */
function calendar(ask,o,ctx,live){
  const box=h('div'),tail=h('div',{className:'wb-out'}),list=h('div',{className:'wb-list'});list.setAttribute('aria-live','polite');
  const M={},until=o.latest?.ts;let total=0,exact=false,next=null,short=false,all=false,on='',calls=0;
  const lvl=d=>d<2?1:d<6?2:d<16?3:4;
  const pick=k=>{
    on=k;for(const b of box.querySelectorAll('button.wb-c'))b.classList.toggle('on',b.dataset.k===k);
    const ks=Object.keys(M).sort(),i=ks.indexOf(k),step=(s,j)=>ks[j]&&btn(s+', '+mon(ks[j]),()=>pick(ks[j]));
    load(list,()=>ask({mode:'month',m:k}).then(d=>[month(d,ask,ctx),kit.bar(step('Earlier',i-1),step('Later',i+1))]),'Listing '+mon(k)).then(()=>on===k&&list.scrollIntoView({block:'nearest'}));
  };
  const draw=()=>{
    const ys=Object.keys(M).map(k=>+k.slice(0,4)),z=Math.max(...ys,next?+(until||next).slice(0,4):0),a=Math.min(...ys),low=all||z-a<12?a:z-9;
    const g=h('div',{className:'wb-cal'},h('span'),MON.map(m=>h('span',{className:'wb-m',textContent:m.slice(0,3)})));
    for(let y=z;y>=low;y--){
      g.append(h('span',{className:'wb-y',textContent:y}));
      for(let m=1;m<=12;m++){
        const k=y+String(m).padStart(2,'0'),c=M[k];
        if(!c){const unread=next&&k>=next.slice(0,6)&&(!until||k<=until.slice(0,6));g.append(h('span',{className:'wb-c wb-0',textContent:unread?'?':'',title:mon(k)+(unread?': not loaded yet':': no snapshots')}));continue}
        const t=`${mon(k)}: snapshots on ${s1(c[0],'day')}${c[1]!=null?', '+num(c[1])+' in all':''}${c[2]?', '+num(c[2])+' with an error':''}`,b=btn(String(c[0]),()=>pick(k),'wb-c wb-'+lvl(c[0])+(k===on?' on':''));b.dataset.k=k;b.title=t;b.ariaLabel=t;g.append(b);
      }
    }
    const lg=h('div',{className:'wb-key'},h('span',{textContent:'Days in the month:'}),['1','2 to 5','6 to 15','16 or more'].map((s,i)=>h('span',{},h('i',{className:'wb-'+(i+1)}),s)));
    box.replaceChildren(g,...(low>a?[btn(`Show all ${z-a+1} years`,()=>{all=true;draw()})]:[]),lg);
  };
  const count=()=>{const d=Object.values(M).reduce((n,m)=>n+m[0],0);ctx.count(exact?num(total):total?num(total)+'+':'?','snapshots');ctx.days(num(d)+(next||short?'+':''),'days with a snapshot')};
  /* Asks for one part, draws it, and goes on by itself for a few parts. The map on the page is never taken away again. */
  const get=async()=>{
    tail.replaceChildren(kit.wait(next?'Loading from '+mon(next)+' on':'Finding snapshots. Busy sites can take up to 25 seconds'));
    let d;const base=next?{from:next,...(until?{until}:{})}:until?{until}:{};
    try{calls++;try{d=await ask({mode:'calendar',...base})}catch(e){if(!next||!/too long/.test(e.message)||!live())throw e;calls++;d=await ask({mode:'calendar',step:'year',...base})}}
    catch(e){if(!live())return;if(!next){ctx.count('?','snapshots, not counted');ctx.days('?','days, not counted')}tail.replaceChildren(kit.note((next?`Months from ${mon(next)} on are not loaded. `:'')+e.message,'bad'),again(()=>{calls=0;get()},e.message));return}
    if(!live())return;
    for(const[k,[x,y,z]]of Object.entries(d.months)){const m=M[k];M[k]=m?[m[0]+x,m[1]==null||y==null?null:m[1]+y,m[2]+z]:[x,y,z]}
    total+=d.seen||0;exact=d.whole;next=d.next;short=d.short;
    if(!Object.keys(M).length&&!next){ctx.count('?','snapshots, not counted');ctx.days('?','days, not counted');tail.replaceChildren(kit.note(until||o.first?'The archive sent an empty list, although it has snapshots of this address.':'No snapshots found.','warn'),btn('Try again',get));return}
    draw();count();
    if(next&&calls<5)return get();
    const rows=Object.entries(M).sort().map(([k,c])=>({month:k.slice(0,4)+'-'+k.slice(4),days_with_snapshots:c[0],snapshots:c[1]??'not counted',errors_seen:c[2]}));
    tail.replaceChildren(...[next&&kit.note(`Months from ${mon(next)} on are not loaded yet.`,'warn'),next&&btn('Load from '+mon(next),()=>{calls=0;get()}),short&&kit.note('The archive stopped before the newest snapshot. Later months may be missing.','warn'),
      !exact&&!next&&dim('This address has too many snapshots to count one by one. The number of days is counted.'),kit.more('Save the month counts',out('snapshots-by-month',rows))].filter(Boolean));
  };
  get();
  return kit.card('Snapshots by month',dim('Each number is how many days of that month have at least one snapshot. Tap a month to list them.'),box,tail,list);
}
const month=(d,ask,ctx)=>{
  const rows=[...d.rows],o=h('div');let key=d.key;
  const one=r=>row(day(r.ts)+', '+time(r.ts),[stat(r.status),size(r.size)&&size(r.size)+' compressed'].filter(Boolean).join(' · '),open(r.ts,r.url),btn('Use as first',()=>ctx.set('a',r.ts)),btn('Use as second',()=>ctx.set('b',r.ts)));
  const draw=()=>o.replaceChildren(...[h('h3',{textContent:mon(d.month)}),p(rows.length?s1(rows.length,'snapshot')+(key?' loaded, and there are more.':'.'):'The archive sent an empty list for this month. Try again in a minute.'),capped(rows.map(one),6),key&&btn('Load more',e=>{e.target.disabled=true;ask({mode:'month',m:d.month,key}).then(x=>{rows.push(...x.rows.filter(r=>r.ts>=rows.at(-1).ts&&!(r.ts===rows.at(-1).ts&&r.url===rows.at(-1).url)));key=x.key;draw()},x=>{e.target.disabled=false;toast(x.message)})}),rows.length>0&&out('snapshots-'+d.month,rows.map(r=>({date:iso(r.ts),status:r.status,type:r.type,compressed_bytes:r.size||'',address:r.url,open:WB+r.ts+'/'+r.url,digest:r.digest})))].filter(Boolean));
  draw();return o;
};

/* ---- comparison: works on the text of two copies, here in the browser ---- */
/*DIFF*/
const toks=s=>s.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
const bag=l=>{const m=new Map();for(const s of l)for(const w of toks(s))m.set(w,(m.get(w)||0)+1);return m};
const both=(a,b)=>{let n=0,x=0,y=0;for(const v of a.values())x+=v;for(const[k,v]of b){y+=v;n+=Math.min(v,a.get(k)||0)}return x+y?2*n/(x+y):null};
/* Lines are matched by their words, so a change of capitals, commas or place on the page is not a change. */
const lineKey=s=>toks(s).join(' ')||s;
function setDiff(a,b,key=x=>x){
  const A=new Set(a.map(key)),B=new Set(b.map(key)),u=(l,o)=>{const s=new Set();return l.filter(x=>{const k=key(x);return!o.has(k)&&!s.has(k)&&s.add(k)})};
  return{added:u(b,A),removed:u(a,B)};
}
/* Words of one line before and after -> [[kind,text]], kind '' kept, '-' gone, '+' new. */
function wordDiff(a,b){
  const x=a.split(/\s+/),y=b.split(/\s+/),n=x.length,m=y.length;if(n*m>40000)return[['-',a],['+',b]];
  const T=Array.from({length:n+1},()=>new Uint16Array(m+1));for(let i=n;i--;)for(let j=m;j--;)T[i][j]=x[i]===y[j]?T[i+1][j+1]+1:Math.max(T[i+1][j],T[i][j+1]);
  const o=[],put=(k,w)=>{const l=o.at(-1);if(l&&l[0]===k)l[1]+=' '+w;else o.push([k,w])};let i=0,j=0;
  while(i<n||j<m)if(i<n&&j<m&&x[i]===y[j]){put('',x[i]);i++;j++}else if(i<n&&(j>=m||T[i+1][j]>=T[i][j+1]))put('-',x[i++]);else put('+',y[j++]);
  return o;
}
/* Added and removed lines, with reworded lines paired up and lines that differ only in numbers set apart. */
function textDiff(a,b){
  const d=setDiff(a,b,lineKey),nums=new Map(),mask=s=>lineKey(s).replace(/\p{N}+/gu,'0'),small=[],edited=[];
  for(const s of d.removed){const k=mask(s);if(/\p{N}/u.test(s))(nums.get(k)||nums.set(k,[]).get(k)).push(s)}
  const gone=new Set();d.added=d.added.filter(s=>{const l=/\p{N}/u.test(s)&&nums.get(mask(s));if(!l?.length)return true;const r=l.shift();gone.add(r);small.push([r,s]);return false});
  let R=d.removed.filter(s=>!gone.has(s));
  /* Pair each new line with the most similar old one. An index of words keeps this quick on long pages. */
  const at=new Map(),bags=R.map((s,i)=>{const g=bag([s]);if(i<1500)for(const w of g.keys())(at.get(w)||at.set(w,[]).get(w)).push(i);return g}),used=new Set();
  d.added=d.added.filter((s,q)=>{
    if(q>=1500)return true;const g=bag([s]);if(g.size<3)return true;const hit=new Map();for(const w of g.keys()){const l=at.get(w);if(l&&l.length<200)for(const i of l)if(!used.has(i))hit.set(i,(hit.get(i)||0)+1)}
    let best=-1,top=.5;for(const[i]of[...hit].sort((p,q)=>q[1]-p[1]).slice(0,8)){const v=both(bags[i],g);if(v>top){top=v;best=i}}
    if(best<0)return true;used.add(best);edited.push([R[best],s]);return false;
  });
  return{added:d.added,removed:R.filter((s,i)=>!used.has(i)),edited,small};
}
function comparison(a,b){
  const wa=bag(a.blocks),wb=bag(b.blocks),sum=m=>[...m.values()].reduce((s,n)=>s+n,0),v=both(wa,wb),lk=setDiff(a.links,b.links,x=>x[0]);
  return{a,b,words:[sum(wa),sum(wb)],alike:v==null?null:v===1?100:Math.min(99,Math.round(v*100)),text:textDiff(a.blocks,b.blocks),heads:setDiff(a.heads,b.heads,lineKey),
    links:{added:lk.added.map(x=>x[1]),removed:lk.removed.map(x=>x[1])},sites:setDiff(a.outs,b.outs),loads:setDiff(a.loads,b.loads),codes:setDiff(a.ids,b.ids),kept:a.ids.filter(x=>b.ids.includes(x))};
}
/*END*/
const side=(s,l,f=x=>x)=>l.length?h('div',{className:'wb-side'},h('h3',{textContent:`${s} (${num(l.length)})`}),capped(l.slice(0,400).map(x=>h('div',{className:'wb-line'},h('b',{textContent:s[0]==='A'?'+':s[0]==='R'?'\u2212':'\u00b7'}),h('span',{},f(x)))),8,k=>h('div',{},k)),l.length>400&&dim('Only the first 400 are shown. The download holds them all.')):null;
const change=(title,d,f)=>(d.added.length||d.removed.length)?kit.card(title,side('Added',d.added,f),side('Removed',d.removed,f)):null;
const edit=([a,b])=>h('span',{},wordDiff(a,b).flatMap(([k,s])=>[k?h(k==='+'?'ins':'del',{textContent:s}):s,' ']));
function compared(d){
  const{a,b}=d,A=day(a.ts),B=day(b.ts),odd=[],t=d.text;
  if(a.ts===b.ts)return kit.note('Both dates lead to the same snapshot, from '+A+'. Choose dates further apart.','warn');
  for(const[x,w]of[[a,d.words[0]],[b,d.words[1]]]){
    const last=x.redirects.at(-1);if(last)odd.push(`On ${day(x.ts)} this address sent visitors to ${last.to}, so that page was compared.`);
    if(x.status>=400)odd.push(`The ${day(x.ts)} copy is an error page (${x.status}), not the normal page. Try a date close to it.`);
    else if(w<20)odd.push(`The ${day(x.ts)} copy holds almost no plain text. The page may use frames, pictures or scripts to show its content, so little can be compared.`);
    if(x.cut)odd.push(`The ${day(x.ts)} copy is very large, so only the first part was read.`);
  }
  const none=!t.added.length&&!t.removed.length&&!t.edited.length,w=d.alike==null?'':d.alike>=98?'The wording is almost the same.':d.alike>=70?'Most of the wording stayed.':d.alike>=30?'A large part of the wording changed.':'Almost all of the wording changed.';
  const was=(k,x,y)=>x===y?[k,x||null]:[k,h('div',{},h('div',{textContent:A+': '+(x||'none')}),h('div',{textContent:B+': '+(y||'none')}))];
  const lk=u=>kit.link(u,u),rows=[];
  for(const[k,g]of[['text',t],['heading',d.heads],['link',d.links],['outside website',d.sites],['outside service',d.loads],['tracking number',d.codes]])for(const c of['added','removed'])for(const v of g[c])rows.push({part:k,change:c,before:c==='removed'?v:'',after:c==='added'?v:''});
  for(const[k,l]of[['reworded',t.edited],['numbers only',t.small]])for(const[x,y]of l)rows.push({part:'text',change:k,before:x,after:y});
  const head=a.title!==b.title||a.description!==b.description||a.builtWith!==b.builtWith;
  return h('div',{className:'wb-out'},
    h('p',{className:'lead',textContent:none?`No wording changed between ${A} and ${B}${t.small.length?', apart from numbers and dates':''}.`:`Between ${A} and ${B}: ${s1(t.added.length,'line')} of text added, ${num(t.removed.length)} removed, ${num(t.edited.length)} reworded. ${w}`}),
    odd.map(s=>kit.note(s,'warn')),
    d.alike!=null&&kit.stats([[d.alike+'%','of words shared'],[(d.words[1]>=d.words[0]?'+':'-')+num(Math.abs(d.words[1]-d.words[0])),'words, now '+num(d.words[1])],[num(d.links.added.length),'new links'],[num(d.links.removed.length),'links gone']]),
    kit.bar(open(a.ts,a.url,'Open '+A),open(b.ts,b.url,'Open '+B)),
    (a.title||b.title||a.description||b.description)&&kit.card(head?'Title and description':'Title and description, unchanged',kit.kv([was('Title',a.title,b.title),was('Description',a.description,b.description),was('Built with',a.builtWith,b.builtWith)])),
    change('Headings',d.heads),
    (t.added.length||t.removed.length||t.edited.length)?kit.card('Text',side('Changed wording',t.edited,edit),side('Added',t.added),side('Removed',t.removed)):null,
    t.small.length>0&&kit.card('Small differences',kit.more(s1(t.small.length,'line')+' where only numbers or dates differ',side('Numbers or dates',t.small,edit))),
    change('Links on the page',d.links,lk),
    change('Outside websites it links to',d.sites),change('Outside services it loads from',d.loads),
    (d.codes.added.length||d.codes.removed.length||d.kept.length)?kit.card('Tracking account numbers',p('Numbers of advert and visitor-counting accounts found in the page. The same number on another website can mean the same people run both.'),side('Added',d.codes.added),side('Removed',d.codes.removed),d.kept.length>0&&p('In both: '+d.kept.join(', '))):null,
    rows.length>0&&out('comparison',rows));
}
function comparer(ask,o,ctx){
  const inp=s=>{const i=h('input',{type:'date',ariaLabel:s,min:'1996-01-01',max:new Date().toISOString().slice(0,10)});i.oninput=()=>i.dataset.ts='';return i},A=inp('First date'),B=inp('Second date'),box=h('div');
  const put=(i,ts)=>{i.value=iso(ts).slice(0,10);i.dataset.ts=ts};
  put(A,o.first?.ts||'20100101');put(B,o.latest?.ts||new Date().toISOString().slice(0,10).replace(/-/g,''));
  const one=ts=>ask({mode:'copy',ts}).then(d=>d,e=>{throw Error(day(ts)+': '+e.message)});
  const go=()=>{if(!A.value||!B.value)return toast('Choose two dates');const v=i=>i.dataset.ts||i.value.replace(/-/g,'');return load(box,()=>Promise.all([one(v(A)),one(v(B))]).then(l=>compared(comparison(...l.sort((x,y)=>x.ts<y.ts?-1:1)))),'Reading both copies')};
  const card=kit.card('Compare two dates',p('Shows what was added and removed. The archive uses the snapshot nearest to each date.'),h('div',{className:'wb-form'},field('First date',A),field('Second date',B),btn('Compare',go,'pri')),box);
  ctx.set=(k,ts)=>{put(k==='a'?A:B,ts);toast((k==='a'?'First':'Second')+' date set to '+day(ts))};
  ctx.compare=(a,b)=>{put(A,a);put(B,b);card.scrollIntoView({block:'start'});go()};
  return card;
}
function nearest(ask,o,ctx){
  const i=h('input',{type:'date',ariaLabel:'Date',min:'1996-01-01',max:new Date().toISOString().slice(0,10)}),box=h('div');
  const go=()=>i.value?load(box,async()=>{
    const d=await ask({mode:'closest',date:i.value.replace(/-/g,'')});if(!d.found)return kit.note('The archive has no snapshot of this page.');
    const n=Math.abs(d.days),far=n<1?'the same day':n<60?s1(n,'day'):n<730?'about '+s1(Math.round(n/30.4),'month'):'about '+s1(Math.round(n/365),'year');
    return row(day(d.found)+', '+time(d.found),n<1?'On the day you chose':far+(d.days>0?' after':' before')+' the date you chose',open(d.found,o.url),btn('Use as first',()=>ctx.set('a',d.found)),btn('Use as second',()=>ctx.set('b',d.found)));
  },'Looking for the nearest snapshot'):toast('Choose a date');
  return kit.card('Find the snapshot closest to a date',h('div',{className:'wb-form'},field('Date',i),btn('Find',go)),box);
}

/* ---- changes ---- */
const mid=l=>[...l].sort((a,b)=>a-b)[l.length>>1];
/* Jumps in size that last, which usually mean a redesign. Three copies before are weighed against three after. */
function jumps(rows){
  const l=rows.filter(r=>r[2]==='200'&&r[4]>0),o=[];
  for(let i=3;i+3<=l.length;i++){const a=mid(l.slice(i-3,i).map(r=>r[4])),b=mid(l.slice(i,i+3).map(r=>r[4])),q=Math.max(a,b)/Math.min(a,b);if(q>=1.5&&Math.abs(a-b)>400&&Math.max(l[i][4],l[i-1][4])/Math.min(l[i][4],l[i-1][4])>=1.3){o.push({q,was:l[i-1],now:l[i],a,b});i+=2}}
  return o;
}
function changes(ask,ctx){
  let rows=[],key=null;const get=async()=>{const d=await ask({mode:'changes',...(key?{key}:{})});if(rows.length&&d.rows[0]?.[1]===rows.at(-1)[1])d.rows.shift();rows=rows.concat(d.rows);key=d.key;return draw()},box=h('div');
  const draw=()=>{
    if(!rows.length)return[kit.note('The archive sent an empty list. Try again in a minute.','warn'),btn('Try again',()=>load(box,get))];
    const diff=rows.filter((r,i)=>i&&r[1]!==rows[i-1][1]),uniq=new Set(rows.map(r=>r[1])).size,Y={};for(const r of diff)Y[r[0].slice(0,4)]=(Y[r[0].slice(0,4)]||0)+1;
    const J=jumps(rows),top=Math.max(1,...Object.values(Y));
    const bars=h('div',{className:'wb-bars'},Object.entries(Y).map(([y,n])=>{const i=h('i');i.style.width=Math.max(1,n/top*100)+'%';return h('div',{},h('span',{textContent:y}),h('div',{},i),h('b',{textContent:num(n)}))}));
    return[
      h('p',{className:'lead',textContent:diff.length?`The saved page changed ${num(diff.length)} ${diff.length===1?'time':'times'}${key?' in the part loaded so far (up to '+day(rows.at(-1)[0])+')':''}, with ${num(uniq)} different versions.`:'Every snapshot holds the same content.'}),
      dim('Any difference counts, even a date or an advert that is new on each visit. Look at the lasting size changes below for the big ones.'),
      h('h3',{textContent:'Likely redesigns'}),
      J.length?capped(J.map(x=>row(day(x.now[0]),`Page ${x.b>x.a?'grew':'shrank'} from about ${size(x.a)} to ${size(x.b)} compressed, and stayed that way`,open(x.now[0],ctx.url),btn('Compare before and after',()=>ctx.compare(x.was[0],x.now[0])))),12):dim('No lasting change in page size was found.'),
      diff.length>0&&[h('h3',{textContent:'Changes found per year'}),bars],
      key&&[kit.note('This page has more history than one request can hold.','warn'),btn('Load later changes',()=>load(box,get))],
      kit.more('All versions',capped([...rows].reverse().map(r=>row(day(r[0])+', '+time(r[0]),[stat(r[2]),size(r[4])].filter(Boolean).join(' · '),open(r[0],ctx.url))),40)),
      out('page-changes',rows.map(r=>({date:iso(r[0]),status:r[2],type:r[3],compressed_bytes:r[4]||'',digest:r[1],open:WB+r[0]+'/'+ctx.url}))),
    ];
  };
  box.append(btn('Find changes',()=>load(box,get)));
  return kit.card('When the page really changed',p('Skips snapshots that are identical to the one before.'),box);
}
const span=(a,b)=>day(a)===day(b)?day(a):day(a)+' to '+day(b);
const redirects=d=>{
  if(!d.months)return dim('None found. No redirect was found among the snapshots of this address.');
  const far=[...new Set(d.rows.filter(r=>r.kind==='another website').map(r=>{try{return new URL(r.to).hostname}catch{return r.to}}))];
  return[
    d.rows.length?h('p',{className:'lead',textContent:far.length?'This address has sent visitors to another website: '+far.slice(0,6).join(', ')+(far.length>6?' and more':'')+'.':'In the copies checked, this address only sent visitors to other addresses of the same website.'}):null,
    dim(`Snapshots in ${s1(d.months,'month')}${d.more?' or more':''} were redirects. ${num(d.checked-d.failed)} of them, spread over time, were opened to see where they led, so a short-lived redirect can be missed.`),
    d.failed?kit.note(`${s1(d.failed,'copy','copies')} could not be opened.`,'warn'):null,
    capped([...d.rows].reverse().map(r=>row(r.to,`Seen ${span(r.first,r.last)} · ${r.kind[0].toUpperCase()+r.kind.slice(1)} · Code ${r.status}`,open(r.first,r.from))),20),
    d.rows.length?out('redirects',d.rows.map(r=>({first_seen:iso(r.first),last_seen:iso(r.last),from:r.from,to:r.to,kind:r.kind,status:r.status}))):null];
};
const robots=d=>{
  if(!d.versions)return dim('None found. The archive has no working copy of '+d.url+'.');
  const old=d.rules.filter(r=>!r.now&&r.kind==='Disallow'),line=r=>h('div',{className:'wb-line'},h('b',{textContent:r.now?'•':'−'}),h('span',{},h('span',{textContent:(r.kind==='Disallow'?'':r.kind+': ')+r.path}),h('small',{className:'dim',textContent:' seen '+span(r.first,r.last)}))),grp=(s,l)=>l.length?[h('h3',{textContent:s+' ('+num(l.length)+')'}),capped(l.map(line),25,k=>h('div',{},k))]:null;
  if(!d.read.length)return kit.note(d.failed?'None of the saved robots.txt copies could be opened. Try again in a minute.':'The archive has copies at that address, but they are web pages, not real robots.txt files.','warn');
  return[
    h('p',{className:'lead',textContent:`${s1(d.read.length,'version')} read, from ${day(d.read[0])} to ${day(d.read.at(-1))}. ${old.length?s1(old.length,'path')+' once kept from search engines '+(old.length===1?'is':'are')+' no longer listed.':'No removed paths were found.'}`}),
    dim(`${num(d.versions)}${d.more?' or more':''} versions are saved; ${num(d.checked)} were tried, spread over time.${d.failed?' '+num(d.failed)+' could not be opened.':''}${d.html?' '+num(d.html)+' held a web page instead.':''}`),
    grp('Paths no longer listed',old),grp('Paths in the newest copy read',d.rules.filter(r=>r.now&&r.kind==='Disallow')),grp('Other lines',d.rules.filter(r=>r.kind!=='Disallow')),
    d.total>d.rules.length?dim(`Only ${num(d.rules.length)} of ${num(d.total)} lines are shown.`):null,
    d.rules.length?out('robots-history',d.rules.map(r=>({rule:r.kind,path:r.path,first_seen:iso(r.first),last_seen:iso(r.last),in_newest_copy_read:r.now?'yes':'no'}))):dim('These files held no rules.')];
};

/* ---- old addresses ---- */
const TYPES=[['all','Everything'],['pages','Web pages'],['docs','Documents'],['data','Data files and archives'],['subs','Subdomains'],['site','robots.txt, sitemaps and feeds']];
const plainUrl=u=>u.replace(/^https?:\/\/(www\d?\.)?/i,'').replace(/^([^/:]+):\d+/,'$1').replace(/\/$/,'').toLowerCase();
function oldPages(ask,host){
  const sel=h('select',{ariaLabel:'Type'},TYPES.map(([v,s])=>h('option',{value:v,textContent:s}))),has=h('input',{type:'text',placeholder:'such as contact',ariaLabel:'Address contains',maxLength:60,autocapitalize:'off',spellcheck:false}),word=field('Address contains (optional)',has),box=h('div');
  sel.onchange=()=>{word.hidden=sel.value==='subs'};
  const more=(s,get)=>{const o=h('div');o.append(btn(s,()=>load(o,async()=>{box.replaceChildren(...[await get()].flat(9).filter(Boolean));return[]})));return o};
  const subs=()=>{
    const H=new Map();let next=null;
    const get=async()=>{
      const d=await ask({mode:'subs',...(next?{key:next}:{})});for(const[n,t]of d.hosts)if(!H.has(n)||t<H.get(n))H.set(n,t);next=d.next;const l=[...H].sort();
      if(!l.length)return dim((next?'None found yet':'None found')+' under '+d.domain+'.');
      return[h('p',{className:'lead',textContent:`${next?'At least ':''}${s1(l.length,'subdomain')} of ${d.domain} ${l.length===1?'was':'were'} saved.`}),dim('Some may no longer exist. Very long names that start the same way can be missed.'),
        next&&more('Look for more',get),capped(l.map(([n,t])=>row(n,'An early snapshot: '+day(t),btn('History',()=>openTool('wayback',n)))),20),
        out('archived-subdomains',l.map(([n,t])=>({subdomain:n,early_snapshot:iso(t)})))];
    };
    load(box,get);
  };
  const start=()=>{
    if(sel.value==='subs')return subs();
    let rows=[],next=null,short=false;const seen=new Set(),type=sel.value,q=has.value.trim();
    const get=async()=>{const d=await ask({mode:'urls',type,...(q?{has:q}:{}),...(next?.page!=null?{page:next.page,parts:next.parts}:{}),...(next?.key?{key:next.key}:{})});for(const r of d.rows){const k=plainUrl(r[0]);if(!seen.has(k)){seen.add(k);rows.push(r)}}next=d.next;short||=d.short;return draw(d)};
    const draw=d=>{
      const part=next?.page!=null?`This website fills ${num(d.parts)} parts of the archive's index. ${s1(next.page,'part')} searched${next.key?', and part of the next':''}.`:'',H={};
      const step=next&&more(rows.length?'Load more':'Search on',get),cut=short&&kit.note('The archive stopped part way through, so some addresses may be missing. A more exact search can help.','warn');
      if(!rows.length)return[dim(next?'Nothing found yet. '+part:'None found under '+d.domain+' for this choice.'),cut,step];
      for(const r of rows){let k='';try{k=new URL(r[0]).hostname.replace(/^www\./,'')}catch{k='unreadable address'}H[k]=(H[k]||0)+1}
      const hs=Object.entries(H).sort((a,b)=>b[1]-a[1]);
      return[
        h('p',{className:'lead',textContent:`${next||short?'At least ':''}${s1(rows.length,'different address','different addresses')} found under ${d.domain}, on ${s1(hs.length,'host name')}.`}),
        next&&dim((part?part+' ':'')+'They come in alphabetical order, main website first. This is not the full list yet.'),cut,step,
        hs.length>1&&kit.more('Host names ('+num(hs.length)+')',capped(hs.map(([n,c])=>row(n,s1(c,'address','addresses'),btn('History',()=>openTool('wayback',n)))),40)),
        capped(rows.map(r=>row(r[0],`First saved ${day(r[1])} · ${stat(r[3])}${r[2]==='text/html'||r[2]==='warc/revisit'?'':' · '+r[2]}`,open(r[1],r[0]),btn('History',()=>openTool('wayback',r[0])))),10),
        out('archived-addresses',rows.map(r=>({address:r[0],first_saved:iso(r[1]),status_then:r[3],type:r[2],open:WB+r[1]+'/'+r[0]}))),
      ];
    };
    load(box,get);
  };
  return kit.card('Old pages and files',p('Addresses the archive has saved under '+host.replace(/^www\./,'')+', including ones that no longer exist.'),h('div',{className:'wb-form'},field('Type',sel),word,btn('Search',start,'pri')),box);
}

Dom.add({id:'wayback',name:'Site history',about:'See every saved copy of a website or page, what changed and when, and pages that are gone. From the Internet Archive.',
  ask:'example.com or example.com/about',examples:['github.com','bbc.co.uk/news'],icon:'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l4 2',
  verbs:'(?:site |website |page )?(?:history|archive|wayback)(?: of| for)?|(?:old|past) (?:versions?|copies|pages)(?: of| for)?',cmd:'history',
  async run(v,{paint,live}){
    const places=full=>kit.card('Look in other places',kit.bar(kit.link('All copies at the Internet Archive',WB+'*/'+full),kit.link('archive.today','https://archive.ph/'+full),kit.link('Arquivo.pt, the Portuguese web archive','https://arquivo.pt/wayback/*/'+full)));
    let o;try{o=await Dom.call('wayback',{url:v})}catch(e){
      /* The archive limits requests at times. Leave a way on instead of a dead end. A mistyped address (400) gets the plain message. */
      if(e.status===400)throw e;const full=/^https?:\/\//i.test(v)?v:'https://'+v;
      paint(kit.note(e.message,'bad'),kit.bar(btn('Try again',()=>openTool('wayback',v),'pri')),places(full),Dom.next('wayback',Dom.host(v)));return e.message;
    }
    const ask=q=>Dom.call('wayback',{url:o.url,...q});if(!live())return'Stopped';
    const name=o.url.replace(/\/$/,''),full='https://'+o.url,elsewhere=()=>places(full);
    if(o.none){
      paint(h('p',{className:'lead',textContent:`No snapshots of ${name} were found in the Wayback Machine.`}),p((o.home?'The website may be new, or its address may be written differently.':'Other pages of the same website may still be saved.')+' The archive also leaves out websites whose owner asked for that.'),
        oldPages(ask,o.host),!o.home&&kit.bar(btn('Check '+o.host,()=>openTool('wayback',o.host))),elsewhere(),Dom.next('wayback',o.host));
      return'No snapshots found';
    }
    const{first:f,latest:l}=o,yrs=f&&l?(Date.parse(iso(l.ts))-Date.parse(iso(f.ts)))/31557600000:null;
    const ctx={url:o.url,set(){},compare(){}},yr=x=>x?x.ts.slice(0,4):'?',stats=kit.stats([[yr(f),'first saved'],[yr(l),'last saved'],['...','snapshots, counting'],['...','days with a snapshot']]);
    const put=i=>(n,s)=>{const c=stats.children[i];c.firstChild.textContent=n;c.lastChild.textContent=s};ctx.count=put(2);ctx.days=put(3);
    const line=f&&l?`${name} was first saved on ${day(f.ts)} and last saved on ${day(l.ts)}${yrs>=1.5?', about '+Math.round(yrs)+' years of history':''}.`:f?`${name} was first saved on ${day(f.ts)}.`:`${name} was last saved on ${day(l.ts)}.`;
    paint(h('p',{className:'lead',textContent:line}),stats,
      kit.bar(f&&open(f.ts,o.url,'Open the first'),l&&open(l.ts,o.url,'Open the latest')),Dom.missed(o.missed),
      calendar(ask,o,ctx,live),nearest(ask,o,ctx),comparer(ask,o,ctx),changes(ask,ctx),
      later('Where the address used to lead','Finds times when the address sent visitors somewhere else. This can show a new name, a sale or a move.','Find redirects',()=>ask({mode:'redirects'}).then(redirects)),
      oldPages(ask,o.host),
      later('Hidden paths in old robots.txt files','A robots.txt file asks search engines to stay out of some paths. Old copies can name areas that were later removed.','Read old robots.txt files',()=>ask({mode:'robots'}).then(robots)),
      kit.note('The archive saves pages at irregular times, so a gap does not mean the website was offline. The first snapshot is not the day the website began.'),
      elsewhere(),Dom.next('wayback',o.host));
    return line;
  }});
}

{
  const ID='emails',KIND={shared:'Shared mailbox',named:'Named work address',unclear:'Person or team, not clear'};
  const HOW={cf:'was scrambled against robots',spelled:'written out in words',data:'in the page\u2019s contact data',link:'',text:''};
  const lst=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
  const pl=(n,a,b=a+'s')=>`${Dom.num(n)} ${n===1?a:b}`;
  const path=u=>{try{const x=new URL(u);return x.hostname.replace(/^www\./,'')+(x.pathname==='/'?'':x.pathname.replace(/\/$/,''))}catch{return u}};
  const short=s=>s.length>52?s.slice(0,34)+'...'+s.slice(-15):s;
  const wrap=e=>{e.style.overflowWrap='anywhere';return e},cell=(...k)=>wrap(h('div',{},...k)),line=(s,c='')=>h('p',{className:c,textContent:s});
  const tap=e=>{e.style.display='inline-flex';e.style.alignItems='center';e.style.minHeight='40px';return e};   // links a thumb can hit
  const fold=(rows,cap,draw)=>{const box=h('div');box.append(draw(rows.slice(0,cap)));if(rows.length>cap){const b=btn(`Show all ${Dom.num(rows.length)}`,()=>{box.replaceChildren(draw(rows))});box.append(kit.bar(b))}return box};

  /* ---- mail setup ---- */
  const takes=(m,d)=>m.accepts===true?['ok',`${d} can receive mail`,m.providers?.length?'Handled by '+lst(m.providers.map(p=>p==='Its own servers'?'its own servers':p))+'.':'']:
    m.accepts===false?['bad',`${d} cannot receive mail`,{null:'Its owner has published a record that says it takes no mail at all.',gone:'The domain does not exist.',none:'It has no mail servers and no web address to fall back on.'}[m.why]||'']:
    m.why==='implicit'?['warn',`${d} may not receive mail`,'It lists no mail servers. Senders would try its web server instead, which usually fails.']:
    ['none',`Could not check if ${d} receives mail`,'The lookup did not work. Try again.'];
  const SPF={strict:['ok','Only listed servers may send its mail','Mail from anywhere else should be refused.'],soft:['ok','Lists the servers that send its mail','Mail from anywhere else should be treated as suspicious.'],nosend:['ok','Says it sends no mail','Any mail that claims to come from here should be refused.'],neutral:['warn','The sender list has no effect','It names servers but says nothing about mail from anywhere else.'],open:['bad','The sender list lets anyone send','It ends by allowing every server in the world.'],redirect:['ok','Uses another domain\u2019s sender list','The rules are kept in one shared place.'],many:['bad','The sender list is broken','There is more than one, so receivers ignore them all.'],none:['warn','No list of allowed senders','Receivers have no list to check its mail against.']};
  const DM={reject:['ok','Fake mail should be refused','Mail that fails the checks should not be delivered.'],quarantine:['ok','Fake mail should go to spam','Mail that fails the checks should land in the spam folder.'],watch:['warn','Fake mail is only watched','The rule exists but asks receivers to do nothing.'],none:['bad','No rule against fake mail','Receivers are not told what to do with mail that only pretends to come from here.'],many:['bad','The fake mail rule is broken','There is more than one, so receivers ignore them all.'],broken:['bad','The fake mail rule is broken','It does not say what to do with fake mail.']};
  const named=(r,tag)=>[r[0],`${r[1]} (${tag})`,r[2]];
  function setup(m,d){
    const c=[takes(m,d)];
    if(m.spf)c.push(named(SPF[m.spf.state]||SPF.none,'SPF'));else c.push(['none','Could not check the list of allowed senders (SPF)','The lookup did not work.']);
    if(m.dmarc){const r=named(DM[m.dmarc.state]||DM.none,'DMARC');if(m.dmarc.pct<100&&/quarantine|reject/.test(m.dmarc.state)){r[0]='warn';r[2]+=` It covers only ${m.dmarc.pct}% of mail.`}c.push(r)}else c.push(['none','Could not check the fake mail rule (DMARC)','The lookup did not work.']);
    const raw=[...(m.servers||[]).map(s=>['Mail server',s.host]),m.spf?.record&&['SPF record',m.spf.record],m.dmarc?.record&&['DMARC record',m.dmarc.record]].filter(Boolean);
    return kit.card('How its mail is set up',...c.map(x=>kit.check(...x)),raw.length>0&&kit.more('Show the records',kit.kv(raw)));
  }

  /* ---- addresses ---- */
  const what=e=>e.kind==='shared'&&e.purpose?`${KIND.shared}: ${e.purpose.toLowerCase()}`:KIND[e.kind]||'';
  /* One row per address: the address on a full line of its own, so it stays readable on a phone. */
  const row=e=>{
    const w=h('div',{},...e.pages.slice(0,3).map(p=>{const s=h('span',{},tap(kit.link(p.what,p.url)),HOW[p.how]?h('span',{className:'dim',textContent:' '+HOW[p.how]}):null);s.style.marginRight='16px';return s}),e.pages.length>3&&h('span',{className:'dim',textContent:`and ${e.pages.length-3} more`}));
    const left=wrap(h('div',{},h('strong',{textContent:e.address}),h('div',{className:'dim',textContent:what(e)}),w)),c=copy(e.address);left.style.flex='1';left.style.minWidth='0';c.style.flex='none';c.ariaLabel='Copy '+e.address;
    const r=h('div',{},left,c);Object.assign(r.style,{display:'flex',gap:'12px',alignItems:'flex-start',padding:'12px 0',borderTop:'1px solid var(--ln)'});return r;
  };
  const table=l=>h('div',{},l.map(row));
  const saves=(d,bar)=>{const all=copy(d.addresses.map(e=>e.address).join('\n'));all.textContent='Copy all addresses';bar.firstChild.textContent='Copy with details';bar.prepend(all);return bar};
  const STATE={read:'Read',same:'Same as another page',missing:'No such page',refused:'Turned us away',blocked:'Off limits to robots, not opened',rules:'Rules for robots could not be read, not opened',failed:'Did not load',away:'Leads to another site, not followed',profile:'One user\u2019s own page, not used'};

  /* ---- Hunter ---- */
  const HS={quota:'Hunter\u2019s searches for this month are used up. Try again next month.',badkey:'Hunter did not accept this site\u2019s key, so the search did not run.',busy:'Hunter is busy. Try again in a minute.',legal:'Hunter cannot share results for this domain for legal reasons.',refused:'Hunter does not list addresses for this domain.',down:'Hunter did not answer. Try again later.',none:'Hunter has no addresses for this domain.'};
  const CK={valid:'mailbox confirmed by Hunter',invalid:'Hunter says it does not work',accept_all:'domain accepts any address, so not confirmed',webmail:'free mail provider',disposable:'throwaway address',unknown:'could not be confirmed',blocked:'could not be confirmed'};
  function hunterView(d,seen){
    if(d.state!=='ok')return kit.note(HS[d.state]||HS.down,d.state==='none'?'':'warn');
    const fresh=d.emails.filter(e=>!seen.has(e.address)).length,tot=d.count?.total??d.total;
    return[line(`Hunter returned ${pl(d.emails.length,'address','addresses')}${tot>d.emails.length?` of the ${Dom.num(tot)} it has on record`:''}. ${fresh?`${Dom.num(fresh)} ${fresh===1?'is':'are'} not in the list above.`:'All are in the list above.'}`),
      d.pattern&&line(`Hunter says the usual pattern is ${d.pattern.replace(/\{f\}/g,'f').replace(/\{l\}/g,'l').replace(/[{}]/g,'')}@${d.domain}.`),
      kit.table(['Address, from Hunter','Where Hunter saw it'],d.emails.map(e=>[cell(h('strong',{textContent:e.address}),h('div',{className:'dim',textContent:KIND[e.kind]+(e.guessed?', worked out by Hunter, not seen':'')}),h('div',{className:'dim',textContent:(e.confidence==null?'No confidence given':`Hunter\u2019s confidence: ${e.confidence} of 100`)+(e.checked?', '+(CK[e.checked]||e.checked):'')})),
        e.sources.length?cell(...e.sources.slice(0,3).map(s=>h('div',{},kit.link(short(path(s.url)),s.url),h('span',{className:'dim',textContent:(s.seen?' '+Dom.day(s.seen):'')+(s.live===false?', since removed':'')})))):'No source given'])),
      h('p',{className:'dim'},'Source: ',kit.link('Hunter.io','https://hunter.io'),d.asked?`, looked up ${Dom.day(d.asked)}.`:'.'),
      kit.exports(d.domain+'-hunter',d.emails.map(e=>({address:e.address,type:KIND[e.kind],confidence:e.confidence??'',source:'Hunter.io',seen_on:e.sources.map(s=>s.url).join(' ')})))].filter(Boolean);
  }
  function hunterCard(d){
    const box=h('div'),seen=new Set(d.addresses.map(e=>e.address));box.setAttribute('aria-live','polite');
    const b=btn('Search Hunter too',async()=>{b.disabled=true;box.replaceChildren(kit.wait('Asking Hunter'));let keep=false;
      try{const r=await Dom.call(ID,{host:d.domain,mode:'hunter'});box.replaceChildren(...[hunterView(r,seen)].flat());keep=['ok','none','legal','refused'].includes(r.state)}catch(e){box.replaceChildren(kit.note(e.message,'bad'))}b.disabled=keep});
    return kit.card('Look further',line('Hunter.io is an outside service that collects work addresses from across the web. The number of searches is limited, so it only runs when you ask.'),kit.bar(b),box);
  }

  /* ---- one site in several calls ---- The test file runs everything up to END. */
  /*PARTS*/
  /* A pattern is claimed only when at least 3 addresses agree, they are two thirds of all that could be a person's,
     and at least one was matched to a printed name or holds a common first name. */
  const pattern=list=>{
    const seen=list.filter(a=>a.kind==='named'||a.weak),c={};for(const a of seen)if(a.form){const x=c[a.form]??=[0,0,0];x[0]++;if(a.proved)x[1]++;if(!a.weak)x[2]++}
    const[form,v]=Object.entries(c).sort((a,b)=>b[1][0]-a[1][0]||b[1][1]-a[1][1])[0]||[];
    if(!form)return{form:null,named:seen.length};
    const[k,p,sure]=v;return{form:k>=3&&sure>0&&k*3>=seen.length*2?form:null,based:k,matched:p,named:seen.length};
  };
  /* Adds a later part to an earlier one. A page that is the same as one already read counts once. */
  const join=(a,b)=>{
    const sigs=new Set(a.pages.map(p=>p.sig).filter(Boolean)),twice=new Set,m=new Map(a.addresses.map(e=>[e.address,{...e}])),more=[];let hid=a.total-a.addresses.length;
    for(const p of b.pages){const o={...p};if(p.sig&&(sigs.has(p.sig)||a.pages.some(q=>q.state==='read'&&q.url===p.url))){o.state='same';o.found=0;twice.add(p.url)}else if(p.sig)sigs.add(p.sig);more.push(o)}
    for(const e of b.addresses){const l=e.pages.filter(p=>!twice.has(p.url)),o=m.get(e.address);
      if(!o){if(l.length)m.set(e.address,{...e,pages:l});continue}
      o.pages=o.pages.concat(l.filter(p=>!o.pages.some(q=>q.url===p.url))).slice(0,6);if(e.proved&&!o.proved)Object.assign(o,{form:e.form,proved:true,weak:undefined,kind:'named'})}
    if(!twice.size)hid+=b.total-b.addresses.length;
    const sh=new Map(a.other.shared.map(o=>[o.address,{...o}]));for(const o of b.other.shared){const x=sh.get(o.address);if(x)x.pages=x.pages.concat(o.pages.filter(p=>!x.pages.some(q=>q.url===p.url))).slice(0,3);else if(sh.size<15)sh.set(o.address,o)}
    return{...a,addresses:[...m.values()],total:m.size+hid,pages:[...a.pages,...more],junk:a.junk+b.junk,other:{ids:[...new Set([...a.other.ids,...b.other.ids])],shared:[...sh.values()]}};
  };
  /* Puts the parts in reading order and judges the pattern over all of them. */
  const finish=d=>{
    const pat=pattern(d.addresses),rank={shared:0,named:1,unclear:2},l=d.addresses.map(e=>({...e,kind:e.weak&&e.form===pat.form?'named':e.kind}));
    l.sort((a,b)=>rank[a.kind]-rank[b.kind]||b.pages.length-a.pages.length||a.address.localeCompare(b.address));
    return{...d,addresses:l.slice(0,300),pattern:pat};
  };
  /* call(pairs) asks the server. show(d,left) gets every step; left is how many pages are still being read. */
  const readAll=async(host,call,show)=>{
    let d=await call([['host',host]]),left=0;const found=[];
    const go=async todo=>{
      left=todo.length;if(!left)return;show(finish(d),left);const lots=[];for(let i=0;i<todo.length;i+=3)lots.push(todo.slice(i,i+3));
      await Promise.all(lots.map(async l=>{
        let r;try{r=await call([['host',host],['mode','more'],['top',d.top],...l.map(p=>['p',p])]);found.push(...r.more||[])}catch{r={addresses:[],total:0,junk:0,other:{ids:[],shared:[]},pages:l.map(p=>{const[k,,...u]=p.split('~');return{url:u.join('~'),what:k[0].toUpperCase()+k.slice(1),state:'failed',found:0}})}}
        left-=l.length;d=join(d,r);if(left)show(finish(d),left)}));
    };
    await go(d.more||[]);
    /* kinds of page that only turned up on those pages, once */
    const had=new Set(d.pages.map(p=>p.what.toLowerCase())),late=[];for(const x of found){const k=x.split('~')[0];if(!had.has(k)){had.add(k);late.push(x)}}
    await go(late.slice(0,Math.max(0,Math.min(3,11-d.pages.length))));
    return finish(d);
  };
  /*END*/

  /* ---- check one address ---- */
  function checkView(d){
    const c=[],m=d.mail;let s;
    c.push(d.valid?['ok','Written correctly','']:['bad','Not written correctly',d.problems.join(' ')]);
    if(d.domain){
      if(m)c.push(takes(m,d.domain));else c.push(['none',`Could not check if ${d.domain} receives mail`,'The lookup did not work. Try again.']);
      if(m?.exists!==false){c.push(d.disposable===true?['bad','Throwaway mail service','Addresses here are made to be used once and dropped.']:d.disposable===false?['ok','Not a known throwaway service','Compared with a public list of throwaway mail services.']:['none','Could not check for a throwaway service','The public list did not load.']);
      if(d.disposable!==true)c.push(d.free?['none','Free mail service','Anyone can open an address here, so it does not prove where someone works.']:['ok','Not a known free mail service','The domain most likely belongs to one organisation or person.']);}
      if(d.valid)c.push(d.noreply?['warn','Probably does not take replies','The name says it only sends mail.']:d.shared?['ok','Shared mailbox','The name suggests a team reads it: '+d.shared.toLowerCase()+'.']:['none','Not a known shared mailbox name','It may belong to one person.']);
    }
    s=!d.valid?'This address cannot work: it is not written correctly.':!m||m.accepts===null?'It is written correctly, but we could not confirm that its domain takes mail.':!m.accepts?'Mail to this address will not arrive, because its domain does not take mail.':d.disposable?'This is a throwaway address. Its domain takes mail, but the owner may never read it.':d.noreply?'Its domain takes mail, but the name suggests nobody reads it.':'It looks usable: it is written correctly and its domain takes mail.';
    return[kit.card(d.address.length>60?d.address.slice(0,57)+'...':d.address,line(s),d.maybe&&kit.note(`Did you mean ${d.maybe}? This domain is one letter away from it.`,'warn'),...c.map(x=>kit.check(...x)),line('We never contact the mailbox, so we cannot say whether it exists or who uses it.','dim')),Dom.missed(d.missed)].filter(Boolean);
  }
  const checkLine=d=>!d.valid?'Not a valid address':d.mail?.accepts?'Written correctly, domain takes mail':d.mail?.accepts===false?'Written correctly, but its domain takes no mail':'Written correctly, mail not confirmed';

  /* Always in view under the main box. One address goes to the Email check tool when the site has it, else the answer lands here. */
  function build({run}){
    const inp=h('input',{type:'text',inputMode:'email',enterKeyHint:'go',placeholder:'info@example.com',id:'emails-one',autocomplete:'off',autocapitalize:'off',spellcheck:false}),lab=h('label',{textContent:'Or check one address'}),say=line('','dim');lab.htmlFor='emails-one';say.setAttribute('role','alert');say.hidden=true;
    lab.style.cssText='display:block;margin:0 0 8px;font-weight:500';inp.setAttribute('autocorrect','off');
    const f=h('form',{className:'tool-form',onsubmit:e=>{e.preventDefault();const v=inp.value.trim().replace(/^mailto:/i,'');say.hidden=v.includes('@');if(!say.hidden){say.textContent=v?'An email address needs an @ sign, such as info@example.com.':'Type an email address first.';inp.focus();return}inp.blur();TOOLS.emailcheck?openTool('emailcheck',v):run(v).catch(()=>{})}},inp,h('button',{type:'submit',className:'pri',textContent:'Check'}));
    const b=h('div',{},lab,f,say);b.style.margin='24px 0';return b;
  }

  /* ---- main ---- */
  async function run(v,{paint,live}){
    if(v.includes('@')&&!v.includes('/')){paint(kit.wait('Checking that address'));v=v.replace(/^mailto:/i,'').split('?')[0];const d=await Dom.call(ID,{mode:'check',address:v});paint(checkView(d),d.domain&&!d.free&&!d.disposable&&d.mail?.exists!==false&&kit.bar(btn(`Find addresses at ${d.domain}`,()=>openTool(ID,d.domain))),d.domain&&Dom.next(ID,d.domain));return checkLine(d)}
    const host=Dom.host(v);paint(kit.wait(`Reading the main pages on ${host}`));
    return view(await readAll(host,q=>Dom.call(ID,q),(d,left)=>live()&&view(d,paint,left)),paint);
  }
  /* The result page. left is how many pages are still being read. */
  function view(d,paint,left=0){
    const host=d.host,n=d.total||0,by=k=>d.addresses.filter(e=>e.kind===k).length,read=d.pages.filter(p=>p.state==='read').length,sh=by('shared');
    const lead=!d.site||!read?`${d.pages[0]?.state==='blocked'?`${host} asks automated visitors to stay out, so we opened none of its pages.`:`We could not read any pages on ${host}.`} We cannot say which addresses it publishes.`:n?`${d.domain} publishes ${pl(n,'address','addresses')} on the ${read===1?'one page':read+' pages'} we read.`:`None found. We read ${pl(read,'page')} on ${host} and saw no address that ends in ${d.domain}.`;
    const notes=[];
    if(d.moved)notes.push(kit.note(h('div',{},line(`${d.domain} now sends visitors to ${d.moved}. This page lists only ${d.domain} addresses.`),btn(`Search ${d.moved}`,()=>openTool(ID,d.moved))),'warn'));
    if(d.also)notes.push(line(`The site forwards to ${d.also}, so addresses on both names are included.`,'dim'));
    const os=d.other.shared,rest=d.other.ids.length-os.length;
    if(rest>0)notes.push(line(`The site also shows ${pl(rest,os.length?'more address':'address',os.length?'more addresses':'addresses')} on other domains. We do not list ${rest===1?'it, because it':'those, because they'} may belong to a private person.`,'dim'));
    const shut=d.pages.filter(p=>p.state==='refused'||p.state==='blocked'||p.state==='rules').length;
    if(shut&&read)notes.push(line(`${pl(shut,'page was','pages were')} closed to us, so there may be more.`,'dim'));
    if(read&&!n)notes.push(line('Some sites only offer a contact form, or load their addresses with scripts that we do not run.','dim'));
    const P=d.pattern,pat=P.form?kit.card('Address pattern',h('p',{},wrap(h('strong',{textContent:`${P.form}@${d.domain}`}))),(g=>g&&line(g,'dim'))([/\bf\b|^f(?=last)|lastf/.test(P.form)&&'f is the first letter of the first name.',/\bl$|firstl$/.test(P.form)&&'l is the first letter of the last name.'].filter(Boolean).join(' ')),line(`${P.based} of the ${P.named} addresses that look like a person\u2019s follow it. ${P.matched?`${P.matched===P.based?'All':P.matched} matched a name printed near ${P.matched===1?'it':'them'}.`:'We judged this from common first names, not from names on the page.'} ${P.based<5?'That is a small sample, so treat it as a hint.':''}`)):
      P.named?kit.card('Address pattern',line(P.named<3?`Not enough to say. We found only ${pl(P.named,'address','addresses')} that may be a person\u2019s, and we need at least 3.`:`Not enough to say. The ${P.named} addresses that may be a person\u2019s do not agree on one pattern.`)):null;
    const m=d.mail,mailWord=m.accepts===true?'Yes':m.accepts===false?'No':m.why==='implicit'?'Unlikely':'Not known';
    paint(left>0&&kit.wait(`Reading ${pl(left,'more page')}`),read?kit.note(lead):kit.note(lead,'warn'),
      kit.stats([...(read?[[Dom.num(n),n===1?'address':'addresses'],[Dom.num(sh),sh===1?'shared mailbox':'shared mailboxes'],[Dom.num(read),read===1?'page read':'pages read']]:[]),[mailWord,'takes mail']]),...notes,
      n>0&&kit.card('Addresses',fold(d.addresses,20,table),n>d.addresses.length&&line(`Showing the first ${d.addresses.length} of ${Dom.num(n)}.`,'dim'),saves(d,kit.exports(d.domain+'-emails',d.addresses.map(e=>({address:e.address,type:KIND[e.kind],purpose:e.purpose||'',found_on:e.pages.map(p=>p.url).join(' ')}))))),
      os.length>0&&kit.card('Shared mailboxes on other domains',line('The site also gives these out. They may belong to its parent company or to somebody else.','dim'),fold(os.map(e=>({...e,kind:'shared'})),5,table)),
      pat,setup(m,d.domain),d.hunter===true&&hunterCard(d),
      d.pages.length>0&&kit.more(`Pages we tried (${d.pages.length})`,kit.table(['Page','Result'],d.pages.map(p=>[cell(p.what,h('div',{},tap(kit.link(short(path(p.url)),p.url)))),cell((STATE[p.state]||p.state)+(p.cut?', first part only':'')+(p.state==='read'?`, ${pl(p.found,'address','addresses')}`:''))])),d.junk?line(`We left out ${pl(d.junk,'example or placeholder','examples or placeholders')}.`,'dim'):null),
      Dom.missed(d.missed,{spf:'The SPF record',dmarc:'The DMARC record','the website':'The website','mail servers':'The mail servers'}),Dom.next(ID,d.host));
    return !read?'Could not read the site':`${pl(n,'address','addresses')} found${sh?`, ${sh} shared`:''}`;
  }
  Dom.add({id:ID,name:'Company emails',about:'Finds the email addresses an organisation publishes on its own website. Or check if one address can receive mail.',icon:'M3 6h18v12H3zM3 7l9 7 9-7',verbs:'(?:company |work |business )?(?:e-?mails|e-?mail addresses)(?: for| of| at| on)?|(?:company|work|business) e-?mail(?: address)?(?: for| of| at| on)?',cmd:'emails',ask:'example.com',examples:['dev.to','huggingface.co'],takes:['domain'],kinds:['domain'],build,run});
}

}
