/* Email check. Everything runs in the browser. The part before the @ is never sent anywhere:
   only the mail domain is looked up. It does not test whether an address has accounts on other sites.
   The account finder reads the visitor's own exported mail on their device. */
{
const FREE={'gmail.com':'Gmail','googlemail.com':'Gmail','outlook.com':'Outlook','hotmail.com':'Outlook','live.com':'Outlook','msn.com':'Outlook','yahoo.com':'Yahoo Mail','ymail.com':'Yahoo Mail','rocketmail.com':'Yahoo Mail','aol.com':'AOL','icloud.com':'iCloud','me.com':'iCloud','mac.com':'iCloud','proton.me':'Proton','protonmail.com':'Proton','pm.me':'Proton','gmx.com':'GMX','gmx.net':'GMX','gmx.de':'GMX','web.de':'Web.de','mail.com':'Mail.com','zoho.com':'Zoho','yandex.com':'Yandex','yandex.ru':'Yandex','mail.ru':'Mail.ru','qq.com':'QQ Mail','163.com':'NetEase','tutanota.com':'Tuta','tuta.com':'Tuta','fastmail.com':'Fastmail','hey.com':'HEY','duck.com':'DuckDuckGo','protonmail.ch':'Proton','comcast.net':'Xfinity','att.net':'AT&T','sbcglobal.net':'AT&T','verizon.net':'Verizon','orange.fr':'Orange','free.fr':'Free','wanadoo.fr':'Orange','t-online.de':'Telekom','libero.it':'Libero'};
const free=d=>FREE[d]||(d=d.match(/^(hotmail|live|outlook|yahoo)\.(com?\.)?[a-z]{2}$/)?.[1])&&(d==='yahoo'?'Yahoo Mail':'Outlook')||'';
const TWO=/^(co|com|org|net|ac|gov|edu|ne|or|go|gob)$/,site=d=>{const p=d.split('.');return p.slice(p.length>2&&p.at(-1).length===2&&TWO.test(p.at(-2))?-3:-2).join('.')};
const HOSTS=[[/(^|\.)(google|googlemail)\.com$/,'Google'],[/(^|\.)(outlook\.com|office365\.us|mx\.microsoft)$/,'Microsoft'],[/(^|\.)(yahoodns\.net|mail\.yahoo\.com)$/,'Yahoo'],[/(^|\.)(icloud|apple)\.com$/,'Apple'],[/(^|\.)protonmail\.ch$/,'Proton'],[/(^|\.)(messagingengine|fastmail)\.com$/,'Fastmail'],[/(^|\.)zoho\.(com|eu|in)$/,'Zoho'],[/pphosted\.com$|ppe-hosted\.com$/,'Proofpoint, a mail filter'],[/mimecast(-offshore)?\.(com|co\.za)$/,'Mimecast, a mail filter'],[/mx\.cloudflare\.net$/,'Cloudflare Email Routing'],[/amazonaws\.com$/,'Amazon'],[/secureserver\.net$/,'GoDaddy'],[/(registrar-servers|privateemail)\.com$/,'Namecheap'],[/improvmx\.com$/,'ImprovMX'],[/yandex\.(net|ru)$/,'Yandex']];
const ROLE=/^(abuse|accounts?|admin|billing|careers|contact|enquiries|feedback|finance|hello|help|helpdesk|hostmaster|hr|info|inquiries|jobs|legal|mail|marketing|media|no-?reply|do-?not-?reply|office|orders|postmaster|press|privacy|sales|security|service|support|team|webmaster)$/;
/* Throwaway services: about 113,000 domains in 27 small files on this site, by first letter. Only the files needed are loaded. */
const shelf={},shard=c=>{const k=/[a-z]/.test(c)?c:'0';return shelf[k]||=fetch('/data/mail-'+k+'.txt',{signal:AbortSignal.timeout(12000)}).then(async r=>{const t=r.ok?await r.text():'<';if(t[0]==='<')throw 0;return new Set(t.split('\n'))}).catch(()=>{delete shelf[k];return null})};
const throwaway=async d=>{const p=d.split('.'),l=await Promise.all(p.slice(0,-1).map(async(_,i)=>{const n=p.slice(i).join('.'),s=await shard(n[0]);return s&&s.has(n)}));return l.some(x=>x)?true:l.includes(null)?null:false};
/* one slip away from a big provider: gmial.com, gmail.co, hotnail.com */
const near=(a,b)=>{const d=[...Array(a.length+1)].map((_,i)=>[i,...Array(b.length).fill(0)]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]};
const slip=d=>free(d)||/^(bol|cloud|email|love|mail)\.com$/.test(d)?null:['gmail.com','outlook.com','hotmail.com','yahoo.com','icloud.com','proton.me','protonmail.com','aol.com','live.com'].find(f=>near(d,f)===1&&d.length>6);
const read=v=>{
  v=v.trim();v=(v.match(/<([^<>]+@[^<>]+)>/)?.[1]||v).replace(/^mailto:/i,'').replace(/\?[^@]*$/,'').replace(/[.,;]+$/,'');const i=v.lastIndexOf('@');
  if(i<1)throw Error('Enter a full email address, such as press@nasa.gov');
  const user=v.slice(0,i),raw=v.slice(i+1);let dom;try{dom=new URL('http://'+raw).hostname.toLowerCase()}catch{dom=''}
  if(!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(dom)||/[/:?#\\]/.test(raw))throw Error('The part after the @ is not a real mail domain.');
  const ok=user.length<=64&&(/^"(?:[^"\\]|\\.)*"$/.test(user)||/^[^\s"(),:;<>@[\\\]\x00-\x1f]+$/.test(user)&&!/^\.|\.$|\.\./.test(user));
  return{user,dom,ok};
};
const q=async(n,t)=>{const d=await getJSON(`https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${t}`);if(d.Status!==0&&d.Status!==3)throw Error('dns');return{none:d.Status===3,l:(d.Answer||[]).filter(a=>a.type===DT[t]).map(a=>String(a.data))}};
const txt=async n=>(await q(n,'TXT')).l.map(s=>s.replace(/^"|"$/g,'').replace(/" "/g,''));

/* DMARC: the domain's own record, or else the one its parent sets for subdomains */
const rule=async d=>{const own=l=>l.find(t=>/^v\s*=\s*DMARC1/i.test(t)),tag=(t,k)=>t.match(new RegExp('(?:^|;)\\s*'+k+'\\s*=\\s*(\\w+)','i'))?.[1].toLowerCase();
  let t=own(await txt('_dmarc.'+d)),up='';if(!t&&site(d)!==d){up=site(d);t=own(await txt('_dmarc.'+up))}
  return t?{pol:up&&tag(t,'sp')||tag(t,'p'),pct:+(tag(t,'pct')??100),up}:{}};
async function lookup(v,{paint}){
  const{user,dom,ok}=read(v),fix=slip(dom);
  const safe=p=>p.then(x=>x,()=>null);
  const[mx,spf,dmarc,thr]=await Promise.all([safe(q(dom,'MX')),safe(txt(dom)),safe(rule(dom)),throwaway(dom)]);
  if(!mx)throw Error('The DNS service did not answer. Try again.');
  const hosts=mx.l.map(x=>x.split(' ')).sort((a,b)=>a[0]-b[0]).map(x=>(x[1]||'').replace(/\.$/,'').toLowerCase());
  const refuses=hosts.length>0&&hosts.every(x=>!x);let takes=hosts.some(Boolean),bare=false,unsure=false;
  if(!hosts.length&&!mx.none){const[a,b]=await Promise.all(['A','AAAA'].map(t=>safe(q(dom,t))));bare=!!(a?.l.length||b?.l.length);unsure=!bare&&(!a||!b)}
  const first=hosts.find(Boolean)||'',by=HOSTS.find(([re])=>re.test(first))?.[1],gone=mx.none;
  let s=spf?.find(t=>/^v=spf1/i.test(t));const to=s?.match(/\sredirect=(\S+)/i)?.[1];if(to&&!/\s[~?+-]?all\b/i.test(s)){const l=await safe(txt(to));s=l?l.find(t=>/^v=spf1/i.test(t))||'v=spf1':s}
  const open=/(^|\s)\+?all\b/i.test(s||''),pol=dmarc?.pol,part=dmarc?.pct<100;
  const C=[];
  C.push(ok?kit.check('ok','Written correctly'):kit.check('bad','Not written correctly','The part before the @ has characters or dots that mail systems reject.'));
  if(fix)C.push(kit.check('warn','Possible typo',`${dom} is one letter away from ${fix}. Check it before you reply or send.`));
  C.push(takes?kit.check('ok','The domain receives mail',by?`Handled by ${by}.`:`Handled by ${first}.`):refuses?kit.check('bad','The domain refuses all mail','Its owner has published a record saying it takes no email.'):bare?kit.check('warn','No mail server listed','Mail may still arrive at the website’s own server, but most real addresses list one.'):unsure?kit.check('none','Could not check if it receives mail','The DNS service only answered in part. Try again.'):kit.check('bad',mx.none?'The domain does not exist':'The domain cannot receive mail','An address here cannot get a reply.'));
  C.push(thr===null?kit.check('none','Throwaway list did not load','Try again to check for temporary mailboxes.'):thr?kit.check('bad','Throwaway mailbox','This domain is on a public list of temporary email services.'):kit.check('ok','Not a known throwaway service'));
  if(!gone)C.push(spf===null?kit.check('none','Sender list did not load'):s?kit.check(/\s[~-]all\b/i.test(s)?'ok':'warn','Publishes who may send its mail (SPF)',open?'But it allows anyone to send, which protects nothing.':''):kit.check('warn','Does not publish who may send its mail (SPF)','Fake mail from this domain is easier to send.'));
  if(!gone)C.push(dmarc===null?kit.check('none','Fake mail policy did not load'):(pol==='reject'||pol==='quarantine')&&part?kit.check('warn','Blocks only some fake mail in its name (DMARC)',`The rule applies to ${dmarc.pct}% of fakes.`):pol==='reject'||pol==='quarantine'?kit.check('ok','Blocks fake mail in its name (DMARC)',pol==='reject'?'Fakes should be refused.':'Fakes should go to spam.'):kit.check('warn',pol?'Watches for fake mail but does not block it (DMARC)':'No rule against fake mail (DMARC)','Do not trust a message just because it shows this address.'));
  const kind=ROLE.test(user.toLowerCase())?'Shared or role address, not one person':free(dom)?`Personal mailbox at ${free(dom)}`:'Address on its own domain';
  const bad=!ok||!takes&&!bare&&!unsure||thr;
  const verdict=bad?'Do not rely on this address':fix?'Check the spelling':unsure?'Could not finish the check':bare?'May not receive mail':'Mail to this domain should arrive';
  paint(kit.card(verdict,kit.kv([['Address',user+'@'+dom],['Kind',kind],['Mail handled by',takes?by||first:'']]),kit.list(C)),
    kit.note('This checks the mail domain. Only its owner’s server knows if this exact mailbox exists, and the name before the @ was not sent to anyone.'),
    !free(dom)&&!gone&&kit.bar(btn('Trace this domain',()=>trace(dom))),
    mine(user+'@'+dom));
  return verdict;
}

/* ---------- accounts tied to your own address ---------- */
const FIND='subject:(welcome OR "verify your" OR "confirm your" OR "activate your" OR "reset your password" OR "new sign-in" OR "your account")';
const mine=addr=>kit.card('Is this your address? Find its accounts',
  kit.note('Your own inbox holds the best record of where you signed up. The Google, Microsoft and Apple links open your own signed-in pages, so they can’t look up anyone else.'),
  kit.list([
    h('div',{className:'item'},h('span',{textContent:'Search your inbox for sign-up mail'}),kit.link('Open in Gmail','https://mail.google.com/mail/u/0/#search/'+encodeURIComponent(FIND))),
    h('div',{className:'item'},h('span',{textContent:'Use another mail app or a phone'}),btn('Copy search',()=>navigator.clipboard?.writeText(FIND).then(()=>toast('Copied. Paste it in your mail search box.'),()=>toast('This browser would not copy it')))),
    h('div',{className:'item'},h('span',{textContent:'Apps you signed in to with Google'}),kit.link('Open','https://myaccount.google.com/connections')),
    h('div',{className:'item'},h('span',{textContent:'Apps you signed in to with Microsoft'}),kit.link('Open','https://account.microsoft.com/privacy/app-access')),
    h('div',{className:'item'},h('span',{textContent:'Apps you signed in to with Apple'}),kit.link('Open','https://account.apple.com/account/manage')),
    h('div',{className:'item'},h('span',{textContent:'Breaches your address was in'}),kit.link('Have I Been Pwned','https://haveibeenpwned.com/'))
  ]),
  kit.more('Scan a mail export on this device',scanner()));

const SIGN=[
  ['Signed up',/^\W*welcome(?: (?:to|aboard)\b|[,!]| *$)|thanks? (?:you )?for (?:signing up|registering|joining|creating)|you(?:'|’)?re (?:in|all set)\b(?! for)|account (?:has been |was |is )?(?:created|ready)\b|registration (?:complete|confirm)|willkommen bei|bienvenue (?:sur|chez|à)|bienvenid[oa]s? a\b|bem-vind[oa]s? (?:a|à|ao)\b|benvenut[oa] (?:su|in|a)\b|欢迎/i],
  ['Confirmed address',/(?:verify|confirm|validate|activate)\b.{0,30}(?:e-?mail|account|address|registration|identity)|e-?mail (?:verification|confirmation)|(?:verification|confirmation|security|login|sign-?in|one-?time) (?:code\b(?! of)|pin\b|password)|\bis your .{0,30}\bcode\b|\byour .{0,30}\bcode is\b|(?:bestätig|confirme|confirma|conferma|vérifie|verifi[cq]).{0,40}(?:e-?mail|konto|compte|cuenta|conta\b|account|adresse|correo|indirizzo)|bestätigungscode|code de (?:vérification|confirmation)|c[óo]digo de (?:verifica|confirma)|codice di verifica|验证码/i],
  ['Password or sign-in',/reset.{0,20}password|password.{0,20}(?:reset|chang|updat)|(?:new|unusual|recent) (?:sign-?in|log-?in|device\b)|sign-?in (?:attempt|alert|from)|passwort.{0,25}(?:zurück|änder)|mot de passe|contraseña|redefin.{0,20}senha|reimposta.{0,20}password/i]
];
/* mail relays and personal mailboxes say nothing about where the account is */
const RELAY=new Set(['sendgrid.net','amazonses.com','shopifyemail.com','mailchimpapp.net','mcsv.net','rsgsv.net','mailgun.org','mandrillapp.com','sparkpostmail.com','klaviyomail.com','hubspotemail.net','privaterelay.appleid.com','firebaseapp.com']);
/* =?utf-8?B?...?= subjects. Neighbouring pieces are joined as bytes first, since a letter can be split across two. */
const word=s=>s.replace(/=\?[^?]+\?[bq]\?[^?]*\?=(?:\s+=\?[^?]+\?[bq]\?[^?]*\?=)*/gi,run=>{try{
  let set='',b=[],o='';const flush=()=>{if(b.length)o+=new TextDecoder(set).decode(Uint8Array.from(b));b=[]};
  for(const[,c,e,t]of run.matchAll(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi)){const k=c.split('*')[0].toLowerCase();if(k!==set){flush();set=k}
    const x=e.toLowerCase()==='b'?atob(t):t.replace(/_/g,' ').replace(/=([0-9a-f]{2})/gi,(_,x)=>String.fromCharCode(parseInt(x,16)));for(const y of x)b.push(y.charCodeAt(0)&255)}
  flush();return o}catch{return run}});
/* Reads headers only, line by line, so a large export does not fill the phone's memory. */
async function scan(file,tick){
  const hit=new Map(),rd=file.stream().getReader(),dec=new TextDecoder('x-user-defined');let rest='',head=true,H={},last='',mails=0,read=0,t=0,first=true;
  const end=()=>{
    if(!H.from&&!H.subject)return;mails++;const bytes=s=>{const b=Uint8Array.from(s,x=>x.charCodeAt(0)&255);try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}};
    const sub=word(bytes(H.subject||'')),dom=((H.from||'').match(/<[^<>]*@([a-z0-9.-]+\.[a-z0-9-]{2,})>/i)||(H.from||'').match(/@([a-z0-9.-]+\.[a-z0-9-]{2,})/i))?.[1].toLowerCase(),k=SIGN.find(([,re])=>re.test(sub));
    if(!dom||!k||free(dom))return;const s=site(dom);if(free(s)||RELAY.has(s)||RELAY.has(dom))return;const o=hit.get(s)||{site:s,signs:new Set(),mails:0,first:null};o.signs.add(k[0]);o.mails++;
    const w=new Date(H.date||'');if(!isNaN(w)&&(!o.first||w<o.first))o.first=w;hit.set(s,o);
  };
  const line=l=>{
    if(l.endsWith('\r'))l=l.slice(0,-1);
    if(/^From \S+ .*\b[A-Z][a-z]{2} +\d{1,2} \d\d:\d\d(:\d\d)?\b.*\d{4}\s*$/.test(l)){if(head)end();H={};last='';head=true;return}
    if(head){if(!l){if(H.from||H.subject||last){end();head=false;H={}}return}
      if(/^[ \t]/.test(l)){if(last&&H[last].length<2000)H[last]+=' '+l.trim();return}
      const m=l.match(/^([A-Za-z-]+):\s?(.*)$/);last='x';H.x='';if(m){const k=m[1].toLowerCase();if(k==='from'||k==='subject'||k==='date'){last=k;H[k]=m[2].slice(0,2000)}}}
  };
  for(;;){
    const{done,value}=await rd.read();if(done)break;read+=value.length;const p=(rest+dec.decode(value,{stream:true})).split('\n');if(first){first=false;p[0]=p[0].replace(/^\uf7ef\uf7bb\uf7bf/,'')}rest=p.pop();if(rest.length>1e6)rest='';p.forEach(line);
    if(performance.now()-t>200){t=performance.now();tick(file.size?read/file.size:1,mails);await new Promise(r=>setTimeout(r))}
  }
  if(rest)line(rest);if(head)end();
  return{mails,l:[...hit.values()].sort((a,b)=>b.signs.size-a.signs.size||b.mails-a.mails)};
}
function scanner(){
  const out=h('div'),pick=h('input',{type:'file',accept:'.mbox,.eml,.txt,application/mbox,message/rfc822',multiple:true,ariaLabel:'Mail export files'});let run=0;
  pick.onchange=async()=>{
    const files=[...pick.files];if(!files.length)return;const me=++run;const all=new Map();let mails=0;
    try{for(const f of files){const r=await scan(f,(p,n)=>me===run&&out.replaceChildren(kit.wait(`Reading ${Math.round(p*100)}%, ${mails+n} messages`)));mails+=r.mails;for(const o of r.l){const a=all.get(o.site);if(!a)all.set(o.site,o);else{o.signs.forEach(s=>a.signs.add(s));a.mails+=o.mails;if(o.first&&(!a.first||o.first<a.first))a.first=o.first}}}}
    catch{if(me===run)out.replaceChildren(kit.note('That file could not be read.','bad'));return}
    if(me!==run)return;
    if(!mails)return out.replaceChildren(kit.note('No email was found in that file. Unzip the export first, then pick the .mbox or .eml file.','bad'));
    const l=[...all.values()].sort((a,b)=>b.signs.size-a.signs.size||b.mails-a.mails),day=d=>d?d.toISOString().slice(0,10):'';
    out.replaceChildren(kit.stats([[l.length,'likely accounts'],[mails,'messages read']]),...(l.length?[kit.table(['Site','Why','First seen'],l.map(o=>[o.site,[...o.signs].join(', '),day(o.first)])),kit.exports('my-accounts',l.map(o=>({site:o.site,why:[...o.signs].join(', '),messages:o.mails,first_seen:day(o.first)})))]:[kit.note('No sign-up or account mail in this file.')]));
  };
  return h('div',{},kit.note('Export your mail from Google Takeout (choose Mail only), unzip the download, then pick the .mbox file here. It is read on your device and never uploaded. Works best with English mail.'),kit.bar(kit.link('Google Takeout','https://takeout.google.com/')),pick,out);
}
tool({
  id:'emailcheck',name:'Email check',group:'OSINT',
  about:'Check whether an address can get mail, is throwaway or is easy to fake. Then find the accounts tied to your own.',
  ask:'An email address',takes:['mail'],examples:['press@nasa.gov','hello@mailinator.com','someone@gmial.com'],button:'Check',
  icon:'M3 6h18v12H3zM3 7l9 7 9-7',
  verbs:'(?:check |verify )?e-?mail(?: address)?(?: check)?(?: for| of)?',cmd:'email',
  run:lookup
});
SOURCES.push({name:'Throwaway email lists',gives:'About 113,000 throwaway email domains, from two public lists kept on this site',group:'Accounts',key:'',test:()=>srcPing('/data/mail-0.txt')});
}
