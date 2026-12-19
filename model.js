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
