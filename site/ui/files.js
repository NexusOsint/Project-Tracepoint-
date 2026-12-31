/* Photo cleaner and Encode and hash. Everything here runs on the device: no fetch in this file. */
const U8=Uint8Array,size=n=>n<1000?n+' bytes':n<1e6?(n/1e3).toFixed(n<1e4?1:0)+' KB':(n/1e6).toFixed(1)+' MB',plural=(n,s)=>n.toLocaleString('en')+' '+s+(n===1?'':'s');
const strict=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),loose=new TextDecoder(),latin=new TextDecoder('latin1');
const cat=l=>{const o=new U8(l.reduce((a,b)=>a+b.length,0));let i=0;for(const b of l){o.set(b,i);i+=b.length}return o};
const pickFiles=(accept,many,fn)=>{const i=h('input',{type:'file',multiple:many,className:'vh',tabIndex:-1,onchange(){const l=[...i.files];i.value='';if(l.length)fn(l)}});if(accept)i.accept=accept;i.ariaHidden='true';return i};
/* files can be dropped anywhere on the page, and pasted while it is open */
const takeFiles=(id,zone,fn)=>{
  const el=V[id].el,has=e=>[...(e.dataTransfer?.types||[])].includes('Files');
  el.addEventListener('dragover',e=>{if(has(e)){e.preventDefault();zone.classList.add('over')}});
  el.addEventListener('dragleave',e=>{if(!el.contains(e.relatedTarget))zone.classList.remove('over')});
  el.addEventListener('drop',e=>{if(has(e)){e.preventDefault();zone.classList.remove('over');fn([...e.dataTransfer.files])}});
  document.addEventListener('paste',e=>{const l=[...(e.clipboardData?.files||[])];if(cur===id&&l.length){e.preventDefault();fn(l)}});
};

/* ================= photo cleaner ================= */
{
const ascii=(u,o,n)=>String.fromCharCode(...u.subarray(o,o+n)),starts=(u,s,o=0)=>u.length>=o+s.length&&ascii(u,o,s.length)===s;
/* A tiny Exif block that holds only the rotation, so a sideways photo still opens the right way up */
const turnBlock=n=>new U8([0x4d,0x4d,0,42,0,0,0,8,0,1,1,0x12,0,3,0,0,0,1,0,n,0,0,0,0,0,0]);
const EXIF=enc.encode('Exif\0\0'),isTurn=u=>u.length===26&&turnBlock(u[19]).every((b,i)=>b===u[i]);

/* Each walker splits a file into the parts that make the picture (keep) and everything else (meta).
   finish(turn) joins the kept parts again, so the picture data is never compressed a second time. */
function walkJpeg(u){
  const v=new DataView(u.buffer,u.byteOffset,u.length),keep=[u.subarray(0,2)],meta=[];let o=2;
  while(o<u.length-1){
    if(u[o]!==0xFF)throw Error('jpeg');
    const m=u[o+1];if(m===0xFF){o++;continue}
    if(m===0xD9){keep.push(u.subarray(o,o+2));o+=2;break}
    const len=v.getUint16(o+2),seg=u.subarray(o,o+2+len),d=seg.subarray(4);if(len<2||o+2+len>u.length)throw Error('jpeg');
    if(m===0xE0&&starts(d,'JFIF\0')){const j=seg.slice(0,18);j[3]=16;j[2]=0;j[16]=j[17]=0;keep.push(j);if(seg.length>18)meta.push({t:'other',n:'Small preview picture',b:d})}
    else if(m===0xE1&&starts(d,'Exif\0'))meta.push({t:'exif',b:d.subarray(6)});
    else if(m===0xE1&&starts(d,'http://ns.adobe.com/x'))meta.push({t:'xmp',b:d});
    else if(m===0xED)meta.push({t:'iptc',b:d});
    else if(m===0xFE)meta.push({t:'text',n:'Comment',v:loose.decode(d)});
    else if(m===0xEB)meta.push({t:'other',n:'Content credentials (edit or AI history)',b:d});
    else if((m===0xE2&&starts(d,'ICC_PROFILE'))||(m===0xEE&&starts(d,'Adobe')))keep.push(seg);
    else if(m>=0xE0&&m<=0xEF)meta.push({t:'other',n:m===0xE2&&starts(d,'MPF')?'List of extra pictures':'Extra block from the camera or an app',b:d});
    else keep.push(seg);
    o+=2+len;
    if(m===0xDA){const s=o;while(o<u.length&&!(u[o]===0xFF&&u[o+1]!==0&&u[o+1]!==0xFF&&!(u[o+1]>=0xD0&&u[o+1]<=0xD7)))o++;keep.push(u.subarray(s,o))}
  }
  if(o<u.length)meta.push({t:'other',n:'Extra data after the photo, such as a second picture or video',b:u.subarray(o)});
  return{ext:'jpg',mime:'image/jpeg',meta,finish:n=>{if(n<2)return cat(keep);const t=turnBlock(n),l=2+6+t.length;return cat([keep[0],new U8([0xFF,0xE1,l>>8,l&255]),EXIF,t,...keep.slice(1)])}};
}
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n}),crc=u=>{let c=-1;for(const b of u)c=CRC[(c^b)&255]^c>>>8;return~c>>>0};
const be=n=>new U8([n>>>24,n>>>16,n>>>8,n]),le=n=>new U8([n,n>>>8,n>>>16,n>>>24]);
const inflate=async u=>{try{return new U8(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())}catch{return new U8}};
const PIC=new Set('IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP sBIT bKGD pHYs acTL fcTL fdAT cICP mDCV cLLI'.split(' '));
async function walkPng(u){
  const v=new DataView(u.buffer,u.byteOffset,u.length),keep=[u.subarray(0,8)],meta=[];let o=8,end=false;
  while(o+12<=u.length&&!end){
    const l=v.getUint32(o),n=ascii(u,o+4,4),d=u.subarray(o+8,o+8+l);if(o+12+l>u.length)throw Error('png');
    if(PIC.has(n)){keep.push(u.subarray(o,o+12+l));end=n==='IEND'}
    else if(n==='eXIf')meta.push({t:'exif',b:d});
    else if(n==='tIME'&&l===7)meta.push({t:'time',n:'Last changed',v:`${v.getUint16(o+8)}:${d[2]}:${d[3]} ${d[4]}:${d[5]}:${d[6]}`,z:'UTC'});
    else if(/^(tEXt|zTXt|iTXt)$/.test(n)){
      const z=d.indexOf(0),k=latin.decode(d.subarray(0,z));let b=d.subarray(z+1);
      if(n==='zTXt')b=await inflate(b.subarray(1));
      if(n==='iTXt'){const zip=b[0];b=b.subarray(2);b=b.subarray(b.indexOf(0)+1);b=b.subarray(b.indexOf(0)+1);if(zip)b=await inflate(b)}
      const s=n==='iTXt'?loose.decode(b):latin.decode(b);
      if(k==='XML:com.adobe.xmp')meta.push({t:'xmp',b});
      else if(/^Raw profile type (exif|APP1)$/.test(k)){const x=s.replace(/^\s*\S+\s+\d+\s+/,'').replace(/\s/g,''),r=U8.from(x.match(/../g)||[],c=>parseInt(c,16));meta.push({t:'exif',b:starts(r,'Exif')?r.subarray(6):r})}
      else meta.push({t:'text',n:k,v:s});
    }else meta.push({t:'other',n:n==='caBX'?'Content credentials (edit or AI history)':'Extra block ('+n+')',b:d});
    o+=12+l;
  }
  if(end&&o<u.length)meta.push({t:'other',n:'Extra data after the picture',b:u.subarray(o)});
  return{ext:'png',mime:'image/png',meta,finish:n=>{if(n<2)return cat(keep);const c=cat([enc.encode('eXIf'),turnBlock(n)]);return cat([keep[0],keep[1],be(26),c,be(crc(c)),...keep.slice(2)])}};
}
function walkWebp(u){
  const v=new DataView(u.buffer,u.byteOffset,u.length),keep=[],meta=[],end=Math.min(u.length,8+v.getUint32(4,true));let o=12,x=null;
  while(o+8<=end){
    const n=ascii(u,o,4),l=v.getUint32(o+4,true),e=o+8+l+(l&1),d=u.subarray(o+8,o+8+l);if(o+8+l>u.length)throw Error('webp');
    if(n==='VP8X'){x=u.slice(o,e);x[8]&=~12;keep.push(x)}
    else if(/^(VP8 |VP8L|ALPH|ANIM|ANMF|ICCP)$/.test(n))keep.push(u.subarray(o,e));
    else if(n==='EXIF')meta.push({t:'exif',b:starts(d,'Exif')?d.subarray(6):d});
    else if(n==='XMP ')meta.push({t:'xmp',b:d});
    else meta.push({t:'other',n:'Extra block ('+n.trim()+')',b:d});
    o=e;
  }
  if(end<u.length)meta.push({t:'other',n:'Extra data after the picture',b:u.subarray(end)});
  return{ext:'webp',mime:'image/webp',meta,finish:n=>{const l=[...keep];if(n>1&&x){const y=x.slice();y[8]|=8;l[l.indexOf(x)]=y;l.push(enc.encode('EXIF'),le(26),turnBlock(n))}const b=cat(l);return cat([enc.encode('RIFF'),le(b.length+4),enc.encode('WEBP'),b])}};
}
/* HEIC, AVIF, TIFF, GIF and the rest: read what can be found. The clean copy is then drawn again as a new picture. */
function walkOther(u){
  const meta=[],head=latin.decode(u);
  if(/^(II\*\0|MM\0\*)/.test(head))meta.push({t:'exif',b:u});
  else for(const m of head.matchAll(/Exif\0\0(?=II\*\0|MM\0\*)/g)){meta.push({t:'exif',b:u.subarray(m.index+6)});break}
  const a=head.indexOf('<x:xmpmeta'),b=head.indexOf('</x:xmpmeta>',a);if(a>=0&&b>a)meta.push({t:'xmp',b:u.subarray(a,b)});
  return{meta,part:true};
}
const walk=async u=>u[0]===0xFF&&u[1]===0xD8?walkJpeg(u):starts(u,'\x89PNG')?walkPng(u):starts(u,'RIFF')&&starts(u,'WEBP',8)?walkWebp(u):walkOther(u);

/* ---------- reading ---------- */
function tags(u){
  const v=new DataView(u.buffer,u.byteOffset,u.length),L=u[0]===0x49,S=[0,1,1,2,4,8,1,1,2,4,8,4,8,4],seen=new Set;
  const ifd=o=>{
    const r={};if(!o||o+2>u.length||seen.has(o))return r;seen.add(o);
    for(let i=0,n=v.getUint16(o,L);i<n&&o+14+i*12<=u.length;i++){
      const e=o+2+i*12,t=v.getUint16(e+2,L),c=v.getUint32(e+4,L),len=(S[t]||1)*c,p=len>4?v.getUint32(e+8,L):e+8;if(p+len>u.length)continue;
      const one=k=>t===3?v.getUint16(p+k*2,L):t===4?v.getUint32(p+k*4,L):t===9?v.getInt32(p+k*4,L):t===5?v.getUint32(p+k*8,L)/v.getUint32(p+k*8+4,L):t===10?v.getInt32(p+k*8,L)/v.getInt32(p+k*8+4,L):u[p+k];
      r[v.getUint16(e,L)]=t===2?loose.decode(u.subarray(p,p+len)).replace(/\0[^]*$/,'').trim():t===7||t===1?u.subarray(p,p+len):c===1?one(0):Array.from({length:Math.min(c,64)},(_,k)=>one(k));
    }
    r.next=o+2+v.getUint16(o,L)*12+4<=u.length?v.getUint32(o+2+v.getUint16(o,L)*12,L):0;return r;
  };
  const a=ifd(v.getUint32(4,L));return{a,x:ifd(a[0x8769]),g:ifd(a[0x8825]),t:ifd(a.next)};
}
const when=(s,z)=>{const m=String(s).match(/^(\d{4})\D(\d+)\D(\d+)\D+(\d+):(\d+)(?::(\d+))?/);if(!m||!+m[1])return'';const d=new Date(Date.UTC(m[1],m[2]-1,m[3]));return d.getUTCDate()+' '+d.toLocaleString('en',{month:'long',timeZone:'UTC'})+' '+m[1]+', '+m[4].padStart(2,0)+':'+m[5].padStart(2,0)+(m[6]?':'+m[6].padStart(2,0):'')+(z?' '+(z==='UTC'||z==='Z'?'UTC':'UTC'+z):'')};
const DIRS=['north','northeast','east','southeast','south','southwest','west','northwest'],num=n=>+n.toFixed(2);
const unxml=s=>s.replace(/<[^>]+>/g,' ').replace(/&(#x?[\da-f]+|\w+);/gi,(m,e)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[e]??m)).replace(/\s+/g,' ').trim();
function readAll(w){
  const F=[],out={F,gps:null,turn:1},add=(g,k,s)=>{s=typeof s==='string'?s.trim():s instanceof U8?'':s==null?'':String(s);if(s&&!F.some(f=>f.k===k&&f.v===s))F.push({g,k,v:s})};
  const place=(la,lo)=>{if(Number.isFinite(la)&&Number.isFinite(lo)&&Math.abs(la)<=90&&Math.abs(lo)<=180&&(la||lo)){out.gps??=[la,lo];add('Place','Exact position',la.toFixed(5)+', '+lo.toFixed(5))}};
  for(const m of w.meta){
    const was=F.length;
    try{
      if(m.t==='exif'){
        if(isTurn(m.b)){out.turn=m.b[19];out.kept=true;continue}
        const{a,x,g,t}=tags(m.b);if(a[0x112]>1&&a[0x112]<9)out.turn=a[0x112];
        if(Array.isArray(g[2])&&Array.isArray(g[4])){const d=(l,r)=>(l[0]+(l[1]||0)/60+(l[2]||0)/3600)*(/^[SW]/i.test(r)?-1:1);place(d(g[2],g[1]),d(g[4],g[3]))}
        if(Number.isFinite(g[6]))add('Place','Height',Math.round(g[6])+' m '+((g[5]?.[0]??g[5])===1?'below':'above')+' sea level');
        if(Number.isFinite(g[17]))add('Place','Camera pointed',DIRS[Math.round(g[17]/45)%8]+' ('+Math.round(g[17])+'°)');
        if(Number.isFinite(g[31]))add('Place','Position accurate to',Math.round(g[31])+' m');
        if(g[13]>0)add('Place','Moving at',num(g[13])+' '+({K:'km/h',M:'mph',N:'knots'}[g[12]]||'km/h'));
        add('Time','Taken',when(x[0x9003],x[0x9011]));add('Time','Digitised',x[0x9004]!==x[0x9003]&&when(x[0x9004],x[0x9012])||'');add('Time','Last changed',a[0x132]!==x[0x9003]&&when(a[0x132],x[0x9010])||'');
        if(g[29]&&Array.isArray(g[7]))add('Time','Satellite clock',when(g[29]+' '+g[7].map(n=>String(Math.floor(n)).padStart(2,0)).join(':'),'UTC'));
        const mk=typeof a[0x10f]==='string'?a[0x10f]:'',md=typeof a[0x110]==='string'?a[0x110]:'';add('Device','Phone or camera',md.toLowerCase().startsWith(mk.toLowerCase())?md:mk+' '+md);
        add('Device','Name of the device',a[0x13c]);add('Device','Camera serial number',x[0xa431]);add('Device','Lens',x[0xa434]);add('Device','Lens serial number',x[0xa435]);
        const sh=x[0x829a];add('Device','Camera settings',[sh>0&&(sh<.4?'1/'+Math.round(1/sh)+' s':num(sh)+' s'),x[0x829d]>0&&'f/'+num(x[0x829d]),x[0x8827]&&'ISO '+[x[0x8827]].flat()[0],x[0x920a]>0&&num(x[0x920a])+' mm'].filter(Boolean).join(', '));
        add('Software','App or system version',a[0x131]);
        add('People','Photographer',a[0x13b]);add('People','Copyright',a[0x8298]);add('People','Camera owner',x[0xa430]);
        for(const[c,k,gr]of[[0x9c9b,'Title','Notes'],[0x9c9c,'Comment','Notes'],[0x9c9d,'Author','People'],[0x9c9e,'Keywords','Notes']])if(a[c] instanceof U8)add(gr,k,new TextDecoder('utf-16le').decode(a[c]).replace(/\0/g,''));
        add('Notes','Description',a[0x10e]);if(x[0x9286] instanceof U8){const c=x[0x9286];add('Notes','Comment',(starts(c,'UNICODE')?new TextDecoder(m.b[0]===0x49?'utf-16le':'utf-16be'):loose).decode(c.subarray(8)).replace(/\0/g,''))}
        add('Other','Unique photo number',x[0xa420]);if(x[0x927c] instanceof U8)add('Other','Camera maker’s private notes',size(x[0x927c].length));
        if(t[0x202]>0)add('Other','Small preview, may show the photo before cropping',size(t[0x202]));
        if(F.length===was)add('Other','Camera data block',size(m.b.length));
      }else if(m.t==='xmp'){
        const s=loose.decode(m.b),q=n=>{const a=s.match(new RegExp('\\b'+n+'\\s*=\\s*"([^"]*)"'))?.[1]??s.match(new RegExp('<'+n+'(?:\\s[^>]*)?>([^]*?)</'+n+'>'))?.[1];return a==null?'':unxml(a)};
        const c=t=>{const m=t.match(/^(\d+),([\d.]+)(?:,([\d.]+))?([NSEW])$/i);return m?(+m[1]+m[2]/60+(m[3]||0)/3600)*(/[SW]/i.test(m[4])?-1:1):t===''?NaN:+t};place(c(q('exif:GPSLatitude')),c(q('exif:GPSLongitude')));
        add('Place','Place name',[q('Iptc4xmpCore:Location'),q('photoshop:City'),q('photoshop:State'),q('photoshop:Country')].filter(Boolean).join(', '));
        const dt=n=>{const t=q(n);return when(t.replace('T',' '),t.match(/(Z|[+-]\d\d:\d\d)$/)?.[1])};add('Time','Created',dt('photoshop:DateCreated')||dt('xmp:CreateDate'));add('Time','Last edited',dt('xmp:ModifyDate'));
        add('Software','Made or edited with',q('xmp:CreatorTool'));add('People','Creator',q('dc:creator'));add('People','Rights',q('dc:rights'));add('Notes','Title',q('dc:title'));add('Notes','Description',q('dc:description'));add('Notes','Keywords',q('dc:subject'));
        if(/trainedAlgorithmicMedia/i.test(s))add('Software','Marked as','made or changed with AI');const steps=(s.match(/stEvt:action/g)||[]).length;if(steps)add('Software','Editing history',plural(steps,'step'));add('Other','Document number',q('xmpMM:OriginalDocumentID')||q('xmpMM:DocumentID'));
        if(F.length===was)add('Other','Editing data block',size(m.b.length));
      }else if(m.t==='iptc'){
        const D={5:['Notes','Title'],25:['Notes','Keywords'],80:['People','Creator'],85:['People','Creator’s job'],90:['Place','City'],92:['Place','Area'],95:['Place','State or region'],101:['Place','Country'],116:['People','Copyright'],120:['Notes','Caption'],122:['People','Caption by']},got={};
        for(let i=0;i+5<m.b.length;i++)if(m.b[i]===0x1C&&m.b[i+1]===2){const l=m.b[i+3]<<8|m.b[i+4],k=D[m.b[i+2]];if(i+5+l>m.b.length)continue;if(k)(got[k]??=[k]).push(loose.decode(m.b.subarray(i+5,i+5+l)));i+=4+l}
        for(const[k,...s]of Object.values(got))add(k[0],k[1],s.join(', '));
        if(F.length===was)add('Other','Photoshop data block',size(m.b.length));
      }else if(m.t==='time')add('Time',m.n,when(m.v,m.z));
      else if(m.t==='text')add(/^software|^parameters$|^prompt$|^workflow$/i.test(m.n)?'Software':/^(author|copyright)$/i.test(m.n)?'People':/time|date/i.test(m.n)?'Time':'Notes',/^parameters$|^prompt$/i.test(m.n)?'AI image prompt':m.n||'Text',m.v);
      else add('Other',m.n,size(m.b.length));
    }catch{if(F.length===was)add('Other','Data block that could not be read',m.b?size(m.b.length):'')}
  }
  const O=['Place','Time','Device','Software','People','Notes','Other'];F.sort((a,b)=>O.indexOf(a.g)-O.indexOf(b.g));return out;
}

/* ---------- cleaning ---------- */
let shots=[],at=null,made=0;
async function clean(s){
  if(s.f.size>8e7)return s.bad='This file is over 80 MB, too large to clean here.';
  let u;try{u=new U8(await s.f.arrayBuffer())}catch{return s.bad='This file could not be read. Choose it again.'}
  let w;try{w=await walk(u)}catch{w=walkOther(u)}
  const r=readAll(w);s.F=r.F;s.gps=r.gps;s.was=u.length;s.part=w.part;
  const open=async b=>{const p=await createImageBitmap(b);s.w=p.width;s.h=p.height;const k=Math.min(1,200/Math.max(p.width,p.height)),c=h('canvas',{width:Math.max(1,p.width*k),height:Math.max(1,p.height*k)});c.getContext('2d').drawImage(p,0,0,c.width,c.height);s.th=c;return p};
  let src;try{src=await open(s.f)}catch{
    return s.bad=/hei[cf]/i.test(s.f.type+s.f.name)?'This browser cannot open HEIC photos. Use Safari on an iPhone or Mac, or export the photo as a JPEG first.':/jpeg|png|webp/.test(s.f.type)&&u.length>200?'This picture is damaged or not complete, so it cannot be opened. Try downloading or copying it again.':r.F.length?'This browser cannot open this kind of picture, so it cannot save a clean copy. Export it as a JPEG or PNG first.':'This is not a picture that can be opened here. It may be damaged, or a different kind of file.';
  }
  try{
    if(w.finish){const b=new Blob([w.finish(r.turn)],{type:w.mime}),a=[s.w,s.h];(await open(b)).close();if(a[0]!==s.w||a[1]!==s.h)throw 0;s.out=b;s.ext=w.ext;s.how='The picture itself was not touched or compressed again.'+(r.turn>1?' Only its rotation is kept, so it still opens the right way up.':'')}
    else throw 0;
  }catch{
    const c=h('canvas',{width:src.width,height:src.height}),jpg=/jpe?g|hei[cf]|avif|tiff/i.test(s.f.type);c.getContext('2d').drawImage(src,0,0);s.w=c.width;s.h=c.height;
    s.out=await new Promise(k=>c.toBlob(k,jpg?'image/jpeg':'image/png',.95));s.ext=jpg?'jpg':'png';if(!s.out){src.close();return s.bad='This picture is too large for this browser to clean.'}
    s.how='This kind of file was drawn again as a new '+(jpg?'JPEG':'PNG')+'.'+(/gif/.test(s.f.type)?' A moving GIF becomes a still picture.':'');
  }
  src.close();
  /* the proof: read the finished copy with the same reader */
  const p=readAll(await walk(new U8(await s.out.arrayBuffer())));s.left=p.F;s.url=URL.createObjectURL(s.out);s.name='clean-photo-'+ ++made+'.'+s.ext;
}
const asFile=s=>new File([s.out],s.name,{type:s.out.type});
/* zip without compression, because photos are already compressed */
async function zip(l){
  const body=[],dir=[],w=n=>new U8([n,n>>>8]);let o=0;
  for(const s of l){const u=new U8(await s.out.arrayBuffer()),n=enc.encode(s.name),hd=cat([w(20),w(0),w(0),w(0),w(33),le(crc(u)),le(u.length),le(u.length),w(n.length),w(0)]),p=cat([le(0x04034b50),hd,n]);body.push(p,s.out);dir.push(le(0x02014b50),w(20),hd,w(0),w(0),w(0),le(0),le(o),n);o+=p.length+u.length}
  const d=cat(dir);return new Blob([...body,d,le(0x06054b50),w(0),w(0),w(l.length),w(l.length),le(d.length),le(o),w(0)],{type:'application/zip'});
}

/* ---------- the page ---------- */
/* dot world with the photo's position; drawn from data already in the page, so nothing is requested */
function world(la,lo){
  const c=h('canvas',{className:'ph-world'}),x=c.getContext('2d'),raw=atob(LAND),J0=2,J=59;c.setAttribute('role','img');c.ariaLabel='World map with the photo’s position marked';let t0=0;
  const paint=t=>{
    const W=c.clientWidth;if(!W)return;const r=Math.min(2,devicePixelRatio),u=W/144,H=J*u;c.width=W*r;c.height=H*r;x.scale(r,r);
    x.fillStyle='#6a6a72';x.beginPath();for(let j=0;j<J;j++)for(let i=0;i<144;i++){const n=(j+J0)*144+i;if(raw.charCodeAt(n>>3)>>(n&7)&1){const a=(i+.5)*u,b=(j+.5)*u;x.moveTo(a+u*.34,b);x.arc(a,b,u*.34,0,6.3)}}x.fill();
    const px=(lo+180)/2.5*u,py=Math.max(6,Math.min(H-6,((90-la)/2.5-J0)*u)),k=calm()?1:Math.min(1,(t-t0)/900),e=1-(1-k)**3;
    x.strokeStyle='#f3f3f0';x.lineWidth=1;x.beginPath();x.moveTo(0,py);x.lineTo((px-13)*e,py);x.moveTo(W,py);x.lineTo(W-(W-px-13)*e,py);x.moveTo(px,0);x.lineTo(px,Math.max(0,py-13)*e);x.moveTo(px,H);x.lineTo(px,H-Math.max(0,H-py-13)*e);x.stroke();
    x.lineWidth=2;x.beginPath();x.arc(px,py,12+(1-e)*30,0,7);x.stroke();x.fillStyle='#fff';x.beginPath();x.arc(px,py,4.5,0,7);x.fill();
    if(k<1&&c.isConnected)requestAnimationFrame(paint);
  };
  new ResizeObserver(()=>{t0||=performance.now();paint(performance.now())}).observe(c);return c;
}
const many=pickFiles('image/*,.heic,.heif',true,l=>load(l));
const zone=h('button',{type:'button',className:'ph-zone',onclick:()=>many.click()},h('b',{textContent:'Choose photos'}),h('span',{textContent:matchMedia('(pointer:coarse)').matches?'Several at once is fine':'or drop or paste them here'}));
const safe=h('p',{className:'ph-safe',textContent:'Photos are read and cleaned on this device. They are never uploaded.'});
const EG='RXhpZgAATU0AKgAAAAgABwEPAAIAAAAIAAAAYgEQAAIAAAAQAAAAagExAAIAAAATAAAAegEyAAIAAAAUAAAAjgE7AAIAAAAPAAAAoodpAAQAAAABAAAAsoglAAQAAAABAAABTgAAAABFeGFtcGxlAEV4YW1wbGUgUGhvbmUgMQBFeGFtcGxlIENhbWVyYSA0LjIAADIwMjY6MDU6MTQgMTg6NDI6MDcARXhhbXBsZSBQZXJzb24AAAAHgpoABQAAAAEAAAEMgp0ABQAAAAEAAAEUiCcAAwAAAAEAUAAAkAMAAgAAABQAAAEckBEAAgAAAAcAAAEwkgoABQAAAAEAAAE4pDEAAgAAAA0AAAFAAAAAAAAAAAEAAAD6AAAACQAAAAUyMDI2OjA1OjE0IDE4OjQyOjA3ACswMTowMAAAAAAAOQAAAApFWC0wMDQyLTE5NzcAAAAIAAEAAgAAAAJOAAAAAAIABQAAAAMAAAG0AAMAAgAAAAJXAAAAAAQABQAAAAMAAAHMAAUAAQAAAAEAAAAAAAYABQAAAAEAAAHkABAAAgAAAAJUAAAAABEABQAAAAEAAAHsAAAAAAAAADMAAAABAAAAHgAAAAEAAAAaAAAAAQAAAAAAAAABAAAABwAAAAEAAAAnAAAAAQAAACMAAAABAAAA1gAAAAE=';
async function example(){
  const c=h('canvas',{width:1200,height:900}),x=c.getContext('2d');x.fillStyle='#0b0b0c';x.fillRect(0,0,1200,900);
  for(let j=0;j<45;j++)for(let i=0;i<60;i++){const a=i*20+10,b=j*20+10,sun=Math.hypot(a-820,b-290)<135,hill=b>560+90*Math.sin(a/170)+40*Math.sin(a/61),far=b>470+70*Math.sin(a/230+2),g=sun?245:hill?70+(b-500)/4:far?125:30;x.fillStyle=`rgb(${g|0},${g|0},${g|0})`;x.beginPath();x.arc(a,b,sun?8.5:hill?7:far?6:3,0,7);x.fill()}
  const u=new U8(await(await new Promise(r=>c.toBlob(r,'image/jpeg',.9))).arrayBuffer()),e=un64(EG),l=e.length+2;
  load([new File([u.subarray(0,2),new U8([0xFF,0xE1,l>>8,l&255]),e,u.subarray(2)],'Example photo.jpg',{type:'image/jpeg'})]);
}
const eg=h('div',{className:'fi-try'},h('span',{textContent:'No photo at hand?'}),btn('Try an example with a made-up location',()=>example(),'chip'));
const strip=h('div',{className:'ph-strip'}),out=h('div',{className:'ph-out'}),page=V.photo.el.firstChild;strip.setAttribute('role','group');strip.ariaLabel='Photos';out.setAttribute('aria-live','polite');
page.append(h('div',{className:'ph-top'},zone,many,safe,eg),strip,out);takeFiles('photo',zone,l=>load(l));
let line=Promise.resolve();
function load(l){
  const add=l.map(f=>({f}));shots.push(...add);at=add[0];draw();toolBusy('photo',1);
  line=line.then(async()=>{for(const s of add){if(!shots.includes(s))continue;await clean(s).catch(e=>{console.warn(e);s.bad='This photo could not be cleaned here.'});s.done=true;if(!shots.includes(s)&&s.url)URL.revokeObjectURL(s.url);draw()}toolBusy('photo',0)});
}
const drop=s=>{if(s.url)URL.revokeObjectURL(s.url);const i=shots.indexOf(s);shots.splice(i,1);if(at===s)at=shots[Math.min(i,shots.length-1)]||null;draw()};
function verdict(s){
  const has=g=>s.F.some(f=>f.g===g);
  if(s.gps)return['This photo says exactly where it was taken','Anyone you send the original to can read the position below.'];
  if(has('Place'))return['This photo names a place','There is no exact position, but a place is written inside the file.'];
  const l=[has('Time')&&'when it was made',has('Device')&&'which device was used',has('Software')&&'which app was used',has('People')&&'a name or copyright line'].filter(Boolean);
  if(l.length)return['No location found, but it does give things away','It says '+(l.length>1?l.slice(0,-1).join(', ')+' and '+l.at(-1):l[0])+'.'];
  if(s.F.length)return['No location, date or device found','It does carry some extra data that a picture does not need.'];
  if(s.part)return['No hidden details could be read','This kind of file cannot be fully checked here. The clean copy is a new picture made only from what you see, so nothing hidden can carry over.'];
  return['Nothing hidden was found','This copy carries only the picture. Phones often remove the location before a web page gets the photo, so the original on your phone may still have it.'];
}
function draw(){
  page.classList.toggle('has',!!shots.length);zone.firstChild.textContent=shots.length?'Add photos':'Choose photos';
  const ok=shots.filter(s=>s.out);
  strip.replaceChildren(...(shots.length>1?shots.map((s,i)=>{const n=s.F?.length||0,b=h('button',{type:'button',className:s===at?'on':'',onclick:()=>{at=s;draw()}},s.th||h('i'),h('span',{textContent:!s.done?'Waiting':s.bad?'Not cleaned':s.gps?'Had location':n?plural(n,'detail'):'Nothing found'}));b.ariaLabel='Photo '+(i+1)+', '+s.f.name+', '+b.lastChild.textContent;b.setAttribute('aria-pressed',s===at);return b}):[]));
  if(!at)return out.replaceChildren();
  const s=at,rm=btn(shots.length>1?'Remove':'Start over',()=>drop(s));
  if(!s.done)return out.replaceChildren(kit.wait('Reading '+s.f.name));
  const facts=(after)=>{let g='';return h('table',{className:'ph-facts'},h('thead',{},h('tr',{},h('th',{textContent:'Hidden detail'}),h('th',{textContent:'In your photo'}),h('th',{textContent:'Clean copy'}))),h('tbody',{},s.F.flatMap(f=>{const l=[];if(f.g!==g){g=f.g;l.push(h('tr',{className:'g'},h('th',{colSpan:3,scope:'rowgroup',textContent:g})))}const long=f.v.length>240,v=h('td',{textContent:long?f.v.slice(0,240)+'…':f.v});l.push(h('tr',{},h('td',{textContent:f.k}),v,h('td',{textContent:after(f)})));return l})))};
  if(s.bad)return out.replaceChildren(kit.note(h('div',{},h('h2',{textContent:s.f.name}),h('p',{textContent:s.bad}),h('div',{className:'k-bar'},btn('Choose another',()=>many.click(),'pri'),rm)),'bad'),...(s.F?.length?[h('h2',{textContent:'What could be read from it'}),facts(()=>'Not cleaned')]:[]));
  const[t,why]=verdict(s),f=asFile(s),clean0=!s.left.length;
  const share=navigator.canShare?.({files:[f]})&&matchMedia('(pointer:coarse)').matches&&btn('Share clean copy',()=>navigator.share({files:[f]}).catch(e=>{if(e.name!=='AbortError')toast('Sharing did not work. Save it instead.')}));
  const pic=h('img',{src:s.url,alt:'Your photo, clean copy'});
  const proof=h('section',{className:'ph-proof'},h('div',{className:'ph-count'},h('div',{},h('b',{textContent:s.F.length}),h('span',{textContent:'hidden in your photo'})),icon2(),h('div',{},h('b',{textContent:s.left.length}),h('span',{textContent:'left in the clean copy'}))),
    h('p',{textContent:(clean0?'The clean copy was opened and read again to check this. ':'Some data is still in the copy. Do not rely on it. ')+s.how+' It went from '+size(s.was)+' to '+size(s.out.size)+'.'}));
  out.replaceChildren(h('div',{className:'ph-two'},h('div',{className:'ph-say'},h('h2',{textContent:t}),h('p',{className:'dim',textContent:why})),
    h('div',{className:'ph-left'},h('div',{className:'ph-pic'},pic),h('p',{className:'ph-name'},h('span',{textContent:s.f.name}),h('span',{textContent:s.w+' × '+s.h})),
      h('div',{className:'k-bar'},btn('Save clean copy',()=>{save(s.out,s.name);toast('Saved as '+s.name)},'pri'),share||null,ok.length>1?btn('Save all '+ok.length+' as a zip',async()=>save(await zip(shots.filter(x=>x.out)),'clean-photos.zip')):null,rm,shots.length>1?btn('Remove all',()=>{for(const x of shots)if(x.url)URL.revokeObjectURL(x.url);shots=[];at=null;draw()}):null),
      h('p',{className:'dim ph-small',textContent:'Faces, signs and anything else you can see in the picture stay in it. The new file name leaves out the old one.'})),
    h('div',{className:'ph-right'},
      s.gps&&h('section',{className:'ph-place'},world(...s.gps),h('div',{},h('b',{textContent:s.gps.map((n,i)=>Math.abs(n).toFixed(5)+'° '+'NSEW'[i*2+(n<0?1:0)]).join('  ')}),btn('See it on the map',()=>tpMap.at(s.gps[1],s.gps[0],'Photo taken here')))),
      s.F.length?proof:h('p',{className:'dim',textContent:s.how}),s.F.length?facts(f=>s.left.some(x=>x.k===f.k)?'Still there':'Gone'):null)));
}
const icon2=()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 60 12');s.setAttribute('aria-hidden','true');for(let i=0;i<5;i++)dot(s,4+i*11,6);dot(s,41,0.8+1);dot(s,41,10.2);return s};
const dot=(s,x,y)=>{const c=document.createElementNS('http://www.w3.org/2000/svg','circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',1.8);s.append(c)};
}

/* ================= encode and hash ================= */
{
let bytes=new U8,mode1='conv',tick=0;
const hx=u=>Array.from(u,b=>b.toString(16).padStart(2,'0'));
const oops=m=>{throw Object.assign(Error(m),{say:m})};
const asText=u=>{try{return strict.decode(u)}catch{return null}};
const NAMED={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const entity=e=>{const d=new DOMParser().parseFromString(e,'text/html').body?.textContent;return d||e};
/* every format has to(bytes) for showing and from(text) for reading */
const FMT={
  text:{n:'Text',to:asText,from:s=>enc.encode(s)},
  b64:{n:'Base64',to:u=>b64(u),from:s=>{s=s.replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/').replace(/=+$/,'');const x=s.match(/[^A-Za-z0-9+/]/);if(x)oops('“'+x[0]+'” is not used in Base64.');if(s.length%4===1)oops('One character is missing or extra.');return un64(s+'='.repeat((4-s.length%4)%4))}},
  hex:{n:'Hex',to:u=>hx(u).join(' '),from:s=>{s=s.replace(/0x|\\x/gi,'').replace(/[\s:,;-]/g,'');const x=s.match(/[^0-9a-f]/i);if(x)oops('“'+x[0]+'” is not used in hex. Use 0 to 9 and a to f.');if(s.length%2)oops('Hex comes in pairs. One character is missing or extra.');return U8.from(s.match(/../g)||[],c=>parseInt(c,16))}},
  url:{n:'URL encoding',to:u=>{let r='';for(const b of u){const c=String.fromCharCode(b);r+=/[A-Za-z0-9\-_.!~*'()]/.test(c)?c:'%'+b.toString(16).toUpperCase().padStart(2,'0')}return r},from:s=>{const x=s.match(/%(?![0-9a-f]{2})/i);if(x)oops('A % must be followed by two hex characters.');const l=[];let i=0;for(const m of s.matchAll(/(?:%[0-9a-f]{2})+/gi)){l.push(enc.encode(s.slice(i,m.index)),U8.from(m[0].slice(1).split('%'),c=>parseInt(c,16)));i=m.index+m[0].length}l.push(enc.encode(s.slice(i)));return cat(l)}},
  ent:{n:'HTML entities',to:u=>{const s=asText(u);return s==null?null:s.replace(/[&<>"']|[^\x00-\x7f]/gu,c=>NAMED[c]||'&#'+c.codePointAt(0)+';')},from:s=>enc.encode(s.replace(/&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/gi,entity))},
  bin:{n:'Binary',to:u=>Array.from(u,b=>b.toString(2).padStart(8,'0')).join(' '),from:s=>{s=s.replace(/[\s,]/g,'');const x=s.match(/[^01]/);if(x)oops('“'+x[0]+'” is not used in binary. Use 0 and 1.');if(s.length%8)oops('Binary comes in groups of 8. The last group has '+s.length%8+'.');return U8.from(s.match(/.{8}/g)||[],c=>parseInt(c,2))}},
};
const readable=u=>{const s=u.length?asText(u):null;return s!=null&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\ufffd]/.test(s)?s:null};
/* what is this? strict on purpose: only says yes when the decoded result is readable text */
function guess(s){
  s=s.trim();const t=(f)=>{try{const r=readable(FMT[f].from(s));return r!=null&&r!==s?{f,r}:null}catch{return null}};
  if(/^[01\s]+$/.test(s)&&s.replace(/\s/g,'').length>=8){const r=t('bin');if(r)return r}
  if(/^(?:(?:0x|\\x)?[0-9a-f]{2}[\s:,-]*){3,}$/i.test(s)){const r=t('hex');if(r)return r}
  if(/%[0-9a-f]{2}/i.test(s)){const r=t('url');if(r)return r}
  if(/&(#\d+|#x[0-9a-f]+|[a-z]\w*);/i.test(s)){const r=t('ent');if(r)return r}
  const q=s.replace(/\s/g,'');if(q.length>=8&&/^[A-Za-z0-9+/_-]+=*$/.test(q)&&(q.length%4===0||!/=/.test(q))&&(/[=0-9A-Z+/_]/.test(q.slice(1)))&&!/^\w+[-_]\w+$/.test(q)){const r=t('b64');if(r)return r}
  return null;
}
const HASHLEN={32:'MD5',40:'SHA-1',64:'SHA-256',96:'SHA-384',128:'SHA-512'};

const box={},cpy=(get,s='Copy')=>btn(s,()=>{const v=get();if(!v)return toast('Nothing to copy yet');navigator.clipboard.writeText(v).then(()=>toast('Copied'),()=>toast('Select the text to copy it'))});
const plate=(id,big)=>{
  const a=h('textarea',{ariaLabel:FMT[id].n,spellcheck:false,autocapitalize:'off',autocomplete:'off',placeholder:big?'Type or paste anything, encoded or not':'Paste '+FMT[id].n+' to decode it',oninput:()=>typed(id)}),e=h('p',{className:'en-err'});e.setAttribute('role','status');
  const p=h('section',{className:'en-plate '+(big?'big':'')},h('div',{className:'en-head'},h('h2',{textContent:FMT[id].n}),big?null:cpy(()=>a.value)),a,e);box[id]={a,e,p};return p;
};
const top=plate('text',true),count=h('span',{className:'dim'}),find=h('div',{className:'en-find'});find.setAttribute('aria-live','polite');
box.text.p.firstChild.append(count,h('div',{className:'k-bar'},btn('Paste',async()=>{try{setText(await navigator.clipboard.readText())}catch{box.text.a.focus();toast('Press and hold in the box to paste')}}),cpy(()=>box.text.a.value),btn('Clear',()=>{setText('');box.text.a.focus()})));
const bits=h('canvas',{className:'en-bits'});bits.setAttribute('role','img');bits.ariaLabel='The bits of your text as dots';
const bitCap=h('p',{className:'dim'});
const conv=h('div',{className:'en-conv'},h('div',{className:'fi-try'},h('span',{textContent:'Try'}),...[['Base64','VGhlIG1hcCBpcyBpbiB0aGUgYmx1ZSBib3g='],['Hex','4d 65 65 74 20 61 74 20 6e 6f 6f 6e'],['A messy link','https%3A%2F%2Fexample.com%2F%3Fq%3Dcaf%C3%A9%26page%3D2'],['Two layers','U0dWc2JHOGdabkp2YlNCMGQyOGdiR0Y1WlhKeklHUnZkMjQ9']].map(([n,s])=>btn(n,()=>setText(s),'chip'))),
  h('div',{className:'en-bitbox'},bits,bitCap),h('div',{className:'en-grid'},['b64','hex','url','ent','bin'].map(f=>plate(f))),h('p',{className:'dim en-foot',textContent:'Every box works both ways: change one and the others follow. Encoding is not encryption. Anyone can turn it back.'}));

function dots(c,u,cols,rows,cell,diff){
  const r=Math.min(2,devicePixelRatio),x=c.getContext('2d');c.width=cols*cell*r;c.height=rows*cell*r;c.style.width=cols*cell+'px';c.style.height=rows*cell+'px';x.scale(r,r);
  for(let i=0;i<cols*rows;i++){const k=c.byCol?((i%cols)*8+(i/cols|0)):i,on=k>>3<u.length&&u[k>>3]>>(7-(k&7))&1,off=k>>3>=u.length,a=(i%cols+.5)*cell,b=((i/cols|0)+.5)*cell;if(off)continue;
    x.fillStyle=on?'#f3f3f0':'#3a3a40';x.beginPath();x.arc(a,b,cell*(on?.38:.2),0,7);x.fill();if(diff&&(u[k>>3]^diff[k>>3])>>(7-(k&7))&1){x.strokeStyle='#fff';x.lineWidth=1.5;x.beginPath();x.arc(a,b,cell*.62,0,7);x.stroke()}}
}
function drawBits(){
  if(cur!=='encode')return;const w=bits.parentNode.clientWidth;if(!w)return;const cell=w<500?9:11,max=Math.floor(w/cell),n=Math.min(max,bytes.length);bits.byCol=true;bits.hidden=!n;if(n)dots(bits,bytes,n,8,cell);
  bitCap.textContent=!bytes.length?'Your text appears here as dots, the way a computer stores it.':(bytes.length>n?'The first '+n+' of '+plural(bytes.length,'byte')+'. ':'')+'Each column is one byte. A bright dot is a 1.';
}
new ResizeObserver(drawBits).observe(conv);V.encode.show=drawBits;

const BIG=2e5;
function show(except){
  for(const f in box){
    if(f===except)continue;const b=box[f];b.e.textContent='';b.p.classList.remove('bad');
    if(f!=='text'&&bytes.length>BIG){b.a.value='';b.e.textContent='Too long to show live. Keep it under 200 KB.';continue}
    const v=FMT[f].to(bytes);b.a.value=v??'';if(v==null)b.e.textContent=f==='text'?'These bytes are not readable text. The other boxes still work.':'Only readable text can be shown this way.';
  }
  const t=asText(bytes);count.textContent=!bytes.length?'':t==null?plural(bytes.length,'byte'):plural([...t].length,'character')+(bytes.length>t.length?', '+plural(bytes.length,'byte'):'');
  drawBits();look();if(mode1==='hash')hashes();
}
function typed(f){
  const b=box[f];try{bytes=FMT[f].from(b.a.value);b.e.textContent='';b.p.classList.remove('bad');src=null;show(f)}
  catch(e){b.e.textContent=e.say||'This cannot be read as '+FMT[f].n+'.';b.p.classList.add('bad');for(const k in box){const o=box[k];if(k!==f&&o.p.classList.contains('bad')){o.a.value=FMT[k].to(bytes)??'';o.e.textContent='';o.p.classList.remove('bad')}}}
}
const setText=s=>{box.text.a.value=s;typed('text')};
function look(){
  const s=box.text.a.value,q=s.trim(),l=[];if(mode1!=='conv'||q.length>BIG||!q)return find.replaceChildren();
  let v=q,g;while(l.length<8&&(g=guess(v))){l.push(FMT[g.f].n);v=g.r}
  if(l.length)return find.replaceChildren(h('div',{},h('strong',{textContent:'This looks like '+l.map((n,i)=>n===l[i-1]?n+' again':n).join(', then ')}),h('p',{textContent:v.length>300?v.slice(0,300)+'…':v})),btn('Decode it',()=>setText(v),'pri'));
  const n=/^[0-9a-f]+$/i.test(q)&&HASHLEN[q.length];
  find.replaceChildren(...(n?[h('div',{},h('strong',{textContent:'This looks like a hash, probably '+n}),h('p',{textContent:'A hash cannot be turned back into what made it, but you can check a file or text against it.'})),btn('Check against it',()=>{want.value=q;setText('');set('hash')})]:[]));
}

/* ---------- hashes ---------- */
const MK=Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*2**32)|0),MS=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];
async function md5(u,live){
  const n=u.length,end=new U8(((n%64)<56?64:128));end.set(u.subarray(n-n%64));end[n%64]=128;const dv=new DataView(end.buffer);dv.setUint32(end.length-8,n*8%2**32,true);dv.setUint32(end.length-4,n/2**29|0,true);
  const S=new Int32Array([0x67452301,0xefcdab89,0x98badcfe,0x10325476]),W=new Int32Array(16);
  const run=(p,to)=>{for(let o=0;o<to;o+=64){for(let i=0,k=o;i<16;i++,k+=4)W[i]=p[k]|p[k+1]<<8|p[k+2]<<16|p[k+3]<<24;let a=S[0],b=S[1],c=S[2],d=S[3];for(let i=0;i<64;i++){let f,g;if(i<16){f=b&c|~b&d;g=i}else if(i<32){f=d&b|~d&c;g=(5*i+1)&15}else if(i<48){f=b^c^d;g=(3*i+5)&15}else{f=c^(b|~d);g=7*i&15}f=f+a+MK[i]+W[g]|0;a=d;d=c;c=b;const s=MS[(i>>4)*4+(i&3)];b=b+(f<<s|f>>>32-s)|0}S[0]=S[0]+a|0;S[1]=S[1]+b|0;S[2]=S[2]+c|0;S[3]=S[3]+d|0}};
  const full=n-n%64;for(let o=0;o<full;o+=4194304){run(u.subarray(o,Math.min(full,o+4194304)),Math.min(4194304,full-o));if(full>4194304){await new Promise(r=>setTimeout(r));if(!live())throw Error('old')}}
  run(end,end.length);return new U8(S.buffer);
}
const ALG=[['SHA-256','The usual choice for checking downloads'],['SHA-512','Longer, just as safe'],['SHA-384','A shorter SHA-512'],['SHA-1','Old. Can be faked, so only use it to compare'],['MD5','Very old. Can be faked, so only use it to compare']];
let src=null,files=[],got=null;   // src: the file being shown, or null for the text above
const want=h('input',{type:'text',ariaLabel:'Hash to compare with',placeholder:'Paste the hash you were given',autocomplete:'off',autocapitalize:'off',spellcheck:false,oninput:()=>compare()});
const fp=pickFiles('',true,l=>addFiles(l)),fz=h('button',{type:'button',className:'en-file',onclick:()=>fp.click()},h('b',{textContent:'Choose files'}),h('span',{textContent:matchMedia('(pointer:coarse)').matches?'They stay on this device':'or drop them here. They stay on this device.'}));
const fl=h('div',{className:'en-files'}),same=h('div',{className:'en-same'}),res=h('div',{className:'en-res'});same.setAttribute('aria-live','polite');
const hash=h('div',{className:'en-hash',hidden:true},h('div',{className:'en-in'},fz,fp),fl,h('section',{className:'en-cmp'},h('label',{},'Is it the right file? Compare with a hash you were given',want),same),res);
const addFiles=async l=>{set('hash');for(const f of l)files.push({f});src=files[files.length-l.length];hashes()};
const hashAll=async(u,live)=>{const o={};for(const[a]of ALG)o[a]=a==='MD5'?await md5(u,live):new U8(await crypto.subtle.digest(a,u));return o};
async function hashes(){
  const me=++tick,live=()=>me===tick;got=null;chips();
  const all=files.filter(x=>!x.h&&!x.bad);
  if(src&&all.includes(src)){all.splice(all.indexOf(src),1);all.unshift(src)}
  try{
    if(!src){const u=bytes,h1=await hashAll(u,live);if(!live())return;got=h1;result(u.length?'your text':'empty text (nothing typed yet)',u.length)}
    if(all.length){toolBusy('encode',1);if(src&&!src.h){res.replaceChildren(kit.wait('Reading '+src.f.name));same.replaceChildren()}}
    for(const x of all){
      try{if(x.f.size>1e9)oops('This file is over 1 GB, too large to hash in a browser.');x.h=await hashAll(new U8(await x.f.arrayBuffer()),live)}
      catch(e){if(e.message==='old')return;x.bad=e.say||'This file could not be read. It may be too large for this device, or it is a folder.'}
      if(!live())return;if(src===x)paintSrc();else compare();chips();
    }
    if(src&&!all.includes(src))paintSrc();
  }catch(e){if(e.message!=='old')res.replaceChildren(kit.note('The hashes could not be worked out in this browser.','bad'))}
  finally{if(live())toolBusy('encode',0)}
}
function paintSrc(){if(src.bad){got=null;same.replaceChildren();res.replaceChildren(kit.note(src.f.name+': '+src.bad,'bad'))}else{got=src.h;result(src.f.name,src.f.size)}}
function chips(){
  fl.replaceChildren(...(files.length?[...files.map(x=>{const b=btn(x.f.name,()=>{src=x;hashes()},'chip'+(src===x?' on':''));b.setAttribute('aria-pressed',src===x);return b}),bytes.length?(()=>{const b=btn('Your text',()=>{src=null;hashes()},'chip'+(src?'':' on'));b.setAttribute('aria-pressed',!src);return b})():null,btn('Remove files',()=>{files=[];src=null;hashes()},'chip')].filter(Boolean):[]));
}
function result(name,n){
  const c=h('canvas');c.setAttribute('role','img');c.ariaLabel='SHA-256 drawn as 256 dots';dots(c,got['SHA-256'],16,16,narrow()?12:15);
  res.replaceChildren(h('div',{className:'en-print'},c,h('div',{},h('h2',{textContent:'Fingerprint of '+name}),h('p',{className:'dim',textContent:size(n)+'. Change a single letter and about half of these dots flip.'}))),
    h('dl',{className:'en-list'},ALG.map(([a,why])=>{const v=hx(got[a]).join('');return h('div',{},h('dt',{},h('strong',{textContent:a}),h('span',{textContent:why})),h('dd',{textContent:v}),cpy(()=>v))})),
    h('div',{className:'k-bar'},cpy(()=>ALG.map(([a])=>a+'  '+hx(got[a]).join('')).join('\n'),'Copy all')));
  compare();
}
function compare(){
  let s=want.value.trim(),u=null;if(!s)return same.replaceChildren(h('p',{className:'dim',textContent:'Works with MD5, SHA-1, SHA-256, SHA-384 and SHA-512. The kind is worked out from its length.'}));
  const sri=s.match(/^sha(256|384|512)-([A-Za-z0-9+/]+=*)$/);
  try{if(sri)u=un64(sri[2]);else{const m=s.match(/(?:^|[^0-9a-f])([0-9a-f]{128}|[0-9a-f]{96}|[0-9a-f]{64}|[0-9a-f]{40}|[0-9a-f]{32})(?![0-9a-f])/i)||s.replace(/[\s:]/g,'').match(/^()([0-9a-f]+)$/i)?.slice(1);if(m)u=FMT.hex.from(m[1])}}catch{}
  const a=u&&HASHLEN[u.length*2];
  if(!a)return same.replaceChildren(h('p',{textContent:'That is not a full hash. Check that you copied all of it.'}));
  if(!got)return same.replaceChildren();
  const eq=x=>x.every((b,i)=>b===u[i]),me=src?src.f.name:bytes.length?'your text':'empty text',ok=eq(got[a]),other=!ok&&files.find(x=>x!==src&&x.h&&eq(x.h[a]));
  if(!src&&!bytes.length&&!ok&&!other)return same.replaceChildren(h('p',{textContent:'That is a '+a+' hash. Now choose the file, or type the text above, to check against it.'}));
  let n=0;got[a].forEach((b,i)=>{for(let x=b^u[i];x;x&=x-1)n++});
  const pic=(x,s,d)=>{const c=h('canvas');dots(c,x,Math.min(32,x.length),x.length*8/Math.min(32,x.length),narrow()?(x.length>=32?9:9):9,d);return h('figure',{},c,h('figcaption',{textContent:s}))};
  same.replaceChildren(h('div',{className:'en-verdict '+(ok||other?'yes':'no')},h('b',{textContent:ok||other?'Match':'No match'}),h('p',{textContent:ok?'This is the '+a+' of '+me+'. '+(/^(MD5|SHA-1)$/.test(a)?'It is intact, but '+a+' can be faked on purpose, so ask for a SHA-256 if safety matters.':'It is exactly the same, byte for byte.'):other?'It does not fit '+me+', but it is the '+a+' of '+other.f.name+'.':'This is not the '+a+' of '+me+'. '+n+' of '+u.length*8+' dots differ. '+(src?'The file may be damaged, changed or a different version.':'Even one extra space or line break changes a hash.')})),
    ...(ok||other?[]:[h('div',{className:'en-diff'},pic(got[a],'What you have'),pic(u,'What you were given, with the differences circled',got[a]))]));
}

/* ---------- the page ---------- */
const tabs=h('div',{className:'en-tabs'}),set=m=>{mode1=m;for(const b of tabs.children){const on=b.dataset.k===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}conv.hidden=m!=='conv';hash.hidden=m!=='hash';look();if(m==='hash')hashes();else{tick++;toolBusy('encode',0);drawBits()}};
for(const[k,s]of[['conv','Convert'],['hash','Hash and check']]){const b=btn(s,()=>set(k));b.dataset.k=k;tabs.append(b)}
V.encode.el.firstChild.append(tabs,top,find,conv,hash);takeFiles('encode',fz,l=>addFiles(l));
show();set('conv');
}
