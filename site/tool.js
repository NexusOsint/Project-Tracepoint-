'use strict';
/* Plug-in point for tool modules, plus the small kit they build pages from.
   Loaded after menu.js and before tools/*.js and look.js. See README.md. */
const TOOLS={};
const toolBusy=(id,on)=>dispatchEvent(new CustomEvent('tp-busy',{detail:[id,!!on]}));   // the page emblem moves while a tool works
function tool(t){
  const{id,name,group='OSINT',about='',ask='',icon:path,verbs,cmd,wide}=t;
  if(V[id]||TOOLS[id])throw Error('Tool id already used: '+id);
  TOOLS[id]=t;if(path)ICON[id]=path;
  const out=h('div',{className:'tool-out'});const said=h('p',{className:'vh'});said.setAttribute('role','status');
  let seq=0,form,inp,go_;
  const paint=(...k)=>out.replaceChildren(...k.flat(9).filter(x=>x!=null&&x!==false));
  /* run() does the lookup, paints the page and returns the short line used by the board and console */
  const run=async v=>{
    v=String(v??'').trim();const me=++seq,live=()=>me===seq;
    if(inp)inp.value=v;if(go_)go_.disabled=!!v;paint(kit.wait('Working'));toolBusy(id,1);
    try{tpRules.stop(v,t.rules);const r=await t.run(v,{paint:(...k)=>live()&&paint(...k),live});if(live())said.textContent=r||'Done';return r||'Done'}
    catch(e){const m=e?.name==='TimeoutError'?'That source took too long. Try again.':e?.say||(e instanceof TypeError||/^\d+$/.test(e?.message)?'That source did not answer. Try again.':e?.message||'That did not work');if(live()){if(e?.rule)t.stopped?.();paint(e?.rule?tpRules.card(e.rule,1):kit.note(m,'bad'));said.textContent=m}throw Error(m)}
    finally{if(live()){toolBusy(id,0);if(go_)go_.disabled=false}}
  };
  if(t.run&&t.form!==false){
    inp=h('input',{type:t.input||'text',placeholder:ask,ariaLabel:ask||name,autocomplete:'off',autocapitalize:'off',spellcheck:false});go_=h('button',{type:'submit',className:'pri',textContent:t.button||'Run'});
    form=h('form',{className:'tool-form',onsubmit:e=>{e.preventDefault();if(inp.value.trim()||t.empty)run(inp.value).catch(()=>{})}},inp,go_);
  }
  const eg=(t.examples||[]).map(x=>btn(x,()=>run(x).catch(()=>{}),'chip'));
  const v=view(id,0,h('h1',{textContent:name}),h('p',{className:'lead',textContent:about}),form,eg.length>0&&h('div',{className:'chips'},h('span',{textContent:'Try'}),...eg),t.build?.({run,paint,out})||null,said,out);
  v.el.classList.add('tool');if(wide)v.el.classList.add('wide');v.show=t.show;v.hide=t.hide;
  let g=MODS.find(g=>g[0]===group);if(!g){g=[group,[]];MODS.splice(MODS.length-1,0,g)}g[1].push([id,name]);
  if(t.run){ACT[id]={ask:ask||name,open:id,run};if(verbs)VERB.unshift([id,verbs]);if(cmd)CMD[cmd]=[about.split('.')[0].toLowerCase(),a=>run(a)]}
  dispatchEvent(new CustomEvent('tp-tool',{detail:id}));   // the shell adds its header, rail and panel entries
  t.open=v=>{go(id);return v==null?undefined:run(v).catch(()=>{})};
  return t;
}
/* open another tool with a value: openTool('dns','example.com') */
const openTool=(id,v)=>TOOLS[id]?TOOLS[id].open(v):go(id);
const kit={
  wait:s=>h('div',{className:'k-wait',textContent:s}),
  note:(s,kind='')=>h('div',{className:'k-note '+kind},typeof s==='string'?h('p',{textContent:s}):s),
  card:(title,...k)=>h('section',{className:'k-card'},title&&h('h2',{textContent:title}),...k),
  grid:(...k)=>h('div',{className:'k-grid'},...k),
  stats:l=>h('div',{className:'k-stats'},l.map(([n,s])=>h('div',{},h('b',{textContent:n}),h('span',{textContent:s})))),
  kv:l=>h('dl',{className:'k-kv'},l.filter(x=>x&&x[1]!=null&&x[1]!=='').flatMap(([k,v])=>[h('dt',{textContent:k}),h('dd',{},v instanceof Node?v:String(v))])),
  table:(cols,rows)=>h('div',{className:'k-scroll'},h('table',{},h('thead',{},h('tr',{},cols.map(c=>h('th',{textContent:c})))),h('tbody',{},rows.map(r=>h('tr',{},r.map(c=>h('td',{},c instanceof Node?c:String(c??'')))))))),
  list:l=>h('div',{className:'k-list'},l),
  tag:(s,kind='')=>h('span',{className:'tag '+(kind==='bad'?'hot':kind),textContent:s}),
  /* s is ok, warn, bad or none; the word is always shown because the site is grayscale */
  check:(s,title,why)=>h('div',{className:'k-check '+s},h('b',{textContent:{ok:'Pass',warn:'Check',bad:'Fail',none:'None'}[s]||s}),h('div',{},h('strong',{textContent:title}),why&&h('p',{textContent:why}))),
  meter:(n,s)=>{const i=h('i');i.style.width=Math.max(0,Math.min(100,n))+'%';return h('div',{className:'k-meter'},h('b',{textContent:Math.round(n)}),h('div',{},i),h('span',{textContent:s}))},
  link:(s,u)=>{const a=h('a',{textContent:s,target:'_blank',rel:'noopener noreferrer'});try{if(/^https?:$/.test(new URL(u).protocol))a.href=u}catch{}return a},
  more:(s,...k)=>h('details',{className:'k-more'},h('summary',{textContent:s}),...k),
  bar:(...k)=>h('div',{className:'k-bar'},...k),
  /* Copy and Download buttons for a result; rows is an array of plain objects */
  exports:(name,rows)=>h('div',{className:'k-bar'},copy(JSON.stringify(rows,null,1)),btn('Download CSV',()=>{const c=[...new Set(rows.flatMap(Object.keys))],q=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return'"'+v.replace(/"/g,'""')+'"'};save(new Blob([[c.map(q),...rows.map(r=>c.map(k=>q(r[k])))].map(r=>r.join(',')).join('\n')],{type:'text/csv'}),name+'.csv')})),
};
