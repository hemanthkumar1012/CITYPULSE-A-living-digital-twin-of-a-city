import '@fontsource-variable/inter/index.css'
import './style.css'
import {createIcons,Activity,MapPin,CircleHelp,Undo2,RotateCcw,Columns2,ArrowUpRight,Boxes,Car,Wind,Ambulance,LocateFixed,Rotate3d,Plus,Minus,Pause,Play,X,MousePointer2,Construction,TrainFront,Hospital,Trees,Clock3} from 'lucide'
import {initial,spend,edit,cost,roads,encode,decode} from './model.js'
import {city} from './city.js'

const $=s=>document.querySelector(s)
const icons=()=>createIcons({icons:{Activity,MapPin,CircleHelp,Undo2,RotateCcw,Columns2,ArrowUpRight,Boxes,Car,Wind,Ambulance,LocateFixed,Rotate3d,Plus,Minus,Pause,Play,X,MousePointer2,Construction,TrainFront,Hospital,Trees,Clock3}})
const tools={
  inspect:['Inspect','mouse-pointer-2','#008271'],
  closed:['Close road','construction','#de6934'],
  metro:['Add metro','train-front','#2464cd'],
  health:['Hospital','hospital','#dc485b'],
  parks:['Plant trees','trees','#288442']
}
const metrics={
  travel:['Avg. commute','clock-3','#d6761b',' min',-1],
  transit:['Metro share','train-front','#2565d3','%',1],
  access:['Hospital access','hospital','#d84565','%',1],
  air:['Pollution index','wind','#008571','',-1],
  water:['Water demand',null,null,' L/h',-1],
  power:['Power demand',null,null,' kW',-1]
}
let plan=initial,tool='inspect',layer='city',current,base,key=0,minute=480,rate=1,timer
const history=[],worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
const map=city($('canvas'),pick)
function say(msg){
  clearTimeout(timer);$('#toast').textContent=msg;$('#toast').hidden=false
  timer=setTimeout(()=>$('#toast').hidden=true,3700)
}
function modal(title,html){
  $('article').innerHTML='<h1>'+title+'</h1>'+html
  $('dialog').showModal()
}
$('#exit').onclick=()=>$('dialog').close()
$('#help').onclick=()=>modal('Planning Port Azure',
  '<p>Drag to pan, scroll to zoom, or rotate with the map controls. Select a tool, then click a road segment or the nearest intersection. Try closing the central bridge.</p><p>Inspect a junction for a simulated ambulance response. Metro stations connect directly to each other. Trees reduce the local pollution score. Compare checks your plan against the original city at the same time.</p><p>The timeline cycles through a fictional weekday. Every 15 simulated minutes, residents choose routes based on travel times and congestion. Cars illustrate traffic volumes. Access measures residents within ten modeled minutes of hospital response. Pollution is a relative index. This is an educational model.</p>')
function request(){
  map.dispatch([])
  $('#money').textContent='$'+(100-spend(plan))+'M'
  $('progress').value=100-spend(plan)
  $('#undo').disabled=!history.length
  $('#compare').disabled=$('#details').disabled=true
  worker.postMessage({plan,hour:Math.floor(minute/15)/4,key:++key})
}
function fmt(n,k){return n.toFixed(k==='power'||k==='water'?0:1)+metrics[k][3]}
worker.onmessage=({data})=>{
  if(data.key!==key)return
  current=data.current;base=data.base
  map.update(plan,current,layer)
  $('#compare').disabled=$('#details').disabled=false
  $('#numbers').innerHTML=Object.entries(metrics).filter(([,v])=>v[1]).map(([k,[label,icon,c,u,sign]])=>{
    const val=current.metrics[k],delta=val-base.metrics[k]
    return '<div class="row" style="--c:'+c+'"><i data-lucide="'+icon+'"></i><div><small>'+label+'</small><b>'+fmt(val,k)+'</b></div>'+
      (Math.abs(delta)>=.05?'<span style="color:'+(delta*sign>0?'#008271':'#c43d32')+'">'+(delta>0?'+':'')+delta.toFixed(1)+'</span>':'')+'</div>'
  }).join('')
  icons()
  if(current.blocked)say(current.blocked+' trips disconnected. Compare for details.')
}
function compare(){
  const rows=Object.entries(metrics).map(([k,[name]])=>[name,fmt(base.metrics[k],k),fmt(current.metrics[k],k)])
  rows.push(['Disconnected trips',base.blocked,current.blocked],['Budget left','$100M',$('#money').textContent])
  modal('Scenario comparison','<p>Port Azure · '+$('#time').textContent+' · '+current.trips+' planned trips</p><table><tr><th>Metric</th><th>Original</th><th>Your plan</th></tr>'+
    rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</table><p>Commute time excludes disconnected trips. Hospital access uses a ten-minute response threshold. Pollution is a relative score, lower is better.</p>')
}
$('#compare').onclick=$('#details').onclick=()=>{
  compare()
  const share=document.createElement('button')
  share.id='share';share.textContent='Copy scenario link'
  share.onclick=async()=>{
    const url=location.href.split('#')[0]+'#'+encode(plan,minute)
    try{await navigator.clipboard.writeText(url);share.textContent='Scenario link copied'}
    catch{prompt('Copy this scenario link',url)}
  }
  $('article').append(share)
}
function pick(i){
  if(i===undefined)return say('Move closer to a road or intersection')
  if(tool==='inspect'){
    if(!current)return
    const t=current.response[i]
    map.dispatch(current.dispatch[i])
    say('Junction '+(i+1)+' · Ambulance '+(isFinite(t)?t.toFixed(1)+' min':'unreachable')+' · '+roads.filter((r,n)=>r.includes(i)&&!plan.closed.includes(n)).length+' open roads')
    return
  }
  const result=edit(plan,tool,i)
  if(typeof result==='string')return say(result)
  history.push(plan);plan=result;request()
  say(['Road closed','Metro connected','Hospital opened','Trees planted'][Object.keys(cost).indexOf(tool)]+' · $'+cost[tool]+'M spent')
}
for(const [k,[name,icon,c]] of Object.entries(tools)){
  const b=document.createElement('button')
  b.title=name;b.style.setProperty('--c',c)
  b.innerHTML='<i data-lucide="'+icon+'"></i>'+name+(cost[k]?'<small>$'+cost[k]+'M</small>':'')
  if(tool===k)b.className='on'
  b.onclick=()=>{
    $('#actions .on').className='';b.className='on';map.select(tool=k);map.dispatch([])
    say(k==='closed'?'Click a road segment to close it':name+' · Click an intersection'+(cost[k]?' · $'+cost[k]+'M':''))
  }
  $('#actions').append(b)
}
$('#undo').onclick=()=>{plan=history.pop();request();say('Last change undone')}
$('#reset').onclick=()=>{
  if(history.length&&!confirm('Reset all planning changes?'))return
  history.length=0;plan=initial;minute=480;clock();map.control('home');request();say('Baseline restored')
}
document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>map.control(b.dataset.cam))
document.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{
  $('#layers .on').className='';b.className='on';layer=b.dataset.layer
  if(current)map.update(plan,current,layer)
  $('#legend').hidden=layer==='city'
  if(layer!=='city')say({traffic:'Traffic volume',air:'Local pollution',access:'Ambulance response time'}[layer]+' · Green is low, red is high')
})
function clock(){
  $('#time').textContent=[Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':')
  $('input').value=minute
}
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
function sync(){
  $('#live').textContent=playing?'Running':'Paused'
  $('#play').innerHTML='<i data-lucide="'+(playing?'pause':'play')+'"></i>';icons()
}
$('#play').onclick=()=>{playing=!playing;sync()}
$('#speed').onclick=()=>{rate=rate===4?1:rate*2;$('#speed').textContent=rate+'×'}
$('input').oninput=e=>{minute=+e.target.value;clock()}
$('input').onchange=request
setInterval(()=>{
  if(!playing||$('dialog').open||document.hidden||$('input').matches(':active'))return
  const last=Math.floor(minute/15)
  minute=(minute+rate)%1440;clock()
  if(Math.floor(minute/15)!==last)request()
},1000)
function draw(t){
  if(current)map.render(t,playing&&!$('dialog').open?rate:0)
  requestAnimationFrame(draw)
}
function restore(){
  const saved=decode(location.hash.slice(1))
  if(!saved)return
  plan=saved.plan;minute=saved.minute;playing=false
  history.splice(0,history.length,...saved.history)
  clock();say('Shared scenario loaded · Press play to resume')
}
window.onhashchange=()=>{restore();sync();request()}
restore();sync();request();requestAnimationFrame(draw)

