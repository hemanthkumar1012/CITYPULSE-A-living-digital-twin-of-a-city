import {coolingRisk,coolingDay,coolingStudy} from './model.js'

let net
self.onmessage=({data:{network,options,key,day,risk}})=>{
  if(network)net=network
  if(risk)return self.postMessage(coolingRisk(net,options))
  if(day)return self.postMessage(coolingDay(net,options))
  self.postMessage({key,study:coolingStudy(net,options)})
}
