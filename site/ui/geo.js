/* Sun and shadow, Coordinates. Checked against PyEphem (sun), PROJ (UTM, distance), GEOTRANS (MGRS) and Google's Plus Code tests. */
/* Time zone cities (from the public zone.tab list) and other large cities, used to read city names and to guess a clock. */
const ZT='Europe:Andorra,42.5,1.5|Tirane,41.3,19.8|Vienna,48.2,16.3|Mariehamn,60.1,19.9|Sarajevo,43.9,18.4|Brussels,50.8,4.3|Sofia,42.7,23.3|Minsk,53.9,27.6|Zurich,47.4,8.5|Prague,50.1,14.4|Berlin,52.5,13.4|Busingen,47.7,8.7|Copenhagen,55.7,12.6|Tallinn,59.4,24.8|Madrid,40.4,-3.7|Helsinki,60.2,25|Paris,48.9,2.3|London,51.5,-0.1|Guernsey,49.5,-2.5|Gibraltar,36.1,-5.3|Athens,38,23.7|Zagreb,45.8,16|Budapest,47.5,19.1|Dublin,53.3,-6.2|Isle_of_Man,54.1,-4.5|Rome,41.9,12.5|Jersey,49.2,-2.1|Vaduz,47.1,9.5|Vilnius,54.7,25.3|Luxembourg,49.6,6.2|Riga,57,24.1|Monaco,43.7,7.4|Chisinau,47,28.8|Podgorica,42.4,19.3|Skopje,42,21.4|Malta,35.9,14.5|Amsterdam,52.4,4.9|Oslo,59.9,10.8|Warsaw,52.2,21|Lisbon,38.7,-9.1|Bucharest,44.4,26.1|Belgrade,44.8,20.5|Kaliningrad,54.7,20.5|Moscow,55.8,37.6|Simferopol,45,34.1|Kirov,58.6,49.6|Volgograd,48.7,44.4|Astrakhan,46.4,48|Saratov,51.6,46|Ulyanovsk,54.3,48.4|Samara,53.2,50.1|Stockholm,59.3,18.1|Ljubljana,46,14.5|Bratislava,48.1,17.1|San_Marino,43.9,12.5|Istanbul,41,29|Kyiv,50.4,30.5;Asia:Dubai,25.3,55.3|Kabul,34.5,69.2|Yerevan,40.2,44.5|Baku,40.4,49.9|Dhaka,23.7,90.4|Bahrain,26.4,50.6|Brunei,4.9,114.9|Thimphu,27.5,89.7|Shanghai,31.2,121.5|Urumqi,43.8,87.6|Nicosia,35.2,33.4|Famagusta,35.1,34|Tbilisi,41.7,44.8|Hong_Kong,22.3,114.2|Jakarta,-6.2,106.8|Pontianak,0,109.3|Makassar,-5.1,119.4|Jayapura,-2.5,140.7|Jerusalem,31.8,35.2|Kolkata,22.5,88.4|Baghdad,33.4,44.4|Tehran,35.7,51.4|Amman,31.9,35.9|Tokyo,35.6,139.7|Bishkek,42.9,74.6|Phnom_Penh,11.6,104.9|Pyongyang,39,125.8|Seoul,37.5,127|Kuwait,29.3,48|Almaty,43.2,77|Qyzylorda,44.8,65.5|Qostanay,53.2,63.6|Aqtobe,50.3,57.2|Aqtau,44.5,50.3|Atyrau,47.1,51.9|Oral,51.2,51.4|Vientiane,18,102.6|Beirut,33.9,35.5|Colombo,6.9,79.8|Yangon,16.8,96.2|Ulaanbaatar,47.9,106.9|Hovd,48,91.7|Macau,22.2,113.5|Kuala_Lumpur,3.2,101.7|Kuching,1.6,110.3|Kathmandu,27.7,85.3|Muscat,23.6,58.6|Manila,14.6,121|Karachi,24.9,67|Gaza,31.5,34.5|Hebron,31.5,35.1|Qatar,25.3,51.5|Yekaterinburg,56.9,60.6|Omsk,55,73.4|Novosibirsk,55,82.9|Barnaul,53.4,83.8|Tomsk,56.5,85|Novokuznetsk,53.8,87.1|Krasnoyarsk,56,92.8|Irkutsk,52.3,104.3|Chita,52,113.5|Yakutsk,62,129.7|Khandyga,62.6,135.6|Vladivostok,43.2,131.9|Ust-Nera,64.5,143.2|Magadan,59.6,150.8|Sakhalin,47,142.7|Srednekolymsk,67.5,153.7|Kamchatka,53,158.7|Anadyr,64.8,177.5|Riyadh,24.6,46.7|Singapore,1.3,103.8|Damascus,33.5,36.3|Bangkok,13.8,100.5|Dushanbe,38.6,68.8|Dili,-8.6,125.6|Ashgabat,38,58.4|Taipei,25.1,121.5|Samarkand,39.7,66.8|Tashkent,41.3,69.3|Ho_Chi_Minh,10.8,106.7|Aden,12.8,45.2;America:Antigua,17.1,-61.8|Anguilla,18.2,-63.1|Argentina/Buenos_Aires,-34.6,-58.5|Argentina/Cordoba,-31.4,-64.2|Argentina/Salta,-24.8,-65.4|Argentina/Jujuy,-24.2,-65.3|Argentina/Tucuman,-26.8,-65.2|Argentina/Catamarca,-28.5,-65.8|Argentina/La_Rioja,-29.4,-66.8|Argentina/San_Juan,-31.5,-68.5|Argentina/Mendoza,-32.9,-68.8|Argentina/San_Luis,-33.3,-66.3|Argentina/Rio_Gallegos,-51.6,-69.2|Argentina/Ushuaia,-54.8,-68.3|Aruba,12.5,-70|Barbados,13.1,-59.6|St_Barthelemy,17.9,-62.9|La_Paz,-16.5,-68.2|Kralendijk,12.2,-68.3|Noronha,-3.9,-32.4|Belem,-1.4,-48.5|Fortaleza,-3.7,-38.5|Recife,-8.1,-34.9|Araguaina,-7.2,-48.2|Maceio,-9.7,-35.7|Bahia,-13,-38.5|Sao_Paulo,-23.5,-46.6|Campo_Grande,-20.4,-54.6|Cuiaba,-15.6,-56.1|Santarem,-2.4,-54.9|Porto_Velho,-8.8,-63.9|Boa_Vista,2.8,-60.7|Manaus,-3.1,-60|Eirunepe,-6.7,-69.9|Rio_Branco,-10,-67.8|Nassau,25.1,-77.3|Belize,17.5,-88.2|St_Johns,47.6,-52.7|Halifax,44.6,-63.6|Glace_Bay,46.2,-60|Moncton,46.1,-64.8|Goose_Bay,53.3,-60.4|Blanc-Sablon,51.4,-57.1|Toronto,43.6,-79.4|Iqaluit,63.7,-68.5|Atikokan,48.8,-91.6|Winnipeg,49.9,-97.2|Resolute,74.7,-94.8|Rankin_Inlet,62.8,-92.1|Regina,50.4,-104.7|Swift_Current,50.3,-107.8|Edmonton,53.5,-113.5|Cambridge_Bay,69.1,-105|Inuvik,68.3,-133.7|Vancouver,49.3,-123.1|Creston,49.1,-116.5|Dawson_Creek,55.8,-120.2|Fort_Nelson,58.8,-122.7|Whitehorse,60.7,-135.1|Dawson,64.1,-139.4|Santiago,-33.5,-70.7|Coyhaique,-45.6,-72.1|Punta_Arenas,-53.1,-70.9|Bogota,4.6,-74.1|Costa_Rica,9.9,-84.1|Havana,23.1,-82.4|Curacao,12.2,-69|Dominica,15.3,-61.4|Santo_Domingo,18.5,-69.9|Guayaquil,-2.2,-79.8|Grenada,12.1,-61.8|Cayenne,4.9,-52.3|Nuuk,64.2,-51.7|Danmarkshavn,76.8,-18.7|Scoresbysund,70.5,-22|Thule,76.6,-68.8|Guadeloupe,16.2,-61.5|Guatemala,14.6,-90.5|Guyana,6.8,-58.2|Tegucigalpa,14.1,-87.2|Port-au-Prince,18.5,-72.3|Jamaica,18,-76.8|St_Kitts,17.3,-62.7|Cayman,19.3,-81.4|St_Lucia,14,-61|Marigot,18.1,-63.1|Martinique,14.6,-61.1|Montserrat,16.7,-62.2|Mexico_City,19.4,-99.2|Cancun,21.1,-86.8|Merida,21,-89.6|Monterrey,25.7,-100.3|Matamoros,25.8,-97.5|Chihuahua,28.6,-106.1|Ciudad_Juarez,31.7,-106.5|Ojinaga,29.6,-104.4|Mazatlan,23.2,-106.4|Bahia_Banderas,20.8,-105.2|Hermosillo,29.1,-111|Tijuana,32.5,-117|Managua,12.2,-86.3|Panama,9,-79.5|Lima,-12.1,-77|Miquelon,47,-56.3|Puerto_Rico,18.5,-66.1|Asuncion,-25.3,-57.7|Paramaribo,5.8,-55.2|El_Salvador,13.7,-89.2|Lower_Princes,18.1,-63|Grand_Turk,21.5,-71.1|Port_of_Spain,10.7,-61.5|New_York,40.7,-74|Detroit,42.3,-83|Kentucky/Louisville,38.2,-85.8|Kentucky/Monticello,36.8,-84.8|Indiana/Indianapolis,39.8,-86.2|Indiana/Vincennes,38.7,-87.5|Indiana/Winamac,41,-86.6|Indiana/Marengo,38.4,-86.3|Indiana/Petersburg,38.5,-87.3|Indiana/Vevay,38.7,-85.1|Chicago,41.9,-87.7|Indiana/Tell_City,38,-86.8|Indiana/Knox,41.3,-86.6|Menominee,45.1,-87.6|North_Dakota/Center,47.1,-101.3|North_Dakota/New_Salem,46.8,-101.4|North_Dakota/Beulah,47.2,-101.8|Denver,39.7,-105|Boise,43.6,-116.2|Phoenix,33.4,-112.1|Los_Angeles,34,-118.2|Anchorage,61.2,-149.9|Juneau,58.3,-134.4|Sitka,57.2,-135.3|Metlakatla,55.1,-131.6|Yakutat,59.5,-139.7|Nome,64.5,-165.4|Adak,51.9,-176.7|Montevideo,-34.9,-56.2|St_Vincent,13.2,-61.2|Caracas,10.5,-66.9|Tortola,18.4,-64.6|St_Thomas,18.4,-64.9;Africa:Luanda,-8.8,13.2|Ouagadougou,12.4,-1.5|Bujumbura,-3.4,29.4|Porto-Novo,6.5,2.6|Gaborone,-24.6,25.9|Kinshasa,-4.3,15.3|Lubumbashi,-11.7,27.5|Bangui,4.4,18.6|Brazzaville,-4.3,15.3|Abidjan,5.3,-4|Douala,4,9.7|Djibouti,11.6,43.1|Algiers,36.8,3|Cairo,30.1,31.2|El_Aaiun,27.1,-13.2|Asmara,15.3,38.9|Ceuta,35.9,-5.3|Addis_Ababa,9,38.7|Libreville,0.4,9.4|Accra,5.5,-0.2|Banjul,13.5,-16.6|Conakry,9.5,-13.7|Malabo,3.8,8.8|Bissau,11.8,-15.6|Nairobi,-1.3,36.8|Monrovia,6.3,-10.8|Maseru,-29.5,27.5|Tripoli,32.9,13.2|Casablanca,33.6,-7.6|Bamako,12.7,-8|Nouakchott,18.1,-15.9|Blantyre,-15.8,35|Maputo,-26,32.6|Windhoek,-22.6,17.1|Niamey,13.5,2.1|Lagos,6.5,3.4|Kigali,-1.9,30.1|Khartoum,15.6,32.5|Freetown,8.5,-13.2|Dakar,14.7,-17.4|Mogadishu,2.1,45.4|Juba,4.8,31.6|Sao_Tome,0.3,6.7|Mbabane,-26.3,31.1|Ndjamena,12.1,15.1|Lome,6.1,1.2|Tunis,36.8,10.2|Dar_es_Salaam,-6.8,39.3|Kampala,0.3,32.4|Johannesburg,-26.2,28|Lusaka,-15.4,28.3|Harare,-17.8,31.1;Antarctica:McMurdo,-77.8,166.6|Casey,-66.3,110.5|Davis,-68.6,78|DumontDUrville,-66.7,140|Mawson,-67.6,62.9|Palmer,-64.8,-64.1|Rothera,-67.6,-68.1|Syowa,-69,39.6|Troll,-72,2.5|Vostok,-78.4,106.9|Macquarie,-54.5,158.9;Pacific:Pago_Pago,-14.3,-170.7|Rarotonga,-21.2,-159.8|Easter,-27.1,-109.4|Galapagos,-0.9,-89.6|Fiji,-18.1,178.4|Chuuk,7.4,151.8|Pohnpei,7,158.2|Kosrae,5.3,163|Guam,13.5,144.8|Tarawa,1.4,173|Kanton,-2.8,-171.7|Kiritimati,1.9,-157.3|Majuro,7.2,171.2|Kwajalein,9.1,167.3|Saipan,15.2,145.8|Noumea,-22.3,166.4|Norfolk,-29.1,168|Nauru,-0.5,166.9|Niue,-19,-169.9|Auckland,-36.9,174.8|Chatham,-44,-176.6|Tahiti,-17.5,-149.6|Marquesas,-9,-139.5|Gambier,-23.1,-134.9|Port_Moresby,-9.5,147.2|Bougainville,-6.2,155.6|Pitcairn,-25.1,-130.1|Palau,7.3,134.5|Guadalcanal,-9.5,160.2|Fakaofo,-9.4,-171.2|Tongatapu,-21.1,-175.2|Funafuti,-8.5,179.2|Midway,28.2,-177.4|Wake,19.3,166.6|Honolulu,21.3,-157.8|Efate,-17.7,168.4|Wallis,-13.3,-176.2|Apia,-13.8,-171.7;Australia:Lord_Howe,-31.6,159.1|Hobart,-42.9,147.3|Melbourne,-37.8,145|Sydney,-33.9,151.2|Broken_Hill,-31.9,141.4|Brisbane,-27.5,153|Lindeman,-20.3,149|Adelaide,-34.9,138.6|Darwin,-12.5,130.8|Perth,-31.9,115.8|Eucla,-31.7,128.9;Atlantic:Bermuda,32.3,-64.8|Cape_Verde,14.9,-23.5|Canary,28.1,-15.4|Stanley,-51.7,-57.9|Faroe,62,-6.8|South_Georgia,-54.3,-36.5|Reykjavik,64.2,-21.9|Madeira,32.6,-16.9|Azores,37.7,-25.7|St_Helena,-15.9,-5.7;Indian:Cocos,-12.2,96.9|Christmas,-10.4,105.7|Chagos,-7.3,72.4|Comoro,-11.7,43.3|Antananarivo,-18.9,47.5|Mauritius,-20.2,57.5|Maldives,4.2,73.5|Reunion,-20.9,55.5|Mahe,-4.7,55.5|Kerguelen,-49.4,70.2|Mayotte,-12.8,45.2;Arctic:Longyearbyen,78,16';
const XT='Washington,38.9,-77.04,America/New_York|Boston,42.36,-71.06,America/New_York|Philadelphia,39.95,-75.17,America/New_York|Atlanta,33.75,-84.39,America/New_York|Miami,25.76,-80.19,America/New_York|Charlotte,35.23,-80.84,America/New_York|Pittsburgh,40.44,-79.99,America/New_York|Cleveland,41.5,-81.69,America/New_York|Knoxville,35.96,-83.92,America/New_York|Houston,29.76,-95.37,America/Chicago|Dallas,32.78,-96.8,America/Chicago|San Antonio,29.42,-98.49,America/Chicago|Austin,30.27,-97.74,America/Chicago|Midland,32,-102.08,America/Chicago|New Orleans,29.95,-90.07,America/Chicago|Nashville,36.16,-86.78,America/Chicago|Memphis,35.15,-90.05,America/Chicago|Birmingham Alabama,33.52,-86.8,America/Chicago|Minneapolis,44.98,-93.27,America/Chicago|Kansas City,39.1,-94.58,America/Chicago|St Louis,38.63,-90.2,America/Chicago|Oklahoma City,35.47,-97.52,America/Chicago|Omaha,41.26,-95.94,America/Chicago|El Paso,31.76,-106.49,America/Denver|Albuquerque,35.08,-106.65,America/Denver|Salt Lake City,40.76,-111.89,America/Denver|Billings,45.78,-108.5,America/Denver|San Francisco,37.77,-122.42,America/Los_Angeles|San Diego,32.72,-117.16,America/Los_Angeles|Sacramento,38.58,-121.49,America/Los_Angeles|Las Vegas,36.17,-115.14,America/Los_Angeles|Portland,45.52,-122.68,America/Los_Angeles|Seattle,47.61,-122.33,America/Los_Angeles|Spokane,47.66,-117.43,America/Los_Angeles|Montreal,45.5,-73.57,America/Toronto|Ottawa,45.42,-75.7,America/Toronto|Quebec City,46.81,-71.21,America/Toronto|Calgary,51.04,-114.07,America/Edmonton|Guadalajara,20.67,-103.35,America/Mexico_City|Medellin,6.24,-75.58,America/Bogota|Quito,-0.18,-78.47,America/Guayaquil|Rio de Janeiro,-22.91,-43.17,America/Sao_Paulo|Brasilia,-15.79,-47.88,America/Sao_Paulo|Porto Alegre,-30.03,-51.22,America/Sao_Paulo|Belo Horizonte,-19.92,-43.94,America/Sao_Paulo|Birmingham,52.48,-1.9,Europe/London|Manchester,53.48,-2.24,Europe/London|Edinburgh,55.95,-3.19,Europe/London|Glasgow,55.86,-4.25,Europe/London|Cardiff,51.48,-3.18,Europe/London|Belfast,54.6,-5.93,Europe/London|Aberdeen,57.15,-2.09,Europe/London|Plymouth,50.38,-4.14,Europe/London|Norwich,52.63,1.3,Europe/London|Lyon,45.76,4.84,Europe/Paris|Marseille,43.3,5.37,Europe/Paris|Bordeaux,44.84,-0.58,Europe/Paris|Lille,50.63,3.06,Europe/Paris|Brest France,48.39,-4.49,Europe/Paris|Strasbourg,48.57,7.75,Europe/Paris|Barcelona,41.39,2.17,Europe/Madrid|Seville,37.39,-5.98,Europe/Madrid|Bilbao,43.26,-2.93,Europe/Madrid|Vigo,42.24,-8.72,Europe/Madrid|Porto,41.15,-8.61,Europe/Lisbon|Munich,48.14,11.58,Europe/Berlin|Hamburg,53.55,9.99,Europe/Berlin|Cologne,50.94,6.96,Europe/Berlin|Frankfurt,50.11,8.68,Europe/Berlin|Milan,45.46,9.19,Europe/Rome|Naples,40.85,14.27,Europe/Rome|Venice,45.44,12.32,Europe/Rome|Palermo,38.12,13.36,Europe/Rome|Bari,41.12,16.87,Europe/Rome|Krakow,50.06,19.94,Europe/Warsaw|Bialystok,53.13,23.16,Europe/Warsaw|Gothenburg,57.71,11.97,Europe/Stockholm|Kiruna,67.86,20.23,Europe/Stockholm|Bergen,60.39,5.32,Europe/Oslo|Tromso,69.65,18.96,Europe/Oslo|Rovaniemi,66.5,25.73,Europe/Helsinki|Thessaloniki,40.64,22.94,Europe/Athens|Odesa,46.48,30.73,Europe/Kyiv|Lviv,49.84,24.03,Europe/Kyiv|Kharkiv,49.99,36.23,Europe/Kyiv|Dnipro,48.46,35.05,Europe/Kyiv|Donetsk,48,37.8,Europe/Moscow|St Petersburg,59.94,30.31,Europe/Moscow|Murmansk,68.97,33.09,Europe/Moscow|Sochi,43.6,39.73,Europe/Moscow|Rostov-on-Don,47.24,39.71,Europe/Moscow|Ankara,39.93,32.86,Europe/Istanbul|Antalya,36.9,30.7,Europe/Istanbul|Izmir,38.42,27.14,Europe/Istanbul|Diyarbakir,37.91,40.24,Europe/Istanbul|Van,38.49,43.38,Europe/Istanbul|Alexandria,31.2,29.92,Africa/Cairo|Luxor,25.69,32.64,Africa/Cairo|Cape Town,-33.92,18.42,Africa/Johannesburg|Durban,-29.86,31.02,Africa/Johannesburg|Abuja,9.08,7.4,Africa/Lagos|Marrakesh,31.63,-7.99,Africa/Casablanca|Mombasa,-4.04,39.67,Africa/Nairobi|Aleppo,36.2,37.16,Asia/Damascus|Mosul,36.34,43.13,Asia/Baghdad|Basra,30.51,47.78,Asia/Baghdad|Mashhad,36.3,59.61,Asia/Tehran|Shiraz,29.59,52.58,Asia/Tehran|Tabriz,38.08,46.29,Asia/Tehran|Jeddah,21.49,39.19,Asia/Riyadh|Dammam,26.42,50.09,Asia/Riyadh|Abu Dhabi,24.45,54.38,Asia/Dubai|Kandahar,31.63,65.74,Asia/Kabul|Lahore,31.55,74.34,Asia/Karachi|Islamabad,33.68,73.05,Asia/Karachi|Delhi,28.61,77.21,Asia/Kolkata|Mumbai,19.08,72.88,Asia/Kolkata|Ahmedabad,23.02,72.57,Asia/Kolkata|Bengaluru,12.97,77.59,Asia/Kolkata|Chennai,13.08,80.27,Asia/Kolkata|Kochi,9.93,76.27,Asia/Kolkata|Hyderabad,17.39,78.49,Asia/Kolkata|Lucknow,26.85,80.95,Asia/Kolkata|Srinagar,34.08,74.8,Asia/Kolkata|Guwahati,26.14,91.74,Asia/Kolkata|Beijing,39.9,116.41,Asia/Shanghai|Guangzhou,23.13,113.26,Asia/Shanghai|Shenzhen,22.54,114.06,Asia/Shanghai|Chengdu,30.57,104.07,Asia/Shanghai|Chongqing,29.56,106.55,Asia/Shanghai|Xian,34.34,108.94,Asia/Shanghai|Wuhan,30.59,114.31,Asia/Shanghai|Kunming,24.88,102.83,Asia/Shanghai|Harbin,45.8,126.53,Asia/Shanghai|Shenyang,41.8,123.43,Asia/Shanghai|Lhasa,29.65,91.12,Asia/Shanghai|Lanzhou,36.06,103.83,Asia/Shanghai|Hanoi,21.03,105.85,Asia/Bangkok|Chiang Mai,18.79,98.98,Asia/Bangkok|Osaka,34.69,135.5,Asia/Tokyo|Sapporo,43.06,141.35,Asia/Tokyo|Fukuoka,33.59,130.4,Asia/Tokyo|Naha,26.21,127.68,Asia/Tokyo|Busan,35.18,129.08,Asia/Seoul|Cebu,10.32,123.89,Asia/Manila|Davao,7.19,125.46,Asia/Manila|Bali,-8.65,115.22,Asia/Makassar|Surabaya,-7.26,112.75,Asia/Jakarta|Medan,3.6,98.67,Asia/Jakarta|Astana,51.17,71.45,Asia/Almaty|Canberra,-35.28,149.13,Australia/Sydney|Cairns,-16.92,145.77,Australia/Brisbane|Alice Springs,-23.7,133.88,Australia/Darwin|Christchurch,-43.53,172.64,Pacific/Auckland|Wellington,-41.29,174.78,Pacific/Auckland';
const CITIES=ZT.split(';').flatMap(g=>{const[k,l]=g.split(':');return l.split('|').map(s=>{const[n,a,b]=s.split(',');return{n:n.split('/').pop().replace(/_/g,' '),la:+a,lo:+b,z:k+'/'+n}})}).concat(XT.split('|').map(s=>{const[n,a,b,z]=s.split(',');return{n,la:+a,lo:+b,z}}));
const ZONES=(()=>{const known=new Set(Intl.supportedValuesOf?.('timeZone')),ok=z=>{if(known.has(z))return true;/* making a formatter to test each name is slow */try{new Intl.DateTimeFormat('en',{timeZone:z});return true}catch{return false}};return['UTC',...[...new Set(CITIES.map(c=>c.z))].filter(ok).sort()]})();
const D=Math.PI/180,mod=(a,n)=>(a%n+n)%n,num=(v,n)=>v.toLocaleString('en',{minimumFractionDigits:n,maximumFractionDigits:n});
const near=(la,lo)=>{let b,m=9;const c=Math.cos(la*D);for(const x of CITIES){if(!ZONES.includes(x.z))continue;const d=2-2*(Math.sin(la*D)*Math.sin(x.la*D)+c*Math.cos(x.la*D)*Math.cos((lo-x.lo)*D));if(d<m){m=d;b=x}}return b};
const POINTS=['north','north-northeast','northeast','east-northeast','east','east-southeast','southeast','south-southeast','south','south-southwest','southwest','west-southwest','west','west-northwest','northwest','north-northwest'];

/* ---------- coordinate formats ---------- */
/* UTM by the Krueger series on WGS84, good to under a millimetre inside a zone */
const EA=6378137,EF=1/298.257223563,EN=EF/(2-EF),EE=Math.sqrt(EF*(2-EF)),RA=EA/(1+EN)*(1+EN**2/4+EN**4/64)*.9996;
const AL=[EN/2-2*EN**2/3+5*EN**3/16,13*EN**2/48-3*EN**3/5,61*EN**3/240],BE=[EN/2-2*EN**2/3+37*EN**3/96,EN**2/48+EN**3/15,17*EN**3/480],DE=[2*EN-2*EN**2/3-2*EN**3,7*EN**2/3-8*EN**3/5,56*EN**3/15];
const BANDS='CDEFGHJKLMNPQRSTUVWX',ROWS='ABCDEFGHJKLMNPQRSTUV',COLS=['ABCDEFGH','JKLMNPQR','STUVWXYZ'];
const bandOf=la=>BANDS[Math.min(19,Math.floor((la+80)/8))];
function utm(la,lo){
  if(la<-80||la>84)return null;
  lo=mod(lo+180,360)-180;let z=Math.floor((lo+180)/6)+1;const b=bandOf(la);
  if(b==='V'&&lo>=3&&lo<12)z=32;
  if(b==='X'&&lo>=0&&lo<42)z=lo<9?31:lo<21?33:lo<33?35:37;
  return{z,b,...grid(la,lo,z)};
}
function grid(la,lo,z){
  const s=Math.sin(la*D),l=(lo-(z*6-183))*D,t=Math.sinh(Math.atanh(s)-EE*Math.atanh(EE*s)),x=Math.atan2(t,Math.cos(l)),y=Math.atanh(Math.sin(l)/Math.hypot(1,t));let e=y,n=x;
  AL.forEach((a,i)=>{const j=2*i+2;e+=a*Math.cos(j*x)*Math.sinh(j*y);n+=a*Math.sin(j*x)*Math.cosh(j*y)});
  return{e:5e5+RA*e,n:RA*n+(la<0?1e7:0)};
}
function unUtm(z,south,e,n){
  const x=(n-(south?1e7:0))/RA,y=(e-5e5)/RA;let a=x,b=y;
  BE.forEach((c,i)=>{const j=2*i+2;a-=c*Math.sin(j*x)*Math.cosh(j*y);b-=c*Math.cos(j*x)*Math.sinh(j*y)});
  const c=Math.asin(Math.sin(a)/Math.cosh(b));let f=c;DE.forEach((d,i)=>f+=d*Math.sin((2*i+2)*c));
  return[f/D,z*6-183+Math.atan2(Math.sinh(b),Math.cos(a))/D];
}
const mgrs=u=>{const p=v=>String(Math.floor(v%1e5)).padStart(5,'0');return u.z+u.b+' '+COLS[(u.z-1)%3][Math.floor(u.e/1e5)-1]+ROWS[(Math.floor(u.n/1e5)+(u.z%2?0:5))%20]+' '+p(u.e)+' '+p(u.n)};
function unMgrs(z,b,c,r,d){
  const col=COLS[(z-1)%3].indexOf(c),row=ROWS.indexOf(r);if(z<1||z>60||col<0||row<0)return null;
  const k=d.length/2,u=10**(5-k),e=(col+1)*1e5+(k?+d.slice(0,k)*u:0)+u/2,low=BANDS.indexOf(b)*8-80;
  let n=mod(row-(z%2?0:5),20)*1e5+(k?+d.slice(k)*u:0)+u/2;const base=Math.floor(grid(low,z*6-183,z).n/1e5)*1e5-1;while(n<base)n+=2e6;
  const p=unUtm(z,low<0,e,n);return p[0]<low-1||p[0]>low+(b==='X'?13:9)?null:p;
}
const OC='23456789CFGHJMPQRVWX';
function plus(la,lo){
  let y=Math.floor(Math.round((la+90)*8000*1e6)/1e6),x=Math.floor(Math.round(mod(lo+180,360)*8000*1e6)/1e6),s='';if(y>=180*8000)y=180*8000-1;
  for(let i=0;i<5;i++){s=OC[y%20]+OC[x%20]+s;y=Math.floor(y/20);x=Math.floor(x/20)}
  return s.slice(0,8)+'+'+s.slice(8);
}
function unPlus(s){
  s=s.toUpperCase().replace('+','').replace(/0+$/,'');let la=-90,lo=-180,u=20,w=20;if(s.length<2||(s.length<10&&s.length%2))return null;
  for(let i=0;i<Math.min(10,s.length);i+=2){la+=OC.indexOf(s[i])*u;lo+=OC.indexOf(s[i+1])*u;w=u;u/=20}
  let h1=w,w1=w;for(const c of s.slice(10)){h1/=5;w1/=4;const v=OC.indexOf(c);la+=Math.floor(v/4)*h1;lo+=v%4*w1}
  return la>90||lo>180?null:[Math.min(90,la+h1/2),lo+w1/2];
}
const G32='0123456789bcdefghjkmnpqrstuvwxyz';
function geohash(la,lo,n=9){let a=[-90,90],o=[-180,180],s='',ev=true;while(s.length<n){let v=0;for(let i=0;i<5;i++){const r=ev?o:a,x=ev?lo:la,m=(r[0]+r[1])/2,up=x>=m;v=v*2+ +up;r[up?0:1]=m;ev=!ev}s+=G32[v]}return s}
function unHash(s){let a=[-90,90],o=[-180,180],ev=true;for(const c of s){const v=G32.indexOf(c);for(let i=4;i>=0;i--){const r=ev?o:a;r[v>>i&1?0:1]=(r[0]+r[1])/2;ev=!ev}}return[(a[0]+a[1])/2,(o[0]+o[1])/2]}
const dmsOf=(v,a,b)=>{const t=Math.round(Math.abs(v)*36000),q=n=>String(n).padStart(2,'0');return Math.floor(t/36000)+'°'+q(Math.floor(t%36000/600))+"'"+(t%600/10).toFixed(1).padStart(4,'0')+'"'+(v<0?b:a)};
const dmOf=(v,a,b)=>{const t=Math.round(Math.abs(v)*6e5);return Math.floor(t/6e5)+'°'+(t%6e5/1e4).toFixed(4).padStart(7,'0')+"'"+(v<0?b:a)};

/* where(text) reads any supported format: {p:[lat,lon],kind} or {err} or null for empty */
function where(raw){
  let s=String(raw||'').trim(),m;if(!s)return null;
  const end=(p,kind)=>!p||p.some(v=>!Number.isFinite(v))?{err:'That does not look like a real position.'}:Math.abs(p[0])>90&&Math.abs(p[1])<=90&&Math.abs(p[0])<=180?{p:[p[1],p[0]],kind:kind+', longitude first'}:Math.abs(p[0])>90?{err:'Latitude stops at 90 degrees. Check the first number.'}:Math.abs(p[1])>180?{err:'Longitude stops at 180 degrees. Check the second number.'}:{p,kind};
  if(/^(https?:|geo:)/i.test(s)||/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(s)){
    try{s=decodeURIComponent(s)}catch{}
    const n='(-?\\d+(?:\\.\\d+)?)';
    m=s.match(new RegExp('!3d'+n+'!4d'+n))||s.match(new RegExp('[?&]mlat='+n+'.*?[?&]mlon='+n))||s.match(new RegExp('[?&](?:q|query|ll|sll|center|daddr|destination|coordinate|cp|viewpoint)=(?:loc:)?'+n+'[, +~]+'+n))||s.match(new RegExp('@'+n+','+n))||s.match(new RegExp('#map=[\\d.]+/'+n+'/'+n))||s.match(new RegExp('^geo:'+n+','+n,'i'))||s.match(new RegExp('/'+n+',\\+?'+n+'(?:[/?]|$)'));
    return m?end([+m[1],+m[2]],/^geo:/i.test(s)?'Geo link':'Map link'):{err:'There is no position in that link. Short links hide it, so open the link first and copy the full address.'};
  }
  const up=s.toUpperCase(),tight=up.replace(/\s+/g,'');
  if((m=up.match(/^([23456789CFGHJMPQRVWX]{2,8}0*\+[23456789CFGHJMPQRVWX]*)(.*)$/))){
    if(m[1].indexOf('+')!==8)return{err:'That is a short Plus Code. It needs the first four characters too, such as 9C3XGV2G+7Q.'};
    return end(unPlus(m[1]),'Plus Code');
  }
  if((m=tight.match(/^(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)$/))&&m[5].length%2===0&&m[5].length<=10){const p=unMgrs(+m[1],m[2],m[3],m[4],m[5]);return p?end(p,'MGRS'):{err:'That MGRS square does not exist. Check the letters.'}}
  if((m=up.match(/^(?:UTM\s*)?(?:ZONE\s*)?(\d{1,2})\s*(NORTH|SOUTH|[C-HJ-NP-X])[\s,]+(?:E\s*)?(\d{5,6}(?:\.\d+)?)\s*(?:M?\s*E)?[\s,]+(?:N\s*)?(\d{1,8}(?:\.\d+)?)\s*(?:M?\s*N)?$/))){
    const so=m[2]==='SOUTH'||(m[2].length===1&&m[2]<'N');
    return +m[1]<1||+m[1]>60?{err:'UTM zones run from 1 to 60.'}:end(unUtm(+m[1],so,+m[3],+m[4]),m[2]==='S'?'UTM, taking S as the band letter, which is north of the equator. Write SOUTH for the southern half':'UTM');
  }
  if((m=s.match(/^(-?\d+,\d+)\s*[;\s]\s*(-?\d+,\d+)$/)))return end([+m[1].replace(',','.'),+m[2].replace(',','.')],'Decimal degrees');
  const city=x=>x.toLowerCase().normalize('NFD').replace(/[^a-z]/g,''),c=/^[^\d]+$/.test(s)&&(CITIES.find(c=>city(c.n)===city(s))||CITIES.find(c=>city(c.n)===city(s)+'city'));
  if(c)return{p:[c.la,c.lo],kind:'City centre',city:c.n};
  const deg=up.replace(/\b(LATITUDE|LONGITUDE|LAT|LONG|LON|LNG)\b\.?\s*[:=]?/g,' ').replace(/NORTH/g,'N').replace(/SOUTH/g,'S').replace(/EAST/g,'E').replace(/WEST/g,'W').replace(/[−–]/g,'-');
  if(/^[\d\s.,;:+\-NSEW°ºD˚'′’‘"″“”()[\]]+$/.test(deg)&&/\d/.test(deg)){
    const t=deg.match(/[NSEW]|[-+]?\d+(?:\.\d+)?/g),h=t.filter(x=>/[NSEW]/.test(x)),half=[[],[]];let L=[];
    if(h.length===2){const first=/[NSEW]/.test(t[0]);let k=first?-1:0;for(const x of t){if(/[NSEW]/.test(x)){k++;if(!first&&k>2)return{err:'That mixes two formats.'}}else half[Math.min(1,k)]?.push(x)}L=h}
    else if(!h.length&&[2,4,6].includes(t.length)){half[0]=t.slice(0,t.length/2);half[1]=t.slice(t.length/2)}
    else return{err:'Two parts are needed: latitude, then longitude.'};
    if(half.some(a=>!a.length||a.length>3||a.slice(1).some(x=>+x>=60||+x<0)||a.slice(0,-1).some(x=>x.includes('.'))))return{err:'Minutes and seconds must be below 60, with a latitude and a longitude.'};
    const v=half.map((a,i)=>(Math.abs(+a[0])+(+a[1]||0)/60+(+a[2]||0)/3600)*((/[SW]/.test(L[i]||'')?-1:1)*(a[0][0]==='-'?-1:1)));
    if(L.length){const ew=x=>/[EW]/.test(x);if(ew(L[0])===ew(L[1]))return{err:'One part should be north or south and the other east or west.'};if(ew(L[0]))v.reverse()}
    const r=end(v,half[0].length===3?'Degrees, minutes, seconds':half[0].length===2?'Degrees and minutes':'Decimal degrees');
    return r;
  }
  const g=s.toLowerCase();if(/^[0-9b-hjkmnp-z]{5,12}$/.test(g)&&/\d/.test(g)&&/[a-z]/.test(g))return end(unHash(g),'Geohash');
  if(/^\p{L}[\p{L}\s.,'’-]+$/u.test(s))return{err:'That is not in the short city list. Press Enter to look it up.',look:true};
  return{err:'That format is not one this page knows. Tap an example to see what works.'};
}

async function lookUp(i,n,again){
  const q=i.value.trim();if(i.asking===q)return;const no=tpRules.check(q);if(no){n.textContent=tpRules.say(no);return}i.asking=q;n.textContent='Looking it up in OpenStreetMap';
  try{const d=await getJSON('/api/t/geo?q='+encodeURIComponent(q)),r=d.results?.[0];if(i.value.trim()!==q)return;
    if(!r){n.textContent='No place found with that name. Add the country, or paste a position.';return}
    i.value=(+r.lat).toFixed(5)+', '+(+r.lon).toFixed(5);again();n.textContent='Found '+r.label+'. '+(d.attribution||'')}
  catch{if(i.value.trim()===q)n.textContent='The place search did not answer. Paste a position instead.'}finally{i.asking=''}
}
/* Distance over the WGS84 ellipsoid (Vincenty); near-opposite points fall back to a sphere */
function geodesic(a,b){
  const f=EF,B=EA*(1-f),L=(b[1]-a[1])*D,U1=Math.atan((1-f)*Math.tan(a[0]*D)),U2=Math.atan((1-f)*Math.tan(b[0]*D)),s1=Math.sin(U1),c1=Math.cos(U1),s2=Math.sin(U2),c2=Math.cos(U2);
  let l=L,ss,cs,sg,ca,c2m,i=0,p;
  do{const sl=Math.sin(l),cl=Math.cos(l);ss=Math.hypot(c2*sl,c1*s2-s1*c2*cl);if(ss<1e-14)break;cs=s1*s2+c1*c2*cl;sg=Math.atan2(ss,cs);const sa=c1*c2*sl/ss;ca=1-sa*sa;c2m=ca?cs-2*s1*s2/ca:0;const C=f/16*ca*(4+f*(4-3*ca));p=l;l=L+(1-C)*f*sa*(sg+C*ss*(c2m+C*cs*(2*c2m*c2m-1)))}while(Math.abs(l-p)>1e-12&&++i<200);
  if(ss<1e-14&&Math.abs(mod(b[1]-a[1]+180,360)-180)<1e-9&&Math.abs(a[0]-b[0])<1e-9)return{m:0};
  if(ss<1e-14||i>=200||!Number.isFinite(sg)){const w=c1*c2*Math.cos(L)+s1*s2;return{m:Math.acos(Math.max(-1,Math.min(1,w)))*6371008.8,rough:true,...turn(a,b)}}
  const u=ca*(EA*EA-B*B)/(B*B),A=1+u/16384*(4096+u*(u*(320-175*u)-768)),Q=u/1024*(256+u*(u*(74-47*u)-128)),ds=Q*ss*(c2m+Q/4*(cs*(2*c2m*c2m-1)-Q/6*c2m*(4*ss*ss-3)*(4*c2m*c2m-3)));
  return{m:B*A*(sg-ds),go:mod(Math.atan2(c2*Math.sin(l),c1*s2-s1*c2*Math.cos(l))/D,360),back:mod(Math.atan2(c1*Math.sin(l),c1*s2*Math.cos(l)-s1*c2)/D+180,360)};
}
const turn=(a,b)=>{const t=(p,q)=>{const l=(q[1]-p[1])*D;return mod(Math.atan2(Math.sin(l)*Math.cos(q[0]*D),Math.cos(p[0]*D)*Math.sin(q[0]*D)-Math.sin(p[0]*D)*Math.cos(q[0]*D)*Math.cos(l))/D,360)};return{go:t(a,b),back:t(b,a)}};
const along=(a,b,n)=>{const v=p=>[Math.cos(p[0]*D)*Math.cos(p[1]*D),Math.cos(p[0]*D)*Math.sin(p[1]*D),Math.sin(p[0]*D)],A=v(a),B=v(b),w=Math.acos(Math.max(-1,Math.min(1,A[0]*B[0]+A[1]*B[1]+A[2]*B[2]))),s=Math.sin(w)||1e-12;return Array.from({length:n+1},(_,i)=>{const t=i/n,x=w<1e-9?1-t:Math.sin((1-t)*w)/s,y=w<1e-9?t:Math.sin(t*w)/s,q=A.map((c,j)=>c*x+B[j]*y);return[Math.atan2(q[2],Math.hypot(q[0],q[1]))/D,Math.atan2(q[1],q[0])/D]})};

/* ---------- clocks and sun ---------- */
const fmts={},fmt=z=>fmts[z]??=new Intl.DateTimeFormat('en-GB',{timeZone:z,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const wall=(t,z)=>{const o={};for(const p of fmt(z).formatToParts(t))o[p.type]=p.value;return o};
const offset=(t,z)=>{const o=wall(t,z);return Date.UTC(+o.year,o.month-1,+o.day,+o.hour,+o.minute,+o.second)-Math.floor(t/1000)*1000};
const toUTC=(day,mins,z)=>{const g=Date.parse(day+'T00:00:00Z')+mins*6e4;let t=g-offset(g,z);const o=offset(t,z);if(g-o!==t)t=g-o;return t};
const dayOf=(t,z)=>{const o=wall(t,z);return o.year+'-'+o.month+'-'+o.day},hm=(t,z)=>{const o=wall(t,z);return o.hour+':'+o.minute};
const nextDay=(d,n=1)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
/* what you see: the true height plus the bending of light by the air */
const seen=(la,lo,t)=>{const s=sunAt(la,lo,t);return{az:s.az,geo:s.alt,alt:s.alt>-2?s.alt+1.02/Math.tan((s.alt+10.3/(s.alt+5.11))*D)/60:s.alt}};
const UP=-.8333;   // the top edge of the sun touches a flat horizon, air included
function sunDay(la,lo,day,z){
  const a=toUTC(day,0,z),b=toUTC(nextDay(day),0,z),n=Math.round((b-a)/6e4),g=t=>sunAt(la,lo,t).alt,cross=(p,q)=>{const s=g(p)>UP;for(let i=0;i<14;i++){const m=(p+q)/2;g(m)>UP===s?p=m:q=m}return(p+q)/2};
  let top=-99,noon=a,up=0,rise=null,set=null,was=g(a);
  for(let i=1;i<=n;i++){const t=a+i*6e4,v=g(t);if(v>UP)up++;if(v>UP&&was<=UP)rise??=cross(t-6e4,t);if(v<=UP&&was>UP)set=cross(t-6e4,t);if(v>top){top=v;noon=t}was=v}
  let p=noon-12e4,q=noon+12e4;for(let i=0;i<30;i++){const m=p+(q-p)/3,w=q-(q-p)/3;g(m)<g(w)?p=m:q=w}
  return{a,b,n,rise,set,noon:(p+q)/2,top:seen(la,lo,(p+q)/2).alt,up};
}

/* ---------- dot drawing ---------- */
/* Dots are gathered by brightness, then each brightness is filled once. */
function dots(cv,ht){
  const x=cv.getContext('2d'),r=mode==='performance'?1:Math.min(2,devicePixelRatio),W=cv.clientWidth,H=ht||cv.clientHeight;
  if(!W||!H)return null;if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){cv.width=Math.round(W*r);cv.height=Math.round(H*r)}
  x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,H);let B=new Map();
  return{x,W,H,dot(a,b,s,g){g=Math.max(0,Math.min(255,Math.round(g/8)*8));let p=B.get(g);if(!p)B.set(g,p=new Path2D());p.moveTo(a+s,b);p.arc(a,b,s,0,6.2832)},
    flush(){for(const[g,p]of B){x.fillStyle='rgb('+g+','+g+','+g+')';x.fill(p)}B=new Map()},
    text(s,a,b,o={}){x.font=(o.w||500)+' '+(o.s||14)+'px Geist,system-ui,sans-serif';x.textAlign=o.a||'center';x.textBaseline=o.b||'middle';if(o.bg){const w=x.measureText(s).width+12;x.fillStyle='#060607';x.fillRect(o.a==='left'?a-6:o.a==='right'?a-w+6:a-w/2,b-11,w,22)}x.fillStyle=o.c||'#a3a3aa';x.fillText(s,a,b)}};
}
/* draws when asked; in cinematic it keeps moving while the page is open and the canvas is on screen */
function drawer(id,cv,paint){
  let q=false,vis=true;
  const tick=t=>{q=false;if(cur!==id||!cv.isConnected)return;const more=paint(t);if((more||(mode==='cinematic'&&vis))&&!calm()&&!document.hidden)ask()};
  const ask=()=>{if(!q){q=true;requestAnimationFrame(tick)}};
  new ResizeObserver(ask).observe(cv);new IntersectionObserver(l=>{vis=l[0].isIntersecting;if(vis)ask()}).observe(cv);
  addEventListener('tp-mode',ask);document.addEventListener('visibilitychange',ask);document.fonts?.ready.then(ask);return ask;
}
const field=(s,c,note)=>h('label',{className:'g-f'},h('span',{textContent:s}),c,note||null);
const seg=(label,l,val,on)=>{const box=h('div',{className:'g-seg'});box.setAttribute('role','radiogroup');box.ariaLabel=label;const set=v=>{for(const b of box.children){const t=b.dataset.v===String(v);b.classList.toggle('on',t);b.setAttribute('aria-checked',t);b.tabIndex=t?0:-1}};
  box.onkeydown=e=>{const d={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!d)return;e.preventDefault();const l=[...box.children],b=l[(l.indexOf(document.activeElement)+d+l.length)%l.length];b.click();(b.isConnected?b:document.querySelector(`[role=radiogroup][aria-label="${label}"] [aria-checked=true]`))?.focus()};
  for(const[v,s]of l){const b=btn(s,()=>{set(v);on(v)});b.dataset.v=v;b.setAttribute('role','radio');box.append(b)}set(val);box.set=set;return box};
const locate=f=>btn('Use my position',()=>{if(!navigator.geolocation)return toast('This browser cannot share its position');toast('Asking your device');navigator.geolocation.getCurrentPosition(p=>f(p.coords.latitude.toFixed(5)+', '+p.coords.longitude.toFixed(5)),()=>toast('Your device did not share a position'),{timeout:15000,maximumAge:6e4})});
const camsAt=p=>tpMap.at(p[1],p[0]);

/* ---------- sun page ---------- */
{
  const inn=V.sun.el.firstChild,EX=[['London',51.5007,-.1246,'Europe/London'],['New York',40.7484,-73.9857,'America/New_York'],['Cairo',29.9792,31.1342,'Africa/Cairo'],['Tokyo',35.6586,139.7454,'Asia/Tokyo'],['Sydney',-33.8568,151.2153,'Australia/Sydney'],['Tromso',69.6492,18.9553,'Europe/Oslo']];
  let P=[EX[0][1],EX[0][2]],Z=EX[0][3],day=dayOf(Date.now(),Z),T=Math.floor(Date.now()/6e4)*6e4,S,path=[],shownT=T,playing=0,tolr=.1,tall=1.7;
  const place=h('input',{type:'text',value:'51.5007, -0.1246',placeholder:'Position or city',autocomplete:'off',autocapitalize:'off',spellcheck:false,enterKeyHint:'done'}),pNote=h('small',{ariaLive:'polite'}),zNote=h('small');
  const date=h('input',{type:'date',min:'1900-01-01',max:'2100-12-31'}),time=h('input',{type:'time'}),zone=h('select',{},ZONES.map(z=>h('option',{value:z,textContent:z.replace(/_/g,' ')})));
  const chips=h('div',{className:'g-chips'},h('span',{textContent:'Try'}),EX.map(e=>{const b=btn(e[0],()=>{place.value=e[1]+', '+e[2];setPlace([e[1],e[2]],e[3],'')},'chip');b.dataset.p=e[1];return b}),locate(v=>{place.value=v;readPlace()}));
  const cv=h('canvas'),clock=h('b',{className:'g-clock'}),utcs=h('span',{className:'dim'}),line=h('p',{className:'g-line'}),line2=h('p',{className:'dim'}),facts=h('div',{className:'g-facts'}),strip=h('canvas'),range=h('input',{type:'range',min:0,step:1,ariaLabel:'Time of day'}),stripBox=h('div',{className:'g-strip'},strip,range);
  const jump=(s,f)=>btn(s,()=>{stop();const t=f();if(t)setT(t)});
  const jr=jump('Sunrise',()=>S.rise),js=jump('Sunset',()=>S.set),play=btn('Play the day',()=>playing?stop():start(),'g-play');
  const object=h('input',{type:'number',min:0,step:'any',value:'1.7',inputMode:'decimal'});
  cv.setAttribute('role','img');strip.ariaHidden='true';

  /* reverse */
  const rh=h('input',{type:'number',min:0,step:'any',inputMode:'decimal',placeholder:'1'}),rl=h('input',{type:'number',min:0,step:'any',inputMode:'decimal',placeholder:'1.5'}),rd=h('input',{type:'text',placeholder:'NE or 45. Empty if unknown',autocomplete:'off',autocapitalize:'characters',spellcheck:false}),rOut=h('div',{ariaLive:'polite'}),year=h('canvas'),yearBox=h('div',{className:'g-year'},h('h3',{textContent:'Every day of the year'}),year,h('div',{className:'g-key'},h('span',{},h('i',{className:'a'}),'Fits'),h('span',{},h('i',{className:'b'}),'Daylight, does not fit'),h('span',{},h('i',{className:'c'}),'Night')),h('p',{className:'dim',textContent:'Left to right is January to December, top to bottom is midnight to midnight. Tap a dot to see that moment on the dial.'}));
  const back=h('section',{className:'g-back'},h('h2',{textContent:'When could this photo have been taken?'}),h('p',{className:'dim',textContent:'Measure something upright and its shadow on flat ground. Any unit works, even pixels, if you use the same one for both and the camera is not looking down at an angle.'}),
    h('div',{className:'g-grid4'},field('Object height',rh),field('Shadow length',rl),field('Shadow points toward',rd),h('div',{className:'g-f'},h('span',{textContent:'How exact is your measuring?'}),seg('Precision',[[.2,'Rough'],[.1,'Normal'],[.05,'Careful']],.1,v=>{tolr=v;reverse()}))),
    h('div',{className:'row'},btn('Find the times that fit',()=>{reverse(true)},'pri'),btn('Fill in from the dial',()=>{const s=seen(...P,T);if(s.alt<1)return toast('Move the dial to daytime first');rh.value='1';rl.value=(1/Math.tan(s.alt*D)).toFixed(2);rd.value=String(Math.round(mod(s.az+180,360)));reverse()})),rOut,yearBox);
  yearBox.hidden=true;

  inn.append(h('div',{className:'g-ctl'},field('Place',place,pNote),field('Date',date),field('Time',time),field('Clock',zone,zNote)),chips,
    h('div',{className:'g-sun'},h('div',{className:'g-dial'},cv,h('p',{className:'dim',textContent:'Seen from above, north up. The middle is the object, the white trail is its shadow, the outer ring is the horizon. Drag the sun.'})),
      h('div',{className:'g-say'},clock,utcs,line,line2,facts,field('Object height, in any unit',object))),
    stripBox,h('div',{className:'row g-jumps'},jr,jump('Midday',()=>S.noon),js,jump('Now',()=>{day=dayOf(Date.now(),Z);T=Date.now();fresh();return T}),play),
    h('div',{className:'row'},btn('Open the camera map here',()=>camsAt(P)),btn('See these coordinates',()=>V.coord.open(P[0]+', '+P[1]))),back);

  /* only the newest place, date or clock matters, so everything is worked out again from them */
  function fresh(){
    S=sunDay(...P,day,Z);path=[];for(let i=0;i<=S.n;i+=10){const s=seen(...P,S.a+i*6e4);path.push({i,t:S.a+i*6e4,az:s.az,alt:s.alt,up:s.geo>UP})}
    range.max=S.n-1;date.value=day;zone.value=Z;T=Math.max(S.a,Math.min(S.b-6e4,T));jr.disabled=!S.rise;js.disabled=!S.set;
    for(const b of chips.querySelectorAll('.chip'))b.classList.toggle('on',+b.dataset.p===P[0]);
    say1();reverse();
  }
  function setT(t){T=Math.max(S.a,Math.min(S.b-6e4,Math.round(t/6e4)*6e4));say1()}
  function setPlace(p,z,note){stop();const w=hm(T,Z).split(':');P=p;Z=ZONES.includes(z)?z:'UTC';T=toUTC(day,w[0]*60+ +w[1],Z);pNote.textContent=note;place.removeAttribute('aria-invalid');zNote.textContent='Guessed from the place. Change it if it looks wrong.';fresh()}
  function readPlace(){const r=where(place.value);if(!r)return;if(r.look)return lookUp(place,pNote,readPlace);if(r.err){pNote.textContent=r.err;place.setAttribute('aria-invalid','true');return}if(r.p[0]===P[0]&&r.p[1]===P[1]){pNote.textContent='';place.removeAttribute('aria-invalid');return}setPlace(r.p,near(...r.p)?.z,r.city?'Using the centre of '+r.city:'Read as: '+r.kind.toLowerCase())}
  place.onchange=readPlace;place.onkeydown=e=>{if(e.key==='Enter')readPlace()};
  date.onchange=()=>{if(!date.value||!date.validity.valid)return;stop();const w=hm(T,Z).split(':');day=date.value;T=toUTC(day,w[0]*60+ +w[1],Z);fresh()};
  time.oninput=()=>{if(!time.value)return;stop();const w=time.value.split(':');setT(toUTC(day,w[0]*60+ +w[1],Z))};
  zone.onchange=()=>{stop();const w=hm(T,Z).split(':');Z=zone.value;T=toUTC(day,w[0]*60+ +w[1],Z);zNote.textContent='';fresh()};
  range.oninput=()=>{stop();setT(S.a+range.value*6e4)};object.oninput=()=>{tall=+object.value;say1()};

  const near5=t=>hm(Math.round(t/6e4)*6e4,Z);
  let say1=function(){
    const s=seen(...P,T),b=mod(s.az+180,360),up=s.geo>UP,k=1/Math.tan(s.alt*D),long=up&&s.alt<1;
    clock.textContent=hm(T,Z);utcs.textContent=new Date(day+'T12:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'})+(Z==='UTC'?', UTC':', '+new Date(T).toISOString().slice(11,16)+' UTC');
    if(document.activeElement!==time)time.value=hm(T,Z);range.value=Math.round((T-S.a)/6e4);
    line.textContent=!up?'The sun is down. No sun shadows at this time.':long?'The sun is on the horizon. Shadows stretch '+dir(b)+' too far to measure.':'Shadows point '+dir(b)+' and are '+num(k,2)+' times as long as the object is tall.';
    line2.textContent=(S.rise||S.set?[S.rise&&'Sunrise '+near5(S.rise),'highest at '+near5(S.noon)+' ('+S.top.toFixed(1)+'°)',S.set&&'sunset '+near5(S.set)].filter(Boolean).join(', '):S.up?'The sun stays up all day here. Highest at '+near5(S.noon)+' ('+S.top.toFixed(1)+'°)':'The sun does not rise here on this date')+'.';
    facts.replaceChildren(kit.stats([[s.alt.toFixed(1)+'°',up?'Sun above the horizon':'Sun below the horizon'],[Math.round(s.az)%360+'°','Sun is in the '+dir(s.az)],[up?Math.round(b)%360+'°':'None',up?'Shadow points '+dir(b):'Shadow direction'],[!up?'None':long?'Very long':tall>0?num(k*tall,2):'Add height',up&&!long&&tall>0?'Shadow of something '+tall+' tall':'Shadow length']]));
    range.setAttribute('aria-valuetext',hm(T,Z)+'. '+line.textContent);cv.ariaLabel='Sky dial at '+hm(T,Z)+'. '+line.textContent;askDial();askStrip();
  }

  /* dial: distance from the rim is height above the horizon, angle is compass direction */
  let geo={R:1,c:1};
  const at=(az,alt)=>{const r=geo.R*(90-alt)/90;return[geo.c+Math.sin(az*D)*r,geo.c-Math.cos(az*D)*r]};
  const askDial=drawer('sun',cv,t=>{
    const g=dots(cv);if(!g)return;const move=T-shownT;let more=false;
    if(calm()||drag||playing||Math.abs(move)<3e4)shownT=T;else{shownT+=move*.2;more=true}
    const c=g.W/2,R=c-30,u=Math.max(6.4,R/27);geo={R,c};const s=seen(...P,shownT),up=s.geo>UP,[sx,sy]=at(s.az,Math.max(up?0:-6,s.alt)),n=Math.ceil(R/u),cin=mode==='cinematic'&&!calm(),lift=up?1:0;
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){const X=c+i*u,Y=c+j*u,r=Math.hypot(X-c,Y-c);if(r>R-u*.6)continue;const d=Math.hypot(X-sx,Y-sy)/R,k=lift*Math.exp(-d*d*4.5),w=cin&&up?Math.max(0,Math.sin(d*17-t/420))*Math.max(0,1-d*1.1):0;g.dot(X,Y,u*(.1+k*.2+w*.07),36+k*120+w*50)}
    for(let a=0;a<360;a+=5){const q=a*D,big=a%45===0;g.dot(c+Math.sin(q)*R,c-Math.cos(q)*R,big?2.4:1.3,big?243:130)}
    g.flush();
    [['N',0],['E',90],['S',180],['W',270]].forEach(([l,a])=>g.text(l,c+Math.sin(a*D)*(R+16),c-Math.cos(a*D)*(R+16),{s:16,w:600,c:'#f3f3f0'}));
    for(const p of path){if(p.alt<0)continue;const[a,b]=at(p.az,p.alt);g.dot(a,b,p.i%60===0?u*.3:u*.17,p.t<=shownT?243:170)}
    if(up&&s.alt>0){const b=(s.az+180)*D,k=1/Math.tan(Math.max(.4,s.alt)*D),L=Math.min(R-u*.4,k*R*.24),st=u*.95;for(let r=u*1.5;r<=L;r+=st){const q=1-r/L*.45;g.dot(c+Math.sin(b)*r,c-Math.cos(b)*r,u*.46*q,255);}}
    g.flush();
    const x=g.x;x.fillStyle='#060607';x.beginPath();x.arc(c,c,u*1.15,0,7);x.fill();x.strokeStyle='#f3f3f0';x.lineWidth=2;x.stroke();x.fillStyle='#f3f3f0';x.beginPath();x.arc(c,c,u*.45,0,7);x.fill();
    for(const p of path)if(p.alt>4&&p.i%180===0&&Math.hypot(at(p.az,p.alt)[0]-sx,at(p.az,p.alt)[1]-sy)>34){const[a,b]=at(p.az,p.alt),d=Math.hypot(a-c,b-c)||1,o=d<50?-1:1;g.text(hm(p.t,Z),a+(a-c)/d*21*o,b+(b-c)/d*17*o,{s:13,c:'#d5d5d8',bg:1})}
    x.fillStyle='#060607';x.beginPath();x.arc(sx,sy,u*2.5,0,7);x.fill();
    if(up){x.fillStyle='#fff';x.beginPath();x.arc(sx,sy,u*1.45,0,7);x.fill();for(let i=0;i<12;i++){const q=i*30*D+(cin?t/2600:0);g.dot(sx+Math.sin(q)*u*2.15,sy-Math.cos(q)*u*2.15,u*.2,255)}g.flush()}
    else{x.strokeStyle='#a3a3aa';x.lineWidth=2;x.beginPath();x.arc(sx,sy,u*1.1,0,7);x.stroke()}
    return more;
  });
  let drag=false;
  const spot=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  const isNear=e=>{const[a,b]=spot(e),s=seen(...P,T),q=at(s.az,Math.max(-6,s.alt));return Math.hypot(a-q[0],b-q[1])<36};
  const follow=e=>{const[a,b]=spot(e);let m=1e9,k;for(const p of path){if(p.t>=S.b||(!p.up&&S.up))continue;const q=at(p.az,Math.max(-6,p.alt)),d=Math.hypot(a-q[0],b-q[1]);if(d<m){m=d;k=p}}if(!k)return;
    let f=k.t,z=1e9;for(let i=-9;i<=9;i++){const t=k.t+i*6e4;if(t<S.a||t>=S.b)continue;const s=seen(...P,t),q=at(s.az,Math.max(-6,s.alt)),d=Math.hypot(a-q[0],b-q[1]);if(d<z){z=d;f=t}}setT(f)};
  /* the page still scrolls when a finger starts anywhere but on the sun */
  cv.addEventListener('touchstart',e=>{if(e.touches.length===1&&isNear(e.touches[0]))e.preventDefault()},{passive:false});
  cv.onpointerdown=e=>{if(!isNear(e))return;stop();drag=true;try{cv.setPointerCapture(e.pointerId)}catch{}};
  cv.onpointermove=e=>{if(drag)follow(e);else cv.style.cursor=isNear(e)?'grab':''};
  cv.onpointerup=cv.onpointercancel=()=>{drag=false};
  cv.onclick=e=>{if(!isNear(e)){stop();follow(e)}};

  /* day strip: one column of dots for each quarter hour or so, as tall as the sun is high */
  const askStrip=drawer('sun',strip,()=>{
    const g=dots(strip);if(!g)return;const pad=14,w=g.W-pad*2,cols=Math.min(96,Math.floor(w/8)),cw=w/cols,base=g.H-34,rows=Math.floor((base-12)/8),top=Math.max(20,Math.ceil(S.top/10)*10),now=(shownT-S.a)/(S.b-S.a);
    for(let i=0;i<cols;i++){const f=(i+.5)/cols,X=pad+f*w,s=seen(...P,S.a+f*(S.b-S.a)),k=s.alt>0?Math.max(1,Math.round(s.alt/top*rows)):0,on=i===Math.min(cols-1,Math.floor(now*cols));
      for(let j=0;j<rows;j++){const lit=j<k;if(!lit&&!on&&j%3)continue;g.dot(X,base-j*8,lit?on?3.4:2.5:on?1.5:1,lit?on?255:s.az&&f<now?190:118:on?200:46)}g.dot(X,base+9,1,s.alt>0?200:60)}
    g.flush();for(let i=0;i<=4;i++){const t=S.a+(S.b-S.a)*i/4;g.text(i===4?'24:00':hm(t,Z),pad+w*i/4,g.H-9,{s:13,a:i===0?'left':i===4?'right':'center'})}
    const X=pad+now*w;g.x.fillStyle='#f3f3f0';g.x.fillRect(X-1,2,2,base+6);g.x.beginPath();g.x.arc(X,base+9,9,0,7);g.x.fill();return shownT!==T;
  });

  function start(){if(calm())return;playing=1;play.textContent='Stop';let t=S.rise&&S.set&&S.set>S.rise&&(T<S.rise||T>=S.set-6e5)?S.rise:T,l=0;const end=S.rise&&S.set>S.rise?S.set:S.b-6e4,me=playing=Math.random();const step=q=>{if(playing!==me||cur!=='sun')return;if(l)t+=(q-l)*(end-S.a)/9000;l=q;setT(Math.min(end,t));if(t>=end)return stop();requestAnimationFrame(step)};requestAnimationFrame(step);if(cv.getBoundingClientRect().bottom<80)cv.scrollIntoView({behavior:'smooth',block:'center'})}
  function stop(){playing=0;play.textContent='Play the day'}
  const syncPlay=()=>play.hidden=calm();addEventListener('tp-mode',()=>{if(calm())stop();syncPlay()});syncPlay();

  /* which times fit a measured shadow */
  const heading=s=>{s=s.trim().toLowerCase().replace(/[°\s-]/g,'');if(!s)return null;if(/^\d+(\.\d+)?$/.test(s)&&+s<=360)return +s%360;const i=['n','nne','ne','ene','e','ese','se','sse','s','ssw','sw','wsw','w','wnw','nw','nnw'].indexOf(s),j=POINTS.findIndex(p=>p.replace('-','')===s);return i>=0?i*22.5:j>=0?j*22.5:NaN};
  let Q=null,cells=null;
  const fits=(t,q)=>{const s=seen(...P,t);if(s.alt<=.5)return s.geo>UP?1:0;if(s.alt<q.lo||s.alt>q.hi)return 1;return q.dir==null||Math.abs(mod(s.az+180-q.dir+180,360)-180)<=q.da?2:1};
  function reverse(loud){
    const a=+rh.value,b=+rl.value,d=heading(rd.value);
    if(!(a>0)||!(b>0)||Number.isNaN(d)){Q=null;yearBox.hidden=true;rOut.replaceChildren(...(Number.isNaN(d)?[kit.note('Write the direction as N, NE, SSW and so on, or as degrees from 0 to 360, where 90 is east.','bad')]:loud?[kit.note('Add both the object height and the shadow length.','bad')]:[]));return}
    const q=Q={lo:Math.atan(a/(b*(1+tolr)))/D,hi:Math.atan(a/(b*(1-tolr)))/D,dir:d,da:tolr===.2?20:tolr===.1?10:5,mid:Math.atan(a/b)/D};
    const run=[];let r=null,lenOnly=false;for(let t=S.a;t<S.b;t+=6e4){const f=fits(t,q);if(f===2){if(!r)run.push(r=[t,t]);r[1]=t}else r=null;if(f&&q.dir!=null&&!lenOnly)lenOnly=fits(t,{...q,dir:null})===2}
    const nice=new Date(day+'T12:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long'}),want='A shadow '+num(b/a,2)+' times the height means the sun was about '+q.mid.toFixed(0)+'° up.';
    yearBox.hidden=false;scanYear(q);const days=cells.hit.filter(Boolean).length;
    rOut.replaceChildren(h('p',{className:'g-line',textContent:run.length?'On '+nice+' it fits '+(run.length===1?'once':run.length===2?'twice':run.length+' times')+'.':'No time on '+nice+' fits.'}),h('p',{className:'dim',textContent:run.length?want:want+(S.top<q.lo?S.top>0?' On that day it only reached '+S.top.toFixed(0)+'°, so shadows never got shorter than '+num(1/Math.tan(S.top*D),1)+' times the height.':' It never rose that day.':lenOnly?' The length fits at some point that day, but the direction does not.':'')}),
      ...run.map(([p,e])=>{const m=(p+e)/2,s=seen(...P,m);return h('div',{className:'item'},h('strong',{textContent:p===e?hm(p,Z):hm(p,Z)+' to '+hm(e,Z)}),h('span',{className:'dim',textContent:'Sun in the '+dir(s.az)}),btn('Show',()=>{stop();setT(m);cv.scrollIntoView({behavior:calm()?'auto':'smooth',block:'center'})}))}),
      h('p',{className:'dim',textContent:days?'It fits on about '+Math.round(days/cells.n*100)+'% of days in '+day.slice(0,4)+' at this place'+(q.dir==null?'. Adding the direction will narrow it down.':'.'):'It does not fit on any day of '+day.slice(0,4)+' at this place, so the place, the direction or the measuring is off.'}));
    askYear();
  }
  let cellKey='';
  function scanYear(q){
    const key=[P,Z,day.slice(0,4),q.lo,q.hi,q.dir].join();if(key===cellKey)return;cellKey=key;
    const n=73,rows=48,v=new Uint8Array(n*rows),hit=[];for(let i=0;i<n;i++){const d=nextDay(day.slice(0,4)+'-01-01',i*5+2),a=toUTC(d,0,Z);for(let j=0;j<rows;j++)for(let k=0;k<5;k++){const f=fits(a+(j*30+k*6+3)*6e4,q);if(f>v[i*rows+j])v[i*rows+j]=f}hit.push(v.subarray(i*rows,i*rows+rows).includes(2))}
    cells={n,rows,v,hit};
  }
  const MON='Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec'.split(',');let yg=null;
  const askYear=drawer('sun',year,()=>{
    if(!Q||!cells||yearBox.hidden)return;const g=dots(year);if(!g)return;const L=48,T0=6,w=(g.W-L-10)/cells.n,hh=(g.H-T0-26)/cells.rows,r=Math.min(w,hh)/2;yg={L,T0,w,hh};
    for(let i=0;i<cells.n;i++)for(let j=0;j<cells.rows;j++){const f=cells.v[i*cells.rows+j];g.dot(L+(i+.5)*w,T0+(j+.5)*hh,r*(f===2?.94:f?.5:.3),f===2?255:f?112:44)}
    g.flush();[0,6,12,18,24].forEach(k=>g.text(String(k).padStart(2,'0')+':00',L-6,T0+(g.H-T0-26)*k/24+(k===0?6:k===24?-6:0),{s:13,a:'right'}));
    const st=g.W<560?2:1;for(let m=0;m<12;m+=st)g.text(MON[m],L+(m+.5)/12*(g.W-L-10),g.H-10,{s:13});
    const doy=(Date.parse(day)-Date.parse(day.slice(0,4)+'-01-01'))/864e5,X=L+(doy/5+.5-.4)*w,Y=T0+(T-S.a)/6e4/30*hh;g.x.strokeStyle='#060607';g.x.lineWidth=5;g.x.beginPath();g.x.arc(X,Y,8,0,7);g.x.stroke();g.x.strokeStyle='#fff';g.x.lineWidth=2;g.x.stroke();
  });
  year.setAttribute('role','img');year.ariaLabel='Dot chart of every day of the year and hour of the day, showing when the shadow fits';
  year.onclick=e=>{if(!yg)return;const r=year.getBoundingClientRect(),i=Math.max(0,Math.min(cells.n-1,Math.floor((e.clientX-r.left-yg.L)/yg.w))),j=Math.max(0,Math.min(cells.rows-1,(e.clientY-r.top-yg.T0)/yg.hh));stop();day=nextDay(day.slice(0,4)+'-01-01',i*5+2);T=toUTC(day,Math.round(j*30),Z);fresh();toast(hm(T,Z)+' on '+new Date(day+'T12:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long'})+' is on the dial')};
  const say0=say1;say1=function(){say0();if(Q)askYear()};

  V.sun.show=()=>{askDial();askStrip();askYear()};V.sun.hide=stop;
  /* other pages: V.sun.open(lat, lon, optional time in ms) */
  V.sun.open=(la,lo,t)=>{place.value=(+la).toFixed(5)+', '+(+lo).toFixed(5);const z=near(la,lo)?.z;if(t){day=dayOf(t,ZONES.includes(z)?z:'UTC');setPlace([+la,+lo],z,'');T=t;fresh()}else setPlace([+la,+lo],z,'');go('sun')};
  fresh();
}

/* ---------- coordinates page ---------- */
{
  const inn=V.coord.el.firstChild,EX=[['Big Ben, decimal','51.50073, -0.12463'],['Eiffel Tower, degrees','48°51\'29.6"N 2°17\'40.2"E'],['Tokyo Tower, Plus Code',plus(35.65858,139.74543)],['Statue of Liberty, MGRS',mgrs(utm(40.68925,-74.0445))],['Sydney Opera House, UTM','56 south 334891 6252086']];
  let A=null,B=null,which=0,world=null,asked=false;
  const inp=s=>h('input',{type:'text',placeholder:s,autocomplete:'off',autocapitalize:'off',spellcheck:false,enterKeyHint:'done'}),ia=inp('Paste any format, a map link or a city'),ib2=inp('Add one to measure between them'),na=h('small',{ariaLive:'polite'}),nb=h('small',{ariaLive:'polite'}),map=h('canvas'),mBox=h('div',{className:'g-map'},map),dist=h('div',{ariaLive:'polite'}),out=h('div');
  map.setAttribute('role','img');map.ariaLabel='Dot map of the world';
  const eg=h('div',{className:'g-chips'},h('span',{textContent:'Try'}),EX.map(([s,v])=>btn(s,()=>{ia.value=v;ib2.value='';take()},'chip')),btn('London to New York',()=>{ia.value='51.50073, -0.12463';ib2.value='40.74844, -73.98566';take()},'chip'));
  inn.append(h('div',{className:'g-two'},field('Position A',ia,na),field('Position B, optional',ib2,nb)),h('div',{className:'row'},locate(v=>{ia.value=v;take()}),btn('Swap A and B',()=>{[ia.value,ib2.value]=[ib2.value,ia.value];take()}),btn('Clear',()=>{ia.value=ib2.value='';take();ia.focus()})),eg,mBox,dist,out);
  let wait;for(const i of[ia,ib2]){i.oninput=()=>{clearTimeout(wait);wait=setTimeout(()=>take(true),350)};i.onkeydown=e=>{if(e.key==='Enter'){clearTimeout(wait);take();i.blur()}};i.onchange=()=>{clearTimeout(wait);take()}}
  function take(typing){
    const get=(i,n)=>{const r=where(i.value),bad=r?.err;n.textContent=bad?typing&&document.activeElement===i&&i.value.length<8?'':bad:r?r.city?'Centre of '+r.city+', to within a few kilometres':'Read as '+r.kind:'';bad?i.setAttribute('aria-invalid','true'):i.removeAttribute('aria-invalid');return r?.p||null};
    A=get(ia,na);B=get(ib2,nb);if(which&&!B)which=0;if(!A&&B)which=1;draw();if(!typing)for(const[i,n]of[[ia,na],[ib2,nb]])if(where(i.value)?.look)lookUp(i,n,take);
  }
  const cp=(v,what)=>{const b=btn('Copy',()=>navigator.clipboard.writeText(v).then(()=>{b.textContent='Copied';toast(what+' copied');setTimeout(()=>b.textContent='Copy',1500)},()=>toast('Select the text to copy it')));b.ariaLabel='Copy '+what;return b};
  function formats(p){
    const[la,lo]=p,u=utm(la,lo);
    return[['Decimal degrees',la.toFixed(6)+', '+lo.toFixed(6),'Works in every map app'],['Degrees, minutes, seconds',dmsOf(la,'N','S')+' '+dmsOf(lo,'E','W'),'Common on signs and in reports'],['Degrees and minutes',dmOf(la,'N','S')+' '+dmOf(lo,'E','W'),'Common at sea and in the air'],['Plus Code',plus(la,lo),'A box about 14 m wide, works in Google Maps'],['UTM',u?u.z+u.b+' '+Math.round(u.e)+' '+Math.round(u.n):null,'Metres east and north, zone '+(u?u.z+(la<0?' south':' north'):'')],['MGRS',u?mgrs(u):null,'Military and rescue grid, to 1 m'],['Geohash',geohash(la,lo),'Used in databases, to about 5 m'],['Geo link','geo:'+la.toFixed(6)+','+lo.toFixed(6),'Opens the map app on many phones']];
  }
  const far=m=>m<1000?num(m,1)+' m':num(m/1000,m<1e5?2:1)+' km';
  function draw(){
    askMap();const p=which?B:A;map.ariaLabel=A&&B?'Dot map with both positions and the shortest route':p?'Dot map with the position marked':'Dot map of the world';
    if(A&&B){const g=geodesic(A,B);dist.replaceChildren(h('div',{className:'g-dist'},h('div',{},h('b',{className:'g-clock',textContent:far(g.m)}),h('p',{className:'g-line',textContent:g.m?'Head '+POINTS[Math.round(g.go/22.5)%16]+' from A to reach B.':'A and B are the same place.'})),kit.stats([[num(g.m/1609.344,g.m<1.6e5?2:1),'Miles'],[num(g.m/1852,g.m<1.8e5?2:1),'Nautical miles'],...(g.m?[[Math.round(g.go)%360+'°','Bearing leaving A'],[Math.round(g.back)%360+'°','Bearing back from B to A']]:[])])),h('p',{className:'dim g-fine',textContent:(g.rough?'These points are almost opposite each other, so this is good to about 0.5%.':'Shortest path over the earth’s surface. Bearings are from true north, not compass north.')}))}else dist.replaceChildren();
    if(!p)return out.replaceChildren();
    const pick2=A&&B?seg('Position to show',[[0,'Position A'],[1,'Position B']],which,v=>{which=v;draw()}):null;
    out.replaceChildren(h('div',{className:'g-head'},h('h2',{textContent:'Every format'}),pick2),h('div',{className:'g-fm'},formats(p).map(([n,v,w])=>h('div',{},h('div',{},h('span',{textContent:n}),h('code',{textContent:v||'Not used this close to the poles'}),h('small',{textContent:v?w:'UTM and MGRS stop at 80° south and 84° north'})),v&&cp(v,n)))),
      h('div',{className:'row'},btn('Open the camera map here',()=>camsAt(p),'pri'),btn('Sun and shadow here',()=>V.sun.open(...p)),btn('Copy all formats',()=>navigator.clipboard.writeText(formats(p).filter(f=>f[1]).map(f=>f[0]+': '+f[1]).join('\n')).then(()=>toast('All formats copied'),()=>toast('Your browser blocked copying')))));
  }

  /* dot map: whole world for one point, fitted to both for two. Land comes from the small grid in land.js, or the country outlines when closer in. */
  const bits=atob(LAND),coarse=(la,lo)=>{const j=Math.min(71,Math.max(0,Math.floor((90-la)/2.5))),i=Math.floor(mod(lo+180,360)/2.5)%144,n=j*144+i;return raw(n)},raw=n=>bits.charCodeAt(n>>3)>>(n&7)&1;
  let landKey='',land=null;
  function sampleLand(f,cols,rows,st,W,H){
    const key=[f.lo,f.la,f.s,cols,rows,!!world].join();if(key===landKey)return land;landKey=key;land=new Uint8Array(cols*rows);
    if(!world||f.world){for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const la=f.la-((j+.5)*st-H/2)/f.s;if(Math.abs(la)<90)land[j*cols+i]=coarse(la,f.lo+((i+.5)*st-W/2)/(f.s*f.k))}return land}
    const c=document.createElement('canvas');c.width=cols;c.height=rows;const x=c.getContext('2d',{willReadFrequently:true}),half=W/2/(f.s*f.k),px=(lo,la,o)=>[(W/2+(lo+o-f.lo)*f.s*f.k)/st,(H/2-(la-f.la)*f.s)/st];x.fillStyle='#fff';
    for(const o of[-360,0,360]){if(180+o<f.lo-half||-180+o>f.lo+half)continue;for(const t of world.features){const G=t.geometry;if(!G)continue;for(const poly of G.type==='Polygon'?[G.coordinates]:G.type==='MultiPolygon'?G.coordinates:[]){x.beginPath();for(const ring of poly)ring.forEach((q,i)=>{const[a,b]=px(q[0],q[1],o);i?x.lineTo(a,b):x.moveTo(a,b)});x.fill('evenodd')}}}
    const d=x.getImageData(0,0,cols,rows).data;for(let i=0;i<land.length;i++)land[i]=d[i*4+3]>110?1:0;return land;
  }
  function frame(W,H){
    const pts=[A,B].filter(Boolean),whole={la:8,lo:pts.length===1?0:0,s:Math.min(W/360,H/150),k:1,world:true};if(W/H<2.2)whole.s=W/360;if(pts.length<2)return whole;
    let l=along(A,B,64),prev=A[1];l=l.map(p=>{let lo=p[1];while(lo-prev>180)lo-=360;while(lo-prev<-180)lo+=360;prev=lo;return[p[0],lo]});
    const y=l.map(p=>p[0]),x=l.map(p=>p[1]),y0=Math.min(...y),y1=Math.max(...y),x0=Math.min(...x),x1=Math.max(...x),la=(y0+y1)/2,k=Math.max(.15,Math.cos(la*D)),s=Math.min((W-110)/Math.max(1e-7,(x1-x0)*k),(H-96)/Math.max(1e-7,y1-y0),4e6);
    if(s*k<=W/360)return{...whole,lo:(x0+x1)/2,l};return{la,lo:(x0+x1)/2,s,k,l};
  }
  const askMap=drawer('coord',map,t=>{
    const g=dots(map);if(!g)return;const f=frame(g.W,g.H),st=Math.max(4,Math.min(8,g.W/150)),cols=Math.floor(g.W/st),rows=Math.floor(g.H/st),span=g.W/(f.s*f.k),cin=mode==='cinematic'&&!calm();
    if(!f.world&&!world&&!asked&&span<120){asked=true;getJSON('/data/world.json').then(w=>{world=w;askMap()},()=>{})}
    const close=span<.6,m=close?null:sampleLand(f,cols,rows,st,g.W,g.H),xy=(la,lo)=>{let d=lo-f.lo;if(f.world)d=mod(d+180,360)-180;return[g.W/2+d*f.s*f.k,g.H/2-(la-f.la)*f.s]},pa=A&&xy(...A),pb=B&&xy(...(f.l?f.l[64]:B)),hub=pa||pb;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const X=(i+.5)*st,Y=(j+.5)*st,on=m&&m[j*cols+i],w=cin&&hub?Math.max(0,Math.sin(Math.hypot(X-hub[0],Y-hub[1])/26-t/480)):0;if(on)g.dot(X,Y,st*(.27+w*.08),92+w*46);else if(close?!(i%3||j%3):!(i%2||j%2))g.dot(X,Y,close?1.1:.7,close?74:34)}
    if(hub&&!(A&&B)){for(let X=st/2;X<g.W;X+=st)if(Math.abs(X-hub[0])>16)g.dot(X,hub[1],1,190);for(let Y=st/2;Y<g.H;Y+=st)if(Math.abs(Y-hub[1])>16)g.dot(hub[0],Y,1,190)}
    if(f.l){const L=f.l.map(p=>xy(...p));let acc=0;for(let i=1;i<L.length;i++){const[a,b]=L[i-1],[c,d]=L[i],n=Math.hypot(c-a,d-b);if(n>g.W/2)continue;for(;acc<n;acc+=9){const q=acc/n,w=cin?Math.max(0,1-Math.abs(((i+q)/64)-(t/2600)%1)*14):0;g.dot(a+(c-a)*q,b+(d-b)*q,1.9+w*1.6,220+w*35)}acc-=n}}
    g.flush();const x=g.x,pin=(p,s,solid)=>{x.fillStyle='#060607';x.beginPath();x.arc(...p,15,0,7);x.fill();x.fillStyle=solid?'#f3f3f0':'#060607';x.strokeStyle='#f3f3f0';x.lineWidth=2;x.beginPath();x.arc(...p,12,0,7);x.fill();x.stroke();g.text(s,p[0],p[1]+.5,{s:14,w:700,c:solid?'#0a0a0b':'#f3f3f0'})};
    if(pb)pin(pb,'B',false);if(pa)pin(pa,'A',true);
    if(!f.world){const per=111320*f.s**-1;let v=10**Math.floor(Math.log10(per*140));for(const k of[5,2])if(v*k<=per*140){v*=k;break}const w=v/per;x.fillStyle='#060607';x.fillRect(8,g.H-34,w+24,28);x.fillStyle='#f3f3f0';x.fillRect(16,g.H-14,w,2);x.fillRect(16,g.H-19,2,7);x.fillRect(14+w,g.H-19,2,7);g.text(v>=1000?num(v/1000,0)+' km':v>=1?v+' m':v.toFixed(2)+' m',16,g.H-25,{s:13,a:'left',c:'#f3f3f0'})}
  });
  V.coord.show=askMap;
  /* other pages: V.coord.open('any text'), V.coord.read(text) gives {p,kind} or {err} */
  V.coord.open=s=>{ia.value=s;ib2.value='';which=0;go('coord');take()};V.coord.read=where;
}
