# For developers

You don't need any of this to use Tracepoint. Just open [the site](https://project-tracepoint.pages.dev). This page is for people who want to run, check or work on the code.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.19 or newer.

```sh
git clone https://github.com/NexusOsint/Project-Tracepoint-
cd Project-Tracepoint-
npm install
npm start
```

Then open <http://localhost:8788>. No git? [Download the zip](https://github.com/NexusOsint/Project-Tracepoint-/archive/HEAD.zip), unpack it, and run the last two commands inside the folder.

### Keys, for your own copy only

**People who use the site or the Windows app never need a key.** Keys live on Tracepoint's own server. This part is only for a developer running a separate copy, because our keys can't be published in the code: anyone could take them and use up the limits.

Most tools work without a key even then. A tool that needs one says so until you add it. Copy `.dev.vars.example` to `.dev.vars` and fill in the ones you want. Never commit that file.

| Key | Turns on | Where to get it |
| --- | --- | --- |
| `VIRUSTOTAL_KEY` | Malware reports in Threat reputation | [VirusTotal](https://www.virustotal.com) |
| `ABUSEIPDB_KEY` | Attack reports in Threat reputation | [AbuseIPDB](https://www.abuseipdb.com) |
| `WINDY_KEY` | Extra webcams worldwide on the camera map | [Windy Webcams](https://api.windy.com/webcams) |
| `BLOCKSCOUT_KEY` | Ethereum wallets | [Blockscout](https://docs.blockscout.com/devs/pro-api) |
| `COMPANIES_HOUSE_KEY` | The UK company register | [Companies House](https://developer.company-information.service.gov.uk) |
| `TRADE_GOV_KEY` | US sanctions and export lists | [trade.gov](https://developer.trade.gov) |
| `DATA_GOV_KEY` | US political committees | [api.data.gov](https://api.data.gov/signup/) |
| `NVD_KEY` | Higher limits for flaw lookups, which work without it | [NVD](https://nvd.nist.gov/developers/request-an-api-key) |

### Put it online (for the Tracepoint team)

Tracepoint runs on [Cloudflare Pages](https://pages.cloudflare.com), which has a free plan and gives you a free `pages.dev` address.

```sh
npx wrangler login
npm run deploy
```

Add your keys in Cloudflare under the project's **Settings**, as secrets. For AI suggestions in Photo location, also add a Workers AI binding named `AI` and an AI Gateway named `tracepoint-photo`. Give the gateway a rate limit, because every visitor shares it.

GitHub Pages can't run Tracepoint itself, because many lookups need the server file. It only hosts the project page in `docs/`.

## How it is put together

| Path | What it is |
| --- | --- |
| `site/index.html`, `app.js`, `shell.js` and the other scripts | The page. Plain JavaScript with no framework |
| `site/ui/` | The design of each page |
| `site/tools/*.js` | One file or more per tool, in the browser |
| `site/tools/*.worker.js`, `site/worker.src.js` | The server side, for sources a browser can't reach |
| `site/rules.js` | Stops searches about minors or private details before they are sent |
| `site/data/` | Camera lists, country outlines and throwaway email domains |
| `site/tools.js`, `pages.js`, `pages.css`, `_worker.js` | Built files. Don't edit these |
| `docs/` | The project page |
| `pc/` | The Windows app |

For the Tracepoint team: after a change in `site/ui/`, `site/tools/` or `site/worker.src.js`, run `npm run build`. On Windows, run it inside WSL or Git Bash. [CONTRIBUTING.md](CONTRIBUTING.md) shows how a tool is added.

## The Windows app

`pc/` is a small Electron window for the live site, so it always has the newest tools and needs the internet. GitHub builds it on Windows, installs it, starts it and checks it (`.github/workflows/pc-app.yml`). To release a new version, raise the version in `pc/package.json`, then publish a release with a new tag such as `v1.0.1`. GitHub adds the files and checksums to it about 6 minutes later.
