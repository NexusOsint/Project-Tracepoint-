/* Sensors and disasters, server side. Fixed hosts only.
   sensors_events?part=      open disasters from GDACS (part=gdacs), NASA EONET (part=eonet) or both, cut to what the page shows
   sensors_rad?lat&lon       Safecast volunteer radiation readings near a point, summed up (no user, device or exact position)
   sensors_aurora?lat&lon    NOAA aurora model at a point and up to 10 degrees towards the pole */
const SENS_MEM=new Map();
const sensReply=(b,ttl)=>new Response(JSON.stringify(b),{headers:{'content-type':'application/json; charset=utf-8','cache-control':ttl?'public, max-age='+ttl:'no-store','x-content-type-options':'nosniff'}});
async function sensCached(key,ttl,make){
  const m=SENS_MEM.get(key);if(m&&m.till>Date.now())return sensReply(m.body,ttl);
  const store=globalThis.caches?.default,at=new Request('https://sensors.cache.invalid/'+key);
  try{const c=await store?.match(at);if(c)return new Response(c.body,c)}catch{}
  const body=await make(),half=body.partial,t=half?5:ttl,out=sensReply(body,half?0:ttl);   // a half answer is kept for seconds only, so the page can ask again
  SENS_MEM.set(key,{body,till:Date.now()+t*1000});if(SENS_MEM.size>200)SENS_MEM.delete(SENS_MEM.keys().next().value);
  if(!half)try{await store?.put(at,out.clone())}catch{}
  return out;
}
async function sensBytes(u,ttl,ms=8000,max=2e6){
  const r=await fetch(u,{headers:{'user-agent':'Tracepoint',accept:'application/json'},cf:{cacheTtl:ttl,cacheEverything:true},signal:AbortSignal.timeout(ms)});
  if(!r.ok){await r.body?.cancel();throw Error('status '+r.status)}
  const got=r.body.getReader(),bits=[];let n=0;
  for(;;){const{done,value}=await got.read();if(done)break;n+=value.length;if(n>max){await got.cancel();throw Error('too large')}bits.push(value)}
  const all=new Uint8Array(n);n=0;for(const b of bits){all.set(b,n);n+=b.length}
  return all;
}
const sensText=async(...a)=>new TextDecoder().decode(await sensBytes(...a));
/* A good answer from one source is kept for six hours, and shown with its age when that source is down. */
async function sensKeep(key,make){
  const store=globalThis.caches?.default,at=new Request('https://sensors.cache.invalid/keep/'+key);
  try{const v={at:Date.now(),l:await make()};SENS_MEM.set('keep/'+key,v);try{await store?.put(at,sensReply(v,21600))}catch{}return v}
  catch(x){let v=SENS_MEM.get('keep/'+key);if(!v)try{v=await(await store?.match(at))?.json()}catch{}if(v&&Date.now()-v.at<216e5)return{...v,stale:true};throw x}
}
const sensNum=(v,max)=>/^-?\d{1,3}(\.\d{1,15})?$/.test(v||'')&&Math.abs(+v)<=max?+v+0:null;
const sensStr=(v,n=160)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';
const sensDay=s=>{const t=Date.parse(/Z$/.test(s||'')?s:s+'Z');return Number.isFinite(t)?t:null};
const sensWeb=(u,ok)=>{try{const x=new URL(u);return x.protocol==='https:'&&ok.test(x.hostname)?x.href:''}catch{return''}};
const GD={EQ:'quake',TC:'storm',FL:'flood',VO:'volcano',WF:'fire',DR:'drought',TS:'tsunami'};
const EO={wildfires:'fire',severeStorms:'storm',volcanoes:'volcano',floods:'flood',landslides:'landslide',drought:'drought',dustHaze:'dust',tempExtremes:'temperature',snow:'snow',manmade:'manmade',waterColor:'water',seaLakeIce:'ice',earthquakes:'quake'};
function sensGdacs(d){
  if(!Array.isArray(d?.features))throw Error('bad answer');
  return d.features.map(f=>{
    const p=f.properties||{},c=f.geometry?.coordinates||[];
    if(f.geometry?.type!=='Point'||!GD[p.eventtype]||!Number.isFinite(c[0])||!Number.isFinite(c[1]))return null;
    const own=sensStr(p.eventname,60),cs=(p.affectedcountries||[]).map(x=>sensStr(x?.countryname,60)).filter(Boolean).slice(0,30);
    return{src:'GDACS',id:p.eventtype+p.eventid,type:GD[p.eventtype],level:/^(Green|Orange|Red)$/.test(p.alertlevel)?p.alertlevel.toLowerCase():'',name:sensStr(p.name,200).replace(/, ,/g,','),own:p.eventtype==='DR'?'':own,lat:c[1],lon:c[0],
      from:sensDay(p.fromdate),to:sensDay(p.todate),current:String(p.iscurrent)==='true',text:/^Magnitude 0\s*$/.test(p.severitydata?.severitytext||'')?'':sensStr(p.severitydata?.severitytext).replace(/(\d)M,/,'$1,').replace(/Depth:([\d.]+)km/,(_,n)=>'depth '+Math.round(+n)+' km').replace(/(Green|Orange|Red) impact for forestfire in (\d+) ha/,(_,a,n)=>(+n).toLocaleString('en')+' hectares burned').replace(/in (\d+) km2/,(_,n)=>'over '+(+n).toLocaleString('en')+' km²'),
      countries:cs.length?cs:sensStr(p.country,300).split(',').map(s=>s.trim()).filter(Boolean),url:sensWeb(p.url?.report,/^(www\.)?gdacs\.org$/)};
  }).filter(Boolean);
}
function sensEonet(d){
  if(!Array.isArray(d?.events))throw Error('bad answer');
  return d.events.map(e=>{
    const g=e.geometry?.at?.(-1),c=g?.type==='Polygon'?g.coordinates?.[0]?.[0]:g?.coordinates,type=EO[e.categories?.[0]?.id];
    if(!type||!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1]))return null;
    const name=sensStr(e.title,120),n=g.magnitudeValue,u=sensStr(g.magnitudeUnit,12);
    return{src:'NASA EONET',id:sensStr(e.id,30),type:/^(prescribed fire|rx\b)/i.test(name)||/\bRX\b/i.test(name)?'burn':type,level:'',name:name.replace(/^(Prescribed Fire|Wildfire) (?=\S)/i,''),own:'',lat:c[1],lon:c[0],from:sensDay(e.geometry[0].date),to:sensDay(g.date),current:true,
      text:Number.isFinite(n)&&n>0?n.toLocaleString('en')+' '+({'NM^2':'square nautical miles',kts:'knots of wind'}[u]||u):'',countries:[],
      url:(e.sources||[]).map(s=>sensWeb(s?.url,/(^|\.)(si\.edu|nasa\.gov|noaa\.gov|gdacs\.org|usgs\.gov|navy\.mil|natice\.noaa\.gov)$/)).find(Boolean)||''};
  }).filter(Boolean);
}
async function sensEvents(P,env,rq,{json}){
  const part=/^(gdacs|eonet)$/.test(P.get('part')||'')?P.get('part'):'';   // asked for one by one, so a hanging source does not hold up the other
  return sensCached('events/'+part,600,async()=>{
    const day=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10),G='https://www.gdacs.org/gdacsapi/api/events/geteventlist/';
    const J=(k,u,f)=>sensKeep(k,async()=>f(JSON.parse(await sensText(u,600))));
    /* the first list is only the newest 100, mostly small fires, so the serious ones are asked for on their own */
    const all=[['GDACS (newest events)','gdacs',()=>J('new',G+'EVENTS4APP',sensGdacs)],['GDACS (serious alerts)','gdacs',()=>J('serious',G+`SEARCH?eventlist=EQ;TC;FL;VO;WF;DR&alertlevel=orange;red&fromdate=${day(-30)}&todate=${day(1)}`,sensGdacs)],['NASA EONET','eonet',()=>J('eonet','https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=60',sensEonet)]].filter(x=>!part||x[1]===part);
    const N=all.map(x=>x[0]),R=await Promise.allSettled(all.map(x=>x[2]()));
    if(R.every(x=>x.status==='rejected'))throw Error('none');
    const seen=new Set(),events=R.flatMap(x=>x.value?.l||[]).filter(e=>!seen.has(e.src+e.id)&&seen.add(e.src+e.id));
    const failed=N.filter((_,i)=>R[i].status==='rejected'),stale=N.map((name,i)=>R[i].value?.stale?{name,at:R[i].value.at}:null).filter(Boolean);
    return{at:Date.now(),events,failed,stale,partial:failed.length+stale.length>0};
  }).catch(()=>json({error:'The disaster lists did not answer'},502));
}
const sensKm=(a,b,c,d)=>{const r=Math.PI/180,x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(x)))};
/* Only bGeigie survey logs are turned into a dose: they share one tube (LND 7317, 334 counts a minute for 1 microsievert an hour).
   Fixed stations use other tubes, so their counts cannot be compared and are left out. */
function sensSum(l,la,lo){
  const v=l.map(x=>x.value/334).sort((a,b)=>a-b),q=p=>+v[Math.min(v.length-1,Math.floor(p*v.length))].toFixed(3),t=l.map(x=>Date.parse(x.captured_at));
  return{n:l.length,mid:q(.5),low:q(.05),high:q(.95),from:Math.min(...t),to:Math.max(...t),within:Math.max(1,Math.ceil(l.reduce((m,x)=>Math.max(m,sensKm(la,lo,x.latitude,x.longitude)),0)))};
}
async function sensRad(P,env,rq,{json}){
  let la=sensNum(P.get('lat'),90),lo=sensNum(P.get('lon'),180);if(la===null||lo===null)return json({error:'Enter a valid position'},400);
  la=+la.toFixed(2);lo=+lo.toFixed(2);
  return sensCached(`rad/${la}/${lo}`,86400,async()=>{
    const back=y=>new Date(Date.now()-y*365.25*864e5).toISOString().slice(0,10);
    const end=Date.now()+15000;   // three slow steps in a row must still end before the page gives up at 20 s
    const ask=async q=>{const ms=Math.min(8000,end-Date.now());if(ms<1000)throw Error('no time left');const d=JSON.parse(await sensText(`https://api.safecast.org/measurements.json?latitude=${la}&longitude=${lo}&per_page=300&${q}`,86400,ms));if(!Array.isArray(d))throw Error('bad answer');
      return d.filter(x=>x.unit==='cpm'&&x.devicetype_id==null&&x.measurement_import_id!=null&&x.value>0&&x.value<1e6&&Date.parse(x.captured_at)>1.29e12&&Date.parse(x.captured_at)<Date.now()+864e5&&Number.isFinite(x.latitude)&&Number.isFinite(x.longitude))};
    /* a wide search over a busy area can hang at the source, so it only runs when the narrow one found little */
    const A=await Promise.allSettled([ask('distance=3000&captured_after='+back(4)),ask('distance=10000')]);
    const more=async q=>A.push((await Promise.allSettled([ask(q)]))[0]);
    if(A[0].status==='rejected')await more('distance=1000&captured_after='+back(3));
    else if(A[0].value.length<60)await more('distance=10000&captured_after='+back(3));
    if(A.every(x=>x.status==='fulfilled'&&!x.value.length))await more('distance=50000');
    let bad=A.filter(x=>x.status==='rejected').length,l=A.flatMap(x=>x.value||[]);
    if(!l.length&&bad)throw Error('no answer');
    const seen=new Set();l=l.filter(x=>!seen.has(x.id)&&seen.add(x.id));
    const cut=Date.now()-3*365.25*864e5,now=l.filter(x=>Date.parse(x.captured_at)>=cut),old=l.filter(x=>Date.parse(x.captured_at)<cut);
    return{at:Date.now(),recent:now.length?sensSum(now,la,lo):null,older:old.length?sensSum(old,la,lo):null,partial:bad>0&&!now.length};
  }).catch(()=>json({error:'Safecast did not answer'},502));
}
async function sensAurora(P,env,rq,{json}){
  let la=sensNum(P.get('lat'),90),lo=sensNum(P.get('lon'),180);if(la===null||lo===null)return json({error:'Enter a valid position'},400);
  la=Math.round(la);lo=(Math.round(lo)+360)%360;
  return sensCached(`aurora/${la}/${lo}`,300,async()=>{
    /* The file is 900 KB of [longitude, latitude, chance] in order. Halving the search on the raw bytes and reading one short
       stretch as text is far cheaper than parsing it all. */
    const s=await sensBytes('https://services.swpc.noaa.gov/json/ovation_aurora_latest.json',300),dec=new TextDecoder(),cut=(a,b)=>dec.decode(s.subarray(a,b)),pick=k=>cut(0,400).match(new RegExp('"'+k+'": ?"([^"]{10,30})"'))?.[1]||null;
    let a=0,b=s.length;while(b-a>400){const m=(a+b)>>1,g=cut(m,m+60).match(/\[(\d+), ?-?\d+, ?\d+\]/);if(!g||+g[1]>=lo)b=m;else a=m}
    const part=cut(a,a+5000),at=y=>{const m=part.match(new RegExp(`\\[${lo}, ?${y}, ?(\\d+)\\]`));return m?+m[1]:null};
    const here=at(la),dir=la<0?-1:1;let best={v:here??0,deg:0},near=here??0;
    for(let i=1;i<=10&&Math.abs(la+dir*i)<=90;i++){const v=at(la+dir*i)??0;if(i<=5)near=Math.max(near,v);if(v>best.v)best={v,deg:i}}
    if(here===null)throw Error('bad answer');
    return{here,near,best,time:sensDay(pick('Forecast Time'))};
  }).catch(()=>json({error:'NOAA did not answer'},502));
}
export const routes={sensors_events:sensEvents,sensors_rad:sensRad,sensors_aurora:sensAurora};
