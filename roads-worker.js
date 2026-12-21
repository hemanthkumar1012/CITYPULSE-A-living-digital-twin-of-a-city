import {roadIndex} from './model.js'

self.onmessage=({data:{data,net,speed}})=>{
  const index=roadIndex(data,net,speed,done=>self.postMessage({done}))
  self.postMessage({index})
}
