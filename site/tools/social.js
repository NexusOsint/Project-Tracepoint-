{
const ID='social',SPANS=[['1d','Past day'],['1w','Past week'],['1m','Past month'],['3m','Past 3 months']],SAY={'1d':'the past day','1w':'the past week','1m':'the past month','3m':'the past 3 months'};
const nf=n=>Number(n).toLocaleString('en'),many=(n,s,p=s+'s')=>nf(n)+' '+(n===1?s:p);
const p_=(s,c='')=>h('p',{textContent:s,className:c}),dim=s=>p_(s,'dim');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const pct=x=>x>=10?Math.round(x)+'%':x>=.1?x.toFixed(1)+'%':'under 0.1%';
const share=v=>v>=1?v.toFixed(1)+'%':v>=.01?v.toFixed(2)+'%':v>0?'under 0.01%':'0%';
const when=(d,t)=>new Date(d).toLocaleString('en-GB',{day:'numeric',month:'short',...(t?{hour:'2-digit',minute:'2-digit',timeZoneName:'short'}:{}),timeZone:'UTC'});
const ago=d=>{const m=Math.max(0,(Date.now()-new Date(d))/6e4);return m<60?many(Math.round(m),'minute')+' ago':m<1440*2?many(Math.round(m/60),'hour')+' ago':many(Math.round(m/1440),'day')+' ago'};
const gd=s=>{const m=/^(\d{4})(\d\d)(\d\d)T?(\d\d)?(\d\d)?/.exec(s||'');return m?Date.UTC(m[1],m[2]-1,m[3],m[4]||0,m[5]||0):NaN};
const web=u=>{try{const x=new URL(u);if(!/^https?:$/.test(x.protocol))return null;x.protocol='https:';return x.href}catch{return null}};
const tidy=s=>String(s||'').replace(/\s+([,.:;!?%)])/g,'$1').replace(/\(\s+/g,'(').replace(/\s+/g,' ').trim();
const a_=(s,u)=>u?kit.link(s,u):h('span',{textContent:s});
const langName=(()=>{let d;try{d=new Intl.DisplayNames(['en'],{type:'language'})}catch{}return c=>{try{return d?.of(c)||c}catch{return c}}})();
const tally=l=>{const o=new Map;for(const x of l)if(x)o.set(x,(o.get(x)||0)+1);return[...o].sort((a,b)=>b[1]-a[1])};
const andList=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);

/* ---------- small parts the kit has no shape for ---------- */
const S=(t,o={},...k)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const i in o)e.setAttribute(i,o[i]);e.append(...k);return e};
/* news list row: title link, then where and when */
const row=(title,u,sub)=>h('div',{className:'social-row'},a_(title,u),h('small',{textContent:sub}));
/* bars with a label and a number; max sets the full width */
const bars=(l,fmt=nf,max=Math.max(...l.map(x=>x[1])))=>h('ul',{className:'social-bars'},l.map(([k,n])=>{const i=h('i');i.style.width=Math.max(1,n/max*100)+'%';return h('li',{},h('span',{textContent:k}),h('b',{textContent:fmt(n)}),h('div',{},i))}));
const moreOf=(n,word)=>`Show ${nf(n)} more ${n===1?word:word.replace(/y$/,'ie')+'s'}`;
const fold=(l,n,make,word)=>[make(l.slice(0,n)),l.length>n&&kit.more(moreOf(l.length-n,word),make(l.slice(n)))];
/* Timeline, placed by time: GDELT leaves out steps with no articles. pts [[ms,value]], marks = indexes to number, zero = draw around a middle line */
function chart(pts,{fmt,label,marks=[],zero,fine}){
  const W=640,H=narrow()?320:210,L=52,R=10,T=22,B=30,n=pts.length,gap=Math.min(...pts.slice(1).map((p,i)=>p[0]-pts[i][0]))||1,slots=Math.min(2000,Math.round((pts[n-1][0]-pts[0][0])/gap)+1),vals=pts.map(p=>p[1]),hi=Math.max(...vals,zero?1:0)||1,lo=zero?Math.min(...vals,-1):0;
  const y=v=>T+(hi-v)/(hi-lo||1)*(H-T-B),step=(W-L-R)/slots,x=i=>L+step*Math.round((pts[i][0]-pts[0][0])/gap),w=Math.max(1,step-(step>4?1.5:.3));
  const g=S('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':label,class:'social-chart'});
  for(const v of zero?[hi,0,lo]:[hi,hi/2,0]){g.append(S('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),class:v===0?'base':'grid'}),S('text',{x:L-7,y:y(v)+4,'text-anchor':'end'},fmt(v)))}
  pts.forEach(([d,v],i)=>{const a=y(Math.max(v,0)),b=y(Math.min(v,0));g.append(S('rect',{x:x(i),y:a,width:w,height:Math.max(v?1:0,b-a),class:marks.includes(i)?'hot':v<0?'neg':'bar'},S('title',{},when(d,fine)+': '+fmt(v))))});
  marks.forEach((m,k)=>g.append(S('text',{x:Math.min(W-R-8,x(m)+w/2),y:y(pts[m][1])-6,'text-anchor':'middle',class:'mark'},String(k+1))));
  const ends=[0,Math.floor((n-1)/2),n-1];ends.forEach((i,k)=>g.append(S('text',{x:k===0?L:k===2?W-R:x(i),y:H-8,'text-anchor':['start','middle','end'][k]},when(pts[i][0]))));
  return h('div',{className:'social-fig'},g);
}
/* Peaks: points well above the usual level, joined when close together, biggest first, at most 3 */
function peaks(pts){
  const v=pts.map(p=>p[1]),s=[...v].sort((a,b)=>a-b),med=s[s.length>>1],mad=[...v].map(x=>Math.abs(x-med)).sort((a,b)=>a-b)[v.length>>1],line=Math.max(med*1.6,med+4*mad,1e-9),out=[];
  const gap=pts.length>1?Math.max(1,Math.round((pts.length>80&&pts[1][0]-pts[0][0]<2*36e5?12*36e5:864e5)/(pts[1][0]-pts[0][0]))):1;
  for(const i of v.map((_,i)=>i).filter(i=>v[i]>=line).sort((a,b)=>v[b]-v[a])){if(out.length===3)break;if(out.every(o=>Math.abs(o-i)>gap))out.push(i)}
  return{med,at:out};
}

/* ---------- asking GDELT: one question at a time, through our server only. The server keeps the 5 second
   turn for everyone, so this waits when told to. A refusal ends it: nothing is asked again until the visitor does. ---------- */
const clock=d=>new Date(d).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
async function news(c,mode,live){
  for(const t0=Date.now();;){
    const r=await fetch(`/api/t/social_gdelt?${new URLSearchParams({q:c.ask,mode,span:c.span})}`,{signal:AbortSignal.timeout(20000)}).catch(()=>null);
    if(!live())throw Error('stopped');
    if(r?.ok)return{d:await r.json(),at:r.headers.get('x-social-at'),old:r.headers.get('x-social-from')==='older'};
    const f=r?await r.json().catch(()=>({})):{};if(!live())throw Error('stopped');
    if(f.wait){
      if(Date.now()-t0>3e4)throw Error('Other people are asking GDELT, the news source, right now. Try again in a minute.');
      await pause(Math.min(6000,f.wait+Math.random()*400));if(!live())throw Error('stopped');continue;
    }
    if(f.busy)throw Error(`GDELT, the news source, is refusing requests because it is busy. Tracepoint will not ask it again before ${clock(f.until||Date.now()+3e5)}.`);
    throw Error(f.words||r?.status===400?f.error:'GDELT, the news source, did not answer.');
  }
}

/* ---------- drawing the answers ---------- */
function artShape(d){
  const seen=new Set,all=(d.articles||[]).map(a=>({title:tidy(a.title),url:web(a.url),site:String(a.domain||'').replace(/^www\./,''),at:gd(a.seendate),lang:a.language||'',country:a.sourcecountry||''})).filter(a=>a.title&&a.site);
  const uniq=all.filter(a=>{const k=a.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').slice(0,70);return!seen.has(k)&&seen.add(k)});
  return{all,uniq,outlets:tally(all.map(a=>a.site)),countries:tally(all.map(a=>a.country)),langs:tally(all.map(a=>a.lang))};
}
const srcLine=(r,name='GDELT Project')=>dim(`Source: ${name}, read ${when(r.at,1)}.${r.old?' This is an older answer, because GDELT is busy now.':''}`);
const artRow=a=>row(a.title,a.url,[a.site,a.country,a.lang&&a.lang!=='English'&&a.lang,Number.isFinite(a.at)&&ago(a.at)].filter(Boolean).join(' · '));
function drawArt(r,c){
  const s=artShape(r.d),n=s.all.length;c.art=s;
  if(!n)return[kit.card('News coverage',p_(`None found. GDELT saw no news articles that use these words in ${SAY[c.span]}.`),dim('Try fewer words, a longer time, or the English spelling.'),srcLine(r))];
  const cap=n>=250,base=cap?`Counted from the 250 closest matches. There are more.`:`Counted from all ${many(n,'article')} GDELT returned.`;
  return[
    kit.card('Top stories',...fold(s.uniq,6,l=>h('div',{},l.map(artRow)),'story'),dim(`${n-s.uniq.length?many(n-s.uniq.length,'repeat')+' of the same headline left out. ':''}Headlines are the outlets' own words, not checked facts. Writers' names are left out.`),srcLine(r)),
    kit.grid(
      kit.card('Top outlets',...fold(s.outlets,8,l=>bars(l,nf,s.outlets[0][1]),'outlet'),dim(base)),
      kit.card('Where the outlets are',s.countries.length?bars(s.countries.slice(0,8),x=>pct(x/n*100)):p_('GDELT did not say.'),s.countries.length>8&&kit.more(moreOf(s.countries.length-8,'country'),bars(s.countries.slice(8),nf,s.countries[0][1])),dim('Country of the news outlet, not of the event.')),
      kit.card('Languages',s.langs.length?bars(s.langs.slice(0,8),x=>pct(x/n*100)):p_('GDELT did not say.'),dim('GDELT also matches your words in translated articles.'))),
    kit.card('Take it with you',kit.exports('news-'+c.q.replace(/\W+/g,'-').slice(0,40),s.all.map(a=>({title:a.title,outlet:a.site,country:a.country,language:a.lang,seen:Number.isFinite(a.at)?new Date(a.at).toISOString():'',link:a.url||''})))),
  ];
}
const series=(d,i=0)=>(d.timeline?.[i]?.data||[]).map(x=>[gd(x.date),+x.value||0,x]).filter(x=>Number.isFinite(x[0]));
function drawVol(r,c){
  const pts=series(r.d);
  if(pts.length<2||!pts.some(p=>p[1]))return kit.card('Coverage over time',p_('None found. No news volume for these words in this time.'),srcLine(r));
  const fine=pts[1][0]-pts[0][0]<864e5,{med,at}=peaks(pts),max=pts.reduce((a,b)=>b[1]>a[1]?b:a),tail=pts.slice(-Math.max(2,Math.round(pts.length/7))),now=tail.reduce((s,p)=>s+p[1],0)/tail.length,rest=pts.slice(0,-tail.length),before=rest.reduce((s,p)=>s+p[1],0)/(rest.length||1);
  const trend=!before?'new in the news':now>before*1.4?'rising':now<before*.6?'fading':'steady';c.trend=trend;c.peak=max;c.fine=fine;
  const drove=at.map((i,k)=>{const seen=new Set,top=(pts[i][2].toparts||[]).map(t=>({title:tidy(t.title),url:web(t.url)})).filter(t=>t.title&&!seen.has(t.title.toLowerCase().slice(0,50))&&seen.add(t.title.toLowerCase().slice(0,50))).slice(0,3);
    return h('div',{className:'social-peak'},h('h3',{textContent:`${k+1}. ${when(pts[i][0],fine)}`}),p_(`${share(pts[i][1])} of all news${med>0?`, about ${(pts[i][1]/med).toFixed(pts[i][1]/med<10?1:0)} times the usual level`:''}.`),...top.map(t=>row(t.title,t.url,t.url?new URL(t.url).hostname.replace(/^www\./,''):'')),!top.length&&dim('GDELT named no articles for this peak.'))});
  return kit.card('Coverage over time',p_(`Coverage is ${trend}. It was highest on ${when(max[0],fine)}.`),
    chart(pts,{fmt:share,label:`Share of world news about ${c.q}, ${SAY[c.span]}. Highest ${share(max[1])} on ${when(max[0],fine)}.`,marks:at,fine}),
    dim('Each bar is the share of all news GDELT read that used these words. Times are UTC.'),
    at.length?h('div',{},h('h3',{textContent:at.length>1?'What drove the peaks':'What drove the peak'}),...drove):p_('No clear peaks. Coverage stayed close to its usual level.'),
    kit.more('Show as a table',kit.table(['Time (UTC)','Share of news'],pts.map(p=>[when(p[0],fine),share(p[1])]))),srcLine(r));
}
const mood=v=>v<=-5?'very negative':v<=-2?'negative':v<2?'mixed or neutral':v<5?'positive':'very positive';
function drawTone(r,c){
  const pts=series(r.d);if(pts.length<2)return kit.card('Tone',p_('None found. GDELT had no tone scores for this.'),srcLine(r));
  /* weigh by nothing: GDELT gives one average per time step; steps with no articles come as 0 */
  const real=pts.filter(p=>p[1]!==0),avg=real.length?real.reduce((s,p)=>s+p[1],0)/real.length:0,low=real.reduce((a,b)=>!a||b[1]<a[1]?b:a,null);c.tone=mood(avg);
  const fine=pts[1][0]-pts[0][0]<864e5;
  return kit.card('Tone of the coverage',p_(`The wording is ${mood(avg)} overall (average ${avg.toFixed(1)}).${low?` It was lowest on ${when(low[0],fine)} (${low[1].toFixed(1)}).`:''}`),
    chart(pts,{fmt:v=>v.toFixed(1),label:`Average tone of news about ${c.q}. Average ${avg.toFixed(1)}.`,zero:true,fine}),
    dim('A computer counts positive and negative words. Most news falls between -10 and 10. News about disasters scores low because of its subject, not because an outlet is against it.'),srcLine(r));
}
const ser=(d,cut)=>(d.timeline||[]).map(t=>[String(t.series||'').replace(cut,'').trim(),(t.data||[]).reduce((s,x)=>s+(+x.value||0),0)/Math.max(1,(t.data||[]).length)]).filter(x=>x[0]&&x[1]>0).sort((a,b)=>b[1]-a[1]);
/* three more questions, only when asked for */
function deeper(c,live){
  const box=h('div',{className:'social-stack'}),b=btn('Read full counts',async()=>{
    b.disabled=true;const got=[];
    for(const[mode,name,draw]of[
      ['raw','the number of articles',r=>{const l=series(r.d),t=l.reduce((s,p)=>s+p[1],0),n=l.reduce((s,p)=>s+(+p[2].norm||0),0);return kit.card('All articles',kit.stats([[nf(t),'articles matched'],[n?share(t/n*100):'?','of all news read']]),srcLine(r))}],
      ['country','countries',r=>{const l=ser(r.d,/ Volume Intensity$/i);return kit.card('Countries that covered it most',l.length?bars(l.slice(0,12),share):p_('None found.'),l.length>12&&kit.more(moreOf(l.length-12,'country'),bars(l.slice(12),share,l[0][1])),dim("Share of each country's own news that used these words, so small countries can lead."),srcLine(r))}],
      ['lang','languages',r=>{const l=ser(r.d,/ Volume Intensity$/i);return kit.card('Languages that covered it most',l.length?bars(l.slice(0,10),share):p_('None found.'),dim("Share of each language's own news."),srcLine(r))}]]){
      if(!live())return;box.replaceChildren(...got,kit.wait('Reading '+name));
      try{got.push(draw(await news(c,mode,live)))}catch(e){if(e.message==='stopped')return;got.push(kit.note(`Could not check ${name}. ${e.message}`,'bad'));break}
    }
    box.replaceChildren(...got);
  });
  box.append(kit.card('Full counts',p_('Count every article, and see which countries and languages gave this the most room.'),kit.bar(b),dim('Takes about 20 seconds, because GDELT allows one question every 5 seconds.')));
  return box;
}
function drawPosts(r){
  const g=r.gov;
  const m=r.mastodon,n=r.hn,out=[],at={at:r.at};
  if(m.state==='err')out.push(kit.card('Mastodon',p_(m.busy?'Could not check. Mastodon is limiting requests right now.':'Could not check. Mastodon did not answer.')));
  else if(m.state==='none')out.push(kit.card('Mastodon',p_(`None found. No recent public posts${m.tag?' tagged #'+m.tag:''} on mastodon.social.`)));
  else{
    const hrs=Math.max(1,(new Date(m.newest)-new Date(m.oldest))/36e5),rate=m.read/hrs,week=m.days.reduce((s,d)=>s+d[1],0);
    out.push(kit.card('Mastodon: #'+m.tag,
      p_(m.full?`The latest ${m.read} public posts span ${hrs<48?many(Math.round(hrs),'hour'):many(Math.round(hrs/24),'day')}${rate>=1?`, about ${many(Math.round(rate),'post')} an hour`:''}. The newest is from ${ago(m.newest)}.`:`${many(m.read,'public post')} found. The newest is from ${ago(m.newest)}.`),
      m.bots>0&&p_(`${m.bots} of ${m.read} come from accounts marked as automated.`),
      week>0&&m.days.length>2&&[chart(m.days,{fmt:v=>nf(Math.round(v*10)/10),label:`Posts tagged ${m.tag} by mastodon.social members, last 7 days.`}),dim('Posts a day by members of mastodon.social only. Other servers have more.')],
      m.links.length>0&&[h('h3',{textContent:'Links people share'}),...m.links.map(l=>row(l.title||l.site,l.url,l.site+(l.n>1?` · in ${l.n} posts`:'')))],
      m.posts.length>0&&kit.more('Read what some posts say',...m.posts.map(x=>h('blockquote',{className:'social-say'},p_(x.text),h('small',{textContent:ago(x.at)+(x.lang&&x.lang!=='en'?' · '+langName(x.lang):'')}))),dim('Names, accounts and contact details are left out. Only posts from accounts that agreed to appear in search are shown. Posts are opinions, not checked facts.')),
      m.tags.length>0&&[h('h3',{textContent:'Used together with'}),h('div',{className:'chips social-chips'},m.tags.map(([t])=>btn('#'+t,()=>openTool(ID,'#'+t),'chip')))],
      m.langs.length>1&&p_('Languages: '+m.langs.map(([l,k])=>`${langName(l)} ${k}`).join(', ')+'.','social-gap'),
      h('div',{className:'social-links'},kit.link('Open this hashtag on Mastodon',m.url)),srcLine(at,'mastodon.social public timeline')));
  }
  if(n.state==='err')out.push(kit.card('Hacker News',p_('Could not check. Hacker News search did not answer.')));
  else if(n.state==='none')out.push(kit.card('Hacker News',p_('None found. No story title there used these words in this time.'),srcLine(at,'Hacker News search')));
  else{const l=n.stories,mk=l=>h('div',{},l.map(s=>h('div',{className:'social-row'},a_(s.title,s.url||s.talk),h('small',{},[s.site,many(s.points,'point'),ago(s.at)].filter(Boolean).join(' · ')),h('div',{className:'social-links'},kit.link(many(s.comments,'comment'),s.talk)))));
    out.push(kit.card('Hacker News',p_(`${many(n.total,'story','stories')} from people who work in technology, most discussed first.`),...fold(l,4,mk,'story'),srcLine(at,'Hacker News search')))}
  if(g.state==='err')out.push(kit.card('UK government news',p_('Could not check. GOV.UK did not answer.')));
  else{
    const left=g.hid?dim(`${many(g.hid,'title')} that may name a person left out.`):null;
    out.push(g.state==='none'?kit.card('UK government news',p_(g.hid?'Nothing to show.':'None found. No UK government news matched in this time.'),left,srcLine(at,'GOV.UK search')):kit.card('UK government news',p_('News and statements from UK government bodies, closest match first.'),...fold(g.list,4,l=>h('div',{},l.map(x=>row(x.title,x.url,[x.by,x.at&&ago(x.at)].filter(Boolean).join(' · ')))),'title'),left,srcLine(at,'GOV.UK search, Open Government Licence v3.0')));
  }
  return h('div',{className:'social-stack'},out);
}
function drawName(r,c){
  const d=r.d,why=dim('This may be the name of a person, so only news outlets are counted. Posts, headlines and links are not shown. If you meant a place, an event or an organisation, add a plain word that says so, such as earthquake, airport or company.');
  if(!d.wide)return[kit.card('Not enough news to show',p_('Fewer than 40 articles or 15 news outlets used these words. Such results stay hidden, so that private people cannot be looked up here.'),why,srcLine(r))];
  return[kit.card(`${d.capped?'At least ':''}${many(d.count,'article')} from ${many(d.outletCount,'outlet')}`,p_(`Outlets that used this name in ${SAY[c.span]}, most first.`),bars(d.outlets.slice(0,10)),d.outlets.length>10&&kit.more(moreOf(d.outlets.length-10,'outlet'),bars(d.outlets.slice(10),nf,d.outlets[0][1])),why,srcLine(r)),
    d.countries.length>0&&kit.card('Where the outlets are',bars(d.countries.slice(0,10)))];
}

/* ---------- the page ---------- */
const span=h('select',{ariaLabel:'Time to look at'},SPANS.map(([v,t])=>h('option',{value:v,textContent:t})));span.value='1w';
let lastAsk='',nowBox=h('div',{className:'social-stack social-now'}),nowAt=0,runs=0;
span.onchange=()=>{if(lastAsk)openTool(ID,lastAsk)};
const srv=async(k,o)=>{const r=await fetch(`/api/t/${k}?${new URLSearchParams(o)}`,{signal:AbortSignal.timeout(20000)}),d=await r.json().catch(()=>({}));if(!r.ok)throw Error(r.status===400&&d.error?d.error:'The Tracepoint server did not answer. Try again.');return d};
async function now(){
  if(Date.now()-nowAt<3e5)return;nowAt=Date.now();nowBox.replaceChildren(kit.wait('Reading what is popular now'));
  try{
    const d=await srv('social_now',{}),miss=n=>p_(`Could not check. ${n} did not answer.`),at={at:d.at},tap=(s,v)=>btn(s,()=>openTool(ID,v),'chip');
    nowBox.replaceChildren(h('h2',{textContent:'Popular right now'}),kit.grid(
      kit.card('Bluesky topics',d.sky.state==='err'?miss('Bluesky'):d.sky.list.length?fold(d.sky.list,5,l=>h('div',{},l.map(t=>h('div',{className:'social-row'},a_(t.name,t.url),t.why&&h('span',{textContent:t.why}),h('small',{textContent:[t.posts&&many(t.posts,'post'),t.kind,t.since&&'since '+ago(t.since)].filter(Boolean).join(' · ')})))),'topic'):p_('None found.'),srcLine(at,'Bluesky trends')),
      kit.card('News shared on Mastodon',d.news.state==='err'?miss('Mastodon'):d.news.list.length?fold(d.news.list,5,l=>h('div',{},l.map(t=>row(t.title,t.url,`${t.site} · ${many(t.uses,'share')} in 2 days`))),'story'):p_('None found.'),srcLine(at,'mastodon.social trends'))),
      kit.card('Mastodon hashtags',d.tags.state==='err'?miss('Mastodon'):d.tags.list.length?h('div',{className:'chips social-chips'},d.tags.list.map(t=>tap('#'+t.name,'#'+t.name))):p_('None found.'),d.tags.state!=='err'&&dim('Tap one to look it up.')));
  }catch{nowAt=0;nowBox.replaceChildren(kit.note('Could not load what is popular now. You can still search.','bad'))}
}
/* refused here as well, so an address or a number never leaves the device */
const refuse=v=>{v=v.normalize('NFKC');return/@/.test(v)?'This tool follows topics, not people. Account names and email addresses are not searched.':/(?:\+|\b)\(?\d(?:[\s().\/-]*\d){6,}\b/.test(v.replace(/\b(?:19|20)\d\d[-\/. ]+\d{1,4}(?:[-\/.]\d{1,2})?\b|\b\d{1,2}[-\/.]\d{1,2}[-\/.](?:19|20)\d\d\b/g,' '))?'Phone numbers are not searched here. Type a topic in words.':/https?:|www\./i.test(v)?'Links are not searched here. Type the topic in words.':''};

tool({
  id:ID,name:'News and social topics',group:'SOCMINT',
  about:'See what the news and public posts say about a topic, event, place or organisation, and when it peaked. Topics only, never people.',
  takes:[],kinds:['topic','place','city','country','company'],
  ask:'wildfire, London flood, data breach',examples:['wildfire','data breach','Red Cross'],
  icon:'M4 5h12v14H6a2 2 0 0 1-2-2zM16 9h4v8a2 2 0 0 1-2 2h-2M7 9h6M7 13h6',
  verbs:'(?:latest )?news(?: about| on| for)?|what are people saying about|social (?:buzz|posts) (?:about|on)',cmd:'news',rules:'free',button:'Look up',
  build:()=>[h('label',{className:'social-span'},'Time',span),nowBox],
  show(){if(!lastAsk)now()},
  stopped(){nowBox.hidden=true},
  async run(v,{paint,live}){
    const no=refuse(v);if(no)throw Error(no);
    const me=++runs,on=()=>live()&&me===runs;nowBox.hidden=true;lastAsk=v;
    const c={...await srv('social',{q:v}),ask:v,span:span.value};if(!on())return'Stopped';
    if(c.person){
      let r;try{r=await news(c,'art',on)}catch(e){if(e.message==='stopped')return'Stopped';throw Error('Could not check the news. '+e.message+' This may be the name of a person, so only news outlets are counted, never posts. If you meant a place, event or organisation, add a plain word that says so, such as earthquake or company.')}
      paint(...drawName(r,c));
      return r.d.wide?`${r.d.capped?'At least ':''}${many(r.d.count,'article')} from ${many(r.d.outletCount,'outlet')}`:'Not enough news to show';
    }
    const lead=h('div'),A=h('div',{className:'social-stack'},kit.wait('Reading the news')),VO=h('div',{className:'social-stack'}),TO=h('div',{className:'social-stack'}),D=h('div'),P=h('div',{className:'social-stack'},kit.wait('Reading public posts')),st={};
    /* one plain sentence at the top, rewritten as each source answers */
    const say=()=>{
      const l=[],a=c.art,p=st.posts;
      if(a?.all.length)l.push(`${a.all.length>=250?'At least 250 articles':many(a.all.length,'news article')} from ${many(a.outlets.length,'outlet')} in ${SAY[c.span]}${a.countries.length?`, mostly in ${andList(a.countries.slice(0,2).map(x=>x[0]))}`:''}.`);
      else if(a)l.push(`No news articles found in ${SAY[c.span]}.`);else if(st.artBad)l.push('The news could not be checked.');
      if(c.trend)l.push(`Coverage is ${c.trend} and was highest on ${when(c.peak[0],c.fine)}.`);
      if(c.tone)l.push(`The wording is ${c.tone}.`);
      if(p){const q=[];if(p.mastodon.state==='ok')q.push(`${p.mastodon.full?'at least ':''}${many(p.mastodon.read,'recent public post')} on Mastodon`);if(p.hn.state==='ok')q.push(`${many(p.hn.total,'story','stories')} on Hacker News`);const err=[['mastodon','Mastodon'],['hn','Hacker News'],['gov','GOV.UK']].filter(([k])=>p[k].state==='err').map(x=>x[1]);if(p.gov.state==='ok')q.push(`${many(p.gov.total,'UK government news item')}`);if(q.length)l.push(`${l.length&&!st.artBad?'Also':'There are'} ${andList(q)}.`);if(err.length)l.push(`${andList(err)} could not be checked.`);else if(!q.length)l.push('No public posts found.')}
      lead.replaceChildren(kit.card(c.q,h('p',{className:'social-lead',textContent:l.join(' ')||'Reading the sources.'}),st.more&&dim(st.more)));return l;
    };
    say();paint(h('div',{className:'social-stack'},lead,A,VO,TO,D,P));
    const posts=srv('social_posts',{q:v,span:c.span}).then(r=>{if(!on())return;st.posts=r;P.replaceChildren(drawPosts(r));say()}).catch(e=>{if(on())P.replaceChildren(kit.note('Could not check public posts. '+e.message,'bad'))});
    const again=()=>kit.bar(btn('Try the news again',()=>openTool(ID,v)));
    st.more='Next: news.';say();
    try{
      A.replaceChildren(...drawArt(await news(c,'art',on),c));
      if(c.art.all.length)for(const[mode,box,draw,name]of[['vol',VO,drawVol,'coverage over time'],['tone',TO,drawTone,'tone']]){
        st.more=`Still reading ${name}. GDELT allows one question every 5 seconds.`;say();box.replaceChildren(kit.wait('Reading '+name));
        try{const r=await news(c,mode,on);if(!on())return'Stopped';box.replaceChildren(draw(r,c))}catch(e){if(e.message==='stopped')return'Stopped';box.replaceChildren(kit.note(h('div',{},p_(`Could not check ${mode==='vol'?'coverage over time and tone':name}. ${e.message}`),again()),'bad'));st.part=1;break}
      }
      if(c.art.all.length&&!st.part)D.replaceChildren(deeper(c,on));
    }catch(e){if(e.message==='stopped')return'Stopped';if(!on())return'Stopped';st.artBad=1;A.replaceChildren(kit.note(h('div',{},p_('Could not check the news. '+e.message),p_('This does not mean there is no coverage. The other sources are above.'),again()),'bad'));A.before(P)}
    await posts;st.more='';return on()?say().join(' ')||'Done':'Stopped';
  },
});
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function'){
  const add=(name,gives,url,ok)=>SOURCES.push({group:'News and social',via:true,name,gives,key:'',test:()=>srcPing(url,ok)}),posts='/api/t/social_posts?q=wildfire&span=1w';
  add('GDELT Project','World news about a topic, over time','/api/t/social_gdelt?q=wildfire&mode=art&span=1w',d=>d.articles);
  add('Mastodon','Popular topics and public hashtags',posts,d=>d.mastodon.state!=='err');
  add('Bluesky','Popular topics','/api/t/social_now',d=>d.sky.state!=='err');
  add('Hacker News search','Stories people in technology discuss',posts,d=>d.hn.state!=='err');
  add('GOV.UK search','News from UK government bodies',posts,d=>d.gov.state!=='err');
}
}
