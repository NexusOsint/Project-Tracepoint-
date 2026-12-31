/* Local evidence hashing. File contents never leave this browser. */
{
const fmt=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
tool({id:'evidence',name:'Evidence verifier',group:'Workspace',about:'Inspect a file locally and calculate its SHA-256 hash. File contents are not uploaded or saved.',form:false,icon:'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',build(){
 const file=h('input',{type:'file',ariaLabel:'Choose evidence file'}),out=h('div',{className:'tool-out'});
 const hash=btn('Calculate SHA-256',async()=>{
  const f=file.files?.[0];if(!f)return toast('Choose a file first');if(!crypto?.subtle)return toast('Secure hashing is not available in this browser');
  hash.disabled=true;out.replaceChildren(kit.wait('Calculating SHA-256 locally…'));
  try{
   const digest=hex(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()));
   const record={name:f.name,type:f.type,size:f.size,lastModified:f.lastModified,sha256:digest,created:new Date().toISOString()};
   const details=kit.kv([['Name',f.name],['Type',f.type||'Unknown'],['Size',fmt(f.size)],['Last modified',new Date(f.lastModified).toLocaleString()],['SHA-256',h('code',{textContent:digest})]]);
   const download=btn('Download hash record',()=>save(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}),'evidence-hash.json'));
   out.replaceChildren(kit.card('File details',details,kit.note('The file was read in this browser only. Its contents were not sent to TRACEPOINT or a remote service.'),kit.bar(copy(digest),download)));
  }catch{out.replaceChildren(kit.note('The file could not be read or hashed.','bad'))}finally{hash.disabled=false}
 },'pri');
 return h('div',{},file,hash,out,kit.note('A hash helps check whether a later copy is identical; it does not establish where a file came from or prove authenticity.'));
}});
}
