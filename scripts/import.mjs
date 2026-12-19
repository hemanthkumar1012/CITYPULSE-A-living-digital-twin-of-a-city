// Convert the public Overpass response to metre coordinates. Only keep road geometry.
import {readFileSync, writeFileSync} from 'node:fs'
const {elements,osm3s}=JSON.parse(readFileSync(process.argv[2] || 'osm-input.json','utf8'))
const points=[], ids=new Map(), edges=new Map()
function index(id,{lon,lat}){
  if(lat<12.963||lat>12.99||lon<77.581||lon>77.610)return -1
  if(!ids.has(id)){
    ids.set(id,points.length)
    points.push([Math.round((lon-77.581)*108370),Math.round((12.99-lat)*111195)])
  }
  return ids.get(id)
}
for(const way of elements){
  if(way.type!=='way'||!way.tags.highway||['private','no'].includes(way.tags.access))continue
  let a=-1
  for(const [i,id] of way.nodes.entries()){
    const b=index(id,way.geometry[i])
    if(a>=0&&b>=0&&a!==b)edges.set([Math.min(a,b),Math.max(a,b)].join(':'),[a,b,/primary|trunk|secondary/.test(way.tags.highway)?1:0])
    a=b
  }
}
// Keep one connected graph for comparable service distances.
const adj=points.map(()=>[])
for(const [a,b] of edges.values()){adj[a].push(b);adj[b].push(a)}
let largest=[]
const seen=new Set()
for(const v of points.keys()){
  if(seen.has(v))continue
  const q=[v];seen.add(v)
  for(const u of q)for(const w of adj[u])if(!seen.has(w)){q.push(w);seen.add(w)}
  if(q.length>largest.length)largest=q
}
if(largest.length<100)throw Error('Check source extent')
const keep=new Map(largest.map((v,i)=>[v,i]))
const links=[...edges.values()].filter(([a])=>keep.has(a)).map(([a,b,c])=>[keep.get(a),keep.get(b),c])
const data={source:'© OpenStreetMap contributors, ODbL 1.0',asOf:osm3s.timestamp_osm_base,points:largest.map(i=>points[i]),links}
console.log(data.points.length,links.length)
writeFileSync('bengaluru.json',JSON.stringify(data)+'\n')

