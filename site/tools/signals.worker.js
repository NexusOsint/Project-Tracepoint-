/* Aircraft, ships and satellites, server side. Three fixed sources, see NOTES.md.
   signals_air?lat=&lon=   live aircraft within about 280 km of the nearest whole degree, adsb.lol (ODbL)
   signals_sea?lat=&lon=   ships, Fintraffic Digitraffic (CC BY 4.0). Finnish waters only, one copy for everyone.
   signals_sats            orbits of the brightest satellites, CelesTrak
   Positions are rounded to a whole degree so that everyone looking at the same region shares one saved answer. The page picks 50, 100 or 200 km out of it.
   Owner fields, registrations, hex codes, MMSI and IMO numbers are never passed on, and privacy-flagged aircraft,
   light aircraft call signs and pleasure craft are removed here, before anything reaches a browser.
   Written to be cheap on a first call too (test/cpu.mjs): few patterns, plain checks first, no field read that is not used. */
const MEM=new Map(),STOP={},LEFT={};
const SEA={s:58,n:66.2,w:16.5,e:30.8};
class Say extends Error{constructor(m,s=502){super(m);this.status=s}}
const num=(v,max)=>/^-?\d{1,3}(\.\d{1,15})?$/.test(v||'')&&Math.abs(+v)<=max?+v+0:null;
const fin=v=>typeof v==='number'&&Number.isFinite(v)?v:null,r4=v=>Math.round(v*1e4)/1e4;
const str=(v,n)=>typeof v==='string'?(/[\u0000-\u001f\u007f@]|\s\s/.test(v)?v.replace(/[\u0000-\u001f\u007f@]/g,' ').replace(/\s+/g,' '):v).trim().slice(0,n):'';
const send=(text,ttl)=>new Response(text,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age='+ttl,'x-content-type-options':'nosniff'}});
function spot(P){
  const la=num(P.get('lat'),90),lo=num(P.get('lon'),180);if(la===null||lo===null)throw new Say('Enter a valid position',400);
  const w=Math.round(lo);return{la:Math.round(la)+0,lo:w===-180?180:w+0};
}
const read=(t,who)=>{try{const d=JSON.parse(t);if(d&&typeof d==='object')return d}catch{}throw new Say(who+' sent an answer we could not read')};
const CACHE=()=>globalThis.caches?.default,at=k=>new Request('https://signals.cache.invalid/v2/'+k);
/* A source told us to stop: remember it here and in Cloudflare's cache, so other copies of this code do not keep asking either. */
async function halt(who,kind,secs,wait){
  STOP[who]={kind,till:Date.now()+secs*1000,back:Date.now()+wait*1000};try{await CACHE()?.put(at('stop/'+who),send(JSON.stringify(STOP[who]),secs))}catch{}
}
function words(who,kind,back){
  if(kind!=='limit')return kind==='refused'?`${who} is refusing our server at the moment`:`${who} did not answer`;
  const s=(back-Date.now())/1000;
  return s>5400?`${who} allows a set number of free requests a day, shared with other sites that use the same network, and today's are used up. It should be back in about ${Math.round(s/3600)} hours`:`${who} has had too many requests from our network. ${s>90?`Try again in about ${Math.round(s/60)} minutes`:'Try again in a minute'}`;
}
async function take(who,url,max,headers={}){
  let stop=STOP[who];if(!(stop?.till>Date.now()))try{const c=await CACHE()?.match(at('stop/'+who));if(c)stop=STOP[who]=await c.json()}catch{}
  if(stop?.till>Date.now())throw new Say(words(who,stop.kind,stop.back),503);
  /* no answer at all: leave it alone for a minute, or ten for CelesTrak, which asks for that */
  const quiet=async()=>{await halt(who,'silent',who==='CelesTrak'?600:60,0);return new Say(`${who} did not answer`)};
  let r;try{r=await fetch(url,{headers:{'user-agent':'Tracepoint','accept-encoding':'gzip',...headers},redirect:'manual',signal:AbortSignal.timeout(8000)})}catch{throw await quiet()}
  const left=r.headers.get('x-ratelimit-remaining'),reset=+r.headers.get('x-ratelimit-reset')||0;if(left!==null&&reset)LEFT[who]={left:+left||0,reset};
  if(!r.ok){
    await r.body?.cancel();const wait=Math.min(86400,+r.headers.get('retry-after')||reset),limit=r.status===429;
    if(limit||r.status===403)await halt(who,limit?'limit':'refused',Math.min(1800,Math.max(60,wait||(limit?60:1800))),wait);
    else throw await quiet();
    throw new Say(words(who,STOP[who].kind,STOP[who].back),503);
  }
  const got=r.body.getReader(),bits=[];let n=0;
  for(;;){
    let v;try{v=await got.read()}catch{throw await quiet()}if(v.done)break;
    n+=v.value.length;if(n>max){await got.cancel();throw new Say(who+' sent too much data')}bits.push(v.value);
  }
  return new Blob(bits).text();
}
/* One saved answer per region, kept as finished text in this copy's memory and in Cloudflare's cache, so a repeat visit costs almost no processor time.
   fresh: seconds before asking again. keep: seconds an old copy may still be shown, marked old, if the source fails.
   Returns {t: time saved, text}, and the value too (val) when hold is set, so that it need not be read again. */
async function cached(key,fresh,keep,make,hold){
  const now=Date.now();let old=MEM.get(key);
  if(!old||now-old.t>=fresh()*1000)try{const c=await CACHE()?.match(at(key)),t=+c?.headers.get('x-saved');if(t&&!(old?.t>=t))MEM.set(key,old={t,text:await c.text()})}catch{}
  if(old&&now-old.t<fresh()*1000)return old;
  try{
    const val=await make(),x={t:now,text:JSON.stringify(val)};if(hold)x.val=val;MEM.delete(key);MEM.set(key,x);if(MEM.size>60)MEM.delete(MEM.keys().next().value);
    try{const r=send(x.text,Math.max(fresh(),keep));r.headers.set('x-saved',now);await CACHE()?.put(at(key),r)}catch{}
    return x;
  }catch(e){if(old&&now-old.t<keep*1000)return{t:old.t,text:'{"old":true,'+old.text.slice(1)};throw e}
}
const secs=n=>()=>n,ttl=(x,f)=>Math.max(15,Math.min(f,Math.round(f-(Date.now()-x.t)/1000)));
const guard=f=>async(P,env,request,H)=>{try{return await f(P,env)}catch(e){if(e instanceof Say)return H.json({error:e.message},e.status);throw e}};


/* ---------- aircraft ---------- */
/* Airline, military and state call signs: three letters, a digit, then up to four more letters or digits. A light aircraft
   sends its registration instead, which leads to its owner, so anything else is withheld. If the source does not say what the
   registration is, we cannot rule out that the call sign is one, so that is withheld too, for military aircraft as well.
   An aircraft without a name to show may be somebody's own: it is left out on the ground, and its position is rounded to about 1 km. */
const FLIGHT=/^[A-Z]{3}\d[A-Z0-9]{0,4}$/,MILCS=/^[A-Z]{2,7}\d[A-Z0-9]{0,5}$/,TYPE=/^[A-Z0-9]{2,4}$/,LIGHT={A1:1,B1:1,B2:1,B4:1,B6:1},CAT=new Set([...'ABD'].flatMap(c=>[...'01234567'].map(n=>c+n)));
const SQ={7500:1,7600:1,7700:1,7000:1,1200:1,2000:1},EM={general:1,lifeguard:1,minfuel:1,nordo:1,unlawful:1,downed:1},HOW={mlat:'mlat',tisb_icao:'tisb',tisb_other:'tisb',tisb_trackfile:'tisb',adsr_icao:'tisb',adsr_other:'tisb'};
const own=(r,cs)=>{const n=r.replace(/[^a-z\d]/gi,'').toUpperCase();return n.startsWith(cs)||cs.startsWith(n)};
function plane(a){
  const f=+a.dbFlags||0,la=a.lat,lo=a.lon,hex=a.hex,t=a.t,c=a.category,age=a.seen_pos??a.seen??0;
  if(f&12||typeof hex!=='string'||hex[0]==='~'||typeof la!=='number'||typeof lo!=='number'||!(age<=90)||t==='TWR'||t==='GND')return null;          // 4 PIA, 8 LADD, ~ not a real address, TWR and GND are masts and vehicles
  const cat=CAT.has(c)?c:'',mil=(f&1)===1,gnd=a.alt_baro==='ground',r=a.r;if(!cat&&typeof c==='string'&&c[0]==='C')return null;                       // C is a vehicle or an obstacle
  let cs=typeof a.flight==='string'?a.flight.trim():'';
  if(cs&&!((mil?MILCS:FLIGHT).test(cs)&&typeof r==='string'&&r!==''&&!own(r,cs)&&(mil||!LIGHT[cat])))cs='';
  const named=mil||cs!=='';if(!named&&gnd)return null;
  const q=named?1e4:100,alt=a.alt_baro,gs=a.gs,trk=a.track??a.true_heading,vr=a.baro_rate??a.geom_rate;
  return{cs,t:typeof t==='string'&&TYPE.test(t)?t:'',mil,cat,la:Math.round(la*q)/q,lo:Math.round(lo*q)/q,gnd,alt:typeof alt==='number'?alt:null,gs:typeof gs==='number'?gs:null,trk:typeof trk==='number'?trk:null,vr:typeof vr==='number'?vr:null,
    sq:SQ[a.squawk]===1?String(a.squawk):'',em:EM[a.emergency]===1?a.emergency:'',age:Math.round(age),how:HOW[a.type]||'adsb'};
}
/* Saved for 3 minutes. When the source says few requests are left today, the rest are spread out, up to 15 minutes. */
const pace=()=>{const l=LEFT['adsb.lol'];return l&&l.left<200?Math.min(900,Math.max(180,Math.round(l.reset/(l.left+1)))):180};
async function air(P){
  /* far enough for 200 km around any point that rounds to this whole degree, in nautical miles */
  const{la,lo}=spot(P),far=Math.ceil((201+Math.hypot(55.9,55.9*Math.cos(la*Math.PI/180)))/1.852),x=await cached(`air/${la}/${lo}`,pace,1200,async()=>{
    const d=read(await take('adsb.lol',`https://api.adsb.lol/v2/point/${la}/${lo}/${far}`,4e6),'adsb.lol');if(!Array.isArray(d.ac))throw new Say('adsb.lol sent an answer we could not read');
    let ac=[];for(const a of d.ac){const p=plane(a);if(p)ac.push(p)}const all=ac.length,t=fin(d.now);
    if(all>1500){const c=Math.cos(la*Math.PI/180)**2;ac=ac.map(p=>[(p.la-la)**2+c*(p.lo-lo)**2,p]).sort((a,b)=>a[0]-b[0]).filter((q,i)=>i<1500||q[1].em||/^7[567]/.test(q[1].sq)).map(q=>q[1])}
    return{at:t?(t<1e11?t*1000:t):Date.now(),cut:all>ac.length,ac};
  });
  return send(x.text,ttl(x,120));
}

/* ---------- ships ---------- */
const FLAG=new Map('Albania:201|Andorra:202|Austria:203|Azores (Portugal):204|Belgium:205|Belarus:206|Bulgaria:207|Cyprus:209,210,212|Germany:211,218|Georgia:213|Moldova:214|Malta:215,229,248,249,256|Armenia:216|Denmark:219,220|Spain:224,225|France:226,227,228|Finland:230|Faroe Islands:231|United Kingdom:232,233,234,235|Gibraltar:236|Greece:237,239,240,241|Croatia:238|Morocco:242|Netherlands:244,245,246|Italy:247|Ireland:250|Iceland:251|Luxembourg:253|Monaco:254|Madeira (Portugal):255|Norway:257,258,259|Poland:261|Montenegro:262|Portugal:263|Romania:264|Sweden:265,266|Slovakia:267|Switzerland:269|Czechia:270|Turkey:271|Ukraine:272|Russia:273|North Macedonia:274|Latvia:275|Estonia:276|Lithuania:277|Slovenia:278|Serbia:279|Greenland:331|Antigua and Barbuda:304,305|Curacao:306|Aruba:307|Bahamas:308,309,311|Bermuda:310|Belize:312|Barbados:314|Canada:316|Cayman Islands:319|Dominica:325|Honduras:335|United States:338,366,367,368,369|Jamaica:339|Saint Kitts and Nevis:341|Mexico:345|Panama:351,352,353,354,355,356,357,370,371,372,373,374|Saint Vincent and the Grenadines:375,376,377|British Virgin Islands:378|Saudi Arabia:403|Azerbaijan:423|China:412,413,414|Taiwan:416|India:419|Iran:422|Israel:428|Japan:431,432|Turkmenistan:434|Kazakhstan:436|South Korea:440,441|North Korea:445|Lebanon:450|Mongolia:457|United Arab Emirates:470|Hong Kong:477|Australia:503|New Zealand:512|Cambodia:514,515|Cook Islands:518|Indonesia:525|Malaysia:533|Marshall Islands:538|Niue:542|Philippines:548|Palau:511|Singapore:563,564,565,566|Thailand:567|Tuvalu:572|Viet Nam:574|Vanuatu:576,577|South Africa:601|Cameroon:613|Comoros:616,620|Gabon:626|Equatorial Guinea:631|Liberia:636,637|Sao Tome and Principe:668|Sierra Leone:667|Togo:671|Tanzania:674,677|Brazil:710'.split('|').flatMap(x=>{const i=x.lastIndexOf(':');return x.slice(i+1).split(',').map(m=>[m,x.slice(0,i)])}));
const KIND={31:'Towing',32:'Towing',33:'Dredger',34:'Diving support',35:'Military',50:'Pilot',51:'Search and rescue',52:'Tug',53:'Port tender',54:'Anti-pollution',55:'Law enforcement',58:'Medical transport'},TENS={2:'Wing in ground craft',4:'High speed craft',6:'Passenger',7:'Cargo',8:'Tanker',9:'Other'};
/* Left out: fishing (30), sailing (36) and pleasure craft (37), boats that do not say what they are (0 to 19, 38, 39), passenger, cargo, tanker
   and fast craft too small to be real ones, any other unclear craft under 24 m or with no length, and names that say yacht. */
const YACHT=/\b[SM]\/?Y\b|YACHT/i,hide=(t,len,name)=>t<20||t===30||(t>35&&t<40)||(!KIND[t]&&len<([4,6,7,8].includes(Math.floor(t/10))?12:24))||(len<100&&YACHT.test(name));
async function sea(P){
  const{la,lo}=spot(P);if(la<SEA.s-2||la>SEA.n+2||lo<SEA.w-4||lo>SEA.e+4)return send('{"covered":false}',86400);
  const B='https://meri.digitraffic.fi/api/ais/v1/',H={'digitraffic-user':'Tracepoint'};
  /* The ship list (names, kinds) is read once in half an hour, in a call of its own, to stay within the processor time of one call:
     that call answers {more:true} and the page asks again with full=1. */
  let made=false;const v=await cached('ships',secs(1800),86400,async()=>{made=true;
      const o={},l=read(await take('Digitraffic',B+'vessels',4e6,H),'Digitraffic');if(!Array.isArray(l))throw new Say('Digitraffic sent an answer we could not read');
      for(const v of l){const len=(v.referencePointA|0)+(v.referencePointB|0),t=v.shipType|0;if(!hide(t,len,v.name))o[v.mmsi]=[str(v.name,24),t,len,str(v.destination,24),v.draught>0?v.draught/10:0]}return o},1);if(made&&P.get('full')!=='1')return send('{"more":true}',0);
  /* the whole sea area in one answer, so every visitor shares it */
  const x=await cached('sea',secs(90),900,async()=>{
    const a=await take('Digitraffic',`${B}locations?from=${Math.floor((Date.now()-18e5)/6e4)*6e4}`,3e6,H);
    const d=read(a,'Digitraffic'),b=v.val||JSON.parse(v.text),l=[];if(!Array.isArray(d.features))throw new Say('Digitraffic sent an answer we could not read');
    for(const f of d.features){
      const s=b[f.mmsi],p=f.properties||{},c=f.geometry?.coordinates||[];if(!s||fin(c[0])===null||fin(c[1])===null||p.navStat===8||(p.navStat===7&&s[1]>89))continue;       // not on the list means a boat we leave out, or one that has not said what it is
      l.push({name:s[0],kind:KIND[s[1]]||TENS[Math.floor(s[1]/10)]||'Other',len:s[2],dest:s[3],draught:s[4],flag:FLAG.get(String(f.mmsi).slice(0,3))||'',la:r4(c[1]),lo:r4(c[0]),sog:p.sog<102?p.sog:null,cog:p.cog<360?p.cog:null,hdg:p.heading<360?p.heading:null,nav:p.navStat|0,seen:fin(p.timestampExternal)});
    }
    return{covered:true,at:Date.parse(d.dataUpdatedTime)||Date.now(),ships:l};
  });
  return send(x.text,ttl(x,60));
}

/* ---------- satellites ---------- */
const COL=['OBJECT_NAME','NORAD_CAT_ID','EPOCH','MEAN_MOTION','ECCENTRICITY','INCLINATION','RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY','BSTAR'];
async function sats(){
  /* CelesTrak asks for the CSV form, one download per update, and to stop on any error. Orbits a day or two old are still good, so the last copy is kept for three days. */
  const x=await cached('sats',secs(6*3600),3*86400,async()=>{
    const L=(await take('CelesTrak','https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=csv',5e5)).trim().split(/\r?\n/),h=L[0].split(','),ix=COL.map(c=>h.indexOf(c));
    if(ix.includes(-1)||L.length<2)throw new Say('CelesTrak sent an answer we could not read');
    return{at:Date.now(),sats:L.slice(1,400).map(r=>{const c=r.split(',');return ix.map((i,k)=>k===0?str(c[i],30):k===2?str(c[i],26):+c[i])}).filter(s=>s[0]&&s.slice(3).every(Number.isFinite)&&!isNaN(Date.parse(s[2]+'Z')))};
  });
  return send(x.text,3600);
}
export const routes={signals_air:guard(air),signals_sea:guard(sea),signals_sats:guard(sats)};
