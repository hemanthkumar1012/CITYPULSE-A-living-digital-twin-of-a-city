import test from 'node:test'
import assert from 'node:assert/strict'
import {regionalBase,region,simulate,edit,spend,encode,decode,siteStudy,rankSites,sitePlan} from '../model.js'

const study=siteStudy(regionalBase,8)
test('Enumerate distinct feasible sets, excluding occupied sites',()=>{
  assert.equal(study.sites.length,15)
  assert.equal(rankSites(study,2,'clear').length,105)
  assert.equal(rankSites(study,5,'storm').length,3003)
  assert.equal(new Set(study.plans.map(p=>p.mask)).size,study.plans.length)
  assert.equal(rankSites(study,2,'fair',1).length,14)
  assert.equal(rankSites(study,1,'fair',3).length,0)
  assert.throws(()=>siteStudy(regionalBase,24))
})

test('Every single hospital matches an independent full simulation in all conditions',()=>{
  for(const p of rankSites(study,1,'clear')){
    const plan=sitePlan(regionalBase,study.sites,p.mask)
    for(const weather of ['clear','rain','storm']){
      const full=simulate({...plan,weather},8)
      assert.deepEqual(p[weather],full.zones.map(z=>z.covered))
    }
  }
})

test('Five-site recommendations reproduce after a closure, metro and link replay',()=>{
  const plan=edit(edit(regionalBase,'closed',1367),'metro',10)
  const result=siteStudy(plan,17.5)
  for(const goal of ['clear','rain','storm','fair']){
    const ranked=rankSites(result,5,goal)
    const best=ranked[0]
    const applied=sitePlan(plan,result.sites,best.mask)
    assert.equal(spend(applied),177)
    const replay=decode(encode(applied,1050)).plan
    for(const weather of ['clear','rain','storm']){
      const full=simulate({...replay,weather},17.5)
      assert.deepEqual(best[weather],full.zones.map(z=>z.covered))
    }
    if(goal!=='fair')assert.ok(ranked.every(p=>p.totals[goal]<=best.totals[goal]))
    else assert.ok(ranked.every(p=>Math.min(...p.storm)<=Math.min(...best.storm)))
  }
})

test('Existing investment limits the search and occupied sites cannot be applied',()=>{
  let plan=regionalBase
  for(let i=0;i<15;i++)plan=edit(plan,'metro',i)
  assert.equal(siteStudy(plan,8).plans.length,0)
  assert.throws(()=>sitePlan(plan,region().sites,1))
  assert.throws(()=>sitePlan(regionalBase,region().sites,1))
})
