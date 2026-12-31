/* Tracepoint satellite viewer. Page #satellite. Sources, terms and limits are in NOTES.md.
   Sentinel-2 scenes are read straight from the public full-size files (cloud-optimised GeoTIFF) and
   warped to the map here, so a recent 10 m picture needs no key and no picture server. */
'use strict';
(()=>{
const ID='satellite',NAME='Satellite imagery';
if(typeof view!=='function'||(typeof V!=='undefined'&&V[ID]))return;
/* Esri World Imagery and Wayback stay off: Esri staff say the service needs an ArcGIS licence, and we found
   no term that lets a public site use it without one. Turn on only once an account and terms cover this site. */
const ESRI=!!window.tpSatelliteConfig?.esri;
/* Sources whose licence forbids commercial use. Set to false before the site ever charges, sells ads or takes payment:
   the 2018 and later EOX mosaics go, and the 2016 one (CC BY 4.0) stays. */
const NONCOMMERCIAL_SOURCES=true;

/* ---------- helpers ---------- */
const div=(c,...k)=>h('div',{className:c},...k);
const pic=(d,s,f)=>{const b=h('button',{type:'button',className:'mi',ariaLabel:s,title:s,onclick:f}),n='http://www.w3.org/2000/svg',v=document.createElementNS(n,'svg'),p=document.createElementNS(n,'path');v.setAttribute('viewBox','0 0 24 24');v.setAttribute('aria-hidden','true');p.setAttribute('d',d);v.append(p);b.append(v);return b};
const link=(s,u)=>{const a=h('a',{textContent:s,target:'_blank',rel:'noopener noreferrer'});try{const x=new URL(u);if(x.protocol==='https:')a.href=x.href}catch{}return a};
const calm=()=>mode==='performance'||matchMedia('(prefers-reduced-motion:reduce)').matches;
const small=()=>innerWidth<=760;
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10),today=()=>iso(Date.now()),shift=(d,n)=>iso(Date.parse(d)+n*DAY);
const isDay=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d))&&iso(Date.parse(d))===d;
const nice=d=>new Date(d+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const put=(s,done)=>navigator.clipboard?.writeText(s).then(()=>toast(done),()=>toast('This browser would not copy'))??toast('This browser would not copy');
const say=(s,bad)=>h('p',{className:'satellite-note'+(bad?' bad':''),textContent:s});
const R=Math.PI/180;

/* ---------- sources ---------- */
const C={
  eox:y=>[{t:`EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data ${y==='2016'?'2016 & 2017':y==='2018'?'2017 & 2018':y})`,u:'https://cloudless.eox.at'},{t:y==='2016'?'CC BY 4.0':'CC BY-NC-SA 4.0',u:y==='2016'?'https://creativecommons.org/licenses/by/4.0/':'https://creativecommons.org/licenses/by-nc-sa/4.0/'}],
  nasa:[{t:"Imagery from NASA's Global Imagery Browse Services (GIBS), part of ESDIS",u:'https://www.earthdata.nasa.gov/gibs'}],
  s2:y=>[{t:`Contains modified Copernicus Sentinel data ${y}`,u:'https://registry.opendata.aws/sentinel-2-l2a-cogs/'},{t:'files by Element 84 on AWS'}],
  osm:[{t:'OpenFreeMap',u:'https://openfreemap.org'},{t:'© OpenMapTiles',u:'https://openmaptiles.org/'},{t:'© OpenStreetMap contributors',u:'https://www.openstreetmap.org/copyright'}]
};
const YEARS=[...(NONCOMMERCIAL_SOURCES?['2025','2024','2023','2022','2021','2020','2019','2018']:[]),'2016'],OLD=YEARS.includes('2018')?'2018':'2016';
/* Aerial photo maps that public bodies give out. box is west, south, east, north. */
const AIR={
  us:{n:'United States',by:'USGS',where:['United States of America','Puerto Rico'],box:[-179.2,17.5,-64.5,71.5],u:'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}',max:16,res:'about 1 m',c:[{t:'USDA, USGS The National Map: Orthoimagery',u:'https://www.usgs.gov/programs/national-geospatial-program/national-map'}]},
  fr:{n:'France',by:'IGN',where:['France'],box:[-5.3,41.2,9.7,51.2],u:'https://data.geopf.fr/tms/1.0.0/ORTHOIMAGERY.ORTHOPHOTOS/{z}/{x}/{y}.jpeg',max:19,res:'about 20 cm',c:[{t:'© IGN BD ORTHO, Licence Ouverte 2.0',u:'https://www.data.gouv.fr/datasets/bd-ortho-r'}]},
  es:{n:'Spain',by:'IGN Spain',where:['Spain'],box:[-18.3,27.5,4.5,43.9],u:'https://tms-pnoa-ma.idee.es/1.0.0/pnoa-ma/{z}/{x}/{y}.jpeg',tms:true,max:19,res:'25 to 50 cm',c:[{t:'PNOA CC-BY 4.0 scne.es',u:'https://pnoa.ign.es/'}]},
  ch:{n:'Switzerland',by:'swisstopo',where:['Switzerland','Liechtenstein'],box:[5.9,45.8,10.5,47.85],u:'https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg',max:19,res:'10 to 25 cm',c:[{t:'© Data: swisstopo',u:'https://www.swisstopo.admin.ch/en/conditions-geodata'}]},
  /* off: PDOK's own terms page could not be read. Remove off:true once its licence for the aerial photos is confirmed. */
  nl:{off:true,n:'Netherlands',by:'PDOK',where:['Netherlands'],box:[3.3,50.7,7.25,53.6],u:'https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=Actueel_orthoHR&STYLE=&FORMAT=image/jpeg&tileMatrixSet=OGC:1.0:GoogleMapsCompatible&tileMatrix={z}&tileRow={y}&tileCol={x}',max:19,res:'about 8 cm',c:[{t:'Beeldmateriaal.nl, PDOK, CC BY 4.0',u:'https://www.pdok.nl/'}]},
  at:{n:'Austria',by:'basemap.at',where:['Austria'],box:[9.5,46.3,17.2,49.1],u:'https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/{z}/{y}/{x}.jpeg',max:19,res:'about 30 cm',c:[{t:'Data source: basemap.at',u:'https://basemap.at'}]},
  jp:{n:'Japan',by:'GSI',where:['Japan'],box:[122.7,20.2,154.1,45.7],u:'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',max:18,res:'varies, up to 20 cm',c:[{t:'Geospatial Information Authority of Japan (GSI)',u:'https://maps.gsi.go.jp/development/ichiran.html'}]}
};
for(const k in AIR)if(AIR[k].off)delete AIR[k];
/* NASA layers. lv lists tile sets to try: the first one GIBS knows is used, since its date list is asked for by tile set. */
const DAILY={
  viirs:{n:'True colour, afternoon',s:'VIIRS on NOAA-20, 250 m',l:'VIIRS_NOAA20_CorrectedReflectance_TrueColor',f:'jpg',lv:[9]},
  viirs2:{n:'True colour, second satellite',s:'VIIRS on NOAA-21, 250 m',l:'VIIRS_NOAA21_CorrectedReflectance_TrueColor',f:'jpg',lv:[9]},
  terra:{n:'True colour, morning',s:'MODIS on Terra, 250 m, from 2000',l:'MODIS_Terra_CorrectedReflectance_TrueColor',f:'jpg',lv:[9]},
  aqua:{n:'True colour, Aqua',s:'MODIS on Aqua, 250 m, from 2002',l:'MODIS_Aqua_CorrectedReflectance_TrueColor',f:'jpg',lv:[9]},
  s30:{n:'Sentinel-2 by day',s:'30 m, land only. Each place is seen every few days',l:'HLS_S30_Nadir_BRDF_Adjusted_Reflectance',f:'png',lv:[12,13,11],gaps:1},
  l30:{n:'Landsat by day',s:'30 m, from 2013. Each place is seen about every 8 days',l:'HLS_L30_Nadir_BRDF_Adjusted_Reflectance',f:'png',lv:[12,13,11],gaps:1},
  night:{n:'Night lights',s:'VIIRS on NOAA-20, 500 m',l:'VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance',f:'png',lv:[8,7,9]},
  fires:{n:'Fires and heat',s:'Hot spots found by VIIRS, over that day\'s true colour',l:'VIIRS_NOAA20_CorrectedReflectance_TrueColor',f:'jpg',lv:[9],wms:'VIIRS_NOAA20_Thermal_Anomalies_375m_All'},
  burn:{n:'Burn scars and floods',s:'False colour: burns look red, water dark, plants green',l:'VIIRS_NOAA20_CorrectedReflectance_BandsM11-I2-I1',f:'jpg',lv:[9]},
  snow:{n:'Snow cover',s:'Snow index, 500 m',l:'VIIRS_NOAA20_NDSI_Snow_Cover',f:'png',lv:[8,9,7]}
};
const GIBS='https://gibs.earthdata.nasa.gov',set=n=>'GoogleMapsCompatible_Level'+n;

/* ---------- NASA date lists ---------- */
/* Today (UTC) is still being filled in, strip by strip, so the newest day that is over opens first. */
const whole=l=>{const y=shift(today(),-1),e=l.filter(r=>r[0]<=y).map(r=>r[1]<y?r[1]:y);return e.length?e.reduce((a,b)=>a>b?a:b):l.at(-1)[1]};
const doms=new Map();
function dates(k){                                // {lv,ranges:[[from,to]],last} or ranges null when GIBS did not say
  if(doms.has(k))return doms.get(k);
  const L=DAILY[k],p=(async()=>{
    for(const lv of L.lv)try{
      const r=await fetch(`${GIBS}/wmts/epsg3857/best/1.0.0/${L.l}/default/${set(lv)}/all/all.xml`,{signal:AbortSignal.timeout(12000)});if(!r.ok)continue;
      const ranges=[...((await r.text()).match(/<(?:\w+:)?Domain>([^<]*)</)?.[1]||'').matchAll(/(\d{4}-\d\d-\d\d)[^\/,<]*(?:\/(\d{4}-\d\d-\d\d)[^\/,<]*\/P\w+)?/g)].map(m=>[m[1],m[2]||m[1]]).sort((a,b)=>a[1]<b[1]?-1:1);
      if(ranges.length)return{lv,ranges,first:ranges.reduce((a,x)=>x[0]<a?x[0]:a,ranges[0][0]),last:ranges.at(-1)[1],full:whole(ranges)};
    }catch{}
    doms.delete(k);return{lv:L.lv[0],ranges:null,first:null,last:null,full:null};
  })();
  doms.set(k,p);return p;
}

/* ---------- reading Sentinel-2 files ---------- */
const S3='https://sentinel-cogs.s3.us-west-2.amazonaws.com/',SID=/^S2([A-D])_(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z]{2})_(\d{4})(\d\d)(\d\d)_(\d{1,2})_L2A$/;
const sdir=id=>{const m=SID.exec(id);if(!m||+m[2]<1||+m[2]>60)return null;return`${S3}sentinel-s2-l2a-cogs/${+m[2]}/${m[3]}/${m[4]}/${m[5]}/${+m[6]}/${id}/`};
const sday=id=>{const m=SID.exec(id);return m?`${m[5]}-${m[6]}-${m[7]}`:''};
/* Latitude and longitude to UTM metres (Krueger series, good to well under a pixel). */
function utm(la,lo,zone,north){
  const f=1/298.257223563,n=f/(2-f),A=6378137/(1+n)*(1+n*n/4+n**4/64),a=[n/2-2/3*n*n+5/16*n**3,13/48*n*n-3/5*n**3,61/240*n**3],e=2*Math.sqrt(n)/(1+n);
  let d=lo-(zone*6-183);d=((d+540)%360+360)%360-180;d*=R;const s=Math.sin(la*R),t=Math.sinh(Math.atanh(s)-e*Math.atanh(e*s)),x=Math.atan2(t,Math.cos(d)),y=Math.atanh(Math.sin(d)/Math.sqrt(1+t*t));
  let E=y,N=x;for(let j=1;j<4;j++){E+=a[j-1]*Math.cos(2*j*x)*Math.sinh(2*j*y);N+=a[j-1]*Math.sin(2*j*x)*Math.cosh(2*j*y)}
  return[500000+.9996*A*E,.9996*A*N+(north?0:1e7),d/R];
}
const zoneAt=(la,lo)=>{if(la>=56&&la<64&&lo>=3&&lo<12)return 32;if(la>=72&&lo>=0&&lo<42)return lo<9?31:lo<21?33:lo<33?35:37;return Math.min(60,Math.floor((lo+180)/6)+1)};
function square(la,lo){                           // the 100 km grid square, which is how the files are filed
  if(la<-80||la>84)return null;
  const z=zoneAt(la,lo),b='CDEFGHJKLMNPQRSTUVWX'[Math.min(19,Math.floor((la+80)/8))],[e,n]=utm(la,lo,z,la>=0);
  return{z,b,sq:['STUVWXYZ','ABCDEFGH','JKLMNPQR'][z%3][Math.floor(e/1e5)-1]+'ABCDEFGHJKLMNPQRSTUV'[(Math.floor(n/1e5)+(z%2?0:5))%20]};
}
const bytes=async(u,a,b)=>{const r=await fetch(u,{headers:{Range:`bytes=${a}-${b}`},signal:AbortSignal.timeout(45000)});if(r.status!==206)throw Error(r.status===404||r.status===403?'gone':'range');return r.arrayBuffer()};
const cogs=new Map();
function cog(id){
  if(cogs.has(id))return cogs.get(id);
  const p=(async()=>{
    const u=sdir(id)+'TCI.tif',buf=await bytes(u,0,65535),v=new DataView(buf),le=v.getUint16(0)===0x4949;if(v.getUint16(2,le)!==42)throw Error('format');
    const SZ={1:1,2:1,3:2,4:4,12:8},levels=[];let o=v.getUint32(4,le),g;
    while(o&&o<65000){
      const n=v.getUint16(o,le),T={};
      for(let i=0;i<n;i++){const p=o+2+i*12,t=v.getUint16(p,le),ty=v.getUint16(p+2,le),c=v.getUint32(p+4,le),s=SZ[ty];if(!s)continue;const q=s*c>4?v.getUint32(p+8,le):p+8;if(q+s*c<=buf.byteLength)T[t]=Array.from({length:c},(_,k)=>ty===3?v.getUint16(q+k*2,le):ty===4?v.getUint32(q+k*4,le):ty===12?v.getFloat64(q+k*8,le):v.getUint8(q+k))}
      if(!T[324]||!T[325]||T[322]?.[0]!==T[323]?.[0]||T[277]?.[0]!==3||(T[284]&&T[284][0]!==1))throw Error('format');
      levels.push({w:T[256][0],h:T[257][0],t:T[322][0],off:T[324],len:T[325],zip:T[259][0],pred:T[317]?.[0]||1});
      if(!g){const k=T[34735]||[];let epsg=0;for(let i=4;i+3<k.length;i+=4)if(k[i]===3072)epsg=k[i+3];g={x:T[33922][3],y:T[33922][4],r:T[33550][0],epsg}}
      o=v.getUint32(o+2+n*12,le);
    }
    if(levels.some(l=>l.zip!==8&&l.zip!==32946))throw Error('format');
    if(!g?.epsg||g.epsg<32601||g.epsg>32760||(g.epsg>32660&&g.epsg<32701))throw Error('format');
    return{id,u,levels,...g,zone:g.epsg%100,north:g.epsg<32700,span:g.r*levels[0].w};
  })();
  p.catch(()=>cogs.delete(id));cogs.set(id,p);return p;
}
const cells=new Map();let held=0;const HOLD=small()||navigator.deviceMemory<=4?48e6:140e6;   // bytes of decoded picture kept
function cell(f,li,i){                            // one decoded square of the file
  const k=f.id+'/'+li+'/'+i;let c=cells.get(k);if(c){cells.delete(k);cells.set(k,c);return c.p}
  const L=f.levels[li],size=L.t*L.t*3;
  const p=(async()=>{
    if(!L.len[i])return null;
    const raw=await bytes(f.u,L.off[i],L.off[i]+L.len[i]-1),d=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    if(L.pred===2){const w=L.t*3;for(let y=0;y<L.t;y++)for(let x=y*w+3,e=(y+1)*w;x<e;x++)d[x]=d[x]+d[x-3]&255}
    return d;
  })();
  p.catch(()=>{if(cells.get(k)?.p===p){cells.delete(k);held-=size}});cells.set(k,{p,size});held+=size;
  for(const[q,x]of cells){if(held<=HOLD||q===k)break;cells.delete(q);held-=x.size}
  return p;
}
const onFile=(f,la,lo)=>{const[e,n,d]=utm(la,lo,f.zone,f.north);return Math.abs(d)<12&&e>=f.x&&e<f.x+f.span&&n<=f.y&&n>f.y-f.span};
async function tile(id,z,x,y){                    // 256 px map tile, drawn from the file
  const f=await cog(id),N=2**z,G=z<10?32:8,S=256/G,gx=[],gy=[];let in1=false,x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;
  for(let j=0;j<=G;j++){
    const la=Math.atan(Math.sinh(Math.PI*(1-2*(y+j/G)/N)))/R;
    for(let i=0;i<=G;i++){const[e,n,d]=utm(la,(x+i/G)/N*360-180,f.zone,f.north);if(Math.abs(d)>12)return null;const a=(e-f.x)/f.span,b=(f.y-n)/f.span;gx.push(a);gy.push(b);x0=Math.min(x0,a);x1=Math.max(x1,a);y0=Math.min(y0,b);y1=Math.max(y1,b)}
  }
  in1=x1>0&&x0<1&&y1>0&&y0<1;if(!in1)return null;
  const need=(x1-x0)*f.levels[0].w/256;           // file pixels per map pixel at full size
  let li=0;while(li<f.levels.length-1&&f.levels[0].w/f.levels[li+1].w<=need*1.25)li++;
  const L=f.levels[li],cols=Math.ceil(L.w/L.t),cl=(a,m)=>Math.max(0,Math.min(m-1,Math.floor(a))),want=new Map();
  for(let r=cl(y0*L.h/L.t,Math.ceil(L.h/L.t));r<=cl(y1*L.h/L.t,Math.ceil(L.h/L.t));r++)for(let c=cl(x0*L.w/L.t,cols);c<=cl(x1*L.w/L.t,cols);c++)want.set(r*cols+c,cell(f,li,r*cols+c));
  const got=new Map(await Promise.all([...want].map(async([i,p])=>[i,await p]))),im=new ImageData(256,256),o=im.data,W=G+1;
  for(let j=0;j<256;j++){
    const gj=(j+.5)/S|0,v=(j+.5)/S-gj;
    for(let i=0;i<256;i++){
      const gi=(i+.5)/S|0,u=(i+.5)/S-gi,k=gj*W+gi,p=(1-u)*(1-v),q=u*(1-v),r=(1-u)*v,s=u*v;
      const px=Math.floor((gx[k]*p+gx[k+1]*q+gx[k+W]*r+gx[k+W+1]*s)*L.w),py=Math.floor((gy[k]*p+gy[k+1]*q+gy[k+W]*r+gy[k+W+1]*s)*L.h);
      if(px<0||py<0||px>=L.w||py>=L.h)continue;
      const d=got.get((py/L.t|0)*cols+(px/L.t|0));if(!d)continue;const a=((py%L.t)*L.t+px%L.t)*3;
      if(d[a]||d[a+1]||d[a+2]){const t=(j*256+i)*4;o[t]=d[a];o[t+1]=d[a+1];o[t+2]=d[a+2];o[t+3]=255}
    }
  }
  return createImageBitmap(im);
}
const addTps=()=>maplibregl.addProtocol('tps2',async(q,stop)=>{
  const m=q.url.match(/^tps2:\/\/([\w]+)\/(\d+)\/(\d+)\/(\d+)$/);if(!m||!SID.test(m[1]))throw Error('Unknown scene');
  const b=await tile(m[1],+m[2],+m[3],+m[4]);if(stop?.signal?.aborted)throw new DOMException('stopped','AbortError');
  return{data:b||await createImageBitmap(new ImageData(1,1))};
});

/* ---------- finding scenes ---------- */
const EARTH='https://earth-search.aws.element84.com/v1/search';
async function searchEarth(la,lo,from,to,cloud){
  const r=await fetch(EARTH,{method:'POST',headers:{'content-type':'application/json'},signal:AbortSignal.timeout(20000),body:JSON.stringify({collections:['sentinel-2-l2a','landsat-c2-l2'],intersects:{type:'Point',coordinates:[lo,la]},datetime:`${from}/${to}`,limit:40,query:{'eo:cloud_cover':{lte:cloud}},sortby:[{field:'properties.datetime',direction:'desc'}],fields:{include:['id','collection','properties.datetime','properties.eo:cloud_cover','properties.platform'],exclude:['assets','links','geometry']}})});
  if(!r.ok)throw Error(r.status);const j=await r.json();if(!Array.isArray(j.features))throw Error('shape');
  const l=j.features.map(tidy).filter(Boolean);return{via:'Element 84 Earth Search',next:j.features.length>=40&&l.length?l.at(-1).t:from,list:once(l)};
}
/* The same pass can be filed twice after reprocessing, and Landsat rows open a whole day: keep one of each. */
const once=l=>{const m=new Map();for(const s of l){const k=s.s2?s.id.replace(/_\d+_L2A$/,''):s.day,o=m.get(k);if(!o||(s.s2&&s.id>o.id))m.set(k,s)}return[...m.values()]};
const tidy=f=>{
  const p=f?.properties||{},t=String(p.datetime||''),c=p['eo:cloud_cover'],s2=/sentinel-2/.test(f?.collection||'')||SID.test(f?.id);
  if(isNaN(Date.parse(t))||(s2&&!SID.test(f.id)))return null;
  const w=String(p.platform||'');if(!s2&&!/^landsat-[89]$/i.test(w))return null;   // NASA's daily Landsat layer holds only 8 and 9
  return{id:String(f.id),t,day:t.slice(0,10),cloud:typeof c==='number'?c:null,s2,sat:w.replace(/^sentinel-2([a-d])$/i,(_,x)=>'Sentinel-2'+x.toUpperCase()).replace(/^landsat-(\d)$/i,'Landsat $1')||(s2?'Sentinel-2':'Landsat')};
};
/* If Earth Search is down, read the public file store's own folder list. Sentinel-2 only. */
async function searchFiles(la,lo,from,to,cloud){
  const q=square(la,lo);if(!q)return{via:'the public file store',list:[],next:''};
  const ids=[],end=new Date(to);let low='';let y=end.getUTCFullYear(),m=end.getUTCMonth()+1,tries=0;
  while(ids.length<16&&tries++<4&&`${y}-${String(m).padStart(2,'0')}-31`>=from.slice(0,10)){
    const r=await fetch(`${S3}?list-type=2&delimiter=/&prefix=sentinel-s2-l2a-cogs/${q.z}/${q.b}/${q.sq}/${y}/${m}/`,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status);low=`${y}-${String(m).padStart(2,'0')}-01`;
    ids.push(...[...(await r.text()).matchAll(/<Prefix>[^<]*\/(S2[A-D]_\w+_L2A)\/<\/Prefix>/g)].map(x=>x[1]).filter(i=>SID.test(i)&&sday(i)>=from.slice(0,10)&&sday(i)<=to.slice(0,10)).sort((a,b)=>sday(b)<sday(a)?-1:1));
    if(!--m){m=12;y--}
  }
  const got=await Promise.all(ids.slice(0,24).map(i=>meta(i).catch(()=>null)));
  return{via:'the public file store on AWS (Earth Search did not answer, so Landsat is missing)',next:ids.length>24?sday(ids[23]):low||from,list:once(got.filter(s=>s&&(s.cloud==null||s.cloud<=cloud)).sort((a,b)=>a.t<b.t?1:-1))};
}
const metas=new Map();
const meta=id=>{if(!metas.has(id)){const p=getJSON(sdir(id)+id+'.json').then(j=>{const s=tidy(j);if(!s)throw Error('shape');return s});p.catch(()=>metas.delete(id));metas.set(id,p)}return metas.get(id)};

/* ---------- Esri, only when switched on ---------- */
let rel;
const releases=()=>rel??=getJSON('https://s3-us-west-2.amazonaws.com/config.maptiles.arcgis.com/waybackconfig.json').then(j=>Object.entries(j).map(([n,v])=>({n,d:(v.itemTitle||'').match(/\d{4}-\d\d-\d\d/)?.[0],u:v.itemURL,m:v.metadataLayerUrl})).filter(x=>x.d&&/^https:\/\/wayback[\w-]*\.maptiles\.arcgis\.com\//.test(x.u)&&/^https:\/\/metadata\.maptiles\.arcgis\.com\//.test(x.m)).sort((a,b)=>a.d<b.d?1:-1)).catch(e=>{rel=null;throw e});
async function esriTaken(r,la,lo,z){              // capture date under a point, from the release's own metadata
  const q=new URLSearchParams({f:'json',where:'1=1',outFields:'SRC_DATE2,NICE_DESC,SRC_DESC,SAMP_RES,SRC_ACC',geometry:JSON.stringify({spatialReference:{wkid:4326},x:lo,y:la}),returnGeometry:'false',geometryType:'esriGeometryPoint',spatialRel:'esriSpatialRelIntersects'});
  const j=await getJSON(`${r.m}/${Math.max(0,Math.min(13,23-Math.round(z)))}/query?${q}`);if(j.error)throw Error('metadata');return j.features?.[0]?.attributes||null;
}

/* ---------- state ---------- */
const A={s:'auto',d:YEARS[0]},B={s:'world',d:OLD};
let two=false,solo=null,edit='A',tab='',when='scenes',cut=50,gray=false,names=store.get('satnames',true),pts=[],measuring=false,map,map2,ready=false,land,spot='',flick=0,flickOn=false,scene={cloud:30,to:today(),list:null,at:null,busy:false,err:'',via:'',next:''};
const PAINT=getComputedStyle(document.documentElement),FG=PAINT.getPropertyValue('--fg').trim()||'#fff',INK=PAINT.getPropertyValue('--ink').trim()||'#000';   // map and canvas painting cannot read CSS variables
const side=()=>edit==='B'?B:A,other=()=>two?[A,B]:[A];
const okState=(s,d)=>s==='auto'||s==='world'?YEARS.includes(d):Object.hasOwn(AIR,s)?true:Object.hasOwn(DAILY,s)?isDay(d):s==='scene'?!!sdir(d):s==='esri'?ESRI&&isDay(d):false;
const title=x=>x.s==='auto'?(spot?`${AIR[spot].n}, aerial photos`:'World mosaic '+x.d):x.s==='world'?'World mosaic '+x.d:AIR[x.s]?AIR[x.s].n+', aerial photos':DAILY[x.s]?DAILY[x.s].n+', '+nice(x.d):x.s==='scene'?'Sentinel-2 scene, '+nice(sday(x.d)):'Esri, released '+nice(x.d);
function credits(){
  const l=[],add=a=>a.forEach(c=>{if(!l.some(x=>x.t===c.t))l.push(c)});
  for(const x of other()){
    if(x.s==='auto'){add(C.eox(x.d));if(spot)add(AIR[spot].c)}else if(x.s==='world')add(C.eox(x.d));
    else if(AIR[x.s]){add(AIR[x.s].c);add(C.eox(YEARS[0]))}else if(DAILY[x.s]){add(C.nasa);if(DAILY[x.s].gaps)add(C.eox(YEARS[0]))}
    else if(x.s==='scene'){add(C.s2(sday(x.d).slice(0,4)));add(C.eox(YEARS[0]))}else add([{t:'Powered by Esri. Esri, Vantor, Earthstar Geographics, and the GIS User Community',u:'https://www.esri.com'}]);
  }
  if(names)add(C.osm);return l;
}

/* ---------- layers ---------- */
const eoxUrl=y=>`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless${y==='2016'?'':'-'+y}_3857/default/g/{z}/{y}/{x}.jpg`;
async function build(x){                          // list of picture layers for one side, bottom first
  const eox=(y,dim)=>({id:'eox',who:'EOX',dim,src:{tiles:[eoxUrl(y)],maxzoom:14}}),air=k=>({id:k,who:AIR[k].by,min:k==='jp'?14:11,src:{tiles:[AIR[k].u],maxzoom:AIR[k].max,bounds:AIR[k].box,...(AIR[k].tms?{scheme:'tms'}:{})}});
  if(x.s==='world')return[eox(x.d)];
  if(x.s==='auto')return[eox(x.d),spot&&air(spot)].filter(Boolean);
  if(AIR[x.s])return[eox(YEARS[0]),air(x.s)];
  if(x.s==='scene')return[eox(YEARS[0],1),{id:'s2',who:'The Sentinel-2 file store',src:{tiles:[`tps2://${x.d}/{z}/{x}/{y}`],minzoom:6,maxzoom:14}}];
  if(x.s==='esri'){const r=(await releases()).find(r=>r.d===x.d);if(!r)throw Error('That release is not in the list');return[{id:'esri',who:'Esri',src:{tiles:[r.u.replace('{level}','{z}').replace('{row}','{y}').replace('{col}','{x}')],maxzoom:19}}]}
  const L=DAILY[x.s],{lv}=await dates(x.s),l=[{id:'gibs',who:'NASA GIBS',src:{tiles:[`${GIBS}/wmts/epsg3857/best/${L.l}/default/${x.d}/${set(lv)}/{z}/{y}/{x}.${L.f}`],maxzoom:lv}}];
  if(L.gaps)l.unshift(eox(YEARS[0],1));
  if(L.wms)l.push({id:'fire',who:'NASA GIBS fire data',src:{tiles:[`${GIBS}/wms/epsg3857/best/wms.cgi?version=1.1.1&service=WMS&request=GetMap&format=image/png&transparent=true&styles=&bbox={bbox-epsg-3857}&srs=EPSG:3857&height=256&width=256&time=${x.d}&layers=${L.wms}`],maxzoom:12}});
  return l;
}
const LAB=(id,l,o)=>({id:'nm-'+id,type:'symbol',source:'omt','source-layer':l,...o,layout:{'text-font':['Noto Sans Regular'],'text-size':12.5,'text-max-width':8,...o.layout},paint:{'text-color':FG,'text-halo-color':INK,'text-halo-width':1.5}});
const blankStyle=()=>({version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',sources:{line:{type:'geojson',data:{type:'FeatureCollection',features:[]}}},layers:[{id:'bg',type:'background',paint:{'background-color':INK}},{id:'ln0',type:'line',source:'line',filter:['==',['geometry-type'],'LineString'],paint:{'line-color':INK,'line-width':6,'line-opacity':.7}},{id:'ln',type:'line',source:'line',filter:['==',['geometry-type'],'LineString'],paint:{'line-color':FG,'line-width':2.5}},{id:'pt',type:'circle',source:'line',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':5,'circle-color':FG,'circle-stroke-color':INK,'circle-stroke-width':2}}]});
function setNames(m){
  if(!names){m.getStyle().layers.filter(l=>l.source==='omt').forEach(l=>m.removeLayer(l.id));if(m.getSource('omt'))m.removeSource('omt');return}
  if(m.getSource('omt'))return;
  m.addSource('omt',{type:'vector',url:'https://tiles.openfreemap.org/planet'});const n=['coalesce',['get','name:en'],['get','name']];
  m.addLayer({id:'nm-edge',type:'line',source:'omt','source-layer':'boundary',filter:['==',['get','admin_level'],2],paint:{'line-color':FG,'line-opacity':.65,'line-width':1}},'ln0');
  m.addLayer(LAB('road','transportation_name',{minzoom:14,layout:{'symbol-placement':'line','text-field':n}}),'ln0');
  m.addLayer(LAB('town','place',{minzoom:5,filter:['in',['get','class'],['literal',['city','town','village','suburb']]],layout:{'text-field':n}}),'ln0');
  m.addLayer(LAB('land','place',{maxzoom:6,filter:['==',['get','class'],'country'],layout:{'text-field':n}}),'ln0');
}
const tone=(m,dim)=>gray||dim?-1:0;
async function apply(m,x){
  if(!m?.tpReady)return;
  const me=m.tpSeq=(m.tpSeq||0)+1;let l;m.tpErr='';
  try{l=await build(x)}catch(e){if(me===m.tpSeq){m.tpErr=/^[A-Z]/.test(e?.message)&&!(e instanceof TypeError)?e.message:'Esri did not answer';drawInfo()}return}
  if(me!==m.tpSeq)return;
  m.tpGot=new Map(l.map(q=>[`im${me}-${q.id}`,{who:q.who,ok:0,bad:0,top:q===l.at(-1)}]));
  const old=m.getStyle().layers.filter(q=>q.source?.startsWith('im')).map(q=>q.id),under=m.getStyle().layers.find(q=>q.id.startsWith('nm-')||q.id==='ln0').id;
  for(const q of l){const id=`im${me}-${q.id}`;m.addSource(id,{type:'raster',tileSize:256,...q.src});m.addLayer({id,type:'raster',source:id,...(q.min?{minzoom:q.min}:{}),metadata:{dim:!!q.dim},paint:{'raster-fade-duration':calm()?0:180,'raster-saturation':tone(m,q.dim),'raster-brightness-max':q.dim?.4:1}},under)}
  for(const id of old){m.removeLayer(id);m.removeSource(id)}
  drawInfo();
}
const watch=m=>{
  m.on('error',e=>{const g=m.tpGot?.get(e.sourceId);if(!g||e.error?.name==='AbortError')return;g.bad++;if(e.error?.message==='gone')g.gone=1;later()});
  m.on('data',e=>{const g=m.tpGot?.get(e.sourceId);if(g&&e.tile?.state==='loaded'){g.ok++;if(g.bad)later()}});
};
let lt;const later=()=>{clearTimeout(lt);lt=setTimeout(drawInfo,250)};
const trouble=m=>{
  if(!m)return'';if(m.tpErr)return m.tpErr;const g=[...(m.tpGot?.values()||[])].filter(g=>g.bad);if(!g.length)return'';const t=g.at(-1);
  return t.gone?'That scene is no longer in the file store.':t.ok?`Some pictures from ${t.who} did not load.`:`${t.who} is not answering, or has no picture here.`;
};

/* ---------- which country is the centre in ---------- */
const inside=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>p[1])!==(r[j][1]>p[1])&&p[0]<(r[j][0]-r[i][0])*(p[1]-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c};
const beside=(p,r)=>{const k=Math.cos(p[1]*R);for(let i=1;i<r.length;i++){const ax=(r[i-1][0]-p[0])*k,ay=r[i-1][1]-p[1],bx=(r[i][0]-p[0])*k-ax,by=r[i][1]-p[1]-ay,t=Math.max(0,Math.min(1,-(ax*bx+ay*by)/(bx*bx+by*by||1)));if(Math.hypot(ax+t*bx,ay+t*by)<.18)return true}return false};
let landJob;
async function findSpot(){
  const c=map.getCenter().wrap(),z=map.getZoom(),near=Object.keys(AIR).filter(k=>{const b=AIR[k].box;return c.lng>=b[0]&&c.lng<=b[2]&&c.lat>=b[1]&&c.lat<=b[3]});let s='';
  if(z>=(near[0]==='jp'?14:11)&&near.length){
    try{land??=await(landJob??=getJSON('/data/world.json'))}catch{landJob=null}
    const p=[c.lng,c.lat],hit=(land?.features||[]).find(f=>near.some(k=>AIR[k].where.includes(f.properties?.name))&&(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).some(g=>inside(p,g[0])));
    s=hit?near.find(k=>AIR[k].where.includes(hit.properties.name)):'';
    /* The outline is coarse: a harbour or small island can fall in its sea, so there take a country within about 20 km */
    if(!s&&land&&!land.features.some(f=>(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).some(g=>inside(p,g[0]))))s=near.find(k=>land.features.some(f=>AIR[k].where.includes(f.properties?.name)&&(f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).some(g=>beside(p,g[0]))))||'';
  }
  if(s!==spot){spot=s;if(!ready)return;if(A.s==='auto')apply(map,A);if(two&&B.s==='auto')apply(map2,B);drawInfo();if(tab==='pic')drawBody()}
}

/* ---------- page ---------- */
const X='M6 6l12 12M18 6L6 18',box=div('mapbox'),box2=div('mapbox satellite-two'),info=div('satellite-info'),attr=div('satellite-credit'),panel=h('section',{className:'satellite-panel',ariaLabel:'Imagery options'}),tabs=div('satellite-tabs'),body=div('satellite-body'),head=h('h2'),sug=div('sug');
const cross=div('satellite-cross'),bar=h('div',{className:'satellite-cut',tabIndex:0}),scale=div('satellite-scale',h('span'),h('i')),ruler=div('satellite-ruler');
cross.setAttribute('aria-hidden','true');info.setAttribute('role','status');bar.append(h('span',{},pic('M9 7l-5 5 5 5M15 7l5 5-5 5','').firstChild));
for(const[k,v]of Object.entries({role:'slider','aria-label':'Compare position','aria-valuemin':0,'aria-valuemax':100,'aria-orientation':'horizontal'}))bar.setAttribute(k,v);
const find=h('input',{type:'search',placeholder:'Place or coordinates',ariaLabel:'Find a place or coordinates',autocomplete:'off',autocapitalize:'off',spellcheck:false,enterKeyHint:'search'});
const wipe=pic(X,'Clear the search',()=>{find.value='';sug.classList.remove('on');find.focus()});wipe.classList.add('wipe');
const form=h('form',{className:'msearch',onsubmit:e=>{e.preventDefault();look4()}},find,wipe,sug);form.setAttribute('role','search');
const north=pic('M12 3l4 9-4 9-4-9z','Point north',()=>map?.easeTo({bearing:0,pitch:0,duration:calm()?0:300}));north.hidden=true;
const mctl=div('mctl',div('two',pic('M12 5v14M5 12h14','Zoom in',()=>map?.zoomIn()),pic('M5 12h14','Zoom out',()=>map?.zoomOut())),north,pic('M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v4M12 18v4M2 12h4M18 12h4','Go to my position',()=>{
  if(!navigator.geolocation)return toast('This browser has no location service');navigator.geolocation.getCurrentPosition(p=>open(p.coords.latitude,p.coords.longitude,15),()=>toast('Your position was not shared'),{timeout:15000,maximumAge:60000})}));
const el=view(ID,1,div('satellite-stage',box,box2,cross,bar,div('satellite-foot',ruler,scale,attr),mctl),div('mtop',form,info),panel,tabs).el;el.classList.add('tmap','satellite');panel.append(div('satellite-head',head,pic(X,'Close',()=>shut())),body);
const TAB=[['pic','Picture','Choose a picture'],['dates','Dates','Pictures by date'],['compare','Compare','Compare two pictures'],['tools','More','More']];
tabs.setAttribute('role','group');tabs.ariaLabel='Imagery options';
for(const[k,s]of TAB){const b=btn(s,()=>{tab=tab===k?'':k;drawPanel()});b.dataset.k=k;tabs.append(b)}
const shut=()=>{const b=tabs.querySelector(`[data-k="${tab}"]`);tab='';drawPanel();b?.focus({preventScroll:true})};
addEventListener('keydown',e=>{if(e.key==='Escape'&&cur===ID&&tab&&!e.defaultPrevented&&!document.querySelector('dialog[open],#side.on'))shut()});
function drawPanel(){for(const b of tabs.children){const on=b.dataset.k===tab;b.classList.toggle('on',on);b.setAttribute('aria-expanded',on)}el.classList.toggle('satellite-open',!!tab);panel.hidden=!tab;head.textContent=TAB.find(t=>t[0]===tab)?.[2]||'';body.scrollTop=0;drawBody()}
const folds=new Set(),fold=(k,s,...x)=>{const d=kit.more(s,...x);d.open=folds.has(k);d.ontoggle=()=>folds[d.open?'add':'delete'](k);return d};
const row=(s,sub,on,f)=>{const b=h('button',{type:'button',className:'crow'+(on?' satellite-on':''),onclick:f},h('span',{textContent:s}),sub&&h('small',{textContent:sub}));b.setAttribute('aria-pressed',!!on);return b};
const sidePick=()=>two&&div('satellite-seg',...['A','B'].map(k=>{const b=btn((k==='A'?'Left: ':'Right: ')+title(k==='A'?A:B),()=>{edit=k;drawBody()},edit===k?'on':'');b.setAttribute('aria-pressed',edit===k);return b}));
const label=(s,...k)=>h('label',{className:'satellite-field'},h('span',{textContent:s}),...k);
function drawBody(){
  if(!tab)return body.replaceChildren();const top=body.scrollTop,f=document.activeElement?.closest?.('.satellite-body')&&document.activeElement.dataset.f;
  body.replaceChildren(...[tab==='pic'||tab==='dates'?sidePick():null,...PANE[tab]()].filter(Boolean));body.scrollTop=top;if(f)body.querySelector(`[data-f="${f}"]`)?.focus({preventScroll:true});
}
const PANE={
  pic(){
    const x=side(),yr=h('select',{ariaLabel:'Year of the world mosaic',onchange:()=>pickSrc(x.s==='auto'&&!spot?'auto':'world',yr.value)},...YEARS.map(y=>h('option',{value:y,textContent:y})));yr.value=YEARS.includes(x.d)?x.d:YEARS[0];yr.dataset.f='yr';
    const l=[row('Sharpest free picture here',spot?AIR[spot].res:'10 m',x.s==='auto',()=>pickSrc('auto',yr.value)),row('World mosaic','10 m, clouds removed',x.s==='world',()=>pickSrc('world',yr.value)),label('Mosaic year',yr),
      fold('air','Aerial photos by country',...Object.entries(AIR).map(([k,a])=>row(a.n,a.res,x.s===k,()=>{pickSrc(k,'');const c=map.getCenter().wrap(),b=a.box;if(c.lng<b[0]||c.lng>b[2]||c.lat<b[1]||c.lat>b[3])fit(b)})))];
    if(ESRI){const r=h('select',{ariaLabel:'Esri release date'},h('option',{value:'',textContent:'Loading releases'}));r.dataset.f='rel';releases().then(a=>{r.replaceChildren(h('option',{value:'',textContent:'Pick a release'}),...a.map(q=>h('option',{value:q.d,textContent:q.d})));r.value=x.s==='esri'?x.d:''},()=>r.replaceChildren(h('option',{value:'',textContent:'Esri did not send the list'})));r.onchange=()=>r.value&&pickSrc('esri',r.value);l.push(label('Esri World Imagery, by release date',r),say('A release date is when Esri published the map, not when the picture was taken.'))}
    return l;
  },
  dates(){
    return[div('satellite-seg',...[['scenes','Clear days, 10 m'],['day','Every day, wide view']].map(([k,s])=>{const b=btn(s,()=>{when=k;body.scrollTop=0;drawBody()},when===k?'on':'');b.setAttribute('aria-pressed',when===k);b.dataset.f='w-'+k;return b})),...(when==='day'?dayPane():scenePane())];
  },
  compare(){
    const start=()=>{
      two=!two;edit='A';if(two){solo={...A};cut=50;if(A.s==='auto'||A.s==='world'){Object.assign(B,{s:'world',d:A.d===OLD?YEARS[0]:A.d});Object.assign(A,{s:'world',d:OLD})}else{Object.assign(B,A);Object.assign(A,{s:'auto',d:YEARS[0]})}}
      else{flicker(false);Object.assign(A,solo||B);solo=null}sync()};
    if(!two)return[say('See the same place twice and drag the bar between the two pictures.'),div('row',btn('Start comparing',start,'pri'))];
    const l=[['A',A],['B',B]].map(([k,x])=>row((k==='A'?'Left: ':'Right: ')+title(x),'Change',false,()=>{edit=k;tab=DAILY[x.s]||x.s==='scene'?'dates':'pic';when=DAILY[x.s]?'day':'scenes';drawPanel()}));
    const sp=h('select',{ariaLabel:'Flicker speed',onchange:()=>{flick=+sp.value;if(flickOn)flicker(true)}},...[[1,'Change every second'],[2,'Every 2 seconds'],[4,'Every 4 seconds']].map(([v,s])=>h('option',{value:v,textContent:s})));sp.value=flick||2;sp.dataset.f='speed';
    l.push(div('row',btn('Swap sides',()=>{const a={...A};Object.assign(A,B);Object.assign(B,a);sync()}),btn('Show the other one',()=>{flicker(false);cut=cut>50?0:100;clip()}),btn('Stop comparing',start)));
    l.push(fold('flick','Flicker',...(calm()?[say('Flicker is off because motion is reduced. Use Show the other one to switch by hand.')]:[label('Speed',sp),div('row',btn(flickOn?'Stop flicker':'Start flicker',()=>{flick=+sp.value;flicker(!flickOn);drawBody()},flickOn?'on':'')),say('Flips the whole view between the two pictures, never faster than once a second.')])));
    return l;
  },
  tools(){
    const chk=(s,on,f)=>{const i=h('input',{type:'checkbox',checked:on,onchange:()=>f(i.checked)});i.dataset.f=s;return h('label',{className:'chk'},s,i)},c=map?.getCenter().wrap(),z=map?.getZoom()||2;
    return[chk('Place names and borders',names,v=>{names=v;store.set('satnames',v);each(setNames);drawInfo()}),chk('Grayscale',gray,v=>{gray=v;each(m=>m.getStyle().layers.filter(l=>l.source?.startsWith('im')).forEach(l=>m.setPaintProperty(l.id,'raster-saturation',tone(m,l.metadata?.dim))))}),
      div('row',btn('Save picture',shot),btn('Copy link',()=>put(link0(),'Link copied')),navigator.share&&btn('Share',()=>navigator.share({title:NAME,url:link0()}).catch(()=>{})),btn(measuring?'Stop measuring':'Measure distance',()=>{measuring=!measuring;if(measuring&&small())tab='';paintLine();drawPanel()},measuring?'on':'')),
      measuring&&div('row',btn('Add centre point',()=>{const p=map.getCenter().wrap();pts.push([p.lng,p.lat]);paintLine()})),
      c&&row('Centre of the map',`${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`,false,()=>put(`${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`,'Coordinates copied')),
      c&&h('h3',{textContent:'Open this place in'}),c&&div('satellite-links',window.tpPlaces?.open&&btn('Places map',()=>window.tpPlaces.open(c.lat,c.lng,z,'')),...away(c.lat,c.lng,z).map(a=>link(...a)))].filter(Boolean);
  }
};
const link0=()=>location.href.split('#')[0]+hash();
function dayPane(){
  const x=side(),k=DAILY[x.s]?x.s:'',rows=l=>l.map(q=>row(DAILY[q].n,DAILY[q].s,k===q,()=>pickDaily(q))),main=['viirs','fires','night'],rest=Object.keys(DAILY).filter(q=>!main.includes(q));if(rest.includes(k))folds.add('layers');
  const list=[...rows(main),fold('layers','More daily pictures',...rows(rest))];if(!k)return[say('The whole planet, once a day. Good for smoke, storms, floods and ice.'),...list];
  const i=h('input',{type:'date',value:x.d,max:today(),ariaLabel:'Date'}),note=say('Checking which days NASA has'),go1=d=>isDay(d)&&d<=today()&&pickSrc(k,d);i.dataset.f='date';i.onchange=()=>go1(i.value);
  const b=(s,n,f)=>{const q=btn(s,()=>go1(shift(x.d,n)));q.disabled=n>0&&x.d>=today();q.dataset.f=f;return q},late=btn('Latest',async()=>{const d=await dates(k);go1(d.full||shift(today(),-1))});late.dataset.f='late';
  dates(k).then(d=>{if(!d.ranges)return note.textContent='NASA did not send its list of days. A blank picture may mean there is none for this day.';i.min=d.first;const has=d.ranges.some(r=>x.d>=r[0]&&x.d<=r[1]);note.classList.toggle('bad',!has);note.textContent=(has?'':'NASA has no picture for this day. ')+(x.d===today()?'Today is still being filled in. ':'')+`Days run from ${nice(d.first)} to ${nice(d.last)}, in UTC.`+(DAILY[k].gaps?' The satellite passes every few days, so many days are blank here.':' Clouds are normal.')});
  return[div('satellite-days',b('Previous day',-1,'prev'),i,b('Next day',1,'next'),late),note,...list];
}
function scenePane(){
  const now=map?.getCenter().wrap(),moved=scene.at&&now&&far(scene.at,[now.lng,now.lat])>2e4;
  if(ready&&!scene.at&&!scene.busy)setTimeout(()=>tab==='dates'&&when==='scenes'&&!scene.at&&!scene.busy&&scenes());
  const c=h('input',{type:'range',min:0,max:100,step:5,value:scene.cloud,ariaLabel:'Most cloud allowed'}),cs=h('b',{textContent:scene.cloud+'%'}),d=h('input',{type:'date',value:scene.to,min:'2015-07-01',max:today(),ariaLabel:'Up to this date'}),x=side();c.dataset.f='cloud';d.dataset.f='to';
  c.oninput=()=>cs.textContent=c.value+'%';c.onchange=()=>{scene.cloud=+c.value;scenes()};d.onchange=()=>{if(isDay(d.value)&&d.value<=today()){scene.to=d.value;scenes()}};
  const l=[fold('filter','Cloud and date',label('Most cloud allowed ',cs,c),label('Up to this date',d))];
  if(moved&&!scene.busy)l.push(div('row',btn('Search here',()=>scenes(),'pri')));
  if(scene.busy&&!scene.list)l.push(kit.wait('Looking for clear pictures here'));
  if(scene.err)l.push(say(scene.err,1),div('row',btn('Try again',()=>scenes())));
  if(scene.list){
    if(!scene.list.length)l.push(say(`Nothing with ${scene.cloud}% cloud or less in this period. Allow more cloud or look further back.`));
    for(const s of scene.list){
      const on=s.s2?x.s==='scene'&&x.d===s.id:x.s==='l30'&&x.d===s.day,b=h('button',{type:'button',className:'satellite-scene'+(on?' satellite-on':''),onclick:()=>{if(map.getZoom()<10)map.jumpTo({center:scene.at,zoom:11});s.s2?pickSrc('scene',s.id):pickSrc('l30',s.day)}},s.s2?h('img',{src:sdir(s.id)+'preview.jpg',alt:'',loading:'lazy',width:64,height:64,onerror:e=>e.target.classList.add('none')}):h('i',{textContent:'30 m'}),h('span',{},h('b',{textContent:nice(s.day)}),h('small',{textContent:`${s.sat}, ${s.t.slice(11,16)} UTC`})),h('span',{className:'tag',textContent:s.cloud==null?'Cloud unknown':Math.round(s.cloud)+'% cloud'}));b.setAttribute('aria-pressed',on);b.dataset.f=s.id;l.push(b)}
    if(scene.next.slice(0,10)>'2015-07-01'){const b=btn(scene.busy?'Searching':'Look further back',()=>scenes(true));b.disabled=scene.busy;b.dataset.f='older';l.push(div('row',b))}
    l.push(say(`Found through ${scene.via}. Cloud is for the whole scene, not just your view. The small pictures show all of it.`));
  }
  return l;
}
function away(la,lo,z){
  const x=side(),f=n=>n.toFixed(5),d=x.s==='scene'?sday(x.d):DAILY[x.s]||x.s==='esri'?x.d:'',m=78271.52*Math.cos(la*R)/2**z,Z=z+1,w=m*(box.clientWidth||800)/2/111320,hh=m*(box.clientHeight||600)/2/111320,wx=w/Math.max(.05,Math.cos(la*R));
  const v=[Math.max(-180,lo-wx),Math.max(-90,la-hh),Math.min(180,lo+wx),Math.min(90,la+hh)].map(n=>n.toFixed(4)).join(',');
  return[['Google Earth',`https://earth.google.com/web/@${f(la)},${f(lo)},0a,${Math.round(Math.max(200,m*(box.clientHeight||600)*1.6))}d,35y,0h,0t,0r`],
    ['Copernicus Browser',`https://browser.dataspace.copernicus.eu/?zoom=${Math.round(Math.min(18,Z))}&lat=${f(la)}&lng=${f(lo)}&themeId=DEFAULT-THEME&datasetId=S2_L2A_CDAS&layerId=1_TRUE_COLOR`+(d?`&toTime=${encodeURIComponent(d+'T23:59:59.999Z')}&dateMode=SINGLE`:'&date=latest')],
    ['NASA Worldview',`https://worldview.earthdata.nasa.gov/?v=${v}`+(d?`&t=${d}-T00:00:00Z`:'')],
    ['Zoom Earth',`https://zoom.earth/maps/satellite/#view=${+la.toFixed(4)},${+lo.toFixed(4)},${+Math.min(18,Z).toFixed(1)}z`],
    ['Esri Wayback',`https://livingatlas.arcgis.com/wayback/#mapCenter=${f(lo)}%2C${f(la)}%2C${Math.round(Z)}`]];
}

/* ---------- actions ---------- */
const each=f=>[map,map2].filter(Boolean).forEach(m=>m.tpReady&&f(m));
function pickSrc(s,d){const x=side();x.s=s;x.d=AIR[s]?'':d;if(!ready)return;apply(edit==='B'?map2:map,x);setHash();drawInfo();drawBody()}
async function pickDaily(k){const x=side(),was=x.d,me=x.seq=(x.seq||0)+1,old=x.s;const d=await dates(k);if(x.seq!==me||(x.s!==old))return;x.seq=0;if(!two&&!DAILY[k].gaps&&map.getZoom()>9)map.jumpTo({zoom:7});if(!two&&DAILY[k].gaps&&map.getZoom()<7)map.jumpTo({zoom:9});pickSrcOn(x,k,DAILY[old]&&isDay(was)?was:d.full||shift(today(),-1))}
function pickSrcOn(x,s,d){const e=edit;edit=x===B?'B':'A';pickSrc(s,d);edit=e;drawBody()}
let sseq=0;
async function scenes(more){
  const c=more?{lng:scene.at[0],lat:scene.at[1]}:map.getCenter().wrap(),me=++sseq,to=more?new Date(Date.parse(scene.next)-1000).toISOString():scene.to+'T23:59:59Z',from=new Date(Date.parse(to)-(more||scene.cloud>=20?180:365)*DAY).toISOString().slice(0,19)+'Z';
  scene.busy=true;scene.err='';if(!more){scene.list=null;scene.at=[c.lng,c.lat]}if(tab==='dates')drawBody();let r;
  try{try{r=await searchEarth(c.lat,c.lng,from,to.slice(0,19)+'Z',scene.cloud)}catch{r=await searchFiles(c.lat,c.lng,from,to,scene.cloud)}}catch{r=null}
  if(me!==sseq)return;scene.busy=false;
  if(!r)scene.err=(more&&scene.list.length?'Older pictures did not load. ':'')+'Neither Earth Search nor the public file store answered. Try again.';
  else{const have=more?scene.list:[];scene.list=[...have,...r.list.filter(s=>!have.some(q=>q.id===s.id))];scene.via=r.via;scene.next=r.next||''}
  if(tab==='dates')drawBody();
}
function fit(b){map.fitBounds([[b[0],b[1]],[b[2],b[3]]],{padding:24,maxZoom:16,animate:!calm()})}
let gseq=0;
async function look4(){
  const q=find.value.trim(),me=++gseq;if(!q)return find.focus();const p=typeof pt==='function'&&pt(q);if(p){sug.classList.remove('on');find.blur();return open(p[0],p[1],Math.max(14,map.getZoom()))}
  sug.classList.add('on');const no=tpRules.check(q);if(no)return sug.replaceChildren(tpRules.card(no));
  sug.replaceChildren(h('p',{className:'hint',textContent:'Searching'}));
  try{
    const r=await fetch('/api/t/geo?q='+encodeURIComponent(q),{signal:AbortSignal.timeout(15000)});if(!r.ok||!/json/.test(r.headers.get('content-type')||''))throw 0;const j=await r.json();if(me!==gseq)return;if(!Array.isArray(j.results))throw 0;
    const l=j.results.filter(x=>Number.isFinite(+x.lat)&&Number.isFinite(+x.lon)&&Math.abs(x.lat)<=90&&Math.abs(x.lon)<=180&&x.lat!==null&&x.lon!==null).slice(0,8);
    sug.replaceChildren(...(l.length?l.map(x=>h('button',{type:'button',className:'crow',onclick:()=>{sug.classList.remove('on');find.value=x.name||x.label||'';const b=x.bbox;Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<b[2]&&b[1]<b[3]?fit(b):open(+x.lat,+x.lon,15)}},h('span',{textContent:x.label||x.name}),x.type&&h('small',{textContent:String(x.type).replace(/_/g,' ')}))):[h('p',{className:'hint',textContent:'No place by that name.'})]),...(j.attribution?[h('p',{className:'hint',textContent:String(j.attribution)})]:[]));
  }catch{if(me===gseq)sug.replaceChildren(h('p',{className:'hint',textContent:'Place search is not answering. Coordinates still work, such as 48.8584, 2.2945.'}))}
}
find.oninput=()=>{if(!find.value)sug.classList.remove('on')};form.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();sug.classList.remove('on');find.blur()}};

/* ---------- measuring and scale ---------- */
const far=(a,b)=>{const x=Math.sin((b[1]-a[1])*R/2)**2+Math.cos(a[1]*R)*Math.cos(b[1]*R)*Math.sin((b[0]-a[0])*R/2)**2;return 12742017.6*Math.asin(Math.min(1,Math.sqrt(x)))};
const len=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(m<1e5?2:0)+' km';
function paintLine(){
  const f=pts.map(p=>({type:'Feature',properties:{},geometry:{type:'Point',coordinates:p}}));if(pts.length>1)f.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:pts}});each(m=>m.getSource('line').setData({type:'FeatureCollection',features:f}));
  let t=0;for(let i=1;i<pts.length;i++)t+=far(pts[i-1],pts[i]);ruler.classList.toggle('on',measuring||pts.length>0);el.classList.toggle('satellite-measuring',measuring);
  ruler.replaceChildren(h('b',{textContent:pts.length>1?`${len(t)}, ${(t/1609.344).toFixed(2)} mi`:'Tap points on the map'}),btn('Undo',()=>{pts.pop();paintLine()}),btn('Clear',()=>{pts=[];measuring=false;paintLine();if(tab==='tools')drawBody()}));
}
function drawScale(){
  const c=map.getCenter(),m=78271.52*Math.cos(c.lat*R)/2**map.getZoom(),max=m*100,p=10**Math.floor(Math.log10(max)),n=(max/p>=5?5:max/p>=2?2:1)*p;scale.firstChild.textContent=n>=1000?n/1000+' km':n+' m';scale.lastChild.style.width=n/m+'px';scale.m=n;scale.px=n/m;
}

/* ---------- what is on screen ---------- */
let iseq=0;
async function taken(x){
  if(x.s==='world'||(x.s==='auto'&&!spot))return`Blend of many days in ${x.d==='2018'?'2017 and 2018':x.d==='2016'?'2016 and 2017':x.d}`;
  if(x.s==='auto'||AIR[x.s]){const a=AIR[x.s==='auto'?spot:x.s];return map.getZoom()<(a===AIR.jp?14:11)?'Zoom in for aerial photos':`Capture date unknown. ${a.by} does not send it`}
  if(DAILY[x.s])return`Taken ${nice(x.d)}, UTC day`;
  if(x.s==='scene'){const c=map.getCenter().wrap();const[f,m]=await Promise.all([cog(x.d).catch(()=>null),meta(x.d).catch(()=>null)]);return(m?`Taken ${nice(m.day)}, ${m.t.slice(11,16)} UTC by ${m.sat}${m.cloud==null?'':', '+Math.round(m.cloud)+'% cloud'}`:`Taken ${nice(sday(x.d))}`)+(f&&!onFile(f,c.lat,c.lng)?'. The centre is outside this scene':'')}
  const c=map.getCenter().wrap(),z=map.getZoom();if(z<9.5)return`Released ${nice(x.d)}. Zoom in for the capture date`;
  try{const r=(await releases()).find(r=>r.d===x.d),a=await esriTaken(r,c.lat,c.lng,z);return a?.SRC_DATE2?`Taken ${nice(iso(a.SRC_DATE2))} (${[a.NICE_DESC,a.SAMP_RES&&a.SAMP_RES+' m'].filter(Boolean).join(', ')}). Released ${nice(x.d)}`:`Capture date unknown. Released ${nice(x.d)}`}catch{return`Capture date unknown, Esri's date service did not answer. Released ${nice(x.d)}`}
}
async function drawInfo(){
  if(!map)return;const me=++iseq;
  const cr=credits();
  attr.replaceChildren(...cr.flatMap((q,i)=>[i?' · ':'',q.u?link(q.t,q.u):h('span',{textContent:q.t})]));
  const lines=other().map((x,i)=>{const t=h('small',{textContent:info.tpT?.[i]?.k===x.s+x.d?info.tpT[i].t:'Checking the date'}),e=trouble(i?map2:map);return{x,t,n:div('satellite-line',h('b',{textContent:(two?(i?'Right: ':'Left: '):'')+title(x)}),t,e&&h('small',{className:'bad',textContent:e}))}});
  info.replaceChildren(...lines.map(l=>l.n));
  const T=await Promise.all(lines.map(l=>taken(l.x)));if(me!==iseq)return;info.tpT=T.map((t,i)=>({k:lines[i].x.s+lines[i].x.d,t}));T.forEach((t,i)=>lines[i].t.textContent=t);
}

/* ---------- compare ---------- */
function clip(){
  el.classList.toggle('satellite-cmp',two);box2.style.clipPath=`inset(0 0 0 ${cut}%)`;bar.style.left=cut+'%';bar.setAttribute('aria-valuenow',Math.round(cut));bar.setAttribute('aria-valuetext',`Bar at ${Math.round(cut)} percent. Left ${title(A)}, right ${title(B)}`);
}
function flicker(on){clearInterval(flicker.t);const was=flickOn;flickOn=!!on&&two&&!calm();if(flickOn){cut=0;clip();flicker.t=setInterval(()=>{if(cur!==ID||document.hidden)return;cut=cut?0:100;clip()},Math.max(1,flick||2)*1000)}else if(was){cut=50;clip()}el.classList.toggle('satellite-flick',flickOn)}
bar.onpointerdown=e=>{flicker(false);bar.setPointerCapture(e.pointerId);bar.onpointermove=m=>{const r=box.getBoundingClientRect();cut=Math.max(0,Math.min(100,(m.clientX-r.left)/r.width*100));clip()}};
bar.onpointerup=bar.onpointercancel=()=>bar.onpointermove=null;
bar.onkeydown=e=>{const s=e.shiftKey?10:2,n={ArrowLeft:cut-s,ArrowDown:cut-s,ArrowRight:cut+s,ArrowUp:cut+s,Home:0,End:100,PageUp:cut+10,PageDown:cut-10}[e.key];if(n==null)return;e.preventDefault();flicker(false);cut=Math.max(0,Math.min(100,n));clip()};
function sync(){
  if(!ready)return;clip();
  if(two&&!map2){try{map2=make(box2,false)}catch{two=false;toast('This device cannot show two maps at once');return sync()}map2.on('load',()=>{if(!map2)return;map2.tpReady=true;setNames(map2);apply(map2,B);paintLine()});watch(map2);window.tpSatellite.map2=map2}
  else if(two&&map2.tpReady){map2.resize();map2.jumpTo(cam());apply(map2,B)}
  else if(!two&&map2){const m=map2;map2=undefined;window.tpSatellite.map2=undefined;m.remove()}   // a second map is a lot of memory on a phone
  apply(map,A);setHash();drawInfo();drawPanel();
}
const cam=()=>({center:map.getCenter(),zoom:map.getZoom(),bearing:map.getBearing(),pitch:map.getPitch()});

/* ---------- save as a picture ---------- */
const grab=m=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('slow')),4000);m.once('render',()=>{clearTimeout(t);const s=m.getCanvas(),c=h('canvas',{width:s.width,height:s.height});c.getContext('2d').drawImage(s,0,0);ok(c)});m.triggerRepaint()});
async function shot(){
  if(other().some(x=>x.s==='esri'))return toast("Esri's terms do not clearly allow saved copies, so this source cannot be saved");
  try{
    const a=await grab(map),b=two&&await grab(map2),W=a.width,k=W/box.clientWidth,c=h('canvas'),x=c.getContext('2d'),F=`${12*k}px system-ui,sans-serif`,p=map.getCenter().wrap(),T=await Promise.all(other().map(taken));
    x.font=F;const lines=[],wrap=s=>{let l='';for(const w of s.split(' ')){if(l&&x.measureText(l+' '+w).width>W-20*k){lines.push(l);l=w}else l=l?l+' '+w:w}lines.push(l)};
    other().forEach((q,i)=>wrap((two?(i?'Right: ':'Left: '):'')+title(q)+'. '+T[i]+'.'));wrap(`Centre ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}. Zoom ${map.getZoom().toFixed(1)}. Saved from Tracepoint ${today()}.`);wrap(credits().map(q=>q.t+(q.u?' ('+q.u.replace(/^https:\/\/(www\.)?|\/$/g,'')+')':'')).join('. ')+'.');
    c.width=W;c.height=a.height+(lines.length*17+14)*k;x.fillStyle=INK;x.fillRect(0,0,W,c.height);x.drawImage(a,0,0);
    if(b){const s=W*cut/100;x.save();x.beginPath();x.rect(s,0,W-s,a.height);x.clip();x.drawImage(b,0,0,W,a.height);x.restore();if(cut>0&&cut<100){x.fillStyle=FG;x.fillRect(s-k,0,2*k,a.height)}}
    x.fillStyle='#000b';x.fillRect(10*k,a.height-34*k,(scale.px+16)*k,26*k);x.fillStyle=FG;x.font=F;x.fillText(scale.firstChild.textContent,18*k,a.height-19*k);x.fillRect(18*k,a.height-14*k,scale.px*k,2*k);
    lines.forEach((l,i)=>x.fillText(l,10*k,a.height+(20+i*17)*k));
    const f=await new Promise(ok=>c.toBlob(ok,'image/png'));if(!f)throw Error();save(f,`satellite-${p.lat.toFixed(4)}_${p.lng.toFixed(4)}-${(A.s==='scene'?sday(A.d):A.d)||A.s}.png`);
  }catch{toast('The picture could not be saved. Wait for the map to finish loading and try again.')}
}

/* ---------- links ---------- */
const dir4=x=>`${x.s},${x.d||'-'}`,hash=()=>{const c=map?.getCenter().wrap()||{lat:0,lng:0};return`#${ID}=${c.lat.toFixed(5)},${c.lng.toFixed(5)},${(map?.getZoom()??2).toFixed(2)},${dir4(A)}${two?'~'+dir4(B):''}`};
const setHash=()=>{if(cur===ID&&map)history.replaceState(null,'',hash())};
function readHash(){
  if(location.hash==='#'+ID)return{};let s;try{s=decodeURIComponent(location.hash)}catch{return null}
  const m=s.match(/^#satellite=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?(?:,([a-z0-9]+)(?:,([\w-]+))?)?(?:~([a-z0-9]+),([\w-]+))?$/i);if(!m||Math.abs(m[1])>90||Math.abs(m[2])>180)return null;
  const f=(k,d)=>{if(!k)return null;d=d==='-'||!d?'':d;if((k==='auto'||k==='world')&&!d)d=YEARS[0];return okState(k,d)?{s:k,d}:null};
  return{at:[+m[1],+m[2],Math.min(20,+(m[3]||14))],a:f(m[4],m[5]),b:f(m[6],m[7]),bad:!!(m[4]&&!f(m[4],m[5]))||!!(m[6]&&!f(m[6],m[7]))};
}
let start={at:[40.7061,-74.004,small()?13.2:13.8]};   // Lower Manhattan: sharp, public domain, and known at a glance
function take(q){
  if(q.a)Object.assign(A,q.a);if(q.b){solo=null;Object.assign(B,q.b);two=true;edit='B'}else if(q.a){two=false;edit='A';flicker(false)}
  if(DAILY[A.s])when='day';else if(A.s==='scene')when='scenes';
  if(q.bad)toast('Part of that link was not understood, so the standard picture is shown');
  if(q.at){start.at=q.at;map?.jumpTo({center:[q.at[1],q.at[0]],zoom:q.at[2]})}if(ready)sync();
}

/* ---------- start ---------- */
function make(c,live){
  const m=new maplibregl.Map({container:c,style:blankStyle(),center:map?map.getCenter():[start.at[1],start.at[0]],zoom:map?map.getZoom():start.at[2],bearing:map?.getBearing()||0,pitch:map?.getPitch()||0,maxZoom:20,maxPitch:60,interactive:live,attributionControl:false,fadeDuration:calm()?0:200,pixelRatio:mode==='performance'?1:Math.min(devicePixelRatio,2),maxTileCacheSize:small()?60:200});
  if(live)m.getCanvas().ariaLabel='Satellite map. Arrow keys move, plus and minus zoom.';else m.getCanvas().tabIndex=-1;return m;
}
function init(){
  if(map)return map.resize();
  if(!window.maplibregl)return void tpMapLib().then(()=>{if(cur==='satellite')V['satellite'].show()},()=>info.replaceChildren(say('The map did not load. Check your connection, then open this page again.',1)));
  addTps();
  try{maplibregl.setWorkerUrl('/vendor/maplibre-gl-csp-worker.js');map=make(box,true)}catch{info.replaceChildren(say('This browser could not start the map. It needs WebGL.',1));return}
  window.tpSatellite.map=map;watch(map);drawScale();drawInfo();
  map.on('load',()=>{map.tpReady=true;setNames(map);Promise.race([findSpot(),new Promise(f=>setTimeout(f,1500))]).then(()=>{ready=true;sync();paintLine()})});
  map.on('move',()=>{drawScale();north.hidden=!(Math.abs(map.getBearing())>.5||map.getPitch()>1);if(two&&map2)map2.jumpTo(cam())});let mt;map.on('moveend',()=>{clearTimeout(mt);mt=setTimeout(()=>{setHash();findSpot();drawInfo();if(tab==='tools'||tab==='dates')drawBody()},150)});
  map.on('click',e=>{sug.classList.remove('on');if(!measuring)return;const p=e.lngLat.wrap();pts.push([p.lng,p.lat]);paintLine()});
}
function open(la,lo,z=14){
  la=+la;lo=+lo;z=+z;if(!(Math.abs(la)<=90&&Math.abs(lo)<=180))return false;if(!Number.isFinite(z))z=14;z=Math.max(0,Math.min(20,z));start.at=[la,lo,z];if(cur!==ID)go(ID);
  if(map){const o={center:[lo,la],zoom:z};calm()?map.jumpTo(o):map.flyTo({...o,speed:1.6})}return true;
}
window.tpSatellite={open,_test:{utm,square,tile,cog,dates,whole,readHash,AIR,DAILY,YEARS,get held(){return held},away,far,get state(){return{A:{...A},B:{...B},two,cut,spot,flickOn,tab}}}};
/* The frame gives each page the address #id and adds it to the Back list unless it is there already. Our address is longer,
   so show the short one while it looks, then put the full one back. Leaving keeps it, so Back returns to the same view. */
V[ID].show=()=>{if(/^#satellite=/.test(location.hash))history.replaceState(null,'','#'+ID);init();drawPanel();setTimeout(setHash)};
V[ID].hide=()=>flicker(false);
addEventListener('tp-mode',()=>{if(calm())flicker(false);[map,map2].forEach(m=>m?.setPixelRatio(mode==='performance'?1:Math.min(devicePixelRatio,2)));if(cur===ID)drawBody()});
addEventListener('hashchange',()=>{const q=readHash();if(q&&/^#satellite/.test(location.hash)){take(q);if(cur!==ID)go(ID)}});
new ResizeObserver(()=>{if(cur===ID&&map){map.resize();map2?.resize()}}).observe(box);

if(typeof ICON!=='undefined')ICON[ID]='M8 8l8 8M5 11l6-6 3 3-6 6zM10 16l6-6 3 3-6 6zM4 16a4 4 0 004 4M4 19.500h.01';
if(typeof MODS!=='undefined'){let g=MODS.find(x=>x[0]==='GEOSINT');if(!g)MODS.push(g=['GEOSINT',[]]);if(!g[1].some(x=>x[0]===ID))g[1].push([ID,NAME])}
if(typeof drawMods==='function')drawMods();
if(typeof ACT!=='undefined'){ACT[ID]={ask:'Coordinates, such as 48.8584, 2.2945',open:ID,run:async v=>{const p=pt(v);if(p){start.at=[p[0],p[1],15];map?.jumpTo({center:[p[1],p[0]],zoom:15});return`Ready at ${p[0]}, ${p[1]}`}
  let j;try{j=await getJSON('/api/t/geo?q='+encodeURIComponent(v))}catch{throw Error('Place search is not answering. Try coordinates.')}const r=j.results?.[0];if(!r||!Number.isFinite(+r.lat)||!Number.isFinite(+r.lon))throw Error('No place by that name');start.at=[+r.lat,+r.lon,14];map?.jumpTo({center:[+r.lon,+r.lat],zoom:14});return'Ready at '+(r.name||r.label)}}}
if(typeof VERB!=='undefined')VERB.unshift([ID,'satellite(?: view| image| imagery| picture)?(?: of| for| at)?']);
const q=readHash();if(q&&/^#satellite/.test(location.hash)){take(q);go(ID)}
})();
