/* Server part of the username check. One route: /api/t/username?u=name&s=github,steam  (up to 5 sites a call)
   It asks each site whether a public profile page exists under a name and passes back only that answer.
   Names, pictures, bios and any other profile details are dropped here and never reach the browser. */
const UA='Tracepoint/1.0 (public username check)';
const MAX=5,CAP=65536;
const NAME=/^[A-Za-z0-9_](?:[A-Za-z0-9._-]{0,37}[A-Za-z0-9_-])?$/,PHONE=/^[\d._-]{7,}$/;
/* Every "yes" needs proof in the answer itself, because a bot check can say 200 for any name.
   is(status,text,name,headers) gives yes, no or unsure. */
const same=(a,b)=>typeof a==='string'&&a.toLowerCase()===b.toLowerCase();
const web=mark=>(s,t)=>s===404?'no':s===200&&t.includes(mark)?'yes':'unsure';                        // a page that carries the mark of a real profile
const raw=f=>(s,t,n)=>{if(s!==200&&s!==400)return'unsure';try{return f(JSON.parse(t),n,s)}catch{return'unsure'}};
const api=pick=>(s,t,n)=>s===404?'no':raw((d,n)=>same(pick(d),n)?'yes':d&&pick(d)!=null?'no':'unsure')(s===200?s:0,t,n); // an API whose answer must name the same account
const none=(d,pick,n)=>!Array.isArray(d)?'unsure':d.some(x=>same(pick(x),n))?'yes':d.length?'unsure':'no';
const plain=/^[A-Za-z0-9_-]+$/;
/* ok: names the site itself allows. url: a fixed address, only the name changes. org: where to look next when no person has the name. */
export const PROBES={
  github:{ok:/^[A-Za-z0-9](?:-?[A-Za-z0-9]){0,38}$/,url:n=>`https://github.com/${n}.png`,is:(s,t,n,h)=>s===404?'no':s===302&&(h.get('location')||'').startsWith('https://avatars.githubusercontent.com/')?'yes':'unsure'},
  gitlab:{url:n=>`https://gitlab.com/api/v4/users?username=${n}`,is:raw((d,n)=>none(d,x=>x.username,n)),org:{url:n=>`https://gitlab.com/api/v4/groups/${n}?with_projects=false`,is:api(d=>d.path)}},
  npm:{url:n=>`https://registry.npmjs.org/-/v1/search?text=maintainer:${n}&size=1`,is:raw((d,n)=>none(d.objects&&d.objects.flatMap(o=>o.package?.maintainers||[]),x=>x.username,n))},
  rubygems:{ok:plain,url:n=>`https://rubygems.org/api/v1/profiles/${n}.json`,is:api(d=>d.handle)},
  crates:{ok:plain,url:n=>`https://crates.io/api/v1/users/${n}`,is:api(d=>d.user?.login)},
  dev:{ok:/^[A-Za-z0-9_]+$/,url:n=>`https://dev.to/api/users/by_username?url=${n.toLowerCase()}`,is:api(d=>d.username),org:{url:n=>`https://dev.to/api/organizations/${n.toLowerCase()}`,is:api(d=>d.username)}},
  huggingface:{ok:/^[A-Za-z0-9][A-Za-z0-9._-]*$/,url:n=>`https://huggingface.co/api/users/${n}/overview`,is:api(d=>d.user),org:{url:n=>`https://huggingface.co/api/organizations/${n}/overview`,is:api(d=>d.name)}},
  hackernews:{ok:/^[A-Za-z0-9_-]{2,15}$/,url:n=>`https://hacker-news.firebaseio.com/v0/user/${n}/created.json`,is:raw((d,n)=>typeof d==='number'?'yes':d!==null?'unsure':/[A-Z]/.test(n)?'case':'no')},
  keybase:{ok:/^[A-Za-z0-9_]{2,16}$/,url:n=>`https://keybase.io/_/api/1.0/user/lookup.json?usernames=${n.toLowerCase()}&fields=basics`,is:raw((d,n)=>d.status?.code!==0||!Array.isArray(d.them)?'unsure':d.them[0]===null?'no':same(d.them[0]?.basics?.username,n)?'yes':'unsure')},
  bluesky:{ok:/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/,url:n=>`https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${n}.bsky.social`,is:raw((d,n,s)=>s===200&&same(d.handle,n+'.bsky.social')?'yes':s===400&&/not found/i.test(d.message||'')?'no':'unsure')},
  mastodon:{ok:/^[A-Za-z0-9_]+$/,url:n=>`https://mastodon.social/api/v1/accounts/lookup?acct=${n}`,is:api(d=>d.acct)},
  telegram:{ok:/^[A-Za-z][A-Za-z0-9_]{3,31}$/,url:n=>`https://t.me/${n}`,is:(s,t)=>s!==200?'unsure':t.includes('tgme_page_title')?'yes':t.includes('tgme_icon_user')?'no':'unsure'},
  youtube:{ok:/^[A-Za-z0-9._-]{3,30}$/,url:n=>`https://www.youtube.com/@${n}`,is:web('app-argument=https://www.youtube.com/@')},
  soundcloud:{ok:plain,url:n=>`https://soundcloud.com/oembed?format=json&url=https://soundcloud.com/${n}`,is:api(d=>d.author_url?.split('/').pop())},
  steam:{ok:/^[A-Za-z0-9_-]{2,32}$/,url:n=>`https://steamcommunity.com/id/${n}/?xml=1`,is:(s,t)=>s!==200?'unsure':t.includes('<steamID64>')?'yes':t.includes('could not be found')?'no':'unsure'},
  chess:{ok:/^[A-Za-z0-9_-]{3,25}$/,url:n=>`https://api.chess.com/pub/player/${n.toLowerCase()}`,is:api(d=>d.username)},
  lichess:{ok:/^[A-Za-z0-9_-]{2,30}$/,url:n=>`https://lichess.org/api/user/${n}`,is:api(d=>d.id)},
  linktree:{ok:/^[A-Za-z0-9._]{2,30}$/,url:n=>`https://linktr.ee/${n}`,is:web('property="og:type" content="profile"')},
  aboutme:{ok:/^[A-Za-z0-9._-]+$/,url:n=>`https://about.me/${n}`,is:web('property="og:type" content="profile"')},
  gravatar:{ok:/^[A-Za-z0-9]+$/,url:n=>`https://api.gravatar.com/v3/profiles/${n.toLowerCase()}`,is:api(d=>d.profile_url?.split('/').pop())},
  wordpress:{ok:/^[A-Za-z0-9]+$/,url:n=>`https://public-api.wordpress.com/rest/v1.1/sites/${n.toLowerCase()}.wordpress.com?fields=ID`,is:(s,t)=>s===404?'no':raw(d=>typeof d?.ID==='number'?'yes':'unsure')(s===200?s:0,t)},
  trello:{ok:/^[A-Za-z0-9_]{3,}$/,url:n=>`https://trello.com/1/Members/${n}?fields=username`,is:api(d=>d.username)},
  wikipedia:{ok:/^[A-Za-z0-9]/,url:n=>`https://en.wikipedia.org/w/api.php?action=query&meta=globaluserinfo&format=json&guiuser=${n}`,is:raw(d=>{const g=d.query?.globaluserinfo;return!g?'unsure':'missing'in g?'no':g.id?'yes':'unsure'})},
};
/* Reads at most CAP bytes, then hangs up. */
async function text(r){
  const rd=r.body?.getReader();if(!rd)return'';const d=new TextDecoder();let s='',n=0;
  while(n<CAP){const{done,value}=await rd.read();if(done)return s+d.decode();n+=value.length;s+=d.decode(value,{stream:true})}
  rd.cancel().catch(()=>{});return s;
}
export async function probe(key,name,get=fetch,p=PROBES[key]){
  if(p.ok&&!p.ok.test(name))return{r:'na'};
  try{
    const r=await get(p.url(encodeURIComponent(name)),{redirect:'manual',headers:{'user-agent':UA,accept:'text/html,application/json;q=0.9,*/*;q=0.8'},signal:AbortSignal.timeout(6000)});
    const v=p.is(r.status,r.status===200||r.status===400?await text(r):(r.body?.cancel().catch(()=>{}),''),name,r.headers);
    if(v==='no'&&p.org)return probe(key,name,get,p.org);
    if(v==='case')return{r:'unsure',why:'case'};
    return v==='unsure'?{r:v,why:r.status===429?'busy':r.status===403||r.status===401?'blocked':'odd'}:{r:v};
  }catch(e){return{r:'unsure',why:e?.name==='TimeoutError'?'slow':'down'}}
}
/* A soft brake: 90 calls (about 15 full searches) per visitor every 10 minutes, per server copy. Nothing is stored. */
const seen=new Map(),SPAN=6e5,LIMIT=90;
function tooMany(ip,now=Date.now()){
  if(seen.size>5000)for(const[k,v]of seen)if(now-v.t>SPAN)seen.delete(k);
  while(seen.size>20000)seen.delete(seen.keys().next().value);
  if(ip.includes(':'))ip=ip.split(':').slice(0,4).join(':');   // one IPv6 home or phone has a whole /64
  const e=seen.get(ip);if(!e||now-e.t>SPAN){seen.set(ip,{t:now,n:1});return false}
  return++e.n>LIMIT;
}
export const routes={
  async username(P,env,request,H){
    if(request.method!=='GET')return H.json({error:'not allowed'},405);
    const n=P.get('u')||'',keys=[...new Set((P.get('s')||'').split(','))];
    if(!NAME.test(n)||PHONE.test(n))return H.json({error:'not a username'},400);
    if(!keys.length||keys.length>MAX||keys.some(k=>!Object.hasOwn(PROBES,k)))return H.json({error:'unknown site'},400);
    if(tooMany(request.headers.get('cf-connecting-ip')||'?'))return H.json({error:'too many searches'},429);
    const l=await Promise.all(keys.map(async k=>[k,await probe(k,n)]));
    return H.json({sites:Object.fromEntries(l)});
  }
};
