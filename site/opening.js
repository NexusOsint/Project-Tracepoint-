'use strict';
/* The picture in the opening, played by intro.js. Grand Teton at night in dots, under the real northern sky. Time runs, and every star leaves its trace around the one point that stays still, right above the summit. The mountain's dots rise into the sky, the traces close into rings, the rings are the turning world, and as it slows down every trace becomes a dot again.
   Everything is worked out from the time alone, so the opening can hurry or jump. Needs land.js, and peak-tall.js or peak-wide.js for the mountain and the stars. Without WebGL2 it gives null. */
globalThis.tpScene=canvas=>{
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});if(!gl)return null;
  let hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
  const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,k)=>a+(b-a)*k,lin=(a,b,t)=>clamp((t-a)/(b-a)),ease=(a,b,t)=>{const k=lin(a,b,t);return k*k*k*(k*(k*6-15)+10)},rnd=i=>{const v=Math.sin(i*127.1+11.7)*43758.5453;return v-Math.floor(v)};

  /* ---------- small helpers over WebGL ---------- */
  const HEAD='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
  const prog=(vs,fs)=>{
    const p=gl.createProgram();for(const[k,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const o=gl.createShader(k);gl.shaderSource(o,HEAD+s);gl.compileShader(o);gl.attachShader(p,o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o)||'shader')}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p)||'program');
    const u={};let unit=0;for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const a=gl.getActiveUniform(p,i);u[a.name]=[gl.getUniformLocation(p,a.name),a.type,a.type===gl.SAMPLER_2D?unit++:0]}
    const set=o=>{for(const k in o){const x=u[k],v=o[k];if(!x)continue;const[l,type,n]=x;if(type===gl.SAMPLER_2D){gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,v.tex);gl.uniform1i(l,n)}else if(type===gl.FLOAT_VEC2)gl.uniform2fv(l,v);else gl.uniform1f(l,v)}};
    return{set,use(o){gl.useProgram(p);set(o)}}};
  /* attributes: [place, data, how many numbers, {type,div,stride,off,live}]. The same data is sent once */
  const shape=list=>{const v=gl.createVertexArray(),sent=new Map();gl.bindVertexArray(v);for(const[at,data,n,o={}]of list){let b=sent.get(data);if(!b)sent.set(data,b=gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,b);if(!b.sent){gl.bufferData(gl.ARRAY_BUFFER,data,o.live?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);b.sent=1}gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,n,o.type||gl.FLOAT,!!o.type,o.stride||0,o.off||0);if(o.div)gl.vertexAttribDivisor(at,1)}gl.bindVertexArray(null);
    return{on(){gl.bindVertexArray(v)},put(data){gl.bindBuffer(gl.ARRAY_BUFFER,[...sent.values()][0]);gl.bufferSubData(gl.ARRAY_BUFFER,0,data)}}};
  const sheet=(w,h)=>{
    w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));const tex=gl.createTexture(),fb=gl.createFramebuffer();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);
    for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);const drop=()=>{gl.deleteTexture(tex);gl.deleteFramebuffer(fb)};
    if(hdr&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){hdr=false;drop();return sheet(w,h)}
    return{tex,w,h,drop,on(clear=true){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);if(clear){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)}}}};
  const FULL='out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0.,1.);}',empty=gl.createVertexArray();
  const quad=()=>{gl.bindVertexArray(empty);gl.drawArrays(gl.TRIANGLES,0,3)},strip=(n,many)=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,n,many);
  const blend=m=>{if(!m)return gl.disable(gl.BLEND);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,m==='add'?gl.ONE:gl.ONE_MINUS_SRC_ALPHA)};

  /* ---------- size ---------- */
  let W=0,H=0,r=1,fine=1,tall=true,cx,cy,R,a,b,soft=[];
  function fit(){
    W=canvas.clientWidth||innerWidth;H=canvas.clientHeight||innerHeight;tall=W/H<.95;r=Math.min(devicePixelRatio||1,2)*fine;if(W*H*r*r>2.7e6)r=Math.sqrt(2.7e6/(W*H));
    canvas.width=Math.round(W*r);canvas.height=Math.round(H*r);cx=W/2;cy=H*(tall?.4:.39);R=tall?Math.min(W*.335,H*.19):H*.235;
    for(const s of[a,b,...soft])s?.drop();a=sheet(W*r,H*r);b=sheet(W*r,H*r);soft=[];for(let i=1;i<6;i++)soft.push(sheet(canvas.width/2**i,canvas.height/2**i))}

  /* ---------- the glow and the final picture ---------- */
  const down=prog(FULL,`in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 px;uniform float cut;void main(){vec3 c=texture(a,uv).rgb*4.+texture(a,uv+px).rgb+texture(a,uv-px).rgb+texture(a,uv+px*vec2(1,-1)).rgb+texture(a,uv+px*vec2(-1,1)).rgb;c/=8.;float m=max(c.r,max(c.g,c.b));c*=smoothstep(cut*.5,cut+.2,m+.0001);o=vec4(c,1.);}`),
  up=prog(FULL,`in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 px;uniform float w;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){float s=i<2?1.:-1.,q=i%2==0?1.:-1.;c+=texture(a,uv+px*vec2(s,q)*.7).rgb*2.;c+=texture(a,uv+px*(i<2?vec2(s*q*1.4,0):vec2(0,s*q*1.4))).rgb;}o=vec4(c/12.*w,1.);}`),
  last=prog(FULL,`in vec2 uv;out vec4 o;uniform sampler2D a,b;uniform float glow,t;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    void main(){vec3 c=texture(a,uv).rgb+texture(b,uv).rgb*glow;c=c/(1.+max(vec3(0),c-.72)*.55);c=min(c,vec3(1.))*vec3(.953,.953,.941);c=max(c,vec3(.0235,.0235,.0275)+c*(1.-.0235));c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)/255.*1.4;o=vec4(c,1.);}`);
  const show=(src,glow,t)=>{blend(0);let from=src;soft.forEach((s,i)=>{s.on();down.use({a:from,px:[1/from.w,1/from.h],cut:i?0:.16});quad();from=s});blend('add');for(let i=soft.length-1;i;i--){soft[i-1].on(false);up.use({a:soft[i],px:[1/soft[i].w,1/soft[i].h],w:.9});quad()}
    blend(0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);last.use({a:src,b:soft[0],glow,t});quad()};

  /* ---------- how fast the sky turns, and so how far it has turned ---------- */
  const REST=8.25,rate=t=>.05+.62*ease(.6,2.2,t)+.35*ease(2.4,4.4,t)+5.6*ease(4.3,5.5,t)*(1-ease(5.45,6.75,t))-.9*ease(5.6,6.8,t),turned=[0];for(let i=1;i<=1200;i++)turned.push(turned[i-1]+rate((i-.5)/100)/100);
  const turn=t=>{const q=clamp(t,0,11.99)*100,i=Math.floor(q);return mix(turned[i],turned[i+1],q-i)+Math.max(0,t-11.99)*rate(12)};
  /* shifted so that the Americas face us when it comes to rest */
  const facing=t=>turn(t)-turn(REST)+1.62,TILT=.42;

  /* ---------- stars and the world: a dot when nothing moves, an arc while it turns ---------- */
  const arc=prog(`layout(location=0)in vec4 A;layout(location=1)in vec4 B;uniform vec2 S,P,C;uniform float f,Rg,be,m,th,L,segs,tail,gain,front,t,size;out vec3 col;out vec2 q;flat out float w;
    vec3 ball(float d,float l){float sd=sin(d),cd=cos(d);return vec3(sd*sin(l),cd*cos(be)-sd*cos(l)*sin(be),cd*sin(be)+sd*cos(l)*cos(be));}
    vec2 at(float d,float l){vec2 a=P+2.*f*tan(d*.5)*vec2(sin(l),cos(l));vec3 b=ball(d,l);return mix(a,C+Rg*vec2(b.x,-b.y),m);}
    void main(){float s=float(gl_VertexID>>1)/segs,v=float(gl_VertexID&1)*2.-1.,d=A.x,len=min(L*(B.w>1.?B.w-1.:1.),6.2),l1=A.y+th,l0=l1-len,mid=(l0+l1)*.5;w=A.w*size;
    float px=max(length(at(d,mid+.01)-at(d,mid-.01))/.02,1.2),e=(w+1.2)/px,l=mix(l0-e,l1+e,s);vec2 p=at(d,l),n=at(d,l+.004)-at(d,l-.004);n=normalize(vec2(-n.y,n.x)+1e-6);p+=n*v*(w+1.2);
    q=vec2(max(l0-l,l-l1)*px,v*(w+1.2));float a=clamp((l-l0)/max(len,1e-3),0.,1.),tw=1.+.35*sin(t*(3.+5.*fract(A.y*7.))+A.y*40.)*(1.-smoothstep(.0,.25,len))*(1.-front);
    float g=A.z*gain*tw*mix(1.,mix(tail,1.,a*a),smoothstep(.02,.3,len));float z=ball(d,l).z;g*=mix(1.,smoothstep(-.05,.22,z)*(.35+.65*smoothstep(0.,.75,z)),front);if(B.w<1.)g/=1.+len/B.w*.8;if(B.w>.89&&B.w<.91)g*=1.-smoothstep(.02,.35,len);
    col=B.rgb*g;gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);}`,
  `in vec3 col;in vec2 q;flat in float w;uniform float r;out vec4 o;void main(){float d=length(vec2(max(q.x,0.),q.y));o=vec4(col*clamp((w-d)*r+.5,0.,1.),1.);}`);
  const each={div:1},world=[];
  {const Q=Math.PI/180,raw=atob(LAND),bit=(i,j)=>{if(j<0||j>71)return 0;const n=j*144+(i+144)%144;return raw.charCodeAt(n>>3)>>(n&7)&1};
  const land=(lo,la)=>{const a=(lo+178.75)/2.5,b=(88.75-la)/2.5,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;return(bit(i,j)*(1-u)+bit(i+1,j)*u)*(1-v)+(bit(i,j+1)*(1-u)+bit(i+1,j+1)*u)*v>=.5};
  /* [longitude, distance from the pole, brightness, size, gap to the next one] */
  for(const[d,want]of[[2.7,true],[5.4,false]])for(let la=90-d/2;la>-90;la-=d){const n=Math.max(1,Math.round(360*Math.cos(la*Q)/d));for(let i=0;i<n;i++){const lo=-180+(i+.5)*360/n;if(land(lo,la)===want)world.push([lo*Q,(90-la)*Q,want?.78:.3,want?.72:.3,2*Math.PI/n])}}
  for(const h of HOT)world.push([h[0]*Q,(90-h[1])*Q,1,.86,.9])}
  const globe=shape([[0,new Float32Array(world.flatMap(([lo,d,g,s])=>[d,lo,g,s])),4,each],[1,new Float32Array(world.flatMap(p=>[1,1,1,p[4]])),4,each]]);

  /* ---------- the mountain, the lake and the stars, once their file is here ---------- */
  const PLACE=`uniform vec2 S;uniform float PW,yw,push,cx;vec2 put(vec2 p,float near){float k=1.+push*(.35+near);return vec2(cx+(p.x-.5)*PW*k,yw-p.y*PW*(1.+push*.6));}`;
  let M=null,stars,rock,dots,mtn,fill,sky,lake,stroke,streak;
  function peak(d){
    M=null;if(!d)return;const val=(s,i)=>{const c=s.charCodeAt(i);return c>92?c-41:c-40},pk=new Uint8Array(d.n*12),v=new DataView(pk.buffer),l=[0,0,0,0,0,0],was=[0,0,0,0,0,0];
    for(let i=0,p=0,x=0,y=0,near=0;i<d.n;i++){
      let k;while((k=val(d.x,p++))>78)if(k===80){y+=8;x=0}else x+=79;x+=k;near=(near+val(d.near,i))%16;
      for(let f=0;f<6;f++)l[f]=((f?clamp(Math.round(l[f-1]+(i?(was[f]-was[f-1])*.5:0)),0,15):was[0])+val(d.light[f],i))%16;
      /* stored row by row, but drawn in a mixed order, so that chance by number is not chance by place */
      const j=i*7919%d.n*12;v.setUint16(j,Math.min(65535,x/d.u*65535),true);v.setUint16(j+2,(y+val(d.y,i))/d.u*65535,true);pk[j+4]=near*17;for(let f=0;f<6;f++)pk[j+5+f]=(was[f]=l[f])*17}
    const some=(type,n,off)=>[pk,n,{type,stride:12,off}];dots=shape([[0,...some(gl.UNSIGNED_SHORT,2,0)],[1,...some(gl.UNSIGNED_BYTE,4,4)],[2,...some(gl.UNSIGNED_BYTE,3,8)]]);
    /* its outline, filled black, so that no star shines through the rock */
    const edge=[],n=d.sky.length;for(let i=0,y=0;i<n;i++){y+=val(d.sky,i)-40;edge.push(i/(n-1),y/d.u-.004,i/(n-1),-.05)}rock=shape([[0,new Float32Array(edge),2]]);rock.n=n*2;
    const s=d.stars,sort=[];for(let i=0,p=0,far=0;i<s.n;i++){let k;while((k=val(s.d,p++))===80)far+=80;far+=k;sort.push([far/24*Math.PI/180,(val(s.r,i*2)*80+val(s.r,i*2+1))/6400*2*Math.PI,val(s.m,i)/5-1.5,val(s.c,i)/6-.3])}
    const A=[],B=[];sort.sort((p,q)=>p[2]-q[2]).forEach(([far,ra,mag,hue],i)=>{const warm=clamp((hue-.35)/1.2,-.5,1)*.34;A.push(far,Math.PI-ra+4.35,Math.min(Math.pow(10,-.248*(mag-2.2)),2.6),clamp(.42+.5*Math.pow(10,-.168*(mag-3.2)),.42,1.7));B.push(1+.16*warm,1-.1*Math.abs(warm),1-.55*warm,1.86+.28*rnd(i+.2))});
    stars=shape([[0,new Float32Array(A),4,each],[1,new Float32Array(B),4,each]]);stars.n=s.n;stars.lead=s.lead;
    mtn=prog(`layout(location=0)in vec2 A;layout(location=1)in vec4 B;layout(location=2)in vec3 D;`+PLACE+`uniform float t,li,r,gain,size,lift,Rg,top;uniform vec2 P;out float g,w;float h(uint k){uint n=uint(gl_VertexID)*3u+k;n=(n^61u)^(n>>16);n*=9u;n^=n>>4;n*=0x27d4eb2du;n^=n>>15;return float(n&0xffffffu)/16777216.;}
    void main(){float l[6]=float[6](B.y,B.z,B.w,D.x,D.y,D.z);int i=int(clamp(li,0.,4.));float b=mix(l[i],l[i+1],clamp(li-float(i),0.,1.)),s=h(0u),hh=clamp(A.y/top,0.,1.);
    float ap=smoothstep(0.,1.,(t+.2-((1.-hh)*.36+s*.2))/.36);vec2 p=put(A,1.-B.x);p.y-=(1.-ap)*(1.-ap)*34.;p.x+=(1.-ap)*(1.-ap)*(s-.5)*20.;
    /* dark forest on the lower slopes, thinning out towards the snow */
    float wood=smoothstep(.14,.46,hh+.10*sin(A.x*31.+sin(A.x*83.)*1.3)+(s-.5)*.12);b*=mix(.13,1.,wood);
    float glint=pow(max(0.,sin(t*2.6+h(1u)*60.)),90.)*b*b*2.2;w=(.36+.42*b)*size;g=(.06+.86*b*(.3+.7*b))*ap*gain+glint*ap*gain;
    /* near the end every dot is lifted off the rock and drawn into the turning sky */
    float q=clamp((lift-(1.-hh)*.55-s*.35)/1.05,0.,1.);if(q>0.){vec2 v=p-P;float a=atan(v.y,v.x),rr=length(v),e=q*q*(3.-2.*q);a-=e*e*(2.2+1.4*s);rr=mix(rr,Rg*sqrt(.04+.96*h(2u)),e);p=P+rr*vec2(cos(a),sin(a));g=mix(g,.5,e*.7)*(1.-smoothstep(.55,1.,q));w=mix(w,.75*size,e);}
    gl_PointSize=(w*2.+1.6)*r;gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);if(g<.004)gl_Position=vec4(3,3,0,1);}`,
    `in float g,w;uniform float r;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*(w*2.+1.6);float a=clamp((w-d)*r+.5,0.,1.);o=vec4(vec3(.965,.98,1.)*a*g,a*min(1.,g*3.));}`);
    fill=prog(`layout(location=0)in vec2 A;`+PLACE+`out float y;void main(){vec2 p=put(A,.2);y=A.y;gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);}`,`in float y;uniform float a,mist;out vec4 o;void main(){float k=mist*exp(-max(y,0.)*26.);o=vec4(vec3(.012,.0125,.014)*a+vec3(.05,.053,.06)*k*a,a);}`);
    sky=prog(FULL,`in vec2 uv;out vec4 o;uniform vec2 S;uniform float yw,a;uniform vec2 P;void main(){vec2 p=vec2(uv.x,1.-uv.y)*S;float d=(yw-p.y)/S.y;vec3 c=vec3(.034,.037,.045)*exp(-max(d,0.)*4.2)+vec3(.010,.011,.014);c+=vec3(.012,.013,.016)*exp(-length((p-P)/S.y)*3.);o=vec4(c*a,1.);}`);
    /* still water: the sky and the mountain again, upside down, broken up by small waves */
    lake=prog(FULL,`in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 S;uniform float yw,t,dim;
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=vec2(uv.x,1.-uv.y)*S;if(p.y<yw){o=texture(a,uv);return;}float d=p.y-yw,z=60./(d+7.),k=d/S.y;vec2 q=vec2((p.x-S.x*.5)*z*.045,z*7.);float w1=n(q*vec2(.55,1.6)+vec2(t*.25,t*1.1))-.5,w2=n(q*vec2(1.7,3.7)-vec2(t*.4,-t*1.7))-.5,w=w1+w2*.55;float amp=.35+d*.03;vec3 c=vec3(0);float tot=0.;
      for(int i=-3;i<=3;i++){float g=exp(-float(i*i)*.16);vec2 s=vec2(p.x+w*amp*.55+float(i)*w2*1.2,yw-d*1.02+w*amp*2.2+float(i)*(.5+d*.03));s.y=min(s.y,yw-1.);c+=texture(a,vec2(s.x,S.y-s.y)/S).rgb*g;tot+=g;}
      c/=tot;c*=mix(1.05,.34,smoothstep(0.,.26,k))*(1.+w*.9);c+=vec3(.05,.053,.06)*exp(-d*.16)*.8;c+=vec3(.010,.011,.013)*(1.-smoothstep(0.,.25,k));o=vec4(c*dim,1.);}`);
    /* one falling star: x0, y0, x1, y1, then half width and the brightness at each end */
    stroke=prog(`layout(location=0)in vec4 A;layout(location=1)in vec3 B;uniform vec2 S;out vec2 p;flat out vec4 a;flat out vec3 b;void main(){vec2 d=A.zw-A.xy;float l=length(d);d=l>.01?d/l:vec2(1,0);vec2 n=vec2(-d.y,d.x);float e=B.x+1.5;vec2 q=vec2(gl_VertexID%2==0?-e:l+e,gl_VertexID<2?-e:e);p=A.xy+d*q.x+n*q.y;a=A;b=B;gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);}`,
    CAP+`in vec2 p;flat in vec4 a;flat in vec3 b;out vec4 o;uniform float r;void main(){float h,d=cap(p,a.xy,a.zw,h);float k=clamp((b.x-d)*r+.5,0.,1.)*mix(b.y,b.z,h);o=vec4(vec3(k),k);}`);
    const room=new Float32Array(14);streak=shape([[0,room,4,{div:1,stride:28,live:1}],[1,room,3,{div:1,stride:28,off:16,live:1}]]);
    M=d}

  /* ---------- the last move: the dots of the globe fly to the places of the dots on the home page ---------- */
  const CAP=`float cap(vec2 p,vec2 a,vec2 b,out float h){vec2 d=b-a,q=p-a;h=clamp(dot(q,d)/max(dot(d,d),1e-4),0.,1.);return length(q-d*h);}`;
  const flight=prog(`layout(location=0)in vec4 A;layout(location=1)in vec4 B;layout(location=2)in float s;uniform vec2 S;uniform float k;out vec2 p;flat out vec4 a;flat out vec2 b;
    vec2 at(float q){q=clamp(q,0.,1.);float e=q*q*q*(q*(q*6.-15.)+10.);vec2 d=B.xy-A.xy;return A.xy+d*e+vec2(-d.y,d.x)*sin(3.14159*e)*(.12+.3*(s-.5));}
    void main(){float q=clamp(k*1.45-s*.45,0.,1.);vec2 P=at(q),O=at(q-.045),d=P-O;float l=length(d);d=l>.01?d/l:vec2(1,0);vec2 n=vec2(-d.y,d.x);float w=mix(A.z,B.z,q),x=w+1.5;vec2 c=vec2(gl_VertexID%2==0?-x:l+x,gl_VertexID<2?-x:x);p=O+d*c.x+n*c.y;a=vec4(O,P);b=vec2(w,mix(A.w,B.w,q)*mix(1.,.8,min(1.,l/12.)));gl_Position=vec4(p.x/S.x*2.-1.,1.-p.y/S.y*2.,0,1);}`,
    CAP+`in vec2 p;flat in vec4 a;flat in vec2 b;out vec4 o;uniform float r;void main(){float h,d=cap(p,a.xy,a.zw,h);float k=clamp((b.x-d)*r+.5,0.,1.)*b.y*mix(1.,mix(.25,1.,h),min(1.,length(a.zw-a.xy)/8.));o=vec4(vec3(k),k);}`);
  /* a curve that visits every part of the screen in turn, so that neighbours stay neighbours */
  const spot=(x,y)=>{let d=0;for(let s=128;s;s>>=1){const a=x&s?1:0,b=y&s?1:0;d+=s*s*((3*a)^b);if(!b){if(a){x=255-x;y=255-y}[x,y]=[y,x]}}return d};
  const order=l=>{let a=1e9,b=-1e9,e=1e9,f=-1e9;for(const p of l){a=Math.min(a,p[0]);b=Math.max(b,p[0]);e=Math.min(e,p[1]);f=Math.max(f,p[1])}return l.map(p=>[spot(Math.round((p[0]-a)/(b-a||1)*255),Math.round((p[1]-e)/(f-e||1)*255)),p]).sort((p,q)=>p[0]-q[0]).map(p=>p[1])};
  let swarm=null;
  /* `to` is a list of [x, y, radius, brightness]. With none, the dots fly out past the edges */
  function land(to,t){
    const th=facing(t),sb=Math.sin(TILT),cb=Math.cos(TILT),out=Math.hypot(W,H)*.75;let from=[];
    for(const[lo,d,g,s]of world){const l=lo+th,sd=Math.sin(d),cd=Math.cos(d),z=cd*sb+sd*Math.cos(l)*cb,k=clamp((z+.05)/.27),q=clamp(z/.75),v=g*k*k*(3-2*k)*(.35+.65*q*q*(3-2*q));if(z>0&&v>.03)from.push([cx+R*sd*Math.sin(l),cy-R*(cd*cb-sd*Math.cos(l)*sb),s*R*.0196,v])}
    if(to.length<40)to=from.map(([x,y,s,v])=>{const a=Math.atan2(y-cy,x-cx);return[x+Math.cos(a)*out,y+Math.sin(a)*out,s*2,v]});
    from=order(from);to=order(to);const N=Math.max(to.length,from.length),A=new Float32Array(N*4),B=new Float32Array(N*4),s=new Float32Array(N),pick=(l,i)=>Math.floor(i*l.length/N);
    /* where one list is longer, the extra dots start or end unlit on top of another one */
    for(let i=0;i<N;i++){const p=pick(from,i),q=pick(to,i);A.set(from[p],i*4);B.set(to[q],i*4);if(i&&p===pick(from,i-1))A[i*4+3]=0;if(i&&q===pick(to,i-1))B[i*4+3]=0;s[i]=rnd(i+.37)}
    swarm=shape([[0,A,4,each],[1,B,4,each],[2,s,1,each]]);swarm.n=N}
  const fly=(k,t)=>{b.on();blend('add');flight.use({S:[W,H],r,k});swarm.on();strip(4,swarm.n);show(b,.3,t)};

  /* ---------- one moment ---------- */
  function draw(t){
    const size=M?.u<2500,PW=size?W*1.16:Math.max(W*1.02,H*1.75),yw0=H*(size?.66:.735),top=M?yw0-PW*M.top:0,pole=[cx,M?top-H*(size?.08:.095):cy],m=ease(4.75,6.35,t),fall=ease(4.7,6.1,t)*H*.62,yw=yw0+fall,push=.05*ease(0,4.8,t)+.1*ease(4.4,6,t),dawn=.6+.4*ease(0,.5,t),P=[mix(pole[0],cx,m),mix(pole[1],cy,ease(4.6,6.2,t))];
    const base={S:[W,H],P,C:[cx,cy],f:size?W*.98:Math.max(W*.46,H*.8),Rg:R,be:mix(Math.PI/2,TILT,ease(5.35,6.7,t)),m,th:facing(t),r,t},night=M&&t<6.6;
    a.on();if(night){blend(0);sky.use({S:[W,H],yw,a:dawn*mix(.25,1,1-ease(4.9,6,t)),P});quad()}blend('add');
    if(night){
      /* sharp stars first, then the traces of the brighter ones */
      const L=Math.max(0,turn(t)-turn(.7)),still=1-ease(1,2.4,t);arc.use({...base,L:Math.min(L,.5),segs:8,tail:.1,gain:dawn*(.22+.78*still)*1.35*(1-ease(5,5.8,t)),front:m,size:size?1:1.12});stars.on();strip(18,stars.n);
      const g=L>.01?ease(.9,2.3,t)*(1-ease(5.55,6.4,t)):0;if(g>.004){arc.set({L:Math.min(L,6.2),segs:64,tail:.08,gain:g*mix(.62,.07,ease(0,.8,m))/(1+Math.max(0,L-2.2)*.3)});strip(130,stars.lead)}}
    /* the world, first as rings, then as dots */
    const wg=ease(5.15,6.05,t);if(wg>0){const L=Math.max(0,rate(t)-.17)*.55,n=L>1?56:L>.2?28:8;arc.use({...base,L,segs:n,tail:.25,gain:wg*mix(.95,1,ease(6.1,6.75,t)),front:1,size:R*.0196});globe.on();strip((n+1)*2,world.length)}
    if(night){
      const q=(t-1.5)/.75;if(q>0&&q<1.25){const x0=W*(size?.02:.18),y0=H*(size?.075:.06),x1=W*(size?.86:.56),y1=H*(size?.245:.27),h=1-(1-Math.min(1,q))**1.6,e=Math.max(0,h-.34-.4*Math.max(0,q-.8)),fade=1-ease(.8,1.25,q),hx=mix(x0,x1,h),hy=mix(y0,y1,h);
        streak.put(new Float32Array([mix(x0,x1,e),mix(y0,y1,e),hx,hy,.85,0,2.6*fade,hx,hy,hx,hy,1.35,3.2*fade,3.2*fade]));stroke.use({S:[W,H],r});streak.on();strip(4,2)}
      const o={S:[W,H],PW,yw,push,cx};blend('over');if(yw-PW*M.top<H){fill.use({...o,a:1-ease(5.1,5.9,t),mist:dawn});rock.on();gl.drawArrays(gl.TRIANGLE_STRIP,0,rock.n)}
      mtn.use({...o,t,li:mix(.45,4.75,ease(.1,5.4,t)*.55+lin(.1,5.4,t)*.45),r,gain:mix(.9,1.1,ease(1,3,t)),size:size?1:1.32,lift:(t-4.35)*1.05,Rg:R*1.02,top:M.top,P});dots.on();gl.drawArrays(gl.POINTS,0,M.n);
      b.on();blend(0);lake.use({a,S:[W,H],yw,t,dim:1-ease(5.1,5.9,t)*.9});quad()}
    show(night?b:a,mix(.62,.3,ease(5.3,6.5,t)),t)}

  fit();
  return{fit,peak,draw,land,fly,get tall(){return tall},get upright(){return M?M.u<2500:null},
    /* a slow device gets a coarser picture in place of a slower one */
    coarser(){if(fine<.5)return false;fine*=.66;fit();return true},
    /* every program is used once before the start, so that none has to be set up halfway */
    warm(){for(const t of M?[2,5.5,7]:[7])draw(t);land([],8);fly(.5,8);swarm=null},
    drop(){gl.getExtension('WEBGL_lose_context')?.loseContext()}};
};
