/* Case notebook: local case notes, timeline entries and source register. */
{
const KEY='casebook_v1';
const clean=s=>String(s||'').trim().slice(0,4000);
const read=()=>store.get(KEY,{cases:[],events:[],sources:[]});
const write=d=>{if(!store.set(KEY,d))throw Error('This browser could not save the notebook.');};
const id=()=>`TP-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${Math.random().toString(36).slice(2,7).toUpperCase()}`;
const url=s=>{try{const u=new URL(s);return /^https?:$/.test(u.protocol)?u.href:null}catch{return null}};
const rows=(l,cols)=>kit.table(cols,l);
function render(){
 const d=read();
 const cases=d.cases.map(c=>[c.ref,c.title,c.status,new Date(c.created).toLocaleDateString()]);
 const events=d.events.slice().sort((a,b)=>b.when.localeCompare(a.when)).map(e=>[e.when,e.caseRef,e.kind,e.note]);
 const sources=d.sources.slice().reverse().map(s=>[s.caseRef,s.label,kit.link('Open source',s.url),s.added]);
 return [kit.stats([[d.cases.length,'cases'],[d.events.length,'timeline entries'],[d.sources.length,'sources']]),
  kit.card('Cases',cases.length?rows(cases,['Reference','Title','Status','Created']):kit.note('No cases recorded yet. Create one below.')),
  kit.card('Timeline',events.length?rows(events,['Date','Case','Type','Entry']):kit.note('No timeline entries yet.')),
  kit.card('Source register',sources.length?rows(sources,['Case','Source','Link','Added']):kit.note('No sources registered yet.')),
  kit.card('Export notebook',kit.note('Exports only the records saved in this browser.'),kit.exports('tracepoint-notebook', [...d.cases.map(x=>({record:'case',...x})),...d.events.map(x=>({record:'event',...x})),...d.sources.map(x=>({record:'source',...x}))]))];
}
tool({id:'casebook',name:'Case notebook',group:'Workspace',about:'Create local case references, record dated investigative events and register source URLs. Records stay in this browser.',icon:'M4 5h16v15H4zM8 9h8M8 13h8M8 17h5',form:false,build(){
 const title=h('input',{placeholder:'Case title',maxLength:120,ariaLabel:'Case title'}),ref=h('input',{placeholder:'Case reference (optional)',maxLength:60,ariaLabel:'Case reference'}),status=h('select',{ariaLabel:'Case status'},h('option',{value:'Open',textContent:'Open'}),h('option',{value:'Review',textContent:'In review'}),h('option',{value:'Closed',textContent:'Closed'}));
 const cb=btn('Create case',()=>{const t=clean(title.value);if(!t)return toast('Enter a case title');const d=read(),r=clean(ref.value)||id();if(d.cases.some(x=>x.ref===r))return toast('That case reference already exists');d.cases.push({ref:r,title:t,status:status.value,created:new Date().toISOString()});write(d);title.value='';ref.value='';updateCases();refresh();toast('Case created')},'pri');
 const csel=h('select',{ariaLabel:'Case for entry'},h('option',{value:'',textContent:'Choose a case'}));
 const kind=h('select',{ariaLabel:'Event type'},...['Observation','Source checked','Evidence collected','Analyst note','Review'].map(x=>h('option',{value:x,textContent:x})));
 const when=h('input',{type:'date',ariaLabel:'Event date',value:new Date().toISOString().slice(0,10)}),note=h('textarea',{placeholder:'Describe a documented event or analyst note',maxLength:1500,ariaLabel:'Timeline note'});
 const addEvent=btn('Add timeline entry',()=>{const d=read(),c=csel.value,n=clean(note.value);if(!c||!d.cases.some(x=>x.ref===c))return toast('Choose a case');if(!n)return toast('Enter an entry');d.events.push({caseRef:c,kind:kind.value,when:when.value||new Date().toISOString().slice(0,10),note:n});write(d);note.value='';refresh();toast('Timeline entry saved')},'pri');
 const slabel=h('input',{placeholder:'Source label',maxLength:120,ariaLabel:'Source label'}),surl=h('input',{placeholder:'https://public-source.example/page',maxLength:1500,ariaLabel:'Source URL'});
 const addSource=btn('Register source',()=>{const d=read(),c=csel.value,u=url(surl.value),l=clean(slabel.value);if(!c||!d.cases.some(x=>x.ref===c))return toast('Choose a case');if(!u)return toast('Enter a valid HTTP or HTTPS source URL');d.sources.push({caseRef:c,label:l||new URL(u).hostname,url:u,added:new Date().toISOString().slice(0,10)});write(d);slabel.value='';surl.value='';refresh();toast('Source registered')},'pri');
 const results=h('div');
 const panel=h('div',{className:'k-card'},h('h2',{textContent:'Create a case'}),title,ref,status,cb,h('hr'),h('h2',{textContent:'Add a timeline entry'}),csel,kind,when,note,addEvent,h('hr'),h('h2',{textContent:'Register a source'}),slabel,surl,addSource,results);
 const updateCases=()=>{const d=read(),v=csel.value;csel.replaceChildren(h('option',{value:'',textContent:'Choose a case'}),...d.cases.map(x=>h('option',{value:x.ref,textContent:x.ref+' — '+x.title})));csel.value=v};
 const refresh=()=>results.replaceChildren(...render());updateCases();refresh();return panel;
 }});
}
