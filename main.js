import '@fontsource-variable/inter/index.css'
import './style.css'
import {createIcons,Activity,MapPin,CircleHelp,Undo2,RotateCcw,Columns2,ArrowUpRight,Boxes,Car,Wind,Ambulance,LocateFixed,Rotate3d,Plus,Minus,Pause,Play,X,MousePointer2,Construction,TrainFront,Hospital,Trees,Clock3,Moon,Orbit,FolderOpen,ChartNoAxesCombined} from 'lucide'
import {region,regionalBase,districts,validDay,savedPlans,simulate} from './model.js'
import {initial,spend,edit,cost,roads,encode,decode,buildNetwork,evaluate,optimize,outageCoverage,withoutRoad,nearestRoad,report,traceService} from './model.js'

import {conditions,rankSites,sitePlan,siteStudy,roadIndex,roadImpact,roadSearch} from './model.js'

import {coolingRisk,coolingHubs,coolingStudy,coolingDay,distances} from './model.js'

if(new URLSearchParams(location.search).has('cooling')){
  import('./bengaluru.json').then(({default:data})=>startCooling(data)).catch(error=>{console.error(error);unavailable(true)})
}else if(new URLSearchParams(location.search).has('planner')){
  startPlanner()
}else if(new URLSearchParams(location.search).has('lab')){
  import('./bengaluru.json').then(({default:data})=>startLab(data)).catch(()=>unavailable(true))
}else{
  import('./city.js').then(({city})=>startCity(city)).catch(error=>{console.error(error);unavailable(false)})
}

function unavailable(lab){
  document.body.className='port'
  document.body.innerHTML='<dialog><h1>CityPulse</h1><p>'+(lab?'The street data could not load.':'The 3D view needs WebGL 2. You can still run the Bengaluru lab.')+'</p><a href="'+(lab?'./':'?lab')+'">'+(lab?'Open 3D city':'Open Bengaluru Lab')+'</a><button>Retry</button></dialog>'
  document.querySelector('button').onclick=()=>location.reload()
  document.querySelector('dialog').showModal()
}
function library(openLink){
  const storeKey='citypulse.plans.v1'
  const dialog=document.createElement('dialog')
  dialog.className='library'
  dialog.setAttribute('aria-label','Plan library')
  dialog.innerHTML=`<button class="close" aria-label="Close plans">×</button>
    <small>PLAN LIBRARY</small><h2>Saved on this device</h2>
    <form><input required maxlength="50" placeholder="Name this plan" aria-label="Plan name"><button>Save plan</button></form>
    <p role="status"></p><div class="saves"></div>
    <h3>Explore an example</h3><div class="examples"></div>`
  document.body.append(dialog)
  const status=dialog.querySelector('p')
  const read=()=>{
    try{return savedPlans(localStorage.getItem(storeKey))}
    catch{status.textContent='Storage unavailable. Copy a plan link instead.';return []}
  }
  const write=items=>{
    try{localStorage.setItem(storeKey,JSON.stringify(items));return true}
    catch{status.textContent='Could not save. Check browser storage or copy a link.';return false}
  }
  function place(container,item,remove){
    const row=document.createElement('div')
    const a=document.createElement('a')
    a.textContent=item.name
    a.href='./'+item.link
    a.onclick=()=>{dialog.close();if(a.href===location.href)location.reload()}
    row.append(a)
    if(remove){
      const b=document.createElement('button')
      b.textContent='Remove'
      b.onclick=()=>{
        if(write(read().filter(v=>v.name!==item.name))){refresh();status.textContent='Removed from this browser.'}
      }
      row.append(b)
    }
    container.append(row)
  }
  function refresh(){
    const list=dialog.querySelector('.saves')
    const items=read()
    list.replaceChildren()
    if(!items.length)list.textContent='Your saved plans will appear here.'
    for(const item of items)place(list,item,true)
  }
  const examples=[
    ['Regional storm drill','#r.storm.480.closed-1367.health-1425'],
    ['Morning bridge closure','#480.closed-111.metro-62.health-72'],
    ['Evening commute','#1080.metro-62'],
    ['Bengaluru • Street detour','?lab&goal=robust&sites=HI&point=100&road=2194'],
    ['Bengaluru • Hub failure','?lab&goal=robust&sites=GJ&off=G&point=100']
  ]
  for(const [name,link] of examples)place(dialog.querySelector('.examples'),{name,link})
  dialog.querySelector('.close').onclick=()=>dialog.close()
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const input=dialog.querySelector('input')
    const name=input.value.trim(),link=openLink()
    const next=read()
    if(!name||next.some(x=>x.name===name)){status.textContent='Choose a unique plan name.';return}
    if(next.length>=25){status.textContent='Remove a saved plan to make room.';return}
    if(!savedPlans(JSON.stringify([{name,link}])).length){status.textContent='This URL cannot be saved. Reopen the app and retry.';return}
    if(write([{name,link},...next])){
      refresh();input.value='';status.textContent='Saved in this browser.'
    }
  }
  document.querySelector('#library').onclick=()=>{status.textContent='';refresh();dialog.showModal()}
}

function startCity(city){
  const $=s=>document.querySelector(s)
  const icons=()=>createIcons({icons:{Activity,MapPin,CircleHelp,Undo2,RotateCcw,Columns2,ArrowUpRight,Boxes,Car,Wind,Ambulance,LocateFixed,Rotate3d,Plus,Minus,Pause,Play,X,MousePointer2,Construction,TrainFront,Hospital,Trees,Clock3,Moon,Orbit,FolderOpen,ChartNoAxesCombined}})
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
  const large=!location.hash||location.hash.startsWith('#r.')
  const seed=large?regionalBase:initial,world=large?region():null,budget=large?400:100
  $('progress').max=budget
  if(large){
    $('.place small').textContent='38,400 residents'
    $('#weather').onchange=e=>{
      history.push(plan)
      plan={...plan,weather:e.target.value}
      request()
      say('Road time multiplier '+({clear:1,rain:1.3,storm:1.7}[plan.weather])+'x')
    }
    $('#districts').onclick=dashboard
  }else $('#regionbar').innerHTML='<a href="./">Explore 16 districts</a>'
  let plan=seed,tool='inspect',layer='city',current,base,key=0,minute=480,rate=1,timer
  if(!large)$('#planner').remove()
  else $('#planner').onclick=()=>$('#planner').href='?planner#'+encode(plan,minute)
  const history=[]
  let worker
  try{worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})}catch{}
  const map=city($('canvas'),pick,world)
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
    if(large){
      $('#weather').value=plan.weather
      $('#rain').className=plan.weather
      $('#districts').disabled=true
    }
    map.dispatch([])
    $('#money').textContent='$'+(budget-spend(plan))+'M'
    $('progress').value=budget-spend(plan)
    $('#undo').disabled=!history.length
    $('#compare').disabled=$('#details').disabled=true
    const hour=Math.floor(minute/15)/4
    key++
    if(worker)worker.postMessage({plan,hour,key})
    else apply({data:{base:simulate(large?{...seed,weather:plan.weather}:seed,hour),current:simulate(plan,hour),key}})
  }
  function fmt(n,k){return n.toFixed(k==='power'||k==='water'?0:1)+metrics[k][3]}
  function apply({data}){
    if(data.key!==key)return
    if(large)$('#districts').disabled=false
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
  if(worker){
    worker.onmessage=apply
    worker.onerror=()=>{worker?.terminate();worker=null;request()}
  }
  $('canvas').addEventListener('webglcontextlost',e=>{e.preventDefault();say('Graphics paused. Waiting for recovery…')})
  $('canvas').addEventListener('webglcontextrestored',request)
  function dashboard(){
    orbiting(false)
    const zones=current.zones
    const priority=zones.filter(z=>z.access<100&&typeof edit(plan,'health',z.center)!=='string').sort((a,b)=>a.access-b.access)[0]
    modal('District atlas','<small>38,400 RESIDENTS / '+plan.weather.toUpperCase()+' / '+$('#time').textContent+'</small>'+
      '<p>Each district has 2,400 residents. Select a district to fly to its center. Access measures hospital response within ten minutes.</p>'+
      '<select id="rank" aria-label="District ranking"><option value="access">Lowest access</option><option value="travel">Longest commute</option><option value="blocked">Most disconnected</option><option value="transit">Lowest metro share</option><option value="grid">Map order</option></select>'+
      '<div id="atlas"></div><div id="invest"></div><button id="zonesCsv">Export district CSV</button>')
    function fly(z){
      $('dialog').close()
      map.fly(z.center)
      say(z.name+' / '+z.covered+' residents covered / '+z.blocked+' disconnected trips')
    }
    const rank=$('#rank')
    rank.onchange=()=>{
      const k=rank.value
      const sorted=zones.slice()
      if(k!=='grid')sorted.sort((a,b)=>(a[k]-b[k])*(k==='access'||k==='transit'?1:-1))
      $('#atlas').replaceChildren()
      for(const z of sorted){
        const b=document.createElement('button')
        b.innerHTML='<b>'+z.name+'</b><span>'+z.access.toFixed(0)+'% access</span><i style="--pct:'+z.access+'%"></i><small>'+z.travel.toFixed(1)+' min / '+z.transit.toFixed(0)+'% metro<br>'+z.blocked+' disconnected</small>'
        b.onclick=()=>fly(z)
        $('#atlas').append(b)
      }
    }
    rank.onchange()
    if(priority){
      const b=document.createElement('button')
      b.textContent='Add hospital in '+priority.name+' ($30M)'
      b.disabled=spend(plan)+cost.health>budget
      b.onclick=()=>{fly(priority);pick(priority.center,'health')}
      $('#invest').append(b)
    }
    $('#zonesCsv').onclick=()=>{
      const fields=['name','trips','blocked','access','travel','transit','covered']
      const csv=[fields.join(','),...zones.map(z=>fields.map(k=>z[k]).join(','))]
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([csv.join('\n')],{type:'text/csv'}))
      a.download='districts.csv';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  function compare(){
    const rows=Object.entries(metrics).map(([k,[name]])=>[name,fmt(base.metrics[k],k),fmt(current.metrics[k],k)])
    rows.push(['Disconnected trips',base.blocked,current.blocked],['Budget left','$'+budget+'M',$('#money').textContent])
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
  function pick(i,action=tool){
    if(i===undefined)return say('Move closer to a road or intersection')
    if(action==='inspect'){
      if(!current)return
      const t=current.response[i]
      map.dispatch(current.dispatch[i])
      say((large?districts[world.nodes[i].district]+' / ':'')+'Junction '+(i+1)+' · Ambulance '+(isFinite(t)?t.toFixed(1)+' min':'unreachable')+' · '+(world?.roads||roads).filter((r,n)=>r.includes(i)&&!plan.closed.includes(n)).length+' open roads')
      return
    }
    const result=edit(plan,action,i)
    if(typeof result==='string')return say(result)
    history.push(plan);plan=result;request()
    say(['Road closed','Metro connected','Hospital opened','Trees planted'][Object.keys(cost).indexOf(action)]+' · $'+cost[action]+'M spent')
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
    history.length=0;plan=seed;minute=480;nightOverride=null;orbiting(false);clock();map.control('home');request();say('Baseline restored')
  }
  document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>{orbiting(false);map.control(b.dataset.cam)})
  document.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>{
    $('#layers .on').className='';b.className='on';layer=b.dataset.layer
    if(current)map.update(plan,current,layer)
    $('#legend').hidden=layer==='city'
    if(layer!=='city')say({traffic:'Traffic volume',air:'Local pollution',access:'Ambulance response time'}[layer]+' · Green is low, red is high')
  })
  function clock(){
    theme()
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
    if(!playing||$('dialog[open]')||document.hidden||$('input').matches(':active'))return
    const last=Math.floor(minute/15)
    minute=(minute+rate)%1440;clock()
    if(Math.floor(minute/15)!==last)request()
  },1000)
  function draw(t){
    if(current)map.render(t,playing&&!$('dialog[open]')?rate:0)
    requestAnimationFrame(draw)
  }
  function restore(){
    const saved=decode(location.hash.slice(1))
    if(!saved)return
    plan=saved.plan;minute=saved.minute;playing=false;nightOverride=null;orbiting(false);map.control('home')
    history.splice(0,history.length,...saved.history)
    clock();say('Shared scenario loaded · Press play to resume')
  }
  let dayKey='',rows=[],source='',job=0
  const hours=h=>String(h).padStart(2,'0')+':00'
  async function forecast(){
    const run=++job
    const code=encode(plan,0)
    modal('Day study','<p role="status">Simulating a full day of trips…</p><progress></progress>')
    if(dayKey!==code){
      let samples,origin
      try{
        const response=await fetch('/api/day?plan='+encodeURIComponent(code),{signal:AbortSignal.timeout(8500)})
        if(!response.ok)throw Error()
        const data=await response.json()
        if(data.version!==1||!validDay(data.rows))throw Error()
        samples=data.rows;origin='Vercel'
      }catch{
        if(run!==job)return
        try{
          samples=await new Promise((resolve,reject)=>{
            const thread=new Worker(new URL('./day-worker.js',import.meta.url),{type:'module'})
            const timeout=setTimeout(()=>{thread.terminate();reject(Error())},30000)
            thread.onmessage=e=>{clearTimeout(timeout);thread.terminate();resolve(e.data)}
            thread.onerror=()=>{clearTimeout(timeout);thread.terminate();reject(Error())}
            thread.postMessage(plan)
          })
          if(!validDay(samples))throw Error()
          origin='Local simulation'
        }catch{
          if(run===job)$('article').innerHTML='<h1>Study unavailable</h1><p>Close and retry. Your plan is unchanged.</p>'
          return
        }
      }
      if(run!==job)return
      rows=samples;source=origin;dayKey=code
    }
    const article=$('article')
    article.innerHTML=`<small>PORT AZURE · 24 HOURLY SAMPLES</small><h1>Day study</h1>
      <select id="metric" aria-label="Study measure"></select>
      <div id="study"></div>
      <div class="chart-key"><span>Original</span><span>Current plan</span></div>
      <p>Choose an hour to jump to the map. Each hour is a simulated snapshot. Commutes exclude disconnected trips.</p>
      <button id="download-day">Download hourly CSV</button><small id="source"></small>`
    const options={...metrics,blocked:['Disconnected trips',null,null,''],trips:['Planned trips',null,null,'']}
    for(const [k,[title]] of Object.entries(options))$('#metric').add(new Option(title,k))
    function chart(){
      const k=$('#metric').value
      const format=v=>v.toFixed(['blocked','trips','water','power'].includes(k)?0:1)+options[k][3]
      const peak=rows.reduce((a,b)=>a.current[k]>=b.current[k]?a:b)
      const max=Math.max(1,...rows.flatMap(r=>[r.current[k],r.base[k]]))
      const target=$('#study')
      target.innerHTML='<div class="peak"><b>'+format(peak.current[k])+'</b> peak at '+hours(peak.hour)+'</div><div id="reading" role="status"></div><div class="plot"></div><div class="hours"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>'
      const plot=target.querySelector('.plot')
      for(const r of rows){
        const b=document.createElement('button')
        const info=hours(r.hour)+' · Original '+format(r.base[k])+' · Plan '+format(r.current[k])
        b.setAttribute('aria-label',info)
        b.innerHTML=['base','current'].map(field=>'<i style="height:'+100*r[field][k]/max+'%;animation-delay:'+r.hour*13+'ms"></i>').join('')
        b.onmouseenter=b.onfocus=()=>$('#reading').textContent=info
        b.onclick=()=>{minute=r.hour*60;playing=false;sync();clock();request();$('dialog').close()}
        plot.append(b)
        if(r===peak)b.onfocus()
      }
    }
    $('#metric').onchange=chart;chart()
    $('#source').textContent='Computed by '+source
    $('#download-day').onclick=()=>{
      const keys=Object.keys(options)
      const line=['hour',...['original','plan'].flatMap(v=>keys.map(k=>v+'_'+k))].join(',')
      const content=[line,...rows.map(r=>[r.hour,...['base','current'].flatMap(v=>keys.map(k=>r[v][k]))].join(','))]
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([content.join('\n')],{type:'text/csv'}))
      a.download='port-azure-day.csv';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  $('dialog').addEventListener('close',()=>job++)
  $('#forecast').onclick=forecast
  library(()=> '#'+encode(plan,minute))
  let orbit=false,nightOverride=null
  function theme(){
    const night=nightOverride??(minute<360||minute>=1110)
    document.body.classList.toggle('night',night)
    map.setNight(night)
    $('#lighting').setAttribute('aria-pressed',String(night))
    $('#lighting span').textContent=night?'Day':'Night'
  }
  $('#lighting').onclick=()=>{nightOverride=!document.body.classList.contains('night');theme()}
  function orbiting(value){
    orbit=value
    map.setOrbit(orbit)
    $('#orbit').setAttribute('aria-pressed',String(orbit))
  }
  $('#orbit').onclick=()=>orbiting(!orbit)
  $('canvas').addEventListener('pointerdown',()=>orbiting(false))
  $('#studio').addEventListener('click',e=>{if(e.target.closest('#forecast,#library'))orbiting(false)})
  theme()

  window.onhashchange=()=>{if(large!==(!location.hash||location.hash.startsWith('#r.'))||!location.hash)return location.reload();restore();sync();request()}
  restore();sync();request();requestAnimationFrame(draw)


}

function startLab(data){
  const original=buildNetwork(data)
  let net=original,road=null,offline=-1,blocking=false
  const $=s=>document.querySelector(s)
  const url=new URL(location.href)
  const params=url.searchParams
  const letters='ABCDEFGHIJKLMNOPQRSTUVWXY'
  document.title='CityPulse · Bengaluru Access Lab'
  document.body.className='access'
  document.body.replaceChildren($('#lab-view').content.cloneNode(true))
  library(()=>location.search)

  for(const key of ['count','speed','goal']){
    const el=$('#'+key)
    if([...el.options].some(opt=>opt.value===params.get(key)))el.value=params.get(key)
    el.onchange=()=>{chosen=chosen.slice(0,+$('#count').value);offline=-1;render()}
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
      offline=-1
      render()
    }
    map.append(b)
    return b
  })
  function render(tested=0){
    const speed=+$('#speed').value
    const old=evaluate(net,[],speed),plan=evaluate(net,chosen,speed,offline)
    const outage=outageCoverage(net,chosen,speed)
    const minutes=x=>Number.isFinite(x)?x.toFixed(2)+' min':'Unreachable'
    const pct=a=>(a.within*100/144).toFixed(1)+'%'
    const label=chosen.map(i=>letters[i]).join(' + ')||'Base only'
    const caption=offline>=0?'Hub '+letters[offline]+' offline':tested?'Best of '+tested.toLocaleString('en-US')+' plans':'Selected sites'
    $('#results').innerHTML=`<div id="status">${caption} <b>${label}</b></div>
      <h2>${pct(plan)} <span>within five minutes</span></h2>
      <div class="bar"><div style="width:${pct(plan)}"></div></div>
      <table><thead><tr><th>Measure</th><th>Base</th><th>Plan</th></tr></thead>
      <tbody><tr><td>Points served in 5 min</td><td>${old.within}</td><td>${plan.within}</td></tr>
      <tr><td>Mean time</td><td>${minutes(old.mean)}</td><td>${minutes(plan.mean)}</td></tr>
      <tr><td>P90 time</td><td>${minutes(old.p90)}</td><td>${minutes(plan.p90)}</td></tr></tbody></table>
      <div class="backup"><span><b>${outage.backup}</b> with backup</span><span><b>${outage.worst}</b> worst outage</span></div>`
    svg.querySelector('g').innerHTML=net.demand.map((v,i)=>{
      const [x,y]=data.points[v]
      return plan.times[i]<=5?'<circle cx="'+x+'" cy="'+y+'" r="20" fill="#57ebc4"/>':
        '<path d="M'+x+' '+y+'m0 -22l22 22 -22 22 -22 -22Z" fill="#ffc268"/>'
    }).join('')
    pins.forEach((p,i)=>{
      p.setAttribute('aria-pressed',String(chosen.includes(i)))
      p.classList.toggle('failed',i===offline)
    })
    drawStress(outage)
    drawTrace()
    $('#copy').textContent='Copy plan link'
    for(const k of ['count','speed','goal'])params.set(k,$('#'+k).value)
    params.set('sites',chosen.map(i=>letters[i]).join(''))
    if(road===null)params.delete('road')
    else params.set('road',road)
    if(offline<0)params.delete('off')
    else params.set('off',letters[offline])
    window.history.replaceState(null,'',url)
  }
  function solve(){
    const result=optimize(net,+$('#count').value,+$('#speed').value,$('#goal').value)
    chosen=result.chosen
    offline=-1
    render(result.tested)
  }
  $('#run').onclick=solve
  $('#clear').onclick=()=>{chosen=[];offline=-1;setRoad(null);render()}
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href);$('#copy').textContent='Link copied'}
    catch{prompt('Copy plan URL',location.href)}
  }
  const block=$('#block'),notice=$('#notice'),destination=$('#destination')
  net.demand.forEach((v,i)=>destination.add(new Option('Point '+(i+1),i+1)))
  if([...destination.options].some(o=>o.value===params.get('point')))destination.value=params.get('point')
  destination.onchange=()=>render()
  function drawTrace(){
    svg.querySelector('.route')?.remove()
    const result=$('#route-result')
    const index=+destination.value-1
    if(index<0){
      params.delete('point')
      result.textContent='Select a point to inspect its route'
      return
    }
    params.set('point',index+1)
    const trace=traceService(net,chosen,+$('#speed').value,offline,index)
    result.textContent=trace?'Hub '+letters[trace.hub]+' · '+Math.round(trace.metres)+' m · '+trace.minutes.toFixed(2)+' min':'No reachable hub'
    const [x,y]=data.points[net.demand[index]]
    const path=trace?'M'+trace.route.map(point).join('L'):''
    svg.insertAdjacentHTML('beforeend',`<g class="route" fill="none" stroke-linejoin="round">
      <path d="${path}" stroke="#0c2936" stroke-width="38"/>
      <path d="${path}" stroke="#f9fcff" stroke-width="22"/>
      <path d="${path}" stroke="#2776ed" stroke-width="13" stroke-dasharray="34 18"/>
      <circle cx="${x}" cy="${y}" r="43" stroke="white" stroke-width="14"/></g>`)
  }
  function setRoad(id){
    road=id
    net=id===null?original:withoutRoad(data,original,id)
    blocking=false
    const line=data.links[id]
    svg.querySelector('.closure')?.remove()
    if(line){
      const [a,b]=line
      const [x,y]=data.points[a], [u,v]=data.points[b]
      svg.insertAdjacentHTML('beforeend',`<g class="closure"><path stroke="#ff5959" stroke-width="34" stroke-linecap="round" d="M${point(a)}L${point(b)}"/><circle cx="${(x+u)/2}" cy="${(y+v)/2}" r="48" stroke="#fff" stroke-width="10" fill="#dc2727"/><path d="M${(x+u)/2-31} ${(y+v)/2}h62" stroke="white" stroke-width="14"/></g>`)
    }
  }
  function drawStress(outage){
    block.textContent=road!==null?'Reopen road':blocking?'Cancel':'Close a road'
    map.classList.toggle('blocking',blocking)
    block.setAttribute('aria-pressed',String(blocking||road!==null))
    notice.textContent=road!==null?'Segment '+road+' closed · routes recalculated':blocking?'Select a street on the map or choose a segment below.':''
    if(blocking){
      const select=document.createElement('select')
      select.setAttribute('aria-label','Road segment')
      select.add(new Option('Choose a segment',''))
      data.links.forEach((_,i)=>select.add(new Option('Segment '+i,i)))
      select.onchange=()=>{if(select.value){setRoad(+select.value);render();block.focus()}}
      notice.append(select)
    }
    const buttons=[{hub:-1,served:outage.served},...outage.cases]
    $('#cases').replaceChildren(...buttons.map(({hub,served})=>{
      const b=document.createElement('button')
      b.textContent=(hub<0?'All online':letters[hub]+' off')+' · '+served
      b.setAttribute('aria-pressed',String(offline===hub))
      b.onclick=()=>{
        offline=hub
        render()
        $('#cases [aria-pressed="true"]').focus({preventScroll:true})
      }
      return b
    }))
  }
  block.onclick=()=>{
    if(road!==null)setRoad(null)
    else blocking=!blocking
    render()
  }
  svg.onclick=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    if(!blocking){
      let distance=Infinity
      net.demand.forEach((id,i)=>{
        const [x,y]=data.points[id],d=Math.hypot(x-p.x,y-p.y)
        if(d<distance){distance=d;destination.value=String(i+1)}
      })
      render()
      return
    }
    const index=nearestRoad(data,p.x,p.y)
    if(index<0){notice.firstChild.textContent='Click closer to a street.';return}
    setRoad(index);render()
  }
  $('#export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([report(net,chosen,road)],{type:'text/csv'}))
    a.download='citypulse-outages.csv'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  const reportBox=$('#road-report'),progress=$('#road-progress')
  const scans=new Map()
  let scanWorker
  function stopScan(){
    scanWorker?.terminate()
    scanWorker=null
  }
  $('#road-close').onclick=()=>reportBox.close()
  reportBox.onclose=()=>{
    stopScan()
    params.delete('scan')
    window.history.replaceState(null,'',url)
  }
  $('#scan').onclick=()=>{
    const speed=+$('#speed').value,count=+$('#count').value
    const coordinates={sites:original.sites,demand:original.demand}
    $('#road-body').hidden=true
    progress.textContent='Finding shortest routes for 25 possible hubs…'
    reportBox.showModal()
    function ready(index){
      stopScan()
      scans.set(speed,index)
      const plans=roadSearch(index,count)
      const options=[roadImpact(index,chosen),roadImpact(index,plans[0].chosen)]
      const names=ids=>[12,...ids].map(i=>letters[i]).join(' + ')
      progress.textContent=plans.length.toLocaleString('en-US')+' plans × '+data.links.length.toLocaleString('en-US')+' single closures at '+speed+' km/h. All hubs online, including base M.'
      $('#road-body').hidden=false
      const cards=$('.road-plans')
      cards.replaceChildren()
      options.forEach((p,i)=>{
        const b=document.createElement('button')
        b.innerHTML='<span>'+(i?'Best worst-case plan':'Your sites')+' · '+names(p.chosen)+'</span><b>'+p.worst+' / 144 worst case</b><span>'+p.served+' normally · '+p.roads.length+' damaging closures</span>'
        b.onclick=()=>selectPlan(i)
        cards.append(b)
      })
      function selectPlan(i){
        const p=options[i]
        Array.from(cards.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
        const risk=$('#risk-map')
        const line=id=>'M'+point(data.links[id][0])+'L'+point(data.links[id][1])
        const path=(d,color,width)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>'
        risk.innerHTML=path(streets.join(''),'#426378',8)+
          path(p.roads.filter(id=>p.losses[id].length<4).map(line).join(''),'#ffbd5b',18)+
          path(p.roads.filter(id=>p.losses[id].length>=4).map(line).join(''),'#ff6560',26)+'<g></g>'
        const list=$('#risk-list')
        list.replaceChildren(...p.roads.map(id=>new Option('Road '+id+' · −'+p.losses[id].length,id)))
        list.disabled=$('#risk-play').disabled=!p.roads.length
        $('#risk-heading').textContent=names(p.chosen)+' · '+speed+' km/h'
        list.onchange=()=>{
          const id=+list.value,loss=p.losses[id]
          const overlay=risk.querySelector('g')
          overlay.replaceChildren()
          if(!loss){$('#risk-detail').textContent='No closure reduces coverage.';return}
          const [a,b]=data.links[id]
          const [x,y]=data.points[a],[u,v]=data.points[b]
          overlay.innerHTML=path(line(id),'#75ffdc',39)+'<circle cx="'+(x+u)/2+'" cy="'+(y+v)/2+'" r="84" stroke="#75ffdc" stroke-width="13" fill="none"/>'+
            loss.map(pointId=>{
              const [px,py]=data.points[original.demand[pointId-1]]
              return '<circle cx="'+px+'" cy="'+py+'" r="32" fill="#fff" stroke="#152e42" stroke-width="10"/>'
            }).join('')
          $('#risk-detail').textContent=(p.served-loss.length)+' points still served. White dots lose access within five minutes. Replay traces point '+loss[0]+'.'
        }
        list.onchange()
        function applyRoad(id){
          chosen=p.chosen.slice()
          offline=-1
          destination.value=id===null?'':String(p.losses[id][0])
          setRoad(id);render();reportBox.close()
          block.focus()
        }
        $('#risk-play').onclick=()=>applyRoad(+list.value)
        $('#risk-apply').onclick=()=>applyRoad(null)
        $('#risk-export').onclick=()=>{
          const csv=['segment,speed_kmh,hubs,normal,remaining,lost,affected_points']
          data.links.forEach((_,id)=>{
            const loss=p.losses[id]||[]
            csv.push([id,speed,names(p.chosen),p.served,p.served-loss.length,loss.length,loss.join('|')].join(','))
          })
          const a=document.createElement('a')
          a.href=URL.createObjectURL(new Blob([csv.join('\n')],{type:'text/csv'}))
          a.download='citypulse-roads.csv'
          a.click()
          setTimeout(()=>URL.revokeObjectURL(a.href),1000)
        }
      }
      selectPlan(0)
    }
    if(scans.has(speed))return ready(scans.get(speed))
    const fallback=()=>ready(roadIndex(data,coordinates,speed))
    try{
      const w=new Worker(new URL('./roads-worker.js',import.meta.url),{type:'module'})
      scanWorker=w
      w.onmessage=({data:{done,index}})=>{
        if(w!==scanWorker||!reportBox.open)return
        if(index)ready(index)
        else progress.textContent='Testing alternate paths · '+done+' of 25 hubs'
      }
      w.onerror=()=>{if(w===scanWorker&&reportBox.open)fallback()}
      w.postMessage({data,net:coordinates,speed})
    }catch{fallback()}
  }
  const dialog=$('#lab-report')
  $('#dismiss').onclick=()=>dialog.close()
  $('#stress').onclick=()=>{
    const count=+$('#count').value,speed=+$('#speed').value
    const {choices,tested}=optimize(net,count,speed,'robust')
    const current=outageCoverage(net,chosen,speed)
    const container=$('#compare-plans')
    container.innerHTML=`<p>${tested.toLocaleString('en-US')} plans at ${speed} km/h · ${road===null?'All streets open':'Segment '+road+' closed'}. Each bar counts points served within five minutes out of 144.</p>
      <div class="key"><span>All online</span><span>Worst single outage</span></div>`
    const list=[{chosen,...current},...choices]
    list.forEach(({chosen:ids,served,worst},i)=>{
      const btn=document.createElement('button')
      btn.className='alternative'
      const name=ids.map(id=>letters[id]).join(' + ')||'M'
      const bar=n=>'<span class="track"><i style="width:'+100*n/144+'%"></i><b>'+n+'</b></span>'
      btn.innerHTML='<span>'+name+'<small>'+(i?'Use plan':'Current')+'</small></span><span>'+bar(served)+bar(worst)+'</span>'
      btn.setAttribute('aria-description',served+' online, '+worst+' in worst outage')
      btn.disabled=i===0
      btn.onclick=()=>{chosen=ids;offline=-1;render();dialog.close()}
      if(i===1)container.insertAdjacentHTML('beforeend','<p><b>Best trade-offs</b> · Select a plan to apply it.</p>')
      container.append(btn)
    })
    dialog.showModal()
  }
  if(/^\d{1,4}$/.test(params.get('road'))&&data.links[+params.get('road')])setRoad(+params.get('road'))
  const off=params.get('off')
  if(off?.length===1&&[12,...chosen].includes(letters.indexOf(off)))offline=letters.indexOf(off)
  if(params.has('sites'))render()
  else solve()
  if(params.has('scan'))$('#scan').click()


}

function startPlanner(){
  const $=s=>document.querySelector(s)
  document.title='Hospital planner · CityPulse'
  document.body.className='planning'
  document.body.replaceChildren($('#planner-view').content.cloneNode(true))
  const params=new URLSearchParams(location.search)
  const saved=decode(location.hash.slice(1))
  const {plan,minute}=saved||{plan:regionalBase,minute:480}
  const hour=Math.floor(minute/15)/4
  const clock=[Math.floor(hour),hour%1*60].map(x=>String(x).padStart(2,'0')).join(':')
  $('#return').href='./#'+encode(plan,minute)
  $('#snapshot').textContent='REGIONAL STUDY   /   '+clock+'   /   38,400 RESIDENTS'
  const loading=$('#loading')
  function fail(message){
    loading.textContent=message
    $('#copy-study').hidden=true
  }
  if(!plan.regional||(!saved&&location.hash))return fail('Invalid regional link. Return to CityPulse to start a new study.')
  let thread,timeout
  function fallback(){
    clearTimeout(timeout)
    thread?.terminate()
    display(siteStudy(plan,hour))
  }
  try{
    thread=new Worker(new URL('./planner-worker.js',import.meta.url),{type:'module'})
    timeout=setTimeout(fallback,15000)
    thread.onerror=fallback
    thread.onmessage=e=>{clearTimeout(timeout);thread.terminate();display(e.data)}
    thread.postMessage({plan,hour})
  }catch{fallback()}

  function display(study){
    if(!study.limit)return fail('No affordable vacant centers. Return to the map and undo an investment to free a site or $30M.')
    const count=$('#count'),goal=$('#goal'),preview=$('#preview'),choices=$('#choices')
    const number=n=>n.toLocaleString('en-US')
    const name=id=>districts[region().nodes[id].district]
    const names=p=>study.sites.filter((_,i)=>p.mask&(1<<i)).map(name)
    const weatherForGoal=()=>goal.value==='fair'?'storm':goal.value
    for(let i=1;i<=study.limit;i++)count.add(new Option(i+' · $'+i*cost.health+'M',i))
    count.value=String(Math.min(study.limit,3))
    function restoreOption(select,value){
      if([...select.options].some(o=>o.value===value))select.value=value
    }
    restoreOption(count,params.get('count'))
    goal.value=plan.weather
    restoreOption(goal,params.get('goal'))
    preview.value=weatherForGoal()
    restoreOption(preview,params.get('preview'))
    let required=Number(params.get('pin')),ranked
    if(!Number.isInteger(required)||required<0||required>=2**study.sites.length||
      required.toString(2).split('1').length-1>+count.value)required=0
    loading.hidden=true
    $('#workspace').hidden=false
    function rank(selected){
      ranked=rankSites(study,+count.value,goal.value,required)
      choices.replaceChildren(...ranked.slice(0,20).map((p,i)=>new Option('#'+(i+1)+' · '+names(p).join(' + '),i)))
      restoreOption(choices,selected)
      render()
    }
    function render(){
      const idx=+choices.value,p=ranked[idx],weather=preview.value
      const next=sitePlan(plan,study.sites,p.mask)
      const reached=p.totals[weather],gain=reached-study.base.totals[weather]
      const query=new URLSearchParams({planner:'',count:count.value,goal:goal.value,preview:weather,pin:required,rank:idx})
      history.replaceState(null,'','?'+query+'#'+encode(plan,minute))
      $('#apply-sites').href='./#'+encode({...next,weather},minute)
      $('#funds').textContent='$'+(400-spend(next))+'M left'
      $('#headline').textContent='+'+number(gain)+' residents reached'
      $('#summary').textContent=number(reached)+' total · '+(reached/384).toFixed(1)+'% coverage · '+p[weather].filter(n=>!n).length+' districts at 0%'
      $('#search-count').textContent='RANK '+(idx+1)+' OF '+number(ranked.length)+' PLANS'
      $('#chosen').textContent=names(p).join(' + ')
      $('#unpin').disabled=!required
      const matrix=$('#matrix')
      matrix.replaceChildren()
      region().sites.forEach((id,i)=>{
        const j=study.sites.indexOf(id),bit=j<0?0:1<<j
        const pinned=!!(bit&required),selected=!!(bit&p.mask)
        const b=document.createElement('button')
        b.disabled=!bit||(!pinned&&required.toString(2).split('1').length-1>=+count.value)
        b.setAttribute('aria-pressed',String(pinned))
        b.className=selected?'proposed':''
        const pct=p[weather][i]/24,delta=p[weather][i]-study.base[weather][i]
        b.style.setProperty('--coverage',pct+'%')
        b.innerHTML='<span>'+districts[i]+'</span><strong>'+pct+'%</strong><small>'+(pinned?'Required':selected?'+ Hospital':!bit?'Occupied':'+'+number(delta)+' people')+'</small>'
        b.onclick=()=>{required^=bit;rank();matrix.children[i].focus()}
        matrix.append(b)
      })
      $('#weather-bars').innerHTML=conditions.map(w=>{
        const before=study.base.totals[w],after=p.totals[w]
        return '<div><b>'+w+'</b><span>'+number(before)+' → '+number(after)+'</span></div><i><em style="width:'+before/384+'%"></em><em style="width:'+(after-before)/384+'%"></em></i>'
      }).join('')
    }
    count.onchange=()=>{required=0;rank()}
    goal.onchange=()=>{preview.value=weatherForGoal();rank()}
    preview.onchange=choices.onchange=render
    $('#unpin').onclick=()=>{required=0;rank()}
    $('#copy-study').onclick=async()=>{
      try{await navigator.clipboard.writeText(location.href);$('#copy-study').textContent='Copied';setTimeout(()=>$('#copy-study').textContent='Copy study link',2000)}
      catch{prompt('Copy this study link',location.href)}
    }
    $('#site-export').onclick=()=>{
      const rows=['rank,hour,goal,sites,investment_m,clear,rain,storm,min_storm_district,scenario']
      ranked.forEach((p,i)=>rows.push([i+1,clock,goal.value,names(p).join(' + '),p.count*cost.health,
        ...conditions.map(w=>p.totals[w]),p.fair[0],encode({...sitePlan(plan,study.sites,p.mask),weather:preview.value},minute)].join(',')))
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}))
      a.download='hospital-plans.csv';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
    rank(params.get('rank'))
  }
}

function startCooling(data){
  const $=s=>document.querySelector(s)
  document.title='Cooling access · CityPulse'
  document.body.className='cooling'
  document.body.replaceChildren($('#cooling-view').content.cloneNode(true))
  const net=buildNetwork(data),letter=i=>String.fromCharCode(65+i)
  const point=v=>data.points[v].join(' ')
  const params=new URLSearchParams(location.search)
  const inspect=$('#cool-point'),pop=$('#pop'),hour=$('#hour')
  for(const id of coolingHubs)$('#off').add(new Option('Center '+letter(id),id))
  net.sites.forEach((_,id)=>{if(!coolingHubs.includes(id))pop.add(new Option('Site '+letter(id),id))})
  net.demand.forEach((_,i)=>inspect.add(new Option('Point '+(i+1),i+1)))
  const fields=['speed','minutes','seats','off','flex','pop','cool-point']
  for(const id of fields){
    const input=$('#'+id)
    if([...input.options].some(o=>o.value===params.get(id)))input.value=params.get(id)
  }
  if(/^(9|1[0-9])$/.test(params.get('hour')))hour.value=params.get('hour')
  $('#cool-streets').innerHTML='<path d="'+data.links.map(([a,b])=>'M'+point(a)+'L'+point(b)).join('')+'"/>'
  const previous=new Map()
  function path(hub,v){
    if(!previous.has(hub)){
      const prev=[]
      distances(net.graph,net.sites[hub],prev)
      previous.set(hub,prev)
    }
    const prev=previous.get(hub)
    let d='M'+point(v)
    while(v!==net.sites[hub]){v=prev[v];d+='L'+point(v)}
    return d
  }
  let study,active,options,key=0,worker,timer,timeout
  let motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
  function setMotion(){
    document.body.classList.toggle('still',!motion)
    $('#motion').textContent=motion?'Pause motion':'Animate routes'
  }
  setMotion()
  $('#motion').onclick=()=>{motion=!motion;setMotion();if(!motion)pause()}
  function pause(){
    stopDrill()
    clearInterval(timer);timer=null;$('#cool-play').textContent='Play day'
  }
  $('#cool-play').onclick=()=>{
    if(timer)return pause()
    stopDrill()
    $('#cool-play').textContent='Pause day'
    timer=setInterval(()=>{
      if(!study||document.hidden)return
      hour.value=+hour.value===19?9:+hour.value+1
      request()
    },1650)
  }
  function request(){
    key++
    study=null
    clearTimeout(timeout)
    options=Object.fromEntries(['hour','speed','minutes','seats','off','flex'].map(id=>[id,+$('#'+id).value]))
    const riskKey=[options.hour,options.speed,options.minutes,options.seats,options.flex].join(',')
    if(riskKey!==riskSignature){
      resetRisk()
      riskSignature=riskKey
    }
    const signature=[options.speed,options.minutes,options.seats,options.off,options.flex].join(',')
    if(signature!==daySignature){
      daySignature=signature
      stopDay()
      $('#day-bars').replaceChildren()
      $('#day-result').textContent='Rank sites by total seats filled across 11 hourly snapshots. Seats can be reassigned each hour.'
    }
    $('#move-export').disabled=true
    $('#seat-cards').replaceChildren()
    $('#hour-label').textContent=String(options.hour).padStart(2,'0')+':00'
    $('#recommend').disabled=$('#cool-export').disabled=$('#cool-copy').disabled=true
    $('#cool-numbers').setAttribute('aria-busy','true')
    if(worker){
      worker.postMessage({options,key,network:key===1?{paths:net.paths,demand:net.demand,sites:net.sites}:null})
      timeout=setTimeout(fallback,5000)
    }else fallback()
  }
  function fallback(){
    worker?.terminate();worker=null
    accept({key,study:coolingStudy(net,options)})
  }
  function accept(result){
    if(result.key!==key)return
    clearTimeout(timeout)
    study=result.study
    $('#cool-numbers').setAttribute('aria-busy','false')
    $('#cool-export').disabled=$('#cool-copy').disabled=false
    render()
  }
  function render(){
    if(!study)return
    const {ranked,demand,base}=study,best=ranked[0]
    active=ranked.find(p=>p.id===+pop.value)||base
    const {seated,far,full,hubs,flows,loads}=active
    const focused=+inspect.value-1
    const query=new URLSearchParams('cooling')
    if(riskData){
      query.set('risk',plan.value)
      markCase()
    }
    $('#closed-marker').innerHTML=options.off<0?'':'<g transform="translate('+point(net.sites[options.off])+')"><circle r="78" fill="#802f27" stroke="#ffbe98" stroke-width="10"/><text y="23" text-anchor="middle" font-size="63" font-weight="800" fill="white">'+letter(options.off)+'×</text></g>'
    for(const id of ['hour',...fields])if($('#'+id).value)query.set(id,$('#'+id).value)
    history.replaceState(null,'','?'+query)
    $('#cool-numbers').innerHTML='<strong>'+seated+'</strong> of '+(seated+far+full)+' seated<div><span>'+far+' too far</span><span>'+full+' blocked by capacity</span></div>'
    $('#recommend').disabled=active===best
    $('#recommend').textContent=(active===best?'Using':'Open')+' best site '+letter(best.id)+' · +'+(best.seated-base.seated)+' seats filled'
    $('#trade').textContent=(active===base?'Five fixed sites · '+hubs.length+' open':'Site '+letter(active.id)+' · +'+(seated-base.seated)+' seated vs no pop-up')+' · '+(seated?(active.metres/seated*.06/options.speed).toFixed(1)+' min average walk':'No assigned walks')
    const meters=$('#occupancy')
    if(meters.children.length!==hubs.length)meters.innerHTML=hubs.map(()=>'<div><b></b><i><em></em></i><span></span></div>').join('')
    hubs.forEach((hub,i)=>{
      const row=meters.children[i]
      row.firstChild.textContent=letter(hub)
      row.querySelector('em').style.width=100*loads[i]/active.capacity[i]+'%'
      row.lastChild.textContent=loads[i]+' / '+active.capacity[i]
    })
    drawAllocation()
    const routes=[],gaps=[]
    const mapped=riskData&&(active===base?riskData.base:riskData.sites.find(s=>s.id===active.id))
    const losses=mapped?.rows.find(r=>r.off===options.off)?.losses
    const lossKey=$('#loss-key')
    lossKey.hidden=!losses||options.off===-1
    if(!lossKey.hidden){
      const affected=losses.filter(Boolean).length
      lossKey.textContent='◎ '+affected+' points lost seats vs all open. Rings mark local decreases, before gains elsewhere.'
    }
    net.demand.forEach((v,i)=>{
      const [x,y]=data.points[v]
      const gap=demand[i]-flows[i].reduce((a,b)=>a+b,0)
      const far=hubs.every(h=>net.paths[h][v]>options.minutes*options.speed*1000/60)
      const r=18+demand[i]*2
      const shape=far?'<path d="M0 -34L34 28H-34Z" fill="#ff946c"/>':gap?
        '<rect x="-24" y="-24" width="48" height="48" transform="rotate(45)" fill="#ffd36b"/>':
        '<circle r="'+r+'" fill="#7ae6ce"/>'
      gaps.push('<g transform="translate('+x+' '+y+')"><title>Point '+(i+1)+' · '+gap+' unmet</title>'+shape+(focused===i?'<circle r="63" fill="none" stroke="white" stroke-width="11"/>':'')+'</g>')
      if(losses?.[i])gaps.push('<g transform="translate('+x+' '+y+')"><circle class="loss-ring" r="49" fill="none" stroke="#ffaad7" stroke-width="9"><title>Point '+(i+1)+' · '+losses[i]+' fewer seated</title></circle></g>')
      if(focused>=0&&focused!==i)return
      const info=[]
      flows[i].forEach((n,j)=>{
        if(!n)return
        const h=hubs[j]
        routes.push('<path d="'+path(h,v)+'" stroke-width="'+(focused===i?19:6+n)+'"/>')
        info.push(n+' to '+letter(h)+' ('+(net.paths[h][v]*.06/options.speed).toFixed(1)+' min)')
      })
      if(focused===i)$('#point-label').textContent=[...info,...(gap?[gap+(far?' too far':' without a seat')]:[])].join(' · ')
    })
    if(focused<0)$('#point-label').textContent='Select a point to trace its allocation.'
    $('#walks').innerHTML=routes.join('')
    $('#gaps').innerHTML=gaps.join('')
    $('#centers').innerHTML=hubs.map(h=>{
      const [x,y]=data.points[net.sites[h]]
      return '<g transform="translate('+x+' '+y+')"><circle class="wave" r="90"/><circle r="69" fill="'+(h===active.id?'#ffd36b':'white')+'"/><text y="29">'+letter(h)+'</text></g>'
    }).join('')
  }
  function drawAllocation(){
    const {base,ranked}=study,best=ranked[0]
    const {seats,flex}=options
    const cards=$('#seat-cards')
    cards.replaceChildren()
    for(const [title,plan,slots] of [
      ['Fixed centers',base.fixed,base.hubs.length*seats],
      ['Same seats · '+flex+'% flexible',base,base.hubs.length*seats],
      ['Add site '+letter(best.id)+' · '+flex+'% flexible',best,best.hubs.length*seats]
    ]){
      const card=document.createElement('div')
      const avg=plan.seated?(plan.metres/plan.seated*.06/options.speed).toFixed(1)+' min walk':'No walks'
      card.innerHTML='<b>'+title+'</b><strong>'+plan.seated+' <span>of '+slots+' seats filled</span></strong><i><em style="width:'+100*plan.seated/(best.hubs.length*seats)+'%"></em></i><span>'+avg+' on average</span>'
      cards.append(card)
    }
    const changes=active.transfers
    const gain=active.seated-active.fixed.seated
    const average=p=>p.seated?(p.metres/p.seated*.06/options.speed).toFixed(2):'—'
    $('#seat-impact').textContent=flex?
      'Selected layout · Move '+active.moves+' seats for '+gain+' additional visitors. Average walk changes from '+average(active.fixed)+' to '+average(active)+' minutes with the same centers.':
      'Choose a transfer limit or try the 200-seat example to see how far the existing seats can go.'
    const list=$('#move-list')
    list.replaceChildren()
    for(const {from,to,count} of changes){
      const tag=document.createElement('span')
      tag.textContent=letter(active.hubs[from])+' → '+letter(active.hubs[to])+' · '+count+(count===1?' seat':' seats')
      list.append(tag)
    }
    $('#move-export').disabled=false
    $('#move-export').onclick=()=>{
      pause()
      const lines=['hour,site,limit_percent,initial_seats,planned_seats,filled_seats,send_to']
      active.hubs.forEach((id,i)=>{
        const transfers=changes.filter(t=>t.from===i).map(t=>letter(active.hubs[t.to])+' '+t.count).join('|')
        lines.push([options.hour,letter(id),flex,seats,active.capacity[i],active.loads[i],transfers].join(','))
      })
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}))
      a.download='cooling-seat-plan.csv';a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
  }
  let dayWorker,dayTimeout,daySignature
  const runDay=$('#day-run')
  function stopDay(){
    dayWorker?.terminate()
    dayWorker=null
    clearTimeout(dayTimeout)
    runDay.disabled=false
  }
  runDay.onclick=()=>{
    pause()
    runDay.disabled=true
    const settings=options
    const result=$('#day-result'),bars=$('#day-bars')
    result.textContent='Checking every site from 09:00 to 19:00…'
    function show([best]){
      stopDay()
      const gain=best.seated-best.rows.reduce((n,r)=>n+r.base,0)
      result.textContent='Site '+letter(best.id)+' · '+gain+' extra seats filled across 11 snapshots. Counts can include repeat visitors. Seats reset each hour. Select an hour to inspect the map.'
      const peak=Math.max(1,...best.rows.map(r=>r.seated))
      bars.replaceChildren(...best.rows.map(({hour:h,seated,base,unmet})=>{
        const button=document.createElement('button')
        const time=String(h).padStart(2,'0')+':00'
        button.title=time+' · '+seated+' seated with site '+letter(best.id)+', '+(seated-base)+' extra, '+unmet+' unserved'
        button.innerHTML='<b>'+seated+'</b><i style="height:'+Math.round(76*seated/peak)+'px"></i>'+time
        button.onclick=()=>{
          pause()
          hour.value=h
          pop.value=best.id
          request()
          $('#cool-numbers').scrollIntoView({block:'center'})
        }
        return button
      }))
    }
    const local=()=>show(coolingDay(net,settings))
    try{
      const job=new Worker(new URL('./cooling-worker.js',import.meta.url),{type:'module'})
      dayWorker=job
      job.onmessage=e=>{if(dayWorker===job)show(e.data)}
      job.onerror=()=>{if(dayWorker===job)local()}
      dayTimeout=setTimeout(local,10000)
      job.postMessage({day:true,options:settings,network:{paths:net.paths,demand:net.demand,sites:net.sites}})
    }catch{local()}
  }
  const runRisk=$('#risk-run'),note=$('#risk-note'),plan=$('#risk-plan'),play=$('#risk-play')
  const intro=note.textContent
  let riskData,riskJob,riskTimeout,riskSignature,drill
  function stopDrill(){
    clearInterval(drill)
    drill=null
    play.textContent='Play closures'
  }
  function resetRisk(){
    stopDrill()
    riskJob?.terminate()
    clearTimeout(riskTimeout)
    riskJob=riskData=null
    runRisk.disabled=false
    $('#risk-output').hidden=true
    note.textContent=intro
  }
  function markCase(){
    const changes=$('#risk-loss')
    changes.replaceChildren()
    const site=riskData.sites.find(p=>p.id===+plan.value)
    if(options.off>=0&&pop.value===plan.value){
      const {losses}=site.rows.find(r=>r.off===options.off)
      const ranked=losses.map((n,i)=>({n,i})).filter(p=>p.n).sort((a,b)=>b.n-a.n)
      changes.textContent=ranked.length?'Largest local drops vs all open':'No point lost seats in this closure.'
      for(const {i,n} of ranked.slice(0,3)){
        const button=document.createElement('button')
        button.textContent='Point '+(i+1)+' · '+n+' fewer'
        button.onclick=()=>{pause();applyCase(options.off,i+1);$('#heat-map').scrollIntoView({block:'center'})}
        changes.append(button)
      }
    }
    for(const b of $('#risk-bars').children)b.setAttribute('aria-pressed',String(+b.dataset.off===options.off&&pop.value===plan.value))
    $('#risk-current').textContent=study?(options.off<0?'All open':letter(options.off)+' closed')+' · '+(pop.value==='-1'?'No pop-up':'Site '+letter(+pop.value))+' · '+active.seated+' seated on map':'Updating map…'
  }
  function applyCase(off,pointId=''){
    $('#off').value=off
    pop.value=plan.value
    inspect.value=pointId
    request()
  }
  function drawRisk(){
    const site=riskData.sites.find(p=>p.id===+plan.value)
    const bars=$('#risk-bars')
    bars.replaceChildren()
    const maximum=options.seats*6
    for(const [i,row] of site.rows.entries()){
      const b=document.createElement('button')
      b.dataset.off=row.off
      const before=riskData.base.rows[i].seated
      b.innerHTML='<span>'+(i?'Close '+letter(row.off):'All open')+'</span><strong>'+row.seated+'</strong><i><em style="width:'+100*row.seated/maximum+'%"></em></i><span>vs '+before+' · +'+(row.seated-before)+'</span>'
      b.onclick=()=>{pause();applyCase(row.off);$('#heat-map').scrollIntoView({block:'center'})}
      bars.append(b)
    }
    markCase()
    const points=$('#risk-points')
    points.textContent='Priority points'
    const gaps=site.gaps.map((n,i)=>({n,i})).filter(g=>g.n).sort((a,b)=>b.n-a.n).slice(0,3)
    if(!gaps.length)points.textContent='All visits served in every closure.'
    for(const {n,i} of gaps){
      const button=document.createElement('button')
      button.textContent='Point '+(i+1)+' · '+n+' unmet'
      button.title='Inspect the largest gap here with '+letter(site.peakGap[i].off)+' closed'
      button.onclick=()=>{pause();applyCase(site.peakGap[i].off,i+1);$('#heat-map').scrollIntoView({block:'center'})}
      points.append(button)
    }
  }
  function compareRisk(preferred,scroll){
    pause()
    resetRisk()
    runRisk.disabled=true
    note.textContent='Testing 20 sites against five closures…'
    const settings=options
    function show(data){
      resetRisk()
      riskData=data
      const {base,sites,normalId}=data,best=sites[0],normal=sites.find(p=>p.id===normalId)
      note.textContent='At '+$('#hour-label').textContent+', site '+letter(best.id)+' serves at least '+best.worst.seated+' visitors across five single-center closures. The lowest coverage without a pop-up is '+base.worst.seated+'.'
      $('#risk-stats').innerHTML=[['No pop-up',base],['Best all open · '+letter(normal.id),normal],['Best worst case · '+letter(best.id),best]].map(([name,p])=>
        '<div><b>'+name+'</b><strong>'+p.worst.seated+' <span>worst case</span></strong><span>'+p.normal.seated+' all open · '+letter(p.worst.off)+' closed at minimum</span></div>').join('')
      plan.replaceChildren(...sites.map(p=>new Option('Site '+letter(p.id)+' · min '+p.worst.seated,p.id)))
      if(sites.some(p=>String(p.id)===preferred))plan.value=preferred
      $('#risk-output').hidden=false
      drawRisk()
      if(scroll&&preferred==='demo')applyCase(best.worst.off)
      else if(study)render()
      if(scroll)$('#risk').scrollIntoView({block:'center'})
    }
    const local=()=>show(coolingRisk(net,settings))
    try{
      const job=new Worker(new URL('./cooling-worker.js',import.meta.url),{type:'module'})
      riskJob=job
      job.onmessage=e=>{if(job===riskJob)show(e.data)}
      job.onerror=()=>{if(job===riskJob)local()}
      riskTimeout=setTimeout(local,12000)
      job.postMessage({risk:true,options:settings,network:{paths:net.paths,demand:net.demand,sites:net.sites}})
    }catch{local()}
  }
  runRisk.onclick=()=>compareRisk(null,true)
  $('#risk-demo').onclick=()=>{
    pause()
    for(const [id,value] of Object.entries({hour:14,speed:4,minutes:10,seats:70,off:-1,flex:25,pop:-1,'cool-point':''}))$('#'+id).value=value
    request()
    compareRisk('demo',true)
  }
  plan.onchange=()=>{pause();drawRisk();applyCase(options.off)}
  play.onclick=()=>{
    if(drill)return stopDrill()
    pause()
    play.textContent='Stop drill'
    let i=0
    applyCase(coolingHubs[i++])
    drill=setInterval(()=>{
      if(!study||document.hidden)return
      if(i===coolingHubs.length)return stopDrill()
      applyCase(coolingHubs[i++])
    },2000)
  }
  $('#risk-export').onclick=()=>{
    pause()
    const lines=['hour,speed_kmh,limit_min,seats_per_site,flex_percent,pop_up,closed,seated,too_far,full,walking_metres']
    for(const p of [riskData.base,...riskData.sites])for(const r of p.rows){
      lines.push([options.hour,options.speed,options.minutes,options.seats,options.flex,p.id<0?'none':letter(p.id),r.off<0?'none':letter(r.off),r.seated,r.far,r.full,r.metres].join(','))
    }
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}))
    a.download='cooling-closures.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  $('#seat-demo').onclick=()=>{
    pause()
    for(const [id,value] of Object.entries({hour:14,speed:3,minutes:10,seats:40,off:-1,flex:25,pop:-1,'cool-point':''}))$('#'+id).value=value
    request()
    $('#seat-study').scrollIntoView({block:'nearest'})
  }
  $('#heat-map').onclick=e=>{
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform($('#heat-map').getScreenCTM().inverse())
    let min=110
    inspect.value=''
    net.demand.forEach((v,i)=>{
      const [x,y]=data.points[v],d=Math.hypot(x-p.x,y-p.y)
      if(d<min){min=d;inspect.value=String(i+1)}
    })
    render()
  }
  $('#recommend').onclick=()=>{pause();pop.value=String(study.ranked[0].id);render()}
  for(const id of fields)$('#'+id).onchange=()=>{pause();if(id==='pop'||id==='cool-point')render();else request()}
  hour.oninput=()=>{pause();request()}
  $('#cool-copy').onclick=async()=>{
    pause()
    try{await navigator.clipboard.writeText(location.href);$('#cool-copy').textContent='Link copied';setTimeout(()=>$('#cool-copy').textContent='Share study',1600)}
    catch{prompt('Copy study link',location.href)}
  }
  $('#cool-export').onclick=()=>{
    pause()
    const rows=[['hour','speed_kmh','limit_min','initial_seats_per_site','flex_percent','point','demand','too_far','no_seat',...active.hubs.map(letter)].join(',')]
    active.flows.forEach((row,i)=>{
      const unmet=study.demand[i]-row.reduce((a,b)=>a+b,0)
      const far=active.hubs.every(h=>net.paths[h][net.demand[i]]>options.minutes*options.speed*1000/60)
      rows.push([options.hour,options.speed,options.minutes,options.seats,options.flex,i+1,study.demand[i],far?unmet:0,far?0:unmet,...row].join(','))
    })
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}))
    a.download='cooling-assignments.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  try{
    worker=new Worker(new URL('./cooling-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=e=>accept(e.data)
    worker.onerror=fallback
  }catch{}
  request()
  if(params.has('risk'))compareRisk(params.get('risk'),false)
}
