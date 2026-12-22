import {coolingDay,coolingStudy} from './model.js'

let net
self.onmessage=({data:{network,options,key,day}})=>{
  if(network)net=network
  if(day)return self.postMessage(coolingDay(net,options))
  self.postMessage({key,study:coolingStudy(net,options)})
}
