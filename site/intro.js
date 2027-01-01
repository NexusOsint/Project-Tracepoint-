'use strict';
/* The opening. Stars leave their traces above a summit, the traces close into the globe, the name and the loading bar come up, and the globe's dots fly to the places of the dots on the home page. opening.js draws it, peak-tall.js or peak-wide.js holds the mountain and the stars.
   This file also starts every other script, in the order of the data-app links in index.html, so nothing here may stop that from happening.
   When the last one has run it sends 'tp-ready'. Use that in place of DOMContentLoaded or load, which can be long past. 'tp-intro' follows when the opening has gone.
   Seen once per visit. A tap, a key or the Skip button hurries it to the loading bar. Settings can turn it off. */
{
const files=[...document.querySelectorAll('link[data-app]')].map(l=>l.getAttribute('href'));
let begun=false,done=0;
const load=()=>{if(begun)return;begun=true;
  for(const f of files){const s=document.createElement('script');s.async=false;s.src=f;s.onload=s.onerror=()=>{if(++done===files.length)dispatchEvent(new Event('tp-ready'))};document.body.append(s)}};
const read=(k,d)=>{try{return JSON.parse(localStorage['tp_'+k])??d}catch{return d}};
let seen=true;try{seen=!!sessionStorage.tp_intro}catch{}
const deep=location.hash&&location.hash!=='#home';           // a link to one page or camera opens that page
/* terms.js runs this once the terms have been accepted. They are asked each time the site is opened. Nothing starts before that */
tpTerms(()=>{
if(seen||deep||read('intro',true)===false)load();
else try{play(false)}catch(e){document.querySelector('#intro')?.remove();for(const n of document.body.children)n.inert=false;load();setTimeout(()=>{throw e})}
});

/* again: shown from Settings, when the site is already there */
function play(again){
  /* Performance shows only the name and the bar. With less motion on, the globe stands still */
  const bare=read('mode','balanced')==='performance',still=bare||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const NAME=6.15,BAR=6.6,LOAD=6.75;                         // seconds: the name comes up, the bar comes up, the scripts start
  const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ease=(a,b,t)=>{const k=clamp((t-a)/(b-a));return k*k*k*(k*(k*6-15)+10)};
  const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
  /* a line of words that comes up letter by letter: class, from, to, then [tag, words, wait] */
  const lines=[],line=(cls,from,to,...parts)=>{const p=el('p',{className:'line '+cls}),l={p,from,to,parts:parts.map(([tag,words,wait])=>{const e=el(tag),i=[...words].map(c=>el('i',{textContent:c===' '?'\u00a0':c}));e.append(...i);p.append(e);return[i,wait,Math.min(.026,.36/i.length)]})};p.setAttribute('aria-hidden','true');lines.push(l);return l};
  if(!still){line('low',.35,4.6,['small','Every point',0]);line('low second',1.55,4.6,['span','leaves a trace',.25])}
  const name=line('title',NAME,1/0,['span','Tracepoint',0],['small','The Peak of Public Intelligence',.35]);
  const c=el('canvas'),fill=el('b'),say=el('span',{textContent:'0%'}),bar=el('div',{className:'load'},el('u',{},fill),say),skip=el('button',{type:'button',textContent:'Skip',hidden:still});
  c.setAttribute('aria-hidden','true');bar.setAttribute('role','progressbar');bar.ariaLabel='Loading Tracepoint';
  const box=el('div',{id:'intro',className:bare?'plain':''},c,...lines.map(l=>l.p),bar,skip);box.setAttribute('role','region');box.ariaLabel='Opening';box.tabIndex=-1;
  const rest=[...document.body.children];document.body.append(box);rest.forEach(e=>e.inert=true);box.focus({preventScroll:true});
  try{sessionStorage.tp_intro='1'}catch{}

  let scene=null,t=still?NAME+1.4:0,last=0,pace=0,shown=0,full=0,flown=0,over=false,slow=0,frames=0,wide=innerWidth,high=innerHeight,tall=wide/high<.95,enough;const early=new Promise(k=>enough=k);
  const start=()=>{if(!again)load()},real=()=>again||!files.length?1:done/files.length;
  /* go straight to the name and the bar: the night runs faster, it doesn't cut */
  const hurry=()=>{if(over||pace||t>=NAME)return;pace=Math.max(1,(NAME-t)/.45);start();enough()};
  const press=e=>{if(e.key==='Tab')return;if(!/^(Shift|Control|Alt|Meta)$/.test(e.key)){e.preventDefault();e.stopPropagation();hurry()}};
  const turned=()=>{if(over||innerWidth===wide&&innerHeight===high)return;wide=innerWidth;high=innerHeight;if(flown)return end();scene?.fit();if(wide/high<.95!==tall){tall=!tall;if(t<NAME){scene?.peak(null);t=Math.max(t,5.1);pace=0;hurry()}}if(still)scene?.draw(8)};
  /* no picture: the name and the bar still work */
  const plain=()=>{if(over)return;scene=null;box.classList.add('plain');if(t<NAME)t=NAME;start()};
  c.addEventListener('webglcontextlost',plain);box.onclick=hurry;addEventListener('keydown',press,true);addEventListener('resize',turned);
  function end(){if(over)return;over=true;removeEventListener('keydown',press,true);removeEventListener('resize',turned);rest.forEach(e=>e.inert=false);box.remove();scene?.drop();dispatchEvent(new Event('tp-intro'));try{typeof mark==='function'&&mark()}catch{}}

  function words(){for(const l of lines){
    const on=t>l.from-.01&&t<l.to+.45;if(l.on!==on)l.p.style.visibility=(l.on=on)?'visible':'hidden';if(!on)continue;const off=ease(0,.4,l.to-t+.4);
    for(const[all,wait,gap]of l.parts)all.forEach((i,n)=>{const x=t-l.from-wait-n*gap;i.style.opacity=ease(0,.55,x)*off;i.style.transform=still?'':`translateY(${((1-clamp(x/.7))**3*.28).toFixed(3)}em)`})}}
  function frame(now){
    if(over)return;
    try{
      const gap=last?(now-last)/1000:0,dt=Math.min(pace?.12:.07,gap);last=now;t+=dt*(t<NAME&&pace||1);
      /* a device that can't keep up gets a coarser picture, not a slower one */
      if(scene&&!still&&t>.4&&t<NAME&&!document.hidden){slow+=Math.min(.2,gap);if(++frames===20){if(slow/20>.034)scene.coarser();slow=frames=0}}
      if(t>LOAD)start();
      const from=still?NAME+1.4:pace?NAME+.15:BAR,least=pace?.4:still?.6:1.35;
      if(t>from-.15){
        skip.hidden=true;const p=Math.max(shown,Math.min(real(),(t-from)/least,shown+dt*4));
        if(p!==shown){shown=p;fill.style.transform=`scaleX(${p})`;say.textContent=Math.round(p*100)+'%';bar.setAttribute('aria-valuenow',Math.round(p*100))}
        /* from here the page under this one is painted too, so that it is ready when it shows */
        if(p>=1&&!full){full=t;name.to=t+(pace?0:.1);box.style.opacity=.999}
        bar.style.opacity=ease(from-.15,from+.1,t)*(full?1-ease(full+.05,full+.25,t):1)}
      words();
      if(still||!scene){if(full){const q=ease(full+.15,full+.5,t);box.style.opacity=1-q;if(q>=1)return end()}}
      else if(full&&t>=full+(pace?.15:.3)){
        /* the dots of the globe fly to the exact places of the dots on the home page, then the page shows through */
        if(!flown){let to=[];try{to=V.home.dots()}catch{}flown=t;scene.land(to,t)}
        const k=clamp((t-flown)/.9);scene.fly(k,t);const q=ease(.74,1.1,t-flown);box.style.opacity=Math.min(.999,1-q);if(q>=1)return end()}
      else scene.draw(t);
    }catch(e){setTimeout(()=>{throw e});if(!scene){start();return end()}plain()}
    requestAnimationFrame(frame)}
  const go=()=>{if(over)return;
    try{
      if(!bare)scene=tpScene(c);
      if(!scene)plain();else if(still)scene.draw(8);
      else{if(ours())scene.peak(tpPeak);scene.warm();if(!ours()){t=5.1;pace=0;hurry()}}   // no mountain: begin where the rings close into the globe
    }catch(e){plain();setTimeout(()=>{throw e})}
    requestAnimationFrame(frame)};
  /* a hidden tab draws nothing, so the scripts have a timer too */
  setTimeout(start,still?3000:15000);
  const ours=()=>globalThis.tpPeak&&tpPeak.u<2500===tall,get=still||ours()?0:new Promise(ok=>document.head.append(el('script',{src:`/peak-${tall?'tall':'wide'}.js`,onload:ok,onerror:ok})));
  /* the lettering needs its fonts, but not for long */
  const type=Promise.all(['900 40px Doto','500 20px Geist'].map(f=>document.fonts?.load(f,'Tracepoint').catch(()=>{}))),wait=s=>new Promise(k=>setTimeout(k,s*1000));
  Promise.race([early,Promise.all([Promise.race([type,wait(2)]),Promise.race([get,wait(4)])])]).then(go,go);
}
globalThis.tpIntro=()=>play(true);
}
