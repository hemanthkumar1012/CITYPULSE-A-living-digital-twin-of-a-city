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
  return Object.keys(cost).reduce((v,k)=>v+cost[k]*(plan[k].length-initial[k].length),0)
}
export function edit(plan,tool,i){
  if(!Object.hasOwn(cost,tool)||!Number.isInteger(i)||!(tool==='closed'?roads:nodes)[i])return 'Choose a valid site'
  if(tool==='closed' ? plan.closed.includes(i) : ['metro','health','parks'].some(k=>plan[k].includes(i)))return 'Site already in use'
  if(spend(plan)+cost[tool]>100)return 'Budget exceeded. Undo an edit first.'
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
  const entries=Object.keys(cost).flatMap(k=>plan[k].slice(initial[k].length).map(i=>k+'-'+i))
  return [minute,...entries].join('.')
}
export function decode(code){
  const [start,...steps]=code.split('.')
  if(!/^\d{1,4}$/.test(start)||+start>=1440||steps.length>50)return null
  let plan=initial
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
  for(const [a,b] of links){
    const length=Math.hypot(points[a][0]-points[b][0],points[a][1]-points[b][1])
    g[a].push([b,length])
    g[b].push([a,length])
  }
  return g
}

export function distances(g,root,previous){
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
    for(const [v,len] of g[u]){
      const x=cost+len
      if(x>=d[v])continue
      d[v]=x
      if(previous)previous[v]=u
      let j=heap.length
      while(j>0 && heap[(j-1)>>1][0]>x){
        heap[j]=heap[(j-1)>>1];j=(j-1)>>1
      }
      heap[j]=[x,v]
    }
  }
  return d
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

