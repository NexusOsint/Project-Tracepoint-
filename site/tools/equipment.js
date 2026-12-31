{
/* Equipment lookup: one box that reads the numbers printed on things. Everything about the number itself is worked out here on the device.
   Only the part that names a model, maker or product goes to our server; an IMEI never leaves the page. */
const PRE=[['vin','vin(?: ?(?:number|no\\.?))?|chassis(?: number)?'],['mac','mac(?: ?address)?|oui|bssid'],['imei','(?:imei(?:sv)?|meid)(?: ?(?:number|no\\.?))?(?: ?(?:\\((?:sim|slot) ?\\d\\)|\\d(?=\\s*:)))?'],['fcc','fcc[ -]?id'],['issn','issn(?:-?l)?'],['isbn','isbn(?:-?1[03])?'],['ean','ean(?:-?(?:8|13))?|upc(?:-?[ae])?|gtin(?:-?\\d\\d?)?|barcode'],['box','container(?: ?(?:number|no\\.?))?|iso ?6346'],['hex','icao(?:24)?(?: ?hex)?|hex|mode ?s'],['imo','imo(?: ?(?:number|no\\.?))?'],['mmsi','mmsi']].map(([k,r])=>[k,new RegExp('^(?:'+r+')\\s*[:#]?\\s*(?=\\S)','i')]);
const LABEL={vin:'VIN',mac:'MAC address',imei:'IMEI',fcc:'FCC ID',issn:'ISSN',isbn:'ISBN',ean:'Barcode',box:'Container',hex:'ICAO hex',imo:'IMO',mmsi:'MMSI'};
const digits=s=>/^\d+$/.test(s),up=s=>s.toUpperCase();

/* ---------- check digits ---------- */
const VV=Object.fromEntries([...'ABCDEFGHJKLMNPRSTUVWXYZ'].map((c,i)=>[c,+'12345678123457923456789'[i]])),VW=[8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
const vv=c=>/\d/.test(c)?+c:VV[c],vinSum=v=>[...v].reduce((a,c,i)=>a+vv(c)*VW[i],0),vinChk=v=>'0123456789X'[vinSum(v)%11],vinOk=v=>vinChk(v)===v[8];
const luhn=s=>{let t=0;[...s].forEach((c,i)=>{let d=+c;if(i%2)d=d*2>9?d*2-9:d*2;t+=d});return(10-t%10)%10};   // s is the 14 digits before the check digit
const gtinSum=s=>[...s].reverse().reduce((a,d,i)=>a+ +d*(i%2?1:3),0),gtin=s=>(10-gtinSum(s)%10)%10,gtinOk=s=>gtin(s.slice(0,-1))===+s.at(-1);
const i10=s=>'0123456789X0'[(11-[...s].reduce((a,d,i)=>a+ +d*(10-i),0)%11)%11],i10Ok=s=>/^\d{9}[\dX]$/.test(s)&&i10(s.slice(0,9))===s[9];
const issnOk=s=>/^\d{7}[\dX]$/.test(s)&&issn(s.slice(0,7))===s[7],issn=s=>'0123456789X0'[(11-[...s].reduce((a,d,i)=>a+ +d*(8-i),0)%11)%11];
const bv=c=>{if(/\d/.test(c))return+c;let n=10;for(let k=65;k<c.charCodeAt();k++){n++;if(n%11===0)n++}return n},boxSum=s=>[...s].reduce((a,c,i)=>a+bv(c)*2**i,0),boxChk=s=>boxSum(s)%11%10,boxOk=s=>boxChk(s.slice(0,10))===+s[10];
const imoSum=s=>[...s].slice(0,6).reduce((a,d,i)=>a+ +d*(7-i),0),imoOk=s=>imoSum(s)%10===+s[6];
const upce=s=>{const[n,a,b,c,d,e,f,k]=s,m='012'.includes(f)?a+b+f+'0000'+c+d+e:f==='3'?a+b+c+'00000'+d+e:f==='4'?a+b+c+d+'00000'+e:a+b+c+d+e+'0000'+f;return n+m+k};

/* One slip that would make a failing number fit: characters that look alike first, then two neighbours swapped. */
const ALIKE=['S5','B8','Z2','G6','A4','UV','MN','EF','CG','D0','L1','T7','PR','VY','KX','HN','WV','17','38','56','06','09','69','14','49','27'];
function slips(s,ok,rule,at=s.length-1){
  const got=new Map(),add=(v,why,w)=>{if(v!==s&&rule(v)&&ok(v)&&!got.has(v))got.set(v,{v,why,w})};
  const put=(i,c)=>s.slice(0,i)+c+s.slice(i+1);
  for(let i=0;i<s.length;i++){
    ALIKE.forEach((p,n)=>{const c=s[i]===p[0]?p[1]:s[i]===p[1]?p[0]:'';if(c)add(put(i,c),`character ${i+1} is ${c}, not ${s[i]}`,n<6?0:2)});
    if(i&&s[i]!==s[i-1])add(s.slice(0,i-1)+s[i]+s[i-1]+s.slice(i+1),`characters ${i} and ${i+1} (${s[i-1]} and ${s[i]}) are swapped`,1);
  }
  for(const c of'0123456789X')add(put(at,c),`only the check digit was misread: it would be ${c}`,1.5);
  return[...got.values()].sort((a,b)=>a.w-b.w);
}

/* ---------- tables ---------- */
const span=(t,f)=>{for(const l of t.split('|')){const r=f(l);if(r!=null)return r}return''};
/* ISO 3780 country codes: first character, then the range of second characters */
const SEQ='ABCDEFGHJKLMNPRSTUVWXYZ1234567890',WMC='AAH South Africa|AJK Ivory Coast|ALM Lesotho|ANP Botswana|ARS Namibia|ATU Madagascar|AVW Mauritius|AXY Tunisia|AZ1 Cyprus|A23 Zimbabwe|A45 Mozambique|BAB Angola|BFG Kenya|BLL Nigeria|BRR Algeria|B34 Libya|CAB Egypt|CFG Morocco|CLM Zambia|DAE Egypt|H China|J Japan|KFH Israel|KLR South Korea|KST Jordan|L China|MAE India|MFK Indonesia|MLR Thailand|MSS Myanmar|MUU Mongolia|MXX Kazakhstan|M16 India|NAE Iran|NFG Pakistan|NJJ Iraq|NLR Turkey|NST Uzbekistan|NUU Azerbaijan|NYY Armenia|N15 Iran|PAC Philippines|PFG Singapore|PLR Malaysia|PST Bangladesh|RAB United Arab Emirates|RFK Taiwan|RLN Vietnam|RPP Laos|RST Saudi Arabia|RUW Russia|R11 Hong Kong|SAM United Kingdom|SNT Germany|SUZ Poland|S12 Latvia|S33 Georgia|TAH Switzerland|TJP Czechia|TRV Hungary|TW2 Portugal|T35 Serbia|T66 Andorra|UAC Spain|UHM Denmark|UNR Ireland|UUW Romania|U12 North Macedonia|U57 Slovakia|U80 Bosnia and Herzegovina|VAE Austria|VFR France|VSW Spain|VX2 Serbia|V35 Croatia|V68 Estonia|W Germany|XAC Bulgaria|XDE Russia|XFH Greece|XJK Russia|XLR Netherlands|XSW Russia|XXY Luxembourg|XZ0 Russia|YAE Belgium|YFK Finland|YNN Malta|YSW Sweden|YX2 Norway|Y35 Belarus|Y68 Ukraine|ZAU Italy|ZXZ Slovenia|Z11 San Marino|Z35 Lithuania|Z60 Russia|1 United States|2A5 Canada|3AX Mexico|355 Dominican Republic|366 Honduras|377 Panama|389 Puerto Rico|4 United States|5 United States|6AX Australia|6Y1 New Zealand|7 United States|8AE Argentina|8FG Chile|8LN Ecuador|8ST Peru|8XZ Venezuela|822 Bolivia|9AE Brazil|9FG Colombia|9SV Uruguay|929 Brazil';
const wmc=v=>span(WMC,l=>{const[k,...n]=l.split(' '),a=k[1]||'A',b=k[2]||'0',x=SEQ.indexOf(v[1]);return k[0]===v[0]&&x>=SEQ.indexOf(a)&&x<=SEQ.indexOf(b)?n.join(' '):null});
const PART={A:'Africa',B:'Africa',C:'Africa',D:'Africa',1:'North America',2:'North America',3:'North America',4:'North America',5:'North America',7:'North America',6:'Oceania',8:'South America',9:'South America'},region=c=>PART[c]||(/[H-R]/.test(c)?'Asia':/[ES-Z]/.test(c)?'Europe':'');
/* A few common makers, so there is an answer when the US service is down */
const WMI=Object.fromEntries('1FAFord|1FTFord|1FMFord|1G1Chevrolet|1GCChevrolet|1GNChevrolet|1C4Chrysler group|1C6Ram|1HGHonda|1HDHarley-Davidson|1N4Nissan|1VWVolkswagen|1XKKenworth|1XPPeterbilt|2HGHonda|2T1Toyota|2G1Chevrolet|3VWVolkswagen|3HGHonda|3N1Nissan|4T1Toyota|4S3Subaru|4S4Subaru|4USBMW|5YJTesla|7SATesla|5NPHyundai|5XYKia|6T1Toyota|7FCRivian|93HHonda|9BDFiat|9BFFord|9BGGeneral Motors|9BWVolkswagen|8AFFord|8AWVolkswagen|JA3Mitsubishi|JF1Subaru|JF2Subaru|JH4Acura|JHMHonda|JMBMitsubishi|JMZMazda|JN1Nissan|JTDToyota|JYAYamaha|KMHHyundai|KNAKia|KNDKia|LFVFAW-Volkswagen|LGXBYD|LRWTesla|LSJSAIC MG|LSVSAIC Volkswagen|LVSChangan Ford|MA3Suzuki|MALHyundai|MATTata|NM0Ford Otosan|NMTToyota|SAJJaguar|SALLand Rover|SB1Toyota|SCARolls-Royce|SCBBentley|SCCLotus|SCFAston Martin|SHHHonda|SJNNissan|TMBSkoda|TRUAudi|TSMSuzuki|UU1Dacia|VF1Renault|VF3Peugeot|VF7Citroen|VNKToyota|VSSSeat|W0LOpel or Vauxhall|WAUAudi|WBABMW|WBSBMW M|WBYBMW electric|W1KMercedes-Benz|WDBMercedes-Benz|WDDMercedes-Benz|WF0Ford Europe|WMWMini|WP0Porsche|WP1Porsche|WV1Volkswagen commercial|WV2Volkswagen commercial|WVWVolkswagen|XLRDAF Trucks|XTALada|YS2Scania|YS3Saab|YV1Volvo|YV2Volvo Trucks|ZAMMaserati|ZARAlfa Romeo|ZDMDucati|ZFAFiat|ZFFFerrari|ZHWLamborghini'.split('|').map(x=>[x.slice(0,3),x.slice(3)]));
const MID='201 Albania|202 Andorra|203 Austria|204 Portugal (Azores)|205 Belgium|206 Belarus|207 Bulgaria|208 Vatican City|209 210 212 Cyprus|211 218 Germany|213 Georgia|214 Moldova|215 229 248 249 256 Malta|216 Armenia|219 220 Denmark|224 225 Spain|226 227 228 France|230 Finland|231 Faroe Islands|232 233 234 235 United Kingdom|236 Gibraltar|237 239 240 241 Greece|238 Croatia|242 Morocco|243 Hungary|244 245 246 Netherlands|247 Italy|250 Ireland|251 Iceland|252 Liechtenstein|253 Luxembourg|254 Monaco|255 Portugal (Madeira)|257 258 259 Norway|261 Poland|262 Montenegro|263 Portugal|264 Romania|265 266 Sweden|267 Slovakia|268 San Marino|269 Switzerland|270 Czechia|271 Turkey|272 Ukraine|273 Russia|274 North Macedonia|275 Latvia|276 Estonia|277 Lithuania|278 Slovenia|279 Serbia|301 Anguilla|303 United States (Alaska)|304 305 Antigua and Barbuda|306 Curaçao, Sint Maarten and Caribbean Netherlands|307 Aruba|308 309 311 Bahamas|310 Bermuda|312 Belize|314 Barbados|316 Canada|319 Cayman Islands|321 Costa Rica|323 Cuba|325 Dominica|327 Dominican Republic|329 Guadeloupe|330 Grenada|331 Greenland|332 Guatemala|334 Honduras|336 Haiti|338 366 367 368 369 United States|339 Jamaica|341 Saint Kitts and Nevis|343 Saint Lucia|345 Mexico|347 Martinique|348 Montserrat|350 Nicaragua|351 352 353 354 355 356 357 370 371 372 373 374 Panama|358 Puerto Rico|359 El Salvador|361 Saint Pierre and Miquelon|362 Trinidad and Tobago|364 Turks and Caicos Islands|375 376 377 Saint Vincent and the Grenadines|378 British Virgin Islands|379 US Virgin Islands|401 Afghanistan|403 Saudi Arabia|405 Bangladesh|408 Bahrain|410 Bhutan|412 413 414 China|416 Taiwan|417 Sri Lanka|419 India|422 Iran|423 Azerbaijan|425 Iraq|428 Israel|431 432 Japan|434 Turkmenistan|436 Kazakhstan|437 Uzbekistan|438 Jordan|440 441 South Korea|443 Palestine|445 North Korea|447 Kuwait|450 Lebanon|451 Kyrgyzstan|453 Macao|455 Maldives|457 Mongolia|459 Nepal|461 Oman|463 Pakistan|466 Qatar|468 Syria|470 471 United Arab Emirates|472 Tajikistan|473 475 Yemen|477 Hong Kong|478 Bosnia and Herzegovina|501 607 618 635 French Southern Territories|503 Australia|506 Myanmar|508 Brunei|510 Micronesia|511 Palau|512 New Zealand|514 515 Cambodia|516 Christmas Island|518 Cook Islands|520 Fiji|523 Cocos (Keeling) Islands|525 Indonesia|529 Kiribati|531 Laos|533 Malaysia|536 Northern Mariana Islands|538 Marshall Islands|540 New Caledonia|542 Niue|544 Nauru|546 French Polynesia|548 Philippines|550 Timor-Leste|553 Papua New Guinea|555 Pitcairn Islands|557 Solomon Islands|559 American Samoa|561 Samoa|563 564 565 566 Singapore|567 Thailand|570 Tonga|572 Tuvalu|574 Vietnam|576 577 Vanuatu|578 Wallis and Futuna|601 South Africa|603 Angola|605 Algeria|608 Ascension Island|609 Burundi|610 Benin|611 Botswana|612 Central African Republic|613 Cameroon|615 Congo|616 620 Comoros|617 Cape Verde|619 Ivory Coast|621 Djibouti|622 Egypt|624 Ethiopia|625 Eritrea|626 Gabon|627 Ghana|629 Gambia|630 Guinea-Bissau|631 Equatorial Guinea|632 Guinea|633 Burkina Faso|634 Kenya|636 637 Liberia|638 South Sudan|642 Libya|644 Lesotho|645 Mauritius|647 Madagascar|649 Mali|650 Mozambique|654 Mauritania|655 Malawi|656 Niger|657 Nigeria|659 Namibia|660 Reunion|661 Rwanda|662 Sudan|663 Senegal|664 Seychelles|665 Saint Helena|666 Somalia|667 Sierra Leone|668 Sao Tome and Principe|669 Eswatini|670 Chad|671 Togo|672 Tunisia|674 677 Tanzania|675 Uganda|676 DR Congo|678 Zambia|679 Zimbabwe|701 Argentina|710 Brazil|720 Bolivia|725 Chile|730 Colombia|735 Ecuador|740 Falkland Islands|745 French Guiana|750 Guyana|755 Paraguay|760 Peru|765 Suriname|770 Uruguay|775 Venezuela';
const mid=c=>/^\d{3}$/.test(c)?span(MID,l=>{const m=/^([\d ]+) (.+)$/.exec(l);return m[1].split(' ').includes(c)?m[2]:null}):'';
const ICAO='0040000047FFZimbabwe|006000006FFFMozambique|00800000FFFFSouth Africa|010000017FFFEgypt|01800001FFFFLibya|020000027FFFMorocco|02800002FFFFTunisia|0300000307FFBotswana|032000032FFFBurundi|034000034FFFCameroon|0350000357FFComoros|036000036FFFCongo|038000038FFFIvory Coast|03E00003EFFFGabon|040000040FFFEthiopia|042000042FFFEquatorial Guinea|044000044FFFGhana|046000046FFFGuinea|0480000487FFGuinea-Bissau|04A00004A7FFLesotho|04C00004CFFFKenya|050000050FFFLiberia|054000054FFFMadagascar|058000058FFFMalawi|05A00005A7FFMaldives|05C00005CFFFMali|05E00005E7FFMauritania|0600000607FFMauritius|062000062FFFNiger|064000064FFFNigeria|068000068FFFUganda|06A00006AFFFQatar|06C00006CFFFCentral African Republic|06E00006EFFFRwanda|070000070FFFSenegal|0740000747FFSeychelles|0760000767FFSierra Leone|078000078FFFSomalia|07A00007A7FFEswatini|07C00007CFFFSudan|080000080FFFTanzania|084000084FFFChad|088000088FFFTogo|08A00008AFFFZambia|08C00008CFFFDR Congo|090000090FFFAngola|0940000947FFBenin|0960000967FFCabo Verde|0980000987FFDjibouti|09A00009AFFFGambia|09C00009CFFFBurkina Faso|09E00009E7FFSão Tomé and Príncipe|0A00000A7FFFAlgeria|0A80000A8FFFBahamas|0AA0000AA7FFBarbados|0AB0000AB7FFBelize|0AC0000ADFFFColombia|0AE0000AEFFFCosta Rica|0B00000B0FFFCuba|0B20000B2FFFEl Salvador|0B40000B4FFFGuatemala|0B60000B6FFFGuyana|0B80000B8FFFHaiti|0BA0000BAFFFHonduras|0BC0000BC7FFSaint Vincent and the Grenadines|0BE0000BEFFFJamaica|0C00000C0FFFNicaragua|0C20000C2FFFPanama|0C40000C4FFFDominican Republic|0C60000C6FFFTrinidad and Tobago|0C80000C8FFFSuriname|0CA0000CA7FFAntigua and Barbuda|0CC0000CC7FFGrenada|0D00000D7FFFMexico|0D80000DFFFFVenezuela|1000001FFFFFRussia|2010002017FFNamibia|2020002027FFEritrea|30000033FFFFItaly|34000037FFFFSpain|3800003BFFFFFrance|3C00003FFFFFGermany|40000043FFFFUnited Kingdom|440000447FFFAustria|44800044FFFFBelgium|450000457FFFBulgaria|45800045FFFFDenmark|460000467FFFFinland|46800046FFFFGreece|470000477FFFHungary|47800047FFFFNorway|480000487FFFNetherlands|48800048FFFFPoland|490000497FFFPortugal|49800049FFFFCzechia|4A00004A7FFFRomania|4A80004AFFFFSweden|4B00004B7FFFSwitzerland|4B80004BFFFFTurkey|4C00004C7FFFSerbia|4C80004C87FFCyprus|4CA0004CAFFFIreland|4CC0004CCFFFIceland|4D00004D07FFLuxembourg|4D20004D27FFMalta|4D40004D47FFMonaco|5000005007FFSan Marino|5010005017FFAlbania|501800501FFFCroatia|502800502FFFLatvia|503800503FFFLithuania|504800504FFFMoldova|505800505FFFSlovakia|506800506FFFSlovenia|507800507FFFUzbekistan|50800050FFFFUkraine|5100005107FFBelarus|5110005117FFEstonia|5120005127FFNorth Macedonia|5130005137FFBosnia and Herzegovina|5140005147FFGeorgia|5150005157FFTajikistan|5160005167FFMontenegro|6000006007FFArmenia|600800600FFFAzerbaijan|6010006017FFKyrgyzstan|601800601FFFTurkmenistan|6800006807FFBhutan|6810006817FFMicronesia|6820006827FFMongolia|6830006837FFKazakhstan|6840006847FFPalau|700000700FFFAfghanistan|702000702FFFBangladesh|704000704FFFMyanmar|706000706FFFKuwait|708000708FFFLaos|70A00070AFFFNepal|70C00070C7FFOman|70E00070EFFFCambodia|710000717FFFSaudi Arabia|71800071FFFFSouth Korea|720000727FFFNorth Korea|72800072FFFFIraq|730000737FFFIran|73800073FFFFIsrael|740000747FFFJordan|74800074FFFFLebanon|750000757FFFMalaysia|75800075FFFFPhilippines|760000767FFFPakistan|76800076FFFFSingapore|770000777FFFSri Lanka|77800077FFFFSyria|789000789FFFHong Kong|7800007BFFFFChina|7C00007FFFFFAustralia|80000083FFFFIndia|84000087FFFFJapan|880000887FFFThailand|88800088FFFFVietnam|890000890FFFYemen|894000894FFFBahrain|8950008957FFBrunei|896000896FFFUnited Arab Emirates|8970008977FFSolomon Islands|898000898FFFPapua New Guinea|8990008997FFICAO, special use. Aircraft from Taiwan use it|8A00008A7FFFIndonesia|9000009007FFMarshall Islands|9010009017FFCook Islands|9020009027FFSamoa|A00000AFFFFFUnited States|C00000C3FFFFCanada|C80000C87FFFNew Zealand|C88000C88FFFFiji|C8A000C8A7FFNauru|C8C000C8C7FFSaint Lucia|C8D000C8D7FFTonga|C8E000C8E7FFKiribati|C90000C907FFVanuatu|C91000C917FFAndorra|C92000C927FFDominica|C93000C937FFSaint Kitts and Nevis|C94000C947FFSouth Sudan|C95000C957FFTimor-Leste|C97000C977FFTuvalu|E00000E3FFFFArgentina|E40000E7FFFFBrazil|E80000E80FFFChile|E84000E84FFFEcuador|E88000E88FFFParaguay|E8C000E8CFFFPeru|E90000E90FFFUruguay|E94000E94FFFBolivia|F00000F07FFFICAO, temporary addresses|F09000F097FFICAO, special use';
const icaoOf=h=>{const n=parseInt(h,16);return span(ICAO,l=>{const a=parseInt(l.slice(0,6),16),b=parseInt(l.slice(6,12),16);return n>=a&&n<=b?JSON.stringify([l.slice(0,6),l.slice(6,12),l.slice(12)]):null})};
/* ISBN registration groups, key 8 for 978 and 9 for 979, and the publisher ranges of the one-digit groups (International ISBN Agency range file, 4 January 2026) */
const GRP='80 English language|81 English language|82 French language|83 German language|84 Japan|85 former Soviet Union|8600 Iran|8601 Kazakhstan|8602 Indonesia|8603 Saudi Arabia|8604 Vietnam|8605 Turkey|8606 Romania|8607 Mexico|8608 North Macedonia|8609 Lithuania|8611 Thailand|8612 Peru|8613 Mauritius|8614 Lebanon|8615 Hungary|8616 Thailand|8617 Ukraine|8618 Greece|8619 Bulgaria|8620 Mauritius|8621 Philippines|8622 Iran|8623 Indonesia|8624 Sri Lanka|8625 Turkey|8626 Taiwan|8627 Pakistan|8628 Colombia|8629 Malaysia|8630 Romania|8631 Argentina|8632 Vietnam|8633 Egypt|8634 Indonesia|865 Brazil|87 China|880 former Czechoslovakia|881 India|882 Norway|883 Poland|884 Spain|885 Brazil|886 former Yugoslavia|887 Denmark|888 Italy|889 South Korea|890 Netherlands|891 Sweden|892 International NGO Publishers and EU Organizations|893 India|894 Netherlands|8950 Argentina|8951 Finland|8952 Finland|8953 Croatia|8954 Bulgaria|8955 Sri Lanka|8956 Chile|8957 Taiwan|8958 Colombia|8959 Cuba|8960 Greece|8961 Slovenia|8962 Hong Kong, China|8963 Hungary|8964 Iran|8965 Israel|8966 Ukraine|8967 Malaysia|8968 Mexico|8969 Pakistan|8970 Mexico|8971 Philippines|8972 Portugal|8973 Romania|8974 Thailand|8975 Turkey|8976 Caribbean Community|8977 Egypt|8978 Nigeria|8979 Indonesia|8980 Venezuela|8981 Singapore|8982 South Pacific|8983 Malaysia|8984 Bangladesh|8985 Belarus|8986 Taiwan|8987 Argentina|8988 Hong Kong, China|8989 Portugal|89906 Tajikistan|89907 Ecuador|89908 Estonia|89909 Tunisia|89910 Uzbekistan|89911 Montenegro|89912 Tanzania|89913 Uganda|89914 Kenya|89915 Uruguay|89916 Estonia|89917 Bolivia|89918 Malta|89919 Mongolia|89920 Morocco|89921 Kuwait|89922 Iraq|89923 Jordan|89924 Cambodia|89925 Cyprus|89926 Bosnia and Herzegovina|89927 Qatar|89928 Albania|89929 Guatemala|89930 Costa Rica|89931 Algeria|89932 Lao People\'s Democratic Republic|89933 Syria|89934 Latvia|89935 Iceland|89936 Afghanistan|89937 Nepal|89938 Tunisia|89939 Armenia|89940 Montenegro|89941 Georgia|89942 Ecuador|89943 Uzbekistan|89944 Turkey|89945 Dominican Republic|89946 Korea, P.D.R.|89947 Algeria|89948 United Arab Emirates|89949 Estonia|89950 Palestine|89951 Kosova|89952 Azerbaijan|89953 Lebanon|89954 Morocco|89955 Lithuania|89956 Cameroon|89957 Jordan|89958 Bosnia and Herzegovina|89959 Libya|89960 Saudi Arabia|89961 Algeria|89962 Panama|89963 Cyprus|89964 Ghana|89965 Kazakhstan|89966 Kenya|89967 Kyrgyz Republic|89968 Costa Rica|89969 Algeria|89970 Uganda|89971 Singapore|89972 Peru|89973 Tunisia|89974 Uruguay|89975 Moldova|89976 Tanzania|89977 Costa Rica|89978 Ecuador|89979 Iceland|89980 Papua New Guinea|89981 Morocco|89982 Zambia|89983 Gambia|89984 Latvia|89985 Estonia|89986 Lithuania|89987 Tanzania|89988 Ghana|89989 North Macedonia|899901 Bahrain|899902 Reserved Agency|899903 Mauritius|899904 Curaçao|899905 Bolivia|899906 Kuwait|899908 Malawi|899909 Malta|899910 Sierra Leone|899911 Lesotho|899912 Botswana|899913 Andorra|899914 International NGO Publishers|899915 Maldives|899916 Namibia|899917 Brunei Darussalam|899918 Faroe Islands|899919 Benin|899920 Andorra|899921 Qatar|899922 Guatemala|899923 El Salvador|899924 Nicaragua|899925 Paraguay|899926 Honduras|899927 Albania|899928 Georgia|899929 Mongolia|899930 Armenia|899931 Seychelles|899932 Malta|899933 Nepal|899934 Dominican Republic|899935 Haiti|899936 Bhutan|899937 Macau|899938 Republika Srpska|899939 Guatemala|899940 Georgia|899941 Armenia|899942 Sudan|899943 Albania|899944 Ethiopia|899945 Namibia|899946 Nepal|899947 Tajikistan|899948 Eritrea|899949 Mauritius|899950 Cambodia|899951 Reserved Agency|899952 Mali|899953 Paraguay|899954 Bolivia|899955 Republika Srpska|899956 Albania|899957 Malta|899958 Bahrain|899959 Luxembourg|899960 Malawi|899961 El Salvador|899962 Mongolia|899963 Cambodia|899964 Nicaragua|899965 Macau|899966 Kuwait|899967 Paraguay|899968 Botswana|899969 Oman|899970 Haiti|899971 Myanmar|899972 Faroe Islands|899973 Mongolia|899974 Bolivia|899975 Tajikistan|899976 Republika Srpska|899977 Rwanda|899978 Mongolia|899979 Honduras|899980 Bhutan|899981 Macau|899982 Benin|899983 El Salvador|899984 Brunei Darussalam|899985 Tajikistan|899986 Myanmar|899987 Luxembourg|899988 Sudan|899989 Paraguay|899990 Ethiopia|899991 Burkina Faso|899992 Oman|899993 Mauritius|899994 Haiti|899995 Seychelles|899996 Macau|899997 Republika Srpska|899998 Namibia|910 France|911 South Korea|912 Italy|913 Spain|98 United States',RNG=Object.fromEntries('80 00-19,200-227,2280-2289,229-368,3690-3699,370-638,6390-6397,6398000-6399999,640-644,6450000-6459999,646-647,6480000-6489999,649-654,6550-6559,656-699,7000-8499,85000-89999,900000-900370,9003710-9003719,900372-949999,9500000-9999999|81 000-009,01-02,030-034,0350-0399,040-047,0480-0499,05-05,0670000-0699999,0700-0999,100-397,3980-5499,55000-64999,6500-6799,68000-68599,6860-7139,714-716,7170-7319,7320000-7399999,74000-76199,7620-7634,7635000-7649999,76500-77499,7750000-7753999,77540-77639,7764000-7764999,77650-77699,7770000-7782999,77830-78999,7900-7999,80000-80049,80050-80499,80500-83799,8380000-8384999,83850-86719,8672-8675,86760-86979,869800-915999,9160000-9165059,916506-916869,9168700-9169079,916908-919163,9191640-9195649,919565-919599,9196000-9196549,919655-972999,9730-9877,987800-991149,9911500-9911999,991200-998989,9989900-9999999|82 00-19,200-349,35000-39999,400-486,487000-494999,495-495,4960-4966,49670-49699,497-527,5280-5299,530-699,7000-8399,84000-89999,900000-919799,91980-91980,919810-919942,9199430-9199689,919969-949999,9500000-9999999|83 00-02,030-033,0340-0369,03700-03999,04-19,200-389,39-39,400-688,68900-69499,6950-8499,85000-89999,900000-949999,9500000-9539999,95400-96999,9700000-9849999,98500-99959,9996-9999|84 00-19,200-699,7000-8499,85000-89999,900000-949999,9500000-9999999|85 00000-00499,0050-0099,01-19,200-361,3620-3623,36240-36299,363-420,4210-4299,430-430,4310-4399,440-440,4410-4499,450-603,6040000-6049999,605-699,7000-8499,85000-89999,900000-909999,91000-91999,9200-9299,93000-94999,9500000-9500999,9501-9799,98000-98999,9900000-9909999,9910-9999|87 00-09,100-499,5000-7999,80000-89999,900000-999999'.split('|').map(x=>x.split(' ')));
const GS1='001-019 United States|020-029 for use inside one region|030-039 United States, medicines|040-049 for use inside one company|050-059 United States, coupons|060-139 United States|200-299 for use inside one region|300-379 France|380 Bulgaria|381 Kosovo|383 Slovenia|385 Croatia|387 Bosnia and Herzegovina|389 Montenegro|400-440 Germany|450-459 Japan|460-469 Russia|470 Kyrgyzstan|471 Taiwan|474 Estonia|475 Latvia|476 Azerbaijan|477 Lithuania|478 Uzbekistan|479 Sri Lanka|480 Philippines|481 Belarus|482 Ukraine|483 Turkmenistan|484 Moldova|485 Armenia|486 Georgia|487 Kazakhstan|488 Tajikistan|489 Hong Kong|490-499 Japan|500-509 UK|520-521 Greece|528 Lebanon|529 Cyprus|530 Albania|531 North Macedonia|535 Malta|539 Ireland|540-549 Belgium and Luxembourg|560 Portugal|569 Iceland|570-579 Denmark|590 Poland|594 Romania|599 Hungary|600-601 South Africa|603 Ghana|604 Senegal|605 Uganda|606 Angola|607 Oman|608 Bahrain|609 Mauritius|611 Morocco|612 Somalia|613 Algeria|615 Nigeria|616 Kenya|617 Cameroon|618 Ivory Coast|619 Tunisia|620 Tanzania|621 Syria|622 Egypt|624 Libya|625 Jordan|626 Iran|627 Kuwait|628 Saudi Arabia|629 United Arab Emirates|630 Qatar|631 Namibia|632 Rwanda|640-649 Finland|680-681 China|690-699 China|700-709 Norway|729 Israel|730-739 Sweden|740 Guatemala|741 El Salvador|742 Honduras|743 Nicaragua|744 Costa Rica|745 Panama|746 Dominican Republic|750 Mexico|754-755 Canada|759 Venezuela|760-769 Switzerland|770-771 Colombia|773 Uruguay|775 Peru|777 Bolivia|778-779 Argentina|780 Chile|784 Paraguay|786 Ecuador|789-790 Brazil|800-839 Italy|840-849 Spain|850 Cuba|858 Slovakia|859 Czechia|860 Serbia|865 Mongolia|867 North Korea|868-869 Turkey|870-879 Netherlands|880-881 South Korea|883 Myanmar|884 Cambodia|885 Thailand|887 Laos|888 Singapore|890 India|893 Vietnam|894 Bangladesh|896 Pakistan|899 Indonesia|900-919 Austria|930-939 Australia|940-949 New Zealand|950-951 Global Office|952 demonstration codes|955 Malaysia|958 Macau|960-969 Global Office|977 magazines|978-979 books|980 refund slips|981-983 coupons|990-999 coupons';
const gs1=c=>{const n=+c.slice(0,3);return span(GS1,l=>{const m=/^(\d{3})-?(\d{3})? (.+)$/.exec(l);return n>=+m[1]&&n<=+(m[2]||m[1])?m[3]:null})};
const RBI={'01':['CTIA (PTCRB)','United States',1],35:['TUV SUD (BABT)','United Kingdom',1],86:['TAF','China',1],99:['Global Hexadecimal Administrator','phones that also worked on CDMA networks',1],98:['Held back for future use','',0],10:['DECT cordless devices','',0],30:['Iridium satellite phones','United States',0],33:['DGPT','France',0],44:['BABT','United Kingdom',0],45:['NTA','Denmark',0],49:['BZT / BAPT','Germany',0],50:['BZT ETS','Germany',0],51:['Cetecom ICT','Germany',0],52:['Cetecom','Germany',0],53:['TUV','Germany',0],54:['Phoenix Test Lab','Germany',0],91:['MSAI','India',0]};
const rbi=p=>RBI[p]||(/^0[02-9]$/.test(p)?['Test phones, not for sale','',2]:null);
const LINES={MAE:'Maersk',MSK:'Maersk',MRK:'Maersk',MSC:'MSC',MED:'MSC',CMA:'CMA CGM',COS:'COSCO',CCL:'COSCO',HLC:'Hapag-Lloyd',HLX:'Hapag-Lloyd',ONE:'Ocean Network Express',EGH:'Evergreen',EIS:'Evergreen',EMC:'Evergreen',OOL:'OOCL',YML:'Yang Ming',HMM:'HMM',ZIM:'ZIM'};
const BLEN={1:'10 ft',2:'20 ft',3:'30 ft',4:'40 ft',B:'24 ft',C:'24 ft 6 in',G:'41 ft',H:'43 ft',L:'45 ft',M:'48 ft',N:'49 ft'},BHI={0:'8 ft high',2:'8 ft 6 in high',4:'9 ft high',5:'9 ft 6 in high (high cube)',6:'over 9 ft 6 in high',8:'4 ft 3 in high',9:'4 ft high or less',C:'8 ft 6 in high, extra wide',D:'9 ft high, extra wide',E:'9 ft 6 in high, extra wide',F:'over 9 ft 6 in high, extra wide'},BTY={G:'general purpose',V:'ventilated',R:'refrigerated, with its own cooling unit',H:'refrigerated or insulated, with removable equipment',U:'open top',T:'tank for liquids or gas',B:'dry bulk',P:'flat platform',S:'special cargo, such as cars or animals'};
const GRANTEE={BCG:'Apple',A3L:'Samsung Electronics',ZNF:'LG Electronics',A4R:'Google',C3K:'Microsoft',PY7:'Sony',IHD:'Motorola Mobility',PD9:'Intel',TE7:'TP-Link',QIS:'Huawei'};

/* ---------- what is it? ---------- */
const MEID=/^[A-F][0-9A-F]{13}[0-9A-F]?$/;
const hexOf=s=>/^[0-9a-f]{2}([:\-. ][0-9a-f]{2}){2,7}$/i.test(s)&&new Set(s.match(/[:\-. ]/g)).size===1||/^[0-9a-f]{3,4}([.\-:][0-9a-f]{4}){1,3}$/i.test(s)&&/^([0-9a-f]{4}\.){1,3}[0-9a-f]{4}$/i.test(s)?up(s.replace(/[^0-9a-f]/gi,'')):'';
const BOX=/^([A-Z]{3}[UJZR]\d{6,7})([0-9A-Z]{4})?$/;
const fccSplit=s=>{s=up(s).replace(/[\s:]+/g,'');const n=/^[2-9]/.test(s)?5:3,g=s.slice(0,n),p=s.slice(n).replace(/^-/,'');return/^(?:[A-Z][A-Z0-9]{2}|[2-9][A-Z0-9]{4})$/.test(g)&&/^[A-Z0-9-]{0,14}$/.test(p)?[g,p]:null};
const shortUpc=c=>/^[01]/.test(c)&&gtinOk(upce(c));
function kinds(raw){
  const s=up(raw.trim()),c=s.replace(/[\s\-.\/]/g,''),l=[],add=k=>l.includes(k)||l.push(k);
  if(hexOf(raw.trim()))add('mac');
  if(BOX.test(c))add('box');
  if(digits(c)&&c.length===17&&rbi(c.slice(0,2)))add('imei');   // some phones show the software version behind it
  if(/^[A-Z0-9]{17}$/.test(c)&&!digits(c))add('vin');
  if(MEID.test(c)&&!digits(c)&&/\d/.test(c))add('imei');
  if(/^\d{4}-\d{3}[\dX]$/.test(s)&&issnOk(c)||/^\d{7}X$/.test(c))add('issn');
  if(digits(c)){
    const n=c.length,reg=rbi(c.slice(0,2));
    if(n===15||n===16||n===14&&(reg||!gtinOk(c))||n===8&&reg&&!gtinOk(c)&&!shortUpc(c))add('imei');   // an IMEI comes before a barcode, because a barcode would be looked up on our server
    if(n===14||n===13||n===12||n===8)add(/^97[89]/.test(c)&&n===13?'isbn':'ean');
    if(n===8&&reg||n===14)add('imei');if(n===8&&issnOk(c))add('issn');
    if(n===10&&i10Ok(c))add('isbn');if(n===9)add('mmsi');if(n===7)add('imo');if(n===12)add('mac');
  }
  if(/^\d{9}X$/.test(c))add('isbn');
  if(/^[0-9A-F]{12}$/.test(c))add('mac');if(/^[0-9A-F]{16}$/.test(c)&&!digits(c))add('mac');
  if(/^~?[0-9A-F]{6}$/.test(c)){add('hex');add('mac')}
  const f=fccSplit(s);if(f&&f[1]&&/\d/.test(s)&&/[A-Z]/.test(s)&&!l.length&&(GRANTEE[f[0]]||c.length>=9)&&c.length<17)add('fcc');
  return l;
}
const card=/^(?:4\d{12}(?:\d{3}){0,2}|5[0-8]\d{14}|2[2-7]\d{14}|3[47]\d{13}|35(?:2[89]|[3-8]\d)\d{12}|3(?:0[0-5]|[689]\d)\d{11}|6\d{15}(?:\d{2,3})?|81\d{14})$/,CARD='That looks like a payment card number. It was not read or sent, and the box was cleared. Never type a full card number into a website like this.';
const isCard=(c,k)=>digits(c)&&card.test(c)&&cardOk(c)&&!(k&&k!=='imei'&&[13,14].includes(c.length))&&!(k==='imei'&&/^35/.test(c));   // 13 and 14 digits can also be a barcode, and 35 a phone, if the person says so
function read(raw){
  let k='',v=raw.trim();for(const[id,r]of PRE)if(r.test(v)){k=id;v=v.replace(r,'').trim();break}
  v=v.replace(/^\*+|\*+$/g,'').trim();   // scanners and number plates under the windscreen put stars around a VIN
  if(!v)throw Error('Type the number after the word.');
  if(v.length>60)throw Error('That is too long. Enter one number at a time.');
  if(/@|^https?:/i.test(v))throw Error('This tool reads the numbers on things: vehicles, phones, network gear, books, products, containers, ships and aircraft.');
  if(/^\+|^\(\d+\)/.test(v))throw Error('That looks like a phone number. This tool only reads numbers printed on equipment.');
  const c=v.replace(/[\s\-./_]/g,'');
  if(isCard(c,k)&&!(c.length===13&&gtinOk(c)))throw Error(CARD);
  if(!k&&/^\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}$/.test(v))throw Error('That looks like a phone number. This tool only reads numbers printed on equipment.');
  if(!k&&/^\d{3}[-. ]\d{2}[-. ]\d{4}$/.test(v))throw Error('That looks like a personal ID number. This tool only reads numbers printed on equipment.');
  const l=kinds(v);
  if(!k&&!l.length)throw Error(why(c));
  return{k:k||l[0],v,other:l.filter(x=>x!==(k||l[0]))};
}
const cardOk=c=>{let t=0;[...c].reverse().forEach((x,i)=>{let d=+x;if(i%2)d=d*2>9?d*2-9:d*2;t+=d});return t%10===0};
function why(c){
  if(/^[A-Z0-9]{16}$|^[A-Z0-9]{18}$/i.test(c)&&/[A-Z]/i.test(c)&&/\d/.test(c))return`A VIN has 17 characters and this has ${c.length}. Check for a ${c.length<17?'missing':'doubled'} character.`;
  if(/^[A-Z]{4}\d{5}$|^[A-Z]{4}\d{8}$/i.test(c))return'A container number has 4 letters and 7 digits. Check the number of digits.';
  if(/^\d{17}$/.test(c))return'17 digits and no letters. A VIN nearly always has letters. If this is one, put VIN in front of it.';
  if(/^\d{10}$/.test(c))return'10 digits that do not fit any number this tool knows. If it is an ISBN, one digit is wrong. Phone numbers are not looked up here.';
  if(/^89\d{16,18}$/.test(c))return'That looks like a SIM card number. It belongs to one person\'s phone line, so this tool does not read it.';
  if(/^\d{18}$/.test(c)&&gtinOk(c)||/^00\d{18}$/.test(c)&&gtinOk(c.slice(2)))return'That looks like a shipping label number (SSCC). It names one parcel or pallet, so check it on the carrier\'s own site.';
  if(/^(?=.*\d)[A-Z0-9]{4,8}$/i.test(c))return'That is too short to tell. If it is an FCC ID, put FCC ID in front of it. Number plates are not looked up here.';
  return'Nothing here fits that. Enter a VIN, MAC address, IMEI, FCC ID, ISBN, barcode, container number, ICAO hex, IMO or MMSI.';
}

/* ---------- page pieces ---------- */
const p=(s,c)=>h('p',{textContent:s,className:c||''}),date=s=>s?new Date(s).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'',day=s=>{const d=new Date(s+'T12:00:00');return isNaN(d)?s:d.toLocaleDateString([],{dateStyle:'medium'})};
const top=(title,...k)=>kit.card(title,...k.filter(Boolean).map(x=>typeof x==='string'?p(x):x));
const parts=l=>kit.card('What each part means',kit.kv(l));
const work=(s,cols,rows,end)=>kit.more(s,kit.table(cols,rows),p(end));
const none=s=>kit.note(s),fail=s=>kit.note(s,'bad');
const src=(...k)=>h('p',{className:'equipment-src'},...k);
const api=async(r,q)=>{const x=await fetch('/api/t/equipment_'+r+'?'+new URLSearchParams(q),{signal:AbortSignal.timeout(25000)});const j=await x.json().catch(()=>({}));if(!x.ok)throw Error(j.error||'no answer');return j};
const links=(...l)=>kit.card('Check it yourself',h('ul',{className:'equipment-links'},l.filter(Boolean).map(([s,u,d])=>h('li',{},kit.link(s,u),d&&h('span',{textContent:d})))));
const out=(name,l)=>kit.card('Take it with you',kit.exports(name,l.map(([part,meaning])=>({part,meaning:typeof meaning==='string'?meaning:meaning.textContent}))));
const tries=(l,label,run,n=6)=>l.length?h('div',{},p(l.length===1?'One small slip would explain it:':'Any one of these small slips would explain it. Compare them with the label:'),h('ul',{className:'equipment-slips'},l.slice(0,n).map(x=>h('li',{},run?btn(x.v,()=>run(label+' '+x.v).catch(()=>{}),'chip'):null,h('span',{textContent:x.why}))))):p('No single misread or swapped character explains it. Read it again from the start.');
/* One run of digits can be several things. Say what each reading would mean and whether its check digit agrees. */
function reading(k,v){
  const c=up(v).replace(/[\s\-.\/~]/g,''),n=c.length,fits=ok=>ok?'Its check digit fits':'Its check digit does not fit';
  if(k==='imei'&&!digits(c))return'Phone number of older CDMA phones (MEID)';
  if(k==='imei')return n===17?`Phone number and software version. ${fits(luhn(c.slice(0,14))===+c[14])}`:n===15?`Phone number of 15 digits. ${rbi(c.slice(0,2))?fits(luhn(c.slice(0,14))===+c[14]):'Real ones do not start with '+c.slice(0,2)}`:n===16?'Phone number with a software version. No check digit':n===14?`Phone number without its check digit. ${rbi(c.slice(0,2))?'It starts the right way':'Real ones do not start with '+c.slice(0,2)}`:n===8?'The first 8 digits, which name the phone model':'Part of a phone number';
  if(k==='ean')return({8:'Short barcode',12:'US barcode (UPC)',13:'Barcode (EAN)',14:'Barcode on an outer case'}[n]||'Barcode')+'. '+fits(gtinOk(c)||n===8&&shortUpc(c));
  if(k==='issn')return'Magazine or journal number. '+fits(issnOk(c));
  if(k==='isbn')return'Book number. '+fits(n===10?i10Ok(c):gtinOk(c));
  if(k==='mac')return n===12&&digits(c)?'Network address. Possible, but fewer than 1 in 200 have no letters':n<12?'The first part of a network address':'Network address. No check digit';
  return{mmsi:'Ship radio number. No check digit',imo:'Ship number. '+fits(n===7&&imoOk(c)),vin:'Vehicle number. '+fits(n===17&&vinOk(c)),hex:'Aircraft address. No check digit',box:'Shipping container. '+fits(n>10&&boxOk(c.slice(0,11))),fcc:'Radio approval'}[k]||'';
}
function other(k,o,v,run){
  const c=v.replace(/[\s\-.\/]/g,''),n=digits(c)?c.length:0,x=[];
  if(n===12||n===15)x.push(['Parcel number','Couriers use 12 and 15 digits too. Check it on the courier\'s own site']);
  if(n===15&&k==='imei'&&!rbi(c.slice(0,2)))x.push(['SIM number (IMSI)','It belongs to one person\'s phone line, so this tool does not read it']);
  if(!o.length&&!x.length)return null;
  return kit.card('It could also be',h('ul',{className:'equipment-slips'},...o.map(q=>h('li',{},btn(LABEL[q],()=>run(LABEL[q]+' '+v).catch(()=>{}),'chip'),h('span',{textContent:reading(q,v)}))),...x.map(([a,d])=>h('li',{},h('b',{textContent:a}),h('span',{textContent:d})))));
}

const the=c=>(/^(United|Netherlands|Philippines)/.test(c)?'the ':'')+c;

/* ---------- vehicle ---------- */
const nice=s=>/[a-z]/.test(s)?s:s.toLowerCase().replace(/(^|[\s(\/-])\p{L}/gu,m=>m.toUpperCase()).replace(/\b(Bmw|Gmc|Usa|Uk|Ag|Llc|Kg|Mg|Ram|Byd|Suv|Mpv|Se|Ab|Nv|Bv)\b/g,m=>m.toUpperCase());
const YL='ABCDEFGHJKLMNPRSTVWXY123456789';
const years=c=>{const i=YL.indexOf(c),max=new Date().getFullYear()+1;return i<0?[]:[1980+i,2010+i].filter(y=>y<=max)};
const VF=[['The vehicle',[['Make','Make'],['Model','Model'],['Model year','ModelYear'],['Version','Trim'],['Series','Series'],['Body','BodyClass'],['Type','VehicleType'],['Doors','Doors'],['Seats','Seats'],['Weight class','GVWR']]],
 ['Engine and drive',[['Fuel','FuelTypePrimary'],['Second fuel','FuelTypeSecondary'],['Electric drive','ElectrificationLevel'],['Engine size','DisplacementL'],['Cylinders','EngineCylinders'],['Layout','EngineConfiguration'],['Power','EngineHP'],['Engine code','EngineModel'],['Turbo','Turbo'],['Gearbox','TransmissionStyle'],['Gears','TransmissionSpeeds'],['Driven wheels','DriveType'],['Battery','BatteryKWh'],['Battery type','BatteryType'],['Range or notes','BatteryInfo']]],
 ['Where it was built',[['Company','Manufacturer'],['City','PlantCity'],['State','PlantState'],['Country','PlantCountry'],['Plant','PlantCompanyName']]]];
const show={Make:nice,Manufacturer:nice,PlantCity:nice,PlantState:nice,PlantCountry:nice,PlantCompanyName:nice,VehicleType:nice,DisplacementL:x=>(+x?(+x).toFixed(1):x)+' litres',EngineHP:x=>Math.round(+x)+' hp ('+Math.round(x*.7457)+' kW)',BatteryKWh:x=>x+' kWh'};
const words=k=>k.replace(/_to$/,' (upper)').replace(/([a-z\d])([A-Z])/g,'$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g,'$1 $2');
/* NHTSA writes day/month/year; the order is confirmed from the list itself, and only the year is shown if it cannot be */
const recDates=l=>{const a=l.map(r=>/^(\d\d?)\/(\d\d?)\/(\d{4})/.exec(r.date)?.slice(1).map(Number)),dm=a.some(x=>x&&x[0]>12),md=a.some(x=>x&&x[1]>12);return a.map((x,i)=>{if(!x){const s=l[i].date.slice(0,10);return/^\d{4}-\d\d-\d\d$/.test(s)?s:''}const[d,m]=dm&&!md?x:md&&!dm?[x[1],x[0]]:[0,0];return d?`${x[2]}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:x[0]===x[1]?`${x[2]}-${String(x[0]).padStart(2,'0')}-${String(x[0]).padStart(2,'0')}`:String(x[2])})};
function recallCard(d,name){
  if(d.error)return kit.card('Safety recalls',fail('Could not check recalls: the US recall service did not answer. This does not mean there are none.'));
  const l=d.recalls,when=recDates(l),i=l.map((_,n)=>n).sort((a,b)=>when[b].localeCompare(when[a]));
  if(!l.length)return kit.card('Safety recalls',none(`None found: NHTSA lists no US recalls for ${name}${d.also?.length?' or '+d.also.join(', '):''}. Recalls can be listed under a different model name, so use the official check below.`));
  const stop=l.some(r=>r.park),outs=l.some(r=>r.outside);
  return kit.card(`${d.total} US safety ${d.total===1?'recall':'recalls'} for this model`,
    stop&&fail('At least one of these told owners to stop driving until it is fixed.'),outs&&fail('At least one of these told owners to park outside because of fire risk.'),
    p(`These cover ${name} in general. They do not say whether this vehicle is affected or already repaired.`),d.also?.length>0&&p(`NHTSA lists this model in versions, and all were checked: ${d.also.join(', ')}. Each recall names the versions it covers.`),
    ...i.map(n=>{const r=l[n];return kit.more([when[n].slice(0,4),nice(r.part.split(':').slice(0,2).join(', '))||'Recall'].filter(Boolean).join(' · '),kit.kv([['Problem',r.what],['Risk',r.risk],['Repair',r.fix],['Reported',when[n].length>4?day(when[n]):when[n]],d.also?.length>0&&['Versions',r.models?.join(', ')],['Campaign',r.id]]))}),
    d.total>l.length&&p(`Showing the first ${l.length}.`),src('Source: NHTSA recalls, read '+date(d.time)));
}
async function vin(raw,{paint,live,run,more}){
  let v=up(raw).replace(/[\s\-.*]/g,''),fixed='';
  if(!/^[A-Z0-9]+$/.test(v)||v.length!==17&&!(v.length>=11&&v.length<17))throw Error(v.length?`A VIN has 17 letters and digits, this has ${v.length}. Vehicles made before 1981 used shorter numbers that cannot be decoded.`:'Enter a VIN.');
  if(/[IOQ]/.test(v)){fixed=v;v=v.replace(/I/g,'1').replace(/[OQ]/g,'0')}
  const full=v.length===17,na=/[1-57]/.test(v[0]),must=na||v[0]==='L',ok=full&&vinOk(v),small=v[2]==='9',wmi=v.slice(0,3),land=wmc(v),area=region(v[0]);
  const zz=/Z/.test(v[8]),slip=full&&!ok&&must?slips(v,vinOk,x=>/^[A-HJ-NPR-Z0-9]{8}[\dX][A-HJ-NPR-Z0-9]{4}\d{4}$/.test(x)&&YL.includes(x[9]),8):[];
  const chk=!full?kit.check('none','Check digit',`Only ${v.length} of 17 characters, so it cannot be tested.`):ok?kit.check('ok','Check digit',`Character 9 is ${v[8]}, as it should be. The number was very likely typed correctly.`):must?kit.check('bad','Check digit',`Character 9 is ${v[8]} but the rest adds up to ${vinChk(v)}. At least one character is wrong.`):kit.check('none','Check digit',zz?'Not used here: Z is only a filler. A typing slip cannot be ruled out.':`Character 9 does not work as a check digit (that would be ${vinChk(v)}). Vehicles made for North America or China must have one, others need not. So this is either normal for this vehicle or a typing slip.`);
  const y=years(v[9]),guess=na&&y.length>1?[/\d/.test(v[6])?y[0]:y[1]]:y;
  const pt=(d)=>[[wmi,`Maker: ${d?.fields.Manufacturer?nice(d.fields.Manufacturer):WMI[wmi]||'not in the built-in list'}${small?'. The 9 marks a small maker, so characters 12 to 14 also name it':''}`],[v.slice(0,2),land?`Country code for ${the(land)}`:area?`Region code for ${area}`:'Region not assigned'],[v.slice(3,8),/^Z+$/.test(v.slice(3,6))?'Model details. Z is a filler used by European makers':'Model, body, engine and safety equipment, in the maker\'s own code'],[v[8],full&&ok?'Check digit, correct':zz?'Filler, no check digit':must?'Check digit':'Check digit or the maker\'s own use'],[v[9],y.length?`Model year ${d?.fields.ModelYear||guess.join(' or ')}${!na?', if the maker uses the common code':''}`:v[9]==='0'?'Year not given (common outside North America)':'Not a year code'],[v[10]||'',v[10]&&`Factory${d?.fields.PlantCity?': '+nice(d.fields.PlantCity):', in the maker\'s own code'}`],[v.slice(11),v.length>11?(small?'Small maker code, then the serial number. It is one vehicle\'s own number':'Serial number of this one vehicle. It is not sent anywhere'):'']].filter(x=>x[0]);
  const wk=full&&(ok||must)?work('How the check digit works',['Place','Character','Value','Weight','Result'],[...v].map((c,i)=>[i+1,c,i===8?'':vv(c),VW[i],i===8?'':vv(c)*VW[i]]),`The results add up to ${vinSum(v)}. Divided by 11 that leaves ${vinSum(v)%11}, so character 9 should be ${vinChk(v)} (10 is written X).`):null;
  const warn=[fixed&&none('VINs never use I, O or Q, so they were read as 1 and 0: '+v),slip.length||full&&!ok&&must?kit.card('Likely typing slips',tries(slip,'VIN',run)):null];
  const bits=d=>[kit.card('Is the number right?',chk,wk),parts(pt(d))];
  const official=links(['Recall check for one vehicle, NHTSA','https://www.nhtsa.gov/recalls','You type the full VIN there. Shows open recalls on that vehicle'],['VIN decoder, NHTSA','https://vpic.nhtsa.dot.gov/decoder/','The official source used here'],['Vehicle recalls, UK','https://www.gov.uk/check-vehicle-recall','For vehicles sold in the UK'],['Safety Gate, EU','https://ec.europa.eu/safety-gate-alerts/screen/search','Product and vehicle alerts in Europe']);
  paint(...warn,kit.wait('Asking the US vehicle database'),...bits());
  let d;try{d=await api('vin',{v:v.slice(0,small&&v.length>=14?14:11)})}catch{d=null}
  if(!live())return;
  const f=d?.fields||{},make=f.Make?nice(f.Make):'',name=[f.ModelYear,make,f.Model].filter(Boolean).join(' '),wrong=full&&!ok&&must;
  if(!d)more.push(fail('Could not check the US vehicle database: it did not answer. What follows comes from the number itself.'));
  const say=!d?`${WMI[wmi]?'Made by '+WMI[wmi]:'A vehicle'}${land?', country code for '+the(land):''}`:make&&f.Model?name:make?`${name}, model not listed`:WMI[wmi]?'Made by '+WMI[wmi]:'Not in the US database';
  const eng=[f.DisplacementL&&show.DisplacementL(f.DisplacementL),f.EngineCylinders&&f.EngineCylinders+' cylinder',f.FuelTypePrimary?.toLowerCase()].filter(Boolean).join(' '),built=[f.PlantCity,f.PlantCountry].filter(Boolean).map(nice).join(', ');
  const lines=[wrong&&fail(`At least one character is wrong. Read as typed it is ${d&&make?'a '+name:'not clear what it is'}, but the details below may belong to another vehicle.`),d&&make&&[[[f.Trim,f.BodyClass].filter(Boolean).join(' '),eng].filter(Boolean).join(', '),built&&'Built in '+built].filter(Boolean).map(x=>x+'.').join(' '),d&&make&&!f.Model&&'The US database only covers vehicles sold in the United States. This one names the maker, but the model is in the maker\'s own code.',d&&!make&&'The US database has no entry for this maker. It only covers makers that sell in the United States.'];
  const pos=[...(d?.suggest||'')].flatMap((c,i)=>c==='!'&&!/Z/.test(v[i])?[i+1]:[]);
  const used=new Set(VF.flatMap(g=>g[1].map(x=>x[1]))),rest=Object.entries(f).filter(([k])=>!used.has(k)),safe=rest.filter(([k])=>/AirBag|SeatBelt|Pretens|ABS|ESC|Traction|Brak|Warning|Assist|Cruise|Lane|Blind|Pedestrian|Headlamp|Light|Camera|Keyless|TPMS|EDR|CAN_|Restraint|Crash|Collision|Intervention|Mitigation|Parking/i.test(k)),oth=rest.filter(x=>!safe.includes(x)&&x[0]!=='Note');
  const rec=h('div',{});
  const rows=[['VIN',full?v.slice(0,11)+'******':v],...VF.flatMap(g=>g[1].filter(x=>f[x[1]]).map(([n,k])=>[n,show[k]?show[k](f[k]):f[k]])),...pt(d)];
  const cards=make?VF.map(([t,l])=>[t,l.filter(x=>f[x[1]])]).filter(x=>x[1].length).map(([t,l])=>kit.card(t,kit.kv(l.map(([n,k])=>[n,show[k]?show[k](f[k]):f[k]])))):[];
  paint(...more,top(wrong?'This VIN has a mistake in it':say,...lines,d&&src('Source: NHTSA vehicle database (vPIC), read '+date(d.time)+'. Only the first '+(small?14:11)+' characters were sent, not the serial number.')),
    ...warn,pos.length&&must?kit.note(`Character${pos.length>1?'s':''} ${pos.join(', ')} ${pos.length>1?'do':'does'} not match anything this maker told the US regulator. Check ${pos.length>1?'them':'it'} first.`):null,
    make&&f.Model&&f.ModelYear?rec:null,cards.length?kit.grid(...cards):null,
    safe.length||oth.length?kit.card('More details',safe.length?kit.more(`Safety equipment (${safe.length})`,kit.kv(safe.map(([k,x])=>[words(k),x]))):null,oth.length?kit.more(`Everything else (${oth.length})`,kit.kv(oth.map(([k,x])=>[words(k),x]))):null):null,
    kit.grid(...bits(d)),kit.note('This says what the vehicle is, not whose it is. Tracepoint does not look up owners, plates or theft reports.'),official,out('vin',rows.map(([a,b])=>v.length>11&&a===v.slice(11)?['*'.repeat(a.length),b]:[a,b])));
  if(make&&f.Model&&f.ModelYear){
    if(wrong)rec.replaceChildren(kit.card('Safety recalls',p('Not checked, because the number has a mistake in it. Fix the VIN first.')));
    else{rec.replaceChildren(kit.wait('Checking recalls'));api('recalls',{make:f.Make,model:f.Model,year:f.ModelYear}).catch(()=>({error:1})).then(r=>live()&&rec.replaceChildren(recallCard(r,name)))}
  }
  return say+(wrong?', but the check digit fails':'');
}

/* ---------- network address ---------- */
const KNOWN=[[/^FFFFFFFFFFFF$/,'Broadcast: every device on the local network'],[/^01005E/,'IPv4 group messages (multicast)'],[/^3333/,'IPv6 group messages (multicast)'],[/^00005E0001/,'Shared router address (VRRP), not one device'],[/^00005E0002/,'Shared router address for IPv6 (VRRP), not one device'],[/^0242/,'Often a Docker container, which picks addresses starting 02:42'],[/^525400/,'Often a virtual machine on QEMU or KVM'],[/^000000000000$/,'Empty address: the device has none, or it is hidden']];
const VM=[[/VMware/i,'This maker\'s addresses are given to virtual machines, so this may not be a physical device.'],[/^Xensource|Parallels|PCS Systemtechnik/i,'These addresses are mostly used by virtual machines, so this may not be a physical device.']];
const dots=s=>s.match(/..?/g).join(':'),dim=m=>dots(m.slice(0,9)+'*'.repeat(Math.max(0,m.length-9)));   // the number of one device is never written out in full
async function mac(raw,{paint,live,more}){
  const m=up(raw).replace(/[^0-9A-Z]/g,'');if(!/^[0-9A-F]{6,16}$/.test(m)||m.length>12&&m.length!==16)throw Error('A MAC address has 12 characters, 0 to 9 and A to F, such as F8:FF:C2:12:34:56. The first 6 are enough to find the maker.');
  const f=s=>s.match(/../g)?.join(':')||s,first=parseInt(m.slice(0,2),16),group=first&1,local=first&2,known=KNOWN.find(x=>x[0].test(m))?.[1],nib=m[1];
  const flags=[[first.toString(2).padStart(8,'0'),'The first pair in ones and zeros. The last two matter'],[String(first&1),group?'Last one: a group of devices, not a single one':'Last one: a single device'],[local?'1':'0',local?'Second to last: set by software, not by a factory':'Second to last: set by the maker']];
  if(group||local||/^0{12}$/.test(m)){
    const say=known||(group?'A group address, not one device':'A made-up address, with no maker');
    const l=[[f(m.slice(0,6)),'Not a maker code, so there is no maker to look up'],...flags];
    paint(...more,top(say,group&&!local||group?'Messages to this address go to many devices at once. It does not belong to one piece of equipment.':local?'Phones, tablets and laptops now make up a random address for each Wi-Fi network, so they cannot be followed from place to place. Virtual machines and guest networks do the same.':'It is used as a blank.',local&&!group&&`You can tell from the second character: 2, 6, A or E means software made the address. Here it is ${nib}. The real factory address cannot be worked out from it.`,src('Worked out on this device. Nothing was sent.')),parts(l),links(['About MAC randomisation, IEEE 802','https://1.ieee802.org/','The standards group'],['IEEE address search','https://regauth.standards.ieee.org/standards-ra-web/pub/view.html','The official register']),out('mac',[['Address',dim(m)],...l]));
    return say;
  }
  const r=await api('mac',{p:m.slice(0,9)}).catch(()=>null);if(!live())return;
  if(!r){paint(...more,fail('Could not check the maker: the address list did not answer. Try again in a minute.'),parts([[f(m.slice(0,6)),'Maker code'],...flags]));return'Could not check'}
  const n=r.found?r.prefix.length:6,size=2**(48-4*n),anon=r.found&&r.hidden,priv=anon||r.found&&/^private$/i.test(r.maker),say=!r.found?(r.short?'A shared block: type more of the address':'No maker is registered for this address'):anon?'Registered, name not shown':priv?'The maker asked to stay unnamed':r.maker;
  const l=[[f(m.slice(0,n)),r.found?`Block given to ${anon?'a holder whose name is not shown':priv?'an unnamed company':r.maker.replace(/\.$/,'')}. It covers ${size.toLocaleString()} addresses`:'Maker code'],[(n%2?m.slice(n):f(m.slice(n)))||'(not typed)',m.length>n?'Number the maker gave this one device. '+(m.length>9?'Only the first 9 characters of the address were sent':'It was used only for the lookup'):'Device number'],...flags];
  paint(...more,top(say,r.found&&!priv&&`${r.country?'Registered in '+the(r.country)+'. ':''}This is the company that owns the address block. It is often the maker of the network chip, not the brand on the box.`,anon?'The address is registered, but the name looks like a person\'s, so it is not shown here.':priv&&'IEEE lets companies pay to keep their name off the public list.',!r.found&&(r.short?'The first 6 characters belong to a block that IEEE splits between many small makers. Type at least 9 characters.':'It is a normal factory type of address, but it is not on the IEEE list. It may be mistyped, very new or faked.'),VM.find(x=>x[0].test(r.maker||''))?.[1],known,
      /^\d{4}/.test(r.since||'')&&(r.since>'2001'?`This block was first listed on ${day(r.since)}, so the device was almost certainly made after that.`:`This block dates from ${r.since.slice(0,4)} or before.`),src('Source: IEEE register, through the open lists by silverwind (BSD) and runZero (MIT), read '+date(r.time)+'.')),
    kit.grid(kit.card('Is it a real factory address?',kit.check('ok','One device','It is not a group address.'),kit.check(r.found?'ok':'warn','Set by the maker',r.found?'It is not marked as random. Software can still copy a real address, so this is not proof.':'It is marked as a factory address, yet no maker is listed.')),parts(l)),
    links(['IEEE address search','https://regauth.standards.ieee.org/standards-ra-web/pub/view.html','The official register']),out('mac',[['Address',dim(m)],['Maker',r.maker||''],['Country',r.country||''],['First listed',r.since==='?'?'':r.since||''],...l.filter((_,i)=>i!==1)]));
  return say;
}

/* ---------- phone ---------- */
async function imei(raw,{paint,more}){
  let s=up(raw).replace(/[\s\-./]/g,''),sv='';if(!digits(s)&&/^[A-F][0-9A-F]{6,14}$/.test(s))return meid(s,{paint,more});
  if(digits(s)&&s.length===17){sv=s.slice(15);s=s.slice(0,15)}
  if(!digits(s)||s.length<8||s.length>16)throw Error('An IMEI has 15 digits. Dial *#06# on the phone to see it. The first 8 are enough to read the maker block.');
  const n=s.length,body=s.slice(0,14),full=n===15,want=n>=14?luhn(body):null,ok=full&&want===+s[14],r=rbi(s.slice(0,2)),all0=/^(\d)\1+$/.test(s);
  const slip=full&&!ok?slips(s,x=>luhn(x.slice(0,14))===+x[14],x=>rbi(x.slice(0,2))):[];
  const say=!full?(n===16?'IMEI with a software version':n===14?`IMEI without its check digit, which would be ${want}`:'The start of an IMEI'):!r?'This does not start like a real IMEI':ok?r[2]===2?'A test phone number, not a retail phone':'A valid IMEI':'This IMEI has a mistake in it';
  const l=[[s.slice(0,2),r?`Issued by ${r[0]}${r[1]?', '+r[1]:''}${r[2]===0?'. This body no longer issues new numbers, so the phone is likely older':''}`:'Not a known issuing body'],[s.slice(0,8),'Type code (TAC): shared by every phone of one model. The full list of models is only open to members of the GSMA'],[n>8?'9 to '+Math.min(14,n):'','Serial number of this one phone. Kept on your screen and never sent'],[full?s[14]:'',ok?'Check digit, correct':`Check digit. It should be ${want}`],[n===16?s.slice(14):sv,'Software version']].filter(x=>x[0]);
  paint(...more,top(say,full&&ok&&r&&r[2]!==2&&`The number was allotted by ${r[0]}${r[1]?' ('+r[1]+')':''}. That says who issued it, not where the phone was sold or made.`,full&&!ok&&`The last digit is ${s[14]}, but the others add up to ${want}. Dial *#06# on the phone to see it again.`,!r&&'Real IMEIs start with a two-digit code for the body that issued them. This one does not match any.',all0&&fail('Every digit is the same. This is a placeholder, not a real phone.'),src('Worked out on this device. Nothing was sent or saved.')),
    full&&!ok?kit.card('Likely typing slips',tries(slip.map(x=>({why:x.why})),'IMEI',null,8)):null,
    kit.grid(kit.card('Is the number right?',kit.check(full?ok?'ok':'bad':'none','Check digit',full?ok?'It fits the other 14 digits. A valid number can still be copied from another phone.':'It does not fit the other digits.':n===16?'This 16-digit form has no check digit.':'Not typed.'),kit.check(r?r[2]===1?'ok':'warn':'bad','Issuing body',r?r[0]:'Unknown'),n>=14?work('How the check digit works',['Place','Digit','Counts as'],[...body].map((c,i)=>{const d=+c*(i%2?2:1);return[i+1,c,i%2?`${c} x 2 = ${d}${d>9?`, so ${d-9}`:''}`:c]}),`Every second digit is doubled. The total plus ${want} is a multiple of 10, so the check digit is ${want}.`):null),parts(l)),
    kit.note('Your network or the police can say whether a phone is blocked. This tool does not check theft reports and does not track phones.'),
    links(['About IMEI numbers, GSMA','https://www.gsma.com/solutions-and-impact/industry-services/device-services/','The body that runs the system']),
    out('imei',l.filter(x=>!/^9 to/.test(x[0]))));
  return say;
}

/* The older CDMA phones have a number in hexadecimal: 8 characters for the model, 6 for the phone and one check digit (RFC 8464) */
function meid(s,{paint,more}){
  const say=s.length<14?'The start of a MEID':'A MEID, the number of an older CDMA phone',l=[[s.slice(0,8),'Maker code, shared by every phone of one model'],[s.length>8?'9 to '+Math.min(14,s.length):'','Serial number of this one phone. Kept on your screen and never sent'],[s[14]||'','Check digit']].filter(x=>x[0]);
  paint(...more,top(say,'A MEID does the job of an IMEI on CDMA networks, most of which have closed. There is no public list that names the model from it.',src('Worked out on this device. Nothing was sent or saved.')),parts(l),kit.note('Your network or the police can say whether a phone is blocked. This tool does not check theft reports and does not track phones.'),links(['About MEID numbers, TIA','https://tiaonline.org/products-and-services/meid/','The body that hands them out']),out('meid',l.filter(x=>!/^9 to/.test(x[0]))));
  return say;
}

/* ---------- radio approval ---------- */
async function fcc(raw,{paint,live,more}){
  const x=fccSplit(raw);if(!x)throw Error('An FCC ID is a 3 or 5 character company code, then up to 14 letters, digits or dashes, such as BCG-E3500A.');
  const[g,pc]=x,r=await api('fcc',{g}).catch(()=>null);if(!live())return;
  const name=r?.name||GRANTEE[g]||'',say=name?`${pc?'Radio device':'Company code'} approved for ${name}`:r?.found?'Registered, name not shown':r?'Company code not found':'Could not check the company name';
  const l=[[g,`Company code${name?': '+name:''}. ${g.length===5?'Codes that start with a number have 5 characters':'Codes that start with a letter have 3 characters'}`],[pc||'(not typed)','Product code, chosen by the company']];
  paint(...more,!r&&fail(`Could not check the FCC company list: it did not answer.${GRANTEE[g]?' The name comes from a short list built into this page.':''}`),
    top(say,r?.name&&`The company registered this code${r.country?' from '+the(nice(r.country)):''}${r.date?' on '+day(r.date):''}.`,r?.hidden&&'The code is registered, but the name does not look like a business. It may be a person, so it is not shown here.',r&&!r.found&&'The FCC list used here is not always up to date, so a new code may be missing. Check that the code is typed correctly.','An FCC ID means the radio part was tested for sale in the United States. The company named is the one that applied. It may be a module maker, not the brand on the box.',src(r?'Source: FCC open data, grantee registrations, read '+date(r.time)+'. Only the company code was sent.':'Worked out on this device.')),
    kit.grid(parts(l),links(['FCC ID search, official','https://www.fcc.gov/oet/ea/fccid',`Enter ${g} as the grantee code and ${pc?'-'+pc+' or '+pc:'the rest'} as the product code. Shows test reports, photos and manuals`],['Advanced search, official','https://apps.fcc.gov/oetcf/eas/reports/GenericSearch.cfm','Search by date, frequency or company'])),
    out('fcc-id',l));
  return say;
}

/* ---------- books and products ---------- */
function isbnParts(c){
  const pre=c[2],rest=c.slice(3,12);let g='',name='';for(const l of GRP.split('|')){const[k,...n]=l.split(' ');if(k[0]===pre&&rest.startsWith(k.slice(1))){g=k.slice(1);name=n.join(' ');break}}
  if(!g)return{g:'',name:''};let pub='',t='';const b=rest.slice(g.length),r=pre==='8'&&RNG['8'+g];
  if(r)for(const x of r.split(',')){const[a,z]=x.split('-'),q=b.slice(0,a.length);if(q>=a&&q<=z){pub=q;t=b.slice(a.length);break}}
  return{g,name,pub,t,b};
}
const HYP=(c,i)=>[c.slice(0,3),i.g,i.pub||i.b,i.pub?i.t:'',c[12]].filter(Boolean).join('-');
async function barcode(raw,ctx){
  const{paint,live,run,more,kind}=ctx;let s=up(raw).replace(/[\s\-.]/g,''),was=s;
  const X=kind==='isbn'&&/^\d{9}[\dX]$/.test(s);
  if(!X&&!(digits(s)&&[8,12,13,14].includes(s.length)))throw Error(kind==='isbn'?'An ISBN has 10 or 13 digits.':'A barcode has 8, 12, 13 or 14 digits. Type all of them, with the small ones at the edges.');
  const n=s.length;let good,want,c='',e=false;
  if(X){good=i10Ok(s);want=i10(s.slice(0,9));c='978'+s.slice(0,9);c+=gtin(c)}
  else if(n===8&&!gtinOk(s)&&shortUpc(s)){e=true;good=true;c='0'+upce(s);want=s[7]}
  else{good=gtinOk(s);want=String(gtin(s.slice(0,-1)));c=n===8?s:n===14?s.slice(1,13)+gtin(s.slice(1,13)):s.padStart(13,'0')}
  const book=c.length===13&&/^97[89]/.test(c)&&!/^9790/.test(c),music=/^9790/.test(c)&&c.length===13,mag=/^977/.test(c)&&c.length===13,i=book?isbnParts(c):null,z=c.length===13?gs1(c):'';
  const own=!book&&c.length===13&&/^(02|04|2)/.test(c)||n===8&&!e&&/^[02]/.test(s),coup=/^(05|98|99)/.test(c)&&c.length===13;
  const slip=good?[]:slips(s,X?i10Ok:gtinOk,x=>digits(x.slice(0,-1))&&(kind!=='isbn'||X||/^97[89]/.test(x)));
  const formula=X?work('How the check digit works',['Place','Digit','Weight','Result'],[...s.slice(0,9)].map((d,j)=>[j+1,d,10-j,d*(10-j)]),`The results plus the check digit must divide by 11, so it is ${want} (10 is written X).`):work('How the check digit works',['Place','Digit','Weight','Result'],[...(e?upce(s):s).slice(0,-1)].map((d,j,a)=>{const w=(a.length-j)%2?3:1;return[j+1,d,w,d*w]}),`The results plus the check digit must end in 0, so it is ${e?s[7]:want}.`);
  const chk=kit.card('Is the number right?',kit.check(good?'ok':'bad','Check digit',good?'It fits the other digits.':`The last digit is ${s.at(-1)}, but the others add up to ${want}.`),formula);
  const l=(book?[[c.slice(0,3),'Book prefix'],[i.g||'?',i.name?`Language or country group: ${i.name}`:'Group not in use'],...(i.pub?[[i.pub,'Publisher number'],[i.t,'Title and edition']]:[[c.slice(3+i.g.length,12),'Publisher, then title and edition']]),[s.at(-1),good?'Check digit, correct':`Check digit, should be ${want}`]]
    :mag?[['977','Magazine or journal'],[c.slice(3,7)+'-'+c.slice(7,10)+issn(c.slice(3,10)),'Its ISSN, the number for the whole series'],[c.slice(10,12),'Price or issue variant'],[s.at(-1),'Check digit']]
    :music?[['979-0','Printed music (ISMN)'],[c.slice(4,12),'Publisher and title'],[c[12],'Check digit']]
    :[n===14&&[s[0],s[0]==='9'?'Packed by weight or length':s[0]==='0'?'Single item':'Size of outer case, chosen by the maker'],e&&[s,'Short UPC-E form of '+upce(s)],[c.length===8?s.slice(0,3):c.slice(c[0]==='0'?1:0,3),c.length===8?`GS1 number bank: ${gs1(s)||'not assigned'}`:own?'For use inside one shop or company, such as goods weighed in store':z?`Issued by GS1 ${z}`:'Not assigned to any country'],[c.length===8?s.slice(3,7):c.slice(3,12),'Company number, then product number. The split differs between companies'],[s.at(-1),good?'Check digit, correct':`Check digit, should be ${want}`]]).filter(Boolean);
  const extra=book?[['ISBN-13',HYP(c,i)],c.startsWith('978')&&['ISBN-10',c.slice(3,12)+i10(c.slice(3,12))]].filter(Boolean):c.length===13?[['EAN-13',c],c[0]==='0'&&['UPC-A',c.slice(1)]].filter(Boolean):[];
  const base=()=>[kit.grid(chk,parts([...l,...extra])),!book&&!mag&&!music&&!own?kit.note('The first digits show which GS1 office gave the company its number. They do not show where the product was made.'):null];
  const L=book?links(['Open Library','https://openlibrary.org/isbn/'+c],['WorldCat libraries','https://search.worldcat.org/search?q=bn%3A'+c],['ISBN range rules','https://www.isbn-international.org/range_file_generation','Official source of the groups']):mag?links(['ISSN Portal','https://portal.issn.org/resource/ISSN/'+c.slice(3,7)+'-'+c.slice(7,10)+issn(c.slice(3,10)),'Official register, names the title']):links(['Verified by GS1','https://www.gs1.org/services/verified-by-gs1','Official: type the number to see the company']);
  if(!good){paint(...more,top(kind==='isbn'||book?'This ISBN has a mistake in it':'This barcode has a mistake in it',`The last digit should be ${want} if the rest is right. It was not looked up.`),kit.card('Likely typing slips',tries(slip,kind==='isbn'?'ISBN':'Barcode',run)),...base());return(kind==='isbn'||book?'This ISBN':'This barcode')+' has a mistake in it'}
  if(own||coup||mag||music||!z&&c.length===13){const say=own?'A code for use inside one shop or company':coup?'A coupon or refund slip':mag?'A magazine or journal':music?'Printed music':'Not an assigned barcode prefix';paint(...more,top(say,own&&'Shops print these on goods they weigh or pack themselves. The same number means something else in the next shop, so it was not looked up.',mag&&'The number names the series. Open the ISSN Portal below for its title.',!own&&!coup&&!mag&&!music&&'The check digit fits, but GS1 has not given these first digits to any office. The code may be made up.',src('Worked out on this device. Nothing was sent.')),...base(),L,out('barcode',[...l,...extra]));return say}
  paint(...more,kit.wait(book?'Looking for the book':'Looking for the product'),...base());
  const r=await api('code',{c}).catch(()=>null);if(!live())return;
  const say=r?.found?[r.brand,r.title].filter((x,j,a)=>x&&!(j===0&&a[1]?.toLowerCase().includes(x.toLowerCase()))).join(' '):book?`A valid ISBN${i.name?', '+i.name:''}`:'A valid barcode';
  paint(...more,!r&&fail(`Could not check ${book?'the book list':'all of the product lists'}: no answer. The number itself is valid.`),
    top(say,r?.found&&book&&[r.publisher,r.date,r.pages&&r.pages+' pages'].filter(Boolean).join(', '),r?.found&&!book&&[r.size,r.kind].filter(Boolean).join(', '),r&&!r.found&&`None found in ${r.source}. These lists are filled in by volunteers and miss many ${book?'books':'products, most of all things that are not food'}.`,/^03/.test(c)&&!book&&'A 3 at the start of a US code often means a medicine or health product. The middle digits are then its US drug code (NDC).',
      r&&src(`Source: ${r.source}, ${r.found&&!book&&r.date?'entry last changed '+day(r.date)+', ':''}read ${date(r.time)}. Written by volunteers, so it may be wrong. `,r.url?kit.link('Open the entry',r.url):'')),...base(),L,out(book?'isbn':'barcode',[['Title',r?.title||''],['Brand or publisher',r?.brand||r?.publisher||''],...l,...extra]));
  return say;
}

/* ---------- magazines ---------- */
async function serial(raw,{paint,run,more}){
  const s=up(raw).replace(/[\s\-.]/g,'');if(!/^\d{7}[\dX]$/.test(s))throw Error('An ISSN has 8 characters, such as 2049-3630. The last one can be an X.');
  const ok=issnOk(s),want=issn(s.slice(0,7)),dash=x=>x.slice(0,4)+'-'+x.slice(4),say=ok?'A valid ISSN, the number of a magazine or journal':'This ISSN has a mistake in it';
  const l=[[s.slice(0,7),'Number of the series. The digits have no meaning of their own'],[s[7],ok?'Check digit, correct':`Check digit, should be ${want}`]];
  paint(...more,top(say,ok?'It names the whole series, not one issue. Open the ISSN Portal below for its title.':`The last character is ${s[7]}, but the rest adds up to ${want}.`,src('Worked out on this device. Nothing was sent.')),
    !ok?kit.card('Likely typing slips',tries(slips(s,issnOk,x=>/^\d{7}[\dX]$/.test(x)).map(x=>({...x,v:dash(x.v)})),'ISSN',run)):null,
    kit.grid(kit.card('Is the number right?',kit.check(ok?'ok':'bad','Check digit',ok?'It fits the other digits.':'It does not fit the other digits.'),work('How the check digit works',['Place','Digit','Weight','Result'],[...s.slice(0,7)].map((d,i)=>[i+1,d,8-i,d*(8-i)]),`The results plus the check digit must divide by 11, so it is ${want} (10 is written X).`)),parts(l)),
    links(['ISSN Portal','https://portal.issn.org/resource/ISSN/'+dash(s),'Official register, names the title']),out('issn',l));
  return say;
}

/* ---------- container ---------- */
async function box(raw,{paint,run,more}){
  const m=BOX.exec(up(raw).replace(/[\s\-.\/]/g,''));if(!m)throw Error('A container number has 4 letters and 7 digits, such as CSQU3054383. The fourth letter is U, J or Z.');
  const s=m[1],ty=m[2],full=s.length===11,want=boxChk(s.slice(0,10)),ok=full&&want===+s[10],ten=boxSum(s.slice(0,10))%11===10,own=LINES[s.slice(0,3)];
  const kind={U:'a freight container',J:'equipment fixed to a container, such as a power unit',Z:'a trailer or chassis',R:'a refrigerated container (an older, unofficial code)'}[s[3]];
  const T=ty&&BLEN[ty[0]]&&BHI[ty[1]]?`${BLEN[ty[0]]}, ${BHI[ty[1]]}, ${BTY[ty[2]]||'type not listed'}`:'';
  const slip=full&&!ok?slips(s,boxOk,x=>/^[A-Z]{3}[UJZ]\d{7}$/.test(x)):[];
  const say=full?ok?`A valid number for ${kind}`:'This container number has a mistake in it':`The missing check digit is ${want}`;
  const l=[[s.slice(0,3),`Owner code${own?': commonly '+own:''}. The register of owners is kept by the BIC in Paris`],[s[3],kind[0].toUpperCase()+kind.slice(1)],[s.slice(4,10),'Serial number, chosen by the owner'],[full?s[10]:'?',ok?'Check digit, correct. On the box it is painted inside a small frame':`Check digit, should be ${want}`],ty&&[ty,T?'Size and type: '+T:'Size and type code not recognised']].filter(Boolean);
  paint(...more,top(say,own&&`The owner code ${s.slice(0,3)} is commonly used by ${own}.`,T&&`It is ${T}.`,full&&!ok&&`The last digit is ${s[10]}, but the rest adds up to ${want}.`,!own&&'Look up the owner code in the official register below.',src('Worked out on this device. Nothing was sent.')),
    full&&!ok?kit.card('Likely typing slips',tries(slip,'Container',run)):null,
    kit.grid(kit.card('Is the number right?',kit.check(full?ok?'ok':'bad':'none','Check digit',full?ok?'It fits the rest of the number.':'It does not fit the rest of the number.':'Not typed.'),ten&&kit.check('warn','Weak check digit','This serial gives 10, written as 0. The standard advises owners not to use such numbers.'),work('How the check digit works',['Place','Character','Value','Weight','Result'],[...s.slice(0,10)].map((c,i)=>[i+1,c,bv(c),2**i,bv(c)*2**i]),`The results add up to ${boxSum(s.slice(0,10))}. Divided by 11 that leaves ${boxSum(s.slice(0,10))%11}${ten?', written as 0':''}.`)),parts(l)),
    !ty&&kit.note('The 4 characters painted under the number, such as 22G1, give the size and type. Add them after the number to read them too.'),
    links(['Owner code register, BIC','https://www.bic-code.org/bic-codes/','Official: type the first 3 letters'],['Container details, BIC BoxTech','https://www.bic-boxtech.org/','Size and weight of single containers, needs an account']),out('container',l));
  return say;
}

/* ---------- aircraft and ships ---------- */
const radio=()=>TOOLS.signals&&btn('See live aircraft and ships near a place',()=>openTool('signals'),'chip');
async function hex(raw,{paint,more}){
  const nic=raw.trim().startsWith('~'),s=up(raw).replace(/[^0-9A-Z]/g,'');if(!/^[0-9A-F]{6}$/.test(s))throw Error('An ICAO aircraft address has 6 characters, 0 to 9 and A to F, such as 400A12.');
  const r=nic?'':icaoOf(s),[a,b,land]=r?JSON.parse(r):[],n=parseInt(s,16),mil=n>=0xADF7C8&&n<=0xAFFFFF,blank=/^(0{6}|F{6})$/.test(s);
  const say=blank?'Not a real aircraft address':nic?'Not an ICAO address':land?`${/^ICAO/.test(land)?'':'Aircraft registered in '}${the(land)}`:'This block is not given to any country';
  const l=[[s,'The 24-bit address the aircraft sends with every message'],land&&[a+' to '+b,`Block for ${land}: ${(parseInt(b,16)-parseInt(a,16)+1).toLocaleString()} addresses`],[n.toString(2).padStart(24,'0'),'The address in ones and zeros. The first few give the country']].filter(Boolean);
  paint(...more,top(say,nic&&'A ~ in front means the receiver made the address up. It is not a registered one.',land==='Hong Kong'&&'ICAO lists this block under China. This part of it is used by the Hong Kong register.',land==='United Kingdom'&&'The same block also covers UK territories and crown dependencies, such as Bermuda, the Cayman Islands, Guernsey and the Isle of Man.',mil&&'This part of the US block, from ADF7C8 up, is used for military aircraft.',!land&&!nic&&!blank&&'It may be mistyped, set wrongly in the aircraft or made up.',land&&'This tells you the country of the register, not where the aircraft is, who flies it or who owns it.',src('Source: ICAO Annex 10 address table, July 2024, built into this page. Nothing was sent.')),
    parts(l),kit.note('There is no check digit in this number, so a typing slip cannot be spotted.'),radio(),out('icao-hex',l));
  return say;
}
async function imo(raw,{paint,run,more}){
  const s=raw.replace(/\D/g,'');if(s.length!==7)throw Error('An IMO number has 7 digits, such as IMO 9074729.');
  const ok=imoOk(s),t=imoSum(s),slip=ok?[]:slips(s,imoOk,x=>x[0]!=='0');
  const say=ok?'A valid IMO ship number':'Not a valid IMO ship number';
  const l=[[s.slice(0,6),'Number given to the hull. It stays the same for life, even if the name or flag changes'],[s[6],ok?'Check digit, correct':`Check digit, should be ${t%10}`]];
  paint(...more,top(say,ok&&'It belongs to one ship for life. It does not name a country: the flag can change, the IMO number does not.',!ok&&`The last digit is ${s[6]}, but the rest adds up to ${t}, so it should be ${t%10}. IMO numbers for companies look the same but use another rule, so it may be one of those.`,src('Worked out on this device. Nothing was sent.')),!ok?kit.card('Likely typing slips',tries(slip,'IMO',run)):null,
    kit.grid(kit.card('Is the number right?',kit.check(ok?'ok':'bad','Check digit',ok?'It fits the other digits.':'It does not fit the other digits.'),work('How the check digit works',['Place','Digit','Weight','Result'],[...s.slice(0,6)].map((d,i)=>[i+1,d,7-i,d*(7-i)]),`The results add up to ${t}. Its last digit, ${t%10}, is the check digit.`)),parts(l)),
    links(['Ship search, IMO','https://gisis.imo.org/','Official: name, type and flag. Needs a free account'],['Equasis','https://www.equasis.org/','Safety and inspection records. Needs a free account']),radio(),out('imo',l));
  return say;
}
async function mmsi(raw,{paint,more}){
  const s=raw.replace(/\D/g,'');if(s.length!==9)throw Error('An MMSI has 9 digits, such as MMSI 235009802.');
  const F=[[/^00(\d{3})/,'Coast station',2],[/^0(\d{3})/,'Group of ships',1],[/^111(\d{3})/,'Search and rescue aircraft',3],[/^8(\d{3})/,'Hand-held radio',1],[/^98(\d{3})/,'Small craft that belongs to a larger ship',2],[/^99(\d{3})/,'Buoy, lighthouse or other navigation mark',2],[/^970/,'Search and rescue beacon (AIS-SART)'],[/^972/,'Man overboard beacon'],[/^974/,'Emergency position beacon (EPIRB)'],[/^979/,'Radio marker that is not a ship'],[/^[2-7]\d\d/,'Ship',0]];
  const f=F.find(x=>x[0].test(s)),cc=f&&f[2]!=null?s.slice(f[2],f[2]+3):'',land=mid(cc);
  const free=/^979/.test(s),beacon=f&&f[2]==null&&!free,all=/^009990000$/.test(s)||f&&f[2]===2&&/^00\d{3}0000$/.test(s)||f&&f[2]===3&&/000$/.test(s),at=f&&f[2]?+s[f[2]+3]:0;
  const use=f&&!all&&(/^99/.test(s)?{1:'a real, physical mark',6:'a virtual mark: it exists only on the chart screen',8:'a mark that can move'}:/^00/.test(s)?{1:'a coast radio station',2:'a port station',3:'a pilot station',4:'an AIS repeater',5:'an AIS base station'}:/^111/.test(s)?{1:'an aeroplane',5:'a helicopter'}:{})[at];
  const say=!f?'Not a valid MMSI':s==='009990000'?'All coast stations, a shared call':f[2]==null?f[1]:land?all?`All ${/^00/.test(s)?'coast stations':'search and rescue aircraft'} of ${the(land)}`:`${f[1]}, ${land}`:`${f[1]}, country code ${cc} is not in use`;
  const l=[f&&f[2]!==0&&[s.slice(0,f[2]??3),'Type: '+f[1].toLowerCase()],cc&&s!=='009990000'&&[cc,land?'Country code: '+land:'Country code not in use'],beacon?[s.slice(3,5),s.slice(3,5)==='00'?'Set aside for tests':'Maker of the beacon']:null,[beacon?s.slice(5):free?s.slice(3):cc?s.slice(f[2]+3):s,free?'A number the device made up for itself. Two devices can have the same one':beacon?'Serial number':all?'Zeros mean all of them':use?`Number within that country. The ${at} at the start usually means ${use}`:'Number within that country']].filter(Boolean);
  paint(...more,top(say,f&&f[2]===0&&land&&'The first 3 digits give the flag. An MMSI belongs to the radio licence and changes when a ship changes flag, so compare it with the IMO number.',beacon&&'These devices switch on in an emergency or a test. If you hear one, tell the coastguard.',free&&'These mark things in the water, such as fishing nets, fish pots, divers and barges. They are not for safety and carry no country code.',use&&`Its number suggests ${use}.`,!f&&'Ship numbers start with 2 to 7. This one starts with '+s[0]+'.',f&&cc&&!land&&s!=='009990000'&&'It may be mistyped or set wrongly in the radio.',src('Source: ITU country codes and number rules, 2026, built into this page. Nothing was sent.')),
    parts(l),kit.note('There is no check digit in this number, so a typing slip cannot be spotted.'),
    links(['Ship station search, ITU','https://www.itu.int/mmsapp/ShipStation/list','Official register of ship radio numbers']),radio(),out('mmsi',l));
  return say;
}

const held=new Map(),GONE='(removed)',KEPT=/^(?:IMEI|MEID|VIN|MAC) [0-9A-Z:]+[*:]*\*(?: #\d+)?$/i;   // see 'what is kept' below
const DO={vin,mac,imei,fcc,issn:serial,isbn:barcode,ean:barcode,box,hex,imo,mmsi};
let again;
tool({
  id:'equipment',name:'Equipment lookup',group:'TECHINT',
  about:'Type the number on a vehicle, phone, network device, book, product, container, ship or aircraft to see what it means.',
  ask:'VIN, MAC, IMEI, barcode',examples:['VIN 1HGCM82633A004352','F8:FF:C2:12:34:56','CSQU3054383','9780140328721','FCC ID BCG-E3500A','IMO 9074729','MMSI 235009802','ICAO 400A12'],
  icon:'M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M8 8v8M11 8v8M13.5 8v8M16 8v8',
  verbs:'equipment(?: lookup)?|decode(?= vin)|vin(?: number)?|mac(?: address)?|imei(?: number)?|fcc id|barcode|isbn|container(?: number)?|mmsi|imo(?: number)?|icao(?: hex)?',cmd:'equip',button:'Look up',takes:['mac'],
  build:({run})=>{again=run;return kit.more('Where to find the number',kit.kv([['VIN','17 characters. Bottom corner of the windscreen on the driver\'s side, the door frame, or the log book'],['MAC address','12 characters on a sticker, or in Wi-Fi settings'],['IMEI','15 digits. Dial *#06#, or look in settings under About. It stays on your device'],['FCC ID','Small print on the back of radio gear, or in settings under Legal'],['Barcode or ISBN','All the digits under the bars'],['Container','4 letters and 7 digits on the doors. Add the size code under it, such as 22G1'],['Ship or aircraft','IMO is on the hull. MMSI and ICAO hex come from radio trackers'],['What is kept','The prompt board and the console keep only the first part of a VIN, IMEI or MAC address']]))},
  async run(v,{paint,live}){
    if(v===GONE)throw Error(CARD);
    const typed=held.get(up(v)),cut=!typed&&KEPT.test(v);   // the number as it was typed, while this page is open
    let r;try{r=read(typed?.v||(cut?v.replace(/[*:]*\*(?: #\d+)?$/,''):v))}catch(e){if(e.message===CARD){const b=V.equipment.el.querySelector('.tool-form input');if(b)b.value=''}throw e}
    const alt=cut?null:other(r.k,r.other,r.v.replace(/^~/,''),again),more=cut?[kit.note(r.k==='mac'?'The last part of this address was not kept, to keep it private. The first part is enough to find the maker.':'The last part of this number was not kept, to keep it private. What follows comes from the part that names the model or maker. Type the whole number to test it.')]:[];
    return DO[r.k](r.v,{paint:(...k)=>{const l=k.flat(9).filter(Boolean),i=l.findIndex(x=>x.classList?.contains('k-card'));if(alt)l.splice(i<0?l.length:i+1,0,alt);paint(...l)},live,run:again,more,kind:r.k});
  },
});

/* ---------- what is kept ----------
   The prompt board, its files and the console keep what is typed. The number of one phone, vehicle or network card is cut down for them:
   the part that names the model or maker stays and the rest becomes stars. The whole number is only in held, which is gone when the page closes.
   Payment card numbers are taken out. Prompts of other tools are left alone, except for a number that can only be a card, an IMEI or a North American VIN. */
const WORDS=PRE.map(([,r])=>r.source.slice(4,r.source.indexOf(')\\s*[:#]?'))).join('|');
/* numbers that are clear without a word in front, so the board and the home page know them too */
const ALONE='(?=\\D*\\d)(?=[^A-Z]*[A-Z])[A-HJ-NPR-Z\\d]{17}|(?:01|35|86|9[189]|49|5[0-4]|4[45]|3[03])(?:[ -]?\\d){13}(?:[ \\/-]*\\d\\d)?|(?=\\D*\\d)[A-F][\\dA-F]{13,14}|[A-F\\d]{2}(?:[:-][A-F\\d]{2}){5}|[A-Z]{3}[UJZ] ?\\d{6}[ -]?\\d|\\d{12,13}|97[89](?:-?\\d){10}';
const MINE='(?:'+WORDS+')(?:\\s*[:#]\\s*|\\s+)(?=\\S*\\d).+|(?:'+ALONE+')$',OURS=new RegExp('^(?:'+MINE+')','i'),SAID=/^(\s*(?:equip(?:ment(?: lookup)?)?|decode)\s+)?(\S.*)$/i;
if(typeof VERB!=='undefined')VERB.unshift(['equipment','(?=('+MINE+'))[^\\n]+?']);
const mask=raw=>{
  let r;try{r=read(raw)}catch(e){return e.message===CARD?GONE:''}
  const c=up(r.v).replace(/[^0-9A-Z]/g,''),n={imei:8,vin:c[2]==='9'?14:11,mac:9}[r.k];
  if(!n||c.length<=n||KEPT.test(raw.trim())||!(r.k==='vin'?/\d/:/^[0-9A-F]+$/).test(c))return'';
  const head=r.k==='mac'?'MAC '+dim(c):(r.k==='vin'?'VIN ':digits(c)?'IMEI ':'MEID ')+c.slice(0,n)+'*'.repeat(c.length-n);
  let key=head,i=1;while(held.has(key)&&held.get(key).c!==c)key=head+' #'+ ++i;   // two phones of one model stay apart
  held.set(key,{c,v:LABEL[r.k]+' '+r.v});return key;
};
/* level 2: text for this tool, 1: a note on the board, 0: another tool's text */
const clean=(s,level)=>s
  .replace(/(?<![\w.@/-])[A-HJ-NPR-Z\d]{17}(?![\w@/-]|\.\w)/gi,m=>/[A-Z]/i.test(m)&&/\d{4}$/.test(m)&&(level||vinOk(up(m)))?m.slice(0,11)+'******':m)
  .replace(/(?<![\w.,@/:-])[A-F\d]{2}(?:[:-][A-F\d]{2}){5}(?![\w:-])/gi,m=>level?m.slice(0,13)+'*'+m[14]+'**':m)
  .replace(/(?<![\w.,@/-])\d(?:[ -]?\d){12,19}(?![\w@-]|[.,/]\d)/g,m=>{
    const c=m.replace(/\D/g,''),n=c.length;if(isCard(c)&&!(n===13&&gtinOk(c))||level&&n>17&&/^89/.test(c))return GONE;
    return rbi(c.slice(0,2))&&(n===15&&(level>1||luhn(c.slice(0,14))===+c[14])||level>1&&(n===14&&!gtinOk(c)||n===16||n===17))?c.slice(0,8)+'*'.repeat(n-8):m});
const lone=s=>/^[\d\s\/-]+$/.test(s);   // nothing but a number
const hide=s=>{const m=SAID.exec(s),x=m&&(m[1]||OURS.test(m[2]))?mask(m[2]):'';return x?(m[1]||'')+x:clean(s,m&&(m[1]||OURS.test(m[2]))||lone(s)?2:0)};
const trim=n=>{   // what has to change in one prompt on the board
  const o={},mine=n.a==='equipment',level=mine?2:n.a?0:/\b(?:imei|meid)\b/i.test(n.t)||lone(n.t)?2:1;
  if(typeof n.v==='string'){const x=mine&&mask(n.v)||clean(n.v,level);if(x!==n.v){o.v=x;if(typeof n.t==='string')o.t=n.t.replaceAll(n.v,x)}}
  for(const k of['t','d','out']){const s=o[k]??n[k];if(typeof s==='string'){const x=clean(s,level);if(x!==s)o[k]=x}}
  return o;
};
const tidy=(k,v)=>k==='hist'&&Array.isArray(v)?v.map(s=>typeof s==='string'?hide(s):s):k==='board'&&v?.n?{...v,n:Object.fromEntries(Object.entries(v.n).map(([id,n])=>[id,{...n,...trim(n)}]))}:v;
if(typeof store!=='undefined'){
  /* money.js may wrap this too, in either order, and pass a copy of the board. So the open board itself is cut down as well, which also covers files and pictures saved from it. */
  const put=store.set,live=()=>{let n=0;for(const x of Object.values(B?.n||{})){const o=trim(x);for(const k in o){x[k]=o[k];n++}}return n};
  store.set=function(k,v){try{if(k==='board'&&live())setTimeout(paintBoard);v=tidy(k,v)}catch{}return put.call(this,k,v)};
}
/* Typed on the home page, the board or the console: cut it down before that page can show or repeat it */
document.addEventListener('submit',e=>{
  if(![V.home,V.board,V.console].some(x=>x?.el.contains(e.target)))return;
  for(const i of e.target.querySelectorAll('input')){const m=SAID.exec(i.value),x=m&&(m[1]||OURS.test(m[2]))&&mask(m[2]);if(x)i.value=(m[1]||'')+x}
},true);

if(typeof SOURCES!=='undefined'&&typeof srcPing==='function')SOURCES.push(...[
  ['NHTSA vPIC','What a vehicle number (VIN) says about the vehicle',()=>srcPing('/api/t/equipment_vin?v=1HGCM82633A',d=>d.fields?.Make)],
  ['NHTSA recalls','US safety recalls for a make, model and year',()=>srcPing('/api/t/equipment_recalls?make=HONDA&model=Accord&year=2003',d=>Array.isArray(d.recalls))],
  ['IEEE address register','Maker of a network device, from the open lists by silverwind and runZero',()=>srcPing('/api/t/equipment_mac?p=F8FFC2',d=>d.found)],
  ['FCC grantee list','Company behind an FCC ID. The public copy dates from 2021',()=>srcPing('/api/t/equipment_fcc?g=BCG',d=>d.found)],
  ['Open Library','Title and publisher of a book',()=>srcPing('/api/t/equipment_code?c=9780140328721',d=>d.found)],
  ['Open Food Facts','Food, beauty, pet and other products, added by volunteers',()=>srcPing('/api/t/equipment_code?c=3017620422003',d=>d.found)]
].map(([name,gives,test])=>({group:'Equipment',name,gives,key:'',via:true,test})));
}
