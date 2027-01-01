/* Starts the finished app and checks it: node test.mjs <path to Tracepoint.exe> <picture to save> */
import {spawn} from 'node:child_process';import {chromium} from 'playwright-core';
const [,,exe,pic]=process.argv,port=9223,wait=s=>new Promise(r=>setTimeout(r,s*1000));
const need=(ok,what)=>{console.log((ok?'ok      ':'FAILED  ')+what);if(!ok)process.exitCode=1};
const kid=spawn(exe,['--remote-debugging-port='+port],{stdio:'ignore'});let b;
for(let i=0;i<60&&!b;i++){await wait(1);b=await chromium.connectOverCDP('http://127.0.0.1:'+port).catch(()=>null)}
need(b,'the app starts');if(!b)process.exit(1);
const page=b.contexts()[0].pages()[0];
/* The terms come first, every time the app is opened: nothing else may start before Agree */
const first=await page.waitForFunction(()=>location.host==='project-tracepoint.pages.dev'&&(document.querySelector('#terms')?'the terms':typeof MODS!=='undefined'&&'the site'),null,{timeout:60000}).then(h=>h.jsonValue(),()=>'nothing');
need(first==='the terms','the terms come first');
if(first==='the terms'){need(await page.evaluate(()=>typeof MODS==='undefined'),'nothing opens before the terms are accepted');await page.screenshot({path:pic.replace('.png','-terms.png')}).catch(()=>{});await page.getByRole('button',{name:'Agree and enter'}).click()}
await page.waitForFunction(()=>location.host==='project-tracepoint.pages.dev'&&typeof MODS!=='undefined'&&typeof openTool==='function',null,{timeout:60000}).then(()=>need(true,'Tracepoint loads'),()=>need(false,'Tracepoint loads'));
need(await page.evaluate(()=>typeof require==='undefined'&&typeof process==='undefined'),'the page has no access to the computer');
await page.evaluate(()=>openTool('webcheck','github.com'));
const got=await page.waitForFunction(()=>/out of 100/.test(document.querySelector('.view.on')?.innerText),null,{timeout:60000}).then(()=>true,()=>false);need(got,'Website check answers');
await page.screenshot({path:pic}).catch(()=>{});await b.close().catch(()=>{});kid.kill();process.exit(process.exitCode||0);
