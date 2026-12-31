/* Link inspector, threat reputation and exploited software.
   app.js and more.js hold the inputs (lin, iin, vin), outputs (lout, iout, vout) and empty page headers;
   inspect, lookup and vul are filled in here. menu.js counts .tag.hot in lout, reads .tag words in iout,
   and reads the first child of vout up to " entries". */
const el=(c,...k)=>h('div',{className:c},...k),tx=(t,c,s)=>h(t,{className:c||'',textContent:s});
const live1=n=>{n.setAttribute('aria-live','polite');return n};
const fill=(n,...k)=>n.replaceChildren(...k.flat().filter(x=>x!=null&&x!==false));
const many=(n,s)=>n.toLocaleString('en')+' '+s+(n===1?'':'s');
const out=(s,u)=>{const a=kit.link(s,u);a.className='s-a';return a};

/* ==================== reading a site name ==================== */
/* RFC 3492. Browsers hand back xn-- names and have no built-in way to turn them into letters again. */
function puny(s){
  const o=[],b=s.lastIndexOf('-');let n=128,i=0,bias=72,p=b>0?b+1:0;for(let j=0;j<b;j++)o.push(s.charCodeAt(j));
  while(p<s.length){
    const was=i;let w=1;
    for(let k=36;;k+=36){if(p>=s.length)throw Error('bad');const c=s.charCodeAt(p++),d=c>=97?c-97:c-22;if(d<0||d>35)throw Error('bad');i+=d*w;const t=k<=bias?1:k>=bias+26?26:k-bias;if(d<t)break;w*=36-t}
    const L=o.length+1;let d=was?(i-was)>>1:Math.floor((i-was)/700),k=0;d+=Math.floor(d/L);while(d>455){d=Math.floor(d/35);k+=36}bias=k+Math.floor(36*d/(d+38));
    n+=Math.floor(i/L);i%=L;o.splice(i++,0,n);
  }
  return String.fromCodePoint(...o);
}
const letters=H=>H.split('.').map(l=>{if(!l.startsWith('xn--'))return l;try{return puny(l.slice(4))}catch{return l}}).join('.');
const isIP=H=>/^\d+(\.\d+){3}$/.test(H)||H.startsWith('[');

/* Where the owner's part of a name starts. Not the full public suffix list: common country endings and free hosts. */
const SECOND=/^(com|co|org|net|gov|edu|ac|mil|gob|gouv|nom|or|ne|go|nhs|police|ltd|plc|sch)$/;
const HOSTS=/(^|\.)(github\.io|gitlab\.io|pages\.dev|workers\.dev|web\.app|firebaseapp\.com|netlify\.app|vercel\.app|herokuapp\.com|blogspot\.com|wordpress\.com|weebly\.com|wixsite\.com|webflow\.io|glitch\.me|onrender\.com|fly\.dev|surge\.sh|azurewebsites\.net|blob\.core\.windows\.net|r2\.dev|repl\.co|replit\.app|square\.site|myshopify\.com|duckdns\.org|ngrok\.io|ngrok-free\.app|trycloudflare\.com)$/;
function split(H){
  if(isIP(H))return{sub:'',reg:H,label:H,suf:''};
  const l=H.split('.'),host=H.match(HOSTS)?.[2];
  let k=host?host.split('.').length:l.length>2&&l.at(-1).length===2&&SECOND.test(l.at(-2))?2:1;
  k=Math.min(k,l.length-1);const at=Math.max(0,l.length-k-1);
  return{sub:l.slice(0,at).join('.'),reg:l.slice(at).join('.'),label:l[at],suf:l.slice(at+1).join('.'),host:l.length>k?host:null};
}

const BRAND='paypal apple icloud google gmail youtube microsoft outlook amazon netflix facebook instagram whatsapp telegram linkedin twitter discord steamcommunity steampowered roblox coinbase binance metamask dropbox adobe docusign spotify ebay walmart chase wellsfargo bankofamerica citibank hsbc barclays santander revolut venmo stripe usps ups fedex dhl royalmail dpd irs github openai tiktok snapchat nintendo playstation epicgames booking airbnb zoom yahoo shopify samsung verizon americanexpress capitalone mastercard visa'.split(' ');
const BIG=new Map(Object.entries({steamcommunity:'steamcommunity.com',usps:'usps.com',irs:'irs.gov',zoom:'zoom.us',telegram:'telegram.org',royalmail:'royalmail.com'}));
const real=b=>BIG.get(b)||b+'.com';
const COMMON=new Set('finance discard revolt cloud strip stripes striped cooking looking bookings hooking barclay amazons'.split(' '));   // ordinary words one letter from a brand
const FOLD={а:'a',е:'e',о:'o',р:'p',с:'c',у:'y',х:'x',і:'i',ј:'j',ѕ:'s',ԁ:'d',ԛ:'q',ԝ:'w',һ:'h',ӏ:'l',к:'k',м:'m',т:'t',в:'b',н:'h',ь:'b',г:'r',п:'n',ο:'o',α:'a',ν:'v',ρ:'p',τ:'t',υ:'u',ι:'i',κ:'k',χ:'x',ε:'e',η:'n',ω:'w',ı:'i',ɡ:'g',ɑ:'a',ł:'l',ø:'o',đ:'d',ß:'b',օ:'o',ѵ:'v',ո:'n'};
const fold=s=>[...s.normalize('NFD').replace(/\p{M}/gu,'')].map(c=>FOLD[c]||c).join('');
const swap=s=>{const a=s.replace(/rn/g,'m').replace(/vv/g,'w').replace(/0/g,'o').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t').replace(/8/g,'b');return[a.replace(/1/g,'l'),a.replace(/1/g,'i')]};
/* true when one letter was added, dropped, changed or two neighbours were swapped */
function near(a,b){
  if(a===b||Math.abs(a.length-b.length)>1)return false;let i=0;while(a[i]===b[i])i++;
  const x=a.slice(i),y=b.slice(i);
  return x.slice(1)===y||x===y.slice(1)||x.slice(1)===y.slice(1)||x[0]===y[1]&&x[1]===y[0]&&x.slice(2)===y.slice(2);
}
const SCRIPT=[['Cyrillic',/\p{Script=Cyrillic}/u],['Greek',/\p{Script=Greek}/u],['Armenian',/\p{Script=Armenian}/u],['Latin',/\p{Script=Latin}/u],['Chinese or Japanese',/\p{Script=Han}/u],['Japanese',/[\p{Script=Hiragana}\p{Script=Katakana}]/u],['Arabic',/\p{Script=Arabic}/u],['Hebrew',/\p{Script=Hebrew}/u],['Hangul',/\p{Script=Hangul}/u]];
const scriptOf=c=>SCRIPT.find(s=>s[1].test(c))?.[0]||(/\p{L}/u.test(c)?'another alphabet':'');
const PRESS=/log-?in|sign-?in|verif|secur|account|wallet|gift|updat|bonus|support|billing|unlock|confirm|refund|reward|prize/i;

/* Checks that need only the name. Each finding is [hot, title, why]. */
function nameCheck(H){
  const f=[],add=(hot,t,w)=>f.push([hot,t,w]),uni=letters(H),s=split(H),u=split(uni),lab=u.label;
  if(isIP(H)){
    add(1,'It uses a number instead of a name','Ordinary websites have a name. A bare IP address hides who runs it.');
    if(/^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(H)||/^\[(::1|f[cde])/.test(H))add(1,'It points inside your own network','This address is for a router or device near you, not a website. Links like this can try to change its settings.');
    return{f,uni,s,u};
  }
  const odd=[...lab].filter(c=>c.charCodeAt(0)>127),flat=fold(lab),ascii=/^[a-z0-9-]+$/.test(flat);let look=null;
  if(odd.length){
    const sets=[...new Set([...lab].map(scriptOf).filter(Boolean))],mixed=sets.length>1&&sets.includes('Latin'),names=[...new Set(odd.map(scriptOf))].filter(x=>x&&x!=='Latin').join(' and ');
    if(BRAND.includes(flat)||mixed||names&&ascii&&/^[\x00-\x7f]+$/.test(u.suf)){look=flat;add(1,'It uses lookalike letters',BRAND.includes(flat)?'It reads as “'+flat+'”, but it is a different name with '+(names?names+' letters':'accented letters')+' in it. The real one is '+real(flat)+'.':'It mixes in '+(names||'accented')+' letters that look like ordinary ones'+(ascii?', so it can be read as “'+flat+'”.':'.'))}
    else add(0,names?'The name is written in '+names+' letters':'The name has accented letters','Normal for sites in that language. If you expected a plain English name, stop here.');
  }else if(/(^|\.)xn--/.test(H))add(0,'Part of the name uses international letters','They are in a part that the site owner picks, or in the ending. Written out it is '+uni+'.');
  let done=!!look;
  if(!done&&!BRAND.includes(lab)){
    const parts=[lab,...lab.split('-')],hit=parts.flatMap(p=>swap(p).map(x=>[p,x])).find(([p,x])=>p!==x&&BRAND.includes(x));
    if(hit){done=true;look=hit[1];add(1,'It swaps characters to copy a known name','“'+hit[0]+'” is made to look like “'+hit[1]+'”. The real one is '+real(hit[1])+'.')}
    const b=!done&&!COMMON.has(lab)&&BRAND.find(b=>b.length>5&&near(lab,b));
    if(b){done=true;add(1,'It is one letter away from a known name','“'+lab+'” is very close to “'+b+'”. The real one is '+real(b)+'.')}
    const t=!done&&lab.includes('-')&&BRAND.find(b=>lab.split('-').includes(b));
    if(t){done=true;add(PRESS.test(lab)?1:0,'It borrows a known name','The name has “'+t+'” in it, but it is not '+real(t)+'. Anyone can register a name like this.')}
  }else if(!done&&!/^(com|org|net|gov|us|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(u.suf)&&H!==real(lab))add(0,'Known name, unusual ending','The usual address is '+real(lab)+', and this one ends in .'+u.suf+'. It may belong to someone else.');
  const subs=u.sub.split('.').filter(Boolean),bi=subs.findIndex(x=>BRAND.includes(swap(fold(x))[0]));
  if(bi>=0&&!BRAND.includes(lab)){const b=swap(fold(subs[bi]))[0],full=/^(com|org|net|gov)$/.test(subs[bi+1]||'')||bi===subs.length-1&&/^(com|org|net)-/.test(lab);add(full?1:0,'“'+b+'” is only a label at the front','Whoever owns '+u.reg+' can put any words before their name. This does not go to '+real(b)+'.')}
  if(subs.length>=4)add(1,'It has a long chain of names at the front','Long chains push the real site out of view on a phone.');
  if(PRESS.test(lab)&&!f.some(x=>x[0]))add(1,'The name uses a pressure word','Names with words like login, verify or refund are common in phishing.');
  if(s.host)add(0,'It is a page on a shared host','Anyone can put a page on '+s.host+' for free, so the well-known ending says nothing about who made it.');
  if(/^(zip|mov)$/.test(u.suf))add(0,'The ending looks like a file type','.'+u.suf+' is a real website ending. This opens a site, not a file.');
  return{f,uni,s,u,look};
}

/* ==================== link inspector ==================== */
const SHORT=/^(www\.)?(bit\.ly|bitly\.com|tinyurl\.com|t\.co|goo\.gl|is\.gd|v\.gd|ow\.ly|cutt\.ly|rb\.gy|shorturl\.at|buff\.ly|t\.ly|tiny\.cc|rebrand\.ly|s\.id|lnkd\.in|amzn\.to|soo\.gd|qrco\.de|bl\.ink|shorte\.st|adf\.ly|t\.me)$/;
const RUNS=/\.(exe|apk|scr|msi|bat|cmd|com|dmg|pkg|iso|img|js|jse|vbs|ps1|jar|hta|lnk|xpi|deb|docm|xlsm)$/i;
const TRACK=/^(utm_|mtm_|matomo_|pk_|hsa_|_hs|vero_|oly_|mc_)|^(fbclid|gclid|gclsrc|dclid|gbraid|wbraid|msclkid|ttclid|twclid|yclid|igsh|igshid|li_fat_id|mkt_tok|_ga|_gl|epik|ref_src|ref_url|rdt_cid|srsltid|scid|sc_cid|cmpid|_openstat|wickedid|s_kwcid)$/i;
const PRIVATE=/^(token|access_token|id_token|refresh_token|sid|session|sessionid|auth|apikey|api_key|key|code|otp|password|passwd|pwd|sig|signature)$/i;
const isTrack=(k,H)=>TRACK.test(k)||k==='si'&&/(^|\.)(youtube\.com|youtu\.be|spotify\.com)$/.test(H);
const unesc=s=>{for(let i=0;i<4;i++){try{const d=decodeURIComponent(s);if(d===s)break;s=d}catch{break}}return s};
const webish=s=>{s=unesc(s).trim();if(/^\/\/[^/]/.test(s))s='https:'+s;const m=s.match(/^https?:\/*[^\s]+/i);if(!m)return null;try{const u=new URL(m[0]);return u.hostname.includes('.')||isIP(u.hostname)?u.href:null}catch{return null}};
/* An address carried inside another one: in a tag, after #, in the path, or packed as Base64 */
function carried(u){
  const m=u.pathname.match(/\/v3\/__(.+?)__;/);if(m&&/urldefense/.test(u.hostname)){const w=webish(m[1]);if(w)return w}
  for(const[k,v]of u.searchParams){
    if(/urldefense/.test(u.hostname)&&k==='u'){const w=webish(v.replace(/_/g,'/').replace(/-/g,'%'));if(w)return w}
    let w=webish(v);if(w)return w;
    if(/^[\w+/=-]{16,}$/.test(v))try{w=webish(atob(v.replace(/-/g,'+').replace(/_/g,'/')));if(w)return w}catch{}
  }
  const p=unesc(u.pathname+u.search).match(/\/(https?:\/{1,2}[^\s]+)/i);return(p&&webish(p[1]))||webish(u.hash.slice(1));
}
const tidy=u=>{
  const drop=[],q=u.search.slice(1).split('&').filter(Boolean).filter(p=>{const k=unesc(p.split('=')[0]);if(isTrack(k,u.hostname)){drop.push(k);return false}return true});
  const c=new URL(u.href);c.username=c.password='';c.search=q.length?'?'+q.join('&'):'';
  if(/(^|\.)amazon\./.test(c.hostname)&&/\/ref=/.test(c.pathname)){c.pathname=c.pathname.replace(/\/ref=.*$/,'');drop.push('ref')}
  return{href:c.href,drop};
};
/* Finds links in pasted text and undoes the hxxp and [.] spelling used in warnings */
const pull=t=>{
  t=t.trim().replace(/^<|>$/g,'').replace(/\bhxxp/gi,'http').replace(/\[\.\]|\(\.\)|\[dot\]/gi,'.').replace(/\[:\]/g,':');
  if(!/\s/.test(t))return t?[t]:[];
  const l=t.match(/\bhttps?:\/\/[^\s<>"]+/gi)||t.match(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"]*)?/gi)||[];
  return[...new Set(l.map(x=>x.replace(/[.,;:!?)\]'’”]+$/,'')))].slice(0,12);
};
const SCHEME={javascript:'It runs code instead of opening a page. Never paste it into the address bar.',vbscript:'It runs code instead of opening a page.',data:'The whole page is packed inside the link itself. Scammers use this to show a fake sign-in form with no website behind it.',file:'It points to a file on a computer, not to a website.',blob:'It points to something already held in a browser tab.',intent:'It opens an app on an Android phone.',mailto:'It starts an email.',tel:'It starts a phone call. Some numbers cost a lot to ring.',sms:'It starts a text message. Some numbers cost a lot to text.',smsto:'It starts a text message.'};

function study(raw){
  const has=/^[a-z][a-z0-9+.-]*:\/\//i.test(raw);let u;
  try{u=new URL(has?raw:'https://'+raw)}catch{return null}
  if(!/^https?:$/.test(u.protocol)||!u.hostname||!u.hostname.includes('.')&&!isIP(u.hostname)&&u.hostname!=='localhost')return null;
  const H=u.hostname.replace(/\.$/,''),n=nameCheck(H),f=[],F=(c,hot,t,w)=>c&&f.push([hot,t,w]);
  const site=n.u.reg,rawHost=raw.replace(/^[a-z][a-z0-9+.-]*:\/\//i,'').split(/[/?#\\]/)[0].split('@').pop().replace(/:\d*$/,'');
  F(u.username||u.password,1,'It hides the real site behind an @ sign','Browsers ignore everything before the @. “'+unesc(u.username).slice(0,60)+'” is a decoy. The link goes to '+site+'.');
  F(/\\/.test(raw),1,'It has a backslash in it','Browsers read \\ as /, which can hide where the site name ends.');
  F(/[\u200b-\u200f\u2060\u00ad\u202a-\u202e\u2066-\u2069]/.test(raw),1,'It has invisible characters','They can hide or reorder what you see. The browser ignores or changes them.');
  F(/[\u2044\u2215\u29f8\uff0f\u3002\uff0e]/.test(raw),1,'It uses fake slashes or dots','Symbols that look like / or . make one long name look like a normal address.');
  F(isIP(H)&&H[0]!=='['&&rawHost!==H,1,'The number is disguised','It is written as “'+rawHost.slice(0,40)+'”, which browsers turn into '+H+'.');
  F(!isIP(H)&&/%[0-9a-f]{2}/i.test(rawHost),1,'The site name is scrambled','Part of the name is written in % codes to make it hard to read.');
  f.push(...n.f);
  F(SHORT.test(H),1,'It is a short link','The real destination is hidden until you open it. Ask the sender for the full link.');
  F(has&&u.protocol==='http:',1,'The connection is not encrypted','It starts with http, so others on the same network can read or change the page.');
  F(u.port&&!/^(80|443)$/.test(u.port),1,'It uses an unusual door, port '+u.port,'Ordinary websites do not put a number after the name.');
  const next=carried(u),hop=next&&new URL(next).hostname,away=hop&&split(letters(hop)).reg!==site;
  F(next,away?1:0,away?'It forwards to another site':'It carries another address on the same site',away?'You would end up at '+split(letters(hop)).reg+', not '+site+'.':'Common after signing in. It stays on '+site+'.');
  const file=unesc(u.pathname).split('/').pop();
  F(/\.(pdf|docx?|xlsx?|jpe?g|png|txt|mp4)\.[a-z0-9]{2,4}$/i.test(file)&&RUNS.test(file),1,'The file pretends to be a document','“'+file.slice(-60)+'” ends in .'+file.split('.').pop()+', which is a program.');
  F(RUNS.test(file)&&!/\.(js|com|img)$/i.test(file)&&!f.some(x=>x[1].startsWith('The file')),1,'It downloads something that can run','A .'+file.split('.').pop()+' file can take control of your device. Only open it if you went looking for it.');
  if(away){let e=next;for(let i=0,x;i<4&&(x=carried(new URL(e)));i++)e=x;
    const w=new URL(e),g=unesc(w.pathname).split('/').pop();
    for(const[hot,t,y]of nameCheck(w.hostname).f)F(hot,1,'Final address: '+t[0].toLowerCase()+t.slice(1),y);
    F(RUNS.test(g)&&!/\.(js|com|img)$/i.test(g),1,'It ends at a file that can run','“'+g.slice(-60)+'” is a program, not a page or document. It can take control of your device.')}
  const P=[...u.searchParams];
  F(P.some(([k,v])=>PRIVATE.test(k)&&v.length>5),0,'It may carry a private code','Something in the link looks like a sign-in or access code. Do not post it in public.');
  F(P.some(([,v])=>/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v))||/[\w.+-]+@[\w-]+\.[a-z]{2,}$/i.test(unesc(u.hash)),0,'It has an email address inside','Phishing links do this to fill in your address on a fake sign-in form, and to see who clicked.');
  F(u.href.length>400,0,'It is very long','It has '+u.href.length.toLocaleString('en')+' characters. Long links are often used to bury the real site.');
  f.sort((a,b)=>b[0]-a[0]);
  return{raw,u,H,n,f,has,next,away,site,hot:f.filter(x=>x[0]).length,clean:tidy(u)};
}

/* The link as labelled blocks. Tap one to read what it does. */
function taken(r){
  const{u,n,has}=r,say=live1(tx('p','s-say','')),box=el('s-link'),l=[];
  const cut=(s,m)=>s.length>m?s.slice(0,m-1)+'…':s,put=(text,label,why,c='')=>l.push([text,label,why,c]);
  if(has)put(u.protocol+'//',u.protocol==='https:'?'Encrypted':'Not encrypted',u.protocol==='https:'?'The connection is private. That says nothing about who runs the site: scam sites have this too.':'Others on the same network can read or change what you see.');
  if(u.username||u.password)put(unesc(u.username)+(u.password?':'+unesc(u.password):'')+'@','Decoy text','Ignored by the browser. It is there to make you think it is the site.','no');
  if(n.u.sub)put(n.u.sub+'.','Label the owner picked','The owner of '+n.u.reg+' can write anything here, including the name of another company.');
  put(n.u.reg,isIP(r.H)?'The real address':'The real site',isIP(r.H)?'This number is the machine that answers.':'This part decides who you are dealing with. It has to be bought and registered'+(n.s.host?', except that here '+n.s.host+' hands them out for free':'')+'.','me');
  if(u.port)put(':'+u.port,'Port','Which door on the server to knock on. Normal links leave it out.');
  if(u.pathname!=='/')put(unesc(u.pathname),RUNS.test(u.pathname)?'File to download':'Page on that site','Where on the site it leads. The site can name its pages anything.');
  if(u.search)put(unesc(u.search),many([...u.searchParams].length,'detail')+' sent along','Extra information handed to the site when the page opens. Each one is listed below.');
  if(u.hash)put(unesc(u.hash),'Spot on the page','Stays in the browser, but the page itself can read it.');
  const show=i=>{[...box.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));say.replaceChildren(tx('b','',l[i][1]+'. '),l[i][2])};
  l.forEach(([t,s,,c],i)=>{const b=h('button',{type:'button',className:'s-seg '+c,onclick:()=>show(i)},tx('code','',cut(t,150)),tx('span','',s));box.append(b)});
  show(l.findIndex(x=>x[3]==='me'));
  return el('s-apart',box,say);
}
const tiles=n=>el('s-tiles',[...n.u.label].map(c=>{const o=c.charCodeAt(0)>127;return el(o?'odd':'',tx('b','',c),o&&tx('span','',(s=>s==='Latin'?'Accented':s||'Symbol')(scriptOf(c))))}));
const found=([hot,t,w])=>el('s-find',h('span',{className:'tag'+(hot?' hot':''),textContent:hot?'Warning':'Worth knowing'}),h('div',{},tx('strong','',t),tx('p','',w)));

const lerr=live1(el('s-err')),lnote=el('s-many');
inspect=function(keep){
  const list=pull(lin.value),raw=list[0]||'';lerr.replaceChildren();
  if(keep!==true)lnote.replaceChildren();
  if(keep!==true&&list.length>1)lnote.replaceChildren(tx('p','dim','Found '+list.length+' links in that text. Showing the first.'),el('chips',list.map(x=>btn(x.replace(/^https?:\/\//i,'').slice(0,38),()=>{lin.value=x;inspect(true)},'chip'))));
  const sc=raw.match(/^([a-z]+):/i)?.[1].toLowerCase(),special=Object.hasOwn(SCHEME,sc||'')&&sc,r=!special&&study(raw);
  if(!r&&!special){lout.replaceChildren();lerr.replaceChildren(kit.note(raw?'That is not a web link. Paste the whole address, such as https://example.com/page.':'Paste a link first.','bad'));return}
  V.link.em?.play();
  if(special){const bad=!/^(mailto|tel|sms|smsto)$/.test(special);
    lout.replaceChildren(tx('h2','s-verdict','This does not open a website'),el('k-card',found([bad,'It is a “'+special+':” link',SCHEME[special]]),tx('pre','s-raw',raw.slice(0,600))));return}
  const{n,f,hot,u,clean}=r,note=f.length-hot;
  const chain=[];for(let x=r.next,i=0;x&&i<5;i++){const v=new URL(x);chain.push([x,split(letters(v.hostname))]);x=carried(v)}
  const P=[...u.searchParams],end=chain.length&&r.away?tidy(new URL(chain.at(-1)[0])):null;
  fill(lout,
    h('h2',{className:'s-verdict'},hot?many(hot,'warning')+'. ':'No tricks found in the link. ',h('span',{textContent:hot?'Do not sign in, pay or download anything through it.':'That does not prove the site is safe.'})),
    h('section',{className:'k-card'},taken(r),n.look&&n.uni!==r.H&&el('s-look',tx('p','','The name letter by letter. Filled letters are not the ones they look like.'),tiles(n),h('p',{className:'dim'},'Browsers store it as ',tx('code','',n.s.reg)))),
    chain.length>0&&h('section',{className:'k-card'},tx('h2','',r.away?'Where it sends you':'Address carried inside'),h('ol',{className:'s-chain'},h('li',{},tx('strong','',n.u.reg),tx('span','','This link')),chain.map(([x,s])=>h('li',{},tx('strong','',s.reg),tx('span','',x.length>140?x.slice(0,139)+'…':x),btn('Inspect this one',()=>{lin.value=x;inspect();V.link.el.scrollTop=0}))))),
    el('s-two',
      h('div',{},h('section',{className:'k-card'},tx('h2','',f.length?'What stands out':'What was checked'),f.length?f.map(found):tx('p','dim','Lookalike letters, copied brand names, hidden text before an @, forwarding, short links, odd ports, raw IP addresses and risky files. None of them turned up.'),!hot&&note>0&&tx('p','dim s-end','None of these is a trick by itself.')),
        P.length>0&&h('section',{className:'k-card'},tx('h2','','Details sent along'),kit.table(['Name','Value','What it is'],P.slice(0,40).map(([k,v])=>{const w=webish(v);v=unesc(v);return[tx('code','',k),tx('code','',v.length>160?v.slice(0,159)+'…':v||'empty'),isTrack(k,r.H)?'Tracking':w?'Another address':PRIVATE.test(k)?'May be private':'Page setting']})))),
      h('section',{className:'k-card'},tx('h2','','Clean copy'),tx('p','dim',clean.drop.length?'Took out '+many(clean.drop.length,'tracking tag')+': '+[...new Set(clean.drop)].join(', ')+'. The page should open the same without '+(clean.drop.length===1?'it':'them')+'.':'No known tracking tags in this link, so there was little to clean.'),tx('pre','s-raw',clean.href),
        el('k-bar',copyBtn('Copy clean link',clean.href,!hot)),
        end&&h('div',{className:'s-skip'},tx('h3','','Final address, without the middleman'),tx('pre','s-raw',end.href),copyBtn('Copy final address',end.href)),
        hot>0&&tx('p','dim s-end','Cleaning takes out tracking. It does not make a bad link safe.'))),
    el('k-bar s-act',btn('Trace '+(n.s.reg.length>28?'this site':n.s.reg),()=>{gin.value=r.H;trace(r.H)}),btn('Check its reputation',()=>{iin.value=r.H.replace(/^\[|\]$/g,'');go('intel');lookup()})));
};
const copyBtn=(s,v,pri)=>btn(s,()=>navigator.clipboard?.writeText(v).then(()=>toast('Copied'),()=>toast('Select the text to copy it'))??toast('Select the text to copy it'),pri?'pri':'');
const LEG=[['A copied brand name','https://paypal.com.account-check.example/login'],['Lookalike letters','https://раураl.example/'],['The @ trick','http://www.google.com@198.51.100.7:8443/'],['A hidden redirect','https://www.google.com/url?q=https%3A%2F%2Fprize.example%2Finvoice.pdf.exe&sa=D'],['Tracking tags','https://news.example/story?id=42&utm_source=mail&utm_campaign=june&fbclid=abc123']];
lin.placeholder='Paste a link, or a whole message with links in it';lin.rows=2;lin.spellcheck=false;lin.setAttribute('autocorrect','off');
lin.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();inspect()}};
V.link.el.firstChild.append(
  h('form',{className:'s-form',onsubmit:e=>{e.preventDefault();inspect()}},lin,el('k-bar',h('button',{type:'submit',className:'pri',textContent:'Inspect link'}),navigator.clipboard?.readText&&btn('Paste',async()=>{try{lin.value=await navigator.clipboard.readText();inspect()}catch{lin.focus();toast('Your browser blocked that. Paste into the box instead.')}}),tx('span','dim','The link is never opened or sent anywhere.'))),
  el('chips s-eg',tx('span','','Try'),LEG.map(([t,v])=>btn(t,()=>{lin.value=v;inspect()},'chip'))),lerr,lnote,live1(lout));

/* ==================== threat reputation ==================== */
const DB={'Safety filters':['Two public filters that refuse to open known malware and phishing sites. No key needed.',2],VirusTotal:['Asks about 90 security scanners whether a website or IP address is bad.',90],AbuseIPDB:['Reports of attacks and spam sent from an IP address. It does not cover website names.',100]};
const HAND=(t,v)=>[t==='ip'?['VirusTotal','https://www.virustotal.com/gui/ip-address/'+encodeURIComponent(v)]:['VirusTotal','https://www.virustotal.com/gui/domain/'+encodeURIComponent(v)],t==='ip'?['AbuseIPDB','https://www.abuseipdb.com/check/'+encodeURIComponent(v)]:['Google Safe Browsing','https://transparencyreport.google.com/safe-browsing/search?url='+encodeURIComponent(v)]];
const WORD={off:'Key needed',bad:'Flagged',ok:'Not flagged',err:'No answer'};
/* one dot per scanner, or per point of a 100 point score; filled dots are the ones that flagged it */
function dial(r){
  const m=r.text?.match(/^(\d+) of (\d+)/),p=r.text?.match(/^(\d+)%/),on=m?+m[1]:p?+p[1]:0,all=m?Math.min(200,+m[2]):p?100:DB[r.name]?.[1]||90,know=m||p;
  const g=el('s-dial'+(know?'':' none'),Array.from({length:all},(_,i)=>h('i',{className:know&&i<on?'on':''})));g.ariaHidden='true';
  return el('s-dialbox',know&&tx('b','s-num',m?m[1]:p[1]+'%'),g);
}
const dbCard=(r,plain)=>h('section',{className:'k-card s-db'},el('s-dbh',tx('h2','',r.name),plain?tx('span','s-state',plain):h('span',{className:'tag'+(r.state==='bad'?' hot':''),textContent:WORD[r.state]||'No answer'})),dial(r),
  tx('p','',r.state==='off'?plain?DB[r.name]?.[0]||'':'Not asked, because no key is set up for it yet.':r.state==='err'?'It is set up, but did not answer this time. Try again in a minute.':(r.text||'').replace(/^(\d+)%/,'$1%')+'.'),r.state==='off'&&!plain&&tx('p','dim',DB[r.name]?.[0]||''));
const owner=()=>{const d=kit.more('For whoever runs this site: how to switch it on',h('ol',{className:'s-steps'},
  h('li',{},'Make a free account at ',out('VirusTotal','https://www.virustotal.com/'),' and ',out('AbuseIPDB','https://www.abuseipdb.com/'),', then copy the API key from each.'),
  h('li',{},'In the Cloudflare dashboard open this Pages project, then Settings, then Variables and secrets.'),
  h('li',{},'Add them as secrets named ',tx('code','','VIRUSTOTAL_KEY'),' and ',tx('code','','ABUSEIPDB_KEY'),', then deploy again.')),
  tx('p','dim','The keys stay on the server and are never sent to a visitor. One key is enough to start. Check each service’s terms before charging for access: free keys are limited, and VirusTotal’s is not for commercial use.'));return d};
let ion=null,iseq=0;const ist=live1(el('s-ist'));
const freeWays=(t,v,off)=>h('section',{className:'k-card'},tx('h2','',off?'What works without a key':'Look closer'),el('s-ways',
  (t==='ip'?[['Trace it','See who runs this address and what it is linked to.',()=>{trace(v)}]]:
  [['Risk report','Domain age, email protection and website settings.',()=>{go('report');ACT.report.run(v).catch(e=>toast(e.message))}],['Automatic scan','Runs a set of checks and lists what stands out.',()=>{go('scan');ACT.scan.run(v).catch(e=>toast(e.message))}],['Trace it','Map the servers, mail and names linked to it.',()=>{trace(v)}]]).map(([a,b,f])=>h('button',{type:'button',className:'s-way',onclick:f},tx('b','',a),tx('span','',b)))),
  h('p',{className:'dim s-end'},'You can also look it up by hand, in a new tab: ',...HAND(t,v).flatMap(([a,b],i)=>[i?' or ':'',out(a,b)]),'. That site will see what you look up.'));
function standby(){
  const rows=ion||[{name:'VirusTotal',state:'off'},{name:'AbuseIPDB',state:'off'}],off=ion&&ion.every(r=>r.state==='off'),any=ion&&!off;
  fill(ist,
    h('h2',{className:'s-verdict'},!ion?'Two databases, one search. ':off?'Not switched on yet. ':'Ready. ',tx('span','',off?'The two big databases need a free account key, and none is set. A search still asks two public safety filters about a website, but not about an IP address.':any?'Enter a website or IP address above.':'Enter a website or IP address above.')),
    el('k-grid',rows.map(r=>dbCard({name:r.name,state:'off'},!ion?'Not checked':r.state==='off'?'No key set':'Connected'))),
    off&&el('k-note',tx('p','','You can still search. You will get a check of the name itself, plus shortcuts to the tools here that need no key.')),
    off&&owner());
}
/* 192.0.2.1 is a reserved example address. Once keys exist the answer is remembered for a day, so visits do not use up their free limit. */
V.intel.show=async()=>{
  if(ion)return;const s=store.get('intelOn',null);if(s&&Date.now()-s.t<864e5){ion=s.l;return standby()}
  standby();try{const d=await getJSON('/api/intel?type=ip&q=192.0.2.1');ion=d.results.map(r=>({name:r.name,state:r.state==='off'?'off':'on'}));if(ion.some(r=>r.state==='on'))store.set('intelOn',{t:Date.now(),l:ion})}catch{}standby();
};
lookup=async function(){
  const t=parse(iin.value);if(!t){iout.replaceChildren(iin.value.trim()?kit.note('That is not a website or IP address. Try example.com or 8.8.8.8.','bad'):kit.note('Enter a website or IP address first.','bad'));return}
  const me=++iseq;ist.hidden=true;iout.replaceChildren(kit.wait('Asking about '+t.v));toolBusy('intel',1);
  /* Website check already asks two filters that need no key, so use that answer here too */
  const[a,b]=await Promise.all([getJSON(`/api/intel?type=${t.type}&q=${encodeURIComponent(t.v)}`).catch(()=>null),t.type==='domain'?getJSON('/api/t/webcheck?part=domain&host='+encodeURIComponent(t.v)).catch(()=>null):null]);
  const c=b?.checks?.find(c=>c.id==='blocklists'),res=a||c?[...(c&&/^(ok|warn|bad)$/.test(c.state)?[{name:'Safety filters',state:c.state==='ok'?'ok':'bad',text:c.why.replace(/\.$/,'')}]:[]),...(a?.results||[])]:null;
  if(me!==iseq)return;toolBusy('intel',0);
  if(!res){iout.replaceChildren(kit.note('The reputation service did not answer, so '+t.v+' was not checked. Try again in a minute.','bad'),el('k-bar',btn('Try again',()=>lookup(),'pri')),freeWays(t.type,t.v));return}
  const has=s=>res.some(r=>r.state===s),off=res.every(r=>r.state==='off'),bad=has('bad'),ok=has('ok');
  const host=t.v.includes(':')?'['+t.v+']':t.v,n=t.type==='domain'?nameCheck(host).f:null,part=res.some(r=>r.state==='off'||r.state==='err');
  fill(iout,
    h('h2',{className:'s-verdict'},t.v+(bad?' has been flagged. ':ok?' has not been flagged. ':' was not checked. '),tx('span','',bad?'Stay away from it unless you know why it is listed.':ok?'New scam sites take days to be listed, so this is not proof that it is safe.'+(part?' Not every database answered.':''):off?'No database here has a key yet, so nobody was asked. This is not a clean result.':'No database gave an answer. This is not a clean result.')),
    el('k-grid',res.map(r=>dbCard(r))),
    n&&h('section',{className:'k-card'},tx('h2','','The name itself'),n.length?n.map(([hot,a,b])=>el('s-find',tx('span','s-state'+(hot?' hot':''),hot?'Warning':'Worth knowing'),h('div',{},tx('strong','',a),tx('p','',b)))):tx('p','dim','Checked on your device for lookalike letters, copied brand names and pressure words. Nothing stood out.')),
    freeWays(t.type,t.v,off),off&&owner());
};
iin.placeholder='example.com or 8.8.8.8';iin.autocomplete='off';iin.spellcheck=false;iin.onkeydown=null;
V.intel.el.firstChild.append(h('form',{className:'tool-form',onsubmit:e=>{e.preventDefault();lookup()}},iin,h('button',{type:'submit',className:'pri',textContent:'Check'})),
  el('chips s-eg',tx('span','','Try'),['example.com','8.8.8.8','paypa1-login.com'].map(x=>btn(x,()=>{iin.value=x;lookup()},'chip'))),live1(iout),ist);

/* ==================== exploited software ==================== */
const MON='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),LONG='January February March April May June July August September October November December'.split(' ');
const day=s=>+s.slice(8)+' '+MON[s.slice(5,7)-1]+' '+s.slice(0,4),month=(s,l)=>(l?LONG:MON)[s.slice(5)-1]+' '+s.slice(0,4);
const title=v=>v.product.toLowerCase().startsWith(v.vendorProject.toLowerCase())?v.product:v.vendorProject+' '+v.product;
const known=v=>v.knownRansomwareCampaignUse==='Known';
let kp=null,info=null,range='auto',slot='',ransom=false,shown=20,lastQ='',years=[];
const load=()=>kp||=getJSON('/api/feed?src=kev').then(d=>{
  const l=d.vulnerabilities.slice().sort((a,b)=>b.dateAdded.localeCompare(a.dateAdded));
  for(const v of l)v._s=(v.vendorProject+' '+v.product+' '+v.cveID+' '+v.vulnerabilityName+' '+v.shortDescription).toLowerCase();
  info=d;KEV=l;years=[...new Set(l.map(v=>v.dateAdded.slice(0,4)))];
}).finally(()=>kp=null);
const now=()=>{const d=new Date;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const due=v=>{
  if(!v.dueDate)return'No date published';
  const n=Math.round((Date.parse(v.dueDate)-Date.parse(now()))/864e5);return'Fix by '+day(v.dueDate)+(n<0?', now passed':n===0?', today':n<61?', '+many(n,'day')+' left':'');
};
/* rows of the dot chart, newest first: months of the last year or of one year, or whole years */
function slots(r){
  if(r==='all')return years.map(y=>[y,y]);
  let[y,m]=(r==='12'?now().slice(0,7):r===now().slice(0,4)?now().slice(0,7):r+'-12').split('-').map(Number);const o=[];
  for(let i=0;i<12&&(r==='12'||m>0);i++){if(m<1){m=12;y--}const k=y+'-'+String(m).padStart(2,'0');if(k<'2021-11')break;o.push([k,month(k)]);m--}
  return o;
}
function chart(l){
  const r=range==='auto'?lastQ?'all':'12':range,S=slots(r),by=new Map(S.map(s=>[s[0],[]]));
  for(const v of l)by.get(v.dateAdded.slice(0,r==='all'?4:7))?.push(v);
  const pickR=(k,s)=>{const b=btn(s,()=>{range=k;slot='';shown=20;draw('r'+k)},'chip');b.dataset.k='r'+k;b.setAttribute('aria-pressed',r===k);return b};
  return h('section',{className:'k-card s-time'},el('s-th',tx('h2','','When they were added'),el('chips',pickR('12','Last 12 months'),pickR('all','All years'),...years.map(y=>pickR(y,y)))),
    h('p',{className:'s-key'},h('span',{},'One dot is one flaw'),h('span',{},h('i',{className:'on'}),'Known use in ransomware'),h('span',{},h('i'),'No known use in ransomware')),
    el('s-rows',S.map(([k,s])=>{
      const a=by.get(k),x=a.filter(known).length,b=h('button',{type:'button',className:'s-row',disabled:!a.length,onclick:()=>{slot=slot===k?'':k;shown=20;draw('s'+k)}},tx('span','s-when',s),h('span',{className:'s-dots'},Array.from({length:a.length},(_,i)=>h('i',{className:i<x?'on':''}))),tx('span','s-n',a.length.toLocaleString('en')));
      b.dataset.k='s'+k;b.setAttribute('aria-pressed',slot===k);b.ariaLabel=s+' '+many(a.length,'flaw')+' added, '+x+' with known use in ransomware. Show only these.';return b})),
    r!=='all'&&!S.some(s=>by.get(s[0]).length)&&tx('p','dim','Nothing that matches was added in this period. Try all years.'));
}
const urls=s=>[...new Set((s||'').match(/https?:\/\/[^\s;,)]+/g)||[])];
function flaw(v){
  const x=h('details',{className:'s-flaw'},h('summary',{},h('div',{},tx('strong','',title(v)),tx('span','',v.vulnerabilityName.replace(/ Vulnerability$/,'').replace(title(v)+' ','')),tx('small','',due(v))),known(v)&&h('span',{className:'tag hot',textContent:'Ransomware'})));
  x.ontoggle=()=>{
    if(!x.open||x.children.length>1)return;
    const L=urls(v.notes).filter(u=>!/nvd\.nist\.gov/.test(u)).slice(0,6),seen={};
    x.append(el('s-body',tx('p','',v.shortDescription),tx('h3','','What CISA says to do'),tx('p','',v.requiredAction),
      kit.kv([['Flaw number',tx('code','',v.cveID)],['Added',day(v.dateAdded)],['Fix-by date',v.dueDate&&day(v.dueDate)],['Used in ransomware',v.knownRansomwareCampaignUse],['Forensic triage',v.forensicTriage],['Weakness type',(v.cwes||[]).join(', ')]]),
      h('p',{className:'s-links'},out('Entry on CISA','https://www.cisa.gov/known-exploited-vulnerabilities-catalog?search_api_fulltext='+encodeURIComponent(v.cveID)),out('Details on NVD','https://nvd.nist.gov/vuln/detail/'+encodeURIComponent(v.cveID)),...L.map(u=>{let s='Link';try{s=new URL(u).hostname.replace(/^www\./,'')}catch{}seen[s]=(seen[s]||0)+1;return out(s+(seen[s]>1?' '+seen[s]:''),u)}))));
  };
  return x;
}
const vbar=el('chips s-eg',tx('span','','Try'),['Microsoft Exchange','Chrome','iOS','Fortinet','WordPress','Cisco'].map(x=>btn(x,()=>{vin.value=x;vul()},'chip')));
function draw(focus){
  const l=lastQ?KEV.filter(v=>terms(lastQ).every(t=>t.test(v._s))):KEV,m=l.filter(v=>(!ransom||known(v))&&v.dateAdded.startsWith(slot)),total=KEV.length.toLocaleString('en');
  const rb=btn('Ransomware only',()=>{ransom=!ransom;shown=20;draw('ransom')},'chip');rb.dataset.k='ransom';rb.setAttribute('aria-pressed',ransom);
  const cl=slot&&btn('Show every date',()=>{slot='';shown=20;draw('ransom')},'chip'),days=[];
  for(const v of m.slice(0,shown)){if(days.at(-1)?.[0]!==v.dateAdded)days.push([v.dateAdded,[]]);days.at(-1)[1].push(v)}
  const since=new Date(Date.now()-30*864e5).toISOString().slice(0,10),fresh=l.filter(v=>v.dateAdded>=since).length;
  vout.replaceChildren(
    h('p',{className:'s-count'},tx('b','',l.length.toLocaleString('en')),lastQ?' of '+total+' entries match “'+lastQ+'”. ':' entries on the list. ',tx('span','',l.length?many(fresh,'entry').replace('entrys','entries')+' added in the last 30 days, '+l.filter(known).length.toLocaleString('en')+' with known use in ransomware.':'')),
    ...(l.length?[chart(ransom?l.filter(known):l),
    h('section',{className:'s-list'},el('s-lh',tx('h2','',slot?'Added in '+(slot.length>4?month(slot,1):slot):'Newest first'),el('chips',rb,cl)),
      tx('p','dim','Fix-by dates are the deadlines CISA sets for US government offices. They are a good target for anyone else.'),
      m.length?days.map(([d,v])=>el('s-day',tx('h3','',day(d)),h('div',{},v.map(flaw)))):tx('p','','Nothing here matches. Turn off a filter to see more.'),
      m.length>shown&&btn('Show '+Math.min(20,m.length-shown)+' more of '+(m.length-shown).toLocaleString('en'),()=>{const at=shown;shown+=20;draw();vout.querySelectorAll('.s-flaw summary')[at]?.focus({preventScroll:true})}))]
    :[kit.note('Nothing on the list matches. That means CISA has not listed it as attacked, not that it has no flaws. Try the maker’s name or one word of the product.')]),
    h('p',{className:'dim s-src'},'Source: ',out('CISA Known Exploited Vulnerabilities catalog','https://www.cisa.gov/known-exploited-vulnerabilities-catalog'),info?.dateReleased?', published '+day(info.dateReleased.slice(0,10))+'.':'.'));
  if(focus)vout.querySelector('[data-k="'+focus+'"]')?.focus({preventScroll:true});
}
/* match from the start of a word, so that iOS does not find "various" */
const terms=q=>q.toLowerCase().split(/\s+/).filter(Boolean).map(t=>new RegExp('(^|[^a-z0-9])'+t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
vul=async function(){
  if(!KEV){
    vout.replaceChildren(kit.wait('Getting the list from CISA'));toolBusy('vulns',1);
    try{await load()}catch{vout.replaceChildren(kit.note('The CISA list did not answer. Try again in a minute.','bad'),el('k-bar s-act',btn('Try again',()=>vul(),'pri')));return}finally{toolBusy('vulns',0)}
  }
  const q=vin.value.trim().replace(/\s+/g,' ');if(q!==lastQ){lastQ=q;slot='';range='auto';shown=20}
  draw();
};
let vt;vin.oninput=()=>{clearTimeout(vt);vt=setTimeout(vul,KEV?120:0)};vin.placeholder='Search software, a maker or a flaw number';vin.ariaLabel='Search the CISA list';vin.className='s-search';
V.vulns.el.firstChild.append(vin,vbar,live1(vout));V.vulns.show=()=>{if(!KEV&&!kp)vul()};
vout.removeAttribute('aria-live');
