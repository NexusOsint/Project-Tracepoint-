/* Username search. Asks /api/t/username which sites have a public page under a name. */
{
const SITES=[   // key, name, kind, public page
  ['github','GitHub','Code','https://github.com/@'],['gitlab','GitLab','Code','https://gitlab.com/@'],['npm','npm','Code','https://www.npmjs.com/~@'],['rubygems','RubyGems','Code','https://rubygems.org/profiles/@'],['crates','crates.io','Code','https://crates.io/users/@'],
  ['dev','DEV','Code','https://dev.to/@'],['huggingface','Hugging Face','Code','https://huggingface.co/@'],['hackernews','Hacker News','Code','https://news.ycombinator.com/user?id=@'],['keybase','Keybase','Code','https://keybase.io/@'],
  ['bluesky','Bluesky','Social','https://bsky.app/profile/@.bsky.social'],['mastodon','Mastodon.social','Social','https://mastodon.social/@@'],['telegram','Telegram','Social','https://t.me/@'],['youtube','YouTube','Media','https://www.youtube.com/@@'],['soundcloud','SoundCloud','Media','https://soundcloud.com/@'],
  ['chess','Chess.com','Games','https://www.chess.com/member/@'],['linktree','Linktree','Pages','https://linktr.ee/@'],
  ['aboutme','about.me','Pages','https://about.me/@'],['gravatar','Gravatar','Pages','https://gravatar.com/@'],['wordpress','WordPress.com','Pages','https://@.wordpress.com'],['trello','Trello','Pages','https://trello.com/u/@'],['wikipedia','Wikipedia','Pages','https://en.wikipedia.org/wiki/Special:CentralAuth/@']
];
/* These sites refuse automatic checks or answer them wrongly, so the visitor opens them by hand. */
const HAND=[['Steam','https://steamcommunity.com/id/@'],['Lichess','https://lichess.org/@/@'],['Instagram','https://www.instagram.com/@/'],['TikTok','https://www.tiktok.com/@@'],['X','https://x.com/@'],['Facebook','https://www.facebook.com/@'],['Threads','https://www.threads.com/@@'],['Reddit','https://www.reddit.com/user/@'],['Twitch','https://www.twitch.tv/@'],['Pinterest','https://www.pinterest.com/@/'],['LinkedIn','https://www.linkedin.com/in/@'],['Last.fm','https://www.last.fm/user/@'],['Docker Hub','https://hub.docker.com/u/@'],['Snapchat','https://www.snapchat.com/add/@']];
const WHY={busy:'Too many checks right now',blocked:'Refused the check',slow:'Took too long',down:'Did not answer',odd:'Gave an unclear answer',case:'Capital letters matter here. Try the exact name',limit:'Search limit reached'};
const page=(u,n)=>{const i=u.lastIndexOf('@');return u.slice(0,i)+encodeURIComponent(n)+u.slice(i+1)};
const clean=v=>{
  v=v.trim().replace(/^@/,'');
  if(/^https?:|\//i.test(v))throw Error('Enter just the name, not a link.');
  if(v.includes('@'))throw Error('That is an email address. Use the Email check for those.');
  if(/^[\d\s()+._-]{7,}$/.test(v))throw Error('That looks like a phone number. This only searches usernames.');
  if(/\s/.test(v))throw Error('Enter one username with no spaces. This does not search real names.');
  if(!/^[A-Za-z0-9_](?:[A-Za-z0-9._-]{0,37}[A-Za-z0-9_-])?$/.test(v))throw Error('Use letters, numbers, dots, dashes and underscores, up to 39 characters. It can’t start with a dot or dash, or end with a dot.');
  return v;
};
async function ask(n,keys){
  try{
    const r=await fetch('/api/t/username?u='+encodeURIComponent(n)+'&s='+keys.join(','),{signal:AbortSignal.timeout(15000)});
    if(r.status===429)return Object.fromEntries(keys.map(k=>[k,{r:'unsure',why:'limit'}]));
    if(!r.ok)throw 0;const d=await r.json();return Object.fromEntries(keys.map(k=>[k,d.sites?.[k]||{r:'unsure',why:'down'}]));
  }catch{return Object.fromEntries(keys.map(k=>[k,{r:'unsure',why:'down'}]))}
}
async function check(n,keys,got,step,live){
  const q=[];for(let i=0;i<keys.length;i+=5)q.push(keys.slice(i,i+5));
  await Promise.all([0,1,2].map(async()=>{while(live()&&q.length){Object.assign(got,await ask(n,q.shift()));step()}}));
}
/* ---------- deep search: thousands of smaller sites, 45 at a time through /api/t/usersites ---------- */
const DEEP=6145;   // how many sites are on the server's list; build/make.py fills this in
const num=x=>x.toLocaleString('en-US');
function deep(n,live){
  const box=h('div'),hits=[],un=[];let at=0,no=0,lost=0,busy=false,stop=false,full=false,shown=60,t0=0,begun=false;
  const row=([name,kind,url])=>h('div',{className:'item'},kit.link(name,url),h('span',{className:'dim',textContent:kind}));
  const go=btn('',()=>busy?(stop=true,go.disabled=true,go.textContent='Stopping'):run(),'pri'),top=h('div'),list=h('div',{className:'k-list'}),more=btn('',()=>{shown+=200;fill()}),foot=h('div');
  more.hidden=true;
  const fill=()=>{for(let i=list.children.length;i<Math.min(shown,hits.length);i++)list.append(row(hits[i]));more.hidden=hits.length<=shown;more.textContent=`Show more (${num(hits.length-shown)} left)`};
  const draw=()=>{
    const done=at>=DEEP,left=busy&&at>200?Math.ceil((performance.now()-t0)/at*(DEEP-at)/60000):0;
    top.replaceChildren(...(begun?[kit.meter(Math.min(100,at/DEEP*100),`${num(Math.min(at,DEEP))} of ${num(DEEP)} sites`+(left?`, about ${left} min left`:'')),kit.stats([[num(hits.length),'more pages found'],[num(no),'no page'],[num(un.length+lost),'no clear answer']])]:[]));
    if(!stop)go.textContent=busy?'Stop':at&&!done?'Carry on':'Search '+num(DEEP)+' more sites';go.hidden=done||full;fill();
    foot.replaceChildren(...[full&&kit.note('You have reached the search limit. Wait ten minutes, then search again.'),!busy&&begun&&(hits.length?kit.note('Common names turn up in many places. Each match may be a different person.'):done&&kit.note('No more pages found on the sites that answered.')),
      !busy&&hits.length>0&&kit.exports('username-deep-'+n,hits.map(([site,kind,page])=>({site,kind,page}))),!busy&&un.length>0&&kit.more('No clear answer from '+plural(un.length,'site'),kit.note(un.slice(0,400).join(', ')+(un.length>400?' and '+num(un.length-400)+' more':'')))].filter(Boolean));
  };
  const get=async from=>{for(let k=0;k<2;k++)try{const r=await fetch(`/api/t/usersites?u=${encodeURIComponent(n)}&from=${from}`,{signal:AbortSignal.timeout(60000)});if(r.status===429){full=stop=true;return null}if(r.ok)return await r.json()}catch{}return null};
  async function run(){
    busy=begun=true;stop=false;t0=performance.now()-(at?at*25:0);toolBusy('username',1);draw();let next=at;const gone=[];
    await Promise.all([...Array(6)].map(async()=>{
      while(live()&&!stop&&next<DEEP){const from=next;next+=45;const d=await get(from);
        if(full){gone.push(from);break}
        if(d){hits.push(...d.yes);un.push(...d.unclear);no+=d.no}else lost+=Math.min(45,DEEP-from);
        at=Math.min(DEEP,at+45);if(live())draw()}
    }));
    at=Math.min(DEEP,next-gone.length*45);busy=stop=false;go.disabled=false;if(live()){toolBusy('username',0);draw()}
  }
  draw();
  box.append(kit.card('Search deeper',kit.note('Forums, wikis, code hosts and small social networks. It can take several minutes. Keep this page open.'),top,go,list,more,foot));return box;
}
/* Public posts that mention a name. Links only: the search opens on the other site, and nothing is collected here. */
const POSTS=[['Google, forums and comments','https://www.google.com/search?q=%22@%22+(forum+OR+thread+OR+comment+OR+reply)'],['Google, public Telegram posts','https://www.google.com/search?q=site:t.me+%22@%22'],['Bing','https://www.bing.com/search?q=%22@%22'],['DuckDuckGo','https://duckduckgo.com/?q=%22@%22'],['Reddit comments','https://www.reddit.com/search/?type=comments&q=%22@%22'],['Hacker News comments','https://hn.algolia.com/?type=comment&query=%22@%22'],['Bluesky posts','https://bsky.app/search?q=%22@%22'],['X posts','https://x.com/search?f=live&q=%22@%22'],['Lemmy comments','https://lemmy.world/search?type=Comments&q=@'],['GitHub discussions','https://github.com/search?type=issues&q=%22@%22'],['Stack Overflow','https://stackoverflow.com/search?q=%22@%22'],['YouTube','https://www.youtube.com/results?search_query=%22@%22']];
tool({
  id:'username',name:'Username search',group:'OSINT',
  about:'See which sites have a public profile page under a username.',
  ask:'A username, such as nasa',examples:['nasa','github'],button:'Search',
  icon:'M12 4a4 4 0 100 8 4 4 0 000-8zM4 20c0-4 3-6 8-6M15 17a2.500 2.500 0 105 0 2.500 2.500 0 10-5 0M19.500 19l2 2',
  verbs:'(?:find |check )?(?:user ?name|user|handle)(?: search)?(?: for| of)?',cmd:'username',
  async run(v,{paint,live}){
    const n=clean(v),got={},more=DEEP>0&&deep(n,live);
    const draw=done=>{
      const by=r=>SITES.filter(s=>got[s[0]]?.r===r),yes=by('yes'),no=by('no'),un=by('unsure'),na=by('na'),count=Object.keys(got).length;
      const row=(s,tag,kind)=>h('div',{className:'item'},kit.link(s[1],page(s[3],n)),h('span',{className:'dim',textContent:s[2]}),kit.tag(tag,kind));
      const again=btn('Check these again',async()=>{un.forEach(s=>delete got[s[0]]);draw();await check(n,un.map(s=>s[0]),got,()=>draw(),live);if(live())draw(true)});
      const limited=un.some(s=>got[s[0]].why==='limit'),dead=un.length+na.length===SITES.length,at=document.activeElement?.closest('.tool-out')&&document.activeElement.href;
      paint(
        !done&&kit.wait(`Checked ${count} of ${SITES.length} sites`),
        kit.stats([[yes.length,'pages found'],[no.length,'no page'],[un.length,'no clear answer']]),
        yes.length?kit.card('Pages found',kit.list(yes.map(s=>row(s,'Found','bad'))),kit.note('A match means the name is in use on that site. It does not mean the same person runs each one.')):done&&kit.note(limited&&dead?'You have reached the search limit. Wait ten minutes and try again.':dead?navigator.onLine?'No site answered. Try again soon.':'You are offline. Connect and try again.':un.length?'No pages found on the sites that answered.':'No pages found on any site checked.'),
        done&&more,
        done&&un.length>0&&kit.card('No clear answer',kit.list(un.map(s=>row(s,WHY[got[s[0]].why]||WHY.odd))),limited?kit.note('Wait ten minutes, then search again.'):again),
        done&&kit.card('Open these yourself',kit.note('These sites block automatic checks, so open each one to see if the page exists.'),h('div',{className:'k-bar'},HAND.map(([s,u])=>kit.link(s,page(u,n))))),
        done&&kit.card('Public posts that mention it',kit.note('Each link opens a search on that site for the exact name. Private chats are not searched.'),h('div',{className:'k-bar'},POSTS.map(([s,u])=>kit.link(s,page(u,n))))),
        done&&no.length>0&&kit.more('No page on '+plural(no.length,'site'),kit.list(no.map(s=>row(s,'No page'))),kit.note('No page does not always mean the name is free. Some sites hold back names or hide closed accounts.')),
        done&&na.length>0&&kit.more('Not allowed on '+plural(na.length,'site'),kit.note(na.map(s=>s[1]).join(', ')+' would not accept a name like this.')),
        done&&kit.exports('username-'+n,SITES.map(s=>({site:s[1],kind:s[2],result:{yes:'found',no:'no page',unsure:'no clear answer',na:'name not allowed'}[got[s[0]]?.r]||'not checked',page:page(s[3],n)}))));
      if(at)[...document.querySelectorAll('.view.on .tool-out a')].find(a=>a.href===at)?.focus({preventScroll:true});
      return[yes.length,un.length,limited,dead];
    };
    draw();await check(n,SITES.map(s=>s[0]),got,()=>draw(),live);
    const[y,u,limited,dead]=draw(true);
    if(dead)return limited?'Search limit reached. Wait ten minutes.':'No site gave a clear answer. Try again soon.';
    return`Found on ${y} of ${SITES.length} sites`+(u?`, ${u} unclear`:'');
  }
});
SOURCES.push({name:'Public profile pages',gives:`Whether a username has a page, on ${SITES.length} sites`,group:'Accounts',key:'',via:true,test:()=>srcPing('/api/t/username?u=nasa&s=bluesky',d=>['yes','no'].includes(d.sites?.bluesky?.r))});
if(DEEP)SOURCES.push({name:'Maigret and WhatsMyName',gives:`Lists of sites to check, cut down to ${num(DEEP)} that answered correctly. WhatsMyName is by Micah Hoffman, CC BY-SA 4.0`,group:'Accounts',key:'',via:true,test:()=>srcPing('/api/t/usersites?u=nasa&i=0',d=>d.total>0)});
}
