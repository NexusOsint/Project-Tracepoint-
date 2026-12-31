'use strict';
/* The frame: brand bar, tool rail and panel, command palette, page headers with dot-matrix
   emblems, graphics modes and Home. Loaded after every tool, before pages.js. */

/* ---------- what each built-in page does (tool() pages bring their own) ---------- */
const ABOUT={home:'Start here',board:'Chain lookups into a branching plan',graph:'Follow links between sites, servers and companies',company:'Owners, subsidiaries and public leaders',scan:'Runs a set of checks and flags what stands out',results:'Everything found so far, sortable',report:'Domain age, email protection and website settings',bulk:'Check many targets and find what they share',link:'Spot phishing tricks without opening a link',intel:'Malware and attack reports',vulns:'Flaws that attackers are known to have used',cams:'Public cameras on a street map',sun:'Check a photo’s time by its shadows',coord:'Convert and measure coordinates',photo:'Find and strip hidden location data',crypt:'Lock text or files with a password',encode:'Base64, hex, hashes and more',leak:'See if a password is in known leaks',console:'Type commands instead of clicking',cases:'Save your work on this device',settings:'Graphics, scan depth and coverage',sources:'Where every answer comes from'};
const aboutOf=id=>TOOLS[id]?.about||ABOUT[id]||'';
const GI={OSINT:'graph',CSINT:'intel',GEOSINT:'cams',Tools:'encode',Workspace:'cases',INT:'dots'};
const gName={OSINT:'Investigate',CSINT:'Security',GEOSINT:'Places',Tools:'Utilities',Workspace:'Workspace',INT:'Intelligence',HUMINT:'HUMINT, official appeals',FININT:'FININT, money',SIGINT:'SIGINT, aircraft and ships',CYBINT:'CYBINT, cyber threats',SOCMINT:'SOCMINT, news and social',TECHINT:'TECHINT, equipment',MASINT:'MASINT, sensors',MEDINT:'MEDINT, health'};
/* These groups hold a tool or two each, so they share one button (INT) and are headings in its panel */
const INTS=['HUMINT','FININT','SIGINT','CYBINT','SOCMINT','TECHINT','MASINT','MEDINT'],fam=g=>INTS.includes(g)?'INT':g;
{const l=INTS.map(n=>MODS.find(g=>g[0]===n)).filter(Boolean);for(const g of l)MODS.splice(MODS.indexOf(g),1);MODS.splice(MODS.length-1,0,...l)}
const fams=()=>[...new Set(MODS.map(g=>fam(g[0])).filter(Boolean))];
/* A group added by a tool gets an icon by what its name is about, or its first tool's icon */
Object.assign(ICON,{x:'M6 6l12 12M18 6L6 18',gweb:'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18',gmail:'M3 6h18v12H3zM3 7l9 7 9-7',gnet:'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01M12 7h5M12 17h5',gfile:'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',gtime:'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 3',gdata:'M4 20V10M10 20V4M16 20v-7M21 20H3',copy:'M9 9h11v11H9zM15 9V4H4v11h5',print:'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z',dots:'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01'});
const gIcon=(()=>{const GWORD=[[/mail/i,'gmail'],[/file|doc|photo|image|media/i,'gfile'],[/text|code|convert|encod/i,'encode'],[/time|date|histor|archiv|event/i,'gtime'],[/web|site|domain|dns/i,'gweb'],[/net|\bip\b|server|infra/i,'gnet'],[/threat|secur|crypt/i,'intel'],[/map|geo|place|earth/i,'cams'],[/data|record|number/i,'gdata']];
return g=>GI[g]||GWORD.find(x=>x[0].test(g))?.[1]||MODS.find(x=>x[0]===g)?.[1][0]?.[0]})();
const groupOf=id=>MODS.find(g=>g[1].some(x=>x[0]===id))?.[0]||'';
const nameOf=id=>MODS.flatMap(g=>g[1]).find(x=>x[0]===id)?.[1]||id;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const calm=()=>mode==='performance'||reduced.matches;

/* ---------- brand ---------- */
/* The Overfell mark: a disc with a peak cut through it. Also in icon.svg */
function overfell(){
  const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','2 2 44 44');s.setAttribute('class','mark');s.setAttribute('aria-hidden','true');
  for(const d of['M24 3a21 21 0 0116.6 33.9L27.1 14.6a3.6 3.6 0 00-6.2 0L7.4 36.9A21 21 0 0124 3z','M24 21.5l12.3 19.52a21 21 0 01-24.6 0z']){const e=document.createElementNS(NS,'path');e.setAttribute('d',d);s.append(e)}
  return s;
}
const MODES=[['cinematic','Cinematic','Constant motion. Dots ripple, pages sweep in'],['balanced','Balanced','Quick motion that stays out of the way'],['performance','Performance','No motion. Fastest, and easiest on the battery']];
function modePick(big){
  const box=h('div',{className:big?'modebig':'modes'});box.setAttribute('role','radiogroup');box.ariaLabel='Graphics';
  for(const[m,s,d]of MODES){const b=h('button',{type:'button',title:s+' graphics',onclick:()=>{setMode(m);toast(s+' graphics on')}},...(big?[h('b',{textContent:s}),h('span',{textContent:d})]:[s[0],h('span',{textContent:s.slice(1)})]));if(!big)b.ariaLabel=s;b.dataset.m=m;b.setAttribute('role','radio');box.append(b)}
  box.onkeydown=e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key],l=[...box.children],i=l.indexOf(document.activeElement);if(!d||i<0)return;e.preventDefault();const b=l[(i+d+l.length)%l.length];b.focus();b.click()};
  return box;
}
/* narrow screens: one button that names the mode in use and steps to the next */
const modeBtn=h('button',{type:'button',id:'modebtn',onclick:()=>{const i=(MODES.findIndex(m=>m[0]===mode)+1)%3;setMode(MODES[i][0]);toast(MODES[i][1]+'. '+MODES[i][2])}},icon('dots'),h('span'));
const picks=()=>{document.querySelectorAll('[data-m]').forEach(b=>{const on=b.dataset.m===mode;b.classList.toggle('on',on);b.setAttribute('aria-checked',on);b.tabIndex=on?0:-1});const s=MODES.find(m=>m[0]===mode)[1];modeBtn.lastChild.textContent=s;modeBtn.ariaLabel=s+' graphics. Tap to change'};
$('#top').append(
  h('button',{type:'button',className:'brand',ariaLabel:'Tracepoint by Overfell, home',onclick:()=>go('home')},overfell(),h('span',{},h('b',{textContent:'TRACEPOINT'}),' ',h('small',{},'by ',h('strong',{textContent:'Overfell'})))),
  h('button',{type:'button',id:'cmd',onclick:()=>palette()},icon('prompt'),h('span',{textContent:'Type a prompt or find a tool'}),h('kbd',{textContent:'/'})),
  modePick(),modeBtn);

/* ---------- rail and tool panel ---------- */
let gOpen=null;const pinned=()=>document.body.classList.contains('pin')&&innerWidth>=1000;
/* closing it puts focus back on the button that opened it */
const side=on=>{
  const s=$('#side'),opener=!on&&s.classList.contains('on')&&s.contains(document.activeElement)&&!document.body.classList.contains('pin')&&[$('#rail [aria-expanded=true]'),$('#rail .on'),$('#tabs [data-id=mods]')].find(b=>b?.checkVisibility());
  s.classList.toggle('on',on);if(!on)gOpen=null;mark();if(opener)opener.focus();
};
$('#side').tabIndex=-1;
const pinBtn=ib('fold','Keep this panel open',()=>{const on=!document.body.classList.contains('pin');document.body.classList.toggle('pin',on);store.set('pin',on);if(on){gOpen=null;side(false);drawMods()}else side(false);pinBtn.title=pinBtn.ariaLabel=on?'Unpin this panel':'Keep this panel open'});
const groupChips=h('div',{id:'gchips'});
$('.find').append(pinBtn,Object.assign(ib('x','Close',()=>side(false)),{id:'sideX'}));$('.find').after(groupChips);
if(store.get('pin',false))document.body.classList.add('pin');
const toGroup=g=>[...$('#mods').querySelectorAll('h3')].find(x=>fam(x.dataset.g)===g)?.scrollIntoView({behavior:calm()?'auto':'smooth',block:'start'});
drawMods=function(q=$('#find').value){
  const box=$('#mods');box.replaceChildren();if(document.readyState==='complete')box.scrollTop=0;/* setting it lays out the page */q=q.trim().toLowerCase();const one=!q&&gOpen!=null&&!pinned();
  for(const[g,l]of MODS){
    if(one&&fam(g)!==gOpen)continue;
    const m=l.filter(x=>(g+' '+fam(g)+' '+(gName[g]||g)+' '+x[1]+' '+aboutOf(x[0])).toLowerCase().includes(q));if(!m.length)continue;
    if(g){const t=h('h3',{textContent:gName[g]||g});t.dataset.g=g;box.append(t)}
    for(const[id,s]of m){const b=h('button',{type:'button',title:s,onclick:()=>go(id)},icon(id),h('span',{},s,h('small',{textContent:aboutOf(id)})));b.dataset.id=id;box.append(b)}
  }
  if(!box.children.length)box.append(h('p',{className:'none',textContent:'No tool matches that. Try a shorter word.'}));
  if(one)box.append(h('button',{type:'button',className:'all',onclick:()=>{gOpen=null;drawMods()}},icon('mods'),'Show all tools'));
  const gs=one||q?[]:fams();groupChips.replaceChildren(...gs.map(g=>btn(gName[g]||g,()=>toGroup(g),'chip')));groupChips.hidden=!gs.length;
  mark();
};
$('#find').oninput=()=>drawMods();$('#find').onkeydown=e=>{if(e.key==='Enter')$('#mods button[data-id]')?.click()};
$('#side').addEventListener('keydown',e=>{
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;const l=[...$('#mods').querySelectorAll('button')],i=l.indexOf(document.activeElement);
  e.preventDefault();const n=i+(e.key==='ArrowDown'?1:-1);n<0?$('#find').focus():l[Math.min(n,l.length-1)]?.focus();
});
const openGroup=(g,keys)=>{
  if(pinned())return toGroup(g);
  if($('#side').classList.contains('on')&&gOpen===g)return side(false);
  $('#find').value='';gOpen=g;drawMods();$('#side').classList.add('on');mark();if(keys)setTimeout(()=>$('#mods button')?.focus(),60);
};
/* phone: drag the panel down to close it */
{let y0=null;const s=$('#side'),f=$('.find');
  f.addEventListener('pointerdown',e=>{if(narrow()&&!e.target.closest('input,button')){y0=e.clientY;f.setPointerCapture(e.pointerId);s.style.transition='none'}});
  f.addEventListener('pointermove',e=>{if(y0!=null)s.style.transform=`translateY(${Math.max(0,e.clientY-y0)}px)`});
  for(const n of['pointerup','pointercancel'])f.addEventListener(n,e=>{if(y0==null)return;s.style.transition=s.style.transform='';if(e.clientY-y0>70)side(false);y0=null})}
function drawRail(){
  const one=(id,s)=>{const b=h('button',{type:'button',onclick:()=>go(id)},icon(id),h('span',{textContent:s}));b.dataset.id=id;return b};
  $('#rail').replaceChildren(one('home','Home'),one('board','Board'),...fams().map(g=>{const b=h('button',{type:'button',onclick:e=>openGroup(g,!e.detail)},icon(gIcon(g)),h('span',{textContent:gName[g]||g}));b.dataset.g=g;return b}),h('div',{className:'sp'}),one('settings','Settings'));
}
mark=function(){
  const open=$('#side').classList.contains('on'),g=fam(groupOf(cur)),set=(b,on)=>{b.classList.toggle('on',on);on&&b.dataset.id!=='mods'?b.setAttribute('aria-current',b.dataset.g?'true':'page'):b.removeAttribute('aria-current')};
  /* what the open panel covers cannot be reached with Tab */
  $('#main').inert=open&&!pinned();$('#top').inert=open&&narrow();$('#tabs [data-id=mods]')?.setAttribute('aria-expanded',open);
  document.querySelectorAll('#mods button[data-id]').forEach(b=>set(b,b.dataset.id===cur));if(pinned())$('#mods .on')?.scrollIntoView({block:'nearest'});
  document.querySelectorAll('#rail button').forEach(b=>{set(b,b.dataset.id?b.dataset.id===cur:b.dataset.g===g&&cur!=='settings');b.classList.toggle('open',open&&b.dataset.g===gOpen);if(b.dataset.g)b.setAttribute('aria-expanded',open&&b.dataset.g===gOpen)});
  document.querySelectorAll('#tabs button').forEach(b=>set(b,open?b.dataset.id==='mods':b.dataset.id===cur));
};
{
/* Each page has its own address, so Back works. Map and graph links (#cam-, #t=) are left as they are. */
let started=false;
const fits=(id,H)=>id==='cams'?/^#(cams$|map$|cam-)/.test(H):id==='graph'?/^#(graph$|t=)/.test(H):H===(id==='home'?'':'#'+id)||(id==='home'&&H==='#home');
const address=id=>{if(!fits(id,location.hash))try{history[started?'pushState':'replaceState'](null,'',id==='home'?location.pathname+location.search:'#'+id)}catch{}};
function route(first){
  const H=location.hash,m=H.match(/^#(?:t=(.+)|cam-(.+)|([\w-]+))$/);
  if(!H)return cur!=='home'&&!first&&go('home');if(!m)return;
  if(m[1]){if(!first)try{trace(decodeURIComponent(m[1]))}catch{}}
  else if(m[2]){if(cur!=='cams')go('cams');const c=!first&&window.tpMap?.cams?.find?.(c=>c.id===m[2]);if(c)tpMap.open(c,true)}
  else{const id=m[3]==='map'?'cams':m[3];if(V[id]&&cur!==id)go(id)}
}
addEventListener('popstate',()=>{$('#pal')?.close();side(false);route()});
addEventListener('tp-ready',()=>{route(true);started=true});

/* Cinematic page change: the new page is live at once underneath, while the old one is eaten
   away by a ring of dots that grows from where you tapped. */
const dotWipe=(()=>{
  const c=h('canvas',{id:'wipe'}),x=c.getContext('2d');c.ariaHidden='true';let end=null,px=0,py=0,pt=-1e4;
  addEventListener('pointerdown',e=>{px=e.clientX;py=e.clientY;pt=performance.now()},true);
  return was=>{
    end?.();const main=$('#main'),r=main.getBoundingClientRect(),W=r.width,H=r.height;if(!was||calm()||!W)return;
    const el=V[was].el,near=performance.now()-pt<900,ox=near?Math.max(0,Math.min(W,px-r.left)):W/2,oy=near?Math.max(0,Math.min(H,py-r.top)):H/2,u=W>1200?18:W>600?15:11,band=u*7,far=Math.hypot(Math.max(ox,W-ox),Math.max(oy,H-oy))+band,t0=performance.now();let id=0;
    c.width=W;c.height=H;main.append(c);el.classList.add('was');
    end=()=>{cancelAnimationFrame(id);clearTimeout(cap);end=null;el.classList.remove('was');el.style.clipPath='';c.remove()};const cap=setTimeout(()=>end?.(),490);
    const step=t=>{
      const k=Math.max(0,(t-t0)/440);if(k>=1)return end?.();const R=far*(k*.55+k*k*.45);
      el.style.clipPath=`path(evenodd,"M0 0H${W}V${H}H0ZM${ox-R} ${oy}a${R} ${R} 0 1 0 ${2*R} 0a${R} ${R} 0 1 0 ${-2*R} 0Z")`;
      x.clearRect(0,0,W,H);x.lineWidth=band;x.strokeStyle='#060607';x.beginPath();x.arc(ox,oy,R,0,7);x.stroke();
      x.fillStyle='#f3f3f0';x.beginPath();
      for(let j=u/2;j<H+u;j+=u)for(let i=u/2;i<W+u;i+=u){const v=1-Math.abs(Math.hypot(i-ox,j-oy)-R)/band;if(v>.04){const q=u*.47*v;x.moveTo(i+q,j);x.arc(i,j,q,0,6.3)}}
      x.fill();id=requestAnimationFrame(step);
    };id=requestAnimationFrame(step);
  };
})();
const go1=go;
go=function(id){
  if(id==='mods'){gOpen=null;$('#find').value='';drawMods();const on=!$('#side').classList.contains('on');side(on);if(on)$('#side').focus({preventScroll:true});return}
  if(!V[id])return;const was=cur;go1(id);gOpen=null;mark();address(id);document.title=(id==='home'?'':nameOf(id)+' · ')+'Tracepoint by Overfell';
  if(was===cur)return;
  if(started&&!V[cur].el.contains(document.activeElement)){const t=V[cur].el.querySelector('h1');if(t){t.tabIndex=-1;t.focus({preventScroll:true})}}
  if(started&&mode==='cinematic')dotWipe(was);
  V[cur].em?.play();if(!V[cur].el.classList.contains('full'))V[cur].el.scrollTop=0;
  if(!/^(home|board|settings)$/.test(id))store.set('seen',[id,...store.get('seen',[]).filter(x=>x!==id)].slice(0,8));
};
}
$('#shade').onclick=()=>side(false);
$('#tabs').replaceChildren(...[['home','Home'],['board','Board'],['',''],['cams','Cameras'],['mods','Tools']].map(([id,s])=>{const b=h('button',{type:'button',onclick:()=>id?go(id):palette()},id?icon(id):overfell(),id?s:null);if(id)b.dataset.id=id;else{b.className='big';b.ariaLabel='Search, or type a prompt'}return b}));

/* ---------- command palette ---------- */
const palette=(()=>{
/* What a typed value is, so only tools that take it are offered. A tool says what it takes
   through its examples and its ask text, or directly with takes:['domain','ip']. */
const quiet=v=>parse(v.includes('@')&&!v.includes('//')?v.split('@').pop():v);   // parse() shows a message for mail addresses
function shapes(s){
  s=String(s||'').trim();if(!s)return[];
  if(/^CVE-\d{4}-\d{4,}$/i.test(s))return['cve'];if(/^AS\d+$/i.test(s))return['asn'];
  if(/^([\da-f]{32}|[\da-f]{40}|[\da-f]{64}|[\da-f]{128})$/i.test(s))return['hash'];
  if(/^[\d.]+\/\d{1,2}$/.test(s))return['range'];if(/^([\da-f]{2}[:-]){5}[\da-f]{2}$/i.test(s))return['mac'];
  if(/^-?\d+(\.\d+)?\s*[, ]\s*-?\d+(\.\d+)?$/.test(s))return['coord'];
  if(/^[^\s@/]+@[^\s@/]+$/.test(s)&&quiet(s))return['mail','domain'];
  const t=/\s/.test(s)?null:quiet(s);return t?[t.type,...(s.includes('//')?['link']:[])]:[];
}
const TAKES={report:['domain'],scan:['domain','ip'],intel:['domain','ip'],breach:['domain'],arch:['domain'],link:['link','domain'],coord:['coord'],vulns:['cve']},takesOf=id=>{
  if(TAKES[id])return TAKES[id];const t=TOOLS[id];if(!t)return TAKES[id]=[];if(t.takes)return TAKES[id]=t.takes;
  const k=new Set((t.examples||[]).flatMap(shapes)),ask=t.ask||'';shapes(ask.split(/[ ,]/)[0]).forEach(x=>k.add(x));
  if(!t.examples?.length&&/website|domain|\bsite\b/i.test(ask))k.add('domain');if(/\bIPs?\b/.test(ask))k.add('ip');
  return TAKES[id]=[...k];
};
/* other words people use for a tool */
const WORDS={cams:'cctv webcam traffic live video street',graph:'domain dns whois subdomains network links',report:'spf dmarc headers grade safe',intel:'virus malware blacklist abuse phishing',link:'url phishing scam fake',leak:'pwned hacked breach password',vulns:'cve kev exploit patch',photo:'exif metadata image gps strip',encode:'base64 hash sha md5 hex url jwt',crypt:'aes secret lock decrypt',coord:'gps latitude longitude distance',sun:'shadow time chronolocation',company:'business owner corporate wikidata',bulk:'many list batch csv',console:'terminal command line cli',settings:'theme motion preferences options',results:'table spreadsheet csv export',cases:'projects save export import',scan:'everything auto full',board:'canvas mind map nodes plan'};
const CITIES='Tokyo,139.7,35.68|Osaka,135.5,34.69|Seoul,126.98,37.57|Hong Kong,114.17,22.32|Taipei,121.56,25.04|Bangkok,100.5,13.75|Jakarta,106.85,-6.2|Manila,120.98,14.6|Mumbai,72.88,19.08|Delhi,77.21,28.61|Dubai,55.27,25.2|Istanbul,28.98,41.01|Cairo,31.24,30.04|Lagos,3.38,6.52|Nairobi,36.82,-1.29|Cape Town,18.42,-33.92|Paris,2.35,48.86|Berlin,13.4,52.52|Madrid,-3.7,40.42|Barcelona,2.17,41.39|Rome,12.5,41.9|Amsterdam,4.9,52.37|Vienna,16.37,48.21|Warsaw,21.01,52.23|Stockholm,18.07,59.33|Oslo,10.75,59.91|Helsinki,24.94,60.17|Reykjavik,-21.94,64.15|Dublin,-6.26,53.35|Edinburgh,-3.19,55.95|Sydney,151.21,-33.87|Melbourne,144.96,-37.81|Auckland,174.76,-36.85|Toronto,-79.38,43.65|Vancouver,-123.12,49.28|Montreal,-73.57,45.5|Chicago,-87.63,41.88|Boston,-71.06,42.36|Washington,-77.04,38.91|Atlanta,-84.39,33.75|Miami,-80.19,25.76|Houston,-95.37,29.76|Dallas,-96.8,32.78|Denver,-104.99,39.74|Phoenix,-112.07,33.45|Las Vegas,-115.14,36.17|Seattle,-122.33,47.61|Portland,-122.68,45.52|San Francisco,-122.42,37.77|Honolulu,-157.86,21.31|Mexico City,-99.13,19.43|Bogota,-74.07,4.71|Lima,-77.04,-12.05|Santiago,-70.67,-33.45|Sao Paulo,-46.63,-23.55|Rio de Janeiro,-43.17,-22.91|Buenos Aires,-58.38,-34.6'.split('|').map(x=>{const[n,a,b]=x.split(',');return[n,+a,+b,90]});
/* match each typed word: start of a word, anywhere, one letter wrong, then letters in order. null when a word fits nowhere */
const near1=(a,b)=>{if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;const x=a.slice(i),y=b.slice(i);return x.slice(1)===y||x===y.slice(1)||x.slice(1)===y.slice(1)||(x[0]===y[1]&&x[1]===y[0]&&x.slice(2)===y.slice(2))};
function fuzzy(q,name,extra=''){
  const n=name.toLowerCase(),e=extra.toLowerCase(),hit=new Set();let sum=0;const lit=(i,l)=>{for(let k=i;k<i+l;k++)hit.add(k)};
  for(const w of q.toLowerCase().split(/\s+/).filter(Boolean)){
    const at=(' '+n).indexOf(' '+w);if(at>=0){sum+=100-at*.5;lit(at,w.length);continue}
    const i=n.indexOf(w);if(i>=0&&w.length>1){sum+=70-i*.5;lit(i,w.length);continue}
    if((' '+e).includes(' '+w)){sum+=45;continue}
    if(w.length>3){let p=0,ok=null;for(const x of n.split(' ')){for(const l of[w.length,w.length+1,w.length-1])if(ok==null&&near1(w,x.slice(0,l)))ok=[p,Math.min(l,x.length)];p+=x.length+1}if(ok){sum+=40;lit(...ok);continue}if(e.split(/[^a-z\d]+/).some(x=>near1(w,x.slice(0,w.length)))){sum+=25;continue}}
    if(w.length>1&&(' '+n).includes(' '+w[0])){let p=(' '+n).indexOf(' '+w[0]),b=p,gap=0,g=[p];for(const ch of w.slice(1)){p=n.indexOf(ch,p+1);if(p<0)break;gap+=p-g.at(-1)-1;g.push(p)}if(p>=0&&gap<=w.length*1.5){sum+=35-gap-b*.5;g.forEach(x=>hit.add(x));continue}}
    return null;
  }
  return{s:sum-n.length*.05,hit};
}
const lit=(s,hit)=>{if(!hit?.size)return[s];const o=[];for(let i=0;i<s.length;){const on=hit.has(i);let j=i;while(j<s.length&&hit.has(j)===on)j++;o.push(on?h('mark',{textContent:s.slice(i,j)}):s.slice(i,j));i=j}return o};
  const q=h('input',{type:'text',placeholder:narrow()?'Website, place or tool':'A website, IP, place, or tool',ariaLabel:'Search, or type a prompt',autocomplete:'off',autocapitalize:'none',spellcheck:false,enterKeyHint:'go'}),l=h('div',{className:'l',id:'pal-l'}),d=h('dialog',{id:'pal',ariaLabel:'Search and run'},h('div',{className:'box'},h('div',{className:'q'},icon('scan'),q,h('button',{type:'button',onclick:()=>d.close(),textContent:'Close'})),l));document.body.append(d);
  for(const[k,v]of[['role','combobox'],['aria-expanded','true'],['aria-controls','pal-l'],['aria-autocomplete','list']])q.setAttribute(k,v);l.setAttribute('role','listbox');l.ariaLabel='Matches';
  let opts=[],at=0,wide=false,then=null;
  /* stay: the list changes but the palette stays open */
  const row=(ic,t,sub,f,hit,stay)=>{const b=h('button',{type:'button',tabIndex:-1,id:'pal-o'+opts.length,onclick:()=>{if(stay)return f();then=f;d.close()}},icon(ic),h('span',{},...lit(t,hit),sub&&h('small',{textContent:sub})));b.setAttribute('role','option');b.onpointermove=e=>{if(e.pointerType==='mouse'&&opts[at]!==b)pickAt(opts.indexOf(b),true)};opts.push(b);return b};
  const pickAt=(i,still)=>{const o=opts[at];if(o){o.classList.remove('on');o.setAttribute('aria-selected',false)}at=opts.length?(i+opts.length)%opts.length:0;const n=opts[at];if(!n)return q.removeAttribute('aria-activedescendant');n.classList.add('on');n.setAttribute('aria-selected',true);q.setAttribute('aria-activedescendant',n.id);if(!still)at?n.scrollIntoView({block:'nearest'}):l.scrollTop=0};
  const open=id=>{go(id);if(!narrow()&&!V[id].el.classList.contains('full'))V[id].el.querySelector('form input:not([type=checkbox])')?.focus({preventScroll:true})};
  const actions=()=>[
    ...MODES.map(([m,s,x])=>['dots',s+' graphics',(m===mode?'On now. ':'')+x,()=>{setMode(m);toast(s+' graphics on')},'mode motion animation speed performance graphics change']),
    ['copy','Copy a link to this page',nameOf(cur),()=>navigator.clipboard.writeText(location.href).then(()=>toast('Link copied'),()=>toast('This browser would not copy')),'share url address'],
    ...(V[cur]&&!V[cur].el.classList.contains('full')?[['print','Print or save as PDF',nameOf(cur),()=>print(),'export paper']]:[]),
    ...(innerWidth>=1000?[['fold',document.body.classList.contains('pin')?'Unpin the tool panel':'Keep the tool panel open','The list of tools beside the page',()=>pinBtn.click(),'sidebar menu pin']]:[]),
    ...(store.get('recent',[]).length||store.get('seen',[]).length?[['trash','Clear recent','Forget what you looked at on this device',()=>{store.set('recent',[]);store.set('seen',[]);V[cur].show?.();toast('Recent list cleared')},'history delete forget']]:[])];
  const H=s=>{const e=h('h3',{textContent:s});e.setAttribute('role','presentation');return e};
  const run=(id,a,v)=>{go(a.open);a.run(v).catch(e=>{if(!TOOLS[id])toast(e.message)})};
  function draw(keep){
    let s=q.value.trim();const out=[];opts=[];if(!keep)wide=false;
    const no=s&&tpRules.typed(s);
    if(no){l.replaceChildren(H('Search stopped'),h('p',{className:'none',textContent:tpRules.say(no)}),row('results','Read the terms','What is strictly prohibited',()=>tpTerms.read()),...(no==='private'?[]:[row('wanted','Official missing-child appeals','From the FBI and other agencies',()=>go('wanted'))]));l.scrollTop=0;at=0;return pickAt(0)}
    /* a question with a website in it, such as "is github.com safe", is about that website */
    if(/\s/.test(s)&&!read(s).a){const w=s.split(/\s+/).map(w=>w.replace(/^\W+|\W+$/g,'')).find(w=>/^(\d+(\.\d+){3}|.*\.[a-z]{2,})$/i.test(w)&&shapes(w).length);if(w)s=w}
    const all=MODS.flatMap(g=>g[1].map(x=>[...x,g[0]])),seen=store.get('seen',[]).filter(id=>V[id]);
    if(s){
      const sh=shapes(s),t=sh.some(x=>x==='domain'||x==='ip')?quiet(s):null,r=sh.length||/^\S+@\S*$/.test(s)?{}:read(s),v=t?t.v:s,put=(title,f)=>{const n=opts.length,k=f();if(opts.length>n)out.push(H(title),...k)};
      if(sh.length)put('Run on '+(sh[0]==='mail'?s:v),()=>{
        const now=[],mail=sh[0]==='mail',tr=()=>now.push(row('graph','Trace '+v,'Map what it is linked to',()=>trace(v)));if(t&&!mail)tr();
        if(sh[0]==='coord'){const[la,lo]=s.split(/[, ]+/).map(Number);if(Math.abs(la)<=90&&Math.abs(lo)<=180)now.push(row('cams','Open the map at '+s,'Latitude first, then longitude',()=>tpMap.at(lo,la)))}
        const fit=Object.entries(ACT).filter(([id,a])=>id!=='trace'&&a.run&&takesOf(id).some(x=>sh.includes(x))).sort((a,b)=>mail*(takesOf(b[0]).includes('mail')-takesOf(a[0]).includes('mail'))||(seen.indexOf(b[1].open)>=0)-(seen.indexOf(a[1].open)>=0)),cap=wide||fit.length<9?fit.length:7;
        for(const[id,a]of fit.slice(0,cap)){now.push(row(ICON[id]?id:a.open,TOOLS[id]?.name||VERBNAME[id]||nameOf(a.open),TOOLS[id]?.about||VERBSAY[id]||aboutOf(a.open),()=>run(id,a,mail&&takesOf(id).includes('mail')||takesOf(id).includes('link')&&s.includes('//')?s:v)));if(mail&&now.length===1)tr()}
        if(cap<fit.length)now.push(row('plus',`Show ${fit.length-cap} more that take this`,'',()=>{wide=true;const i=at;draw(true);pickAt(i);q.focus()},null,true));
        return now});
      const say1=()=>{if(!sh.length&&r.a&&r.a!=='go'&&r.a!=='place')put('Run',()=>[row('prompt',s,ACT[r.a]?.run?'Runs on the prompt board':'Opens it for you',()=>say(s))])},named=all.some(x=>x[1].toLowerCase().startsWith(s.toLowerCase()));if(!named)say1();
      const find=(l,name,extra,min=0)=>l.map(x=>[x,fuzzy(s,name(x),extra(x))]).filter(x=>x[1]&&x[1].s>min).sort((a,b)=>b[1].s-a[1].s);
      const tools=t?[]:find(all,x=>x[1],x=>[gName[x[2]]||x[2],WORDS[x[0]]||'',(TOOLS[x[0]]?.verbs||'')+' '+aboutOf(x[0])].join(' '));
      const place=t?[]:find([...PLACES,...CITIES.filter(c=>!PLACES.some(p=>p[0]===c[0]))].filter(p=>p[1]!=null),x=>x[0],()=>'camera cameras cam cams map in near',30).slice(0,5).filter(x=>x[1].hit.size);
      const acts=t?[]:find(actions(),x=>x[1],x=>x[4]).slice(0,5);
      const secs=[['Tools',tools,()=>tools.map(([x,f])=>row(x[0],x[1],aboutOf(x[0]),()=>open(x[0]),f.hit))],['Places',place,()=>place.map(([x,f])=>row('coord',x[0],'Open the camera map here',()=>{go('cams');fly(x[1],x[2],x[3])},f.hit))],['Actions',acts,()=>acts.map(([x,f])=>row(x[0],x[1],x[2],x[3],f.hit))]];
      secs.sort((a,b)=>(b[1][0]?.[1].s||0)-(a[1][0]?.[1].s||0)).forEach(([n,,f])=>put(n,f));if(named)say1();
      if(!sh.length&&!r.a)put(opts.length?'Or':'Nothing by that name. You can still',()=>[row('company','Map the company “'+s+'”','Owners, subsidiaries and leaders',()=>run('company',ACT.company,s)),...(ACT.username&&/^[\w.-]{2,39}$/.test(s)?[row('username','Find the username “'+s+'”','Which sites have a public page under it',()=>run('username',ACT.username,s))]:[]),row('board','Put it on the prompt board','As a new step',()=>{go('board');pick(sprout('root',s))})]);
      if(!opts.length)out.push(h('p',{className:'none',textContent:'No tool takes that yet. Try a website, an IP address or a place.'}));
    }else{
      const rec=store.get('recent',[]).slice(0,3),old=seen.filter(id=>id!==cur).slice(0,3);
      if(rec.length+old.length)out.push(H('Recent'),...rec.map(v=>row('graph',v,'Trace again',()=>trace(v))),...old.map(id=>row(id,nameOf(id),aboutOf(id),()=>open(id))));
      for(const[g,m]of MODS){const x=m.filter(([id])=>!old.includes(id)&&id!==cur);if(x.length)out.push(H(g?gName[g]||g:'Start'),...x.map(([id,n])=>row(id,n,aboutOf(id),()=>open(id))))}
      out.push(H('Actions'),...actions().map(x=>row(x[0],x[1],x[2],x[3])));
    }
    l.replaceChildren(...out);l.scrollTop=0;at=0;pickAt(0);
  }
  q.oninput=()=>draw();
  d.onkeydown=e=>{
    const n={ArrowDown:at+1,ArrowUp:at-1,PageDown:Math.min(opts.length-1,at+6),PageUp:Math.max(0,at-6)}[e.key];
    if(n!=null){e.preventDefault();pickAt(n)}else if(e.key==='Enter'&&e.target===q&&!e.isComposing){e.preventDefault();opts[at]?.click()}
  };
  d.onclick=e=>{if(e.target===d)d.close()};
  /* the browser puts focus back where it was, then the choice runs and may move it on. The message bar has to sit inside an open dialog to be seen over it. */
  d.onclose=()=>{document.body.append($('#toast'));const f=then;then=null;f?.()};
  const fit=()=>{const v=window.visualViewport;d.style.setProperty('--vh',(v?v.height:innerHeight)+'px')};window.visualViewport?.addEventListener('resize',()=>d.open&&fit());
  return v=>{if(d.open)return d.close();side(false);then=null;q.value=v||'';draw();fit();d.showModal();d.append($('#toast'));q.focus()};
})();
const VERBNAME={breach:'Past breaches',arch:'Archive history',report:'Risk report',scan:'Automatic scan',intel:'Threat reputation'};
const VERBSAY={breach:'Data breaches this site has had',arch:'When the Internet Archive first saved it'};
/* run a typed prompt: a plain target is traced, a command runs on the board, a place or page opens */
function say(s){
  s=s.trim();if(!s)return;if(tpRules.typed(s))return palette(s);const r=read(s);
  if(!r.a)return parse(s)?trace(s):palette(s);
  if(!ACT[r.a].run)return jump(r);
  go('board');if(!r.v){const id=Object.keys(B.n).find(i=>B.n[i].a===r.a);if(id)pick(id);return}
  const old=Object.keys(B.n).find(i=>B.n[i].p==='root'&&B.n[i].t.toLowerCase()===s.toLowerCase());if(old)pick(old);exec(old||sprout('root',s));
}
/* the first press of Tab offers a way past the header */
document.body.prepend(h('button',{type:'button',id:'skip',textContent:'Skip to the page',onclick:()=>{const v=V[cur].el;v.tabIndex=-1;v.focus({preventScroll:true})}}));
$('#boot')?.remove();
addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();return palette()}
  if(e.key==='Escape'&&$('#side').classList.contains('on')&&!$('#pal').open)return side(false);
  if(e.key!=='/'||cur==='cams'||e.ctrlKey||e.metaKey||e.altKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  e.preventDefault();palette();
});

/* Pages redraw themselves, which can remove the button that was just pressed with the keyboard.
   Put focus on its replacement, or else on the part of the page it was in. */
addEventListener('click',e=>{
  const t=e.target.closest?.('button,summary,a');if(e.detail||!t)return;
  const say1=b=>b.ariaLabel||b.textContent,s=say1(t),up=[],seen=x=>x.isConnected&&x.checkVisibility({visibilityProperty:true});for(let p=t.parentElement;p&&p.id!=='main'&&p!==document.body;p=p.parentElement)up.push(p);
  setTimeout(()=>{
    const a=document.activeElement;if(a&&a!==document.body&&seen(a)||seen(t))return;
    const p=up.find(seen)||V[cur].el,b=[...p.querySelectorAll('button')].find(b=>!b.disabled&&say1(b)===s&&seen(b))||(p===V[cur].el||p.matches('.in')?p.querySelector('h1'):p);
    if(!b)return;if(b.tabIndex<0)b.tabIndex=-1;b.focus({preventScroll:true});
  },80);
},true);

/* ---------- dot matrix ---------- */
/* emblem(iconId): the tool's icon drawn as lit dots. play() sweeps it in, busy(true) keeps it moving. */
function emblem(id){
  const G=25,c=h('canvas',{className:'em'}),x=c.getContext('2d');c.ariaHidden='true';let A,t0=0,pt=0,work=false,run=false,vis=true;
  const read1=()=>{const o=document.createElement('canvas');o.width=o.height=G*4;const p=o.getContext('2d',{willReadFrequently:true});p.scale(G/6,G/6);p.lineWidth=1.7;p.lineCap=p.lineJoin='round';p.stroke(new Path2D(ICON[id]||ICON.prompt));const d=p.getImageData(0,0,G*4,G*4).data;A=[];
    for(let j=0;j<G;j++)for(let i=0;i<G;i++){let s=0;for(let b=0;b<4;b++)for(let a=0;a<4;a++)s+=d[((j*4+b)*G*4+i*4+a)*4+3];A.push(s/4080)}};
  function paint(t){
    const w=c.clientWidth;if(!w)return;const r=mode==='performance'?1:Math.min(2,devicePixelRatio);if(c.width!==w*r)c.width=c.height=w*r;x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,w);if(!A)read1();
    const u=w/G,k=calm()?9:(t-t0)/600,cin=mode==='cinematic'&&!reduced.matches;
    for(let j=0;j<G;j++)for(let i=0;i<G;i++){
      const v=A[j*G+i],d=Math.hypot(i-G/2,j-G/2)/G,on=Math.max(0,Math.min(1,k*1.9-d*1.6)),wave=calm()?0:work?Math.max(0,Math.sin(d*16-t/110)):cin?Math.max(0,Math.sin(d*11-t/520))*.45:0;
      const s=u*(.09+v*.36*on+wave*(.1+v*.05)),g=v>.12?90+165*Math.min(1,v*1.3)*on:44+wave*70;
      x.fillStyle=`rgb(${g|0},${g|0},${g|0})`;x.beginPath();x.arc((i+.5)*u,(j+.5)*u,s,0,6.3);x.fill();
    }
  }
  function loop(t){const live=c.isConnected&&c.clientWidth&&!document.hidden&&c.closest('.on')&&!calm(),slow=!work&&t-t0>900;if(!slow||!live||t-pt>30){pt=t;paint(t)}if(live&&vis&&(work||mode==='cinematic'||t-t0<900))requestAnimationFrame(loop);else run=false}
  const kick=()=>{if(!run){run=true;requestAnimationFrame(loop)}};
  new IntersectionObserver(l=>{const on=l.at(-1).isIntersecting;if(on&&!vis)kick();vis=on}).observe(c);   // nothing is drawn while it is scrolled away
  return{c,play(){t0=performance.now();kick()},busy(on){work=on;kick()},redraw:kick};
}
{const working=new Set();
addEventListener('tp-busy',e=>{const[id,on]=e.detail;V[id]?.em?.busy(on);on?working.add(id):working.delete(id);$('#top').classList.toggle('work',working.size>0)});
/* give a page its header and emblem */
function dress(id){
  const el=V[id].el;if(V[id].em||el.classList.contains('full')||id==='home')return;
  const inn=el.firstChild,t=inn.querySelector(':scope>h1');if(!t)return;const p=t.nextElementSibling?.matches('p')?t.nextElementSibling:null,em=emblem(id);V[id].em=em;
  const hd=h('header',{className:'ph'});inn.prepend(hd);hd.append(t,...(p?[p]:[]),em.c);if(p)p.className='lead';
}
for(const id in V)dress(id);
/* tools in ui/ register after this file has run */
let late=0;addEventListener('tp-tool',e=>{dress(e.detail);if(!late){late=1;queueMicrotask(()=>{late=0;drawRail();drawMods()})}});

}
/* ---------- home ---------- */
/* ui/home.js draws it */

/* ---------- start ---------- */
if(typeof sm!=='undefined'){sm.previousElementSibling?.remove();sm.replaceWith(modePick(true))}
drawRail();drawMods();picks();
addEventListener('tp-mode',()=>{picks();dirty=true;window.tpMap?.map?.setPixelRatio?.(mode==='performance'?1:Math.min(devicePixelRatio,2));if(cur==='board')paintBoard();V[cur]?.em?.redraw()});
