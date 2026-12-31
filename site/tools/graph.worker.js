/* Certificate names for the graph: Cert Spotter first, crt.sh when that fails. Good answers are kept for a day; an outage is not remembered.
   GET /api/t/graphct?host=example.com  ->  {names:[...],more:true|false,source} */
const NAMES=/"name_value":"((?:[^"\\]|\\.)*)"/g;
async function ct(P,env,request,H){
  const host=(P.get('host')||'').toLowerCase(),fail=()=>H.json({error:'Cert Spotter and crt.sh did not answer'},502);
  if(!H.isHost(host))return H.json({error:'public domains only'},400);
  /* only good answers are stored, so an outage is not remembered */
  const store=globalThis.caches?.default,key='https://graphct.invalid/'+host,had=await store?.match(key).catch(()=>null);if(had)return had;
  const reply=async(names,more,source)=>{const o=H.json({names:[...names].sort((a,b)=>a.split('.').length-b.split('.').length||a.localeCompare(b)),more,source});o.headers.set('cache-control','public, max-age=86400');await store?.put(key,o.clone()).catch(()=>{});return o};
  try{
    /* one page of 100 certificates still in date; the Link header says when there are more */
    const r=await fetch(`https://api.certspotter.com/v1/issuances?domain=${host}&include_subdomains=true&expand=dns_names`,{headers:{'user-agent':'Tracepoint'},signal:AbortSignal.timeout(8000)});
    if(!r.ok){r.body?.cancel()}else{
      const l=await r.json();if(Array.isArray(l)){const names=new Set();for(const c of l)for(let s of c.dns_names||[]){s=String(s).toLowerCase().replace(/^\*\./,'');if(s!==host&&s.endsWith('.'+host)&&H.isHost(s))names.add(s)}
      return await reply(names,l.length>=100,'Cert Spotter')}
    }
  }catch{}
  try{
    const r=await fetch(`https://crt.sh/?q=${encodeURIComponent('%.'+host)}&output=json&exclude=expired&deduplicate=Y`,{headers:{'user-agent':'Tracepoint'},signal:AbortSignal.timeout(8000)});
    if(!r.ok||!r.body){r.body?.cancel();return fail()}
    /* big sites return tens of megabytes: read up to 4 MB, say when there was more */
    const rd=r.body.getReader(),d=new TextDecoder(),names=new Set();let t='',size=0,more=false,first=true;
    for(;;){
      const{done,value}=await rd.read();if(done)break;
      size+=value.length;t+=d.decode(value,{stream:true});
      if(first&&t.trim()){if(t.trim()[0]!=='['){rd.cancel();return fail()}first=false}
      let end=0;for(const m of t.matchAll(NAMES)){end=m.index+m[0].length;for(let s of m[1].split('\\n')){s=s.toLowerCase().replace(/^\*\./,'');if(s!==host&&s.endsWith('.'+host)&&H.isHost(s))names.add(s)}}
      t=t.slice(end);if(t.length>2e5)t=t.slice(-1e5);
      if(size>4e6||names.size>=500){more=true;rd.cancel();break}
    }
    if(first||!more&&!/\]\s*$/.test(t))return fail();   // empty, or cut off part way
    return await reply(names,more,'crt.sh');
  }catch{return fail()}
}
export const routes={graphct:ct};
