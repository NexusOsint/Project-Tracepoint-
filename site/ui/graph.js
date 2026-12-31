/* Trace graph: controls around the canvas, the empty page, saving a picture, keyboard. Drawing is in app.js, layouts in more.js. */
const gel=V.graph.el,bar0=bar;
const saveName=()=>'tracepoint-'+(roots()[0]?.label||'graph').replace(/[^a-z0-9.-]+/gi,'-').slice(0,60);

function savePicture(){
  const a=shown();if(!a.length)return toast('Trace something first');
  /* everything on the graph at full size, not just the part on screen */
  const b=bounds(a,1),m=60,foot=46,w=b[2]-b[0]+m*2,H=b[3]-b[1]+m*2+foot,r=Math.min(2,8000/w,8000/H,Math.sqrt(3.2e7/(w*H))),c=h('canvas',{width:Math.round(w*r),height:Math.round(H*r)}),x=c.getContext('2d'),G0=G,gx0=gx;
  x.scale(r,r);x.fillStyle='#060607';x.fillRect(0,0,w,H);
  try{gx=x;G={x:m-b[0],y:m-b[1],k:1,tx:0,ty:0,tk:1};for(const n of a){n.kx=n.x;n.ky=n.y;n.x=n.tx;n.y=n.ty}paintGraph(w,H,performance.now()+9999,1,true)}
  finally{gx=gx0;G=G0;for(const n of a){n.x=n.kx;n.y=n.ky;delete n.kx;delete n.ky}dirty=true}
  x.fillStyle='#a3a3aa';x.font='400 14px '+FF;x.textAlign='left';x.fillText(`Tracepoint by Overfell. ${rows().length} found, ${new Date().toLocaleDateString()}`,m,H-28);
  c.toBlob(f=>{if(!f)return toast('This browser could not make the picture');save(f,saveName()+'.png');toast('Picture saved')},'image/png');
}
const saveSheet=()=>{save(new Blob([[['Kind','Value','How it is linked','Found from','Details'],...rows().map(n=>[NAME[n.type],n.label,n.rel||'start',upx(n)?.label||'',Object.entries(n.info).map(e=>e.join(': ')).join('; ')])].map(r=>r.map(csv).join(',')).join('\n')],{type:'text/csv'}),saveName()+'.csv');toast('Spreadsheet saved')};
const saveFile=()=>{save(new Blob([JSON.stringify({n:[...N.values()].map(({busy,a,la,ok,bx,rk,lq,sb,grip,...n})=>n),x:X})],{type:'application/json'}),saveName()+'.json');toast('Graph file saved')};

const menu=h('div',{className:'tg-menu',hidden:true});
const opt=(s,d,f)=>h('button',{type:'button',onclick(){shut();f()}},h('b',{textContent:s}),h('small',{textContent:d}));
menu.append(opt('Picture','PNG of the whole graph',savePicture),opt('Spreadsheet','CSV with one row per find',saveSheet),opt('Graph file','Open it again later from Results',saveFile),opt('Save as a case','Opens Cases, where you name it and add notes',()=>go('cases')),opt('See it as a list','Every find, grouped by kind',()=>go('results')));
let exp;const shut=()=>{menu.hidden=true;exp?.setAttribute('aria-expanded',false)};
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!exp.contains(e.target))shut()});
bar=function(){
  bar0();exp=btn('Export',()=>{const on=menu.hidden;shut();if(!on)return;const r=exp.getBoundingClientRect(),v=gel.getBoundingClientRect();menu.hidden=false;menu.style.left=Math.max(10,Math.min(r.left-v.left,v.width-menu.offsetWidth-10))+'px';menu.style.top=r.bottom-v.top+8+'px';exp.setAttribute('aria-expanded',true);menu.firstChild.focus({preventScroll:true})});
  exp.setAttribute('aria-haspopup','true');exp.setAttribute('aria-expanded',false);
  const clr=btn('Clear',()=>{if(scans)return toast('Wait for the search to finish');if(clr.textContent==='Clear'){clr.textContent='Tap again to clear';setTimeout(()=>clr.textContent='Clear',3000);return}wipe();off.clear();gin.value='';stat()});
  tb.append(exp,clr);
};
const tidy=()=>{auto=true;for(const n of N.values())delete n.pin;layout()};
const zoomBy=f=>{const m=room(),x=(m.l+m.W-m.r)/2,y=(m.t+m.H-m.b)/2,k=Math.min(3,Math.max(.06,G.tk*f));f=k/G.tk;auto=false;G.tx=x-(x-G.tx)*f;G.ty=y-(y-G.ty)*f;G.tk=k;dirty=true};
const zoom=h('div',{className:'tg-zoom'},ib('plus','Zoom in',()=>zoomBy(1.4)),ib('minus','Zoom out',()=>zoomBy(1/1.4)),ib('fit','Tidy up and fit everything',tidy));

/* ---------- nothing traced yet ---------- */
const eg=[['domain','nasa.gov','A government site'],['domain','wikipedia.org','A site run by a charity'],['ip','1.1.1.1','A public DNS server'],['company','Toyota','Company, owners and brands']];
const empty=h('div',{className:'tg-empty'});
const drawEmpty=()=>{
  const old=store.get('recent',[]).filter(v=>!eg.some(e=>e[1]===v)).slice(0,3);
  empty.replaceChildren(h('h1',{textContent:'Trace graph'}),h('p',{textContent:'Start with a site, a server or a company. The graph finds what it is linked to, and each find can be traced further.'}),
    h('div',{className:'tg-egs'},eg.map(([t,v,s])=>h('button',{type:'button',onclick(){gin.value=v;trace(v)}},discEl(t,38),h('span',{},v,h('small',{textContent:s}))))),
    old.length>0?h('div',{className:'tg-old'},h('span',{textContent:'Traced before'}),...old.map(v=>btn(v,()=>{gin.value=v;trace(v)}))):'');
};
/* once something is traced, the words explain the shapes */
const key=h('details',{className:'tg-key'},h('summary',{textContent:'What the shapes mean'}),h('p',{textContent:'Round is a name or a place. Square is a server. Six-sided is a company, network, person or breach. A dotted line is a second link to something already found.'}));
const base=h('div',{className:'tg-base'},h('div',{className:'tg-info'},gf,key),leg);
gf.setAttribute('role','status');
/* the title for screen readers while the empty page's own title is hidden, and what the arrow keys land on */
const picked=h('p',{className:'vh'});picked.setAttribute('role','status');
gel.prepend(h('div',{className:'tg-top'},gform,tb));gel.prepend(gc);gel.prepend(h('h1',{className:'vh tg-h1',textContent:'Trace graph'}));gel.append(picked);gel.append(empty,base,zoom,menu);
const show1=V.graph.show;V.graph.show=()=>{drawEmpty();show1()};
const wipe0=wipe;wipe=function(){wipe0();drawEmpty()};
V.graph.hide=shut;

/* ---------- keyboard ---------- */
gc.setAttribute('role','application');gc.setAttribute('aria-label','Trace graph. Arrow keys move between finds, Enter traces the picked one, plus and minus zoom, 0 fits everything.');
gel.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(!menu.hidden){shut();exp.focus()}else if(gs.classList.contains('on')){sel=null;showNode();gc.focus()}return}
  if(e.target!==gc||e.ctrlKey||e.metaKey||e.altKey)return;
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d){
    e.preventDefault();const a=shown().filter(n=>n.type!=='group');if(!a.length)return;let best=null,bs=1e9;
    if(sel)for(const n of a){const x=n.tx-sel.tx,y=n.ty-sel.ty,f=x*d[0]+y*d[1],o=Math.abs(x*d[1])+Math.abs(y*d[0]);if(n!==sel&&f>4&&f+o*2<bs){bs=f+o*2;best=n}}else best=a[0];
    if(best){picked.textContent=[best.label,NAME[best.type],best.rel].filter(Boolean).join(', ');sel=best;flowTill=performance.now()+2600;showNode();gs.scrollTop=0;bring(best)}
  }else if(e.key==='Enter'&&sel)gs.querySelector('.tg-acts button.pri:not(:disabled)')?.click();
  else if(e.key==='+'||e.key==='=')zoomBy(1.4);else if(e.key==='-')zoomBy(1/1.4);else if(e.key==='0')tidy();
});
addEventListener('tp-mode',()=>{if(cur==='graph'){layout();stat()}});
bar();stat();drawEmpty();
