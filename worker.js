import {simulate,initial} from './model.js'
self.onmessage=({data:{plan,hour,key}})=>{
  const base=simulate(initial,hour)
  self.postMessage({base,current:simulate(plan,hour),key})
}
