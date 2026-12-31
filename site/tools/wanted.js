/* Wanted and missing: open public appeals, straight from the agency that published them. Nothing here is joined to other tools.
   A visit asks for one small part of the FBI list. More is read only when the visitor asks for it. */
{
const TYPES=[['','All'],['missing','Missing'],['wanted','Wanted'],['info','Seeking information'],['unid','Unidentified']];
const LABEL={missing:'Missing or kidnapped',wanted:'Wanted by the FBI',info:'FBI seeks information',unid:'Unidentified person'};
const OFFICE=Object.fromEntries('albany:Albany,albuquerque:Albuquerque,anchorage:Anchorage,atlanta:Atlanta,baltimore:Baltimore,billings:Billings,birmingham:Birmingham,boston:Boston,buffalo:Buffalo,charlotte:Charlotte,chicago:Chicago,cincinnati:Cincinnati,cleveland:Cleveland,columbia:Columbia,dallas:Dallas,denver:Denver,detroit:Detroit,elpaso:El Paso,honolulu:Honolulu,houston:Houston,indianapolis:Indianapolis,jackson:Jackson,jacksonville:Jacksonville,kansascity:Kansas City,knoxville:Knoxville,lasvegas:Las Vegas,littlerock:Little Rock,losangeles:Los Angeles,louisville:Louisville,memphis:Memphis,miami:Miami,milwaukee:Milwaukee,minneapolis:Minneapolis,mobile:Mobile,nashville:Nashville,newhaven:New Haven,neworleans:New Orleans,newyork:New York,newark:Newark,norfolk:Norfolk,oklahomacity:Oklahoma City,omaha:Omaha,philadelphia:Philadelphia,phoenix:Phoenix,pittsburgh:Pittsburgh,portland:Portland,richmond:Richmond,sacramento:Sacramento,saltlakecity:Salt Lake City,sanantonio:San Antonio,sandiego:San Diego,sanfrancisco:San Francisco,sanjuan:San Juan,seattle:Seattle,springfield:Springfield,stlouis:St. Louis,tampa:Tampa,washingtondc:Washington DC'.split(',').map(s=>s.split(':')));
/* three-letter code the FBI uses, two-letter code the browser can name */
const ISO=Object.fromEntries('AFGAF ALBAL DZADZ AGOAO ARGAR ARMAM AUSAU AUTAT AZEAZ BHSBS BHRBH BGDBD BRBBB BLRBY BELBE BLZBZ BOLBO BIHBA BRABR BGRBG KHMKH CMRCM CANCA CHLCL CHNCN COLCO CRICR HRVHR CUBCU CYPCY CZECZ DNKDK DMADM DOMDO ECUEC EGYEG SLVSV ERIER ESTEE ETHET FINFI FRAFR GEOGE DEUDE GHAGH GRCGR GTMGT GUYGY HTIHT HNDHN HKGHK HUNHU INDIN IDNID IRNIR IRQIQ IRLIE ISRIL ITAIT JAMJM JPNJP JEYJE JORJO KAZKZ KENKE KWTKW LAOLA LVALV LBNLB LBRLR LBYLY LTULT LUXLU MYSMY MLIML MEXMX MDAMD MARMA MMRMM NPLNP NLDNL NZLNZ NICNI NGANG PRKKP NORNO OMNOM PAKPK PSEPS PANPA PRYPY PERPE PHLPH POLPL PRTPT PRIPR QATQA ROURO RUSRU SAUSA SENSN SRBRS SGPSG SVKSK SOMSO ZAFZA KORKR SSDSS ESPES LKALK SDNSD SWESE CHECH SYRSY TWNTW TJKTJ TZATZ THATH TTOTT TUNTN TURTR UGAUG UKRUA AREAE GBRGB USAUS URYUY UZBUZ VENVE VNMVN YEMYE ZWEZW'.split(' ').map(s=>[s.slice(0,3),s.slice(3)]));
let named;try{named=new Intl.DisplayNames(['en'],{type:'region'})}catch{}
const land=c=>{try{return named?.of(ISO[c])||c}catch{return c}};
const cash=s=>Math.max(0,...[...s.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)\s*(million|thousand)?/gi)].map(m=>+m[1].replace(/,/g,'')*({million:1e6,thousand:1e3}[m[2]?.toLowerCase()]||1)));
const day=s=>s?new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'';
const num=n=>n.toLocaleString('en'),plur=(n,s)=>num(n)+' '+s+(n===1?'':'s');
const TIPS='https://tips.fbi.gov/',FBI='https://www.fbi.gov/wanted';
/* the FBI's own lists, by type */
const LISTS={
  missing:[['Kidnappings and missing persons',FBI+'/kidnap','FBI cases.'],['Missing persons, police cases',FBI+'/vicap/missing-persons','Cases the FBI publishes for local police (ViCAP).'],['Parental kidnappings',FBI+'/parental-kidnappings','Children taken by a parent.']],
  wanted:[['Ten Most Wanted',FBI+'/topten',''],['All fugitives',FBI+'/fugitives','By type of crime.'],['Terrorism',FBI+'/terrorism',''],['Most wanted fraudsters',FBI+'/most-wanted-fraudsters','']],
  info:[['Seeking information',FBI+'/seeking-info','Unsolved cases and unknown suspects.'],['Unsolved cases, local police',FBI+'/vicap','ViCAP: homicides, missing and unidentified people.']],
  unid:[['Unidentified persons',FBI+'/vicap/unidentified-persons','Published for local police (ViCAP).'],['NamUs','https://namus.nij.ojp.gov/','The US national database of missing and unidentified people.']]};
const links=l=>h('ul',{className:'wanted-list'},l.map(([s,u,why])=>h('li',{},kit.link(s,u),why&&h('small',{textContent:why}))));

/* ---------- load: one part at a time, kept in memory only, for ten minutes ---------- */
const KEEP=6e5,kept=new Map();let rest=0;   // rest: when the FBI last refused; nothing is asked again until it is over
async function part(f,n){
  const p=new URLSearchParams({...f,page:n});for(const[k,v]of[...p])if(!v)p.delete(k);const id=''+p,had=kept.get(id);
  if(had&&Date.now()-had.t<KEEP)return had.d;kept.delete(id);
  if(Date.now()-rest<KEEP)throw Error('503');
  try{const d=await getJSON('/api/t/wanted_list?'+p);d.items.sort((a,b)=>f.order==='old'?(a.pub||'9').localeCompare(b.pub||'9'):b.pub.localeCompare(a.pub));kept.set(id,{d,t:Date.now()});return d}
  catch(e){if(e.message==='503')rest=Date.now();throw e}
}
const sorry=e=>e.message==='503'?'The FBI site is refusing requests from Tracepoint right now, so nothing could be checked.':'The FBI list did not answer, so nothing could be checked.';

/* ---------- cards ---------- */
const para=s=>s.split('\n').filter(Boolean).map(t=>h('p',{textContent:t}));
const photo=(x,[u,cap],i)=>{
  const f=h('figure',{className:'wanted-pic'}),im=h('img',{alt:cap||(i?'Another FBI photo for this appeal':'FBI photo for this appeal'),loading:'lazy',decoding:'async',referrerPolicy:'no-referrer'});
  im.onerror=()=>f.replaceChildren(h('span',{textContent:'Photo did not load. It is on the official page.'}));im.src=u;f.append(im);if(cap&&i)f.append(h('figcaption',{textContent:cap}));return f;
};
function card(x){
  const words=x.body.filter(Boolean),fold=kit.more('Read what the FBI says');let made=false;
  fold.addEventListener('toggle',()=>{if(made||!fold.open)return;made=true;fold.append(
    ...words.flatMap(para),
    x.look?.length?kit.kv(x.look):'',x.land.length?kit.kv([['Countries the FBI lists',x.land.map(land).join(', ')]]):'',x.aka?.length?kit.kv([['Also known as',x.aka.join(', ')]]):'',
    x.pics.length>1?h('div',{className:'wanted-pics'},x.pics.slice(1).map((p,i)=>photo(x,p,i+1))):'',
    x.min?h('p',{className:'dim',textContent:'This may involve a child, or the FBI does not give an age, so only the FBI\'s own summary is shown.'}):'')});
  const off=x.office.map(o=>OFFICE[o]&&o!=='billings'?kit.link(OFFICE[o]+' office','https://www.fbi.gov/contact-us/field-offices/'+o):null).filter(Boolean);
  return h('article',{className:'k-card wanted-card'},
    h('div',{className:'wanted-top'},x.pics[0]?photo(x,x.pics[0],0):h('div',{className:'wanted-pic'},h('span',{textContent:'No photo published'})),
      h('div',{},kit.tag(LABEL[x.type]),h('h3',{textContent:x.name}),x.desc&&h('p',{className:'wanted-desc',textContent:x.desc}),x.pub&&h('p',{className:'dim',textContent:'Published '+day(x.pub)}))),
    x.warn&&h('p',{className:'wanted-warn'},h('b',{textContent:'FBI warning: '}),x.warn),
    x.reward&&h('p',{className:'wanted-reward'},cash(x.reward)>0&&h('b',{textContent:'Reward up to $'+num(cash(x.reward))}),h('span',{textContent:x.reward})),
    words.length||x.look?.length||x.aka?.length||x.land.length||x.pics.length>1?fold:null,
    h('div',{className:'wanted-links'},kit.link('Official FBI page',x.url),kit.link('Send a tip to the FBI',TIPS),...off.slice(0,2)));
}

/* ---------- filters ---------- */
const S={type:'',office:'',order:''};let again=()=>{},shownAt=0;
const pick=(label,key,opts)=>{const e=h('select',{onchange:()=>{S[key]=e.value;again()}},opts.map(([v,s])=>h('option',{value:v,textContent:s})));return[e,h('label',{},label,e)]};
const[office,officeL]=pick('FBI office','office',[['','Any office'],...Object.entries(OFFICE)]),[order,orderL]=pick('Order','order',[['','Newest first'],['old','Oldest first']]);
const chips=TYPES.map(([k,s])=>{const b=btn(s,()=>{S.type=k;again()},'chip');b.dataset.k=k;return b});
const mark=()=>chips.forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===S.type));mark();
const box=()=>V.wanted.el.querySelector('.tool-form input');
const row=x=>({Name:x.name,Type:LABEL[x.type],Summary:x.desc,Reward:x.reward,Offices:x.office.map(o=>OFFICE[o]||o).join('; '),'Countries the FBI lists':x.land.map(land).join('; '),Published:x.pub,'Official page':x.url});
const HINT={missing:'Police cases the FBI publishes for others (ViCAP) are a separate list.',unid:'This finds titles with the name Doe, which the FBI gives most unidentified people.',wanted:'The FBI keeps wanted people and police cases in one list, so entries that are not wanted people are left out.'};

tool({
  id:'wanted',name:'Wanted and missing',group:'HUMINT',takes:[],kinds:[],
  about:'Open public appeals from the FBI: missing people, wanted people and cases that need information. Plus official lists in other countries.',
  ask:'Word, such as robbery',button:'Search',empty:true,wide:true,examples:['bank robbery','Texas','arson'],
  icon:'M5 3h14v18H5zM12 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5M8 17c.6-2 2-3 4-3s3.4 1 4 3',
  verbs:'wanted(?: by the fbi| list)?|missing(?: persons?| people| children)?|public appeals?',cmd:'wanted',rules:'official',
  build:({run})=>{
    again=()=>run(box().value).catch(()=>{});
    return h('div',{},
      h('div',{className:'k-note wanted-stop'},h('b',{textContent:'Do not approach anyone shown here. Contact the police.'}),h('p',{textContent:'In danger, or just saw someone? Call 911 (US), 999 (UK), 112 (EU) or your local emergency number.'}),h('p',{textContent:'Wanted does not mean guilty.'})),
      h('div',{className:'wanted-types',role:'group',ariaLabel:'Type of appeal'},chips),kit.more('Filter by FBI office, or change the order',h('div',{className:'wanted-filters'},officeL,orderL)));
  },
  show(){if(Date.now()-shownAt>KEEP)again()},
  async run(v,{paint,live}){
    mark();const q=(v.match(/[\p{L}\p{M}\p{N}'’]+/gu)||[]).join(' ').toLowerCase();
    if(v&&(q.length<2||q.length>80||q.split(' ').length>6))throw Error('Use one to six words, such as bank robbery or Texas.');
    const f={type:S.type,office:S.office,order:S.order,q};
    await new Promise(r=>setTimeout(r,300));if(!live())return'Search replaced';   // quick taps become one request
    const typed=TYPES.find(t=>t[0]===S.type)[1],what=[S.type&&`“${typed}”`,S.office&&`the ${OFFICE[S.office]} office`,q&&`“${v.slice(0,60)}”`].filter(Boolean).join(' and '),mixed=!!(q||S.type==='wanted'||S.type==='unid');
    const clear=()=>btn('Clear filters',()=>{Object.assign(S,{type:'',office:'',order:''});office.value=order.value='';box().value='';again()});
    let d;try{d=await part(f,1)}catch(e){
      if(!live())return'Search replaced';shownAt=Date.now();const no=e.message==='503',t=sorry(e),l=S.type?LISTS[S.type]:Object.values(LISTS).map(l=>l[0]);
      paint(kit.note(h('div',{},h('p',{textContent:t+(no?' Tracepoint waits ten minutes before it asks again.':'')}),h('p',{textContent:'This is not a result. The official lists below are open to everyone.'}),kit.bar(!no&&btn('Try again',again),what&&clear())),'warn'),
        kit.card(S.type?'Official FBI lists: '+typed.toLowerCase():'Official FBI lists',links([...l,...(S.office&&S.office!=='billings'?[[OFFICE[S.office]+' office','https://www.fbi.gov/contact-us/field-offices/'+S.office,'Its own page, with local cases.']]:[]),['Everything the FBI publishes',FBI,'']])));
      return t+' Official links are on the page.';
    }
    if(!live())return'Search replaced';shownAt=Date.now();
    const rows=[],seen=new Set();let read=0,closed=0,page=0,at=d.at,total=0,pages=1;
    const lead=h('p',{className:'wanted-lead'}),src=h('p',{className:'dim'}),none=h('div'),grid=h('div',{className:'wanted-grid'}),oops=h('div'),tail=h('div');oops.setAttribute('role','status');
    const more=btn('',async()=>{
      more.disabled=true;more.textContent='Reading';oops.replaceChildren();
      try{const d=await part(f,page+1);if(!live())return;const first=grid.children.length;take(d);const a=grid.children[first];if(a){a.tabIndex=-1;a.focus({preventScroll:true})}else more.focus()}
      catch(e){if(live()){draw();oops.replaceChildren(kit.note(sorry(e).replace('nothing could be','the rest could not be')+' What is shown above was read earlier.','warn'))}}
      finally{more.disabled=false}
    });
    const line=()=>{
      const n=rows.length,done=read>=total||page>=pages;
      if(!n)return done?`None found. No open FBI appeal matches ${what||'this'}.`:`No match for ${what} in the first ${num(read)} of ${num(total)} entries. Load more to keep looking.`;
      if(done)return`${plur(n,'open FBI appeal')} ${what?(n===1?'matches ':'match ')+what:'shown'}.`;
      return mixed?`${num(n)} ${n===1?'matches':'match'} ${what} in the first ${num(read)} of ${num(total)} entries.`:`${plur(total,'open FBI appeal')}${what?' for '+what:''}. Showing ${num(n)}.`;
    };
    const draw=()=>{
      const n=rows.length,done=read>=total||page>=pages;lead.textContent=line();
      src.textContent=`Source: FBI Wanted, read ${new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}. ${closed?num(closed)+' closed or incomplete hidden. ':''}The official page always has the latest.`;
      none.replaceChildren(...n?[]:[kit.note('This covers open FBI appeals only. It is not a background check, and other police forces publish their own lists. See the official links below.')]);
      more.hidden=done;more.textContent=`Load more, ${num(Math.max(0,total-read))} ${mixed?'entries ':''}left`;
      tail.replaceChildren(...n?[kit.exports('fbi-open-appeals',rows.map(x=>({...row(x),'Checked at':at}))),h('p',{className:'dim',textContent:'A saved copy goes out of date. Check the official page before you rely on it. Photos load from fbi.gov, so the FBI\'s site can see that your device asked for them.'})]:[]);
    };
    const take=d=>{
      page=d.page;pages=d.pages;total=d.total;read+=d.read;closed+=d.closed;if(d.at<at)at=d.at;
      const add=d.items.filter(x=>!seen.has(x.id)&&seen.add(x.id));rows.push(...add);grid.append(...add.map(card));draw();
    };
    take(d);
    paint(lead,src,
      q&&h('p',{className:'dim',textContent:'Words are looked up in appeal titles by the FBI, which can miss a case. If in doubt, try one word or choose an FBI office.'}),
      HINT[S.type]&&h('p',{className:'dim'},HINT[S.type]+' ',kit.link('Open the official list',LISTS[S.type][S.type==='unid'?0:1][1])),
      what&&kit.bar(clear()),none,grid,more,oops,tail);
    return lead.textContent;
  }
});

/* the shared form ignores Enter while a search runs; here the newer word replaces it */
box().addEventListener('keydown',e=>{if(e.key==='Enter'&&box().form.querySelector('[type=submit]').disabled){e.preventDefault();again()}});

/* for Settings, Sources */
SOURCES.push({name:'FBI Wanted',gives:'Open public appeals: missing, wanted and unidentified people',group:'Public appeals',key:'',via:true,test:()=>srcPing('/api/t/wanted_list',d=>d.items?.length)});

/* ---------- official links: always on the page, even when the FBI list does not answer ---------- */
V.wanted.el.querySelector('.in').append(
  kit.card('How to send a tip',
    h('p',{textContent:'Give tips to the police, not to this site. Tracepoint does not collect them.'}),
    links([['FBI tip form',TIPS,'Online, from anywhere. You can leave your name out.'],['FBI offices','https://www.fbi.gov/contact-us/field-offices','In the US and its territories. By phone: 1-800-CALL-FBI (1-800-225-5324).'],['FBI offices outside the US','https://www.fbi.gov/contact-us/international-offices','You can also contact the nearest US embassy or consulate.']])),
  kit.card('Official lists',
    kit.more('FBI, by type',links([...new Map(Object.values(LISTS).flat().filter(l=>l[1].startsWith(FBI)).map(l=>[l[1],l])).values(),['Everything the FBI publishes',FBI,'']])),
    kit.more('Missing people',links([
      ['NamUs, United States','https://namus.nij.ojp.gov/','Missing, unidentified and unclaimed people. Run by the US Department of Justice.'],
      ['Missing children, United States','https://www.missingkids.org/search','National Center for Missing and Exploited Children. Phone 1-800-843-5678.'],
      ['Missing People, United Kingdom','https://www.missingpeople.org.uk/search','The UK charity\'s current appeals.'],
      ['UK Missing Persons Unit','https://missingpersons.police.uk/','Unidentified people and remains. Run by the National Crime Agency.'],
      ['Canada\'s Missing','https://canadasmissing.ca/index-eng.htm','Run by the Royal Canadian Mounted Police.'],
      ['Missing persons, Australia','https://www.missingpersons.gov.au/','Run by the Australian Federal Police.'],
      ['Missing Children Europe','https://missingchildreneurope.eu/hotline-116-000/','The 116 000 hotline for missing children, by country.']])),
    kit.more('Other countries',links([
      ['Canada','https://rcmp.ca/en/wanted','Wanted by the RCMP.'],
      ['Germany','https://www.bka.de/','Federal police (BKA). Open Fahndungen for wanted and missing people.'],
      ['Ireland','https://www.garda.ie/en/missing-persons/','Missing person appeals from An Garda Síochána.'],
      ['Mexico','https://www.gob.mx/cnb','National search commission for missing people. In Spanish.'],
      ['Netherlands','https://www.politie.nl/en/wanted-and-missing/','Wanted and missing people, from the Dutch police.'],
      ['New Zealand','https://www.police.govt.nz/missing-persons/missing-persons-list','Missing people, from New Zealand Police.'],
      ['South Africa','https://www.saps.gov.za/','South African Police Service. Look for wanted and missing persons.'],
      ['United Kingdom','https://www.nationalcrimeagency.gov.uk/most-wanted','Most wanted, from the National Crime Agency.']])),
    kit.more('Interpol and Europe',h('p',{textContent:'Interpol does not let other sites copy its notices, so open them there.'}),links([
      ['Interpol yellow notices','https://www.interpol.int/en/How-we-work/Notices/Yellow-Notices/View-Yellow-Notices','Missing people, worldwide.'],
      ['Interpol red notices','https://www.interpol.int/en/How-we-work/Notices/Red-Notices/View-Red-Notices','Wanted people, worldwide. A red notice is a request, not an arrest warrant.'],
      ['Interpol Identify Me','https://www.interpol.int/en/What-you-can-do/Identify-Me','Women found dead in Europe whose names are not known.'],
      ['EU Most Wanted','https://eumostwanted.eu/','Fugitives wanted by European countries.']]))));
}
