'use strict';
/* ---------- graph layouts, filters, link words ---------- */
const shown0=shown,up0=up;
const upx=n=>{let p=N.get(n.parent);while(p?.type==='group')p=N.get(p.parent);return p};
shown=()=>lm==='tree'?shown0():[...N.values()].filter(n=>n.type!=='group'&&!hid(n));
up=n=>lm==='tree'?up0(n):upx(n);
const layout0=layout;let anchor=null;
layout=function(){
  /* while the person holds the view, the thing they are looking at stays where it is on screen */
  const p=anchor||sel,was=p&&[p.tx,p.ty];anchor=null;
  if(lm==='tree')layout0();else spread();
  if(!auto&&was&&N.get(p.id)===p){G.tx-=(p.tx-was[0])*G.tk;G.ty-=(p.ty-was[1])*G.tk}
};
function spread(){
  dirty=true;heads=[];const all=[...N.values()].filter(n=>n.type!=='group'&&!hid(n));all.forEach(wide);
  if(lm==='kind'){
    let x=0;
    for(const t of new Set(['domain',...Object.keys(NAME)])){
      const l=all.filter(n=>n.type===t),per=Math.max(8,Math.ceil(Math.sqrt(l.length*2)));if(!l.length)continue;heads.push({x,y:-64,s:`${NAME[t]}  ${l.length}`});
      for(let i=0;i<l.length;i+=per){const c=l.slice(i,i+per);let y=0;for(const n of c){n.side=1;delete n.rot;n.tx=x+n.r;n.ty=y+n.r-18;y+=n.r*2+10}x+=Math.max(i?0:tw(heads.at(-1).s),...c.map(n=>n.w))+(i+per<l.length?36:84)}
    }
  }else{
    const K=new Map();for(const n of all){const p=upx(n);if(p)K.has(p.id)?K.get(p.id).push(n):K.set(p.id,[n])}
    const kid=n=>K.get(n.id)||[],leaf=n=>n.s=kid(n).reduce((a,c)=>a+leaf(c),0)||1,deep=n=>1+Math.max(0,...kid(n).map(deep));let x=0;
    for(const r of all.filter(n=>!upx(n)||hid(upx(n)))){
      leaf(r);const D=deep(r)-1,many=r.s>8,R=Math.max(many?150:175,r.s*40/6.28);
      const reach=D*R+Math.max(...all.map(n=>n.lw))+40,cx=x+(x?reach:0);
      const put=(n,d,a,b)=>{
        const m=(a+b)/2,k=kid(n);n.tx=cx+Math.cos(m)*R*d;n.ty=Math.sin(m)*R*d;n.side=!d||k.length?0:Math.cos(m)>=0?1:-1;n.slot=R*d*(b-a);
        if(many&&d&&!k.length)n.rot=m;else delete n.rot;
        let t=a;for(const c of k){const w=(b-a)*c.s/n.s;put(c,d+1,t,t+w);t+=w}
      };
      const turn=Math.PI/2;put(   // the gap between first and last is at the bottom, where the target's name sits
r,0,turn,turn+6.2832);x=cx+reach;
    }
  }
  for(const n of all)if(n.pin)[n.tx,n.ty]=n.pin;
  if(auto)fit();
}
const lay=m=>{lm=m;auto=true;for(const n of N.values())delete n.pin;layout();bar();stat()};
const tb=h('div',{className:'tg-tools'}),leg=h('div',{className:'tg-legend'});
function bar(){
  const b=(s,f,on,tip)=>{const e=btn(s,f,on?'on':'');if(on!=null)e.setAttribute('aria-pressed',on);if(tip)e.title=tip;return e};
  const seg=h('div',{className:'tg-seg'},b('Tree',()=>lay('tree'),lm==='tree'),b('Circle',()=>lay('circle'),lm==='circle'),b('By kind',()=>lay('kind'),lm==='kind'));seg.setAttribute('role','group');seg.ariaLabel='Layout';
  tb.replaceChildren(seg,b('Link words',()=>{words=!words;layout();bar()},words,'Say how each thing is linked'),b('Find',find));
}
function focus(n){for(let p=n.parent&&N.get(n.parent);p;p=p.parent&&N.get(p.parent))p.shut=false;off.delete(n.type);sel=n;layout();auto=false;G.tk=Math.max(1,G.tk);showNode();gs.scrollTop=0;bring(n,true);stat()}
/* a row that shows one thing on the graph, used by the sheet and by Find */
const nrow=(n,sub)=>h('button',{type:'button',className:'tg-row',onclick:()=>focus(n)},discEl(n.type,32),h('span',{},n.label,h('small',{textContent:sub})));
function find(){
  const i=h('input',{type:'search',placeholder:'Type part of a name or address',ariaLabel:'Find on the graph'}),o=h('div',{className:'tg-rows'});
  i.oninput=()=>{const q=i.value.toLowerCase(),l=[...N.values()].filter(n=>n.type!=='group'&&(n.label+' '+NAME[n.type]).toLowerCase().includes(q));o.replaceChildren(...l.slice(0,40).map(n=>nrow(n,NAME[n.type])),...(l.length>40?[h('p',{className:'dim',textContent:`${l.length-40} more. Type to narrow it down.`})]:l.length?[]:[h('p',{className:'dim',textContent:'Nothing on the graph matches that.'})]))};
  sel=null;gs.replaceChildren(h('div',{className:'tg-head'},h('div',{},h('strong',{textContent:'Find on the graph'})),btn('Close',()=>{sel=null;showNode()})),i,o);i.oninput();gs.classList.add('on');gs.scrollTop=0;if(!narrow())i.focus();
}
const stat0=stat;
stat=function(){
  stat0();const c={};for(const n of N.values())if(n.type!=='group')c[n.type]=(c[n.type]||0)+1;
  leg.replaceChildren(...Object.entries(c).map(([t,k])=>{const no=off.has(t),b=h('button',{type:'button',className:no?'off':'',title:no?'Show these again':'Hide these',onclick(){no?off.delete(t):off.add(t);if(sel&&hid(sel)){sel=null;showNode()}layout();stat()}},discEl(t,24),h('span',{textContent:NAME[t]||t}),h('b',{textContent:no?'hidden':k}));b.setAttribute('aria-pressed',!no);return b}));
};
V.graph.el.append(tb,leg);
Object.assign(NAME,{company:'Company or group',person:'Person',breach:'Data breach'});

/* ---------- companies, from Wikidata ---------- */
const WD='https://www.wikidata.org/w/api.php?format=json&origin=*&';
const ents=async(ids,props)=>{const o={};for(let i=0;i<ids.length;i+=50)Object.assign(o,(await getJSON(`${WD}action=wbgetentities&languages=en&languagefallback=1&props=${props}&ids=${ids.slice(i,i+50).join('|')}`)).entities);return o};
const vals=(e,p)=>(e.claims?.[p]||[]).filter(c=>c.rank!=='deprecated'&&!c.qualifiers?.P582&&c.mainsnak.datavalue).map(c=>c.mainsnak.datavalue.value);
const human=e=>vals(e,'P31').some(v=>v.id==='Q5');
const isCo=e=>!human(e)&&['P452','P169','P749','P355','P1128','P1454','P414','P3320'].some(p=>e.claims?.[p]);
canExpand=n=>['domain','ip','mail','ns','service'].includes(n.type)||(n.type==='company'&&!!n.q);
function addCo(name,q,p,rel){const n=add('company',name,p,rel);if(n)n.q=q;return n}
async function expandCo(n){
  if(n.busy||n.done)return;n.busy=true;scans++;stat();
  try{
    const e=(await ents([n.q],'claims|descriptions'))[n.q];
    if(human(e)){n.type='person';n.done=true;return}
    if(e.descriptions?.en)n.info.About=e.descriptions.en.value;
    const y=vals(e,'P571')[0]?.time;if(y)n.info.Founded=y.slice(1,5);
    const st=vals(e,'P1128').at(-1)?.amount;if(st)n.info.Staff=(+st).toLocaleString();
    const F=[['P749','Owners','company','parent of'],['P127','Owners','company','owner of'],['P355','Owned companies','company','owned'],['P169','Leadership','person','chief executive'],['P488','Leadership','person','chair'],['P112','Leadership','person','founder'],['P3320','Leadership','person','board member'],['P159','','place','headquarters']];
    const R=F.flatMap(([p,g,t,r])=>[...new Set(vals(e,p).map(v=>v.id).filter(Boolean))].slice(0,20).map(id=>({p,g,t,r,id})));
    const L=await ents([...new Set(R.map(r=>r.id))],'labels'),own=[...new Set(R.filter(r=>r.g==='Owners').map(r=>r.id))].slice(0,8),O=own.length?await ents(own,'claims'):{};
    for(const r of R){
      const s=L[r.id]?.labels?.en?.value;if(!s)continue;const to=r.g?group(n,r.g):n;
      if(r.t==='company'&&!(O[r.id]&&human(O[r.id])))addCo(s,r.id,to,r.r);
      else{const m=add(r.t==='company'?'person':r.t,s,to,r.r);if(m?.type==='person'&&upx(m)!==n)m.shared=true}
    }
    for(const w of vals(e,'P856').slice(0,3)){try{add('domain',new URL(w).hostname.replace(/^www\./,''),group(n,'Websites'),'official website')}catch{}}
    n.done=true;
  }catch{toast('Wikidata did not answer. Try again in a minute.')}
  finally{n.busy=false;scans--;if(sel===n)showNode();layout();stat()}
}
const expand0=expand;expand=async(n,full)=>n.type==='company'?expandCo(n):expand0(n,full);
const coin=h('input',{placeholder:'Company or group name',ariaLabel:'Company',onkeydown:e=>{if(e.key==='Enter')coFind()}}),coo=h('div');
async function coSearch(q){
  tpRules.stop(q);
  /* ask for 20 but check only 8 records, company-like descriptions first, because each record is large */
  const co=x=>/compan|corporat|conglomerate|manufactur|business|enterprise|group|brand|bank|retail|airline|holding|firm|maker/i.test(x.description||''),s=(await getJSON(`${WD}action=wbsearchentities&language=en&limit=20&search=${encodeURIComponent(q)}`)).search.sort((a,b)=>co(b)-co(a)).slice(0,8);if(!s.length)return[];
  const e=await ents(s.map(x=>x.id),'claims');return s.filter(x=>isCo(e[x.id]));
}
async function coMap(x){const n=addCo(x.label,x.id,null,'');if(!n)return toast('The graph is full. Clear it in Cases.');go('graph');auto=true;last=n;layout();await expandCo(n);return n}
async function coFind(){
  const q=coin.value.trim();if(!q)return toast('Enter a company name');
  coo.replaceChildren(h('p',{className:'dim',textContent:'Searching'}));
  try{const l=await coSearch(q);coo.replaceChildren(...(l.length?l.map(x=>h('div',{className:'item'},h('span',{},h('strong',{textContent:x.label}),h('div',{className:'dim',textContent:x.description||''})),btn('Map it',()=>coMap(x),'pri'))):[h('p',{textContent:'No company found by that name. Tracepoint does not look up people.'})]))}
  catch{coo.replaceChildren(h('p',{textContent:'Wikidata did not answer. Try again in a minute.'}))}
}
view('company',0,h('h1',{textContent:'Company map'}),h('p',{className:'dim',textContent:'See who owns a company, what it owns and who publicly runs it.'}),h('div',{className:'row'},coin,btn('Search',coFind,'pri')),coo);
const trace0=trace;
trace=async function(raw,stay){if(!parse(raw)&&/^[a-z][\w&'. -]+$/i.test(raw.trim())&&!stay){coin.value=raw.trim();go('company');return coFind()}return trace0(raw,stay)};

/* ---------- extra lookups per node ---------- */
const LOOK=[
  {id:'ports',s:'Open services',t:'ip',async run(n){const r=await fetch('https://internetdb.shodan.io/'+n.label,{signal:AbortSignal.timeout(12000)});if(r.status===404){n.info.Services='none on record';return}if(!r.ok)throw 0;const d=await r.json();n.info.Services=d.ports.join(', ')||'none on record';n.info['Known weaknesses']=String(d.vulns.length);if(d.vulns.length)n.weak=true}},
  {id:'arch',s:'Archive history',t:'domain',async run(n){const d=(await getJSON('/api/wayback?host='+encodeURIComponent(n.label))).slice(1).map(r=>r[0].slice(0,4));n.info['First archived']=d[0]||'never';if(d.length)n.info['Years archived']=String(new Set(d).size)}},
  {id:'breach',s:'Past breaches',t:'domain',async run(n){const d=await getJSON('/api/breaches?host='+encodeURIComponent(n.label));if(!d.length){n.info.Breaches='none on record';return}n.info.Breaches=String(d.length);const g=group(n,'Past breaches');for(const b of d.slice(0,12))add('breach',b.Title,g,'breached',{Date:b.BreachDate,Accounts:b.PwnCount.toLocaleString(),Exposed:b.DataClasses.join(', ')})}}
];
async function look(n,l){n.ran={...n.ran,[l.id]:1};n.busy=true;scans++;stat();let ok=true;try{await l.run(n)}catch{ok=false;delete n.ran[l.id];toast(l.s+' did not answer')}n.busy=false;scans--;layout();stat();if(sel===n)showNode();return ok}
const show0=showNode;
showNode=function(){
  show0();const n=sel;if(!n)return;
  const acts=gs.querySelector('.tg-acts');
  if(n.type==='person')acts.before(h('p',{className:'dim',textContent:'Listed because of a public role at this company. Tracepoint stops here.'}));
  const l=LOOK.filter(l=>l.t===n.type&&!n.ran?.[l.id]);
  if(l.length)acts.after(h('section',{},h('h2',{textContent:'Look deeper'}),h('div',{className:'tg-acts'},l.map(l=>{const b=btn(l.s,()=>look(n,l));b.disabled=!!n.busy;return b}))));
};

/* ---------- automatic scan ---------- */
/* ui/scan.js runs the scan and draws the page. ACT.scan, the console and the scan page share these. */
const ain=h('input',{placeholder:'Website or IP address',ariaLabel:'Website or IP address to scan',autocapitalize:'none',autocomplete:'off',spellcheck:false,enterKeyHint:'go'}),alog=h('pre'),aout=h('div'),abtn=h('button',{type:'submit',className:'pri',textContent:'Start scan'});
let scan=async()=>{};
/* everything found from r, including things first found through another target */
function reach(r){
  const out=new Map(),q=[r];
  while(q.length){const n=q.pop();if(!n||out.has(n.id))continue;out.set(n.id,n);
    for(const k of n.kids)q.push(N.get(k));
    for(const e of X)if(e[0]===n.id){const m=N.get(e[1]);if(m)m.type==='domain'||m.type==='company'?out.has(m.id)||out.set(m.id,m):q.push(m)}}
  return[...out.values()].filter(n=>n.type!=='group');
}

const RISKY={21:'file transfer (FTP)',23:'remote login without encryption (Telnet)',445:'Windows file sharing',1433:'an SQL Server database',2375:'Docker control',3306:'a MySQL database',3389:'Windows remote desktop',5432:'a PostgreSQL database',5900:'remote screen control (VNC)',6379:'a Redis database',9200:'an Elasticsearch database',11211:'a Memcached cache',27017:'a MongoDB database'};
/* [what, High | Medium | Clue, why it matters, what to do next, the item], most important first */
function findings(r){
  const m=r?reach(r):[...N.values()].filter(n=>n.type!=='group'),F=[],reg=new Set(),day=s=>Math.floor((Date.parse(s)-Date.now())/864e5),odd=[];
  for(const n of m){if(n.gone)continue;
    const i=n.info||{},main=r?n===r:!n.parent,own=n.type==='ip'?n.label:ownName(n.label);
    if((n.warn||main&&i.Expires)&&!reg.has(own)){
      reg.add(own);const d=main?day(i.Expires):NaN;
      if(n.warn)F.push([own+' was registered under 90 days ago','High','Scam sites are often only days or weeks old. An established company rarely moves to a brand new name.','Do not enter a password or pay here until you have confirmed the site another way.',n]);
      if(d<0)F.push([own+' is past its expiry date','High','If the owner does not renew it, someone else can take the name and its email.','If it is yours, renew it today.',n]);
      else if(d<=30)F.push([`${own} expires in ${d} day${d===1?'':'s'}`,'Medium','If it lapses, the website and email stop working and anyone can register the name.','If it is yours, check that automatic renewal is on.',n]);
    }
    if(n.weak){const c=+i['Known weaknesses'];F.push([`${n.label} has ${c} known weakness${c===1?'':'es'} on record`,'High','A past Shodan scan saw software versions with published security flaws. Some may be fixed already, because the match goes by version number.','If you run this server, update its software first.',n])}
    const pr=String(i.Services||'').split(', ').filter(p=>RISKY[p]);
    if(pr.length)F.push([`${n.label} leaves ${pr.map(p=>RISKY[p]).join(' and ')} open to the internet`,'High','Services like this are normally kept private, because attackers search for them and guess passwords.','If you run this server, put '+(pr.length===1?`port ${pr[0]}`:`ports ${pr.join(', ')}`)+' behind a firewall or VPN.',n]);
    if(main&&i.DMARC&&!/\bp=(reject|quarantine)/i.test(i.DMARC)&&(/^v=DMARC1/i.test(i.DMARC)||own===n.label))F.push([n.label+' does not stop fake email sent in its name','Medium',/^v=DMARC1/i.test(i.DMARC)?'Its email policy (DMARC) only watches. It does not ask mail services to block fakes.':'It has no email policy (DMARC), so mail services get no instruction to block fakes.','Be careful with email that claims to be from here. If it is yours, set DMARC to quarantine or reject.',n]);
    if(main&&/\+all\b/i.test(i.SPF||''))F.push([n.label+' lets any server send its email','High','Its sender list (SPF) ends in +all, which approves everyone.','If it is yours, change +all to -all or ~all.',n]);
    if(+i.Breaches){const c=+i.Breaches;F.push([`${n.label} has ${c} past data breach${c===1?'':'es'}`,'Medium','Account details from this site have been leaked before.','If you have an account there, change that password anywhere you reused it.',n])}
    if(n.shared)F.push([n.label+(n.type==='person'?' has a role at more than one company here':' is linked to more than one of your targets'),'Clue','It can mean the same owner, but big providers are shared by many unrelated sites.','Open it on the graph to see what it connects. Look for a second link before you rely on it.',n]);
    if(main&&i['First archived']==='never')F.push([n.label+' has never been saved by the Internet Archive','Clue','Well known sites nearly always have a history there. A new or hidden site often does not.','Check the registration date and who runs it.',n]);
    if(n.type==='domain'&&!main&&/(^|[.-])(dev|test|staging|stage|uat|old|backup|admin|vpn|jenkins|gitlab|internal)\d*[.-]/i.test(n.label))odd.push(n);
  }
  if(odd.length)F.push([odd.length===1?odd[0].label+' looks like a test or staff system':odd.length+' names look like test or staff systems','Clue','Names seen in public certificates: '+odd.slice(0,4).map(n=>n.label).join(', ')+(odd.length>4?' and '+(odd.length-4)+' more':'')+'. These are often less well protected than the main site.','If they are yours, check that each one still needs to be public.',odd[0]]);
  const K=['High','Medium','Clue'];return F.sort((a,b)=>K.indexOf(a[1])-K.indexOf(b[1]));
}
view('scan',0,h('h1',{textContent:'Automatic scan'}),h('p',{textContent:'Runs a set of checks, then lists what stands out. It asks public sources and never connects to the target itself.'}));

/* ---------- results ---------- */
const rso=h('div'),imp=h('input',{type:'file',accept:'.json',ariaLabel:'Import a graph'});
const rows=()=>[...N.values()].filter(n=>n.type!=='group');
const csv=s=>'"'+String(s).replace(/^([=+@\t\r-])/,"'$1").replace(/"/g,'""')+'"';
imp.onchange=async()=>{
  if(scans)return toast('Wait for the scan to finish');
  try{const d=JSON.parse(await imp.files[0].text()),ok=Array.isArray(d.n)&&Array.isArray(d.x)&&d.n.length<=400&&d.n.every(n=>typeof n.id==='string'&&typeof n.label==='string'&&(n.type==='group'||NAME[n.type])&&Array.isArray(n.kids)&&n.info&&typeof n.info==='object'),I=new Set(d.n.map(n=>n.id));
    if(!ok||!d.n.every(n=>(!n.parent||I.has(n.parent))&&n.kids.every(k=>I.has(k)))||!d.x.every(e=>I.has(e[0])&&I.has(e[1])))throw 0;
    wipe();N=new Map(d.n.map(n=>[n.id,{...n,busy:false,born:performance.now()}]));X=d.x;auto=true;go('graph')}
  catch{toast('That is not a Tracepoint file')}imp.value='';
};
/* ui/scan.js draws the table into rso */
view('results',0,h('h1',{textContent:'Results'}),h('p',{textContent:'Everything found since you opened the page or a case, in one table.'}),rso);

/* ---------- console ---------- */
/* CMD is name:[what it does, async text=>text]. Throw an Error to say it failed. ui/work.js draws the page. */
const term=h('div',{id:'term'}),tin=h('input',{ariaLabel:'Command',autocapitalize:'none',autocomplete:'off',spellcheck:false});
const found=n=>{const l=reach(n).filter(x=>x!==n).sort((a,b)=>a.type.localeCompare(b.type));return`${n.label}: ${l.length} item${l.length===1?'':'s'} linked to it`+(l.length?'\n\n':'')+l.slice(0,40).map(x=>`${NAME[x.type]}  ${x.label}`).join('\n')+(l.length>40?`\n\nand ${l.length-40} more. Type show to see them all.`:'')};
const CMD={
  help:['list commands',()=>Object.entries(CMD).map(([k,v])=>k.padEnd(10)+v[0]).join('\n')],
  trace:['find what a site or server is linked to',async a=>{if(!parse(a))throw Error('Enter a website or IP address, for example: trace example.com');const n=await trace0(a,true);if(!n)throw Error('The graph is full. Type reset to clear it.');while(n.busy)await new Promise(r=>setTimeout(r,150));return found(n)}],
  company:['map who owns a company and what it owns',async a=>{if(!a)throw Error('Enter a company name, for example: company Toyota');const l=await coSearch(a);if(!l.length)throw Error('No company by that name');const n=addCo(l[0].label,l[0].id,null,'');if(!n)throw Error('The graph is full. Type reset to clear it.');await expandCo(n);if(!n.done)throw Error('Wikidata did not answer. Try again in a minute.');return found(n)}],
  scan:['run a set of checks and list what stands out',async a=>{if(!parse(a))throw Error('Enter a website or IP address, for example: scan example.com');if(abtn.disabled)throw Error('A scan is already running');await scan(a);return alog.textContent.trim()+'\n\n'+CMD.findings[1]('')}],
  expand:['look further into one item',async a=>{const n=rows().find(n=>n.label.toLowerCase()===a.toLowerCase());if(!n)throw Error('That is not on the graph. Type show to see what is.');if(!canExpand(n))throw Error('There is nothing further to look up for that');const was=rows().length;await expand(n,true);const k=rows().length-was;return k?`${k} new item${k===1?'':'s'} on the graph`:'Nothing new found'}],
  show:['list what was found, or one kind',a=>rows().filter(n=>!a||n.type===a.toLowerCase()).map(n=>`${n.type.padEnd(9)}${n.label}`).join('\n')||(rows().length?'Nothing of that kind. Type show to see everything.':'Nothing on the graph yet. Try: trace example.com')],
  find:['search what was found',a=>rows().filter(n=>n.label.toLowerCase().includes(a.toLowerCase())).map(n=>`${n.type.padEnd(9)}${n.label}`).join('\n')||'Nothing found'],
  findings:['list what stood out',()=>findings().map(f=>`${f[1].padEnd(8)}${f[0]}`).join('\n')||'Nothing stood out'],
  layout:['arrange the graph as tree, circle or kind',a=>{a=a.toLowerCase();if(!['tree','circle','kind'].includes(a))throw Error('Use tree, circle or kind');lay(a);return'The graph is now arranged by '+a}],
  graph:['open the graph',()=>{go('graph');return''}],
  reset:['clear the graph',()=>{if(scans)throw Error('Wait for the scan to finish');const k=rows().length;wipe();return k?'Graph cleared. Type undo to bring it back.':'The graph was already empty'}],
  clear:['clear this screen',()=>{term.replaceChildren();return''}]
};
view('console',0,h('h1',{textContent:'Console'}),h('p',{className:'dim',textContent:'Type a command, or tap a suggestion.'}));

/* ---------- world layers, shown by map.js ---------- */
const EV={
  quake:async()=>(await getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson')).features.map(f=>({k:'quake',m:f.properties.mag,name:`Magnitude ${f.properties.mag} earthquake`,lo:f.geometry.coordinates[0],la:f.geometry.coordinates[1],i:[[f.properties.place,'Where'],[new Date(f.properties.time).toLocaleString(),'When'],[Math.round(f.geometry.coordinates[2])+' km','Depth'],['USGS','Source']]})),
  event:async()=>(await getJSON('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=200')).events.flatMap(e=>{const g=e.geometry.filter(g=>g.type==='Point').at(-1);return g?[{k:'event',name:e.title,lo:g.coordinates[0],la:g.coordinates[1],i:[[e.categories[0]?.title||'Event','Type'],[new Date(g.date).toLocaleString(),'Updated'],['NASA EONET','Source']]}]:[]}),
  iss:async()=>{const d=await getJSON('https://api.wheretheiss.at/v1/satellites/25544');return[{k:'iss',name:'International Space Station',lo:d.longitude,la:d.latitude,i:[[Math.round(d.altitude)+' km','Height'],[Math.round(d.velocity).toLocaleString()+' km/h','Speed'],['wheretheiss.at','Source']]}]}
};

/* ---------- exploited software list ---------- */
let KEV;const vin=h('input',{type:'search',placeholder:'Search a product, such as Chrome',ariaLabel:'Search',oninput:()=>vul()}),vout=h('div');
let vul;   // drawn by ui/security.js
view('vulns',0,h('h1',{textContent:'Exploited software'}),h('p',{textContent:'Flaws that CISA, the US cyber agency, knows attackers have used. If you use something on this list, update it.'}));

/* ---------- password leak check ---------- */
view('leak',0,h('h1',{textContent:'Password leak check'}),h('p',{className:'dim',textContent:'See if one of your passwords is in a known leak, without giving it away.'}));   // ui/crypt.js draws the rest

/* ---------- sources ---------- */
/* Every outside source, shown on the Sources page (drawn by ui/settings.js). Any tool can add its own, at any time:
     SOURCES.push({name:'Example',gives:'What you get from it',group:'Websites and servers',key:'',test:()=>srcPing('https://example.com/api')});
   key    '' when none is needed, otherwise the name of the secret in the Cloudflare project settings.
   group  optional heading; without it the row goes under 'More tools'.
   via    optional, true when the request goes through our own /api/, so the source does not see the visitor.
   test   async, makes one real request. Throw when it fails. Return 'off' when its key is not set up,
          or a number of milliseconds when some of the time spent was not the source's.
   srcPing(url,ok) is enough for most: ok(data), if given, must return true for the parsed JSON. */
const srcPing=async(u,ok,ms=15000)=>{const r=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error(r.status);if(!ok){r.body?.cancel();return}if(!ok(await r.json()))throw Error('empty')};
const srcPic=u=>new Promise((yes,no)=>{const i=new Image(),t=setTimeout(()=>{i.src='';no(Error('slow'))},15000);i.referrerPolicy='no-referrer';i.onload=()=>{clearTimeout(t);yes()};i.onerror=()=>{clearTimeout(t);no(Error('picture'))};i.src=u+(u.includes('?')?'&':'?')+'t='+Date.now()});
/* tries three of an agency's cameras, since a single one is often down for repair */
const srcCam=(file,op)=>async()=>{const d=await getJSON('/data/'+file),n=d.ops.indexOf(op),l=d.rows.filter(r=>r[8]===n),t=performance.now();await Promise.any([.2,.5,.8].map(f=>l[Math.floor(l.length*f)]).filter(Boolean).map(r=>r[6]?srcPing(r[7]):srcPic(r[7])));return performance.now()-t};
const srcIntel=(name,q)=>async()=>{const r=(await(await fetch('/api/intel?'+q,{cache:'no-store',signal:AbortSignal.timeout(15000)})).json()).results.find(r=>r.name===name);if(r.state==='off')return'off';if(r.state==='err')throw Error('source')};
const SOURCES=[
  ...[['Google DNS','Addresses, mail servers and nameservers',()=>srcPing('https://dns.google/resolve?name=example.com&type=A',d=>d.Answer?.length)],
    ['RDAP','Who a domain is registered with, and since when',()=>srcPing('https://rdap.org/domain/example.com',d=>d.events)],
    ['Cert Spotter','Subdomains, from public security certificates',()=>srcPing('https://api.certspotter.com/v1/issuances?domain=example.com&expand=dns_names',Array.isArray)],
    ['GeoJS','Network owner and rough server location',()=>srcPing('https://get.geojs.io/v1/ip/geo/8.8.8.8.json',d=>d.asn)],
    ['Shodan InternetDB','Open services on a server, from past scans',()=>srcPing('https://internetdb.shodan.io/1.1.1.1',d=>d.ip)],
    ['Internet Archive','Which years a site was saved',()=>srcPing('/api/wayback?host=example.com',Array.isArray,28000),'',1]
  ].map(([name,gives,test,key='',via])=>({group:'Websites and servers',name,gives,key,test,via})),
  ...[['Have I Been Pwned','Breaches that a site has been through',()=>srcPing('/api/breaches?host=adobe.com',Array.isArray),'',1],
    ['Pwned Passwords','Whether a password is in known leaks',()=>srcPing('https://api.pwnedpasswords.com/range/21BD1')],
    ['CISA','Flaws that attackers are known to have used',()=>srcPing('/api/feed?src=kev',d=>d.vulnerabilities?.length),'',1],
    ['VirusTotal','Malware and phishing reports',srcIntel('VirusTotal','q=example.com'),'VIRUSTOTAL_KEY',1],
    ['AbuseIPDB','Servers reported for attacks',srcIntel('AbuseIPDB','type=ip&q=8.8.8.8'),'ABUSEIPDB_KEY',1]
  ].map(([name,gives,test,key='',via])=>({group:'Threats and leaks',name,gives,key,test,via})),
  {group:'Companies',name:'Wikidata',gives:'Company owners and leaders. Volunteers edit it, so confirm anything important',key:'',test:()=>srcPing('https://www.wikidata.org/w/api.php?format=json&origin=*&action=wbgetentities&ids=Q95&props=labels&languages=en',d=>d.entities?.Q95)},
  ...[['Transport for London','Live clips and pictures from London roads',()=>srcPing('https://api.tfl.gov.uk/Place/JamCams_00001.01251',d=>d.id)],
    ['New York City DOT','Street cameras in New York City',()=>srcPing('/api/cams?src=nyc',d=>d.length),'',1],
    ['Caltrans','Highway cameras in California',srcCam('cams-ca.json','Caltrans')],
    ['WSDOT','Road cameras in Washington State',srcCam('cams-us.json','WSDOT')],
    ['Ohio DOT','Road cameras in Ohio',srcCam('cams-us.json','Ohio DOT (OHGO)')],
    ['Indiana DOT','Road cameras in Indiana',srcCam('cams-us.json','Indiana DOT')],
    ['Tennessee DOT','Live road video in Tennessee',srcCam('cams-us.json','Tennessee DOT')],
    ['Alabama DOT','Road cameras in Alabama',srcCam('cams-us.json','Alabama DOT (ALGO)')],
    ['GoAkamai','Live road video in Hawaii',srcCam('cams-us.json','Hawaii DOT and City of Honolulu (GoAkamai)')],
    ['TRIMARC','Road cameras in Kentucky',srcCam('cams-us.json','TRIMARC / Kentucky')],
    ['TripCheck','Road cameras in Oregon',srcCam('cams-us.json','Oregon DOT (TripCheck)')],
    ['DriveBC','Road cameras in British Columbia',srcCam('cams-world.json','DriveBC')],
    ['DGT','Road cameras in Spain',srcCam('cams-world.json','DGT')],
    ['Hong Kong Transport Department','Road cameras in Hong Kong',srcCam('cams-world.json','Hong Kong Transport Department')],
    ['Icelandic Road Administration','Road cameras in Iceland',srcCam('cams-world.json','Icelandic Road and Coastal Administration')],
    ['Fintraffic','Road weather cameras in Finland',()=>srcPing('https://tie.digitraffic.fi/api/weathercam/v1/stations',d=>d.features?.length)],
    ['Singapore LTA','Road cameras in Singapore',()=>srcPing('https://api.data.gov.sg/v1/transport/traffic-images',d=>d.items?.[0]?.cameras?.length)],
    ['Windy Webcams','Webcams people and places share, worldwide',async()=>{let off;await srcPing('/api/windy?box=51.6,0,51.4,-0.2',d=>{off=d.state==='off';return d.state});return off?'off':undefined},'WINDY_KEY',1]
  ].map(([name,gives,test,key='',via])=>({group:'Cameras',name,gives,key,test,via})),
  ...[['OpenFreeMap','Streets and buildings on the camera map',()=>srcPing('https://tiles.openfreemap.org/planet',d=>d.tiles)],
    ['USGS','Earthquakes in the past day',()=>srcPing('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',d=>d.features)],
    ['NASA EONET','Storms, fires and volcanoes',()=>srcPing('https://eonet.gsfc.nasa.gov/api/v3/events?limit=1',d=>d.events)],
    ['Where the ISS at','Position of the space station',()=>srcPing('https://api.wheretheiss.at/v1/satellites/25544',d=>d.latitude!=null)]
  ].map(([name,gives,test])=>({group:'Map and world events',name,gives,key:'',test})),
  ...[['jsDelivr','Some of the code this app runs on, such as the video player',()=>srcPing('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')],
    ['Google Fonts','The lettering',()=>srcPing('https://fonts.googleapis.com/css2?family=Doto')]
  ].map(([name,gives,test])=>({group:'Parts of this page',name,gives,key:'',test}))
];
view('sources',0,h('h1',{textContent:'Sources'}),h('p',{textContent:'Everywhere an answer can come from, and whether each place is up right now.'}));

/* ---------- menu ---------- */
MODS[1][1].splice(1,0,['company','Company map'],['scan','Automatic scan'],['results','Results']);
MODS[2][1].push(['vulns','Exploited software']);
MODS[4][1].push(['leak','Password leak check'],['console','Console']);
MODS[5][1].push(['sources','Sources']);
bar();stat();drawMods();
gin.placeholder='Domain, IP, link or company';
const m2=location.hash.match(/^#([a-z]+)$/);if(m2&&V[m2[1]]&&cur!==m2[1])go(m2[1]);
