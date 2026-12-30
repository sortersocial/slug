import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

// Simulate measurements only. This checks the built page's event wiring,
// not typography, wrapping or rendered animation.
const dom=new JSDOM(readFileSync('index.html','utf8'),{
  runScripts:'dangerously',url:'http://localhost/',beforeParse(w){
    w.ResizeObserver=class {observe(){} disconnect(){}};
    w.getComputedStyle=()=>({lineHeight:'30px'});
    w.Element.prototype.getClientRects=function(){
      const idx=[...this.parentElement.querySelectorAll('mark')].indexOf(this);
      const top=(idx*180)+(idx&&this.closest('.measure')?240:0);
      return [{top,bottom:top+30}];
    };
    w.requestAnimationFrame=f=>setTimeout(f,0);
  }
});
const w=dom.window, q=s=>w.document.querySelector(s);
const tick=()=>new Promise(r=>setTimeout(r,45));
await tick();
assert.equal(q('.caption strong').textContent.trim(),'4 seams');
q('.fold button').click();await tick();
assert.equal(q('.fold button').textContent,'Fold back');
const field=q('.draft textarea');
const value='The smith opened his door at dawn.';
Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype,'value').set.call(field,value);
field.dispatchEvent(new w.Event('input',{bubbles:true}));
await tick();
assert.equal(q('.caption strong').textContent.trim(),'1 seam');
assert.equal(JSON.parse(w.localStorage.getItem('slug.loom.v1')).draft,value);
q('nav button:last-child').click();await tick();
q('.reading section button').click();await tick();
assert.ok(q('.reading').textContent.includes('By winter'));
q('nav button:first-child').click();await tick();
assert.equal(q('.draft textarea').value,value);
q('.hit span').click();await tick();
assert.ok(q('.draft textarea').value.includes('By winter'));
console.log('Built page smoke test passed');
w.close();
