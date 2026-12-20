import test from 'node:test'
import assert from 'node:assert/strict'
import handler from '../api/day.js'
import {savedPlans,simulate,validDay,decode} from '../model.js'

function run(plan,method='GET'){
  const res={
    status(code){this.code=code;return this},
    setHeader(){},
    json(data){return {data,code:this.code}}
  }
  return handler({method,query:{plan}},res)
}
test('daily service rejects malformed and over-budget input before simulation',()=>{
  assert.equal(run('0','POST').code,405)
  for(const code of [null,'','1440','0.health-1.health-1','0.health-1.health-2.health-3.health-4','0.closed-999','0'.repeat(705)])
    assert.equal(run(code).code,400)
})
test('hourly API matches the live engine and returns complete finite samples',()=>{
  const plan='0.closed-111.metro-62.health-72'
  const {code,data}=run(plan)
  assert.equal(code,200)
  assert.ok(validDay(data.rows))
  const expected=simulate(decode(plan).plan,8)
  assert.equal(data.rows[8].current.travel,expected.metrics.travel)
  assert.equal(data.rows[8].current.trips,expected.trips)
  assert.ok(!validDay(data.rows.slice(1)))
  assert.ok(!validDay([...data.rows.slice(0,23),{}]))
})
test('plan library accepts valid local plans, ignores corrupt entries and limits storage',()=>{
  const entries=[{name:'Morning',link:'#480.closed-111'},{name:'Night',link:'?lab=&goal=robust&sites=HI'}]
  assert.deepEqual(savedPlans('invalid'),[])
  assert.deepEqual(savedPlans(JSON.stringify([...entries,{name:'bad',link:'#1500'},{name:'bad',link:'https://example.com'}])),entries)
  assert.equal(savedPlans(JSON.stringify(Array(40).fill(entries[0]))).length,25)
})
