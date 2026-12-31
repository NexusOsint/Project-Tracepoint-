/* Automatic scan and Results. The rules for what stands out are in more.js: findings(). */
const page=(id,v)=>{go(id);ACT[id]?.run?.(v).catch(e=>toast(e.message))};
const showOn=n=>{if(N.get(n.id)!==n)return toast('That is no longer on the graph');go('graph');focus(n)};
const put2=s=>navigator.clipboard?.writeText(s).then(()=>toast('Copied'),()=>toast('This browser blocked copying'));

/* ---------- the checks ---------- */
const EX='expand';   // parts of one lookup in app.js, which reports the names that failed in n.miss
const STEP=[
  {id:'addr',t:'domain',s:'Addresses',d:'The servers the name points to',by:EX,miss:'Addresses',grp:'Servers'},
  {id:'mail',t:'domain',s:'Mail servers',d:'Who receives its email',by:EX,miss:'Mail',grp:'Mail'},
  {id:'ns',t:'domain',s:'Nameservers',d:'Who controls where the name points',by:EX,miss:'Nameservers',grp:'Nameservers'},
  {id:'pol',t:'domain',s:'Email protection',d:'Rules that stop others faking its email',by:EX,miss:'Email policy',got:r=>r.info.DMARC&&(/p=(reject|quarantine)/i.test(r.info.DMARC)?'Blocks fakes':/^v=DMARC1/i.test(r.info.DMARC)?'Only watches':'No policy here')},
  {id:'reg',t:'domain',s:'Registration',d:'When the name was first registered',by:EX,miss:'Registration',got:r=>r.info.Registered&&'Since '+r.info.Registered.slice(0,4)},
  {id:'cert',t:'domain',s:'Certificates',d:'Other names seen in public certificates',by:EX,miss:'Certificates',grp:'Certificate names'},
  {id:'net',t:'ip',s:'Network and place',d:'Who runs the network, and roughly where',by:EX,miss:'Location',got:r=>{const o=near(r,'Network').find(n=>n.type==='org');return o&&o.label}},
  {id:'ptr',t:'ip',s:'Name behind it',d:'The name registered for this address',by:EX,miss:'Reverse DNS',got:r=>r.kids.map(k=>N.get(k)).find(n=>n?.rel==='reverse DNS')?.label},
  {id:'arch',t:'domain',s:'Archive history',d:'When the Internet Archive first saved it',opt:1},
  {id:'breach',t:'domain',s:'Past breaches',d:'Known leaks of its customers’ data',opt:1},
  {id:'sub',t:'domain',s:'Look into subdomains',d:'Addresses behind up to 10 names. Slower',opt:1},
  {id:'srv',t:'domain',s:'Server owners',d:'Who runs each server, and roughly where',opt:1},
  {id:'ports',t:'both',s:'Open services',d:'What its servers expose, from past Shodan scans',opt:1}
];
const near=(r,g)=>{const id=`g:${r.id}:${g}`,n=N.get(id);return n?[...n.kids,...X.filter(e=>e[0]===id).map(e=>e[1])].map(k=>N.get(k)).filter(Boolean):[]};
const WORD={idle:'',wait:'Waiting',run:'Checking',ok:'Done',none:'None found',fail:'No answer',skip:'Skipped'};
const box={},saved=store.get('scanopt',{});
for(const s of STEP){
  s.mark=h('i',{className:'mk'});s.st=h('span',{className:'st'});
  if(s.opt){const b=box[s.id]=h('input',{type:'checkbox',checked:saved[s.id]??s.id!=='sub',onchange:()=>{const o={};for(const k in box)o[k]=box[k].checked;store.set('scanopt',o)}});s.el=h('label',{className:'step'},s.mark,h('span',{},h('b',{textContent:s.s}),h('small',{textContent:s.d})),s.st,b)}
  else s.el=h('div',{className:'step'},s.mark,h('span',{},h('b',{textContent:s.s}),h('small',{textContent:s.d})),s.st);
  s.cell=h('i');set(s,'idle');
}
function set(s,k,txt){s.k=k;s.el.dataset.k=k;s.cell.dataset.k=k;s.st.textContent=txt??(k==='idle'?s.opt?'':'Always':WORD[k])}

/* ---------- page ---------- */
const el=V.scan.el,inn=el.firstChild;
const count=h('b'),doing=h('p'),cells=h('div',{className:'cells',ariaHidden:'true'}),stop=btn('Stop',()=>{halt=true;stop.disabled=true;doing.textContent='Stopping after the current check'});
const prog=h('div',{className:'prog',hidden:true},h('div',{},count,doing,stop),cells);doing.setAttribute('role','status');
const eg=h('div',{className:'chips'},h('span',{textContent:'Try'}),['nasa.gov','wikipedia.org','1.1.1.1'].map(v=>btn(v,()=>{ain.value=v;fits();scan(v)},'chip')));
const sum=h('summary'),plan=h('details',{className:'plan k-more',open:true},sum,h('div',{className:'steps'},STEP.map(s=>s.el)));
inn.append(h('form',{className:'tool-form',onsubmit:e=>{e.preventDefault();ain.blur();scan()}},ain,abtn),eg,prog,aout,plan);
const isIP=s=>/^\s*\d+(\.\d+){3}\s*$|:.*:/.test(s)&&!s.includes('/');
const applies=t=>STEP.filter(s=>s.t===t||s.t==='both');
function fits(t=isIP(ain.value)?'ip':'domain'){const l=applies(t);STEP.forEach(s=>s.el.hidden=!l.includes(s));sum.textContent=`What it checks (${l.length})`;return l}
const reset=()=>{STEP.forEach(s=>set(s,'idle'));fits()};
ain.oninput=()=>{if(!abtn.disabled)reset()};fits();

let halt=false,last1=null;
scan=async function(raw=ain.value,again){
  const t=parse(raw);if(!t){toast('Enter a website or IP address');return ain.focus()}
  if(abtn.disabled)return;
  if(raw===ain.value||cur!=='scan')ain.value=t.v;
  const id=(t.type==='ip'?'ip:':'host:')+t.v,old=N.get(id),t0=performance.now(),L=fits(t.type),reused=!again&&!!old?.done&&!old.miss?.length;
  halt=false;abtn.disabled=true;stop.disabled=false;alog.textContent='';aout.replaceChildren();eg.hidden=true;prog.hidden=false;plan.open=true;el.classList.add('going');toolBusy('scan',1);
  cells.replaceChildren(...L.map(s=>s.cell));L.forEach(s=>set(s,s.opt&&!box[s.id].checked?'skip':'wait'));
  const say=s=>{alog.textContent+=s+'\n'},live=L.filter(s=>s.k!=='skip'),by=k=>live.find(s=>s.id===k);let r,okay=false;
  const step=(s,k,txt)=>{if(s.k!==k||txt!==s.st.textContent){set(s,k,txt);if(!['run','wait'].includes(k))say(`${s.s}: ${s.st.textContent}`)}
    count.textContent=live.filter(s=>!['run','wait'].includes(s.k)).length+'/'+live.length;
    if(!halt){const w=live.filter(s=>s.k==='run').map(s=>s.s.toLowerCase());doing.textContent=w.length?'Checking '+w.slice(0,3).join(', ')+(w.length>3?` and ${w.length-3} more`:''):''}};
  try{
    /* a repeat keeps good answers for the session, and asks again for the ones that failed */
    if(old)for(const n of again?reach(old):[old])if(['domain','ip','mail','ns','service'].includes(n.type)&&!n.busy&&(again||n.miss?.length)){n.done=false;if(again)n.ran={}}
    if(old&&!old.kids.length&&!old.miss)old.done=false;
    const base=live.filter(s=>s.by===EX),val=s=>s.got?s.got(r):(n=>n?n+' found':'')(near(r,s.grp).length);
    base.forEach(s=>step(s,'run'));
    const look0=()=>{r=N.get(id);if(r)for(const s of base){const v=s.k==='run'&&val(s);if(v)step(s,'ok',v)}};
    const tick=setInterval(()=>{if(!again)look0()},120);
    try{while(N.get(id)?.busy)await new Promise(f=>setTimeout(f,150));r=await trace0(t.v,true)}finally{clearInterval(tick)}
    if(!r){say('The graph is full. Clear it in Cases.');aout.replaceChildren(kit.note(h('p',{},'The graph is full, so there is no room for new results. Save your work as a case, then clear the graph. ',btn('Open cases',()=>go('cases'))),'bad'));L.forEach(s=>set(s,'skip'));return}
    if(r.gone){say(r.label+' does not exist');aout.replaceChildren(kit.note('There is no website or email under '+r.label+'. The name does not exist, so check the spelling.','bad'));L.forEach(s=>set(s,'skip'));return}
    for(const s of base){const v=val(s);r.miss?.includes(s.miss)?step(s,'fail'):v?step(s,'ok',v):step(s,'none')}
    const one=async(k,read)=>{const s=by(k);if(!s)return;if(halt)return step(s,'skip');step(s,'run');const l=LOOK.find(l=>l.id===k),ok=r.ran?.[k]||await look(r,l);ok?step(s,...read(r.info)):step(s,'fail')};
    await Promise.all([one('arch',i=>i['First archived']==='never'?['none','Never saved']:['ok','Since '+i['First archived']]),one('breach',i=>+i.Breaches?['ok',plural(+i.Breaches,'past breach').replace('breachs','breaches')]:['none','None on record'])]);
    /* a few at a time, so free services are not flooded */
    const many=async(k,all,job,done)=>{
      const s=by(k);if(!s)return;const l=all.slice(0,10),q=[...l];let n=0,bad=0;if(!l.length)return step(s,'none','Nothing to check');if(halt)return step(s,'skip');
      const say1=()=>step(s,'run',`${n} of ${l.length}`);say1();
      await Promise.all([0,1,2].map(async()=>{while(q.length&&!halt){if(!await job(q.shift()))bad++;n++;say1()}}));
      if(!n)return step(s,'skip');const more=all.length>n?`, ${n} of ${all.length} checked`:'';
      bad===n?step(s,'fail'):step(s,'ok',done(l)+(bad?`, ${bad} gave no answer`:'')+more)};
    const servers=()=>r.type==='ip'?[r]:reach(r).filter(n=>n.type==='ip'),v4=()=>servers().filter(n=>!n.label.includes(':')),ex=async n=>{while(n.busy)await new Promise(f=>setTimeout(f,150));await expand(n);return!n.miss?.length};
    await many('sub',reach(r).filter(n=>n.type==='domain'&&n!==r&&n.label.endsWith('.'+r.label)),ex,l=>plural(l.length,'name')+' checked');
    await many('srv',servers(),ex,l=>{const o=new Set(l.flatMap(n=>near(n,'Network').filter(m=>m.type==='org').map(m=>m.label)));return o.size?plural(o.size,'network owner'):'No owner found'});
    const ports=LOOK.find(l=>l.id==='ports');
    await many('ports',v4(),async n=>n.ran?.ports||look(n,ports),l=>{const c=new Set(l.flatMap(n=>/\d/.test(n.info.Services)?n.info.Services.split(', '):[])).size;return c?plural(c,'open port'):'None on record'});
    okay=true;
  }catch{say('The scan stopped early');aout.replaceChildren(kit.note('The scan stopped early. Check your connection and start it again.','bad'))}
  finally{
    abtn.disabled=false;prog.hidden=true;el.classList.remove('going');toolBusy('scan',0);
    if(okay){say('Finished');verdict(r,L,live,Math.max(1,Math.round((performance.now()-t0)/1000)),{fresh:!old,again,reused});plan.open=false;sum.textContent='How each check went'}
    else eg.hidden=false;
  }
};

/* ---------- what stood out ---------- */
const snap=(r,l,clean,fresh)=>{   // compares with the last clean scan of the same target on this device
  if(!clean)return null;const all=store.get('scans',{}),opt=l.map(s=>s.id).join(),ids=reach(r).filter(n=>['ip','domain','mail','ns','service'].includes(n.type)).map(n=>n.id),was=all[r.id];
  const strip=i=>i.slice(i.indexOf(':')+1),old=new Set(was?.ids),now=new Set(ids);
  const d=was&&was.opt===opt?{at:was.at,add:ids.filter(i=>!old.has(i)).map(strip),gone:fresh?was.ids.filter(i=>!now.has(i)).map(strip):[]}:null;
  if(fresh||!was){all[r.id]={at:Date.now(),opt,ids};store.set('scans',Object.fromEntries(Object.entries(all).sort((a,b)=>b[1].at-a[1].at).slice(0,12)))}
  return d;
};
function good(r){
  const i=r.info,o=[],y=i.Registered&&Math.floor((Date.now()-Date.parse(i.Registered))/315576e5);
  if(y>=1)o.push(['Registered for '+plural(y,'year'),'Long-lived names are less often used for scams.']);
  if(/p=(reject|quarantine)/i.test(i.DMARC||''))o.push(['Asks mail services to block fake email','Its DMARC policy is set to '+i.DMARC.match(/p=(\w+)/i)[1].toLowerCase()+'.']);
  if(/^v=spf1/i.test(i.SPF||'')&&!/\+all/i.test(i.SPF))o.push(['Lists who may send its email','A sender list (SPF) is published.']);
  if(i.Breaches==='none on record')o.push(['No past breaches on record','Have I Been Pwned lists none for this site.']);
  if(+i['Years archived']>1)o.push(['Saved by the Internet Archive in '+i['Years archived']+' different years','First seen in '+i['First archived']+'.']);
  const s=reach(r).filter(n=>n.type==='ip'&&n.info['Known weaknesses']==='0');if(s.length)o.push(['No known weaknesses on '+plural(s.length,'server'),'Based on past Shodan scans.']);
  return o;
}
function verdict(r,L,live,secs,how){
  const F=findings(r),all=reach(r).filter(n=>n!==r),bad=live.filter(s=>s.k==='fail'||/gave no answer/.test(s.st.textContent)),cut=live.filter(s=>s.k==='skip'||/of \d+ checked/.test(s.st.textContent)),ran=live.filter(s=>s.k!=='skip').length;
  const by=['High','Medium','Clue'].map(k=>[F.filter(f=>f[1]===k).length,k.toLowerCase()]).filter(x=>x[0]).map(([n,k])=>k==='clue'?plural(n,k):n+' '+k).join(', ');
  const d=snap(r,live,!bad.length&&!halt,how.fresh),lst=l=>l.slice(0,6).join(', ')+(l.length>6?` and ${l.length-6} more`:'');
  const link=(s,f)=>btn(s,f,'chip');
  const card=(f,i)=>{const[s,k,why,next,n]=f,weak=/weakness/.test(s);const e=h('article',{className:'item fnd '+k.toLowerCase()},h('span',{className:'tag'+(k==='High'?' hot':''),textContent:k}),
      h('div',{},h('h3',{textContent:s}),h('p',{textContent:why}),h('p',{className:'next'},h('b',{textContent:'Next: '}),next)),
      h('div',{className:'acts'},n&&link('Show on graph',()=>showOn(n)),n===r&&/email/.test(s)&&V.report&&link('Open risk report',()=>page('report',r.label)),weak&&V.vulns&&link('Look up exploited software',()=>go('vulns'))));
    e.style.setProperty('--i',Math.min(i,8));return e};
  const kinds=Object.keys(NAME).map(t=>[t,all.filter(n=>n.type===t)]).filter(x=>x[1].length),fine=good(r);
  const text=()=>[`Scan of ${r.label}, ${new Date().toLocaleString()}`,F.length?plural(F.length,'thing')+' stood out':'Nothing stood out',...F.map(f=>`\n[${f[1]}] ${f[0]}\n${f[2]}\nNext: ${f[3]}`),...(bad.length?['\nNo full answer from: '+bad.map(s=>s.s).join(', ')]:[]),'\nFound:',...kinds.map(([t,l])=>`${NAME[t]}: ${l.map(n=>n.label).join(', ')}`)].join('\n');
  aout.replaceChildren(...[
    h('section',{className:'vd'},h('b',{textContent:F.length}),h('div',{},h('h2',{textContent:F.length?(F.length===1?'thing':'things')+' stood out on '+r.label:'Nothing stood out on '+r.label}),
      h('p',{textContent:(F.length?by[0].toUpperCase()+by.slice(1)+'. ':'These checks found no warning signs. That is not proof the site is safe. ')+`${plural(ran,'check')} in ${plural(secs,'second')}, ${plural(all.length,'item')} found.`+(how.reused?' Some answers are from earlier in this session.':'')}))),
    bad.length||cut.length?kit.note(h('p',{},(bad.length?'No full answer from: '+bad.map(s=>s.s.toLowerCase()).join(', ')+'. ':'')+(cut.length?'Not fully checked: '+cut.map(s=>s.s.toLowerCase()).join(', ')+'. ':'')+'Something could be missing from this list.')):null,
    F.length?h('div',{className:'fnds'},F.map(card)):null,
    d&&h('section',{className:'since'},h('h3',{textContent:'Since your last scan on '+new Date(d.at).toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'})}),h('p',{textContent:d.add.length||d.gone.length?[d.add.length&&`${plural(d.add.length,'new item')}: ${lst(d.add)}.`,d.gone.length&&`${d.gone.length} no longer there: ${lst(d.gone)}.`].filter(Boolean).join(' '):'Nothing was added or removed.'})),
    h('div',{className:'k-bar'},btn('Open the graph',()=>go('graph'),'pri'),btn('All results',()=>go('results')),btn('Copy summary',()=>put2(text())),btn('Check again',()=>{ain.value=r.label;scan(r.label,true)})),
    h('div',{className:'rest'},
      fine.length?kit.more(`What looked fine (${fine.length})`,h('ul',{className:'fine'},fine.map(([a,b])=>h('li',{},h('b',{textContent:a}),h('span',{textContent:b}))))):null,
      all.length?kit.more(`Everything found (${all.length})`,h('dl',{className:'k-kv'},kinds.flatMap(([t,l])=>[h('dt',{textContent:NAME[t]}),h('dd',{},l.map(n=>btn(n.label,()=>showOn(n),'lk')))]))):null)
  ].filter(Boolean));
}

/* ---------- results table ---------- */
const R=V.results.el;R.classList.add('wide');
const S={q:'',kind:'',sort:'kind',dir:1,pick:new Set(),from:null};let D=[],busyT;
const KO=Object.keys(NAME),COL=[['label','Found'],['kind','Kind'],['rel','How it is linked'],['from','Found from'],['info','Details']];
const q=h('input',{type:'search',placeholder:'Search everything found',ariaLabel:'Search results',autocapitalize:'none',autocomplete:'off',spellcheck:false,oninput:()=>{S.q=q.value.trim().toLowerCase();S.from=null;draw()}});
const sortBy=(k,flip)=>{S.dir=flip&&S.sort===k?-S.dir:1;S.sort=k;draw()};
const sel1=h('select',{ariaLabel:'Sort by',onchange:()=>sortBy(sel1.value)},[['kind','Sort: kind'],['label','Sort: name'],['flag','Sort: importance'],['from','Sort: found from'],['at','Sort: newest first']].map(([v,s])=>h('option',{value:v,textContent:s})));
const dots=h('div',{className:'strip',ariaHidden:'true'}),fil=h('div',{className:'fil'}),said=h('span',{className:'said'}),tb=h('tbody'),none=h('div',{className:'nil'});said.setAttribute('role','status');
const allB=h('input',{type:'checkbox',ariaLabel:'Select every row shown',onchange:()=>pickAll(allB.checked)}),allP=btn('Select all',()=>pickAll(!live2().every(d=>S.pick.has(d.id))));allP.className='selall';
const ths=COL.map(([k,s])=>{const b=btn(s,()=>sortBy(k,true));const t=h('th',{},b);t.k=k;t.scope='col';return t});
const outB=[btn('Copy',()=>put2(chosen().map(d=>d.n.label).join('\n'))),btn('CSV',()=>file('csv')),btn('JSON',()=>file('json'))];['Copy the names, one per line','Download as a spreadsheet (CSV)','Download as JSON'].forEach((s,i)=>{outB[i].title=s;outB[i].ariaLabel=s});
const table=h('table',{},h('thead',{},h('tr',{},h('th',{className:'c0'},allB),ths,h('th',{},h('span',{className:'vh',textContent:'Open'})))),tb);
const blank=h('div',{className:'blank'},h('p',{textContent:'Nothing here yet. Run something and every server, name and company it finds lands in this table.'}),h('div',{className:'k-bar'},btn('Scan nasa.gov',()=>{go('scan');ain.value='nasa.gov';scan('nasa.gov')},'pri'),btn('Map a company',()=>go('company')),btn('Open graph file',()=>imp.click())));
const full=h('div',{},dots,fil,h('div',{className:'tools'},q,sel1,h('div',{className:'act'},said,allP,outB)),table,none,
  kit.more('Graph file and printing',h('p',{className:'dim',textContent:'A graph file keeps everything, including how items connect, so you can open it here again later.'}),h('div',{className:'k-bar'},btn('Save graph file',()=>save(new Blob([JSON.stringify({n:[...N.values()].map(({busy,...n})=>n),x:X})],{type:'application/json'}),'tracepoint.json')),btn('Open graph file',()=>imp.click()),btn('Print',()=>print()))));
rso.append(blank,full);
const live2=()=>D.filter(d=>d.on),chosen=()=>{const p=D.filter(d=>S.pick.has(d.id));return p.length?p:live2()};
function pickAll(on){for(const d of live2())on?S.pick.add(d.id):S.pick.delete(d.id);marks()}
function file(k){
  const l=chosen();if(!l.length)return toast('There are no rows to save');
  if(k==='json')return save(new Blob([JSON.stringify(l.map(d=>({kind:d.kind,value:d.n.label,link:d.rel,found_from:d.from,stood_out:d.flag?.[1]||'',details:d.n.info})),null,1)],{type:'application/json'}),'tracepoint-results.json');
  save(new Blob(['\ufeff'+[['Kind','Value','Link','Found from','Stood out','Details'],...l.map(d=>[d.kind,d.n.label,d.rel,d.from,d.flag?.[1]||'',d.info])].map(r=>r.map(csv).join(',')).join('\r\n')],{type:'text/csv'}),'tracepoint.csv');
}
function row(n,flag){
  const d={n,id:n.id,flag,kind:NAME[n.type]||n.type,rel:n.rel||'starting point',from:upx(n)?.label||'',info:Object.entries(n.info||{}).map(e=>e.join(': ')).join('; '),on:true};
  d.hay=[n.label,d.kind,d.rel,d.from,d.info].join(' ').toLowerCase();
  d.cb=h('input',{type:'checkbox',ariaLabel:'Select '+n.label,onclick:e=>{const l=live2(),i=l.indexOf(d),a=e.shiftKey&&S.from?l.indexOf(S.from):i;for(const x of l.slice(Math.min(a<0?i:a,i),Math.max(a,i)+1))d.cb.checked?S.pick.add(x.id):S.pick.delete(x.id);S.from=d;marks()}});
  const inf=Object.entries(n.info||{}),name=h('button',{type:'button',className:'nm',textContent:n.label,onclick:()=>{const o=d.tr.classList.toggle('open');name.setAttribute('aria-expanded',o);if(o&&!d.more){d.more=h('div',{className:'k-bar'},btn('Copy',()=>put2(n.label),'chip'),['domain','ip'].includes(n.type)&&btn('Scan this',()=>{go('scan');ain.value=n.label;scan(n.label)},'chip'));d.det.append(d.more)}}});name.setAttribute('aria-expanded',false);
  d.det=h('td',{className:'det'},h('div',{className:'inf'},inf.length?inf.map(([k,v])=>h('span',{},h('i',{textContent:k+' '}),String(v))):h('span',{className:'no',textContent:'None'})),flag&&h('p',{className:'why',textContent:flag[0]+'. '+flag[3]}));
  d.tr=h('tr',{},h('td',{className:'c0'},h('label',{className:'hit'},d.cb)),h('td',{className:'c1'},name,flag&&h('span',{className:'tag'+(flag[1]==='High'?' hot':''),textContent:flag[1]}),h('div',{className:'meta',textContent:d.kind+(d.rel.toLowerCase()===d.kind.toLowerCase()?'':', '+d.rel)+(d.from?', from '+d.from:'')})),h('td',{className:'c2',textContent:d.kind}),h('td',{className:'c3',textContent:d.rel}),h('td',{className:'c4',textContent:d.from}),d.det,h('td',{className:'c6'},btn('Graph',()=>showOn(n),'chip')));
  d.tr.querySelector('.c6 button').ariaLabel='Show '+n.label+' on the graph';d.dot=h('i',{className:flag?'f':''});return d;
}
function marks(){
  const l=live2(),k=l.filter(d=>S.pick.has(d.id)).length,p=S.pick.size;for(const d of D){const on=S.pick.has(d.id);d.cb.checked=on;d.tr.classList.toggle('sel',on)}
  allB.checked=k>0&&k===l.length;allB.indeterminate=k>0&&k<l.length;allP.textContent=k&&k===l.length?'Select none':'Select all';
  said.textContent=p?`${p} selected`:l.length===D.length?plural(l.length,'row'):`${l.length} of ${D.length} rows`;for(const b of outB)b.disabled=!p&&!l.length;
}
const cmp=(a,b)=>a.localeCompare(b,undefined,{numeric:true,sensitivity:'base'}),LV={High:0,Medium:1,Clue:2};
const VAL={label:(a,b)=>cmp(a.n.label,b.n.label),kind:(a,b)=>KO.indexOf(a.n.type)-KO.indexOf(b.n.type),rel:(a,b)=>cmp(a.rel,b.rel),from:(a,b)=>cmp(a.from,b.from),info:(a,b)=>!a.info-!b.info||cmp(a.info,b.info),flag:(a,b)=>(LV[a.flag?.[1]]??9)-(LV[b.flag?.[1]]??9),at:(a,b)=>(b.n.born||0)-(a.n.born||0)};
function draw(){
  const w=S.q.split(/\s+/).filter(Boolean);
  for(const d of D){d.on=(!S.kind||(S.kind==='!'?!!d.flag:d.n.type===S.kind))&&w.every(x=>d.hay.includes(x));d.tr.hidden=!d.on;d.dot.classList.toggle('off',!d.on)}
  D.sort((a,b)=>S.dir*VAL[S.sort](a,b)||cmp(a.n.label,b.n.label));tb.append(...D.map(d=>d.tr));
  for(const t of ths){const on=t.k===S.sort;on?t.setAttribute('aria-sort',S.dir>0?'ascending':'descending'):t.removeAttribute('aria-sort')}
  if([...sel1.options].some(o=>o.value===S.sort))sel1.value=S.sort;
  for(const b of fil.children){const on=b.k===S.kind;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
  const any=D.some(d=>d.on);table.hidden=!any;none.replaceChildren(...(any?[]:[h('p',{textContent:'Nothing matches that.'}),btn('Clear search and filters',()=>{q.value=S.q='';S.kind='';draw()})]));marks();
}
V.results.show=()=>{
  const l=rows(),F=new Map();for(const f of findings())if(f[4]&&!F.has(f[4].id))F.set(f[4].id,f);
  blank.hidden=!!l.length;full.hidden=!l.length;D=l.map(n=>row(n,F.get(n.id)));for(const id of[...S.pick])if(!N.has(id))S.pick.delete(id);
  const c=KO.map(t=>[t,NAME[t],D.filter(d=>d.n.type===t).length]).filter(x=>x[2]);if(F.size)c.unshift(['!','Stood out',F.size]);c.unshift(['','All',D.length]);
  if(!c.some(x=>x[0]===S.kind))S.kind='';
  fil.replaceChildren(...c.map(([k,s,n])=>{const b=btn(s+' ',()=>{S.kind=S.kind===k?'':k;draw()});b.append(h('b',{textContent:n}));b.k=k;return b}));
  tb.replaceChildren();draw();dots.replaceChildren(...[...D].sort(VAL.kind).map(d=>d.dot));
  clearTimeout(busyT);if(scans)busyT=setTimeout(()=>{if(cur==='results'&&!R.contains(document.activeElement))V.results.show()},1500);
};
