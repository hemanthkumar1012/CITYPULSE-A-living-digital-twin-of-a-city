import {siteStudy} from './model.js'

self.onmessage=({data:{plan,hour}})=>self.postMessage(siteStudy(plan,hour))
