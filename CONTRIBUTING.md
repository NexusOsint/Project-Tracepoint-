# Contributing

Found a broken source or a wrong answer? [Open an issue](https://github.com/NexusOsint/Project-Tracepoint-/issues/new/choose) with what you typed and what you saw. Leave out anything private.

The [license](LICENSE.md) doesn't allow changed versions, so please open an issue and wait for a yes before you write code. The rest of this page is for the Tracepoint team and anyone who has that yes.

## Set up

```sh
npm install
npm start
```

Run `npm run build` after you change `site/ui/`, `site/tools/` or `site/worker.src.js`. It rebuilds the joined files and names any file with a syntax error. Commit the rebuilt files too.

## Add a tool

Create `site/tools/<name>.js`. Every script shares one global scope, so keep yours inside a block:

```js
{
tool({
  id:'mytool', name:'My tool', group:'OSINT',
  about:'One plain sentence on what it does.',
  ask:'example.com', examples:['example.com'],
  icon:'M4 6h16M4 12h16M4 18h10',            // one 24 by 24 line drawing
  async run(v,{paint}){                      // v is what the visitor typed: check it here
    const p=parse(v);if(p?.type!=='domain')throw Error('Enter a website, such as example.com');
    const r=await getJSON('/api/t/mytool?host='+encodeURIComponent(p.v));
    paint(kit.card('Records',kit.table(['Type','Value'],r)));
    return r.length+' records';
  }
});
}
```

If the source blocks browsers or needs a key, add `site/tools/<name>.worker.js`:

```js
export const routes={mytool:(P,env,request,H)=>H.relay('https://api.example.org/'+encodeURIComponent(P.get('host')),300)};
```

`kit` in `site/tool.js` holds the building blocks for results. `site/tools/` has plenty of examples.

## Rules

- Use sources that are published for the public, and follow their terms.
- No lookups of private people, no phone numbers, no leaked data and no face identification.
- Check what people type before you send it. `tool()` does that with `site/rules.js`. A box or button of your own calls `tpRules.check(text)` first and shows `tpRules.card(rule)`.
- Never put fetched text into `innerHTML`, and never return or log a key.
- Say plainly when a source is down. Never show made-up results.
- Keep it grayscale, and check it at 390 pixels wide.
- The content security policy blocks inline scripts and new script hosts. Keep it that way.
