/* Aircraft, ships and satellites. Page #signals. Sources, terms and limits are in NOTES.md. */
{
const ID='signals',R=Math.PI/180,DAY=864e5;

/* orbit:start  Pure functions: no page, no network. test/orbit.test.mjs runs this block on its own. */
const ORB=(()=>{
  const TAU=2*Math.PI,RE=6378.135,XKE=60/Math.sqrt(RE**3/398600.8),J2=.001082616,J3=-.00000253881,J4=-.00000165597,J3O2=J3/J2,mod=x=>((x%TAU)+TAU)%TAU;
  /* SGP4 for orbits under 225 minutes, after Hoots and Roehrich (Spacetrack Report 3) and Vallado's 2006 revision. WGS-72 constants.
     o: {n rev/day, e, i, node, peri, m in degrees, bstar, ep ms}. Returns f(minutes) -> position in km (TEME), or null when the orbit has decayed. */
  function sgp4(o){
    const no0=o.n*TAU/1440,e0=o.e,i0=o.i*R,w0=o.peri*R,M0=o.m*R,O0=o.node*R,B=o.bstar;if(!(no0>0)||!(e0>=0&&e0<1)||TAU/no0>=225)return null;
    const c=Math.cos(i0),s=Math.sin(i0),c2=c*c,x3=3*c2-1,b2=1-e0*e0,b=Math.sqrt(b2),ak=(XKE/no0)**(2/3),d1=.75*J2*x3/(b*b2);let d=d1/(ak*ak);
    const a1=ak*(1-d*d-d*(1/3+134*d*d/81));d=d1/(a1*a1);const n=no0/(1+d),a=(XKE/n)**(2/3),po=a*b2,rp=a*(1-e0),perige=(rp-1)*RE,simp=rp<220/RE+1;
    let sf=78/RE+1,q=((120-78)/RE)**4;if(perige<156){let x=perige-78;if(perige<98)x=20;q=((120-x)/RE)**4;sf=x/RE+1}
    const pi=1/(po*po),ts=1/(a-sf),eta=a*e0*ts,e2=eta*eta,ee=e0*eta,ps=Math.abs(1-e2),co=q*ts**4,co1=co/ps**3.5;
    const C2=co1*n*(a*(1+1.5*e2+ee*(4+e2))+.375*J2*ts/ps*x3*(8+3*e2*(8+e2))),C1=B*C2,C3=e0>1e-4?-2*co*ts*J3O2*n*s/e0:0,s2=1-c2;
    const C4=2*n*co1*a*b2*(eta*(2+.5*e2)+e0*(.5+2*e2)-J2*ts/(a*ps)*(-3*x3*(1-2*ee+e2*(1.5-.5*ee))+.75*s2*(2*e2-ee*(1+e2))*Math.cos(2*w0))),C5=2*co1*a*b2*(1+2.75*(e2+ee)+ee*e2);
    const c4=c2*c2,t1=1.5*J2*pi*n,t2=.5*t1*J2*pi,t3=-.46875*J4*pi*pi*n,Md=n+.5*t1*b*x3+.0625*t2*b*(13-78*c2+137*c4),wd=-.5*t1*(1-5*c2)+.0625*t2*(7-114*c2+395*c4)+t3*(3-36*c2+49*c4),h1=-t1*c,Od=h1+(.5*t2*(4-19*c2)+2*t3*(3-7*c2))*c;
    const omgc=B*C3*Math.cos(w0),xmc=e0>1e-4?-(2/3)*co*B/ee:0,nodc=3.5*b2*h1*C1,t2c=1.5*C1,xlc=-.25*J3O2*s*(3+5*c)/(Math.abs(c+1)>1.5e-12?1+c:1.5e-12),ayc=-.5*J3O2*s,dm0=(1+eta*Math.cos(M0))**3,sM=Math.sin(M0),x7=7*c2-1;
    let D2=0,D3=0,D4=0,t3c=0,t4c=0,t5c=0;
    if(!simp){const k=C1*C1;D2=4*a*ts*k;const t=D2*ts*C1/3;D3=(17*a+sf)*t;D4=.5*t*a*ts*(221*a+31*sf)*C1;t3c=D2+2*k;t4c=.25*(3*D3+C1*(12*D2+10*k));t5c=.2*(3*D4+12*C1*D3+6*D2*D2+15*k*(2*D2+k))}
    return t=>{
      const Mf=M0+Md*t,wf=w0+wd*t,Of=O0+Od*t,tt=t*t;let w=wf,M=Mf,O=Of+nodc*tt,tA=1-C1*t,tE=B*C4*t,tL=t2c*tt;
      if(!simp){const x=omgc*t+xmc*((1+eta*Math.cos(Mf))**3-dm0);M=Mf+x;w=wf-x;tA-=D2*tt+D3*tt*t+D4*tt*tt;tE+=B*C5*(Math.sin(M)-sM);tL+=t3c*tt*t+tt*tt*(t4c+t*t5c)}
      const am=a*tA*tA,nn=XKE/am**1.5;let em=e0-tE;if(em>=1||em<-.001||am<.95)return null;if(em<1e-6)em=1e-6;
      const L0=mod(M+n*tL+w+O),wn=mod(w),On=mod(O),ax=em*Math.cos(wn),p=1/(am*(1-em*em)),ay=em*Math.sin(wn)+p*ayc,U=mod(L0+p*xlc*ax-On);
      let E=U,dE=9,k=0,sE=0,cE=0;while(Math.abs(dE)>=1e-12&&k++<10){sE=Math.sin(E);cE=Math.cos(E);dE=(U-ay*cE+ax*sE-E)/(1-cE*ax-sE*ay);if(Math.abs(dE)>.95)dE=dE>0?.95:-.95;E+=dE}
      sE=Math.sin(E);cE=Math.cos(E);const ec=ax*cE+ay*sE,es=ax*sE-ay*cE,el=ax*ax+ay*ay,pl=am*(1-el);if(pl<0)return null;
      const r=am*(1-ec),bl=Math.sqrt(1-el),x=es/(1+bl),su=am/r*(sE-ay-ax*x),cu=am/r*(cE-ax+ay*x),u=Math.atan2(su,cu),s2u=2*su*cu,c2u=1-2*su*su,j=.5*J2/pl,j2=j/pl;
      const mr=r*(1-1.5*j2*bl*x3)+.5*j*s2*c2u;if(mr<1)return null;
      const uu=u-.25*j2*x7*s2u,oo=On+1.5*j2*c*s2u,ii=i0+1.5*j2*c*s*c2u,su2=Math.sin(uu),cu2=Math.cos(uu),so=Math.sin(oo),coo=Math.cos(oo),ci=Math.cos(ii),k2=mr*RE;
      return[k2*(-so*ci*su2+coo*cu2),k2*(coo*ci*su2+so*cu2),k2*Math.sin(ii)*su2];
    };
  }
  /* Greenwich sidereal angle (IAU 1982) and the direction of the sun, both for a time in ms */
  const gmst=t=>{const T=(t/DAY+2440587.5-2451545)/36525;return mod((67310.54841+(876600*3600+8640184.812866)*T+.093104*T*T-6.2e-6*T**3)/240*R)};
  const sun=t=>{const n=t/DAY+2440587.5-2451545,g=(357.528+.9856003*n)*R,l=(280.46+.9856474*n+1.915*Math.sin(g)+.02*Math.sin(2*g))*R,e=23.439*R;return[Math.cos(l),Math.cos(e)*Math.sin(l),Math.sin(e)*Math.sin(l)]};
  /* where a point in space is seen from the ground. The ground is the WGS-84 ellipsoid at sea level. */
  function site(la,lo){
    const f=1/298.257223563,e2=f*(2-f),s=Math.sin(la*R),c=Math.cos(la*R),N=6378.137/Math.sqrt(1-e2*s*s),gx=N*c,gz=N*(1-e2)*s;
    return(p,g)=>{                                // p in km, g = gmst
      const h=g+lo*R,ch=Math.cos(h),sh=Math.sin(h),x=p[0]-gx*ch,y=p[1]-gx*sh,z=p[2]-gz,S=s*ch*x+s*sh*y-c*z,E=-sh*x+ch*y,Z=c*ch*x+c*sh*y+s*z,d=Math.hypot(x,y,z);
      return{el:Math.asin(Z/d)/R,az:(Math.atan2(E,-S)/R+360)%360,d};
    };
  }
  /* sunlit, or behind the Earth: the Earth's flattening is handled by stretching everything north to south until it is round. Good to a few seconds. */
  const lit=(p,u)=>{const f=1.00336409,x=p[0],y=p[1],z=p[2]*f,w=u[2]*f,n=Math.hypot(u[0],u[1],w),a=u[0]/n,b=u[1]/n,c=w/n,k=x*a+y*b+z*c;return k>0||Math.hypot(x-k*a,y-k*b,z-k*c)>6378.137};
  const sunEl=(u,la,g,lo)=>{const h=g+lo*R;return Math.asin(Math.sin(la*R)*u[2]+Math.cos(la*R)*(Math.cos(h)*u[0]+Math.sin(h)*u[1]))/R};
  const under=(p,g)=>{const r=Math.hypot(p[0],p[1]),lo=((Math.atan2(p[1],p[0])-g)/R%360+540)%360-180;let la=Math.atan2(p[2],r),h=0;const e2=.00669437999;for(let i=0;i<4;i++){const N=6378.137/Math.sqrt(1-e2*Math.sin(la)**2);h=r/Math.cos(la)-N;la=Math.atan2(p[2]+e2*N*Math.sin(la),r)}return{la:la/R,lo,h}};
  const load=r=>{const ep=Date.parse(r[2].replace(/Z?$/,'Z')),f=sgp4({n:r[3],e:r[4],i:r[5],node:r[6],peri:r[7],m:r[8],bstar:r[9],ep});return f&&{name:r[0],id:r[1],ep,mins:1440/r[3],at:t=>f((t-ep)/6e4)}};
  /* Passes a person could see: satellite in sunlight, sky dark (sun 6 degrees down or more), at least minEl high at its best. */
  function grid(la,lo,from,hours){const l=[],end=from+hours*36e5;for(let t=from;t<=end;t+=6e4){const g=gmst(t),u=sun(t);l.push({t,g,u,dark:sunEl(u,la,g,lo)<-6})}return l}
  function passes(s,la,lo,G,minEl=20){
    const look=site(la,lo),out=[],see=t=>{const g=gmst(t),u=sun(t),p=s.at(t);if(!p)return null;const v=look(p,g);v.t=t;v.on=v.el>=10&&lit(p,u)&&sunEl(u,la,g,lo)<-6;return v};let i=0;
    const at=k=>{const q=G[k];if(!q?.dark)return false;const p=s.at(q.t);return!!p&&look(p,q.g).el>=10&&lit(p,q.u)};
    while(i<G.length){
      if(!at(i)){i++;continue}const a=i;while(i<G.length&&at(i))i++;
      const l=[];for(let t=(a?G[a-1].t:G[0].t);t<=(G[i]?.t??G.at(-1).t);t+=1e4){const v=see(t);if(v?.on)l.push(v)}
      if(!l.length)continue;let top=l.reduce((m,v)=>v.el>m.el?v:m);for(let t=top.t-9e3,z=top.t+9e3;t<=z;t+=1e3){const v=see(t);if(v?.on&&v.el>top.el)top=v}   // an overhead pass climbs a degree a second
      if(top.el<minEl)continue;
      const end=see(l.at(-1).t+1e4);out.push({s,from:l[0],top,to:l.at(-1),fades:!!end&&end.el>=10,cutA:a===0&&l[0].t===G[0].t});
    }
    return out;
  }
  return{sgp4,gmst,sun,site,lit,sunEl,under,load,grid,passes};
})();
/* orbit:end */
/* ---------- words for what the sources send ---------- */
const AIRLINE=Object.fromEntries('AAL American Airlines|AAR Asiana|ABW AirBridgeCargo|ACA Air Canada|AFL Aeroflot|AFR Air France|AIC Air India|AMX Aeromexico|ANA All Nippon Airways|ANZ Air New Zealand|ASA Alaska Airlines|ASL Air Serbia|AUA Austrian|AVA Avianca|AZU Azul|BAW British Airways|BCS European Air Transport (DHL)|BEL Brussels Airlines|BTI airBaltic|CAL China Airlines|CCA Air China|CES China Eastern|CFG Condor|CLX Cargolux|CPA Cathay Pacific|CSN China Southern|CTN Croatia Airlines|DAL Delta|DLA Air Dolomiti|DLH Lufthansa|EIN Aer Lingus|EJA NetJets|EJU easyJet Europe|ELY El Al|ETD Etihad|ETH Ethiopian|EVA EVA Air|EWG Eurowings|EXS Jet2|EZS easyJet Switzerland|EZY easyJet|FDX FedEx|FFT Frontier|FIN Finnair|GEC Lufthansa Cargo|GIA Garuda Indonesia|GLO Gol|GTI Atlas Air|HAL Hawaiian|IBE Iberia|IBS Iberia Express|ICE Icelandair|IGO IndiGo|JAL Japan Airlines|JBU JetBlue|JST Jetstar|KAC Kuwait Airways|KAL Korean Air|KLM KLM|KQA Kenya Airways|LAN LATAM|LOG Loganair|LOT LOT Polish|MAS Malaysia Airlines|MEA Middle East Airlines|MSR EgyptAir|NAX Norwegian|NKS Spirit|NOZ Norwegian|PAL Philippine Airlines|PGT Pegasus|PIA Pakistan International|QFA Qantas|QTR Qatar Airways|RAM Royal Air Maroc|RJA Royal Jordanian|ROU Air Canada Rouge|RPA Republic|RYR Ryanair|SAS SAS|SIA Singapore Airlines|SKW SkyWest|SVA Saudia|SWA Southwest|SWR Swiss|TAM LATAM Brasil|TAP TAP Air Portugal|THA Thai Airways|THY Turkish Airlines|TRA Transavia|TOM TUI Airways|TUI TUI fly|TVF Transavia France|UAE Emirates|UAL United|UPS UPS|VIR Virgin Atlantic|VLG Vueling|VOZ Virgin Australia|WIF Wideroe|WJA WestJet|WMT Wizz Air Malta|WUK Wizz Air UK|WZZ Wizz Air'.split('|').map(s=>[s.slice(0,3),s.slice(4)]));
const TYPE=Object.fromEntries('A124 Antonov An-124|A139 Leonardo AW139 helicopter|A169 Leonardo AW169 helicopter|A19N Airbus A319neo|A20N Airbus A320neo|A21N Airbus A321neo|A306 Airbus A300-600|A318 Airbus A318|A319 Airbus A319|A320 Airbus A320|A321 Airbus A321|A332 Airbus A330-200|A333 Airbus A330-300|A339 Airbus A330-900|A343 Airbus A340-300|A346 Airbus A340-600|A359 Airbus A350-900|A35K Airbus A350-1000|A388 Airbus A380|A400 Airbus A400M|AS50 Airbus H125 helicopter|AT43 ATR 42|AT45 ATR 42|AT72 ATR 72|AT75 ATR 72|AT76 ATR 72|B06 Bell 206 helicopter|B38M Boeing 737 MAX 8|B39M Boeing 737 MAX 9|B407 Bell 407 helicopter|B429 Bell 429 helicopter|B734 Boeing 737-400|B737 Boeing 737-700|B738 Boeing 737-800|B739 Boeing 737-900|B744 Boeing 747-400|B748 Boeing 747-8|B752 Boeing 757-200|B753 Boeing 757-300|B762 Boeing 767-200|B763 Boeing 767-300|B764 Boeing 767-400|B772 Boeing 777-200|B77L Boeing 777-200LR or freighter|B77W Boeing 777-300ER|B788 Boeing 787-8|B789 Boeing 787-9|B78X Boeing 787-10|BCS1 Airbus A220-100|BCS3 Airbus A220-300|C130 Lockheed C-130 Hercules|C17 Boeing C-17|C172 Cessna 172|C30J Lockheed C-130J|CRJ2 CRJ-200|CRJ7 CRJ-700|CRJ9 CRJ-900|DH8D Dash 8 Q400|E170 Embraer 170|E190 Embraer 190|E195 Embraer 195|E290 Embraer E190-E2|E295 Embraer E195-E2|E3TF Boeing E-3 Sentry|E75L Embraer 175|E75S Embraer 175|EC35 Airbus H135 helicopter|EC45 Airbus H145 helicopter|EH10 Leonardo AW101 helicopter|EUFI Eurofighter Typhoon|F16 F-16|F35 F-35|H47 Chinook helicopter|H60 Black Hawk helicopter|K35R Boeing KC-135|MD11 MD-11|P8 Boeing P-8|PC12 Pilatus PC-12|R135 Boeing RC-135|S92 Sikorsky S-92 helicopter|SF34 Saab 340|A109 Leonardo A109 helicopter|AS55 Airbus AS355 helicopter|B190 Beechcraft 1900|B350 Beechcraft King Air 350|BE20 Beechcraft King Air 200|C150 Cessna 150|C152 Cessna 152|C182 Cessna 182|C208 Cessna Caravan|C25A Cessna Citation CJ2|C25B Cessna Citation CJ3|C510 Cessna Citation Mustang|C525 Cessna CitationJet|C56X Cessna Citation Excel|C680 Cessna Citation Sovereign|C68A Cessna Citation Latitude|CL35 Bombardier Challenger 350|CL60 Bombardier Challenger 600|DA40 Diamond DA40|DA42 Diamond DA42|DR40 Robin DR400|E145 Embraer 145|E55P Embraer Phenom 300|EC75 Airbus H175 helicopter|FA8X Dassault Falcon 8X|GL5T Bombardier Global 5000|GLEX Bombardier Global Express|GLF5 Gulfstream V|GLF6 Gulfstream G650|GLID Glider|P28A Piper PA-28|P28R Piper PA-28 Arrow|P46T Piper Meridian|PA24 Piper Comanche|PC24 Pilatus PC-24|R44 Robinson R44 helicopter|R66 Robinson R66 helicopter|SR20 Cirrus SR20|SR22 Cirrus SR22|S22T Cirrus SR22T|TBM9 Daher TBM 900'.split('|').map(s=>{const i=s.indexOf(' ');return[s.slice(0,i),s.slice(i+1)]}));
const CAT={A1:'Light aircraft',A2:'Small aircraft',A3:'Large aircraft',A4:'Large aircraft',A5:'Heavy aircraft',A6:'High performance aircraft',A7:'Helicopter',B1:'Glider',B2:'Balloon or airship',B4:'Ultralight',B6:'Drone',B7:'Space vehicle'};
const SQ={7500:['Code 7500','The code pilots set for unlawful interference, such as a hijack. It is also set by mistake or in tests. Air traffic control sees the same code and handles it.'],7600:['Code 7600','The aircraft has lost radio contact. Crews follow set rules and air traffic control guides them with other means.'],7700:['Code 7700','A general emergency: anything from a sick passenger to an engine fault. Most of these flights land normally.'],7000:['Code 7000','Set by aircraft flying by sight in Europe, without a code of their own.'],1200:['Code 1200','Set by aircraft flying by sight in the United States.'],2000:['Code 2000','Set when air traffic control has not given a code yet.']};
const EMS={general:'general emergency',lifeguard:'medical flight',minfuel:'low on fuel',nordo:'no radio',unlawful:'unlawful interference',downed:'aircraft down'};
const urgent=a=>['7500','7600','7700'].includes(a.sq)||(a.em&&a.em!=='lifeguard');
const NAV={0:'Under way',1:'At anchor',2:'Not under command',3:'Limited in how it can move',4:'Limited by its draught',5:'Moored',6:'Aground',7:'Fishing',8:'Sailing',14:'Emergency beacon active'};
const pnt=d=>['north','north-east','east','south-east','south','south-west','west','north-west'][Math.round(((d%360)+360)%360/45)%8];
const N=(n,d=0)=>Number(n).toLocaleString('en-GB',{maximumFractionDigits:d});
const n1=(n,a,b=a+'s')=>`${N(n)} ${n===1?a:b}`;
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),zone=()=>new Intl.DateTimeFormat('en-GB',{timeZoneName:'short'}).formatToParts(new Date()).find(p=>p.type==='timeZoneName')?.value||'',dayOf=t=>{const d=new Date(t).toDateString(),k=x=>new Date(Date.now()+x*DAY).toDateString();return d===k(0)?'today':d===k(1)?'tomorrow':new Date(t).toLocaleDateString('en-GB',{weekday:'long'})};
const ago=t=>{const s=Math.max(0,Math.round((Date.now()-t)/1e3));return s<3?'just now':s<90?n1(s,'second')+' ago':s<5400?n1(Math.round(s/60),'minute')+' ago':s<172800?n1(Math.round(s/3600),'hour')+' ago':n1(Math.round(s/86400),'day')+' ago'};
const from=(p,x)=>{const a=p.la*R,b=x.la*R,d=(x.lo-p.lo)*R,k=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin(d/2)**2;return{km:12742*Math.asin(Math.sqrt(k)),dir:(Math.atan2(Math.sin(d)*Math.cos(b),Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d))/R+360)%360}};
const far=x=>x.km<1?'less than 1 km away':`${N(x.km)} km ${pnt(x.dir)}`;
const kindOf=a=>TYPE[a.t]||CAT[a.cat]||(a.t?'Type '+a.t:'Type not sent');
const flown=a=>a.cs?(AIRLINE[a.cs.slice(0,3)]&&!a.mil?AIRLINE[a.cs.slice(0,3)]:a.mil?'Military':''):a.mil?'Military':'';
const title=a=>a.cs||(a.mil?'Military aircraft':a.cat==='A7'?'Helicopter':'Aircraft, call sign not shown');
const high=a=>a.gnd?'On the ground':a.alt==null?'Height not sent':`${N(Math.round(Math.max(0,a.alt)*.3048/10)*10)} m`;
const climb=a=>a.gnd||a.vr==null?'':a.vr>300?'climbing':a.vr<-300?'descending':'level';

/* ---------- radio bands ---------- */
/* low MHz, high MHz, where (W Europe and US alike, E Europe, U United States), title, plain words. Every edge was read in an official table, rule or decision, listed in NOTES.md. test/bands.test.mjs looks up known frequencies. */
const REF={W:['ITU Radio Regulations, article 5','https://www.itu.int/pub/R-REG-RR-2024'],E:['European Common Allocation Table (ERC Report 25)','https://docdb.cept.org/document/593'],U:['FCC table of frequency allocations','https://www.fcc.gov/sites/default/files/fcctable.pdf']};
const BANDS=`.003 .03 W Very low frequency|Signals that reach submarines, and time signals. Aerials are enormous.
.03 .1485 W Low frequency time signals|Time signals that set radio clocks, and military links.
.1357 .1378 W Amateur radio, 2200 m|A narrow slot for licensed radio amateurs.
.1485 .255 E Long wave radio|A few national AM stations. Many have closed.
.255 .2835 E Long wave radio and aircraft beacons|Shared by AM stations and navigation beacons.
.19 .435 U Aircraft and marine beacons|Navigation beacons that send their name in Morse code.
.2835 .435 E Aircraft and marine beacons|Navigation beacons that send their name in Morse code.
.435 .505 E Ship radio, medium wave|Mostly quiet now. Safety text in local languages (NAVTEX) is on 490 kHz.
.435 .51 U Ship radio, medium wave|Mostly quiet now. Safety text (NAVTEX) is on 490 kHz.
.472 .479 W Amateur radio, 630 m|A narrow slot for licensed radio amateurs.
.505 .5265 E Safety text for ships, and beacons|Weather and warnings for ships (NAVTEX) on 518 kHz, and aircraft beacons.
.51 .535 U Safety text for ships, and beacons|Weather and warnings for ships (NAVTEX) on 518 kHz, and aircraft beacons.
.5265 1.6065 E AM radio|Medium wave broadcasting. Travels much further at night.
.535 1.705 U AM radio|Medium wave broadcasting. Travels much further at night.
1.6065 30 E Shortwave|Signals bounce off the upper air and can cross oceans. Shared by broadcasters, ships, aircraft, armed forces and radio amateurs in narrow slices.
1.705 30 U Shortwave|Signals bounce off the upper air and can cross oceans. Shared by broadcasters, ships, aircraft, armed forces and radio amateurs in narrow slices.
1.81 2 E Amateur radio, 160 m|Licensed radio amateurs, shared with ships and others above 1.85 MHz.
1.8 2 U Amateur radio, 160 m|Licensed radio amateurs.
2.1735 2.1905 W Ship distress, medium wave|Distress and safety calls at sea, centred on 2182 kHz.
2.85 3.025 W Aircraft over oceans|Long range voice between aircraft and control centres.
3.4 3.5 W Aircraft over oceans|Long range voice between aircraft and control centres.
3.5 3.8 E Amateur radio, 80 m|Licensed radio amateurs, mostly evenings and nights.
3.5 4 U Amateur radio, 80 m|Licensed radio amateurs, mostly evenings and nights.
3.95 4 E Shortwave broadcasting, 75 m|International radio stations.
4.063 4.438 W Ships, shortwave|Long range calls between ships and shore.
4.65 4.7 W Aircraft over oceans|Long range voice between aircraft and control centres.
5.3515 5.3665 W Amateur radio, 60 m|A narrow shared slot for licensed radio amateurs.
5.48 5.68 W Aircraft over oceans|Long range voice between aircraft and control centres.
5.9 6.2 W Shortwave broadcasting, 49 m|International radio stations.
6.2 6.525 W Ships, shortwave|Long range calls between ships and shore.
6.525 6.685 W Aircraft over oceans|Long range voice between aircraft and control centres.
7 7.2 E Amateur radio, 40 m|Licensed radio amateurs, day and night.
7 7.3 U Amateur radio, 40 m|Licensed radio amateurs, day and night.
7.2 7.45 E Shortwave broadcasting, 41 m|International radio stations.
7.3 7.4 U Shortwave broadcasting, 41 m|International radio stations.
8.195 8.815 W Ships, shortwave|Long range calls between ships and shore.
8.815 8.965 W Aircraft over oceans|Long range voice between aircraft and control centres.
9.4 9.9 W Shortwave broadcasting, 31 m|International radio stations.
10.005 10.1 W Aircraft over oceans|Long range voice between aircraft and control centres.
10.1 10.15 W Amateur radio, 30 m|Licensed radio amateurs, Morse and data.
11.275 11.4 W Aircraft over oceans|Long range voice between aircraft and control centres.
11.6 12.1 W Shortwave broadcasting, 25 m|International radio stations.
12.23 13.2 W Ships, shortwave|Long range calls between ships and shore.
13.26 13.36 W Aircraft over oceans|Long range voice between aircraft and control centres.
13.553 13.567 W Contactless cards and tags|Bank cards, passes and phone taps (NFC) on 13.56 MHz. Reach is a few centimetres.
13.57 13.87 W Shortwave broadcasting, 22 m|International radio stations.
14 14.35 W Amateur radio, 20 m|The main band for amateur contacts between continents.
15.1 15.8 W Shortwave broadcasting, 19 m|International radio stations.
16.36 17.41 W Ships, shortwave|Long range calls between ships and shore.
17.48 17.9 W Shortwave broadcasting, 16 m|International radio stations.
17.9 17.97 W Aircraft over oceans|Long range voice between aircraft and control centres.
18.068 18.168 W Amateur radio, 17 m|Licensed radio amateurs.
21 21.45 W Amateur radio, 15 m|Licensed radio amateurs, best in daylight.
18.9 19.02 W Shortwave broadcasting, 15 m|International radio stations.
21.45 21.85 W Shortwave broadcasting, 13 m|International radio stations.
21.924 22 W Aircraft over oceans|Long range voice between aircraft and control centres.
22 22.855 W Ships, shortwave|Long range calls between ships and shore.
25.67 26.1 W Shortwave broadcasting, 11 m|Set aside for international radio stations, little used.
24.89 24.99 W Amateur radio, 12 m|Licensed radio amateurs.
26.96 27.41 W CB radio|Citizens' band: short range voice that needs no exam. Also toys, remote controls and industrial heating.
28 29.7 W Amateur radio, 10 m|Licensed radio amateurs. Opens worldwide when the sun is active.
30 50 U Older two-way radio|Government, business and public safety voice radio.
30 47 E Military and private radio|Armed forces, wireless microphones and older two-way radio.
50 52 E Amateur radio, 6 m|Licensed radio amateurs. Limits differ by country.
50 54 U Amateur radio, 6 m|Licensed radio amateurs.
54 72 U Television, channels 2 to 4|Broadcast TV.
68 74.8 E Private two-way radio|Business and military voice radio.
69.9 70.5 E Amateur radio, 4 m|Licensed radio amateurs, in some countries only.
74.8 75.2 W Runway marker beacons|Older beacons under the approach to a runway.
76 88 U Television, channels 5 and 6|Broadcast TV.
75.2 87.5 E Private two-way radio|Business and military voice radio.
87.5 108 E FM radio|Broadcast stations. Reach is roughly line of sight.
88 108 U FM radio|Broadcast stations. Reach is roughly line of sight.
108 117.975 W Aircraft navigation|Runway guidance (ILS) and direction beacons (VOR).
117.975 137 W Air band|Pilots talking to air traffic control, in AM voice.
137 138 W Weather and data satellites|Satellites sending pictures and data down.
138 144 E Military and private radio|Armed forces and some business radio.
138 144 U Federal and military radio|Government voice and data.
144 146 E Amateur radio, 2 m|The most used local amateur band.
144 148 U Amateur radio, 2 m|The most used local amateur band.
146 156 E Private two-way radio|Taxis, security, businesses and services.
148 150.05 U Satellite uplinks|Small data satellites, and government radio.
150.8 156 U Business and public safety radio|Companies, police, fire and ambulance in some areas.
156 162.0375 E Marine VHF|Ships, ports and coastguards, shared with some land radio. The top end carries ship positions (AIS).
156 157.45 U Marine VHF|Ships, ports and coastguards.
157.45 161.775 U Business and public safety radio|Companies, railways and services, with a few ship channels.
161.775 162.0375 U Marine VHF|Shore stations, and ship positions (AIS).
162.0375 169.4 E Private two-way radio|Businesses and services.
162.0375 173.2 U Federal two-way radio|Government agencies, plus the weather radio channels.
169.4 169.8125 E Meters and hearing aids|Smart meters, alarms and hearing devices at low power.
169.8125 174 E Private two-way radio|Businesses and services.
174 230 E Digital radio and TV|DAB radio, some TV, and stage microphones.
174 216 U Television, channels 7 to 13|Broadcast TV, and stage microphones.
219 220 U Amateur data links|Licensed radio amateurs, second to other users.
220 222 U Business two-way radio|Narrow channels for companies and services.
222 225 U Amateur radio, 1.25 m|Licensed radio amateurs.
225 328.6 U Military aircraft radio|Voice between military aircraft and controllers.
230 328.6 E Military aircraft radio|Voice between military aircraft and controllers. Some countries use 230 to 240 MHz for digital radio.
328.6 335.4 W Runway glide path|Tells landing aircraft if they are too high or low.
335.4 380 W Military radio|Mostly armed forces.
380 385 E Emergency services|Digital radio, usually encrypted (TETRA), for police, fire and ambulance. Radios sending. Paired with 390 to 395 MHz.
390 395 E Emergency services|Digital radio, usually encrypted (TETRA), for police, fire and ambulance. Masts sending to radios.
380 399.9 U Military radio|Mostly armed forces.
400.15 406 W Weather balloons|Balloons sending readings to the ground, and data to and from weather satellites. Medical implants use 401 to 406 MHz.
406 406.1 W Distress beacons only|Emergency beacons on ships, aircraft and people, picked up by satellites. Nothing else may transmit here.
406.1 420 U Federal two-way radio|Government agencies.
406.1 430 E Private digital radio|Utilities, transport and airports.
420 450 U Radar and amateur radio, 70 cm|Military radar shares this with licensed radio amateurs.
430 440 E Amateur radio, 70 cm|Licensed radio amateurs share this with other users.
433.05 434.79 E Key fobs and sensors|Car keys, weather sensors, doorbells and garage doors. No licence, low power.
440 470 E Private two-way radio|Businesses, transport and events.
446 446.2 E Walkie-talkies (PMR446)|Handheld radios anyone may use, half a watt at most.
450 470 U Business and public safety radio|Companies, security, police and fire.
462.5375 462.7375 U Walkie-talkies (FRS and GMRS)|Family radios need no licence. GMRS needs a licence but no exam.
467.5375 467.7375 U Walkie-talkies (FRS and GMRS)|Family radios need no licence. GMRS needs a licence but no exam.
470 694 E Television|Digital broadcast TV, with stage microphones in the gaps.
470 608 U Television|Digital broadcast TV, with stage microphones in the gaps.
608 614 U Radio astronomy and hospital monitors|Kept quiet for telescopes. Hospitals use it for patient monitors.
614 698 U Mobile phones, 600 MHz|4G and 5G with long reach.
694 791 E Mobile phones, 700 MHz|4G and 5G with long reach.
698 806 U Mobile phones, 700 MHz|4G and 5G, with a slice for first responders.
791 862 E Mobile phones, 800 MHz|4G with long reach.
806 824 U Public safety and business radio|Trunked radio. Paired with 851 to 869 MHz.
824 849 U Mobile phones, 850 MHz|Phones sending. Paired with 869 to 894 MHz.
851 869 U Public safety and business radio|Trunked radio, base stations sending.
869 894 U Mobile phones, 850 MHz|Masts sending to phones.
863 870 E Smart devices, 868 MHz|Alarms, smart home gear, LoRa sensors. No licence, low power.
874.4 880 E Railway radio|Train drivers and control rooms (GSM-R and its successor).
880 915 E Mobile phones, 900 MHz|Phones sending. Paired with 925 to 960 MHz.
919.4 925 E Railway radio|Base stations sending to trains.
925 960 E Mobile phones, 900 MHz|Masts sending to phones.
896 901 U Business radio|Two-way radio and private data. Paired with 935 to 940 MHz.
902 928 U Smart devices and amateur radio|Meters, LoRa sensors, cordless gear. No licence at low power. Shared with radar and amateurs.
928 960 U Business data and paging|Meter links, pagers and studio links.
960 1215 W Aircraft radar replies and distance|Where aircraft answer radar and send their position (1090 MHz).
1164 1300 W Satellite navigation, extra signals|Second and third signals of GPS, Galileo, GLONASS and BeiDou, shared with radar.
1240 1300 W Amateur radio, 23 cm|Licensed radio amateurs, second to radar and navigation.
1300 1390 W Long range radar|Air traffic and defence radar.
1400 1427 W Radio telescopes only|Hydrogen in space glows here. All transmitting is banned.
1427 1518 E Mobile phones, extra downlink|4G and 5G in some countries.
1435 1525 U Aircraft testing|Data from aircraft on test flights.
1525 1559 W Satellite phones, down|Inmarsat and similar satellites sending to ships, aircraft and terminals.
1559 1610 W Satellite navigation|The main GPS, Galileo, GLONASS and BeiDou signals. Very faint, so easily jammed.
1610 1626.5 W Satellite phones|Iridium and Globalstar handsets.
1626.5 1660.5 W Satellite phones, up|Terminals sending to Inmarsat and similar satellites.
1675 1710 W Weather satellites|Pictures and balloon data sent down.
1695 1710 U Mobile phones, AWS|Phones sending, kept away from weather satellite dishes.
1710 1785 E Mobile phones, 1800 MHz|Phones sending.
1710 1780 U Mobile phones, AWS|Phones sending.
1805 1880 E Mobile phones, 1800 MHz|Masts sending to phones.
1850 1920 U Mobile phones, PCS|Phones sending.
1880 1900 E Cordless home phones (DECT)|No licence needed.
1900 1910 E Railway radio|The newer train radio system.
1920 1930 U Cordless home phones (DECT)|No licence needed.
1920 1980 E Mobile phones, 2100 MHz|Phones sending.
1930 2000 U Mobile phones, PCS|Masts sending to phones.
1980 2010 E Satellite phones and aircraft internet, up|Terminals sending to satellites. Paired with 2170 to 2200 MHz.
2025 2110 W Commands to spacecraft|Ground stations sending to satellites, and mobile TV links.
2110 2170 E Mobile phones, 2100 MHz|Masts sending to phones.
2170 2200 E Satellite phones and aircraft internet, down|Satellites sending to terminals.
2110 2180 U Mobile phones, AWS|Masts sending to phones.
2200 2290 W Data from spacecraft|Satellites and rockets reporting their state.
2300 2400 E Mobile phones, 2300 MHz|4G and 5G in some countries. Cameras, military and radio amateurs elsewhere.
2320 2345 U Satellite radio|SiriusXM.
2400 2483.5 W Wi-Fi, Bluetooth and microwaves|Free for anyone at low power. Also ovens, drones and Zigbee.
2496 2690 U Mobile phones, 2.5 GHz|4G and 5G.
2500 2690 E Mobile phones, 2.6 GHz|4G and 5G.
2700 2900 W Airport radar|Air traffic and weather radar.
2900 3100 W Ship radar, S band|Large ships' long range radar.
3400 3800 E 5G phones|The main 5G band.
3450 3980 U 5G phones|The main 5G band, with shared CBRS at 3550 to 3700 MHz.
3980 4140 U Satellite downlinks, moving to 5G|The FCC decided in July 2026 to auction this part for 5G in 2027. Dishes use it until they are moved.
3700 4200 E Satellite downlinks, C band|TV and data links to big dishes. The lower part is shared with 5G.
4160 4200 U Satellite downlinks, C band|TV and data links to big dishes.
3800 4200 E Local 5G networks|Low power networks for factories, ports and campuses, in countries that allow it.
4200 4400 W Aircraft height sensors|Radio altimeters that measure height above ground.
4940 4990 U Public safety data|Emergency service links.
5030 5091 W Landing systems and drones|Aircraft landing aids and drone control links.
5150 5350 E Wi-Fi, 5 GHz|Mostly for use indoors.
5150 5350 U Wi-Fi, 5 GHz|Indoors and out. From 5250 MHz it must step aside for radar.
5470 5725 W Wi-Fi, 5 GHz|Wi-Fi that must step aside for radar. Weather radar sits at 5600 to 5650 MHz.
5725 5875 E Low power gadgets and road tolls|Drone video, cordless gear and toll tags. No licence at low power.
5725 5895 U Wi-Fi, drones and links|Wi-Fi, drone video and cordless gear.
5875 5935 E Cars talking to cars|Road safety messages.
5895 5925 U Cars talking to cars|Road safety messages.
5925 7125 U Wi-Fi, 6 GHz|Wi-Fi 6E and 7, shared with fixed links.
5945 6425 E Wi-Fi, 6 GHz|Wi-Fi 6E and 7, shared with fixed links.
8025 8400 W Earth pictures from space|Imaging satellites sending pictures down.
8500 9200 W Radar|Military, weather and survey radar.
9200 9500 W Ship and aircraft radar, X band|Boat radar, aircraft weather radar and radar beacons.
10700 12750 E Satellite TV|Dish TV and satellite internet.
10700 12700 U Satellite TV and internet|Dish TV and satellite internet.
14000 14500 W Satellite uplinks|Dishes sending to satellites.
17700 20200 W Satellite downlinks, Ka band|Satellite internet, shared with fixed links.
24000 24250 W Motion sensors|Door openers, speed sensors and short range radar.
24250 27500 E 5G, very fast|Short range 5G hot spots.
24250 24450 U 5G, very fast|Short range 5G hot spots.
24750 25250 U 5G, very fast|Short range 5G hot spots.
27500 28350 U 5G, very fast|Short range 5G hot spots.
27500 30000 W Satellite uplinks, Ka band|Terminals sending to satellites.
37000 40000 U 5G, very fast|Short range 5G hot spots.
40500 43500 E 5G, very fast|Set aside for short range 5G.
47200 48200 U 5G, very fast|Set aside for short range 5G.
57000 71000 W Very short range data|60 GHz links and gesture sensors. Air absorbs it within a few hundred metres.
71000 76000 W Fixed links|Fast links between masts.
76000 81000 W Car radar|Sensors behind bumpers for cruise control and braking.
81000 86000 W Fixed links|Fast links between masts.`.split('\n').map(l=>{const m=l.match(/^(\S+) (\S+) ([WEU]) ([^|]+)\|(.+)$/);return{lo:+m[1],hi:+m[2],w:m[3],t:m[4],d:m[5]}});
/* exact channels: MHz, how close counts (MHz), title, words */
const SPOT=`.06 .0002 Radio clock signal|MSF in the UK, WWVB in the US and JJY in Japan set clocks here.
.0775 .0002 Radio clock signal DCF77|Sets radio clocks across much of Europe, from Germany.
.518 .001 NAVTEX|International safety text for ships, in English.
.49 .001 NAVTEX, local language|Safety text for ships in the local language.
2.182 .001 Ship distress voice|International calling and distress on medium wave.
2.1875 .001 Ship distress, digital|Automatic distress alerts.
5 .001 Time signal|WWV and others send exact time.
10 .001 Time signal|WWV and others send exact time.
15 .001 Time signal|WWV and others send exact time.
13.56 .007 NFC|Contactless cards and phone taps.
27.185 .003 CB channel 19|The usual lorry drivers' channel in the US.
121.5 .009 Aircraft emergency|Every tower and many pilots listen here. Never transmit unless there is an emergency.
123.1 .009 Search and rescue, aircraft|Used at the scene of a rescue.
129.125 .001 Aircraft data (ACARS), US|Short text between aircraft and airlines.
131.55 .001 Aircraft data (ACARS)|The main worldwide channel for short aircraft text.
131.725 .001 Aircraft data (ACARS), Europe|Short text between aircraft and airlines.
136.975 .005 Aircraft data (VDL Mode 2)|Newer digital messages for aircraft.
144.39 .002 Amateur position reports, North America|APRS packets.
144.8 .002 Amateur position reports, Europe|APRS packets.
145.8 .003 International Space Station|Astronauts talk to schools and amateurs here.
156.8 .003 Marine channel 16|Distress, safety and calling. Every ship listens.
156.525 .003 Marine channel 70|Digital distress alerts only, no voice.
156.65 .003 Marine channel 13|Talk between ships' bridges.
161.975 .003 Ship positions (AIS 1)|Every large ship sends its position here. The ships on this page come from this signal.
162.025 .003 Ship positions (AIS 2)|Every large ship sends its position here. The ships on this page come from this signal.
162.4 .003 Weather radio, US and Canada|Spoken forecasts all day.
162.425 .003 Weather radio, US and Canada|Spoken forecasts all day.
162.45 .003 Weather radio, US and Canada|Spoken forecasts all day.
162.475 .003 Weather radio, US and Canada|Spoken forecasts all day.
162.5 .003 Weather radio, US and Canada|Spoken forecasts all day.
162.525 .003 Weather radio, US and Canada|Spoken forecasts all day.
162.55 .003 Weather radio, US and Canada|Spoken forecasts all day.
243 .02 Military aircraft emergency|Twice 121.5 MHz, for military aircraft.
406.028 .03 Distress beacon|Satellites pick this up and pass the position to rescuers.
433.92 .05 Key fobs and sensors|The centre of the 433 MHz band.
978 .5 Light aircraft positions, US|A second position signal (UAT) used only below 18,000 ft in the US.
1030 .5 Radar asking aircraft|Ground radar asks and aircraft answer on 1090 MHz.
1090 .5 Aircraft positions (ADS-B)|Aircraft send position, height and call sign here. The aircraft on this page come from this signal.
1176.45 .5 GPS L5 and Galileo E5a|The newer, stronger navigation signal.
1227.6 .5 GPS L2|The second GPS signal.
1420.406 .01 Hydrogen line|The natural radio glow of hydrogen in space.
1544.5 .5 Distress beacons, down link|Satellites pass beacon alerts to the ground.
1575.42 .5 GPS L1 and Galileo E1|The signal every phone uses to find itself.`.split('\n').map(l=>{const m=l.match(/^(\S+) (\S+) ([^|]+)\|(.+)$/);return{f:+m[1],tol:+m[2],t:m[3],d:m[4]}});
const hz=m=>m<.3-1e-9?+(m*1e3).toPrecision(7)+' kHz':m<1000?+m.toPrecision(8)+' MHz':+(m/1e3).toPrecision(7)+' GHz',WHERE={W:'Worldwide',E:'Europe',U:'United States'};
const wave=m=>{const w=299.792458/m;return w>=1000?N(w/1000,1)+' km':w>=1?N(w,w<10?2:0)+' m':w>=.01?N(w*100,1)+' cm':N(w*1000,1)+' mm'};
const RANGE=[[.03,'Very low frequency (VLF)','Follows the ground for thousands of kilometres.'],[.3,'Low frequency (LF)','Follows the ground for hundreds of kilometres or more.'],[3,'Medium frequency (MF)','Follows the ground by day and bounces off the upper air at night.'],[30,'High frequency (HF)','Bounces off the upper air, so it can cross oceans.'],[300,'Very high frequency (VHF)','Travels roughly in a straight line, a little past the horizon.'],[3000,'Ultra high frequency (UHF)','Travels in a straight line and gets into buildings fairly well at the low end.'],[30000,'Super high frequency (SHF)','Needs a clear path. Walls and, at the top end, rain weaken it.'],[3e5,'Extremely high frequency (EHF)','Very short reach. Walls, rain and air itself block it.']];
const freq=s=>{
  let m=s.match(/^(?:marine |vhf )?(?:ch|channel)\s*(16|13|70)$/i);if(m)return{16:156.8,13:156.65,70:156.525}[m[1]];
  m=s.match(/^(\d{1,9}(?:[.,]\d{1,9})?)\s*(hz|khz|k|mhz|m|ghz|g)?$/i);if(!m)return null;
  return +m[1].replace(',','.')*{h:1e-6,k:.001,m:1,g:1000}[(m[2]||'m')[0].toLowerCase()];
};
function radio(f,typed,paint){
  if(!(f>=.003&&f<=3e5))throw Error('Enter a frequency between 3 kHz and 300 GHz, such as 121.5 MHz');
  const bare=/^[\d.,]+$/.test(typed),near=SPOT.filter(s=>Math.abs(s.f-f)<=s.tol),hit=BANDS.filter(b=>f>=b.lo-1e-9&&f<=b.hi+1e-9).sort((a,b)=>(a.hi-a.lo)-(b.hi-b.lo)),rg=RANGE.find(r=>f<=r[0]);
  const same=hit.length>0&&hit.every(b=>b.w==='W'),loc=['E','U'].map(w=>[w,hit.filter(b=>b.w===w||b.w==='W')]).slice(0,same?1:2),best=near[0]||hit[0],card=(w,l)=>kit.card(same?'Europe and United States':WHERE[w],...(l.length?l.map(b=>row(b.t,`${hz(b.lo)} to ${hz(b.hi)}${b.w==='W'?', much the same in most countries':''}`,b.d)):[h('p',{textContent:'Not in our short list for this region. Open the full table below.'})]),h('p',{className:'signals-src'},...['Full table: ',kit.link(...REF[w]),...(same?[' and ',kit.link(...REF.U)]:[])]));
  paint(
    kit.card(hz(f),h('p',{className:'signals-lead',textContent:best?best.t+'. '+best.d:'We have no main use on our short list for this frequency. The official tables below list every use.'}),bare&&h('p',{className:'signals-src',textContent:'Read as MHz. Add kHz or GHz if you meant that.'})),
    kit.stats([[wave(f),'length of one wave'],[rg[1].match(/\((.+)\)/)[1],rg[1].replace(/ \(.+/,'')]]),
    near.length>1&&kit.card('Known channels here',...near.map(s=>row(s.t,hz(s.f),s.d))),
    kit.grid(...loc.map(([w,l])=>card(w,l))),
    kit.card('How far it goes',h('p',{textContent:rg[2]})),
    kit.note('This lists what each band is set aside for, not what is on air near you. Countries differ inside each region, and outside Europe and the United States check your own national table. In some countries it is against the law to listen to, or repeat, messages not meant for you.'),
    kit.card('',kit.more('Every band in the list',...BANDS.map(b=>row(b.t,`${hz(b.lo)} to ${hz(b.hi)}, ${WHERE[b.w]}`,''))),h('p',{className:'signals-src'},'Short list made from the ',kit.link(...REF.W),', the ',kit.link(...REF.E),' and the ',kit.link(...REF.U),'. Simplified, so use the full table where it matters. Checked on 30 December 2026: the US and worldwide parts against the FCC table and rules, Europe against the October 2026 European table up to 385 MHz and the European radio committee\'s decisions above that.')),
    kit.exports('frequency',hit.map(b=>({from_MHz:b.lo,to_MHz:b.hi,where:WHERE[b.w],use:b.t,detail:b.d,source:REF[b.w][0]}))));
  return best?`${hz(f)}: ${best.t}`:`${hz(f)}: no main use on our list`;
}
const row=(t,sub,d)=>h('div',{className:'signals-line'},h('strong',{textContent:t}),h('span',{textContent:sub}),d&&h('p',{textContent:d}));

/* ---------- places ---------- */
const SPOTS={'Helsinki harbour':[60.155,24.96],'Heathrow Airport':[51.47,-.454],'New York':[40.7128,-74.006],'Tokyo Haneda':[35.549,139.78],'Gulf of Finland':[59.95,26]},EXAMPLES=[...Object.keys(SPOTS),'121.5 MHz','156.8 MHz','1090 MHz'];
const ask=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(20000)}),j=await r.json().catch(()=>null);if(!r.ok||!j)throw Object.assign(Error(j?.error||'That source did not answer'),{say:j?.error||'That source did not answer'});return j};
async function place(v){
  const k=Object.keys(SPOTS).find(k=>k.toLowerCase()===v.toLowerCase());if(k)return{la:SPOTS[k][0],lo:SPOTS[k][1],name:k,more:[]};
  const p=pt(v);if(p)return{la:p[0],lo:p[1],name:`${p[0].toFixed(3)}, ${p[1].toFixed(3)}`,more:[]};
  if(/^-?\d+(\.\d+)?[,\s]+-?\d+(\.\d+)?$/.test(v))throw Error('Those coordinates are outside the map. Latitude goes to 90 and longitude to 180.');
  if(v.length<2)throw Error('Type a place, coordinates or a frequency');
  const r=(await ask('/api/t/geo?q='+encodeURIComponent(v.slice(0,200)))).results||[];if(!r.length)throw Error('No place found with that name. Check the spelling, or type coordinates such as 60.17, 24.94');
  return{la:r[0].lat,lo:r[0].lon,name:r[0].name,label:r[0].label,more:r.slice(1,5),geo:1};
}

/* ---------- satellites ---------- */
/* The last good copy stays on this device for three days, so the page still works when the source does not answer.
   The browser never asks CelesTrak itself: if it refuses our server, that is its answer. */
async function orbits(){
  const kept=store.get('signals_orbits',null);
  try{const d=await ask('/api/t/signals_sats');if(!(kept?.at>=d.at))store.set('signals_orbits',{at:d.at,sats:d.sats});return d}
  catch(e){if(kept?.sats?.length&&Date.now()-kept.at<3*DAY)return{at:kept.at,sats:kept.sats,old:true};throw e}
}
const NICE=[[/^ISS \(/,'International Space Station'],[/^CSS \(|TIANHE/,'Tiangong space station'],[/^HST$/,'Hubble Space Telescope']];
const satName=n=>NICE.find(x=>x[0].test(n))?.[1]||(/ R\/B/.test(n)?n.replace(/ R\/B.*/,'')+' rocket body':/ DEB/.test(n)?n.replace(/ DEB.*/,'')+' debris':n);
async function heavens(p,live){
  const d=await orbits(),now=Date.now(),sats=d.sats.map(ORB.load).filter(s=>s&&Math.abs(now-s.ep)<14*DAY),look=ORB.site(p.la,p.lo),g=ORB.gmst(now),u=ORB.sun(now),up=[];
  if(!sats.length)throw Object.assign(Error('old'),{say:'The satellite orbits we have are more than two weeks old, too old to trust'});
  for(const s of sats){const q=s.at(now);if(!q)continue;const v=look(q,g);if(v.el>0)up.push({s,...v,...ORB.under(q,g),sunny:ORB.lit(q,u)})}
  up.sort((a,b)=>b.el-a.el);const G=ORB.grid(p.la,p.lo,now,24),pass=[],dark=G.some(x=>x.dark);let t=performance.now();
  if(dark)for(const s of sats){pass.push(...ORB.passes(s,p.la,p.lo,G,NICE.some(n=>n[0].test(s.name))?12:25));if(performance.now()-t>24){await new Promise(r=>setTimeout(r));if(!live())return null;t=performance.now()}}
  pass.sort((a,b)=>a.from.t-b.from.t);
  return{at:d.at,old:d.old,iss:sats.some(s=>/^ISS \(/.test(s.name)),all:sats.length,up,pass,dark,night:ORB.sunEl(u,p.la,g,p.lo)<-6,age:sats.map(s=>now-s.ep).sort((a,b)=>a-b)[sats.length>>1]};
}
const sky=o=>{                                    // the whole sky as a disc: centre is straight up, edge is the horizon, north at the top
  const n=(t,a,...k)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',t);for(const i in a)e.setAttribute(i,a[i]);e.append(...k);return e},xy=v=>{const r=(90-v.el)/90*100;return[120+r*Math.sin(v.az*R),120-r*Math.cos(v.az*R)]};
  const s=n('svg',{viewBox:'0 0 240 240',class:'signals-sky',role:'img','aria-label':`Sky chart with ${n1(o.up.length,'satellite')} above the horizon`});
  for(const e of[0,30,60])s.append(n('circle',{cx:120,cy:120,r:(90-e)/90*100,class:'ring'}));s.append(n('path',{d:'M120 20V220M20 120H220',class:'ring'}));
  for(const[t,x,y]of[['N',120,14],['E',231,124],['S',120,235],['W',9,124]])s.append(n('text',{x,y,'text-anchor':'middle'},t));
  const put=[];o.up.slice(0,60).forEach((v,i)=>{const[x,y]=xy(v),c=n('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:i<3?5:3.2,class:v.sunny?'lit':'dim'});c.append(n('title',{},`${satName(v.s.name)}, ${Math.round(v.el)} degrees up, ${pnt(v.az)}`));s.append(c);if(i<3&&!put.some(q=>Math.abs(q-y)<13)){put.push(y);s.append(n('text',{x:x>150?x-8:x+8,y:y+4,'text-anchor':x>150?'end':'start',class:'nm'},satName(v.s.name).slice(0,16)))}});
  return s;
};

/* ---------- map ---------- */
let map,box,ready=false,data=null,pick=null;
const css=n=>getComputedStyle(document.body).getPropertyValue(n).trim(),EMPTY={type:'FeatureCollection',features:[]};
function icon(kind,strong){
  const c=h('canvas',{width:44,height:44}),x=c.getContext('2d');x.translate(22,22);x.lineJoin='round';x.beginPath();
  if(kind==='air'){for(const[a,b]of[[0,-17],[3,-12],[3,-4],[17,5],[17,9],[3,5],[2.4,12],[7,16],[7,18],[0,16.4],[-7,18],[-7,16],[-2.4,12],[-3,5],[-17,9],[-17,5],[-3,-4],[-3,-12]])x.lineTo(a,b)}
  else if(kind==='ship'){for(const[a,b]of[[0,-16],[6,-6],[6,14],[-6,14],[-6,-6]])x.lineTo(a,b)}
  else if(kind==='still')x.rect(-6,-6,12,12);else x.arc(0,0,7,0,7);
  x.closePath();x.lineWidth=5;x.strokeStyle=css('--ink');x.stroke();x.fillStyle=strong?css('--fg'):kind==='ship'||kind==='still'?css('--ink'):'#b9b9bf';x.fill();
  if(!strong){x.lineWidth=kind==='air'?0:2.4;if(x.lineWidth&&kind!=='air'){x.strokeStyle=css('--fg');x.stroke()}}
  return x.getImageData(0,0,44,44);
}
function start(){
  if(map||!window.maplibregl||!box)return;
  const bg=css('--bg'),v=(id,l,o)=>({id,source:'omt','source-layer':l,...o}),nm=['coalesce',['get','name:en'],['get','name']],text=(o,c)=>({type:'symbol',...o,layout:{'text-font':['Noto Sans Regular'],'text-size':12,'text-max-width':8,...o.layout},paint:{'text-color':c,'text-halo-color':bg,'text-halo-width':1.4}});
  try{
    maplibregl.setWorkerUrl('/vendor/maplibre-gl-csp-worker.js');
    map=new maplibregl.Map({container:box,center:[24.96,60.15],zoom:7,maxZoom:14,attributionControl:false,cooperativeGestures:matchMedia('(pointer:coarse)').matches,dragRotate:false,pitchWithRotate:false,fadeDuration:mode==='performance'?0:200,pixelRatio:mode==='performance'?1:Math.min(devicePixelRatio,2),
      style:{version:8,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',sources:{omt:{type:'vector',url:'https://tiles.openfreemap.org/planet'},ring:{type:'geojson',data:EMPTY},pts:{type:'geojson',data:EMPTY}},layers:[
        {id:'bg',type:'background',paint:{'background-color':'#1d1d20'}},v('water','water',{type:'fill',paint:{'fill-color':bg,'fill-outline-color':'#3a3a40'}}),v('road','transportation',{type:'line',minzoom:6,filter:['in',['get','class'],['literal',['motorway','trunk']]],paint:{'line-color':'#3b3b41','line-width':1}}),v('air','aeroway',{type:'line',minzoom:10,filter:['==',['geometry-type'],'LineString'],paint:{'line-color':'#66666e','line-width':2}}),v('edge','boundary',{type:'line',filter:['all',['<=',['get','admin_level'],2],['!=',['get','maritime'],1]],paint:{'line-color':'#6a6a72','line-width':1}}),
        {id:'ring',type:'line',source:'ring',paint:{'line-color':css('--dim'),'line-width':1.2,'line-dasharray':[3,3]}},
        {id:'towns',...text(v('towns','place',{minzoom:4,filter:['in',['get','class'],['literal',['city','town']]],layout:{'text-field':nm,'symbol-sort-key':['coalesce',['get','rank'],99]}}),'#a3a3aa')},
        {id:'pts',type:'symbol',source:'pts',layout:{'icon-image':['get','img'],'icon-rotate':['get','rot'],'icon-rotation-alignment':'map','icon-allow-overlap':true,'icon-ignore-placement':true,'icon-size':['interpolate',['linear'],['zoom'],5,.36,9,.6,12,.8],'symbol-sort-key':['get','z']}},
        {id:'sel',type:'circle',source:'pts',filter:['==',['get','id'],''],paint:{'circle-radius':19,'circle-color':'rgba(0,0,0,0)','circle-stroke-color':css('--fg'),'circle-stroke-width':2.5}},
        {id:'lab',...text({source:'pts',minzoom:8,filter:['!=',['get','t'],''],layout:{'text-field':['get','t'],'text-anchor':'left','text-offset':[1.3,0],'text-optional':true}},css('--fg'))}]}});
  }catch{map=null;box.replaceChildren(kit.note('This browser cannot draw the map (WebGL is off). The lists below still work.'));return}
  map.touchZoomRotate.disableRotation();map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');map.addControl(new maplibregl.ScaleControl({maxWidth:100}),'bottom-left');map.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-right');
  for(const k of['air','ship','still','dot'])for(const s of[0,1])map.addImage(k+s,icon(k,s),{pixelRatio:1});
  map.on('load',()=>{ready=true;draw();if(narrow()){const a=box.querySelector('.maplibregl-ctrl-attrib');a?.classList.remove('maplibregl-compact-show');a?.removeAttribute('open')}});
  map.on('click',e=>{const r=16,l=ready?map.queryRenderedFeatures([[e.point.x-r,e.point.y-r],[e.point.x+r,e.point.y+r]],{layers:['pts']}):[],d=f=>{const q=map.project(f.geometry.coordinates);return Math.hypot(q.x-e.point.x,q.y-e.point.y)};l.sort((a,b)=>d(a)-d(b));if(l[0])choose(l[0].properties.id)});
  map.on('mousemove',e=>{map.getCanvas().style.cursor=ready&&map.queryRenderedFeatures(e.point,{layers:['pts']}).length?'pointer':''});
}
function draw(){
  if(!map||!ready||!data)return;const{p,km}=data,F=(id,x,img,rot,t,z)=>({type:'Feature',geometry:{type:'Point',coordinates:[x.lo,x.la]},properties:{id,img,rot:rot||0,t,z}});
  const ring=[];for(let i=0;i<=72;i++){const b=i*5*R,d=km/6371,a=p.la*R,y=Math.asin(Math.sin(a)*Math.cos(d)+Math.cos(a)*Math.sin(d)*Math.cos(b));ring.push([p.lo+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(a),Math.cos(d)-Math.sin(a)*Math.sin(y))/R,y/R])}
  map.getSource('ring').setData({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:ring}});
  map.getSource('pts').setData({type:'FeatureCollection',features:[...data.ac.map((a,i)=>F('a'+i,a,'air'+(urgent(a)||a.mil?1:0),a.trk,a.cs,urgent(a)?9:a.gnd?1:3)),...data.ships.map((s,i)=>F('s'+i,s,(s.sog>.5?'ship':'still')+'0',s.sog>.5?s.hdg??s.cog:0,s.name,2)),...data.up.map((s,i)=>F('o'+i,s,'dot1',0,satName(s.s.name),4))]});
  map.setFilter('sel',['==',['get','id'],pick||'']);
  if(data.fit){data.fit=0;map.resize();const la=km/111.2,lo=la/Math.max(.1,Math.cos(p.la*R));map.fitBounds([[p.lo-lo,Math.max(-85,p.la-la)],[p.lo+lo,Math.min(85,p.la+la)]],{padding:14,duration:0})}
}

/* ---------- details ---------- */
const chosen=h('div',{className:'signals-pick'});chosen.setAttribute('aria-live','polite');
function choose(id,scroll){
  const k=id[0],x={a:data.ac,s:data.ships,o:data.up}[k]?.[+id.slice(1)];if(!x)return;pick=id;if(ready)map.setFilter('sel',['==',['get','id'],id]);
  let c;
  if(k==='a')c=[title(x),[['What it is',kindOf(x)],['Flown by',flown(x)],['Military',x.mil?'Yes, marked as military by adsb.lol\'s aircraft list':''],['Height',x.gnd?'On the ground':x.alt==null?'Not sent':`${high(x)} (${N(x.alt)} ft)${climb(x)?', '+climb(x):''}`],['Speed',x.gs==null?'':`${N(x.gs*1.852)} km/h (${N(x.gs)} knots)`],['Heading',x.trk==null?'':`${pnt(x.trk)} (${Math.round(x.trk)}°)`],['Climb or descent',x.gnd||x.vr==null?'':`${N(Math.abs(x.vr)*.00508,1)} m/s ${x.vr<0?'down':'up'}`],['Where',far(x)],[SQ[x.sq]?.[0]||'',SQ[x.sq]?.[1]||''],['Status sent',EMS[x.em]||''],['Position',`${{mlat:'Worked out from several receivers',tisb:'Relayed by a ground station',adsb:'Sent by the aircraft'}[x.how]}, ${n1(x.age,'second')} old when fetched`]].filter(r=>r[0]),!x.cs&&!x.mil?'Many light and private aircraft send their registration, which leads to an owner. So names are shown only for airline style flights, and this position is rounded to about 1 km.':'Height is measured against standard air pressure, so it can differ from real height by a few hundred metres.'];
  else if(k==='s')c=[x.name||'Ship with no name sent',[['What it is',x.kind],['Flag',x.flag],['Length',x.len?x.len+' m':''],['Doing',NAV[x.nav]||'Not sent'],['Speed',x.sog==null?'':`${N(x.sog,1)} knots (${N(x.sog*1.852,1)} km/h)`],['Heading',x.sog>.5&&(x.cog??x.hdg)!=null?pnt(x.cog??x.hdg):''],['Destination, typed by the crew',x.dest],['Depth below water',x.draught?N(x.draught,1)+' m':''],['Where',far(x)],['Last heard',x.seen?ago(x.seen):'']],'Flag comes from the ship\'s radio number. It is where the ship is registered, not who owns it.'];
  else c=[satName(x.s.name),[['Catalogue name',x.s.name],['Look',`${pnt(x.az)}, ${Math.round(x.el)}° above the horizon`],['Height',N(x.h)+' km'],['Distance from here',N(x.d)+' km'],['One orbit',N(x.s.mins)+' minutes'],['Light',x.sunny?'In sunlight':'In Earth\'s shadow, so it cannot be seen'],['Can you see it now',x.sunny&&data.night&&x.el>10?'Yes, if the sky is clear':'No'+(!data.night?', the sky is too bright':'')]],'Position worked out from its orbit, not from a live signal.'];
  chosen.replaceChildren(h('h3',{textContent:c[0]}),kit.kv(c[1]),h('p',{className:'signals-src',textContent:c[2]}));
  if(scroll){const f=()=>box.scrollIntoView({block:'start',behavior:mode==='performance'||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});f();if(ready&&k!=='o')map.jumpTo({center:[x.lo,x.la],zoom:Math.max(map.getZoom(),9)})}
}
const pickRow=(id,t,a,b)=>h('button',{type:'button',className:'signals-row',onclick:()=>choose(id,1)},h('strong',{textContent:t}),h('span',{textContent:a}),h('small',{textContent:b}));
const fold=(l,n,s)=>l.length<=n?l:[...l.slice(0,n),kit.more(s(l.length-n),...l.slice(n))];

/* ---------- the page ---------- */
let goRun;
let KMS=100,last='',where=null,nextAt=0;
const settle=p=>p.then(v=>({v}),e=>({e:e?.name==='TimeoutError'?'That source took too long':e?.say||'That source did not answer'}));
/* the satellite card and its line in the summary, once the orbits are in */
function satPart(O){
  const o=O.v,next=o?.pass.find(x=>x.from.t>Date.now()-6e4),stars=o?.pass.filter(x=>NICE.some(n=>n[0].test(x.s.name)))||[],say=x=>`${satName(x.s.name)} ${dayOf(x.from.t)==='today'?'':dayOf(x.from.t)+' '}at ${clock(x.from.t)}, look ${pnt(x.from.az)}`;
  const passRow=x=>h('div',{className:'signals-line'},h('strong',{textContent:satName(x.s.name)}),h('span',{textContent:`${dayOf(x.from.t)}, ${clock(x.from.t)} to ${clock(x.to.t)}`}),h('p',{textContent:`Appears in the ${pnt(x.from.az)}, highest at ${clock(x.top.t)} (${Math.round(x.top.el)}° up, ${pnt(x.top.az)}), ${x.fades?`then fades into Earth's shadow in the ${pnt(x.to.az)}`:`gone in the ${pnt(x.to.az)}`}.`}));
  return[O.e?`Satellites could not be checked: ${O.e}.`:o?`${n1(o.up.length,'bright satellite')} above the horizon. ${next?'Next you could see: '+say(next)+'.':o.dark?'None will be easy to see in the next 24 hours.':'The sky does not get dark enough to see any in the next 24 hours.'}`:'',
    kit.card('Satellites',O.e?kit.note('Could not check: '+O.e+'. There are always satellites overhead.','bad'):[
      kit.stats([[o.up.length,`of ${o.all} bright ones are up`],[o.pass.length,'you could see in 24 hours']]),
      stars.length>0&&h('h3',{textContent:'The famous ones'}),...stars.slice(0,4).map(passRow),!stars.some(x=>/^ISS/.test(x.s.name))&&o.iss&&h('p',{textContent:'The International Space Station will not be easy to see here in the next 24 hours.'}),
      h('h3',{textContent:'Next ones you could see'}),
      ...(o.pass.length?fold(o.pass.map(passRow),4,n=>n1(n,'more chance','more chances')):[h('p',{textContent:o.dark?'No bright satellite climbs high enough in a dark sky here in the next 24 hours. This is common in midwinter, when low satellites spend the night in Earth\'s shadow.':'The sun does not go far enough below the horizon here in the next 24 hours.'})]),
      o.pass.length>0&&h('p',{className:'signals-src',textContent:`Times are your device's time (${zone()}). They look like a steady moving star, no blinking. Clouds are not checked.`}),
      h('h3',{textContent:'Overhead now'}),h('div',{className:'signals-over'},h('div',{},sky(o),h('p',{className:'signals-key',textContent:'Centre is straight up, edge is the horizon. White: in sunlight. Gray: in shadow.'})),h('div',{},fold(o.up.map((s,i)=>pickRow('o'+i,satName(s.s.name),`${Math.round(s.el)}° up, ${pnt(s.az)}`,`${N(s.h)} km high · ${s.sunny?'in sunlight':'in shadow'}`)),5,n=>n1(n,'more satellite')))),
      h('p',{className:'signals-src'},'Orbits from ',kit.link('CelesTrak','https://celestrak.org/'),`, fetched ${ago(o.at)}${o.old?' (an older copy, because CelesTrak did not answer just now)':''}, typically ${n1(Math.max(1,Math.round(o.age/36e5)),'hour')} old. Positions are worked out on your device and are good to a few kilometres. This covers only the roughly 150 brightest satellites, not Starlink, GPS or TV satellites.`),
      o.pass.length>0&&kit.exports('satellite-passes',o.pass.map(x=>({satellite:x.s.name,starts:new Date(x.from.t).toISOString(),highest:new Date(x.top.t).toISOString(),ends:new Date(x.to.t).toISOString(),max_height_deg:Math.round(x.top.el),from_direction:pnt(x.from.az),to_direction:pnt(x.to.az)})))])];
}
async function run(v,{paint,live}){
  const f=freq(v);if(f!=null){where=null;return radio(f,v,paint)}
  if(/@/.test(v)||/^\+?\d[\d\s()-]{8,}$/.test(v))throw Error('Type a place, coordinates or a frequency');
  const p=where&&where.typed===v?where:await place(v);p.typed=v;if(!live())return'';where=p;last=v;
  /* a whole degree, the same as the server, so that neighbours share one saved answer. The distance is picked out here. */
  const q=`lat=${Math.round(p.la)+0}&lon=${Math.round(p.lo)+0}`,km=KMS;
  /* aircraft and ships are shown first; the satellite part fills in when it is ready */
  const later=settle(heavens(p,live)),[A,S]=await Promise.all([settle(ask('/api/t/signals_air?'+q)),settle(ask('/api/t/signals_sea?'+q).then(d=>d.more?ask('/api/t/signals_sea?'+q+'&full=1'):d))]);if(!live())return'';
  nextAt=A.v&&!A.v.old?A.v.at+18e4:Date.now()+6e4;const late=A.v&&Date.now()-A.v.at>24e4?` This was ${ago(A.v.at)}, not live`+(A.v.old?', because adsb.lol is not answering us now.':', to stay within the free limit.'):'';
  const near=l=>l.map(x=>Object.assign(x,from(p,x))).filter(x=>x.km<=km).sort((a,b)=>a.km-b.km),ac=near(A.v?.ac||[]),ships=near(S.v?.ships||[]);
  ac.sort((a,b)=>urgent(b)-urgent(a)||a.gnd-b.gnd||a.km-b.km);pick=null;chosen.replaceChildren(h('p',{className:'signals-src',textContent:'Tap anything on the map or in the lists to see its details here.'}));
  data={p,km,ac,ships,up:[],night:false,fit:1};
  const fly=ac.filter(a=>!a.gnd),mil=ac.filter(a=>a.mil),sos=ac.filter(urgent),mov=ships.filter(s=>s.sog>.5);
  const lead=[
    A.e?`Aircraft could not be checked: ${A.e}.`:ac.length?`${n1(ac.length,'aircraft','aircraft')} within ${km} km${late?'':' '+ago(A.v.at)}: ${N(fly.length)} in the air${ac.length-fly.length?` and ${N(ac.length-fly.length)} on the ground`:''}${mil.length?`, ${N(mil.length)} marked military`:''}.${late}`:`No aircraft we can show within ${km} km${late?'.'+late:' right now.'}`,
    S.e?`Ships could not be checked: ${S.e}.`:S.v.covered===false?'Ships: not covered here. The open ship source only hears the sea around Finland.':ships.length?`${n1(ships.length,'ship')} within ${km} km, ${N(mov.length)} moving.${S.v.old?` This was ${ago(S.v.at)}, because the source is not answering now.`:''}`:`No ships we can show within ${km} km right now.`];
  const again=btn('Refresh',()=>{if(Date.now()<nextAt)return toast(`The free sources limit how often we may ask. New data after ${clock(nextAt+6e4)}.`);V[ID].go(last)}),dist=h('div',{className:'chips'},h('span',{textContent:'Within'}),[50,100,200].map(k=>{const b=btn(k+' km',()=>{if(KMS===k)return;KMS=k;V[ID].go(last)},'chip'+(k===km?' on':''));b.setAttribute('aria-pressed',k===km);return b}));
  box??=h('div',{className:'signals-map'});
  const airRows=ac.map((a,i)=>pickRow('a'+i,title(a),[flown(a),kindOf(a)].filter(Boolean).join(', '),[high(a)+(climb(a)&&climb(a)!=='level'?', '+climb(a):''),a.gnd||a.gs==null?'':N(a.gs*1.852)+' km/h',far(a)].filter(Boolean).join(' · ')));
  const seaRows=ships.map((s,i)=>pickRow('s'+i,s.name||'Ship with no name sent',[s.kind,s.len&&s.len+' m',s.flag].filter(Boolean).join(', '),[s.sog>.5?`${N(s.sog,1)} knots ${pnt(s.cog??s.hdg??0)}`:NAV[s.nav]&&s.nav!==0?NAV[s.nav]:'Not moving',far(s)].join(' · ')));
  const satLine=h('p',{className:'signals-lead',textContent:'Working out the satellites.'}),satBox=kit.card('Satellites',kit.wait('Working'));
  paint(
    kit.card('Near '+p.name,...lead.map(s=>h('p',{className:'signals-lead',textContent:s})),satLine,p.label&&h('p',{className:'signals-src',textContent:'Place used: '+p.label}),p.more.length>0&&kit.more('Not the right place?',...p.more.map(m=>h('button',{type:'button',className:'signals-row',onclick:()=>V[ID].go(`${m.lat.toFixed(4)}, ${m.lon.toFixed(4)}`)},h('strong',{textContent:m.name}),h('span',{textContent:m.label})))),dist,kit.bar(again)),
    ...sos.map(a=>kit.note(h('div',{},h('strong',{textContent:`${title(a)} is sending an emergency signal`}),h('p',{textContent:`${SQ[a.sq]?SQ[a.sq].join(': '):'Status: '+EMS[a.em]+'.'} It is ${far(a)}. Air traffic control sees this too, so there is no need to report it.`})),'bad')),
    h('section',{className:'k-card signals-mapcard'},h('h2',{textContent:'Map'}),box,h('p',{className:'signals-key',textContent:'White planes: military or emergency. Gray planes: all others. Outlined shapes: ships, square when stopped. White dots: the ground under a satellite. Dashed ring: the area searched.'}),chosen),
    kit.card('Aircraft',A.e?kit.note('Could not check: '+A.e+'. This does not mean the sky is empty.','bad'):ac.length?fold(airRows,8,n=>n1(n,'more aircraft','more aircraft')):h('p',{textContent:'None to show. Aircraft that send no position, or that no volunteer receiver hears, are missing. That is common over seas, deserts and poorer countries.'}),!A.e&&h('p',{className:'signals-src'},`Heard ${ago(A.v.at)} by volunteer receivers, via `,kit.link('adsb.lol','https://www.adsb.lol/'),', ',kit.link('ODbL','https://opendatacommons.org/licenses/odbl/1-0/'),`. Fetched at most every 3 minutes, because the free source limits requests. Left out: aircraft whose operators asked for privacy, and unnamed ones on the ground${A.v.cut?', and all but the 1,500 nearest':''}.`),ac.length>0&&kit.exports('aircraft',ac.map(a=>({call_sign:a.cs,flown_by:flown(a),type:kindOf(a),military:a.mil,on_ground:a.gnd,height_ft:a.gnd?0:a.alt,speed_knots:a.gs,heading:a.trk,km_away:+a.km.toFixed(1),emergency:urgent(a)?a.sq||a.em:'',heard:new Date(A.v.at-a.age*1e3).toISOString()})))),
    kit.card('Ships',S.e?kit.note('Could not check: '+S.e+'. This does not mean the sea is empty.','bad'):S.v.covered===false?kit.note(h('p',{},'We cannot check ships here. The one open source we use covers the northern Baltic: the Gulf of Finland, the Gulf of Bothnia, Aland and the Finnish coast. ',btn('Show me ships near Helsinki',()=>V[ID].go('Helsinki harbour'),'chip'))):ships.length?fold(seaRows,8,n=>n1(n,'more ship')):h('p',{textContent:'None to show. Small ships do not have to send a position.'}),!S.e&&S.v.covered&&h('p',{className:'signals-src'},`Heard ${ago(S.v.at)}. Source: Fintraffic / `,kit.link('digitraffic.fi','https://www.digitraffic.fi/en/marine-traffic/'),', license ',kit.link('CC 4.0 BY','https://creativecommons.org/licenses/by/4.0/'),', cut down and reworded here. Left out: pleasure, sailing and fishing boats, and boats that do not say what they are.'),ships.length>0&&kit.exports('ships',ships.map(s=>({name:s.name,kind:s.kind,length_m:s.len,flag:s.flag,speed_knots:s.sog,course:s.cog,status:NAV[s.nav]||'',destination_typed:s.dest,km_away:+s.km.toFixed(1),heard:s.seen?new Date(s.seen).toISOString():''})))),
    satBox,
    kit.note('A snapshot, not for navigation or safety. This page keeps no record of aircraft or ships, sends no alerts and does not follow any one of them over time.'));
  if(window.maplibregl){start();draw()}else tpMapLib().then(()=>{if(box.isConnected){start();draw()}},()=>box.replaceChildren(kit.note('The map did not load. The lists below still work.')));
  const O=await later;if(!live())return'';const[line,part]=satPart(O);satLine.textContent=line;satBox.replaceWith(part);data.up=O.v?.up||[];data.night=O.v?.night;draw();
  return[A.e?'aircraft not checked':n1(ac.length,'aircraft','aircraft'),S.e?'ships not checked':S.v.covered===false?'ships not covered here':n1(ships.length,'ship'),O.e?'satellites not checked':n1(O.v.up.length,'satellite')+' up'].join(', ')+` near ${p.name}`;
}
tool({id:ID,name:'Aircraft, ships and satellites',group:'SIGINT',about:'Type a place to see the aircraft, ships around Finland and bright satellites near it. Or type a radio frequency, such as 121.5 MHz, to learn what it is used for.',takes:['coord'],kinds:['coord','place'],ask:'Place, coordinates or frequency',examples:EXAMPLES,button:'Look',
  icon:'M12 13a1 1 0 100-2 1 1 0 000 2zM8.5 15.5a5 5 0 010-7M15.5 8.5a5 5 0 010 7M5.6 18.4a9 9 0 010-12.8M18.4 5.6a9 9 0 010 12.8M12 13v8',
  verbs:'signals?(?: near| at| in| around)?|(?:planes|aircraft|ships|satellites) (?:near|over|at|around)|frequency',cmd:'signals',run,
  build({run}){goRun=run;return kit.bar(btn('Near me',()=>{if(!navigator.geolocation)return toast('This browser has no location service');navigator.geolocation.getCurrentPosition(p=>goRun(`${p.coords.latitude.toFixed(2)}, ${p.coords.longitude.toFixed(2)}`).catch(()=>{}),()=>toast('Your position was not shared'),{maximumAge:6e5,timeout:15000})}))},
  show(){if(map&&box?.isConnected)map.resize()}});
V[ID].go=v=>goRun(v).catch(()=>{});
if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(...[['adsb.lol','Live aircraft from volunteer receivers',()=>srcPing('/api/t/signals_air?lat=51&lon=0',d=>d.ac)],['Digitraffic marine','Ships around Finland',()=>srcPing('/api/t/signals_sea?lat=60&lon=25',d=>d.ships||d.more)],['CelesTrak','Orbits of bright satellites',()=>srcPing('/api/t/signals_sats',d=>d.sats?.length)]].map(([name,gives,test])=>({group:'Map and world events',name,gives,key:'',test,via:1})));
}
