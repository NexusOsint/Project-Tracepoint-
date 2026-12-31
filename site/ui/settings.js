/* Settings and Sources. */
const sec=(title,...k)=>h('section',{className:'st-sec'},h('h2',{textContent:title}),h('div',{},...k));

/* ---------- settings: previews ---------- */
/* Each mode card plays the same picture, a ring on a dot field, the way that mode moves. */
const demos=[],COLS=30,ROWS=11;
function demo(m){
  const c=h('canvas',{className:'st-demo'}),x=c.getContext('2d');c.ariaHidden='true';
  const paint=t=>{
    const w=c.clientWidth,q=c.clientHeight;if(!w)return;const r=Math.min(2,devicePixelRatio);
    if(c.width!==Math.round(w*r)||c.height!==Math.round(q*r)){c.width=Math.round(w*r);c.height=Math.round(q*r)}
    x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,q);const u=Math.min(w/COLS,q/ROWS),ox=(w-u*COLS)/2,oy=(q-u*ROWS)/2;
    const s=t/1000,grow=1-Math.pow(1-Math.min(1,(s%3.2)/.45),3),ring=m==='balanced'?3.9*grow:3.9;x.fillStyle=getComputedStyle(c).color;
    for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
      const d=Math.hypot(i-(COLS-1)/2,j-(ROWS-1)/2);
      let v=Math.max(0,1-Math.abs(d-ring)*1.1);if(d<1)v=1;
      if(m==='cinematic')v=Math.max(d<1?1:0,Math.pow(Math.max(0,Math.sin(d*.95-s*3.4)),2)*Math.max(.12,1-d/17));
      x.globalAlpha=.24+v*.76;x.beginPath();x.arc(ox+(i+.5)*u,oy+(j+.5)*u,u*(.09+v*.33),0,6.3);x.fill();
    }
    x.globalAlpha=1;
  };
  demos.push(paint);return c;
}
let on=false,due=0;
const seen=()=>cur==='settings'&&!document.hidden;
function spin(t){
  if(!seen()||calm()){on=false;demos.forEach(f=>f(1200));return}
  requestAnimationFrame(spin);if(t<due)return;due=t+30;demos.forEach(f=>f(t));
}
const wake2=()=>{if(!on&&seen()){on=true;due=0;requestAnimationFrame(spin)}};
addEventListener('tp-mode',()=>requestAnimationFrame(wake2));document.addEventListener('visibilitychange',wake2);

/* ---------- settings: controls ---------- */
const inn=V.settings.el.firstChild,modes=inn.querySelector('.modebig');
for(const b of modes.children)b.prepend(demo(b.dataset.m));

/* one or two rings of linked dots, to show how far a scan goes */
function reach(deep){
  const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 120 64');s.setAttribute('aria-hidden','true');
  const put=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);s.append(e)};
  const line=(a,b,c,d)=>put('line',{x1:a,y1:b,x2:c,y2:d}),dot=(a,b,r)=>put('circle',{cx:a,cy:b,r});
  for(const y of[12,32,52]){line(14,32,56,y);if(deep)for(const z of[-6,6])line(56,y,102,y+z)}
  dot(14,32,7);for(const y of[12,32,52]){dot(56,y,4.6);if(deep)for(const z of[-6,6])dot(102,y+z,3)}
  return s;
}
const depth=h('div',{className:'st-depth'});depth.setAttribute('role','radiogroup');depth.ariaLabel='Scan depth';
const drawDepth=()=>{const v=!!store.get('deep',false);for(const b of depth.children){const o=(b.dataset.deep==='1')===v;b.classList.toggle('on',o);b.setAttribute('aria-checked',o);b.tabIndex=o?0:-1}};
for(const[d,t,s]of[[0,'Normal','Scans the target. Quicker, and asks the sources less.'],[1,'Deep','Also scans up to 6 of the servers it finds. Takes longer.']]){
  const b=h('button',{type:'button',onclick:()=>{store.set('deep',!!d);drawDepth()}},reach(d),h('span',{},h('b',{textContent:t}),h('span',{textContent:s})));
  b.dataset.deep=d;b.setAttribute('role','radio');depth.append(b);
}
/* arrow keys move the choice, as they do in any radio group */
for(const g of[depth])g.addEventListener('keydown',e=>{
  const k={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key],l=[...g.children],i=l.indexOf(document.activeElement);
  if(!k||i<0)return;e.preventDefault();const b=l[(i+k+l.length)%l.length];b.focus();b.click();
});

const isPin=()=>document.body.classList.contains('pin');
const pinSw=h('button',{type:'button',className:'st-sw',onclick(){
  if(typeof pinBtn!=='undefined')pinBtn.click();else{store.set('pin',document.body.classList.toggle('pin'));drawMods()}
  drawPin();
}},h('i'),h('span'));
pinSw.setAttribute('role','switch');pinSw.ariaLabel='Keep the tool panel open';
const drawPin=()=>{pinSw.setAttribute('aria-checked',isPin());pinSw.classList.toggle('on',isPin());pinSw.lastChild.textContent=isPin()?'On':'Off'};
new MutationObserver(drawPin).observe(document.body,{attributes:true,attributeFilter:['class']});
const pinSec=sec('Tool panel',h('div',{className:'st-line'},h('p',{textContent:'Keep the list of tools open beside every page.'}),pinSw));pinSec.classList.add('st-wide');

const introSw=h('button',{type:'button',className:'st-sw',onclick(){store.set('intro',store.get('intro',true)===false);drawIntro()}},h('i'),h('span'));
introSw.setAttribute('role','switch');introSw.ariaLabel='Play the opening';
const drawIntro=()=>{const o=store.get('intro',true)!==false;introSw.setAttribute('aria-checked',o);introSw.classList.toggle('on',o);introSw.lastChild.textContent=o?'On':'Off'};drawIntro();
const introSec=sec('Opening',h('div',{className:'st-line'},h('p',{textContent:'Play the opening animation once each visit.'}),introSw),h('div',{className:'st-acts'},btn('Play it now',()=>tpIntro())));

/* ---------- settings: saved on this device ---------- */
const kept=h('div'),acts=h('div',{className:'st-acts'});
const many=(n,one,more)=>n+' '+(n===1?one:more);
const had=()=>({recent:store.get('recent',[]).length,cases:store.get('cases',[]).length,wall:store.get('wall',[]).length});
function bytes(){let n=0;try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);n+=k.length+localStorage[k].length}}catch{}return n}
function drawKept(){
  const g=had(),b=bytes();
  kept.replaceChildren(kit.stats([[g.recent,g.recent===1?'recent target':'recent targets'],[g.cases,g.cases===1?'saved case':'saved cases'],[g.wall,'cameras on your wall'],[b<1024?'<1':Math.round(b/1024).toLocaleString(),'KB used in all']]));
  /* past scans and reports are filed under the target's name, so they go too */
  const r=btn('Clear recent targets',()=>{store.set('recent',[]);store.set('seen',[]);store.set('scans',{});store.set('reports',{});drawKept();toast('Recent targets cleared')});
  r.disabled=!g.recent&&!store.get('seen',[]).length&&!['scans','reports'].some(k=>Object.keys(store.get(k,{})).length);
  acts.replaceChildren(r,btn('Clear everything',askWipe),h('p',{className:'dim',textContent:'Clearing recent targets also forgets their last results, which are kept to show what changed. Your cases stay.'}));
}
function askWipe(){
  const g=had(),l=[g.cases&&many(g.cases,'saved case','saved cases'),g.recent&&many(g.recent,'recent target','recent targets'),g.wall&&many(g.wall,'camera on your wall','cameras on your wall'),'everything else kept here, such as your board, past results and settings'].filter(Boolean);
  const no=btn('Keep it',()=>{drawKept();acts.children[1].focus()});
  const box=h('div',{className:'st-ask'},h('h3',{textContent:'Clear everything?'}),
    h('p',{textContent:'This deletes '+(l.length>1?l.slice(0,-1).join(', ')+' and '+l.at(-1):l[0])+'. There is no other copy, so it cannot be undone.'}),
    h('div',{className:'row'},btn('Delete it all',()=>{
      store.set=()=>true;   // pages save drafts as they close, which would write them back
      try{localStorage.clear();sessionStorage.clear()}catch{return toast('This browser would not clear it. Clear this site in the browser settings.')}
      history.replaceState(null,'',location.pathname+location.search);location.reload();
    },'pri'),no));
  box.setAttribute('role','group');box.ariaLabel='Confirm clearing everything';
  acts.replaceChildren(box);no.focus();
}

/* ---------- settings: what it is ---------- */
const facts=l=>h('dl',{className:'st-facts'},l.map(([a,b])=>h('div',{},h('dt',{textContent:a}),h('dd',{},b))));
const toSrc=btn('See all sources',()=>go('sources'));
inn.append(
  sec('Scan depth',depth),pinSec,introSec,sec('Saved on this device',kept,acts),
  sec('What it covers',facts([
    ['Websites and servers','Addresses, mail, owners of the network, certificates and reported threats.'],
    ['Companies','Owners, subsidiaries, and the people who publicly run them.'],
    ['Places','Traffic cameras that public agencies publish, in parts of North America, Europe and Asia. Webcams shared through Windy appear once its key is added.'],
    ['Not private people','There is no lookup for real names, phone numbers, home addresses or leaked personal data. Username search only says whether a public page exists under a name.']])),
  sec('Its limits',h('ul',{className:'st-list'},...['Server locations are approximate. They show a network, not a building or a person.','Open services come from past scans, so they can be out of date.','A clean result means nothing was reported. It does not prove a site is safe.','Company facts come from Wikidata, which volunteers edit. They can be incomplete or old.','The sources are free ones. They limit how often you can ask, and sometimes stop answering.'].map(s=>h('li',{textContent:s}))),h('div',{className:'st-acts'},toSrc)),
  sec('Terms and conditions',h('p',{textContent:'The rules for using Tracepoint, and what you may never search for.'}),h('div',{className:'st-acts'},btn('Read the terms',()=>tpTerms.read()))),
  sec('Privacy',facts([
    ['No account','No sign in, no ads and no tracking code.'],
    ['Search check','The words you type are checked on this device. A search about a minor or someone’s private details is stopped. Nothing about it is saved or sent.'],
    ['What stays here','Cases, recent targets, past results, your board and these settings are kept in this browser only.'],
    ['What others see','Most lookups, camera pictures and map tiles come straight from the source, which sees your internet address and what you asked for. The rest go through Tracepoint’s own server. Opening the app also loads lettering from Google. A few tools fetch a part from jsDelivr when you use them.'],
    ['Passwords','The leak check sends the first 5 characters of a scrambled fingerprint, never the password.'],
    ['Photos and locked files','Cleaning a photo and encrypting a file both happen on your device.']])),
  h('footer',{className:'st-by'},overfell(),h('p',{},'Tracepoint by ',h('strong',{textContent:'Overfell'})))
);
const setShow=V.settings.show;V.settings.show=()=>{setShow?.();drawDepth();drawPin();drawKept();wake2()};
new ResizeObserver(()=>{if(calm()&&seen())demos.forEach(f=>f(1200))}).observe(modes);

/* ---------- sources ---------- */
const SLOW=2500,TICK=250,MAXT=SLOW/TICK;
const sin=V.sources.el.firstChild,big=h('p',{className:'so-big'}),sub=h('p',{className:'dim'}),dots=h('div',{className:'so-dots'}),run=btn('Check now',()=>checkAll(),'pri'),list=h('div');
big.setAttribute('role','status');dots.ariaHidden='true';
let rows=[],at=null,busy=false;
const WORD={idle:'Not checked',wait:'Checking',ok:'Working',slow:'Slow',bad:'Not answering',off:'Needs its key'};
function set(r,s,ms,why){
  r.s=s;r.ms=ms;r.el.dataset.s=r.dot.dataset.s=s;r.word.textContent=WORD[s];
  r.time.textContent=ms==null||s==='off'?'':ms<1000?Math.max(1,Math.round(ms))+' ms':(ms/1000).toFixed(1)+' s';
  const n=s==='ok'||s==='slow'?Math.max(1,Math.min(MAXT,Math.ceil(ms/TICK))):0;[...r.bar.children].forEach((d,i)=>d.classList.toggle('on',i<n));
  r.why.textContent=why||'';r.again.hidden=s!=='bad';
}
function draw(){
  rows=SOURCES.map(o=>{
    const r={o,s:'idle',dot:h('i'),word:h('b'),time:h('span',{className:'so-ms'}),bar:h('span',{className:'so-bar'},Array.from({length:MAXT},()=>h('i'))),why:h('p',{className:'so-why'}),again:btn('Try again',()=>one(r).then(sum),'so-again')};
    r.bar.ariaHidden='true';r.again.ariaLabel='Try '+o.name+' again';
    r.el=h('li',{className:'so-row'},h('div',{className:'so-what'},h('strong',{textContent:o.name}),h('p',{textContent:o.gives||''}),h('p',{className:'so-key',textContent:(o.key?'Needs a key: ':'No key needed')+(o.via?(o.key?'':', asked through our server'):'')}),r.why),h('div',{className:'so-res'},r.word,r.time,r.bar,r.again));
    if(o.key)r.el.querySelector('.so-key').append(h('code',{textContent:o.key}),o.via?', asked through our server':'');
    set(r,'idle');return r;
  });
  const by=new Map();for(const r of rows){const g=r.o.group||'More tools';if(!by.has(g))by.set(g,[]);by.get(g).push(r)}
  dots.replaceChildren(...rows.map(r=>r.dot));
  list.replaceChildren(...[...by].map(([g,l])=>h('section',{className:'so-group'},h('h2',{textContent:g}),h('ul',{},l.map(r=>r.el)))));
  at=null;sum();
}
function sum(){
  const n=s=>rows.filter(r=>r.s===s).length,up=n('ok')+n('slow'),done=up+n('bad')+n('off');
  if(!at&&!busy&&!done){big.textContent=rows.length+' sources';sub.textContent='Tap Check now to send each one a small test question. Nothing you have looked up is sent.';return}
  if(busy){big.textContent=done+' of '+rows.length;sub.textContent='Asking each source for a small test answer.';return}
  big.textContent=up+' of '+rows.length+' answered';
  const bits=[n('slow')&&many(n('slow'),'is slow','are slow'),n('bad')&&n('bad')+' did not answer',n('off')&&many(n('off'),'has no key yet','have no key yet')].filter(Boolean);
  sub.textContent=(bits.length?bits.join(', ')+'. ':'Everything is up. ')+(at?'Checked at '+at.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+'.':'');
}
const reason=e=>{
  const m=String(e?.errors?.[0]?.message||e?.message||'');
  if(e?.name==='TimeoutError'||m==='slow'||/timed? ?out/i.test(m))return'It took too long.';
  if(m==='429')return'It has had too many questions from here. Give it a few minutes.';
  if(/^\d{3}$/.test(m))return'It sent back an error ('+m+').';
  if(m==='empty')return'It replied, but without the usual answer.';
  if(m==='picture')return'None of the cameras tried sent a picture.';
  if(m==='source')return'Our server asked, and it did not reply.';
  return'No connection. An ad blocker or a work or school network can also cause this.';
};
async function one(r){
  set(r,'wait');const t=performance.now();
  try{const v=await r.o.test();if(v==='off')return set(r,'off',null,'Results from it are left out until the key is added in the Cloudflare project settings.');const ms=typeof v==='number'?v:performance.now()-t;set(r,ms>=SLOW?'slow':'ok',ms)}
  catch(e){set(r,'bad',performance.now()-t,reason(e))}
}
async function checkAll(){
  if(busy)return;busy=true;run.disabled=true;run.textContent='Checking';toolBusy('sources',1);rows.forEach(r=>set(r,'idle'));sum();
  /* eight at a time: all at once would make each other look slow */
  const q=[...rows];try{await Promise.all(Array.from({length:8},async()=>{let r;while(r=q.shift()){await one(r);sum()}}))}
  finally{busy=false;at=new Date();run.disabled=false;run.textContent='Check again';toolBusy('sources',0);sum()}
}
sin.append(h('div',{className:'so-top'},h('div',{},big,sub),run,dots),list,
  h('p',{className:'dim so-foot',textContent:'Each dot beside a time is a quarter of a second. Ten dots or more counts as slow. Sources asked through our server may be answered from a copy it made a little earlier. Keys are kept on that server and never sent to this page.'}));
const srcShow=V.sources.show;V.sources.show=()=>{srcShow?.();if(!busy&&rows.length!==SOURCES.length)draw()};
