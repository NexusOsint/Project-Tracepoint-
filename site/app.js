'use strict';
const $=s=>document.querySelector(s);
const h=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k.flat().filter(x=>x!=null&&x!==false));return e};
const btn=(s,f,c='')=>h('button',{type:'button',textContent:s,onclick:f,className:c});
const item=(a,tag,hot)=>h('div',{className:'item'},typeof a==='string'?h('span',{textContent:a}):a,tag&&h('span',{className:'tag'+(hot?' hot':''),textContent:tag}));
let tt;const toast=m=>{const t=$('#toast');t.textContent=m;t.className='on';clearTimeout(tt);tt=setTimeout(()=>t.className='',3200)};
const store={get(k,d){try{return JSON.parse(localStorage['tp_'+k])??d}catch{return d}},set(k,v){try{localStorage['tp_'+k]=JSON.stringify(v);return true}catch{toast('This browser would not save that');return false}}};
const getJSON=async(u,ms=20000)=>{const r=await fetch(u,{signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error(r.status);return r.json()};
let mode=store.get('mode','balanced');if(!['performance','balanced','cinematic'].includes(mode))mode='balanced';
function setMode(m){if(m){mode=m;store.set('mode',m)}document.body.classList.remove('performance','balanced','cinematic');document.body.classList.add(mode);dispatchEvent(new Event('tp-mode'))}
setMode();

/* ---------- navigation ---------- */
const V={};let cur='';
const MODS=[['',[['home','Home'],['board','Prompt board']]],['OSINT',[['graph','Trace graph'],['report','Risk report'],['bulk','Bulk scan'],['link','Link inspector']]],['CSINT',[['intel','Threat reputation']]],['GEOSINT',[['cams','Camera map'],['sun','Sun and shadow'],['coord','Coordinates'],['photo','Photo cleaner']]],['Tools',[['crypt','Encrypt and decrypt'],['encode','Encode and hash']]],['Workspace',[['cases','Cases'],['settings','Settings']]]];
const TABS=[['home','Home'],['board','Board'],['graph','Graph'],['cams','Cameras'],['mods','Modules']];
function view(id,full,...k){const v=h('section',{className:'view'+(full?' full':''),id:'v-'+id});v.append(...(full?k:[h('div',{className:'in'},...k)]));$('#main').append(v);V[id]={el:v};return V[id]}
function go(id){
  if(id==='mods'){$('#side').classList.toggle('on');return mark()}
  $('#side').classList.remove('on');
  if(cur){V[cur].el.classList.remove('on');if(cur!==id)V[cur].hide?.()}
  cur=id;V[id].el.classList.add('on');V[id].show?.();mark();frames();
}
function mark(){
  const open=$('#side').classList.contains('on');
  document.querySelectorAll('#mods button').forEach(b=>b.classList.toggle('on',b.dataset.id===cur));
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',open?b.dataset.id==='mods':b.dataset.id===cur));
}
function drawMods(q=''){
  const box=$('#mods');box.replaceChildren();
  for(const[g,l]of MODS){
    const m=l.filter(x=>(g+x[1]).toLowerCase().includes(q.toLowerCase()));
    if(!m.length)continue;
    if(g)box.append(h('h3',{textContent:g}));
    for(const[id,s]of m){const b=btn(s,()=>go(id));b.dataset.id=id;box.append(b)}
  }
  mark();
}

/* ---------- graph data ---------- */
let N=new Map(),X=[],sel=null,last=null,G={x:0,y:0,k:1,tx:0,ty:0,tk:1},auto=true,dirty=true,scans=0;
const DT={A:1,NS:2,PTR:12,MX:15,TXT:16,AAAA:28};
const dns=async(n,t)=>((await getJSON(`https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${t}`)).Answer||[]).filter(a=>a.type===DT[t]).map(a=>a.data);
const narrow=()=>innerWidth<=760;
function add(type,label,p,rel,info={}){
  label=String(label||'').replace(/\.$/,'').trim();
  if(!label||(p&&N.get(p.id)!==p))return;
  const id=type==='group'?`g:${p.id}:${label}`:(['domain','mail','ns','service'].includes(type)?'host':type)+':'+label.toLowerCase();
  let n=N.get(id);
  if(n){
    Object.assign(n.info,info);
    if(p&&n!==p&&n.parent!==p.id&&!X.some(e=>e[0]===p.id&&e[1]===id)){X.push([p.id,id,rel]);if(rootOf(n)!==rootOf(p))n.shared=true}
  }else{
    if(N.size>=400)return;
    n={id,type,label,info,rel,parent:p?p.id:null,kids:[],x:p?p.x:0,y:p?p.y:0,tx:0,ty:0,born:performance.now()};
    N.set(id,n);if(p)p.kids.push(id);
  }
  layout();return n;
}
const rootOf=n=>{while(n.parent)n=N.get(n.parent);return n};
const group=(p,s)=>add('group',s,p,'');
const roots=()=>[...N.values()].filter(n=>!n.parent);

const parse=v=>{
  v=v.trim();if(!v)return null;
  if(v.includes('@')&&!v.includes('//')){v=v.split('@').pop();toast('Tracing the mail domain, not the person')}
  try{v=new URL(v.includes('//')?v:'http://'+(v.split(':').length>2?`[${v}]`:v)).hostname}catch{return null}
  v=v.replace(/^\[|\]$/g,'').toLowerCase();
  const ip=/^\d+(\.\d+){3}$/.test(v)||v.includes(':');
  return ip||/^([a-z0-9_-]+\.)+[a-z][a-z0-9-]+$/.test(v)?{type:ip?'ip':'domain',v}:null;
};
/* the part of a name that is registered: www.met.police.uk gives met.police.uk */
const SLD=/^(com|co|org|net|gov|edu|ac|mil|gob|gouv|nom|or|ne|go|nhs|police|ltd|plc|sch)$/;
const ownName=s=>{const p=s.replace(/^www\./,'').split('.');return p.slice(p.length>2&&p.at(-1).length===2&&SLD.test(p.at(-2))?-3:-2).join('.')};
/* registration record: rdap.org first, then our own route, which knows more registries and is not turned away as browsers can be */
const regOf=async host=>{
  const name=encodeURIComponent(ownName(host)),iso=s=>{const t=Date.parse(s||'');return isNaN(t)?'':new Date(t).toISOString()};
  try{const d=await getJSON('https://rdap.org/domain/'+name,8000),ev=k=>iso((d.events||[]).find(e=>e.eventAction===k)?.eventDate),r=(d.entities||[]).find(e=>(e.roles||[]).includes('registrar'));
    return{born:ev('registration'),ends:ev('expiration'),registrar:r?.vcardArray?.[1]?.find(v=>v[0]==='fn')?.[3],status:d.status||[]}}
  catch(e){const d=await getJSON('/api/t/whois?host='+name).catch(()=>null);if(d?.state!=='found')throw e;return{born:iso(d.created),ends:iso(d.expires),registrar:d.registrar?.name,status:d.status||[]}}
};
async function trace(raw,stay){
  const t=parse(raw);
  if(!t)return toast('Enter a domain, IP address, link or sender address');
  if(!stay)go('graph');
  store.set('recent',[t.v,...store.get('recent',[]).filter(x=>x!==t.v)].slice(0,6));
  const n=add(t.type,t.v,null,'');if(!n)return;
  auto=true;last=n;layout();
  await expand(n,true);
  if(store.get('deep',false))for(const c of [...N.values()].filter(c=>c.type==='ip'&&rootOf(c)===n).slice(0,6))await expand(c);
  return n;
}
let canExpand=n=>['domain','ip','mail','ns','service'].includes(n.type);
async function expand(n,full){
  if(!canExpand(n)||n.busy||n.done)return;
  n.busy=true;scans++;stat();
  const H=n.label,miss=[],job=(s,f)=>f().catch(()=>miss.push(s));
  const J=[];
  if(n.type==='ip'){
    J.push(job('Location',async()=>{
      const g=await getJSON(`https://get.geojs.io/v1/ip/geo/${H}.json`);
      const p=group(n,'Network');
      add('org',g.organization_name,p,'network',{ASN:'AS'+g.asn});
      add('place',[g.city,g.country].filter(Boolean).join(', '),p,'approximate server location');
    }));
    if(!H.includes(':'))J.push(job('Reverse DNS',async()=>{for(const p of await dns(H.split('.').reverse().join('.')+'.in-addr.arpa','PTR'))add('domain',p,n,'reverse DNS')}));
  }else{
    J.push(job('Addresses',async()=>{
      const a=await getJSON(`https://dns.google/resolve?name=${encodeURIComponent(H)}&type=A`);n.gone=a.Status===3;if(n.gone)return;
      const ips=[...(a.Answer||[]).filter(x=>x.type===DT.A).map(x=>x.data),...await dns(H,'AAAA')].slice(0,8);
      if(ips.length){const g=group(n,'Servers');ips.forEach(i=>add('ip',i,g,'points to'))}
    }));
    J.push(job('Mail',async()=>{const m=(await dns(H,'MX')).map(x=>x.split(' ')[1]).filter(x=>x&&x!=='.');if(m.length){const g=group(n,'Mail');m.forEach(i=>add('mail',i,g,'receives mail'))}}));
    J.push(job('Nameservers',async()=>{const m=await dns(H,'NS');if(m.length){const g=group(n,'Nameservers');m.forEach(i=>add('ns',i,g,'nameserver'))}}));
    J.push(job('Email policy',async()=>{
      const c=s=>s.replace(/"/g,'');
      const spf=(await dns(H,'TXT')).map(c).find(t=>t.startsWith('v=spf1'));
      n.info.SPF=spf||'none published';
      n.info.DMARC=(await dns('_dmarc.'+H,'TXT')).map(c).find(t=>/^v=DMARC1/i.test(t))||'none at this name';
      const inc=[...(spf||'').matchAll(/include:(\S+)/g)];
      if(inc.length){const g=group(n,'Mail senders');inc.forEach(m=>add('service',m[1],g,'may send mail'))}
    }));
    J.push(job('Registration',async()=>{
      const d=await regOf(H);if(d.ends)n.info.Expires=d.ends.slice(0,10);
      if(d.born){n.info.Registered=d.born.slice(0,10);n.warn=Date.now()-new Date(d.born)<90*864e5}
      add('org',d.registrar,n,'registrar');
    }));
    if(full)J.push(job('Certificates',async()=>{
      const d=await getJSON(`https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(H)}&include_subdomains=true&expand=dns_names`,8000);
      const s=[...new Set(d.flatMap(c=>c.dns_names))].filter(s=>s.endsWith('.'+H)&&!s.startsWith('*')).slice(0,24);
      if(s.length){const g=group(n,'Certificate names');s.forEach(i=>add('domain',i,g,'certificate'))}
    }));
  }
  await Promise.all(J);
  n.busy=false;n.done=true;n.miss=miss;scans--;
  if(n.gone)toast(H+' does not exist. Check the spelling.');else if(miss.length)toast('No answer from: '+miss.join(', '));
  if(sel===n)showNode();
  layout();stat();
}

/* ---------- graph layout and drawing ---------- */
const mx=document.createElement('canvas').getContext('2d');
/* A node is a disc with a label. n.x,n.y is the middle of the disc, n.r its radius, n.side where the label sits
   (1 right, -1 left, 0 below), n.lw the label width and n.w disc plus label. n.tx,n.ty is where it is heading. */
const FS=14,FF='Geist,system-ui,sans-serif',FONT=`500 ${FS}px ${FF}`,ROW=46;
const rmq=matchMedia('(prefers-reduced-motion:reduce)'),gStill=()=>mode==='performance'||rmq.matches;
const cut=s=>s.length>30?s.slice(0,28)+'…':s;
const tws=new Map(),tw=s=>{let w=tws.get(s);if(w==null){mx.font=FONT;tws.set(s,w=mx.measureText(s).width)}return w};
const flag=n=>n.busy?'Searching':n.warn?'New site':n.weak?'Weak spots':n.shared?'Shared':'';
const under=n=>n.type==='group'?'':words&&n.rel?n.rel:!n.parent||G.k>1.35?NAME[n.type]||'':'';
function wide(n){
  const f=flag(n);n.r=n.type==='group'?13:n.parent?18:stack()?30:38;n.fw=f?tw(f)+22:0;
  n.lw=Math.max((n.parent?1:1.2)*tw(text(n))+n.fw,words&&n.rel?tw(n.rel):0);return n.w=n.r*2+9+n.lw;
}
const text=n=>n.type==='group'?`${n.label}  ${n.kids.length+X.filter(e=>e[0]===n.id).length}${n.shut?', folded':''}`:cut(n.label);
/* kinds switched off in the legend. A starting target always stays */
const off=new Set(),hid=n=>!!n.parent&&(n.type==='group'?n.kids.length>0&&n.kids.every(i=>off.has(N.get(i)?.type)):off.has(n.type));
const kids=n=>n.shut?[]:n.kids.map(i=>N.get(i)).filter(c=>c&&!hid(c));
function layout(){
  dirty=true;heads=[];let y=0;
  if(narrow()){
    const walk=(n,x)=>{wide(n);n.side=1;delete n.rot;n.tx=x;n.ty=y+n.r;y+=n.parent?ROW:n.r*2+16;for(const c of kids(n)){wide(c);walk(c,x+22+c.r)}};
    for(const r of roots()){wide(r);walk(r,r.r);y+=34}
  }else{
    const size=n=>{const k=kids(n);return n.s=k.length?k.reduce((a,c)=>a+size(c),0):1};
    for(const r of roots()){
      size(r);wide(r);let a=0,b=0;const L=[],R=[];
      for(const c of kids(r)){if(b<=a){R.push(c);b+=c.s}else{L.push(c);a+=c.s}}
      const H=Math.max(a,b,3)*ROW;r.tx=0;r.ty=y+H/2;r.side=0;delete r.rot;
      for(const[l,s,n]of[[R,1,b],[L,-1,a]]){
        const wd=[],deep=(n,d)=>{wide(n);wd[d]=Math.max(wd[d]||0,n.w);kids(n).forEach(c=>deep(c,d+1))};l.forEach(c=>deep(c,0));
        const put=(n,d,x,top)=>{n.side=s;delete n.rot;n.tx=x+s*n.r;n.ty=top+n.s*ROW/2;let t=top;for(const c of kids(n)){put(c,d+1,x+s*(wd[d]+66),t);t+=c.s*ROW}};
        let t=y+(H-n*ROW)/2;for(const c of l){put(c,0,s*Math.max(r.r+78,r.lw/2+30),t);t+=c.s*ROW}
      }
      y+=H+90;
    }
  }
  for(const n of N.values())if(n.pin){n.tx=n.pin[0];n.ty=n.pin[1]}
  if(auto)fit();
}
const visible=n=>{if(hid(n))return false;for(let p=n.parent&&N.get(n.parent);p;p=p.parent&&N.get(p.parent))if(p.shut||hid(p))return false;return true};
let shown=()=>[...N.values()].filter(visible),up=n=>N.get(n.parent),lm='tree',words=false;const stack=()=>narrow()&&lm==='tree';
/* labels never shrink below 13px on screen, so their size on the map depends on the zoom */
const grow=k=>Math.min(19,Math.max(13,FS*k))/FS/k;
function bounds(a,k){
  const q=grow(k);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const n of a){
    const w=n.lw*q,o=n.r+9;let l=n.r,r=n.r,u=n.r,d=n.r;
    if(n.rot!=null){const c=Math.cos(n.rot)*(o+w),s=Math.sin(n.rot)*(o+w);l=Math.max(l,-c);r=Math.max(r,c);u=Math.max(u,-s);d=Math.max(d,s)}
    else if(n.side===0){l=r=Math.max(n.r,w/2);d=n.r+44*q}else if(n.side<0)l=o+w;else r=o+w;
    x0=Math.min(x0,n.tx-l);x1=Math.max(x1,n.tx+r);y0=Math.min(y0,n.ty-u);y1=Math.max(y1,n.ty+d);
  }
  for(const s of heads){y0=Math.min(y0,s.y-10*q);x1=Math.max(x1,s.x+tw(s.s)*q)}
  return[x0,y0,x1,y1];
}
/* the part of the page not covered by controls */
const room=()=>{const W=gc.clientWidth,H=gc.clientHeight,s=gs.classList.contains('on');return narrow()?{l:24,t:148,r:14,b:s?H*.56+24:116,W,H}:H<440?{l:30,t:80,r:s?396:80,b:52,W,H}:{l:36,t:W<1180?148:96,r:s?396:36,b:112,W,H}};
function fit(){
  const a=shown();if(!a.length||!gc.clientWidth)return;const m=room(),w=m.W-m.l-m.r,g=m.H-m.t-m.b;
  let k=1,b;for(let i=0;i<4;i++){b=bounds(a,k);k=Math.max(.06,Math.min(stack()?1.05:1.25,w/(b[2]-b[0]),stack()?9:g/(b[3]-b[1])))}
  if(stack())k=Math.max(.72,k);G.tk=k;
  if(stack()){const r=N.get(last?.id);G.tx=m.l-b[0]*k;G.ty=m.t-(r?r.ty-r.r:b[1])*k}
  else{G.tx=m.l+w/2-(b[0]+b[2])/2*k;G.ty=m.t+g/2-(b[1]+b[3])/2*k}
  dirty=true;
}
/* move the view only as far as needed to show a node, or put it in the middle */
function bring(n,mid){
  const m=room(),k=G.tk,x=n.tx*k+G.tx,y=n.ty*k+G.ty,c=(v,a,b)=>mid?(a+b)/2:Math.max(a,Math.min(Math.max(a,b),v)),X1=c(x,m.l+30,m.W-m.r-(narrow()?120:150)),Y1=c(y,m.t+30,m.H-m.b-40);
  if(Math.abs(X1-x)+Math.abs(Y1-y)<1)return;auto=false;G.tx+=X1-x;G.ty+=Y1-y;dirty=true;
}
const gc=h('canvas',{tabIndex:0});let gx=gc.getContext('2d'),heads=[],near=null,act=null,hov=null,gT=0,gP=0,flowTill=0,bornAt=0;   // gx is swapped while a picture is saved

/* node art: a small dot picture on a disc of dots. Round is a name or place, square a server, six-sided a company, person or breach */
const GLY={domain:'..#####.. .#..#..#. #..#.#..# #..#.#..# ######### #..#.#..# #..#.#..# .#..#..#. ..#####..',ip:'####### #.#...# ####### ....... ####### #.#...# #######',ns:'#.##### ....... #.##### ....... #.##### ....... #.#####',mail:'......... ######### ##.....## #.#...#.# #..#.#..# #...#...# #.......# ######### .........',service:'...#... ..###.. .#.#.#. #..#..# ...#... ...#... ...#...',org:'.#####. .#.#.#. .#####. .#.#.#. .#####. .##.##. .##.##.',company:'####... #..#### #..#..# ####..# #..#### #..#..# ####..#',place:'..###.. .#...#. .#.#.#. .#...#. ..#.#.. ..###.. ...#...',person:'..###.. ..###.. ..###.. ....... .#####. ####### #######',breach:'...#... ...#... ...#... ...#... ...#... ....... ...#...',less:'..... ..... ##### ..... .....',more:'..#.. ..#.. ##### ..#.. ..#..'};
const SHAPE={ip:1,ns:1,mail:1,service:1,org:2,company:2,person:2,breach:2};
const sprites=new Map();
function sprite(type,on,px){
  const s=[14,22,34,52,80,120,180,280,420].find(v=>v>=px)||420,key=type+on+s;let c=sprites.get(key);if(c)return c;
  sprites.set(key,c=document.createElement('canvas'));c.width=c.height=s;
  const g=type==='less'||type==='more'?9:13,sh=SHAPE[type]||0,x=c.getContext('2d'),m=g/2,art=(GLY[type]||'### ### ###').split(' '),o=(g-art.length)/2;
  x.scale(s/g,s/g);x.beginPath();
  if(sh===1)x.roundRect(.6,.6,g-1.2,g-1.2,2.4);else if(sh===2){for(let i=0;i<6;i++)x.lineTo(m+Math.sin(i*Math.PI/3)*(m-.15),m-Math.cos(i*Math.PI/3)*(m-.15));x.closePath()}else x.arc(m,m,m-.3,0,7);
  x.fillStyle=on?'#f3f3f0':'#141417';x.fill();x.strokeStyle=on?'#fff':'#66666e';x.lineWidth=Math.max(.24,g/s);x.stroke();
  for(let j=0;j<g;j++)for(let i=0;i<g;i++){
    const a=Math.abs(i+.5-m),b=Math.abs(j+.5-m),lit=art[j-o]?.[i-o]==='#';
    if(!lit&&(s<30||(sh===1?Math.max(a,b)>m-1.3||a+b>g-4:sh===2?a>m*.866-.9||a*.577+b>m-1.1:Math.hypot(a,b)>m-1.1)))continue;
    x.fillStyle=lit?(on?'#0a0a0b':'#f3f3f0'):on?'#c9c9c5':'#3a3a41';x.beginPath();x.arc(i+.5,j+.5,lit?(s<30?.55:.42):.2,0,7);x.fill();
  }
  return c;
}
/* the same art as an element, for the legend and the sheet */
const discEl=(type,px,on=false)=>{const s=sprite(type,on,px*2),c=h('canvas',{className:'tg-disc',width:s.width,height:s.height});c.getContext('2d').drawImage(s,0,0);c.style.width=c.style.height=px+'px';c.setAttribute('aria-hidden','true');return c};
function size(c,x){const r=mode==='performance'?1:Math.min(2,devicePixelRatio),W=c.clientWidth,H=c.clientHeight;if(c.width!==Math.round(W*r)||c.height!==Math.round(H*r)){c.width=Math.round(W*r);c.height=Math.round(H*r)}x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,H);return[W,H]}
function link(a,b,t,faint){
  const x=gx,g=1/Math.min(1,G.k),flat=gStill(),age=flat?1:Math.max(0,Math.min(1,(t-b.born)/550)),on=near&&near.has(a)&&near.has(b);let p;
  if(stack()&&!faint)p=[a.x,a.y+a.r+4,a.x,b.y,a.x,b.y,b.x-b.r-5,b.y];
  else if(lm==='tree'&&!faint){const s=b.x>=a.x?1:-1,x1=a.x+s*(a.r+5+(a.side===s?(a.la||0)*(a.lw*(a.lq||1)+12):a.parent?0:5)),x2=b.x-s*(b.r+5),d=Math.max(20,Math.abs(x2-x1)*.5);p=[x1,a.y,x1+s*d,a.y,x2-s*d,b.y,x2,b.y]}
  else{
    const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy)||1,X=dx/L,Y=dy/L,w=Math.min(70,L*(faint?.2:.1)),x1=a.x+X*(a.r+(a.parent?5:10)),y1=a.y+Y*(a.r+(a.parent?5:10)),x2=b.x-X*(b.r+5),y2=b.y-Y*(b.r+5),cx=(x1+x2)/2-Y*w,cy=(y1+y2)/2+X*w;
    p=[x1,y1,x1+(cx-x1)*.66,y1+(cy-y1)*.66,x2+(cx-x2)*.66,y2+(cy-y2)*.66,x2,y2];
  }
  x.globalAlpha=Math.min(a.a??1,b.a??1)*(faint?age:1)*(lm==='kind'&&!on?.45:1);
  const P=N.get(b.parent),busy=P&&(P.busy||N.get(P.parent)?.busy);
  cord(p,{age,on,g,dots:faint,flow:!flat&&!faint&&age===1&&(mode==='cinematic'||busy||(on&&t<flowTill))&&(t/1500+b.ty*.013+100)%1});
}
/* one curved arrow. dots draws it as a row of dots, flow is where a travelling dot is, 0 to 1 */
function cord(p,o){
  const x=gx,[x1,y1,a,b,c,d,x2,y2]=p,L=Math.hypot(x2-x1,y2-y1)*1.3+10,ink=o.on?'#f3f3f0':o.dots?'#8d8d95':'#6d6d75';
  x.strokeStyle=ink;x.lineCap=o.dots?'round':'butt';x.lineWidth=(o.dots?2.2:o.on?1.9:1.3)*o.g;x.setLineDash(o.dots?[.01,6*o.g]:o.age<1?[L*o.age,L]:[]);
  x.beginPath();x.moveTo(x1,y1);x.bezierCurveTo(a,b,c,d,x2,y2);x.stroke();x.setLineDash([]);
  if(o.age>=1){const s=7*Math.min(2,o.g),k=Math.atan2(y2-d,x2-c),X=Math.cos(k),Y=Math.sin(k);x.fillStyle=o.on?ink:'#a3a3aa';x.beginPath();x.moveTo(x2+X,y2+Y);x.lineTo(x2-X*s-Y*s*.55,y2-Y*s+X*s*.55);x.lineTo(x2-X*s+Y*s*.55,y2-Y*s-X*s*.55);x.fill()}
  if(typeof o.flow==='number'){const u=o.flow,v=1-u,q=(p,c,d,e)=>v*v*v*p+3*v*v*u*c+3*v*u*u*d+u*u*u*e;x.fillStyle='#fff';x.beginPath();x.arc(q(x1,a,c,x2),q(y1,b,d,y2),2.6*o.g,0,7);x.fill()}
}
/* a node and everything one link away, looking through the small group discs */
function around(n){
  const s=new Set([n]),put=m=>m&&s.add(m),p=N.get(n.parent),mine=g=>g.kids.map(i=>N.get(i));put(p);if(p?.type==='group')put(N.get(p.parent));
  for(const c of mine(n)){put(c);if(c?.type==='group')mine(c).forEach(put)}
  for(const[i,j]of X){const A=N.get(i),B=N.get(j);if(!A||!B)continue;if(B===n){put(A);if(A.type==='group')put(N.get(A.parent))}else if(A===n||A.parent===n.id&&A.type==='group')put(B)}
  return s;
}
/* decide which labels fit without touching a disc or another label. The picked node and its neighbours go first */
function placeLabels(a,k){
  const q=grow(k),S=a.map(n=>[n,n.x-n.r,n.y-n.r,n.x+n.r,n.y+n.r]),rank=n=>n===act?0:!n.parent?1:near?.has(n)?2:n.type==='group'?3:4;
  for(const n of a)n.rk=rank(n);
  for(const n of[...a].sort((a,b)=>a.rk-b.rk)){
    const w=n.lw*q,g=FS*q*(n.parent?1.4:1.7)+(n.sb?FS*q*1.3:0),x=n.side===0?n.x-w/2:n.side<0?n.x-n.r-9-w:n.x+n.r+9,y=n.side===0?n.y+n.r+(n.parent?6:14):n.y-g/2;
    n.lq=q;n.bx=[x,y,w,g];n.ok=n.rk===0||(n.rot!=null?n.rk<3||n.slot*k>=15:!S.some(s=>s[0]!==n&&s[1]<x+w&&s[3]>x&&s[2]<y+g&&s[4]>y));
    if(n.ok&&n.rot==null)S.push([n,x,y,x+w,y+g]);
  }
}
function drawLabel(n){
  const x=gx,q=n.lq,s=FS*q,T=text(n),F=flag(n),top=n.parent?1:1.2,w=tw(T)*q*top;let[X0,Y0,W,H]=n.bx,turn=n.rot!=null;x.save();
  if(turn){const back=Math.cos(n.rot)<0;x.translate(n.x,n.y);x.rotate(back?n.rot+Math.PI:n.rot);X0=back?-n.r-9-W:n.r+9;Y0=-H/2}
  else{const g=x.globalAlpha;x.globalAlpha=g*.8;x.fillStyle='#060607';x.beginPath();x.roundRect(X0-5*q,Y0,W+10*q,H,8*q);x.fill();x.globalAlpha=g}
  /* text hugs its disc: left-hand labels end at the disc, labels below are centred */
  const fw=n.fw*q,line=w+fw,at=turn?(X0<0?X0+W-line:X0):n.side===0?X0+(W-line)/2:n.side<0?X0+W-line:X0,y=Y0+s*(n.parent?.72:.9);
  x.textBaseline='middle';x.textAlign='left';x.font=`${n.parent?500:600} ${s*top}px ${FF}`;x.fillStyle=n===act?'#fff':n.type==='group'?'#a9a9b0':'#e6e6e2';x.fillText(T,at,y);
  if(F){const p=at+w+8*q;x.font=`500 ${s}px ${FF}`;x.strokeStyle='#8d8d95';x.lineWidth=q;x.beginPath();x.roundRect(p,y-s*.7,fw-8*q,s*1.36,s);x.stroke();x.fillStyle='#f3f3f0';x.fillText(F,p+7*q,y)}
  if(n.sb){x.font=`400 ${s*.95}px ${FF}`;x.fillStyle='#a3a3aa';const sw=tw(n.sb)*q*.95;x.fillText(n.sb,turn?(X0<0?X0+W-sw:X0):n.side===0?X0+(W-sw)/2:n.side<0?X0+W-sw:X0,y+s*(n.parent?1.22:1.4))}
  x.restore();
}
function drawDisc(n,t,D){
  const x=gx,flat=gStill(),u=flat?1:Math.max(0,Math.min(1,(t-n.born)/420)),pop=Math.max(0,1+2.4*(u-1)**3+1.4*(u-1)**2),r=n.r*pop*(n===act&&n.type!=='group'?1.1:1);
  x.globalAlpha=(n.a??1)*Math.min(1,u*2);x.drawImage(sprite(n.type==='group'?(n.shut?'more':'less'):n.type,n===sel,2*r*D),n.x-r,n.y-r,2*r,2*r);
  const ring=!n.parent||n.busy||flag(n);if(!ring||n.r*D<8)return;
  const c=n.parent?20:36,R=r+(n.parent?5:8),spin=flat?0:n.busy?t/900:mode==='cinematic'&&!n.parent?t/9000:0;x.fillStyle=n.busy||n===sel?'#fff':'#a3a3aa';
  for(let i=0;i<c;i++){const g=i/c*6.2832+spin,tail=n.busy&&!flat?.4+1.3*(i/c):1;x.beginPath();x.arc(n.x+Math.cos(g)*R,n.y+Math.sin(g)*R,(n.parent?.85:1.15)*tail,0,7);x.fill()}
}
let dotTile=null;
function dotGrid(W,H,t){
  const x=gx;if(!dotTile){const c=document.createElement('canvas');c.width=c.height=64;const y=c.getContext('2d');y.fillStyle='#2f2f35';y.beginPath();y.arc(32,32,2.7,0,7);y.fill();dotTile=x.createPattern(c,'repeat')}
  let s=30*G.k;while(s<22)s*=2;while(s>=44)s/=2;
  dotTile.setTransform(new DOMMatrix([s/64,0,0,s/64,G.x,G.y]));x.fillStyle=dotTile;x.fillRect(0,0,W,H);
  /* while something is being looked up, a ring of brighter dots spreads out from it */
  const work=[...N.values()].filter(n=>n.busy).slice(0,3),rest=!work.length&&mode==='cinematic',every=rest?5200:1900;   // cinematic: a slow, faint ring at rest too
  if(!gStill())for(const n of rest?roots().slice(0,1):work){
    const cx=n.x*G.k+G.x,cy=n.y*G.k+G.y,f=(t%every)/every,R=40+f*430,o=s/2,fx=((G.x+o)%s+s)%s,fy=((G.y+o)%s+s)%s;x.fillStyle='#f3f3f0';
    for(let i=fx+Math.ceil((Math.max(0,cx-R-36)-fx)/s)*s;i<Math.min(W,cx+R+36);i+=s)for(let j=fy+Math.ceil((Math.max(0,cy-R-36)-fy)/s)*s;j<Math.min(H,cy+R+36);j+=s){const d=Math.abs(Math.hypot(i-cx,j-cy)-R);if(d<36){x.globalAlpha=(1-d/36)*(1-f)*(rest?.5:.8);x.beginPath();x.arc(i,j,1.7,0,7);x.fill()}}
  }
  x.globalAlpha=1;
}
/* before the first trace: what a trace turns up, drawn as an empty plan */
const PLAN=[['ip','Servers',1,-1],['mail','Mail',1,0],['org','Companies',1,1],['ns','Nameservers',-1,-1],['domain','Subdomains',-1,0],['place','Locations',-1,1]];
function drawPlan(W,H,t,D){
  const x=gx,s=narrow(),R=s?32:46,r=s?20:27,cx=W/2,cy=s?178:Math.max(190,H*.31),dx=s?W/2-56:Math.min(330,W/2-90),dy=s?74:104,flat=gStill(),u=flat?9:(t-bornAt)/500;
  x.textAlign='center';x.textBaseline='middle';
  const one=(type,s1,px,py,r,g,bold)=>{const v=Math.max(0,Math.min(1,g)),z=r*(.6+.4*v);x.globalAlpha=v;x.drawImage(sprite(type,bold,2*z*D),px-z,py-z,2*z,2*z);x.font=`${bold?600:500} ${s?13:14}px ${FF}`;x.fillStyle=bold?'#f3f3f0':'#a3a3aa';x.fillText(s1,px,py+r+(bold?24:15))};
  PLAN.forEach(([type,s1,sd,row],i)=>{const px=cx+sd*dx,py=cy+row*dy,x1=cx+sd*(R+12),x2=px-sd*(r+6),m=(x1+x2)/2,g=u-.6-i*.14;x.globalAlpha=1;if(g>0)cord([x1,cy,m,cy,m,py,x2,py],{age:Math.min(1,g),g:1,flow:mode==='cinematic'&&!flat&&g>1&&(t/2200+i*.37)%1});one(type,s1,px,py,r,g-.6)});
  one('domain','Your target',cx,cy,R,u*1.4,true);x.fillStyle='#a3a3aa';for(let i=0;i<40;i++){const g=i/40*6.2832+(mode==='cinematic'&&!flat?t/9000:0);x.beginPath();x.arc(cx+Math.cos(g)*(R+7),cy+Math.sin(g)*(R+7),1.1,0,7);x.fill()}
  x.globalAlpha=1;return!flat&&u<5;
}
/* draws the whole page into gx. ease is how far fades move this frame; plain is for a saved picture. True while something still moves */
function paintGraph(W,H,t,ease=1,plain=false){
  const x=gx,D0=x.getTransform().a;let moving=false;
  if(!plain&&mode!=='performance')dotGrid(W,H,t);
  if(!N.size)return drawPlan(W,H,t,D0);
  const a=shown(),on=new Set(a),k=G.k,to=(n,p,v)=>{const d=v-(n[p]??(p==='a'?1:0));if(Math.abs(d)<.02)n[p]=v;else{n[p]=v-d*(1-ease);moving=true}};
  act=plain?null:on.has(sel)?sel:on.has(hov)?hov:null;near=act&&around(act);
  /* zoomed far out, discs keep a few pixels so the shape of the graph stays readable */
  for(const n of a){wide(n);n.r=Math.max(n.r,(n.parent?Math.min(ROW*k*.42,n.kids.length&&n.type!=='group'?6:4):15)/k);n.sb=under(n);to(n,'a',near&&!near.has(n)?(act===sel?.24:.5):1)}
  placeLabels(a,k);for(const n of a)to(n,'la',n.ok?1:0);
  x.save();x.translate(G.x,G.y);x.scale(k,k);
  const x0=-G.x/k-60,y0=-G.y/k-60,x1=(W-G.x)/k+60,y1=(H-G.y)/k+60,out=(p,q)=>Math.max(p.x,q.x)<x0||Math.min(p.x,q.x)>x1||Math.max(p.y,q.y)<y0||Math.min(p.y,q.y)>y1;
  const L=[];for(const n of a){const p=up(n);if(p&&on.has(p)&&!out(p,n))L.push([p,n])}
  for(const[p,c]of X){const A=N.get(p),B=N.get(c),P=lm==='tree'?A:A?.type==='group'?N.get(A.parent):A;if(P!==B&&on.has(P)&&on.has(B)&&!out(P,B)&&(!stack()||P===sel||B===sel))L.push([P,B,true])}
  const lit=l=>near&&near.has(l[0])&&near.has(l[1]);for(const l of L)if(!lit(l))link(l[0],l[1],t,l[2]);for(const l of L)if(lit(l))link(l[0],l[1],t,l[2]);
  x.globalAlpha=1;x.textAlign='left';x.textBaseline='middle';x.fillStyle='#a3a3aa';if(heads.length){x.font=`500 ${FS*grow(k)}px ${FF}`;for(const s of heads)x.fillText(s.s,s.x,s.y)}
  for(const n of a)if(n.x>x0&&n.x<x1&&n.y>y0&&n.y<y1)drawDisc(n,t,D0*k);
  for(const n of a){if(n.la<.03)continue;const[l,g,w,b]=n.bx;if(n.rot==null&&(l>x1||l+w<x0||g>y1||g+b<y0))continue;x.globalAlpha=n.a*n.la*(gStill()?1:Math.max(0,Math.min(1,(t-n.born-120)/300)));drawLabel(n)}
  x.restore();x.globalAlpha=1;return moving;
}
function drawGraph(t){
  const flat=gStill(),cin=mode==='cinematic'&&!flat,e=flat?1:1-Math.exp(-Math.min(50,Math.max(4,t-gT))/90);gT=t;
  let moving=(scans>0&&!flat)||(sel&&!flat&&t<flowTill);
  for(const k of['x','y','k']){const d=G['t'+k]-G[k];if(!d)continue;if(Math.abs(d)<(k==='k'?.0004:.05))G[k]=G['t'+k];else G[k]+=d*e;moving=true}
  for(const n of N.values()){const a=n.tx-n.x,b=n.ty-n.y;if(a||b){if(Math.abs(a)+Math.abs(b)<.15){n.x=n.tx;n.y=n.ty}else{n.x+=a*e;n.y+=b*e}moving=true}if(!flat&&t-n.born<700)moving=true}
  if(!moving&&!dirty&&!(cin&&t-gP>30))return;gP=t;dirty=false;   /* only the travelling dots left to draw: 30 frames a second is plenty */
  gc.parentNode.classList.toggle('empty',!N.size);
  const[W,H]=size(gc,gx);if(paintGraph(W,H,t,e))dirty=true;
}
/* pan, pinch, wheel and tap, shared by the graph and the globe */
function gestures(c,o){
  const P=new Map();let mv=0,gap=0,hold=null,mid=null,vx=0,vy=0,vt=0,many=false;
  const at=e=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  c.onpointerdown=e=>{try{c.setPointerCapture(e.pointerId)}catch{}const p=at(e);P.set(e.pointerId,p);vx=vy=0;if(P.size===1){mv=0;many=false;hold=o.grab?.(p)}else{mv=99;many=true;hold=null;gap=0;mid=null}};
  c.onpointermove=e=>{
    const q=P.get(e.pointerId);if(!q){if(!P.size&&e.pointerType==='mouse')o.hover?.(at(e));return}const p=at(e);P.set(e.pointerId,p);
    if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(gap)o.zoom(d/gap,m[0],m[1]);if(mid&&o.pinchPan)o.pan(m[0]-mid[0],m[1]-mid[1]);gap=d;mid=m;return}
    const dx=p[0]-q[0],dy=p[1]-q[1],dt=Math.max(4,e.timeStamp-vt);vt=e.timeStamp;vx=vx*.6+dx/dt*.4;vy=vy*.6+dy/dt*.4;mv+=Math.hypot(dx,dy);
    if(mv>6)hold?o.drag(hold,p):o.pan(dx,dy);
  };
  c.onpointerup=c.onpointercancel=e=>{const p=P.get(e.pointerId);P.delete(e.pointerId);gap=0;mid=null;if(p&&mv<=6&&!P.size&&e.type==='pointerup')o.tap(p);else if(!P.size){if(!hold&&!many&&e.timeStamp-vt<60)o.fling?.(vx,vy);o.end?.()}hold=null};
  c.onpointerleave=()=>o.hover?.(null);
  c.addEventListener('wheel',e=>{e.preventDefault();o.zoom(Math.exp(-e.deltaY*(e.deltaMode?.05:e.ctrlKey?.01:.0015)),...at(e),true)},{passive:false});
}
/* the disc under a point, with a finger-sized margin, or the label under it */
const hit=([X,Y])=>{
  const x=(X-G.x)/G.k,y=(Y-G.y)/G.k,a=shown();let best=null,bd=1e9;
  for(const n of a){const d=Math.hypot(n.x-x,n.y-y);if(d<Math.max(n.r+5,22/G.k)&&d<bd){bd=d;best=n}}
  return best&&bd<=best.r?best:a.find(n=>n.ok&&n.rot==null&&n.bx&&x>n.bx[0]&&x<n.bx[0]+n.bx[2]&&y>n.bx[1]&&y<n.bx[1]+n.bx[3])||best;
};
gestures(gc,{
  pinchPan:true,
  grab(p){if(stack())return null;const n=hit(p);if(n)n.grip=[n.x-(p[0]-G.x)/G.k,n.y-(p[1]-G.y)/G.k];return n},
  drag(n,p){const g=n.grip||[0,0];n.pin=[(p[0]-G.x)/G.k+g[0],(p[1]-G.y)/G.k+g[1]];[n.tx,n.ty]=n.pin;n.x=n.tx;n.y=n.ty;auto=false;dirty=true},
  hover(p){const n=p&&N.size?hit(p)||null:null;if(n===hov)return;hov=n;gc.style.cursor=n?'pointer':'';dirty=true},
  pan(x,y){auto=false;G.x=G.tx=G.x+x;G.y=G.ty=G.y+y;G.tk=G.k;dirty=true},
  fling(x,y){if(gStill()||Math.hypot(x,y)<.12)return;G.tx=G.x+x*150;G.ty=G.y+y*150;dirty=true},
  zoom(f,x,y,soft){
    auto=false;const o=soft&&!gStill()?{x:G.tx,y:G.ty,k:G.tk}:G,k=Math.min(3,Math.max(.06,o.k*f));f=k/o.k;
    G.tx=x-(x-o.x)*f;G.ty=y-(y-o.y)*f;G.tk=k;if(o===G){G.x=G.tx;G.y=G.ty;G.k=k}dirty=true;
  },
  tap(p){
    const n=hit(p);if(n?.type==='group'){n.shut=!n.shut;auto=false;anchor=n;layout();return}
    sel=n||null;flowTill=performance.now()+2600;showNode();gs.scrollTop=0;if(n)auto&&!stack()?fit():bring(n);
  }
});
gc.ondblclick=e=>{const r=gc.getBoundingClientRect(),n=hit([e.clientX-r.left,e.clientY-r.top]);if(n&&n.type!=='group'&&canExpand(n)&&!n.done&&!n.busy){expand(n,n.type==='domain').then(showNode);showNode()}};

/* ---------- graph view ---------- */
const gin=h('input',{placeholder:'Domain, IP, link or sender',ariaLabel:'Target',autocapitalize:'none',autocomplete:'off',spellcheck:false,enterKeyHint:'go',onkeydown:e=>{if(e.key==='Enter'){gin.blur();trace(gin.value)}}});
const gs=h('aside',{className:'sheet',ariaLabel:'Details'}),gf=h('div',{className:'tg-count'}),gform=h('div',{className:'tg-form'},gin,btn('Trace',()=>trace(gin.value),'pri'));
view('graph',1,gc,gform,gs,gf).show=()=>{layout();stat()};
function stat(){
  const l=[...N.values()].filter(n=>n.type!=='group'),b=l.filter(n=>n.busy);if(!l.length&&!V.graph.el.classList.contains('empty'))bornAt=performance.now();
  V.graph.el.classList.toggle('empty',!l.length);gf.textContent=l.length?`${l.length} found${scans?', searching '+(b[0]?b[0].label:'')+(b.length>1?` and ${b.length-1} more`:''):''}`:'';dirty=true;
}
const NAME={ip:'IP address',ns:'Nameserver',mail:'Mail server',org:'Network or registrar',place:'Server location',service:'Mail sender',domain:'Domain'};
function showNode(){
  dirty=true;gs.classList.toggle('on',!!sel);if(!sel)return;const n=sel,L=linked(n),miss=!!n.miss?.length&&!n.busy;
  const run=()=>{n.done=false;expand(n,n.type==='domain').then(showNode);showNode()},note=(t,s)=>h('div',{className:'tg-note'},h('strong',{textContent:t}),h('p',{textContent:s}));
  const left=new Map(Object.entries(n.info).filter(([,v])=>v!=null&&v!=='')),sect=(t,ks)=>{const l=ks.filter(k=>left.has(k)).map(k=>[k,left.get(k)]);ks.forEach(k=>left.delete(k));return l.length&&h('section',{},h('h2',{textContent:t}),h('dl',{className:'k-kv'},l.flatMap(([k,v])=>{const g=gist(k,v);return[h('dt',{textContent:FACT[k]||k}),h('dd',{},g||String(v),g&&g!==v&&/^v=/.test(v)&&h('code',{textContent:v}))]})))};
  const facts=FACTS.map(([t,ks])=>sect(t,ks)),rest=sect('More facts',[...left.keys()]);
  const list=h('div',{className:'tg-rows'}),fill=m=>list.replaceChildren(...L.slice(0,m).map(([c,r])=>nrow(c,r)),...(L.length>m?[btn(`Show all ${L.length}`,()=>fill(999))]:[]));fill(6);
  gs.replaceChildren(...[
    h('div',{className:'tg-head'},discEl(n.type,52),h('div',{},h('strong',{textContent:n.label}),h('p',{textContent:NAME[n.type]||n.type})),btn('Close',()=>{sel=null;showNode()})),
    n.gone&&note('This name does not exist','No website or email answers under it. Check the spelling.'),
    n.warn&&note('New site','Registered under 90 days ago. Many scam sites are this young, so be careful with it.'),
    n.weak&&note('Weak spots on record','Shodan lists known weaknesses for software on this server. That is a lead to check, not proof it can be broken into.'),
    n.shared&&note('Shared','Linked to more than one of your targets. Big providers serve many unrelated sites, so treat this as a lead, not proof.'),
    miss&&note('Some sources did not answer','No reply for: '+n.miss.join(', ').toLowerCase()+'.'),
    h('div',{className:'tg-acts'},canExpand(n)&&(!n.done||miss)&&Object.assign(btn(n.busy?'Searching':miss?'Try again':n.type==='ip'?'Find who runs this server':n.type==='company'?'Map this company':'Find what it links to',run,'pri'),{disabled:!!n.busy}),
      ['domain','ip'].includes(n.type)&&btn('Check reputation',()=>{iin.value=n.label;go('intel');lookup()}),n.type==='domain'&&btn('Risk report',()=>{rin.value=n.label;go('report');report()}),copy(n.label)),
    ...facts,rest,L.length&&h('section',{},h('h2',{textContent:`Linked to ${L.length}`}),list)].filter(Boolean));
}
/* the sheet: facts in groups, with the technical ones put in words */
const FACTS=[['About',['About','Founded','Staff']],['Registration',['Registered','Expires']],['Email protection',['SPF','DMARC']],['Network',['ASN','Services','Known weaknesses']],['History',['First archived','Years archived','Breaches']]];
const FACT={SPF:'Who may send its mail',DMARC:'What happens to fakes',ASN:'Network number',Services:'Open services'};
const gist=(k,v)=>k==='DMARC'?(/p=reject/i.test(v)?'Fake mail is refused':/p=quarantine/i.test(v)?'Fake mail goes to spam':/p=none/i.test(v)?'Fakes are reported, not stopped':'No policy at this name'):
  k==='SPF'?(v==='v=spf1 -all'?'No server may send mail as it':/-all/.test(v)?'Only the servers it lists':/~all/.test(v)?'Listed servers. Others look suspicious':/^v=/.test(v)?'A list, not strictly enforced':'Nothing published'):'';
/* everything one link away, with the reason, leaving out the group discs */
const linked=n=>{
  const L=[],put=(m,r)=>{if(m&&m!==n&&!L.some(x=>x[0]===m))L.push([m,r?r[0].toUpperCase()+r.slice(1):NAME[m.type]])},down=g=>{for(const i of g.kids){const c=N.get(i);if(c)c.type==='group'?down(c):put(c,c.rel)}};
  const p=upx(n);if(p)put(p,'found from here'+(n.rel?', '+n.rel:''));down(n);
  for(const[i,j,r]of X){const A=N.get(i),B=N.get(j);if(!A||!B)continue;const o=A.type==='group'?upx(A):A;if(B===n)put(o,'also linked'+(r?', '+r:''));else if(o===n)put(B,r)}
  return L;
};

/* ---------- home: drawn by ui/home.js ---------- */
view('home',0);

/* ---------- report ---------- */
const rin=h('input',{placeholder:'example.com',ariaLabel:'Domain',autocapitalize:'none',autocomplete:'off',spellcheck:false}),rout=h('div');
let report;   // set in ui/report.js, which draws both of these pages
view('report',0,h('h1',{textContent:'Risk report'}),h('p',{className:'dim',textContent:'See how well a website guards its name, its email and its visitors, and what to fix.'}),rout);

/* ---------- bulk ---------- */
const bin=h('textarea',{placeholder:'nasa.gov\nexample.com\n8.8.8.8',ariaLabel:'Websites or IP addresses',autocapitalize:'none',autocomplete:'off',spellcheck:false}),bout=h('div');
view('bulk',0,h('h1',{textContent:'Bulk scan'}),h('p',{className:'dim',textContent:'Check many websites at once and see what they share. Useful for spotting linked scam sites.'}),bin,bout);

/* ---------- link inspector (runs on the device) ---------- */
const lin=h('textarea',{placeholder:'Paste a suspicious link. It will not be opened.',ariaLabel:'Link',autocapitalize:'none'}),lout=h('div');
let inspect;   // drawn by ui/security.js
view('link',0,h('h1',{textContent:'Link inspector'}),h('p',{textContent:'Take a link apart and see where it really goes, without opening it.'}));

/* ---------- CSINT ---------- */
const iin=h('input',{placeholder:'Domain or IP address',ariaLabel:'Domain or IP',autocapitalize:'none',onkeydown:e=>{if(e.key==='Enter')lookup()}}),iout=h('div');
let lookup;   // drawn by ui/security.js
view('intel',0,h('h1',{textContent:'Threat reputation'}),h('p',{textContent:'Ask security databases whether a website or server has been reported for malware, phishing or attacks.'}));

/* ---------- camera map: map.js draws it and sets drawGlobe ---------- */
let trot=null,tz=1,drawGlobe=()=>{};
const PLACES=[['London',-.12,51.5,90],['New York',-73.95,40.72,90],['Los Angeles',-118.25,34.05,60],['Bay Area',-122.2,37.7,60],['San Diego',-117.15,32.8,80],['Finland',25.5,63,7],['Singapore',103.82,1.35,150],['Whole globe',null]];
const fly=(lo,la,z)=>{trot=[-lo,-la];tz=z;frames()};   // map.js turns the map there on its next frame
view('cams',1);

/* ---------- sun and shadow ---------- */
const rad=Math.PI/180;
function sunAt(la,lo,d){
  const n=d/864e5+2440587.5-2451545,L=(280.46+.9856474*n)*rad,g=(357.528+.9856003*n)*rad,l=L+(1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=23.439*rad;
  const ra=Math.atan2(Math.cos(e)*Math.sin(l),Math.cos(l)),dc=Math.asin(Math.sin(e)*Math.sin(l)),st=((280.46062+360.98564737*n+lo)%360)*rad,H=st-ra;
  const alt=Math.asin(Math.sin(la*rad)*Math.sin(dc)+Math.cos(la*rad)*Math.cos(dc)*Math.cos(H));
  const az=Math.atan2(-Math.sin(H),Math.tan(dc)*Math.cos(la*rad)-Math.sin(la*rad)*Math.cos(H));
  return{alt:alt/rad,az:(az/rad+360)%360};
}
const dir=a=>['north','northeast','east','southeast','south','southwest','west','northwest'][Math.round(a/45)%8];
const pt=s=>{
  s=s.trim();let m=s.match(/^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/),r;
  if(m)r=[+m[1],+m[2]];
  else{const a=[...s.matchAll(/(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*['′’]\s*)?(?:(\d+(?:\.\d+)?)\s*["″”]\s*)?([NSEW])/gi)];if(a.length!==2)return null;r=a.map(m=>(+m[1]+(+m[2]||0)/60+(+m[3]||0)/3600)*(/[SW]/i.test(m[4])?-1:1))}
  return Math.abs(r[0])<=90&&Math.abs(r[1])<=180?r:null;
};
view('sun',0,h('h1',{textContent:'Sun and shadow'}),h('p',{className:'dim',textContent:'See where the sun was and which way shadows fell, to check when or where a photo was taken.'}));   // ui/geo.js draws the rest

/* ---------- coordinates ---------- */
view('coord',0,h('h1',{textContent:'Coordinates'}),h('p',{className:'dim',textContent:'Paste a position in any format to get all the others, or two to measure between them.'}));   // ui/geo.js draws the rest

/* ---------- photo cleaner ---------- */
view('photo',0,h('h1',{textContent:'Photo cleaner'}),h('p',{className:'dim',textContent:'See what a photo gives away, such as where it was taken, then save a copy without it.'}));   // ui/files.js draws the rest
function save(b,n){const a=h('a',{href:URL.createObjectURL(b),download:n});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}

/* ---------- encryption: AES-256-GCM, key from PBKDF2 ---------- */
const enc=new TextEncoder(),dec=new TextDecoder(),MAGIC=enc.encode('TPE1');
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)};
const un64=s=>Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0));
const key=async(p,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
async function seal(u,p){const s=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(p,s),u)),o=new Uint8Array(32+c.length);o.set(MAGIC);o.set(s,4);o.set(iv,20);o.set(c,32);return o}
async function unseal(u,p){if(u.length<48||MAGIC.some((b,i)=>u[i]!==b))throw Error('format');return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(20,32)},await key(p,u.slice(4,20)),u.slice(32)))}
const copy=s=>btn('Copy',()=>navigator.clipboard.writeText(s).then(()=>toast('Copied'),()=>toast('Select the text to copy it')));
view('crypt',0,h('h1',{textContent:'Encrypt and decrypt'}),h('p',{className:'dim',textContent:'Lock text or a file with a password. Everything stays on this device. Nothing is uploaded.'}));   // ui/crypt.js draws the rest

/* ---------- encode and hash ---------- */
const hex=u=>[...u].map(b=>b.toString(16).padStart(2,'0')).join('');
view('encode',0,h('h1',{textContent:'Encode and hash'}),h('p',{className:'dim',textContent:'Turn text into Base64, hex and more, or back again. Check a file against a hash.'}));   // ui/files.js draws the rest

/* ---------- cases ---------- */
const cn=h('input',{placeholder:'Case name',ariaLabel:'Case name'}),nt=h('textarea',{placeholder:'Notes',ariaLabel:'Notes'}),cl=h('div');
/* ui/work.js draws the page. It hears tp-wipe before the graph goes, so the graph can be brought back. */
function wipe(){dispatchEvent(new Event('tp-wipe'));N=new Map();X=[];sel=null;showNode();stat()}
view('cases',0,h('h1',{textContent:'Cases'}),h('p',{className:'dim',textContent:'Keep a graph and your notes on this device, and pick up where you left off.'}));

/* ---------- settings ---------- */
const sm=h('select',{ariaLabel:'Visual mode',onchange(){setMode(sm.value);dirty=true}},...[['performance','Performance: fastest, least battery'],['balanced','Balanced'],['cinematic','Cinematic: constant motion and glow']].map(([v,s])=>h('option',{value:v,textContent:s,selected:v===mode})));
/* shell.js swaps sm for the big mode picker; ui/settings.js builds the rest */
view('settings',0,h('h1',{textContent:'Settings'}),h('p',{textContent:'How it moves, how deep it looks, and what it keeps on this device.'}),h('label',{textContent:'Visual mode'}),sm);

/* ---------- start ---------- */
drawMods();$('#find').oninput=e=>drawMods(e.target.value);
for(const[id,s]of TABS){const b=btn(s,()=>go(id));b.dataset.id=id;$('#tabs').append(b)}
new ResizeObserver(layout).observe($('#main'));
document.fonts?.addEventListener('loadingdone',()=>{tws.clear();layout()});
/* one frame loop, alive only while the graph or the map is open and the tab can be seen. go() starts it */
let framing=false;
const needed=()=>!document.hidden&&(cur==='graph'||cur==='cams');
function frame1(){framing=needed();if(!framing)return;requestAnimationFrame(frame1);cur==='graph'?drawGraph(performance.now()):drawGlobe()}
function frames(){if(!framing&&needed()){framing=true;requestAnimationFrame(frame1)}}
document.addEventListener('visibilitychange',frames);
go('home');
const m=location.hash.match(/^#(?:t=(.+)|([a-z]+))$/);
if(m)try{if(m[1]){gin.value=decodeURIComponent(m[1]);trace(gin.value)}else if(V[m[2]])go(m[2])}catch{}
