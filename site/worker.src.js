/* Server side of Tracepoint. cams, intel and headers are the code from the earlier Worker.
   wayback, breaches and feed were rebuilt from how the live site answers, because Cloudflare
   does not hand back the source of a Pages deployment. */
const CAMS={nyc:'https://webcams.nyctmc.org/api/cameras',ca4:'https://cwwp2.dot.ca.gov/data/d4/cctv/cctvStatusD04.json',ca7:'https://cwwp2.dot.ca.gov/data/d7/cctv/cctvStatusD07.json',ca11:'https://cwwp2.dot.ca.gov/data/d11/cctv/cctvStatusD11.json'};
const FEEDS={kev:'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json'};
const json=(b,s=200)=>Response.json(b,{status:s,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const isHost=h=>/^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/.test(h)&&!/\.(local|internal|localhost)$/.test(h);
async function relay(u,ttl,ms=15000){
  try{
    const r=await fetch(u,{headers:{'user-agent':'Tracepoint'},cf:{cacheTtl:ttl,cacheEverything:true},signal:AbortSignal.timeout(ms)});
    if(!r.ok)return json({error:'source did not answer'},502);
    return new Response(r.body,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age='+ttl,'x-content-type-options':'nosniff'}});
  }catch{return json({error:'source did not answer'},502)}
}
async function intel(P,env){
  const q=(P.get('q')||'').toLowerCase(),ip=P.get('type')==='ip';
  if(ip?!/^[0-9a-f.:]{3,45}$/.test(q):!isHost(q))return json({error:'public domains and IP addresses only'},400);
  const ask=async(name,key,f)=>{if(!key)return{name,state:'off',text:'not set up yet'};try{return{name,...await f()}}catch{return{name,state:'err',text:'did not answer'}}};
  const get=async(u,headers)=>{const r=await fetch(u,{headers,signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error(r.status);return r.json()};
  const jobs=[ask('VirusTotal',env.VIRUSTOTAL_KEY,async()=>{const a=(await get(`https://www.virustotal.com/api/v3/${ip?'ip_addresses':'domains'}/${encodeURIComponent(q)}`,{'x-apikey':env.VIRUSTOTAL_KEY})).data.attributes.last_analysis_stats,n=a.malicious+a.suspicious;return{state:n?'bad':'ok',text:`${n} of ${Object.values(a).reduce((x,y)=>x+y,0)} scanners flagged it`}})];
  if(ip)jobs.push(ask('AbuseIPDB',env.ABUSEIPDB_KEY,async()=>{const d=(await get('https://api.abuseipdb.com/api/v2/check?ipAddress='+encodeURIComponent(q),{Key:env.ABUSEIPDB_KEY,Accept:'application/json'})).data;return{state:d.abuseConfidenceScore>=25?'bad':'ok',text:`${d.abuseConfidenceScore}% abuse score from ${d.totalReports} reports`}}));
  return json({results:await Promise.all(jobs)});
}
async function siteHeaders(host){
  try{
    const r=await fetch('https://'+host+'/',{signal:AbortSignal.timeout(6000)});r.body?.cancel();const has=k=>r.headers.has(k);
    if(r.status>=520)throw 0;   // Cloudflare's own error page, not the site's answer
    return json({status:r.status,headers:{'HSTS':has('strict-transport-security'),'a content security policy':has('content-security-policy'),'frame protection':has('x-frame-options')||/frame-ancestors/.test(r.headers.get('content-security-policy')||''),'nosniff':has('x-content-type-options'),'a referrer policy':has('referrer-policy')}});
  }catch{return json({error:'site did not answer'},502)}
}
/* For _worker.js: serves one public TfL clip from our own address so the browser may read its pixels.
   Ids are matched strictly, so it cannot fetch anything else. Range is passed on because iPhones need it.
   Route:  if(path==='/api/clip')return clip(P,request); */
async function clip(P,request){
  const id=P.get('id')||'';if(!/^\d{5}\.\d{5}$/.test(id))return json({error:'unknown camera'},400);
  const range=request.headers.get('range'),h=range&&/^bytes=\d*-\d*$/.test(range)?{range}:{};
  try{
    const r=await fetch(`https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/${id}.mp4`,{headers:h,signal:AbortSignal.timeout(15000)});
    if(!r.ok)return json({error:'camera did not answer'},502);
    const o=new Headers({'content-type':'video/mp4','cache-control':'public, max-age=60','accept-ranges':'bytes','x-content-type-options':'nosniff'});
    for(const k of['content-length','content-range'])if(r.headers.has(k))o.set(k,r.headers.get(k));
    return new Response(r.body,{status:r.status,headers:o});
  }catch{return json({error:'camera did not answer'},502)}
}
/* For _worker.js. Windy Webcams, free plan. Uses the file's existing json() helper.
   Key: secret WINDY_KEY on the Pages project. It is never sent to the browser.
   Route:  if(path==='/api/windy')return windy(P,env);
     /api/windy?box=north,east,south,west   up to 100 webcams in view, most popular first
     /api/windy?id=123                      one webcam with a fresh picture link
   Free plan: small pictures, picture links die after about 10 minutes, no viewing direction. */
async function windy(P,env){
  if(!env.WINDY_KEY)return json({state:'off',cams:[]});
  const id=P.get('id'),box=P.get('box'),base='https://api.windy.com/webcams/api/v3/webcams',inc='include=images,location,urls';
  const ask=async u=>{const r=await fetch(u,{headers:{'x-windy-api-key':env.WINDY_KEY},cf:{cacheTtl:240,cacheEverything:true},signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(r.status);return r.json()};
  const web=u=>{try{const x=new URL(u);return x.protocol==='https:'&&/(^|\.)windy\.com$/.test(x.hostname)?x.href:null}catch{return null}};
  const tidy=c=>{const l=c.location||{},i=c.images?.current||{},la=+l.latitude,lo=+l.longitude;
    return c.status&&c.status!=='active'||l.latitude==null||l.longitude==null||!Number.isFinite(la)||!Number.isFinite(lo)?null:{id:String(c.webcamId),name:String(c.title||'Webcam'),la,lo,
      place:[l.city,l.country].filter(Boolean).join(', '),img:web(i.preview||i.thumbnail||i.icon),page:web(c.urls?.detail)||'https://www.windy.com/webcams/'+encodeURIComponent(c.webcamId)}};
  try{
    if(id!==null){if(!/^\d{1,12}$/.test(id))return json({error:'unknown webcam'},400);const c=tidy(await ask(`${base}/${id}?${inc}`));return c?json({state:'ok',cams:[c]}):json({error:'webcam is off'},404)}
    const b=(box||'').split(',');
    if(b.length!==4||b.some(x=>!/^-?\d{1,3}(\.\d+)?$/.test(x)))return json({error:'bad area'},400);
    let[n,e,s,w]=b.map(Number);
    if(n>90||s< -90||e>180||w< -180||n<=s||e<=w)return json({error:'bad area'},400);
    if(n-s>22.5||e-w>45)return json({state:'zoom',cams:[]});
    const q=[Math.ceil(n*10)/10,Math.ceil(e*10)/10,Math.floor(s*10)/10,Math.floor(w*10)/10].join(',');   // rounded so nearby views share the cache
    const page=o=>ask(`${base}?limit=50&offset=${o}&bbox=${q}&sortKey=popularity&sortDirection=desc&${inc}`);
    const one=await page(0),total=+one.total||0,two=total>50?await page(50).catch(()=>({})):{};
    return json({state:'ok',total,cams:[...(one.webcams||[]),...(two.webcams||[])].map(tidy).filter(c=>c?.img)});
  }catch(x){return json({error:x.message==='429'?'Windy limit reached':'Windy did not answer'},502)}
}
import TOOLS from 'tool-routes';   // build.sh joins every tools/*.worker.js
export default {async fetch(request,env){
  const url=new URL(request.url),P=url.searchParams,path=url.pathname;
  if(!path.startsWith('/api/'))return env.ASSETS.fetch(request);
  const from=request.headers.get('sec-fetch-site');
  if(from&&from!=='same-origin'&&from!=='none')return json({error:'forbidden'},403);
  const src=P.get('src'),host=(P.get('host')||'').toLowerCase();
  if(path==='/api/cams')return Object.hasOwn(CAMS,src)?relay(CAMS[src],600):json({error:'unknown source'},400);
  if(path==='/api/windy')return windy(P,env);
  if(path==='/api/clip')return clip(P,request);
  if(path.startsWith('/api/t/')){const k=path.slice(7);if(!Object.hasOwn(TOOLS,k))return json({error:'not found'},404);try{return await TOOLS[k](P,env,request,{json,isHost,relay})}catch(x){return json({error:x?.name==='TimeoutError'?'That source took too long':'That source did not answer'},502)}}
  if(path==='/api/feed')return Object.hasOwn(FEEDS,src)?relay(FEEDS[src],3600):json({error:'unknown source'},400);
  if(path==='/api/intel')return intel(P,env);
  if(['/api/headers','/api/wayback','/api/breaches'].includes(path)){
    if(!isHost(host))return json({error:'public domain names only'},400);
    if(path==='/api/headers')return siteHeaders(host);
    if(path==='/api/breaches')return relay('https://haveibeenpwned.com/api/v3/breaches?domain='+host,3600);
    return relay(`https://web.archive.org/cdx/search/cdx?url=${host}&output=json&fl=timestamp&collapse=timestamp:4&limit=60`,3600,25000);
  }
  return json({error:'not found'},404);
}};
