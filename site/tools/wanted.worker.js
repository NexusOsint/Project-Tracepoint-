/* Wanted and missing. Reads a small part of the FBI's public list of open appeals and passes on only what a card needs.
   /api/t/wanted_list?type=missing|wanted|info|unid&office=dallas&q=robbery&page=1&order=old   (all optional) is one request to the FBI
   The answer is shared between visitors for 10 minutes, the same time the FBI's own site keeps it. After a refusal nothing is asked for 10 minutes.
   Closed appeals are dropped here. Dates and places of birth, race, nationality, police file numbers and map points never leave the server.
   For anyone who was, or may have been, a child, only the FBI's own summary is passed on. */
const TYPE={'seeking-info':'info',terrorinfo:'info',ecap:'info','homicides-and-sexual-assaults':'info',kidnap:'missing','missing-persons':'missing','unidentified-persons':'unid'};
const NAMED={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&nbsp;':' '};
const text=(s,max=3500)=>{
  if(typeof s!=='string'||!s)return'';
  s=s.replace(/<(?:br|\/p|\/li|\/div)[^>]*>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|nbsp|#39);/g,m=>NAMED[m]).replace(/[^\S\n]+/g,' ').replace(/ ?\n[\s]*/g,'\n').trim();
  return s.length>max?s.slice(0,max).replace(/\s+\S*$/,'')+' ...':s;
};
const fbi=u=>{try{const x=new URL(u);return x.protocol==='https:'&&x.hostname==='www.fbi.gov'?x.href:''}catch{return''}};
const years=s=>(String(s||'').match(/\b(?:19|20)\d\d\b/g)||[]).map(Number);
const CHILD=/\b(?:child(?:ren)?|infant|baby|toddler|teen(?:s|ager|agers|aged)?|juveniles?|girls?|boys?|minors?|(?:[1-9]|1[0-7])[- ]years?[- ]old)\b/i;
const plain=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').replace(/[‘’]/g,"'").toLowerCase();
/* true only when the FBI's own dates or ages show an adult at the time of the case */
function adult(x,late){
  if(/\b(?:[1-9]|1[0-7])[- ]years?[- ]old\b/i.test(x.details||''))return false;
  /* a poster can be years newer than the case, so for a missing person or a victim only the FBI's own case date counts */
  const when=Math.min(...years(x.description),...(late&&x.publication?years(x.publication.slice(0,4)):[]),9999),born=(x.dates_of_birth_used||[]).flatMap(years);
  if(born.length&&when<9999)return when-Math.max(...born)>18;
  if(/\b(?:now|today|current(?:ly)?|would be)\b/i.test(x.age_range||''))return false;
  const n=(String(x.age_range||'').match(/\b\d{1,2}\b/g)||[]).map(Number);
  return n.length>0&&Math.min(...n)>=18;
}
export function slim(x){
  if(!x||x.status&&x.status!=='na'||!x.title||/\b(?:captured|located|recovered|in custody|arrested)\b/i.test(x.title))return null;
  const url=fbi(x.url);if(!url)return null;
  const desc=text(x.description,700),dir=String(x.path||'').split('/').at(-2);let type=TYPE[dir]||(x.poster_classification==='missing'?'missing':x.poster_classification==='information'||x.person_classification==='Victim'?'info':'wanted');
  if(type==='missing'&&/\bdeceased\b/i.test(x.title+' '+desc))type='info';
  const o={id:String(x.uid),type,name:text(x.title,200),desc,url,
    pics:(x.images||[]).map(i=>[fbi(i.large||i.original),text(i.caption,160)]).filter(i=>i[0]).slice(0,8),
    office:(x.field_offices||[]).filter(s=>/^[a-z]{3,20}$/.test(s)),pub:/^\d{4}-\d\d-\d\d/.test(x.publication||'')?x.publication.slice(0,10):'',
    reward:text(x.reward_text,700),warn:text(x.warning_message,200),body:[text(x.details)],land:(x.possible_countries||[]).filter(s=>/^[A-Z]{3}$/.test(s))};
  /* missing and unidentified: a child unless shown otherwise. Cases seeking information: a victim not shown to be an adult, or any sign of a child. Wanted: only when the FBI's dates show a child. */
  const grown=adult(x,type==='wanted'||type==='info'&&x.person_classification!=='Victim'),aged=!!x.dates_of_birth_used?.length||/\b\d/.test(x.age_range||'');
  if(!grown&&(type==='missing'||type==='unid'||(type==='info'?aged||x.person_classification==='Victim'||CHILD.test(o.name+' '+desc+' '+o.body[0]):aged&&years((x.dates_of_birth_used||[]).join()).length))){o.min=1;return o}
  o.body.push(text(x.caution),text(x.remarks),text(x.additional_information));
  const ft=n=>Math.floor(n/12)+' ft '+n%12+' in',a=x.height_min,b=x.height_max;
  o.look=[['Sex',text(x.sex,20)],['Age',text(x.age_range,80)],['Height',a>0&&b>0?a===b?ft(a):ft(a)+' to '+ft(b):''],['Weight',text(x.weight,80)],['Build',text(x.build,60)],['Hair',text(x.hair_raw,100)],['Eyes',text(x.eyes_raw,60)],['Marks',text(x.scars_and_marks,500)]].filter(l=>l[1]);
  if(type==='wanted')o.aka=(x.aliases||[]).slice(0,20).map(s=>text(s,80)).filter(Boolean);
  return o;
}
/* ---------- one small request at a time ---------- */
const CLASS={missing:'missing',info:'information',wanted:'default'},KEEP=600,mem=new Map();   /* seconds an answer is shared; no older copy is ever served */
const words=q=>plain(q).split(/[^\p{L}\p{N}']+/u).filter(Boolean);
const shared=globalThis.caches?.default,keyOf=(request,k)=>new Request(new URL('/api/t/wanted_list/kept?'+k,request.url));
async function kept(request,k){
  const m=mem.get(k);if(m){if(m[1]>Date.now())return m[0];mem.delete(k)}
  try{const r=await shared?.match(keyOf(request,k));if(r)return await r.text()}catch{}
}
async function keep(request,k,body){
  if(mem.size>40)mem.delete(mem.keys().next().value);mem.set(k,[body,Date.now()+KEEP*1000]);
  try{await shared?.put(keyOf(request,k),new Response(body,{headers:{'content-type':'application/json','cache-control':'public, max-age='+KEEP}}))}catch{}
}
const send=(body,status=200)=>new Response(body,{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function list(P,env,request,H){
  const type=P.get('type')||'',office=P.get('office')||'',q=(P.get('q')||'').normalize('NFC').toLowerCase(),page=P.get('page')||'1',old=P.get('order')==='old',w=words(q);
  if(!/^(?:missing|wanted|info|unid)?$/.test(type)||!/^(?:[a-z]{5,14})?$/.test(office)||q.length>80||w.length>6||q&&w.join('').length<2||!/^[1-9]\d?$/.test(page))return H.json({error:'unknown filter'},400);
  /* mixed lists hold several kinds of entry, so they get a longer page */
  const size=type==='wanted'||type==='unid'||q?40:20,ask=new URLSearchParams({status:'na',pageSize:size,page,sort_on:'publication',sort_order:old?'asc':'desc'});
  if(CLASS[type])ask.set('poster_classification',CLASS[type]);if(office)ask.set('field_offices',office);
  if(type==='unid'||w.length)ask.set('title',(q.match(/[\p{L}\p{M}\p{N}'’]+/gu)||['doe']).join(' '));   /* letters, digits and apostrophes only */
  const k=ask+'&type='+type;
  const had=await kept(request,k);if(had)return send(had);
  if(await kept(request,'rest'))return send('{"error":"the FBI site refused a recent request, so it was not asked again"}',503);
  const r=await fetch('https://api.fbi.gov/wanted/v1/list?'+ask,{headers:{'user-agent':'Tracepoint',accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(8000)});
  if(r.status===403||r.status===429){r.body?.cancel();await keep(request,'rest','1');return send('{"error":"the FBI site refused this request"}',503)}
  if(!r.ok)throw Error('source');const d=await r.json();if(!Array.isArray(d.items)||!Number.isFinite(d.total))throw Error('source');
  const open=d.items.map(slim).filter(Boolean);
  /* the FBI matches loosely, so every filter is checked again on what is shown */
  const items=open.filter(x=>(!type||x.type===type)&&(!office||x.office.includes(office))&&(!w.length||(t=>w.every(s=>t.includes(s)))(plain([x.name,x.desc,...x.body].join('\n')))));
  const body=JSON.stringify({total:d.total,page:+page,pages:d.items.length?Math.min(99,Math.ceil(d.total/size)):+page,read:d.items.length,closed:d.items.length-open.length,at:new Date().toISOString(),items});
  await keep(request,k,body);return send(body);
}
export const routes={wanted_list:list};
