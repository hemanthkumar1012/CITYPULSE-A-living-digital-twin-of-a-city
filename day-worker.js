import {dayProfile} from './model.js'
self.onmessage=({data})=>self.postMessage(dayProfile(data))
