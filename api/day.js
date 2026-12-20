import {decode,dayProfile} from '../model.js'

// Stateless. Only the compact validated city plan is needed for the 24 samples.
export default function day(req,res){
  if(req.method!=='GET')return res.status(405).json({error:'GET required'})
  const {plan}=req.query
  const input=typeof plan==='string'&&plan.length<=3100&&decode(plan)
  if(!input)return res.status(400).json({error:'Invalid plan'})
  res.setHeader('Cache-Control','public, max-age=60, s-maxage=3600')
  return res.status(200).json({version:1,rows:dayProfile(input.plan)})
}
