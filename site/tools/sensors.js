{
/* Sensors and disasters. Quakes (USGS) and small space weather files (NOAA) are read straight from the browser;
   GDACS, EONET, Safecast and the big aurora file go through sensors.worker.js. */
const Q='https://earthquake.usgs.gov/fdsnws/event/1/',W='https://services.swpc.noaa.gov/',DAY=864e5,YEAR=365.25*DAY;
const RAD=[[50,'50 km'],[100,'100 km'],[250,'250 km'],[500,'500 km']];
let R=store.get('sensors_r',100);if(!RAD.some(x=>x[0]===R))R=100;
let runs=0,ask=null,last='',lastRun=null,runner=null;

/* ---------- small helpers ---------- */
const NS='http://www.w3.org/2000/svg',S=(t,o,...k)=>{const e=document.createElementNS(NS,t);for(const a in o)e.setAttribute(a,o[a]);e.append(...k.filter(Boolean));return e};
const km=(a,b,c,d)=>{const x=Math.sin((c-a)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(x)))};
const bear=(a,b,c,d)=>(Math.atan2(Math.sin((d-b)*rad)*Math.cos(c*rad),Math.cos(a*rad)*Math.sin(c*rad)-Math.sin(a*rad)*Math.cos(c*rad)*Math.cos((d-b)*rad))/rad+360)%360;
const num=n=>n.toLocaleString('en'),one=n=>(+n).toFixed(1),dist=d=>d<1?'under 1 km':num(d<10?+d.toFixed(1):Math.round(d))+' km',many=(n,s)=>`${num(n)} ${s}${n===1?'':'s'}`;
const gap=ms=>{const m=Math.abs(ms)/6e4;return m<1?'less than a minute':m<90?many(Math.round(m),'minute'):m<2880?many(Math.round(m/60),'hour'):m<86400?many(Math.round(m/1440),'day'):m<1051200?many(Math.round(m/43800),'month'):many(Math.floor(m/525960),'year')},ago=t=>gap(Date.now()-t)+' ago';
const cap=s=>s[0].toUpperCase()+s.slice(1);
const when=(t,sec,z,named)=>new Date(t).toLocaleString(undefined,{...(z?{timeZone:z}:{}),...(named?{timeZoneName:'short'}:{}),day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',...(sec?{second:'2-digit'}:{})}),day=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}),mon=t=>new Date(t).toLocaleDateString(undefined,{month:'short',year:'numeric',timeZone:'UTC'});
const an=s=>(/^[aeiou]/i.test(s)?'an ':'a ')+s;
const iso=t=>new Date(t).toISOString().slice(0,19);
const P=(s,c='')=>h('p',{textContent:s,className:c});
/* a row with our own word in the pill; loud fills it */
const row=(word,loud,title,why,...k)=>{const c=kit.check(loud===2?'bad':loud?'warn':'none',title,why);c.firstChild.textContent=word;c.classList.add('sensors-c');if(k.length)c.lastChild.append(h('div',{className:'sensors-acts'},...k));return c};
const mapBtn=(la,lo,z=24)=>btn('Show on map',()=>{go('cams');fly(lo,la,z)},'chip');
const links=(...l)=>h('div',{className:'sensors-links'},l.map(([s,u])=>kit.link(s,u)));
const fold=(l,n,s)=>[...l.slice(0,n),l.length>n&&kit.more(`${s} (${num(l.length-n)} more)`,...l.slice(n))];
const getText=async(u,ms=20000)=>{const r=await fetch(u,{signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error(r.status);return r.text()};
const safe=u=>{try{return new URL(u).protocol==='https:'?u:''}catch{return''}};

/* ---------- clocks ---------- */
/* Milliseconds ahead of UTC in a zone at one moment, and the real moments a wall clock reading stands for:
   none when the clocks skipped it in spring, two when they went back over it in autumn */
const ahead=(t,z)=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:z,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(t).map(x=>[x.type,+x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(t/1000)*1000};
const moments=(s,z)=>{const w=Date.parse(s+'Z');return Number.isFinite(w)?[...new Set([-DAY,0,DAY].map(d=>w-ahead(w+d,z)))].filter(t=>t+ahead(t,z)===w).sort((a,b)=>a-b):[]};
const NEW=[['Calcutta','Kolkata'],['Saigon','Ho Chi Minh'],['Katmandu','Kathmandu'],['Rangoon','Yangon'],['Kiev','Kyiv'],['Godthab','Nuuk'],['Asmera','Asmara'],['Coral Harbour','Atikokan']];   // browsers still list some cities by old names
const HERE=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';

/* ---------- place ---------- */
const parsePt=s=>{const m=s.match(/^\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([NSns])?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EWew])?\s*$/);if(!m)return null;
  let a=+m[1],b=+m[3];if(/s/i.test(m[2]||''))a=-Math.abs(a);if(/w/i.test(m[4]||''))b=-Math.abs(b);if(Math.abs(a)>90||Math.abs(b)>180)throw Error('Latitude goes from -90 to 90 and longitude from -180 to 180');return[a,b]};
const tail=l=>String(l||'').split(',').pop().trim();
async function find(v){
  const p=parsePt(v),g=async q=>{try{return(await getJSON('/api/t/geo?'+q)).results||[]}catch{return null}};
  const r2=x=>+(+x).toFixed(2);    // about 1 km: enough here, and no exact address goes to a source
  if(p){const r=await g(`lat=${r2(p[0])}&lon=${r2(p[1])}`),l=r?.[0]?.label;const b=l?l.split(',').map(s=>s.trim()).filter(s=>!/\d/.test(s)):[];return{la:r2(p[0]),lo:r2(p[1]),name:b.length>1?[b[Math.max(0,b.length-3)],b.at(-1)].join(', '):`${r2(p[0])}, ${r2(p[1])}`,country:b.length>1?tail(l):''}}
  if(v.length<2||!/[\p{L}\p{N}]/u.test(v))throw Error('Enter a place, or coordinates such as 35.68, 139.76');
  const r=await g('q='+encodeURIComponent(v));
  if(!r)throw Error('Place search is not answering. Try coordinates, such as 35.68, 139.76');
  if(!r.length)throw Error('No place by that name. Try a nearby town, or coordinates');
  const x=r[0],c=tail(x.label),b=x.bbox,wide=b&&km(b[1],b[0],b[3],b[2])>500;
  const others=r.slice(1).filter(y=>km(x.lat,x.lon,y.lat,y.lon)>25).map(y=>{const l=y.label.split(',').map(s=>s.trim()).filter(s=>s&&!/\d/.test(s));return[[...new Set([l[0],...l.slice(-2)])].join(', '),`${r2(y.lat)}, ${r2(y.lon)}`]}).slice(0,5);
  return{wide,others,la:r2(x.lat),lo:r2(x.lon),name:x.name===c?c:[x.name,c==='United States'&&x.label.split(',').map(s=>s.trim()).filter(s=>!/\d/.test(s)).at(-2),c].filter((s,i,a)=>s&&a.indexOf(s)===i).join(', '),country:c,also:x.label};
}

/* ---------- quakes ---------- */
const quake=f=>{const p=f.properties,c=f.geometry.coordinates;return{m:p.mag,place:p.place||'Place not named',t:p.time,lo:c[0],la:c[1],z:Math.max(0,c[2]||0),url:safe(p.url),felt:p.felt||0,type:p.type||'earthquake',alert:p.alert,tsunami:p.tsunami,seen:p.status!=='automatic'}};
const near=(q,o)=>{o.d=km(q.la,q.lo,o.la,o.lo);o.r=Math.hypot(o.d,o.z);o.dir=bear(q.la,q.lo,o.la,o.lo);o.i=shake(o.m,o.r);return o};
/* How strong it felt (Mercalli scale) from size and distance: Allen, Wald and Worden 2012. Checked against 1,208 squares of public
   reports for 15 quakes from M2.4 to M7.5: middle error under half a step above M3. It knows nothing about local soil. */
const shake=(m,r)=>{if(m==null)return 0;const k=-.209+2.042*Math.exp(m-5);return 2.085+1.428*m-1.402*Math.log(Math.max(1,Math.hypot(r,k)))+(r>50?.078*Math.log(r/50):0)};
const FEEL=2.5,FAINT=1.5,feel=i=>i>=6?'strong enough to cause damage':i>=4.5?'strong shaking':i>=3.5?'most people indoors would notice':i>=FEEL?'some people would notice':i>=FAINT?'at most a faint tremble, if you were still and indoors':'too weak to feel here';
const kind=o=>o.type==='earthquake'?'':o.type[0].toUpperCase()+o.type.slice(1)+', not a natural quake. ';
const quakeRow=(o,here,extra,z)=>row('M '+(o.m==null?'?':one(o.m)),here&&o.i>=FEEL?2:!here&&o.m>=6.5?2:!here&&o.m>=6?1:0,o.place,
  [kind(o)+when(o.t,0,z)+' ('+ago(o.t)+')',here&&cap(`${dist(o.d)} ${dir(o.dir)} of here`),`${Math.round(o.z)} km deep`,here&&cap(feel(o.i)),o.felt?`${many(o.felt,'person').replace('persons','people')} reported feeling it`:'',extra].filter(Boolean).join('. ')+'.',
  o.url&&kit.link('USGS page',o.url),mapBtn(o.la,o.lo));
const base=q=>`latitude=${q.la}&longitude=${q.lo}`;
const lines=s=>s.split('\n').slice(1).map(l=>l.split('|')).filter(a=>a.length>10).map(a=>({t:Date.parse(a[1]+'Z'),m:+a[10]})).filter(o=>Number.isFinite(o.t));
/* USGS lists quakes well from about M2.5 in the United States and only from about M4.5 elsewhere, so counts of smaller ones
   say more about the list than about the ground. Rough outlines are enough; whole() then checks the list itself. */
const inUS=(a,o)=>a<=49.5&&o>=-125.5&&o<=-66.5&&a>=(o<-114?32.4:o<-106.5?31.3:o<-97?25.8+(-97-o)*.6:24.4)||a>=51&&a<=72&&(o<=-130||o>=172)||a>=18&&a<=23&&o>=-161&&o<=-154||a>=17&&a<=19.5&&o>=-68.5&&o<=-64;
/* Each half step down in size should bring about three times as many quakes. Far fewer means the small ones are missing. */
const whole=(l,m)=>{const n=(a,b)=>l.filter(o=>o.m>=a&&o.m<b).length;while(m<5&&l.length>=60&&n(m,m+.5)<1.8*n(m+.5,m+1))m+=.5;return m};
/* Ten years of quakes, from the smallest size that is fully listed and still fits in one answer */
async function tenYears(q){
  const from=Date.now()-10*YEAR,low=inUS(q.la,q.lo)?2.5:4.5;
  for(const m of[2.5,3,4,4.5,5].filter(m=>m>=low)){const l=lines(await getText(`${Q}query?format=text&${base(q)}&maxradiuskm=${R}&minmagnitude=${m}&starttime=${iso(Math.floor(from/DAY)*DAY)}&limit=2000`));if(l.length<2000){const min=whole(l,m);return{min,l:l.filter(o=>o.m>=min),from}}}
  throw Error('too many');
}
async function quakes(q){
  const now=Date.now(),J=u=>getJSON(u),geo=o=>o.features.map(f=>near(q,quake(f)));
  const[a,b,c,d]=await Promise.allSettled([J(`${Q}query?format=geojson&${base(q)}&maxradiuskm=${R}&starttime=${iso(Math.floor((now-30*DAY)/36e5)*36e5)}&limit=500`).then(geo),tenYears(q),
    J(`${Q}query?format=geojson&${base(q)}&maxradiuskm=${R}&starttime=1900-01-01&minmagnitude=4&orderby=magnitude&limit=12`).then(geo),
    J(`${Q}count?format=geojson&${base(q)}&maxradiuskm=${R}&starttime=1976-01-01&minmagnitude=5`).then(x=>x.count)]);
  return{recent:a.value,ten:b.value,top:c.value,five:d.value};
}
/* This month against every 30 day spell of the last ten years, a day apart */
function usual(ten){
  const now=Date.now(),t=ten.l.map(o=>o.t).sort((a,b)=>a-b),n=t.filter(x=>x>now-30*DAY).length,w=[];let i=0,j=0;
  for(let e=ten.from+30*DAY;e<now-30*DAY;e+=DAY){while(j<t.length&&t[j]<=e)j++;while(i<t.length&&t[i]<=e-30*DAY)i++;w.push(j-i)}
  w.sort((a,b)=>a-b);const under=w.filter(x=>x<n).length/w.length,over=w.filter(x=>x>n).length/w.length,mid=w[w.length>>1],y=t.length/10;
  const yrs=Array(11).fill(0);for(const x of t)yrs[Math.floor((now-x)/YEAR)]++;const burst=t.length?Math.max(...yrs)/t.length:0;
  /* one or two quakes are not a trend, so they are only called rare, and only where ten years hold very few */
  const word=n>2&&under>=.98?'far more than usual':n>2&&under>=.85?'more than usual':n&&n<3&&t.length<10?'rare here':over>=.95?'fewer than usual':'usual';
  return{n,mid,under,word,burst,min:ten.min,year:y,total:t.length,loud:word==='far more than usual'?2:word==='more than usual'||word==='rare here'?1:0};
}
const rate=y=>y>=24?`about ${num(Math.round(y/12))} a month`:y>=1.5?`about ${num(Math.round(y))} a year`:y>=.75?'about one a year':y>0?`about one every ${num(Math.round(1/y))} years`:'none in ten years';

/* ---------- charts ---------- */
const bars=(l,{label,h:H=120,max,mark})=>{   // l: [{v,name,tip,soft}]
  const Wd=330,x0=4,y0=18,bw=(Wd-8)/l.length,top=max||Math.max(1,...l.map(o=>o.v)),y=v=>y0+(H-y0-20)*(1-v/top),big=l.reduce((m,o,i)=>o.v>l[m].v?i:m,0);
  const s=S('svg',{viewBox:`0 0 ${Wd} ${H}`,class:'sensors-ch',role:'img','aria-label':label});
  s.append(S('line',{x1:0,x2:Wd,y1:H-20,y2:H-20,class:'l'}));
  if(mark){s.append(S('line',{x1:0,x2:Wd,y1:y(mark[0]),y2:y(mark[0]),class:'l','stroke-dasharray':'2 4'}),S('text',{x:0,y:y(mark[0])-4},mark[1]))}
  l.forEach((o,i)=>{const x=x0+i*bw,g=S('g',{},S('title',{},o.tip),S('rect',{x,y:0,width:bw,height:H-20,class:'hit'}),o.v>0&&S('rect',{x:x+1,y:Math.min(y(o.v),H-22),width:Math.max(1,bw-2),height:Math.max(2,H-20-y(o.v)),rx:Math.min(3,bw/4),class:o.soft?'b2':'b'}));
    if(!mark&&(i===big||i===l.length-1)&&o.v>0)g.append(S('text',{x:x+bw/2,y:y(o.v)-5,'text-anchor':'middle',class:'t'},num(o.v)));
    if(o.name)g.append(S('text',{x:i===0?0:i===l.length-1?Wd:x+bw/2,y:H-5,'text-anchor':i===0?'start':i===l.length-1?'end':'middle'},o.name));s.append(g)});
  return s;
};
const plot=(q,l)=>{       // where the last month's quakes were, this place in the middle
  const s=S('svg',{viewBox:'0 0 330 300',class:'sensors-ch',role:'img','aria-label':`Quakes around ${q.name} in the last 30 days, by distance and direction`}),cx=165,cy=152,rr=130;
  for(const k of[.5,1])s.append(S('circle',{cx,cy,r:rr*k,class:'l'}),S('text',{x:cx+4,y:cy-rr*k+13},num(R*k)+' km'));
  s.append(S('text',{x:cx,y:12,'text-anchor':'middle',class:'t'},'North'),S('path',{d:`M${cx-6} ${cy}h12M${cx} ${cy-6}v12`,class:'l'}));
  for(const o of[...l].sort((a,b)=>b.m-a.m)){const d=o.d/R*rr,a=o.dir*rad;s.append(S('g',{},S('title',{},`M ${one(o.m||0)}, ${o.place}, ${ago(o.t)}`),S('circle',{cx:cx+d*Math.sin(a),cy:cy-d*Math.cos(a),r:Math.max(3.5,2+(o.m||0)*1.7),class:(Date.now()-o.t<7*DAY?'b':'b2')+' r'})))}
  return s;
};

/* ---------- space weather ---------- */
const STORM={0:'none',1:'minor',2:'moderate',3:'strong',4:'severe',5:'extreme'};
/* NOAA's own scale: days per 11 year cycle, and how far from the magnetic pole the aurora is typically seen */
const GDAYS={1:'about 900 days in every 11 years',2:'about 360 days in every 11 years',3:'about 130 days in every 11 years',4:'about 60 days in every 11 years',5:'about 4 days in every 11 years'},GLAT={2:55,3:50,4:45,5:40};
const RTEXT={1:'Minor: shortwave radio may drop now and then',2:'Moderate: shortwave radio out in places for tens of minutes',3:'Strong: shortwave radio out over a wide area for about an hour',4:'Severe: shortwave radio out on most of the sunlit side for an hour or two',5:'Extreme: shortwave radio out on the whole sunlit side for hours'};
const magLat=(la,lo)=>Math.asin(Math.sin(la*rad)*Math.sin(80.8*rad)+Math.cos(la*rad)*Math.cos(80.8*rad)*Math.cos((lo+72.7)*rad))/rad;
/* NOAA counts from the minus step: Kp 5- (4.67) is already G1, and 9- (8.67) is still G4 */
const gOf=k=>k>=9?5:k>=7.6?4:k>=6.6?3:k>=5.6?2:k>=4.6?1:0;
async function space(q){
  const J=u=>getJSON(W+u),[a,b,c,d,e]=await Promise.allSettled([J('products/noaa-scales.json'),J('products/noaa-planetary-k-index-forecast.json'),J('products/alerts.json'),J('json/goes/primary/xray-flares-latest.json'),q?getJSON(`/api/t/sensors_aurora?lat=${q.la}&lon=${q.lo}`):null]);
  const o={failed:[a,b].some(x=>x.status==='rejected')},s=a.value,now=Date.now();
  if(s?.[0])o.now={G:+s[0].G.Scale||0,R:+s[0].R.Scale||0,S:+s[0].S.Scale||0,at:Date.parse(s[0].DateStamp+'T'+s[0].TimeStamp+'Z'),r1:+s[1]?.R?.MinorProb,r3:+s[1]?.R?.MajorProb};
  if(Array.isArray(b.value)){o.k=b.value.map(x=>({t:Date.parse(x.time_tag+'Z'),k:+x.kp,ahead:x.observed==='predicted'})).filter(x=>Number.isFinite(x.t)&&Number.isFinite(x.k));
    const past=o.k.filter(x=>!x.ahead&&x.t<=now);o.kp=past.at(-1);o.next=o.k.filter(x=>x.t+108e5>now&&x.t<now+DAY).reduce((m,x)=>!m||x.k>m.k?x:m,null)}
  if(Array.isArray(c.value))o.notes=c.value.filter(x=>Date.parse(x.issue_datetime.replace(' ','T')+'Z')>now-7*DAY).map(x=>{const m=String(x.message).replace(/\r/g,''),g=k=>m.match(new RegExp(k+': *(.+)'))?.[1]?.trim(),z=s=>s?Date.parse(s.replace(/(\d{4}) (\w{3}) (\d+) (\d\d)(\d\d) UTC.*/,'$3 $2 $1 $4:$5 UTC')):NaN;
    return{t:Date.parse(x.issue_datetime.replace(' ','T')+'Z'),head:m.match(/^(?!Space Weather|Serial|Issue)(?:[A-Z]+ )?(?:ALERT|WARNING|WATCH|SUMMARY): *.+$/m)?.[0]?.trim(),till:z(g('Now Valid Until')||g('Valid To')),impact:m.match(/Potential Impacts:([\s\S]+)$/)?.[1]?.replace(/\s+/g,' ').trim().slice(0,400)}}).filter(x=>x.head);
  o.flare=Array.isArray(d.value)?d.value[0]:null;o.aurora=e.value;
  if(q){o.mag=magLat(q.la,q.lo);o.sun=sunAt(q.la,q.lo,now).alt}
  return o;
}
function auroraText(o){
  const a=o.aurora,m=Math.abs(o.mag),need=m>=60?1:[2,3,4,5].find(g=>GLAT[g]<=m+.5),g=gOf(o.next?.k||0),dark=o.sun<-6;
  const normal=need===1?'This far towards the pole, aurora is common on dark clear nights.':need?`Here it usually takes ${an(STORM[need])} storm (G${need}), which comes on ${GDAYS[need]}.`:'This is too far from the poles: even extreme storms are rarely seen from here.';
  if(!a)return{line:'The aurora model did not answer.',normal,word:'No answer'};
  const w=dark?'':' It is not dark here now, so nothing would show.',top=a.here;
  if(top>=40)return{word:dark?'Likely':'Daylight',loud:dark?1:0,line:`${top}% chance of aurora overhead in the next hour.${w}`,normal};
  if(top>=10||a.near>=20)return{word:dark?'Possible':'Daylight',loud:dark?1:0,line:`${top}% chance overhead in the next hour, and up to ${a.near}% a little nearer the pole, which can be seen low in the sky.${w}`,normal};
  return{word:'Unlikely',line:`${top}% chance overhead in the next hour.`+(g&&need&&g>=need?` But a G${g} storm is forecast in the next 24 hours, so look again tonight.`:''),normal};
}
const kChart=o=>{const l=o.k.filter(x=>x.t>Date.now()-3*DAY&&x.t<Date.now()+3*DAY);let d='';return bars(l.map((x,i)=>{const n=new Date(x.t).toLocaleDateString(undefined,{weekday:'short',timeZone:'UTC'}),name=n!==d&&(i===0||i>4)&&i<l.length-4?n:'';d=n;return{v:x.k,soft:x.ahead,name,tip:`${when(x.t)}: Kp ${one(x.k)}${x.ahead?', forecast':''}`}}),{label:'Kp index over the last three days, and the forecast for the next three',max:9,mark:[4.67,'Storm level (Kp 5- and up)']})};
function spaceCard(o,q){
  if(!o||(!o.now&&!o.kp))return kit.card('Space weather',kit.note('Could not check space weather. NOAA did not answer.','bad'));
  const n=o.now,G=n?n.G:gOf(o.kp.k),g2=gOf(o.next?.k||0),live=(o.notes||[]).filter(x=>x.till>Date.now()&&!/CANCEL/.test(x.head)),au=q&&auroraText(o);
  return kit.card('Space weather',
    row(G?'G'+G:'Quiet',G>=3?2:G?1:0,G?`${cap(an(STORM[G]))} magnetic storm is going on`:'No magnetic storm now',[o.kp&&`Kp is ${one(o.kp.k)} out of 9`,G?`NOAA counts G${G} storms on ${GDAYS[G]}`:'',o.next&&(g2?`Forecast: up to G${g2} (${STORM[g2]}) in the next 24 hours`:`Forecast: no storm in the next 24 hours, Kp up to ${one(o.next.k)}`)].filter(Boolean).join('. ')+'.'),
    n&&row(n.R?'R'+n.R:'Quiet',n.R>=3?2:n.R?1:0,n.R?RTEXT[n.R]:'No radio blackout now',(q?(o.sun>0?'The sun is up here, so a solar flare would affect shortwave radio here.':'It is night here, so solar flares do not black out shortwave radio here.'):'Only the sunlit side of the Earth is affected.')+(o.flare?.max_class&&Date.parse(o.flare.max_time)<Date.now()+DAY?` Latest solar flare: class ${o.flare.max_class}, ${ago(Date.parse(o.flare.max_time))}.`:'')+(n.r1>=0?` NOAA's chance of a minor or moderate blackout today: ${n.r1}%${n.r3>=0?`, and of a strong one ${n.r3}%`:''}.`:'')),
    n?.S>0&&row('S'+n.S,n.S>=3?2:1,`${cap(an(STORM[n.S]))} solar radiation storm is going on`,'This matters to satellites, astronauts and flights near the poles, not to people on the ground.'),
    au&&row(au.word,au.loud,'Aurora here',au.line+' '+au.normal),
    o.k?.length>0&&kit.more('Kp chart, last 3 days and next 3',P('White bars are measured, grey bars are the forecast. Days are in UTC.','dim'),kChart(o)),
    o.notes?.length>0&&kit.more(live.length?`NOAA notices in force now (${live.length}) and from the last week`:'NOAA notices from the last week',...[...live,...o.notes.filter(x=>!live.includes(x))].slice(0,12).map(x=>row(live.includes(x)?'In force':'Past',live.includes(x)?1:0,x.head.replace(/^(\w)(.*?):/,(_,a,b)=>a+b.toLowerCase()+':'),[when(x.t),live.includes(x)&&x.impact].filter(Boolean).join('. ')))),
    P('Source: NOAA Space Weather Prediction Center'+(n?.at?', '+when(n.at):'')+'.','dim'));
}

/* ---------- disasters ---------- */
const TYPE={quake:'Earthquake',storm:'Storm',flood:'Flood',volcano:'Volcano',fire:'Wildfire',drought:'Drought',tsunami:'Tsunami',landslide:'Landslide',dust:'Dust storm',temperature:'Extreme temperature',snow:'Snow',manmade:'Industrial',water:'Water colour',ice:'Iceberg',burn:'Planned burn'};
const SHORT={burn:'Burn',dust:'Dust',temperature:'Extreme',water:'Water'};
const LV={red:['Red',2,'GDACS red: a serious disaster is likely, with international help probably needed'],orange:['Orange',2,'GDACS orange: a medium impact is expected'],green:['Green',0,'GDACS green: a small impact is expected']};
const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^the /,'').replace(/&/g,'and').replace('turkiye','turkey').replace('russian federation','russia').replace('czech republic','czechia').replace('republic of the congo','republic of congo').replace('viet nam','vietnam').trim();
const evRow=(e,q)=>row(e.level?LV[e.level][0]:SHORT[e.type]||TYPE[e.type],e.level?LV[e.level][1]:0,(e.own&&!e.name.includes(e.own)?e.own+': ':'')+e.name,
  [e.level?TYPE[e.type]:'',e.text,q&&e.d!=null?(e.wide?`centre about ${dist(e.d)} away`:`${dist(e.d)} ${dir(e.dir)} of here`):'',e.from&&(e.to-e.from>DAY?`${day(e.from)} to ${day(e.to)}`:day(e.to||e.from)),e.src].filter(Boolean).join('. ')+'.',e.url&&kit.link('Report',e.url),!e.wide&&mapBtn(e.lat,e.lon,12));
/* The two lists are asked for on their own: NASA answers in a second, GDACS can hang */
const PARTS={gdacs:'GDACS',eonet:'NASA EONET'};
async function events(show){
  const got={},merge=()=>{const v=Object.keys(got),ok=v.map(k=>got[k]).filter(Boolean);return{at:ok.length?Math.min(...ok.map(d=>d.at)):Date.now(),events:ok.flatMap(d=>d.events),stale:ok.flatMap(d=>d.stale),failed:v.flatMap(k=>got[k]?got[k].failed:[PARTS[k]]),wait:Object.keys(PARTS).filter(k=>!v.includes(k)).map(k=>PARTS[k])}};
  await Promise.all(Object.keys(PARTS).map(async k=>{try{got[k]=await getJSON('/api/t/sensors_events?part='+k)}catch{got[k]=null}const d=merge();if(d.wait.length&&got[k])show?.(d)}));
  return Object.values(got).some(Boolean)?merge():null;
}
const missed=d=>[d.wait?.length>0&&kit.wait(`Still waiting for ${d.wait.join(' and ')}`),d.failed?.length>0&&kit.note(`Could not check ${d.failed.join(' and ')}. ${d.failed.length>1?'They':'It'} did not answer, so this list may be missing something.`,'bad'),d.stale?.length>0&&P(`${d.stale.map(s=>`${s.name} is not answering; its list is from ${ago(s.at)}`).join('. ')}.`,'dim')];
function around(d,q){
  const c=plain(q.country);
  for(const e of d.events){e.d=km(q.la,q.lo,e.lat,e.lon);e.dir=bear(q.la,q.lo,e.lat,e.lon);e.wide=['drought','flood'].includes(e.type);e.same=c&&e.countries.some(x=>plain(x)===c)}
  const keep=e=>e.type==='burn'?Date.now()-e.to<7*DAY:e.type==='fire'?Date.now()-e.to<21*DAY:true;   // NASA keeps fires open long after the last update
  const rank=e=>({red:0,orange:1}[e.level]??2)*1e5+e.d,l=d.events.filter(keep).filter(e=>!['ice','quake'].includes(e.type)||e.type==='quake'&&LV[e.level]?.[1]===2);
  const close=l.filter(e=>e.d<=(e.type==='storm'?800:e.wide?250:300)).sort((a,b)=>rank(a)-rank(b));
  return{close,land:l.filter(e=>e.same&&!close.includes(e)).sort((a,b)=>rank(a)-rank(b))};
}
function eventCard(d,q){
  if(!d)return kit.card('Disasters',kit.note('Could not check disasters. GDACS and NASA EONET did not answer.','bad'));
  const{close,land}=around(d,q),bad=d.failed.length;
  return kit.card('Disasters near here',...missed(d),
    ...close.length?fold(close.map(e=>evRow(e,q)),4,'Show the rest'):[P(bad||d.wait?.length?'None found in the sources that have answered.':'None found within 300 km (800 km for storms).')],
    land.length>0&&kit.more(`Elsewhere in ${q.country} (${land.length})`,P('These list the same country, but may be far from here.','dim'),...land.slice(0,25).map(e=>evRow(e,q))),
    P(`Sources: GDACS (European Commission and UN) and NASA EONET, ${when(d.at)}. Small local events are often not listed. Fires under about 5,000 hectares are mostly left out, except in the United States.`,'dim'));
}

/* ---------- radiation ---------- */
const sv=n=>n<1?n.toFixed(2):n.toFixed(1);
function radWord(s){return s.mid>.6&&s.low>.4?['Check',1,'far above normal ground levels']:s.high>1?['Mixed',1,s.mid>.2?'raised, with some very high spots':'mostly ordinary, with some very high spots']:s.mid>.5?['High',2,'well above normal']:s.mid>.2?['Raised',1,'a little above normal']:['Normal',0,'normal']}
function radCard(d,q){
  if(!d)return kit.card('Radiation',kit.note('Could not check radiation. Safecast did not answer. It is often slow for busy areas, so try again.','bad'));
  const s=d.recent||d.older,src=P('Source: Safecast volunteers, public domain (CC0). Survey readings only, turned from counts into microsieverts an hour (µSv/h) at 334 counts a minute each. These are not live and not official. µSv/h is a rate: staying a whole year at 0.1 µSv/h adds up to about 0.9 millisieverts.','dim');
  if(!s)return kit.card('Radiation',P('None found. No volunteer has measured within 50 km of here.'),src);
  const w=d.recent?radWord(s):['Old',radWord(s)[1]?1:0,radWord(s)[2]+' at that time'],odd=s.mid>.6&&s.low>.4;
  return kit.card('Radiation',
    row(w[0],w[1],`${sv(s.mid)} µSv/h ${d.recent?'is':'was'} the middle reading: ${w[2]}`,`Nine in ten fall between ${sv(s.low)} and ${sv(s.high)}. From a sample of ${many(s.n,'reading')} within ${s.within} km, taken ${mon(s.from)===mon(s.to)?'in '+mon(s.to):`${mon(s.from)} to ${mon(s.to)}`}. The newest in the sample is from ${ago(s.to)}.`),
    odd&&P('Even, high readings like these often come from a passenger jet passing over, where 2 to 7 µSv/h is normal. They can also mean a contaminated area.'),
    !odd&&s.mid>.2&&P('Granite, tiles, high ground and old fallout can all raise a reading. Compare with official monitors before drawing conclusions.'),
    d.partial&&P('Only part of the data loaded. Newer readings may exist.'),
    !d.recent&&!d.partial&&P('We found no readings from the last three years, so this says little about today.'),
    d.recent&&d.older&&P(`Older sample here (${[...new Set([mon(d.older.from),mon(d.older.to)])].join(' to ')}): ${sv(d.older.mid)} µSv/h in the middle, from ${many(d.older.n,'reading')}. The two may cover different streets.`),
    kit.more('What is normal?',kit.kv([['Most places outdoors','About 0.03 to 0.2 µSv/h'],['Passenger jet','About 2 to 7 µSv/h at cruising height'],['Why it varies','Rock, building stone, height above sea level and rain'],['Counters differ','Survey counters like these tend to read slightly above official monitors']]),links(['Safecast map','https://map.safecast.org/?y='+q.la+'&x='+q.lo+'&z=11'],['Official monitors in Europe','https://remap.jrc.ec.europa.eu/'],['Official monitors in the US','https://www.epa.gov/radnet'])),src);
}

/* ---------- a place ---------- */
const OFFICIAL=()=>kit.note(h('div',{},P('This is not a warning service, and data can be late or missing. In danger, follow your local emergency service.'),links(['US tsunami warnings','https://www.tsunami.gov/'],['USGS earthquakes','https://earthquake.usgs.gov/earthquakes/map/'],['European quakes (EMSC)','https://www.emsc-csem.org/'],['GDACS alerts','https://www.gdacs.org/'],['Weather warnings by country','https://severeweather.wmo.int/'],['NOAA space weather','https://www.spaceweather.gov/'])));
function quakeCard(q,k){
  const u=k.ten&&usual(k.ten),r=k.recent,top=(k.top||[]),t0=Date.now();
  if(!r&&!k.ten&&!k.top)return kit.card('Earthquakes',kit.note('Could not check earthquakes. USGS did not answer.','bad'));
  const l=r?[...r].sort((a,b)=>b.t-a.t):[],size=u?`M${u.min}+`:'';
  const years=k.ten?Array.from({length:10},(_,i)=>{const e=t0-(9-i)*YEAR,s=e-YEAR,n=k.ten.l.filter(o=>o.t>s&&o.t<=e).length;return{v:n,name:i===0?mon(s):i===9?'now':'',tip:`${mon(s)} to ${mon(e)}: ${many(n,'quake')}`}}):[];
  return kit.card(`Earthquakes within ${R} km`,
    u?row({'far more than usual':'Busy','more than usual':'Busier','fewer than usual':'Quieter','rare here':'Rare',usual:u.total?'Usual':'None'}[u.word],u.loud,u.total?`${u.n?many(u.n,'quake'):'No quakes'} of ${size} in 30 days: ${u.word.replace(' here','')} here`:`No quake of ${size} in the last ten years`,
      u.total?`A typical 30 days has ${u.mid||'none'}. ${u.n>2?`This is busier than ${Math.min(99,Math.floor(u.under*100))}% of 30 day spells in the last ten years. `:''}${u.total<10?`Ten years had only ${u.total} in all.`:`The ten year average is ${rate(u.year)}${u.burst>=.4?`, but ${Math.round(u.burst*100)}% of them came within one year`:''}.`}`:u.min>=4?'Smaller quakes may have happened: the USGS list leaves most of them out here.':'This is a quiet place for earthquakes.'):kit.note('Could not compare with past years. USGS did not answer.','bad'),
    ...r?(l.length?[P(`${r.length>=500?'Newest 500':many(l.length,'quake')} of any size on record in the last 30 days.`),...fold(l.map(o=>quakeRow(o,q)),3,'Show the rest')]:[P('None found in the last 30 days, of any size.')]):[kit.note('Could not load the newest quakes.','bad')],
    l.length>1&&kit.more('Where they were',P('White: last 7 days. Grey: older. Bigger dots are stronger quakes.','dim'),plot(q,l)),
    u?.total>0&&kit.more(`${size} quakes in each of the last ten years`,bars(years,{label:`Quakes of ${size} in each of the last ten 12 month spells`}),kit.table(['12 months to','Quakes'],years.map((y,i)=>[mon(t0-(9-i)*YEAR),y.v]))),
    k.top&&(top.length?kit.more(`Biggest since 1900: M ${one(top[0].m)}, ${new Date(top[0].t).getUTCFullYear()}`,k.five!=null&&P(k.five?`${many(k.five,'quake')} of M5 or more since 1976${k.five>4?', '+rate(k.five/((t0-Date.UTC(1976,0,1))/YEAR)):''}.`:'No quake of M5 or more since 1976.'),...top.map(o=>quakeRow(o,q))):P('No quake of M4 or more on record here since 1900.')),
    P('Source: US Geological Survey, '+when(t0)+`. ${u?`The comparison starts at M${u.min} because smaller quakes ${u.min>2.5?'are not all listed here':'are less often listed'}. `:''}Older years are less complete. "Would notice" is our estimate from size and distance, not a measurement.`,'dim'),
    l.length>0&&kit.exports('quakes',l.map(o=>({magnitude:o.m,place:o.place,time_utc:iso(o.t),depth_km:Math.round(o.z),distance_km:Math.round(o.d),latitude:o.la,longitude:o.lo,type:o.type,felt_reports:o.felt,link:o.url}))));
}
function lead(q,x){
  const hot=[],calm=[],out=[],k=x.k,u=k?.ten&&usual(k.ten);
  if(k!==undefined){
    if(!k?.recent)out.push('new earthquakes');else{const f=k.recent.filter(o=>o.i>=FEEL&&Date.now()-o.t<2*DAY).sort((a,b)=>b.i-a.i)[0];if(f)hot.push(`an M${one(f.m)} ${f.type==='earthquake'?'quake':f.type} ${dist(f.d)} away, ${ago(f.t)}`)}
    if(!u)out.push('past earthquakes');else if(u.loud)hot.push(u.word==='rare here'?`${many(u.n,'quake')} of M${u.min} or more this month, which is rare here (${u.total} in ten years)`:`${u.word==='more than usual'?'more':'far more'} earthquakes than usual this month (${u.n}, against a typical ${u.mid||'none'})`);else calm.push(u.n?`earthquakes are ${u.word==='usual'?'at their usual level':u.word}`:`no quakes of M${u.min} or more in the last 30 days`);
  }
  if(x.e!==undefined){
    if(!x.e||x.e.failed.length)out.push('some disaster lists');
    if(x.e){const some=x.e.failed.length||x.e.wait?.length,c=around(x.e,q).close.filter(e=>e.type!=='burn'&&e.type!=='quake'),b=c.filter(e=>e.level==='red'||e.level==='orange'||['volcano','storm'].includes(e.type)),r=c.filter(e=>!b.includes(e));
      b.slice(0,2).forEach(e=>hot.push(`${e.level?e.level+' alert: ':e.type==='volcano'?'active volcano: ':'storm: '}${e.name} (${e.wide?'centred ':''}${dist(e.d)} away)`));if(b.length>2)hot.push(many(b.length-2,'more disaster'));
      if(r.length)hot.push(`${many(r.length,'smaller event')} nearby (${[...new Set(r.map(e=>TYPE[e.type].toLowerCase()))].join(', ')})`);else if(!b.length&&!some)calm.push('no listed disasters nearby')}
  }
  if(x.s!==undefined){
    if(!x.s?.now&&!x.s?.kp)out.push('space weather');else{const g=x.s.now?x.s.now.G:gOf(x.s.kp.k),r=x.s.now?.R||0,a=x.s.aurora&&auroraText(x.s);
      if(a?.loud)hot.push('aurora '+(a.word==='Likely'?'likely':'possible')+' in the sky now');if(g>=3)hot.push(an(STORM[g])+' magnetic storm');if(r>=2&&x.s.sun>0)hot.push(an(STORM[r])+' radio blackout');if(g<3&&r<2)calm.push(g?'only a small magnetic storm':'space weather is calm')}
  }
  if(x.r!==undefined){if(!x.r)out.push('radiation');else{const s=x.r.recent;if(s){const w=radWord(s);if(w[1])hot.push(`radiation was ${w[2]} when volunteers measured it (${mon(s.to)})`);else calm.push(`radiation was normal when volunteers measured it (${mon(s.to)})`)}else calm.push('there are no recent radiation readings')}}
  const join=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1),wait=['k','e','s','r'].some(z=>x[z]===undefined)||x.e?.wait?.length>0;
  return{hot,out,calm,wait,el:kit.card(q.name,h('p',{className:'sensors-big',textContent:hot.length?(hot.length===1?'One thing stands out here now.':many(hot.length,'thing')+' stand out here now.'):wait?'Nothing unusual so far. Still checking.':out.length&&!calm.length?'Could not check anything just now. Try again in a minute.':out.length?'Nothing unusual in what could be checked.':'Nothing unusual here now.'}),
    hot.length>0&&h('ul',{},hot.map(s=>h('li',{textContent:cap(s)+'.'}))),calm.length>0&&P((hot.length?'Otherwise: ':'')+(hot.length?join(calm):cap(join(calm)))+'.'),out.length>0&&P('Could not check: '+join(out)+'.'),
    q.wide&&kit.note(`${q.name} covers a wide area. This checks around one point in it, not all of it. For a closer answer, enter a town.`),
    q.also&&P(`Looking at ${q.also} (${q.la}, ${q.lo}).`,'dim'),
    kit.bar(mapBtn(q.la,q.lo),btn('Check again',()=>runner(last).catch(()=>{}),'chip')),
    q.others?.length>0&&h('div',{className:'sensors-gap'},kit.more(`Not the right place? (${q.others.length} more)`,h('div',{className:'sensors-else'},...q.others.map(([s,p])=>btn(s,()=>runner(p).catch(()=>{})))))))};
}
async function place(v,{paint,live}){
  const q=await find(v);last=v;if(!live())return'';
  const x={},box=(n,s='Checking')=>h('div',{},kit.card(n,kit.wait(s))),L=h('div'),K=box('Earthquakes'),E=box('Disasters near here'),A=box('Space weather'),Z=box('Radiation','Checking. Safecast can take up to 15 seconds');
  const top=()=>{const l=lead(q,x);L.replaceChildren(l.el);return l};top();
  paint(L,K,kit.grid(E,A),Z,OFFICIAL());
  const job=async(key,f,el,draw)=>{let d=null;try{d=await f()}catch{}if(!live())return;x[key]=d;try{el.replaceChildren(draw(d))}catch(e){x[key]=null;el.replaceChildren(draw(null));console.error(e)}top()};
  const ev=()=>job('e',()=>events(d=>{if(live()&&!x.e){x.e=d;E.replaceChildren(eventCard(d,q));top()}}).then(d=>d||x.e),E,d=>eventCard(d,q));
  const slow=[job('r',()=>getJSON(`/api/t/sensors_rad?lat=${q.la}&lon=${q.lo}`),Z,d=>radCard(d,q)),ev().then(()=>{if(live()&&(!x.e||x.e.failed.length))setTimeout(()=>live()&&ev(),6000)})];   // GDACS often answers the second time
  await Promise.all([job('k',()=>quakes(q),K,d=>quakeCard(q,d||{})),job('s',()=>space(q),A,d=>spaceCard(d,q)),Promise.race([slow[1],new Promise(r=>setTimeout(r,2500))])]);
  const l=lead(q,x);return`${q.name}: ${l.hot.length?l.hot.slice(0,2).join('; '):l.wait?'nothing unusual so far':l.out.length&&!l.calm.length?'no source answered, try again':l.out.length?'nothing unusual in what could be checked':'nothing unusual now'}`;
}

/* ---------- the whole world ---------- */
async function world({paint,live}){
  last='whole world';
  const c=(m,y)=>getText(`${Q}count?format=geojson&minmagnitude=${m}&starttime=${iso(Math.floor((Date.now()-y*YEAR)/DAY)*DAY)}`,8000).then(x=>JSON.parse(x).count);
  let E,say;const T=h('div'),D=h('div'),put=d=>{if(live()){E=d||E||null;say?.()}},get=async()=>{const d=await events(d=>E||put(d));put(d);return d};
  const first=get().then(d=>{if(live()&&(!d||d.failed.length))setTimeout(()=>live()&&get(),6000)});   // GDACS often answers the second time
  const[a,b,d,s]=await Promise.allSettled([getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_week.geojson').then(x=>x.features.map(f=>quake(f))),c(4.5,10),c(6,10),space(null)]);
  if(!live())return'';
  const l=(a.value||[]).sort((x,y)=>y.m-x.m),big=l[0],wk=b.value&&b.value/521.8,n=l.length,six=l.filter(o=>o.m>=6).length,word=!wk?'':n>wk*1.5?'more than usual':n<wk/1.5?'fewer than usual':'about usual',g=s.value?.now?.G;
  say=()=>{const serious=E?E.events.filter(x=>['red','orange'].includes(x.level)).sort((x,y)=>(x.type==='drought')-(y.type==='drought')||(x.level==='red'?0:1)-(y.level==='red'?0:1)||y.to-x.to):[],now=serious.filter(x=>x.type!=='drought'&&x.to>Date.now()-7*DAY);
  const half=!E||E.failed.length||E.wait.length,miss=[!a.value&&'earthquakes',(E===null||E?.failed.length)&&'some disaster lists',!s.value?.now&&'space weather'].filter(Boolean);
  const rest=E?E.events.filter(x=>!serious.includes(x)&&x.type!=='quake'):[],types=[...new Set(rest.map(x=>x.type))].sort((x,y)=>(x==='ice')-(y==='ice')||(x==='burn')-(y==='burn'));
  T.replaceChildren(kit.card('The world now',h('p',{className:'sensors-big',textContent:big?`Biggest quake this week: M ${one(big.m)}, ${big.place}, ${ago(big.t)}.`:'Could not load this week\'s quakes.'}),
      (E||s.value?.now)&&P(cap([E&&(now.length?`${many(now.length,'serious disaster alert')} in the last week, not counting droughts`:half?'':'No serious new disaster alerts in the last week, apart from droughts'),s.value?.now&&(g?an(STORM[g])+' magnetic storm is going on':'space weather is calm')].filter(Boolean).join(', and ')||'No more could be checked')+'.'),miss.length>0&&P('Could not check: '+miss.join(', ')+'.'),kit.bar(btn('Check again',()=>runner('whole world').catch(()=>{}),'chip'))));
  D.replaceChildren(E===undefined?kit.card('Disasters',kit.wait('Checking')):E?kit.card('Disasters',...missed(E),...serious.length?fold(serious.map(x=>evRow(Object.assign(x,{wide:x.type==='drought'}))),4,'Show the rest'):[P(half?'No serious alerts in what could be checked.':'No orange or red alerts now.')],
      ...types.map(t=>{const m=rest.filter(x=>x.type===t).sort((x,y)=>y.to-x.to);return kit.more(`${TYPE[t]} (${m.length}${t==='fire'?', newest listed':''})`,...m.slice(0,30).map(x=>evRow(Object.assign(x,{wide:x.type==='drought'}))))}),P('Orange and red are GDACS levels for expected human impact. Sources: GDACS and NASA EONET, '+when(E.at)+'.','dim')):kit.card('Disasters',kit.note('Could not check disasters. GDACS and NASA EONET did not answer.','bad')))};
  say();paint(T,
    a.value&&kit.stats([[n,'quakes of M4.5+ in 7 days'],[wk?Math.round(wk):'?','in a normal week'],[six,'of M6+ this week'],[d.value?Math.round(d.value/10):'?','of M6+ in a normal year']]),
    a.value?kit.card('Biggest quakes this week',word&&P(`The number of quakes is ${word}.`),...fold(l.map(o=>quakeRow(o)),5,'Show the rest'),P('Source: US Geological Survey, '+when(Date.now())+'. "Normal" is the average of the last ten years.','dim'),kit.exports('world-quakes',l.map(o=>({magnitude:o.m,place:o.place,time_utc:iso(o.t),depth_km:Math.round(o.z),latitude:o.la,longitude:o.lo,felt_reports:o.felt,link:o.url})))):kit.card('Earthquakes',kit.note('Could not check earthquakes. USGS did not answer.','bad')),
    kit.grid(D,spaceCard(s.value,null)),OFFICIAL());
  await Promise.race([first,new Promise(r=>setTimeout(r,2500))]);
  return big?`Biggest quake this week: M ${one(big.m)}, ${big.place}`:'Quakes could not be loaded';
}

/* ---------- what was that shaking? ---------- */
async function shaking(v,{ts,tol,z},{paint,live}){
  const q=await find(v);last=v;if(!live())return'';
  const t=ts[0],end=ts.at(-1),from=iso(t-tol-15*6e4),to=iso(Math.min(Date.now()+6e4,end+tol)),odd=z!=='UTC'&&Math.abs(ahead(t,z)/36e5-q.lo/15)>3&&Math.abs(ahead(t,z)/36e5-q.lo/15)<21;
  const G=(r,m)=>getJSON(`${Q}query?format=geojson&${base(q)}&maxradiuskm=${r}&starttime=${from}&endtime=${to}&limit=300${m?'&minmagnitude='+m:''}`).then(x=>x.features.map(f=>near(q,quake(f))));
  const[a,b]=await Promise.allSettled([G(300),G(3000,5)]);if(!live())return'';
  if(!a.value&&!b.value)throw Error('Could not check. The earthquake list did not answer, so this is not a "no". Try again in a minute.');
  const seen=new Set(),l=[...(a.value||[]),...(b.value||[])].filter(o=>!seen.has(o.t+'|'+o.la)&&seen.add(o.t+'|'+o.la));
  for(const o of l){o.at=o.t+o.r/(o.r<300?3.5:4.4)*1000;o.off=ts.map(x=>o.at-x).reduce((a,b)=>Math.abs(b)<Math.abs(a)?b:a)}              // the shaking waves, S waves, cross rock at about 3.5 to 4.4 km a second
  const fit=l.filter(o=>Math.abs(o.off)<=tol).sort((x,y)=>y.i-x.i),yes=fit.filter(o=>o.i>=FEEL),may=fit.filter(o=>o.i<FEEL&&o.i>=FAINT),no=fit.filter(o=>o.i<FAINT),best=yes[0]||may[0],fresh=Date.now()-end<36e5,half=!a.value||!b.value;
  const R2=o=>quakeRow(o,q,`Shaking would reach here about ${when(o.at,1,z)}, ${gap(o.off)} ${o.off<0?'before':'after'} the time you gave`,z),what=o=>o.type==='earthquake'?'quake':o.type;
  const say=yes.length?`${tol>18e5?'Best match:':'Most likely'} an M ${one(best.m)} ${what(best)}, ${dist(best.d)} away.`:may.length?`Maybe an M ${one(best.m)} ${what(best)}, ${dist(best.d)} away, but it would have been faint here.`:'No matching earthquake on record.';
  paint(kit.card(`${q.name}, ${when(t,0,z,1)}`,h('p',{className:'sensors-big',textContent:say}),
      ts.length>1&&P('The clocks went back that night, so this time came twice. Both were searched.'),
      odd&&kit.note(`The time was read as ${z.replace(/_/g,' ')} time, but ${q.name} is probably in another time zone. If you meant the local time there, pick its time zone under Clock and search again.`),
      yes.length?P(`It fits the time and place, and by our estimate was strong enough to notice here.${tol>18e5?' The time span is wide, so this could be chance.':''} ${yes.length>1?`${many(yes.length-1,'other quake')} also ${yes.length===2?'fits':'fit'}.`:''}`):may.length?P('If what you felt was strong or loud, look at the other causes below.'):
        [P(no.length?`${many(no.length,'quake')} happened at the time, but too small or too far away to feel here.`:`USGS lists no quake that would have reached here within ${gap(tol)} of that time.`),P('This does not rule one out. '+(inUS(q.la,q.lo)?'Very small or shallow local ones can be missing.':'Outside the United States, quakes under about M4.5 are often missing from this list.')+(fresh?' New quakes can take 30 minutes or more to appear, so check again later.':''))],
      half&&kit.note(a.value?'Large quakes further than 300 km away could not be checked.':'Small quakes nearby could not be checked.','bad'),
      kit.bar(btn('Check again',()=>{ask={ts,tol,z};runner(v).catch(()=>{})},'chip'),btn('Everything near here',()=>runner(v).catch(()=>{}),'chip'))),
    (yes.length+may.length)>0&&kit.card('What fits',...fold([...yes,...may].map(R2),4,'Show the rest')),
    no.length>0&&kit.card('At that time, but too weak to feel',kit.more(many(no.length,'quake'),...no.slice(0,30).map(R2))),
    kit.card('Other common causes',kit.kv([['A single boom','Sonic boom from an aircraft, blasting at a quarry or building site, fireworks, a transformer, thunder far away'],['Rumble or rattle','Heavy trucks, trains, building work, strong wind, a landslide'],['In deep frost','Ground or ice cracking, often a loud bang at night'],['A flash and a boom','A bright meteor. The boom comes minutes after the flash']])),
    kit.card('Report it',P('Your report helps scientists find quakes that instruments miss.'),links(['Did you feel it? (USGS)','https://earthquake.usgs.gov/earthquakes/eventpage/tellus'],['I felt an earthquake (EMSC)','https://www.emsc-csem.org/'],['Fireball reports (AMS)','https://www.amsmeteors.org/members/imo/report_intro'])),
    P(`Source: US Geological Survey. Times on this page are ${z.replace(/_/g,' ')} time. How it would feel is our estimate from size, depth and distance.`,'dim'),OFFICIAL());
  return say;
}
function control({run,out}){
  runner=run;
  const pad=n=>String(n).padStart(2,'0'),loc=t=>{const d=new Date(t);return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
  const spot=h('input',{type:'text',placeholder:'Town or coordinates',autocomplete:'off',spellcheck:false,maxLength:200}),time=h('input',{type:'datetime-local'}),zone=h('select',{},h('option',{value:'',textContent:`This device (${HERE().replace(/_/g,' ')})`}),h('option',{value:'UTC',textContent:'UTC'})),tol=h('select',{},[[10,'Within 10 minutes'],[30,'Within 30 minutes'],[120,'Within 2 hours'],[720,'Within 12 hours']].map(([v,s])=>h('option',{value:v,textContent:s})));tol.value='30';
  const lab=(s,e)=>h('label',{},s,e),quick=(s,f,near)=>btn(s,()=>{time.value=loc(f());zone.value='';tol.value=near},'chip');
  const go2=()=>{const p=spot.value.trim()||(last!=='whole world'?last:'');if(!p){spot.focus();return toast('Enter the place where you felt it')}if(!time.value){time.focus();return toast('Choose the time you felt it')}
    const z=zone.value||HERE(),ts=moments(time.value,z),t=ts[0];if(!ts.length)return toast(Number.isFinite(Date.parse(time.value))?'The clocks skipped that hour there. Check the time':'That time is not valid');if(t>Date.now()+9e4)return toast('That time has not happened yet');if(t<Date.UTC(1900,0,1))return toast('The records start in 1900');
    spot.value=p;ask={ts,tol:tol.value*6e4,z};run(p).catch(()=>{});out.scrollIntoView({block:'start',behavior:mode==='performance'?'auto':'smooth'})};
  const f=h('form',{className:'sensors-ask',onsubmit:e=>{e.preventDefault();go2()}},h('div',{className:'sensors-row'},lab('Where were you?',spot),lab('When?',time)),h('div',{className:'sensors-row'},quick('Just now',()=>Date.now(),'10'),quick('1 hour ago',()=>Date.now()-36e5,'30'),quick('Last night',()=>new Date().setHours(0,0,0,0),'720')),h('div',{className:'sensors-row'},lab('Clock',zone),lab('How sure of the time?',tol)),h('div',{className:'k-bar'},h('button',{type:'submit',className:'pri',textContent:'Find what it was'})));
  const m=kit.more('What was that shaking or boom?',f);m.addEventListener('toggle',()=>{if(!m.open)return;if(!time.value)time.value=loc(Date.now());
    if(zone.length<3)zone.append(...(Intl.supportedValuesOf?.('timeZone')||[]).filter(z=>z!=='UTC').map(z=>h('option',{value:z,textContent:NEW.reduce((s,[a,b])=>s.replace(a,b),z.replace(/_/g,' '))})))});
  const r=h('select',{ariaLabel:'Earthquakes within'},RAD.map(([v,s])=>h('option',{value:v,textContent:'Quakes within '+s})));r.value=R;r.onchange=()=>{R=+r.value;store.set('sensors_r',R);if(last&&last!=='whole world'&&out.childElementCount)run(last).catch(()=>{})};
  const me=btn('Use my position',()=>{if(!navigator.geolocation)return toast('This browser cannot share its position');toast('Asking your device');const n=runs;navigator.geolocation.getCurrentPosition(p=>n===runs&&run(p.coords.latitude.toFixed(2)+', '+p.coords.longitude.toFixed(2)).catch(()=>{}),e=>toast(e.code===1?'Position is off for this site. Type a town instead':'Your device could not find its position. Type a town instead'),{timeout:15000,maximumAge:6e5})});
  return h('div',{className:'sensors-ask'},h('div',{className:'sensors-row'},lab('Distance',r),btn('Whole world',()=>run('whole world').catch(()=>{})),me),m);
}
tool({id:'sensors',name:'Sensors and disasters',group:'MASINT',about:'Earthquakes, radiation, space weather and disasters at any place: what is happening now, and how unusual that is.',
  ask:'Place or coordinates',examples:['San Francisco','Tokyo','Reykjavik','37.42, 141.03'],button:'Check',takes:['coord'],kinds:['place','coord'],cmd:'sensors',
  icon:'M2 12h4l2.5-7 4 14 3-10 1.5 3H22',verbs:'(?:sensors?|earthquakes?|quakes?|radiation|disasters?|aurora)(?: near| in| at| around| for)?',
  build:control,
  async run(v,o){runs++;const a=ask;ask=null;v=v.slice(0,200);if(a)return shaking(v,a,o);return/^(?:the )?(?:(?:whole|entire) )?(?:world|earth|globe)$|^everywhere$/i.test(v)?world(o):place(v,o)}});
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')for(const[name,gives,u,ok,via]of[
  ['USGS earthquake catalogue','Every quake on record near a place, since 1900',Q+'count?format=geojson&minmagnitude=6&starttime=2020-01-01',d=>d.count>0],
  ['NOAA space weather','Magnetic storms, radio blackouts and aurora',W+'products/noaa-scales.json',d=>d[0]],
  ['GDACS and NASA EONET','Open disasters around the world','/api/t/sensors_events',d=>d.events?.length&&!d.failed.length,1],
  ['Safecast','Radiation readings by volunteers','/api/t/sensors_rad?lat=64.15&lon=-21.9',d=>d.recent||d.older,1]])SOURCES.push({name,gives,group:'Sensors and disasters',key:'',via,test:()=>srcPing(u,ok)});
}
