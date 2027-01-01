'use strict';
/* The terms, and the Agree screen that comes before everything else. intro.js hands its start to tpTerms(), which runs it only after Agree, each time the site or app is opened.
   A refresh within half an hour of agreeing doesn't ask again.
   The words are in terms/terms.md. terms/build.mjs puts them in here and in terms.html, and build.sh runs it. Don't edit terms.js by hand. */
{
const VERSION=/*VERSION*/'',TEXT=/*TEXT*/[];
const POINTS=[
  ['Never search for minors','Anyone under 18 is off limits.'],
  ['Never search for private information','No home addresses, phone numbers, leaked data or where someone is.'],
  ['Misuse has consequences','Searches that break these rules are stopped. We can block you and report misuse to the police.'],
  ['Searches aren’t anonymous','Sources can see your internet address and what you asked for.'],
  ['Results are leads, not proof','Don’t use them to decide on anyone’s job, housing, credit or insurance.']];
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const inline=l=>l.map(w=>typeof w==='string'?w:w.length<3?el('strong',{textContent:w[1]}):el('a',{textContent:w[1],href:w[2],target:'_blank',rel:'noopener noreferrer'}));
const text=()=>TEXT.map(([t,v])=>t==='ul'?el('ul',{},...v.map(i=>el('li',{},...inline(i)))):el(t,{},...inline(v)));
const brand=()=>el('p',{className:'terms-by'},el('img',{src:'/icon.svg',alt:'',width:36,height:36}),el('span',{},el('b',{textContent:'TRACEPOINT'}),'by ',el('strong',{textContent:'Overfell'})));
let now=null;   // agreed in this page view, for browsers that save nothing
const last=()=>{if(now)return now;try{const a=JSON.parse(localStorage.tp_terms);return a?.v===VERSION?a:null}catch{return null}};   // for Settings, which shows the date
/* sessionStorage ends with the tab or the app, so a new one always asks */
const given=()=>{if(now)return true;try{const a=JSON.parse(sessionStorage.tp_terms_in),age=Date.now()-new Date(a.at);return a.v===VERSION&&age>=0&&age<18e5}catch{return false}};

/* lays a card over everything. The rest of the page can't be reached until it closes */
function lay(...k){
  const card=el('div',{className:'terms-card'},...k),box=el('div',{id:'terms'},card),rest=[...document.body.children],was=document.activeElement;
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','terms-h');
  document.body.append(box);rest.forEach(e=>e.inert=true);
  return{card,close(){rest.forEach(e=>e.inert=false);box.remove();was?.focus?.({preventScroll:true})}};
}
const head=words=>el('h1',{id:'terms-h',textContent:words,tabIndex:-1});
const btn=(words,go,cls='')=>el('button',{type:'button',className:cls,textContent:words,onclick:go});

function ask(begin){
  const title=head('Before you go in');
  const page=[
    el('div',{className:'terms-in'},brand(),title,
      el('ul',{className:'terms-key'},...POINTS.map(([a,b])=>el('li',{},el('strong',{textContent:a}),el('span',{textContent:b})))),
      el('details',{},el('summary',{textContent:'Read the full terms'}),el('div',{className:'terms-text'},...text().slice(1)))),
    el('div',{className:'terms-foot'},
      el('p',{textContent:'By tapping Agree and enter, you accept the terms and conditions, and confirm that you’re 18 or older or have a parent’s or guardian’s permission.'}),
      el('div',{className:'terms-go'},btn('Agree and enter',yes,'pri'),btn('Leave',leave)))];
  const over=lay(...page);title.focus();
  function yes(){now={v:VERSION,at:new Date().toISOString()};try{localStorage.tp_terms=JSON.stringify(now)}catch{}try{sessionStorage.tp_terms_in=JSON.stringify(now)}catch{}over.close();begin()}
  function leave(){
    const t=head('You need to agree first');
    over.card.replaceChildren(el('div',{className:'terms-in'},brand(),t,el('p',{textContent:'Tracepoint only opens for people who accept its terms. You can close this page now.'})),
      el('div',{className:'terms-foot'},el('div',{className:'terms-go'},btn('Back to the terms',()=>{over.card.replaceChildren(...page);title.focus()},'pri'))));
    t.focus();
  }
}

/* the same words, opened from Settings */
function read(){
  if(document.getElementById('terms'))return;
  const [,...rest]=text(),title=head('Terms and conditions'),a=last(),day=a?.at&&new Date(a.at).toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});
  const shut=()=>{removeEventListener('keydown',key,true);over.close()},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();shut()}};
  const over=lay(el('div',{className:'terms-in'},brand(),title,el('div',{className:'terms-text'},...rest),day?el('p',{className:'terms-day',textContent:'You agreed to these terms on '+day+'.'}):''),
    el('div',{className:'terms-foot'},el('div',{className:'terms-go'},btn('Close',shut,'pri'))));
  addEventListener('keydown',key,true);title.focus();
}
globalThis.tpTerms=begin=>given()?begin():ask(begin);
tpTerms.read=read;
}
