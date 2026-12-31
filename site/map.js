/* Tracepoint camera map. Loads after app.js and more.js and replaces what is inside V.cams.
   Movement tools compare pixels inside one feed. They do not recognise faces, read plates,
   or link anything seen in one camera to another. */
'use strict';
(()=>{
const PRE=window.TP_PREVIEW||null;                 // set only by the standalone preview page
const BASE=PRE?'':'/';
const calm=()=>mode==='performance'||matchMedia('(prefers-reduced-motion:reduce)').matches;
const el=V.cams.el,add=(p,...k)=>{p.append(...k.flat().filter(Boolean));return p};
const div=(c,...k)=>h('div',{className:c},...k);
const icon=(d,s)=>{const b=h('button',{type:'button',className:'mi',ariaLabel:s,title:s}),v=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(v.namespaceURI,'path');v.setAttribute('viewBox','0 0 24 24');v.setAttribute('aria-hidden','true');p.setAttribute('d',d);v.append(p);b.append(v);return b};

/* ---------- cameras ---------- */
const DEG={north:0,'north east':45,east:90,'south east':135,south:180,'south west':225,west:270,'north west':315};
const NAMES=['North','Northeast','East','Southeast','South','Southwest','West','Northwest'];
const compass=d=>NAMES[Math.round(d/45)%8];
/* A heading is used only when the operator's view label opens with a compass word. Labels such as
   "towards Peckham", "West Hill" or "E/B" describe a place or the traffic, so they stay unknown. */
function heading(view){
  const s=String(view||'').replace(/\\/g,'').trim().replace(/^(IRID\s*-?\s*)/i,'').replace(/^(zoom|facing|fixed|looking)\b[\s:-]*/i,'').replace(/^[A-Z]\d+\s*-\s*/,'');
  const ab=s.match(/^(NE|NW|SE|SW)\s*-/);if(ab)return{NE:45,SE:135,SW:225,NW:315}[ab[1]];
  const m=s.match(/^(n|s|north|south)\s*[/ -]?\s*(east|west)\b(.*)$/i)||s.match(/^(north|south|east|west)\b(.*)$/i);
  if(!m)return null;
  const rest=m.at(-1);
  if(!/^\s*($|facing\b|[-(/,:]|zoom\b|to\b|towards\b|twds\b|along\b|on\b|view\b|of\b|from\b|at\b)/i.test(rest))return null;
  const w=m.length===4?({n:'north',s:'south'}[m[1].toLowerCase()]||m[1].toLowerCase())+' '+m[2].toLowerCase():m[1].toLowerCase();
  return DEG[w]??null;
}
let cams=[],byId=new Map(),failed=[],pending=0,loaded=false;
const okPos=c=>isFinite(c.lo)&&isFinite(c.la)&&(c.lo||c.la)&&Math.abs(c.la)<=90;
const S3='https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/';   // its clips come through /api/clip so the movement tools may read them
const fromTfl=c=>({id:'tfl-'+c.id,name:c.name,lo:c.lo,la:c.la,op:'Transport for London',place:'London',view:c.view,dir:heading(c.view),kind:'view',clip:'/api/clip?id='+c.id,img:S3+c.id+'.jpg',every:120});
const LIVE={
  'Transport for London':async()=>(await getJSON('https://api.tfl.gov.uk/Place/Type/JamCam')).map(c=>{const p=k=>c.additionalProperties.find(x=>x.key===k)?.value;return p('available')==='false'?null:fromTfl({id:c.id.replace('JamCams_',''),name:c.commonName,lo:c.lon,la:c.lat,view:p('view')})}),
  /* The feed has no direction, but a third of the pictures are captioned "Facing North" and so on.
     nyc-dir.json holds those captions as read from the pictures. */
  'New York City DOT':async()=>{const[l,d]=await Promise.all([getJSON('/api/cams?src=nyc'),getJSON(BASE+'data/nyc-dir.json').catch(()=>({facing:{}}))]);return l.filter(c=>String(c.isOnline)==='true').map(c=>({id:'nyc-'+c.id,name:c.name,lo:+c.longitude,la:+c.latitude,place:'New York City',dir:d.facing[c.id]??null,kind:'caption',checked:d.checked,img:c.imageUrl,every:5}))},
  'Fintraffic':async()=>(await getJSON('https://tie.digitraffic.fi/api/weathercam/v1/stations')).features.flatMap(f=>f.properties.presets.filter(p=>p.inCollection).map((p,i,a)=>({id:'fi-'+p.id,name:f.properties.name.replace(/_/g,' ')+(a.length>1?`, view ${i+1}`:''),lo:f.geometry.coordinates[0],la:f.geometry.coordinates[1],place:'Finland',img:`https://weathercam.digitraffic.fi/${p.id}.jpg`,every:600}))),
  'Singapore LTA':async()=>(await getJSON('https://api.data.gov.sg/v1/transport/traffic-images')).items[0].cameras.map(c=>({id:'sg-'+c.camera_id,name:'Singapore camera '+c.camera_id,lo:c.location.longitude,la:c.location.latitude,place:'Singapore',img:c.image,every:0}))
};
/* Compact files made from the project's camera lists: one row per view. */
const listed=(file,community)=>async()=>{
  const d=await getJSON(BASE+'data/'+file);
  return d.rows.map(r=>({id:r[0],name:r[1],lo:r[2],la:r[3],dir:r[4],kind:r[4]==null?null:r[10]?'view':'listed',travel:r[5],[r[6]?'hls':'img']:r[7],...(r[11]?{hls:r[11]}:{}),op:d.ops[r[8]],place:d.regions[r[9]],view:r[10]||undefined,every:r[6]?0:60,unchecked:community,checked:d.checked}));
};
const LISTS={'US state list':listed('cams-us.json',true),'official lists':listed('cams-world.json',false),'Caltrans':listed('cams-ca.json',false)};
function take(l,src){
  for(const c of l){
    if(!c||!okPos(c)||byId.has(c.id))continue;
    c.op??=src;c.dir??=null;c.find=(c.name+' '+(c.view||'')+' '+c.place+' '+c.op).toLowerCase();
    byId.set(c.id,c);cams.push(c);
  }
}
const ask1=async(s,f)=>{try{let l;try{l=await f()}catch{await new Promise(r=>setTimeout(r,1500));l=await f()}take(l,s)}catch{failed.push(s)}pending--;push();count()};
const jobs={...(PRE?PRE.sources(fromTfl,listed):LIVE),...LISTS};
async function load(names){pending+=names.length;count();await Promise.all(names.map(s=>ask1(s,jobs[s])));push();count()}
async function loadAll(){
  if(loaded)return;loaded=true;await load(Object.keys(jobs));
  const m=location.hash.match(/^#cam-(.+)$/);if(m)byId.has(m[1])?open(byId.get(m[1]),true):toast('That camera is not on the map right now');
}
const again=()=>{const l=failed;failed=[];load(l)};

/* ---------- style ---------- */
const INK={sea:'#000',far:'#0d0d10',land:'#0f0f11',park:'#141416',edge:'#2b2b30',bld:'#1c1c1f'},SEA=['interpolate',['linear'],['zoom'],3,'#0d0d10',7,'#000'];
const Z=(...a)=>['interpolate',['exponential',1.5],['zoom'],...a];
const lab=(id,o)=>({id,type:'symbol',...o,layout:{'text-font':['Noto Sans Regular'],'text-size':12,'text-max-width':8,...o.layout},paint:{'text-color':'#b4b4ba','text-halo-color':'#000','text-halo-width':1.6,...o.paint}});
const ROADS=[['5',13,'#29292b',[12,.4,15,3,18,16]],['4',11,'#333336',[10,.4,14,3,18,20]],['3',10,'#414145',[9,.4,14,4,18,24]],['2',8,'#56565b',[7,.4,13,3.4,18,28]],['1',5,'#77777d',[5,.4,12,3,18,32]]];
function style(){
  const s={version:8,projection:{type:'globe'},sky:{'atmosphere-blend':0},sources:{world:{type:'geojson',data:{type:'FeatureCollection',features:[]}},dotland:{type:'geojson',data:landDots()}},layers:[{id:'bg',type:'background',paint:{'background-color':INK.far}},{id:'land',type:'fill',source:'world',paint:{'fill-color':['interpolate',['linear'],['zoom'],1,'#151518',6,INK.land]}},{id:'borders',type:'line',source:'world',paint:{'line-color':['interpolate',['linear'],['zoom'],2,'#303035',5,'#55555c'],'line-width':.8,'line-opacity':['interpolate',['linear'],['zoom'],6,1,9,.3]}}]};
  const L=s.layers;
  if(PRE){
    for(const k of['parks','water','roads-main','streets'])s.sources[k]={type:'geojson',data:k==='streets'?{type:'FeatureCollection',features:[]}:'data/'+k+'.json',tolerance:.2};
    s.sources.box={type:'geojson',data:PRE.box};
    L.push({id:'box',type:'fill',source:'box',paint:{'fill-color':INK.land}},{id:'parks',type:'fill',source:'parks',minzoom:9,paint:{'fill-color':INK.park}},{id:'water',type:'fill',source:'water',paint:{'fill-color':INK.sea,'fill-outline-color':INK.edge}});
    for(const[r,z,c,w]of ROADS)L.push({id:'road'+r,type:'line',source:r==='5'?'streets':'roads-main',minzoom:z,filter:['==',['get','r'],+r],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':Z(...w)}});
    for(const[id,src,z]of[['names5','streets',14.5],['names','roads-main',12.5]])L.push(lab(id,{source:src,minzoom:z,layout:{'symbol-placement':'line','text-field':['get','n'],'text-size':['interpolate',['linear'],['zoom'],13,11,18,15]}}));
    s.sources.wn={type:'geojson',data:'data/world-names.json'};
    L.push(lab('countries',{source:'wn',maxzoom:7,filter:['>',['*',['get','a'],['^',4,['zoom']]],420],layout:{'text-field':['get','name'],'text-size':12,'symbol-sort-key':['-',['get','a']]},paint:{'text-color':'#8b8b90'}}));
  }else{
    s.glyphs='https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
    s.sources.omt={type:'vector',url:'https://tiles.openfreemap.org/planet'};
    const v=(id,layer,o)=>({id,source:'omt','source-layer':layer,...o}),cls={1:['motorway','trunk'],2:['primary'],3:['secondary'],4:['tertiary'],5:['minor','service']};
    L.push(v('parks','park',{type:'fill',minzoom:8,paint:{'fill-color':INK.park}}),v('green','landcover',{type:'fill',minzoom:9,filter:['in',['get','class'],['literal',['wood','grass']]],paint:{'fill-color':INK.park}}),v('water','water',{type:'fill',paint:{'fill-color':SEA}}),v('rail','transportation',{type:'line',minzoom:12,filter:['==',['get','class'],'rail'],paint:{'line-color':'#2c2c2f','line-dasharray':[3,2]}}));
    for(const[r,z,c,w]of ROADS)L.push(v('road'+r,'transportation',{type:'line',minzoom:z,filter:['in',['get','class'],['literal',cls[r]]],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':Z(...w)}}));
    L.push(v('buildings','building',{type:'fill-extrusion',minzoom:14,paint:{'fill-extrusion-color':INK.bld,'fill-extrusion-height':['coalesce',['get','render_height'],6],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.8}}));
    const n=['coalesce',['get','name:en'],['get','name']];
    L.push(lab('names',v('names','transportation_name',{minzoom:12.5,layout:{'symbol-placement':'line','text-field':n,'text-size':['interpolate',['linear'],['zoom'],13,11,18,15]}})),
      lab('towns',v('towns','place',{minzoom:6,maxzoom:15,filter:['in',['get','class'],['literal',['city','town','suburb']]],layout:{'text-field':n,'text-size':13}})),
      lab('countries',v('countries','place',{maxzoom:6,filter:['==',['get','class'],'country'],layout:{'text-field':n}})));
  }
  L.push({id:'dotland',type:'circle',source:'dotland',maxzoom:5.5,paint:{'circle-color':'#808087','circle-pitch-alignment':'map','circle-radius':['interpolate',['exponential',2],['zoom'],0,.95,2,3.1,5,20],'circle-opacity':['interpolate',['linear'],['zoom'],2.6,1,4.6,0]}});
  const nm=L.findIndex(l=>l.id==='countries');if(nm>=0)L.push(...L.splice(nm,1));      // country names stay above the dots
  const empty={type:'FeatureCollection',features:[]};
  Object.assign(s.sources,{cams:{type:'geojson',data:empty,cluster:true,clusterRadius:56,clusterMaxZoom:12},sel:{type:'geojson',data:empty},windy:{type:'geojson',data:empty},events:{type:'geojson',data:empty}});
  L.push(
    {id:'cone-sel',type:'fill',source:'sel',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':'#fff','fill-opacity':.26}},{id:'cone-edge',type:'line',source:'sel',filter:['==',['geometry-type'],'Polygon'],paint:{'line-color':'#fff','line-width':1.6}},
    {id:'cone',type:'symbol',source:'cams',minzoom:12,filter:['all',['!',['has','point_count']],['has','dir']],layout:{'icon-image':'cone','icon-rotate':['get','dir'],'icon-rotation-alignment':'map','icon-pitch-alignment':'map','icon-anchor':'bottom','icon-allow-overlap':true,'icon-ignore-placement':true,'icon-size':['interpolate',['linear'],['zoom'],12,.3,15,.62,18,1.15]}},
    {id:'busy',type:'circle',source:'cams',filter:['has','act'],paint:{'circle-radius':['interpolate',['linear'],['get','act'],0,8,12,30],'circle-color':'#fff','circle-opacity':.13,'circle-stroke-color':'#fff','circle-stroke-width':1.2}},
    {id:'groups',type:'circle',source:'cams',filter:['has','point_count'],paint:{'circle-color':'#0a0a0b','circle-opacity':.95,'circle-radius':['step',['get','point_count'],...RING.flatMap(([n,r],i)=>i?[n,r+3]:[r+3])]}},
    {id:'group-ring',type:'symbol',source:'cams',filter:['has','point_count'],layout:{'icon-image':['step',['get','point_count'],...RING.flatMap(([n],i)=>i?[n,'ring'+i]:['ring0'])],'icon-allow-overlap':true,'icon-ignore-placement':true}},
    lab('group-n',{source:'cams',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':13,'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':'#fff','text-halo-width':0}}),
    {id:'dots',type:'circle',source:'cams',filter:['!',['has','point_count']],paint:{'circle-radius':['interpolate',['linear'],['zoom'],2,2.6,11,4,14,6,17,8],'circle-color':['case',['has','dir'],'#fff','#0a0a0b'],'circle-stroke-color':['case',['has','dir'],'#000','#fff'],'circle-stroke-width':['interpolate',['linear'],['zoom'],11,1.4,15,2]}},
    {id:'wdots',type:'symbol',source:'windy',layout:{'icon-image':'diamond','icon-allow-overlap':true,'icon-ignore-placement':true,'icon-size':['interpolate',['linear'],['zoom'],4,.6,12,.85,17,1.1]}},
    {id:'sel-dot',type:'circle',source:'sel',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':15,'circle-color':'#0000','circle-stroke-color':'#fff','circle-stroke-width':2}},
    {id:'events',type:'circle',source:'events',paint:{'circle-radius':['get','size'],'circle-color':['match',['get','k'],'iss','#fff','#ffffff14'],'circle-stroke-color':'#fff','circle-stroke-width':1.3}},
    lab('event-n',{source:'events',filter:['has','label'],layout:{'text-field':['get','label'],'text-anchor':'left','text-offset':[1.1,0]},paint:{'text-color':'#fff'}}));
  return s;
}
/* Pictures for the map, drawn at twice their size so they stay sharp. */
const RING=[[0,13],[10,16],[100,21],[1000,26]];
const art=(w,f)=>{const c=h('canvas',{width:w*2,height:w*2}),x=c.getContext('2d');x.scale(2,2);f(x,w/2);return x.getImageData(0,0,w*2,w*2)};
const conePic=()=>art(160,x=>{
  const A=.42,up=-Math.PI/2,g=x.createRadialGradient(80,160,10,80,160,152);g.addColorStop(0,'rgba(255,255,255,.62)');g.addColorStop(1,'rgba(255,255,255,.1)');
  x.beginPath();x.moveTo(80,160);x.arc(80,160,150,up-A,up+A);x.closePath();x.fillStyle=g;x.fill();
  x.fillStyle='#fff';for(let d=34;d<150;d+=19){const n=Math.max(1,Math.round(d*A*2/19));for(let i=0;i<=n;i++){const a=up-A*.92+A*1.84*i/n;x.beginPath();x.arc(80+Math.cos(a)*d,160+Math.sin(a)*d,3.4-d*.012,0,7);x.fill()}}
});
const ringPic=r=>art(r*2+8,(x,m)=>{const n=Math.round(r*2*Math.PI/5.4);x.fillStyle='#0a0a0b';x.beginPath();x.arc(m,m,r+3,0,7);x.fill();x.fillStyle='#f3f3f0';for(let i=0;i<n;i++){const a=i/n*2*Math.PI;x.beginPath();x.arc(m+Math.cos(a)*r,m+Math.sin(a)*r,1.55,0,7);x.fill()}});
const diamond=()=>art(22,(x,m)=>{x.translate(m,m);x.rotate(Math.PI/4);x.fillStyle='#0a0a0b';x.fillRect(-6.5,-6.5,13,13);x.strokeStyle='#fff';x.lineWidth=1.8;x.strokeRect(-5,-5,10,10);x.fillStyle='#fff';x.fillRect(-1.5,-1.5,3,3)});
function landDots(){                                // the same dot world that Home draws
  const f=[];if(typeof LAND!=='undefined'){const raw=atob(LAND);for(let j=0;j<72;j++){const la=88.75-j*2.5,step=Math.max(1,Math.round(1/Math.cos(la*Math.PI/180)));for(let i=0;i<144;i+=step){const n=j*144+i;if(raw.charCodeAt(n>>3)>>(n&7)&1)f.push({type:'Feature',properties:{},geometry:{type:'Point',coordinates:[-178.75+i*2.5,la]}})}}}
  return{type:'FeatureCollection',features:f};
}

/* ---------- map ---------- */
const box=div('mapbox'),panel=h('aside',{className:'cam',ariaLabel:'Camera'}),wall=div('wall'),pop=div('pop'),sug=div('sug'),foot=div('mfoot'),cover=div('cover',h('p',{className:'k-wait',role:'status',textContent:'Loading the map'}));
let map,ready=false,away=false,noTiles=false,sel=null,filt={dir:false,video:false},only='',spinning=true,evs={},evOn={quake:false,event:false,iss:false},issT,acts=new Map();
const shown=()=>cams.filter(c=>(!filt.dir||c.dir!=null)&&(!filt.video||c.clip||c.hls)&&(!only||c.find.includes(only)));
function push(){
  if(!ready)return;
  map.getSource('cams').setData({type:'FeatureCollection',features:shown().map(c=>{const p={id:c.id};if(c.dir!=null)p.dir=c.dir;if(acts.has(c.id))p.act=acts.get(c.id);return{type:'Feature',properties:p,geometry:{type:'Point',coordinates:[c.lo,c.la]}}})});
}
const inView=()=>{const b=map.getBounds();return shown().filter(c=>b.contains([c.lo,c.la])||b.contains([c.lo+360,c.la])||b.contains([c.lo-360,c.la])).length};
function count(){
  const n=shown().length,f=only||filt.dir||filt.video,near=ready&&map.getZoom()>5?inView():null;
  foot.replaceChildren(h('strong',{textContent:n.toLocaleString()}),
    h('span',{className:'what',textContent:(f?(only?`cameras match \u201c${find.value.trim()||only}\u201d`:'cameras match your filters'):'public cameras')+(near==null?'':near?`, ${near.toLocaleString()} in this view`:', none in this view')}),
    ...(near?[btn('List them',()=>list(middle(),'Cameras in this view'))]:[]),
    ...(f?[btn('Show all cameras',clearAll)]:[]),
    ...(pending?[h('span',{textContent:'Still loading more lists'})]:failed.length?[div('frow',h('span',{textContent:'No answer from '+failed.join(', ')}),btn('Try again',again))]:[]),
    ...(noTiles?[h('span',{textContent:'The street map did not load. The cameras still work.'})]:[]),
    ...(PRE?[h('span',{textContent:PRE.note})]:[]));
  foot.classList.toggle('filtered',!!f);
}
function clearAll(){filt.dir=filt.video=false;for(const i of['fl-dir','fl-vid']){const c=document.getElementById(i);if(c)c.checked=false}clearFind()}
function wedge(c,m=130,half=24){
  const R=6371e3,la=c.la*Math.PI/180,pt=a=>{const t=a*Math.PI/180;return[c.lo+m*Math.sin(t)/(R*Math.cos(la))*180/Math.PI,c.la+m*Math.cos(t)/R*180/Math.PI]},l=[[c.lo,c.la]];
  for(let i=-half;i<=half;i+=4)l.push(pt(c.dir+i));l.push(l[0]);return l;
}
function mark2(){
  if(!ready)return;
  const f=sel?[{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[sel.lo,sel.la]}}]:[];
  if(sel&&sel.dir!=null)f.push({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[wedge(sel)]}});
  map.getSource('sel').setData({type:'FeatureCollection',features:f});
  map.setFilter('cone',['all',['!',['has','point_count']],['has','dir'],['!=',['get','id'],sel?.id||'']]);
  if(sel&&!calm()){const t0=performance.now();(function f(){const k=Math.min(1,(performance.now()-t0)/700);map.setPaintProperty('sel-dot','circle-radius',15+22*Math.pow(1-k,3));if(k<1&&sel)requestAnimationFrame(f)})()}
}
const pad=()=>{const on=panel.classList.contains('on');return narrow()?{top:0,left:0,right:0,bottom:on?Math.min(panel.offsetHeight,el.clientHeight*.72):0}:{top:0,left:0,bottom:0,right:on?panel.offsetWidth+12:0}};
function flyTo(lo,la,z,extra={}){spinning=false;const o={center:[lo,la],zoom:z,padding:pad(),...extra};calm()?map.jumpTo(o):map.flyTo({...o,speed:1.5,curve:1.5})}
const oldZoom=(lo,la,z)=>CITY.find(c=>Math.abs(c[1]-lo)<.3&&Math.abs(c[2]-la)<.3)?.[3]??Math.min(16,Math.max(1.6,Math.log2(z)+2.4));   // fly() still speaks the old globe's zoom factor
function init(){
  if(map)return;
  maplibregl.setWorkerUrl(BASE+'vendor/maplibre-gl-csp-worker.js');
  try{map=new maplibregl.Map({container:box,style:style(),center:[-30,38],zoom:narrow()?1.1:1.9,maxPitch:75,attributionControl:false,fadeDuration:calm()?0:200,canvasContextAttributes:{antialias:mode==='cinematic'},pixelRatio:mode==='performance'?1:Math.min(devicePixelRatio,2),clickTolerance:6})}catch{cover.replaceChildren(h('p',{textContent:'This browser could not start the map. It needs WebGL, which may be switched off.'}));return}
  api.map=map;map.scrollZoom.setWheelZoomRate(1/300);map.touchPitch.enable();
  map.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:PRE?PRE.credit:'Powered by TfL Open Data. Contains OS data © Crown copyright and database rights'}),'bottom-left');
  if(narrow()||innerHeight<500)setTimeout(()=>{const a=el.querySelector('.maplibregl-ctrl-attrib');a?.classList.remove('maplibregl-compact-show');a?.removeAttribute('open')},6000);
  map.on('load',async()=>{
    map.addImage('cone',conePic(),{pixelRatio:2});map.addImage('diamond',diamond(),{pixelRatio:2});RING.forEach(([,r],i)=>map.addImage('ring'+i,ringPic(r),{pixelRatio:2}));ready=true;cover.remove();count();light();push();mark2();
    try{map.getSource('world').setData(await getJSON(BASE+'data/world.json'))}catch{toast('The country outlines did not load')}
  });
  if(!PRE)map.on('sourcedata',function done(e){if(e.sourceId!=='omt'||!e.isSourceLoaded||!e.tile)return;map.off('sourcedata',done);map.setPaintProperty('bg','background-color',['interpolate',['linear'],['zoom'],3,'#151518',7,INK.land]);map.setPaintProperty('land','fill-opacity',['interpolate',['linear'],['zoom'],4,1,6,0])});
  map.on('error',e=>{if(e.sourceId==='omt'&&!noTiles&&!map.isSourceLoaded('omt')){noTiles=true;count()}});map.on('sourcedata',e=>{if(noTiles&&e.sourceId==='omt'&&e.tile){noTiles=false;count()}});
  const stop=()=>spinning=false;for(const e of['mousedown','touchstart','wheel'])map.on(e,stop);
  map.on('click',e=>{
    /* Dots are small and fingers are not: look around the tap, then take whatever is closest. */
    const fat=matchMedia('(pointer:coarse)').matches,r=fat?24:13,p=e.point,b=[[p.x-r,p.y-r],[p.x+r,p.y+r]],hit=l=>map.queryRenderedFeatures(b,{layers:[l]}).filter(f=>!map.transform?.isLocationOccluded?.(new maplibregl.LngLat(...f.geometry.coordinates))),far=f=>{const q=map.project(f.geometry.coordinates);return Math.hypot(q.x-p.x,q.y-p.y)};
    const g=hit('group-ring').map(f=>[far(f)-10,f]).sort((a,b)=>a[0]-b[0])[0],seen=new Set(),ds=hit('dots').filter(f=>!seen.has(f.properties.id)&&seen.add(f.properties.id)).map(f=>[far(f),byId.get(f.properties.id)]).filter(x=>x[1]).sort((a,b)=>a[0]-b[0]);
    if(g&&(!ds.length||g[0]<ds[0][0]))return map.getSource('cams').getClusterExpansionZoom(g[1].properties.cluster_id).then(z=>{close();flyTo(...g[1].geometry.coordinates,Math.max(z+.6,map.getZoom()+1.5))});
    if(ds.length){const at=map.project([ds[0][1].lo,ds[0][1].la]),same=ds.filter(([,c])=>{const q=map.project([c.lo,c.la]);return Math.hypot(q.x-at.x,q.y-at.y)<(fat?9:5)}).map(x=>x[1]);return same.length>1?list(same,same.length+' cameras at this spot'):open(same[0])}
    const wd=hit('wdots')[0];if(wd)return wOpen(wCams[wd.properties.i]);
    const ev=hit('events')[0];if(ev){const w=evs[ev.properties.k][ev.properties.i];return info(w)}
    popT(false);sug.classList.remove('on');
  });
  const turn=()=>{nn.firstChild.style.transform=`rotate(${-map.getBearing()}deg)`;const t=map.getPitch()>5;ti.classList.toggle('on',t);ti.ariaPressed=t};map.on('rotate',turn);map.on('pitch',turn);
  for(const l of['dots','group-ring','events','wdots']){map.on('mouseenter',l,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',l,()=>map.getCanvas().style.cursor='')}
  map.on('mousemove','dots',e=>{const c=byId.get(e.features[0].properties.id);tip.textContent=c.name+(c.dir==null?'':', facing '+compass(c.dir).toLowerCase());tip.style.transform=`translate(${e.point.x+14}px,${e.point.y+14}px)`;tip.classList.add('on')});
  map.on('mouseleave','dots',()=>tip.classList.remove('on'));
  map.on('mousemove','wdots',e=>{const c=wCams[e.features[0].properties.i];if(!c)return;tip.textContent=c.name;tip.style.transform=`translate(${e.point.x+14}px,${e.point.y+14}px)`;tip.classList.add('on')});map.on('mouseleave','wdots',()=>tip.classList.remove('on'));
  map.on('moveend',()=>{if(turning)return;PRE?.streets(map);count();clearTimeout(wT);if(wOn)wT=setTimeout(wLoad,500)});
}
const tip=div('tip');
let lastT=0,turning=false;
function tick(){                                    // app.js calls this every frame while the view is open
  if(!ready)return;
  if(trot){const t=trot,z=tz;trot=null;close();const lo=((-t[0]+540)%360+360)%360-180;flyTo(lo,-t[1],oldZoom(lo,-t[1],z))}   // fly() from other pages
  const n=performance.now(),cin=mode==='cinematic';if(!cin&&n-lastT<30)return;const d=Math.min(60,n-lastT);lastT=n;
  if(spinning&&!calm()&&map.getZoom()<3.2&&!map.isMoving()){const c=map.getCenter();c.lng+=d*(cin?.004:.0018);turning=true;map.jumpTo({center:c});turning=false}
}

/* ---------- movement tools ---------- */
/* Background = per-pixel median of recent frames. What differs from it is grouped into blobs, and
   blobs are followed from frame to frame inside this one picture only. */
class Motion{
  constructor(src,over,opts={}){this.src=src;this.over=over;this.x=over.getContext('2d');this.c=h('canvas');this.cx=this.c.getContext('2d',{willReadFrequently:true});this.sens=opts.sens??50;this.heat=false;this.box=this.path=this.count=true;this.line=[[.12,.62],[.88,.62]];this.hist=[];this.reset()}
  reset(){this.ring=[];this.bg=null;this.tr=[];this.passed=0;this.seen=0;this.pct=0;this.next=0;this.map=null;this.lastS=0;this.lastT=-1}
  loopStart(){this.tr=[];this.passed=0;this.seen=0}
  size(){const w=this.src.videoWidth||this.src.naturalWidth,hh=this.src.videoHeight||this.src.naturalHeight;if(!w)return false;const W=w>=600?264:176,H=Math.round(W*hh/w);   // sharper video gets a finer grid, so distant cars still count
    if(this.c.width!==W||this.c.height!==H){this.c.width=W;this.c.height=H;this.reset()}return true}
  gray(){
    const W=this.c.width,H=this.c.height;this.cx.drawImage(this.src,0,0,W,H);
    const d=this.cx.getImageData(0,0,W,H).data,g=new Uint8Array(W*H);for(let i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*3+d[j+1]*6+d[j+2])/10;
    const o=new Uint8Array(W*H);for(let y=1;y<H-1;y++)for(let x=1,i=y*W+1;x<W-1;x++,i++)o[i]=(g[i]*4+g[i-1]+g[i+1]+g[i-W]+g[i+W])>>3;return o;
  }
  median(){const n=this.ring.length,L=this.ring[0].length,b=new Uint8Array(L),a=new Uint8Array(n);for(let i=0;i<L;i++){for(let k=0;k<n;k++)a[k]=this.ring[k][i];b[i]=a.sort()[n>>1]}this.bg=b}
  step(){
    if(!this.size())return;
    const now=performance.now(),t=this.src.currentTime;
    if(t!==undefined){if(t===this.lastT)return;if(t<this.lastT-1)this.loopStart();this.lastT=t}
    const W=this.c.width,H=this.c.height,g=this.gray();
    if(now-this.lastS>280){this.lastS=now;this.ring.push(g);if(this.ring.length>17)this.ring.shift();if(this.ring.length>=7&&(this.ring.length<17||++this.next%4===0))this.median()}
    if(!this.bg)return;
    const T=46-this.sens*.32,top=Math.round(H*.09),m=new Uint8Array(W*H);let n=0;  // the top strip holds the operator's caption and clock
    for(let i=top*W;i<m.length;i++)if(Math.abs(g[i]-this.bg[i])>T){m[i]=1;n++}
    this.pct=100*n/(W*(H-top));this.hist.push(this.pct);if(this.hist.length>160)this.hist.shift();
    if(this.pct>55){this.reset();this.moved=now;return}          // the camera itself moved
    if(!this.map)this.map=new Float32Array(W*H);
    const bs=[],st=[],lab=new Uint8Array(W*H),R=2;
    for(let i=top*W;i<m.length;i++){
      if(!m[i])continue;this.map[i]+=1;if(lab[i])continue;
      let x0=W,x1=0,y0=H,y1=0,a=0;st.push(i);lab[i]=1;
      while(st.length){const p=st.pop(),x=p%W,y=(p/W)|0;a++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
        for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<top||X>=W||Y>=H)continue;const q=Y*W+X;if(m[q]&&!lab[q]){lab[q]=1;st.push(q)}}}
      if(a>=14&&(x1-x0)>2&&(y1-y0)>2)bs.push({x0,x1,y0,y1,a,x:(x0+x1)/2,y:(y0+y1)/2});
    }
    for(const k of this.tr)k.hit=false;
    bs.sort((a,b)=>b.a-a.a);
    for(const b of bs){
      let best=null,bd=Math.max(W*.08,(b.x1-b.x0)*.9);
      for(const k of this.tr){if(k.hit)continue;const d=Math.hypot(k.x+k.vx-b.x,k.y+k.vy-b.y);if(d<bd){bd=d;best=k}}
      if(best){const vx=b.x-best.x,vy=b.y-best.y;Object.assign(best,{px:best.x,py:best.y,vx:best.vx*.6+vx*.4,vy:best.vy*.6+vy*.4,x:b.x,y:b.y,b,hit:true,miss:0,age:best.age+1});best.path.push([b.x,b.y]);if(best.path.length>22)best.path.shift();this.cross(best)}
      else this.tr.push({x:b.x,y:b.y,sx:b.x,sy:b.y,px:b.x,py:b.y,vx:0,vy:0,b,hit:true,miss:0,age:1,path:[[b.x,b.y]]});
    }
    for(const k of this.tr){if(!k.hit)k.miss++;const far=Math.hypot(k.x-k.sx,k.y-k.sy);if(k.hit&&k.age>1)k.len=(k.len||0)+Math.hypot(k.x-k.px,k.y-k.py);k.real=k.real||(k.age>=5&&far>W*.05&&far>.4*(k.len||0))}
    this.tr=this.tr.filter(k=>k.miss<6);
    this.now=this.tr.filter(k=>k.real&&k.miss<3).length;
  }
  cross(k){
    if(!this.count||k.done||k.age<4)return;const W=this.c.width,H=this.c.height,[a,b]=this.line.map(p=>[p[0]*W,p[1]*H]),s=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])),p=[k.px,k.py],q=[k.x,k.y];
    if(s(a,b,p)!==s(a,b,q)&&s(p,q,a)!==s(p,q,b)){k.done=true;this.passed++}
  }
  draw(){
    const o=this.over,W=o.clientWidth,H=o.clientHeight,d=Math.min(devicePixelRatio,2);if(o.width!==Math.round(W*d)||o.height!==Math.round(H*d)){o.width=Math.round(W*d);o.height=Math.round(H*d)}
    const x=this.x,w=this.c.width,hh=this.c.height,sx=W/w,sy=H/hh;x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);
    if(this.heat&&this.map){let mx=1;for(const v of this.map)if(v>mx)mx=v;const im=new ImageData(w,hh);for(let i=0;i<this.map.length;i++){im.data.fill(255,i*4,i*4+3);im.data[i*4+3]=Math.pow(this.map[i]/mx,.55)*215}const c=this.hc||(this.hc=h('canvas'));c.width=w;c.height=hh;c.getContext('2d').putImageData(im,0,0);x.drawImage(c,0,0,W,H)}
    x.lineWidth=1.6;x.lineJoin='round';
    if(this.box||this.path)for(const k of this.tr){if(!k.real||k.miss>2)continue;const b=k.b;for(const[c,l]of[['#000a',4],['#fff',1.6]]){x.strokeStyle=c;x.lineWidth=l;if(this.box)x.strokeRect(b.x0*sx-2,b.y0*sy-2,(b.x1-b.x0)*sx+4,(b.y1-b.y0)*sy+4);if(!this.path)continue;x.beginPath();k.path.forEach((p,i)=>i?x.lineTo(p[0]*sx,p[1]*sy):x.moveTo(p[0]*sx,p[1]*sy));x.stroke()}}
    if(!this.count)return;
    const[a,b]=this.line;for(const[c,l]of[['#000c',5],['#fff',2]]){x.strokeStyle=c;x.lineWidth=l;x.setLineDash([7,5]);x.beginPath();x.moveTo(a[0]*W,a[1]*H);x.lineTo(b[0]*W,b[1]*H);x.stroke()}x.setLineDash([]);
    for(const p of this.line){x.fillStyle='#fff';x.strokeStyle='#000';x.beginPath();x.arc(p[0]*W,p[1]*H,8,0,7);x.fill();x.stroke()}
  }
  level(){const l=this.hist.slice(-40);return l.length?l.reduce((a,b)=>a+b,0)/l.length:0}
}
const word=p=>p<.6?'Still':p<2.5?'Light':p<6?'Steady':'Busy';

/* ---------- pictures and video ---------- */
const grab=async(u,left=2)=>{try{const r=await fetch(u,{signal:AbortSignal.timeout(left?9000:20000)});if(!r.ok)throw Error(r.status);return URL.createObjectURL(await r.blob())}catch(e){if(left)return grab(u,left-1);throw e}};   // a local copy can always be rewound and read
/* Live video: give up on a silent connection after 4 seconds and open a new one. */
const retry=(n,ms)=>({maxNumRetry:n,retryDelayMs:ms,maxRetryDelayMs:ms*4}),policy=n=>({default:{maxTimeToFirstByteMs:4000,maxLoadTimeMs:15000,timeoutRetry:retry(n,0),errorRetry:retry(n,300)}});
let hlsLib;const getHls=()=>hlsLib??=new Promise((ok,no)=>{const s=h('script',{src:'https://cdn.jsdelivr.net/npm/hls.js@1.6.15/dist/hls.light.min.js',crossOrigin:'anonymous',onload:()=>ok(window.Hls),onerror:()=>{hlsLib=null;no()}});document.head.append(s)});
/* Returns {node, stop, readable()}. say(text, ok) reports the state in words. */
function feed(c,say){
  let dead=false,timer,hls,blob,stopStill,waiting=false,last='',back;const src=PRE?PRE.media(c):{clip:c.clip,hls:c.hls,img:c.img};
  const out={node:null,video:false,stop(){dead=true;clearInterval(timer);stopStill?.();if(back&&!out.video){back.onplaying=back.onerror=null;back.pause();back.removeAttribute('src')}hls?.destroy();if(out.video){out.node.onerror=null;out.node.pause();out.node.removeAttribute('src');out.node.load()}if(blob)URL.revokeObjectURL(blob)}};
  const still=()=>{
    if(src.sheet){const s=src.sheet,d=div('snap');d.style.backgroundImage=`url(${s.url})`;d.style.backgroundSize=`${s.n*100}% ${s.m*100}%`;d.style.backgroundPosition=`${s.x/(s.n-1)*100}% ${s.y/(s.m-1)*100}%`;d.role='img';d.ariaLabel='Saved picture from '+c.name;say(src.when,true);return d}
    if(!src.img){say(src.why||'This camera is not sending a picture right now',false);return div('snap none')}
    /* Some agencies' servers leave a connection hanging, and a fresh one answers in under a second.
       So each picture loads off screen, is retried quickly, and replaces the old one only when ready. */
    let tries=0,got=false,watch;const first=div('snap none');
    const load=()=>{
      if(dead||document.hidden)return;clearTimeout(watch);
      const i=h('img',{alt:'Latest view from '+c.name,referrerPolicy:'no-referrer',className:'pic'});let done=false;
      const fail=()=>{if(done||dead)return;done=true;clearTimeout(watch);i.src='';if(++tries<5){if(!got)say('No answer yet, trying again',true);watch=setTimeout(load,200*tries)}else{tries=0;say(got?'The latest picture did not arrive. Showing the one before it.':'This camera is not sending a picture right now',false)}};
      i.onload=()=>{if(done||dead)return;if(i.naturalWidth<9)return fail();done=true;got=true;tries=0;clearTimeout(watch);out.node.replaceWith(i);out.node=i;out.onsize?.(i.naturalWidth,i.naturalHeight);last=(c.every?`Refreshes every ${c.every<60?c.every+' seconds':c.every<120?'minute':Math.round(c.every/60)+' minutes'}, last at `:'Latest picture, loaded ')+new Date().toLocaleTimeString();say(last+(waiting?'. Connecting to live video':''),true)};
      i.onerror=fail;watch=setTimeout(fail,tries<3?3500+1500*tries:15000);
      i.src=src.img+(c.every?(src.img.includes('?')?'&':'?')+'n='+Date.now():'');
    };
    stopStill=()=>clearTimeout(watch);load();if(c.every)timer=setInterval(()=>{tries=0;load()},c.every*1000);return first;
  };
  const vid=()=>{const v=h('video',{muted:true,playsInline:true,autoplay:true,loop:!!src.clip,className:'pic'});v.setAttribute('playsinline','');v.setAttribute('muted','');v.onloadedmetadata=()=>out.video&&v.videoWidth&&out.onsize?.(v.videoWidth,v.videoHeight);out.video=true;return v};
  const swap=()=>{if(dead||!out.video)return;hls?.destroy();hls=null;out.video=false;const n=still();out.node.replaceWith(n);out.node=n;out.onswap?.()};
  if(src.clip){const v=out.node=vid();grab(src.clip).then(u=>{if(dead)return URL.revokeObjectURL(u);blob=u;v.src=u;v.play().catch(()=>{})}).catch(swap);v.onerror=()=>v.src&&swap();v.onplaying=()=>say(src.when||'Latest clip from the operator, about 10 seconds, repeating',true)}
  else if(src.hls){
    /* The still shows first. The video connects behind it and takes its place once it really plays. */
    const v=back=out.back=vid();out.video=false;waiting=true;v.classList.add('back');
    if(src.img)out.node=still();else{out.node=div('snap none');say('Connecting to live video',true)}
    const lost=()=>{if(dead)return;clearTimeout(slow);if(out.video)return src.img?swap():say('The live video stopped. Close and reopen this camera to try again.',false);if(!waiting)return;waiting=false;hls?.destroy();hls=null;v.remove();src.img?last&&say(last,true):say('This camera is not sending video right now',false)};
    const slow=setTimeout(lost,30000);
    v.onplaying=()=>{if(dead||out.video||!waiting)return;waiting=false;clearTimeout(slow);clearInterval(timer);stopStill?.();out.node.remove();v.classList.remove('back');out.node=v;out.video=true;out.onsize?.(v.videoWidth,v.videoHeight);say('Live video',true);out.onswap?.()};
    getHls().then(H=>{if(dead)return;if(H.isSupported()){hls=new H({maxBufferLength:12,enableWorker:false,manifestLoadPolicy:policy(4),playlistLoadPolicy:policy(6),fragLoadPolicy:policy(6)});hls.on(H.Events.ERROR,(e,d)=>{if(d.fatal)lost()});hls.loadSource(src.hls);hls.attachMedia(v);v.play().catch(()=>{})}else if(v.canPlayType('application/vnd.apple.mpegurl')){v.onerror=lost;v.src=src.hls;v.play().catch(()=>{})}else lost()}).catch(lost);
  }else out.node=still();
  return out;
}

/* ---------- camera panel ---------- */
let cur1=null;
const setHash=s=>{try{history.replaceState(null,'',s||location.pathname+location.search)}catch{}};
function close(){stopTour();shut()}
function shut(){const was=panel.classList.contains('on');cur1?.();cur1=null;sel=null;panel.classList.remove('on','tall');mark2();if(was&&ready)map.easeTo({padding:pad(),duration:calm()||away?0:300});if(/^#cam-/.test(location.hash))setHash(PRE?'#map':'#cams')}
/* On a phone the panel is a sheet: drag or tap the handle to make it taller, pull it down to put it away.
   The name and picture sit outside the part that scrolls, so the picture is never hidden. */
const grabB=h('button',{type:'button',className:'grab',ariaLabel:'Make this panel taller or shorter',onclick(){if(!moved)tall(!panel.classList.contains('tall'))}});let moved=false,gy=null;
const tall=on=>panel.classList.toggle('tall',on);
grabB.onpointerdown=e=>{gy=e.clientY;moved=false;grabB.setPointerCapture(e.pointerId)};
grabB.onpointermove=e=>{if(gy==null)return;const d=e.clientY-gy;if(Math.abs(d)>7)moved=true;if(moved){panel.style.transition='none';panel.style.transform=`translateY(${Math.max(d,-24)}px)`}};
grabB.onpointerup=grabB.onpointercancel=e=>{if(gy==null)return;const d=e.clientY-gy;gy=null;panel.style.transition=panel.style.transform='';if(!moved||e.type==='pointercancel')return;if(d<-36)tall(true);else if(d>70)panel.classList.contains('tall')?tall(false):close()};
const big=icon('M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5','Larger picture');big.onclick=()=>{const on=panel.classList.toggle('big');big.ariaPressed=on;big.title=big.ariaLabel=on?'Smaller picture':'Larger picture';if(ready&&sel)map.easeTo({center:[sel.lo,sel.la],padding:pad(),duration:calm()?0:300})};
const head=(s,sub,...k)=>div('phead',div('',h('h2',{textContent:s}),sub&&h('p',{textContent:sub})),...k,Object.assign(icon('M6 6l12 12M18 6L6 18','Close'),{onclick:()=>{close();toMap()}}));
const toMap=()=>map?.getCanvas().focus({preventScroll:true});
/* Opened from a list that then goes away, focus moves to the panel's title. Opened from the map, it stays on the map. */
function fill(top,body){
  const a=document.activeElement,was=a?.closest('.tourbar')&&a.textContent,lost=!a||a===document.body||a.closest('.sug,.cam,.wall'),b=div('cbody',...body);
  panel.replaceChildren(grabB,div('cfix',...top),b);panel.classList.toggle('plain',!sel);panel.classList.add('on');if(!lost&&a.checkVisibility({visibilityProperty:true}))return;
  const t=(was&&[...panel.querySelectorAll('.tourbar button')].find(x=>x.textContent===was))||panel.querySelector('h2');if(t.tagName==='H2')t.tabIndex=-1;t.focus({preventScroll:true});
}
function list(l,s){close();if(!l.length)return toast('No cameras match');fill([head(s,l.length>60?`The first 60 of ${l.length.toLocaleString()}. Zoom in for the rest.`:l.length===1?'1 camera':l.length+' cameras')],[div('plist',l.slice(0,60).map(c=>row(c)))])}
const row=(c,end)=>{const b=h('button',{type:'button',className:'crow',onclick:()=>open(c,true)},h('span',{textContent:c.name}),h('small',{textContent:end||c.place+(c.dir==null?'':', faces '+compass(c.dir).toLowerCase())}));return b};
function info(w){close();fill([head(w.name)],[div('facts',w.i.map(([v,k])=>fact(k,v)))])}
const fact=(k,v)=>div('fact',h('span',{textContent:k}),h('span',{textContent:v}));
const dist=(a,b)=>{const r=Math.PI/180,x=(b.lo-a.lo)*r*Math.cos((a.la+b.la)/2*r),y=(b.la-a.la)*r;return Math.hypot(x,y)*6371};
const km=d=>d<1?Math.round(d*1000/10)*10+' m':d.toFixed(1)+' km';
const faces=c=>c.dir==null?'Direction unknown':'Faces '+compass(c.dir).toLowerCase();
function dirWords(c){
  const lab=()=>`\u201c${String(c.view).replace(/\\/g,'')}\u201d`,only=' The width and length of the cone are only a guide.';
  if(c.dir!=null&&c.kind==='caption')return`From the caption on the camera\u2019s own picture, read on ${c.checked}.`+only;
  if(c.dir!=null)return(c.kind==='view'?`From the operator\u2019s label ${lab()}, drawn to the nearest 45 degrees.`:'As listed, not confirmed.')+only;
  if(c.view)return`The operator\u2019s label is ${lab()}, with no compass direction.`;
  if(c.travel)return`It watches ${({N:'northbound',S:'southbound',E:'eastbound',W:'westbound'})[c.travel[0]]||c.travel} traffic, but the operator doesn\u2019t say where it points.`;
  return c.kind==='caption'?'It isn\u2019t in the city\u2019s list or on the picture.':'The operator doesn\u2019t publish it.';
}
/* A ring of dots with north at the top. The lit ones show where the camera points. */
function dial(c){
  const N='http://www.w3.org/2000/svg',s=document.createElementNS(N,'svg'),put=(t,o,x)=>{const e=document.createElementNS(N,t);for(const k in o)e.setAttribute(k,o[k]);if(x)e.textContent=x;s.append(e)};
  s.setAttribute('viewBox','0 0 100 100');s.setAttribute('class','dial');s.setAttribute('aria-hidden','true');
  for(let i=1;i<36;i++){const a=i*10,t=a*Math.PI/180,on=c.dir!=null&&Math.abs((a-c.dir+540)%360-180)<=20;put('circle',{cx:50+41*Math.sin(t),cy:50-41*Math.cos(t),r:on?3.4:1.7,class:on?'lit':''})}
  if(c.dir!=null)for(const d of[14,22,30]){const n=d/8|0;for(let i=0;i<=n;i++){const t=(c.dir-20+40*i/n)*Math.PI/180;put('circle',{cx:50+d*Math.sin(t),cy:50-d*Math.cos(t),r:2,class:'lit'})}}
  put('circle',{cx:50,cy:50,r:5,class:c.dir==null?'hol':'lit'});put('text',{x:50,y:14.5,'text-anchor':'middle',class:c.dir===0?'lit':''},'N');return s;
}
const street=c=>c.name.replace(/^\s+/,'').split(/\s*\/\s*|\s+@\s+|\s+at\s+/i).filter(Boolean).slice(0,2);
function open(c,go2,touring){
  if(!touring)stopTour();cur1?.();const wasTall=touring&&panel.classList.contains('tall');panel.classList.remove('tall');tip.classList.remove('on');acts.size&&push();sel=c;mark2();popT(false);sug.classList.remove('on');
  if(!c.windy)setHash('#cam-'+c.id);
  const st=h('p',{className:'state',textContent:'Loading',role:'status'}),over=h('canvas',{className:'over',ariaHidden:'true'}),frame=div('frame wait'),stats=div('stats'),spark=h('canvas',{className:'spark',ariaHidden:'true'}),tools=div('tools');
  const redo=btn('Try again',()=>c.windy?wOpen(c):open(c)),line=div('sline',st);
  /* the words also sit in the empty frame until a picture arrives */
  const f=feed(c,(t,ok)=>{st.textContent=frame.dataset.say=t;st.classList.toggle('bad',!ok);frame.classList.toggle('wait',!!ok);ok?redo.remove():line.append(redo)});frame.dataset.say=st.textContent;frame.append(...(f.back?[f.back]:[]),f.node,over);f.onsize=(w,h2)=>{frame.style.aspectRatio=w+'/'+h2;frame.style.setProperty('--ar',w/h2)};
  if(c.windy)frame.append(h('a',{className:'wlink',href:c.page,target:'_blank',rel:'noopener',ariaLabel:'Open '+c.name+' on windy.com'}));
  let M=null,raf,last=0,on=false,alive=true;
  const val=(k)=>{const b=h('strong',{textContent:'0'});return[div('stat',b,h('span',{textContent:k})),b]};
  const[s1,b1]=val('moving now'),[s2,b2]=val('crossed the line'),[s3,b3]=val('movement');stats.append(s1,s2,s3);
  const msg=h('p',{className:'hint'}),sens=h('input',{type:'range',min:5,max:95,value:50,id:'mv-sens',oninput(){if(M)M.sens=+sens.value}});
  const sw={box:check('Outlines',true,v=>{if(M)M.box=v},'mv-box'),path:check('Paths',true,v=>{if(M)M.path=v},'mv-path'),count:check('Counting line',true,v=>{if(M){M.count=v;M.passed=0}},'mv-line'),heat:check('Heat map',false,v=>{if(M)M.heat=v},'mv-heat')};
  /* recent movement, newest on the right, as columns of dots */
  const sp=()=>{const w=spark.clientWidth,H=spark.clientHeight,d=Math.min(devicePixelRatio,2),R=7,u=H/R,n=Math.floor(w/u),l=M.hist,mx=Math.max(4,...l),per=2;spark.width=w*d;spark.height=H*d;const x=spark.getContext('2d');x.scale(d,d);
    for(let i=0;i<n;i++){const e=l.length-(n-1-i)*per,p=l.slice(Math.max(0,e-per),Math.max(0,e)),v=p.length?Math.max(...p)/mx*R:0;for(let j=0;j<R;j++){const on=v>j+.15;x.fillStyle=on?'#f3f3f0':'#3a3a40';x.beginPath();x.arc((i+.5)*u,H-(j+.5)*u,on?u*.34:u*.16,0,7);x.fill()}}};
  const loop=t=>{if(!alive||!on)return;raf=requestAnimationFrame(loop);if(t-last<(mode==='performance'?160:80)||document.hidden||cur!=='cams')return;last=t;
    try{M.step()}catch{stopM();msg.textContent='This operator’s video can’t be read by the movement tools.';return}
    M.draw();b1.textContent=M.now||0;b2.textContent=M.count?M.passed:'off';b3.textContent=word(M.level());sp();
    msg.textContent=!M.bg?'Learning the empty scene':M.moved&&t-M.moved<2500?'The camera moved, starting again':M.count?'Drag the two dots on the picture to move the counting line. '+(f.node.loop?'The count restarts when the clip repeats.':''):'The counting line is off.'};
  function stopM(){on=false;cancelAnimationFrame(raf);run.textContent='Track movement';run.ariaPressed=false;run.classList.add('pri');box2.classList.remove('on');over.getContext('2d').clearRect(0,0,over.width,over.height);over.classList.remove('on')}
  const run=btn('Track movement',()=>{if(on)return stopM();M=new Motion(f.node,over,{sens:+sens.value});for(const k in sw)M[k]=sw[k].querySelector('input').checked;on=true;run.ariaPressed=true;run.textContent='Stop tracking';if(narrow())tall(true);run.classList.remove('pri');box2.classList.add('on');over.classList.add('on');requestAnimationFrame(loop)},'pri');
  const box2=div('motion',stats,spark,msg,div('sws',...Object.values(sw)),div('mrow',h('label',{htmlFor:'mv-sens',textContent:'Sensitivity'}),sens),h('p',{className:'hint',textContent:'Counts are estimates of moving shapes in this picture. Nothing is identified, saved or matched with other cameras.'}));
  const drag=e=>{const r=over.getBoundingClientRect();return[Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))]};let di=-1;
  over.onpointerdown=e=>{if(!M||!M.count)return;const p=drag(e),r=over.getBoundingClientRect(),d=M.line.map(q=>Math.hypot((q[0]-p[0])*r.width,(q[1]-p[1])*r.height));di=d[0]<d[1]?0:1;if(d[di]>44)return di=-1;over.setPointerCapture(e.pointerId);e.preventDefault()};
  over.onpointermove=e=>{if(di>=0){M.line[di]=drag(e);M.passed=0}};over.onpointerup=over.onpointercancel=()=>di=-1;
  const pin=btn('',()=>{togglePin(c);pinT()}),pinT=()=>pin.textContent=pins.includes(c.id)?'Remove from wall':'Add to wall';pinT();
  const noVid=!c.windy&&!c.clip&&!c.hls&&h('p',{className:'hint',textContent:'This camera sends still pictures. Movement tools need video, which you can filter for in Layers.'});
  const share=btn('Copy link',async()=>{try{await navigator.clipboard.writeText(location.href.split('#')[0]+'#cam-'+c.id);toast('Link copied')}catch{toast('This browser would not copy')}});
  const setTools=()=>{tools.replaceChildren(...(c.windy?[h('a',{className:'wopen',href:c.page,target:'_blank',rel:'noopener',textContent:'Open on windy.com'})]:[...(f.video?[run,box2]:[]),pin,...(PRE?[]:[share])]));if(noVid)tools.append(noVid);if(!f.video)stopM()};
  f.onswap=setTools;setTools();
  const near=cams.filter(x=>x!==c&&Math.abs(x.la-c.la)<.2&&Math.abs(x.lo-c.lo)<.3).map(x=>[dist(c,x),x]).sort((a,b)=>a[0]-b[0]).slice(0,5);
  const s=street(c),tb=touring&&div('tourbar',h('span',{textContent:`Tour, ${touring[0]} of ${touring[1]}`}),btn('Next',tourNext),btn('Stop tour',stopTour));
  fill([head(c.name,[c.place,c.op].filter((x,i,a)=>x&&a.indexOf(x)===i).join(', '),big),frame,line,tb],[tools,
    div('point',dial(c),div('',h('strong',{textContent:faces(c)}),h('p',{textContent:c.windy?'windy.com doesn\u2019t say where its webcams point.':dirWords(c)}))),
    div('facts',c.windy?fact('Place',c.place||'Not given'):!/^sg-/.test(c.id)&&fact(s.length>1?'Streets':'Street',s.join(' and ')),fact('Position',`${c.la.toFixed(5)}, ${c.lo.toFixed(5)}`),c.windy&&div('fact',h('span',{textContent:'Source'}),credit()),c.unchecked&&fact('Listing','From a community list of official cameras.'+(c.checked?' Its link last answered on '+c.checked+'.':''))),
    near.length?h('h3',{textContent:'Nearby cameras'}):'',div('plist',near.map(([d,x])=>row(x,km(d))))]);
  tall(!!wasTall);
  if(go2||map.getZoom()<13)flyTo(c.lo,c.la,Math.max(15.4,map.getZoom()));else map.easeTo({center:[c.lo,c.la],padding:pad(),duration:calm()?0:500});
  cur1=()=>{alive=false;on=false;cancelAnimationFrame(raf);f.stop()};
}

/* ---------- Windy webcams: free plan, off until switched on ---------- */
/* Their terms: a visible credit, each picture linked to its page, nothing stored, no movement tracking. */
const credit=()=>h('span',{className:'wcredit'},h('a',{href:'https://www.windy.com',target:'_blank',rel:'noopener',textContent:'Webcams provided by windy.com'}),' ',h('a',{href:'https://www.windy.com/webcams/add',target:'_blank',rel:'noopener',textContent:'Add a webcam'}));
const wNote=h('span'),wBar=div('wbar',wNote,credit());
let wOn=false,wCams=[],wT,wAsk=0,wLast='';
function wPush(l,note=''){wCams=l;wNote.textContent=note;wBar.classList.toggle('on',wOn);if(ready)map.getSource('windy').setData({type:'FeatureCollection',features:l.map((c,i)=>({type:'Feature',properties:{i},geometry:{type:'Point',coordinates:[c.lo,c.la]}}))})}
const wCam=c=>({...c,id:'windy-'+c.id,wid:c.id,windy:true,op:'windy.com',dir:null,every:0});
async function wLoad(){
  if(!wOn||!ready||cur!=='cams')return;
  const b=map.getBounds();let n=Math.min(90,b.getNorth()),s=Math.max(-90,b.getSouth()),e=b.getEast(),w=b.getWest();
  while(w>=180){w-=360;e-=360}while(w<-180){w+=360;e+=360}e=Math.min(180,e);
  if(n-s>22||e-w>44||n<=s||e<=w){wLast='';wAsk++;return wPush([],'Zoom in to see webcams.')}
  const q=[n,e,s,w].map(x=>x.toFixed(2)).join(',');if(q===wLast)return;wLast=q;const id=++wAsk;
  try{const d=await getJSON('/api/windy?box='+q);if(id!==wAsk||!wOn)return;
    d.state==='ok'?wPush(d.cams.map(wCam),d.cams.length?(d.total>d.cams.length?`Showing the ${d.cams.length} most popular of ${d.total.toLocaleString()} webcams here.`:''):'No webcams in this view.'):wPush([],d.state==='zoom'?'Zoom in to see webcams.':'Webcams are not set up yet.')}
  catch{if(id===wAsk&&wOn){wLast='';wPush([],'windy.com did not answer. Move the map to try again.')}}
}
async function wOpen(c){                            // picture links last about 10 minutes, so ask for a fresh one
  const id=++wAsk;wLast='';
  try{const d=await getJSON('/api/windy?id='+c.wid);if(id===wAsk&&d.cams?.[0]?.img)return open(wCam(d.cams[0]));if(id===wAsk)toast('That webcam is off')}catch{if(id===wAsk)toast('That webcam did not answer')}
}
let wKnown=false;const wRow=PRE?null:check('Webcams (windy.com)',false,v=>{wOn=v;wLast='';wAsk++;v?wLoad():wPush([])},'ly-windy','Zoom in to see them');if(wRow)wRow.hidden=true;
async function wProbe(){                            // stays hidden until the site has a Windy key
  if(PRE||wKnown)return;wKnown=true;
  try{const r=await fetch('/api/windy?box=1,1,0,0'),d=await r.json();wRow.hidden=r.status===404||d.state==='off'}catch{wRow.hidden=true}
}

/* ---------- wall ---------- */
let pins=store.get('wall',[]),wallStop=[];
const wallBtn=btn('Wall',()=>wall.classList.contains('on')?hideWall():showWall());
function togglePin(c){if(pins.includes(c.id))pins=pins.filter(i=>i!==c.id);else if(pins.length>=6)return toast('The wall holds six cameras');else pins.push(c.id);store.set('wall',pins);wallT()}
const wallT=()=>wallBtn.textContent=pins.length?`Wall (${pins.length})`:'Wall';wallT();
const wallOver=on=>{for(const n of el.children)if(n!==wall)n.inert=on};   // the wall covers the map, so Tab stays on it
function hideWall(){const was=wall.contains(document.activeElement);wallStop.forEach(f=>f());wallStop=[];wall.classList.remove('on');wall.replaceChildren();wallOver(false);if(was)wallBtn.focus({preventScroll:true})}
const middle=()=>{const m=map.getCenter(),b=map.getBounds(),me={lo:m.lng,la:m.lat};return shown().filter(c=>b.contains([c.lo,c.la])).map(c=>[dist(me,c),c]).sort((a,b)=>a[0]-b[0]).map(a=>a[1])};
function showWall(){
  close();hideWall();popT(false);const l=pins.map(i=>byId.get(i)).filter(Boolean),x=icon('M6 6l12 12M18 6L6 18','Close');x.onclick=hideWall;
  const top=btn(l.length?'Fill from the map':'Use the six nearest the middle of the map',()=>{const n=middle().filter(c=>!pins.includes(c.id)).slice(0,6-pins.length);if(!n.length)return toast('No cameras in this view. Move the map to a city first.');pins.push(...n.map(c=>c.id));store.set('wall',pins);wallT();showWall()},l.length?'':'pri');
  wall.append(div('phead',div('',h('h2',{textContent:'Camera wall'}),h('p',{textContent:l.length?`${l.length} of 6 cameras, all refreshing on their own`:'Watch up to six cameras together. Open a camera and choose \u201cAdd to wall\u201d, or start with some from the map.'})),l.length<6&&top,x),div('wgrid',l.map(c=>{
    const s=h('small',{textContent:'Loading'}),fr=div('frame wait'),f=feed(c,(t,ok)=>{s.textContent=fr.dataset.say=t;fr.classList.toggle('wait',!!ok)}),rm=icon('M6 6l12 12M18 6L6 18','Remove '+c.name+' from the wall');fr.append(...(f.back?[f.back]:[]),f.node);wallStop.push(()=>f.stop());
    rm.onclick=()=>{togglePin(c);showWall()};
    return div('wcell',fr,div('wrow',h('button',{type:'button',className:'crow',title:'Open on the map',onclick(){hideWall();open(c,true)}},h('span',{textContent:c.name}),s),rm))})));
  wall.classList.add('on');wallOver(true);const t=wall.querySelector('h2');t.tabIndex=-1;t.focus({preventScroll:true});
}

/* ---------- busiest in view ---------- */
let scanning=false;
const seek=(v,t)=>new Promise((ok,no)=>{const k=setTimeout(no,6000);v.onseeked=()=>{clearTimeout(k);ok()};v.currentTime=t});
async function measure(c){
  const s=PRE?PRE.media(c):c;if(!s.clip)return null;
  const v=h('video',{muted:true,playsInline:true,preload:'auto'});let u;
  try{
    u=await grab(s.clip);v.src=u;
    await new Promise((ok,no)=>{const k=setTimeout(no,12000);v.onloadeddata=()=>{clearTimeout(k);ok()};v.onerror=no;v.load()});
    const M=new Motion(v,h('canvas'));M.size();const fr=[];for(let i=0;i<8;i++){await seek(v,(i+.5)/8*Math.min(v.duration||8,10));fr.push(M.gray())}
    M.ring=fr;M.median();const W=M.c.width,top=Math.round(M.c.height*.09)*W;let n=0;for(const g of fr)for(let i=top;i<g.length;i++)if(Math.abs(g[i]-M.bg[i])>30)n++;
    return 100*n/(fr.length*(fr[0].length-top));
  }catch{return null}finally{v.onerror=null;v.removeAttribute('src');v.load();if(u)URL.revokeObjectURL(u)}
}
const scanB=btn('Find busiest',async()=>{
  if(scanning)return;
  const l=middle().filter(c=>PRE?PRE.media(c).clip:c.clip).slice(0,12);
  if(!l.length)return toast(PRE?'Move to London and zoom in first':'No cameras with clips in this view. London has them.');
  scanning=true;acts.clear();let done=0;const q=[...l],res=[];scanB.textContent=`Checking 0 of ${l.length}`;
  await Promise.all([0,1,2].map(async()=>{while(q.length){const c=q.shift(),a=await measure(c);if(a!=null){res.push([a,c]);acts.set(c.id,Math.min(12,a))}scanB.textContent=`Checking ${++done} of ${l.length}`;push()}}));
  scanning=false;scanB.textContent='Find busiest';if(!res.length)return toast('Those cameras did not answer');
  res.sort((a,b)=>b[0]-a[0]);close();const mx=Math.max(1,res[0][0]);
  fill([head('Busiest near the middle of the map',`${res.length} cameras compared by how much of the picture is moving`)],[div('plist',res.map(([a,c])=>{const r=row(c,`${word(a)}, ${a.toFixed(1)}%`),t=div('meter');t.style.setProperty('--v',a/mx*100+'%');r.append(t);return r})),h('p',{className:'hint',textContent:'Rings on the map show the same measure. A close-up camera can look busier than a wide one.'})]);
});

/* ---------- world layers ---------- */
function pushEv(){
  if(!ready)return;const f=[];
  for(const k in evOn)if(evOn[k])(evs[k]||[]).forEach((w,i)=>f.push({type:'Feature',properties:{k,i,size:k==='quake'?Math.max(4,w.m*2.2):k==='iss'?8:6,...(k==='iss'?{label:'Space station'}:k==='event'?{label:w.name}:{label:'M '+(+w.m).toFixed(1)})},geometry:{type:'Point',coordinates:[w.lo,w.la]}}));
  map.getSource('events').setData({type:'FeatureCollection',features:f});
}
const issOn=()=>{clearInterval(issT);if(evOn.iss)issT=setInterval(async()=>{if(!document.hidden)try{evs.iss=await EV.iss();pushEv()}catch{}},5000)};
async function layer(k,on){
  evOn[k]=on;clearInterval(issT);
  if(on&&(k==='iss'||!evs[k])){try{evs[k]=await EV[k]()}catch{evOn[k]=false;toast('That layer did not answer');return false}}
  issOn();
  pushEv();if(on&&k==='iss')flyTo(evs.iss[0].lo,evs.iss[0].la,2);return true;
}
const light=()=>{const b=document.getElementById('ly-bld');if(b&&ready){b.checked=mode!=='performance';vis(['buildings'],b.checked)}};addEventListener('tp-mode',light);
const vis=(ids,on)=>ids.forEach(i=>map.getLayer(i)&&map.setLayoutProperty(i,'visibility',on?'visible':'none'));
function check(s,on,f,id,sub){const i=h('input',{type:'checkbox',checked:on,id}),l=h('label',{className:'chk',htmlFor:id},h('span',{},s,sub&&h('small',{textContent:sub})),i);i.setAttribute('role','switch');i.onchange=async()=>{l.classList.add('busy');try{if(await f(i.checked)===false)i.checked=false}finally{l.classList.remove('busy')}};return l}
const popT=(on=!pop.classList.contains('on'))=>{if(!on&&pop.contains(document.activeElement))ly.focus();pop.classList.toggle('on',on);ly.classList.toggle('on',on);ly.setAttribute('aria-expanded',on)};
const keyRow=(c,s)=>div('key',h('i',{className:c,ariaHidden:'true'}),h('span',{textContent:s}));
add(pop,div('phead',h('h2',{textContent:'Layers'}),Object.assign(icon('M6 6l12 12M18 6L6 18','Close layers'),{onclick:()=>popT(false)})),check('Cameras',true,v=>{vis(['dots','groups','group-ring','group-n','busy'],v);vis(['cone'],v&&document.getElementById('ly-dir').checked)},'ly-cam'),check('Camera directions',true,v=>vis(['cone'],v),'ly-dir'),check('Street names',true,v=>vis(['names','names5'],v),'ly-names'),!PRE&&check('3D buildings',true,v=>vis(['buildings'],v),'ly-bld'),
  !PRE&&h('h3',{textContent:'World layers'}),!PRE&&check('Earthquakes',false,v=>layer('quake',v),'ly-quake','From the past day'),!PRE&&check('Storms and fires',false,v=>layer('event',v),'ly-event'),!PRE&&check('Space station',false,v=>layer('iss',v),'ly-iss','Where it is right now'),wRow,
  h('h3',{textContent:'Only cameras with'}),check('A known direction',false,v=>{filt.dir=v;push();count()},'fl-dir'),check('Video, not stills',false,v=>{filt.video=v;push();count()},'fl-vid','Needed for the movement tools'),
  h('h3',{textContent:'What the marks mean'}),keyRow('k1','Camera, direction known'),keyRow('k2','Camera, direction unknown'),keyRow('k3','A group of cameras. Tap to zoom in.'),!PRE&&keyRow('k4','Webcam from windy.com'));

/* ---------- search and controls ---------- */
const showAll=(l,q)=>{only=q.toLowerCase();sug.classList.remove('on');push();count();list(l,'Matches for \u201c'+q+'\u201d');fit(l)};
const find=h('input',{type:'search',id:'cam-find',placeholder:'Street, city or road number',ariaLabel:'Search cameras',autocomplete:'off',enterKeyHint:'search',oninput:suggest,onfocus:suggest,onkeydown(e){
  if(e.key==='Enter'){const q=find.value.trim();if(!q)return;const p=places(q),l=matches(q);if(!l.length&&!p.length)return suggest();find.blur();sug.classList.remove('on');if(p[0]?.[0].toLowerCase()===q.toLowerCase())return toCity(p[0]);if(!l.length)return toCity(p[0]);l.length===1?open(l[0],true):showAll(l,q)}
  else if(e.key==='Escape'){clearFind();find.blur();close()}else if(e.key==='ArrowDown'){sug.querySelector('button')?.focus();e.preventDefault()}}});
const wipe=icon('M6 6l12 12M18 6L6 18','Clear search');wipe.classList.add('wipe');wipe.onclick=()=>{clearFind();find.focus()};
sug.onkeydown=e=>{const l=[...sug.querySelectorAll('button')],i=l.indexOf(document.activeElement);if(e.key==='ArrowDown')l[i+1]?.focus();else if(e.key==='ArrowUp')(l[i-1]||find).focus();else if(e.key==='Escape'){sug.classList.remove('on');find.blur()}else return;e.preventDefault();e.stopPropagation()};
document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('.msearch'))sug.classList.remove('on')});
const places=q=>CITY.filter(c=>c[0].toLowerCase().startsWith(q.toLowerCase()));
const toCity=([,lo,la,z])=>{sug.classList.remove('on');close();flyTo(lo,la,z<2&&narrow()?1.1:z)};
const cityRow=c=>h('button',{type:'button',className:'crow',onclick:()=>toCity(c)},h('span',{textContent:c[0]}),h('small',{textContent:'Go to this place'}));
const matches=s=>{const w=s.toLowerCase().trim().split(/\s+/).filter(Boolean);return w.length?cams.filter(c=>w.every(x=>c.find.includes(x))).map(c=>{const n=c.name.toLowerCase(),t=n.split(/[^a-z0-9]+/);return[(t.includes(w[0])?2:0)+(n.startsWith(w[0])?1:0),c]}).sort((a,b)=>b[0]-a[0]).map(x=>x[1]):[]};
function clearFind(){find.value='';only='';sug.classList.remove('on');push();count()}
function suggest(){
  const q=find.value.trim();if(!q){if(only)clearFind();sug.classList.remove('on');return}
  const p=places(q),l=matches(q);
  sug.replaceChildren(...p.map(cityRow),...l.slice(0,p.length?5:6).map(c=>row(c)),
    ...(l.length>1?[h('button',{type:'button',className:'crow all',onclick:()=>showAll(l,q)},h('span',{textContent:`Show all ${l.length.toLocaleString()} on the map`}))]:[]),
    ...(l.length||p.length?[]:[h('p',{className:'hint',textContent:pending?'Nothing yet. More cameras are still loading.':'No public cameras match. Try a road such as A40, a city, or an operator such as Caltrans.'})]));
  sug.classList.add('on');
}
function fit(l){if(!l.length)return;const b=new maplibregl.LngLatBounds();
  /* a few far-off matches should not pull the view out to the whole planet */
  const mid=k=>{const v=l.map(c=>c[k]).sort((a,b)=>a-b);return v[v.length>>1]},x=mid('lo'),y=mid('la'),by=l.map(c=>[Math.hypot(c.lo-x,c.la-y),c]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);by.slice(0,l.length>9?Math.ceil(l.length*.9):l.length).forEach(c=>b.extend([c.lo,c.la]));spinning=false;map.setPadding(pad());map.fitBounds(b,{padding:narrow()?36:{top:100,left:60,bottom:80,right:60},maxZoom:14.5,duration:calm()?0:1400})}
const CITY=[['Whole globe',-30,38,1.9],['London',-.12,51.507,11.2],['New York',-73.95,40.72,11],['Los Angeles',-118.25,34.05,10],['Bay Area',-122.2,37.7,9.6],['San Diego',-117.15,32.8,10.4],['Seattle',-122.33,47.6,10],['Vancouver',-123.05,49.22,10],['Spain',-3.7,40.2,5.4],['Finland',25.5,63,5],['Iceland',-19,64.9,5.8],['Hong Kong',114.15,22.35,10.4],['Singapore',103.82,1.35,11]];
const zi=icon('M12 5v14M5 12h14','Zoom in'),zo=icon('M5 12h14','Zoom out'),ti=icon('M3 15l9-5 9 5-9 5zM12 10V4','Tilt the map'),nn=icon('M12 3l5 17-5-4-5 4z','Face north'),ly=icon('M12 4l9 5-9 5-9-5zM3 14l9 5 9-5','Layers and filters');
const step=d=>{spinning=false;map.easeTo({zoom:map.getZoom()+d,duration:calm()?0:260})};
/* one tap is a good step; holding the button keeps going */
for(const[b,d]of[[zi,1.2],[zo,-1.2]]){let t,held;const end=()=>clearInterval(t);b.onpointerdown=()=>{end();held=false;t=setInterval(()=>{held=true;step(d*.6)},280)};b.onpointerup=b.onpointerleave=b.onpointercancel=end;b.oncontextmenu=e=>e.preventDefault();b.onclick=()=>{if(!held)step(d);held=false}}
ti.onclick=()=>{spinning=false;map.easeTo({pitch:map.getPitch()>20?0:60,duration:calm()?0:600})};nn.onclick=()=>map.easeTo({bearing:0,pitch:0,duration:calm()?0:500});ly.onclick=()=>popT();ly.setAttribute('aria-expanded',false);
/* Tour: visits the cameras in view one after another. */
let tourT=0,tourL=[],tourI=0;
function stopTour(){if(!tourT)return;clearInterval(tourT);tourT=0;tourB.textContent='Tour';tourB.classList.remove('on');panel.querySelector('.tourbar')?.remove()}
const tourShow=()=>{const n=tourL.length;open(tourL[tourI%n],true,[tourI%n+1,n]);tourI++};
function tourNext(){clearInterval(tourT);tourShow();tourT=setInterval(()=>{if(cur==='cams'&&!document.hidden)tourShow()},10000)}
const tourB=btn('Tour',()=>{if(tourT)return stopTour();
  tourL=middle().filter(c=>!PRE||PRE.media(c).clip).slice(0,40).sort((a,b)=>a.lo-b.lo);tourI=0;if(!tourL.length)return toast('No cameras in this view. Pick a place first.');tourB.textContent='Stop tour';tourB.classList.add('on');tourNext()});
tourB.title='Opens the cameras in view one after another';scanB.title='Compares movement in the nearest cameras with video clips';

const oldFoot=[...el.children];oldFoot.forEach(n=>n.remove());
add(el,h('h1',{className:'vh',textContent:'Camera map'}),box,div('mtop',div('msearch',find,wipe,sug),div('mchips',CITY.map(c=>btn(c[0],()=>toCity(c))))),div('mlow',foot,wBar,div('mact',scanB,tourB,wallBtn)),div('mctl',ly,div('two',zi,zo),div('two more',ti,nn)),pop,tip,panel,wall,cover);
el.classList.add('tmap');
document.addEventListener('keydown',e=>{if(cur!=='cams'||e.target.closest?.('#pal,#side')||(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&!/checkbox|range/.test(e.target.type)))return;if(e.key==='/'){find.focus();e.preventDefault()}else if(e.key==='Escape'){if(wall.classList.contains('on'))hideWall();else if(pop.classList.contains('on'))popT(false);else{const was=panel.contains(document.activeElement);close();if(was)toMap()}}});
drawGlobe=tick;                                     // the frame loop in app.js now drives this map
const api=window.tpMap={layer:async(k,on=true)=>{const c=document.getElementById('ly-'+k);if(!ready)await new Promise(ok=>{const t=setInterval(()=>{if(ready){clearInterval(t);ok()}},100)});const r=await layer(k,on);if(c)c.checked=on&&r;return r},open,close,at,heading,Motion,feed,get cams(){return cams}};
/* Open one exact place at street zoom, with a pin that stays until it is tapped or another place is opened.
   Unlike fly(), this never moves to a nearby city. */
let pinned1=null,atN=0;
async function at(lo,la,label){
  lo=+lo;la=+la;if(!isFinite(lo)||!isFinite(la)||Math.abs(la)>90||Math.abs(lo)>180){toast('That is not a place on the map');return false}
  if(cur!=='cams')go('cams');const me=++atN;
  /* the map may still be loading. Give up if the person leaves the page or asks for another place */
  for(let i=0;!ready;i++){if(i>400)return false;await new Promise(ok=>setTimeout(ok,80));if(me!==atN||cur!=='cams')return false}
  trot=null;close();popT(false);hideWall();pinned1?.remove();
  const s=label||la.toFixed(5)+', '+lo.toFixed(5),b=h('button',{type:'button',className:'place',title:'Tap to remove this pin',ariaLabel:s+'. Remove this pin'},h('span',{textContent:s}),h('i'));
  const m=pinned1=new maplibregl.Marker({element:b,anchor:'bottom'}).setLngLat([lo,la]).addTo(map);
  b.onclick=e=>{e.stopPropagation();m.remove();if(pinned1===m)pinned1=null};
  flyTo(lo,la,16.5,{duration:2400});return true;
}
/* the map library is large, so it is fetched when the map is first opened */
let lib;const getLib=()=>lib??=Promise.all([h('link',{rel:'stylesheet',href:BASE+'vendor/maplibre-gl.css'}),h('script',{src:BASE+'vendor/maplibre-gl-csp.js'})].map(e=>new Promise((ok,no)=>{e.onload=ok;e.onerror=no;document.head.prepend(e)}))).catch(e=>{lib=null;throw e});
window.tpMapLib=getLib;   // the places and satellite maps share it
V.cams.show=()=>{
  if(!window.maplibregl){el.inert=true;getLib().then(()=>{el.inert=false;if(cur==='cams')V.cams.show()},()=>{el.inert=false;cover.replaceChildren(h('p',{textContent:'The map did not load. Check your connection, then open this page again.'}))});return}
  away=false;init();if(!map)return;delete map.triggerRepaint;map.resize();map.triggerRepaint();loadAll();wProbe();issOn();
};
/* a map left loading would go on drawing behind other pages, so it is told not to ask for frames */
V.cams.hide=()=>{away=true;close();hideWall();clearInterval(issT);if(map)map.triggerRepaint=()=>{}};
if(!PRE)addEventListener('tp-ready',()=>{if(!navigator.connection?.saveData)setTimeout(()=>getLib().catch(()=>{}),2500)});   // ready before a map is opened, without slowing the first screen
new ResizeObserver(()=>map?.resize()).observe(el);
addEventListener('tp-ready',()=>{if(/^#cam-/.test(location.hash)&&cur!=='cams')go('cams')});
})();
