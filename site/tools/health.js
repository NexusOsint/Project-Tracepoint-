{
const UTC=d=>new Date(d+'T00:00:00Z'),DAY=864e5;
const day=s=>{s=String(s||'');const m=s.match(/^(\d{4})-?(\d\d)-?(\d\d)/)||(s.match(/^(\d\d)\/(\d\d)\/(\d{4})/)||[]).map((x,i,a)=>i?a[[0,3,1,2][i]]:x);return m&&m[3]?`${m[1]}-${m[2]}-${m[3]}`:''};
const nice=s=>{const d=day(s);return d?UTC(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'date not given'};
const ago=s=>Math.floor((Date.now()-UTC(day(s)))/DAY);
const many=(n,one,more=one+'s')=>`${n.toLocaleString('en')} ${n===1?one:more}`;
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const esc=s=>s.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/’/g,"'").toLowerCase().trim();
const whole=s=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+s+')(?![\\p{L}\\p{N}])','iu');
const cut=(s,n)=>s.length>n?s.slice(0,n).replace(/\s+\S*$/,'')+' ...':s;
const listOf=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);

/* ---------- places: "Shown name=other names WHO or people use" ---------- */
const PLACES=`Afghanistan;Albania;Algeria;Andorra;Angola;Antigua and Barbuda;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahamas;Bahrain;Bangladesh;Barbados;Belarus;Belgium;Belize;Benin;Bhutan;Bolivia;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Bulgaria;Burkina Faso;Burundi;Cabo Verde=cape verde;Cambodia;Cameroon;Canada;Central African Republic;Chad;Chile;China;Colombia;Comoros;DR Congo=democratic republic of the congo,democratic republic of congo,drc;Congo=republic of the congo,congo brazzaville;Costa Rica;Côte d'Ivoire=ivory coast;Croatia;Cuba;Cyprus;Czechia=czech republic;Denmark;Djibouti;Dominican Republic;Dominica;Ecuador;Egypt;El Salvador;Equatorial Guinea;Eritrea;Estonia;Eswatini=swaziland;Ethiopia;Fiji;Finland;France;French Guiana;French Polynesia;Gabon;Gambia;Georgia;Germany;Ghana;Greece;Grenada;Guadeloupe;Guatemala;Guinea-Bissau=guinea bissau;Guinea;Guyana;Haiti;Honduras;Hong Kong;Hungary;Iceland;India;Indonesia;Iran;Iraq;Ireland;Israel;Italy;Jamaica;Japan;Jordan;Kazakhstan;Kenya;Kiribati;Kosovo;Kuwait;Kyrgyzstan;Laos=lao people's democratic republic,lao pdr;Latvia;Lebanon;Lesotho;Liberia;Libya=libyan arab jamahiriya;Lithuania;Luxembourg;Macao=macau;Madagascar;Malawi;Malaysia;Maldives;Mali;Malta;Marshall Islands;Martinique;Mauritania;Mauritius;Mayotte;Mexico;Micronesia;Moldova;Mongolia;Montenegro;Morocco;Mozambique;Myanmar=burma;Namibia;Nauru;Nepal;Netherlands=the netherlands;New Caledonia;New Zealand;Nicaragua;Nigeria;Niger;North Korea=democratic people's republic of korea,dprk;North Macedonia=macedonia;Norway;Oman;Pakistan;Palau;Palestine=occupied palestinian territory,gaza;Panama;Papua New Guinea;Paraguay;Peru;Philippines;Poland;Portugal;Puerto Rico;Qatar;Réunion;Romania;Russia=russian federation;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;São Tomé and Príncipe=sao tome;Saudi Arabia;Senegal;Serbia;Seychelles;Sierra Leone;Singapore;Slovakia;Slovenia;Solomon Islands;Somalia;South Africa;South Korea=republic of korea,korea;South Sudan;Spain;Sri Lanka;Sudan;Suriname;Sweden;Switzerland;Syria=syrian arab republic;Taiwan;Tajikistan;Tanzania;Thailand;Timor-Leste=east timor;Togo;Tonga;Trinidad and Tobago;Tunisia;Türkiye=turkey;Turkmenistan;Uganda;Ukraine;United Arab Emirates=uae;United Kingdom=great britain,uk,england,scotland,wales,northern ireland;United States=united states of america,usa,us,america;Uruguay;Uzbekistan;Vanuatu;Venezuela;Viet Nam=vietnam;Yemen;Zambia;Zimbabwe`
  .split(';').map(x=>{const[n,a]=x.split('=');return{n,all:[n.toLowerCase(),...(a?a.split(','):[])]}});
const ALIAS=new Map(PLACES.flatMap(p=>p.all.map(a=>[fold(a),p])));ALIAS.set('dr congo',ALIAS.get('drc'));
/* Names that hold a country's name but are not about it */
const NOT=['sudan virus','sudan ebolavirus','crimean-congo','crimean congo','region of the americas','west nile'];
const SHY=new Set(['us','america','korea']);   // too short or too wide to look for inside a title
const PLACE_RE=new RegExp('(?<![\\p{L}\\p{N}])('+[...NOT,...[...ALIAS.keys()].filter(a=>!SHY.has(a)||a==='korea')].sort((a,b)=>b.length-a.length).map(esc).join('|')+')(?![\\p{L}\\p{N}])','gu');
const placesIn=t=>[...new Set([...fold(t).matchAll(PLACE_RE)].map(m=>ALIAS.get(m[1])?.n).filter(Boolean))];
const placeAsk=p=>{const t=p.all.filter(a=>!SHY.has(a)||a==='korea').flatMap(a=>a.includes("'")?[a,a.replace(/'/g,'’')]:[a]).slice(0,8);
  const x=[...NOT,...PLACES.filter(o=>o!==p).flatMap(o=>o.all)].filter(o=>t.some(a=>o!==a&&whole(esc(a)).test(o))).slice(0,8);return{t,x}};

/* ---------- diseases: shown name, pattern in a title, words sent to WHO ---------- */
const ILL=[
  ['Ebola','ebola|ebolavirus|sudan virus disease|bundibugyo','ebola|sudan virus disease|bundibugyo'],['Marburg','marburg','marburg'],['Cholera','cholera','cholera'],['Mpox','mpox|monkeypox','mpox|monkeypox'],
  ['MERS','mers|mers-cov|middle east respiratory syndrome(?: coronavirus)?','mers|mers-cov|middle east respiratory syndrome'],['SARS','sars(?!-cov)|severe acute respiratory syndrome','sars|severe acute respiratory syndrome'],
  ['COVID-19','covid|covid-19|coronavirus disease|sars-cov-2|novel coronavirus|2019-ncov','covid-19|sars-cov-2|novel coronavirus'],
  ['Bird flu','bird flu|avian influenza|avian flu|h5n1|h5n5|h5n6|h5|h7n9|h9n2|a\\(h\\d+n\\d+\\)|influenza a\\(h5n1\\)','avian influenza|influenza a(h5n1)|h5n1|h7n9|h9n2'],['Flu','flu|influenza|h1n1|h3n2|seasonal influenza|swine flu','influenza|h1n1'],
  ['Polio','polio|poliovirus|poliomyelitis','polio|poliovirus|poliomyelitis'],['Measles','measles','measles'],['Rubella','rubella','rubella'],['Dengue','dengue','dengue'],['Zika','zika','zika'],['Chikungunya','chikungunya','chikungunya'],['Oropouche','oropouche','oropouche'],
  ['Yellow fever','yellow fever','yellow fever'],['Lassa fever','lassa|lassa fever','lassa'],['Rift Valley fever','rift valley fever','rift valley fever'],['Crimean-Congo fever','crimean[- ]congo h?a?emorrhagic fever|cchf|crimean[- ]congo','crimean-congo|crimean congo'],['Nipah','nipah|nipah virus','nipah'],['Hendra','hendra','hendra'],['Hantavirus','hantavirus|hanta','hantavirus'],['West Nile','west nile|west nile virus|west nile fever','west nile'],
  ['Plague','plague','plague'],['Meningitis','meningitis|meningococcal(?: disease)?','meningitis|meningococcal'],['Malaria','malaria','malaria'],['Diphtheria','diphtheria','diphtheria'],['Whooping cough','pertussis|whooping cough','pertussis|whooping cough'],['Anthrax','anthrax','anthrax'],['Rabies','rabies','rabies'],['Botulism','botulism','botulism'],['Typhoid','typhoid|typhoid fever','typhoid'],['Tularaemia','tularemia|tularaemia','tularemia|tularaemia'],['Leptospirosis','leptospirosis','leptospirosis'],['Legionnaires\' disease','legionnaires?\'? disease|legionella|legionellosis','legionnaires|legionella|legionellosis'],
  ['Hepatitis','hepatitis(?: [a-e])?','hepatitis'],['E. coli','e\\.? ?coli|escherichia coli|ehec','e. coli|escherichia coli|ehec'],['Salmonella','salmonella|salmonellosis','salmonella|salmonellosis'],['Listeria','listeria|listeriosis','listeria|listeriosis'],['Shigella','shigella|shigellosis','shigella|shigellosis'],['Scarlet fever','scarlet fever|streptococcal|group a streptococc\\w+','scarlet fever|group a streptococcal'],['Q fever','q fever','q fever'],['HIV','hiv|aids','hiv'],['Tuberculosis','tuberculosis|tb','tuberculosis'],['Japanese encephalitis','japanese encephalitis','japanese encephalitis'],['Equine encephalitis','(?:western |eastern |venezuelan )?equine encephalitis','equine encephalitis'],['Enterovirus','enterovirus|enterovirus-echovirus|hand, foot and mouth disease','enterovirus|hand, foot and mouth'],['Guillain-Barré syndrome','guillain[- ]barre(?: syndrome)?','guillain-barré|guillain-barre'],['Microcephaly','microcephaly','microcephaly'],['Undiagnosed illness','undiagnosed|unknown (?:cause|disease|illness)|undetermined|unexplained','undiagnosed|undetermined|unknown disease|unexplained'],
].map(([n,re,t])=>({n,re:whole(re),only:new RegExp('^(?:'+re+')(?: (?:virus|disease|infection|fever|outbreak|cases?)){0,2}$','iu'),t:t.split('|')}));
const illIn=t=>{const f=fold(t),l=ILL.filter(i=>i.re.test(f)).map(i=>i.n);return l.includes('Bird flu')?l.filter(x=>x!=='Flu'):l};
/* Names used outside the US, and what the US sources call the same medicine */
const USA={paracetamol:'acetaminophen',salbutamol:'albuterol',adrenaline:'epinephrine',noradrenaline:'norepinephrine',pethidine:'meperidine',glibenclamide:'glyburide',ciclosporin:'cyclosporine',rifampicin:'rifampin',aciclovir:'acyclovir',lignocaine:'lidocaine',frusemide:'furosemide',amoxycillin:'amoxicillin',levosalbutamol:'levalbuterol',isoprenaline:'isoproterenol'};
const PLAIN={dyspnoea:'shortness of breath',pyrexia:'fever',pruritus:'itching',arthralgia:'joint pain',myalgia:'muscle pain',asthenia:'weakness',somnolence:'sleepiness',alopecia:'hair loss',nasopharyngitis:'common cold',paraesthesia:'pins and needles',hypotension:'low blood pressure',hypertension:'high blood pressure',hypoglycaemia:'low blood sugar',hyperglycaemia:'high blood sugar',dyspepsia:'indigestion',erythema:'red skin',urticaria:'hives',syncope:'fainting',epistaxis:'nosebleed',malaise:'feeling unwell',tachycardia:'fast heartbeat',hyperhidrosis:'heavy sweating','oedema peripheral':'swollen limbs','cerebrovascular accident':'stroke','myocardial infarction':'heart attack','decreased appetite':'less hunger','gait disturbance':'trouble walking','lactic acidosis':'acid build-up in the blood',thrombocytopenia:'low platelets',neutropenia:'low white cells',anaemia:'low red cells',vertigo:'spinning feeling'};
/* Entries in the FDA counts that describe how the drug was used or the outcome, not a symptom */
const USE=/OFF LABEL|INEFFECTIVE|DOSE|DOSAGE|PRODUCT|DEVICE|ERROR|MISUSE|INTENTIONAL|NO ADVERSE|DRUG INTERACTION|EXPOSURE|TREATMENT FAILURE|INAPPROPRIATE|INCORRECT|WRONG|THERAPY|THERAPEUTIC|TOXICITY TO VARIOUS|OVERDOSE|DRUG ABUSE|DRUG DEPENDENCE|HOSPITALI[SZ]ATION|COMPLETED SUICIDE|UNEVALUABLE|DISEASE PROGRESSION|CONDITION AGGRAVATED|EXPIRED|^DEATH$|DRUG LEVEL|SURGERY|MATERNAL/;
const reaction=s=>{const l=s.toLowerCase().replace(/covid-19/,'COVID-19'),p=PLAIN[l];return p?`${cap(p)} (${l})`:cap(l)};

/* ---------- asking the sources ---------- */
const seen=new Map(),KEEP=9e5;let fdaWait=0,fdaNo=0;
const once=(k,f)=>{const c=seen.get(k);if(c&&Date.now()-c.t<KEEP)return c.p;const p=f();seen.set(k,{t:Date.now(),p});p.catch(()=>seen.delete(k));return p};
/* The FDA allows this from any page. 404 with NOT_FOUND is its way of saying "nothing matches". */
const fda=(path,q)=>{const u=`https://api.fda.gov/${path}.json?`+Object.entries(q).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');return once(u,async()=>{
  if(Date.now()<fdaWait)throw Error('limit');
  const r=await fetch(u,{signal:AbortSignal.timeout(8000),credentials:'omit',referrerPolicy:'no-referrer'});
  /* The FDA does not let a page read how long to wait, so each refusal after a wait makes the next wait longer: 1, 5, then 30 minutes. */
  if(r.status===429){if(Date.now()>=fdaWait)fdaWait=Date.now()+[6e4,3e5,18e5][Math.min(2,fdaNo++)];throw Error('limit')}
  const j=await r.json().catch(()=>null);
  if(r.status===404&&j?.error?.code==='NOT_FOUND')return{results:[],total:0};
  if(!r.ok||!Array.isArray(j?.results))throw Error('down');
  fdaNo=0;return{results:j.results,total:j.meta?.results?.total??j.results.length,updated:day(j.meta?.last_updated)}})};
const who=(t=[],x=[])=>{const u='/api/t/health_who?'+new URLSearchParams({t:t.join('|'),...(x.length?{x:x.join('|')}:{})});return once(u,()=>getJSON(u))};
const settle=async p=>{try{return{ok:true,v:await p}}catch(e){return{ok:false,why:e?.message==='limit'?'The FDA allows a set number of free questions per minute and per day from each internet connection, and has refused more from yours for now. Try again in a few minutes, or tomorrow.':e?.name==='TimeoutError'?'It took too long to answer.':'It did not answer.'}}};
const quote=s=>'"'+s.replace(/["\\]/g,' ').trim()+'"';
const either=(fields,words)=>'('+fields.flatMap(f=>words.map(w=>f+':'+quote(w))).join(' ')+')';
const KINDS={drug:'Medicine',food:'Food',device:'Device'};
const CLASS={'Class I':['Class 1, most serious','a reasonable chance of serious harm or death'],'Class II':['Class 2','may cause harm that passes or can be treated, or the chance of serious harm is remote'],'Class III':['Class 3, least serious','not likely to cause harm'],'':['Not yet classed','the FDA has not set a class yet']};
const classOf=s=>CLASS[s]?s:'';
/* The FDA says it does not update a recall's status after publishing it (open.fda.gov/apis/food/enforcement), so age decides what is shown first */
const PHASE={Ongoing:'Marked ongoing when last published',Completed:'Finished: the firm has collected the product',Terminated:'Ended by the FDA'},NEW=365,fresh=r=>!!r.date&&ago(r.date)<=NEW;
const tel=s=>String(s||'').replace(/(?:\+?1[-. ])?(?:\(\d{3}\) ?|\b\d{3}[-. ])\d{3}[-. ]\d{4}\b/g,'(phone left out)');
/* One recall often covers dozens of pack sizes, so rows with the same FDA event number and class are joined */
const tidyRecalls=(kind,l)=>{const m=new Map();for(const r of l){const id=[kind,r.event_id||r.recall_number||r.product_description,classOf(r.classification),r.status].join('|');let e=m.get(id);
  if(!e)m.set(id,e={kind,id:r.event_id||'',cls:classOf(r.classification),open:r.status==='Ongoing',status:r.status||'',firm:r.recalling_firm||'Firm not named',why:tel(r.reason_for_recall)||'Reason not given',area:r.distribution_pattern||'',start:day(r.recall_initiation_date),date:day(r.report_date),items:[]});
  e.items.push({what:tel(r.product_description)||'Product not described',no:r.recall_number||'',lots:r.code_info||'',count:r.product_quantity||''})}return[...m.values()]};
const recalls=async search=>Object.fromEntries(await Promise.all(Object.keys(KINDS).map(async k=>[k,await settle(fda(k+'/enforcement',{search,sort:'report_date:desc',limit:100}).then(async d=>{
  /* More than 100 matches: fetch the most serious class by itself, so none of those are missed */
  if(d.total<=d.results.length||/Class I"/.test(search))return{...d,rows:tidyRecalls(k,d.results),all1:d.total<=d.results.length};
  const one=await fda(k+'/enforcement',{search:'classification:"Class I" AND '+search,sort:'report_date:desc',limit:100}),have=new Set(d.results.map(r=>r.recall_number));
  return{...d,rows:tidyRecalls(k,[...d.results,...one.results.filter(r=>!have.has(r.recall_number))]),all1:one.total<=one.results.length,more1:true}}))])));

/* The label to show: the plain single-ingredient medicine if there is one, else the most common match */
async function labelFor(words){
  const f=either(['openfda.generic_name','openfda.brand_name'],words),names=(await fda('drug/label',{search:f,count:'openfda.generic_name.exact'})).results.map(r=>r.term);
  if(!names.length)return null;
  const lone=names.filter(n=>!/,|\band\b|;|\/|\+/i.test(n)),hit=lone.filter(n=>words.some(w=>fold(n).startsWith(fold(w)))),generic=hit.length>0,name=hit[0]||lone[0]||names[0];
  const search=`openfda.generic_name.exact:${quote(name)}`+(generic?'':' AND '+either(['openfda.brand_name'],words));
  const d=await fda('drug/label',{search,sort:'effective_time:desc',limit:1}),r=d.results[0];if(!r)return null;
  const text=k=>Array.isArray(r[k])?r[k].join('\n').replace(/[ \t]+/g,' ').trim():'';
  const o=r.openfda||{},parts=[['Full boxed warning','boxed_warning'],['Do not use','do_not_use'],['Who should not take it','contraindications'],['Warnings','warnings_and_cautions'],['Warnings','warnings'],['Ask a doctor first','ask_doctor'],['Ask a doctor or pharmacist first','ask_doctor_or_pharmacist'],['Stop and ask a doctor if','stop_use'],['Pregnancy or breast-feeding','pregnancy_or_breast_feeding'],['Mixing with other medicines','drug_interactions'],['Too much','overdosage']].map(([t,k])=>[t,text(k),k]).filter(x=>x[1]).filter((x,i,a)=>x[2]!=='warnings'||!a.some(y=>y[2]==='warnings_and_cautions'));
  return{name,generic,updated:d.updated,brand:(o.brand_name||[])[0]||'',maker:(o.manufacturer_name||[])[0]||'',otc:/OTC/.test((o.product_type||[]).join()),date:day(r.effective_time),use:text('indications_and_usage')||text('purpose'),parts,boxed:text('boxed_warning'),set:/^[\w-]{36}$/.test(r.set_id||'')?r.set_id:'',others:names.filter(n=>n!==name).slice(0,12)};
}
async function sideEffects(words){
  const search=either(['patient.drug.openfda.generic_name','patient.drug.openfda.brand_name','patient.drug.medicinalproduct'],words);
  const[a,b]=await Promise.all([fda('drug/event',{search,count:'patient.reaction.reactionmeddrapt.exact'}),fda('drug/event',{search,count:'serious'})]);
  const n=k=>b.results.find(r=>String(r.term)===k)?.count||0;
  return{updated:a.updated,total:n('1')+n('2'),serious:n('1'),rows:a.results.filter(r=>r.term&&!USE.test(r.term)),died:a.results.find(r=>r.term==='DEATH')?.count||0};
}
async function deviceReports(words){
  const search=either(['device.generic_name','device.brand_name'],words);
  const[a,b]=await Promise.all([fda('device/event',{search,count:'event_type.exact'}),fda('device/event',{search,count:'product_problems.exact'})]);
  return{updated:a.updated,types:a.results.filter(r=>['Malfunction','Injury','Death'].includes(r.term)),rows:b.results.filter(r=>r.term&&!/adverse event without|insufficient information|unknown|no apparent|appropriate term/i.test(r.term)).slice(0,20)};
}

/* ---------- drawing ---------- */
const p=(s,c='')=>h('p',{textContent:s,className:c});
const tap=(t,u)=>h('div',{className:'health-src'},kit.link(t,u));
const line=(word,strong,title,why)=>{const e=kit.check(word,title,why);e.className='k-check health-l '+(strong?'bad':'none');return e};
/* First few rows, the rest folded and built only when opened */
const few=(rows,n,make)=>{const box=h('div',{},rows.slice(0,n).map(x=>make(x)));if(rows.length>n){const d=kit.more(`Show ${many(rows.length-n,'more','more')}`);d.addEventListener('toggle',()=>{if(d.open&&d.childElementCount<2)d.append(...rows.slice(n,n+300).map(x=>make(x)))});box.append(d)}return box};
const choose=(label,opts,f)=>{const s=h('select',{ariaLabel:label,onchange:()=>f(s.value)},opts.map(([v,t])=>h('option',{value:v,textContent:t})));return s};
const down=(name,why)=>kit.note(`Could not check ${name}. ${why} This does not mean there is nothing.`,'bad');
const whoLink=r=>'https://www.who.int/emergencies/disease-outbreak-news/item/'+encodeURIComponent(r.id);
const title=t=>t.replace(/\s*[-–—]\s*(?=[A-Z][^-]*$)/,', ').replace(/^\d{4}\s*[-–]\s*/,'');

const outbreakRow=r=>h('div',{className:'health-r'},h('strong',{textContent:title(r.title)}),p(nice(r.date)+(ago(r.date)<=90?`, ${ago(r.date)<1?'today':many(ago(r.date),'day')+' ago'}`:'')+(r.by==='text'?'. Named in the report, not in its title.':''),'dim'),(r.ills.length>0||r.places.length>0)&&p([r.ills.length>0&&'Illness: '+r.ills.join(', '),r.places.length>0&&'Place: '+r.places.join(', ')].filter(Boolean).join('. ')+'.'),kit.link('Read the WHO report',whoLink(r)));

function timeline(rows,by,months){
  const now=new Date(),cols=months?Array.from({length:12},(_,i)=>{const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-11+i,1));return[d.toISOString().slice(0,7),d.toLocaleDateString('en-GB',{month:'narrow',timeZone:'UTC'}),d.toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})]})
    :[['old','<'+String(now.getUTCFullYear()-7).slice(2),'Before '+(now.getUTCFullYear()-7)],...Array.from({length:8},(_,i)=>{const y=String(now.getUTCFullYear()-7+i);return[y,"'"+y.slice(2),y]})];
  const m=new Map();for(const r of rows){const k=months?r.date.slice(0,7):r.date.slice(0,4)<cols[1][0]?'old':r.date.slice(0,4);if(!cols.some(c=>c[0]===k))continue;const names=by==='place'?r.places:r.ills;for(const n of names.length?names:[by==='place'?'Several or not named':'Other']){const o=m.get(n)||m.set(n,{n:0,last:''}).get(n);o[k]=(o[k]||0)+1;o.n++;if(r.date>o.last)o.last=r.date}}
  const l=[...m].sort((a,b)=>(a[0]==='Several or not named'||a[0]==='Other')-(b[0]==='Several or not named'||b[0]==='Other')||b[1].last.localeCompare(a[1].last)||b[1].n-a[1].n);if(!l.length)return null;
  const draw=l=>h('table',{className:'health-tl'},h('thead',{},h('tr',{},h('th',{textContent:by==='place'?'Place':'Illness'}),cols.map(c=>h('th',{textContent:c[1],title:c[2],ariaLabel:c[2]})))),h('tbody',{},l.map(([n,o])=>{const t=h('th',{textContent:n});t.scope='row';return h('tr',{},t,cols.map(c=>h('td',{},o[c[0]]?h('i',{textContent:o[c[0]],className:o[c[0]]>4?'n3':o[c[0]]>1?'n2':'n1'}):null)))})));
  return h('div',{},p(`Number of WHO reports per ${months?'month, last 12 months':'year'}. One outbreak can have many reports.`,'dim'),draw(l.slice(0,8)),l.length>8&&kit.more(`Show ${l.length-8} more`,draw(l.slice(8,60))));
}
function outbreaks(d,{by,months,named}){
  const box=h('div'),sel={place:'',ill:'',year:''},uniq=f=>[...new Set(d.rows.flatMap(f))].sort((a,b)=>a.localeCompare(b));
  const draw=()=>{const l=d.rows.filter(r=>(!sel.place||r.places.includes(sel.place))&&(!sel.ill||r.ills.includes(sel.ill))&&(!sel.year||r.date.startsWith(sel.year)));box.replaceChildren(l.length?few(l,4,outbreakRow):p('No report fits these filters.','dim'))};
  const f=(k,all,l)=>l.length>1&&choose(all,[['',all],...l.map(x=>[x,x])],v=>{sel[k]=v;draw()});draw();
  return kit.card('Outbreak reports',timeline(d.rows,by,months),h('div',{className:'health-f'},f('place','All places',uniq(r=>r.places)),f('ill','All illnesses',uniq(r=>r.ills)),f('year','All years',uniq(r=>[r.date.slice(0,4)]).reverse())),box,
    p('Titles and dates only. Case numbers, risk level and advice are in the WHO report behind each link. Illness and place are read from the title.'+(d.cut?' Some older reports are not listed.':'')+(named?' '+named:''),'dim'),
    kit.exports('outbreak-reports',d.rows.map(r=>({date:r.date,title:r.title,places:r.places.join('; '),illness:r.ills.join('; '),link:whoLink(r)}))));
}
const recallRow=r=>h('div',{className:'health-r'},kit.tag(CLASS[r.cls][0],r.cls==='Class I'?'bad':''),kit.tag(KINDS[r.kind]),h('div',{},h('strong',{textContent:cut(r.items[0].what,170)})),r.items.length>1&&p(`And ${many(r.items.length-1,'more product')} in the same recall.`,'dim'),p('Why: '+cut(r.why,320)),
  p(`${r.firm.replace(/\.$/,'')}. Started ${nice(r.start)}, published by the FDA ${nice(r.date)}. ${PHASE[r.status]||'Status not given'}.`,'dim'),
  kit.more('Lots, where sold and recall number',kit.kv([['Sold in',cut(r.area,500)],['Recall number',r.items.map(i=>i.no).filter(Boolean).slice(0,12).join(', ')],['FDA event',r.id]]),...r.items.slice(0,12).map(i=>h('div',{className:'health-r'},p(cut(i.what,500)),p([i.count&&'Amount: '+i.count,i.lots&&'Lots: '+cut(i.lots,700)].filter(Boolean).join('. '),'dim'))),r.items.length>12&&p(`${r.items.length-12} more products are in the FDA record.`,'dim'),
    r.kind==='device'&&/^\d+$/.test(r.id)?kit.link('FDA page for this recall','https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfres/res.cfm?event='+r.id):kit.link('Look up the recall number at the FDA','https://www.accessdata.fda.gov/scripts/ires/')));
const RANK=['Class I','Class II','','Class III'];
const gather=R=>Object.values(R).flatMap(x=>x.ok?x.v.rows:[]).sort((a,b)=>RANK.indexOf(a.cls)-RANK.indexOf(b.cls)||b.date.localeCompare(a.date));
/* a fold whose rows are built when it is opened */
const fold2=(t,make)=>{const d=kit.more(t);d.addEventListener('toggle',()=>{if(d.open&&d.childElementCount<2)d.append(...make())});return d};
function recallCard(R,head){
  const all=gather(R);const box=h('div'),sel={kind:'',cls:'',q:''},bad=Object.entries(R).filter(x=>!x[1].ok),over=Object.entries(R).filter(x=>x[1].ok&&x[1].v.total>x[1].v.results.length),out=h('div');
  const draw=()=>{const l=all.filter(r=>(!sel.kind||r.kind===sel.kind)&&(!sel.cls||r.cls===sel.cls)&&(!sel.q||fold([r.firm,r.why,r.area,...r.items.map(i=>i.what+' '+i.lots)].join(' ')).includes(fold(sel.q))));
    const a=l.filter(fresh),old=l.filter(r=>!fresh(r));
    box.replaceChildren(...[a.length?few(a,4,recallRow):p(!l.length&&all.length?'No recall fits these filters.':'No recall published in the last 12 months matches.','dim'),old.length>0&&fold2(`Older than 12 months (${old.length.toLocaleString('en')})`,()=>[p('These may be long over. The FDA does not keep the status of old recalls up to date.','dim'),few(old,6,recallRow)])].filter(Boolean));
    out.replaceChildren(all.length?kit.exports('recalls',all.flatMap(r=>r.items.map(i=>({kind:KINDS[r.kind],class:CLASS[r.cls][0],status:r.status,started:r.start,reported:r.date,firm:r.firm,product:i.what,reason:r.why,sold:r.area,number:i.no,lots:i.lots})))):'')};
  const find=h('input',{type:'text',placeholder:'Firm, lot or state',ariaLabel:'Filter recalls by firm, lot or state',autocomplete:'off',oninput:()=>{sel.q=find.value;draw()}});draw();
  return kit.card(head,bad.length>0&&down(listOf(bad.map(([k])=>KINDS[k].toLowerCase()))+' recalls',bad[0][1].why),h('div',{className:'health-f'},choose('Kind',[['','All kinds'],...Object.entries(KINDS)],v=>{sel.kind=v;draw()}),choose('Class',[['','All classes'],['Class I','Class 1, most serious'],['Class II','Class 2'],['Class III','Class 3'] ],v=>{sel.cls=v;draw()}),find),box,
    over.length>0&&p(over.map(([k,x])=>`${KINDS[k]}: newest ${x.v.results.length} of ${x.v.total.toLocaleString('en')} records shown${x.v.all1?', plus every class 1':x.v.more1?', plus the newest 100 of class 1':''}.`).join(' '),'dim'),
    kit.more('What the classes mean',...['Class I','Class II','Class III'].map(c=>p(`${CLASS[c][0].split(',')[0]}: ${CLASS[c][1]}.`)),p('A recall can hold products of different classes, shown as separate rows. United States only. The list is updated about once a week, and the FDA says it is not meant for safety alerts, so check the FDA page before you act.','dim')),out);
}
const SHORT={Current:'On the shortage list','To Be Discontinued':'Being discontinued',Resolved:'Shortage over'};
const avail=r=>String(r.availability||'').replace(/^Unvailable$/,'Unavailable');
const shortageCard=d=>{const l=[...d.results].sort((a,b)=>Object.keys(SHORT).indexOf(a.status)-Object.keys(SHORT).indexOf(b.status)||day(b.update_date).localeCompare(day(a.update_date)));
  return kit.card('US shortages',few(l,4,r=>h('div',{className:'health-r'},kit.tag(SHORT[r.status]||r.status||'Status not given'),r.availability&&kit.tag(avail(r),/^Un/.test(avail(r))?'bad':''),h('div',{},h('strong',{textContent:r.presentation||r.generic_name||'Product'})),p([r.company_name,'updated '+nice(r.update_date),r.initial_posting_date&&'first listed '+nice(r.initial_posting_date)].filter(Boolean).join(', ')+'.','dim'),r.shortage_reason&&p('Reason: '+r.shortage_reason))),p('Each row is one firm and pack. A pack can stay on the list while that firm says it is available. Another firm may still have stock, so ask a pharmacist.','dim'),tap('FDA drug shortage list','https://www.accessdata.fda.gov/scripts/drugshortages/'))};
const boxText=s=>s.replace(/See full prescribing information for (?:the )?complete boxed warning\s*\.?/i,'').replace(/^(?:WARNINGS?:?\s*)+/i,'').replace(/^(.{5,80}?)\s+(?:WARNING:?\s*)?\1/,'$1');
const labelCard=L=>kit.card('Warnings on the US label',p(`${cap((L.brand||L.name).toLowerCase())}${L.brand&&fold(L.brand)!==fold(L.name)?' ('+L.name.toLowerCase()+')':''}${L.maker?', '+L.maker.replace(/[.,]+$/,''):''}. ${L.otc?'Sold without a prescription. ':''}Label dated ${nice(L.date)}.`,'dim'),L.boxed&&h('div',{className:'health-r'},kit.tag('Boxed warning','bad'),p(cut(boxText(L.boxed),350))),...L.parts.map(([t,s])=>kit.more(t,...cut(s,6000).split('\n').map(x=>p(x)))),L.use&&kit.more('What it is for',p(cut(L.use,3000))),
  L.others.length>0&&kit.more('Other products with this name',p(cut(L.others.map(x=>cap(x.toLowerCase())).join('; '),1500))),p('This is one product\'s label. Other makers and mixes can differ.','dim'),L.set&&tap('Full label at DailyMed','https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid='+L.set));
const counted=(rows,name)=>kit.table([name,'Reports'],rows.map(([t,n])=>{const i=h('i',{className:'health-share'});i.style.width=Math.max(1,100*n/rows[0][1])+'%';return[t,h('div',{},n.toLocaleString('en'),i)]}));
const CAUSE='These numbers count reports, not how often a problem happens. Nobody counted how many people used it without trouble, so they cannot show your risk. Anyone can send a report, one event can be sent twice, and a report does not prove the cause.';
const effectCard=(E,name)=>{const l=E.rows.slice(0,25).map(r=>[reaction(r.term),r.count]);return kit.card('Problems named most in FDA reports',p(CAUSE),p(`${E.total.toLocaleString('en')} reports list ${name}, often next to other medicines. The senders marked ${E.serious.toLocaleString('en')} of them serious.`,'dim'),counted(l.slice(0,8),'Reported problem'),l.length>8&&kit.more('Show more',counted(l.slice(8),'Reported problem')),p('Totals only, never single reports. Entries on doses, errors and how the medicine was used are left out.'+(E.died?` ${E.died.toLocaleString('en')} reports name death as an outcome, from any cause, including the illness being treated.`:''),'dim'))};
const deviceCard=(D,name)=>kit.card('Device problem reports',p(`Reports to the FDA that name ${name}. ${CAUSE}`),kit.stats(D.types.map(t=>[t.count.toLocaleString('en'),{Malfunction:'malfunctions',Injury:'injuries',Death:'deaths, any cause'}[t.term]])),D.rows.length>0&&kit.more('Most common faults',counted(D.rows.map(r=>[r.term,r.count]),'Fault')));
const care=()=>kit.note(h('div',{},p('This is not medical advice. Do not stop a medicine because of this page. Ask a doctor or pharmacist. For a possible poisoning in the US, call Poison Control on 1-800-222-1222. Elsewhere, call your local poison centre or emergency number.'),tap('Find a poison centre','https://www.who.int/teams/environment-climate-change-and-health/chemical-safety-and-health/incidents-poisonings/poisons-centres')));
const sources=(w,upd)=>kit.card('Sources',w?.ok&&p(`World Health Organization, Disease Outbreak News. Checked ${new Date(w.v.checked).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})}. WHO reports only events it judges important, so no report does not mean no cases. Titles © WHO, shown with links for non-commercial use.`),upd&&p(`US Food and Drug Administration, openFDA. ${upd} The data is not checked by the FDA for medical use.`),h('div',{className:'health-src'},kit.link('WHO outbreak news','https://www.who.int/emergencies/disease-outbreak-news'),kit.link('FDA recalls','https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts'),kit.link('openFDA','https://open.fda.gov/')),p('Your search goes from your browser to the FDA, and through Tracepoint to WHO. Tracepoint does not save it.','dim'));

const mark=d=>({...d,rows:d.rows.map(r=>({...r,places:placesIn(r.title),ills:illIn(r.title)}))});
const recent=l=>l.filter(r=>ago(r.date)<=90);
const recallLine=(R,words)=>{const all=gather(R),l=all.filter(fresh),old=all.filter(r=>!fresh(r)),bad=Object.entries(R).filter(x=>!x[1].ok),one=l.filter(r=>r.cls==='Class I'),out=[];
  /* records come newest first, so the last 12 months are complete once the oldest one fetched is older than that */
  const part=Object.values(R).some(x=>x.ok&&x.v.total>x.v.results.length&&ago(x.v.results.at(-1).report_date)<=NEW),newest=l=>nice([...l].sort((a,b)=>b.date.localeCompare(a.date))[0].date),done=l.filter(r=>!r.open).length,o1=old.filter(r=>r.cls==='Class I').length,
    was=old.length?`${Object.values(R).some(x=>x.ok&&x.v.total>x.v.results.length)?'At least ':''}${many(old.length,'older recall')} ${old.length===1?'is':'are'} listed below${o1?`, ${o1} of class 1`:''}.`:'';
  if(l.length)out.push(line('Recall',one.length>0,`${part?'At least ':''}${many(l.length,'US recall')} in the last 12 months ${l.length===1?'mentions':'mention'} ${words}`,(one.length?`${one.length} ${one.length===1?'is':'are'} class 1, the most serious. Newest of those: ${nice(one[0].date)}, ${one[0].firm.replace(/\.$/,'')}.`:`None is class 1, the most serious. Newest: ${newest(l)}.`)+(done?` ${done} ${done===1?'is':'are'} finished.`:'')+(was&&' '+was)));
  else if(bad.length<3)out.push(line('None',false,`No US ${bad.length?listOf(Object.keys(R).filter(k=>R[k].ok).map(k=>KINDS[k].toLowerCase()))+' ':''}recall in the last 12 months found for ${words}`,was&&was+` Newest: ${newest(old)}.`));
  if(bad.length)out.push(line('Unsure',true,`Could not check ${listOf(bad.map(([k])=>KINDS[k].toLowerCase()))} recalls`,bad[0][1].why));return out};

async function world(paint){
  const from=new Date(Date.now()-90*DAY).toISOString().slice(0,10).replace(/-/g,''),to=new Date().toISOString().slice(0,10).replace(/-/g,'');
  const[w,R]=await Promise.all([settle(who().then(mark)),recalls(`classification:"Class I" AND report_date:[${from} TO ${to}]`)]);
  if(!w.ok&&Object.values(R).every(x=>!x.ok))throw Error('Neither WHO nor the FDA answered. Nothing was checked. Try again.');
  const top=[],l=w.ok?recent(w.v.rows):[],ev=l.filter(r=>r.places.length||r.ills.length);
  if(w.ok){const g=new Map();for(const r of ev)for(const i of r.ills.length?r.ills:['Other'])g.set(i,new Set([...(g.get(i)||[]),...r.places]));
    top.push(line(ev.length?'Recent':'None',ev.length>0,`${many(ev.length,'WHO outbreak report')} in the last 90 days`,[...g].filter(x=>x[0]!=='Other').slice(0,8).map(([i,s])=>i+(s.size?' ('+[...s].slice(0,4).join(', ')+')':'')).join('; ')))}
  else top.push(line('Unsure',true,'Could not check WHO outbreak news',w.why));
  const one=gather(R),bad=Object.entries(R).filter(x=>!x[1].ok);
  if(bad.length<3)top.push(line('Recall',one.length>0,`${Object.values(R).some(x=>x.ok&&x.v.total>x.v.results.length)?'At least ':''}${many(one.length,'US recall')} of the most serious class published in the last 90 days`,Object.entries(R).filter(x=>x[1].ok).map(([k,x])=>`${KINDS[k]}: ${x.v.rows.length}`).join(', ')));
  if(bad.length)top.push(line('Unsure',true,`Could not check ${listOf(bad.map(([k])=>KINDS[k].toLowerCase()))} recalls`,bad[0][1].why));
  const upd=Object.values(R).map(x=>x.ok&&x.v.updated).filter(Boolean).sort()[0];
  paint(kit.card('Latest reports',...top),care(),w.ok?outbreaks({...w.v,rows:w.v.rows},{by:'place',months:true,named:'The newest 100 reports are listed.'}):down('WHO outbreak news',w.why),recallCard(R,'Most serious US recalls, last 90 days'),sources(w,upd&&`Recall data dated ${nice(upd)}.`));
  return w.ok?`${many(ev.length,'WHO report')} in 90 days`:'WHO did not answer';
}

async function search(raw,{paint,asProduct}){
  const q=raw.replace(/\s+/g,' ').trim(),f=fold(q);
  if(/@|https?:|www\.|\d[\d ()+-]{6,}\d/.test(q))throw Error('Enter a country, disease, medicine, food or device, not contact details or a link.');
  if(q.length<2||q.length>60||!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,'’()\/-]*$/u.test(q))throw Error('Enter a country, disease, medicine, food or device in 2 to 60 letters, such as cholera or insulin.');
  let place=!asProduct&&ALIAS.get(f.replace(/^the /,'')),ill=null,rest=f;
  if(!place&&!asProduct){const inPl=placesIn(q)[0]||(/ (?:in )?(?:the )?(?:us|america)$/.test(f)?'United States':null);if(inPl){const names=PLACES.find(x=>x.n===inPl).all.map(a=>esc(fold(a))).sort((a,b)=>b.length-a.length).join('|');const r=f.replace(new RegExp('(?:^|\\s)(?:in )?(?:the )?(?:'+names+')(?=\\s|$)','u'),' ').trim(),i=ILL.find(i=>i.only.test(r));if(i){place=ALIAS.get(fold(inPl));ill=i;rest=r}}}
  if(!ill)ill=ILL.find(i=>i.only.test(f));
  const name=ill?(/^[A-Z]{2}|^(?:COVID|MERS|SARS|E\.)/.test(ill.n)?ill.n:['Ebola','Marburg','Nipah','Zika','Lassa fever','Rift Valley fever','Crimean-Congo fever','West Nile','Legionnaires\' disease','Salmonella','Listeria','Shigella','Hendra','Q fever'].includes(ill.n)?ill.n:ill.n.toLowerCase()):q;

  /* ---- a place, or an illness in a place ---- */
  if(place){
    const ask=ill?{t:ill.t,x:[]}:placeAsk(place),[w,all]=await Promise.all([settle(who(ask.t,ask.x).then(mark)),ill?null:settle(who().then(mark))]);
    if(!w.ok)throw Error('WHO outbreak news could not be checked. '+w.why+' This does not mean there is nothing.');
    const rows=ill?w.v.rows.filter(r=>r.places.includes(place.n)):w.v.rows,own=rows.filter(r=>r.by==='title'&&r.places.includes(place.n)),now=recent(own),named=rows.filter(r=>!own.includes(r)),what=ill?`${name} in ${place.n}`:place.n;
    const wide=all?.ok?recent(all.v.rows).filter(r=>!r.places.length&&/global|region|multi/i.test(r.title)&&!rows.some(x=>x.id===r.id)):[];
    const top=[now.length?line('Recent',true,`${many(now.length,'WHO report')} on ${what} in the last 90 days`,[...new Set(now.flatMap(r=>r.ills))].join(', ')+(now[0]?`. Newest: ${nice(now[0].date)}.`:'')):line('None',false,`No WHO report titled for ${what} in the last 90 days`,own.length?`The newest is from ${nice(own[0].date)}: ${title(own[0].title)}.`:'None found in the older reports either.'),
      recent(named).length>0&&line('Also',false,`${many(recent(named).length,'recent report')} on wider outbreaks ${recent(named).length===1?'names':'name'} ${place.n}`,listOf([...new Set(recent(named).map(r=>r.ills.length?listOf(r.ills)+(r.places.length?' in '+listOf(r.places):''):title(r.title)))].slice(0,3)))].filter(Boolean);
    const last=own[0];
    paint(kit.card('In short: '+what,...top),care(),last&&kit.card('Newest report on '+what,outbreakRow(last)),rows.length?outbreaks({...w.v,rows},{by:'ill',named:ill?'Only reports with the place in the title are listed.':''}):kit.note('None found. WHO writes only about events it judges important, so this does not mean there are no cases.'),
      wide.length>0&&kit.card('Recent reports on many countries',p(`These cover a region or the world and may matter for ${place.n}.`,'dim'),few(wide,2,outbreakRow)),
      !ill&&kit.note(h('div',{},p('Recalls and medicine data on this page are for the United States, so they are not shown for a country search.'),kit.bar(btn(`Search products for "${q}"`,()=>again(q))))),sources(w));
    return now.length?`${many(now.length,'WHO report')} in 90 days`:'No recent WHO report';
  }

  /* ---- an illness, medicine, food or device ---- */
  const us=USA[f],base=us||(ill?null:q),words=ill?ill.t.slice(0,3):[base,...(/^\p{L}{4,}$/u.test(base)?[/s$/i.test(base)?base.slice(0,-1):base+'s']:[])];
  const drugWords=ill?[ill.n.toLowerCase()]:[base],match=either(['product_description','reason_for_recall'],words);
  const rec=recalls(match);
  /* A brand match alone is not enough for a food: some hand gels are sold as "peanut butter" */
  const lab=settle(labelFor(drugWords)).then(async l=>{if(!l.ok||!l.v||l.v.generic)return l;const R=await rec,n=k=>R[k].ok?R[k].v.rows.length:0;return n('food')>n('drug')||(/ /.test(q)&&fold(l.v.brand)!==f)?{ok:true,v:null}:l});
  const[w,R,S,L,E]=await Promise.all([settle(who(ill?ill.t:[q.toLowerCase()]).then(mark)),rec,settle(fda('drug/shortages',{search:either(['generic_name','openfda.brand_name','openfda.generic_name'],drugWords),limit:500})),lab,
    ill?{ok:true,v:null}:lab.then(l=>!l.ok?l:!l.v?{ok:true,v:null}:settle(sideEffects(drugWords)))]);
  const D=!ill&&L.ok&&!L.v?await settle(deviceReports(words)):{ok:true,v:null};
  if(![w,S,L,...Object.values(R)].some(x=>x.ok))throw Error('Neither WHO nor the FDA answered. Nothing was checked. Try again.');
  const blocked=[S,L,...Object.values(R)].every(x=>!x.ok);
  const said=ill?name:us||(L.ok&&L.v&&!L.v.generic?cap(q):q.toLowerCase()),top=[];
  const own=w.ok?w.v.rows.filter(r=>r.by==='title'):[],now=recent(own);
  if(!w.ok)top.push(line('Unsure',true,'Could not check WHO outbreak news',w.why));
  else if(now.length)top.push(line('Recent',true,`${many(now.length,'WHO report')} on ${said} in the last 90 days`,(pl=>pl.length?'Places: '+listOf(pl.slice(0,8))+'. ':'')([...new Set(now.flatMap(r=>r.places))])+`Newest: ${nice(now[0].date)}.`));
  else if(own.length)top.push(line('None',false,`No WHO report on ${said} in the last 90 days`,`The newest is from ${nice(own[0].date)}: ${title(own[0].title)}.`));
  else if(ill)top.push(line('None',false,`No WHO outbreak report found for ${said}`));
  top.push(...recallLine(R,said));
  const cur=S.ok?S.v.results.filter(r=>r.status==='Current'):[],end=S.ok?S.v.results.filter(r=>r.status==='To Be Discontinued'):[];
  if(!S.ok)top.push(line('Unsure',true,'Could not check US shortages',S.why));
  else if(cur.length)top.push(line('Short',cur.some(r=>/^Un/.test(avail(r))),`${S.v.total>S.v.results.length?'At least ':''}${many(cur.length,'pack')} of ${said} on the current US shortage list`,`${(u=>[u('Unavailable',/^Un/),u('limited',/^Lim/),u('available now',/^Avail/)].filter(Boolean).join(', '))((t,re)=>{const n=cur.filter(r=>re.test(avail(r))).length;return n?t+': '+n:''})||'Availability not given'}. From ${listOf([...new Set(cur.map(r=>r.company_name).filter(Boolean))].slice(0,4)).replace(/\.$/,'')}.`));
  else if(end.length)top.push(line('Ending',false,`${many(end.length,'pack')} of ${said} being discontinued in the US`));
  else if(L.ok&&L.v&&!ill)top.push(line('None',false,`${cap(said)} is not on the US shortage list`));
  if(!L.ok)top.push(line('Unsure',true,'Could not check US medicine labels',L.why));
  else if(L.v&&!ill)top.push(line('Label',!!L.v.boxed,L.v.boxed?'The US label carries a boxed warning, the FDA\'s strongest':'No boxed warning on the US label shown here',L.v.boxed?cut(boxText(L.v.boxed),150):''));
  if(D.v?.types.length)top.push(line('Device',false,`US device problem reports name ${said}`,D.v.types.map(t=>`${t.term==='Injury'?'Injuries':t.term+'s'}: ${t.count.toLocaleString('en')}`).join(', ')+'. These count reports, not risk, and do not prove cause.'));
  if(!D.ok)top.push(line('Unsure',true,'Could not check device problem reports',D.why));
  if(!E.ok)top.push(line('Unsure',true,'Could not check side effect counts',E.why));
  if(blocked){top.splice(0,top.length,...top.filter(x=>x.querySelector('b').textContent!=='Unsure'||/WHO/.test(x.textContent)),line('Unsure',true,'Could not check any US recalls, shortages, labels or side effects',S.why+' This does not mean there are none.'))}
  const found=own.length||gather(R).length||(S.ok&&S.v.results.length)||L.v||D.v?.types.length||(w.ok&&w.v.rows.length);
  const allOk=[w,S,L,E,D,...Object.values(R)].every(x=>x.ok);
  if(!found&&allOk){
    const inPl=placesIn(q)[0],one=f.replace(/\s+in\s+.*$/,''),l=inPl?ILL.filter(i=>near(one).includes(i.n)).map(i=>i.n+' in '+inPl):near(f),maybe=l.length||inPl?l:await nearDrug(f);
    paint(kit.card('In short: '+q,line('None',false,`None found for "${q}"`,'All sources answered. WHO outbreak news, US recalls, US shortages and US medicine labels hold no match. Check the spelling, or try the generic name.'),meant(maybe)),care(),sources(w,'Checked just now.'));return'None found'}
  const upd=[...Object.values(R),S,L,E].map(x=>x.ok&&x.v?.updated).filter(Boolean).sort();
  paint(kit.card('In short: '+(ill?ill.n:q),!ill&&L.ok&&!L.v&&!own.length&&meant(near(f)),us&&p(`US sources call ${q.toLowerCase()} ${us}, so that name was used.`,'dim'),...top,L.v&&!L.v.generic&&!ill&&!/^(?:mixture|unknown)/i.test(L.v.name)&&h('div',{},p(`${cap(q)} is a product name. The medicine in it is ${cut(L.v.name.toLowerCase(),80)}.`),!/,| and /i.test(L.v.name)&&L.v.name.length<50&&kit.bar(btn('Search '+cut(L.v.name.toLowerCase(),40),()=>again(L.v.name.toLowerCase()))))),care(),
    now[0]&&kit.card('Newest report',outbreakRow(now[0])),
    w.ok?own.length>0&&outbreaks({...w.v,rows:own},{by:'place'}):down('WHO outbreak news',w.why),
    blocked&&kit.card('Check at the FDA',h('div',{className:'health-src'},kit.link('Recalls','https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts'),kit.link('Shortages','https://www.accessdata.fda.gov/scripts/drugshortages/'),kit.link('Labels','https://dailymed.nlm.nih.gov/dailymed/'))),
    w.ok&&w.v.rows.length>own.length&&kit.card('Named in other WHO reports',few(w.v.rows.filter(r=>r.by!=='title'),2,outbreakRow)),
    !blocked&&recallCard(R,'US recalls'),
    S.ok?S.v.results.length>0&&shortageCard(S.v):!blocked&&down('US shortages',S.why),
    L.ok?L.v&&labelCard(L.v):!blocked&&down('US medicine labels',L.why),
    E.ok?E.v?.total>0&&effectCard(E.v,said):!blocked&&down('side effect counts',E.why),
    D.ok?D.v?.types.length>0&&deviceCard(D.v,said):down('device reports',D.why),
    sources(w,upd.length?`Data dated ${nice(upd[0])}${upd.at(-1)!==upd[0]?' to '+nice(upd.at(-1)):''}, depending on the list.`:''));
  return top.length?top[0].querySelector('strong').textContent:'Done';
}
let forced='',start;const again=q=>{forced=q;start(q).catch(()=>{})};
/* close spellings from the lists above, then from FDA label names that start with the same four letters */
function apart(a,b){const d=[...Array(a.length+1)].map((_,i)=>[i]);for(let j=0;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[a.length][b.length]}
const reach=w=>w.length<5?0:w.length<8?1:2;
const closest=(w,l)=>[...l.reduce((m,[name,s])=>{const k=reach(w);if(!k||Math.abs(s.length-w.length)>k)return m;const n=apart(w,s);if(n&&n<=k&&n<(m.get(name)??9))m.set(name,n);return m},new Map())].sort((a,b)=>a[1]-b[1]).map(x=>x[0]).slice(0,3);
const near=w=>closest(w,[...ILL.flatMap(i=>[i.n,...i.t].map(s=>[i.n,fold(s)])),...[...ALIAS].map(([a,p])=>[p.n,a]),...Object.entries(USA).flatMap(([a,b])=>[[a,a],[b,b]])]);
async function nearDrug(w){if(!/^[a-z]{5,}$/.test(w))return[];const l=await Promise.all(['generic_name','brand_name'].map(k=>settle(fda('drug/label',{search:`openfda.${k}:${w.slice(0,4)}*`,count:`openfda.${k}.exact`,limit:1000}))));
  const s=new Set(l.flatMap(x=>x.ok?x.v.results:[]).flatMap(r=>fold(String(r.term)).split(/[^a-z]+/)).filter(x=>x.length>4));return closest(w,[...s].map(x=>[x,x]))}
const meant=l=>l.length>0&&h('div',{},p('Did you mean'),kit.bar(...l.map(x=>btn(cap(x),()=>start(x).catch(()=>{})))));
tool({
  id:'health',name:'Health and outbreaks',group:'MEDINT',
  about:'World Health Organization outbreak reports by country or illness, plus US recalls, shortages and label warnings for medicines, food and devices.',
  ask:'Country, disease, drug, food or device',examples:['Cholera','Kenya','Ebola in Uganda','Metformin','Peanut butter','Insulin pump'],
  icon:'M12 3v18M3 12h18M7 7l10 10M17 7L7 17',verbs:'(?:outbreaks?|recalls?|health)(?: (?:in|of|for|on))?',cmd:'health',empty:true,takes:[],kinds:[],
  build:({run,out})=>{start=run;TOOLS.health.first=()=>setTimeout(()=>{if(!out.childElementCount)run('').catch(()=>{})},0);return h('div',{className:'k-bar health-top'},btn('Latest reports',()=>run('').catch(()=>{})))},
  show:()=>TOOLS.health.first?.(),
  run(v,{paint}){const asProduct=forced===v&&!!v;forced='';return v?search(v,{paint,asProduct}):world(paint)}
});
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(
  {group:'Health',name:'World Health Organization',gives:'Disease outbreak reports: title, date and link',key:'',via:true,test:()=>srcPing('/api/t/health_who',d=>d.rows?.length)},
  {group:'Health',name:'openFDA',gives:'US recalls, shortages, medicine labels and report counts',key:'',test:()=>srcPing('https://api.fda.gov/food/enforcement.json?limit=1',d=>d.results)});
}
