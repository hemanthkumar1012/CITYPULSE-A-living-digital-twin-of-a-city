import '@fontsource-variable/inter/index.css'
import './style.css'
import {createIcons,Activity,MapPin,CircleHelp,Undo2,RotateCcw,Columns2,ArrowUpRight,Boxes,Car,Wind,Ambulance,LocateFixed,Rotate3d,Plus,Minus,Pause,Play,X,MousePointer2,Construction,TrainFront,Hospital,Trees,Clock3} from 'lucide'
import {initial,spend,edit,cost,roads,encode,decode,buildNetwork,evaluate,optimize} from './model.js'

if(new URLSearchParams(location.search).has('lab')){
  import('./bengaluru.json').then(({default:data})=>startLab(data))
}else{
  import('./city.js').then(({city})=>startCity(city))
}

function startCity(city){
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


}

function startLab(data){
  const net=buildNetwork(data)
  const $=s=>document.querySelector(s)
  const url=new URL(location.href)
  const params=url.searchParams
  const letters='ABCDEFGHIJKLMNOPQRSTUVWXY'
  document.title='CityPulse · Bengaluru Access Lab'
  document.body.className='access'
  document.body.replaceChildren($('#lab-view').content.cloneNode(true))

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


}
