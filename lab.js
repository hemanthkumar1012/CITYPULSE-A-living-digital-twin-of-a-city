import '@fontsource-variable/inter/index.css'
import './lab.css'
import data from './bengaluru.json'
import {buildNetwork,evaluate,optimize} from './lab-model.js'

const net=buildNetwork(data)
const $=s=>document.querySelector(s)
const url=new URL(location.href)
const params=url.searchParams
const letters='ABCDEFGHIJKLMNOPQRSTUVWXY'
document.title='CityPulse · Bengaluru Access Lab'
document.body.innerHTML=`
<header><a class="brand" href="./"><svg viewBox="0 0 32 32"><path d="M3 16H10L13 6L19 26L22 16H29" fill="none" stroke="white" stroke-width="2"/></svg>CityPulse</a>
<a href="./">← 3D city</a><button id="copy">Copy plan link</button></header>
<main>
<section>
<small>ACCESS LAB &nbsp; / &nbsp; BENGALURU</small>
<h1>Where should the next service hubs go?</h1>
<p>Test locations on real streets with 144 synthetic demand points. One hypothetical base is already open.</p>
<div class="fields">
<label>New hubs<select id="count"><option>1</option><option selected>2</option><option>3</option></select></label>
<label>Travel speed<select id="speed"><option value="12">12 km/h</option><option value="18" selected>18 km/h</option><option value="24">24 km/h</option></select></label>
</div>
<label>Goal<select id="goal"><option value="within">Maximize five-minute coverage</option><option value="p90">Minimize 90th percentile time</option><option value="mean">Minimize average time</option></select></label>
<div class="actions"><button id="run">Find best sites</button><button id="clear">Clear</button></div>
<div id="results" role="status"></div>
<details><summary>Method and limits</summary>
<p>Choose sites A–Y on the map or run an exhaustive search. M is fixed. Times use shortest two-way road distance plus one minute. P90 is the time by which 90% of locations are reached. Ties favor lower mean time, then letter order.</p>
<p>Fictional sites and demand. The model ignores one-way rules and real traffic. For education only. <a href="https://github.com/hemanthkumar1012/CITYPULSE-A-living-digital-twin-of-a-city/blob/main/DATA.md">Source and assumptions</a></p></details>
</section>
<figure>
<div class="maphead"><b>Central Bengaluru</b><span>4,861 nodes · 5,528 links</span></div>
<div id="map"><svg viewBox="-90 -90 3323 3182" aria-label="Central Bengaluru roads and demand points" role="img"></svg></div>
<div class="legend"><span>● Within 5 min</span><span>◆ Over 5 min</span><span>⊕ Base M</span></div>
<figcaption>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL · July 2026</figcaption>
</figure>
</main>`

for(const key of ['count','speed','goal']){
  const el=$('#'+key)
  if([...el.options].some(opt=>opt.value===params.get(key)))el.value=params.get(key)
  el.onchange=()=>{chosen=chosen.slice(0,+$('#count').value);render()}
}
const point=i=>data.points[i].join(' ')
const streets=['','']
for(const [a,b,k] of data.links)streets[k]+='M'+point(a)+'L'+point(b)
const map=$('#map')
const svg=map.querySelector('svg')
svg.innerHTML=streets.map((d,i)=>'<path stroke="'+(i?'#5f8791':'#365a68')+'" stroke-width="'+(i?13:7)+'" fill="none" d="'+d+'"/>').join('')+'<g></g>'
let chosen=[]
for(const name of params.get('sites')||''){
  const id=letters.indexOf(name)
  if(id>=0&&id!==12&&!chosen.includes(id)&&chosen.length<+$('#count').value)chosen.push(id)
}
const pins=net.sites.map((v,i)=>{
  const b=document.createElement('button')
  const [x,y]=data.points[v]
  b.style.left=(x+90)/3323*100+'%'
  b.style.top=(y+90)/3182*100+'%'
  b.textContent=letters[i]
  b.setAttribute('aria-label',i===12?'Existing base M':'Site '+letters[i])
  b.disabled=i===12
  b.onclick=()=>{
    if(chosen.includes(i))chosen=chosen.filter(k=>k!==i)
    else if(chosen.length<+$('#count').value)chosen.push(i)
    else {$('#status').textContent='Remove a selected site to make room.';return}
    render()
  }
  map.append(b)
  return b
})
function render(tested=0){
  const speed=+$('#speed').value
  const old=evaluate(net,[],speed),plan=evaluate(net,chosen,speed)
  const pct=a=>(a.within*100/144).toFixed(1)+'%'
  let label=chosen.map(i=>letters[i]).join(' + ')||'Base only'
  $('#results').innerHTML=`<div id="status">${tested?'Best of '+tested.toLocaleString('en-US')+' plans':'Selected sites'} <b>${label}</b></div>
    <h2>${pct(plan)} <span>within five minutes</span></h2>
    <div class="bar"><div style="width:${pct(plan)}"></div></div>
    <table><thead><tr><th>Measure</th><th>Base</th><th>Plan</th></tr></thead>
    <tbody><tr><td>Points served in 5 min</td><td>${old.within}</td><td>${plan.within}</td></tr>
    <tr><td>Mean time</td><td>${old.mean.toFixed(2)} min</td><td>${plan.mean.toFixed(2)} min</td></tr>
    <tr><td>P90 time</td><td>${old.p90.toFixed(2)} min</td><td>${plan.p90.toFixed(2)} min</td></tr></tbody></table>`
  svg.querySelector('g').innerHTML=net.demand.map((v,i)=>{
    const [x,y]=data.points[v]
    return plan.times[i]<=5?'<circle cx="'+x+'" cy="'+y+'" r="20" fill="#57ebc4"/>':
      '<path d="M'+x+' '+y+'m0 -22l22 22 -22 22 -22 -22Z" fill="#ffc268"/>'
  }).join('')
  pins.forEach((p,i)=>p.setAttribute('aria-pressed',String(chosen.includes(i))))
  $('#copy').textContent='Copy plan link'
  for(const k of ['count','speed','goal'])params.set(k,$('#'+k).value)
  params.set('sites',chosen.map(i=>letters[i]).join(''))
  window.history.replaceState(null,'',url)
}
function solve(){
  const result=optimize(net,+$('#count').value,+$('#speed').value,$('#goal').value)
  chosen=result.chosen
  render(result.tested)
}
$('#run').onclick=solve
$('#clear').onclick=()=>{chosen=[];render()}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$('#copy').textContent='Link copied'}
  catch{prompt('Copy plan URL',location.href)}
}
if(params.has('sites'))render()
else solve()

