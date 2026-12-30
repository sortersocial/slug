import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seams,folds,sections,sample} from './story.mjs';
test('example, matched phrases and both ends of the interruption',()=>{
  const matches=seams(sample.original,sample.draft);
  assert.equal(matches.length,4);
  assert.equal(matches[0].left.key,'The smith opened his door at dawn.');
  assert.equal(matches[1].left.key,'By morning the blade was a plough.');
  const pieces=sections(sample.original,sample.draft,matches);
  for(const [side,name] of [['a','original'],['b','draft']])
    assert.equal(pieces.map(p=>p.shared??p[side]).join(''),sample[name])
});
test('remove, replace, repeat, out of order',()=>{
  const a='First line. Second line. Third line.';
  assert.equal(seams(a,'').length,0);
  assert.equal(seams(a,'First line! Second line.').length,1);
  assert.equal(seams(a,'First line. First line.').length,1);
  assert.equal(seams(a,'Third line. First line. Second line.').length,2);
});
test('fold only whole spare lines, reopen without losing the handle',()=>{
  const rows=[{id:1,bottom:30,targetBottom:60},{id:2,top:330,target:180}];
  assert.deepEqual(folds(rows,30,new Set()),[{id:'1-2',start:90,hide:180}]);
  assert.equal(folds(rows,30,new Set(['1-2']))[0].hide,0);
  assert.equal(folds([rows[0],{...rows[1],target:390}],30,new Set()).length,0);
});
