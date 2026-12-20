import {simulate,initial,regionalBase,spend} from './model.js'
self.onmessage=({data:{plan,hour,key}})=>{
  const base=simulate(plan.regional?{...regionalBase,weather:plan.weather}:initial,hour)
  self.postMessage({base,current:spend(plan)?simulate(plan,hour):base,key})
}
