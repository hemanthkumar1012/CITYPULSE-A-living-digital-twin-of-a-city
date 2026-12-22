import {buildNetwork,optimize,roadIndex,roadSearch,coolingDay,coolingRisk} from '../model.js'
import data from '../bengaluru.json' with {type:'json'}
import {initial,simulate,siteStudy,regionalBase} from '../model.js'
const net=buildNetwork(data)
const workloads=[
  ['Cooling closure drill, 126 cases',()=>coolingRisk(net,{hour:14,speed:4,minutes:10,seats:70,flex:25})],
  ['Cooling day, 20 sites and 25% flexible capacity',()=>coolingDay(net,{speed:3,minutes:10,seats:40,off:-1,flex:25})],
  ['Bengaluru road impact index + 276 pairs at 18 km/h',()=>roadSearch(roadIndex(data,net,18),2)],
  ['4,943 hospital combinations across three weather conditions',()=>siteStudy(regionalBase,8)],
  ['Bengaluru graph + 25 shortest-path tables',()=>buildNetwork(data)],
  ['Search 2,024 triples',()=>optimize(net,3,18,'within')],
  ['Port Azure 08:00 snapshot',()=>simulate(initial,8)]
]
console.log(process.version,process.platform,process.arch,'| 2 warmups, 20 samples | milliseconds')
for(const [name,run] of workloads){
  run();run()
  const times=Array.from({length:20},()=>{
    const start=performance.now()
    run()
    return performance.now()-start
  }).sort((a,b)=>a-b)
  console.log(name,'median',((times[9]+times[10])/2).toFixed(2),'p95',times[18].toFixed(2))
  if(times[18]>5000)process.exitCode=1
}
