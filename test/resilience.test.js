import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../bengaluru.json' with {type:'json'}
import {buildNetwork,outageCoverage,withoutRoad,report,nearestRoad,optimize,evaluate,traceService} from '../model.js'
const net=buildNetwork(data)
test('route geometry reaches the selected point, excluding failed hubs and closed links',()=>{
  const closed=withoutRoad(data,net,2194)
  const [a,b]=data.links[2194]
  const trace=traceService(closed,[7,8],18,8,80)
  assert.notEqual(trace.hub,8)
  assert.equal(trace.route[0],net.sites[trace.hub])
  assert.equal(trace.route.at(-1),net.demand[80])
  assert.equal(trace.minutes,evaluate(closed,[7,8],18,8).times[80])
  for(const [i,v] of trace.route.entries())if(i)assert.ok(![a,b].includes(v)||![a,b].includes(trace.route[i-1]))
  assert.equal(traceService(net,[],18,12,0),null)
})

test('coverage loss matches independent rerouting for each failed hub',()=>{
  for(const chosen of [[],[8],[7,8],[1,8,23]]){
    for(const speed of [12,18,24]){
      const outage=outageCoverage(net,chosen,speed)
      for(const row of outage.cases)assert.equal(row.served,evaluate(net,chosen,speed,row.hub).within)
      assert.ok(outage.backup<=outage.worst)
    }
  }
})
test('independent enumeration confirms the worst-case optimum across 276 pairs',()=>{
  const result=optimize(net,2,18,'robust')
  let max=0
  for(let i=0;i<25;i++)for(let j=0;j<i;j++){
    if(i===12||j===12)continue
    const score=Math.min(...[12,i,j].map(v=>evaluate(net,[i,j],18,v).within))
    max=Math.max(max,score)
  }
  assert.equal(max,61)
  assert.deepEqual(result.chosen,[7,8])
  assert.equal(outageCoverage(net,result.chosen,18).worst,max)
  assert.deepEqual(result.choices.map(p=>[p.served,p.worst]),[[89,59],[87,60],[72,61]])
})
test('a road closure preserves site identities while changing paths',()=>{
  const closed=withoutRoad(data,net,2194)
  assert.deepEqual(closed.sites,net.sites)
  assert.deepEqual(closed.demand,net.demand)
  assert.equal(evaluate(net,[7,8],18).within,72)
  assert.equal(evaluate(closed,[7,8],18).within,71)
  assert.throws(()=>withoutRoad(data,net,-1))
})
test('nearest segment includes endpoints and ignores distant clicks',()=>{
  const d={points:[[0,0],[0,100],[100,0]],links:[[0,1],[0,2]]}
  assert.equal(nearestRoad(d,0,100),0)
  assert.equal(nearestRoad(d,60,10),1)
  assert.equal(nearestRoad(d,400,400),-1)
})
test('CSV contains every outage at each speed and the active road',()=>{
  const lines=report(net,[7,8],null).trim().split('\r\n')
  assert.equal(lines.length,13)
  assert.ok(lines.includes('18,none,H+I,I,61,144'))
  assert.match(report(withoutRoad(data,net,2194),[7,8],2194),/18,2194,H\+I,none,71,144/)
})
