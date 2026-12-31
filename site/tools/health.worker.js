/* World Health Organization outbreak news, trimmed. The FDA parts are read by the browser straight from api.fda.gov (see NOTES.md).
   /api/t/health_who                       newest 100 reports
   /api/t/health_who?t=ebola|marburg       reports with any of these words in the title or summary
   /api/t/health_who?t=sudan&x=south sudan|sudan virus    x: longer names that must not count as a match */
const BASE='https://www.who.int/api/news/diseaseoutbreaknews',TTL=1800;
const WORD=/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,'’()\/-]{1,59}$/u;
const words=(s,max)=>{const l=(s||'').toLowerCase().split('|').map(x=>x.trim()).filter(Boolean);return l.length<=max&&l.every(x=>WORD.test(x))?[...new Set(l)]:null};
const esc=s=>s.replace(/[.*+?^${}()|[\]\\\/]/g,'\\$&');
const any=(l,flags)=>new RegExp('(?<![\\p{L}\\p{N}])(?:'+l.map(esc).join('|')+')(?![\\p{L}\\p{N}])',flags);
const text=s=>String(s||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&(?:#39|rsquo|lsquo);/g,"'").replace(/&(?:quot|ldquo|rdquo);/g,'"').replace(/&[a-z]+;|&#\d+;/g,' ').replace(/\s+/g,' ').trim();
/* No WHO prose leaves this file: only title, date and address. A few old titles speak of one patient; those are cut back or replaced. */
const ONE=/\b(?:sister|brother|mother|father|son|daughter|husband|wife|patients?|family (?:cluster|member)|man|woman|boy|girl|child|infant|baby|nurse|doctor|worker|farmer|aged|year-old|fatal(?: human)? cases?)\b/i;
const safe=t=>{if(!ONE.test(t))return t;const c=t.split(/[:;,]/)[0].trim();return c&&!ONE.test(c)?c:'Outbreak report'};
export const routes={
  async health_who(P,env,request,H){
    const t=words(P.get('t'),8),x=words(P.get('x'),8);
    if(!t||!x)return H.json({error:'letters and numbers only'},400);
    const ask=async o=>{
      const u=BASE+'?'+Object.entries({'$orderby':'PublicationDateAndTime desc',...o}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
      const r=await fetch(u,{headers:{'user-agent':'Tracepoint',accept:'application/json'},cf:{cacheTtl:TTL,cacheEverything:true},signal:AbortSignal.timeout(8000)});
      if(!r.ok)throw Error(r.status);
      const j=await r.json();if(!Array.isArray(j.value))throw Error('shape');return j;
    };
    const f=t.length?{'$filter':t.map(w=>w.replace(/'/g,"''")).map(w=>`contains(tolower(Title),'${w}') or contains(tolower(Summary),'${w}')`).join(' or ')}:{};
    const pick='Title,OverrideTitle,UseOverrideTitle,UrlName,PublicationDateAndTime';
    /* The words are looked for in the newest 30 summaries only, to stay inside the free plan's processor time. Older ones need the word in the title. */
    const[one,two]=await Promise.all([ask({...f,'$top':30,'$count':'true','$select':t.length?pick+',Summary':pick}),ask({...f,'$top':t.length?100:70,'$skip':30,'$select':pick}).then(j=>j.value,()=>null)]);
    const total=+one['@odata.count']||one.value.length,extra=t.length?Math.min(3,Math.ceil((total-130)/100)):0;
    const rest=await Promise.all(Array.from({length:Math.max(0,extra)},(_,i)=>ask({...f,'$top':100,'$skip':130+100*i,'$select':pick}).then(j=>j.value,()=>null)));
    const hit=t.length&&any(t,'iu'),not=x.length&&any(x,'giu'),has=s=>hit.test(not?s.replace(not,' '):s);
    const rows=[],row=(v,full)=>{
      if(!v||!/^[\p{L}\p{N}_.()-]{3,160}$/u.test(v.UrlName||'')||!/^\d{4}-\d\d-\d\d/.test(v.PublicationDateAndTime||''))return;
      const title=text(v.UseOverrideTitle&&v.OverrideTitle||v.Title);if(!title||/^test\b/i.test(title))return;
      const by=!hit||has(title)?'title':full&&has(String(v.Summary||''))?'text':null;if(!by)return;
      rows.push({id:v.UrlName,date:v.PublicationDateAndTime.slice(0,10),title:safe(title).slice(0,220),by});
    };
    one.value.forEach(v=>row(v,1));[two,...rest].forEach(l=>l?.forEach(v=>row(v)));
    const r=H.json({rows,checked:new Date().toISOString(),cut:t.length?total>130+100*Math.max(0,extra)||two===null||rest.includes(null):two===null});
    r.headers.set('cache-control','public, max-age='+TTL);return r;
  }
};
