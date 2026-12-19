import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,simulate,roads,edit,spend,id} from '../model.js'
const base=simulate(initial,8)
test('deterministic peak demand',()=>{
  assert.deepEqual(simulate(initial,8),base)
  assert.ok(base.trips>simulate(initial,1).trips)
})
test('bridge closure reroutes trips',()=>{
  const i=roads.findIndex(([a,b])=>a===60&&b===61)
  const after=simulate(edit(initial,'closed',i),8)
  assert.ok(base.load[i]>0)
  assert.equal(after.load[i],0)
  assert.notDeepEqual(after.load,base.load)
})
test('hospital improves coverage',()=>assert.ok(simulate(edit(initial,'health',id(8,7)),8).metrics.access>base.metrics.access))
test('no duplicate or over-budget edits',()=>{
  let p=initial
  for(let i=0;i<4;i++)p=edit(p,'metro',i)
  assert.equal(spend(p),100)
  assert.equal(typeof edit(p,'metro',5),'string')
  assert.equal(typeof edit(initial,'health',initial.metro[0]),'string')
  assert.equal(spend(initial),0)
})
test('isolated blocks are reported',()=>{
  const result=simulate({...initial,closed:roads.map((_,i)=>i)},8)
  assert.ok(result.blocked>0)
  assert.ok(Object.values(result.metrics).every(Number.isFinite))
})
