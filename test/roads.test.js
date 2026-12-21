import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../bengaluru.json' with {type:'json'}
import {graphOf,distances,buildNetwork,withoutRoad,evaluate,roadIndex,roadImpact,roadSearch} from '../model.js'

test('Equal detours, parallel links, bridges and overlapping catchments match brute force',()=>{
  const sample={points:[[0,0],[100,100],[100,-100],[200,0],[300,0],[400,0],[800,0]],
    links:[[0,1],[1,3],[0,2],[2,3],[3,4],[4,5],[4,5]]}
  const net={sites:[5,...Array(12).fill(0)],demand:[0,1,2,3,4,5,6]}
  const index=roadIndex(sample,net,12)
  for(const hubs of [[],[0]]){
    const impact=roadImpact(index,hubs)
    for(let i=0;i<sample.links.length;i++){
      const direct=evaluate(withoutRoad(sample,net,i),hubs,12)
      assert.equal(impact.served-(impact.losses[i]?.length||0),direct.within)
    }
  }
  assert.deepEqual(roadImpact(index,[]).losses[4],[5,6])
  assert.equal(roadImpact(index,[0]).worst,6)
})

test('Bengaluru search and closure rankings reproduce independently',()=>{
  const net=buildNetwork(data)
  const index=roadIndex(data,net,18)
  const results=roadSearch(index,2)
  assert.equal(results.length,276)
  assert.deepEqual(results[0].chosen,[8,16])
  assert.equal(results[0].worst,82)
  assert.equal(results[0].served,88)
  const current=roadImpact(index,[8,23])
  assert.equal(current.served,89)
  assert.equal(current.worst,75)
  assert.equal(current.roads.length,378)
  assert.equal(current.roads[0],3371)
  const plans=[[8,23],[7,8],results[0].chosen]
  const cases=new Set([0,2194,5527,...plans.map(ids=>roadImpact(index,ids).roads[0])])
  for(const id of cases){
    const closed=withoutRoad(data,net,id)
    for(const hubs of plans){
      const expected=evaluate(closed,hubs,18)
      const impact=roadImpact(index,hubs)
      assert.equal(impact.served-(impact.losses[id]?.length||0),expected.within)
    }
  }
  assert.ok(results.every(p=>p.worst<=results[0].worst))
  assert.throws(()=>roadSearch(index,4))
  assert.throws(()=>roadIndex(data,net,0))
})

test('All single-edge failures on a grid match independent full rerouting at each speed',()=>{
  const grid={points:[],links:[]}
  for(let i=0;i<36;i++){
    grid.points.push([i%6*300,Math.floor(i/6)*300])
    if(i%6)grid.links.push([i-1,i])
    if(i>=6&&i!==16&&i!==17)grid.links.push([i-6,i])
  }
  const net={sites:[0,35,5,30,3,12,23,20,8,11,14,18,21],demand:grid.points.map((_,i)=>i)}
  for(const speed of [12,18,24]){
    const index=roadIndex(grid,net,speed)
    const graph=graphOf(grid)
    const original={...net,paths:net.sites.map(site=>distances(graph,site))}
    for(const id of grid.links.keys()){
      const closed=withoutRoad(grid,net,id)
      for(const chosen of [[],[0],[1,2],[3,4,5]]){
        const before=evaluate(original,chosen,speed)
        const after=evaluate(closed,chosen,speed)
        const lost=before.times.flatMap((t,i)=>t<=5&&after.times[i]>5?[i+1]:[])
        assert.deepEqual(roadImpact(index,chosen).losses[id]||[],lost)
      }
    }
  }
})
