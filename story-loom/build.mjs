import {build} from 'esbuild';
import {writeFileSync,readFileSync} from 'node:fs';
const bundle = await build({entryPoints:['app.jsx'],bundle:true,write:false,minify:true,
  define:{'process.env.NODE_ENV':'"production"'},legalComments:'inline'});
writeFileSync('index.html', `<!doctype html><html lang="en"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Story loom · Slug</title><style>${readFileSync('style.css','utf8')}</style>
<div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></html>`);
