/* Risk report and Bulk scan. Both read public records themselves; the trace graph is only touched when asked. */
const SVG=(t,a={},...k)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const i in a)e.setAttribute(i,a[i]);e.append(...k);return e};
const TYPE={A:1,NS:2,PTR:12,MX:15,TXT:16,AAAA:28,CAA:257};
const twice=async u=>{try{return await getJSON(u)}catch(e){if(/^4\d\d$/.test(e.message))throw e;await new Promise(r=>setTimeout(r,700));return getJSON(u)}};
/* Google DNS. A failed lookup throws, so "no record" is never confused with "no answer". */
const ask=async(name,type)=>{const d=await twice('https://dns.google/resolve?name='+encodeURIComponent(name)+'&type='+type);if(d.Status&&d.Status!==3)throw Error('dns');return{gone:d.Status===3,signed:d.AD===true,list:(d.Answer||[]).filter(a=>a.type===TYPE[type]).map(a=>String(a.data).replace(/\.$/,''))}};
const txt=async n=>(await ask(n,'TXT')).list.map(s=>s.replace(/"\s*"/g,'').replace(/"/g,''));
/* The registered name: shop.example.co.uk gives example.co.uk */
const orgOf=ownName;
const day=s=>new Date(s).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
const DAY=864e5,num=(n,s)=>n.toLocaleString()+' '+s+(n===1?'':'s');
const age=ms=>{const d=Math.floor(ms/DAY);return d<60?num(d,'day'):d<730?num(Math.floor(d/30.44),'month'):num(Math.floor(d/365.25),'year')};
const names=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
const put=(s,ok)=>navigator.clipboard.writeText(s).then(()=>toast(ok),()=>toast('This browser would not copy. Select the text instead.'));
const remember=v=>store.set('recent',[v,...store.get('recent',[]).filter(x=>x!==v)].slice(0,6));
const regInfo=async d=>{const r=await regOf(d);return{...r,lock:r.status.some(s=>/transfer ?prohibited/i.test(s))}};

/* ================= Risk report ================= */
/* A check is {id,g,s,t,why,fix,code}. s: ok, bad, none (not checked) or on/off for extras, which never count. */
const GROUPS=[['domain','Domain','Who controls the name, and for how long.'],['mail','Email protection','Whether a stranger can send email that looks like it came from here.'],['web','Website settings','Instructions a website gives your browser to help protect visitors.'],['extra','Extra protection','Good to have, but many healthy sites go without. Not part of the score.']];
const WORD={ok:'Good',bad:'Weak',none:'Not checked',on:'On',off:'Off'};
const HEAD=[
  ['HSTS','hsts','Always uses a secure connection','Does not insist on a secure connection','Browsers are told to only ever use the encrypted version of the site.','On public Wi-Fi, someone could push a visitor onto an unencrypted copy of the site.','Once every page works over https, add this header (HSTS).','Strict-Transport-Security: max-age=31536000'],
  ['a content security policy','csp','Limits what can run on its pages','Does not limit what can run on its pages','A content security policy lists which scripts may load.','If an attacker slips a script into a page, nothing stops it from running.','Add a content security policy. Start in report-only mode so nothing breaks, then enforce it.',"Content-Security-Policy-Report-Only: default-src 'self'"],
  ['frame protection','frame','Cannot be hidden inside another site','Can be hidden inside another site','Other sites cannot load it in an invisible frame.','A trick page could load this site invisibly and steal clicks meant for something else.','Block other sites from framing it.',"Content-Security-Policy: frame-ancestors 'self'"],
  ['nosniff','sniff','Tells browsers not to guess file types','Lets browsers guess file types','Files are only treated as what they say they are.','A browser could mistake an uploaded file for a script and run it.','Add this header. It is safe on almost every site.','X-Content-Type-Options: nosniff'],
  ['a referrer policy','ref','Chooses what other sites learn about visitors','Leaves page addresses to the browser’s default','It sets how much of the page address is passed on when someone follows a link.','What gets passed on depends on the browser, and older ones share the full page address.','Add this header.','Referrer-Policy: strict-origin-when-cross-origin'],
];
async function checksFor(host){
  const dom=host.replace(/^www\./,''),org=orgOf(dom),R=[],now=Date.now(),add=(g,id,s,t,why,fix,code)=>R.push({g,id,s,t,why,fix,code});
  const first=await ask(dom,'A').catch(()=>null);
  if(first?.gone)return{gone:true,dom};
  const job=f=>f().catch(e=>({err:e?.message||'x'}));
  const[reg,spf,dm,mx,hd,caa,sts]=await Promise.all([
    job(()=>regInfo(org)),
    job(async()=>{let at=dom,l=(await txt(at)).filter(t=>/^v=spf1(\s|$)/i.test(t)),n=0;const top=l[0],many=l.length>1;
      while(l[0]&&n++<3){const r=l[0].match(/(?:^|\s)redirect=(\S+)/i);if(!r||/\s[-~?+]?all(\s|$)/i.test(l[0]))break;at=r[1];l=(await txt(at)).filter(t=>/^v=spf1/i.test(t))}
      return{top,many,all:l[0]?.match(/\s([-~?+]?)all(\s|$)/i)}}),
    job(async()=>{const f=async n=>(await txt('_dmarc.'+n)).find(t=>/^v=DMARC1/i.test(t));let r=await f(dom),up=false;if(!r&&dom!==org){r=await f(org);up=!!r}
      const tag=k=>r?.match(new RegExp('(?:^|;)\\s*'+k+'\\s*=\\s*([^;\\s]+)','i'))?.[1].toLowerCase();return{r,up,p:(up&&tag('sp'))||tag('p'),pct:+(tag('pct')??100)}}),
    job(()=>ask(dom,'MX')),
    job(async()=>{const r=await fetch('/api/headers?host='+encodeURIComponent(host),{signal:AbortSignal.timeout(15000)}),d=await r.json();if(!d.headers)throw Error('site');return d}),
    job(async()=>{const a=await ask(dom,'CAA');return a.list.length||dom===org?a:ask(org,'CAA')}),
    job(async()=>({r:(await txt('_mta-sts.'+dom)).some(t=>/^v=STSv1/i.test(t))})),
  ]);
  /* domain */
  if(reg.born){const a=now-new Date(reg.born);a<90*DAY?add('domain','age','bad','Registered only '+age(a)+' ago','Scam sites are often days or weeks old. A new name is not proof of anything, but be careful with payments and passwords.','Nothing to change if this is your site. It clears by itself 90 days after registration.'):add('domain','age','ok','Registered '+age(a)+' ago','Since '+day(reg.born)+'. Throwaway scam sites rarely last this long.')}
  else add('domain','age','none','Age is unknown',reg.err?(reg.err==='404'?'This kind of web address does not publish its registration date.':'The registration service did not answer.'):'The registration record gives no start date.');
  if(reg.ends){const l=new Date(reg.ends)-now;l<30*DAY?add('domain','ends','bad',l<0?'Registration ran out on '+day(reg.ends):'Registration runs out in '+num(Math.floor(l/DAY),'day'),'If it lapses, anyone can buy the name and receive its email.','Renew it with the registrar'+(reg.registrar?', '+reg.registrar:'')+', and turn on automatic renewal.'):add('domain','ends','ok','Registration is paid up','It runs until '+day(reg.ends)+'.')}
  else add('domain','ends','none','Expiry date is unknown',reg.err&&reg.err!=='404'?'The registration service did not answer.':'No end date is published for this name.');
  /* mail */
  const gets=mx.err?null:mx.list.some(m=>m.split(' ')[1]&&m.split(' ')[1]!=='.');
  if(spf.err)add('mail','spf','none','Sender list could not be read','The address book of the internet (DNS) did not answer.');
  else if(!spf.top)add('mail','spf','bad','No list of approved senders','Without this list (SPF), other mail services cannot tell real senders from impostors.',gets===false?'This name receives no email. If it sends none either, publish this TXT record.':'Publish a TXT record that names your mail service. Its help pages give the exact text.',gets===false?'v=spf1 -all':'v=spf1 include:your-mail-service.example ~all');
  else if(spf.many)add('mail','spf','bad','Has more than one sender list','Only one SPF record is allowed. With two, mail services ignore both.','Merge them into a single TXT record that starts with v=spf1.');
  else if(!spf.all||/[?+]|^$/.test(spf.all[1]))add('mail','spf','bad','Sender list does not turn anyone away','It names approved senders, but does not say to refuse the rest.','End the record with ~all, or -all once you are sure the list is complete.','~all');
  else add('mail','spf','ok','Lists who may send its email',spf.all[1]==='-'?'Everyone else should be refused (SPF).':'Mail from anyone else is marked suspicious (SPF).');
  const rec='v=DMARC1; p=quarantine; rua=mailto:reports@'+org;
  if(dm.err)add('mail','dmarc','none','Fake email rule could not be read','The address book of the internet (DNS) did not answer.');
  else if(!dm.r)add('mail','dmarc','bad','No rule against fake email','Nothing tells mail services to block messages that forge this address, so fakes can land in inboxes.','Publish this TXT record at _dmarc.'+org+'. Begin with p=none for a few weeks if you are unsure who sends mail for you.',rec);
  else if(!/^(reject|quarantine)$/.test(dm.p))add('mail','dmarc','bad','Watches for fake email but does not stop it','The rule (DMARC) is set to report only. Forged messages are still delivered.','When the reports show your real mail passing, change p=none to p=quarantine, then p=reject.',rec);
  else if(dm.pct<100)add('mail','dmarc','bad','Stops only some fake email','The rule (DMARC) covers '+dm.pct+'% of failing messages.','Raise pct to 100, or remove it.');
  else add('mail','dmarc','ok',dm.p==='reject'?'Fake email is refused':'Fake email goes to spam','A DMARC rule'+(dm.up?' from '+org:'')+' tells mail services what to do with forged messages.');
  /* web */
  const err=hd.status>=400;
  if(!hd.headers)add('web','https','none','The website could not be checked','It did not answer a secure request from our server. It may be down, have no website, or block automated visits. That leaves out all six website checks.'),R.at(-1).n=6;
  else{
    add('web','https','ok','Answers over a secure connection','Traffic between visitors and the site is encrypted.'+(err?' It gave our server an error page (code '+hd.status+'), so anything missing below is marked not checked.':''));
    for(const[k,id,yes,no,good,risk,fix,code]of HEAD)if(k in hd.headers)hd.headers[k]?add('web',id,'ok',yes,good):err?add('web',id,'none',no.replace(/^./,c=>'Unclear: '+c.toLowerCase()),'Only an error page could be read, and the real pages may differ.'):add('web',id,'bad',no,risk,fix,code);
  }
  /* extras */
  if(first)first.signed?add('extra','dnssec','on','Address records are signed','Nobody can quietly redirect the name to another server (DNSSEC).'):add('extra','dnssec','off','Address records are not signed','Signing (DNSSEC) stops tampering with where the name points. Most registrars offer it as a switch.');
  if(!caa.err)caa.list.length?add('extra','caa','on','Limits who can issue its certificates','Only named companies may vouch for this site (CAA).'):add('extra','caa','off','Any company can issue its certificates','A CAA record would name the only ones allowed.');
  if(!reg.err&&reg.status?.length)reg.lock?add('extra','lock','on','Locked against transfer','The name cannot be moved to another registrar without unlocking it first.'):add('extra','lock','off','No transfer lock on record','A lock makes it harder to steal the name. It is usually a free switch at the registrar.');
  if(gets&&!sts.err)sts.r?add('extra','sts','on','Insists on encrypted mail delivery','Mail on its way here cannot be downgraded (MTA-STS).'):add('extra','sts','off','Does not insist on encrypted mail delivery','Most mail is encrypted anyway. MTA-STS makes it a requirement.');
  return{dom,org,host,R,gets,at:now,status:hd.status};
}
function verdict(r){
  const C=r.R.filter(c=>c.g!=='extra'),bad=C.filter(c=>c.s==='bad'),none=C.reduce((n,c)=>n+(c.s==='none'?c.n||1:0),0),ok=C.filter(c=>c.s==='ok').length,has=id=>bad.some(c=>c.id===id),web=bad.filter(c=>c.g==='web').length;
  const mail=has('dmarc')||has('spf'),l=[];let t;
  if(!(ok+bad.length))t='Nothing could be checked';
  else if(has('age'))t='Be careful, this name is new';
  else if(has('ends'))t='Renew the name first';
  else if(has('dmarc'))t='Its email is easy to fake';
  else if(has('spf'))t='Its email needs attention';
  else if(web>=3)t='The website needs tightening';
  else if(bad.length)t='Mostly well guarded';
  else t=none?'Nothing weak in what we could check':'Well guarded';
  if(mail&&!/email/.test(t))l.push('Its email is easier to fake than it should be.');
  if(has('dmarc')&&r.gets===false&&!has('age'))l.push('It receives no email, but others can still pretend to send from it.');
  if(web&&!/website/.test(t))l.push('The website is missing '+num(web,'browser protection')+'.');
  if(none)l.push(num(none,'check')+' could not be done, so this is not the full picture.');
  if(!l.length&&!bad.length&&ok)l.push('Every check in the score passed.');
  return{C,bad,none,ok,t,l:l.join(' ')};
}
/* Each check owns one wedge of the ring, in the order listed below it. */
function dial(C){
  C=C.flatMap(c=>Array(c.n||1).fill(c));
  const n=C.length,s=SVG('svg',{viewBox:'0 0 240 240',class:'rp-ring','aria-hidden':'true'}),cols=Math.max(3,Math.floor(72/n)-1),step=2*Math.PI/n;
  C.forEach((c,i)=>{const g=SVG('g',{class:c.s});g.style.animationDelay=i*45+'ms';for(let k=0;k<cols;k++)for(let r=0;r<4;r++){const a=-Math.PI/2+i*step+step*(k+1)/(cols+1),R=84+r*9.4;g.append(SVG('circle',{cx:(120+Math.cos(a)*R).toFixed(1),cy:(120+Math.sin(a)*R).toFixed(1),r:c.s==='ok'?3+r*.25:c.s==='bad'?2.6+r*.2:1.1}))}s.append(g)});
  return s;
}
const asText=(r,v)=>['Risk report: '+r.dom,new Date(r.at).toLocaleString(),'',v.t+'. '+v.l,v.ok+' of '+(v.ok+v.bad.length)+' checks passed'+(v.none?', '+v.none+' not checked':''),...GROUPS.flatMap(([g,s])=>{const l=r.R.filter(c=>c.g===g);return l.length?['',s+(g==='extra'?' (not in the score)':''),...l.flatMap(c=>['['+WORD[c.s]+'] '+c.t+'. '+c.why,...(c.fix?['   Fix: '+c.fix]:[]),...(c.code?['   '+c.code]:[])])]:[]}),'','These are setup checks from public records. They do not prove a site is safe or dangerous.','Made with Tracepoint by Overfell'].join('\n');
/* What moved since the last report on this device. Only good and weak are compared. */
function since(r){
  const all=store.get('reports',{}),old=all[r.dom],was=old?.s||{},moved=r.R.filter(c=>/ok|bad/.test(c.s)&&/ok|bad/.test(was[c.id])&&was[c.id]!==c.s);
  all[r.dom]={at:r.at,s:Object.fromEntries(r.R.map(c=>[c.id,c.s]))};
  store.set('reports',Object.fromEntries(Object.entries(all).sort((a,b)=>b[1].at-a[1].at).slice(0,30)));
  if(!old)return null;const d=day(old.at);
  return h('p',{className:'rp-since',textContent:moved.length?'Since your last report on '+d+': '+moved.map(c=>c.t+' (was '+WORD[was[c.id]].toLowerCase()+')').join('; ')+'.':'No change in the checks since your last report on '+d+'.'});
}
const row=c=>h('li',{className:'rp-c '+c.s},h('span',{className:'tag'+(c.s==='bad'?' hot':''),textContent:WORD[c.s]}),h('div',{},h('strong',{textContent:c.t}),h('p',{textContent:c.why}),c.fix&&h('div',{className:'rp-fix'},h('p',{},h('b',{textContent:'How to fix it '}),c.fix),c.code&&h('div',{className:'rp-code'},h('code',{textContent:c.code}),btn('Copy',()=>put(c.code,'Copied'))))));
function drawReport(r){
  const v=verdict(r),n=v.ok+v.bad.length,left=r.R.filter(c=>c.s==='none').length;
  rout.replaceChildren(
    h('div',{className:'rp-top'},
      h('div',{className:'rp-dial'},dial(v.C),h('div',{className:'rp-n'},h('b',{textContent:n?v.ok+'/'+n:'?'}),h('span',{textContent:n?'checks passed':'no result'}))),
      h('div',{className:'rp-say'},h('p',{className:'rp-who'},r.dom,h('span',{textContent:' on '+new Date(r.at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})})),h('h2',{textContent:v.t}),v.l&&h('p',{textContent:v.l}),since(r),
        h('ul',{className:'rp-key'},[['ok','Good',v.ok],['bad','Weak',v.bad.length],['none','Not checked',v.none]].filter(k=>k[2]).map(([k,s,c])=>{const d=SVG('svg',{viewBox:'0 0 34 12',class:'rp-ring '+k,'aria-hidden':'true'},...[6,17,28].map(x=>SVG('circle',{cx:x,cy:6,r:k==='none'?1.4:k==='ok'?4:3.6})));return h('li',{},d,c+' '+s.toLowerCase())})),
        h('div',{className:'k-bar'},btn('Print or save as PDF',()=>print(),'pri'),btn('Copy as text',()=>put(asText(r,v),'Report copied')),btn('Map it in the graph',()=>trace(r.dom)),left?btn('Check again',()=>report()):null))),
    ...GROUPS.map(([g,s,d])=>{const o={bad:0,none:1,ok:2,off:3,on:4},l=r.R.filter(c=>c.g===g).sort((a,b)=>o[a.s]-o[b.s]),w=l.filter(c=>c.s==='bad').length;return l.length&&h('section',{className:'rp-g'},h('div',{},h('h2',{textContent:s}),h('p',{className:'dim',textContent:d}),g!=='extra'&&h('p',{className:'rp-sum',textContent:w?num(w,'weak spot'):l.some(c=>c.s==='none')?'Not fully checked':'No weak spots found'})),h('ul',{},l.map(row)))}).filter(Boolean),
    h('p',{className:'rp-end dim',textContent:'How the score works: every check in the first three groups counts once, and one that could not be done is left out. The ring has one wedge per check. This looks at setup only, from public records and one ordinary visit to the home page. It cannot prove a site is safe or dangerous.'}));
}
let turn=0;const rgo=h('button',{type:'submit',className:'pri',textContent:'Check'});
report=async function(){
  const t=parse(rin.value);
  if(!t||t.type!=='domain'){const m=t?'This report needs a website name, not an IP address':'Enter a website, like nasa.gov';turn++;rgo.disabled=false;toolBusy('report',0);rout.replaceChildren(kit.note(h('div',{},h('p',{textContent:m+'.'}),t&&h('div',{className:'k-bar'},btn('Trace '+t.v,()=>trace(t.v),'pri'),btn('WHOIS lookup',()=>openTool('whois',t.v)))),'bad'));return{error:m}}
  const me=++turn,fail=(m,again)=>{if(me===turn)rout.replaceChildren(kit.note(h('div',{},h('p',{textContent:m}),again&&h('div',{className:'k-bar'},btn('Try again',()=>report()))),'bad'));return{error:m}};
  rgo.disabled=true;rout.replaceChildren(kit.wait('Reading the domain record, email settings and website of '+t.v));toolBusy('report',1);
  try{
    const r=await checksFor(t.v);if(r.gone)return fail('There is no website or email under '+r.dom+'. The name does not exist, so check the spelling.');
    if(!r.R.some(c=>/ok|bad/.test(c.s)))return fail('None of the sources answered. Check your connection and try again.',true);
    remember(r.dom);if(me===turn)drawReport(r);const v=verdict(r);return{weak:v.bad.length,unknown:v.none};
  }catch{return fail('The report stopped before it finished. Try again.',true)}
  finally{if(me===turn){rgo.disabled=false;toolBusy('report',0)}}
};
const chips=(l,f)=>h('div',{className:'rp-chips'},h('span',{textContent:'Try'}),...l.map(([s,v])=>btn(s,()=>f(v),'chip')));
rin.enterKeyHint='go';rout.setAttribute('aria-live','polite');rout.className='rp-out';
rout.before(h('form',{className:'tool-form',onsubmit:e=>{e.preventDefault();report()}},rin,rgo),chips(['nasa.gov','example.com','wikipedia.org'].map(x=>[x,x]),v=>{rin.value=v;report()}));
rout.append(h('div',{className:'rp-empty'},GROUPS.slice(0,3).map(([,s],i)=>h('div',{},h('h2',{textContent:s}),h('p',{className:'dim',textContent:['How old the name is, and whether it is about to run out.','Whether a stranger can send email that looks like it came from here.','Whether the site tells browsers how to protect visitors.'][i]})))));

/* ================= Bulk scan ================= */
const MAX=25;
/* Huge providers: sharing one says little, because millions of unrelated sites do too. */
const BIG=/cloudflare|amazon|akam\.net|iphmx|messagelabs|barracuda|name-services|wixdns|hichina|aws|google|microsoft|outlook|azure|akamai|fastly|godaddy|domaincontrol|secureserver|namecheap|registrar-servers|squarespace|shopify|wix|automattic|wordpress|github|vercel|netlify|hostinger|dns-parking|bluehost|ovh|digitalocean|hetzner|ionos|ui-dns|unified ?layer|ultradns|nsone|dnsmadeeasy|proofpoint|pphosted|mimecast|zoho|hostgator|incapsula|imperva|sucuri|edgecast|gandi/i;
const KIND={server:'Same server',mail:'Same mail server',ns:'Same nameserver',network:'Same network',born:'Registered the same day',registrar:'Same registrar'};
/* Reads pasted text: lists, links and addresses with an @ all work. */
const readList=s=>{const ok=[],no=[];for(let w of s.split(/[\s,;|<>"']+/).filter(Boolean)){w=w.replace(/[.)\]]+$/,m=>w.startsWith('[')?m:'');const t=parse(!w.includes('//')&&w.includes('@')?w.split('@').pop():w);t?ok.some(x=>x.v===t.v)||ok.push(t):no.push(w)}return{ok,no}};
const bgo=btn('Scan all',()=>bulk(),'pri'),bstop=btn('Stop',()=>{bturn++;finish('Stopped. Results so far are below.')}),bmsg=h('p',{className:'bk-count dim'});bmsg.setAttribute('role','status');
let bturn=0,L=[],bnote='',hush=0;
const count=()=>{const{ok,no}=readList(bin.value),x=[];if(ok.length)x.push(num(Math.min(ok.length,MAX),'target')+' ready');if(ok.length>MAX)x.push('Only the first '+MAX+' will be scanned');if(no.length)x.push('Skipping '+names(no.slice(0,3).map(s=>'“'+s.slice(0,30)+'”'))+(no.length>3?' and '+(no.length-3)+' more':'')+', not a website or IP address');bmsg.textContent=x.join('. ')||'Up to '+MAX+' websites or IP addresses, separated by lines, commas or spaces.'};
bin.addEventListener('input',()=>{clearTimeout(hush);hush=setTimeout(count,200)});
const geoSeen=new Map();
const geo=ip=>{if(!geoSeen.has(ip))geoSeen.set(ip,twice('https://get.geojs.io/v1/ip/geo/'+encodeURIComponent(ip)+'.json').catch(e=>{geoSeen.delete(ip);throw e}));return geoSeen.get(ip)};
/* rdap.org allows ten requests in ten seconds, so these wait their turn */
let rdapAt=0;const slot=()=>{const w=Math.max(0,rdapAt-Date.now());rdapAt=Math.max(Date.now(),rdapAt)+1100;return new Promise(r=>setTimeout(r,w))};
async function look1(x,live){
  const job=(k,f)=>f().catch(()=>x.miss.push(k)).then(()=>{if(live())drawBulk()});x.state='Checking';drawBulk();
  let gone=false;
  const net=async()=>{if(!x.ip.length)return;let n=0;await Promise.all(x.ip.filter(i=>!i.includes(':')).concat(x.ip.filter(i=>i.includes(':'))).slice(0,3).map(async i=>{try{const g=await geo(i),as=g.asn?'AS'+g.asn:'';if(as&&!x.net.some(o=>o.id===as))x.net.push({id:as,name:g.organization_name||g.organization||as,place:g.country||''});n++}catch{}}));if(!n)throw 0};
  if(x.type==='ip'){x.ip=[x.v];await job('network',net)}
  else{
    const root=orgOf(x.v);
    await Promise.all([
      job('server',async()=>{const a=await ask(x.v,'A');if(a.gone){gone=true;return}x.ip=[...a.list,...(await ask(x.v,'AAAA')).list];await job('network',net)}),
      job('mail',async()=>{x.mail=(await ask(x.v,'MX')).list.map(m=>(m.split(' ')[1]||'').toLowerCase()).filter(m=>m&&m!=='.')}),
      job('nameservers',async()=>{let l=(await ask(x.v,'NS')).list;if(!l.length&&root!==x.v)l=(await ask(root,'NS')).list;x.ns=l.map(s=>s.toLowerCase())}),
    ]);
    if(!gone&&live()){x.state='Checking age';drawBulk();await job('registration',async()=>{await slot();if(!live())return;const r=await regInfo(root).catch(e=>{if(e.message==='404')return{};throw e});x.born=r.born;x.registrar=r.registrar})}
  }
  if(live()){x.state=gone?'Not found':x.miss.length?'Partly done':'Done';drawBulk()}
}
/* Everything two or more targets have in common. Items used by exactly the same targets are folded into one line. */
function links(){
  const M=new Map(),put1=(k,v,show,i,big)=>{if(!v)return;const id=k+'|'+v;if(!M.has(id))M.set(id,{k,show:[show||v],who:new Set(),big});M.get(id).who.add(i);if(k==='server'&&!L[i].net.length)M.get(id).unsure=true};
  L.forEach((x,i)=>{
    const host=!x.net.length||x.net.some(n=>BIG.test(n.name));   // unknown owner counts as weak
    x.ip.forEach(v=>put1('server',v,v,i,host));x.net.forEach(n=>put1('network',n.id,n.name,i,true));
    x.ns.forEach(v=>put1('ns',v,v,i,BIG.test(v)));x.mail.forEach(v=>put1('mail',v,v,i,BIG.test(v)));
    if(x.born)put1('born',x.born.slice(0,10),day(x.born),i,true);put1('registrar',x.registrar,x.registrar,i,true);
  });
  const out=new Map();
  for(const s of M.values()){if(s.who.size<2)continue;/* two names under one registered domain always share its record */if(/born|registrar/.test(s.k)&&new Set([...s.who].map(i=>orgOf(L[i].v))).size<2)continue;const id=s.k+[...s.who]+!!s.big;out.has(id)?out.get(id).show.push(...s.show):out.set(id,s)}
  const o=Object.keys(KIND);return[...out.values()].sort((a,b)=>!!a.big-!!b.big||o.indexOf(a.k)-o.indexOf(b.k)||b.who.size-a.who.size);
}
function clusters(S){
  const up=L.map((_,i)=>i),find=i=>up[i]===i?i:up[i]=find(up[i]);
  S.filter(s=>!s.big).forEach(s=>{const[a,...b]=s.who;b.forEach(i=>up[find(i)]=find(a))});
  const G={};L.forEach((_,i)=>(G[find(i)]??=[]).push(i));return Object.values(G).filter(g=>g.length>1).sort((a,b)=>b.length-a.length);
}
const hint=s=>s.big?({server:s.unsure?'Weak clue, because the owner of this server could not be looked up.':'Weak clue. This host puts many unrelated sites on one address.',network:'Weak clue. Networks carry many unrelated sites.',ns:'Weak clue. A provider many sites use.',mail:'Weak clue. A mail service many sites use.',born:'Worth a look when other things match too.',registrar:'Weak clue. Registrars have many customers.'})[s.k]:s.k==='server'?'Strong clue. Sites on one server often share an owner, or a small host.':'Strong clue. The same people or the same small provider probably run these.';
function plot(S,order){
  const n=order.length,W=Math.max(12,Math.min(30,Math.floor((innerWidth<=760?310:300)/n)));
  const strip=s=>{const e=SVG('svg',{viewBox:'0 0 '+n*W+' 26',width:n*W,height:26,class:'bk-strip'+(s.big?' weak':''),'aria-hidden':'true'}),on=order.map(i=>s.who.has(i)),a=on.indexOf(true),b=on.lastIndexOf(true);e.append(SVG('line',{x1:a*W+W/2,x2:b*W+W/2,y1:13,y2:13}));on.forEach((v,i)=>e.append(SVG('circle',{cx:i*W+W/2,cy:13,r:v?Math.min(7,W*.38):1.8,class:v?'on':''})));return e};
  const head=h('div',{className:'bk-nums',ariaHidden:'true'},order.map((_,i)=>{const s=h('span',{textContent:i+1});s.style.width=W+'px';return s}));
  return h('div',{className:'bk-plot'},h('div',{className:'bk-l bk-h'},head,h('p',{className:'dim',textContent:'Each column is a target, numbered as in the table. A filled dot means it uses that line’s item.'})),
    ...S.slice(0,14).map(s=>h('div',{className:'bk-l'},strip(s),h('div',{},h('p',{},h('strong',{textContent:KIND[s.k]}),h('span',{textContent:' '+s.show.slice(0,3).join(', ')+(s.show.length>3?' and '+(s.show.length-3)+' more':'')})),h('p',{className:'dim',textContent:(s.who.size===n?'All '+n:names(order.filter(i=>s.who.has(i)).slice(0,6).map(i=>L[i].v))+(s.who.size>6?' and '+(s.who.size-6)+' more':''))+'. '+hint(s)})))),
    S.length>14&&h('p',{className:'dim',textContent:(S.length-14)+' weaker matches are left out here and included in the copy.'}));
}
const busyNow=()=>L.some(x=>/Waiting|Checking/.test(x.state));
const cell=(s,x,k,a)=>{const t=h('td',{},a?.length?h('span',{textContent:a[0]}):h('span',{className:'dim',textContent:x.miss.includes(k)?'No answer':/Waiting|Checking/.test(x.state)?'…':x.state==='Not finished'?'Not checked':x.type==='ip'&&k!=='network'?'Not for an IP':'None'}),a?.length>1&&h('span',{className:'dim',textContent:' and '+(a.length-1)+' more',title:a.join('\n')}));t.dataset.l=s;return t};
function say2(S,C,busy){
  const n=L.length,got=L.filter(x=>x.ip.length||x.ns.length||x.mail.length).length;
  if(busy)return['Scanned '+L.filter(x=>!/Waiting|Checking/.test(x.state)).length+' of '+n,''];
  if(!got)return['Nothing came back','None of these could be found. Check the spelling, or try again in a minute.'];
  if(n<2)return['One target scanned','Add at least one more to see what they share.'];
  if(L.some(x=>x.state==='Not finished')&&!C.length)return['No link found before you stopped','Scan again and let it finish for the full picture.'];
  if(C.length)return[C[0].length===n?'All '+n+' look linked':C[0].length+' of '+n+' look linked',C.map(g=>names(g.slice(0,8).map(i=>L[i].v))+(g.length>8?' and '+(g.length-8)+' more':'')).join('. Separately, ')+' share something only a common owner or host usually would.'];
  return S.length?['No strong link found','They only share things that many unrelated sites also use.']:['Nothing shared','No server, network, nameserver or mail service in common.'];
}
const bulkText=S=>{const C=clusters(S),v=say2(S,C,busyNow());return['Bulk scan, '+new Date().toLocaleString(),'',v[0]+'. '+v[1],'',...S.map(s=>KIND[s.k]+': '+s.show.join(', ')+'\n   '+[...s.who].map(i=>L[i].v).join(', ')+'\n   '+hint(s)),'',...L.map(x=>x.v+' ('+x.state.toLowerCase()+')\n   Server: '+(x.ip.join(', ')||'none')+'\n   Network: '+(x.net.map(o=>o.name).join(', ')||'none')+'\n   Nameservers: '+(x.ns.join(', ')||'none')+'\n   Mail: '+(x.mail.join(', ')||'none')+(x.born?'\n   Registered: '+x.born.slice(0,10):''))].join('\n')};
let queued=false;
const drawBulk=()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;paintBulk()})}};
function paintBulk(){
  if(!L.length)return;
  const busy=busyNow(),S=links(),C=clusters(S),order=[...new Set([...C.flat(),...L.map((_,i)=>i)])],v=say2(S,C,busy);
  const bar=h('div',{className:'bk-prog',ariaHidden:'true'},L.map(x=>h('i',{className:/Waiting/.test(x.state)?'':/Checking/.test(x.state)?'mid':'on'})));
  bout.replaceChildren(
    h('div',{className:'bk-say'},h('h2',{textContent:v[0]}),busy?bar:h('p',{textContent:v[1]}),bnote&&h('p',{className:'dim',textContent:bnote}),
      !busy&&h('div',{className:'k-bar'},btn('Copy as text',()=>put(bulkText(S),'Results copied')),btn('Download spreadsheet',()=>sheet()),btn('Map them in the graph',async e=>{const b=e.currentTarget;b.disabled=true;const l=order.slice(0,8).map(i=>L[i].v);if(order.length>8)toast('Mapping the first 8 so the graph stays readable');go('graph');for(const t of l)await trace(t,true);b.disabled=false}))),
    ...(S.length?[h('h2',{textContent:busy?'Shared so far':'What they share'}),plot(S,order)]:[]),
    h('h2',{textContent:'Targets'}),
    h('table',{className:'bk-t'},h('thead',{},h('tr',{},['','Target','Server','Network','Nameserver','Mail','Registered'].map(s=>h('th',{},s||h('span',{className:'vh',textContent:'Links'}))))),h('tbody',{},order.map((i,k)=>{const x=L[i],b=btn(x.v,()=>{if(x.type==='ip')return trace(x.v);rin.value=x.v;go('report');report()},'bk-go');b.title=x.type==='ip'?'Map this address':'Open a risk report';
      const first=h('td',{className:'bk-i',textContent:k+1}),who=h('td',{className:'bk-w'},b,h('small',{textContent:x.state}));
      return h('tr',{},first,who,cell('Server',x,'server',x.ip),cell('Network',x,'network',x.net.map(o=>o.name)),cell('Nameserver',x,'nameservers',x.ns),cell('Mail',x,'mail',x.mail),cell('Registered',x,'registration',x.born?[day(x.born)]:[]))}))),
    h('p',{className:'dim rp-end',textContent:'Tap a website for its risk report. A shared item is a lead, not proof: hosting companies put unrelated sites side by side.'}));
}
const sheet=()=>{const q=v=>{v=String(v);if(/^[=+\-@\t\r]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};save(new Blob([[['Target','Result','Server','Network','Nameservers','Mail','Registered','Registrar','No answer from'],...L.map(x=>[x.v,x.state,x.ip.join(' '),x.net.map(o=>o.name+' ('+o.id+')').join('; '),x.ns.join(' '),x.mail.join(' '),x.born?.slice(0,10)||'',x.registrar||'',x.miss.join(', ')])].map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}),'bulk-scan.csv')};
function finish(note){
  L.forEach(x=>{if(/Waiting|Checking/.test(x.state))x.state='Not finished'});
  bnote=note||'';bgo.disabled=false;bstop.hidden=true;toolBusy('bulk',0);drawBulk();
}
async function bulk(){
  const{ok}=readList(bin.value);count();if(!ok.length){toast('Add at least one website or IP address');return bin.focus()}
  const me=++bturn,live=()=>me===bturn;
  L=ok.slice(0,MAX).map(t=>({v:t.v,type:t.type,state:'Waiting',ip:[],net:[],ns:[],mail:[],born:null,registrar:null,miss:[]}));
  bnote='';bgo.disabled=true;bstop.hidden=false;toolBusy('bulk',1);drawBulk();
  const wait=[...L],work=async()=>{let x;while(live()&&(x=wait.shift()))await look1(x,live)};
  await Promise.all([1,2,3,4].map(work));
  if(!live())return;
  const miss=[...new Set(L.flatMap(x=>x.miss))];finish(miss.length?'Some sources did not answer ('+miss.join(', ')+'), so a link could be missing.':'');
}
bin.classList.add('bk-in');bin.rows=5;bstop.hidden=true;bout.className='rp-out';
{const f=h('div',{className:'s-form'});bin.after(f);f.append(bin,h('div',{className:'k-bar'},bgo,bstop,bmsg))}
bin.parentNode.after(chips([['Wikipedia family','wikipedia.org\nwiktionary.org\nwikimedia.org\nwikidata.org\nexample.com'],['Space agencies','nasa.gov\njpl.nasa.gov\nesa.int\nnoaa.gov'],['nasa.gov and example.com','nasa.gov\nexample.com']],v=>{bin.value=v;if(!bgo.disabled)bulk()}));
count();
