/* Home: the dot globe, one prompt box, and prompts that sprout from it. */
const home=V.home.el,inn=home.firstChild;home.classList.add('wide');

/* ---------- dot globe ---------- */
const title=h('h1',{},h('span',{textContent:'Trace anything'}),' ',h('span',{textContent:'public'})),facts=h('p',{className:'facts'}),hint=h('p',{className:'hint',textContent:'Turn the globe. Tap a place to open its cameras.'});
const globe=(()=>{
  const R=Math.PI/180,raw=atob(LAND),c=h('canvas',{tabIndex:0,ariaLabel:'Globe of places with public cameras. Open the camera map.'}),x=c.getContext('2d');c.setAttribute('role','button');
  const bit=(i,j)=>{if(j<0||j>71)return 0;const n=j*144+(i+144)%144;return raw.charCodeAt(n>>3)>>(n&7)&1};
  /* land between the 2.5 degree samples, so a bigger globe can have more dots */
  const isLand=(lo,la)=>{const a=(lo+178.75)/2.5,b=(88.75-la)/2.5,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;return(bit(i,j)*(1-u)+bit(i+1,j)*u)*(1-v)+(bit(i,j+1)*(1-u)+bit(i+1,j+1)*u)*v>=.5};
  const vec=([lo,la])=>[lo*R,Math.sin(la*R),Math.cos(la*R)],H=HOT.map(vec);
  const near=(lo,la,d)=>HOT.some(p=>Math.abs(p[1]-la)<d&&Math.abs(p[0]-lo)*Math.cos(la*R)<d);
  let step=0,P=[],S=[];
  const fill=(d,want)=>{const l=[];for(let la=90-d/2;la>-90;la-=d){const n=Math.max(1,Math.round(360*Math.cos(la*R)/d));for(let i=0;i<n;i++){const lo=-180+(i+.5)*360/n;if(isLand(lo,la)===want&&!(want&&near(lo,la,d*.72)))l.push(vec([lo,la]))}}return l};
  let rot=1.25,tilt=.5,to=null,vel=0,W=0,Q=0,rad=0,cx=0,cy=0,seen=true,last=0,lag=16,grab=null,hold=0,M=[],px=-1e4,py=0,wave=-1e4,work=false,keep=null;
  const fit=()=>{
    const r=mode==='performance'?1:Math.min(2,devicePixelRatio);W=c.clientWidth;Q=c.clientHeight;if(!W)return;
    c.width=W*r;c.height=Q*r;x.setTransform(r,0,0,r,0,0);
    if(W<760){rad=Math.min(W*.66,320);cx=W*.58;cy=(facts.offsetTop+facts.offsetHeight+trunk.offsetTop)/2+rad*.1}else{rad=Math.min(Q*.62,W*.42);cx=W*.62;cy=Q*.56}
    const d=rad>330?1.75:2.4;if(d!==step){step=d;P=fill(d,true);S=fill(d*2,false)}
    /* dots shrink away from text lines, so the words stay readable wherever the globe has turned */
    const o=c.getBoundingClientRect(),g=document.createRange();M=[title,facts,hint].flatMap(e=>{g.selectNodeContents(e);return[...g.getClientRects()].map(q=>({left:q.left,top:q.top,right:q.right,bottom:q.bottom,width:q.width,small:e!==title}))}).filter(q=>q.width>4).map(q=>[q.left-o.left,q.top-o.top,q.right-o.left,q.bottom-o.top,q.small]);
  };
  const clear=(a,b)=>{let k=1;for(const m of M){const d=Math.hypot(Math.max(m[0]-a,0,a-m[2]),Math.max(m[1]-b,0,b-m[3]));if(d<5&&m[4])return 0;if(d<26)k=Math.min(k,Math.max(.01,d/26))}return k};
  const B1=Array.from({length:18},()=>[]);
  /* cinematic: dotted trails that leap from one lit place to another, a few at a time */
  const hops=Array.from({length:5},(_,i)=>({at:i*650}));
  function hop(t,st,ct,put){
    const xyz=p=>{const l=p[0]+rot,c=p[2]*Math.cos(l);return[p[2]*Math.sin(l),ct*p[1]-st*c,st*p[1]+ct*c]},any=()=>H[Math.random()*H.length|0];
    for(const o of hops){
      if(t<o.at)continue;if(!o.a){o.a=any();o.b=any();o.at=t}
      const A=xyz(o.a),B=xyz(o.b),w=Math.acos(Math.max(-1,Math.min(1,A[0]*B[0]+A[1]*B[1]+A[2]*B[2]))),f=(t-o.at)/2600;
      if(f>1||w<.25||w>1.7||A[2]<.1||B[2]<.1){o.a=null;o.at=f>1?t+200+Math.random()*700:t;continue}
      const n=Math.ceil(w*rad/9);for(let i=0;i<=n;i++){const q=i/n,d=f*1.6-q;if(d<0||d>.6)continue;const u=Math.sin((1-q)*w)/Math.sin(w),v=Math.sin(q*w)/Math.sin(w),up=1+.2*w*Math.sin(Math.PI*q);put((A[0]*u+B[0]*v)*up,(A[1]*u+B[1]*v)*up,(1-d/.6)**1.5)}
    }
  }
  function paint(t){
    if(!W)return;x.clearRect(0,0,W,Q);
    const st=Math.sin(tilt),ct=Math.cos(tilt),still=calm(),cin=mode==='cinematic'&&!still,sweep=(t/5200)%1*2.6-1.3,ring=still?-1:work?(t/900)%1*1.9:(t-wave)/620,u=rad*step*R;
    const put=(p,f)=>{const l=p[0]+rot,cl=p[2]*Math.cos(l),z=st*p[1]+ct*cl;if(z<.02)return;const sx=p[2]*Math.sin(l),sy=ct*p[1]-st*cl,a=cx+rad*sx,b=cy-rad*sy;if(a<-9||b<-9||a>W+9||b>Q+9)return;
      let e=0;if(cin){e=Math.max(0,1-Math.abs(sx+sy*.35-sweep)*6);const q=Math.hypot(a-px,b-py);if(q<130)e=Math.max(e,1-q/130)}
      if(ring>=0&&ring<2)e=Math.max(e,(1-Math.abs(Math.hypot(sx+.75,sy)-ring)*7)*(1-ring/2.1));const k=clear(a,b);if(k)f(a,b,z,e,k)};
    const dot=(a,b,s,g)=>B1[Math.max(0,Math.min(17,g/15|0))].push(a,b,s);
    for(const p of S)put(p,(a,b,z,e,k)=>dot(a,b,u*(.07+z*.05+e*.12)*(.5+k*.5),40+z*16+e*70*k));
    for(const p of P)put(p,(a,b,z,e,k)=>dot(a,b,u*(.15+z*.17+e*.13)*(.3+k*.7),(80+z*84+e*100)*(.42+k*.58)));
    const y=rad*1.5*R;H.forEach((p,i)=>put(p,(a,b,z,e,k)=>dot(a,b,y*(.2+z*.2+e*.12+(cin?.07*Math.sin(t/420+i*2.4):0))*(.35+k*.65),k<.6?90:255)));
    if(cin)hop(t,st,ct,(X,Y,s)=>{const a=cx+rad*X,b=cy-rad*Y,k=clear(a,b);if(k)dot(a,b,(.8+1.9*s)*(.4+k*.6),110+145*s)});
    B1.forEach((l,i)=>{if(!l.length)return;const g=Math.min(255,i*15+7);if(keep)for(let n=0;n<l.length;n+=3)keep.push([l[n],l[n+1],l[n+2],g/255]);x.fillStyle=`rgb(${g},${g},${g+1>255?255:g+1})`;x.beginPath();for(let n=0;n<l.length;n+=3){x.moveTo(l[n]+l[n+2],l[n+1]);x.arc(l[n],l[n+1],l[n+2],0,6.3)}x.fill();l.length=0});
  }
  function loop(t){
    if(cur!=='home'||!seen||document.hidden||calm()||document.getElementById('intro')){last=0;hold=0;return}
    /* a device that cannot keep up in cinematic drops to a steady 30 frames, which leaves it free to answer taps */
    requestAnimationFrame(loop);const gap=grab||to||t-wave<1300||work?12:mode==='cinematic'?(lag>25?30:12):44;if(last&&t-last<gap)return;if(last)lag+=(Math.min(99,t-last)-lag)*.04;const d=Math.min(60,last?t-last:16);last=t;
    if(to){const f=1-Math.exp(-d/190);rot+=(to[0]-rot)*f;tilt+=(to[1]-tilt)*f}
    else if(!grab){rot+=d*(mode==='cinematic'?.00007:.00003)+vel*d;vel*=Math.exp(-d/420)}
    paint(t);
  }
  const redraw=()=>{if(!c.isConnected)return;fit();paint(performance.now());if(!hold&&!calm()){hold=1;requestAnimationFrame(loop)}};
  const at=(a,b)=>{const X=(a-cx)/rad,Y=(cy-b)/rad,d=X*X+Y*Y;if(d>1)return null;const Z=Math.sqrt(1-d),y=Y*Math.cos(tilt)+Z*Math.sin(tilt),z=Z*Math.cos(tilt)-Y*Math.sin(tilt);let lo=(Math.atan2(X,z)-rot)/R;lo=((lo+180)%360+360)%360-180;return[lo,Math.asin(y)/R]};
  const xy=e=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  c.onpointerdown=e=>{if(e.button)return;to=null;vel=0;grab={x:e.clientX,y:e.clientY,rot,tilt,far:0,t:e.timeStamp,lx:e.clientX};try{c.setPointerCapture(e.pointerId)}catch{}};
  c.onpointermove=e=>{
    if(e.pointerType==='mouse')[px,py]=xy(e);if(!grab)return;
    const dx=e.clientX-grab.x,dy=e.clientY-grab.y,dt=e.timeStamp-grab.t;grab.far=Math.max(grab.far,Math.hypot(dx,dy));rot=grab.rot+dx/rad;
    if(e.pointerType==='mouse')tilt=Math.max(-1.1,Math.min(1.3,grab.tilt+dy/rad));
    if(dt>0){vel=Math.max(-.004,Math.min(.004,(e.clientX-grab.lx)/rad/dt));grab.t=e.timeStamp;grab.lx=e.clientX}
    if(calm())paint(0);
  };
  c.onpointerleave=()=>{px=-1e4};c.onpointercancel=()=>{grab=null};
  c.onpointerup=e=>{const g=grab;grab=null;if(!g)return;if(e.timeStamp-g.t>90)vel=0;if(g.far>7)return;const p=at(...xy(e));if(p){go('cams');fly(p[0],p[1],5)}};
  c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go('cams')}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();to=null;rot+=e.key==='ArrowLeft'?.15:-.15;if(calm())paint(0)}};
  /* turn so that a place faces the reader; null lets the globe drift again */
  const face=(lo,la)=>{if(lo==null){to=null;return}let r=-lo*R;r+=Math.round((rot-r)/(2*Math.PI))*2*Math.PI;vel=0;const n=la*R-(W<760?.08:.22);if(calm()){rot=r;tilt=n;paint(0)}else to=[r,n]};
  new IntersectionObserver(l=>{seen=l[0].isIntersecting;if(seen)redraw()}).observe(c);new ResizeObserver(redraw).observe(c);document.addEventListener('visibilitychange',()=>{if(!document.hidden)redraw()});addEventListener('tp-intro',redraw); // it stands still under the opening, whose dots land on it
  /* every dot as [x, y, radius, brightness] on the screen, so the opening can hand over to it */
  const dots=()=>{redraw();if(!W||cur!=='home')return[];const o=c.getBoundingClientRect(),l=keep=[];paint(performance.now());keep=null;return l.map(p=>[p[0]+o.left,p[1]+o.top,p[2],p[3]]).filter(p=>p[1]<innerHeight+9)};
  return{c,redraw,dots,at,face,ripple(){wave=performance.now()},busy(on){work=on}};
})();

/* ---------- prompts ---------- */
const SELF={trace:'Trace graph',company:'Company map'},EG={trace:'nasa.gov',company:'Nintendo',link:'http://paypal.com.login-check.example/verify',vulns:'Chrome'};
/* what kind of value a prompt takes, so one answer carries over to the next prompt */
const kind=a=>EG[a]?a==='trace'?'site':a:ACT[a]?.ask&&parse(ACT[a].ask.split(' ')[0])?'site':a,example=a=>EG[a]||(kind(a)==='site'?EG.trace:'');
const tree=START.map(([t,i,x,k=[]])=>{
  const run=ACT[x.a]?.run&&x.a;
  return{t,i,k:[...(run?[{t:SELF[run]||t,i,...x,need:run}]:[]),...k.map(([t,i,x,k=[]])=>({t,i,...x,k:k.map(([t,,x])=>({t,...x})),need:ACT[x.a]?.run?x.a:!(k.length)&&run&&(x.a==='layout'||x.arg==='results')?run:''}))]};
});
const SVG=(t,o)=>{const e=document.createElementNS(NS,t);for(const k in o)e.setAttribute(k,o[k]);return e};
let S=tree[0],F=null,size='',working=false;const vals={};
const ask=h('input',{placeholder:'nasa.gov or London cameras',ariaLabel:'What do you want to do?',autocapitalize:'none',autocomplete:'off',spellcheck:false,enterKeyHint:'go',maxLength:300});
const form=h('form',{className:'ask',onsubmit:e=>{e.preventDefault();ask.value.trim()?say(ask.value):ask.focus()}},ask,h('button',{type:'submit',className:'pri',textContent:'Go'}));
const w1=SVG('svg',{class:'w w1'}),w2=SVG('svg',{class:'w w2'}),w3=SVG('svg',{class:'w w3'});for(const w of[w1,w2,w3])w.setAttribute('aria-hidden','true');
const col1=h('div',{className:'c1'}),col2=h('div',{className:'c2'}),leaf=h('div',{className:'c3'}),trunk=h('div',{className:'tree'},w1,w2,w3,form,col1,col2,leaf);
col1.setAttribute('role','group');col1.ariaLabel='Starting prompts';col2.setAttribute('role','group');leaf.setAttribute('aria-live','polite');

const node=(n,f)=>{const b=h('button',{type:'button',className:'nd',onclick:f},icon(n.i),h('span',{},h('b',{textContent:n.t}),h('small')));n.el=b;return b};
const state=()=>{
  for(const n of tree){n.el.classList.toggle('on',n===S);n.el.setAttribute('aria-expanded',n===S);n.el.tabIndex=n===S?0:-1}
  for(const n of S.k){n.el.classList.toggle('on',n===F);n.el.classList.toggle('done',!!n.out);n.el.querySelector('small').textContent=n.out||'';if(n.need||n.k?.length)n.el.setAttribute('aria-expanded',n===F)}
};
/* where an element sits inside the tree; offsets ignore the entrance animation */
const box=e=>{let l=0,t=0,o=e;while(o&&o!==trunk){l+=o.offsetLeft;t+=o.offsetTop;o=o.offsetParent}return{l,t,r:l+e.offsetWidth,b:t+e.offsetHeight,m:t+e.offsetHeight/2}};
function wire(svg,from,list,down){
  if(!list.length||!from.offsetWidth)return svg.replaceChildren();
  const a=box(from),halo=[],paths=[],ends=[];
  for(const[e,on]of list){
    const b=box(e),x=down?a.l+13:a.r,y=down?a.b:a.m,m=Math.max(14,(b.l-x)*.55),d=down?`M${x} ${y}V${b.m-14}Q${x} ${b.m} ${b.l} ${b.m}`:`M${x} ${y}C${x+m} ${y} ${b.l-m} ${b.m} ${b.l} ${b.m}`;
    halo.push(SVG('path',{d,class:'edge'}));paths[on?'push':'unshift'](SVG('path',{d,class:on?'on':''}));if(on&&!calm())ends.push(SVG('path',{d,class:'run'+(working?' fast':'')}));
    ends.push(SVG('circle',{cx:b.l,cy:b.m,r:on?4.5:3.5,class:on?'on':''}));
  }
  svg.style.setProperty('--x',a[down?'b':'r']+'px');svg.replaceChildren(...halo,...paths,...ends,SVG('circle',{cx:down?a.l+13:a.r,cy:down?a.b:a.m,r:4.5,class:'on'}));
}
function draw(){
  if(!trunk.offsetWidth)return;
  wire(w1,form,tree.map(n=>[n.el,n===S]),size==='s');wire(w2,S.el,S.k.map(n=>[n.el,n===F]));
  const kids=size==='l'&&F?.k?.length?[...leaf.querySelectorAll('.pl')].map(e=>[e,false]):F&&size==='l'&&leaf.firstChild?[[leaf.firstChild,true]]:[];
  F?wire(w3,F.el,kids):w3.replaceChildren();
}
const again=e=>{e.style.animation='none';void e.getBoundingClientRect();e.style.animation=''};
function settle(){
  leaf.style.top='';if(size!=='l'&&F&&leaf.firstChild){const b=box(F.el),end=Math.max(trunk.offsetHeight,b.b);leaf.style.top=Math.max(size==='s'?box(col2).t:0,Math.min(b.t,end-leaf.offsetHeight))+'px'}
  draw();
}
function choose(n){                                                   // a starting prompt: sprout its follow-ups
  S=n;F=null;leaf.replaceChildren();globe.face();globe.ripple();
  col2.ariaLabel='Follow-ups to '+n.t;col2.replaceChildren(...n.k.map((k,i)=>{const b=node(k,()=>pickLeaf(k));b.style.animationDelay=i*35+'ms';return b}));
  state();settle();again(w2);
}
function close(){const f=F;F=null;leaf.replaceChildren();state();settle();globe.face();f?.el.focus({preventScroll:true})}
function pickLeaf(n){
  if(working)return toast('Wait for the prompt to finish');
  if(!n.need&&!n.k?.length)return jump(n);
  if(F===n)return close();
  F=n;state();globe.ripple();n.k?.length?places(n):asker(n);settle();again(w3);
}
const plate=(n,...k)=>h('div',{className:'plate'},h('div',{className:'ph0'},h('b',{textContent:n.t}),h('button',{type:'button',className:'x',textContent:'Close',onclick:close})),...k);
function places(n){
  const l=n.k.map((k,i)=>{const p=PLACES.find(p=>p[0]===k.arg),look=()=>p&&globe.face(p[1],p[2]),b=h('button',{type:'button',className:'pl',textContent:k.t,onclick:()=>jump(k),onfocus:look,onpointerenter:look});b.style.animationDelay=i*30+'ms';return b});
  leaf.replaceChildren(h('div',{className:'plate spots'},h('div',{className:'ph0'},h('b',{textContent:n.t}),h('button',{type:'button',className:'x',textContent:'Close',onclick:close})),h('div',{className:'pls'},l)));
}
function asker(n){
  const a=ACT[n.need],K=kind(n.need),typed=K==='site'&&parse(ask.value.trim())?.v,eg=example(n.need);
  const q=h('input',{value:vals[K]||typed||'',placeholder:a.ask||n.t,ariaLabel:a.ask||n.t,maxLength:300,autocapitalize:'none',autocomplete:'off',spellcheck:false,enterKeyHint:'go'});
  const f=h('form',{onsubmit:e=>{e.preventDefault();const v=q.value.trim();if(!v)return q.focus();q.blur();vals[K]=v;runIt(n,v)}},q,h('button',{type:'submit',className:'pri',textContent:'Run'}));
  leaf.replaceChildren(plate(n,h('p',{textContent:n.d||''}),f,eg&&!q.value&&h('button',{type:'button',className:'eg',textContent:'Try '+(n.need==='link'?'a fake sign-in link':eg),onclick:()=>{q.value=eg;f.requestSubmit()}})));
  q.focus({preventScroll:innerWidth>760});
}
async function runIt(n,v){
  if(working)return;working=true;globe.busy(true);n.out='';const s=S;
  leaf.replaceChildren(plate(n,h('p',{className:'on1',textContent:v}),kit.wait('Working')));settle();
  let err='';try{n.out=String(await ACT[n.need].run(v)||'Done')}catch(e){err=!(e instanceof TypeError)&&/^[A-Z]/.test(e?.message||'')?e.message:'That source did not answer. Try again.'}
  working=false;globe.busy(false);if(S!==s)return;state();
  if(F!==n)return settle();
  const open=h('button',{type:'button',className:'pri',textContent:'Open the full result',onclick:()=>jump(n)}),back=btn(err?'Try again':'Ask about something else',()=>{asker(n);settle()});
  leaf.replaceChildren(plate(n,h('p',{className:'on1',textContent:v}),h('p',{className:'res',textContent:err||n.out}),h('div',{className:'acts'},!err&&open,back)));globe.ripple();settle();
}
col1.append(...tree.map(n=>{const b=node(n,()=>{if(working)return toast('Wait for the prompt to finish');if(n!==S||F)choose(n)});b.onfocus=()=>{if(n!==S&&!working&&b.matches(':focus-visible'))choose(n)};return b}));
trunk.onkeydown=e=>{
  if(e.key==='Escape'&&F&&!working)return close();const b=e.target.closest('.nd');if(!b||!e.key.startsWith('Arrow'))return;e.preventDefault();
  const l=[...b.parentNode.children],i=l.indexOf(b),first=b.parentNode===col1;
  (e.key==='ArrowDown'?l[i+1]:e.key==='ArrowUp'?l[i-1]:e.key==='ArrowRight'?first&&col2.firstChild:first?ask:S.el)?.focus();
};

/* ---------- recent, cases and the directory ---------- */
const recent=h('section',{className:'back'}),dir=h('section',{className:'dir'}),find=h('input',{type:'search',placeholder:'Filter tools',ariaLabel:'Filter tools'}),groups=h('div',{className:'gs'}),art=h('div',{className:'art'}),num=h('span',{className:'num'});
let shown='';
function show1(id){if(shown===id||!art.offsetWidth)return;shown=id;const e=emblem(id);art.replaceChildren(e.c,h('strong',{textContent:nameOf(id)}));e.play()}
function drawDir(){
  const q=find.value.trim().toLowerCase(),loose=MODS.filter(g=>!g[0]).flatMap(g=>g[1]).filter(x=>x[0]!=='home');let first=true;
  const out=MODS.filter(g=>g[0]).map(([g,l])=>{
    const all=first?[...loose,...l]:l;first=false;const m=all.filter(x=>(g+' '+(gName[g]||g)+' '+x[1]+' '+aboutOf(x[0])).toLowerCase().includes(q));
    return m.length&&h('section',{},h('h3',{textContent:gName[g]||g}),h('div',{className:'ts'},m.map(([id,s])=>{const b=h('button',{type:'button',onclick:()=>go(id),onpointerenter:()=>show1(id),onfocus:()=>show1(id)},icon(id),h('span',{},h('b',{textContent:s}),h('small',{textContent:aboutOf(id)})));return b})));
  }).filter(Boolean);
  groups.replaceChildren(...(out.length?out:[h('p',{className:'dim',textContent:'No tool matches that. Try a shorter word.'})]));
}
find.oninput=drawDir;
dir.append(h('header',{},h('h2',{},num,'tools, ready to open'),find),h('div',{className:'both'},art,groups));
const openWith=(a,v)=>{go(ACT[a].open);ACT[a].run(v).catch(e=>toast(e.message))};
function drawRecent(){
  const r=store.get('recent',[]).slice(0,5),c=store.get('cases',[]).slice(0,5);
  recent.replaceChildren(...[
    r.length&&h('div',{},h('h2',{textContent:'Recent targets'}),r.map(v=>h('div',{className:'rw'},h('span',{textContent:v}),parse(v)?.type==='domain'&&btn('Risk report',()=>openWith('report',v)),btn('Trace again',()=>trace(v))))),
    c.length&&h('div',{},h('h2',{textContent:'Saved cases'}),c.map(k=>h('div',{className:'rw'},h('span',{},k.name,h('small',{textContent:plural(k.n?.length||0,'item')+', saved '+new Date(k.at).toLocaleDateString()})),btn('See in cases',()=>go('cases')))))
  ].filter(Boolean));recent.hidden=!recent.children.length;
}

const hero=h('div',{className:'hero'},h('div',{className:'top'},title,facts),trunk,hint);
inn.replaceChildren(hero,recent,dir);home.append(globe.c);
choose(S);
function resize(){
  const w=hero.offsetWidth;if(!w)return;const s=w<700?'s':w<1090?'m':'l';if(s!==size){size=s;hero.className='hero '+s}
  globe.c.style.height=hero.offsetHeight+'px';settle();
}
new ResizeObserver(resize).observe(hero);document.fonts?.ready.then(()=>{resize();globe.redraw()});
V.home.dots=globe.dots;
V.home.show=()=>{
  const n=MODS.flatMap(g=>g[1]).filter(x=>!['home','settings','sources','cases'].includes(x[0])).length;
  /* 16,523 views counted on 30 December 2026: 12,476 rows in data/cams-*.json, the rest from the London, New York and Finland feeds. Some places have several views. */
  facts.textContent=`${n} tools, 16,000+ public camera views, no account`;num.textContent=n;
  drawRecent();drawDir();resize();globe.redraw();if(!shown)show1('graph');
};
addEventListener('tp-mode',()=>{globe.redraw();draw()});
