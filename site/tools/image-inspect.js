/* Local image evidence inspection: dimensions and SHA-256, no face identification. */
{
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const size=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
tool({id:'image-inspect',name:'Image evidence',group:'Workspace',about:'Inspect image dimensions, file properties and a local SHA-256 hash. No facial identification or remote upload.',form:false,icon:'M4 4h16v16H4zM4 15l5-5 4 4 3-3 4 4M15 8h.01',build(){
 const f=h('input',{type:'file',accept:'image/*',ariaLabel:'Choose image'}),out=h('div',{className:'tool-out'});
 const run=btn('Inspect image',async()=>{
  const file=f.files?.[0];if(!file)return toast('Choose an image first');if(!file.type.startsWith('image/'))return toast('Choose an image file');
  run.disabled=true;out.replaceChildren(kit.wait('Reading image locally…'));let url;
  try{
   url=URL.createObjectURL(file);const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
   const digest=hex(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
   const record={name:file.name,type:file.type,size:file.size,width:img.naturalWidth,height:img.naturalHeight,sha256:digest,created:new Date().toISOString()};
   const details=kit.kv([['Filename',file.name],['Format',file.type],['File size',size(file.size)],['Dimensions',`${img.naturalWidth} × ${img.naturalHeight}`],['SHA-256',h('code',{textContent:digest})]]);
   const download=btn('Download image record',()=>save(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}),'image-evidence.json'));
   out.replaceChildren(kit.card('Image properties',details,kit.note('Analysis was performed locally. Metadata not exposed by the browser is not inferred. This tool does not identify people in images.'),kit.bar(copy(digest),download)));
  }catch{out.replaceChildren(kit.note('The image could not be inspected.','bad'))}finally{if(url)URL.revokeObjectURL(url);run.disabled=false}
 },'pri');
 return h('div',{},f,run,out,kit.note('Preserve the original image separately. Resizing, screenshotting or re-saving can change its hash.'));
}});
}
