/* Server side of the Equipment lookup tool. Fixed hosts only. Never receives a full VIN, MAC address or IMEI: the page sends only the part that names the model or maker. */
const UA={'user-agent':'Tracepoint'},MS=8000;
const V={'x-content-type-options':'nosniff'};
const send=(b,s,ttl)=>Response.json(b,{status:s,headers:{...V,'cache-control':ttl?'private, max-age='+Math.min(ttl,3600):'no-store'}});
const bad=m=>send({error:m},400);
/* Good answers are kept at the edge under a made-up address, so repeat lookups do not reach the source again */
async function kept(key,ttl,make){
  const store=globalThis.caches?.default,at='https://equipment.cache.invalid/'+encodeURIComponent(key);
  try{const r=await store?.match(at);if(r)return send(await r.json(),200,ttl)}catch{}
  const b={...await make(),time:new Date().toISOString()};
  try{await store?.put(at,Response.json(b,{headers:{'cache-control':'public, max-age='+ttl}}))}catch{}
  return send(b,200,ttl);
}
const ask=async(u,ok404)=>{const r=await fetch(u,{headers:{...UA,accept:'application/json'},signal:AbortSignal.timeout(MS)});if(!r.ok&&!(ok404&&[400,404].includes(r.status)))throw Error(r.status);return r.json()};
const str=(v,n=200)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):typeof v==='number'?String(v):'';

/* ---------- names ----------
   Registers of makers also hold private people. Rule: a legal form (Ltd, GmbH) means a company, so the name is shown.
   Without one, a first name, a title or the shape of a personal name anywhere means it is held back, even if that hides a few real firms. */
const LEGAL=new RegExp('(?:^|[\\s,()&+.-])(?:'+
  '(?:inc|incl|incorporat(?:ed|ion)|l\\.?l\\.?c|ltda?|limited|limitada|lda|corp|corporation|company|companies|g?mbh|ohg|kgaa|aktiengesellschaft|s\\.?a\\.?r\\.?l|s[àa]rl|s\\.?r\\.?l\\.?u?|s\\.?p\\.?a|s\\.? ?r\\.? ?o|d\\.?o\\.?o|sp\\. ?[kjz]\\.?|bvba|cvba|sprl|aps|asa|oyj|p\\.?l\\.?c|l\\.?l\\.?p|pte|pty|p\\/l|bhd|berhad|sdn|[cop]?jsc|ooo|ооо|zao|uab|sia|kft|zrt|nyrt|eood|fzco|fze|pbc|co\\.)(?=$|[\\s.,)(/&+-])'+
  '|(?:co|ag|kg|ug|se|s\\.?a|s\\.?a\\.?[usc]|s\\.?l\\.?u?|a\\.?s|a\\.?ş|d\\.?d|b\\.?v|n\\.?v|a\\.?b|a[/\\\\]s|oy|o[üu]|l\\.?p|k\\.? ?k|pt|ood|e\\.v|e?hf|a\\.d)(?=[\\s.,)]*(?:$|\\()))','i');
const TRADE=/\b(?:technolog\w*|tech|electro\w*|elektro\w*|electric\w*|systems?|syst[eè]mes?|sistem\w*|industr\w*|international|wireless|communications?|networks?|laborator\w*|labs?|devices?|instruments?|semiconductors?|universit\w*|institut\w*|foundation|department|ministry|division|agency|council|group|gruppe|holdings?|products?|manufacturing|manufacturers?|mfg|solutions?|enterprises?|engineering|telecom\w*|mobile|digital|motors?|motorcycles?|motorsports?|trailers?|vehicles?|cycles?|choppers?|automotive|trucks?|bus(?:es)?|coach(?:es)?|boats?|campers?|homes|works?|controls?|lighting|imaging|software|hardware|computers?|computing|robotics?|sensors?|security|power|energy|audio|video|media|design|aerospace|aviation|medical|scientific|equipment|machine\w*|tools?|supply|services?|metal|steel|welding|fabricat\w*|partners|associates|bank|studios?)\b/i;
const FIRST=new Set('aaron abdul abdullah abigail abraham achim adam adrian adriana adrien agnes agnieszka agustin ahmad ahmed ahmet aidan ajay ajit akihiko akihiro akio akira alain alan albert alberto albrecht aldo alejandra alejandro aleksandar aleksander aleksandr aleksandra aleksei aleksey alessandra alessandro alessio alexander alexandr alexandra alexandre alexandru alexei alexey alfonso alfred alfredo alice alicia alison allan allison alois alvaro alyssa amanda amelia amit amy ana anatoly anders andras andre andreas andrei andrej andres andrew andrey andrzej angela angelo anil anita anja anke ankit ann anna anne annette anthony antje anton antonella antonio antonios arash armando armin arne arnold artem arthur artur arturo arun arvind ashish ashley ashok atsushi attila audrey aurelien avi axel ayman balazs baptiste barbara barry bartosz bastian beatrice beatriz behzad bengt benjamin benoit bernardo bernd bernhard bertrand bjarne bjorn blanca bob bobby bogdan boguslaw bohdan bonnie boris borislav brad bradley brandon brenda brent brett brian brigitte bruce bruno bryan burak burkhard byron caleb calvin carl carla carlo carlos carmen carol caroline carolyn carrie carsten casey catalina catherine cathy cecile cedric cees cengiz cesar chantal charles charlie charlotte cheryl chiara chris christian christina christine christoph christophe christopher christos cihan cindy claire clarence claude claudia claudio claus clement clifford clyde colin connie constantin cornelia corrado cosmin costas craig cristian cristiano cristina csaba curtis cynthia cyril czeslaw daisuke damian damien dan daniel daniela daniele danielle danny dario dariusz darrell darren daryl dave david davide debbie deborah debra deepak denis denise dennis derek detlef diana diane didier diego dieter dietmar dietrich dimitri dimitrios dimitris dinesh dirk dmitri dmitriy dmitry domenico dominic dominique donald donna doris dorota dorothy doug douglas dragan dumitru dusan dustin dwayne dylan eberhard eckhard eddie edgar edith edmund edouard eduardo edward edwin egon eileen einar elaine eleanor elena elijah elizabeth elke ella ellen emanuele emil emile emilio emily emma emmanuel emre enrico enrique enzo erhard eric erica erich erik erin erkan ernest ernesto ernst erol erwin esteban esther ethan etienne eugene eugenio evan evelyn evgeni evgeny ewa ewald fabien fabio fabrice fabrizio faisal farhad farid fatih fatima federico fedor felipe ferdinand ferenc fernanda fernando filip filippo flavio florian frances francesca francesco francis francisca francisco francois frans frantisek franz fred frederic frederick frederik friedrich fritz gabor gabriel gabriela gaetano garrett gary gaston gaurav gavin geir genevieve gennady geoffrey georg george georges georgi georgios gerald gerard gerardo gerd gerhard gerrit gheorghe giacomo giancarlo gianfranco gianluca gianni gijs gilles giorgio giovanni girish giulia giulio giuseppe gokhan gonzalo goran gottfried greg gregory grigory grzegorz guenter guenther guido guillaume guillermo gunnar gunter gunther gustav gustavo gyorgy hakan halil hamid hannah hannes hans harald harish harold harriet harry hartmut hasan hassan heather hector heidi heike heiko heiner heinrich heinz helen helga helmut helmuth hendrik henk henning henri henrik henry henryk herbert hermann hernan herve hideaki hideki hideo hiroaki hiroki hiroshi hiroyuki holger horst hossein howard hubert hugh humberto huseyin hussain hussein ian ibrahim ignacio igor ilya imran imre ingo ingrid ioan ioannis irena irina isaac isabel isabella isabelle ismael ismail istvan itay ivan ivana jaap jacek jack jackie jacob jacqueline jacques jaime jake jakob jakub james jamie jan jane janet janez janice janos janusz jared jaromir jaroslav jaroslaw jason javier jean jeanette jeff jeffery jeffrey jennifer jenny jens jeremiah jeremy jeroen jerome jerry jerzy jesper jesse jessica jill jim jimmy jiri jitendra joachim joan joanna joanne joao joaquin jochen joe joel joerg johan johann johannes john johnny jon jonas jonathan joost jorg jorge jorgen jorn jose josef joseph joshua jozef jozsef juan juanita judith judy juergen jukka julia julie julien julio junichi junji juraj jurgen justin jutta kamil karen karin karl karlheinz karsten karthik katherine kathleen kathryn kathy katie katja katrin kazimierz kazuhiko kazuhiro kazuo kees keiichi keiji keith kenichi kenji kenneth kevin khaled khalid kimberly kirill kjell klaas klaus knud koen koichi koji konrad konstantin konstantinos kristian kristin krzysztof kurt kyle ladislav lajos larry lars lasse laszlo laura lauren laurence laurent laurie lawrence lech leif leonard leonardo leonid leroy leslie lester leszek levent linda lindsay lisa lloyd loic lorenzo lori lothar louise luca lucas lucia luciano lucien ludger ludovic ludwig luigi luis luisa lukas lukasz luke lutz maarten maciej magnus mahesh mahmoud makoto maksim malcolm manfred manish manoj manuel marc marcel marcela marcelo marcia marcin marco marcos marcus marek margaret margarita maria mariana mariano marie marilyn mario marius mariusz marjorie marko markus marlene marta martha martijn martin martina marvin mary maryam masaaki masahiro masaki masanori masao masashi masato massimo mateo mathew mathias mathieu mats matt matteo matthew matthias matthieu matti maureen maurice mauricio maurizio mauro maxim maxime maxwell megan mehdi mehmet melanie melissa melvin michael michal micheal michel michela michele michelle mieczyslaw miguel mihai mihail mikael mike mikhail mikko miklos mikolaj mildred milos miloslav milton mircea mireille miriam mirko miroslav miroslaw mitchell mohamad mohamed mohammad mohammed mohsen moises monica monika monique morten moshe muhammad mukesh murali murat mustafa nadav nancy naoki naomi natalia natalie natasha nathalie nathan nathaniel naveen neil nguyen nicholas nick nicola nicolai nicolas nicole nicolo niels nihat nikhil nikita nikola nikolai nikolaos nikolay nikos nils nitin nobuo nobuyuki norbert norio octavio olaf olav ole oleg oleksandr oleksiy olga oliver olivia olivier omar ondrej onur osamu oskar osman otto ovidiu owen pablo pamela panagiotis pankaj paolo pascal pasquale patrice patricia patrick paul paula pauline paulo pavel pawel pedro peggy pekka petar peter petr petra petro petros petter pham phil philip philipp philippe phillip phyllis pierluigi piero pierre pieter pietro piotr pradeep prakash pramod prasad prashant praveen predrag preston priya przemyslaw rachel radek radoslav radoslaw radovan radu rafael rafal raffaele rahul rainer rajendra rajesh rajiv rakesh ralf ralph ramesh ramiro ramon randall randy raphael rasmus raul ravi raymond rebecca reginald reiner reinhard reinhold remi remy renate renato renaud reza rhonda ricardo riccardo richard rick rishaad robert roberta roberto rocco rodney rodolfo rodrigo roel roger rohit roland rolf romain ron ronald ronen ronny rosemary rostislav roy ruben rudi rudiger rudolf rudy ruediger ruslan russell ruth ruud ryan ryszard sabine sabrina sachin salvador salvatore sam samantha samir samuel sandeep sander sandor sandra sanjay sanjeev santiago santosh sara sarah satish satoru satoshi saul saurabh scott sean sebastian sebastien seiichi seiji selcuk seppo serdar serge sergei sergey sergio sergiy serkan seth shane shannon sharon shaun shawn sheila shigeru shinichi shinji shirley shlomo sidney siegfried sigrid silke silvia silvio simon slawomir slobodan sophia sophie soren sorin spyros sridhar srinivas stacy staffan stan stanislav stanislaw stavros stefan stefania stefano steffen stelios stepan stephan stephane stephanie stephen steve steven stewart stig stuart sue suleyman sunil suresh susan susana susanne suzanne sven svend svetlana sylvain sylvia sylvie szymon tadashi tadeusz takahiro takashi takeshi tamara tamas tammy tanja tanya taras tariq tatiana ted teresa terrence terry tetsuya thelma theodore theodoros theresa thibault thierry thijs thomas thorsten tibor tiffany tilman tim timo timothy tina tobias toby todd tolga tom tomas tomasz tomislav tommaso tommy tony torben torbjorn torsten toshiaki toshio tracy travis trevor tristan trond tsutomu tsuyoshi tyler tyrone udo ulf ulrich ulrike umberto ursula ute uwe vaclav vadim valentin valerie valerio valery vanessa vasil vasile vasilis vasily venkat venkatesh vernon veronica vicente victoria vijay vikas vikram viktor vincent vincenzo vinod vishal vitaly vittorio vivek vivian vladimir vladislav vojtech volkan volker volodymyr walter walther wanda wendy werner wesley wieslaw wilfried wilhelm willard willem willi william willy wilton wim winfried witold wladyslaw wojciech wolfgang wolfram wouter xavier yann yannick yaroslav yasuhiro yehuda yevgeny yitzhak yolanda yosef yoshihiro yoshio yossi youssef yuichi yuji yukio yulia yuri yury yusuf yutaka yuval yves yvonne zachary zbigniew zdenek zdzislaw zoltan zoran zsolt zygmunt'.split(' '));
/* also ordinary words, so they count only at the start of a short name with no trade word in it */
const MAYBE=new Set('al alex ali allen alma amber amir andrea andy angel april ariel art aurora austin barney ben bernard bert beth betty bill billy blake bo brooke cameron cem chad chandra chase chester clay clinton cody connor corey cornelius cruz crystal daisy dale dana daria dawn dean deniz dick don dora drew duane earl eli elias elio elisa elliott elmer emerson enver erdem eva faith faye felix flora florence florin floyd ford forrest franco frank franklin gail gal gene gil gilbert gina gino glen glenn gloria gordon grace graham grant guy hal hari harvey hazel herman homer hope hugo ida ines ion irene iris ivo ivy jade jasmine jay jenna jesus jo jordan josh joy joyce jun june juno kai karan karim kate kay kelly kemal ken kent kerem kim kira kiran kirk krishna kristen kumar lance lea leah lee leo leon lewis liam lily lina logan lois lora louis luc lucy lynn mac madison manu marina marion mark marlin marshall mason max may mercedes merlin mia mika milan miles milo miranda mohan molly morgan morris nelson nico nina nir noah noam nolan nora norma norman odd ofer olive omer oren ori orlando oscar pat pearl penny per perry pilar pim quentin quinn rae raj ram rami ray regina rene rex rich rob robin rocky roman roni rosa rose ross ruby sal sally sandy selim seymour shai shelby sherry shin sierra silas simone sinan sky sol sonia spencer stanley stein stella sterling stone sydney tal tamer tara tate taylor tess theo thor toni tor troy uri val vera vesa victor ville viola violet virgil virginia vito wade wallace warren wayne whitney will willie willow winston wolf woody yael yair yasin yilmaz zeev ziv zoe'.split(' '));
/* well-known firms and brands that carry a person's name */
const BRAND=/^(?:robert (?:bosch|juliat)|karl storz|carl(?:o gavazzi| zeiss)|herman miller|morgan (?:stanley|schaffer)|paul scherrer|alfred mann|mark roberts motion|douglas lighting|ross controls|helen of troy|thomas (?:& betts|cook)|max weishaupt|peter huber|lockheed martin|stanley black|john (?:deere|lewis)|louis vuitton|hunter douglas|mcdonnell douglas|charles (?:river|industries)|maxim integrated|pietro fiorentini|nidec|leroy|emerson|reiner sct|merlin|e\.? ?f\.? johnson|cp georges|josh\.ai|santa barbara|taylor dyn|andrew rf|isaac instr|mi-jack|franklin (?:france|electric)|andrea inform|ivy bio|harley-davidson|aston martin|philip morris|eli lilly|ernst (?:& young|leitz)|hugo boss|rosemary)/i;
const HAN='bai|cai|cao|chen|cheng|cui|dai|deng|ding|dong|du|duan|fan|fang|feng|fu|gao|gu|guo|han|hao|he|hou|hu|huang|jia|jiang|jin|kang|kong|lai|li|liang|liao|lin|liu|long|lu|luo|ma|mao|meng|mo|pan|peng|qian|qin|qiu|ren|shao|shen|shi|song|su|sun|tan|tang|tian|wan|wang|wei|wen|wu|xia|xiao|xie|xiong|xu|xue|yan|yang|yao|ye|yin|yu|yuan|zeng|zhang|zhao|zheng|zhong|zhou|zhu|zou|kim|lee|park|choi|jung|cho|yoon|jang|lim|seo|kwon|hwang|ahn|hong';
const SYL='(?:[bpmfdtnlgkhjqxzcsryw]|[zcs]h)?(?:[aeiouv]|ai|ei|ao|ou|an|en|ang|eng|ong|er|ia|ie|iao|iu|ian|in|iang|ing|iong|ua|uo|uai|ui|uan|un|uang|ue)',EAST=new RegExp(`^(?:(?:${HAN}) (?:${SYL}){1,2}|(?:${SYL}){1,2} (?:${HAN}))$`);
const bare=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/ł/gi,'l').replace(/ø/gi,'o').replace(/ß/g,'ss').replace(/ı/g,'i').toLowerCase();
function person(n,strict){
  if(!n||LEGAL.test(n)||BRAND.test(n)||/^pt[. ]/i.test(n))return false;const mixed=strict||/\p{Ll}/u.test(n);   // capitals only says little
  if(/(?:^|[^\p{L}])(?:dr|prof|dipl|mr|mrs|ms)\.|\bindividual\b|(?:ovich|evich|ovna|evna|oglu|oğlu)(?![\p{L}])/iu.test(n))return true;
  if(/^[\p{L}'’-]+, *\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}.'’-]*)?$/u.test(n)&&!TRADE.test(n))return true;      // Smith, John
  if(mixed&&/^\p{L}[\p{L}'’-]+ \p{Lu}\.? \p{Lu}[\p{L}'’-]+$/u.test(n))return true;            // John A. Smith
  if(mixed&&/^(?:\p{Lu}\.[ -]?){1,3}\p{Lu}[\p{L}'’-]{2,}$/u.test(n)&&!TRADE.test(n))return true;   // J. A. Smith
  const w=bare(n).split(/[^\p{L}]+/u).filter(Boolean);
  return w.length>1&&(w.some(x=>FIRST.has(x))||w.length<4&&!TRADE.test(n)&&(MAYBE.has(w[0])||w.every(x=>x.length>1)&&EAST.test(w.join(' '))));
}
/* a name that may be shown, or nothing. strict: it must look like a firm, for registers with many sole traders */
function firm(n,strict){
  n=str(n,160).replace(/\s*\b(?:c\/o|attn\b|attention:).*$/i,'');
  const d=/^(.*?)[\s,(]*\b(?:dba|d\/b\/a|t\/a|trading as)\b:?\s*(.+?)\)?$/i.exec(n);if(d)n=[d[2],d[1]].find(x=>x&&!person(x,strict)&&(LEGAL.test(x)||TRADE.test(x)||x===d[2]))||'';
  return !n||person(n,strict)||strict&&!LEGAL.test(n)&&!TRADE.test(n)&&/\s/.test(n)?'':n;
}
/* The last line of an entry should be the country, but in some it is a street or a town. Only names on this list pass. */
const LAND=new Map('Afghanistan|Albania|Algeria|American Samoa|Andorra|Angola|Anguilla|Antarctica|Antigua & Barbuda|Argentina|Armenia|Aruba|Ascension Island|Australia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bermuda|Bhutan|Bolivia|Bosnia & Herzegovina|Botswana|Bouvet Island|Brazil|British Indian Ocean Territory|British Virgin Islands|Brunei|Bulgaria|Burkina Faso|Burundi|Cambodia|Cameroon|Canada|Canary Islands|Cape Verde|Caribbean Netherlands|Cayman Islands|Central African Republic|Ceuta & Melilla|Chad|Chile|China|Christmas Island|Clipperton Island|Cocos (Keeling) Islands|Colombia|Comoros|Congo - Brazzaville|Congo - Kinshasa|Cook Islands|Costa Rica|Croatia|Cuba|Curaçao|Cyprus|Czechia|Côte d’Ivoire|Denmark|Diego Garcia|Djibouti|Dominica|Dominican Republic|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Falkland Islands|Faroe Islands|Fiji|Finland|France|French Guiana|French Polynesia|French Southern Territories|Gabon|Gambia|Georgia|Germany|Ghana|Gibraltar|Greece|Greenland|Grenada|Guadeloupe|Guam|Guatemala|Guernsey|Guinea|Guinea-Bissau|Guyana|Haiti|Heard & McDonald Islands|Honduras|Hong Kong SAR China|Hungary|Iceland|India|Indonesia|Iran|Iraq|Ireland|Isle of Man|Israel|Italy|Jamaica|Japan|Jersey|Jordan|Kazakhstan|Kenya|Kiribati|Kosovo|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Macao SAR China|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta|Marshall Islands|Martinique|Mauritania|Mauritius|Mayotte|Mexico|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Montserrat|Morocco|Mozambique|Myanmar (Burma)|Namibia|Nauru|Nepal|Netherlands|New Caledonia|New Zealand|Nicaragua|Niger|Nigeria|Niue|Norfolk Island|North Korea|North Macedonia|Northern Mariana Islands|Norway|Oman|Pakistan|Palau|Palestinian Territories|Panama|Papua New Guinea|Paraguay|Peru|Philippines|Pitcairn Islands|Poland|Portugal|Puerto Rico|Qatar|Romania|Russia|Rwanda|Réunion|Samoa|San Marino|Sark|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Singapore|Sint Maarten|Slovakia|Slovenia|Solomon Islands|Somalia|South Africa|South Georgia & South Sandwich Islands|South Korea|South Sudan|Spain|Sri Lanka|St. Barthélemy|St. Helena|St. Kitts & Nevis|St. Lucia|St. Martin|St. Pierre & Miquelon|St. Vincent & Grenadines|Sudan|Suriname|Svalbard & Jan Mayen|Sweden|Switzerland|Syria|São Tomé & Príncipe|Taiwan|Tajikistan|Tanzania|Thailand|Timor-Leste|Togo|Tokelau|Tonga|Trinidad & Tobago|Tristan da Cunha|Tunisia|Turkmenistan|Turks & Caicos Islands|Tuvalu|Türkiye|U.S. Outlying Islands|U.S. Virgin Islands|Uganda|Ukraine|United Arab Emirates|United Kingdom|United States|Uruguay|Uzbekistan|Vanuatu|Vatican City|Venezuela|Vietnam|Wallis & Futuna|Western Sahara|Yemen|Zambia|Zimbabwe|Åland Islands'.split('|').map(x=>[x.toLowerCase(),x])),land=s=>LAND.get(str(s,60).toLowerCase())||'';

/* ---------- vehicle ---------- */
const SKIP=/^(VIN|MakeID|ModelID|ManufacturerId|ErrorCode|ErrorText|AdditionalErrorText|SuggestedVIN|PossibleValues|VehicleDescriptor|Note)$/;
async function vin(P){
  const v=(P.get('v')||'').toUpperCase();
  if(!/^[A-HJ-NPR-Z0-9]{11}(?:[A-HJ-NPR-Z0-9]{3})?$/.test(v))return bad('Send the first 11 characters of a VIN, or 14 for a small maker');
  if(v.length===14&&v[2]!=='9')return bad('Only small makers need 14 characters');
  return kept('vin/'+v,604800,async()=>{
    const d=(await ask(`https://vpic.nhtsa.dot.gov/api/vehicles/decodevinvalues/${v}?format=json`)).Results?.[0];if(!d)throw Error('empty');
    const f={};for(const[k,x]of Object.entries(d))if(!SKIP.test(k)&&str(x)&&x!=='Not Applicable')f[k]=str(x,600);
    if(f.Manufacturer){f.Manufacturer=firm(f.Manufacturer,1);if(!f.Manufacturer)delete f.Manufacturer}
    return{fields:f,codes:str(d.ErrorCode).split(',').map(Number).filter(Number.isFinite),suggest:str(d.SuggestedVIN,20),allowed:str(d.PossibleValues,600)};
  });
}
async function recalls(P){
  const make=str(P.get('make')||'',61),model=str(P.get('model')||'',61),year=P.get('year')||'',ok=/^[\p{L}\d][\p{L}\d .,&'()/+!-]{0,59}$/u;
  if(!ok.test(make)||!ok.test(model)||!/^(19[89]\d|20[0-4]\d)$/.test(year))return bad('Make, model and year are needed');
  return kept(`recalls2/${make}/${model}/${year}`.toLowerCase(),21600,async()=>{
    const at=`https://api.nhtsa.gov/`,list=async m=>{const d=await ask(`${at}recalls/recallsByVehicle?make=${encodeURIComponent(make)}&model=${encodeURIComponent(m)}&modelYear=${year}`,true),l=d.results||d.Results;if(!Array.isArray(l))throw Error('format');return l.map(r=>[m,r])};
    let l=await list(model),also=[];
    if(!l.length)try{   // the recall list often splits a model into versions, such as F-150 SUPERCREW: take the names that start with this one
      const n=(await ask(`${at}products/vehicle/models?modelYear=${year}&make=${encodeURIComponent(make)}&issueType=r`,true)).results,me=model.toUpperCase();
      also=[...new Set((Array.isArray(n)?n:[]).map(x=>str(x?.model,61)))].filter(x=>ok.test(x)&&x.toUpperCase()!==me&&x.toUpperCase().startsWith(me)&&!/^[\p{L}\d]/u.test(x.slice(me.length))).slice(0,8);
      l=(await Promise.all(also.map(list))).flat();
    }catch(e){if(also.length)throw e}
    const by=new Map();for(const[m,r]of l){const id=str(r.NHTSACampaignNumber,20),o=by.get(id);if(o)o.models.push(m);else by.set(id||m+by.size,{id,date:str(r.ReportReceivedDate,30),part:str(r.Component,200),what:str(r.Summary,2000),risk:str(r.Consequence,1000),fix:str(r.Remedy,1500),park:r.parkIt===true,outside:r.parkOutSide===true,models:[m]})}
    const o=[...by.values()].map(r=>({...r,models:[...new Set(r.models)]}));return{total:o.length,also,recalls:o.slice(0,60)};
  });
}

/* ---------- MAC maker ----------
   Both lists are sorted text files of 2 to 6 MB. A few 64 KB pieces are read by position (binary search) instead of the whole file.
   The marks are the entries found at equal steps through the file on 2026-12-30: they only give a good first guess, so an updated file still works. */
const NAMES={u:'https://raw.githubusercontent.com/silverwind/oui-data/master/index.json',
  line:/^ "([0-9A-F]{6,9})": ("(?:[^"\\]|\\.)*"),?$/,cmp:(a,b)=>a.length-b.length||(a<b?-1:a>b?1:0),
  size:5784584,marks:'00042C,000877,000C41,001012,0013DD,0017A9,001B5F,001F19,0022ED,0026AD,00600A,00A070,00E092,083AB8,102D41,1814AE,2002FE,24EA9B,2CCC15,34A55D,3C7A8A,445EF3,4C4929,54077D,5C10C5,60EE5C,68D925,70B8F6,787835,8048A5,88299C,9006F2,94DB49,9CB400,A4A584,AC84C6,B47064,BC4F2D,C44D84,CC28AA,D41C1C,D8E23F,E0CC7A,E8CAC8,F0C558,F89A25,04ECA97,1CFD08E,38B8EBE,58208A2,74A2354,904E910,B01F81F,CC2237C,EC5BCD4,70B3D501D,70B3D53B0,70B3D5744,70B3D5AD6,70B3D5E7B,8C1F64298,8C1F6470A,8C1F64B84'.split(',')};
const AGES={u:'https://raw.githubusercontent.com/runZeroInc/mac-tracker/refs/heads/main/data/mac-ages.csv',
  line:/^([0-9a-f]{12}\/(?:24|28|36)),(\d{4}-\d\d-\d\d),/,key:k=>k.slice(0,+k.slice(13)/4).toUpperCase(),cmp:(a,b)=>b.length-a.length||(a<b?1:a>b?-1:0),
  size:2076167,marks:'8C1F647F6,8C1F64000,70B3D58DD,70B3D51B9,0050C2BD5,0050C23EA,E0B6F5D,9CF6DD1,5C5C753,1CA0D3B,F4F70C,E498D1,D460E3,C42628,B0D4E6,A091CA,9061AE,803C04,703E97,600F77,4CC602,3C9066,2C6DC1,1C27DD,08F2F4,00A0E4,002649,001F95,00178C,000F59,0008C1'.split(',')};
const W=65536,NL=10,dec=new TextDecoder();
const join=(...l)=>{const c=new Uint8Array(l.reduce((n,x)=>n+x.length,0));let i=0;for(const x of l){c.set(x,i);i+=x.length}return c};
/* A long body in pieces of 32 to 64 KB. The byte reader saves processor time: the plain one hands out very small pieces. */
function reader(body){
  let rd,big=true;try{rd=body.getReader({mode:'byob'})}catch{big=false;rd=body.getReader()}
  return{stop:()=>{rd.cancel().catch(()=>{})},async next(){
    const l=[];let n=0;
    while(n<32768){const x=await(!big?rd.read():rd.readAtLeast?rd.readAtLeast(W,new Uint8Array(W)):rd.read(new Uint8Array(W),{min:W}));if(x.value?.length){l.push(x.value);n+=x.value.length}if(x.done)break}
    return l.length>1?join(...l):l[0]||null;
  }};
}
/* The whole file arrived, because the host does not hand out pieces. Pass over it once for all the wanted entries, without turning it all into text:
   the list is sorted, so the first entry in each piece shows whether a wanted one is further on. */
async function scan(L,want,body,read){
  const from=reader(body),todo=[...new Set(want)].sort(L.cmp),got=new Map();let last=null,seen=0;   // last is [the unfinished line before it, piece]
  const look=(u,w)=>{for(const x of dec.decode(u).split('\n')){const g=read(x);if(g){seen++;if(g[0]===w)return g[1]}}return null};
  const first=u=>{for(let i=u.indexOf(NL),n=0;i>=0&&n<4;n++){const e=u.indexOf(NL,i+1);if(e<0)break;const g=read(dec.decode(u.subarray(i+1,e)));if(g)return g[0];i=e}return null};
  for(let end=false;todo.length&&!end;){
    const v=await from.next(),k=v&&first(v);end=!v;
    while(todo.length&&(end||k&&L.cmp(k,todo[0])>0)){const u=join(...(last||[]),v?v.subarray(0,v.indexOf(NL)+1):new Uint8Array(0));got.set(todo[0],look(u,todo[0]));todo.shift()}
    if(v)last=!last?[new Uint8Array(0),v]:k?[last[1].subarray(last[1].lastIndexOf(NL)+1),v]:[last[0],join(last[1],v)];
  }
  from.stop();if(!seen)throw Error('format');return got;
}
/* all: the entries this call will want, so a whole file is only read once */
async function find(L,want,all={}){
  if(all.got)return all.got.get(want)??null;
  const read=l=>{const m=L.line.exec(l);return m&&[L.key?L.key(m[1]):m[1],m[2]]};
  let i=0;while(i<L.marks.length&&L.cmp(L.marks[i],want)<=0)i++;
  let size=0,lo=0,hi=Infinity,at=null,dir=0,frac=(i+.5)/(L.marks.length+1);
  for(let n=0;n<11;n++){   // four searches at most in one call, so never more than 44 requests
    const from=at??Math.max(0,Math.floor(frac*(L.size||0)-W/2)),plain={...UA,'accept-encoding':'identity'};
    const r=await fetch(L.u,{headers:{...plain,range:`bytes=${from}-${from+W-1}`},signal:AbortSignal.timeout(MS)});
    const cr=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(r.headers.get('content-range')||''),packed=!/^(?:identity)?$/.test(r.headers.get('content-encoding')||'');
    if(r.status===416&&L.size){L.size=0;at=null;continue}
    if(r.status===200||r.status===206&&(packed||!cr)){   // the piece request was not honoured: read the file once, whole
      if(r.status!==200)await r.body?.cancel();
      const f=r.status===200?r:await fetch(L.u,{headers:plain,signal:AbortSignal.timeout(MS)});if(!f.ok)throw Error(f.status);
      all.got=await scan(L,[want,...(all.want||[])],f.body,read);return all.got.get(want)??null;
    }
    if(r.status!==206)throw Error(r.status);
    const a=+cr[1],z=+cr[2]+1,t=await r.text();size=+cr[3];hi=Math.min(hi,size);   // a and z: the piece that really came
    if(!L.size){L.size=size;if(from===0&&frac*size>W){at=Math.max(0,Math.floor(frac*size-W/2));continue}}
    L.size=size;
    const rows=t.split('\n');if(z<size)rows.pop();const got=rows.map(read).filter(Boolean);
    if(!got.length)throw Error('format');
    const hit=got.find(x=>x[0]===want);if(hit)return hit[1];
    if(L.cmp(want,got[0][0])<0){if(a<=lo)return null;hi=a+400;dir=-1}else if(L.cmp(want,got.at(-1)[0])>0){if(z>=size)return null;lo=z-400;dir=1}else return null;
    if(hi-lo<=0)return null;const w=Math.min(W,z-a);
    at=Math.max(0,hi-lo<=w?lo-200:n<3?dir<0?hi-w:lo:Math.floor((lo+hi-w)/2));   // the piece next door first, then halves
  }
  throw Error('search');
}
async function mac(P){
  const p=(P.get('p')||'').toUpperCase();if(!/^[0-9A-F]{6,9}$/.test(p))return bad('Send the first 6 to 9 characters of the address');
  return kept('mac/'+p,86400,async()=>{
    let hit=null,len=0,parent=false;const all={want:[p.slice(0,7),p.slice(0,9)]},at=async n=>{const v=await find(NAMES,p.slice(0,n),all);return v&&JSON.parse(v)};
    const top=await at(6);
    if(top&&!/^IEEE Registration Authority/i.test(top)){hit=top;len=6}
    else{parent=!!top;const l=await Promise.all([p.length>=9?at(9):null,p.length>=7?at(7):null]);hit=l[0]||l[1];len=l[0]?9:7}
    if(!hit)return{found:false,shared:parent,short:parent&&p.length<9};
    let since='';try{since=await find(AGES,p.slice(0,len))||''}catch{since='?'}
    const l=hit.split('\n');   // name, street lines, country: the street address is dropped here
    const maker=/^private$/i.test(l[0])?'Private':firm(l[0]);
    return{found:true,maker,hidden:!maker,country:l.length>1?land(l.at(-1)):'',prefix:p.slice(0,len),since};
  });
}

/* ---------- FCC grantee ---------- */
async function fcc(P){
  const g=(P.get('g')||'').toUpperCase();if(!/^(?:[A-Z][A-Z0-9]{2}|[2-9][A-Z0-9]{4})$/.test(g))return bad('A grantee code has 3 characters, or 5 when it starts with a number');
  return kept('fcc/'+g,604800,async()=>{
    /* Only these columns are asked for, so the contact person and address never leave the FCC */
    const at=c=>'https://opendata.fcc.gov/resource/3b3k-34jp.json?'+new URLSearchParams({$select:c,$where:`grantee_code='${g}'`,$limit:5});
    let l;try{l=await ask(at('grantee_code,grantee_name,country,date_received'))}catch(e){if(e.message!=='400')throw e;l=await ask(at('grantee_code,grantee_name,country'))}
    if(!Array.isArray(l))throw Error('format');
    const d=l.find(x=>x.grantee_code===g);if(!d)return{found:false};
    const name=firm(d.grantee_name,1),from=str(d.country,40);   // stricter here: many holders are sole traders
    return name?{found:true,name,country:/^[\p{L} .,()'&-]*$/u.test(from)?from:'',date:/^\d{4}-\d\d-\d\d/.test(d.date_received||'')?d.date_received.slice(0,10):''}:{found:true,name:'',hidden:true};
  });
}

/* ---------- books and products ---------- */
const LISTS={'world.openfoodfacts.org':'Open Food Facts','world.openbeautyfacts.org':'Open Beauty Facts','world.openpetfoodfacts.org':'Open Pet Food Facts','world.openproductsfacts.org':'Open Products Facts'};
async function code(P){
  const c=P.get('c')||'';if(!/^\d{13}$/.test(c)&&!/^\d{8}$/.test(c))return bad('Send 8 or 13 digits');
  const s=[...c].reverse().reduce((a,d,i)=>a+ +d*(i%2?3:1),0);if(s%10)return bad('The check digit does not fit');
  return kept('code/'+c,86400,async()=>{
    if(c.length===13&&/^97[89]/.test(c)){
      let d=await ask(`https://openlibrary.org/api/books?bibkeys=ISBN:${c}&jscmd=data&format=json`);if(!d||typeof d!=='object'||Array.isArray(d))throw Error('format');d=d['ISBN:'+c];if(!d)return{found:false,source:'Open Library'};
      const u=str(d.url,300);return{found:true,source:'Open Library',title:[str(d.title),str(d.subtitle)].filter(Boolean).join(': '),publisher:(d.publishers||[]).slice(0,3).map(x=>firm(x?.name)).filter(Boolean).join(', '),date:str(d.publish_date,40),pages:str(d.number_of_pages),url:/^https?:\/\/openlibrary\.org\//.test(u)?u.replace(/^http:/,'https:'):''};
    }
    /* One question covers all four lists: the server sends us on (302) when the product is in a sister list. The move is made by hand, and only to these hosts. */
    let host='world.openfoodfacts.org',r;
    for(let n=0;n<2;n++){
      r=await fetch(`https://${host}/api/v3/product/${c}?product_type=all&fields=code,product_name,brands,quantity,categories,last_modified_t`,{redirect:'manual',headers:{...UA,accept:'application/json'},signal:AbortSignal.timeout(MS)});
      if(r.status<300||r.status>399)break;
      let to='';try{to=new URL(r.headers.get('location'),`https://${host}`).hostname}catch{}
      if(!Object.hasOwn(LISTS,to)||to===host)throw Error('redirect');host=to;
    }
    if(!r.ok&&r.status!==404)throw Error(r.status);
    const d=await r.json(),how=d.result?.id,p=d.product;
    if(how==='product_not_found')return{found:false,source:'Open Food Facts and its sister lists for beauty, pet food and other products'};
    if(how!=='product_found'||!p)throw Error('format');
    const one=x=>str(Array.isArray(x)?x.join(', '):x);
    return{found:true,source:LISTS[host],title:str(p.product_name),brand:one(p.brands),size:str(p.quantity,60),kind:one(p.categories).split(',').slice(-1)[0].trim().replace(/^[a-z]{2}:/,'').replace(/-/g,' '),date:p.last_modified_t>0?new Date(p.last_modified_t*1000).toISOString().slice(0,10):'',url:`https://${host}/product/${c}`};
  });
}
export const routes={equipment_vin:vin,equipment_recalls:recalls,equipment_mac:mac,equipment_fcc:fcc,equipment_code:code};
