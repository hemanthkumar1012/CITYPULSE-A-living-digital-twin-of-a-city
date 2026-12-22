export const N=11, pop=2400, id=(x,z)=>z*N+x
export const nodes=Array.from({length:N*N},(_,i)=>({x:(i%N-5)*10,z:(Math.floor(i/N)-5)*10}))
export const roads=[]
for(let i=0;i<nodes.length;i++){
  if(i%N<10 && (i%N!==5 || [2,5,8].includes(Math.floor(i/N)))) roads.push([i,i+1])
  if(i<110) roads.push([i,i+N])
}
export const initial={closed:[],metro:[id(3,6),id(7,3)],health:[id(4,3)],parks:[]}
export const cost={closed:2,metro:25,health:30,parks:8}
export function spend(plan){
  const seed=plan.regional?regionalBase:initial
  return Object.keys(cost).reduce((v,k)=>v+cost[k]*(plan[k].length-seed[k].length),0)
}
export function edit(plan,tool,i){
  const network=plan.regional?region():{nodes,roads}
  if(!Object.hasOwn(cost,tool)||!Number.isInteger(i)||!(tool==='closed'?network.roads:network.nodes)[i])return 'Choose a valid site'
  if(tool==='closed' ? plan.closed.includes(i) : ['metro','health','parks'].some(k=>plan[k].includes(i)))return 'Site already in use'
  if(spend(plan)+cost[tool]>(plan.regional?400:100))return 'Budget exceeded. Undo an edit first.'
  return {...plan,[tool]:[...plan[tool],i]}
}
export function rng(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
const rand=rng(456)
const residents=Array.from({length:pop},()=>{
  const home=Math.floor(rand()*121)
  const work=rand()<.7?id(3+Math.floor(rand()*5),3+Math.floor(rand()*5)):Math.floor(rand()*121)
  return [home,work,rand()]
})
// Dense Dijkstra tables. Compute once per origin and share across residents.
function routes(graph){
  return graph.map((_,start)=>{
    const d=graph.map(()=>Infinity),via=[],seen=[]
    d[start]=0
    for(let k=0;k<graph.length;k++){
      let u=-1
      for(let i=0;i<graph.length;i++)if(!seen[i] && (u<0||d[i]<d[u]))u=i
      if(!isFinite(d[u]))break
      seen[u]=true
      for(const [v,t,e] of graph[u])if(d[u]+t<d[v]){
        d[v]=d[u]+t;via[v]=[u,e]
      }
    }
    return {d,via}
  })
}
export function simulate(plan,hour){
  if(plan.regional)return regionSimulation(plan,hour)
  const peak=Math.exp(-(((hour-8.5)/2)**2))+Math.exp(-(((hour-17.5)/2.5)**2))
  const trips=residents.filter(([a,b,p])=>a!==b && p<.15+.54*peak)
  let load=roads.map(()=>0),times,rail,road,minutes,blocked,graph
  for(let pass=0;pass<3;pass++){
    graph=nodes.map(()=>[])
    roads.forEach(([a,b],i)=>{
      if(plan.closed.includes(i))return
      const t=1.8*(1+Math.min(4,(load[i]/70)**2))
      graph[a].push([b,t,i]);graph[b].push([a,t,i])
    })
    if(pass===2)road=routes(graph)
    for(const a of plan.metro)for(const b of plan.metro)if(a!==b){
      graph[a].push([b,2+Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z)*.05,-1])
    }
    times=routes(graph)
    let next=load.map(()=>0)
    minutes=rail=blocked=0
    for(const [a,b] of trips){
      const s=times[hour<14?a:b]
      let v=hour<14?b:a,train=false
      if(!isFinite(s.d[v])){blocked++;continue}
      minutes+=s.d[v]
      while(s.via[v]){
        const [u,e]=s.via[v]
        if(e<0)train=true
        else next[e]++
        v=u
      }
      if(train)rail++
    }
    load=next.map((x,i)=>pass? .55*x+.45*load[i]:x)
  }
  const response=road.map(s=>Math.min(...plan.health.map(n=>s.d[n]))*.72+1)
  const access=residents.filter(([home])=>response[home]<=10).length
  const emissions=load.map((v,i)=>v*(1+(v/100)**2)*.085*(plan.parks.some(p=>roads[i].includes(p))?.65:1))
  const dispatch=road.map((s,i)=>{
    if(!isFinite(response[i]))return []
    let v=plan.health.reduce((a,b)=>s.d[a]<s.d[b]?a:b)
    const path=[v]
    while(v!==i){v=s.via[v][0];path.push(v)}
    return path
  })
  return {load,response,dispatch,emissions,blocked,trips:trips.length,metrics:{
    travel:minutes/Math.max(1,trips.length-blocked),access:100*access/pop,
    transit:100*rail/trips.length,air:emissions.reduce((a,b)=>a+b,0)/100,
    water:pop*(4+peak*3)+plan.parks.length*110+plan.health.length*290,
    power:pop*(.32+peak*.18)+plan.metro.length*75+plan.health.length*140
  }}
}

export function encode(plan,minute){
  const seed=plan.regional?regionalBase:initial
  const entries=Object.keys(cost).flatMap(k=>plan[k].slice(seed[k].length).map(i=>k+'-'+i))
  return (plan.regional?'r.'+plan.weather+'.':'')+[minute,...entries].join('.')
}

// The initial network never changes, so reuse its deterministic hourly samples.
const dayCache=new Map()
export function dayProfile(plan){
  const basePlan=plan.regional?{...regionalBase,weather:plan.weather}:initial
  const id=plan.weather||'classic'
  if(!dayCache.has(id))dayCache.set(id,[])
  const dayBase=dayCache.get(id)
  function sample(p,h){
    const {metrics,blocked,trips}=simulate(p,h)
    return {...metrics,blocked,trips}
  }
  const pristine=spend(plan)===0
  return Array.from({length:24},(_,h)=>{
    const base=dayBase[h]??=sample(basePlan,h)
    return {hour:h,base,current:pristine?base:sample(plan,h)}
  })
}

export function validDay(rows){
  return Array.isArray(rows)&&rows.length===24&&rows.every((r,h)=>r?.hour===h&&
    [r.base,r.current].every(m=>['travel','access','transit','air','water','power','trips','blocked'].every(k=>
      Number.isFinite(m?.[k])&&m[k]>=0)))
}

export function savedPlans(raw){
  try{
    const list=JSON.parse(raw)
    if(!Array.isArray(list))return []
    return list.filter(item=>typeof item?.name==='string'&&item.name.length<=50&&
      typeof item.link==='string'&&item.link.length<=3200&&
      ((item.link.startsWith('#')&&decode(item.link.slice(1)))||
      /^\?lab(?:[=&][A-Za-z0-9%&=+-]*)?$/.test(item.link))).slice(0,25)
  }catch{return []}
}
export function decode(code){
  if(typeof code!=='string'||code.length>3100)return null
  let plan=initial
  if(code.startsWith('r.')){
    const match=/^r\.(clear|rain|storm)\./.exec(code)
    if(!match)return null
    plan={...regionalBase,weather:match[1]}
    code=code.slice(match[0].length)
  }
  const [start,...steps]=code.split('.')
  if(!/^\d{1,4}$/.test(start)||+start>=1440||steps.length>(plan.regional?200:50))return null
  const history=[]
  for(const step of steps){
    if(!/^[a-z]+-\d+$/.test(step))return null
    const [tool,index]=step.split('-')
    const next=edit(plan,tool,+index)
    if(typeof next==='string')return null
    history.push(plan)
    plan=next
  }
  return {minute:+start,plan,history}
}

// Exact facility placement for a finite shortlist on the bundled street graph.
export function graphOf({points,links}){
  const g=points.map(()=>[])
  for(const [id,[a,b]] of links.entries()){
    const length=Math.hypot(points[a][0]-points[b][0],points[a][1]-points[b][1])
    g[a].push([b,length,id])
    g[b].push([a,length,id])
  }
  return g
}

export function distances(g,root,previous,edge){
  const d=new Float64Array(g.length).fill(Infinity)
  d[root]=0
  const heap=[[0,root]]
  while(heap.length){
    const [cost,u]=heap[0],tail=heap.pop()
    if(heap.length){
      let i=0
      while(i*2+1<heap.length){
        let c=i*2+1
        if(c+1<heap.length && heap[c+1][0]<heap[c][0])c++
        if(heap[c][0]>=tail[0])break
        heap[i]=heap[c];i=c
      }
      heap[i]=tail
    }
    if(cost!==d[u])continue
    for(const [v,len,index] of g[u]){
      const x=cost+len
      if(x>=d[v])continue
      d[v]=x
      if(previous)previous[v]=u
      if(edge)edge[v]=index
      let j=heap.length
      while(j>0 && heap[(j-1)>>1][0]>x){
        heap[j]=heap[(j-1)>>1];j=(j-1)>>1
      }
      heap[j]=[x,v]
    }
  }
  return d
}

// The regional grid has its own identifiers. Legacy Port Azure links stay unscaled.
export const districts=['Northpoint','Juniper Hills','Observatory','Eastgate','Westhaven','Old Port','Civic Centre','Foundry','Brookfield','Canal District','Marina','Orchard','Airport','Southbank','Harbor South','Lakeside']
let world
export function region(){
  if(world)return world
  const points=Array.from({length:1600},(_,i)=>({
    x:(i%40-19)*10,z:(Math.floor(i/40)-19)*10,district:Math.floor(i/400)*4+Math.floor(i%40/10)
  }))
  const links=[]
  for(let i=0;i<1600;i++){
    if(i%40!==39&&(i%40!==19||Math.floor(i/40)%5===2))links.push([i,i+1])
    if(i<1560)links.push([i,i+40])
  }
  const sites=districts.map((_,i)=>(Math.floor(i/4)*10+5)*40+i%4*10+5)
  const random=rng(382)
  const demand=points.map(()=>Array.from({length:24},random))
  world={nodes:points,roads:links,sites,demand}
  return world
}

export const regionalBase={regional:true,weather:'clear',closed:[],metro:[205,626,983,1434],
  health:[210,232,613,984,1029,1391],parks:[]}

export function regionSimulation(plan,hour){
  return regionalSnapshot(plan,hour,false)
}

function regionalSnapshot(plan,hour,roadsOnly){
  const {nodes,roads,sites,demand}=region()
  const weather={clear:1,rain:1.3,storm:1.7}[plan.weather]
  const peak=Math.exp(-(((hour-8.5)/2)**2))+Math.exp(-(((hour-17.5)/2.5)**2))
  const zones=districts.map((name,i)=>({name,center:sites[i],trips:0,minutes:0,blocked:0,covered:0,rail:0,exposure:0}))
  const jobs=[0,3,5,6,9,11,12,14].map(i=>sites[i])
  const active=demand.map(group=>group.reduce((sum,p)=>sum+(p<.12+.55*peak?1:0),0))
  let load=roads.map(()=>0),dispatch,response,trips,blocked,rail,minutes
  const closed=new Set(plan.closed)
  for(let pass=0;pass<2;pass++){
    const graph=nodes.map(()=>[])
    roads.forEach(([a,b],i)=>{
      if(closed.has(i))return
      const t=1.24*weather*(1+Math.min(2,(load[i]/620)**2))
      graph[a].push([b,t,i]);graph[b].push([a,t,i])
    })
    if(pass===1){
      if(roadsOnly)return graph
      // A virtual source connects to all hospitals. Never use metro for an ambulance.
      const previous=[]
      const g=graph.concat([plan.health.map(i=>[i,0])])
      response=Array.from(distances(g,nodes.length,previous)).slice(0,-1).map(responseMinutes)
      dispatch=nodes.map((_,i)=>{
        if(!Number.isFinite(response[i]))return []
        const path=[i]
        while(previous[i]!==nodes.length){i=previous[i];path.push(i)}
        return path.reverse()
      })
    }
    for(const a of plan.metro)for(const b of plan.metro)if(a!==b){
      graph[a].push([b,3+Math.hypot(nodes[a].x-nodes[b].x,nodes[a].z-nodes[b].z)*.032,-1])
    }
    const tables=jobs.map(job=>{
      const prev=[],edge=[]
      const time=distances(graph,job,prev,edge)
      return {time,prev,edge}
    })
    trips=blocked=rail=minutes=0
    const next=roads.map(()=>0)
    nodes.forEach((node,i)=>{
      const zone=zones[node.district]
      if(pass&&response[i]<=10)zone.covered+=24
      const n=active[i]
      // Group residents by common origin and destination to reuse shortest paths.
      const local=Math.floor(node.district/4)*2+(node.district%4>=2?1:0)
      for(const [dest,count] of [[local,Math.ceil(n*.6)],[(i*17+3)%8,Math.floor(n*.4)]]){
        if(!count||i===jobs[dest])continue
        const {time,prev,edge}=tables[dest]
        trips+=count
        if(pass)zone.trips+=count
        if(!Number.isFinite(time[i])){
          blocked+=count
          if(pass)zone.blocked+=count
          continue
        }
        let train=false
        for(let u=i;prev[u]!==undefined;u=prev[u]){
          if(edge[u]===-1)train=true
          else next[edge[u]]+=count
        }
        if(train){rail+=count;if(pass)zone.rail+=count}
        minutes+=time[i]*count
        if(pass)zone.minutes+=time[i]*count
      }
    })
    load=next
  }
  const trees=new Set(plan.parks)
  const emissions=load.map((v,i)=>{
    const [a,b]=roads[i]
    const e=v*(1+Math.min(4,(v/620)**2))*.022*(trees.has(a)||trees.has(b)?.5:1)
    for(const k of [a,b])zones[nodes[k].district].exposure+=e/2
    return e
  })
  const covered=zones.reduce((a,v)=>a+v.covered,0)
  for(const zone of zones){
    zone.access=100*zone.covered/2400
    zone.travel=zone.minutes/Math.max(1,zone.trips-zone.blocked)
    zone.transit=100*zone.rail/Math.max(1,zone.trips)
  }
  return {zones,load,response,dispatch,emissions,blocked,trips,metrics:{
    travel:minutes/Math.max(1,trips-blocked),access:100*covered/38400,
    transit:100*rail/Math.max(1,trips),air:emissions.reduce((a,b)=>a+b,0)/100,
    water:38400*(4+peak*3)+plan.parks.length*110+plan.health.length*290,
    power:38400*(.32+peak*.18)+plan.metro.length*75+plan.health.length*140
  }}
}

export function buildNetwork(data){
  const g=graphOf(data)
  const junctions=g.flatMap((adj,i)=>adj.length>=3?[i]:[])
  function grid(n){
    const sites=[]
    const unused=new Set(junctions)
    for(let i=0;i<n*n;i++){
      const x=(i%n+.5)*3143/n,y=(Math.floor(i/n)+.5)*3002/n
      let best,score=Infinity
      for(const v of unused){
        const [a,b]=data.points[v],square=(a-x)**2+(b-y)**2
        if(square<score){score=square;best=v}
      }
      if(best!==undefined){unused.delete(best);sites.push(best)}
    }
    return sites
  }
  const sites=grid(5),demand=grid(12)
  const paths=sites.map(i=>distances(g,i))
  return {sites,demand,paths,graph:g}
}

export function evaluate(net,chosen,speed,offline=-1){
  const times=net.demand.map(v=>{
    let nearest=offline===12?Infinity:net.paths[12][v]
    for(const i of chosen)if(i!==offline)nearest=Math.min(nearest,net.paths[i][v])
    return 1+nearest*.06/speed
  })
  const rank=[...times].sort((a,b)=>a-b)
  return {times,mean:times.reduce((a,b)=>a+b,0)/times.length,
    p90:rank[Math.ceil(.9*rank.length)-1],within:times.filter(t=>t<=5).length}
}

export function optimize(net,count,speed,objective){
  if(![1,2,3].includes(count)||!['within','p90','mean','robust'].includes(objective)||![12,18,24].includes(speed))
    throw Error('Unsupported planning parameters')
  let best=null,tested=0
  const frontier=new Map()
  function search(start,chosen){
    if(chosen.length<count){
      for(let i=start;i<net.sites.length;i++)if(i!==12)search(i+1,[...chosen,i])
      return
    }
    const m=evaluate(net,chosen,speed)
    tested++
    const worst=outageCoverage(net,chosen,speed).worst
    const prev=frontier.get(m.within)
    if(!prev||prev.worst<worst||(prev.worst===worst&&m.mean<prev.mean))
      frontier.set(m.within,{chosen,worst,served:m.within,mean:m.mean})
    const score=objective==='robust'?-worst:
      objective==='within'?-m.within:m[objective]
    if(!best||score<best.score||(score===best.score&&m.mean<best.mean))best={score,mean:m.mean,chosen}
  }
  search(0,[])
  let high=-1
  const choices=[...frontier.values()].sort((a,b)=>b.served-a.served).filter(p=>{
    if(p.worst<=high)return false
    high=p.worst
    return true
  })
  return {tested,chosen:best.chosen,choices}
}

// Each point either has backup service, depends on exactly one hub or is unserved.
export function outageCoverage(net,chosen,speed){
  const hubs=[12,...chosen]
  const losses=hubs.map(()=>0)
  let served=0
  for(const v of net.demand){
    let first=-1
    for(let j=0;j<hubs.length;j++){
      if(1+net.paths[hubs[j]][v]*.06/speed>5)continue
      if(first!==-1){first=-2;break}
      first=j
    }
    if(first!==-1)served++
    if(first>=0)losses[first]++
  }
  const cases=hubs.map((hub,i)=>({hub,served:served-losses[i]}))
  return {served,cases,worst:served-Math.max(...losses),backup:served-losses.reduce((s,n)=>s+n,0)}
}

// Preserve the published IDs and snapped grid even when an edge disappears.
export function withoutRoad(data,net,index){
  if(!Number.isInteger(index)||!data.links[index])throw Error('Invalid road')
  const graph=graphOf({...data,links:data.links.filter((_,i)=>i!==index)})
  return {...net,graph,paths:net.sites.map(v=>distances(graph,v))}
}

export function traceService(net,chosen,speed,offline,index){
  const v=net.demand[index]
  const hub=[12,...chosen].filter(i=>i!==offline).sort((a,b)=>net.paths[a][v]-net.paths[b][v])[0]
  if(hub===undefined||!Number.isFinite(net.paths[hub][v]))return null
  const previous=[]
  const metres=distances(net.graph,net.sites[hub],previous)[v]
  const route=[v]
  while(route.at(-1)!==net.sites[hub])route.push(previous[route.at(-1)])
  return {hub,metres,minutes:1+metres*.06/speed,route:route.reverse()}
}

// An edge outside a served point's chosen path cannot remove its coverage.
// Reroute only tree edges used by covered points, once per edge and hub.
export function roadIndex(data,net,speed,onProgress){
  if(![12,18,24].includes(speed))throw RangeError('Invalid speed')
  const graph=graphOf(data)
  const within=d=>1+d*.06/speed<=5
  const hubs=net.sites.map((root,i)=>{
    const prev=[],edge=[]
    const base=distances(graph,root,prev,edge)
    const paths=new Map()
    const failed=net.demand.map((v,j)=>{
      if(!within(base[v]))return null
      for(let u=v;u!==root;u=prev[u]){
        const id=edge[u]
        if(!paths.has(id))paths.set(id,[])
        paths.get(id).push(j)
      }
      return new Set()
    })
    // Distances outside the orphaned shortest-path subtree stay exact.
    // Seed its boundary from those distances, then solve only inside it.
    const children=graph.map(()=>[])
    const branch=new Map()
    prev.forEach((parent,v)=>{
      if(within(base[v]))children[parent].push(v)
      branch.set(edge[v],v)
    })
    const local=new Int32Array(graph.length).fill(-1)
    for(const [id,points] of paths){
      const vertices=[branch.get(id)]
      for(let k=0;k<vertices.length;k++){
        const u=vertices[k]
        local[u]=k
        vertices.push(...children[u])
      }
      const seed=[]
      const sub=vertices.map((u,k)=>{
        const adj=[]
        let best=Infinity
        for(const [v,length,road] of graph[u]){
          if(road===id)continue
          if(local[v]!==-1)adj.push([local[v],length])
          else best=Math.min(best,base[v]+length)
        }
        if(within(best))seed.push([k,best])
        return adj
      })
      sub.push(seed)
      const travel=distances(sub,vertices.length)
      for(const j of points)if(!within(travel[local[net.demand[j]]]))failed[j].add(id)
      for(const v of vertices)local[v]=-1
    }
    onProgress?.(i+1)
    return failed
  })
  return {hubs,speed,segments:data.links.length}
}

export function roadImpact(index,chosen){
  const online=[12,...chosen].map(i=>index.hubs[i])
  const losses={}
  let served=0
  for(let j=0;j<online[0].length;j++){
    const reachable=online.map(h=>h[j]).filter(Boolean)
    if(!reachable.length)continue
    served++
    // All hubs currently serving this point must lose it on the same closure.
    for(const id of reachable[0]){
      if(reachable.every(set=>set.has(id)))(losses[id]??=[]).push(j+1)
    }
  }
  const roads=Object.keys(losses).map(Number).sort((a,b)=>losses[b].length-losses[a].length||a-b)
  const worst=served-(losses[roads[0]]?.length||0)
  return {chosen,served,worst,roads,losses,totalLoss:roads.reduce((sum,id)=>sum+losses[id].length,0)}
}

export function roadSearch(index,count){
  if(![1,2,3].includes(count))throw RangeError('Invalid hub count')
  const plans=[]
  function visit(start,ids){
    if(ids.length===count){
      const {served,worst,totalLoss}=roadImpact(index,ids)
      plans.push({chosen:ids,served,worst,totalLoss})
      return
    }
    for(let i=start;i<index.hubs.length;i++)if(i!==12)visit(i+1,[...ids,i])
  }
  visit(0,[])
  return plans.sort((a,b)=>b.worst-a.worst||b.served-a.served||a.totalLoss-b.totalLoss)
}

export function nearestRoad(data,x,y){
  let best=-1,limit=90
  data.links.forEach(([a,b],i)=>{
    const [u,v]=data.points[a],dx=data.points[b][0]-u,dy=data.points[b][1]-v
    const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)))
    const distance=Math.hypot(u+t*dx-x,v+t*dy-y)
    if(distance<limit){limit=distance;best=i}
  })
  return best
}

export function report(net,chosen,road){
  const lines=['speed_kmh,closed_segment,new_hubs,offline,served_5min,demand']
  for(const k of [12,18,24]){
    const {served,cases}=outageCoverage(net,chosen,k)
    const names=chosen.map(i=>String.fromCharCode(65+i)).join('+')||'none'
    for(const row of [{hub:null,served},...cases]){
      lines.push([k,road??'none',names,row.hub===null?'none':String.fromCharCode(65+row.hub),row.served,net.demand.length].join(','))
    }
  }
  return lines.join('\r\n')+'\r\n'
}

function responseMinutes(t){return 1+.72*t}

export const conditions=['clear','rain','storm']

// Hospitals never change commute loads. Freeze each weather-specific road graph,
// then encode the centers within ten minutes of each uncovered junction as bits.
export function siteStudy(plan,hour){
  if(!plan.regional||!Number.isFinite(hour)||hour<0||hour>=24)throw RangeError('Invalid regional snapshot')
  const {nodes,sites:centers}=region()
  const sites=centers.filter(i=>typeof edit(plan,'health',i)!=='string')
  const limit=Math.min(5,sites.length,Math.floor((400-spend(plan))/cost.health))
  const tables=conditions.map(weather=>{
    const graph=regionalSnapshot({...plan,weather},hour,true)
    const base=distances(graph.concat([plan.health.map(i=>[i,0])]),nodes.length)
    const routes=sites.map(i=>distances(graph,i))
    const covered=districts.map(()=>0)
    const groups=districts.map(()=>new Map())
    nodes.forEach(({district},i)=>{
      if(responseMinutes(base[i])<=10){covered[district]+=24;return}
      let bits=0
      routes.forEach((r,j)=>{if(responseMinutes(r[i])<=10)bits|=1<<j})
      const group=groups[district]
      if(bits)group.set(bits,(group.get(bits)||0)+24)
    })
    return {weather,covered,groups:groups.map(g=>[...g])}
  })
  function evaluateSet(mask,count){
    const p={mask,count,totals:{}}
    for(const {weather,covered,groups} of tables){
      const values=covered.slice()
      for(let i=0;i<groups.length;i++){
        for(const [bits,n] of groups[i])if(bits&mask)values[i]+=n
      }
      p[weather]=values
      p.totals[weather]=values.reduce((a,b)=>a+b,0)
    }
    p.fair=p.storm.slice().sort((a,b)=>a-b)
    return p
  }
  const plans=[]
  function enumerate(start,mask,count){
    if(count)plans.push(evaluateSet(mask,count))
    if(count>=limit)return
    for(let j=start;j<sites.length;j++)enumerate(j+1,mask|(1<<j),count+1)
  }
  enumerate(0,0,0)
  return {sites,limit,plans,base:evaluateSet(0,0)}
}

// Leximin maximizes coverage in the worst-served district, then the next worst.
export function rankSites(study,count,goal,required=0){
  if(![...conditions,'fair'].includes(goal))throw RangeError('Unknown objective')
  return study.plans.filter(p=>p.count===count&&(p.mask&required)===required).sort((a,b)=>{
    if(goal==='fair'){
      for(let i=0;i<a.fair.length;i++)if(a.fair[i]!==b.fair[i])return b.fair[i]-a.fair[i]
    }else if(a.totals[goal]!==b.totals[goal])return b.totals[goal]-a.totals[goal]
    return b.totals.storm-a.totals.storm||b.totals.clear-a.totals.clear||a.mask-b.mask
  })
}

export function sitePlan(plan,sites,mask){
  if(!Number.isInteger(mask)||mask<=0||mask>=2**sites.length)throw RangeError('Invalid selection')
  return sites.reduce((next,site,j)=>{
    if(!(mask&(1<<j)))return next
    const updated=edit(next,'health',site)
    if(typeof updated==='string')throw RangeError(updated)
    return updated
  },plan)
}

// Fictional cooling centers on the existing Bengaluru candidate grid.
export const coolingHubs=[6,8,12,16,18]

// Successive shortest augmenting paths. Reverse edges allow a previous
// assignment to move, avoiding the capacity traps of nearest-first routing.
export function allocateCooling(costs,demand,capacity,flex=0){
  if(![0,10,25,50].includes(flex))throw RangeError('Invalid transfer allowance')
  const n=demand.length,m=capacity.length,source=n+m,pool=source+1,sink=pool+1
  const movable=capacity.map(n=>Math.floor(n*flex/100))
  const available=movable.reduce((a,b)=>a+b,0)
  // A whole meter of walking outweighs all possible transfer penalties.
  const scale=available+1
  const graph=Array.from({length:sink+1},()=>[])
  function edge(u,v,left,weight){
    const forward={v,left,weight,back:graph[v].length}
    graph[u].push(forward)
    const reverse={v:u,left:0,weight:-weight,back:graph[u].length-1}
    graph[v].push(reverse)
    return reverse
  }
  let far=0,total=0,seated=0,metres=0
  edge(pool,sink,available,0)
  capacity.forEach((slots,j)=>{
    edge(n+j,sink,slots-movable[j],0)
    if(movable[j]){
      edge(n+j,pool,movable[j],0)
      edge(n+j,pool,movable[j],1)
    }
  })
  const assignments=costs.map((row,i)=>{
    total+=demand[i]
    if(!row.some(Number.isFinite))far+=demand[i]
    edge(source,i,demand[i],0)
    return row.map((distance,j)=>Number.isFinite(distance)?edge(i,n+j,demand[i],distance*scale):null)
  })
  const distance=new Float64Array(graph.length),prev=new Array(graph.length),queued=new Uint8Array(graph.length)
  while(true){
    distance.fill(Infinity)
    distance[source]=0
    const queue=[source]
    for(let k=0;k<queue.length;k++){
      const u=queue[k]
      queued[u]=0
      if(u===sink)continue
      for(const e of graph[u]){
        if(!e.left||distance[u]+e.weight>=distance[e.v])continue
        distance[e.v]=distance[u]+e.weight
        prev[e.v]=e
        if(!queued[e.v]){queued[e.v]=1;queue.push(e.v)}
      }
    }
    if(!Number.isFinite(distance[sink]))break
    let amount=Infinity
    for(let v=sink;v!==source;){
      const e=prev[v]
      amount=Math.min(amount,e.left)
      v=graph[v][e.back].v
    }
    for(let v=sink;v!==source;){
      const e=prev[v],back=graph[v][e.back]
      e.left-=amount
      back.left+=amount
      v=back.v
    }
    seated+=amount
    metres+=amount*distance[sink]
  }
  const flows=assignments.map(row=>row.map(e=>e?.left||0))
  const loads=capacity.map((_,j)=>flows.reduce((sum,row)=>sum+row[j],0))
  // Pair excess loads with spare transferable seats in stable site order.
  const layout=capacity.slice(),transfers=[]
  let moves=0
  loads.forEach((load,to)=>{
    for(let from=0;from<m&&layout[to]<load;from++){
      const count=Math.min(load-layout[to],layout[from]-Math.max(loads[from],capacity[from]-movable[from]))
      if(count<=0)continue
      transfers.push({from,to,count})
      layout[from]-=count
      layout[to]+=count
      moves+=count
    }
  })
  return {flows,loads,seated,far,full:total-seated-far,metres:Math.floor(metres/scale),capacity:layout,moves,transfers}
}

// Keep the same pop-up location across eleven independent hourly snapshots.
// Demand is symmetric about 14:00, so compute each unique profile once.
export function coolingDay(net,options){
  const profiles=new Map(),sites=new Map()
  for(let hour=9;hour<=19;hour++){
    const key=Math.abs(hour-14)
    if(!profiles.has(key))profiles.set(key,coolingStudy(net,{...options,hour}))
    const {base,ranked}=profiles.get(key)
    for(const p of ranked){
      if(!sites.has(p.id))sites.set(p.id,{id:p.id,seated:0,metres:0,moves:0,rows:[]})
      const result=sites.get(p.id)
      result.seated+=p.seated
      result.metres+=p.metres
      result.moves+=p.moves
      result.rows.push({hour,seated:p.seated,base:base.seated,unmet:p.full+p.far})
    }
  }
  return [...sites.values()].sort((a,b)=>b.seated-a.seated||a.metres-b.metres||a.moves-b.moves||a.id-b.id)
}

// Compare one fixed pop-up across every single permanent-center closure.
export function coolingRisk(net,options){
  const plans=new Map()
  for(const off of [-1,...coolingHubs]){
    const {base,ranked,demand}=coolingStudy(net,{...options,off})
    for(const p of [{...base,id:-1},...ranked]){
      if(!plans.has(p.id))plans.set(p.id,{id:p.id,rows:[],gaps:demand.map(()=>0),peakGap:demand.map(()=>({count:0,off:-1}))})
      const plan=plans.get(p.id)
      const assigned=p.flows.map(row=>row.reduce((a,b)=>a+b,0))
      if(off===-1)plan.baseline=assigned
      const losses=assigned.map((n,i)=>Math.max(0,plan.baseline[i]-n))
      plan.rows.push({off,seated:p.seated,far:p.far,full:p.full,metres:p.metres,losses})
      if(off!==-1)p.flows.forEach((row,i)=>{
        const count=demand[i]-row.reduce((a,b)=>a+b,0)
        plan.gaps[i]+=count
        if(count>plan.peakGap[i].count)plan.peakGap[i]={count,off}
      })
    }
  }
  const [base,...sites]=[...plans.values()].map(plan=>{
    const cases=plan.rows.slice(1)
    const worst=cases.reduce((a,b)=>a.seated<=b.seated?a:b)
    const total=cases.reduce((n,r)=>n+r.seated,0)
    const normal=plan.rows[0]
    return {...plan,worst,total,normal}
  })
  const normal=sites[0]
  sites.sort((a,b)=>b.worst.seated-a.worst.seated||b.total-a.total||
    b.normal.seated-a.normal.seated||a.normal.metres-b.normal.metres||a.id-b.id)
  return {base,normalId:normal.id,sites}
}

export function coolingStudy(net,{hour,speed,minutes,seats,off,flex=0}){
  if(!Number.isInteger(hour)||hour<9||hour>19||![3,4,5].includes(speed)||![10,15,20].includes(minutes)||
    ![40,70,100,150].includes(seats)||!(off===-1||coolingHubs.includes(off)))throw RangeError('Invalid cooling scenario')
  const peak=Math.exp(-(((hour-14)/3)**2))
  const demand=net.demand.map((_,i)=>Math.round(1+peak*(2+(i*13%7))))
  const open=coolingHubs.filter(id=>id!==off)
  const limit=speed*1000*minutes/60
  function score(hubs){
    const costs=net.demand.map(v=>hubs.map(id=>{
      const d=net.paths[id][v]
      return d<=limit?Math.round(d):Infinity
    }))
    const slots=hubs.map(()=>seats)
    const fixed=allocateCooling(costs,demand,slots)
    const result=flex?allocateCooling(costs,demand,slots,flex):fixed
    return {hubs,...result,fixed:{seated:fixed.seated,metres:fixed.metres,loads:fixed.loads}}
  }
  const base=score(open)
  const ranked=net.sites.flatMap((_,id)=>coolingHubs.includes(id)?[]:[{id,...score([...open,id])}])
  ranked.sort((a,b)=>b.seated-a.seated||a.metres-b.metres||a.moves-b.moves||a.id-b.id)
  return {base,demand,ranked}
}

