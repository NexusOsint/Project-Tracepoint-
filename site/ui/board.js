/* Prompt board: the dock, the tools bar, follow-ups, and saving. Layout and gestures are in menu.js. */
Object.assign(ICON,{more:'M5 12h.01M12 12h.01M19 12h.01',next:'M5 12h13M13 6l6 6-6 6',stop:'M7 7h10v10H7z'});
const LABEL={trace:'Trace graph',report:'Risk report',scan:'Automatic scan',intel:'Threat reputation',breach:'Past breaches',arch:'Archive history',company:'Company map',link:'Link inspector',vulns:'Exploited software'};
const label=a=>TOOLS[a]?.name||LABEL[a]||nameOf(ACT[a].open);
const isPhone=()=>innerWidth<=760;
bx.shown=new Map();   // page id -> the step whose full result it is showing

/* ---------- follow-ups ----------
   Built from ACT, so a tool added later is offered here with no work: its examples and its
   placeholder say what kind of value it takes. A tool can also state it with kinds:['ip']. */
const kindOf=s=>{
  s=String(s).trim();
  if(/^CVE-\d{4}-\d{4,}$/i.test(s))return'cve';
  if(/^AS\d+$/i.test(s))return'asn';
  if(/^(?:[a-f\d]{32}|[a-f\d]{40}|[a-f\d]{64})$/i.test(s))return'hash';
  if(/^-?\d{1,2}(?:\.\d+)?\s*,\s*-?\d{1,3}(?:\.\d+)?$/.test(s))return'coord';
  if(/^[^\s@]+@[^\s@]+\.[a-z]+$/i.test(s))return'mail';
  if(/^https?:\/\/[^/\s]+\/./i.test(s))return'url';
  return!s||/[\s@]/.test(s)?'text':parse(s)?.type||'text';
};
const NOUN=/company|product|software|place|city|country/i;
const takes=a=>{
  const t=TOOLS[a],ask=String(ACT[a].ask||'');if(t?.kinds)return new Set(t.kinds);
  const s=new Set([...(Array.isArray(t?.examples)?t.examples:[]),...ask.split(/\s+/).map(w=>w.replace(/[,;.]+$/,''))].map(kindOf));s.delete('text');
  if(/\bIPs?\b/i.test(ask))s.add('ip');if(/\b(domain|website)\b/i.test(ask))s.add('domain');if(/\b(link|url)\b/i.test(ask))s.add('url');if(/\bhash\b/i.test(ask))s.add('hash');
  const n=ask.match(NOUN);if(n&&!s.size)s.add(n[0].toLowerCase());return s;
};
const RANK=['dns','cert','sub','whois','header','report','intel','reput','trace','tech','ip','breach','arch','scan','link'];
const rank=a=>{const s=(a+' '+label(a)).toLowerCase(),i=RANK.findIndex(r=>s.includes(r));return i<0?RANK.length:i};
/* every tool that can take v, as {a, v}. The value is trimmed to its site when the tool only takes sites. */
const fits=(v,from)=>{
  const k=kindOf(v),host=k==='url'||k==='mail'?parse(k==='mail'?v.split('@').pop():v):null,noun=k==='text'&&from&&ACT[from]&&String(ACT[from].ask).match(NOUN)?.[0].toLowerCase();
  return Object.keys(ACT).filter(a=>ACT[a].run).map(a=>{const t=takes(a);if(t.has(k)||(noun&&t.has(noun)))return{a,v};if(host&&t.has(host.type))return{a,v:host.v};if(k==='domain'&&TOOLS[a]&&t.has('url'))return{a,v:'https://'+v+'/'};return null}).filter(Boolean).sort((x,y)=>rank(x.a)-rank(y.a));
};
const source=id=>{for(let i=id;i;i=B.n[i].p)if(B.n[i].v)return B.n[i].a};
bx.offers=id=>{
  const n=B.n[id],v=target(id);if(!v)return[];
  const has=new Set([...up1(id),...n.k].map(i=>B.n[i].a+' '+(target(i)||v)));
  const out=(n.found||[]).flatMap(x=>fits(x).filter(o=>['ip','cve'].includes(kindOf(x))?true:o.a!=='scan').slice(0,2).map(o=>({...o,s:label(o.a)+': '+x})));
  return[...fits(v,source(id)).map(o=>({...o,s:label(o.a)})),...out].filter(o=>!has.has(o.a+' '+o.v)).slice(0,14);
};
/* values worth following in a result: addresses, subdomains and flaw numbers it showed. Never guessed. */
bx.finds=(a,v)=>{
  const out=new Set(),me=parse(v.includes('@')?'':v)?.v||'';
  if(a==='trace')rows().filter(n=>n.parent&&rootOf(n).label===me).forEach(n=>['ip','domain'].includes(n.type)&&out.add(n.label));
  else if(TOOLS[a]){
    const el=V[ACT[a].open]?.el.querySelector('.tool-out');
    if(el){const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);for(let c=0;w.nextNode()&&c<3000;c++)for(const m of w.currentNode.data.match(/\bCVE-\d{4}-\d{4,}\b|\b\d{1,3}(?:\.\d{1,3}){3}\b|\b(?:[a-z\d-]+\.)+[a-z]{2,}\b/gi)||[]){const s=/^cve/i.test(m)?m.toUpperCase():m.toLowerCase();if(/^(cve|\d+\.\d+\.\d+\.\d+$)/i.test(s)||(me&&s.endsWith('.'+me)))out.add(s)}}
  }
  out.delete(me);const n={};
  return[...out].filter(s=>{const k=kindOf(s);if(k==='text'||(k==='ip'&&(/^(0|10|127|255|192\.168|169\.254)\./.test(s)||s.split('.').some(x=>+x>255))))return false;return(n[k]=(n[k]||0)+1)<=2});
};
/* sprout follow-ups from a prompt, then run them */
bx.add=async(id,list)=>{
  if(chain)return toast('A branch is running. Stop it first.');
  if(Object.keys(B.n).length>380)return toast('This board is full. Remove a branch first.');
  keep();const ids=list.map(o=>{const i=uid(),n=B.n[i]={t:LABEL[o.a]||label(o.a),i:ICON[o.a]?o.a:{breach:'leak',arch:'sources',trace:'graph'}[o.a]||'prompt',a:o.a,p:id,k:[],x:0,y:0,own:1};if(o.v!==target(id))n.v=o.v;return i});B.n[id].k.unshift(...ids);   // new steps sit nearest, where their results are seen first
  up1(id).forEach(i=>openB(i));mode2='';if(ids.length===1)B.sel=ids[0];paintBoard();frame();
  if(busy.size)return toast('Added. Run it when the current prompt finishes.');
  if(ids.length===1)return exec(ids[0]);
  const c=chain={at:0,of:ids.length,stop:false};let bad=0;
  try{for(const i of ids){if(c.stop)break;if(!B.n[i])continue;c.at++;if(!await exec(i))bad++}}
  finally{chain=false;paintBoard();frame();toast(plural(c.at,'step')+' finished'+(bad?`, ${bad} failed`:''))}
};
/* open the tool's page showing this step's result, running it again if the page has moved on */
bx.open=id=>{
  const n=B.n[id],a=ACT[n.a];if(!a.run)return jump(n);
  const v=target(id);go(a.open);
  if(a.open==='graph'||!v||busy.size||bx.shown.get(a.open)===n.a+' '+v)return;
  a.run(v).then(()=>bx.shown.set(a.open,n.a+' '+v),e=>toast(e.message));
};

/* ---------- dock ---------- */
/* leaving the dock's field puts focus on the prompt, which also closes a phone's keyboard */
const onto=id=>(els.get(id)||stage).focus({preventScroll:true});
const chip=(s,f)=>{const b=btn('',f,'chip');b.append(icon('plus'),s);return b};
const swipe=k=>{const e=h('div',{className:'nexts'},k);e.setAttribute('role','group');e.ariaLabel='Follow-ups';return e};
bx.dock=()=>{
  const id=B.sel,n=B.n[id],a=ACT[n.a],v=target(id),work=busy.has(id),fresh=mode2==='edit'&&a?.run&&n.out&&!n.err,edit=mode2==='edit'&&!fresh,add=mode2==='add'||(!mode2&&!a);
  const el=document.activeElement;if(dock.contains(el)&&el.tagName==='INPUT'&&dock.dataset.k===id+mode2&&!busy.size)return;
  const key=id+mode2,same=dock.dataset.k===key,scroll=same?dock.querySelector('.nexts')?.scrollLeft:0;dock.dataset.k=key;
  const field=(p,s='')=>h('input',{id:'d-in',value:s,placeholder:p,ariaLabel:p,maxLength:300,autocapitalize:'none',autocomplete:'off',spellcheck:false,enterKeyHint:'go'});
  const sub=(s,c='pri')=>h('button',{type:'submit',className:c,textContent:s});
  const f=h('form'),out=[],steps=branchOf(id).filter(i=>ACT[B.n[i].a]?.run).length,done=n.out&&!work,chips=()=>bx.offers(id).map(o=>chip(o.s,()=>bx.add(id,[o])));
  const use=()=>{const s=$('#d-in')?.value.trim();if(s&&s!==v){keep();n.v=s;branchOf(id).forEach(i=>{if(target(i)===s){delete B.n[i].out;delete B.n[i].found}})}const t=target(id);if(!t)$('#d-in')?.focus();else onto(id);return t};
  if(edit)f.append(field('Name this prompt',n.t),sub('Save'));
  else if(add){
    f.append(field(id==='root'?(isPhone()?'Try trace nasa.gov':'Type a prompt, such as trace nasa.gov or cameras in Paris'):'Type a follow-up, or pick one below'),sub('Add'));
    if(id!=='root'){const c=chips();if(c.length){out.push(swipe(c));f.oninput=()=>{const q=$('#d-in').value.trim().toLowerCase();c.forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q))}}}
  }else if(a.run){
    const b=sub(work?'Running':done?'Run again':'Run',done?'':'pri');b.disabled=busy.size>0;
    /* a finished step folds its form away, so more of the board shows; Change brings it back */
    f.hidden=done&&!n.err&&!fresh;f.append(field(a.ask,v),b);
    const r=[done&&!n.err&&btn('Open full result',()=>bx.open(id),'pri'),chain?btn(chain.stop?'Stopping':`Stop, on ${chain.at} of ${chain.of}`,()=>{chain.stop=true;drawDock()}):steps>1&&!work&&btn(`Run branch, ${plural(steps,'step')}`,()=>use()&&execAll(id))].filter(Boolean);
    if(r.length)out.push(h('div',{className:'acts'},r));
    if(done&&!n.err&&!chain){const l=bx.offers(id),top=l.filter((o,i)=>!['scan','trace'].includes(o.a)&&l.findIndex(x=>x.a===o.a)===i).slice(0,3);if(l.length)out.push(swipe([h('span',{textContent:'Next'}),top.length>1&&btn('Branch into '+top.length,()=>bx.add(id,top),'chip all'),...chips()].filter(Boolean)))}
  }else{f.className='wide';f.append(sub(n.a==='go'?'Open this tool':n.a==='layout'?'Show on the graph':'Show on the map'))}
  f.onsubmit=e=>{
    e.preventDefault();const s=$('#d-in')?.value.trim()||'';
    if(edit){onto(id);mode2='';if(s&&s!==n.t){keep();n.t=s;const r=read(s);if(n.own&&r.a&&(r.v||!n.a)){for(const k of['arg','v','out','err','found'])delete n[k];Object.assign(n,r)}}paintBoard()}
    else if(add){
      if(!s)return $('#d-in').focus();onto(id);
      const i=sprout(id,s),m=B.n[i];onto(i);if(!m.a)toast('Added as a note. To make it run, start with a word like trace, scan or cameras.');else if(ACT[m.a]?.run&&target(i)&&!busy.size)exec(i);
    }else if(a.run){if(!s)return $('#d-in').focus();if(use()){mode2='';exec(id)}}
    else jump(n);
  };
  const fold=done&&!n.err&&a?.run,long=done&&n.out.length>(isPhone()?56:62),state=work?'Running on '+v:done?(n.err?'Failed':'Done')+(v?' · '+v:''):n.d||(a?'Not run yet':'Your note');
  dock.classList.toggle('bare',id==='root');
  dock.replaceChildren(...(id==='root'?[]:[h('div',{className:'top'},h('div',{className:'what'},h('strong',{textContent:n.t}),h('small',{textContent:state})),
    ib('branch','Add a follow-up',()=>{mode2=mode2==='add'?'':'add';drawDock();if(mode2)$('#d-in')?.focus()}),ib('edit',fold?'Change what this looks at, or run it again':'Rename',()=>{mode2=mode2?'':'edit';drawDock();$('#d-in')?.select()}),ib('trash','Remove',drop))]),
    ...(long&&!add&&!edit?[h('p',{className:'res',textContent:n.out})]:[]),f,...out);
  if(scroll)dock.querySelector('.nexts')?.scrollTo(scroll,0);
};

/* ---------- save and load ---------- */
const stamp=()=>'tracepoint-board-'+new Date().toISOString().slice(0,10);
const saveFile=()=>save(new Blob([JSON.stringify({app:'tracepoint-board',version:1,board:B},null,1)],{type:'application/json'}),stamp()+'.json');
/* A file can hold anything, so rebuild the board from known fields only */
function clean(x){
  const b=x?.app==='tracepoint-board'?x.board:null;if(!b||typeof b.n!=='object'||!okBoard(b))return null;
  const str=(s,m)=>typeof s==='string'?s.slice(0,m):undefined,num=v=>Number.isFinite(v)?Math.max(-1e5,Math.min(1e5,v)):0,n={},seen=[];
  const walk=(id,p)=>{const o=b.n[id];seen.push(id);if(seen.length>600)throw Error('full');
    const m=n[id]={t:str(o.t,300),i:Object.hasOwn(ICON,o.i)?o.i:'prompt',d:str(o.d,300),p,k:o.k.map(String),x:num(o.x),y:num(o.y),open:!!o.open};if(o.own)m.own=1;
    if(typeof o.a==='string'&&Object.hasOwn(ACT,o.a))Object.assign(m,{a:o.a,arg:str(o.arg,80)});
    for(const[k,l]of[['v',2000],['out',2000]])if(str(o[k],l))m[k]=str(o[k],l);if(o.err)m.err=true;if(Array.isArray(o.found))m.found=o.found.filter(s=>typeof s==='string').slice(0,8);
    o.k.forEach(k=>walk(k,id))};
  try{walk('root')}catch{return null}
  return JSON.parse(JSON.stringify({n,links:b.links.map(l=>[l[0],l[1]]).slice(0,400),sel:b.sel}));
}
const pickFile=h('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async()=>{
  const f=pickFile.files[0];pickFile.value='';if(!f)return;if(busy.size)return toast('Wait for the prompt to finish');
  let b=null;try{if(f.size<4e6)b=clean(JSON.parse(await f.text()))}catch{}
  if(!b)return toast('That file is not a saved board');
  keep();B=b;mode2='';paintBoard();frame();toast('Board opened. Undo brings the last one back.');
}});
async function savePicture(){
  await document.fonts.ready;place();const ids=seenB(),pad=48,X=ids.map(i=>want.get(i).x),x0=Math.min(...X)-pad,y0=Math.min(...ids.map(i=>want.get(i).y-hOf(i)/2))-pad,w=Math.max(...X)+NW+pad-x0,H=Math.max(...ids.map(i=>want.get(i).y+hOf(i)/2))+pad+22-y0;
  const k=Math.min(2,Math.sqrt(16e6/(w*H)),8000/w,8000/H),c=h('canvas',{width:Math.round(w*k),height:Math.round(H*k)}),g=c.getContext('2d'),sans=getComputedStyle(document.body).fontFamily;
  g.fillStyle='#060607';g.fillRect(0,0,c.width,c.height);g.scale(k,k);g.translate(-x0,-y0);
  const path=new Set(up1(B.sel)),line=(a,b,on,dots)=>{g.strokeStyle=on?'#f3f3f0':'#6a6a72';g.lineWidth=on?2:1.5;g.setLineDash(dots?[2,6]:[]);const p=want.get(b);g.stroke(new Path2D(bend(a,want.get(a),p.x,p.y)));g.setLineDash([]);g.fillStyle=g.strokeStyle;g.beginPath();g.arc(p.x,p.y,4,0,7);g.fill()};
  for(const i of ids)if(i!=='root')line(B.n[i].p,i,path.has(i));for(const[a,b]of B.links)if(ids.includes(a)&&ids.includes(b))line(a,b,false,true);
  /* write s in at most n lines of width m, ending in an ellipsis if it is cut */
  const text=(s,x,y,m,n,lh)=>{const fit=s=>{if(g.measureText(s).width<=m)return s;while(s&&g.measureText(s+'…').width>m)s=s.slice(0,-1);return s+'…'};
    let l='',r=s.split(/\s+/);for(;n>1&&r.length;){const t=l?l+' '+r[0]:r[0];if(l&&g.measureText(t).width>m){g.fillText(l,x,y);y+=lh;l='';n--}else{l=t;r.shift()}}g.fillText(fit([l,...r].filter(Boolean).join(' ')),x,y)};
  for(const i of ids){
    const n=B.n[i],p=want.get(i),q=hOf(i),y=p.y-q/2,on=i===B.sel;g.fillStyle=on?'#f3f3f0':'#18181b';g.strokeStyle=on||path.has(i)?'#f3f3f0':'#4a4a51';g.lineWidth=1;g.beginPath();g.roundRect(p.x,y,NW,q,18);g.fill();g.stroke();
    const ink=on?'#0a0a0b':'#f3f3f0',dim=on?'#4a4a4f':'#a3a3aa',v=target(i),tall1=q<70,ty=tall1?y+35:y+28;
    g.save();g.translate(p.x+16,ty-15);g.scale(20/24,20/24);g.strokeStyle=ink;g.lineWidth=1.8;g.lineCap=g.lineJoin='round';g.stroke(new Path2D(ICON[n.i]||ICON.prompt));g.restore();
    g.fillStyle=ink;g.font='500 15px '+sans;{const two=q<70&&g.measureText(n.t).width>NW-62;text(n.t,p.x+46,ty-(two?9:0),NW-62,two?2:1,19)}
    if(n.out){g.font='600 15px '+sans;text(n.out,p.x+16,y+54,NW-32,2,20)}
    if(n.out||n.v){g.fillStyle=dim;g.font='400 13px '+sans;text(n.out?(n.err?'Failed':'Done')+(v?' · '+v:''):v,p.x+16,y+q-13,NW-32,1)}
  }
  g.fillStyle='#a3a3aa';g.font='500 13px '+sans;g.fillText('Tracepoint by Overfell',x0+pad,y0+H-20);
  c.toBlob(b=>b?save(b,stamp()+'.png'):toast('This browser would not make the picture'));
}

/* ---------- tools ---------- */
const canEdit=()=>!busy.size||(toast('Wait for the prompt to finish'),false);
const menu=h('div',{className:'bmenu',hidden:true},[['photo','Save as a picture',savePicture],['cases','Save as a file',saveFile],['plus','Open a saved file',()=>pickFile.click()],['branch','Tidy up',()=>{keep();for(const i in B.n)B.n[i].x=B.n[i].y=0;paintBoard();frame()}],['reset','Start over',()=>{if(!canEdit())return;keep();B=freshBoard();mode2='';paintBoard();frame();toast('Starting board restored. Undo brings yours back.')}]].map(([k,s,f])=>h('button',{type:'button',onclick:()=>{bx.menu(false);f()}},icon(k),s)));
const more=ib('more','Save, open or reset the board',()=>bx.menu(menu.hidden));more.setAttribute('aria-expanded',false);
bx.menu=on=>{menu.hidden=!on;more.setAttribute('aria-expanded',on);if(on)menu.firstChild.focus()};
menu.onkeydown=e=>{if(e.key==='Escape'){bx.menu(false);more.focus()}};
for(const[k,s,f,id]of[['undo','Undo',()=>step(past,next),'b-undo'],['redo','Redo',()=>step(next,past),'b-redo'],['minus','Zoom out',()=>zoomB(.8)],['plus','Zoom in',()=>zoomB(1.25)],['fit','Show the whole board',()=>frame(true)]]){const b=ib(k,s,f);if(id)b.id=id;bt.append(b)}
bt.append(more);V.board.el.append(menu,pickFile);
