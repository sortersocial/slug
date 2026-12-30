import {build} from 'esbuild';
import {writeFileSync,readFileSync} from 'node:fs';
import {execFileSync} from "node:child_process";
execFileSync("rustup",["run","stable","rustc","--crate-type","cdylib","--target","wasm32-unknown-unknown","-O","-C","strip=symbols","paper.rs","-o","node_modules/paper.wasm"]);
const wasm=readFileSync("node_modules/paper.wasm","base64");
const bundle = await build({entryPoints:['app.jsx'],bundle:true,write:false,minify:true,
  define:{WASM64:JSON.stringify(wasm),'process.env.NODE_ENV':'"production"'},legalComments:'inline'});
writeFileSync('index.html', `<!doctype html><html lang="en"><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Story loom · Slug</title><style>${readFileSync('style.css','utf8')}</style>
<div id="root"></div><script>${bundle.outputFiles[0].text.replaceAll('</script','<\\/script')}</script></html>`);
