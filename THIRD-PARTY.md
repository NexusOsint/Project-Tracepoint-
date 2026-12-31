# Third-party code and data

These parts are not covered by Tracepoint's own license. Each keeps the license named here.

## Included in this repository

| What | Where | License |
| --- | --- | --- |
| [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | `site/vendor/` | BSD-3-Clause, see `site/vendor/maplibre-LICENSE.txt` |
| [WhatsMyName](https://github.com/WebBreacher/WhatsMyName) by Micah Hoffman, cut down and changed | `site/tools/usersites.worker.js` | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The adapted list in that file is shared under the same license |
| [Maigret](https://github.com/soxoj/maigret) by Soxoj, site list, cut down and changed | `site/tools/usersites.worker.js` | MIT |
| [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains) | `site/data/mail-*.txt` | CC0 |
| [disposable/disposable-email-domains](https://github.com/disposable/disposable-email-domains) | `site/data/mail-*.txt` | MIT |
| [schwifty](https://github.com/mdomke/schwifty), IBAN layouts | `site/tools/money.js` | MIT |
| [countries-list](https://github.com/annexare/Countries) | `site/tools/photoloc.js` | MIT |
| [endoflife.date](https://github.com/endoflife-date/endoflife.date), some end-of-support dates | `site/tools/domain.*` | MIT |
| [vininfo](https://github.com/idlesign/vininfo) by Igor Starikov, VIN country codes | `site/tools/equipment.js` | BSD-3-Clause |
| [Natural Earth](https://www.naturalearthdata.com), outlines and cities | `site/data/world.json`, `site/land.js` and others | Public domain |
| USGS 3DEP elevation, the mountain in the opening | `site/peak-*.js` | Public domain |
| [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, star positions | `site/peak-*.js` | BSD-3-Clause |
| [Doto](https://github.com/oliverlalan/Doto) and [Geist](https://github.com/vercel/geist-font) fonts | `docs/fonts/` | SIL Open Font License 1.1, see `docs/fonts/OFL.txt` |
| Camera lists from Caltrans, WSDOT, Ohio DOT, Indiana DOT, Tennessee DOT, Alabama DOT, GoAkamai, TRIMARC, TripCheck, DriveBC, DGT Spain, Hong Kong Transport Department and the Icelandic Road and Coastal Administration | `site/data/cams-*.json` | Each agency's own terms |

MIT and BSD notices are at the end of this file.

## Asked while you use it

Every live source is listed in the app under **Settings, Sources**. These allow **noncommercial use only**, or haven't clearly allowed commercial use: Open-Meteo, EOX satellite mosaics from 2018 on, RIPEstat, Shodan InternetDB, World Health Organization pages, Cert Spotter without a key, HackerTarget and GDELT. Remove or license them before you charge money or show ads.

Map data is from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, through OpenFreeMap and OpenMapTiles. London pictures are powered by TfL Open Data. This product uses the NVD API but is not endorsed or certified by the NVD.

## Notices

### MIT License

```
Copyright (c) 2020-2026 Soxoj (Maigret)
Copyright (c) 2017 Andrei Simionescu (disposable-email-domains)
Copyright (c) 2017 Stefan Meinecke, greenSec GmbH (disposable-email-domains)
Copyright (c) 2021 Martin Domke (schwifty)
Copyright (c) 2014 Annexare Studio (countries-list)
Copyright 2020 endoflife.date contributors (endoflife.date)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### BSD-3-Clause, vininfo

```
Copyright (c) 2018-2026, Igor `idle sign` Starikov
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

* Redistributions of source code must retain the above copyright notice, this
  list of conditions and the following disclaimer.

* Redistributions in binary form must reproduce the above copyright notice,
  this list of conditions and the following disclaimer in the documentation
  and/or other materials provided with the distribution.

* Neither the name of the vininfo nor the names of its
  contributors may be used to endorse or promote products derived from
  this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

### BSD-3-Clause, d3-celestial

```
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
