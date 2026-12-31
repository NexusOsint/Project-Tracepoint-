/* Search builder: builds advanced web searches and opens them in a search engine. Nothing is sent anywhere until a search is opened.
   Part 1 (core) has no page code and is what test.mjs checks. Part 2 is the page. */
(()=>{
'use strict';

/* ==================== 1. core: parser ====================
   Nodes: {t:'w',v} word, {t:'p',v} "phrase", {t:'o',op,v,q} operator, {t:'r',a,b} number range, {t:'or',k}, {t:'and',k}; any may have neg:true.
   As in Google, OR binds tighter than a space: a b OR c means a (b OR c). */
const ALIAS={ext:'filetype',mime:'filetype',inbody:'intext',inpage:'intext',language:'lang'};
const LIVE=['site','filetype','intitle','inurl','intext','inanchor','before','after','lang','author'];
const DEAD={cache:'Google removed cache: in 2024. Use the Wayback Machine for old copies.',info:'info: is no longer a Google operator.',related:'related: is reported to have stopped working on Google.',link:'link: is reported to have stopped working on Google.',daterange:'daterange: no longer works. Use after: and before: instead.'};
const ALL={allintitle:'intitle',allinurl:'inurl',allintext:'intext'};
const RANGE=/^([^\d\s.]?\d[\d,]*(?:\.\d+)?)\.\.([^\d\s.]?\d[\d,]*(?:\.\d+)?)$/;
const AROUND=/^AROUND\(\d+\)$/;
const MAX=2000;
/* half an emoji cannot go in a link, and hidden characters from pasted text would break a word */
const tidy=s=>s.replace(/[\ud800-\udfff]/gu,'').replace(/[\u200b\u200e\u200f\u2060\ufeff]/g,'').replace(/[\0-\x1f\x7f]/g,' ');
const LANGS={ar:'Arabic',bg:'Bulgarian',ca:'Catalan',cs:'Czech',da:'Danish',de:'German',el:'Greek',en:'English',es:'Spanish',et:'Estonian',fi:'Finnish',fr:'French',he:'Hebrew',hr:'Croatian',hu:'Hungarian',id:'Indonesian',is:'Icelandic',it:'Italian',ja:'Japanese',ko:'Korean',lt:'Lithuanian',lv:'Latvian',nl:'Dutch',no:'Norwegian',pl:'Polish',pt:'Portuguese',ro:'Romanian',ru:'Russian',sk:'Slovak',sl:'Slovenian',sr:'Serbian',sv:'Swedish',tr:'Turkish',zh:'Chinese'};
const LCODE=Object.fromEntries(Object.entries(LANGS).map(([a,b])=>[b.toLowerCase(),a]));
const pad=n=>String(n).padStart(2,'0');
/* YYYY, YYYY-MM or YYYY-MM-DD; a month becomes its first day, because Google takes only a year or a full date */
function day(s){
  const m=String(s).trim().match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/);if(!m)return null;
  if(!m[2])return m[1];const d=new Date(Date.UTC(+m[1],m[2]-1,+(m[3]||1))),o=`${m[1]}-${pad(m[2])}-${pad(m[3]||1)}`;
  return isNaN(d)||d.toISOString().slice(0,10)!==o?null:o;
}
const cleanSite=v=>{v=v.replace(/^[a-z]+:\/\//i,'').replace(/[?#].*$/,'').replace(/\/+$/,'');const i=v.indexOf('/');return i<0?v.toLowerCase():v.slice(0,i).toLowerCase()+v.slice(i)};
function opNode(op,v,q,say){
  if(op==='site')return{t:'o',op,v:cleanSite(v),q:false};
  if(op==='filetype')return{t:'o',op,v:v.replace(/^\.+/,'').toLowerCase(),q:false};
  if(op==='lang'){v=v.trim().toLowerCase().replace(/\s+/g,'-');return{t:'o',op,v:LCODE[v]||v,q:false}}
  if(op==='before'||op==='after'){const d=day(v);if(!d)say(`${op}:${v} is not a date. Use 2024 or 2024-06-30.`);return{t:'o',op,v:d||v,q:d?false:q}}
  return{t:'o',op,v,q:!!q};
}
function lex(s,say){
  const T=[];let i=0,all='';
  const space=()=>{while(i<s.length&&/\s/.test(s[i]))i++};
  const phrase=()=>{const e=s.indexOf('"',i+1),v=s.slice(i+1,e<0?s.length:e).replace(/\s+/g,' ').trim();if(e<0&&v)say('A closing quote was missing, so one was added.');i=e<0?s.length:e+1;return v};
  /* a word may hold brackets if they close before the next space, as in f(x) */
  const word=()=>{const b=i;while(i<s.length&&!/[\s")|]/.test(s[i])){if(s[i]==='('){let d=0,j=i;for(;j<s.length&&!/[\s"|]/.test(s[j]);j++){if(s[j]==='(')d++;if(s[j]===')'&&!--d)break}if(i===b||s[j]!==')'||d)break;i=j+1}else i++}return s.slice(b,i)};
  while(space(),i<s.length){
    let neg=false,must=false;
    while(/[-+]/.test(s[i]||'')&&i+1<s.length&&!/\s/.test(s[i+1])){if(s[i]==='-')neg=true;else must=true;i++}
    const c=s[i];
    if(c==='('){T.push({k:'(',neg});i++;all='';continue}
    if(c===')'){T.push({k:')'});i++;all='';continue}
    if(c==='|'){T.push({k:'or'});i++;all='';continue}
    if(c==='"'){const v=phrase();if(v)T.push({k:'n',n:all&&!neg?{t:'o',op:all,v,q:true}:{t:'p',v,...(neg&&{neg})}});continue}
    const m=s.slice(i).match(/^([a-z]+):/i);let op=m&&m[1].toLowerCase();if(op)op=ALIAS[op]||op;
    if(op&&ALL[op]){i+=m[0].length;all=ALL[op];say(`${op}: was written out as ${all}: on each word. It means the same and mixes better with other parts.`);continue}
    if(op==='numrange'){const r=s.slice(i).match(/^numrange:(\d+)-(\d+)(?=\s|$)/i);if(r){i+=r[0].length;T.push({k:'n',n:{t:'r',a:r[1],b:r[2],...(neg&&{neg})}});continue}}
    if(op&&(LIVE.includes(op)||Object.hasOwn(DEAD,op))){
      all='';const at=i;i+=m[0].length;
      if(/\s/.test(s[i]||'')){
        const r=s.slice(i).match(/^\s+(?!(?:OR|AND|NOT)\s)[^\s"()|:+-][^\s:]*(?=\s|$)/);
        if(r&&LIVE.includes(op)){space();say(`There was a space after ${op}: and it was removed. Search engines need the two joined up.`)}
        else if(LIVE.includes(op)){say(`${op}: has nothing after it, so it was left out.`);continue}else{T.push({k:'n',n:{t:'w',v:m[0]}});continue}
      }
      if(s[i]==='('){T.push({k:'(',neg,op});i++;continue}
      const q=s[i]==='"',v=q?phrase():word();
      if(!v){if(i<at+m[0].length)i=at+m[0].length;if(LIVE.includes(op))say(`${op}: has nothing after it, so it was left out.`);continue}
      const many=(op==='site'||op==='filetype')&&v.split(/[\s,]+/).filter(Boolean);
      if(many&&many.length>1){T.push({k:'(',neg,op});many.forEach((x,j)=>T.push(...(j?[{k:'or'}]:[]),{k:'n',n:{t:'w',v:x}}));T.push({k:')'});say(`Several values after ${op}: were read as any of them.`);continue}
      const n=DEAD[op]?{t:'o',op,v,q,dead:true}:opNode(op,v,q,say);if(neg)n.neg=true;if(!n.v){say(`${op}: has nothing after it, so it was left out.`);continue}
      T.push({k:'n',n});continue;
    }
    const w=word();if(!w){i++;continue}
    if(!neg&&!must&&w==='OR'){T.push({k:'or'});all='';continue}
    if(!neg&&!must&&w==='AND'){all='';continue}
    if(!neg&&!must&&w==='NOT'){T.push({k:'not'});all='';continue}
    if(/^[-+]+$/.test(w))continue;
    const r=w.match(RANGE);if(r){T.push({k:'n',n:{t:'r',a:r[1],b:r[2],...(neg&&{neg})}});continue}
    T.push({k:'n',n:all&&!neg?{t:'o',op:all,v:w,q:false}:{t:must&&!neg?'p':'w',v:w,...(neg&&{neg})}});
  }
  return T;
}
const flat=l=>l.flatMap(n=>n.t==='and'&&!n.neg?flat(n.k):[n]);
const flip=n=>{const c={...n};if(c.neg)delete c.neg;else c.neg=true;return c};
const withOp=(n,op,say)=>n.k?{...n,k:n.k.map(x=>withOp(x,op,say))}:n.t==='w'||n.t==='p'?{...opNode(op,n.v,n.t==='p',say),...(n.neg&&{neg:true})}:n;
/* drop parts left with no value, such as filetype:(. OR pdf) */
const full=l=>l.map(n=>n.k?{...n,k:full(n.k)}:n).filter(n=>n.k?n.k.length:n.t!=='o'||n.v).map(n=>n.k&&n.k.length===1?(n.neg?flip(n.k[0]):n.k[0]):n);
function parse(text){
  const issues=[],say=m=>{if(!issues.includes(m))issues.push(m)};
  let s=tidy(String(text??'').slice(0,MAX*4)).replace(/[\u201c\u201d\u201e\u00ab\u00bb\u2033]/g,'"').replace(/[\u2018\u2019]/g,"'").replace(/(^|[\s(])[\u2010-\u2015\u2212](?=\S)/g,'$1-').replace(/\s+/g,' ').trim();
  if(s.split('"').length===2){const m=s.match(/(^|\s)(\d[\d.]*)"(?=\s|$)/);if(m){s=s.replace(m[0],m[1]+m[2]);say(`The quote after ${m[2]} was left out, because search engines read it as the start of a phrase.`)}}
  if(s.length>MAX){s=tidy(s.slice(0,MAX));say(`Only the first ${MAX} characters were read.`)}
  const T=lex(s,say);let p=0;
  const seq=depth=>{
    const L=[];let or=false,not=false;
    const push=n=>{
      if(not){n=flip(n);not=false}
      if(or){const l=L.pop();L.push(l.t==='or'&&!l.neg?{t:'or',k:[...l.k,...(n.t==='or'&&!n.neg?n.k:[n])]}:{t:'or',k:[l,...(n.t==='or'&&!n.neg?n.k:[n])]});or=false}else L.push(n);
    };
    while(p<T.length){
      const t=T[p];
      if(t.k===')'){if(depth){p++;break}p++;say('A closing bracket had no opening one, so it was removed.');continue}
      p++;
      if(t.k==='or'){if(L.length&&!or)or=true;else say('An OR had nothing before it, so it was removed.');continue}
      if(t.k==='not'){not=true;continue}
      if(t.k==='('){
        if(depth>=20){say('Too many brackets inside each other.');continue}
        const done=()=>T[p-1]?.k===')';let g=seq(depth+1);if(!done())say('A closing bracket was missing, so one was added.');
        if(!g.length)continue;if(t.op){g=full(g.map(x=>withOp(x,t.op,say)));if(!g.length)continue}
        let n=g.length===1?g[0]:{t:'and',k:g};if(t.neg)n=flip(n);push(n);continue;
      }
      push(t.n);
    }
    if(or)say('An OR had nothing after it, so it was removed.');
    return flat(L);
  };
  return{k:seq(0),issues};
}

/* ---------- back to text ---------- */
const one=n=>n.t==='w'?n.v:n.t==='p'?`"${n.v}"`:n.t==='r'?`${n.a}..${n.b}`:`${n.op}:${n.q?`"${n.v}"`:n.v}`;
function str(n,bare){
  const s=n.k?n.k.map(x=>str(x)).join(n.t==='or'?' OR ':' '):one(n);
  return(n.neg?'-':'')+(n.k&&(!bare||n.neg)?`(${s})`:s);
}
const text=k=>k.map(n=>str(n,k.length===1)).join(' ');

/* ==================== builder rows ====================
   One row per top-level part, in order, so typing in the box and editing rows never lose anything. */
const KINDS=[
  ['words','All these words','solar farm grants','Every word should be on the page'],
  ['exact','Exact phrase','annual report 2025','Words in this order'],
  ['any','Any of these','grant loan "tax credit"','At least one. Put phrases in quotes'],
  ['exclude','Leave out','jobs "press release"','Pages with these are skipped'],
  ['site','Only on site','gov.uk who.int','A website, a folder on it, or an ending such as gov. Several means any of them'],
  ['notsite','Not on site','pinterest.com','Websites to skip'],
  ['type','File type','pdf','Several means any of them'],
  ['title','In the title','budget','Words in the page title'],
  ['url','In the address','reports','Words in the web address'],
  ['text','In the text','emissions','Words in the body of the page'],
  ['after','Date after','2024 or 2024-06-30','A year or a full date'],
  ['before','Date before','2025 or 2025-06-30','A year or a full date'],
  ['range','Number range','2000','Such as years or prices'],
  ['lang','Language','fr','Two-letter code, such as en, fr, es or ar'],
  ['anchor','In links to the page','download','Words in links that point to the page'],
  ['author','Author','Marie Curie','Used by Google Scholar and archive.org'],
  ['custom','Custom part','(red OR blue) -intitle:sale','Any search text']
];
const OPK={site:'site',filetype:'type',intitle:'title',inurl:'url',intext:'text',after:'after',before:'before',lang:'lang',inanchor:'anchor',author:'author'},KOP=Object.fromEntries(Object.entries(OPK).map(([a,b])=>[b,a]));
const plain=n=>n.t==='w'||n.t==='p',bareOne=n=>{const{neg,...r}=n;return one(r)},valOf=n=>n.q?`"${n.v}"`:n.v;
const MERGE=['words','exclude','notsite','title','url','text','anchor'];
function rowOf(n){
  if(n.t==='w'&&!n.neg)return{kind:'words',v:n.v};
  if(n.t==='p'&&!n.neg)return{kind:'exact',v:n.v};
  if(plain(n))return{kind:'exclude',v:bareOne(n)};
  if(n.t==='r'&&!n.neg)return{kind:'range',v:n.a,v2:n.b};
  if(n.t==='or'&&!n.neg){
    if(n.k.every(x=>plain(x)&&!x.neg))return{kind:'any',v:n.k.map(one).join(' ')};
    const op=n.k[0].op;if((op==='site'||op==='filetype')&&n.k.every(x=>x.op===op&&!x.neg))return{kind:OPK[op],v:n.k.map(x=>x.v).join(' ')};
  }
  if(n.t==='o'&&!n.dead){if(!n.neg)return{kind:OPK[n.op],v:n.op==='author'?n.v:valOf(n)};if(n.op==='site')return{kind:'notsite',v:n.v}}
  return{kind:'custom',v:str(n,true)};
}
function toNodes(r){
  const v=String(r.v||'').trim();if(!v&&r.kind!=='range')return[];
  const split=()=>v.split(/[\s,]+/).filter(x=>x&&!/^(OR|AND|\|)$/.test(x)).map(x=>x.replace(/["()|]/g,'')).filter(Boolean),any=l=>!l.length?[]:l.length>1?[{t:'or',k:l}]:l;
  const op=KOP[r.kind],no=()=>{};
  switch(r.kind){
    case'words':case'custom':return parse(v).k;
    case'exact':{const p=v.replace(/["\u201c\u201d]/g,' ').replace(/\s+/g,' ').trim();return p?[{t:'p',v:p}]:[]}
    case'any':return any(parse(v.replace(/,(?=\s|$)/g,' ')).k.flatMap(n=>n.t==='or'&&!n.neg?n.k:[n]));
    case'exclude':return parse(v.replace(/,(?=\s|$)/g,' ')).k.map(n=>n.neg?n:{...n,neg:true});
    case'site':case'type':return any(split().map(x=>opNode(op,x,false,no)).filter(n=>n.v));
    case'notsite':return split().map(x=>({...opNode('site',x,false,no),neg:true})).filter(n=>n.v);
    case'range':{const c=x=>String(x||'').replace(/[\s"()|]/g,''),a=c(r.v),b=c(r.v2);return RANGE.test(a+'..'+b)?[{t:'r',a,b}]:[]}
    case'after':case'before':case'lang':{const x=split()[0];return x?[opNode(op,x,false,no)]:[]}
    case'author':{const x=v.replace(/["()|]/g,' ').replace(/\s+/g,' ').trim();return x?[{t:'o',op,v:x,q:/\s/.test(x)}]:[]}
    default:return parse(v).k.map(n=>withOp(n,op,no));
  }
}
function toRows(k){
  const R=[],kind=n=>{const r=rowOf(n);return text(toNodes(r))===text([n])?r:{kind:'custom',v:str(n,true)}},all=k.map(kind);
  for(let i=0;i<k.length;){
    let j=i+1;if(MERGE.includes(all[i].kind))while(j<k.length&&all[j].kind===all[i].kind)j++;
    /* neighbours of one kind share a row if the joined words still mean the same */
    const row={...all[i]};if(j>i+1){row.v=all.slice(i,j).map(r=>r.v).join(' ');if(text(toNodes(row))!==text(k.slice(i,j))){R.push(all[i]);i++;continue}}
    R.push(row);i=j;
  }
  return R;
}
const rowsText=rows=>text(flat(rows.flatMap(toNodes)));

/* ==================== plain English ==================== */
const and=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1),orr=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' or '+l.at(-1);
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const nice=d=>/^\d{4}$/.test(d)?d:/^\d{4}-/.test(d)?`${+d.slice(8)} ${MON[+d.slice(5,7)-1]} ${d.slice(0,4)}`:d;
const FT={pdf:'PDF',doc:'Word (doc)',docx:'Word (docx)',xls:'Excel (xls)',xlsx:'Excel (xlsx)',ppt:'PowerPoint (ppt)',pptx:'PowerPoint (pptx)',csv:'CSV',txt:'plain text',html:'HTML'};
function tell(n){
  const w=n.t==='w'?`"${n.v}"`:n.t==='p'?`the exact phrase "${n.v}"`:n.t==='r'?`a number from ${n.a} to ${n.b}`:n.t==='or'?`any of (${orr(n.k.map(tell))})`:n.t==='and'?`all of (${and(n.k.map(tell))})`:
    n.op==='site'?`being on ${n.v}`:n.op==='filetype'?`being a ${FT[n.v]||n.v} file`:n.op==='intitle'?`"${n.v}" in the title`:n.op==='inurl'?`"${n.v}" in the web address`:n.op==='intext'?`"${n.v}" in the text`:n.op==='inanchor'?`"${n.v}" in links to it`:n.op==='after'?`a date after ${nice(n.v)}`:n.op==='before'?`a date before ${nice(n.v)}`:n.op==='lang'?`being in ${lang(n.v)}`:n.op==='author'?`the author ${n.v}`:`${n.op}:${n.v} (retired)`;
  return n.neg?'not '+w:w;
}
const lang=c=>{try{return new Intl.DisplayNames(['en'],{type:'language'}).of(c)||c}catch{return c}};
function explain(k){
  if(!k.length)return'Nothing to search for yet.';
  const get=f=>k.filter(f),used=new Set(),take=f=>{const l=get(n=>!used.has(n)&&f(n));l.forEach(n=>used.add(n));return l},S=[],o=(op,neg)=>n=>n.t==='o'&&n.op===op&&!!n.neg===!!neg&&!n.dead;
  const sites=n=>n.t==='or'&&!n.neg&&n.k.every(o('site')),types=n=>n.t==='or'&&!n.neg&&n.k.every(o('filetype'));
  let l;const near=k.findIndex(n=>n.t==='w'&&AROUND.test(n.v));
  if(near>0&&near<k.length-1&&plain(k[near-1])&&plain(k[near+1])){[-1,0,1].forEach(d=>used.add(k[near+d]));S.push(`with ${str(k[near-1])} within ${k[near].v.match(/\d+/)[0]} words of ${str(k[near+1])}`)}
  if((l=take(n=>n.t==='w'&&!n.neg)).length)S.push(l.length>1?`with the words ${and(l.map(n=>n.v))}`:`about ${l[0].v}`);
  for(const n of take(n=>n.t==='p'&&!n.neg))S.push(`with the exact phrase "${n.v}"`);
  for(const n of take(n=>n.t==='or'&&!n.neg&&n.k.every(x=>plain(x)&&!x.neg)))S.push(`with at least one of ${orr(n.k.map(str))}`);
  for(const n of take(n=>n.t==='r'&&!n.neg))S.push(`with a number from ${n.a} to ${n.b}`);
  for(const[op,s]of[['intitle','in the title'],['inurl','in the web address'],['intext','in the text'],['inanchor','in links to the page']])if((l=take(o(op))).length)S.push(`with ${and(l.map(n=>`"${n.v}"`))} ${s}`);
  if((l=take(o('author'))).length)S.push(`by ${and(l.map(n=>n.v))}`);
  for(const n of take(n=>o('site')(n)||sites(n)))S.push(`only on ${orr((n.k||[n]).map(x=>x.v))}`);
  for(const n of take(n=>o('filetype')(n)||types(n)))S.push(`only ${orr((n.k||[n]).map(x=>FT[x.v]||x.v))} files`);
  if((l=take(o('lang'))).length)S.push(`in ${orr(l.map(n=>lang(n.v)))}`);
  const a=take(o('after')).at(-1),b=take(o('before')).at(-1);if(a&&b)S.push(`dated between ${nice(a.v)} and ${nice(b.v)}`);else if(a)S.push(`dated after ${nice(a.v)}`);else if(b)S.push(`dated before ${nice(b.v)}`);
  const out=[...take(n=>plain(n)&&n.neg).map(bareOne),...take(o('site',true)).map(n=>'anything on '+n.v)];
  for(const n of take(n=>!n.dead))S.push('matching '+tell(n));
  if(out.length)S.push('leaving out '+and(out));
  const dead=take(()=>true);if(!S.length&&dead.length)return'This uses only retired operators, so there is nothing left to search for.';
  return'Pages '+S.join('; ')+'.';
}
/* advice that holds for any engine */
function advise(k){
  const A=[],s=k.filter(n=>n.op==='site'&&!n.neg),f=k.filter(n=>n.op==='filetype'&&!n.neg),a=k.filter(n=>n.op==='after').at(-1),b=k.filter(n=>n.op==='before').at(-1),x=k.filter(n=>n.op==='site'&&n.neg);
  if(s.length>1)A.push(`A page cannot be on ${and(s.map(n=>n.v))} at once. Put them in one "Only on site" row to mean any of them.`);
  if(f.length>1)A.push('A file cannot be two types at once. Put the types in one row to mean any of them.');
  if(a&&b&&a.v>=b.v)A.push('The after date is not earlier than the before date, so nothing can match.');
  for(const n of s)if(x.some(m=>m.v===n.v))A.push(`${n.v} is both required and left out.`);
  for(const n of [...s,...k.filter(n=>n.t==='or').flatMap(n=>n.k).filter(n=>n.op==='site')])if(!/^[^\s/]+$/.test(n.v.split('/')[0])||/[^\p{L}\p{N}.*:-]/u.test(n.v.split('/')[0]))A.push(`${n.v} does not look like a website.`);
  if(k.length&&k.every(n=>n.neg))A.push('Everything here is left out. Add something to look for.');
  const dead=n=>n.k?n.k.forEach(dead):n.dead&&A.push(DEAD[n.op]);k.forEach(dead);
  return[...new Set(A)];
}

/* ==================== engines ====================
   st: how each part is treated. d = in the engine's own help, u = accepted but not in its help, w = sent but unreliable, n = not supported.
   Sources and dates are in NOTES.md. kw maps our operator to the engine's word for it. */
const G={site:'site',filetype:'filetype',intitle:'intitle',inurl:'inurl',intext:'intext',before:'before',after:'after',inanchor:'inanchor'};
const PARTS=[['phrase','Exact phrase'],['not','Leave out words'],['or','Any of (OR)'],['group','Brackets'],['site','Site'],['notsite','Not on site'],['filetype','File type'],['intitle','In the title'],['inurl','In the address'],['intext','In the text'],['after','Dates'],['range','Number range'],['lang','Language'],['inanchor','In links to the page'],['author','Author'],['near','Near: AROUND(5)']];
const enc=encodeURIComponent,qs=(u,q,p={})=>u+enc(q)+Object.entries(p).map(([a,b])=>`&${a}=${enc(b)}`).join('');
const luc=v=>/[^\p{L}\p{N}_.']/u.test(v)||/^(AND|OR|NOT)$/.test(v)?`"${v.replace(/([\\"])/g,'\\$1')}"`:v;
const ghw=v=>/[^\p{L}\p{N}_.$-]/u.test(v)||/^(AND|OR|NOT)$/.test(v)?`"${v.replace(/([\\"])/g,'\\$1')}"`:v;
const ENGINES=[
  {id:'google',name:'Google',url:(q,p)=>qs('https://www.google.com/search?q=',q,p),help:'https://support.google.com/websearch/answer/2466433',kw:G,limit:[32,'Google has long read only about the first 32 words.'],
    st:{phrase:'d',not:'d',or:'u',group:'u',site:'d',notsite:'d',filetype:'d',intitle:'u',inurl:'u',intext:'u',after:'d',range:'w',lang:'u',inanchor:'w',author:'n',near:'w'},star:true,
    lang:v=>{const c={he:'iw',zh:'zh-CN','zh-cn':'zh-CN','zh-tw':'zh-TW'}[v]||v;return LANGS[v]||/^zh-/.test(c)&&/^zh-(CN|TW)$/.test(c)?{p:{lr:'lang_'+c},msg:'sent as a Google setting in the link, not as search text.'}:null},
    weak:{range:'Google no longer lists number ranges in its help, and a published October 2026 test saw no effect.',inanchor:'Google no longer documents this.',near:'Google does not document this.'}},
  {id:'bing',name:'Bing',url:q=>qs('https://www.bing.com/search?q=',q),help:'https://support.microsoft.com/en-us/bing/advanced-search-options',kw:{site:'site',filetype:'filetype',intitle:'intitle',intext:'inbody',inanchor:'inanchor',lang:'language'},splits:true,limit:[10,'Bing reads only the first 10 terms.'],
    st:{phrase:'d',not:'d',or:'d',group:'d',site:'d',notsite:'d',filetype:'d',intitle:'d',inurl:'n',intext:'d',after:'n',range:'n',lang:'d',inanchor:'d',author:'n',near:'n'},dates:'Bing has no typed dates. Use the date menu on the Bing results page.',depth:2},
  {id:'ddg',name:'DuckDuckGo',url:q=>qs('https://duckduckgo.com/?q=',q),help:'https://duckduckgo.com/duckduckgo-help-pages/results/syntax',kw:{site:'site',filetype:'filetype',intitle:'intitle',inurl:'inurl'},types:['pdf','doc','docx','xls','xlsx','ppt','pptx','html'],
    st:{phrase:'d',not:'d',or:'w',group:'w',site:'d',notsite:'d',filetype:'d',intitle:'d',inurl:'d',intext:'n',after:'n',range:'n',lang:'n',inanchor:'n',author:'n',near:'n'},dates:'DuckDuckGo has no typed dates. Use the date menu on the DuckDuckGo results page.',
    weak:{or:'DuckDuckGo\u2019s help no longer lists OR.',group:'DuckDuckGo\u2019s help does not list brackets.'}},
  {id:'brave',name:'Brave',url:q=>qs('https://search.brave.com/search?q=',q),help:'https://search.brave.com/help/operators',kw:{site:'site',filetype:'filetype',intitle:'intitle',intext:'inbody',lang:'lang'},notOp:'NOT ',
    st:{phrase:'d',not:'d',or:'d',group:'w',site:'d',notsite:'d',filetype:'d',intitle:'d',inurl:'n',intext:'d',after:'n',range:'n',lang:'d',inanchor:'n',author:'n',near:'n'},dates:'Brave has no typed dates. Use the date menu on the Brave results page.',
    weak:{group:'Brave\u2019s help lists OR but not brackets.'}},
  {id:'yandex',name:'Yandex',url:q=>qs('https://yandex.com/search/?text=',q),help:'https://yandex.com/support/search/en/query-language/search-operators.html',kw:{site:'site',filetype:'mime',lang:'lang'},or:' | ',types:['pdf','rtf','swf','doc','xls','ppt','odt','ods','odp','odg'],swap:{docx:'doc',xlsx:'xls',pptx:'ppt'},star:'phrase',last:true,dateOp:true,
    st:{phrase:'d',not:'d',or:'d',group:'d',site:'d',notsite:'w',filetype:'d',intitle:'n',inurl:'n',intext:'n',after:'d',range:'n',lang:'d',inanchor:'n',author:'n',near:'n'},weak:{notsite:'Yandex\u2019s help covers leaving out words, not sites.'}},
  {id:'startpage',name:'Startpage',url:q=>qs('https://www.startpage.com/sp/search?query=',q),help:'https://www.ghacks.net/2021/04/16/startpage-search-retires-advanced-search-feature/',kw:{site:'site',filetype:'filetype',intitle:'intitle',inurl:'inurl',before:'before',after:'after'},star:true,
    st:{phrase:'u',not:'u',or:'u',group:'u',site:'u',notsite:'u',filetype:'u',intitle:'u',inurl:'u',intext:'n',after:'u',range:'n',lang:'n',inanchor:'n',author:'n',near:'n'},about:'Startpage has no public list of operators. This uses the ones it said it supports in 2021.'},
  {id:'scholar',name:'Google Scholar',url:(q,p)=>qs('https://scholar.google.com/scholar?q=',q,p),help:'https://scholar.google.com/intl/en/scholar/help.html',kw:{site:'site',filetype:'filetype',intitle:'intitle',author:'author'},years:true,
    st:{phrase:'d',not:'u',or:'u',group:'u',site:'d',notsite:'u',filetype:'u',intitle:'u',inurl:'n',intext:'n',after:'d',range:'n',lang:'n',inanchor:'n',author:'d',near:'n'},about:'Searches academic papers and court opinions.'},
  {id:'news',name:'Google News',url:q=>qs('https://news.google.com/search?q=',q),help:'https://support.google.com/websearch/answer/2466433',kw:{site:'site',intitle:'intitle',inurl:'inurl',before:'before',after:'after'},star:true,
    st:{phrase:'u',not:'u',or:'u',group:'u',site:'u',notsite:'u',filetype:'n',intitle:'u',inurl:'u',intext:'n',after:'u',range:'n',lang:'n',inanchor:'n',author:'n',near:'n'},about:'Searches news stories. Google has no help page for its operators here.'},
  {id:'github',name:'GitHub code',url:q=>qs('https://github.com/search?type=code&q=',q),help:'https://docs.github.com/en/search-github/github-code-search/understanding-github-code-search-syntax',kw:{inurl:'path',intext:'content'},not:'NOT ',lit:ghw,
    st:{phrase:'d',not:'d',or:'d',group:'d',site:'n',notsite:'n',filetype:'d',intitle:'n',inurl:'d',intext:'d',after:'n',range:'n',lang:'n',inanchor:'n',author:'n',near:'n'},about:'Searches public code. GitHub asks you to sign in first.',dates:'GitHub code search has no dates.'},
  {id:'archive',name:'archive.org',url:q=>qs('https://archive.org/search?query=',q),help:'https://help.archive.org/help/search-building-powerful-complex-queries/',kw:{intitle:'title',author:'creator'},not:'NOT ',join:' AND ',lit:luc,luceneDate:true,
    st:{phrase:'d',not:'d',or:'d',group:'d',site:'n',notsite:'n',filetype:'n',intitle:'d',inurl:'n',intext:'n',after:'d',range:'n',lang:'n',inanchor:'n',author:'d',near:'n'},about:'Searches books, film, audio and documents in the Internet Archive, not web pages. For old web pages use Wayback Machine.'},
  {id:'wayback',name:'Wayback Machine',only:'site',url:q=>'https://web.archive.org/web/*/'+q.split('/').map(enc).join('/')+'/*',help:'https://help.archive.org/help/using-the-wayback-machine/',st:{site:'d'},about:'Lists saved copies of pages on a website. It uses only the site.'}
];
const engine=id=>ENGINES.find(e=>e.id===id)||ENGINES[0];
const SAY={site:'cannot limit to a website',filetype:'cannot limit to a file type',intitle:'cannot search titles only',inurl:'cannot search web addresses',intext:'cannot search page text only',inanchor:'cannot search link text',author:'has no author search',lang:'has no language word',before:'has no typed dates',after:'has no typed dates'};
const LOOSE=['intitle','inurl','intext','inanchor','author'];

function translate(k,id){
  const E=engine(id),notes=[],params={},note=(kind,part,msg)=>{if(!notes.some(n=>n.part===part&&n.msg===msg))notes.push({kind,part,msg})};
  const drop=(n,msg)=>{note('drop',str(n,true),msg);return''},weak=(p,part)=>{if(E.st[p]==='w')note('maybe',part,E.weak?.[p]||`${E.name} may ignore this.`)};
  if(E.only==='site'){
    const all=k.flatMap(n=>n.op==='site'&&!n.neg?[n.v]:n.t==='or'?n.k.filter(x=>x.op==='site'&&!x.neg).map(x=>x.v):[]),s=(all[0]||'').replace(/^\*?\./,'').replace(/\*/g,'');
    for(const n of k)if(!(n.op==='site'&&!n.neg&&n.v===all[0])&&!(n.t==='or'&&n.k.some(x=>x.op==='site'&&!x.neg)))drop(n,'The Wayback Machine takes only a website.');
    if(all.length>1)note('change',all.join(', '),`Only the first website, ${s}, is used.`);
    return{q:s,url:/\./.test(s)?E.url(s):null,notes,why:'Add a website in "Only on site" to use the Wayback Machine.'};
  }
  const lit=E.lit||(v=>v),nw=E.not||'-',no=E.notOp||nw,phr=v=>`"${E.lit?v.replace(/\\/g,'\\\\'):v}"`;
  const dates=[];
  /* returns {s, c} where c is text, op or neg, or null when left out */
  const conv=(n,inner)=>{
    const part=str(n,true),out=(s,c)=>s?{s:(n.neg?(c==='op'?no:nw):'')+s,c:n.neg?'neg':c}:null;
    if(n.dead)return drop(n,'This operator was retired.')||null;
    if(n.k){
      const l=n.k.map(x=>conv(x,true)).filter(Boolean);if(!l.length)return null;
      if(n.t==='or'&&l.length<n.k.length)note('change',part,'Some choices in this group could not be sent, so it finds fewer pages.');
      if(l.length===1)return n.neg?{s:nw+l[0].s,c:'neg'}:l[0];
      if(n.t==='or')weak('or',part);if(inner||n.neg||k.length>1)weak('group',part);
      const s=l.map(x=>x.s).join(n.t==='or'?E.or||' OR ':E.join||' ');return{s:n.neg?`${nw}(${s})`:inner||k.length>1?`(${s})`:s,c:n.neg?'neg':l.every(x=>x.c==='op')?'op':'text'};
    }
    if(n.t==='w'){
      if(AROUND.test(n.v)){if(E.st.near==='n')return drop(n,`${E.name} has no "near" search.`)||null;weak('near',part);return out(n.v,'text')}
      if(n.v==='*'){if(E.star===true)return out('*','text');return drop(n,`${E.name} does not take * on its own.`)||null}
      return out(lit(n.v),'text');
    }
    if(n.t==='p'){if(n.v.includes('*')&&!E.star)note('maybe',part,`${E.name} does not list * as a stand-in for a missing word.`);return out(phr(n.v),'text')}
    if(n.t==='r'){if(E.st.range==='n')return drop(n,`${E.name} has no number ranges.`)||null;weak('range',part);return out(`${n.a}..${n.b}`,'op')}
    const{op,v}=n,kw=E.kw[op];
    if(op==='before'||op==='after'){
      if(!day(v))return drop(n,'This is not a date.')||null;
      if(kw)return out(`${kw}:${v}`,'op');
      if((E.years||E.dateOp||E.luceneDate)&&!inner&&!n.neg){dates.push(n);return null}
      return drop(n,E.dates||`${E.name} cannot use a date here.`)||null;
    }
    if(op==='lang'&&E.lang){if(n.neg||inner)return drop(n,`${E.name} cannot use a language here.`)||null;const r=E.lang(v);if(!r)return drop(n,`${E.name} does not list the language ${v}. Use a code such as fr or es.`)||null;Object.assign(params,r.p);note('change',part,'This is '+r.msg);return null}
    if(E.id==='github'){
      if(op==='filetype')return out(`path:*.${v}`,'op');
      if(op==='site'){const m=v.match(/^(?:www\.)?github\.com\/([\w.-]+)(?:\/([\w.-]+))?/);if(!m)return/^(www\.)?github\.com$/.test(v)&&!n.neg?null:drop(n,'GitHub code search covers only GitHub.')||null;const s=m[2]?`repo:${m[1]}/${m[2]}`:`(org:${m[1]} OR user:${m[1]})`;note('change',part,`Sent as ${s}.`);return out(s,'op')}
    }
    if(!kw){
      if(LOOSE.includes(op)&&!n.neg){const w=n.q||/\s/.test(v)?phr(v):lit(v);note('change',part,`${E.name} ${SAY[op]}, so ${w} is sent as ordinary text.`);return{s:w,c:'text'}}
      return drop(n,`${E.name} ${SAY[op]}.`)||null;
    }
    if(op==='filetype'){
      const t=E.swap?.[v]||v;if(E.types&&!E.types.includes(t))return drop(n,`${E.name} lists only these file types: ${E.types.join(', ')}.`)||null;
      if(t!==v)note('change',part,`${E.name} lists ${t} but not ${v}, so ${t} is used.`);return out(`${kw}:${t}`,'op');
    }
    if(op==='site'){if(E.depth&&v.split('/').length-1>E.depth)note('maybe',part,`${E.name} takes a website and up to ${E.depth} folders.`);if(n.neg)weak('notsite',part)}
    else weak(op,part);
    if(E.splits&&n.q&&/\s/.test(v)&&(op==='intitle'||op==='intext')){
      if(n.neg){note('maybe',part,`${E.name} takes one word per ${kw}:, so a phrase may not work.`)}
      else{const l=v.split(' ').map(w=>`${kw}:${w}`);note('change',part,`${E.name} takes one word per ${kw}:, so the words are checked one by one.`);return{s:inner?`(${l.join(' ')})`:l.join(' '),c:'op'}}
    }
    const val=E.lit&&!n.q?lit(v):n.q?phr(v):v;return out(`${kw}:${val}`,'op');
  };
  let L=k.map(n=>conv(n,false)).filter(Boolean);
  if(dates.length){
    const a=dates.filter(n=>n.op==='after').at(-1)?.v,b=dates.filter(n=>n.op==='before').at(-1)?.v,part=dates.map(n=>str(n)).join(' '),full=d=>d.length===4?d+'-01-01':d,num=d=>full(d).replace(/-/g,'');
    if(E.years){if(a)params.as_ylo=a.slice(0,4);if(b)params.as_yhi=b.slice(0,4);note('change',part,'Scholar filters by whole years, so only the year is used.')}
    else if(E.dateOp){const s=a&&b?`date:${num(a)}..${num(b)}`:a?`date:>${num(a)}`:`date:<${num(b)}`;L.push({s,c:'op'});note('change',part,`Sent as ${s}.`)}
    else{const s=`date:[${a?full(a):'1000-01-01'} TO ${b?full(b):'2099-12-31'}]`;L.push({s,c:'op'});note('change',part,`Sent as ${s}, the date on the item.`)}
  }
  if(E.last)L=['text','op','neg'].flatMap(c=>L.filter(x=>x.c===c));
  L=L.filter((x,i)=>L.findIndex(y=>y.s===x.s)===i);
  const q=L.map(x=>x.s).join(E.join||' ');
  const count=(q.replace(/[()|"]/g,' ').replace(/\b(AND|OR|NOT)\b/g,' ').match(/\S+/g)||[]).length;if(E.limit&&count>E.limit[0])note('maybe',`${count} terms`,E.limit[1]);
  const url=q&&L.some(x=>x.c!=='neg')?E.url(q,params):null;if(url&&url.length>4000)note('maybe','Long link',`This search makes a link of ${url.length} characters, and ${E.name} may refuse it. Shorten it if the page fails to open.`);
  return{q,url,notes,why:!k.length?'Fill in a box or type a search first.':!q?`Nothing here works on ${E.name}.`:'Add something to look for, not only things to leave out.'};
}

/* ==================== templates ====================
   {t} topic or name as typed, {n} the same as an exact phrase, {d} a website. Nothing here looks for logins, leaked data, cameras or private people. */
const OWN='Check your own site';
const GROUPS={'Research':'Reports, data and slides','Companies':'What a company publishes, and what others say about it','Government and courts':'Official documents','Academic':'Papers, theses and course notes','News by date':'Coverage from a set time','Maps and places':'Maps, plans and local records','Archived pages':'Older copies and old documents',[OWN]:'Only for a website you own or have permission to test. Fix what you find by removing the file, then asking the search engine to drop it.'};
const TEMPLATES=[
  ['Research','PDF reports','Long documents on a topic','{t} filetype:pdf (report OR study OR review)'],
  ['Research','Spreadsheets and data','Excel and CSV files','{t} (filetype:xlsx OR filetype:xls OR filetype:csv)'],
  ['Research','Slides','Presentations about a topic','{t} (filetype:pptx OR filetype:ppt)'],
  ['Research','Open data portals','Datasets on official data sites','{t} dataset (site:data.gov OR site:data.gov.uk OR site:data.europa.eu)'],
  ['Research','Statistics with a source','Pages that show their method','{t} statistics (methodology OR "sample size")'],
  ['Research','Definitions and guides','Explainers from schools and public bodies','{t} (guide OR handbook OR introduction) (site:edu OR site:gov OR site:ac.uk)'],
  ['Research','International bodies','UN, World Bank, WHO and OECD','{t} (site:un.org OR site:worldbank.org OR site:who.int OR site:oecd.org)'],
  ['Research','Charity and think tank reports','PDF reports on .org sites','{t} site:org filetype:pdf (report OR briefing)'],
  ['Research','Title match only','Pages that are really about it','intitle:{n}'],
  ['Research','Discussion','Forum threads and questions','{t} (site:reddit.com OR site:stackexchange.com OR inurl:forum)'],
  ['Research','Public code','Projects that mention a topic','{t} README','github'],
  ['Companies','Annual reports','Yearly reports and accounts','{n} "annual report" filetype:pdf'],
  ['Companies','US company filings','Documents filed with the SEC','{n} site:sec.gov'],
  ['Companies','Investor slides','Results and strategy decks','{n} (investor OR results OR strategy) (filetype:pdf OR filetype:pptx) presentation'],
  ['Companies','Tenders and contracts','Bids, awards and suppliers','{n} (tender OR "contract award" OR procurement OR "request for proposal")'],
  ['Companies','Public contract notices','UK, EU and US notices','{n} (site:contractsfinder.service.gov.uk OR site:ted.europa.eu OR site:sam.gov)'],
  ['Companies','Press releases','Announcements and partnerships','{n} ("press release" OR announces OR partnership)'],
  ['Companies','Coverage by others','Leaves out the company\u2019s own site','{n} -site:{d}','',1],
  ['Companies','Technology in job adverts','Adverts often name the software a company runs','{n} (careers OR jobs OR hiring) ("experience with" OR "tech stack" OR "our stack")'],
  ['Companies','Job boards','Open roles on common hiring sites','{n} (site:boards.greenhouse.io OR site:jobs.lever.co OR site:myworkdayjobs.com)'],
  ['Companies','Case studies','Suppliers and customers it works with','{n} ("case study" OR "customer story" OR testimonial)'],
  ['Companies','Fines and legal action','Regulators and settlements','{n} (fined OR penalty OR settlement OR "enforcement action")'],
  ['Companies','Policies on its own site','Terms, privacy and modern slavery statements','site:{d} (privacy OR terms OR "modern slavery" OR policy)','',1],
  ['Companies','Documents it publishes','PDFs on the company\u2019s own site','site:{d} filetype:pdf','',1],
  ['Government and courts','UK government','Documents on gov.uk sites','{t} site:gov.uk filetype:pdf'],
  ['Government and courts','US government','Documents on .gov sites','{t} site:gov filetype:pdf'],
  ['Government and courts','European Union','EU institutions and law','{t} site:europa.eu'],
  ['Government and courts','Freedom of information answers','Requests already answered','{t} ("freedom of information" OR FOIA) (response OR request OR disclosure)'],
  ['Government and courts','Audits and inspections','What auditors found','{t} (audit OR inspection OR inspector) report (site:gov OR site:gov.uk OR site:europa.eu)'],
  ['Government and courts','Committee papers','Hearings, minutes and evidence','{t} (minutes OR hearing OR testimony OR "written evidence") (site:gov OR site:parliament.uk)'],
  ['Government and courts','Budgets','Public spending spreadsheets','{t} (budget OR spending OR expenditure) (filetype:xlsx OR filetype:csv) (site:gov OR site:gov.uk)'],
  ['Government and courts','US court opinions','Published judgments on a case or organisation','{n} (opinion OR judgment OR ruling) (site:courtlistener.com OR site:law.justia.com OR site:uscourts.gov)'],
  ['Government and courts','UK and Irish judgments','Published judgments on a case or organisation','{n} (site:bailii.org OR site:caselaw.nationalarchives.gov.uk OR site:courts.ie)'],
  ['Government and courts','EU court cases','Court of Justice and General Court','{n} site:curia.europa.eu'],
  ['Government and courts','Laws and rules','Text of legislation','{t} (site:legislation.gov.uk OR site:ecfr.gov OR site:congress.gov OR site:eur-lex.europa.eu)'],
  ['Academic','Papers in Scholar','Papers with the topic in the title','intitle:{n}','scholar'],
  ['Academic','Review papers','Good first reads','{t} ("systematic review" OR "literature review" OR meta-analysis)','scholar'],
  ['Academic','Recent papers','From the last two years','{t} after:{y2}','scholar'],
  ['Academic','Free PDFs from universities','Full text on university sites','{t} filetype:pdf (site:edu OR site:ac.uk)'],
  ['Academic','Preprints','Papers before review','{t} (site:arxiv.org OR site:biorxiv.org OR site:medrxiv.org OR site:ssrn.com)'],
  ['Academic','Theses','Long, well-sourced work','{t} (thesis OR dissertation) filetype:pdf (site:edu OR site:ac.uk)'],
  ['Academic','Course notes','Lectures and reading lists','{t} (lecture OR syllabus OR "reading list") (site:edu OR site:ac.uk)'],
  ['News by date','In the news','Stories on a topic','{t}','news'],
  ['News by date','Before a date','What was known then. Change the date','{t} before:2020-01-01'],
  ['News by date','During one year','Last year. Change both dates','{t} after:{y1}-01-01 before:{y0}-01-01'],
  ['News by date','Past year','News from the last 12 months','{t} after:{ago}','news'],
  ['News by date','News agencies','Wire reports','{t} (site:reuters.com OR site:apnews.com OR site:afp.com)'],
  ['News by date','Corrections','Stories that were changed','{t} ("this article was amended" OR correction OR "an earlier version")'],
  ['News by date','Fact checks','What checkers say about a claim','{t} (site:fullfact.org OR site:snopes.com OR site:politifact.com OR site:factcheck.org)'],
  ['Maps and places','Maps of a place','Map documents','{n} map (filetype:pdf OR intitle:map)'],
  ['Maps and places','Planning papers','Local plans and proposals for an area','{n} ("planning application" OR "local plan" OR zoning) filetype:pdf'],
  ['Maps and places','Old photos of a place','Library and archive pictures','{n} (photograph OR postcard) (site:loc.gov OR site:europeana.eu OR site:geograph.org.uk)'],
  ['Maps and places','Map data files','Files for map software','{n} (filetype:kml OR filetype:kmz OR filetype:geojson)'],
  ['Maps and places','Transport and works','Closures, routes and timetables','{n} ("road closure" OR timetable OR "route map" OR roadworks)'],
  ['Maps and places','Environment records','Flood, soil and impact studies','{n} ("flood risk" OR "environmental impact" OR geology) filetype:pdf'],
  ['Archived pages','Every saved page of a site','Old copies, by address','site:{d}','wayback',1],
  ['Archived pages','Books and papers','Scans in the Internet Archive','intitle:{n}','archive'],
  ['Archived pages','Old documents','Items dated before 1950','{t} before:1950','archive'],
  ['Archived pages','Old pages still online','Pages dated before 2005','{t} before:2005'],
  ['Archived pages','Links to saved copies','Pages that point to an archived version','{t} (site:web.archive.org OR "archived from the original")'],
  [OWN,'What is indexed','Everything a search engine shows for your site','site:{d}','',1],
  [OWN,'Open folder listings','Folders that list their files','site:{d} intitle:"index of"','',1],
  [OWN,'Forgotten documents','Office files and PDFs still public','site:{d} (filetype:pdf OR filetype:docx OR filetype:xlsx OR filetype:pptx)','',1],
  [OWN,'Old documents','Files dated before 2020','site:{d} filetype:pdf before:2020','',1],
  [OWN,'Subdomains in search','Leaves out www, so other names show','site:{d} -site:www.{d}','',1],
  [OWN,'Test and staging copies','Copies that should not be public','site:{d} (inurl:staging OR inurl:test OR inurl:dev OR inurl:old)','',1],
  [OWN,'Broken pages','Error pages still listed','site:{d} ("page not found" OR "404 not found")','',1],
  [OWN,'Pages not using https','Old addresses still listed','site:{d} -inurl:https','',1],
  [OWN,'Placeholder pages','Unfinished or default pages','site:{d} ("lorem ipsum" OR "coming soon" OR "under construction" OR "hello world")','',1],
  [OWN,'Every saved page','Old pages and files the archive kept','site:{d}','wayback',1]
].map(([g,name,about,q,e,needs])=>({g,name,about,q,e:e||'google',site:!!needs}));
const ago=(n,now=new Date())=>{const d=new Date(now);d.setDate(d.getDate()-n);return`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const dated=q=>{const y=new Date().getFullYear();return q.replace('{y0}',y).replace('{y1}',y-1).replace('{y2}',y-2).replace('{ago}',ago(365))};
const HOST=/^(?:[a-z0-9_-]+\.)+[a-z][a-z0-9-]+$/i;
function hostOf(s){
  s=String(s||'').trim();if(!s||/\s/.test(s)||s.includes('@'))return null;
  try{const u=new URL(/^https?:\/\//i.test(s)?s:'https://'+s);return HOST.test(u.hostname)&&!u.username?u.hostname:null}catch{return null}
}
/* fill a template, or say what is missing */
function fill(t,subject){
  const s=String(subject||'').replace(/["\u201c\u201d()|]/g,' ').replace(/\s+/g,' ').trim(),d=hostOf(s);
  if(!s)return{need:t.site?'Enter a website first':'Enter a topic or name first'};
  if(t.site&&!d)return{need:'Enter a website, such as example.com'};
  const host=d&&d.replace(/^www\./,''),name=d?host:s,safe=name.split(' ').map(w=>/^(OR|AND|NOT)$/.test(w)?w.toLowerCase():w.replace(/^[-+]+/,'')).filter(Boolean).join(' ');
  if(!safe)return{need:'Enter a topic or name first'};
  return{q:text(parse(dated(t.q).replaceAll('{d}',()=>host).replaceAll('{n}',()=>`"${name}"`).replaceAll('{t}',()=>safe)).k)};
}
/* text handed over by another tool: a website, a company, or a search */
function incoming(s,as){
  s=String(s??'').trim();const d=hostOf(s);
  if(d&&as!=='company')return{q:'site:'+cleanSite(/^www\./i.test(d)?d.slice(4):d),subject:d.replace(/^www\./,'')};
  if(as==='company'){const p=s.replace(/["\u201c\u201d]/g,' ').replace(/\s+/g,' ').trim();return{q:p?`"${p}"`:'',subject:p}}
  const k=parse(s).k;return{q:text(k),subject:k.length&&k.every(n=>plain(n)&&!n.neg)?k.map(n=>n.v).join(' '):''};
}
const makeHash=(q,e)=>'#dorks='+enc(q)+(e&&e!=='google'?'&on='+e:'');
function readHash(x){const m=String(x).match(/^#dorks(?:=([^&]*)(?:&on=([a-z]+))?)?$/);if(!m)return null;let q='';try{q=decodeURIComponent(m[1]||'')}catch{return{q:'',bad:true}}return{q:q.slice(0,MAX),e:ENGINES.some(x=>x.id===m[2])?m[2]:null}}

const core={parse,text,toRows,rowsText,toNodes,explain,advise,translate,ENGINES,TEMPLATES,GROUPS,KINDS,PARTS,fill,incoming,makeHash,readHash,hostOf};
window.tpDorks={core,open(){}};

/* ==================== 2. page ==================== */
if(typeof tool!=='function'||typeof kit!=='object')return;
const C='dorks-',STD=['site','type','exact','exclude','after'],DEF=Object.fromEntries(KINDS.map(k=>[k[0],k]));
const HOME='#dorks',hash=x=>{try{history.replaceState(null,'',x)}catch{}};
const el=(t,c,...k)=>h(t,{className:c?C+c:''},...k),put=(e,...k)=>e.replaceChildren(...k.flat().filter(Boolean));
const press=(b,on)=>{b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',!!on);return b};
const saved=k=>{const v=store.get(k,[]);return Array.isArray(v)?v.filter(x=>x&&typeof x.q==='string').map(x=>({name:String(x.name||''),q:x.q.slice(0,MAX),e:engine(x.e).id,at:+x.at||0})):[]};
let rows=[],pref=engine(store.get('dorks_engine','google')).id,eng=pref,issues=[],nid=0,out=null;

const box=h('textarea',{id:C+'q',className:C+'q',placeholder:'Such as solar farm grants',spellcheck:false,autocapitalize:'none',autocomplete:'off',enterKeyHint:'search',maxLength:MAX});box.rows=2;
const mean=el('p','mean'),tips=h('div'),sent=el('div','sent'),rowBox=el('div','rows'),find=el('a','go');
const pick=h('select',{ariaLabel:'Search engine',onchange(){pref=eng=this.value;store.set('dorks_engine',pref);paint()}},ENGINES.map(E=>h('option',{value:E.id,textContent:E.name})));
mean.setAttribute('aria-live','polite');find.target='_blank';find.rel='noopener noreferrer';find.setAttribute('role','link');
find.onclick=e=>{if(!find.href){e.preventDefault();const no=tpRules.check(box.value,'free');toast(no?tpRules.say(no):translate(parse(box.value).k,eng).why);box.focus();return}remember()};

const KIND={drop:'Left out',change:'Changed',maybe:'May not work'};
function paint(){
  const no=tpRules.check(box.value,'free'),k=parse(box.value).k,r=no?{q:'',url:null,notes:[],why:tpRules.say(no)}:translate(k,eng),E=engine(eng),q=text(k);
  try{no?sessionStorage.removeItem('tp_dorks_now'):sessionStorage.tp_dorks_now=JSON.stringify({q:box.value,e:eng})}catch{}
  mean.textContent=no?'':k.length?explain(k):'Type what you want to find. Add filters below if you get too many results.';
  const A=[...issues,...advise(k)];put(tips,no?tpRules.card(no):A.length?kit.note(h('div',{},A.map(s=>h('p',{textContent:s})))):null);
  find.textContent=E.only?'Open':'Search';find.ariaLabel=(E.only?'Open ':'Search ')+E.name;
  if(r.url){find.href=r.url;find.removeAttribute('aria-disabled');find.removeAttribute('tabindex')}else{find.removeAttribute('href');find.setAttribute('aria-disabled','true');find.tabIndex=0}
  for(const o of pick.options){const x=translate(k,o.value),n=x.notes.filter(m=>m.kind==='drop').length;o.textContent=engine(o.value).name+(!k.length||no?'':!x.url?' (cannot do this one)':n?` (${n} left out)`:'')}
  pick.value=eng;
  put(sent,E.about&&h('p',{className:'dim',textContent:E.about}),!r.url&&k.length&&!no?h('p',{textContent:r.why}):null,
    r.notes.map(n=>item(h('span',{},h('code',{textContent:n.part}),h('br'),n.msg),KIND[n.kind],n.kind==='drop')),
    r.q&&r.q!==q&&[h('h3',{textContent:'Sent to '+E.name+' as'}),h('pre',{textContent:r.q})]);
}
const fromRows=()=>{box.value=rowsText(rows);issues=[];paint()};
function fromBox(){const p=parse(box.value);issues=p.issues;rows=toRows(p.k);if(!p.k.length&&!box.value)eng=pref;drawRows();paint()}
box.oninput=fromBox;
box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();find.click()}};

/* ---------- filters ---------- */
const QUICK={type:[['PDF','pdf'],['Word','doc docx'],['Excel','xls xlsx'],['Slides','ppt pptx'],['CSV','csv']],after:[['Past week',7],['Past month',30],['Past year',365]]};
function drawRow(r){
  const[,label,ph,hint]=DEF[r.kind],id=C+'r'+(++nid),wrap=el('div','row'),std=STD.includes(r.kind);
  const bits=()=>(r.v||'').toLowerCase().split(/[\s,]+/).filter(Boolean);
  const inp=(key,p,l,i)=>h('input',{id:i||'',value:r[key]||'',placeholder:p,ariaLabel:i?null:l,autocapitalize:'none',autocomplete:'off',spellcheck:false,enterKeyHint:'search',oninput(){r[key]=this.value;fromRows();state()},onkeydown(e){if(e.key==='Enter'&&!e.isComposing)find.click()}});
  const main=inp('v',ph,label,id),line=el('div','line',main),quick=h('div',{className:'chips'});main.setAttribute('aria-describedby',id+'h');
  if(r.kind==='range')line.append(h('span',{textContent:'to'}),inp('v2','2020','Number range, highest'));
  const x=ib('x',(std?'Clear ':'Remove ')+label,()=>{rows.splice(rows.indexOf(r),1);fromRows();drawRows();([...rowBox.children].find(w=>w.firstChild.textContent===label)?.querySelector('input')||box).focus()});line.append(x);
  const isOn=q=>r.kind==='type'?q.split(' ').every(t=>bits().includes(t)):r.v===ago(q);
  for(const[s,q]of QUICK[r.kind]||[])quick.append(btn(s,()=>{const l=bits(),T=String(q).split(' '),on=isOn(q);r.v=main.value=r.kind==='after'?(on?'':ago(q)):(on?l.filter(y=>!T.includes(y)):[...new Set([...l,...T])]).join(' ');fromRows();state()},'chip'));
  const state=()=>{x.hidden=std&&!r.v;[...quick.children].forEach((b,i)=>press(b,isOn(QUICK[r.kind][i][1])))};state();
  wrap.append(h('label',{htmlFor:id,textContent:label}),...(quick.children.length?[quick]:[]),line,h('small',{id:id+'h',textContent:hint}));return wrap;
}
/* rows keep the order of the search; on screen the usual filters come first. Plain words live in the main box, so they get no row. */
function drawRows(){
  const have=new Set(rows.map(r=>r.kind));for(const k of STD)if(!have.has(k))rows.push({kind:k,v:''});
  const at=r=>{const i=STD.indexOf(r.kind);return i<0?9:i};put(rowBox,rows.filter(r=>r.kind!=='words').sort((a,b)=>at(a)-at(b)).map(drawRow));
}
const more=kit.more('More filters',h('div',{className:'chips'},KINDS.filter(([k])=>k!=='words'&&!STD.includes(k)).map(([k,l])=>btn(l,()=>{const r={kind:k,v:''};rows.push(r);const w=drawRow(r);rowBox.append(w);w.querySelector('input').focus()},'chip'))));

/* ---------- what each engine supports ---------- */
const ST={d:'Yes',u:'Yes, not in its help',w:'Unreliable',n:'No'},support=kit.more('What each engine supports');
support.ontoggle=()=>{if(!support.open||support.children.length>1)return;const L=ENGINES.filter(e=>!e.only);
  support.append(h('p',{className:'dim',textContent:'From each engine\u2019s help pages, December 2026. Parts marked unreliable are still sent, with a warning. Parts an engine cannot do are left out or changed, and you are told.'}),kit.table(['Part',...L.map(e=>e.name)],PARTS.map(([p,s])=>[s,...L.map(e=>p==='after'&&e.years?'Years only':ST[e.st[p]])])),h('p',{},'Sources: ',...L.flatMap((e,i)=>[i?', ':'',kit.link(e.name,e.help)])))};

/* ---------- load, save, share ---------- */
const clean=()=>text(parse(box.value).k),top=()=>V.dorks.el.scrollTo({top:0});
/* e is the engine for this search only; the one the person chose stays their usual one */
function load(q,e){eng=engine(e||pref).id;if(!e&&engine(eng).only&&!/site:/.test(q))eng='google';box.value=q;fromBox();show('build')}
function remember(){const q=clean();if(q)store.set('dorks_hist',[{q,e:eng,at:Date.now()},...saved('dorks_hist').filter(x=>x.q!==q||x.e!==eng)].slice(0,40))}
const clip=(s,m)=>navigator.clipboard?.writeText(s).then(()=>toast(m),()=>toast('This browser would not copy that'))??toast('This browser would not copy that');
const none=f=>()=>{const no=tpRules.check(box.value,'free');return no?toast(tpRules.say(no)):clean()?f(clean()):(toast('Type a search first'),box.focus())};
const saveName=h('input',{ariaLabel:'Name for this search',placeholder:'Name (optional)',maxLength:80,autocomplete:'off'}),saveBox=h('form',{className:'row',hidden:true,onsubmit(e){
  e.preventDefault();const q=clean();if(!q||tpRules.check(box.value,'free'))return;const L=saved('dorks_saved').filter(x=>x.q!==q||x.e!==eng);
  if(L.length>=300)return toast('You have 300 saved searches, which is the limit. Remove one first.');
  if(store.set('dorks_saved',[{name:saveName.value.trim()||q.slice(0,80),q,e:eng,at:Date.now()},...L])){saveBox.hidden=true;toast('Saved on this device')}
}},saveName,h('button',{type:'submit',className:'pri',textContent:'Save'}));
const tools=kit.bar(
  btn('Save',none(()=>{saveBox.hidden=!saveBox.hidden;saveName.value='';if(!saveBox.hidden)saveName.focus()}),'chip'),
  btn('Copy',none(()=>{const r=translate(parse(box.value).k,eng);r.q?clip(r.q,'Copied for '+engine(eng).name):toast(r.why)}),'chip'),
  btn('Copy link',none(q=>clip(location.origin+location.pathname+makeHash(q,eng),'Link copied')),'chip'),
  btn('Clear',()=>{box.value='';fromBox();box.focus()},'chip'));

/* ---------- ready-made searches ---------- */
const TOP=['PDF reports','Spreadsheets and data','Past year','UK government','US government','Annual reports','Papers in Scholar','Every saved page of a site'].map(n=>TEMPLATES.find(t=>t.name===n));
const subj=h('input',{id:C+'subj',placeholder:'Topic, company, place or website',autocapitalize:'none',autocomplete:'off',spellcheck:false,maxLength:200,oninput:()=>drawT()}),tq=h('input',{type:'search',ariaLabel:'Find a ready-made search',placeholder:'Find one, such as court or map',autocomplete:'off',oninput:()=>drawT()}),tl=h('div'),opened=new Set(['Most used']);
function tile(t){
  const r=fill(t,subj.value);
  return h('button',{type:'button',className:C+'t',onclick(){const no=tpRules.check(subj.value,'free');if(r.need||no){toast(r.need||tpRules.say(no));subj.focus();return}load(r.q,t.e);top()}},h('strong',{textContent:t.name}),h('span',{textContent:t.about}),r.q?h('code',{textContent:r.q}):null);
}
function drawT(){
  const f=tq.value.trim().toLowerCase().split(/\s+/).filter(Boolean),L=f.length?TEMPLATES.filter(t=>f.every(w=>(t.g+' '+t.name+' '+t.about+' '+t.q).toLowerCase().includes(w))):TEMPLATES;
  const sec=(g,l,about)=>{if(!l.length)return null;const d=kit.more(g,about&&h('p',{className:'dim',textContent:about}),h('div',{className:C+'tiles'},l.map(tile)));d.open=f.length>0||opened.has(g);d.firstChild.onclick=()=>{if(!f.length)opened[d.open?'delete':'add'](g)};return d};
  put(tl,!L.length&&kit.note('Nothing ready-made matches that.'),!f.length&&sec('Most used',TOP),Object.keys(GROUPS).map(g=>sec(g,L.filter(t=>t.g===g),GROUPS[g])));
}
/* ---------- saved ---------- */
const sv=h('div');
function drawS(){
  const S=saved('dorks_saved'),H=saved('dorks_hist'),when=x=>engine(x.e).name+(x.at?', '+new Date(x.at).toLocaleDateString(undefined,{dateStyle:'medium'}):'');
  const line=(x,key,i)=>el('div','saved',h('button',{type:'button',className:C+'t',onclick(){load(x.q,x.e);top()}},x.name&&x.name!==x.q?h('strong',{textContent:x.name}):null,h('code',{textContent:x.q}),h('span',{textContent:when(x)})),ib('x','Remove '+(x.name||x.q),()=>{const l=saved(key);l.splice(i,1);store.set(key,l);drawS()}));
  put(sv,h('h2',{textContent:'Saved'}),S.length?[...S.map((x,i)=>line(x,'dorks_saved',i)),kit.exports('saved-searches',S.map(x=>({name:x.name,search:x.q,engine:engine(x.e).name,link:translate(parse(x.q).k,x.e).url||'',saved:x.at?new Date(x.at).toISOString():''})))]:kit.note('Nothing saved yet. Build a search and choose Save.'),
    h('h2',{textContent:'Recently opened'}),H.length?[...H.map((x,i)=>line(x,'dorks_hist',i)),kit.bar(btn('Clear this list',()=>{store.set('dorks_hist',[]);drawS()}))]:kit.note('Searches you open are listed here.'),h('p',{className:'dim',textContent:'Both lists stay on this device.'}));
}
/* ---------- the page ---------- */
const PANES={
  build:el('div','grid',el('div','ask',h('label',{htmlFor:C+'q',textContent:'What do you want to find?'}),box),el('div','bar',pick,find),el('div','info',mean,tips,tools,saveBox,sent),el('div','side',h('h2',{textContent:'Filters'}),rowBox,more,support)),
  ready:h('div',{},h('label',{htmlFor:C+'subj',textContent:'What are you looking into?'}),subj,h('p',{className:C+'mean',textContent:'Then tap a search. You can change it before you open it.'}),tq,tl),
  saved:sv
};
const tabs=h('div',{className:'chips '+C+'tabs'},[['build','Build'],['ready','Ready-made'],['saved','Saved']].map(([k,s])=>{const b=btn(s,()=>show(k),'chip');b.dataset.t=k;return b}));
function show(k){
  out?.replaceChildren();for(const b of tabs.children)press(b,b.dataset.t===k);for(const p in PANES)PANES[p].hidden=p!==k;
  if(k==='ready'){const w=parse(box.value).k;if(w.length&&w.every(n=>plain(n)&&!n.neg))subj.value=w.map(n=>n.v).join(' ');drawT()}
  if(k==='saved')drawS();
}
tool({
  id:'dorks',name:'Search builder',group:'OSINT',about:'Build a precise web search, then open it in Google, Bing or nine others. Nothing is sent until you open it.',
  ask:'solar grants filetype:pdf',form:false,takes:['domain'],kinds:['domain'],icon:'M10 4a6 6 0 100 12 6 6 0 000-12zM14.500 14.500L21 21M7.500 8.500h5M7.500 11.500h3',
  verbs:'search for|dorks?(?: for| on)?|google',cmd:'dork',rules:'free',
  build(x){out=x.out;return[tabs,...Object.values(PANES)]},
  /* fills the builder; the person opens the search */
  async run(v,{paint}){paint();const r=incoming(v);if(!r.q)throw Error('Say what to search for');if(r.subject)subj.value=r.subject;load(r.q);const s=`Ready for ${engine(eng).name}: ${r.q}`;return s.length>90?s.slice(0,88)+'\u2026':s}
});
/* for other tools: open('example.com'), open('solar grants filetype:pdf') or open('Acme Ltd','company') */
window.tpDorks.open=(s,as)=>openTool('dorks',s==null||s===''?null:as==='company'?incoming(s,as).q:s);

/* #dorks=<search> links. The address then becomes #dorks, so Back and the next edit behave. */
const fromHash=()=>{const r=readHash(location.hash);if(!r||location.hash===HOME)return false;hash(HOME);if(r.bad)toast('That link is damaged');else if(r.q)load(text(parse(r.q).k),r.e||'google');return true};
let now=null;try{now=JSON.parse(sessionStorage.tp_dorks_now||'null')}catch{}
if(!fromHash())load(typeof now?.q==='string'?now.q:'',now?.q?now.e:null);
addEventListener('hashchange',()=>{if(fromHash()&&cur!=='dorks')go('dorks')});
})();
