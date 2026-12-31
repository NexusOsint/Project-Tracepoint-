/* Turns terms.md into ../terms.js (the Agree screen) and ../terms.html (the page at /terms). Needs only Node. */
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),up=path.dirname(here),md=fs.readFileSync(here+'/terms.md','utf8');
const version=md.match(/<!-- version ([\w-]+)/)?.[1];if(!version)throw Error('terms.md has no version line');
const inline=s=>{const out=[];let at=0;for(const m of s.matchAll(/\*\*(.+?)\*\*|\[(.+?)\]\((https:\/\/[^)\s]+)\)/g)){if(m.index>at)out.push(s.slice(at,m.index));out.push(m[1]?['b',m[1]]:['a',m[2],m[3]]);at=m.index+m[0].length}if(at<s.length)out.push(s.slice(at));return out};
const curly=s=>s.replace(/(^|[\s(])"/g,'$1“').replace(/"/g,'”').replace(/'/g,'’');
const blocks=[];
for(const part of md.replace(/<!--[\s\S]*?-->/g,'').split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean)){
  const m=part.match(/^(#{1,2}) (.+)$/);
  if(m)blocks.push(['h'+m[1].length,inline(curly(m[2]))]);
  else if(part.startsWith('- '))blocks.push(['ul',part.split('\n').map(l=>inline(curly(l.replace(/^- /,''))))]);
  else blocks.push(['p',inline(curly(part.replace(/\n/g,' ')))]);
}
const js=fs.readFileSync(here+'/terms.src.js','utf8').replace("/*VERSION*/''",()=>`'${version}'`).replace('/*TEXT*/[]',()=>JSON.stringify(blocks));
if(js.includes('/*TEXT*/')||js.includes('/*VERSION*/'))throw Error('terms.src.js lost a placeholder');
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const html=l=>l.map(w=>typeof w==='string'?esc(w):w[0]==='b'?`<strong>${esc(w[1])}</strong>`:`<a href="${esc(w[2])}" rel="noopener noreferrer">${esc(w[1])}</a>`).join('');
const body=blocks.map(([t,v])=>t==='ul'?`<ul>\n${v.map(i=>`<li>${html(i)}</li>`).join('\n')}\n</ul>`:t==='h1'?`<h1 id="terms-h">${html(v)}</h1>\n<div class="terms-text">`:`<${t}>${html(v)}</${t}>`).join('\n');
fs.writeFileSync(up+'/terms.js',js);
fs.writeFileSync(up+'/terms.html',`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#060607">
<meta name="description" content="The rules for using Tracepoint, and what is strictly prohibited.">
<title>Terms and conditions, Tracepoint by Overfell</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Doto:ROND,wght@100,600..900&family=Geist:wght@300..800&display=swap">
<link rel="stylesheet" href="/base.css">
<link rel="stylesheet" href="/terms.css">
</head>
<body>
<!-- made by terms/build.mjs from terms/terms.md -->
<main id="terms"><div class="terms-card">
<div class="terms-in" tabindex="0">
<p class="terms-by"><img src="/icon.svg" alt="" width="36" height="36"><span><b>TRACEPOINT</b>by <strong>Overfell</strong></span></p>
${body}
</div>
</div>
<div class="terms-foot"><div class="terms-go"><a class="terms-open" href="/">Open Tracepoint</a></div></div>
</div></main>
</body>
</html>
`);
console.log('terms',version,blocks.length+' blocks',(js.length/1024).toFixed(1)+' KB');
