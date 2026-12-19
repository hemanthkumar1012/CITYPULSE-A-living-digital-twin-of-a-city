import {test} from 'node:test'
import assert from 'node:assert/strict'
import data from '../bengaluru.json' with {type:'json'}
import {buildNetwork,distances,graphOf,evaluate,optimize} from '../lab-model.js'

const net=buildNetwork(data)
test('shortest path uses indirect routes and preserves unreachable nodes',()=>{
  assert.deepEqual([...distances([[[1,10],[2,2]],[],[[1,1]],[]],0)],[0,3,2,Infinity])
})
test('Bengaluru graph is connected and reflects the pinned extract',()=>{
  assert.equal(graphOf(data).length,4861)
  assert.equal(new Set(net.sites).size,25)
  assert.equal(new Set(net.demand).size,144)
  for(const d of net.paths)assert.ok(d.every(Number.isFinite))
})
test('compare search with an independent count over every pair',()=>{
  const {chosen,tested}=optimize(net,2,18,'within')
  assert.equal(tested,276)
  let max=0
  for(let i=0;i<25;i++)for(let j=0;j<i;j++){
    if(i===12||j===12)continue
    const served=net.demand.filter(v=>[12,i,j].some(k=>net.paths[k][v]<=1200)).length
    max=Math.max(served,max)
  }
  assert.equal(max,89)
  assert.equal(evaluate(net,chosen,18).within,max)
  assert.equal(evaluate(net,[],18).within,33)
})
test('three sites minimize tail time over 2024 triples',()=>{
  const result=optimize(net,3,12,'p90')
  assert.equal(result.tested,2024)
  assert.ok(!result.chosen.includes(12))
  assert.ok(evaluate(net,result.chosen,12).p90<evaluate(net,[],12).p90)
})
test('one-site optimum is deterministic and speed changes the threshold',()=>{
  const a=optimize(net,1,24,'mean')
  assert.deepEqual(a,optimize(net,1,24,'mean'))
  assert.equal(a.tested,24)
  assert.ok(evaluate(net,a.chosen,24).within>evaluate(net,a.chosen,12).within)
})
test('invalid search inputs are rejected',()=>{
  for(const args of [[4,12,'mean'],[2,0,'p90'],[1,18,'fake']])assert.throws(()=>optimize(net,...args))
})
