'use strict';
/* Trace graph tools: build by hand, undo, paths, lists, extra lookups and exports.
   Extends the graph in app.js and more.js by wrapping its globals; every wrapper falls through to the original.
   Loads after tool.js and before land.js. ui/graph.js then wraps some of the same functions again. */
(()=>{
if(typeof N==='undefined'||typeof lay!=='function'||typeof paintGraph!=='function'||!V.graph)return;
/* RIPEstat's terms allow non-commercial use only. Set this to false if Tracepoint ever charges, carries adverts or is used for business.
   Everything that asks RIPEstat, and its line on the Sources page, goes away. Nothing else depends on it. */
const RIPESTAT=true;
const LIMIT=400,MAXTEXT=200,WEB='web';
Object.assign(NAME,{place:'Place',net:'Network range',asn:'Network (AS number)',doc:'Document or link',event:'Event',note:'Note',product:'Product or software',other:'Other'});
Object.assign(ICON,{gpath:'M5 16a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM19 3a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM7 17l4-1V9l5-2',gmore:'M5 12h.01M12 12h.01M19 12h.01'});
Object.assign(GLY,{net:'#.#.#.# ....... #.#.#.# ....... #.#.#.# ....... #.#.#.#',asn:'...#... ...#... #######  #..#..# #..#..# ##.#.## ##.#.##'.replace('  ',' '),doc:'#####.. #...##. #....## #.....# #.###.# #.....# #######',event:'.#...#. ####### #.....# #.#.#.# #.....# #.#.#.# #######',note:'####### #.....# #.###.# #.....# #.##..# #.....# #######',product:'...#... .##.##. #.....# ##...## #.###.# .#.#.#. ...#...',other:'..###.. .#...#. .....#. ...##.. ...#... ....... ...#...'});
FACTS.unshift(['Notes',['Notes','Date','Link','Also known as','Found as']]);
const factsIn=(t,k)=>FACTS.find(f=>f[0]===t)?.[1].push(...k);
factsIn('Registration',['Registered owner','Names on certificates']);factsIn('Network',['Network','Network name','Address range','Registered country','Holder','Announced','Announced by','Neighbour networks']);
const KINDS=['domain','ip','company','place','doc','event','note','net','asn','product','mail','ns','other'];
const one=(n,s)=>`${n} ${s}${n===1?'':'s'}`,ents_=n=>n===1?'1 item':n+' items';
const real=()=>[...N.values()].filter(n=>n.type!=='group');

/* ---------- edges, with the grouping boxes taken out ---------- */
const solid=n=>n?.type==='group'?upx(n):n;
function edges(){
  const o=[];
  for(const n of N.values())if(n.type!=='group'){const p=upx(n);if(p)o.push({a:p,b:n,rel:n.rel||''})}
  for(const e of X){const a=solid(N.get(e[0])),b=solid(N.get(e[1]));if(a&&b&&a!==b)o.push({a,b,rel:e[2]||'',e,mine:!!e[3]})}
  return o;
}
const nearby=()=>{const m=new Map();for(const n of real())m.set(n,new Set());for(const{a,b}of edges()){m.get(a)?.add(b);m.get(b)?.add(a)}return m};

/* ---------- keeping hand-made marks in saved cases ----------
   A link drawn by hand is [from, to, label, 1]. Cases and case files keep only the first three values, and only known fields of
   an entity. `ran` is kept whole, so the marks are repeated there: ran.by on an entity added by hand, ran.mine lists its hand-drawn links. */
const byHand=n=>!!n.ran?.by;
function sync(){
  const m=new Map();for(const e of X)if(e[3])m.has(e[0])?m.get(e[0]).push(e[1]):m.set(e[0],[e[1]]);
  for(const n of N.values()){const l=m.get(n.id);if(l)n.ran={...n.ran,mine:l};else if(n.ran?.mine){const{mine,...r}=n.ran;n.ran=r}}
}
function opened(){
  /* a case or file was opened, or the graph was replaced some other way */
  seen=N;hot=null;slot=null;pos.clear();lastRoot='';
  const mine=new Set();for(const n of N.values())if(Array.isArray(n.ran?.mine))for(const b of n.ran.mine)mine.add(n.id+'\n'+b);
  let k=0;for(const e of X)if(e[3]||mine.has(e[0]+'\n'+e[1])){e[3]=1;k++}
  if(lm!==WEB&&k&&k>=real().filter(n=>n.parent).length)lm=WEB;
  bar();drawTools();
}

/* ---------- undo ---------- */
let past=[],next=[],batch=false,lastRoot='',hot=null,era=0;
/* drawing leftovers are not part of the graph */
const plain=({busy,a,la,ok,bx,rk,sb,grip,kx,ky,q,...n})=>typeof q==='string'?{...n,q}:n;
const state=()=>JSON.stringify({n:[...N.values()].map(plain),x:X,m:lm,e:era});
const push=(s,label)=>{past.push([s,label]);if(past.length>30)past.shift();next=[];drawTools()};
function restore(s){
  const d=JSON.parse(s),id=last?.id;
  /* going back past a cleared graph or an opened case: let the Cases page close that case first, or Save would write this graph over it */
  if(d.e!==era){dispatchEvent(new Event('tp-wipe'));era=d.e}
  N=new Map(d.n.map(n=>[n.id,{...n,born:performance.now()-1e4}]));X=d.x;seen=N;last=N.get(id)||null;sel=null;hot=null;slot=null;
  if(d.m!==lm){lm=d.m;bar()}
  layout();showNode();stat();
}
function step(from,to,word){
  if(!from.length)return toast('Nothing to '+word.toLowerCase());
  if(scans)return toast('Wait for the lookup to finish');
  const[s,label]=from.pop();to.push([state(),label]);restore(s);toast(`${word}: ${label}`);
}
const undo=()=>step(past,next,'Undo'),redo=()=>step(next,past,'Redo');
/* the Cases page tells a changed graph from a saved one by these counts, so a change of wording alone needs a new one */
const counts=()=>[...N.values()].map(n=>n.id+Object.keys(n.info).length+Object.keys(n.ran||{}).length).join()+X.length;
/* run a change as one undo step; fn returns false when nothing changed */
function change(label,fn){
  if(scans){toast('Wait for the lookup to finish');return false}
  const s=state(),c=counts();let r;batch=true;
  try{r=fn()}catch(e){restore(s);toast('That change did not work');console.error(e);return false}finally{batch=false}
  if(r===false)return false;
  for(const n of N.values()){if(n.shared&&!X.some(e=>e[1]===n.id&&!e[3]))delete n.shared}
  sync();if(N.size&&counts()===c){const n=N.values().next().value;n.ran={...n.ran,['e'+Date.now()]:1}}
  push(s,label);if(hot&&[...hot.ids].some(i=>!N.has(i)))hot=null;
  layout();stat();drawTools();return r===undefined?true:r;
}
const add0=add;
add=function(type,label,p,rel,info){
  if(p||batch||scans)return add0(type,label,p,rel,info);
  const s=state(),c=N.size,n=add0(type,label,p,rel,info);
  if(n&&N.size>c){push(s,'add '+cut(n.label));lastRoot=n.id}
  return n;
};
const before=(n,s)=>{if(!scans&&!n.busy&&lastRoot!==n.id)push(state(),s);if(!scans)lastRoot=''};
const wipe0=wipe;
wipe=function(){if(N.size&&!batch)push(state(),'clear the graph');era++;hot=null;slot=null;wipe0();seen=N;drawTools()};

/* ---------- changing the graph ---------- */
const above=(x,n)=>{for(let p=x;p;p=N.get(p.parent))if(p===n)return true;return false};
const prune=g=>{if(g?.type==='group'&&!g.kids.length&&!X.some(e=>e[0]===g.id||e[1]===g.id)){unhook(g);N.delete(g.id)}};
function unhook(n){const p=N.get(n.parent);if(p){p.kids=p.kids.filter(k=>k!==n.id);n.parent=null;prune(p)}n.parent=null}
/* a freed entity moves under the next thing a lookup linked it to, if there is one */
function adopt(n){
  const i=X.findIndex(e=>e[1]===n.id&&!e[3]&&N.has(e[0])&&!above(N.get(e[0]),n));if(i<0)return;
  const[e]=X.splice(i,1),p=N.get(e[0]);n.parent=p.id;n.rel=e[2];p.kids.push(n.id);
}
const under=(n,o=new Set([n]))=>{for(const k of n.kids){const c=N.get(k);if(c&&!o.has(c)){o.add(c);under(c,o)}}return o};
function drop(n,deep){
  const all=under(n),ids=new Set([...all].map(c=>c.id)),gone=new Set([n]),free=[];
  const walk=p=>{for(const k of p.kids){const c=N.get(k);if(!c)continue;
    if(c.type==='group'||deep&&!X.some(e=>e[1]===c.id&&!e[3]&&!ids.has(e[0]))){gone.add(c);walk(c)}else free.push(c)}};walk(n);
  const p=N.get(n.parent);if(p)p.kids=p.kids.filter(k=>k!==n.id);
  for(const g of gone)N.delete(g.id);
  X=X.filter(e=>N.has(e[0])&&N.has(e[1]));
  for(const f of free){f.parent=null}for(const f of free)adopt(f);
  if(p)prune(p);if(last&&!N.has(last.id))last=null;if(sel&&!N.has(sel.id))sel=null;
}
function rekey(n,id){
  const old=n.id;if(id===old)return;
  N=new Map([...N].map(([k,v])=>v===n?[id,v]:[k,v]));seen=N;n.id=id;
  const p=N.get(n.parent);if(p)p.kids=p.kids.map(k=>k===old?id:k);
  for(const k of n.kids){const c=N.get(k);if(c)c.parent=id}
  for(const e of X){if(e[0]===old)e[0]=id;if(e[1]===old)e[1]=id}
  for(const k of [...n.kids]){const c=N.get(k);if(c?.type==='group')rekey(c,`g:${id}:${c.label}`)}
}
const joinRel=(a,b)=>!b||a.split(', ').includes(b)?a:a?(a+', '+b).slice(0,MAXTEXT):b;
/* one drawn link per direction; a second label is added to the first */
function tie(a,b,rel,mine=1){
  const e=X.find(e=>e[0]===a.id&&e[1]===b.id);
  if(e){const r=joinRel(e[2]||'',rel);if(r===(e[2]||''))return'same';e[2]=r;return'joined'}
  X.push(mine?[a.id,b.id,rel,1]:[a.id,b.id,rel]);return'new';
}
function untie(l){if(l.e)X=X.filter(e=>e!==l.e);else{unhook(l.b);adopt(l.b)}}
function merge(a,b){
  if(above(a,b)&&a!==b){
    const p=N.get(a.parent),far=solid(p)!==b;const pid=p.id,rel=a.rel;
    p.kids=p.kids.filter(k=>k!==a.id);a.parent=b.parent;a.rel=b.rel;
    const g=N.get(b.parent);if(g)g.kids=g.kids.map(k=>k===b.id?a.id:k);
    b.parent=null;if(far&&!X.some(e=>e[0]===pid&&e[1]===a.id))X.push([pid,a.id,rel]);
  }else if(b.parent){
    const p=N.get(b.parent),rel=b.rel;p.kids=p.kids.filter(k=>k!==b.id);b.parent=null;
    if(solid(p)!==a&&!(a.parent===p.id)&&!X.some(e=>e[0]===p.id&&e[1]===a.id))X.push([p.id,a.id,rel]);
  }
  const mv=(c,to)=>{c.parent=to.id;to.kids.push(c.id)};
  for(const k of b.kids){
    const c=N.get(k);if(!c)continue;
    if(c.type!=='group'){mv(c,a);continue}
    const id=`g:${a.id}:${c.label}`,g=N.get(id);
    if(!g){mv(c,a);rekey(c,id);continue}
    for(const j of c.kids){const x=N.get(j);if(x&&x!==a)mv(x,g)}
    for(const e of X){if(e[0]===c.id)e[0]=g.id;if(e[1]===c.id)e[1]=g.id}
    N.delete(c.id);
  }
  b.kids=[];const old=X;X=[];
  for(const e of old){
    const s=e[0]===b.id?a.id:e[0],t=e[1]===b.id?a.id:e[1];
    if(s===t||solid(N.get(s))===solid(N.get(t))||N.get(t)?.parent===s)continue;
    const d=X.find(x=>x[0]===s&&x[1]===t);if(d)d[2]=joinRel(d[2]||'',e[2]||'');else X.push([s,t,e[2],...e.slice(3)]);
  }
  const notes=[a.info.Notes,b.info.Notes].filter(Boolean).join('\n');
  a.info={...b.info,...a.info};if(notes)a.info.Notes=notes;
  if(a.label.toLowerCase()!==b.label.toLowerCase())a.info['Also known as']=joinRel(joinRel(a.info['Also known as']||'',b.label),b.info['Also known as']);
  if(!a.info['Also known as'])delete a.info['Also known as'];
  for(const k of['q','warn','weak','url'])if(a[k]==null&&b[k]!=null)a[k]=b[k];
  N.delete(b.id);if(last===b)last=a;
}

/* ---------- reading what someone typed ---------- */
const web=u=>{try{const x=new URL(u);return x.protocol==='https:'||x.protocol==='http:'?x:null}catch{return null}};
const FILE=/\.(pdf|docx?|xlsx?|pptx?|csv|txt|jpe?g|png|gif|zip|json|xml|html?)$/i;
const PAGE=/^([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?\/\S+$/i;   // a link without its https://
const isIp=v=>/^\d{1,3}(\.\d{1,3}){3}$/.test(v)?v.split('.').every(x=>+x<256):v.includes(':')&&/^[0-9a-f:.]+$/i.test(v)&&parse(v)?.type==='ip';
const isNet=v=>{const m=v.match(/^(.+)\/(\d{1,3})$/);return!!m&&isIp(m[1])&&+m[2]<=(m[1].includes(':')?128:32)};
const isDom=v=>/^([a-z0-9_-]+\.)+[a-z][a-z0-9-]+\.?$/i.test(v);
function guess(v){
  if(isIp(v))return'ip';if(isNet(v))return'net';if(/^AS\s?\d{1,10}$/i.test(v))return'asn';
  if(/^https?:\/\//i.test(v)){const u=web(v);return u&&(u.pathname!=='/'||u.search)?'doc':'domain'}
  if(PAGE.test(v)||FILE.test(v))return'doc';if(isDom(v))return'domain';if(/[.,°]/.test(v)&&pt(v))return'place';return'other';
}
/* returns {type,label,info} or throws an Error with a plain sentence */
function clean(type,v){
  v=String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').trim();if(!v)throw Error('Enter a name');
  if(v.length>MAXTEXT&&!(type==='doc'||/^https?:/i.test(v)))throw Error(`That is ${v.length} characters. The most is ${MAXTEXT}`);
  if(v.length>2000)throw Error('That link is too long');
  if(/^\S+@[^\s@/]+\.[a-z]{2,}$/i.test(v))throw Error('Email addresses are not added. Use the domain instead');
  type=type||guess(v);const info={};
  if(type==='ip'){if(!isIp(v))throw Error('That is not an IP address');v=v.toLowerCase()}
  else if(type==='net'){if(!isNet(v))throw Error('Write a range like 192.0.2.0/24');v=v.toLowerCase()}
  else if(type==='asn'){const m=v.match(/^(?:AS)?\s?(\d{1,10})$/i);if(!m||+m[1]>4294967295)throw Error('Write a number like AS3333');v='AS'+ +m[1]}
  else if(['domain','mail','ns'].includes(type)){const u=/^https?:/i.test(v)?web(v)?.hostname:v;const p=u&&!/\s/.test(u)?parse(u):null;if(p?.type!=='domain')throw Error('That is not a domain');v=p.v}
  else if(type==='doc'&&(/^https?:\/\//i.test(v)||PAGE.test(v))){
    const u=web(PAGE.test(v)?'https://'+v:v);if(!u)throw Error('That link is not complete');info.Link=u.href;v=u.hostname.replace(/^www\./,'')+(u.pathname==='/'?'':u.pathname)+u.search+u.hash;
    /* the name is also the identity, so two long links that start the same must not become one */
    if(v.length>MAXTEXT){let x=0;for(const c of v)x=(x*31+c.codePointAt(0))>>>0;v=v.slice(0,MAXTEXT-9)+' '+x.toString(36)}
  }
  return{type,label:v,info};
}
const idOf=(t,l)=>(['domain','mail','ns','service'].includes(t)?'host':t)+':'+l.toLowerCase();
const uniq=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
/* make or find an entity. Notes and events may share a name, so each gets its own id. */
function make(c){
  const own=c.type==='note'||c.type==='event',was=!own&&N.get(idOf(c.type,c.label));
  if(was){for(const k in c.info)was.info[k]??=c.info[k];return was}
  if(N.size>=LIMIT)return null;
  const n=add0(c.type,c.label,null,'',{...c.info});if(!n)return null;
  n.ran={by:1};if(own&&c.solo!==false)rekey(n,c.type+':'+uniq());return n;
}
const full=()=>toast(`The graph is full (${LIMIT} items). Delete something first`);
const byName=s=>{s=s.trim().toLowerCase();return real().find(n=>n.label.toLowerCase()===s)};

/* ---------- web layout: linked things pull together, names never overlap ---------- */
const pos=new Map();let due=false,seen=N;   // pos is kept by id, so undo does not move everything
const layout0=layout;
layout=function(){
  if(N!==seen)opened();
  if(batch){dirty=true;return}
  if(lm!==WEB){layout0();return}
  dirty=true;if(scans)due=true;else webLayout();
};
const wide0=wide;
wide=function(n){const w=wide0(n);if(lm!==WEB)return w;n.r=n.parent?20:27;if(!n.parent)n.lw=Math.max(n.lw,tw(NAME[n.type]||''));return n.w=n.r*2+9+n.lw};
function webLayout(){
  const p=anchor||sel,was=p&&[p.tx,p.ty];anchor=null;heads=[];dirty=true;
  due=false;const all=real().filter(n=>!off.has(n.type)||!n.parent);if(!all.length)return;
  for(const n of all){wide(n);n.side=0;delete n.rot}
  const I=new Map(all.map((n,i)=>[n,i])),L=[],K=new Set(),deg=all.map(()=>[]);
  for(const{a,b}of edges()){const i=I.get(a),j=I.get(b);if(i==null||j==null)continue;const k=i<j?i*1e4+j:j*1e4+i;if(K.has(k))continue;K.add(k);L.push([i,j]);deg[i].push(j);deg[j].push(i)}
  const seenI=new Set(),C=[];
  all.forEach((_,i)=>{if(seenI.has(i))return;const q=[i];seenI.add(i);for(const a of q)for(const b of deg[a])if(!seenI.has(b)){seenI.add(b);q.push(b)}C.push(q)});
  /* each entity takes a box: the disc with its name below */
  const big=narrow()?1.3:1.1,half=n=>Math.max(n.r+7,n.lw/2*big+7),UP=n=>n.r+6,DOWN=n=>n.r+(n.parent?34:46);
  const boxes=C.map(q=>{
    const m=q.length,ix=new Map(q.map((g,k)=>[g,k])),x=new Float64Array(m),y=new Float64Array(m),fx=new Float64Array(m),fy=new Float64Array(m);let fresh=0;
    q.forEach((g,k)=>{
      let p=pos.get(all[g].id);
      if(!p){fresh++;const s=deg[g].map(j=>pos.get(all[j].id)).find(Boolean);p=s?[s[0]+70*Math.cos(k*2.4),s[1]+70*Math.sin(k*2.4)]:[60*Math.sqrt(k)*Math.cos(k*2.4),60*Math.sqrt(k)*Math.sin(k*2.4)]}
      x[k]=p[0];y[k]=p[1];
    });
    const E=L.filter(l=>ix.has(l[0])).map(l=>[ix.get(l[0]),ix.get(l[1])]),kk=m<40?150:105,k2=kk*kk,T=fresh>m/2?(m>200?150:260):fresh?60:25;
    for(let t=0;t<T&&m>1;t++){
      fx.fill(0);fy.fill(0);
      for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){let a=x[i]-x[j],b=y[i]-y[j],d=a*a+b*b;if(d<1){a=(i-j)*.7||.5;b=.5;d=a*a+b*b}if(d>1.4e6)continue;const f=k2/d;fx[i]+=a*f;fy[i]+=b*f;fx[j]-=a*f;fy[j]-=b*f}
      for(const[i,j]of E){const a=x[i]-x[j],b=y[i]-y[j],f=Math.hypot(a,b)/kk;fx[i]-=a*f;fy[i]-=b*f;fx[j]+=a*f;fy[j]+=b*f}
      const cool=(fresh>m/2?70:18)*(1-t/T)+.5;
      for(let i=0;i<m;i++){const f=Math.hypot(fx[i],fy[i])||1,s=Math.min(f,cool)/f;x[i]+=fx[i]*s;y[i]+=fy[i]*s}
    }
    const cx=x.reduce((a,b)=>a+b,0)/m,cy=y.reduce((a,b)=>a+b,0)/m;
    q.forEach((g,k)=>pos.set(all[g].id,[x[k]-cx,y[k]-cy]));
    const sx=narrow()?1:1.35,px=x.map(v=>(v-cx)*sx),py=y.map(v=>v-cy),w=q.map(g=>half(all[g])),u=q.map(g=>UP(all[g])),d=q.map(g=>DOWN(all[g]));
    for(let t=0,hit=true;t<160&&hit;t++){hit=false;for(let i=0;i<m;i++)for(let j=i+1;j<m;j++){
      const b=py[i]-py[j],oy=b<0?d[i]+u[j]+b:d[j]+u[i]-b;if(oy<=0)continue;const a=px[i]-px[j],ox=w[i]+w[j]-Math.abs(a);if(ox<=0)continue;
      hit=true;if(oy<ox){const s=(b<0||(b===0&&i<j)?-1:1)*oy*.52;py[i]+=s;py[j]-=s}else{const s=(a<0||(a===0&&i<j)?-1:1)*ox*.52;px[i]+=s;px[j]-=s}}}
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<m;i++){x0=Math.min(x0,px[i]-w[i]);x1=Math.max(x1,px[i]+w[i]);y0=Math.min(y0,py[i]-u[i]);y1=Math.max(y1,py[i]+d[i])}
    return{q,px,py,x0,y0,w:x1-x0,h:y1-y0};
  }).sort((a,b)=>b.h-a.h||b.w-a.w);
  const gap=boxes.length>1?26:0,area=boxes.reduce((s,b)=>s+(b.w+gap)*(b.h+gap),0),m=room(),asp=Math.max(.5,Math.min(2.4,(m.W-m.l-m.r)/Math.max(200,m.H-m.t-m.b)));
  const W=Math.max(Math.sqrt(area*asp),...boxes.map(b=>b.w));let X0=0,Y0=0,row=0;
  for(const b of boxes){if(X0&&X0+b.w>W){X0=0;Y0+=row+gap;row=0}b.q.forEach((g,k)=>{const n=all[g];n.tx=X0+b.px[k]-b.x0;n.ty=Y0+b.py[k]-b.y0;if(n.pin)[n.tx,n.ty]=n.pin});X0+=b.w+gap;row=Math.max(row,b.h)}
  if(auto)fit();else if(was&&N.get(p.id)===p){G.tx-=(p.tx-was[0])*G.tk;G.ty-=(p.ty-was[1])*G.tk}
}
/* the site's fit, for any set of entities, leaving room for the tool row on a phone */
function frame(a){
  if(!a.length||!gc.clientWidth)return;
  const m=room();const on=gs.classList.contains('on');if(!narrow())m.r+=innerHeight>620?66:0;else if(!on)m.b+=66;
  const w=m.W-m.l-m.r,g=Math.max(80,m.H-m.t-m.b);let k=1,b;for(let i=0;i<4;i++){b=bounds(a,k);k=Math.max(.06,Math.min(1.25,w/(b[2]-b[0]),g/(b[3]-b[1])))}
  G.tk=k;G.tx=m.l+w/2-(b[0]+b[2])/2*k;G.ty=m.t+g/2-(b[1]+b[3])/2*k;dirty=true;
}
const fit0=fit;fit=function(){stack()?fit0():frame(shown())};

/* ---------- drawing ---------- */
const css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const INK={bg:css('--bg')||'#000',fg:css('--fg')||'#fff',dim:css('--dim')||'#aaa'};
let mineMap=new Map(),bold=null;
/* a hand-drawn link is a solid line with its label. The site draws lookup cross-links as dots */
const cord1=cord;
cord=function(p,o){if(bold){o={...o,dots:false};const[a,b,c,d,e,f,g,i]=p;bold.at=[(a+3*c+3*e+g)/8,(b+3*d+3*f+i)/8]}return cord1(p,o)};
const link1=link;
link=function(a,b,t,faint){
  const e=faint&&mineMap.get(a.id+'\n'+b.id);if(!e)return link1(a,b,t,faint);
  let at;bold={};try{link1(a,b,t,true)}finally{at=bold.at;bold=null}
  if(!at||!e[2]||!(mineMap.size<=60||near?.has(a)&&near.has(b)))return;
  const x=gx,s=FS*.92*grow(G.k),T=cut(e[2]);x.font=`500 ${s}px ${FF}`;const w=x.measureText(T).width,y0=x.textBaseline,l0=x.textAlign,dx=Math.abs(b.x-a.x),dy=Math.abs(b.y-a.y),L=Math.hypot(dx,dy)||1;
  if(!(near?.has(a)&&near.has(b))&&L-a.r-b.r<(dx*w+dy*s*3)/L)return;   // no room for it. Picking either end shows it
  x.fillStyle=INK.bg;x.beginPath();x.roundRect(at[0]-w/2-s*.4,at[1]-s*.75,w+s*.8,s*1.5,s*.7);x.fill();x.textAlign='left';x.textBaseline='middle';x.fillStyle=INK.fg;x.fillText(T,at[0]-w/2,at[1]);x.textBaseline=y0;x.textAlign=l0;
};
const around0=around;around=function(n){return hot&&!sel?hot.set:around0(n)};
const paint0=paintGraph;
paintGraph=function(W,H,t,ease,plainPic){
  if(due&&lm===WEB)webLayout();
  mineMap=new Map(X.filter(e=>e[3]).map(e=>[e[0]+'\n'+e[1],e]));
  /* painting stores the label size in n.q, where a company keeps its Wikidata number: put that back afterwards */
  const q=[...N.values()].filter(n=>typeof n.q==='string').map(n=>[n,n.q]),hv=hov;let r;
  if(hot&&!sel)hov=hot.ends;
  try{r=paint0(W,H,t,ease,plainPic)}finally{hov=hv;for(const n of N.values())if(typeof n.q==='number')delete n.q;for(const[n,v]of q)n.q=v}
  if(plainPic||!N.size)return r;
  const x=gx,ring=slot?slot.marks():[];
  if(!ring.length&&!(hot&&stack()))return r;
  x.save();x.translate(G.x,G.y);x.scale(G.k,G.k);
  if(hot&&stack())for(const l of hot.links)if(l.e&&visible(l.a)&&visible(l.b))link(l.a,l.b,t,true);   // the phone tree leaves these out
  x.globalAlpha=1;x.strokeStyle=INK.fg;x.lineWidth=2/Math.min(1,G.k);x.setLineDash([7,5]);
  for(const n of ring)if(visible(n)){x.beginPath();x.arc(n.x,n.y,n.r+11,0,7);x.stroke()}
  x.restore();return r;
};

/* ---------- layout buttons ---------- */
const bar0=bar;
bar=function(){
  bar0();const b=btn('Web',()=>lay(WEB),lm===WEB?'on':'');b.setAttribute('aria-pressed',lm===WEB);b.title='Linked things sit close together';
  tb.querySelector('.tg-seg')?.append(b);
};
const stat0=stat;stat=function(){stat0();drawTools()};

let slot=null,held=0;
const shutPanel=()=>{slot=null;sel=null;showNode()};
function panel(title,...k){sel=null;gs.classList.add('on');gs.scrollTop=0;gs.replaceChildren(h('div',{className:'tg-head'},h('div',{},h('strong',{textContent:title})),btn('Close',shutPanel)),...k.flat(9).filter(x=>x!=null&&x!==false));dirty=true}
const field=(label,e)=>{e.ariaLabel=label;return[h('label',{textContent:label}),e]};
const quiet={autocomplete:'off',autocapitalize:'none',spellcheck:false};
/* choose an entity by typing, or by tapping it on the graph */
function picker(label,get,set){
  const box=h('div');
  const paint=()=>{
    const n=get();
    if(n){box.replaceChildren(h('label',{textContent:label}),h('div',{className:'graph-pick'},h('span',{textContent:n.label}),btn('Change',()=>{set(null);paint()})));return}
    const i=h('input',{type:'search',placeholder:'Type a name, or tap the graph',...quiet}),o=h('div',{className:'graph-hits'});
    i.oninput=()=>{const q=i.value.trim().toLowerCase();o.replaceChildren(...(q?real().filter(n=>n.label.toLowerCase().includes(q)).sort((a,b)=>a.label.toLowerCase().indexOf(q)-b.label.toLowerCase().indexOf(q)||a.label.length-b.label.length).slice(0,6):[]).map(n=>{const b=btn(n.label,()=>{set(n);paint()});b.append(h('small',{textContent:NAME[n.type]}));return b}));if(q&&!o.children.length)o.append(h('p',{className:'dim',textContent:'Nothing on the graph by that name'}))};
    box.replaceChildren(...field(label,i),o);
  };
  paint();return{el:box,paint};
}
/* two pickers that fill from taps in order */
function pair(l1,l2,a,b,done){
  const v=[a||null,b||null],P=[];const set=i=>n=>{if(n&&v[1-i]===n)return toast('Choose two different things');v[i]=n;dirty=true;done(v)};
  P.push(picker(l1,()=>v[0],set(0)),picker(l2,()=>v[1],set(1)));
  slot={tap(n){const i=v[0]?1:0;if(v[0]&&v[1]){v[1]=null}set(i)(n);P[i].paint()},marks:()=>v.filter(n=>n&&N.get(n.id)===n)};
  return{v,els:P.map(p=>p.el),paint:()=>P.forEach(p=>p.paint())};
}
const show1=showNode;
showNode=function(){
  if(held&&performance.now()<held){held=0;sel=null;return}
  if(slot){if(sel){const n=sel;sel=null;slot.tap(n)}dirty=true;return}
  show1();const n=sel;if(!n){if(auto&&!stack())fit();return}
  if(byHand(n))gs.querySelector('.tg-head p')?.append(', added by you');
  const at=n.type==='place'&&pt(n.label),u=typeof n.info.Link==='string'&&web(n.info.Link),l=edges().filter(e=>e.a===n||e.b===n);
  const box=h('section',{},h('h3',{textContent:'Change the graph'}),h('div',{className:'tg-acts'},btn('Link',()=>linkPanel(n)),btn('Edit',()=>editPanel(n)),btn('Delete',()=>delPanel(n)),
    u?.protocol==='https:'&&btn('Open the link',()=>open(u.href,'_blank','noopener,noreferrer')),
    at&&typeof fly==='function'&&btn('Show on the map',()=>{go('cams');fly(at[1],at[0],14)}),
    n.type==='company'&&!n.q&&btn('Find on Wikidata',()=>wikiPanel(n))),
    l.length>0&&kit.more(`Edit ${one(l.length,'link')}`,l.slice(0,40).map(e=>{const o=e.a===n?e.b:e.a;return h('div',{className:'graph-ln'},h('div',{},o.label,h('small',{textContent:(e.a===n?'to':'from')+(e.rel?', '+e.rel:', no label')})),Object.assign(btn('Edit',()=>linkEdit(e,n)),{ariaLabel:'Edit the link with '+o.label}))}),l.length>40&&h('p',{className:'dim',textContent:`${l.length-40} more are in the CSV of links`})));
  const deep=[...gs.querySelectorAll('h3')].find(e=>e.textContent==='Look deeper')?.parentNode;(deep||gs.querySelector('.tg-acts'))?.after(box);
};
const focus1=focus;focus=function(n){slot=null;focus1(n)};
const find1=find;find=function(){slot=null;find1()};
const err=()=>h('p',{className:'graph-bad',hidden:true});
const say=(e,s)=>{e.hidden=!s;e.textContent=s};
const enter=(i,f)=>{i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();f()}}};
const kindSel=(v,auto)=>h('select',{},auto&&h('option',{value:'',textContent:'Work it out from the name'}),...KINDS.map(k=>h('option',{value:k,textContent:NAME[k],selected:k===v})));

function addPanel(from){
  slot=null;const k=kindSel('',true),i=h('input',{placeholder:'Domain, IP, company, link, event, note',maxLength:2000,enterKeyHint:'done',...quiet}),n1=h('textarea',{maxLength:4000}),d=h('input',{type:'date'}),dw=h('div',{hidden:true},...field('Date',d)),e=err(),hint=h('p',{className:'dim'});
  const src=from&&N.get(from.id),rel=h('input',{maxLength:MAXTEXT,placeholder:'such as owns, hosts or mentions',autocomplete:'off'});
  const sync=()=>{dw.hidden=k.value!=='event';hint.textContent=!k.value&&i.value.trim()?'Will be added as: '+NAME[guess(i.value.trim())]:''};k.onchange=i.oninput=sync;
  const save_=()=>{
    let c;try{c=clean(k.value,i.value)}catch(x){say(e,x.message+'.');return}
    if(n1.value.trim())c.info.Notes=n1.value.trim();if(c.type==='event'&&d.value)c.info.Date=d.value;
    const own=c.type==='note'||c.type==='event',was=!own&&N.get(idOf(c.type,c.label));
    if(was&&!src){if(c.info.Notes&&was.info.Notes!==c.info.Notes)change('edit '+cut(was.label),()=>{was.info.Notes=[was.info.Notes,c.info.Notes].filter(Boolean).join('\n')});toast('Already on the graph');return show(was)}
    if(!was&&N.size>=LIMIT)return full();
    if(was===src&&src)return say(e,'That is the same thing.');
    let n;if(change('add '+cut(c.label),()=>{n=make(c);if(!n)return false;if(src)tie(src,n,rel.value.trim())})===false)return;
    toast('Added '+cut(n.label));show(n);
    if(!src){const b=btn('Add another',()=>addPanel(),'pri');gs.querySelector('.tg-acts')?.prepend(b)}
  };
  enter(i,save_);
  panel(src?'Add something linked to '+cut(src.label):'Add to the graph',field('Name',i),hint,src&&field('Label on the link (optional)',rel),kit.more('Kind and notes',field('Kind',k),dw,field('Notes',n1)),e,h('div',{className:'tg-acts'},btn('Add to graph',save_,'pri')));
  if(!narrow())i.focus({preventScroll:true});
}
/* after an edit: show the entity, moving the view no more than needed */
function show(n){
  if(lm==='tree'&&mineShows())lay(WEB);
  slot=null;hot=null;off.delete(n.type);sel=n;layout();stat();showNode();gs.scrollTop=0;auto&&!stack()?fit():bring(n);
}
/* a graph with no lookups yet is better as a web once links are drawn */
const mineShows=()=>X.some(e=>e[3])&&!real().some(n=>n.parent);

function linkPanel(a){
  if(real().length<2&&!a)return panel('Draw a link',h('p',{textContent:'Add at least two things first.'}),h('div',{className:'tg-acts'},btn('Add something',()=>addPanel(),'pri')));
  const rel=h('input',{maxLength:MAXTEXT,placeholder:'such as owns, hosts or mentions',autocomplete:'off'}),e=err();
  const p=pair('From','To',a,null,()=>say(e,''));
  const go_=()=>{
    const[a,b]=p.v;if(!a||!b)return say(e,a?'Choose where the link goes to.':'Choose where the link starts.');
    let r;const ok=change(`link ${cut(a.label)} to ${cut(b.label)}`,()=>{r=tie(a,b,rel.value.trim());if(r==='same')return false});
    if(ok===false){if(r==='same')say(e,'Those two already have that link.');return}
    toast(r==='joined'?'Label added to the link they already had':'Linked');show(a);
  };
  enter(rel,go_);
  panel('Draw a link',p.els,field('Label (optional)',rel),e,h('div',{className:'tg-acts'},btn('Draw link',go_,'pri'),btn('Swap',()=>{p.v.reverse();p.paint()}),a&&btn('Link to something new',()=>addPanel(a))));
  dirty=true;
}
function linkEdit(l,back){
  slot=null;const i=h('input',{value:l.rel,maxLength:MAXTEXT,autocomplete:'off'}),ret=()=>{sel=N.get(back.id)||null;showNode()};
  const live=()=>l.e?X.includes(l.e):N.get(l.b.id)===l.b&&upx(l.b)===l.a;
  const go_=()=>{if(!live()){toast('That link has changed');return ret()}if(i.value.trim()!==l.rel)change('edit a link label',()=>{if(l.e)l.e[2]=i.value.trim();else l.b.rel=i.value.trim()});ret()};enter(i,go_);
  panel('Edit link',h('p',{textContent:`${l.a.label} to ${l.b.label}`}),h('p',{className:'dim',textContent:l.mine?'Drawn by you':'Found by a lookup'}),field('Label',i),h('div',{className:'tg-acts'},btn('Save',go_,'pri'),btn('Delete link',()=>{if(!live()){toast('That link has changed');return ret()}if(change('delete a link',()=>untie(l))!==false)toast('Link deleted. Undo brings it back.');ret()}),btn('Back',ret)));
}
const locked=n=>canExpand(n)&&n.type!=='company'&&(n.done||LOOK.some(l=>n.ran?.[l.id]));
function editPanel(n){
  slot=null;const lock=locked(n),i=h('input',{value:n.info.Link&&n.type==='doc'&&n.label.length>MAXTEXT-10?n.info.Link:n.label,maxLength:2000,disabled:!!lock,...quiet}),k=kindSel(n.type),t=h('textarea',{value:n.info.Notes||'',maxLength:4000}),d=h('input',{type:'date',value:n.info.Date||''}),dw=h('div',{hidden:n.type!=='event'},...field('Date',d)),e=err();
  if(!KINDS.includes(n.type))k.prepend(h('option',{value:n.type,textContent:NAME[n.type],selected:true}));
  k.disabled=!!lock||n.type==='person'||n.type==='breach'||!!n.q;k.onchange=()=>dw.hidden=k.value!=='event';
  const twin=h('div',{className:'tg-acts'}),back=()=>{sel=N.get(n.id)||null;showNode()};
  const go_=()=>{
    let c={type:n.type,label:n.label,info:{}};twin.replaceChildren();
    if(!lock&&(i.value.trim()!==n.label||k.value!==n.type)){
      try{c=KINDS.includes(k.value)?clean(k.value,i.value):{type:k.value,label:i.value.trim().slice(0,MAXTEXT)||n.label,info:{}}}catch(x){return say(e,x.message+'.')}
    }
    const own=c.type==='note'||c.type==='event',same=c.type===n.type&&c.label===n.label,id=same?n.id:own?(c.type===n.type?n.id:c.type+':'+uniq()):idOf(c.type,c.label),was=N.get(id);
    if(was&&was!==n){say(e,was.label+' is already on the graph.');twin.replaceChildren(btn('Merge the two',()=>{if(change('merge '+cut(was.label),()=>merge(was,n))!==false){toast('Merged');show(was)}}));return}
    const note=t.value.trim();
    change('edit '+cut(n.label),()=>{
      if(!same){if(!byHand(n)&&c.label!==n.label&&!n.info['Found as'])n.info['Found as']=n.label;n.label=c.label;n.type=c.type;if(c.info.Link||n.type!=='doc')delete n.info.Link;Object.assign(n.info,c.info);rekey(n,id)}
      if(note)n.info.Notes=note;else delete n.info.Notes;
      if(n.type==='event'&&d.value)n.info.Date=d.value;else if(byHand(n))delete n.info.Date;
    });back();
  };enter(i,go_);
  panel('Edit',field('Name',i),lock&&h('p',{className:'dim',textContent:'This has been looked up, so its name is fixed to keep the results true. Add a new item for a different address.'}),field('Kind',k),dw,field('Notes',t),e,twin,h('div',{className:'tg-acts'},btn('Save',go_,'pri'),btn('Back',back)));
}
function delPanel(n){
  slot=null;const c=[...under(n)].filter(x=>x!==n&&x.type!=='group').length;
  const go_=deep=>{const l=cut(n.label);if(change('delete '+l,()=>drop(n,deep))===false)return;sel=null;showNode();toast('Deleted. Undo brings it back.')};
  if(!c)return go_(false);
  panel('Delete '+cut(n.label),h('p',{textContent:`${ents_(c)} came from this one.`}),h('div',{className:'tg-acts'},btn('Delete only this',()=>go_(false),'pri'),btn(`Delete it and what came from it`,()=>go_(true)),btn('Back',()=>{sel=n;showNode()})),h('p',{className:'dim',textContent:'Anything that something else also led to is kept.'}));
}
function mergePanel(a,b){
  const e=err(),p=pair('Keep this one','Merge this into it',a,b,()=>say(e,''));
  panel('Merge duplicates',h('p',{className:'dim',textContent:'Links, notes and details move to the one you keep.'}),p.els,e,h('div',{className:'tg-acts'},btn('Merge',()=>{
    const[a,b]=p.v;if(!a||!b)return say(e,'Choose two things.');
    if(change('merge '+cut(b.label),()=>merge(a,b))!==false){toast('Merged');show(a)}
  },'pri'),btn('Swap',()=>{p.v.reverse();p.paint()})));
}
async function wikiPanel(n){
  slot=null;panel('Find on Wikidata',h('p',{className:'dim',textContent:'Searching'}));const mine=gs.lastChild;
  let l;try{l=await coSearch(n.label)}catch{if(mine.isConnected)mine.textContent='Wikidata did not answer. Try again in a minute.';return}
  if(!mine.isConnected)return;
  if(!l.length){mine.textContent='No company by that name on Wikidata.';return}
  panel('Which company is it?',l.map(x=>h('div',{className:'graph-ln'},h('div',{},h('strong',{textContent:x.label}),h('div',{className:'dim',textContent:x.description||''})),btn('This one',()=>{if(change('match '+cut(n.label),()=>{n.q=x.id})===false)return;sel=n;showNode();expand(n)},'pri'))));
}

/* ---------- paths and patterns ---------- */
function route(a,b){
  const m=new Map(),L=edges();for(const l of L){m.get(l.a)?.push([l.b,l])??m.set(l.a,[[l.b,l]]);m.get(l.b)?.push([l.a,l])??m.set(l.b,[[l.a,l]])}
  const from=new Map([[a,null]]),q=[a];
  for(const n of q){if(n===b)break;for(const[o,l]of m.get(n)||[])if(!from.has(o)){from.set(o,[n,l]);q.push(o)}}
  if(!from.has(b))return null;const o=[];for(let n=b;from.get(n);n=from.get(n)[0])o.unshift({n,l:from.get(n)[1],p:from.get(n)[0]});return o;
}
function light(ids,links,ends){
  const set=new Set(ids.map(i=>N.get(i)));let f=false;
  /* the small group discs a link passes through stay lit too */
  for(const l of links){const g=l.e?N.get(l.e[0]):N.get(l.b.parent);if(g?.type==='group')set.add(g)}
  hot={ids:new Set(ids),links,set,ends:N.get(ends[0])};
  for(const n of[...set])if(n.type!=='group'){if(off.delete(n.type))f=true;if(lm==='tree')for(let p=N.get(n.parent);p;p=N.get(p.parent))if(p.shut){p.shut=false;f=true}}
  auto=false;layout();if(f)stat();frame([...set].filter(visible));drawTools();
}
const dark=()=>{hot=null;dirty=true;drawTools()};
function pathPanel(a,b){
  const out=h('div'),rest=h('div');
  const run=([a,b])=>{
    if(!a||!b){out.replaceChildren();return}
    const r=route(a,b);
    if(!r){dark();out.replaceChildren(h('p',{className:'graph-bad',textContent:'No path. Nothing on the graph connects these two.'}));return}
    light([a.id,...r.map(s=>s.n.id)],r.map(s=>s.l),[a.id,b.id]);
    out.replaceChildren(h('p',{},h('strong',{textContent:`Shortest path: ${one(r.length,'step')}`})),...r.map(s=>h('div',{className:'graph-ln'},h('div',{},h('span',{textContent:`${s.p.label} to ${s.n.label}`}),h('div',{className:'dim',textContent:(s.l.rel||'no label')+(s.l.a===s.p?'':' (link points the other way)')})))));
  };
  const p=pair('From','To',a,b,run);
  const m=nearby(),rank=[...m].filter(([,s])=>s.size>1).sort((x,y)=>y[1].size-x[1].size||x[0].label.localeCompare(y[0].label)),src=new Map();
  for(const{a,b}of edges()){if(!src.has(b))src.set(b,new Set());src.get(b).add(a)}
  const sh=[...src].filter(([,s])=>s.size>1).sort((x,y)=>y[1].size-x[1].size),L=edges();
  const line=(n,s,o)=>h('div',{className:'graph-ln'},h('div',{},h('span',{textContent:n.label}),h('div',{className:'dim',textContent:s})),btn('Highlight',()=>{light([n.id,...[...o].map(x=>x.id)],L.filter(l=>l.a===n&&o.has(l.b)||l.b===n&&o.has(l.a)),[n.id])}));
  const more=(l,f)=>{const w=h('div'),d=k=>{w.replaceChildren(...l.slice(0,k).map(f));if(l.length>k)w.append(btn(`Show ${Math.min(20,l.length-k)} more`,()=>d(k+20)))};d(5);return w};
  const dup=dups();
  rest.replaceChildren(
    h('section',{},h('h3',{textContent:'Most connected'}),rank.length?more(rank,([n,s])=>line(n,one(s.size,'link'),s)):h('p',{className:'dim',textContent:'Nothing has more than one link yet.'})),
    h('section',{},h('h3',{textContent:'Shared by several'}),h('p',{className:'dim',textContent:'Things that two or more others point to. A lead, not proof.'}),sh.length?more(sh,([n,s])=>line(n,'from '+[...s].slice(0,3).map(x=>x.label).join(', ')+(s.size>3?` and ${s.size-3} more`:''),s)):h('p',{className:'dim',textContent:'Nothing is shared yet.'})),
    ...(dup.length?[h('section',{},h('h3',{textContent:'Possible duplicates'}),more(dup,([a,b])=>h('div',{className:'graph-ln'},h('div',{},h('span',{textContent:a.label}),h('div',{className:'dim',textContent:`${NAME[a.type]}, and ${b.label} (${NAME[b.type]})`})),btn('Compare',()=>mergePanel(a,b)))))]:[]));
  panel('Find a path',p.els,out,rest);if(a&&b)run([a,b]);
}
const norm=n=>{let s=n.label.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');if(['org','company'].includes(n.type))s=s.replace(/^as\d+\s+/,'').replace(/[^\p{L}\p{N} ]+/gu,' ').replace(/\b(inc|incorporated|ltd|limited|llc|plc|corp|corporation|co|company|gmbh|ag|sa|bv|the)\b/g,' ');else s=s.replace(/^www\./,'');return s.replace(/\s+/g,' ').trim()};
function dups(){const m=new Map(),o=[];for(const n of real()){if(['note','event','breach','person'].includes(n.type))continue;const k=norm(n);if(!k)continue;if(m.has(k))o.push([m.get(k),n]);else m.set(k,n)}return o}

/* ---------- lists and CSV ---------- */
function cells(t){
  t=t.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const head=t.slice(0,2000).replace(/"[^"]*"/g,''),d=['\t',',',';'].map(c=>[c,head.split(c).length]).sort((a,b)=>b[1]-a[1]),sep=d[0][1]>1?d[0][0]:',',R=[];
  let r=[],c='',q=false,line=1,at=1,used=false;
  const cell=()=>{r.push(c.trim());c='';used=false},row=()=>{cell();if(r.some(Boolean))R.push({r,at});r=[];at=line};
  for(let i=0;i<t.length;i++){
    const ch=t[i];if(ch==='\n')line++;
    if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else if(ch==='\n'&&!/"/.test(t.slice(i+1))){R.push({at,bad:'A quote mark is opened but not closed'});q=false;r=[];c='';at=line}else c+=ch}
    else if(ch==='"'&&!c.trim()&&!used){q=true;used=true;c=''}
    else if(ch===sep)cell();else if(ch==='\n')row();else c+=ch;
  }
  if(q)R.push({at,bad:'A quote mark is opened but not closed'});else row();return R;
}
const HEAD={from:['from','source'],to:['to','target'],label:['label','link','relation','relationship'],ft:['from_type','from type','source_type'],tt:['to_type','to type','target_type']};
const kindOf=s=>{s=(s||'').trim().toLowerCase();if(!s)return'';if(KINDS.includes(s))return s;const k=KINDS.find(k=>NAME[k].toLowerCase()===s);if(k)return k;if(s==='org'||s==='service'||s==='breach')return s;if(s==='person'||s==='company leader'||s===NAME.person.toLowerCase())return'other';throw Error(`"${cut(s)}" is not a kind it knows`)};
function build(text){
  const R=cells(text),bad=[],col={from:0,to:1,label:2,ft:3,tt:4};let links=0,made=0,skip=0;
  if(!R.length)return{bad,links,made,skip,none:true};
  const h0=R[0].r?.map(s=>s.toLowerCase()),fi=h0?.findIndex(s=>HEAD.from.includes(s)),ti=h0?.findIndex(s=>HEAD.to.includes(s));
  let max=5;if(fi>=0&&ti>=0){for(const k in HEAD)col[k]=h0.findIndex(s=>HEAD[k].includes(s));R.shift();max=99}
  const key=(c)=>c.type==='note'||c.type==='event'?c.type+'='+c.label.toLowerCase():idOf(c.type,c.label),named=new Map(),known=new Map();
  for(const n of real())if(n.type==='note'||n.type==='event')known.set(n.type+'='+n.label.toLowerCase(),n);
  const get=c=>known.get(key(c))||N.get(idOf(c.type,c.label));
  const un=s=>(s||'').replace(/^'(?=[=+@-])/,'');
  const read=(v,k)=>{v=un(v);const l=v.trim().toLowerCase();if(!k&&named.has(l))return named.get(l);const had=!k&&byName(v);if(had)return{type:had.type,label:had.label,info:{}};const c=clean(k,v);if(k)named.set(l,c);return c};
  for(const{r,at,bad:b}of R){
    try{
      if(b)throw Error(b);while(r.length>3&&!r.at(-1))r.pop();if(r.length>max)throw Error(`Has ${r.length} columns. Use from,to,label and put quotes around text with commas`);
      const g=k=>col[k]<0?'':r[col[k]]||'',f=g('from'),t=g('to'),rel=un(g('label'));
      if(!f)throw Error('The "from" value is empty');
      if(rel.length>MAXTEXT)throw Error(`The label is longer than ${MAXTEXT} characters`);
      const A=read(f,kindOf(g('ft'))),B=t?read(t,kindOf(g('tt'))):null;
      if(B&&key(A)===key(B))throw Error('Links to itself');
      const need=(get(A)?0:1)+(B&&!get(B)?1:0);if(N.size+need>LIMIT){throw Error(`Not added. The graph holds ${LIMIT} items and is full`)}
      const mk=c=>{let n=get(c);if(!n){n=make(c);made++;known.set(key(c),n)}return n},a=mk(A),b2=B&&mk(B);
      if(!b2){if(rel)a.info.Notes??=rel;continue}
      const s=tie(a,b2,rel);if(s==='same')skip++;else links++;
    }catch(e){bad.push([at,e.message])}
  }
  return{bad,links,made,skip};
}
function listPanel(){
  slot=null;const t=h('textarea',{placeholder:'example.com,192.0.2.10,hosted on\nexample.com,Acme Ltd,run by',...quiet}),f=h('input',{type:'file',accept:'.csv,.tsv,.txt,text/csv,text/plain'}),out=h('div');out.setAttribute('aria-live','polite');
  const run=()=>{
    if(!t.value.trim())return out.replaceChildren(h('p',{className:'graph-bad',textContent:'Paste some lines or choose a file first.'}));
    if(t.value.length>1e6)return out.replaceChildren(h('p',{className:'graph-bad',textContent:'That list is too long. Use one under 1 MB.'}));
    let r;const ok=change('build from a list',()=>{r=build(t.value);if(!r.made&&!r.links)return false});if(!r)return;
    if(ok!==false){auto=true;if(r.links)lm=WEB;bar();layout();stat()}
    const parts=[`Added ${ents_(r.made)} and ${one(r.links,'link')}.`];if(r.skip)parts.push(`${one(r.skip,'link')} already there.`);
    out.replaceChildren(h('p',{},h('strong',{textContent:ok===false&&!r.skip?'Nothing was added.':parts.join(' ')})),
      ...(r.bad.length?[h('p',{textContent:`${one(r.bad.length,'line')} left out:`}),...r.bad.slice(0,30).map(([l,m])=>h('div',{className:'graph-bad',textContent:`Line ${l}: ${m}`})),...(r.bad.length>30?[h('p',{className:'dim',textContent:`and ${r.bad.length-30} more lines`})]:[])]:[]),
      ok!==false&&h('div',{className:'tg-acts'},btn('See the graph',()=>{shutPanel();auto=true;fit()},'pri'),btn('Undo',()=>undo())));
    out.scrollIntoView?.({block:'nearest'});
  };
  f.onchange=async()=>{const x=f.files[0];if(!x)return;if(x.size>1e6){out.replaceChildren(h('p',{className:'graph-bad',textContent:'That file is too big. Use one under 1 MB.'}));return}try{t.value=await x.text();out.replaceChildren(h('p',{className:'dim',textContent:x.name+' is loaded. Check it, then build.'}))}catch{out.replaceChildren(h('p',{className:'graph-bad',textContent:'That file could not be read.'}))}};
  panel('Build from a list',h('p',{className:'dim',textContent:'One link per line: from,to,label. A line with one value adds it alone. Nothing leaves your device.'}),field('List',t),field('Or choose a CSV file',f),h('div',{className:'tg-acts'},btn('Build graph',run,'pri')),out,
    kit.more('More about the format',h('p',{textContent:'Two more columns, from_type and to_type, set the kind. Without them the kind is worked out from the name.'}),h('p',{className:'dim',textContent:'Kinds: '+KINDS.map(k=>`${k} (${NAME[k]})`).join(', ')})));
}

/* ---------- exports ---------- */
const xml=s=>String(s).replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const details=n=>Object.entries(n.info).filter(([k])=>k!=='Notes'&&k!=='Link').map(e=>e.join(': ')).join('; ');
function graphml(){
  const a=real(),I=new Map(a.map((n,i)=>[n,'n'+i])),d=(k,v)=>v?`<data key="${k}">${xml(v)}</data>`:'';
  return'<?xml version="1.0" encoding="UTF-8"?>\n<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://graphml.graphdrawing.org/xmlns http://graphml.graphdrawing.org/xmlns/1.0/graphml.xsd">\n'+
    [['label','node'],['type','node'],['notes','node'],['link','node'],['details','node'],['relation','edge']].map(([k,f])=>`<key id="${k}" for="${f}" attr.name="${k==='relation'?'label':k}" attr.type="string"/>`).join('\n')+'\n<graph id="tracepoint" edgedefault="directed">\n'+
    a.map(n=>`<node id="${I.get(n)}">${d('label',n.label)}${d('type',NAME[n.type])}${d('notes',n.info.Notes)}${d('link',n.info.Link)}${d('details',details(n))}</node>`).join('\n')+'\n'+
    edges().map((e,i)=>`<edge id="e${i}" source="${I.get(e.a)}" target="${I.get(e.b)}">${d('relation',e.rel)}</edge>`).join('\n')+'\n</graph>\n</graphml>\n';
}
/* same columns the list reader takes, so a file can be read back in */
function linkCsv(){
  const L=edges(),has=new Set(L.flatMap(l=>[l.a,l.b])),nm=n=>n.type==='doc'&&n.info.Link||n.label;
  return[['from','to','label','from_type','to_type'],...L.map(l=>[nm(l.a),nm(l.b),l.rel,l.a.type,l.b.type]),...real().filter(n=>!has.has(n)).map(n=>[nm(n),'','',n.type,''])].map(r=>r.map(csv).join(',')).join('\n')+'\n';
}
const text_=(s,t,n)=>{if(!real().length)return toast('The graph is empty');save(new Blob([s()],{type:t}),n);toast('Saved '+n)};
/* Open a saved graph. A file can come from anyone, so only known fields are kept, and one with loose or looping links is refused. */
function sound(d){
  if(!d||!Array.isArray(d.n)||!Array.isArray(d.x)||!d.n.length||d.n.length>LIMIT||d.x.length>5000)return false;
  const M=new Map();
  for(const n of d.n){if(!n||typeof n.id!=='string'||typeof n.label!=='string'||n.label.length>2000||M.has(n.id)||n.type!=='group'&&!Object.hasOwn(NAME,n.type)||!Array.isArray(n.kids)||!n.info||typeof n.info!=='object')return false;M.set(n.id,n)}
  for(const n of d.n){
    if(n.parent&&!M.has(n.parent)||n.type==='group'&&!n.parent||new Set(n.kids).size!==n.kids.length||!n.kids.every(k=>M.get(k)?.parent===n.id)||n.parent&&!M.get(n.parent).kids.includes(n.id))return false;
    let i=0;for(let p=n;p.parent;p=M.get(p.parent))if(++i>LIMIT)return false;
  }
  return d.x.every(e=>Array.isArray(e)&&M.has(e[0])&&M.has(e[1]));
}
const num=v=>Number.isFinite(v)?v:0;
const known=n=>({id:n.id,type:n.type,label:n.label,rel:String(n.rel||''),parent:n.parent||null,kids:[...n.kids],info:Object.fromEntries(Object.entries(n.info).slice(0,60).map(([k,v])=>[k,String(v)])),x:num(n.x),y:num(n.y),tx:num(n.tx),ty:num(n.ty),born:performance.now(),
  ...(typeof n.q==='string'&&/^Q\d+$/.test(n.q)?{q:n.q}:{}),...(Array.isArray(n.pin)&&n.pin.length===2&&n.pin.every(Number.isFinite)?{pin:n.pin}:{}),...(Array.isArray(n.miss)?{miss:n.miss.map(String)}:{}),...(n.ran&&typeof n.ran==='object'?{ran:{...n.ran}}:{}),...Object.fromEntries(['done','warn','shared','weak','shut'].filter(k=>n[k]).map(k=>[k,true]))});
imp.onchange=async()=>{
  const f=imp.files[0];if(!f)return;
  try{
    if(scans)return toast('Wait for the lookup to finish');
    let d;try{d=f.size>6e6?null:JSON.parse(await f.text())}catch{}
    if(Array.isArray(d?.cases))return toast('That file holds several cases. Import it on the Cases page.');
    if(!sound(d))return toast('That is not a Tracepoint graph file, or it is damaged. Your graph was not changed.');
    if(scans)return toast('Wait for the lookup to finish');
    wipe();N=new Map(d.n.map(n=>[n.id,known(n)]));X=d.x.map(e=>[e[0],e[1],String(e[2]||''),...(e[3]?[1]:[])]);auto=true;last=null;go('graph');
    toast('Opened. '+(typeof d.notes==='string'&&d.notes?'Import it on the Cases page to get its notes too.':'Undo brings back what was here.'));
  }finally{imp.value=''}
};
function morePanel(){
  slot=null;const row=(ic,s,d,f)=>h('button',{type:'button',className:'tg-row',onclick:f},icon(ic),h('span',{},s,h('small',{textContent:d}))),box=(s,...b)=>h('section',{},h('h3',{textContent:s}),h('div',{className:'tg-rows'},b));
  panel('More for this graph',
    h('div',{className:'tg-rows'},next.length>0&&row('redo','Redo',next.at(-1)[1],()=>{redo();if(!gs.classList.contains('on'))return;morePanel()}),
      row('gpath','Find a path','How two things connect, and what many share',()=>pathPanel()),row('bulk','Paste a list','Build a graph from lines or a CSV file',listPanel),
      row('branch','Merge duplicates','Turn two entries for one thing into one',()=>mergePanel()),row('cases','Open a graph file','One you saved earlier',()=>imp.click())),
    box('Save for other programs',row('results','Links as CSV','For a spreadsheet. Paste a list can read it back',()=>text_(linkCsv,'text/csv','tracepoint-links.csv')),row('graph','GraphML','For Gephi, yEd or Cytoscape',()=>text_(graphml,'application/xml','tracepoint.graphml'))),
    h('p',{className:'dim',textContent:`${N.size} of ${LIMIT} places used. Pictures and saved cases are under Export. Hold a finger on empty space to add something, or on a disc to link it.`}));
}

/* ---------- tool row ---------- */
const tools=h('div',{className:'graph-tools'}),clr=h('button',{type:'button',className:'graph-clear',textContent:'Clear highlight',hidden:true,onclick:()=>dark()});
tools.setAttribute('role','toolbar');tools.ariaLabel='Change the graph';
const tb_=(ic,s,title,f)=>{const b=h('button',{type:'button',title,onclick:f},icon(ic),h('span',{textContent:s}));tools.append(b);return b};
tb_('plus','Add','Add something by hand',()=>addPanel());const lkb=tb_('link','Link','Draw a link between two things',()=>linkPanel(sel)),ub=tb_('undo','Undo','Undo',undo);tb_('gmore','More','Paths, lists and files',morePanel);
function drawTools(){ub.disabled=!past.length;ub.title=past.length?'Undo: '+past.at(-1)[1]:'Nothing to undo';lkb.disabled=real().length<2;clr.hidden=!hot}
V.graph.el.append(tools,clr);

/* ---------- long press, right click, keys ---------- */
let press=0,p0=null;const downs=new Set();
const pressed=(x,y)=>{
  const r=gc.getBoundingClientRect(),n=hit([x-r.left,y-r.top]);if(n?.type==='group'||slot)return false;
  navigator.vibrate?.(12);n?linkPanel(n):addPanel();return true;
};
gc.addEventListener('pointerdown',e=>{downs.add(e.pointerId);clearTimeout(press);if(downs.size>1||e.button||e.pointerType==='mouse')return;p0=[e.clientX,e.clientY];press=setTimeout(()=>{if(pressed(...p0))held=Infinity},480)});
gc.addEventListener('pointermove',e=>{if(p0&&Math.hypot(e.clientX-p0[0],e.clientY-p0[1])>6)clearTimeout(press)});
for(const t of['pointerup','pointercancel'])gc.addEventListener(t,e=>{downs.delete(e.pointerId);clearTimeout(press);p0=null;if(held===Infinity)setTimeout(()=>held=0)});
gc.addEventListener('contextmenu',e=>{e.preventDefault();if(e.pointerType==='touch'||e.pointerType==='pen'||p0)return;if(pressed(e.clientX,e.clientY)){held=Infinity;setTimeout(()=>held=0,600)}});
addEventListener('keydown',e=>{
  if(cur!=='graph')return;const typing=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName),k=e.key.toLowerCase();
  if(k==='escape'&&gs.classList.contains('on'))return shutPanel();
  if(typing)return;
  if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();return e.shiftKey?redo():undo()}
  if((e.ctrlKey||e.metaKey)&&k==='y'){e.preventDefault();return redo()}
  if((k==='delete'||k==='backspace')&&sel&&(e.target===document.body||e.target===gc)){e.preventDefault();delPanel(sel)}
});

/* ---------- more lookups ---------- */
const RD='https://rdap.org/',RIPE='https://stat.ripe.net/data/';
const vc=(e,k)=>e.vcardArray?.[1]?.find(v=>v[0]===k)?.[3];
/* the registered organisation. Entries that are, or may be, a private person are never shown. */
function owner(d){
  const l=[],walk=a=>{for(const e of a||[]){if((e.roles||[]).includes('registrant'))l.push(e);walk(e.entities)}};walk(d.entities);
  let hid=false;
  for(const e of l){const kind=vc(e,'kind');if(kind==='individual')continue;const org=vc(e,'org'),s=kind==='org'?vc(e,'fn')||org:org,name=(Array.isArray(s)?s[0]:s||'').trim();
    if(!name)continue;if(/redacted|\bprivacy\b|\bprox(y|ies)\b|whoisguard|withheld|not disclosed|data protected|private (person|registra|whois|customer|residence|individual)|^(n\/?a|none|private)$/i.test(name)){hid=true;continue}return{name}}
  return{none:hid?'hidden by a privacy service':'no organisation published'};
}
const rdap=async(n,path)=>{let d;try{d=await getJSON(RD+path)}catch(e){if(e.message==='404'){n.info['Registered owner']='no record found';return null}throw e}const o=owner(d);if(o.name)add('org',o.name,n,'registered owner');n.info['Registered owner']=o.name||o.none;return d};
const range=(n,d)=>{if(!d)return;if(d.name)n.info['Network name']=String(d.name);if(d.startAddress&&d.endAddress)n.info['Address range']=`${d.startAddress} to ${d.endAddress}`;if(d.country)n.info['Registered country']=String(d.country)};
const ripe=async(call,r)=>{const j=await getJSON(`${RIPE}${call}/data.json?resource=${encodeURIComponent(r)}`);if(!j.data)throw Error('empty');return j.data};
const asInfo=async n=>{const d=await ripe('as-overview',n.label);if(d.holder)n.info.Holder=String(d.holder);n.info.Announced=String(d.announced)==='true'?'yes':'no'};
LOOK.push(...[
  {id:'ct',s:'Certificate names',t:'domain',async run(n){
    /* shared server addresses are often turned away, so a failure is tried once more from this device */
    const d=await getJSON('/api/t/graphct?host='+encodeURIComponent(n.label)).catch(async()=>{
      const r=await fetch(`https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(n.label)}&include_subdomains=true&expand=dns_names`,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status);const l=await r.json();
      return{names:[...new Set(l.flatMap(c=>c.dns_names||[]).map(s=>String(s).toLowerCase().replace(/^\*\./,'')))].filter(s=>s!==n.label&&parse(s)?.type==='domain'),more:l.length>=100}}),l=d.names.filter(s=>typeof s==='string'&&s.endsWith('.'+n.label));
    n.info['Names on certificates']=l.length?`${l.length}${d.more?' or more':''}`:'none on record';if(!l.length)return;
    const g=group(n,'Certificate names');let k=0;if(g)for(const s of l){if(k>=40||N.size>=LIMIT)break;if(!N.has(idOf('domain',s)))k++;add('domain',s,g,'certificate')}
    if(l.length>40)n.info['Names on certificates']+=', 40 new ones shown';
  }},
  {id:'owner',s:'Registered owner (RDAP)',t:'domain',async run(n){await rdap(n,'domain/'+encodeURIComponent(ownName(n.label)))}},
  {id:'ipowner',s:'Registered owner (RDAP)',t:'ip',async run(n){range(n,await rdap(n,'ip/'+n.label))}},
  {id:'route',s:'Network (RIPEstat)',t:'ip',async run(n){
    const d=await ripe('network-info',n.label);if(!d.prefix){n.info.Network='not announced';return}
    n.info.Network=d.prefix;const r=add('net',d.prefix,n,'in network');if(!r)return;for(const a of(d.asns||[]).slice(0,4))add('asn','AS'+a,r,'announced by');
  }},
  {id:'netowner',s:'Registered owner (RDAP)',t:'net',async run(n){range(n,await rdap(n,'ip/'+n.label))}},
  {id:'netroute',s:'Announced by (RIPEstat)',t:'net',async run(n){const d=await ripe('network-info',n.label.split('/')[0]),l=(d.asns||[]).slice(0,4);n.info['Announced by']=l.map(a=>'AS'+a).join(', ')||'nobody';for(const a of l)add('asn','AS'+a,n,'announced by')}},
  {id:'asinfo',s:'Holder (RIPEstat)',t:'asn',run:asInfo},
  {id:'asowner',s:'Registered owner (RDAP)',t:'asn',async run(n){const d=await rdap(n,'autnum/'+n.label.slice(2));if(d?.name)n.info['Network name']=String(d.name)}},
  {id:'near',s:'Neighbour networks (RIPEstat)',t:'asn',async run(n){
    const l=((await ripe('asn-neighbours',n.label)).neighbours||[]).filter(x=>Number.isInteger(x.asn)).map(x=>({asn:x.asn,unsure:(x.type??x.position)==='uncertain',seen:+(x.power??x.path_count)||0})).sort((a,b)=>a.unsure-b.unsure||b.seen-a.seen),top=l.slice(0,12);
    n.info['Neighbour networks']=l.length?String(l.length)+(l.length>12?', 12 best seen shown':''):'none seen';if(!top.length)return;
    const g=group(n,'Neighbour networks'),new_=[];if(!g)return;for(const x of top){const a=add('asn','AS'+x.asn,g,x.unsure?'possible neighbour':'neighbour network',{});if(a&&!a.info.Holder)new_.push(a)}
    /* names are a bonus: a miss here must not fail the lookup. Four at a time, the source allows eight. */
    await Promise.all([0,1,2,3].map(async()=>{for(let a;a=new_.shift();)try{await asInfo(a)}catch{}}));
  }}
].filter(l=>RIPESTAT||!l.s.includes('RIPEstat')));
const look0=look;look=async function(n,l){before(n,l.s.toLowerCase()+' for '+cut(n.label));return look0(n,l)};
/* the base lookup covers reverse DNS for IPv4 only */
const v6name=v=>{const[a,b]=v.split('::'),f=s=>s?s.split(':'):[],x=f(a),y=b===undefined?[]:f(b);const p=[...x,...Array(b===undefined?0:Math.max(0,8-x.length-y.length)).fill('0'),...y];return p.length===8&&p.every(s=>/^[0-9a-f]{1,4}$/i.test(s))?p.map(s=>s.padStart(4,'0')).join('').split('').reverse().join('.')+'.ip6.arpa':null};
const expand1=expand;
expand=async function(n,full){
  if(canExpand(n)&&!n.busy&&!n.done)before(n,'look up '+cut(n.label));
  const six=n.type==='ip'&&n.label.includes(':')&&!n.done&&!n.busy&&v6name(n.label),r=await expand1(n,full);
  if(six&&N.get(n.id)===n){scans++;n.busy=true;try{for(const p of await dns(six,'PTR'))add('domain',p,n,'reverse DNS')}catch{(n.miss??=[]).push('Reverse DNS');toast('No answer from: Reverse DNS')}n.busy=false;scans--;layout();stat();if(sel===n)showNode()}
  return r;
};

/* ---------- console, prompt board, sources ---------- */
const two=s=>{const m=s.match(/^(.+?)(?:\s+(?:to|and)\s+|\s*\|\s*)(.+)$/i);return m?[byName(m[1]),byName(m[2]),m[1],m[2]]:null};
const pathSay=v=>{const p=two(v);if(!p)throw Error('Write it as: first to second');if(!p[0]||!p[1])throw Error(`${p[0]?p[3]:p[2]} is not on the graph`);if(p[0]===p[1])throw Error('Those are the same thing');const r=route(p[0],p[1]);if(!r)throw Error('No path between them');return{p,r}};
const addSay=v=>{const c=clean('',v),own=c.type==='note'||c.type==='event',was=!own&&N.get(idOf(c.type,c.label));if(was)return was.label+' is already on the graph';if(N.size>=LIMIT)throw Error(`The graph is full (${LIMIT} items)`);if(change('add '+cut(c.label),()=>make(c)?undefined:false)===false)throw Error('Wait for the lookup to finish');return`Added ${c.label} (${NAME[c.type]})`};
const lay1=CMD.layout[1];CMD.layout=['arrange the graph as tree, circle, kind or web',a=>a.toLowerCase()==='web'?(lay(WEB),'The graph is now arranged as a web'):lay1(a)];
const showPath=({p,r})=>light([p[0].id,...r.map(s=>s.n.id)],r.map(s=>s.l),[p[0].id,p[1].id]);
CMD.add=['add something to the graph by hand',a=>{if(!a)throw Error('Say what to add, for example: add Acme Ltd');return addSay(a)}];
CMD.path=['shortest path between two things',a=>{const r=pathSay(a);showPath(r);return[r.p[0].label,...r.r.map(s=>`  ${s.l.rel||'linked'} > ${s.n.label}`)].join('\n')}];
const back=(l,f,w)=>()=>{if(!l().length)throw Error('Nothing to '+w);if(scans)throw Error('Wait for the lookup to finish');const s=l().at(-1)[1];f();return`${w[0].toUpperCase()+w.slice(1)}: ${s}`};
CMD.undo=['undo the last graph change, or bring back a cleared graph',back(()=>past,undo,'undo')];CMD.redo=['redo what was undone',back(()=>next,redo,'redo')];
/* the wording of ask matters: the board offers a prompt for every kind of value its ask names */
ACT.graphadd={ask:'What to add',open:'graph',run:async v=>addSay(v)};
ACT.graphpath={ask:'First thing to second thing',open:'graph',run:async v=>{const r=pathSay(v);showPath(r);return one(r.r.length,'step')+' apart'}};
VERB.push(['graphadd','add to (?:the )?graph'],['graphpath','(?:shortest )?path(?: from| between)?']);
ICON.graphadd=ICON.plus;ICON.graphpath=ICON.gpath;
SOURCES.push({group:'Websites and servers',name:'Cert Spotter and crt.sh',gives:'More names from security certificates',key:'',via:1,test:()=>srcPing('/api/t/graphct?host=example.com',d=>Array.isArray(d.names))},
  ...(RIPESTAT?[{group:'Websites and servers',name:'RIPEstat',gives:'Networks and their neighbours, from the RIPE NCC',key:'',test:()=>srcPing('https://stat.ripe.net/data/network-info/data.json?resource=193.0.6.139',d=>d.data?.prefix)}]:[]));
bar();stat();
})();
