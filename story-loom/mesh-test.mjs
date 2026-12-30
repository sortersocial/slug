import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const bytes=readFileSync('node_modules/paper.wasm');
assert(readFileSync('index.html','utf8').includes(bytes.toString('base64')));
const {instance:{exports:m}}=await WebAssembly.instantiate(bytes);
function mesh(h,amount=0){
  const len=m.fold(480,12,46,550,h,1,.5,amount);
  assert(len>0 && len%18===0);
  const data=new Float32Array(m.memory.buffer,m.vertices(),len);
  const points=[];
  for(let i=0;i<len;i+=6){
    const [x,y,z,u,v]=data.slice(i,i+5);
    assert([x,y,z,u,v].every(Number.isFinite));
    assert(y>=46-.001&&y<=46+h+.001);
    if(v===12||v===562){
      assert.equal(x,u);assert.equal(z,0);
      assert.equal(y,v===12?46:46+h)
    }
    points.push({x,y,z,u,v});
  }
  return points;
}
const peak=rows=>Math.max(...rows.map(p=>p.z));
assert(peak(mesh(90))>peak(mesh(480)));
assert(peak(mesh(90,1))>peak(mesh(90)));
assert.equal(peak(mesh(550)),0);
assert(mesh(1100).some(p=>p.x!==p.u&&p.z>0));
assert.equal(m.fold(400,0,0,100,0,1,0,0),0);
console.log('Bundled WebAssembly mesh passed');
