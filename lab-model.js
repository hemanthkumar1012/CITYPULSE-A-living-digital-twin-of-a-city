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

export function distances(g,root){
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
  return {sites,demand,paths}
}

export function evaluate(net,chosen,speed){
  const times=net.demand.map(v=>{
    let nearest=net.paths[12][v]
    for(const i of chosen)nearest=Math.min(nearest,net.paths[i][v])
    return 1+nearest*.06/speed
  })
  const rank=[...times].sort((a,b)=>a-b)
  return {times,mean:times.reduce((a,b)=>a+b,0)/times.length,
    p90:rank[Math.ceil(.9*rank.length)-1],within:times.filter(t=>t<=5).length}
}

export function optimize(net,count,speed,objective){
  if(![1,2,3].includes(count)||!['within','p90','mean'].includes(objective)||![12,18,24].includes(speed))
    throw Error('Unsupported planning parameters')
  let best=null,tested=0
  function search(start,chosen){
    if(chosen.length<count){
      for(let i=start;i<net.sites.length;i++)if(i!==12)search(i+1,[...chosen,i])
      return
    }
    const m=evaluate(net,chosen,speed)
    tested++
    const score=objective==='within'?-m.within:m[objective]
    if(!best||score<best.score||(score===best.score&&m.mean<best.mean))best={score,mean:m.mean,chosen}
  }
  search(0,[])
  return {tested,chosen:best.chosen}
}

