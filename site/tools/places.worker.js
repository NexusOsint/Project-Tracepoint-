/* Places map, server side. Fixed hosts only. Served by the site's worker as /api/t/geo and /api/t/nearby.
   geo?q=text            forward search   -> {results:[{name,label,lat,lon,type,bbox:[w,s,e,n]|null}],source,attribution}
   geo?lat=..&lon=..     reverse lookup   -> same shape
   nearby?lat=..&lon=..&radius=250|500|1000|2000&kinds=transport,police
                         -> {results:[{id,kind,name,type,lat,lon,info}],capped:[kind],partial,radius,source,attribution}
   PLACES_OFF, optional setting: comma list of nominatim, photon, overpass. Switches a source off without a code change,
   which the Nominatim policy asks for. */
const PLACES_CREDIT='© OpenStreetMap contributors, ODbL';
const PLACES_MEM=new Map(),PLACES_NEXT={},PLACES_WAIT={},PLACES_STOP={};
const placesOff=(env,k)=>String(env?.PLACES_OFF||'').toLowerCase().split(/[\s,]+/).includes(k);
class PlacesErr extends Error{constructor(m,s=502){super(m);this.status=s}}
/* One request a second for each source. A Worker can run in several copies at once, so this holds per copy;
   the cache in front keeps the real rate far lower. */
async function placesTurn(k){
  if((PLACES_STOP[k]||0)>Date.now())throw new PlacesErr('limit',503);
  if((PLACES_WAIT[k]||0)>=4)throw new PlacesErr('busy',503);
  PLACES_WAIT[k]=(PLACES_WAIT[k]||0)+1;
  try{const now=Date.now(),at=Math.max(now,PLACES_NEXT[k]||0);PLACES_NEXT[k]=at+1100;if(at>now)await new Promise(r=>setTimeout(r,at-now))}finally{PLACES_WAIT[k]--}
}
async function placesGet(k,url,ms){
  await placesTurn(k);
  if((PLACES_STOP[k]||0)>Date.now())throw new PlacesErr('limit',503);      // it may have said stop while this one waited
  const r=await fetch(url,{headers:{'user-agent':'Tracepoint','accept':'application/json'},signal:AbortSignal.timeout(ms)});
  if(!r.ok){
    await r.body?.cancel();const no=r.status===429||r.status===403;
    if(no)PLACES_STOP[k]=Date.now()+Math.min(86400,Math.max(60,+r.headers.get('retry-after')||0))*1000;   // told to stop, so stop for a while
    throw new PlacesErr(no?'limit':'status '+r.status);
  }
  const got=r.body.getReader(),bits=[];let n=0;
  for(;;){const{done,value}=await got.read();if(done)break;n+=value.length;if(n>3e6){await got.cancel();throw new PlacesErr('too large')}bits.push(value)}
  return JSON.parse(await new Blob(bits).text());
}
const placesReply=(b,ttl)=>new Response(JSON.stringify(b),{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age='+ttl,'x-content-type-options':'nosniff'}});
/* Answers are kept in this copy's memory and in Cloudflare's cache. Failures are never kept. */
async function placesCached(key,ttl,make){
  const m=PLACES_MEM.get(key);if(m&&m.till>Date.now())return placesReply(m.body,ttl);
  const store=globalThis.caches?.default,at=new Request('https://places.cache.invalid/'+key);
  try{const c=await store?.match(at);if(c)return new Response(c.body,c)}catch{}
  const body=await make();if(body.partial)ttl=300;const out=placesReply(body,ttl);
  PLACES_MEM.set(key,{body,till:Date.now()+ttl*1000});if(PLACES_MEM.size>300)PLACES_MEM.delete(PLACES_MEM.keys().next().value);
  try{await store?.put(at,out.clone())}catch{}
  return out;
}
const placesNum=(v,max)=>/^-?\d{1,3}(\.\d{1,15})?$/.test(v||'')&&Math.abs(+v)<=max?+v+0:null;
const placesStr=(v,n=200)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
const placesBox=(w,s,e,n)=>[w,s,e,n].every(x=>Number.isFinite(x))&&s<=n?[w,s,e,n]:null;
/* A tapped point is not a reason to show someone's front door: unless the answer is a named place, the house number is left out. */
function placesNominatim(l,reverse){
  return l.map(x=>{
    const lat=+x.lat,lon=+x.lon,a=x.address||{},b=(x.boundingbox||[]).map(Number),named=placesStr(x.name);let label=placesStr(x.display_name,400);
    if(reverse&&!named&&a.house_number)label=label.split(', ').filter(p=>p!==a.house_number).join(', ');
    return{name:named||label.split(',')[0]||'Unnamed place',label,lat,lon,type:placesStr(String(x.type==='yes'?x.category:x.type||x.category||'')).replace(/_/g,' '),bbox:b.length===4?placesBox(b[2],b[0],b[3],b[1]):null};
  }).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.label);
}
function placesPhoton(d,reverse){
  if(!Array.isArray(d?.features))throw new PlacesErr('bad answer');
  return d.features.map(f=>{
    const p=f.properties||{},c=f.geometry?.coordinates||[],e=p.extent,street=[!(reverse&&!p.name)&&p.housenumber,p.street].filter(Boolean).join(' ');
    const label=[p.name,street,p.district,p.city,p.state,p.postcode,p.country].map(x=>placesStr(x)).filter((x,i,a)=>x&&a.indexOf(x)===i).join(', ');
    return{name:placesStr(p.name)||street||label.split(',')[0],label,lat:+c[1],lon:+c[0],type:placesStr(String(p.osm_value==='yes'?p.osm_key:p.osm_value||p.type||'')).replace(/_/g,' '),
      bbox:Array.isArray(e)&&e.length===4?placesBox(+e[0],Math.min(+e[1],+e[3]),+e[2],Math.max(+e[1],+e[3])):null};
  }).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.label);
}
async function placesGeo(P,env,json){
  const q=placesStr(P.get('q')||'',201).replace(/\s+/g,' '),rev=!P.has('q');let la,lo;
  if(rev){la=placesNum(P.get('lat'),90);lo=placesNum(P.get('lon'),180);if(la===null||lo===null)return json({error:'Enter a place or a valid position'},400);la=la.toFixed(5);lo=lo.toFixed(5)}
  else if(q.length<2||q.length>200)return json({error:'Enter between 2 and 200 characters'},400);
  const N='https://nominatim.openstreetmap.org/',H='https://photon.komoot.io/',e=encodeURIComponent;
  const jobs=[
    ['nominatim','OpenStreetMap Nominatim',async()=>{
      const d=await placesGet('nominatim',rev?`${N}reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${la}&lon=${lo}`:`${N}search?format=jsonv2&addressdetails=1&limit=10&accept-language=en&q=${e(q)}`,8000);
      if(rev){if(d?.error)return/geocode/i.test(JSON.stringify(d.error))?[]:Promise.reject(new PlacesErr('bad answer'));return placesNominatim([d],true)}
      if(!Array.isArray(d))throw new PlacesErr('bad answer');return placesNominatim(d,false);
    }],
    ['photon','Photon by komoot',async()=>placesPhoton(await placesGet('photon',rev?`${H}reverse?lang=en&limit=1&lat=${la}&lon=${lo}`:`${H}api?lang=en&limit=10&q=${e(q)}`,8000),rev)]
  ].filter(j=>!placesOff(env,j[0]));
  if(!jobs.length)return json({error:'Place search is switched off'},503);
  try{
    return await placesCached('geo/'+(rev?`r/${la}/${lo}`:'q/'+e(q.toLowerCase())),86400*7,async()=>{
      const failed=[];let none=null;
      for(const[,name,run]of jobs){
        try{const results=await run(),b={results,source:name,attribution:PLACES_CREDIT};if(results.length)return b;none??=b;if(rev)return b}
        catch(x){failed.push(name+(x?.message==='limit'?' is at its limit':x?.message==='busy'?' is busy':' did not answer'))}
      }
      if(none&&!failed.length)return none;
      throw new PlacesErr(failed.join(' and ')+(none?`, and ${none.source} found nothing`:''));
    });
  }catch(x){return json({error:x instanceof PlacesErr?x.message:'Place search did not answer'},502)}
}
/* What each category means in OpenStreetMap tags. The visitor picks a category name; the tags never come from outside. */
const PLACES_KINDS={
  transport:{railway:['station','halt','tram_stop','subway_entrance'],public_transport:['station'],amenity:['bus_station','ferry_terminal'],aeroway:['aerodrome','helipad','terminal'],highway:['bus_stop']},
  government:{office:['government','diplomatic'],amenity:['townhall','courthouse']},
  police:{amenity:['police','fire_station'],emergency:['ambulance_station']},
  health:{amenity:['hospital','clinic'],healthcare:['hospital']},
  school:{amenity:['school','college','university']},
  mast:{man_made:['mast','tower','communications_tower','antenna']},
  cctv:{man_made:['surveillance']},
  landmark:{tourism:['attraction','museum','viewpoint'],historic:['monument','memorial','castle','ruins','archaeological_site'],man_made:['lighthouse','obelisk'],amenity:['place_of_worship']}
};
const PLACES_CAP=80,PLACES_RADII=[250,500,1000,2000];
function placesQuery(kinds,la,lo,r){
  const a=`(around:${r},${la},${lo})`;
  return'[out:json][timeout:7][maxsize:134217728];'+kinds.map(k=>'('+Object.entries(PLACES_KINDS[k]).map(([t,v])=>`nwr["${t}"~"^(${v.join('|')})$"]${a};`).join('')+`);out center tags qt ${PLACES_CAP+1};`).join('');
}
const placesKind=(t,kinds)=>{for(const k of kinds)for(const[key,v]of Object.entries(PLACES_KINDS[k]))if(v.includes(t[key]))return[k,t[key]];return null};
function placesNear(d,kinds){
  if(!Array.isArray(d?.elements))throw new PlacesErr('bad answer');
  const seen=new Set(),n={},out=[];
  for(const x of d.elements){
    const t=x.tags||{},k=placesKind(t,kinds),lat=x.lat??x.center?.lat,lon=x.lon??x.center?.lon,id=x.type+'/'+x.id;
    if(!k||!Number.isFinite(lat)||!Number.isFinite(lon)||seen.has(id)||!/^(node|way|relation)\/\d+$/.test(id))continue;
    seen.add(id);n[k[0]]=(n[k[0]]||0)+1;if(n[k[0]]>PLACES_CAP)continue;
    const info={},keep={operator:'Operator',network:'Network',height:'Height','tower:type':'Tower type','surveillance:type':'Device','camera:type':'Camera','camera:direction':'Points to',surveillance:'Watches',start_date:'Since'};
    for(const[tag,s]of Object.entries(keep))if(t[tag])info[s]=placesStr(t[tag],80).replace(/_/g,' ');
    out.push({id,kind:k[0],name:placesStr(t['name:en']||t.name||'',120),type:k[1]==='surveillance'?'CCTV device':k[1].replace(/_/g,' '),lat,lon,info});
  }
  return{results:out,capped:Object.keys(n).filter(k=>n[k]>PLACES_CAP),partial:!!d.remark};
}
async function placesNearby(P,env,json){
  const la=placesNum(P.get('lat'),90),lo=placesNum(P.get('lon'),180),r=+P.get('radius'),kinds=Object.keys(PLACES_KINDS).filter(k=>(P.get('kinds')||'').split(',').includes(k));
  if(la===null||lo===null)return json({error:'Enter a valid position'},400);
  if(!PLACES_RADII.includes(r))return json({error:'Choose a radius of 250, 500, 1000 or 2000 metres'},400);
  if(!kinds.length)return json({error:'Choose at least one category'},400);
  if(placesOff(env,'overpass'))return json({error:'The nearby search is switched off'},503);
  const a=la.toFixed(4),b=lo.toFixed(4);            // about 10 m, so repeat looks at one spot share an answer
  try{
    return await placesCached(`near/${a}/${b}/${r}/${kinds.join('-')}`,86400,async()=>{
      const u='https://overpass.private.coffee/api/interpreter?data='+encodeURIComponent(placesQuery(kinds,a,b,r)),t=Date.now();let raw;
      /* this server often turns away one request and takes the next, so a quick failure gets one more go */
      try{raw=await placesGet('overpass',u,8000)}catch(x){if(['limit','busy','too large'].includes(x?.message)||Date.now()-t>4000)throw x;raw=await placesGet('overpass',u,8000)}
      const d=placesNear(raw,kinds);
      if(d.partial&&!d.results.length)throw new PlacesErr('The nearby search ran out of time. Try a smaller radius.');
      return{...d,radius:r,source:'Overpass API by Private.coffee',attribution:PLACES_CREDIT};
    });
  }catch(x){const m=x?.message;return json({direct:{query:placesQuery(kinds,a,b,r),tags:Object.fromEntries(kinds.map(k=>[k,PLACES_KINDS[k]])),cap:PLACES_CAP},error:m==='limit'||m==='busy'?'The Overpass server is busy. Try again in a minute.':m?.startsWith('The nearby')?m:'The Overpass server did not answer'},502)}
}
export const routes={geo:(P,env,request,H)=>placesGeo(P,env,H.json),nearby:(P,env,request,H)=>placesNearby(P,env,H.json)};
