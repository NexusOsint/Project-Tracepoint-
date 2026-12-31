/* Money and wallets, server side. Fixed hosts only. The visitor supplies a checked address, transaction id or bank code, never a URL.
   Bitcoin pages are passed through unread, so they cost almost no processor time; the browser does the sums.
   Ethereum answers are rebuilt from a short list of fields, so name tags, ENS names and labels on wallets never reach the page. */
const moneyFail=(state,s=502)=>Response.json({state},{status:s,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
const moneyJson=(b,ttl)=>Response.json(b,{headers:{'cache-control':'public, max-age='+ttl,'x-content-type-options':'nosniff'}});
const moneyGet=(u,ttl,ms=8000,headers={})=>fetch(u,{redirect:'manual',signal:AbortSignal.timeout(ms),headers:{'user-agent':'Tracepoint',...headers},cf:{cacheEverything:true,cacheTtlByStatus:{'200-299':ttl,'300-599':0}}});
const moneyWhy=s=>s===429?'busy':s===401||s===403?'refused':s===404||s===422?'none':'down';

/* Bitcoin: both explorers run the same open source service (Esplora paths), so the second can stand in for the first */
const MONEY_BTC=[['blockstream.info','https://blockstream.info/api',5000],['mempool.space','https://mempool.space/api',8000]];
async function moneyBtc(P){
  const a=P.get('a')||'',t=P.get('t')||'',after=P.get('after')||'',what=P.get('w');let path,ttl=60;
  if(what==='tip')path='/blocks/tip/height';
  else if(what==='tx'&&/^[0-9a-f]{64}$/.test(t))path='/tx/'+t;
  else if(/^([13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[02-9ac-hj-np-z]{11,87})$/.test(a)&&(what==='sum'||what==='txs'&&/^([0-9a-f]{64})?$/.test(after)))path='/address/'+a+(what==='sum'?'':after?'/txs/chain/'+after:'/txs');
  else return moneyFail('bad',400);
  if(after)ttl=3600;
  let why='down';
  for(const[name,base,ms]of MONEY_BTC){
    try{const r=await moneyGet(base+path,ttl,ms);
      if(r.ok)return new Response(r.body,{headers:{'content-type':'application/json; charset=utf-8','cache-control':'public, max-age='+ttl,'x-money-source':name,'x-content-type-options':'nosniff'}});
      r.body?.cancel();const w=moneyWhy(r.status);if(why!=='none')why=w;   // "not found" from either one is worth more than "busy"
    }catch{}
  }
  return moneyFail(why,why==='none'?404:502);
}
async function moneyPrice(){
  try{const r=await moneyGet('https://mempool.space/api/v1/prices',300);if(!r.ok)throw 0;const d=await r.json();if(!(d.USD>0))throw 0;return moneyJson({usd:d.USD,time:d.time},300)}catch{return moneyFail('down')}
}

/* US Treasury sanctioned wallet addresses, taken from the official list every night by an open project (MIT licence).
   The Treasury sometimes files an address under another coin (a Tron one under Bitcoin, Bitcoin ones under Bitcoin Cash), so each check reads every list that can hold it. */
const MONEY_LIST={btc:['XBT','USDT','BCH','BSV'],eth:['ETH','USDT','USDC','ARB','BSC','ETC'],trx:['TRX','USDT','XBT'],ltc:['LTC']},MONEY_MIN={XBT:400,ETH:80,TRX:200,USDT:50,LTC:8};
const MONEY_REPO='0xB10C/ofac-sanctioned-digital-currency-addresses';
async function moneyList(P){
  const c=P.get('c');if(!Object.hasOwn(MONEY_LIST,c))return moneyFail('bad',400);
  const one=async k=>{try{const r=await moneyGet(`https://raw.githubusercontent.com/${MONEY_REPO}/lists/sanctioned_addresses_${k}.txt`,1800);if(!r.ok)throw 0;const t=await r.text();
    if(t.length>4e5||/[^\w\s-]/.test(t)||t.split('\n').length<(MONEY_MIN[k]||1))throw 0;return{k,t}}catch{return{k}}};   // a page of HTML or a cut list must not read as "no match"
  const when=async()=>{try{const r=await moneyGet(`https://github.com/${MONEY_REPO}/commits/lists.atom`,1800,5000);if(!r.ok)return null;return(await r.text()).match(/<updated>(\d{4}-\d\d-\d\dT[\d:]+Z)<\/updated>/)?.[1]||null}catch{return null}};
  const[changed,...l]=await Promise.all([when(),...MONEY_LIST[c].map(one)]),bad=l.filter(x=>!x.t).map(x=>x.k);
  const b={got:new Date().toISOString(),changed,missing:bad,text:l.map(x=>x.t||'').join('\n')};
  return bad.length?Response.json(b,{headers:{'cache-control':'no-store'}}):moneyJson(b,1800);
}

/* Ethereum, through Blockscout's keyed service. Without BLOCKSCOUT_KEY nothing is asked: the old open address answers with a bot check. */
async function moneyEthGet(env,path,ttl){
  const r=await moneyGet('https://api.blockscout.com/1/api/v2'+path,ttl,8000,{accept:'application/json',authorization:'Bearer '+env.BLOCKSCOUT_KEY});
  if(!r.ok||!/json/.test(r.headers.get('content-type')||'')){r.body?.cancel();throw{money:r.ok?'refused':moneyWhy(r.status)}}
  return r.json();
}
const moneyHex=x=>/^0x[0-9a-fA-F]{40}$/.test(x?.hash||'')?x.hash:null,moneyNum=x=>/^\d{1,78}$/.test(String(x??''))?String(x):null;
const moneyTx=t=>({id:/^0x[0-9a-f]{64}$/i.test(t.hash||'')?t.hash:'',time:t.timestamp||null,from:moneyHex(t.from),to:moneyHex(t.to),made:moneyHex(t.created_contract),value:moneyNum(t.value)||'0',fee:moneyNum(t.fee?.value),ok:t.status==='ok'?true:t.status==='error'?false:null});
/* Anyone can make a token and call it USDC, so only these contracts are counted */
const MONEY_TOKENS={'0xdac17f958d2ee523a2206206994597c13d831ec7':['USDT',6],'0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48':['USDC',6],'0x6b175474e89094c44da98b954eedeac495271d0f':['DAI',18],'0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2':['WETH',18]};
const moneyMove=t=>{const k=MONEY_TOKENS[String(t.token?.address_hash||t.token?.address||'').toLowerCase()],v=moneyNum(t.total?.value);return k&&v&&v!=='0'?{id:t.transaction_hash||'',time:t.timestamp||null,from:moneyHex(t.from),to:moneyHex(t.to),n:Number(v)/10**k[1],sym:k[0]}:null};
async function moneyEth(P,env){
  const a=P.get('a')||'',t=P.get('t')||'';
  if(!/^0x([0-9a-f]{40})$/.test(a)&&!/^0x[0-9a-f]{64}$/.test(t))return moneyFail('bad',400);if(!env?.BLOCKSCOUT_KEY)return moneyFail('setup',503);
  if(/^0x[0-9a-f]{64}$/.test(t)){
    try{const d=await moneyEthGet(env,'/transactions/'+t,60);
      return moneyJson({state:'ok',tx:{...moneyTx(d),block:d.block_number??null,conf:d.confirmations??null,usd:+d.exchange_rate||null,why:d.status==='error'?String(d.result||'').slice(0,80):''},moves:(d.token_transfers||[]).map(moneyMove).filter(Boolean).slice(0,50)},60)}
    catch(e){return moneyFail(e?.money||'down',e?.money==='none'?404:502)}
  }
  const p='/addresses/'+a,[d,c,l,o,m]=await Promise.allSettled([moneyEthGet(env,p,60),moneyEthGet(env,p+'/counters',300),moneyEthGet(env,p+'/transactions',60),moneyEthGet(env,p+'/transactions?sort=block_number&order=asc&items_count=1',3600),moneyEthGet(env,p+'/token-transfers?type=ERC-20',60)]);
  if(d.status==='rejected'){const w=d.reason?.money||'down';return w==='none'?moneyJson({state:'unused'},60):moneyFail(w)}
  const v=d.value,arr=x=>x.status==='fulfilled'&&Array.isArray(x.value.items)?x.value.items:null,L=arr(l),O=arr(o)?.map(moneyTx).filter(x=>x.time)||[],M=arr(m);
  return moneyJson({state:'ok',balance:moneyNum(v.coin_balance),usd:+v.exchange_rate||null,contract:!!v.is_contract,checked:!!v.is_verified,
    count:c.status==='fulfilled'?moneyNum(c.value.transactions_count):null,tokens:c.status==='fulfilled'?moneyNum(c.value.token_transfers_count):null,
    txs:L&&L.map(moneyTx),more:!!(l.value?.next_page_params),first:O.length?O.reduce((x,y)=>x.time<y.time?x:y).time:null,moves:M&&M.map(moneyMove).filter(Boolean),movesRead:M?M.length:null},60);
}

/* Which organisation holds a bank code (BIC). GLEIF, CC0. Only the name, country and LEI are kept, and never for sole traders. */
async function moneyBic(P){
  const c=P.get('c')||'';if(!/^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{5}$/.test(c))return moneyFail('bad',400);
  try{
    const r=await moneyGet('https://api.gleif.org/api/v1/lei-records?filter%5Bbic%5D='+c+'&page%5Bsize%5D=5',86400,8000,{accept:'application/vnd.api+json'});if(!r.ok)return moneyFail(moneyWhy(r.status));
    const d=await r.json(),n=(d.data||[]).map(x=>x.attributes||{}).filter(x=>(x.bic||[]).includes(c)&&x.entity?.category!=='SOLE_PROPRIETOR'&&x.entity?.legalName?.name);
    return moneyJson({names:n.map(x=>({name:String(x.entity.legalName.name).slice(0,160),country:String(x.entity.legalAddress?.country||'').slice(0,2),lei:String(x.lei||'').slice(0,20)}))},86400);
  }catch{return moneyFail('down')}
}
export const routes={money_btc:moneyBtc,money_price:moneyPrice,money_list:moneyList,money_eth:moneyEth,money_bic:moneyBic};
