'use strict';
/* The terms, and the Agree screen that comes before everything else. intro.js hands its start to tpTerms(), which runs it only after Agree, each time the site or app is opened.
   A refresh within half an hour of agreeing doesn't ask again.
   The words are in terms/terms.md. terms/build.mjs puts them in here and in terms.html, and build.sh runs it. Don't edit terms.js by hand. */
{
const VERSION='2026-12-31b',TEXT=[["h1",["Terms and conditions"]],["p",["In effect from December 31, 2026."]],["p",["Tracepoint is made by Overfell, called “we” here. These terms cover the website and the Windows app. By tapping Agree, or by using Tracepoint, you accept them. If you don’t accept them, don’t use Tracepoint."]],["h2",["Who can use it"]],["p",["You must be 18 or older, or have a parent’s or guardian’s permission. If you use Tracepoint for an organization, you accept these terms for it too."]],["p",["Tracepoint is for research, journalism, security work, public safety and learning."]],["h2",["What is strictly prohibited"]],["p",[["b","Minors."]," Don’t search for, identify, find, contact or collect information about anyone under 18. The only exception is an official missing-child appeal. If you know something about one, tell the agency named on it, and don’t look into it yourself."]],["p",[["b","Private information."]," Don’t look for anyone else’s home address, private phone number or email, passwords, leaked data, private accounts, medical or financial records, or where they are."]],["p",["Also don’t use Tracepoint to:"]],["ul",[["stalk, harass, threaten, dox or track a person"],["find someone who doesn’t want to be found by you"],["identify people in camera pictures, or build a record of a person’s movements"],["get into accounts, systems, networks or cameras without permission"],["commit fraud, impersonate someone or prepare a crime"],["decide on someone’s job, housing, credit or insurance"],["overload Tracepoint or the public sources behind it"]]],["p",["Follow the law where you are."]],["h2",["What the tools stop"]],["p",["Before a search is sent, Tracepoint reads the words on your own device. If they look like a search for a minor or for someone’s private information, it stops the search and shows this rule. It doesn’t save, count or send what you typed."]],["p",["The check is simple and reads English only. It misses some things, and it can stop a fair search. A search that gets through can still break these terms."]],["h2",["What happens if you break these terms"]],["p",["When we learn of misuse, we act on it. Depending on what happened, we can:"]],["ul",[["block your access to Tracepoint"],["have unlicensed copies taken down"],["report it to the police, and to the site or service involved"]]],["h2",["What is recorded"]],["p",["Tracepoint has no accounts, and we don’t keep a list of what you search or of searches that were stopped. Your cases, recent targets, settings and your agreement to these terms are kept in your browser."]],["p",["Don’t count on a search being anonymous. Most lookups go straight to the source, which sees your internet address and what you asked for. The rest go through our server, which Cloudflare runs. They may keep their own records."]],["p",["Our server can keep an answer for a while so it can be reused. To stop overuse, it counts some requests per visitor for up to a day. The app’s Settings page says more under Privacy."]],["h2",["Results are leads, not proof"]],["p",["Sources can be late, wrong or down, so confirm anything important yourself. We aren’t a consumer reporting agency, and results aren’t consumer reports."]],["h2",["Other people’s sources"]],["p",["Cameras, maps, records and linked sites belong to their owners. Their terms apply to you too, and they can change or stop at any time."]],["h2",["The code and the name"]],["p",["The code is under the ",["a","PolyForm Strict License","https://github.com/NexusOsint/Project-Tracepoint-/blob/HEAD/LICENSE.md"],". You may read it and use it for noncommercial purposes. You may not sell it, change it or pass on copies. That helps prevent misuse, because nobody may take out the limits and share the result, or turn it into a paid people-search service."]],["p",["The license doesn’t cover the names Tracepoint and Overfell, or the logo."]],["h2",["No promises"]],["p",["Tracepoint is free and comes as it is. We don’t promise that it will always work, stay online or be accurate. You’re responsible for how you use it and what you do with a result. As far as the law allows, we aren’t liable for any loss that comes from using it."]],["p",["Some rights can’t be limited by law where you live, and these terms don’t limit them."]],["h2",["Changes"]],["p",["We can change or stop Tracepoint at any time. We can change these terms too. When we do, the app asks you to agree again before you go in."]],["h2",["Questions and reports"]],["p",[["a","Open an issue on GitHub","https://github.com/NexusOsint/Project-Tracepoint-/issues/new/choose"],". Issues are public, so leave out private details and the names of people affected."]],["p",["If someone is in danger, call your local emergency number first. If a child is being exploited, tell the police, or in the US use the ",["a","CyberTipline","https://report.cybertip.org/"],"."]]];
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
