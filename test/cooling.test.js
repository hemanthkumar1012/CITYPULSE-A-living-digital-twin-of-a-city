import test from 'node:test'
import assert from 'node:assert/strict'
import {allocateCooling,coolingStudy,buildNetwork} from '../model.js'
import data from '../bengaluru.json' with {type:'json'}

test('Reassign a flexible visitor so a person with only one option gets a seat',()=>{
  const result=allocateCooling([[1,4],[2,Infinity]],[1,1],[1,1])
  assert.deepEqual(result.flows,[[0,1],[1,0]])
  assert.equal(result.seated,2)
  assert.equal(result.metres,6)
})

test('Separate distance and capacity gaps, including split groups',()=>{
  const result=allocateCooling([[10,20],[Infinity,Infinity]],[5,3],[2,1])
  assert.equal(result.seated,3)
  assert.equal(result.full,2)
  assert.equal(result.far,3)
  assert.equal(result.metres,40)
  assert.deepEqual(result.loads,[2,1])
})

test('All small two-center networks agree with exhaustive assignment',()=>{
  for(let code=0;code<81;code++){
    const costs=[0,1].map(i=>[0,1].map(j=>[1,3,Infinity][Math.floor(code/3**(i*2+j))%3]))
    const result=allocateCooling(costs,[1,1],[1,1])
    const scores=[]
    for(const a of [-1,0,1])for(const b of [-1,0,1]){
      if(a>=0&&a===b)continue
      const distance=(costs[0][a]??0)+(costs[1][b]??0)
      if(Number.isFinite(distance))scores.push([(a>=0)+(b>=0),distance])
    }
    scores.sort((a,b)=>b[0]-a[0]||a[1]-b[1])
    assert.deepEqual([result.seated,result.metres],scores[0])
  }
})

test('Bengaluru pop-up rankings, outage and walking limits reconcile',()=>{
  const net=buildNetwork(data)
  for(const off of [-1,12]){
    const s=coolingStudy(net,{hour:14,speed:4,minutes:15,seats:70,off})
    assert.equal(s.ranked.length,20)
    assert.ok(s.ranked[0].seated>=s.base.seated)
    for(const result of [s.base,...s.ranked]){
      assert.equal(result.seated+result.full+result.far,s.demand.reduce((a,b)=>a+b))
      assert.ok(result.loads.every(n=>n<=70))
      assert.ok(!result.hubs.includes(off))
      result.flows.forEach((row,i)=>row.forEach((n,j)=>{
        if(n)assert.ok(net.paths[result.hubs[j]][net.demand[i]]<=1000)
      }))
    }
  }
})
