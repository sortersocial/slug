import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const mockGL=process.argv.includes('--gpu');
let draws=0,ink=0;
const dom=new JSDOM(readFileSync('index.html','utf8'),{
  runScripts:'dangerously',url:'http://localhost/',beforeParse(w){
    w.ResizeObserver=class {observe(){} disconnect(){}};
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
    w.scrollTo=()=>{};
    if(mockGL){
      // Exercise actual bundled WASM and render calls, with no GPU.
      w.WebGL2RenderingContext=class {};
      w.matchMedia=()=>({matches:true});
      w.Range.prototype.getBoundingClientRect=()=>({top:0,left:0,height:14});
      const gl=new Proxy({
        getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,
        drawArrays:(_,start,n)=>{assert(n>0&&n%3===0);draws++},
      },{get:(obj,k)=>obj[k]||(()=>{})});
      w.HTMLCanvasElement.prototype.getContext=kind=>kind==='webgl2'?gl:{
        createLinearGradient:()=>({addColorStop(){}}),scale(){},fillRect(){},
        measureText:()=>({width:35,actualBoundingBoxAscent:12,actualBoundingBoxDescent:3}),
        fillText(){ink++}
      };
    }
    // Deterministic rectangles for wiring tests. Wrapping needs a browser.
    w.Element.prototype.getBoundingClientRect=function(){
      if(this.tagName==='CANVAS')return {width:460,height:660};
      const step=this.parentNode?.className==='measure'?45:30;
      return {top:this.matches('.measure>*,.mirror>*')?[...this.parentNode.children].indexOf(this)*step:0,
        height:this.children.length*(this.className==='measure'?45:30)};
    };
    w.requestAnimationFrame=f=>setTimeout(f,0);
    w.cancelAnimationFrame=clearTimeout;
  }
});
const w=dom.window, q=s=>w.document.querySelector(s),all=s=>[...w.document.querySelectorAll(s)];
const tick=()=>new Promise(r=>setTimeout(r,40));
async function click(s){q(s).click();await tick()}
async function input(field,value){
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),'value').set.call(field,value);
  field.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();
}
await tick();
const t=q('textarea'),initial=t.value;
assert.deepEqual(all('.joined').map(n=>n.style.top),['60px','180px','300px']);
await click('.pull');
assert.match(q('dialog').textContent,/hundred sacks/);
await click('.close');
await click('.switches button:last-child');
assert.equal(all('.joined').length,2);
assert.equal(t.value,initial);
await click('.switches button:first-child');
await click('.export');
await click('dialog .primary');
assert.ok(q('.election'));
const weight=q('[aria-label="You money at k0"]');
await input(weight,'100000');
await input(q('[aria-label="You rating at k0"]'),'2800');
assert.match(q('.sheet .passage[title="You"]').parentNode.textContent,/umbrellas/);
await click('.election .close');
await click('nav button');
assert.equal(all('option').length,5);
await click('dialog .close');
await input(t,'> At sun');
t.dispatchEvent(new w.MouseEvent('click',{bubbles:true}));await tick();
await click('.hints button');
assert.equal(t.value,'> At sunrise the gates opened.');
assert.equal(JSON.parse(w.localStorage.getItem('slug.loom.elastic.v2')).draft.text,t.value);
await input(t,'At sunrise the gates opened.');
assert.equal(all('.joined').length,0);
if(mockGL){assert(q('.gpu'));assert(draws>0&&ink>0)}
console.log('Built editor test passed',mockGL?'with mocked WebGL calls':'with flat fallback');
w.close();
