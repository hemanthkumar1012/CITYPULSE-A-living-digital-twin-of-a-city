import test from 'node:test'
import assert from 'node:assert/strict'
import {allocateCooling,coolingStudy,coolingDay,buildNetwork,coolingHubs,coolingRisk} from '../model.js'
import data from '../bengaluru.json' with {type:'json'}

test('Closure ranking protects the least served case across all 20 sites',()=>{
  const net=buildNetwork(data)
  const settings={speed:4,minutes:10,hour:14,seats:70,flex:25,off:12}
  const {base,normalId,sites}=coolingRisk(net,settings)
  assert.equal(sites.length,20)
  assert.equal(normalId,24)
  assert.equal(sites[0].id,2)
  assert.equal(sites[0].normal.seated,420)
  assert.equal(sites[0].worst.seated,346)
  assert.equal(sites.find(p=>p.id===normalId).worst.seated,340)
  assert.equal(base.worst.seated,280)
  for(const site of [base,...sites]){
    assert.deepEqual(site.rows.map(r=>r.off),[-1,...coolingHubs])
    assert.equal(site.worst.seated,Math.min(...site.rows.slice(1).map(r=>r.seated)))
    assert.equal(site.gaps.reduce((n,v)=>n+v,0),site.rows.slice(1).reduce((n,r)=>n+r.far+r.full,0))
  }
  for(const off of [-1,...coolingHubs]){
    const study=coolingStudy(net,{...settings,off})
    for(const site of [base,...sites]){
      const row=site.rows.find(r=>r.off===off)
      const expected=site.id<0?study.base:study.ranked.find(s=>s.id===site.id)
      for(const key of ['seated','metres','far','full'])assert.equal(row[key],expected[key])
      assert.deepEqual(row.losses,expected.flows.map((flows,i)=>Math.max(0,site.baseline[i]-flows.reduce((a,b)=>a+b,0))))
      assert.ok(row.losses.reduce((a,b)=>a+b,0)>=site.normal.seated-row.seated)
    }
  }
})

test('Day ranking keeps one site, reconciles every hour and enforces the seat budget',()=>{
  const net=buildNetwork(data)
  const options={speed:3,minutes:10,seats:40,off:-1,flex:25}
  const day=coolingDay(net,options)
  assert.equal(day.length,20)
  for(const p of day){
    assert.equal(p.rows.length,11)
    assert.equal(p.seated,p.rows.reduce((sum,r)=>sum+r.seated,0))
    assert.ok(p.seated<=day[0].seated)
    assert.deepEqual(p.rows.map(r=>r.hour),Array.from({length:11},(_,i)=>i+9))
  }
  const study=coolingStudy(net,{...options,hour:14})
  assert.equal(study.base.fixed.seated,179)
  assert.equal(study.base.seated,189)
  assert.equal(study.base.moves,10)
  for(const p of study.ranked){
    assert.equal(day.find(d=>d.id===p.id).rows[5].seated,p.seated)
    assert.equal(p.capacity.reduce((a,b)=>a+b),240)
    assert.ok(p.capacity.every(n=>n>=30&&n<=50))
    assert.equal(p.transfers.reduce((sum,t)=>sum+t.count,0),p.moves)
  }
})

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

test('Flexible seats match exhaustive feasible layouts without creating capacity',()=>{
  for(const costs of [[[1,Infinity],[2,3]],[[1,2],[Infinity,4]],[[5,1],[4,2]],[[2,2],[2,2]]]){
    for(const demand of [[6,1],[2,7],[2,1],[4,4]]){
      const expected=[-2,-1,0,1,2].map(n=>({...allocateCooling(costs,demand,[4+n,4-n]),moves:Math.abs(n)}))
        .sort((a,b)=>b.seated-a.seated||a.metres-b.metres||a.moves-b.moves)[0]
      const actual=allocateCooling(costs,demand,[4,4],50)
      assert.equal(actual.seated,expected.seated)
      assert.equal(actual.metres,expected.metres)
      assert.equal(actual.moves,expected.moves)
      assert.equal(actual.capacity.reduce((a,b)=>a+b),8)
      assert.ok(actual.loads.every((n,i)=>n<=actual.capacity[i]))
    }
  }
  assert.throws(()=>allocateCooling([[1]],[5],[4],99))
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
