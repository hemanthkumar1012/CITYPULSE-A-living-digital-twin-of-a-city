import * as T from 'three'
import {nodes as classicNodes,roads as classicRoads,rng} from './model.js'

export function city(canvas,pick,world){
  const large=!!world
  const {nodes,roads}=world||{nodes:classicNodes,roads:classicRoads}
  const extent=large?200:34,homeZoom=large?.46:1
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-40,40,30,-30,.1,1300)
  scene.background=new T.Color(0xb5dcc8)
  const sun=new T.DirectionalLight(0xfff6e0,2.35)
  sun.position.set(-30,55,20)
  const sky=new T.HemisphereLight(0xfffcf8,0xc0d4ef,1.83)
  scene.add(sun,sky)
  const matrix=new T.Object3D(),rand=rng(284),choose=a=>a[Math.floor(rand()*a.length)]
  const cube=new T.BoxGeometry(),flat=new T.MeshBasicMaterial(),solid=new T.MeshLambertMaterial({flatShading:true})
  const boxes=[],leaves=[],paint=[],windows=[],lit=rng(89)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function box(...a){boxes.push(a)}
  function stamp(m,i,[color,x,y,z,w,h,d,r=0]){
    matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.y=r
    matrix.updateMatrix();m.setMatrixAt(i,matrix.matrix);m.setColorAt(i,new T.Color(color))
  }
  function mesh(a,g=cube,mat=solid){
    const m=new T.InstancedMesh(g,mat,a.length)
    a.forEach((v,i)=>stamp(m,i,v));scene.add(m);return m
  }
  function tree(x,z){
    const h=.68+rand()*.92
    box(0x806e56,x,.46,z,.11,.75,.11)
    leaves.push([choose([0x54a864,0x7abd59,0x319368,0x84c658,0xa7cf61]),x,.55+h*.46,z,h*.82,h,h*.82])
    paint.push([0x80ad78,x+.19,.161,z-.12,h*.66,.014,h*.58])
  }
  function building(x,z,w,d,h){
    const glass=h>5 && rand()<.55
    const wall=glass?choose([0x6fa6bc,0x7fb5c6,0x95bed2]):choose([0xf6efe0,0xeae6d8,0xe3edf0,0xfff6e7,0xf2d3b0,0xd5e4e8])
    box(0xb0bdb8,x+.19,.174,z-.17,w+.21,.03,d+.2)
    box(wall,x,.19+h/2,z,w,h,d)
    const band=glass?0xbcdbe3:choose([0x7491a3,0x8ba2ae,0x809aa8])
    for(let y=.72;y<h+.1;y+=glass?.7:.84)box(band,x,y,z,w+.02,glass?.08:.29,d+.02)
    for(let y=.72;y<h+.1;y+=.84){
      const color=lit()>.35?0xffd596:0x8fdfff
      for(const k of [-.27,0,.27]){
        if(lit()>.58)windows.push([color,x+k*w,y,z,w*.15,.18,d+.065])
        if(lit()>.58)windows.push([color,x,y,z+k*d,w+.065,.18,d*.15])
      }
    }
    for(const k of [-.45,.45]){
      box(wall,x+k*w,h/2+.19,z,w*.105,h,d+.05)
      box(wall,x,h/2+.19,z+k*d,w+.05,h,d*.105)
    }
    box(0xf4f3e9,x,h+.22,z,w+.11,.15,d+.11)
    box(0xcbd5d4,x,h+.31,z,w*.84,.05,d*.84)
    box(0xeff3ed,x-w*.18,h+.48,z-d*.12,w*.32,.32,d*.36)
    if(h>7)box(0x687e88,x-w*.18,h+.86,z-d*.12,.05,.8,.05)
  }
  box(0x95c68a,0,-.6,0,1400,1,1400)
  paint.push([0x49baca,5,-.071,0,8,.1,1400])
  const river=large?440:130
  for(let i=0;i<(large?720:240);i++)paint.push([0x7fd5d8,1.3+rand()*7.2,-.007,(rand()-.5)*river,.065,.02,.2+rand()*.85])
  for(const x of [1.26,8.74])box(0xe8daba,x,.015,0,.45,.26,river)
  const lo=large?-19:-7,hi=large?20:7
  for(let i=lo;i<hi;i++)for(let j=lo;j<hi;j++){
    const x=i*10+5,z=j*10+5
    if(i===0)continue
    const park=(i===-1&&j===0)||(i===1&&j===-2)||rand()<.14
    box(0xe3e1d2,x,.04,z,8.42,.19,8.42)
    box(park?0x98cf73:0xd1d9ce,x,.145,z,7.64,.028,7.64)
    if(park){
      box(0xeddab1,x,.165,z,7.62,.02,.48)
      box(0xeddab1,x,.165,z,.49,.02,7.62)
      for(let k=0;k<(large?12:28);k++)tree(x+rand()*6.9-3.45,z+rand()*6.9-3.45)
    }else{
      const core=large?Math.exp(-Math.min(...world.sites.map(v=>(x-nodes[v].x)**2+(z-nodes[v].z)**2))/430):
        Math.exp(-Math.min((x+9)**2+(z+7)**2,(x-17)**2+(z-12)**2)/150)
      for(let a of [-1,1])for(let b of [-1,1]){
        const bx=x+a*1.79,bz=z+b*1.8
        if(rand()<.2){for(let k=0;k<5;k++)tree(bx+rand()*2-1,bz+rand()*2-1);continue}
        building(bx,bz,2+rand()*1.15,2+rand()*1.13,1+rand()*2.6+core*(1+rand()**2*12))
      }
    }
    for(let k=-3;k<=3;k+=large?3:1.5){if(rand()<.7)tree(x+k,z+3.63);if(rand()<.72)tree(x-3.6,z+k)}
  }
  for(let k=lo;k<=hi;k++){
    paint.push([0x87949a,k*10,.01,large?5:0,1.65,.08,large?392:150],[0x87949a,5*lo,.01,k*10,-10*lo,.08,1.65],[0x87949a,5*hi+5,.01,k*10,10*hi-10,.08,1.65])
  }
  const streets=roads.map(([a,b])=>{
    const A=nodes[a],B=nodes[b],x=(A.x+B.x)/2,z=(A.z+B.z)/2,r=A.x===B.x?Math.PI/2:0
    if(x===5){
      paint.push([0x82909a,x,.02,z,10,.08,1.7])
      for(const f of [-1,1])box(0xf9ebcc,x,.14,z+f*.86,8,.32,.135)
    }
    for(let k=-3;k<=3;k++)paint.push([0xffedbd,x+(r?0:k),.087,z+(r?k:0),.48,.02,.055,r])
    for(const k of [-1,1])for(let l=-2;l<=2;l++)paint.push([0xf3eee0,x+(r?l*.26:k*3.84),.09,z+(r?k*3.84:l*.26),.35,.02,.128,r])
    return {x,z,r,A}
  })
  const roadsMaterial=flat.clone(),lights=flat.clone()
  function batches(items,geometry,material){
    if(!large)return [mesh(items,geometry,material)]
    const tiles=new Map()
    for(const item of items){
      const key=Math.floor(item[1]/50)+':'+Math.floor(item[3]/50)
      if(!tiles.has(key))tiles.set(key,[])
      tiles.get(key).push(item)
    }
    return [...tiles.values()].map(tile=>mesh(tile,geometry,material))
  }
  batches(boxes);batches(leaves,new T.IcosahedronGeometry(.55,0));batches(paint,cube,roadsMaterial)
  const lamps=batches(windows,cube,lights)
  const boats=Array.from({length:large?20:6},(_,i)=>{
    const hull=mesh([[0xf0fafb,0,.14,0,.72,.27,1.85],
      [i%2?0x2e537a:0xf29752,0,.37,.12,.55,.26,.87],
      [0xffedab,0,.54,.12,.56,.08,.89],
      [0xacedef,.32,0,-1.35,.09,.04,1.32,.2],
      [0xacedef,-.32,0,-1.35,.09,.04,1.32,-.2]],cube,flat)
    hull.rotation.y=i%2?Math.PI:0
    return hull
  })
  let night=0,shade=0,orbit=false,transition
  const daySky=new T.Color(0xfffcf8),blueSky=new T.Color(0x6594ec)
  const waterDay=new T.Color(0xffffff),waterNight=new T.Color(0x33486b)
  function lighting(){
    sun.intensity=2.35-2.13*shade
    sky.intensity=1.83-1.44*shade
    sky.color.lerpColors(daySky,blueSky,shade)
    sky.groundColor.copy(sky.color)
    roadsMaterial.color.lerpColors(waterDay,waterNight,shade)
    for(const lamp of lamps)lamp.visible=shade>.23
    lights.color.setScalar(shade)
  }
  function setNight(on){
    night=Number(on)
    if(reduced.matches)shade=night
    lighting();dirty=true
  }
  lighting()
  const center=new T.Vector3(2,0,2),screen=new T.Vector3()
  let angle=.57,zoom=homeZoom,drag,dirty=true,tool='inspect'
  const hover=document.querySelector('#hover')
  function view(){
    const w=innerWidth,h=innerHeight,s=(w<700?39:54)/zoom
    Object.assign(camera,{left:-s*w/h/2,right:s*w/h/2,top:s/2,bottom:-s/2})
    camera.position.set(Math.sin(angle)*475,435,Math.cos(angle)*475).add(center)
    camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld();dirty=true
    hover.hidden=true
  }
  function resize(){renderer.setSize(innerWidth,innerHeight,false);view()}
  resize();window.addEventListener('resize',resize)
  function project({x,z}){
    screen.set(x,0,z).project(camera)
    return [(screen.x+1)*innerWidth/2,(1-screen.y)*innerHeight/2]
  }
  function nearest(e){
    let best=Infinity,result
    const sites=tool==='closed'?streets:nodes
    sites.forEach((p,i)=>{
      const [x,y]=project(p),d=Math.hypot(e.clientX-x,e.clientY-y)
      if(d<best){best=d;result={x,y,i}}
    })
    return best<Math.max(34,innerHeight*zoom*.095)?result:null
  }
  canvas.onpointerdown=e=>{transition=null;canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,moved:false}}
  canvas.onpointermove=e=>{
    if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(Math.hypot(dx,dy)>4||drag.moved){
        const s=(camera.top-camera.bottom)/innerHeight
        center.x=T.MathUtils.clamp(center.x-s*(dx*Math.cos(angle)+dy*Math.sin(angle)*1.48),-extent,extent)
        center.z=T.MathUtils.clamp(center.z-s*(-dx*Math.sin(angle)+dy*Math.cos(angle)*1.48),-extent,extent)
        view();drag={x:e.clientX,y:e.clientY,moved:true}
      }
    }else{
      const p=nearest(e);hover.hidden=!p
      if(p){hover.style.left=p.x+'px';hover.style.top=p.y+'px'}
    }
  }
  canvas.onpointerleave=()=>hover.hidden=true
  canvas.onpointercancel=()=>drag=null
  canvas.onpointerup=e=>{const p=nearest(e);if(drag&&!drag.moved)pick(p?.i);drag=null}
  function control(k){
    const home=k==='home',target=transition?.to||[angle,zoom,center.x,center.z]
    const to=home?[angle+Math.atan2(Math.sin(.57-angle),Math.cos(.57-angle)),homeZoom,2,2]:
      [target[0]+(k==='rotate'?Math.PI/2:0),T.MathUtils.clamp(target[1]*(k==='plus'?1.25:k==='minus'?.8:1),large?.14:.65,2.6),target[2],target[3]]
    transition={from:[angle,zoom,center.x,center.z],to,since:performance.now(),duration:reduced.matches?0:k==='rotate'||home?540:190}
    dirty=true
  }
  function fly(i){
    const dest=nodes[i]
    transition={from:[angle,zoom,center.x,center.z],to:[angle,.68,dest.x,dest.z],since:performance.now(),duration:reduced.matches?0:850}
    dirty=true
  }
  canvas.onwheel=e=>{e.preventDefault();control(e.deltaY<0?'plus':'minus')}
  const tags=document.querySelector('#tags'),route=document.querySelector('#dispatch')
  let path=[],start=0
  function dispatch(ids){
    path=ids;start=performance.now();dirty=true
    route.toggleAttribute('hidden',!path.length)
  }
  let markers=[],overlay,cars=[],vehicle
  function update(plan,d,l){
    dirty=true;tags.replaceChildren();markers=[]
    function pin(i,text,kind){
      const m=document.createElement('span')
      m.className=kind;m.textContent=text;tags.append(m);markers.push([m,nodes[i]])
    }
    plan.metro.forEach(i=>pin(i,'M','station'))
    plan.health.forEach(i=>pin(i,'+','hospital'))
    plan.parks.forEach(i=>pin(i,'♣','park'))
    const lines=[]
    cars=[]
    roads.forEach(([a,b],i)=>{
      const {x,z,r,A}=streets[i]
      if(plan.closed.includes(i)){
        lines.push([0xe74637,x,.16,z,8,.14,1.38,r])
        for(let j=-1;j<2;j++)lines.push([0xfff6ed,x+(r?0:j),.27,z+(r?j:0),.36,.1,1.4,r+.5])
        return
      }
      if(l!=='city'){
        const value=l==='traffic'?d.load[i]/(large?350:85):l==='air'?d.emissions[i]/14:(d.response[a]+d.response[b])/32
        lines.push([value<.35?0x12b978:value<.68?0xf7c23f:0xf55438,x,.14,z,9.8,.065,1.16,r])
      }
      if(large&&d.load[i]<48&&i%4!==0)return
      for(let j=0;j<Math.min(large?3:6,Math.ceil(d.load[i]/(large?140:17)));j++)
        cars.push({A,r,dir:j%2?1:-1,offset:(j*.22+i*.39)%1,speed:.14/(1+d.load[i]/80),color:[0xffbd38,0xffffff,0x425d79,0xf4654d,0xeef4ee][(i+j)%5]})
    })
    for(const m of [overlay,vehicle])if(m){scene.remove(m);m.dispose()}
    overlay=mesh(lines,cube,flat)
    vehicle=new T.InstancedMesh(cube,flat,cars.length);vehicle.frustumCulled=false;scene.add(vehicle)
  }
  let last=0,clock=0
  function render(now,rate){
    if(now-last<33 || (!dirty&&!rate&&!transition&&!orbit&&shade===night))return
    const dt=Math.min(now-last,60)
    clock+=dt*rate/1000;last=now
    if(shade!==night){
      shade=T.MathUtils.clamp(shade+(night?1:-1)*dt/680,0,1)
      lighting()
    }
    if(transition){
      const {from,to,since,duration}=transition
      const t=duration?T.MathUtils.clamp((now-since)/duration,0,1):1
      const values=from.map((v,i)=>T.MathUtils.lerp(v,to[i],t*t*(3-2*t)))
      angle=values[0];zoom=values[1];center.set(values[2],0,values[3]);view()
      if(t===1)transition=null
    }else if(orbit&&!drag){angle+=dt*.000095;view()}
    boats.forEach((boat,i)=>{
      const span=large?384:110
      const z=((clock*(1.6+i*.09)+i*19+5)%span-span/2)*(i%2?-1:1)
      boat.position.set(i%2?6.75:3.25,.012,z)
      boat.visible=large?Math.abs((z+20)-Math.round((z+20)/50)*50)>1.45:Math.abs(z-Math.round(z/30)*30)>1.45||Math.abs(z)>35
    })
    cars.forEach(({A,r,dir,offset,speed,color},i)=>{
      const v=10*((offset+clock*speed)%1),s=dir>0?v:10-v
      stamp(vehicle,i,[color,A.x+(r?-.39*dir:s),.32,A.z+(r?s:.39*dir),.65,.31,.34,r])
    })
    vehicle.instanceMatrix.needsUpdate=true
    if(dirty)for(const [m,p] of markers){
      const [x,y]=project(p)
      m.style.transform='translate('+Math.round(x-15)+'px,'+Math.round(y-40)+'px)'
    }
    if(path.length){
      const pts=path.map(i=>project(nodes[i]))
      const step=rate?Math.min(path.length-1,Math.max(0,(now-start)/650)):path.length-1
      const a=Math.floor(step),b=Math.min(a+1,path.length-1)
      const dot=route.querySelector('circle')
      if(dirty)route.querySelectorAll('polyline').forEach(line=>line.setAttribute('points',pts.join(' ')))
      for(let j=0;j<2;j++)dot.setAttribute(j?'cy':'cx',pts[a][j]+(pts[b][j]-pts[a][j])*(step-a))
    }
    dirty=false;renderer.render(scene,camera)
  }
  return {render,update,control,fly,dispatch,setNight,setOrbit:on=>orbit=on,select:t=>tool=t}
}
