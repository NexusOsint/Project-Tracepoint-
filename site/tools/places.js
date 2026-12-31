/* Places map: search, place card, nearby, links to other maps, and measuring tools.
   Loaded after tool.js and before shell.js. Separate from the camera map, whose look (.tmap classes) it shares. */
'use strict';
(()=>{
/* geo:start  Pure functions: no page, no network. test/geo.test.mjs runs this block on its own. */
const GEO=(()=>{
  const R=Math.PI/180,A=6378137,F=1/298.257223563,B=A*(1-F),E2=F*(2-F),E=Math.sqrt(E2);
  const wrap=x=>((x+540)%360+360)%360-180,okPt=(a,o)=>Number.isFinite(a)&&Number.isFinite(o)&&Math.abs(a)<=90&&Math.abs(o)<=180;
  /* ---- UTM: Krueger series, WGS84 ---- */
  const n=F/(2-F),n2=n*n,n3=n2*n,n4=n3*n,K0=.9996,AR=A/(1+n)*(1+n2/4+n4/64);
  const AL=[n/2-2*n2/3+5*n3/16+41*n4/180,13*n2/48-3*n3/5+557*n4/1440,61*n3/240-103*n4/140,49561*n4/161280],BE=[n/2-2*n2/3+37*n3/96-n4/360,n2/48+n3/15-437*n4/1440,17*n3/480-37*n4/840,4397*n4/161280];
  const BANDS='CDEFGHJKLMNPQRSTUVWX',band=la=>la<-80||la>84?null:BANDS[Math.min(19,Math.floor((la+80)/8))];
  function zoneOf(la,lo){
    let z=Math.min(60,Math.floor((lo+180)/6)+1);if(lo>=180)z=1;const b=band(la);
    if(b==='V'&&z===31&&lo>=3)z=32;
    if(b==='X'&&lo>=0&&lo<42)z=lo<9?31:lo<21?33:lo<33?35:37;
    return z;
  }
  function toUTM(la,lo,zone){
    const b=band(la);if(!b||!okPt(la,lo))return null;const z=zone||zoneOf(la,lo),l=wrap(lo-(z*6-183))*R,s=Math.sin(la*R),t=Math.sinh(Math.atanh(s)-E*Math.atanh(E*s));
    const x1=Math.atan2(t,Math.cos(l)),y1=Math.asinh(Math.sin(l)/Math.hypot(t,Math.cos(l)));let x=x1,y=y1;
    AL.forEach((a,i)=>{const j=2*(i+1);x+=a*Math.sin(j*x1)*Math.cosh(j*y1);y+=a*Math.cos(j*x1)*Math.sinh(j*y1)});
    return{zone:z,band:b,e:5e5+K0*AR*y,n:K0*AR*x+(la<0?1e7:0),south:la<0};
  }
  function fromUTM(z,south,e,N){
    if(!(z>=1&&z<=60)||!(e>=1e5&&e<1e6)||!(N>=0&&N<=1e7))return null;
    const x=(N-(south?1e7:0))/(K0*AR),y=(e-5e5)/(K0*AR);let x1=x,y1=y;
    BE.forEach((b,i)=>{const j=2*(i+1);x1-=b*Math.sin(j*x)*Math.cosh(j*y);y1-=b*Math.cos(j*x)*Math.sinh(j*y)});
    const sh=Math.sinh(y1),c=Math.cos(x1),t1=Math.sin(x1)/Math.hypot(sh,c);let t=t1;
    for(let i=0;i<8;i++){const q=Math.sinh(E*Math.atanh(E*t/Math.sqrt(1+t*t))),ti=t*Math.sqrt(1+q*q)-q*Math.sqrt(1+t*t),d=(t1-ti)/Math.sqrt(1+ti*ti)*(1+(1-E2)*t*t)/((1-E2)*Math.sqrt(1+t*t));t+=d;if(Math.abs(d)<1e-13)break}
    const la=Math.atan(t)/R,lo=wrap(z*6-183+Math.atan2(sh,c)/R);return okPt(la,lo)?{la,lo}:null;
  }
  const utmText=(la,lo)=>{const u=toUTM(la,lo);return u?`${u.zone}${u.band} ${Math.round(u.e)} ${Math.round(u.n)}`:null};
  /* ---- MGRS ---- */
  const COL=['ABCDEFGH','JKLMNPQR','STUVWXYZ'],ROW=['ABCDEFGHJKLMNPQRSTUV','FGHJKLMNPQRSTUVABCDE'];
  function toMGRS(la,lo,d=5){
    const u=toUTM(la,lo);if(!u)return null;const e=u.e+1e-6,N=u.n+1e-6,p=v=>String(Math.floor(v%1e5)).padStart(5,'0').slice(0,d);
    return`${u.zone}${u.band} ${COL[(u.zone-1)%3][Math.floor(e/1e5)-1]}${ROW[(u.zone-1)%2][Math.floor(N/1e5)%20]} ${p(e)} ${p(N)}`;
  }
  function fromMGRS(z,b,sq,ds){
    const c=COL[(z-1)%3].indexOf(sq[0])+1,r=ROW[(z-1)%2].indexOf(sq[1]),bi=BANDS.indexOf(b);if(!c||r<0||bi<0||z<1||z>60||ds.length%2||ds.length>10)return null;
    const k=ds.length/2,cell=10**(5-k),e=c*1e5+(k?+ds.slice(0,k)*cell:0)+cell/2,base=toUTM(Math.max(-80,bi*8-80),z*6-183,z).n;
    let N=r*1e5+(k?+ds.slice(k)*cell:0)+cell/2;while(N+1e5<=Math.floor(base/1e5)*1e5+1e-6)N+=2e6;
    const p=fromUTM(z,bi<10,e,N);if(!p)return null;
    const got=band(p.la)||(b==='X'&&p.la<84.01?'X':b==='C'&&p.la>-80.01?'C':null);if(!got||Math.abs(BANDS.indexOf(got)-bi)>1||(got!==b&&k>1))return null;   // a square that does not exist in that band
    return{...p,cell};
  }
  /* ---- Plus Codes (Open Location Code), Google's published method ---- */
  const OC='23456789CFGHJMPQRVWX';
  function toOLC(la,lo,len=10){
    let a=Math.floor(+((Math.min(90,Math.max(-90,la)))*2.5e7).toFixed(4))+90*2.5e7,o=Math.floor(+(lo*8.192e6).toFixed(4))+180*8.192e6,s='';
    a=Math.max(0,Math.min(a,180*2.5e7-1));o=((o%(360*8.192e6))+360*8.192e6)%(360*8.192e6);
    for(let i=0;i<5;i++){s=OC[(a%5)*4+o%4]+s;a=Math.floor(a/5);o=Math.floor(o/4)}
    for(let i=0;i<5;i++){s=OC[a%20]+OC[o%20]+s;a=Math.floor(a/20);o=Math.floor(o/20)}
    s=s.slice(0,Math.max(len,2));if(len<8)return s.padEnd(8,'0')+'+';return s.slice(0,8)+'+'+s.slice(8);
  }
  function fromOLC(code){
    const s=code.toUpperCase().replace('+','').replace(/0+$/,'');let la=-90,lo=-180,h=400,w=400;if(s.length<2)return null;
    for(let i=0;i<Math.min(10,s.length);i+=2){h/=20;w/=20;const x=OC.indexOf(s[i]),y=OC.indexOf(s[i+1]);if(x<0||y<0)return null;la+=x*h;lo+=y*w}
    for(let i=10;i<Math.min(15,s.length);i++){h/=5;w/=4;const x=OC.indexOf(s[i]);if(x<0)return null;la+=Math.floor(x/4)*h;lo+=x%4*w}
    return la>=90||lo>=180?null:{la:Math.min(90,la+h/2),lo:lo+w/2,h,w};
  }
  function nearOLC(short,la,lo){
    const s=short.toUpperCase(),miss=8-s.indexOf('+'),res=20**(2-miss/2),half=res/2,c=fromOLC(toOLC(la,lo).slice(0,miss)+s);if(!c)return null;
    if(la+half<c.la&&c.la-res>=-90)c.la-=res;else if(la-half>c.la&&c.la+res<=90)c.la+=res;
    if(lo+half<c.lo)c.lo-=res;else if(lo-half>c.lo)c.lo+=res;c.lo=wrap(c.lo);return c;
  }
  /* ---- text formats ---- */
  const dec=(la,lo,d=6)=>`${la.toFixed(d)}, ${lo.toFixed(d)}`;
  const half=(v,a,b,f)=>f(Math.abs(v))+(v<0?b:a);
  const dmsOne=v=>{const t=Math.round(v*36000);return`${Math.floor(t/36000)}°${String(Math.floor(t%36000/600)).padStart(2,'0')}'${(t%600/10).toFixed(1).padStart(4,'0')}"`};
  const ddmOne=v=>{const t=Math.round(v*6e5);return`${Math.floor(t/6e5)}°${(t%6e5/1e4).toFixed(4).padStart(7,'0')}'`};
  const dms=(la,lo)=>half(la,'N','S',dmsOne)+' '+half(lo,'E','W',dmsOne),ddm=(la,lo)=>half(la,'N','S',ddmOne)+' '+half(lo,'E','W',ddmOne);
  /* ---- reading a position out of text or a map link ---- */
  function fromLink(s){
    let u;try{u=new URL(s)}catch{return null}
    const q=u.searchParams,raw=(()=>{try{return decodeURIComponent(u.href)}catch{return u.href}})(),num='(-?\\d{1,3}(?:\\.\\d+)?)',mk=(a,o,z)=>okPt(+a,+o)&&a!==''&&o!==''&&a!=null&&o!=null?{la:+a,lo:+o,...(+z>0?{zoom:Math.min(20,+z)}:{})}:null;
    const pair=(v,flip,z)=>{const m=String(v||'').match(new RegExp('^\\s*(?:loc:)?\\s*'+num+'\\s*[,~]\\s*\\+?'+num+'\\s*(?:$|[(,~])'));return m?flip?mk(m[2],m[1],z):mk(m[1],m[2],z):null};
    const z=q.get('z')||q.get('zoom')||q.get('lvl'),ya=/(^|\.)yandex\./.test(u.hostname);let m;
    if((m=raw.match(new RegExp('!3d'+num+'!4d'+num))))return mk(m[1],m[2],17);
    if(q.has('mlat')&&q.has('mlon'))return mk(q.get('mlat'),q.get('mlon'),(raw.match(/#map=(\d+)/)||[])[1]);
    if(ya)for(const k of['whatshere[point]','panorama[point]','pt','ll']){const p=pair(q.get(k),true,z);if(p)return p}
    for(const k of['viewpoint','coordinate','q','query','cp','center','ll','sll']){const p=pair(q.get(k),false,z);if(p)return p}
    if(q.has('lat'))for(const k of['lng','lon','long'])if(q.has(k))return mk(q.get('lat'),q.get(k),z);
    if((m=raw.match(new RegExp('[#?&]map=(\\d+(?:\\.\\d+)?)/'+num+'/'+num))))return mk(m[2],m[3],m[1]);
    if((m=raw.match(new RegExp('/(?:place|search|dir)/(?:loc:)?'+num+',[\\s+]*'+num+'(?=[/?#]|$)'))))return mk(m[1],m[2]);
    if((m=raw.match(new RegExp('/@'+num+','+num+'(?:,(\\d+(?:\\.\\d+)?)z)?'))))return mk(m[1],m[2],m[3]);
    if((m=raw.match(new RegExp('#places='+num+','+num+'(?:,(\\d+(?:\\.\\d+)?))?'))))return mk(m[1],m[2],m[3]);
    return null;
  }
  const three=a=>{const[d,m,s]=[a[0],a[1]||0,a[2]||0].map(Number);return m<60&&s<60?d+m/60+s/3600:NaN};
  function parse(text){
    const s=String(text||'').replace(/[−–](?=\d)/g,'-').trim();if(!s||s.length>2000)return null;let m;
    if(/^https?:\/\//i.test(s)){const p=fromLink(s);return p?{...p,from:'map link'}:null}
    if((m=s.match(/^geo:[^?]*\?(?:.*&)?q=(-?\d+(?:\.\d+)?)(?:,|%2C)(-?\d+(?:\.\d+)?)(?:$|[(&]|%28)/i)))return okPt(+m[1],+m[2])?{la:+m[1],lo:+m[2],from:'geo link'}:null;   // Android writes geo:0,0?q=lat,lon(name)
    if((m=s.match(/^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i)))return okPt(+m[1],+m[2])?{la:+m[1],lo:+m[2],from:'geo link'}:null;
    const U=s.toUpperCase();
    if((m=U.match(/^LAT(?:ITUDE)?\s*[:=]?\s*([+-]?\d{1,2}(?:\.\d+)?)\s*°?[\s,;]*(?:LON|LNG|LONG|LONGITUDE)\s*[:=]?\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°?$/)))return okPt(+m[1],+m[2])?{la:+m[1],lo:+m[2],from:'decimal'}:null;
    if((m=s.match(/^([+-]?\d{1,2}),(\d{3,})\s*[;\s]\s*([+-]?\d{1,3}),(\d{3,})$/))){const la=+(m[1]+'.'+m[2]),lo=+(m[3]+'.'+m[4]);return okPt(la,lo)?{la,lo,from:'decimal'}:null}   // decimal commas
    if((m=U.match(/^([2-9C][2-9CFGHJMPQRV](?:[2-9CFGHJMPQRVWX]{6}\+(?:[2-9CFGHJMPQRVWX]{2,7})?|(?:[2-9CFGHJMPQRVWX]{2}){0,2}0{2,6}\+))(?:\s|$)/))&&m[1].indexOf('+')===8){const p=fromOLC(m[1]);return p?{la:p.la,lo:p.lo,from:'Plus Code'}:null}
    if((m=s.match(/^((?:[2-9CFGHJMPQRVWX]{2}){1,3}\+[2-9CFGHJMPQRVWX]{2,7})(?:[\s,]+(.+))?$/i)))return{short:m[1].toUpperCase(),near:m[2]||''};
    if((m=s.match(/^\(?\s*([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*\)?$/)))return okPt(+m[1],+m[2])?{la:+m[1],lo:+m[2],from:'decimal'}:null;
    const t=U.replace(/[°º˚'′’‘"″”“,;:]/g,' ').replace(/−/g,'-').replace(/\s+/g,' ').trim(),g='(\\d{1,3}(?:\\.\\d+)?(?: \\d{1,2}(?:\\.\\d+)?){0,2})',cut=x=>three(x.trim().split(' '));
    if((m=t.match(new RegExp(`^${g} ?([NSEW]) ?${g} ?([NSEW])$`)))||(m=t.match(new RegExp(`^([NSEW]) ?${g} ?([NSEW]) ?${g}$`)))){
      const f=/[NSEW]/.test(m[1])?[[m[1],m[2]],[m[3],m[4]]]:[[m[2],m[1]],[m[4],m[3]]],lat=f.find(x=>/[NS]/.test(x[0])),lon=f.find(x=>/[EW]/.test(x[0]));
      if(lat&&lon){const la=cut(lat[1])*(lat[0]==='S'?-1:1),lo=cut(lon[1])*(lon[0]==='W'?-1:1);return okPt(la,lo)?{la,lo,from:'degrees'}:null}
    }
    if((m=U.replace(/−/g,'-').match(/^([+-]?)(\d{1,2})[°\s]+(\d{1,2}(?:\.\d+)?)(?:['′’\s]+(\d{1,2}(?:\.\d+)?))?["″”'′’\s]*[,;]\s*([+-]?)(\d{1,3})[°\s]+(\d{1,2}(?:\.\d+)?)(?:['′’\s]+(\d{1,2}(?:\.\d+)?))?["″”'′’\s]*$/))){const la=three([m[2],m[3],m[4]])*(m[1]==='-'?-1:1),lo=three([m[6],m[7],m[8]])*(m[5]==='-'?-1:1);return okPt(la,lo)?{la,lo,from:'degrees'}:null}
    if((m=U.match(/^(\d{1,2})\s*([C-HJ-NP-X])\s*([A-HJ-NP-Z][A-HJ-NP-V])\s*(\d*)\s*(\d*)$/))&&(!m[5]||m[4].length===m[5].length)){const p=fromMGRS(+m[1],m[2],m[3],m[4]+m[5]);return p?{la:p.la,lo:p.lo,from:'MGRS',cell:p.cell}:null}
    if((m=U.match(/^(\d{1,2})(\s*)([C-HJ-NP-X])\s+(\d{6}(?:\.\d+)?)\s*M?E?[\s,]+(\d{1,8}(?:\.\d+)?)\s*M?N?$/))){
      /* "31 S" means south; "31S" is band S, which is north, when the northing fits it */
      const N=+m[5],south=m[3]==='S'?!(m[2]===''&&N>3.5e6&&N<4.5e6):m[3]<'N',p=fromUTM(+m[1],south,+m[4],N);return p?{...p,from:'UTM'}:null;
    }
    return null;
  }
  /* why a pair of plain numbers was not a position, or an empty string when it is not such a pair */
  function whyNot(text){
    const m=String(text||'').trim().replace(/−/g,'-').match(/^\(?\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*\)?$/);if(!m||okPt(+m[1],+m[2])||(!/[.,;]/.test(m[0])))return'';
    return okPt(+m[2],+m[1])?`Latitude goes first. Did you mean ${m[2]}, ${m[1]}?`:'Latitude runs from -90 to 90 and longitude from -180 to 180';
  }
  /* ---- distances on the WGS84 ellipsoid (Vincenty), falling back to a sphere where that does not settle ---- */
  function inverse(a,b){
    const L=wrap(b.lo-a.lo)*R,u1=Math.atan((1-F)*Math.tan(a.la*R)),u2=Math.atan((1-F)*Math.tan(b.la*R)),s1=Math.sin(u1),c1=Math.cos(u1),s2=Math.sin(u2),c2=Math.cos(u2);let l=L,sl,cl,ss,cs,sg,sa,ca,cm,ok=false;
    if(Math.abs(a.la-b.la)<1e-12&&Math.abs(L)<1e-14)return{m:0,az:0,az2:0};
    for(let i=0;i<200;i++){sl=Math.sin(l);cl=Math.cos(l);ss=Math.hypot(c2*sl,c1*s2-s1*c2*cl);if(!ss)return{m:0,az:0,az2:0};cs=s1*s2+c1*c2*cl;sg=Math.atan2(ss,cs);sa=c1*c2*sl/ss;ca=1-sa*sa;cm=ca>1e-12?cs-2*s1*s2/ca:0;const C=F/16*ca*(4+F*(4-3*ca)),was=l;l=L+(1-C)*F*sa*(sg+C*ss*(cm+C*cs*(2*cm*cm-1)));if(Math.abs(l)>Math.PI+.01)break;if(Math.abs(l-was)<1e-12){ok=true;break}}
    if(!ok){const h=Math.sin((b.la-a.la)*R/2)**2+Math.cos(a.la*R)*Math.cos(b.la*R)*Math.sin(L/2)**2;return{m:2*6371008.8*Math.asin(Math.min(1,Math.sqrt(h))),az:(Math.atan2(Math.sin(L)*Math.cos(b.la*R),Math.cos(a.la*R)*Math.sin(b.la*R)-Math.sin(a.la*R)*Math.cos(b.la*R)*Math.cos(L))/R+360)%360,rough:true}}
    const uu=ca*(A*A-B*B)/(B*B),a1=1+uu/16384*(4096+uu*(-768+uu*(320-175*uu))),b1=uu/1024*(256+uu*(-128+uu*(74-47*uu))),d=b1*ss*(cm+b1/4*(cs*(2*cm*cm-1)-b1/6*cm*(4*ss*ss-3)*(4*cm*cm-3)));
    return{m:B*a1*(sg-d),az:(Math.atan2(c2*sl,c1*s2-s1*c2*cl)/R+360)%360,az2:(Math.atan2(c1*sl,-s1*c2+c1*s2*cl)/R+360)%360};
  }
  function direct(p,az,m){
    const t1=(1-F)*Math.tan(p.la*R),c1=1/Math.sqrt(1+t1*t1),s1=t1*c1,sz=Math.sin(az*R),cz=Math.cos(az*R),s=Math.atan2(t1,cz),sa=c1*sz,ca=1-sa*sa,uu=ca*(A*A-B*B)/(B*B),a1=1+uu/16384*(4096+uu*(-768+uu*(320-175*uu))),b1=uu/1024*(256+uu*(-128+uu*(74-47*uu)));let g=m/(B*a1),cm,ss,cs;
    for(let i=0;i<100;i++){cm=Math.cos(2*s+g);ss=Math.sin(g);cs=Math.cos(g);const d=b1*ss*(cm+b1/4*(cs*(2*cm*cm-1)-b1/6*cm*(4*ss*ss-3)*(4*cm*cm-3))),w=g;g=m/(B*a1)+d;if(Math.abs(g-w)<1e-13)break}
    cm=Math.cos(2*s+g);ss=Math.sin(g);cs=Math.cos(g);const x=s1*ss-c1*cs*cz,la=Math.atan2(s1*cs+c1*ss*cz,(1-F)*Math.hypot(sa,x)),l=Math.atan2(ss*sz,c1*cs-s1*ss*cz),C=F/16*ca*(4+F*(4-3*ca)),L=l-(1-C)*F*sa*(g+C*ss*(cm+C*cs*(2*cm*cm-1)));
    return{la:la/R,lo:wrap(p.lo+L/R)};
  }
  /* Area inside a shape: spherical excess on the sphere with the same surface area as the Earth */
  const qa=s=>(1-E2)*(s/(1-E2*s*s)-Math.log((1-E*s)/(1+E*s))/(2*E)),QP=qa(1),RQ=A*Math.sqrt(QP/2);
  function area(l){
    if(l.length<3)return 0;let e=0;const t=l.map(p=>Math.tan(Math.asin(Math.max(-1,Math.min(1,qa(Math.sin(p.la*R))/QP)))/2));
    l.forEach((p,i)=>{const j=(i+1)%l.length,d=wrap(l[j].lo-p.lo)*R;e+=2*Math.atan2(Math.tan(d/2)*(t[i]+t[j]),1+t[i]*t[j])});
    return Math.abs(e)*RQ*RQ;
  }
  const pathLength=(l,shut)=>{let m=0;for(let i=1;i<l.length;i++)m+=inverse(l[i-1],l[i]).m;return shut&&l.length>2?m+inverse(l.at(-1),l[0]).m:m};
  /* Where two bearing lines cross. A sphere gives the first answer; four corrections on the ellipsoid sharpen it.
     Returns null when they run apart, are parallel, or only cross behind one of the observers. */
  const diff=(a,b)=>wrap(a-b);
  function cross(a,az1,b,az2){
    const v=(p)=>{const c=Math.cos(p.la*R);return[c*Math.cos(p.lo*R),c*Math.sin(p.lo*R),Math.sin(p.la*R)]},x=(p,q)=>[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];
    const gc=(p,z)=>{const la=p.la*R,lo=p.lo*R,s=Math.sin(z*R),c=Math.cos(z*R);return[Math.sin(lo)*c-Math.sin(la)*Math.cos(lo)*s,-Math.cos(lo)*c-Math.sin(la)*Math.sin(lo)*s,Math.cos(la)*s]};
    const base=inverse(a,b);if(base.m<.5)return null;const c=x(gc(a,az1),gc(b,az2)),len=Math.hypot(...c);if(len<1e-7)return null;
    for(const k of[1,-1]){
      const w=c.map(y=>y*k/len);let p={la:Math.atan2(w[2],Math.hypot(w[0],w[1]))/R,lo:Math.atan2(w[1],w[0])/R};
      const off=q=>[diff(inverse(a,q).az,az1),diff(inverse(b,q).az,az2)];
      if(off(p).some(d=>Math.abs(d)>90))continue;
      for(let i=0;i<8;i++){const h=1e-5,f=off(p),fa=off({la:p.la+h,lo:p.lo}),fo=off({la:p.la,lo:p.lo+h}),j=[(fa[0]-f[0])/h,(fo[0]-f[0])/h,(fa[1]-f[1])/h,(fo[1]-f[1])/h],D=j[0]*j[3]-j[1]*j[2];if(!Number.isFinite(D)||Math.abs(D)<1e-12)break;const da=(f[0]*j[3]-f[1]*j[1])/D,dn=(f[1]*j[0]-f[0]*j[2])/D;if(Math.abs(da)>2||Math.abs(dn)>5)break;p={la:p.la-da,lo:wrap(p.lo-dn)};if(Math.abs(da)+Math.abs(dn)<1e-9)break}
      if(!okPt(p.la,p.lo)||off(p).some(d=>Math.abs(d)>.01))continue;
      const m1=inverse(a,p).m,m2=inverse(b,p).m;if(m1>5e6||m2>5e6)return null;return{...p,m1,m2};
    }
    return null;
  }
  const ring=(p,m,k=96)=>[...Array(k+1)].map((_,i)=>direct(p,i%k*360/k,m));
  /* ---- sunrise and sunset from a function giving the sun's height ---- */
  function sunTimes(alt,start,hours=24){
    const step=6e5,edge=-.833,end=start+hours*36e5,o={rise:null,set:null};let t=start,a=alt(t);const first=a;
    while(t<end){const u=Math.min(end,t+step),b=alt(u);if((a<edge)!==(b<edge)){let x=t,y=u;while(y-x>1000){const m=(x+y)/2;(alt(m)<edge)===(a<edge)?x=m:y=m}const k=a<edge?'rise':'set';o[k]??=y}t=u;a=b}
    if(o.rise===null&&o.set===null)o.always=first<edge?'down':'up';return o;
  }
  /* start of the local calendar day in a named time zone, as a UTC time */
  function dayStart(now,zone){
    const off=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'}).formatToParts(t).map(x=>[x.type,+x.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(t/1000)*1000};
    const l=now+off(now),mid=l-((l%864e5)+864e5)%864e5;let t=mid-off(now);t=mid-off(t);return t;
  }
  /* ---- pins in and out ---- */
  const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const when=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toISOString():'1970-01-01T00:00:00.000Z'};
  const out={
    geojson:l=>JSON.stringify({type:'FeatureCollection',features:l.map(p=>({type:'Feature',properties:{name:p.name,description:p.note||'',time:when(p.at)},geometry:{type:'Point',coordinates:[p.lo,p.la]}}))},null,1),
    kml:l=>`<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Tracepoint pins</name>\n${l.map(p=>`<Placemark><name>${xml(p.name)}</name><description>${xml(p.note)}</description><TimeStamp><when>${when(p.at)}</when></TimeStamp><Point><coordinates>${p.lo},${p.la}</coordinates></Point></Placemark>`).join('\n')}\n</Document></kml>\n`,
    gpx:l=>`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Tracepoint" xmlns="http://www.topografix.com/GPX/1/1">\n${l.map(p=>`<wpt lat="${p.la}" lon="${p.lo}"><time>${when(p.at)}</time><name>${xml(p.name)}</name><desc>${xml(p.note)}</desc></wpt>`).join('\n')}\n</gpx>\n`
  };
  function readPins(text,Dom=globalThis.DOMParser){
    const l=[];let skipped=0;const s=v=>String(v??'').replace(/[\u0000-\u001f\u007f]+/g,' ').trim(),num=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()?+v:NaN,put=(la,lo,name,note,at)=>{la=num(la);lo=num(lo);if(!okPt(la,lo)){skipped++;return}l.push({la:+la.toFixed(7),lo:+lo.toFixed(7),name:s(name).slice(0,80)||'Imported pin',note:String(note??'').trim().slice(0,1000),at:Date.parse(at)||Date.now()})};
    if(/^\s*[{[]/.test(text)){
      const walk=(g,p,d=0)=>{if(!g||d>5)return;if(g.type==='FeatureCollection')(g.features||[]).forEach(f=>walk(f,p,d+1));else if(g.type==='Feature')walk(g.geometry,g.properties||{},d+1);else if(g.type==='Point'&&Array.isArray(g.coordinates)&&g.coordinates.length>1)put(g.coordinates[1],g.coordinates[0],p.name??p.title,p.description??p.note??p.desc,p.time);else if(g.type==='MultiPoint')(g.coordinates||[]).forEach(c=>put(c?.[1],c?.[0],p.name??p.title,p.description??p.note??p.desc,p.time));else if(g.type==='GeometryCollection')(g.geometries||[]).forEach(x=>walk(x,p,d+1));else skipped++};
      const j=JSON.parse(text);if(!j||typeof j.type!=='string')throw Error('That file is not GeoJSON');walk(j,{});
    }else{
      const d=new Dom().parseFromString(text,'text/xml');if(d.getElementsByTagName('parsererror').length)throw Error('That file could not be read');
      const one=(e,t)=>e.getElementsByTagNameNS('*',t)[0]?.textContent,root=d.documentElement.localName.toLowerCase();
      if(root==='gpx'){for(const w of d.getElementsByTagNameNS('*','wpt'))put(w.getAttribute('lat'),w.getAttribute('lon'),one(w,'name'),one(w,'desc')||one(w,'cmt'),one(w,'time'));skipped+=d.getElementsByTagNameNS('*','trk').length+d.getElementsByTagNameNS('*','rte').length}
      else if(root==='kml'){for(const m of d.getElementsByTagNameNS('*','Placemark')){const pt=m.getElementsByTagNameNS('*','Point')[0],c=pt&&one(pt,'coordinates')?.trim().split(',');c&&c.length>1?put(c[1],c[0],one(m,'name'),one(m,'description'),one(m,'when')):skipped++}}
      else throw Error('Use a GeoJSON, KML or GPX file');
    }
    return{pins:l,skipped};
  }
  /* ---- the same spot in other maps. "own" marks link formats the service does not document. ---- */
  function links(la,lo,z,name=''){
    const a=+la.toFixed(6),o=+lo.toFixed(6),e=encodeURIComponent,zi=Math.max(2,Math.min(19,Math.round(z)||15)),alt=Math.max(150,Math.round(3.5e7*Math.cos(la*R)/2**zi)),t=e((name||'Point').replace(/[_~]/g,' ').slice(0,60));
    return[
      ['Street level',[
        ['Google Street View',`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${a}%2C${o}`],
        ['Apple Look Around',`https://maps.apple.com/look-around?coordinate=${a},${o}`],
        ['Yandex panorama',`https://yandex.com/maps/?panorama%5Bpoint%5D=${o}%2C${a}`],
        ['Panoramax',`https://api.panoramax.xyz/?focus=map&map=${zi}/${a}/${o}`],
        ['Mapillary',`https://www.mapillary.com/app/?lat=${a}&lng=${o}&z=${zi}`,true],
        ['KartaView',`https://kartaview.org/map/@${a},${o},${zi}z`,true]]],
      ['Maps and satellite',[
        ['Google Maps',`https://www.google.com/maps/search/?api=1&query=${a}%2C${o}`],
        ['Google satellite',`https://www.google.com/maps/@?api=1&map_action=map&center=${a}%2C${o}&zoom=${zi}&basemap=satellite`],
        ['Google Earth',`https://earth.google.com/web/@${a},${o},0a,${alt}d,35y,0h,0t,0r`,true],
        ['Apple Maps',`https://maps.apple.com/place?coordinate=${a},${o}&name=${t}`],
        ['Bing Maps',`https://www.bing.com/maps/default.aspx?cp=${a}~${o}&lvl=${zi}&style=r&sp=point.${a}_${o}_${t}`],
        ['Bing bird’s eye',`https://www.bing.com/maps/default.aspx?cp=${a}~${o}&lvl=${zi}&style=o`],
        ['OpenStreetMap',`https://www.openstreetmap.org/?mlat=${a}&mlon=${o}#map=${zi}/${a}/${o}`],
        ['Yandex Maps',`https://yandex.com/maps/?ll=${o}%2C${a}&z=${zi}&pt=${o}%2C${a}&l=map`],
        ['Yandex satellite',`https://yandex.com/maps/?ll=${o}%2C${a}&z=${zi}&pt=${o}%2C${a}&l=sat`],
        ['Copernicus Browser',`https://browser.dataspace.copernicus.eu/?zoom=${Math.min(16,zi)}&lat=${a}&lng=${o}`,true]]]
    ];
  }
  return{wrap,okPt,whyNot,toUTM,fromUTM,utmText,toMGRS,fromMGRS,toOLC,fromOLC,nearOLC,dec,dms,ddm,parse,inverse,direct,area,pathLength,cross,ring,sunTimes,dayStart,out,readPins,links};
})();
/* geo:end */
if(typeof view!=='function'||typeof V!=='object'||V.places)return;

/* Open-Meteo gives elevation and time zone. Its free service is for non-commercial use only, so if the site ever
   earns money (ads, paid features), empty this constant or buy their plan. Empty: those two lines disappear. */
const METEO='https://api.open-meteo.com/v1/forecast';

/* ---------- small helpers ---------- */
const add=(p,...k)=>{p.append(...k.flat(9).filter(x=>x!=null&&x!==false&&x!==''&&x!==0));return p},div=(c,...k)=>add(h('div',{className:c}),...k);
const calm=()=>mode==='performance'||matchMedia('(prefers-reduced-motion:reduce)').matches;
const pic=(d,s,f)=>{const b=h('button',{type:'button',className:'mi',ariaLabel:s,title:s,onclick:f}),v=document.createElementNS('http://www.w3.org/2000/svg','svg'),p=document.createElementNS(v.namespaceURI,'path');v.setAttribute('viewBox','0 0 24 24');v.setAttribute('aria-hidden','true');p.setAttribute('d',d);v.append(p);b.append(v);return b};
const link=(s,u,note)=>{const a=h('a',{className:'places-go',target:'_blank',rel:'noopener noreferrer'},h('span',{textContent:s}),note&&h('small',{textContent:note}));if(/^https:\/\//.test(u))a.href=u;return a};
const far=m=>m<1000?`${m<10?m.toFixed(1):Math.round(m)} m`:`${(m/1000).toFixed(m<1e5?2:0)} km`,feet=m=>m<1609?`${Math.round(m*3.28084).toLocaleString()} ft`:`${(m/1609.344).toFixed(m<161e3?2:0)} miles`;
const size2=a=>a<1e5?`${Math.round(a).toLocaleString()} m²`:`${(a/1e6).toLocaleString(undefined,{maximumFractionDigits:a<1e7?3:1})} km²`,acres=a=>a<2.59e6?`${(a/4046.856).toLocaleString(undefined,{maximumFractionDigits:a<4e4?2:0})} acres`:`${(a/2589988.11).toLocaleString(undefined,{maximumFractionDigits:1})} square miles`;
const NAMES8=['north','north-east','east','south-east','south','south-west','west','north-west'],toward=d=>`${d.toFixed(1)}° (${NAMES8[Math.round(d/45)%8]})`;
const clip=async s=>{try{await navigator.clipboard.writeText(s);toast('Copied')}catch{toast('This browser blocked copying. Select the text instead.')}};
const say=(s,bad)=>h('p',{className:'state'+(bad?' bad':''),textContent:s});
const ask=async(u,ms=26000)=>{                    // keeps the server's own words about what failed
  let r;try{r=await fetch(u,{signal:AbortSignal.timeout(ms)})}catch(e){throw Error(e?.name==='TimeoutError'?'That took too long. Try again.':'No connection. Check your signal and try again.')}
  let d;try{d=await r.json()}catch{throw Error('The answer could not be read. Try again.')}
  if(!r.ok||d?.error)throw Object.assign(Error((d?.error||'No answer')+(/[.!?]$/.test(d?.error||'')?'':'.')),{direct:d?.direct});return d;
};
/* When our server is turned away, ask Overpass once from this device. The server supplies the fixed query and the tags to read. */
async function nearDirect({query,tags,cap},r){
  const x=await fetch('https://overpass.private.coffee/api/interpreter?data='+encodeURIComponent(query),{signal:AbortSignal.timeout(12000)});if(!x.ok)throw Error('no answer');
  const d=await x.json(),n={},ids=new Set(),results=[],s=(v,l)=>typeof v==='string'?v.trim().slice(0,l):'';if(!Array.isArray(d.elements))throw Error('no answer');
  for(const e of d.elements){
    const t=e.tags||{},lat=e.lat??e.center?.lat,lon=e.lon??e.center?.lon,id=e.type+'/'+e.id;let kind,type;
    for(const k in tags)for(const g in tags[k])if(!kind&&tags[k][g].includes(t[g])){kind=k;type=t[g]}
    if(!kind||!Number.isFinite(lat)||!Number.isFinite(lon)||ids.has(id))continue;ids.add(id);n[kind]=(n[kind]||0)+1;if(n[kind]>cap)continue;
    const info={};for(const[g,w]of[['operator','Operator'],['network','Network'],['height','Height'],['surveillance:type','Device'],['camera:type','Camera'],['camera:direction','Points to']])if(t[g])info[w]=s(t[g],80).replace(/_/g,' ');
    results.push({id,kind,type:type==='surveillance'?'CCTV device':type.replace(/_/g,' '),name:s(t['name:en']||t.name,120),lat,lon,info});
  }
  if(d.remark&&!results.length)throw Error('ran out of time');
  return{results,capped:Object.keys(n).filter(k=>n[k]>cap),partial:!!d.remark,radius:r,source:'Overpass API by Private.coffee',attribution:'© OpenStreetMap contributors, ODbL'};
}

/* ---------- map ---------- */
const box=div('mapbox'),panel=h('aside',{className:'cam plain',ariaLabel:'Place details'}),sug=div('sug'),tipB=div('places-tip'),hud=div('places-hud');for(const e of[hud,sug])e.setAttribute('role','status');
let map,ready=false,at=null,mark=null,dots=[],tool=null,path=[],shut=false,circle=null,bear={a:{p:null,az:null},b:{p:null,az:null},err:2},pins=(l=>Array.isArray(l)?l.filter(p=>p&&GEO.okPt(p.la,p.lo)).map(p=>({id:String(p.id),la:p.la,lo:p.lo,name:String(p.name||'Unnamed pin'),note:String(p.note||''),at:Number.isFinite(p.at)?p.at:0})):[])(store.get('places_pins',[])),panelKind='';
const EMPTY={type:'FeatureCollection',features:[]},Pt=(p,k,o={})=>({type:'Feature',properties:{k,...o},geometry:{type:'Point',coordinates:[p.lo,p.la]}});
/* keeps a line that crosses the 180 degree meridian in one piece */
const run=l=>{let last=null;return l.map(p=>{let x=p.lo;if(last!==null){while(x-last>180)x-=360;while(x-last<-180)x+=360}last=x;return[x,p.la]})};
const Ln=(l,k,o={})=>({type:'Feature',properties:{k,...o},geometry:{type:'LineString',coordinates:run(l)}}),Pg=(l,k)=>({type:'Feature',properties:{k},geometry:{type:'Polygon',coordinates:[run([...l,l[0]])]}});
const arc=(a,b)=>{const g=GEO.inverse(a,b),k=Math.min(64,Math.max(1,Math.ceil(g.m/5e4)));return g.rough?[a,b]:[a,...[...Array(k-1)].map((_,i)=>GEO.direct(a,g.az,g.m*(i+1)/k)),b]};
function draw(){
  if(!ready)return;const f=[];
  if(circle){const l=GEO.ring(circle.p,circle.m);f.push(Pg(l.slice(0,-1),'fill'),Ln(l,'line'))}
  if(path.length){const l=path.flatMap((p,i)=>i?arc(path[i-1],p).slice(1):[p]);if(shut&&path.length>2)f.push(Pg([...l,...arc(path.at(-1),path[0]).slice(1,-1)],'fill'),Ln([...l,...arc(path.at(-1),path[0]).slice(1)],'line'));else if(path.length>1)f.push(Ln(l,'line'));path.forEach((p,i)=>f.push(Pt(p,'corner',{t:String(i+1)})))}
  if(tool==='a'||tool==='b'||panelKind==='bear'){
    const x=fix();for(const[k,s,m]of[['a','A',x?.m1],['b','B',x?.m2]]){const b=bear[k];if(!b.p)continue;f.push(Pt(b.p,'corner',{t:s}));if(b.az!=null){const L=m?m*1.25:3e4;f.push(Ln([...Array(25)].map((_,i)=>i?GEO.direct(b.p,b.az,L*i/24):b.p),'line'))}}
    if(x){const s=spread();if(s)f.push(Pg(s,'fill'));f.push(Pt(x,'hit',{t:'Crossing'}))}
  }
  dots.forEach((d,i)=>f.push(Pt(d,'dot',{i,t:d.name||''})));
  pins.forEach(p=>f.push(Pt(p,'pin',{id:p.id,t:p.name})));
  if(mark)f.push(Pt(mark,'mark'));
  map.getSource('places').setData({type:'FeatureCollection',features:f});
}
/* Every grey on the map is a step between the page's own background and text colours */
const css=n=>getComputedStyle(document.body).getPropertyValue(n).trim(),rgb=c=>{const x=h('canvas',{width:1,height:1}).getContext('2d');x.fillStyle=c;x.fillRect(0,0,1,1);return[...x.getImageData(0,0,1,1).data].slice(0,3)};
function style(){
  const lo=rgb(css('--bg')),hi=rgb(css('--fg')),g=t=>`rgb(${lo.map((v,i)=>Math.round(v+(hi[i]-v)*t)).join(',')})`,BG=g(0),FG=g(1),INK=css('--ink'),K={sea:BG,land:g(.075),park:g(.105),edge:g(.2)};
  const text=(id,o)=>({id,type:'symbol',...o,layout:{'text-font':['Noto Sans Regular'],'text-size':12,'text-max-width':8,...o.layout},paint:{'text-color':g(.68),'text-halo-color':BG,'text-halo-width':1.4,...o.paint}}),v=(id,l,o)=>({id,source:'omt','source-layer':l,...o}),nm=['coalesce',['get','name:en'],['get','name']],is=(...a)=>['in',['get','class'],['literal',a]],k=(...a)=>['in',['get','k'],['literal',a]];
  const roads=[['5',13,g(.2),[12,.4,15,3,18,16],['minor','service','track']],['4',11,g(.25),[10,.4,14,3,18,20],['tertiary']],['3',10,g(.31),[9,.4,14,4,18,24],['secondary']],['2',8,g(.39),[7,.4,13,3.4,18,28],['primary']],['1',5,g(.52),[5,.4,12,3,18,32],['motorway','trunk']]];
  return{version:8,projection:{type:'globe'},sky:{'atmosphere-blend':0},glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources:{omt:{type:'vector',url:'https://tiles.openfreemap.org/planet'},places:{type:'geojson',data:EMPTY}},layers:[
    {id:'bg',type:'background',paint:{'background-color':['interpolate',['linear'],['zoom'],1,g(.15),6,K.land]}},
    v('parks','park',{type:'fill',minzoom:8,paint:{'fill-color':K.park}}),v('green','landcover',{type:'fill',minzoom:9,filter:is('wood','grass'),paint:{'fill-color':K.park}}),v('water','water',{type:'fill',paint:{'fill-color':K.sea,'fill-outline-color':K.edge}}),v('stream','waterway',{type:'line',minzoom:11,paint:{'line-color':BG,'line-width':1.4}}),
    v('air','aeroway',{type:'line',minzoom:11,filter:['==',['geometry-type'],'LineString'],paint:{'line-color':g(.27),'line-width':['interpolate',['exponential',1.5],['zoom'],11,1,16,14]}}),
    v('rail','transportation',{type:'line',minzoom:11,filter:is('rail','transit'),paint:{'line-color':g(.27),'line-dasharray':[3,2]}}),v('paths','transportation',{type:'line',minzoom:15,filter:is('path'),paint:{'line-color':g(.27),'line-dasharray':[2,2]}}),
    ...roads.map(([r,z,c,w,cl])=>v('road'+r,'transportation',{type:'line',minzoom:z,filter:is(...cl),layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':c,'line-width':['interpolate',['exponential',1.5],['zoom'],...w]}})),
    v('buildings','building',{type:'fill',minzoom:14,paint:{'fill-color':g(.14),'fill-outline-color':g(.24)}}),
    v('borders','boundary',{type:'line',filter:['all',['<=',['get','admin_level'],2],['!=',['get','maritime'],1]],paint:{'line-color':g(.4),'line-width':1}}),v('regions','boundary',{type:'line',minzoom:4,filter:['==',['get','admin_level'],4],paint:{'line-color':g(.24),'line-width':.8,'line-dasharray':[3,2]}}),
    {id:'p-fill',type:'fill',source:'places',filter:k('fill'),paint:{'fill-color':FG,'fill-opacity':.13}},{id:'p-line',type:'line',source:'places',filter:k('line'),layout:{'line-join':'round'},paint:{'line-color':FG,'line-width':2.4}},
    text('names',v('names','transportation_name',{minzoom:12.5,layout:{'symbol-placement':'line','text-field':nm,'text-size':['interpolate',['linear'],['zoom'],13,11,18,15]}})),
    text('poi',v('poi','poi',{minzoom:14.5,filter:['has','name'],layout:{'text-field':nm,'text-size':11.5,'symbol-sort-key':['coalesce',['get','rank'],99],'text-optional':false},paint:{'text-color':g(.76)}})),
    text('towns',v('towns','place',{minzoom:4,maxzoom:15,filter:is('city','town','suburb','village'),layout:{'text-field':nm,'text-size':13,'symbol-sort-key':['coalesce',['get','rank'],99]}})),text('countries',v('countries','place',{maxzoom:6,filter:is('country'),layout:{'text-field':nm}})),
    {id:'p-dot',type:'circle',source:'places',filter:k('dot'),paint:{'circle-radius':6,'circle-color':INK,'circle-stroke-color':FG,'circle-stroke-width':2}},
    {id:'p-corner',type:'circle',source:'places',filter:k('corner'),paint:{'circle-radius':10,'circle-color':FG,'circle-stroke-color':INK,'circle-stroke-width':1.5}},
    {id:'p-pin',type:'circle',source:'places',filter:k('pin','hit'),paint:{'circle-radius':8,'circle-color':FG,'circle-stroke-color':INK,'circle-stroke-width':3}},
    {id:'p-mark',type:'circle',source:'places',filter:k('mark'),paint:{'circle-radius':14,'circle-color':'rgba(0,0,0,0)','circle-stroke-color':FG,'circle-stroke-width':3}},
    text('p-num',{source:'places',filter:k('corner'),layout:{'text-field':['get','t'],'text-allow-overlap':true,'text-ignore-placement':true},paint:{'text-color':INK,'text-halo-width':0}}),
    text('p-name',{source:'places',filter:['all',k('pin','dot','hit'),['!=',['get','t'],'']],layout:{'text-field':['get','t'],'text-anchor':'left','text-offset':[1.1,0],'text-optional':true,'text-size':13},paint:{'text-color':FG,'text-halo-width':2}})]};
}
/* how much of the map the open panel covers, so a place lands in the part you can see */
const pad=()=>{const on=panel.classList.contains('on'),H=V.places.el.clientHeight;return narrow()?{top:on?0:60,left:0,right:0,bottom:on?Math.min(panel.offsetHeight,Math.round(H*.6)):0}:{top:0,left:0,bottom:0,right:on?panel.offsetWidth+12:0}};
const gotoPt=(p,z,soft)=>{const o={center:[p.lo,p.la],zoom:z??Math.max(map.getZoom(),14),padding:pad()};calm()?map.jumpTo(o):soft?map.easeTo({...o,duration:350}):map.flyTo({...o,speed:1.6,curve:1.5,maxDuration:4000})};
const spot=()=>{if(!map)return{la:0,lo:0};const c=map.getCenter();return{la:c.lat,lo:GEO.wrap(c.lng)}};
let tileWarn=false;
function init(){
  if(map)return true;if(!window.maplibregl){tpMapLib().then(()=>{if(cur==='places')V['places'].show()},()=>box.replaceChildren(h('p',{className:'places-none',textContent:'The map did not load. Check your connection, then open this page again.'})));return false}if(0){box.replaceChildren(h('p',{className:'places-none',textContent:'The map did not load. Refresh the page.'}));return false}
  try{
    maplibregl.setWorkerUrl('/vendor/maplibre-gl-csp-worker.js');const v=store.get('places_view',null),ok=Array.isArray(v)&&GEO.okPt(v[0],v[1])&&v[2]>=0&&v[2]<=22;
    map=new maplibregl.Map({container:box,style:style(),center:ok?[v[1],v[0]]:[0,30],zoom:ok?v[2]:narrow()?1.1:1.9,maxPitch:60,maxZoom:20,clickTolerance:6,attributionControl:false,fadeDuration:calm()?0:200,pixelRatio:mode==='performance'?1:Math.min(devicePixelRatio,2)});
  }catch{map=null;box.replaceChildren(h('p',{className:'places-none',textContent:'This browser cannot draw the map (WebGL is off). Search and coordinates still work.'}));return false}
  api.map=map;map.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-left');map.addControl(new maplibregl.ScaleControl({maxWidth:110}),'bottom-right');
  if(narrow())setTimeout(()=>{const a=V.places.el.querySelector('.maplibregl-ctrl-attrib');a?.classList.remove('maplibregl-compact-show');a?.removeAttribute('open')},6000);
  map.on('load',()=>{ready=true;draw()});
  map.on('error',e=>{if(!tileWarn&&/omt|openfreemap/.test((e.sourceId||'')+(e.error?.url||'')+(e.error?.message||''))){tileWarn=true;toast('OpenFreeMap did not answer, so parts of the map may be blank')}});
  map.on('moveend',()=>{const p=spot();store.set('places_view',[+p.la.toFixed(5),+p.lo.toFixed(5),+map.getZoom().toFixed(2)])});
  map.on('rotate',()=>north.hidden=Math.abs(map.getBearing())<1&&map.getPitch()<1);map.on('pitch',()=>north.hidden=Math.abs(map.getBearing())<1&&map.getPitch()<1);
  /* long press (touch) or right click opens a card anywhere. "eat" swallows the click that some phones send when the finger lifts. */
  let hold=0,held=0,eat=false,single=0;const here=e=>({la:e.lngLat.lat,lo:GEO.wrap(e.lngLat.lng)}),off=()=>clearTimeout(hold),press=e=>{off();eat=false;const o=e.originalEvent;if(tool||o?.touches?.length>1)return;const p=here(e);hold=setTimeout(()=>{held=Date.now();eat=true;openAt(p)},550)};
  map.on('touchstart',press);for(const e of['touchend','touchcancel','dragstart','zoomstart','rotatestart','pitchstart'])map.on(e,off);
  map.on('touchmove',e=>{if(e.originalEvent?.touches?.length!==1)off()});
  map.on('contextmenu',e=>{off();if(!tool&&Date.now()-held>1200){held=Date.now();openAt(here(e))}});
  for(const e of['dblclick','zoomstart','dragstart'])map.on(e,()=>clearTimeout(single));
  let lastTap={t:0};
  map.on('click',e=>{
    off();clearTimeout(single);sug.classList.remove('on');if(eat){eat=false;return}const p=here(e);
    if(tool){const now=Date.now(),twin=now-lastTap.t<350&&Math.hypot(e.point.x-lastTap.x,e.point.y-lastTap.y)<14;lastTap={t:now,x:e.point.x,y:e.point.y};return twin?undefined:tapTool(p)}
    const r=11,b=[[e.point.x-r,e.point.y-r],[e.point.x+r,e.point.y+r]],hit=l=>ready&&map.getLayer(l)?map.queryRenderedFeatures(b,{layers:[l]})[0]:null;let f=hit('p-pin');
    if(f?.properties.k==='pin'){const q=pins.find(x=>x.id===f.properties.id);if(q)return openAt(q,{name:q.name,pin:q.id})}
    if(f?.properties.k==='hit'){const x=fix();if(x)return openAt(x,{name:'Bearing crossing'})}
    if((f=hit('p-dot'))&&dots[f.properties.i])return openDot(dots[f.properties.i]);
    if((f=hit('poi'))&&f.geometry.type==='Point')return openAt({la:f.geometry.coordinates[1],lo:f.geometry.coordinates[0]},{name:f.properties['name:en']||f.properties.name});
    single=setTimeout(()=>openAt(p),260);          // waits, so a double tap can zoom instead
  });
  for(const l of['p-pin','p-dot','poi']){map.on('mouseenter',l,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',l,()=>map.getCanvas().style.cursor='')}
  return true;
}

/* ---------- panel ---------- */
let seq=0;
/* on a phone the panel is a sheet: drag the bar, or tap it, to make it taller or shorter */
let moved=false,gy=null;const tall=on=>panel.classList.toggle('tall',on);
const grabB=h('button',{type:'button',className:'grab',ariaLabel:'Make this panel taller or shorter',onclick(){if(!moved)tall(!panel.classList.contains('tall'));moved=false}});
grabB.onpointerdown=e=>{gy=e.clientY;moved=false;grabB.setPointerCapture(e.pointerId)};
grabB.onpointermove=e=>{if(gy==null)return;const d=e.clientY-gy;if(Math.abs(d)>7)moved=true;if(moved){panel.style.transition='none';panel.style.transform=`translateY(${Math.max(d,-24)}px)`}};
grabB.onpointerup=grabB.onpointercancel=e=>{if(gy==null)return;const d=e.clientY-gy;gy=null;panel.style.transition=panel.style.transform='';if(!moved||e.type==='pointercancel')return;if(d<-36)tall(true);else if(d>70)panel.classList.contains('tall')?tall(false):close()};
function show(kind,top,...k){panelKind=kind;panel.classList.remove('tall');panel.classList.toggle('places-card',kind==='place');panel.replaceChildren(grabB,add(div('cfix'),top),add(div('cbody'),...k));panel.classList.add('on');sug.classList.remove('on');if(tipB.isConnected){tipB.remove();store.set('places_known',1)}draw()}
function close(){const was=panel.classList.contains('on');seq++;clearTimeout(revT);clearInterval(clockT);panel.classList.remove('on','tall');panelKind='';at=null;mark=null;if(dots[0]?.full)dots=[];draw();if(was&&map&&cur==='places'&&!map.isMoving())map.easeTo({padding:pad(),duration:calm()?0:300})}
const head=(s,sub)=>div('phead',div('',h('h2',{textContent:s}),sub&&(sub instanceof Node?sub:h('p',{textContent:sub}))),pic('M6 6l12 12M18 6L6 18','Close',close));
const more=(s,...k)=>{const d=kit.more(s,...k.flat(9).filter(Boolean));d.addEventListener('toggle',()=>{if(d.open&&narrow())tall(true)});return d};
const row=(s,end,f)=>h('button',{type:'button',className:'crow',onclick:f},h('span',{textContent:s}),end&&h('small',{textContent:end}));
const fact=(k,v)=>{const s=v instanceof Node?v:h('span',{textContent:v});return div('fact',h('span',{textContent:k}),s)};

/* ---------- place card ---------- */
let revT,clockT;
const REV=new Map();
function openAt(p,o={}){
  setTool(null);seq++;const me=seq;clearTimeout(revT);clearInterval(clockT);
  p={la:p.la,lo:GEO.wrap(p.lo)};at={...p,name:o.name||''};mark=p;const pin=o.pin&&pins.find(x=>x.id===o.pin),z=()=>map?Math.max(map.getZoom(),15):16;
  const addr=h('p',{textContent:o.full&&o.label?o.label:'Looking up the address'}),wait=()=>h('span',{textContent:'Looking up'}),elev=wait(),clock=wait(),rise=h('span'),set=h('span'),src=h('p',{className:'hint'});
  const copyRow=(k,v)=>{const b=h('button',{type:'button',className:'crow places-copy',onclick:()=>clip(v)},h('small',{textContent:k}),h('b',{textContent:v||''}));b.ariaLabel=`Copy ${k}: ${v}`;return v?b:null};
  const t=sunAt(p.la,p.lo,Date.now()),here=h('h2',{textContent:o.name||'Dropped point'});
  const H=head('',addr);H.querySelector('h2').replaceWith(here);
  show('place',[H,div('places-acts',btn(pin?'Edit pin':'Save pin',()=>pin?pinPanel(pin.id):dropPin(p,here.textContent==='Dropped point'?'':here.textContent),'pri'),btn('Copy',()=>clip(GEO.dec(p.la,p.lo))),btn('Share',()=>share(p,z())))],
    pin?.note&&h('p',{className:'places-note',textContent:pin.note}),
    div('plist',copyRow('Position',GEO.dec(p.la,p.lo))),
    div('facts',o.label&&!o.full&&fact('Type',o.label),...Object.entries(o.info||{}).map(([k,v])=>fact(k,v)),METEO&&fact('Elevation',elev),METEO&&fact('Local time',clock)),
    more('What’s nearby',nearBox(p)),
    more('Open in other maps',GEO.links(p.la,p.lo,z(),o.name).map(([s,l])=>[h('h3',{textContent:s}),div('places-links',l.map(x=>link(x[0],x[1],x[2]&&'may change')))]),h('p',{className:'hint',textContent:'“May change” marks sites that do not publish their link format. Street photos do not exist everywhere.'})),
    more('Other coordinate formats',div('plist',copyRow('Degrees',GEO.dms(p.la,p.lo)),copyRow('Minutes',GEO.ddm(p.la,p.lo)),copyRow('MGRS',GEO.toMGRS(p.la,p.lo)),copyRow('UTM',GEO.utmText(p.la,p.lo)),copyRow('Plus Code',GEO.toOLC(p.la,p.lo))),GEO.toMGRS(p.la,p.lo)?null:h('p',{className:'hint',textContent:'MGRS and UTM stop at 80° south and 84° north.'})),
    more('Sun today',fact('Sunrise',rise),fact('Sunset',set),fact('Sun now',t.alt>0?`${t.alt.toFixed(0)}° up, in the ${NAMES8[Math.round(t.az/45)%8]}`:'Below the horizon'),V.sun?.open&&div('tools',btn('Sun and shadow',()=>V.sun.open(p.la,p.lo)))),
    more('Measure from here',div('tools',btn('Distance or area',()=>{path=[p];shut=false;circle=null;close();setTool('path')}),btn('Radius ring',()=>ringPanel(p)),btn('Bearing line',()=>{bear[bear.a.p&&!bear.b.p?'b':'a'].p=p;bearPanel()}))),
    div('tools',btn('Camera map',()=>camMap(p,z())),window.tpSatellite?.open&&btn('Satellite',()=>window.tpSatellite.open(p.la,p.lo,Math.round(z())))),src);
  if(map&&!o.stay){const q=map.project([p.lo,p.la]),el=V.places.el,c=pad(),low=q.x<20||q.y<c.top+20||q.x>el.clientWidth-c.right-30||q.y>el.clientHeight-c.bottom-30;if(o.zoom!=null)gotoPt(p,o.zoom);else if(low)gotoPt(p,map.getZoom(),true)}
  /* sun times use the site's own sun position; the time zone comes with the elevation */
  const times=zone=>{const now=Date.now(),s=GEO.sunTimes(x=>sunAt(p.la,p.lo,x).alt,zone?GEO.dayStart(now,zone):now-(now%864e5)-Math.round(p.lo/15)*36e5),f=x=>new Intl.DateTimeFormat(undefined,{timeZone:zone||'UTC',hour:'2-digit',minute:'2-digit'}).format(x)+(zone?'':' UTC');for(const[k,e]of[['rise',rise],['set',set]])e.textContent=s.always?(s.always==='up'?'Sun stays up all day':'Sun stays down all day'):s[k]===null?'None today':f(s[k])};
  const tick=zone=>{clock.textContent=new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(Date.now())};
  times(null);
  revT=setTimeout(async()=>{
    const u=GEO.dec(p.la,p.lo,5).replace(' ',''),credit=[];const done=s=>{if(me!==seq)return;credit.push(s);src.replaceChildren(credit.join('. ')+'. ',...(credit.some(x=>/Open-Meteo/.test(x))?[kit.link('open-meteo.com','https://open-meteo.com/'),' (CC BY 4.0) ']:[]),kit.link('OpenStreetMap licence','https://www.openstreetmap.org/copyright'))};
    const jobs=[METEO&&(async()=>{
      try{const[a,b]=u.split(','),d=await ask(`${METEO}?latitude=${a}&longitude=${b}&current=is_day&timezone=auto&forecast_days=1`,12000);if(me!==seq)return;
        elev.textContent=Number.isFinite(d.elevation)?`About ${Math.round(d.elevation)} m (${Math.round(d.elevation*3.28084)} ft)`:'Not known here';
        if(d.timezone){tick(d.timezone);times(d.timezone);clockT=setInterval(()=>{if(me!==seq)return clearInterval(clockT);if(!document.hidden)tick(d.timezone)},15000)}else clock.textContent='Not known here';done('Elevation (90 m grid) and time zone: Open-Meteo, Copernicus DEM');
      }catch{if(me!==seq)return;elev.textContent='Open-Meteo did not answer';clock.textContent=new Date().toISOString().slice(11,16)+' UTC. Time zone not known'}
    })()];
    if(!o.full)jobs.push((async()=>{
      try{let d=REV.get(u);if(!d){const[a,b]=u.split(',');d=await ask(`/api/t/geo?lat=${a}&lon=${b}`);REV.set(u,d)}if(me!==seq)return;const r=d.results[0];addr.textContent=r?r.label:'No address on record here';if(r&&!o.name&&here.textContent==='Dropped point'){here.textContent=r.name;at.name=r.name}done(`Address: ${d.source}, ${d.attribution}`)}
      catch(e){if(me===seq)addr.textContent=e.message}
    })());else done(`Address: ${o.credit||'© OpenStreetMap contributors, ODbL'}`);
    await Promise.all(jobs);
  },o.pin||o.full?0:450);                          // a short pause, so quick taps do not each cost a lookup
}
const shareURL=(p,z)=>`${location.origin}/#places=${p.la.toFixed(6)},${p.lo.toFixed(6)},${Math.round(z)}`;
async function share(p,z){const url=shareURL(p,z);if(navigator.share&&matchMedia('(pointer:coarse)').matches)try{return await navigator.share({title:'Tracepoint place',url})}catch(e){if(e.name==='AbortError')return}clip(url)}
function camMap(p,z){
  go('cams');fly(p.lo,p.la,2**(z-2.4));             // fly() may pick its own zoom near big cities, so set the exact view just after
  let n=0;const t=setInterval(()=>{const m=window.tpMap?.map;if(cur!=='cams'||++n>100)return clearInterval(t);if(!m||trot)return;clearInterval(t);calm()?m.jumpTo({center:[p.lo,p.la],zoom:z}):m.flyTo({center:[p.lo,p.la],zoom:z,speed:1.6})},60);
}

/* ---------- what's nearby ---------- */
const KIND=[['transport','Transport'],['government','Government'],['police','Police and fire'],['health','Hospitals'],['school','Schools'],['mast','Masts and towers'],['cctv','CCTV'],['landmark','Landmarks']];
const TILE={transport:['bus','railway','airport','ferry_terminal','aerialway'],government:['town_hall'],police:['police','fire_station'],health:['hospital'],school:['school','college'],landmark:['attraction','museum','castle','monument','place_of_worship']};
let nearPick=new Set(['transport']),nearR=500;
function nearBox(p){
  const res=div('places-near'),chips=div('places-chips',KIND.map(([k,s])=>{const b=btn(s,()=>{nearPick.has(k)?nearPick.delete(k):nearPick.add(k);on()});const on=()=>{b.classList.toggle('on',nearPick.has(k));b.setAttribute('aria-pressed',nearPick.has(k))};on();return b}));
  const sel=h('select',{ariaLabel:'Radius',onchange(){nearR=+sel.value}},...[250,500,1000,2000].map(r=>h('option',{value:r,textContent:r<1000?r+' m':r/1000+' km',selected:r===nearR})));
  const b=btn('Find nearby',async()=>{
    if(!nearPick.size)return toast('Choose at least one kind');const me=seq,kinds=[...nearPick],r=nearR;b.disabled=true;res.replaceChildren(say('Asking OpenStreetMap. This can take a few seconds.'));
    try{
      const d=await ask(`/api/t/nearby?lat=${p.la.toFixed(5)}&lon=${p.lo.toFixed(5)}&radius=${r}&kinds=${kinds.join(',')}`).catch(e=>{if(!e.direct)throw e;return nearDirect(e.direct,r).catch(()=>{throw e})});if(me!==seq)return;
      nearList(p,d.results.map(x=>({...x,la:x.lat,lo:x.lon})),r,res,[d.capped.length&&`Too many to list for ${d.capped.map(k=>KIND.find(x=>x[0]===k)?.[1].toLowerCase()).join(', ')}, so some are missing. Try a smaller radius.`,d.partial&&'The search ran out of time, so some places may be missing.',`${d.source}. ${d.attribution}. OpenStreetMap is made by volunteers, so gaps are normal.`]);
    }catch(e){
      if(me!==seq)return;const t=fromTiles(p,r,kinds);
      if(t.length)nearList(p,t,r,res,[`${e.message} These come from the map already on screen, which lists fewer places.`]);else{dots=[];draw();res.replaceChildren(say(e.message,true))}
    }finally{b.disabled=false}
  },'pri');
  return div('places-nearby',chips,div('places-pair',sel,b),res);
}
/* a smaller stand-in when Overpass is down: labelled places in the map tiles already loaded */
function fromTiles(p,r,kinds){
  if(!ready)return[];const seen=new Set(),l=[];let f=[];try{f=map.querySourceFeatures('omt',{sourceLayer:'poi'})}catch{}
  for(const x of f){if(x.geometry.type!=='Point')continue;const q=x.properties,k=kinds.find(k=>TILE[k]?.includes(q.class)||TILE[k]?.includes(q.subclass));if(!k)continue;const[lo,la]=x.geometry.coordinates,id=(q.name||q.subclass)+la.toFixed(4)+lo.toFixed(4);if(seen.has(id)||GEO.inverse(p,{la,lo}).m>r)continue;seen.add(id);l.push({kind:k,name:q['name:en']||q.name||'',type:String(q.subclass||q.class).replace(/_/g,' '),la,lo,info:{}})}
  return l;
}
function nearList(p,l,r,res,notes){
  l=l.map(x=>({...x,g:GEO.inverse(p,x)})).sort((a,b)=>a.g.m-b.g.m);dots=l;circle=null;draw();
  const more=btn(`Show all ${l.length}`,()=>{more.remove();add(plist,l.slice(25).map(line))});const line=x=>row(x.name||x.type[0].toUpperCase()+x.type.slice(1),`${x.name?x.type+', ':''}${far(x.g.m)} ${NAMES8[Math.round(x.g.az/45)%8]}`,()=>openDot(x)),plist=div('plist',l.slice(0,25).map(line));
  res.replaceChildren();add(res,l.length?h('p',{className:'state',textContent:`${l.length} within ${far(r)}, closest first`}):say(`Nothing of that kind is mapped within ${far(r)}.`),plist,l.length>25&&more,
    l.length&&div('tools',btn('See them on the map',()=>{tall(false);frame([p,...l])},'pri'),btn('Save as GeoJSON',()=>save(new Blob([JSON.stringify({type:'FeatureCollection',features:l.map(x=>({type:'Feature',properties:{name:x.name,type:x.type,osm:x.id||'',metres:Math.round(x.g.m),...x.info},geometry:{type:'Point',coordinates:[x.lo,x.la]}}))},null,1)],{type:'application/geo+json'}),'nearby.geojson')),btn('Clear from map',()=>{dots=[];draw();res.replaceChildren()})),notes.filter(Boolean).map(s=>h('p',{className:'hint',textContent:s})));
}
const openDot=d=>openAt(d,{name:d.name||d.type[0].toUpperCase()+d.type.slice(1),label:d.name?d.type:d.label||'',info:d.info,...(d.full?{full:true,label:d.label,credit:d.credit}:{})});

/* ---------- measuring ---------- */
function setTool(t){tool=t;V.places.el.classList.toggle('places-tooling',!!t);paintHud();draw()}
function paintHud(){
  hud.classList.toggle('on',!!tool);hud.replaceChildren();if(!tool)return;
  if(tool==='path'){
    const m=GEO.pathLength(path,shut),n2=path.length,g=n2===2&&GEO.inverse(path[0],path[1]);
    add(hud,div('places-read',h('strong',{textContent:n2<2?(n2?'Tap the next point':'Tap the first point'):far(m)}),h('span',{textContent:n2<2?'Distances follow the curve of the Earth':shut&&n2>2?`${feet(m)} around, ${size2(GEO.area(path))} inside (${acres(GEO.area(path))})`:feet(m)+(g?`, heading ${toward(g.az)}`:`, ${n2} points`)})),
      div('places-keys',btn('Undo',()=>{path.pop();if(path.length<3)shut=false;paintHud();draw()}),(()=>{const b=btn(shut?'Path':'Area',()=>{if(path.length<3)return toast('Add at least three points first');shut=!shut;paintHud();draw()});return b})(),n2>1&&btn('Copy',()=>clip(`${far(m)} (${feet(m)})${shut?`, area ${size2(GEO.area(path))} (${acres(GEO.area(path))})`:''}\n${path.map(p=>GEO.dec(p.la,p.lo)).join('\n')}`)),btn('Done',()=>{path=[];shut=false;setTool(null)},'pri')));
  }else add(hud,div('places-read',h('strong',{textContent:{a:'Tap where line A starts',b:'Tap where line B starts',ring:'Tap the middle of the ring'}[tool]}),h('span',{textContent:'Drag the map to move it'})),div('places-keys',btn('Cancel',()=>{const t=tool;setTool(null);t==='ring'?ringPanel(circle?.p):bearPanel()})));
}
function tapTool(p){
  if(tool==='path'){if(path.length>=200)return toast('A shape can have 200 points');path.push(p);paintHud();return draw()}
  if(tool==='ring'){setTool(null);return ringPanel(p)}
  bear[tool].p=p;setTool(null);bearPanel();
}
function field(label,o,f){const i=h('input',{autocomplete:'off',...o});i.id='places-f'+(++field.n);i.onchange=()=>f(i);return div('places-field',h('label',{htmlFor:i.id,textContent:label}),i)}field.n=0;
function ringPanel(p,m){
  p=p||at||spot();const put=v=>{circle={p,m:v};draw();out.textContent=`${far(v)} (${feet(v)}) from the middle, ${size2(Math.PI*v*v)} inside`};const out=h('p',{className:'state'});m=m||circle?.m||1000;
  const f=field('Radius in km',{type:'number',min:.01,max:5000,step:'any',inputMode:'decimal',value:m/1000},i=>{const v=+i.value*1000;if(!(v>=10&&v<=5e6))return toast('Use a radius from 0.01 to 5,000 km');put(v)});
  setTool(null);at=null;mark=p;clearInterval(clockT);seq++;show('ring',head('Radius ring','Shows everything within a set distance'),fact('Middle',GEO.dec(p.la,p.lo)),f,div('tools',...[.5,1,5,10,50].map(k=>btn(k+' km',()=>{f.querySelector('input').value=k;put(k*1000);view1()}))),out,div('tools',btn('Pick the middle on the map',()=>{close();setTool('ring')}),btn('Remove ring',()=>{circle=null;close()})),h('p',{className:'hint',textContent:'Someone driving or walking follows roads, so travel distance is always longer than the ring.'}));
  const view1=()=>frame(GEO.ring(p,circle.m,12));put(m);view1();
}
function frame(l){if(!map||!l.length)return;const b=new maplibregl.LngLatBounds();run(l).forEach(c=>b.extend(c));const s=narrow(),open=panel.classList.contains('on');map.setPadding(pad());map.fitBounds(b,{padding:s?{top:open?25:70,left:30,right:open?30:70,bottom:open?25:110}:{top:80,left:60,right:70,bottom:100},maxZoom:16.5,duration:calm()?0:700})}
const fix=()=>bear.a.p&&bear.b.p&&bear.a.az!=null&&bear.b.az!=null?GEO.cross(bear.a.p,bear.a.az,bear.b.p,bear.b.az):null;
const spread=()=>{const e=bear.err;if(!e)return null;const c=[[-e,-e],[-e,e],[e,e],[e,-e]].map(([x,y])=>GEO.cross(bear.a.p,(bear.a.az+x+360)%360,bear.b.p,(bear.b.az+y+360)%360));return c.every(Boolean)?c:null};
function bearPanel(){
  setTool(null);at=null;mark=null;clearInterval(clockT);seq++;const out=div('places-near');
  const one=(k,s)=>div('places-line',h('h3',{textContent:'Line '+s}),field('Starts at',{value:bear[k].p?GEO.dec(bear[k].p.la,bear[k].p.lo):'',placeholder:'51.5007, -0.1246'},i=>{const p=i.value.trim()?GEO.parse(i.value):null;if(i.value.trim()&&p?.la==null)return toast('Enter a position, such as 51.5007, -0.1246');bear[k].p=p&&{la:p.la,lo:p.lo};upd()}),
    div('places-pair',btn('Pick on map',()=>{close();setTool(k)}),field('Bearing, degrees from true north',{type:'number',min:0,max:360,step:'any',inputMode:'decimal',value:bear[k].az??''},i=>{const v=i.value.trim()===''?null:+i.value;if(v!==null&&!(v>=0&&v<=360))return toast('A bearing runs from 0 to 360');bear[k].az=v===null?null:v%360;upd()})));
  const upd=()=>{
    draw();const full=['a','b'].filter(k=>bear[k].p&&bear[k].az!=null),x=fix(),s=x&&spread();out.replaceChildren();
    if(!full.length)return add(out,say('Add a starting point and a bearing for each line. Two sightings of the same thing show where it is.'));
    if(full.length<2)return add(out,say('Line '+full[0].toUpperCase()+' is drawn for 30 km. Add the other line to find where they cross.'));
    if(!x)return add(out,say('These lines do not cross ahead of both points.',true));
    const span=s?Math.max(GEO.inverse(s[0],s[2]).m,GEO.inverse(s[1],s[3]).m):0;
    add(out,fact('Crossing',GEO.dec(x.la,x.lo)),fact('From A',`${far(x.m1)} (${feet(x.m1)})`),fact('From B',`${far(x.m2)} (${feet(x.m2)})`),bear.err>0&&fact('Error area',s?`The shaded area, up to ${far(span)} across`:'Too large to draw. The lines are close to parallel.'),div('tools',btn('Open this point',()=>openAt(x,{name:'Bearing crossing'}),'pri'),btn('Show on map',()=>frame([bear.a.p,bear.b.p,x]))));
    frame([bear.a.p,bear.b.p,x]);
  };
  show('bear',head('Bearing lines','Find a place from the direction it was seen in'),one('a','A'),one('b','B'),field('Bearing error, plus or minus degrees',{type:'number',min:0,max:20,step:'any',inputMode:'decimal',value:bear.err},i=>{const v=+i.value;if(!(v>=0&&v<=20))return toast('Use 0 to 20 degrees');bear.err=v;upd()}),out,div('tools',btn('Clear both lines',()=>{bear={a:{p:null,az:null},b:{p:null,az:null},err:2};bearPanel()})),h('p',{className:'hint',textContent:'A phone compass may show magnetic north. Correct for that first, or the lines will be off.'}));
  upd();
}

/* ---------- pins, kept on this device ---------- */
const keep=()=>{const ok=store.set('places_pins',pins);draw();return ok};
const pinId=()=>'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function dropPin(p,name){if(pins.length>=1000)return toast('This device holds up to 1,000 pins. Delete some first.');const q={id:pinId(),la:+p.la.toFixed(7),lo:+p.lo.toFixed(7),name:(name||'Pin '+(pins.length+1)).slice(0,80),note:'',at:Date.now()};pins.push(q);if(!keep()){pins.pop();draw();return}toast('Pin saved on this device');pinPanel(q.id)}
function pinPanel(id){
  const p=pins.find(x=>x.id===id);if(!p)return pinList();seq++;at=null;clearInterval(clockT);mark=p;
  const nt=h('textarea',{id:'places-note',value:p.note,maxLength:1000,placeholder:'What you saw, where it came from',onchange(){p.note=nt.value.trim();keep()}});
  const del=btn('Delete',()=>{if(del.textContent==='Delete'){del.textContent='Tap again to delete';return}pins=pins.filter(x=>x!==p);keep();toast('Pin deleted');pinList()});
  show('pin',head('Pin',GEO.dec(p.la,p.lo)),field('Name',{value:p.name,maxLength:80},i=>{p.name=i.value.trim()||'Unnamed pin';keep()}),div('places-field',h('label',{htmlFor:'places-note',textContent:'Notes'}),nt),h('p',{className:'hint',textContent:'Changes save as you go, on this device only.'}),div('tools',btn('Open place card',()=>openAt(p,{name:p.name,pin:p.id}),'pri'),btn('All pins',pinList),del));
}
const stamp=()=>new Date().toISOString().slice(0,10);
function pinList(){
  seq++;at=null;mark=null;clearInterval(clockT);
  const inp=h('input',{type:'file',accept:'.geojson,.json,.kml,.gpx,application/geo+json,application/gpx+xml,application/vnd.google-earth.kml+xml',className:'places-file',ariaLabel:'Import pins',onchange:async()=>{
    const f=inp.files[0];inp.value='';if(!f)return;if(f.size>5e6)return toast('Choose a file under 5 MB');
    try{const r=GEO.readPins(await f.text()),room=1000-pins.length,have=new Set(pins.map(p=>p.la+','+p.lo+','+p.name)),fresh=r.pins.filter(p=>{const k=p.la+','+p.lo+','+p.name;return!have.has(k)&&have.add(k)}),l=fresh.slice(0,room);if(!r.pins.length)return toast('No points found in that file');
      const old=pins;pins=[...pins,...l.map(p=>({...p,id:pinId()}))];if(!keep()){pins=old;draw();return}pinList();if(l.length)frame(l);toast(`${l.length} added${r.pins.length-fresh.length?`, ${r.pins.length-fresh.length} already here`:''}${fresh.length-l.length?`, ${fresh.length-l.length} over the limit`:''}${r.skipped?`, ${r.skipped} lines or shapes skipped`:''}`);
    }catch(e){toast(/^(That|Use)/.test(e.message)?e.message:'That file could not be read')}
  }}),imp=btn('Import',()=>inp.click());
  const out=(k,t)=>btn(k,()=>save(new Blob([GEO.out[k.toLowerCase()](pins)],{type:t}),`tracepoint-pins-${stamp()}.${k.toLowerCase()}`));
  let sure=false;const wipe=btn('Delete all',()=>{if(!sure){sure=true;wipe.textContent='Tap again to delete all';return}pins=[];keep();pinList()});
  show('pins',head('Pins',pins.length?`${pins.length} on this device`:'None yet'),pins.length?div('plist',[...pins].reverse().map(p=>row(p.name,p.note?p.note.slice(0,60):GEO.dec(p.la,p.lo,4),()=>openAt(p,{name:p.name,pin:p.id,zoom:Math.max(map?.getZoom()||0,14)})))):say('Tap the map, then “Save pin”. Pins and notes stay on this device.'),
    h('h3',{textContent:'Move pins between apps'}),div('tools',imp,pins.length&&[out('GeoJSON','application/geo+json'),out('KML','application/vnd.google-earth.kml+xml'),out('GPX','application/gpx+xml')]),inp,h('p',{className:'hint',textContent:'Import reads the points in GeoJSON, KML and GPX files. Lines, shapes and tracks are skipped.'}),pins.length&&div('tools',btn('Show all on map',()=>frame(pins)),wipe));
}

/* ---------- search: only when asked, never while typing (Nominatim's rule) ---------- */
const find=h('input',{type:'search',id:'places-find',placeholder:'Search a place or address',ariaLabel:'Search for a place, address, coordinates or map link',autocomplete:'off',spellcheck:false,enterKeyHint:'search',maxLength:2000,onfocus:()=>hints(),onkeydown(e){if(e.key==='Enter'){e.preventDefault();look()}else if(e.key==='Escape'){sug.classList.remove('on');close()}},oninput:()=>hints()});
const wipe=pic('M6 6l12 12M18 6L6 18','Clear search',()=>{find.value='';hints();find.focus()});wipe.classList.add('wipe');
let ask1=0;const look=()=>search(find.value).catch(()=>{});
/* what the box understood, before anything is sent */
function hints(){
  const v=find.value.trim(),p=v&&GEO.parse(v);
  sug.replaceChildren(!v?h('p',{className:'hint',textContent:'A place or address, coordinates in any format, or a link copied from Google, Apple, Bing or OpenStreetMap.'}):p?row(p.short?`${p.short}${p.near?' near '+p.near:', near the middle of the map'}`:GEO.dec(p.la,p.lo),p.from||'Plus Code',look):row(`Search for “${v.length>60?v.slice(0,60)+'…':v}”`,'',look));sug.classList.add('on');
}
/* returns a short line for the prompt board; throws with a message when nothing works */
async function search(v){
  v=String(v||'').trim();const me=++ask1;find.blur();sug.replaceChildren(say('Searching'));sug.classList.add('on');
  try{const a=await search1(v,me);if(me===ask1)sug.classList.remove('on');return a}
  catch(e){if(me===ask1){if(e.shown)sug.classList.remove('on');else{sug.replaceChildren(e.rule?tpRules.card(e.rule):h('p',{className:'state bad',textContent:e.message}));sug.classList.add('on')}}throw e}
}
async function search1(v,me){
  if(!v)throw Error('Enter a place, address or coordinates');
  tpRules.stop(v);
  let p=GEO.parse(v);
  if(p?.short){let ref=map?spot():null;if(p.near){const d=await geo(p.near);ref=d.results[0]&&{la:d.results[0].lat,lo:d.results[0].lon};if(!ref)throw Error('No place called '+p.near)}else if(!ref||map.getZoom()<7)throw Error('Add a town after a short Plus Code, or zoom in near it first');if(me!==ask1)return'Replaced by a newer search';const c=GEO.nearOLC(p.short,ref.la,ref.lo);if(!c)throw Error('That is not a valid Plus Code');p={la:c.la,lo:c.lo}}
  if(p){openAt(p,{zoom:p.zoom||16});return GEO.dec(p.la,p.lo,5)}
  if(/^https?:/i.test(v))throw Error('No position found in that link. Short links hide it, so open the link first and copy the full address.');
  const why=GEO.whyNot(v);if(why)throw Error(why);
  if(v.length>200)throw Error('Use 200 characters or fewer');
    const d=await geo(v);if(me!==ask1)return'Replaced by a newer search';const l=d.results.map(r=>({...r,la:r.lat,lo:r.lon,full:true,credit:`${d.source}, ${d.attribution}`,info:{}}));
    if(!l.length){seq++;at=null;mark=null;show('none',head('Nothing found',v),say('Try fewer words, the local spelling, or add the town or country.'));throw Object.assign(Error('Nothing found for that'),{shown:true})}
    if(l.length===1)toPlace(l[0]);
    else{seq++;at=null;mark=null;dots=l;circle=null;clearInterval(clockT);show('found',head(`${l.length} matches`,v),div('plist',l.map(r=>row(r.label,r.type,()=>toPlace(r)))),h('p',{className:'hint',textContent:`Search: ${d.source}, ${d.attribution}.`}));frame(l)}
    return l.length===1?l[0].name:`${l.length} matches, first: ${l[0].name}`;
}
const GEOC=new Map(),geo=async q=>{const k=q.toLowerCase();if(!GEOC.has(k))GEOC.set(k,await ask('/api/t/geo?q='+encodeURIComponent(q)));return GEOC.get(k)};
const zoomFor=b=>{if(!b)return 16;let w=b[2]-b[0];if(w<0)w+=360;const d=Math.max(w,(b[3]-b[1])*1.4,.0005);return Math.max(3,Math.min(17,Math.log2(360/d)+(narrow()?-.4:.6)))};
function toPlace(r){openAt(r,{name:r.name,label:r.label,full:true,credit:r.credit,zoom:zoomFor(r.bbox)})}

/* ---------- page ---------- */
const me1=()=>{if(!navigator.geolocation)return toast('This browser cannot share a location');toast('Finding you');navigator.geolocation.getCurrentPosition(g=>{const p={la:g.coords.latitude,lo:g.coords.longitude};if(!map)return;mark=p;draw();gotoPt(p,16);toast(`Accurate to about ${far(g.coords.accuracy)}`)},e=>toast(e.code===1?'Location is turned off for this site':'Your location could not be found'),{enableHighAccuracy:true,timeout:15000,maximumAge:30000})};
const north=pic('M12 3l5 17-5-4-5 4z','Face north',()=>map?.easeTo({bearing:0,pitch:0,duration:calm()?0:500}));north.hidden=true;
/* everything that is not search or tap lives behind one button */
function toolPanel(){
  seq++;at=null;mark=null;clearInterval(clockT);const one=(s,d,f)=>row(s,d,f);
  show('tools',head('Map tools'),div('plist',one('Measure','Distance or area between points you tap',()=>{close();path=[];shut=false;setTool('path')}),one('Pins',pins.length?`${pins.length} saved on this device`:'Places you save, with notes',pinList),one('Radius ring','Everything within a set distance',()=>ringPanel()),one('Bearing lines','Find a spot from two directions it was seen in',bearPanel),one('Middle of the map','Address and coordinates of the centre',()=>openAt(spot())),
    (circle||path.length||dots.length)&&one('Clear the map','Remove rings, shapes and search results',()=>{circle=null;path=[];shut=false;dots=[];close()})));
}
const V1=view('places',1,box,div('mtop',div('msearch',find,wipe,sug)),
  div('mctl',pic('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5','Map tools',toolPanel),pic('M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v4M12 18v4M2 12h4M18 12h4','My location',me1),div('two',pic('M12 5v14M5 12h14','Zoom in',()=>map?.zoomIn({animate:!calm()})),pic('M5 12h14','Zoom out',()=>map?.zoomOut({animate:!calm()}))),north),
  hud,panel);
if(!store.get('places_known',0)){tipB.textContent='Tap anywhere on the map to see what is there';V1.el.append(tipB)}
V1.el.classList.add('tmap','places');
const api=window.tpPlaces={
  open(lat,lon,zoom=15,label=''){lat=+lat;lon=+lon;if(!GEO.okPt(lat,lon))return false;go('places');zoom=Number.isFinite(+zoom)?Math.max(1,Math.min(20,+zoom)):15;openAt({la:lat,lo:lon},{name:String(label||'').slice(0,120),zoom});return true},
  search:v=>{go('places');return search(v)},geo:GEO,get pins(){return pins.map(p=>({...p}))}};
V1.show=()=>{init();map?.resize()};
new ResizeObserver(()=>map?.resize()).observe(V1.el);
addEventListener('tp-mode',()=>map?.setPixelRatio?.(mode==='performance'?1:Math.min(devicePixelRatio,2)));
document.addEventListener('keydown',e=>{if(cur!=='places'||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;if(e.key==='Escape'){if(tool){path=[];shut=false;setTool(null)}else close()}});

/* ---------- menu, prompt board, links ---------- */
if(typeof MODS!=='undefined'){let g=MODS.find(x=>x[0]==='GEOSINT');if(!g){g=['GEOSINT',[]];MODS.push(g)}const i=g[1].findIndex(x=>x[0]==='cams');g[1].splice(i+1,0,['places','Places map'])}
if(typeof ICON!=='undefined')ICON.places='M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14';
if(typeof ACT!=='undefined')ACT.places={ask:'Place, address or coordinates',open:'places',run:async v=>{init();return search(v)}};
const ABOUT1='Search the world, save pins, measure, and see what is nearby';
if(typeof TOOLS!=='undefined')TOOLS.places={id:'places',name:'Places map',about:ABOUT1,ask:'Place, address or coordinates',examples:[],takes:['coord'],verbs:'find place|find address|where is|locate|map of',open(v){go('places');return v==null?undefined:search(v).catch(()=>{})}};
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(...[['Nominatim','Finds places and addresses on the places map. Photon steps in when it is busy',()=>srcPing('/api/t/geo?q=Berlin',d=>d.results?.length),1],['Overpass by Private.coffee','What is near a spot, from OpenStreetMap. When it turns our server away, your own device asks it directly',()=>srcPing('/api/t/nearby?lat=52.5251&lon=13.3694&radius=250&kinds=transport',d=>d.results),1],...(METEO?[['Open-Meteo','Elevation and time zone of a spot',()=>srcPing(METEO+'?latitude=52.5&longitude=13.4&current=is_day&timezone=auto&forecast_days=1',d=>d.timezone),0]]:[])].map(([name,gives,test,via])=>({group:'Map and world events',name,gives,key:'',test,via})));
if(typeof VERB!=='undefined')VERB.unshift(['places','find place|find address|where is|locate|map of']);
/* The board checks its saved boxes before tools load, so one of ours would make it start over. Check again now. */
if(typeof okBoard==='function'&&typeof past!=='undefined'&&!past.length){const b=store.get('board',null);if(b&&okBoard(b))B=b}
if(typeof drawMods==='function')drawMods();
/* The link is taken out of the address bar once it is open, or Back would open it again and again. */
function fromHash(){const m=location.hash.match(/^#places(?:=(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)(?:,(\d{1,2}(?:\.\d+)?))?)?$/);if(!m)return;if(location.hash!=='#places')try{history.replaceState(null,'','#places')}catch{}if(m[1]==null){if(cur!=='places')go('places')}else if(!api.open(m[1],m[2],m[3]||15)){go('places');toast('That link does not hold a valid position')}}
addEventListener('hashchange',fromHash);fromHash();
})();
