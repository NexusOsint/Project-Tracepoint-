/* Public-facing person and professional connection discovery.
   Searches public web indexes; it does not query private-person databases or leaked data. */
{
const safeLabel=s=>String(s||'').trim().replace(/\s+/g,' ').slice(0,100);
const enc=s=>encodeURIComponent(s);
const publicQuery=(name,context,kind)=>{
  const base=`"${name}" ${context}`.trim();
  const queries={
    web:base,
    news:`${base} (news OR interview OR announcement)`,
    official:`${base} (site:.gov OR site:.edu OR site:org)`,
    work:`${base} (professional biography OR staff profile OR board OR leadership)`,
    research:`${base} (publication OR paper OR conference OR research)`
  };
  return queries[kind];
};
const sources=[
  ['General web','https://www.google.com/search?q='],
  ['Bing','https://www.bing.com/search?q='],
  ['Google News','https://news.google.com/search?q='],
  ['Google Scholar','https://scholar.google.com/scholar?q=']
];
const searchLink=(label,url,q)=>kit.link(label,url+enc(q));
const validEvidence=u=>{try{const x=new URL(u);return x.protocol==='https:'&&x.hostname.includes('.')}catch{return false}};
let subject='',context='',related='',relation='publicly affiliated with',evidence='';
tool({
  id:'publicconnections',name:'Public connections',group:'OSINT',
  about:'Find public professional mentions and document source-backed connections between public-facing people and organizations.',
  ask:'Public-facing name, e.g. a public official or researcher',examples:['Ada Lovelace, mathematician','Tim Berners-Lee, computer scientist'],button:'Find public sources',wide:true,form:false,rules:'people',icon:'M5 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 20c0-4 3-6 6-6s6 2 6 6M14 8h4M18 5h4v6h-4z',
  build(){
    const wrap=h('section',{className:'k-card'});
    const sub=h('input',{placeholder:'Public-facing person or professional name',ariaLabel:'Public-facing person or professional name',autocomplete:'off'});
    const ctx=h('input',{placeholder:'Role, organization, or topic (recommended)',ariaLabel:'Role, organization, or topic',autocomplete:'off'});
    const other=h('input',{placeholder:'Connected public organization or work',ariaLabel:'Connected public organization or work',autocomplete:'off'});
    const rel=h('select',{ariaLabel:'Relationship',className:'input'});
    for(const s of ['publicly affiliated with','works for / leads','published with','appointed to','publicly partnered with','mentioned by'])rel.add(new Option(s,s));
    const url=h('input',{placeholder:'HTTPS source URL documenting the connection',ariaLabel:'HTTPS source URL documenting the connection',autocomplete:'url'});
    const status=h('p',{className:'dim',textContent:'Only add a connection when the source clearly supports it. Do not enter private contact details, home addresses, family details, or sensitive personal information.'});
    const find=btn('Search public sources',()=>{
      subject=safeLabel(sub.value);context=safeLabel(ctx.value);
      const no=tpRules.check(subject+', '+context,'people');if(no){status.replaceChildren(tpRules.card(no,1));return}
      if(subject.length<2){toast('Enter a public-facing name first.');return}
      if(!context){toast('Add a public role, organization, or topic to narrow the search.');return}
      const q=`"${subject}" ${context}`;
      const links=[
        searchLink('Web mentions','https://www.google.com/search?q=',q),
        searchLink('News coverage','https://news.google.com/search?q=',q),
        searchLink('Official / educational sources','https://www.google.com/search?q=',`${q} (site:.gov OR site:.edu OR site:org)`),
        searchLink('Professional biographies','https://www.google.com/search?q=',`${q} (biography OR staff profile OR leadership)`),
        searchLink('Publications','https://scholar.google.com/scholar?q=',q)
      ];
      status.replaceChildren(h('strong',{textContent:'Search links prepared'}),h('p',{textContent:'These open public search indexes. Review each result yourself; a name match alone does not prove identity or a relationship.'}),kit.bar(...links));
    });
    const addEdge=btn('Add documented connection to Trace Graph',()=>{
      const a=safeLabel(sub.value),b=safeLabel(other.value),r=rel.value,u=url.value.trim(),c=safeLabel(ctx.value);
      const no=tpRules.check([a,b,c].join(', '),'people');if(no){status.replaceChildren(tpRules.card(no,1));return}
      if(a.length<2||!c){toast('Enter a public-facing name and role or topic first.');return}
      if(b.length<2){toast('Enter the connected public organization or work.');return}
      if(!validEvidence(u)){toast('Add an HTTPS source URL that documents this connection.');return}
      const root=add('person',a,null,'public-facing subject',{context:c,scope:'public professional information'});
      if(!root){toast('Could not create a graph node.');return}
      const child=add('company',b,root,r,{source:u,context:c,verifiedByUser:true});
      if(child){toast('Connection added. Open Trace Graph to review it.');}
      else toast('Could not add that connection.');
    });
    wrap.append(h('h2',{textContent:'Document a public connection'}),sub,ctx,find,h('div',{className:'k-divider'}),other,rel,url,addEdge,status,
      kit.note('Scope: public roles, organizations, published work, official biographies, and documented partnerships. This does not identify private individuals or collect home addresses, personal phone numbers, private emails, family links, or sensitive traits.'));
    return wrap;
  },
  async run(v,{paint}){
    const raw=String(v||'').trim();
    const parts=raw.split(',').map(safeLabel).filter(Boolean);
    const name=parts[0]||'';const ctx=parts.slice(1).join(', ');
    if(name.length<2)throw Error('Enter a public-facing name.');
    if(!ctx)throw Error('Add a public role, organization, or topic after a comma to narrow the search.');
    const q=`"${name}" ${ctx}`;
    paint(
      kit.note('Search links only — no identity match is asserted. Review sources and confirm that each result refers to the same public-facing person.'),
      kit.card('Public-source discovery',kit.list([
        h('div',{className:'item'},searchLink('Web mentions','https://www.google.com/search?q=',q)),
        h('div',{className:'item'},searchLink('News coverage','https://news.google.com/search?q=',q)),
        h('div',{className:'item'},searchLink('Official / educational sources','https://www.google.com/search?q=',`${q} (site:.gov OR site:.edu OR site:org)`)),
        h('div',{className:'item'},searchLink('Professional biographies','https://www.google.com/search?q=',`${q} (biography OR staff profile OR leadership)`)),
        h('div',{className:'item'},searchLink('Publications','https://scholar.google.com/scholar?q=',q))
      ])),
      kit.note('To create a graph edge, use the “Document a public connection” panel above and provide an HTTPS source that explicitly supports the relationship.')
    );
    return 'Prepared public-source searches for '+name;
  }
});
}
