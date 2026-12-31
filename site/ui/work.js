/* Console and Cases */

/* ================= Cases ================= */
const all=()=>{const a=store.get('cases',[]);return Array.isArray(a)?a.filter(c=>c&&typeof c.name==='string'):[]};
const graphOf=()=>({n:[...N.values()].map(({busy,...n})=>n),x:X});
const sig=()=>[...N.values()].map(n=>n.id+(n.done?1:0)+Object.keys(n.info).length+Object.keys(n.ran||{}).length).join('|')+X.length;
const things=l=>(Array.isArray(l)?l:[]).filter(n=>n.type!=='group').length;
const bytes=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(n<10240?1:0)+' KB':(n/1048576).toFixed(1)+' MB';
const sizeOf=o=>new Blob([JSON.stringify(o)]).size;
const when=t=>new Date(t||0).toLocaleString([],{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const clock=()=>new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
const uniq=s=>{const u=new Set(all().map(c=>c.name));if(!u.has(s))return s;let i=2;while(u.has(`${s} (${i})`))i++;return`${s} (${i})`};
const FULL='This browser has no room left. Export an older case, delete it, then try again.';

let openCase=null,clean='',before=null,ghosts=[],timer,edited=false,saidAt='',trouble='',renaming='';

/* Every wipe (Cases, console, opening a file) passes through here, so the old graph can always come back. */
addEventListener('tp-wipe',()=>{flush();if(N.size)before={...graphOf(),open:openCase,clean};openCase=null;clean='';fields()});

function fields(){
  const c=openCase&&all().find(c=>c.name===openCase),d=store.get('caseDraft',{});
  cn.value=c?c.name:d.name||'';nt.value=c?c.notes||'':d.notes||'';edited=false;saidAt='';
}
function flush(){
  clearTimeout(timer);if(!edited)return true;
  const l=all(),c=openCase&&l.find(c=>c.name===openCase);let ok;
  if(c){if((c.notes||'')===nt.value){edited=false;return true}c.notes=nt.value;c.at=Date.now();ok=store.set('cases',l)}
  else{openCase=null;ok=store.set('caseDraft',{name:cn.value,notes:nt.value})}
  edited=!ok;trouble=ok?'':'Your notes are not being saved. '+FULL;if(ok)saidAt=clock();return ok;
}
const typed=()=>{edited=true;clearTimeout(timer);state();timer=setTimeout(()=>{flush();state();if(openCase)drawList()},500)};
nt.oninput=typed;cn.oninput=()=>{openCase?state():typed()};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});

function saveCase(asNew){
  const s=cn.value.trim();
  if(!s){cn.focus();throw Error('Give the case a name first')}
  if(scans)throw Error('Wait for the scan to finish');
  clearTimeout(timer);const l=all(),was=!asNew&&openCase,name=s===was?s:uniq(s);
  const c={name,notes:nt.value,at:Date.now(),...graphOf()};
  if(!store.set('cases',[c,...l.filter(x=>x.name!==was)]))throw Error(FULL);
  if(!was)store.set('caseDraft',{});
  edited=false;trouble='';openCase=name;clean=sig();cn.value=name;saidAt=clock();
  return name;
}
/* A graph is only loaded when every link points at something real and no parent chain loops, since a loop would hang the page. */
function sound(d){
  if(!d||!Array.isArray(d.n)||!Array.isArray(d.x)||d.n.length>400||d.x.length>5000)return false;
  const M=new Map();
  for(const n of d.n){if(!n||typeof n.id!=='string'||typeof n.label!=='string'||n.label.length>2000||M.has(n.id)||(n.type!=='group'&&!Object.hasOwn(NAME,n.type))||!Array.isArray(n.kids)||!n.info||typeof n.info!=='object')return false;M.set(n.id,n)}
  for(const n of d.n){
    if(n.parent&&!M.has(n.parent)||n.type==='group'&&!n.parent)return false;
    if(!n.kids.every(k=>M.get(k)?.parent===n.id)||new Set(n.kids).size!==n.kids.length)return false;
    let i=0;for(let p=n;p.parent;p=M.get(p.parent))if(++i>400)return false;
  }
  return d.x.every(e=>Array.isArray(e)&&M.has(e[0])&&M.has(e[1]));
}
const num=v=>Number.isFinite(v)?v:0;
/* Keep only known fields, as plain values: a file can come from anyone. */
const tidy=n=>({id:n.id,type:n.type,label:n.label,info:Object.fromEntries(Object.entries(n.info).slice(0,60).map(([k,v])=>[k,String(v)])),rel:String(n.rel||''),parent:n.parent||null,kids:[...n.kids],x:num(n.x),y:num(n.y),tx:num(n.tx),ty:num(n.ty),w:num(n.w)||76,
  ...(/^Q\d+$/.test(n.q)?{q:n.q}:{}),...(Array.isArray(n.pin)&&n.pin.length===2&&n.pin.every(Number.isFinite)?{pin:n.pin}:{}),...(Array.isArray(n.miss)?{miss:n.miss.map(String)}:{}),...(n.ran&&typeof n.ran==='object'?{ran:{...n.ran}}:{}),...Object.fromEntries(['done','warn','shared','weak','shut'].filter(k=>n[k]).map(k=>[k,true]))});
function load(d,name,stamp){
  N=new Map(d.n.map(n=>[n.id,{...n,busy:false,born:performance.now()}]));X=d.x.map(e=>[e[0],e[1],String(e[2]||'')]);
  openCase=name;clean=stamp??sig();auto=true;last=null;fields();layout();stat();
}
function openIt(name){
  if(scans)throw Error('Wait for the scan to finish');
  const c=all().find(c=>c.name===name);if(!c)throw Error('That case is no longer saved here');
  if(!sound(c))throw Error('This case is damaged and cannot be opened. Export it to keep its notes.');
  wipe();load(c,name);return c;
}
function bringBack(){
  if(!before)throw Error('There is no earlier graph to bring back');
  if(scans)throw Error('Wait for the scan to finish');
  const b=before;before=null;wipe();load(b,b.open&&all().some(c=>c.name===b.open)?b.open:null,b.clean);
}
const attempt=f=>()=>{try{f()}catch(e){toast(e.message)}draw()};

/* files */
const fname=s=>'tracepoint-'+(s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,60)||'case')+'.json';
const toFile=(o,n)=>save(new Blob([JSON.stringify(o)],{type:'application/json'}),n);
const exportOne=c=>{flush();const d=all().find(x=>x.name===c.name)||c;toFile({tracepoint:1,...d},fname(c.name))};
async function importFiles(files){
  let got=0;const bad=[];
  for(const f of files){
    try{
      if(f.size>6e6)throw 0;
      const d=JSON.parse(await f.text()),l=Array.isArray(d.cases)?d.cases:[d];if(!l.length||!l.every(sound))throw 0;
      const add=[];for(const c of l){let name=(typeof c.name==='string'&&c.name.trim()||f.name.replace(/\.json$/i,'')||'Imported case').slice(0,120);const base=name;name=uniq(name);for(let i=2;add.some(x=>x.name===name);i++)name=uniq(`${base} (${i})`);
        add.push({name,notes:typeof c.notes==='string'?c.notes:'',at:Number.isFinite(c.at)&&c.at>0&&c.at<8e15?c.at:Date.now(),n:c.n.map(tidy),x:c.x.map(e=>[e[0],e[1],String(e[2]||'')])})}
      flush();if(!store.set('cases',[...add,...all()])){bad.push(f.name+': '+FULL);continue}
      got+=add.length;
    }catch{bad.push(f.name+' is not a Tracepoint case, or it is damaged')}
  }
  draw();told.textContent=[got&&plural(got,'case')+' added',...bad].filter(Boolean).join('. ');if(got)toast(plural(got,'case')+' added');
}

/* The graph as a small dot matrix. Positions are worked out again here, so it looks the same whatever screen it was saved on. */
function spots(list){
  const M=new Map(list.map(n=>[n.id,n])),seen=new Set(),P=new Map(),E=[];
  const kid=n=>(n.kids||[]).map(k=>M.get(k)).filter(k=>k&&!seen.has(k.id));
  const weigh=n=>{seen.add(n.id);const k=kid(n);return{n,k:k.map(weigh)}},sum=t=>t.s=t.k.reduce((a,c)=>a+sum(c),0)||1;
  const R=list.filter(n=>!M.has(n.parent)).map(weigh),many=R.length>1?1:0,T=R.reduce((a,t)=>a+sum(t),0);
  const put=(t,d,a,b,p)=>{const m=(a+b)/2;P.set(t.n.id,[Math.cos(m)*d,Math.sin(m)*d,t.n]);if(p)E.push([p,t.n.id]);for(const c of t.k){const w=(b-a)*c.s/t.s;put(c,d+1,a,a+w,t.n.id);a+=w}};
  let a=-2.6;for(const t of R){const w=6.283*t.s/T;put(t,many,a,a+w);a+=w}
  return{P,E};
}
function dots(c,list,u,k=1){
  const W=c.clientWidth,H=c.clientHeight;if(!W||!H)return;
  const r=Math.min(2,devicePixelRatio);c.width=W*r;c.height=H*r;const x=c.getContext('2d');x.scale(r,r);
  const cols=Math.floor(W/u),rs=Math.floor(H/u),ox=(W-cols*u)/2,oy=(H-rs*u)/2,L=new Map(),{P,E}=spots(Array.isArray(list)?list:[]);
  const m=Math.max(1,...[...P.values()].map(p=>Math.hypot(p[0],p[1]))),cell=p=>[(cols-1)/2+p[0]/m*(cols-3)/2,(rs-1)/2+p[1]/m*(rs-3)/2],set=(i,j,v)=>{const q=Math.round(j)*cols+Math.round(i);if((L.get(q)||0)<v)L.set(q,v)};
  for(const[a,b]of E){const A=cell(P.get(a)),B=cell(P.get(b)),s=Math.ceil(Math.hypot(A[0]-B[0],A[1]-B[1]))*2;for(let i=0;i<=s;i++)set(A[0]+(B[0]-A[0])*i/s,A[1]+(B[1]-A[1])*i/s,1)}
  for(const p of P.values())set(...cell(p),!p[2].parent?4:p[2].type==='group'?2:3);
  for(let j=0;j<rs;j++)for(let i=0;i<cols;i++){
    const v=L.get(j*cols+i)||0,on=v&&Math.hypot(i/cols-.5,j/rs-.5)*1.42<=k;
    x.fillStyle=on?['','#74747b','#a3a3aa','#e6e6e3','#fff'][v]:'#2a2a2f';x.beginPath();x.arc(ox+(i+.5)*u,oy+(j+.5)*u,u*(on?[0,.2,.3,.42,.6][v]:.13),0,6.3);x.fill();
  }
}

/* page */
const big=h('canvas',{className:'w-big'}),cap=h('p',{className:'w-cap'}),said=h('p',{className:'w-said'}),told=h('p',{className:'w-told'}),acts=h('div',{className:'w-acts'}),backRow=h('div',{className:'w-back'}),room=h('p',{className:'dim w-room'}),tools=h('div',{className:'k-bar'});
big.setAttribute('role','img');said.setAttribute('role','status');told.setAttribute('role','status');
const file=h('input',{type:'file',accept:'.json,application/json',multiple:true,hidden:true,onchange:async()=>{await importFiles([...file.files]);file.value=''}});
cn.id='w-name';nt.id='w-notes';cn.placeholder='For example, fake shop investigation';nt.placeholder='What you found, what to check next';cn.maxLength=120;cn.autocomplete='off';
cl.className='w-list';
V.cases.el.querySelector('.in').append(
  h('section',{className:'w-now'},h('div',{className:'w-pic'},big,cap),h('div',{className:'w-form'},h('label',{textContent:'Case name',htmlFor:'w-name'}),cn,h('label',{textContent:'Notes',htmlFor:'w-notes'}),nt,said,acts)),backRow,
  h('div',{className:'w-head'},h('h2',{textContent:'Saved cases'}),tools),told,cl,room,
  kit.note('Cases are kept only in this browser, on this device. Clearing your browsing data removes them, private windows forget them when closed, and Safari can clear them if you do not come back for a week. Export any case you want to keep.'),file);
let anim=0;
function paint(sweep){
  cancelAnimationFrame(anim);const l=[...N.values()],u=big.clientWidth<420?7:8;
  if(!sweep||calm()||!l.length)return dots(big,l,u);
  const t0=performance.now(),f=t=>{const k=Math.min(1,Math.max(0,(t-t0)/(mode==='cinematic'?900:420)));dots(big,l,u,k);if(k<1)anim=requestAnimationFrame(f)};anim=requestAnimationFrame(f);
}
function state(){
  const c=things([...N.values()]),r=roots().map(n=>n.label);
  cap.textContent=c?`On the graph now: ${plural(c,'item')}, from ${r.slice(0,2).join(' and ')}${r.length>2?` and ${r.length-2} more`:''}`:'The graph is empty. Trace something first, or save notes on their own.';
  big.classList.toggle('none',!c);big.ariaLabel=c?`Dot picture of the current graph, ${plural(c,'item')}`:'Empty graph';
  said.textContent=trouble||(scans?'A scan is running. You can save when it finishes.':edited?'Saving notes':openCase?(cn.value.trim()!==openCase?'The new name is not saved yet. Tap Save changes to keep it.':clean!==sig()?'The graph has changed since you saved. Tap Save changes to keep it.':`Everything is saved in “${openCase}”.`)+(saidAt?` Last saved ${saidAt}.`:''):cn.value||nt.value?'Not a saved case yet. Your name and notes are kept as a draft on this device'+(saidAt?`, last saved ${saidAt}.`:'.'):'Notes save themselves as you type.');
}
const flat=(s,f,c)=>{const b=btn(s,f,c);return b};
function draw(sweep){
  state();
  acts.replaceChildren(flat(openCase?'Save changes':'Save case',attempt(()=>toast('Saved “'+saveCase()+'”')),'pri'),...(openCase?[btn('Save as new',attempt(()=>toast('Saved “'+saveCase(true)+'”')))]:[]),...(N.size?[btn('Open the graph',()=>go('graph')),btn('Clear graph',attempt(()=>{if(scans)throw Error('Wait for the scan to finish');wipe();toast('Graph cleared')}))]:[]));
  backRow.replaceChildren(...(before?[h('span',{textContent:`The graph you had before (${plural(things(before.n),'item')}) is still here until you close this page.`}),btn('Bring it back',attempt(bringBack))]:[]));backRow.hidden=!before;
  drawList();paint(sweep===true);
}
function drawList(){
  const l=all(),R=[...l.map(c=>({c})),...ghosts.map(c=>({c,gone:true}))].sort((a,b)=>(b.c.at||0)-(a.c.at||0));
  tools.replaceChildren(btn('Import a file',()=>file.click()),...(l.length>1?[btn('Export all',()=>{flush();toFile({tracepoint:1,cases:all()},'tracepoint-cases.json')})]:[]));
  cl.replaceChildren(...(R.length?R.map(row):[h('div',{className:'w-none'},h('p',{textContent:'No saved cases yet. Trace something, give it a name above, then tap Save case.'}),h('div',{className:'k-bar'},btn('Trace example.com',()=>trace('example.com')),btn('Import a file',()=>file.click())))]));
  room.textContent=l.length?`${plural(l.length,'case')}, using ${bytes(sizeOf(l))} of the roughly 5 MB a browser allows.`:'';
  cl.querySelectorAll('canvas').forEach(c=>dots(c,c.w_,4));
}
function row({c,gone}){
  if(gone)return h('div',{className:'w-row gone'},h('p',{textContent:`Deleted “${c.name}”.`}),btn('Undo',attempt(()=>{const back={...c,name:uniq(c.name)};if(!store.set('cases',[back,...all()]))throw Error(FULL);ghosts=ghosts.filter(g=>g!==c);if(c===wasOpen&&!openCase){flush();openCase=back.name;clean=wasClean;fields()}toast('Case is back')})));
  const t=h('canvas',{ariaHidden:'true'});t.w_=c.n;const pic=h('button',{type:'button',className:'w-thumb',ariaLabel:'Open '+c.name,onclick:()=>show1(c.name)},t);
  if(renaming===c.name){
    const i=h('input',{value:c.name,ariaLabel:'New name',maxLength:120}),done=()=>{const s=i.value.trim();if(!s)return toast('Type a name');
      if(s!==c.name){if(all().some(x=>x.name===s))return toast('Another case already has that name');flush();const l=all(),o=l.find(x=>x.name===c.name);if(!o)return toast('That case is no longer saved here');o.name=s;if(!store.set('cases',l))return;if(openCase===c.name){openCase=s;cn.value=s}}
      renaming='';draw()};
    i.onkeydown=e=>{if(e.key==='Enter')done();if(e.key==='Escape'){renaming='';drawList()}};
    requestAnimationFrame(()=>{i.focus();i.select()});
    return h('div',{className:'w-row edit'},pic,h('div',{className:'w-ren'},i,h('div',{className:'k-bar'},btn('Save name',done,'pri'),btn('Cancel',()=>{renaming='';drawList()}))));
  }
  const note=(c.notes||'').trim().split('\n')[0];
  return h('div',{className:'w-row'},pic,h('div',{className:'w-txt'},h('h3',{},c.name,openCase===c.name&&h('span',{className:'tag',textContent:'Open now'})),h('p',{textContent:`${when(c.at)}, ${things(c.n)?plural(things(c.n),'item'):'notes only'}, ${bytes(sizeOf(c))}`}),note&&h('p',{className:'w-note',textContent:note})),
    h('div',{className:'w-do'},btn('Open',()=>show1(c.name)),btn('Rename',()=>{renaming=c.name;drawList()}),btn('Export',()=>exportOne(c)),btn('Delete',attempt(()=>{
      flush();const l=all(),o=l.find(x=>x.name===c.name);if(!o||!store.set('cases',l.filter(x=>x!==o)))return;
      ghosts.push(o);requestAnimationFrame(()=>[...cl.querySelectorAll('.w-row.gone')].find(e=>e.textContent.includes('“'+o.name+'”'))?.querySelector('button').focus());if(openCase===o.name){wasOpen=o;wasClean=clean;openCase=null;clean='';fields()}
    }))));
}
let wasOpen=null,wasClean='';
const show1=name=>{try{const c=openIt(name);if(c.n.length)go('graph');else draw();toast(`Opened “${name}”`)}catch(e){toast(e.message)}};
V.cases.show=()=>{ghosts=[];renaming='';told.textContent='';if(!edited)fields();draw(true)};
V.cases.hide=()=>{flush()};
let seen='';setInterval(()=>{if(cur!=='cases'||document.hidden)return;const s=sig()+scans;if(s!==seen){seen=s;if(!renaming)draw()}},1000);
addEventListener('storage',e=>{if(e.key==='tp_cases'&&cur==='cases'&&!renaming)draw()});
new ResizeObserver(()=>{if(cur==='cases'){paint();cl.querySelectorAll('canvas').forEach(c=>dots(c,c.w_,4))}}).observe(big);

/* ================= Console ================= */
const isIP=s=>/^\d{1,3}(\.\d{1,3}){3}$/.test(s)||(/^[\da-f:]+$/i.test(s)&&(s.match(/:/g)||[]).length>1),isT=s=>isIP(s)||/^([a-z0-9_-]+\.)+[a-z][a-z0-9-]+$/i.test(s);
const onGraph=a=>{const s=a.trim().toLowerCase(),n=rows().find(n=>n.label.toLowerCase()===s);if(!n)throw Error(a?`“${a}” is not on the graph. Type show to see what is.`:'Say which one, for example: info example.com');return n};
const kids1=(v,t)=>{const r=rows().find(n=>n.label===parse(v)?.v);return r?rows().filter(n=>n.type===t&&rootOf(n)===rootOf(r)):[]};

/* Commands for pages that have none of their own. tool() pages add themselves, and win if the name is the same. */
const EXTRA={
  report:['check a site for weak spots',a=>ACT.report.run(a)],
  intel:['has a site or server been reported',a=>ACT.intel.run(a)],
  breaches:['past data breaches of a site',async a=>{const s=await ACT.breach.run(a),l=kids1(a,'breach');return[s,...l.map(n=>`${n.label}  ${n.info.Date||''}  ${n.info.Accounts||'?'} accounts`)].join('\n')}],
  archive:['when the Internet Archive first saved a site',a=>ACT.arch.run(a)],
  link:['check a link for tricks without opening it',a=>ACT.link.run(a)],
  exploits:['flaws in a product that attackers have used',a=>ACT.vulns.run(a)],
  info:['everything known about one item',a=>{const n=onGraph(a);return[`Kind  ${NAME[n.type]||n.type}`,n.rel&&`Found as  ${n.rel}`,upx(n)&&`Found from  ${upx(n).label}`,...Object.entries(n.info).map(([k,v])=>`${k}  ${v}`)].filter(Boolean).join('\n')}],
  undo:['bring back the graph you had before',()=>{bringBack();return`The earlier graph is back: ${plural(rows().length,'item')}`}],
  save:['save the graph as a case',a=>{const nm=a||openCase;if(!nm)throw Error('Give it a name, for example: save my case');flush();if(nm!==openCase){const keep=nt.value;cn.value=nm;const s=saveCase(!!openCase);nt.value=keep;return`Saved as “${s}”`}cn.value=openCase;return`Saved “${saveCase()}”`}],
  cases:['list saved cases',()=>all().map(c=>`${c.name}  ${plural(things(c.n),'item')}  ${when(c.at)}`).join('\n')||'No saved cases yet. Type save and a name to make one.'],
  load:['open a saved case',a=>{const c=all().find(c=>c.name.toLowerCase()===a.toLowerCase());if(!c)throw Error(a?`No saved case called “${a}”. Type cases to see them.`:'Say which case. Type cases to see them.');openIt(c.name);return`Opened “${c.name}”: ${plural(rows().length,'item')}`}],
  note:['add a line to your notes',a=>{if(!a)return nt.value||'No notes yet. Add one like this: note check the mail server';nt.value+=(nt.value&&!nt.value.endsWith('\n')?'\n':'')+a;edited=true;if(!flush())throw Error(trouble);return'Added to '+(openCase?`the notes in “${openCase}”`:'your draft notes')}],
  open:['go to a page',a=>{const l=MODS.flatMap(g=>g[1]),s=a.toLowerCase(),m=l.find(x=>x[0]===s||x[1].toLowerCase()===s)||(s&&l.find(x=>x[1].toLowerCase().includes(s)));if(!m)throw Error('No page by that name. Type open, then tap a suggestion.');go(m[0]);return'Opened '+m[1]}],
  history:['commands you typed, or history clear',a=>{if(a==='clear'){past=[];at=0;store.set('hist',[]);return'History cleared'}return past.slice(-40).join('\n')||'No commands yet'}]
};
for(const k in EXTRA)CMD[k]??=EXTRA[k];
const SET=[['Investigate',{trace:'example.com',scan:'example.com',report:'example.com',company:'Toyota',breaches:'adobe.com',archive:'example.com'}],['Security',{intel:'example.com',link:'http://login-update.example.com',exploits:'Chrome'}],['Work with results',{show:'ip',find:'mail',info:'example.com',expand:'example.com',findings:'',layout:'circle',graph:'',reset:'',undo:''}],['Saved',{save:'my case',cases:'',load:'my case',note:'check the mail server'}],['Console',{help:'',open:'cams',history:'',clear:''}]];
const toolOf=k=>Object.values(TOOLS).find(t=>t.cmd===k);
const meta=k=>{
  const t=toolOf(k);if(t)return{g:gName[t.group]||t.group||'Tools',eg:t.examples?.[0]||'',ask:t.ask,page:t.id,free:!!t.empty,egs:t.examples||[]};
  const s=SET.find(s=>Object.hasOwn(s[1],k)),eg=s?.[1][k]||'';return{g:s?.[0]||'More',eg,free:!eg||['show','help','cases'].includes(k),page:{breaches:'graph',archive:'graph',exploits:'vulns',trace:'graph',show:'results',find:'results',expand:'graph',findings:'results',save:'cases',cases:'cases',load:'graph',note:'cases',undo:'graph',info:'graph'}[k]||(ACT[k]?.open),egs:eg?[eg]:[]};
};
const groups=()=>{const m=new Map(SET.slice(0,2).map(s=>[s[0],[]]));for(const k of Object.keys(CMD)){const g=meta(k).g;m.has(g)||m.set(g,[]);m.get(g).push(k)}
  const end=['Work with results','Saved','Console'];return[...[...m].filter(x=>x[1].length&&!end.includes(x[0])),...end.filter(e=>m.has(e)).map(e=>[e,m.get(e)])]};
const about=k=>String(CMD[k][0]||'');
CMD.help=['list commands, or explain one: help trace',a=>{
  a=a.toLowerCase();
  if(a){if(!Object.hasOwn(CMD,a))throw Error(`No command called “${a}”. Type help to see them all.`);const m=meta(a);return[`Command  ${a}`,`What it does  ${about(a)}`,m.ask&&`It needs  ${m.ask}`,`Example  ${(a+' '+m.eg).trim()}`].filter(Boolean).join('\n')}
  const G=groups(),L=l=>(l+' '+meta(l).eg).trim(),w=Math.min(34,Math.max(...G.flatMap(g=>g[1]).map(k=>L(k).length)))+2;
  return G.map(([g,l])=>g+'\n'+l.map(k=>'  '+L(k).padEnd(w)+(L(k).length>=w?'  ':'')+about(k)).join('\n')).join('\n\n');
}];

let past=store.get('hist',[]);if(!Array.isArray(past))past=[];past=past.filter(s=>typeof s==='string');
let at=past.length,kept='',held='',sugg=[],turn=null,running=0;
const chips=h('div',{className:'c-sugg',ariaLabel:'Suggestions'}),runB=h('button',{type:'submit',className:'pri',textContent:'Run'}),upB=ib('down','Earlier command',()=>back(-1));upB.classList.add('c-up');
chips.setAttribute('role','group');term.setAttribute('role','log');term.tabIndex=0;term.ariaLabel='Results';
tin.placeholder='Type a command';tin.enterKeyHint='go';tin.setAttribute('autocorrect','off');
const line=h('form',{className:'c-line',onsubmit:e=>{e.preventDefault();const s=tin.value;tin.value='';exec1(s)}},h('span',{className:'c-gt',textContent:'>',ariaHidden:'true'}),tin,upB,runB);
const topbar=h('div',{className:'c-top'},btn('Help',()=>exec1('help')),btn('Copy all',()=>clip([...term.querySelectorAll('.c-run')].map(e=>'> '+e.l_+'\n'+(e.t_||'')).join('\n\n'))),btn('Clear',()=>{CMD.clear[1]();blank()}));
const plate=h('div',{className:'c-plate'},topbar,term,chips,line);
V.console.el.querySelector('.in').append(plate);
const clip=s=>s?navigator.clipboard.writeText(s).then(()=>toast('Copied'),()=>toast('This browser blocked copying. Select the text instead.')):toast('Nothing to copy yet');

/* A command as a tappable line: full ones run, unfinished ones go to the prompt. */
const tap=(s,run)=>{if(run){tin.value='';exec1(s)}else{tin.value=s+' ';tin.focus();suggest()}};
const usage=k=>{const m=meta(k),b=h('button',{type:'button',className:'c-use',onclick:()=>{tin.value=(k+' '+m.eg).trim();held='';tin.focus();if(m.eg)tin.setSelectionRange(k.length+1,tin.value.length);suggest()}},h('span',{className:'c-cmd'},h('b',{textContent:k}),m.eg&&' '+m.eg),h('span',{className:'c-about',textContent:about(k)}));return b};
function blank(){
  if(term.querySelector('.c-run'))return;
  term.replaceChildren(h('div',{className:'c-hello'},h('p',{textContent:'Tap a line to put it in the prompt, change it if you like, then run it.'}),...['trace','company','link','show','note','help'].filter(k=>CMD[k]).map(usage)));
}
/* Lines whose parts are set apart by two spaces, or that read "name: value", become aligned columns. */
function format(text){
  const L=text.split('\n'),cut=L.slice(0,400),out=[];let cur1=null;
  const cells=s=>{if(/^\s|^$/.test(s))return null;let c=s.trimEnd().split(/\s{2,}|\t+/);if(c.length>1)return c;const m=s.match(/^([^:]{1,26}): (.+)$/);return m?[m[1],m[2]]:null};
  cut.forEach((s,i)=>{
    let c=cells(s);if(c&&!/\s{2,}|\t/.test(s)){const q=j=>cells(cut[j]||'')?.length===2;if(!q(i-1)&&!q(i+1))c=null}
    if(c&&c.length<=6){
      if(!cur1||cur1.n!==c.length){cur1={n:c.length,e:h('div',{className:'c-tab'})};cur1.e.style.gridTemplateColumns=`repeat(${c.length-1},fit-content(${Math.floor(88/c.length)}%)) minmax(0,1fr)`;out.push(cur1.e)}
      c.forEach((v,j)=>cur1.e.append(h('span',{className:j?'':'k'},val(v))));
    }else{cur1=null;out.push(h('div',{className:'c-ln'},isT(s.trim())?val(s.trim()):s||'\u00a0'))}
  });
  if(L.length>400)out.push(h('div',{className:'c-ln dim',textContent:`Showing 400 of ${L.length} lines. Copy gives you all of them.`}));
  return out;
}
const val=s=>isT(s)?h('button',{type:'button',className:'c-val',textContent:s,title:'See what you can do with '+s,onclick:()=>{held=s;tin.value='';suggest();chips.scrollLeft=0}}):s;
const near=(a,b)=>{let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=q}return p[b.length]};

async function exec1(raw){
  let s=raw.trim();if(!s)return tin.focus();
  const split=()=>{const i=s.search(/\s/);return[(i<0?s:s.slice(0,i)).toLowerCase(),i<0?'':s.slice(i).trim()]};let[c,a]=split(),hint='';
  if(!Object.hasOwn(CMD,c)&&!a&&(isT(s)||/^https?:\/\//i.test(s))){hint='Read as: trace '+s;s='trace '+s;[c,a]=split()}
  if(past.at(-1)!==s)past.push(s);past=past.slice(-100);at=past.length;kept=held='';
  if(isT(a))held=a;
  /* anything that may carry a secret stays out of storage, and so does a search that the rules stop */
  store.set('hist',past.filter(x=>!/^\S*(pass|leak|crypt|secret|token|jwt|hash|encode|decode)/i.test(x)&&!tpRules.check(x,'free')&&!tpRules.check(x.replace(/^\S+\s+/,''),'free')));
  term.querySelector('.c-hello')?.remove();
  const body=h('div',{className:'c-body'}),time=h('span',{className:'c-time'}),box=h('section',{className:'c-run'},h('header',{},h('button',{type:'button',className:'c-again',title:'Put this back in the prompt',textContent:'> '+s,onclick:()=>{tin.value=s;tin.focus();suggest()}}),time),body);
  box.l_=s;term.append(box);while(term.children.length>60)term.firstChild.remove();
  const see=()=>{if(box.isConnected)term.scrollTop=box.offsetTop-8};
  const finish=(t,kind,extra)=>{box.t_=t;box.classList.toggle('bad',kind==='bad');body.replaceChildren(...[hint&&h('div',{className:'c-ln dim',textContent:hint}),...(extra||(t?format(t):[h('div',{className:'c-ln dim',textContent:'Done'})]))].filter(Boolean));see()};
  if(!Object.hasOwn(CMD,c)){
    const g=Object.keys(CMD).map(k=>[k.startsWith(c)||c.startsWith(k)?1:near(c,k),k]).sort((x,y)=>x[0]-y[0]).filter(x=>x[0]<=2).slice(0,3).map(x=>x[1]);
    finish(`There is no command called “${c}”.`+(g.length?' Did you mean one of these?':' Type help to see them all.'),'bad');body.append(h('div',{className:'c-acts'},...(g.length?g.map(k=>{const l=(k+' '+a).trim();return btn(l,()=>tap(l,!!a||meta(k).free))}):[btn('help',()=>exec1('help'))])));suggest();return see();
  }
  const wait=kit.wait('Working');body.append(wait);see();suggest();const t0=performance.now();if(!running++)toolBusy('console',1);
  const tick=setInterval(()=>{time.textContent=((performance.now()-t0)/1000).toFixed(0)+' s'},1000);
  try{
    const o=await CMD[c][1](a);if(c==='clear')return blank();
    const t=o==null?'':typeof o==='string'?o:o instanceof Node?o.textContent:JSON.stringify(o,null,1);
    const rich=c==='help'&&!a?groups().map(([g,l])=>h('div',{className:'c-group'},h('h2',{textContent:g}),...l.map(usage))):null;
    finish(t,'',rich);const m=meta(c);
    if(t)body.append(h('div',{className:'c-acts'},btn('Copy',()=>clip(t)),m.page&&V[m.page]&&btn('Open '+nameOf(m.page).toLowerCase(),()=>go(m.page))));see();
  }catch(e){
    const m=e?.name==='TimeoutError'?'That source took too long. Try again in a minute.':e instanceof TypeError||!e?.message||/^\d+$/.test(e.message)?'That source did not answer. Try again in a minute.':e.message;
    finish('Failed: '+m,'bad',[h('div',{className:'c-ln'},h('b',{textContent:'Failed. '}),m)]);
  }finally{clearInterval(tick);const d=(performance.now()-t0)/1000;time.textContent=d<.05?'':d.toFixed(1)+' s';if(!--running)toolBusy('console',0);suggest();see()}
}

/* suggestions, Tab and history */
function options(){
  const v=tin.value.replace(/^\s+/,''),i=v.search(/\s/),K=Object.keys(CMD),full=(k,x)=>({s:(k+' '+x).trim(),run:true}),part=k=>meta(k).free?{s:k,run:true}:{s:k,run:false};
  const targets=()=>[...new Set([...store.get('recent',[]),...rows().filter(n=>['domain','ip'].includes(n.type)).map(n=>n.label)])];
  if(!v){
    if(held){const ip=isIP(held),l=K.filter(k=>{const e=meta(k).eg;return isT(e)&&(ip?isIP(e)||['trace','scan','intel','info','expand'].includes(k):!isIP(e))&&(!['info','expand'].includes(k)||rows().some(n=>n.label.toLowerCase()===held.toLowerCase()))});return l.filter(k=>past.at(-1)!==k+' '+held).slice(0,14).map(k=>full(k,held))}
    return[...(N.size?['show','findings']:[]),...['trace','scan','company','link'],...(N.size?['save']:[]),'help'].filter(k=>CMD[k]).map(part);
  }
  if(i<0){const q=v.toLowerCase();return[...K.filter(k=>k.startsWith(q)),...K.filter(k=>!k.startsWith(q)&&(k.includes(q)||q.length>2&&about(k).toLowerCase().includes(q)))].slice(0,12).map(part)}
  const k=v.slice(0,i).toLowerCase(),a=v.slice(i).trim().toLowerCase();if(!Object.hasOwn(CMD,k))return[];
  const m=meta(k),l=k==='show'?[...new Set(rows().map(n=>n.type))]:k==='layout'?['tree','circle','kind']:k==='open'?MODS.flatMap(g=>g[1]).map(x=>x[0]):k==='help'?K:k==='load'?all().map(c=>c.name):k==='history'?['clear']:['expand','info','find'].includes(k)?rows().filter(n=>k!=='expand'||canExpand(n)).map(n=>n.label):isT(m.eg)?[...targets().filter(t=>isIP(t)===isIP(m.eg)||['trace','scan','intel'].includes(k)),...m.egs]:m.egs;
  return[...new Set(l)].filter(x=>x.toLowerCase().includes(a)&&x.toLowerCase()!==a).sort((x,y)=>y.toLowerCase().startsWith(a)-x.toLowerCase().startsWith(a)).slice(0,12).map(x=>full(k,x));
}
function suggest(){
  turn=null;sugg=options();
  chips.replaceChildren(...sugg.map(o=>{const b=btn(o.run?o.s:o.s+' …',()=>tap(o.s,o.run),'chip');b.ariaLabel=(o.run?'Run ':'Start typing ')+o.s;return b}));chips.hidden=!sugg.length;
}
function back(d){
  if(!past.length)return toast('No earlier commands yet');if(at===past.length)kept=tin.value;
  at=Math.max(0,Math.min(past.length,at+d));tin.value=at===past.length?kept:past[at];suggest();requestAnimationFrame(()=>tin.setSelectionRange(tin.value.length,tin.value.length));
}
tin.oninput=()=>{at=past.length;held='';suggest()};
tin.onkeydown=e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();back(e.key==='ArrowUp'?-1:1)}
  else if(e.key==='Tab'&&!e.shiftKey&&tin.value.trim()&&sugg.length){
    e.preventDefault();turn=turn==null?0:(turn+1)%sugg.length;const o=sugg[turn];tin.value=o.s+(o.run?'':' ');[...chips.children].forEach((b,i)=>b.classList.toggle('on',i===turn));chips.children[turn].scrollIntoView({block:'nearest',inline:'nearest'});
    if(sugg.length===1&&!o.run)suggest();
  }else if(e.key.toLowerCase()==='l'&&e.ctrlKey){e.preventDefault();CMD.clear[1]();blank()}
  else if(e.key==='Escape'){tin.value='';held='';suggest()}
};
V.console.show=()=>{blank();suggest();if(!narrow())tin.focus()};
