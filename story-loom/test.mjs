import {test} from 'node:test';
import assert from 'node:assert/strict';
import {books,example,match,elect,submit,warp,graph,node,verse,rules} from './story.mjs';
const live=elect(books,{},'Greedy');
test('marker required, exact match and prefix suggestions',()=>{
  const {rows,links}=match('At sunrise the gates opened.\n> At sun\n> At sunrise the gates opened.\n> There was no silver left!',live.lines);
  assert.equal(rows[1].eligible.length,1);
  assert.deepEqual(links.map(x=>x.i),[2]);
});
test('duplicates, order and pins',()=>{
  const lines=['Rain fell.','Dawn came.','Rain fell.'].map((s,i)=>node(i+1,s));
  assert.deepEqual(match('> Dawn came.\n> Rain fell.',lines).links.map(x=>x.id),[2,3]);
  assert.equal(match('> Rain fell.',lines,{0:3}).links[0].id,3);
  assert.equal(match('> Rain fell.\n> Dawn came.',lines,{0:3}).rows[1].reason,'Out of order');
});
test('anchors meet exactly under expansion, compression, zero slack and return',()=>{
  for(const gap of [0,1,17,200,30000]){
    const targets=[0,33,58,58+gap,88+gap];
    const {blocks}=warp([0,200,250,350,370,400],targets,[{index:1,i:1},{index:3,i:3}]);
    assert.deepEqual(blocks.filter(b=>b.seam).map(b=>b.y),[33,58+gap]);
    assert.equal(blocks[2].scale,gap/100);
    assert.equal(blocks[4].scale,1);
  }
});
test('ballots change the braid, viterbi avoids contested routes, span can reject an easy win',()=>{
  assert.equal(live.best.get('k0').name,'Mara');
  assert.equal(elect(books,{},'Viterbi').best.get('k0').name,'Noor');
  const ballots={'k0/k3/2':{money:55,rating:2000}};
  assert.equal(elect(books,ballots,'Greedy').best.get('k0').name,'Noor');
  assert.equal(elect(books,ballots,'Span').best.get('k0').name,'Mara');
  const none=Object.fromEntries(live.edges.map(e=>[e.id,{money:0,rating:0}]));
  for(const r of rules)assert.ok(elect(books,none,r).route.every(e=>e.name==='Mara'));
});
test('whole submission, an original passage split at an internal sentence, no loops',()=>{
  const m=match(example.text,live.lines);
  assert.equal(m.links.length,3);
  const book=submit(example,m.rows);
  assert.equal(graph([...books,book]).edges.filter(e=>e.order===3).length,4);
  const text='> '+live.lines[3].text+'\nA bell.\n'+verse;
  const added=submit({title:'test'},match(text,live.lines).rows);
  assert.ok(graph([...books,added]).forks.has(live.lines[3].id));
  assert.throws(()=>graph([...books,{...book,lines:[book.lines[3],book.lines[1],book.lines.at(-1)]}]),/loop/);
  assert.throws(()=>submit({},match('unfinished',[]).rows));
});
test('different Isaiah ending is its own route',()=>{
  const text='Nobody bought the bread.\nIsaiah 2:4';
  const story=submit({title:'Bread'},match(text,[]).rows);
  const model=elect([...books,story],{'start/end/3':{money:10000,rating:3000}},'Greedy');
  assert.equal(model.lines.at(-1).text,'Isaiah 2:4');
  assert.equal(model.lines.length,2);
});
import {comparison} from './story.mjs';
test('compare shortcut against the whole route up to reconvergence',()=>{
  const detour=live.forks.get('k0').find(e=>e.name==='Noor');
  const c=comparison(live,'k0',detour);
  assert.equal(c.a.length,2);
  assert.equal(c.b.length,1);
  assert.equal(c.before.at(-1).id,'k0');
  assert.equal(c.after[0].id,'k3');
  assert.equal(c.after[1].author,'Eli');
});
test('one simulated pick changes the path without changing the books',()=>{
  const alt=live.forks.get('k0').find(e=>e.name==='Noor');
  const changed=elect(books,{},'Greedy',{k0:alt.id});
  assert.equal(changed.best.get('k0').name,'Noor');
  assert.equal(live.best.get('k0').name,'Mara');
});
