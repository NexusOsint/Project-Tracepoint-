'use strict';
/* Icons, what a prompt can do, and the prompt board. The shell (shell.js) draws the frame around it. */

/* ---------- icons ---------- */
const ICON={
  home:'M4 11l8-7 8 7v9h-5v-6H9v6H4z',board:'M3 9h6v6H3zM15 3h6v5h-6zM15 16h6v5h-6zM9 12c4 0 2-6.500 6-6.500M9 12c4 0 2 6.500 6 6.500',graph:'M12 9v6M10 6L6 16M14 6l4 10M12 3a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM5 16a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM19 16a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  company:'M4 21V4h9v17M13 9h7v12M2 21h20M7 8h3M7 12h3M7 16h3M16 13h1M16 17h1',scan:'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',results:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',report:'M6 3h9l4 4v14H6zM9 12l2 2 4-4M9 18h6',bulk:'M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 16.500l9 5 9-5',
  link:'M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1',intel:'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM12 8v5M12 16h.01',vulns:'M12 4l9 16H3zM12 10v4M12 17h.01',
  cams:'M3 8l12-4 2 6-12 4zM17 6l4-1 1 4-4 1M8 13v7M5 20h6',sun:'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19',coord:'M12 21s7-6.200 7-11.500A7 7 0 005 9.500C5 14.800 12 21 12 21zM12 7a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',photo:'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 4M15.500 9h.01',
  crypt:'M5 11h14v10H5zM8 11V8a4 4 0 018 0v3M12 15v2',encode:'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',leak:'M8 10a4 4 0 100 8 4 4 0 000-8zM11 11l9-8M16 6.500l3 3',console:'M3 5h18v14H3zM7 10l3 2.500L7 15M12 15h5',cases:'M3 7h7l2 2h9v11H3z',settings:'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',sources:'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0',
  mods:'M4 7h16M4 12h16M4 17h10',fold:'M4 5h16v14H4zM10 5v14',down:'M6 9l6 6 6-6',prompt:'M4 5h16v11H10l-5 4v-4H4z',plus:'M12 5v14M5 12h14',minus:'M5 12h14',fit:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',undo:'M9 6L4 11l5 5M4 11h10a5 5 0 010 10h-2',redo:'M15 6l5 5-5 5M20 11H10a5 5 0 000 10h2',edit:'M4 20l1-4L16 5l3 3L8 19z',trash:'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',branch:'M6 3v18M6 13c0-5 12-1 12-7M15 8l3-3 3 3',reset:'M4 5v5h5M5 10a8 8 0 111 6'
};
const NS='http://www.w3.org/2000/svg';
const icon=k=>{const s=document.createElementNS(NS,'svg'),p=document.createElementNS(NS,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','i');s.setAttribute('aria-hidden','true');p.setAttribute('d',ICON[k]||ICON.prompt);s.append(p);return s};
const ib=(k,label,f)=>{const b=h('button',{type:'button',className:'ib',title:label,ariaLabel:label,onclick:f});b.append(icon(k));return b};

const go0=go;go=function(id){go0(id);document.body.classList.toggle('at-board',cur==='board')};

/* ---------- what a prompt can do ----------
   run(value) stays on the board and returns a short result; open is the page with the full result. */
const plural=(n,s)=>`${n} ${s}${n===1?'':'s'}`;
const rootNode=async v=>{const t=parse(v);if(!t)throw Error('Enter a website or IP address');const n=await trace0(t.v,true);if(!n)throw Error('The graph is full. Clear it in Cases.');while(n.busy)await new Promise(r=>setTimeout(r,150));return n};
const lookup1=(id,key)=>async v=>{const n=await rootNode(v),l=LOOK.find(l=>l.id===id);if(l.t!==n.type)throw Error('This needs a website, not an IP address');if(!n.ran?.[id]&&!await look(n,l))throw Error('No answer. Try again.');return key(n.info)};
const site='example.com';
const ACT={
  trace:{ask:site,open:'graph',run:async v=>{const n=await rootNode(v),k=rows().filter(x=>rootOf(x)===n).length-1,miss=n.miss||[];if(n.gone)throw Error('The name '+n.label+' does not exist. Check the spelling.');if(!k&&miss.length)throw Error('No answer from: '+miss.join(', ').toLowerCase()+'. Try again.');return plural(k,'link')+' found'+(miss.length?', '+plural(miss.length,'source')+' did not answer':'')}},
  report:{ask:site,open:'report',run:async v=>{if(parse(v)?.type!=='domain')throw Error('Enter a website');rin.value=v;const r=await report();if(r?.error)throw Error(r.error);const w=rout.querySelectorAll('.tag.hot').length;return(w?plural(w,'weak spot'):'No weak spots found')+(r?.unknown?', '+r.unknown+' not checked':'')}},
  scan:{ask:site,open:'scan',run:async v=>{if(!parse(v))throw Error('Enter a website or IP address');if(abtn.disabled)throw Error('A scan is already running');ain.value=v;await scan(v);const bad=aout.querySelector('.k-note.bad p')?.firstChild.textContent.trim();if(bad)throw Error(bad);const n=aout.querySelectorAll('.item').length,miss=aout.querySelector('.k-note')?.textContent.match(/No full answer from: ([^.]+)/)?.[1].split(', ').length;return(n?plural(n,'thing')+' stood out':'Nothing stood out')+(miss?', '+plural(miss,'check')+' had no full answer':'')}},
  intel:{ask:'example.com or an IP',open:'intel',run:async v=>{if(!parse(v))throw Error('Enter a website or IP address');iin.value=v;await lookup();const t=[...iout.querySelectorAll('.tag')].map(x=>x.textContent);if(!t.length)throw Error('The reputation service did not answer');return t.every(x=>x==='Key needed')?'Not checked. It needs a free key first':t.includes('Flagged')?'Flagged':t.includes('Not flagged')?'Not flagged'+(t.every(x=>x==='Not flagged')?'':', but not every database answered'):'No answer'}},
  breach:{ask:site,open:'graph',run:lookup1('breach',i=>+i.Breaches?plural(+i.Breaches,'past breach').replace('breachs','breaches'):'No breaches on record')},
  arch:{ask:site,open:'graph',run:lookup1('arch',i=>i['First archived']==='never'?'Never archived':'First archived in '+i['First archived'])},
  company:{ask:'Company name',open:'graph',run:async v=>{tpRules.stop(v);const l=await coSearch(v).catch(()=>{throw Error('Wikidata did not answer. Try again in a minute.')});if(!l.length)throw Error('No company by that name');const n=addCo(l[0].label,l[0].id,null,'');if(!n)throw Error('The graph is full. Clear it in Cases.');await expandCo(n);if(!n.done)throw Error('Wikidata did not answer');return`${n.label}: ${plural(rows().filter(x=>rootOf(x)===n).length-1,'link')}`}},
  link:{ask:'Paste a link. It is not opened',open:'link',run:async v=>{lin.value=v;lout.replaceChildren();inspect();if(!lout.children.length)throw Error('That is not a link');const n=[...lout.querySelectorAll('.tag.hot')].length;return n?plural(n,'warning'):'No obvious tricks'}},
  vulns:{ask:'Product, such as Chrome',open:'vulns',run:async v=>{vin.value=v;await vul();if(!KEV)throw Error('The CISA list did not answer');return vout.firstChild.textContent.split(' entries')[0]+' on the list'}},
  go:{},place:{},layer:{},layout:{}
};
const layerOn=k=>{go('cams');return window.tpMap?.layer(k)};
const jump=n=>{
  if(n.a==='go')go(n.arg);
  else if(n.a==='place'){go('cams');const p=PLACES.find(p=>p[0]===n.arg);if(p)fly(p[1],p[2],p[3])}
  else if(n.a==='layer')layerOn(n.arg);
  else if(n.a==='layout'){go('graph');lay(n.arg)}
  else go(ACT[n.a].open);
};
/* turn typed words into a prompt: "trace nasa.gov", "cameras in london", "past breaches" */
const VERB=[['trace','trace|look up|lookup'],['scan','scan|full scan of'],['report','risk report(?: on| for)?|report(?: on| for)?'],['intel','reputation(?: of| for)?|is it safe'],['breach','(?:past )?breaches(?: of| for| at)?'],['arch','archive(?: history)?(?: of| for)?|history of'],['company','company|map company|map|who owns'],['link','inspect(?: link)?|check link'],['vulns','exploits(?: in| for)?|flaws in']];
function read(s){
  s=s.trim();const l=s.toLowerCase(),own=s.match(/^who owns\s+(\S+\.\S+)$/i);if(own&&TOOLS.whois&&parse(own[1]))return{a:'whois',v:own[1]};
  for(const[a,re]of VERB){const m=s.match(new RegExp('^(?:'+re+')(?:\\s+(.+))?$','i'));if(m)return{a,v:m[1]||''}}
  if(!/\s/.test(s)&&parse(s))return{a:'trace',v:s};
  const p=PLACES.find(p=>p[1]!=null&&l.includes(p[0].toLowerCase()));if(p)return{a:'place',arg:p[0]};
  for(const[k,re]of[['quake',/quake/],['event',/storm|wildfire|fires/],['iss',/space station|\biss\b/]])if(re.test(l))return{a:'layer',arg:k};
  const m=MODS.flatMap(g=>g[1]).find(x=>l.includes(x[1].toLowerCase()))||(/\bcam(era)?s?\b/.test(l)&&['cams']);
  return m?{a:'go',arg:m[0]}:{};
}

/* ---------- the board ---------- */
const START=[
  ['Trace a website','graph',{a:'trace',d:'Find the servers, mail and names connected to it'},[['Risk report','report',{a:'report',d:'Domain age, email protection and website settings'}],['Automatic scan','scan',{a:'scan',d:'Run a set of checks and list what stands out'}],['Threat reputation','intel',{a:'intel',d:'Has it been reported for malware or phishing?'}],['Past breaches','leak',{a:'breach',d:'Data breaches this site has had'}],['Archive history','sources',{a:'arch',d:'When the Internet Archive first saved it'}]]],
  ['Map a company','company',{a:'company',d:'Owners, companies it owns, leaders and websites'},[['Show it as a circle','graph',{a:'layout',arg:'circle',d:'Open the graph in a ring around the company'}],['Group it by kind','bulk',{a:'layout',arg:'kind',d:'Open the graph sorted into columns'}],['List the results','results',{a:'go',arg:'results',d:'See everything found, or save a spreadsheet'}]]],
  ['Watch cameras','cams',{d:'Public cameras in parts of North America, Europe and Asia'},[['By place','coord',{d:'Jump straight to a city or country'},PLACES.filter(p=>p[1]!=null).map(p=>[p[0],'coord',{a:'place',arg:p[0],d:'Open the cameras here'}])],['Earthquakes now','vulns',{a:'layer',arg:'quake',d:'Quakes from the last day'}],['Storms and fires','sun',{a:'layer',arg:'event',d:'Events NASA is tracking'}],['Space station','fit',{a:'layer',arg:'iss',d:'Where it is right now'}]]],
  ['Check something suspicious','intel',{d:'Links, sites, passwords and software'},[['Link inspector','link',{a:'link',d:'Looks for phishing tricks without opening it'}],['Threat reputation','intel',{a:'intel',d:'Reports of malware, phishing or attacks'}],['Password leak check','leak',{a:'go',arg:'leak',d:'Only part of its fingerprint is sent'}],['Exploited software','vulns',{a:'vulns',d:'Flaws that attackers are known to have used'}]]],
  ['Tools and files','crypt',{d:'Work that stays on your device'},[['Encrypt and decrypt','crypt',{a:'go',arg:'crypt',d:'Lock text or a file with a password'}],['Photo cleaner','photo',{a:'go',arg:'photo',d:'Remove hidden location data'}],['Sun and shadow','sun',{a:'go',arg:'sun',d:'Check the place or time of a photo'}],['Cases','cases',{a:'go',arg:'cases',d:'Open work you saved'}]]]
];
let B,past=[],next=[],mode2='',bw=0,bh=0,NW=244,GX=92,tall=false,tau=90;
const uid=()=>'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function freshBoard(){
  const n={root:{t:'What do you want to do?',i:'prompt',d:'Pick a box, or add a prompt of your own',k:[],open:true}};let c=0;
  const put=(p,[t,i,x,k=[]])=>{const id='s'+c++;n[id]={t,i,...x,p,k:[],x:0,y:0};n[p].k.push(id);k.forEach(y=>put(id,y))};
  START.forEach(s=>put('root',s));return{n,links:[],sel:'root'};
}
function okBoard(b){
  try{const seen=new Set(),walk=(id,p)=>{const n=b.n[id];if(!n||seen.has(id)||(n.p||undefined)!==p||typeof n.t!=='string'||!Array.isArray(n.k))throw 0;seen.add(id);n.k.forEach(k=>walk(k,id))};walk('root');return seen.has(b.sel)&&Array.isArray(b.links)&&b.links.every(l=>seen.has(l[0])&&seen.has(l[1]))}catch{return false}
}
const busy=new Set();
const pack=()=>JSON.stringify(B),keep=()=>{past.push(pack());if(past.length>50)past.shift();next=[]};
const step=(a,b)=>{if(!a.length)return;if(busy.size)return toast('Wait for the prompt to finish');b.push(pack());B=JSON.parse(a.pop());mode2='';paintBoard();frame()};
const up1=id=>{const a=[];for(;id;id=B.n[id].p)a.unshift(id);return a};
const branchOf=id=>[id,...B.n[id].k.flatMap(branchOf)];
const seenB=(id='root')=>[id,...(B.n[id].open?B.n[id].k.flatMap(k=>seenB(k)):[])];
/* what a prompt looks at: its own value, or the nearest one above it, or one wired into it */
const target=(id,seen=new Set())=>{if(seen.has(id))return'';seen.add(id);for(let i=id;i;i=B.n[i].p)if(B.n[i].v)return B.n[i].v;for(const l of B.links)if(l[1]===id){const v=target(l[0],seen);if(v)return v}return''};

const stage=h('div',{id:'stage'}),world=h('div',{id:'world'}),wires=document.createElementNS(NS,'svg'),dock=h('section',{id:'dock',ariaLabel:'Selected prompt'}),bt=h('div',{className:'btools'});
wires.id='wires';wires.setAttribute('aria-hidden','true');world.append(wires);stage.append(world);
const els=new Map(),at=new Map(),want=new Map();let cam={x:0,y:0,k:1},aim={...cam},ticking=0,then=0;
const still=()=>mode==='performance'||matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Height of a prompt in board pixels. board.css reads it as --h: a result needs room for two lines and its state. */
const hOf=id=>busy.has(id)||B.n[id]?.out?112:B.n[id]?.v?76:60;
/* Wide screens branch to the right. Phones (tall) step down the page, so prompts stay full size. */
function place(){
  want.clear();let y0=0;const gap=tall?14:16;
  const down=(id,d)=>{const q=hOf(id);want.set(id,{x:d*GX,y:y0+q/2});y0+=q+gap;if(B.n[id].open)B.n[id].k.forEach(k=>down(k,d+1))};
  const right=(id,d)=>{
    const n=B.n[id],k=n.open?n.k:[],q=hOf(id),top=y0,p={x:d*(NW+GX),y:top+q/2};want.set(id,p);
    if(k.length){const a=k.map(c=>right(c,d+1));p.y=(a[0].y+a.at(-1).y)/2;const over=top+q/2-p.y;if(over>0)branchOf(id).forEach(i=>{const w=want.get(i);if(w)w.y+=over});y0=Math.max(y0+(over>0?over:0),p.y+q/2+gap)+6}else y0+=q+gap;
    return p;
  };
  (tall?down:right)('root',0);
  const shift=(id,x,y)=>{const n=B.n[id],w=want.get(id);x+=n.x||0;y+=n.y||0;w.x+=x;w.y+=y;if(n.open)n.k.forEach(k=>shift(k,x,y))};shift('root',0,0);
}
const svg=(t,o)=>{const e=document.createElementNS(NS,t);for(const k in o)e.setAttribute(k,o[k]);return e};
function paintBoard(){
  place();const vis=new Set(seenB()),path=new Set(up1(B.sel));
  for(const[id,e]of els)if(!vis.has(id)){e.classList.add('out');setTimeout(()=>e.remove(),150);els.delete(id);at.delete(id)}
  for(const id of vis){
    const n=B.n[id];let e=els.get(id);
    if(!e){
      e=h('div',{tabIndex:0},h('div',{className:'b'},h('div',{className:'hd'},icon(n.i||'prompt'),h('span')),h('p'),h('small')),h('div',{className:'port',ariaHidden:'true'},h('span')));
      e.dataset.id=id;e.setAttribute('role','button');world.append(e);els.set(id,e);const p=n.p&&at.get(n.p);at.set(id,p&&!still()?{...p}:{...want.get(id)});
    }
    const work=busy.has(id),res=work?'':n.out||'',v=target(id),sub=[work?'Running':res?n.err?'Failed':'Done':'',work||res||n.v?v:''].filter(Boolean).join(' · ');
    e.className=['n',id==='root'&&'root',id===B.sel&&'sel',path.has(id)&&'path',n.k.length&&(n.open?'open':'shut'),work&&'busy',(work||res)&&'big',res&&n.err&&'err'].filter(Boolean).join(' ');
    e.style.setProperty('--h',hOf(id)+'px');e.style.zIndex=id===B.sel?2:1;e.querySelector('.hd span').textContent=n.t;e.querySelector('p').textContent=res;e.querySelector('small').textContent=sub;
    e.ariaLabel=[n.t,sub,res,n.k.length&&plural(n.k.length,'follow-up')].filter(Boolean).join(', ');if(n.k.length)e.setAttribute('aria-expanded',!!n.open);else e.removeAttribute('aria-expanded');
    e.querySelector('.port span').textContent=n.k.length&&!n.open?n.k.length:id===B.sel?'+':'';
  }
  const W=[];
  const wire=(a,b,c)=>{const o={'data-a':a,'data-b':b};W.push(svg('path',{...o,class:c}));if(!still()&&(busy.has(b)||(busy.size===0&&(c==='on'||mode==='cinematic'))))W.push(svg('path',{...o,class:'flow'+(busy.has(b)?' fast':'')}))};
  for(const id of vis)if(B.n[id].p)wire(B.n[id].p,id,path.has(id)?'on':'');
  for(const[a,b]of B.links)if(vis.has(a)&&vis.has(b))wire(a,b,'link');
  wires.replaceChildren(...W,svg('path',{id:'loose',class:'link'}));
  $('#b-undo').disabled=!past.length;$('#b-redo').disabled=!next.length;
  drawDock();store.set('board',keepable());wake();
}
/* The board as it is kept on the device. A stopped search stays on the screen, but its words are left out here. */
function keepable(){
  const n={};
  for(const id in B.n){
    const x=B.n[id],hit=x.err&&tpRules.said(x.out),no=x.own&&(tpRules.check(x.t,x.a==='wanted'?'official':'')||hit&&tpRules.check(x.t,'free'));
    n[id]=no?{t:'Stopped search',i:'prompt',p:x.p,k:x.k,x:x.x,y:x.y,open:x.open,own:1,err:true,out:tpRules.say(no)}:x.v&&(hit||tpRules.check(x.v))?{...x,v:undefined}:x;
  }
  return{...B,n};
}
/* a wire from the port of prompt a (at p) to a point: out of the right side, or on phones out of the bottom */
function bend(a,p,x,y){
  if(!tall){const x1=p.x+NW,m=Math.max(40,Math.abs(x-x1)*.5);return`M${x1} ${p.y}C${x1+m} ${p.y} ${x-m} ${y} ${x} ${y}`}
  const x1=p.x+26,y1=p.y+hOf(a)/2;return x>x1+8&&y>y1?`M${x1} ${y1}C${x1} ${y} ${x1} ${y} ${x} ${y}`:`M${x1} ${y1}C${x1} ${y1+70} ${x-70} ${y} ${x} ${y}`;
}
function render(){
  world.style.transform=`translate(${cam.x}px,${cam.y}px) scale(${cam.k})`;const g=26*cam.k*(cam.k<.5?2:1);stage.style.backgroundSize=`${g}px ${g}px`;stage.style.backgroundPosition=`${cam.x}px ${cam.y}px`;
  for(const[id,e]of els){const p=at.get(id);e.style.transform=`translate(${p.x}px,${p.y-hOf(id)/2}px)`}
  for(const w of wires.children){const a=at.get(w.dataset.a),b=at.get(w.dataset.b);if(a&&b)w.setAttribute('d',bend(w.dataset.a,a,b.x,b.y))}
}
function wake(){if(!ticking){ticking=1;then=performance.now();requestAnimationFrame(tick)}}
function tick(t){
  const f=still()?1:1-Math.exp(-Math.min(50,t-then)/tau);then=t;let live=false;
  const ease=(o,g,k,e)=>{const d=g[k]-o[k];if(Math.abs(d)>e){o[k]+=d*f;live=true}else o[k]=g[k]};
  for(const[id,p]of at){const w=want.get(id);ease(p,w,'x',.2);ease(p,w,'y',.2)}
  ease(cam,aim,'x',.2);ease(cam,aim,'y',.2);ease(cam,aim,'k',.0008);render();
  if(live)requestAnimationFrame(tick);else ticking=0;
}
/* the part of the screen between the tools and the dock */
const pane=()=>({l:16,r:bw-16,t:72,b:bh-dock.offsetHeight-30});
function frame(all){
  if(!bw)return;const n=B.n[B.sel],{l,r,t,b}=pane(),min=.88,own=[B.sel,...(n.open?n.k:[])];let o,k;
  /* show as much as stays readable: everything, else the prompt with its parent, else the prompt and its follow-ups */
  for(const ids of all?[seenB()]:[seenB(),n.p?[n.p,...own]:own,own]){
    const w=ids.map(i=>[want.get(i),hOf(i)/2]);o={x0:Math.min(...w.map(([p])=>p.x)),x1:Math.max(...w.map(([p])=>p.x))+NW,y0:Math.min(...w.map(([p,q])=>p.y-q)),y1:Math.max(...w.map(([p,q])=>p.y+q))+12};
    k=Math.min(tall?1:1.1,(r-l)/(o.x1-o.x0),(b-t)/(o.y1-o.y0));if(k>=min)break;
  }
  k=Math.max(all?.2:min,k);const s=want.get(B.sel),wide=(o.x1-o.x0)*k>r-l+1,high=(o.y1-o.y0)*k>b-t+1;
  aim={k,x:wide?l-s.x*k:(l+r-(o.x0+o.x1)*k)/2,y:!high?(t+b-(o.y0+o.y1)*k)/2:tall?t-(s.y-hOf(B.sel)/2)*k:(t+b)/2-s.y*k};tau=90;wake();
}
/* slide just enough to bring one prompt into view */
function reveal(id){
  const w=want.get(id);if(!bw||!w)return;const{l,r,t,b}=pane(),q=hOf(id)/2*aim.k,x=w.x*aim.k+aim.x,y=w.y*aim.k+aim.y;
  if(y+q>b)aim.y-=y+q-b;else if(y-q<t)aim.y+=t-y+q;if(x+NW*aim.k>r)aim.x-=x+NW*aim.k-r;else if(x<l)aim.x+=l-x;tau=90;wake();
}
function zoomB(f,x=bw/2,y=bh/2,now){tau=90;const k=Math.max(.2,Math.min(2.4,aim.k*f)),q=k/aim.k;aim={k,x:x-(x-aim.x)*q,y:y-(y-aim.y)*q};if(now)cam={...aim};wake()}

/* ---------- board actions ---------- */
/* one starting branch is open at a time; branches further in stay open side by side */
function openB(id,on=true){const n=B.n[id];n.open=on;if(on&&n.p==='root')B.n.root.k.forEach(k=>{if(k!==id)B.n[k].open=false})}
function pick(id,tap){const n=B.n[id],was=B.sel===id;up1(id).slice(0,-1).forEach(i=>openB(i));mode2='';B.sel=id;if(id!=='root'&&n.k.length)openB(id,tap&&was?!n.open:true);paintBoard();frame()}
function sprout(p,t,pos){
  keep();const id=uid(),r=read(t);
  B.n[id]={t,i:r.a==='go'?r.arg:{trace:'graph',arch:'sources',breach:'leak',place:'coord',layer:'cams'}[r.a]||(ICON[r.a]?r.a:'prompt'),...r,p,k:[],x:0,y:0,own:1};
  B.n[p].k.push(id);up1(p).forEach(i=>openB(i));B.sel=id;mode2='';if(pos){place();const w=want.get(id);B.n[id].x=pos.x-w.x;B.n[id].y=pos.y-w.y}
  paintBoard();if(!pos)frame();return id;
}
function drop(){
  const id=B.sel;if(id==='root')return;const gone=new Set(branchOf(id));if([...gone].some(g=>busy.has(g)))return toast('Wait for the prompt to finish');
  keep();const p=B.n[id].p;B.n[p].k=B.n[p].k.filter(k=>k!==id);gone.forEach(g=>delete B.n[g]);B.links=B.links.filter(l=>!gone.has(l[0])&&!gone.has(l[1]));B.sel=p;mode2='';const was=dock.contains(document.activeElement);paintBoard();frame();if(was)els.get(p)?.focus({preventScroll:true});toast('Removed. Undo brings it back.');
}
async function exec(id){
  const n=B.n[id],a=n&&ACT[n.a];if(!a?.run||busy.size)return;
  const v=target(id);if(!v){toast(`${n.t} needs something to look at`);return}
  busy.add(id);n.err=false;delete n.found;paintBoard();if(id===B.sel&&!chain)frame();else reveal(id);
  try{tpRules.stop(n.t,n.a==='wanted'?'official':'');n.out=String(await a.run(v)||'Done');n.found=bx.finds(n.a,v);bx.shown.set(a.open,n.a+' '+v)}catch(e){n.err=true;n.out=!(e instanceof TypeError)&&/^[A-Z]/.test(e?.message||'')?e.message:'No answer. Try again.'}
  busy.delete(id);paintBoard();if(id===B.sel&&!chain)frame();if(cur!=='board'&&!chain)toast(n.t+': '+n.out);else told.textContent=n.t+(n.err?' failed: ':': ')+n.out;return!n.err;
}
/* chain is false, or how far a branch run has got; stop ends it after the step that is running */
let chain=false;
async function execAll(id){
  if(chain||busy.size)return toast('A prompt is already running');const seen=new Set(),plan=[];
  const walk=i=>{if(seen.has(i)||!B.n[i])return;seen.add(i);plan.push(i);[...B.n[i].k,...B.links.filter(l=>l[0]===i).map(l=>l[1])].forEach(walk)};walk(id);
  const c=chain={at:0,of:plan.filter(i=>ACT[B.n[i].a]?.run).length,stop:false};let bad=0;
  try{for(const i of plan){if(c.stop)break;const n=B.n[i];if(!n)continue;if(n.k.length&&!n.open){openB(i);paintBoard()}if(ACT[n.a]?.run){c.at++;if(!await exec(i))bad++}}}
  finally{chain=false;paintBoard();frame();toast((c.stop?'Stopped after ':'Branch finished: ')+plural(c.at,'step')+(bad?`, ${bad} failed`:''))}
}
const bx={};   // the dock, tools, follow-ups and saving live in ui/board.js
const drawDock=()=>bx.dock();
const told=h('p',{className:'vh'});told.setAttribute('role','status');   // says a result aloud; the board itself is only drawn
view('board',1,h('h1',{className:'vh',textContent:'Prompt board'}),stage,bt,dock,told).show=()=>{size1();paintBoard();frame()};
function size1(){const w=V.board.el.clientWidth,H=V.board.el.clientHeight;if(!w)return false;const ch=w!==bw||H!==bh;bw=w;bh=H;tall=w<700;NW=tall?240:244;GX=tall?56:92;world.classList.toggle('tall',tall);world.style.setProperty('--w',NW+'px');return ch}

/* ---------- board gestures: pan, pinch, move a box, pull an arrow ---------- */
{
  const P=new Map();let g=null;const xy=e=>{const r=stage.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}},toW=p=>({x:(p.x-cam.x)/cam.k,y:(p.y-cam.y)/cam.k});
  const over=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest('.n:not(.out)')?.dataset.id;
  stage.addEventListener('pointerdown',e=>{
    if(e.button)return;if(document.activeElement?.tagName==='INPUT')document.activeElement.blur();bx.menu(false);if(P.size<1)aim={...cam};
    try{stage.setPointerCapture(e.pointerId)}catch{}P.set(e.pointerId,xy(e));
    if(P.size===2){$('#loose')?.removeAttribute('d');const[a,b]=[...P.values()];g={k:'pinch',d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};return}
    const id=e.target.closest('.n')?.dataset.id;g={k:e.target.closest('.port')?'pull':id&&id!=='root'?'move':'pan',id,s:xy(e)};
  });
  stage.addEventListener('pointermove',e=>{
    const o=P.get(e.pointerId);if(!g||!o)return;const p=xy(e);P.set(e.pointerId,p);let dx=p.x-o.x,dy=p.y-o.y;
    if(g.k==='pinch'){if(P.size<2)return;const[a,b]=[...P.values()],d=Math.hypot(a.x-b.x,a.y-b.y),x=(a.x+b.x)/2,y=(a.y+b.y)/2;aim.x+=x-g.x;aim.y+=y-g.y;zoomB(d/(g.d||1),x,y,true);Object.assign(g,{d,x,y});return}
    if(!g.on){dx=p.x-g.s.x;dy=p.y-g.s.y;if(Math.hypot(dx,dy)<7)return;g.on=true;stage.classList.add('drag');if(g.k==='move')keep()}
    if(g.k==='pan'){const now=performance.now(),dt=Math.max(8,now-(g.at||now-16));g.at=now;g.vx=.6*(g.vx||0)+.4*(p.x-o.x)/dt;g.vy=.6*(g.vy||0)+.4*(p.y-o.y)/dt;cam.x+=dx;cam.y+=dy;aim={...cam};wake()}
    else if(g.k==='move'){const n=B.n[g.id];n.x+=dx/cam.k;n.y+=dy/cam.k;place();for(const i of branchOf(g.id))if(at.has(i))at.set(i,{...want.get(i)});wake()}
    else{const q=toW(p),s=at.get(g.id),t=over(e);$('#loose').setAttribute('d',bend(g.id,s,q.x,q.y));for(const[i,x]of els)x.classList.toggle('target',i===t&&i!==g.id&&i!=='root')}
  });
  const end=e=>{
    if(!P.delete(e.pointerId)||!g)return;const k=g;stage.classList.remove('drag');
    if(k.k==='pinch'){g=P.size?{k:'pan',on:true}:null;return}
    /* let go while moving and the board glides to a stop */
    if(k.k==='pan'&&k.on&&!still()&&performance.now()-k.at<60){tau=220;aim.x=cam.x+k.vx*tau;aim.y=cam.y+k.vy*tau;wake()}
    g=null;$('#loose')?.removeAttribute('d');for(const x of els.values())x.classList.remove('target');
    if(e.type==='pointercancel'||(k.on&&k.k==='move'))return paintBoard();
    if(!k.on){if(!k.id)return;if(k.k==='pull'&&(!B.n[k.id].k.length||(k.id===B.sel&&B.n[k.id].open))){pick(k.id);mode2='add';drawDock();$('#d-in').focus();return}return pick(k.id,true)}
    if(k.k!=='pull')return;const t=over(e);
    if(t&&t!==k.id&&t!=='root'){
      if(B.n[t].p===k.id||B.links.some(l=>l[0]===k.id&&l[1]===t))return toast('Those two are already connected');
      keep();B.links.push([k.id,t]);paintBoard();toast('Connected');
    }else if(!t){sprout(k.id,'New prompt',toW(xy(e)));mode2='edit';drawDock();$('#d-in').select()}
  };
  stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
  stage.addEventListener('click',e=>{const id=e.target.closest('.n')?.dataset.id;if(id&&!e.detail)pick(id,true)});
  stage.addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey||e.metaKey||e.deltaMode||(!e.deltaX&&Math.abs(e.deltaY)>=100)){const p=xy(e);zoomB(Math.exp(-Math.max(-60,Math.min(60,e.deltaY*(e.deltaMode?20:1)))*(e.ctrlKey?.01:.004)),p.x,p.y)}else{aim.x-=e.deltaX;aim.y-=e.deltaY;cam={...aim};wake()}},{passive:false});
  addEventListener('keydown',e=>{
    if(cur!=='board'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();return e.shiftKey?step(next,past):step(past,next)}
    const on=e.target.closest?.('.n');if(e.ctrlKey||e.metaKey||e.altKey||!(on||e.target===document.body))return;
    const n=B.n[B.sel],s=n.p?B.n[n.p].k:[],i=s.indexOf(B.sel),to={ArrowRight:n.k[0],ArrowLeft:n.p,ArrowDown:s[i+1],ArrowUp:s[i-1]}[e.key];
    if(e.key.startsWith('Arrow')){e.preventDefault();if(to){pick(to);els.get(to).focus({preventScroll:true})}}
    else if((e.key==='Enter'||e.key===' ')&&on){e.preventDefault();pick(on.dataset.id,true)}
    else if(e.key==='Delete'||e.key==='Backspace')drop();
  });
  new ResizeObserver(()=>{if(size1()&&cur==='board'){paintBoard();frame()}}).observe($('#main'));
}
B=store.get('board',null);if(!okBoard(B))B=freshBoard();

