#!/bin/sh
# Joins tools/ into tools.js, ui/*.js and ui/*.css into pages.js and pages.css. Run after any change in ui/. A file with a syntax error is left out and named.
cd "$(dirname "$0")"; T=$(mktemp -d)
node terms/build.mjs || exit 1
{ echo "'use strict';"; for f in ui/*.js; do { echo "try{"; cat "$f"; echo; echo "}catch(e){setTimeout(()=>{throw e})}"; } > $T/x.js; if node --check $T/x.js 2>$T/err; then echo "/* $f */"; cat $T/x.js; else echo "SKIPPED $f" >&2; head -5 $T/err >&2; fi; done
cat <<'J'
/* start */
if(cur==='cams')V.cams.show();
if(location.hash==='#board')go('board');
V[cur].show?.();mark();V[cur].em?.play();
J
} > $T/p.js; for f in ui/*.css; do echo "/* $f */"; cat "$f"; echo; done > $T/p.css
{ echo "'use strict';"; for f in tools/*.js; do case $f in *.worker.js) continue;; esac; { echo "try{"; cat "$f"; echo; echo "}catch(e){setTimeout(()=>{throw e})}"; } > $T/x.js; if node --check $T/x.js 2>$T/err; then echo "/* $f */"; cat $T/x.js; else echo "SKIPPED $f" >&2; head -5 $T/err >&2; fi; done; } > $T/t.js; mv $T/t.js tools.js
{ for f in tools/*.css; do echo "/* $f */"; cat "$f"; echo; done; cat $T/p.css; } > $T/q.css; mv $T/q.css $T/p.css
mv $T/p.js pages.js; mv $T/p.css pages.css; rm -r $T
# All scripts share one global scope: a name declared twice stops the second file.
cat land.js opening.js terms.js intro.js app.js more.js map.js menu.js rules.js tool.js tools.js shell.js | sed "s/^'use strict';//" > /tmp/all$$.js; node --check /tmp/all$$.js 2>&1 | head -4; rm /tmp/all$$.js
for f in land opening terms intro app more map menu rules tool shell pages tools; do node --check $f.js || echo "BROKEN $f.js"; done
# The server file: worker.src.js plus the routes of every tools/*.worker.js, as one small file. Needs esbuild (ESBUILD is its path).
ESBUILD=${ESBUILD:-../node_modules/.bin/esbuild}; i=0; : > tools/.routes.js; L=
for f in tools/*.worker.js; do i=$((i+1)); echo "import{routes as r$i}from'./$(basename $f)';" >> tools/.routes.js; L="$L...r$i,"; done; echo "export default{$L};" >> tools/.routes.js
$ESBUILD worker.src.js --bundle --minify --format=esm --charset=utf8 --alias:tool-routes=./tools/.routes.js --outfile=_worker.js --log-level=error && echo "_worker.js $(wc -c < _worker.js) bytes"
# Smaller files for visitors. Names that the files share are kept.
for f in tools pages; do $ESBUILD $f.js --minify --target=es2022 --outfile=$f.js --allow-overwrite --log-level=error; done
