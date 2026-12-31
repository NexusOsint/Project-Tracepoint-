/* Money and wallets. IBANs and card digits are worked out in this browser and sent nowhere. See NOTES.md. */
{
/* ---------- checksums ---------- */
const B58='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',B32='qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
/* base58check: the version byte and payload, or null when the check fails */
async function b58(s){
  let n=0n;for(const c of s){const i=B58.indexOf(c);if(i<0)return null;n=n*58n+BigInt(i)}
  const b=[];for(;n>0n;n>>=8n)b.unshift(Number(n&255n));for(const c of s){if(c!=='1')break;b.unshift(0)}
  if(b.length<5)return null;const d=Uint8Array.from(b),p=d.slice(0,-4),c=await sha(await sha(p));return d.slice(-4).every((x,i)=>x===c[i])?p:null;
}
const poly=v=>{let c=1;for(const x of v){const t=c>>>25;c=(c&0x1ffffff)<<5^x;[0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3].forEach((g,i)=>{if(t>>>i&1)c^=g})}return c>>>0};
/* bech32 and bech32m, with the length and version rules for payment addresses */
function b32(s){
  if(s!==s.toLowerCase()&&s!==s.toUpperCase())return null;s=s.toLowerCase();const k=s.lastIndexOf('1');if(k<1||s.length-k<8||s.length>90)return null;
  const hrp=s.slice(0,k),d=[...s.slice(k+1)].map(c=>B32.indexOf(c));if(d.includes(-1))return null;
  const c=poly([...[...hrp].map(x=>x.charCodeAt()>>5),0,...[...hrp].map(x=>x.charCodeAt()&31),...d]),v=d[0];if(c!==(v?0x2bc830a3:1)||v>16)return null;
  let a=0,n=0;const o=[];for(const x of d.slice(1,-6)){a=a<<5|x;n+=5;if(n>7){n-=8;o.push(a>>n&255)}a&=(1<<n)-1}
  return n>4||a||o.length<2||o.length>40||(v===0&&o.length!==20&&o.length!==32)?null:{hrp,v,len:o.length};
}
/* Keccak-256, needed for the capital letters in an Ethereum address (EIP-55) */
function keccak(str){
  const M=(1n<<64n)-1n,rl=(x,n)=>n?((x<<BigInt(n))|(x>>BigInt(64-n)))&M:x,S=Array(25).fill(0n),b=new Uint8Array(136);[...str].forEach((c,i)=>b[i]=c.charCodeAt());b[str.length]^=1;b[135]^=128;
  for(let i=0;i<17;i++)for(let j=7;j>=0;j--)S[i]=S[i]<<8n|BigInt(b[i*8+j]);
  let R=1;for(let r=0;r<24;r++){
    const C=[0,1,2,3,4].map(x=>S[x]^S[x+5]^S[x+10]^S[x+15]^S[x+20]);for(let x=0;x<5;x++){const d=C[(x+4)%5]^rl(C[(x+1)%5],1);for(let y=0;y<25;y+=5)S[x+y]^=d}
    let x=1,y=0,t=S[1];for(let i=0;i<24;i++){[x,y]=[y,(2*x+3*y)%5];[t,S[x+5*y]]=[S[x+5*y],rl(t,(i+1)*(i+2)/2%64)]}
    for(let y=0;y<25;y+=5){const T=S.slice(y,y+5);for(let x=0;x<5;x++)S[x+y]=T[x]^(~T[(x+1)%5]&M&T[(x+2)%5])}
    for(let j=0;j<7;j++){if(R&1)S[0]^=1n<<BigInt((1<<j)-1);R=R<<1^(R>>7?0x171:0)}
  }
  let o='';for(let i=0;i<4;i++)for(let j=0;j<8;j++)o+=Number(S[i]>>BigInt(8*j)&255n).toString(16).padStart(2,'0');return o;
}
const eip55=a=>{const l=a.slice(2).toLowerCase(),k=keccak(l);return'0x'+[...l].map((c,i)=>k[i]>'7'?c.toUpperCase():c).join('')};
const mod97=s=>{let r=0;for(const c of s.slice(4)+s.slice(0,4)){const n=parseInt(c,36);r=(r*(n>9?100:10)+n)%97}return r};

/* ---------- tables ---------- */
/* Country, layout (length then n digits, a letters, c either), then where the bank and branch codes sit. From the SWIFT IBAN registry. */
const IBAN={};const put=(s,x)=>s.split(' ').forEach(r=>{const[a,b,c]=r.split(':'),sp=v=>v?v.split('-').map(Number):null;IBAN[a.slice(0,2)]={re:new RegExp('^'+a.slice(2).replace(/(\d+)([nac])/g,(_,n,k)=>({n:'\\d',a:'[A-Z]',c:'[A-Z0-9]'})[k]+`{${n}}`)+'$'),len:4+[...a.slice(2).matchAll(/\d+/g)].reduce((t,m)=>t+ +m[0],0),bank:sp(b),branch:sp(c),off:x}});
put('AD4n4n12c:0-4:4-8 AE3n16n:0-3: AL8n16c:0-3:3-7 AT5n11n:0-5: AZ4a20c:0-4: BA3n3n8n2n:0-3:3-6 BE3n7n2n:0-3: BG4a4n2n8c:0-4:4-8 BH4a14c:0-4: BI5n5n11n2n:0-5:5-10 BR8c5n10n1c1c:0-8:8-13 BY4c4n16c:0-4: CH5n12c:0-5: CR4n14n:0-4: CY3n5n16c:0-3:3-8 CZ4n6n10n:0-4:4-10 DE8n10n:0-8: DJ23n:0-5:5-10 DK4n9n1n:0-4: DO4c20n:0-4: EE2n2n11n1n:0-2:2-4 EG4n4n17n:0-4:4-8 ES4n4n1n1n10n:0-4:4-8 FI3n11n:0-3: FK2a12n:0-2: FO4n9n1n:0-4: FR5n5n11c2n:0-5:5-10 GB4a6n8n:0-4:4-10 GE2a16n:0-2: GI4a15c:0-4: GL4n9n1n:0-4: GR3n4n16c:0-3:3-7 GT4c20c:0-4: HN4a20n:0-4: HR7n10n:0-7: HU3n4n1n15n1n:0-3:3-7 IE4a6n8n:0-4:4-10 IL3n3n13n:0-3:3-6 IQ4a3n12n:0-4:4-7 IS4n2n6n10n:0-2:2-4 IT1a5n5n12c:1-6:6-11 JO4a4n18c:0-4:4-8 KW4a22c:0-4: KZ3n13c:0-3: LB4n20c:0-4: LC4a24c:0-4: LI5n12c:0-5: LT5n11n:0-5: LU3n13c:0-3: LV4a13c:0-4: LY3n3n15n:0-3:3-6 MC5n5n11c2n:0-5:5-10 MD2c18c:0-2: ME3n13n2n:0-3: MK3n10c2n:0-3: MN4n12n:0-4: MR5n5n11n2n:0-5:5-10 MT4a5n18c:0-4:4-9 MU4a2n2n12n3n3a:0-6:6-8 NI4a20n:0-4: NL4a10n:0-4: NO4n6n1n:0-4: OM3n16c:0-3: PK4a16c:0-4: PL8n16n:0-8: PS4a21c:0-4: PT4n4n11n2n:0-4:4-8 QA4a21c:0-4: RO4a16c:0-4: RS3n13n2n:0-3: RU9n5n15c:0-9:9-14 SA2n18c:0-2: SC4a2n2n16n3a:0-6:6-8 SD2n12n:0-2: SE3n16n1n:0-3: SI5n8n2n:0-2:2-5 SK4n6n10n:0-4:4-10 SM1a5n5n12c:1-6:6-11 SO4n3n12n:0-4:4-7 ST4n4n11n2n:0-4:4-8 SV4a20n:0-4: TL3n14n2n:0-3: TN2n3n13n2n:0-2:2-5 TR5n1n16c:0-5: UA6n19c:0-6: VA3n15n:0-3: VG4a16n:0-4: XK4n10n2n:0-2:2-4 YE4a4n18c:0-4:4-8');
/* Used by some banks but not in the official registry */
put('AO21n:0-4:4-8 BF2c22n:0-5:5-10 BJ2c22n:0-5:5-10 CF23n:0-5:5-10 CG23n:0-5:5-10 CI2a22n:0-5:5-10 CM23n:0-5:5-10 CV21n:0-4:4-8 DZ22n:0-5:5-10 GA23n:0-5:5-10 GQ23n:0-5:5-10 GW2c19n:: IR22n:: KM23n:0-5:5-10 MA24n:0-3:3-6 MG23n:0-5:5-10 ML2c22n:0-5:5-10 MZ21n:0-4:4-8 NE2a22n:0-5:5-10 SN2a22n:0-5:5-10 TD23n:0-5:5-10 TG2a3n5n12n2n:0-5:5-10',true);
/* These places have a country code, but their IBANs start with another one (EPC list of SEPA countries, version 8.0) */
const UNDER={AX:'FI',GG:'GB',IM:'GB',JE:'GB'};for(const c of'BL GF GP MF MQ NC PF PM RE TF WF YT'.split(' '))UNDER[c]='FR';
const SEPA='AD AL AT BE BG CH CY CZ DE DK EE ES FI FR GB GI GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM VA'.split(' ');
/* Card number prefixes: from, to, scheme, note. The longest matching prefix is listed first; shared ranges list every scheme. */
const CARD=[['4','4','Visa'],['51','55','Mastercard','Diners Club cards from the US and Canada also start with 55'],['2221','2720','Mastercard'],['34','34','American Express'],['37','37','American Express'],['6011','6011','Discover'],['644','649','Discover'],['65','65','Discover'],
['622126','622925','UnionPay','Also accepted by Discover'],['62','62','UnionPay'],['30','30','Diners Club International'],['36','36','Diners Club International'],['38','39','Diners Club International'],['3528','3589','JCB'],['357111','357111','LankaPay','Shared with JCB'],
['5018','5018','Maestro'],['5020','5020','Maestro'],['5038','5038','Maestro'],['5893','5893','Maestro'],['6304','6304','Maestro'],['6759','6759','Maestro'],['676770','676770','Maestro','Issued in the UK'],['676774','676774','Maestro','Issued in the UK'],['6761','6763','Maestro'],
['2200','2204','Mir','Russia'],['60','60','RuPay','India'],['65','65','RuPay','India'],['81','82','RuPay','India'],['508','508','RuPay','India'],['353','353','RuPay','Shared with JCB'],['356','356','RuPay','Shared with JCB'],['506099','506198','Verve','Nigeria'],['650002','650027','Verve','Nigeria'],['507865','507964','Verve','Nigeria'],
['65','65','Troy','Turkey, shared with Discover'],['9792','9792','Troy','Turkey'],['5019','5019','Dankort','Denmark'],['4571','4571','Dankort','Denmark, shared with Visa'],['1','1','UATP','Airline travel accounts'],['9860','9860','Humo','Uzbekistan'],['8600','8600','UzCard','Uzbekistan'],['5614','5614','UzCard','Uzbekistan'],['2205','2205','BORICA','Bulgaria'],['60400100','60420099','UkrCart','Ukraine'],['636','636','InterPayment'],['637','639','InstaPayment'],['9704','9704','Napas','Vietnam'],['1946','1946','GPN','Indonesia']];
const MII=['Standards bodies and other uses','Airlines','Airlines, finance and other uses','Travel and entertainment','Banking and finance','Banking and finance','Shops, banking and finance','Fuel and other uses','Health, phone companies and other uses','National use, set by each country'];

/* ---------- words and small parts ---------- */
const land=c=>{try{const n=new Intl.DisplayNames(['en'],{type:'region'}).of(c);return n===c?'':n}catch{return''}};
const the=c=>{const n=land(c)||c;return/^(United|Netherlands|Dominican|Falkland|Faroe|Isle|Central|British|Palestinian)/.test(n)?'the '+n:n};
const short=a=>a.length>20?a.slice(0,8)+'…'+a.slice(-6):a;
const num=(n,d=8)=>n!==0&&Math.abs(n)<10**-d?'under '+(10**-d).toFixed(d):n.toLocaleString('en-US',{maximumFractionDigits:d});
const big=n=>num(n,Math.abs(n)>=1000?0:Math.abs(n)>=1?4:8);
const usd=n=>n>0&&n<.01?'under $0.01':'$'+n.toLocaleString('en-US',{maximumFractionDigits:n<100?2:0,minimumFractionDigits:n<100?2:0});
const day=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const clock=t=>t?new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}):'';
const many=(n,s,p)=>Number(n).toLocaleString('en-US')+' '+(+n===1?s:p||s+'s');
const p=(s,c='')=>h('p',{textContent:s,className:c});
const chk=(kind,word,title,why)=>{const e=kit.check(kind,title,why);e.firstChild.textContent=word;return e};
const open=(a,run)=>{const b=btn(short(a),()=>run(a).catch(()=>{}),'chip');b.ariaLabel='Look up '+a;b.title=a;return b};
const box=()=>V.money.el.querySelector('.tool-form input');
/* server questions: gives data, or throws a word saying why not */
const why={busy:'The source is limiting requests right now. Try again in a few minutes.',refused:'The source refused the request.',down:'The source did not answer. Try again.',slow:'The source took too long to answer. Try again.',setup:'Not set up yet.',bad:'That does not look right. Check it and try again.'};
async function ask(q){
  let r;try{r=await fetch('/api/t/'+q,{signal:AbortSignal.timeout(20000)})}catch(e){throw{why:e?.name==='TimeoutError'?'slow':'down'}}
  let d;try{d=await r.json()}catch(e){throw{why:e?.name==='TimeoutError'?'slow':'down'}}
  if(!r.ok)throw{why:d?.state||'down'};return{d,src:r.headers.get('x-money-source')};
}
const soft=x=>x.then(r=>r,e=>({fail:e?.why||'down'}));
const NAMES='Wallets do not show names. Nothing here says who owns one.';

/* ---------- US sanctions list ---------- */
const lists={};
const listFor=c=>lists[c]&&Date.now()-lists[c].at<18e5?lists[c].v:(lists[c]={at:Date.now(),v:soft(ask('money_list?c='+c)).then(r=>{
  if(r.fail||r.d.missing.length)delete lists[c];if(r.fail)return{fail:r.fail};
  const low=c==='eth';return{set:new Set(r.d.text.split('\n').map(x=>low?x.trim().toLowerCase():x.trim()).filter(Boolean)),low,missing:r.d.missing,changed:r.d.changed,got:r.d.got}})}).v;
const hit=(L,a)=>!L.fail&&L.set.has(L.low||/^(bc|ltc)1/i.test(a)?a.toLowerCase():a);
const listDate=L=>(L.changed?`List last changed ${day(L.changed)}. Read `:'Could not check when this list last changed. Read ')+clock(L.got)+', from an open copy of the Treasury list.';
const officialList=()=>kit.link('Search the official Treasury list','https://sanctionssearch.ofac.treas.gov/');
function sanction(L,a){
  if(hit(L,a))return chk('bad','Listed','This exact address is on the US Treasury sanctions list','US people and companies are not allowed to deal with it. A listing does not say who uses the address now. The official site gives the reason for it. '+listDate(L));
  if(L.fail||L.missing.length)return chk('warn','Not checked','Could not check the whole US sanctions list','Part of the list did not load, so this is not a "no match". Try again, or use the official search.');
  return chk('none','No match','Not on the US Treasury sanctions list','Only this exact address was compared, with '+many(L.set.size,'listed address','listed addresses')+'. No match is not clearance: listed people use other addresses too. '+listDate(L));
}
const sanctionCard=(L,a,extra)=>kit.card('US sanctions check',kit.list([sanction(L,a),extra]),kit.bar(officialList(),btn('Search an organisation',()=>openTool('records'))));
function dealt(L,rows,of){
  if(L.fail||L.missing.length||!rows.length)return null;const l=rows.filter(r=>hit(L,r.a));
  return l.length?chk('bad','Listed',many(l.length,'listed address','listed addresses')+' among those it dealt with directly',l.slice(0,5).map(r=>r.a).join(', ')+'. This does not show that anyone did wrong: anyone can send money to any address, and one payment can be unwanted.'):chk('none','No match','None of the '+many(rows.length,'address','addresses')+' it dealt with directly are listed',of);
}

/* ---------- shared wallet parts ---------- */
const dirRow=(t,unit,run)=>{
  const s=t.net>0?'In':t.net<0?'Out':'No change,',b=btn(`${s} ${num(Math.abs(t.net))} ${t.sym||unit}`,()=>run(t.id).catch(()=>{}),'chip');b.ariaLabel=`${s} ${num(Math.abs(t.net))} ${t.sym||unit}, open transaction ${t.id}`;
  return h('div',{className:'item'},b,h('span',{className:'dim',textContent:(t.time?day(t.time):'Waiting to confirm')+(t.bad?', failed':'')}));
};
const folded=(l,n,f,s)=>l.length>n?[kit.list(l.slice(0,n).map(f)),kit.more(`Show ${Math.min(l.length,200)-n} more ${s}`,kit.list(l.slice(n,200).map(f)))]:[kit.list(l.map(f))];
function partners(rows,unit,run,note){
  if(!rows.length)return null;const L=[...rows].sort((a,b)=>b.in+b.out-a.in-a.out),line=r=>h('div',{className:'item'},h('div',{},open(r.a,run),h('div',{className:'dim',textContent:[r.in>0&&`sent it ${big(r.in)} ${unit}`,r.out>0&&`got ${big(r.out)} ${unit}`,many(r.n,'transaction')].filter(Boolean).join(', ')})),r.listed&&kit.tag('On US list','bad'));
  return kit.card('Biggest addresses on the other side',p(note,'dim'),...folded(L,6,line,'addresses'));
}
const add=(m,a,k,n)=>{const r=m.get(a)||{a,in:0,out:0,n:0};r[k]+=n;m.set(a,r);return r};

/* ---------- Bitcoin ---------- */
const btcKind=async a=>{
  if(/^(bc|tb|bcrt)1/i.test(a)){const r=b32(a);return r?{net:r.hrp==='bc'?'main':'test',kind:r.v===0?r.len===20?'Newer style, for one key (SegWit)':'Newer style, for a script or several keys (SegWit)':r.v===1?'Newest style (Taproot)':'A future style, version '+r.v}:null}
  const d=await b58(a);if(!d||d.length!==21)return null;const k={0:['main','Original style, for one key'],5:['main','Script style, often several keys or a wrapped newer wallet'],111:['test',''],196:['test','']}[d[0]];return k?{net:k[0],kind:k[1]}:null;
};
/* one wrong or two swapped neighbouring characters: is there exactly one address that passes? */
async function repair(a){
  const low=/^bc1/i.test(a),abc=low?B32:B58,s=low?a.toLowerCase():a,from=low?3:0,ok=low?async x=>!!b32(x):async x=>{const d=await b58(x);return d?.length===21&&(d[0]===0||d[0]===5)},tries=[];
  for(let i=from;i<s.length;i++){if(i+1<s.length&&s[i]!==s[i+1])tries.push([s.slice(0,i)+s[i+1]+s[i]+s.slice(i+2),`Characters ${i+1} and ${i+2} look swapped`]);for(const c of abc)if(c!==s[i])tries.push([s.slice(0,i)+c+s.slice(i+1),`Character ${i+1} looks wrong: "${s[i]}" may be "${c}"`])}
  const good=[];for(let i=0;i<tries.length;i+=300)(await Promise.all(tries.slice(i,i+300).map(async t=>await ok(t[0])&&t))).forEach(t=>t&&good.push(t));return good.length===1?good[0]:null;
}
const COIN=1e8;
/* What one transaction did for address a. When several wallets pay in together, shares are split by how much each put in. */
function effect(t,a){
  const I=t.vin.map(v=>v.prevout).filter(Boolean),ins=I.reduce((s,v)=>s+v.value,0),mine=I.reduce((s,v)=>s+(v.scriptpubkey_address===a?v.value:0),0),got=t.vout.reduce((s,v)=>s+(v.scriptpubkey_address===a?v.value:0),0),q=new Map();
  if(ins&&got)for(const v of I)if(v.scriptpubkey_address&&v.scriptpubkey_address!==a)add(q,v.scriptpubkey_address,'in',v.value*got/ins);
  if(ins&&mine)for(const v of t.vout)if(v.scriptpubkey_address&&v.scriptpubkey_address!==a)add(q,v.scriptpubkey_address,'out',v.value*mine/ins);
  return{id:t.txid,time:t.status?.confirmed?t.status.block_time*1000:null,net:(got-mine)/COIN,q};
}
async function btcWallet(a,kind,{paint,live,run}){
  const L=listFor('btc');let s,first,price;
  [s,first,price]=await Promise.all([soft(ask('money_btc?w=sum&a='+a)),soft(ask('money_btc?w=txs&a='+a)),soft(ask('money_price'))]);const S=await L;
  if(s.fail){paint(kit.note('Could not read this wallet. '+(why[s.fail]||why.down)+' The address itself is written correctly.','bad'),sanctionCard(S,a),links('btc','address',a));return'Valid address, wallet could not be read'}
  const c=s.d.chain_stats,m=s.d.mempool_stats,total=c.tx_count,bal=(c.funded_txo_sum-c.spent_txo_sum)/COIN,rate=price.d?.usd;
  const txs=first.d||[],sure=()=>txs.filter(t=>t.status?.confirmed);let src=[s.src,first.src],end=!first.fail&&sure().length>=total,stuck='',busy=false;
  const read=async n=>{for(let i=0;i<n&&!end&&live();i++){const z=sure().at(-1);if(!z)break;const r=await soft(ask(`money_btc?w=txs&a=${a}&after=${z.txid}`));if(r.fail){stuck=r.fail;return}stuck='';const seen=new Set(txs.map(t=>t.txid)),nu=r.d.filter(t=>!seen.has(t.txid));if(!nu.length){end=true;break}txs.push(...nu);end=sure().length>=total;draw(true)}};
  const line=()=>`${total||m.tx_count?`Holds ${big(bal)} BTC`+(rate&&bal?`, about ${usd(bal*rate)}`:''):'Never used'}${hit(S,a)?', on the US sanctions list':''}`;
  const draw=going=>{
    const E=txs.map(t=>effect(t,a)),q=new Map(),conf=sure();
    for(const e of E)for(const r of e.q.values()){const o=add(q,r.a,'in',r.in/COIN);o.out+=r.out/COIN;o.n++}
    const P=[...q.values()].map(r=>({...r,listed:hit(S,r.a)})),old=conf.at(-1),span=end?'all '+many(txs.length,'transaction'):`the newest ${txs.length} of ${many(total,'transaction')}`;
    const wait=(m.funded_txo_sum-m.spent_txo_sum)/COIN;
    const older=!end&&!first.fail&&btn(going?'Reading older transactions':'Read 200 more',async()=>{if(busy)return;busy=true;draw(true);await read(8);busy=false;if(live())draw()});if(older)older.disabled=!!going;
    paint(
      kit.card(line(),p(hit(S,a)?NAMES:total||m.tx_count?`${NAMES}${wait?` ${num(Math.abs(wait))} BTC more is on its way ${wait>0?'in':'out'} and not confirmed yet.`:''}`:'The address is written correctly, but no money has ever been sent to it on the main Bitcoin network. '+NAMES)),
      total>0&&kit.stats([[big(bal),'BTC now'],[big(c.funded_txo_sum/COIN),'BTC in, all time'],[big(c.spent_txo_sum/COIN),'BTC out, all time'],[total.toLocaleString('en-US'),total===1?'transaction':'transactions']]),
      sanctionCard(S,a,first.fail?null:dealt(S,P,`Looked at ${span}.`)),
      kit.card('About this wallet',kit.kv([['Address',h('code',{textContent:a})],['Address type',kind],['First activity',total?first.fail?'Could not check':end?day(old.status.block_time*1000):going?`Before ${day(old.status.block_time*1000)}, still reading`:`Before ${day(old.status.block_time*1000)}. Only ${span} were read`:'None'],['Last activity',total?first.fail?'Could not check':clock(conf[0]?.status.block_time*1000):'None'],['Still unspent',total?many(c.funded_txo_count-c.spent_txo_count,'payment'):null],['US dollar price',rate?`${usd(rate)} for 1 BTC, ${clock(price.d.time*1000)}`:'Could not check'],['Read from',[...new Set(src.filter(Boolean))].join(' and ')+', '+clock(at)]]),
        total>0&&p('Money in and out counts change that comes back to the same address, so both can look larger than what was really received or spent.','dim'),kit.bar(copy(a))),
      first.fail?total>0&&kit.note('Could not read the transactions. '+(why[first.fail]||why.down)):partners(P,'BTC',run,`From ${span}. Where several wallets paid in together, amounts are an estimate. Money sent to a new address may be the owner's own change.`),
      E.length>0&&kit.card('Recent transactions',...folded(E,8,t=>dirRow(t,'BTC',run),'transactions'),stuck&&kit.note('Could not read older transactions. '+(why[stuck]||why.down)),kit.bar(older)),
      E.length>0&&kit.exports('bitcoin-'+a.slice(0,10),E.map(t=>({transaction:t.id,time:t.time?new Date(t.time).toISOString():'waiting',change_btc:t.net}))),links('btc','address',a));
  };
  const at=Date.now();draw(!end&&!first.fail);if(!end&&!first.fail&&total){await read(3);if(live())draw()}
  return line();
}
async function btcTx(id,{paint,run}){
  const[r,tip,price,S]=await Promise.all([soft(ask('money_btc?w=tx&t='+id)),soft(ask('money_btc?w=tip')),soft(ask('money_price')),listFor('btc')]);
  if(r.fail==='none'){paint(kit.card('No Bitcoin transaction has this number',p('It may belong to another coin, or it may never have been sent.'),kit.bar(btn('Try it on Ethereum',()=>run('0x'+id).catch(()=>{})))));return'No Bitcoin transaction found'}
  if(r.fail)throw Error('Could not read that transaction. '+(why[r.fail]||why.down));
  const t=r.d,out=t.vout.reduce((s,v)=>s+v.value,0)/COIN,mined=t.vin[0]?.is_coinbase,sum=l=>{const m=new Map();let i=0;for(const v of l)if(v){i++;if(!v.scriptpubkey_address&&!v.value){m.set('Attached note, no money ('+i+')',0);continue}const k=v.scriptpubkey_address||(v.scriptpubkey_type==='p2pk'?'Old style, a key with no address':'No standard address')+' ('+i+')';m.set(k,(m.get(k)||0)+v.value/COIN)}return[...m]},I=sum(t.vin.map(v=>v.prevout)),O=sum(t.vout),all=[...new Set([...I,...O].map(x=>x[0]))].filter(x=>!/ /.test(x)).map(a=>({a})),rate=price.d?.usd;
  const conf=t.status.confirmed&&Number.isFinite(tip.d)?Math.max(1,tip.d-t.status.block_height+1):null,bad=all.filter(x=>hit(S,x.a)),row=([k,v])=>h('div',{className:'item'},/ /.test(k)?h('span',{textContent:k}):open(k,run),hit(S,k)&&kit.tag('On US list','bad'),h('span',{textContent:num(v)+' BTC'}));
  const head=`${t.status.confirmed?'Confirmed':'Not confirmed yet'}: ${big(out)} BTC moved${t.status.confirmed?' on '+day(t.status.block_time*1000):''}`;
  paint(kit.card(head,p((mined?'This is newly mined Bitcoin, paid to the miner. ':'')+(rate?`At today's price that is about ${usd(out*rate)}. `:'')+'The total usually includes change going back to the sender. '+NAMES)),
    kit.card('US sanctions check',kit.list([S.fail||S.missing.length?sanction(S,''):bad.length?chk('bad','Listed',many(bad.length,'address','addresses')+' in this transaction on the US Treasury sanctions list',bad.map(x=>x.a).join(', ')+'. '+listDate(S)):!all.length?chk('none','None','It uses no normal addresses, so there is nothing to compare with the sanctions list'):chk('none','No match','None of the '+many(all.length,'address','addresses')+' in it are on the US Treasury sanctions list','No match is not clearance. '+listDate(S))]),kit.bar(officialList())),
    kit.card('Paid from',mined?p('Newly mined, so there is no sender.'):null,!mined&&folded(I,8,row,'addresses')),kit.card('Paid to',folded(O,8,row,'addresses')),
    kit.card('Details',kit.kv([['Transaction',h('code',{textContent:id})],['Time',t.status.confirmed?clock(t.status.block_time*1000):'Waiting to confirm'],['Block',t.status.block_height?.toLocaleString('en-US')],['Confirmations',conf?conf.toLocaleString('en-US')+(conf<6?', still settling':', settled'):t.status.confirmed?'Could not check':'0'],['Fee',mined?'None':num(t.fee/COIN)+' BTC'+(rate&&t.fee?`, about ${usd(t.fee/COIN*rate)}`:'')],['Read from',r.src+', '+clock(Date.now())]]),kit.bar(copy(id))),
    kit.exports('bitcoin-transaction',[...I.map(x=>({side:'from',address:x[0],btc:x[1]})),...O.map(x=>({side:'to',address:x[0],btc:x[1]}))]),links('btc','tx',id));
  return head;
}

/* ---------- Ethereum ---------- */
const eth=v=>Number(v||0)/1e18;
const setup=tx=>kit.card('Not set up yet: Ethereum '+(tx?'transactions':'balance and payments'),p('Our source for them needs a free key, and this site does not have one yet. '+(tx?'Use a link below to see this transaction.':'The address check and the sanctions check below still work.')));
async function ethWallet(a,{paint,run,note}){
  const l=a.toLowerCase(),[r,S]=await Promise.all([soft(ask('money_eth?a='+l)),listFor('eth')]),full=eip55(a),on=hit(S,l)?', on the US sanctions list':'';
  const basic=t=>kit.card('About this address',kit.kv([['Address',h('code',{textContent:full})],['Built-in check',note],...t]),kit.bar(copy(full)));
  if(r.fail){paint(on&&kit.card('This address is on the US Treasury sanctions list',p(NAMES)),r.fail==='setup'?setup():kit.note('Could not read this wallet. '+(why[r.fail]||why.down),'bad'),sanctionCard(S,l),basic([]),links('eth','address',full));return(r.fail==='setup'?'Correct address. Balance: not set up yet':'Correct address, balance could not be checked')+on}
  const d=r.d;if(d.state==='unused'){paint(kit.card('Never used on Ethereum'+on,p('The address is written correctly, but the explorer has no record of it on the main Ethereum network. It may be in use on a sister network. '+NAMES)),sanctionCard(S,l),basic([]),links('eth','address',full));return'Never used on Ethereum'+on}
  const known=d.balance!=null,bal=eth(d.balance),q=new Map(),E=(d.txs||[]).map(t=>{const v=eth(t.value),i=t.to?.toLowerCase()===l,o=t.from?.toLowerCase()===l,net=t.ok===false?0:(i?v:0)-(o?v:0);
    const x=o?t.to:t.from;if(x&&x.toLowerCase()!==l&&t.ok!==false){const e=add(q,x,o?'out':'in',v);e.n++}return{id:t.id,time:t.time,net,bad:t.ok===false,peer:x||''}}),P=[...q.values()].map(x=>({...x,listed:hit(S,x.a)}));
  const M=(d.moves||[]).map(t=>({id:t.id,time:t.time,sym:t.sym,peer:(t.from?.toLowerCase()===l?t.to:t.from)||'',net:(t.to?.toLowerCase()===l?t.n:0)-(t.from?.toLowerCase()===l?t.n:0)})),peers=[...new Set([...P.map(x=>x.a),...M.map(x=>x.peer)].filter(Boolean).map(x=>x.toLowerCase()))].map(a=>({a}));
  const N=E.length,inn=E.reduce((s,t)=>s+Math.max(0,t.net),0),out=E.reduce((s,t)=>s+Math.max(0,-t.net),0),all=!d.more&&d.txs,head=(known?`Holds ${big(bal)} ETH`+(d.usd&&bal?`, about ${usd(bal*d.usd)}`:''):'Balance could not be checked')+on,span=all?'all '+many(N,'transaction'):`the newest ${N} transactions`;
  paint(kit.card(head,p((d.contract?'This is a program on Ethereum (a contract), not a simple wallet. ':'')+NAMES)),
    kit.stats([[known?big(bal):'?','ETH now'],[d.txs?big(inn):'?',all?'ETH in':'ETH in, recent'],[d.txs?big(out):'?',all?'ETH out':'ETH out, recent'],[d.count==null?'?':Number(d.count).toLocaleString('en-US'),'transactions']]),
    sanctionCard(S,l,d.txs&&dealt(S,peers,`Looked at ${span} and recent token payments.`)),
    basic([['Type',d.contract?'Contract, '+(d.checked?'its code is public':'its code is not public'):'Wallet'],['First activity',d.first?day(d.first):'Could not check'],['Last activity',d.txs?E[0]?clock(E[0].time):'None':'Could not check'],['Token payments',d.tokens==null?'Could not check':Number(d.tokens).toLocaleString('en-US')],['US dollar price',d.usd?usd(d.usd)+' for 1 ETH':'Could not check'],['Read from','Blockscout, '+clock(Date.now())]]),
    d.txs?partners(P,'ETH',run,`From ${span}. Payments made inside contracts are not counted.`):kit.note('Could not read the transactions. Try again.'),
    N>0&&kit.card('Recent transactions',...folded(E,8,t=>dirRow(t,'ETH',run),'transactions')),
    d.moves?M.length>0?kit.card('Recent dollar coin and WETH payments',p('Only the real USDT, USDC, DAI and WETH are shown. Fake tokens that copy their names are left out.','dim'),...folded(M,8,t=>dirRow(t,'',run),'payments')):kit.note(`No USDT, USDC, DAI or WETH among the newest ${many(d.movesRead,'token payment')}.`):kit.note('Could not read token payments.'),
    N>0&&kit.exports('ethereum-'+l.slice(0,10),[...E.map(t=>({transaction:t.id,time:t.time,coin:'ETH',change:t.net,other_side:t.peer,failed:t.bad?'yes':''})),...M.map(t=>({transaction:t.id,time:t.time,coin:t.sym,change:t.net,other_side:t.peer,failed:''}))]),links('eth','address',full));
  return head;
}
async function ethTx(id,{paint,run}){
  const[r,S]=await Promise.all([soft(ask('money_eth?t='+id)),listFor('eth')]);
  if(r.fail==='none'){paint(kit.card('No Ethereum transaction has this number',p('It may be on a sister network, or it may never have been sent.'),kit.bar(btn('Try it on Bitcoin',()=>run(id.slice(2)).catch(()=>{})))));return'No Ethereum transaction found'}
  if(r.fail==='setup'){paint(setup(1),links('eth','tx',id));return'Not set up yet: Ethereum transactions'}
  if(r.fail)throw Error('Could not read that transaction. '+(why[r.fail]||why.down));
  const{tx:t,moves:m}=r.d,v=eth(t.value),all=[...new Set([t.from,t.to,...m.flatMap(x=>[x.from,x.to])].filter(Boolean).map(x=>x.toLowerCase()))],bad=all.filter(x=>hit(S,x)),head=(t.ok===false?'Failed: no money moved':t.ok?`Done: ${big(v)} ETH moved`:'Waiting to confirm')+(t.time?' on '+day(t.time):'');
  paint(kit.card(head,p((t.usd&&v&&t.ok?`At today's price that is about ${usd(v*t.usd)}. `:'')+(m.length?`It also moved ${many(m.length,'token payment')}. `:'')+NAMES)),
    kit.card('US sanctions check',kit.list([S.fail||S.missing.length?sanction(S,''):bad.length?chk('bad','Listed',many(bad.length,'address','addresses')+' in this transaction on the US Treasury sanctions list',bad.join(', ')+'. '+listDate(S)):!all.length?chk('none','None','It uses no normal addresses, so there is nothing to compare with the sanctions list'):chk('none','No match','None of the '+many(all.length,'address','addresses')+' in it are on the US Treasury sanctions list','No match is not clearance. '+listDate(S))]),kit.bar(officialList())),
    kit.card('Details',kit.kv([['From',t.from&&open(t.from,run)],['To',t.to?open(t.to,run):t.made?open(t.made,run):'New contract'],['Time',clock(t.time)],['Block',t.block?.toLocaleString('en-US')],['Confirmations',t.conf?.toLocaleString('en-US')],['Fee',t.fee&&num(eth(t.fee))+' ETH'],['Why it failed',t.why],['Transaction',h('code',{textContent:id})],['Read from','Blockscout, '+clock(Date.now())]]),kit.bar(copy(id))),
    m.length>0&&kit.card('Token payments in it',kit.list(m.map(x=>h('div',{className:'item'},h('div',{},x.from&&open(x.from,run),' to ',x.to&&open(x.to,run)),h('span',{textContent:big(x.n)+' '+x.sym}))))),links('eth','tx',id));
  return head;
}
const links=(c,k,v)=>h('div',{className:'k-bar'},...(c==='btc'?[['blockstream.info',`https://blockstream.info/${k}/${v}`],['mempool.space',`https://mempool.space/${k}/${v}`]]:[['etherscan.io',`https://etherscan.io/${k}/${v}`],['blockscout.com',`https://eth.blockscout.com/${k}/${v}`]]).map(([s,u])=>kit.link('Open on '+s,u)));

/* ---------- other coins: the sanctions check only ---------- */
async function other(a,c,name,{paint}){
  const S=await listFor(c),on=hit(S,a);paint(kit.card(on?'On the US Treasury sanctions list':S.fail||S.missing.length?`A correct ${name} address, sanctions could not be checked`:`A correct ${name} address, not on the US sanctions list`,p(`Balances are not read for ${name}. ${NAMES}`)),sanctionCard(S,a));return(on?'On the US sanctions list':S.fail||S.missing.length?'Sanctions could not be checked':'No sanctions match');
}

/* ---------- bank accounts, bank codes, cards ---------- */
function iban(s,{paint}){
  const cc=s.slice(0,2),I=IBAN[cc],name=the(cc),ok=mod97(s)===1,right=I&&s.length===I.len,shape=I&&I.re.test(s.slice(4));
  if(UNDER[cc])throw Error(`Not a correct IBAN. Accounts in ${name} have IBANs that start with ${UNDER[cc]}, not ${cc}. Ask for the number again from a source you trust.`);
  if(!I)throw Error(land(cc)?`${name[0].toUpperCase()+name.slice(1)} does not use IBANs. Check the first two letters.`:'No country has the code '+cc+'. Check the first two letters.');
  const b=s.slice(4),cut=r=>r?b.slice(...r):'',hide=[...s].map((c,i)=>i<4||(I.bank&&i-4>=I.bank[0]&&i-4<I.bank[1])||(I.branch&&i-4>=I.branch[0]&&i-4<I.branch[1])?c:'•').join('').replace(/(.{4})(?=.)/g,'$1 ');
  const good=ok&&right&&shape,fix=[];if(!ok&&right)for(let i=0;i<s.length-1;i++)if(s[i]!==s[i+1]){const t=s.slice(0,i)+s[i+1]+s[i]+s.slice(i+2);if(mod97(t)===1&&I.re.test(t.slice(4))&&t.slice(0,2)===cc)fix.push(`${i+1} and ${i+2}`)}
  const head=good?`Written correctly: a bank account in ${name}`:right?`Not a correct IBAN for ${name}`:`Wrong length for ${name}`;
  paint(kit.card(head,p(good?'The number passes its built-in check. That does not prove the account exists, is open or belongs to who you were told.':'Do not send money to it. Ask for the number again from a source you trust.'),I.off&&p(`${name[0].toUpperCase()+name.slice(1)} is not in the official IBAN registry. Some of its banks use this layout.`,'dim')),
    kit.card('What was checked',kit.list([right?kit.check('ok','Length',`${I.len} characters, the right length for ${name}`):kit.check('bad','Length',`It has ${s.length} characters. The right length for ${name} is ${I.len}, so ${s.length<I.len?many(I.len-s.length,'character is','characters are')+' missing':many(s.length-I.len,'character')+' too many'}`),
      right&&(shape?kit.check('ok','Layout','Letters and digits are in the right places'):kit.check('bad','Layout','A letter is where a digit should be, or the other way round. O and 0, or I and 1, are often mixed up')),
      ok?kit.check('ok','Check digits',`${s.slice(2,4)} matches the rest of the number`):kit.check('bad','Check digits',`${s.slice(2,4)} does not match the rest, so at least one character is wrong.`+(fix.length?` Swapping characters ${fix.slice(0,3).join(', or ')} would make it pass.`:''))])),
    right&&kit.card('What the parts mean',kit.kv([['Country',`${cc}, ${land(cc)||cc}`],['Check digits',s.slice(2,4)],['Bank code',cut(I.bank)||'Not published'],['Branch code',cut(I.branch)||null],['Account part','Hidden here'],['Layout',h('code',{textContent:hide})],['Euro payments (SEPA)',SEPA.includes(cc)?'Yes, this country is in the scheme':'No, this country is outside it']])),
    kit.note('Checked on this device. The number was not sent anywhere, and an IBAN does not show who holds the account.'));
  return head;
}
async function bic(s,{paint}){
  const cc=s.slice(4,6),name=the(cc),full=s.length===8?s+'XXX':s,r=await soft(ask('money_bic?c='+full)),n=r.d?.names||[],head=n[0]?`${s} belongs to ${n[0].name}`:`A bank code (BIC) for ${name}`,test=s[7]==='0';
  paint(kit.card(head,p(n[0]?'Named in the open list that links bank codes to registered organisations.':r.fail?'Could not check which bank it is. '+(why[r.fail]||why.down):'It is written correctly, but the open list has no organisation for this exact code. Many real codes are missing from that list, so this does not make it fake.'),test&&kit.note('The 8th character is 0. That marks a test code, not one for real payments.','bad')),
    kit.card('What the parts mean',kit.kv([['Institution',s.slice(0,4)],['Country',`${cc}, ${land(cc)}`],['Location',s.slice(6,8)],['Branch',s.length===8||s.endsWith('XXX')?'Head office':s.slice(8)],...n.flatMap(x=>[['Organisation',x.name],['Registered in',land(x.country)||x.country],['Company code (LEI)',x.lei]]),['Source',r.fail?null:'GLEIF, '+day(Date.now())]]),
      kit.bar(n[0]&&btn('Search its records',()=>openTool('records',n[0].name)),kit.link("Check on SWIFT's site",'https://www.swift.com/swiftrefdata/bic-search'))),
    kit.note('A BIC names a bank, not a customer. Before you pay, check it on the bank\'s own website.'));
  return head;
}
function card(s,{paint}){
  const in_=([a,b])=>{const v=s.slice(0,a.length);return v.length===a.length&&v>=a&&v<=b},seen=new Set(),m=CARD.filter(in_).sort((x,y)=>y[0].length-x[0].length).filter(x=>!seen.has(x[2])&&seen.add(x[2])),part=!m.length&&s.length<8?CARD.filter(x=>x[0].length>s.length&&x[0].slice(0,s.length)<=s&&x[1].slice(0,s.length)>=s):[];
  const head=m.length===1?`${/^(A|I|Uz|Uk)/.test(m[0][2])?'An':'A'} ${m[0][2]}${/card$/i.test(m[0][2])?'':' card'}`:m.length?'Could be '+m.map(x=>x[2]).join(' or '):part.length?'Could be '+part.map(x=>x[2]).join(' or ')+'. Add digits 7 and 8':'No card scheme we know uses these digits';
  paint(kit.card(head,p(m.length>1?'Schemes share this range, so the digits alone cannot settle it.':m.length?'Worked out from the published number ranges.':'It may be a store, fuel or loyalty card, or a small national scheme.')),
    kit.card('What the digits say',kit.kv([['Digits',s],['First digit',`${s[0]}: ${MII[+s[0]]}`],...m.map(x=>[x[2],`Starts with ${x[0]===x[1]?x[0]:x[0]+' to '+x[1]}${x[3]?'. '+x[3]:''}`]),['Bank that issued it','Not shown. There is no free official list']])),
    kit.note('Only the first digits were read, on this device, and nothing was sent. Never type a full card number into a website that is not taking your payment.'));
  return head;
}

/* ---------- work out what was typed ---------- */
const WORD=/^(?:(?:bitcoin|ethereum|iban|bic|swift|card|address|wallet|transaction|tx)\s*[: ]\s*(?=\S))+/i,VERBS='(?:check )?(?:crypto )?wallet(?: of| for)?|(?:check )?iban|bitcoin(?: address| wallet)?|ethereum(?: address| wallet)?';
const bare=raw=>raw.normalize('NFKC').trim().replace(WORD,'').replace(/[?@].*$/,'').trim();
const NOT=' It was not sent and has been cleared.',REMOVED='(removed)';let last='';
/* Says why something must never be typed here, or gives '' */
function secret(raw){
  const v=raw.normalize('NFKC').trim().replace(WORD,''),s=v.replace(/[\s.-]+/g,''),words=v.toLowerCase().replace(/[^a-z]+/g,' ').trim().split(' ');
  if(words.length>11&&words.every(w=>/^[a-z]{3,8}$/.test(w))||/^[a-z]prv\w{50,}/i.test(s)||/^[5KL9c][1-9A-HJ-NP-Za-km-z]{50,51}$/.test(s)||/^6P[1-9A-HJ-NP-Za-km-z]{56}$/.test(s))return'That looks like a secret key or recovery phrase.'+NOT+' Anyone who sees it can take the money, so never type it into a website.';
  if(/^[a-z]pub\w{50,}/i.test(s))return'That is a master public key. It would reveal every address in a wallet.'+NOT+' Use one address instead.';
  const d=v.replace(/\D/g,'');if(d.length>8&&!/[a-z]/i.test(v))return'Never type a full card number.'+NOT+' Enter only the first 6 to 8 digits.';
  if(/[^a-z\d.\s-]|\s/i.test(v)&&!/^(?:https?:|0x|[a-z]{2}\s?\d\s?\d)/i.test(v)&&/\d{12,}/.test(v.replace(/[^a-z\d]/gi,'')))return'That may contain a full card number.'+NOT+' Enter only the first 6 to 8 digits.';
  return'';
}
/* What may be kept on this device: only things that are public or name a bank. Everything else typed here is private, or cannot be told from a secret */
function safe(raw){
  if(secret(raw))return false;const v=raw.normalize('NFKC').trim(),s=bare(v);
  if(/^(?:https?:\/\/[^/\s]+\/(?:[a-z]{2}\/)?tx\/|(?:(?:bitcoin|ethereum)\s+)?(?:tx|transaction)\s*[: ]\s*)(?:0x)?[0-9a-f]{64}$/i.test(v))return true;
  return/^(?:https?:\/\/[^/\s]+\/(?:[a-z]{2}\/)?address\/)?(?:(?:0x)?[0-9a-f]{40}|(?:bc|tb|bcrt|ltc)1[a-z\d]{8,87}|[123mnLMT][1-9A-HJ-NP-Za-km-z]{24,35})$/i.test(s)||isBic(s);
}
const isBic=s=>/^[A-Z\d]{4}[A-Z]{2}[A-Z\d]{2}([A-Z\d]{3})?$/i.test(s)&&!/^[A-Z]{2}\d\d/i.test(s)&&!!land(s.slice(4,6).toUpperCase());
/* Take a private value out of the box and out of the prompt board, its undo steps included */
function forget(raw,keepBox){
  if(!keepBox)box().value='';const d=raw.trim();if(!d||d===REMOVED)return;try{const clean=n=>{for(const x of Object.values(n)){if(x.v&&x.v.trim()===d)delete x.v;if(typeof x.t==='string'&&x.t.includes(d))x.t='Money and wallets'}};clean(B.n);for(const l of[past,next])l.forEach((s,i)=>{const o=JSON.parse(s);clean(o.n);l[i]=JSON.stringify(o)})}catch{}
}
/* The board and the console save what is typed on this device by themselves. Take private values out of what they save. */
const GONE='(number not saved)',luhn=d=>[...d].reverse().reduce((t,c,i)=>t+(i%2?(+c*2>9?+c*2-9:+c*2):+c),0)%10===0;
const hideIn=t=>t.replace(/(?<![a-z\d])[a-z]{2}\d{2}(?:[ -]?[a-z\d]){8,34}/gi,m=>{const c=m.replace(/[ -]/g,'').toUpperCase(),n=IBAN[c.slice(0,2)]?.len;return n&&c.length>=n&&mod97(c.slice(0,n))===1?GONE:m})
  .replace(/(?<![a-z\d])\d(?:[ .-]?\d){13,18}(?![a-z\d])/gi,m=>{const d=m.replace(/\D/g,'');return/^(?:4|5[0-8]|2[2-7]|3[04-9]|6|81|9)/.test(d)&&luhn(d)?GONE:m}).replace(/(?<![a-z\d])(?:[a-z]prv\w{50,}|[5KL][1-9A-HJ-NP-Za-km-z]{50,51})(?!\w)/gi,GONE);
const VERB1=new RegExp('^(?:'+VERBS+')\\s+','i');
const tidy={
  board(b){b=JSON.parse(JSON.stringify(b));for(const n of Object.values(b?.n||{})){
    if(n.a==='money'){if(n.v&&!safe(n.v)){delete n.v;n.d='The number was not kept. Type it again to run this.'}const t=String(n.t),x=t.replace(VERB1,'');if(x!==t||(t.match(/\d/g)||[]).length>5||secret(t)?!safe(x):0)n.t='Money and wallets'}
    else for(const k of['t','v','out'])if(typeof n[k]==='string')n[k]=hideIn(n[k])}return b},
  hist:l=>Array.isArray(l)?l.filter(x=>{if(typeof x!=='string')return false;const m=x.match(/^money\s+(.+)$/is);return m?safe(m[1]):hideIn(x)===x}):l,
};
{const keep0=store.set;store.set=(k,v)=>{let o=v;if(Object.hasOwn(tidy,k))try{o=tidy[k](v)}catch{}return keep0(k,o)};
for(const k in tidy){const v=store.get(k,null);if(v){const n=tidy[k](v);if(JSON.stringify(n)!==JSON.stringify(v))keep0(k,n)}}}
/* A secret typed after "money" or "iban" in the console, on the board or on the home page is removed before that page can repeat or keep it */
const SAID=new RegExp('^\\s*((?:money|'+VERBS+')\\s+)(\\S[\\s\\S]*)$','i');
document.addEventListener('submit',e=>{for(const i of e.target.querySelectorAll?.('input')||[]){const m=!V.money.el.contains(i)&&i.value.match(SAID),w=m&&secret(m[2]);if(w){last=w;i.value=m[1]+REMOVED}}},true);

const seenTx=new Set();   // transaction numbers this page listed itself, or that were confirmed by hand
async function look(raw,x){
  if(raw===REMOVED)throw Error(last||'That was private, so it was removed. Type something else.');
  const bad=secret(raw);if(bad){forget(raw);throw Error(bad)}
  const typed=raw.normalize('NFKC').trim(),isTx=/^(?:(?:bitcoin|ethereum)\s+)?(?:tx|transaction)\b/i.test(typed)||/^https?:\/\/[^/]+\/(?:[a-z]{2}\/)?tx\//i.test(typed);
  let v=bare(raw);const u=v.match(/^https?:\/\/[^/]+\/(?:[a-z]{2}\/)?(?:address|tx)\/(\w{26,90})/i);if(u)v=u[1];
  const s=v.replace(/[\s.-]+/g,''),up=s.toUpperCase();
  if(/^(?:0x)?[0-9a-f]{64}$/i.test(s)&&!isTx&&!seenTx.has(s.toLowerCase())){
    x.paint(kit.card('Is this a transaction number?',p('A secret key can look exactly the same. If it is a key, do not go on: clear it and keep it private. Nothing has been sent yet.'),kit.bar(btn('Yes, look it up',()=>x.run(s.toLowerCase()).catch(()=>{}),'pri'),btn('No, clear it',()=>{forget(raw);x.paint(kit.note('Cleared. Nothing was sent.'))}))));
    return'Open the full result to confirm this is a transaction, not a secret key'}
  if(/^\d+$/.test(s)){
    if(s.length<6)throw Error('Enter the first 6 to 8 digits of the card.');forget(raw,1);return card(s,x)}
  if(/^0x/i.test(s)||/^[0-9a-f]{40}$/i.test(s)){
    const a='0x'+s.replace(/^0x/i,''),n=a.length-2;if(!/^0x[0-9a-f]+$/i.test(a))throw Error('An Ethereum address has only the digits 0 to 9 and the letters A to F after 0x.');
    if(n===64)return ethTx(a.toLowerCase(),x);if(n!==40)throw Error(`An Ethereum address has 40 characters after 0x, and a transaction has 64. This has ${n}.`);
    const t=a.slice(2),mixed=/[a-f]/.test(t)&&/[A-F]/.test(t);if(mixed&&eip55(a)!==a){x.paint(kit.note('Do not send money to this address. Its capital and small letters do not match its built-in check, so at least one character is probably wrong. Copy it again from the original.','bad'),kit.card('Look it up anyway',p('Only do this if you know the capitals were changed by a program.'),kit.bar(btn('Look it up',()=>x.run(a.toLowerCase()).catch(()=>{})))));return'Failed its built-in check'}
    return ethWallet(a,{...x,note:mixed?'Passed':'This copy has no check letters, so a typo cannot be ruled out'})}
  if(/^[0-9a-f]{64}$/i.test(s))return btcTx(s.toLowerCase(),x);
  if(/^(bc|tb|bcrt)1/i.test(s)||/^[132mn][A-Za-z0-9]{24,36}$/.test(s)){
    const k=await btcKind(s);if(k?.net==='test')throw Error('That is a Bitcoin test network address. Test coins are worth nothing and are not looked up here.');
    if(k)return btcWallet(/^bc1/i.test(s)?s.toLowerCase():s,k.kind,x);
    x.paint(kit.wait('That fails its check. Looking for the typo'));const f=await repair(s),odd=/^bc1/i.test(s)?s!==s.toLowerCase()&&s!==s.toUpperCase()?'It mixes capital and small letters, which this kind never does.':[...s.toLowerCase().slice(3)].filter(c=>!B32.includes(c)):[...s].filter(c=>!B58.includes(c));
    x.paint(kit.note('Do not send money to this address. It looks like Bitcoin but fails its built-in check, so at least one character is wrong or missing.','bad'),(odd.length||f)&&kit.card('Likely mistake',typeof odd==='string'?p(odd):odd.length>0&&p('These characters are never used in this kind of address: '+[...new Set(odd)].join(' ')),f&&p(f[1]+'.'),f&&p('This is a guess. Always copy the address again from the original.','dim'),f&&kit.bar(btn('Look up the corrected address',()=>x.run(f[0]).catch(()=>{})))));return'Failed its built-in check'}
  if(/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(s)&&(await b58(s))?.[0]===65)return other(s,'trx','Tron',x);
  if(/^ltc1/i.test(s)?b32(s)?.hrp==='ltc':/^[LM][1-9A-HJ-NP-Za-km-z]{25,34}$/.test(s)&&[48,50].includes((await b58(s))?.[0]))return other(/^ltc1/i.test(s)?s.toLowerCase():s,'ltc','Litecoin',x);
  if(/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(up)){forget(raw,1);return iban(up,x)}
  if(!/\s/.test(v)&&isBic(v))return bic(up,x);
  throw Error('Not recognised. Enter a Bitcoin or Ethereum address or transaction, an IBAN, a bank code (BIC), or the first 6 to 8 digits of a card.');
}
const t=tool({
  id:'money',name:'Money and wallets',group:'FININT',about:'Check a crypto wallet, a transaction, an IBAN, a bank code or the first digits of a card.',
  ask:'Wallet, transaction, IBAN, BIC or first 6 card digits',examples:['1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa','GB29NWBK60161331926819','DEUTDEFF','222300'],button:'Check',
  icon:'M4 7h13a3 3 0 013 3v7a3 3 0 01-3 3H6a2 2 0 01-2-2zM4 7a2 2 0 012-2h10v2M16 13.500h.01',takes:[],kinds:['wallet'],cmd:'money',
  verbs:VERBS,
  run:(v,x)=>look(v,{...x,run:v=>{seenTx.add(v.toLowerCase());return TOOLS.money.open(v)??Promise.resolve()}}),
  build:()=>kit.more('What it can read',kit.kv([['Bitcoin','Address or transaction. Balance, money in and out, dates and who it dealt with'],['Ethereum','Address or transaction. Balances and transactions are not set up until this site has a key. The address and sanctions checks work without one'],['Tron, Litecoin','US sanctions check only'],['IBAN','Typing mistakes, country and bank code. Stays on this device and is not saved'],['BIC','Which bank a code belongs to'],['Card','First 6 to 8 digits only, to see the scheme. Stays on this device and is not saved'],['Transaction','A bare 64 character number is only looked up after you confirm it. Type tx before it to skip that']]),p('Never type a secret key, a recovery phrase or a full card number here.')),
});
box().maxLength=400;
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(...[
  ['Blockstream and mempool.space','Bitcoin wallets, transactions and price. Each stands in for the other',()=>srcPing('/api/t/money_btc?w=tip',Number.isFinite)],
  ['US Treasury wallet list','Crypto addresses under US sanctions, from an open copy made by 0xB10C',()=>srcPing('/api/t/money_list?c=btc',d=>!d.missing.length)],
  ['Blockscout','Ethereum wallets and transactions',async()=>{const r=await soft(ask('money_eth?a=0x'+'0'.repeat(40)));if(r.fail==='setup')return'off';if(r.fail)throw Error(r.fail)},'BLOCKSCOUT_KEY'],
  ['GLEIF bank codes','Which organisation holds a bank code (BIC)',()=>srcPing('/api/t/money_bic?c=DEUTDEFFXXX',d=>Array.isArray(d.names))]
].map(([name,gives,test,key=''])=>({group:'Money and wallets',name,gives,key,test,via:1})));
}
