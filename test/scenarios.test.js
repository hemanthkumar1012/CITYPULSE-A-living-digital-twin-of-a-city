import test from 'node:test'
import assert from 'node:assert/strict'
import {encode,decode,initial,simulate,roads,edit} from '../model.js'

test('share and replay the same city',()=>{
  const plan=edit(edit(initial,'health',72),'metro',62)
  const saved=decode(encode(plan,490))
  assert.deepEqual(saved.plan,plan)
  assert.equal(saved.minute,490)
  assert.equal(saved.history.length,2)
})
test('discard invalid scenarios and duplicate edits',()=>{
  for(const s of ['','1440','-30','90.metro-1000','100.closed-3.closed-3','0.health-2.health-3.health-4.health-5','0.constructor-2'])assert.equal(decode(s),null)
})
test('dispatch routes start at a hospital and avoid the closed bridge',()=>{
  const i=roads.findIndex(([a,b])=>a===60&&b===61)
  const {dispatch}=simulate(edit(initial,'closed',i),8)
  dispatch.forEach((path,j)=>{
    assert.equal(path[0],initial.health[0])
    assert.equal(path.at(-1),j)
    for(let k=1;k<path.length;k++)assert.ok(roads.some((r,n)=>n!==i&&r.includes(path[k])&&r.includes(path[k-1])))
  })
  console.log('Bridge ID',i)
})
test('trees reduce modeled pollution and consume water',()=>{
  const before=simulate(initial,8).metrics
  const after=simulate(edit(initial,'parks',60),8).metrics
  assert.ok(after.water>before.water && after.air<before.air)
})
test('new station changes mode share and power demand',()=>{
  const before=simulate(initial,8).metrics
  const after=simulate(edit(initial,'metro',60),8).metrics
  assert.ok(after.transit!==before.transit && after.power>before.power)
})
