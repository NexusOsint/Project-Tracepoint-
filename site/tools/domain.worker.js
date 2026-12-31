/* Built from server/ by build.mjs. Edit there, not here. */

// server/lib.js
var Fail = class extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
};
var json = (b, s = 200, ttl = 0) => Response.json(b, { status: s, headers: { "cache-control": ttl ? "public, max-age=" + ttl : "no-store", "x-content-type-options": "nosniff" } });
var isHost = (h) => /^(?=.{4,253}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(h) && !/\.(local|internal|localhost|lan|home|corp|test|example|invalid|onion|arpa)$/.test(h);
function hostOf(raw) {
  let v = String(raw || "").trim();
  if (v.length > 2e3) throw Fail400();
  try {
    v = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : "https://" + v).hostname;
  } catch {
    throw Fail400();
  }
  v = v.toLowerCase().replace(/\.$/, "");
  if (!isHost(v)) throw Fail400();
  return v;
}
var Fail400 = () => new Fail("Enter a public website name, such as example.com", 400);
var TWO = /^(co|com|org|net|ac|gov|edu|mil|nom|or|ne|go|gob|gouv|gv|ltd|plc|me|sch|nhs|police|id|asn|in|info|web)$/;
var rootOf = (h) => {
  const p = h.split(".");
  return p.slice(p.length > 2 && p.at(-1).length === 2 && TWO.test(p.at(-2)) ? -3 : -2).join(".");
};
var UA = "Mozilla/5.0 (compatible; Tracepoint/1.0)";
var utf8 = (l) => new Blob(Array.isArray(l) ? l : [l]).text();
async function ask(u, o, more) {
  for (let i = 1; ; i++) {
    const r = await fetch(u, o);
    if (r.status !== 525 || i >= 3 || o?.signal?.aborted || more && !more()) return r;
    r.body?.cancel().catch(() => {
    });
    await new Promise((ok) => setTimeout(ok, 100 * i));
  }
}
var LOST = { 520: "sent an answer that makes no sense", 521: "refused our connection", 522: "took too long to answer", 523: "could not be reached", 524: "took too long to answer", 525: "did not set up a secure connection with our server in three tries", 526: "has a certificate that is not valid", 530: "could not be reached" };
async function ownServer(u, ms = 4e3) {
  const url = new URL(u), tls = url.protocol === "https:";
  if (!tls && url.protocol !== "http:" || !isHost(url.hostname) || url.port || url.username) return null;
  let connect = globalThis.tpSocket, sock, timer;
  if (!connect) try {
    ({ connect } = await import("cloudflare:sockets"));
  } catch {
    return null;
  }
  try {
    return await Promise.race([(async () => {
      sock = connect({ hostname: url.hostname, port: tls ? 443 : 80 }, { secureTransport: tls ? "on" : "off", allowHalfOpen: true });
      sock.closed?.catch?.(() => {
      });
      sock.opened?.catch?.(() => {
      });
      const w = sock.writable.getWriter();
      await w.write(new TextEncoder().encode(`HEAD ${url.pathname}${url.search} HTTP/1.1\r
Host: ${url.hostname}\r
User-Agent: ${UA}\r
Accept: */*\r
Connection: close\r
\r
`));
      w.releaseLock();
      const rd = sock.readable.getReader(), dec = new TextDecoder("iso-8859-1");
      let t = "";
      while (t.length < 4e4 && !t.includes("\r\n\r\n")) {
        const { done, value } = await rd.read();
        if (done) break;
        t += dec.decode(value, { stream: true });
      }
      return /^HTTP\/1\.[01] \d{3}/.test(t) ? (/^server:[ \t]*([^\r\n]{0,200})/im.exec(t.split("\r\n\r\n")[0])?.[1] ?? "").trim() : null;
    })(), new Promise((ok) => {
      timer = setTimeout(() => ok(null), Math.max(1, ms));
    })]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    try {
      sock?.close()?.catch?.(() => {
      });
    } catch {
    }
  }
}
var CLOUDFLARE = "173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22";
var inRange = (ip, cidr) => {
  const [a, b] = cidr.split("/"), n = (x) => x.split(".").reduce((s, o) => s * 256 + +o, 0), k = 2 ** (32 - (b ?? 32));
  return Math.floor(n(ip) / k) === Math.floor(n(a) / k);
};
var onCloudflare = (ip) => ip.includes(":") ? /^(2606:4700|2400:cb00|2803:f800|2405:b500|2405:8100|2a06:98c[0-7]|2c0f:f248):/i.test(ip) : CLOUDFLARE.split(" ").some((r) => inRange(ip, r));
async function api(u, { ms = 12e3, ttl = 600, headers = {}, text = false, ok404 = false } = {}) {
  let r;
  try {
    r = await ask(u, { headers: { "user-agent": UA, accept: text ? "*/*" : "application/json", ...headers }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": ttl, "404": 60, "400-403": 0, "405-599": 0 } }, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    throw new Fail(e?.name === "TimeoutError" ? "took too long to answer" : "did not answer");
  }
  if (r.status === 404 && ok404) return null;
  if (r.status === 429) throw new Fail("limit reached, try again later", 429);
  if (!r.ok) throw new Fail(LOST[r.status] || "answered with an error (" + r.status + ")");
  try {
    return text ? await r.text() : await r.json();
  } catch {
    throw new Fail("sent an unreadable answer");
  }
}
var RR = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28, SRV: 33, DS: 43, DNSKEY: 48, CAA: 257 };
async function dns(name, type) {
  const q = `name=${encodeURIComponent(name)}&type=${type}&do=1`, h = { accept: "application/dns-json" };
  let d;
  try {
    d = await api("https://cloudflare-dns.com/dns-query?" + q, { ms: 6e3, ttl: 120, headers: h });
  } catch {
    d = await api("https://dns.google/resolve?" + q, { ms: 6e3, ttl: 120 });
  }
  return { status: d.Status, ad: !!d.AD, answers: (d.Answer || []).filter((a) => a.type === RR[type]).map((a) => ({ name: a.name.replace(/\.$/, ""), type, ttl: a.TTL, data: type === "TXT" ? [...a.data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, "$1")).join("") || a.data : a.data })) };
}
async function visit(u, { ms = 9e3, max = 6, wantBody = true, cap = 7e5, method = "GET" } = {}) {
  const hops = [], t0 = Date.now(), signal = AbortSignal.timeout(ms);
  let url = new URL(u);
  for (let i = 0; ; i++) {
    if (!/^https?:$/.test(url.protocol) || !isHost(url.hostname) || url.port || url.username) throw new Fail("sent us somewhere we will not follow");
    let r;
    try {
      r = await ask(url.href, { method, redirect: "manual", headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,*/*;q=.8", "accept-language": "en" }, signal });
    } catch (e) {
      throw new Fail(e?.name === "TimeoutError" ? "took too long to answer" : "did not answer");
    }
    if (LOST[r.status]) {
      r.body?.cancel().catch(() => {
      });
      throw new Fail(LOST[r.status]);
    }
    hops.push({ url: url.href, status: r.status });
    const to = r.headers.get("location");
    if (to && r.status >= 300 && r.status < 400) {
      r.body?.cancel().catch(() => {
      });
      if (i >= max) throw new Fail("redirects too many times");
      try {
        url = new URL(to, url);
      } catch {
        throw new Fail("sent a broken redirect");
      }
      continue;
    }
    let body = "", truncated = false;
    if (wantBody && r.body) {
      const rd = r.body.getReader(), l = [];
      let n = 0;
      try {
        for (; ; ) {
          const { done, value } = await rd.read();
          if (done) break;
          n += value.length;
          l.push(value);
          if (n >= cap) {
            truncated = true;
            rd.cancel().catch(() => {
            });
            break;
          }
        }
      } catch {
        truncated = true;
      }
      body = await utf8(l);
    } else r.body?.cancel().catch(() => {
    });
    return { url: url.href, status: r.status, headers: r.headers, hops, body, ms: Date.now() - t0, truncated };
  }
}
var owner = (s) => {
  let o = s.split("|").at(-1).trim().replace(/,\s*[A-Z]{2}$/, "");
  const i = o.indexOf(" - ");
  if (i > 0) o = o.slice(i + 3);
  return o.replace(/^([A-Z][A-Z0-9-]+) (?=\1\b)/i, "").slice(0, 90);
};
async function settle(jobs) {
  const data = {}, missed = [];
  await Promise.all(Object.entries(jobs).map(async ([k, f]) => {
    try {
      data[k] = await f();
    } catch (e) {
      data[k] = null;
      missed.push({ what: k, why: e instanceof Fail ? e.message : "failed" });
      if (!(e instanceof Fail)) console.log("domain tool bug in " + k, e?.stack);
    }
  }));
  return { data, missed };
}

// server/whois.js
var EXTRA = { de: "https://rdap.denic.de/", ch: "https://rdap.nic.ch/", li: "https://rdap.nic.ch/" };
var NIC = "ac ad af ag ai ar as at aw bh bj bm bo ch ci cl cm cr cv cx cz do dz ec es fm fo fr gd ge gh gl gp gs hn ht hu im io ir it ki kn kz la li ls lv ly md me mg ml mn mr ms mu mw mz nf pg pm pw re sc sd sh sm sn so ss st tc td tf tg tl tm tv uk us ve vg wf yt";
var OWN = "whois.aeda.net.ae=ae,xn--mgbaam7a8h whois.amnic.net=am,xn--y9a3aq whois.auda.org.au=au whois.ax=ax whois.dns.be=be whois.registre.bf=bf whois.register.bg=bg whois1.nic.bi=bi whois.bnnic.bn=bn whois.registro.br=br whois.nic.net.bw=bw whois.cctld.by=by,xn--90ais whois.cira.ca=ca ccwhois.verisign-grs.com=cc whois.dot.cf=cf whois.cnnic.cn=cn,xn--fiqs8s,xn--fiqz9s whois.registry.co=co whois.denic.de=de whois.punktum.dk=dk whois.dmdomains.dm=dm whois.educause.edu=edu whois.tld.ee=ee whois.eu=eu,xn--e1a4c,xn--qxa6a whois.fi=fi www.whois.fj=fj whois.mediaserv.net=gf,mq whois.gg=gg whois.identitydigital.services=gi,vc whois.ande.gov.gn=gn whois.nic.gov=gov whois.dominio.gq=gq whois.registry.gy=gy whois.hkirc.hk=hk,xn--j6w193g whois.registry.hm=hm whois.dns.hr=hr whois.id=id whois.weare.ie=ie whois.isoc.org.il=il,xn--4dbrk0ce whois.nixiregistry.in=in,xn--2scrj9c,xn--3hcrj9c,xn--45br5cyl,xn--45brj9c,xn--fpcrj9c3d,xn--gecrj9c,xn--h2breg3eve,xn--h2brj9c,xn--h2brj9c8c,xn--mgbbh1a,xn--mgbbh1a71e,xn--mgbgu82a,xn--rvc1e0am3e,xn--s9brj9c,xn--xkc2dl3a5ee0h whois.iana.org=int whois.cmc.iq=iq,xn--mgbtx2b whois.isnic.is=is whois.je=je whois.jprs.jp=jp whois.kenic.or.ke=ke whois.kg=kg whois.kr=kr,xn--3e0b707e whois.kyregistry.ky=ky whois.lbdr.org.lb=lb whois.domreg.lt=lt whois.dns.lu=lu whois.registre.ma=ma whois.marnet.mk=mk,xn--d1alf whois.registry.gov.mm=mm whois.monic.mo=mo,xn--mix891f whois.mx=mx whois.mynic.my=my,xn--mgbx4cd0ab whois.nc=nc whois.nic.net.ng=ng whois.domain-registry.nl=nl whois.norid.no=no whois.iis.nu=nu whois.irs.net.nz=nz whois.registry.om=om,xn--mgb9awbf kero.yachay.pe=pe whois.registry.pf=pf whois.pknic.net.pk=pk whois.dns.pl=pl whois.afilias-srs.net=pr whois.dns.pt=pt whois.registry.qa=qa,xn--wgbl6a whois.rotld.ro=ro whois.rnids.rs=rs,xn--90a3ac whois.tcinet.ru=ru,su,xn--p1ai whois.ricta.org.rw=rw whois.nic.net.sa=sa,xn--mgberp4a5d4ar whois.nic.net.sb=sb whois.iis.se=se whois.sgnic.sg=sg whois.register.si=si whois.sk-nic.sk=sk whois.sr=sr whois.sx=sx whois.tld.sy=sy,xn--ogbpf8fl whois.thnic.co.th=th,xn--o3cw4h whois.dot.tk=tk whois.ati.tn=tn,xn--pgbs0dh whois.tonicregistry.to=to whois.trabis.gov.tr=tr whois.twnic.net.tw=tw,xn--kprw13d,xn--kpry57d whois.tznic.or.tz=tz whois.ua=ua whois.co.ug=ug whois.nic.org.uy=uy whois.cctld.uz=uz virgil.nic.vi=vi whois.dnrs.vu=vu whois.website.ws=ws whois.nic.kz=xn--80ao21a whois.imena.bg=xn--90ae whois.ta.sgnic.sg=xn--clchc0ea0b2g2a9gcd whois.dotukr.com=xn--j1amh whois.mn=xn--l1acc whois.nic.dz=xn--lgbbat1ad8j whois.nic.ir=xn--mgba3a4f16a whois.nic.mr=xn--mgbah1a3hjkrd whois.nic.la=xn--q7ce6a whois.zh.sgnic.sg=xn--yfro4i67o whois.pnina.ps=xn--ygbi2ammx whois.y.net.ye=ye whois.zicta.zm=zm";
var PORT43 = {};
for (const t of NIC.split(" ")) PORT43[t] = "whois.nic." + t;
for (const e of OWN.split(" ")) {
  const [s, l] = e.split("=");
  for (const t of l.split(",")) PORT43[t] = s;
}
var OLD43 = { com: "whois.verisign-grs.com", net: "whois.verisign-grs.com", org: "whois.publicinterestregistry.org" };
var newer = /* @__PURE__ */ new Set();
var nic43 = (tld) => {
  const s = OLD43[tld] || "whois.nic." + tld;
  newer.add(s);
  return s;
};
var COMMON = {};
for (const e of "https://rdap.verisign.com/com/v1/=com https://rdap.verisign.com/net/v1/=net https://rdap.publicinterestregistry.org/rdap/=org https://rdap.identitydigital.services/rdap/=info,ai,live,life,world,pro,mobi,news,agency,digital,network,email,today,media,studio https://rdap.nic.biz/=biz https://pubapi.registry.google/rdap/=app,dev,page https://rdap.centralnic.com/xyz/=xyz https://rdap.radix.host/rdap/=online,site,website,space,store,tech,fun https://rdap.gmoregistry.net/rdap/=shop https://rdap.registry.cloud/rdap/=cloud https://rdap.zdnsgtld.com/top/=top https://rdap.nic.club/=club https://tld-rdap.verisign.com/name/v1/=name https://rdap.nic.tv/=tv https://tld-rdap.verisign.com/cc/v1/=cc https://rdap.nominet.uk/uk/=uk https://rdap.ca.fury.ca/rdap/=ca https://rdap.cctld.au/rdap/=au https://rdap.nic.fr/=fr https://rdap.sidn.nl/=nl https://rdap.registro.br/=br https://rdap.nixiregistry.in/rdap/=in https://rdap.norid.no/=no https://rdap.fi/rdap/rdap/=fi https://rdap.dns.pl/=pl https://rdap.nic.cz/=cz https://rdap.nic.or.kr/=kr https://rdap.tonicregistry.to/rdap/=to https://rdap.centralnic.com/fm/=fm https://rdap.uniregistry.net/rdap/=link https://rdap.blog.fury.ca/rdap/=blog https://rdap.centralnic.com/art/=art https://rdap.centralnic.com/icu/=icu https://rdap.nic.vip/=vip https://rdap.nic.gov/rdap/=gov https://rdap.nic.ly/=ly https://rdap.nic.wiki/=wiki https://rdap.nic.design/=design".split(" ")) {
  const i = e.lastIndexOf("=");
  for (const t of e.slice(i + 1).split(",")) COMMON[t] = e.slice(0, i);
}
var tldOf = (h) => h.slice(h.lastIndexOf(".") + 1);
var memo = {};
async function bootstrap(kind, ms) {
  const m = memo[kind];
  if (m && Date.now() - m.at < 864e5) return m.v;
  try {
    const d = await api("https://data.iana.org/rdap/" + kind + ".json", { ms, ttl: 86400 });
    if (!Array.isArray(d?.services) || !d.services.length) throw new Fail("sent an unreadable answer");
    memo[kind] = { at: Date.now(), v: d.services };
    return d.services;
  } catch (e) {
    if (m) return m.v;
    throw e;
  }
}
async function registryOf(tld, ms) {
  if (Object.hasOwn(COMMON, tld)) return COMMON[tld];
  let m = memo.dns;
  if (!m || Date.now() - m.at > 864e5) try {
    const t = await api("https://data.iana.org/rdap/dns.json", { ms, ttl: 86400, text: true });
    if (!t.includes('"services"') || !t.includes('"com"')) throw new Fail("sent an unreadable answer");
    m = memo.dns = { at: Date.now(), v: t };
  } catch (e) {
    if (!m) throw e;
  }
  const i = m.v.indexOf('"' + tld + '"');
  if (i < 0) return null;
  const a = m.v.indexOf("[", m.v.indexOf("]", i)), b = m.v.indexOf("]", a);
  try {
    return pick(JSON.parse(m.v.slice(a, b + 1)));
  } catch {
    throw new Fail("sent an unreadable answer");
  }
}
var pick = (l) => {
  const u = (l || []).find((x) => /^https:/.test(x)) || (l || [])[0];
  return u ? u.replace(/\/*$/, "/") : null;
};
var UA2 = "Mozilla/5.0 (compatible; Tracepoint/1.0)";
var CAP = 2e5;
async function rdap(u, ms, secure, avoid) {
  const signal = AbortSignal.timeout(Math.max(1, ms));
  let url;
  try {
    url = new URL(u);
  } catch {
    throw new Fail("gave a broken address");
  }
  for (let i = 0; ; i++) {
    if (!(url.protocol === "https:" || url.protocol === "http:" && !secure) || !isHost(url.hostname) || url.port || url.username) throw new Fail("sent us somewhere we will not follow");
    try {
      const r = await ask(url.href, { redirect: "manual", headers: { accept: "application/rdap+json, application/json", "user-agent": UA2 }, signal }), to = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && to) {
        r.body?.cancel().catch(() => {
        });
        if (i >= 4) throw new Fail("redirects too many times");
        try {
          url = new URL(to, url);
        } catch {
          throw new Fail("sent a broken redirect");
        }
        if (url.hostname === avoid) throw new Fail("points to the same registry");
        continue;
      }
      let text = "", n = 0;
      if (r.body) {
        const rd = r.body.getReader(), dec = new TextDecoder();
        for (; ; ) {
          const { done, value } = await rd.read();
          if (done) break;
          n += value.length;
          if (n > CAP) {
            rd.cancel().catch(() => {
            });
            throw new Fail("sent an answer that is too large");
          }
          text += dec.decode(value, { stream: true });
        }
      }
      if (r.status === 429) throw new Fail("limit reached, try again later", 429);
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
      }
      const ok = data && typeof data === "object" && !Array.isArray(data);
      if (r.status === 404 || r.status === 200 && ok && Number(data.errorCode) === 404) return { gone: true, clean: ok || !text.trim(), hops: i, url: url.href };
      if (r.status !== 200) throw new Fail(LOST[r.status] || (r.status === 403 ? "refused our server (403)" : "answered with an error (" + r.status + ")"));
      if (!ok || !data.objectClassName && !data.ldhName && !data.startAddress) throw new Fail("sent an unreadable answer");
      return { data, hops: i, url: url.href };
    } catch (e) {
      if (e instanceof Fail) throw e;
      throw new Fail(e?.name === "TimeoutError" || signal.aborted ? "took too long to answer" : "did not answer");
    }
  }
}
var arr = (x) => Array.isArray(x) ? x : x == null ? [] : [x];
var str = (x) => typeof x === "string" ? x.trim() : Array.isArray(x) ? x.flat(9).filter((s) => typeof s === "string" && s.trim()).join(", ") : "";
var COMPANY = /\b(incorporated|llc|l\.l\.c|ltd|limited|plc|llp|corp|corporation|company|gmbh|mbh|ohg|sarl|s\.a\.r\.l|s\.r\.l|s\.p\.a|s\.r\.o|s\.a\.s|d\.o\.o|oyj|sp\.? z ?o\.? ?o|kft|zrt|pvt|ojsc|pjsc|ltda|eireli|vzw|holdings?|group|gruppe|organi[sz]ation|firma|foundation|fundacion|fundacja|stiftung|association|university|universit\w*|school|institut\w*|ministry|ministere|department|government|council|agency|authority|society|federation|union|committee|commission|cooperative|networks?|technolog\w+|systems?|solutions|services?|software|media|digital|studios?|laborator\w+|telecom\w*|communications?|internet|hosting|domains?|registry|registrar|international|enterprises?|industries|partners|consulting|center|centre|ncc|nic|isp|coordination|platforms?|google|microsoft|amazon|facebook)\b|株式会社|有限|公司|大学|大學|회사|주식|(^|\s)(ООО|ОАО|ЗАО|ПАО|АО)(\s|$)/i;
var FORM = /[\s,](inc|co|ag|kg|ug|e\.?v|s\.?a|sas|srl|spa|sro|a\.?s|doo|b\.?v|n\.?v|oy|ab|aps|bt|pte|pty|k\.k|jsc|vof|bank|club|college|trust|hospital|museum|library|labs?)\.?$|^(ooo|zao|oao|jsc|pt|bank) /i;
var isCo = (s) => COMPANY.test(s) || FORM.test(s);
var personish = (s) => !isCo(s) && !/^the |\b(of|and|for|und|et)\b|&/i.test(s) && (/^[\p{L}'’.-]+,?( [\p{L}'’.-]+){1,3}$/u.test(s) || /^[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]{2,4}$/u.test(s));
var HIDDEN = /redact|privacy|withheld|not disclosed|not shown|non-?public|data protected|gdpr|hidden|statutory mask|masked|personal data|undisclosed|private person|natural person|individual/i;
var PROXY = /domains by proxy|privacy|proxy|whoisguard|withheld for|protect(ed|ion)? ?(service|llc|ltd|inc)|contact privacy|whois ?(agent|trust|sec|protect)|perfect privacy|identity protect|super privacy|anonymize|njalla/i;
var words = (s) => String(s || "").toLowerCase().match(/[\p{L}\d]+/gu)?.sort().join(" ") || "";
function orgOnly(org, name, kind) {
  const cut3 = (s) => str(s).replace(/\s*\S+@\S+.*$/s, "").replace(/[\s,]+$/, "").slice(0, 200);
  org = cut3(org);
  name = cut3(name);
  if (!/\s/.test(name) && /\d/.test(name) && /^[\w-]+$/.test(name)) name = "";
  if (PROXY.test(org) || PROXY.test(name)) return { proxy: (PROXY.test(org) ? org : name).replace(/^redacted.*/i, "").slice(0, 120) || null, note: "proxy" };
  if (!org && name && !HIDDEN.test(name) && (kind === "org" && !personish(name) || isCo(name) && kind !== "individual")) return { org: name.slice(0, 200) };
  if (!org || !/\p{L}{2}/u.test(org) || /^(n\/?a|none|null|not applicable)$/i.test(org)) return { note: name && !HIDDEN.test(name) ? "person" : HIDDEN.test(name) ? "redacted" : "none" };
  if (HIDDEN.test(org)) return { note: "redacted" };
  if (personish(org) || !isCo(org) && (kind === "individual" && !name || kind !== "org" && name && words(name) === words(org))) return { note: "person" };
  return { org };
}
var vc = (e, k) => arr(e?.vcardArray?.[1]).filter((p) => Array.isArray(p) && p[0] === k);
var v1 = (e, k) => str(vc(e, k)[0]?.[3]);
var roles = (e) => arr(e?.roles).map((r) => String(r).toLowerCase());
var kindOf = (e) => v1(e, "kind").toLowerCase();
var DESK = /abuse|noc|secur|cert|csirt|admin|master|support|help|legal|complian|complain|contact|info|domain|regist|report|service|desk|net|ops|spam|trust|dns|whois|rdap|tld|nic|ip/i;
var office = (s, person) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && (DESK.test(s.split("@")[0]) || !person && !/^[a-z]+[._-][a-z]+@/i.test(s) && !/@(gmail|googlemail|outlook|hotmail|live|msn|yahoo|ymail|icloud|me|aol|gmx|web|mail|proton|protonmail|qq|163|126|yandex)\./i.test(s));
var mails = (e) => [...new Set(vc(e, "email").map((p) => str(p[3])).filter((s) => office(s, kindOf(e) === "individual")))].slice(0, 3);
var team = (e) => {
  const n = v1(e, "fn");
  return n && kindOf(e) !== "individual" && !HIDDEN.test(n) && (isCo(n) || /abuse|noc|secur|cert|operation|support|team|admin|desk|role|contact/i.test(n)) ? n.slice(0, 120) : null;
};
var phones = (e) => [...new Set(vc(e, "tel").filter((p) => !/fax/i.test(str(p[1]?.type))).map((p) => str(p[3]).replace(/^tel:/i, "")).filter((s) => /\d{4}/.test(s)))].slice(0, 2);
var country = (e) => {
  const a = vc(e, "adr")[0];
  if (!a) return null;
  const c = str(a[1]?.cc) || (Array.isArray(a[3]) ? str(a[3][6]) : "");
  if (c) return c.slice(0, 60);
  const l = str(a[1]?.label).split(/\r?\n/).map((s) => s.trim()).filter(Boolean).at(-1);
  return l && isLand(l) ? l : null;
};
var LANDS;
var CODES = "AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";
var isLand = (s) => {
  s = s.toLowerCase();
  if (/^(united states|canada|puerto rico|usa|russian federation|great britain|turkey|viet nam|czech republic|hong kong|macau|the netherlands|korea, republic of|iran, islamic republic of|taiwan, province of china|tanzania, united republic of|moldova, republic of)$/.test(s)) return true;
  if (!LANDS) {
    LANDS = /* @__PURE__ */ new Set();
    try {
      const d = new Intl.DisplayNames("en", { type: "region" });
      for (const c of CODES.split(" ")) LANDS.add(d.of(c).toLowerCase());
    } catch {
    }
  }
  return LANDS.has(s);
};
function findRole(list, role, d = 0) {
  for (const e of arr(list)) {
    if (!e || typeof e !== "object") continue;
    if (roles(e).includes(role)) return e;
    if (d < 3) {
      const x = findRole(e.entities, role, d + 1);
      if (x) return x;
    }
  }
  return null;
}
var contact = (e) => {
  if (!e) return null;
  const mail2 = mails(e), personal = kindOf(e) === "individual" || !mail2.length && vc(e, "email").some((p) => str(p[3])), o = { email: mail2, phone: personal ? [] : phones(e) };
  return o.email.length || o.phone.length ? o : null;
};
var ianaId = (e) => arr(e?.publicIds).find((p) => /iana/i.test(p?.type || ""))?.identifier;
var webUrl = (s) => {
  if (!s || typeof s !== "string") return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
    return /^https?:$/.test(u.protocol) && isHost(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
};
var when = (s) => {
  const m = String(s || "").match(/^(\d{4})-(\d\d)-(\d\d)/);
  return m && +m[1] > 1980 && +m[1] < 2200 ? m[0] : null;
};
var event = (d, re) => {
  const e = arr(d?.events).filter((e2) => re.test(e2?.eventAction || "") && when(e2.eventDate));
  return e.length ? when(e.at(-1).eventDate) : null;
};
var clean = (s) => String(s || "").toLowerCase().replace(/\.$/, "");
function readDomain(d) {
  const reg = arr(d.entities).find((e) => roles(e).includes("registrar")), ab = reg && findRole(reg.entities, "abuse") || findRole(d.entities, "abuse");
  const own3 = arr(d.entities).find((e) => roles(e).includes("registrant")), res = arr(d.entities).find((e) => roles(e).includes("reseller"));
  const red = arr(d.redacted).length > 0 || arr(own3?.remarks).some((r) => HIDDEN.test(str(r?.title) + str(r?.description)));
  const o = own3 ? orgOnly(v1(own3, "org"), v1(own3, "fn"), kindOf(own3)) : { note: "none" };
  if (o.note === "none" && red) o.note = "redacted";
  const c = own3 && country(own3), rs = res && orgOnly(v1(res, "org"), v1(res, "fn"), kindOf(res));
  const s = d.secureDNS;
  return {
    name: clean(d.ldhName),
    unicode: d.unicodeName && clean(d.unicodeName) !== clean(d.ldhName) ? clean(d.unicodeName).slice(0, 253) : null,
    registrar: reg ? { name: (kindOf(reg) === "individual" ? "" : v1(reg, "fn")) || v1(reg, "org") || (typeof reg.handle === "string" ? "Registrar " + reg.handle : null), id: ianaId(reg) ? String(ianaId(reg)).slice(0, 12) : null, url: webUrl(v1(reg, "url")) || webUrl(arr(reg.links).find((l) => l?.rel === "about" && /html/i.test(l.type || ""))?.href || ""), abuse: contact(ab) } : null,
    reseller: rs?.org || null,
    created: event(d, /^registration$/i),
    updated: event(d, /^last changed$/i),
    expires: event(d, /^expiration$/i),
    transferred: event(d, /^transfer$/i),
    registrarExpires: event(d, /^registrar expiration$/i),
    status: [...new Set(arr(d.status).filter((s2) => typeof s2 === "string"))].slice(0, 30),
    ns: [...new Set(arr(d.nameservers).map((n) => clean(n?.ldhName)).filter(Boolean))].slice(0, 30),
    dnssec: typeof s?.delegationSigned === "boolean" ? s.delegationSigned : arr(s?.dsData).length ? true : null,
    registrant: { org: o.org || null, proxy: o.proxy || null, country: c && !HIDDEN.test(c) ? c : null, note: o.note || null }
  };
}
var NOTE = "Contact details removed by Tracepoint";
function safeEntity(e) {
  const r = roles(e), keep = r.includes("registrar") || r.includes("abuse");
  if (keep) {
    const rg = r.includes("registrar") && kindOf(e) !== "individual", c = contact(e), nm = rg ? v1(e, "fn") : team(e);
    return {
      objectClassName: "entity",
      ...r.includes("registrar") && typeof e.handle === "string" ? { handle: e.handle } : {},
      roles: arr(e.roles),
      ...e.publicIds ? { publicIds: arr(e.publicIds).slice(0, 4).map((p) => ({ type: str(p?.type), identifier: str(p?.identifier) })) } : {},
      ...nm ? { name: nm } : {},
      ...rg && v1(e, "org") ? { organisation: v1(e, "org") } : {},
      ...rg && v1(e, "url") ? { url: v1(e, "url") } : {},
      ...c?.email.length ? { email: c.email } : {},
      ...c?.phone.length ? { phone: c.phone } : {},
      ...e.entities ? { entities: arr(e.entities).filter((x) => x && roles(x).includes("abuse")).slice(0, 4).map((x) => safeEntity(x)) } : {}
    };
  }
  const o = orgOnly(v1(e, "org"), v1(e, "fn"), kindOf(e)), reg = r.includes("registrant");
  return { roles: arr(e.roles), ...o.org && (reg || r.includes("reseller") || r.includes("sponsor")) ? { organisation: o.org } : {}, ...reg && country(e) ? { country: country(e) } : {}, note: NOTE };
}
function safeRaw(d) {
  const o = {};
  for (const k of ["objectClassName", "rdapConformance", "lang", "handle", "ldhName", "unicodeName", "startAddress", "endAddress", "ipVersion", "name", "type", "country", "parentHandle", "cidr0_cidrs", "arin_originas0_originautnums", "status", "port43"]) if (d[k] != null) o[k] = d[k];
  if (d.events) o.events = arr(d.events).map((e) => ({ eventAction: e?.eventAction, eventDate: e?.eventDate }));
  if (d.nameservers) o.nameservers = arr(d.nameservers).slice(0, 30).map((n) => ({ ldhName: n?.ldhName, ...n?.ipAddresses ? { ipAddresses: n.ipAddresses } : {} }));
  if (d.secureDNS) {
    const x = d.secureDNS;
    o.secureDNS = { ...typeof x.zoneSigned === "boolean" ? { zoneSigned: x.zoneSigned } : {}, ...typeof x.delegationSigned === "boolean" ? { delegationSigned: x.delegationSigned } : {}, ...x.dsData ? { dsData: arr(x.dsData).slice(0, 8).map((k) => ({ keyTag: k?.keyTag, algorithm: k?.algorithm, digestType: k?.digestType, digest: k?.digest })) } : {} };
  }
  if (d.redacted) o.redacted = arr(d.redacted).slice(0, 60).map((r) => ({ name: str(r?.name?.description) || str(r?.name?.type), ...typeof r?.method === "string" ? { method: r.method } : {} }));
  if (d.entities) o.entities = arr(d.entities).filter((e) => e && typeof e === "object").slice(0, 40).map((e) => safeEntity(e));
  return o;
}
var ARIN43 = "whois.arin.net";
async function ask43(server2, line, ms) {
  if (server2 !== ARIN43 && !newer.has(server2) && !Object.values(PORT43).includes(server2)) throw new Fail("is not on our list");
  let connect = globalThis.tpSocket, sock, timer;
  if (!connect) try {
    ({ connect } = await import("cloudflare:sockets"));
  } catch {
    throw new Fail("needs a connection type this server does not have");
  }
  const stop = () => {
    try {
      sock?.close()?.catch?.(() => {
      });
    } catch {
    }
  };
  try {
    return await Promise.race([(async () => {
      sock = connect({ hostname: server2, port: 43 }, { allowHalfOpen: true, secureTransport: "off" });
      sock.closed?.catch?.(() => {
      });
      const w = sock.writable.getWriter();
      await w.write(new TextEncoder().encode(line + "\r\n"));
      w.releaseLock();
      const rd = sock.readable.getReader(), parts2 = [];
      let n = 0;
      try {
        for (; ; ) {
          const { done, value } = await rd.read();
          if (done) break;
          parts2.push(value);
          n += value.length;
          if (n > 3e4) break;
        }
      } catch (e) {
        if (!n) throw e;
      }
      const b = new Uint8Array(n);
      let i = 0;
      for (const p of parts2) {
        b.set(p, i);
        i += p.length;
      }
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(b);
      } catch {
        return new TextDecoder("iso-8859-1").decode(b);
      }
    })(), new Promise((_, no) => {
      timer = setTimeout(() => no(new Fail("took too long to answer")), Math.max(1, ms));
    })]);
  } catch (e) {
    throw e instanceof Fail ? e : new Fail("did not answer");
  } finally {
    clearTimeout(timer);
    stop();
  }
}
var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function readDate(s) {
  s = String(s || "").trim();
  let m, y, mo, d;
  if (m = s.match(/^(\d{4})[-./]\s?(\d{1,2})[-./]\s?(\d{1,2})(?!\d)/)) [, y, mo, d] = m;
  else if (m = s.match(/^(\d{4})(\d\d)(\d\d)(?!\d)/)) [, y, mo, d] = m;
  else if (m = s.match(/^(\d{1,2})[-./]\s?(\d{1,2})[-./]\s?(\d{4})(?!\d)/)) {
    [, d, mo, y] = m;
    if (+mo > 12) [d, mo] = [mo, d];
  } else if (m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[-. /]([a-z]{3})[a-z]*[-. /,]+(\d{4})(?!\d)/i)) {
    d = m[1];
    mo = MON[m[2].toLowerCase()];
    y = m[3];
  } else if (m = s.match(/^(\d{4})[- ]([a-z]{3})[a-z]*[- ](\d{1,2})(?!\d)/i)) {
    y = m[1];
    mo = MON[m[2].toLowerCase()];
    d = m[3];
  } else if (m = s.match(/^(?:[a-z]{3,9},? )?([a-z]{3})[a-z]* +(\d{1,2}),? +(?:[\d:]+ +)?(?:[a-z]{3,4} +)?(\d{4})(?!\d)/i)) {
    mo = MON[m[1].toLowerCase()];
    d = m[2];
    y = m[3];
  } else if (m = s.match(/^[a-z]{3},? +(\d{1,2}) +([a-z]{3})[a-z]* +(\d{4})/i)) {
    d = m[1];
    mo = MON[m[2].toLowerCase()];
    y = m[3];
  }
  y = +y;
  mo = +mo;
  d = +d;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return y > 1980 && y < 2200 && mo >= 1 && mo <= 12 && t.getUTCDate() === d && t.getUTCMonth() === mo - 1 ? t.toISOString().slice(0, 10) : null;
}
var FREE = /no match|no records? match|returned 0 objects|no data was found|not known in|not have an entry|object_not_found|\b220 available|not? found|nothing found|no entries found|no data found|not? (?:object|record|information|domain|such domain)[a-z ]{0,20}(?:found|exist|available)|no matching record|not (?:been )?(?:currently )?registered|(?:has|have) not been registered|is free\b|is available|available for (?:registration|purchase)|does not exist|not? exist|no such domain|domain unknown|^\s*available\s*$|no object|nincs tal|not registred|domain not known|no information|is not registered|can be registered/im;
var LIMIT = /limit exceeded|exceed|too many|quota|rate.?limit|try again (?:later|in)|access (?:to .{0,40})?(?:denied|restricted|control|is only)|blacklist|blocked|not authori[sz]ed|unauthori[sz]ed|prohibited from|closed|permission denied|temporarily/i;
var RANT = /^(registrant|holder|owner|titular|domain holder|organization using domain name|organisation using domain name|registered owner|domain owner)\b/;
var OTHER = /\b(admin\w*|tech\w*|billing|contact|contacts|person|personname|zone|onsite|agent\/|domicile|nic-hdl|nic handle|role|responsible|ac|address|responsavel|gestora)\b/;
var NSKEY = /^(?:(?:domain )?name ?servers?(?: information| \d+)?|n\w*servers?|nserver|ns ?\d*|dns(?: ?\d+| servers?)?|domain servers?(?: in listed order)?|host ?names?|(?:primary|secondary) (?:name ?)?server|nameserver in listed order|servidor dns|hostname)$/;
var HEAD = /^(registrar|registrant|nameservers?|name servers?|domain nameservers|(?:admin\w*|technical|tech|billing) contacts?|relevant dates|contact|nameserver information|organi[sz]ation using domain name|administrative contact\/agent|nameserver in listed order|(?:primary|secondary) name server|(?:titular|entidade gestora|respons\S+ t\S+) \/ .+)$/i;
var tidy = (s) => s.replace(/\s*\(\s*https?:.*\)$/, "").replace(/\s*\[tag.*$/i, "").slice(0, 200);
var hostIn = (s) => {
  const p = String(s).replace(/^.*\s(?:IN\s+)?NS\s+/i, "").trim().split(/[\s,;|(]/)[0].toLowerCase().replace(/\.$/, "");
  return /^(?=.{4,253}$)([a-z0-9_]([a-z0-9_-]*[a-z0-9_])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(p) ? p : null;
};
var keyOf = (s) => {
  let e = s.length;
  while (e && (s[e - 1] === "." || s[e - 1] <= " ")) e--;
  return s.slice(0, e).trim();
};
function readText(text, name = "") {
  const o = { name, unicode: null, registrar: null, reseller: null, created: null, updated: null, expires: null, transferred: null, registrarExpires: null, status: [], ns: [], dnssec: null, registrant: { org: null, proxy: null, country: null, note: null } };
  const reg = { name: null, id: null, url: null, abuse: { email: [], phone: [] } }, own3 = {}, objs = [], raw = [];
  let sec = "", secRaw = "", filled = false, more = false, obj = null, regs = 0, first2 = true, start = false, objects = false, freeSay = false, hit = 0, lines = 0;
  text = String(text).slice(0, 3e4).replace(/[ \t]{40,}/g, "   ").replace(/\n(?:[ \t\r]*\n){3,}/g, "\n\n");
  const kindSec = (k) => /registrar|registar|authori[sz]ed agency/.test(k) && !/contact/.test(k) ? "registrar" : NSKEY.test(k) || /name ?server|nservers|domain servers/.test(k) ? "ns" : RANT.test(k) && !/address|type/.test(k) ? "own" : /^(keys|dnssec)/.test(k) ? "keys" : /date|domain|status|additional|whois/.test(k) && !OTHER.test(k) ? "" : OTHER.test(k) || /^(registrant|reseller)/.test(k) ? "other" : "";
  const keep = (k, v) => {
    hit++;
    if (raw.length < 120) raw.push(k + ": " + v);
  };
  const addNs = (k, v) => {
    const h = hostIn(v);
    if (h && !o.ns.includes(h) && o.ns.length < 30) {
      o.ns.push(h);
      keep(k, h);
    }
    return h;
  };
  for (const line0 of text.split(/\r\n|\n|\r/)) {
    if (++lines > 500) break;
    const line = line0.replace(/^\s*\*\*\s+/, "").replace(/\t/g, " ").slice(0, 400);
    if (!line.trim()) {
      obj = null;
      first2 = true;
      if (filled) {
        sec = "";
        filled = false;
      }
      continue;
    }
    if (/^\s*(%|#|>>>|;|\*{3,}|-{3,})/.test(line)) continue;
    let m, k, v, c;
    start = first2;
    first2 = false;
    if (m = line.match(/^(?:[a-z](?:\.\s*|\s+))?\[([^\]]{2,60})\]\s*(.*)$/)) {
      k = m[1];
      v = m[2].trim();
      if (!v && /^(domain|holder|tech|admin|registrar|nservers|whois|disclaimer)$/i.test(k)) {
        sec = kindSec(k.toLowerCase());
        secRaw = k;
        filled = false;
        if (/disclaimer/i.test(k)) break;
        continue;
      }
    } else if ((c = line.indexOf(":")) > 0 && c < 260 && !line.startsWith("//", c + 1) && (k = keyOf(line.slice(0, c)))) {
      v = line.slice(c + 1).trim();
    } else if (m = line.match(/^([^:#]{3,40})#[ .]{3,}(.*)$/)) {
      k = m[1];
      v = m[2].trim();
    } else if (m = line.match(/^\s*record (expires|created) on (\S+)/i)) {
      k = "record " + m[1];
      v = m[2];
      sec = "";
    } else {
      const t = line.trim();
      if (HEAD.test(t)) {
        const x = t.toLowerCase().split(" / ").pop();
        sec = kindSec(x);
        secRaw = t;
        filled = false;
        if (/contact/.test(x)) sec = "other";
        continue;
      }
      if (sec === "ns" || more && /^\s/.test(line)) {
        if (addNs(secRaw, t)) filled = true;
      } else if (sec === "registrar" && !reg.name && !filled) {
        reg.name = tidy(t);
        keep(secRaw, reg.name);
        filled = true;
      } else if (sec === "own" && !own3.name && !filled) {
        if (!/^[A-Z0-9]+-[A-Z0-9]+$/.test(t)) {
          own3.name = t;
          filled = true;
        }
      } else if (sec === "other") filled = true;
      continue;
    }
    k = k.normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(" / ").pop().replace(/\(.*?\)/g, "").replace(/[\s._]+/g, " ").trim().toLowerCase();
    if (!k || k.length > 64 || /\d{4}/.test(k)) continue;
    more = false;
    if (/^(registry |registrar |name server$|domain status$|dnssec|updated date|creation date|registrant (id|name|organi|street|city|country|state))/.test(k)) sec = "";
    if (/^(domain )?status$/.test(k) && /^(available|free|no object found|not registered|unregistered|unassigned)\b/i.test(v)) {
      freeSay = true;
      continue;
    }
    if (k === "person" && !start && !objects) {
      own3.type = "person";
      continue;
    }
    if (/^(name server|domain status|dnssec|updated date|creation date|expiration date)$/.test(k) && v) objects = false;
    if (/^(personname|person|nic-hdl|role|contact id)$/.test(k) || k === "contact" && v && o.ns.length) {
      objects = true;
      sec = "other";
      if (!obj) objs.push(obj = {});
      if (/^(nic-hdl|contact)$/.test(k)) obj.id = v;
      continue;
    }
    if (!v) {
      if (/^reseller$|date$|\b(id|url|server|phone|email|fax|ext|street|city|province|code|name|language)$/.test(k) && !NSKEY.test(k)) continue;
      const s = kindSec(k);
      if (s || /date|information|status/.test(k)) {
        sec = s;
        secRaw = k;
        filled = false;
      }
      continue;
    }
    if (sec) filled = true;
    if (objects) {
      if (obj && /^org(ani[sz]ation(?: name)?)?$/.test(k)) obj.org ??= v;
      else if (obj && /^country(?: code)?$/.test(k)) obj.country ??= v;
      continue;
    }
    const contactKey = /^(admin\w*|tech\w*|billing|ac|zone|bill|onsite)\b/.test(k);
    const D = !contactKey && !/whois|database|free-date|timestamp|option/.test(k) && (k === "changed" && /\d{8}/.test(v) && !/^\d/.test(v) ? readDate(v.match(/\d{8}/)[0]) : readDate(v));
    if (D) {
      const inC = sec === "own" || sec === "other" || sec === "registrar" || objects;
      if (/expir|paid-till|valid|renew|billeduntil|vencimiento/.test(k)) {
        if (!o.expires) {
          o.expires = D;
          keep(k, D);
        }
        continue;
      }
      if (/commence/.test(k) || !inC && /creat|creacion|regist(er|ra|ro)|activat|assigned/.test(k) && !/updat|modif/.test(k)) {
        if (!o.created) {
          o.created = D;
          keep(k, D);
        }
        continue;
      }
      if (!inC && /updat|modif|chang|actualizacion/.test(k)) {
        if (k === "changed" && /\(/.test(v)) {
          if (/assigned/i.test(v)) o.created ??= D;
          o.updated = D;
          hit++;
        } else if (!o.updated) {
          o.updated = D;
          keep(k, D);
        }
        continue;
      }
      if (!inC && /^transferred$/.test(k)) {
        o.transferred = D;
        keep(k, D);
        continue;
      }
      if (inC && /creat|updat|chang|regist/.test(k)) continue;
    }
    if (contactKey) continue;
    if (!objects && /^(?:sponsoring |current )?(?:registrar|registar)(?:[ -]name| organi[sz]ation)?$|^authori[sz]ed agency$/.test(k)) {
      if (!reg.name) {
        reg.name = tidy(v);
        keep(k, reg.name);
      } else if (regs && v === reg.name) {
        sec = "registrar";
        filled = true;
        regs++;
        continue;
      }
      regs++;
      if (start && o.ns.length) {
        sec = "registrar";
        filled = true;
      } else if (sec !== "own") sec = sec === "registrar" ? sec : "";
      continue;
    }
    if (k === "holder-c") {
      own3.name ??= v;
      continue;
    }
    if (k === "registrar iana id") {
      if (/^\d{1,8}$/.test(v)) {
        reg.id = v;
        keep(k, v);
      }
      continue;
    }
    if (/^(registrar url|referral url)$/.test(k) || sec === "registrar" && /^(website|url|web)$/.test(k)) {
      const u = webUrl(v);
      if (u && !reg.url) {
        reg.url = u;
        keep(k, u);
      }
      continue;
    }
    if (/^registrar abuse contact email$/.test(k)) {
      if (/^[^\s@]+@[^\s@]+$/.test(v)) {
        reg.abuse.email.push(v);
        keep(k, v);
      }
      continue;
    }
    if (/^registrar abuse contact phone$/.test(k)) {
      if (/\d{4}/.test(v)) {
        reg.abuse.phone.push(v);
        keep(k, v);
      }
      continue;
    }
    if (sec === "registrar" && /^(name|organi[sz]ation)$/.test(k)) {
      if (!reg.name || /^[A-Z]+-\d+$/.test(reg.name)) {
        reg.name = tidy(v);
        keep("registrar", reg.name);
      }
      continue;
    }
    if (k === "reseller") {
      const r2 = orgOnly("", v);
      if (r2.org) {
        o.reseller = r2.org;
        keep(k, r2.org);
      }
      continue;
    }
    const own1 = k.match(/^(?:registrant|holder|owner|registered owner|domain owner|domain holder)(?:'s)?(?: contact)?(?: (.+))?$/), sub = own1 ? own1[1] || "name" : sec === "own" ? k : null;
    if (own1 && /^type$/.test(sub) || sub === "type") {
      own3.type = v;
      continue;
    }
    if (sub) {
      if (/^(organi[sz]ation(?: name)?|company(?: english)? name|company)$/.test(sub)) own3.org ??= v;
      else if (/^country(?: code)?$/.test(sub)) own3.country ??= v;
      else if (sub === "name") own3.name ??= v;
      continue;
    }
    if (/^(org|organi[sz]acion|organi[sz]ation(?: name)?|org-name)$/.test(k) && sec === "") {
      own3.org ??= v;
      continue;
    }
    if (k === "org-country" || k === "country" && sec === "") {
      own3.country ??= v;
      continue;
    }
    if (sec === "other") continue;
    if (NSKEY.test(k)) {
      if (addNs(k, v)) {
        sec = sec === "ns" ? sec : "";
        more = true;
      }
      continue;
    }
    if (/^(?:(?:domain |epp |registration |lock )?(?:status|state))$/.test(k) && !objects) {
      for (const s of /^[\w ]+(, [\w ]+)+$/.test(v) ? v.split(/, /) : [v.replace(/\s*\(?https?:\/\/.*$/, "").replace(/\s+-\s.*$/, "")]) {
        const x = s.trim().slice(0, 80);
        if (x && !/^not available$/i.test(x) && !o.status.includes(x) && o.status.length < 30) o.status.push(x);
      }
      o.status.length && keep(k, o.status.at(-1));
      continue;
    }
    if (/^dnssec|^signed$|^ds-?r?data|^ds$|^dnssec signed$|^signing key$/.test(k) || sec === "keys") {
      const no = /^(no|unsigned|inactive|not? signed|none|n\/a|false|-|unsigned delegation|disabled)\b/i.test(v);
      if (o.dnssec == null || !no) {
        o.dnssec = !no;
        keep(sec === "keys" ? "dnssec key" : k, no ? "no" : "yes");
      }
      continue;
    }
    if (/^(domain(?: name)?|query|nom de domaine)$/.test(k) && v.length < 260) {
      if (hostIn(v) && !raw.some((r2) => r2.startsWith("domain: "))) raw.unshift("domain: " + hostIn(v));
    }
  }
  const real = o.created || o.expires || o.ns.length || reg.name || o.status.length || o.updated;
  if (!real || freeSay && !o.ns.length && !reg.name) {
    if (freeSay || FREE.test(text)) return { state: "free" };
    if (LIMIT.test(text)) throw new Fail("refused the lookup or its limit was reached");
    throw new Fail(String(text).trim() ? "sent an answer we could not read" : "sent an empty answer");
  }
  if (/^no registrar/i.test(reg.name || "")) reg.name = null;
  if (!own3.org) {
    const x = objs.find((x2) => x2.id && x2.id === own3.name);
    if (x) {
      own3.org = x.org;
      own3.country ??= x.country;
    }
  }
  if (reg.name || reg.id || reg.url) {
    o.registrar = reg;
    if (!reg.abuse.email.length && !reg.abuse.phone.length) reg.abuse = null;
  }
  const person = /natural|individual|private/i.test(own3.type || ""), r = person ? { note: "person" } : orgOnly(own3.org, own3.name);
  if (r.org && !own3.org && !isCo(r.org)) r.org = null, r.note = "person";
  Object.assign(o.registrant, { org: r.org || null, proxy: r.proxy || null, note: r.note || null, country: own3.country && !HIDDEN.test(own3.country) && own3.country.length < 60 ? own3.country : null });
  if (o.registrant.org) raw.push("registrant organisation: " + o.registrant.org);
  if (o.registrant.country) raw.push("registrant country: " + o.registrant.country);
  return { state: "found", ...o, raw: raw.join("\n") };
}
var query43 = (tld, n) => tld === "de" ? "-T dn,ace " + n : tld === "jp" ? n + "/e" : tld === "com" || tld === "net" ? "domain " + n : n;
var DNSHOST = [[/\.ns\.cloudflare\.com$|\.cloudflare\.com$/, "Cloudflare"], [/\.awsdns-\d+\./, "Amazon Route 53"], [/\.googledomains\.com$/, "Google Domains or Cloud DNS"], [/\.google\.com$/, "Google"], [/\.azure-dns\.|\.azuredns-/, "Microsoft Azure DNS"], [/\.nsone\.net$/, "NS1 (IBM)"], [/\.domaincontrol\.com$/, "GoDaddy"], [/\.registrar-servers\.com$/, "Namecheap"], [/\.akam\.net$|\.akamai/, "Akamai"], [/\.dynect\.net$/, "Oracle Dyn"], [/\.ultradns\./, "UltraDNS"], [/\.vercel-dns\.com$/, "Vercel"], [/\.digitalocean\.com$/, "DigitalOcean"], [/\.dnsimple(-edge)?\./, "DNSimple"], [/\.dnsmadeeasy\.com$/, "DNS Made Easy"], [/\.hetzner\./, "Hetzner"], [/\.ovh\.|\.anycast\.me$/, "OVHcloud"], [/\.gandi\.net$/, "Gandi"], [/\.ui-dns\.|\.1and1\./, "IONOS"], [/\.wixdns\.net$/, "Wix"], [/\.squarespacedns\.com$/, "Squarespace"], [/\.wordpress\.com$/, "WordPress.com"], [/\.hostgator\.com$/, "HostGator"], [/\.bluehost\.com$/, "Bluehost"], [/\.dns-parking\.com$/, "Hostinger"], [/\.name-services\.com$/, "Enom"], [/\.worldnic\.com$/, "Network Solutions"], [/\.name\.com$/, "Name.com"], [/\.linode\.com$/, "Linode (Akamai)"], [/\.he\.net$/, "Hurricane Electric"], [/\.alidns\.com$|\.hichina\.com$/, "Alibaba Cloud"], [/\.dnspod\.(net|com)$|\.dnsv\d\.com$/, "Tencent DNSPod"], [/\.yandexcloud\.net$|\.yandex\.(net|ru)$/, "Yandex"], [/\.porkbun\.com$/, "Porkbun"], [/\.sedoparking\.com$/, "Sedo parking"], [/\.parkingcrew\.net$|\.bodis\.com$|\.above\.com$|\.afternic\.com$/, "A parking service"], [/\.markmonitor\.com$/, "MarkMonitor"], [/\.cscdns\.net$/, "CSC"], [/\.bunny\.net$/, "Bunny"], [/\.dreamhost\.com$/, "DreamHost"], [/\.transip\./, "TransIP"], [/\.loopia\.se$/, "Loopia"], [/\.strato\.(de|com)$|\.rzone\.de$/, "Strato"]];
function dnsHost(ns, name) {
  const l = [...new Set(ns.map((n) => DNSHOST.find(([re]) => re.test(n))?.[1]).filter(Boolean))];
  if (l.length) return l.slice(0, 3).join(" and ");
  if (ns.length && ns.every((n) => n === name || n.endsWith("." + name))) return "Its own name servers";
  const r = [...new Set(ns.map((n) => rootOf(n)))];
  return r.length === 1 ? r[0] : null;
}
function readable(host) {
  if (!host.includes("xn--")) return null;
  try {
    return host.split(".").map((l) => {
      if (!l.startsWith("xn--")) return l;
      l = l.slice(4);
      const at = l.lastIndexOf("-"), o = at > 0 ? [...l.slice(0, at)].map((c) => c.codePointAt(0)) : [];
      let n = 128, i = 0, bias = 72;
      for (let p = at > 0 ? at + 1 : 0; p < l.length; ) {
        const was = i;
        for (let w = 1, k2 = 36; ; k2 += 36) {
          const c = l.charCodeAt(p++), d = c >= 97 && c <= 122 ? c - 97 : c >= 48 && c <= 57 ? c - 22 : 99;
          if (d > 35) throw 0;
          i += d * w;
          const t = k2 <= bias ? 1 : k2 >= bias + 26 ? 26 : k2 - bias;
          if (d < t) break;
          w *= 36 - t;
          if (w > 1e12) throw 0;
        }
        const len = o.length + 1;
        let x = was ? i - was >> 1 : Math.floor((i - was) / 700), k = 0;
        x += Math.floor(x / len);
        for (; x > 455; k += 36) x = Math.floor(x / 35);
        bias = k + Math.floor(36 * x / (x + 38));
        n += Math.floor(i / len);
        i %= len;
        o.splice(i++, 0, n);
      }
      return String.fromCodePoint(...o);
    }).join(".").normalize("NFC");
  } catch {
    return null;
  }
}
async function sentIn(q) {
  if (q?.method !== "POST") return null;
  const rd = q.body?.getReader(), l = [];
  let n = 0, d = null;
  if (rd) for (; ; ) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.length;
    if (n > CAP) {
      rd.cancel().catch(() => {
      });
      throw new Fail("That answer is too large", 413);
    }
    l.push(value);
  }
  try {
    d = JSON.parse(await utf8(l));
  } catch {
  }
  if (!d || typeof d !== "object" || Array.isArray(d)) throw new Fail("That is not a registry record", 400);
  return d;
}
var noRecord = (d) => Number(d.errorCode) === 404;
async function domain(raw, sent) {
  const t0 = Date.now(), left = () => 22e3 - (Date.now() - t0), host = hostOf(raw), tld = tldOf(host), missed = [];
  const miss = (what, e) => {
    if (!(e instanceof Fail)) throw e;
    if (!missed.some((m) => m.what === what)) missed.push({ what, why: e.message });
  };
  let base = null, known = true;
  try {
    base = await registryOf(tld, 5e3);
  } catch (e) {
    known = false;
    miss("list", e);
  }
  const listed = !!base, own43 = Object.hasOwn(PORT43, tld), server2 = own43 ? PORT43[tld] : listed && tld.length > 2 && !base.includes("//rdap.gmoregistry.net/") ? nic43(tld) : null;
  base ??= EXTRA[tld] || null;
  if (sent && !base) throw new Fail("That ending has no registry address we know", 400);
  async function look2(name2) {
    const at = base && base + "domain/" + name2;
    let soft = null, slow, shut2 = "";
    if (sent) {
      if (noRecord(sent)) return { state: "free", via: "rdap", r: { gone: true, url: at } };
      if (str(sent.ldhName).toLowerCase().replace(/\.$/, "") !== name2) throw new Fail("That record is about a different name", 400);
      return { state: "found", via: "rdap", r: { data: sent, url: at } };
    }
    if (base) {
      try {
        const r = await rdap(at, Math.min(8e3, left()));
        if (r.data) return { state: "found", via: "rdap", r };
        if (r.clean) return { state: "free", via: "rdap", r };
        soft = r;
      } catch (e) {
        miss("registry", e);
        shut2 = /limit|refused/.exec(e.message)?.[0] || "";
        if (/too long/.test(e.message)) slow = new URL(base).hostname;
      }
    }
    if (!soft && !shut2 && (listed || !known) && left() > 2500) {
      try {
        const r = await rdap("https://rdap.org/domain/" + name2, Math.min(7e3, left()), false, slow);
        if (r.data) return { state: "found", via: "rdap", r };
        if (r.hops && r.clean) return { state: "free", via: "rdap", r };
      } catch (e) {
        miss("rdaporg", e);
      }
    }
    if (server2 && left() > 2e3 && (own43 || shut2 !== "limit")) {
      try {
        const r = readText(await ask43(server2, query43(tld, name2), Math.min(own43 ? 9e3 : 4e3, left())), name2);
        return { ...r, via: "whois" };
      } catch (e) {
        miss("whois", e);
      }
    }
    return { state: "unknown", soft };
  }
  let name = rootOf(host), res;
  if (name.includes("_")) throw new Fail("A registered name cannot contain an underscore. Check the spelling.", 400);
  const guess = name;
  const live = settle({ ns: () => dns(guess, "NS"), ds: () => dns(guess, "DS") });
  res = await look2(name);
  if (!sent && res.state === "free" && tld.length === 2) {
    const p = host.split("."), n = name.split(".").length, longer = p.length > n ? p.slice(-n - 1).join(".") : null, shorter = n === 3 && /^(me|id|in|info|web|asn|ltd|plc|sch|nom|or|ne|go|police|nhs)$/.test(name.split(".")[1]) ? p.slice(-2).join(".") : null;
    for (const alt of [shorter, longer]) if (alt && left() > 4e3) {
      const m0 = missed.length, r = await look2(alt);
      if (r.state === "found") {
        name = alt;
        res = r;
        break;
      }
      missed.length = m0;
    }
  }
  let L2 = await live;
  if (name !== guess) L2 = await settle({ ns: () => dns(name, "NS"), ds: () => dns(name, "DS") });
  for (const m of L2.missed) if (!missed.some((x) => x.what === "dns")) missed.push({ what: "dns", why: m.why });
  const nsNow = L2.data.ns?.answers.map((a) => clean(a.data)).sort() || null, nx = L2.data.ns ? L2.data.ns.status === 3 : null;
  const base0 = { type: "domain", asked: host, name, sub: host !== name, unicode: readable(name), tld, missed, live: { ns: nsNow, exists: nx == null ? null : !nx } };
  if (res.state === "unknown" && res.soft && nx) res = { state: "free", via: "rdap", r: res.soft };
  if (res.state !== "found") {
    if (res.state === "unknown" && !server2 && !base && nx && known) {
      try {
        if ((await dns(tld, "NS")).status === 3) throw new Fail("No website ending exists called ." + tld + ". Check the spelling.", 400);
      } catch (e) {
        if (e.status === 400) throw e;
      }
    }
    if (res.state === "free" && nsNow?.length) return { body: { ...base0, state: "mixed" }, ttl: sent ? 0 : 120 };
    return { body: {
      ...base0,
      state: res.state === "free" ? "free" : "unknown",
      why: res.state === "free" ? null : base || server2 || !known ? "failed" : "unsupported",
      source: src(res, base, server2, sent),
      iana: "https://www.iana.org/domains/root/db/" + tld + ".html",
      ...res.state === "unknown" && /^https:/.test(base || "") ? { ask: base + "domain/" + name } : {}
    }, ttl: res.state === "free" && !sent ? 120 : 0 };
  }
  let f, rawOut;
  if (res.via === "rdap") {
    const d = res.r.data;
    f = readDomain(d);
    rawOut = [{ from: new URL(res.r.url).hostname, text: JSON.stringify(safeRaw(d), null, 1) }];
    const link = arr(d.links).find((l) => l?.rel === "related" && /^https:\/\//.test(l.href || "") && /\/domain\//i.test(l.href) && (!l.type || /json/i.test(l.type)));
    if (!link && f.registrant.note === "none" && /verisign\.com$/.test(new URL(res.r.url).hostname)) f.registrant.note = "elsewhere";
    if (link && left() > 1500) {
      try {
        if (new URL(link.href).hostname !== new URL(res.r.url).hostname) {
          const r = await rdap(link.href, Math.min(7e3, left()), true);
          if (!r.data) throw new Fail("has no record of this name");
          const g = readDomain(r.data);
          if (g.name && g.name !== name) throw new Fail("answered about a different name");
          rawOut.push({ from: new URL(r.url).hostname, text: JSON.stringify(safeRaw(r.data), null, 1) });
          f.registrar ??= g.registrar;
          if (f.registrar && g.registrar) {
            f.registrar.abuse ??= g.registrar.abuse;
            f.registrar.url ??= g.registrar.url;
            f.registrar.id ??= g.registrar.id;
          }
          f.reseller ??= g.reseller;
          f.created ??= g.created;
          f.transferred ??= g.transferred;
          f.updated ??= g.updated;
          if (!f.ns.length) f.ns = g.ns;
          if (!f.registrant.org && !f.registrant.proxy) f.registrant = { ...g.registrant, country: g.registrant.country || f.registrant.country, note: g.registrant.note === "none" ? f.registrant.note : g.registrant.note };
          else f.registrant.country ??= g.registrant.country;
          const gx = g.registrarExpires || g.expires;
          if (gx && f.expires && Math.abs(new Date(gx) - new Date(f.expires)) > 2 * 864e5) f.registrarExpires = gx;
          else f.registrarExpires = null;
          f.expires ??= gx;
          f.status = [.../* @__PURE__ */ new Set([...f.status, ...g.status])];
          f.detail = new URL(r.url).hostname;
        }
      } catch (e) {
        miss("registrar", e);
        if (f.registrant.note === "none") f.registrant.note = "unchecked";
      }
    }
  } else {
    const { state, via, raw: t, ...x } = res;
    f = x;
    rawOut = [{ from: server2, text: t }];
    if (OLD43[tld] && tld !== "org" && f.registrant.note === "none") f.registrant.note = "elsewhere";
  }
  if (f.registrarExpires === f.expires) f.registrarExpires = null;
  if (f.dnssec == null && L2.data.ds) f.dnssec = L2.data.ds.answers.length > 0;
  const list = f.ns.length ? f.ns : nsNow || [];
  const drop2 = ["registry", "whois", "rdaporg", "list"];
  return { body: { ...base0, missed: missed.filter((m) => !drop2.includes(m.what)), state: "found", ...f, name, unicode: base0.unicode || f.unicode, ns: list, nsFrom: f.ns.length ? "registry" : "dns", dnsHost: dnsHost(list, name), source: src(res, base, server2, sent), raw: rawOut }, ttl: sent ? 0 : 900 };
}
var src = (res, base, server2, sent) => res.r ? { how: "RDAP", host: new URL(res.r.url).hostname, ...sent ? { by: "browser" } : {} } : res.via === "whois" ? { how: "WHOIS", host: server2 } : base ? { how: "RDAP", host: new URL(base).hostname } : server2 ? { how: "WHOIS", host: server2 } : null;
var v4n = (s) => s.split(".").reduce((a, b) => a * 256 + +b, 0);
var inV4 = (ip, c) => {
  const [a, l] = c.split("/"), z = 2 ** (32 - l);
  return Math.floor(v4n(ip) / z) === Math.floor(v4n(a) / z);
};
var PRIV = [["10.0.0.0/8", "a private network"], ["172.16.0.0/12", "a private network"], ["192.168.0.0/16", "a private network"], ["127.0.0.0/8", "your own device"], ["169.254.0.0/16", "a local link"], ["100.64.0.0/10", "inside an internet provider"], ["0.0.0.0/8", "special use"], ["192.0.0.0/24", "special use"], ["192.0.2.0/24", "examples in documents"], ["198.51.100.0/24", "examples in documents"], ["203.0.113.0/24", "examples in documents"], ["198.18.0.0/15", "network testing"], ["224.0.0.0/4", "multicast"], ["240.0.0.0/4", "reserved use"]];
var hex6 = (ip) => {
  const [a, b] = ip.split("::"), A2 = a ? a.split(":") : [], B2 = b ? b.split(":") : [];
  return (b === void 0 ? A2 : [...A2, ...Array(8 - A2.length - B2.length).fill("0"), ...B2]).map((x) => x.padStart(4, "0")).join("");
};
function ipOf(raw) {
  const bad = () => new Fail("Enter a public IP address, such as 8.8.8.8", 400);
  let s = String(raw || "").trim().replace(/^\[|\]$/g, "").replace(/\/\d{1,3}$/, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) {
    if (s.split(".").some((x) => +x > 255 || x.length > 1 && x[0] === "0")) throw bad();
    const p = PRIV.find(([c]) => inV4(s, c));
    if (p) throw new Fail(`${s} is set aside for ${p[1]}, so no organisation is registered for it`, 400);
    return s;
  }
  if (!/^[0-9a-f:.]{3,45}$/i.test(s) || !s.includes(":")) throw bad();
  try {
    s = new URL("http://[" + s + "]/").hostname.slice(1, -1);
  } catch {
    throw bad();
  }
  if (!/^[23]/.test(hex6(s)) || s.startsWith("2001:db8:")) throw new Fail(s + " is not a public address, so no organisation is registered for it", 400);
  return s;
}
var RIR = { "rdap.arin.net": "ARIN (North America)", "rdap.db.ripe.net": "RIPE NCC (Europe, Middle East, Central Asia)", "rdap.apnic.net": "APNIC (Asia Pacific)", "rdap.lacnic.net": "LACNIC (Latin America and Caribbean)", "rdap.afrinic.net": "AFRINIC (Africa)", "rdap.registro.br": "Registro.br (Brazil)", "rdap.nic.mx": "NIC México" };
function readIp(d, ip) {
  const v6 = ip.includes(":"), cidr = arr(d.cidr0_cidrs).filter((c) => c && (c.v4prefix || c.v6prefix) && Number.isInteger(+c.length)).map((c) => `${c.v4prefix || c.v6prefix}/${c.length}`).slice(0, 12);
  const orgs = arr(d.entities).filter((e) => roles(e).includes("registrant")), ent3 = orgs.find((e) => kindOf(e) === "org") || orgs.find((e) => kindOf(e) !== "individual") || orgs.find((e) => isCo(v1(e, "fn")));
  const o = ent3 ? orgOnly(v1(ent3, "org"), v1(ent3, "fn"), kindOf(ent3) === "org" ? "org" : "") : {};
  const say = arr(d.remarks).filter((r) => !r?.title || /descr/i.test(r.title)).flatMap((r) => arr(r?.description)).filter((s) => typeof s === "string").flatMap((s) => s.split("\n")).map((s) => s.trim())[0] || "";
  const desc = isCo(say) && !/@|\+\d/.test(say) ? say.slice(0, 160) : null, ab = findRole(d.entities, "abuse");
  const wide = !v6 && typeof d.startAddress === "string" && /^\d+(\.\d+){3}$/.test(d.startAddress) && /^\d+(\.\d+){3}$/.test(d.endAddress || "") ? v4n(d.endAddress) - v4n(d.startAddress) + 1 : null;
  const catchAll = wide && wide > 2 ** 25 || /^(IANA-BLK|NON-RIPE|IANA-NETBLOCK)/i.test(d.name || "") || v6 && /^::\/0$/.test(cidr[0] || "");
  return {
    owner: catchAll ? null : o.org || desc || null,
    ownerNote: catchAll ? "catchall" : o.org || desc ? null : o.note || "none",
    network: str(d.name) || null,
    start: str(d.startAddress) || null,
    end: str(d.endAddress) || null,
    size: wide,
    cidr,
    country: /^[a-z]{2}$/i.test(d.country || "") ? d.country.toUpperCase() : null,
    ownerCountry: ent3 && country(ent3) || null,
    kind: str(d.type) || null,
    created: event(d, /^registration$/i),
    updated: event(d, /^last changed$/i),
    abuse: ab ? { ...contact(ab) || { email: [], phone: [] }, name: team(ab) } : null,
    redacted: arr(d.redacted).length > 0
  };
}
function readArin(text, ip) {
  const l = [];
  let n = null, own3 = false;
  for (const line of String(text).slice(0, 6e4).split(/\r?\n/)) {
    if (!line.trim() || line[0] === "#") {
      own3 = false;
      continue;
    }
    const m = /^([A-Za-z]{3,20}):[ \t]*(.*)$/.exec(line);
    if (!m) continue;
    const k = m[1], v = m[2].trim();
    if (k === "NetRange") {
      n = {};
      l.push(n);
      own3 = true;
    }
    if (!n || !v) continue;
    if (own3 ? /^(NetRange|CIDR|NetName|NetHandle|Parent|NetType|OriginAS|RegDate|Updated)$/.test(k) : /^(OrgName|OrgId|CustName|Country|OrgAbuse(Name|Phone|Email))$/.test(k)) n[k] ??= v;
  }
  const size = (x2) => {
    const p = x2.NetRange.split(/\s+-\s+/);
    if (p.length !== 2) return Infinity;
    if (p[0].includes(":")) return Number(BigInt("0x" + hex6(low(p[1]))) - BigInt("0x" + hex6(low(p[0])))) + 1;
    return v4n(p[1]) - v4n(p[0]) + 1;
  };
  const best = l.map((x2) => ({ x: x2, z: size(x2) })).filter((o2) => Number.isFinite(o2.z) && o2.z > 0).sort((a, b) => a.z - b.z)[0];
  if (!best) {
    if (/^No match found/im.test(text)) return null;
    if (LIMIT.test(text)) throw new Fail("limit reached, try again later", 429);
    throw new Fail(String(text).trim() ? "sent an unreadable answer" : "sent an empty answer");
  }
  const x = best.x, to = /^(allocated|transferred|early regist|maintained)/i.test(x.NetType || "") && REFER.find(([re]) => re.test(x.NetType));
  if (to) return { refer: to[1] };
  const v6 = ip.includes(":"), [start, end] = x.NetRange.split(/\s+-\s+/), o = orgOnly("", x.OrgName || x.CustName || "", "org"), kind = { reassigned: "REASSIGNMENT", reallocated: "REALLOCATION" }[(x.NetType || "").toLowerCase()] || (x.NetType || "").toUpperCase() || null;
  const mail2 = office(x.OrgAbuseEmail || "") ? [x.OrgAbuseEmail] : [], desk = x.OrgAbuseName && (isCo(x.OrgAbuseName) || /abuse|noc|secur|cert|operation|support|team|admin|desk|role|contact/i.test(x.OrgAbuseName)) ? x.OrgAbuseName.slice(0, 120) : null, phone = (mail2.length || desk) && /\d{4}/.test(x.OrgAbusePhone || "") ? [x.OrgAbusePhone] : [];
  const block = !v6 && best.z > 2 ** 25 || /^IANA-BLK/i.test(x.NetName || "");
  return {
    owner: block ? null : o.org || null,
    ownerNote: block ? "catchall" : o.org ? null : o.note || "none",
    network: x.NetName || null,
    start,
    end,
    size: v6 ? null : best.z,
    cidr: (x.CIDR || "").split(/,\s*/).filter(Boolean).slice(0, 12),
    country: null,
    ownerCountry: /^[A-Z]{2}$/.test(x.Country || "") ? x.Country : null,
    kind,
    created: readDate(x.RegDate),
    updated: readDate(x.Updated),
    abuse: mail2.length || phone.length ? { email: mail2, phone, name: desk } : null,
    redacted: false,
    raw: ["NetRange", "CIDR", "NetName", "NetHandle", "Parent", "NetType", "OriginAS", "RegDate", "Updated"].filter((k) => x[k]).map((k) => k + ": " + x[k]).concat(o.org ? ["OrgName: " + o.org] : [], x.Country ? ["Country: " + x.Country] : [], desk ? ["OrgAbuseName: " + desk] : [], phone.map((p) => "OrgAbusePhone: " + p), mail2.map((m) => "OrgAbuseEmail: " + m)).join("\n")
  };
}
var REFER = [[/RIPE/i, "https://rdap.db.ripe.net/"], [/APNIC/i, "https://rdap.apnic.net/"], [/LACNIC/i, "https://rdap.lacnic.net/rdap/"], [/AFRINIC/i, "https://rdap.afrinic.net/rdap/"]];
var low = (s) => new URL("http://[" + s + "]/").hostname.slice(1, -1);
async function address(raw, sent) {
  const t0 = Date.now(), left = () => 22e3 - (Date.now() - t0), ip = ipOf(raw), v6 = ip.includes(":"), missed = [];
  const extra = settle({
    ptr: async () => (await dns(v6 ? [...hex6(ip)].reverse().join(".") + ".ip6.arpa" : ip.split(".").reverse().join(".") + ".in-addr.arpa", "PTR")).answers.map((a) => clean(a.data)).slice(0, 5),
    route: async () => {
      const a = (await dns(v6 ? [...hex6(ip).slice(0, 16)].reverse().join(".") + ".origin6.asn.cymru.com" : ip.split(".").slice(0, 3).reverse().join(".") + ".origin.asn.cymru.com", "TXT")).answers;
      const p = a.map((x2) => x2.data.split("|").map((s) => s.trim())).filter((x2) => /^\d/.test(x2[0])).sort((x2, y) => +y[1].split("/")[1] - +x2[1].split("/")[1])[0];
      if (!p) return null;
      const as = p[0].split(" ")[0];
      let who2 = null;
      try {
        who2 = (await dns("AS" + as + ".asn.cymru.com", "TXT")).answers[0]?.data.split("|").at(-1).trim() || null;
      } catch {
      }
      return { as: +as, prefix: p[1], name: who2 };
    }
  });
  let base = null, ans = null, text = null, bases = [];
  try {
    const l = await bootstrap(v6 ? "ipv6" : "ipv4", 5e3);
    let best = -1;
    for (const s of l) for (const c of arr(s?.[0])) {
      const len = +c.split("/")[1];
      if (len > best && (v6 ? BigInt("0x" + hex6(ip)) >> BigInt(128 - len) === BigInt("0x" + hex6(c.split("/")[0])) >> BigInt(128 - len) : inV4(ip, c))) {
        best = len;
        base = pick(s[1]);
        bases = arr(s[1]);
      }
    }
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    missed.push({ what: "list", why: e.message });
  }
  const arin = !base || base.includes("//rdap.arin.net/"), plain5 = bases.map((u) => String(u).replace(/\/*$/, "/")).find((u) => base && u === base.replace(/^https:/, "http:") && u !== base);
  const lost2 = (what, e) => {
    if (!(e instanceof Fail)) throw e;
    missed.push({ what, why: e.message });
  };
  if (sent) {
    if (!base || !noRecord(sent) && !str(sent.startAddress)) throw new Fail("That is not a record for this address", 400);
    ans = { [noRecord(sent) ? "gone" : "data"]: noRecord(sent) || sent, url: base + "ip/" + ip };
  }
  for (const u of [base && base + "ip/" + ip, plain5 && plain5 + "ip/" + ip, arin && base && "43", "https://rdap.org/ip/" + ip, "https://rdap.arin.net/registry/ip/" + ip]) {
    if (!u || ans || text || left() < 2e3 || arin && base && u === "https://rdap.arin.net/registry/ip/" + ip && missed.some((m) => m.what === "registry")) continue;
    if (u === "43") {
      try {
        text = readArin(await ask43(ARIN43, "n + " + ip, Math.min(6e3, left())), ip);
        if (text?.refer) {
          const to = text.refer;
          text = null;
          const r = await rdap(to + "ip/" + ip, Math.min(8e3, left()));
          if (r.data?.startAddress) ans = r;
        }
      } catch (e) {
        text = null;
        lost2("whois", e);
      }
      continue;
    }
    try {
      const r = await rdap(u, Math.min(8e3, left()));
      if (r.data?.startAddress || r.gone && (r.hops || u.startsWith(base || "!"))) ans = r;
    } catch (e) {
      lost2(u.includes("rdap.org") ? "rdaporg" : "registry", e);
    }
  }
  const x = await extra;
  for (const m of x.missed) missed.push(m);
  const o = { type: "ip", ip, ptr: x.data.ptr, route: x.data.route };
  if (!ans && text) {
    const { raw: t, ...f } = text;
    return { body: { ...o, state: "found", ...f, source: { how: "WHOIS", host: ARIN43, registry: RIR["rdap.arin.net"] }, missed: missed.filter((m) => ["ptr", "route"].includes(m.what)), raw: [{ from: ARIN43, text: t }] }, ttl: 900 };
  }
  if (!ans) {
    const seen = /* @__PURE__ */ new Set();
    return { body: { ...o, state: "unknown", missed: missed.filter((m) => !seen.has(m.what) && seen.add(m.what)), .../^https:/.test(base || "") ? { ask: base + "ip/" + ip } : {} }, ttl: 0 };
  }
  const rest2 = missed.filter((m) => ["ptr", "route"].includes(m.what)), h = new URL(ans.url).hostname, from = { how: "RDAP", host: h, registry: RIR[h] || h, ...sent ? { by: "browser" } : {} };
  if (ans.gone) return { body: { ...o, state: "free", source: from, missed: rest2 }, ttl: sent ? 0 : 300 };
  return { body: { ...o, state: "found", ...readIp(ans.data, ip), source: from, missed: rest2, raw: [{ from: h, text: JSON.stringify(safeRaw(ans.data), null, 1) }] }, ttl: sent ? 0 : 900 };
}
async function whois(P, env, request) {
  const sent = await sentIn(request);
  return P.get("ip") ? address(P.get("ip"), sent) : domain(P.get("host"), sent);
}

// server/dnsmap.js
var BATCH = 36;
var MAX = 44;
var KEEP = 3e3;
var bare = (s) => String(s || "").replace(/\.$/, "").toLowerCase();
var uniq = (a) => [...new Set(a)];
function budget() {
  let n = 0, bad = 0, todo = 0;
  const take = () => {
    if (n >= MAX) throw new Fail("was skipped to stay inside the request limit");
    n++;
  };
  const get2 = (u, o) => {
    take();
    return api(u, o);
  };
  async function ask3(name, type, { spare = 2, dnssec = false } = {}) {
    todo = Math.max(0, todo - 1);
    const q = `name=${encodeURIComponent(name)}&type=${type}${dnssec ? "&do=1" : ""}`;
    let d;
    const cf = () => get2("https://cloudflare-dns.com/dns-query?" + q, { ms: 4500, ttl: 120, headers: { accept: "application/dns-json" } }), go = () => get2("https://dns.google/resolve?" + q, { ms: 4500, ttl: 120 });
    if (bad > 2) d = await go();
    else try {
      d = await cf();
      bad = 0;
    } catch (e) {
      bad++;
      if (MAX - n <= spare + todo) throw e;
      d = await go();
    }
    if (d?.Status === 2 && bad <= 2 && MAX - n > spare + todo) try {
      const e = await go();
      if (typeof e?.Status === "number") d = e;
    } catch {
    }
    if (!d || typeof d.Status !== "number") throw new Fail("sent an unreadable answer");
    const all = (Array.isArray(d.Answer) ? d.Answer : []).filter((a) => a && typeof a.data === "string").map((a) => ({ name: bare(a.name), type: a.type, ttl: a.TTL, data: a.data }));
    return { status: d.Status, ad: !!d.AD, all, of: (t) => all.filter((a) => a.type === RR[t]), alias: chain(name, all) };
  }
  return { get: get2, ask: ask3, take, plan: (k) => {
    todo += k;
  }, left: () => MAX - n, used: () => n };
}
function chain(name, all) {
  const m = new Map(all.filter((a) => a.type === RR.CNAME).map((a) => [a.name, bare(a.data)])), out = [];
  let n = bare(name);
  while (m.has(n) && out.length < 12) {
    n = m.get(n);
    if (out.includes(n)) break;
    out.push(n);
  }
  return out;
}
async function pool(list, f, n = 6) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (i < list.length) {
      const k = i++;
      await f(list[k], k);
    }
  }));
}
var isV4 = (s) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split(".").every((x) => +x < 256);
var isV6 = (s) => /^[0-9a-f:.]{2,45}$/i.test(s) && s.includes(":");
function isPrivate(ip) {
  if (ip.includes(":")) return /^(::1?$|f[cd]|fe[89ab])/i.test(ip);
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || a === 192 && b === 168 || a === 172 && b > 15 && b < 32 || a === 169 && b === 254 || a === 100 && b > 63 && b < 128;
}
var ips = (r) => [...r.of("A").map((a) => a.data).filter(isV4), ...r.of("AAAA").map((a) => a.data.toLowerCase()).filter(isV6)];
async function owners(B2, list) {
  const l = uniq(list).filter((i) => !isPrivate(i)).slice(0, 200), out = {};
  for (let i = 0; i < l.length; i += 100) {
    const d = await B2.get("https://get.geojs.io/v1/ip/geo.json?ip=" + l.slice(i, i + 100).join(","), { ms: 8e3, ttl: 86400 });
    for (const g of [].concat(d || [])) {
      if (!g?.ip) continue;
      const n = +g.asn, known = n && n !== 64512;
      out[String(g.ip).toLowerCase()] = { asn: known ? n : null, org: known && g.organization_name && g.organization_name !== "Unknown" ? String(g.organization_name).slice(0, 90) : null, cc: /^[A-Z]{2}$/.test(g.country_code) ? g.country_code : null };
    }
  }
  return out;
}
var TXT = [
  [/^google-site-verification[=:]/i, "Google", "Search Console or Google Workspace"],
  [/^ms=(ms)?[0-9a-z]/i, "Microsoft 365", "email and office tools"],
  [/^d365mktkey=/i, "Microsoft Dynamics 365", "marketing"],
  [/^apple-domain(-verification)?=/i, "Apple", "managed Apple accounts or Apple Pay"],
  [/^facebook-domain-verification=/i, "Meta", "Facebook and Instagram business tools"],
  [/^amazonses:/i, "Amazon SES", "sends email"],
  [/^atlassian-(domain-verification|sending-domain-verification)=/i, "Atlassian", "Jira and Confluence"],
  [/^adobe-(idp|aem|sign)[a-z-]*verification=/i, "Adobe", "creative or document tools"],
  [/^docusign=/i, "DocuSign", "electronic signing"],
  [/^zoom(_verify_|-domain-verification=)/i, "Zoom", "video meetings"],
  [/^(webexdomainverification|cisco(ci|-ci|-site)?-?domainverification|cisco-(ci-domain|site)-verification|ciscocidomainverification)/i, "Cisco Webex", "video meetings"],
  [/^slack-domain-verification=/i, "Slack", "team chat"],
  [/^dropbox-domain-verification=/i, "Dropbox", "file sharing"],
  [/^zoho-verification=/i, "Zoho", "email and office tools"],
  [/^protonmail-verification=/i, "Proton Mail", "encrypted email"],
  [/^yandex-verification[=:]/i, "Yandex", "search or email"],
  [/^mailru-verification:/i, "Mail.ru", "email"],
  [/^pardot/i, "Salesforce Pardot", "marketing email"],
  [/^(sendinblue|brevo)-code:/i, "Brevo", "marketing email"],
  [/^mailjet-domain-validation=/i, "Mailjet", "sends email"],
  [/^hubspot-developer-verification=|^hubspot-domain-verification=/i, "HubSpot", "marketing"],
  [/^drift-domain-verification=/i, "Drift", "website chat"],
  [/^stripe-verification=/i, "Stripe", "payments"],
  [/^shopify-verification-code=/i, "Shopify", "online shop"],
  [/^zendesk-?verification/i, "Zendesk", "customer support"],
  [/^intercom-domain-validation=/i, "Intercom", "customer support chat"],
  [/^postman-domain-verification=/i, "Postman", "API development"],
  [/^(cursor)-domain-verification/i, "Cursor", "AI coding"],
  [/^zapier-domain-verification/i, "Zapier", "automation"],
  [/^mongodb-site-verification=/i, "MongoDB", "databases"],
  [/^docker-verification=/i, "Docker", "software building"],
  [/^jetbrains-domain-verification=/i, "JetBrains", "software building"],
  [/^hcp-domain-verification=/i, "HashiCorp", "cloud tools"],
  [/^wiz-domain-verification=/i, "Wiz", "cloud security"],
  [/^datadome-domain-verify=/i, "DataDome", "bot blocking"],
  [/^botify-site-verification=/i, "Botify", "search ranking"],
  [/^plausible-(sso-)?verification=/i, "Plausible", "visitor analytics"],
  [/^loom-(site|domain)-verification=/i, "Loom", "video messages"],
  [/^attio-domain-verification=/i, "Attio", "customer records"],
  [/^validity-domain-verification=/i, "Validity", "email delivery"],
  [/^uber-domain-verification=/i, "Uber", "business travel"],
  [/^amazon-business-verification=/i, "Amazon Business", "buying"],
  [/^yahoo-verification-key=/i, "Yahoo", "email"],
  [/^openai-domain-verification=/i, "OpenAI", "AI tools"],
  [/^anthropic-domain-verification/i, "Anthropic", "AI tools"],
  [/^notion(-domain-verification=|_verify_)/i, "Notion", "documents"],
  [/^miro-verification=/i, "Miro", "whiteboards"],
  [/^asana-domain-verification=/i, "Asana", "project management"],
  [/^monday-com-verification=/i, "monday.com", "project management"],
  [/^canva-site-verification=/i, "Canva", "design"],
  [/^figma-domain-verification=/i, "Figma", "design"],
  [/^smartsheet-site-validation=/i, "Smartsheet", "project management"],
  [/^wrike-verification=/i, "Wrike", "project management"],
  [/^airtable-verification=/i, "Airtable", "databases"],
  [/^1password-site-verification=/i, "1Password", "password manager"],
  [/^okta(-domain)?-verification=/i, "Okta", "sign-in service"],
  [/^onetrust-domain-verification=/i, "OneTrust", "privacy and cookie notices"],
  [/^knowbe4-site-verification=/i, "KnowBe4", "security training"],
  [/^have-i-been-pwned-verification=/i, "Have I Been Pwned", "breach alerts"],
  [/^detectify-verification=/i, "Detectify", "security scanning"],
  [/^bugcrowd-verification=/i, "Bugcrowd", "bug bounty"],
  [/^h1-domain-verification=/i, "HackerOne", "bug bounty"],
  [/^sophos-domain-verification=/i, "Sophos", "security"],
  [/^spycloud-domain-verification=/i, "SpyCloud", "breach alerts"],
  [/^whimsical=/i, "Whimsical", "diagrams"],
  [/^heroku-domain-verification=/i, "Heroku", "app hosting"],
  [/^(firebase|hosting-site)=/i, "Firebase", "app hosting"],
  [/^cloudflare[-_]?verify/i, "Cloudflare", "website delivery"],
  [/^aliyun-site-verification=/i, "Alibaba Cloud", "cloud hosting"],
  [/^godaddyverification=|^DZC[=:]/i, "GoDaddy", "domains and certificates"],
  [/^(_?globalsign-domain-verification|_?globalsign-smime-dv)=/i, "GlobalSign", "certificates"],
  [/^digicert=/i, "DigiCert", "certificates"],
  [/^(_telesec-domain-validation)=/i, "Telekom Security", "certificates"],
  [/^(status-page|statuspage)-domain-verification=/i, "Statuspage", "status page"],
  [/^dynatrace-site-verification=/i, "Dynatrace", "monitoring"],
  [/^segment-site-verification=/i, "Segment", "visitor analytics"],
  [/^loaderio=/i, "loader.io", "load testing"],
  [/^thousandeyes:/i, "ThousandEyes", "monitoring"],
  [/^teamviewer-sso-verification=/i, "TeamViewer", "remote support"],
  [/^logmein-verification-code=/i, "GoTo", "meetings or remote support"],
  [/^citrix(-verification-code|\.mobile\.ads\.otp)=/i, "Citrix", "remote work"],
  [/^dailymotion-domain-verification=/i, "Dailymotion", "video"],
  [/^pinterest-site-verification=/i, "Pinterest", "social media"],
  [/^tiktok(-domain|-developers-site)-verification=/i, "TikTok", "social media"],
  [/^brave-ledger-verification=/i, "Brave", "creator payments"],
  [/^workplace-domain-verification=/i, "Workplace from Meta", "team chat"],
  [/^keybase-site-verification=/i, "Keybase", "identity proof"],
  [/^forward-email=/i, "Forward Email", "email forwarding"],
  [/^mixpanel-domain-verify=/i, "Mixpanel", "visitor analytics"],
  [/^jamf-site-verification=/i, "Jamf", "device management"]
];
var MAIL = [
  ["google.com googlemail.com", "Google Workspace", "email"],
  ["protection.outlook.com outlook.com mx.microsoft", "Microsoft 365", "email"],
  ["pphosted.com ppe-hosted.com", "Proofpoint", "email filtering"],
  ["mimecast.com mimecast.co.za mimecast-offshore.com", "Mimecast", "email filtering"],
  ["iphmx.com", "Cisco Secure Email", "email filtering"],
  ["messagelabs.com", "Symantec Email Security", "email filtering"],
  ["barracudanetworks.com", "Barracuda", "email filtering"],
  ["trendmicro.com trendmicro.eu", "Trend Micro", "email filtering"],
  ["zoho.com zoho.eu zoho.in zohomail.com", "Zoho Mail", "email"],
  ["protonmail.ch", "Proton Mail", "encrypted email"],
  ["messagingengine.com", "Fastmail", "email"],
  ["mail.icloud.com", "iCloud Mail", "email"],
  ["yandex.net yandex.ru", "Yandex Mail", "email"],
  ["mail.ru", "Mail.ru", "email"],
  ["secureserver.net", "GoDaddy email", "email"],
  ["mxrouting.net mxlogin.com", "MXroute", "email"],
  ["emailsrvr.com", "Rackspace Email", "email"],
  ["ionos.com kundenserver.de 1and1.com perfora.net", "IONOS", "email"],
  ["ovh.net ovh.com", "OVHcloud", "email"],
  ["gandi.net", "Gandi", "email"],
  ["privateemail.com registrar-servers.com", "Namecheap", "email"],
  ["improvmx.com", "ImprovMX", "email forwarding"],
  ["mx.cloudflare.net", "Cloudflare Email Routing", "email forwarding"],
  ["forwardemail.net", "Forward Email", "email forwarding"],
  ["mxhichina.com", "Alibaba Mail", "email"],
  ["qq.com", "Tencent Mail", "email"],
  ["migadu.com", "Migadu", "email"],
  ["mailbox.org", "mailbox.org", "email"],
  ["amazonses.com amazonaws.com", "Amazon SES", "sends email"],
  ["sendgrid.net", "SendGrid", "sends email"],
  ["mailgun.org", "Mailgun", "sends email"],
  ["mcsv.net", "Mailchimp", "marketing email"],
  ["mandrillapp.com", "Mailchimp Transactional", "sends email"],
  ["mtasv.net", "Postmark", "sends email"],
  ["sparkpostmail.com", "SparkPost", "sends email"],
  ["mailjet.com", "Mailjet", "sends email"],
  ["sendinblue.com brevo.com", "Brevo", "marketing email"],
  ["zendesk.com", "Zendesk", "customer support"],
  ["salesforce.com exacttarget.com", "Salesforce", "customer records and marketing"],
  ["pardot.com", "Salesforce Pardot", "marketing email"],
  ["hubspotemail.net hubspot.com", "HubSpot", "marketing"],
  ["mktomail.com", "Adobe Marketo", "marketing email"],
  ["createsend.com", "Campaign Monitor", "marketing email"],
  ["klaviyomail.com", "Klaviyo", "marketing email"],
  ["freshdesk.com freshemail.io", "Freshdesk", "customer support"],
  ["helpscoutemail.com", "Help Scout", "customer support"],
  ["intercom.io", "Intercom", "customer support chat"],
  ["atlassian.net", "Atlassian", "Jira and Confluence"],
  ["shopify.com", "Shopify", "online shop"],
  ["stspg-customer.com", "Statuspage", "status page"],
  ["knowbe4.com", "KnowBe4", "security training"],
  ["bamboohr.com", "BambooHR", "staff records"],
  ["workday.com", "Workday", "staff records"],
  ["servicenow.com", "ServiceNow", "IT support"],
  ["oracleemaildelivery.com", "Oracle Cloud", "sends email"],
  ["mailerlite.com mlsend.com", "MailerLite", "marketing email"],
  ["activecampaign.com emsd1.com", "ActiveCampaign", "marketing email"],
  ["constantcontact.com", "Constant Contact", "marketing email"],
  ["docusign.net", "DocuSign", "electronic signing"],
  ["firebasemail.com", "Firebase", "app hosting"],
  ["cust-spf.exacttarget.com", "Salesforce Marketing Cloud", "marketing email"]
].flatMap(([d, ...r]) => d.split(" ").map((x) => [x, ...r]));
var NSS = [[/\.ns\.cloudflare\.com$/, "Cloudflare"], [/\.awsdns-\d+\./, "Amazon Route 53"], [/\.googledomains\.com$/, "Google Cloud DNS"], [/\.azure-dns\./, "Azure DNS"], [/\.akam\.net$|\.akamaiedge\.net$/, "Akamai"], [/\.nsone\.net$/, "NS1"], [/\.(dynect\.net|dyn\.com)$/, "Oracle Dyn"], [/\.ultradns\./, "UltraDNS"], [/\.domaincontrol\.com$/, "GoDaddy"], [/\.registrar-servers\.com$/, "Namecheap"], [/\.digitalocean\.com$/, "DigitalOcean"], [/\.gandi\.net$/, "Gandi"], [/\.dnsimple(-edge)?\.(com|net|org|io)$/, "DNSimple"], [/\.dnsmadeeasy\.com$/, "DNS Made Easy"], [/\.(ovh\.net|anycast\.me)$/, "OVHcloud"], [/\.hetzner\.(com|de)$/, "Hetzner"], [/\.ui-dns\./, "IONOS"], [/\.wixdns\.net$/, "Wix"], [/\.squarespacedns\.com$/, "Squarespace"], [/\.wordpress\.com$/, "WordPress.com"], [/\.vercel-dns\.com$/, "Vercel"], [/\.linode\.com$/, "Akamai Cloud (Linode)"], [/\.name-services\.com$/, "Enom"], [/\.worldnic\.com$/, "Network Solutions"], [/\.dnspod\.net$/, "DNSPod"], [/\.(hichina|alidns)\.com$/, "Alibaba Cloud DNS"], [/\.cscdns\.net$/, "CSC"], [/\.markmonitor\.(com|zone)$/, "MarkMonitor"], [/\.he\.net$/, "Hurricane Electric"], [/\.bunny\.net$/, "bunny.net"], [/\.porkbun\.com$/, "Porkbun"], [/\.dreamhost\.com$/, "DreamHost"], [/\.bluehost\.com$/, "Bluehost"], [/\.hostgator\.com$/, "HostGator"], [/\.siteground\.net$/, "SiteGround"], [/\.dns-parking\.com$/, "Hostinger"], [/\.yandexcloud\.net$|\.yandex\.net$/, "Yandex"]];
var HOSTED = [
  ["github.io", "GitHub Pages"],
  ["gitlab.io", "GitLab Pages"],
  ["herokuapp.com herokudns.com herokussl.com", "Heroku"],
  ["netlify.app netlify.com netlifyglobalcdn.com", "Netlify"],
  ["vercel.app vercel-dns.com now.sh", "Vercel"],
  ["pages.dev", "Cloudflare Pages"],
  ["cdn.cloudflare.net", "Cloudflare"],
  ["cloudfront.net", "Amazon CloudFront"],
  ["elasticbeanstalk.com", "AWS Elastic Beanstalk"],
  ["elb.amazonaws.com", "AWS load balancer"],
  ["awsglobalaccelerator.com", "AWS Global Accelerator"],
  ["execute-api", "AWS API Gateway"],
  ["acm-validations.aws", "AWS certificate check"],
  ["azurewebsites.net", "Azure App Service"],
  ["trafficmanager.net", "Azure Traffic Manager"],
  ["azureedge.net azurefd.net", "Azure content delivery"],
  ["cloudapp.net cloudapp.azure.com", "Azure virtual machine"],
  ["blob.core.windows.net web.core.windows.net", "Azure Storage"],
  ["azure-api.net", "Azure API Management"],
  ["azurecontainer.io", "Azure Containers"],
  ["azurestaticapps.net", "Azure Static Web Apps"],
  ["redis.cache.windows.net servicebus.windows.net database.windows.net search.windows.net", "Azure"],
  ["ghs.googlehosted.com ghs.google.com", "Google Sites or Workspace"],
  ["run.app appspot.com", "Google Cloud"],
  ["web.app firebaseapp.com", "Firebase"],
  ["domainverify.googlehosted.com", "Google domain check"],
  ["edgekey.net edgesuite.net akamaiedge.net akamai.net akamaized.net", "Akamai"],
  ["fastly.net fastlylb.net", "Fastly"],
  ["b-cdn.net", "bunny.net"],
  ["kxcdn.com", "KeyCDN"],
  ["incapdns.net", "Imperva"],
  ["sucuri.net", "Sucuri"],
  ["myshopify.com shopify.com", "Shopify"],
  ["squarespace.com", "Squarespace"],
  ["wixdns.net wixsite.com", "Wix"],
  ["wordpress.com wpvip.com", "WordPress.com"],
  ["wpengine.com wpenginepowered.com", "WP Engine"],
  ["pantheonsite.io", "Pantheon"],
  ["webflow.com webflow.io", "Webflow"],
  ["ghost.io", "Ghost"],
  ["tumblr.com", "Tumblr"],
  ["strikinglydns.com", "Strikingly"],
  ["surge.sh", "Surge"],
  ["readthedocs.io", "Read the Docs"],
  ["readme.io readmessl.com", "ReadMe"],
  ["gitbook.io gitbook.com", "GitBook"],
  ["fly.dev", "Fly.io"],
  ["onrender.com", "Render"],
  ["railway.app", "Railway"],
  ["ondigitalocean.app", "DigitalOcean Apps"],
  ["ngrok.io ngrok.app ngrok-cname.com", "ngrok"],
  ["bitbucket.io", "Bitbucket"],
  ["zendesk.com", "Zendesk"],
  ["freshdesk.com", "Freshdesk"],
  ["helpscoutdocs.com", "Help Scout"],
  ["helpjuice.com", "Helpjuice"],
  ["intercom.help", "Intercom"],
  ["uservoice.com", "UserVoice"],
  ["statuspage.io stspg-customer.com", "Statuspage"],
  ["uptimerobot.com", "UptimeRobot"],
  ["trydiscourse.com discourse.group", "Discourse"],
  ["youtrack.cloud", "JetBrains YouTrack"],
  ["atlassian.net", "Atlassian"],
  ["hubspot.net hubspot.com hs-sites.com", "HubSpot"],
  ["mktoweb.com", "Adobe Marketo"],
  ["unbouncepages.com", "Unbounce"],
  ["instapage.com pageserve.co", "Instapage"],
  ["sendgrid.net", "SendGrid"],
  ["mcsv.net mcdlv.net mailchimpapp.net", "Mailchimp"],
  ["createsend.com", "Campaign Monitor"],
  ["exacttarget.com", "Salesforce Marketing Cloud"],
  ["force.com salesforce.com", "Salesforce"],
  ["outlook.com office.com", "Microsoft 365"],
  ["lync.com", "Skype for Business"],
  ["microsoftonline-p.net windows.net manage.microsoft.com", "Microsoft"],
  ["sharepoint.com", "SharePoint"],
  ["okta.com oktapreview.com", "Okta"],
  ["auth0.com", "Auth0"],
  ["onelogin.com", "OneLogin"],
  ["workday.com myworkday.com", "Workday"],
  ["greenhouse.io", "Greenhouse"],
  ["lever.co", "Lever"]
].flatMap(([d, n]) => d.split(" ").map((x) => [x, n]));
var ends = (h, d) => h === d || h.endsWith("." + d);
function hosted(t) {
  if (/(^|[.-])s3([.-][a-z0-9.-]+)?\.amazonaws\.com$/.test(t)) return "Amazon S3";
  if (/\.execute-api\./.test(t)) return "AWS API Gateway";
  let best = null;
  for (const x of HOSTED) if (ends(t, x[0]) && (!best || x[0].length > best[0].length)) best = x;
  return best?.[1] || null;
}
var byMail = (h) => {
  let best = null;
  for (const x of MAIL) if (ends(h, x[0]) && (!best || x[0].length > best[0].length)) best = x;
  return best;
};
var txt = (d) => {
  const m = [...d.matchAll(/"((?:[^"\\]|\\.)*)"/g)];
  return d.startsWith('"') && m.length ? m.map((x) => x[1].replace(/\\(\d{3})/g, (_, n) => String.fromCharCode(+n)).replace(/\\(.)/g, "$1")).join("") : d;
};
function services({ txts, mx, ns }) {
  const S = /* @__PURE__ */ new Map(), put2 = (name, what, from) => {
    const s = S.get(name) || { name, what, from: [] };
    if (!s.from.includes(from)) s.from.push(from);
    S.set(name, s);
  };
  for (const t of txts) {
    const k = TXT.find((x) => x[0].test(t));
    if (k) {
      put2(k[1], k[2], "verification code");
      continue;
    }
    const g = t.match(/^_?([a-z0-9][a-z0-9.-]{1,40}?)[-_](?:site|domain|domain-ownership)?[-_]?(?:verification|validation|verify)(?:-code)?[=:]/i);
    if (g) put2(g[1].toLowerCase(), "not in our list, name taken from the record", "verification code");
    if (/^v=spf1(\s|$)/i.test(t)) for (const m of t.matchAll(/(?:^|\s)[+?~-]?(?:include:|redirect=)([^\s]+)/gi)) {
      const h = bare(m[1]), s = byMail(h);
      if (s) put2(s[1], s[2], "allowed to send email");
    }
  }
  for (const h of mx) {
    const s = byMail(h);
    if (s) put2(s[1], s[2], "receives email");
  }
  for (const h of ns) {
    const s = NSS.find((x) => x[0].test(h));
    if (s) put2(s[1], "runs the domain's DNS", "nameserver");
  }
  return [...S.values()];
}
var SRV = { "_sipfederationtls._tcp": "Skype for Business or Teams federation", "_sip._tls": "internet calls", "_autodiscover._tcp": "automatic email setup", "_imaps._tcp": "reading email", "_submission._tcp": "sending email", "_caldavs._tcp": "calendars", "_carddavs._tcp": "contacts", "_xmpp-server._tcp": "XMPP chat", "_matrix-fed._tcp": "Matrix chat", "_minecraft._tcp": "Minecraft server" };
function caa(d) {
  const m = d.match(/^\\#\s+\d+\s+([0-9a-f\s]+)$/i);
  if (!m) return d;
  const b = m[1].replace(/\s/g, "").match(/../g).map((x) => parseInt(x, 16)), n = b[1], s = (a) => String.fromCharCode(...a);
  return `${b[0]} ${s(b.slice(2, 2 + n))} "${s(b.slice(2 + n))}"`;
}
async function records(H) {
  const B2 = budget(), R2 = {}, missed = [], get2 = async (k, name, type, o) => {
    try {
      R2[k] = await B2.ask(name, type, o);
    } catch (e) {
      R2[k] = null;
      if (!(e instanceof Fail)) throw e;
      missed.push({ what: k, why: e.message });
    }
  };
  const rnd = "tp" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => (b % 36).toString(36)).join("") + "x";
  const core = ["A", "NS", "MX", "SOA", "TXT", "AAAA", "CAA", "DS", "DNSKEY"];
  const jobs = [...core.map((t) => [t, H, t, { spare: 6, dnssec: t === "SOA" }]), ["wildcard", rnd + "." + H, "A", { spare: 12 }], ["DMARC", "_dmarc." + H, "TXT", { spare: 12 }], ["MTA-STS", "_mta-sts." + H, "TXT", { spare: 12 }], ["TLS-RPT", "_smtp._tls." + H, "TXT", { spare: 12 }], ...Object.keys(SRV).map((s2) => [s2, s2 + "." + H, "SRV", { spare: 12 }])];
  B2.plan(jobs.length);
  await pool(jobs, (j) => get2(...j));
  const got = core.filter((t) => R2[t]);
  if (!got.length) throw new Fail("The public DNS resolvers did not answer. Try again in a minute.");
  if (got.every((t) => R2[t].status === 3)) throw new Fail(`The name ${H} does not exist in the DNS. Check the spelling.`, 404);
  if (got.every((t) => R2[t].status === 2)) throw new Fail(`The nameservers for ${H} are failing, so its records cannot be read right now.`, 502);
  for (const t of got) if (R2[t].status === 2) missed.push({ what: t, why: "was refused by the domain's own nameservers" });
  const recs = [], push = (type, name, value, ttl, x = {}) => recs.push({ type, name, value: String(value).slice(0, 2500), ttl, ...x }), of = (t) => R2[t]?.of(t) || [];
  R2.A?.all.filter((a) => a.type === RR.CNAME).forEach((a) => push("CNAME", a.name, bare(a.data), a.ttl));
  for (const t of ["A", "AAAA"]) of(t).forEach((a) => push(t, a.name, a.data, a.ttl));
  const mx = of("MX").map((a) => {
    const [p, h] = a.data.trim().split(/\s+/);
    push("MX", H, h === "." ? "." : bare(h), a.ttl, { pref: +p });
    return { pref: +p, host: bare(h) };
  }).filter((m) => m.host).sort((a, b) => a.pref - b.pref);
  const noMail = of("MX").some((a) => /\s\.$/.test(a.data));
  const ns = uniq(of("NS").map((a) => {
    push("NS", H, bare(a.data), a.ttl);
    return bare(a.data);
  }));
  const txts = of("TXT").map((a) => {
    const v = txt(a.data);
    push("TXT", H, v, a.ttl);
    return v;
  });
  const extra = {};
  for (const [k, n, re] of [["DMARC", "_dmarc.", /^v=dmarc1/i], ["MTA-STS", "_mta-sts.", /^v=stsv1/i], ["TLS-RPT", "_smtp._tls.", /^v=tlsrptv1/i]]) {
    const a = (R2[k]?.of("TXT") || []).map((a2) => [txt(a2.data), a2.ttl]).find((x) => re.test(x[0]));
    if (a) push("TXT", n + H, a[0], a[1]);
    extra[k] = R2[k] ? a?.[0] || "" : null;
  }
  const s = of("SOA")[0];
  let soa = null;
  if (s) {
    const p = s.data.split(/\s+/);
    push("SOA", H, s.data, s.ttl);
    soa = { primary: bare(p[0]), serial: p[2] || "" };
  }
  of("CAA").forEach((a) => push("CAA", H, caa(a.data), a.ttl));
  for (const [k, why] of Object.entries(SRV)) (R2[k]?.of("SRV") || []).forEach((a) => {
    const [p, w2, port, ...h] = a.data.trim().split(/\s+/), t = bare(h.join(""));
    push("SRV", k + "." + H, t ? `${t} port ${port}` : "Not offered", a.ttl, { note: why });
  });
  of("DS").forEach((a) => push("DS", H, a.data, a.ttl));
  of("DNSKEY").forEach((a) => push("DNSKEY", H, a.data, a.ttl));
  const dnssec = !R2.DS || !R2.DNSKEY || !R2.SOA ? "unknown" : of("DS").length ? R2.SOA.ad ? "on" : "unconfirmed" : of("DNSKEY").length ? "half" : R2.SOA.ad && !of("SOA").length ? "parent" : "off";
  const near2 = uniq([...ns.slice(0, 5), ...mx.slice(0, 5).map((m) => m.host)]), addr = {};
  B2.plan(near2.length);
  await pool(near2, async (h) => {
    try {
      const r = await B2.ask(h, "A");
      addr[h] = ips(r);
    } catch {
      addr[h] = null;
    }
  });
  if (near2.some((h) => !addr[h])) missed.push({ what: "servers", why: "did not all answer" });
  const w = R2.wildcard, wi = w ? ips(w) : [], wa = w?.alias || [];
  const own3 = [...ips(R2.A || { of: () => [] }), ...of("AAAA").map((a) => a.data.toLowerCase())], all = [...own3, ...Object.values(addr).flatMap((x) => x || []), ...wi];
  const { data, missed: m2 } = await settle({ owners: () => all.length ? owners(B2, all) : {} });
  missed.push(...m2);
  const list = (l) => l.map((h) => ({ host: h, ips: addr[h] ?? null }));
  return { body: {
    host: H,
    root: rootOf(H),
    records: recs,
    dnssec,
    soa,
    noMail,
    policy: extra,
    dns: got.every((t) => R2[t].status === 0),
    alias: R2.A?.alias || [],
    ips: R2.A && R2.AAAA ? own3 : own3.length ? own3 : null,
    ns: list(ns),
    mx: mx.map((m) => ({ ...m, ips: addr[m.host] ?? null })),
    wildcard: w && w.status !== 2 ? { state: wi.length || wa.length ? "yes" : "no", ips: wi, alias: wa } : { state: "unknown", ips: [], alias: [] },
    services: services({ txts, mx: mx.map((m) => m.host), ns }),
    net: data.owners || {},
    batch: BATCH,
    missed
  }, ttl: missed.length ? 60 : 300 };
}
async function pull(B2, u, { ms, cap, ok404, ttl = 21600 }) {
  B2.take();
  let r;
  try {
    r = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 (compatible; Tracepoint/1.0)", accept: "*/*" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": ttl, "400-599": 0 } }, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    throw new Fail(e?.name === "TimeoutError" ? "took too long to answer" : "did not answer");
  }
  if (!r.ok) r.body?.cancel().catch(() => {
  });
  if (r.status === 404 && ok404) return { text: "", cut: false };
  if (r.status === 429) throw new Fail("limit reached, try again later", 429);
  if (!r.ok) throw Object.assign(new Fail(r.status >= 500 ? "is overloaded or down right now" : "answered with an error (" + r.status + ")"), { busy: r.status >= 500 });
  if (!r.body) return { text: "", cut: false };
  const rd = r.body.getReader(), parts2 = [];
  let n = 0, cut3 = false;
  try {
    for (; ; ) {
      const { done, value } = await rd.read();
      if (done) break;
      n += value.length;
      parts2.push(value);
      if (n >= cap) {
        cut3 = true;
        rd.cancel().catch(() => {
        });
        break;
      }
    }
  } catch (e) {
    if (!n) throw new Fail(e?.name === "TimeoutError" ? "took too long to answer" : "stopped answering");
    cut3 = true;
  }
  return { text: await utf8(parts2), cut: cut3, link: r.headers.get("link") || "" };
}
var HC = new Uint8Array(128);
for (const c of "abcdefghijklmnopqrstuvwxyz0123456789_-.*") HC[c.charCodeAt(0)] = 1;
var hc = (c) => c < 128 && HC[c] === 1;
var okLabels = (n) => {
  if (n.length > 253) return false;
  let l = 0;
  for (let i = 0; i < n.length; i++) {
    const c = n.charCodeAt(i);
    if (c === 46) {
      if (!l || l > 63 || n.charCodeAt(i - 1) === 45) return false;
      l = 0;
    } else {
      if (c === 42 || c === 45 && !l) return false;
      l++;
    }
  }
  return true;
};
function under(text, H, add) {
  text = text.toLowerCase();
  const dot = "." + H, seen = /* @__PURE__ */ new Set();
  let c = 0;
  for (let i = text.indexOf(dot); i >= 0; i = text.indexOf(dot, i + dot.length)) {
    const e = i + dot.length;
    let z = text.charCodeAt(e);
    if (z === 46) z = text.charCodeAt(e + 1);
    if (hc(z)) continue;
    let a = i;
    const min = Math.max(0, i - 254);
    while (a > min && hc(text.charCodeAt(a - 1))) a--;
    if (text.charCodeAt(a - 1) === 92) a++;
    while (a < i && (text.charCodeAt(a) === 42 || text.charCodeAt(a) === 46 || text.charCodeAt(a) === 45)) a++;
    if (a >= i) continue;
    const n = text.slice(a, e);
    if (seen.has(n)) continue;
    seen.add(n);
    if (okLabels(n)) {
      add(n);
      if (++c >= KEEP) return true;
    }
  }
  return false;
}
var FAST = {
  /* free, no account: 10 whole-domain questions an hour from one address. Lists certificates that are still valid, oldest first, 100 at a time. */
  async certspotter(B2, H, add) {
    const t0 = Date.now();
    let after = "";
    for (let i = 0; i < 2; i++) {
      const ms = i ? 14e3 - (Date.now() - t0) : 11e3;
      if (ms < 3e3) return true;
      let p;
      try {
        p = await pull(B2, `https://api.certspotter.com/v1/issuances?domain=${H}&include_subdomains=true&expand=dns_names${after}`, { ms, cap: 9e5 });
        if (!/^\s*\[/.test(p.text)) throw new Fail("sent an unreadable answer");
      } catch (e) {
        if (!i) throw e;
        return true;
      }
      if (under(p.text, H, add) || p.cut) return true;
      const m = p.link.match(/after=(\d+)/);
      if (!m || !/results="true"/.test(p.link)) return false;
      after = "&after=" + m[1];
    }
    return true;
  },
  /* free, no account: 50 a day from one address, 500 lines. Errors come back as ordinary answers. */
  async hackertarget(B2, H, add) {
    const { text } = await pull(B2, "https://api.hackertarget.com/hostsearch/?q=" + H, { ms: 11e3, cap: 2e5, ttl: 300 });
    const first2 = text.split("\n", 1)[0];
    if (!first2.includes(",") && /count exceeded|limit/i.test(first2)) throw new Fail("limit reached, try again later", 429);
    if (!first2.includes(",") && /^error/i.test(first2) && !/no records|invalid host/i.test(first2)) throw new Fail("answered with an error");
    const l = text.split("\n");
    return under(text, H, add) || l.length >= 500;
  },
  async anubis(B2, H, add) {
    const { text, cut: cut3 } = await pull(B2, "https://anubisdb.com/anubis/subdomains/" + H, { ms: 11e3, cap: 9e5, ok404: true });
    if (text && !/^\s*\[/.test(text)) throw new Fail("sent an unreadable answer");
    return under(text, H, add) || cut3;
  },
  /* free, no account: 250 at once, then one every two seconds. A download costs three. */
  async thc(B2, H, add) {
    const root = rootOf(H), { text, cut: cut3 } = await pull(B2, `https://ip.thc.org/api/v1/subdomains/download?domain=${root}&limit=5000&hide_header=true`, { ms: 14e3, cap: 9e5, ok404: true });
    if (/^\s*<(!doctype|html)/i.test(text)) throw new Fail("sent an unreadable answer");
    return under(text, H, add) || cut3 || text.split("\n").length >= 5e3;
  }
};
var SLOW = {
  /* no published limit; often answers "502" at once or after a minute, so a quick failure gets another try */
  async crtsh(B2, H, add) {
    const t0 = Date.now();
    for (let i = 0; ; i++) {
      const left = 21e3 - (Date.now() - t0);
      try {
        const { text, cut: cut3 } = await pull(B2, `https://crt.sh/?q=%25.${H}&output=json&deduplicate=Y`, { ms: left, cap: 1e6 });
        if (text && !/^\s*\[/.test(text)) throw new Fail("sent an unreadable answer");
        return under(text, H, add) || cut3;
      } catch (e) {
        if (!e.busy || i >= 2 || Date.now() - t0 > 13e3) throw e;
        await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
      }
    }
  },
  /* The index is sorted by reversed host name. Collapsing on its first characters skips past thousands of pages of one host. */
  async wayback(B2, H, add) {
    const n = [...H].length + 17, { text, cut: cut3 } = await pull(B2, `https://web.archive.org/cdx/search/cdx?url=${H}&matchType=domain&fl=original&collapse=urlkey:${n}&limit=15000`, { ms: 22e3, cap: 12e5 });
    if (/^\s*<(!doctype|html)/i.test(text)) throw new Fail("sent an unreadable answer");
    let rows = 0, last = "";
    const own3 = /* @__PURE__ */ new Set();
    for (let i = 0; i < text.length; ) {
      let e = text.indexOf("\n", i);
      if (e < 0) e = text.length;
      rows++;
      const a = text.indexOf("://", i) + 3;
      if (a > 2 && a < e) {
        let z = a;
        for (; z < e; z++) {
          const c = text.charCodeAt(z);
          if (c === 47 || c === 63 || c === 35) break;
        }
        const h = text.slice(a, z);
        if (h !== last) {
          last = h;
          own3.add(h.slice(h.lastIndexOf("@") + 1).split(":")[0]);
        }
      }
      i = e + 1;
    }
    return under([...own3].join(" "), H, add) || cut3 || rows >= 15e3;
  }
};
async function find(H, which) {
  const B2 = budget(), src2 = which === "slow" ? SLOW : FAST, keys = Object.keys(src2), seen = /* @__PURE__ */ new Map(), jobs = {}, partial = [];
  keys.forEach((k, i) => jobs[k] = async () => {
    let c = 0;
    if (await src2[k](B2, H, (n) => {
      const m = seen.get(n) || 0;
      if (!(m >> i & 1)) {
        c++;
        seen.set(n, m | 1 << i);
      }
    })) partial.push(k);
    return c;
  });
  const { data, missed } = await settle(jobs), bits = (m) => {
    let c = 0;
    for (; m; m &= m - 1) c++;
    return c;
  };
  let all = [...seen];
  const total = all.length;
  if (total > KEEP) {
    const g = [];
    for (const x of all) {
      let d = 0;
      for (let i = x[0].indexOf("."); i >= 0; i = x[0].indexOf(".", i + 1)) d++;
      const k = (4 - bits(x[1])) * 20 + Math.min(19, d);
      (g[k] ||= []).push(x);
    }
    all = g.flat().slice(0, KEEP);
  }
  return { body: { host: H, sources: keys.map((k) => ({ id: k, count: data[k], partial: partial.includes(k) })), total, names: all, missed }, ttl: missed.length ? 0 : 3600 };
}
async function resolve(H, list) {
  if (list.length > BATCH) throw new Fail(`Ask for at most ${BATCH} names at a time`, 400);
  for (const n of list) if (!isHost(n) || n !== H && !n.endsWith("." + H)) throw new Fail("Every name must belong to " + H, 400);
  const B2 = budget(), out = list.map((name) => ({ name, state: "unknown", ips: [], alias: [] }));
  const read3 = (o, r) => {
    o.alias = r.alias;
    o.ips = ips(r);
    o.state = o.ips.length ? "live" : r.status === 3 ? r.alias.length ? "dangling" : "gone" : r.status === 0 ? "empty" : "unknown";
  };
  B2.plan(out.length);
  await pool(out, async (o) => {
    try {
      read3(o, await B2.ask(o.name, "A"));
    } catch (e) {
      if (!(e instanceof Fail)) throw e;
    }
  });
  await pool(out.filter((o) => o.state === "empty"), async (o) => {
    try {
      if (B2.left() <= 2) throw new Fail("full");
      const r = await B2.ask(o.name, "AAAA");
      if (r.status === 0 && ips(r).length) read3(o, r);
    } catch {
      o.v6 = false;
    }
  });
  for (const o of out) {
    const t = o.alias.at(-1);
    if (t) {
      const s = o.alias.map(hosted).filter(Boolean).at(-1);
      if (s) o.service = s;
      if (o.state === "dangling" && !ends(t, rootOf(H))) o.check = true;
    }
  }
  const all = out.flatMap((o) => o.ips), { data, missed } = await settle({ owners: () => all.length ? owners(B2, all) : {} });
  const lost2 = out.filter((o) => o.state === "unknown").length;
  return { body: { host: H, hosts: out, net: data.owners || {}, missed }, ttl: lost2 || missed.length ? 0 : 300 };
}
var nib = (ip) => {
  const [a, b = ""] = ip.split("::"), l = a.split(":").filter(Boolean), r = b.split(":").filter(Boolean);
  return [...l, ...ip.includes("::") ? Array(Math.max(0, 8 - l.length - r.length)).fill("0") : [], ...r].map((x) => x.padStart(4, "0")).join("").slice(0, 12);
};
var cymru = (ip) => ip.includes(":") ? [...nib(ip)].reverse().join(".") + ".origin6.asn.cymru.com" : ip.split(".").reverse().join(".") + ".origin.asn.cymru.com";
async function who(list) {
  if (list.length > 18) throw new Fail("Ask about at most 18 addresses at a time", 400);
  if (!list.every((i) => isV4(i) || isV6(i))) throw new Fail("Those are not addresses", 400);
  list = list.filter((i) => !isPrivate(i));
  if (!list.length) return { body: { net: {}, missed: [] }, ttl: 300 };
  const B2 = budget(), net = {}, names = /* @__PURE__ */ new Map();
  let lost2 = 0;
  B2.plan(list.length * 2);
  await pool(list, async (ip) => {
    try {
      const r = await B2.ask(cymru(ip), "TXT"), a = r.of("TXT").map((x) => txt(x.data).split("|").map((s) => s.trim())).filter((x) => /^\d/.test(x[0])).sort((x, y) => y[1].split("/")[1] - x[1].split("/")[1])[0];
      if (a) {
        const asn = +a[0].split(" ")[0];
        net[ip] = { asn, org: null, cc: /^[A-Z]{2}$/.test(a[2]) ? a[2] : null, range: a[1] };
        names.set(asn, "");
      }
    } catch {
      lost2++;
    }
  });
  await pool([...names.keys()], async (n) => {
    try {
      const r = await B2.ask(`AS${n}.asn.cymru.com`, "TXT"), a = r.of("TXT")[0];
      if (a) names.set(n, owner(txt(a.data)));
    } catch {
      lost2++;
    }
  });
  for (const v of Object.values(net)) v.org = names.get(v.asn) || null;
  return { body: { net, missed: lost2 ? [{ what: "owners", why: "did not all answer" }] : [] }, ttl: lost2 ? 0 : 3600 };
}
async function dnsmap(P, env) {
  const H = hostOf(P.get("host")).replace(/^www\.(?=.+\..+)/, "");
  if (P.has("names")) {
    const l = uniq(P.get("names").slice(0, 12e3).split(",").map(bare).filter(Boolean));
    if (!l.length) throw new Fail("No names to check", 400);
    return resolve(H, l);
  }
  if (P.has("ips")) return who(uniq(P.get("ips").slice(0, 900).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)));
  const f = P.get("find");
  if (f !== null) {
    if (f !== "fast" && f !== "slow") throw new Fail("Unknown search", 400);
    return find(H, f);
  }
  return records(H);
}

// server/tech-signatures.js
var CATS = {
  cms: ["Content management", "the system used to write and publish pages"],
  shop: ["Online shop", "runs the store, cart and checkout"],
  builder: ["Website builder", "a hosted service for making sites without code"],
  community: ["Forum or community", ""],
  docs: ["Documentation and learning", ""],
  framework: ["Web framework", "the foundation the site is programmed on"],
  static: ["Site generator", "turns written files into ready-made pages"],
  host: ["Hosting", "where the site runs"],
  cdn: ["Delivery network", "keeps copies of files close to visitors"],
  server: ["Web server", "the programs that answer page requests"],
  lang: ["Programming language", ""],
  db: ["Database", ""],
  plugin: ["Plug-ins and themes", "add-ons to the main system"],
  jslib: ["JavaScript libraries", "ready-made code used in the page"],
  ui: ["Design kit", "ready-made layout and buttons"],
  build: ["Build tool", "packages the code before it goes live"],
  font: ["Fonts and icons", ""],
  analytics: ["Visitor statistics", "counts and studies visits"],
  tag: ["Tag manager", "loads other tools onto the page"],
  ab: ["Testing and personalisation", "shows different versions to different visitors"],
  ads: ["Advertising", "shows adverts or measures how they perform"],
  affiliate: ["Affiliates and referrals", "pays others for sending customers"],
  consent: ["Cookie consent", ""],
  marketing: ["Marketing and customer records", ""],
  chat: ["Chat, support and guidance", ""],
  pay: ["Payments", ""],
  reviews: ["Reviews", ""],
  forms: ["Forms, surveys and job listings", ""],
  booking: ["Bookings and events", ""],
  video: ["Video and audio", ""],
  map: ["Maps", ""],
  search: ["Site search", ""],
  media: ["Images and embedded files", ""],
  social: ["Social and comments", ""],
  translate: ["Translation", ""],
  access: ["Accessibility tool", ""],
  auth: ["Sign-in", ""],
  security: ["Security and bot protection", ""],
  monitor: ["Error and speed monitoring", ""],
  backend: ["App backend", "stores data and handles requests for the page"],
  parking: ["Parked name", "registered, but not in real use"],
  mail: ["Email provider", "receives mail for this domain"],
  mailsec: ["Email protection", ""],
  mailsend: ["Email sending", "allowed to send mail for this domain"],
  dns: ["DNS provider", "tells the internet where the domain points"],
  verify: ["Linked accounts", "the owner proved control of the domain to these services"]
};
var BEHIND = ["mail", "mailsec", "mailsend", "dns", "verify"];
var SIGS = [];
var T = (name, cat, clues, implies = "") => {
  SIGS.push({ name, cat, ...clues, i: implies ? implies.split(", ") : [] });
};
var R = (name, cat, u, x = {}, i = "") => T(name, cat, { u, ...x }, i);
T("WordPress", "cms", { m: { generator: /^WordPress(?:\s+([\d.]+))?/i }, p: [/\/wp-includes\/(?:css\/dist\/block-library\/style(?:\.min)?\.css|js\/wp-(?:emoji-release|embed)\.min\.js)\?ver=(\d+\.\d+(?:\.\d+)?)$/, "/wp-content/", "/wp-includes/"], h: { "x-pingback": /xmlrpc\.php/, link: /api\.w\.org/ }, t: "~.wp-block-*,~#wp-block-library-css", c: "wordpress_test_cookie,wordpress_logged_in_*", f: { robots: /wp-admin\/admin-ajax\.php/, feed: /^https:\/\/wordpress\.org\/\?v=([\d.]+)/ } }, "PHP, MySQL or MariaDB");
T("MySQL or MariaDB", "db", {});
T("PostgreSQL", "db", {});
T("Drupal", "cms", { m: { generator: /^Drupal\s+(\d+(?:\.\d+)*)?/i }, h: { "x-generator": /^Drupal\s*(\d+(?:\.\d+)*)?/i, "x-drupal-cache": /./, "x-drupal-dynamic-cache": /./ }, t: "[data-drupal-selector],[data-drupal-link-system-path],[data-drupal-messages-fallback]", p: [/\/core\/misc\/drupal\.js\?v=(\d+\.\d+\.\d+)/, "/core/misc/drupal.js", "/sites/default/files/", "/misc/drupal.js"], j: ["Drupal.settings, {"], f: { robots: /\/core\/(?:CHANGELOG|INSTALL)|\/INSTALL\.pgsql\.txt/ } }, "PHP");
T("Joomla", "cms", { m: { generator: /^Joomla!?/i }, p: ["/media/jui/", "/media/system/js/core", "/media/vendor/joomla"], t: ".joomla-script-options", f: { robots: /Disallow: \/administrator\/[\s\S]{0,400}Disallow: \/(?:components|language)\// } }, "PHP");
T("TYPO3", "cms", { m: { generator: /^TYPO3(?: CMS)?\s*([\d.]+)?/i }, p: ["/typo3temp/", "/typo3conf/"], k: [/TYPO3 is a free open source Content Management Framework/] }, "PHP");
T("Ghost", "cms", { m: { generator: /^Ghost\s*([\d.]+)?/i }, p: ["/ghost/api/", "/public/cards.min.js"], t: "[data-ghost]", h: { "x-ghost-cache-status": /./ } }, "Node.js");
T("Craft CMS", "cms", { h: { "x-powered-by": /Craft CMS/ }, c: "CraftSessionId,CRAFT_CSRF_TOKEN" }, "PHP");
T("Adobe Experience Manager", "cms", { p: ["/etc.clientlibs/", "/etc/designs/", "/etc/clientlibs/"], t: ".aem-Grid,.aem-GridColumn,~.parsys" }, "Java");
T("Adobe Edge Delivery Services", "cms", { p: ["/scripts/aem.js", "/scripts/lib-franklin.js"] });
T("Sitecore", "cms", { c: "SC_ANALYTICS_GLOBAL_COOKIE,sc_expview", p: [[/\/-\/media\//]] }, "ASP.NET");
T("Umbraco", "cms", { h: { "x-umbraco-version": /([\d.]+)/ }, m: { generator: /umbraco/i }, c: "UMB_SESSION,UMB-XSRF-TOKEN", p: ["/umbraco/", "/App_Plugins/"] }, "ASP.NET");
T("Optimizely CMS (Episerver)", "cms", { m: { generator: /^EPiServer/i }, c: "EPi:*,.EPiForm_*,EPiStateMarker" }, "ASP.NET");
T("Kentico", "cms", { m: { generator: /^Kentico\s*([\d.]+)?/i }, c: "CMSPreferredCulture,CMSCsrfCookie,CMSPreferredUICulture", p: ["/CMSPages/GetResource.ashx"] }, "ASP.NET");
T("DotNetNuke (DNN)", "cms", { c: ".DOTNETNUKE,DotNetNukeAnonymous,dnn_IsMobile", p: ["/DesktopModules/", "/Portals/_default/"], m: { generator: /DotNetNuke/i }, t: "#__dnnVariable" }, "ASP.NET");
T("SharePoint", "cms", { h: { microsoftsharepointteamservices: /^([\d.]+)/, sprequestguid: /./ }, m: { generator: /Microsoft SharePoint/i }, p: ["/_layouts/15/", "/_layouts/1033/"] }, "ASP.NET");
T("Liferay", "cms", { h: { "liferay-portal": /(?:Portal|DXP)[^\d]*([\d.]+)?/ }, c: "LFR_SESSION_STATE_*", p: ["/o/frontend-js-web/"], j: ["Liferay.ThemeDisplay"] }, "Java");
T("Contao", "cms", { m: { generator: /^Contao/i }, p: ["/bundles/contaocore/"] }, "PHP");
T("Concrete CMS", "cms", { m: { generator: /^concrete(?:5| CMS)(?:\s*-\s*([\d.]+))?/i }, c: "CONCRETE5,CONCRETE", j: ["CCM_DISPATCHER_FILENAME"], t: ".ccm-page" }, "PHP");
T("MODX", "cms", { h: { "x-powered-by": /MODX/i }, m: { generator: /MODX/i } }, "PHP");
T("ExpressionEngine", "cms", { c: "exp_csrf_token,exp_last_visit,exp_tracker" }, "PHP");
T("SilverStripe", "cms", { m: { generator: /^SilverStripe(?:\s+CMS)?(?:\s*([\d.]+))?/i } }, "PHP");
T("Statamic", "cms", { h: { "x-powered-by": /Statamic/i } }, "Laravel");
T("October CMS", "cms", { c: "october_session", p: ["/modules/system/assets/js/framework"] }, "Laravel");
T("Winter CMS", "cms", { c: "winter_session" }, "Laravel");
T("Bolt CMS", "cms", { h: { "x-powered-by": /^Bolt$/ }, m: { generator: /^Bolt$/ } }, "PHP");
T("Textpattern", "cms", { m: { generator: /Textpattern/i } }, "PHP");
T("Plone", "cms", { m: { generator: /^Plone/i }, p: ["/++plone++", "/++resource++plone"] }, "Python");
T("Wagtail", "cms", { p: [[/\/images\/[^/]+\.(?:width|fill|max|original)[-.\dx]*[^/]*\.(?:jpe?g|png|webp|avif)$/]] }, "Django");
T("django CMS", "cms", { t: "#cms-top", p: ["/static/cms/"] }, "Django");
T("Bitrix", "cms", { h: { "x-powered-cms": /Bitrix/i }, c: "BITRIX_SM_*", p: ["/bitrix/js/", "/bitrix/templates/", "/bitrix/cache/"] }, "PHP");
T("Sitefinity", "cms", { m: { generator: /^Sitefinity\s*([\d.]+)?/i }, c: "sf-trckngckie,SF-TokenId" }, "ASP.NET");
T("Oracle WebCenter Sites", "cms", { p: ["/cs/Satellite", "/cs/ContentServer"] }, "Java");
T("HubSpot Content Hub", "cms", { h: { "x-hs-hub-id": /./, "x-powered-by": /^HubSpot$/ }, m: { generator: /^HubSpot$/i }, u: "hubspotusercontent-na1.net hubspotusercontent00.net hubspotusercontent10.net", p: ["/hs/hsstatic/", "/_hcms/", "/hs-fs/"], t: ".hs-content-id-*" });
R("Contentful", "cms", "images.ctfassets.net assets.ctfassets.net videos.ctfassets.net cdn.contentful.com", { a: 1 });
R("Sanity", "cms", "cdn.sanity.io", { a: 1 });
R("Prismic", "cms", "images.prismic.io static.cdn.prismic.io", { a: 1 });
R("Storyblok", "cms", "a.storyblok.com app.storyblok.com/f", { a: 1 });
R("DatoCMS", "cms", "www.datocms-assets.com", { a: 1 });
R("Builder.io", "cms", "cdn.builder.io", { t: "[builder-id],.builder-block" });
T("Strapi", "cms", { h: { "x-powered-by": /^Strapi/i } }, "Node.js");
R("Contentstack", "cms", "images.contentstack.io assets.contentstack.io", { a: 1 });
R("Hygraph", "cms", "media.graphassets.com media.graphcms.com", { a: 1 });
R("Kontent.ai", "cms", "assets-us-01.kc-usercontent.com assets-eu-01.kc-usercontent.com", { a: 1 });
T("Brightspot", "cms", { h: { "x-powered-by": /^Brightspot$/i }, m: { generator: /Brightspot/i }, p: ["/dims4/default/"] }, "Java");
T("Arc XP", "cms", { p: ["/pf/dist/engine/"], j: ["Fusion.arcSite"] }, "React");
T("Blogger", "cms", { m: { generator: /^blogger$/i }, u: "www.blogger.com/static resources.blogblog.com", o: "blogspot.com" });
T("Medium", "cms", { h: { "x-powered-by": /^Medium$/ }, u: "cdn-client.medium.com cdn-static-1.medium.com" });
T("Substack", "cms", { u: "substackcdn.com", h: { "x-sub": /./, "x-served-by": /^Substack$/i } });
T("Tumblr", "cms", { h: { "x-tumblr-user": /./ }, u: "assets.tumblr.com/assets static.tumblr.com", d: { ip: "66.6.44.4" } });
T("BLOX (TownNews)", "cms", { h: { "x-tncms": /([\d.]+)/ }, m: { generator: /BLOX/ }, u: "bloximages.chicago2.vip.townnews.com" });
T("Decap CMS", "cms", { l: "decap-cms netlify-cms" });
T("Movable Type", "cms", { m: { generator: /^Movable Type/i } }, "Perl");
T("Pimcore", "cms", { h: { "x-powered-by": /pimcore/i }, c: "_pc_vis" }, "PHP");
T("Neos CMS", "cms", { h: { "x-flow-powered": /Neos/i }, k: [/powered by Neos/i] }, "PHP");
T("Squiz Matrix", "cms", { m: { generator: /Squiz Matrix/i }, h: { "x-powered-by": /Squiz Matrix/i } }, "PHP");
T("Squarespace", "builder", { u: "assets.squarespace.com static1.squarespace.com images.squarespace-cdn.com definitions.sqspcdn.com", h: { server: /^Squarespace/i }, k: [/This is Squarespace\./], j: ["Static.SQUARESPACE_CONTEXT"], d: { cname: "ext-cust.squarespace.com ext-sq.squarespace.com", ip: "198.185.159.144 198.185.159.145 198.49.23.144 198.49.23.145" } });
T("Wix", "builder", { h: { "x-wix-request-id": /./, "x-wix-renderer-server": /./, server: /^Pepyaka/i }, m: { generator: /^Wix\.com Website Builder/i }, u: "static.parastorage.com static.wixstatic.com siteassets.parastorage.com", d: { cname: "wixdns.net", ip: "185.230.60.0/22" } });
T("Webflow", "builder", { m: { generator: /^Webflow$/i }, t: "[data-wf-page],[data-wf-site]", u: "website-files.com uploads-ssl.webflow.com", d: { cname: "proxy-ssl.webflow.com proxy.webflow.com cdn.webflow.com", ip: "75.2.70.75 99.83.190.102 198.202.211.1" } });
T("Weebly", "builder", { u: "cdn2.editmysite.com cdn1.editmysite.com", d: { ip: "199.34.228.0/24" }, j: ["_W.configDomain"] });
T("Square Online", "builder", { u: "cdn3.editmysite.com" }, "Square");
T("GoDaddy Website Builder", "builder", { h: { server: /^DPS\// }, m: { generator: /Go ?Daddy Website Builder\s*([\d.]+)?/i }, u: "img1.wsimg.com/isteam img1.wsimg.com/blobby", d: { ip: "76.223.105.230 13.248.243.5" } });
T("Framer", "builder", { h: { server: /^Framer\// }, m: { generator: /^Framer/i }, u: "framerusercontent.com events.framer.com", t: "[data-framer-hydrate-v2]", d: { cname: "sites.framer.app", ip: "31.43.160.6 31.43.161.6" } }, "React");
R("Duda", "builder", "cdn-website.com cdn.multiscreensite.com");
T("Carrd", "builder", { d: { cname: "carrd.co" }, o: "carrd.co" });
R("Strikingly", "builder", "static-assets.strikinglycdn.com custom-images.strikinglycdn.com");
T("Tilda", "builder", { m: { generator: /^Tilda/i }, u: "static.tildacdn.com static.tildacdn.net tilda.ws", t: "#allrecords,[data-tilda-project-id]" });
R("Jimdo", "builder", "assets.jimstatic.com u.jimcdn.com jimdo-storage.freetls.fastly.net jimdo-dolphin-static-assets-prod.freetls.fastly.net", { d: { cname: "jimdosite.com" } });
T("Webnode", "builder", { m: { generator: /^Webnode/i } });
R("Site123", "builder", "cdn-cms.f-static.net cdn-cms-s.f-static.net static.s123-cdn.com static.s123-cdn-static.com");
T("Google Sites", "builder", { u: "www.gstatic.com/_/atari", o: "sites.google.com" });
T("Bubble", "builder", { h: { "x-bubble-perf": /./, "x-bubble-capacity-used": /./ }, j: ["bubble_session_uid", "bubble_bundle_name"], u: "cdn.bubble.io" });
R("Softr", "builder", "assets.softr-files.com");
T("Unbounce", "builder", { u: "d9hhrg4mnvzow.cloudfront.net builder-assets.unbounce.com", h: { "x-unbounce-pageid": /./ }, c: "ubvs,ubvt,ubpv", d: { cname: "unbouncepages.com" } });
T("Leadpages", "builder", { u: "static.leadpages.net js.center.io", m: { "leadpages-served-by": /./ } });
T("Instapage", "builder", { u: "cdn.instapage.com g.instapage.com heatmap-events-collector.instapage.com", m: { generator: /instapage/i }, d: { cname: "secure.pageserve.co" } });
T("ClickFunnels", "builder", { u: "assets.clickfunnels.com app.clickfunnels.com/assets", m: { "cf:app_domain": /./ } });
R("HighLevel", "builder", "stcdn.leadconnectorhq.com assets.cdn.filesafe.space");
R("Kajabi", "builder", "kajabi-cdn.com", { c: "_kjb_session" });
R("Teachable", "builder", "teachablecdn.com");
R("Thinkific", "builder", "cdn.thinkific.com assets.thinkific.com", { c: "_thinkific_session" });
R("Podia", "builder", "assets.podia.com cdn.podia.com");
R("Durable", "builder", "cdn.durable.co");
R("Super", "builder", "assets.super.so", { t: ".super-root" }, "Notion");
T("Notion", "docs", { u: "www.notion.so/image img.notionusercontent.com", t: "#notion-app,.notion-html", o: "notion.site" });
R("Readymag", "builder", "c-p.rmcdn1.net i-p.rmcdn1.net", { m: { generator: /Readymag/i } });
R("Cargo", "builder", "freight.cargo.site type.cargo.site static.cargo.site");
R("Format", "builder", "format.creatorcdn.com");
R("Pixieset", "builder", "images-pw.pixieset.com");
T("SmugMug", "builder", { h: { "smug-cdn": /./, "x-smugmug-hiring": /./ } });
T("Hostinger Website Builder (Zyro)", "builder", { u: "assets.zyrosite.com cdn.zyrosite.com", m: { generator: /^(?:Zyro|Hostinger Website Builder)/i } });
T("Mobirise", "builder", { m: { generator: /^Mobirise\s*v?([\d.]+)?/i } });
T("Odoo", "builder", { m: { generator: /^Odoo$/i }, t: "[data-oe-model]" }, "Python, PostgreSQL");
T("Lovable", "builder", { u: "cdn.gpteng.co", o: "lovable.app" });
R("Linktree", "builder", "assets.production.linktr.ee");
T("Shopify", "shop", { u: "cdn.shopify.com/s/files cdn.shopifycdn.net", h: { "x-shopid": /./, "x-shopify-stage": /./, "x-shardid": /./, "powered-by": /^Shopify$/ }, c: "_shopify_y,_shopify_s,_shopify_essential", p: ["/cdn/shop/", "/cdn/shopifycloud/"], t: ".shopify-section,#shopify-features,#shopify-digital-wallet", j: ["Shopify.theme =", "Shopify.shop ="], d: { cname: "shops.myshopify.com", ip: "23.227.38.0/24" }, f: { robots: /we use Shopify as our ecommerce platform/i } }, "Liquid");
T("Liquid", "lang", {});
T("Shopify Hydrogen", "framework", { h: { "powered-by": /Shopify,? Hydrogen/i } }, "Shopify, React");
T("WooCommerce", "shop", { m: { generator: /^WooCommerce\s*([\d.]+)?/i }, p: ["/plugins/woocommerce/"], t: ".woocommerce-page,.woocommerce-no-js,.woocommerce-js,#woocommerce-general-css", c: "woocommerce_cart_hash,woocommerce_items_in_cart,wp_woocommerce_session_*", j: ["woocommerce_params"], f: { wp: "wc/v3 wc/store" } }, "WordPress");
T("Adobe Commerce (Magento)", "shop", { h: { "x-magento-cache-debug": /./, "x-magento-tags": /./, "x-magento-vary": /./ }, c: "mage-cache-sessid,mage-messages,X-Magento-Vary,mage-cache-storage", p: ["/static/frontend/", /\/static\/version\d+\/frontend\//, "/skin/frontend/"], t: "[data-mage-init]", m: { generator: /Magento/i }, j: ["Mage.Cookies.path"] }, "PHP");
T("PrestaShop", "shop", { m: { generator: /^PrestaShop/i }, c: "PrestaShop-*", h: { "powered-by": /PrestaShop/i }, p: ["/modules/ps_shoppingcart/"] }, "PHP");
T("BigCommerce", "shop", { u: "cdn11.bigcommerce.com cdn2.bigcommerce.com cdn1.bigcommerce.com", c: "SHOP_SESSION_TOKEN,fornax_anonymousId", m: { platform: /^bigcommerce\.stencil/i }, h: { "x-bc-store-version": /./ }, d: { cname: "mybigcommerce.com" } });
T("OpenCart", "shop", { c: "OCSESSID", p: ["/catalog/view/theme/", "/catalog/view/javascript/"] }, "PHP");
T("Salesforce Commerce Cloud", "shop", { p: ["/on/demandware.static/", "/on/demandware.store/"], c: "dwanonymous_*,dwsid,dwac_*", u: "demandware.edgesuite.net demandware.net", d: { cname: "commercecloud.salesforce.com" } });
T("SAP Commerce Cloud", "shop", { p: ["/_ui/responsive/", "/_ui/shared/js/"], c: "acceleratorSecureGUID" }, "Java");
T("HCL Commerce (WebSphere)", "shop", { c: "WC_PERSISTENT,WC_SESSION_ESTABLISHED", p: ["/wcsstore/"] }, "Java");
T("Shopware", "shop", { h: { "sw-context-token": /./, "sw-version-id": /./ }, c: "sw-states,sw-cache-hash", m: { application: /^Shopware/i, generator: /^Shopware/i }, p: ["/bundles/storefront/", "/engine/Shopware/"] }, "PHP");
T("Oracle Commerce", "shop", { h: { "x-atg-version": /./ } }, "Java");
T("nopCommerce", "shop", { m: { generator: /^nopCommerce/i }, c: ".Nop.Customer,Nop.customer,.Nop.Antiforgery" }, "ASP.NET");
T("Volusion", "shop", { u: "cdn3.volusion.com cdn4.volusion.store", p: ["/v/vspfiles/"] });
T("Shift4Shop (3dcart)", "shop", { h: { "x-powered-by": /3DCART/i }, c: "3dvisit" });
R("Ecwid", "shop", "app.ecwid.com ecomm.events");
R("Snipcart", "shop", "cdn.snipcart.com", { t: "#snipcart,.snipcart-add-item" });
R("Big Cartel", "shop", "assets.bigcartel.com", { m: { generator: /Big Cartel/i } });
R("Lightspeed eCom", "shop", "cdn.webshopapp.com cdn.shoplightspeed.com");
T("CS-Cart", "shop", { p: ["/js/tygh/core.js"], j: ["Tygh.tr("] }, "PHP");
T("Zen Cart", "shop", { m: { generator: /Zen Cart/i }, c: "zenid" }, "PHP");
T("osCommerce", "shop", { c: "osCsid" }, "PHP");
T("VTEX", "shop", { u: "vtexassets.com vteximg.com.br vtex-external.com", c: "VtexWorkspace,vtex_session", h: { "x-vtex-router-version": /./, "x-vtex-janus-router-backend-app": /./ }, d: { cname: "cdn.vtex.com" } });
R("Nuvemshop (Tiendanube)", "shop", "dcdn.mitiendanube.com acdn.mitiendanube.com");
R("Shoptet", "shop", "cdn.myshoptet.com");
R("Shoper", "shop", "dcsaascdn.net");
R("SHOPLINE", "shop", "cdn.shoplineapp.com img.myshopline.com cdn.myshopline.com");
R("Gumroad", "shop", "gumroad.com/js assets.gumroad.com");
R("FastSpring", "shop", "sbl.onfastspring.com");
R("Swell", "shop", "cdn.swell.store cdn.schema.io");
R("commercetools", "shop", "commercetools.com commercetools.co");
R("Recharge", "shop", "static.rechargecdn.com");
R("Bold Commerce", "shop", "boldapps.net cdn.boldcommerce.com");
var W = (name, dir, x = {}, ver) => T(name, "plugin", { ...x, p: [...ver ? [new RegExp("/plugins/(?:" + dir + ")/[^?]*\\?(?:.*&)?ver=(\\d+\\.\\d+(?:\\.\\d+)*)")] : [], ...dir.split("|").map((d) => "/plugins/" + d + "/"), ...x.p || []] }, "WordPress");
W("Yoast SEO", "wordpress-seo|wordpress-seo-premium", { k: [/This site is optimized with the Yoast SEO (?:Premium )?plugin v([\d.]+)/], t: ".yoast-schema-graph", f: { wp: "yoast/v1" } });
W("Rank Math", "seo-by-rank-math", { k: [/Search Engine Optimization by Rank Math/], t: ".rank-math-schema,.rank-math-schema-pro", f: { wp: "rankmath/v1" } });
W("All in One SEO", "all-in-one-seo-pack", { k: [/All in One SEO (?:Pro )?([\d.]+)?/], m: { generator: /^All in One SEO \(AIOSEO\) ([\d.]+)?/ }, f: { wp: "aioseo/v1" } });
W("SEOPress", "wp-seopress", { f: { wp: "seopress/v1" } });
W("Elementor", "elementor", { m: { generator: /^Elementor ([\d.]+)/ }, t: "[data-elementor-type],.elementor-widget-container", f: { wp: "elementor/v1" } });
W("Elementor Pro", "elementor-pro", { f: { wp: "elementor-pro/v1" } });
W("WPBakery Page Builder", "js_composer", { m: { generator: /^Powered by WPBakery/i }, t: ".wpb_wrapper" });
T("Divi", "plugin", { p: ["/themes/Divi/"], t: ".et_pb_section,.et_divi_theme" }, "WordPress");
W("Beaver Builder", "bb-plugin|beaver-builder-lite-version", { t: ".fl-builder-content" });
W("Oxygen Builder", "oxygen", { t: ".oxygen-body" });
T("Bricks Builder", "plugin", { p: ["/themes/bricks/"], t: "#brx-content,.brxe-section" }, "WordPress");
W("Gutenberg plug-in", "gutenberg");
W("Slider Revolution", "revslider", { m: { generator: /^Powered by Slider Revolution ([\d.]+)/i }, t: ".rev_slider,<rs-module" });
W("Contact Form 7", "contact-form-7", { t: ".wpcf7,.wpcf7-form", f: { wp: "contact-form-7/v1" } }, 1);
W("Gravity Forms", "gravityforms", { t: ".gform_wrapper", f: { wp: "gf/v2" } });
W("WPForms", "wpforms|wpforms-lite", { t: ".wpforms-container", f: { wp: "wpforms/v1" } });
W("Ninja Forms", "ninja-forms", { t: ".nf-form-cont" });
W("Jetpack", "jetpack", { u: "stats.wp.com/e- pixel.wp.com", f: { wp: "jetpack/v4" } });
W("WP Rocket", "wp-rocket", { k: [/This website is like a Rocket/], p: ["/cache/min/1/"], t: "[data-rocket-src]", j: ["RocketLazyLoadScripts"], f: { wp: "wp-rocket/v1" } });
W("W3 Total Cache", "w3-total-cache", { k: [/Performance optimized by W3 Total Cache/], h: { "x-powered-by": /W3 Total Cache\/?([\d.]+)?/i } });
W("LiteSpeed Cache", "litespeed-cache", { k: [/Page (?:cached|supported|generated) by LiteSpeed Cache ([\d.]+)?/], f: { wp: "litespeed/v1" } });
W("WP Super Cache", "wp-super-cache", { k: [/WP-Super-Cache/] });
W("WP Fastest Cache", "wp-fastest-cache", { k: [/WP Fastest Cache file was created/] });
W("Autoptimize", "autoptimize", { p: ["/cache/autoptimize/"] });
W("Wordfence", "wordfence", { c: "wfwaf-authcookie-*", f: { wp: "wordfence/v1" } });
W("WPML", "sitepress-multilingual-cms", { m: { generator: /^WPML ver:([\d.]+)/ } });
W("Polylang", "polylang|polylang-pro", { c: "pll_language", f: { wp: "pll/v1" } });
W("TranslatePress", "translatepress-multilingual");
W("The Events Calendar", "the-events-calendar", { t: ".tribe-events", f: { wp: "tribe/events/v1" } });
W("MonsterInsights", "google-analytics-for-wordpress|google-analytics-premium", { k: [/Google Analytics by MonsterInsights plugin v([\d.]+)/i] });
W("Site Kit by Google", "google-site-kit", { m: { generator: /^Site Kit by Google ([\d.]+)/ }, f: { wp: "google-site-kit/v1" } });
W("LearnDash", "sfwd-lms", { f: { wp: "ldlms/v1 ldlms/v2" } });
W("MemberPress", "memberpress", { f: { wp: "mp/v1" } });
W("BuddyPress", "buddypress", { t: "#buddypress", f: { wp: "buddypress/v1" } });
W("bbPress", "bbpress", { t: "#bbpress-forums" });
W("Akismet", "akismet", { f: { wp: "akismet/v1" } });
W("Redirection", "redirection", { f: { wp: "redirection/v1" } });
W("Smush", "wp-smushit");
W("TablePress", "tablepress", { t: ".tablepress" });
W("Popup Maker", "popup-maker", { t: ".pum-overlay" });
W("Advanced Ads", "advanced-ads");
W("JetElements", "jet-elements");
W("Essential Addons for Elementor", "essential-addons-for-elementor-lite");
W("Spectra", "ultimate-addons-for-gutenberg", { t: ".wp-block-uagb-container" });
W("Kadence Blocks", "kadence-blocks");
W("GTM4WP", "duracelltomi-google-tag-manager", { k: [/Google Tag Manager for WordPress by gtm4wp/i] });
W("Smash Balloon", "instagram-feed|custom-facebook-feed");
W("Patchstack", "patchstack");
W("GiveWP", "give");
W("WooPayments", "woocommerce-payments", { f: { wp: "wc/v3/payments" } });
W("Easy Digital Downloads", "easy-digital-downloads|easy-digital-downloads-pro", { m: { generator: /^Easy Digital Downloads v?([\d.]+)?/i } });
for (const [name, dir] of Object.entries({ Astra: "astra", GeneratePress: "generatepress", OceanWP: "oceanwp", "Hello Elementor": "hello-elementor", Avada: "Avada", Kadence: "kadence", Neve: "neve", Storefront: "storefront", Flatsome: "flatsome", Newspaper: "Newspaper", Enfold: "enfold", Betheme: "betheme", Salient: "salient", "Twenty Twenty-Four": "twentytwentyfour", "Twenty Twenty-Five": "twentytwentyfive", Genesis: "genesis", Blocksy: "blocksy", Porto: "porto", The7: "dt-the7", Bridge: "bridge" })) T(name + " theme", "plugin", { p: ["/themes/" + dir + "/"] }, "WordPress");
T("Dawn theme", "plugin", { j: [/"schema_name":"Dawn","schema_version":"([\d.]+)"/] }, "Shopify");
T("Hyva theme", "plugin", { p: ["/Hyva/"] }, "Adobe Commerce (Magento), Alpine.js, Tailwind CSS");
T("Acquia Site Studio", "plugin", { t: ".coh-container,.coh-style-*" }, "Drupal");
T("Discourse", "community", { m: { generator: /^Discourse ([\d.]+)/i, discourse_theme_id: /./ }, h: { "x-discourse-route": /./ }, t: "#data-discourse-setup" }, "Ruby on Rails, Ember.js, PostgreSQL");
T("phpBB", "community", { t: "#phpbb", c: "phpbb3_*", k: [/phpBB style name/i], p: ["/styles/prosilver/"] }, "PHP");
T("vBulletin", "community", { m: { generator: /^vBulletin\s*([\d.]+)?/i }, c: "bb_sessionhash,bblastvisit" }, "PHP");
T("XenForo", "community", { t: "#XF,[data-xf-init]", c: "xf_csrf,xf_session" }, "PHP");
T("Invision Community", "community", { c: "ips4_*", t: "#ipsLayout_body" }, "PHP");
T("MyBB", "community", { c: "mybb[lastvisit],mybb[lastactive]" }, "PHP");
T("Flarum", "community", { t: "#flarum-loading", c: "flarum_session" }, "PHP");
T("Mastodon", "community", { h: { server: /^Mastodon/i }, t: "#mastodon", c: "_mastodon_session" }, "Ruby on Rails, React, PostgreSQL");
T("Forem", "community", { t: ".crayons-story,~.crayons-btn", j: ["window.Forem"] }, "Ruby on Rails, Preact, PostgreSQL");
T("NodeBB", "community", { h: { "x-powered-by": /^NodeBB$/ } }, "Node.js");
R("Circle", "community", "assets-v2.circle.so");
T("Khoros Community", "community", { p: ["/t5/skins/"], c: "LithiumVisitor,LiSESSIONID" }, "Java");
T("MediaWiki", "docs", { m: { generator: /^MediaWiki ([\d.]+)/i }, t: ".mediawiki", p: ["/load.php?lang="] }, "PHP, jQuery");
T("Confluence", "docs", { m: { "confluence-base-url": /./ }, h: { "x-confluence-request-time": /./ } }, "Java");
T("DokuWiki", "docs", { m: { generator: /^DokuWiki/i }, c: "DokuWiki" }, "PHP");
T("GitBook", "docs", { u: "static-2v.gitbook.com files.gitbook.io static.gitbook.com", m: { generator: /^GitBook/i }, d: { cname: "hosting.gitbook.io" } });
T("Read the Docs", "docs", { u: "assets.readthedocs.org", h: { "x-rtd-project": /./ }, d: { cname: "readthedocs.io" } });
T("ReadMe", "docs", { u: "cdn.readme.io files.readme.io", m: { "readme-deploy": /([\d.]+)/ }, d: { cname: "ssl.readmessl.com" } });
T("Mintlify", "docs", { m: { generator: /^Mintlify/i }, u: "mintcdn.com" }, "Next.js");
T("Swagger UI", "docs", { t: "#swagger-ui,.swagger-ui", l: "swagger-ui swagger-ui-bundle swagger-ui-dist" });
T("Redoc", "docs", { t: "<redoc", l: "redoc redoc.standalone" });
T("BookStack", "docs", { c: "bookstack_session" }, "Laravel");
T("Moodle", "docs", { c: "MoodleSession*", j: ['M.cfg = {"wwwroot"'], p: ["/theme/yui_combo.php"] }, "PHP");
T("Canvas LMS", "docs", { u: "du11hjcvx0uqb.cloudfront.net", h: { "x-canvas-meta": /./ } }, "Ruby on Rails");
T("Next.js", "framework", { t: "#__next,#__NEXT_DATA__,<next-route-announcer", p: ["/_next/static/", "/_next/image"], h: { "x-powered-by": /^Next\.js\s*([\d.]+)?/, "x-nextjs-cache": /./, "x-nextjs-prerender": /./, "x-nextjs-page": /./ }, j: ["self.__next_f"], b: [[".next={version", /\.next=\{version:"(\d+\.\d+\.\d+)[^"]*"/]] }, "React");
T("Nuxt", "framework", { t: "#__nuxt,#__NUXT_DATA__", p: ["/_nuxt/"], h: { "x-powered-by": /^Nuxt/i }, j: ["window.__NUXT__"] }, "Vue.js");
T("Gatsby", "framework", { t: "#___gatsby,#gatsby-focus-wrapper", m: { generator: /^Gatsby ([\d.]+)/i } }, "React");
T("Remix", "framework", { j: ["window.__remixContext", "window.__remixManifest"] }, "React");
T("React Router", "framework", { l: "react-router react-router-dom react_router", j: ["window.__reactRouterContext", "window.__reactRouterManifest"], b: [["__reactRouterVersion", /__reactRouterVersion="(\d+\.\d+\.\d+)/]] }, "React");
T("SvelteKit", "framework", { p: ["/_app/immutable/"], t: "[data-sveltekit-preload-data],[data-sveltekit-hydrate]", j: [/__sveltekit_\w+/] }, "Svelte");
T("Astro", "framework", { t: "<astro-island,<astro-slot", m: { generator: /^Astro v?([\d.]+)/i }, p: [[/\/_astro\//]] });
T("Starlight", "docs", { m: { generator: /^Starlight v?([\d.]+)/i } }, "Astro");
T("Qwik", "framework", { t: "[q:container],[q:version]" });
T("Solid", "framework", { t: "[data-hk]", j: ["_$HY="] });
T("Angular", "framework", { t: "[ng-version],[ng-server-context],~<app-root", b: [['"ng-version"', /"ng-version",\s*"(\d+\.\d+\.\d+)/]] });
T("AngularJS", "framework", { l: "angular angular.js angularjs", t: "[ng-app],[data-ng-app],[ng-controller],[data-ng-controller]", b: [["AngularJS v", /AngularJS v(\d+\.\d+\.\d+)/]] });
T("React", "framework", { t: "~.SVGInline,[data-reactroot],[data-reactid],[data-react-helmet],[data-react-checksum]", l: "react react-dom react-dom-client react.development react-dom.development", j: ["$RC=function(", "$RB=[];$RV=function("], b: [["rendererPackageName", /version:"(\d+\.\d+\.\d+)[^"]{0,40}",rendererPackageName:"react-dom"/], "react.transitional.element", "reactjs.org/docs/error-decoder.html", "https://react.dev/errors/"] });
T("Preact", "framework", { l: "preact", b: ["__preactattr_"] });
T("Vue.js", "framework", { l: "vue vue.runtime vue.global vue.esm-browser vue.runtime.global", t: "[data-v-app],[data-server-rendered],[v-cloak]", b: [["Vue.js v", /Vue\.js v(\d+\.\d+\.\d+)/], ["* vue v", /\* vue v(\d+\.\d+\.\d+)/], ["@vue/", /@vue\/(?:runtime-core|shared|runtime-dom) v(\d+\.\d+\.\d+)/], "__vccOpts"] });
T("Svelte", "framework", { t: ".svelte-*", b: ["window.__svelte", "__svelte_meta"] });
T("Ember.js", "framework", { t: ".ember-application,.ember-view", l: "ember" });
T("Knockout", "framework", { l: "knockout", t: "[data-bind]" });
T("Alpine.js", "framework", { l: "alpinejs alpine", t: "[x-data],[x-cloak]" });
T("htmx", "framework", { l: "htmx htmx.org", t: "[hx-get],[hx-post],[hx-boost],[data-hx-get]" });
T("Hotwire Turbo", "framework", { l: "@hotwired/turbo turbo turbo.es2017-umd", t: "<turbo-frame,<turbo-cable-stream-source,[data-turbo-track],[data-turbo]" });
T("Turbolinks", "framework", { l: "turbolinks", t: "[data-turbolinks-track]" });
T("Stimulus", "framework", { l: "@hotwired/stimulus stimulus", t: "~[data-controller]" });
T("Livewire", "framework", { t: "[wire:id],[wire:snapshot],[wire:initial-data]", p: ["/livewire/livewire"], j: ["window.livewire_token"] }, "Laravel");
T("Inertia", "framework", { h: { "x-inertia": /./ } });
T("Laravel", "framework", { c: "laravel_session,laravel-session", p: ["/vendor/laravel/"] }, "PHP");
T("Symfony", "framework", { h: { "x-symfony-cache": /./, "x-debug-token": /./ }, c: "sf_redirect" }, "PHP");
T("CodeIgniter", "framework", { c: "ci_session" }, "PHP");
T("CakePHP", "framework", { c: "CAKEPHP" }, "PHP");
T("Yii", "framework", { c: "YII_CSRF_TOKEN", p: [/\/assets\/[0-9a-f]{6,8}\/yii\.js/] }, "PHP");
T("Zend / Laminas", "framework", { h: { "x-powered-by": /Zend(?:Server)?\b/ } }, "PHP");
T("Ruby on Rails", "framework", { m: { "csrf-param": /^authenticity_token$/ }, p: ["/rails/active_storage/"] }, "Ruby");
T("Rack", "framework", { h: { "x-runtime": [/^\d+\.\d{6}$/] } }, "Ruby");
T("Polymer", "framework", { j: ["window.Polymer"], t: "<dom-module", l: "polymer polymer-element" });
T("Django", "framework", { c: "django_language,~csrftoken,~sessionid,sessionid:signed", t: "[name=csrfmiddlewaretoken]", p: ["/static/admin/js/jsi18n"] }, "Python");
T("Flask / Werkzeug", "framework", { h: { server: /Werkzeug\/([\d.]+)/ } }, "Python");
T("ASP.NET", "framework", { h: { "x-aspnet-version": /./, "x-powered-by": /^ASP\.NET/i, "x-aspnetmvc-version": /./ }, c: "ASP.NET_SessionId,.ASPXAUTH,.AspNetCore.*", t: "#__VIEWSTATE,#__EVENTVALIDATION", p: ["/WebResource.axd", "/ScriptResource.axd"] });
T("Classic ASP", "lang", { c: "ASPSESSIONID*" }, "Microsoft IIS");
T("Blazor", "framework", { p: ["/_framework/blazor"], k: [/Blazor:\{/] }, "ASP.NET");
T("Express", "framework", { h: { "x-powered-by": /^Express$/i }, c: "~connect.sid" }, "Node.js");
T("Spring", "framework", { h: { "x-application-context": /./ } }, "Java");
T("Java Servlet", "framework", { c: "JSESSIONID", h: { "x-powered-by": /(?:Servlet|JSP)\/?([\d.]+)?/i } }, "Java");
T("JavaServer Faces", "framework", { t: "[name=javax.faces.ViewState],[name=jakarta.faces.ViewState]", p: ["/javax.faces.resource/"] }, "Java");
T("Apache Tapestry", "framework", { m: { generator: /Apache Tapestry/i } }, "Java");
T("Google Web Toolkit", "framework", { m: { "gwt:property": /./ }, p: [".nocache.js"] }, "Java");
T("Phoenix", "framework", { t: "[data-phx-main],[data-phx-session],[phx-track-static]" }, "Elixir");
T("Meteor", "framework", { j: ["__meteor_runtime_config__"] }, "Node.js");
T("Adobe ColdFusion", "lang", { c: "CFID,CFTOKEN" });
T("Flutter", "framework", { p: ["/flutter_bootstrap.js", "/flutter.js", "/main.dart.js"], t: "<flutter-view,<flt-glass-pane" }, "Dart");
T("Expo", "framework", { p: ["/_expo/static/"] }, "React");
T("Lit", "jslib", { b: ["litElementVersions", "litHtmlVersions"], l: "lit" });
T("Stencil", "jslib", { t: "[data-stencil-namespace]" });
T("Salesforce Experience Cloud", "framework", { p: ["/s/sfsites/"] });
T("TanStack Router", "framework", { j: ["$_TSR"] });
T("Fresh", "framework", { p: ["/_frsh/"] }, "Deno, Preact");
for (const n of ["Elixir", "Dart", "Erlang"]) T(n, "lang", {});
var G = (name, re, i = "", x = {}, cat = "static") => T(name, cat, { m: { generator: re }, ...x }, i);
G("Hugo", /^Hugo ([\d.]+)/i);
G("Jekyll", /^Jekyll v?([\d.]+)/i, "", { k: [/Begin Jekyll SEO tag v/] });
G("Eleventy", /^Eleventy v?([\d.]+)/i);
G("Hexo", /^Hexo ([\d.]+)/i);
G("VuePress", /^VuePress ([\d.]+)/i, "Vue.js");
G("VitePress", /^VitePress v?([\d.]+)/i, "Vue.js, Vite", { t: "#VPContent,.VPNav" });
G("Docusaurus", /^Docusaurus v?([\d.]+)/i, "React", { t: "#__docusaurus" });
G("MkDocs", /^mkdocs-([\d.]+)/i);
G("Material for MkDocs", /mkdocs-material-([\d.]+)/i, "MkDocs", {}, "ui");
T("Sphinx", "static", { p: ["/_static/sphinx_highlight.js", "/_static/doctools.js", "/_static/documentation_options.js"] });
G("Pelican", /^Pelican/i);
T("Nextra", "static", { t: ".nextra-content,.nextra-navbar,.nextra-toc" }, "Next.js");
G("Gridsome", /^Gridsome v([\d.]+)/i, "Vue.js");
G("Quarto", /^quarto-([\d.]+)/i);
G("Zola", /^Zola/i);
G("Publii", /^Publii/i);
T("docsify", "static", { l: "docsify", j: ["window.$docsify"] });
G("Antora", /^Antora ([\d.]+)/i);
G("Doxygen", /^Doxygen ([\d.]+)/i);
G("Javadoc", /^javadoc/i);
G("Frontity", /^Frontity/i, "React, WordPress");
var V = (name, re, i = "", x = {}) => T(name, "server", { h: { server: re, ...x } }, i);
V("nginx", /^nginx(?:\/([\d.]+))?/i);
V("OpenResty", /^openresty(?:\/([\d.]+))?/i, "nginx");
V("Tengine", /^Tengine(?:\/([\d.]+))?/i);
V("Apache", /^Apache(?:\/([\d.]+))?(?:\s|$)/i);
V("Apache Tomcat", /^Apache-Coyote|Apache Tomcat\/?([\d.]+)?/i, "Java");
V("Microsoft IIS", /^Microsoft-IIS\/([\d.]+)/i, "Windows Server");
V("Windows Server", /\(Win(?:32|64)\)/i);
V("LiteSpeed", /^LiteSpeed/i, "", { "x-litespeed-cache": /./, "x-turbo-charged-by": /LiteSpeed/i });
V("Caddy", /^Caddy/i, "", { via: /\bCaddy\b/ });
V("Kestrel", /^Kestrel/i, "ASP.NET");
V("gunicorn", /^gunicorn(?:\/([\d.]+))?/i, "Python");
V("Uvicorn", /^uvicorn/i, "Python");
V("Jetty", /^Jetty\(?\/?([\d.]+)?/i, "Java");
V("Envoy", /^(?:istio-)?envoy/i, "", { "x-envoy-upstream-service-time": /./ });
V("Traefik", /^traefik/i);
V("Cowboy", /^Cowboy/i, "Erlang");
V("Varnish", /^Varnish/i, "", { "x-varnish": /./, via: /varnish(?:[^,]*?Varnish\/([\d.]+))?/i });
V("lighttpd", /^lighttpd(?:\/([\d.]+))?/i);
V("Google Frontend", /^(?:Google Frontend|gws|ESF|GSE|sffe|ghs|Golfe2|UploadServer|YouTube Frontend Proxy|scaffolding on HTTPServer2)$/i);
V("Puma", /^puma/i, "Ruby");
V("WEBrick", /^WEBrick/i, "Ruby");
V("HAProxy", /^haproxy/i);
V("IBM HTTP Server", /^IBM_HTTP_Server/i);
V("Oracle HTTP Server", /^Oracle-HTTP-Server/i);
V("Phusion Passenger", /Phusion[_ ]Passenger\D*([\d.]+)?/i, "", { "x-powered-by": /Phusion Passenger\D*([\d.]+)?/i });
V("OpenSSL", /OpenSSL\/(\d[\w.]*)/i);
V("Ubuntu", /\(Ubuntu\)/i, "", { "x-powered-by": /ubuntu/i });
V("Debian", /\(Debian\)/i, "", { "x-powered-by": /\+deb\d/i });
V("CentOS", /\(CentOS\)/i);
V("Red Hat Enterprise Linux", /\(Red Hat(?: Enterprise Linux)?\)/i);
var own = (s) => new RegExp("^" + s + "(?:/([\\d.]+))?(?![\\w-])", "i");
V("Apache Traffic Server", /^ATS(?:\/([\d.]+))?$/, "", { via: /ApacheTrafficServer(?:\/([\d.]+))?/i });
V("Angie", own("Angie"));
V("H2O", own("h2o"));
V("OpenBSD httpd", /^OpenBSD httpd/i);
V("Cherokee", own("Cherokee"));
V("Hiawatha", own("Hiawatha"));
V("Tornado", own("TornadoServer"), "Python");
V("Meinheld", own("meinheld"), "Python");
V("Zope", /^Zope\/\(?(?:Zope )?([\d.]+)?/i, "Python");
V("Daphne", /^daphne$/i, "Python");
V("Hypercorn", /^hypercorn/i, "Python");
V("Waitress", /^waitress$/i, "Python");
V("Thin", /^thin(?: [\d.]+.*)?$/i, "Ruby");
V("Swoole", /^swoole-http-server/i, "PHP");
V("Mojolicious", own("Mojolicious"), "Perl");
V("Oracle WebLogic", own("WebLogic"), "Java");
V("IBM WebSphere", /^WebSphere Application Server(?:\/([\d.]+))?/i, "Java");
V("Resin", own("Resin"), "Java");
V("GlassFish", /^(?:Oracle )?GlassFish/i, "Java");
V("Payara", own("Payara"), "Java");
V("WildFly or JBoss", /^(?:WildFly|JBoss)/i, "Java");
V("Undertow", own("Undertow"), "Java");
V("Akka HTTP", /^akka-http(?:\/([\d.]+))?/i, "Java");
V("HCL Domino", /^(?:Lotus-|HCL[- ])Domino/i);
V("SAP NetWeaver", /^SAP (?:NetWeaver|J2EE)/i);
V("Oracle iPlanet Web Server", /^(?:Sun-ONE|Sun-Java-System|Oracle-iPlanet|Netscape-Enterprise)/i);
V("Windows HTTP service", /Microsoft-HTTPAPI/i, "Windows Server");
V("Squid", own("squid"), "", { via: /\(squid(?:\/([\d.]+))?/i });
V("Kong Gateway", own("kong"), "", { via: /\bkong\/([\d.]+)/i, "x-kong-upstream-latency": /./, "x-kong-proxy-latency": /./ });
V("Proxygen (Meta)", /^proxygen(?:-\w+)?$/i);
V("Baidu web server", /^(?:BWS\/|bfe(?:\/|$))/i);
T("CouchDB", "db", { h: { server: /^CouchDB(?:\/([\d.]+))?/i } }, "Erlang");
T("MinIO", "host", { h: { server: /^MinIO/i } });
T("Azure Blob Storage", "host", { h: { server: /^Windows-Azure-(?:Blob|Web)/i, "x-ms-blob-type": /./ } }, "Microsoft Azure");
T("Azure Application Gateway", "server", { h: { server: /^Microsoft-Azure-Application-Gateway/i }, c: "ApplicationGatewayAffinity,ApplicationGatewayAffinityCORS" }, "Microsoft Azure");
T("Alibaba Cloud storage", "host", { h: { server: /^AliyunOSS/i, "x-oss-request-id": /./ } }, "Alibaba Cloud");
T("Tencent Cloud storage", "host", { h: { server: /^tencent-cos/i, "x-cos-request-id": /./ } }, "Tencent Cloud");
T("Tencent EdgeOne", "cdn", { h: { server: /^(?:TencentEdgeOne|edgeone)/i, "eo-log-uuid": /./ } });
T("Baidu Cloud CDN", "cdn", { h: { server: /^(?:yunjiasu-nginx|JSP3\/)/i } });
T("Pagely", "host", { h: { server: /^Pagely/i } }, "WordPress");
T("Atlassian Cloud", "host", { h: { server: /^Atlassian ?Edge/i, "atl-traceid": /./ } });
T("Zoho hosting", "host", { h: { server: /^ZGS$/ } });
T("o2switch", "host", { h: { server: /^o2switch/i } });
T("DDoS-Guard", "security", { h: { server: /^ddos-guard/i }, c: "__ddg1_*,__ddg2_*" });
T("Qrator", "security", { h: { server: /^QRATOR/i }, c: "qrator_jsid,qrator_jsr,qrator_ssid" });
T("Imunify360", "security", { h: { server: /^imunify360/i } });
T("Myra Security", "security", { h: { server: /^myracloud/i } });
T("Barracuda firewall", "security", { h: { server: /^BarracudaHTTP/i }, c: "barra_counter_session,BNI__BARRACUDA_LB_COOKIE,BNI_persistence" });
T("Reblaze", "security", { h: { server: /^Reblaze/i }, c: "rbzid,rbzsessionid" });
T("PHP", "lang", { h: { "x-powered-by": /PHP(?:\/([\d.]+))?/i, server: /\bPHP\/([\d.]+)/i }, c: "PHPSESSID", p: [[/\.php(?:$|\?)/]] });
T("Python", "lang", { h: { server: /(?:^|\s)C?Python\/([\d.]+)/i } });
T("Ruby", "lang", { h: { server: /Ruby\/([\d.]+)/i } });
T("Perl", "lang", { h: { server: /Perl\/v?([\d.]+)|mod_perl/i } });
T("Node.js", "lang", { h: { "x-powered-by": /^Node(?:\.js)?\b/i }, c: "?:sig" });
T("Java", "lang", { h: { "x-powered-by": /\bJava\b|JBoss|Undertow/i } });
T("Bun", "lang", { h: { "x-powered-by": /^bun\b/i } });
T("Deno", "lang", { h: { server: /^deno/i } });
T("WebAssembly", "lang", { p: [/\.wasm(?:$|\?)/] });
{
  const pod = [/\b[a-z][a-z0-9.-]*-[0-9a-f]{8,10}-[bcdfghjklmnpqrstvwxz2456789]{5}\b/];
  T("Kubernetes", "host", { h: { server: pod, "x-served-by": pod, "x-backend": pod, "x-backend-server": pod, "x-pod": pod, "x-pod-name": pod, "x-hostname": pod, "x-server": pod, "x-host": pod } });
}
T("GitHub Pages", "host", { o: "github.io", h: { server: /^GitHub\.com$/ }, d: { cname: "github.io", ip: "185.199.108.153 185.199.109.153 185.199.110.153 185.199.111.153" } });
T("Vercel", "host", { o: "vercel.app", h: { server: /^Vercel$/i, "x-vercel-id": /./, "x-vercel-cache": /./ }, d: { cname: "vercel-dns.com vercel.app vercel-dns-017.com", ip: "76.76.21.0/24" } });
T("Netlify", "host", { o: "netlify.app", h: { server: /^Netlify$/i, "x-nf-request-id": /./ }, d: { cname: "netlify.app netlify.com netlifyglobalcdn.com", ip: "75.2.60.5" }, p: ["/.netlify/"] });
T("Cloudflare Pages", "host", { o: "pages.dev", d: { cname: "pages.dev" } }, "Cloudflare");
T("Cloudflare Workers", "host", { o: "workers.dev" }, "Cloudflare");
T("Heroku", "host", { o: "herokuapp.com", h: { via: /vegur|heroku-router/i, "report-to": /heroku/i, nel: /heroku/i }, d: { cname: "herokudns.com herokuapp.com" } });
T("Render", "host", { o: "onrender.com", h: { "x-render-origin-server": /./, "rndr-id": /./ }, d: { cname: "onrender.com", ip: "216.24.57.0/24" } });
T("Fly.io", "host", { o: "fly.dev", h: { "fly-request-id": /./, server: /^Fly\// }, d: { cname: "fly.dev" } });
T("Railway", "host", { o: "up.railway.app", h: { "x-railway-request-id": /./, "x-railway-edge": /./, server: /^railway/i }, d: { cname: "up.railway.app" } });
T("Firebase Hosting", "host", { o: "web.app firebaseapp.com", d: { cname: "web.app firebaseapp.com", ip: "199.36.158.100" } }, "Google Cloud");
T("Google Cloud", "host", { o: "run.app appspot.com", h: { via: /\b1\.1 google\b/, "x-goog-generation": /./, "x-cloud-trace-context": /./ }, d: { cname: "run.app appspot.com" } });
T("Amazon Web Services", "host", { h: { "x-amz-request-id": /./, "x-amzn-requestid": /./, server: /^awselb/i }, c: "AWSALB,AWSALBCORS,AWSELB", d: { cname: "amazonaws.com awsglobalaccelerator.com elasticbeanstalk.com awsapprunner.com" } });
T("Amazon S3", "host", { h: { server: /^AmazonS3$/i }, u: "s3.amazonaws.com" }, "Amazon Web Services");
T("AWS Amplify", "host", { o: "amplifyapp.com", d: { cname: "amplifyapp.com" } }, "Amazon Web Services");
T("Microsoft Azure", "host", { o: "azurewebsites.net azurestaticapps.net", h: { "x-ms-request-id": /./, "x-ms-routing-request-id": /./ }, c: "ARRAffinity,ARRAffinitySameSite", d: { cname: "azurewebsites.net cloudapp.net cloudapp.azure.com trafficmanager.net azurestaticapps.net" } });
T("WP Engine", "host", { h: { "x-powered-by": /WP Engine/i, "wpe-backend": /./ }, d: { cname: "wpengine.com wpenginepowered.com wpeproxy.com", ip: "141.193.213.0/24" } }, "WordPress");
T("Kinsta", "host", { h: { "x-kinsta-cache": /./, "ki-edge": /./ }, d: { cname: "kinsta.cloud" } });
T("Pantheon", "host", { o: "pantheonsite.io", h: { "x-pantheon-styx-hostname": /./, "x-styx-req-id": /./ }, d: { cname: "pantheonsite.io", ip: "23.185.0.0/24" } });
T("Acquia Cloud", "host", { h: { "x-ah-environment": /./ }, d: { cname: "acquia-sites.com" } });
T("Platform.sh", "host", { h: { "x-platform-cluster": /./, "x-platform-processor": /./ }, d: { cname: "platformsh.site platform.sh" } });
T("Flywheel", "host", { h: { server: /^Flywheel/i, "x-fw-server": /./, "x-fw-hash": /./ } }, "WordPress");
T("WordPress.com", "host", { o: "wordpress.com", h: { "x-hacker": /wordpress\.com|automattic/i }, d: { ip: "192.0.78.0/24" } }, "WordPress");
T("WordPress VIP", "host", { h: { "x-powered-by": /WordPress(?:\.com)? VIP|WPVIP/i }, d: { cname: "go-vip.net go-vip.co" } }, "WordPress");
T("SiteGround", "host", { h: { "x-httpd-modphp": /./, "x-proxy-cache-info": /./ } });
T("Hostinger", "host", { h: { platform: /^hostinger$/i, panel: /^hpanel$/i, server: /^hcdn$/i } });
T("Plesk", "host", { h: { "x-powered-by-plesk": /./, "x-powered-by": /^Plesk/i } });
T("DigitalOcean App Platform", "host", { o: "ondigitalocean.app", h: { "x-do-app-origin": /./, "x-do-orig-status": /./ }, d: { cname: "ondigitalocean.app" } });
T("GitLab Pages", "host", { o: "gitlab.io", d: { cname: "gitlab.io", ip: "35.185.44.232" } });
T("Surge", "host", { o: "surge.sh", h: { server: /^SurgeCDN/i }, d: { cname: "surge.sh" } });
T("Deno Deploy", "host", { o: "deno.dev", h: { server: /^deno\/(?:gcp|deploy)/i }, d: { cname: "deno.dev" } }, "Deno");
T("Replit", "host", { o: "replit.app replit.dev", h: { "replit-cluster": /./ } });
T("Glitch", "host", { o: "glitch.me" });
T("PythonAnywhere", "host", { o: "pythonanywhere.com", h: { server: /^PythonAnywhere/i }, d: { cname: "pythonanywhere.com" } }, "Python");
T("OVHcloud", "host", { h: { "x-iplb-instance": /./ } });
T("Cloudflare", "cdn", { c: "__cf_bm,cf_clearance", p: ["/cdn-cgi/"], h: { "cf-mitigated": /./, "cf-edge-cache": /./, "cf-apo-via": /./ }, d: { ip: CLOUDFLARE } });
T("Fastly", "cdn", { h: { "x-served-by": /(?:^|, ?)cache-[a-z]{3,}/i, "x-fastly-request-id": /./, "fastly-debug-digest": /./ }, d: { cname: "fastly.net fastlylb.net", ip: "151.101.0.0/16 199.232.0.0/16" } });
T("Akamai", "cdn", { h: { server: /^Akamai(?:GHost|NetStorage)/i, "x-akamai-transformed": /./, "akamai-cache-status": /./, "akamai-grn": /./ }, d: { cname: "edgekey.net edgesuite.net akamaiedge.net akamaized.net akamai.net" } });
T("Amazon CloudFront", "cdn", { h: { "x-amz-cf-id": /./, "x-amz-cf-pop": /./ }, d: { cname: "cloudfront.net" } }, "Amazon Web Services");
T("Azure Front Door", "cdn", { h: { "x-azure-ref": /./ }, d: { cname: "azurefd.net azureedge.net" } }, "Microsoft Azure");
T("Bunny CDN", "cdn", { h: { server: /^BunnyCDN/i, "cdn-pullzone": /./ }, u: "b-cdn.net", d: { cname: "b-cdn.net" } });
T("KeyCDN", "cdn", { h: { server: /^keycdn/i }, u: "kxcdn.com", d: { cname: "kxcdn.com" } });
T("CDN77", "cdn", { h: { server: /^CDN77/i }, u: "rsc.cdn77.org", d: { cname: "cdn77.org" } });
T("Gcore", "cdn", { h: { server: /^(?:gcore|G-Core)/i }, d: { cname: "gcdn.co" } });
T("Edgio", "cdn", { h: { server: /^(?:EdgePrism|ECS \(|ECAcc \(|ECD \()/ }, d: { cname: "llnwd.net edgecastcdn.net" } });
T("Alibaba Cloud CDN", "cdn", { h: { eagleid: /./, "ali-swift-global-savetime": /./ }, u: "alicdn.com", d: { cname: "alikunlun.com" } });
T("Tencent Cloud CDN", "cdn", { h: { "x-nws-log-uuid": /./, server: /^NWS/ }, d: { cname: "cdn.dnsv1.com" } });
for (const [n, u] of Object.entries({ "Shopify CDN": "cdn.shopify.com", jsDelivr: "cdn.jsdelivr.net fastly.jsdelivr.net", cdnjs: "cdnjs.cloudflare.com", unpkg: "unpkg.com", "esm.sh": "esm.sh", "Google Hosted Libraries": "ajax.googleapis.com", "Microsoft Ajax CDN": "ajax.aspnetcdn.com", "jQuery CDN": "code.jquery.com", BootstrapCDN: "maxcdn.bootstrapcdn.com stackpath.bootstrapcdn.com netdna.bootstrapcdn.com", Statically: "cdn.statically.io", StackPath: "stackpathcdn.com stackpathdns.com" })) R(n, "cdn", u);
R("Cloudflare Turnstile", "security", "challenges.cloudflare.com/turnstile", { t: ".cf-turnstile" });
T("Cloudflare Bot Management", "security", { c: "__cf_bm", p: ["/cdn-cgi/challenge-platform/"] }, "Cloudflare");
R("Google reCAPTCHA", "security", "www.google.com/recaptcha www.recaptcha.net/recaptcha www.gstatic.com/recaptcha", { t: ".g-recaptcha,#g-recaptcha-response" });
R("hCaptcha", "security", "js.hcaptcha.com hcaptcha.com/1/api.js newassets.hcaptcha.com", { t: ".h-captcha" });
R("Friendly Captcha", "security", "friendlycaptcha.com", { l: "friendly-challenge @friendlycaptcha/sdk", t: ".frc-captcha" });
R("Arkose Labs", "security", "client-api.arkoselabs.com funcaptcha.com");
R("GeeTest", "security", "static.geetest.com");
T("Imperva", "security", { h: { "x-iinfo": /./, "x-cdn": /^(?:Incapsula|Imperva)/i }, c: "visid_incap_*,incap_ses_*,nlbi_*", p: ["/_Incapsula_Resource"], d: { cname: "incapdns.net impervadns.net" } });
T("Sucuri", "security", { h: { server: /^Sucuri/i, "x-sucuri-id": /./, "x-sucuri-cache": /./ }, c: "sucuri_cloudproxy_uuid_*" });
T("DataDome", "security", { h: { "x-datadome": /./, "x-datadome-cid": /./, server: /^DataDome/i }, c: "datadome", u: "js.datadome.co ct.captcha-delivery.com", j: ["window.ddjskey", "window.ddoptions"] });
R("HUMAN (PerimeterX)", "security", "client.perimeterx.net client.px-cloud.net captcha.px-cdn.net", { c: "_px3,_pxhd,_pxvid", j: ["_pxAppId"] });
T("Akamai Bot Manager", "security", { c: "_abck,bm_sv,bm_sz,ak_bmsc" }, "Akamai");
T("Kasada", "security", { h: { "x-kpsdk-ct": /./ }, p: ["/149e9513-01fa-4fb0-aad4-566afd725d1b/"] });
R("AWS WAF", "security", "token.awswaf.com sdk.awswaf.com", { c: "aws-waf-token" }, "Amazon Web Services");
T("F5 BIG-IP", "security", { h: { server: /^Big-?IP$/i }, c: "BIGipServer*,F5_ST" });
T("FortiWeb", "security", { c: "FORTIWAFSID" });
T("Citrix NetScaler", "security", { h: { cneonction: /./, via: /NS-CACHE/, server: /^NetScaler/i }, c: "NSC_*,citrix_ns_id" });
T("Barracuda WAF", "security", { c: "barra_counter_session,BNI__BARRACUDA_LB_COOKIE,BNI_persistence" });
T("Anubis", "security", { c: "techaro.lol-anubis-*", p: ["/.within.website/x/cmd/anubis/"] });
R("Sift", "security", "cdn.sift.com cdn.siftscience.com");
R("Forter", "security", "cdn4.forter.com cdn9.forter.com");
R("Riskified", "security", "beacon.riskified.com");
R("Signifyd", "security", "cdn-scripts.signifyd.com");
R("Fingerprint", "security", "fpjscdn.net fpcdn.io fpnpmcdn.net", { l: "@fingerprintjs/fingerprintjs fingerprintjs2" });
R("ThreatMetrix", "security", "online-metrix.net");
R("TrustedSite", "security", "cdn.ywxi.net");
R("Report URI", "security", "report-uri.com");
for (const [n, re] of Object.entries({ HackerOne: /hackerone\.com/i, Bugcrowd: /bugcrowd\.com/i, Intigriti: /intigriti\.com/i, YesWeHack: /yeswehack\.com/i })) T(n, "security", { f: { security: re } });
var L = (name, l, b, i = "", x = {}) => T(name, "jslib", { l, ...b ? { b } : {}, ...x }, i);
L("jQuery", "jquery jquery.slim jquery-core", [["jQuery v", /jQuery (?:JavaScript Library )?v(\d+\.\d+\.\d+)/], [".fn.init(", /="(\d\.\d+\.\d+)[^"]{0,90}",[\w$]+=function\([\w$]+,[\w$]+\)\{return new [\w$]+\.fn\.init\(/]]);
L("jQuery UI", "jquery-ui jqueryui jquery.ui", [["jQuery UI - v", /jQuery UI - v([\d.]+)/]], "jQuery");
L("jQuery Migrate", "jquery-migrate", [["jQuery Migrate - v", /jQuery Migrate - v([\d.]+)/]], "jQuery");
L("jQuery Validation", "jquery-validate jquery.validate jquery-validation", 0, "jQuery");
L("jQuery Mobile", "jquery-mobile jquery.mobile", 0, "jQuery");
L("Backbone.js", "backbone backbone.js", 0, "Underscore.js");
L("Lodash", "lodash lodash.js lodash.core", [["__lodash_hash_undefined__", /VERSION\s*=\s*"(4\.\d+\.\d+)"/]]);
L("Underscore.js", "underscore underscore.js");
L("Moment.js", "moment moment.js moment-with-locales", ["momentjs.com/guides/#/warnings"]);
L("Day.js", "dayjs");
L("Luxon", "luxon");
L("date-fns", "date-fns");
L("Axios", "axios", ["isAxiosError"]);
L("D3", "d3 d3.v3 d3.v4 d3.v5 d3.v6 d3.v7");
L("D3", "d3-array d3-geo d3-selection d3-scale d3-shape d3-force d3-zoom", 0, "", { n: 1 });
L("TopoJSON", "topojson topojson-client");
L("Redux", "redux redux-toolkit redux-toolkit.modern @reduxjs/toolkit");
L("FormatJS", "react-intl intl-messageformat", 0, "React");
L("Three.js", "three three.module three.js", ["THREE.WebGLRenderer"]);
L("GSAP", "gsap TweenMax TweenLite ScrollTrigger", [["GSAP ", /GSAP (3\.\d+(?:\.\d+)?)/], "GSAP target "]);
L("Chart.js", "chart.js chartjs Chart Chart.bundle", [["Chart.js v", /Chart\.js v([\d.]+)/]]);
L("Highcharts", "highcharts highstock", [["Highcharts JS v", /Highcharts JS v([\d.]+)/]], "", { u: "code.highcharts.com" });
L("ECharts", "echarts");
L("ApexCharts", "apexcharts");
L("Plotly", "plotly plotly.js plotly-latest", 0, "", { u: "cdn.plot.ly" });
L("Swiper", "swiper swiper-bundle", [["Swiper ", /\* Swiper (\d+\.\d+\.\d+)/]], "", { t: ".swiper-wrapper,.swiper-container" });
L("Slick", "slick slick-carousel", 0, "jQuery", { t: ".slick-slider" });
L("Owl Carousel", "owl.carousel OwlCarousel2 owl-carousel", 0, "jQuery", { t: ".owl-carousel" });
L("Flickity", "flickity", 0, "", { t: "[data-flickity],.flickity-enabled" });
L("Splide", "splide @splidejs/splide", 0, "", { t: ".splide__track" });
L("Glide.js", "glide @glidejs/glide", 0, "", { t: ".glide__track" });
L("Embla Carousel", "embla-carousel");
L("FlexSlider", "flexslider jquery.flexslider", 0, "jQuery");
L("Isotope", "isotope isotope-layout jquery.isotope");
L("Masonry", "masonry masonry-layout");
L("Lightbox", "lightbox lightbox2");
L("Fancybox", "fancybox jquery.fancybox @fancyapps/ui @fancyapps/fancybox", 0, "", { t: "[data-fancybox]" });
L("Magnific Popup", "magnific-popup jquery.magnific-popup magnific-popup.js", 0, "jQuery");
L("PhotoSwipe", "photoswipe");
L("GLightbox", "glightbox");
L("AOS", "aos", 0, "", { t: "[data-aos]" });
L("WOW.js", "wow wow.js");
L("Animate.css", "animate.css animate", 0, "", { s: [/animate\.css -\s*https?:\/\/animate/], t: ".animate__animated" });
L("ScrollReveal", "scrollreveal scrollreveal.js");
L("Locomotive Scroll", "locomotive-scroll", 0, "", { t: "[data-scroll-container]" });
L("Lenis", "lenis @studio-freight/lenis");
L("Lottie", "lottie lottie-web lottie-player @lottiefiles/lottie-player @lottiefiles/dotlottie-wc bodymovin", 0, "", { t: "<lottie-player,<dotlottie-player,<dotlottie-wc" });
L("Rive", "rive @rive-app/canvas");
L("Anime.js", "anime animejs");
L("Velocity.js", "velocity velocity-animate");
L("Barba.js", "barba @barba/core", 0, "", { t: "[data-barba]" });
L("Typed.js", "typed typed.js");
L("particles.js", "particles particles.js");
L("Matter.js", "matter matter-js");
L("PixiJS", "pixi pixi.js");
L("Babylon.js", "babylon babylonjs", 0, "", { u: "cdn.babylonjs.com" });
L("A-Frame", "aframe", 0, "Three.js", { t: "<a-scene" });
L("Model Viewer", "model-viewer @google/model-viewer", 0, "", { t: "<model-viewer" });
L("Modernizr", "modernizr modernizr-custom", [["modernizr ", /modernizr (\d\.\d+\.\d+)/]]);
L("RequireJS", "require require.js requirejs", ["requirejs.org/docs/errors"], "", { t: "~[data-main]" });
L("Popper", "popper popper.js @popperjs/core");
L("Tippy.js", "tippy tippy.js tippy-bundle");
L("Select2", "select2 select2.full", 0, "", { t: ".select2-container" });
L("Choices.js", "choices choices.js");
L("Tom Select", "tom-select");
L("flatpickr", "flatpickr");
L("FullCalendar", "fullcalendar @fullcalendar/core");
L("DataTables", "datatables datatables.net jquery.dataTables dataTables", 0, "jQuery", { u: "cdn.datatables.net" });
L("AG Grid", "ag-grid ag-grid-community", 0, "", { t: ".ag-root-wrapper" });
L("SortableJS", "sortable sortablejs Sortable");
L("Dropzone", "dropzone");
L("Cropper.js", "cropper cropperjs");
L("lazysizes", "lazysizes", 0, "", { t: "~.lazyload" });
L("vanilla-lazyload", "vanilla-lazyload");
L("instant.page", "instantpage", 0, "", { u: "instant.page" });
L("Workbox", "workbox-sw workbox-window", ["workbox-precache"], "", { u: "storage.googleapis.com/workbox-cdn" });
L("SweetAlert2", "sweetalert2 sweetalert2.all", ["swal2-container"]);
L("toastr", "toastr toastr.js");
L("Toastify", "toastify toastify-js react-toastify");
L("Prism", "prism prismjs prism-core");
L("highlight.js", "highlight.js highlight highlightjs");
L("Shiki", "shiki", 0, "", { t: ".shiki" });
L("MathJax", "mathjax MathJax tex-mml-chtml tex-chtml");
L("KaTeX", "katex", 0, "", { t: ".katex-html" });
L("Mermaid", "mermaid");
L("marked", "marked");
L("CodeMirror", "codemirror", 0, "", { t: ".cm-editor,.CodeMirror" });
L("Monaco Editor", "monaco-editor", 0, "", { t: ".monaco-editor" });
L("TinyMCE", "tinymce", 0, "", { u: "cdn.tiny.cloud" });
L("CKEditor", "ckeditor ckeditor4 ckeditor5", 0, "", { u: "cdn.ckeditor.com" });
L("Quill", "quill", 0, "", { t: ".ql-editor", u: "cdn.quilljs.com" });
L("Socket.IO", "socket.io socket.io-client", 0, "", { p: ["/socket.io/"] });
L("SignalR", "signalr @microsoft/signalr jquery.signalR", 0, "ASP.NET");
L("HLS.js", "hls hls.js");
L("dash.js", "dash.all dashjs");
L("DOMPurify", "purify dompurify", [["DOMPurify ", /DOMPurify (\d+\.\d+\.\d+)/]]);
L("Handlebars", "handlebars handlebars.js handlebars.runtime");
L("Mustache", "mustache mustache.js");
L("core-js", "core-js core-js-bundle", [["__core-js_shared__", /version:"(3\.\d+\.\d+)",mode:/]]);
L("Redux", "redux", ["@@redux/INIT"]);
L("MobX", "mobx", ["mobx administration"]);
L("Apollo GraphQL", "apollo-client", ["__APOLLO_CLIENT__"], "", { j: ["__APOLLO_STATE__"] });
L("RxJS", "rxjs rx rxjs.umd");
L("Immutable.js", "immutable immutable.es immutable.min", ["@@__IMMUTABLE_ITERABLE__@@", "@@__IMMUTABLE_KEYED__@@"]);
L("Motion (Framer Motion)", "framer-motion", ["framerAppearId"]);
L("styled-components", "styled-components", ["data-styled-version"], "React", { t: "[data-styled],[data-styled-version]" });
L("Emotion", "", 0, "", { t: "[data-emotion],[data-emotion-css]" });
L("Zone.js", "zone.js zone", ["__zone_symbol__"]);
L("Polyfill.io", "", 0, "", { u: "polyfill.io" });
L("html5shiv", "html5shiv");
L("Respond.js", "respond");
L("Clipboard.js", "clipboard clipboard.js");
L("js-cookie", "js-cookie js.cookie");
L("Parallax.js", "parallax jquery.parallax");
L("Prototype", "prototype");
L("MooTools", "mootools mootools-core mootools-core-yc");
L("script.aculo.us", "scriptaculous", 0, "Prototype");
L("Dojo", "dojo dojo.js");
L("YUI", "yui yui-min");
L("Ext JS", "ext-all ext-all-debug");
L("Partytown", "partytown", 0, "", { p: ["/~partytown/"], t: "[type=text/partytown]" });
L("Vuex", "vuex", ["vuex:init"], "Vue.js");
L("Leaflet.markercluster", "leaflet.markercluster leaflet.markercluster-src", 0, "Leaflet");
L("Fuse.js", "fuse fuse.js");
L("Swup", "swup");
L("fullPage.js", "fullpage jquery.fullPage fullpage.js");
L("PDF.js", "pdfjs-dist pdf.js");
L("intl-tel-input", "intl-tel-input intlTelInput");
L("noUiSlider", "nouislider");
var U = (name, l, t, i = "", x = {}) => T(name, "ui", { l, ...t ? { t } : {}, ...x }, i);
U("Bootstrap", "bootstrap bootstrap.bundle twitter-bootstrap", "[data-bs-toggle],[data-bs-target]", "", { b: [["Bootstrap v", /\* Bootstrap v(\d+\.\d+\.\d+)/]], s: [/\* Bootstrap\s+v(\d+\.\d+\.\d+) \(https?:\/\/getbootstrap/] });
U("Tailwind CSS", "tailwindcss @tailwindcss/browser", "", "", { u: "cdn.tailwindcss.com", s: [/tailwindcss v(\d+\.\d+\.\d+)/, /--tw-[a-z][a-z-]+/], t: "~.sm:flex,~.md:flex,~.lg:flex,~.md:grid-cols-2,~.lg:grid-cols-3,~.md:hidden,~.lg:hidden,~.hover:underline" });
U("Material UI", "", ".MuiButton-root,.MuiBox-root,.MuiTypography-root,.MuiButtonBase-root,.MuiGrid-root,.MuiContainer-root", "React", { b: ["MuiButtonBase"] });
U("Material Design Lite", "", "", "", { u: "code.getmdl.io" });
U("Materialize", "materialize materialize-css");
U("Vuetify", "vuetify", ".v-application,.v-application--wrap", "Vue.js");
U("Quasar", "quasar", "#q-app,.q-layout", "Vue.js");
U("Element", "element-ui element-plus", ".el-button,.el-menu", "Vue.js");
U("Ant Design", "antd", ".ant-btn,.ant-layout,.ant-menu,.ant-row");
U("Chakra UI", "", ".chakra-ui-light,.chakra-ui-dark,.chakra-button,.chakra-stack,.chakra-text", "React", { b: ["--chakra-"] });
U("Mantine", "", "[data-mantine-color-scheme],.mantine-Button-root", "React");
U("Radix UI", "", "[data-radix-*");
U("Headless UI", "", "[data-headlessui-state]");
U("Foundation", "foundation foundation-sites", ".foundation-mq");
U("Bulma", "bulma", "", "", { s: [/bulma\.io v(\d+\.\d+\.\d+)/] });
U("Semantic UI", "semantic semantic-ui fomantic-ui");
U("UIkit", "uikit uikit-icons", "[uk-grid],[uk-sticky],[uk-scrollspy],[data-uk-grid]");
U("Pure CSS", "purecss pure");
U("Primer", "", "", "", { p: [[/\/primer-(?:primitives-)?[0-9a-f]{8,}[^/]*\.css/]] });
U("Carbon Design System", "", ".bx--header,.cds--header,.bx--grid,.cds--grid");
U("Shoelace", "@shoelace-style/shoelace", "<sl-button,<sl-dialog,<sl-icon");
U("Ionic", "@ionic/core ionic ionic.bundle", "<ion-app,<ion-content");
U("Flowbite", "flowbite", "", "Tailwind CSS");
U("daisyUI", "daisyui", "", "Tailwind CSS");
U("Preline", "preline", "", "Tailwind CSS");
U("Fluent UI", "", ".fui-FluentProvider,.ms-Fabric");
U("Salesforce Lightning Design", "", ".slds-scope,.slds-grid");
U("GOV.UK Frontend", "", ".govuk-template,.govuk-frontend-supported");
U("US Web Design System", "", ".usa-banner,.usa-header");
U("MDBootstrap", "mdb mdb-ui-kit mdb.umd mdbootstrap", "", "Bootstrap");
U("AdminLTE", "adminlte admin-lte", "", "Bootstrap");
var B = (name, b, x = {}, i = "") => T(name, "build", { b, ...x }, i);
B("webpack", ["webpackChunk", "webpackJsonp", "__webpack_require__"], { j: ["webpackJsonp", "webpackChunk"] });
B("Vite", ["__vite__mapDeps", "vite:preloadError"], { p: ["/@vite/client"] });
B("Rolldown", 0, { l: "rolldown-runtime" });
B("Turbopack", ["TURBOPACK"], { j: ["TURBOPACK"] });
B("Parcel", ["parcelRequire"]);
B("Babel", ["Invalid attempt to destructure non-iterable instance"], { l: "babel-polyfill babel-standalone @babel/standalone @babel/polyfill" });
B("Module Federation", ["__federation_method_"], { p: ["/remoteEntry.js"] });
var many = (cat, o) => {
  for (const [n, x] of Object.entries(o)) typeof x === "string" ? R(n, cat, x) : T(n, cat, x);
};
many("font", {
  "Google Fonts": "fonts.googleapis.com fonts.gstatic.com",
  "Adobe Fonts": "use.typekit.net use.typekit.com p.typekit.net",
  "Monotype Fonts.com": "fast.fonts.net",
  "Hoefler&Co": "cloud.typography.com",
  Fontshare: "api.fontshare.com cdn.fontshare.com",
  "Bunny Fonts": "fonts.bunny.net",
  "Font Awesome": { s: [/Font Awesome (?:Free |Pro )?(\d+\.\d+(?:\.\d+)?) by/], l: "font-awesome fontawesome @fortawesome/fontawesome-free fontawesome-all", u: "use.fontawesome.com kit.fontawesome.com ka-f.fontawesome.com", t: ".fa-solid,.fa-brands,~.fab,~.fas,~.fa" },
  "Bootstrap Icons": { l: "bootstrap-icons" },
  "Material Icons": { t: ".material-icons,.material-symbols-outlined,.material-icons-outlined", l: "@mdi/font" },
  Ionicons: { l: "ionicons", t: "<ion-icon" },
  Lucide: { l: "lucide", t: ".lucide" },
  "Feather Icons": { l: "feather-icons", t: "[data-feather]" },
  "Remix Icon": { l: "remixicon" },
  Iconify: { l: "iconify-icon @iconify/iconify iconify", u: "code.iconify.design api.iconify.design", t: "<iconify-icon" },
  Boxicons: { l: "boxicons" },
  Twemoji: { l: "twemoji", b: ["twemoji.maxcdn.com"] }
});
T("Google Analytics", "analytics", { u: "www.google-analytics.com ssl.google-analytics.com www.googletagmanager.com/gtag/js?id=G- www.googletagmanager.com/gtag/js?id=UA- analytics.google.com region1.google-analytics.com", j: [["gtag(", /gtag\(\s*['"]config['"]\s*,\s*['"](?:G|UA)-/]], c: "_ga,_gid,_ga_*" });
T("Universal Analytics (retired)", "analytics", { j: [/['"]UA-\d{4,}-\d+['"]/], u: "www.googletagmanager.com/gtag/js?id=UA-" }, "Google Analytics");
many("analytics", {
  "Adobe Analytics": { u: "omtrdc.net 2o7.net", c: "s_ecid,AMCV_*", p: ["/AppMeasurement.js", /\/s_code\.js/], j: ["s.trackingServer"] },
  Matomo: { u: "matomo.cloud innocraft.cloud", p: [/\/(?:matomo|piwik)\.js/], j: [/_paq\.push\(\[\s*['"](?:setTrackerUrl|trackPageView|setSiteId)/], c: "_pk_id*,_pk_ses*,MATOMO_SESSID" },
  Plausible: { u: "plausible.io/js", j: ["window.plausible"], p: [/\/js\/plausible(?:\.[\w-]+)*\.js/] },
  Fathom: "cdn.usefathom.com",
  "Simple Analytics": "scripts.simpleanalyticscdn.com queue.simpleanalyticscdn.com",
  Umami: { u: "cloud.umami.is analytics.umami.is us.umami.is", t: "~[data-website-id]" },
  GoatCounter: { u: "gc.zgo.at", t: "[data-goatcounter]" },
  "Cloudflare Web Analytics": { u: "static.cloudflareinsights.com", t: "[data-cf-beacon]" },
  "Vercel Web Analytics": { p: ["/_vercel/insights/"], b: ["/_vercel/insights"] },
  Pirsch: "api.pirsch.io",
  Hotjar: { u: "static.hotjar.com script.hotjar.com", c: "_hjSession*,_hjSessionUser_*", j: ["_hjSettings"] },
  "Microsoft Clarity": { u: "www.clarity.ms", c: "_clck,_clsk" },
  FullStory: { u: "edge.fullstory.com fullstory.com/s", c: "fs_uid", j: ["window['_fs_org']"] },
  Mouseflow: "cdn.mouseflow.com",
  "Crazy Egg": "script.crazyegg.com",
  "Lucky Orange": "tools.luckyorange.com",
  LogRocket: "cdn.logrocket.io cdn.lr-ingest.io cdn.lr-in.com cdn.lr-in-prod.com cdn.lgrckt-in.com",
  Smartlook: "web-sdk.smartlook.com rec.smartlook.com",
  Contentsquare: { u: "t.contentsquare.net", c: "_cs_id,_cs_s" },
  "Quantum Metric": "cdn.quantummetric.com",
  Glassbox: "cdn.gbqofs.com",
  Heap: { u: "cdn.heapanalytics.com cdn.us.heap-api.com heapanalytics.com", c: "_hp2_id.*" },
  Mixpanel: { u: "cdn.mxpnl.com api.mixpanel.com api-js.mixpanel.com", b: ["api-js.mixpanel.com"] },
  Amplitude: { u: "cdn.amplitude.com api.amplitude.com", b: ["api2.amplitude.com"] },
  PostHog: { u: "app.posthog.com i.posthog.com", b: ["i.posthog.com"], j: ["posthog.init("] },
  Pendo: "cdn.pendo.io pendo-io-static.storage.googleapis.com",
  "Parse.ly": { u: "cdn.parsely.com", m: { "parsely-title": /./, "parsely-section": /./ }, t: "#parsely-cfg" },
  Chartbeat: { u: "static.chartbeat.com", j: ["_sf_async_config"] },
  Comscore: "sb.scorecardresearch.com b.scorecardresearch.com",
  Quantcast: "secure.quantserve.com pixel.quantserve.com edge.quantserve.com",
  Nielsen: "imrworldwide.com",
  "Yandex Metrica": { u: "mc.yandex.ru mc.yandex.com", c: "_ym_uid,_ym_d" },
  "Baidu Analytics": { u: "hm.baidu.com", c: "Hm_lvt_*" },
  Statcounter: "www.statcounter.com/counter c.statcounter.com secure.statcounter.com",
  Clicky: "static.getclicky.com in.getclicky.com",
  Kissmetrics: "scripts.kissmetrics.io i.kissmetrics.com",
  Woopra: "static.woopra.com",
  "Piano Analytics (AT Internet)": "tag.aticdn.net xiti.com",
  Webtrends: "webtrendslive.com s.webtrends.com",
  Snowplow: { c: "_sp_id.*,_sp_ses.*", j: ["GlobalSnowplowNamespace"] },
  Dreamdata: "cdn.dreamdata.cloud",
  "Triple Whale": { u: "triplewhale.com", j: ["TriplePixel("] },
  Northbeam: "j.northbeam.io",
  Leadfeeder: "sc.lfeeder.com",
  Clearbit: "tag.clearbitscripts.com x.clearbitjs.com",
  ZoomInfo: "ws.zoominfo.com",
  "6sense": "j.6sc.co b.6sc.co",
  Demandbase: "tag.demandbase.com",
  "US government analytics (DAP)": "dap.digitalgov.gov"
});
many("tag", { "Google Tag Manager": { u: "www.googletagmanager.com/gtm", j: [/['"]GTM-[A-Z0-9]{4,}['"]/] }, "Google tag (gtag.js)": "www.googletagmanager.com/gtag/js", Tealium: { u: "tags.tiqcdn.com", c: "utag_main*" }, "Adobe Experience Platform Tags": "assets.adobedtm.com", Segment: { u: "cdn.segment.com api.segment.io", b: ["cdn.segment.com/analytics.js"] }, Ensighten: "nexus.ensighten.com", RudderStack: "cdn.rudderlabs.com", mParticle: "jssdkcdns.mparticle.com jssdks.mparticle.com", "Piwik PRO": "piwik.pro", "Commanders Act": "cdn.tagcommander.com cdn.trustcommander.net", Hightouch: "cdn.hightouch-events.com", "Matomo Tag Manager": { j: ["_mtm.push"] }, Elevar: "shopify-gtm-suite.getelevar.com" });
many("ab", { Optimizely: { u: "cdn.optimizely.com", c: "optimizelyEndUserId" }, VWO: { u: "dev.visualwebsiteoptimizer.com", c: "_vwo_uuid*,_vis_opt_*", j: ["_vwo_code"] }, "AB Tasty": { u: "try.abtasty.com", c: "ABTasty" }, "Google Optimize (retired)": "www.googleoptimize.com", Convert: "convertexperiments.com", Kameleoon: { u: "kameleoon.eu kameleoon.com kameleoon.io", c: "kameleoonVisitorCode" }, "Dynamic Yield": { u: "cdn.dynamicyield.com st.dynamicyield.com cdn-eu.dynamicyield.com", c: "_dyid" }, "Adobe Target": { u: "tt.omtrdc.net", c: "mbox", p: ["/at.js"] }, LaunchDarkly: { u: "app.launchdarkly.com clientstream.launchdarkly.com events.launchdarkly.com", b: ["clientstream.launchdarkly.com"] }, Statsig: { j: ['"statsigEnvironment"'], t: "{StatsigProvider},{StatsigClientProvider}", u: "featuregates.org api.statsig.com cdn.jsdelivr.net/npm/@statsig", b: ["featureassets.org"] }, GrowthBook: { u: "cdn.growthbook.io", l: "@growthbook/growthbook", b: ["cdn.growthbook.io"] }, Split: "cdn.split.io sdk.split.io", Monetate: "se.monetate.net", Nosto: "connect.nosto.com", Bloomreach: "cdn.brcdn.com api.exponea.com cdn.exponea.com", Intellimize: "cdn.intellimize.co", Mutiny: "client-registry.mutinycdn.com", Insider: "useinsider.com", Rebuy: "cdn.rebuyengine.com", "Salesforce Personalization": "cdn.evgnet.com cdn.evergage.com" });
many("ads", {
  "Google AdSense": { u: "pagead2.googlesyndication.com/pagead/js/adsbygoogle.js", t: ".adsbygoogle", m: { "google-adsense-account": /./ } },
  "Google Ad Manager": { u: "securepubads.g.doubleclick.net www.googletagservices.com/tag/js/gpt.js", j: ["googletag.defineSlot"] },
  "Google advert sales": { f: { ads: "google.com" } },
  "Google Ads": { u: "www.googleadservices.com googleads.g.doubleclick.net www.googletagmanager.com/gtag/js?id=AW-", j: [/['"]AW-\d{6,}/], c: "_gcl_au" },
  "Google Campaign Manager": "fls.doubleclick.net ad.doubleclick.net www.googletagmanager.com/gtag/js?id=DC-",
  "Meta Pixel": { p: [/^\/[a-z]{2}_[A-Z]{2}\/fbevents\.js/], u: "connect.facebook.net/signals www.facebook.com/tr", c: "_fbp", j: [/fbq\(\s*['"]init['"]/] },
  "LinkedIn Insight Tag": { u: "snap.licdn.com px.ads.linkedin.com", j: ["_linkedin_partner_id"] },
  "X (Twitter) Ads": "static.ads-twitter.com analytics.twitter.com t.co/i/adsct",
  "TikTok Pixel": { u: "analytics.tiktok.com", c: "_ttp" },
  "Pinterest Tag": { u: "s.pinimg.com/ct ct.pinterest.com", c: "_pin_unauth" },
  "Snap Pixel": { u: "sc-static.net tr.snapchat.com", c: "_scid" },
  "Reddit Pixel": { u: "www.redditstatic.com/ads alb.reddit.com", c: "_rdt_uuid" },
  "Quora Pixel": "a.quora.com q.quora.com",
  "Microsoft Advertising": { u: "bat.bing.com bat.bing.net", c: "_uetsid,_uetvid" },
  "Amazon Advertising": { u: "amazon-adsystem.com", f: { ads: "aps.amazon.com" } },
  "Prebid.js": { l: "prebid prebid.js", p: [/\/prebid[\d.\-_a-z]*\.js/i], j: ["pbjs.que"] },
  "The Trade Desk": "js.adsrvr.org insight.adsrvr.org match.adsrvr.org",
  AdRoll: "s.adroll.com d.adroll.com",
  Ezoic: "ezojs.com go.ezoic.net",
  "Carbon Ads": "cdn.carbonads.com srv.carbonads.net",
  BuySellAds: "cdn4.buysellads.net s3.buysellads.com",
  EthicalAds: "media.ethicalads.io",
  Snigel: "cdn.snigelweb.com",
  Playwire: "cdn.intergient.com config.playwire.com",
  Freestar: "a.pub.network",
  Admiral: "getadmiral.com",
  Blockthrough: "btloader.com",
  "Yahoo Advertising": "s.yimg.com/wi sp.analytics.yahoo.com",
  StackAdapt: "tags.srv.stackadapt.com",
  "Simpli.fi": "tag.simpli.fi",
  "Integral Ad Science": "adsafeprotected.com",
  DoubleVerify: "cdn.doubleverify.com",
  Moat: "z.moatads.com",
  LiveRamp: "privacymanager.io idsync.rlcdn.com",
  ID5: "id5-sync.com",
  "Spotify Pixel": "pixel.byspotify.com"
});
for (const [n, u, ads] of [["Criteo", "static.criteo.net dynamic.criteo.com sslwidget.criteo.com", "criteo.com"], ["Taboola", "cdn.taboola.com trc.taboola.com", "taboola.com"], ["Outbrain", "widgets.outbrain.com amplify.outbrain.com tr.outbrain.com", "outbrain.com"], ["Xandr (AppNexus)", "adnxs.com", "appnexus.com"], ["Magnite (Rubicon)", "rubiconproject.com", "rubiconproject.com"], ["PubMatic", "ads.pubmatic.com image2.pubmatic.com", "pubmatic.com"], ["OpenX", "openx.net", "openx.com"], ["Index Exchange", "js-sec.indexww.com casalemedia.com", "indexexchange.com"], ["Sovrn", "ap.lijit.com", "sovrn.com lijit.com"], ["Media.net", "contextual.media.net", "media.net"], ["TripleLift", "3lift.com", "triplelift.com"], ["Teads", "a.teads.tv p.teads.tv", "teads.tv"], ["Sharethrough", "sharethrough.com", "sharethrough.com"], ["Mediavine", "scripts.mediavine.com", "mediavine.com"], ["Raptive (AdThrive)", "ads.adthrive.com", "adthrive.com"], ["MGID", "jsc.mgid.com", "mgid.com"], ["RevContent", "trends.revcontent.com assets.revcontent.com", "revcontent.com"]]) T(n, "ads", { u, f: { ads } });
many("affiliate", { Impact: "utt.impactcdn.com d.impactradius-event.com", Awin: "www.dwin1.com www.dwin2.com", "CJ Affiliate": "www.mczbf.com www.emjcd.com", "Rakuten Advertising": "tag.rmp.rakuten.com", ShareASale: "static.shareasale.com shareasale-analytics.com", Rewardful: "r.wdfl.co", PartnerStack: "js.partnerstack.com", Refersion: "cdn.refersion.com", Skimlinks: "s.skimresources.com", "Sovrn Commerce (VigLink)": "cdn.viglink.com", ReferralCandy: "go.referralcandy.com", Tapfiliate: "script.tapfiliate.com", FirstPromoter: "cdn.firstpromoter.com" });
many("consent", { "Google consent mode": { j: [["gtag(", /gtag\(\s*['"]consent['"]\s*,\s*['"]default['"]/]] }, OneTrust: { p: [[/onetrust[^/]*\.js/i]], u: "cdn.cookielaw.org optanon.blob.core.windows.net", c: "OptanonConsent,OptanonAlertBoxClosed", t: "#onetrust-consent-sdk" }, Cookiebot: { u: "consent.cookiebot.com consentcdn.cookiebot.com", c: "~CookieConsent", t: "#Cookiebot" }, TrustArc: "consent.trustarc.com consent.truste.com", Usercentrics: { u: "app.usercentrics.eu web.cmp.usercentrics.eu", t: "#usercentrics-root,#usercentrics-cmp" }, Didomi: "sdk.privacy-center.org", Osano: "cmp.osano.com", CookieYes: { u: "cdn-cookieyes.com", c: "cookieyes-consent" }, iubenda: "cdn.iubenda.com cs.iubenda.com", Termly: "app.termly.io", "InMobi Choice (Quantcast)": "cmp.quantcast.com quantcast.mgr.consensu.org cmp.inmobi.com", Sourcepoint: "cdn.privacy-mgmt.com sourcepoint.mgr.consensu.org", DataGrail: "consentjs.datagrail.io", Ketch: "global.ketchcdn.com", Transcend: "transcend-cdn.com cdn.transcend.io", CookieFirst: "consent.cookiefirst.com", Complianz: { p: ["/plugins/complianz-gdpr"], t: "#cmplz-cookiebanner-container" }, "Cookie Notice": { p: ["/plugins/cookie-notice/"], t: "~#cookie-notice" }, "Borlabs Cookie": { p: ["/plugins/borlabs-cookie/"], t: "#BorlabsCookieBox", c: "borlabs-cookie" }, "Real Cookie Banner": { p: ["/plugins/real-cookie-banner"] }, "CookieConsent (open source)": { l: "cookieconsent vanilla-cookieconsent cookieconsent2 cookieconsent.umd" }, Klaro: { l: "klaro", u: "cdn.kiprotect.com/klaro" }, tarteaucitron: { l: "tarteaucitron tarteaucitronjs" }, Axeptio: "static.axept.io", consentmanager: "cdn.consentmanager.net delivery.consentmanager.net", "Civic Cookie Control": "cc.cdn.civiccomputing.com", Securiti: "cdn-prod.securiti.ai", "Google Funding Choices": "fundingchoicesmessages.google.com", Enzuzo: "app.enzuzo.com" });
many("marketing", { HubSpot: { u: "js.hs-scripts.com js.hs-analytics.net js.hsforms.net js.hs-banner.com js.hscollectedforms.net js.usemessages.com js.hubspot.com track.hubspot.com js-eu1.hs-scripts.com js-eu1.hsforms.net forms.hsforms.com", c: "hubspotutk,__hstc,__hssc" }, "Salesforce Account Engagement (Pardot)": { u: "pi.pardot.com cdn.pardot.com go.pardot.com", c: "pardot" }, Marketo: { u: "munchkin.marketo.net", c: "_mkto_trk", j: ["Munchkin.init("] }, Eloqua: { u: "img.en25.com", c: "ELOQUA", j: ["_elqQ"] }, Mailchimp: "chimpstatic.com cdn-images.mailchimp.com list-manage.com downloads.mailchimp.com", Klaviyo: { u: "static.klaviyo.com static-tracking.klaviyo.com a.klaviyo.com static-forms.klaviyo.com", c: "__kla_id" }, ActiveCampaign: "trackcmp.net activehosted.com prism.app-us1.com diffuser-cdn.app-us1.com", Omnisend: "omnisnippet1.com omnisrc.com", Brevo: "cdn.brevo.com sibautomation.com sibforms.com", "Constant Contact": "static.ctctcdn.com", "Kit (ConvertKit)": "f.convertkit.com app.kit.com", Drip: "tag.getdrip.com", GetResponse: "us-an.gr-cdn.com an.gr-wcon.com app.getresponse.com", MailerLite: "assets.mailerlite.com static.mailerlite.com assets.mlcdn.com", AWeber: "forms.aweber.com", "Campaign Monitor": "js.createsend1.com", Attentive: "cdn.attn.tv", Postscript: "sdk.postscript.io", Braze: { u: "js.appboycdn.com", b: ["js.appboycdn.com"] }, Iterable: "js.iterable.com", "Customer.io": "assets.customer.io track.customer.io cdp.customer.io", OneSignal: "cdn.onesignal.com", Airship: "web-sdk.urbanairship.com", CleverTap: "clevertap.com wzrkt.com", MoEngage: "cdn.moengage.com", WebEngage: "widgets.in.webengage.com cdn.widgets.webengage.com ssl.widgets.webengage.com", PushOwl: "cdn.pushowl.com", PushEngage: "clientcdn.pushengage.com", OptinMonster: "a.omappapi.com a.opmnstr.com", Privy: "widget.privy.com", Justuno: "cdn.justuno.com", Sumo: "load.sumo.com", Wisepops: "loader.wisepops.com wisepops.net", Sleeknote: "sleeknotecustomerscripts.sleeknote.com", Listrak: "cdn.listrakbi.com s1.listrakbi.com", Dotdigital: "r1.trackedlink.net r2.trackedlink.net r3.trackedlink.net", "SAP Emarsys": "cdn.scarabresearch.com", Cordial: "track.cordial.io", Sailthru: "ak.sail-horizon.com", "Salesforce Marketing Cloud": "exacttarget.com igodigital.com", Zoho: "salesiq.zoho.com salesiq.zohopublic.com zohocdn.com", beehiiv: "embeds.beehiiv.com subscribe-forms.beehiiv.com media.beehiiv.com", CallRail: "cdn.callrail.com js.callrail.com", CallTrackingMetrics: "tctm.co", Invoca: "solutions.invocacdn.com", "Chili Piper": "js.chilipiper.com", Qualified: "js.qualified.com", Fomo: "load.fomo.com", ProveSource: "cdn.provesrc.com", Wunderkind: "tag.bounceexchange.com tag.wknd.ai", Keap: "infusionsoft.com infusionsoft.app", "Smile.io": "js.smile.io cdn.sweettooth.io", LoyaltyLion: "sdk.loyaltylion.net" });
many("chat", { Intercom: { u: "widget.intercom.io js.intercomcdn.com", c: "intercom-id-*,intercom-session-*", j: ["window.intercomSettings"], b: ["widget.intercom.io/widget"] }, Zendesk: { u: "static.zdassets.com ekr.zdassets.com", t: "#ze-snippet", d: { cname: "zendesk.com" } }, Drift: "js.driftt.com js.drift.com", "tawk.to": "embed.tawk.to", Crisp: { u: "client.crisp.chat", j: ["CRISP_WEBSITE_ID"] }, LiveChat: "cdn.livechatinc.com", Olark: "static.olark.com", Tidio: "code.tidio.co widget-v4.tidiochat.com", Freshchat: "wchat.freshchat.com wchat.eu.freshchat.com fw-cdn.com", Freshdesk: "widget.freshworks.com euc-widget.freshworks.com", "Help Scout": "beacon-v2.helpscout.net", "Front Chat": "chat-assets.frontapp.com", Gorgias: "config.gorgias.chat config.gorgias.io client-builds.production.gorgias.chat", LivePerson: "lptag.liveperson.net lpsnmedia.net", "Salesforce chat": "salesforceliveagent.com", "Genesys Cloud": "apps.mypurecloud.com", Smartsupp: "www.smartsuppchat.com", JivoChat: "code.jivosite.com", Chatwoot: { u: "app.chatwoot.com", j: ["chatwootSDK"] }, Kustomer: "cdn.kustomerapp.com", Ada: "static.ada.support", "Re:amaze": "cdn.reamaze.com", Podium: "connect.podium.com", Birdeye: "birdeye.com/embed", Chatbase: "www.chatbase.co", Voiceflow: "cdn.voiceflow.com", Botpress: "cdn.botpress.cloud", ManyChat: "widget.manychat.com", HelpCrunch: "widget.helpcrunch.com", Pylon: "widget.usepylon.com", Plain: "chat.cdn-plain.com", Userflow: "js.userflow.com", Appcues: "fast.appcues.com", WalkMe: "cdn.walkme.com", Whatfix: "cdn.whatfix.com", Userpilot: "js.userpilot.io deploy.userpilot.io", Chameleon: "fast.trychameleon.com", Canny: "canny.io/sdk.js", Beamer: "app.getbeamer.com" });
many("pay", { Stripe: { u: "js.stripe.com m.stripe.network m.stripe.com checkout.stripe.com", c: "__stripe_mid,__stripe_sid", b: ["js.stripe.com/v3", "js.stripe.com/basil"] }, PayPal: "www.paypal.com/sdk www.paypalobjects.com www.paypal.com/tagmanager", Square: "web.squarecdn.com js.squareup.com sandbox.web.squarecdn.com", Braintree: "js.braintreegateway.com", Adyen: "checkoutshopper-live.adyen.com checkoutshopper-test.adyen.com checkoutshopper-live-us.adyen.com live.adyen.com", Klarna: "js.klarna.com x.klarnacdn.net cdn.klarna.com klarnaservices.com", "Afterpay / Clearpay": { u: "js.afterpay.com static.afterpay.com portal.afterpay.com static-us.afterpay.com", t: "<afterpay-placement,<square-placement" }, Affirm: "cdn1.affirm.com", Sezzle: "widget.sezzle.com", Zip: "static.zipmoney.com.au cdn.quadpay.com", "Amazon Pay": "payments-amazon.com", "Apple Pay": { u: "applepay.cdn-apple.com", t: "<apple-pay-button" }, "Google Pay": "pay.google.com/gp", "Shop Pay": { u: "shop.app/pay cdn.shopify.com/shopifycloud/shop-js", t: "<shop-pay-button" }, Worldpay: "cdn.worldpay.com secure.worldpay.com", "Authorize.Net": "js.authorize.net accept.authorize.net verify.authorize.net", "Checkout.com": "cdn.checkout.com checkout-web-components.checkout.com", Mollie: "js.mollie.com", Paddle: "cdn.paddle.com", "Lemon Squeezy": "lemonsqueezy.com/js app.lemonsqueezy.com assets.lemonsqueezy.com", Chargebee: "js.chargebee.com", Recurly: "js.recurly.com", Razorpay: "checkout.razorpay.com", Paystack: "js.paystack.co", Flutterwave: "checkout.flutterwave.com", "Mercado Pago": "sdk.mercadopago.com", PayU: "secure.payu.com", Cybersource: "flex.cybersource.com", Bolt: "connect.bolt.com", "Coinbase Commerce": "commerce.coinbase.com", BitPay: "bitpay.com/bitpay.js", "Ko-fi": "storage.ko-fi.com", "Buy Me a Coffee": "cdnjs.buymeacoffee.com", Donorbox: "donorbox.org", "Fundraise Up": "cdn.fundraiseup.com", "Piano subscriptions": "cdn.tinypass.com buy.tinypass.com experience.tinypass.com", Poool: "assets.poool.fr" });
many("reviews", { Trustpilot: { u: "widget.trustpilot.com invitejs.trustpilot.com", t: ".trustpilot-widget" }, Yotpo: "staticw2.yotpo.com cdn-widgetsrepository.yotpo.com cdn-loyalty.yotpo.com", Bazaarvoice: "apps.bazaarvoice.com display.ugc.bazaarvoice.com", "Judge.me": "cdn.judge.me judge.me/api cdnwidget.judge.me", "Reviews.io": "widget.reviews.io widget.reviews.co.uk", Stamped: "cdn1.stamped.io cdn-stamped-io.azureedge.net", Loox: "loox.io", Okendo: "cdn-static.okendo.io", PowerReviews: "ui.powerreviews.com", Feefo: "api.feefo.com register.feefo.com", "Trusted Shops": "widgets.trustedshops.com integrations.etrusted.com" });
many("forms", { Typeform: "embed.typeform.com form.typeform.com", Jotform: "form.jotform.com cdn.jotfor.ms js.jotform.com", "Google Forms": "docs.google.com/forms", Formspree: "formspree.io", Tally: "tally.so", Wufoo: "wufoo.com", Formstack: "formstack.com", SurveyMonkey: "widget.surveymonkey.com", Qualtrics: "qualtrics.com", Medallia: "nebula-cdn.kampyle.com resources.digital-cloud.medallia.com", "Netlify Forms": { t: "[data-netlify]" }, Paperform: "paperform.co", Fillout: "server.fillout.com forms.fillout.com", "Microsoft Forms": "forms.office.com", Survicate: "survey.survicate.com", Basin: "usebasin.com", Formbricks: "app.formbricks.com", "Greenhouse (jobs)": "boards.greenhouse.io job-boards.greenhouse.io", "Lever (jobs)": "jobs.lever.co api.lever.co", "Ashby (jobs)": "jobs.ashbyhq.com", "Workable (jobs)": "www.workable.com/assets apply.workable.com" });
many("booking", { Calendly: "assets.calendly.com calendly.com", "Cal.com": "app.cal.com", "Acuity Scheduling": "embed.acuityscheduling.com app.acuityscheduling.com", OpenTable: "www.opentable.com/widget www.opentable.co.uk/widget", Resy: "widgets.resy.com", SevenRooms: "www.sevenrooms.com", Eventbrite: "www.eventbrite.com/static/widgets www.eventbrite.co.uk/static/widgets", "Ticket Tailor": "cdn.tickettailor.com", Tock: "www.exploretock.com", Mindbody: "widgets.mindbodyonline.com brandedweb.mindbodyonline.com", FareHarbor: "fareharbor.com", Booksy: "booksy.com/widget", "SimplyBook.me": "widget.simplybook.me", Setmore: "my.setmore.com assets.setmore.com", Checkfront: "checkfront.com" });
many("video", { YouTube: { u: "www.youtube.com/embed www.youtube-nocookie.com www.youtube.com/iframe_api i.ytimg.com", t: "<lite-youtube" }, Vimeo: "player.vimeo.com f.vimeocdn.com i.vimeocdn.com", Wistia: { u: "fast.wistia.com fast.wistia.net embed-ssl.wistia.com", t: ".wistia_embed" }, Brightcove: "players.brightcove.net edge.api.brightcove.com", "JW Player": { u: "cdn.jwplayer.com content.jwplatform.com ssl.p.jwpcdn.com", l: "jwplayer" }, Vidyard: "play.vidyard.com", Kaltura: "cdnapisec.kaltura.com cdnapi.kaltura.com", Mux: { u: "stream.mux.com image.mux.com", t: "<mux-player,<mux-video" }, "Cloudflare Stream": "cloudflarestream.com videodelivery.net", Loom: "www.loom.com/embed", Dailymotion: "www.dailymotion.com/embed geo.dailymotion.com", Twitch: "player.twitch.tv embed.twitch.tv", "Video.js": { u: "vjs.zencdn.net", l: "video.js video videojs", t: ".video-js" }, Plyr: { u: "cdn.plyr.io", l: "plyr" }, Vidstack: { u: "cdn.vidstack.io", t: "<media-player" }, "MediaElement.js": { l: "mediaelement mediaelement-and-player mediaelementplayer", t: ".mejs-container" }, SoundCloud: "w.soundcloud.com", Spotify: "open.spotify.com/embed", "Apple Podcasts and Music": "embed.podcasts.apple.com embed.music.apple.com", Buzzsprout: "www.buzzsprout.com", Transistor: "share.transistor.fm", Connatix: "cd.connatix.com cds.connatix.com", Flowplayer: "cdn.flowplayer.com releases.flowplayer.org", THEOplayer: "cdn.theoplayer.com", Bitmovin: "cdn.bitmovin.com", SproutVideo: "videos.sproutvideo.com" });
many("map", { "Google Maps": { u: "maps.googleapis.com maps.google.com www.google.com/maps/embed maps.gstatic.com", t: "<gmp-map" }, Mapbox: { u: "api.mapbox.com api.tiles.mapbox.com", l: "mapbox-gl mapbox-gl-js" }, Leaflet: { l: "leaflet leaflet-src leaflet.js", t: ".leaflet-container", b: [["Leaflet ", /\* Leaflet (\d+\.\d+\.\d+)/]] }, OpenStreetMap: { u: "tile.openstreetmap.org www.openstreetmap.org/export/embed.html", b: ["tile.openstreetmap.org"] }, MapLibre: { l: "maplibre-gl maplibre-gl-csp", t: ".maplibregl-map", b: [["maplibre-gl-js/blob/v", /maplibre-gl-js\/blob\/v(\d+\.\d+\.\d+)/], "maplibregl-map"] }, OpenLayers: { l: "ol openlayers OpenLayers" }, "HERE Maps": "js.api.here.com", "Bing Maps": "www.bing.com/api/maps www.bing.com/maps/embed", "Apple MapKit JS": "cdn.apple-mapkit.com", ArcGIS: { u: "js.arcgis.com www.arcgis.com/apps", t: "<arcgis-map" }, CARTO: "basemaps.cartocdn.com", CesiumJS: { u: "cesium.com/downloads", l: "cesium Cesium" }, MapTiler: "api.maptiler.com cdn.maptiler.com", Waze: "embed.waze.com", "Yandex Maps": "api-maps.yandex.ru", "TomTom Maps": "api.tomtom.com" });
many("search", { Algolia: { u: "algolia.net algolianet.com cdn.jsdelivr.net/npm/algoliasearch", l: "algoliasearch instantsearch.js @docsearch/js docsearch.js", t: "#docsearch,.DocSearch,.ais-SearchBox", b: [".algolia.net"] }, "Google Programmable Search": { u: "cse.google.com", t: ".gcse-search,.gsc-control-cse" }, "Elastic Site Search": "cdn.swiftype.com s.swiftypecdn.com", Searchspring: "cdn.searchspring.net snapui.searchspring.io", Coveo: { u: "static.cloud.coveo.com platform.cloud.coveo.com", t: ".CoveoSearchInterface,<atomic-search-interface" }, Constructor: "cnstrc.com", Klevu: "js.klevu.com", Doofinder: "cdn.doofinder.com eu1-config.doofinder.com", Searchanise: "searchserverapi.com", Typesense: { u: "typesense.net", l: "typesense typesense-instantsearch-adapter" }, Meilisearch: { u: "meilisearch.io", l: "meilisearch" }, Pagefind: { p: ["/pagefind/pagefind"], t: "[data-pagefind-body]" }, Lunr: { l: "lunr elasticlunr" }, Yext: "assets.sitescdn.net", "Kapa.ai": "widget.kapa.ai" });
many("media", { Cloudinary: "res.cloudinary.com", imgix: "imgix.net", ImageKit: "ik.imagekit.io", "Cloudflare Images": { u: "imagedelivery.net", p: ["/cdn-cgi/image/", "/cdn-cgi/imagedelivery/"] }, Uploadcare: "ucarecdn.com", Filestack: "cdn.filestackcontent.com static.filestackapi.com", "Adobe Dynamic Media (Scene7)": "scene7.com", Bynder: "bynder.com", Unsplash: "images.unsplash.com", Pexels: "images.pexels.com", Gravatar: "gravatar.com", "WordPress.com image delivery": "i0.wp.com i1.wp.com i2.wp.com", "Fastly Image Optimizer": { h: { "fastly-io-info": /./ } }, ShortPixel: "cdn.shortpixel.ai", Optimole: "i.optimole.com", Giphy: "media.giphy.com giphy.com/embed", Matterport: "my.matterport.com", Sirv: "scripts.sirv.com", Issuu: "e.issuu.com", Canva: "www.canva.com/design", "Google Drive": "drive.google.com", Dropbox: "dl.dropboxusercontent.com", Figma: "www.figma.com/embed embed.figma.com", CodePen: "cpwebassets.codepen.io codepen.io", Scribd: "www.scribd.com/embeds" });
many("social", { "Facebook widgets": { p: [/^\/[a-z]{2}_[A-Z]{2}\/(?:sdk|all)(?:\/debug)?\.js/], u: "www.facebook.com/plugins", t: "#fb-root,.fb-page,.fb-like" }, "X (Twitter) widgets": { u: "platform.twitter.com platform.x.com", t: ".twitter-timeline,.twitter-tweet" }, Instagram: { u: "www.instagram.com/embed.js", t: ".instagram-media" }, TikTok: { u: "www.tiktok.com/embed", t: ".tiktok-embed" }, "LinkedIn widgets": "platform.linkedin.com", "Pinterest widgets": "assets.pinterest.com", "AddThis (retired)": "s7.addthis.com", AddToAny: "static.addtoany.com", ShareThis: "platform-api.sharethis.com w.sharethis.com", Elfsight: "static.elfsight.com apps.elfsight.com elfsightcdn.com", Disqus: { u: "disqus.com disquscdn.com", t: "#disqus_thread" }, giscus: "giscus.app", utterances: "utteranc.es", "Discord widget": "discord.com/widget discordapp.com/widget", "Telegram widget": "telegram.org/js", "Curator.io": "cdn.curator.io", Juicer: "assets.juicer.io", Flockler: "plugins.flockler.com", Coral: "coral.coralproject.net", Viafoura: "cdn.viafoura.net", OpenWeb: "launcher.spot.im", Bluesky: "embed.bsky.app" });
many("translate", { Weglot: "cdn.weglot.com", "Google Translate": { u: "translate.google.com/translate_a translate.googleapis.com", t: "#google_translate_element" }, GTranslate: { u: "cdn.gtranslate.net", t: ".gtranslate_wrapper" }, Transifex: "cdn.transifex.com", Localize: "global.localizecdn.com", Smartling: { h: { "x-smartling-proxy": /./ } }, Bablic: "cdn2.bablic.com", Linguise: "static.linguise.com" });
many("access", { accessiBe: "acsbapp.com acsbap.com", UserWay: "cdn.userway.org", AudioEye: "audioeye.com", EqualWeb: "cdn.equalweb.com", "Recite Me": "api.reciteme.com", "ReachDeck (Browsealoud)": "www.browsealoud.com", "Level Access": "cdn.levelaccess.net", ReadSpeaker: "cdn1.readspeaker.com cdn-eu.readspeaker.com" });
many("auth", { Auth0: { u: "cdn.auth0.com", l: "auth0-js auth0-spa-js", b: ["auth0-spa-js"] }, Okta: "ok1static.oktacdn.com global.oktacdn.com", Clerk: { u: "clerk.accounts.dev", c: "__clerk_db_jwt,__client_uat", l: "@clerk/clerk-js", b: ["clerk.accounts.dev"] }, "Google Sign-In": { u: "accounts.google.com/gsi apis.google.com/js/platform.js", t: ".g_id_signin,#g_id_onload" }, "Sign in with Apple": "appleid.cdn-apple.com", Memberstack: "static.memberstack.com api.memberstack.io", Outseta: "cdn.outseta.com", "SAP Customer Data Cloud (Gigya)": "gigya.com", Stytch: "js.stytch.com", "Amazon Cognito": { u: "amazoncognito.com", b: [".amazoncognito.com"] }, "Auth.js (NextAuth)": { c: "next-auth.csrf-token,__Host-next-auth.csrf-token,__Host-authjs.csrf-token,authjs.csrf-token,next-auth.callback-url,__Secure-next-auth.callback-url" }, Keycloak: { c: "KEYCLOAK_SESSION,AUTH_SESSION_ID", l: "keycloak" }, "Duende IdentityServer": { c: "idsrv.session,idsrv" } });
many("monitor", { Sentry: { u: "browser.sentry-cdn.com js.sentry-cdn.com ingest.sentry.io ingest.us.sentry.io ingest.de.sentry.io", b: ["__SENTRY__"], j: ["Sentry.init("], m: { "sentry-trace": /./ } }, "New Relic": { u: "js-agent.newrelic.com bam.nr-data.net", j: ["NREUM"] }, Datadog: { u: "www.datadoghq-browser-agent.com browser-intake-datadoghq.com", p: [[/\/datadog-(?:rum|logs)[^/]*\.js/]], c: "_dd_s", b: ["browser-intake-datadoghq"], j: ["DD_RUM"] }, Dynatrace: { u: "js-cdn.dynatrace.com", c: "dtCookie,rxVisitor,dtPC,dtLatC", p: [/\/ruxitagentjs_/] }, AppDynamics: { u: "cdn.appdynamics.com", c: "ADRUM_BT*,ADRUM", j: ["adrum-start-time"] }, Bugsnag: { u: "d2wy8f7a9ursnm.cloudfront.net", l: "bugsnag", b: ["sessions.bugsnag.com"] }, Rollbar: { u: "cdn.rollbar.com", j: ["_rollbarConfig"], b: ["api.rollbar.com"] }, Raygun: "cdn.raygun.io", TrackJS: "cdn.trackjs.com", Honeybadger: { u: "js.honeybadger.io", m: { "honeybadger-script": /./ } }, "Akamai mPulse": { u: "go-mpulse.net", j: ["BOOMR_API_key"] }, SpeedCurve: "cdn.speedcurve.com", "Request Metrics": "cdn.requestmetrics.com", "Elastic APM": { l: "elastic-apm-rum.umd elastic-apm-rum" }, "Azure Application Insights": { u: "js.monitor.azure.com az416426.vo.msecnd.net", b: ["dc.services.visualstudio.com"], c: "ai_user,ai_session" }, "Grafana Faro": { l: "faro-web-sdk.iife @grafana/faro-web-sdk" }, Pingdom: "rum-static.pingdom.net", "Vercel Speed Insights": { p: ["/_vercel/speed-insights/"], b: ["/_vercel/speed-insights"] }, Siteimprove: "siteimproveanalytics.com", Monsido: "cdn.monsido.com", Noibu: "cdn.noibu.com", "Blue Triangle": "btttag.com" });
many("backend", { Firebase: { u: "www.gstatic.com/firebasejs firebaseio.com firestore.googleapis.com firebasestorage.googleapis.com", b: ["firebaseinstallations.googleapis.com"], p: ["/__/firebase/"] }, Supabase: { u: "supabase.co", l: "@supabase/supabase-js", b: [".supabase.co"] }, Convex: { u: "convex.cloud", b: [".convex.cloud"] }, Appwrite: { u: "cloud.appwrite.io", b: ["cloud.appwrite.io"] }, Parse: { l: "parse parse-latest" }, Pusher: "js.pusher.com", Ably: "cdn.ably.com cdn.ably.io", Twilio: "media.twiliocdn.com sdk.twilio.com", Airtable: "airtable.com/embed static.airtable.com", Zapier: "interfaces.zapier.com cdn.zapier.com", "AWS AppSync": { b: [".appsync-api."] }, Hasura: { u: "hasura.app", b: [".hasura.app"] }, "Google Apps Script": "script.google.com/macros" });
many("parking", { "Sedo parking": { u: "sedoparking.com", d: { ns: "sedoparking.com" } }, ParkingCrew: { u: "parkingcrew.net", d: { ns: "parkingcrew.net" } }, Bodis: { u: "bodis.com", d: { ns: "bodis.com" } }, Afternic: { d: { ns: "afternic.com" } }, HugeDomains: { u: "static.hugedomains.com", d: { ns: "hugedomains.com" } }, "Dan.com": { u: "cdn0.dan.com cdn1.dan.com", d: { ns: "dan.com undeveloped.com" } }, "Above.com": { d: { ns: "above.com" } }, Atom: { d: { ns: "atom.com squadhelp.com" } } });
var dnsSet = (cat, key, o) => {
  for (const [n, x] of Object.entries(o)) T(n, cat, { d: typeof x === "string" || x instanceof RegExp ? { [key]: x } : x });
};
dnsSet("mail", "mx", { "Google Workspace": "aspmx.l.google.com googlemail.com smtp.google.com aspmx2.googlemail.com", "Microsoft 365": "mail.protection.outlook.com mx.microsoft", "Zoho Mail": "zoho.com zoho.eu zoho.in zoho.com.au zohomail.com", "Proton Mail": "protonmail.ch", Fastmail: "messagingengine.com", "iCloud Mail": "mail.icloud.com", "Yandex Mail": "mx.yandex.net mx.yandex.ru", "Titan Email": "titan.email", "Rackspace Email": "emailsrvr.com", "GoDaddy Email": "secureserver.net", "Amazon WorkMail or SES": /^inbound-smtp\.[\w-]+\.amazonaws\.com$/, Migadu: "migadu.com", Tuta: "tutanota.de", "mailbox.org": "mailbox.org", "IONOS Mail": "ionos.com ionos.co.uk ionos.de kundenserver.de 1and1.com", "OVH Mail": "ovh.net", "Gandi Mail": "gandi.net", "Namecheap Private Email": "privateemail.com", "Hostinger Email": "hostinger.com", Purelymail: "purelymail.com", "Mailgun (receiving)": "mailgun.org", "Postmark (receiving)": "inbound.postmarkapp.com", "SendGrid (receiving)": "mx.sendgrid.net", "Cloudflare Email Routing": "mx.cloudflare.net", ImprovMX: "improvmx.com", "Forward Email": "forwardemail.net", "Tencent Exmail": "exmail.qq.com", "Alibaba Mail": "mxhichina.com", "Mail.ru": "emx.mail.ru", "Infomaniak Mail": "infomaniak.ch", "Naver Works": "worksmobile.com" });
dnsSet("mailsec", "dmarc", { Proofpoint: { mx: "pphosted.com ppe-hosted.com gpphosted.com", spf: "pphosted.com", dmarc: "emaildefense.proofpoint.com" }, Mimecast: { mx: "mimecast.com mimecast.co.za", spf: "mimecast.com", dmarc: "dmarcanalyzer.com mimecast.com" }, "Barracuda Email Protection": { mx: "barracudanetworks.com" }, "Cisco Secure Email": { mx: "iphmx.com", spf: "iphmx.com" }, "Trend Micro Email Security": { mx: "trendmicro.com trendmicro.eu" }, "Sophos Email": { mx: "sophos.com" }, "Symantec Email Security": { mx: "messagelabs.com", spf: "messagelabs.com" }, SpamExperts: { mx: "antispamcloud.com spamexperts.com" }, Hornetsecurity: { mx: "hornetsecurity.com antispameurope.com" }, "Cloudflare Email Security (Area 1)": { mx: "mxrecord.io" }, "Forcepoint Email": { mx: "mailcontrol.com" }, Trellix: { mx: "fireeyecloud.com fireeyegov.com" }, Valimail: { dmarc: "vali.email", spf: "vali.email" }, dmarcian: "dmarcian.com dmarcian.eu", EasyDMARC: "easydmarc.com easydmarc.us easydmarc.eu", "Red Sift OnDMARC": { dmarc: "ondmarc.com redsift.cloud", spf: "ondmarc.com redsift.cloud" }, Agari: "agari.com", PowerDMARC: "powerdmarc.com", "Postmark DMARC": "dmarc.postmarkapp.com", "Cloudflare DMARC Management": "dmarc-reports.cloudflare.net", URIports: "uriports.com", Sendmarc: "sendmarc.com", "Validity Everest": "everest.email", "Inbox Monster": "inboxmonster.com" });
dnsSet("mailsend", "spf", { SendGrid: "sendgrid.net", Mailgun: "mailgun.org", "Amazon SES": "amazonses.com", "Mailchimp Transactional (Mandrill)": "mandrillapp.com", "Mailchimp campaigns": "mcsv.net", Postmark: "mtasv.net", SparkPost: "sparkpostmail.com", "Salesforce email": "_spf.salesforce.com", "Salesforce Marketing Cloud email": "exacttarget.com", "HubSpot email": "hubspotemail.net", "Zendesk email": "mail.zendesk.com", "Freshdesk email": "freshemail.io freshdesk.com", "Marketo email": "mktomail.com", Mailjet: "mailjet.com", "Brevo email": "sendinblue.com brevo.com", "Constant Contact email": "ccsend.com constantcontact.com", "Campaign Monitor email": "createsend.com", "Klaviyo email": "klaviyomail.com", "Google (sending)": "_spf.google.com", "Microsoft 365 (sending)": "spf.protection.outlook.com", "Zoho (sending)": "zoho.com zohomail.com", "Atlassian email": "atlassian.net", "Intercom email": "intercom.io", "Help Scout email": "helpscoutemail.com", "Workday email": "myworkday.com", "ServiceNow email": "service-now.com", "Shopify email": "shops.shopify.com", "Qualtrics email": "qualtrics.com", "Front email": "frontapp.com", "Oracle email": "oracleemaildelivery.com", "Elastic Email": "elasticemail.com", SMTP2GO: "smtp2go.com", KnowBe4: "knowbe4.com", "Greenhouse email": "greenhouse.io", "Exclaimer signatures": "exclaimer.net", "CodeTwo signatures": "codetwo.online", Extole: "extole.io" });
dnsSet("dns", "ns", { "Cloudflare DNS": "ns.cloudflare.com foundationdns.com foundationdns.net", "Amazon Route 53": /\.awsdns-\d+\.(?:com|net|org|co\.uk)$/, "Google Cloud DNS": /^ns-cloud-[a-e]\d\.googledomains\.com$/, "Azure DNS": /\.azure-dns\.(?:com|net|org|info)$/, "GoDaddy DNS": "domaincontrol.com", "NS1 (IBM)": "nsone.net", "Akamai Edge DNS": "akam.net", UltraDNS: "ultradns.com ultradns.net ultradns.org ultradns.biz ultradns.info", DNSimple: "dnsimple.com dnsimple-edge.net dnsimple-edge.org dnsimple-edge.com", "DNS Made Easy": "dnsmadeeasy.com", "Dyn (Oracle)": "dynect.net", "Namecheap DNS": "registrar-servers.com", "Gandi DNS": "gandi.net", "DigitalOcean DNS": "digitalocean.com", "Linode DNS": "linode.com", "Vercel DNS": "vercel-dns.com", "Hurricane Electric DNS": "he.net", ClouDNS: "cloudns.net cloudns.com", "Squarespace DNS": "squarespacedns.com", "MarkMonitor DNS": "markmonitor.com", "CSC DNS": "cscdns.net", "Bunny DNS": "bunny.net", deSEC: "desec.io desec.org", "Name.com DNS": "name.com", "Porkbun DNS": "porkbun.com", "Hover DNS": "hover.com", "Network Solutions DNS": "worldnic.com", "Bluehost DNS": "bluehost.com", "HostGator DNS": "hostgator.com", "Alibaba Cloud DNS": "hichina.com alidns.com", "DNSPod (Tencent)": "dnspod.net", "Yandex DNS": "yandex.net", "Rackspace DNS": "stabletransit.com", Constellix: "constellix.com constellix.net", "Wix DNS": "wixdns.net", "WordPress.com DNS": "wordpress.com", "OVH DNS": "ovh.net ovh.ca", "IONOS DNS": "ui-dns.com ui-dns.org ui-dns.de ui-dns.biz", "Hostinger DNS": "dns-parking.com", "SiteGround DNS": "siteground.net sgvps.net", "DreamHost DNS": "dreamhost.com", "Hetzner DNS": "hetzner.com first-ns.de second-ns.de second-ns.com", "Dynadot DNS": "dynadot.com", "Loopia DNS": "loopia.se", "Enom DNS": "name-services.com", "Exoscale DNS": "exoscale.com exoscale.net exoscale.io exoscale.ch", "Com Laude DNS": "comlaude-dns.com comlaude-dns.net comlaude-dns.eu comlaude-dns.co.uk" });
dnsSet("verify", "txt", Object.fromEntries(Object.entries({ "Google account": /^google-site-verification=/i, "Microsoft account": /^MS=ms\d+/i, "Meta Business account": /^facebook-domain-verification=/i, "Apple Business account": /^apple-domain-verification=/i, Atlassian: /^atlassian-domain-verification=/i, Adobe: /^adobe-idp-site-verification=/i, Dropbox: /^dropbox-domain-verification=/i, DocuSign: /^docusign=/i, GitHub: /^_?github-(?:challenge|verification)/i, Stripe: /^stripe-verification=/i, Zoom: /^ZOOM_verify_/i, Webex: /^cisco-ci-domain-verification=/i, OneTrust: /^onetrust-domain-verification=/i, Notion: /^notion-domain-verification=/i, OpenAI: /^openai-domain-verification=/i, Anthropic: /^anthropic-domain-verification/i, Canva: /^canva-site-verification=/i, Miro: /^miro-verification=/i, Figma: /^figma-domain-verification=/i, Airtable: /^airtable-verification=/i, Asana: /^asana-(?:domain-)?verification/i, HubSpot: /^hubspot-(?:developer|domain)-verification=/i, Shopify: /^shopify-verification-code=/i, TikTok: /^tiktok-(?:domain|developers-site)-verification=/i, Pinterest: /^pinterest-site-verification=/i, Postman: /^postman-domain-verification=/i, Slack: /^slack-domain-verification=/i, "1Password": /^1password-site-verification=/i, LastPass: /^lastpass-verification-code=/i, Jamf: /^jamf-site-verification=/i, TeamViewer: /^teamviewer-sso-verification=/i, Citrix: /^citrix-verification-code=/i, Klaviyo: /^klaviyo-site-verification=/i, MongoDB: /^mongodb-site-verification=/i, Bugcrowd: /^bugcrowd-verification=/i, HackerOne: /^h1-domain-verification=/i, Yandex: /^yandex-verification:/i, "Have I Been Pwned": /^have-i-been-pwned-verification=/i, Loom: /^loom-(?:site-)?verification=/i, Smartsheet: /^smartsheet-site-validation=/i, Cursor: /^cursor-domain-verification/i, Vercel: /^vc-domain-verify=/i, Twilio: /^twilio-domain-verification=/i, Ahrefs: /^ahrefs-site-verification_/i, Dynatrace: /^dynatrace-site-verification=/i, Wiz: /^wiz-domain-verification=/i, KnowBe4: /^knowbe4-site-verification=/i, "Amazon Business": /^amazon-business-verification=/i, "Uber for Business": /^uber-domain-verification=/i, Attio: /^attio-domain-verification=/i, Zapier: /^zapier-domain-verification/i, "HashiCorp Cloud": /^hcp-domain-verification=/i, Docker: /^docker-verification=/i, Yahoo: /^yahoo-verification-key=/i, Botify: /^botify-site-verification=/i, "Proton Mail account": /^protonmail-verification=/i, JetBrains: /^jetbrains-domain-verification=/i, DataDome: /^datadome-domain-verify=/i, "Zoho account": /^zoho-verification=/i, "Plausible account": /^plausible-sso-verification=/i, "Mail.ru account": /^mailru-verification:/i, "Validity account": /^validity-domain-verification=/i, SAP: /^sap-domain-verification=/i, Fastly: /^fastly-domain-delegation-/i, GlobalSign: /^(?:_?globalsign-domain-verification|globalsign-smime-dv)=/i }).map(([n, re]) => [n + " ", re])));
for (const s of SIGS) s.name = s.name.trim();
var NETWORKS = {
  cdn: { Cloudflare: "13335 209242", Fastly: "54113", Akamai: "20940 16625 32787 35994 21342 12222 18717", "Bunny CDN": "200325", CDN77: "60068 212238", Gcore: "199524", Edgio: "15133 22822" },
  security: { Imperva: "19551", Sucuri: "30148" },
  builder: { Squarespace: "53831", Wix: "58182" },
  host: {
    "Amazon Web Services": "16509 14618",
    "Google Cloud": "396982",
    "Microsoft Azure": "~8075",
    "Oracle Cloud": "31898",
    "Alibaba Cloud": "45102 37963",
    "Tencent Cloud": "45090 132203",
    DigitalOcean: "14061",
    Hetzner: "24940 213230 212317",
    OVHcloud: "16276",
    "Akamai Cloud (Linode)": "63949",
    Vultr: "20473",
    Scaleway: "12876",
    IONOS: "8560",
    "GoDaddy hosting": "26496 398101 21501 8972",
    "Bluehost or HostGator": "46606",
    Contabo: "51167 40021",
    DreamHost: "26347",
    "Namecheap hosting": "22612",
    Hostinger: "47583 204915",
    Leaseweb: "60781 28753 30633",
    Rackspace: "33070 27357 19994",
    "Automattic (WordPress.com and VIP)": "2635",
    "Fly.io": "40509",
    Infomaniak: "29222",
    STRATO: "6724",
    Aruba: "31034",
    "one.com": "51468",
    Loopia: "39570",
    "A2 Hosting": "55293",
    "InMotion Hosting": "22611 54641",
    "Liquid Web": "32244",
    netcup: "197540",
    "pair Networks": "7859",
    InterServer: "19318",
    Hivelocity: "29802",
    "Latitude.sh": "396356",
    "Yandex Cloud": "200350",
    Selectel: "49505",
    "REG.RU": "197695",
    Beget: "198610",
    Timeweb: "9123"
  }
};
for (const [cat, o] of Object.entries(NETWORKS)) for (const [n, l] of Object.entries(o)) {
  let s = SIGS.find((x) => x.name === n && x.cat === cat);
  if (!s) {
    T(n, cat, {});
    s = SIGS.at(-1);
  }
  s.d = { ...s.d, as: Object.fromEntries(l.replace("~", "").split(" ").map((x) => [x, l[0] === "~" ? 2 : 3])) };
}
var EOL = {
  PHP: ["https://www.php.net/eol.php", { 5: "2018-12-31", 7: "2022-11-28", "8.0": "2023-11-26", 8.1: "2025-12-31", 8.2: "2026-12-31", 8.3: "2027-12-31" }],
  jQuery: ["https://jquery.com/support/", { 1: "", 2: "" }],
  AngularJS: ["https://docs.angularjs.org/misc/version-support-status", { 1: "2021-12-31" }],
  Angular: ["https://angular.dev/reference/releases", { 12: "2022-11-12", 13: "2023-05-04", 14: "2023-11-18", 15: "2024-05-18", 16: "2024-11-08", 17: "2025-05-15", 18: "2025-11-21", 19: "2026-05-19", 20: "2026-11-28" }],
  Bootstrap: ["https://github.com/twbs/release", { 2: "2013-08-19", 3: "2019-07-24", 4: "2023-01-01" }],
  "Vue.js": ["https://v2.vuejs.org/eol/", { 2: "2023-12-31" }],
  Nuxt: ["https://nuxt.com/docs/community/roadmap", { 2: "2024-06-30", 3: "2026-07-31" }],
  "Next.js": ["https://nextjs.org/support-policy", { 9: "", 10: "", 11: "", 12: "", 13: "", 14: "", 15: "2027-01-31" }],
  Drupal: ["https://www.drupal.org/about/core/policies/core-release-cycles/schedule", { 7: "2025-01-05", 8: "2021-11-17", 9: "2023-11-01", 10: "2026-12-11" }],
  Apache: ["https://httpd.apache.org/security/vulnerabilities_22.html", { 1.3: "2010-02-03", "2.0": "2013-07-10", 2.2: "2017-07-11" }],
  WordPress: ["https://wordpress.org/news/2025/06/dropping-security-updates-for-wordpress-versions-4-1-through-4-6/", { "4.0": "2022-12-01", 4.1: "2025-07-31", 4.2: "2025-07-31", 4.3: "2025-07-31", 4.4: "2025-07-31", 4.5: "2025-07-31", 4.6: "2025-07-31" }],
  TYPO3: ["https://get.typo3.org/", { 8: "2020-03-31", 9: "2021-09-30", 10: "2023-04-30", 11: "2024-10-31", 12: "2026-04-30" }],
  OpenSSL: ["https://openssl-library.org/policies/releasestrat/", { 0.9: "2015-12-31", "1.0": "2019-12-31", "1.1.0": "2019-09-11", "1.1.1": "2023-09-11", "3.0": "2026-09-07" }],
  "Microsoft IIS": ["https://learn.microsoft.com/lifecycle/products/internet-information-services-iis", { "6.0": "2015-07-14", "7.0": "2020-01-14", 7.5: "2020-01-14", "8.0": "2023-10-10", 8.5: "2023-10-10" }],
  "Apache Tomcat": ["https://tomcat.apache.org/whichversion.html", { 7: "2021-03-31", "8.0": "2018-06-30", 8.5: "2024-03-31" }],
  "Universal Analytics (retired)": ["https://support.google.com/analytics/answer/9973999", { "*": "2023-07-01" }],
  "Google Optimize (retired)": ["https://support.google.com/analytics/answer/12979939", { "*": "2023-09-30" }]
};

// server/tech.js
var ent = (s) => s.includes("&") ? s.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&#x2f;/gi, "/") : s;
var cut = (s, n = 70) => {
  s = String(s).replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
var RAW = /* @__PURE__ */ new Set(["script", "style", "textarea", "title"]);
var FULL = /* @__PURE__ */ new Set([...RAW, "link", "meta", "img", "iframe", "embed", "form", "source", "video", "audio", "track", "amp-img"]);
var DATA = /^\s*(?:\(?self\.__next_f|window\.__?[A-Za-z][\w$]*\s*=\s*(?:[{["']|JSON)|window\[["']__)/;
var CAP2 = { image: 250, media: 100, inline: 250 };
function readPage(html, base) {
  const P = { res: [], tok: /* @__PURE__ */ new Set(), vals: {}, meta: {}, comments: "", inline: "", data: "", style: "", title: "", text: 0, links: {}, csp: "" }, low2 = html.toLowerCase(), n = html.length;
  let i = 0, origin, tags2 = 0, steps = 0;
  try {
    origin = new URL(base);
  } catch {
    origin = null;
  }
  const seen = /* @__PURE__ */ new Set(), num = {}, classes = /* @__PURE__ */ new Set(), names = /* @__PURE__ */ new Set(), add = (kind, raw) => {
    if (!raw) return;
    const cap = CAP2[kind] || 300;
    if ((num[kind] || 0) >= cap || raw.length > 2e3) return;
    const rk = kind + raw;
    if (seen.has(rk)) return;
    seen.add(rk);
    raw = ent(raw.trim());
    if (!raw || /^(?:data|blob|javascript|about|#)/i.test(raw)) return;
    let u;
    try {
      u = new URL(raw, origin || void 0);
    } catch {
      return;
    }
    if (!/^https?:$/.test(u.protocol)) return;
    const k = kind + u.href;
    if (k !== rk && seen.has(k)) return;
    seen.add(k);
    num[kind] = (num[kind] || 0) + 1;
    P.res.push({ kind, url: u.href, host: u.hostname.toLowerCase(), path: u.pathname + u.search });
  };
  const note = (k, v, name) => {
    if (k === "class") {
      if (v && classes.size < 9e3) classes.add(v);
      return;
    }
    if (names.size < 3e3) names.add(k);
    if (k === "id") {
      if (v && v.length < 80 && P.tok.size < 9e3) P.tok.add("#" + v.trim());
    } else if (k === "type" || k === "name" && name !== "meta") {
      if (v && v.length < 60 && P.tok.size < 9e3) P.tok.add("[" + k + "=" + v + "]");
    } else if (k === "ng-version" || k === "q:version") P.vals[k] = v;
  };
  while (i < n) {
    const a = html.indexOf("<", i);
    if (a < 0 || steps++ > 9e4) {
      P.text += n - i;
      break;
    }
    if (a > i && P.text < 9e3) P.text += html.slice(i, a).trim().length;
    const c = low2.charCodeAt(a + 1);
    if (c === 47) {
      const e2 = html.indexOf(">", a + 2);
      i = e2 < 0 ? n : e2 + 1;
      continue;
    }
    if (c === 33 && low2.startsWith("<!--", a)) {
      let e2 = html.indexOf("-->", a + 4);
      if (e2 < 0) e2 = n;
      if (P.comments.length < 4e4) P.comments += html.slice(a + 4, Math.min(e2, a + 3e3)) + "\n";
      i = e2 + 3;
      continue;
    }
    if (!(c > 96 && c < 123)) {
      i = a + 1;
      continue;
    }
    let e = a + 2;
    for (; e < n; e++) {
      const d = low2.charCodeAt(e);
      if (!(d > 96 && d < 123 || d > 47 && d < 59 || d === 45)) break;
    }
    const name = low2.slice(a + 1, e), full = FULL.has(name), at = full ? {} : null, keep = full || tags2++ < 12e3;
    let k, count = 0;
    for (; ; ) {
      let d;
      while (e < n && ((d = html.charCodeAt(e)) < 33 || d === 47)) e++;
      if (e >= n || d === 62) break;
      const s = e;
      while (e < n && (d = html.charCodeAt(e)) > 32 && d !== 61 && d !== 62 && (d !== 47 || e === s)) e++;
      if (e === s) e++;
      k = low2.slice(s, e);
      while (e < n && html.charCodeAt(e) < 33) e++;
      let v = "";
      if (html.charCodeAt(e) === 61) {
        e++;
        while (e < n && html.charCodeAt(e) < 33) e++;
        const q = html.charCodeAt(e);
        if (q === 34 || q === 39) {
          let z = html.indexOf(q === 34 ? '"' : "'", e + 1);
          if (z < 0) z = n;
          v = html.slice(e + 1, z);
          e = z + 1;
        } else {
          const z = e;
          while (e < n && (d = html.charCodeAt(e)) > 32 && d !== 62) e++;
          v = html.slice(z, e);
        }
      }
      if (keep && count++ < 100) {
        note(k, v, name);
        if (full && !(k in at)) at[k] = v;
      }
    }
    i = e + 1;
    if ((name.includes("-") || name === "redoc") && P.tok.size < 9e3) P.tok.add("<" + name);
    if (!full) continue;
    if (RAW.has(name)) {
      let z = low2.indexOf("</" + name, i);
      if (z < 0) z = n;
      if (name === "title" && !P.title) P.title = ent(cut(html.slice(i, Math.min(z, i + 1e3)), 160));
      else if (name === "style" && P.style.length < 8e4) P.style += html.slice(i, Math.min(z, i + 3e4)) + "\n";
      else if (name === "script") {
        const type = (at.type || "").toLowerCase();
        if (z > i && !/json|template|importmap|speculationrules|x-/.test(type)) {
          const big = z - i > 1500 && DATA.test(html.slice(i, i + 80));
          if (big) {
            P.inline += html.slice(i, i + 60) + "\n";
            if (P.data.length < 2e5) P.data += html.slice(i, Math.min(z, i + 1e5)) + "\n";
          } else if (html.startsWith("self.__next_f", i)) P.data += html.slice(i, z) + "\n";
          else if (P.inline.length < 15e4) {
            P.inline += html.slice(i, Math.min(z, i + 3e4)) + "\n";
            if (z - i > 3e4) P.inline += html.slice(Math.max(i + 3e4, z - 8e3), z) + "\n";
          }
        }
        for (const k2 of ["src", "data-src", "data-cookieconsent-src", "data-rocket-src", "data-lazy-src"]) add("script", at[k2]);
      }
      i = z;
      continue;
    }
    if (name === "meta") {
      const k2 = (at.name || at.property || at.itemprop || "").toLowerCase(), v = ent(at.content || "");
      if (k2 && v) (P.meta[k2] ??= []).push(v);
      if (/content-security-policy/i.test(at["http-equiv"] || "")) P.csp += " ; " + v;
    } else if (name === "link") {
      const r = " " + (at.rel || "").toLowerCase() + " ", as = (at.as || "").toLowerCase();
      if (r.includes(" stylesheet ")) add("style", at.href);
      else if (r.includes(" modulepreload ") || r.includes("preload ") && as === "script") add("script", at.href);
      else if (r.includes(" preload ") || r.includes(" prefetch ")) add(as === "style" ? "style" : as === "font" ? "font" : as === "image" ? "image" : "other", at.href);
      else if (r.includes(" preconnect ")) add("connect", at.href);
      else if (r.includes(" dns-prefetch ")) add("hint", at.href);
      else if (r.includes(" https://api.w.org/ ")) P.links.wp ??= ent(at.href || "");
      else if (r.includes(" alternate ") && /rss/.test(at.type || "")) P.links.feed ??= ent(at.href || "");
    } else if (name === "iframe" || name === "embed") for (const k2 of ["src", "data-src", "data-lazy-src"]) add("frame", at[k2]);
    else if (name === "form") add("form", at.action);
    else if (name === "img" || name === "source" || name === "video" || name === "audio" || name === "track" || name === "amp-img") {
      for (const k2 of ["src", "data-src", "data-lazy-src", "poster"]) add(name === "video" || name === "audio" ? "media" : "image", at[k2]);
      const s = at.srcset || at["data-srcset"];
      if (s) add("image", s.trim().slice(0, 1e3).split(/\s/)[0]);
    }
  }
  for (const k of names) P.tok.add("[" + k + "]");
  for (const v of classes) {
    if (P.tok.size > 15e3) break;
    for (const c of v.slice(0, 3e3).split(/\s+/, 80)) c && P.tok.add("." + c);
  }
  if (P.inline.includes("\\/")) P.inline = P.inline.replaceAll("\\/", "/");
  const t = P.inline, re = /\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s"'`<>\\)]*)?/iy;
  for (let k = t.indexOf("//"), c = 0; k >= 0 && c < 1500; k = t.indexOf("//", k + 2), c++) {
    re.lastIndex = k;
    const m = re.exec(t);
    if (m) {
      add("inline", m[0]);
      k += m[0].length - 2;
    }
  }
  if (P.data.includes("__next_f")) {
    let c = 0;
    for (const m of P.data.matchAll(/\\"\],\\"([A-Z][A-Za-z]{4,40})\\"/g)) {
      if (c++ > 400) break;
      P.tok.add("{" + m[1] + "}");
    }
  }
  return P;
}
var WALLS = [
  ["Cloudflare", (h, t, b) => h("cf-mitigated") === "challenge" || /^just a moment\.\.\.$|^attention required! \| cloudflare$/i.test(t) || b.length < 2e4 && /window\._cf_chl_opt|cf-error-details/.test(b)],
  ["Vercel", (h, t) => /challenge|deny/.test(h("x-vercel-mitigated")) || /^vercel security checkpoint$/i.test(t)],
  ["AWS WAF", (h, t, b) => /challenge|captcha/.test(h("x-amzn-waf-action")) || b.length < 2e4 && /awsWafCookieDomainList|AwsWafIntegration\.(?:checkForceRefresh|getToken|saveReferrer)/.test(b)],
  ["DataDome", (h, t, b) => b.length < 2e4 && /captcha-delivery\.com\/(?:c|i|interstitial|captcha)/.test(b) && /var dd\s*=/.test(b)],
  ["HUMAN (PerimeterX)", (h, t, b) => b.length < 4e4 && /px-captcha|window\._pxAppId[\s\S]*captcha/.test(b) && /denied|verify|human|robot/i.test(t + b.slice(0, 3e3))],
  ["Imperva", (h, t, b) => b.length < 6e3 && /Incapsula incident ID|_Incapsula_Resource\?SWUDNSAI|_Incapsula_Resource\?CWUDNSAI/.test(b)],
  ["Akamai", (h, t, b) => /^access denied$/i.test(t) && /Reference&#32;&#35;|Reference #|errors\.edgesuite\.net/.test(b) || b.length < 6e3 && /sec-if-cpt-container|\/_sec\/cp_challenge/.test(b)],
  ["Sucuri", (h, t, b) => /^sucuri website firewall/i.test(t) || b.length < 9e3 && /sucuri_cloudproxy_js/.test(b)],
  ["Anubis", (h, t, b) => /making sure you.{1,3}re not a bot/i.test(t) || b.length < 3e4 && /\/\.within\.website\/x\/cmd\/anubis\//.test(b) && /anubis_challenge/.test(b)],
  ["Kasada", (h, t, b) => b.length < 6e3 && /window\.KPSDK/.test(b)]
];
function wall(status, headers, body, title, text) {
  const h = (k) => headers.get(k) || "";
  for (const [by, f] of WALLS) if (f(h, title, body)) return { by };
  if (text < 2500 && /^(?:access (?:to this page has been )?denied|(?:403 )?forbidden|robot check|security check|are you a robot\??|pardon our interruption|human verification|verify you are human|ddos-guard|please wait\.*|checking your browser.*|bot verification|request (?:rejected|blocked)|blocked|you have been blocked)\b/i.test(title)) return { by: "" };
  if (status === 401 || status === 403 || status === 429) return { by: "" };
  return null;
}
var PLATFORM = /* @__PURE__ */ new Set(["cms", "shop", "builder", "community", "docs", "plugin", "framework", "static", "lang", "host", "security"]);
var Words = class {
  constructor() {
    this.ids = /* @__PURE__ */ new Map();
    this.words = [];
  }
  add(w) {
    w = w.toLowerCase();
    if (!this.ids.has(w)) {
      this.ids.set(w, this.words.length);
      this.words.push(w);
    }
    return this.ids.get(w);
  }
  build() {
    const cls = this.cls = new Uint8Array(65536);
    let C = 1;
    for (const w of this.words) for (const c of w) {
      const k = c.charCodeAt(0);
      if (!cls[k]) cls[k] = C++;
    }
    for (let k = 65; k < 91; k++) cls[k] = cls[k + 32];
    const size = 1 + this.words.reduce((n2, w) => n2 + w.length, 0), T2 = this.T = new Int32Array(size * C), out = this.out = [null];
    this.C = C;
    let n = 1;
    this.words.forEach((w, id) => {
      let s = 0;
      for (const c of w) {
        const k = s * C + cls[c.charCodeAt(0)];
        if (!T2[k]) {
          T2[k] = n++;
          out.push(null);
        }
        s = T2[k];
      }
      (out[s] ??= []).push(id);
    });
    const fail = new Int32Array(n), q = [];
    for (let c = 1; c < C; c++) if (T2[c]) q.push(T2[c]);
    for (let h = 0; h < q.length; h++) {
      const s = q[h], f = fail[s];
      if (out[f]) out[s] = [...out[s] || [], ...out[f]];
      for (let c = 0; c < C; c++) {
        const k = s * C + c, v = T2[k];
        if (v) {
          fail[v] = T2[f * C + c];
          q.push(v);
        } else T2[k] = T2[f * C + c];
      }
    }
    this.hot = Uint8Array.from(out, (x) => x ? 1 : 0);
    return this;
  }
  /* word number -> places, at most 40 each */
  find(t) {
    if (!this.T) this.build();
    const { T: T2, C, cls, hot, out } = this, R2 = /* @__PURE__ */ new Map(), n = t.length;
    for (let i = 0, s = 0; i < n; i++) {
      s = T2[s * C + cls[t.charCodeAt(i)]];
      if (hot[s]) for (const id of out[s]) {
        const l = R2.get(id);
        if (!l) R2.set(id, [i + 1 - this.words[id].length]);
        else if (l.length < 40) l.push(i + 1 - this.words[id].length);
      }
    }
    return R2;
  }
};
function litOf(re) {
  const s = re.source;
  let best = "", run = "", depth = 0;
  const end = () => {
    if (run.length > best.length) best = run;
    run = "";
  };
  for (let i = 0; i < s.length; i++) {
    let c = s[i], plain5 = true, esc = false;
    if (c === "\\") {
      c = s[++i];
      esc = true;
      if (/[a-z0-9]/i.test(c)) plain5 = false;
    }
    if (esc) {
    } else if (c === "[") {
      end();
      while (s[i] !== "]" || s[i - 1] === "\\") i++;
      continue;
    } else if (c === "(") {
      end();
      depth++;
      continue;
    } else if (c === ")") {
      end();
      depth--;
      continue;
    } else if (c === "|") {
      if (!depth) return null;
      end();
      continue;
    } else if (".^$*+?{".includes(c)) {
      if ("*?{".includes(c) && !plain5) run = "";
      end();
      if (c === "{") while (s[i] !== "}") i++;
      continue;
    }
    if (!plain5 || depth) {
      end();
      continue;
    }
    if ("*?{".includes(s[i + 1] || " ")) {
      end();
      continue;
    }
    run += c;
  }
  end();
  return best.length > 3 ? best : null;
}
var HOSTS = /* @__PURE__ */ new Map();
var LIBS = /* @__PURE__ */ new Map();
var HEAD2 = /* @__PURE__ */ new Map();
var META = /* @__PURE__ */ new Map();
var COOKIE = /* @__PURE__ */ new Map();
var COOKIE_PRE = [];
var TOK = [];
var TOK_PRE = [];
var NOTE2 = [];
var OTHER2 = [];
var put = (m, k, v) => {
  const l = m.get(k);
  l ? l.push(v) : m.set(k, [v]);
};
var PATHS = { w: new Words(), by: /* @__PURE__ */ new Map(), all: [] };
var INLINE = { w: new Words(), by: /* @__PURE__ */ new Map(), all: [] };
var CODE = { w: new Words(), by: /* @__PURE__ */ new Map(), all: [] };
var STYLE = { w: new Words(), by: /* @__PURE__ */ new Map(), all: [] };
var index = (I, lit, c) => {
  if (lit) put(I.by, I.w.add(lit), c);
  else I.all.push(c);
};
for (const s of SIGS) {
  for (const x of (s.u || "").split(" ").filter(Boolean)) {
    const k = x.indexOf("/"), host = k < 0 ? x : x.slice(0, k);
    put(HOSTS, host, [s, k < 0 ? "" : x.slice(k)]);
  }
  for (const x of (s.l || "").split(" ").filter(Boolean)) put(LIBS, x.toLowerCase(), s);
  for (const k in s.h || {}) put(HEAD2, k, [s, s.h[k]]);
  for (const k in s.m || {}) put(META, k, [s, s.m[k]]);
  if (s.c) for (let c of s.c.split(",")) {
    let w = 3;
    if (c[0] === "~") {
      w = 1;
      c = c.slice(1);
    } else if (c[0] === "?") {
      w = 2;
      c = c.slice(1);
    }
    if (c.endsWith("*")) COOKIE_PRE.push([s, c.slice(0, -1), w]);
    else put(COOKIE, c, [s, w]);
  }
  if (s.t) for (let t of s.t.split(",")) {
    let w = 3;
    if (t[0] === "~") {
      w = 1;
      t = t.slice(1);
    }
    if (t.endsWith("*")) TOK_PRE.push([s, t.slice(0, -1), w]);
    else TOK.push([s, t, w]);
  }
  for (const re of s.k || []) NOTE2.push([s, re]);
  for (let p of s.p || []) {
    const weak = Array.isArray(p);
    if (weak) p = p[0];
    index(PATHS, typeof p === "string" ? p : litOf(p), { s, weak, p });
  }
  for (const j of s.j || []) {
    const pair = Array.isArray(j), str2 = typeof j === "string";
    index(INLINE, str2 ? j : pair ? j[0] : litOf(j), { s, lit: str2 ? j : null, re: str2 ? null : pair ? j[1] : j });
  }
  for (const b of s.b || []) index(CODE, typeof b === "string" ? b : b[0], { s, lit: typeof b === "string" ? b : b[0], re: typeof b === "string" ? null : b[1] });
  for (const re of s.s || []) index(STYLE, litOf(re), { s, re });
  if (s.o || s.d || s.f) OTHER2.push(s);
}
for (const I of [PATHS, INLINE, CODE, STYLE]) I.w.build();
function look(I, text, f) {
  if (!text) return;
  for (const c of I.all) {
    const m = text.match(c.re);
    if (m) f(c, m);
  }
  for (const [id, at] of I.w.find(text)) for (const c of I.by.get(id)) {
    let word = false;
    for (const k of at) {
      if (c.lit && !text.startsWith(c.lit, k)) continue;
      word = true;
      if (!c.re) break;
      const m = text.slice(Math.max(0, k - 600), k + 900).match(c.re);
      if (m) {
        f(c, m);
        word = false;
        break;
      }
    }
    if (word && c.lit) f(c, null);
  }
}
var S3 = /(?:^|\.)s3[.-][a-z0-9-]+\.amazonaws\.com$/;
function* byHost(host) {
  if (S3.test(host)) host = "s3.amazonaws.com";
  for (let h = host; ; ) {
    const l = HOSTS.get(h);
    if (l) yield* l;
    const k = h.indexOf(".");
    if (k < 0) return;
    h = h.slice(k + 1);
  }
}
function libOf(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return [];
  }
  const out = [], p = decodeURIComponent(u.pathname.replace(/%(?![0-9a-f]{2})/gi, "")), ver = /^v?(\d+(?:\.\d+){0,3})/;
  if (/(?:^|\.)jsdelivr\.net$/.test(u.hostname)) {
    for (const m2 of p.matchAll(/(?:^|[/,])npm\/((?:@[\w.-]+\/)?[\w.-]+?)(?:@([^/,]+))?(?=[/,]|$)/g)) out.push([m2[1], m2[2]?.match(ver)?.[1]]);
    const g = p.match(/\/gh\/[\w.-]+\/([\w.-]+?)(?:@([^/]+))?\//);
    if (g) out.push([g[1], g[2]?.match(ver)?.[1]]);
    if (out.length) return out;
  }
  if (/^(?:unpkg\.com|esm\.sh)$/.test(u.hostname)) {
    const m2 = p.match(/^\/((?:@[\w.-]+\/)?[\w.-]+?)(?:@([^/]+))?(?:\/|$)/);
    if (m2) return [[m2[1], m2[2]?.match(ver)?.[1]]];
  }
  let m = p.match(/\/ajax\/libs\/([\w.@-]+)\/v?(\d[^/]*)\//);
  if (m) return [[m[1], m[2].match(ver)?.[1]]];
  const f = p.split("/").pop();
  if (!/\.(?:m?js|css)$/i.test(f)) return [];
  let b = f.replace(/\.(?:m?js|css)$/i, "").replace(/[.-](?:min|slim\.min|prod|production(?:\.min)?|pkgd(?:\.min)?|bundle\.min|umd\.min)$/i, "").replace(/[.-]min$/i, ""), v, hashed;
  if (m = b.match(/^(.*?)[-._]v?(\d+\.\d+(?:\.\d+){0,2})(?:[-.](?:min|slim|bundle|pack|full))*$/i)) {
    b = m[1];
    v = m[2];
  } else if (m = b.match(/^(.+?)[-.](?=[0-9a-f]*\d)[0-9a-f]{8,}$/i) || b.match(/^(.+?)-(?=[\w-]*[A-Z\d_])[\w-]{8}$/)) {
    b = m[1];
    hashed = true;
  }
  if (!v) v = p.match(/\/v?(\d+\.\d+\.\d+)\/(?:[\w-]+\/){0,2}[^/]+$/)?.[1];
  return [hashed ? [b, v, true] : [b, v]];
}
var under2 = (h, list) => list instanceof RegExp ? list.test(h) : list.split(" ").some((x) => h === x || h.endsWith("." + x));
var TENANTS = "github.io gitlab.io pages.dev workers.dev vercel.app netlify.app herokuapp.com web.app firebaseapp.com onrender.com fly.dev up.railway.app deno.dev replit.app replit.dev glitch.me surge.sh pythonanywhere.com ondigitalocean.app amplifyapp.com azurewebsites.net azurestaticapps.net run.app appspot.com cloudfront.net lovable.app bolt.host blogspot.com wordpress.com tumblr.com wixsite.com webflow.io weebly.com carrd.co framer.app framer.website notion.site myshopify.com mystrikingly.com jimdosite.com ghost.io substack.com readthedocs.io gitbook.io hf.space streamlit.app neocities.org itch.io".split(" ");
var tenant = (h) => TENANTS.find((x) => h.endsWith("." + x)) || "";
var zone = (h) => {
  const t = tenant(h);
  return t ? h.split(".").slice(-t.split(".").length - 1).join(".") : rootOf(h);
};
var brand = (root) => {
  const b = root.split(".")[0];
  return b.length >= 4 ? b : null;
};
var KIND = { script: "Script from ", style: "Style file from ", font: "Font from ", image: "Picture from ", media: "Media from ", frame: "Embedded page from ", form: "A form sends to ", other: "File from ", inline: "Script in the page refers to ", connect: "Page prepares a connection to ", hint: "Page mentions a connection to ", report: "Problem reports are sent to " };
var SCORE = { script: 3, style: 3, font: 3, frame: 3, form: 3, other: 2, media: 3, image: 3, inline: 2, connect: 2, hint: 1, report: 2 };
var common = /^(?:video|videos|typed|animate|anime|choices|parse|lightbox|parallax|sortable|slick|splide|glide|swiper|wow|motion|chart|ol|rive|table|toast|cropper|dropzone|respond|clipboard|matter|particles|masonry|tippy|popper|three|barba|velocity|prototype|underscore|datatables|lazyload|map|alpine|stimulus|turbo|ember|editor|echo|parsley|rx|video\.js|typed\.js|clipboard\.js|choices\.js|particles\.js|animate\.css)$/i;
var SIGNED = { "sessionid:signed": 'Cookie "sessionid" is signed the way Django does it', ":sig": 'Cookie signed with a second ".sig" cookie, as Node.js programs do' };
function detect({ page, headers, cookies = [], host, root, ns = [], mx = [], txt: txt2 = [], spf = [], dmarc = [], cname = [], ip = [], net = null, server: server2 = "", files = {}, code: code2 = [], css = [] }) {
  const F = /* @__PURE__ */ new Map();
  const hit = (s, score, why, version) => {
    const k = s.cat + "|" + s.name;
    let f = F.get(k);
    if (!f) F.set(k, f = { s, max: 0, sum: 0, why: /* @__PURE__ */ new Map(), ver: /* @__PURE__ */ new Map() });
    f.max = Math.max(f.max, score);
    if (!f.why.has(why)) {
      f.why.set(why, score);
      f.sum += score;
    }
    if (version && /^\d/.test(version)) {
      version = version.replace(/\.+$/, "");
      f.ver.set(version, Math.max(f.ver.get(version) || 0, score));
    }
  };
  const bn = brand(root), own3 = /* @__PURE__ */ new Map(), isOwn = (h) => {
    let o = own3.get(h);
    if (o == null) own3.set(h, o = h === host || h === root || h.endsWith("." + root) || !!(bn && zone(h).split(".")[0].includes(bn)));
    return o;
  };
  if (page) {
    const tally = /* @__PURE__ */ new Map(), hinted = /* @__PURE__ */ new Set();
    for (const r of page.res) {
      const mine = isOwn(r.host);
      for (const [s, path] of byHost(r.host)) {
        if (path && !r.path.startsWith(path)) continue;
        let sc = SCORE[r.kind];
        if (r.kind === "hint") {
          if (hinted.has(s)) continue;
          hinted.add(s);
        } else if (!s.a && PLATFORM.has(s.cat) && !mine && /image|media|inline|connect|frame|form/.test(r.kind)) {
          const k = s.name + r.kind, c = (tally.get(k) || 0) + 1;
          tally.set(k, c);
          sc = c >= 3 ? 2 : 1;
        }
        hit(s, sc, KIND[r.kind] + r.host + (path.length > 1 ? path.replace(/\?id=.*/, "") : ""));
      }
      if (r.kind === "script" || r.kind === "style") for (const [lib, v, hashed] of libOf(r.url)) for (const s of LIBS.get(String(lib).toLowerCase()) || []) hit(s, common.test(lib) && (hashed || mine && !v) ? 1 : 3, (r.kind === "script" ? "Script" : "Style") + " file named " + cut(r.path.split("?")[0].split("/").pop() || lib, 50) + " from " + r.host, s.n ? "" : v);
    }
    const files_ = page.res.filter((r) => r.kind !== "hint" && r.kind !== "connect").map((r) => r.path.length > 400 ? { ...r, path: r.path.slice(0, 400) } : r);
    const inPath = ({ s, weak, p }) => {
      const str2 = typeof p === "string";
      let best = null, far = 0;
      for (const r of files_) {
        const m = str2 ? r.path.includes(p) && [] : r.path.match(p);
        if (!m) continue;
        const mine = isOwn(r.host);
        if (!mine && r.kind !== "image" && r.kind !== "inline") far++;
        const sc = weak ? 1 : mine || !PLATFORM.has(s.cat) ? 3 : far >= 3 ? 2 : 1;
        if (!best || sc > best.sc || sc === best.sc && m[1] && !best.v) best = { sc, v: m[1], r };
      }
      if (best) hit(s, best.sc, "File address contains " + (str2 ? p : cut(best.r.path.split("?")[0], 60)) + (isOwn(best.r.host) ? "" : " (on " + best.r.host + ")"), best.v);
    };
    PATHS.all.forEach(inPath);
    for (const id of PATHS.w.find(files_.map((r) => r.path).join("\n")).keys()) PATHS.by.get(id).forEach(inPath);
    const tok = page.tok, clue = (s, t, w) => hit(s, w, t[0] === "{" ? "The page is built with a part named " + t.slice(1, -1) : "Page code contains " + ({ "#": "the id ", ".": "the class ", "<": "the element ", "[": "the attribute " }[t[0]] || "") + cut(t.replace(/^[#.<[]|\]$/g, ""), 50), t === "[ng-version]" ? page.vals["ng-version"] : s.name === "Qwik" ? page.vals["q:version"] : void 0);
    for (const [s, t, w] of TOK) if (tok.has(t)) clue(s, t, w);
    if (TOK_PRE.length) {
      const flat = "\n" + [...tok].join("\n") + "\n";
      for (const [s, t, w] of TOK_PRE) {
        const k = flat.indexOf("\n" + t);
        if (k >= 0) clue(s, flat.slice(k + 1, flat.indexOf("\n", k + 1)), w);
      }
    }
    for (const k in page.meta) for (const [s, re] of META.get(k) || []) for (const v of page.meta[k]) {
      const m = v.match(re);
      if (m) hit(s, 3, `The page's "` + k + '" tag' + (k === "generator" || k === "csrf-param" ? " says " + cut(v, 60) : " is present"), m[1]);
    }
    if (page.comments) for (const [s, re] of NOTE2) {
      const m = page.comments.match(re);
      if (m) hit(s, 3, "A note in the page code says " + cut(m[0], 70), m[1]);
    }
    look(INLINE, page.inline, (c, m) => c.re ? m && hit(c.s, 3, "Script in the page contains " + cut(m[0], 40), m[1]) : hit(c.s, 2, "Script in the page contains " + cut(c.lit, 40)));
    look(STYLE, page.style, (c, m) => m && hit(c.s, 3, "Style code in the page contains " + cut(m[0], 50), m[1]));
  }
  for (const f of css) look(STYLE, f.text, (c, m) => m && hit(c.s, 3, "Style file " + f.name + " contains " + cut(m[0], 50), m[1]));
  for (const f of code2) look(CODE, f.text, (c, m) => {
    if (m) hit(c.s, 3, "The site's script " + f.name + " contains " + cut(m[0], 60), m[1]);
    else if (!c.re || c.lit.length > 6 && !/ v?$|^\.(?:fn\.init|next=)/.test(c.lit)) hit(c.s, 2, "The site's script " + f.name + " contains " + cut(c.lit, 50));
  });
  const head = (k, v) => {
    const l = HEAD2.get(k);
    if (l) for (let [s, re] of l) {
      const good = Array.isArray(re);
      if (good) re = re[0];
      const m = v.match(re);
      if (m) hit(s, good ? 2 : 3, /^(?:server|via|x-powered-by|x-generator|powered-by|x-served-by|x-runtime)$/.test(k) ? 'Server says "' + k + ": " + cut(v, 60) + '"' : 'Server sent the "' + k + '" header' + (k === "link" ? " naming " + cut(m[0], 40) : ""), m[1]);
    }
  };
  if (headers) {
    for (const [k, v] of headers) if (k !== "server" || !/^cloudflare$/i.test(v)) head(k, v);
  }
  if (server2 && !/^cloudflare$/i.test(server2)) head("server", server2);
  if (cookies.length) {
    const named = [...cookies];
    for (const c of cookies) {
      const k = c.indexOf("="), name = k < 0 ? c : c.slice(0, k), v = k < 0 ? "" : c.slice(k + 1).split(";")[0];
      named.push(name);
      if (name === "sessionid" && /^"?[\w-]+:[0-9A-Za-z]{6}:[\w-]{27,43}"?$/.test(v)) named.push("sessionid:signed");
      if (name.endsWith(".sig") && cookies.some((x) => x.startsWith(name.slice(0, -4) + "="))) named.push(":sig");
    }
    for (const c of new Set(named)) {
      for (const [s, w] of COOKIE.get(c) || []) hit(s, w, SIGNED[c] || "Cookie named " + cut(c, 40));
      if (!c.includes("=")) {
        for (const [s, p, w] of COOKIE_PRE) if (c.startsWith(p)) hit(s, w, "Cookie named " + cut(c, 40));
      }
    }
  }
  for (const s of OTHER2) {
    if (s.o && under2(host, s.o)) hit(s, 3, "The address ends in " + s.o.split(" ").find((x) => under2(host, x)));
    const d = s.d;
    if (d) {
      if (d.cname) {
        const x = cname.find((x2) => under2(x2, d.cname));
        if (x) hit(s, 3, "The name " + host + " points to " + x);
      }
      if (d.ip) {
        const x = ip.find((x2) => d.ip.split(" ").some((r) => inRange(x2, r)));
        if (x) hit(s, 3, "Address " + x + " belongs to this service");
      }
      if (net && d.as?.[net.as]) hit(s, d.as[net.as], "Address " + net.ip + " is on the network of " + s.name.replace(/ (?:hosting|\(.*\))$/, "") + " (AS" + net.as + ")");
      if (d.ns) {
        const x = ns.find((x2) => under2(x2, d.ns));
        if (x) hit(s, 3, "Name server " + x);
      }
      if (d.mx) {
        const x = mx.find((x2) => under2(x2, d.mx));
        if (x) hit(s, 3, "Mail goes to " + x);
      }
      if (d.spf) {
        const x = spf.find((x2) => under2(x2, d.spf));
        if (x) hit(s, 3, "Listed as an allowed sender: " + x);
      }
      if (d.dmarc) {
        const x = dmarc.find((x2) => under2(x2, d.dmarc));
        if (x) hit(s, 3, "Email reports go to " + x);
      }
      if (d.txt) {
        const x = txt2.find((x2) => d.txt.test(x2));
        if (x) hit(s, 3, "Text record starting " + cut(x.match(d.txt)[0].replace(/ms\d+/i, "ms…"), 50));
      }
    }
    const f = s.f;
    if (f) {
      if (f.robots && files.robots) {
        const m = files.robots.match(f.robots);
        if (m) hit(s, 2, "robots.txt contains " + cut(m[0], 50));
      }
      if (f.security && files.security && f.security.test(files.security)) hit(s, 3, "security.txt sends reports there");
      if (f.ads && files.ads) {
        const x = files.ads.find((x2) => under2(x2, f.ads));
        if (x) hit(s, 2, "ads.txt names " + x + " as a direct seller");
      }
      if (f.wp && files.wp) {
        const x = files.wp.find((x2) => f.wp.split(" ").includes(x2));
        if (x) hit(s, 3, "WordPress's public index lists " + x);
      }
      if (f.feed && files.feed) {
        const m = files.feed.match(f.feed);
        if (m) hit(s, 3, "The news feed names its generator, version " + m[1], m[1]);
      }
    }
  }
  const va = F.get("server|Varnish");
  if (va && F.has("cdn|Fastly") && !va.ver.size && [...va.why.keys()].every((w) => w.startsWith('Server says "via'))) F.delete("server|Varnish");
  const out = /* @__PURE__ */ new Map();
  for (const f of F.values()) {
    const level = f.max >= 3 || f.max === 2 && f.sum >= 5 ? "certain" : f.sum >= 2 ? "likely" : "possible", top = Math.max(0, ...f.ver.values());
    let v = [...f.ver].filter((x) => x[1] === top).map((x) => x[0]);
    v = v.filter((a) => !v.some((b) => b !== a && b.startsWith(a + ".")));
    out.set(f.s.cat + "|" + f.s.name, { name: f.s.name, cat: f.s.cat, level, versions: v.slice(0, 3), evidence: [...f.why].sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 8), implies: f.s.i });
  }
  const list = [...out.values()].filter((x) => x.level !== "possible");
  for (let q = [...list]; q.length; ) {
    const x = q.shift();
    for (const n of x.implies || []) {
      const s = BYNAME.get(n);
      if (!s) continue;
      const k = s.cat + "|" + n, old = out.get(k);
      if (old && old.level !== "possible") continue;
      const y = { name: n, cat: s.cat, level: "implied", by: x.name, versions: old?.versions || [], evidence: [x.name + " needs or includes it", ...old?.evidence || []], implies: s.i };
      out.set(k, y);
      q.push(y);
    }
  }
  return [...out.values()].map(({ implies, ...x }) => x);
}
var BYNAME = new Map(SIGS.filter((s) => s.cat !== "verify").map((s) => [s.name, s]));
function ended(name, versions, today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10)) {
  const e = EOL[name];
  if (!e) return null;
  if (e[1]["*"]) return e[1]["*"] < today ? { version: "", since: e[1]["*"], source: e[0], retired: true } : null;
  for (const v of versions) {
    const p = v.split(".");
    for (let n = p.length; n; n--) {
      const k = p.slice(0, n).join(".");
      if (!(k in e[1])) continue;
      const d = e[1][k];
      if (!d || d < today) return { version: v, since: d, source: e[0] };
      break;
    }
  }
  return null;
}
function accounts(page) {
  const t = page.inline + "\n" + page.data + "\n" + page.res.filter((r) => r.kind !== "image").map((r) => r.url).join("\n") + "\n" + Object.values(page.meta).flat().filter((x) => x.length < 80).join("\n"), o = [];
  const take = (kind, word, re) => {
    if (!t.includes(word)) return;
    const s = /* @__PURE__ */ new Set();
    for (const m of t.matchAll(re)) {
      if (!/X{4}|0{6}|1234567/.test(m[1]) || /^\d+$/.test(m[1])) s.add(m[1]);
      if (s.size >= 5) break;
    }
    for (const id of s) o.push({ kind, id });
  };
  take("Google Tag Manager", "GTM-", /\b(GTM-[A-Z0-9]{4,9})\b/g);
  take("Google Analytics", "G-", /["'=\s](G-[A-Z0-9]{8,12})\b/g);
  take("Google Analytics (old)", "UA-", /\b(UA-\d{4,10}-\d{1,3})\b/g);
  take("Google Ads", "AW-", /\b(AW-\d{8,12})\b/g);
  take("Google AdSense", "pub-", /\b(?:ca-)?(pub-\d{16})\b/g);
  take("Meta Pixel", "fbq(", /fbq\(\s*['"]init['"]\s*,\s*['"](\d{12,18})['"]/g);
  take("Hotjar", "hjid", /hjid\s*:\s*(\d{5,9})/g);
  take("Microsoft Clarity", "clarity.ms", /clarity\.ms\/tag\/([a-z0-9]{8,12})/g);
  take("Yandex Metrica", "ym(", /\bym\(\s*(\d{6,10})\s*,/g);
  return o.slice(0, 20);
}
function allowed(csp) {
  const names = /* @__PURE__ */ new Set(), hosts = [];
  for (const d of csp.slice(0, 3e4).split(/[;,]/)) {
    const [k, ...v] = d.trim().split(/\s+/);
    if (/^(?:script|frame|child|style|font|connect|img|media|form|default)-?(?:src|action)?(?:-elem)?$/i.test(k || "")) for (const x of v) {
      const m = x.match(/^(?:https?:\/\/|wss?:\/\/)?(\*\.)?([a-z0-9.-]+\.[a-z]{2,})(?::\d+)?(\/.*)?$/i);
      if (m) hosts.push([m[2].toLowerCase(), m[3] || ""]);
    }
  }
  for (const [h, p] of hosts.slice(0, 300)) for (const [s, path] of byHost(h)) if (!path || path.startsWith(p) && p.length > 1 || p.startsWith(path)) names.add(s.cat + "|" + s.name);
  return [...names].map((x) => {
    const [cat, name] = x.split("|");
    return { cat, name };
  });
}
var isHtml = (t) => /^\s*(?:<!--[^]{0,500}?-->\s*)?(?:<!doctype html|<html|<head|<body)/i.test(t.slice(0, 1500));
var plain = async (u, ms = 5e3, cap = 6e4) => {
  const r = await visit(u, { ms, max: 2, cap });
  if (r.status === 404 || r.status === 410) return "";
  if (r.status !== 200) throw new Fail("answered with an error (" + r.status + ")");
  return isHtml(r.body) ? "" : r.body;
};
async function readFront(want) {
  const www = want === zone(want) && !tenant(want) ? "www." + want : null;
  let r = null, why = "";
  for (const [u, ms, max] of [["https://" + want + "/", 9e3, 4], ...www ? [["https://" + www + "/", 5e3, 2]] : [], ["http://" + want + "/", 4e3, 3]]) {
    try {
      r = await visit(u, { ms, max, cap: 55e4 });
      break;
    } catch (e) {
      if (!(e instanceof Fail)) throw e;
      why ||= e.message;
    }
  }
  if (!r) {
    let a = null;
    try {
      a = await dns(want, "A");
    } catch {
    }
    if (a?.status === 3) throw new Fail("The name " + want + " does not exist. Check the spelling.", 404);
    return { r: null, why: why || "did not answer", final: want, froot: zone(want), page: null, use: false, facts: { final: want, url: null, status: 0, title: "", page: "none", wall: "", kind: "" } };
  }
  const final = new URL(r.url).hostname, froot = zone(final), ct = r.headers.get("content-type") || "", page = readPage(r.body, r.url), blocked = wall(r.status, r.headers, r.body, page.title, page.text), failed = !blocked && r.status >= 400, use = !blocked && !failed;
  const csp = use ? (r.headers.get("content-security-policy") || "") + " " + page.csp : "";
  if (use) for (const u of csp.matchAll(/report-(?:uri|to)\s+(https:\/\/[^\s;,]+)/gi)) {
    try {
      const x = new URL(u[1]);
      page.res.push({ kind: "report", url: x.href, host: x.hostname, path: x.pathname });
    } catch {
    }
  }
  const cookies = use ? (r.headers.getSetCookie?.() || []).map((c) => c.split(";")[0].trim()).filter(Boolean) : [];
  return { r, final, froot, page, use, csp, cookies, facts: {
    final,
    url: r.url,
    status: r.status,
    title: use ? page.title : "",
    page: blocked ? "blocked" : failed ? "error" : "read",
    wall: blocked?.by || "",
    kind: ct && !/html|xml/i.test(ct) ? cut(ct.split(";")[0], 40) : "",
    cut: !!(use && r.truncated),
    thin: use && page.text < 200 && page.res.some((x) => x.kind === "script") && ["#root", "#app", "#__next", "#__nuxt", "<app-root", "#svelte", "#main-app", "#mastodon"].some((x) => page.tok.has(x))
  } };
}
var same = (u, base, root) => {
  try {
    const x = new URL(u, base);
    return /^https?:$/.test(x.protocol) && zone(x.hostname) === root ? x.href : null;
  } catch {
    return null;
  }
};
function choose({ page, froot, final }) {
  const b = brand(froot), n = /* @__PURE__ */ new Map();
  for (const x of page.res) if (x.kind === "script") n.set(x.host, (n.get(x.host) || 0) + 1);
  const known = (h) => {
    for (const x of byHost(h)) if (x) return true;
    return false;
  }, mine = page.res.filter((x) => {
    const k = zone(x.host);
    return k === froot || b && k.split(".")[0].includes(b) || !known(x.host) && (n.get(x.host) >= 3 || /\/_next\/static\/|\/_nuxt\/|\/static\/js\/main/.test(x.path));
  });
  const rank = (x) => {
    const f = x.path.split("?")[0].split("/").pop().toLowerCase();
    return /^framework[-.]/.test(f) ? 0 : /^main[-.]/.test(f) ? 1 : /vendor|react-dom|react\.|vue|jquery(?:\.min)?\.js|client-/.test(f) ? 2 : /^(?:app|index|entry|bundle|runtime|common|core|site|global|theme|client)/.test(f) ? 3 : /locale|intl|polyfill|consent|webpack|preload/.test(f) ? 5 : 4;
  };
  const js = mine.filter((x) => x.kind === "script" && !/recaptcha|gtm\.js|\.json|\/cdn-cgi\//.test(x.path)).map((x, i) => [x, rank(x), i]).sort((a, b2) => a[1] - b2[1] || a[2] - b2[2]).slice(0, 7).map((x) => x[0]);
  const good = (x) => /tailwind|bootstrap|main|app|style|index|global/i.test(x.path), st = mine.filter((x) => x.kind === "style").sort((a, b2) => good(b2) - good(a)).slice(0, 1);
  return [...st, ...js].map((x) => x.url);
}
async function readFiles(urls2) {
  const code2 = [], css = [];
  let lost2 = 0;
  await Promise.all(urls2.map(async (u) => {
    try {
      const f = await visit(u, { ms: 7e3, max: 1, cap: 26e4 });
      if (f.status !== 200) throw new Fail("answered with an error");
      if (isHtml(f.body)) return;
      const name = cut(decodeURIComponent(new URL(u).pathname.split("/").pop().replace(/%(?![0-9a-f]{2})/gi, "")), 40);
      (/css/.test(f.headers.get("content-type") || "") || /\.css$/.test(name) ? css : code2).push({ name, text: f.body });
    } catch (e) {
      if (!(e instanceof Fail) && !(e instanceof URIError)) throw e;
      lost2++;
    }
  }));
  return { code: code2, css, lost: lost2 };
}
async function readDomain2(want, final, links2 = {}) {
  const root = zone(want), shared2 = tenant(want), www = want === root && !shared2 ? "www." + want : null, froot = zone(final), base = "https://" + final, files = {};
  const pa = dns(want, "A"), pw = www ? dns(www, "A") : null, pf = final === want ? pa : final === www ? pw : dns(final, "A");
  const { data: N, missed: dm } = await settle({
    a: () => pa,
    ...www ? { awww: () => pw } : {},
    af: () => pf,
    own: () => ownServer(base + "/"),
    net: async () => {
      const ip2 = (await pf.catch(() => null))?.answers.map((a) => a.data).find((x) => /^\d+(\.\d+){3}$/.test(x));
      if (!ip2) return null;
      const l = (await dns(ip2.split(".").slice(0, 3).reverse().join(".") + ".origin.asn.cymru.com", "TXT").catch(() => null))?.answers.map((a) => a.data.split("|").map((x) => x.trim())).filter((x) => /^\d/.test(x[0]) && /\/\d+$/.test(x[1] || "")) || [];
      const as = l.sort((a, b) => b[1].split("/")[1] - a[1].split("/")[1])[0]?.[0].split(" ")[0];
      if (!as) return null;
      const who2 = (await dns("AS" + as + ".asn.cymru.com", "TXT").catch(() => null))?.answers[0]?.data;
      return { ip: ip2, as: +as, name: who2 ? owner(who2) : "" };
    },
    cname: () => dns(www || want, "CNAME"),
    ...shared2 ? {} : { mx: () => dns(root, "MX"), ns: () => dns(root, "NS"), txt: () => dns(root, "TXT"), dmarc: () => dns("_dmarc." + root, "TXT") },
    robots: async () => {
      files.robots = await plain(base + "/robots.txt");
    },
    ads: async () => {
      const t = await plain(base + "/ads.txt", 5e3, 25e4), s = /* @__PURE__ */ new Set();
      for (const m of t.matchAll(/^[ \t]*([a-z0-9.-]+)[ \t]*,[^,\n#]*,[ \t]*direct\b/gim)) s.add(m[1].toLowerCase());
      files.ads = [...s];
    },
    security: async () => {
      files.security = await plain(base + "/.well-known/security.txt", 5e3, 2e4);
    },
    ...links2.wp ? { wp: async () => {
      const t = await plain(links2.wp, 6e3, 9e5), k = t.indexOf('"namespaces":['), m = k < 0 ? "" : t.slice(k, k + 2e4).split("]")[0];
      files.wp = [...m.replaceAll("\\/", "/").matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    } } : {},
    ...links2.feed ? { feed: async () => {
      const x = await visit(links2.feed, { ms: 6e3, max: 1, cap: 2e4 });
      files.feed = x.status === 200 ? x.body.match(/<generator>([^<]{0,200})<\/generator>/)?.[1] || "" : "";
    } } : {}
  });
  const val = (x, f = (a) => a.data) => (x?.answers || []).map(f).map((s) => String(s).toLowerCase().replace(/\.$/, ""));
  const mx = val(N.mx, (a) => a.data.split(/\s+/).pop()).filter(Boolean), ns = val(N.ns), txt2 = (N.txt?.answers || []).map((a) => a.data);
  const spf = txt2.filter((t) => /^v=spf1/i.test(t)).flatMap((t) => [...t.matchAll(/(?:include|redirect|exists|a|mx)[:=]([^\s/]+)/gi)].map((m) => m[1].toLowerCase()));
  const dmarc = (N.dmarc?.answers || []).filter((a) => /^v=dmarc1/i.test(a.data)).flatMap((a) => [...a.data.matchAll(/mailto:[^\s,;@]+@([^\s,;!]+)/gi)].map((m) => m[1].toLowerCase()));
  const A2 = N.af, ip = val(A2).filter((x) => /^\d+(\.\d+){3}$/.test(x)), cname = [.../* @__PURE__ */ new Set([...final === (www || want) ? val(N.cname) : [], ...(A2?.answers || []).map((a) => a.name.toLowerCase()).filter((x) => x !== final)])];
  const dl = { a: "dns_a", awww: "dns_a", af: "dns_a", cname: "dns_a", mx: "dns_mx", ns: "dns_ns", txt: "dns_txt", dmarc: "dns_dmarc" }, missed = [];
  for (const m of dm) {
    const what = dl[m.what] || m.what;
    if (!missed.some((x) => x.what === what)) missed.push({ what, why: m.why });
  }
  return { clues: { host: final, root: froot, ns, mx, txt: txt2, spf, dmarc, cname, ip, net: N.net, server: N.own || "", files }, missed, empty: !mx.length && !ns.length && !txt2.length, robots: "robots" in files, wp: !!files.wp?.length };
}
var ORDER = Object.keys(CATS);
var RANK = { certain: 0, likely: 1, implied: 2, possible: 3 };
var COUNT = new Set(SIGS.map((s) => s.name)).size;
var tidy2 = (list) => list.map((x) => ({ ...x, ended: ended(x.name, x.versions) || void 0 })).sort((a, b) => ORDER.indexOf(a.cat) - ORDER.indexOf(b.cat) || RANK[a.level] - RANK[b.level] || a.name.localeCompare(b.name));
var placeOf = (d) => ({ net: d.clues.net, server: cut(String(d.clues.server || "").replace(/[^\x20-\x7e]/g, "").trim(), 80) });
async function tech(P) {
  const mode = P.get("mode") || "", want = hostOf(P.get("host")), root = zone(want), shared2 = tenant(want);
  if (mode === "files") {
    const urls2 = P.getAll("u").slice(0, 4).filter((u) => u.length < 1500 && /^https?:\/\//.test(u));
    const { code: code2, css, lost: lost2 } = await readFiles(urls2);
    return { body: { tech: tidy2(detect({ code: code2, css, host: want, root })), read: code2.length + css.length, lost: lost2 }, ttl: lost2 ? 300 : 1800 };
  }
  if (mode === "domain") {
    const final = P.get("final") ? hostOf(P.get("final")) : want, links3 = {};
    for (const k of ["wp", "feed"]) links3[k] = P.get(k) && same(P.get(k), "https://" + final + "/", zone(final));
    const d2 = await readDomain2(want, final, links3);
    return { body: { tech: tidy2(detect(d2.clues)), ...placeOf(d2), missed: d2.missed, empty: d2.empty, robots: d2.robots }, ttl: d2.missed.length ? 300 : 1800 };
  }
  const f = await readFront(want), links2 = {};
  if (f.use) {
    for (const k of ["wp", "feed"]) if (f.page.links[k] && (k === "wp" || f.page.res.some((r) => /\/wp-(?:content|includes)\//.test(r.path)))) links2[k] = same(f.page.links[k], f.r.url, f.froot) || void 0;
  }
  const read3 = f.use ? choose(f) : [], missed = f.r ? [] : [{ what: "page", why: f.why }];
  const seen = f.use ? { page: f.page, headers: f.r.headers, cookies: f.cookies } : {};
  const facts = (list) => {
    const have = new Set(list.map((x) => x.name));
    return { host: want, root, shared: shared2, ...f.facts, moved: f.froot !== root, tech: list, permit: f.use ? allowed(f.csp).filter((x) => !have.has(x.name)) : [], ids: f.use ? accounts(f.page) : [], cats: CATS, behind: BEHIND, signatures: COUNT, looked: { files: f.use ? f.page.res.length : 0, cookies: f.cookies?.length || 0 }, missed };
  };
  if (mode === "page") return { body: { ...facts(tidy2(detect({ ...seen, host: f.final, root: f.froot }))), read: read3, links: links2 }, ttl: f.use ? 1800 : 300 };
  const [d, s] = await Promise.all([readDomain2(want, f.final, links2), readFiles(read3)]);
  if (!f.r && d.empty) throw new Fail(want + " " + f.why);
  missed.push(...d.missed);
  const body = facts(tidy2(detect({ ...d.clues, ...seen, code: s.code, css: s.css })));
  Object.assign(body, placeOf(d));
  Object.assign(body.looked, { scripts: s.code.length, styles: s.css.length, lost: s.lost, robots: d.robots, wp: d.wp });
  return { body, ttl: f.use && !missed.length ? 1800 : 300 };
}

// server/wayback.js
var A = "https://web.archive.org";
var CDX = A + "/cdx/search/cdx?";
var UA3 = "Mozilla/5.0 (compatible; Tracepoint/1.0)";
var BUSY = "The Internet Archive is busy or is limiting requests. Wait a minute, then try again.";
var SLOW2 = "The Internet Archive took too long to answer. Try again, or ask for less.";
function target(raw) {
  let v = String(raw || "").trim();
  if (!v || v.length > 2e3) throw new Fail("Enter a website or a full page address, such as example.com/about", 400);
  const m = v.match(/^(?:https?:\/\/)?web\.archive\.org\/web\/[^/]+\/(.+)$/i);
  if (m) v = m[1];
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = "https://" + v;
  const host = hostOf(v), u = new URL(v);
  if (!/^https?:$/.test(u.protocol)) throw new Fail("Enter a web address that starts with http or https", 400);
  if (u.port) throw new Fail("Enter an address without a port number", 400);
  const path = (u.pathname + u.search).replace(/\*/g, "%2A"), home = path === "/";
  return { host, home, url: home ? host + "/" : host + path };
}
var stamp = (s, name = "date") => {
  s = String(s || "").replace(/\D/g, "");
  if (s.length !== 8 && s.length !== 14 || s < "1990" || s > "2100" || isNaN(Date.parse(iso(s)))) throw new Fail("Choose a valid " + name, 400);
  return s;
};
var iso = (t) => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10) || "12"}:${t.slice(10, 12) || "00"}:${t.slice(12, 14) || "00"}Z`;
var GONE = "This site is excluded from the Wayback Machine, usually because its owner asked. The archive will not show its history.";
var own2 = (r) => !!r.headers.get("memento-datetime");
var drop = (r) => r.body?.cancel().catch(() => {
});
async function get(u, signal, ttl = 900) {
  let r;
  try {
    r = await fetch(u, { redirect: "manual", headers: { "user-agent": UA3, accept: "*/*" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-399": ttl, "400-599": 0 } }, signal });
  } catch (e) {
    throw e?.name === "TimeoutError" ? new Fail(SLOW2, 504) : new Fail("The Internet Archive did not answer. It may be limiting requests. Wait a minute, then try again.", 502);
  }
  if ((r.status === 429 || r.status === 503) && !own2(r)) {
    drop(r);
    throw new Fail(BUSY, 429);
  }
  return r;
}
async function bytes(r, cap) {
  const rd = r.body?.getReader(), l = [];
  let n = 0, cut3 = false;
  if (!rd) return { b: new Uint8Array(), cut: cut3 };
  try {
    for (; ; ) {
      const { done, value } = await rd.read();
      if (done) break;
      l.push(value);
      n += value.length;
      if (n >= cap) {
        cut3 = true;
        rd.cancel().catch(() => {
        });
        break;
      }
    }
  } catch {
    if (!n) throw new Fail(SLOW2, 504);
    cut3 = true;
  }
  const b = new Uint8Array(n);
  let i = 0;
  for (const c of l) {
    b.set(c, i);
    i += c.length;
  }
  return { b, cut: cut3 };
}
async function cdx(q, { ms = 2e4, ttl = 900, part: part2 = false, stop } = {}) {
  const time = AbortSignal.timeout(ms), signal = stop ? AbortSignal.any([time, stop]) : time, u = CDX + new URLSearchParams(q);
  let r;
  for (let i2 = 0; ; i2++) {
    r = await get(u, signal, ttl);
    if (r.status < 500 || i2) break;
    drop(r);
    await new Promise((f2) => setTimeout(f2, 700));
  }
  const { b, cut: cut3 } = await bytes(r, 3e6), t = await utf8(b), top = t.slice(0, 3e3);
  if (/AdministrativeAccessControl|Blocked Site/i.test(top)) throw new Fail(GONE, 451);
  if (/RobotAccessControl/i.test(top)) throw new Fail("The archive does not show this site because of the rules in its robots.txt file.", 451);
  if (r.status >= 300) throw Object.assign(new Fail(r.status >= 500 ? "The Internet Archive had a problem of its own. Try again in a minute." : "The Internet Archive did not accept this search (" + r.status + ")."), { code: r.status });
  if (/^\s*</.test(top)) throw new Fail(BUSY, 429);
  if (cut3 && !part2) throw new Fail(SLOW2, 504);
  const rows = [], f = q.find((x) => x[0] === "fl")[1].split(","), n = f.length, at = f.indexOf("timestamp");
  let key = null, i = 0, odd = 0;
  while (i < t.length) {
    let e = t.indexOf("\n", i);
    if (e < 0) {
      if (cut3) break;
      e = t.length;
    }
    const s = t.slice(i, t.charCodeAt(e - 1) === 13 ? e - 1 : e);
    i = e + 1;
    if (!s) {
      const k = t.slice(i).trim();
      if (rows.length && k && !k.includes("\n")) key = k;
      break;
    }
    const p = n === 2 ? [s.slice(0, s.indexOf(" ")), s.slice(s.indexOf(" ") + 1)] : s.split(" ");
    if (p.length === n && p[at].length === 14 && p[at] > "1990" && p[at] < "2100") rows.push(p);
    else odd++;
  }
  if (odd && !rows.length) throw new Fail("The Internet Archive sent an answer that could not be read. Try again in a minute.");
  if (cut3 && !rows.length) throw new Fail(SLOW2, 504);
  return { rows, key, cut: cut3 };
}
var plainKey = (k) => {
  if (!k) return [];
  if (k.length > 4e3) throw new Fail("That list cannot be continued. Load it again.", 400);
  try {
    return [["resumeKey", decodeURIComponent(k.replace(/\+/g, " "))]];
  } catch {
    throw new Fail("That list cannot be continued. Load it again.", 400);
  }
};
var exact = (t) => [["url", t.url], ["matchType", "exact"]];
var snap = (r) => r && { ts: r[0], status: r[1], type: r[2] };
async function overview(t) {
  const l = new AbortController(), q = (n) => cdx([...exact(t), ["fl", "timestamp,statuscode,mimetype"], ["limit", String(n)]], { ms: 18e3, stop: l.signal }).then((o) => snap(o.rows[0]) || null);
  let id;
  const ends2 = [q(1), q(-1)];
  ends2.forEach((p) => p.then((v) => {
    if (v) id ??= setTimeout(() => l.abort(new DOMException("", "TimeoutError")), 7e3);
  }, () => {
  }));
  const [a, b] = await Promise.allSettled(ends2);
  clearTimeout(id);
  if (a.reason && b.reason) throw a.reason;
  const first2 = a.value || null, latest = b.value || null, missed = [], none = !a.reason && !b.reason && !first2 && !latest;
  const why = (x) => x.reason ? x.reason.status === 429 ? "could not be checked because the archive is busy" : "could not be checked" : "could not be checked because the archive sent an empty answer";
  if (!none) {
    if (!first2) missed.push({ what: "First snapshot", why: why(a) });
    if (!latest) missed.push({ what: "Latest snapshot", why: why(b) });
  }
  return { body: { ...t, first: first2, latest, none, missed }, ttl: missed.length ? 0 : none ? 300 : 900 };
}
var ALL = 1e4;
var plus = (d, n) => new Date(Date.parse(iso(d)) + n * 864e5).toISOString().slice(0, 10).replace(/-/g, "");
async function calendar(t, P) {
  const from = P.get("from") ? stamp(P.get("from"), "start date").slice(0, 8) : "", until = /^\d{14}$/.test(P.get("until") || "") ? P.get("until").slice(0, 8) : "", to = from && P.get("step") === "year" ? from.slice(0, 4) + "1231" : "";
  const { rows, key, cut: cut3 } = await cdx([...exact(t), ["fl", "timestamp,statuscode"], ...from ? [["from", from], ...to ? [["to", to]] : [], ["collapse", "timestamp:8"]] : [], ["limit", String(ALL)], ["showResumeKey", "true"]], { ms: 22e3, part: true });
  const M = {}, last = rows.at(-1)?.[0].slice(0, 8) || "";
  let day = "", days = 0;
  for (const [ts, s] of rows) {
    const d = ts.slice(0, 8), m = M[d.slice(0, 6)] ||= [0, from ? null : 0, 0];
    if (d !== day) {
      day = d;
      days++;
      m[0]++;
    }
    if (!from) m[1]++;
    if (s >= "400") m[2]++;
  }
  let next = null, short = false;
  if (key || cut3) next = plus(last, 1);
  else if (to && until > to) next = plus(to, 1);
  else if (until && last < until) {
    if (last) next = plus(last, 1);
    else short = true;
  }
  if (next && until && next > until) next = null;
  const whole2 = !from && !key && !cut3 && !next && !short;
  if (!whole2 && !from && last) M[last.slice(0, 6)][1] = null;
  return { body: { months: M, days, seen: from ? null : rows.length, whole: whole2, next, short }, ttl: cut3 || short ? 0 : 900 };
}
async function month(t, P) {
  const m = String(P.get("m") || "");
  if (!/^(19|20)\d\d(0[1-9]|1[0-2])$/.test(m)) throw new Fail("Choose a month", 400);
  const { rows, key } = await cdx([...exact(t), ["from", m], ["to", m], ["fl", "timestamp,statuscode,mimetype,digest,length,original"], ["limit", "500"], ["showResumeKey", "true"], ...plainKey(P.get("key"))]);
  return { body: { month: m, rows: rows.map((r) => ({ ts: r[0], status: r[1], type: r[2], digest: r[3], size: +r[4] || null, url: r[5] })), key }, ttl: 900 };
}
async function changes(t, P) {
  const { rows, key } = await cdx([...exact(t), ["fl", "timestamp,digest,statuscode,mimetype,length"], ["collapse", "digest"], ["limit", "3000"], ["showResumeKey", "true"], ...plainKey(P.get("key"))], { ms: 22e3 });
  return { body: { rows: rows.map((r) => [r[0], r[1].slice(0, 12), r[2], r[3], +r[4] || 0]), key }, ttl: 900 };
}
var inArchive = (u) => u.hostname === "web.archive.org" && !u.port && !u.username && u.pathname.startsWith("/web/");
var part = (u) => {
  const m = u.href.match(/\/web\/(\d{4,14})(?:[a-z]{2}_)?\/(.+)$/);
  return m ? { ts: m[1], url: m[2] } : {};
};
var copyUrl = (ts, url) => new URL(A + "/web/" + ts + "id_/" + (/^https?:\/\//i.test(url) ? url : "http://" + url));
var when2 = (r) => {
  const d = new Date(r.headers.get("memento-datetime") || NaN);
  return isNaN(d) ? "" : d.toISOString().replace(/\D/g, "").slice(0, 14);
};
async function refusal(r, hops) {
  const h = r.headers.get("x-archive-wayback-runtime-error") || "", t = h || r.status === 404 ? "" : await utf8((await bytes(r, 3e4).catch(() => ({ b: new Uint8Array() }))).b);
  drop(r);
  if (/AdministrativeAccessControl/i.test(h) || /URL has been excluded/i.test(t)) return new Fail(GONE, 451);
  if (/RobotAccessControl/i.test(h)) return new Fail("The archive does not show this page because of the rules in the site's robots.txt file.", 451);
  if (r.status === 404) return hops.length ? new Fail(`On ${iso(hops[0].ts).slice(0, 10)} this address sent visitors to ${hops.at(-1).to.slice(0, 300)}, and the archive has no copy of that page. Try another date.`, 404) : new Fail("The archive has no copy of this page", 404);
  if (r.status === 403) return new Fail("The archive does not allow this copy to be read", 403);
  if (r.status < 400) return new Fail(BUSY, 429);
  return new Fail("The Internet Archive could not open that copy. Try another date.");
}
async function plain2(o) {
  if (o.b[0] !== 31 || o.b[1] !== 139 || typeof DecompressionStream === "undefined") return o;
  try {
    const x = await bytes(new Response(new Blob([o.b]).stream().pipeThrough(new DecompressionStream("gzip"))), 4e5);
    return { b: x.b, cut: o.cut || x.cut };
  } catch {
    return o;
  }
}
async function memento(ts, url, { signal, body = true, follow = true, max = 5 }) {
  let u = copyUrl(ts, url), hops = [];
  const seen = /* @__PURE__ */ new Set();
  for (let i = 0; ; i++) {
    if (!inArchive(u) || u.protocol !== "https:") throw new Fail("The archive sent us somewhere we will not follow");
    if (seen.has(u.href)) throw new Fail("That archived copy redirects in a circle. Try another date.");
    seen.add(u.href);
    const r = await get(u.href, signal, 86400), loc = r.headers.get("location"), real = own2(r), at = part(u);
    at.ts = when2(r) || at.ts;
    if (loc && r.status >= 300 && r.status < 400) {
      drop(r);
      let to;
      try {
        to = new URL(loc, u);
      } catch {
        throw new Fail("That archived copy has a broken redirect");
      }
      if (to.hostname === "web.archive.org" && to.protocol === "http:") to.protocol = "https:";
      const p = part(to);
      if (real) {
        hops.push({ ts: at.ts, from: at.url, to: p.url || to.href, status: r.status });
        if (!follow) return { ts: at.ts, url: at.url, status: r.status, to: p.url || to.href, hops };
      }
      if (i >= max) throw new Fail("That archived copy redirects too many times");
      if (!inArchive(to)) throw new Fail("The archive sent us somewhere we will not follow");
      u = p.ts ? copyUrl(p.ts, p.url) : to;
      continue;
    }
    if (!real) throw await refusal(r, hops);
    const o = { ts: at.ts, url: at.url, status: r.status, type: (r.headers.get("content-type") || "").toLowerCase(), hops };
    if (body) Object.assign(o, await plain2(await bytes(r, 4e5)));
    else drop(r);
    return o;
  }
}
async function closest(t, P) {
  const d = stamp(P.get("date")), want = d.length === 8 ? d + "120000" : d, signal = AbortSignal.timeout(16e3);
  let o = null;
  const r = await get(copyUrl(want, t.url).href, signal, 86400), loc = r.headers.get("location");
  if (own2(r)) o = { ts: when2(r) || want };
  else if (loc) try {
    const p = part(new URL(loc, A));
    if (p.ts?.length === 14) o = { ts: p.ts };
  } catch {
  }
  if (!o && r.status !== 404) throw await refusal(r, []);
  drop(r);
  if (!o) return { body: { want, found: null }, ttl: 300 };
  return { body: { want, found: o.ts, days: Math.round((Date.parse(iso(o.ts)) - Date.parse(iso(want))) / 864e5) }, ttl: 900 };
}
var ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", copy: "©", reg: "®", trade: "™", mdash: "—", ndash: "–", hellip: "…", laquo: "«", raquo: "»", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bull: "•", middot: "·", euro: "€", pound: "£", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", uuml: "ü", ouml: "ö", auml: "ä", szlig: "ß", ntilde: "ñ", oacute: "ó", aacute: "á", iacute: "í", uacute: "ú", times: "×", rarr: "→", larr: "←", shy: "", zwnj: "" };
var ent2 = (s) => s.includes("&") ? s.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (m, e) => {
  if (e[0] !== "#") return ENT[e] ?? ENT[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 8 && n < 1114112 ? String.fromCodePoint(n) : "";
}) : s;
var clean2 = (s) => ent2(s).replace(/\s+/g, " ").trim();
var attrs = (s) => {
  const o = {};
  for (const m of s.matchAll(/([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) o[m[1].toLowerCase()] ??= ent2(m[2] ?? m[3] ?? m[4] ?? "").trim();
  return o;
};
var INLINE2 = new Set("a abbr b bdi bdo big cite code data dfn em font i ins del kbd label mark nobr q s samp small span strike strong sub sup time tt u var wbr img".split(" "));
var RAW2 = /* @__PURE__ */ new Set(["script", "style", "noscript", "template", "svg", "select", "textarea", "iframe", "object"]);
var WANT = /* @__PURE__ */ new Set(["a", "area", "meta", "base", "link", "script", "img", "iframe", "frame", "embed", "source"]);
async function charset(b, type) {
  let c = type.match(/charset\s*=\s*["']?([\w-]+)/)?.[1];
  if (!c) c = new TextDecoder("latin1").decode(b.subarray(0, 3e3)).match(/<meta[^>]{0,200}charset\s*=\s*["']?([\w-]+)/i)?.[1];
  if (c && !/^utf-?8$/i.test(c)) try {
    return new TextDecoder(c).decode(b);
  } catch {
  }
  const s = await utf8(b);
  return c || !s.includes("�") ? s : new TextDecoder("windows-1252").decode(b);
}
function read(html, pageUrl) {
  const o = { title: "", description: "", site: "", lang: "", heads: [], blocks: [], links: /* @__PURE__ */ new Map(), outs: /* @__PURE__ */ new Map(), loads: /* @__PURE__ */ new Set(), ids: /* @__PURE__ */ new Set() };
  let i = 0, buf = "", head = null, title = false, n = html.length, linkHost = "";
  try {
    linkHost = rootOf(new URL(/^https?:/i.test(pageUrl) ? pageUrl : "http://" + pageUrl).hostname);
  } catch {
  }
  let base = /^https?:/i.test(pageUrl) ? pageUrl : "http://" + pageUrl;
  const flush = () => {
    const s = clean2(buf);
    buf = "";
    if (s.length > 1 && /[\p{L}\p{N}]/u.test(s) && o.blocks.length < 4e3) {
      o.blocks.push(s);
      if (head && o.heads.length < 300) o.heads.push(s);
    }
  };
  const abs = (v) => {
    if (!v || v.length > 2e3 || /^(javascript|mailto|tel|data|about|#)/i.test(v)) return null;
    try {
      const u = new URL(v.replace(/^(?:https?:)?\/\/web\.archive\.org\/web\/\d+(?:[a-z]{2}_)?\//i, ""), base);
      return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u : null;
    } catch {
      return null;
    }
  };
  let near2 = "";
  const away = (u) => {
    if (u.hostname === near2) return false;
    if (rootOf(u.hostname) !== linkHost) return true;
    near2 = u.hostname;
    return false;
  };
  while (i < n) {
    const lt = html.indexOf("<", i);
    if (lt < 0) {
      buf += html.slice(i);
      break;
    }
    if (lt > i) {
      const s = html.slice(i, lt);
      if (title) o.title += s;
      else buf += s;
    }
    if (html.startsWith("<!--", lt)) {
      const e2 = html.indexOf("-->", lt + 4);
      if (e2 < 0) break;
      i = e2 + 3;
      continue;
    }
    const m = /^<(\/?)([a-z][a-z0-9:-]*)|^<[!?]/i.exec(html.slice(lt, lt + 40));
    if (!m) {
      if (title) o.title += "<";
      else buf += "<";
      i = lt + 1;
      continue;
    }
    let e = html.indexOf(">", lt + 1);
    if (e < 0) break;
    if (html[e - 1] !== '"' && html[e - 1] !== "'" && e - lt < 2e4 && html.slice(lt, e).search(/["']/) >= 0) {
      let qt = 0, lim = Math.min(n, lt + 2e4), x = -1;
      for (let j = lt + 1; j < lim; j++) {
        const c = html.charCodeAt(j);
        if (qt) {
          if (c === qt) qt = 0;
        } else if ((c === 34 || c === 39) && html[j - 1] === "=") qt = c;
        else if (c === 62) {
          x = j;
          break;
        }
      }
      if (x > 0) e = x;
    }
    i = e + 1;
    if (!m[2]) continue;
    const close = !!m[1], t = m[2].toLowerCase();
    if (t === "title" && !o.blocks.length) {
      title = !close && !o.title;
      continue;
    }
    if (!INLINE2.has(t)) {
      flush();
      if (/^h[1-6]$/.test(t)) head = close ? null : t;
    } else if (t === "img" || t === "a" && !close && /[\p{L}\p{N}]$/u.test(buf.slice(-2))) buf += " ";
    if (!close && WANT.has(t)) {
      const a = attrs(html.slice(lt, Math.min(e, lt + 6e3)));
      if (t === "base") {
        const u = abs(a.href);
        if (u) base = u.href;
      } else if (t === "meta") {
        const k = (a.name || a.property || "").toLowerCase(), v = clean2(a.content || "").slice(0, 600);
        if (k === "description") o.description = v;
        else if (k === "og:description") o.description ||= v;
        else if (k === "generator") o.site = v.slice(0, 120);
      } else if (t === "a" || t === "area") {
        const u = abs(a.href);
        if (u && o.links.size < 1500) {
          const k = u.hostname.replace(/^www\./, "") + (u.pathname.replace(/\/$/, "") || "/") + u.search;
          if (!o.links.has(k)) o.links.set(k, u.href);
          if (away(u)) o.outs.set(u.hostname.replace(/^www\./, ""), 1);
        }
      } else {
        const u = abs(a.src || (t === "link" && /stylesheet|preload|preconnect|dns-prefetch/i.test(a.rel || "") ? a.href : ""));
        if (u && away(u) && o.loads.size < 400) o.loads.add(u.hostname);
      }
    }
    if (!close && RAW2.has(t) && html[e - 1] !== "/") {
      const re = new RegExp("</" + t, "gi");
      re.lastIndex = i;
      const x = re.exec(html);
      if (!x) {
        if (t === "script") ids(html.slice(i), o.ids);
        break;
      }
      if (t === "script") ids(html.slice(i, x.index), o.ids);
      i = x.index;
    }
  }
  flush();
  ids([...o.loads].join(" "), o.ids);
  o.title = clean2(o.title).slice(0, 300);
  return o;
}
var ids = (s, set2) => {
  for (const m of s.slice(0, 3e5).matchAll(/\b(UA-\d{4,10}-\d{1,3}|G-[A-Z0-9]{8,12}|GTM-[A-Z0-9]{5,8}|AW-\d{8,12}|(?:ca-)?pub-\d{14,18})\b/g)) if (set2.size < 40) set2.add(m[1]);
};
async function copy(t, P) {
  const d = stamp(P.get("ts")), m = await memento(d.length === 8 ? d + "120000" : d, t.url, { signal: AbortSignal.timeout(23e3) }), day = iso(m.ts).slice(0, 10);
  if (!/html|xml|text\/plain|^$/.test(m.type)) throw new Fail("The copy from " + day + " is a file (" + m.type.split(";")[0].slice(0, 60) + "), and only web pages can be compared", 422);
  if (!m.b.length) throw new Fail("The copy from " + day + " is empty. Try another date.", 422);
  const s = await charset(m.b, m.type), p = /plain/.test(m.type) ? { ...read("", m.url), blocks: s.split("\n", 4e3).map(clean2).filter(Boolean) } : read(s, m.url), short = (l) => l.map((x) => x.length > 600 ? x.slice(0, 600) + "…" : x);
  return { body: { ts: m.ts, url: m.url, status: m.status, cut: m.cut, redirects: m.hops, title: p.title, description: p.description, builtWith: p.site, blocks: short(p.blocks), heads: short(p.heads), links: [...p.links], outs: [...p.outs.keys()], loads: [...p.loads], ids: [...p.ids] }, ttl: 86400 };
}
var spread = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]);
async function pool2(l, n, f) {
  const o = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => {
    while (i < l.length) {
      const k = i++;
      try {
        o[k] = await f(l[k]);
      } catch (e) {
        if (!(e instanceof Fail)) console.log("domain tool bug in wayback", e?.stack);
        o[k] = null;
      }
    }
  }));
  return o;
}
async function redirects(t) {
  const { rows, key, cut: cut3 } = await cdx([...exact(t), ["fl", "timestamp,original,statuscode"], ["filter", "statuscode:3.."], ["collapse", "timestamp:6"], ["limit", "400"], ["showResumeKey", "true"]], { ms: 13e3, part: true });
  const pick2 = spread(rows, 14), signal = AbortSignal.timeout(1e4), got = await pool2(pick2, 5, (r) => memento(r[0], r[1], { signal, body: false, follow: false }));
  const root = rootOf(t.host), norm = (u) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/:(80|443)(?=\/|$)/, "").replace(/\/$/, "").toLowerCase(), out = [];
  let failed = 0;
  got.forEach((g, i) => {
    if (!g?.to) {
      failed++;
      return;
    }
    const from = pick2[i][1], p = out.at(-1);
    if (p && p.to === g.to) {
      p.last = g.ts;
      p.seen++;
      return;
    }
    let kind = "same website";
    try {
      const h = new URL(g.to).hostname;
      kind = rootOf(h) !== root ? "another website" : norm(from) === norm(g.to) ? "only the http, https or www part" : "same website";
    } catch {
    }
    out.push({ first: g.ts, last: g.ts, from, to: g.to.slice(0, 1e3), status: g.status, kind, seen: 1 });
  });
  return { body: { months: rows.length, more: !!key || cut3, checked: pick2.length, failed, rows: out }, ttl: failed ? 300 : 3600 };
}
var ext = (s) => `original:(?i).*\\.(${s})([?#].*)?`;
var KIND2 = {
  all: () => [],
  pages: () => [["filter", "mimetype:text/html"], ["filter", "statuscode:200"]],
  docs: () => [["filter", ext("pdf|docx?|xlsx?|pptx?|pps|odt|ods|odp|rtf|csv|epub|ps")]],
  data: () => [["filter", ext("zip|rar|7z|tar|gz|tgz|bz2|sql|db|bak|old|json|xml|yml|yaml|log|txt|ini|conf|exe|dmg|apk|iso")]],
  site: () => [["filter", "original:(?i).*/(robots\\.txt|sitemap[^/]*\\.(xml|gz|txt)|security\\.txt|humans\\.txt|ads\\.txt|llms\\.txt|crossdomain\\.xml|favicon\\.ico|rss|feed|[^/]*\\.rss)/?([?#].*)?"]]
};
var bare2 = (t) => t.host.replace(/^www\./, "");
var rev = (t) => bare2(t).split(".").reverse().join(",");
var whole = (t) => [["url", bare2(t)], ["matchType", "domain"]];
async function parts(t, ms) {
  try {
    const r = await get(CDX + new URLSearchParams([...whole(t), ["showNumPages", "true"]]), AbortSignal.timeout(ms));
    if (!r.ok) {
      drop(r);
      return null;
    }
    const m = /^\s*(\d{1,7})\s*$/.exec(new TextDecoder().decode((await bytes(r, 1e3)).b));
    return m ? +m[1] : null;
  } catch (e) {
    if (e.status === 429) throw e;
    return null;
  }
}
async function urls(t, P) {
  const k = P.get("type") || "all", t0 = Date.now(), left = () => 23e3 - (Date.now() - t0);
  if (!Object.hasOwn(KIND2, k)) throw new Fail("Choose a type from the list", 400);
  const has = String(P.get("has") || "").trim().slice(0, 60), q = has ? [["filter", "original:(?i).*" + has.replace(/[^\p{L}\p{N}_/-]/gu, (c) => "\\" + c) + ".*"]] : [], num = (s) => /^\d{1,7}$/.test(s || "") ? +s : null;
  let page = num(P.get("page")), n = num(P.get("parts")), key = P.get("key");
  if (page == null && !key) {
    n = await parts(t, 7e3);
    if (n > 1) page = 0;
  }
  const ask3 = (p) => cdx([...whole(t), ["fl", "original,timestamp,mimetype,statuscode"], ["collapse", "urlkey"], ...KIND2[k](t), ...q, ["limit", "1000"], ["showResumeKey", "true"], ...p == null ? [] : [["page", String(p)]], ...plainKey(key)], { ms: left(), part: true });
  const rows = [];
  let next = null, short = false;
  for (let i = 0; ; i++) {
    let o;
    try {
      o = await ask3(page);
    } catch (e) {
      if (page === 0 && !i && e.code === 400) {
        page = n = null;
        continue;
      }
      if (!i || page == null) throw e;
      next = { page, parts: n };
      break;
    }
    rows.push(...o.rows);
    key = null;
    if (o.key) {
      next = { key: o.key, ...page == null ? {} : { page, parts: n } };
      break;
    }
    if (o.cut) short = true;
    if (page == null || ++page >= n) break;
    if (rows.length >= 200 || i >= 3 || left() < 9e3) {
      next = { page, parts: n };
      break;
    }
  }
  return { body: { domain: bare2(t), type: k, rows: rows.map((r) => [r[0].slice(0, 1500).replace(/^(https?:\/\/[^/:]+):(80|443)(?=\/|$)/, "$1"), r[1], r[2], r[3]]), next, parts: n, short }, ttl: short ? 0 : 900 };
}
async function subs(t, P) {
  const R2 = rev(t) + ",", t0 = Date.now(), H = /* @__PURE__ */ new Map();
  let at = String(P.get("key") || "").slice(0, 400) || R2, next = null, used = 0;
  if (!at.startsWith(R2)) throw new Fail("That list cannot be continued. Load it again.", 400);
  while (used < 4) {
    used++;
    const left = 23e3 - (Date.now() - t0);
    let o;
    const ask3 = (s) => cdx([...whole(t), ["fl", "urlkey,timestamp"], ["filter", "urlkey:" + R2 + ".*"], ["filter", "!urlkey:" + R2 + "www\\).*"], ["collapse", "urlkey:" + (R2.length + 16)], ["limit", "2000"], ["showResumeKey", "true"], ...s ? [["resumeKey", s]] : []], { ms: left, part: true });
    try {
      o = await ask3(at);
    } catch (e) {
      if (used === 1 && at === R2 && e.code >= 400 && e.code < 500) {
        used++;
        o = await ask3("");
      } else if (used === 1) throw e;
      else {
        next = at;
        break;
      }
    }
    let last = "";
    for (const [k, ts] of o.rows) {
      const i = k.indexOf(")");
      if (i < 0 || !k.startsWith(R2)) continue;
      last = k.slice(0, i);
      const h = last.split(",").reverse().join(".").replace(/:\d+$/, ""), x = H.get(h);
      if (!x) H.set(h, ts);
      else if (ts < x) H.set(h, ts);
    }
    const to = last + "*";
    if (!last || to <= at && at !== R2) {
      next = null;
      break;
    }
    at = to;
    next = to;
    if (23e3 - (Date.now() - t0) < 8e3) break;
  }
  return { body: { domain: bare2(t), hosts: [...H], next }, ttl: 900 };
}
async function robots(t) {
  const u = t.host + "/robots.txt", { rows, key, cut: cut3 } = await cdx([["url", u], ["matchType", "exact"], ["fl", "timestamp,original"], ["filter", "statuscode:200"], ["collapse", "digest"], ["limit", "1500"], ["showResumeKey", "true"]], { ms: 13e3, part: true });
  const pick2 = spread(rows, 10), signal = AbortSignal.timeout(1e4), got = await pool2(pick2, 5, (r) => memento(r[0], r[1], { signal })), R2 = /* @__PURE__ */ new Map(), vers = [];
  let failed = 0, html = 0;
  for (const g of got) {
    if (!g) {
      failed++;
      continue;
    }
    const s = await charset(g.b.subarray(0, 6e4), g.type);
    if (/html/.test(g.type) || /^\s*</.test(s)) {
      html++;
      continue;
    }
    vers.push(g.ts);
    for (const line of s.split(/\r\n?|\n/, 3e3)) {
      const m = /^\s*(disallow|allow|sitemap)\s*:\s*(\S.*?)\s*(?:#.*)?$/i.exec(line.slice(0, 600));
      if (!m) continue;
      const kind = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), k = kind + " " + m[2], o = R2.get(k);
      if (o) o.last = g.ts;
      else if (R2.size < 3e3) R2.set(k, { kind, path: m[2], first: g.ts, last: g.ts });
    }
  }
  const end = vers.at(-1), l = [...R2.values()].map((r) => ({ ...r, now: r.last === end })).sort((a, b) => a.now - b.now || (a.last < b.last ? 1 : -1));
  return { body: { url: u, versions: rows.length, more: !!key || cut3, checked: pick2.length, failed, html, read: vers, total: l.length, rules: l.slice(0, 600) }, ttl: failed ? 300 : 3600 };
}
var MODE = { overview, calendar, month, changes, redirects, urls, subs, robots, closest, copy };
async function wayback(P) {
  const t = target(P.get("url") || P.get("host")), m = P.get("mode") || "overview";
  if (!Object.hasOwn(MODE, m)) throw new Fail("Unknown request", 400);
  return MODE[m](t, P);
}

// server/webcheck.js
var LIMIT2 = 40;
var TOTAL = 22e3;
var UA4 = "Mozilla/5.0 (compatible; Tracepoint/1.0)";
var cut2 = (s, n = 200) => {
  s = String(s ?? "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};
var uniq2 = (a) => [...new Set(a)];
var plural = (n, s, p = s + "s") => n + " " + (n === 1 ? s : p);
async function read2(r, cap) {
  let truncated = false, n = 0;
  if (!r.body) return { body: "", truncated };
  const rd = r.body.getReader(), l = [];
  try {
    for (; ; ) {
      const { done, value } = await rd.read();
      if (done) break;
      l.push(n + value.length > cap ? value.subarray(0, cap - n) : value);
      n += value.length;
      if (n >= cap) {
        truncated = true;
        rd.cancel().catch(() => {
        });
        break;
      }
    }
  } catch {
    truncated = true;
  }
  return { body: await utf8(l), truncated };
}
function network() {
  let left = LIMIT2, live = 0;
  const line = [], end = Date.now() + TOTAL;
  const run = async (f, ms) => {
    if (left <= 0) throw new Fail("was left out to stay within our limit");
    left--;
    if (live >= 6) await new Promise((r) => line.push(r));
    else live++;
    try {
      const t = Math.min(ms, end - Date.now());
      if (t < 200) throw new Fail("was left out because the check ran out of time");
      return await f(t);
    } finally {
      const n = line.shift();
      n ? n() : live--;
    }
  };
  const get2 = (u, o = {}) => run((ms) => api(u, { ...o, ms }), o.ms || 8e3);
  const small = (u, { ms, cap = 4e5 }) => run(async (t) => {
    let r;
    try {
      r = await fetch(u, { headers: { "user-agent": UA4, accept: "application/json" }, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 3600, "404": 60, "400-403": 0, "405-599": 0 } }, signal: AbortSignal.timeout(t) });
    } catch (e) {
      throw new Fail(e?.name === "TimeoutError" ? "took too long to answer" : "did not answer");
    }
    if (!r.ok) {
      r.body?.cancel().catch(() => {
      });
      throw new Fail(r.status === 429 ? "limit reached, try again later" : "answered with an error (" + r.status + ")");
    }
    const x = await read2(r, cap);
    if (x.truncated) throw new Fail("sent too much to read");
    try {
      return JSON.parse(x.body);
    } catch {
      throw new Fail("sent an unreadable answer");
    }
  }, ms);
  const dns2 = async (name, type) => {
    const q = `name=${encodeURIComponent(name)}&type=${type}&do=1`;
    let d;
    try {
      d = await get2("https://cloudflare-dns.com/dns-query?" + q, { ms: 5e3, ttl: 120, headers: { accept: "application/dns-json" } });
    } catch {
      d = await get2("https://dns.google/resolve?" + q, { ms: 5e3, ttl: 120 });
    }
    if (d.Status !== 0 && d.Status !== 3 && d.Status !== 2) throw new Fail("gave an error");
    return { status: d.Status, ad: !!d.AD, list: (d.Answer || []).filter((a) => a.type === RR[type]).map((a) => {
      const s = String(a.data ?? "");
      return type === "TXT" ? [...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, "$1")).join("") || s : s;
    }) };
  };
  const more = () => left > 0 && !!left--;
  return { run, get: get2, dns: dns2, small, more };
}
var records2 = async (net, name, type) => {
  const r = await net.dns(name, type);
  if (r.status === 2) throw new Fail("could not be read");
  return r.list;
};
async function walk(net, start, { max = 6, ms = 9e3, cap = 3e5, upTo = false, follow = true } = {}) {
  const hops = [], out = (o = {}) => ({ hops, ...o }), end = Date.now() + ms;
  let url = new URL(start);
  for (; ; ) {
    if (!/^https?:$/.test(url.protocol) || !isHost(url.hostname) || url.port || url.username) return out({ error: "sent us somewhere we will not follow" });
    if (upTo && hops.length && url.protocol === "https:") return out({ next: url.href });
    if (hops.length >= max) return out({ error: "redirects too many times" });
    let step;
    try {
      step = await net.run(async (t) => {
        const t0 = Date.now(), r = await ask(url.href, { redirect: "manual", headers: { "user-agent": UA4, accept: "text/html,application/xhtml+xml,*/*;q=.8", "accept-language": "en" }, signal: AbortSignal.timeout(t) }, net.more);
        const time = Date.now() - t0, to = r.headers.get("location"), moved = to && r.status >= 300 && r.status < 400;
        hops.push({ url: cut2(url.href, 400), status: r.status, ms: time });
        if (moved) {
          r.body?.cancel().catch(() => {
          });
          return { to };
        }
        const { body, truncated } = await read2(r, cap);
        return { r, body, truncated, time };
      }, Math.max(200, end - Date.now()));
    } catch (e) {
      return out({ error: e instanceof Fail ? e.message : e?.name === "TimeoutError" ? "took too long to answer" : "did not answer", slow: e instanceof Fail || e?.name === "TimeoutError", at: url.href });
    }
    if (step.to) {
      if (!follow) return out({ error: "redirects" });
      try {
        url = new URL(step.to, url);
      } catch {
        return out({ error: "sent a broken redirect" });
      }
      continue;
    }
    return out({ url: url.href, status: step.r.status, headers: step.r.headers, body: step.body, truncated: step.truncated, ms: step.time });
  }
}
async function file(net, u, cap = 1e5) {
  const r = await walk(net, u, { max: 3, ms: 6e3, cap });
  if (r.error) throw new Fail(r.error);
  if (r.status === 404 || r.status === 410) return null;
  if (r.status >= 400) throw new Fail("was refused (" + r.status + ")");
  if (/^\s*<(!doctype html|html|head|body)/i.test(r.body)) return null;
  return r;
}
var WALL = /^\s*(just a moment|attention required|access denied|verify(ing)? you are human|are you a robot|security check|pardon our interruption|ddos-guard)/i;
var WANT2 = new Set("title html meta link script style textarea img iframe frame source video audio embed object form".split(" "));
var RAW3 = { script: /<\/script/gi, style: /<\/style/gi, title: /<\/title/gi, textarea: /<\/textarea/gi };
var NAME = /[a-z][a-z0-9-]*/iy;
function shut(s, j) {
  for (const top = j + 2e4; ; ) {
    const g = s.indexOf(">", j);
    if (g < 0) return -1;
    let q = -1;
    for (let k = j, e2 = Math.min(g, top); k < e2; k++) {
      const c = s.charCodeAt(k);
      if (c === 34 || c === 39) {
        let b = k - 1;
        while (b >= j && s.charCodeAt(b) <= 32) b--;
        if (s.charCodeAt(b) === 61) {
          q = k;
          break;
        }
      }
    }
    if (q < 0) return g;
    const e = s.indexOf(s[q], q + 1);
    if (e < 0 || e > top) return g;
    j = e + 1;
  }
}
function tags(s) {
  const out = [];
  let i = 0, left = 9e3;
  for (let n = 0; n < 4e4 && out.length < 2e3 && left > 0 && (i = s.indexOf("<", i)) >= 0; n++) {
    const c = s.charCodeAt(i + 1) | 32;
    if (c === 33) {
      if (s.startsWith("<!--", i)) {
        const e = s.indexOf("-->", i + 4);
        if (e < 0) break;
        i = e + 3;
      } else i += 2;
      continue;
    }
    if (c < 97 || c > 122) {
      i += 2;
      continue;
    }
    NAME.lastIndex = i + 1;
    const name = NAME.exec(s)[0].slice(0, 30).toLowerCase(), from = i + 1 + name.length, j = shut(s, from);
    if (j < 0) break;
    i = j + 1;
    if (!WANT2.has(name)) continue;
    const raw = s.slice(from, j);
    let text = "";
    if (RAW3[name]) {
      const re = RAW3[name];
      re.lastIndex = i;
      const e = re.exec(s), k = e ? e.index : s.length;
      if (name === "title") text = s.slice(i, Math.min(k, i + 1e3));
      i = k;
      if (name === "style" || name === "textarea") continue;
    }
    const a = {};
    let few = 60;
    for (const x of raw.slice(0, 3e3).matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      a[x[1].toLowerCase()] ??= x[2] ?? x[3] ?? x[4] ?? "";
      left--;
      if (!--few) break;
    }
    out.push({ name, a, text });
  }
  return out;
}
var ENT2 = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", hellip: "…", copy: "©", reg: "®", rsquo: "’", lsquo: "‘", raquo: "»", laquo: "«", middot: "·", bull: "•" };
var plain3 = (s, n = 300) => cut2(String(s || "").replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (m, x, d, e) => {
  const c = x ? parseInt(x, 16) : d ? +d : 0;
  try {
    return e ? ENT2[e.toLowerCase()] ?? m : String.fromCodePoint(c);
  } catch {
    return m;
  }
}), n);
function readPage2(r) {
  const T2 = tags(r.body), secure = r.url.startsWith("https:"), home = rootOf(new URL(r.url).hostname), meta = {}, hosts = /* @__PURE__ */ new Map(), active = [], passive = [], csp = [];
  let base = r.url, lang = "", title = "", canonical = "", noSri = 0;
  const b = T2.find((t) => t.name === "link" && /\bcanonical\b/i.test(t.a.rel || ""));
  if (b) canonical = b.a.href;
  for (const t of T2) {
    const a = t.a;
    if (t.name === "html" && a.lang) lang = a.lang;
    if (t.name === "title" && !title) title = plain3(t.text, 300);
    if (t.name === "meta") {
      const k = (a.property || a.name || "").toLowerCase();
      if (k && a.content && !(k in meta)) meta[k] = plain3(a.content, 500);
      if (/^content-security-policy$/i.test(a["http-equiv"] || "") && a.content) csp.push(plain3(a.content, 8e3));
      continue;
    }
    let kind = "", src2 = "";
    if (t.name === "script") {
      kind = "script";
      src2 = a.src;
    } else if (t.name === "link") {
      const rel = (a.rel || "").toLowerCase();
      if (/stylesheet/.test(rel)) kind = "style";
      else if (/icon|preload|modulepreload|manifest/.test(rel)) kind = "file";
      src2 = kind && a.href;
    } else if (t.name === "iframe" || t.name === "frame") {
      kind = "frame";
      src2 = a.src;
    } else if (t.name === "embed" || t.name === "object") {
      kind = "plugin";
      src2 = a.src || a.data;
    } else if (t.name === "form") {
      kind = "form";
      src2 = a.action;
    } else if (/^(img|source|video|audio)$/.test(t.name)) {
      kind = "media";
      src2 = a.src || (a.srcset || "").trim().split(/\s/)[0];
    }
    if (!src2 || /^(\/(?!\/)|data:|#)/.test(src2)) continue;
    let u;
    try {
      u = new URL(plain3(src2, 3e3), base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    if (secure && u.protocol === "http:") (/^(script|style|frame|plugin|form)$/.test(kind) ? active : passive).push({ kind, url: cut2(u.href, 200) });
    const seen = hosts.get(u.hostname);
    if (seen || rootOf(u.hostname) !== home) {
      const x = seen || { host: u.hostname, kinds: /* @__PURE__ */ new Set(), count: 0 };
      x.kinds.add(kind);
      x.count++;
      hosts.set(u.hostname, x);
      if (kind === "script" && !("integrity" in a)) noSri++;
    }
  }
  return { title, lang, canonical: cut2(canonical, 300), meta, csp, active, passive, noSri, hosts: [...hosts.values()].map((x) => ({ ...x, kinds: [...x.kinds] })).sort((a, b2) => b2.count - a.count) };
}
var policies = (l) => l.flatMap((v) => v.split(",")).map((p) => {
  const o = {};
  for (const d of p.split(";")) {
    const [k, ...v] = d.trim().split(/\s+/);
    if (k && !(k.toLowerCase() in o)) o[k.toLowerCase()] = v.map((x) => x.replace(/^'(.*)'$/, (m, y) => "'" + (/^(nonce|sha)/i.test(y) ? y : y.toLowerCase()) + "'"));
  }
  return o;
}).filter((o) => Object.keys(o).length);
function cspFaults(P) {
  const one = (p) => {
    const f = /* @__PURE__ */ new Set(), s = p["script-src"] ?? p["default-src"], trusted = s?.some((x) => /^'(nonce-|sha\d)/i.test(x)), strict = trusted && s.includes("'strict-dynamic'");
    if (!s) f.add("open");
    else {
      if (s.includes("'unsafe-inline'") && !trusted && !s.includes("'strict-dynamic'")) f.add("inline");
      if (!strict && s.some((x) => /^(\*|https?:|https?:\/\/\*|data:)$/.test(x))) f.add("wide");
      if (s.includes("'unsafe-eval'")) f.add("eval");
      if (!strict && s.some((x) => /^http:\/\/(?!localhost|127\.)/.test(x))) f.add("plain");
    }
    const o = p["object-src"] ?? p["default-src"];
    if (!o || o.some((x) => /^(\*|https?:|data:)$/.test(x))) f.add("object");
    if (!p["base-uri"]) f.add("base");
    return f;
  };
  const all = P.map(one), loose = (f, x) => f.has(x) || f.has("open") && /^(inline|wide|eval|plain)$/.test(x);
  if (all.every((f) => f.has("open"))) return [...all[0]].filter((x) => all.every((f) => f.has(x)));
  return ["inline", "wide", "eval", "plain", "object", "base"].filter((x) => all.every((f) => loose(f, x)));
}
var FAULT = { open: "it has no rule for scripts, so any script that gets into the page will run", inline: "it allows 'unsafe-inline' scripts, so injected code would still run", wide: "its script rule accepts any site (a wildcard, https: or data:)", eval: "it allows 'unsafe-eval'", plain: "it accepts scripts over plain http", object: "it does not limit plug-ins (object-src)", base: "it does not limit the base address (base-uri)" };
function readHsts(v) {
  if (!v) return null;
  const p = v.split(",")[0].split(";").map((x) => x.trim().toLowerCase()), m = p.map((x) => /^max-age\s*=\s*"?(\d+)"?$/.exec(x)).find(Boolean);
  return { age: m ? +m[1] : null, sub: p.includes("includesubdomains"), preload: p.includes("preload") };
}
var span = (s) => s >= 31536e3 ? plural(Math.round(s / 31536e3 * 10) / 10, "year") : s >= 86400 ? plural(Math.round(s / 86400), "day") : s >= 3600 ? plural(Math.round(s / 3600), "hour") : plural(s, "second");
var setCookies = (H) => H.getSetCookie ? H.getSetCookie() : H.get("set-cookie") ? H.get("set-cookie").split(/,(?=\s*[^;,=\s]+=)/) : [];
var readCookies = (H) => setCookies(H).slice(0, 60).map((c) => {
  const [first2, ...rest2] = c.split(";"), name = cut2(first2.split("=")[0], 80), f = Object.fromEntries(rest2.map((x) => {
    const [k, ...v] = x.split("=");
    return [k.trim().toLowerCase(), v.join("=").trim()];
  })), until = f.expires ? Date.parse(f.expires) : NaN;
  const days = "max-age" in f ? +f["max-age"] / 86400 : isNaN(until) ? null : (until - Date.now()) / 864e5;
  if (days != null && days <= 0) return null;
  return { name, secure: "secure" in f, httpOnly: "httponly" in f, sameSite: /^(strict|lax|none)$/i.test(f.samesite || "") ? f.samesite.toLowerCase() : null, days: days == null || isNaN(days) ? null : Math.round(days), login: /(sess|sid$|^sid|auth|token|login|jwt|remember)/i.test(name) && !/(csrf|xsrf)/i.test(name) };
}).filter(Boolean);
function readCaa(s) {
  const x = /^\\#\s+\d+\s+([0-9a-f\s]+)$/i.exec(s);
  if (x) {
    const b = x[1].replace(/\s/g, "").match(/../g).map((y) => parseInt(y, 16)), t = String.fromCharCode(...b.slice(2, 2 + b[1]));
    return { flag: b[0], tag: t.toLowerCase(), value: cut2(String.fromCharCode(...b.slice(2 + b[1]))) };
  }
  const m = /^(\d+)\s+(\w+)\s+"?(.*?)"?$/.exec(s);
  return m ? { flag: +m[1], tag: m[2].toLowerCase(), value: cut2(m[3]) } : null;
}
var pairs = (s) => Object.fromEntries(s.split(";").map((x) => {
  const [k, ...v] = x.split("=");
  return [k.trim().toLowerCase(), v.join("=").trim()];
}).filter((x) => x[0]));
async function countSpf(net, root, rec) {
  let lookups = 0, sure = true, fetched = 0;
  const read3 = /* @__PURE__ */ new Map(), broken = [];
  const go = async (r, path) => {
    const terms = r.split(/\s+/).slice(1), next = [], hasAll = terms.some((t) => /^[+?~-]?all$/i.test(t));
    for (const t of terms) {
      const m = /^[+?~-]?(include|a|mx|ptr|exists)(?=[:/]|$)[:]?([^/]*)/i.exec(t), to = /^redirect=(.+)$/i.exec(t);
      if (m) lookups++;
      if (m?.[1].toLowerCase() === "include") next.push(m[2]);
      if (to && !hasAll) {
        lookups++;
        next.push(to[1]);
      }
    }
    for (const n of next.map((x) => x.toLowerCase().replace(/\.$/, ""))) {
      if (path.includes(n)) {
        broken.push(cut2(n, 100));
        continue;
      }
      if (n.includes("%") || lookups > 30 || !read3.has(n) && fetched >= 7) {
        sure = false;
        continue;
      }
      if (!read3.has(n)) {
        fetched++;
        read3.set(n, await records2(net, n, "TXT").then((l2) => l2.filter((x) => /^v=spf1(\s|$)/i.test(x)), () => null));
      }
      const l = read3.get(n);
      if (!l) {
        sure = false;
        continue;
      }
      if (l.length === 1) await go(l[0], [...path, n]);
      else if (!broken.includes(n)) broken.push(cut2(n, 100));
    }
  };
  await go(rec, [root]);
  return { lookups, sure, broken };
}
var MAIL2 = [[/google(mail)?\.com$/, "Google", "_spf.google.com", "google"], [/protection\.outlook\.com$|\.mx\.microsoft$/, "Microsoft 365", "spf.protection.outlook.com", "selector1"], [/protonmail\.ch$/, "Proton Mail", "_spf.protonmail.ch", "protonmail"], [/messagingengine\.com$/, "Fastmail", "spf.messagingengine.com", "fm1"], [/zoho\.com$/, "Zoho", "zohomail.com", "zmail"], [/icloud\.com$/, "iCloud", "icloud.com", "sig1"], [/mx\.cloudflare\.net$/, "Cloudflare Email Routing", "_spf.mx.cloudflare.net", ""], [/pphosted\.com$/, "Proofpoint", "", ""], [/mimecast\.com$/, "Mimecast", "", ""]];
var HOSTED2 = /\.(pages\.dev|workers\.dev|r2\.dev|github\.io|gitlab\.io|netlify\.app|vercel\.app|herokuapp\.com|blogspot\.com|web\.app|firebaseapp\.com|wordpress\.com|wixsite\.com|wixstudio\.com|myshopify\.com|azurewebsites\.net|cloudfront\.net|amazonaws\.com|onrender\.com|fly\.dev|surge\.sh|replit\.app|repl\.co|webflow\.io|framer\.(app|website)|squarespace\.com|weebly\.com|tumblr\.com|carrd\.co|streamlit\.app|railway\.app|deno\.dev)$/;
var privateIp = (ip) => /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^(22[4-9]|2[3-5]\d)\.|^(::1?$|f[cd]|fe[89ab])/i.test(ip);
var flip = (ip) => ip.split(".").reverse().join(".");
var flip6 = (ip) => {
  const [a, b = ""] = ip.split("::"), l = a ? a.split(":") : [], r = b ? b.split(":") : [];
  const all = ip.includes("::") ? [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r] : l;
  return all.map((x) => x.padStart(4, "0")).join("").split("").reverse().join(".");
};
var SHARED = /cloudflare|fastly|akamai(?! connected cloud)|incapsula|imperva|sucuri|cloudfront|bunny|cdn77|datacamp|edgecast|edgio|g-?core|stackpath|vercel|netlify|automattic|shopify|squarespace|\bwix|weebly|github|section\.io|cachefly|keycdn/i;
var RENTED = /amazon|google cloud|microsoft|digitalocean|ovh|hetzner|linode|connected cloud|vultr|constant company|oracle|alibaba|tencent|contabo|scaleway|leaseweb|ionos|hostinger/i;
var RISKY = { 21: "file transfer (FTP), often unencrypted", 23: "Telnet, unencrypted remote control", 69: "TFTP file transfer", 111: "RPC port mapper", 135: "Windows remote procedure calls", 139: "Windows file sharing", 161: "SNMP device management", 389: "LDAP directory", 445: "Windows file sharing", 512: "old remote login", 513: "old remote login", 514: "old remote shell", 873: "rsync file copy", 1433: "Microsoft SQL database", 1521: "Oracle database", 2049: "NFS file sharing", 2181: "ZooKeeper", 2375: "Docker control without encryption", 3306: "MySQL database", 3389: "Windows Remote Desktop", 5432: "PostgreSQL database", 5601: "Kibana dashboard", 5900: "VNC remote screen", 5984: "CouchDB database", 6379: "Redis database", 8086: "InfluxDB database", 9200: "Elasticsearch database", 10250: "Kubernetes node control", 11211: "Memcached", 27017: "MongoDB database" };
var COMMON2 = { 22: "SSH remote login", 25: "email delivery", 53: "DNS", 80: "website", 110: "email pickup", 143: "email pickup", 443: "secure website", 465: "email sending", 587: "email sending", 993: "secure email pickup", 995: "secure email pickup", 2052: "Cloudflare website port", 2053: "Cloudflare website port", 2082: "hosting control panel", 2083: "hosting control panel", 2086: "hosting control panel", 2087: "hosting control panel", 2095: "webmail", 2096: "webmail", 8080: "alternative website", 8443: "alternative secure website", 8880: "alternative website" };
async function server(net, ip) {
  const v6 = ip.includes(":"), o = { ip };
  if (privateIp(ip)) return { ...o, private: true };
  const [asn, seen] = await Promise.all([
    records2(net, (v6 ? flip6(ip) + ".origin6" : flip(ip) + ".origin") + ".asn.cymru.com", "TXT").then((l) => l[0]?.split("|").map((x) => x.trim()), () => null),
    v6 ? void 0 : net.get("https://internetdb.shodan.io/" + ip, { ms: 7e3, ttl: 3600, ok404: true }).then((d) => d ? { found: true, ports: (d.ports || []).filter(Number.isInteger).sort((a, b) => a - b).slice(0, 200), vulns: uniq2((d.vulns || []).filter((x) => /^CVE-\d{4}-\d{4,}$/.test(x))).sort((a, b) => b.split("-")[1] - a.split("-")[1] || b.split("-")[2] - a.split("-")[2]), software: (d.cpes || []).slice(0, 40).map((x) => cut2(x, 100)), tags: (d.tags || []).slice(0, 20).map((x) => cut2(x, 40)), names: (d.hostnames || []).length } : { found: false }, (e) => ({ error: e instanceof Fail ? e.message : "failed" }))
  ]);
  if (asn?.[0]) {
    o.asn = +asn[0].split(" ")[0] || null;
    o.prefix = asn[1];
    o.registered = /^[A-Z]{2}$/.test(asn[2]) ? asn[2] : null;
  }
  o.scan = seen || { unsupported: true };
  return o;
}
var asName = (s) => {
  const n = (s.split("|")[4] || "").trim().replace(/,\s*[A-Z]{2}$/, "");
  return cut2(n.includes(" - ") ? n.split(" - ").slice(1).join(" - ") : n.replace(/^[A-Z0-9]+(?:-[A-Z0-9]+)+\s+(?=.*[a-z])/, ""), 80) || null;
};
function question(name) {
  const b = [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0];
  for (const l of name.split(".")) b.push(l.length, ...[...l].map((c) => c.charCodeAt(0)));
  b.push(0, 0, 1, 0, 1);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
var filter = (net, url, name) => net.run(async (ms) => {
  let r;
  try {
    r = await fetch(url + "?dns=" + question(name), { headers: { accept: "application/dns-message" }, signal: AbortSignal.timeout(ms) });
  } catch {
    throw new Fail("did not answer");
  }
  if (!r.ok) throw new Fail("answered with an error");
  const b = new Uint8Array(await r.arrayBuffer());
  if (b.length < 12) throw new Fail("sent an unreadable answer");
  return { code: b[3] & 15, answers: b[6] * 256 + b[7], authority: b[8] * 256 + b[9] };
}, 5e3);
async function certs(net, host) {
  let wake, done;
  const slow = new Promise((r) => {
    wake = r;
    setTimeout(r, 3e3);
  });
  const one = net.small(`https://api.certspotter.com/v1/issuances?domain=${host}&match_wildcards=true&expand=dns_names&expand=issuer`, { ms: 8e3 }).then((d) => {
    done = true;
    return { from: "Cert Spotter", partial: d.length >= 100, l: d.filter((c) => c.server_auth !== false && !c.ca).map((c) => ({ from: c.not_before, to: c.not_after, issuer: c.issuer?.friendly_name || c.issuer?.name, names: c.dns_names || [], revoked: c.revoked === true })) };
  });
  one.catch(() => {
  }).then(wake);
  const two = slow.then(() => {
    if (done) throw new Fail("was not needed");
    return net.small(`https://crt.sh/?q=${host}&output=json&exclude=expired&deduplicate=Y`, { ms: 8e3 });
  }).then((d) => {
    const m = /* @__PURE__ */ new Map();
    for (const c of d) m.set(c.serial_number || c.id, { from: c.not_before + "Z", to: c.not_after + "Z", issuer: /O="?([^",]+)/.exec(c.issuer_name || "")?.[1] || c.issuer_name, names: uniq2(String(c.name_value || "").split("\n")), revoked: null });
    return { from: "crt.sh", partial: false, l: [...m.values()] };
  });
  let got;
  try {
    got = await Promise.any([one, two]);
  } catch (e) {
    throw e.errors[1];
  }
  let { from, partial, l } = got;
  const now = Date.now(), fits = (c) => c.names.some((n) => n === host || n.startsWith("*.") && host.slice(host.indexOf(".") + 1) === n.slice(2));
  l = l.filter((c) => Date.parse(c.from) <= now && Date.parse(c.to) > now && fits(c)).sort((a, b) => Date.parse(b.from) - Date.parse(a.from));
  return { from, partial, total: l.length, newest: l.filter((c) => !c.revoked).slice(0, 6).map((c) => ({ ...c, issuer: cut2(c.issuer, 80) || "Unknown", names: c.names.slice(0, 30).map((n) => cut2(n, 120)), nameCount: c.names.length, days: Math.floor((Date.parse(c.to) - now) / 864e5), life: Math.round((Date.parse(c.to) - Date.parse(c.from)) / 864e5) })) };
}
var source = (missed) => async (what, f) => {
  try {
    return { v: await f() };
  } catch (e) {
    const why = e instanceof Fail ? e.message : "failed";
    if (!(e instanceof Fail)) console.log("webcheck bug in " + what, e?.stack);
    missed.push({ what, why });
    return { lost: why };
  }
};
var skip = Promise.resolve({ na: true });
var times = (s, x) => {
  let n = 0;
  for (let i = -1; (i = s.indexOf(x, i + 1)) >= 0; ) n++;
  return n;
};
var grader = () => {
  const checks = [], add = (group, id, title, points, state, share, why, fix) => checks.push({ group, id, title, points, state, share: state === "ok" ? share ?? 1 : state === "warn" || state === "bad" ? share ?? 0 : null, why, ...fix ? { fix } : {} });
  return { checks, add };
};
async function webcheck(P) {
  const part2 = P.get("part");
  if (part2 === "site") return site(P);
  if (part2 === "domain") return domain2(P);
  throw new Fail("Ask for part=site or part=domain.", 400);
}
var lost = (p) => p.error || LOST[p.status] || "did not answer";
var edge = (s) => !!LOST[s];
async function site(P) {
  const host = hostOf(P.get("host")), root = rootOf(host), hosted2 = HOSTED2.test(host), net = network(), missed = [];
  const src2 = source(missed);
  const A2 = net.dns(host, "A").then((v) => ({ v }), () => ({})), A6 = net.dns(host, "AAAA").then((v) => ({ v }), () => ({}));
  const pageP = walk(net, "https://" + host + "/"), plainP = walk(net, "http://" + host + "/", { max: 4, upTo: true, cap: 2e4 });
  const PRE = src2("HSTS preload list", async () => {
    const d = await net.get("https://hstspreload.org/api/v2/status?domain=" + root, { ms: 6e3, ttl: 3600 });
    return { status: cut2(d.status, 40), by: d.preloadedDomain || null };
  });
  const [a, a6] = await Promise.all([A2, A6]);
  if (a.v?.status === 3) throw new Fail("No website or domain with that name exists. Check the spelling.", 404);
  const v4 = uniq2((a.v?.list || []).filter((x) => /^\d+(\.\d+){3}$/.test(x))), v6 = uniq2((a6.v?.list || []).filter((x) => x.includes(":"))), noSite = !!(a.v && a6.v && a.v.status === 0 && a6.v.status === 0 && !v4.length && !v6.length);
  let platform = false;
  let [page, plainv] = await Promise.all([pageP, plainP]);
  const works = page.status && !edge(page.status), first2 = page, badCert = first2.status === 526, httpsDead = !works && (badCert || plainv.status < 400 && !(first2.error && first2.hops.length));
  if (!works && plainv.status && !edge(plainv.status)) page = plainv;
  const live = !!page.status && !edge(page.status), H = live ? page.headers : new Headers(), doc = live && /html/i.test(H.get("content-type") || "") ? readPage2(page) : null;
  const wall2 = live && (H.get("cf-mitigated") || H.get("x-vercel-mitigated") || [401, 403, 429, 503].includes(page.status) || WALL.test(doc?.title || "")), graded = live && !wall2 && page.status < 400, secure = live && page.url.startsWith("https:"), origin = live ? new URL(page.url).origin : null;
  if (live && rootOf(new URL(page.url).hostname) === root && /x-amz-cf-id|x-vercel-id|x-nf-request-id|x-github-request-id|x-served-by|x-shopid|x-wix-request-id/.test([...H.keys()].join())) platform = true;
  const why0 = noSite ? "This name has no website." : wall2 ? "The site showed our visit a block or challenge page, so its real settings could not be read." : live ? `The site answered with an error (${page.status}).` : badCert ? "The certificate is not valid, so the page was not opened." : `Our server could not open the page. The site ${lost(first2)}.`;
  if (!noSite && !live) missed.push({ what: "The page itself", why: lost(first2) });
  const robotsP = origin && !wall2 ? src2("robots.txt", () => file(net, origin + "/robots.txt")) : skip;
  const secP = origin && !wall2 ? src2("security.txt", async () => await file(net, origin + "/.well-known/security.txt", 3e4) || await file(net, origin + "/security.txt", 3e4)) : skip;
  const mapP = robotsP.then((r) => {
    if (r.na) return r;
    let u = origin + "/sitemap.xml", named2 = false;
    const m = r.v && /^\s*sitemap:\s*(\S+)/im.exec(r.v.body);
    if (m) try {
      const x = new URL(m[1], origin);
      if (!/^https?:$/.test(x.protocol)) throw 0;
      if (rootOf(x.hostname) !== rootOf(new URL(origin).hostname)) return { v: { url: cut2(x.href, 300), named: true, away: true, count: null } };
      u = x.href;
      named2 = true;
    } catch {
    }
    return src2("Sitemap", async () => {
      const f = await file(net, u, 15e4);
      if (!f) return null;
      return { url: cut2(f.url, 300), named: named2, index: /<sitemapindex/i.test(f.body), count: /<(urlset|sitemapindex)/i.test(f.body) ? times(f.body, "<loc>") : null, partial: f.truncated };
    });
  });
  const told = H.get("server") || "", ownP = !graded || !/^cloudflare$/i.test(told) ? told : net.run((t) => ownServer(page.url, t), 4e3).catch(() => null);
  const [pre, rob, sec, map, own3] = await Promise.all([PRE, robotsP, secP, mapP, ownP]), server2 = own3 ?? ([...v4, ...v6].some(onCloudflare) ? "cloudflare" : null), head = (k) => k === "server" ? server2 : H.get(k);
  const { checks, add } = grader();
  const hdr = (id, title, points, f) => graded ? f() : add("Page protection", id, title, points, noSite ? "na" : "unknown", null, why0);
  const HEAD3 = "Add this to the headers your web server or hosting sends with every page";
  if (noSite) add("Connection", "https", "Secure connection (HTTPS)", 15, "na", null, why0);
  else if (httpsDead) add("Connection", "https", "Secure connection (HTTPS)", 15, "bad", 0, badCert ? "The certificate is not valid for this site." : `The http:// address shows a page, but the https:// address ${lost(first2)}.`, { do: "Install a valid certificate for " + host + ". Most hosts offer a free one from Let’s Encrypt, usually as a switch in the control panel." });
  else if (!works) add("Connection", "https", "Secure connection (HTTPS)", 15, "unknown", null, first2.error && first2.hops.length ? why0 : `Our server could not open the site. It ${lost(first2)}. It may be down, or it may turn away visits from servers like ours.`);
  else if (!secure) add("Connection", "https", "Secure connection (HTTPS)", 15, "bad", 0.3, "The secure address works but sends visitors on to an unencrypted page.", { do: "Change the redirect so it ends on an https:// address." });
  else add("Connection", "https", "Secure connection (HTTPS)", 15, "ok", 1, "The page opened over an encrypted connection and our server accepted its certificate.");
  if (noSite || httpsDead || works && !secure) add("Connection", "upgrade", "Plain address moves to HTTPS", 8, "na", null, "Depends on HTTPS working first.");
  else if (plainv.next) {
    const h0 = new URL(plainv.next).hostname, far = plainv.hops.length > 1;
    add("Connection", "upgrade", "Plain address moves to HTTPS", 8, "ok", 1, `http:// visitors are sent to https://${h0}${far ? " after " + plural(plainv.hops.length, "step") : ""}.`);
  } else if (plainv.status && !edge(plainv.status) && plainv.status < 400 && works) add("Connection", "upgrade", "Plain address moves to HTTPS", 8, "bad", 0, "The http:// address shows a page without encryption instead of moving visitors to https://.", { do: 'Turn on "Always use HTTPS" at your host, or redirect every http:// request like this:', value: `301 redirect: http://${host}/* -> https://${host}/*` });
  else if (plainv.error === "did not answer" && works) add("Connection", "upgrade", "Plain address moves to HTTPS", 8, "unknown", null, "Our server got no answer at the http:// address. That is safe if it was switched off on purpose.");
  else add("Connection", "upgrade", "Plain address moves to HTTPS", 8, "unknown", null, plainv.error || edge(plainv.status) ? `The http:// address ${lost(plainv)}.` : `The http:// address answered with ${plainv.status}, so we could not tell.`);
  const hs = readHsts(H.get("strict-transport-security")), tld = /\.(dev|app|page|new|foo|day)$/.exec(root)?.[1], listed = pre.v?.status === "preloaded" || !!tld;
  {
    const t = "Browsers told to always use HTTPS (HSTS)", v = { do: HEAD3 + ". Start with a short time if you are unsure, since browsers remember it.", value: "Strict-Transport-Security: max-age=31536000" };
    if (noSite || httpsDead || live && !secure && !wall2) add("Connection", "hsts", t, 8, "na", null, "Depends on HTTPS working first.");
    else if (listed && !(hs?.age === 0)) add("Connection", "hsts", t, 8, "ok", 1, "Browsers already ship with this " + (tld || pre.v?.by && pre.v.by !== root ? `rule for everything ending in .${tld || pre.v.by}.` : "site on their HTTPS-only list."));
    else if (!graded) add("Connection", "hsts", t, 8, "unknown", null, why0);
    else if (!hs) add("Connection", "hsts", t, 8, "bad", 0, "The header is missing, so browsers may still try the unencrypted address first, where someone on the same network could step in.", v);
    else if (hs.age == null || hs.age === 0) add("Connection", "hsts", t, 8, "bad", 0, hs.age === 0 ? "It is switched off (max-age=0)." : "The header has no usable max-age, so browsers ignore it.", v);
    else {
      const s = (hs.age >= 31536e3 ? 1 : hs.age >= 15552e3 ? 0.9 : hs.age >= 86400 ? 0.5 : 0.2) - (hs.sub ? 0 : 0.1);
      add("Connection", "hsts", t, 8, s >= 0.8 ? "ok" : "warn", s, `Browsers remember it for ${span(hs.age)}${hs.sub ? ", subdomains included" : ", this exact name only"}.`, s >= 0.8 ? null : v);
    }
  }
  const enforced = graded ? [H.get("content-security-policy")].filter(Boolean) : [], Hp = policies(enforced), Mp = policies(doc?.csp || []), all = [...Hp, ...Mp], only = H.get("content-security-policy-report-only");
  hdr("csp", "Limits on what the page can load (Content Security Policy)", 10, () => {
    const hosts = uniq2((doc?.hosts || []).filter((x) => x.kinds.includes("script")).map((x) => "https://" + x.host)).slice(0, 12), t = "Limits on what the page can load (Content Security Policy)";
    const fix = { do: "Start in report-only mode so nothing breaks. Fix what the browser console reports, then rename the header to Content-Security-Policy. " + (hosts.length ? "The script addresses listed are the ones we saw on this page." : ""), value: `Content-Security-Policy-Report-Only: default-src 'self'; script-src ${["'self'", ...hosts].join(" ")}; object-src 'none'; base-uri 'self'; frame-ancestors 'self'` };
    if (!all.length) return add("Page protection", "csp", t, 10, "bad", 0, only ? "A policy is being tested (report-only), so it does not block anything yet." : "There is no policy, so any script that gets into the page will run.", only ? { do: "When the reports look clean, send the same policy under the name Content-Security-Policy.", ...only.length <= 1500 ? { value: "Content-Security-Policy: " + only } : {} } : fix);
    const f = cspFaults(all), big = f.filter((x) => /open|inline|wide/.test(x)).length, s = f.includes("open") ? 0.1 : big ? Math.max(0.15, 0.45 - 0.15 * (big - 1)) : 1 - 0.1 * f.length;
    if (!f.length) return add("Page protection", "csp", t, 10, "ok", 1, "A policy is set and we found no common weakness in it.");
    const say = f.map((x) => FAULT[x]).join("; ") + ".";
    add("Page protection", "csp", t, 10, s >= 0.9 ? "ok" : s <= 0.1 ? "bad" : "warn", s, "A policy is set, but " + say, s >= 0.9 ? null : { do: f.includes("inline") ? "Move inline scripts into files, or mark each with a one-time nonce, then remove 'unsafe-inline' from script-src. Also add the parts below if they are missing." : f.includes("wide") ? "Replace the wildcard in script-src with the exact sites you use. Also add the parts below if they are missing." : "Add the missing parts to your existing policy:", value: "object-src 'none'; base-uri 'self'" + (f.includes("open") ? "; script-src " + ["'self'", ...hosts].join(" ") : "") });
  });
  hdr("frame", "Cannot be hidden inside another site", 5, () => {
    const t = "Cannot be hidden inside another site", fa = Hp.map((p) => p["frame-ancestors"]).filter(Boolean), x = uniq2((H.get("x-frame-options") || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean)), fix = { do: HEAD3 + ":", value: "X-Frame-Options: SAMEORIGIN" };
    if (fa.length) {
      const ok = fa.some((v) => !v.some((y) => /^(\*|https?:|https?:\/\/\*)$/.test(y)));
      return add("Page protection", "frame", t, 5, ok ? "ok" : "bad", ok ? 1 : 0, ok ? "The policy says which sites may frame this page (frame-ancestors)." : "The policy lets any site frame this page.", ok ? null : { do: "Change this part of your Content-Security-Policy:", value: "frame-ancestors 'self'" });
    }
    if (x.length === 1 && /^(deny|sameorigin)$/.test(x[0])) return add("Page protection", "frame", t, 5, "ok", 1, "X-Frame-Options is " + x[0].toUpperCase() + ".");
    if (x.length) return add("Page protection", "frame", t, 5, "warn", 0.3, /^allow-from/.test(x[0]) ? "It uses ALLOW-FROM, which current browsers ignore." : "X-Frame-Options has a value browsers may not understand: " + cut2(x.join(", "), 60), fix);
    add("Page protection", "frame", t, 5, "bad", 0, "Another site could show this page in an invisible frame and trick people into clicking it.", fix);
  });
  hdr("nosniff", "File types are not guessed", 4, () => {
    const ok = (H.get("x-content-type-options") || "").split(",")[0].trim().toLowerCase() === "nosniff";
    add("Page protection", "nosniff", "File types are not guessed", 4, ok ? "ok" : "bad", ok ? 1 : 0, ok ? "X-Content-Type-Options is nosniff." : "Browsers may guess a file’s type, which can turn an upload into a script.", ok ? null : { do: HEAD3 + ":", value: "X-Content-Type-Options: nosniff" });
  });
  hdr("referrer", "What other sites learn from links", 2, () => {
    const known = /^(no-referrer|no-referrer-when-downgrade|same-origin|origin|strict-origin|origin-when-cross-origin|strict-origin-when-cross-origin|unsafe-url)$/, v = ((H.get("referrer-policy") || "") + (H.get("referrer-policy") ? "" : doc?.meta.referrer || "")).toLowerCase().split(",").map((s) => s.trim()).filter((s) => known.test(s)).pop(), leak = /^(unsafe-url|no-referrer-when-downgrade)$/.test(v || ""), fix = { do: HEAD3 + ":", value: "Referrer-Policy: strict-origin-when-cross-origin" };
    add("Page protection", "referrer", "What other sites learn from links", 2, leak ? "bad" : "ok", leak ? 0 : 1, leak ? `Referrer-Policy is ${v}, which sends full page addresses to other sites.` : v ? `Referrer-Policy is ${v}.` : "Not set, but current browsers use a safe default.", leak ? fix : null);
  });
  const cookies = graded ? readCookies(H) : [];
  hdr("cookies", "Cookie settings", 5, () => {
    const t = "Cookie settings";
    if (!cookies.length) return add("Page protection", "cookies", t, 5, "na", null, "The page set no cookies on this visit.");
    const open2 = cookies.filter((c) => secure && !c.secure), login = cookies.filter((c) => c.login && !c.httpOnly), odd = cookies.filter((c) => c.sameSite === "none" && !c.secure), bad = uniq2([...open2, ...login, ...odd].map((c) => c.name)), n = (l) => l.slice(0, 4).map((c) => c.name).join(", ") + (l.length > 4 ? " and " + (l.length - 4) + " more" : "");
    if (!bad.length) return add("Page protection", "cookies", t, 5, "ok", 1, `${plural(cookies.length, "cookie")} set, with no weak settings found.`);
    add("Page protection", "cookies", t, 5, login.length ? "bad" : "warn", login.length ? 0.2 : Math.max(0.3, 1 - bad.length / cookies.length * 0.7), [open2.length && `Can be sent without encryption: ${n(open2)}.`, login.length && `Look like sign-in cookies that scripts can read: ${n(login)}.`].filter(Boolean).join(" ") || `Browsers reject these because they need Secure: ${n(odd)}.`, { do: "Add these settings where " + n(bad.map((name) => ({ name }))) + " " + (bad.length === 1 ? "is" : "are") + " set. Leave out HttpOnly for a cookie your own scripts must read.", value: "; Secure; HttpOnly; SameSite=Lax" });
  });
  const leaks = ["server", "x-powered-by", "x-aspnet-version", "x-aspnetmvc-version", "x-generator", "x-drupal-cache", "x-php-version"].map((k) => [k, cut2(head(k), 120)]).filter(([k, v]) => v && (/\d+\.\d+/.test(v) || /^x-aspnet/.test(k) && /\d/.test(v)));
  if (doc?.meta.generator && /\d+\.\d+/.test(doc.meta.generator)) leaks.push(["generator tag", doc.meta.generator]);
  const blind = server2 == null && !leaks.length;
  hdr("versions", "Software versions kept private", 2, () => add("Page protection", "versions", "Software versions kept private", 2, leaks.length ? "warn" : blind ? "unknown" : "ok", leaks.length ? 0.3 : blind ? null : 1, blind ? "None was found in the other headers, but the one that names the server could not be read." : leaks.length ? "The site announces " + leaks.map(([k, v]) => `${v} (${k})`).join(", ") + ". That helps attackers pick known flaws." : "No exact software version was found in the usual headers.", leaks.length ? { do: "Remove or shorten: " + leaks.map((x) => x[0]).join(", ") + "." + (leaks.some((x) => /php\/|nginx|apache/i.test(x[1])) ? " In your server settings:" : ""), ...leaks.some((x) => /php\//i.test(x[1])) ? { value: "expose_php = Off" } : leaks.some((x) => /nginx/i.test(x[1])) ? { value: "server_tokens off;" } : leaks.some((x) => /apache/i.test(x[1])) ? { value: "ServerTokens Prod" } : {} } : null));
  {
    const t = "Everything on the page is encrypted", up = all.some((p) => "upgrade-insecure-requests" in p), part2 = page.truncated ? " We read the first part of a long page." : "";
    if (!graded || !doc) add("Page protection", "mixed", t, 5, noSite || live && !wall2 && !doc ? "na" : "unknown", null, graded ? "The address does not return a normal web page." : why0);
    else if (!secure) add("Page protection", "mixed", t, 5, "na", null, "Depends on HTTPS working first.");
    else if (up && doc.active.length + doc.passive.length) add("Page protection", "mixed", t, 5, "ok", 1, "Some links use http://, but the policy tells browsers to upgrade them.");
    else if (doc.active.length) add("Page protection", "mixed", t, 5, "bad", 0, `${plural(doc.active.length, "script, frame, style or form", "scripts, frames, styles or forms")} use${doc.active.length === 1 ? "s" : ""} plain http://.${part2}`, { do: "Change each http:// link to https://, starting with " + doc.active[0].url + ". This policy line makes browsers upgrade most of the rest (it does not cover links to other sites):", value: "Content-Security-Policy: upgrade-insecure-requests" });
    else if (doc.passive.length) add("Page protection", "mixed", t, 5, "warn", 0.6, `${plural(doc.passive.length, "image or media file", "images or media files")} use${doc.passive.length === 1 ? "s" : ""} plain http://.${part2}`, { do: "Change http:// to https:// in the page, starting with " + doc.passive[0].url });
    else add("Page protection", "mixed", t, 5, "ok", 1, "No http:// files were found in the page’s code." + part2);
  }
  if (graded) for (const [k, t, w] of [["permissions-policy", "Camera, microphone and location limits", "camera=(), microphone=(), geolocation=()"], ["cross-origin-opener-policy", "Separate from windows it opens (COOP)", "same-origin"], ["cross-origin-resource-policy", "Its files kept to itself (CORP)", "same-site"]]) {
    const v = H.get(k);
    add("Page protection", k, t, 0, "info", null, v ? `Set to ${cut2(v, 60)}.` : k[0] === "p" ? `Not set. Browsers ask the visitor before allowing any of these. If the site uses none, the usual value is ${w}.` : `Not set. Optional, and it can break sign-in pop-ups or shared files. The usual value is ${w}.`);
  }
  let sf = null;
  if (sec.v) {
    const g = (k) => [...sec.v.body.matchAll(new RegExp("^" + k + ":[ \\t]*(\\S.*)$", "gim"))].map((m) => cut2(m[1], 300)), ex = g("Expires")[0];
    if (g("Contact").length) sf = { url: cut2(sec.v.url, 300), contact: g("Contact").slice(0, 8), expires: ex && !isNaN(Date.parse(ex)) ? new Date(ex).toISOString() : null, policy: g("Policy").slice(0, 3), signed: /BEGIN PGP SIGNED MESSAGE/.test(sec.v.body) };
  }
  {
    const t = "Contact for reporting problems (security.txt)";
    if (!origin || sec.lost || sec.na) add("Exposure", "securitytxt", t, 2, noSite ? "na" : "unknown", null, noSite ? why0 : "The file could not be checked.");
    else {
      const old = sf?.expires && Date.parse(sf.expires) < Date.now(), ok = sf?.expires && !old;
      add("Exposure", "securitytxt", t, 2, ok ? "ok" : "warn", ok ? 1 : sf ? 0.5 : 0, ok ? "A contact is published and up to date." : old ? "The file is past its own end date." : sf ? "A contact is published, but the required Expires line is missing." : "No file was found, so someone who finds a problem may not know who to tell.", ok ? null : { do: `Publish this at ${origin}/.well-known/security.txt:`, value: `Contact: mailto:${hosted2 ? "YOUR-EMAIL-ADDRESS" : "YOUR-ADDRESS@" + root}
Expires: ${new Date(Date.now() + 31e9).toISOString().slice(0, 10)}T00:00:00Z` });
    }
  }
  const KEEP2 = ["strict-transport-security", "content-security-policy", "content-security-policy-report-only", "x-frame-options", "x-content-type-options", "referrer-policy", "permissions-policy", "cross-origin-opener-policy", "cross-origin-embedder-policy", "cross-origin-resource-policy", "access-control-allow-origin", "x-xss-protection", "server", "x-powered-by", "via", "cache-control", "content-type", "alt-svc", "content-language"];
  const rb = rob.v?.body, agents = /* @__PURE__ */ new Map();
  if (rb) {
    let cur = [], rules = false, lines = 0;
    for (const line of rb.slice(0, 6e4).split("\n")) {
      if (++lines > 3e3) break;
      const m = /^\s*(user-agent|allow|disallow)\s*:([^#]*)/i.exec(line);
      if (!m) continue;
      const k = m[1].toLowerCase(), v = m[2].trim();
      if (k === "user-agent") {
        if (rules) cur = [];
        rules = false;
        const u = v.toLowerCase();
        if (!agents.has(u)) agents.set(u, []);
        cur.push(agents.get(u));
      } else {
        rules = true;
        if (k === "disallow" && v) for (const l of cur) l.push(v);
      }
    }
  }
  const every = agents.get("*") || [], named = [...agents.keys()].filter((k) => k !== "*"), shutOut = named.filter((k) => agents.get(k).includes("/"));
  const body = {
    host,
    root,
    hosted: hosted2,
    checked: (/* @__PURE__ */ new Date()).toISOString(),
    noSite,
    platform,
    blocked: !!wall2,
    checks,
    page: live ? { url: cut2(page.url, 400), status: page.status, ms: page.ms, elsewhere: rootOf(new URL(page.url).hostname) !== root, truncated: page.truncated, http3: H.has("alt-svc") || server2 !== "cloudflare" ? /\bh3\b/.test(H.get("alt-svc") || "") : null } : null,
    unopened: noSite || live ? null : { cert: badCert, why: lost(first2) },
    hops: first2.hops,
    plainHops: plainv.hops,
    plainEnds: plainv.next ? cut2(plainv.next, 400) : null,
    headers: graded ? KEEP2.filter((k) => head(k)).map((k) => [k, cut2(head(k), 1500)]) : null,
    cookies: graded ? cookies : null,
    hsts: hs,
    preload: tld ? { status: "preloaded", by: tld } : pre.v || null,
    securityTxt: sec.v === void 0 ? void 0 : sf,
    robots: rob.v === void 0 ? void 0 : rb ? { rules: every.length, all: every.includes("/"), others: named.length > shutOut.length, paths: uniq2(every).slice(0, 40).map((x) => cut2(x, 120)), blockedBots: shutOut.map((k) => cut2(k, 60)).slice(0, 60) } : null,
    sitemap: map.v,
    meta: doc && graded ? { title: doc.title, description: doc.meta.description || null, lang: cut2(doc.lang, 20) || null, canonical: doc.canonical || null, robots: doc.meta.robots || null, generator: cut2(doc.meta.generator, 120) || null, viewport: !!doc.meta.viewport, social: Object.entries(doc.meta).filter(([k]) => /^(og|twitter|article|fb):/.test(k)).slice(0, 30) } : null,
    third: doc && graded ? { hosts: doc.hosts.slice(0, 150), noSri: doc.noSri } : null,
    mixed: doc && graded ? [...doc.active.map((x) => ({ ...x, active: true })), ...doc.passive].slice(0, 40) : null,
    missed
  };
  return { body, ttl: missed.length ? 120 : 600 };
}
async function domain2(P) {
  const host = hostOf(P.get("host")), root = rootOf(host), hosted2 = HOSTED2.test(host), net = network(), missed = [];
  const src2 = source(missed);
  const own3 = (what, f) => hosted2 ? skip : src2(what, f), rec = (what, name, type) => own3(what, () => records2(net, name, type));
  const A2 = src2("Website address", () => net.dns(host, "A")), A6 = src2("IPv6 address", () => net.dns(host, "AAAA"));
  const NS = own3("Name servers", () => net.dns(root, "NS")), DS = rec("DNSSEC", root, "DS"), MX2 = rec("Mail servers", root, "MX"), TXT2 = rec("Text records", root, "TXT"), DM = rec("DMARC", "_dmarc." + root, "TXT");
  const CA = own3("Certificate rules (CAA)", async () => {
    const [a2, b] = await Promise.all([host === root ? [] : records2(net, host, "CAA"), records2(net, root, "CAA")]);
    return { at: a2.length ? host : root, list: (a2.length ? a2 : b).map(readCaa).filter(Boolean) };
  });
  const STS = own3("MTA-STS", async () => {
    const t = (await records2(net, "_mta-sts." + root, "TXT")).find((x) => /^v=STSv1/i.test(x));
    if (!t) return null;
    const r = await walk(net, `https://mta-sts.${root}/.well-known/mta-sts.txt`, { follow: false, ms: 6e3, cap: 2e4 });
    if (r.slow) throw new Fail("policy file " + r.error);
    if (r.error || r.status !== 200 || !/version:\s*STSv1/i.test(r.body)) return { broken: true };
    return { mode: /^mode:\s*(\w+)/im.exec(r.body)?.[1].toLowerCase(), age: +/^max_age:\s*(\d+)/im.exec(r.body)?.[1] || null, mx: [...r.body.matchAll(/^mx:\s*(\S+)/gim)].map((x) => cut2(x[1], 100)).slice(0, 20) };
  });
  const RPT = own3("TLS reports", async () => (await records2(net, "_smtp._tls." + root, "TXT")).find((x) => /^v=TLSRPTv1/i.test(x)) || null), BIMI = own3("BIMI", async () => (await records2(net, "default._bimi." + root, "TXT")).find((x) => /^v=BIMI1/i.test(x)) || null);
  const CERT = src2("Certificate logs", () => certs(net, host));
  const lists = [
    ["Cloudflare malware filter", () => net.get(`https://security.cloudflare-dns.com/dns-query?name=${host}&type=A`, { ms: 5e3, ttl: 300, headers: { accept: "application/dns-json" } }).then((d) => (d.Answer || []).some((a2) => a2.type === 1 && a2.data === "0.0.0.0"))],
    ["CleanBrowsing security filter", () => filter(net, "https://doh.cleanbrowsing.org/doh/security-filter/", host).then((r) => r.code === 3)]
  ].map(([name, f]) => f().then((blocked) => ({ name, blocked }), (e) => ({ name, error: e instanceof Fail ? e.message : "failed" })));
  const [a, a6] = await Promise.all([A2, A6]);
  if (a.v?.status === 3) throw new Fail("No website or domain with that name exists. Check the spelling.", 404);
  const v4 = uniq2((a.v?.list || []).filter((x) => /^\d+(\.\d+){3}$/.test(x))), v6 = uniq2((a6.v?.list || []).filter((x) => x.includes(":"))), noSite = !!(a.v && a6.v && a.v.status === 0 && a6.v.status === 0 && !v4.length && !v6.length);
  const why0 = "This name has no website.";
  const serversP = (async () => {
    const l = await Promise.all((v4.length ? v4.slice(0, 2) : v6.slice(0, 1)).map((ip) => server(net, ip))), ns2 = uniq2(l.map((x) => x.asn).filter(Boolean));
    const names = Object.fromEntries(await Promise.all(ns2.map(async (n) => [n, await records2(net, `AS${n}.asn.cymru.com`, "TXT").then((x) => x[0] ? asName(x[0]) : null, () => null)])));
    for (const s of l) {
      s.owner = names[s.asn] || null;
      s.scan && (s.shared = SHARED.test(s.owner || "") || !!s.scan.tags?.includes("cdn") || s.scan.names > 25);
      if (!s.shared && RENTED.test(s.owner || "")) s.rented = true;
    }
    const f = l[0];
    if (f && !f.private && !f.shared) f.place = await net.get("https://stat.ripe.net/data/maxmind-geo-lite/data.json?resource=" + f.ip, { ms: 6e3, ttl: 86400 }).then((d) => {
      const p = d.data?.located_resources?.[0]?.locations?.[0];
      return p?.country ? { country: cut2(p.country, 2), city: cut2(p.city, 80) || null } : null;
    }, () => null);
    if (l.some((s) => !s.private && !s.asn)) missed.push({ what: "Address owner", why: "could not be found" });
    if (f?.scan?.error) missed.push({ what: "Shodan InternetDB", why: f.scan.error });
    return l;
  })();
  const spfP = TXT2.then(async (t) => {
    if (!t.v) return t.na ? { na: true } : { lost: t.lost };
    const l = t.v.filter((x) => /^v=spf1(\s|$)/i.test(x));
    return { v: { records: l, ...l.length === 1 ? await countSpf(net, root, l[0]) : {} } };
  });
  const mailP = MX2.then(async (m) => {
    const l = (m.v || []).map((x) => {
      const [p, h = ""] = x.split(/\s+/);
      return { pref: +p, host: h.replace(/\.$/, "").toLowerCase() };
    }).sort((x, y) => x.pref - y.pref), nul = l.length === 1 && !l[0].host, by = MAIL2.find((p) => l.some((x) => p[0].test(x.host)));
    let dkim = null;
    if (by?.[3]) dkim = await net.dns(by[3] + "._domainkey." + root, "TXT").then((r) => r.list.some((x) => /p=[A-Za-z0-9+/]/.test(x)), () => null);
    return { list: nul ? [] : l.slice(0, 30), nul, by, dkim };
  });
  const [ns, ds, mx, dm, ca, sts, rpt, bimi, cert, block, servers, spf, mail2] = await Promise.all([NS, DS, MX2, DM, CA, STS, RPT, BIMI, CERT, Promise.all(lists), serversP, spfP, mailP]);
  for (const b of block) if (b.error) missed.push({ what: b.name, why: b.error });
  const { checks, add } = grader(), DNSAT = "Add this TXT record where you manage DNS for " + root;
  {
    const c = cert.v?.newest[0], t = "Certificate end date", tight = c && !cert.v.partial && c.days < Math.min(14, c.life * 0.25);
    if (noSite) add("Connection", "cert", t, 3, "na", null, why0);
    else if (!c) add("Connection", "cert", t, 3, "unknown", null, cert.lost ? "The public certificate logs could not be read." : "No current certificate for this exact name was found in the public logs we read.");
    else add("Connection", "cert", t, 3, tight ? "warn" : "ok", tight ? 0.3 : 1, `The newest one in the public logs, from ${c.issuer}, ends in ${plural(c.days, "day")}. The site may be using a different one.${cert.v.partial ? " This site has so many that we read only part of the list." : ""}`, tight ? { do: "Check that automatic renewal is working for " + host + ", then renew the certificate." } : null);
  }
  const na = (g, id, t, p, x) => x.na ? (add(g, id, t, p, "na", null, `${root} belongs to the hosting company, so this is not the site owner’s setting.`), true) : x.lost ? (add(g, id, t, p, "unknown", null, "This record could not be read."), true) : false;
  if (!na("Domain", "dnssec", "Signed DNS (DNSSEC)", 3, ds.v ? ns : ds)) {
    const on = ds.v.length, bad = on && ns.v.status === 2;
    add("Domain", "dnssec", "Signed DNS (DNSSEC)", 3, bad ? "bad" : on ? ns.v.ad ? "ok" : "warn" : "warn", bad ? 0 : on ? ns.v.ad ? 1 : 0.5 : 0, bad ? "The signature is broken, so many visitors cannot reach the site." : on ? ns.v.ad ? "Answers for this domain are signed and the signature checks out." : "A key is published, but the DNS service did not confirm the signature." : "Not turned on, as on most sites. It would stop someone forging the answer to where this domain lives.", on && !bad && ns.v.ad ? null : { do: on ? "Compare the DS record at your registrar with the key at your DNS host. They must match." : "Turn on DNSSEC at your DNS host, then add the DS record it gives you at the company where you registered " + root + "." });
  }
  if (!na("Domain", "caa", "Who may issue certificates (CAA)", 3, ca)) {
    const i = ca.v.list.filter((x) => x.tag === "issue" || x.tag === "issuewild"), who2 = cert.v?.newest[0]?.issuer || "", guess = /let.?s encrypt/i.test(who2) ? "letsencrypt.org" : /google/i.test(who2) ? "pki.goog" : /digicert/i.test(who2) ? "digicert.com" : /sectigo|comodo/i.test(who2) ? "sectigo.com" : /globalsign/i.test(who2) ? "globalsign.com" : /amazon/i.test(who2) ? "amazon.com" : /zerossl/i.test(who2) ? "sectigo.com" : /godaddy|starfield/i.test(who2) ? "godaddy.com" : "";
    add("Domain", "caa", "Who may issue certificates (CAA)", 3, i.length ? "ok" : "warn", i.length ? 1 : 0, i.length ? `Only these may issue certificates: ${uniq2(i.map((x) => x.value.split(";")[0].trim() || "nobody")).slice(0, 8).join(", ")}.` : "No limit is set, so any certificate company may issue one for this domain.", i.length ? null : { do: `Add this DNS record at ${root}. ${guess ? "It matches the issuer of the newest certificate we found. Add one line for each other issuer you use." : "Replace the placeholder with the company that issues your certificates."}`, value: `${root}. CAA 0 issue "${guess || "YOUR-CERTIFICATE-COMPANY"}"` });
  }
  if (!na("Domain", "ns", "More than one name server", 2, ns)) {
    const n = ns.v.list.length;
    add("Domain", "ns", "More than one name server", 2, n > 1 ? "ok" : n ? "warn" : "unknown", n > 1 ? 1 : 0, n > 1 ? `${n} name servers answer for ${root}.` : n ? "Only one name server is listed, so the site disappears if it fails." : "No name servers were returned.", n === 1 ? { do: "Add a second name server at your DNS host." } : null);
  }
  const has = mail2.list.length > 0, prov = mail2.by, sp = spf.v;
  if (!na("Email", "spf", "Who may send its email (SPF)", 7, spf)) {
    const t = "Who may send its email (SPF)", r = sp.records[0], end = /(^|\s)([+?~-]?)all(\s|$)/i.exec(r || ""), q = end && (end[2] || "+"), redir = /\sredirect=/i.test(r || ""), val = has ? `v=spf1 ${prov?.[2] ? "include:" + prov[2] : "include:YOUR-EMAIL-PROVIDER"} ~all` : "v=spf1 -all", put2 = { do: DNSAT + " (name: @)." + (has && prov?.[2] ? ` It covers ${prov[1]}; add every other service that sends mail for you.` : has ? " Your email company’s help page gives the name to put in." : " It says this domain sends no mail."), value: val };
    if (!mx.v && !r) add("Email", "spf", t, 7, "bad", 0, "There is no SPF record, so receivers cannot tell real senders from fake ones.", { do: DNSAT + " (name: @), using the name your email company gives you.", value: "v=spf1 include:YOUR-EMAIL-PROVIDER ~all" });
    else if (!r) add("Email", "spf", t, 7, "bad", 0, "There is no SPF record, so receivers cannot tell real senders from fake ones.", put2);
    else if (sp.records.length > 1) add("Email", "spf", t, 7, "bad", 0, `There are ${sp.records.length} SPF records. Only one is allowed, so receivers ignore them all.`, { do: "Merge them into one TXT record at " + root + " and delete the rest." });
    else if (q === "+") add("Email", "spf", t, 7, "bad", 0, "It ends in +all, which lets anyone send as this domain.", { do: "Change the end of the record:", value: "~all" });
    else if (sp.lookups > 10) add("Email", "spf", t, 7, "bad", 0.2, `It needs ${sp.sure ? "" : "at least "}${sp.lookups} DNS lookups. The limit is 10, so receivers may treat it as an error.`, { do: "Remove include: entries for services you no longer use until it needs 10 or fewer." });
    else if (sp.broken.length) add("Email", "spf", t, 7, "bad", 0.2, `It includes ${sp.broken.join(", ")}, which has no valid SPF record. Receivers treat that as an error.`, { do: "Remove or correct: include:" + sp.broken[0] });
    else if (!q && !redir || q === "?") add("Email", "spf", t, 7, "warn", 0.4, "It lists senders but does not say what to do with everyone else.", { do: "End the record with this:", value: "~all" });
    else add("Email", "spf", t, 7, "ok", 1, `${q === "-" ? "Other senders are refused" : q === "~" ? "Other senders are marked as suspicious" : "The rule is kept in another record"}. It needs ${sp.sure ? "" : "at least "}${sp.lookups} of the 10 allowed DNS lookups.`);
  }
  const dmr = dm.v?.filter((x) => /^v=DMARC1(\s|;|$)/i.test(x)) || [], dmt = dmr.length === 1 ? pairs(dmr[0]) : null;
  if (!na("Email", "dmarc", "What happens to fake email (DMARC)", 9, dm)) {
    const t = "What happens to fake email (DMARC)", p = (dmt?.p || "").toLowerCase(), put2 = { do: `${DNSAT} (name: _dmarc).${has || !mx.v ? " Read the reports for a few weeks, then change p=none to p=quarantine, then p=reject." : " The domain takes no mail, so refusing everything is safe if it also sends none."}`, value: has || !mx.v ? `v=DMARC1; p=none; rua=mailto:YOUR-ADDRESS@${root}` : "v=DMARC1; p=reject" };
    if (!dmr.length) add("Email", "dmarc", t, 9, "bad", 0, "There is no DMARC record, so fake email using this name may be delivered.", put2);
    else if (dmr.length > 1) add("Email", "dmarc", t, 9, "bad", 0, `There are ${dmr.length} DMARC records. Only one is allowed, so all are ignored.`, { do: "Delete all but one TXT record at _dmarc." + root + "." });
    else {
      const soft = dmt.t === "y" || dmt.pct && +dmt.pct < 100, sub = (dmt.sp || "").toLowerCase() === "none" && p !== "none", s = (p === "reject" ? 1 : p === "quarantine" ? 0.9 : 0.35) - (p !== "none" && soft ? 0.2 : 0) - (sub ? 0.15 : 0), strong = /^(reject|quarantine)$/.test(p);
      add("Email", "dmarc", t, 9, strong && s >= 0.8 ? "ok" : "warn", s, (p === "reject" ? "Fake email is refused" : p === "quarantine" ? "Fake email goes to spam" : "It only watches. Fake email is still delivered") + (soft && strong ? ", but the rule is only partly applied" : "") + (sub ? ", and subdomains are not covered" : "") + "." + (dmt.rua ? "" : " No address is set to receive reports."), strong && s >= 0.8 ? null : { do: strong ? "Apply the rule in full: remove t=y, pct and sp=none from the record at _dmarc." + root + "." : "Once reports show your real mail passes, change this in the record at _dmarc." + root + ":", ...strong ? {} : { value: "p=quarantine" } });
    }
  }
  if (!hosted2 && mx.v && !has) for (const [id, t, p] of [["mtasts", "Encrypted email delivery (MTA-STS)", 2], ["tlsrpt", "Reports on delivery problems (TLS-RPT)", 1]]) add("Email", id, t, p, "na", null, "This domain does not receive email.");
  else {
    if (!na("Email", "mtasts", "Encrypted email delivery (MTA-STS)", 2, mx.v ? sts : mx)) {
      const s = sts.v, ok = s?.mode === "enforce";
      add("Email", "mtasts", "Encrypted email delivery (MTA-STS)", 2, ok ? "ok" : "warn", ok ? 1 : s && !s.broken ? 0.5 : 0, !s ? "Not set. Someone interfering with the connection could make other mail servers deliver without encryption." : s.broken ? "The DNS record is there, but the policy file is missing or not valid." : ok ? "Senders must use encryption." : `The policy is in ${s.mode || "an unknown"} mode, so it does not protect mail yet.`, ok ? null : s && !s.broken ? { do: `In https://mta-sts.${root}/.well-known/mta-sts.txt, set:`, value: "mode: enforce" } : { do: `Publish this file at https://mta-sts.${root}/.well-known/mta-sts.txt, then add a TXT record named _mta-sts with v=STSv1; id=1`, value: ["version: STSv1", "mode: testing", ...mail2.list.slice(0, 5).map((x) => "mx: " + x.host), "max_age: 604800"].join("\n") });
    }
    if (!na("Email", "tlsrpt", "Reports on delivery problems (TLS-RPT)", 1, mx.v ? rpt : mx)) add("Email", "tlsrpt", "Reports on delivery problems (TLS-RPT)", 1, rpt.v ? "ok" : "warn", rpt.v ? 1 : 0, rpt.v ? "Other mail servers are told where to report problems." : "Not set.", rpt.v ? null : { do: DNSAT + " (name: _smtp._tls):", value: `v=TLSRPTv1; rua=mailto:YOUR-ADDRESS@${root}` });
  }
  if (!hosted2 && !bimi.lost) add("Email", "bimi", "Logo beside its email (BIMI)", 0, "info", null, bimi.v ? "A logo record is published." : "Not set. Optional.");
  const pub = servers.filter((s) => !s.private), shared2 = pub.find((s) => s.shared), seen = pub.filter((s) => s.scan.found), past = seen.some((s) => s.rented) ? " This is a rented server address, so it may have belonged to someone else at the time." : "", E = (id, t, p, f) => noSite ? add("Exposure", id, t, p, "na", null, why0) : shared2 ? add("Exposure", id, t, p, "na", null, `The address belongs to ${shared2.owner || "a shared network"} and serves many sites, so what is seen there says little about this one.`) : !seen.length ? add("Exposure", id, t, p, "unknown", null, pub.some((s) => s.scan.found === false) ? "Shodan has no record of this address. That is not proof that it is safe." : "We have no past scan results for this address.") : f();
  E("ports", "Risky services kept private", 6, () => {
    const l = uniq2(seen.flatMap((s) => s.scan.ports)).filter((p) => RISKY[p]);
    add("Exposure", "ports", "Risky services kept private", 6, l.length ? "bad" : "ok", l.length ? Math.max(0, 0.4 - 0.1 * l.length) : 1, l.length ? `A past scan saw ${l.slice(0, 6).map((p) => `${p} (${RISKY[p]})`).join(", ")}. It may be closed by now.${past}` : "A past scan saw no service that is usually meant to be private. We did not scan it ourselves.", l.length ? { do: `On the firewall for ${seen.map((s) => s.ip).join(" and ")}, block outside access to port ${l.slice(0, 10).join(", ")}, or allow only your own addresses.` } : null);
  });
  E("vulns", "No known software flaws", 6, () => {
    const n = uniq2(seen.flatMap((s) => s.scan.vulns)).length;
    add("Exposure", "vulns", "No known software flaws", 6, n ? "warn" : "ok", n ? 0.4 : 1, n ? `Shodan lists ${plural(n, "possible flaw")} for this address, mostly guessed from version numbers. ${n === 1 ? "It" : "They"} may already be fixed.${past}` : "No known flaws were listed for this address in a past scan.", n ? { do: "Update the software on this server, then check the listed flaws with whoever runs it." } : null);
  });
  {
    const hit = block.filter((b) => b.blocked), said = block.filter((b) => !b.error), sure = hit.some((b) => /^Cloudflare/.test(b.name)), t = "Trusted by safety filters";
    if (noSite) add("Exposure", "blocklists", t, 10, "na", null, why0);
    else add("Exposure", "blocklists", t, 10, hit.length ? sure ? "bad" : "warn" : said.length ? "ok" : "unknown", hit.length ? sure ? 0 : 0.4 : 1, hit.length ? `Blocked by the ${hit.map((b) => b.name).join(" and the ")}. ${said.length > hit.length ? "The other one does not block it. " : ""}These lists can be wrong.` : said.length ? `Not blocked by the ${plural(said.length, "safety filter")} that answered.` : "None of the safety filters answered.", hit.length ? { do: "Check the site for hacked pages or files first. Then ask for a review at: " + hit.map((b) => b.name.split(" ")[0]).join(", ") + "." } : null);
  }
  const body = {
    host,
    root,
    hosted: hosted2,
    noSite,
    checks,
    cert: cert.v || null,
    dns: { a: v4.slice(0, 20), aaaa: v6.slice(0, 20), ns: ns.v ? ns.v.list.map((x) => x.replace(/\.$/, "")).slice(0, 20) : null, caa: ca.v || null, dnssec: ds.v && ns.v ? ds.v.length > 0 : null },
    email: hosted2 ? null : { mx: mx.v ? mail2.list : null, none: mail2.nul, provider: prov?.[1] || null, spf: sp ? { record: cut2(sp.records[0], 900) || null, lookups: sp.lookups ?? null, sure: sp.sure ?? null } : null, dmarc: dm.v ? cut2(dmr[0], 600) || null : void 0, dkim: mail2.dkim, mtasts: sts.v === void 0 ? void 0 : sts.v, tlsrpt: rpt.v === void 0 ? void 0 : rpt.v && cut2(rpt.v, 300), bimi: bimi.v === void 0 ? void 0 : bimi.v && cut2(bimi.v, 300) },
    servers: servers.map((s) => ({ ...s, scan: s.scan && { ...s.scan, ...s.scan.ports ? { ports: s.scan.ports.map((p) => [p, RISKY[p] || COMMON2[p] || "", !!RISKY[p]]), vulnCount: s.scan.vulns.length, vulns: s.scan.vulns.slice(0, 60) } : {} } })),
    blocklists: block,
    missed
  };
  return { body, ttl: missed.length ? 120 : 600 };
}

// server/emails.js
var set = (s) => new Set(s.trim().split(/\s+/));
var FREE2 = set(`gmail.com googlemail.com yahoo.com ymail.com rocketmail.com myyahoo.com yahoo.co.uk yahoo.co.in yahoo.co.jp yahoo.fr yahoo.de yahoo.es yahoo.it yahoo.ca yahoo.com.au yahoo.com.br yahoo.com.mx
outlook.com hotmail.com live.com msn.com passport.com outlook.de outlook.fr outlook.es outlook.co.uk hotmail.co.uk hotmail.fr hotmail.de hotmail.it hotmail.es live.co.uk live.nl live.fr windowslive.com icloud.com me.com mac.com privaterelay.appleid.com
aol.com aim.com proton.me protonmail.com protonmail.ch pm.me tutanota.com tutanota.de tuta.com tuta.io tutamail.com keemail.me zohomail.com zohomail.eu fastmail.com fastmail.fm hushmail.com mail.com email.com usa.com post.com gmx.com gmx.net gmx.de gmx.at gmx.ch gmx.us gmx.co.uk web.de freenet.de t-online.de
yandex.com yandex.ru ya.ru mail.ru inbox.ru list.ru bk.ru internet.ru rambler.ru ukr.net i.ua qq.com foxmail.com 163.com 126.com yeah.net sina.com sina.cn sohu.com 139.com 189.cn aliyun.com naver.com hanmail.net daum.net nate.com kakao.com rediffmail.com
orange.fr wanadoo.fr free.fr laposte.net sfr.fr bbox.fr neuf.fr libero.it virgilio.it tiscali.it alice.it tin.it terra.com.br uol.com.br bol.com.br ig.com.br globomail.com seznam.cz centrum.cz email.cz wp.pl o2.pl onet.pl op.pl interia.pl gazeta.pl abv.bg mail.bg walla.co.il walla.com
btinternet.com btopenworld.com talktalk.net virginmedia.com ntlworld.com blueyonder.co.uk sky.com comcast.net att.net sbcglobal.net bellsouth.net verizon.net cox.net charter.net earthlink.net juno.com netzero.net optonline.net frontier.com windstream.net centurylink.net shaw.ca rogers.com sympatico.ca telus.net bigpond.com bigpond.net.au optusnet.com.au xtra.co.nz
duck.com hey.com inbox.com lycos.com excite.com mailfence.com posteo.de posteo.net mailbox.org runbox.com riseup.net disroot.org startmail.com skiff.com simplelogin.com anonaddy.me addy.io mozmail.com relay.firefox.com`);
var THROW = set(`mailinator.com guerrillamail.com guerrillamail.net guerrillamail.org sharklasers.com grr.la 10minutemail.com 10minutemail.net temp-mail.org tempmail.com tempmail.net tempmailo.com yopmail.com yopmail.fr yopmail.net trashmail.com trashmail.de throwawaymail.com getnada.com nada.email dispostable.com maildrop.cc mailnesia.com fakeinbox.com mintemail.com mohmal.com emailondeck.com moakt.com spamgourmet.com mailcatch.com tempinbox.com burnermail.io discard.email minutemail.com`);
var THROWLIST = "https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf";
var HOSTED3 = set(`github.io gitlab.io pages.dev workers.dev netlify.app vercel.app herokuapp.com web.app firebaseapp.com onrender.com fly.dev surge.sh blogspot.com wordpress.com wixsite.com weebly.com squarespace.com myshopify.com webflow.io framer.website carrd.co notion.site tumblr.com substack.com medium.com azurewebsites.net amazonaws.com cloudfront.net ghost.io neocities.org glitch.me replit.app`);
var PURPOSE = [
  ["Security reports", "security psirt cert csirt soc vulnerability vulnerabilities disclosure bugbounty secure"],
  ["Abuse and spam reports", "abuse phishing spam fraud report reports trust safety trustandsafety"],
  ["Privacy", "privacy dpo gdpr datenschutz dataprotection datarequest datarequests dsar privacidad privacidade unsubscribe optout ccpa"],
  ["Press and media", "press media news newsroom pr presse prensa stampa pressoffice communications comms editorial editor editors redaktion redaction journalists"],
  ["Jobs", "jobs job careers career hr recruiting recruitment recruiter talent apply hiring people humanresources karriere bewerbung empleo rrhh vacancies internships internship"],
  ["Sales", "sales sale vertrieb ventas vendite commercial quotes quote orders order bestellung wholesale business enterprise newbusiness demo leads"],
  ["Support", "support help helpdesk service services customerservice customercare customer customers care kundenservice kundendienst soporte assistance sav technical tech servicedesk client clients returns shipping delivery warranty complaints complaint accessibility"],
  ["Billing and accounts", "billing accounts account accounting finance payments payment invoices invoice invoicing buchhaltung rechnung rechnungen facturation facturacion ap ar payable payables receivable accountspayable accountsreceivable treasury refunds"],
  ["Legal", "legal copyright dmca compliance agent law licensing license licences licence ethics whistleblower notices notice trademarks trademark permissions rights"],
  ["Partners", "partners partner partnership partnerships affiliates affiliate vendors vendor suppliers supplier procurement purchasing resellers reseller alliances sponsors sponsor sponsorship"],
  ["Investors", "investors investor ir investorrelations shareholders"],
  ["Marketing", "marketing ads advertising advertise advertisers promo promotions events event newsletter newsletters social community campaigns brand branding"],
  ["Website and systems", "webmaster postmaster hostmaster admin administrator root it noc network ops operations sysadmin web website dns domains domain api dev developer developers engineering devrel opensource oss git"],
  ["Does not take replies", "noreply donotreply notifications notification mailer mailerdaemon bounce bounces alerts alert no reply donot"],
  ["Bookings", "booking bookings reservations reservation reservierung tickets ticket travel tours rentals"],
  ["General contact", "info information contact contacts contactus hello hi hey mail email emails office general enquiries enquiry inquiries inquiry ask questions question team kontakt contacto contato contatti buero reception welcome feedback post admissions registrar library members membership donate donations donation giving volunteer volunteers research education studio shop store secretary secretariat sekretariat headquarters hq mailbox desk public relations foundation management feedbacks survey"]
].map(([p, w]) => [p, set(w)]);
var VOC = new Map(PURPOSE.flatMap(([p, w]) => [...w].map((x) => [x, p])));
var NAMES = set(`aaron adam adrian aidan alan albert alejandro alessandro alex alexander alexandra ali alice alison amanda amber amelia amit amy ana andre andrea andreas andrei andrew andy angela anita anja ann anna anne annette anthony antonio anya ashley barbara beatriz ben benjamin bernd beth bill bjorn bob brad brandon brenda brian bruce carl carla carlos carol caroline catherine charles charlotte chloe chris christian christina christine christopher claire claudia colin craig cristina cynthia daniel daniela danielle dave david dean deborah denise dennis diana diego dirk dominic donald donna dorothy doug douglas duncan edward elena eleanor eli elizabeth ellen emily emma eric erik erin ethan eva evan felix fernando fiona florian francesca francesco francis frank fred gabriel gareth gary geoff george gerald giovanni giulia graham greg gregory hannah hans harry heather heidi helen helena henrik henry holly hugo ian ines ingrid irene isabel isabelle ivan jack jacob jake james jamie jan jane janet jason jean jeff jeffrey jennifer jenny jens jeremy jessica jill jim joan joanna joe joel johan john johanna jon jonas jonathan jordan jorge jose joseph josh joshua juan judith julia julian julie justin karen karin karl kate katherine kathleen katie keith kelly ken kenneth kevin kim klaus kristin kyle lars laura lauren laurent leah lee leo leon lewis liam linda lisa liz louis louise luca lucas lucia lucy luis luke lynn manuel marc marcel marco marcus margaret maria marie mark markus marta martin mary mateo matt matthew matthias maurice max megan melanie melissa michael michel michelle miguel mike mohamed mohammed monica nadia nancy natalie natasha nathan neil nicholas nick nicola nicolas nicole nikhil nina noah nora oliver olivia omar oscar pablo pamela patricia patrick paul paula pedro peter petra phil philip philipp philippe pierre priya rachel rafael rahul raj ralf raymond rebecca renee ricardo richard rob robert roberto robin roger ronald rosa rose ross ruth ryan sally sam samantha samuel sandra sanjay sara sarah scott sean sebastian sergio shannon sharon simon sofia sonia sophia sophie stefan stefanie stephanie stephen steve steven stuart sue susan susanne sven sylvia tanya tara teresa terry theresa thomas tim timothy tina tobias todd tom tony tracy ulrich uwe valerie vanessa vera veronica victor victoria vincent virginia walter wendy will william wolfgang yan yasmin yuki yusuf zoe`);
var DUMMY = /^(?:e?x+a?mple|exemple|beispiel|ejemplo|sample|test|testing|tester|xx+|abc|foo|bar|foobar|name|names|yourname|your[._-]?(?:name|email|mail|address)|you|user|username|usuario|benutzer|someone|somebody|anyone|person|recipient|emailaddress|email[._-]address|myemail|my[._-]?name|firstname|lastname|first|last|fname|lname|(?:first|fname|firstname|vorname|prenom|nombre)[._-]?(?:last|lname|lastname|nachname|nom|surname|apellido)|(?:john|jane|joe)[._-]?(?:doe|smith|bloggs|public)|j(?:ohn)?[._-]?doe|max[._-]?mustermann|erika[._-]?mustermann|mustermann|placeholder|dummy|local[._-]?part|image|img|icon|logo|sprite|null|undefined|nobody)\d{0,3}$/;
var FILE = /\.(?:png|jpe?g|gif|webp|svg|avif|ico|bmp|css|js|mjs|map|json|woff2?|ttf|eot|mp4|webm|pdf|html?|php|aspx?)$/;
var ENT3 = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "", zwj: "", zwnj: "", commat: "@", period: ".", lowbar: "_", hyphen: "-", dash: "-", sol: "/", colon: ":", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", aacute: "á", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", ccedil: "ç", aring: "å", oslash: "ø", aelig: "æ", lsqb: "[", rsqb: "]", lbrack: "[", rbrack: "]", lpar: "(", rpar: ")" };
var code = (n) => n > 0 && n < 1114112 && !(n >= 55296 && n < 57344) ? String.fromCodePoint(n) : "";
var decode = (s) => s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));?/gi, (m, x, d, n) => x ? code(parseInt(x, 16)) : d ? code(+d) : ENT3[n] ?? m).replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "");
var unpct = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s.replace(/%([0-7][0-9a-f])/gi, (m, h) => String.fromCharCode(parseInt(h, 16)));
  }
};
var plain4 = (s) => decode(s.replace(/<wbr\b[^<>]*>/gi, "").replace(/<[^<>]*>/g, " "));
var leftOf = (s) => {
  const a = s.indexOf("<"), b = s.indexOf(">");
  if (b >= 0 && (a < 0 || b < a)) s = s.slice(b + 1);
  return plain4(s.replace(/(?:<[^<>]*>)+\s*$/, ""));
};
var rightOf = (s) => {
  const a = s.lastIndexOf("<");
  if (a > s.lastIndexOf(">")) s = s.slice(0, a);
  return plain4(s.replace(/^\s*(?:<[^<>]*>)+/, ""));
};
var dots = (s) => s.replace(/\s*[[({]\s*(?:dot|punkt|punto|point|\.)\s*[\])}]\s*/gi, ".").replace(/([a-z0-9])\s+(?:dot|punkt)\s+(?=[a-z0-9])/gi, "$1.");
function split(html) {
  const re = /<!--|<(script|style)\b/gi, ld = [];
  let out = "", at = 0, m;
  while (m = re.exec(html)) {
    out += html.slice(at, m.index) + " ";
    let from = re.lastIndex, head = "";
    if (m[1]) {
      const g = html.indexOf(">", from);
      if (g < 0) {
        at = html.length;
        break;
      }
      head = html.slice(from, Math.min(g, from + 3e3));
      from = g + 1;
    }
    let e, z;
    if (!m[1]) {
      e = html.indexOf("-->", from);
      z = e + 3;
    } else {
      const t = "</" + m[1];
      e = html.indexOf(t, from);
      if (e < 0) {
        const o = t === t.toLowerCase() ? t.toUpperCase() : t.toLowerCase();
        e = html.indexOf(o, from);
      }
      z = e + t.length;
    }
    if (m[1] && /ld\+json/i.test(head) && ld.length < 20) ld.push(html.slice(from, e < 0 ? void 0 : e).slice(0, 2e5));
    if (e < 0) {
      at = html.length;
      break;
    }
    at = re.lastIndex = z;
  }
  return { html: out + html.slice(at), ld };
}
function cfDecode(hex) {
  const k = parseInt(hex.slice(0, 2), 16);
  let s = "";
  for (let i = 2; i + 1 < hex.length; i += 2) s += "%" + (parseInt(hex.slice(i, i + 2), 16) ^ k).toString(16).padStart(2, "0");
  return unpct(s);
}
var STOP = set("us me it him her them look find visit online here available out live only based shop arrive meet stay work working");
function hits(o, own3) {
  const out = [];
  let s = o.html;
  if (/&(?:#0*64|#x0*40|commat)\b/i.test(s)) s = s.replace(/&#0*64;?|&#x0*40;?|&commat;/gi, "@");
  const near2 = (x) => x.includes("display") ? x.replace(/<(span|b|i|em|small)\s[^<>]{0,200}display:\s*none[^<>]{0,200}>[^<]{0,80}<\/\1>/gi, "") : x;
  const put2 = (a, how, i, name) => {
    const m = /^\s*(?:mailto:)?([a-z0-9][a-z0-9._%+'-]{0,63})@((?:[a-z0-9-]{1,63}\.)+[a-z][a-z0-9-]{1,30})\.?\s*$/i.exec(a);
    if (m && out.length < 3e3) out.push({ l: m[1].toLowerCase(), d: m[2].toLowerCase(), how, i, name });
  };
  const mailto = (v, i) => {
    for (const a of unpct(decode(v).replace(/^\s*mailto:/i, "").split("?")[0]).split(/[,;]/)) put2(a, "link", i);
  };
  if (s.includes("data-cfemail") || s.includes("email-protection#")) for (const m of s.matchAll(/(?:data-cfemail=["']?|email-protection#)([0-9a-f]{6,600})/gi)) for (const a of cfDecode(m[1]).split("?")[0].split(/[,;]/)) put2(a, "cf", m.index);
  if (s.includes("%40")) for (const m of s.matchAll(/mailto:([^"'<>\s@]{1,200}%40[^"'<>\s]{3,800})/gi)) mailto(m[1], m.index);
  let was = 0, lt = -1, gt = -1;
  const at = (i, e, direct) => {
    if (i < was) {
      was = 0;
      lt = gt = -1;
    }
    const step = s.slice(was, i), a = step.lastIndexOf("<"), b = step.lastIndexOf(">");
    if (a >= 0) lt = was + a;
    if (b >= 0) gt = was + b;
    was = i;
    if (lt > gt) {
      if (!direct || i - lt > 3e3) return;
      const w = s.slice(lt, i), k = Math.max(w.lastIndexOf('"'), w.lastIndexOf("'"), w.lastIndexOf("="));
      if (k < 0) return;
      const q = lt + k;
      const v = /^[^"'<>\s]{3,900}/.exec(s.slice(q + 1, q + 901))?.[0] || "";
      if (/^mailto:/i.test(decode(v.slice(0, 80)))) mailto(v, i);
      return;
    }
    if (direct && /^(?:[\d"'\/\\{}()<,;=]|$)/.test(s.slice(e, e + 1)) && !/^<|^\d[a-z\d-]*\.[a-z]/i.test(s.slice(e, e + 40))) return;
    let L2 = leftOf(near2(s.slice(Math.max(0, i - 400), i))), R2 = rightOf(near2(s.slice(e, e + 400)));
    const gap = /\s$/.test(L2) || /^\s/.test(R2);
    if (!direct) {
      L2 = dots(L2).trimEnd();
      R2 = dots(R2).trimStart();
    } else if (gap) {
      if (!/\s$/.test(L2) || !/^\s/.test(R2)) return;
      L2 = L2.trimEnd();
      R2 = R2.trimStart();
    }
    const l = /[a-z0-9][a-z0-9._%+'-]{0,63}$/i.exec(L2.slice(-80))?.[0];
    let d = /^(?:[a-z0-9-]{1,63}\.)+[a-z][a-z0-9-]{1,30}/i.exec(R2)?.[0];
    if (!l || !d) return;
    if (L2[L2.length - l.length - 1] === "/") return;
    if (/^(?:git|ssh|hg|svn)$/i.test(l) && R2[d.length] === ":") return;
    if (!direct && /^\s/.test(s[i]) && STOP.has(l.toLowerCase())) return;
    d = d.replace(/\.[A-Z][a-z]+$/, (x) => isHost(d.slice(0, -x.length).toLowerCase()) ? "" : x);
    if (direct && gap && !own3.some((o2) => under3(d.toLowerCase(), o2))) return;
    put2(l + "@" + d, direct && !gap ? "text" : "spelled", i);
  };
  let n = 0;
  for (let i = s.indexOf("@"); i >= 0 && n++ < 3e3; i = s.indexOf("@", i + 1)) at(i, i + 1, true);
  if (/[[({]\s?(?:at|ät|æt|arroba|@)\s?[\])}]/i.test(s)) {
    n = 0;
    for (const m of s.matchAll(/[[({]\s?(?:at|ät|æt|arroba|@)\s?[\])}]/gi)) {
      if (n++ > 500) break;
      at(m.index, m.index + m[0].length, false);
    }
  }
  if (/\sdot\s/i.test(s)) {
    n = 0;
    for (const m of s.matchAll(/\sat\s(?=\s{0,5}[\w-]{1,63}\s{1,5}dot\s)/gi)) {
      if (n++ > 500) break;
      at(m.index, m.index + m[0].length, false);
    }
  }
  for (const j of o.ld.slice(0, 20)) {
    let v;
    try {
      v = JSON.parse(j.trim().replace(/^\/\*.*?\*\/|\/\*.*?\*\/$/g, ""));
    } catch {
      for (const m of j.matchAll(/"email"\s*:\s*"([^"]{3,200})"/g)) put2(m[1], "data");
      continue;
    }
    let k = 0;
    const walk2 = (x, dep) => {
      if (!x || typeof x !== "object" || dep > 12 || k++ > 5e3) return;
      for (const [key, val] of Object.entries(x)) {
        if (key.toLowerCase() === "email") for (const e of [val].flat()) typeof e === "string" && put2(decode(e).trim(), "data", void 0, /person/i.test(String(x["@type"])) ? String(x.name || "") : "");
        else walk2(val, dep + 1);
      }
    };
    walk2(v, 0);
  }
  return { list: out, text: s };
}
var under3 = (d, o) => d === o || d.endsWith("." + o);
var junk = (l, d) => DUMMY.test(l) || FILE.test(d) || /^[0-9a-f]{20,}$/.test(l) || /^(?:example\.(?:com|org|net)|(?:your|my)?(?:domain|company|website|site|email)\.com|sentry\.io|.*\.sentry\.io|.*\.wixpress\.com)$/.test(d) || /\.\.|\.$/.test(l) || l.length > 40 && /\d{6}/.test(l);
var words2 = (t, n = 0) => {
  if (VOC.has(t)) return VOC.get(t);
  if (n > 3) return null;
  for (let i = t.length - 3; i >= 2; i--) if ((i > 3 || n === 0 && i > 1) && VOC.has(t.slice(0, i)) && words2(t.slice(i), n + 1)) return VOC.get(t.slice(0, i));
  return null;
};
function shared(l) {
  const p = l.replace(/\+.*$/, "").split(/[._-]+/).map((x) => x.replace(/\d+$/, "")).filter(Boolean);
  if (!p.length) return null;
  if (p.length > 1 && NAMES.has(p[0]) && !VOC.has(p[0])) return null;
  const j = words2(p.join(""));
  if (j) return j;
  for (const x of p) {
    const w = x.length > 1 && words2(x);
    if (w) return w;
  }
  const c = /^([a-z]{4,})([a-z]{2})$/.exec(p.join(""));
  return c && /^(?:uk|us|eu|de|fr|es|it|nl|ca|au|in|jp|br|ie|ch|at|be|se|no|dk|pl|sg|ny|la|sf)$/.test(c[2]) ? words2(c[1]) : null;
}
var NOTNAME = set("new york los angeles san francisco hong kong united kingdom states great britain north south east west central america europe asia africa australia germany france london berlin paris madrid tokyo toronto city street road avenue floor building suite box the our your please email mail phone fax call write send data protection officer agent department dept division team office desk centre center group company limited ltd inc gmbh llc manager director head chief president general head designated online website web shop store e-mail bug bounty open source my no do product products project projects digital global local national international university school college hospital hotel bank museum library");
var fold = (s) => s.toLowerCase().replace(/ß/g, "ss").replace(/ø/g, "o").replace(/æ/g, "ae").replace(/ł/g, "l").normalize("NFD").replace(/[^a-z]/g, "");
var germ = (s) => fold(s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"));
var FORMS = [["first.last", (f, l) => f + "." + l], ["first_last", (f, l) => f + "_" + l], ["first-last", (f, l) => f + "-" + l], ["firstlast", (f, l) => f + l], ["f.last", (f, l) => f[0] + "." + l], ["flast", (f, l) => f[0] + l], ["first.l", (f, l) => f + "." + l[0]], ["firstl", (f, l) => f + l[0]], ["last.first", (f, l) => l + "." + f], ["lastfirst", (f, l) => l + f], ["lastf", (f, l) => l + f[0]], ["last.f", (f, l) => l + "." + f[0]], ["first", (f) => f], ["last", (f, l) => l]];
var kept = /* @__PURE__ */ new Map();
var fold2 = (s) => {
  let v = kept.get(s);
  if (!v) {
    if (kept.size > 5e3) kept.clear();
    const a = fold(s), b = germ(s);
    kept.set(s, v = a === b ? [a] : [a, b]);
  }
  return v;
};
function fromName(l, text, sure) {
  const flat = l.replace(/[^a-z]/g, "");
  if (flat.length < 2) return null;
  for (const run of text.matchAll(/\p{Lu}[\p{L}'’-]+(?:\s+(?:\p{Lu}\.|\p{Lu}[\p{L}'’-]+|van|von|de|der|den|di|da|la)){1,60}/gu)) {
    const w = run[0].split(/\s+/).filter((x) => {
      const f = fold2(x)[0];
      return f.length > 1 && (sure || !VOC.has(f) && !NOTNAME.has(f));
    });
    if (!w.some((x) => fold2(x).some((y) => flat.includes(y)))) continue;
    for (let i = 0; i < w.length; i++) for (let j = i + 1; j < Math.min(w.length, i + 5); j++) for (const a of fold2(w[i])) for (const b of [...fold2(w[j]), ...j > i + 1 && /^(?:van|von|de|der|den|di|da|la)$/.test(w[j - 1]) ? fold2(w[j - 1] + w[j]) : []]) for (const [n, g] of FORMS) {
      if (a && b && g(a, b) === l && (n !== "first" && n !== "last" || sure || n === "first" && NAMES.has(a))) return n;
    }
  }
  return null;
}
function byShape(l) {
  const m = /^([a-z]+)([._-])([a-z]{2,})$/.exec(l);
  if (m) {
    if (NOTNAME.has(m[1]) || NOTNAME.has(m[3])) return null;
    if (m[1].length === 1) return m[2] === "." ? { form: "f.last", weak: true } : null;
    if (NAMES.has(m[1])) return { form: "first" + m[2] + "last" };
    if (NAMES.has(m[3])) return m[2] === "." ? { form: "last.first" } : null;
    return m[2] === "." ? { form: "first.last", weak: true } : null;
  }
  return NAMES.has(l) ? { form: "first" } : null;
}
var CAT = [
  ["contact", "Contact", /^(?:contact(?:s|us|form|page|info|formulier|gegevens|ar|eer|ez)?|kontakt\w{0,10}|contatt[oi]|contattaci|contato|contacto|contactenos|contactez|touch|yhteystiedot|iletisim)$/],
  ["imprint", "Imprint", /^(?:imprint|impressum|mentions|aviso|colophon|colofon)$/],
  ["about", "About", /^(?:about(?:us)?|ueber|uber|über|(?:ueber|uber|über)uns|chi|siamo|qui|sommes|propos|sobre|quienes|somos|who)$/],
  ["team", "Team", /^(?:teams?|people|staff|leadership|equipe|équipe|equipo|directory|faculty|management|devteam)$/],
  ["press", "Press", /^(?:press|pressroom|presse|newsroom|media|prensa|stampa|imprensa)$/],
  ["privacy", "Privacy", /^(?:privacy|privacypolicy|datenschutz\w{0,10}|privacidad|privacidade|confidentialité|confidentialite|gdpr)$/],
  ["legal", "Legal", /^(?:legal|terms|tos|termsofservice|termsofuse|agb|conditions)$/],
  ["support", "Support", /^(?:support|help|helpdesk|hilfe|ayuda|customerservice|aide)$/]
];
var FILL = set("the our my us we are a an of and for to in get reach meet read learn more page pages info information center centre hub office offices company corporate policy policies notice statement service services use conditions details form general global website site kit relations inquiries enquiries customer contents legales légales legal legale uns a-propos à de la le les en nous su qui on html htm php aspx asp en-us en-gb uk us eu at here wikipedia wiki special disclaimer");
var catOf = (t) => {
  t = t.toLowerCase().replace(/&/g, " ").split(/[\s\-_.+:/|,’'"!]+/).filter(Boolean);
  if (!t.length || t.length > 5) return null;
  for (const c of CAT) {
    let hit = false, ok = true;
    for (const w of t) if (c[2].test(w)) hit = true;
    else if (!FILL.has(w)) {
      ok = false;
      break;
    }
    if (hit && ok) return c;
  }
  return null;
};
var HINT = /conta|konta|touch|impr|mentions|aviso|colo(?:ph|f)on|about|ueber|(?:%C3%9C|ü|u)ber-?uns|chi-siamo|qui-somm|propos|sobre|quienes|who|team|people|staff|leadership|equip|directory|faculty|management|press|media|newsroom|prensa|stampa|privac|datens|confident|gdpr|legal|terms|tos\b|agb|condit|support|help|hilfe|ayuda|aide|yhteys|iletisim/i;
var SKIP = /log-?(?:in|out)|sign-?(?:in|up|out)|register|cart|basket|checkout|search|delete|\.(?:pdf|jpe?g|png|gif|svg|zip|docx?|xlsx?|pptx?|mp[34]|xml|rss|ics|js|css)$/i;
var HREF = /\shref\s*=\s*(?:"([^"]{0,1000})"|'([^']{0,1000})'|([^\s"'<>]{1,1000}))/i;
function links(html, base, root) {
  const out = /* @__PURE__ */ new Map(), home = new URL(base);
  let all = [];
  for (let i = html.indexOf("<a "); i >= 0 && all.length < 2e4; i = html.indexOf("<a ", i + 3)) all.push(i);
  if (all.length > 700) all = all.slice(0, 350).concat(all.slice(-350));
  for (const i of all) {
    const g = html.indexOf(">", i);
    if (g < 0 || g - i > 3e3) continue;
    const h = html.indexOf("href", i);
    if (h < 0 || h > g) continue;
    const tag = html.slice(h - 1, g);
    let near2 = html.slice(g + 1, g + 200);
    const z = near2.indexOf("</a");
    if (z >= 0) near2 = near2.slice(0, z);
    if (!HINT.test(near2) && !HINT.test(tag.length > 200 ? tag.slice(0, 200) : tag)) continue;
    const ref = HREF.exec(tag);
    if (!ref) continue;
    let u;
    try {
      u = new URL(decode(ref[1] ?? ref[2] ?? ref[3]).trim(), base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || !under3(u.hostname, root) || u.port || u.username || SKIP.test(u.pathname)) continue;
    const away = u.hostname.replace(/^www\./, "") !== home.hostname.replace(/^www\./, ""), first2 = u.hostname.split(".")[0];
    if (away && /^[a-z]{2,3}(?:-[a-z]+)?$/.test(first2) && !/^(?:www|pr|ir|hr|go|app|dev)$/.test(first2)) continue;
    u.hash = "";
    u.search = "";
    const seg = u.pathname.split("/").filter(Boolean);
    if (seg.length > 5 || u.pathname === "/" && !away) continue;
    const t = plain4(near2).replace(/\s+/g, " ").trim(), last = unpct(seg.at(-1) || first2), slug = catOf(last), c = slug || seg.length < 4 && t.length < 40 && catOf(t);
    if (c && !out.has(u.href)) out.set(u.href, { u: u.href, k: c[0], what: c[1], s: CAT.indexOf(c) + seg.length * 2 + (away ? 5 : 0) + (slug ? 0 : 6), slug: !!slug });
  }
  return [...out.values()].sort((a, b) => a.s - b.s);
}
var same2 = (v) => {
  if (!/[%\u0080-\uffff]/.test(v)) return v;
  return v.replace(/[\u0080-\uffff]+/g, (x) => {
    try {
      return encodeURIComponent(x);
    } catch {
      return x;
    }
  }).replace(/%([0-9a-f]{2})/gi, (m, h) => {
    const c = String.fromCharCode(parseInt(h, 16));
    return /[a-z0-9._~-]/i.test(c) ? c : m.toUpperCase();
  });
};
function robots2(txt2) {
  const G2 = [];
  let g = null, open2 = false;
  for (let line of txt2.replace(/^\ufeff/, "").slice(0, 524288).split(/\r\n?|\n/)) {
    const c = line.indexOf("#");
    if (c >= 0) line = line.slice(0, c);
    const x = line.indexOf(":");
    if (x < 1) continue;
    const k = line.slice(0, x).trim().toLowerCase(), v = line.slice(x + 1).trim();
    if (k === "user-agent") {
      if (!open2) {
        g = { a: [], r: [] };
        G2.push(g);
        open2 = true;
      }
      g.a.push(v.toLowerCase());
    } else if (k === "allow" || k === "disallow") {
      open2 = false;
      if (g && v && g.r.length < 2e4) g.r.push([k === "allow", v]);
    }
  }
  let use = G2.filter((g2) => g2.a.some((a) => a.split("/")[0] === "tracepoint"));
  if (!use.length) use = G2.filter((g2) => g2.a.includes("*"));
  const R2 = use.flatMap((g2) => g2.r).map(([a, v]) => [a, same2(v)]);
  const hit = (p, v) => {
    const end = v.endsWith("$");
    if (end) v = v.slice(0, -1);
    const q = v.split("*");
    if (!p.startsWith(q[0])) return false;
    let i = q[0].length;
    for (let n = 1; n < q.length; n++) {
      if (end && n === q.length - 1) return p.length - q[n].length >= i && p.endsWith(q[n]);
      const j = p.indexOf(q[n], i);
      if (j < 0) return false;
      i = j + q[n].length;
    }
    return !end || i === p.length;
  };
  return (u) => {
    const p = same2(u.pathname + u.search);
    let best = -1, ok = true;
    for (const [a, v] of R2) if (v.length > best || v.length === best && a) {
      if (hit(p, v)) {
        best = v.length;
        ok = a;
      }
    }
    return ok;
  };
}
var UA5 = "Mozilla/5.0 (compatible; Tracepoint/1.0)";
var Shut = class extends Fail {
  constructor(state, url) {
    super(state);
    this.state = state;
    this.url = url;
  }
};
async function open(u, { ms, max = 3, cap, spend, gate, cf }) {
  const signal = AbortSignal.timeout(ms), again = () => {
    try {
      spend();
      return true;
    } catch {
      return false;
    }
  };
  let url = new URL(u);
  for (let i = 0; ; i++) {
    if (!/^https?:$/.test(url.protocol) || !isHost(url.hostname) || url.port || url.username) throw new Fail("sent us somewhere we will not follow");
    const no = gate && await gate(url, i);
    if (no) throw new Shut(no, url.href);
    spend();
    let r;
    try {
      r = await ask(url.href, { redirect: "manual", headers: { "user-agent": UA5, accept: "text/html,application/xhtml+xml,*/*;q=.8", "accept-language": "en" }, signal, ...cf ? { cf } : {} }, again);
    } catch (e) {
      throw new Fail(e?.name === "TimeoutError" ? "took too long to answer" : "did not answer");
    }
    if (LOST[r.status]) {
      r.body?.cancel().catch(() => {
      });
      throw new Fail(LOST[r.status]);
    }
    const to = r.headers.get("location");
    if (to && r.status >= 300 && r.status < 400) {
      r.body?.cancel().catch(() => {
      });
      if (i >= max) throw new Fail("redirects too many times");
      try {
        url = new URL(to, url);
      } catch {
        throw new Fail("sent a broken redirect");
      }
      continue;
    }
    const o = { url: url.href, status: r.status, headers: r.headers, body: "", truncated: false }, type = r.headers.get("content-type") || "";
    if (!r.body || r.status >= 400 || !/html|text\/plain|^$/i.test(type)) {
      r.body?.cancel().catch(() => {
      });
      return o;
    }
    const rd = r.body.getReader(), bits = [];
    let n = 0;
    try {
      for (; ; ) {
        const { done, value } = await rd.read();
        if (done) break;
        bits.push(value);
        n += value.length;
        if (n >= cap) {
          o.truncated = true;
          rd.cancel().catch(() => {
          });
          break;
        }
      }
    } catch {
      o.truncated = true;
    }
    const set2 = /charset=["']?([\w-]+)/i.exec(type)?.[1];
    if (set2 && !/^utf-?8$/i.test(set2)) try {
      o.body = new TextDecoder(set2).decode(await new Blob(bits).arrayBuffer());
      o.size = n;
      return o;
    } catch {
    }
    o.body = await utf8(bits);
    o.size = n;
    return o;
  }
}
var PROFILE = /<meta[^<>]{0,80}property=["']og:type["'][^<>]{0,40}content=["'](?:profile|music\.musician|video\.other)["']|"@type"\s*:\s*"ProfilePage"/i;
function reader(t0, root, left) {
  const S = { pages: [], memo: /* @__PURE__ */ new Map(), bytes: 0, home: null, top: root }, rules = /* @__PURE__ */ new Map(), end = t0 + 18e3;
  const go = (u, ms, o) => {
    ms = Math.min(ms, end - Date.now());
    if (ms < 700) throw new Fail("was skipped because time ran out");
    return open(u, { ms, ...o, spend() {
      if (left-- < 1) throw new Fail("was skipped to keep this quick");
    } });
  };
  S.rules = (o) => {
    if (!rules.has(o)) rules.set(o, (async () => {
      let r;
      try {
        r = await go(o + "/robots.txt", 5e3, { max: 5, cap: 524288, cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 600, "300-599": 0 } } });
      } catch (e) {
        if (!(e instanceof Fail)) throw e;
        return { down: e.message };
      }
      return r.status >= 500 ? { down: "answered with an error (" + r.status + ")" } : { ok: r.status === 200 && !/^\s*<(?:!doctype|html)/i.test(r.body) ? robots2(r.body) : () => true };
    })());
    return rules.get(o);
  };
  const gate = async (at, step) => {
    if (step && S.home && !under3(at.hostname, root) && !under3(at.hostname, S.top)) return "away";
    const R2 = await S.rules(at.origin);
    return R2.down ? "rules" : R2.ok(at) ? null : "blocked";
  };
  S.read = async (u, what, k, guess) => {
    const p = { url: u, what, k };
    S.pages.push(p);
    try {
      const r = await go(u, 6e3, { cap: k === "home" ? 9e5 : 7e5, gate });
      p.url = r.url;
      S.bytes += r.size || 0;
      if (r.status === 404 || r.status === 410) p.state = "missing";
      else if ([401, 403, 429, 503].includes(r.status) || r.headers.get("cf-mitigated")) p.state = "refused";
      else if (r.status >= 400) p.state = "failed";
      else if (!/html|text\/plain|^$/i.test(r.headers.get("content-type") || "")) p.state = "missing";
      else if (guess && PROFILE.test(r.body)) p.state = "profile";
      else {
        const o = k === "security" ? { html: r.body.slice(0, 5e4).replace(/[<>]/g, " "), ld: [], txt: true } : split(r.body);
        p.sig = sig(o.html);
        if (S.pages.some((q) => q !== p && q.state === "read" && (q.url === r.url || q.sig === p.sig))) p.state = "same";
        else {
          p.state = "read";
          p.cut = r.truncated;
          S.memo.set(p, o);
        }
      }
    } catch (e) {
      if (!(e instanceof Fail)) throw e;
      if (e instanceof Shut) {
        p.state = e.state;
        p.url = e.url;
      } else {
        p.state = "failed";
        p.why = e.message;
      }
    }
    return p;
  };
  return S;
}
var sig = (t) => {
  let v = 5381;
  const n = t.length, k = (n >> 9) + 1;
  for (let i = 0; i < n; i += k) v = (v * 33 ^ t.charCodeAt(i)) >>> 0;
  return n.toString(36) + "." + v.toString(36);
};
var MOST = 11;
async function first(host, root, t0) {
  const S = reader(t0, root, 22), { pages, memo: memo2 } = S;
  const bare3 = host.replace(/^www\./, ""), alt = host !== bare3 ? bare3 : host === root ? "www." + host : null, cand = [host, alt].filter(Boolean);
  let base;
  const got = await Promise.all(cand.map((h) => S.rules("https://" + h)));
  const alive = (x) => x.ok || /^answered/.test(x.down);
  let i = got.findIndex((x) => x.ok);
  if (i < 0) i = got.findIndex(alive);
  if (i >= 0) base = "https://" + cand[i];
  else {
    const r = await S.rules("http://" + host);
    if (!alive(r)) throw new Fail(got[0].down);
    base = "http://" + host;
  }
  const home = S.home = await S.read(base + "/", "Home page", "home");
  const at = home.state === "read" ? new URL(home.url) : new URL(base + "/"), top = S.top = rootOf(at.hostname);
  const key = (u) => u.replace(/\/$/, "").toLowerCase(), tried = /* @__PURE__ */ new Set([key(home.url), key(base)]);
  let found = home.state === "read" ? links(memo2.get(home).html, home.url, under3(at.hostname, root) ? root : top) : [];
  const pick2 = (l, n) => {
    const got2 = [], have = new Set(pages.filter((p) => p.state === "read").map((p) => p.k));
    for (const pass of [0, 1]) for (const x of l) {
      if (got2.length >= n) break;
      const y = key(x.u);
      if (tried.has(y) || pass === 0 && have.has(x.k) || pass === 1 && (!x.slug || !/contact|about|team|imprint|press/.test(x.k))) continue;
      tried.add(y);
      have.add(x.k);
      got2.push(x);
    }
    return got2;
  };
  const sec = async () => {
    const p = await S.read(at.origin + "/.well-known/security.txt", "Security contact file", "security");
    if (p.state === "read" && !/^\s*contact\s*:/im.test(memo2.get(p).html)) {
      p.state = "missing";
      memo2.delete(p);
    }
    return p;
  };
  const room = Math.max(0, Math.min(3, Math.ceil((4e5 - S.bytes) / Math.max(6e4, S.bytes))));
  if (home.state !== "rules") await Promise.all([...home.state === "blocked" ? [] : [sec()], ...pick2(found, room).map((x) => S.read(x.u, x.what, x.k))]);
  let more = [];
  if (home.state === "read" || home.state === "missing") {
    for (const [p, b] of memo2) if (p !== home && p.k !== "security" && (/contact|about|team/.test(p.k) || new Set(found.map((x) => x.k)).size < 4)) found.push(...links(b.html, p.url, rootOf(new URL(p.url).hostname) === root ? root : top));
    found.sort((a, b) => a.s - b.s);
    const n = MOST - pages.length;
    more = pick2(found, n);
    const kinds = new Set(found.map((x) => x.k));
    if (more.length < 4 && !pages.some((p) => p.state === "same")) {
      const g = kinds.has("contact") ? [] : ["contact"];
      if (kinds.size < 3) g.push("about", "contact-us", "privacy", "legal", "imprint", "team", "press");
      more = more.concat(pick2(g.map((x) => ({ u: at.origin + "/" + x, slug: true, k: x.replace("-us", ""), guess: true })), Math.min(6, n - more.length)));
    }
  }
  return { S, final: at.hostname, more: more.map((x) => [x.k, x.guess ? 1 : 0, x.u].join("~")) };
}
async function rest(P, root, t0) {
  const top = isHost(P.get("top") || "") ? rootOf(P.get("top")) : root, list = P.getAll("p").map((x) => {
    const m = /^([a-z]{4,8})~([01])~(https?:\/\/\S{4,900})$/.exec(x), c = m && CAT.find((c2) => c2[0] === m[1]);
    let u;
    try {
      u = m && new URL(m[3]);
    } catch {
    }
    if (!c || !u || u.port || u.username || !isHost(u.hostname) || !under3(u.hostname, root) && !under3(u.hostname, top)) throw new Fail("That page is not part of " + root, 400);
    return { u: u.href, k: c[0], what: c[1], guess: m[2] === "1" };
  });
  if (!list.length || list.length > 3) throw new Fail("Ask for one to three pages at a time", 400);
  const S = reader(t0, root, 14), next = /* @__PURE__ */ new Map();
  S.home = true;
  S.top = top;
  await Promise.all(list.map((x) => S.read(x.u, x.what, x.k, x.guess)));
  for (const [p, b] of S.memo) if (/contact|about|team/.test(p.k)) {
    for (const x of links(b.html, p.url, rootOf(new URL(p.url).hostname) === root ? root : top)) if (!next.has(x.k)) next.set(x.k, x.k + "~0~" + x.u);
  }
  return { S, final: top, more: [...next.values()] };
}
var MX = [[/(?:^|\.)(?:google|googlemail)\.com$|(?:^|\.)smtp\.goog$/, "Google"], [/\.protection\.outlook\.com$|\.mx\.microsoft$/, "Microsoft 365"], [/\.pphosted\.com$|\.ppe-hosted\.com$/, "Proofpoint"], [/\.mimecast(?:-offshore)?\.(?:com|co\.za)$/, "Mimecast"], [/\.zoho(?:\.com|\.eu|\.in|corp\.com|mail\.com)?/, "Zoho Mail"], [/\.protonmail\.ch$|\.proton\.me$/, "Proton Mail"], [/\.messagingengine\.com$/, "Fastmail"], [/\.icloud\.com$/, "iCloud Mail"], [/\.amazonaws\.com$/, "Amazon"], [/\.mx\.cloudflare\.net$/, "Cloudflare Email Routing"], [/\.cf-emailsecurity\.net$/, "Cloudflare Email Security"], [/\.iphmx\.com$/, "Cisco Secure Email"], [/\.barracudanetworks\.com$/, "Barracuda"], [/\.messagelabs\.com$/, "Broadcom (Symantec) Email Security"], [/\.trendmicro\.(?:com|eu)$/, "Trend Micro"], [/\.secureserver\.net$/, "GoDaddy"], [/\.ovh\.net$/, "OVH"], [/\.gandi\.net$/, "Gandi"], [/\.registrar-servers\.com$|\.privateemail\.com$/, "Namecheap"], [/\.hostinger\.com$/, "Hostinger"], [/\.(?:ionos|1and1|kundenserver|perfora)\.(?:com|de|co\.uk|net)$/, "IONOS"], [/\.yandex\.(?:net|ru)$/, "Yandex"], [/\.qq\.com$/, "Tencent"], [/\.rackspace\.com$|\.emailsrvr\.com$/, "Rackspace"], [/\.mailgun\.org$/, "Mailgun"], [/\.sendgrid\.net$/, "SendGrid"], [/\.improvmx\.com$/, "ImprovMX"], [/\.forwardemail\.net$/, "Forward Email"], [/\.hornetsecurity\.com$/, "Hornetsecurity"], [/\.migadu\.com$/, "Migadu"], [/\.mailbox\.org$/, "mailbox.org"], [/\.strato\.de$|\.rzone\.de$/, "Strato"], [/\.sophos\.com$/, "Sophos"], [/\.mailspamprotection\.com$/, "SiteGround"], [/\.titan\.email$/, "Titan"], [/\.one\.com$/, "one.com"], [/\.infomaniak\.ch$/, "Infomaniak"]];
var ask2 = async (n, t) => {
  const r = await dns(n, t);
  if (r.status !== 0 && r.status !== 3) throw new Fail("could not be looked up");
  return r;
};
async function receives(d) {
  const { data, missed } = await settle({ mx: () => ask2(d, "MX"), a: () => ask2(d, "A"), aaaa: () => ask2(d, "AAAA") }), o = { missed: [] };
  if (!data.mx) {
    o.accepts = null;
    o.missed.push({ what: "mail servers", why: missed.find((m) => m.what === "mx").why });
    return o;
  }
  if (data.mx.status === 3) return { ...o, exists: false, accepts: false, why: "gone", servers: [] };
  const l = data.mx.answers.map((a) => {
    const [p, h = ""] = a.data.trim().split(/\s+/);
    return { pref: +p || 0, host: h.replace(/\.$/, "").toLowerCase() };
  }).sort((a, b) => a.pref - b.pref);
  o.exists = true;
  o.servers = l.filter((x) => x.host).slice(0, 20);
  if (l.length && !o.servers.length) return { ...o, accepts: false, why: "null" };
  if (o.servers.length) {
    o.providers = [...new Set(o.servers.map((x) => MX.find(([r]) => r.test(x.host))?.[1] || (under3(x.host, d) ? "Its own servers" : rootOf(x.host))))].slice(0, 5);
    return { ...o, accepts: true, why: "mx" };
  }
  if (data.a?.answers.length || data.aaaa?.answers.length) return { ...o, accepts: null, why: "implicit" };
  if (!data.a || !data.aaaa) {
    o.missed.push({ what: "the domain address", why: "could not be looked up" });
    return { ...o, accepts: null };
  }
  return { ...o, accepts: false, why: "none" };
}
function spfOf(txts) {
  const r = txts.filter((t2) => /^v=spf1(?:\s|$)/i.test(t2));
  if (!r.length) return { state: "none" };
  if (r.length > 1) return { state: "many", record: r[0].slice(0, 1500) };
  const t = r[0].toLowerCase().split(/\s+/), all = t.find((x) => /^[-~?+]?all$/.test(x)), re = t.find((x) => x.startsWith("redirect="));
  if (t.length === 2 && t[1] === "-all") return { state: "nosend", record: r[0] };
  return { state: all ? { "-": "strict", "~": "soft", "?": "neutral" }[all[0]] || "open" : re ? "redirect" : "neutral", record: r[0].slice(0, 1500), includes: t.filter((x) => /^[+?~-]?include:/.test(x)).map((x) => x.split(":")[1]).slice(0, 20) };
}
function dmarcOf(txts) {
  const r = txts.filter((t) => /^v\s*=\s*DMARC1\s*(?:;|$)/i.test(t));
  if (!r.length) return { state: "none" };
  if (r.length > 1) return { state: "many", record: r[0].slice(0, 1e3) };
  const g = Object.fromEntries(r[0].split(";").map((x) => x.split("=").map((y) => y.trim())).filter((x) => x.length > 1).map(([k, ...v]) => [k.toLowerCase(), v.join("=")])), p = (g.p || "").toLowerCase();
  return { state: ["none", "quarantine", "reject"].includes(p) ? { none: "watch", quarantine: "quarantine", reject: "reject" }[p] : "broken", pct: /^\d+$/.test(g.pct || "") ? Math.min(100, +g.pct) : 100, reports: !!g.rua, record: r[0].slice(0, 1e3) };
}
async function mail(d) {
  const [r, x] = await Promise.all([receives(d), settle({ spf: async () => spfOf((await ask2(d, "TXT")).answers.map((a) => a.data)), dmarc: async () => dmarcOf((await ask2("_dmarc." + d, "TXT")).answers.map((a) => a.data)) })]);
  const { missed, ...rest2 } = r;
  return { mail: { ...rest2, ...x.data }, missed: [...missed, ...x.missed] };
}
var DAY = 86400;
var mem = /* @__PURE__ */ new Map();
var spot = (d) => new Request("https://project-tracepoint.pages.dev/_cache/hunter/" + d);
var saved = {
  async get(d, env) {
    const m = mem.get(d);
    if (m && m.until > Date.now()) return m.v;
    try {
      const v = await env.HUNTER_CACHE?.get("hunter:" + d, "json");
      if (v) return v;
    } catch {
    }
    try {
      const r = await globalThis.caches?.default?.match(spot(d));
      if (r) return await r.json();
    } catch {
    }
    return null;
  },
  async put(d, v, s, env) {
    if (mem.size > 300) mem.delete(mem.keys().next().value);
    mem.set(d, { v, until: Date.now() + s * 1e3 });
    try {
      await env.HUNTER_CACHE?.put("hunter:" + d, JSON.stringify(v), { expirationTtl: s });
    } catch {
    }
    try {
      await globalThis.caches?.default?.put(spot(d), Response.json(v, { headers: { "cache-control": "public, max-age=" + s } }));
    } catch {
    }
  }
};
async function hunter(d, env) {
  const key = String(env.HUNTER_KEY || "").trim();
  if (!key) throw new Fail("Unknown search", 400);
  const old = await saved.get(d, env);
  if (old) return { body: { ...old, saved: true }, ttl: 3600 };
  const pause = await saved.get("!pause", env);
  if (pause) return { body: { mode: "hunter", domain: d, state: pause.state }, ttl: 0 };
  const call = async (p) => {
    let r;
    try {
      r = await fetch("https://api.hunter.io/v2/" + p, { headers: { "x-api-key": key, accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(1e4) });
    } catch {
      return { state: "down" };
    }
    let b = null;
    try {
      b = await r.json();
    } catch {
    }
    if (r.ok && b?.data) return { b };
    const why = JSON.stringify(b?.errors || "");
    return { state: r.status === 401 ? "badkey" : r.status === 429 ? "quota" : r.status === 403 ? "busy" : r.status === 451 ? "legal" : r.status === 400 && /pagination/.test(why) ? "down" : r.status === 400 || r.status === 404 ? "refused" : "down" };
  };
  const stop = async (s) => {
    if (s === "quota" || s === "badkey") await saved.put("!pause", { state: s }, s === "quota" ? 3600 : 300, env);
    if (s === "legal") await saved.put(d, { mode: "hunter", domain: d, state: s }, 7 * DAY, env);
    return { body: { mode: "hunter", domain: d, state: s }, ttl: 0 };
  };
  const q = "?domain=" + encodeURIComponent(d), c = await call("email-count" + q);
  if (c.state && ["badkey", "quota", "legal"].includes(c.state)) return stop(c.state);
  const n = c.b ? { total: +c.b.data.total || 0, shared: +c.b.data.generic_emails || 0, named: +c.b.data.personal_emails || 0 } : null;
  let out = { mode: "hunter", domain: d, state: "ok", count: n, emails: [], pattern: null, asked: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10) };
  if (!n || n.total > 0) {
    const s = await call("domain-search" + q + "&limit=10");
    if (s.state) return stop(s.state);
    const D = s.b.data, pt = typeof D.pattern === "string" && /^[{}a-z0-9._-]{3,40}$/i.test(D.pattern) ? D.pattern : null;
    out.pattern = pt;
    out.total = Number.isFinite(+s.b.meta?.results) ? +s.b.meta.results : n?.total ?? null;
    if (D.webmail || D.disposable) return stop("refused");
    for (const e of (Array.isArray(D.emails) ? D.emails : []).slice(0, 10)) {
      const a = String(e?.value || "").toLowerCase(), [l, h] = a.split("@");
      if (!/^[a-z0-9][a-z0-9._%+'-]{0,63}$/.test(l || "") || !h || !under3(h, d) || junk(l, h)) continue;
      out.emails.push({
        address: a,
        kind: e.type === "generic" ? "shared" : "named",
        confidence: Number.isFinite(+e.confidence) && e.confidence != null ? Math.max(0, Math.min(100, +e.confidence)) : null,
        checked: typeof e.verification?.status === "string" ? e.verification.status.slice(0, 20) : null,
        guessed: /infer|guess/i.test(String(e.provenance || "")),
        sources: (Array.isArray(e.sources) ? e.sources : []).filter((x) => /^https?:\/\//i.test(x?.uri || "")).slice(0, 5).map((x) => ({ url: String(x.uri).slice(0, 600), seen: String(x.last_seen_on || x.extracted_on || "").slice(0, 10), live: typeof x.still_on_page === "boolean" ? x.still_on_page : null }))
      });
    }
  }
  if (!out.emails.length) out.state = "none";
  await saved.put(d, out, 30 * DAY, env);
  return { body: out, ttl: 3600 };
}
var POP = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "proton.me", "protonmail.com", "aol.com", "live.com", "gmx.com"];
var near = (a, b) => {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2);
};
async function throwaway(d) {
  const up = d.split(".").map((_, i, a) => a.slice(i).join(".")).slice(0, -1);
  if (up.some((x) => THROW.has(x))) return true;
  const t = await api(THROWLIST, { ms: 7e3, ttl: DAY, text: true });
  if (t.length < 2e4) throw new Fail("sent an unreadable answer");
  return up.some((x) => t.startsWith(x + "\n") || t.includes("\n" + x + "\n"));
}
async function check(raw) {
  const a = String(raw || "").trim().replace(/^mailto:/i, "");
  if (!a) throw new Fail("Enter an email address, such as info@example.com", 400);
  if (a.length > 400) throw new Fail("That is too long to be an email address", 400);
  const at = a.lastIndexOf("@"), l = a.slice(0, at), d = a.slice(at + 1).toLowerCase().replace(/\.$/, ""), bad = [];
  if (at < 1) bad.push(at < 0 ? "There is no @ sign." : "There is nothing before the @ sign.");
  else {
    if (/\s/.test(a)) bad.push("It contains a space.");
    if (l.includes("@")) bad.push("It has more than one @ sign.");
    else if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~\-\u0080-\uffff\s]+$/i.test(l)) bad.push("The part before the @ sign has a character that is not allowed.");
    if (l.startsWith(".") || l.endsWith(".") || l.includes("..")) bad.push("Dots cannot come first, last or twice in a row before the @ sign.");
    if (l.length > 64) bad.push("The part before the @ sign is longer than 64 characters.");
    if (a.length > 254) bad.push("It is longer than 254 characters.");
  }
  let h = null;
  if (at >= 0 && d && !/[\s/:?#@\\]/.test(d)) try {
    h = hostOf(d);
  } catch {
  }
  if (at >= 0 && !h) bad.push("The part after the @ sign is not a public domain name.");
  const o = { mode: "check", address: a, valid: !bad.length, problems: bad, domain: h, missed: [] };
  if (!h) return { body: o, ttl: 0 };
  const low2 = l.toLowerCase();
  o.shared = shared(low2);
  o.noreply = o.shared === "Does not take replies" || /^(?:no|do-?not)[._-]?reply/.test(low2);
  o.free = FREE2.has(h);
  const typo = !o.free && POP.find((p) => near(h, p));
  if (typo) o.maybe = typo;
  const { data, missed } = await settle({ mail: () => receives(h), disposable: () => throwaway(h) });
  if (data.mail) {
    const { missed: m, ...r } = data.mail;
    o.mail = r;
    o.missed.push(...m);
  }
  o.disposable = data.disposable;
  o.missed.push(...missed.map((m) => ({ ...m, what: m.what === "disposable" ? "the list of throwaway mail services" : m.what })));
  return { body: o, ttl: 0 };
}
async function emails(P, env = {}) {
  const mode = P.get("mode") || "";
  if (mode === "check") return check(P.get("address"));
  if (mode && mode !== "hunter" && mode !== "more") throw new Fail("Unknown search", 400);
  const t0 = Date.now(), host = hostOf(P.get("host")), bare3 = host.replace(/^www\./, "") || host, own3 = [...HOSTED3].find((x) => bare3.endsWith("." + x));
  if (HOSTED3.has(bare3) && bare3.split(".").length > 1 && /\.(?:io|dev|app|sh)$/.test(bare3)) throw new Fail("That is a hosting service. Enter one site on it instead.", 400);
  const root = own3 ? bare3.split(".").slice(-own3.split(".").length - 1).join(".") : isHost(bare3) ? rootOf(bare3) : rootOf(host);
  if (FREE2.has(root) || FREE2.has(bare3)) throw new Fail("Addresses at " + root + " belong to private people, because anyone can open one there. This tool only covers organisations with their own domain. You can still check a single address.", 400);
  if (THROW.has(root)) throw new Fail("There is no organisation to list, because " + root + " gives out throwaway addresses.", 400);
  if (mode === "hunter") return hunter(root, env);
  const got = (f) => f.then((v) => ({ v }), (e) => {
    if (!(e instanceof Fail)) {
      console.log("emails crawl bug", e?.stack);
      return { why: "could not be read" };
    }
    if (e.status === 400) throw e;
    return { why: e.message };
  });
  if (mode === "more") {
    const W3 = await got(rest(P, root, t0));
    if (W3.why) throw new Fail(W3.why);
    const body2 = { domain: root, missed: [], ...gather(W3.v, root, own3), more: W3.v.more };
    return { body: body2, ttl: body2.pages.every((p) => p.state !== "failed") ? 3600 : 60 };
  }
  const [M, W2] = await Promise.all([mail(root), got(first(host, root, t0))]);
  if (W2.why && M.mail.exists === false) throw new Fail("No records exist for " + root + ", so that name is not in use.", 404);
  const missed = [...M.missed], body = { host, domain: root, hunter: String(env.HUNTER_KEY || "").trim() ? true : void 0, mail: M.mail, site: !!W2.v, addresses: [], total: 0, other: { ids: [], shared: [] }, junk: 0, pages: [], more: [] };
  if (W2.why) missed.unshift({ what: "the website", why: W2.why });
  else {
    Object.assign(body, gather(W2.v, root, own3));
    body.more = W2.v.more;
    body.top = W2.v.final;
  }
  body.missed = missed;
  const good = body.pages.some((p) => p.state === "read") && !missed.length;
  return { body, ttl: good ? 3600 : 60 };
}
function gather({ S, final }, root, own3) {
  const { pages, memo: memo2 } = S, end = rootOf(final), lab = (x) => x.split(".")[0], o_ = {};
  const mine = [root];
  if (end !== root && !own3) {
    if (lab(end) === lab(root) && !FREE2.has(end)) {
      mine.push(end);
      o_.also = end;
    } else o_.moved = end;
  }
  const got = /* @__PURE__ */ new Map(), other = /* @__PURE__ */ new Map(), bad = /* @__PURE__ */ new Set();
  let tests = 0;
  for (const [p, b] of memo2) {
    const { list, text } = hits(b, mine), here = /* @__PURE__ */ new Set();
    for (const x of list) {
      const l = x.l.replace(/^(?:%20|u003[ce]|%22|')+/, "").replace(/'+$/, ""), a = l + "@" + x.d;
      if (!l) continue;
      if (!isHost(x.d) || junk(l, x.d)) {
        bad.add(a);
        continue;
      }
      if (!mine.some((o) => under3(x.d, o))) {
        const o = other.get(a) || { a, d: x.d, l, p: [] };
        if (!o.p.includes(p)) o.p.push(p);
        other.set(a, o);
        continue;
      }
      let e = got.get(a);
      if (!e) {
        const s = shared(l);
        got.set(a, e = { address: a, kind: s ? "shared" : "unclear", purpose: s || void 0, pages: [] });
      }
      if (!here.has(a)) {
        here.add(a);
        e.pages.push({ url: p.url, what: p.what, how: x.how });
      }
      if (e.kind !== "shared" && !e.proved && tests < 80) {
        tests++;
        const f = x.name ? fromName(l, x.name, true) : x.i == null ? null : fromName(l, plain4(leftCut(text.slice(Math.max(0, x.i - 500), x.i + 300))), false);
        if (f) {
          e.form = f;
          e.proved = true;
          e.kind = "named";
        } else if (x.name) e.kind = "named";
      }
    }
    p.found = here.size;
  }
  for (const e of got.values()) if (e.kind !== "shared" && !e.proved) {
    const f = byShape(e.address.split("@")[0]);
    if (f) {
      Object.assign(e, f);
      if (!f.weak) e.kind = "named";
    }
  }
  const all = [...got.values()].sort((a, b) => RANK2[a.kind] - RANK2[b.kind] || b.pages.length - a.pages.length), od = [...other.values()], team2 = od.filter((o) => !FREE2.has(o.d) && shared(o.l) && !/^(?:no|do-?not)[._-]?reply/.test(o.l));
  return {
    ...o_,
    total: all.length,
    addresses: all.slice(0, 300).map((e) => ({ ...e, pages: e.pages.slice(0, 6) })),
    junk: bad.size,
    /* On other domains only shared mailboxes are listed (security@google.com on youtube.com), never what may be a person. The rest are counted; ids are marks for counting each once. */
    other: { ids: od.slice(0, 300).map((o) => sig(o.a)), shared: team2.slice(0, 15).map((o) => ({ address: o.a, purpose: shared(o.l), pages: o.p.slice(0, 3).map((p) => ({ url: p.url, what: p.what })) })) },
    pages: pages.map((p) => ({ url: p.url, what: p.what, state: p.state, found: p.found || 0, cut: p.cut || void 0, why: p.why, sig: p.state === "read" ? p.sig : void 0 }))
  };
}
var RANK2 = { shared: 0, named: 1, unclear: 2 };
var leftCut = (s) => {
  const a = s.indexOf("<"), b = s.indexOf(">");
  return b >= 0 && (a < 0 || b < a) ? s.slice(b + 1) : s;
};

// server/index.js
var wrap = (k, f) => async (P, env, request) => {
  try {
    const o = await f(P, env || {}, request);
    return json(o.body, 200, o.ttl ?? 300);
  } catch (e) {
    const own3 = e instanceof Fail;
    if (!own3) console.log("domain tool bug in " + k, e?.stack);
    return json({ error: own3 ? e.message[0].toUpperCase() + e.message.slice(1) : "Something went wrong. Try again." }, own3 ? e.status : 500);
  }
};
var routes = Object.fromEntries(Object.entries({ whois, dnsmap, tech, wayback, webcheck, emails }).map(([k, f]) => [k, wrap(k, f)]));
export {
  routes
};
