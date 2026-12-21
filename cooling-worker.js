import {coolingStudy} from './model.js'

let net
self.onmessage=({data:{network,options,key}})=>{
  if(network)net=network
  self.postMessage({key,study:coolingStudy(net,options)})
}
