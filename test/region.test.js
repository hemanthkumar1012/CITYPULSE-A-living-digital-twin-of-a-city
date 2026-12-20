import test from 'node:test'
import assert from 'node:assert/strict'
import {region,regionalBase,simulate,edit,encode,decode,spend,dayProfile,validDay} from '../model.js'

test('Regional totals reconcile across 16 districts and eight crossings',()=>{
  const {nodes,roads,demand}=region()
  assert.equal(nodes.length,1600)
  assert.equal(roads.length,3088)
  assert.equal(roads.filter(([a,b])=>nodes[a].x===0&&nodes[b].x===10).length,8)
  assert.equal(demand.flat().length,38400)
  const result=simulate(regionalBase,8)
  assert.equal(result.zones.length,16)
  for(const k of ['trips','blocked'])assert.equal(result.zones.reduce((a,z)=>a+z[k],0),result[k])
  assert.equal(result.zones.reduce((a,z)=>a+z.covered,0)/384,result.metrics.access)
  assert.ok(result.response.every(Number.isFinite))
  assert.equal(result.blocked,0)
})

test('Weather slows roads, a new hospital reaches Airport and links replay',()=>{
  const baseline=simulate(regionalBase,8)
  const expanded=edit(regionalBase,'health',1405)
  assert.equal(baseline.metrics.access,55.625)
  assert.equal(simulate(expanded,8).metrics.access,63.5)
  const plan={...expanded,weather:'storm'}
  assert.ok(simulate(plan,8).metrics.travel>baseline.metrics.travel)
  assert.deepEqual(decode(encode(plan,480)).plan,plan)
  assert.equal(decode('r.snow.480'),null)
  assert.equal(decode('480.health-1405'),null)
  const samples=dayProfile(plan)
  assert.ok(validDay(samples))
  assert.equal(samples[8].base.travel,simulate({...regionalBase,weather:'storm'},8).metrics.travel)
})

test('Regional budget, occupied sites and disconnected trips',()=>{
  let plan=regionalBase
  assert.equal(typeof edit(plan,'health',205),'string')
  for(let i=0;i<200;i++)plan=edit(plan,'closed',i)
  assert.equal(spend(plan),400)
  assert.deepEqual(decode(encode(plan,0)).plan,plan)
  assert.equal(typeof edit(plan,'closed',200),'string')
  const result=simulate(plan,8)
  assert.ok(result.blocked>0)
  assert.ok(Object.values(result.metrics).every(Number.isFinite))
})
